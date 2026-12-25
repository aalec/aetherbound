/**
 * Painted ground for the multi-map open world. Each map's biome field is cached
 * by `map.id` at low resolution (domain-warped borders, posterised light patches),
 * then 400-unit chunks composite it with roads, rivers and hand-drawn stamps.
 * Chunks live in a bounded LRU cache so switching maps stays fast and leak-free.
 */
import * as WorldData from '../data/world.js';
import {
  INK, TAU, circleD, dark, fbm, fill, gemD, light, line, makeCanvas, mix, noise, part, pixelScale, rgb, rgba, rng,
} from './artkit.js';

// --- 14 Biome Ground Palettes ------------------------------------------------------
export const GROUND = {
  meadow:  { d: '#3c7a45', m: '#569a4b', l: '#7db552', h: '#a5c75c', edge: '#2a5c3c' },
  cavern:  { d: '#333b38', m: '#46544d', l: '#5d6e61', h: '#7c8d78', edge: '#1e2424' },
  quarry:  { d: '#7a6652', m: '#988165', l: '#b59b76', h: '#cdb58a', edge: '#54443e' },
  shoals:  { d: '#4e9ba6', m: '#7cc2be', l: '#b8d7be', h: '#e0dec0', edge: '#2e6f7c' },
  river:   { d: '#35786a', m: '#4a9477', l: '#6fb081', h: '#9bc68c', edge: '#265b5c' },
  trench:  { d: '#1e2c52', m: '#29406e', l: '#375888', h: '#4e77a4', edge: '#131b38' },
  steppe:  { d: '#8a5d32', m: '#ad7a3e', l: '#c9974d', h: '#e0b86a', edge: '#5c3b20' },
  ember:   { d: '#3c2a31', m: '#543a3a', l: '#6e4b42', h: '#8b5f4a', edge: '#241a26' },
  caldera: { d: '#251c26', m: '#382934', l: '#4f3842', h: '#6a4b52', edge: '#140e18' },
  gale:    { d: '#37786f', m: '#4e9a83', l: '#74b790', h: '#a0d0a0', edge: '#265a5b' },
  crags:   { d: '#7b878c', m: '#9aa7aa', l: '#bac6c4', h: '#d8e2dc', edge: '#515d66' },
  ruins:   { d: '#443a68', m: '#584d82', l: '#71649b', h: '#8d80b3', edge: '#2c2549' },
  prism:   { d: '#3a2d6b', m: '#4e428c', l: '#5d64ad', h: '#7892c8', edge: '#22184a' },
  sanctum: { d: '#363b5e', m: '#4c547d', l: '#6a74a0', h: '#929ec4', edge: '#20233d' },
};

// --- Per-Map Terrain Cache ---------------------------------------------------------
const STEP = 5;
export const CHUNK = 400;
const CELL = 25;

const mapEntries = new Map();

function resolveMap(map) {
  if (map && typeof map === 'object') return map;
  if (typeof WorldData.getMap === 'function') return WorldData.getMap(typeof map === 'string' ? map : undefined);
  return {
    id: 'legacy',
    theme: 'meadow',
    width: WorldData.WORLD_W || 1800,
    height: WorldData.WORLD_H || 1300,
    biomes: WorldData.BIOMES || [{ id: 'meadow', x: 0, y: 0, w: 1800, h: 1300 }],
    props: WorldData.PROPS || [],
    town: WorldData.TOWN || { x: 280, y: 610, radius: 110 },
  };
}

function normalizeBiomeKey(id, fallback = 'meadow') {
  if (id && GROUND[id]) return id;
  if (fallback && GROUND[fallback]) return fallback;
  return 'meadow';
}

function getMapEntry(map) {
  const m = resolveMap(map);
  const key = m.id || 'default';
  let entry = mapEntries.get(key);
  if (entry && entry.mapRef === m) return entry;

  const width = Math.max(400, m.width || 1800);
  const height = Math.max(400, m.height || 1300);
  const theme = normalizeBiomeKey(m.theme, 'meadow');
  const rawBiomes = Array.isArray(m.biomes) && m.biomes.length
    ? m.biomes
    : [{ id: theme, name: m.name || 'Wilds', x: 0, y: 0, w: width, h: height }];
  const biomes = rawBiomes.map((b) => ({
    ...b,
    id: normalizeBiomeKey(b.id, theme),
    x: b.x ?? 0,
    y: b.y ?? 0,
    w: b.w ?? width,
    h: b.h ?? height,
  }));
  const ids = biomes.map((b) => b.id);
  const props = Array.isArray(m.props) ? m.props : [];
  const roads = props.filter((p) => p && p.type === 'road');
  const rivers = props.filter((p) => p && p.type === 'river');
  const bridges = props.filter((p) => p && p.type === 'bridge');
  const lavaPools = props.filter((p) => p && p.type === 'lava_pool');
  const tidePools = props.filter((p) => p && p.type === 'tide_pool');
  const obstacles = Array.isArray(m.obstacles) ? m.obstacles.filter(Boolean) : [];
  const passages = Array.isArray(m.passages) ? m.passages.filter(Boolean) : [];
  const element = m.element || 'earth';
  const town = m.town && typeof m.town === 'object'
    ? { x: m.town.x ?? -9999, y: m.town.y ?? -9999, radius: m.town.radius ?? 0 }
    : { x: -9999, y: -9999, radius: 0 };

  let seedHash = 0;
  for (let i = 0; i < key.length; i++) seedHash = ((seedHash * 31) + key.charCodeAt(i)) | 0;

  entry = {
    id: key,
    seed: Math.abs(seedHash) + 17,
    mapRef: m,
    width,
    height,
    theme,
    element,
    biomes,
    ids,
    props,
    roads,
    rivers,
    bridges,
    lavaPools,
    tidePools,
    obstacles,
    passages,
    town,
    field: null,
    shapes: null,
    minimap: null,
  };
  mapEntries.set(key, entry);
  return entry;
}

// --- Biome Field -------------------------------------------------------------------
function rawBiome(entry, x, y) {
  const biomes = entry.biomes;
  if (biomes.length <= 1) return 0;
  let best = 0;
  let bestD = 1e9;
  for (let i = biomes.length - 1; i >= 0; i--) {
    const b = biomes[i];
    const dx = Math.max(b.x - x, 0, x - b.x - b.w);
    const dy = Math.max(b.y - y, 0, y - b.y - b.h);
    const d = dx + dy;
    if (d === 0) return i;
    if (d < bestD) { bestD = d; best = i; }
  }
  return best;
}

function warpedBiome(entry, x, y) {
  if (entry.biomes.length <= 1) return 0;
  const off = (entry.seed % 97) * 1.3;
  const wx = x + (fbm(x / 95 + off, y / 95, 3) - 0.5) * 170;
  const wy = y + (fbm(x / 95 + 40 + off, y / 95 + 70, 3) - 0.5) * 170;
  return rawBiome(entry, wx, wy);
}

function buildField(entry) {
  const w = Math.ceil(entry.width / STEP) + 2;
  const h = Math.ceil(entry.height / STEP) + 2;
  const ids = new Uint8Array(w * h);
  for (let j = 0; j < h; j++) {
    for (let i = 0; i < w; i++) {
      ids[j * w + i] = warpedBiome(entry, i * STEP, j * STEP);
    }
  }
  const canvas = makeCanvas(w, h);
  const ctx = canvas.getContext('2d');
  const img = ctx.createImageData(w, h);
  const ramps = entry.ids.map((id) => ['d', 'm', 'l', 'h', 'edge'].map((k) => rgb(GROUND[id][k])));
  const off = (entry.seed % 61) * 0.7;

  for (let j = 0; j < h; j++) {
    for (let i = 0; i < w; i++) {
      const q = j * w + i;
      const id = ids[q];
      const x = i * STEP;
      const y = j * STEP;
      const n = fbm(x / 150 + 9 + off, y / 120 + 3 + off, 4) + (noise(x / 16, y / 16) - 0.5) * 0.08;
      const R = ramps[id];
      const c = n < 0.41 ? R[0] : n < 0.53 ? R[1] : n < 0.64 ? R[2] : R[3];

      let k = 0;
      if (entry.biomes.length > 1) {
        const near = (di, dj) => {
          const a = Math.min(w - 1, Math.max(0, i + di));
          const b = Math.min(h - 1, Math.max(0, j + dj));
          return ids[b * w + a] !== id;
        };
        if (near(0, -2) || near(-2, 0) || near(1, 0)) k = 0.75;
        else if (near(0, -5) || near(-4, 0) || near(-3, -3)) k = 0.32;
      }
      const e = R[4];
      const o = q * 4;
      const tone = 0.94 + noise(x / 7, y / 7) * 0.12;
      img.data[o] = Math.min(255, (c[0] + (e[0] - c[0]) * k) * tone);
      img.data[o + 1] = Math.min(255, (c[1] + (e[1] - c[1]) * k) * tone);
      img.data[o + 2] = Math.min(255, (c[2] + (e[2] - c[2]) * k) * tone);
      img.data[o + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  entry.field = { canvas, ids, w, h };
  return entry.field;
}

export function terrainField(map) {
  const entry = getMapEntry(map);
  return entry.field || buildField(entry);
}

export function biomeIdAt(x, y, map) {
  const entry = getMapEntry(map);
  const f = entry.field || buildField(entry);
  const i = Math.max(0, Math.min(f.w - 1, Math.round(x / STEP)));
  const j = Math.max(0, Math.min(f.h - 1, Math.round(y / STEP)));
  return entry.ids[f.ids[j * f.w + i]] || entry.theme;
}

// --- Layout Queries ----------------------------------------------------------------
const wob = (t, s) => (noise(t / 34, s) - 0.5) * 11 + (noise(t / 11, s + 5) - 0.5) * 4;

export function onRoad(x, y, pad = 0, map) {
  const entry = getMapEntry(map);
  return entry.roads.some((r) => x > r.x - pad && x < r.x + r.w + pad && y > r.y - pad && y < r.y + r.h + pad);
}

export function nearRiver(x, yOrPad = 0, pad = 0, map) {
  const entry = getMapEntry(map);
  if (!entry.rivers.length) return false;
  // Support both nearRiver(x, y, pad, map) and legacy nearRiver(x, pad)
  if (typeof pad === 'object' || (arguments.length <= 2)) {
    const p = typeof yOrPad === 'number' ? yOrPad : 0;
    return entry.rivers.some((r) => x > r.x - p && x < r.x + r.w + p);
  }
  const y = yOrPad;
  return entry.rivers.some((r) =>
    x > r.x - pad && x < r.x + r.w + pad && y > r.y - pad && y < r.y + r.h + pad
  );
}

// --- Obstacle & Passage Geometry Queries -------------------------------------------
function isPolyObstacle(ob) {
  return ob && (ob.shape === 'poly' || Array.isArray(ob.points)) && Array.isArray(ob.points) && ob.points.length >= 3;
}

function getObstacleBBox(ob) {
  if (isPolyObstacle(ob)) {
    let x0 = Infinity; let y0 = Infinity; let x1 = -Infinity; let y1 = -Infinity;
    for (const pt of ob.points) {
      const px = pt[0]; const py = pt[1];
      if (px < x0) x0 = px;
      if (py < y0) y0 = py;
      if (px > x1) x1 = px;
      if (py > y1) y1 = py;
    }
    return { x0, y0, x1, y1, w: x1 - x0, h: y1 - y0, cx: (x0 + x1) * 0.5, cy: (y0 + y1) * 0.5 };
  }
  const x0 = ob.x ?? 0;
  const y0 = ob.y ?? 0;
  const w = Math.max(0, ob.w ?? 0);
  const h = Math.max(0, ob.h ?? 0);
  return { x0, y0, x1: x0 + w, y1: y0 + h, w, h, cx: x0 + w * 0.5, cy: y0 + h * 0.5 };
}

function pointToSegDistSq(px, py, ax, ay, bx, by) {
  const dx = bx - ax;
  const dy = by - ay;
  const lenSq = dx * dx + dy * dy;
  if (lenSq < 1e-6) return (px - ax) * (px - ax) + (py - ay) * (py - ay);
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / lenSq));
  const ex = ax + t * dx - px;
  const ey = ay + t * dy - py;
  return ex * ex + ey * ey;
}

function pointInPoly(px, py, pts) {
  let inside = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const xi = pts[i][0]; const yi = pts[i][1];
    const xj = pts[j][0]; const yj = pts[j][1];
    const intersect = ((yi > py) !== (yj > py)) && (px < ((xj - xi) * (py - yi)) / (yj - yi + 1e-12) + xi);
    if (intersect) inside = !inside;
  }
  return inside;
}

function pointInSingleObstacle(px, py, ob, pad = 0) {
  if (!ob) return false;
  if (isPolyObstacle(ob)) {
    const pts = ob.points;
    let x0 = Infinity; let y0 = Infinity; let x1 = -Infinity; let y1 = -Infinity;
    for (let i = 0; i < pts.length; i++) {
      const x = pts[i][0]; const y = pts[i][1];
      if (x < x0) x0 = x;
      if (y < y0) y0 = y;
      if (x > x1) x1 = x;
      if (y > y1) y1 = y;
    }
    if (px < x0 - pad || px > x1 + pad || py < y0 - pad || py > y1 + pad) return false;
    if (pointInPoly(px, py, pts)) return true;
    if (pad > 0) {
      const padSq = pad * pad;
      for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
        if (pointToSegDistSq(px, py, pts[j][0], pts[j][1], pts[i][0], pts[i][1]) <= padSq) return true;
      }
    }
    return false;
  }
  const x = ob.x ?? 0;
  const y = ob.y ?? 0;
  const w = ob.w ?? 0;
  const h = ob.h ?? 0;
  if (w <= 0 || h <= 0) return false;
  if (px < x - pad || px > x + w + pad || py < y - pad || py > y + h + pad) return false;
  const cr = Math.max(0, Math.min(ob.r || 0, w * 0.5, h * 0.5));
  if (cr <= 0) return true;
  const ix0 = x + cr;
  const ix1 = x + w - cr;
  const iy0 = y + cr;
  const iy1 = y + h - cr;
  const dx = Math.max(ix0 - px, 0, px - ix1);
  const dy = Math.max(iy0 - py, 0, py - iy1);
  return dx * dx + dy * dy <= (cr + pad) * (cr + pad);
}

export function onPassage(x, y, pad = 0, map) {
  const entry = getMapEntry(map);
  if (entry.passages.some((p) => x >= p.x - pad && x <= p.x + p.w + pad && y >= p.y - pad && y <= p.y + p.h + pad)) {
    return true;
  }
  if (entry.bridges.some((b) => x >= b.x - pad && x <= b.x + b.w + pad && y >= b.y - pad && y <= b.y + b.h + pad)) {
    return true;
  }
  return false;
}

/**
 * Returns true if (x, y) lies inside any impassable terrain obstacle on `map`,
 * unless (x, y) is on a walkable passage or bridge cutting through it.
 */
export function isInsideObstacle(x, y, map, pad = 0) {
  const entry = getMapEntry(map);
  if (!entry.obstacles.length) return false;
  if (onPassage(x, y, 0, entry.mapRef)) return false;
  for (let i = 0; i < entry.obstacles.length; i++) {
    if (pointInSingleObstacle(x, y, entry.obstacles[i], pad)) return true;
  }
  return false;
}

export function isOpenGround(x, y, margin = 6, map) {
  const entry = getMapEntry(map);
  if (onRoad(x, y, margin, entry.mapRef)) return false;
  if (nearRiver(x, y, margin + 14, entry.mapRef)) return false;
  if (onPassage(x, y, margin, entry.mapRef)) return false;
  if (isInsideObstacle(x, y, entry.mapRef, margin)) return false;
  if (entry.town.radius > 0 && Math.hypot(x - entry.town.x, y - entry.town.y) < entry.town.radius + 8 + margin) return false;
  if (entry.lavaPools.some((p) => Math.hypot(x - p.x, (y - p.y) * 1.4) < (p.r || 40) + 16 + margin)) return false;
  if (entry.tidePools.some((p) => Math.hypot(x - p.x, (y - p.y) * 1.35) < (p.r || 36) + 14 + margin)) return false;
  return true;
}

// --- Shared Road, River & Obstacle Shapes ------------------------------------------
function wobbleRect(r, grow, seed) {
  const d = [];
  const horiz = r.w >= r.h;
  const x0 = r.x - grow;
  const y0 = r.y - grow;
  const x1 = r.x + r.w + grow;
  const y1 = r.y + r.h + grow;
  if (horiz) {
    for (let x = x0; x <= x1; x += 9) d.push([x, y0 + wob(x, seed)]);
    for (let x = x1; x >= x0; x -= 9) d.push([x, y1 + wob(x, seed + 9)]);
  } else {
    const cap = (y) => {
      const q = 1 - Math.min(1, Math.min(y - y0, y1 - y) / 26);
      return (x1 - x0) * 0.42 * (1 - Math.sqrt(Math.max(0, 1 - q * q)));
    };
    for (let y = y0; y <= y1; y += 6) d.push([x1 + wob(y, seed) - cap(y), y]);
    for (let y = y1; y >= y0; y -= 6) d.push([x0 + wob(y, seed + 9) + cap(y), y]);
  }
  const p = new Path2D();
  d.forEach(([x, y], i) => (i ? p.lineTo(x, y) : p.moveTo(x, y)));
  p.closePath();
  return p;
}

function offsetPolygonPoints(pts, grow) {
  const n = pts.length;
  if (n < 3 || Math.abs(grow) < 0.01) return pts;
  let area2 = 0;
  for (let i = 0; i < n; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % n];
    area2 += a[0] * b[1] - b[0] * a[1];
  }
  const sign = area2 >= 0 ? 1 : -1;
  const normals = [];
  for (let i = 0; i < n; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % n];
    const dx = b[0] - a[0];
    const dy = b[1] - a[1];
    const len = Math.hypot(dx, dy) || 1;
    normals.push([(sign * dy) / len, (-sign * dx) / len]);
  }
  const out = [];
  for (let i = 0; i < n; i++) {
    const nPrev = normals[(i + n - 1) % n];
    const nCurr = normals[i];
    let mx = nPrev[0] + nCurr[0];
    let my = nPrev[1] + nCurr[1];
    const mLen = Math.hypot(mx, my);
    if (mLen < 1e-4) {
      mx = nCurr[0];
      my = nCurr[1];
    } else {
      mx /= mLen;
      my /= mLen;
    }
    const dot = Math.max(0.45, mx * nCurr[0] + my * nCurr[1]);
    const scale = grow / dot;
    out.push([pts[i][0] + mx * scale, pts[i][1] + my * scale]);
  }
  return out;
}

function sampleRoundedRectPerimeter(x, y, w, h, r, step = 18) {
  const cr = Math.max(0, Math.min(r, w * 0.5, h * 0.5));
  const pts = [];
  const pushEdge = (x0, y0, x1, y1) => {
    const len = Math.hypot(x1 - x0, y1 - y0);
    const segs = Math.max(1, Math.round(len / step));
    for (let i = 0; i < segs; i++) {
      const t = i / segs;
      pts.push([x0 + (x1 - x0) * t, y0 + (y1 - y0) * t]);
    }
  };
  const pushArc = (cx, cy, a0, a1) => {
    if (cr < 1) return;
    const segs = Math.max(2, Math.round((cr * Math.abs(a1 - a0)) / Math.max(8, step * 0.6)));
    for (let i = 0; i < segs; i++) {
      const a = a0 + ((a1 - a0) * i) / segs;
      pts.push([cx + Math.cos(a) * cr, cy + Math.sin(a) * cr]);
    }
  };
  pushEdge(x + cr, y, x + w - cr, y);
  pushArc(x + w - cr, y + cr, -Math.PI / 2, 0);
  pushEdge(x + w, y + cr, x + w, y + h - cr);
  pushArc(x + w - cr, y + h - cr, 0, Math.PI / 2);
  pushEdge(x + w - cr, y + h, x + cr, y + h);
  pushArc(x + cr, y + h - cr, Math.PI / 2, Math.PI);
  pushEdge(x, y + h - cr, x, y + cr);
  pushArc(x + cr, y + cr, Math.PI, Math.PI * 1.5);
  return pts;
}

function tracePointsWithWobble(pts, wobbleAmp, seed) {
  const p = new Path2D();
  if (!pts.length) return p;
  if (wobbleAmp <= 0) {
    for (let i = 0; i < pts.length; i++) {
      if (i) p.lineTo(pts[i][0], pts[i][1]);
      else p.moveTo(pts[i][0], pts[i][1]);
    }
    p.closePath();
    return p;
  }
  // Subdivide long edges so organic rock/shore wobble looks natural everywhere
  const dense = [];
  const n = pts.length;
  for (let i = 0; i < n; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % n];
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const segs = Math.max(1, Math.round(len / 20));
    for (let k = 0; k < segs; k++) {
      const t = k / segs;
      dense.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
    }
  }
  const m = dense.length;
  for (let i = 0; i < m; i++) {
    const prev = dense[(i + m - 1) % m];
    const curr = dense[i];
    const next = dense[(i + 1) % m];
    const tx = next[0] - prev[0];
    const ty = next[1] - prev[1];
    const tlen = Math.hypot(tx, ty) || 1;
    const nx = ty / tlen;
    const ny = -tx / tlen;
    const d = (noise(curr[0] / 36 + seed, curr[1] / 36 + seed * 0.7) - 0.5) * 2 * wobbleAmp
      + (noise(curr[0] / 13 + seed * 1.7, curr[1] / 13) - 0.5) * wobbleAmp * 0.45;
    const wx = curr[0] + nx * d;
    const wy = curr[1] + ny * d;
    if (i) p.lineTo(wx, wy);
    else p.moveTo(wx, wy);
  }
  p.closePath();
  return p;
}

function buildObstaclePath(ob, grow = 0, wobbleAmp = 0, seed = 1) {
  if (isPolyObstacle(ob)) {
    const pts = offsetPolygonPoints(ob.points, grow);
    return tracePointsWithWobble(pts, wobbleAmp, seed);
  }
  const x = (ob.x ?? 0) - grow;
  const y = (ob.y ?? 0) - grow;
  const w = (ob.w ?? 0) + grow * 2;
  const h = (ob.h ?? 0) + grow * 2;
  if (w <= 1 || h <= 1) return null;
  const defaultR = ob.kind === 'ruin' ? 3 : 12;
  const baseR = ob.r !== undefined ? ob.r : defaultR;
  const cr = Math.max(0, Math.min(baseR + grow * 0.5, w * 0.48, h * 0.48));
  if (wobbleAmp <= 0) {
    const p = new Path2D();
    p.roundRect(x, y, w, h, cr);
    return p;
  }
  const pts = sampleRoundedRectPerimeter(x, y, w, h, cr, 18);
  return tracePointsWithWobble(pts, wobbleAmp, seed);
}

export function riverEdge(t, side, river, seedIdx = 0) {
  if (!river) return 0;
  const s = seedIdx * 17;
  const horiz = river.w > river.h;
  if (horiz) {
    return side < 0
      ? river.y + (noise(t / 48, 61 + s) - 0.5) * 16 + (noise(t / 15, 63 + s) - 0.5) * 5
      : river.y + river.h + (noise(t / 52, 71 + s) - 0.5) * 16 + (noise(t / 15, 73 + s) - 0.5) * 5;
  }
  return side < 0
    ? river.x + (noise(t / 48, 61 + s) - 0.5) * 17 + (noise(t / 15, 63 + s) - 0.5) * 5
    : river.x + river.w + (noise(t / 52, 71 + s) - 0.5) * 17 + (noise(t / 15, 73 + s) - 0.5) * 5;
}

export function riverShape(t0, t1, grow = 0, river = null, seedIdx = 0) {
  const p = new Path2D();
  if (!river) return p;
  const horiz = river.w > river.h;
  const a = Math.floor(t0 / 8) * 8;
  const b = Math.ceil(t1 / 8) * 8;
  if (horiz) {
    p.moveTo(a, riverEdge(a, -1, river, seedIdx) - grow);
    for (let x = a; x <= b; x += 8) p.lineTo(x, riverEdge(x, -1, river, seedIdx) - grow);
    for (let x = b; x >= a; x -= 8) p.lineTo(x, riverEdge(x, 1, river, seedIdx) + grow);
  } else {
    p.moveTo(riverEdge(a, -1, river, seedIdx) - grow, a);
    for (let y = a; y <= b; y += 8) p.lineTo(riverEdge(y, -1, river, seedIdx) - grow, y);
    for (let y = b; y >= a; y -= 8) p.lineTo(riverEdge(y, 1, river, seedIdx) + grow, y);
  }
  p.closePath();
  return p;
}

const OBSTACLE_LAYER_ORDER = {
  chasm: 0,
  water: 1,
  lava: 2,
  cliff: 3,
  cavern: 4,
  ruin: 5,
};

function getShapes(entry) {
  if (!entry.shapes) {
    const soil = entry.roads.map((r, i) => wobbleRect(r, 7, 11 + i * 20));
    const road = entry.roads.map((r, i) => wobbleRect(r, 0, 11 + i * 20));
    const crown = entry.roads.map((r, i) => {
      const horiz = r.w >= r.h;
      return wobbleRect({
        x: r.x + (horiz ? 6 : r.w * 0.24),
        y: r.y + (horiz ? r.h * 0.24 : 6),
        w: Math.max(4, r.w - (horiz ? 12 : r.w * 0.48)),
        h: Math.max(4, r.h - (horiz ? r.h * 0.48 : 12)),
      }, 0, 211 + i * 20);
    });
    const rivers = entry.rivers.map((rv, idx) => {
      const horiz = rv.w > rv.h;
      const start = horiz ? Math.max(-20, rv.x - 16) : Math.max(-20, rv.y - 16);
      const end = horiz ? Math.min(entry.width + 20, rv.x + rv.w + 16) : Math.min(entry.height + 20, rv.y + rv.h + 16);
      return {
        rv,
        idx,
        horiz,
        start,
        end,
        sand: riverShape(start, end, 15, rv, idx),
        wet: riverShape(start, end, 6, rv, idx),
        water: riverShape(start, end, 0, rv, idx),
        shadow: riverShape(start, end, 2, rv, idx),
      };
    });
    const obstacles = entry.obstacles.map((ob, idx) => {
      const kind = ob.kind || 'cliff';
      const bbox = getObstacleBBox(ob);
      const seed = (entry.seed * 0.13 + idx * 7.31) % 197;
      const wobble = kind === 'ruin' ? 0 : kind === 'water' || kind === 'lava' ? 2.8 : 2.1;
      const path = buildObstaclePath(ob, 0, wobble, seed);
      if (!path) return null;
      const cleanPath = buildObstaclePath(ob, 0, 0, seed) || path;
      const minDim = Math.min(bbox.w, bbox.h);
      const faceH = Math.min(24, Math.max(14, Math.round(bbox.h * 0.34)));
      const biome = biomeIdAt(bbox.cx, bbox.cy, entry.mapRef);
      return {
        ob,
        idx,
        kind,
        bbox,
        seed,
        faceH,
        biome,
        path,
        cleanPath,
        outerPath: kind === 'water'
          ? buildObstaclePath(ob, 11, wobble, seed)
          : kind === 'lava'
            ? buildObstaclePath(ob, 9, wobble, seed)
            : kind === 'chasm'
              ? buildObstaclePath(ob, 7, wobble, seed)
              : null,
        midPath: kind === 'water'
          ? buildObstaclePath(ob, 4, wobble, seed)
          : kind === 'lava'
            ? buildObstaclePath(ob, 4, wobble, seed)
            : null,
        deepPath1: (kind === 'water' || kind === 'lava' || kind === 'chasm') && minDim > 26
          ? buildObstaclePath(ob, -Math.min(11, minDim * 0.22), wobble * 0.7, seed + 3)
          : null,
        deepPath2: (kind === 'water' || kind === 'lava' || kind === 'chasm') && minDim > 58
          ? buildObstaclePath(ob, -Math.min(25, minDim * 0.34), wobble * 0.5, seed + 7)
          : null,
      };
    }).filter(Boolean).sort((a, b) => (OBSTACLE_LAYER_ORDER[a.kind] ?? 3) - (OBSTACLE_LAYER_ORDER[b.kind] ?? 3));

    entry.shapes = { soil, road, crown, rivers, obstacles };
  }
  return entry.shapes;
}

/** Expose cached obstacle Path2D & bbox entries for dynamic overlays in worldRenderer.js. */
export function getObstacleShapes(map) {
  const entry = getMapEntry(map);
  if (!entry.obstacles.length) return [];
  return getShapes(entry).obstacles;
}

// --- Ground Stamps (All 14 Biomes) -------------------------------------------------
function blades(c, r, n, h, spread, lean, cols) {
  for (let i = 0; i < n; i++) {
    const t = n > 1 ? i / (n - 1) - 0.5 : 0;
    const x = t * spread;
    const hh = h * (0.7 + r() * 0.5) * (1 - Math.abs(t) * 0.5);
    const tip = x + t * spread * 0.8 + lean + (r() - 0.5) * 2;
    fill(c, `M${x - 1.05} 0Q${x + (tip - x) * 0.3 - 0.8} ${-hh * 0.6} ${tip} ${-hh}Q${x + (tip - x) * 0.3 + 1.1} ${-hh * 0.5} ${x + 1.05} 0Z`, cols[(i + (r() * 2 | 0)) % cols.length]);
  }
}

const pebble = (c, x, y, s, col) => part(
  c,
  `M${x - 4 * s} ${y}C${x - 4 * s} ${y - 3.4 * s} ${x + 3 * s} ${y - 4 * s} ${x + 4.2 * s} ${y - 0.6 * s}C${x + 4.4 * s} ${y + 2.4 * s} ${x - 3.4 * s} ${y + 2.8 * s} ${x - 4 * s} ${y}Z`,
  col,
  { sh: 1.1 * s, hi: 0.5, ink: 0.6, inkCol: dark(col, 0.65) }
);

function flower(c, x, y, s, col, eye = '#ffe27a') {
  for (let i = 0; i < 5; i++) {
    const a = i * 1.257 - 0.4;
    fill(c, circleD(x + Math.cos(a) * 1.5 * s, y + Math.sin(a) * 1.3 * s, 1.15 * s), i > 2 ? dark(col, 0.2) : col);
  }
  fill(c, circleD(x, y, 0.85 * s), eye);
}

const G = GROUND;
const STAMPS = {
  meadow: [
    [5, (c, r) => blades(c, r, 6, 11, 9, 1, [G.meadow.edge, G.meadow.d, G.meadow.h])],
    [4, (c, r) => blades(c, r, 4, 7, 7, 0, [G.meadow.d, G.meadow.h])],
    [3, (c, r) => { const col = ['#ffffff', '#ffd6e6', '#ffe57a', '#b9d8ff', '#ff9a8a'][(r() * 5) | 0]; blades(c, r, 4, 6, 10, 0, [G.meadow.edge, G.meadow.d]); for (let i = 0; i < 4; i++) flower(c, (r() - 0.5) * 15, -3 - r() * 7, 0.85 + r() * 0.3, col); }],
    [2, (c, r) => { for (let i = 0; i < 7; i++) { const x = (r() - 0.5) * 20; const y = (r() - 0.5) * 9; fill(c, circleD(x, y, 2.2, 1.5), i % 2 ? G.meadow.d : G.meadow.h); } }],
    [1, (c, r) => { pebble(c, 0, 0, 1 + r() * 0.4, '#a7a596'); pebble(c, 6, 2, 0.6, '#c3c0ac'); }],
    [0.5, (c) => { for (const [x, s] of [[0, 1], [5.4, 0.7]]) { part(c, `M${x - 1.2 * s} 0L${x - 1 * s} ${-5 * s}H${x + 1 * s}L${x + 1.3 * s} 0Z`, '#f3e6cc', { sh: 0.6, hi: 0.3, ink: 0.6 }); part(c, `M${x - 4 * s} ${-4 * s}C${x - 4 * s} ${-9.6 * s} ${x + 4 * s} ${-9.6 * s} ${x + 4 * s} ${-4 * s}Q${x} ${-3 * s} ${x - 4 * s} ${-4 * s}Z`, '#d9503a', { sh: 1 * s, hi: 0.4, ink: 0.7 }); fill(c, circleD(x - 1.4 * s, -6.6 * s, 0.8 * s), '#fff3d6'); fill(c, circleD(x + 1.4 * s, -5.4 * s, 0.6 * s), '#fff3d6'); } }],
  ],
  cavern: [
    [3.5, (c, r) => { for (let i = 0; i < 4; i++) pebble(c, (r() - 0.5) * 18, (r() - 0.5) * 8, 0.5 + r() * 0.85, ['#5c6862', '#707e74', '#495452'][(r() * 3) | 0]); }],
    [3, (c, r) => blades(c, r, 5, 8, 9, 0.5, ['#2e5e46', '#4d8c5c', '#7ab570'])],
    [2.4, (c, r) => { const s = r() - 0.5; line(c, `M-14 ${2 + s * 4}L-6 -1L-1 ${3 + s * 3}L6 -1L14 ${1 - s * 3}M-1 ${3 + s * 3}L1 7`, rgba(G.cavern.edge, 0.85), 1.4); }],
    [1.6, (c, r) => { for (const [x, s] of [[-4, 0.9], [3.5, 0.7], [8, 0.55]]) { part(c, `M${x - 1 * s} 0V${-4.5 * s}H${x + 1 * s}V0Z`, '#a8d8d0', { sh: 0.4, ink: 0.5 }); part(c, `M${x - 3.6 * s} ${-3.8 * s}C${x - 3.6 * s} ${-8.4 * s} ${x + 3.6 * s} ${-8.4 * s} ${x + 3.6 * s} ${-3.8 * s}Z`, r() < 0.5 ? '#5fe8b8' : '#72d8ff', { sh: 0.8 * s, ink: 0.6 }); } }],
    [1.2, (c) => { part(c, 'M-11 2L-8 -5L2 -6L5 0L-2 5Z', '#5a6860', { sh: 1.5, ink: 0.7, inkCol: G.cavern.edge }); fill(c, gemD(-2, -2, 1.4, 2.2), '#7cf0b8'); }],
  ],
  quarry: [
    [3, (c, r) => { for (let i = 0; i < 4; i++) pebble(c, (r() - 0.5) * 18, (r() - 0.5) * 8, 0.4 + r() * 0.8, ['#a89a88', '#c4b196', '#8c7a6a'][(r() * 3) | 0]); }],
    [3, (c, r) => { const s = r() - 0.5; line(c, `M-14 ${3 + s * 4}L-7 0L-3 ${3 + s * 3}L4 -1L8 ${2 - s * 3}L15 -2M-3 ${3 + s * 3}L-1 7M4 -1L6 -6`, rgba(G.quarry.edge, 0.8), 1.3); line(c, `M-14 ${4.2 + s * 4}L-7 1.2L-3 ${4.2 + s * 3}L4 0.2`, rgba(G.quarry.h, 0.6), 0.8); }],
    [2, (c) => { part(c, 'M-12 2L-9 -5L1 -7L4 -1L-2 5Z', '#ad977a', { sh: 1.6, ink: 0.7, inkCol: G.quarry.edge }); part(c, 'M5 -1L9 -6L15 -3L13 4L5 5Z', '#a08a70', { sh: 1.4, ink: 0.7, inkCol: G.quarry.edge }); }],
    [2, (c, r) => blades(c, r, 5, 8, 8, 2, ['#7f7a42', '#b3a656', '#5e5a38'])],
    [0.8, (c) => { pebble(c, 0, 0, 1.6, '#7e6d64'); for (const [x, y] of [[-2, -1], [1.6, -2.4], [3, 0.6]]) { fill(c, gemD(x, y, 1.2, 1.7), '#ffc65a'); fill(c, gemD(x - 0.2, y - 0.3, 0.5, 0.8), '#fff3c4'); } }],
  ],
  shoals: [
    [3.5, (c, r) => { const k = 9 + r() * 6; line(c, `M-14 1Q-4 -3 ${k} 1`, rgba('#f3f2d6', 0.55), 1.3); line(c, `M-10 5Q0 2 ${k - 3} 5`, rgba('#2f8aa0', 0.35), 1); }],
    [2.8, (c, r) => blades(c, r, 5, 10, 9, 2, ['#2b7f7c', '#4cb09a', '#8fd6b4'])],
    [2.2, (c, r) => { for (let i = 0; i < 3; i++) pebble(c, (r() - 0.5) * 16, (r() - 0.5) * 7, 0.5 + r() * 0.7, ['#d6d2b8', '#a6c6c4', '#e8dec4'][(r() * 3) | 0]); }],
    [1.6, (c) => { part(c, 'M-12 0C-12 -5 -3 -6 2 -4C8 -6 13 -3 12 2C11 6 -11 6 -12 0Z', '#49b8cc', { sh: 0, hi: 1, ink: 0.9, inkCol: '#246e82', light: '#dcfbff' }); line(c, 'M-6 0Q-2 -2 2 0', 'rgba(240,253,255,.85)', 0.8); }],
    [1.2, (c, r) => { const col = r() < 0.5 ? '#ff9680' : '#f4d4b0'; part(c, 'M-5 2C-6 -4 0 -7 5 -3C6 1 2 4 -5 2Z', col, { sh: 0.8, ink: 0.6 }); line(c, 'M-3 1L2 -4M-1 2L3 -2', dark(col, 0.4), 0.7); }],
  ],
  river: [
    [4, (c, r) => blades(c, r, 6, 11, 9, 1, [G.river.edge, G.river.d, G.river.h])],
    [2.6, (c, r) => { for (let i = 0; i < 4; i++) { const x = -6 + i * 4 + r() * 2; const h = 12 + r() * 7; line(c, `M${x} 0Q${x + 0.4} ${-h * 0.5} ${x + 1.4} ${-h}`, G.river.edge, 1.3); part(c, `M${x + 0.2} ${-h + 1}Q${x - 0.4} ${-h - 5} ${x + 1.8} ${-h - 5.4}Q${x + 3.4} ${-h - 4.4} ${x + 2.4} ${-h + 1}Z`, '#8a5a34', { sh: 0.6, hi: 0.3, ink: 0.6 }); } blades(c, r, 4, 8, 12, 0, [G.river.edge, G.river.h]); }],
    [2, (c, r) => { for (let i = 0; i < 3; i++) pebble(c, (r() - 0.5) * 16, (r() - 0.5) * 7, 0.5 + r() * 0.8, ['#7f9aa0', '#a4bdb8', '#6a8790'][(r() * 3) | 0]); }],
    [1, (c) => { part(c, 'M-13 0C-13 -6 -4 -6 1 -5C8 -7 14 -4 13 1C12 6 -12 7 -13 0Z', '#3f9fc0', { sh: 0, hi: 1, ink: 1, inkCol: '#256374', light: '#c4f0fa' }); line(c, 'M-7 0Q-3 -2 1 0M2 3Q5 1.6 8 3', 'rgba(230,250,255,.8)', 0.8); }],
    [1.2, (c, r) => { for (let i = 0; i < 5; i++) { const a = -2.6 + i * 0.52; line(c, `M0 0Q${Math.cos(a) * 6} ${Math.sin(a) * 9} ${Math.cos(a) * 12} ${Math.sin(a) * 7}`, i % 2 ? G.river.edge : G.river.h, 1.9); } }],
  ],
  trench: [
    [3.2, (c, r) => blades(c, r, 5, 13, 9, 3, ['#173660', '#2b6a94', '#56b4cc'])],
    [2.5, (c, r) => { for (let i = 0; i < 3; i++) pebble(c, (r() - 0.5) * 16, (r() - 0.5) * 8, 0.5 + r() * 0.8, ['#36507d', '#4c6d9c', '#263a62'][(r() * 3) | 0]); }],
    [2, (c, r) => { const col = r() < 0.5 ? '#ff7c98' : '#4ee2d0'; line(c, 'M0 2V-9M0 -3L-5 -8M0 -5L5 -10M-5 -8L-7 -12M5 -10L7 -13', INK, 3.2); line(c, 'M0 2V-9M0 -3L-5 -8M0 -5L5 -10M-5 -8L-7 -12M5 -10L7 -13', col, 1.7); }],
    [1.4, (c, r) => { const k = 8 + r() * 8; line(c, `M-14 2Q-4 -2 ${k} 2`, rgba('#67c5e8', 0.34), 1.2); }],
    [0.9, (c) => { pebble(c, 0, 1, 1.3, '#2b406b'); fill(c, circleD(0, -2, 2.2), '#a8f2ff'); fill(c, circleD(-0.7, -2.7, 0.7), '#fff'); }],
  ],
  steppe: [
    [4.5, (c, r) => blades(c, r, 6, 11, 9, 3, ['#8a5c22', '#c89238', '#e6c268'])],
    [3, (c, r) => { const s = r() - 0.5; line(c, `M-14 ${2 + s * 4}L-6 0L-1 ${3 + s * 2}L6 -1L13 ${2 - s * 3}`, rgba(G.steppe.edge, 0.72), 1.2); }],
    [2.2, (c, r) => { for (let i = 0; i < 4; i++) pebble(c, (r() - 0.5) * 18, (r() - 0.5) * 8, 0.45 + r() * 0.75, ['#b37c4a', '#cf9c62', '#8f5e38'][(r() * 3) | 0]); }],
    [1.4, (c, r) => { blades(c, r, 4, 7, 8, 2, ['#7c5424', '#c89238']); for (let i = 0; i < 3; i++) flower(c, (r() - 0.5) * 12, -4 - r() * 5, 0.8, '#ffae42', '#fff3b8'); }],
    [1, (c) => { line(c, 'M-10 3L-2 -1L7 -3M-2 -1L4 4M-5 1L-8 -4', '#6b4326', 1.4); }],
  ],
  ember: [
    [0.8, (c, r) => { const s = r() * 4; const d = `M-17 ${4 - s}L-10 0L-5 ${3 - s * 0.4}L1 -3L7 0L10 ${-4 + s}L18 -5M-5 ${3 - s * 0.4}L-3 9M7 0L10 6`; line(c, d, '#1c1220', 4); line(c, d, '#e0401c', 2.2); line(c, d, '#ffb23e', 0.9); }],
    [3, (c, r) => { for (let i = 0; i < 4; i++) { const x = (r() - 0.5) * 18; const y = (r() - 0.5) * 8; const s = 0.6 + r() * 0.8; part(c, `M${x - 4 * s} ${y + 2 * s}L${x - 1 * s} ${y - 5 * s}L${x + 2 * s} ${y - 3 * s}L${x + 4 * s} ${y + 2 * s}Z`, '#4a3840', { sh: 1.2 * s, hi: 0.5, ink: 0.7 }); } }],
    [1.6, (c) => { for (const [x, y] of [[-8, 0], [0, 0], [8, 0], [-4, -6.6], [4, -6.6]]) { part(c, `M${x - 4} ${y}L${x - 2} ${y - 3.2}H${x + 2}L${x + 4} ${y}L${x + 2} ${y + 3.2}H${x - 2}Z`, '#5f474a', { sh: 1, hi: 0.5, ink: 0.8, inkCol: '#1f1622' }); } }],
    [2, (c, r) => blades(c, r, 5, 8, 8, 0, ['#8a2f24', '#d25a2a', '#4a2028'])],
    [2, (c, r) => { for (let i = 0; i < 3; i++) fill(c, circleD((r() - 0.5) * 18, (r() - 0.5) * 8, 4 + r() * 6, 2 + r() * 2), 'rgba(24,16,26,.24)'); }],
    [0.25, (c) => { part(c, 'M-6 0C-7 -6 1 -9 4 -5C6 -4 6 -1 4 0L3 2H-2L-3 0Z', '#e6d6bc', { sh: 1.1, ink: 0.8 }); fill(c, circleD(-1.4, -3.4, 1.3), INK); fill(c, circleD(2.4, -3.2, 1.1), INK); }],
  ],
  caldera: [
    [1.6, (c, r) => { const s = r() * 4; const d = `M-16 ${3 - s}L-8 -1L-3 ${3 - s * 0.4}L4 -3L11 1L17 -4M-3 ${3 - s * 0.4}L-1 8`; line(c, d, '#120b16', 4.4); line(c, d, '#ff4d1c', 2.4); line(c, d, '#ffd36b', 1); }],
    [3.2, (c, r) => { for (let i = 0; i < 4; i++) { const x = (r() - 0.5) * 18; const y = (r() - 0.5) * 8; const s = 0.6 + r() * 0.85; part(c, `M${x - 3.6 * s} ${y + 2 * s}L${x - 0.6 * s} ${y - 6.2 * s}L${x + 2.6 * s} ${y - 3.4 * s}L${x + 3.8 * s} ${y + 2 * s}Z`, '#362834', { sh: 1.2 * s, hi: 0.6, ink: 0.7 }); } }],
    [2.2, (c, r) => { for (let i = 0; i < 3; i++) fill(c, circleD((r() - 0.5) * 18, (r() - 0.5) * 8, 5 + r() * 6, 2.5 + r() * 2), 'rgba(15,10,18,.34)'); }],
    [1.6, (c) => { part(c, 'M-9 2L-5 -4H5L9 2L4 5H-4Z', '#42313a', { sh: 1.2, ink: 0.8 }); fill(c, circleD(0, -1, 3.2, 1.6), '#ff6a1f'); fill(c, circleD(0, -1, 1.4, 0.8), '#ffe27a'); }],
  ],
  gale: [
    [6, (c, r) => blades(c, r, 6, 13, 8, 8, [G.gale.edge, G.gale.d, G.gale.h, '#c8e6b8'])],
    [3, (c, r) => blades(c, r, 4, 9, 8, 6, [G.gale.d, G.gale.h])],
    [2, (c, r) => { blades(c, r, 4, 8, 8, 5, [G.gale.edge, G.gale.d]); for (let i = 0; i < 4; i++) flower(c, 3 + (r() - 0.5) * 13, -5 - r() * 6, 0.8, '#eafcff', '#7fd4c0'); }],
    [1.2, (c, r) => { for (let i = 0; i < 3; i++) pebble(c, (r() - 0.5) * 16, (r() - 0.5) * 7, 0.5 + r() * 0.7, '#8fa3a0'); }],
    [0.5, (c) => { pebble(c, 0, 1, 1.7, '#7d918f'); pebble(c, 0.6, -3.4, 1.15, '#98aba6'); pebble(c, -0.2, -6.8, 0.75, '#b9c9c0'); }],
    [1.5, (c, r) => { const k = 8 + r() * 8; line(c, `M-16 2Q-4 -4 ${k} 0`, rgba('#d6f7dc', 0.38), 1.3); line(c, `M-10 6Q0 1 ${k - 2} 5`, rgba('#d6f7dc', 0.26), 1); }],
  ],
  crags: [
    [3.4, (c, r) => { for (let i = 0; i < 4; i++) pebble(c, (r() - 0.5) * 18, (r() - 0.5) * 8, 0.45 + r() * 0.85, ['#b4c0be', '#cfd9d4', '#8f9ca0'][(r() * 3) | 0]); }],
    [2.6, (c, r) => { const s = r() - 0.5; line(c, `M-15 ${2 + s * 4}L-6 -1L0 ${3 + s * 2}L7 -2L15 1`, rgba(G.crags.edge, 0.75), 1.3); line(c, `M-15 ${3.2 + s * 4}L-6 0.2L0 ${4.2 + s * 2}`, rgba('#f2faf6', 0.65), 0.8); }],
    [2.4, (c, r) => blades(c, r, 5, 9, 8, 6, ['#5f7e78', '#89b0a0', '#b8d6c4'])],
    [1.8, (c) => { part(c, 'M-12 2L-8 -5L3 -6L6 0L-1 5Z', '#bcc8c4', { sh: 1.5, ink: 0.7, inkCol: G.crags.edge }); }],
    [1.2, (c, r) => { const k = 8 + r() * 8; line(c, `M-15 1Q-3 -4 ${k} 0`, rgba('#f2fff8', 0.45), 1.2); }],
  ],
  ruins: [
    [2.4, (c, r) => { for (const [x, y] of [[-9, -5], [0.4, -5.4], [-9.4, 3.6], [0, 3.4], [9.6, 3]]) { if (r() < 0.24) continue; const j = (r() - 0.5) * 1.6; part(c, `M${x - 4.3 + j} ${y - 3.8}L${x + 4.2} ${y - 4 + j}L${x + 4.4} ${y + 3.6}L${x - 4.2} ${y + 3.9}Z`, ['#7b6fa6', '#6b6096', '#8a7eb6'][(r() * 3) | 0], { sh: 1.1, hi: 0.5, ink: 0.7, inkCol: G.ruins.edge }); if (r() < 0.3) line(c, `M${x - 2} ${y}L${x} ${y - 2}L${x + 2} ${y}L${x} ${y + 2}Z`, '#d79bf5', 0.8); } }],
    [2, (c, r) => blades(c, r, 5, 9, 8, 0, ['#3a3068', '#8d78c8', '#c58ae0'])],
    [2, (c, r) => { for (let i = 0; i < 4; i++) pebble(c, (r() - 0.5) * 17, (r() - 0.5) * 8, 0.4 + r() * 0.7, ['#7b6fa6', '#9a8ec2'][(r() * 2) | 0]); }],
    [1.3, (c, r) => { const col = ['#f28bf0', '#7be3ff', '#b79bff'][(r() * 3) | 0]; for (const [x, h, t] of [[-3.4, 7, -1.6], [0.4, 11, 0.4], [4, 6, 2]]) part(c, `M${x - 1.5} 0L${x - 1.7 + t} ${-h * 0.65}L${x + t} ${-h}L${x + 1.6 + t} ${-h * 0.6}L${x + 1.5} 0Z`, col, { sh: 0.9, hi: 0.4, ink: 0.7, light: '#fff' }); }],
    [0.6, (c) => { c.globalAlpha = 0.55; line(c, `${circleD(0, 0, 14, 7.6)}${circleD(0, 0, 10, 5.2)}M-10 0L5 -4.6L5 4.6Z`, '#d79bf5', 1); c.globalAlpha = 1; }],
    [1, (c, r) => { blades(c, r, 3, 7, 6, 0, ['#3a3068', '#6b5aa8']); for (let i = 0; i < 3; i++) flower(c, (r() - 0.5) * 10, -5 - r() * 5, 0.8, '#e8c8ff', '#fff'); }],
  ],
  prism: [
    [2.8, (c, r) => { const cols = ['#7be3ff', '#ff8bf0', '#ffe07a', '#b79bff']; for (const [x, h, t, ci] of [[-4.4, 8, -1.8, (r() * 4) | 0], [0.4, 13, 0.3, (r() * 4) | 0], [4.6, 7.5, 2, (r() * 4) | 0]]) part(c, `M${x - 1.6} 0L${x - 1.8 + t} ${-h * 0.65}L${x + t} ${-h}L${x + 1.7 + t} ${-h * 0.6}L${x + 1.6} 0Z`, cols[ci], { sh: 0.9, hi: 0.5, ink: 0.7, light: '#fff' }); }],
    [2, (c, r) => { const s = r() * 4; const d = `M-15 ${3 - s}L-7 -1L-1 ${2 - s * 0.4}L6 -3L15 1`; line(c, d, '#1c1238', 3.4); line(c, d, '#7be3ff', 1.6); line(c, d, '#ff8bf0', 0.7); }],
    [2, (c, r) => { for (let i = 0; i < 4; i++) pebble(c, (r() - 0.5) * 18, (r() - 0.5) * 8, 0.45 + r() * 0.75, ['#6c5ca6', '#567ab4', '#8668b8'][(r() * 3) | 0]); }],
    [1.6, (c, r) => { for (let i = 0; i < 5; i++) fill(c, gemD((r() - 0.5) * 18, (r() - 0.5) * 10, 1.2, 1.8), ['#7be3ff', '#ff8bf0', '#ffe07a'][i % 3]); }],
  ],
  sanctum: [
    [2.8, (c, r) => { for (const [x, y] of [[-9, -5], [0.4, -5.2], [-9, 3.6], [0.4, 3.4], [9.8, 3.2]]) { if (r() < 0.2) continue; part(c, `M${x - 4.4} ${y - 3.6}H${x + 4.4}V${y + 3.6}H${x - 4.4}Z`, ['#6c76a4', '#7e88b4', '#5b6492'][(r() * 3) | 0], { sh: 1, hi: 0.5, ink: 0.7, inkCol: G.sanctum.edge }); if (r() < 0.35) line(c, `M${x - 2} ${y}H${x + 2}M${x} ${y - 2}V${y + 2}`, '#ffe9a3', 0.8); } }],
    [1.8, (c) => { c.globalAlpha = 0.62; line(c, `${circleD(0, 0, 13, 7)}${circleD(0, 0, 8, 4.4)}M-13 0H13M0 -7V7`, '#ffe9a3', 0.9); c.globalAlpha = 1; }],
    [1.8, (c, r) => blades(c, r, 5, 8, 8, 0, ['#4c5c90', '#8fa2d6', '#c8d8ff'])],
    [1.4, (c, r) => { for (let i = 0; i < 3; i++) pebble(c, (r() - 0.5) * 16, (r() - 0.5) * 7, 0.5 + r() * 0.7, ['#8b95bf', '#aeb8dd'][(r() * 2) | 0]); }],
  ],
};

const VARIANTS = 4;
const stampCache = new Map();

export function stampSet(id, ppu = 1) {
  const safeId = STAMPS[id] ? id : 'meadow';
  const key = `${safeId}|${ppu}`;
  let set = stampCache.get(key);
  if (set) return set;
  set = [];
  let total = 0;
  STAMPS[safeId].forEach(([weight, draw], k) => {
    const imgs = [];
    for (let v = 0; v < VARIANTS; v++) {
      const cv = makeCanvas(48 * ppu, 40 * ppu);
      const c = cv.getContext('2d');
      c.setTransform(ppu, 0, 0, ppu, 24 * ppu, 27 * ppu);
      draw(c, rng(k * 97 + v * 13 + safeId.length * 7));
      imgs.push(cv);
    }
    total += weight;
    set.push({ upto: total, imgs });
  });
  set.total = total;
  stampCache.set(key, set);
  return set;
}

// --- Chunk Painting ----------------------------------------------------------------
function paintRoads(c, entry, box) {
  if (!entry.roads.length) return;
  const s = getShapes(entry);
  const r = rng(4242 + entry.seed);
  c.fillStyle = 'rgba(40,26,34,.34)';
  s.soil.forEach((p) => { c.save(); c.translate(2, 3); c.fill(p); c.restore(); });
  c.fillStyle = '#7a5a3e';
  s.soil.forEach((p) => c.fill(p));
  c.fillStyle = '#b48d5f';
  s.road.forEach((p) => c.fill(p));
  c.fillStyle = '#cfab76';
  s.crown.forEach((p) => c.fill(p));

  for (const rd of entry.roads) {
    const horiz = rd.w >= rd.h;
    const len = horiz ? rd.w : rd.h;
    const wid = horiz ? rd.h : rd.w;
    for (let t = 2; t < len; t += 5.4) {
      const u = r() < 0.7 ? (r() < 0.5 ? r() * 0.22 : 1 - r() * 0.22) : r();
      const along = t + (r() - 0.5) * 5;
      const x = horiz ? rd.x + along : rd.x + u * wid;
      const y = horiz ? rd.y + u * wid : rd.y + along;
      const sz = 0.55 + r() * 0.65;
      const tone = r();
      if (x < box.x - 10 || x > box.x + CHUNK + 10 || y < box.y - 10 || y > box.y + CHUNK + 10) continue;
      pebble(c, x, y, sz, tone < 0.4 ? '#c9ae86' : tone < 0.75 ? '#a88a66' : '#8f7a68');
    }
    for (let t = 0; t < len; t += 12) {
      for (const lane of [0.36, 0.64]) {
        const a = rd.x + (horiz ? t : wid * lane + (r() - 0.5) * 3);
        const b = rd.y + (horiz ? wid * lane + (r() - 0.5) * 3 : t);
        if (a < box.x - 16 || a > box.x + CHUNK + 16 || b < box.y - 16 || b > box.y + CHUNK + 16) continue;
        c.fillStyle = 'rgba(122,86,54,.3)';
        c.beginPath();
        c.ellipse(a, b, horiz ? 9 : 2, horiz ? 2 : 9, 0, 0, TAU);
        c.fill();
      }
    }
  }
}

function paintRiverBeds(c, entry) {
  const s = getShapes(entry);
  if (!s.rivers.length) return;
  for (const rinfo of s.rivers) {
    const { rv, horiz, sand, wet, water, shadow } = rinfo;
    c.fillStyle = 'rgba(30,40,46,.28)';
    c.save(); c.translate(0, 3); c.fill(sand); c.restore();
    c.fillStyle = '#cdb587';
    c.fill(sand);
    c.fillStyle = '#94805f';
    c.fill(wet);
    const g = horiz
      ? c.createLinearGradient(0, rv.y - 6, 0, rv.y + rv.h + 6)
      : c.createLinearGradient(rv.x - 6, 0, rv.x + rv.w + 6, 0);
    g.addColorStop(0, '#5fc3c9');
    g.addColorStop(0.14, '#2f9dc0');
    g.addColorStop(0.5, '#1c6ba6');
    g.addColorStop(0.86, '#2f9dc0');
    g.addColorStop(1, '#5fc3c9');
    c.fillStyle = g;
    c.fill(water);
    c.save();
    c.clip(water);
    c.strokeStyle = 'rgba(12,40,72,.45)';
    c.lineWidth = 9;
    c.translate(1, -1);
    c.stroke(shadow);
    c.restore();
  }
}

// --- Painted Terrain Obstacles (Cliff, Cavern, Water, Lava, Ruin, Chasm) ----------
const CLIFF_PALETTES = {
  meadow:  { cap: '#37483b', capHi: '#4a5f4c', capSh: '#25322b', face: '#564b45', faceDk: '#342c2e', lip: '#7d6e62' },
  cavern:  { cap: '#262f2e', capHi: '#374340', capSh: '#182022', face: '#2e363c', faceDk: '#1b2028', lip: '#4f5a60' },
  quarry:  { cap: '#5a4d42', capHi: '#726254', capSh: '#403630', face: '#5e493b', faceDk: '#3a2c27', lip: '#8a725c' },
  shoals:  { cap: '#3c555d', capHi: '#517076', capSh: '#283d46', face: '#3f5561', faceDk: '#253642', lip: '#6c8992' },
  river:   { cap: '#304942', capHi: '#436054', capSh: '#1f3330', face: '#444e4e', faceDk: '#293236', lip: '#697570' },
  trench:  { cap: '#1a2742', capHi: '#293b5c', capSh: '#111a30', face: '#1c2640', faceDk: '#10162a', lip: '#384a6c' },
  steppe:  { cap: '#5a4536', capHi: '#735946', capSh: '#3f2f27', face: '#593d2d', faceDk: '#36241e', lip: '#86634a' },
  ember:   { cap: '#2c212a', capHi: '#40303a', capSh: '#1b141d', face: '#2b1f29', faceDk: '#18101b', lip: '#543e46' },
  caldera: { cap: '#201823', capHi: '#322533', capSh: '#130d17', face: '#211723', faceDk: '#110b15', lip: '#453240' },
  gale:    { cap: '#324f49', capHi: '#46685f', capSh: '#213836', face: '#455457', faceDk: '#2b363c', lip: '#6c8080' },
  crags:   { cap: '#556168', capHi: '#6e7c82', capSh: '#3d4850', face: '#4b5760', faceDk: '#2e3741', lip: '#829096' },
  ruins:   { cap: '#342e50', capHi: '#48406a', capSh: '#221d38', face: '#352e50', faceDk: '#1f1a35', lip: '#605688' },
  prism:   { cap: '#2c2754', capHi: '#403b71', capSh: '#1c183b', face: '#2c2650', faceDk: '#191436', lip: '#575291' },
  sanctum: { cap: '#2e3450', capHi: '#434b6e', capSh: '#1e2339', face: '#303652', faceDk: '#1c2036', lip: '#5e668c' },
};

const RUIN_PALETTES = {
  meadow:  { top: '#423f3c', topHi: '#5a554f', face: '#524c47', faceDk: '#302c2b', moss: '#3d663a', crack: '#1b181a', trim: '#746c62' },
  cavern:  { top: '#202829', topHi: '#313c3d', face: '#2d3737', faceDk: '#171d1f', moss: '#3e6e52', crack: '#0f1417', trim: '#4b5a5a' },
  quarry:  { top: '#4b423a', topHi: '#63584c', face: '#5c4f43', faceDk: '#372e29', moss: '#52633b', crack: '#201915', trim: '#7e705f' },
  steppe:  { top: '#493d34', topHi: '#615144', face: '#5a493b', faceDk: '#342822', moss: '#636638', crack: '#201713', trim: '#7c6755' },
  ember:   { top: '#281f25', topHi: '#3c2f37', face: '#32262f', faceDk: '#1a121b', moss: '#8f4226', crack: '#0f0911', trim: '#58444c' },
  caldera: { top: '#201821', topHi: '#332733', face: '#291f2a', faceDk: '#130d17', moss: '#a34624', crack: '#0b060e', trim: '#4e3a46' },
  shoals:  { top: '#33454d', topHi: '#495f67', face: '#415660', faceDk: '#23323c', moss: '#3d7366', crack: '#142027', trim: '#637d86' },
  river:   { top: '#354244', topHi: '#4b5a5b', face: '#445255', faceDk: '#253035', moss: '#3a6b4c', crack: '#151e23', trim: '#657676' },
  trench:  { top: '#1e2a41', topHi: '#304160', face: '#283756', faceDk: '#141d33', moss: '#336675', crack: '#0c1223', trim: '#4c6083' },
  gale:    { top: '#273b3c', topHi: '#3a5253', face: '#384d51', faceDk: '#1d2b31', moss: '#487a62', crack: '#121c21', trim: '#5a7374' },
  crags:   { top: '#434d53', topHi: '#5a666d', face: '#525e65', faceDk: '#303941', moss: '#527064', crack: '#1b2228', trim: '#748189' },
  ruins:   { top: '#292344', topHi: '#3d355e', face: '#3b335c', faceDk: '#201b39', moss: '#7c62a8', crack: '#130f25', trim: '#60568d' },
  prism:   { top: '#242048', topHi: '#373264', face: '#352f61', faceDk: '#1b173b', moss: '#5c8cb8', crack: '#100d28', trim: '#5c5797' },
  sanctum: { top: '#252a42', topHi: '#394060', face: '#353c5b', faceDk: '#1d2137', moss: '#9c8c60', crack: '#101323', trim: '#5c668d' },
};

const CAVERN_GLINTS = {
  earth: ['#d4aa54', '#68ad78'],
  water: ['#72c2d6', '#98d8e0'],
  fire:  ['#d67042', '#e0a256'],
  wind:  ['#80c9a4', '#b8dfd0'],
  prism: ['#a88cd9', '#7ac8e6'],
  aether: ['#dfd098', '#9fb8e8'],
};

function worldCellRng(gx, gy, seed) {
  return rng(((gx + 4096) * 73856093) ^ ((gy + 4096) * 19349663) ^ Math.round(seed * 997));
}

function paintCliffObstacle(c, info, box) {
  const { path, bbox, faceH, biome, seed } = info;
  const pal = CLIFF_PALETTES[biome] || CLIFF_PALETTES.meadow;
  const x0 = Math.max(bbox.x0 - 24, box.x - 24);
  const y0 = Math.max(bbox.y0 - 24, box.y - 24);
  const x1 = Math.min(bbox.x1 + 24, box.x + CHUNK + 24);
  const y1 = Math.min(bbox.y1 + 24, box.y + CHUNK + 24);

  // 1. Bolder grounded cast drop shadow on bottom/east edge for strong elevation separation
  c.save();
  c.fillStyle = 'rgba(14, 8, 28, 0.28)';
  c.translate(12, 18);
  c.fill(path);
  c.restore();
  c.save();
  c.fillStyle = 'rgba(14, 8, 28, 0.46)';
  c.translate(6, 11);
  c.fill(path);
  c.restore();

  // 2. Stratified vertical rock face along full silhouette (exposed along lower edges)
  c.save();
  c.fillStyle = pal.faceDk;
  c.fill(path);
  c.clip(path);

  const faceGrad = c.createLinearGradient(0, bbox.y0, 0, bbox.y1);
  faceGrad.addColorStop(0, pal.face);
  faceGrad.addColorStop(0.65, pal.faceDk);
  faceGrad.addColorStop(1, dark(pal.faceDk, 0.34));
  c.fillStyle = faceGrad;
  c.fillRect(x0, y0, x1 - x0, y1 - y0);

  // Deterministic horizontal rock strata & vertical cliff cracks
  const stepX = 26;
  const gx0 = Math.floor(x0 / stepX) - 1;
  const gx1 = Math.ceil(x1 / stepX) + 1;
  const gy0 = Math.floor(y0 / 22) - 1;
  const gy1 = Math.ceil(y1 / 22) + 1;
  c.lineCap = 'round';
  for (let gy = gy0; gy <= gy1; gy++) {
    const sy = gy * 22;
    for (let gx = gx0; gx <= gx1; gx++) {
      const r = worldCellRng(gx, gy, seed + 11);
      const sx = gx * stepX + r() * 13;
      const w = 13 + r() * 19;
      c.strokeStyle = rgba(pal.lip, 0.38);
      c.lineWidth = 1.4;
      c.beginPath();
      c.moveTo(sx, sy + 6);
      c.lineTo(sx + w, sy + 7 + (r() - 0.5) * 2.4);
      c.stroke();
      c.strokeStyle = rgba(INK, 0.46);
      c.lineWidth = 1.3;
      c.beginPath();
      c.moveTo(sx + w * 0.4, sy);
      c.lineTo(sx + w * 0.4 + (r() - 0.5) * 4, sy + 18);
      c.stroke();
    }
  }

  // 3. Darkened & desaturated highland slate/moss plateau cap shifted UP by faceH
  c.save();
  c.translate(0, -faceH);
  c.fillStyle = pal.cap;
  c.fill(path);

  c.save();
  c.clip(path);
  // Subtle interior shading + elevation contour rim inside cap
  c.strokeStyle = rgba(pal.capSh, 0.65);
  c.lineWidth = 12;
  c.stroke(path);

  // Rock striations, shadowed slate patches & subtle cross-hatch elevation contours
  const capCell = 34;
  const cgx0 = Math.floor(x0 / capCell) - 1;
  const cgx1 = Math.ceil(x1 / capCell) + 1;
  const cgy0 = Math.floor((y0 + faceH) / capCell) - 1;
  const cgy1 = Math.ceil((y1 + faceH) / capCell) + 1;
  c.lineCap = 'round';
  for (let gy = cgy0; gy <= cgy1; gy++) {
    for (let gx = cgx0; gx <= cgx1; gx++) {
      const r = worldCellRng(gx, gy, seed + 29);
      const px = gx * capCell + r() * capCell;
      const py = gy * capCell + r() * capCell;
      const rx = 8 + r() * 14;
      const ry = 4.5 + r() * 7;
      // Angular shadowed highland rock patch
      c.fillStyle = rgba(r() < 0.45 ? pal.capHi : pal.capSh, 0.36);
      c.beginPath();
      c.ellipse(px, py, rx, ry, (r() - 0.5) * 0.45, 0, TAU);
      c.fill();

      // Rock striation / elevation contour hatch line
      const sx = px - 9;
      const sy = py + (r() - 0.5) * 6;
      const len = 14 + r() * 12;
      const tilt = (r() - 0.5) * 3.5;
      c.strokeStyle = rgba(INK, 0.32);
      c.lineWidth = 1.15;
      c.beginPath();
      c.moveTo(sx, sy);
      c.lineTo(sx + len * 0.5, sy - 1.5 + tilt * 0.5);
      c.lineTo(sx + len, sy + tilt);
      c.stroke();
      c.strokeStyle = rgba(pal.lip, 0.28);
      c.lineWidth = 0.85;
      c.beginPath();
      c.moveTo(sx + 1, sy + 1.4);
      c.lineTo(sx + len * 0.5, sy - 0.1 + tilt * 0.5);
      c.lineTo(sx + len - 1, sy + tilt + 1.3);
      c.stroke();

      // Subtle diagonal elevation cross-hatch strokes
      if (r() < 0.58) {
        c.strokeStyle = rgba(pal.capSh, 0.45);
        c.lineWidth = 0.9;
        for (let h = 0; h < 3; h++) {
          const hx = px - 6 + h * 5.2;
          const hy = py + 5;
          c.beginPath();
          c.moveTo(hx, hy);
          c.lineTo(hx + 3.4, hy + 4.8);
          c.stroke();
        }
      }
    }
  }

  // Crisp upper-left rim bevel highlight inside plateau cap
  c.strokeStyle = 'rgba(248, 240, 214, 0.46)';
  c.lineWidth = 3.8;
  c.translate(2, 2);
  c.stroke(path);
  c.restore();

  // Crisp plateau rim lip highlight + bold ink edge separating cap from vertical rock face
  c.strokeStyle = rgba(pal.lip, 0.72);
  c.lineWidth = 2.6;
  c.save(); c.translate(0, -1.5); c.stroke(path); c.restore();
  c.strokeStyle = INK;
  c.lineWidth = 2.1;
  c.stroke(path);
  c.restore();

  // Subtle north-edge rim highlight along full silhouette
  c.strokeStyle = 'rgba(248, 240, 214, 0.28)';
  c.lineWidth = 2.8;
  c.save(); c.translate(1.5, 1.8); c.stroke(path); c.restore();
  c.restore();

  // 4. Crisp bold dark-ink outer rim
  c.strokeStyle = INK;
  c.lineWidth = 2.4;
  c.lineJoin = 'round';
  c.stroke(path);
}

function paintCavernObstacle(c, info, entry, box) {
  const { path, bbox, faceH, seed } = info;
  const gPal = GROUND[entry.theme] || GROUND.cavern;
  const wallTop = mix('#323943', gPal.d, 0.22);
  const wallDeep = dark(wallTop, 0.36);
  const wallFace = dark(wallTop, 0.44);
  const glints = CAVERN_GLINTS[entry.element] || CAVERN_GLINTS.earth;
  const x0 = Math.max(bbox.x0 - 24, box.x - 24);
  const y0 = Math.max(bbox.y0 - 24, box.y - 24);
  const x1 = Math.min(bbox.x1 + 24, box.x + CHUNK + 24);
  const y1 = Math.min(bbox.y1 + 24, box.y + CHUNK + 24);

  // Grounded deep cavern shadow
  c.save();
  c.fillStyle = 'rgba(12, 8, 24, 0.44)';
  c.translate(6, 10);
  c.fill(path);
  c.restore();

  // Shadowed basalt base lip
  c.save();
  c.fillStyle = wallFace;
  c.fill(path);
  c.clip(path);

  // Vertical basalt fractures along exposed lower face
  const fCell = 24;
  for (let gx = Math.floor(x0 / fCell) - 1; gx <= Math.ceil(x1 / fCell) + 1; gx++) {
    for (let gy = Math.floor(y0 / fCell) - 1; gy <= Math.ceil(y1 / fCell) + 1; gy++) {
      const r = worldCellRng(gx, gy, seed + 41);
      const sx = gx * fCell + r() * 16;
      const sy = gy * fCell + r() * 14;
      c.strokeStyle = 'rgba(10, 12, 20, 0.55)';
      c.lineWidth = 1.5;
      c.beginPath();
      c.moveTo(sx, sy);
      c.lineTo(sx + (r() - 0.5) * 6, sy + 16);
      c.stroke();
    }
  }

  // Deep subterranean rock mass cap shifted up by faceH
  c.save();
  c.translate(0, -Math.max(12, faceH - 2));
  c.fillStyle = wallTop;
  c.fill(path);
  c.save();
  c.clip(path);

  // Dark inner occlusion toward rock interior
  c.strokeStyle = rgba(wallDeep, 0.72);
  c.lineWidth = 14;
  c.stroke(path);

  // Jagged angular inner basalt fissures & subtle mineral glints
  const cell = 42;
  const gx0 = Math.floor(x0 / cell) - 1;
  const gx1 = Math.ceil(x1 / cell) + 1;
  const gy0 = Math.floor((y0 + faceH) / cell) - 1;
  const gy1 = Math.ceil((y1 + faceH) / cell) + 1;
  c.lineCap = 'round';
  for (let gy = gy0; gy <= gy1; gy++) {
    for (let gx = gx0; gx <= gx1; gx++) {
      const r = worldCellRng(gx, gy, seed + 53);
      const px = gx * cell + r() * cell;
      const py = gy * cell + r() * cell;
      // Facet shadow patch
      c.fillStyle = rgba(wallDeep, 0.34);
      c.beginPath();
      c.moveTo(px - 12, py);
      c.lineTo(px - 2, py - 9);
      c.lineTo(px + 13, py - 3);
      c.lineTo(px + 6, py + 10);
      c.closePath();
      c.fill();
      // Jagged rock fissure
      const jx = px + (r() - 0.5) * 14;
      const jy = py + (r() - 0.5) * 14;
      c.strokeStyle = 'rgba(14, 14, 24, 0.65)';
      c.lineWidth = 1.5;
      c.beginPath();
      c.moveTo(jx - 11, jy + 3);
      c.lineTo(jx - 2, jy - 4);
      c.lineTo(jx + 5, jy + 2);
      c.lineTo(jx + 13, jy - 3);
      c.stroke();
      c.strokeStyle = 'rgba(165, 182, 196, 0.16)';
      c.lineWidth = 0.9;
      c.beginPath();
      c.moveTo(jx - 11, jy + 4.3);
      c.lineTo(jx - 2, jy - 2.7);
      c.lineTo(jx + 5, jy + 3.3);
      c.stroke();
      // Sparse atmospheric mineral/crystal glints matching map element
      if (r() < 0.28) {
        const col = glints[(r() * glints.length) | 0];
        const mx = px + (r() - 0.5) * 16;
        const my = py + (r() - 0.5) * 14;
        fill(c, gemD(mx, my, 2.1, 3.1), rgba(col, 0.72));
        fill(c, gemD(mx - 0.4, my - 0.5, 0.8, 1.2), 'rgba(255, 252, 240, 0.65)');
      }
    }
  }
  c.restore();

  // Rim highlight & dark lip between cap and base face
  c.strokeStyle = 'rgba(190, 208, 218, 0.22)';
  c.lineWidth = 2.2;
  c.save(); c.translate(0, -1.2); c.stroke(path); c.restore();
  c.strokeStyle = INK;
  c.lineWidth = 1.9;
  c.stroke(path);
  c.restore();
  c.restore();

  c.strokeStyle = INK;
  c.lineWidth = 2.2;
  c.lineJoin = 'round';
  c.stroke(path);
}

function paintWaterObstacle(c, info, box) {
  const { path, outerPath, midPath, deepPath1, deepPath2, bbox, biome } = info;
  const shoreCol = (biome === 'crags' || biome === 'trench' || biome === 'cavern')
    ? '#879396'
    : (biome === 'ruins' || biome === 'prism' || biome === 'sanctum')
      ? '#7c7596'
      : (biome === 'ember' || biome === 'caldera')
        ? '#5e4b4f'
        : '#d1be92';
  const wetShore = dark(shoreCol, 0.24);
  const shallowCol = biome === 'trench' ? '#25608a' : '#3a9eb8';
  const midDepthCol = biome === 'trench' ? '#194570' : '#216e99';
  const deepCol = biome === 'trench' ? '#102c52' : '#144c78';
  const abyssCol = '#0f365c';

  // 1. Coastal sandy/rocky shore bank
  if (outerPath) {
    c.save();
    c.fillStyle = 'rgba(24, 34, 46, 0.22)';
    c.translate(0, 2.5);
    c.fill(outerPath);
    c.restore();
    c.fillStyle = shoreCol;
    c.fill(outerPath);
  }
  if (midPath) {
    c.fillStyle = wetShore;
    c.fill(midPath);
  }

  // 2. Water body + bathymetric depth rings
  c.save();
  c.fillStyle = shallowCol;
  c.fill(path);
  c.clip(path);

  if (deepPath1) {
    c.fillStyle = midDepthCol;
    c.fill(deepPath1);
  }
  if (deepPath2) {
    c.fillStyle = deepCol;
    c.fill(deepPath2);
  }
  // Subtle deeper gradient toward center-south for calm ocean depth
  const wg = c.createLinearGradient(bbox.x0, bbox.y0, bbox.x1, bbox.y1);
  wg.addColorStop(0, 'rgba(130, 224, 238, 0.14)');
  wg.addColorStop(0.5, 'rgba(16, 62, 102, 0.08)');
  wg.addColorStop(1, rgba(abyssCol, 0.26));
  c.fillStyle = wg;
  c.fillRect(Math.max(bbox.x0 - 8, box.x - 8), Math.max(bbox.y0 - 8, box.y - 8), CHUNK + 16, CHUNK + 16);

  // Subtle shoreline drop shadow inside north/west bank
  c.strokeStyle = 'rgba(10, 32, 60, 0.36)';
  c.lineWidth = 8;
  c.save(); c.translate(2, 2); c.stroke(path); c.restore();

  // Crisp layered white foam ring around shoreline
  c.strokeStyle = 'rgba(228, 250, 255, 0.30)';
  c.lineWidth = 6.5;
  c.stroke(path);
  c.strokeStyle = 'rgba(245, 253, 255, 0.78)';
  c.lineWidth = 2.2;
  c.setLineDash([18, 6, 8, 5]);
  c.stroke(path);
  c.setLineDash([]);
  c.restore();

  // Crisp subtle shoreline ink/edge definition
  c.strokeStyle = 'rgba(20, 56, 78, 0.55)';
  c.lineWidth = 1.3;
  c.stroke(path);
}

function paintLavaObstacle(c, info, box) {
  const { path, outerPath, midPath, deepPath1, deepPath2, bbox, seed } = info;
  const x0 = Math.max(bbox.x0 - 16, box.x - 16);
  const y0 = Math.max(bbox.y0 - 16, box.y - 16);
  const x1 = Math.min(bbox.x1 + 16, box.x + CHUNK + 16);
  const y1 = Math.min(bbox.y1 + 16, box.y + CHUNK + 16);

  // 1. Charred obsidian outer rim + rocky inner lip
  if (outerPath) {
    c.fillStyle = '#241722';
    c.fill(outerPath);
    c.strokeStyle = INK;
    c.lineWidth = 2.1;
    c.stroke(outerPath);
  }
  if (midPath) {
    c.fillStyle = '#533538';
    c.fill(midPath);
  }

  // 2. Glowing crimson/amber magma core
  c.save();
  c.fillStyle = '#851b18';
  c.fill(path);
  c.clip(path);

  if (deepPath1) {
    c.fillStyle = '#c43618';
    c.fill(deepPath1);
  }
  if (deepPath2) {
    c.fillStyle = '#e3641c';
    c.fill(deepPath2);
  }

  // Deterministic cooled basalt slag crusts & crisp hot-orange veins
  const cell = 44;
  c.lineCap = 'round';
  for (let gy = Math.floor(y0 / cell) - 1; gy <= Math.ceil(y1 / cell) + 1; gy++) {
    for (let gx = Math.floor(x0 / cell) - 1; gx <= Math.ceil(x1 / cell) + 1; gx++) {
      const r = worldCellRng(gx, gy, seed + 71);
      const px = gx * cell + r() * cell;
      const py = gy * cell + r() * cell;
      if (r() < 0.52) {
        // Floating dark crust island
        const rx = 7 + r() * 11;
        const ry = 4 + r() * 7;
        c.fillStyle = 'rgba(42, 22, 32, 0.72)';
        c.beginPath();
        c.ellipse(px, py, rx, ry, r() * Math.PI, 0, TAU);
        c.fill();
      }
      // Crisp hot-orange/amber magma vein
      const vx = px + (r() - 0.5) * 16;
      const vy = py + (r() - 0.5) * 16;
      const d = `M${vx - 14} ${vy + 4}L${vx - 4} ${vy - 3}L${vx + 5} ${vy + 2}L${vx + 15} ${vy - 4}`;
      line(c, d, '#ff9830', 2.4);
      line(c, d, '#ffe284', 0.95);
    }
  }

  // Shadowed bank undercut
  c.strokeStyle = 'rgba(54, 10, 18, 0.58)';
  c.lineWidth = 8;
  c.save(); c.translate(0, 1.5); c.stroke(path); c.restore();
  c.restore();

  // Warm glowing molten inner rim
  c.strokeStyle = '#f5a94c';
  c.lineWidth = 1.4;
  c.stroke(path);
}

function paintRuinObstacle(c, info, box) {
  const { path, bbox, faceH, biome, seed } = info;
  const pal = RUIN_PALETTES[biome] || RUIN_PALETTES.ruins;
  const x0 = Math.max(bbox.x0 - 22, box.x - 22);
  const y0 = Math.max(bbox.y0 - 22, box.y - 22);
  const x1 = Math.min(bbox.x1 + 22, box.x + CHUNK + 22);
  const y1 = Math.min(bbox.y1 + 22, box.y + CHUNK + 22);

  // 1. Strong cast architectural drop shadow so walls clearly rise above room floors
  c.save();
  c.fillStyle = 'rgba(10, 6, 22, 0.28)';
  c.translate(12, 17);
  c.fill(path);
  c.restore();
  c.save();
  c.fillStyle = 'rgba(10, 6, 22, 0.52)';
  c.translate(6, 10);
  c.fill(path);
  c.restore();

  // 2. Carved stone vertical wall face with running-bond masonry courses
  c.save();
  c.fillStyle = pal.face;
  c.fill(path);
  c.clip(path);

  const courseH = 7;
  const blockW = 18;
  const row0 = Math.floor(y0 / courseH) - 1;
  const row1 = Math.ceil(y1 / courseH) + 1;
  const col0 = Math.floor(x0 / blockW) - 1;
  const col1 = Math.ceil(x1 / blockW) + 1;
  for (let row = row0; row <= row1; row++) {
    const ry = row * courseH;
    const stagger = (row & 1) ? blockW * 0.5 : 0;
    for (let col = col0; col <= col1; col++) {
      const rx = col * blockW + stagger;
      const r = worldCellRng(col, row, seed + 83);
      const t = r();
      c.fillStyle = t < 0.28 ? pal.faceDk : t < 0.76 ? pal.face : light(pal.face, 0.12);
      c.fillRect(rx, ry, blockW - 0.6, courseH - 0.6);
    }
    c.strokeStyle = rgba(pal.crack, 0.74);
    c.lineWidth = 1.05;
    c.beginPath();
    c.moveTo(x0, ry);
    c.lineTo(x1, ry);
    c.stroke();
  }
  for (let row = row0; row <= row1; row++) {
    const ry = row * courseH;
    const stagger = (row & 1) ? blockW * 0.5 : 0;
    c.strokeStyle = rgba(pal.crack, 0.66);
    c.lineWidth = 1;
    for (let col = col0; col <= col1; col++) {
      const rx = col * blockW + stagger;
      c.beginPath();
      c.moveTo(rx, ry);
      c.lineTo(rx, ry + courseH);
      c.stroke();
    }
  }

  // 3. Thick solid weathered masonry rampart top shifted up by faceH
  c.save();
  c.translate(0, -faceH);
  c.fillStyle = pal.top;
  c.fill(path);

  c.save();
  c.clip(path);
  // Darker slate capstone mortar grid
  const slab = 22;
  const sx0 = Math.floor(x0 / slab) - 1;
  const sx1 = Math.ceil(x1 / slab) + 1;
  const sy0 = Math.floor((y0 + faceH) / slab) - 1;
  const sy1 = Math.ceil((y1 + faceH) / slab) + 1;
  for (let gy = sy0; gy <= sy1; gy++) {
    const stagger = (gy & 1) ? slab * 0.5 : 0;
    for (let gx = sx0 - 1; gx <= sx1 + 1; gx++) {
      const r = worldCellRng(gx, gy, seed + 97);
      const px = gx * slab + stagger;
      const py = gy * slab;
      const shade = r();
      c.fillStyle = shade < 0.34 ? dark(pal.top, 0.22) : shade > 0.76 ? pal.topHi : pal.top;
      c.fillRect(px + 0.6, py + 0.6, slab - 1.2, slab - 1.2);
      // Deep recessed mortar joint
      c.strokeStyle = rgba(pal.crack, 0.78);
      c.lineWidth = 1.25;
      c.strokeRect(px + 0.6, py + 0.6, slab - 1.2, slab - 1.2);
      // Subtle top-left bevel catch on capstone block
      c.strokeStyle = rgba(pal.trim || pal.topHi, 0.22);
      c.lineWidth = 0.9;
      c.beginPath();
      c.moveTo(px + 2, py + slab - 2.5);
      c.lineTo(px + 2, py + 2);
      c.lineTo(px + slab - 2.5, py + 2);
      c.stroke();
      // Occasional weathered fracture or mossy seam
      if (r() < 0.24) {
        c.strokeStyle = rgba(pal.moss, 0.5);
        c.lineWidth = 1.3;
        c.beginPath();
        c.moveTo(px + 4, py + slab * 0.52);
        c.lineTo(px + slab * 0.48, py + slab * 0.34);
        c.lineTo(px + slab - 4, py + slab * 0.64);
        c.stroke();
      }
    }
  }

  // Fortified parapet crenellation border around the wall perimeter
  // Dark recessed parapet gutter
  c.strokeStyle = rgba(pal.crack, 0.82);
  c.lineWidth = 14;
  c.stroke(path);
  // Continuous raised parapet coping ledge
  c.strokeStyle = pal.topHi;
  c.lineWidth = 8.5;
  c.stroke(path);
  // Crenellated merlon blocks spaced along the wall rim
  c.save();
  c.strokeStyle = INK;
  c.lineWidth = 8.2;
  c.setLineDash([14, 9]);
  c.stroke(path);
  c.strokeStyle = pal.trim || pal.topHi;
  c.lineWidth = 5.4;
  c.setLineDash([12, 11]);
  c.lineDashOffset = -1;
  c.stroke(path);
  c.restore();

  // Crisp upper-left rim highlight
  c.strokeStyle = 'rgba(232, 236, 250, 0.24)';
  c.lineWidth = 2.4;
  c.translate(1.5, 1.5);
  c.stroke(path);
  c.restore();

  // Crisp coping lip line separating rampart cap from vertical masonry face
  c.strokeStyle = rgba(pal.trim || pal.topHi, 0.55);
  c.lineWidth = 2.1;
  c.save(); c.translate(0, -1.4); c.stroke(path); c.restore();
  c.strokeStyle = INK;
  c.lineWidth = 2.1;
  c.stroke(path);
  c.restore();

  c.restore();

  // Outer architectural ink outline
  c.strokeStyle = INK;
  c.lineWidth = 2.3;
  c.lineJoin = 'round';
  c.stroke(path);
}

function paintChasmObstacle(c, info, entry, box) {
  const { path, outerPath, deepPath1, deepPath2, bbox, biome, seed } = info;
  const pal = CLIFF_PALETTES[biome] || CLIFF_PALETTES.crags;
  const x0 = Math.max(bbox.x0 - 16, box.x - 16);
  const y0 = Math.max(bbox.y0 - 16, box.y - 16);
  const x1 = Math.min(bbox.x1 + 16, box.x + CHUNK + 16);
  const y1 = Math.min(bbox.y1 + 16, box.y + CHUNK + 16);
  const isPrism = biome === 'ruins' || biome === 'prism' || biome === 'sanctum';

  // 1. Dark fractured cliff-edge rim around the abyss
  if (outerPath) {
    c.fillStyle = dark(pal.faceDk, 0.25);
    c.fill(outerPath);
    c.strokeStyle = INK;
    c.lineWidth = 2;
    c.stroke(outerPath);
  }

  // 2. Receding inner cliff wall on north edge + layered abyssal drop-off
  c.save();
  c.fillStyle = dark(pal.face, 0.32);
  c.fill(path);
  c.clip(path);

  // Subtle vertical cliff drop-off lines along the receding inner north wall
  const sCell = 22;
  for (let gx = Math.floor(x0 / sCell) - 1; gx <= Math.ceil(x1 / sCell) + 1; gx++) {
    const r = worldCellRng(gx, Math.floor(bbox.y0 / sCell), seed + 109);
    const sx = gx * sCell + r() * 14;
    c.strokeStyle = 'rgba(10, 8, 22, 0.58)';
    c.lineWidth = 1.5;
    c.beginPath();
    c.moveTo(sx, bbox.y0 - 4);
    c.lineTo(sx + (r() - 0.5) * 4, bbox.y0 + 36);
    c.stroke();
  }

  // Abyssal interior shifted DOWN by 18px to reveal the north-side drop-off face
  c.save();
  c.translate(0, Math.min(18, Math.max(9, bbox.h * 0.25)));
  c.fillStyle = '#151328';
  c.fill(path);
  c.strokeStyle = INK;
  c.lineWidth = 1.6;
  c.stroke(path);
  c.restore();

  if (deepPath1) {
    c.fillStyle = '#0e0c1d';
    c.fill(deepPath1);
  }
  if (deepPath2) {
    c.fillStyle = '#090714';
    c.fill(deepPath2);
  }

  // Faint cloud wisps or quiet prism dust far below
  const wCell = 64;
  for (let gy = Math.floor(y0 / wCell) - 1; gy <= Math.ceil(y1 / wCell) + 1; gy++) {
    for (let gx = Math.floor(x0 / wCell) - 1; gx <= Math.ceil(x1 / wCell) + 1; gx++) {
      const r = worldCellRng(gx, gy, seed + 131);
      const wx = gx * wCell + r() * wCell;
      const wy = gy * wCell + r() * wCell;
      if (r() < 0.65) {
        c.fillStyle = isPrism ? 'rgba(154, 136, 212, 0.11)' : 'rgba(168, 184, 210, 0.09)';
        c.beginPath();
        c.ellipse(wx, wy, 18 + r() * 22, 6 + r() * 8, (r() - 0.5) * 0.35, 0, TAU);
        c.fill();
      }
      if (r() < 0.35) {
        c.fillStyle = isPrism ? 'rgba(196, 176, 240, 0.24)' : 'rgba(216, 226, 244, 0.18)';
        c.beginPath();
        c.arc(wx + 6, wy - 4, 1.3 + r() * 1.1, 0, TAU);
        c.fill();
      }
    }
  }
  c.restore();

  // Crisp inner cliff edge ink
  c.strokeStyle = INK;
  c.lineWidth = 2.2;
  c.lineJoin = 'round';
  c.stroke(path);
}

function paintObstacles(c, entry, box) {
  if (!entry.obstacles.length) return;
  const s = getShapes(entry);
  if (!s.obstacles.length) return;
  const pad = 28;
  const cx0 = box.x - pad;
  const cy0 = box.y - pad;
  const cx1 = box.x + CHUNK + pad;
  const cy1 = box.y + CHUNK + pad;

  for (const info of s.obstacles) {
    const b = info.bbox;
    if (b.x1 < cx0 || b.x0 > cx1 || b.y1 < cy0 || b.y0 > cy1) continue;
    if (info.kind === 'water') paintWaterObstacle(c, info, box);
    else if (info.kind === 'lava') paintLavaObstacle(c, info, box);
    else if (info.kind === 'cavern') paintCavernObstacle(c, info, entry, box);
    else if (info.kind === 'ruin') paintRuinObstacle(c, info, box);
    else if (info.kind === 'chasm') paintChasmObstacle(c, info, entry, box);
    else paintCliffObstacle(c, info, box);
  }
}

function paintChunk(entry, cx, cy, ppu) {
  const f = entry.field || buildField(entry);
  const cv = makeCanvas(CHUNK * ppu, CHUNK * ppu);
  const c = cv.getContext('2d');
  const bx = cx * CHUNK;
  const by = cy * CHUNK;
  c.setTransform(ppu, 0, 0, ppu, -bx * ppu, -by * ppu);
  c.imageSmoothingEnabled = true;
  c.imageSmoothingQuality = 'high';
  c.drawImage(f.canvas, 0, 0, f.w * STEP, f.h * STEP);

  const i0 = Math.floor(bx / CELL) - 1;
  const j0 = Math.floor(by / CELL) - 1;
  const n = Math.ceil(CHUNK / CELL) + 3;
  const later = [];

  for (let j = j0; j < j0 + n; j++) {
    for (let i = i0; i < i0 + n; i++) {
      const r = rng((i + 500) * 7349 + (j + 500) * 9151 + entry.seed * 13);
      const x = (i + r()) * CELL;
      const y = (j + r()) * CELL;
      const id = biomeIdAt(x, y, entry.mapRef);
      const pal = GROUND[id] || GROUND.meadow;
      c.lineCap = 'round';
      for (let k = 0; k < 3; k++) {
        const dx = x + (r() - 0.5) * 34;
        const dy = y + (r() - 0.5) * 30;
        if (biomeIdAt(dx, dy, entry.mapRef) !== id) { r(); r(); continue; }
        c.strokeStyle = rgba(r() < 0.5 ? pal.h : pal.edge, 0.13);
        c.lineWidth = 2 + r() * 3;
        const l = 4 + r() * 9;
        c.beginPath();
        c.moveTo(dx - l, dy);
        c.quadraticCurveTo(dx, dy - 2.5, dx + l, dy + 1);
        c.stroke();
      }
      const roll = r();
      const chance = id === 'meadow' || id === 'gale' || id === 'steppe' ? 0.72 : 0.6;
      if (roll < chance && isOpenGround(x, y, 5, entry.mapRef)) later.push([x, y, id, r(), r(), r()]);
    }
  }

  paintRoads(c, entry, { x: bx, y: by });
  paintRiverBeds(c, entry);

  // Overgrown road verges
  const vr = rng(777 + entry.seed);
  for (const rd of entry.roads) {
    const horiz = rd.w >= rd.h;
    const len = horiz ? rd.w : rd.h;
    for (let t = 4; t < len; t += 13) {
      for (const sd of [0, 1]) {
        const jit = vr() * 7;
        const v = vr();
        const x = horiz ? rd.x + t + jit : rd.x + (sd ? rd.w + 5 : -5);
        const y = horiz ? rd.y + (sd ? rd.h + 8 : -2) : rd.y + t + jit;
        if (
          v < 0.72 &&
          x > bx - 20 && x < bx + CHUNK + 20 &&
          y > by - 20 && y < by + CHUNK + 24 &&
          !onRoad(x, y, 1, entry.mapRef) &&
          !nearRiver(x, y, 16, entry.mapRef) &&
          !onPassage(x, y, 4, entry.mapRef) &&
          !isInsideObstacle(x, y, entry.mapRef, 8) &&
          (entry.town.radius <= 0 || Math.hypot(x - entry.town.x, y - entry.town.y) > entry.town.radius + 10)
        ) {
          const id = biomeIdAt(x, y, entry.mapRef);
          const pick = id === 'ember' || id === 'caldera' ? 0.6 + v * 0.24 : id === 'ruins' || id === 'sanctum' ? 0.27 + v * 0.26 : v * 0.4;
          later.push([x, y, id, pick, vr(), 0.3]);
        }
      }
    }
  }

  // Riverbank reeds and pebbles
  for (let rIdx = 0; rIdx < entry.rivers.length; rIdx++) {
    const rv = entry.rivers[rIdx];
    const horiz = rv.w > rv.h;
    if (horiz) {
      const start = Math.max(rv.x, Math.floor((bx - 20) / 11) * 11);
      const end = Math.min(rv.x + rv.w, bx + CHUNK + 20);
      for (let x = start; x < end; x += 11) {
        const r = rng(x * 31 + 5 + rIdx * 97);
        for (const sd of [-1, 1]) {
          const y = riverEdge(x, sd, rv, rIdx) + sd * (6 + r() * 12);
          if (y < by - 24 || y > by + CHUNK + 24) continue;
          if (r() < 0.58 && !onRoad(x, y, 12, entry.mapRef) && !onPassage(x, y, 8, entry.mapRef) && !isInsideObstacle(x, y, entry.mapRef, 8)) {
            if (r() < 0.5) later.push([x, y, 'river', 0.42 + r() * 0.16, r(), 0.4]);
            else pebble(c, x, y, 0.6 + r(), ['#8fa3a0', '#b3a78c', '#728a90'][(r() * 3) | 0]);
          }
        }
      }
    } else {
      const start = Math.max(rv.y, Math.floor((by - 20) / 11) * 11);
      const end = Math.min(rv.y + rv.h, by + CHUNK + 20);
      for (let y = start; y < end; y += 11) {
        const r = rng(y * 31 + 5 + rIdx * 97);
        for (const sd of [-1, 1]) {
          const x = riverEdge(y, sd, rv, rIdx) + sd * (6 + r() * 12);
          if (x < bx - 24 || x > bx + CHUNK + 24) continue;
          if (r() < 0.6 && !onRoad(x, y, 12, entry.mapRef) && !onPassage(x, y, 8, entry.mapRef) && !isInsideObstacle(x, y, entry.mapRef, 8)) {
            if (r() < 0.5) later.push([x, y, 'river', 0.42 + r() * 0.16, r(), 0.4]);
            else pebble(c, x, y, 0.6 + r(), ['#8fa3a0', '#b3a78c', '#728a90'][(r() * 3) | 0]);
          }
        }
      }
    }
  }

  later.sort((a, b) => a[1] - b[1]);
  for (const [x, y, id, pick, v, s] of later) {
    const set = stampSet(id, ppu);
    const t = pick * set.total;
    const st = set.find((q) => t <= q.upto) || set[0];
    const k = 0.82 + s * 0.42;
    c.drawImage(st.imgs[(v * VARIANTS) | 0], x - 24 * k, y - 27 * k, 48 * k, 40 * k);
  }

  // Paint impassable terrain obstacles (cliffs, cavern walls, water, lava, ruins, chasms) on top of ground stamps
  paintObstacles(c, entry, { x: bx, y: by });

  return cv;
}

const chunks = new Map();

/**
 * Draw every terrain chunk touching the viewport `[camX, camY, camX+viewW, camY+viewH]`.
 * Prefetches at most one neighbour chunk per frame.
 */
export function drawTerrain(ctx, camX, camY, viewW, viewH, map, ppu) {
  const entry = getMapEntry(map);
  const scalePpu = typeof ppu === 'number'
    ? ppu
    : Math.max(1, Math.min(2, Math.ceil(pixelScale(ctx) * 2) / 2));

  const x0 = camX;
  const y0 = camY;
  const x1 = camX + viewW;
  const y1 = camY + viewH;
  const cols = Math.ceil(entry.width / CHUNK);
  const rows = Math.ceil(entry.height / CHUNK);
  const a = Math.max(0, Math.floor(x0 / CHUNK));
  const b = Math.min(cols - 1, Math.floor(x1 / CHUNK));
  const c = Math.max(0, Math.floor(y0 / CHUNK));
  const d = Math.min(rows - 1, Math.floor(y1 / CHUNK));

  const get = (i, j) => {
    const key = `${entry.id}|${i},${j}|${scalePpu}`;
    let cv = chunks.get(key);
    if (cv) chunks.delete(key);
    else cv = paintChunk(entry, i, j, scalePpu);
    chunks.set(key, cv);
    return cv;
  };

  for (let j = c; j <= d; j++) {
    for (let i = a; i <= b; i++) {
      ctx.drawImage(get(i, j), i * CHUNK, j * CHUNK, CHUNK, CHUNK);
    }
  }

  const keep = Math.max(20, (b - a + 3) * (d - c + 3));
  search:
  for (let j = Math.max(0, c - 1); j <= Math.min(rows - 1, d + 1); j++) {
    for (let i = Math.max(0, a - 1); i <= Math.min(cols - 1, b + 1); i++) {
      if (!chunks.has(`${entry.id}|${i},${j}|${scalePpu}`)) { get(i, j); break search; }
    }
  }
  for (const k of chunks.keys()) {
    if (chunks.size <= keep) break;
    chunks.delete(k);
  }
}

// --- Per-Map Minimap Terrain -------------------------------------------------------
function getMinimapObstacleStyle(info) {
  const kind = info.kind;
  const biome = info.biome;
  if (kind === 'water') {
    return { fill: biome === 'trench' ? '#0e2d54' : '#164a7a', stroke: '#60b0cf' };
  }
  if (kind === 'lava') {
    return { fill: '#b83214', stroke: '#f59e3d' };
  }
  if (kind === 'chasm') {
    return { fill: '#0a0814', stroke: '#3c3554' };
  }
  if (kind === 'cavern') {
    return { fill: '#20262c', stroke: '#0d1016' };
  }
  if (kind === 'ruin') {
    const rPal = RUIN_PALETTES[biome] || RUIN_PALETTES.ruins;
    return { fill: dark(rPal.faceDk, 0.25), stroke: '#130f1e' };
  }
  // cliff: dark charcoal/stone subtly biome-tinted for clear contrast against ground
  const cPal = CLIFF_PALETTES[biome] || CLIFF_PALETTES.meadow;
  return { fill: dark(cPal.faceDk, 0.22), stroke: '#14111c' };
}

function getMinimapPassageStyle(kind) {
  if (kind === 'sandbar') return { fill: '#ebd59d', stroke: '#8c7648' };
  if (kind === 'ramp') return { fill: '#dcd0b8', stroke: '#4d443b' };
  if (kind === 'causeway') return { fill: '#d6c7a9', stroke: '#4c433a' };
  if (kind === 'archway') return { fill: '#e2d6bc', stroke: '#463e38' };
  return { fill: '#dfb374', stroke: '#52361e' }; // bridge
}

export function getTerrainMinimapCanvas(map) {
  const entry = getMapEntry(map);
  if (entry.minimap) return entry.minimap;

  const k = 0.2;
  const cv = makeCanvas(entry.width * k, entry.height * k);
  const c = cv.getContext('2d');
  c.imageSmoothingQuality = 'high';
  const f = (entry.field || buildField(entry)).canvas;
  c.drawImage(f, 0, 0, f.width * STEP * k, f.height * STEP * k);

  c.scale(k, k);
  const px1 = 1 / k; // 1px in minimap canvas space

  // Roads
  c.fillStyle = '#d9b681';
  for (const p of entry.roads) c.fillRect(p.x - 4, p.y - 4, p.w + 8, p.h + 8);
  // Rivers
  c.fillStyle = '#3fa4dc';
  for (const rv of entry.rivers) {
    if (rv.w > rv.h) c.fillRect(rv.x, rv.y - 6, rv.w, rv.h + 12);
    else c.fillRect(rv.x - 6, rv.y, rv.w + 12, rv.h);
  }
  // Lava pools
  c.fillStyle = '#ff6a2a';
  for (const p of entry.lavaPools) {
    c.beginPath(); c.arc(p.x, p.y, p.r || 36, 0, TAU); c.fill();
  }
  // Tide pools
  c.fillStyle = '#38bdf8';
  for (const p of entry.tidePools) {
    c.beginPath(); c.arc(p.x, p.y, p.r || 34, 0, TAU); c.fill();
  }

  // Obstacles (high-contrast biome-matched silhouettes with crisp 1px edge)
  if (entry.obstacles.length) {
    const shapes = getShapes(entry);
    c.lineJoin = 'round';
    for (const info of shapes.obstacles) {
      const style = getMinimapObstacleStyle(info);
      c.fillStyle = style.fill;
      c.fill(info.cleanPath);
      c.strokeStyle = style.stroke;
      c.lineWidth = px1;
      c.stroke(info.cleanPath);
    }
  }

  // Legacy Bridges & New Passages rendered ON TOP of obstacles & rivers in bright walkable tan/stone
  for (const b of entry.bridges) {
    const style = getMinimapPassageStyle('bridge');
    c.fillStyle = style.fill;
    c.fillRect(b.x, b.y, b.w, b.h);
    c.strokeStyle = style.stroke;
    c.lineWidth = px1;
    c.strokeRect(b.x, b.y, b.w, b.h);
  }
  for (const p of entry.passages) {
    const style = getMinimapPassageStyle(p.kind || 'bridge');
    c.fillStyle = style.fill;
    c.fillRect(p.x, p.y, p.w, p.h);
    c.strokeStyle = style.stroke;
    c.lineWidth = px1;
    c.strokeRect(p.x, p.y, p.w, p.h);
  }

  // Town / Camp courtyard
  if (entry.town.radius > 0) {
    c.fillStyle = '#d6c19b';
    c.beginPath(); c.arc(entry.town.x, entry.town.y, entry.town.radius, 0, TAU); c.fill();
    c.strokeStyle = '#5e544c';
    c.lineWidth = 22;
    c.stroke();
  }

  entry.minimap = cv;
  return cv;
}

export function drawTerrainMinimap(ctx, w, h, map) {
  const art = getTerrainMinimapCanvas(map);
  ctx.drawImage(art, 0, 0, w, h);
}

// --- Animated Surface Tiles --------------------------------------------------------
function filamentTile(size, cells, col, width, power) {
  const cv = makeCanvas(size, size);
  const c = cv.getContext('2d');
  const img = c.createImageData(size, size);
  const [R, Gc, B] = rgb(col);
  const k = cells / size;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const wx = noise(x * k, y * k, cells) * 1.6;
      const v = noise(x * k * 2 + wx, y * k * 2 + wx * 0.7 + 7, cells * 2);
      const e = Math.max(0, 1 - Math.abs(v - 0.5) / width);
      const o = (y * size + x) * 4;
      img.data[o] = R; img.data[o + 1] = Gc; img.data[o + 2] = B;
      img.data[o + 3] = 255 * e ** power;
    }
  }
  c.putImageData(img, 0, 0);
  return cv;
}

const tiles = {};
export function surfacePattern(ctx, name) {
  if (!tiles[name]) {
    if (name === 'water') tiles[name] = filamentTile(192, 6, '#d9fbff', 0.085, 1.5);
    else if (name === 'tide') tiles[name] = filamentTile(160, 6, '#e6ffff', 0.095, 1.4);
    else tiles[name] = filamentTile(160, 5, '#ffe27a', 0.13, 1.2);
  }
  return ctx.createPattern(tiles[name], 'repeat');
}
