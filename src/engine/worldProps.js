/**
 * Illustrated set pieces for the overworld: trees, rocks, ruins, Hearthhaven's
 * buildings, chests, ore nodes and enemy camps. Each is painted once per pixel
 * density into a sprite; the renderer adds sway, light and smoke on top.
 */
import { GOLD, GOLD_LT, INK, SERIF, TAU, circleD, dark, fill, finishSprite, gemD, glow, light, line, makeCanvas, mix, part, rgba, rng, starD } from './artkit.js';

const cache = new Map();
/** box = [left, top, right, bottom] extents around the anchor, in world units. */
export function sprite(key, box, ppu, draw, finish = {}) {
  const k = `${key}|${ppu}`;
  let s = cache.get(k);
  if (!s) {
    const [l, t, r, b] = box;
    const cv = makeCanvas((l + r) * ppu, (t + b) * ppu);
    const c = cv.getContext('2d');
    c.setTransform(ppu, 0, 0, ppu, l * ppu, t * ppu);
    c.lineJoin = 'round';
    c.lineCap = 'round';
    draw(c);
    if (finish) finishSprite(cv, ppu, t, finish.rim || '#ffe9b8', { rimA: 0.4, ink: 0.95, shade: 0.24, top: t * 0.7, bottom: b, ...finish });
    s = { cv, l, t, w: l + r, h: t + b };
    cache.set(k, s);
  }
  return s;
}
export function put(ctx, s, x, y) {
  ctx.drawImage(s.cv, x - s.l, y - s.t, s.w, s.h);
}
export function shadow(ctx, x, y, rx, ry, a = 0.3) {
  ctx.fillStyle = `rgba(20,10,36,${a})`;
  ctx.beginPath();
  ctx.ellipse(x + rx * 0.16, y, rx, ry, 0, 0, TAU);
  ctx.fill();
}

// --- Foliage ----------------------------------------------------------------------
function scallop(x, y, rx, ry, n, r) {
  let d = '';
  for (let i = 0; i <= n; i++) {
    const a = (i / n) * TAU;
    const px = x + Math.cos(a) * rx;
    const py = y + Math.sin(a) * ry;
    if (!i) d = `M${px} ${py}`;
    else {
      const q = a - Math.PI / n;
      const k = 1.26 + r() * 0.16;
      d += `Q${x + Math.cos(q) * rx * k} ${y + Math.sin(q) * ry * k} ${px} ${py}`;
    }
  }
  return `${d}Z`;
}
function leafDabs(c, x, y, rx, ry, n, col, r) {
  c.fillStyle = col;
  for (let i = 0; i < n; i++) {
    const a = r() * TAU;
    const q = Math.sqrt(r());
    const px = x + Math.cos(a) * rx * q;
    const py = y + Math.sin(a) * ry * q;
    c.beginPath();
    c.ellipse(px, py, 1.9 + r(), 1.05, -0.6 + r() * 1.2, 0, TAU);
    c.fill();
  }
}
const LEAF = {
  oak: ['#1f5a3c', '#2f7d42', '#4fa045', '#8cc750'],
  gold: ['#7a4a22', '#b8742a', '#dfa038', '#ffd766'],
  blossom: ['#8a3b66', '#c9628f', '#ee94b3', '#ffd0dc'],
  teal: ['#1c5558', '#2c7a70', '#4fa088', '#9ad8a8'],
};
/** Broadleaf tree; returns separate trunk and canopy sprites so the canopy can sway. */
export function treeSprites(p, ppu) {
  const seed = Math.round(p.x * 3 + p.y * 7);
  const kind = p.kind || ['oak', 'oak', 'gold', 'oak', 'blossom'][seed % 5];
  const R = p.r;
  const L = LEAF[kind];
  const trunk = sprite(`trunk${R}`, [30, 50, 30, 30], ppu, (c) => {
    part(c, 'M-15 20C-9 18 -7 12 -6.4 2L-7 -20L-15 -34L-10 -34L-3 -24L-1 -40H4L4 -24L12 -36L17 -34L7 -18L7 2C7.6 12 10 17 17 20C10 21 7 19 3 21C0 23 -3 20 -6 22C-9 22 -11 21 -15 20Z', '#7d5233', {
      sh: 3, hi: 1, inside: (k) => { line(k, 'M-3 18C-1 8 -3 -4 -1 -16M2 19C4 8 2 0 3.4 -12M-7 19C-4 12 -5 4 -4.4 -4', '#46291c', 1.1); line(k, circleD(0.4, -4, 1.9, 2.6), '#46291c', 1); },
    });
    fill(c, 'M-17 21C-15 14 -12 17 -10 13C-8 18 -6 17 -4 21ZM5 21C7 16 9 18 12 14C13 18 16 18 18 21Z', '#4c8f48');
  });
  const canopy = sprite(`canopy${kind}${R}${seed % 3}`, [R * 1.75, R * 2, R * 1.75, R * 1.3], ppu, (c) => {
    const r = rng(seed % 3 * 71 + R);
    const clumps = [
      [-0.72, 0.42, 0.56], [0.72, 0.4, 0.54], [0, 0.5, 0.62], [-0.95, -0.06, 0.5], [0.95, -0.1, 0.48],
      [-0.42, 0.02, 0.62], [0.46, 0.04, 0.6], [-0.62, -0.56, 0.52], [0.62, -0.58, 0.5], [0, -0.34, 0.64], [-0.02, -0.98, 0.56],
    ];
    fill(c, scallop(0, -R * 0.15, R * 1.05, R * 0.95, 14, r), L[0]);
    clumps.forEach(([dx, dy, s], i) => {
      const t = i / (clumps.length - 1);
      const x = dx * R;
      const y = dy * R;
      const q = s * R * 0.84;
      const base = mix(L[1], L[2], t * 0.85);
      part(c, scallop(x, y, q, q * 0.86, 9, r), base, {
        sh: q * 0.34, hi: 0, ink: 0.8, inkCol: dark(L[0], 0.3), dark: mix(L[0], L[1], t * 0.45),
        inside: (k) => {
          leafDabs(k, x + q * 0.2, y + q * 0.35, q * 0.8, q * 0.6, 9, rgba(L[0], 0.55), r);
          leafDabs(k, x - q * 0.34, y - q * 0.38, q * 0.72, q * 0.56, 16, L[2], r);
          leafDabs(k, x - q * 0.42, y - q * 0.52, q * 0.56, q * 0.4, 6 + t * 9, L[3], r);
        },
      });
    });
    if (kind === 'oak' && seed % 3 === 1) for (let i = 0; i < 7; i++) { const a = r() * TAU; part(c, circleD(Math.cos(a) * R * 0.8 * r(), Math.sin(a) * R * 0.8 * r() - 3, 1.9), '#e2483a', { sh: 0.7, hi: 0.4, ink: 0.6 }); }
  }, { rim: L[3], rimA: 0.55 });
  return { trunk, canopy };
}

export const DECOR = {
  pine: { box: [24, 74, 24, 10], sh: [15, 5], draw: (c, r, v) => {
    const g = v ? ['#1d4c4a', '#2c6e62', '#5fa889'] : ['#22503c', '#33754a', '#74ae58'];
    part(c, 'M-3 2L-2.4 -16H2.4L3.4 2Z', '#6f4a30', { sh: 1.6 });
    for (let i = 0; i < 5; i++) {
      const y = -8 - i * 11.4;
      const w = 21 - i * 3.7;
      let d = `M0 ${y - 20}L${-w} ${y}`;
      for (let k = 1; k <= 6; k++) d += `L${-w + (k * 2 - 1) * (w / 6)} ${y + (k % 2 ? 4.6 : 3.4)}L${-w + k * (w / 3)} ${y + 0.4}`;
      part(c, `${d}Z`, mix(g[0], g[1], 0.25 + i * 0.18), { sh: 3, hi: 0, ink: 0.8, dark: g[0], inside: (k) => { for (let q = 0; q < 5; q++) { const x = -w * 0.8 + q * w * 0.3; line(k, `M${x + w * 0.22} ${y - 9}L${x} ${y - 1}`, rgba(g[2], 0.8), 1.4); } } });
    }
  } },
  dead: { box: [30, 66, 30, 10], sh: [13, 4.4], draw: (c, r, v) => {
    c.scale(v ? -1 : 1, 1);
    part(c, 'M-8 3C-4 -2 -4 -14 -5 -26C-10 -32 -18 -34 -22 -44C-16 -38 -11 -37 -6 -34C-7 -44 -4 -52 -8 -62C-2 -54 0 -46 0 -38C4 -42 6 -48 14 -52C22 -54 24 -58 26 -60C25 -52 18 -47 12 -44C7 -40 4 -34 3.6 -26C9 -30 14 -29 20 -34C17 -26 9 -24 4 -18C3 -10 4 -2 9 3C4 2 2 4 -1 3C-4 4 -6 2 -8 3Z', '#4b3a44', { sh: 2.2, hi: 0.8, inside: (k) => { line(k, 'M-1 1C-1 -10 -3 -18 -1 -32', '#f0501f', 1.5); line(k, 'M-1 1C-1 -10 -3 -18 -1 -32', '#ffd36b', 0.6); line(k, 'M-4 0C-3 -8 -4 -14 -4 -22M3 -4C1 -12 2 -20 1 -28', '#241a26', 0.9); } });
  } },
  crystal: { box: [24, 54, 24, 10], sh: [15, 5], draw: (c, r, v) => {
    const cols = v ? ['#7be3ff', '#b79bff', '#ff8bea'] : ['#ff8bea', '#ffe07a', '#b79bff'];
    [[-9, 24, 4.4, -0.42, 0], [9, 27, 4.6, 0.36, 1], [-3.6, 36, 5, -0.14, 2], [3.4, 46, 6, 0.08, 0], [13, 14, 3, 0.62, 2]].forEach(([x, h, w, t, k]) => {
      c.save(); c.translate(x * 0.7, 0); c.rotate(t);
      part(c, `M${-w} 2L${-w * 1.1} ${-h * 0.68}L${-w * 0.2} ${-h}L${w} ${-h * 0.6}L${w * 0.9} 2Z`, cols[k], { sh: w * 0.7, hi: 0.8, light: '#fff', dark: '#5b38a8', inside: (q) => line(q, `M${-w * 0.2} ${-h}L${-w * 0.2} ${-h * 0.56}L0 2M${-w * 1.1} ${-h * 0.68}L${-w * 0.2} ${-h * 0.56}L${w} ${-h * 0.6}`, 'rgba(255,255,255,.75)', 0.8) });
      c.restore();
    });
    part(c, 'M-15 4L-12 -2L-6 -3.4L0 -1L7 -3.6L13 -2L16 4Q0 7.4 -15 4Z', '#5d5188', { sh: 1.4 });
  } },
  column: { box: [22, 50, 26, 12], sh: [17, 5.4], draw: (c, r, v) => {
    part(c, 'M-13 4V-2H13V4Q0 7 -13 4Z', '#7f73a8', { sh: 1.8 });
    part(c, v ? 'M-9 -1V-22L-4 -26L-1 -20L4 -24L9 -18V-1Z' : 'M-9 -1V-38L-3 -44L2 -36L9 -41V-1Z', '#9a8ec2', { sh: 4, inside: (k) => line(k, 'M-5 0V-44M-1 0V-44M3.4 0V-44', '#5a4f85', 1.3) });
    part(c, 'M12 5C10 -1 16 -6 21 -3C25 0 23 6 19 6.6Z', '#8a7eb6', { sh: 1.8, inside: (k) => line(k, circleD(17.6, 1.6, 3), '#5a4f85', 1) });
    fill(c, 'M-10 -20C-6 -18 -8 -10 -5 -8C-8 -4 -12 -6 -11 0H-14V-18Z', '#4e8a5e');
  } },
  basalt: { box: [22, 42, 22, 10], sh: [17, 5.4], draw: (c, r, v) => {
    for (const [x, h, w] of (v ? [[-8, 20, 6], [6, 30, 6.4], [-1, 12, 6.4], [13, 9, 5]] : [[7, 24, 6], [-5, 34, 6.6], [2, 15, 6], [-13, 11, 5]])) {
      part(c, `M${x - w} 2V${-h}L${x} ${-h + 3}L${x + w} ${-h}V2L${x} 5Z`, '#55434b', { sh: 3, hi: 0, inside: (k) => { fill(k, `M${x} ${-h}H${x + w + 2}V6H${x}Z`, 'rgba(26,16,30,.4)'); line(k, `M${x - w} ${-h * 0.4}L${x} ${-h * 0.4 + 2.4}`, '#f0501f', 1.1); } });
      part(c, `M${x - w} ${-h}L${x - w * 0.5} ${-h - 3}H${x + w * 0.5}L${x + w} ${-h}L${x} ${-h + 3}Z`, '#8c6f70', { sh: 0.8, hi: 0.5 });
    }
  } },
  bush: { box: [22, 26, 22, 10], sh: [15, 5], draw: (c, r, v) => {
    const L = [LEAF.oak, LEAF.blossom, LEAF.teal][v];
    for (const [x, y, q] of [[-8, -4, 8], [8, -4, 7.6], [0, -5, 9], [-3, -11, 7.6], [4.6, -10, 6.8]]) part(c, scallop(x, y, q, q * 0.8, 8, r), mix(L[1], L[2], -y / 14), { sh: 2.6, hi: 0, ink: 0.7, inkCol: dark(L[0], 0.3), dark: L[0], inside: (k) => { leafDabs(k, x - 2, y - 3, q * 0.8, q * 0.6, 9, L[2], r); leafDabs(k, x - 3, y - 4, q * 0.6, q * 0.4, 5, L[3], r); } });
    if (v === 0) for (const [x, y] of [[-7, -7], [1, -13], [8, -8], [3, -4]]) { fill(c, circleD(x, y, 1.7), '#fff'); fill(c, circleD(x, y, 0.7), GOLD); }
  } },
  stump: { box: [18, 18, 18, 9], sh: [13, 4.6], draw: (c) => {
    part(c, 'M-13 4C-9 2 -9 -4 -8.4 -9L8.4 -9C8.6 -4 9 1 14 4Q0 7 -13 4Z', '#7d5233', { sh: 2.4, inside: (k) => line(k, 'M-4 -8V5M1 -8V6M5 -8V4', '#46291c', 1) });
    part(c, circleD(0, -9, 8.6, 3.6), '#e0b77c', { sh: 0.8, inside: (k) => line(k, `${circleD(0, -9, 5.6, 2.2)}${circleD(0, -9, 2.8, 1)}`, '#a8743e', 0.9) });
    line(c, 'M4 -11L12 -22', '#6b4329', 1.8); part(c, 'M8 -21L14 -25L16 -20L11 -17Z', '#aab6c6', { sh: 0.9 });
  } },
  coral: { box: [22, 30, 22, 10], sh: [14, 4.6], draw: (c, r, v) => {
    const col = v ? '#ff7f94' : '#ff9a6a';
    const sec = v ? '#56d8d0' : '#ffb870';
    part(c, 'M-14 4L-10 -2H10L14 4Q0 7 -14 4Z', '#7a8f96', { sh: 1.4 });
    line(c, 'M-5 1V-14M-5 -7L-11 -14M-5 -9L0 -17M5 1V-17M5 -9L11 -15M5 -11L1 -21', INK, 5);
    line(c, 'M-5 1V-14M-5 -7L-11 -14M-5 -9L0 -17M5 1V-17M5 -9L11 -15M5 -11L1 -21', col, 2.8);
    for (const [x, y] of [[-11, -14], [0, -17], [11, -15], [1, -21], [-5, -14]]) fill(c, circleD(x, y, 2), sec);
  } },
  stalagmite: { box: [20, 44, 20, 10], sh: [15, 5], draw: (c, r, v) => {
    const base = v ? '#586862' : '#64706a';
    part(c, 'M-14 4L-9 -24L-4 -36L1 -22L6 -32L12 -14L15 4Q0 7 -14 4Z', base, {
      sh: 3.4, inside: (k) => {
        line(k, 'M-4 -36L-3 4M6 -32L5 4', dark(base, 0.5), 1);
        fill(k, 'M-9 -16C-6 -14 -4 -18 -2 -14C-4 -10 -8 -10 -10 -12Z', '#4d8c5c');
      },
    });
  } },
  scrub: { box: [22, 24, 22, 9], sh: [14, 4.6], draw: (c, r, v) => {
    const L = v ? ['#7a5c22', '#b38834', '#d9b24e', '#f2d478'] : ['#5d6b2c', '#88963a', '#b6be4e', '#dce07a'];
    for (const [x, y, q] of [[-8, -3, 7], [8, -3, 6.8], [0, -5, 8], [-2, -10, 6.5]]) {
      part(c, scallop(x, y, q, q * 0.72, 7, r), mix(L[1], L[2], -y / 14), { sh: 2, hi: 0, ink: 0.7, dark: L[0] });
    }
  } },
};

export function rockSprite(p, ppu) {
  const R = p.r;
  const v = Math.round(p.x + p.y) % 3;
  return sprite(`rock${R}${v}`, [R * 1.4, R * 1.5, R * 1.4, R * 0.9], ppu, (c) => {
    const s = R / 30;
    c.scale(v === 1 ? -s : s, s);
    const col = ['#a08a74', '#94867e', '#ab9270'][v];
    part(c, 'M-30 10L-32 -6L-24 -22L-10 -34L6 -36L20 -26L30 -8L30 12L16 20L-8 21L-24 18Z', col, {
      sh: 6, hi: 1.4,
      inside: (k) => {
        fill(k, 'M-24 -22L-10 -34L6 -36L2 -20L-14 -12Z', light(col, 0.36));
        fill(k, 'M6 -36L20 -26L12 -14L2 -20Z', light(col, 0.18));
        fill(k, 'M2 -20L12 -14L16 20L30 14V-10L20 -27Z', dark(col, 0.26));
        fill(k, 'M-14 -12L2 -20L12 -14L10 4L-8 8Z', light(col, 0.06));
        line(k, 'M-24 -22L-14 -12L2 -20L6 -36M2 -20L12 -14L20 -27M-14 -12L-8 8L10 4L12 -14M-8 8L-10 22M10 4L16 21M-14 -12L-32 -5', dark(col, 0.5), 1.1);
        line(k, 'M-24 2L-18 -2L-19 6M20 -4L23 2L20 8', dark(col, 0.65), 1.2);
        for (const [x, y] of [[-20, 12], [18, 4], [-3, -2]]) { fill(k, gemD(x, y, 2, 2.8), '#ffbe4a'); fill(k, gemD(x - 0.4, y - 0.6, 0.8, 1.2), '#fff3c4'); }
      },
    });
    part(c, 'M-24 -22C-20 -30 -14 -31 -10 -35C-4 -37 2 -38 6 -36C6 -32 1 -33 0 -29C-4 -30 -5 -26 -9 -27C-12 -22 -17 -25 -19 -20Z', '#7fa04a', { sh: 1.6, ink: 0.7, inkCol: '#33502c' });
    part(c, 'M-34 21L-31 12L-24 11L-19 18L-21 22ZM18 23L21 14L29 13L33 21Z', dark(col, 0.08), { sh: 2 });
    fill(c, 'M-20 23L-18 15L-15 21L-12 14L-10 22ZM6 23L9 16L11 21L14 15L16 23Z', '#7f8a42');
  });
}

export function pillarSprite(p, ppu) {
  const v = Math.round(p.x / 10 + p.y / 10) % 3;
  return sprite(`pillar${v}`, [30, 74, 30, 24], ppu, (c) => {
    const st = '#9d92c4';
    part(c, 'M-24 14V7L-19 4H19L24 7V14Q0 21 -24 14Z', dark(st, 0.18), { sh: 3 });
    part(c, 'M-18 7V-1H18V7Q0 11 -18 7Z', st, { sh: 2.4 });
    const top = ['M-13 0V-52L-6 -58L0 -50L6 -56L13 -48V0Z', 'M-13 0V-60H13V0Z', 'M-13 0V-44L-7 -40L-2 -50L5 -42L13 -52V0Z'][v];
    part(c, top, st, { sh: 6, hi: 1, inside: (k) => { line(k, 'M-9 2V-62M-4.6 2V-62M4.6 2V-62M9 2V-62', dark(st, 0.45), 1.7); line(k, 'M-14 -18L-7 -21L-2 -17M13 -34L8 -31L9 -25', '#2c2549', 1.2); fill(k, 'M-3.4 -46H3.4V-8H-3.4Z', '#3a2f63'); } });
    if (v === 1) { part(c, 'M-18 -58L-15 -66H15L18 -58Z', light(st, 0.12), { sh: 2 }); part(c, 'M-15 -65H15V-69H-15Z', st, { sh: 1.4 }); }
    // Ivy
    line(c, 'M-14 6C-9 -4 -15 -12 -10 -20C-6 -26 -12 -32 -9 -40', '#3c6e4c', 1.7);
    for (const [x, y] of [[-12, 2], [-15, -5], [-10, -9], [-14, -14], [-8, -19], [-12, -24], [-6, -27], [-12, -32], [-8, -38]]) part(c, `M${x - 3} ${y}Q${x} ${y - 4} ${x + 3} ${y}Q${x} ${y + 3.6} ${x - 3} ${y}Z`, '#5fa066', { sh: 0.9, hi: 0.4, ink: 0.6 });
  }, { rim: '#f0d4ff' });
}
export const RUNES = 'M0 -43L2 -40L0 -37L-2 -40ZM-2 -33H2M0 -33V-28M-2 -25L2 -22L-2 -19M-2 -15L0 -12L2 -15';

// --- New Thematic Props: tide_pool, crystal, wind_spire -----------------------------
/** Shimmering coral-rimmed coastal tide pool sprite. */
export function tidePoolSprite(p, ppu = 2) {
  const R = Math.round(p.r || 36);
  const v = Math.abs(Math.round((p.x || 0) + (p.y || 0))) % 3;
  return sprite(`tidePool${R}_${v}`, [R * 1.45, R * 1.05, R * 1.45, R * 1.05], ppu, (c) => {
    const r = rng(R * 41 + v * 17 + 7);
    const makeLoop = (rad, k) => {
      const n = 22;
      const pts = Array.from({ length: n }, () => 0.88 + r() * 0.2);
      let d = '';
      for (let i = 0; i <= n; i++) {
        const a = (i / n) * TAU;
        const m = rad * pts[i % n];
        const px = Math.cos(a) * m;
        const py = Math.sin(a) * m * k;
        d += `${i ? 'L' : 'M'}${px.toFixed(1)} ${py.toFixed(1)}`;
      }
      return `${d}Z`;
    };
    const rim = makeLoop(R + 9, 0.72);
    const lip = makeLoop(R + 3, 0.69);
    const pool = makeLoop(R - 1, 0.66);
    part(c, rim, '#d8cfb0', { sh: 2.2, hi: 0.8, ink: 1.1, inkCol: '#4c5f68' });
    part(c, lip, '#7ec2c2', { sh: 1.4, hi: 0.6, ink: 0.9, inkCol: '#24667a' });
    part(c, pool, '#28a4c4', {
      sh: 0, hi: 0, ink: 1, inkCol: '#17546e',
      inside: (k) => {
        const g = k.createRadialGradient(-R * 0.15, -R * 0.1, 3, 0, 0, R);
        g.addColorStop(0, '#72e6e8');
        g.addColorStop(0.55, '#28a4c4');
        g.addColorStop(1, '#156284');
        k.fillStyle = g;
        k.fillRect(-R * 1.3, -R, R * 2.6, R * 2);
        // Submerged pale pebbles & starfish
        for (let i = 0; i < 4; i++) {
          const a = r() * TAU;
          const q = R * (0.2 + r() * 0.45);
          fill(k, circleD(Math.cos(a) * q, Math.sin(a) * q * 0.55, 2.4 + r() * 2, 1.5), 'rgba(180,240,248,.35)');
        }
        fill(k, starD(-R * 0.22, R * 0.12, 4.4, 0.42, 5, 0.3), 'rgba(255,146,120,.72)');
      },
    });
    // Coral & shell clusters tucked along the pool rim
    const coralAngles = [0.4, 2.4, 4.3, 5.4];
    coralAngles.forEach((a, idx) => {
      const cx = Math.cos(a) * (R + 3);
      const cy = Math.sin(a) * (R + 3) * 0.68;
      const col = idx % 2 === 0 ? '#ff8578' : '#f472b6';
      line(c, `M${cx} ${cy + 2}V${cy - 7}M${cx} ${cy - 2}L${cx - 4} ${cy - 6}M${cx} ${cy - 3}L${cx + 4} ${cy - 7}`, INK, 3.6);
      line(c, `M${cx} ${cy + 2}V${cy - 7}M${cx} ${cy - 2}L${cx - 4} ${cy - 6}M${cx} ${cy - 3}L${cx + 4} ${cy - 7}`, col, 1.9);
      fill(c, circleD(cx - 4, cy - 6, 1.3), '#ffd4c8');
      fill(c, circleD(cx + 4, cy - 7, 1.3), '#ffd4c8');
    });
  }, null);
}

export function drawTidePool(ctx, x, y, r = 36, t = 0, ppu = 2) {
  const s = tidePoolSprite({ x, y, r }, ppu);
  put(ctx, s, x, y);
  // Shimmering animated ripples & specular glints
  ctx.save();
  for (let i = 0; i < 2; i++) {
    const ph = (t * 0.45 + i * 0.5 + x * 0.01) % 1;
    ctx.strokeStyle = `rgba(224, 252, 255, ${(1 - ph) * 0.65})`;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.ellipse(x + (i ? 5 : -4), y + (i ? 2 : -2), (r * 0.18) + ph * r * 0.56, ((r * 0.18) + ph * r * 0.56) * 0.62, 0, 0, TAU);
    ctx.stroke();
  }
  const tw = Math.max(0, Math.sin(t * 2.8 + x * 0.05));
  ctx.fillStyle = `rgba(255, 255, 255, ${0.4 + tw * 0.55})`;
  ctx.fill(new Path2D(starD(x - r * 0.25, y - r * 0.14, 1.8 + tw * 3.2, 0.22)));
  ctx.fill(new Path2D(starD(x + r * 0.28, y + r * 0.08, 1.4 + (1 - tw) * 2.6, 0.22)));
  ctx.restore();
}

/** Faceted glowing cavern/prism crystal cluster prop sprite. */
export function crystalPropSprite(p, ppu = 2) {
  const R = Math.round(p.r || 24);
  const v = Math.abs(Math.round((p.x || 0) * 3 + (p.y || 0) * 5)) % 3;
  const sc = Math.max(0.75, Math.min(1.5, R / 24));
  return sprite(`crystalProp${R}_${v}`, [32 * sc, 64 * sc, 32 * sc, 18 * sc], ppu, (c) => {
    c.scale(sc, sc);
    const palettes = [
      ['#7be3ff', '#b79bff', '#ff8bea'],
      ['#5eead4', '#38bdf8', '#a78bfa'],
      ['#ff8bea', '#ffe07a', '#7be3ff'],
    ];
    const cols = palettes[v];
    // Faceted crystal spires
    const spires = [
      [-14, 24, 4.8, -0.46, 0],
      [14, 26, 5, 0.42, 1],
      [-6, 40, 5.8, -0.16, 2],
      [6, 36, 5.2, 0.18, 0],
      [0, 54, 7.2, 0.02, 1],
    ];
    for (const [sx, h, w, rot, ci] of spires) {
      c.save();
      c.translate(sx * 0.72, 2);
      c.rotate(rot);
      part(c, `M${-w} 2L${-w * 1.12} ${-h * 0.68}L${-w * 0.12} ${-h}L${w * 1.05} ${-h * 0.62}L${w * 0.92} 2Z`, cols[ci], {
        sh: w * 0.72, hi: 0.85, light: '#ffffff', dark: '#3f2884',
        inside: (k) => {
          fill(k, `M${-w * 0.12} ${-h}L${-w * 1.12} ${-h * 0.68}L${-w * 0.18} ${-h * 0.54}Z`, 'rgba(255,255,255,.52)');
          line(k, `M${-w * 0.12} ${-h}L${-w * 0.18} ${-h * 0.54}L0 2M${-w * 1.12} ${-h * 0.68}L${-w * 0.18} ${-h * 0.54}L${w * 1.05} ${-h * 0.62}`, 'rgba(255,255,255,.78)', 0.85);
        },
      });
      c.restore();
    }
    // Craggy mineral base
    part(c, 'M-20 8L-16 0L-8 -3L0 0L9 -3L17 0L21 8Q0 12 -20 8Z', '#4d466d', {
      sh: 2.2, inside: (k) => line(k, 'M-14 4L-6 1L2 5L12 1', '#282242', 1),
    });
  }, { rim: '#ffffff', rimA: 0.55 });
}

export function drawCrystal(ctx, x, y, r = 24, t = 0, ppu = 2) {
  const sc = Math.max(0.75, Math.min(1.5, r / 24));
  const v = Math.abs(Math.round(x * 3 + y * 5)) % 3;
  const glowCol = ['#7be3ff', '#5eead4', '#ff8bea'][v];
  const pulse = 0.72 + Math.sin(t * 2.4 + x * 0.04) * 0.28;
  shadow(ctx, x + 2, y + 7 * sc, 20 * sc, 6.5 * sc, 0.34);
  glow(ctx, x, y - 22 * sc, 36 * sc, glowCol, 0.28 * pulse);
  put(ctx, crystalPropSprite({ x, y, r }, ppu), x, y);
  const tw = Math.max(0, Math.sin(t * 3.1 + y * 0.03));
  ctx.fillStyle = `rgba(255, 255, 255, ${tw * 0.9})`;
  ctx.fill(new Path2D(starD(x + 2 * sc, y - 48 * sc, (1.5 + tw * 3.4) * sc, 0.22)));
}

/** Weathered canyon stone wind-spire sprite (base stone; ribbons animate live). */
export function windSpireSprite(p, ppu = 2) {
  const R = Math.round(p.r || 24);
  const v = Math.abs(Math.round((p.x || 0) + (p.y || 0) * 3)) % 2;
  const sc = Math.max(0.78, Math.min(1.45, R / 24));
  return sprite(`windSpire${R}_${v}`, [26 * sc, 82 * sc, 26 * sc, 18 * sc], ppu, (c) => {
    c.scale(v ? -sc : sc, sc);
    const stone = '#a7b2ad';
    // Stratified base rock
    part(c, 'M-21 10L-18 1L-11 -2H12L19 2L22 10Q0 15 -21 10Z', '#7c8a88', { sh: 2.6 });
    // Tall wind-carved monolith spire
    part(c, 'M-14 4L-11 -24L-13 -42L-7 -62L0 -76L7 -60L12 -38L10 -18L14 4Q0 8 -14 4Z', stone, {
      sh: 4.5, hi: 1.1,
      inside: (k) => {
        // Horizontal wind-erosion strata grooves
        line(k, 'M-13 -12Q0 -9 13 -13M-12 -26Q0 -22 12 -27M-11 -40Q0 -37 11 -41M-9 -54Q0 -51 9 -54', dark(stone, 0.45), 1.3);
        line(k, 'M-12 -10Q0 -7 12 -11M-11 -38Q0 -35 10 -39', light(stone, 0.35), 0.9);
        // Carved wind-eye aperture near top
        part(k, 'M0 -61L4.6 -51L0 -41L-4.6 -51Z', '#2d4e52', { sh: 0, hi: 0, ink: 1 });
        fill(k, 'M0 -57L2.4 -51L0 -45L-2.4 -51Z', '#7fd8c0');
      },
    });
    // Tied cloth collar below wind-eye
    part(c, 'M-10.4 -36Q0 -33 10.4 -36L9.8 -31.6Q0 -29 -9.8 -31.6Z', '#258a78', { sh: 0.9, inside: (k) => line(k, 'M-9 -34Q0 -31.5 9 -34', '#d8fff0', 0.9) });
  }, { rim: '#e4fff6', rimA: 0.48 });
}

export function drawWindSpire(ctx, x, y, r = 24, t = 0, ppu = 2) {
  const sc = Math.max(0.78, Math.min(1.45, r / 24));
  shadow(ctx, x + 4, y + 9 * sc, 21 * sc, 6.8 * sc, 0.32);
  put(ctx, windSpireSprite({ x, y, r }, ppu), x, y);
  // Fluttering wind-ribbons streaming off the carved stone collar
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(sc, sc);
  const ribbons = [
    { sy: -34, len: 30, col: '#34d399', edge: '#d8fff0', ph: 0 },
    { sy: -31, len: 22, col: '#e6fff6', edge: '#258a78', ph: 1.7 },
  ];
  for (const rb of ribbons) {
    const w1 = Math.sin(t * 4.6 + x * 0.04 + rb.ph) * 4.5;
    const w2 = Math.sin(t * 5.8 + x * 0.04 + rb.ph + 1.4) * 6.5;
    const d = `M8 ${rb.sy}Q${14 + rb.len * 0.35} ${rb.sy - 4 + w1} ${8 + rb.len} ${rb.sy - 1 + w2}L${6 + rb.len * 0.9} ${rb.sy + 3.4 + w2}Q${14 + rb.len * 0.35} ${rb.sy + 0.5 + w1} 8 ${rb.sy + 3.2}Z`;
    ctx.fillStyle = rb.col;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.1;
    const path = new Path2D(d);
    ctx.fill(path);
    ctx.stroke(path);
  }
  ctx.restore();
}

// --- Interactables -------------------------------------------------------------------
export function chestSprite(opened, ppu, guarded = false) {
  const warded = !opened && !!guarded;
  return sprite(`chest${opened ? 1 : warded ? 2 : 0}`, [28, 34, 28, 18], ppu, (c) => {
    const wood = opened ? '#6a5a54' : warded ? '#5a3d4c' : '#a8622c';
    const trim = opened ? '#8f8a94' : warded ? '#7c8498' : GOLD;
    if (opened) {
      part(c, 'M-18 -9C-19 -24 -12 -27 0 -27C12 -27 19 -24 18 -9Z', wood, { sh: 2.4, inside: (k) => fill(k, 'M-14 -9C-15 -20 -9 -22 0 -22C9 -22 15 -20 14 -9Z', '#2b2028') });
      line(c, 'M-18 -9C-19 -24 -12 -27 0 -27C12 -27 19 -24 18 -9', trim, 2);
    }
    part(c, 'M-18 -9H18L16.6 11Q0 14 -16.6 11Z', wood, { sh: 2.8, inside: (k) => { line(k, 'M-20 -3H20M-20 4H20', dark(wood, 0.5), 1.1); if (opened) fill(k, 'M-16 -9H16V-5H-16Z', '#1c141d'); } });
    for (const x of [-12, 12]) part(c, `M${x - 2.4} -9H${x + 2.4}V12H${x - 2.4}Z`, trim, { sh: 1, hi: 0.5 });
    if (!opened) {
      part(c, 'M-19 -8C-20 -20 -12 -23 0 -23C12 -23 20 -20 19 -8Z', light(wood, 0.08), { sh: 2.6, inside: (k) => line(k, 'M-19 -13H19M-16 -18H16', dark(wood, 0.45), 1) });
      for (const x of [-12, 12]) part(c, `M${x - 2.4} -8L${x - 2.2} -21.6L${x + 2.2} -21.6L${x + 2.4} -8Z`, trim, { sh: 1, hi: 0.5 });
      part(c, 'M-19.6 -9.6H19.6V-6H-19.6Z', trim, { sh: 0.9, hi: 0.5 });
      if (warded) {
        // Heavy diagonal iron-arcane ward bands sealing the lid
        line(c, 'M-18 -18L17 8M18 -18L-17 8', INK, 5.2);
        line(c, 'M-18 -18L17 8M18 -18L-17 8', '#475569', 3.1);
        line(c, 'M-18 -18L17 8M18 -18L-17 8', '#c084fc', 1.1);
        // Arcane ward lock sigil emblem
        part(c, 'M-6.4 -13.6L0 -17.4L6.4 -13.6V-3.2L0 2.4L-6.4 -3.2Z', '#3b245c', { sh: 1.1, ink: 1.1 });
        part(c, gemD(0, -7.6, 3.6, 5.2), '#d8b4fe', { sh: 0.7, dark: '#7e22ce', light: '#ffffff', ink: 0.8 });
        fill(c, gemD(0, -7.6, 1.5, 2.4), '#fef08a');
      } else {
        part(c, 'M-4.6 -11.4H4.6V-2.6L0 0.8L-4.6 -2.6Z', GOLD_LT, { sh: 1.3 });
        fill(c, `${circleD(0, -7, 1.5)}M-0.8 -6.4H0.8L1.2 -2.8H-1.2Z`, INK);
      }
    }
  }, warded ? { rim: '#e9d5ff', rimA: 0.5 } : {});
}

/**
 * Draw a treasure chest (standard, opened, or Guardian-warded).
 * When `guarded === true && !opened`, renders crisp iron-arcane ward bands & pulsing lock sigil.
 */
export function drawChest(ctx, x, y, opened = false, guarded = false, t = 0, ppu = 2) {
  const warded = !opened && !!guarded;
  shadow(ctx, x, y + 11, 21, 6.4, 0.36);
  if (!opened) {
    if (warded) {
      const pulse = 0.72 + Math.sin(t * 3.2 + x * 0.03) * 0.28;
      glow(ctx, x, y - 7, 36, '#a855f7', 0.32 * pulse);
    } else {
      glow(ctx, x, y - 6, 40, '#ffc24a', 0.34 + Math.sin(t * 2.4 + x) * 0.1);
    }
  }
  put(ctx, chestSprite(opened, ppu, warded), x, y);
  if (opened) return;
  if (warded) {
    // Crisp pulsing arcane lock sigil ring over the clasp
    const pulse = 0.65 + Math.sin(t * 3.8 + x * 0.04) * 0.35;
    ctx.save();
    ctx.translate(x, y - 7.5);
    ctx.strokeStyle = `rgba(216, 180, 254, ${0.55 + pulse * 0.38})`;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(0, 0, 8.2 + pulse * 1.4, 0, TAU);
    ctx.stroke();
    glow(ctx, 0, 0, 12, '#e879f9', 0.38 * pulse);
    ctx.restore();
  } else {
    for (let i = 0; i < 3; i++) {
      const s = Math.max(0, Math.sin(t * 2.6 + x + i * 2.1));
      ctx.fillStyle = `rgba(255, 246, 200, ${s})`;
      ctx.fill(new Path2D(starD(x + [-14, 13, 3][i], y + [-18, -14, -25][i], 2 + s * 5, 0.2)));
    }
  }
}

export function nodeSprite(mat, col, ppu) {
  return sprite(`node${mat}`, [28, 38, 28, 18], ppu, (c) => {
    const shard = (x, y, h, w, t, k = col, dk = dark(col, 0.5)) => {
      c.save(); c.translate(x, y); c.rotate(t);
      part(c, `M${-w} 0L${-w * 1.12} ${-h * 0.66}L${-w * 0.15} ${-h}L${w} ${-h * 0.58}L${w * 0.9} 0Z`, k, { sh: w * 0.8, hi: 0.7, light: '#fff', dark: dk, inside: (q) => { fill(q, `M${-w * 0.15} ${-h}L${-w * 0.2} ${-h * 0.5}L${-w * 1.12} ${-h * 0.66}Z`, 'rgba(255,255,255,.55)'); line(q, `M${-w * 0.2} ${-h * 0.5}L0 0M${-w * 0.2} ${-h * 0.5}L${w} ${-h * 0.58}`, 'rgba(255,255,255,.6)', 0.8); } });
      c.restore();
    };
    const rock = (k) => part(c, 'M-20 9L-17 2L-9 0L-2 2L7 -1L16 2L21 9L12 13L-10 14Z', k, { sh: 2.6 });
    if (mat === 'stone_core') {
      part(c, 'M-18 10L-20 -2L-12 -14L2 -18L15 -11L20 1L17 11Q0 16 -18 10Z', '#8b7863', { sh: 4 });
      part(c, 'M-9 6L-12 -3L-5 -11L5 -11L12 -3L9 6L0 9Z', '#5a3a18', { sh: 0, hi: 0 });
      shard(-4, 6, 12, 3.4, -0.3, '#ffbb3c', '#a65a12'); shard(4.6, 6, 12, 3.4, 0.34, '#ffbb3c', '#a65a12'); shard(0, 7, 17, 4, 0.02, '#ffd25c', '#b86a14');
    } else if (mat === 'tide_pearl') {
      rock('#6f8f9a');
      for (const [x, k, h] of [[-15, '#ff8f7a', 16], [16, '#ffb36b', 13]]) line(c, `M${x} 6V${6 - h}M${x} ${2 - h * 0.2}L${x - 5} ${-h * 0.5}M${x} ${-h * 0.2}L${x + 5} ${-h * 0.66}`, INK, 4.4), line(c, `M${x} 6V${6 - h}M${x} ${2 - h * 0.2}L${x - 5} ${-h * 0.5}M${x} ${-h * 0.2}L${x + 5} ${-h * 0.66}`, k, 2.4);
      part(c, 'M-13 -1C-15 -14 -7 -21 0 -21C7 -21 15 -14 13 -1Q0 -6 -13 -1Z', '#cfeefa', { sh: 2, dark: '#5aa5cc', inside: (k) => line(k, 'M0 0V-21M-4 0L-7 -19M4 0L7 -19M-8 0L-13 -13M8 0L13 -13', '#6fb6d8', 1) });
      part(c, 'M-13 0Q0 -5 13 0C12 7 6 10 0 10C-6 10 -12 7 -13 0Z', '#a7dcf0', { sh: 2, dark: '#3f86b0' });
      part(c, circleD(0, -3, 5.2), '#f4fcff', { sh: 2, hi: 0.8, dark: '#8fd0f0' }); fill(c, circleD(-1.8, -4.8, 1.4), '#fff');
    } else if (mat === 'ember_shard') {
      rock('#4e3a40'); shard(-8, 6, 16, 3.8, -0.42, '#ff6a2a', '#a01c20'); shard(8, 6, 15, 3.6, 0.44, '#ff6a2a', '#a01c20'); shard(0, 8, 27, 5.4, 0.04, '#ff8a3a', '#b3241e');
      line(c, 'M-17 9L-11 6L-7 10M8 11L13 7L17 9', '#ffb23e', 1.1);
    } else if (mat === 'gale_plume') {
      rock('#7f9a92');
      for (const [t, h, k] of [[-0.62, 21, '#8fe8c0'], [0.6, 22, '#8fe8c0'], [-0.24, 27, '#c8f8de'], [0.22, 29, '#5fd8a4']]) { c.save(); c.translate(0, 7); c.rotate(t); part(c, `M0 0C-6 ${-h * 0.4} -5 ${-h * 0.8} 1.4 ${-h}C6 ${-h * 0.7} 5 ${-h * 0.3} 0 0Z`, k, { sh: 1.8, dark: '#1f8a68', light: '#fff', inside: (q) => line(q, `M0 0Q-0.6 ${-h * 0.5} 1 ${-h}M0 ${-h * 0.3}L-4 ${-h * 0.5}M0 ${-h * 0.5}L4 ${-h * 0.72}M0 ${-h * 0.24}L4 ${-h * 0.42}`, '#1f8a68', 0.8) }); c.restore(); }
    } else if (mat === 'aether_dust') {
      part(c, 'M-15 -2Q0 3 15 -2C14 7 8 9 4 10L6 14H-6L-4 10C-8 9 -14 7 -15 -2Z', '#aab0d0', { sh: 2.4, inside: (k) => line(k, 'M-15 2Q0 7 15 2', GOLD, 1.4) });
      part(c, circleD(0, -2, 15, 4.4), '#eef2ff', { sh: 1, dark: '#a5b4ec' });
      for (const [x, y, s] of [[0, -14, 8], [-9, -8, 4], [9, -9, 4.6]]) part(c, starD(x, y, s, 0.34), '#fff', { sh: 1.4, dark: '#a5b8ff', hi: 0 });
    } else {
      rock('#5d5188'); shard(-9, 6, 18, 4, -0.44, '#7be3ff', '#3a62c8'); shard(9, 6, 17, 3.8, 0.42, '#ffe07a', '#d0608a'); shard(-3, 7, 26, 4.4, -0.12, '#b79bff', '#5b38a8'); shard(3, 8, 32, 5.4, 0.08, '#ff8bea', '#7a35b8');
    }
  }, { rim: '#ffffff' });
}

// --- Enemy camps ------------------------------------------------------------------------
export function campSprite(biome, tierCol, boss, ppu) {
  return sprite(`camp${biome}${tierCol}${boss ? 1 : 0}`, [70, 92, 70, 20], ppu, (c) => {
    const hide = {
      meadow: '#8c6a42', cavern: '#596b5e', quarry: '#9a7a54',
      shoals: '#6d9996', river: '#5a7f94', trench: '#3b5785',
      steppe: '#a67642', ember: '#7a3f34', caldera: '#52343c',
      gale: '#5f8a7c', crags: '#8a999a', ruins: '#5f4d8c',
      prism: '#5b4ca0', sanctum: '#5a638f',
    }[biome] || '#8c6a42';
    if (boss) {
      for (const s of [-1, 1]) {
        c.save(); c.translate(s * 48, 0); c.scale(s, 1);
        part(c, 'M-9 8L-8 -50L0 -72L7 -52L10 8Q0 12 -9 8Z', '#4d4270', { sh: 4, inside: (k) => { line(k, 'M0 -58L3 -52L0 -46L-3 -52ZM-3 -38H3M0 -38V-28M-3 -20L3 -16L-3 -12', tierCol, 1.8); line(k, 'M-9 -30L-4 -26M8 -10L3 -6', '#2c2549', 1.2); } });
        part(c, 'M-14 12L-12 2H12L15 12Q0 16 -14 12Z', '#6a5d96', { sh: 2.4 });
        c.restore();
      }
      return;
    }
    // Hide tent
    c.save(); c.translate(-38, 0);
    line(c, 'M-4 -50L6 -36M6 -51L-6 -36', INK, 4); line(c, 'M-4 -50L6 -36M6 -51L-6 -36', '#7d5233', 2.2);
    part(c, 'M0 -42C-8 -24 -18 -8 -28 6Q0 14 26 6C16 -8 8 -24 0 -42Z', hide, { sh: 5, inside: (k) => { fill(k, 'M0 -42C-2 -20 -6 -4 -9 14H9C7 -4 3 -20 0 -42Z', '#241824'); line(k, 'M-6 -30C-10 -16 -18 -4 -22 8M7 -28C12 -14 17 -4 21 8', dark(hide, 0.45), 1.2); line(k, 'M-19 -8L-13 -5M-16 -13L-11 -10M15 -9L10 -6', light(hide, 0.4), 1.3); fill(k, 'M-24 -2L-16 -4L-18 4L-26 4Z', light(hide, 0.2)); } });
    c.restore();
    // War banner
    c.save(); c.translate(36, 0);
    line(c, 'M0 8V-66', INK, 4.4); line(c, 'M0 8V-66', '#7d5233', 2.4);
    line(c, 'M-12 -60H12', INK, 4); line(c, 'M-12 -60H12', '#7d5233', 2);
    part(c, 'M-10 -59H10V-26L5 -31L1 -22L-4 -30L-10 -24Z', mix(tierCol, '#7a1f2c', 0.45), { sh: 2.6, inside: (k) => { fill(k, 'M-5 -46C-5 -52 5 -52 5 -46C5 -43 3.4 -42 3.4 -40H-3.4C-3.4 -42 -5 -43 -5 -46Z', '#f0e2c4'); fill(k, `${circleD(-2.2, -46, 1.3)}${circleD(2.2, -46, 1.3)}`, '#241824'); } });
    part(c, 'M-3 -66L0 -74L3 -66Z', '#d8dbe8', { sh: 0.9 });
    c.restore();
    part(c, 'M52 6V-6H64V6Z', '#9a6534', { sh: 1.8, inside: (k) => line(k, 'M52 -6L64 6M52 0H64', '#4a2d1a', 1.2) });
  });
}

// --- Bridge --------------------------------------------------------------------------------
export function bridgeSprites(b, ppu) {
  const { w, h } = b;
  const deck = sprite(`deck${w}x${h}`, [24, 30, w + 24, h + 26], ppu, (c) => {
    const r = rng(w * h);
    for (const x of [-16, w + 2]) part(c, `M${x} -6H${x + 14}V${h + 10}H${x}Z`, '#9c9080', { sh: 3, inside: (k) => { for (let y = -6; y < h + 12; y += 9) line(k, `M${x} ${y}H${x + 14}M${x + 5 + (y % 2) * 3} ${y}V${y + 9}`, '#5e544c', 1); } });
    for (let x = 0; x < w; x += 10.4) {
      const col = ['#a8713f', '#9a6436', '#b57e4a', '#8f5c32'][(r() * 4) | 0];
      const j = (r() - 0.5) * 3;
      part(c, `M${x - 1} ${1 + j}H${x + 9}V${h - 1 + j}H${x - 1}Z`, col, { sh: 1.4, hi: 0.7, ink: 0.8, inside: (k) => { line(k, `M${x + 2.6} ${h * 0.1}V${h * (0.3 + r() * 0.3)}M${x + 6} ${h * 0.45}V${h * 0.86}`, dark(col, 0.35), 0.8); fill(k, circleD(x + 4, 7, 0.9), '#3a2418'); fill(k, circleD(x + 4, h - 7, 0.9), '#3a2418'); } });
    }
    rail(c, w, 2);
  }, { rimA: 0.2, shade: 0 });
  const front = sprite(`rail${w}`, [24, 30, w + 24, 14], ppu, (c) => rail(c, w, 0));
  return { deck, front };
}
function rail(c, w, y) {
  const n = 4;
  for (let i = 0; i < n; i++) {
    const x0 = 2 + (i * (w - 4)) / n;
    const x1 = 2 + ((i + 1) * (w - 4)) / n;
    for (const dy of [-16, -9]) { const d = `M${x0} ${y + dy}Q${(x0 + x1) / 2} ${y + dy + 5} ${x1} ${y + dy}`; line(c, d, INK, 3.6); line(c, d, '#d9b37a', 1.9); }
  }
  for (let i = 0; i <= n; i++) {
    const x = 2 + (i * (w - 4)) / n;
    part(c, `M${x - 3} ${y + 5}V${y - 19}L${x} ${y - 22}L${x + 3} ${y - 19}V${y + 5}Z`, '#7d5233', { sh: 1.8, inside: (k) => line(k, `M${x - 4} ${y - 14}H${x + 4}`, '#c9a05a', 1.8) });
  }
}

// --- Hearthhaven -----------------------------------------------------------------------------
export const TOWN_R = 135;
export const COTTAGES = [
  { id: 'INN', x: -62, y: -20, roof: '#c9592e', accent: '#ffd76a', smoke: [22, -74] },
  { id: 'FORGE', x: 53, y: -24, roof: '#7a4a44', accent: '#ff9a4a', smoke: [-25, -80] },
  { id: 'TOMES', x: -56, y: 84, roof: '#2f7fb8', accent: '#9fe4ff', smoke: null },
  { id: 'QUESTS', x: 52, y: 88, roof: '#7a4fc0', accent: '#e2ccff', smoke: [24, -72] },
];

function shingles(c, d, col, y0, y1, r) {
  part(c, d, col, {
    sh: 3, hi: 1.1,
    inside: (k) => {
      let row = 0;
      for (let y = y0; y < y1 + 4; y += 5.2, row++) {
        for (let x = -56 + (row % 2) * 3.6; x < 58; x += 7.2) {
          const t = r();
          const cc = t < 0.2 ? light(col, 0.22) : t < 0.45 ? dark(col, 0.14) : t < 0.52 ? mix(col, '#7a9a4a', 0.4) : col;
          k.fillStyle = cc;
          k.beginPath();
          k.moveTo(x - 3.6, y - 1); k.lineTo(x - 3.6, y + 3); k.quadraticCurveTo(x, y + 7, x + 3.6, y + 3); k.lineTo(x + 3.6, y - 1);
          k.fill();
          k.strokeStyle = rgba(dark(col, 0.62), 0.75);
          k.lineWidth = 0.75;
          k.beginPath();
          k.moveTo(x - 3.6, y - 1); k.lineTo(x - 3.6, y + 3); k.quadraticCurveTo(x, y + 7, x + 3.6, y + 3);
          k.stroke();
        }
      }
      fill(k, `M-60 ${y0 - 6}H60V${y0 + 5}H-60Z`, rgba('#fff0c4', 0.16));
      fill(k, `M8 ${y0 - 6}H60V${y1 + 8}H8Z`, 'rgba(34,14,56,.14)');
    },
  });
}
function windowGlow(c, x, y, w, h, arch = false) {
  const d = arch ? `M${x} ${y + h}V${y + w / 2}A${w / 2} ${w / 2} 0 0 1 ${x + w} ${y + w / 2}V${y + h}Z` : `M${x} ${y}H${x + w}V${y + h}H${x}Z`;
  c.save(); c.lineWidth = 4; c.strokeStyle = '#5b3a24'; c.stroke(new Path2D(d)); c.restore();
  part(c, d, '#ffc95a', { sh: 0, hi: 0, ink: 0.8, inside: (k) => { fill(k, `M${x} ${y}H${x + w}V${y + h * 0.45}H${x}Z`, '#fff0a8'); } });
  line(c, `M${x + w / 2} ${y}V${y + h}M${x} ${y + h * 0.5}H${x + w}`, '#5b3a24', 1.2);
  part(c, `M${x - 2.4} ${y + h + 1}H${x + w + 2.4}V${y + h + 4.6}H${x - 2.4}Z`, '#8a5a34', { sh: 0.9, hi: 0.4 });
  for (let i = 0; i < 4; i++) { const px = x + (i + 0.5) * (w / 4); fill(c, circleD(px, y + h - 0.2, 1.9), '#4c8f48'); fill(c, circleD(px, y + h - 1.4, 1.15), ['#ff7f8f', '#fff', '#ffd75a', '#ff7f8f'][i]); }
}
function door(c, x, y, w, h, col) {
  c.save(); c.lineWidth = 5; c.strokeStyle = '#8d8272'; c.stroke(new Path2D(`M${x} ${y}V${y - h + w / 2}A${w / 2} ${w / 2} 0 0 1 ${x + w} ${y - h + w / 2}V${y}`)); c.restore();
  part(c, `M${x} ${y}V${y - h + w / 2}A${w / 2} ${w / 2} 0 0 1 ${x + w} ${y - h + w / 2}V${y}Z`, col, { sh: 1.6, inside: (k) => { line(k, `M${x + w * 0.33} ${y}V${y - h}M${x + w * 0.66} ${y}V${y - h}`, dark(col, 0.5), 0.9); line(k, `M${x} ${y - 4}H${x + w * 0.7}M${x} ${y - h * 0.6}H${x + w * 0.7}`, '#3a3440', 1.5); } });
  fill(c, circleD(x + w - 2.6, y - h * 0.42, 1.1), GOLD);
  part(c, `M${x - 3} ${y + 3}V${y}H${x + w + 3}V${y + 3}Z`, '#b9ad97', { sh: 0.9 });
}
function barrel(c, x, y, s = 1) {
  part(c, `M${x - 5 * s} ${y}C${x - 7.4 * s} ${y - 5 * s} ${x - 7.4 * s} ${y - 9 * s} ${x - 5 * s} ${y - 14 * s}H${x + 5 * s}C${x + 7.4 * s} ${y - 9 * s} ${x + 7.4 * s} ${y - 5 * s} ${x + 5 * s} ${y}Z`, '#a06a38', { sh: 2.2 * s, inside: (k) => { line(k, `M${x - 2 * s} ${y}V${y - 14 * s}M${x + 2 * s} ${y}V${y - 14 * s}`, '#5b3820', 0.9); line(k, `M${x - 8 * s} ${y - 3.4 * s}H${x + 8 * s}M${x - 8 * s} ${y - 10.6 * s}H${x + 8 * s}`, '#5a5668', 1.7); } });
  part(c, circleD(x, y - 14 * s, 5 * s, 1.8 * s), '#c08a50', { sh: 0.6, hi: 0.3 });
}
function crate(c, x, y, s = 1, fruit = null) {
  part(c, `M${x - 6 * s} ${y}V${y - 9 * s}H${x + 6 * s}V${y}Z`, '#b07a42', { sh: 1.6, inside: (k) => line(k, `M${x - 6 * s} ${y - 4.5 * s}H${x + 6 * s}M${x - 3 * s} ${y}V${y - 9 * s}M${x + 3 * s} ${y}V${y - 9 * s}`, '#5b3820', 1) });
  if (fruit) for (let i = 0; i < 5; i++) part(c, circleD(x + (-4.4 + i * 2.2) * s, y - (9.4 + (i % 2) * 1.6) * s, 1.8 * s), fruit, { sh: 0.6, hi: 0.4, ink: 0.6 });
}
function lampPost(c, x, y) {
  line(c, `M${x} ${y}V${y - 34}H${x + 6}`, INK, 4); line(c, `M${x} ${y}V${y - 34}H${x + 6}`, '#5a5668', 2.2);
  part(c, `M${x + 3} ${y - 31}H${x + 9}L${x + 8} ${y - 23}H${x + 4}Z`, '#ffd76a', { sh: 1.2, hi: 0.5, light: '#fff' });
  part(c, `M${x + 1.6} ${y - 31}L${x + 6} ${y - 35}L${x + 10.4} ${y - 31}Z`, '#5a5668', { sh: 0.6 });
}

export function cottageSprite(ct, ppu) {
  return sprite(`cot${ct.id}`, [54, 98, 54, 16], ppu, (c) => {
    const r = rng(ct.id.length * 91 + ct.id.charCodeAt(0));
    const R = ct.roof;
    const forge = ct.id === 'FORGE';
    const chim = (x, top, w = 6) => {
      part(c, `M${x - w} -46V${top}H${x + w}V-46Z`, '#9a8f86', { sh: 3, inside: (k) => { for (let y = top; y < -44; y += 5) line(k, `M${x - w} ${y}H${x + w}M${x - w + 4 + (y & 1) * 3} ${y}V${y + 5}`, '#5e544c', 0.9); } });
      part(c, `M${x - w - 2} ${top}V${top - 4}H${x + w + 2}V${top}Z`, '#7e736c', { sh: 1 });
    };
    if (ct.smoke) chim(ct.smoke[0], ct.smoke[1], forge ? 8 : 5.6);
    if (ct.id === 'TOMES') {
      // Star-watcher's turret
      part(c, 'M12 -30V-68H34V-30Z', '#e9dfca', { sh: 4 });
      windowGlow(c, 18.6, -62, 9, 13, true);
      shingles(c, 'M8 -66Q18 -76 23 -96Q28 -76 38 -66Q23 -61 8 -66Z', R, -92, -62, r);
      line(c, 'M23 -96V-100', INK, 2); fill(c, starD(23, -95, 4, 0.34), GOLD_LT);
    }
    // Walls
    const wall = forge ? '#a79b90' : '#f0e2c4';
    part(c, 'M-38 -2V-36H38V-2Z', wall, {
      sh: 4, hi: 0,
      inside: (k) => {
        if (forge) for (let y = -38, n = 0; y < 0; y += 6, n++) { line(k, `M-40 ${y}H40`, '#6b6059', 1); for (let x = -40 + (n % 2) * 5; x < 40; x += 10) line(k, `M${x} ${y}V${y + 6}`, '#6b6059', 1); }
        else {
          for (let i = 0; i < 16; i++) fill(k, circleD(-36 + r() * 72, -34 + r() * 30, 2 + r() * 4, 1 + r() * 1.4), 'rgba(196,164,112,.3)');
          line(k, 'M-36 0V-38M36 0V-38M-13.4 0V-38M13.4 0V-38M-40 -20H-13.4M13.4 -20H40', '#5b3a24', 3.6);
          line(k, 'M-36 -20L-14 -3M36 -20L14 -3', '#5b3a24', 2.8);
          line(k, 'M-37 0V-38M12.4 0V-38M-14.4 0V-38M35 0V-38', '#8f6040', 1);
        }
        fill(k, 'M-40 -40H40V-27H-40Z', 'rgba(40,16,50,.36)'); // eave shadow
      },
    });
    part(c, 'M-40 2V-5H40V2Z', '#9c9080', { sh: 1.8, inside: (k) => { for (let x = -40; x < 42; x += 8) line(k, `M${x + r() * 2} -5V2`, '#5e544c', 1); } });
    if (forge) {
      // Open smithy mouth with the furnace burning inside
      part(c, 'M-32 -1V-17A11 11 0 0 1 -10 -17V-1Z', '#24161c', { sh: 0, hi: 0, inside: (k) => { fill(k, circleD(-21, -4, 10, 9), '#d8401c'); fill(k, circleD(-21, -3, 7, 6.4), '#ff9a2e'); fill(k, circleD(-21, -2, 4, 4), '#fff0a8'); } });
      line(c, 'M-33.6 -1V-17A12.6 12.6 0 0 1 -8.4 -17V-1', INK, 4.6); line(c, 'M-33.6 -1V-17A12.6 12.6 0 0 1 -8.4 -17V-1', '#c5b9a8', 2.8);
      part(c, 'M-7 6V3L-3 1V-3H-9L-10 -6H8L5 -2L3 -1V2L6 3V6Z', '#6b6880', { sh: 1.2 });
      door(c, 8, 0, 13, 23, '#7a4a2c'); windowGlow(c, 26, -21, 8, 10);
    } else {
      door(c, -7, 0, 14, 25, ct.id === 'INN' ? '#8c4a2a' : ct.id === 'TOMES' ? '#2f5f86' : '#5f3f8c');
      windowGlow(c, -31, -22, 12, 11); windowGlow(c, 19, -22, 12, 11);
    }
    // Roof
    shingles(c, 'M-47 -30C-41 -44 -36 -54 -33 -68Q0 -72 33 -68C36 -54 41 -44 47 -30Q0 -25 -47 -30Z', R, -66, -30, r);
    part(c, 'M-34 -66L-36 -71Q0 -75 36 -71L34 -66Q0 -70 -34 -66Z', dark(R, 0.22), { sh: 0.9 });
    if (ct.id !== 'TOMES') {
      // Gabled dormer
      part(c, 'M-12 -36V-52L0 -63L12 -52V-36Z', wall, { sh: 1.8, inside: (k) => line(k, 'M-13 -52H13M0 -64V-52', '#5b3a24', 2) });
      windowGlow(c, -5, -50, 10, 10, true);
      part(c, 'M-17 -47L0 -69L17 -47L13.4 -45L0 -61.4L-13.4 -45Z', light(R, 0.1), { sh: 1.6 });
    } else {
      part(c, circleD(-12, -49, 7.6), GOLD, { sh: 1.4 });
      part(c, circleD(-12, -49, 5.6), '#7fd4ff', { sh: 0, hi: 0, inside: (k) => { fill(k, 'M-12 -49L-18 -55H-6Z', '#ffd76a'); fill(k, 'M-12 -49L-6 -43H-18Z', '#ff8fa8'); line(k, 'M-18 -55L-6 -43M-6 -55L-18 -43', '#5b3a24', 1); } });
    }
    // Trade dressing
    if (ct.id === 'INN') { barrel(c, -42, 6, 0.86); barrel(c, -33, 8, 0.7); lampPost(c, 40, 6); }
    if (ct.id === 'FORGE') { crate(c, 42, 6, 0.9); line(c, 'M44 -4L50 -20M40 -4L36 -19', INK, 3.2); line(c, 'M44 -4L50 -20M40 -4L36 -19', '#c6cede', 1.7); }
    if (ct.id === 'TOMES') { for (const [i, k] of [[0, '#b3423a'], [1, '#3f8f5e'], [2, '#c99a3a']]) part(c, `M${-44 + i} ${6 - i * 3.4}H${-32 + i}V${3 - i * 3.4}H${-44 + i}Z`, k, { sh: 0.7, hi: 0.4, ink: 0.7 }); lampPost(c, 40, 6); }
    if (ct.id === 'QUESTS') {
      part(c, 'M31 8V-19H35V8ZM50 8V-19H54V8Z', '#7d5233', { sh: 1 });
      part(c, 'M29 -4V-22H53.4V-4Z', '#b07a42', { sh: 1.4 });
      for (const [x, y, k] of [[32, -19, '#fff3d0'], [39.4, -20, '#ffe0e0'], [46, -18.6, '#e4f0ff'], [35, -11.6, '#fff3d0'], [43, -11.4, '#fff']]) { part(c, `M${x} ${y}h5.4v6h-5.4z`, k, { sh: 0.6, hi: 0, ink: 0.5 }); fill(c, circleD(x + 2.7, y + 0.8, 0.8), '#d9402e'); }
    }
    // Carved name board on chains
    const w = ct.id.length * 5.6 + 16;
    line(c, `M${-w / 2 + 5} -34V-27M${w / 2 - 5} -34V-27`, INK, 1.8);
    part(c, `M${-w / 2} -29H${w / 2}L${w / 2 - 2} -23.6L${w / 2} -18H${-w / 2}L${-w / 2 + 2} -23.6Z`, '#5e3a22', { sh: 1.2, inside: (k) => line(k, `M${-w / 2 + 3} -27.4H${w / 2 - 3}M${-w / 2 + 3} -19.6H${w / 2 - 3}`, ct.accent, 0.7) });
    c.font = `700 7.4px ${SERIF}`;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillStyle = '#fff4d2';
    c.fillText(ct.id, 0, -23.2);
  }, { shade: 0.14 });
}

/** Flagstone court, inner wall faces and garden beds: everything that lies flat. */
export function townGroundSprite(ppu) {
  const R = TOWN_R;
  return sprite('townGround', [R + 40, R + 50, R + 40, R + 40], ppu, (c) => {
    const r = rng(1207);
    c.fillStyle = 'rgba(28,18,40,.3)';
    c.beginPath(); c.ellipse(6, 10, R + 12, R + 9, 0, 0, TAU); c.fill();
    c.save();
    c.beginPath(); c.arc(0, 0, R + 2, 0, TAU); c.clip();
    c.fillStyle = '#7c6a58'; c.fillRect(-R - 4, -R - 4, R * 2 + 8, R * 2 + 8);
    // Fan-laid cobbles
    const cols = ['#c9b18a', '#bba27c', '#d6c19b', '#ab936f', '#c2a47c', '#b7a58c'];
    for (let ring = 0; ring < 20; ring++) {
      const q = 25 + ring * 6.1;
      const n = Math.round((TAU * q) / 9.4);
      for (let i = 0; i < n; i++) {
        const a = ((i + (ring % 2) * 0.5) / n) * TAU;
        const x = Math.cos(a) * q - 6 * (1 - q / R);
        const y = Math.sin(a) * q;
        c.save(); c.translate(x, y); c.rotate(a + Math.PI / 2);
        const w = 3.9 + r() * 0.5;
        const k = cols[(r() * cols.length) | 0];
        c.fillStyle = dark(k, 0.42); c.beginPath(); c.roundRect(-w, -2.5, w * 2, 5.2, 1.9); c.fill();
        c.fillStyle = k; c.beginPath(); c.roundRect(-w + 0.2, -2.6, w * 2 - 0.7, 4.3, 1.7); c.fill();
        c.fillStyle = light(k, 0.4); c.beginPath(); c.roundRect(-w + 0.9, -2.3, w * 1.1, 0.9, 0.4); c.fill();
        c.restore();
      }
    }
    // Pale stepping-stone walks from the fountain to every door and the gate
    const walk = (x0, y0, cx, cy, x1, y1, sz) => {
      const L = Math.hypot(x1 - x0, y1 - y0);
      const n = Math.ceil(L / (sz * 1.75));
      for (let i = 0; i <= n; i++) {
        const t = i / n; const u = 1 - t;
        const x = u * u * x0 + 2 * u * t * cx + t * t * x1 + (r() - 0.5) * 2;
        const y = u * u * y0 + 2 * u * t * cy + t * t * y1 + (r() - 0.5) * 2;
        part(c, `M${x - sz} ${y}Q${x - sz} ${y - sz * 0.68} ${x} ${y - sz * 0.66}Q${x + sz} ${y - sz * 0.64} ${x + sz} ${y}Q${x + sz * 0.9} ${y + sz * 0.62} ${x} ${y + sz * 0.62}Q${x - sz} ${y + sz * 0.6} ${x - sz} ${y}Z`, ['#ece0c4', '#e2d3b2', '#f3e9d2'][(r() * 3) | 0], { sh: 1.3, hi: 0.7, ink: 0.8, inkCol: '#6b5846' });
      }
    };
    for (const dy of [-6, 6]) walk(26, dy, 70, dy, R + 4, dy, 8);
    walk(-20, -14, -44, -10, -62, -14, 6.4); walk(12, -16, 34, -14, 53, -16, 6.4);
    walk(-22, 16, -58, 60, -54, 92, 6.4); walk(14, 18, 18, 70, 48, 96, 6.4);
    // Compass rose under the fountain
    c.save(); c.translate(-6, 6); c.scale(1, 0.72);
    c.fillStyle = '#6b5846'; c.beginPath(); c.arc(0, 0, 42, 0, TAU); c.fill();
    c.fillStyle = '#e9dcc0'; c.beginPath(); c.arc(0, 0, 40, 0, TAU); c.fill();
    fill(c, starD(0, 0, 40, 0.42, 8), '#6fa3c4'); fill(c, starD(0, 0, 40, 0.3, 4), '#d9a441');
    c.lineWidth = 1.4; c.strokeStyle = '#6b5846'; c.beginPath(); c.arc(0, 0, 33, 0, TAU); c.stroke();
    c.restore();
    // Grass creeping in from the rampart
    for (let i = 0; i < 130; i++) { const a = r() * TAU; if (Math.abs(Math.atan2(Math.sin(a), Math.cos(a))) < 0.32) continue; const q = R - 6 - r() * r() * 18; const x = Math.cos(a) * q; const y = Math.sin(a) * q; fill(c, `M${x - 4} ${y + 2}L${x - 3.4} ${y - 5}L${x - 1} ${y + 1}L${x + 0.6} ${y - 6.6}L${x + 1.6} ${y + 1}L${x + 4} ${y - 4}L${x + 4} ${y + 2}Z`, ['#4c8f48', '#6cab4c', '#3a7644'][(r() * 3) | 0]); }
    // Ambient occlusion inside the wall
    const g = c.createRadialGradient(0, 0, R * 0.7, 0, 0, R);
    g.addColorStop(0, 'rgba(40,20,50,0)'); g.addColorStop(1, 'rgba(40,20,50,.36)');
    c.fillStyle = g; c.fillRect(-R, -R, R * 2, R * 2);
    c.restore();
    rampart(c, R, true);
    // Garden beds
    const bed = (x, y, w, kc) => {
      part(c, `M${x - w} ${y}Q${x} ${y - 7} ${x + w} ${y}Q${x} ${y + 7} ${x - w} ${y}Z`, '#6b4a33', { sh: 1.4 });
      for (let i = 0; i < w * 1.1; i++) { const px = x + (r() - 0.5) * w * 1.6; const py = y + (r() - 0.5) * 5; fill(c, circleD(px, py - 1, 2.4, 2), i % 2 ? '#3a7644' : '#5a9d4a'); }
      for (let i = 0; i < w * 0.9; i++) { const px = x + (r() - 0.5) * w * 1.6; const py = y + (r() - 0.5) * 5; fill(c, circleD(px, py - 3, 1.7), kc[i % kc.length]); fill(c, circleD(px, py - 3, 0.6), '#fff6c8'); }
    };
    bed(-8, -98, 20, ['#ff8fa8', '#fff', '#ffd75a']); bed(-6, 112, 19, ['#b79bff', '#fff', '#ff8fa8']); bed(-108, 38, 9, ['#ffd75a', '#ff9a5a']); bed(106, 40, 9, ['#7fd4ff', '#fff']); bed(-112, -12, 8, ['#ff8fa8', '#fff']);
  }, null);
}

/** Crenellated rampart. `back` = far arc (inner face seen), else near arc (outer face). */
function rampart(c, R, back) {
  const H = 17;
  const r = rng(back ? 5 : 6);
  const gate = 0.3;
  const N = 84;
  const a0 = back ? Math.PI : 0;
  const pt = (a, q = R) => [Math.cos(a) * q, Math.sin(a) * q];
  const segs = [];
  for (let i = 0; i < N / 2; i++) {
    const a = a0 + (i / (N / 2)) * Math.PI;
    const b = a0 + ((i + 1) / (N / 2)) * Math.PI;
    const m = Math.atan2(Math.sin((a + b) / 2), Math.cos((a + b) / 2));
    if (Math.abs(m) < gate) continue;
    segs.push([a, b, i]);
  }
  segs.sort((p, q) => Math.sin((p[0] + p[1]) / 2) - Math.sin((q[0] + q[1]) / 2));
  for (const [a, b] of segs) {
    const [x0, y0] = pt(a); const [x1, y1] = pt(b);
    const shade = Math.cos((a + b) / 2) * (back ? -0.16 : 0.16) + 0.14;
    for (let k = 0; k < 3; k++) {
      const z0 = 4 - (k * (H + 4)) / 3; const z1 = 4 - ((k + 1) * (H + 4)) / 3;
      const t = r();
      const col = dark(t < 0.12 ? '#8fa06a' : t < 0.5 ? '#a3988a' : t < 0.8 ? '#b3a898' : '#968b80', shade + (k === 0 ? 0.12 : 0));
      const mid = k % 2 ? 0.5 : 0;
      const quad = (xa, ya, xb, yb, cc) => { c.fillStyle = cc; c.strokeStyle = '#564c4a'; c.lineWidth = 0.9; c.beginPath(); c.moveTo(xa, ya + z0); c.lineTo(xb, yb + z0); c.lineTo(xb, yb + z1); c.lineTo(xa, ya + z1); c.closePath(); c.fill(); c.stroke(); };
      if (mid) { const xm = (x0 + x1) / 2; const ym = (y0 + y1) / 2; quad(x0, y0, xm, ym, col); quad(xm, ym, x1, y1, light(col, 0.06)); } else quad(x0, y0, x1, y1, col);
    }
  }
  // Walkway and merlons
  const arc = (q, w, col, dy) => { c.lineCap = 'butt'; c.strokeStyle = col; c.lineWidth = w; c.beginPath(); if (back) { c.arc(0, dy, q, Math.PI, TAU - gate); } else c.arc(0, dy, q, gate, Math.PI); c.stroke(); };
  arc(R, 12, INK, -H); arc(R, 10, '#8d8276', -H); arc(R - 1, 6.6, '#cbbfa9', -H);
  segs.forEach(([a, b, i]) => {
    if (i % 2) return;
    const m = (a + b) / 2;
    const [x, y] = pt(m, R + (back ? 2 : 1));
    part(c, `M${x - 4.6} ${y - H + 2}V${y - H - 7}H${x + 4.6}V${y - H + 2}Z`, '#a99d8d', { sh: 1.8, hi: 0 });
    part(c, `M${x - 5.2} ${y - H - 6}V${y - H - 10}H${x + 5.2}V${y - H - 6}Z`, '#d9cdb6', { sh: 0.8, hi: 0.5 });
    if (i % 6 === 0) fill(c, `M${x - 5} ${y - H - 9}Q${x - 2} ${y - H - 12} ${x + 1} ${y - H - 9.4}Q${x - 1} ${y - H - 6} ${x - 2.4} ${y - H - 3}Q${x - 4} ${y - H - 7} ${x - 5} ${y - H - 9}Z`, '#6f9a48');
    if (i % 5 === 0) line(c, `M${x + 3} ${y - H + 4}q-3 5 0 9q2.4 4 -0.6 7`, '#4c8f48', 1.8);
  });
}
export function townFrontSprite(ppu) {
  const R = TOWN_R;
  return sprite('townFront', [R + 16, 30, R + 16, R + 16], ppu, (c) => {
    rampart(c, R, false);
    const r = rng(31);
    for (let i = 0; i < 46; i++) { const a = 0.36 + r() * (Math.PI - 0.5); const x = Math.cos(a) * (R + 3); const y = Math.sin(a) * (R + 3) + 4; fill(c, `M${x - 4} ${y + 2}L${x - 3.6} ${y - 5}L${x - 1} ${y}L${x + 0.6} ${y - 7}L${x + 1.8} ${y}L${x + 4.2} ${y - 4}L${x + 4} ${y + 2}Z`, ['#4c8f48', '#6cab4c', '#3a7644'][(r() * 3) | 0]); }
  }, null);
}

export function gateTowerSprite(ppu) {
  return sprite('gateTower', [26, 92, 26, 14], ppu, (c) => {
    part(c, 'M-17 6L-15 -44H15L17 6Q0 12 -17 6Z', '#b3a898', { sh: 7, hi: 1.2, inside: (k) => { for (let y = -44, n = 0; y < 10; y += 7.4, n++) { line(k, `M-20 ${y}Q0 ${y + 4} 20 ${y}`, '#6b6059', 1.1); for (let x = -18 + (n % 2) * 5; x < 20; x += 10) line(k, `M${x} ${y + 2}V${y + 9}`, '#6b6059', 1); } fill(k, 'M-19 8C-12 0 -16 -8 -10 -12C-13 -20 -17 -18 -19 -24Z', '#6f9a48'); } });
    part(c, 'M-3 -22V-31A3 3 0 0 1 3 -31V-22Z', '#ffc95a', { sh: 0, hi: 0, ink: 1.4 });
    part(c, 'M-19 -42V-50H-13V-47H-8V-50H-2V-47H3V-50H9V-47H13V-50H19V-42Q0 -37 -19 -42Z', '#cbbfa9', { sh: 2 });
    const r = rng(8);
    shingles(c, 'M-21 -50Q-8 -62 0 -86Q8 -62 21 -50Q0 -43 -21 -50Z', '#c9592e', -84, -48, r);
    line(c, 'M0 -86V-91', INK, 2.4);
  });
}
export function fountainSprite(ppu) {
  return sprite('fountain', [38, 60, 38, 26], ppu, (c) => {
    part(c, 'M-31 2C-31 -9 31 -9 31 2C31 18 16 21 0 21C-16 21 -31 18 -31 2Z', '#b9ad97', { sh: 4, hi: 1.2, inside: (k) => { line(k, 'M-32 9Q0 24 32 9', '#7e7264', 1.4); for (const x of [-22, -11, 0, 11, 22]) fill(k, gemD(x, 13.6 - Math.abs(x) * 0.13, 2.2, 3), '#6fc8f0'); } });
    part(c, circleD(0, 2, 30, 11.4), '#e6dbc2', { sh: 1.4 });
    part(c, circleD(0, 2, 25.4, 8.8), '#2391cf', { sh: 0, hi: 0, ink: 1.2 });
    part(c, 'M-5 3L-4 -12H4L5 3Q0 5.4 -5 3Z', '#cbbfa9', { sh: 2 });
    part(c, 'M-14 -14Q0 -9 14 -14C13 -6 6 -5 0 -5C-6 -5 -13 -6 -14 -14Z', '#d9cdb6', { sh: 2 });
    part(c, circleD(0, -14, 14, 3.8), '#5cc6f2', { sh: 0, hi: 0.8, light: '#fff' });
  });
}
export function stallSprite(ppu) {
  return sprite('stall', [30, 48, 30, 14], ppu, (c) => {
    for (const x of [-20, 18]) part(c, `M${x} 6V-30H${x + 3}V6Z`, '#7d5233', { sh: 1 });
    part(c, 'M-23 6V-10H23V6Z', '#b07a42', { sh: 2.2, inside: (k) => line(k, 'M-24 -2H24M-12 -10V6M0 -10V6M12 -10V6', '#5b3820', 1.1) });
    for (const [x, k] of [[-16, '#e2483a'], [-5, '#8cc750'], [6, '#ffb23e'], [16, '#b58ae0']]) for (let i = 0; i < 4; i++) part(c, circleD(x - 3.4 + i * 2.3, -11.4 - (i % 2) * 1.8, 2), k, { sh: 0.8, hi: 0.5, ink: 0.6 });
    part(c, 'M-26 -26L-20 -40H20L26 -26L23 -21L18.6 -26L13 -21L7.4 -26L1.8 -21L-3.8 -26L-9.4 -21L-15 -26L-20.6 -21Z', '#f6ead0', { sh: 2, inside: (k) => { for (let i = 0; i < 5; i++) fill(k, `M${-26 + i * 11.4} -20L${-20 + i * 8.6} -42H${-15.6 + i * 8.6}L${-20.4 + i * 11.4} -20Z`, '#d9503a'); } });
    crate(c, -26, 11, 0.8, '#e2483a'); barrel(c, 26, 11, 0.7);
  });
}
