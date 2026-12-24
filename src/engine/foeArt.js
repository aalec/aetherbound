/**
 * Monsters and bosses of Aetherbound. Same local space as heroArt.js (facing right,
 * feet at y=20). `r.info` is the archetype from classifyEnemy(); `r.pal` the element palette.
 */
import {
  GOLD, GOLD_DK, INK, circleD, dark, fill, flame, gemD, glow, light, limbD, line, mix, part, rgba, starD,
} from './artkit.js';

export const FOE_PAL = {
  earth: { hide: '#86715a', hide2: '#5d4c40', cloth: '#7a4a24', bone: '#e6d3a8', core: '#ffab2e', hot: '#ffe9a0', deep: '#a34c12' },
  fire: { hide: '#5a3038', hide2: '#38202c', cloth: '#a12a1c', bone: '#ecc79c', core: '#ff6a1f', hot: '#ffe08a', deep: '#a8241a' },
  water: { hide: '#3b7ea8', hide2: '#255275', cloth: '#1f5a94', bone: '#d8eff5', core: '#45c8ff', hot: '#e6fbff', deep: '#1a5fa8' },
  wind: { hide: '#4c947e', hide2: '#2d5f56', cloth: '#1f7a62', bone: '#e8f3d8', core: '#4ff0b0', hot: '#ecfff4', deep: '#127a5c' },
  aether: { hide: '#8d93b4', hide2: '#565c80', cloth: '#4a5080', bone: '#eef0fb', core: '#cfe0ff', hot: '#ffffff', deep: '#5d6cb8' },
  prism: { hide: '#7a4ab0', hide2: '#472a78', cloth: '#6a2494', bone: '#f3dcff', core: '#ff6af0', hot: '#fff0a8', deep: '#8a1fa0' },
};

function eye(c, r, x, y, w, col, slant = 0.5) {
  fill(c, `M${x - w} ${y - w * slant}L${x + w} ${y + w * 0.12}L${x + w * 0.4} ${y + w * 0.62}L${x - w * 0.7} ${y + w * 0.42}Z`, col);
  fill(c, circleD(x + w * 0.1, y + w * 0.12, w * 0.28), '#fff');
  r.glow.push((k) => glow(k, x, y, w * 3.2, col, 0.75));
}
function crystal(c, x, y, h, w, rot, col, o = {}) {
  c.save(); c.translate(x, y); c.rotate(rot);
  part(c, `M${-w} 0L${-w * 1.05} ${-h * 0.62}L${-w * 0.1} ${-h}L${w} ${-h * 0.55}L${w * 0.9} 0Z`, col, {
    sh: w * 0.7, hi: 0.5, light: '#fff', ...o,
    inside: (k) => { line(k, `M${-w * 0.1} ${-h}L${-w * 0.15} ${-h * 0.5}L0 0M${-w * 1.05} ${-h * 0.62}L${-w * 0.15} ${-h * 0.5}L${w} ${-h * 0.55}`, rgba(light(col, 0.7), 0.7), 0.6); },
  });
  c.restore();
}
function cracks(c, d, p, w = 1) {
  line(c, d, p.core, w + 0.8);
  line(c, d, p.hot, w * 0.5);
}
function moss(c, pts) {
  for (const [x, y, s] of pts) {
    part(c, `M${x - 3.4 * s} ${y + 1.6 * s}C${x - 4.4 * s} ${y - 1.6 * s} ${x - 1 * s} ${y - 3 * s} ${x} ${y - 1.8 * s}C${x + 1.6 * s} ${y - 3.2 * s} ${x + 4.6 * s} ${y - 1 * s} ${x + 3.4 * s} ${y + 1.4 * s}L${x + 2 * s} ${y + 3.4 * s}L${x + 0.8 * s} ${y + 1.6 * s}L${x - 0.8 * s} ${y + 4 * s}L${x - 1.8 * s} ${y + 1.6 * s}Z`, '#6d9440', { sh: 1, dark: '#33532c' });
  }
}

/** Boulder-limbed construct: moss, horned, monolith or magma flavours. */
export function golem(c, r) {
  const { pal: p, info } = r;
  const rock = info.isMonolith ? mix(p.hide2, '#2b2f48', 0.5) : info.isMagma ? '#4a3036' : p.hide;
  const b = r.w * 0.9;
  const boulder = (d, k = 0, extra = null) => part(c, d, dark(rock, k), {
    sh: 2, hi: 0.8,
    inside: (q) => { if (extra) extra(q); },
  });
  // Back arm
  c.save(); c.translate(0, b * 0.7);
  boulder('M-14 -11L-19 -5L-20 2L-15.6 4L-11.6 -2Z', 0.2);
  boulder('M-20.6 1L-25.4 7L-24.6 14L-18.6 17L-13 14.4L-12.6 6.4L-16 1.6Z', 0.12, (q) => { line(q, 'M-19 17L-18.4 10M-22.6 16L-22 10', dark(rock, 0.6), 1); cracks(q, 'M-24 6L-20 8L-17 4', p, 0.8); });
  c.restore();
  boulder(`M${-9.6 - r.step} 8L-12 19.6L-10 21H-3.4L-1.6 18L-2 8Z`, 0.14);
  boulder(`M2 8L3 18.4L4.6 21H12L13 18.4L10.4 8Z`, 0.06);
  line(c, 'M-10 17.6L-4 17.2M5.4 17.6L11 17.4', dark(rock, 0.55), 0.8);
  c.save(); c.translate(0, b * 0.35);
  // Torso boulders
  boulder('M-12.6 2L-10 11.4L-1 14L9 12L13 3L8 -3H-8Z', 0.12);
  boulder('M-16.4 -8L-13 -17.6L-4 -21L8 -20.4L16 -14L17.6 -5L13 4.4L3 7.4L-8 6.4L-15 1Z', 0, (q) => {
    fill(q, 'M-20 -22L-3 -21L-6.4 -12L-15 -8Z', rgba(light(rock, 0.45), 0.55));
    line(q, 'M-4 -21L-6.4 -12L-16 -8M-6.4 -12L-3 -7M12 -18L9.6 -10L17.6 -5', dark(rock, 0.55), 0.9);
    cracks(q, 'M1.6 -9L-4 -7L-7 -1L-11 0M7.6 -4L11.6 -2.4L13 2M4 1L3 5L5 8', p, 1);
  });
  // Core
  part(c, gemD(3, -4, 5, 5.8), INK, { sh: 0, hi: 0, ink: 0.8 });
  part(c, gemD(3, -4, 3.7, 4.4), p.core, { sh: 1.5, hi: 0.8, light: '#fff' });
  r.glow.push((k) => glow(k, 3, -4, 12, p.core, 0.55));
  if (info.isMonolith) {
    crystal(c, -10, -15, 14, 2.8, -0.4, p.core); crystal(c, -5.6, -18, 17, 3, -0.14, light(p.core, 0.25)); crystal(c, 10.4, -16, 12, 2.6, 0.42, p.core);
  }
  if (info.isMagma) {
    for (const [x, y, w, h] of [[-12, -15, 4, 12], [-7, -18.6, 3, 8], [17, -10, 3.2, 9]]) r.glow.push((k) => { flame(k, x, y, w, h, r.w * 2); glow(k, x, y - 4, 9, '#ff7a1f', 0.4); });
  }
  // Head sunk between shoulders
  boulder('M-3 -18.4L-1 -25.4L5.4 -27.4L12.4 -24.6L14.6 -18L12.4 -12.8L4 -11.4L-1.6 -13.4Z', -0.0001, (q) => { fill(q, 'M-4 -20.8L15 -21.6L14.4 -17L7 -16L-1.4 -16.6Z', '#160e18'); });
  part(c, 'M-2.4 -21.6L6 -20.2L14 -22.4L13.4 -24.4L5.4 -26L-1.4 -24.4Z', dark(rock, 0.18), { sh: 0.8 });
  eye(c, r, 3, -18.4, 1.9, p.core);
  c.save(); c.translate(20.4, 0); c.scale(-1, 1); eye(c, { glow: [] }, 9.6, -18.4, 1.7, p.core); c.restore();
  r.glow.push((k) => glow(k, 10.8, -18.4, 5, p.core, 0.7));
  line(c, 'M3 -14L5 -13.2L7 -14L9 -13.2L11 -14', '#160e18', 1);
  if (info.hasHorns) {
    part(c, 'M-1.4 -24C-7 -24 -12 -28 -12.4 -35C-9.4 -31 -5 -30 1.4 -27.4Z', p.bone, { sh: 1.5, dark: dark(p.bone, 0.45), inside: (q) => line(q, 'M-4 -22L-2.4 -30M-7.6 -24L-5.6 -31M-10 -27L-8.4 -33', dark(p.bone, 0.5), 0.8) });
    part(c, 'M12 -24C17 -25.4 20.4 -29.6 19.6 -36C17 -32 13.4 -30.4 9.4 -27Z', p.bone, { sh: 1.3, dark: dark(p.bone, 0.45), inside: (q) => line(q, 'M14 -23L13 -30M17 -26L15.4 -32', dark(p.bone, 0.5), 0.8) });
  }
  if (info.hasMoss) {
    moss(c, [[-11.6, -15.6, 1.35], [-3, -20, 1], [13, -13, 1.05], [5, -26.6, 0.9]]);
    line(c, 'M4.6 -28.4C4 -31 5 -33 7.4 -33.6M5 -30.4C3.4 -32 2 -32 0.8 -31.4', '#4f7a34', 1);
    part(c, circleD(8, -33.8, 1.7), '#ffd86b', { sh: 0.6 });
  }
  c.restore();
  // Front arm
  c.save(); c.translate(0, -b * 0.8);
  boulder('M13 -12L19 -9L20.6 -1L15.4 3L11.6 -3Z', 0.04);
  boulder('M15 1L21.6 0L26.4 5.4L26 13L20 17L13.4 14.6L11.6 7Z', 0, (q) => { fill(q, 'M12 6L22 -1L18 7Z', rgba(light(rock, 0.45), 0.5)); line(q, 'M17 16.6L17.6 10M21 17L21.4 10.4M24.4 15.4L24 10', dark(rock, 0.6), 1); cracks(q, 'M14 5L18 7L20 3.4L24 5', p, 0.9); });
  if (info.hasMoss) moss(c, [[18.6, 0.4, 0.95]]);
  c.restore();
}

/** Four-legged hunters: ember fox, finned hound, crystal stalker. */
export function beast(c, r) {
  const { pal: p, info } = r;
  const fur = info.isFox ? '#d9612a' : info.isPrism ? '#5a3a96' : p.hide;
  const pale = info.isFox ? '#ffe2b4' : light(fur, 0.45);
  const w = r.w;
  // Tail
  if (info.isFox) {
    for (const [a, k] of [[-0.5, 0.25], [0.1, 0]]) {
      c.save(); c.translate(-12, 1); c.rotate(a + w * 0.1);
      part(c, 'M2 2C-6 4 -14 -1 -13 -10C-12.6 -15 -9 -18 -5.4 -21C-6 -16 -3 -14 -2 -10C-1 -6 2 -4 4 -2Z', dark(fur, k), { sh: 1.8, inside: (q) => { fill(q, 'M-16 -24L4 -24L-1 -14L-5 -15L-8 -11L-11 -13L-16 -10Z', '#ffe2b4'); line(q, 'M0 0C-7 0 -10 -5 -9.4 -9', dark(fur, 0.45), 0.8); } });
      c.restore();
    }
    r.glow.push((k) => { flame(k, -19.5 - w, -17, 3.6, 9, w * 2); glow(k, -19, -20, 10, '#ff8a2a', 0.4); });
  } else {
    part(c, `M-11 -1C-17 -2 ${-22 - w} -8 ${-20 - w * 2} -16C${-17 - w * 2} -13 -15 -8 -9 -6Z`, fur, { sh: 1.4 });
    part(c, `M${-20 - w * 2} -11C${-26 - w * 2} -14 ${-26 - w * 2} -20 ${-21 - w * 2} -25C${-20 - w * 2} -21 ${-16 - w * 2} -18 ${-17 - w * 2} -12Z`, p.core, { sh: 1.3, dark: p.deep });
  }
  const sock = info.isFox ? '#3a2028' : dark(fur, 0.5);
  const claws = (x) => line(c, `M${x} 20.2V18.6M${x + 2} 20.2V18.6`, '#f3e2cc', 0.7);
  const hind = (x, s, k) => {
    part(c, `M${x - 6} -3C${x - 8} 3 ${x - 4.6} 7 ${x - 6 + s * 0.5} 10.4L${x - 8.4 + s} 13.4L${x - 5.6 + s} 18.4L${x - 6 + s} 20.8H${x + 1 + s}L${x - 1 + s} 17.8L${x - 3.4 + s} 14.2C${x + 1.6} 11 ${x + 5.4} 7.6 ${x + 5} 0Z`, dark(fur, k), { sh: 1.5, inside: (q) => fill(q, `M${x - 12 + s} 15.4L${x + 6 + s} 14V22H${x - 12 + s}Z`, sock) });
    claws(x - 2.4 + s);
  };
  const fore = (x, s, k) => {
    part(c, `M${x - 3.6} -2C${x - 3.4} 4 ${x - 2 + s * 0.4} 8 ${x - 1.8 + s * 0.6} 11L${x - 2.6 + s} 17.4L${x - 3 + s} 20.8H${x + 4 + s}L${x + 1.8 + s} 17.6L${x + 1.6 + s * 0.6} 10.6L${x + 4} -1Z`, dark(fur, k), { sh: 1.3, inside: (q) => fill(q, `M${x - 6 + s} 14.6L${x + 6 + s} 15.6V22H${x - 6 + s}Z`, sock) });
    claws(x + 0.8 + s);
  };
  const g = r.step * 3.4;
  hind(-5, -g + 1.4, 0.3); fore(12.4, g + 1.6, 0.3);
  // Low-slung body: arched haunch, tucked waist, deep chest
  part(c, 'M-16 -2C-17.4 -9.6 -10 -13 -3 -10C2 -8.4 5 -13 11 -12.4C16 -11.4 17 -4 14.6 1C12 6.4 7 7 3 4.4C-1 2 -4 2.4 -7 4.4C-12 7 -15.4 3 -16 -2Z', fur, { sh: 2.4, inside: (q) => { fill(q, 'M0 6C5 1.4 10 1 17 -4V9H0Z', pale); if (!info.isFox) line(q, 'M-11 -12L-9.4 -6M-6.4 -12L-5 -6M-2 -11L-0.6 -5.6', p.core, 1.3); else line(q, 'M-12 -5C-10 -8 -7 -8 -5 -6M-8 -1C-6 -3 -4 -3 -2 -2', dark(fur, 0.4), 0.8); } });
  hind(-9.6, g - 1, 0); fore(8, -g, 0);
  // Mane / dorsal
  if (info.isFox) {
    part(c, 'M2 -12L-1 -16L4 -15.4L4 -20L8.4 -16.6L13 -10L15.4 -1L12 -2.6L11 3L7.4 -1L4.4 2L3.4 -4L-0.4 -4Z', '#ffe2b4', { sh: 1.5, dark: '#d99a5e' });
  } else if (info.isPrism) {
    crystal(c, -9, -8, 10, 2.2, -0.5, '#7be3ff'); crystal(c, -3.6, -9, 13, 2.6, -0.3, '#ff8bea'); crystal(c, 2.6, -10, 14, 2.8, -0.12, '#ffe07a');
  } else {
    part(c, `M-10 -8L-13 -16L-6 -12.4L-6 -20L0 -14L3 -22.4L7 -13L4 -8Z`, p.core, { sh: 1.5, dark: p.deep, inside: (q) => line(q, 'M-8 -8L-11 -14M-3 -9L-5 -17M3 -10L3 -19', p.hot, 0.8) });
  }
  // Head
  c.save(); c.translate(2, 1.6 + w * 0.5);
  part(c, 'M7.6 -17L4.4 -28.4L13 -20.6Z', dark(fur, 0.25), { sh: 1 });
  part(c, 'M5.4 -11C4.6 -18 9 -21.6 14 -20.6C18 -19.6 20 -16 22 -13.4L27.6 -11C28.8 -9 27.4 -6.6 25 -6L18 -4.4C12 -2.8 6.4 -5 5.4 -11Z', fur, { sh: 1.7, inside: (q) => { fill(q, 'M10 -3L15 -9.4L21 -11L30 -10V-2H8Z', pale); } });
  part(c, 'M8 -17.6L8.6 -30.6L16.4 -20.4Z', fur, { sh: 1.2, inside: (q) => fill(q, 'M9.6 -20L10 -27L14 -20.6Z', info.isFox ? '#5a2430' : p.core) });
  fill(c, 'M25.4 -11.6L28.4 -10.8L27.6 -8.8L25.6 -9.4Z', INK);
  part(c, 'M16.6 -5.6L26 -7.2L25 -4.4L17.6 -2.8Z', '#4a1420', { sh: 0, hi: 0 });
  fill(c, 'M18.4 -6L19.2 -3.6L20 -6.2ZM22.6 -6.8L23.4 -4.2L24.3 -7Z', '#fff');
  eye(c, r, 17.4, -13.4, 2, info.isFox ? '#ffd83a' : p.hot === '#ffffff' ? p.core : p.core);
  if (info.isHound) part(c, 'M10 -20C8 -26 11 -31 16 -32C14.6 -28 16.4 -24 15.4 -20.4Z', p.core, { sh: 1, dark: p.deep });
  if (info.isPrism) crystal(c, 14, -19.6, 13, 2, 0.5, '#ff8bea');
  c.restore();
}

/** Flyers and wisps: bat-winged imp, water sprite, raptor, smoke wraith. */
export function spirit(c, r) {
  const { info } = r;
  const p = info.isDust ? { ...r.pal, hide: '#a5794c', bone: '#f4e2be', core: '#ffb648', deep: '#a34c12' } : r.pal;
  const f = r.w * 4;
  const y = r.w2 * 1.5 - 3;
  c.save(); c.translate(0, y);
  if (info.isBird) {
    const wing = (s, far) => {
      c.save(); c.translate(far ? 5 : -3, -8); c.scale(s, 1); c.rotate(-0.12 - f * 0.045);
      part(c, 'M0 0C6 -10 14 -19 27 -21C26 -17 27.6 -15 24.6 -12.6C26 -11 24 -8 21.6 -7.4C22 -4.6 19 -3 16.6 -2.6C16 0.6 12 1.6 9 1C6 4 2 4 0 3Z', far ? dark(p.hide, 0.25) : p.hide, {
        sh: 1.8, inside: (q) => { fill(q, 'M10 -9C16 -14 20 -16 30 -18V8H6Z', rgba(p.bone, 0.85)); line(q, 'M8 -4L25 -12.6M7 -2L21.6 -7.4M6 0L16.6 -2.6M10 -8L27 -18', dark(p.hide, 0.5), 0.8); line(q, 'M2 -2C9 -10 16 -17 27 -20', p.core, 1.1); },
      });
      c.restore();
    };
    wing(1, true);
    part(c, 'M-6 4L-17 13L-10.4 12.4L-12 17.4L-4 11L0 6Z', dark(p.hide, 0.12), { sh: 1.2, inside: (q) => line(q, 'M-18 11L-6 6M-13 17L-3 9', p.core, 1) });
    line(c, 'M1 8L0 15M5 7L6 14', '#e0a83e', 1.7);
    line(c, 'M0 15L-2.4 17M0 15L1.4 17.4M6 14L4.6 16.4M6 14L8 16', '#e0a83e', 1.1);
    part(c, 'M-7 2C-8 -7 -2 -13 5 -13C10 -12.6 11 -6 9 0C7 7 0 11 -4 9C-6 7.4 -6.6 5 -7 2Z', p.hide, { sh: 1.9, inside: (q) => { fill(q, 'M2 10C2 2 5 -4 11 -6V10Z', p.bone); line(q, 'M4 -1Q6 0.6 8 -0.6M3 3Q5 4.6 7 3.4', dark(p.bone, 0.45), 0.8); } });
    wing(-1, false);
    part(c, 'M0 -11C-1 -18 4 -22.6 9.4 -21.4C13 -20.4 14 -17 13 -14C11 -10 5 -8 0 -11Z', p.bone, { sh: 1.3, inside: (q) => fill(q, 'M-2 -24H16V-17.4L8 -18L2 -13L-2 -12Z', p.hide) });
    part(c, 'M4 -21.6L-6.6 -27L-2.6 -22L-10 -22.4L-3.4 -18.4L-9 -16.6L0 -14.8Z', p.core, { sh: 1.1, dark: p.deep });
    part(c, 'M12 -18.4C17 -18.6 19.6 -15.6 18.4 -11.4C17 -13.6 14.4 -13.4 12 -13.6Z', '#f0b03a', { sh: 1 });
    eye(c, r, 9.6, -17, 1.7, p.hot === '#ffffff' ? p.core : '#ffd83a');
    c.restore();
    return;
  }
  if (info.isImp) {
    const wing = (far) => {
      c.save(); c.translate(far ? 4 : -4, -6); if (far) c.scale(-1, 1); c.rotate(f * 0.05);
      part(c, 'M0 0C-5 -11 -12 -18 -22 -20C-20.6 -15 -22 -12 -24 -9C-20 -9.6 -18 -7 -17.6 -3C-14.4 -5 -11.6 -3.4 -10.6 0.4C-8 -2 -4 -1 0 4Z', far ? dark(p.cloth, 0.25) : p.cloth, { sh: 1.6, inside: (q) => line(q, 'M0 0L-22 -19M-2 0L-23 -9M-2 1L-17 -3M-1 2L-10 0.6', p.core, 1) });
      c.restore();
    };
    wing(true); wing(false);
    part(c, `M-3 8C-8 12 ${-13 - r.w} 11 ${-14 - r.w * 2} 6C${-17 - r.w * 2} 9 ${-15 - r.w} 16 -8 15.6C-4 15.4 -1 12 1 9Z`, p.hide, { sh: 1 });
    part(c, `M${-14 - r.w * 2} 7L${-18 - r.w * 2} 6.4L${-14.4 - r.w * 2} 1Z`, p.core, { sh: 0.7 });
    part(c, limbD(-2, 8, -3, 14, 2, 1.5), dark(p.hide, 0.2), { sh: 0.8 }); part(c, limbD(4, 8, 6, 13.4, 2, 1.5), p.hide, { sh: 0.8 });
    part(c, 'M-6 -3C-7 4 -4 10 1 10C6.6 10 8.4 4 7.4 -3Z', p.hide, { sh: 1.6, inside: (q) => fill(q, circleD(3, 4, 4, 5), light(p.hide, 0.35)) });
    part(c, limbD(-5, -1, -9.6, 5, 1.8, 1.4), p.hide, { sh: 0.7 });
    part(c, limbD(7, -1, 12.6, 1, 1.8, 1.4), p.hide, { sh: 0.7 });
    r.glow.push((k) => { glow(k, 15, -1, 10, p.core, 0.6); fill(k, starD(15, -1, 5, 0.34, 4, r.w * 0.4), p.hot); });
    part(c, 'M-6 -17C-12 -18 -15 -22.6 -14 -28C-11 -24 -6 -23.4 -1 -22ZM8 -19C13 -21 15.4 -25 14 -30C11.4 -26.4 8 -25.4 4 -23Z', p.bone, { sh: 1.2, dark: dark(p.bone, 0.45) });
    part(c, 'M-7 -9L-15.4 -14L-8.6 -4.6ZM9.4 -9L16.6 -13.4L10.6 -4.6Z', light(p.hide, 0.12), { sh: 0.9 });
    part(c, 'M-8.6 -10C-9 -18.6 -3 -23 2 -22.6C8 -22.4 12 -17 11 -9.6C10 -4 6 -1.6 1.6 -1.6C-4 -1.8 -8 -4.6 -8.6 -10Z', p.hide, { sh: 1.9 });
    eye(c, r, -0.8, -12, 2.6, '#ffe45c'); c.save(); c.translate(13.6, 0); c.scale(-1, 1); eye(c, { glow: [] }, 6.2, -12, 2.2, '#ffe45c'); c.restore();
    part(c, 'M-3.4 -7.4Q3 -5 8.8 -8Q7.4 -2.8 2.8 -2.8Q-1.8 -3 -3.4 -7.4Z', '#3a1020', { sh: 0, hi: 0 });
    fill(c, 'M-2 -6.8L-0.8 -4.8L0.4 -6.4ZM3 -6.2L4 -4.2L5 -6.4ZM6 -6.6L6.8 -4.8L7.6 -7.2Z', '#fff');
    c.restore();
    return;
  }
  if (info.isWraith) {
    const s = r.w * 1.6;
    part(c, `M-9 -14C-14 -4 -13 6 ${-17 - s} 17L-10 13.6L${-8 + s} 20L-3 14L${1 + s} 20.6L4.6 13.4L${10 + s} 17C8 8 11 -4 9 -14C6 -24 -5 -24 -9 -14Z`, dark(p.cloth, 0.35), { sh: 2.4, inside: (q) => { line(q, `M-8 -6C-11 4 -10 8 ${-13 - s} 15M-3 0C-5 8 -4 10 -5 16M5 0C4 8 6 10 5 15`, p.core, 0.9); } });
    part(c, 'M-10 -12C-12 -24 -2 -31 8 -29C13 -26 13 -17 10 -11C6 -7 -4 -6 -10 -12Z', p.cloth, { sh: 1.9 });
    part(c, 'M-4 -14C-4 -22 2 -25 8 -24C11 -20 10 -14 7 -11C3 -9 -2 -10 -4 -14Z', '#120c18', { sh: 0, hi: 0 });
    eye(c, r, 1.6, -17.4, 2, p.core); eye(c, r, 7, -17.2, 1.5, p.core);
    for (const [x, yy, q] of [[-13, 0, -0.5], [13.6, -1, 0.5]]) { c.save(); c.translate(x, yy + r.w); c.rotate(q); part(c, 'M-2.4 0L-1.6 -7L0 -11L2.2 -7L2.4 0L0 2Z', '#dfe7ea', { sh: 1 }); c.restore(); }
    c.restore();
    return;
  }
  // Water / ember sprite: a living droplet crowned by its own element
  const s = r.w * 1.6;
  part(c, `M-3 6C-6 12 ${-9 - s} 13 ${-13 - s} 18C${-6 - s} 18 0 16 4 8Z`, p.core, { sh: 1.4, dark: p.deep });
  for (const sd of [-1, 1]) {
    c.save(); c.translate(1, -5); c.scale(sd, 1); c.rotate(f * 0.05);
    part(c, 'M5 0C10 -8 16 -10 20.6 -9C19 -6 20 -4 18 -1.6C19 1 15 4 11 3.6C9 4 7 3 5 3Z', light(p.core, 0.3), { sh: 1.4, dark: p.core, inside: (q) => line(q, 'M5 1L19 -7M6 2L17 0', p.deep, 0.8) });
    c.restore();
  }
  part(c, `M-10 0C-11 -10 -5 -15 -3 -21C-1 -27 1 -30 ${5 + s} -34C5 -28 7 -25 9 -20C11 -15 13 -9 12 0C11 8 5 11 1 11C-4 11 -9 8 -10 0Z`, p.core, { sh: 2.8, hi: 1, dark: p.deep, light: '#fff', inside: (q) => { fill(q, circleD(2.4, 2, 6.6, 7), rgba(p.hot, 0.55)); line(q, 'M-6 -4C-6 -9 -3 -13 -1 -16', '#fff', 1.6); } });
  part(c, 'M-7.6 -12L-14 -20L-3.4 -17Z', p.core, { sh: 1, dark: p.deep }); part(c, 'M8.6 -15L16 -21L11.4 -10Z', p.core, { sh: 1, dark: p.deep });
  for (const [x, w] of [[-0.4, 2.3], [7, 1.9]]) { fill(c, circleD(x, -4.4, w, w * 1.35), INK); fill(c, circleD(x + 0.4, -3.4, w * 0.55, w * 0.7), p.hot); fill(c, circleD(x - 0.5, -5.8, 0.75), '#fff'); }
  line(c, 'M-3 -9.4L1.4 -7.6M9.4 -9.2L5.6 -7.6', INK, 1.1);
  part(c, 'M1.6 0.4Q4 1.6 6.4 0.2Q5.6 3.4 3.8 3.4Q2.2 3.2 1.6 0.4Z', '#1b1430', { sh: 0, hi: 0, ink: 0.4 });
  r.glow.push((k) => glow(k, 1, -4, 20, p.core, 0.24));
  c.restore();
}

/** Hollow plate knight: ghostfire visor, tattered tabard, greatsword or lance. */
export function knight(c, r) {
  const { pal: p, info } = r;
  const steel = mix(p.hide2, '#6d7388', 0.45);
  const trim = p.core;
  const b = r.w * 1.6;
  part(c, `M-6 -9C-11 -4 ${-14 - b} 6 ${-17 - b} 16L${-12 - b} 13L${-9 - b * 0.6} 18L-5 12L-2 17L3 10L5 -8Z`, p.cloth, { sh: 2.2, inside: (q) => line(q, `M-6 -5C-9 2 -11 8 ${-13 - b} 14M-2 -3C-4 4 -5 8 -7 14`, dark(p.cloth, 0.55), 0.9) });
  const leg = (x, k) => {
    part(c, `M${x - 3} 5L${x - 3.6} 13L${x - 3.2} 18L${x - 4} 20.8H${x + 6}L${x + 3.4} 17.6L${x + 3} 5Z`, dark(steel, k), { sh: 1.4 });
    part(c, `M${x - 3.6} 11L${x + 0.4} 8L${x + 4} 11L${x + 1} 14Z`, dark(light(steel, 0.2), k), { sh: 0.8 });
  };
  leg(4.4, 0.22); leg(-5.4, 0);
  part(c, 'M-4 4L-5 14L-1 12.4L1.4 15.6L4 12.6L5.4 4Z', p.cloth, { sh: 1.2, inside: (q) => { line(q, 'M-6 12L-1 10.6L1.4 13.6L6 10.4', trim, 1); fill(q, gemD(0.6, 7.4, 1.6, 2.2), trim); } });
  part(c, 'M-9 -9C-10 -2 -7 1 -6.6 5.6Q0.4 8 7.2 5.6C7.6 1 10.6 -2 9.4 -9Q0 -12.6 -9 -9Z', steel, { sh: 2.2, inside: (q) => { line(q, 'M1 -11V8M-8 -1Q1 5 9.4 -1.4', dark(steel, 0.55), 1); cracks(q, 'M-5 -8L-3 -5L-4.4 -2M6 -8L4 -5', p, 0.6); } });
  part(c, gemD(1, -5, 2.3, 2.9), trim, { sh: 0.9, hi: 0.6 });
  part(c, limbD(-9, -5, -12.6, 2, 2.6, 2.3), dark(steel, 0.15), { sh: 1 });
  part(c, limbD(-12.6, 2, -8, 7, 2.5, 2.4), steel, { sh: 1 });
  // Weapon
  c.save(); c.translate(11.4, 3 + r.w * 0.5);
  if (info.isLancer) {
    c.rotate(0.92);
    part(c, limbD(0, 20, 0, -4, 1.4, 1.4), '#3a2a34', { sh: 0.6 });
    part(c, 'M-6 -3Q0 -8 6 -3L3 1H-3Z', trim, { sh: 1.2, dark: p.deep });
    part(c, 'M-3.6 -5.4L-0.2 -35L3.6 -5.4Z', '#e8e6f2', { sh: 1.5, dark: mix(p.core, '#3a3560', 0.5), inside: (q) => line(q, 'M-3.6 -12L3.6 -9M-3 -18L3 -15M-2 -24L2 -21', trim, 1) });
  } else {
    c.rotate(0.34);
    part(c, limbD(0, 9, 0, 0, 1.2, 1.2), '#3a2a34', { sh: 0.5 }); part(c, circleD(0, 10, 1.9), trim, { sh: 0.7 });
    part(c, 'M-7.6 -3.6L-5 -0.6H5L7.6 -3.6L6 1.6H-6Z', trim, { sh: 0.9, dark: p.deep });
    part(c, 'M-3.6 -1.6L-4.2 -24L0 -33L4.2 -24L3.6 -1.6Z', '#dfe1ee', { sh: 1.8, dark: '#6d7194', inside: (q) => { cracks(q, 'M0 -3V-26', p, 1); } });
  }
  c.restore();
  r.glow.push((k) => (info.isLancer ? glow(k, 28, -9, 11, p.core, 0.42) : glow(k, 18, -18, 13, p.core, 0.4)));
  part(c, limbD(9, -5, 13.4, -0.6, 2.7, 2.4), steel, { sh: 1 });
  part(c, limbD(13.4, -0.6, 11, 3.4, 2.4, 2.5), light(steel, 0.1), { sh: 1 });
  // Pauldrons
  for (const [x, f, k] of [[-9.8, 1, 0], [10, -1, 0.1]]) {
    c.save(); c.translate(x, -8); c.scale(f, 1);
    part(c, 'M-5 -2.6L-9.6 -10L-1.6 -5Z', p.bone, { sh: 0.9 });
    part(c, 'M-7 3C-8 -4 -2 -7.4 3 -5C6 -3 6 1 5 3.4Q-1 6 -7 3Z', dark(steel, k), { sh: 1.6, inside: (q) => line(q, 'M-7 1Q-1 4 5.4 1', trim, 1.1) });
    c.restore();
  }
  // Helm with ghostfire plume
  r.glow.push((k) => { flame(k, -3.6, -24, 4.4, 14 + r.w2, -4 - r.w * 2, p.deep, p.core, p.hot); });
  part(c, 'M-6.6 -10.6C-9 -20 -5 -28.4 1.6 -29C8.4 -28.4 11.6 -21 10.4 -11.6L6 -8L1 -9.4L-3.4 -8Z', steel, { sh: 2, inside: (q) => line(q, 'M1.6 -30V-21', trim, 1.6) });
  fill(c, 'M-3 -20L3 -17.6L9.8 -20.4L9.4 -16L4.4 -14.6L3.8 -9.6H2.4L1.6 -14.6L-2.4 -16Z', '#110a16');
  eye(c, r, 0.2, -17, 1.9, p.core); c.save(); c.translate(13.6, 0); c.scale(-1, 1); eye(c, { glow: [] }, 6.6, -17, 1.6, p.core); c.restore();
  part(c, 'M-6 -23C-11 -25 -13 -29 -12 -33.4C-9 -30.4 -5 -29 -2 -28.4Z', p.bone, { sh: 1.1, dark: dark(p.bone, 0.45) });
  part(c, 'M8.6 -24C12.6 -26 14 -30 12.8 -34C10.4 -31 8 -30 5.4 -28.6Z', p.bone, { sh: 1, dark: dark(p.bone, 0.45) });
}

/** Robed spellcaster; grand variants wear a horned mitre and a rune halo. */
export function archon(c, r) {
  const { pal: p, info } = r;
  const b = r.w * 1.5;
  const y = r.w2 * 1.2 - 1.5;
  const grand = info.isGrand;
  c.save(); c.translate(0, y);
  if (grand) {
    c.save(); c.translate(1, -19); c.rotate(r.w * 0.1);
    c.lineWidth = 3; c.strokeStyle = INK; c.beginPath(); c.arc(0, 0, 14.4, 0, 7); c.stroke();
    c.lineWidth = 1.8; c.strokeStyle = GOLD; c.stroke();
    for (let i = 0; i < 8; i++) { c.save(); c.rotate(i * Math.PI / 4); part(c, i % 2 ? gemD(0, -15, 1.5, 2.2) : 'M-1.4 -14L0 -21L1.4 -14Z', i % 2 ? p.core : GOLD, { sh: 0.6, ink: 0.7 }); c.restore(); }
    c.restore();
  }
  part(c, `M-7 -9C-9 0 -11 8 ${-15 - b} 19L${-10 - b * 0.6} 16.6L${-6 - b * 0.4} 20.6L-1.6 17L${3 - b * 0.2} 21L7 17L${13 - b * 0.4} 19C10 8 9 0 7.4 -9Q0 -12.4 -7 -9Z`, p.cloth, {
    sh: 2.5,
    inside: (q) => {
      fill(q, 'M-2.4 -10L-5 22H7.6L4.4 -10Z', dark(p.cloth, 0.45));
      line(q, 'M-2.6 -10L-5.2 22M4.6 -10L7.8 22', grand ? GOLD : p.core, 1.3);
      for (let i = 0; i < 3; i++) fill(q, gemD(1.1, 2 + i * 5.4, 1.4, 1.9), p.core);
      line(q, 'M-7 0C-8 8 -11 12 -12 17M8 0C9 8 10 12 11 17', dark(p.cloth, 0.6), 0.9);
    },
  });
  // Sleeves with skeletal claws
  const claw = (x, yy, s) => { c.save(); c.translate(x, yy); c.scale(s, 1); line(c, 'M0 0L3.4 -2.4M0 0L4.2 0M0 0L3.2 2.2M0 0L1 -3', INK, 2.1); line(c, 'M0 0L3.4 -2.4M0 0L4.2 0M0 0L3.2 2.2M0 0L1 -3', p.bone, 1.1); c.restore(); };
  claw(-14.4, 3 + r.w, -1);
  part(c, `M-6 -8.6C-11 -6 -14 -2 -16 1L${-15 - b * 0.4} 9L-9 6.4L-5.6 1Z`, p.cloth, { sh: 1.6, inside: (q) => line(q, 'M-17 6L-15 -1', p.core, 1.3) });
  claw(15.6, -5 - r.w, 1);
  part(c, `M6.6 -8.6C10 -9 13 -8.6 16 -8L${15 - b * 0.3} 2L9 2.6L6 -1Z`, light(p.cloth, 0.08), { sh: 1.6, inside: (q) => line(q, 'M15.6 -9V4', p.core, 1.5) });
  // Conjured focus
  const oy = -13 - r.w * 1.6;
  crystal(c, 20.4, oy + 5.4, 12, 3, 0.08, p.core);
  r.glow.push((k) => { glow(k, 20.4, oy - 1, 13, p.core, 0.6); for (let i = 0; i < 3; i++) { const a = r.p + i * 2.1; fill(k, gemD(20.4 + Math.cos(a) * 7, oy + Math.sin(a) * 3.4, 0.9, 1.4), p.hot); } });
  part(c, 'M-10 -6C-9 -11 9 -11 10.6 -6L6 -3L1 -5.4L-5 -3Z', grand ? GOLD : light(p.cloth, 0.2), { sh: 1.2, inside: (q) => line(q, 'M-9 -5.6Q0.6 -9 10 -5.6', grand ? GOLD_DK : p.core, 0.9) });
  // Hood and void face
  part(c, grand ? 'M-9.4 -8C-12 -18 -8 -27 1 -28C10 -27 13.4 -18 11 -8L5 -6L-2 -6Z' : `M-9 -8C-12 -18 ${-9 - b} -27 ${-10 - b} -32C-3 -31 9 -29 11 -17C11.6 -13 11 -10 10 -8L5 -6L-2 -6Z`, p.cloth, { sh: 2, inside: (q) => line(q, 'M-6 -26C-8.4 -20 -8 -14 -6 -9', light(p.cloth, 0.4), 0.9) });
  part(c, 'M-4 -9.4C-6 -17 -2 -22.6 3.6 -22.6C9 -22 10.4 -16 8.6 -9.4L3 -7Z', '#130c1c', { sh: 0, hi: 0 });
  if (info.isMender || !grand) {
    part(c, 'M-2.4 -11C-3.4 -17 -0.6 -20.4 3.4 -20.4C7.4 -20.2 8.8 -16.4 7.6 -11L4 -8.4L0 -8.6Z', p.bone, { sh: 1.2, dark: dark(p.bone, 0.45), inside: (q) => line(q, 'M3.2 -21L3 -17.6L4.4 -15', p.cloth, 0.9) });
    fill(c, 'M-1.6 -16.4L2.2 -15.2L1.4 -13L-1.2 -13.6ZM7.6 -16.4L4.6 -15.2L5 -13L7.2 -13.6Z', '#130c1c');
    line(c, 'M1.4 -10.6H5.4M2.4 -11.4V-9.8M3.6 -11.4V-9.8M4.6 -11.4V-9.8', '#130c1c', 0.6);
  }
  eye(c, r, 0.4, -14.8, 1.6, p.core); eye(c, r, 6.2, -14.8, 1.3, p.core);
  r.glow.push((k) => glow(k, 3, -15, 7, p.core, 0.3));
  if (grand) {
    part(c, 'M-7.6 -20C-13 -22 -17 -27 -16 -35C-12.6 -30 -8 -28 -3.4 -27ZM9.6 -20C15 -22 18.6 -27.4 17.4 -35C14.4 -30 10 -28 5.4 -27Z', p.bone, { sh: 1.4, dark: dark(p.bone, 0.45) });
    part(c, 'M-7 -20.6Q1 -25 9.6 -20.6L8.6 -24.6L5.4 -25.4L1.2 -35L-3 -25.4L-6.4 -24.6Z', GOLD, { sh: 1.3 });
    part(c, gemD(1.2, -26.4, 1.9, 2.8), p.core, { sh: 0.8, hi: 0.5 });
  }
  c.restore();
}

/** Bosses: tidal/stone colossus, monolith titan, and the shattered prism sovereign. */
export function boss(c, r) {
  const { info } = r;
  if (info.isPrism) sovereign(c, r);
  else colossus(c, r);
}

function colossus(c, r) {
  const { pal: p, el } = r;
  const rock = el === 'water' ? '#4b6f8c' : mix(p.hide, '#4a4152', 0.35);
  const b = r.w;
  const slab = (d, k, inside) => part(c, d, dark(rock, k), { sh: 2.6, hi: 0.9, inside });
  // Orbiting monoliths
  for (const [x, y, h, a] of [[-32, -26, 13, -0.3], [32, -30, 12, 0.3], [-37, -4, 9, -0.5]]) {
    c.save(); c.translate(x, y + b * 2.4 * (x > 0 ? 1 : -1)); c.rotate(a);
    part(c, `M-4 ${h * 0.5}L-5 ${-h * 0.4}L-1 ${-h * 0.75}L4 ${-h * 0.45}L4.6 ${h * 0.4}L0 ${h * 0.7}Z`, dark(rock, 0.1), { sh: 1.8, inside: (q) => cracks(q, 'M0 -5L-1 0L1.4 4', p, 1) });
    c.restore();
  }
  // Back fist
  c.save(); c.translate(0, b * 1.1);
  slab('M-16 -18L-25 -11L-28 -1L-21 3L-14 -6Z', 0.22);
  slab('M-29 -2L-35 6L-34 15L-27 20L-18 17L-16 7L-21 0Z', 0.14, (q) => { cracks(q, 'M-34 6L-28 8L-24 3', p, 1); line(q, 'M-29 20L-28 12M-24 19.6L-23 12', dark(rock, 0.6), 1.2); });
  c.restore();
  slab('M-14 6L-17 17L-15 21H-4L-2 17L-2 6Z', 0.16); slab('M3 6L4 17L6 21H17L19 17L15 6Z', 0.08);
  c.save(); c.translate(0, b * 0.5);
  slab('M-15 0L-12 12L0 15.6L13 12.4L17 0Z', 0.14);
  part(c, 'M-5 4L-6 16L1 20L8 16L6 4Z', p.cloth, { sh: 1.6, inside: (q) => { line(q, 'M-6 13.4L1 17L8 13.4', GOLD, 1.4); fill(q, gemD(1, 9, 2.4, 3.4), p.core); } });
  slab('M-21 -14L-17 -27L-5 -32L10 -31.6L20 -25L23 -12L16 1L4 6.4L-10 5L-19 -3Z', 0, (q) => {
    fill(q, 'M-24 -30L-4 -34L-8 -20L-20 -13Z', rgba(light(rock, 0.45), 0.5));
    line(q, 'M-5 -32L-8 -20L-21 -14M-8 -20L-4 -14M14 -29L12 -18L23 -12', dark(rock, 0.55), 1.1);
    cracks(q, 'M0 -14L-7 -10L-10 -2L-15 -3M9 -7L14 -4L16 0M4 -1L2 3L5 7', p, 1.3);
  });
  part(c, circleD(4, -10, 7.4), GOLD, { sh: 1.6 });
  part(c, circleD(4, -10, 5.4), INK, { sh: 0, hi: 0 });
  part(c, starD(4, -10, 5.4, 0.5, 4), p.core, { sh: 1.2, hi: 0.8, light: '#fff', ink: 0.5 });
  r.glow.push((k) => glow(k, 4, -10, 20, p.core, 0.55));
  if (el === 'water') {
    for (const s of [-1, 1]) {
      c.save(); c.translate(s * 15, -26); c.scale(s, 1);
      part(c, `M-4 4C-3 -4 3 -11 11 ${-13 - b}C9 -9 11 -7 15 -7C11 -2 11 3 6 7Z`, p.core, { sh: 1.7, dark: p.deep, light: '#fff', inside: (q) => line(q, 'M-1 3C2 -4 5 -8 10 -11', '#e6fbff', 1.2) });
      c.restore();
    }
  } else {
    crystal(c, -15, -24, 17, 3.6, -0.55, p.core); crystal(c, -10, -28, 20, 3.8, -0.24, light(p.core, 0.25));
    crystal(c, 17, -23, 16, 3.4, 0.55, p.core); crystal(c, 13, -27, 14, 3, 0.26, light(p.core, 0.25));
  }
  // Crowned head
  slab('M-6 -27L-4 -38L4 -42L13 -39L16 -29L13 -21.6L3 -19L-4 -21.6Z', -0.0001, (q) => { fill(q, 'M-6 -32.4L5 -30.6L17 -33L16 -27L8.4 -25.4L6 -19H3L1 -25.4L-4 -27Z', '#130c18'); });
  eye(c, r, 0.8, -29, 2.5, p.core); c.save(); c.translate(20.4, 0); c.scale(-1, 1); eye(c, { glow: [] }, 9, -29, 2.3, p.core); c.restore();
  r.glow.push((k) => glow(k, 11.4, -29, 8, p.core, 0.75));
  part(c, 'M-7 -37Q4.6 -33 17 -37.6L19.4 -47L12.6 -42L9.6 -50.6L4.6 -42.6L-0.6 -50.6L-3.4 -42L-9.6 -46.6Z', GOLD, { sh: 1.6, inside: (q) => line(q, 'M-8 -39.4Q4.6 -35.6 17 -40', GOLD_DK, 1) });
  part(c, gemD(4.6, -40.4, 2.2, 3), p.core, { sh: 0.9, hi: 0.6 });
  c.restore();
  // Front fist
  c.save(); c.translate(0, -b * 1.3);
  slab('M19 -20L27 -14L28.6 -3L21 1L15 -9Z', 0.04);
  slab('M20 -3L29 -4L36 3L36 13L28 19L18.6 16L16 6Z', 0, (q) => { fill(q, 'M16 4L30 -5L24 6Z', rgba(light(rock, 0.45), 0.5)); cracks(q, 'M18 4L24 7L27 2L34 4', p, 1.2); line(q, 'M23 18L24 11M28.6 19L29 11.6M33 16L33 10', dark(rock, 0.6), 1.2); });
  c.restore();
  r.glow.push((k) => glow(k, 26, 5, 14, p.core, 0.24));
}

function sovereign(c, r) {
  const { pal: p } = r;
  const apex = r.info.isApex;
  const f = r.w * 0.09;
  const hues = ['#7be3ff', '#ff8bea', '#ffe07a', '#9d8bff', '#9dffc4'];
  c.save(); c.translate(0, r.w2 * 1.4 - 2);
  r.glow.push((k) => { glow(k, 0, -14, 44, '#c25cff', 0.3); glow(k, 0, -8, 22, '#ff8bea', 0.3); });
  // Shattered halo
  c.save(); c.translate(0, -26); c.rotate(r.w * 0.06);
  for (let i = 0; i < 9; i++) {
    if (i === 4 && !apex) continue;
    c.save(); c.rotate((i / 9) * Math.PI * 2);
    part(c, 'M-5.6 -19.4Q0 -22 5.6 -19.4L4.6 -16.4Q0 -18.6 -4.6 -16.4Z', GOLD, { sh: 0.9 });
    part(c, `M-2 -21L0 ${i % 2 ? -27 : -31}L2 -21Z`, hues[i % 5], { sh: 0.8, light: '#fff' });
    c.restore();
  }
  c.restore();
  // Six crystal blade-wings
  for (const s of [-1, 1]) {
    for (let i = 0; i < 4; i++) {
      c.save(); c.translate(s * 8, -12 + i * 3.4); c.scale(s, 1); c.rotate(-0.85 + i * 0.46 + f * (4 - i));
      const len = [38, 36, 29, 21][i];
      part(c, `M0 -2.4L${len * 0.55} -5.4L${len} 0L${len * 0.6} 3.4L0 3Z`, hues[(i + (s > 0 ? 1 : 0)) % 5], {
        sh: 2.2, dark: '#6a2fb0', light: '#fff', hi: 0.8,
        inside: (q) => { fill(q, `M0 0L${len} 0L${len * 0.55} -5.4L0 -2.4Z`, 'rgba(255,255,255,.3)'); line(q, `M0 0L${len} 0M${len * 0.3} 0L${len * 0.55} -5.4M${len * 0.45} 0L${len * 0.6} 3.4`, 'rgba(255,255,255,.75)', 0.7); },
      });
      c.restore();
    }
  }
  // Split regal gown, dissolving to shards
  part(c, 'M-8 -6C-12 4 -15 12 -19 19L-11 16L-8 23L-3 15L1 25L5 15L10 23L13 16L20 19C16 12 13 4 8.6 -6Z', '#3a1a66', {
    sh: 2.8, inside: (q) => { fill(q, 'M-3 -6L-6 26H9L4 -6Z', '#231043'); line(q, 'M-3 -6L-6.6 24M4 -6L9 24', GOLD, 1.6); cracks(q, 'M-10 14L-7 8L-9 3M12 13L9 8L10 2M1 21L0 14L2 9', p, 1.2); for (const [x, y] of [[-12, 13], [-9, 9], [12, 9], [14, 14]]) fill(q, starD(x, y, 1.6, 0.25), '#ffe07a'); },
  });
  for (const [x, y, k] of [[-15, 23, 0], [-4, 27, 1], [7, 27.4, 2], [16, 23.4, 3]]) part(c, gemD(x, y + r.w * (k % 2 ? 1 : -1), 1.6, 2.6), hues[k], { sh: 0.7, ink: 0.7 });
  // Arms: open palm and prism sceptre
  part(c, limbD(-9, -13, -16, -7, 3, 2.4), '#4b2387', { sh: 1.2 }); part(c, limbD(-16, -7, -20, -13, 2.4, 2), '#4b2387', { sh: 1 });
  part(c, 'M-22 -12L-25 -18L-21.6 -16.6L-20.6 -20.4L-19 -16.4L-16.6 -18L-18 -12Z', p.bone, { sh: 0.9 });
  crystal(c, -20.6, -21 - r.w * 1.4, 10, 2.8, 0, '#7be3ff');
  r.glow.push((k) => glow(k, -20.6, -27, 13, '#7be3ff', 0.55));
  c.save(); c.translate(19, -6); c.rotate(0.12);
  part(c, limbD(0, 28, 0, -18, 1.4, 1.4), GOLD, { sh: 0.7 });
  part(c, 'M-6 -18L0 -22.6L6 -18L3 -14.6H-3Z', GOLD, { sh: 1 });
  crystal(c, 0, -20, 20, 4.4, 0, '#ff8bea');
  c.restore();
  r.glow.push((k) => { glow(k, 21.4, -36, 18, '#ff6af0', 0.6); });
  part(c, limbD(9, -13, 15.6, -7, 3, 2.4), '#5a2aa0', { sh: 1.2 }); part(c, limbD(15.6, -7, 19, -8, 2.4, 2.2), p.bone, { sh: 0.9 });
  // Cuirass and split pauldrons
  part(c, 'M-10 -16C-10 -8 -7 -5 -7 -1Q0.6 2 8 -1C8 -5 11 -8 10.6 -16Q0 -20.6 -10 -16Z', '#5a2aa0', { sh: 2, inside: (q) => { line(q, 'M-10 -8Q0.6 -3 11 -8.6M0.6 -18V2', '#2a1050', 1); } });
  part(c, gemD(0.6, -10, 4.4, 6), GOLD, { sh: 1 });
  part(c, gemD(0.6, -10, 3, 4.4), '#fff', { sh: 1.4, dark: '#ff8bea' });
  r.glow.push((k) => glow(k, 0.6, -10, 13, '#ff9df0', 0.7));
  for (const [x, s] of [[-10, 1], [10.6, -1]]) {
    c.save(); c.translate(x, -16); c.scale(s, 1);
    crystal(c, -3, -1, 13, 2.4, -0.7, '#ff8bea'); crystal(c, 0, -2, 11, 2.2, -0.3, '#7be3ff');
    part(c, 'M-7.6 3C-8 -4 -1 -6.6 4 -4C6 -2 6 1 5 3.6Q-1 6.4 -7.6 3Z', GOLD, { sh: 1.5 });
    c.restore();
  }
  // Porcelain mask, cracked, under a crystal crown
  part(c, 'M-7 -20C-11 -30 -6 -38 1 -38.6C8 -38 13 -30 9 -20L4 -17H-1Z', '#2a1050', { sh: 1.4 });
  part(c, 'M-4.6 -23C-6 -30 -2 -34.6 2.4 -34.6C7 -34.4 9 -30 7.8 -23.4C7 -20 4.6 -17.6 2.6 -17C0 -17.6 -3.6 -19.8 -4.6 -23Z', '#f7ecff', { sh: 1.4, dark: '#b89ad6', inside: (q) => { line(q, 'M6 -35L4.6 -31L6.4 -28L5 -24L7 -21', '#7a35b8', 0.9); } });
  fill(c, 'M-3.4 -28.4L1.2 -26.4L0.6 -24.4L-2.6 -25.2ZM8 -28.6L3.8 -26.4L4.2 -24.4L7.4 -25.4Z', '#1c0a34');
  eye(c, r, -0.6, -26.2, 1.5, r.charging ? '#ffd83a' : '#ff6af0'); eye(c, r, 6, -26.2, 1.2, r.charging ? '#ffd83a' : '#7be3ff');
  line(c, 'M1 -20.4Q2.6 -19.8 4.2 -20.6', '#5a2a5e', 0.8);
  part(c, 'M-8 -31Q1 -35.6 10 -31L12.4 -41L7 -37L5.6 -47L1.4 -39L-2.6 -47L-4.4 -37L-10 -41Z', GOLD, { sh: 1.5 });
  crystal(c, 1.4, -36, apex ? 20 : 15, 2.8, 0, '#fff', { dark: '#ff8bea' });
  if (apex) { crystal(c, -4.6, -37, 13, 2, -0.35, '#7be3ff'); crystal(c, 7.4, -37, 13, 2, 0.35, '#ffe07a'); }
  c.restore();
}
