/**
 * Battle backdrops: one painted stage per biome, cached at the current viewport
 * size, plus a light animated pass (clouds, sails, lava, prisms, motes) on top.
 */
import { GOLD, INK, TAU, circleD, fbm, fill, gemD, glow, light, line, makeCanvas, mix, noise, part, pixelScale, rgba, rng, starD } from '../../../src/engine/artkit.js';
import { DECOR, shadow, sprite, treeSprites, put } from './worldProps.js';
import { GROUND, stampSet, surfacePattern } from '../../../src/engine/worldTerrain.js';

/**
 * One entry per `squad.biome`. Optional keys: `ground` overrides the overworld palette,
 * `band` [kind, height as a share of the sky] lays sea, magma or cloud between skyline and
 * stage, `channel` runs a stream along the far edge, `far`/`near` pick the framing DECOR.
 */
export const ARENA = {
  meadow: {
    sky: ['#3a78c2', '#7fb9e6', '#c9e2dc', '#ffe7b0'], sun: [0.7, 0.42, 0.1, '#fff3c4'], cloud: ['#ffffff', '#b9c8e6'],
    ridges: [['hill', '#9cc0d6', 0.2, 3], ['hill', '#6fa39f', 0.13, 5], ['hill', '#4f8f62', 0.07, 7]],
    haze: '#ffeec0', mote: ['#fff6b0', '#ffc8dc', '#ffffff'], mode: 'petal', grid: '#f4ffc0',
    soil: '#c9b074', far: ['fern', 'wildflower', 'bush'], near: ['bush', 0], trees: ['oak', 'birch', 'blossom', 'willow'],
  },
  quarry: {
    sky: ['#46588c', '#a48a94', '#e8b483', '#ffe2a4'], sun: [0.3, 0.56, 0.085, '#fff0c0'], cloud: ['#ffe9cf', '#b58d8c'],
    ridges: [['mesa', '#c59c86', 0.27, 4], ['mesa', '#a37a63', 0.17, 6], ['mesa', '#7b5a4a', 0.08, 9]],
    haze: '#ffdca0', mote: ['#ffe9b8', '#e8c890'], mode: 'dust', grid: '#ffe7b4',
    soil: '#cfb489', far: ['bramble', 'basalt', 'pine'], near: ['basalt', 0], trees: ['pine', 'oak', 'acacia'],
  },
  gale: {
    sky: ['#256a96', '#5cb3bf', '#aee3cb', '#f0fbd2'], sun: [0.52, 0.5, 0.08, '#ffffff'], cloud: ['#ffffff', '#9ed2cf'],
    ridges: [['peak', '#a0d6cf', 0.3, 4], ['peak', '#6fb2a9', 0.19, 6], ['hill', '#468a7b', 0.07, 7]],
    haze: '#eafbd8', mote: ['#d8ffe4', '#a9d86a', '#7fc99a'], mode: 'wind', grid: '#dcffe6',
    soil: '#a9c39a', far: ['prairie_tuft', 'fern', 'pine'], near: ['bush', 2], trees: ['wind_pine', 'birch', 'pine'],
  },
  river: {
    sky: ['#2658a6', '#5aa4dc', '#a6dcea', '#ecf8e2'], sun: [0.24, 0.42, 0.09, '#ffffff'], cloud: ['#ffffff', '#a3c6e8'],
    ridges: [['peak', '#9fcbe0', 0.27, 3], ['hill', '#69a4bd', 0.15, 5], ['hill', '#3f8280', 0.05, 8]],
    haze: '#dff6f4', mote: ['#d5f7ff', '#ffffff', '#a8ecff'], mode: 'dust', grid: '#d8fbff',
    soil: '#a8b48c', far: ['reeds', 'fern', 'bush'], near: ['bush', 2], channel: 'water', trees: ['willow', 'birch', 'pine'],
  },
  ember: {
    sky: ['#1f1030', '#5a1f3a', '#b8402f', '#ffa450'], stars: 0.5, cloud: ['#7a3a48', '#2c1530'],
    ridges: [['peak', '#8c3a40', 0.24, 5], ['peak', '#5c2734', 0.15, 7], ['mesa', '#371826', 0.07, 10]],
    haze: '#ff9a4c', mote: ['#ff7a2a', '#ffc04a'], mode: 'ember', grid: '#ff9a50',
    soil: '#7a5148', far: ['ember_bracken', 'basalt', 'dead'], near: ['basalt', 1], channel: 'lava', cloudA: 0.42, trees: ['ash'],
  },
  ruins: {
    sky: ['#150e38', '#3a2580', '#8d4fb8', '#f5a8d2'], stars: 1, cloud: ['#b98fe0', '#54379a'],
    ridges: [['peak', '#8a64bd', 0.24, 4], ['mesa', '#5f4397', 0.14, 6], ['hill', '#3e2c70', 0.05, 8]],
    haze: '#ffb8e6', mote: ['#ff9df0', '#8fe6ff', '#ffe9a0'], mode: 'prism', grid: '#f0c8ff',
    soil: '#8a7cb4', far: ['crystal', 'column', 'prism_fern'], near: ['crystal', 1], cloudA: 0.42, trees: ['crystal_tree', 'sanctum_oak'],
  },
  shoals: {
    sky: ['#1c78bd', '#56bbe0', '#b4ebe8', '#fff0c4'], sun: [0.4, 0.4, 0.085, '#fff8d8'], cloud: ['#ffffff', '#a9d4ea'],
    ridges: [['mesa', '#8fc4cf', 0.2, 3, 0.18], ['mesa', '#6d9f9c', 0.17, 5, 0.42]], band: ['sea', 0.24],
    ground: { d: '#c39a5e', m: '#d9b878', l: '#ecd49a', h: '#fbeabf', edge: '#8f6a48' },
    haze: '#fff2cc', mote: ['#ffffff', '#d8fbff', '#fff3c0'], mode: 'dust', grid: '#fffbe0', litter: 0.5,
    soil: '#f3dca6', far: ['coral', 'reeds'], near: ['coral', 1], trees: ['palm', 'willow'],
  },
  trench: {
    sky: ['#3fa6bf', '#1f6795', '#173f78', '#1c3a72'],
    ridges: [['hill', '#2c5f96', 0.3, 4], ['peak', '#214a80', 0.2, 6, 0.1], ['hill', '#1b3868', 0.07, 8]],
    ground: { d: '#1c2b58', m: '#284a7a', l: '#3b7096', h: '#68a8b8', edge: '#121a3a' },
    haze: '#3f8fb8', mote: ['#a8f2ff', '#8fd8ff', '#ff9ddc'], mode: 'bubble', grid: '#8feaff', litter: 0.8,
    soil: '#5d86ae', far: ['kelp_frond', 'coral'], near: ['coral', 0], trees: ['kelp_tree'],
  },
  cavern: {
    sky: ['#0f1319', '#1c242c', '#38403f', '#8a6c40'],
    ridges: [['spire', '#4d5450', 0.3, 5, 0.12], ['spire', '#363e3f', 0.24, 7, 0.3], ['hill', '#2a3233', 0.06, 9]],
    ground: { d: '#3d4a4d', m: '#55656a', l: '#73868a', h: '#93a6a6', edge: '#1c2428' },
    haze: '#c99a56', mote: ['#ffc86a', '#7cf0c8', '#ffe2a0'], mode: 'spore', grid: '#ffdf9c', litter: 0.6,
    soil: '#8b9794', far: ['glow_shroom', 'stalagmite'], near: ['stalagmite', 0],
  },
  steppe: {
    sky: ['#4b2f68', '#b04f5c', '#f0904e', '#ffdc94'], sun: [0.3, 0.72, 0.13, '#fff0b8'], cloud: ['#ffc090', '#a2546a'],
    ridges: [['hill', '#c07a5c', 0.12, 3], ['mesa', '#a05440', 0.15, 4, 0.25], ['hill', '#83422f', 0.05, 8]],
    ground: { d: '#8d4a2c', m: '#b0643a', l: '#cb8449', h: '#e6aa62', edge: '#592a20' },
    haze: '#ffc078', mote: ['#ffb04a', '#ffe0a0', '#ff7a3a'], mode: 'ember', grid: '#ffe0a0', litter: 0.75,
    soil: '#dc9a5c', far: ['prairie_tuft', 'scrub', 'dead'], near: ['scrub', 1], cloudA: 0.62, trees: ['acacia', 'maple'],
  },
  caldera: {
    sky: ['#140a1a', '#3a1224', '#8c2420', '#ff6a24'], stars: 0.25, cloud: ['#5a2630', '#1e0f1e'],
    ridges: [['spire', '#6e2830', 0.36, 4, 0.05], ['spire', '#40182a', 0.34, 6, 0.36]], band: ['lava', 0.27],
    ground: { d: '#33262f', m: '#4a3942', l: '#66505a', h: '#836a70', edge: '#170f1a' },
    haze: '#ff7a3a', mote: ['#ff7a2a', '#ffd06a', '#b8a4a8'], mode: 'ember', grid: '#ff9a60', litter: 0.5,
    soil: '#7d6468', far: ['ember_bracken', 'basalt'], near: ['basalt', 1], cloudA: 0.5, trees: ['ash'],
  },
  crags: {
    sky: ['#2f62b0', '#74aee4', '#cfe6f4', '#fff4dc'], sun: [0.62, 0.36, 0.08, '#ffffff'], cloud: ['#ffffff', '#b4cbe6'],
    ridges: [['spire', '#b9cbdc', 0.34, 4, 0.02], ['spire', '#c9c2b2', 0.42, 6, 0.34]], band: ['cloud', 0.3],
    ground: { d: '#8d8f92', m: '#adaca6', l: '#cbc7ba', h: '#e6e1d0', edge: '#5b5f6c' },
    haze: '#f4f6ee', mote: ['#ffffff', '#dfeaf4', '#b9cfe0'], mode: 'wind', grid: '#ffffff', litter: 0.6,
    soil: '#d9d2be', far: ['frost_scrub', 'stalagmite'], near: ['stalagmite', 1], trees: ['wind_pine', 'bluepine'],
  },
  prism: {
    sky: ['#170f42', '#3a2488', '#6a50c0', '#b9a4f0'], stars: 0.6,
    ridges: [['facet', '#7f74cc', 0.3, 5], ['facet', '#5a4aa8', 0.3, 7, 0.2], ['facet', '#3c2f80', 0.07, 11]],
    ground: { d: '#40368a', m: '#5a55ac', l: '#7f86cc', h: '#a9bce6', edge: '#241a56' },
    haze: '#b8b4ff', mote: ['#8fe6ff', '#ff9df0', '#ffe9a0'], mode: 'prism', grid: '#d8f0ff', litter: 0.4,
    soil: '#8f94d4', far: ['prism_fern', 'crystal'], near: ['crystal', 0], trees: ['crystal_tree'],
  },
  sanctum: {
    sky: ['#080a22', '#16184a', '#2f2f78', '#5a64b0'], stars: 1.6, ridges: [],
    ground: { d: '#20223f', m: '#2f3358', l: '#454c78', h: '#6e78a6', edge: '#121428' },
    haze: '#8fa8f0', mote: ['#ffe9a3', '#9fe8ff', '#ffffff'], mode: 'prism', grid: '#ffe9a3', litter: 0.22,
    soil: '#505a88', far: ['column', 'prism_fern'], near: ['column', 0], trees: ['sanctum_oak'],
  },
  // Reserved for the final boss
  convergence: {
    sky: ['#04051a', '#0f0b38', '#261158', '#472a80'], stars: 1.7, ridges: [], band: ['void', 0.2],
    ground: { d: '#191729', m: '#25223a', l: '#35314f', h: '#4e4a70', edge: '#0b0a18' },
    haze: '#6d58b4', mote: ['#ffe2a0', '#ffb08a', '#9fdcff', '#a8f0cc', '#d9b4ff'], mode: 'stardust', grid: '#bfb2ea', litter: 0,
    soil: '#2f2b4a', far: ['basalt', 'crystal'], near: ['basalt', 1],
  },
};

/** The five elements in seal order, clockwise from the top: Aether, Fire, Earth, Water, Wind. */
const CONVERGE_COLS = ['#c79bff', '#f0845a', '#d6ad62', '#5fb4ea', '#74d6ac'];

/** The Convergence Rift: a ragged tear down the middle of the sky. `k` scales its width. */
function riftD(W, hz, k) {
  const q = Math.min(hz * 0.115, W * 0.05) * k;
  const n = 18;
  const left = []; const right = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const [x, y] = riftSpine(W, hz, t);
    // Widest just under the turn-order bar, closing to a point near the horizon
    const w = q * (t < 0.52 ? 0.42 + t * 1.12 : Math.pow(1 - (t - 0.52) / 0.48, 0.85));
    left.push(`${(x - w * (0.6 + noise(i * 1.7, 12.3) * 0.7)).toFixed(1)} ${y.toFixed(1)}`);
    right.unshift(`${(x + w * (0.6 + noise(i * 1.7, 31.9) * 0.7)).toFixed(1)} ${(y + hz * 0.016).toFixed(1)}`);
  }
  return `M${left.join('L')}L${right.join('L')}Z`;
}
function riftSpine(W, hz, t) {
  return [W * 0.5 + (noise(t * 2.6, 41.7) - 0.5) * Math.min(W * 0.09, hz * 0.26), -PAD + t * (hz * 0.8 + PAD)];
}
/** Five-element seal on the nexus floor, drawn squashed around the middle of the stage. */
const SEAL_SQUASH = 0.44;
function convergeSeal(W, H, hz) {
  const gh = H - hz;
  const R = Math.min(W * 0.2, gh * 0.56);
  const nodes = CONVERGE_COLS.map((col, i) => { const a = -Math.PI / 2 + (i / 5) * TAU; return [Math.cos(a) * R, Math.sin(a) * R, col, a]; });
  return { cx: W / 2, cy: hz + gh * 0.54, R, nodes };
}

function ridgeY(style, u, freq, seed) {
  const n = fbm(u * freq + seed, seed * 1.7, 4);
  if (style === 'peak') {
    const rid = (f, k) => 1 - Math.abs(2 * noise(u * freq * f + seed, k) - 1);
    return Math.pow(rid(1.7, 3.3), 1.5) * 0.62 + rid(4.3, 9.7) * 0.2 + n * 0.3;
  }
  if (style === 'mesa') {
    const t = noise(u * freq + seed, 8.1) * 4;
    const f = Math.floor(t);
    const q = Math.min(1, Math.max(0, (t - f - 0.38) / 0.16));
    return (f + q * q * (3 - 2 * q)) / 3.6 + n * 0.1;
  }
  if (style === 'facet' || style === 'spire') {
    // Straight-edged shards: jittered lattice points joined by hard lines
    const t = u * freq * (style === 'spire' ? 4.4 : 2) + seed;
    const i = Math.floor(t);
    const at = (k) => (k % 2 ? 0.1 + noise(k * 1.7, 4.4) * 0.3 : 0.5 + noise(k * 1.7, 8.8) * 0.5);
    const f = t - i;
    if (style === 'facet') return at(i) + (at(i + 1) - at(i)) * f;
    // Needles: concave flanks climbing to a narrow, slightly stepped summit
    const a = at(i); const b = at(i + 1);
    const k = b > a ? Math.pow(f, 1.9) : 1 - Math.pow(1 - f, 1.9);
    return a + (b - a) * k + (Math.floor(noise(t * 5, 2.2) * 4) / 4 - 0.4) * 0.14;
  }
  return n * 1.1;
}
/** Unit scale of the scenery. Regional landmarks also shrink on narrow screens so they never crowd. */
function sceneScale(A, W, hz) {
  const u = Math.max(0.5, Math.min(1.15, hz / 190));
  return A.ground ? Math.min(u, Math.max(0.5, W / 600)) : u;
}
/** 0 over the middle of the stage rising to 1 at its flanks, so skylines can frame a view. */
function flank(x, W, from) {
  const t = Math.min(1, Math.max(0, (Math.abs((2 * x) / W - 1) - from) / 0.42));
  return t * t * (3 - 2 * t);
}

function ridge(c, W, hz, H, [style, col, height, freq, from], seed, haze) {
  const top = (x) => hz - H * height * ridgeY(style, x / Math.max(W, 620), freq, seed) * (from === undefined ? 1 : flank(x, W, from)) - H * 0.012;
  const p = new Path2D();
  p.moveTo(-20, hz + 20);
  for (let x = -20; x <= W + 24; x += 4) p.lineTo(x, top(x));
  p.lineTo(W + 24, hz + 20);
  p.closePath();
  c.save();
  c.clip(p);
  const g = c.createLinearGradient(0, hz - H * height, 0, hz + 6);
  g.addColorStop(0, mix(col, '#ffffff', 0.3));
  g.addColorStop(0.5, col);
  g.addColorStop(1, mix(col, haze, 0.5));
  c.fillStyle = g;
  c.fillRect(-20, 0, W + 50, hz + 24);
  // Shaded lee side: the same silhouette slid right and down
  c.fillStyle = rgba(mix(col, '#23307a', 0.5), 0.2);
  for (const [dx, dy] of [[16, 5], [34, 15]]) { c.save(); c.translate(dx, dy); c.fill(p); c.restore(); }
  if (style === 'mesa') {
    c.strokeStyle = rgba(mix(col, '#3a1c30', 0.6), 0.32);
    c.lineWidth = 1.3;
    for (let k = 1; k < 8; k++) {
      c.beginPath();
      for (let x = -20; x < W + 24; x += 16) c.lineTo(x, hz - H * height * (k / 8) + (noise(x / 40, k * 3) - 0.5) * 5);
      c.stroke();
    }
  }
  // Sunlit left-hand faces
  const lit = new Path2D();
  lit.rect(-200, -200, W + 400, hz + 400);
  lit.addPath(p, { e: 5, f: 7 });
  c.clip(lit, 'evenodd');
  c.fillStyle = rgba(mix(haze, '#ffffff', 0.3), 0.5);
  c.fillRect(-20, 0, W + 50, hz + 24);
  c.restore();
  c.strokeStyle = rgba(mix(col, INK, 0.62), 0.5);
  c.lineWidth = 1.2;
  c.stroke(p);
  return top;
}

const hazeInk = (col) => ({ ink: 1, inkCol: mix(col, INK, 0.55), sh: 2, hi: 0.8 });

/** Signature landmark on the skyline. u is the unit scale of the scene. */
function landmark(c, id, W, hz, H, u) {
  if (LANDMARK[id]) {
    LANDMARK[id](c, W, hz, H, u);
  } else if (id === 'meadow') {
    // Hearthhaven on its hill
    c.save();
    c.translate(W * 0.2, hz - H * 0.045);
    c.scale(u, u);
    const o = hazeInk('#8a7a80');
    part(c, 'M-62 26V-4H62V26Z', '#c9b69c', o);
    for (let x = -58; x < 60; x += 11) part(c, `M${x} -4V-9H${x + 6}V-4Z`, '#c9b69c', { ...o, sh: 1 });
    for (const [x, h, w] of [[-52, 30, 8], [-24, 46, 9], [6, 62, 11], [34, 40, 9], [55, 26, 7]]) {
      part(c, `M${x - w} 0V${-h}H${x + w}V0Z`, '#d8c5a8', o);
      part(c, `M${x - w - 3} ${-h}L${x} ${-h - w * 2.3}L${x + w + 3} ${-h}Z`, x % 4 ? '#b95a48' : '#4d7fb0', o);
      fill(c, `M${x - 1.8} ${-h + 14}V${-h + 8}A1.8 2.2 0 0 1 ${x + 1.8} ${-h + 8}V${-h + 14}Z`, '#ffd76a');
    }
    c.restore();
  } else if (id === 'quarry') {
    c.save();
    c.translate(W * 0.74, hz + 4);
    c.scale(u, u);
    const o = hazeInk('#8a6350');
    // Natural arch and a timber crane
    part(c, 'M-92 6C-94 -30 -84 -70 -50 -80C-10 -92 30 -84 44 -60C54 -40 52 -14 58 6H26C28 -20 22 -46 -6 -48C-38 -50 -48 -28 -46 6Z', '#b98a6a', { ...o, sh: 6, hi: 1.6, inside: (k) => { for (const y of [-66, -52, -36, -18]) line(k, `M-100 ${y}Q-20 ${y - 7} 70 ${y + 3}`, 'rgba(90,50,48,.34)', 1.6); } });
    line(c, 'M84 6V-66M84 -62L128 -84M84 -40L112 -76M84 -62L66 -50', INK, 5);
    line(c, 'M84 6V-66M84 -62L128 -84M84 -40L112 -76M84 -62L66 -50', '#8d5f3c', 3);
    line(c, 'M126 -83V-44', INK, 1);
    part(c, 'M118 -44H135L133 -30H120Z', '#c8a988', o);
    c.restore();
  } else if (id === 'gale') {
    for (const [fx, fy, s] of [[0.16, 0.62, 1.05], [0.83, 0.56, 1.2], [0.64, 0.33, 0.6], [0.35, 0.36, 0.5]]) {
      c.save();
      c.translate(W * fx, hz * fy);
      c.scale(u * s, u * s);
      const o = hazeInk('#4f8f8a');
      part(c, 'M-46 0C-34 16 -26 18 -18 32C-12 42 -6 46 0 60C6 44 14 40 20 28C28 18 40 14 48 0Z', '#8fae9f', { ...o, sh: 5, inside: (k) => line(k, 'M-28 6L-14 26M-6 6L0 48M22 6L10 30', 'rgba(40,70,80,.4)', 1.6) });
      part(c, 'M-50 0C-40 -8 -20 -9 0 -10C22 -10 42 -8 52 0C36 7 24 3 12 7C0 3 -14 8 -26 4C-36 6 -44 4 -50 0Z', '#7cc487', o);
      for (const [x, h] of [[-26, 22], [-12, 30], [18, 26], [31, 18]]) part(c, `M${x - 7} -7L${x} ${-7 - h}L${x + 7} -7Z`, '#3f8f74', o);
      c.restore();
    }
  } else if (id === 'river') {
    // Drowned aqueduct with falls
    c.save();
    c.translate(W * 0.76, hz + 3);
    c.scale(u, u);
    const o = hazeInk('#5a87a8');
    let d = 'M-130 4V-66H150V4H128V-26A17 19 0 0 0 94 -26V4H72V-26A17 19 0 0 0 38 -26V4H16V-26A17 19 0 0 0 -18 -26V4H-40V-26A17 19 0 0 0 -74 -26V4H-96V-26A17 19 0 0 0 -122 -30V4Z';
    part(c, d, '#a9c4d2', { ...o, sh: 4, inside: (k) => { for (let y = -56; y < 0; y += 11) line(k, `M-130 ${y}H150`, 'rgba(60,90,130,.22)', 1); } });
    part(c, 'M-136 -66H156V-74H-136Z', '#c4dbe2', o);
    for (const x of [-46, 66]) {
      fill(c, `M${x - 7} -72C${x - 12} -30 ${x - 9} -6 ${x - 12} 6H${x + 12}C${x + 9} -6 ${x + 11} -30 ${x + 7} -72Z`, 'rgba(236,252,255,.92)');
      line(c, `M${x - 3} -68L${x - 5} 2M${x + 4} -66L${x + 4} 2`, '#8fd0ec', 1.4);
    }
    c.restore();
  } else if (id === 'ember') {
    c.save();
    c.translate(W * 0.68, hz + 4);
    c.scale(u * 1.12, u * 1.12);
    const o = hazeInk('#4a1f30');
    glow(c, 0, -112, 130, '#ff6a2a', 0.7);
    for (const [x, y, r] of [[4, -128, 18], [20, -146, 24], [44, -160, 30], [76, -170, 36], [112, -176, 40]]) { fill(c, circleD(x, y, r, r * 0.72), 'rgba(48,20,44,.72)'); fill(c, circleD(x - 5, y + 5, r * 0.66, r * 0.4), 'rgba(196,72,48,.4)'); }
    part(c, 'M-150 6C-104 -8 -76 -40 -50 -78C-40 -96 -34 -108 -26 -114L-12 -106L2 -110L14 -104L28 -112C40 -96 50 -76 66 -54C92 -22 122 -6 164 6Z', '#6b2c38', {
      ...o, sh: 12, hi: 2, inside: (k) => {
        for (const dd of ['M-8 -108C-14 -84 0 -72 -8 -50C-14 -34 -34 -22 -40 6', 'M8 -106C14 -86 6 -74 18 -54C30 -34 24 -20 44 6', 'M0 -108C-2 -90 4 -80 0 -62']) { line(k, dd, '#d8381c', 6); line(k, dd, '#ff9a2e', 3); line(k, dd, '#fff0a0', 1.1); }
      },
    });
    c.restore();
  } else {
    // Shattered gate ring over broken colonnade
    c.save();
    c.translate(W * 0.5, hz - H * 0.13);
    c.scale(u * 1.15, u * 1.15);
    glow(c, 0, 0, 150, '#d77bff', 0.55);
    c.lineCap = 'butt';
    for (const [a0, a1] of [[-2.9, -1.2], [-1.05, 0.5], [0.72, 1.5], [1.7, 3.2]]) {
      for (const [w, col] of [[21, INK], [18, '#7d63ae'], [9, '#9b80cb']]) { c.strokeStyle = col; c.lineWidth = w; c.beginPath(); c.arc(0, 0, 78, a0, a1); c.stroke(); }
      for (let a = a0 + 0.15; a < a1; a += 0.3) fill(c, gemD(Math.cos(a) * 78, Math.sin(a) * 78, 2.6, 4), '#ffd0fb');
    }
    c.restore();
    for (const [fx, h] of [[0.08, 70], [0.15, 92], [0.24, 54], [0.77, 60], [0.86, 96], [0.93, 72]]) {
      c.save();
      c.translate(W * fx, hz + 6);
      c.scale(u, u);
      const o = hazeInk('#4a3a7c');
      part(c, `M-9 0L-8 ${-h}L-2 ${-h - 7}L3 ${-h + 2}L8 ${-h - 3}L9 0Z`, '#8d74bd', { ...o, sh: 4, inside: (k) => line(k, `M-3 0V${-h}M3 0V${-h}`, 'rgba(50,30,100,.45)', 1.2) });
      part(c, 'M-13 2V-6H13V2Z', '#8d74bd', o);
      c.restore();
    }
  }
}

/** Where the skyline meets the sea, magma lake or cloud deck behind the stage. */
const bandTop = (A, hz) => hz - (A.band ? hz * A.band[1] : 0);

function at(c, x, y, k, draw) {
  c.save(); c.translate(x, y); c.scale(k, k); draw(c); c.restore();
}

/** Signature landmarks of the regional stages, standing on the skyline at y = rz. */
const LANDMARK = {
  shoals(c, W, rz, H, u) {
    // Lighthouse on its headland, and a sea arch across the bay
    at(c, W * 0.15, rz + 3, u, () => {
      const o = hazeInk('#6a8f98');
      part(c, 'M-70 4C-62 -12 -40 -22 -18 -25L16 -26C34 -22 44 -8 62 4Z', '#a9a08a', { ...o, sh: 5, inside: (k) => line(k, 'M-40 4L-30 -16M-10 4L-4 -24M24 4L20 -20', 'rgba(70,80,96,.4)', 1.4) });
      fill(c, 'M-34 -21C-20 -28 4 -31 20 -26C10 -23 -14 -20 -34 -21Z', '#8fbf74');
      part(c, 'M-10 -24L-7 -82H7L10 -24Z', '#fbf4e4', { ...o, sh: 4, inside: (k) => { for (const y of [-74, -52, -34]) fill(k, `M-14 ${y}L14 ${y + 3}V${y + 13}L-14 ${y + 10}Z`, '#dd6350'); } });
      part(c, 'M-10 -82H10V-86H-10Z', '#6d7f90', o);
      part(c, 'M-5.5 -86V-96H5.5V-86Z', '#ffe58a', { ...o, sh: 1 });
      part(c, 'M-8 -96L0 -106L8 -96Z', '#dd6350', o);
    });
    at(c, W * 0.86, rz + 3, u * 0.95, () => part(c, 'M-60 4C-60 -24 -46 -50 -20 -54C10 -58 34 -44 42 -22L48 4H24C24 -16 14 -30 -6 -30C-24 -30 -32 -14 -32 4Z', '#a49a88', {
      ...hazeInk('#6a8f98'), sh: 5, inside: (k) => { fill(k, 'M-64 -42C-30 -64 20 -62 50 -20L36 -30C10 -48 -24 -50 -54 -34Z', '#8fbf74'); for (const y of [-30, -18, -6]) line(k, `M-64 ${y}Q0 ${y - 6} 60 ${y + 4}`, 'rgba(80,84,100,.34)', 1.4); },
    }));
  },
  trench(c, W, rz, H, u) {
    // Sunken colonnade under arches of living coral
    for (const [fx, h, lean] of [[0.09, 92, -0.05], [0.18, 66, 0.04], [0.27, 40, -0.12], [0.75, 48, 0.1], [0.84, 88, -0.03], [0.93, 70, 0.06]]) {
      at(c, W * fx, rz + 6, u, () => {
        c.rotate(lean);
        const o = hazeInk('#1b3a6c');
        part(c, `M-10 0L-9 ${-h}L-3 ${-h - 6}L3 ${-h + 3}L9 ${-h - 3}L10 0Z`, '#6aa2ba', { ...o, sh: 5, inside: (k) => { line(k, `M-4 0V${-h}M1 0V${-h}M6 0V${-h}`, 'rgba(18,38,84,.5)', 1.4); fill(k, `M-12 ${-h * 0.4}C-4 ${-h * 0.5} -2 ${-h * 0.2} -12 0Z`, '#3f9a92'); } });
        part(c, 'M-15 3V-7H15V3Z', '#6aa2ba', o);
      });
    }
    for (const [fx, rx, ry, col, tip] of [[0.31, 74, 74, '#a23f94', '#ff9de4'], [0.68, 62, 58, '#1f8f9c', '#8ffcf0']]) {
      at(c, W * fx, rz + 6, u, () => {
        glow(c, 0, -ry * 0.6, 96, tip, 0.34);
        const d = `M${-rx} 4C${-rx} ${-ry * 0.9} ${-rx * 0.4} ${-ry * 1.1} 4 ${-ry}C${rx * 0.6} ${-ry * 0.9} ${rx} ${-ry * 0.5} ${rx * 0.92} 4`;
        const twigs = [[-0.94, -0.5, -14, -12], [-0.66, -0.88, -8, -18], [-0.2, -1.03, -2, -20], [0.34, -0.96, 10, -17], [0.78, -0.66, 15, -11], [0.95, -0.3, 13, -6]]
          .map(([x, y, dx, dy]) => [x * rx, y * ry, x * rx + dx, y * ry + dy]);
        const tw = twigs.map(([x, y, a, b]) => `M${x} ${y}L${a} ${b}`).join('');
        line(c, d, INK, 16); line(c, tw, INK, 9);
        line(c, d, col, 13.6); line(c, tw, col, 6.8);
        c.save(); c.translate(-2, -2.4); line(c, d, mix(col, tip, 0.5), 4); c.restore();
        for (const [,, x, y] of twigs) { glow(c, x, y, 16, tip, 0.7); fill(c, circleD(x, y, 3.4), tip); }
      });
    }
  },
  cavern(c, W, rz, H, u) {
    // Distant vault mouth, then load-bearing pillars seamed with ore
    glow(c, W * 0.5, rz - 40 * u, 190 * u, '#ffb457', 0.5);
    for (const [fx, w, k] of [[0.05, 34, 1], [0.24, 20, 0.7], [0.77, 22, 0.75], [0.96, 36, 1]]) {
      const h = rz + 30;
      at(c, W * fx, rz + 8, 1, () => {
        const q = w * u;
        part(c, `M${-q * 1.5} 0C${-q * 0.8} ${-h * 0.16} ${-q * 0.62} ${-h * 0.4} ${-q * 0.7} ${-h * 0.56}C${-q * 0.8} ${-h * 0.76} ${-q * 1.3} ${-h * 0.9} ${-q * 2} ${-h}H${q * 2}C${q * 1.2} ${-h * 0.9} ${q * 0.7} ${-h * 0.74} ${q * 0.62} ${-h * 0.54}C${q * 0.6} ${-h * 0.36} ${q * 0.9} ${-h * 0.14} ${q * 1.6} 0Z`, mix('#3a4344', '#575f58', 1 - k), {
          ...hazeInk('#1c2226'), sh: 9 * u, hi: 1.6, dark: '#20272b', light: '#c99a56',
          inside: (z) => {
            const vein = `M${-q * 0.5} 0L${-q * 0.1} ${-h * 0.14}L${-q * 0.4} ${-h * 0.28}L${q * 0.2} ${-h * 0.42}L${-q * 0.1} ${-h * 0.58}L${q * 0.4} ${-h * 0.74}M${-q * 0.4} ${-h * 0.28}L${-q * 0.9} ${-h * 0.36}M${q * 0.2} ${-h * 0.42}L${q * 0.7} ${-h * 0.5}`;
            line(z, vein, '#a85e1c', 4.4 * u); line(z, vein, '#ffb647', 2 * u); line(z, vein, '#fff0b4', 0.8 * u);
          },
        });
      });
    }
    stalactites(c, W, rz, u);
  },
  steppe(c, W, rz, H, u) {
    // Twin cinder cones, one still breathing
    for (const [fx, k, col] of [[0.86, 0.66, '#a0586a'], [0.68, 1.05, '#8a4252']]) {
      at(c, W * fx, rz + 4, u * k, () => {
        for (const [x, y, q] of [[2, -98, 13], [14, -114, 18], [32, -128, 22], [56, -138, 27], [86, -144, 30]]) { fill(c, circleD(x, y, q, q * 0.66), 'rgba(116,62,84,.5)'); fill(c, circleD(x - 4, y - 4, q * 0.7, q * 0.42), 'rgba(255,190,140,.42)'); }
        glow(c, 0, -88, 46, '#ff7a2a', 0.8);
        part(c, 'M-140 6C-92 -8 -58 -40 -26 -86L-14 -82L0 -86L14 -81L26 -86C54 -42 90 -10 146 6Z', col, {
          ...hazeInk('#5a2a40'), sh: 11, hi: 1.8, light: '#ffcf98',
          inside: (z) => { line(z, 'M-20 -80L-48 -34L-80 4M-6 -80L-14 -40L-30 4M10 -80L20 -44L44 4M22 -80L54 -34L92 4', 'rgba(70,24,48,.34)', 2); line(z, 'M4 -84L0 -66L7 -52L2 -36', '#ffb04a', 2.2); },
        });
      });
    }
  },
  caldera(c, W, rz, H, u) {
    // Obsidian fangs and magma falls pouring off the crater wall
    glow(c, W * 0.5, rz, 260 * u, '#ff5a1e', 0.7);
    for (const [fx, h, w] of [[0.2, 74, 11], [0.82, 88, 13]]) {
      at(c, W * fx, rz + 4, u, () => {
        glow(c, 0, -h * 0.4, 70, '#ff7a2a', 0.6);
        fill(c, `M${-w * 0.7} ${-h}C${-w} ${-h * 0.5} ${-w * 0.8} -10 ${-w * 1.7} 4H${w * 1.7}C${w * 0.8} -10 ${w * 1.1} ${-h * 0.5} ${w * 0.7} ${-h}Z`, '#e0441a');
        fill(c, `M${-w * 0.4} ${-h}C${-w * 0.6} ${-h * 0.5} ${-w * 0.4} -10 ${-w} 4H${w}C${w * 0.4} -10 ${w * 0.6} ${-h * 0.5} ${w * 0.4} ${-h}Z`, '#ff9a34');
        line(c, `M-1 ${-h}C-3 ${-h * 0.6} 2 ${-h * 0.4} 0 2`, '#fff0a8', 2.6);
        part(c, `M${-w * 3} ${-h + 16}L${-w * 2.2} ${-h - 6}L${-w * 0.9} ${-h - 13}L${-w * 0.5} ${-h + 5}L${w * 0.5} ${-h + 5}L${w} ${-h - 10}L${w * 2.4} ${-h - 3}L${w * 3.2} ${-h + 18}L${w * 1.6} ${-h + 12}L${w * 0.9} ${-h + 22}L${w * 0.6} ${-h + 7}H${-w * 0.6}L${-w} ${-h + 24}L${-w * 1.8} ${-h + 11}Z`, '#4a2030', { ...hazeInk('#1a0c18'), sh: 4, hi: 1.4, light: '#ff9a5a' });
      });
    }
    for (const [fx, h, t] of [[0.06, 116, 0.14], [0.12, 78, -0.1], [0.29, 52, 0.16], [0.71, 58, -0.14], [0.9, 112, -0.12], [0.96, 80, 0.12]]) {
      at(c, W * fx, rz + 6, u, () => {
        c.rotate(t);
        part(c, `M-16 4L-12 ${-h * 0.6}L-3 ${-h}L6 ${-h * 0.7}L15 4Z`, '#2c1c30', { ...hazeInk('#120a18'), sh: 6, hi: 1.6, light: '#ff8a4a', inside: (z) => { fill(z, `M-3 ${-h}L-5 4H-18V${-h}Z`, 'rgba(150,96,130,.3)'); line(z, `M-3 ${-h}L-5 4M-12 ${-h * 0.6}L-4 ${-h * 0.44}L6 ${-h * 0.7}`, 'rgba(255,150,110,.4)', 1.2); } });
      });
    }
  },
  crags(c, W, rz, H, u) {
    // Limestone needles with prayer banners strung high over the clouds
    for (const [fx, h, w] of [[0.07, 150, 25], [0.19, 104, 17], [0.79, 92, 16], [0.92, 156, 26]]) {
      at(c, W * fx, rz + 16, u, () => {
        part(c, `M${-w * 1.3} 6L${-w} ${-h * 0.5}L${-w * 0.62} ${-h * 0.74}L${-w * 0.4} ${-h * 0.72}L0 ${-h}L${w * 0.34} ${-h * 0.8}L${w * 0.6} ${-h * 0.84}L${w * 0.9} ${-h * 0.42}L${w * 1.3} 6Z`, '#ddd3bd', {
          ...hazeInk('#6f7c96'), sh: 8, hi: 1.8, dark: '#9aa0b4', light: '#fffbea',
          inside: (z) => { for (let y = 12; y < h; y += 15) line(z, `M${-w * 1.4} ${-y}L${-w * 0.2} ${-y - 5}L${w * 1.4} ${-y + 3}`, 'rgba(104,104,130,.36)', 1.3); line(z, `M${-w * 0.2} ${-h * 0.9}L${-w * 0.4} ${-h * 0.4}L${w * 0.1} 0`, 'rgba(90,92,122,.5)', 1.6); },
        });
      });
    }
  },
  prism(c, W, rz, H, u) {
    // Faceted obelisks standing in a split canyon
    const cols = [['#c9a6ff', '#6d48b8'], ['#8fdcff', '#4866c0'], ['#ffb0ec', '#9a44a8']];
    [[0.06, 128, 17, -0.05], [0.15, 86, 13, 0.07], [0.25, 54, 10, -0.08], [0.75, 60, 10, 0.08], [0.85, 96, 14, -0.06], [0.94, 134, 18, 0.05]].forEach(([fx, h, w, t], i) => {
      at(c, W * fx, rz + 7, u, () => {
        const [a, b] = cols[i % 3];
        glow(c, 0, -h * 0.6, h * 0.8, a, 0.36);
        c.rotate(t);
        part(c, `M${-w} 4L${-w * 1.1} ${-h * 0.78}L${-w * 0.1} ${-h}L${w * 1.1} ${-h * 0.72}L${w} 4Z`, a, {
          ...hazeInk('#3a2a80'), sh: 0, hi: 1.6, light: '#ffffff',
          inside: (z) => {
            fill(z, `M${w * 0.26} 6L${w * 0.2} ${-h * 0.68}L${w * 1.2} ${-h * 0.72}V6Z`, b);
            fill(z, `M${-w * 0.1} ${-h}L${w * 0.2} ${-h * 0.68}L${w * 1.2} ${-h * 0.72}Z`, mix(a, b, 0.5));
            fill(z, `M${-w * 1.2} ${-h * 0.78}L${-w * 0.1} ${-h}L${w * 0.2} ${-h * 0.68}Z`, mix(a, '#ffffff', 0.5));
            line(z, `M${w * 0.2} ${-h * 0.68}L${w * 0.26} 6M${-w * 1.1} ${-h * 0.78}L${w * 0.2} ${-h * 0.68}L${w * 1.1} ${-h * 0.72}M${-w * 0.7} ${-h * 0.5}V${-h * 0.2}`, 'rgba(255,255,255,.75)', 1.2);
          },
        });
      });
    });
  },
  sanctum(c, W, rz, H, u) {
    // Citadel spires on a floating reef of dark marble
    for (const [fx, k] of [[0.12, 1], [0.88, 1.06]]) {
      at(c, W * fx, rz - 44 * u, u * k * 0.8, () => {
        const o = hazeInk('#1a1c44');
        part(c, 'M-86 0C-60 12 -46 14 -34 32L-16 22L-2 48L14 24L34 34C46 14 62 10 90 0Z', '#3c4478', { ...o, sh: 6, hi: 1.4 });
        for (const [x, h, w] of [[-56, 44, 10], [-28, 76, 11], [4, 112, 14], [38, 66, 11], [64, 38, 9]]) {
          part(c, `M${x - w} 2V${-h}H${x + w}V2Z`, '#5a669e', { ...o, sh: 5, inside: (z) => { for (let y = 12; y < h - 6; y += 15) fill(z, `M${x - 2.4} ${-y}V${-y - 6}A2.4 2.8 0 0 1 ${x + 2.4} ${-y - 6}V${-y}Z`, '#ffe08a'); } });
          part(c, `M${x - w - 3} ${-h}L${x} ${-h - w * 3}L${x + w + 3} ${-h}Z`, '#e2b04a', { ...o, sh: 3 });
          part(c, `M${x - w - 3} ${-h}H${x + w + 3}V${-h + 4}H${x - w - 3}Z`, '#f0cd76', { ...o, sh: 1 });
        }
      });
    }
  },
  convergence(c, W, rz, H, u) {
    // Far wreckage hanging in the void: lightless slivers of the five sundered worlds
    [[0.03, 0.5, 0.34, -0.2], [0.12, 0.3, 0.26, 0.3], [0.21, 0.62, 0.3, 0.12], [0.29, 0.42, 0.18, -0.3], [0.71, 0.36, 0.2, 0.24], [0.8, 0.66, 0.32, -0.14], [0.89, 0.32, 0.24, -0.34], [0.97, 0.52, 0.36, 0.18]].forEach(([fx, fy, k, t], i) => {
      at(c, W * fx, rz * fy, u * k, () => {
        c.rotate(t);
        part(c, 'M-20 -44L-2 -66L16 -46L24 4L6 48L-10 30L-26 0Z', '#2a1d58', { sh: 8, hi: 2.4, ink: 0, dark: '#1a123e', light: mix(CONVERGE_COLS[i % 5], '#3a2a70', 0.55) });
      });
    });
  },
};

/** Painted into the sky before the skyline goes on. */
const SKY_ART = {
  convergence(c, W, hz, H, u, r) {
    // Deep nebula first, then twin aurora ribbons sweeping out of the rift
    for (let i = 0; i < 16; i++) glow(c, r() * W, hz * (0.1 + r() * 0.8), hz * (0.3 + r() * 0.4), ['#3a1f9a', '#5a1f8a', '#1f2f8a'][i % 3], 0.16);
    const mid = Math.round(W * 0.5);
    c.save();
    c.globalCompositeOperation = 'lighter';
    for (const [side, cols, y0, amp, tall] of [[-1, ['#ffd27a', '#ff9a6a', '#b06aff'], 0.6, 0.12, 0.5], [1, ['#ffe2a0', '#6fe0c0', '#5a8aff'], 0.52, 0.14, 0.54]]) {
      for (let x = 0; x < W * 0.56; x += 2) {
        const t = x / (W * 0.56);
        const y = hz * (y0 + Math.sin(t * 4.6 + side) * amp + t * 0.1);
        const h = hz * tall * (0.45 + noise(t * 9 + side * 7, 5.5) * 0.75);
        const col = t < 0.5 ? mix(cols[0], cols[1], t * 2) : mix(cols[1], cols[2], t * 2 - 1);
        const a = 0.4 * (1 - t * 0.7) * (0.6 + noise(x / 15, 17 + side) * 0.7);
        const g = c.createLinearGradient(0, y - h, 0, y + h * 0.22);
        g.addColorStop(0, rgba(col, 0)); g.addColorStop(0.72, rgba(col, a)); g.addColorStop(1, rgba(col, 0));
        c.fillStyle = g;
        c.fillRect(mid + side * x - (side < 0 ? 2 : 0), y - h, 2, h * 1.24);
      }
    }
    c.restore();
    // The rift: prismatic fringe, gold, then white-hot starlight
    for (let i = 0; i < 6; i++) { const [x, y] = riftSpine(W, hz, 0.08 + i * 0.15); glow(c, x, y, Math.min(hz * 0.42, W * 0.2) * (1 - i * 0.1), i % 2 ? '#ffc870' : '#c890ff', 0.3); }
    const q = Math.min(hz * 0.018, W * 0.008);
    c.save();
    c.globalCompositeOperation = 'lighter';
    CONVERGE_COLS.forEach((col, i) => { c.save(); c.translate((i - 2) * q, 0); fill(c, riftD(W, hz, 1.1), rgba(col, 0.3)); c.restore(); });
    c.restore();
    fill(c, riftD(W, hz, 0.92), '#d98a4a');
    fill(c, riftD(W, hz, 0.74), '#f7c766');
    fill(c, riftD(W, hz, 0.5), '#ffeec0');
    fill(c, riftD(W, hz, 0.24), '#ffffff');
    // Hairline fractures running out into the dark
    let d = '';
    for (let i = 0; i < 9; i++) {
      let [x, y] = riftSpine(W, hz, 0.1 + i * 0.088);
      const s = i % 2 ? 1 : -1; const L = Math.min(hz * 0.09, W * 0.045);
      d += `M${x} ${y}`;
      for (let k = 0; k < 3; k++) { x += s * L * (0.5 + r() * 0.6); y += (r() - 0.45) * L * 0.9; d += `L${x} ${y}`; }
    }
    line(c, d, 'rgba(255,206,130,.22)', 3); line(c, d, 'rgba(255,236,196,.6)', 0.9);
    // Shattered starlight
    for (let i = 0; i < 46; i++) {
      const [x, y] = riftSpine(W, hz, r() * 0.95); const f = Math.pow(r(), 1.6) * Math.min(W * 0.4, hz * 1.4) * (r() < 0.5 ? -1 : 1); const k = (0.8 + r() * 2.2) * u;
      fill(c, gemD(x + f, y + (r() - 0.5) * hz * 0.2, k * 0.6, k * 1.3), rgba(mix(CONVERGE_COLS[i % 5], '#ffffff', 0.4), 0.3 + r() * 0.4));
    }
  },
  trench(c, W, hz) {
    glow(c, W * 0.5, -hz * 0.1, hz * 1.5, '#8ff4ff', 0.5);
  },
  cavern(c, W, hz) {
    glow(c, W * 0.5, hz * 0.96, hz * 1.1, '#ffb457', 0.42);
  },
  prism(c, W, hz, H, u, r) {
    // White light enters high on the left and leaves the canyon as a spectrum
    const x = W * 0.5; const y = hz * 0.3; const L = Math.max(W * 0.62, hz * 1.6);
    c.save();
    c.globalCompositeOperation = 'lighter';
    ['#ff5a7a', '#ff9a4a', '#ffe35a', '#5aff9a', '#4ad8ff', '#8a6aff'].forEach((col, i) => {
      for (const s of [-1, 1]) {
        const a = 0.2 + i * 0.075;
        const g = c.createRadialGradient(x, y, 10, x, y, L);
        g.addColorStop(0, rgba(col, 0.42)); g.addColorStop(1, rgba(col, 0));
        c.fillStyle = g;
        c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.cos(a) * L * s, y + Math.sin(a) * L); c.lineTo(x + Math.cos(a + 0.078) * L * s, y + Math.sin(a + 0.078) * L); c.fill();
      }
    });
    c.restore();
    for (let i = 0; i < 8; i++) glow(c, r() * W, hz * (0.2 + r() * 0.5), hz * 0.4, i % 2 ? '#7a5aff' : '#d06aff', 0.2);
  },
  sanctum(c, W, hz, H, u, r) {
    for (let i = 0; i < 34; i++) glow(c, W * (i / 33), hz * (0.86 - Math.sin((i / 33) * Math.PI) * 0.46 + (r() - 0.5) * 0.36), hz * (0.22 + r() * 0.34), ['#5a4ad8', '#2f8fd8', '#a04ac8', '#e08a5a'][(r() * 4) | 0], 0.24);
    const q = Math.min(hz * 0.17, W * 0.07); const x = W * 0.265; const y = hz * 0.32;
    glow(c, x, y, q * 3, '#8fd0ff', 0.4);
    part(c, circleD(x, y, q), '#8fb0e8', { sh: q * 0.4, hi: 0, ink: 0, dark: '#3a3f88', inside: (k) => { for (const d of [-0.5, -0.1, 0.34]) line(k, `M${x - q} ${y + q * d}q${q} ${q * 0.3} ${q * 2} 0`, 'rgba(255,255,255,.28)', q * 0.12); } });
  },
};

/** The deck lying between skyline and stage: open sea, magma lake, or cloud tops. */
function paintBand(c, kind, W, y0, y1, u, r) {
  const h = y1 - y0;
  const cols = { sea: ['#bdf1ea', '#3fbccb', '#2f9cc0', '#8fe6d6'], lava: ['#ffb04a', '#f0581e', '#c23318', '#ff8a34'], cloud: ['#f4f8fd', '#c9daee', '#a9c2e0', '#dbe7f5'], void: ['#3a2370', '#1c1048', '#0c0828', '#070618'] }[kind];
  const g = c.createLinearGradient(0, y0, 0, y1);
  cols.forEach((k, i) => g.addColorStop([0, 0.22, 0.66, 1][i], k));
  c.fillStyle = g;
  c.fillRect(-PAD, y0, W + PAD * 2, h + 2);
  if (kind === 'cloud') {
    for (let row = 0; row < 4; row++) {
      const y = y0 + h * (0.06 + row * 0.27); const q = (11 + row * 6) * u;
      let lo = ''; let hi = '';
      for (let x = -40; x < W + 60; x += q * 1.25) { const k = q * (0.75 + r() * 0.7); lo += circleD(x, y + 3, k * 1.3, k * 0.7); hi += circleD(x - 3, y - k * 0.12, k * 1.14, k * 0.52); }
      fill(c, lo, ['#b4c9e4', '#a9c1e0', '#a3bcdd', '#adc5e4'][row]);
      fill(c, hi, ['#dfeaf6', '#eaf2fa', '#f5f9fd', '#ffffff'][row]);
    }
    return;
  }
  if (kind === 'void') {
    // No sea or ground out here, only starlight below the horizon
    c.save();
    c.beginPath(); c.rect(-PAD, y0, W + PAD * 2, h); c.clip();
    for (let i = 0; i < 12; i++) { c.save(); c.translate(r() * W, y0 + h * r()); c.scale(1, 0.3); glow(c, 0, 0, (60 + r() * 90) * u, i % 3 ? '#4a2aa0' : '#a0702a', 0.22); c.restore(); }
    for (let i = 0; i < W * 0.2; i++) { c.fillStyle = rgba(i % 5 ? '#efe6ff' : '#ffe2a0', 0.2 + r() * 0.6); c.beginPath(); c.arc(r() * W, y0 + r() * h, 0.4 + r() * 0.8, 0, TAU); c.fill(); }
    c.restore();
    return;
  }
  for (let i = 0; i < 90; i++) {
    const v = Math.pow(r(), 1.3); const w = (8 + r() * 34) * (0.4 + v);
    c.strokeStyle = kind === 'sea' ? `rgba(255,255,255,${0.22 + r() * 0.4})` : rgba(['#ffe27a', '#7a1a14', '#ffb84a'][i % 3], 0.6);
    c.lineWidth = 0.8 + v * 1.4;
    const x = r() * W; const y = y0 + 2 + v * (h - 4);
    c.beginPath(); c.moveTo(x - w, y); c.quadraticCurveTo(x, y - 1.6, x + w, y); c.stroke();
  }
  if (kind === 'lava') {
    // Cooling crust rafts
    for (let i = 0; i < 26; i++) { const v = r(); const w = (10 + r() * 26) * (0.5 + v); const x = r() * W; const y = y0 + 4 + v * (h - 7); fill(c, `M${x - w} ${y}L${x - w * 0.4} ${y - w * 0.1}L${x + w * 0.6} ${y - w * 0.08}L${x + w} ${y}L${x + w * 0.3} ${y + w * 0.12}L${x - w * 0.6} ${y + w * 0.1}Z`, '#4a1a22'); }
  }
}

/**
 * Paving in the stage's perspective. Each cell is a jittered quad with a whisper of tone,
 * so the floor gains structure without competing with the units standing on it.
 */
function slabs(c, W, H, hz, r, { rows, jitter, tones, a, seam, seamW = 1.2, lit = null, hot = null, tri = false }) {
  const gh = H - hz;
  const pts = [];
  const N = 10;
  for (let j = 0; j <= rows; j++) {
    pts.push([]);
    for (let i = -N; i <= N; i++) {
      const v = Math.pow(Math.min(1.12, Math.max(0, (j + (j ? (r() - 0.5) * jitter : 0)) / rows)), 1.5);
      const k = i + (r() - 0.5) * jitter + (j % 2 && jitter > 0.25 ? 0.5 : 0);
      pts[j].push([W / 2 + k * W * (0.062 + 0.063 * v) * 1.25, hz + v * gh]);
    }
  }
  const poly = (q) => `M${q.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join('L')}Z`;
  let seams = ''; let edges = '';
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < N * 2; i++) {
      const [p, q, s, t] = [pts[j][i], pts[j][i + 1], pts[j + 1][i + 1], pts[j + 1][i]];
      const cells = tri ? ((i + j) % 2 ? [[p, q, s], [p, s, t]] : [[p, q, t], [q, s, t]]) : [[p, q, s, t]];
      for (const cell of cells) { fill(c, poly(cell), rgba(tones[(r() * tones.length) | 0], a)); seams += poly(cell); }
      edges += `M${p[0]} ${p[1]}L${q[0]} ${q[1]}`;
    }
  }
  if (lit) { c.save(); c.translate(0, 1.4); line(c, edges, lit, seamW); c.restore(); }
  line(c, seams, seam, seamW);
  if (hot) {
    // Heat shows through a few seams, only out on the flanks
    let d = '';
    for (let j = 1; j < rows; j++) {
      for (let i = 0; i < N * 2; i++) {
        const [x, y] = pts[j][i]; const [x2, y2] = pts[j][i + 1];
        if (r() > 0.42 || Math.hypot((x - W / 2) / (W * 0.4), (y - hz - gh * 0.54) / (gh * 0.42)) < 1) continue;
        d += `M${x} ${y}L${x2} ${y2}L${pts[j + 1][i + 1].join(' ')}`;
      }
    }
    if (d) { line(c, d, hot[0], 4.4); line(c, d, hot[1], 2.2); line(c, d, hot[2], 0.9); }
  }
}

const FLOOR_ART = {
  shoals(c, W, H, hz, G, u, r) {
    const gh = H - hz;
    // Wet sand holding the sky, then the lapping edge
    const g = c.createLinearGradient(0, hz, 0, hz + gh * 0.3);
    g.addColorStop(0, 'rgba(132,214,212,.85)'); g.addColorStop(0.4, 'rgba(178,214,190,.4)'); g.addColorStop(1, 'rgba(236,212,154,0)');
    c.fillStyle = g; c.fillRect(-PAD, hz, W + PAD * 2, gh * 0.3);
    for (const [k, w, col] of [[0.035, 5, 'rgba(255,255,255,.95)'], [0.075, 2.6, 'rgba(255,255,255,.62)'], [0.125, 1.6, 'rgba(160,120,80,.32)']]) {
      let d = '';
      for (let x = -PAD; x <= W + PAD; x += 6) d += `${d ? 'L' : 'M'}${x} ${(hz + gh * k + (noise(x / 46, k * 90) - 0.5) * gh * 0.05).toFixed(1)}`;
      line(c, d, col, w);
    }
    for (let i = 0; i < 26; i++) { const y = hz + gh * (0.2 + r() * 0.78); const x = r() * W; const w = 20 + r() * 60; line(c, `M${x - w} ${y}Q${x} ${y - 5} ${x + w} ${y}`, 'rgba(158,112,66,.2)', 1.4); }
    // Tidepools on the flanks
    for (const [fx, v, q] of [[0.05, 0.4, 50], [0.95, 0.34, 46], [0.1, 0.93, 62], [0.9, 0.95, 66], [0.5, 1.0, 44]]) {
      at(c, W * fx, hz + gh * v, (0.6 + v * 0.5) * Math.min(1, W / 800), () => {
        fill(c, circleD(0, 1.5, q + 5, q * 0.3 + 3), '#a87f52');
        part(c, circleD(0, 0, q, q * 0.28), '#52bcc4', { sh: 0, hi: 0, ink: 1, inkCol: '#7a5a44', inside: (k) => { fill(k, circleD(-q * 0.1, q * 0.09, q * 0.8, q * 0.17), '#7fdcd8'); line(k, `M${-q * 0.6} -3Q${-q * 0.2} -8 ${q * 0.2} -4M0 5Q${q * 0.3} 1 ${q * 0.6} 4`, 'rgba(255,255,255,.8)', 1.6); } });
        part(c, starD(q * 0.5, -q * 0.2, 7, 0.45, 5, 0.3), '#ff8a6a', { sh: 1 });
        part(c, `M${-q * 0.95} 3C${-q * 1.05} -8 ${-q * 0.75} -10 ${-q * 0.7} 3Z`, '#fff0dc', { sh: 1.2, inside: (k) => line(k, `M${-q * 0.85} 4V-8M${-q * 0.95} 4L${-q * 0.9} -5M${-q * 0.76} 4L${-q * 0.8} -5`, '#d99a80', 1) });
      });
    }
  },
  trench(c, W, H, hz, G, u, r) {
    const gh = H - hz;
    for (let i = 0; i < 34; i++) { const v = r(); const y = hz + gh * (0.05 + v * 0.93); const x = r() * W; const w = (30 + r() * 70) * (0.5 + v); line(c, `M${x - w} ${y}Q${x - w * 0.4} ${y - 5} ${x} ${y}T${x + w} ${y - 1}`, i % 2 ? 'rgba(150,222,240,.2)' : 'rgba(16,24,62,.26)', 1.6); }
    // Light pooling on the seabed
    c.save(); c.translate(W / 2, hz + gh * 0.5); c.scale(1, 0.4); glow(c, 0, 0, W * 0.42, '#6fd8f0', 0.24); c.restore();
  },
  cavern(c, W, H, hz, G, u, r) {
    slabs(c, W, H, hz, r, { rows: 6, jitter: 0.42, tones: ['#2b3539', '#8ea09e', '#5d6c70'], a: 0.17, seam: 'rgba(18,24,28,.5)', lit: 'rgba(255,222,160,.16)' });
    c.save(); c.translate(W / 2, hz); c.scale(1, 0.34); glow(c, 0, 0, W * 0.34, '#ffb457', 0.4); c.restore();
  },
  steppe(c, W, H, hz, G, u, r) {
    slabs(c, W, H, hz, r, { rows: 9, jitter: 0.85, tones: ['#8d4428', '#f0b870', '#b8683c'], a: 0.15, seam: 'rgba(84,34,24,.5)', seamW: 1.5, lit: 'rgba(255,226,160,.22)', hot: ['#5a2418', '#e8562a', '#ffc864'] });
  },
  caldera(c, W, H, hz, G, u, r) {
    slabs(c, W, H, hz, r, { rows: 8, jitter: 0.7, tones: ['#241a24', '#8a7074', '#4a3a42'], a: 0.18, seam: 'rgba(16,8,18,.6)', seamW: 1.8, lit: 'rgba(255,170,120,.12)', hot: ['#180c14', '#ff4d1c', '#ffd36b'] });
    c.save(); c.translate(W / 2, hz); c.scale(1, 0.2); glow(c, 0, 0, W * 0.5, '#ff6a24', 0.6); c.restore();
  },
  crags(c, W, H, hz, G, u, r) {
    slabs(c, W, H, hz, r, { rows: 6, jitter: 0.3, tones: ['#9a9a9a', '#fff8e4', '#bdb6a6'], a: 0.2, seam: 'rgba(92,92,110,.42)', lit: 'rgba(255,255,250,.42)' });
    // Broken lip of the ledge against the clouds
    let d = `M${-PAD} ${hz + 9 * u}`;
    for (let x = -PAD; x <= W + PAD + 20; x += 22) d += `L${x} ${(hz - 1 - noise(x / 31, 6.2) * 8 * u).toFixed(1)}L${x + 15} ${(hz - 1 - noise(x / 31, 6.2) * 8 * u + 1.5).toFixed(1)}`;
    part(c, `${d}V${hz + 9 * u}Z`, '#d6cfbd', { sh: 2.4, hi: 1.2, ink: 1, inkCol: '#6a6c80', dark: '#a2a2ac' });
  },
  prism(c, W, H, hz, G, u, r) {
    slabs(c, W, H, hz, r, { rows: 6, jitter: 0, tri: true, tones: ['#4038a0', '#a8d8ff', '#e0a8ff', '#6a68c8'], a: 0.15, seam: 'rgba(210,232,255,.3)', seamW: 1 });
    // Obelisks mirrored in the polished stone
    const gh = H - hz;
    [[0.06, 0.6, 22], [0.15, 0.42, 16], [0.25, 0.26, 12], [0.75, 0.28, 12], [0.85, 0.46, 17], [0.94, 0.62, 23]].forEach(([fx, k, w], i) => {
      const g = c.createLinearGradient(0, hz, 0, hz + gh * k);
      const col = ['#d8b8ff', '#9fe2ff', '#ffbcef'][i % 3];
      g.addColorStop(0, rgba(col, 0.42)); g.addColorStop(1, rgba(col, 0));
      c.fillStyle = g;
      c.beginPath(); c.moveTo(W * fx - w * u, hz); c.lineTo(W * fx + w * u, hz); c.lineTo(W * fx + w * u * 0.8, hz + gh * k * 0.8); c.lineTo(W * fx, hz + gh * k); c.lineTo(W * fx - w * u * 0.9, hz + gh * k * 0.76); c.fill();
    });
  },
  sanctum(c, W, H, hz, G, u, r) {
    const gh = H - hz;
    slabs(c, W, H, hz, r, { rows: 6, jitter: 0, tones: ['#1c2044', '#7f8cc0', '#343a66'], a: 0.2, seam: 'rgba(226,182,92,.3)', seamW: 1.2 });
    // Gold-inlaid rings and spokes around the duelling seal
    c.save(); c.translate(W / 2, hz + gh * 0.54); c.scale(1, (gh * 0.46) / (W * 0.47));
    for (const [q, w, col] of [[1, 5, 'rgba(20,18,46,.6)'], [1, 2.6, 'rgba(240,196,98,.7)'], [0.94, 1.2, 'rgba(240,196,98,.5)'], [0.7, 1.6, 'rgba(143,220,255,.34)']]) { c.strokeStyle = col; c.lineWidth = w; c.beginPath(); c.arc(0, 0, W * 0.47 * q, 0, TAU); c.stroke(); }
    for (let i = 0; i < 24; i++) { const a = (i / 24) * TAU; const q = W * 0.47 * 0.97; fill(c, gemD(Math.cos(a) * q, Math.sin(a) * q, 5, 7), i % 2 ? 'rgba(255,226,150,.75)' : 'rgba(150,226,255,.65)'); }
    c.restore();
    part(c, `M${-PAD} ${hz + 6 * u}V${hz - 3 * u}H${W + PAD}V${hz + 6 * u}Z`, '#4a5488', { sh: 1.6, hi: 1, ink: 1 });
    line(c, `M${-PAD} ${hz + 1.5 * u}H${W + PAD}`, GOLD, 1.6);
  },
  convergence(c, W, H, hz, G, u, r) {
    const gh = H - hz;
    slabs(c, W, H, hz, r, { rows: 6, jitter: 0.28, tones: ['#14121f', '#4c4868', '#2a2740'], a: 0.24, seam: 'rgba(8,7,18,.62)', seamW: 1.5, lit: 'rgba(170,150,230,.14)' });
    const { cx, cy, R, nodes } = convergeSeal(W, H, hz);
    c.save();
    c.translate(cx, cy);
    c.scale(1, SEAL_SQUASH);
    // Masonry split outward from the point where the worlds met
    let d = '';
    for (let i = 0; i < 15; i++) {
      let a = (i / 15) * TAU + (r() - 0.5) * 0.2; let q = R * (1.12 + r() * 0.12);
      d += `M${Math.cos(a) * q} ${Math.sin(a) * q}`;
      for (let k = 0; k < 5; k++) {
        q += R * (0.2 + r() * 0.22); a += (r() - 0.5) * 0.13;
        d += `L${Math.cos(a) * q} ${Math.sin(a) * q}`;
        if (k === 2) { const b = a + (r() < 0.5 ? -1 : 1) * 0.12; d += `L${Math.cos(b) * (q + R * 0.26)} ${Math.sin(b) * (q + R * 0.26)}M${Math.cos(a) * q} ${Math.sin(a) * q}`; }
      }
    }
    line(c, d, 'rgba(7,6,16,.7)', 3.4);
    c.save(); c.translate(1.2, 2.4); line(c, d, 'rgba(176,152,238,.2)', 1.2); c.restore();
    // Seal ring, one arc per element, each fading into its neighbours
    c.lineCap = 'butt';
    nodes.forEach(([, , col, a], i) => {
      const next = nodes[(i + 1) % 5][2];
      for (let k = 0; k < 24; k++) {
        const a0 = a + (k / 24) * (TAU / 5);
        c.strokeStyle = rgba(mix(col, next, k / 24), 0.62); c.lineWidth = Math.max(3, R * 0.045);
        c.beginPath(); c.arc(0, 0, R, a0, a0 + TAU / 120 + 0.004); c.stroke();
      }
    });
    for (const q of [1.045, 0.955]) { c.strokeStyle = 'rgba(8,7,18,.8)'; c.lineWidth = 1.6; c.beginPath(); c.arc(0, 0, R * q, 0, TAU); c.stroke(); }
    // Element medallions
    const m = R * 0.15;
    nodes.forEach(([x, y, col], i) => {
      glow(c, x, y, m * 2.6, col, 0.34);
      fill(c, circleD(x, y, m), '#17152a');
      line(c, circleD(x, y, m), rgba(col, 0.85), Math.max(1.4, m * 0.14));
      c.save(); c.translate(x, y); c.scale(m / 10, m / 10);
      const ink = rgba(mix(col, '#ffffff', 0.2), 0.95);
      if (i === 0) fill(c, starD(0, 0, 7.5, 0.3, 4), ink);
      else if (i === 1) fill(c, 'M0 -7C1 -3 5.6 -1 5 3.4C4.6 6 2.4 7 0 7C-2.6 7 -5 5.6 -5 2.8C-5 0.6 -3.4 -0.4 -3 -2.4C-1.6 -1.6 -1.4 -0.6 -1.2 0.2C0.4 -1.8 0.6 -4 0 -7Z', ink);
      else if (i === 2) fill(c, 'M-6.6 5.4L-1.6 -5.6L1.4 -0.4L3 -2.8L6.8 5.4Z', ink);
      else if (i === 3) fill(c, 'M0 -7C2.6 -2.6 5 -0.2 5 2.6A5 4.6 0 0 1 -5 2.6C-5 -0.2 -2.6 -2.6 0 -7Z', ink);
      else line(c, 'M-6.4 -2H2.6A2.3 2.3 0 1 0 0.6 -5.2M-6.4 1.4H5A2.2 2.2 0 1 1 3.2 4.8M-4.6 4.6H-0.4', ink, 1.7);
      c.restore();
    });
    c.restore();
    // Riftlight falling on the near stone
    c.save(); c.translate(W / 2, hz); c.scale(1, 0.24); glow(c, 0, 0, W * 0.34, '#ffcf86', 0.5); c.restore();
    // Sheared lip where the nexus breaks off into the void
    d = `M${-PAD} ${hz + 9 * u}`;
    for (let x = -PAD; x <= W + PAD + 26; x += 26) { const y = hz - 1 - noise(x / 37, 9.4) * 9 * u; d += `L${x} ${y.toFixed(1)}L${x + 18} ${(y + 1.5 * u).toFixed(1)}`; }
    part(c, `${d}V${hz + 9 * u}Z`, '#3b3658', { sh: 2.4, hi: 1, ink: 1, inkCol: '#0c0a1a', dark: '#1e1b30', light: '#8a7cc0' });
  },
};

/** Roof of the cavern, hung in two ranks of stalactites. */
function stalactites(c, W, hz, u) {
  const y = hz * 0.62;
  const r = rng(77);
  for (const [col, k, step, lit] of [['#39423f', 1, 46, '#8a7448'], ['#1a2024', 0.7, 58, '#5c5a48']]) {
    let d = `M${-PAD} ${-PAD}`;
    for (let x = -PAD; x < W + PAD + step; x += step * u) {
      // Leave the middle of the vault open so the glow reads
      const h = y * k * (0.2 + 0.72 * r() * (0.36 + 0.64 * flank(x, W, 0.1)));
      d += `L${x} ${y * 0.1}C${x + step * u * 0.3} ${y * 0.14} ${x + step * u * 0.36} ${h * 0.6} ${x + step * u * 0.44} ${h}C${x + step * u * 0.54} ${h * 0.6} ${x + step * u * 0.66} ${y * 0.14} ${x + step * u} ${y * 0.1}`;
    }
    part(c, `${d}V${-PAD}Z`, col, { sh: 4, hi: 1, light: lit, ink: 1.2, inkCol: '#101418' });
  }
}

/** One twinkle of a light source set into the scenery. */
const throb = (time, i, lo = 0.6) => lo + (1 - lo) * (0.5 + 0.5 * Math.sin(time * 1.6 + i * 2.3));

/** Per-stage motion painted over the cached backdrop, always behind the units. */
const LIVE = {
  shoals(ctx, W, H, hz, u, time) {
    const rz = bandTop(ARENA.shoals, hz);
    ripple(ctx, 'tide', W, rz, hz - rz, time * 7, 0.5);
    glow(ctx, W * 0.15, rz - 88 * u, 40 * u, '#fff0a0', 0.4 + 0.4 * throb(time, 0, 0));
    // A sloop beating across the bay
    const x = ((W * 0.6 + time * 5) % (W + 120)) - 60;
    ctx.save();
    ctx.translate(x, rz + (hz - rz) * 0.3 + Math.sin(time * 1.3) * 1.2); ctx.scale(u, u); ctx.rotate(Math.sin(time * 1.1) * 0.04);
    put(ctx, sprite('sloop', [30, 52, 30, 10], 2, (c) => {
      line(c, 'M0 0V-46', '#6b4a3a', 2);
      part(c, 'M2 -44C18 -34 24 -18 22 -5L2 -4Z', '#fffaf0', { sh: 2.4, dark: '#b4cfe0' });
      part(c, 'M-2 -38C-12 -26 -18 -14 -19 -5L-2 -4Z', '#ff9a7a', { sh: 2 });
      part(c, 'M-24 -2H25L18 7H-17Z', '#8a5a40', { sh: 2 });
    }, null), 0, 0);
    ctx.restore();
    // Foam running up the sand and sliding back
    const gh = H - hz; const run = Math.sin(time * 0.8) * gh * 0.018;
    ctx.beginPath();
    for (let px = -PAD; px <= W + PAD; px += 14) ctx.lineTo(px, hz + gh * 0.05 + run + (noise(px / 52, 33) - 0.5) * gh * 0.05);
    ctx.strokeStyle = 'rgba(255,255,255,.7)'; ctx.lineWidth = 2.4; ctx.stroke();
  },
  trench(ctx, W, H, hz, u, time) {
    // Slow shafts of surface light
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 6; i++) {
      const x = W * (0.12 + i * 0.155) + Math.sin(time * 0.3 + i) * 16; const w = (24 + (i % 3) * 16) * u; const L = hz * (0.95 + (i % 2) * 0.35);
      const g = ctx.createLinearGradient(0, 0, 0, L);
      g.addColorStop(0, `rgba(150,240,255,${0.2 * throb(time * 0.5, i, 0.4)})`); g.addColorStop(1, 'rgba(120,220,255,0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.moveTo(x - w * 0.5, -PAD); ctx.lineTo(x + w * 0.5, -PAD); ctx.lineTo(x + w * 1.3 - W * 0.05, L); ctx.lineTo(x - w * 1.3 - W * 0.05, L); ctx.fill();
    }
    ctx.restore();
    // Lantern jellies hanging in the water column
    for (let i = 0; i < 4; i++) {
      const x = ((W * (0.14 + i * 0.27) + time * (3 + i)) % (W + 80)) - 40; const y = hz * (0.34 + (i % 3) * 0.13) + Math.sin(time * 0.7 + i * 2) * 8; const k = u * (0.55 + (i % 2) * 0.3);
      const col = i % 2 ? '#ff9de4' : '#8ffcf0';
      glow(ctx, x, y, 34 * k, col, 0.4 * throb(time, i));
      ctx.save(); ctx.translate(x, y); ctx.scale(k, k * (1 + Math.sin(time * 2 + i) * 0.07));
      put(ctx, sprite(`jelly${i % 2}`, [16, 16, 16, 34], 2, (c) => {
        line(c, 'M-8 2C-12 12 -4 18 -9 29M-3 3C-6 14 1 18 -2 31M3 3C0 14 7 18 3 31M8 2C6 12 13 18 9 28', rgba(col, 0.75), 1.4);
        part(c, 'M-13 3C-14 -16 14 -16 13 3Q9 0 6.5 3Q3 0 0 3Q-3 0 -6.5 3Q-9 0 -13 3Z', mix(col, '#2a4a90', 0.35), { sh: 2.6, hi: 1, light: '#ffffff', ink: 0.9, inkCol: '#1a2a5c' });
      }, null), 0, 0);
      ctx.restore();
    }
  },
  cavern(ctx, W, H, hz, u, time) {
    [[0.05, 0.62], [0.06, 0.34], [0.24, 0.52], [0.77, 0.56], [0.95, 0.36], [0.96, 0.66]].forEach(([fx, fy], i) => glow(ctx, W * fx, hz * fy, 52 * u, '#ffb040', 0.4 * throb(time, i, 0.45)));
    glow(ctx, W * 0.5, hz * 0.9, 150 * u, '#ffc060', 0.18 * throb(time, 1));
  },
  steppe(ctx, W, H, hz, u, time) {
    glow(ctx, W * 0.68, hz - 92 * u, 52 * u, '#ff9a3a', 0.6 * throb(time, 0, 0.5));
    for (let i = 0; i < 4; i++) {
      const p = (time * 0.05 + i / 4) % 1;
      ctx.fillStyle = `rgba(150,84,96,${0.34 * Math.sin(p * Math.PI)})`;
      ctx.beginPath(); ctx.ellipse(W * 0.68 + p * 90 * u, hz - (96 + p * 62) * u, (10 + p * 24) * u, (7 + p * 13) * u, 0, 0, TAU); ctx.fill();
    }
  },
  caldera(ctx, W, H, hz, u, time) {
    const rz = bandTop(ARENA.caldera, hz);
    ripple(ctx, 'lava', W, rz, hz - rz, time * 9, 0.8);
    for (let i = 0; i < 5; i++) glow(ctx, W * (0.08 + i * 0.21), hz - 4, 130 * u, '#ff5a1e', 0.3 * throb(time, i, 0.5));
    for (const [fx, h] of [[0.2, 74], [0.82, 88]]) glow(ctx, W * fx, rz - 4, h * 0.8 * u, '#ffb04a', 0.5 * throb(time * 1.6, fx * 9, 0.6));
  },
  crags(ctx, W, H, hz, u, time) {
    const rz = bandTop(ARENA.crags, hz);
    // Cloud tops rolling past below the ledge
    ctx.save();
    ctx.beginPath(); ctx.rect(-PAD, 0, W + PAD * 2, hz - 20 * u); ctx.clip();
    for (let i = 0; i < 7; i++) {
      const span = W + 300; const k = (0.9 + (i % 3) * 0.4) * u;
      ctx.globalAlpha = 0.86;
      ctx.save(); ctx.translate((((i * 0.31) % 1) * span + time * (7 + (i % 3) * 4)) % span - 150, rz + (hz - rz) * (0.1 + (i % 3) * 0.24)); ctx.scale(k, k * 0.62);
      put(ctx, cloudSprite(i % 3, ['#ffffff', '#b7cce6']), 0, 0);
      ctx.restore();
    }
    ctx.restore();
    // Banners snapping from the needles
    for (const [fx, h, s, col] of [[0.07, 134, 1, '#d8574c'], [0.19, 88, 1, '#3f7fc0'], [0.79, 76, -1, '#e0a83e'], [0.92, 140, -1, '#d8574c']]) {
      ctx.save(); ctx.translate(W * fx, rz + (16 - h) * u); ctx.scale(u * s, u);
      line(ctx, 'M0 6V-34', INK, 3.4); line(ctx, 'M0 6V-34', '#a07a54', 1.8);
      const w = (x) => Math.sin(time * 5 - x * 0.16 + fx * 20) * x * 0.12;
      const e = [0, 14, 28, 42]; const top = e.map((x) => `${x} ${(-33 + x * 0.1 + w(x)).toFixed(1)}`); const bot = e.map((x) => `${x} ${(-18 - x * 0.12 + w(x)).toFixed(1)}`).reverse();
      const d = `M${top.join('L')}L34 ${(-24 + w(34)).toFixed(1)}L${bot.join('L')}Z`;
      fill(ctx, d, col); line(ctx, d, 'rgba(60,34,60,.75)', 1.2);
      ctx.restore();
    }
  },
  prism(ctx, W, H, hz, u, time) {
    const x = W * 0.5; const y = hz * 0.3;
    // The splitting gem, turning slowly over the canyon
    const q = 15 * u; const t = Math.abs(Math.cos(time * 0.5)) * 0.5 + 0.5;
    glow(ctx, x, y, q * 5, '#ffffff', 0.34 + 0.16 * throb(time, 0, 0));
    fill(ctx, gemD(x, y, q * 0.86 + 1.4, q * 1.5 + 1.8), INK);
    fill(ctx, gemD(x, y, q * 0.86, q * 1.5), '#c8b4ff');
    fill(ctx, `M${x} ${y - q * 1.5}L${x - q * 0.86} ${y}L${x + q * (t - 0.7)} ${y}Z`, '#ffffff');
    fill(ctx, `M${x} ${y + q * 1.5}L${x + q * 0.86} ${y}L${x + q * (t - 0.7)} ${y}Z`, '#8a5ae0');
    ['#ff8bea', '#ffe07a', '#7be3ff', '#9dffc4'].forEach((col, i) => glow(ctx, W * [0.06, 0.25, 0.75, 0.94][i], hz * [0.4, 0.74, 0.72, 0.38][i], 58 * u, col, 0.36 * throb(time, i, 0.3)));
  },
  sanctum(ctx, W, H, hz, u, time) {
    // Golden and cyan rings of the old order wheel over the void
    const x = W * 0.5; const y = hz * 0.6; const R = Math.min(hz * 0.4, W * 0.17);
    glow(ctx, x, y, R * 1.9, '#8fb8ff', 0.36);
    for (const [k, sq, rot, col, w] of [[1, 0.34, 0.24, '#f0b941', 5], [0.86, 0.42, -0.42, '#5fd8ff', 3.6], [0.58, 0.9, 0.1, '#ffe9a3', 2.6]]) {
      ctx.save(); ctx.translate(x, y); ctx.rotate(rot + Math.sin(time * 0.2 + k * 5) * 0.12); ctx.scale(1, sq);
      for (const [c2, w2] of [[INK, w + 2.4], [col, w]]) { ctx.strokeStyle = c2; ctx.lineWidth = w2 * u; ctx.beginPath(); ctx.arc(0, 0, R * k, 0, TAU); ctx.stroke(); }
      for (let i = 0; i < 6; i++) { const a = time * 0.24 * (sq > 0.4 ? -1 : 1) + (i / 6) * TAU; fill(ctx, gemD(Math.cos(a) * R * k, Math.sin(a) * R * k, 4 * u, 6.4 * u), i % 2 ? '#ffffff' : col); }
      ctx.restore();
    }
    fill(ctx, starD(x, y, R * 0.3 * (0.9 + 0.1 * Math.sin(time * 2)), 0.26, 4), '#ffffff');
    glow(ctx, x, y, R * 0.6, '#ffe9a3', 0.7);
    // Rune monoliths adrift on either side
    [[0.25, 0.76, 0.72, 0], [0.35, 0.62, 0.5, 1], [0.65, 0.66, 0.5, 2], [0.75, 0.56, 0.8, 3]].forEach(([fx, fy, k, i]) => {
      ctx.save(); ctx.translate(W * fx, hz * fy + Math.sin(time * 0.8 + i * 1.9) * 5 * u); ctx.scale(k * u, k * u); ctx.rotate(Math.sin(time * 0.4 + i) * 0.05);
      glow(ctx, 0, -6, 48, i % 2 ? '#ffd76a' : '#6fd8ff', 0.34 * throb(time, i));
      const col = i % 2 ? '#ffe08a' : '#8feaff';
      put(ctx, sprite(`monolith${i % 2}`, [20, 46, 20, 40], 2, (c) => {
        part(c, 'M-14 -26L-4 -40L12 -32L15 14L4 34L-12 18Z', '#5a659c', { sh: 5, hi: 1.4 });
        const d = 'M0 -26V-14M-5 -20H6M-6 -6L1 -11L7 -5L0 1ZM0 6V18M-5 11L0 6L6 11';
        line(c, d, rgba(col, 0.4), 4); line(c, d, col, 1.8);
      }, null), 0, 0);
      ctx.restore();
    });
  },
  convergence(ctx, W, H, hz, u, time) {
    // The rift breathes
    const beat = throb(time * 0.7, 0, 0);
    for (let i = 0; i < 4; i++) { const [x, y] = riftSpine(W, hz, 0.12 + i * 0.2); glow(ctx, x, y, Math.min(hz * 0.34, W * 0.16), CONVERGE_COLS[(i * 2) % 5], 0.12 + 0.16 * throb(time * 0.8, i, 0)); }
    fill(ctx, riftD(W, hz, 0.26 + beat * 0.16), `rgba(255,255,255,${(0.3 + beat * 0.4).toFixed(2)})`);
    // Slivers of every element falling back into it
    for (let i = 0; i < 12; i++) {
      const p = (time * 0.055 * (0.8 + (i % 3) * 0.2) + i / 12) % 1; const s = i % 2 ? 1 : -1;
      const [sx, sy] = riftSpine(W, hz, 0.14 + ((i * 7) % 12) / 12 * 0.6);
      const f = Math.pow(1 - p, 1.4) * Math.min(W * 0.36, hz * 1.3);
      const x = sx + s * f; const y = sy + Math.sin(p * 5 + i) * hz * 0.07; const q = (1.6 + (i % 3)) * u; const col = CONVERGE_COLS[i % 5];
      const a = Math.sin(p * Math.PI);
      glow(ctx, x, y, q * 4, col, 0.4 * a);
      fill(ctx, gemD(x, y, q * 0.6, q * 1.4), rgba(mix(col, '#ffffff', 0.45), a * 0.85));
    }
    // Fractured monoliths adrift over the void, massed at the wings
    [[0.055, 0.74, 1.12, 0], [0.155, 0.6, 0.72, 1], [0.25, 0.8, 0.42, 0], [0.75, 0.78, 0.44, 1], [0.85, 0.58, 0.74, 0], [0.95, 0.75, 1.16, 1]].forEach(([fx, fy, k, v], i) => {
      const col = CONVERGE_COLS[(i + 1) % 5];
      ctx.save();
      ctx.translate(W * fx, hz * fy + Math.sin(time * 0.55 + i * 1.7) * 5 * u); ctx.scale(k * u, k * u); ctx.rotate((i < 3 ? -0.07 : 0.07) + Math.sin(time * 0.32 + i * 2) * 0.03);
      glow(ctx, 0, -10, 62, col, 0.2 * throb(time * 0.7, i, 0.5));
      put(ctx, sprite(`converge${v}${i}`, [30, 92, 30, 48], 2, (c) => {
        const o = { sh: 6, hi: 1.3, ink: 1, inkCol: '#0a0818', light: mix(col, '#6a58a8', 0.45) };
        if (v) {
          // Crystal: one tall shard and its snapped foot
          part(c, 'M-1 -86L14 -56L11 -8L-3 -2L-13 -12L-12 -50Z', '#3a2c74', { ...o, sh: 0, inside: (z) => { fill(z, 'M-1 -88L14 -56L11 0H2L3 -50Z', '#241a50'); fill(z, 'M-1 -88L-14 -50L3 -50Z', mix(col, '#4a3890', 0.62)); line(z, 'M3 -50L2 0M-12 -50H3L14 -56', rgba(col, 0.42), 1); } });
          part(c, 'M-11 -2L-2 6L10 0L8 20L0 40L-8 20Z', '#30245f', { ...o, sh: 4 });
          part(c, 'M15 -14L21 -20L23 -8L18 0Z', '#30245f', { ...o, sh: 2 });
        } else {
          // Obsidian: a sheared slab in three drifting pieces
          part(c, 'M-15 -58L-5 -84L12 -70L18 -30L4 -22L-14 -30Z', '#27203f', { ...o, inside: (z) => line(z, 'M-5 -84L-2 -24M-14 -44L-3 -52L16 -44', 'rgba(150,130,210,.24)', 1.1) });
          part(c, 'M-15 -24L4 -16L18 -24L16 4L-1 10L-13 0Z', '#231c39', { ...o });
          part(c, 'M-11 6L0 16L13 10L8 26L1 42L-7 24Z', '#1f1933', { ...o, sh: 4 });
          part(c, 'M-22 -36L-18 -42L-17 -28L-21 -24Z', '#231c39', { ...o, sh: 2 });
          line(c, 'M-13 -27L4 -19L16 -27M-11 3L-1 13L13 7', rgba(col, 0.3), 4); line(c, 'M-13 -27L4 -19L16 -27M-11 3L-1 13L13 7', rgba(mix(col, '#ffffff', 0.25), 0.8), 1.1);
        }
      }, null), 0, 0);
      ctx.restore();
    });
    // The seal answers, one element after another
    const { cx, cy, R, nodes } = convergeSeal(W, H, hz);
    ctx.save(); ctx.translate(cx, cy); ctx.scale(1, SEAL_SQUASH);
    nodes.forEach(([x, y, col], i) => glow(ctx, x, y, R * 0.4, col, 0.26 * Math.pow(Math.max(0, Math.sin(time * 0.9 - i * (TAU / 5))), 2)));
    ctx.restore();
  },
};

/** Scroll a filament tile across a band, squashed to lie flat. */
function ripple(ctx, tile, W, y, h, shift, alpha) {
  ctx.save();
  ctx.beginPath(); ctx.rect(-PAD, y + 1, W + PAD * 2, h - 1); ctx.clip();
  const p = surfacePattern(ctx, tile);
  p.setTransform(new DOMMatrix([0.8, 0, 0, 0.2, shift, y]));
  ctx.globalAlpha = alpha;
  ctx.fillStyle = p;
  ctx.fillRect(-PAD, y, W + PAD * 2, h);
  ctx.restore();
}

function paint(cv, id, W, H, hz, s, ppu) {
  const c = cv.getContext('2d');
  const A = ARENA[id];
  const G = A.ground || GROUND[id];
  const u = sceneScale(A, W, hz);
  c.setTransform(ppu, 0, 0, ppu, PAD * ppu, PAD * ppu);
  c.lineJoin = 'round';
  c.lineCap = 'round';
  const r = rng(id.length * 911 + 7);

  // Sky
  const sky = c.createLinearGradient(0, 0, 0, hz);
  A.sky.forEach((k, i) => sky.addColorStop([0, 0.42, 0.76, 1][i], k));
  c.fillStyle = sky;
  c.fillRect(-PAD, -PAD, W + PAD * 2, hz + PAD * 2);
  if (A.stars) {
    for (let i = 0; i < 110 * A.stars; i++) {
      const y = r() * hz * 0.72;
      c.fillStyle = `rgba(255,244,235,${(0.25 + r() * 0.7) * (1 - y / hz)})`;
      c.beginPath(); c.arc(r() * W, y, 0.4 + r() * 0.9, 0, TAU); c.fill();
    }
  }
  if (id === 'ruins') {
    for (let i = 0; i < 26; i++) glow(c, W * (0.05 + i * 0.037), hz * (0.62 - i * 0.02 + (r() - 0.5) * 0.28), hz * (0.16 + r() * 0.26), ['#b04fd8', '#5f6bff', '#ff7ac8'][i % 3], 0.2);
    const mx = W * 0.83; const my = hz * 0.34; const mr = hz * 0.14;
    glow(c, mx, my, mr * 3.4, '#e6c8ff', 0.5);
    part(c, circleD(mx, my, mr), '#f1e2ff', { sh: mr * 0.36, hi: 0, ink: 0, dark: '#a98be0', inside: (k) => { for (const [x, y, q] of [[-0.3, -0.2, 0.2], [0.2, 0.3, 0.14], [0.3, -0.3, 0.1]]) fill(k, circleD(mx + x * mr, my + y * mr, q * mr), 'rgba(160,130,215,.42)'); } });
  }
  if (A.sun) {
    const [fx, fy, fr, col] = A.sun;
    const x = W * fx; const y = hz * fy; const q = Math.min(W, H) * fr;
    glow(c, x, y, q * 5.5, col, 0.6);
    // Broad painterly shafts
    c.save();
    c.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 9; i++) {
      const a = 0.2 + i * 0.34 + r() * 0.1;
      const L = hz * 1.9;
      const g = c.createRadialGradient(x, y, q, x, y, L);
      g.addColorStop(0, rgba(col, 0.1)); g.addColorStop(1, rgba(col, 0));
      c.fillStyle = g;
      c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.cos(a) * L, y + Math.sin(a) * L); c.lineTo(x + Math.cos(a + 0.12) * L, y + Math.sin(a + 0.12) * L); c.fill();
    }
    c.restore();
    fill(c, circleD(x, y, q * 0.72), col);
  }

  // Skyline, back to front, each veiled a little more by haze
  const rz = bandTop(A, hz);
  SKY_ART[id]?.(c, W, hz, H, u, r);
  if (!A.ridges.length) landmark(c, id, W, rz, H, u);
  A.ridges.forEach((rd, i) => {
    ridge(c, W, rz, A.ground ? Math.min(H, hz * 2.4) : H, rd, 11 + i * 13 + id.length, A.haze);
    if (i === 1) landmark(c, id, W, rz, H, u);
    const g = c.createLinearGradient(0, hz - H * 0.16, 0, hz + 8);
    g.addColorStop(0, rgba(A.haze, 0));
    g.addColorStop(1, rgba(A.haze, 0.34 - i * 0.07));
    c.fillStyle = g;
    c.fillRect(-PAD, hz - H * 0.16, W + PAD * 2, H * 0.16 + 12);
  });

  if (A.band) paintBand(c, A.band[0], W, rz, hz, u, r);

  // Ground: painted bands that open up toward the viewer
  const gh = H - hz;
  const gg = c.createLinearGradient(0, hz, 0, H);
  gg.addColorStop(0, mix(G.l, A.haze, 0.35));
  gg.addColorStop(0.16, G.l);
  gg.addColorStop(0.55, G.m);
  gg.addColorStop(1, G.d);
  c.fillStyle = gg;
  c.fillRect(-PAD, hz, W + PAD * 2, gh + PAD);
  for (let i = 0; i < 190; i++) {
    const v = Math.pow(r(), 1.3);
    const y = hz + 4 + v * gh;
    const w = (30 + r() * 90) * (0.5 + v * 1.4);
    c.fillStyle = rgba([G.h, G.d, G.l, G.edge][i % 4], 0.17);
    c.beginPath(); c.ellipse(r() * W, y, w, w * (0.07 + v * 0.09), 0, 0, TAU); c.fill();
  }
  if (A.channel) {
    // A channel of water / lava lies along the far edge
    const y0 = hz + 1; const y1 = hz + gh * 0.075;
    c.fillStyle = A.channel === 'water' ? '#4ba6d4' : '#d8401c';
    c.beginPath(); c.moveTo(-PAD, y0);
    c.lineTo(W + PAD, y0);
    for (let x = W + PAD; x >= -PAD; x -= 10) c.lineTo(x, y1 + (noise(x / 60, 5) - 0.5) * 9);
    c.fill();
    c.strokeStyle = A.channel === 'water' ? '#e8fbff' : '#2a141e'; c.lineWidth = 3; c.stroke();
  }

  // The dueling ground: a worn, stone-edged clearing
  const cx = W / 2; const cy = hz + gh * 0.54;
  FLOOR_ART[id]?.(c, W, H, hz, G, u, r);
  for (const [k, a] of [[1.08, 0.16], [1, 0.2], [0.86, 0.2], [0.68, 0.16]]) {
    c.fillStyle = rgba(A.soil, a);
    c.beginPath();
    for (let i = 0; i <= 60; i++) {
      const t = (i / 60) * TAU; const w = k * (0.95 + noise(i % 60 / 3, 21 + k * 9) * 0.12);
      c.lineTo(cx + Math.cos(t) * W * 0.47 * w, cy + Math.sin(t) * gh * 0.46 * w);
    }
    c.fill();
  }

  // Tactical grid scored into the ground
  c.save();
  c.beginPath(); c.ellipse(cx, cy, W * 0.49, gh * 0.5, 0, 0, TAU); c.clip();
  for (const [col, off] of [[rgba(G.edge, 0.2), 1], [rgba(A.grid, 0.13), 0]]) {
    c.strokeStyle = col; c.lineWidth = 1.1;
    for (let i = 1; i <= 7; i++) { const y = hz + Math.pow(i / 7, 1.5) * gh + off; c.beginPath(); c.moveTo(0, y); c.lineTo(W, y); c.stroke(); }
    for (let i = -7; i <= 7; i++) { c.beginPath(); c.moveTo(cx + i * W * 0.062 + off, hz); c.lineTo(cx + i * W * 0.125 + off, H); c.stroke(); }
  }
  c.restore();

  // Ancient duelling seal worn into the middle of the field
  const mr = Math.min(W * 0.15, gh * 0.42);
  c.save();
  c.translate(cx, cy);
  c.scale(1, 0.44);
  for (const [col, off] of [[rgba(G.edge, 0.42), 2.4], [rgba(A.grid, 0.34), 0]]) {
    c.strokeStyle = col;
    c.save();
    c.translate(0, off);
    for (const [q, w] of [[1, 3.4], [0.9, 1.4], [0.56, 2.2]]) { c.lineWidth = w; c.beginPath(); c.arc(0, 0, mr * q, 0, TAU); c.stroke(); }
    c.lineWidth = 1.8;
    c.stroke(new Path2D(starD(0, 0, mr * 0.9, 0.42, 5)));
    c.stroke(new Path2D(starD(0, 0, mr * 0.56, 0.5, 5, Math.PI / 5)));
    for (let i = 0; i < 30; i++) {
      const a = (i / 30) * TAU;
      c.beginPath(); c.moveTo(Math.cos(a) * mr * 0.92, Math.sin(a) * mr * 0.92); c.lineTo(Math.cos(a) * mr * 0.98, Math.sin(a) * mr * 0.98); c.stroke();
    }
    c.restore();
  }
  c.restore();

  // Ground cover shared with the overworld, scaled by depth (sparse so fighters stay crisp)
  const set = stampSet(id, 2);
  const items = [];
  const count = Math.round(Math.min(180, W * gh / 2400) * (A.litter ?? 1));
  for (let i = 0; i < count; i++) {
    const v = 0.03 + Math.pow(r(), 1.15) * 0.95;
    const x = r() * W;
    const e = Math.hypot((x - cx) / (W * 0.47), (hz + v * gh - cy) / (gh * 0.46));
    if (e < 0.92 && r() < 0.65) continue;
    items.push([x, hz + v * gh, (0.5 + v * 0.72) * Math.max(0.72, s), r(), r()]);
  }
  items.sort((a, b) => a[1] - b[1]);
  for (const [x, y, k, p, q] of items) {
    const t = p * set.total;
    const st = set.find((z) => t <= z.upto) || set[0];
    c.drawImage(st.imgs[(q * st.imgs.length) | 0], x - 24 * k, y - 27 * k, 48 * k, 40 * k);
  }

  // Scenery ringing the clearing (clean open horizon, framing accents only)
  const deco = (kind, x, y, k, v = 0) => {
    const d = DECOR[kind];
    const sp = sprite(`${kind}${v}`, d.box, 2, (z) => d.draw(z, rng(v * 7 + 3), v), { rimA: 0.5 });
    shadow(c, x, y + 1, d.sh[0] * k, d.sh[1] * k, 0.26);
    c.save(); c.translate(x, y); c.scale(k, k); put(c, sp, 0, 0); c.restore();
  };
  const tree = (x, y, k, kind, seed = 7) => {
    const sp = treeSprites({ x: seed, y: Math.round(x), r: 26, kind }, 2, id);
    shadow(c, x, y, 36 * k, 9 * k, 0.26);
    c.save(); c.translate(x, y - 18 * k); c.scale(k, k); put(c, sp.trunk, 0, 0); put(c, sp.canopy, 1, -26 * 1.42); c.restore();
  };
  const far = A.far;
  const trees = A.trees || [];
  const n = Math.max(5, Math.round(W / 145));
  for (let i = 0; i < n; i++) {
    const x = (i + 0.22 + r() * 0.56) / n * W;
    const v = r() < 0.5 ? 0 : 1;
    const e = Math.abs((2 * x) / W - 1);
    if (A.ground) {
      // Regional stages cluster sparse framing accents at the wings so the central vista stays wide open
      if (e > 0.52) {
        if (trees.length && e > 0.68 && i % 2 === 0) {
          tree(x, hz + gh * (A.band?.[0] === 'sea' ? 0.11 : 0.03) + r() * 4, (0.54 + e * 0.14) * u, trees[i % trees.length], i * 17 + 7);
        } else {
          const fk = far[i % far.length];
          deco(fk, x, hz + gh * (A.band?.[0] === 'sea' ? 0.13 : 0.02) + r() * 5, (0.48 + e * 0.32 + r() * 0.12) * u, v);
        }
      }
    } else if (trees.length && (i % 3 === 0 || e > 0.72)) {
      const tk = trees[i % trees.length];
      tree(x, hz + (A.channel ? gh * 0.08 : 6 * u) + r() * 4, (0.52 + (e > 0.65 ? 0.12 : 0) + r() * 0.08) * u, tk, i * 23 + 11);
      if (r() < 0.35) {
        const fk = far[i % far.length];
        deco(fk, x + (r() < 0.5 ? -20 : 20) * u, hz + (A.channel ? gh * 0.1 : 8 * u) + r() * 4, (0.48 + r() * 0.16) * u, fk === 'bush' && id !== 'meadow' ? 2 : v);
      }
    } else if (r() < 0.68) {
      const fk = far[i % far.length];
      deco(fk, x, hz + (A.channel ? gh * 0.09 : 4) + r() * 6, (0.54 + r() * 0.2) * u, fk === 'bush' && id !== 'meadow' ? 2 : v);
    }
  }

  // Foreground frame, kept to the very corners and dimmed
  const f = makeCanvas(cv.width, cv.height);
  const fc = f.getContext('2d');
  fc.setTransform(c.getTransform());
  const near = A.near;
  const nd = DECOR[near[0]];
  const ns = sprite(`${near[0]}${near[1]}`, nd.box, 2, (z) => nd.draw(z, rng(near[1] * 7 + 3), near[1]), { rimA: 0.5 });
  for (const [x, y, k] of [[-6, H + 20, 2.5], [44, H + 28, 1.9], [W + 6, H + 20, 2.5], [W - 46, H + 28, 1.9]]) {
    fc.save(); fc.translate(x, y); fc.scale(k * Math.max(0.6, s), k * Math.max(0.6, s)); put(fc, ns, 0, 0); fc.restore();
  }
  fc.setTransform(1, 0, 0, 1, 0, 0);
  fc.globalCompositeOperation = 'source-atop';
  fc.fillStyle = rgba(mix(G.edge, '#120a24', 0.6), 0.72);
  fc.fillRect(0, 0, f.width, f.height);
  c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.drawImage(f, 0, 0); c.restore();

  // Grade: focus on the middle, darker top for the timeline, dusk at the edges
  const R = Math.hypot(W, H) / 2;
  const vg = c.createRadialGradient(cx, H * 0.56, R * 0.6, cx, H * 0.56, R * 1.08);
  vg.addColorStop(0, 'rgba(24,10,48,0)');
  vg.addColorStop(1, 'rgba(24,10,48,.4)');
  c.fillStyle = vg;
  c.fillRect(-PAD, -PAD, W + PAD * 2, H + PAD * 2);
  const tg = c.createLinearGradient(0, 0, 0, 60);
  tg.addColorStop(0, 'rgba(20,10,40,.22)'); tg.addColorStop(1, 'rgba(20,10,40,0)');
  c.fillStyle = tg;
  c.fillRect(-PAD, -PAD, W + PAD * 2, 70 + PAD);
}

const PAD = 14; // overscan so screen shake never shows an edge
let stage = null;

function cloudSprite(i, [hi, lo]) {
  return sprite(`cloud${i}${hi}${lo}`, [70, 34, 70, 14], 1.5, (c) => {
    const r = rng(i * 53 + 9);
    const puffs = Array.from({ length: 11 }, (_, k) => {
      const x = -50 + k * 10; const q = (9 + r() * 12) * (1 - Math.abs(x) / 88);
      return circleD(x, -q * 0.7, q, q * 0.86);
    }).join('');
    const body = `${puffs}M-60 0C-40 8 44 8 62 0C44 -6 -40 -6 -60 0Z`;
    fill(c, body, lo);
    c.save(); c.clip(new Path2D(body)); c.translate(-2.5, -5); fill(c, body, hi); c.restore();
  }, null);
}

export function drawArena(ctx, biome, W, H, hz, s, time) {
  const id = ARENA[biome] ? biome : 'meadow';
  const ppu = Math.min(2, Math.max(1, pixelScale(ctx)));
  const key = `${id}|${W}|${H}|${Math.round(hz)}|${ppu}`;
  if (stage?.key !== key) {
    const cv = makeCanvas((W + PAD * 2) * ppu, (H + PAD * 2) * ppu);
    paint(cv, id, W, H, hz, s, ppu);
    stage = { key, cv };
  }
  ctx.drawImage(stage.cv, -PAD, -PAD, W + PAD * 2, H + PAD * 2);

  const A = ARENA[id];
  const u = sceneScale(A, W, hz);
  // Clouds drift across the upper sky
  if (A.cloud) {
    ctx.save();
    ctx.beginPath(); ctx.rect(-PAD, -PAD, W + PAD * 2, hz * 0.62 + PAD); ctx.clip();
    for (let i = 0; i < 5; i++) {
      const k = (0.7 + (i % 3) * 0.35) * u;
      const span = W + 260;
      const x = (((i * 0.23 + 0.06) * span + time * (4 + i * 1.3)) % span) - 130;
      ctx.globalAlpha = (A.cloudA || 0.8) - (i % 3) * 0.14;
      ctx.save(); ctx.translate(x, hz * (0.16 + ((i * 37) % 50) / 130)); ctx.scale(k, k * 0.82);
      put(ctx, cloudSprite(i % 3, A.cloud), 0, 0);
      ctx.restore();
    }
    ctx.restore();
  }

  if (A.stars) {
    for (let i = 0; i < 12; i++) {
      const tw = Math.max(0, Math.sin(time * 1.7 + i * 2.1));
      ctx.fillStyle = `rgba(255,246,236,${tw * 0.9})`;
      ctx.fill(new Path2D(starD(((i * 197 + 41) % 997) / 997 * W, ((i * 131 + 19) % 503) / 503 * hz * 0.5, 1 + tw * 3.4, 0.18)));
    }
  }
  if (id === 'meadow') windmill(ctx, W * 0.87, hz - H * 0.03, u, time);
  LIVE[id]?.(ctx, W, H, hz, u, time);
  if (A.channel) {
    const h = (H - hz) * 0.06;
    ctx.save();
    ctx.beginPath(); ctx.rect(-PAD, hz + 1, W + PAD * 2, h); ctx.clip();
    const p = surfacePattern(ctx, A.channel);
    p.setTransform(new DOMMatrix([0.9, 0, 0, 0.24, time * 12, hz]));
    ctx.globalAlpha = 0.75;
    ctx.fillStyle = p;
    ctx.fillRect(-PAD, hz, W + PAD * 2, h + 2);
    ctx.restore();
    if (id === 'ember') {
      const b = 0.8 + Math.sin(time * 1.7) * 0.2;
      for (let i = 0; i < 4; i++) glow(ctx, W * (0.1 + i * 0.27), hz + 6, 120 * u, '#ff5a1e', 0.26 * b);
      glow(ctx, W * 0.68, hz - 124 * u, 60 * u, '#ffb04a', 0.6 * b);
    }
  }
  if (id === 'ruins') {
    const y = hz - H * 0.13;
    glow(ctx, W * 0.5, y, 92 * u, '#f3a0ff', 0.32 + Math.sin(time * 1.4) * 0.1);
    for (let i = 0; i < 7; i++) {
      const a = time * 0.16 + i * 0.9;
      const px = W * 0.5 + Math.cos(a) * 128 * u;
      const py = y + Math.sin(a) * 30 * u + Math.sin(time + i) * 4;
      const q = (4 + (i % 3) * 2) * u;
      const col = ['#ff9df0', '#8fe6ff', '#ffe9a0'][i % 3];
      glow(ctx, px, py, q * 4, col, 0.4);
      fill(ctx, gemD(px, py, q * 0.62, q * 1.3), col);
      fill(ctx, `M${px} ${py - q * 1.3}L${px} ${py + q * 1.3}L${px - q * 0.62} ${py}Z`, 'rgba(255,255,255,.55)');
    }
  }
}

function windmill(ctx, x, y, u, time) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(u, u);
  const o = hazeInk('#8a7a70');
  put(ctx, sprite('windmill', [26, 66, 26, 20], 2, (c) => {
    part(c, 'M-15 16L-9 -36H9L15 16Z', '#e6d5b4', { ...o, sh: 5 });
    part(c, 'M-13 -36C-12 -52 12 -52 13 -36Z', '#b95a48', o);
    part(c, 'M-4 16V4A4 4 0 0 1 4 4V16Z', '#7d5233', o);
    fill(c, circleD(0, -18, 2.6), '#ffd76a');
  }, null), 0, 0);
  ctx.translate(0, -38);
  ctx.rotate(time * 0.5);
  for (let i = 0; i < 4; i++) {
    ctx.rotate(TAU / 4);
    fill(ctx, 'M1 -4L9 -8L9 -36L1 -36Z', '#fff3d6');
    line(ctx, 'M0 0V-38M1 -36H9V-8L1 -4M1 -28H9M1 -20H9M1 -12H9M5 -36V-6', '#6b4a3a', 1);
  }
  fill(ctx, circleD(0, 0, 3), GOLD);
  ctx.restore();
}

/** Foreground air: drawn over the units but thin enough never to hide them. */
export function drawArenaMotes(ctx, biome, W, H, time) {
  const A = ARENA[biome] || ARENA.meadow;
  const n = Math.round(Math.min(30, 10 + W / 60));
  ctx.save();
  for (let i = 0; i < n; i++) {
    const a = ((i * 73 + 17) % 101) / 101;
    const b = ((i * 41 + 29) % 97) / 97;
    const v = 0.6 + (i % 4) * 0.22;
    const col = A.mote[i % A.mote.length];
    const pulse = 0.5 + Math.sin(time * 2.2 * v + i * 1.3) * 0.5;
    let x = a * W; let y = b * H;
    if (A.mode === 'wind') { x += time * 130 * v; y += Math.sin(time * 1.5 + i) * 16; }
    else if (A.mode === 'petal') { x += time * 18 * v + Math.sin(time + i) * 20; y += time * 15 * v; }
    else if (A.mode === 'dust') { x += time * 9 * v; y += Math.sin(time * 0.6 + i) * 16; }
    else if (A.mode === 'stardust') { x += time * 5 * v + Math.sin(time * 0.5 + i) * 24; y -= time * 8 * v; }
    else { x += Math.sin(time * 1.1 + i) * 22; y -= time * (A.mode === 'ember' ? 46 : A.mode === 'bubble' ? 30 : 14) * v; }
    x = ((x % W) + W) % W; y = ((y % H) + H) % H;
    if ((A.mode === 'petal' && i % 3) || (A.mode === 'wind' && i % 2)) {
      const rot = time * 2 * v + i;
      ctx.save();
      ctx.translate(x, y); ctx.rotate(rot); ctx.scale(1, 0.4 + 0.5 * Math.abs(Math.sin(rot * 1.4)));
      ctx.globalAlpha = 0.72;
      ctx.fillStyle = A.mode === 'wind' ? A.mote[1 + (i >> 1) % 2] : col;
      ctx.beginPath(); ctx.moveTo(-4, 0); ctx.quadraticCurveTo(0, -4, 4, 0); ctx.quadraticCurveTo(0, 4, -4, 0); ctx.fill();
      ctx.restore();
    } else if (A.mode === 'wind') {
      ctx.globalAlpha = 0.26 * pulse;
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.moveTo(x - 40, y); ctx.bezierCurveTo(x - 10, y - 8, x + 14, y + 7, x + 34, y - 2); ctx.stroke();
    } else if (A.mode === 'bubble') {
      const q = 1.6 + (i % 4) * 0.9;
      ctx.globalAlpha = 0.34 + 0.3 * pulse;
      ctx.strokeStyle = col; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.arc(x, y, q, 0, TAU); ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.arc(x - q * 0.35, y - q * 0.4, q * 0.26, 0, TAU); ctx.fill();
      ctx.globalAlpha = 1;
    } else if (A.mode === 'stardust') {
      // Fine glitter, with every third mote catching the light as a prismatic glint
      const glint = i % 3 === 0;
      if (glint) glow(ctx, x, y, 9, col, 0.3 * pulse);
      ctx.globalAlpha = (glint ? 0.7 : 0.45) * pulse;
      ctx.fillStyle = light(col, 0.45);
      if (glint) ctx.fill(new Path2D(starD(x, y, 1.6 + 2 * pulse, 0.2)));
      else { ctx.beginPath(); ctx.arc(x, y, 0.9 + (i % 2) * 0.4, 0, TAU); ctx.fill(); }
      ctx.globalAlpha = 1;
    } else {
      glow(ctx, x, y, 7 + (i % 3) * 3, col, 0.42 * pulse);
      ctx.globalAlpha = 0.75 * pulse;
      ctx.fillStyle = light(col, 0.6);
      if (A.mode === 'prism') ctx.fill(new Path2D(starD(x, y, 3.4, 0.24)));
      else { ctx.beginPath(); ctx.arc(x, y, 1.1, 0, TAU); ctx.fill(); }
      ctx.globalAlpha = 1;
    }
  }
  ctx.restore();
}

/** Engraved stone formation dais. Unit radius is 40 x 15; scale to the unit. */
export function drawPad(ctx, x, y, k, side, time, active) {
  const col = side === 'ally' ? '#5cc8ff' : '#ff6a78';
  const s = sprite(`pad${side}`, [46, 20, 46, 26], 2, (c) => {
    fill(c, circleD(1, 9, 43, 15.5), 'rgba(20,10,36,.34)');
    part(c, 'M-40 0V5A40 15 0 0 0 40 5V0Z', '#6d6478', { sh: 0, hi: 0, ink: 1.2, inside: (z) => { for (const q of [-30, -18, -6, 7, 19, 31]) line(z, `M${q} 8V22`, '#3e364c', 1.2); fill(z, 'M-40 0H-8V22H-40Z', 'rgba(255,235,205,.16)'); } });
    part(c, circleD(0, 0, 40, 15), '#a79caa', { sh: 0, hi: 1, ink: 1.2, inside: (z) => {
      fill(z, circleD(4, 2, 36, 12.6), 'rgba(50,34,74,.2)');
      for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU; line(z, `M${Math.cos(a) * 28} ${Math.sin(a) * 10.4}L${Math.cos(a) * 40} ${Math.sin(a) * 15}`, 'rgba(52,40,70,.6)', 1); }
    } });
    fill(c, circleD(0, 0, 28, 10.4), '#544a66');
    fill(c, circleD(0, 0.7, 26, 9.4), '#857a92');
    line(c, circleD(0, 0, 33.6, 12.5), 'rgba(40,28,60,.75)', 2.2);
    line(c, circleD(0, 0, 33.6, 12.5), col, 1.2);
    line(c, side === 'ally' ? 'M-16 0L0 -6L16 0L0 6Z' : 'M-17 0H17M0 -6.4V6.4M-9 -3.4L9 3.4M9 -3.4L-9 3.4', rgba(col, 0.75), 1.1);
  }, null);
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(k, k);
  put(ctx, s, 0, 0);
  ctx.globalAlpha = (active ? 0.9 : 0.32) + Math.sin(time * 2 + x) * 0.1;
  ctx.strokeStyle = col;
  ctx.lineWidth = active ? 2.6 : 1.8;
  ctx.beginPath(); ctx.ellipse(0, 0, 33.6, 12.5, 0, 0, TAU); ctx.stroke();
  ctx.restore();
}
