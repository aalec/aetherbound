/**
 * Illustrated set pieces for the overworld: trees, rocks, ruins, Hearthhaven's
 * buildings, chests, ore nodes and enemy camps. Each is painted once per pixel
 * density into a sprite; the renderer adds sway, light and smoke on top.
 */
import { GOLD, GOLD_LT, INK, SERIF, TAU, circleD, dark, fill, finishSprite, gemD, glow, light, line, makeCanvas, mix, part, rgba, rng, starD } from '../../../src/engine/artkit.js';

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
  maple: ['#7c2d1d', '#b84824', '#de722c', '#ffb24c'],
  blossom: ['#8a3b66', '#c9628f', '#ee94b3', '#ffd0dc'],
  birch: ['#3c6830', '#6a9938', '#9ec246', '#dce872'],
  willow: ['#1c5558', '#2c7a70', '#4fa088', '#9ad8a8'],
  pine: ['#183f32', '#266146', '#3e8958', '#76ba6c'],
  bluepine: ['#1a394a', '#285a6b', '#41828e', '#82bac0'],
  teal: ['#1c5558', '#2c7a70', '#4fa088', '#9ad8a8'],
  ash: ['#2d2228', '#4a3236', '#7e4438', '#f0823e'],
  acacia: ['#525824', '#7e842c', '#a8a63c', '#dce06a'],
  palm: ['#1f5938', '#348248', '#58b058', '#a0dc68'],
  wind_pine: ['#284c52', '#3f767c', '#6aa3a4', '#bce0de'],
  crystal: ['#3d2a78', '#6848b8', '#9f7aea', '#d8f3ff'],
  sanctum: ['#6e5624', '#b89238', '#e6c258', '#fff0a8'],
  kelp: ['#144c54', '#1f7c82', '#3eb8b4', '#9bf6e8'],
};

const BIOME_TREE_POOLS = {
  meadow:  ['oak', 'pine', 'birch', 'willow', 'oak', 'maple', 'bluepine', 'blossom'],
  shoals:  ['palm', 'willow', 'palm', 'blossom', 'oak'],
  river:   ['willow', 'birch', 'oak', 'pine', 'blossom'],
  steppe:  ['acacia', 'acacia', 'maple', 'gold', 'acacia'],
  gale:    ['wind_pine', 'pine', 'birch', 'bluepine', 'wind_pine'],
  crags:   ['wind_pine', 'bluepine', 'pine', 'wind_pine'],
  ember:   ['ash', 'ash', 'ash'],
  caldera: ['ash', 'ash', 'ash'],
  quarry:  ['pine', 'bluepine', 'oak', 'birch'],
  cavern:  ['willow', 'bluepine', 'crystal_tree'],
  prism:   ['crystal_tree', 'crystal_tree', 'blossom'],
  ruins:   ['crystal_tree', 'sanctum_oak', 'birch'],
  sanctum: ['sanctum_oak', 'sanctum_oak', 'blossom', 'crystal_tree'],
  trench:  ['kelp_tree', 'kelp_tree', 'crystal_tree'],
};

/** Multi-species D1 Crisp Botanical trees; returns separate trunk and canopy sprites so the canopy can sway. */
export function treeSprites(p, ppu, biome = 'meadow') {
  const seed = Math.abs(Math.round((p.x || 0) * 3 + (p.y || 0) * 7));
  const pool = BIOME_TREE_POOLS[biome] || BIOME_TREE_POOLS.meadow;
  const species = p.species || p.kind || pool[seed % pool.length];
  const R = p.r || 26;
  const v = seed % 3;

  // 1. TALL CONIFER / SPRUCE / WIND-SWEPT HIGHLAND PINE
  if (species === 'pine' || species === 'bluepine' || species === 'wind_pine') {
    const L = LEAF[species];
    const lean = species === 'wind_pine' ? (v === 2 ? -5 : 5.5) : 0;
    const trunk = sprite(`trunk_${species}_${R}_${v}`, [28, 46, 28, 28], ppu, (c) => {
      part(c, `M-9 20C-5 16 -4.5 9 -4 -2L${(-3.5 + lean * 0.45).toFixed(1)} -24H${(3.5 + lean * 0.45).toFixed(1)}L4 -2C4.5 9 5.5 16 10 20C4 21 -4 21 -9 20Z`, '#65402a', {
        sh: 2.2, hi: 0.6, inside: (k) => line(k, 'M-1.5 18V-20M1.8 18V-18', '#3c2419', 1),
      });
      fill(c, 'M-14 21C-11 16 -8 18 -6 14C-4 19 2 18 5 15C8 19 11 17 14 21Z', L[1]);
    });
    const canopy = sprite(`canopy_${species}_${R}_${v}`, [R * 1.75, R * 2.55, R * 1.75, R * 1.25], ppu, (c) => {
      const r = rng(v * 83 + R);
      const tiers = 5;
      for (let i = 0; i < tiers; i++) {
        const t = i / (tiers - 1);
        const y = R * 0.72 - i * R * (0.48 + (v === 1 ? 0.04 : 0));
        const ox = lean * (0.4 + t * 1.25);
        const w = R * (1.16 - t * 0.74) * (0.94 + r() * 0.14);
        const h = R * (0.86 - t * 0.18);
        let d = `M${(ox + lean * 0.35).toFixed(1)} ${(y - h).toFixed(1)}L${(ox - w).toFixed(1)} ${y.toFixed(1)}`;
        const notches = 6;
        for (let n = 1; n <= notches; n++) {
          const xMid = ox - w + ((n * 2 - 1) / (notches * 2)) * (w * 2);
          const xEnd = ox - w + (n / notches) * (w * 2);
          d += `L${xMid.toFixed(1)} ${(y + (n % 2 ? 5.2 : 3.4)).toFixed(1)}L${xEnd.toFixed(1)} ${(y + 0.5).toFixed(1)}`;
        }
        d += 'Z';
        const col = mix(L[0], L[2], 0.18 + t * 0.62);
        part(c, d, col, {
          sh: 3.4, hi: 0, ink: 0.92, inkCol: dark(L[0], 0.3), dark: L[0],
          inside: (k) => {
            for (let q = 0; q < 6; q++) {
              const bx = ox - w * 0.76 + q * (w * 0.28);
              line(k, `M${(bx + w * 0.18).toFixed(1)} ${(y - h * 0.52).toFixed(1)}L${bx.toFixed(1)} ${(y - 1).toFixed(1)}`, rgba(L[3], 0.8), 1.35);
            }
          },
        });
      }
    }, { rim: L[3], rimA: 0.5 });
    return { trunk, canopy };
  }

  // 2. SILVER BIRCH
  if (species === 'birch') {
    const L = LEAF.birch;
    const trunk = sprite(`trunk_birch_${R}_${v}`, [28, 52, 28, 28], ppu, (c) => {
      const lean = v === 1 ? 3.5 : v === 2 ? -3 : 1;
      part(c, `M-10 20C-6 17 -4.5 10 -4 0L${-3.5 + lean} -22L${-11 + lean} -36L${-7 + lean} -37L${-1 + lean} -26L${1 + lean} -42H${4.5 + lean}L${4 + lean} -24L${12 + lean} -35L${15 + lean} -33L${5 + lean} -18L4.5 0C5 10 7 17 12 20C5 21 -4 21 -10 20Z`, '#eae4d7', {
        sh: 2.0, hi: 0.9, ink: 0.9, inkCol: '#564e46', dark: '#b3a898',
        inside: (k) => {
          line(k, `M-3 12H1.5M-2.5 5H2.5M${-2 + lean * 0.4} -3H${2.8 + lean * 0.4}M${-2.5 + lean * 0.7} -12H${2 + lean * 0.7}M${-1 + lean} -21H${3.5 + lean}`, '#463f39', 1.25);
          fill(k, 'M-6 20L-3 15L0 20Z', '#5a5048');
        },
      });
      fill(c, 'M-14 21C-11 16 -8 18 -6 14C-4 19 3 18 6 15C9 19 12 17 15 21Z', '#5a8e46');
    });
    const canopy = sprite(`canopy_birch_${R}_${v}`, [R * 1.9, R * 2.25, R * 1.9, R * 1.3], ppu, (c) => {
      const r = rng(v * 59 + R);
      const clusters = [
        [-0.86, 0.14, 0.44], [0.88, 0.08, 0.42], [-0.46, -0.36, 0.5], [0.54, -0.32, 0.48],
        [0.02, -0.02, 0.54], [-0.62, -0.84, 0.42], [0.56, -0.86, 0.4], [0.02, -1.04, 0.52], [-0.06, 0.42, 0.46],
      ];
      clusters.forEach(([dx, dy, s], i) => {
        const x = dx * R * 1.06, y = dy * R * 1.04, q = s * R * 0.86;
        const col = mix(L[1], L[2], (i / clusters.length) * 0.9);
        part(c, scallop(x, y, q, q * 0.82, 8, r), col, {
          sh: q * 0.26, hi: 0, ink: 0.78, inkCol: dark(L[0], 0.25), dark: L[0],
          inside: (k) => {
            leafDabs(k, x - q * 0.28, y - q * 0.34, q * 0.72, q * 0.56, 12, L[2], r);
            leafDabs(k, x - q * 0.38, y - q * 0.46, q * 0.54, q * 0.4, 9, L[3], r);
          },
        });
      });
    }, { rim: L[3], rimA: 0.55 });
    return { trunk, canopy };
  }

  // 3. WEEPING WILLOW
  if (species === 'willow') {
    const L = LEAF.willow;
    const trunk = sprite(`trunk_willow_${R}_${v}`, [32, 52, 32, 30], ppu, (c) => {
      c.scale(v === 1 ? -1 : 1, 1);
      part(c, 'M-15 20C-9 17 -8 9 -6 -2C-4 -14 -9 -25 -13 -34L-7 -35C-3 -25 -1 -19 1 -16C4 -22 9 -30 16 -36L19 -33C12 -25 8 -15 7 -2C7 10 10 17 17 20C9 21 3 19 -1 22C-6 20 -10 21 -15 20Z', '#694932', {
        sh: 2.6, hi: 0.8, inside: (k) => line(k, 'M-5 17C-3 7 -2 -6 -4 -18M2 18C4 8 3 -4 6 -16', '#3d281c', 1.1),
      });
    });
    const canopy = sprite(`canopy_willow_${R}_${v}`, [R * 2.0, R * 2.15, R * 2.0, R * 1.9], ppu, (c) => {
      const r = rng(v * 97 + R);
      fill(c, scallop(0, R * 0.05, R * 1.24, R * 1.05, 16, r), L[0]);
      for (let i = -7; i <= 7; i++) {
        const tx = i * R * 0.165 + (r() - 0.5) * 3;
        const topY = -R * 0.45 + Math.abs(i) * R * 0.04;
        const len = R * (1.32 - Math.abs(i) * 0.045 + r() * 0.22);
        const sway = (i < 0 ? -1 : 1) * R * 0.13;
        const col = Math.abs(i) % 2 ? L[2] : L[1];
        line(c, `M${tx.toFixed(1)} ${topY.toFixed(1)}Q${(tx + sway).toFixed(1)} ${(topY + len * 0.55).toFixed(1)} ${(tx + sway * 0.6).toFixed(1)} ${(topY + len).toFixed(1)}`, col, 3.6);
        line(c, `M${(tx - 1).toFixed(1)} ${topY.toFixed(1)}Q${(tx + sway - 1).toFixed(1)} ${(topY + len * 0.52).toFixed(1)} ${(tx + sway * 0.55 - 1).toFixed(1)} ${(topY + len * 0.88).toFixed(1)}`, rgba(L[3], 0.78), 1.5);
      }
      for (const [dx, dy, s] of [[-0.68, -0.18, 0.56], [0.68, -0.16, 0.56], [-0.3, -0.58, 0.6], [0.34, -0.56, 0.58], [0, -0.82, 0.58]]) {
        const x = dx * R, y = dy * R, q = s * R * 0.86;
        part(c, scallop(x, y, q, q * 0.76, 9, r), mix(L[1], L[2], 0.55), {
          sh: q * 0.28, hi: 0, ink: 0.75, inkCol: dark(L[0], 0.3), dark: L[0],
          inside: (k) => leafDabs(k, x - q * 0.3, y - q * 0.34, q * 0.68, q * 0.5, 11, L[3], r),
        });
      }
    }, { rim: L[3], rimA: 0.48 });
    return { trunk, canopy };
  }

  // 4. SAVANNA ACACIA (Steppe / Sunforge)
  if (species === 'acacia') {
    const L = LEAF.acacia;
    const trunk = sprite(`trunk_acacia_${R}_${v}`, [34, 52, 34, 28], ppu, (c) => {
      c.scale(v === 1 ? -1 : 1, 1);
      part(c, 'M-13 20C-7 16 -5 9 -4 -2C-4 -14 -12 -24 -22 -34L-17 -37C-9 -29 -3 -22 0 -17C4 -24 12 -30 22 -36L25 -32C15 -24 7 -15 6 -2C6 10 9 17 15 20C6 21 -6 21 -13 20Z', '#5e3d28', {
        sh: 2.4, hi: 0.6, inside: (k) => line(k, 'M-3 18C-1 6 -3 -8 -8 -20M3 16C4 5 5 -6 12 -20', '#382216', 1.1),
      });
    });
    const canopy = sprite(`canopy_acacia_${R}_${v}`, [R * 2.25, R * 1.45, R * 2.25, R * 1.0], ppu, (c) => {
      const r = rng(v * 61 + R);
      const pads = [[-1.08, 0.14, 0.88, 0.34], [1.05, 0.12, 0.86, 0.32], [0, -0.06, 1.15, 0.42], [-0.48, -0.34, 0.72, 0.3], [0.54, -0.3, 0.7, 0.28]];
      fill(c, scallop(0, 0.02 * R, R * 1.75, R * 0.56, 16, r), L[0]);
      pads.forEach(([dx, dy, rx, ry], i) => {
        const x = dx * R, y = dy * R, qx = rx * R, qy = ry * R;
        part(c, scallop(x, y, qx, qy, 10, r), mix(L[1], L[2], i / pads.length), {
          sh: qy * 0.45, hi: 0, ink: 0.8, inkCol: dark(L[0], 0.3), dark: L[0],
          inside: (k) => {
            leafDabs(k, x - qx * 0.25, y - qy * 0.35, qx * 0.7, qy * 0.5, 11, L[2], r);
            leafDabs(k, x - qx * 0.35, y - qy * 0.45, qx * 0.5, qy * 0.38, 7, L[3], r);
          },
        });
      });
    }, { rim: L[3], rimA: 0.5 });
    return { trunk, canopy };
  }

  // 5. COASTAL PALM (Shoals / Atoll)
  if (species === 'palm') {
    const L = LEAF.palm;
    const trunk = sprite(`trunk_palm_${R}_${v}`, [30, 56, 30, 28], ppu, (c) => {
      c.scale(v === 1 ? -1 : 1, 1);
      part(c, 'M-9 20C-5 10 -3 -4 2 -20C5 -30 8 -36 10 -42H15C13 -34 10 -24 7 -12C3 2 2 13 6 20C1 21 -4 21 -9 20Z', '#8a6846', {
        sh: 2.2, hi: 0.7, inside: (k) => {
          for (let y = 14; y >= -34; y -= 7) {
            const cx = (14 - y) * 0.22;
            line(k, `M${(cx - 5).toFixed(1)} ${y}Q${cx.toFixed(1)} ${y + 2} ${(cx + 5).toFixed(1)} ${y - 1}`, '#563e28', 1.15);
          }
        },
      });
    });
    const canopy = sprite(`canopy_palm_${R}_${v}`, [R * 2.1, R * 1.85, R * 2.1, R * 1.35], ppu, (c) => {
      c.scale(v === 1 ? -1 : 1, 1);
      const ox = 11, oy = -R * 0.1;
      const fronds = [
        [-2.75, 1.48], [-2.25, 1.56], [-1.72, 1.32], [-0.95, 1.36], [-0.35, 1.55], [0.22, 1.46], [0.68, 1.25],
      ];
      for (const [ang, mult] of fronds) {
        c.save();
        c.translate(ox, oy);
        c.rotate(ang);
        const len = R * mult;
        part(c, `M0 0Q${(len * 0.48).toFixed(1)} ${(-len * 0.28).toFixed(1)} ${len.toFixed(1)} ${(len * 0.14).toFixed(1)}Q${(len * 0.56).toFixed(1)} ${(len * 0.04).toFixed(1)} 0 4Z`, mix(L[1], L[2], 0.5), {
          sh: 2.2, hi: 0, ink: 0.82, inkCol: dark(L[0], 0.35), dark: L[0],
          inside: (k) => line(k, `M2 1Q${(len * 0.5).toFixed(1)} ${(-len * 0.14).toFixed(1)} ${(len * 0.92).toFixed(1)} ${(len * 0.1).toFixed(1)}`, L[3], 1.35),
        });
        c.restore();
      }
      for (const [cx, cy] of [[ox - 3, oy + 4], [ox + 4, oy + 5], [ox, oy + 7]]) {
        part(c, circleD(cx, cy, 3.6), '#6b4226', { sh: 1.1, hi: 0.4, ink: 0.7 });
      }
    }, { rim: L[3], rimA: 0.48 });
    return { trunk, canopy };
  }

  // 6. VOLCANIC ASHWOOD (Ember / Caldera)
  if (species === 'ash') {
    const L = LEAF.ash;
    const trunk = sprite(`trunk_ash_${R}_${v}`, [30, 50, 30, 28], ppu, (c) => {
      c.scale(v === 1 ? -1 : 1, 1);
      part(c, 'M-13 20C-8 16 -6 9 -5 -4L-11 -26L-18 -38L-12 -39L-4 -27L-1 -41H4L4 -24L13 -37L18 -34L8 -16L6 2C7 11 9 17 15 20C7 21 -6 21 -13 20Z', '#3a2d34', {
        sh: 2.5, hi: 0.6, ink: 0.85,
        inside: (k) => {
          line(k, 'M-1 16C-2 4 -1 -10 -2 -22', '#f05a24', 1.6);
          line(k, 'M-1 16C-2 4 -1 -10 -2 -22', '#ffd166', 0.65);
        },
      });
    });
    const canopy = sprite(`canopy_ash_${R}_${v}`, [R * 1.75, R * 1.9, R * 1.75, R * 1.2], ppu, (c) => {
      const r = rng(v * 67 + R);
      for (const [dx, dy, s] of [[-0.74, 0.14, 0.48], [0.78, 0.08, 0.46], [-0.28, -0.34, 0.54], [0.36, -0.38, 0.52], [0, -0.78, 0.5]]) {
        const x = dx * R, y = dy * R, q = s * R * 0.78;
        part(c, scallop(x, y, q, q * 0.76, 8, r), mix(L[1], L[2], 0.45), {
          sh: q * 0.3, hi: 0, ink: 0.8, dark: L[0],
          inside: (k) => leafDabs(k, x - q * 0.25, y - q * 0.3, q * 0.62, q * 0.48, 8, L[3], r),
        });
      }
    }, { rim: '#ff9a4a', rimA: 0.42 });
    return { trunk, canopy };
  }

  // 7. CRYSTALLINE PRISM-TREE (Prism / Ruins / Cavern)
  if (species === 'crystal_tree') {
    const L = LEAF.crystal;
    const trunk = sprite(`trunk_crys_${R}_${v}`, [28, 52, 28, 28], ppu, (c) => {
      part(c, 'M-11 20L-6 2L-8 -22L-15 -34L-9 -35L-2 -24L1 -40L5 -39L5 -22L13 -34L17 -31L7 -14L6 3L12 20Q0 22 -11 20Z', '#4c4076', {
        sh: 2.5, hi: 0.9, inside: (k) => line(k, 'M-1 16L-2 -26M3 12L4 -18', '#9be8ff', 1.15),
      });
    });
    const canopy = sprite(`canopy_crys_${R}_${v}`, [R * 1.85, R * 2.15, R * 1.85, R * 1.2], ppu, (c) => {
      const shards = [[-0.8, 0.15, 0.45, -0.4], [0.82, 0.1, 0.46, 0.38], [-0.42, -0.4, 0.54, -0.18], [0.46, -0.42, 0.52, 0.22], [0, -0.82, 0.6, 0]];
      shards.forEach(([dx, dy, s, rot], i) => {
        c.save();
        c.translate(dx * R, dy * R);
        c.rotate(rot);
        const w = s * R * 0.66, h = s * R * 1.1;
        const col = i % 2 ? '#7be3ff' : '#c084fc';
        part(c, `M0 ${-h}L${w} ${-h * 0.15}L${w * 0.45} ${h * 0.55}L${-w * 0.45} ${h * 0.55}L${-w} ${-h * 0.15}Z`, col, {
          sh: w * 0.55, hi: 0.9, ink: 0.85, dark: L[0],
          inside: (k) => line(k, `M0 ${-h}L0 ${h * 0.45}M${-w} ${-h * 0.15}L0 ${-h * 0.15}L${w} ${-h * 0.15}`, 'rgba(255,255,255,.72)', 0.9),
        });
        c.restore();
      });
    }, { rim: '#e0f2fe', rimA: 0.6 });
    return { trunk, canopy };
  }

  // 8. ABYSSAL KELP SPIRE (Abyssal Trench)
  if (species === 'kelp_tree') {
    const L = LEAF.kelp;
    const trunk = sprite(`trunk_kelp_${R}_${v}`, [26, 48, 26, 26], ppu, (c) => {
      part(c, 'M-13 20C-9 14 -6 12 -5 4H5C6 12 9 14 14 20Q0 23 -13 20Z', '#3b516e', { sh: 2 });
    });
    const canopy = sprite(`canopy_kelp_${R}_${v}`, [R * 1.65, R * 2.55, R * 1.65, R * 1.3], ppu, (c) => {
      const stalks = [[-0.52, 1.9, -0.2], [0, 2.35, 0.08], [0.48, 1.75, 0.22]];
      for (const [dx, hm, bend] of stalks) {
        const bx = dx * R, topY = R * (0.75 - hm);
        line(c, `M${bx.toFixed(1)} ${(R * 0.75).toFixed(1)}Q${(bx + bend * R).toFixed(1)} ${(topY + hm * R * 0.45).toFixed(1)} ${(bx + bend * R * 0.4).toFixed(1)} ${topY.toFixed(1)}`, INK, 6.4);
        line(c, `M${bx.toFixed(1)} ${(R * 0.75).toFixed(1)}Q${(bx + bend * R).toFixed(1)} ${(topY + hm * R * 0.45).toFixed(1)} ${(bx + bend * R * 0.4).toFixed(1)} ${topY.toFixed(1)}`, L[1], 4.2);
        for (let i = 0; i < 5; i++) {
          const t = i / 4;
          const ly = R * 0.55 - t * hm * R * 0.85;
          const lx = bx + Math.sin(t * Math.PI) * bend * R * 0.6;
          const dir = i % 2 ? 1 : -1;
          part(c, `M${lx.toFixed(1)} ${ly.toFixed(1)}Q${(lx + dir * R * 0.5).toFixed(1)} ${(ly - 8).toFixed(1)} ${(lx + dir * R * 0.65).toFixed(1)} ${(ly - 2).toFixed(1)}Q${(lx + dir * R * 0.35).toFixed(1)} ${(ly + 6).toFixed(1)} ${lx.toFixed(1)} ${ly.toFixed(1)}Z`, mix(L[1], L[2], t), { sh: 1.5, ink: 0.7, dark: L[0] });
        }
        fill(c, circleD(bx + bend * R * 0.4, topY, 4.2), L[3]);
      }
    }, { rim: L[3], rimA: 0.55 });
    return { trunk, canopy };
  }

  // 9. BROADLEAF OAK, AUTUMN MAPLE, WILD BLOSSOM, GOLD & SANCTUM OAK
  const isSanctum = species === 'sanctum_oak';
  const kind = isSanctum ? 'sanctum' : (LEAF[species] ? species : 'oak');
  const L = LEAF[kind];
  const trunk = sprite(`trunk_${kind}_${R}_${v}`, [32, 52, 32, 30], ppu, (c) => {
    c.scale(v === 2 ? -1 : 1, 1);
    const bark = isSanctum ? '#c9c6d6' : kind === 'blossom' ? '#644242' : kind === 'maple' ? '#704934' : '#7d5233';
    const d = v === 1
      ? 'M-16 20C-10 17 -8 11 -7 0L-9 -21L-18 -34L-12 -36L-4 -25L0 -41H5L5 -25L14 -36L19 -33L8 -17L8 2C9 12 11 17 18 20C10 22 4 19 0 22C-4 20 -11 22 -16 20Z'
      : 'M-15 20C-9 18 -7 12 -6.4 2L-7 -20L-15 -34L-10 -34L-3 -24L-1 -40H4L4 -24L12 -36L17 -34L7 -18L7 2C7.6 12 10 17 17 20C10 21 7 19 3 21C0 23 -3 20 -6 22C-9 22 -11 21 -15 20Z';
    part(c, d, bark, {
      sh: 2.8, hi: 0.9,
      inside: (k) => {
        line(k, 'M-3 18C-1 8 -3 -4 -1 -16M2 19C4 8 2 0 3.4 -12M-7 19C-4 12 -5 4 -4.4 -4', isSanctum ? '#7a7594' : '#3f2419', 1.0);
        if (v === 0) line(k, circleD(0.4, -4, 1.9, 2.6), isSanctum ? '#7a7594' : '#3f2419', 0.95);
      },
    });
    fill(c, 'M-17 21C-15 14 -12 17 -10 13C-8 18 -6 17 -4 21ZM5 21C7 16 9 18 12 14C13 18 16 18 18 21Z', isSanctum ? '#7c86b8' : kind === 'maple' ? '#7a9442' : '#4c8f48');
  });
  const canopy = sprite(`canopy_${kind}_${R}_${v}`, [R * 1.95, R * 2.15, R * 1.95, R * 1.4], ppu, (c) => {
    const r = rng(v * 71 + R + kind.length * 13);
    const layouts = [
      [[-0.86, 0.36, 0.56], [0.84, 0.34, 0.54], [0, 0.46, 0.62], [-1.06, -0.1, 0.48], [1.02, -0.14, 0.48], [-0.46, 0.0, 0.62], [0.48, 0.02, 0.6], [-0.66, -0.56, 0.52], [0.64, -0.58, 0.5], [0, -0.36, 0.64], [-0.04, -0.94, 0.54]],
      [[-0.92, 0.28, 0.54], [0.68, 0.38, 0.52], [-0.14, 0.42, 0.58], [-1.04, -0.22, 0.52], [0.82, -0.14, 0.46], [-0.48, -0.16, 0.64], [0.36, -0.06, 0.56], [-0.74, -0.72, 0.5], [0.44, -0.66, 0.48], [-0.16, -0.64, 0.64], [-0.26, -1.08, 0.48]],
      [[-0.72, 0.38, 0.52], [0.76, 0.36, 0.54], [0.02, 0.44, 0.58], [-0.88, -0.14, 0.5], [0.92, -0.18, 0.5], [-0.38, -0.1, 0.58], [0.42, -0.08, 0.58], [-0.52, -0.68, 0.54], [0.54, -0.66, 0.52], [0.02, -0.52, 0.6], [0.04, -1.04, 0.54]],
    ];
    const clumps = layouts[v];
    fill(c, scallop(0, -R * 0.16, R * 1.08, R * 0.96, 14, r), L[0]);
    clumps.forEach(([dx, dy, s], i) => {
      const t = i / (clumps.length - 1);
      const x = dx * R, y = dy * R, q = s * R * 0.84;
      const base = mix(L[1], L[2], t * 0.85);
      part(c, scallop(x, y, q, q * 0.86, 9, r), base, {
        sh: q * 0.34, hi: 0, ink: 0.8, inkCol: dark(L[0], 0.3), dark: mix(L[0], L[1], t * 0.45),
        inside: (k) => {
          leafDabs(k, x + q * 0.2, y + q * 0.35, q * 0.8, q * 0.6, 8, rgba(L[0], 0.5), r);
          leafDabs(k, x - q * 0.34, y - q * 0.38, q * 0.72, q * 0.56, 15, L[2], r);
          leafDabs(k, x - q * 0.42, y - q * 0.52, q * 0.56, q * 0.4, 7 + t * 9, L[3], r);
        },
      });
    });
    if (kind === 'oak' && v === 1) {
      for (let i = 0; i < 6; i++) {
        const a = r() * TAU;
        part(c, circleD(Math.cos(a) * R * 0.76 * r(), Math.sin(a) * R * 0.76 * r() - 3, 1.9), '#e2483a', { sh: 0.7, hi: 0.4, ink: 0.55 });
      }
    } else if (kind === 'blossom') {
      for (let i = 0; i < 12; i++) {
        const a = r() * TAU;
        fill(c, circleD(Math.cos(a) * R * 0.92 * r(), Math.sin(a) * R * 0.84 * r() - 4, 2.3), i % 2 ? '#fff4f8' : '#ffd2e4');
      }
    } else if (isSanctum) {
      for (let i = 0; i < 8; i++) {
        const a = r() * TAU;
        fill(c, starD(Math.cos(a) * R * 0.85 * r(), Math.sin(a) * R * 0.8 * r() - 4, 3.2, 0.35), '#fffbeb');
      }
    }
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
  bush: { box: [26, 28, 26, 12], sh: [16, 5.4], draw: (c, r, v) => {
    const style = v % 4;
    const L = [LEAF.oak, LEAF.blossom, LEAF.teal, LEAF.birch][style];
    const lobes = style === 2
      ? [[-11, -3, 7.6], [11, -3, 7.4], [-4, -6, 8.8], [5, -6, 8.2], [0, -11, 7.4]]
      : style === 3
        ? [[-8, -3, 7.2], [8, -4, 7.8], [0, -5, 8.6], [-4, -10, 6.8], [5, -12, 7.2]]
        : [[-9, -4, 8.2], [9, -4, 7.8], [0, -5, 9.2], [-3.4, -11.5, 7.8], [4.8, -10.5, 7]];
    for (const [x, y, q] of lobes) {
      part(c, scallop(x, y, q, q * 0.8, 8, r), mix(L[1], L[2], -y / 14), {
        sh: 2.6, hi: 0, ink: 0.72, inkCol: dark(L[0], 0.3), dark: L[0],
        inside: (k) => {
          leafDabs(k, x - 2, y - 3, q * 0.8, q * 0.6, 9, L[2], r);
          leafDabs(k, x - 3, y - 4, q * 0.6, q * 0.4, 5, L[3], r);
        },
      });
    }
    if (style === 0) {
      for (const [x, y] of [[-7, -7], [1, -13], [8, -8], [3, -4], [-2, -6]]) { fill(c, circleD(x, y, 1.9), '#fff8e8'); fill(c, circleD(x, y, 0.8), '#f59e0b'); }
    } else if (style === 1) {
      for (const [x, y] of [[-6, -6], [2, -12], [7, -7], [-1, -4], [5, -10]]) { fill(c, circleD(x, y, 1.8), '#fff0f5'); fill(c, circleD(x, y, 0.85), '#f43f5e'); }
    } else if (style === 2) {
      for (const [x, y] of [[-8, -5], [-1, -11], [6, -7], [1, -4], [9, -4]]) { fill(c, circleD(x, y, 1.8), '#60a5fa'); fill(c, circleD(x - 0.4, y - 0.5, 0.75), '#dbeafe'); }
    } else {
      for (const [x, y] of [[-5, -6], [3, -12], [7, -6], [-1, -4]]) { fill(c, circleD(x, y, 1.8), '#fde047'); fill(c, circleD(x, y, 0.7), '#f59e0b'); }
    }
  } },
  fern: { box: [24, 24, 24, 10], sh: [13, 4.2], draw: (c, r, v) => {
    const L = v ? LEAF.willow : LEAF.oak;
    const fronds = [[-0.95, 17], [-0.52, 20], [-0.14, 21], [0.22, 20], [0.58, 19], [0.96, 16]];
    for (const [ang, len] of fronds) {
      c.save(); c.rotate(ang);
      const col = ang < 0 ? L[2] : L[1];
      part(c, `M0 2C-3.6 ${(-len * 0.35).toFixed(1)} -4.2 ${(-len * 0.75).toFixed(1)} 0 ${(-len).toFixed(1)}C4.2 ${(-len * 0.75).toFixed(1)} 3.6 ${(-len * 0.35).toFixed(1)} 0 2Z`, col, {
        sh: 1.2, hi: 0, ink: 0.68, inkCol: dark(L[0], 0.3), dark: L[0],
        inside: (k) => line(k, `M0 1V${(-len * 0.88).toFixed(1)}`, L[3], 1.1),
      });
      c.restore();
    }
    fill(c, circleD(0, 0, 3.2, 2.1), L[0]);
  } },
  wildflower: { box: [24, 20, 24, 10], sh: [11, 3.6], draw: (c, r, v) => {
    const petals = v === 0 ? ['#fb7185', '#fde047', '#fff8e7'] : v === 1 ? ['#c084fc', '#93c5fd', '#f5f3ff'] : ['#facc15', '#fb923c', '#fef9c3'];
    for (let i = -5; i <= 5; i++) {
      const bx = i * 2.5 + (r() - 0.5) * 2;
      const h = 7 + r() * 8;
      const tipX = bx + i * 0.9;
      line(c, `M${bx.toFixed(1)} 2Q${(bx + i * 0.4).toFixed(1)} ${(-h * 0.55).toFixed(1)} ${tipX.toFixed(1)} ${(-h).toFixed(1)}`, i % 2 ? '#3d7c42' : '#65a84c', 1.65);
    }
    const blooms = [[-9, -7], [-3, -12], [2, -8], [8, -11], [11, -5], [-5, -5], [5, -5]];
    blooms.forEach(([x, y], idx) => {
      fill(c, circleD(x, y, 2.2), petals[idx % petals.length]);
      fill(c, circleD(x, y, 0.9), '#fffbeb');
    });
  } },
  bramble: { box: [28, 28, 28, 12], sh: [18, 5.8], draw: (c, r, v) => {
    const L = v ? LEAF.pine : LEAF.oak;
    for (const [x, y, q] of [[-12, -3, 8.2], [12, -3, 8], [-4, -4, 9.4], [5, -4, 9], [-8, -10, 7.6], [1, -13, 8.2], [8, -10, 7.2]]) {
      part(c, scallop(x, y, q, q * 0.78, 8, r), mix(L[0], L[2], 0.25 - y / 22), {
        sh: 2.2, hi: 0, ink: 0.72, inkCol: dark(L[0], 0.35), dark: L[0],
        inside: (k) => leafDabs(k, x - 2, y - 3, q * 0.72, q * 0.54, 7, L[3], r),
      });
    }
    for (const [x, y] of [[-10, -8], [2, -14], [9, -7], [-2, -6]]) fill(c, circleD(x, y, 1.6), v ? '#a78bfa' : '#f43f5e');
  } },
  reeds: { box: [22, 32, 22, 10], sh: [12, 4], draw: (c) => {
    const stalks = [[-8, 20, -12], [-4, 26, -6], [0, 28, 1], [4, 24, 7], [8, 19, 12]];
    for (const [x, h, tx] of stalks) {
      line(c, `M${x} 3Q${(x + tx) * 0.5} ${-h * 0.5} ${tx} ${-h}`, '#2d6847', 2.1);
      line(c, `M${x} 3Q${(x + tx) * 0.5} ${-h * 0.5} ${tx} ${-h}`, '#7ab660', 0.9);
    }
    for (const [tx, h] of [[-6, 22], [1, 25], [7, 20]]) {
      part(c, `M${tx - 2} ${-h + 5}C${tx - 2} ${-h - 2} ${tx + 2} ${-h - 2} ${tx + 2} ${-h + 5}Z`, '#6f4228', { sh: 0.8, ink: 0.55 });
    }
  } },
  mushroom_log: { box: [24, 20, 24, 10], sh: [16, 5], draw: (c) => {
    part(c, 'M-15 3C-14 -3 -11 -7 -7 -7H11C14 -7 16 -3 15 3Q0 7 -15 3Z', '#6e4930', {
      sh: 2.2, ink: 0.8, inside: (k) => line(k, 'M-10 -3H8M-8 1H11', '#3f2419', 1.0),
    });
    fill(c, 'M-11 -6C-6 -9 2 -9 7 -6C4 -3 -6 -3 -11 -6Z', '#589c4c');
    for (const [mx, my, cap] of [[-8, -8, '#ef4444'], [-3, -10, '#f97316'], [6, -7, '#f8fafc']]) {
      fill(c, `M${mx - 1.2} ${my + 4}V${my}H${mx + 1.2}V${my + 4}Z`, '#f5ebd6');
      part(c, `M${mx - 4} ${my}C${mx - 4} ${my - 4.5} ${mx + 4} ${my - 4.5} ${mx + 4} ${my}Z`, cap, { sh: 0.8, ink: 0.5 });
      fill(c, circleD(mx - 1.2, my - 1.8, 0.7), '#fff');
      fill(c, circleD(mx + 1.4, my - 1.2, 0.6), '#fff');
    }
  } },
  ember_bracken: { box: [24, 22, 24, 10], sh: [13, 4.4], draw: (c, r, v) => {
    for (const [ang, len] of [[-0.9, 15], [-0.4, 18], [0.1, 19], [0.55, 17], [0.95, 14]]) {
      c.save(); c.rotate(ang);
      part(c, `M0 2C-3 ${(-len * 0.4).toFixed(1)} -3.2 ${(-len * 0.8).toFixed(1)} 0 ${(-len).toFixed(1)}C3.2 ${(-len * 0.8).toFixed(1)} 3 ${(-len * 0.4).toFixed(1)} 0 2Z`, v ? '#523438' : '#643832', {
        sh: 1.2, ink: 0.65, inside: (k) => line(k, `M0 1V${(-len * 0.8).toFixed(1)}`, '#f97316', 0.9),
      });
      c.restore();
    }
  } },
  glow_shroom: { box: [22, 26, 22, 10], sh: [14, 4.4], draw: (c, r, v) => {
    const cap = v ? '#38bdf8' : '#34d399';
    const hi = v ? '#bae6fd' : '#a7f3d0';
    part(c, 'M-12 4L-9 -2H9L12 4Q0 7 -12 4Z', '#3b4a4e', { sh: 1.2 });
    for (const [mx, my, rad, h] of [[-7, -10, 6.2, 11], [6, -8, 5.2, 9], [0, -16, 7.8, 17]]) {
      fill(c, `M${mx - 1.6} ${my + h}V${my}H${mx + 1.6}V${my + h}Z`, '#cbd5e1');
      part(c, `M${mx - rad} ${my}C${mx - rad} ${my - rad * 1.1} ${mx + rad} ${my - rad * 1.1} ${mx + rad} ${my}Z`, cap, { sh: 1.2, ink: 0.65 });
      fill(c, circleD(mx - rad * 0.3, my - rad * 0.45, 1.3), hi);
      fill(c, circleD(mx + rad * 0.25, my - rad * 0.28, 0.9), '#ffffff');
    }
  } },
  prairie_tuft: { box: [24, 22, 24, 10], sh: [12, 3.8], draw: (c, r, v) => {
    const col = v ? '#d4a246' : '#c28a38';
    for (let i = -5; i <= 5; i++) {
      const bx = i * 2.4;
      const h = 9 + Math.abs(5 - Math.abs(i)) * 1.7 + r() * 4;
      line(c, `M${bx.toFixed(1)} 2Q${(bx + i * 0.9).toFixed(1)} ${(-h * 0.5).toFixed(1)} ${(bx + i * 1.6).toFixed(1)} ${(-h).toFixed(1)}`, i % 2 ? col : '#f0ca6e', 1.8);
    }
    if (v === 0) for (const [x, y] of [[-6, -10], [2, -13], [8, -8]]) fill(c, circleD(x, y, 2), '#fb923c');
  } },
  kelp_frond: { box: [22, 32, 22, 10], sh: [12, 4], draw: (c, r, v) => {
    const col = v ? '#2dd4bf' : '#38bdf8';
    for (const [x, h, bend] of [[-6, 22, -4], [0, 27, 3], [6, 20, 5]]) {
      line(c, `M${x} 3Q${x + bend} ${-h * 0.45} ${x - bend * 0.4} ${-h}`, '#0f3d4c', 4.2);
      line(c, `M${x} 3Q${x + bend} ${-h * 0.45} ${x - bend * 0.4} ${-h}`, col, 2.3);
      fill(c, circleD(x - bend * 0.4, -h, 2.1), '#e0f2fe');
    }
  } },
  prism_fern: { box: [24, 24, 24, 10], sh: [13, 4.2], draw: (c, r, v) => {
    const col = v ? '#c084fc' : '#67e8f9';
    for (const [ang, len] of [[-0.9, 16], [-0.45, 20], [0.05, 21], [0.5, 19], [0.92, 15]]) {
      c.save(); c.rotate(ang);
      part(c, `M0 2L-3.2 ${(-len * 0.55).toFixed(1)}L0 ${(-len).toFixed(1)}L3.2 ${(-len * 0.55).toFixed(1)}Z`, col, {
        sh: 1.2, ink: 0.7, dark: '#3b2470',
        inside: (k) => line(k, `M0 1V${(-len * 0.85).toFixed(1)}`, '#ffffff', 0.9),
      });
      c.restore();
    }
  } },
  frost_scrub: { box: [24, 22, 24, 10], sh: [14, 4.5], draw: (c, r, v) => {
    const L = v ? LEAF.wind_pine : ['#4c626e', '#76929e', '#a4bcc2', '#e2f0f2'];
    for (const [x, y, q] of [[-9, -3, 7.2], [9, -3, 7], [0, -5, 8.4], [-3, -10, 6.8], [4, -10, 6.4]]) {
      part(c, scallop(x, y, q, q * 0.74, 8, r), mix(L[1], L[2], -y / 14), { sh: 2, hi: 0, ink: 0.72, dark: L[0] });
    }
    for (const [x, y] of [[-6, -7], [1, -11], [6, -6]]) fill(c, circleD(x, y, 1.5), '#e0f2fe');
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

export function rockSprite(p, ppu, style = 'default') {
  const R = p.r;
  const v = Math.abs(Math.round(p.x + p.y)) % 3;
  const key = style === 'default' ? `rock${R}${v}` : `rock_${style}_${R}_${v}`;
  return sprite(key, [R * 1.4, R * 1.5, R * 1.4, R * 0.9], ppu, (c) => {
    const s = R / 30;
    c.scale(v === 1 ? -s : s, s);
    const isBasalt = style === 'basalt';
    const isPrism = style === 'prism';
    const isTrench = style === 'trench';
    const col = isBasalt
      ? ['#3e3138', '#4a3a40', '#332830'][v]
      : isPrism
        ? ['#5d547c', '#514970', '#685f8c'][v]
        : isTrench
          ? ['#385272', '#2f4768', '#415e7f'][v]
          : ['#a08a74', '#94867e', '#ab9270'][v];
    part(c, 'M-30 10L-32 -6L-24 -22L-10 -34L6 -36L20 -26L30 -8L30 12L16 20L-8 21L-24 18Z', col, {
      sh: 6, hi: 1.4,
      inside: (k) => {
        fill(k, 'M-24 -22L-10 -34L6 -36L2 -20L-14 -12Z', light(col, isBasalt ? 0.24 : 0.36));
        fill(k, 'M6 -36L20 -26L12 -14L2 -20Z', light(col, isBasalt ? 0.12 : 0.18));
        fill(k, 'M2 -20L12 -14L16 20L30 14V-10L20 -27Z', dark(col, isBasalt ? 0.38 : 0.26));
        fill(k, 'M-14 -12L2 -20L12 -14L10 4L-8 8Z', light(col, 0.06));
        line(k, 'M-24 -22L-14 -12L2 -20L6 -36M2 -20L12 -14L20 -27M-14 -12L-8 8L10 4L12 -14M-8 8L-10 22M10 4L16 21M-14 -12L-32 -5', dark(col, 0.55), 1.15);
        line(k, 'M-24 2L-18 -2L-19 6M20 -4L23 2L20 8', dark(col, 0.68), 1.2);
        if (isBasalt) {
          // Faint heated ember fissures instead of bright moss/gold
          line(k, 'M-12 6L-4 2L4 6M10 -12L15 -6', '#f05a24', 1.35);
          line(k, 'M-10 5L-4 2.3L2 5', '#ffc45c', 0.65);
        } else if (isPrism) {
          for (const [x, y] of [[-18, 10], [16, 2], [-3, -4]]) {
            fill(k, gemD(x, y, 2, 2.8), '#9be8ff');
            fill(k, gemD(x - 0.4, y - 0.6, 0.8, 1.2), '#ffffff');
          }
        } else if (isTrench) {
          for (const [x, y] of [[-17, 9], [15, 2], [-2, -3]]) {
            fill(k, gemD(x, y, 2.1, 2.7), '#67e8f9');
            fill(k, gemD(x - 0.4, y - 0.6, 0.8, 1.2), '#e0f2fe');
          }
        } else {
          for (const [x, y] of [[-20, 12], [18, 4], [-3, -2]]) {
            fill(k, gemD(x, y, 2, 2.8), '#ffbe4a');
            fill(k, gemD(x - 0.4, y - 0.6, 0.8, 1.2), '#fff3c4');
          }
        }
      },
    });
    if (isBasalt) {
      // Charred volcanic slag ridge cap & dark obsidian rubble (no green moss or grass)
      part(c, 'M-24 -22C-20 -30 -14 -31 -10 -35C-4 -37 2 -38 6 -36C6 -32 1 -33 0 -29C-4 -30 -5 -26 -9 -27C-12 -22 -17 -25 -19 -20Z', '#281e26', { sh: 1.4, ink: 0.8, inkCol: '#140c16' });
      part(c, 'M-34 21L-31 12L-24 11L-19 18L-21 22ZM18 23L21 14L29 13L33 21Z', dark(col, 0.16), { sh: 2 });
    } else if (isPrism) {
      part(c, 'M-24 -22C-20 -30 -14 -31 -10 -35C-4 -37 2 -38 6 -36C6 -32 1 -33 0 -29C-4 -30 -5 -26 -9 -27C-12 -22 -17 -25 -19 -20Z', '#473e6c', { sh: 1.4, ink: 0.7, inkCol: '#241d42' });
      part(c, 'M-34 21L-31 12L-24 11L-19 18L-21 22ZM18 23L21 14L29 13L33 21Z', dark(col, 0.1), { sh: 2 });
    } else if (isTrench) {
      // Deep-sea teal kelp-algae ridge cap & submerged slate rubble (no meadow grass)
      part(c, 'M-24 -22C-20 -30 -14 -31 -10 -35C-4 -37 2 -38 6 -36C6 -32 1 -33 0 -29C-4 -30 -5 -26 -9 -27C-12 -22 -17 -25 -19 -20Z', '#266d78', { sh: 1.4, ink: 0.7, inkCol: '#143342' });
      part(c, 'M-34 21L-31 12L-24 11L-19 18L-21 22ZM18 23L21 14L29 13L33 21Z', dark(col, 0.14), { sh: 2 });
    } else {
      part(c, 'M-24 -22C-20 -30 -14 -31 -10 -35C-4 -37 2 -38 6 -36C6 -32 1 -33 0 -29C-4 -30 -5 -26 -9 -27C-12 -22 -17 -25 -19 -20Z', '#7fa04a', { sh: 1.6, ink: 0.7, inkCol: '#33502c' });
      part(c, 'M-34 21L-31 12L-24 11L-19 18L-21 22ZM18 23L21 14L29 13L33 21Z', dark(col, 0.08), { sh: 2 });
      fill(c, 'M-20 23L-18 15L-15 21L-12 14L-10 22ZM6 23L9 16L11 21L14 15L16 23Z', '#7f8a42');
    }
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
      prism: '#5b4ca0', sanctum: '#5a638f', convergence: '#3c3468',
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
export function bridgeSprites(b, ppu, theme = 'meadow', element = '') {
  const { w, h } = b;
  const style = resolveBridgeStyle(theme, element);
  if (style !== 'timber') {
    const deck = sprite(`deck_${style}_${theme}_${w}x${h}`, [24, 34, w + 24, h + 26], ppu, (c) => {
      paintPassageBridge(c, w, h, true, theme, element);
    }, null);
    const front = sprite(`rail_${style}_${theme}_${w}`, [24, 34, w + 24, 14], ppu, (c) => {
      drawPassageRailHoriz(c, w, 0, style, theme);
    }, null);
    return { deck, front };
  }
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

// --- Walkable Passages (Bridge, Ramp, Causeway, Archway, Sandbar) -----------------
function resolveBridgeStyle(theme = 'meadow', element = '') {
  if (theme === 'sanctum' || theme === 'prism' || theme === 'ruins' || element === 'aether' || element === 'prism') {
    return 'aether';
  }
  if (theme === 'caldera' || theme === 'ember' || element === 'fire') {
    return 'obsidian';
  }
  if (theme === 'trench' || theme === 'cavern' || theme === 'quarry') {
    return 'stone';
  }
  return 'timber';
}

function passageStonePalette(theme) {
  if (theme === 'ember' || theme === 'caldera') {
    return { slab: '#5e4e50', slabHi: '#7d6869', slabDk: '#3c3036', curb: '#4c3d43', mortar: '#211620', accent: '#f08a3e' };
  }
  if (theme === 'ruins' || theme === 'prism' || theme === 'sanctum') {
    return { slab: '#706896', slabHi: '#948cbd', slabDk: '#4a436e', curb: '#595182', mortar: '#251f42', accent: '#9be8ff' };
  }
  if (theme === 'trench') {
    return { slab: '#5f738f', slabHi: '#8098b5', slabDk: '#3d4f6b', curb: '#4c607d', mortar: '#1b2840', accent: '#7cd8e6' };
  }
  if (theme === 'cavern') {
    return { slab: '#68736d', slabHi: '#88948c', slabDk: '#47524f', curb: '#55615c', mortar: '#232a29', accent: '#7ad8b4' };
  }
  if (theme === 'quarry') {
    return { slab: '#998874', slabHi: '#baa892', slabDk: '#706153', curb: '#80705f', mortar: '#3d332d', accent: '#dfb972' };
  }
  if (theme === 'shoals' || theme === 'river') {
    return { slab: '#b5b8ab', slabHi: '#d4d6c8', slabDk: '#838c8a', curb: '#8e9c9b', mortar: '#3b4c54', accent: '#8ad4dc' };
  }
  if (theme === 'crags') {
    return { slab: '#b8c0be', slabHi: '#d6deda', slabDk: '#8a9496', curb: '#96a2a4', mortar: '#434d54', accent: '#cfe8dc' };
  }
  return { slab: '#c4b69b', slabHi: '#dfd2b8', slabDk: '#998b74', curb: '#a69882', mortar: '#52473d', accent: '#e0c078' };
}

function drawAetherCrystalPillar(c, x, y, tall = true) {
  const h = tall ? 20 : 14;
  const cw = tall ? 4.4 : 3.4;
  // Dark slate-violet pillar body
  part(c, `M${x - cw} ${y + 4}V${y - h}H${x + cw}V${y + 4}Z`, '#36305c', {
    sh: 1.5, hi: 0.6, ink: 1,
    inside: (k) => {
      line(k, `M${x - cw} ${y - h + 3}H${x + cw}`, '#e2be68', 1.6);
      line(k, `M${x - cw} ${y - 2}H${x + cw}`, '#d4ac54', 1.2);
    },
  });
  // Gold collar & faceted prism/aether crystal finial
  part(c, `M${x - cw - 1} ${y - h}H${x + cw + 1}V${y - h - 2.6}H${x - cw - 1}Z`, '#dfb964', { sh: 0.7, hi: 0.5, ink: 0.85 });
  const tipH = tall ? 11 : 7.5;
  part(c, `M${x - cw + 0.6} ${y - h - 2.4}L${x - cw * 0.9} ${y - h - tipH * 0.6}L${x} ${y - h - tipH}L${x + cw * 0.9} ${y - h - tipH * 0.6}L${x + cw - 0.6} ${y - h - 2.4}Z`, '#8ee8ff', {
    sh: 1.2, hi: 0.7, light: '#ffffff', dark: '#5e46b5', ink: 0.9,
    inside: (k) => {
      fill(k, `M${x} ${y - h - tipH}L${x - cw * 0.9} ${y - h - tipH * 0.6}L${x - 0.4} ${y - h - 2.4}Z`, 'rgba(255,255,255,0.52)');
      line(k, `M${x} ${y - h - tipH}V${y - h - 2.4}`, 'rgba(255,255,255,0.75)', 0.75);
    },
  });
}

function drawObsidianBollard(c, x, y, large = true) {
  const bw = large ? 4.4 : 3.5;
  const bh = large ? 17 : 13;
  // Scorched forged-iron bollard post
  part(c, `M${x - bw} ${y + 4}L${x - bw * 0.85} ${y - bh}L${x} ${y - bh - 2.4}L${x + bw * 0.85} ${y - bh}L${x + bw} ${y + 4}Z`, '#332931', {
    sh: 1.6, hi: 0.6, ink: 1.05,
    inside: (k) => {
      line(k, `M${x - bw} ${y - bh + 4}H${x + bw}`, '#665359', 1.3);
      line(k, `M${x - bw} ${y - 2}H${x + bw}`, '#54434a', 1.1);
    },
  });
  // Recessed glowing ember lantern core
  const ey = y - bh + 5.5;
  part(c, `M${x - bw * 0.55} ${ey - 2.6}H${x + bw * 0.55}V${ey + 2.8}H${x - bw * 0.55}Z`, '#ff6a22', {
    sh: 0, hi: 0, ink: 0.75, inkCol: '#1b0f18',
    inside: (k) => {
      fill(k, circleD(x, ey, bw * 0.34, 1.8), '#ffd974');
    },
  });
}

function drawPassageRailHoriz(c, w, y, style = 'timber', theme = 'meadow') {
  if (style === 'aether') {
    // Sleek dark slate-violet & gold-inlaid arcane stone rail with glowing rune trim
    part(c, `M3 ${y - 12}H${w - 3}V${y - 4.5}H3Z`, '#2f2a54', {
      sh: 1.4, hi: 0.5, ink: 1.05,
      inside: (k) => {
        // Gold top inlay band
        fill(k, `M3 ${y - 12}H${w - 3}V${y - 9.6}H3Z`, '#dfc06d');
        line(k, `M4 ${y - 11.4}H${w - 4}`, '#fff2be', 0.75);
        // Faint glowing cyan-violet rune trim along lower rail
        k.save();
        k.strokeStyle = 'rgba(138, 232, 255, 0.78)';
        k.lineWidth = 1.2;
        k.setLineDash([7, 6]);
        k.beginPath();
        k.moveTo(10, y - 6.8);
        k.lineTo(w - 10, y - 6.8);
        k.stroke();
        k.restore();
      },
    });
    const n = Math.max(1, Math.min(5, Math.round(w / 72)));
    for (let i = 0; i <= n; i++) {
      const x = 3 + (i * (w - 6)) / n;
      drawAetherCrystalPillar(c, x, y, i === 0 || i === n);
    }
    return;
  }

  if (style === 'obsidian') {
    // Heavy forged-iron double rail & ember-lit bollards
    const n = Math.max(2, Math.min(7, Math.round(w / 46)));
    for (let i = 0; i < n; i++) {
      const x0 = 4 + (i * (w - 8)) / n;
      const x1 = 4 + ((i + 1) * (w - 8)) / n;
      for (const dy of [-13, -7]) {
        const d = `M${x0} ${y + dy}Q${(x0 + x1) * 0.5} ${y + dy + 2.4} ${x1} ${y + dy}`;
        line(c, d, INK, 4.1);
        line(c, d, '#4b3e46', 2.2);
        line(c, d, '#7a6870', 0.8);
      }
    }
    for (let i = 0; i <= n; i++) {
      const x = 4 + (i * (w - 8)) / n;
      drawObsidianBollard(c, x, y, i === 0 || i === n);
    }
    return;
  }

  if (style === 'stone') {
    // Low weathered carved stone parapet wall with beveled capstones & corner piers
    const pal = passageStonePalette(theme);
    const n = Math.max(2, Math.min(8, Math.round(w / 32)));
    part(c, `M2 ${y - 12}H${w - 2}V${y + 2}H2Z`, pal.curb, {
      sh: 1.8, hi: 0.6, ink: 1.1,
      inside: (k) => {
        fill(k, `M2 ${y - 12}H${w - 2}V${y - 8.5}H2Z`, pal.slabHi);
        line(k, `M2 ${y - 8.5}H${w - 2}`, rgba(pal.mortar, 0.72), 1);
        for (let i = 1; i < n; i++) {
          const sx = 2 + (i * (w - 4)) / n;
          line(k, `M${sx} ${y - 12}V${y + 2}`, rgba(pal.mortar, 0.68), 1.1);
        }
      },
    });
    const piers = w > 150 ? [3, w * 0.5, w - 3] : [3, w - 3];
    for (const px of piers) {
      part(c, `M${px - 4.8} ${y + 3}V${y - 15}H${px + 4.8}V${y + 3}Z`, pal.slab, { sh: 1.6, hi: 0.6, ink: 1.05 });
      part(c, `M${px - 5.6} ${y - 14.5}H${px + 5.6}V${y - 17.6}H${px - 5.6}Z`, pal.slabHi, { sh: 0.9, hi: 0.5, ink: 0.95 });
    }
    return;
  }

  // Classic warm timber plank bridge railing
  const n = Math.max(2, Math.min(8, Math.round(w / 34)));
  for (let i = 0; i < n; i++) {
    const x0 = 3 + (i * (w - 6)) / n;
    const x1 = 3 + ((i + 1) * (w - 6)) / n;
    for (const dy of [-14, -7]) {
      const d = `M${x0} ${y + dy}L${x1} ${y + dy}`;
      line(c, d, INK, 3.6);
      line(c, d, '#cfa56c', 1.9);
    }
  }
  for (let i = 0; i <= n; i++) {
    const x = 3 + (i * (w - 6)) / n;
    part(c, `M${x - 2.8} ${y + 4}V${y - 17}L${x} ${y - 20}L${x + 2.8} ${y - 17}V${y + 4}Z`, '#7d5233', {
      sh: 1.6, inside: (k) => line(k, `M${x - 3.2} ${y - 12}H${x + 3.2}`, '#c9a05a', 1.5),
    });
  }
}

function drawPassageRailVert(c, x, h, style = 'timber', theme = 'meadow') {
  if (style === 'aether') {
    part(c, `M${x - 4.2} 3H${x + 4.2}V${h - 3}H${x - 4.2}Z`, '#302b56', {
      sh: 1.2, hi: 0.5, ink: 1,
      inside: (k) => {
        line(k, `M${x - 1.8} 4V${h - 4}`, '#dfc06d', 1.5);
        k.save();
        k.strokeStyle = 'rgba(138, 232, 255, 0.78)';
        k.lineWidth = 1.1;
        k.setLineDash([7, 6]);
        k.beginPath();
        k.moveTo(x + 1.4, 8);
        k.lineTo(x + 1.4, h - 8);
        k.stroke();
        k.restore();
      },
    });
    const n = Math.max(1, Math.min(4, Math.round(h / 80)));
    for (let i = 0; i <= n; i++) {
      const y = 6 + (i * (h - 12)) / n;
      drawAetherCrystalPillar(c, x, y, i === 0 || i === n);
    }
    return;
  }

  if (style === 'obsidian') {
    part(c, `M${x - 3.8} 3H${x + 3.8}V${h - 3}H${x - 3.8}Z`, '#362c34', {
      sh: 1.2, hi: 0.5, ink: 1.05,
      inside: (k) => line(k, `M${x - 1.2} 4V${h - 4}`, '#66545a', 1.2),
    });
    const n = Math.max(2, Math.min(6, Math.round(h / 52)));
    for (let i = 0; i <= n; i++) {
      const y = 6 + (i * (h - 12)) / n;
      drawObsidianBollard(c, x, y, i === 0 || i === n);
    }
    return;
  }

  if (style === 'stone') {
    const pal = passageStonePalette(theme);
    part(c, `M${x - 4.4} 2H${x + 4.4}V${h - 2}H${x - 4.4}Z`, pal.curb, {
      sh: 1.4, hi: 0.6, ink: 1.05,
      inside: (k) => {
        fill(k, `M${x - 3.4} 2H${x - 0.6}V${h - 2}H${x - 3.4}Z`, pal.slabHi);
        for (let y = 18; y < h - 10; y += 20) line(k, `M${x - 4.4} ${y}H${x + 4.4}`, rgba(pal.mortar, 0.68), 1);
      },
    });
    const piers = h > 150 ? [5, h * 0.5, h - 5] : [5, h - 5];
    for (const py of piers) {
      part(c, `M${x - 5.4} ${py - 5}H${x + 5.4}V${py + 5}H${x - 5.4}Z`, pal.slabHi, { sh: 1.2, hi: 0.5, ink: 1 });
    }
    return;
  }

  // Classic warm timber vertical rail
  const n = Math.max(2, Math.min(8, Math.round(h / 34)));
  line(c, `M${x} 4V${h - 4}`, INK, 4.4);
  line(c, `M${x} 4V${h - 4}`, '#cfa56c', 2.4);
  for (let i = 0; i <= n; i++) {
    const y = 4 + (i * (h - 8)) / n;
    part(c, `M${x - 3.6} ${y - 3.6}H${x + 3.6}V${y + 3.6}H${x - 3.6}Z`, '#7d5233', { sh: 1.2, hi: 0.6, ink: 1 });
    fill(c, circleD(x, y, 1.3), '#d8b474');
  }
}

function paintPassageBridge(c, w, h, horiz, theme = 'meadow', element = '') {
  const style = resolveBridgeStyle(theme, element);
  const r = rng(Math.round(w * 31 + h * 17 + 9));

  if (style === 'aether') {
    // Sleek dark slate-violet & gold-inlaid Aether / Prism Stone Bridge (no wood!)
    if (horiz) {
      for (const ax of [-10, w - 2]) {
        part(c, `M${ax} -4H${ax + 12}V${h + 4}H${ax}Z`, '#3c3666', {
          sh: 2, hi: 0.6, ink: 1.1,
          inside: (k) => {
            line(k, `M${ax + 6} -2V${h + 2}`, '#dfc06d', 1.3);
            fill(k, gemD(ax + 6, h * 0.5, 2.6, 4), '#9be8ff');
          },
        });
      }
    } else {
      for (const ay of [-10, h - 2]) {
        part(c, `M-4 ${ay}H${w + 4}V${ay + 12}H-4Z`, '#3c3666', {
          sh: 2, hi: 0.6, ink: 1.1,
          inside: (k) => {
            line(k, `M-2 ${ay + 6}H${w + 2}`, '#dfc06d', 1.3);
            fill(k, gemD(w * 0.5, ay + 6, 4, 2.6), '#9be8ff');
          },
        });
      }
    }

    part(c, `M0 0H${w}V${h}H0Z`, '#2f2a52', {
      sh: 1.8, hi: 0.6, ink: 1.3,
      inside: (k) => {
        const slabs = ['#2b264c', '#35305c', '#3c3668', '#272245'];
        const step = 18;
        if (horiz) {
          for (let x = 0; x < w; x += step) {
            const sw = Math.min(step, w - x);
            k.fillStyle = slabs[(r() * slabs.length) | 0];
            k.fillRect(x + 0.5, 2, sw - 1, h - 4);
            k.strokeStyle = 'rgba(20, 16, 42, 0.72)';
            k.lineWidth = 1;
            k.strokeRect(x + 0.5, 2, sw - 1, h - 4);
            k.fillStyle = 'rgba(130, 126, 186, 0.16)';
            k.fillRect(x + 1.5, 3, sw - 3, 2);
          }
          // Gold inlay side trims + central faint glowing rune channel
          line(k, `M2 8.5H${w - 2}M2 ${h - 8.5}H${w - 2}`, '#d8b562', 1.8);
          line(k, `M2 7.8H${w - 2}M2 ${h - 9.2}H${w - 2}`, 'rgba(255, 244, 198, 0.55)', 0.7);
          line(k, `M6 ${h * 0.5}H${w - 6}`, 'rgba(126, 224, 255, 0.34)', 2.4);
          line(k, `M6 ${h * 0.5}H${w - 6}`, 'rgba(206, 182, 255, 0.68)', 1);
          for (let x = 22; x < w - 16; x += 34) {
            fill(k, gemD(x, h * 0.5, 4.4, 3), '#dfc06d');
            fill(k, gemD(x, h * 0.5, 2.5, 1.7), '#9be8ff');
          }
        } else {
          for (let y = 0; y < h; y += step) {
            const sh = Math.min(step, h - y);
            k.fillStyle = slabs[(r() * slabs.length) | 0];
            k.fillRect(2, y + 0.5, w - 4, sh - 1);
            k.strokeStyle = 'rgba(20, 16, 42, 0.72)';
            k.lineWidth = 1;
            k.strokeRect(2, y + 0.5, w - 4, sh - 1);
            k.fillStyle = 'rgba(130, 126, 186, 0.16)';
            k.fillRect(3, y + 1.5, w - 6, 2);
          }
          line(k, `M9.5 2V${h - 2}M${w - 9.5} 2V${h - 2}`, '#d8b562', 1.8);
          line(k, `M8.8 2V${h - 2}M${w - 10.2} 2V${h - 2}`, 'rgba(255, 244, 198, 0.55)', 0.7);
          line(k, `M${w * 0.5} 6V${h - 6}`, 'rgba(126, 224, 255, 0.34)', 2.4);
          line(k, `M${w * 0.5} 6V${h - 6}`, 'rgba(206, 182, 255, 0.68)', 1);
          for (let y = 22; y < h - 16; y += 34) {
            fill(k, gemD(w * 0.5, y, 3, 4.4), '#dfc06d');
            fill(k, gemD(w * 0.5, y, 1.7, 2.5), '#9be8ff');
          }
        }
      },
    });

    if (horiz) {
      drawPassageRailHoriz(c, w, 2, 'aether', theme);
    } else {
      drawPassageRailVert(c, 3, h, 'aether', theme);
      drawPassageRailVert(c, w - 3, h, 'aether', theme);
    }
    return;
  }

  if (style === 'obsidian') {
    // Scorched dark Obsidian / Basalt Stone Bridge with ember-lit iron bollards
    if (horiz) {
      for (const ax of [-10, w - 2]) {
        part(c, `M${ax} -4H${ax + 12}V${h + 4}H${ax}Z`, '#2e232b', {
          sh: 2.2, hi: 0.5, ink: 1.15,
          inside: (k) => {
            for (let y = 2; y < h; y += 11) line(k, `M${ax} ${y}H${ax + 12}`, '#140c16', 1.1);
            line(k, `M${ax + 6} -2V${h + 2}`, '#5a464e', 1.4);
          },
        });
      }
    } else {
      for (const ay of [-10, h - 2]) {
        part(c, `M-4 ${ay}H${w + 4}V${ay + 12}H-4Z`, '#2e232b', {
          sh: 2.2, hi: 0.5, ink: 1.15,
          inside: (k) => {
            for (let x = 2; x < w; x += 11) line(k, `M${x} ${ay}V${ay + 12}`, '#140c16', 1.1);
            line(k, `M-2 ${ay + 6}H${w + 2}`, '#5a464e', 1.4);
          },
        });
      }
    }

    part(c, `M0 0H${w}V${h}H0Z`, '#332830', {
      sh: 2, hi: 0.5, ink: 1.3,
      inside: (k) => {
        const blocks = ['#2b2029', '#382c34', '#43343b', '#31252e'];
        const tile = 16;
        for (let row = 0, y = 0; y < h; y += tile, row++) {
          const off = (row & 1) ? tile * 0.5 : 0;
          for (let x = -off; x < w; x += tile) {
            k.fillStyle = blocks[(r() * blocks.length) | 0];
            k.fillRect(x + 0.6, y + 0.6, tile - 1.2, tile - 1.2);
            k.strokeStyle = 'rgba(18, 10, 20, 0.8)';
            k.lineWidth = 1.05;
            k.strokeRect(x + 0.6, y + 0.6, tile - 1.2, tile - 1.2);
            k.fillStyle = 'rgba(130, 102, 108, 0.16)';
            k.fillRect(x + 1.5, y + 1.4, tile - 4, 1.5);
          }
        }
        // Forged iron deck bands + warm ember edge sheen
        if (horiz) {
          line(k, `M2 5.5H${w - 2}M2 ${h - 5.5}H${w - 2}`, 'rgba(255, 126, 48, 0.34)', 1.8);
          for (let x = 28; x < w - 18; x += 44) {
            k.fillStyle = 'rgba(28, 22, 28, 0.72)';
            k.fillRect(x - 2, 2, 4, h - 4);
            fill(k, circleD(x, 10, 1.2), '#76636b');
            fill(k, circleD(x, h - 10, 1.2), '#76636b');
          }
        } else {
          line(k, `M6.5 2V${h - 2}M${w - 6.5} 2V${h - 2}`, 'rgba(255, 126, 48, 0.34)', 1.8);
          for (let y = 28; y < h - 18; y += 44) {
            k.fillStyle = 'rgba(28, 22, 28, 0.72)';
            k.fillRect(2, y - 2, w - 4, 4);
            fill(k, circleD(10, y, 1.2), '#76636b');
            fill(k, circleD(w - 10, y, 1.2), '#76636b');
          }
        }
      },
    });

    if (horiz) {
      drawPassageRailHoriz(c, w, 2, 'obsidian', theme);
    } else {
      drawPassageRailVert(c, 3, h, 'obsidian', theme);
      drawPassageRailVert(c, w - 3, h, 'obsidian', theme);
    }
    return;
  }

  if (style === 'stone') {
    // Weathered Carved Stone Arch Bridge with low stone parapets
    const pal = passageStonePalette(theme);
    if (horiz) {
      for (const ax of [-10, w - 2]) {
        part(c, `M${ax} -5H${ax + 12}V${h + 5}H${ax}Z`, pal.slabDk, {
          sh: 2.2, hi: 0.6, ink: 1.1,
          inside: (k) => {
            for (let y = -4; y < h + 4; y += 10) line(k, `M${ax} ${y}H${ax + 12}`, rgba(pal.mortar, 0.7), 1);
          },
        });
      }
    } else {
      for (const ay of [-10, h - 2]) {
        part(c, `M-5 ${ay}H${w + 5}V${ay + 12}H-5Z`, pal.slabDk, {
          sh: 2.2, hi: 0.6, ink: 1.1,
          inside: (k) => {
            for (let x = -4; x < w + 4; x += 10) line(k, `M${x} ${ay}V${ay + 12}`, rgba(pal.mortar, 0.7), 1);
          },
        });
      }
    }

    part(c, `M0 0H${w}V${h}H0Z`, pal.slab, {
      sh: 1.8, hi: 0.7, ink: 1.25,
      inside: (k) => {
        const tile = 16;
        for (let row = 0, y = 0; y < h; y += tile, row++) {
          const off = (row & 1) ? tile * 0.5 : 0;
          for (let x = -off; x < w; x += tile) {
            const t = r();
            k.fillStyle = t < 0.28 ? pal.slabDk : t > 0.72 ? pal.slabHi : pal.slab;
            k.fillRect(x + 0.6, y + 0.6, tile - 1.2, tile - 1.2);
            k.strokeStyle = rgba(pal.mortar, 0.58);
            k.lineWidth = 0.95;
            k.strokeRect(x + 0.6, y + 0.6, tile - 1.2, tile - 1.2);
            k.fillStyle = 'rgba(255, 248, 232, 0.18)';
            k.fillRect(x + 1.5, y + 1.4, tile - 4, 1.4);
          }
        }
        // Subtle carved keystone band across the center of the arch
        if (horiz) {
          k.fillStyle = rgba(pal.slabHi, 0.35);
          k.fillRect(w * 0.5 - 6, 2, 12, h - 4);
          line(k, `M${w * 0.5 - 6} 2V${h - 2}M${w * 0.5 + 6} 2V${h - 2}`, rgba(pal.mortar, 0.65), 1.1);
        } else {
          k.fillStyle = rgba(pal.slabHi, 0.35);
          k.fillRect(2, h * 0.5 - 6, w - 4, 12);
          line(k, `M2 ${h * 0.5 - 6}H${w - 2}M2 ${h * 0.5 + 6}H${w - 2}`, rgba(pal.mortar, 0.65), 1.1);
        }
      },
    });

    if (horiz) {
      drawPassageRailHoriz(c, w, 2, 'stone', theme);
    } else {
      drawPassageRailVert(c, 3, h, 'stone', theme);
      drawPassageRailVert(c, w - 3, h, 'stone', theme);
    }
    return;
  }

  // Classic warm timber plank bridge (meadow, shoals, gale, crags, river)
  const planks = ['#a8713f', '#9a6436', '#b57e4a', '#8f5c32'];
  const abut = passageStonePalette(theme).curb;

  if (horiz) {
    // Stone abutments on left & right ends
    for (const ax of [-11, w - 1]) {
      part(c, `M${ax} -4H${ax + 12}V${h + 4}H${ax}Z`, abut, {
        sh: 2.4, inside: (k) => {
          for (let y = -4; y < h + 6; y += 9) line(k, `M${ax} ${y}H${ax + 12}`, dark(abut, 0.45), 0.9);
        },
      });
    }
    // Timber deck planks
    const step = 10.2;
    for (let x = 0; x < w; x += step) {
      const col = planks[(r() * planks.length) | 0];
      const pw = Math.min(step - 0.8, w - x);
      const j = (r() - 0.5) * 2.2;
      part(c, `M${x} ${1 + j}H${x + pw}V${h - 1 + j}H${x}Z`, col, {
        sh: 1.3, hi: 0.6, ink: 0.85,
        inside: (k) => {
          line(k, `M${x + pw * 0.35} ${h * 0.14}V${h * 0.52}M${x + pw * 0.68} ${h * 0.44}V${h * 0.86}`, dark(col, 0.38), 0.75);
          fill(k, circleD(x + pw * 0.5, 6, 0.9), '#362218');
          fill(k, circleD(x + pw * 0.5, h - 6, 0.9), '#362218');
        },
      });
    }
    drawPassageRailHoriz(c, w, 2, 'timber', theme);
  } else {
    // Stone abutments on top & bottom ends
    for (const ay of [-11, h - 1]) {
      part(c, `M-4 ${ay}H${w + 4}V${ay + 12}H-4Z`, abut, {
        sh: 2.4, inside: (k) => {
          for (let x = -4; x < w + 6; x += 10) line(k, `M${x} ${ay}V${ay + 12}`, dark(abut, 0.45), 0.9);
        },
      });
    }
    // Horizontal timber planks along vertical bridge
    const step = 10.2;
    for (let y = 0; y < h; y += step) {
      const col = planks[(r() * planks.length) | 0];
      const ph = Math.min(step - 0.8, h - y);
      const j = (r() - 0.5) * 2.2;
      part(c, `M${1 + j} ${y}H${w - 1 + j}V${y + ph}H${1 + j}Z`, col, {
        sh: 1.3, hi: 0.6, ink: 0.85,
        inside: (k) => {
          line(k, `M${w * 0.14} ${y + ph * 0.4}H${w * 0.55}M${w * 0.45} ${y + ph * 0.7}H${w * 0.86}`, dark(col, 0.38), 0.75);
          fill(k, circleD(6, y + ph * 0.5, 0.9), '#362218');
          fill(k, circleD(w - 6, y + ph * 0.5, 0.9), '#362218');
        },
      });
    }
    drawPassageRailVert(c, 2, h, 'timber', theme);
    drawPassageRailVert(c, w - 2, h, 'timber', theme);
  }
}

function paintPassageRamp(c, w, h, horiz, theme) {
  const pal = passageStonePalette(theme);
  const r = rng(Math.round(w * 19 + h * 43 + 3));
  const curb = 7;

  // Carved stone floor base
  part(c, `M0 0H${w}V${h}H0Z`, pal.slab, {
    sh: 1.8, hi: 0.6, ink: 1.2,
    inside: (k) => {
      const step = 11;
      if (horiz) {
        for (let x = step; x < w; x += step) {
          k.fillStyle = (Math.floor(x / step) & 1) ? rgba(pal.slabHi, 0.32) : rgba(pal.slabDk, 0.2);
          k.fillRect(x - step, curb, step, h - curb * 2);
          line(k, `M${x} ${curb}V${h - curb}`, rgba(pal.mortar, 0.65), 1.4);
          line(k, `M${x + 1.4} ${curb + 1}V${h - curb - 1}`, 'rgba(255, 245, 220, 0.42)', 1);
          // Occasional carved stone joint across step
          const j = curb + 8 + r() * Math.max(4, h - curb * 2 - 16);
          line(k, `M${x - step} ${j}H${x}`, rgba(pal.mortar, 0.38), 0.9);
        }
      } else {
        for (let y = step; y < h; y += step) {
          k.fillStyle = (Math.floor(y / step) & 1) ? rgba(pal.slabHi, 0.32) : rgba(pal.slabDk, 0.2);
          k.fillRect(curb, y - step, w - curb * 2, step);
          line(k, `M${curb} ${y}H${w - curb}`, rgba(pal.mortar, 0.65), 1.4);
          line(k, `M${curb + 1} ${y + 1.4}H${w - curb - 1}`, 'rgba(255, 245, 220, 0.42)', 1);
          const j = curb + 8 + r() * Math.max(4, w - curb * 2 - 16);
          line(k, `M${j} ${y - step}V${y}`, rgba(pal.mortar, 0.38), 0.9);
        }
      }
    },
  });

  // Guiding stone edge curbs along both sides
  if (horiz) {
    for (const cy of [-1, h - curb + 1]) {
      part(c, `M-2 ${cy}H${w + 2}V${cy + curb}H-2Z`, pal.curb, {
        sh: 1.8, hi: 0.7, ink: 1.1,
        inside: (k) => {
          for (let x = 14; x < w; x += 18) line(k, `M${x} ${cy}V${cy + curb}`, rgba(pal.mortar, 0.6), 1);
        },
      });
    }
  } else {
    for (const cx of [-1, w - curb + 1]) {
      part(c, `M${cx} -2H${cx + curb}V${h + 2}H${cx}Z`, pal.curb, {
        sh: 1.8, hi: 0.7, ink: 1.1,
        inside: (k) => {
          for (let y = 14; y < h; y += 18) line(k, `M${cx} ${y}H${cx + curb}`, rgba(pal.mortar, 0.6), 1);
        },
      });
    }
  }
}

function paintPassageCauseway(c, w, h, horiz, theme) {
  const pal = passageStonePalette(theme);
  const r = rng(Math.round(w * 29 + h * 13 + 7));
  const curb = 6.5;

  // Raised paved flagstone deck
  part(c, `M0 0H${w}V${h}H0Z`, pal.slab, {
    sh: 2, hi: 0.7, ink: 1.3,
    inside: (k) => {
      const tile = 16;
      for (let row = 0, y = 0; y < h; y += tile, row++) {
        const off = (row & 1) ? tile * 0.5 : 0;
        for (let x = -off; x < w; x += tile) {
          const t = r();
          k.fillStyle = t < 0.28 ? pal.slabDk : t > 0.7 ? pal.slabHi : pal.slab;
          k.fillRect(x + 0.6, y + 0.6, tile - 1.2, tile - 1.2);
          k.strokeStyle = rgba(pal.mortar, 0.5);
          k.lineWidth = 0.95;
          k.strokeRect(x + 0.6, y + 0.6, tile - 1.2, tile - 1.2);
          k.fillStyle = 'rgba(255, 246, 224, 0.22)';
          k.fillRect(x + 1.5, y + 1.4, tile - 4, 1.4);
        }
      }
    },
  });

  // Low border parapet blocks flanking the causeway
  if (horiz) {
    for (const cy of [-2, h - curb + 2]) {
      for (let x = 2; x < w - 6; x += 22) {
        const bw = Math.min(15, w - x - 2);
        part(c, `M${x} ${cy}H${x + bw}V${cy + curb}H${x}Z`, pal.curb, { sh: 1.5, hi: 0.6, ink: 1 });
      }
    }
  } else {
    for (const cx of [-2, w - curb + 2]) {
      for (let y = 2; y < h - 6; y += 22) {
        const bh = Math.min(15, h - y - 2);
        part(c, `M${cx} ${y}H${cx + curb}V${y + bh}H${cx}Z`, pal.curb, { sh: 1.5, hi: 0.6, ink: 1 });
      }
    }
  }
}

function paintPassageArchwayThreshold(c, w, h, horiz, theme) {
  const pal = passageStonePalette(theme);
  const r = rng(Math.round(w * 23 + h * 37 + 11));

  part(c, `M0 0H${w}V${h}H0Z`, pal.slab, {
    sh: 1.6, hi: 0.7, ink: 1.2,
    inside: (k) => {
      const tile = 18;
      for (let row = 0, y = 0; y < h; y += tile, row++) {
        const off = (row & 1) ? tile * 0.5 : 0;
        for (let x = -off; x < w; x += tile) {
          const t = r();
          k.fillStyle = t < 0.25 ? pal.slabDk : t > 0.72 ? pal.slabHi : pal.slab;
          k.fillRect(x + 0.6, y + 0.6, tile - 1.2, tile - 1.2);
          k.strokeStyle = rgba(pal.mortar, 0.52);
          k.lineWidth = 1;
          k.strokeRect(x + 0.6, y + 0.6, tile - 1.2, tile - 1.2);
        }
      }
      // Subtle carved threshold guide lines
      if (horiz) {
        line(k, `M6 5H${w - 6}M6 ${h - 5}H${w - 6}`, rgba(pal.accent, 0.55), 1.4);
      } else {
        line(k, `M5 6V${h - 6}M${w - 5} 6V${h - 6}`, rgba(pal.accent, 0.55), 1.4);
      }
    },
  });
}

// --- Organic Blended Shoal Sandbars -----------------------------------------------
function sandbarSideY(t, halfW, sideSign, pinch, amp, seed) {
  // Smooth hourglass taper (wider at island connections t=0/1, gently pinched in mid-channel)
  // plus gentle multi-harmonic scalloped coastline waves
  const waist = Math.sin(t * Math.PI) * pinch;
  const wave = (Math.sin(t * Math.PI * 3 + seed) * 0.62
    + Math.sin(t * Math.PI * 5 + seed * 1.7 + sideSign) * 0.38) * amp * Math.sin(t * Math.PI);
  return sideSign * (halfW - waist + wave);
}

function buildOrganicShoalPath(w, h, horiz, expandSide, expandEnd, pinch, amp, seed) {
  const L = horiz ? w : h;
  const W = horiz ? h : w;
  const halfW = Math.max(8, W * 0.5 + expandSide);
  const uMin = -expandEnd;
  const uMax = L + expandEnd;
  const span = Math.max(12, uMax - uMin);
  const capR = Math.min(halfW * 0.78, span * 0.26);
  const sideStart = uMin + capR * 0.55;
  const sideEnd = uMax - capR * 0.55;
  const pts = [];
  const push = (u, v) => {
    const cv = W * 0.5 + v;
    pts.push(horiz ? [u, cv] : [cv, u]);
  };

  // Top/Left outer coastline side
  const steps = Math.max(8, Math.round(span / 14));
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const u = sideStart + (sideEnd - sideStart) * t;
    push(u, sandbarSideY(t, halfW, -1, pinch, amp, seed));
  }
  // Smooth rounded organic right/bottom island cap
  const endU = sideEnd;
  const capSteps = 6;
  for (let i = 1; i < capSteps; i++) {
    const a = -Math.PI * 0.5 + (i / capSteps) * Math.PI;
    push(endU + Math.cos(a) * (uMax - endU), Math.sin(a) * halfW);
  }
  // Bottom/Right outer coastline side
  for (let i = steps; i >= 0; i--) {
    const t = i / steps;
    const u = sideStart + (sideEnd - sideStart) * t;
    push(u, sandbarSideY(t, halfW, 1, pinch, amp, seed + 2.3));
  }
  // Smooth rounded organic left/top island cap
  const startU = sideStart;
  for (let i = 1; i < capSteps; i++) {
    const a = Math.PI * 0.5 + (i / capSteps) * Math.PI;
    push(startU + Math.cos(a) * (startU - uMin), Math.sin(a) * halfW);
  }

  // Trace silky smooth closed curve via midpoint quadratic Beziers
  const p = new Path2D();
  const n = pts.length;
  if (!n) return p;
  const m0x = (pts[n - 1][0] + pts[0][0]) * 0.5;
  const m0y = (pts[n - 1][1] + pts[0][1]) * 0.5;
  p.moveTo(m0x, m0y);
  for (let i = 0; i < n; i++) {
    const curr = pts[i];
    const next = pts[(i + 1) % n];
    p.quadraticCurveTo(curr[0], curr[1], (curr[0] + next[0]) * 0.5, (curr[1] + next[1]) * 0.5);
  }
  p.closePath();
  return p;
}

function buildShoalSideRipple(w, h, horiz, sideSign, offsetSide, pinch, amp, seed, t0 = 0.1, t1 = 0.9) {
  const L = horiz ? w : h;
  const W = horiz ? h : w;
  const halfW = W * 0.5 + offsetSide;
  const p = new Path2D();
  const steps = Math.max(8, Math.round(L / 12));
  const pts = [];
  for (let i = 0; i <= steps; i++) {
    const t = t0 + (t1 - t0) * (i / steps);
    const u = t * L;
    const v = W * 0.5 + sandbarSideY(t, halfW, sideSign, pinch, amp, seed + (sideSign > 0 ? 2.3 : 0));
    pts.push(horiz ? [u, v] : [v, u]);
  }
  p.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length - 1; i++) {
    const mx = (pts[i][0] + pts[i + 1][0]) * 0.5;
    const my = (pts[i][1] + pts[i + 1][1]) * 0.5;
    p.quadraticCurveTo(pts[i][0], pts[i][1], mx, my);
  }
  const last = pts[pts.length - 1];
  p.lineTo(last[0], last[1]);
  return p;
}

function paintPassageSandbar(c, w, h, horiz) {
  const seed = ((w * 41 + h * 29) % 100) * 0.13 + 0.7;
  const r = rng(Math.round(w * 41 + h * 29 + 5));
  const W = horiz ? h : w;
  const pinch = Math.min(11, W * 0.11);
  const amp = Math.min(4.6, W * 0.055);

  // 1. Soft semi-transparent turquoise-to-wet-sand outer shoal halo
  const haloOuter = buildOrganicShoalPath(w, h, horiz, 15, 7, pinch * 0.7, amp * 1.15, seed);
  c.fillStyle = 'rgba(72, 198, 206, 0.22)';
  c.fill(haloOuter);

  const haloMid = buildOrganicShoalPath(w, h, horiz, 9, 5, pinch * 0.85, amp * 1.05, seed);
  c.fillStyle = 'rgba(128, 214, 202, 0.34)';
  c.fill(haloMid);

  // 2. Wet coastal sand transition shoulder (blends naturally into island beaches)
  const wet = buildOrganicShoalPath(w, h, horiz, 3, 4, pinch, amp, seed);
  c.fillStyle = 'rgba(186, 172, 128, 0.72)';
  c.fill(wet);

  const damp = buildOrganicShoalPath(w, h, horiz, -0.5, 3, pinch * 1.05, amp * 0.9, seed);
  c.fillStyle = '#cbb884';
  c.fill(damp);

  // 3. Warm sandy shoal interior + sunlit crown
  const dry = buildOrganicShoalPath(w, h, horiz, -Math.min(6, W * 0.08), 1, pinch * 1.1, amp * 0.78, seed);
  c.fillStyle = '#e0cfa0';
  c.fill(dry);

  c.save();
  c.clip(dry);
  const crown = buildOrganicShoalPath(w, h, horiz, -Math.min(13, W * 0.18), -3, pinch * 1.15, amp * 0.65, seed);
  c.fillStyle = '#ece0b8';
  c.fill(crown);

  const innerCrown = buildOrganicShoalPath(w, h, horiz, -Math.min(20, W * 0.28), -8, pinch, amp * 0.5, seed);
  c.fillStyle = 'rgba(246, 238, 208, 0.72)';
  c.fill(innerCrown);

  // Scattered fine pebbles, delicate shells & gentle sand ripples
  const count = Math.min(48, Math.max(12, Math.round((w * h) / 360)));
  for (let i = 0; i < count; i++) {
    const px = 8 + r() * Math.max(4, w - 16);
    const py = 8 + r() * Math.max(4, h - 16);
    const tone = r();
    if (tone < 0.22) {
      // Delicate coral/ivory sea shell
      const shCol = r() < 0.5 ? '#e69d88' : '#f3e1cc';
      fill(c, circleD(px, py, 1.9, 1.35), shCol);
      fill(c, circleD(px - 0.5, py - 0.3, 0.7), 'rgba(255,252,244,0.75)');
    } else if (tone < 0.62) {
      // Fine warm coastal pebble
      const pbCol = ['#bda980', '#cbb992', '#9fb0a8'][(r() * 3) | 0];
      fill(c, circleD(px, py, 1.4 + r() * 1.1, 0.9 + r() * 0.6), pbCol);
    } else {
      // Subtle wind/tide sand ripple arc
      line(c, `M${px - 5.5} ${py}Q${px} ${py - 1.6} ${px + 5.5} ${py}`, 'rgba(255, 250, 232, 0.52)', 1);
      line(c, `M${px - 4.5} ${py + 1.6}Q${px} ${py + 0.3} ${px + 4.5} ${py + 1.6}`, 'rgba(176, 154, 110, 0.26)', 0.85);
    }
  }
  c.restore();

  // 4. Subtle broken seafoam ripples ONLY along the two water-facing outer sides
  // (entry/exit island ends remain open & seamlessly blended!)
  c.save();
  c.lineCap = 'round';
  for (const sideSign of [-1, 1]) {
    const outerWave = buildShoalSideRipple(w, h, horiz, sideSign, 8.5, pinch * 0.88, amp, seed, 0.14, 0.86);
    c.strokeStyle = 'rgba(220, 250, 255, 0.34)';
    c.lineWidth = 1.6;
    c.setLineDash([12, 11, 6, 12]);
    c.stroke(outerWave);

    const innerWave = buildShoalSideRipple(w, h, horiz, sideSign, 2.8, pinch, amp * 0.95, seed, 0.11, 0.89);
    c.strokeStyle = 'rgba(246, 254, 255, 0.54)';
    c.lineWidth = 1.45;
    c.setLineDash([10, 9, 5, 10]);
    c.stroke(innerWave);
  }
  c.restore();
}

export function archwayPillarSprite(theme = 'meadow', ppu = 2) {
  const pal = passageStonePalette(theme);
  return sprite(`archPillar_${theme}`, [18, 44, 18, 14], ppu, (c) => {
    // Plinth base
    part(c, 'M-13 6V0H13V6Q0 9 -13 6Z', pal.slabDk, { sh: 2.2 });
    // Carved stone shaft
    part(c, 'M-9 1V-29H9V1Q0 3.5 -9 1Z', pal.slab, {
      sh: 3.6, hi: 0.9,
      inside: (k) => {
        line(k, 'M-9 -10H9M-9 -20H9', rgba(pal.mortar, 0.65), 1.1);
        line(k, 'M-3 -26V-3M3 -26V-3', rgba(pal.mortar, 0.35), 1);
      },
    });
    // Capital cap with subtle inset crest gem
    part(c, 'M-12 -28V-35H12V-28Q0 -25.5 -12 -28Z', pal.slabHi, { sh: 1.8, hi: 0.7 });
    part(c, 'M-8 -35L0 -40L8 -35Z', pal.curb, { sh: 1.1, hi: 0.5 });
    fill(c, gemD(0, -15, 2.1, 3.2), pal.accent);
  }, { rim: '#fff3d6', rimA: 0.38 });
}

/**
 * Draw a walkable passage (bridge, ramp, causeway, archway, or sandbar) cleanly on top
 * of obstacles & rivers. Returns an array of Y-sorted upright drawables (e.g. front bridge
 * railing or archway pillars) for the caller to push into its Y-sorted layer.
 * Accepts either a `map` object or a `theme` string as the 3rd argument.
 */
export function drawPassage(ctx, p, themeOrMap = 'meadow', time = 0, ppu = 2) {
  if (!p) return [];
  const theme = (themeOrMap && typeof themeOrMap === 'object') ? (themeOrMap.theme || 'meadow') : (themeOrMap || 'meadow');
  const element = (themeOrMap && typeof themeOrMap === 'object') ? (themeOrMap.element || '') : '';
  const kind = p.kind || 'bridge';
  const style = kind === 'bridge' ? resolveBridgeStyle(theme, element) : 'default';
  const w = Math.max(8, Math.round(p.w || 64));
  const h = Math.max(8, Math.round(p.h || 64));
  const horiz = p.orientation ? p.orientation === 'h' : w >= h;
  const lifted = [];

  // Grounded drop shadows for elevated passages spanning water/lava/chasm
  if (kind === 'bridge') {
    ctx.fillStyle = style === 'aether' ? 'rgba(10, 6, 30, 0.48)' : 'rgba(10, 18, 38, 0.42)';
    if (horiz) ctx.fillRect(p.x + 8, p.y + h - 3, Math.max(8, w - 16), 15);
    else ctx.fillRect(p.x + 6, p.y + 8, w + 4, Math.max(8, h - 14));
  } else if (kind === 'causeway' || kind === 'ramp') {
    ctx.fillStyle = 'rgba(16, 12, 32, 0.30)';
    ctx.fillRect(p.x + 4, p.y + 6, w + 2, h + 3);
  }

  const useCache = w <= 640 && h <= 640;
  if (useCache) {
    const padL = kind === 'bridge' ? 18 : kind === 'sandbar' ? 22 : 10;
    const padT = kind === 'bridge' ? 34 : kind === 'sandbar' ? 22 : 10;
    const padR = w + (kind === 'bridge' ? 18 : kind === 'sandbar' ? 22 : 10);
    const padB = h + (kind === 'bridge' ? 18 : kind === 'sandbar' ? 22 : 10);
    const key = `psg_${kind}_${style}_${theme}_${horiz ? 'h' : 'v'}_${w}x${h}`;
    const spr = sprite(key, [padL, padT, padR, padB], ppu, (c) => {
      if (kind === 'bridge') paintPassageBridge(c, w, h, horiz, theme, element);
      else if (kind === 'ramp') paintPassageRamp(c, w, h, horiz, theme);
      else if (kind === 'causeway') paintPassageCauseway(c, w, h, horiz, theme);
      else if (kind === 'archway') paintPassageArchwayThreshold(c, w, h, horiz, theme);
      else paintPassageSandbar(c, w, h, horiz);
    }, null);
    put(ctx, spr, p.x, p.y);
  } else {
    ctx.save();
    ctx.translate(p.x, p.y);
    if (kind === 'bridge') paintPassageBridge(ctx, w, h, horiz, theme, element);
    else if (kind === 'ramp') paintPassageRamp(ctx, w, h, horiz, theme);
    else if (kind === 'causeway') paintPassageCauseway(ctx, w, h, horiz, theme);
    else if (kind === 'archway') paintPassageArchwayThreshold(ctx, w, h, horiz, theme);
    else paintPassageSandbar(ctx, w, h, horiz);
    ctx.restore();
  }

  // Subtle animated seafoam ripples along outer water-facing sides of sandbar (open at island ends)
  if (kind === 'sandbar') {
    const seed = ((w * 41 + h * 29) % 100) * 0.13 + 0.7;
    const W = horiz ? h : w;
    const pinch = Math.min(11, W * 0.11);
    const amp = Math.min(4.6, W * 0.055);
    const pulse = 0.28 + Math.sin(time * 2.0 + p.x * 0.03) * 0.14;
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.lineCap = 'round';
    ctx.strokeStyle = `rgba(238, 253, 255, ${pulse})`;
    ctx.lineWidth = 1.4;
    ctx.setLineDash([11, 13, 6, 11]);
    ctx.lineDashOffset = -time * 6;
    for (const sideSign of [-1, 1]) {
      const ripple = buildShoalSideRipple(w, h, horiz, sideSign, 5.2, pinch * 0.94, amp, seed, 0.13, 0.87);
      ctx.stroke(ripple);
    }
    ctx.restore();
  }

  // Subtle animated crystal / ember corner glow on vertical Aether & Obsidian bridges
  if (kind === 'bridge' && !horiz && (style === 'aether' || style === 'obsidian')) {
    const pulse = 0.72 + Math.sin(time * 2.6 + p.x * 0.02) * 0.28;
    const gCol = style === 'aether' ? '#8ee8ff' : '#ff7b28';
    const gYOff = style === 'aether' ? -24 : -12;
    for (const cx of [p.x + 3, p.x + w - 3]) {
      for (const cy of [p.y + 6 + gYOff, p.y + h - 6 + gYOff]) {
        glow(ctx, cx, cy, style === 'aether' ? 14 : 15, gCol, 0.22 * pulse);
      }
    }
  }

  // Front bridge railing pushed to Y-sorted layer for 2.5D overlap
  if (kind === 'bridge' && horiz) {
    const frontSpr = useCache
      ? sprite(`psgRail_${style}_${theme}_${w}`, [18, 34, w + 18, 12], ppu, (c) => drawPassageRailHoriz(c, w, 0, style, theme), null)
      : null;
    lifted.push({
      y: p.y + h - 2,
      draw: () => {
        if (frontSpr) put(ctx, frontSpr, p.x, p.y + h);
        else {
          ctx.save();
          ctx.translate(p.x, p.y + h);
          drawPassageRailHoriz(ctx, w, 0, style, theme);
          ctx.restore();
        }
        if (style === 'aether' || style === 'obsidian') {
          const pulse = 0.72 + Math.sin(time * 2.6 + p.x * 0.02) * 0.28;
          const gCol = style === 'aether' ? '#8ee8ff' : '#ff7b28';
          const gYOff = style === 'aether' ? -24 : -12;
          for (const cx of [p.x + 3, p.x + w - 3]) {
            glow(ctx, cx, p.y + 2 + gYOff, style === 'aether' ? 14 : 15, gCol, 0.22 * pulse);
            glow(ctx, cx, p.y + h + gYOff, style === 'aether' ? 14 : 15, gCol, 0.22 * pulse);
          }
        }
      },
    });
  }

  // Twin flanking stone pillar caps for archway passages
  if (kind === 'archway') {
    const pillar = archwayPillarSprite(theme, ppu);
    const positions = horiz
      ? [[p.x + w * 0.5, p.y + 1], [p.x + w * 0.5, p.y + h - 1]]
      : [[p.x + 1, p.y + h * 0.5], [p.x + w - 1, p.y + h * 0.5]];
    for (const [px, py] of positions) {
      lifted.push({
        y: py + 4,
        draw: () => {
          shadow(ctx, px + 3, py + 6, 14, 4.8, 0.32);
          put(ctx, pillar, px, py);
        },
      });
    }
  }

  return lifted;
}

// --- Cleared Camp / Spar Banner Markers (Phase E1) --------------------------------
export function sparBannerSprite(variant = 'patrol', ppu = 2) {
  return sprite(`sparBanner_${variant}`, [26, 56, 26, 16], ppu, (c) => {
    const isBoss = variant === 'boss';
    const isGuard = variant === 'guardian';
    const wood = '#755338';
    const blade = isBoss ? '#cfc6b0' : '#a8b3c2';
    const hilt = isBoss ? '#b89b5e' : isGuard ? '#9c8bb8' : '#7b8796';
    const finial = isBoss ? '#c9ad6c' : isGuard ? '#a896c8' : '#8b99ab';

    // Grounded stone base socket
    part(c, 'M-11 6L-8 0H8L11 6Q0 9 -11 6Z', '#686b75', { sh: 1.6, hi: 0.5, ink: 1 });

    // Wooden banner signpost
    part(c, 'M-2.4 4V-42H2.4V4Z', wood, {
      sh: 1.2, hi: 0.4, ink: 1,
      inside: (k) => line(k, 'M-0.4 3V-40', dark(wood, 0.45), 0.7),
    });
    // Small top crossbar
    part(c, 'M-7 -38H10V-35H-7Z', wood, { sh: 0.8, hi: 0.3, ink: 0.9 });

    // Finial spear/crest tip (distinct silhouette for boss / guardian / patrol)
    if (isBoss) {
      part(c, 'M-4.5 -42L-3 -49L0 -45.5L3 -49L4.5 -42Z', finial, { sh: 0.9, hi: 0.5, ink: 0.95 });
    } else if (isGuard) {
      part(c, gemD(0, -45.5, 3.6, 5.2), finial, { sh: 0.9, hi: 0.5, ink: 0.95 });
    } else {
      part(c, 'M-2.6 -42L0 -47.5L2.6 -42Z', finial, { sh: 0.8, hi: 0.4, ink: 0.9 });
    }

    // Crossed training swords mounted on the post
    const drawSword = (dir) => {
      c.save();
      c.translate(0, -14);
      c.rotate(dir * 0.66);
      // Blade
      part(c, 'M-1.8 4L-1.4 -13L0 -17L1.4 -13L1.8 4Z', blade, { sh: 0.7, hi: 0.4, ink: 0.9 });
      // Crossguard & leather grip
      part(c, 'M-4.4 3.4H4.4V5.6H-4.4Z', hilt, { sh: 0.6, hi: 0.3, ink: 0.8 });
      part(c, 'M-1.3 5.6H1.3V10.6H-1.3Z', '#4d3528', { sh: 0.5, hi: 0, ink: 0.8 });
      fill(c, circleD(0, 11, 1.5), hilt);
      c.restore();
    };
    drawSword(-1);
    drawSword(1);
    // Center wooden shield boss / rivet tying the crossed blades
    part(c, circleD(0, -14, 3.2), hilt, { sh: 0.7, hi: 0.4, ink: 0.85 });
  }, { rim: '#e8e4dc', rimA: 0.28, shade: 0.2 });
}

/**
 * Render a quiet, dimmed Cleared Camp / Spar Banner marker at (x, y).
 * Much calmer than active undefeated squads so players never confuse cleared camps with live threats.
 */
export function drawSparBanner(ctx, x, y, variant = 'patrol', time = 0, ppu = 2) {
  const isBoss = variant === 'boss';
  const isGuard = variant === 'guardian';

  // 1. Subdued dashed ground camp ring (much quieter than active threat sigil)
  const rx = isBoss ? 36 : isGuard ? 32 : 28;
  const ringCol = isBoss
    ? 'rgba(212, 186, 128, 0.36)'
    : isGuard
      ? 'rgba(182, 160, 214, 0.34)'
      : 'rgba(148, 163, 184, 0.28)';
  const fillCol = isBoss
    ? 'rgba(196, 170, 114, 0.08)'
    : isGuard
      ? 'rgba(164, 144, 198, 0.07)'
      : 'rgba(148, 163, 184, 0.06)';

  ctx.save();
  ctx.translate(x, y + 9);
  ctx.scale(1, 0.38);
  ctx.fillStyle = fillCol;
  ctx.beginPath();
  ctx.arc(0, 0, rx, 0, TAU);
  ctx.fill();
  ctx.setLineDash([7, 6]);
  ctx.strokeStyle = ringCol;
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.arc(0, 0, rx, 0, TAU);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();

  // 2. Grounded shadow & wooden spar signpost + crossed training swords
  shadow(ctx, x + 2, y + 6, 14, 4.6, 0.24);
  put(ctx, sparBannerSprite(variant, ppu), x, y);

  // 3. Gently fluttering muted spar pennant
  const cloth = isBoss ? '#a88d56' : isGuard ? '#706090' : '#5b7692';
  const clothLight = isBoss ? '#c9b17b' : isGuard ? '#8f7eb0' : '#7a96b3';
  const trim = isBoss ? '#dfd0a8' : isGuard ? '#cbb88e' : '#b8c8d8';
  const w1 = Math.sin(time * 2.6 + x * 0.04) * 2.1;
  const w2 = Math.sin(time * 2.6 + x * 0.04 - 1.3) * 3.4;
  const px = x + 2;
  const py = y - 36;
  const len = isBoss ? 25 : isGuard ? 23 : 20;

  ctx.save();
  ctx.beginPath();
  ctx.moveTo(px, py);
  ctx.quadraticCurveTo(px + len * 0.5, py - 1.2 + w1, px + len, py + 2.2 + w2);
  if (isBoss) {
    // Subtle swallowtail cut for cleared Boss spar banner
    ctx.lineTo(px + len * 0.78, py + 6.8 + w2 * 0.75);
    ctx.lineTo(px + len, py + 11.2 + w2);
  } else {
    ctx.lineTo(px + len * 0.88, py + 6.6 + w2 * 0.85);
  }
  ctx.quadraticCurveTo(px + len * 0.45, py + 11.4 + w1, px, py + 11.8);
  ctx.closePath();
  ctx.fillStyle = cloth;
  ctx.fill();

  // Gentle upper highlight band
  ctx.save();
  ctx.clip();
  ctx.fillStyle = clothLight;
  ctx.fillRect(px, py - 2, len, 5.2);
  ctx.strokeStyle = trim;
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.moveTo(px + 2, py + 3.2);
  ctx.quadraticCurveTo(px + len * 0.45, py + 2.5 + w1 * 0.6, px + len * 0.72, py + 5.5 + w2 * 0.6);
  ctx.stroke();
  ctx.restore();

  ctx.strokeStyle = rgba(INK, 0.82);
  ctx.lineWidth = 1.15;
  ctx.stroke();
  ctx.restore();
}

