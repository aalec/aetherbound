/**
 * Painted ground for the open world. The biome field is computed once at low
 * resolution (domain-warped borders, posterised light patches), then 400-unit
 * chunks composite it with roads, river bed and thousands of hand-drawn stamps.
 * Chunks are cached, so per-frame ground cost is a handful of drawImage calls.
 */
import { BIOMES, PROPS, TOWN, WORLD_H, WORLD_W } from '../data/world.js';
import {
  INK, circleD, dark, fbm, fill, gemD, line, makeCanvas, noise, part, rgb, rgba, rng,
} from './artkit.js';

export const RIVER = PROPS.find((p) => p.type === 'river');
export const ROADS = PROPS.filter((p) => p.type === 'road');
const POOLS = PROPS.filter((p) => p.type === 'lava_pool');

export const GROUND = {
  meadow: { d: '#3c7a45', m: '#569a4b', l: '#7db552', h: '#a5c75c', edge: '#2a5c3c' },
  quarry: { d: '#7a6652', m: '#988165', l: '#b59b76', h: '#cdb58a', edge: '#54443e' },
  gale: { d: '#37786f', m: '#4e9a83', l: '#74b790', h: '#a0d0a0', edge: '#265a5b' },
  river: { d: '#35786a', m: '#4a9477', l: '#6fb081', h: '#9bc68c', edge: '#265b5c' },
  ember: { d: '#3c2a31', m: '#543a3a', l: '#6e4b42', h: '#8b5f4a', edge: '#241a26' },
  ruins: { d: '#443a68', m: '#584d82', l: '#71649b', h: '#8d80b3', edge: '#2c2549' },
};
const IDS = BIOMES.map((b) => b.id);

function rawBiome(x, y) {
  let best = 0;
  let bestD = 1e9;
  for (let i = BIOMES.length - 1; i >= 0; i--) {
    const b = BIOMES[i];
    const dx = Math.max(b.x - x, 0, x - b.x - b.w);
    const dy = Math.max(b.y - y, 0, y - b.y - b.h);
    const d = dx + dy;
    if (d === 0) return i;
    if (d < bestD) { bestD = d; best = i; }
  }
  return best;
}
function warpedBiome(x, y) {
  const wx = x + (fbm(x / 95, y / 95, 3) - 0.5) * 170;
  const wy = y + (fbm(x / 95 + 40, y / 95 + 70, 3) - 0.5) * 170;
  return rawBiome(wx, wy);
}

const STEP = 5;
let field = null;
function buildField() {
  const w = Math.ceil(WORLD_W / STEP) + 2;
  const h = Math.ceil(WORLD_H / STEP) + 2;
  const ids = new Uint8Array(w * h);
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) ids[j * w + i] = warpedBiome(i * STEP, j * STEP);
  const canvas = makeCanvas(w, h);
  const ctx = canvas.getContext('2d');
  const img = ctx.createImageData(w, h);
  const ramps = IDS.map((id) => ['d', 'm', 'l', 'h', 'edge'].map((k) => rgb(GROUND[id][k])));
  for (let j = 0; j < h; j++) {
    for (let i = 0; i < w; i++) {
      const q = j * w + i;
      const id = ids[q];
      const x = i * STEP;
      const y = j * STEP;
      const n = fbm(x / 150 + 9, y / 120 + 3, 4) + (noise(x / 16, y / 16) - 0.5) * 0.08;
      const R = ramps[id];
      let c = n < 0.41 ? R[0] : n < 0.53 ? R[1] : n < 0.64 ? R[2] : R[3];
      // Inked shadow where one biome drops onto the next
      const near = (di, dj) => {
        const a = Math.min(w - 1, Math.max(0, i + di));
        const b = Math.min(h - 1, Math.max(0, j + dj));
        return ids[b * w + a] !== id;
      };
      let k = 0;
      if (near(0, -2) || near(-2, 0) || near(1, 0)) k = 0.75;
      else if (near(0, -5) || near(-4, 0) || near(-3, -3)) k = 0.32;
      const e = R[4];
      const o = q * 4;
      const tone = 0.94 + noise(x / 7, y / 7) * 0.12;
      img.data[o] = (c[0] + (e[0] - c[0]) * k) * tone;
      img.data[o + 1] = (c[1] + (e[1] - c[1]) * k) * tone;
      img.data[o + 2] = (c[2] + (e[2] - c[2]) * k) * tone;
      img.data[o + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  field = { canvas, ids, w, h };
  return field;
}
export function terrainField() {
  return field || buildField();
}
export function biomeIdAt(x, y) {
  const f = terrainField();
  const i = Math.max(0, Math.min(f.w - 1, Math.round(x / STEP)));
  const j = Math.max(0, Math.min(f.h - 1, Math.round(y / STEP)));
  return IDS[f.ids[j * f.w + i]];
}

// --- Layout queries ------------------------------------------------------------
const wob = (t, s) => (noise(t / 34, s) - 0.5) * 11 + (noise(t / 11, s + 5) - 0.5) * 4;
export function onRoad(x, y, pad = 0) {
  return ROADS.some((r) => x > r.x - pad && x < r.x + r.w + pad && y > r.y - pad && y < r.y + r.h + pad);
}
export function nearRiver(x, pad = 0) {
  return x > RIVER.x - pad && x < RIVER.x + RIVER.w + pad;
}
export function isOpenGround(x, y, pad = 6) {
  if (onRoad(x, y, pad) || nearRiver(x, pad + 14)) return false;
  if (Math.hypot(x - TOWN.x, y - TOWN.y) < TOWN.radius + 8 + pad) return false;
  return !POOLS.some((p) => Math.hypot(x - p.x, (y - p.y) * 1.4) < p.r + 16 + pad);
}

// --- Shared shapes ----------------------------------------------------------------
function wobbleRect(r, grow, seed) {
  const d = [];
  const horiz = r.w > r.h;
  const x0 = r.x - grow;
  const y0 = r.y - grow;
  const x1 = r.x + r.w + grow;
  const y1 = r.y + r.h + grow;
  if (horiz) {
    for (let x = x0; x <= x1; x += 9) d.push([x, y0 + wob(x, seed)]);
    for (let x = x1; x >= x0; x -= 9) d.push([x, y1 + wob(x, seed + 9)]);
  } else {
    // Free-standing ends round off and fade into the grass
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
export function riverEdge(y, side) {
  return side < 0
    ? RIVER.x + (noise(y / 48, 61) - 0.5) * 17 + (noise(y / 15, 63) - 0.5) * 5
    : RIVER.x + RIVER.w + (noise(y / 52, 71) - 0.5) * 17 + (noise(y / 15, 73) - 0.5) * 5;
}
export function riverShape(y0, y1, grow = 0) {
  const p = new Path2D();
  const a = Math.floor(y0 / 8) * 8;
  const b = Math.ceil(y1 / 8) * 8;
  p.moveTo(riverEdge(a, -1) - grow, a);
  for (let y = a; y <= b; y += 8) p.lineTo(riverEdge(y, -1) - grow, y);
  for (let y = b; y >= a; y -= 8) p.lineTo(riverEdge(y, 1) + grow, y);
  p.closePath();
  return p;
}
let shapes = null;
function getShapes() {
  if (!shapes) {
    shapes = {
      soil: ROADS.map((r, i) => wobbleRect(r, 7, 11 + i * 20)),
      road: ROADS.map((r, i) => wobbleRect(r, 0, 11 + i * 20)),
      crown: ROADS.map((r, i) => wobbleRect({ x: r.x + (r.w > r.h ? 6 : r.w * 0.24), y: r.y + (r.w > r.h ? r.h * 0.24 : 6), w: r.w - (r.w > r.h ? 12 : r.w * 0.48), h: r.h - (r.w > r.h ? r.h * 0.48 : 12) }, 0, 211 + i * 20)),
      sand: riverShape(-20, WORLD_H + 20, 15),
      wet: riverShape(-20, WORLD_H + 20, 6),
      river: riverShape(-20, WORLD_H + 20, 0),
    };
  }
  return shapes;
}

// --- Ground stamps -----------------------------------------------------------------
function blades(c, r, n, h, spread, lean, cols) {
  for (let i = 0; i < n; i++) {
    const t = n > 1 ? i / (n - 1) - 0.5 : 0;
    const x = t * spread;
    const hh = h * (0.7 + r() * 0.5) * (1 - Math.abs(t) * 0.5);
    const tip = x + t * spread * 0.8 + lean + (r() - 0.5) * 2;
    fill(c, `M${x - 1.05} 0Q${x + (tip - x) * 0.3 - 0.8} ${-hh * 0.6} ${tip} ${-hh}Q${x + (tip - x) * 0.3 + 1.1} ${-hh * 0.5} ${x + 1.05} 0Z`, cols[(i + (r() * 2 | 0)) % cols.length]);
  }
}
const pebble = (c, x, y, s, col) => part(c, `M${x - 4 * s} ${y}C${x - 4 * s} ${y - 3.4 * s} ${x + 3 * s} ${y - 4 * s} ${x + 4.2 * s} ${y - 0.6 * s}C${x + 4.4 * s} ${y + 2.4 * s} ${x - 3.4 * s} ${y + 2.8 * s} ${x - 4 * s} ${y}Z`, col, { sh: 1.1 * s, hi: 0.5, ink: 0.6, inkCol: dark(col, 0.65) });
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
  quarry: [
    [3, (c, r) => { for (let i = 0; i < 4; i++) pebble(c, (r() - 0.5) * 18, (r() - 0.5) * 8, 0.4 + r() * 0.8, ['#a89a88', '#c4b196', '#8c7a6a'][(r() * 3) | 0]); }],
    [3, (c, r) => { const s = r() - 0.5; line(c, `M-14 ${3 + s * 4}L-7 0L-3 ${3 + s * 3}L4 -1L8 ${2 - s * 3}L15 -2M-3 ${3 + s * 3}L-1 7M4 -1L6 -6`, rgba(G.quarry.edge, 0.8), 1.3); line(c, `M-14 ${4.2 + s * 4}L-7 1.2L-3 ${4.2 + s * 3}L4 0.2`, rgba(G.quarry.h, 0.6), 0.8); }],
    [2, (c) => { part(c, 'M-12 2L-9 -5L1 -7L4 -1L-2 5Z', '#ad977a', { sh: 1.6, ink: 0.7, inkCol: G.quarry.edge }); part(c, 'M5 -1L9 -6L15 -3L13 4L5 5Z', '#a08a70', { sh: 1.4, ink: 0.7, inkCol: G.quarry.edge }); }],
    [2, (c, r) => blades(c, r, 5, 8, 8, 2, ['#7f7a42', '#b3a656', '#5e5a38'])],
    [0.8, (c) => { pebble(c, 0, 0, 1.6, '#7e6d64'); for (const [x, y] of [[-2, -1], [1.6, -2.4], [3, 0.6]]) { fill(c, gemD(x, y, 1.2, 1.7), '#ffc65a'); fill(c, gemD(x - 0.2, y - 0.3, 0.5, 0.8), '#fff3c4'); } }],
  ],
  gale: [
    [6, (c, r) => blades(c, r, 6, 13, 8, 8, [G.gale.edge, G.gale.d, G.gale.h, '#c8e6b8'])],
    [3, (c, r) => blades(c, r, 4, 9, 8, 6, [G.gale.d, G.gale.h])],
    [2, (c, r) => { blades(c, r, 4, 8, 8, 5, [G.gale.edge, G.gale.d]); for (let i = 0; i < 4; i++) flower(c, 3 + (r() - 0.5) * 13, -5 - r() * 6, 0.8, '#eafcff', '#7fd4c0'); }],
    [1.2, (c, r) => { for (let i = 0; i < 3; i++) pebble(c, (r() - 0.5) * 16, (r() - 0.5) * 7, 0.5 + r() * 0.7, '#8fa3a0'); }],
    [0.5, (c) => { pebble(c, 0, 1, 1.7, '#7d918f'); pebble(c, 0.6, -3.4, 1.15, '#98aba6'); pebble(c, -0.2, -6.8, 0.75, '#b9c9c0'); }],
    [1.5, (c, r) => { const k = 8 + r() * 8; line(c, `M-16 2Q-4 -4 ${k} 0`, rgba('#d6f7dc', 0.38), 1.3); line(c, `M-10 6Q0 1 ${k - 2} 5`, rgba('#d6f7dc', 0.26), 1); }],
  ],
  river: [
    [4, (c, r) => blades(c, r, 6, 11, 9, 1, [G.river.edge, G.river.d, G.river.h])],
    [2.6, (c, r) => { for (let i = 0; i < 4; i++) { const x = -6 + i * 4 + r() * 2; const h = 12 + r() * 7; line(c, `M${x} 0Q${x + 0.4} ${-h * 0.5} ${x + 1.4} ${-h}`, G.river.edge, 1.3); part(c, `M${x + 0.2} ${-h + 1}Q${x - 0.4} ${-h - 5} ${x + 1.8} ${-h - 5.4}Q${x + 3.4} ${-h - 4.4} ${x + 2.4} ${-h + 1}Z`, '#8a5a34', { sh: 0.6, hi: 0.3, ink: 0.6 }); } blades(c, r, 4, 8, 12, 0, [G.river.edge, G.river.h]); }],
    [2, (c, r) => { for (let i = 0; i < 3; i++) pebble(c, (r() - 0.5) * 16, (r() - 0.5) * 7, 0.5 + r() * 0.8, ['#7f9aa0', '#a4bdb8', '#6a8790'][(r() * 3) | 0]); }],
    [1, (c) => { part(c, 'M-13 0C-13 -6 -4 -6 1 -5C8 -7 14 -4 13 1C12 6 -12 7 -13 0Z', '#3f9fc0', { sh: 0, hi: 1, ink: 1, inkCol: '#256374', light: '#c4f0fa' }); line(c, 'M-7 0Q-3 -2 1 0M2 3Q5 1.6 8 3', 'rgba(230,250,255,.8)', 0.8); }],
    [1.2, (c, r) => { for (let i = 0; i < 5; i++) { const a = -2.6 + i * 0.52; line(c, `M0 0Q${Math.cos(a) * 6} ${Math.sin(a) * 9} ${Math.cos(a) * 12} ${Math.sin(a) * 7}`, i % 2 ? G.river.edge : G.river.h, 1.9); } }],
  ],
  ember: [
    [0.8, (c, r) => { const s = r() * 4; const d = `M-17 ${4 - s}L-10 0L-5 ${3 - s * 0.4}L1 -3L7 0L10 ${-4 + s}L18 -5M-5 ${3 - s * 0.4}L-3 9M7 0L10 6`; line(c, d, '#1c1220', 4); line(c, d, '#e0401c', 2.2); line(c, d, '#ffb23e', 0.9); }],
    [3, (c, r) => { for (let i = 0; i < 4; i++) { const x = (r() - 0.5) * 18; const y = (r() - 0.5) * 8; const s = 0.6 + r() * 0.8; part(c, `M${x - 4 * s} ${y + 2 * s}L${x - 1 * s} ${y - 5 * s}L${x + 2 * s} ${y - 3 * s}L${x + 4 * s} ${y + 2 * s}Z`, '#4a3840', { sh: 1.2 * s, hi: 0.5, ink: 0.7 }); } }],
    [1.6, (c) => { for (const [x, y] of [[-8, 0], [0, 0], [8, 0], [-4, -6.6], [4, -6.6]]) { part(c, `M${x - 4} ${y}L${x - 2} ${y - 3.2}H${x + 2}L${x + 4} ${y}L${x + 2} ${y + 3.2}H${x - 2}Z`, '#5f474a', { sh: 1, hi: 0.5, ink: 0.8, inkCol: '#1f1622' }); } }],
    [2, (c, r) => blades(c, r, 5, 8, 8, 0, ['#8a2f24', '#d25a2a', '#4a2028'])],
    [2, (c, r) => { for (let i = 0; i < 3; i++) fill(c, circleD((r() - 0.5) * 18, (r() - 0.5) * 8, 4 + r() * 6, 2 + r() * 2), 'rgba(24,16,26,.24)'); }],
    [0.25, (c) => { part(c, 'M-6 0C-7 -6 1 -9 4 -5C6 -4 6 -1 4 0L3 2H-2L-3 0Z', '#e6d6bc', { sh: 1.1, ink: 0.8 }); fill(c, circleD(-1.4, -3.4, 1.3), INK); fill(c, circleD(2.4, -3.2, 1.1), INK); }],
  ],
  ruins: [
    [2.4, (c, r) => { for (const [x, y] of [[-9, -5], [0.4, -5.4], [-9.4, 3.6], [0, 3.4], [9.6, 3]]) { if (r() < 0.24) continue; const j = (r() - 0.5) * 1.6; part(c, `M${x - 4.3 + j} ${y - 3.8}L${x + 4.2} ${y - 4 + j}L${x + 4.4} ${y + 3.6}L${x - 4.2} ${y + 3.9}Z`, ['#7b6fa6', '#6b6096', '#8a7eb6'][(r() * 3) | 0], { sh: 1.1, hi: 0.5, ink: 0.7, inkCol: G.ruins.edge }); if (r() < 0.3) line(c, `M${x - 2} ${y}L${x} ${y - 2}L${x + 2} ${y}L${x} ${y + 2}Z`, '#d79bf5', 0.8); } }],
    [2, (c, r) => blades(c, r, 5, 9, 8, 0, ['#3a3068', '#8d78c8', '#c58ae0'])],
    [2, (c, r) => { for (let i = 0; i < 4; i++) pebble(c, (r() - 0.5) * 17, (r() - 0.5) * 8, 0.4 + r() * 0.7, ['#7b6fa6', '#9a8ec2'][(r() * 2) | 0]); }],
    [1.3, (c, r) => { const col = ['#f28bf0', '#7be3ff', '#b79bff'][(r() * 3) | 0]; for (const [x, h, t] of [[-3.4, 7, -1.6], [0.4, 11, 0.4], [4, 6, 2]]) part(c, `M${x - 1.5} 0L${x - 1.7 + t} ${-h * 0.65}L${x + t} ${-h}L${x + 1.6 + t} ${-h * 0.6}L${x + 1.5} 0Z`, col, { sh: 0.9, hi: 0.4, ink: 0.7, light: '#fff' }); }],
    [0.6, (c) => { c.globalAlpha = 0.55; line(c, `${circleD(0, 0, 14, 7.6)}${circleD(0, 0, 10, 5.2)}M-10 0L5 -4.6L5 4.6Z`, '#d79bf5', 1); c.globalAlpha = 1; }],
    [1, (c, r) => { blades(c, r, 3, 7, 6, 0, ['#3a3068', '#6b5aa8']); for (let i = 0; i < 3; i++) flower(c, (r() - 0.5) * 10, -5 - r() * 5, 0.8, '#e8c8ff', '#fff'); }],
  ],
};
const VARIANTS = 4;
const stampCache = new Map();
export function stampSet(id, ppu) {
  const key = `${id}|${ppu}`;
  let set = stampCache.get(key);
  if (set) return set;
  set = [];
  let total = 0;
  STAMPS[id].forEach(([weight, draw], k) => {
    const imgs = [];
    for (let v = 0; v < VARIANTS; v++) {
      const cv = makeCanvas(48 * ppu, 40 * ppu);
      const c = cv.getContext('2d');
      c.setTransform(ppu, 0, 0, ppu, 24 * ppu, 27 * ppu);
      draw(c, rng(k * 97 + v * 13 + id.length * 7));
      imgs.push(cv);
    }
    total += weight;
    set.push({ upto: total, imgs });
  });
  set.total = total;
  stampCache.set(key, set);
  return set;
}

// --- Chunks ------------------------------------------------------------------------
export const CHUNK = 400;
const CELL = 25;

function paintRoads(c, box) {
  const s = getShapes();
  const r = rng(4242);
  c.fillStyle = 'rgba(40,26,34,.34)';
  s.soil.forEach((p) => { c.save(); c.translate(2, 3); c.fill(p); c.restore(); });
  c.fillStyle = '#7a5a3e';
  s.soil.forEach((p) => c.fill(p));
  c.fillStyle = '#b48d5f';
  s.road.forEach((p) => c.fill(p));
  c.fillStyle = '#cfab76';
  s.crown.forEach((p) => c.fill(p));
  // Cobbles thickest at the shoulders, wheel-worn thin in the middle
  for (const rd of ROADS) {
    const horiz = rd.w > rd.h;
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
        c.fillStyle = 'rgba(122,86,54,.3)';
        c.beginPath();
        c.ellipse(a, b, horiz ? 9 : 2, horiz ? 2 : 9, 0, 0, 7);
        c.fill();
      }
    }
  }
}

function paintRiverBed(c) {
  const s = getShapes();
  c.fillStyle = 'rgba(30,40,46,.28)';
  c.save(); c.translate(0, 3); c.fill(s.sand); c.restore();
  c.fillStyle = '#cdb587';
  c.fill(s.sand);
  c.fillStyle = '#94805f';
  c.fill(s.wet);
  const g = c.createLinearGradient(RIVER.x - 6, 0, RIVER.x + RIVER.w + 6, 0);
  g.addColorStop(0, '#5fc3c9');
  g.addColorStop(0.14, '#2f9dc0');
  g.addColorStop(0.5, '#1c6ba6');
  g.addColorStop(0.86, '#2f9dc0');
  g.addColorStop(1, '#5fc3c9');
  c.fillStyle = g;
  c.fill(s.river);
  c.save();
  c.clip(s.river);
  // Bank shadow falls into the channel from the west
  c.strokeStyle = 'rgba(12,40,72,.45)';
  c.lineWidth = 9;
  c.translate(1, -1);
  c.stroke(riverShape(-20, WORLD_H + 20, 2));
  c.restore();
}

function paintChunk(cx, cy, ppu) {
  const f = terrainField();
  const cv = makeCanvas(CHUNK * ppu, CHUNK * ppu);
  const c = cv.getContext('2d');
  const bx = cx * CHUNK;
  const by = cy * CHUNK;
  c.setTransform(ppu, 0, 0, ppu, -bx * ppu, -by * ppu);
  c.imageSmoothingEnabled = true;
  c.imageSmoothingQuality = 'high';
  c.drawImage(f.canvas, 0, 0, f.w * STEP, f.h * STEP);

  // Dry-brush dabs break up the flat posterised patches
  const i0 = Math.floor(bx / CELL) - 1;
  const j0 = Math.floor(by / CELL) - 1;
  const n = Math.ceil(CHUNK / CELL) + 3;
  const later = [];
  for (let j = j0; j < j0 + n; j++) {
    for (let i = i0; i < i0 + n; i++) {
      const r = rng((i + 500) * 7349 + (j + 500) * 9151);
      const x = (i + r()) * CELL;
      const y = (j + r()) * CELL;
      const id = biomeIdAt(x, y);
      const pal = GROUND[id];
      c.lineCap = 'round';
      for (let k = 0; k < 3; k++) {
        const dx = x + (r() - 0.5) * 34;
        const dy = y + (r() - 0.5) * 30;
        if (biomeIdAt(dx, dy) !== id) { r(); r(); continue; }
        c.strokeStyle = rgba(r() < 0.5 ? pal.h : pal.edge, 0.13);
        c.lineWidth = 2 + r() * 3;
        const l = 4 + r() * 9;
        c.beginPath();
        c.moveTo(dx - l, dy);
        c.quadraticCurveTo(dx, dy - 2.5, dx + l, dy + 1);
        c.stroke();
      }
      const roll = r();
      const chance = id === 'meadow' || id === 'gale' ? 0.74 : 0.62;
      if (roll < chance && isOpenGround(x, y, 5)) later.push([x, y, id, r(), r(), r()]);
    }
  }
  paintRoads(c, { x: bx, y: by });
  paintRiverBed(c);
  // Overgrown verges and riverbanks
  const vr = rng(777);
  for (const rd of ROADS) {
    const horiz = rd.w > rd.h;
    const len = horiz ? rd.w : rd.h;
    for (let t = 4; t < len; t += 13) {
      for (const sd of [0, 1]) {
        const jit = vr() * 7;
        const v = vr();
        const x = horiz ? rd.x + t + jit : rd.x + (sd ? rd.w + 5 : -5);
        const y = horiz ? rd.y + (sd ? rd.h + 8 : -2) : rd.y + t + jit;
        if (v < 0.72 && x > bx - 20 && x < bx + CHUNK + 20 && y > by - 20 && y < by + CHUNK + 24 && !onRoad(x, y, 1) && !nearRiver(x, 16) && Math.hypot(x - TOWN.x, y - TOWN.y) > TOWN.radius + 10) {
          const id = biomeIdAt(x, y);
          later.push([x, y, id, id === 'ember' ? 0.6 + v * 0.24 : id === 'ruins' ? 0.27 + v * 0.26 : v * 0.4, vr(), 0.3]);
        }
      }
    }
  }
  for (let y = Math.max(0, Math.floor((by - 20) / 11) * 11); y < by + CHUNK + 20; y += 11) {
    const r = rng(y * 31 + 5);
    for (const sd of [-1, 1]) {
      const x = riverEdge(y, sd) + sd * (6 + r() * 12);
      if (r() < 0.6 && !onRoad(x, y, 12)) {
        if (r() < 0.5) later.push([x, y, 'river', 0.42 + r() * 0.16, r(), 0.4]);
        else pebble(c, x, y, 0.6 + r() * 1, ['#8fa3a0', '#b3a78c', '#728a90'][(r() * 3) | 0]);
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
const COLS = Math.ceil(WORLD_W / CHUNK);
const ROWS = Math.ceil(WORLD_H / CHUNK);
/** Draw every chunk touching the view; prefetch at most one neighbour per frame. */
export function drawTerrain(ctx, x0, y0, x1, y1, ppu) {
  const a = Math.max(0, Math.floor(x0 / CHUNK));
  const b = Math.min(COLS - 1, Math.floor(x1 / CHUNK));
  const c = Math.max(0, Math.floor(y0 / CHUNK));
  const d = Math.min(ROWS - 1, Math.floor(y1 / CHUNK));
  const get = (i, j) => {
    const key = `${i},${j},${ppu}`;
    let cv = chunks.get(key);
    if (cv) chunks.delete(key);
    else cv = paintChunk(i, j, ppu);
    chunks.set(key, cv);
    return cv;
  };
  for (let j = c; j <= d; j++) for (let i = a; i <= b; i++) ctx.drawImage(get(i, j), i * CHUNK, j * CHUNK, CHUNK, CHUNK);
  const keep = Math.max(20, (b - a + 3) * (d - c + 3));
  search:
  for (let j = Math.max(0, c - 1); j <= Math.min(ROWS - 1, d + 1); j++) {
    for (let i = Math.max(0, a - 1); i <= Math.min(COLS - 1, b + 1); i++) {
      if (!chunks.has(`${i},${j},${ppu}`)) { get(i, j); break search; }
    }
  }
  for (const k of chunks.keys()) {
    if (chunks.size <= keep) break;
    chunks.delete(k);
  }
}

// --- Animated surface tiles ------------------------------------------------------------
/** Seamless web of bright caustic filaments, tinted by `col`. */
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
    tiles[name] = name === 'water' ? filamentTile(192, 6, '#d9fbff', 0.085, 1.5) : filamentTile(160, 5, '#ffe27a', 0.13, 1.2);
  }
  return ctx.createPattern(tiles[name], 'repeat');
}
