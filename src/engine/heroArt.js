/**
 * The nineteen heroes of Aetherbound. Each is drawn facing right in a ~50-unit tall
 * local space (feet at y=20, crown near y=-28). Every function paints one still
 * pose for the frame cache in sprites.js; `r` is the rig for that frame:
 *   w / w2   secondary cloth motion (sin / cos of the loop)
 *   step     stride -1..1, lift1 / lift2 foot lifts, moving
 *   tier     1..5, acc element ramp, trim tier metal, glow[] post-ink light passes
 */
import { GOLD, GOLD_DK, GOLD_LT, INK, circleD, dark, fill, flame, gemD, glow, light, limbD, line, part, rgba, starD } from './artkit.js';

const STEEL = '#9aa7bd';
const LEATHER = '#6b4329';

// --- Shared anatomy ------------------------------------------------------------
function legs(c, r, { pant, boot, cuff, gap = 3.8, w = 2.5, y = 6 }) {
  const s = r.step * 4.6;
  const foot = (fx, fy, col) => {
    part(c, `M${fx - 2.7} ${fy - 6.4}L${fx + 2.4} ${fy - 6.4}L${fx + 2.4} ${fy - 2.6}Q${fx + 5.4} ${fy - 2.2} ${fx + 5.3} ${fy + 0.8}L${fx - 3} ${fy + 0.8}Z`, col, { sh: 1.2 });
    part(c, `M${fx - 3.2} ${fy - 7.6}L${fx + 2.9} ${fy - 7.6}L${fx + 2.7} ${fy - 5.4}L${fx - 3} ${fy - 5.4}Z`, cuff, { sh: 0.8, hi: 0.4 });
  };
  const x1 = gap - 0.4 - s;
  const x2 = -gap + s;
  part(c, limbD(gap * 0.62, y, x1, 14 - r.lift1, w, w * 0.8), dark(pant, 0.28));
  foot(x1, 19.2 - r.lift1, dark(boot, 0.22));
  part(c, limbD(-gap * 0.62, y, x2, 14 - r.lift2, w + 0.3, w * 0.85), pant);
  foot(x2, 19.2 - r.lift2, boot);
}

function arm(c, sx, sy, ex, ey, hx, hy, sleeve, { w = 2.3, cuff = null, hand = '#e9bd98', far = false } = {}) {
  const col = far ? dark(sleeve, 0.24) : sleeve;
  part(c, limbD(ex, ey, hx, hy, w * 0.95, w * 0.8), col, { sh: 1 });
  part(c, limbD(sx, sy, ex, ey, w * 1.12, w * 0.95), col, { sh: 1 });
  if (cuff) {
    const a = Math.atan2(hy - ey, hx - ex);
    const mx = hx - Math.cos(a) * 1.7;
    const my = hy - Math.sin(a) * 1.7;
    part(c, limbD(mx - Math.cos(a) * 1.6, my - Math.sin(a) * 1.6, mx, my, w * 1.2, w * 1.05), cuff, { sh: 0.8, hi: 0.4 });
  }
  part(c, circleD(hx, hy, 1.95), hand, { sh: 0.8, hi: 0.4 });
}

/** 3/4-view head with ear, nose, mouth, brows and inked anime-style eyes. */
function face(c, { skin, eye, brow, mood = 'calm', lash = false, blush = true, eyes = true, mouth = true }) {
  part(c, 'M-4.6 -15.4C-7 -16.6 -7.2 -12.4 -4.6 -11.8Z', skin, { sh: 0.6, hi: 0.2 });
  part(c, 'M-6 -17C-6.2 -23.5 8 -24 8.1 -16.4C8.3 -14.4 8 -12.8 7 -11.2C5.8 -9.2 4 -7.9 2.4 -7.8C-1.4 -8 -5.6 -11.4 -6 -17Z', skin, { sh: 1.1, hi: 0 });
  if (blush) {
    c.fillStyle = 'rgba(226,86,86,.24)';
    c.beginPath(); c.ellipse(-0.6, -11.6, 1.7, 0.95, 0, 0, 7); c.fill();
    c.beginPath(); c.ellipse(6.4, -11.6, 1.2, 0.9, 0, 0, 7); c.fill();
  }
  if (eyes) {
    const one = (x, w) => {
      fill(c, `M${x - w} -14.2C${x - w} -17 ${x + w} -17 ${x + w} -14.2C${x + w} -12 ${x - w * 0.8} -12 ${x - w} -14.2Z`, '#fffaf2');
      c.save();
      c.clip(new Path2D(`M${x - w} -14.2C${x - w} -17 ${x + w} -17 ${x + w} -14.2C${x + w} -12 ${x - w * 0.8} -12 ${x - w} -14.2Z`));
      fill(c, circleD(x + 0.35, -14.1, w * 0.74, 1.75), dark(eye, 0.45));
      fill(c, circleD(x + 0.35, -13.6, w * 0.58, 1.15), eye);
      fill(c, circleD(x + 0.4, -14.3, w * 0.3, 0.85), INK);
      c.restore();
      fill(c, circleD(x - 0.25, -14.9, 0.52), '#fff');
      line(c, `M${x - w - (lash ? 0.7 : 0.1)} ${lash ? -14.8 : -14.4}C${x - w * 0.7} -16.7 ${x + w * 0.8} -16.8 ${x + w + 0.15} -14.5`, INK, 0.95);
    };
    one(1, 1.75);
    one(5.9, 1.4);
  }
  if (brow) {
    const d = mood === 'fierce' ? 'M-1.4 -18.4L2.7 -16.9M4.9 -16.9L7.5 -18.2'
      : mood === 'soft' ? 'M-1.2 -17.6Q0.8 -18.9 2.6 -18M4.8 -18Q6.3 -18.7 7.3 -17.7'
        : 'M-1.3 -17.8Q0.8 -18.5 2.8 -17.6M4.8 -17.6Q6.3 -18.2 7.4 -17.7';
    line(c, d, brow, 1.05);
  }
  line(c, 'M4 -13.2L4.7 -12L3.9 -11.8', dark(skin, 0.4), 0.55);
  if (mouth) {
    line(c, mood === 'fierce' ? 'M2.2 -9.9L5 -10.3' : mood === 'soft' ? 'M2.2 -10.4Q3.6 -9.3 5 -10.5' : 'M2.4 -10.1Q3.8 -9.7 5 -10.2', '#7a3330', 0.75);
  }
}

/** Billowing cape behind the body. `len` hem height, `spread` width, optional tatters. */
function cape(c, r, col, { lining = null, len = 17, spread = 12, tatter = false, front = 7 } = {}) {
  const b = r.w * 1.5 + (r.moving ? 5 : 0);
  const x0 = -spread - b;
  const lift = r.moving ? 2.5 : 0;
  const hem = tatter
    ? `L${x0 + 3} ${len - 3}L${x0 + 5} ${len + 1.5}L${x0 + 8} ${len - 2.4}L${x0 + 11} ${len + 2.4}L${x0 + 14.5} ${len - 1}L${front - 2} ${len + 1.5}L${front} ${len - 3}`
    : `C${x0 + 4} ${len + 2.6 - r.w2} ${x0 + 7} ${len - 1} ${x0 + 10} ${len + 1.2}C${x0 + 14} ${len + 3} ${front - 4} ${len - 1} ${front} ${len}`;
  const d = `M-5 -8C${-9 - b * 0.4} -5 ${x0 + 1} 4 ${x0} ${len - 1 - lift}${hem}L6 -7Z`;
  part(c, d, col, {
    sh: 2.2,
    inside: (k) => {
      if (lining) fill(k, `M-1 -4C${-3 - b * 0.3} 4 ${-4 - b * 0.5} 10 ${-5 - b * 0.6} ${len + 5}L20 ${len + 5}L20 -8Z`, lining);
      line(k, `M-5 -5C${-8 - b * 0.4} 2 ${x0 + 5} 9 ${x0 + 4.5} ${len + 2}M-2.5 -4C-4 4 ${x0 + 9} 10 ${x0 + 9.5} ${len + 2}`, rgba(dark(col, 0.62), 0.75), 0.9);
      line(k, `M-6 -5C${-10 - b * 0.4} 1 ${x0 + 3} 8 ${x0 + 2.4} ${len + 1}`, rgba(light(col, 0.4), 0.6), 0.7);
      if (r.tier >= 2 && !tatter) {
        line(k, `M${x0 - 1} ${len - 2.6 - lift}C${x0 + 4} ${len + 0.6 - r.w2} ${x0 + 7} ${len - 3} ${x0 + 10} ${len - 0.8}C${x0 + 14} ${len + 1} ${front - 4} ${len - 3} ${front + 2} ${len - 2}`, r.trim, r.tier >= 3 ? 1.7 : 1);
      }
      if (r.tier >= 4 && !tatter) {
        for (let i = 0; i < 3; i++) fill(k, starD(x0 + 4.4 + i * 4.4, len - 6.4 - (i % 2) * 2, 1.7, 0.32), rgba(r.trim, 0.95));
      }
    },
  });
}

function belt(c, y, w, col, buckle, gem) {
  part(c, `M${-w} ${y - 1.4}Q0 ${y + 0.4} ${w} ${y - 1.4}L${w} ${y + 1.4}Q0 ${y + 3.2} ${-w} ${y + 1.4}Z`, col, { sh: 0.8, hi: 0.35 });
  part(c, gemD(1, y + 0.8, 2.5, 2.4), buckle, { sh: 0.8, hi: 0.4 });
  fill(c, gemD(1, y + 0.8, 1.1, 1.1), gem);
}

/** Rounded layered pauldron; tier 3 gilds it, `spikes` adds horns. */
function pauldron(c, x, y, s, col, r, { spikes = 0, gem = true, flip = 1 } = {}) {
  c.save();
  c.translate(x, y);
  c.scale(flip * s, s);
  const m = r.tier >= 3 ? GOLD : col;
  for (let i = 0; i < spikes; i++) part(c, `M${-3.4 + i * 2.6} -3.2L${-6.4 + i * 1.8} ${-8.2 - i}L${-0.4 + i * 2.6} -3.9Z`, light(col, 0.3), { sh: 0.8 });
  part(c, 'M-5.4 3.4C-6.2 5.6 -2 7 0.4 6.4C3 6 4.6 5 4.4 3Z', dark(m, 0.22), { sh: 0.9 });
  part(c, 'M-5.8 1.8C-6.6 4.2 -2 5.2 0.6 4.6C3.6 4.2 5 3 4.8 1Z', m, { sh: 0.9 });
  part(c, 'M-5.6 1.4C-6 -5 4.2 -6 5 0.6C3 3.2 -3 3.6 -5.6 1.4Z', m, { sh: 1.3 });
  if (gem && r.tier >= 2) part(c, gemD(-0.4, -0.8, 1.5, 1.7), r.acc.mid, { sh: 0.5, hi: 0.3, ink: 0.5 });
  c.restore();
}

/** Tier 4+ regal collar: gilded mantle with a hanging elemental jewel. */
function mantle(c, r, w = 8.6) {
  if (r.tier < 4) return;
  part(c, `M${-w} -6.4C${-w * 0.6} -10.4 ${w * 0.6} -10.4 ${w} -6.4C${w * 0.9} -3.6 ${w * 0.35} -1.6 0.8 -1C${-w * 0.35} -1.6 ${-w * 0.95} -3.4 ${-w} -6.4Z`, GOLD, {
    sh: 1.1,
    inside: (k) => {
      line(k, `M${-w + 1.6} -5.6C${-w * 0.4} -2.4 ${w * 0.4} -2.4 ${w - 1.4} -5.6`, GOLD_DK, 0.7);
      for (let i = -2; i <= 2; i++) fill(k, circleD(0.4 + i * 2.7, -5.4 + Math.abs(i) * -0.5, 0.65), i % 2 ? r.acc.bright : '#fff8dc');
    },
  });
  part(c, gemD(0.8, 0.6, 2, 2.7), r.acc.mid, { sh: 0.8, hi: 0.5, ink: 0.7 });
  r.glow.push((k) => glow(k, 0.8, 0.6, 7, r.acc.mid, 0.5));
}

/** Tier 5 crown, one per element. Origin sits on the crown of the head. */
function crown(c, r, x, y, rot = 0) {
  if (r.tier < 5) return;
  c.save();
  c.translate(x, y);
  c.rotate(rot);
  const a = r.acc;
  if (r.el === 'fire') {
    part(c, 'M-6 0C-7.4 -4 -5 -5 -5.2 -8C-3 -6.4 -2.8 -5 -2.2 -4C-1.8 -7.4 0 -8.6 0.4 -11.4C2.4 -8.6 2 -6 2.8 -4C3.4 -5.6 4.6 -6.4 5.6 -8C5.8 -5 7.6 -3.6 6 0Q0 2.2 -6 0Z', GOLD, { sh: 1 });
    flame(c, 0.2, -0.2, 2.6, 7, r.w * 0.8);
  } else if (r.el === 'water') {
    for (const [px, k] of [[-3.6, 0.72], [3.2, 0.78], [-0.4, 1.1]]) {
      part(c, `M${px - 3 * k} 0C${px - 4 * k} ${-5 * k} ${px - 1.4 * k} ${-9 * k} ${px + 3.4 * k} ${-9.4 * k}C${px + 1.4 * k} ${-7.4 * k} ${px + 1.6 * k} ${-5.4 * k} ${px + 3.4 * k} ${-5.2 * k}C${px + 3 * k} ${-2.6 * k} ${px + 3 * k} -1 ${px + 2.4 * k} 0Z`, '#6fd0f8', { sh: 1, dark: '#1f7fc4', light: '#fff', hi: 0.8 });
    }
    part(c, 'M-6.4 -1.8Q0 0.4 6.4 -1.8L6 0.8Q0 2.8 -6 0.8Z', GOLD, { sh: 0.7 });
  } else if (r.el === 'wind') {
    for (const [px, a0, l] of [[-4.6, -0.7, 8], [4.6, 0.6, 7.5], [-2, -0.25, 10], [2.2, 0.2, 9.5]]) {
      c.save(); c.translate(px, 0); c.rotate(a0);
      part(c, `M0 0C-2 ${-l * 0.4} -1.6 ${-l * 0.8} 0.4 ${-l}C2 ${-l * 0.7} 1.6 ${-l * 0.3} 0 0Z`, '#effff6', { sh: 0.8, dark: a.mid });
      c.restore();
    }
    part(c, 'M-6 -1.6Q0 0.6 6 -1.6L5.8 0.6Q0 2.6 -5.8 0.6Z', GOLD, { sh: 0.7 });
  } else if (r.el === 'earth') {
    part(c, 'M-6 0L-7.4 -5L-4.4 -3.6L-3.4 -8L-1.4 -4.4L0.4 -10.4L2.2 -4.4L4.2 -8L4.8 -3.6L7.6 -5L6 0Q0 2.2 -6 0Z', GOLD, { sh: 1.1 });
    part(c, gemD(0.3, -2.6, 1.6, 2.4), '#ffb02e', { sh: 0.6, ink: 0.5 });
  } else if (r.el === 'aether') {
    part(c, 'M-6.2 0C-6 -2.4 -4 -3.4 -2.8 -3.6L-1.4 -5.4L0.2 -11L1.8 -5.4L3.2 -3.6C4.6 -3.2 6.2 -2.2 6.2 0Q0 2 -6.2 0Z', '#fff6d6', { sh: 1, dark: '#c89a4a' });
    r.glow.push((k) => { glow(k, 0, -8, 8, '#ffe9a3', 0.8); fill(k, starD(0, -8, 4.4, 0.18), '#fffdf0'); });
  } else {
    for (const [px, h, cl] of [[-5, 6, '#6fe3ff'], [5, 6, '#ffd86b'], [-2.6, 9, '#ff8bf0'], [2.8, 9, '#9dffb4'], [0.1, 12, '#fff']]) {
      part(c, `M${px - 1.5} 0L${px - 1.7} ${-h * 0.6}L${px} ${-h}L${px + 1.6} ${-h * 0.55}L${px + 1.4} 0Z`, cl, { sh: 0.8, dark: '#8a4bd0' });
    }
  }
  c.restore();
  if (r.el !== 'aether') r.glow.push((k) => glow(k, x, y - 4, 10, a.mid, 0.42));
}

function emberCracks(c, d, r, w = 0.8) {
  line(c, d, '#ff5a1f', w + 0.6);
  line(c, d, '#ffd36b', w * 0.55);
}

function shaft(c, x1, y1, x2, y2, w, col, bands = null) {
  part(c, limbD(x1, y1, x2, y2, w, w), col, { sh: 0.6, hi: 0.35 });
  if (bands) {
    for (const t of [0.2, 0.55]) {
      const x = x1 + (x2 - x1) * t;
      const y = y1 + (y2 - y1) * t;
      const a = Math.atan2(y2 - y1, x2 - x1);
      part(c, limbD(x, y, x + Math.cos(a) * 1.8, y + Math.sin(a) * 1.8, w + 0.55, w + 0.55), bands, { sh: 0.5, hi: 0.3, ink: 0.6 });
    }
  }
}

function orb(c, r, x, y, rad, col) {
  part(c, circleD(x, y, rad), col, { sh: rad * 0.45, hi: 0.5, light: '#fff' });
  fill(c, circleD(x - rad * 0.3, y - rad * 0.35, rad * 0.28), '#fff');
  r.glow.push((k) => glow(k, x, y, rad * (2.6 + r.tier * 0.3), col, 0.4 + r.tier * 0.05));
}

const bob = (r, a = 1) => r.w * a;

// --- The twelve ----------------------------------------------------------------------
/** Bram: horned bulwark, fur collar, tower shield, runic warhammer. */
function bram(c, r) {
  const steel = r.tier >= 3 ? '#c98d3a' : '#8c7a6c';
  const plate = '#7a4a2c';
  cape(c, r, '#8c2f1d', { lining: '#4a1414', spread: 14, len: 17, front: 9 });
  // Hammer resting over the back shoulder
  c.save();
  c.translate(-9, -3 + bob(r, 0.5));
  c.rotate(-0.52);
  shaft(c, 0, 14, 0, -16, 1.25, '#5b3a22', r.tier >= 2 ? GOLD : STEEL);
  part(c, 'M-8.6 -24.5L6.4 -25.5L8.4 -22.5L8.4 -16.5L6.4 -14.2L-8.6 -15L-9.8 -18Z', '#8f97a8', {
    sh: 2,
    inside: (k) => {
      line(k, 'M-5 -26V-13M4.4 -26V-13', '#4b5163', 1);
      if (r.tier >= 2) { line(k, 'M-2.4 -22.4L-0.4 -17.4L2 -22.4M-0.4 -17.4V-15.6', r.acc.mid, 1.4); }
    },
  });
  if (r.tier >= 3) { part(c, 'M-9.8 -22L-14 -19.5L-9.8 -17Z', GOLD, { sh: 0.7 }); part(c, 'M8.4 -22.4L12 -20L8.4 -16.6Z', GOLD, { sh: 0.7 }); }
  c.restore();
  if (r.tier >= 2) r.glow.push((k) => glow(k, -18.5, -19.5, 9, r.acc.mid, 0.22 + r.tier * 0.05));
  legs(c, r, { pant: '#4a3326', boot: steel, cuff: r.trim, gap: 5, w: 3.3 });
  // Barrel cuirass + tasset
  part(c, 'M-9 4L-10.6 11.6L-4 13.4L0.6 11.4L5.4 13.2L10.6 10.8L9 4Z', '#6a2517', { sh: 1.6, inside: (k) => line(k, 'M-4.6 4L-4.4 14M4.8 4L5 14', '#2f0e0a', 0.9) });
  part(c, 'M-10 -7C-12 0 -10.6 6 -8.8 7.4Q0 10 9 7.2C10.6 4 11.4 -1 9.6 -7Q0 -10.4 -10 -7Z', plate, {
    sh: 2.4,
    inside: (k) => { line(k, 'M0.8 -9V8', dark(plate, 0.6), 1); line(k, 'M-9.6 1Q0 5 10.4 0.6', r.trim, 1.2); },
  });
  belt(c, 6.4, 9.2, '#3a2418', r.trim, r.acc.bright);
  part(c, gemD(0.8, -1.4, 2.6, 3.2), r.acc.mid, { sh: 1, hi: 0.6 });
  arm(c, -9.5, -4, -12.6, 2, -9, 6.4, plate, { w: 3, cuff: steel, hand: '#4a3326' });
  // Fur collar and braided beard
  part(c, 'M-11 -6L-9.6 -10.4L-6.6 -9L-5 -11.6L-1.6 -10L1 -11.8L3.8 -10L7 -11.4L8.4 -8.6L11 -7L8.4 -4.8L6.4 -2.6L3.6 -4.6L1 -2L-2 -4.4L-5 -2.2L-7.2 -4.8Z', '#d6b98c', { sh: 1.4 });
  pauldron(c, -10.5, -5, 1.18, steel, r, { spikes: r.tier >= 2 ? 1 : 0 });
  pauldron(c, 9.8, -5.4, 1, steel, r, { flip: -1 });
  mantle(c, r, 9);
  part(c, 'M-4.6 -13C-5 -6 -1.6 -2.4 1.6 1.4C4.6 -2.4 8.4 -6 7.6 -13Z', '#a4582a', { sh: 1.4, inside: (k) => line(k, 'M-1.6 -10L0.6 -2M2 -10V0M5 -10L3 -2', '#5b2a12', 0.8) });
  part(c, circleD(1.6, -2.2, 1.3), r.trim, { sh: 0.5, hi: 0.3 });
  // Great helm
  part(c, 'M-6 -22.4C-12.6 -22.6 -15.6 -27.4 -14 -33C-12 -29.6 -9 -28 -4 -27.6Z', '#efe0c0', { sh: 1.4, dark: '#a37b52' });
  part(c, 'M7.4 -22.6C13 -23.4 15.4 -28 13.6 -33C12 -29.8 9.6 -28.4 5.4 -27.8Z', '#efe0c0', { sh: 1.4, dark: '#a37b52' });
  part(c, 'M-7.6 -11.4C-9.4 -21 -5.6 -28.4 1 -28.6C7.6 -28.4 10.8 -21 9.6 -11.6L4.8 -9.6L3.4 -13.4L0.6 -13.4L-1.4 -9.6Z', steel, {
    sh: 2, inside: (k) => { line(k, 'M2.2 -30V-20', r.trim, 2.1); line(k, 'M-8 -20Q2 -23.6 10 -20', dark(steel, 0.55), 0.9); },
  });
  fill(c, 'M-3.6 -18.2L8.6 -18.8L8.4 -15.2L3.4 -14.8L2.2 -12.6L0.6 -14.8L-3.2 -14.4Z', '#120a12');
  for (const ex of [-0.4, 5.4]) {
    fill(c, `M${ex - 1.5} -17.4L${ex + 1.7} -16.7L${ex + 0.4} -15.5L${ex - 1.4} -16Z`, '#ffcf4d');
    r.glow.push((k) => glow(k, ex, -16.6, 4, '#ffb02e', 0.7));
  }
  crown(c, r, 1.2, -27);
  // Tower shield
  c.save();
  c.translate(11.4, 4.6 + bob(r, 0.4));
  part(c, 'M-6 -11.4Q0 -14.4 6.2 -11.4L6.6 6Q5.6 11 0.2 14Q-5.4 11 -6.4 6Z', r.trim, { sh: 1.8 });
  part(c, 'M-4.2 -9.8Q0 -12 4.4 -9.8L4.7 5.2Q3.8 9 0.2 11.4Q-3.6 9 -4.5 5.2Z', '#a33a20', {
    sh: 1.8,
    inside: (k) => { fill(k, 'M0.1 -14H8V14H0.1Z', 'rgba(40,10,20,.3)'); line(k, 'M-5 -3.6L0.1 -7.6L5.4 -3.6', r.trim, 1.3); line(k, 'M-5 5.4L0.1 9L5.4 5.4', r.trim, 1); },
  });
  part(c, gemD(0.1, 0.8, 2.9, 4), r.acc.mid, { sh: 1.1, hi: 0.7 });
  c.restore();
  r.glow.push((k) => glow(k, 11.4, 5.4, 6 + r.tier * 1.6, r.acc.mid, 0.2 + r.tier * 0.07));
}

/** Tessa: valkyrie warden, winged circlet, long braid, kite shield, maul. */
function tessa(c, r) {
  const steel = r.tier >= 3 ? '#d6a24a' : '#8f9d94';
  const skin = '#d99a6c';
  const hair = '#b5421c';
  cape(c, r, '#1f6a46', { lining: '#0e3a2c', spread: 12, len: 16 });
  const b = r.w * 1.6 + (r.moving ? 5 : 0);
  // Braid
  for (let i = 0; i < 6; i++) {
    const t = i / 5;
    part(c, circleD(-7 - t * 5 - b * t, -17 + i * 4.1, 2.9 - t * 0.9, 2.7), i % 2 ? hair : light(hair, 0.14), { sh: 1 });
  }
  part(c, circleD(-12.4 - b, 6.6, 1.7), r.trim, { sh: 0.6 });
  // Maul, planted upright
  c.save(); c.translate(-12.5, 2); c.rotate(-0.12 + r.w * 0.02);
  shaft(c, 0, 17, 0, -18, 1.15, '#5e3b22', r.trim);
  part(c, 'M-7 -26L-4.6 -28.6H4.6L7 -26V-18.6L4.6 -16H-4.6L-7 -18.6Z', '#7b8a80', {
    sh: 1.9, inside: (k) => { line(k, 'M-3.6 -30V-14M3.6 -30V-14', '#3c4943', 0.9); fill(k, gemD(0, -22.2, 2.1, 3), r.acc.mid); },
  });
  part(c, 'M-1.8 -28.6L0 -33L1.8 -28.6Z', r.trim, { sh: 0.6 });
  c.restore();
  if (r.tier >= 2) r.glow.push((k) => glow(k, -9.9, -20, 8, r.acc.mid, 0.2 + r.tier * 0.06));
  legs(c, r, { pant: '#3b2f2a', boot: steel, cuff: r.trim, gap: 3.8, w: 2.6 });
  // Plated battle skirt
  for (const [d, k] of [['M-7 3L-10.6 11.4L-5.4 13.4L-3 4Z', 0.1], ['M7 3L10 11.4L5 13.4L3 4Z', 0.18], ['M-3.6 3L-4.4 13.6L0.6 15.4L5 13.6L3.6 3Z', 0]]) {
    part(c, d, dark('#2c7a52', k), { sh: 1.3 });
  }
  line(c, 'M-4 12.6L0.6 14.2L4.6 12.6', r.trim, 1);
  part(c, 'M-7.6 -7C-8.4 -2 -6.4 2 -6.2 5.4Q0 7.6 6.4 5.4C6.8 2 8.2 -2 7.6 -7Q0 -10 -7.6 -7Z', steel, {
    sh: 1.9, inside: (k) => { line(k, 'M-7 -1.6C-4 1.6 -1 1.4 0.8 -1C2.6 1.4 5.4 1.4 8 -1.8', dark(steel, 0.5), 1); fill(k, 'M-2.4 -10L0.8 -4.6L4 -10Z', '#2c7a52'); },
  });
  belt(c, 4.4, 6.6, LEATHER, r.trim, r.acc.bright);
  arm(c, -7.4, -4.6, -11, 0, -12, 4.4, '#2c7a52', { cuff: steel, hand: skin });
  pauldron(c, -7.8, -5.4, 0.92, steel, r);
  pauldron(c, 7.4, -5.4, 0.8, steel, r, { flip: -1 });
  mantle(c, r);
  face(c, { skin, eye: '#5fbf6a', brow: '#7a260c', mood: 'fierce', lash: true });
  fill(c, 'M-0.6 -12.6h.5v.5h-.5zM0.8 -12h.5v.5h-.5zM6 -12.4h.5v.5h-.5z', '#a55a38');
  part(c, 'M-7 -11.4C-10.4 -20 -6 -27.6 1.4 -27.2C7.6 -27 10 -21.6 8.8 -16.4C7.4 -17.4 6.4 -19.4 5.8 -21.4C3.6 -18.6 -1 -17.6 -3.2 -17.6C-3.6 -15 -4.8 -13 -7 -11.4Z', hair, { sh: 1.5, inside: (k) => line(k, 'M0 -28C-4 -24 -6 -19 -6.4 -13M3 -27C1 -23 -1 -20 -3 -18', dark(hair, 0.45), 0.8) });
  // Winged circlet
  part(c, 'M-7.8 -20.4Q1.4 -24.4 9 -20.6L8.8 -18.4Q1.4 -22 -7.4 -18Z', r.trim, { sh: 0.7 });
  part(c, 'M-5.6 -19.6C-9 -22 -13.4 -25.6 -13.6 -31C-10.8 -28.8 -9 -29 -7.6 -29.6C-7.2 -27.4 -5.6 -27.2 -4.6 -27C-3.4 -24.6 -3.4 -21.6 -5.6 -19.6Z', '#f4ead2', { sh: 1.2, dark: '#b69a70', inside: (k) => line(k, 'M-6 -21C-8 -24 -11 -27 -12.6 -30M-5 -22L-7.4 -28', '#a88858', 0.7) });
  part(c, gemD(3.4, -21.4, 1.7, 2.2), '#4fd18a', { sh: 0.6, hi: 0.4 });
  crown(c, r, 1.4, -25.6);
  // Kite shield
  c.save(); c.translate(11.2, 2.6 + bob(r, 0.4)); c.rotate(0.06);
  part(c, 'M-6.6 -8.6Q0 -13 6.6 -8.6C7 -1 5.4 7.6 0 14.6C-5.4 7.6 -7 -1 -6.6 -8.6Z', r.trim, { sh: 1.6 });
  part(c, 'M-4.9 -7.4Q0 -10.8 4.9 -7.4C5.2 -1 4 6 0 11.6C-4 6 -5.2 -1 -4.9 -7.4Z', '#23694a', {
    sh: 1.6,
    inside: (k) => { fill(k, 'M0 8C-4.6 2 -3.4 -4.6 0 -8C3.4 -4.6 4.6 2 0 8Z', '#7fd8a0'); line(k, 'M0 9V-7M0 2L-2.6 -1M0 2L2.6 -1M0 -1.6L-1.8 -4M0 -1.6L1.8 -4', '#23694a', 0.8); },
  });
  c.restore();
}

/** Nori: tide-singer with a cresting-wave veil and a swinging lantern staff. */
function nori(c, r) {
  const skin = '#f3d0b8';
  const robe = '#1f7fb8';
  const b = r.w * 1.3 + (r.moving ? 4 : 0);
  // Wave veil trailing behind
  part(c, `M-3 -26C-12 -27 -14 -16 ${-12 - b * 0.5} -6C${-12 - b} 3 ${-15 - b} 9 ${-18 - b * 1.4} 12C${-13 - b} 13 ${-9 - b} 11 ${-6 - b * 0.5} 6C-5 -2 -3 -12 0 -20Z`, '#8fd6ef', { sh: 2, dark: '#3b8fc2', inside: (k) => line(k, `M-6 -24C-11 -16 ${-9 - b * 0.4} -4 ${-13 - b} 8M-3 -20C-7 -12 ${-6 - b * 0.4} 0 ${-9 - b * 0.7} 8`, '#d9f5ff', 0.9) });
  part(c, circleD(-3.4 - r.step * 2, 19 - r.lift2, 3.4, 1.9), '#2a3d66', { sh: 0.8 });
  part(c, circleD(4 + r.step * 2, 19 - r.lift1, 3.4, 1.9), '#23335a', { sh: 0.8 });
  // Bell robe with foam hem
  part(c, `M-6 -7C-7 2 -10 10 ${-11 - b * 0.3} 17C-8 19 -6 16.6 -3.6 18C-1 19.6 1 17 3.6 18.2C6 19.4 8 17 ${10.6 - b * 0.2} 17C9 10 6.6 2 6 -7Q0 -9.8 -6 -7Z`, robe, {
    sh: 2.4,
    inside: (k) => {
      fill(k, `M-13 13.4C-9 11 -8 15 -5 13.6C-2 12 -1 15 2 13.6C5 12.2 7 15 12 12.6V22H-13Z`, '#e9fbff');
      line(k, 'M-13 12.6C-9 10.2 -8 14.2 -5 12.8C-2 11.2 -1 14.2 2 12.8C5 11.4 7 14.2 12 11.8', r.trim, 1);
      line(k, 'M-3 2L-5.6 12M4 2L6 11', dark(robe, 0.5), 0.9);
    },
  });
  part(c, 'M-2.6 -7.6L0.8 -3.4L4 -7.6L4.4 11.4L0.8 14L-2.8 11.4Z', '#eefaff', { sh: 1, dark: '#a9cfe6', inside: (k) => { line(k, 'M0.8 2C-1.4 4 3 6 0.8 8C-1 9.6 2.4 10.6 0.8 12', '#3aa6da', 1); } });
  belt(c, 1.8, 5.6, '#15507f', r.trim, r.acc.bright);
  // Staff + lantern
  c.save(); c.translate(12.4, 0);
  shaft(c, -0.6, 19, 0.6, -19, 1, '#8b9fb8', r.tier >= 2 ? r.trim : null);
  part(c, 'M0.6 -18C-3.4 -24 1 -31 7 -28.6C11 -26.6 10.4 -21.4 7 -21.2C8.6 -23 7.6 -26 5 -26C1.6 -26 1.6 -22 2.4 -18Z', r.trim, { sh: 1 });
  c.restore();
  const lx = 19 + r.w2 * 0.9;
  line(c, `M19 -21.6L${lx} -17.6`, INK, 0.9);
  part(c, `M${lx - 3} -16.8L${lx} -19L${lx + 3} -16.8Z`, r.trim, { sh: 0.5 });
  orb(c, r, lx, -12.9, 3.5, '#5fd3ff');
  line(c, `M${lx - 3.2} -16.4L${lx - 2.4} -9.8H${lx + 2.4}L${lx + 3.2} -16.4M${lx} -16.4V-9.8`, dark('#5a7da6', 0.3), 0.8);
  // Wide sleeves
  part(c, 'M5 -6.4C9 -5 11 -2 13.6 -1.6L12.6 5.8C8 5.4 4.8 2 3.8 -1Z', dark(robe, 0.14), { sh: 1.4, inside: (k) => line(k, 'M12.6 -3L11.4 7', '#e9fbff', 1.8) });
  part(c, circleD(13, 1.6, 1.9), skin, { sh: 0.7 });
  part(c, `M-5 -6.6C-9 -4 -11 1 ${-12 - b * 0.2} 6.6C-8.6 8.8 -5.6 7.6 -3.6 4.6Z`, robe, { sh: 1.4, inside: (k) => line(k, 'M-14 4.8C-10 8 -7 7.4 -3 3.4', '#e9fbff', 1.9) });
  part(c, circleD(-6.2, 7.4, 1.7), skin, { sh: 0.7 });
  if (r.tier >= 3) { pauldron(c, -6.6, -5.6, 0.66, robe, r); pauldron(c, 6.6, -5.6, 0.6, robe, r, { flip: -1 }); }
  mantle(c, r, 7.4);
  face(c, { skin, eye: '#2ba3e6', brow: '#4b9cc4', mood: 'soft', lash: true });
  // Bob + cresting wave hood
  const hair = '#c5ecfa';
  part(c, 'M-7.4 -8.8C-10.4 -17 -7 -26 1 -26.4C8 -26.2 11 -19 9.4 -11C8 -12.4 7.8 -16 7 -19.6C4 -17 -0.6 -16.6 -2.8 -17.4C-2.6 -13 -4.4 -9.8 -7.4 -8.8Z', hair, { sh: 1.5, dark: '#6db7dc', inside: (k) => line(k, 'M2 -26C-2 -23 -4 -19 -4.4 -11M5 -25C3.4 -22 1 -19 -1 -17.6', '#5ba6d0', 0.8) });
  part(c, 'M-8.4 -13C-13.4 -22 -8 -31.4 1.4 -31C7 -30.8 12.4 -27.6 13.4 -22C10.6 -24.4 8 -24 7.8 -21.4C5.6 -24.6 0 -25.6 -3.4 -21.6C-5.6 -19 -5.8 -15.6 -8.4 -13Z', robe, { sh: 1.7, inside: (k) => { line(k, 'M-8 -15C-6.4 -20 -4.6 -24.6 1.6 -25.4C6 -25.8 8 -23.4 8.2 -22', '#e9fbff', 1.7); line(k, 'M-10.4 -17C-10 -25 -3 -29.4 3 -28.8C8 -28.2 10.8 -26 12.4 -23.6', light(robe, 0.35), 0.9); } });
  part(c, 'M-4.4 -23.2A3.4 3.4 0 1 0 0.6 -19.4A3 3 0 0 1 -4.4 -23.2Z', '#ffe08a', { sh: 0.6 });
  crown(c, r, 2, -29.4);
}

/** Mira: wandering herbalist, broad leaf-pinned hat, moss cape, swinging censer. */
function mira(c, r) {
  const skin = '#e6b48c';
  const hair = '#7d4522';
  const b = r.w * 1.4 + (r.moving ? 4 : 0);
  part(c, `M-4 -20C-11 -16 ${-11 - b * 0.4} -6 ${-13 - b} 4C${-13 - b} 8 ${-10 - b} 9 ${-8 - b * 0.6} 7C${-9 - b * 0.4} 10 -5 10 -3 6L4 -14Z`, hair, { sh: 1.8, inside: (k) => line(k, `M-6 -16C-10 -8 ${-9 - b * 0.5} 0 ${-11 - b} 7M-3 -14C-6 -6 ${-5 - b * 0.4} 2 -7 8`, dark(hair, 0.5), 0.9) });
  legs(c, r, { pant: '#5b4630', boot: '#6b4329', cuff: '#a87b45', gap: 3.2, w: 2.3 });
  // Layered travelling dress
  part(c, `M-5.8 -7C-6 0 -9.4 8 ${-10 - b * 0.3} 14.4C-5 17.4 4 17.4 9.6 14.2C8.6 8 6.4 0 6 -7Q0 -9.8 -5.8 -7Z`, '#8a5f24', {
    sh: 2.2,
    inside: (k) => { fill(k, 'M-3 -8L0.8 -4L4.4 -8L5.6 20H-4.4Z', '#efdcae'); line(k, 'M-3.4 0L-4.2 18M4.4 0L5.4 18', dark('#8a5f24', 0.5), 0.9); line(k, 'M-12 12.6Q0 16.8 12 12.4', r.trim, 1.3); fill(k, starD(0.8, 8.4, 2.6, 0.45, 6), '#7a9a3a'); },
  });
  // Moss shoulder-cape
  part(c, `M-6.4 -8C-10 -4 -12 2 ${-13 - b * 0.6} 8L-9.4 6.8L-8 9.6L-5.4 6L-3 7.4L-1.6 2L1 -2.6L4 0.6L8.4 1.6L7 -7Q0 -10.4 -6.4 -8Z`, '#56782c', { sh: 1.9, inside: (k) => { for (const [x, y] of [[-8, 0], [-5, 4], [-10, 5], [-4, -3], [4, -3], [6, -0.6], [-7, -5]]) fill(k, circleD(x, y, 1.1, 0.8), '#86a83e'); } });
  belt(c, 4, 6.2, LEATHER, r.trim, r.acc.bright);
  // Satchel with scrolls
  line(c, 'M4.6 -7L-6.4 6', '#4a2d1a', 1.5);
  part(c, 'M-10.6 5.4L-9.4 1.6L-7.6 6M-7.6 5.6L-5.8 2L-4.8 6Z', '#f2e3bb', { sh: 0.5, ink: 0.7 });
  part(c, 'M-12 5H-3.6L-3.8 11.6Q-7.8 13 -11.8 11.6Z', '#8c5a30', { sh: 1.2, inside: (k) => fill(k, 'M-12.4 4H-3V8L-7.8 9.8L-12.4 8Z', '#a87040') });
  fill(c, circleD(-7.8, 8.8, 0.9), GOLD);
  // Gnarled staff
  part(c, 'M10.8 19.4C9.8 8 11.6 -4 10.6 -16C10 -22 13 -27.4 18 -27C22 -26.4 22.4 -21.6 19.4 -20.8C20.4 -23 19 -24.8 17 -24.2C13.6 -23.4 13.6 -18.6 13.4 -15C13.6 -4 12.2 8 13.2 19.4Z', '#74492a', { sh: 1, inside: (k) => line(k, 'M12 16C11.4 4 12.8 -8 12 -18', '#3e2414', 0.7) });
  part(c, 'M11 -17C8 -18 6.6 -21 7.4 -23.6C10 -23 11.6 -20.6 11 -17Z', '#8dbb3f', { sh: 0.9 });
  const sx = 19.6 + r.w2 * 1.6;
  line(c, `M19.4 -21L${sx - 2.4} -13.4M19.4 -21L${sx + 2.4} -13.4M19.4 -21L${sx} -13.4`, GOLD_DK, 0.7);
  part(c, `M${sx - 4} -13.2H${sx + 4}C${sx + 4} -8 ${sx + 1.8} -6.6 ${sx} -6.6C${sx - 1.8} -6.6 ${sx - 4} -8 ${sx - 4} -13.2Z`, GOLD, { sh: 1.2, inside: (k) => fill(k, `M${sx - 2.4} -11.4h1.2v2.4h-1.2zM${sx - 0.6} -11.4h1.2v2.8h-1.2zM${sx + 1.2} -11.4h1.2v2.4h-1.2z`, '#5b2a12') });
  r.glow.push((k) => {
    glow(k, sx, -11, 8 + r.tier, '#ffb648', 0.55);
    for (let i = 0; i < 3; i++) { k.fillStyle = `rgba(240,225,170,${0.42 - i * 0.12})`; k.beginPath(); k.arc(sx + Math.sin(i * 2 + r.p) * 2.4, -15.6 - i * 3.8, 1.7 + i * 0.7, 0, 7); k.fill(); }
  });
  arm(c, 6, -5, 9.4, -1, 11.8, 2, '#a87b45', { hand: skin, cuff: '#efdcae' });
  arm(c, -6.2, -5, -8.6, 0.4, -5, 3.6, '#a87b45', { hand: skin, cuff: '#efdcae' });
  if (r.tier >= 3) { pauldron(c, -7, -5.8, 0.7, '#56782c', r); pauldron(c, 7, -5.8, 0.62, '#56782c', r, { flip: -1 }); }
  mantle(c, r, 7.6);
  face(c, { skin, eye: '#d08a18', brow: '#5a2f14', mood: 'soft', lash: true });
  part(c, 'M-6.4 -8C-9.6 -14 -8.4 -22 -4 -24L6 -24C9.4 -22 9.8 -16 8.8 -11C7.6 -13.6 7.8 -17 6.6 -19.4C3 -17.4 -1 -17.4 -3.2 -17.8C-3 -14 -4 -10.4 -6.4 -8Z', hair, { sh: 1.4 });
  // Hat
  part(c, `M-15 -17.4C-10 -23.6 12 -24.6 16.4 -19.6C12 -18.6 8 -20.4 2 -20.2C-5 -20 -9 -16.4 -15 -17.4Z`, '#5f7d32', { sh: 1.3 });
  part(c, 'M-7.4 -21.4C-6.4 -28 -3 -33.6 2.6 -32.2C4 -35 8 -34.6 8.4 -32.4C6.6 -32.8 6.4 -31 7 -29.4C8.4 -27 8.6 -24.6 8.4 -22Q0.4 -24.4 -7.4 -21.4Z', '#6d8f3a', { sh: 1.8, inside: (k) => line(k, 'M-2 -30C-3.4 -27 -4 -25 -4 -22', dark('#6d8f3a', 0.45), 0.8) });
  part(c, 'M-7.8 -21.8Q0.4 -25.6 8.6 -22.6L8.6 -20.4Q0.4 -23 -8 -19.6Z', '#7a4520', { sh: 0.6 });
  part(c, 'M5 -22.8C5.4 -26.6 8.6 -28.4 11.6 -28C11.4 -25 8.8 -22.4 5 -22.8Z', '#e8a13a', { sh: 0.8 });
  part(c, circleD(4.6, -22.6, 1.6), r.trim, { sh: 0.6 });
  crown(c, r, 1, -22.6, 0.02);
}

/** Pyra: living-flame hair, split battle-coat, floating grimoire, fire in hand. */
function pyra(c, r) {
  const skin = '#f5ccae';
  const coat = '#b3261e';
  const lean = -2 + r.w * 1.6 - (r.moving ? 3 : 0);
  // Flame mane (behind): three nested tongues that lick with the loop
  const mane = (k, col, dk) => part(c, `M4 -12C-4 -9 ${-9 * k} -8 ${-14 * k + lean} ${-5 * k}C${-12 * k + lean * 0.6} -10 ${-14 * k + lean * 0.4} -13 ${-21 * k + lean} ${-15 * k}C${-15 * k + lean * 0.4} -17 ${-13 * k} -19 ${-19 * k + lean} ${-27 * k}C${-12 * k + lean * 0.4} ${-24 * k} -9 ${-24 * k} ${-10 * k + lean} ${-36 * k}C${-5 + lean * 0.4} ${-31 * k} -2 ${-29 * k} ${1 + lean} ${-38 * k}C${4 + lean * 0.3} ${-32 * k} 5 -29 9 -22Z`, col, { sh: 1.6, dark: dk, ink: k === 1 ? 0.85 : 0 });
  mane(1, '#d93a1c', '#8c1c24');
  mane(0.84, '#f7741f', '#e04f1c');
  mane(0.66, '#ffb63e', '#ff9128');
  legs(c, r, { pant: '#3a1c26', boot: '#5e1f22', cuff: r.trim, gap: 3.2, w: 2.2 });
  const b = r.w * 1.4 + (r.moving ? 5 : 0);
  // Coat tails
  part(c, `M-5 2C-8 8 -11 12 ${-14 - b} 15.6L${-9 - b * 0.6} 14.6L${-7 - b * 0.4} 18L-1.6 9L1.4 4Z`, coat, { sh: 1.7, inside: (k) => line(k, `M${-14 - b} 13.4L-9 13L-7 16L-1 7`, r.trim, 1.3) });
  part(c, `M5 2C7 7 9 11 ${11 - b * 0.4} 14.6L7 13.6L5 16.4L1.6 8L0 4Z`, dark(coat, 0.2), { sh: 1.4, inside: (k) => line(k, 'M12 12.8L7 11.6L5 14.4L1 6', r.trim, 1.2) });
  part(c, 'M-6 -7C-6.4 -1.6 -4.8 1 -5.4 4.6Q0 6.4 5.6 4.6C5 1 6.6 -1.6 6 -7Q0 -9.6 -6 -7Z', coat, { sh: 1.7, inside: (k) => { fill(k, 'M-1.8 -9L1 -1L4 -9Z', '#2a121c'); line(k, 'M-2 -8.4L1 -0.6L4.2 -8.4M1 -0.6V6', r.trim, 1); } });
  belt(c, 3.6, 5.6, '#2a121c', r.trim, r.acc.bright);
  // Off-hand tome, floating
  const by = 1.6 + r.w * 1.6;
  c.save(); c.translate(-13.6, by); c.rotate(-0.2);
  part(c, 'M-7.6 -3.4L0 -1.6L7.6 -3.4V6L0 8L-7.6 6Z', '#5e1420', { sh: 1 });
  part(c, 'M-6.6 -5Q-3 -6 0 -2.8Q3 -6 6.6 -5V4.2Q3 3.4 0 6Q-3 3.4 -6.6 4.2Z', '#fbeecb', { sh: 0.8, dark: '#d0a872', inside: (k) => line(k, 'M-5 -2.8L-1.6 -2M-5 -0.6L-1.6 0.2M-5 1.6L-1.6 2.4M5 -2.8L1.6 -2M5 -0.6L1.6 0.2', '#a4522c', 0.7) });
  line(c, 'M0 -2.8V6', '#8a4a2c', 0.8);
  c.restore();
  r.glow.push((k) => { glow(k, -13.6, by - 4, 10, '#ff9a3c', 0.35 + r.tier * 0.06); flame(k, -13.6, by - 3, 2.6 + r.tier * 0.25, 6.6 + r.tier, r.w * 1.2); });
  arm(c, -5.8, -5, -9, -1, -11.6, 2.6 + r.w, coat, { hand: skin, cuff: r.trim, w: 2 });
  arm(c, 5.8, -5, 10, -3.2, 13.6, -6.6, coat, { hand: skin, cuff: r.trim, w: 2.05 });
  const s = 1 + r.tier * 0.1;
  r.glow.push((k) => { glow(k, 15, -12, 13 * s, '#ff8a2a', 0.62); flame(k, 14.8, -7.4, 4.3 * s, 12 * s, r.w * 2); });
  part(c, 'M-7.8 -3.6L-9 -12.6L-3 -9L1 -7L4.6 -9L9.8 -12.4L7.4 -3.8L1 -5Z', dark(coat, 0.06), { sh: 1.3, inside: (k) => line(k, 'M-9 -12L-6.4 -4M9.6 -12L6.6 -4', r.trim, 1.1) });
  if (r.tier >= 3) pauldron(c, -7, -5.4, 0.72, coat, r, { spikes: 1 });
  mantle(c, r, 7.6);
  face(c, { skin, eye: '#ffa61f', brow: '#9c2c12', mood: 'fierce', lash: true });
  part(c, `M-6.8 -9.6C-10 -16 -8 -25 0 -26.6C7 -27.4 10.6 -22 9.2 -15.4C7.8 -16.6 7 -18.6 6.6 -20.6C5.2 -18 3.6 -17.2 2 -16.6C2 -18 1.8 -19.4 1.4 -20.4C-0.4 -17.8 -2.4 -17 -4 -16.6C-3.8 -13.6 -5 -11 -6.8 -9.6Z`, '#f2661f', { sh: 1.4, dark: '#b52a1a', inside: (k) => line(k, 'M3 -27C0 -24 -3 -22 -5.4 -14M6 -26C4.4 -23.6 3.6 -22 3 -18.6', '#ffc24a', 1) });
  part(c, gemD(-4.6, -20.6, 1.9, 2.8), r.trim, { sh: 0.7 });
  fill(c, gemD(-4.6, -20.6, 0.9, 1.4), '#fff2b0');
  crown(c, r, 2, -25.4);
}

/** Ignis: obsidian archmage, white lion mane and beard, solar-ring sceptre. */
function ignis(c, r) {
  const skin = '#cf9670';
  const coat = '#2f2836';
  cape(c, r, '#2a2230', { lining: '#8e1f1c', spread: 13, len: 18, front: 8 });
  const m = r.w * 1.2 + (r.moving ? 3 : 0);
  part(c, `M4 -10C-6 -5 ${-11 - m} -4 ${-15 - m} 1C${-14 - m} -5 ${-13 - m} -8 ${-20 - m} -9C${-15 - m} -12 ${-13 - m} -14 ${-19 - m} -21C${-12 - m * 0.6} -20 -10 -22 ${-12 - m} -31C${-6 - m * 0.4} -27 -4 -28 ${-2 - m} -34C2 -29 7 -26 8 -20Z`, '#e9e4ea', { sh: 2, dark: '#8f86a6', inside: (k) => line(k, `M-3 -11C-8 -8 -11 -6 ${-13 - m} -2M-4 -16C-9 -15 -12 -11 ${-17 - m} -10M-4 -20C-9 -18 -12 -18 ${-16 - m} -20M-2 -24C-6 -24 -9 -26 ${-10 - m} -29`, '#a79dbb', 0.9) });
  legs(c, r, { pant: '#1d1824', boot: '#3b2c33', cuff: r.trim, gap: 3.6, w: 2.6 });
  part(c, 'M-6.8 -7C-7 0 -9 9 -9.6 14.8L-4.4 16.4L-1 7L1 16.4L8.8 14.4C8.2 8 7 0 6.8 -7Q0 -9.8 -6.8 -7Z', coat, {
    sh: 2,
    inside: (k) => {
      fill(k, 'M-1.6 -9H3.4L3 7H-1Z', '#8e1f1c');
      line(k, 'M-1.8 -9L-1.2 7L-5 17M3.6 -9L3 7L1 17', r.trim, 1.1);
      emberCracks(k, 'M-9 12L-6.4 8L-7 4L-4.4 1M8.6 11L6 7.6L6.6 3', r);
    },
  });
  belt(c, 4.6, 6.6, '#17131c', r.trim, r.acc.bright);
  // Sceptre: molten sun in a gilded ring
  c.save(); c.translate(13, 0);
  shaft(c, 0.2, 19.4, 0, -14, 1.15, '#3a2c38', r.trim);
  part(c, 'M-2.4 -13L0 -17L2.4 -13L1.4 -10.6H-1.4Z', r.trim, { sh: 0.6 });
  c.save(); c.translate(0, -22); c.rotate(r.w * 0.12);
  for (let i = 0; i < 8; i++) { c.save(); c.rotate(i * Math.PI / 4); part(c, `M-1.4 -6.4L0 ${i % 2 ? -8.6 : -10.8}L1.4 -6.4Z`, r.tier >= 3 ? GOLD : '#c96a24', { sh: 0.6, ink: 0.7 }); c.restore(); }
  c.lineWidth = 3; c.strokeStyle = INK; c.beginPath(); c.arc(0, 0, 6, 0, 7); c.stroke();
  c.lineWidth = 1.7; c.strokeStyle = r.tier >= 3 ? GOLD : '#d9803a'; c.stroke();
  c.restore(); c.restore();
  orb(c, r, 13, -22, 3.5, '#ff7a1f');
  arm(c, 6.6, -5, 9.6, -0.6, 13, 0, coat, { hand: skin, cuff: r.trim, w: 2.5 });
  arm(c, -6.6, -5, -9.6, 0, -6.4, 4.4, coat, { hand: skin, cuff: r.trim, w: 2.5 });
  part(c, 'M-8.4 -3L-11 -13.4L-3.4 -9.4L1 -6L5 -9.4L11 -13L8.2 -3L1 -4.6Z', coat, { sh: 1.4, inside: (k) => { line(k, 'M-10.8 -13L-7.4 -3.4M10.8 -12.6L7.4 -3.4', '#d2341f', 1.7); } });
  if (r.tier >= 2) { pauldron(c, -8.2, -5, 0.86, '#54414f', r, { spikes: 1 }); }
  mantle(c, r, 8);
  face(c, { skin, eye: '#ff7a1f', brow: '#f3eef5', mood: 'fierce', blush: false });
  line(c, 'M-0.4 -19.4L1.6 -11.4', '#8e4436', 0.9);
  // Beard, brow band, swept crest
  part(c, 'M-5.4 -13C-5.6 -7 -2.4 -4.4 0.6 -3.4L2.4 0L4.6 -3.6C7 -5.4 8.4 -9 8 -12.4C6.4 -10.8 5 -11.4 3.8 -11.4C2 -11.4 0 -10 -2 -11Z', '#e9e4ea', { sh: 1.2, dark: '#9f95b4', inside: (k) => line(k, 'M0 -9L1.6 -3M4.4 -9.4L3.2 -3', '#a79dbb', 0.7) });
  line(c, 'M2.6 -9.2L5 -9.5', '#5c2020', 0.8);
  part(c, 'M-6.8 -12C-9.6 -18 -7.6 -26 0.4 -27.4C2 -29.4 5 -30.4 7.6 -29.6C6.4 -28.4 6.4 -27 7.6 -25.6C9.6 -23.6 10 -20 9 -17C7.6 -19 6 -20 4 -20.6C1 -19.4 -2.4 -19.4 -4 -18.6C-4 -16 -5 -13.4 -6.8 -12Z', '#f6f1f6', { sh: 1.5, dark: '#9f95b4', inside: (k) => line(k, 'M2 -28C-2 -25 -5 -21 -5.6 -15M5.6 -28C3 -25 2 -23 1.6 -20.4', '#ab9fc0', 0.8) });
  part(c, 'M-7.4 -19.4Q1 -22.4 9.2 -19.6V-17.4Q1 -20 -7 -17Z', '#241a26', { sh: 0.5 });
  part(c, gemD(3.6, -19.7, 1.8, 2), '#ff4a2a', { sh: 0.6 });
  r.glow.push((k) => glow(k, 3.6, -19.7, 4.5, '#ff5a2a', 0.6));
  crown(c, r, 1.2, -26.4);
}

/** Sora: feather-mantled wind dancer, long scarf, twin crescent knives. */
function sora(c, r) {
  const skin = '#f2c9aa';
  const hair = '#3fd0bd';
  const s = r.w * 2 + (r.moving ? 6 : 0);
  const s2 = r.w2 * 2;
  // Twin scarf streamers
  part(c, `M-2 -8C-9 -12 ${-15 - s} -4 ${-20 - s} -9C${-23 - s} -11 ${-25 - s} -10 ${-28 - s} ${-7 + s2}C${-24 - s} -5 ${-22 - s} -2 ${-17 - s} -2C-11 -1 -7 -4 -2 -4Z`, '#f7fffb', { sh: 1.5, dark: '#8fd6c4', inside: (k) => line(k, `M${-25.6 - s} -12V-2`, '#2fae94', 2.2) });
  part(c, `M-3 -6C-8 -3 ${-11 - s * 0.7} 4 ${-15 - s * 0.8} 4C${-18 - s} 4 ${-19 - s} ${6 + s2} ${-21 - s} ${9 - s2}C${-15 - s} 11 ${-10 - s * 0.6} 8 -3 -2Z`, '#d8f7ea', { sh: 1.4, dark: '#6cc3ad', inside: (k) => line(k, `M${-18.6 - s} 0V14`, '#2fae94', 2) });
  legs(c, r, { pant: '#24514d', boot: '#3b6b5f', cuff: '#e8fff5', gap: 4, w: 2.1 });
  part(c, 'M-5.4 2L-8.6 9.6L-4.6 8.4L-3 11.6L0.6 7.6L4.4 11L5.4 8L8.4 8.6L5.4 2Z', '#0f8a76', { sh: 1.2, inside: (k) => line(k, 'M-8.6 8L-4.6 7L-3 10L0.6 6L4.4 9.4L5.4 6.6L9 7.2', r.trim, 0.9) });
  part(c, 'M-5.4 -7C-5.8 -2 -4.2 1 -5 4.6Q0 6.2 5.2 4.6C4.4 1 6 -2 5.4 -7Q0 -9.4 -5.4 -7Z', '#14a088', { sh: 1.6, inside: (k) => { fill(k, 'M-2 -9L1 2L4.4 -9Z', '#eafff6'); line(k, 'M-2 -3L4 -0.4M-1.4 0.4L3.4 2.4', '#0a5a4e', 0.8); } });
  belt(c, 3.6, 5.3, '#5b3a26', r.trim, r.acc.bright);
  const knife = (x, y, rot, fl) => {
    c.save(); c.translate(x, y); c.rotate(rot); c.scale(1, fl);
    part(c, 'M-2.8 -1H2.6V1H-2.8Z', '#3b2a24', { sh: 0.4 });
    part(c, 'M2.6 -2.2C8 -3.4 13 -1.6 16.6 5C11.4 2.2 7 2 2.6 1.8Z', '#e8f6f2', { sh: 1, dark: '#6fb8a8' });
    if (r.tier >= 2) line(c, 'M4 -2C8.6 -2.6 12.4 -0.6 15 3', r.acc.mid, 0.9);
    part(c, 'M1.6 -3H3.2V3H1.6Z', r.trim, { sh: 0.4 });
    c.restore();
  };
  // Back knife arm
  knife(-10.6, 5.4 + r.w * 0.6, 2.75, -1);
  arm(c, -5.4, -5, -9.6, 0, -10.4, 5.2 + r.w * 0.6, '#14a088', { w: 1.9, hand: skin, cuff: '#5b3a26' });
  // Feather mantle
  for (let i = 0; i < 5; i++) {
    c.save(); c.translate(-4.6 + i * 0.6, -6.6); c.rotate(0.95 - i * 0.33 + r.w * 0.04);
    part(c, `M-2 0C-3 5 -2.4 9 0 ${11.4 - i * 0.8}C2.4 9 2.8 5 1.8 0Z`, i % 2 ? '#dffcf0' : '#a7efd6', { sh: 1, dark: '#4db79d' });
    line(c, 'M0 1V9', '#4db79d', 0.5);
    c.restore();
  }
  knife(12.8, 1.6 - r.w * 0.8, -0.42, 1);
  arm(c, 5.4, -5, 9, -0.6, 12.6, 1.8 - r.w * 0.8, '#14a088', { w: 1.9, hand: skin, cuff: '#5b3a26' });
  if (r.tier >= 2) r.glow.push((k) => { glow(k, 21, -1, 8, r.acc.mid, 0.16 + r.tier * 0.06); glow(k, -19, 5, 7, r.acc.mid, 0.14 + r.tier * 0.05); });
  if (r.tier >= 3) pauldron(c, 6.2, -5.8, 0.62, '#14a088', r, { flip: -1 });
  mantle(c, r, 7);
  part(c, 'M-6.6 -8.6Q1 -11.4 7.6 -8.4L6.6 -4.4Q0.6 -2.6 -6 -4.6Z', '#f7fffb', { sh: 1.2, dark: '#8fd6c4' });
  face(c, { skin, eye: '#18b592', brow: '#12776c', mood: 'calm', lash: true });
  part(c, `M-6.4 -10C-9.6 -14 -9.8 -21 -5 -25C-9 -25.4 ${-13 - s * 0.5} -24 ${-18 - s * 0.8} -27C${-15 - s * 0.5} -29.6 -9 -30.4 -5 -28.6C0 -30.6 8.4 -28.4 9.8 -20.6C10 -18.6 9.8 -17 9.2 -15.6C8 -17.6 7.2 -19 6.4 -21.4C4 -18.6 0.6 -17.2 -2.6 -17.4C-2.6 -14.6 -4 -11.8 -6.4 -10Z`, hair, { sh: 1.5, inside: (k) => { line(k, `M3 -28.6C-2 -27 -5 -23 -5.6 -13M6 -27C4 -24 2 -20.6 -1 -18.6M-5 -27C-9 -28 -12 -27.6 ${-15 - s * 0.6} -27.4`, dark(hair, 0.42), 0.85); } });
  part(c, 'M-5.4 -19.4C-10 -20 -14.4 -17 -16.4 -11.6C-12 -12.4 -8 -13.6 -5.6 -16.6Z', '#fffdf4', { sh: 1, dark: '#94d9c2', inside: (k) => line(k, 'M-6 -18.4C-10 -17.6 -13 -15 -15 -12.4', '#5fbfa4', 0.7) });
  part(c, 'M-5.6 -21C-9 -23 -13.6 -22.6 -16.8 -19C-12.6 -18 -8.6 -17.6 -5.6 -18.6Z', '#c9f7e2', { sh: 0.9, dark: '#5fbfa4' });
  part(c, circleD(-5.2, -19.2, 1.5), r.trim, { sh: 0.5 });
  crown(c, r, 2, -27);
}

/** Zeph: goggled gale-runner with a glider pack and oversized storm sickles. */
function zeph(c, r) {
  const skin = '#dcab82';
  const hair = '#bfe25a';
  const s = r.w * 1.4 + (r.moving ? 4 : 0);
  // Folded glider wings
  for (const [k, y0, col] of [[0, -4, '#2f6a44'], [1, 2, '#3f8a55']]) {
    part(c, `M-3 ${y0 - 4}L${-19 - s} ${y0 - 14 + k * 9}L${-23 - s} ${y0 - 3 + k * 7}L${-17 - s} ${y0 - 1 + k * 5}L${-16 - s} ${y0 + 4 + k * 4}L-11 ${y0 + 3 + k * 2}L-8 ${y0 + 7}L-2 ${y0 + 4}Z`, col, { sh: 1.8, inside: (q) => { line(q, `M-3 ${y0 - 2}L${-23 - s} ${y0 - 3 + k * 7}M-3 ${y0}L${-16 - s} ${y0 + 4 + k * 4}M-3 ${y0 + 1}L-8 ${y0 + 7}`, r.trim, 1); } });
  }
  legs(c, r, { pant: '#57492f', boot: '#7a4b26', cuff: '#d9b45a', gap: 4.2, w: 3 });
  part(c, 'M-6.6 3L-7.6 10.4Q-4 12 -0.4 9.4L0.8 6L2 9.4Q5 12 8 10.2L6.6 3Z', '#6b5a38', { sh: 1.4 });
  // Bomber jacket
  part(c, 'M-6.6 -7C-8.4 -2 -7.4 2 -7 4.6Q0 7 7.2 4.6C7.6 2 8.4 -2 6.6 -7Q0 -9.8 -6.6 -7Z', '#3c5a34', { sh: 1.8, inside: (k) => { fill(k, 'M-1.8 -9L-1 6H3L3.8 -9Z', '#e8d9a8'); line(k, 'M-2 -9L-1.2 6M4 -9L3.2 6', '#8a6a2e', 1.1); line(k, 'M-7.6 3.4Q0 6 8 3.4', '#8a6a2e', 1.6); } });
  line(c, 'M-6 -6L6.4 3', '#5b3a22', 1.6);
  part(c, circleD(0.4, -1.2, 1.7), r.trim, { sh: 0.6 });
  const sickle = (x, y, rot, fl, far) => {
    c.save(); c.translate(x, y); c.rotate(rot); c.scale(fl, 1);
    shaft(c, 0, 6, 0, -9, 1, '#5b3a22', r.trim);
    part(c, 'M-1.6 -8C-2 -14 3 -19.6 10.6 -19C15 -18.6 18 -15.6 19.4 -10.6C15 -14.4 10.6 -15 7 -13C4 -11.4 2.6 -9.4 1.8 -7.4Z', far ? '#b9cfa8' : '#eef6dc', { sh: 1.4, dark: '#7ea556', inside: (k) => { if (r.tier >= 2) line(k, 'M0 -9C1 -14 5 -17.4 11 -17C14 -16.6 16.6 -14.6 18 -12', r.acc.mid, 1.4); } });
    part(c, circleD(0, -8, 1.9), r.trim, { sh: 0.6 });
    c.restore();
  };
  sickle(-9.6, 5 + r.w * 0.5, -0.5, -1, true);
  arm(c, -6.8, -4.6, -10, 0.2, -9.6, 5 + r.w * 0.5, '#3c5a34', { w: 2.4, hand: '#5b3a22', cuff: '#8a6a2e' });
  sickle(12, 2.6 - r.w * 0.7, 0.34, 1, false);
  arm(c, 6.8, -4.6, 10, -0.4, 12, 2.8 - r.w * 0.7, '#3c5a34', { w: 2.4, hand: '#5b3a22', cuff: '#8a6a2e' });
  if (r.tier >= 2) r.glow.push((k) => { glow(k, 23, -11, 10, r.acc.mid, 0.14 + r.tier * 0.06); glow(k, -21, -8, 8, r.acc.mid, 0.12 + r.tier * 0.05); });
  if (r.tier >= 3) { pauldron(c, -7, -5.6, 0.74, '#3c5a34', r); pauldron(c, 7, -5.6, 0.68, '#3c5a34', r, { flip: -1 }); }
  part(c, 'M-7.4 -6L-6 -10.4L-3 -8.4L1 -10L5 -8.6L7.6 -10L8 -5.4L4 -3.4L1 -5L-3 -3.4Z', '#efe2bd', { sh: 1.1, dark: '#b39a62' });
  mantle(c, r, 7.8);
  face(c, { skin, eye: '#23b59a', brow: '#5f7a1e', mood: 'soft' });
  part(c, 'M4.4 -10.6L6.4 -9.2L6 -10.6Z', '#fff', { sh: 0, hi: 0, ink: 0 });
  part(c, 'M-6.6 -9.6L-10.8 -12L-8.6 -14L-13 -17L-9 -18.4L-13 -24L-7.6 -23.6L-8.4 -30L-3 -26.6L0.4 -32.6L3.2 -27.4L8.6 -31L8.2 -25.6L12.8 -24.6L9.8 -20.8L11.4 -17L8.6 -17L7 -20.4L4 -16.8L2.4 -19.6L-1.6 -16.4L-3 -18L-4 -13Z', hair, { sh: 1.6, dark: '#6d9a2c', inside: (k) => line(k, 'M-3 -26L-4.6 -18M1 -29L0.4 -21M6.4 -28L5 -21M-10 -22L-6.4 -18', '#7fa934', 0.8) });
  // Goggles
  part(c, 'M-8.6 -22.6Q1 -26 10 -22.6L9.8 -20Q1 -23.2 -8.2 -19.8Z', '#5b3a22', { sh: 0.5 });
  for (const [x, w] of [[0.6, 3.1], [6.8, 2.6]]) {
    part(c, circleD(x, -22.4, w, 2.9), r.trim, { sh: 0.7 });
    part(c, circleD(x, -22.4, w - 1.1, 1.8), '#7fe8d6', { sh: 0.8, dark: '#1d7f86', ink: 0.6 });
    line(c, `M${x - 0.9} -22.2L${x + 0.2} -23.4`, '#fff', 0.7);
  }
  crown(c, r, 1, -28);
}

/** Kael: tide lancer, half-cape like breaking surf, finned pauldron, trident. */
function kael(c, r) {
  const skin = '#e6b892';
  const hair = '#2a4fae';
  const b = r.w * 1.6 + (r.moving ? 5 : 0);
  cape(c, r, '#1f5fc4', { lining: '#123a86', spread: 12, len: 16, front: 2 });
  fill(c, circleD(-11 - b, 15.6, 1.4), '#dff3ff');
  legs(c, r, { pant: '#22315c', boot: '#8fa6c6', cuff: r.trim, gap: 4, w: 2.4 });
  part(c, `M-6 3L-7.6 11L-2.6 13.4L0.8 8L4.4 12.4L7.4 10L6 3Z`, '#2b73d6', { sh: 1.3, inside: (k) => line(k, 'M-7.6 9.4L-2.6 11.6L0.8 6.4L4.4 10.6L7.6 8.4', '#dff3ff', 1.1) });
  part(c, 'M-6.6 -7C-7.4 -2 -5.8 1 -6 4.6Q0 6.6 6.2 4.6C6 1 7.6 -2 6.6 -7Q0 -9.8 -6.6 -7Z', '#a9bdd8', {
    sh: 1.9, dark: '#52668f', inside: (k) => { fill(k, 'M-8 -8L-3.4 -8L8 4.4L6 7L-8 -4Z', '#2b73d6'); line(k, 'M-3.4 -8.6L8 3.8', r.trim, 0.9); line(k, 'M-6 1.4Q0 4.4 6 0.6', '#5b6f98', 0.9); },
  });
  belt(c, 4, 6.2, '#1d2c55', r.trim, r.acc.bright);
  // Flowing sash
  part(c, `M-4.6 4C-8 8 ${-9 - b * 0.6} 10 ${-14 - b} 11.6C${-11 - b} 14 -6 13 -3 6Z`, '#6fcdf5', { sh: 1, dark: '#2d86c9' });
  arm(c, -6.6, -5, -9.2, 0, -5.6, 5, '#22315c', { hand: '#8fa6c6', cuff: '#c6d5ea', w: 2.4 });
  // Trident across the body
  c.save(); c.translate(3.6, 2.4 + r.w * 0.5); c.rotate(0.82);
  shaft(c, 0, 19, 0, -15, 1.05, '#34508f', r.trim);
  part(c, 'M-1.5 -14L-1.3 -21C-4 -20.4 -5.4 -22.6 -5.2 -28.4C-8 -25 -8.6 -18 -4.6 -16.4C-3 -15.6 -2.4 -14.6 -1.5 -14ZM1.5 -14L1.3 -21C4 -20.4 5.4 -22.6 5.2 -28.4C8 -25 8.6 -18 4.6 -16.4C3 -15.6 2.4 -14.6 1.5 -14Z', r.tier >= 3 ? '#ffe08a' : '#cfe0f2', { sh: 1, dark: r.tier >= 3 ? '#a4661c' : '#5c7db0' });
  part(c, 'M-1.7 -14L-1.6 -26L0 -32.4L1.6 -26L1.7 -14Z', r.tier >= 3 ? '#ffe08a' : '#e6f1fb', { sh: 0.9, dark: '#5c7db0' });
  part(c, gemD(0, -15.4, 2.3, 2.6), '#3cc2ff', { sh: 0.8, hi: 0.5 });
  c.restore();
  r.glow.push((k) => glow(k, 16, -10, 7 + r.tier * 1.8, r.acc.mid, 0.2 + r.tier * 0.08));
  arm(c, 6.4, -5, 10.4, -1.4, 7.6, -0.8 + r.w * 0.5, '#22315c', { hand: '#8fa6c6', cuff: '#c6d5ea', w: 2.4 });
  // Fin pauldron
  part(c, 'M-6 -7.6C-11 -13 -15.4 -12 -17.4 -13.6C-16.6 -9 -14.6 -8 -15.6 -4.4C-13 -4.6 -12 -2.4 -9.4 -1.4L-5 -3Z', '#58b7ec', { sh: 1.4, dark: '#1f5fc4', inside: (k) => line(k, 'M-6 -6L-16 -12M-6 -4.6L-14 -5.4', '#dff3ff', 0.8) });
  pauldron(c, -7.6, -5, 0.94, '#c6d5ea', r);
  if (r.tier >= 3) pauldron(c, 7, -5.4, 0.66, '#c6d5ea', r, { flip: -1 });
  mantle(c, r, 7.8);
  face(c, { skin, eye: '#36a9ee', brow: '#1a3176', mood: 'fierce' });
  part(c, 'M-6.4 -10L-10 -11.4L-8.8 -14L-12.4 -17L-9 -18.6C-10 -25 -4.6 -29.4 0.4 -28.6C2.4 -30.6 6 -30.4 7.6 -28.6C11 -27.4 12 -22 10.4 -15.4C9 -16.4 8 -18 7.4 -20.4C6 -17.8 5 -17 3.4 -16.2C3.4 -18 3 -19.6 2.4 -20.6C0.6 -18.2 -1.8 -17.2 -3.4 -16.8C-3.4 -14 -4.6 -11.6 -6.4 -10Z', hair, { sh: 1.6, inside: (k) => line(k, 'M1 -29C-3 -26 -6 -22 -6.4 -14M5 -29C3 -26 2.4 -24 2.2 -21M8 -27C7.8 -24 7.6 -22 7.4 -20', '#6fa2f0', 0.95) });
  part(c, 'M-8 -20.6Q1.4 -25 9.8 -21L9.6 -19.2Q1.4 -22.8 -7.6 -18.6Z', '#e6f1fb', { sh: 0.6, dark: '#7b93bd' });
  part(c, gemD(3.6, -21.8, 1.8, 2.4), '#3cc2ff', { sh: 0.6 });
  crown(c, r, 1.6, -26.8);
}

/** Cinder: masked ash-knight, tattered cape, cracked basalt plate, magma halberd. */
function cinder(c, r) {
  const skin = '#c98f68';
  const plate = '#443c46';
  const b = r.w * 1.6 + (r.moving ? 5 : 0);
  cape(c, r, '#7c1f1d', { lining: '#3a0f16', spread: 13, len: 16, tatter: true });
  // High tail with ember tips
  part(c, `M-3 -25C-9 -30 ${-15 - b} -27 ${-19 - b} -20C${-21 - b} -15 ${-20 - b} -10 ${-23 - b} -6C${-16 - b} -6 ${-13 - b * 0.6} -12 -11 -17C-9 -20 -6 -21 -3 -20Z`, '#2a2230', { sh: 1.6, inside: (k) => { fill(k, `M${-26 - b} -13L${-14 - b} -10L-10 0L${-28 - b} 0Z`, '#d9421c'); fill(k, `M${-26 - b} -9.6L${-17 - b} -7.6L-12 0H${-28 - b}Z`, '#ffb23e'); line(k, `M-4 -24C-10 -26 ${-15 - b} -22 ${-18 - b} -10`, '#574a63', 0.9); } });
  legs(c, r, { pant: '#2a2028', boot: plate, cuff: r.tier >= 3 ? GOLD : '#a8452a', gap: 4.2, w: 2.6 });
  part(c, 'M-7 3L-9 11.4L-4 10L-1.6 13.4L0.8 9L3.6 13L5.6 9.6L8.6 11L6.6 3Z', '#5a1a1c', { sh: 1.4 });
  part(c, 'M-7 -7C-7.8 -2 -6 1 -6.4 5Q0 7 6.6 5C6.2 1 8 -2 7 -7Q0 -9.8 -7 -7Z', plate, { sh: 1.9, inside: (k) => { line(k, 'M0.8 -9V7M-7 0.6L0.8 3.6L8 0', '#1d1720', 0.9); emberCracks(k, 'M-5.6 -5L-3 -2.6L-3.6 0.6L-1 2.4M5.8 -5.4L3.6 -3L4.6 -0.6', r, 0.7 + r.tier * 0.08); } });
  belt(c, 4.4, 6.6, '#241a20', r.tier >= 3 ? GOLD : '#c4562a', '#ffd36b');
  arm(c, -7, -5, -10, 0.4, -6, 5.4, plate, { hand: '#2a2028', cuff: '#7c1f1d', w: 2.5 });
  // Halberd
  c.save(); c.translate(3.4, 2 + r.w * 0.5); c.rotate(0.74);
  shaft(c, 0, 20, 0, -18, 1.15, '#33262c', r.tier >= 2 ? r.trim : '#a8452a');
  part(c, 'M1 -25C7 -28 11.6 -25 13 -19.6C11.4 -15 7 -12 1 -13.6C3 -17 3 -21.6 1 -25Z', '#5c4c55', { sh: 1.4, inside: (k) => { line(k, 'M3 -27C9 -27.6 12.6 -23 12.4 -19.4C11 -14.6 7 -12 2 -13', '#ff6a1f', 2.6); line(k, 'M4 -27C9.6 -27.6 13 -23 12.8 -19.4C11.4 -14.6 7 -12 3 -12.6', '#ffd36b', 1.1); } });
  part(c, 'M-1 -22.6L-7.4 -24.6L-5 -19.4L-7 -15.6L-1 -17Z', '#5c4c55', { sh: 0.9 });
  part(c, 'M-1.7 -18L-1.5 -27L0 -33L1.5 -27L1.7 -18Z', '#d8c8c4', { sh: 0.8, dark: '#8a5a55' });
  c.restore();
  r.glow.push((k) => glow(k, 23, -9, 9 + r.tier * 1.8, '#ff6a1f', 0.3 + r.tier * 0.07));
  arm(c, 7, -5, 10.8, -1.4, 7.6, -1.4 + r.w * 0.5, plate, { hand: '#2a2028', cuff: '#7c1f1d', w: 2.5 });
  pauldron(c, -8, -5.2, 1.02, '#5a4d58', r, { spikes: 2 });
  if (r.tier >= 2) pauldron(c, 7.4, -5.4, 0.72, '#5a4d58', r, { flip: -1, spikes: 1 });
  mantle(c, r, 8);
  face(c, { skin, eye: '#ff8a1f', brow: '#1c1520', mood: 'fierce', blush: false, mouth: false });
  part(c, 'M-6 -13.4C-2 -11.6 5 -11.6 8.4 -13.4C8.2 -9.6 5.6 -6.4 2.4 -5C-2 -5.6 -5.6 -9 -6 -13.4Z', '#8c2320', { sh: 1.2, inside: (k) => line(k, 'M-4 -10.4Q2 -8.6 7.4 -10.6M-2 -8Q2 -6.6 6 -8.2', '#4a0f16', 0.8) });
  part(c, 'M-6.4 -10.6C-10 -15 -9.6 -24.6 -2 -27C5 -28.8 10.8 -24.6 10 -16.6L8.6 -14.6C8.2 -17 7.6 -19 6.6 -20.6L4.6 -16.4L3 -20L0 -15.6L-1.2 -19L-4 -15C-4 -13 -5 -11.6 -6.4 -10.6Z', '#2a2230', { sh: 1.4, inside: (k) => { line(k, 'M5 -28C4 -24.6 4.4 -21 4.6 -16.6M1 -27C-0.6 -23 0 -19 0 -15.8', '#ff6a1f', 1.4); line(k, 'M-3 -26C-6 -22 -6.6 -18 -6.4 -12', '#574a63', 0.9); } });
  part(c, circleD(-4, -23.4, 1.8), r.trim, { sh: 0.6 });
  crown(c, r, 2, -25.8);
}

/** Lyra: moon oracle in a star-field gown, floor-length silver hair, crescent staff. */
function lyra(c, r) {
  const skin = '#f5d8c8';
  const hair = '#e6e9f8';
  const gown = '#2c3470';
  const b = r.w * 1.6 + (r.moving ? 5 : 0);
  // Astrolabe halo
  c.save(); c.translate(-2, -14); c.rotate(r.w * 0.08);
  for (const [rad, w, cl] of [[17, 2.4, INK], [17, 1.3, r.tier >= 3 ? GOLD : '#c9b07a']]) { c.lineWidth = w; c.strokeStyle = cl; c.beginPath(); c.arc(0, 0, rad, 0, 7); c.stroke(); }
  for (let i = 0; i < 12; i++) { c.save(); c.rotate(i * Math.PI / 6); fill(c, i % 3 ? 'M-0.5 -18.6h1v3h-1z' : gemD(0, -17, 1.8, 2.8), i % 3 ? GOLD_DK : '#fff3c4'); c.restore(); }
  c.restore();
  // Hair river
  part(c, `M-2 -22C-10 -20 ${-11 - b * 0.3} -8 ${-12 - b * 0.7} 2C${-13 - b} 9 ${-16 - b} 13 ${-19 - b * 1.2} 17C${-13 - b} 19 ${-8 - b} 17 ${-6 - b * 0.6} 12C-4 4 0 -6 5 -14Z`, hair, { sh: 2.2, dark: '#8d95cc', inside: (k) => line(k, `M-5 -18C-9 -8 ${-9 - b * 0.4} 4 ${-15 - b} 15M-2 -14C-6 -4 ${-6 - b * 0.4} 6 ${-10 - b} 16`, '#aab2de', 1) });
  // Gown
  part(c, `M-5.4 -7C-5.6 -1 -4.6 1 -6 5C-8 10 -9.6 14 ${-12 - b * 0.4} 19.6C-6 21.4 6 21.4 ${11.6 - b * 0.2} 19.4C9 14 7.6 10 6 5C5 1 6 -1 5.4 -7Q0 -9.4 -5.4 -7Z`, gown, {
    sh: 2.3,
    inside: (k) => {
      fill(k, 'M-1.6 4L-6 22H7L3 4Z', '#46509e');
      for (const [x, y, s] of [[-6, 12, 1.4], [-3, 8, 1], [0, 13, 1.7], [4, 9.6, 1.1], [6.4, 15, 1.5], [-8.4, 17, 1.1], [2.4, 17.4, 1.2], [-2.6, 17, 0.9]]) fill(k, starD(x, y, s, 0.25), '#fff3c4');
      line(k, 'M-13 17.6Q0 21 13 17.2', r.trim, 1.4);
      line(k, 'M-4 4L-7 14M5 4L7.6 13', dark(gown, 0.5), 0.9);
    },
  });
  part(c, 'M-4.6 -7.4Q0.8 -9.4 5 -7.4L4.4 2.6Q0.8 4 -4.4 2.6Z', '#f2f0fb', { sh: 1.4, dark: '#a9aed8', inside: (k) => { line(k, 'M0.8 -9V4', r.trim, 1); fill(k, starD(0.8, -2.6, 2.7, 0.3), '#e6b84a'); } });
  belt(c, 2.8, 5, r.trim, '#fff6d6', r.acc.bright);
  // Crescent staff
  c.save(); c.translate(12.6, 0);
  shaft(c, 0, 19.6, 0, -15, 0.95, '#d8d3ea', r.trim);
  part(c, 'M5.4 -29.6A8 8 0 1 0 6.8 -17A6.4 6.4 0 1 1 5.4 -29.6Z', '#ffeeb8', { sh: 1.1, dark: '#c89a4a' });
  c.restore();
  const sy = -23 + r.w * 0.8;
  part(c, starD(15, sy, 4.2, 0.36), '#fffdf0', { sh: 0.8, dark: '#ffd36b', ink: 0.7 });
  r.glow.push((k) => { glow(k, 14.6, sy, 10 + r.tier * 1.5, '#ffe9b0', 0.5); });
  // Trailing sleeves
  part(c, `M5 -6.4C8.6 -4.6 11 -1.6 13.4 -0.6L13 4C9 6 5.4 5 3.8 0Z`, '#46509e', { sh: 1.2, inside: (k) => line(k, 'M13.4 -2L12.4 6', r.trim, 1.6) });
  part(c, circleD(12.8, 1.4, 1.75), skin, { sh: 0.6 });
  part(c, `M-4.8 -6.4C-8 -3 -9.4 2 ${-10.6 - b * 0.2} 9C-7.4 9.6 -5 6 -3.2 1.6Z`, '#46509e', { sh: 1.2, inside: (k) => line(k, 'M-12 7.4L-5 7.4', r.trim, 1.6) });
  if (r.tier >= 3) { pauldron(c, -6.2, -5.8, 0.62, '#e6e9f8', r); pauldron(c, 6.2, -5.8, 0.56, '#e6e9f8', r, { flip: -1 }); }
  mantle(c, r, 7);
  face(c, { skin, eye: '#8f9cf2', brow: '#9aa2cc', mood: 'soft', lash: true });
  part(c, 'M-6 -6C-9.6 -13 -9.4 -24 -1 -26.6C6 -28 10.8 -22.6 10 -15C9.8 -11 9.6 -8 10.4 -5C7.6 -7 7.6 -12 7.6 -15.6C6.4 -17 5 -19 4.4 -21C2 -18.6 -1 -17.4 -3 -17C-3.4 -13 -3.6 -9 -6 -6Z', hair, { sh: 1.5, dark: '#8d95cc', inside: (k) => line(k, 'M2 -27C-2 -24 -5 -19 -5.4 -10M5 -26C4.4 -24 4.4 -22.6 4.4 -21C6 -18 8.4 -15 8.8 -9', '#aab2de', 0.9) });
  line(c, 'M-7 -20.4Q1 -24 9 -19.8', r.trim, 1);
  part(c, 'M4.6 -26.4A3.3 3.3 0 1 0 5.4 -20.8A2.7 2.7 0 1 1 4.6 -26.4Z', '#ffeeb8', { sh: 0.6, dark: '#c89a4a', ink: 0.7 });
  crown(c, r, 1.6, -26);
}

/** Vex: fractured-light duelist, split bob, crystal pinions, prism lance. */
function vex(c, r) {
  const skin = '#ecdcec';
  const b = r.w * 1.4 + (r.moving ? 5 : 0);
  const shard = (d, col, o = {}) => part(c, d, col, { sh: 1.4, dark: '#7a35b8', light: '#fff', ...o });
  // Crystal pinions
  c.save(); c.translate(-4, -4 + r.w * 0.8);
  shard('M0 -2L-13 -20L-17.6 -17L-10 -4Z', '#ff8bea');
  shard('M-2 1L-20 -8L-22 -3L-9 4Z', '#7be3ff', { dark: '#3a62c8' });
  shard('M-1 4L-16 7L-15 11L-4 8.6Z', '#ffe07a', { dark: '#d0608a' });
  c.restore();
  r.glow.push((k) => glow(k, -16, -10, 12, '#e879f9', 0.2 + r.tier * 0.05));
  // Split-tone coat tail
  part(c, `M-5 -4C-8 4 -10 10 ${-14 - b} 17L${-8 - b * 0.4} 14L${-5 - b * 0.3} 18L0 8L2 0Z`, '#7a1f96', { sh: 1.8, inside: (k) => { fill(k, `M-4 -4L-6 6L${-8 - b * 0.4} 20H4V-4Z`, '#1c93b8'); line(k, `M${-15 - b} 15L-8 12L-5 16L0 6`, r.trim, 1.2); } });
  legs(c, r, { pant: '#2d1b4e', boot: '#5a2a8e', cuff: '#7be3ff', gap: 3.8, w: 2.1 });
  part(c, 'M4 2L9.6 13L5.4 11.6L2 15L0 6Z', '#7a1f96', { sh: 1.2, inside: (k) => line(k, 'M10 11L5.4 9.6L2 13', r.trim, 1.1) });
  part(c, 'M-5.6 -7C-6 -2 -4.4 1 -5.2 4.6Q0 6.4 5.4 4.6C4.6 1 6.2 -2 5.6 -7Q0 -9.4 -5.6 -7Z', '#4b2387', { sh: 1.7, inside: (k) => { fill(k, 'M0.8 -10H8V8H0.8Z', '#8f2fb4'); line(k, 'M-4 -6L0.8 -1L5 -6M0.8 -1V6', '#ffd9fb', 0.9); } });
  part(c, gemD(0.8, -2, 2.2, 3), '#fff', { sh: 1, dark: '#ff8bea' });
  belt(c, 3.8, 5.6, '#1f1238', r.trim, '#7be3ff');
  arm(c, -5.6, -5, -9, -0.4, -7.4, 4.6, '#4b2387', { hand: skin, cuff: '#7be3ff', w: 2 });
  // Lance
  c.save(); c.translate(4.6, 1.6 + r.w * 0.6); c.rotate(1.0);
  shaft(c, 0, 18, 0, -10, 1, '#d9c8f2', r.trim);
  part(c, 'M-5 -10L0 -13.4L5 -10L2 -7.4H-2Z', r.trim, { sh: 0.7 });
  part(c, 'M-3.6 -12L-2.6 -24L0.4 -35L3.2 -23L3.6 -12L0 -9.6Z', '#fbd2ff', {
    sh: 0, light: '#fff', inside: (k) => { fill(k, 'M0.2 -36L4 -23V-9H0.2Z', '#6fd2ff'); fill(k, 'M-3.8 -12L0.2 -18L3.8 -12L0 -9Z', '#ffe07a'); fill(k, 'M-3 -24L0.2 -18V-36Z', '#ff8bea'); line(k, 'M0.2 -35V-18L-3.8 -12M0.2 -18L3.8 -12', '#fff', 0.7); },
  });
  c.restore();
  r.glow.push((k) => { glow(k, 23, -11, 10 + r.tier * 2, '#e879f9', 0.32 + r.tier * 0.06); glow(k, 27, -14, 7, '#7be3ff', 0.4); });
  arm(c, 5.6, -5, 9.4, -2, 7.4, 0.2 + r.w * 0.6, '#8f2fb4', { hand: skin, cuff: '#ffe07a', w: 2 });
  // Crystal shoulder
  shard('M-7.6 -2L-12.6 -11L-7.4 -8.4L-6.4 -13.4L-2.8 -5Z', '#ff9df0');
  if (r.tier >= 3) { pauldron(c, -6.6, -5, 0.7, '#8f2fb4', r); pauldron(c, 6.6, -5.4, 0.62, '#8f2fb4', r, { flip: -1 }); }
  mantle(c, r, 7.2);
  face(c, { skin, eye: '#e04ff0', brow: '#7a3aa8', mood: 'fierce', lash: true });
  // Asymmetric two-tone bob
  part(c, 'M-7 -5.4L-9.6 -12C-11 -22 -5 -28 1.6 -27.6C8.8 -27.2 11.4 -20 9.8 -11.6L8.4 -13.4C8.2 -16.6 7.6 -19 6.4 -21L-2.6 -14.8L-3.6 -9Z', '#cfa6f7', { sh: 1.6, dark: '#8a4bd0', inside: (k) => { fill(k, 'M-12 -12L-4 -18L-2 -8L-8 -3Z', '#6fd2ff'); line(k, 'M3 -28C-2 -25 -6 -20 -6.8 -9M6 -27C5 -24 1 -19 -2.4 -16', '#f1ddff', 0.95); } });
  shard('M-3.6 -25.4L-7.6 -34L-0.6 -27.6Z', '#7be3ff', { dark: '#3a62c8' });
  shard('M1 -27L2.4 -37L5 -26.8Z', '#ff9df0');
  shard('M6.4 -26L11.6 -32.4L9.4 -23.4Z', '#ffe07a', { dark: '#d0608a' });
  crown(c, r, 2.2, -28.4);
}

// --- The seven Act II heroes ---------------------------------------------------------
/** Veyra: frostbinder with ice-crystal circlet, frost-blue mantle, crystalline staff. */
function veyra(c, r) {
  const skin = '#eef2fa';
  const hair = '#d9f2ff';
  const robe = '#1e62a0';
  const b = r.w * 1.4 + (r.moving ? 4.5 : 0);
  cape(c, r, '#1a4c84', { lining: '#8fe4ff', spread: 13, len: 17, front: 6 });
  // Flowing pale hair trailing behind
  part(c, `M-3 -20C-10 -16 ${-11 - b * 0.4} -5 ${-13 - b * 0.8} 6C${-10 - b * 0.6} 9 ${-6 - b * 0.3} 8 -4 2L3 -14Z`, hair, {
    sh: 1.6, dark: '#7cbbe0', inside: (k) => line(k, `M-5 -16C-8 -7 ${-9 - b * 0.5} 1 ${-11 - b * 0.7} 6`, '#a6dcf5', 0.85),
  });
  legs(c, r, { pant: '#173056', boot: '#2c5b8f', cuff: '#d8f6ff', gap: 3.4, w: 2.2 });
  // Layered frostbinder robe
  part(c, `M-5.8 -7C-6.4 0 -8.8 9 ${-10.6 - b * 0.3} 16.4L-6 18.2L-1 15.6L3.6 18.2L9.8 16.2C8.4 9 6.6 0 6 -7Q0 -9.6 -5.8 -7Z`, robe, {
    sh: 2.2,
    inside: (k) => {
      fill(k, 'M-2.6 -8L0.8 -3.4L4.2 -8L5.4 19H-3.6Z', '#e4f8ff');
      line(k, 'M0.8 1L-1.8 6L0.8 11L3.4 6Z', '#38bdf8', 0.9);
      line(k, 'M-11 14.6L-6 16.6L-1 14L3.6 16.6L11 14.4', r.trim, 1.2);
      line(k, 'M-4 3L-6 13M4.8 3L6.6 12', dark(robe, 0.5), 0.85);
    },
  });
  belt(c, 3.2, 5.8, '#133a68', r.trim, '#a8e8ff');
  // Crystalline frost staff
  c.save(); c.translate(13.2, 0);
  shaft(c, -0.4, 19.6, 0.4, -15, 1, '#9fc4e2', r.trim);
  // Staff cradle prongs
  part(c, 'M-4.6 -15L-6.8 -22.6L-2.8 -19.6L0 -15.4L2.8 -19.6L6.8 -22.6L4.6 -15L0 -12.6Z', '#b8ecff', { sh: 0.9, dark: '#2c7cb8', light: '#fff' });
  // Main faceted frost crystal head
  part(c, 'M0 -33.4L4.8 -24.4L0 -16.4L-4.8 -24.4Z', '#7be3ff', {
    sh: 0.9, dark: '#1f70b8', light: '#fff',
    inside: (k) => {
      fill(k, 'M0 -33.4L-4.8 -24.4L0 -22.4Z', '#e6fbff');
      fill(k, 'M0 -22.4L4.8 -24.4L0 -16.4Z', '#2684cc');
      line(k, 'M0 -33.4V-16.4M-4.8 -24.4L4.8 -24.4', '#fff', 0.65);
    },
  });
  c.restore();
  const sy = -24.4 + r.w * 0.6;
  r.glow.push((k) => {
    glow(k, 13.4, sy, 10 + r.tier * 1.8, '#5fd3ff', 0.48 + r.tier * 0.05);
    if (r.tier >= 2) {
      fill(k, gemD(7.6, sy - 2, 1.3, 2.2), '#d8f7ff');
      fill(k, gemD(19.2, sy + 1.5, 1.3, 2.2), '#d8f7ff');
    }
  });
  arm(c, 5.8, -5, 9.6, -1.2, 12.8, 0.4, robe, { hand: skin, cuff: '#d8f6ff', w: 2.1 });
  arm(c, -5.8, -5, -9, 0.4, -5.8, 4.4, robe, { hand: skin, cuff: '#d8f6ff', w: 2.1 });
  // Frost-blue crystalline shoulder mantle with icicle hem
  part(c, 'M-9.6 -6.4C-6 -10.2 6 -10.2 9.6 -6.4L10.6 -1.6L7.4 -3.4L5.2 0.8L2.6 -2.4L0.6 1.8L-1.8 -2.4L-4.8 0.8L-7.2 -3.4L-10.4 -1.6Z', '#6fcdf5', {
    sh: 1.4, dark: '#1e69a8', light: '#f0fcff',
    inside: (k) => line(k, 'M-8.6 -5.4Q0 -2.6 8.6 -5.4', '#ffffff', 0.9),
  });
  part(c, gemD(0.6, -4.6, 1.9, 2.6), '#e6fbff', { sh: 0.7, dark: '#2684cc' });
  if (r.tier >= 3) { pauldron(c, -7.2, -5.6, 0.68, '#7ccff2', r); pauldron(c, 7.2, -5.6, 0.62, '#7ccff2', r, { flip: -1 }); }
  mantle(c, r, 7.8);
  face(c, { skin, eye: '#38bdf8', brow: '#4d92be', mood: 'calm', lash: true });
  // Sleek winter bob & bangs
  part(c, 'M-6.8 -9.4C-10 -17 -7.4 -26.4 1 -26.8C8 -26.6 10.6 -20 9.2 -12C8 -13.6 7.4 -16.6 6.6 -19.8C3.8 -17.4 -0.4 -16.8 -3 -17.2C-3 -13.6 -4.4 -10.6 -6.8 -9.4Z', hair, {
    sh: 1.5, dark: '#7cbbe0', inside: (k) => line(k, 'M2 -26.6C-2 -23 -4.6 -18 -5.2 -11M5 -25.4C3.6 -22 1.6 -19 -0.6 -17.4', '#9ed7f2', 0.85),
  });
  // Ice-crystal circlet
  part(c, 'M-7.6 -20.4Q1.2 -24 9.2 -20.6L9 -18.8Q1.2 -22 -7.2 -18.6Z', r.trim, { sh: 0.6 });
  for (const [px, h, w] of [[-4.2, 6.2, 1.5], [1.4, 9.6, 2], [6.2, 5.6, 1.4]]) {
    part(c, `M${px - w} -21.2L${px} ${-21.2 - h}L${px + w} -21.2L${px} -19.4Z`, '#9be7ff', { sh: 0.7, dark: '#1f70b8', light: '#fff', ink: 0.7 });
  }
  r.glow.push((k) => glow(k, 1.4, -27, 6.5, '#7be3ff', 0.45));
  crown(c, r, 1.4, -28.6);
}

/** Kestrel: agile wind counter-striker with feathered hood/scarf and twin emerald sabers. */
function kestrel(c, r) {
  const skin = '#e6b994';
  const tunic = '#166e54';
  const s = r.w * 2 + (r.moving ? 6 : 0);
  const s2 = r.w2 * 1.8;
  // Swept feathered scarf streamers
  part(c, `M-3 -8C-10 -11 ${-16 - s} -4 ${-22 - s} -8C${-26 - s} -10 ${-27 - s} ${-4 + s2} ${-23 - s} -1C${-18 - s} 1 ${-12 - s * 0.5} -1 -3 -3Z`, '#1f8a68', {
    sh: 1.5, inside: (k) => line(k, `M-5 -6C-12 -7 ${-17 - s} -4 ${-23 - s} -5`, '#aef7d8', 1.1),
  });
  part(c, `M-3 -5C-8 -1 ${-12 - s * 0.7} 6 ${-18 - s} 7C${-15 - s} 11 ${-9 - s * 0.5} 9 -2 0Z`, '#c8f8e2', { sh: 1.2, dark: '#4ab08a' });
  legs(c, r, { pant: '#243a3a', boot: '#4a3122', cuff: '#279976', gap: 4.2, w: 2.2 });
  // Split scout skirt
  part(c, 'M-6 2L-9.6 10.6L-4.4 9.4L-2 13L1.4 8.6L5.6 12L8.4 9.6L6 2Z', '#115442', {
    sh: 1.3, inside: (k) => line(k, 'M-9 9L-4.4 8L-2 11.4L1.4 7.2L5.6 10.4L8.4 8.4', r.trim, 0.9),
  });
  // Brigandine torso
  part(c, 'M-5.8 -7C-6.2 -2 -4.8 1.2 -5.4 4.8Q0 6.6 5.6 4.8C5 1.2 6.4 -2 5.8 -7Q0 -9.6 -5.8 -7Z', tunic, {
    sh: 1.7,
    inside: (k) => {
      fill(k, 'M-2.2 -9L0.8 1.4L3.8 -9Z', '#263f3d');
      line(k, 'M-5.6 -5.4L5.6 3.6M5.6 -5.4L-5.6 3.6', LEATHER, 1.5);
    },
  });
  belt(c, 3.8, 5.6, LEATHER, r.trim, '#34d399');
  // Curved emerald twin-sabers
  const saber = (x, y, rot, fl, len = 18.5) => {
    c.save(); c.translate(x, y); c.rotate(rot); c.scale(1, fl);
    part(c, 'M-3.6 -1H2.4V1.2H-3.6Z', '#4a2e1e', { sh: 0.4 });
    part(c, `M2.2 -2.4C${len * 0.42} -3.6 ${len * 0.78} -1.4 ${len} 5.4C${len * 0.7} 2.6 ${len * 0.38} 2 2.2 1.8Z`, '#dffcf2', {
      sh: 1.1, dark: '#2d9474', light: '#fff',
      inside: (k) => line(k, `M3 -2C${len * 0.44} -2.8 ${len * 0.76} -0.6 ${len * 0.94} 4`, '#34d399', r.tier >= 2 ? 1.5 : 1),
    });
    part(c, 'M1.4 -3.8C3.2 -3.4 3.4 3.4 1.4 3.8L0.6 2.6V-2.6Z', r.trim, { sh: 0.5 });
    c.restore();
  };
  // Back counter-saber
  saber(-10.8, 4.8 + r.w * 0.7, 2.55, -1, 16.5);
  arm(c, -5.8, -5, -9.6, 0, -10.6, 4.8 + r.w * 0.7, tunic, { w: 2, hand: skin, cuff: LEATHER });
  // Front strike-saber
  saber(12.2, 1.2 - r.w * 0.8, -0.58, 1, 19);
  arm(c, 5.8, -5, 9.4, -0.8, 12, 1.4 - r.w * 0.8, tunic, { w: 2, hand: skin, cuff: LEATHER });
  if (r.tier >= 2) {
    r.glow.push((k) => {
      glow(k, 23, -4, 8 + r.tier, '#34d399', 0.24 + r.tier * 0.05);
      glow(k, -20, 6, 7 + r.tier, '#34d399', 0.18 + r.tier * 0.05);
    });
  }
  // Feathered shoulder guard
  for (let i = 0; i < 4; i++) {
    c.save(); c.translate(-6 + i * 0.8, -6.2); c.rotate(0.8 - i * 0.28 + r.w * 0.04);
    part(c, `M-1.8 0C-2.6 4.4 -2 8 0 ${10 - i * 0.7}C2 8 2.4 4.4 1.6 0Z`, i % 2 ? '#c8f8e2' : '#2ba87f', { sh: 0.8, dark: '#125a45' });
    c.restore();
  }
  if (r.tier >= 3) pauldron(c, 6.4, -5.6, 0.66, tunic, r, { flip: -1 });
  // Wrapped scarf collar
  part(c, 'M-7 -8.4Q1 -10.8 7.8 -8.2L7 -3.6Q1 -1.8 -6.6 -3.8Z', '#1f8a68', { sh: 1.2, inside: (k) => line(k, 'M-6 -6Q1 -4 7 -6', '#aef7d8', 0.9) });
  mantle(c, r, 7.4);
  face(c, { skin, eye: '#2dd49a', brow: '#164a3c', mood: 'fierce', blush: false });
  // Sleek dark bangs beneath hood
  part(c, 'M-5 -16L-2.6 -18.8L0.4 -16.8L3.4 -19.2L6.8 -16.6L7.4 -21H-5.6Z', '#1f3632', { sh: 0.8 });
  // Feathered hunter hood
  part(c, 'M-7.8 -11C-12 -18.4 -9 -28.6 -0.2 -29.4C6.8 -30 11.4 -24.4 10.6 -17.4C8.4 -19.8 6.4 -21.8 1.6 -22.2C-2.6 -22.4 -4.6 -19.6 -5.2 -15C-5.6 -13 -6.4 -11.6 -7.8 -11Z', '#135a47', {
    sh: 1.7,
    inside: (k) => {
      line(k, 'M-7.4 -12C-6.2 -17.4 -4.4 -22.4 1.8 -22.8C6.6 -23 8.8 -20.6 10 -18.4', r.trim, 1.3);
      line(k, 'M-9 -20C-7 -25.4 -2 -28 4 -27.4', '#2ba87f', 0.9);
    },
  });
  // Twin kestrel plume feathers sweeping back from hood
  part(c, 'M-6.4 -21.4C-12 -24.6 -17.6 -24.4 -21.4 -20.6C-16.4 -19 -11.4 -18.6 -6.6 -18.8Z', '#dffcf0', { sh: 1, dark: '#48b08c', inside: (k) => line(k, 'M-7 -20.2C-12 -21.6 -16.4 -21.6 -20 -20.6', '#166e54', 0.7) });
  part(c, 'M-5.6 -23.6C-11 -28 -16.4 -29.2 -20.6 -27.4C-16.4 -24.6 -11.4 -23 -6 -21.6Z', '#34c494', { sh: 0.9, dark: '#125a45' });
  part(c, circleD(-6, -21.4, 1.6), r.trim, { sh: 0.5 });
  crown(c, r, 1.6, -28.6);
}

/** Doran: thorns fortress juggernaut, horned granite helm, spiked basalt tower-shield. */
function doran(c, r) {
  const basalt = '#4f5560';
  const granite = r.tier >= 3 ? '#c69346' : '#787e88';
  cape(c, r, '#35403a', { lining: '#1d2422', spread: 14, len: 17, tatter: true, front: 8 });
  // Stone war-pick slung behind shoulder
  c.save(); c.translate(-9.4, -2 + bob(r, 0.45)); c.rotate(-0.48);
  shaft(c, 0, 14, 0, -15, 1.3, '#4e3524', r.trim);
  part(c, 'M-9.6 -20.4L-2 -25.4L6.8 -22.6L9.4 -18.6L2.4 -16.4L-4 -14.8Z', '#6a707c', {
    sh: 1.8, inside: (k) => line(k, 'M-5 -19L0 -22L4 -19', '#f59e0b', 1.2),
  });
  c.restore();
  legs(c, r, { pant: '#33363e', boot: basalt, cuff: granite, gap: 5.2, w: 3.4 });
  // Plated basalt tasset
  part(c, 'M-9.6 4L-11 12.2L-4.4 13.6L0.6 11.6L5.6 13.4L11 11.4L9.4 4Z', '#3c404a', {
    sh: 1.8, inside: (k) => line(k, 'M-4.6 4V13.6M4.8 4V13.4', '#1d2028', 1),
  });
  // Fortress basalt cuirass with earth-vein cracks
  part(c, 'M-10.4 -7.4C-12.4 0 -10.8 6 -9 7.6Q0 10.4 9.2 7.4C11 4 11.8 -1 10 -7.4Q0 -10.8 -10.4 -7.4Z', basalt, {
    sh: 2.6,
    inside: (k) => {
      line(k, 'M-10 -1L0.8 3.2L10.6 -1.2', dark(basalt, 0.6), 1.2);
      if (r.tier >= 2) line(k, 'M-6 -5L-2.4 -1.6L-3.4 2.4M6.2 -5L3 -1.2L4.2 2', '#f59e0b', 1.1);
    },
  });
  belt(c, 6.4, 9.6, '#2a2d36', r.trim, '#ffb02e');
  part(c, gemD(0.8, -1.6, 2.5, 3.4), '#f59e0b', { sh: 1, hi: 0.6 });
  arm(c, -10, -4, -13.2, 2.2, -9.2, 6.6, basalt, { w: 3.2, cuff: granite, hand: '#33363e' });
  pauldron(c, -11, -5.2, 1.24, granite, r, { spikes: 2 });
  pauldron(c, 10.2, -5.6, 1.02, granite, r, { flip: -1, spikes: 1 });
  mantle(c, r, 9.4);
  // Horned granite helm
  part(c, 'M-6.4 -23.4C-13.6 -24.4 -16.8 -29.6 -14.6 -35C-12.6 -31 -9.4 -29.4 -4.2 -28.6Z', '#a4aab4', { sh: 1.5, dark: '#484d58' });
  part(c, 'M7.6 -23.6C13.6 -24.8 16 -29.8 13.8 -35C12 -31.2 9.4 -29.6 5.2 -28.8Z', '#a4aab4', { sh: 1.5, dark: '#484d58' });
  part(c, 'M-8.4 -10.6L-9.6 -21.6L-5.4 -28.6L1.2 -30L7.6 -28.2L10.6 -21L9.6 -10.6L4.6 -8.4L1.2 -11.4L-2.4 -8.4Z', granite, {
    sh: 2.2,
    inside: (k) => {
      line(k, 'M1.4 -30V-20M-8.4 -20L1.4 -23L10.2 -20', dark(granite, 0.55), 1.1);
      line(k, 'M1.4 -29V-21', r.trim, 1.8);
    },
  });
  fill(c, 'M-4.4 -18.4L8.6 -18.8L8.4 -14.8L3.4 -14.4L1.4 -12.4L-0.6 -14.4L-4 -14.4Z', '#120c14');
  for (const ex of [-0.6, 5.2]) {
    fill(c, `M${ex - 1.6} -17.4L${ex + 1.8} -16.8L${ex + 0.4} -15.4L${ex - 1.4} -15.8Z`, '#ffbf3f');
    r.glow.push((k) => glow(k, ex, -16.6, 4.4, '#f59e0b', 0.72));
  }
  crown(c, r, 1.2, -29.4);
  // Spiked basalt tower-shield
  c.save(); c.translate(12, 4.2 + bob(r, 0.4));
  // Protruding granite/iron thorns around the shield edge
  for (const [tx, ty, dx, dy] of [[-5.6, -9.6, -4.4, -3.2], [5.8, -9.6, 4.4, -3.2], [6.6, -1.2, 5.2, 0], [6.2, 7, 4.8, 2.2], [0.2, 13.6, 0, 5.2], [-6.2, 7, -4.6, 2.2]]) {
    part(c, `M${tx - dy * 0.28} ${ty + dx * 0.28}L${tx + dx} ${ty + dy}L${tx + dy * 0.28} ${ty - dx * 0.28}Z`, '#b8bec8', { sh: 0.7, dark: '#484d58' });
  }
  part(c, 'M-6.6 -12.2L0.2 -15L6.8 -12.2L7.2 6.8L0.2 14.8L-6.8 6.8Z', r.trim, { sh: 1.9 });
  part(c, 'M-4.8 -10.4L0.2 -12.8L5 -10.4L5.4 5.8L0.2 12.2L-5 5.8Z', '#464b56', {
    sh: 1.8,
    inside: (k) => {
      fill(k, 'M0.2 -14H8V14H0.2Z', 'rgba(18,14,28,.34)');
      line(k, 'M-5.2 -4.2L0.2 -7.8L5.4 -4.2M-4.8 4.4L0.2 8.4L5.2 4.4', '#f59e0b', 1.2);
      line(k, 'M-3.6 -9L-1.4 -4M3.8 -8.6L1.8 -3.6', '#262932', 0.9);
    },
  });
  part(c, gemD(0.2, 0.4, 3.1, 4.2), '#f59e0b', { sh: 1.1, hi: 0.7 });
  c.restore();
  r.glow.push((k) => glow(k, 12.2, 4.6, 7 + r.tier * 1.8, '#f59e0b', 0.26 + r.tier * 0.07));
}

/** Corvus: deep-sea corsair coat, tricorne hat, harpoon bandolier, glowing tidal trident. */
function corvus(c, r) {
  const skin = '#d8a682';
  const coat = '#142d56';
  const b = r.w * 1.6 + (r.moving ? 5 : 0);
  // Sweeping deep-sea corsair coat-tail
  part(c, `M-5 -6C-9 3 -11 10 ${-15 - b} 17.6L${-8 - b * 0.4} 15.6L-2 17.4L1 6L4 -6Z`, coat, {
    sh: 2,
    inside: (k) => {
      fill(k, `M-3 -4L-5 8L${-8 - b * 0.4} 19H4V-4Z`, '#15758a');
      line(k, `M${-15 - b} 15.4L-8 13.6L-2 15.6`, r.trim, 1.4);
    },
  });
  legs(c, r, { pant: '#1a223a', boot: '#322224', cuff: '#1c5f86', gap: 4, w: 2.4 });
  part(c, 'M4.4 2L10.4 13.4L5.6 12.2L2.4 15.6L0.4 5.6Z', dark(coat, 0.14), {
    sh: 1.4, inside: (k) => line(k, 'M10.2 11.4L5.6 10.4L2.6 13.4', r.trim, 1.2),
  });
  // Double-breasted corsair torso + glowing harpoon bandolier
  part(c, 'M-6.4 -7C-7 -1.6 -5.4 1.4 -5.8 5Q0 6.8 6 5C5.6 1.4 7.2 -1.6 6.4 -7Q0 -9.8 -6.4 -7Z', coat, {
    sh: 1.9,
    inside: (k) => {
      fill(k, 'M-2 -9L0.8 -1.4L3.8 -9Z', '#dff4ff');
      line(k, 'M-2 -8.6L0.8 -1L4 -8.6', r.trim, 1.1);
      for (const [bx, by] of [[-2.4, -1.6], [3.6, -1.6], [-2.2, 1.8], [3.4, 1.8]]) fill(k, circleD(bx, by, 0.85), GOLD);
    },
  });
  // Harpoon bandolier across chest
  line(c, 'M-5.8 -6.4L5.6 3.6', '#4a2b1a', 2);
  for (const [hx, hy] of [[-2.6, -3.6], [0.2, -1.2], [3, 1.2]]) {
    line(c, `M${hx - 1.4} ${hy + 2}L${hx + 2} ${hy - 2.6}`, '#a8e8ff', 1.3);
    fill(c, gemD(hx + 2, hy - 2.6, 1.1, 1.4), '#38bdf8');
  }
  belt(c, 4.2, 6.2, '#1b6e84', r.trim, '#5fd3ff');
  arm(c, -6.4, -5, -9.6, 0.2, -5.8, 5, coat, { hand: skin, cuff: r.trim, w: 2.3 });
  // Glowing tidal trident-harpoon held diagonally
  c.save(); c.translate(3.8, 2.2 + r.w * 0.55); c.rotate(0.78);
  shaft(c, 0, 19.4, 0, -14.6, 1.1, '#4c3424', r.trim);
  // Barbed side tidal prongs
  part(c, 'M-1.4 -14L-1.4 -20C-4.6 -19.6 -6.6 -22.2 -6.2 -27.4C-9 -24.4 -9.4 -17.6 -4.6 -15.6C-3 -14.8 -2.2 -14.4 -1.4 -14ZM1.4 -14L1.4 -20C4.6 -19.6 6.6 -22.2 6.2 -27.4C9 -24.4 9.4 -17.6 4.6 -15.6C3 -14.8 2.2 -14.4 1.4 -14Z', '#5fd3ff', {
    sh: 1, dark: '#14629a', light: '#e8fbff',
  });
  // Central barbed harpoon spearhead
  part(c, 'M-1.6 -14L-1.4 -23L-4.4 -22L0 -33.4L4.4 -22L1.4 -23L1.6 -14Z', '#c8f5ff', {
    sh: 1, dark: '#1d7cb8', light: '#fff',
  });
  part(c, gemD(0, -16, 2.4, 2.8), '#38bdf8', { sh: 0.8, hi: 0.5 });
  c.restore();
  r.glow.push((k) => glow(k, 17, -11, 9 + r.tier * 2, '#38bdf8', 0.34 + r.tier * 0.07));
  arm(c, 6.2, -5, 10.2, -1.2, 7.6, -0.6 + r.w * 0.55, coat, { hand: skin, cuff: r.trim, w: 2.3 });
  // Upturned corsair collar
  part(c, 'M-8.4 -3.4L-10.2 -12.6L-3.2 -8.6L1 -6.6L4.8 -8.6L10 -12.2L8 -3.6L1 -5Z', coat, {
    sh: 1.3, inside: (k) => line(k, 'M-9.6 -11.6L-7.2 -4M9.4 -11.2L7 -4', r.trim, 1.3),
  });
  if (r.tier >= 3) { pauldron(c, -7.2, -5.2, 0.74, '#1c4d7a', r); pauldron(c, 7, -5.4, 0.64, '#1c4d7a', r, { flip: -1 }); }
  mantle(c, r, 7.8);
  face(c, { skin, eye: '#38bdf8', brow: '#142240', mood: 'fierce', blush: false });
  // Tousled navy hair under tricorne
  part(c, 'M-6.6 -10.4L-9.4 -13.6C-9.6 -19 -6 -24 1 -24.4C7.6 -24.4 10 -19.6 9.4 -14.6L7.6 -18.4L4 -16.8L1 -19.4L-2.6 -16.6L-4.2 -12.6Z', '#1b2d52', { sh: 1.3 });
  // Rakish corsair tricorne hat + cyan plume
  part(c, 'M-15.4 -19.6C-10.4 -24.6 10.6 -25.4 15.6 -20.6C10.6 -18.4 6 -20.2 1 -20.2C-5 -20.2 -10 -17.6 -15.4 -19.6Z', '#112244', {
    sh: 1.4, inside: (k) => line(k, 'M-14.4 -19.8Q1 -23.6 14.8 -20.6', r.trim, 1.3),
  });
  part(c, 'M-9.4 -21.2C-8.6 -27.4 -3.4 -31.6 2 -31.4C7 -31.2 10.2 -26.8 9.6 -21.4Q0.6 -24.6 -9.4 -21.2Z', coat, {
    sh: 1.6, inside: (k) => fill(k, gemD(2, -25.4, 2, 2.4), '#38bdf8'),
  });
  part(c, 'M-6 -24.6C-11.6 -29.4 -17.4 -29.6 -21 -25.6C-16.2 -24.6 -11.4 -23.6 -6.2 -21.6Z', '#5fd3ff', { sh: 1, dark: '#1a6da8' });
  crown(c, r, 1.8, -31);
}

/** Ashara: execute assassin with obsidian mask/cowl and twin molten-edged daggers. */
function ashara(c, r) {
  const skin = '#d8a27c';
  const obs = '#241d2a';
  const s = r.w * 1.9 + (r.moving ? 6 : 0);
  // Flowing dark-obsidian & crimson assassin shroud ribbons
  part(c, `M-3 -9C-10 -10 ${-15 - s} -2 ${-22 - s} -4C${-18 - s} 1 ${-12 - s * 0.5} 1 -3 -3Z`, '#8c1c20', { sh: 1.4 });
  part(c, `M-3 -6C-9 0 ${-13 - s * 0.8} 8 ${-20 - s} 11C${-14 - s} 14 ${-8 - s * 0.5} 10 -2 1Z`, obs, {
    sh: 1.6, inside: (k) => line(k, `M-4 -4C-10 2 ${-14 - s * 0.7} 8 ${-19 - s} 10.6`, '#ff6a1f', 1.1),
  });
  legs(c, r, { pant: '#1a1422', boot: '#2e2434', cuff: '#b3241e', gap: 3.9, w: 2.1 });
  // Split assassin tabard
  part(c, 'M-5.4 2L-8.4 12L-3.6 9.6L0.8 14.4L4.4 9.6L8 11.4L5.4 2Z', '#7a191e', {
    sh: 1.3, inside: (k) => line(k, 'M0.8 3V13', r.trim, 0.9),
  });
  // Sleek obsidian cuirass with molten seams
  part(c, 'M-5.6 -7C-6 -2 -4.6 1 -5.2 4.6Q0 6.4 5.4 4.6C4.8 1 6.2 -2 5.6 -7Q0 -9.4 -5.6 -7Z', obs, {
    sh: 1.8,
    inside: (k) => {
      line(k, 'M-4.6 -5.4L0.8 0.4L5 -5.4', '#c92a22', 1.4);
      emberCracks(k, 'M-3.6 -1.6L-1 1.6M3.8 -1.4L1.4 1.8', r, 0.65);
    },
  });
  belt(c, 3.8, 5.6, '#18111e', r.trim, '#ff6a1f');
  // Twin molten-edged obsidian daggers
  const dagger = (x, y, rot, fl) => {
    c.save(); c.translate(x, y); c.rotate(rot); c.scale(1, fl);
    part(c, 'M-3.4 -0.9H2.2V1H-3.4Z', '#3a2228', { sh: 0.4 });
    part(c, 'M2 -2.2C6.8 -2.8 11.6 -1 15.6 3.6C10.8 2 6.6 1.8 2 1.6Z', '#362c3e', {
      sh: 0.9, dark: '#181120',
      inside: (k) => {
        line(k, 'M3 -1.8C7.4 -2.2 11.4 -0.4 14.6 2.8', '#ff5a1f', 1.9);
        line(k, 'M3.6 -1.7C7.6 -2 11.4 -0.3 14.2 2.4', '#ffd36b', 0.85);
      },
    });
    part(c, 'M1.4 -3H2.8V3H1.4Z', r.trim, { sh: 0.4 });
    c.restore();
  };
  dagger(-10.6, 4.8 + r.w * 0.65, 2.72, -1);
  arm(c, -5.6, -5, -9.4, 0, -10.4, 4.8 + r.w * 0.65, obs, { w: 1.95, hand: '#1a1422', cuff: '#b3241e' });
  dagger(12.2, 1.4 - r.w * 0.75, -0.44, 1);
  arm(c, 5.6, -5, 9.2, -0.8, 12, 1.6 - r.w * 0.75, obs, { w: 1.95, hand: '#1a1422', cuff: '#b3241e' });
  r.glow.push((k) => {
    glow(k, 21.5, -1.5, 8 + r.tier * 1.4, '#ff6a1f', 0.34 + r.tier * 0.06);
    glow(k, -19.5, 5.6, 7 + r.tier * 1.2, '#ff6a1f', 0.28 + r.tier * 0.05);
  });
  if (r.tier >= 2) pauldron(c, -6.8, -5.4, 0.72, '#3c3044', r, { spikes: 1 });
  if (r.tier >= 3) pauldron(c, 6.6, -5.6, 0.62, '#3c3044', r, { flip: -1 });
  mantle(c, r, 7.2);
  face(c, { skin, eye: '#ff7a1f', brow: '#18111e', mood: 'fierce', lash: true, blush: false, mouth: false });
  // Sculpted obsidian half-mask with molten rune
  part(c, 'M-5.8 -13.6L0.6 -12.4L8.2 -13.4C8 -9.6 5.4 -6.4 2.2 -5.2C-2 -5.8 -5.4 -9.2 -5.8 -13.6Z', '#2d2436', {
    sh: 1.2,
    inside: (k) => line(k, 'M-2.2 -10.4L2.2 -8.2L6.2 -10.4', '#ff7a1f', 1.1),
  });
  // Pointed obsidian assassin cowl
  part(c, 'M-7.6 -10.2C-12 -17.4 -10 -28.4 -0.8 -29.8C6.6 -30.6 11.4 -24.4 10.4 -16.8C8.4 -19 6.6 -21.2 1.8 -21.6C-2.6 -21.8 -4.4 -18.8 -5 -14.6C-5.4 -12.6 -6.2 -11.2 -7.6 -10.2Z', obs, {
    sh: 1.7,
    inside: (k) => {
      line(k, 'M-7.2 -11.6C-6 -17 -4.2 -21.8 1.8 -22.2C6.4 -22.4 8.8 -20 9.8 -17.6', '#c92a22', 1.5);
      line(k, 'M-8.6 -21C-6.4 -26.2 -1.4 -28.4 4.2 -27.8', r.trim, 0.9);
    },
  });
  r.glow.push((k) => { glow(k, 1.2, -14.2, 3.4, '#ff7a1f', 0.45); glow(k, 6, -14.2, 3.2, '#ff7a1f', 0.45); });
  crown(c, r, 1.4, -29);
}

/** Zephyra: evasion frontliner with winged silver-teal pauldrons and gale halberd. */
function zephyra(c, r) {
  const skin = '#f0c8aa';
  const hair = '#ccf5e6';
  const teal = '#166e64';
  const silver = '#c4dae0';
  const b = r.w * 1.6 + (r.moving ? 5 : 0);
  cape(c, r, teal, { lining: '#d4faf0', spread: 12, len: 16, front: 4 });
  // Swept silver-mint ponytail
  part(c, `M-3 -23C-10 -26 ${-15 - b} -22 ${-19 - b} -14C${-20 - b} -9 ${-18 - b} -5 ${-21 - b} -1C${-14 - b} -1 ${-11 - b * 0.5} -8 -9 -14C-7 -18 -5 -19 -3 -19Z`, hair, {
    sh: 1.5, dark: '#5ebaa2', inside: (k) => line(k, `M-4 -22C-10 -23 ${-14 - b} -18 ${-17 - b} -6`, '#8ce0c8', 0.9),
  });
  legs(c, r, { pant: '#1e3e44', boot: silver, cuff: r.trim, gap: 4, w: 2.3 });
  // Layered vanguard skirt
  for (const [d, k] of [['M-6.8 3L-10 11.4L-4.8 13L-2.6 4Z', 0.14], ['M6.8 3L9.6 11.4L4.8 13L2.6 4Z', 0.2], ['M-3.2 3L-4 13.8L0.8 15.6L4.8 13.8L3.4 3Z', 0]]) {
    part(c, d, dark(teal, k), { sh: 1.3 });
  }
  line(c, 'M-3.6 12.8L0.8 14.4L4.4 12.8', r.trim, 1);
  // Silver-teal cuirass
  part(c, 'M-6.8 -7C-7.4 -2 -5.8 1.2 -6 4.8Q0 6.8 6.2 4.8C6 1.2 7.6 -2 6.8 -7Q0 -9.8 -6.8 -7Z', silver, {
    sh: 1.9, dark: '#5e8190',
    inside: (k) => {
      fill(k, 'M-2.2 -9.4L0.8 -3.4L3.8 -9.4Z', teal);
      line(k, 'M-6.4 -1.4Q0.8 2.4 6.6 -1.4', '#2eb894', 1.2);
    },
  });
  belt(c, 4.2, 6.2, '#174848', r.trim, '#34d399');
  arm(c, -6.6, -5, -9.6, 0.2, -5.8, 5, teal, { hand: silver, cuff: silver, w: 2.3 });
  // Gale halberd held diagonally
  c.save(); c.translate(4, 2 + r.w * 0.5); c.rotate(0.72);
  shaft(c, 0, 20, 0, -17.6, 1.05, '#b6ccd4', r.trim);
  // Fluttering wind pennant below blade
  part(c, `M-1 -13C-6 -12 ${-10 - r.w * 1.4} -15 ${-15 - r.w * 1.8} -12C-11 -9 -6 -8 -1 -10Z`, '#34d399', { sh: 0.7, dark: '#147a5e' });
  // Sweeping crescent gale blade
  part(c, 'M1 -25.4C7.6 -28.6 12.4 -24.6 13.4 -18.8C11.4 -13.6 6.8 -11.4 1 -13.4C3.4 -17 3.4 -21.8 1 -25.4Z', '#e8fff8', {
    sh: 1.3, dark: '#3aa88c', light: '#fff',
    inside: (k) => line(k, 'M3.4 -26.8C9 -26.8 12.6 -22.2 12.4 -18.6C10.8 -14 7 -12 2.4 -13', '#34d399', 1.8),
  });
  part(c, 'M-1 -21.4L-6.4 -23.4L-4.4 -18.6L-1 -16.8Z', silver, { sh: 0.8, dark: '#5e8190' });
  part(c, 'M-1.6 -17.6L-1.4 -27L0 -33.6L1.4 -27L1.6 -17.6Z', '#f0fffc', { sh: 0.9, dark: '#5e8190' });
  part(c, gemD(0, -17, 1.9, 2.4), '#34d399', { sh: 0.6, hi: 0.4 });
  c.restore();
  r.glow.push((k) => glow(k, 23, -10, 9 + r.tier * 1.8, '#34d399', 0.28 + r.tier * 0.07));
  arm(c, 6.6, -5, 10.4, -1.4, 7.6, -1 + r.w * 0.5, teal, { hand: silver, cuff: silver, w: 2.3 });
  // Winged silver-teal pauldrons on both shoulders
  const wingPauldron = (wx, wy, fl, sc) => {
    c.save(); c.translate(wx, wy); c.scale(fl * sc, sc);
    part(c, 'M0 -1C-6 -6 -12.6 -11 -14.8 -16.6C-11 -14.6 -8 -14.4 -6.6 -15C-6.2 -12 -3.6 -11.6 -2 -10.8C-1 -8 1 -4.4 0 -1Z', '#e4f8f4', {
      sh: 1.1, dark: '#4fa896', inside: (k) => line(k, 'M-2 -3C-6 -7 -10 -11 -13 -15M-1 -5L-6 -12', '#268e78', 0.8),
    });
    part(c, 'M-1 1.4C-6.4 -1.4 -11.4 -4.6 -14.4 -9C-10 -8.4 -6.6 -8.4 -3.6 -7.4L1 -1Z', '#5ad6b2', { sh: 0.9, dark: '#187a62' });
    c.restore();
  };
  wingPauldron(-6.6, -5.6, 1, 1.05);
  wingPauldron(6.8, -5.8, -1, 0.82);
  pauldron(c, -7.6, -5.2, 0.88, silver, r);
  pauldron(c, 7.2, -5.4, 0.72, silver, r, { flip: -1 });
  mantle(c, r, 7.8);
  face(c, { skin, eye: '#10b981', brow: '#2a7562', mood: 'fierce', lash: true });
  // Windswept silver-mint bangs
  part(c, 'M-6.8 -10.4C-10 -18 -6.6 -26.8 1.2 -26.8C8 -26.6 10.6 -20.6 9.2 -14.4C7.8 -16 7 -18.2 6.2 -20.6C3.6 -18 -0.6 -17.2 -3 -17.4C-3.4 -14.4 -4.6 -12 -6.8 -10.4Z', hair, {
    sh: 1.4, dark: '#5ebaa2', inside: (k) => line(k, 'M1.4 -26.6C-2.4 -23 -4.6 -18 -5.4 -12', '#8ce0c8', 0.85),
  });
  part(c, 'M-7.8 -20.4Q1.2 -24.4 9.2 -20.6L9 -18.6Q1.2 -22.2 -7.4 -18.4Z', silver, { sh: 0.6, dark: '#5e8190' });
  part(c, gemD(3.4, -21.4, 1.7, 2.2), '#34d399', { sh: 0.6, hi: 0.4 });
  crown(c, r, 1.4, -26.6);
}

/** Nyx: prism amplifier in dark astral robes, geometric rainbow-prism halo & scepter. */
function nyx(c, r) {
  const skin = '#ead8f2';
  const robe = '#1c1838';
  const b = r.w * 1.4 + (r.moving ? 4.5 : 0);
  // Floating geometric rainbow-prism halo behind head
  c.save(); c.translate(-0.6, -15.6); c.rotate(r.w * 0.1);
  const haloPts = [
    [0, -18.4, '#6fe3ff'], [15.4, -7, '#ff8bf0'], [13, 10, '#ffd86b'],
    [-13, 10, '#86efac'], [-15.4, -7, '#b79bff'],
  ];
  // Outer geometric diamond/polygon ring
  c.strokeStyle = INK; c.lineWidth = 2.6;
  c.beginPath(); c.moveTo(0, -18.4); c.lineTo(15.4, -7); c.lineTo(13, 10); c.lineTo(0, 15.6); c.lineTo(-13, 10); c.lineTo(-15.4, -7); c.closePath(); c.stroke();
  c.strokeStyle = r.tier >= 3 ? GOLD_LT : '#e6d6ff'; c.lineWidth = 1.2; c.stroke();
  // Prismatic geometric facet shards around halo
  for (const [hx, hy, col] of haloPts) {
    part(c, gemD(hx, hy, 2.3, 3.2), col, { sh: 0.6, dark: '#5b34a8', light: '#fff', ink: 0.65 });
  }
  c.restore();
  r.glow.push((k) => {
    glow(k, -0.6, -18, 16 + r.tier * 1.5, '#e879f9', 0.26 + r.tier * 0.04);
    glow(k, 8, -14, 11, '#6fe3ff', 0.2);
  });
  // Dark astral floor-length robes
  part(c, `M-5.8 -7C-6.2 -1 -5.4 1.6 -6.8 6C-8.8 11 -10.2 15 ${-12.4 - b * 0.4} 19.6C-6 21.4 6 21.4 ${11.6 - b * 0.2} 19.4C9.4 14 7.8 10 6.4 5.6C5.4 1.4 6.2 -1 5.6 -7Q0 -9.6 -5.8 -7Z`, robe, {
    sh: 2.3,
    inside: (k) => {
      fill(k, 'M-2.2 3L-6 22H7.2L3.2 3Z', '#2d215c');
      // Prismatic geometric embroidery
      line(k, 'M-13 17.6Q0 21 13 17.2', r.trim, 1.4);
      fill(k, gemD(0.6, 11.4, 2.4, 3.8), '#6fe3ff');
      fill(k, gemD(-4.6, 15.4, 1.5, 2.4), '#ff8bf0');
      fill(k, gemD(5.6, 15.4, 1.5, 2.4), '#ffd86b');
      for (const [sx, sy] of [[-7, 10], [6.6, 9], [-2.4, 16.8], [3, 17]]) fill(k, starD(sx, sy, 1.1, 0.25), '#fff6d6');
    },
  });
  // Astral bodice with prism sigil
  part(c, 'M-5 -7.4Q0.8 -9.4 5.4 -7.4L4.8 3Q0.8 4.4 -4.8 3Z', '#281f54', {
    sh: 1.5,
    inside: (k) => {
      line(k, 'M-4 -6.6L0.8 -1.4L5 -6.6', r.trim, 1);
      fill(k, gemD(0.8, -2.4, 2.2, 3), '#fff');
      fill(k, 'M0.8 -5.4L3 -2.4L0.8 0.6Z', '#ff8bf0');
      fill(k, 'M0.8 -5.4L-1.4 -2.4L0.8 0.6Z', '#6fe3ff');
    },
  });
  belt(c, 3, 5.4, '#140f2c', r.trim, '#ff8bf0');
  // Prism scepter cradling floating rainbow octahedron
  c.save(); c.translate(13.4, 0);
  shaft(c, 0, 19.6, 0, -14, 0.95, '#3b2b68', r.trim);
  // Geometric diamond cradle
  part(c, 'M-5.6 -18.4L0 -13.2L5.6 -18.4L3.8 -20L0 -15.6L-3.8 -20Z', r.trim, { sh: 0.7 });
  c.restore();
  const oy = -23.6 + r.w * 0.9;
  part(c, `M13.4 ${oy - 7.4}L18.4 ${oy}L13.4 ${oy + 7.4}L8.4 ${oy}Z`, '#ffffff', {
    sh: 0, light: '#fff',
    inside: (k) => {
      fill(k, `M13.4 ${oy - 7.4}L8.4 ${oy}L13.4 ${oy}Z`, '#6fe3ff');
      fill(k, `M13.4 ${oy - 7.4}L18.4 ${oy}L13.4 ${oy}Z`, '#ff8bf0');
      fill(k, `M8.4 ${oy}L13.4 ${oy + 7.4}L13.4 ${oy}Z`, '#86efac');
      fill(k, `M18.4 ${oy}L13.4 ${oy + 7.4}L13.4 ${oy}Z`, '#ffd86b');
      line(k, `M13.4 ${oy - 7.4}V${oy + 7.4}M8.4 ${oy}H18.4`, '#ffffff', 0.7);
    },
  });
  r.glow.push((k) => {
    glow(k, 13.4, oy, 11 + r.tier * 2, '#e879f9', 0.42 + r.tier * 0.06);
    glow(k, 13.4, oy - 2, 7, '#6fe3ff', 0.4);
  });
  // Wide astral sleeves
  part(c, 'M5 -6.4C8.8 -4.6 11.4 -1.6 13.8 -0.6L13.2 4.4C9.2 6.2 5.4 5 3.8 0Z', '#281f54', {
    sh: 1.3, inside: (k) => line(k, 'M13.6 -2L12.6 6', r.trim, 1.5),
  });
  part(c, circleD(13.2, 1.4, 1.75), skin, { sh: 0.6 });
  part(c, `M-5 -6.4C-8.4 -3 -10 2 ${-11.2 - b * 0.2} 9.4C-7.8 10 -5.2 6.2 -3.4 1.6Z`, '#281f54', {
    sh: 1.3, inside: (k) => line(k, 'M-12.4 7.6L-5.2 7.6', r.trim, 1.5),
  });
  if (r.tier >= 3) { pauldron(c, -6.4, -5.8, 0.64, '#3d2c78', r); pauldron(c, 6.4, -5.8, 0.58, '#3d2c78', r, { flip: -1 }); }
  mantle(c, r, 7.2);
  face(c, { skin, eye: '#e879f9', brow: '#6e48ad', mood: 'calm', lash: true, blush: false });
  // Deep starlit-violet hair
  part(c, 'M-6.4 -7.4C-9.8 -14 -9.2 -24.4 -1 -26.8C6.2 -28.2 10.6 -22.6 9.8 -15.4C9.4 -11.4 9.2 -8.4 9.8 -5.8C7.4 -7.6 7.4 -12 7.4 -15.8C6 -17.4 4.8 -19.2 4 -21C1.8 -18.4 -1 -17.4 -3.2 -17C-3.6 -13.2 -4 -9.8 -6.4 -7.4Z', '#2b1c4a', {
    sh: 1.5, inside: (k) => line(k, 'M2 -26.8C-2 -23.6 -5 -18.6 -5.4 -10M5.4 -25.4C4.6 -23.4 4.4 -21.4 4.4 -20', '#7e5ad6', 0.9),
  });
  // Astral diadem with prism diamond
  line(c, 'M-7 -20.4Q1.2 -23.6 9 -20', r.trim, 1.1);
  part(c, gemD(3.2, -21.2, 1.7, 2.5), '#ffffff', { sh: 0.6, dark: '#e879f9' });
  crown(c, r, 1.4, -26.6);
}

export const HERO_ART = {
  bram, tessa, nori, mira, pyra, ignis, sora, zeph, kael, cinder, lyra, vex,
  veyra, kestrel, doran, corvus, ashara, zephyra, nyx,
};

