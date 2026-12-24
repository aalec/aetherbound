/**
 * Painted ground for the multi-map open world. Each map's biome field is cached
 * by `map.id` at low resolution (domain-warped borders, posterised light patches),
 * then 400-unit chunks composite it with roads, rivers and hand-drawn stamps.
 * Chunks live in a bounded LRU cache so switching maps stays fast and leak-free.
 */
import * as WorldData from '../data/world.js';
import {
  INK, TAU, circleD, dark, fbm, fill, gemD, light, line, makeCanvas, noise, part, pixelScale, rgb, rgba, rng,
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
    biomes,
    ids,
    props,
    roads,
    rivers,
    bridges,
    lavaPools,
    tidePools,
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

export function isOpenGround(x, y, margin = 6, map) {
  const entry = getMapEntry(map);
  if (onRoad(x, y, margin, entry.mapRef)) return false;
  if (nearRiver(x, y, margin + 14, entry.mapRef)) return false;
  if (entry.town.radius > 0 && Math.hypot(x - entry.town.x, y - entry.town.y) < entry.town.radius + 8 + margin) return false;
  if (entry.lavaPools.some((p) => Math.hypot(x - p.x, (y - p.y) * 1.4) < (p.r || 40) + 16 + margin)) return false;
  if (entry.tidePools.some((p) => Math.hypot(x - p.x, (y - p.y) * 1.35) < (p.r || 36) + 14 + margin)) return false;
  return true;
}

// --- Shared Road & River Shapes ----------------------------------------------------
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
    entry.shapes = { soil, road, crown, rivers };
  }
  return entry.shapes;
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
          if (r() < 0.58 && !onRoad(x, y, 12, entry.mapRef)) {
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
          if (r() < 0.6 && !onRoad(x, y, 12, entry.mapRef)) {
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
  // Roads
  c.fillStyle = '#d9b681';
  for (const p of entry.roads) c.fillRect(p.x - 4, p.y - 4, p.w + 8, p.h + 8);
  // Rivers
  c.fillStyle = '#3fa4dc';
  for (const rv of entry.rivers) {
    if (rv.w > rv.h) c.fillRect(rv.x, rv.y - 6, rv.w, rv.h + 12);
    else c.fillRect(rv.x - 6, rv.y, rv.w + 12, rv.h);
  }
  // Bridges
  c.fillStyle = '#a8713f';
  for (const p of entry.bridges) c.fillRect(p.x, p.y, p.w, p.h);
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
