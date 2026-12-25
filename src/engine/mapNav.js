/**
 * Map navigation: collision, wall-sliding and tap-to-move pathfinding for every map.
 * Pure geometry with no DOM access, so it runs the same in the browser and in Node.
 *
 * Everything is derived from the MapDef and cached per map object. Treat a map as
 * immutable once it has been passed in here; a new object always gets a fresh cache.
 */

export const PLAYER_RADIUS = 13;
export const WORLD_MARGIN = 24;
export const NAV_CELL_SIZE = 28;

/** Rivers keep their original 10px bank instead of the full player radius. */
const RIVER_BANK = 10;
/** Collision radius as a fraction of the drawn radius, per solid prop type. */
const SOLID_PROP_SCALE = {
  rock: 0.72, tree: 0.72, pillar: 0.72, lava_pool: 0.85, crystal: 0.68, wind_spire: 0.68,
};

/** Longest move resolved in one go; longer ones are split so nothing tunnels through walls. */
const MAX_STEP = 6;
/** Gap left after a push-out, so the result is not re-blocked by rounding. */
const SKIN = 0.02;
/** How far findPath may move a destination that was tapped inside something solid. */
const DEST_SNAP = 240;
/** measurePathDistance is a strict reachability check, so it only snaps out of props and edges. */
const MEASURE_SNAP = 96;
const MEASURE_REACH = 42;

const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);

// === GEOMETRY CACHE ========================================================

const geoCache = new WeakMap();
const navCache = new WeakMap();

function buildObstacle(o) {
  if (o.shape === 'poly') {
    const pts = o.points;
    const xs = pts.map(p => p[0]);
    const ys = pts.map(p => p[1]);
    return {
      poly: pts,
      minX: Math.min(...xs), maxX: Math.max(...xs),
      minY: Math.min(...ys), maxY: Math.max(...ys),
      bank: null,
    };
  }
  return {
    poly: null,
    cx: o.x + o.w / 2, cy: o.y + o.h / 2,
    hw: o.w / 2, hh: o.h / 2,
    r: clamp(o.r || 0, 0, Math.min(o.w, o.h) / 2),
    minX: o.x, maxX: o.x + o.w, minY: o.y, maxY: o.y + o.h,
    bank: null,
  };
}

function getGeometry(map) {
  let geo = geoCache.get(map);
  if (geo) return geo;

  const props = map.props || [];
  const width = map.width || 1800;
  const height = map.height || 1300;
  const river = props.find(p => p.type === 'river') || null;
  const bridges = props.filter(p => p.type === 'bridge');

  const obstacles = (map.obstacles || []).map(buildObstacle);
  for (const p of props) {
    if (p.type !== 'river') continue;
    // Rivers always split the map top to bottom, so stretch them well past both edges
    const o = buildObstacle({ x: p.x, y: -1000, w: p.w, h: height + 2000, r: 0 });
    o.bank = RIVER_BANK;
    obstacles.push(o);
  }

  geo = {
    map, width, height, river, bridges, obstacles,
    town: map.town,
    spawn: map.spawn || (map.town ? { x: map.town.x + 140, y: map.town.y } : null),
    passages: [...(map.passages || []), ...bridges],
    solidCircles: props
      .filter(p => Object.hasOwn(SOLID_PROP_SCALE, p.type))
      .map(p => ({ x: p.x, y: p.y, type: p.type, r: (p.r || 24) * SOLID_PROP_SCALE[p.type] })),
  };
  geoCache.set(map, geo);
  return geo;
}

/**
 * Nav metadata plus the baked walkability grid. `grid[row * cols + col]` is 1 when the
 * player can stand on that cell's center.
 */
export function getMapNav(map) {
  let nav = navCache.get(map);
  if (nav) return nav;

  const geo = getGeometry(map);
  const cols = Math.ceil(geo.width / NAV_CELL_SIZE);
  const rows = Math.ceil(geo.height / NAV_CELL_SIZE);
  const count = cols * rows;
  const grid = new Uint8Array(count);
  for (let i = 0; i < count; i++) {
    const cx = ((i % cols) + 0.5) * NAV_CELL_SIZE;
    const cy = (Math.floor(i / cols) + 0.5) * NAV_CELL_SIZE;
    grid[i] = isPointWalkable(map, cx, cy) ? 1 : 0;
  }

  nav = {
    ...geo,
    cellSize: NAV_CELL_SIZE, cols, rows, grid,
    // Search scratch, reused between queries. Two extra nodes: the exact start and goal.
    edges: new Uint8Array(count * 4),
    cost: new Float64Array(count + 2),
    parent: new Int32Array(count + 2),
    status: new Uint8Array(count + 2),
  };
  navCache.set(map, nav);
  return nav;
}

// === SHAPE TESTS ===========================================================

/** Result slot for signedDistance: distance to the outline and the outward normal. */
const hit = { d: 0, nx: 0, ny: 0 };

/** Fills `hit`; d is negative inside the obstacle. */
function signedDistance(o, x, y) {
  if (o.poly) signedDistancePoly(o.poly, x, y);
  else signedDistanceRect(o, x, y);
}

function signedDistanceRect(o, x, y) {
  const dx = x - o.cx;
  const dy = y - o.cy;
  const sx = dx < 0 ? -1 : 1;
  const sy = dy < 0 ? -1 : 1;
  const qx = Math.abs(dx) - o.hw + o.r;
  const qy = Math.abs(dy) - o.hh + o.r;
  if (qx > 0 && qy > 0) {
    const len = Math.hypot(qx, qy);
    hit.d = len - o.r;
    hit.nx = (sx * qx) / len;
    hit.ny = (sy * qy) / len;
  } else if (qx > qy) {
    hit.d = qx - o.r;
    hit.nx = sx;
    hit.ny = 0;
  } else {
    hit.d = qy - o.r;
    hit.nx = 0;
    hit.ny = sy;
  }
}

function signedDistancePoly(pts, x, y) {
  let inside = false;
  let best = Infinity;
  let bx = 0;
  let by = 0;
  let ex = 0;
  let ey = 0;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [ax, ay] = pts[j];
    const [cx, cy] = pts[i];
    if ((ay > y) !== (cy > y) && x < ((cx - ax) * (y - ay)) / (cy - ay) + ax) inside = !inside;
    const vx = cx - ax;
    const vy = cy - ay;
    const len2 = vx * vx + vy * vy;
    if (len2 === 0) continue;
    const t = clamp(((x - ax) * vx + (y - ay) * vy) / len2, 0, 1);
    const ox = x - (ax + vx * t);
    const oy = y - (ay + vy * t);
    const d2 = ox * ox + oy * oy;
    if (d2 < best) {
      best = d2;
      bx = ox;
      by = oy;
      ex = vx;
      ey = vy;
    }
  }
  const d = Math.sqrt(best);
  hit.d = inside ? -d : d;
  if (d > 1e-6) {
    const s = inside ? -1 : 1;
    hit.nx = (s * bx) / d;
    hit.ny = (s * by) / d;
  } else {
    // Exactly on the outline: any perpendicular works, movement tries both directions
    const len = Math.hypot(ex, ey) || 1;
    hit.nx = ey / len;
    hit.ny = -ex / len;
  }
}

function onPassage(geo, x, y, pad) {
  for (const p of geo.passages) {
    if (x >= p.x - pad && x <= p.x + p.w + pad && y >= p.y - pad && y <= p.y + p.h + pad) return true;
  }
  return false;
}

/**
 * Clearance needed from the obstacle currently in `hit`. Normally the full radius, but it
 * narrows to zero in front of a passage. Without this, a passage drawn flush with its wall
 * would be sealed by the wall's own radius padding, and its corners would snag the player.
 * The 2:1 taper gives each mouth a small funnel that movement slides along.
 */
function requiredClearance(geo, x, y, radius) {
  let need = radius;
  for (const p of geo.passages) {
    const ox = x - clamp(x, p.x, p.x + p.w);
    const oy = y - clamp(y, p.y, p.y + p.h);
    if (Math.abs(ox) > radius + 1 || Math.abs(oy) > radius + 1) continue;
    // Only a passage that reaches this wall face is an opening, not one that stops short
    if (ox * hit.nx + oy * hit.ny > hit.d + 1) continue;
    const sideways = Math.abs(ox * hit.ny - oy * hit.nx);
    if (sideways * 2 < need) need = sideways * 2;
  }
  return need;
}

/** How far (x, y) intrudes on obstacle `o`; > 0 means blocked, with the normal in `hit`. */
function obstacleOverlap(geo, o, x, y, radius) {
  const reach = o.bank ?? radius;
  if (x < o.minX - reach || x > o.maxX + reach || y < o.minY - reach || y > o.maxY + reach) return 0;
  signedDistance(o, x, y);
  if (hit.d >= reach) return 0;
  if (hit.d < 0) return reach - hit.d;
  return requiredClearance(geo, x, y, reach) - hit.d;
}

function inBounds(geo, x, y) {
  return x >= WORLD_MARGIN && x <= geo.width - WORLD_MARGIN
    && y >= WORLD_MARGIN && y <= geo.height - WORLD_MARGIN;
}

// === POINT QUERIES =========================================================

export function isPointOnPassage(map, x, y, pad = 0) {
  return onPassage(getGeometry(map), x, y, pad);
}

/** True inside obstacles or a river (bank included), ignoring passages and solid props. */
export function isPointInObstacle(map, x, y, pad = 0) {
  for (const o of getGeometry(map).obstacles) {
    const reach = pad + (o.bank ?? 0);
    if (x < o.minX - reach || x > o.maxX + reach || y < o.minY - reach || y > o.maxY + reach) continue;
    signedDistance(o, x, y);
    if (hit.d < reach || hit.d <= 0) return true;
  }
  return false;
}

export function isPointWalkable(map, x, y, radius = PLAYER_RADIUS) {
  const geo = getGeometry(map);
  if (!inBounds(geo, x, y)) return false;
  for (const c of geo.solidCircles) {
    const minD = c.r + radius;
    const dx = x - c.x;
    const dy = y - c.y;
    if (dx * dx + dy * dy < minD * minD) return false;
  }
  if (onPassage(geo, x, y, 0)) return true;
  for (const o of geo.obstacles) {
    if (obstacleOverlap(geo, o, x, y, radius) > 0) return false;
  }
  return true;
}

/** Closest walkable point within maxRadius, searching outward ring by ring, or null. */
export function findNearestWalkable(map, x, y, maxRadius = 260) {
  if (isPointWalkable(map, x, y)) return { x, y };
  const ringGap = 6;
  for (let r = ringGap; r < maxRadius + ringGap; r += ringGap) {
    const ring = Math.min(r, maxRadius);
    const samples = Math.max(12, Math.ceil((Math.PI * 2 * ring) / 7));
    let best = null;
    let bestD = Infinity;
    for (let i = 0; i < samples; i++) {
      const a = (i / samples) * Math.PI * 2;
      const ux = Math.cos(a);
      const uy = Math.sin(a);
      if (!isPointWalkable(map, x + ux * ring, y + uy * ring)) continue;
      // Tighten toward the origin so the player ends up right against the edge
      let lo = Math.max(0, r - ringGap);
      let hi = ring;
      for (let k = 0; k < 5; k++) {
        const mid = (lo + hi) / 2;
        if (isPointWalkable(map, x + ux * mid, y + uy * mid)) hi = mid;
        else lo = mid;
      }
      if (hi < bestD) {
        bestD = hi;
        best = { x: x + ux * hi, y: y + uy * hi };
      }
    }
    if (best) return best;
  }
  return null;
}

// === MOVEMENT ==============================================================

/** Fallback deflections (radians) for shapes no single wall normal describes. */
const DEFLECTIONS = [15, 30, 45, 60, 75].flatMap(d => [(d * Math.PI) / 180, (-d * Math.PI) / 180]);

/** Moves one short step, sliding along whatever is in the way. */
function slideStep(map, geo, px, py, mx, my) {
  const nx = clamp(px + mx, WORLD_MARGIN, geo.width - WORLD_MARGIN);
  const ny = clamp(py + my, WORLD_MARGIN, geo.height - WORLD_MARGIN);
  if (isPointWalkable(map, nx, ny)) return { x: nx, y: ny };

  // Every option is scored by how far it gets in the direction the player is pushing
  const len = Math.hypot(mx, my);
  const maxLen = len + SKIN * 2;
  let best = null;
  let bestProgress = len * 0.002;
  const consider = (x, y) => {
    const dx = x - px;
    const dy = y - py;
    const progress = (dx * mx + dy * my) / len;
    if (progress <= bestProgress || dx * dx + dy * dy > maxLen * maxLen) return;
    if (!isPointWalkable(map, x, y)) return;
    bestProgress = progress;
    best = { x, y };
  };

  consider(nx, py);
  consider(px, ny);
  for (const p of geo.passages) { // slide along bridge rails and archway sides
    if (px < p.x || px > p.x + p.w || py < p.y || py > p.y + p.h) continue;
    consider(clamp(nx, p.x, p.x + p.w), clamp(ny, p.y, p.y + p.h));
  }

  // Push the blocked target out along each wall normal, and project the move onto each
  // wall's tangent. On any straight wall, at any angle, both are an exact slide.
  let x = nx;
  let y = ny;
  const pushFrom = (overlap, wx, wy) => {
    const along = -mx * wy + my * wx;
    consider(px - wy * along + wx * SKIN, py + wx * along + wy * SKIN);
    if (overlap > len + 1) return; // deep inside: beside a bridge, not grazing a wall
    x += wx * (overlap + SKIN);
    y += wy * (overlap + SKIN);
  };
  for (let iter = 0; iter < 4; iter++) {
    const startX = x;
    const startY = y;
    for (const c of geo.solidCircles) {
      const dx = x - c.x;
      const dy = y - c.y;
      const minD = c.r + PLAYER_RADIUS;
      const d2 = dx * dx + dy * dy;
      if (d2 >= minD * minD) continue;
      const d = Math.sqrt(d2);
      if (d > 0.001) pushFrom(minD - d, dx / d, dy / d);
    }
    if (!onPassage(geo, x, y, 0)) {
      for (const o of geo.obstacles) {
        const overlap = obstacleOverlap(geo, o, x, y, PLAYER_RADIUS);
        if (overlap > 0) pushFrom(overlap, hit.nx, hit.ny);
      }
    }
    if (x === startX && y === startY) break;
  }
  consider(x, y);

  for (const a of DEFLECTIONS) {
    const c = Math.cos(a);
    const s = Math.sin(a);
    consider(px + (mx * c - my * s) * c, py + (mx * s + my * c) * c);
  }
  return best;
}

/**
 * Resolves a player move with wall sliding. The result is always walkable, unless the
 * player started inside something solid with no open ground nearby.
 */
export function resolveWorldMove(map, prevX, prevY, nextX, nextY) {
  const geo = getGeometry(map);
  if (!isPointWalkable(map, prevX, prevY)) {
    if (isPointWalkable(map, nextX, nextY)) return { x: nextX, y: nextY };
    return findNearestWalkable(map, prevX, prevY) || { x: prevX, y: prevY };
  }
  const dx = clamp(nextX, WORLD_MARGIN, geo.width - WORLD_MARGIN) - prevX;
  const dy = clamp(nextY, WORLD_MARGIN, geo.height - WORLD_MARGIN) - prevY;
  const len = Math.hypot(dx, dy);
  let pos = { x: prevX, y: prevY };
  if (!(len > 0)) return pos;

  const steps = Math.ceil(len / MAX_STEP);
  for (let i = 0; i < steps; i++) {
    const moved = slideStep(map, geo, pos.x, pos.y, dx / steps, dy / steps);
    if (!moved) break;
    pos = moved;
  }
  return pos;
}

// === PATHFINDING ===========================================================

export function hasLineOfSight(map, ax, ay, bx, by, step = 10) {
  const n = Math.max(1, Math.ceil(Math.hypot(bx - ax, by - ay) / step));
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    if (!isPointWalkable(map, ax + (bx - ax) * t, ay + (by - ay) * t)) return false;
  }
  return true;
}

/** Sampling for single-cell hops: finer than line of sight, so corner slivers are caught. */
const LINK_STEP = 3;
const EDGE_OPEN = 1;
const EDGE_SHUT = 2;

/**
 * Can the player walk straight between two neighboring cell centers? Two open centers can
 * still have a prop edge between them. Checked on demand, then remembered for both ways.
 */
function isEdgeOpen(nav, col, row, dx, dy) {
  if (dy < 0 || (dy === 0 && dx < 0)) {
    col += dx;
    row += dy;
    dx = -dx;
    dy = -dy;
  }
  const slot = (row * nav.cols + col) * 4 + (dy === 0 ? 3 : dx + 1);
  if (nav.edges[slot] === 0) {
    const ax = (col + 0.5) * NAV_CELL_SIZE;
    const ay = (row + 0.5) * NAV_CELL_SIZE;
    const open = hasLineOfSight(nav.map, ax, ay, ax + dx * NAV_CELL_SIZE, ay + dy * NAV_CELL_SIZE, LINK_STEP);
    nav.edges[slot] = open ? EDGE_OPEN : EDGE_SHUT;
  }
  return nav.edges[slot] === EDGE_OPEN;
}

// === SOFT AVOIDANCE ========================================================
// Circles of { x, y, r, penalty } a route should bend around but may still cross. They only
// ever add cost, so a squad that fills a narrow bridge never makes the far side unreachable.

/** Cells this close outside a circle count as inside, so a hop between two clear cells stays clear. */
const AVOID_PAD = 4;
/** How much closer than its grid route a shortcut through a circle may cut, in px. */
const AVOID_SLACK = 2;
/** Rings, as a share of a circle's radius, tried when squeezing past it in a narrow corridor. */
const SKIRT_RINGS = [0.96, 0.89, 0.82, 0.75];
const SKIRT_TURN = Math.PI / 9;

/** Distance from point (x, y) to the segment a-b. */
function segmentDistance(x, y, ax, ay, bx, by) {
  const dx = bx - ax;
  const dy = by - ay;
  const len2 = dx * dx + dy * dy;
  const t = len2 > 0 ? clamp(((x - ax) * dx + (y - ay) * dy) / len2, 0, 1) : 0;
  return Math.hypot(ax + dx * t - x, ay + dy * t - y);
}

/** Extra cost of standing at a point. */
function pointPenalty(circles, x, y) {
  let sum = 0;
  for (const c of circles) if (Math.hypot(x - c.x, y - c.y) < c.r + AVOID_PAD) sum += c.penalty;
  return sum;
}

/** Extra cost of a straight leg: one penalty per circle it touches. */
function legPenalty(circles, ax, ay, bx, by) {
  let sum = 0;
  for (const c of circles) if (segmentDistance(c.x, c.y, ax, ay, bx, by) < c.r) sum += c.penalty;
  return sum;
}

/**
 * May string-pulling replace points[from..to] with one straight leg? Not if that enters a
 * circle, or, where the route already has to cross one, if it cuts closer to the middle.
 */
function shortcutAvoids(circles, points, from, to) {
  const a = points[from];
  const b = points[to];
  return circles.every((c) => {
    const d = segmentDistance(c.x, c.y, a.x, a.y, b.x, b.y);
    if (d >= c.r) return true;
    let routed = Infinity;
    for (let i = from; i < to; i++) {
      routed = Math.min(routed, segmentDistance(c.x, c.y, points[i].x, points[i].y, points[i + 1].x, points[i + 1].y));
    }
    return routed < c.r && d >= routed - AVOID_SLACK;
  });
}

/**
 * The grid is too coarse to see the gap beside a squad in a narrow corridor. Where a route
 * still crosses a circle, this walks it around the rim instead, on the widest ring that fits.
 */
function skirtCircles(map, points, circles) {
  for (const c of circles) {
    const inside = (p) => Math.hypot(p.x - c.x, p.y - c.y) < c.r;
    if (inside(points[0]) || inside(points[points.length - 1])) continue;
    let from = -1;
    let to = -1;
    for (let i = 0; i < points.length - 1; i++) {
      if (segmentDistance(c.x, c.y, points[i].x, points[i].y, points[i + 1].x, points[i + 1].y) >= c.r) continue;
      if (from < 0) from = i;
      to = i + 1;
    }
    if (from < 0) continue;

    const a = points[from];
    const b = points[to];
    const start = Math.atan2(a.y - c.y, a.x - c.x);
    const turn = Math.atan2(b.y - c.y, b.x - c.x) - start;
    const short = Math.atan2(Math.sin(turn), Math.cos(turn));
    const turns = [short, short - Math.sign(short || 1) * Math.PI * 2];
    const ringAt = (share, sweep) => {
      const n = Math.max(1, Math.ceil(Math.abs(sweep) / SKIRT_TURN));
      return Array.from({ length: n + 1 }, (_, i) => ({
        x: c.x + Math.cos(start + (sweep * i) / n) * c.r * share,
        y: c.y + Math.sin(start + (sweep * i) / n) * c.r * share,
      }));
    };
    const isOpen = (ring) => [...ring, b].every((p, i) => {
      const prev = i ? ring[i - 1] : a;
      return hasLineOfSight(map, prev.x, prev.y, p.x, p.y, LINK_STEP);
    });
    const ring = SKIRT_RINGS.flatMap(share => turns.map(sweep => [share, sweep]))
      .map(([share, sweep]) => ringAt(share, sweep))
      .find(isOpen);
    if (ring) points.splice(from + 1, to - from - 1, ...ring);
  }
  return points;
}

/** Walkable cells near a free point that it can walk straight to, as [cell, distance]. */
function linkedCells(nav, x, y) {
  const links = [];
  const col = Math.floor(x / NAV_CELL_SIZE);
  const row = Math.floor(y / NAV_CELL_SIZE);
  for (let r = Math.max(0, row - 2); r <= Math.min(nav.rows - 1, row + 2); r++) {
    for (let c = Math.max(0, col - 2); c <= Math.min(nav.cols - 1, col + 2); c++) {
      const i = r * nav.cols + c;
      if (!nav.grid[i]) continue;
      const cx = (c + 0.5) * NAV_CELL_SIZE;
      const cy = (r + 0.5) * NAV_CELL_SIZE;
      if (hasLineOfSight(nav.map, x, y, cx, cy, LINK_STEP)) links.push([i, Math.hypot(cx - x, cy - y)]);
    }
  }
  return links;
}

/** Binary min-heap of node ids. Stale duplicates are skipped by the caller when popped. */
class MinHeap {
  ids = [];
  keys = [];

  push(id, key) {
    const { ids, keys } = this;
    let i = ids.length;
    while (i > 0) {
      const up = (i - 1) >> 1;
      if (keys[up] <= key) break;
      ids[i] = ids[up];
      keys[i] = keys[up];
      i = up;
    }
    ids[i] = id;
    keys[i] = key;
  }

  pop() {
    const { ids, keys } = this;
    const top = ids[0];
    const id = ids.pop();
    const key = keys.pop();
    const n = ids.length;
    if (n > 0) {
      let i = 0;
      for (let kid = 1; kid < n; kid = i * 2 + 1) {
        if (kid + 1 < n && keys[kid + 1] < keys[kid]) kid++;
        if (keys[kid] >= key) break;
        ids[i] = ids[kid];
        keys[i] = keys[kid];
        i = kid;
      }
      ids[i] = id;
      keys[i] = key;
    }
    return top;
  }
}

const NEIGHBORS = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]];

/**
 * A* from (sx, sy) to (tx, ty). Returns { reached, points }, where points starts at the
 * start and ends at the target, or at the closest cell center found if it is cut off.
 * `circles` add their penalty to every step that lands inside them.
 */
function searchGrid(nav, sx, sy, tx, ty, circles = []) {
  const { cols, rows, grid, cost, parent, status } = nav;
  const START = cols * rows;
  const GOAL = START + 1;
  const DONE = 1;
  cost.fill(Infinity);
  status.fill(0);

  const nodeX = (i) => (i === START ? sx : i === GOAL ? tx : ((i % cols) + 0.5) * NAV_CELL_SIZE);
  const nodeY = (i) => (i === START ? sy : i === GOAL ? ty : (Math.floor(i / cols) + 0.5) * NAV_CELL_SIZE);
  const heap = new MinHeap();
  const relax = (from, to, g) => {
    if (status[to] === DONE || g >= cost[to]) return;
    cost[to] = g;
    parent[to] = from;
    heap.push(to, g + Math.hypot(nodeX(to) - tx, nodeY(to) - ty));
  };

  const goalLinks = new Map(linkedCells(nav, tx, ty));
  cost[START] = 0;
  parent[START] = -1;
  status[START] = DONE;
  for (const [cell, d] of linkedCells(nav, sx, sy)) {
    relax(START, cell, d + legPenalty(circles, sx, sy, nodeX(cell), nodeY(cell)));
  }

  let end = START;
  let endDist = Math.hypot(sx - tx, sy - ty);
  while (heap.ids.length > 0) {
    const cur = heap.pop();
    if (status[cur] === DONE) continue;
    status[cur] = DONE;
    if (cur === GOAL) {
      end = GOAL;
      break;
    }
    const left = Math.hypot(nodeX(cur) - tx, nodeY(cur) - ty);
    if (left < endDist) {
      end = cur;
      endDist = left;
    }

    const g = cost[cur];
    if (goalLinks.has(cur)) {
      relax(cur, GOAL, g + goalLinks.get(cur) + legPenalty(circles, nodeX(cur), nodeY(cur), tx, ty));
    }

    const col = cur % cols;
    const row = Math.floor(cur / cols);
    for (const [dx, dy] of NEIGHBORS) {
      const c = col + dx;
      const r = row + dy;
      if (c < 0 || c >= cols || r < 0 || r >= rows) continue;
      const to = r * cols + c;
      if (!grid[to] || status[to] === DONE) continue;
      const diagonal = dx !== 0 && dy !== 0;
      if (diagonal && !(grid[row * cols + c] && grid[r * cols + col])) continue; // no corner cutting
      const ng = g + NAV_CELL_SIZE * (diagonal ? Math.SQRT2 : 1) + pointPenalty(circles, nodeX(to), nodeY(to));
      if (ng < cost[to] && isEdgeOpen(nav, col, row, dx, dy)) relax(cur, to, ng);
    }
  }

  const points = [];
  for (let i = end; i !== -1; i = parent[i]) points.push({ x: nodeX(i), y: nodeY(i) });
  points.reverse();
  return { reached: end === GOAL, points };
}

/** How many points past the last visible one string-pulling still looks for a shortcut. */
const PULL_LOOKAHEAD = 10;

/** Drops every waypoint the player can walk straight past. Leaves out the start point. */
function pullString(map, points, circles = []) {
  const path = [];
  let at = 0;
  while (at < points.length - 1) {
    const a = points[at];
    let far = at + 1; // the next point is always directly walkable
    for (let j = at + 2; j < points.length && j - far <= PULL_LOOKAHEAD; j++) {
      if (shortcutAvoids(circles, points, at, j) && hasLineOfSight(map, a.x, a.y, points[j].x, points[j].y)) far = j;
    }
    path.push(points[far]);
    at = far;
  }
  return path;
}

/** The follower may turn for the next waypoint this many px before reaching the current one. */
const TURN_LEAD = 15;

/**
 * Makes corners safe to turn early on. Where leaving a waypoint TURN_LEAD px ahead would
 * cut into the wall, the waypoint slides a little further along its leg, past the corner.
 */
function widenTurns(map, start, path, circles = []) {
  let a = start;
  for (let i = 0; i < path.length - 1; i++) {
    const w = path[i];
    const b = path[i + 1];
    const len = Math.hypot(w.x - a.x, w.y - a.y);
    const ux = len > 0 ? (w.x - a.x) / len : 0;
    const uy = len > 0 ? (w.y - a.y) / len : 0;
    const turnsClear = (p) => [TURN_LEAD, TURN_LEAD / 2].every(lead =>
      hasLineOfSight(map, p.x - ux * lead, p.y - uy * lead, b.x, b.y));
    const through = (p) => legPenalty(circles, a.x, a.y, p.x, p.y) + legPenalty(circles, p.x, p.y, b.x, b.y);
    if (len > 0 && !turnsClear(w)) {
      for (let k = 3; k <= TURN_LEAD; k += 3) {
        const p = { x: w.x + ux * k, y: w.y + uy * k };
        if (!isPointWalkable(map, p.x, p.y) || through(p) > through(w)) break;
        if (turnsClear(p) && hasLineOfSight(map, a.x, a.y, p.x, p.y) && hasLineOfSight(map, p.x, p.y, b.x, b.y)) {
          path[i] = p;
          break;
        }
      }
    }
    a = path[i];
  }
  return path;
}

/**
 * Waypoints for tap-to-move, excluding the current position. Never empty: an unreachable
 * tap leads to the closest spot the player can get to, which may be where they stand.
 *
 * Legs are clear from waypoint to waypoint, and corners allow for turning up to 15px early
 * wherever there is room. In very tight spots only an exact turn is clear, so a follower
 * should check hasLineOfSight to the next waypoint before it leaves the current one early.
 *
 * `opts.avoidCircles` is a list of { x, y, r, penalty } to walk around when there is room.
 * They are a cost and not a wall: if the only way on leads through one, so does the path.
 */
export function findPath(map, fromX, fromY, toX, toY, opts = {}) {
  const circles = opts.avoidCircles || [];
  const geo = getGeometry(map);
  let dest = {
    x: clamp(toX, WORLD_MARGIN, geo.width - WORLD_MARGIN),
    y: clamp(toY, WORLD_MARGIN, geo.height - WORLD_MARGIN),
  };
  dest = findNearestWalkable(map, dest.x, dest.y, DEST_SNAP) || dest;
  if (legPenalty(circles, fromX, fromY, dest.x, dest.y) === 0
    && hasLineOfSight(map, fromX, fromY, dest.x, dest.y)) return [dest];

  const start = findNearestWalkable(map, fromX, fromY) || { x: fromX, y: fromY };
  const { reached, points } = searchGrid(getMapNav(map), start.x, start.y, dest.x, dest.y, circles);

  if (!reached) {
    // Walk on from the last cell center right up to the shore or wall facing the tap
    const last = points[points.length - 1];
    const d = Math.hypot(dest.x - last.x, dest.y - last.y);
    let edge = null;
    for (let s = 4; s < d; s += 4) {
      const p = { x: last.x + ((dest.x - last.x) * s) / d, y: last.y + ((dest.y - last.y) * s) / d };
      if (!isPointWalkable(map, p.x, p.y)) break;
      edge = p;
    }
    if (edge) points.push(edge);
  }

  if (reached) skirtCircles(map, points, circles);
  const path = widenTurns(map, start, pullString(map, points, circles), circles);
  // Standing inside something solid: step out first
  if (start.x !== fromX || start.y !== fromY) path.unshift(start);
  return path.length > 0 ? path : [start];
}

/**
 * Walking distance between two points. Reachable means the player can get within 42px of
 * the target, or of the nearest open ground when it sits on a prop or against a wall. A
 * target buried deeper than 96px in solid terrain counts as unreachable.
 * Unreachable targets return { reachable: false, distance: Infinity, waypoints: [] }.
 */
export function measurePathDistance(map, fromX, fromY, toX, toY) {
  const failed = { reachable: false, distance: Infinity, waypoints: [] };
  const start = findNearestWalkable(map, fromX, fromY);
  const dest = findNearestWalkable(map, toX, toY, MEASURE_SNAP);
  if (!start || !dest) return failed;

  let waypoints = [dest];
  if (!hasLineOfSight(map, start.x, start.y, dest.x, dest.y)) {
    const { reached, points } = searchGrid(getMapNav(map), start.x, start.y, dest.x, dest.y);
    const end = points[points.length - 1];
    const gap = Math.min(Math.hypot(end.x - toX, end.y - toY), Math.hypot(end.x - dest.x, end.y - dest.y));
    if (!reached && gap > MEASURE_REACH) return failed;
    waypoints = pullString(map, points);
  }

  let distance = 0;
  let prev = start;
  for (const p of waypoints) {
    distance += Math.hypot(p.x - prev.x, p.y - prev.y);
    prev = p;
  }
  return { reachable: true, distance, waypoints };
}
