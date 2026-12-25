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

/** Crowned titans of stone; an unnamed prism boss falls back to the crystal sovereign. */
export function boss(c, r) {
  const { info } = r;
  if (info.isPrism) crystalSovereign(c, r);
  else colossus(c, r);
}

function colossus(c, r) {
  const { pal, el, info } = r;
  const st = info.style || '';
  const p = st === 'obsidian' ? { ...pal, core: '#ff7a2a', hot: '#ffd98a', cloth: '#3a2450' } : st === 'grave' ? { ...pal, core: '#8affb0', hot: '#e8ffe0', cloth: '#3c3050' } : st === 'deep' ? { ...pal, core: '#4fe0d0', hot: '#e8fff8', cloth: '#2a5a5c' } : pal;
  const rock = { obsidian: '#3d3350', grave: '#7d7a72', moss: '#7d7c5c', magma: '#4e3038', deep: '#5c6a70', fourfold: '#6f6a9a' }[st] || (el === 'water' ? '#4b6f8c' : mix(p.hide, '#4a4152', 0.35));
  const regalia = { obsidian: '#8a78b8', grave: '#d8cdb0', moss: '#9a7a48', magma: '#d8742a' }[st] || GOLD;
  const regaliaDk = dark(regalia, 0.42);
  const facets = st === 'fourfold' ? ['#ff7a3a', '#38bdf8', '#34d399', '#f5a623'] : [p.core, light(p.core, 0.25), p.core, light(p.core, 0.25)];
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
  part(c, circleD(4, -10, 7.4), regalia, { sh: 1.6 });
  part(c, circleD(4, -10, 5.4), INK, { sh: 0, hi: 0 });
  part(c, starD(4, -10, 5.4, 0.5, 4), p.core, { sh: 1.2, hi: 0.8, light: '#fff', ink: 0.5 });
  r.glow.push((k) => glow(k, 4, -10, 20, p.core, 0.55));
  if (el === 'water') {
    for (const s of [-1, 1]) {
      c.save(); c.translate(s * 15, -26); c.scale(s, 1);
      part(c, `M-4 4C-3 -4 3 -11 11 ${-13 - b}C9 -9 11 -7 15 -7C11 -2 11 3 6 7Z`, p.core, { sh: 1.7, dark: p.deep, light: '#fff', inside: (q) => line(q, 'M-1 3C2 -4 5 -8 10 -11', '#e6fbff', 1.2) });
      c.restore();
    }
  } else if (st === 'obsidian') {
    // Glass-black blades fanned across the shoulders
    for (const [x, y, h, w, a] of [[-19, -20, 24, 4.4, -0.8], [-14, -26, 32, 5, -0.42], [22, -20, 24, 4.4, 0.8], [18, -25, 31, 5, 0.44]]) crystal(c, x, y, h, w, a, '#4a3a6a', { light: '#e0c8ff', dark: '#1a1028' });
  } else if (st === 'grave') {
    // Headstones it has carried off on its back
    for (const [x, y, a, k] of [[-17, -23, -0.4, 1], [19, -22, 0.42, 0.95]]) { c.save(); c.translate(x, y); c.rotate(a); c.scale(k, k); part(c, 'M-7 4V-15C-7 -24 7 -24 7 -15V4Z', '#a8a89c', { sh: 2.2, inside: (q) => { line(q, 'M0 -17V-6M-3.6 -13H3.6', '#4a4650', 1.8); } }); c.restore(); }
    for (const [x, y, a] of [[-26, -13, -1], [27, -12, 1]]) { c.save(); c.translate(x, y); c.rotate(a); part(c, 'M-2.6 2L-1.4 -13L1.6 -13L2.6 2Z', p.bone, { sh: 1, dark: dark(p.bone, 0.4) }); c.restore(); }
  } else if (st === 'moss') {
    moss(c, [[-17, -22, 2.4], [-8, -29, 1.7], [17, -24, 2.1], [21, -13, 1.4], [-20, -8, 1.3], [10, -29, 1.3]]);
    for (const [x, y] of [[-20, -26], [-13, -28], [20, -29], [15, -31]]) { line(c, `M${x} ${y + 4}V${y}`, '#4f7a34', 1.2); part(c, circleD(x, y - 1, 2.1), x % 2 ? '#ffd86b' : '#ffb0c8', { sh: 0.7 }); }
  } else if (st === 'magma') {
    for (const [x, y, w, h] of [[-17, -23, 7, 22], [-9, -29, 5, 15], [19, -23, 7, 21], [31, -4, 4, 11]]) r.glow.push((k) => { flame(k, x, y, w, h, b * 3 - 2); glow(k, x, y - 8, 15, '#ff7a1f', 0.4); });
    for (const s of [-1, 1]) { c.save(); c.translate(4 + s * 13, -29); c.scale(s, 1); part(c, 'M-4 5C4 5 13 0 13 -14C9 -8 3 -6 -5 -4Z', p.bone, { sh: 1.6, dark: dark(p.bone, 0.45) }); c.restore(); }
  } else {
    crystal(c, -15, -24, 17, 3.6, -0.55, facets[0]); crystal(c, -10, -28, 20, 3.8, -0.24, facets[1]);
    crystal(c, 17, -23, 16, 3.4, 0.55, facets[2]); crystal(c, 13, -27, 14, 3, 0.26, facets[3]);
    if (st === 'fourfold') [[-15, -36], [-14, -46], [25, -36], [17, -40]].forEach(([x, y], i) => r.glow.push((k) => glow(k, x, y, 13, facets[i], 0.6)));
  }
  // Crowned head
  slab('M-6 -27L-4 -38L4 -42L13 -39L16 -29L13 -21.6L3 -19L-4 -21.6Z', -0.0001, (q) => { fill(q, 'M-6 -32.4L5 -30.6L17 -33L16 -27L8.4 -25.4L6 -19H3L1 -25.4L-4 -27Z', '#130c18'); });
  eye(c, r, 0.8, -29, 2.5, p.core); c.save(); c.translate(20.4, 0); c.scale(-1, 1); eye(c, { glow: [] }, 9, -29, 2.3, p.core); c.restore();
  r.glow.push((k) => glow(k, 11.4, -29, 8, p.core, 0.75));
  part(c, 'M-7 -37Q4.6 -33 17 -37.6L19.4 -47L12.6 -42L9.6 -50.6L4.6 -42.6L-0.6 -50.6L-3.4 -42L-9.6 -46.6Z', regalia, { sh: 1.6, inside: (q) => line(q, 'M-8 -39.4Q4.6 -35.6 17 -40', regaliaDk, 1) });
  if (st === 'moss') moss(c, [[-4, -38, 1.1], [12, -38, 1]]);
  part(c, gemD(4.6, -40.4, 2.2, 3), p.core, { sh: 0.9, hi: 0.6 });
  c.restore();
  // Front fist
  c.save(); c.translate(0, -b * 1.3);
  slab('M19 -20L27 -14L28.6 -3L21 1L15 -9Z', 0.04);
  slab('M20 -3L29 -4L36 3L36 13L28 19L18.6 16L16 6Z', 0, (q) => { fill(q, 'M16 4L30 -5L24 6Z', rgba(light(rock, 0.45), 0.5)); cracks(q, 'M18 4L24 7L27 2L34 4', p, 1.2); line(q, 'M23 18L24 11M28.6 19L29 11.6M33 16L33 10', dark(rock, 0.6), 1.2); });
  c.restore();
  r.glow.push((k) => glow(k, 26, 5, 14, p.core, 0.24));
}

function crystalSovereign(c, r) {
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
  if (apex) {
    crystal(c, -4.6, -37, 13, 2, -0.35, '#7be3ff'); crystal(c, 7.4, -37, 13, 2, 0.35, '#ffe07a');
    // The six elements orbit their master
    SPECTRUM.forEach((k, i) => {
      const a = r.p + (i / 6) * Math.PI * 2;
      const x = Math.cos(a) * 46; const y = -8 + Math.sin(a) * 15;
      part(c, gemD(x, y, 3.4, 5), k, { sh: 1.2, light: '#fff' });
      r.glow.push((z) => glow(z, x, y, 14, k, 0.7));
    });
  }
  c.restore();
}

// ---------------------------------------------------------------------------
// Great beasts: serpent, avian, drake and sovereign. Drawn at boss size; the
// sprite pipeline scales them down (info.size) for guardians and rank-and-file.
// ---------------------------------------------------------------------------
const SPECTRUM = ['#ff7a4a', '#ffd35a', '#6fe89a', '#4ad0ff', '#a58bff', '#ff8bea'];

/**
 * Tapered body along a spline of [x, y, halfWidth] knots, with a plated belly on one
 * side (`belly: 1 | -1`) and scale ticks. Returns samples {x, y, w, nx, ny} for fins.
 */
function tube(c, knots, col, o = {}) {
  const { belly = 1, under = light(col, 0.5), scales = true, sh = 2.2, step = 5, tick = dark(col, 0.45), warm = null } = o;
  const s = [];
  const n = knots.length;
  for (let i = 0; i < n - 1; i++) {
    const a = knots[Math.max(0, i - 1)]; const b = knots[i]; const d = knots[i + 1]; const e = knots[Math.min(n - 1, i + 2)];
    for (let k = i ? 1 : 0; k <= step; k++) {
      const t = k / step;
      const q = [0, 1, 2].map((j) => 0.5 * (2 * b[j] + (d[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * d[j] - e[j]) * t * t + (3 * b[j] - a[j] - 3 * d[j] + e[j]) * t * t * t));
      s.push({ x: q[0], y: q[1], w: Math.max(0.3, q[2]) });
    }
  }
  s.forEach((p, i) => {
    const a = s[Math.max(0, i - 1)]; const b = s[Math.min(s.length - 1, i + 1)];
    const L = Math.hypot(b.x - a.x, b.y - a.y) || 1;
    p.nx = -(b.y - a.y) / L; p.ny = (b.x - a.x) / L;
  });
  const side = (k) => s.map((p) => `${(p.x + p.nx * p.w * k).toFixed(2)} ${(p.y + p.ny * p.w * k).toFixed(2)}`);
  part(c, `M${side(1).join('L')}L${side(-1).reverse().join('L')}Z`, col, {
    sh, hi: 0.8, dark: o.dark,
    inside: (q) => {
      if (scales) {
        let d = '';
        for (let i = 1; i < s.length - 1; i += 2) {
          const p = s[i];
          for (const f of [-0.62, -0.12]) {
            const x = p.x + p.nx * p.w * f * belly; const y = p.y + p.ny * p.w * f * belly;
            d += `M${x + p.nx * p.w * 0.2 - p.ny * 1.1} ${y + p.ny * p.w * 0.2 + p.nx * 1.1}L${x} ${y}L${x - p.nx * p.w * 0.2 - p.ny * 1.1} ${y - p.ny * p.w * 0.2 + p.nx * 1.1}`;
          }
        }
        line(q, d, tick, 0.8);
      }
      if (belly && under) {
        fill(q, `M${side(1.2 * belly).join('L')}L${side(0.3 * belly).reverse().join('L')}Z`, under);
        let d = '';
        for (let i = 1; i < s.length; i += 2) { const p = s[i]; d += `M${p.x + p.nx * p.w * 0.3 * belly} ${p.y + p.ny * p.w * 0.3 * belly}L${p.x + p.nx * p.w * 1.1 * belly} ${p.y + p.ny * p.w * 1.1 * belly}`; }
        line(q, d, dark(under, 0.36), 0.8);
      }
      if (warm) line(q, `M${side(-0.3 * belly).join('L')}`, warm, 1);
    },
  });
  return s;
}
/** Webbed spines standing off one side of a tube. */
function sail(c, s, from, to, h, side, col, deep) {
  const seg = s.slice(from, to);
  const root = seg.map((p) => [p.x + p.nx * p.w * 0.8 * side, p.y + p.ny * p.w * 0.8 * side]);
  let d = `M${root[0].join(' ')}`; let ribs = '';
  seg.forEach((p, i) => {
    const k = Math.sin(((i + 0.6) / seg.length) * Math.PI) * h * (i % 2 ? 0.52 : 1);
    const x = p.x + p.nx * (p.w + k) * side - p.ny * k * 0.35; const y = p.y + p.ny * (p.w + k) * side + p.nx * k * 0.35;
    d += `L${x.toFixed(2)} ${y.toFixed(2)}`;
    if (i % 2 === 0) ribs += `M${root[i].join(' ')}L${x} ${y}`;
  });
  part(c, `${d}L${root.reverse().map((p) => p.join(' ')).join('L')}Z`, col, { sh: 1.4, dark: deep, inside: (q) => line(q, ribs, deep, 1) });
}
/** Draconic head facing right, neck joint at the origin, about 34 units long. */
function wyrmHead(c, r, col, o = {}) {
  const { pal: p } = r;
  const { horn = p.bone, gape = 0.16 + r.w2 * 0.03, frill = null, eyeCol = p.core, crest = true, belly = light(col, 0.5), horns = 2 } = o;
  if (frill) part(c, 'M-2 -5L-15 -17L-13 -8L-22 -7L-15 -1L-21 6L-12 5L-10 12L-1 5Z', frill, { sh: 1.6, dark: o.frillDk || p.deep, inside: (q) => line(q, 'M-2 -3L-14 -15M-3 -1L-21 -6M-3 1L-20 5M-3 3L-10 10', o.frillDk || p.deep, 1) });
  // Lower jaw swings from the hinge
  c.save(); c.translate(0, 2); c.rotate(gape);
  part(c, 'M-5 -1L8 -1L23 0C25 2.6 22 5.4 18 5.6L5 6.4C-1 6.6 -6 4 -5 -1Z', dark(col, 0.12), { sh: 1.4, inside: (q) => { fill(q, 'M-6 3L24 2.6V9H-6Z', belly); fill(q, 'M4 -2H24L20 1.6L6 2Z', '#6a1628'); } });
  fill(c, 'M9 0.6L10.4 -3.4L11.8 0.6ZM14 0.7L15.2 -2.8L16.6 0.8ZM19 0.9L20.6 -4L22 1Z', '#fff8e8');
  c.restore();
  fill(c, 'M2 1L20 1L14 5L4 5Z', '#3a0c1c');
  if (horns) {
    part(c, 'M-1 -8C-8 -10 -14 -16 -24 -16C-19 -11 -14 -4 -4 -2Z', dark(horn, 0.18), { sh: 1.4, inside: (q) => line(q, 'M-7 -14L-9 -5M-12 -16L-13 -8M-17 -17L-17 -11', dark(horn, 0.55), 0.8) });
  }
  part(c, 'M-7 5C-11 -4 -6 -11 2 -11.6C8 -12 12 -9 15 -6.6L23 -6C27 -5 28 -1 26 1.6L22 2.4L12 2L4 4.6C0 6.4 -4 7 -7 5Z', col, {
    sh: 1.9, inside: (q) => { line(q, 'M12 -8C10 -4 12 -2 16 -2.6M-4 -7L-1 -5M-6 -3L-3 -1.6M-5 1L-2 1.8', dark(col, 0.45), 0.9); fill(q, 'M10 0L28 -1V4H8Z', rgba(belly, 0.7)); fill(q, circleD(24, -3.4, 0.9, 0.7), INK); },
  });
  fill(c, 'M10.6 1.4L12 5.2L13.6 1.6ZM16 1.6L17.2 4.6L18.6 1.8ZM21 1.8L22.6 7L24.6 1.6Z', '#fff8e8');
  line(c, 'M10.6 1.4L12 5.2L13.6 1.6M16 1.6L17.2 4.6L18.6 1.8M21 1.8L22.6 7L24.6 1.6', INK, 0.5);
  if (horns > 1) part(c, 'M4 -10C-2 -14 -6 -22 -16 -25C-13 -18 -8 -10 -1 -7Z', horn, { sh: 1.5, dark: dark(horn, 0.45), inside: (q) => line(q, 'M-1 -16L-4 -9M-5 -20L-8 -13M-10 -24L-11 -18', dark(horn, 0.5), 0.8) });
  if (crest) part(c, 'M4 -10L8 -17L10.6 -9.6L14.6 -13L15.4 -6.6Z', o.crestCol || p.core, { sh: 1, dark: o.frillDk || p.deep });
  part(c, 'M2 -7.4L12.6 -5L13 -6.8L6 -10.4Z', dark(col, 0.3), { sh: 0.6, hi: 0.4 });
  eye(c, r, 7.4, -4.4, 2.3, eyeCol);
}

/** Coiled sea-wyrms and krakens. */
export function serpent(c, r) {
  const { pal: p, info } = r;
  if (info.isKraken) { kraken(c, r); return; }
  const w = r.w; const v = r.w2;
  const cosmic = info.isCosmic;
  const col = cosmic ? '#4a3a9c' : info.isMaw ? '#2b4672' : info.isUmbra ? '#8a3440' : info.isScylla ? '#6b4a94' : info.isStill ? '#7fa9bc' : info.isHydra ? '#2f8a7e' : info.isEel ? '#3f7a94' : p.hide;
  const under = cosmic ? '#ffd98a' : info.isMaw ? '#8fb6c8' : info.isHydra ? '#d8e6a0' : p.bone;
  const fin = cosmic ? '#ff8bea' : info.isHydra ? '#ffb04a' : info.isScylla ? '#ff8a9a' : info.isStill ? '#eafcff' : p.core;
  const finDk = cosmic ? '#7a2fb0' : info.isHydra ? '#b04a1c' : info.isScylla ? '#a83a68' : info.isStill ? '#6f9fc8' : p.deep;
  const t = { under, tick: dark(col, 0.45), warm: cosmic ? '#7be3ff' : null };

  // Far half of the coil, and the tail whipping up behind it
  const tail = tube(c, [[-41 - w * 2, -25 - v, 0.6], [-36 - w, -17, 2.2], [-37, -6, 3.8], [-33, 5, 5.4], [-18, 9, 7]], col, { ...t, belly: -1 });
  sail(c, tail, 2, 16, 6, 1, fin, finDk);
  part(c, `M${-41 - w * 2} ${-24 - v}L${-53 - w * 3} ${-31 - v}L${-46 - w * 2} ${-34 - v}L${-45 - w * 2} ${-43 - v}L${-37 - w * 2} ${-35 - v}L${-30 - w * 2} ${-36 - v}L${-37 - w * 2} ${-24 - v}Z`, fin, { sh: 1.6, dark: finDk, inside: (q) => line(q, `M${-40 - w * 2} ${-25 - v}L${-45 - w * 2} ${-41 - v}M${-41 - w * 2} ${-25 - v}L${-52 - w * 3} ${-31 - v}M${-39 - w * 2} ${-25 - v}L${-32 - w * 2} ${-35 - v}`, finDk, 1) });
  tube(c, [[-26, 6, 7], [-8, 1, 7.6], [12, 1, 7.6], [29, 7, 7]], dark(col, 0.2), { ...t, belly: 0, under: null });

  const neck = (pts, k = 1) => {
    const s = tube(c, pts, col, { ...t, belly: 1 });
    if (!info.isEel) sail(c, s, 5, s.length - 3, 9 * k, -1, fin, finDk);
    return s;
  };
  const head = (x, y, k, rot, o = {}) => { c.save(); c.translate(x, y); c.rotate(rot); c.scale(k, k); wyrmHead(c, r, col, { frill: fin, frillDk: finDk, crestCol: fin, belly: under, horn: cosmic ? '#fff0c4' : p.bone, eyeCol: cosmic || info.isHydra ? '#ffe45c' : p.hot, ...o }); c.restore(); };

  if (info.isHydra) {
    // Three throats rising from one coil
    neck([[-8, 10, 7.4], [-20, -4, 7], [-26, -18, 5.6], [-17, -31, 4.8]].map(([x, y, q]) => [x + w * (y < -10 ? 1.4 : 0), y, q]), 0.7);
    head(-15 + w * 1.4, -34, 0.74, -0.3 + w * 0.05);
    neck([[8, 10, 7.4], [14, -3, 6.6], [22, -10, 5.4], [26, -17, 4.8]].map(([x, y, q]) => [x - w * (y < -5 ? 1 : 0), y, q]), 0.6);
    head(26 - w, -17, 0.72, 0.16 - w * 0.05);
    neck([[-2, 12, 8.4], [-6, -6, 8], [0, -22, 6.8], [-2, -38, 6], [6, -47, 5.4]].map(([x, y, q]) => [x + (y < -15 ? v * 0.8 : 0), y, q]), 0.9);
    head(7 + v * 0.8, -48, 0.9, -0.05 + v * 0.04);
  } else if (info.isMaw) {
    // All jaw: an abyssal gulper with a lantern on a stalk
    neck([[-10, 12, 9.4], [-19, -2, 9.8], [-15, -17, 11], [-4, -25, 12]].map(([x, y, q]) => [x + (y < -10 ? w * 0.8 : 0), y, q]));
    c.save(); c.translate(-3 + w * 0.8, -25); c.scale(1.5, 1.5); c.rotate(-0.14);
    wyrmHead(c, r, col, { frill: '#4ee2d0', frillDk: '#17607c', crestCol: '#4ee2d0', belly: under, horns: 1, gape: 0.44 + v * 0.05, eyeCol: '#ffe45c' });
    c.restore();
    lantern(c, r, 6 + w * 0.8, -41, 31 + w * 2, -47 + v * 1.5, '#8ffcf0');
  } else {
    const s = neck([[-8, 13, 9.2], [-17, 1, 9.4], [-10, -12, 8.6], [1, -22, 7.6], [-3, -34, 6.8], [6, -43, 6]].map(([x, y, q]) => [x + (y < -8 ? w * (-y / 34) : 0), y, info.isEel ? q * 0.82 : q]));
    if (cosmic) {
      SPECTRUM.forEach((k, i) => {
        const q = s[4 + i * 3];
        part(c, gemD(q.x - q.nx * q.w * 0.15, q.y - q.ny * q.w * 0.15, 2.5, 3.4), k, { sh: 0.9, light: '#fff', ink: 0.8 });
        r.glow.push((z) => glow(z, q.x, q.y, 8, k, 0.55));
      });
    }
    head(7 + w * 1.2, -45, info.isEel ? 0.86 : 1.06, -0.04 + v * 0.05, { horns: info.isEel ? 0 : 2 });
    if (info.isLantern) lantern(c, r, 12 + w, -55, 37 + w * 2, -57 + v * 1.5, info.isUmbra ? '#ffb04a' : '#8ffcf0');
    if (cosmic) crystal(c, 11 + w * 1.2, -55, 13, 2.6, 0.3, '#7be3ff');
  }

  // Near half of the coil lies across everything
  const front = tube(c, [[-32, 4, 6], [-27, 13, 8], [-6, 16, 8.8], [16, 14.6, 8.2], [30, 6, 6.6]], col, { ...t, belly: 1 });
  sail(c, front, 3, 13, 5, -1, fin, finDk);
  if (cosmic) {
    for (let i = 0; i < 6; i++) {
      const a = r.p + (i / 6) * Math.PI * 2;
      const x = Math.cos(a) * 43; const y = -16 + Math.sin(a) * 12;
      r.glow.push((z) => { glow(z, x, y, 9, SPECTRUM[i], 0.6); fill(z, starD(x, y, 3.4, 0.36, 4), '#fff'); });
    }
  } else if (!info.isEel) {
    // Spray thrown off the coil
    for (const [x, y, k] of [[-30, 19, 1], [31, 18, 0.9], [13, 23, 0.6]]) part(c, `M${x - 7 * k} ${y + 2}C${x - 9 * k} ${y - 5 * k} ${x - 2 * k} ${y - 8 * k - v} ${x} ${y - 9 * k - v}C${x} ${y - 4 * k} ${x + 5 * k} ${y - 5 * k} ${x + 8 * k} ${y + 2}Z`, info.isUmbra ? '#ffb27a' : '#bfeefa', { sh: 1.4, dark: info.isUmbra ? '#d8502a' : '#4fb0d8', light: '#fff' });
  }
  r.glow.push((k) => glow(k, 0, -10, 40, fin, 0.16));
}
function lantern(c, r, x0, y0, x1, y1, col) {
  const d = `M${x0} ${y0}C${x0 + 2} ${y0 - 14} ${x1 - 6} ${y1 - 14} ${x1} ${y1 - 4}`;
  line(c, d, INK, 2.8); line(c, d, dark(col, 0.45), 1.4);
  part(c, circleD(x1, y1, 4, 4.6), col, { sh: 1.4, light: '#fff' });
  r.glow.push((k) => { glow(k, x1, y1, 22, col, 0.8); fill(k, circleD(x1 - 0.8, y1 - 1, 1.8, 2.1), '#fff'); });
}

function kraken(c, r) {
  const { pal: p } = r;
  const w = r.w; const v = r.w2;
  const col = '#7a3a72'; const under = '#f2b8b0';
  const arm = (pts, k = 0) => {
    const s = tube(c, pts, dark(col, k), { belly: 1, under: dark(under, k * 0.8), scales: false, tick: dark(col, 0.5) });
    for (let i = 3; i < s.length - 2; i += 2) { const q = s[i]; if (q.w > 1.3) { const x = q.x + q.nx * q.w * 0.6; const y = q.y + q.ny * q.w * 0.6; fill(c, circleD(x, y, q.w * 0.3), '#fff0e0'); fill(c, circleD(x, y, q.w * 0.14), '#a8486a'); } }
  };
  // Raised hunting arms behind the mantle
  arm([[-47 - w, -34 + v * 2, 0.7], [-39, -44 + v, 2], [-33, -33, 3.2], [-34, -14, 4.6], [-16, 2, 6]], 0.22);
  arm([[41 + w, -47 - v * 2, 0.7], [47, -38, 2.1], [38, -28, 3.4], [33, -11, 4.8], [14, 2, 6]].reverse(), 0.22);
  // Mantle with swept side fins and a barnacled crest
  part(c, `M-14 -34L-31 ${-45 - v}L-27 -31L-17 -22ZM17 -34L33 ${-45 + v}L29 -31L19 -22Z`, p.core, { sh: 1.6, dark: p.deep, inside: (q) => line(q, 'M-15 -30L-29 -42M-16 -26L-27 -32M18 -30L31 -42M19 -26L29 -32', p.deep, 1) });
  part(c, 'M-17 4C-25 -8 -23 -30 -13 -45C-7 -54 -1 -58 3 -61C8 -57 15 -52 20 -42C28 -26 27 -8 20 4C10 11 -7 11 -17 4Z', col, {
    sh: 3.4, hi: 1.1,
    inside: (q) => {
      line(q, 'M3 -60C1 -48 2 -40 2 -32M-9 -48C-10 -40 -9 -34 -6 -29M15 -46C16 -40 15 -34 11 -29', dark(col, 0.5), 1.2);
      for (const [x, y, s] of [[-13, -30, 2.4], [-16, -20, 1.7], [-8, -40, 1.8], [21, -24, 2.2], [17, -36, 1.6], [6, -46, 1.5], [22, -14, 1.5]]) fill(q, circleD(x, y, s), rgba(under, 0.6));
    },
  });
  for (const [x, y, s, a] of [[-6, -50, 0.9, -0.5], [3, -57, 1.15, 0], [12, -51, 0.9, 0.5]]) { c.save(); c.translate(x, y); c.rotate(a); c.scale(s, s); part(c, 'M-4 3L-2 -9L0 -4L2.4 -11L4.4 3Z', p.bone, { sh: 1.2, dark: dark(p.bone, 0.4) }); c.restore(); }
  // Furious eyes and a gaping beak
  for (const [x, s] of [[-7, 1], [13, -1]]) {
    part(c, circleD(x, -16, 6.4, 5.8), '#ffe27a', { sh: 1.4, dark: '#e08a2a', hi: 0.5 });
    fill(c, `M${x + 1.2 * s - 1.4} -16L${x + 1.2 * s} -21L${x + 1.2 * s + 1.4} -16L${x + 1.2 * s} -11Z`, INK);
    part(c, `M${x - 8 * s} -23.6L${x + 7.6 * s} -16.6L${x + 6.4 * s} -21.6L${x - 3 * s} -27Z`, dark(col, 0.24), { sh: 1 });
  }
  r.glow.push((k) => { glow(k, -7, -16, 15, '#ffd040', 0.5); glow(k, 13, -16, 15, '#ffd040', 0.5); });
  part(c, 'M-7 -5Q3 -11 13 -5L10 5Q3 10 -4 5Z', '#3a0c24', { sh: 0, hi: 0 });
  part(c, 'M-5 -5.6Q3 -10 11 -5.6L6 0L3 4.6L0 0Z', '#f0b84a', { sh: 1.6, dark: '#9a5a1c' });
  part(c, 'M-3 5Q3 1.4 9 5L6 8.4H0Z', '#d89a34', { sh: 1, dark: '#8a4a18' });
  // Arms sprawling across the ground
  arm([[-49, 10 + v * 1.4, 0.7], [-45, 18, 2.4], [-34, 17, 4], [-24, 7, 5.4], [-13, 1, 6.2]]);
  arm([[50, 8 - v * 1.4, 0.7], [47, 17, 2.4], [36, 18, 4], [27, 8, 5.4], [17, 1, 6.2]].reverse());
  arm([[-29 + w, 25, 0.7], [-22, 20, 2.6], [-16, 21, 4.2], [-9, 13, 5.6], [-5, 4, 6]]);
  arm([[27 - w, 26, 0.7], [23, 20, 2.6], [15, 22, 4.2], [9, 13, 5.6], [8, 4, 6]].reverse());
}

/** One heraldic wing in local space: shoulder at the origin, reaching +x and up. */
function plumeWing(c, o) {
  const { col, tip, edge, len = 1, far = false, shard = null, fire = false, beat = 0 } = o;
  const quill = (x, y, a, L, k, i) => {
    c.save(); c.translate(x, y); c.rotate(a);
    if (shard) {
      part(c, `M0 -2.6L${L * 0.55} -4.4L${L} 0L${L * 0.6} 3L0 2.4Z`, shard[i % shard.length], { sh: 1.8, dark: '#4a4f9c', light: '#fff', hi: 0.8, inside: (q) => { fill(q, `M0 0L${L} 0L${L * 0.55} -5L0 -3Z`, 'rgba(255,255,255,.34)'); } });
    } else {
      part(c, fire
        ? `M0 -2.6C${L * 0.3} -6 ${L * 0.6} -5.6 ${L * 0.78} -2.4L${L * 0.86} -5L${L} 1L${L * 0.8} 1.6L${L * 0.7} 4.2C${L * 0.4} 4.2 ${L * 0.2} 4 0 2.6Z`
        : `M0 -2.6C${L * 0.3} -5.4 ${L * 0.72} -5.2 ${L} -0.6C${L * 0.82} 2.6 ${L * 0.4} 4.4 0 2.6Z`, dark(col, k), {
        sh: 1.5, inside: (q) => { fill(q, `M${L * 0.62} -8L${L * 0.7} 0L${L * 0.6} 8H${L + 6}V-8Z`, dark(tip, k)); line(q, `M0 0L${L * 0.94} -0.4`, dark(edge, k), 0.9); },
      });
    }
    c.restore();
  };
  const k = far ? 0.2 : 0;
  c.save(); c.rotate(beat);
  // Primaries fan off the wrist, secondaries hang from the arm
  const A = [1.2, 0.92, 0.64, 0.36, 0.08, -0.2, -0.48, -0.78];
  A.forEach((a, i) => { const t = i < 3 ? 0.35 + i * 0.3 : 1; quill(20 * t, -17 * t, a - beat * i * 0.16, (i < 3 ? 18 + i * 3 : 24 + (i - 3) * 1.1) * len, k, i); });
  // Coverts
  [1.15, 0.8, 0.45, 0.1, -0.3].forEach((a, i) => { const t = Math.min(1, 0.2 + i * 0.24); quill(20 * t, -17 * t, a, 12.5 * len, k - 0.0001, i + 2); });
  part(c, 'M-3 4C2 -6 10 -16 19 -21.6C22 -22.6 24 -20 22.4 -17.4C16 -10 9 -1 4 6Z', shard ? '#dfe6ff' : dark(light(col, 0.12), k), { sh: 1.6, inside: (q) => line(q, 'M1 1C7 -8 13 -14 21 -19.6', edge, 1.4) });
  c.restore();
}
function hideWing(c, col, web, bone, far, beat) {
  c.save(); c.rotate(beat);
  part(c, 'M0 0C6 -14 14 -26 24 -31C32 -30 40 -24 46 -14C40 -15 36 -13 34 -8C30 -10 26 -8 24 -2C20 -5 15 -4 13 2C9 0 5 2 3 5Z', far ? dark(web, 0.22) : web, { sh: 2.2, inside: (q) => line(q, 'M23 -30L34 -8M23 -30L24 -2M23 -30L13 2', dark(web, 0.45), 1.4) });
  part(c, 'M-3 3C3 -12 12 -25 23 -33L25 -39L27 -32C36 -30 42 -24 47 -13C40 -22 33 -27 25 -28C16 -20 9 -8 4 5Z', far ? dark(col, 0.22) : col, { sh: 1.4 });
  part(c, 'M22.6 -32L24.6 -40L27.4 -32Z', bone, { sh: 0.7 });
  c.restore();
}

const AVIAN_LOOK = {
  roc: { col: '#8a6a4c', tip: '#4a3344', edge: '#ffd98a', head: '#f6ead0', crest: '#4ff0b0' },
  hawk: { col: '#5b86a8', tip: '#e9f4ff', edge: '#c9ecff', head: '#eef6ff', crest: '#38a0d8' },
  talon: { col: '#3f8f76', tip: '#173f44', edge: '#ffe08a', head: '#e8f3d8', crest: '#ffb03a' },
  frost: { col: '#3f66b4', tip: '#ffffff', edge: '#e6fbff', head: '#ffffff', crest: '#45c8ff' },
  storm: { col: '#4a4f86', tip: '#23264e', edge: '#ffe45c', head: '#c9d0ee', crest: '#ffe45c' },
  regent: { col: '#2f9c86', tip: '#f0c860', edge: '#ffe9a3', head: '#f4fbe8', crest: '#f0b941' },
  phoenix: { col: '#e8501e', tip: '#ffc23a', edge: '#fff0a0', head: '#ff8a2a', crest: '#ffe27a', fire: true },
  mirror: { col: '#9fb0dc', tip: '#ffffff', edge: '#ffffff', head: '#eef2ff', crest: '#7be3ff', shard: ['#cfe6ff', '#a9c4f4', '#e8dcff', '#b8f0ee'] },
  owl: { col: '#8a84b8', tip: '#e8e4ff', edge: '#fff0c4', head: '#f3f0ff', crest: '#8fb8ff' },
  gryphon: { col: '#6f7fae', tip: '#ffe9a3', edge: '#ffe9a3', head: '#f7efdc', crest: '#ffd23a', fur: '#c98f4a' },
  raven: { col: '#3c4a5e', tip: '#1e2636', edge: '#7fd4c0', head: '#4a5a70', crest: '#4ff0b0' },
};

/** Winged hunters: rocs, storm-birds, phoenix, gryphon, wyvern and seraph. */
export function avian(c, r) {
  const { pal: p, info } = r;
  if (info.style === 'seraph') { seraph(c, r); return; }
  if (info.style === 'wyvern') { wyvern(c, r); return; }
  const st = info.style || 'roc';
  const L = AVIAN_LOOK[st] || AVIAN_LOOK.roc;
  const beat = -r.w * 0.09;
  const royal = info.isBoss && (st === 'regent' || st === 'storm');
  const beak = '#f0b03a';
  c.save(); c.translate(0, r.w2 * 2.4 - (info.isBoss ? 8 : 6));
  const wing = (s, far) => { c.save(); c.translate(s * (far ? 7 : 6), -13); c.scale(s, 1); plumeWing(c, { ...L, far, beat }); c.restore(); };
  if (L.fire) r.glow.push((k) => { glow(k, 0, -16, 52, '#ff7a1f', 0.4); });
  // Tail train
  const plume = (d, k, eyeAt) => { part(c, d, k, { sh: 1.6, inside: (q) => line(q, d.split('C')[0] + 'C' + d.split('C')[1], L.edge, 0.7) }); if (eyeAt) part(c, gemD(eyeAt[0], eyeAt[1], 2.4, 3.6), L.edge, { sh: 0.9 }); };
  const f = r.w * 2;
  if (L.fire) {
    plume(`M-4 4C-14 10 ${-30 + f} 8 ${-42 + f} 21C${-30 + f} 20 -14 22 0 9Z`, '#c8321a', [-35 + f, 17]);
    plume(`M-2 5C-8 14 ${-18 + f} 18 ${-24 + f} 30C${-13 + f} 26 -2 20 4 8Z`, '#f0641e', [-20 + f, 25]);
    plume(`M2 5C2 14 ${-1 + f} 22 ${2 + f} 32C${8 + f} 24 10 16 8 6Z`, '#ff9a2e', [3 + f, 26]);
    r.glow.push((k) => { flame(k, -40 + f, 21, 5, 13, -4); flame(k, 2 + f, 33, 4, 9, f); });
  } else if (st === 'regent') {
    // Court train: long ribbon plumes ending in jade eyes
    plume(`M-4 4C-16 8 ${-34 + f} 2 ${-46 + f} 8C${-36 + f} 14 -16 16 0 9Z`, '#247a6c', [-39 + f, 8]);
    plume(`M-3 5C-12 14 ${-28 + f} 14 ${-39 + f} 24C${-24 + f} 25 -8 20 3 8Z`, '#2f9c86', [-32 + f, 21]);
    plume(`M0 5C-4 16 ${-14 + f} 22 ${-20 + f} 32C${-8 + f} 28 4 18 7 7Z`, '#43b89a', [-15 + f, 27]);
  } else if (st !== 'gryphon') {
    for (const [x, y, k] of [[-27, 17, 0.2], [-19, 23, 0.1], [-9, 25, 0]]) part(c, `M-6 3C${x * 0.6} ${y * 0.5} ${x} ${y - 4} ${x + f * 0.4 - 2} ${y}C${x + 6} ${y + 1} ${x * 0.3} ${y * 0.7} 2 8Z`, dark(L.col, k), { sh: 1.3, inside: (q) => { fill(q, `M${x - 6} ${y - 6}H${x + 8}V${y + 4}H${x - 6}Z`, L.tip); line(q, `M-3 6L${x} ${y - 1}`, L.edge, 0.9); } });
  }
  wing(1, true);
  if (st === 'gryphon') {
    // Lion hindquarters gathered beneath the bird
    const fur = L.fur;
    line(c, `M-20 5C-32 4 ${-34 - f} -6 ${-31 - f} -14`, INK, 4.4); line(c, `M-20 5C-32 4 ${-34 - f} -6 ${-31 - f} -14`, fur, 2.6);
    part(c, `M${-31 - f} -11C${-38 - f} -14 ${-36 - f} -22 ${-29 - f} -26C${-28 - f} -20 ${-24 - f} -16 ${-31 - f} -11Z`, L.crest, { sh: 1.2 });
    part(c, limbD(-13, 8, -7, 19, 4.4, 2.6), dark(fur, 0.28), { sh: 1.2 });
    part(c, 'M-25 6C-26 -5 -14 -11 0 -8L10 0C8 9 -2 11 -10 10C-13 13 -16 14 -17 18L-10 20.6H-22L-23 15C-20 12 -24 11 -25 6Z', fur, { sh: 2.2, inside: (q) => line(q, 'M-14 9C-18 6 -18 1 -15 -2', dark(fur, 0.45), 1) });
  }
  // Talons
  const leg = (x, y, k) => {
    part(c, limbD(x, y, x + 1.6, y + 6, 3.4, 2), dark(L.col, k), { sh: 1 });
    const d = `M${x + 1.6} ${y + 6}L${x + 2} ${y + 10}M${x + 2} ${y + 10}L${x - 3.4} ${y + 13.6}M${x + 2} ${y + 10}L${x + 2} ${y + 15}M${x + 2} ${y + 10}L${x + 7.4} ${y + 13}`;
    line(c, d, INK, 3.8); line(c, d, dark(beak, k), 2.2);
    fill(c, `M${x - 4.8} ${y + 11.8}L${x - 6} ${y + 17}L${x - 1.8} ${y + 14.4}ZM${x + 0.4} ${y + 14}L${x + 1.6} ${y + 19}L${x + 3.6} ${y + 14}ZM${x + 5.8} ${y + 13.6}L${x + 10} ${y + 16}L${x + 8.6} ${y + 11.4}Z`, INK);
  };
  leg(8, 4, 0.22); leg(-1, 5.6, 0);
  // Deep-keeled body
  part(c, 'M-9 6C-13 -4 -9 -17 1 -21C10 -21 15 -13 14 -4C13 4 7 10 -1 11C-5 11 -8 9 -9 6Z', L.col, {
    sh: 2.6, inside: (q) => { fill(q, 'M2 13C-2 2 3 -12 13 -19L18 -8L12 12Z', L.fire ? '#ffc23a' : L.head); line(q, 'M4 -9Q7 -6 10.6 -9M3 -4Q7 0 12 -4M3 1.6Q6.6 5 10.6 1.4M-6 -8Q-3 -5 0 -9M-8 -2Q-4 1 -1 -3', dark(L.fire ? '#e0641e' : L.col, 0.2), 1); },
  });
  if (royal) { part(c, 'M-6 -13Q4 -6 14 -12L13 -6Q4 0 -7 -7Z', GOLD, { sh: 1.2, inside: (q) => line(q, 'M-7 -9Q4 -2 14 -8', GOLD_DK, 0.9) }); part(c, gemD(5, -6.4, 3, 4), p.core, { sh: 1, light: '#fff' }); r.glow.push((k) => glow(k, 5, -6.4, 12, p.core, 0.6)); }
  wing(-1, false);
  // Head
  c.save(); c.translate(6, -20 + r.w * 0.5);
  if (st === 'owl') {
    part(c, 'M-10 3C-13 -8 -12 -16 -13 -25L-5 -19H9L16 -25C15 -16 16 -8 13 3C6 9 -4 9 -10 3Z', L.col, { sh: 2.2, inside: (q) => fill(q, 'M-15 -27L-8 -18L-10 -12ZM18 -27L11 -18L13 -12Z', L.tip) });
    part(c, `${circleD(-3.4, -7, 7.2)}`, L.head, { sh: 1.4 }); part(c, circleD(8, -7, 6.6), L.head, { sh: 1.4 });
    for (const x of [-3, 8]) { fill(c, circleD(x, -7, 4), INK); fill(c, circleD(x, -7, 3.2), '#8fd8ff'); fill(c, circleD(x + 0.4, -7, 1.5), INK); fill(c, circleD(x - 1, -8.4, 0.9), '#fff'); r.glow.push((k) => glow(k, x, -7, 12, '#8fd8ff', 0.6)); }
    part(c, 'M1 -4L5 -4L3 3Z', beak, { sh: 0.8 });
    part(c, gemD(2.6, -18, 2.4, 3.6), GOLD, { sh: 0.8 });
  } else {
    const crest = st === 'storm' ? 'M4 -14L-6 -32L-4 -20L-20 -28L-9 -15L-24 -14L-9 -8L-15 0L0 -4Z' : 'M4 -13L-7 -24L-5 -16L-18 -20L-9 -11L-20 -8L-9 -5L-14 2L0 -3Z';
    if (L.fire) r.glow.push((k) => { flame(k, -5, -9, 8, 25, -7 - r.w * 2); flame(k, 2, -13, 4.4, 15, -3 - r.w); });
    else part(c, crest, L.crest, { sh: 1.4, inside: (q) => line(q, 'M2 -9L-8 -20M0 -8L-14 -16M-1 -6L-16 -9', dark(L.crest, 0.35), 0.8) });
    part(c, 'M-7 4C-9 -6 -4 -15 5 -15C12 -15 15 -10 14 -4C12 3 6 7 0 8Z', L.head, { sh: 1.8, inside: (q) => line(q, 'M-5 2L-2 -1M-3 6L1 1.6M3 7L5 2.6', dark(L.head, 0.35), 0.9) });
    part(c, 'M10 -11C18 -12 24 -7 22.4 2C20 -2 16 -3 10.6 -2.4C9 -5 9 -8 10 -11Z', beak, { sh: 1.4, dark: '#a85a1c', inside: (q) => line(q, 'M10 -6.4C14 -7 17 -6 20 -4', '#8a4a1c', 0.9) });
    part(c, 'M9.6 -2.8C13 -3.4 16 -2.6 18 -0.6C15 1.4 12 1.6 9 0.8Z', dark(beak, 0.2), { sh: 0.7 });
    part(c, 'M0 -8.6L9.6 -6.6L9 -9.6L3 -12Z', dark(L.fire ? L.col : L.head, 0.42), { sh: 0.5, hi: 0 });
    eye(c, r, 6, -6.4, 2.2, st === 'storm' || st === 'phoenix' ? '#fff27a' : st === 'mirror' ? '#7be3ff' : '#ffb82a');
    if (royal) {
      part(c, 'M-4 -12Q4 -17 12 -13L14.6 -24L9 -18.6L5.6 -28L1.6 -19L-5 -24.6Z', GOLD, { sh: 1.4, inside: (q) => line(q, 'M-4 -14Q4 -18.6 13 -15', GOLD_DK, 0.9) });
      part(c, gemD(5, -18, 1.8, 2.6), p.core, { sh: 0.7 });
    }
  }
  c.restore();
  if (st === 'storm' && royal) {
    // She rides her own thunderhead
    const cloud = [[-27, 25, 9], [-15, 21, 11], [0, 23, 12], [15, 21, 11], [27, 25, 8.4]].map(([x, y, q], i) => circleD(x + f * (i % 2 ? 0.5 : -0.5), y, q, q * 0.72)).join('');
    part(c, cloud, INK, { sh: 0, hi: 0, ink: 2 }); fill(c, cloud, '#5a5f8c');
    fill(c, [[-29, 22, 7], [-17, 17.6, 8.4], [-2, 19.6, 9], [13, 17.6, 8.4], [25, 22, 6]].map(([x, y, q]) => circleD(x, y, q, q * 0.6)).join(''), '#8f97c4');
  }
  if (st === 'storm') {
    r.glow.push((k) => { for (const d of ['M-32 -44L-26 -36L-31 -33L-23 -24', 'M34 -46L29 -37L34 -34L27 -25', 'M-20 24L-14 28L-18 31L-11 36']) { line(k, d, '#ffe45c', 2.4); line(k, d, '#ffffff', 1); } glow(k, -28, -34, 16, '#ffe45c', 0.5); glow(k, 31, -35, 16, '#ffe45c', 0.5); });
  } else if (st === 'mirror') {
    // Paired rapiers held in the talons
    for (const [x, y, a] of [[4, 20, 1.9], [13, 17, 1.35]]) { c.save(); c.translate(x, y); c.rotate(a); part(c, 'M-1.2 2L-1 -25L0 -29L1 -25L1.2 2Z', '#eef4ff', { sh: 0.8, dark: '#6d7ab8' }); part(c, 'M-4.4 1Q0 -2 4.4 1L2 3.4H-2Z', GOLD, { sh: 0.8 }); c.restore(); }
  } else if (st === 'talon' || st === 'gryphon') {
    r.glow.push((k) => { for (const [x, y, q] of [[-36, 6, 1], [34, 8, 0.8]]) line(k, `M${x - 9 * q} ${y}C${x - 2} ${y - 7 * q} ${x + 8 * q} ${y - 5 * q} ${x + 6 * q} ${y + 1}C${x + 5 * q} ${y + 4 * q} ${x} ${y + 3 * q} ${x + 1} ${y}`, 'rgba(214,255,236,.7)', 1.3); });
  }
  c.restore();
}

function wyvern(c, r) {
  const { pal: p } = r;
  const col = '#3f7f96'; const web = '#8fe0c4'; const beat = -r.w * 0.1; const f = r.w * 2;
  c.save(); c.translate(0, r.w2 * 2 - 3);
  c.save(); c.translate(8, -12); hideWing(c, col, web, p.bone, true, beat); c.restore();
  const s = tube(c, [[-45 + f, 8 - f, 0.7], [-38, 19, 2], [-26, 21, 3.4], [-14, 13, 5.4], [-4, 4, 8]], col, { belly: -1, under: p.bone });
  part(c, `M${-44 + f} ${9 - f}L${-54 + f} ${8 - f}L${-49 + f} ${-3 - f}L${-42 + f} ${3 - f}Z`, p.core, { sh: 1.2, dark: p.deep });
  sail(c, s, 5, 19, 5, 1, p.core, p.deep);
  for (const [x, y, k] of [[9, 4, 0.22], [-1, 7, 0]]) { part(c, limbD(x, y, x + 4, y + 7, 4.4, 2.4), dark(col, k), { sh: 1.2 }); part(c, limbD(x + 4, y + 7, x + 1, y + 13, 2.3, 1.8), dark(col, k), { sh: 0.9 }); fill(c, `M${x - 3} ${y + 12}L${x - 4.6} ${y + 18}L${x} ${y + 15}L${x + 1.6} ${y + 19.4}L${x + 3} ${y + 15}L${x + 7} ${y + 17.4}L${x + 4.4} ${y + 12}Z`, INK); }
  const n = tube(c, [[-6, 6, 9], [2, -6, 10.4], [5, -20, 7.6], [2, -32, 5.8], [9, -40, 5.2]].map(([x, y, q]) => [x + (y < -15 ? r.w : 0), y, q]), col, { belly: 1, under: p.bone });
  sail(c, n, 4, 19, 7, -1, p.core, p.deep);
  c.save(); c.translate(-5, -10); c.scale(-1, 1); hideWing(c, col, web, p.bone, false, beat); c.restore();
  c.save(); c.translate(9 + r.w, -41); c.scale(0.92, 0.92); wyrmHead(c, r, col, { frill: web, frillDk: p.deep, crestCol: p.core, belly: p.bone, eyeCol: '#ffe45c' }); c.restore();
  c.restore();
}

function seraph(c, r) {
  const { pal: p } = r;
  const f = r.w * 0.07;
  c.save(); c.translate(0, r.w2 * 2 - 3);
  r.glow.push((k) => { glow(k, 1, -30, 40, '#fff2b8', 0.42); });
  // Rayed halo
  c.save(); c.translate(1, -37); c.rotate(r.w * 0.05);
  for (let i = 0; i < 12; i++) { c.save(); c.rotate((i / 12) * Math.PI * 2); part(c, `M-1.7 -14L0 ${i % 2 ? -19 : -24}L1.7 -14Z`, GOLD, { sh: 0.6, ink: 0.7 }); c.restore(); }
  c.lineWidth = 4; c.strokeStyle = INK; c.beginPath(); c.arc(0, 0, 14, 0, 7); c.stroke(); c.lineWidth = 2.4; c.strokeStyle = '#ffe9a3'; c.stroke();
  c.restore();
  // Three pairs of wings: raised, spread, and folded low
  const look = { col: '#e6eff0', tip: '#8fe6c8', edge: '#e0a83a' };
  for (const s of [1, -1]) {
    for (const [y, a, k] of [[-20, -0.34, 0.92], [-8, 1.36, 0.72], [-14, 0.5, 0.96]]) { c.save(); c.translate(s * 5, y); c.scale(s * k, k); plumeWing(c, { ...look, far: s > 0, beat: a - f * (a < 0.4 ? 1.4 : 0.8) }); c.restore(); }
  }
  // Robe trailing into wind
  const b = r.w * 1.6;
  part(c, `M-7 -12C-10 0 -13 10 ${-17 - b} 20L${-9 - b} 18L${-6 - b} 27L0 19L${5 - b * 0.4} 28L9 18L${15 - b} 21C11 10 11 -2 9 -12Z`, '#f7f3e6', { sh: 2.6, dark: '#9fb4c4', inside: (q) => { fill(q, 'M-2 -12L-4 30H7L5 -12Z', '#2f9c86'); line(q, 'M-2.4 -12L-4.6 28M5 -12L7.4 28', GOLD, 1.6); for (const y of [0, 8, 16]) fill(q, gemD(1.4, y, 1.7, 2.6), GOLD); line(q, 'M-7 -4C-9 6 -11 12 -13 18M9 -2C10 8 12 12 12 17', '#8ba2b4', 1); } });
  part(c, 'M-9 -21C-10 -14 -7 -10 -6.6 -6Q1.6 -3 9.4 -6C10 -10 12.6 -14 11.6 -21Q1.4 -26 -9 -21Z', GOLD, { sh: 2, inside: (q) => line(q, 'M1.4 -24V-4M-8 -13Q1.4 -7 11 -13', GOLD_DK, 1) });
  part(c, gemD(1.4, -14.6, 3.2, 4.4), p.core, { sh: 1.1, light: '#fff' });
  r.glow.push((k) => glow(k, 1.4, -14.6, 14, p.core, 0.7));
  // Arms, and a lance of gathered light
  part(c, limbD(-9, -18, -15, -9, 3, 2.4), '#f7f3e6', { sh: 1.1, dark: '#9fb4c4' }); part(c, limbD(-15, -9, -20, -14, 2.4, 2), GOLD, { sh: 0.9 });
  r.glow.push((k) => { glow(k, -21, -19, 15, p.core, 0.7); fill(k, starD(-21, -19, 7, 0.28, 4, r.w * 0.3), '#fff'); });
  c.save(); c.translate(19, -8); c.rotate(0.2);
  part(c, limbD(0, 30, 0, -26, 1.3, 1.3), GOLD, { sh: 0.6 });
  part(c, 'M-8 -24L0 -29L8 -24L3.4 -22.4L3 -18H-3L-3.4 -22.4Z', GOLD, { sh: 1.1 });
  part(c, 'M-3.8 -26L-3 -40L0 -52L3 -40L3.8 -26L0 -22Z', '#dffcf0', { sh: 1.6, dark: p.core, light: '#fff' });
  c.restore();
  r.glow.push((k) => glow(k, 27, -47, 18, p.core, 0.6));
  part(c, limbD(10, -18, 16, -11, 3, 2.4), '#f7f3e6', { sh: 1.1, dark: '#9fb4c4' }); part(c, limbD(16, -11, 19, -8, 2.3, 2.2), GOLD, { sh: 0.8 });
  for (const [x, s] of [[-9, 1], [11.6, -1]]) { c.save(); c.translate(x, -20); c.scale(s, 1); part(c, 'M-7 3L-11 -5L-4 -3L-3 -9L2 -4C6 -2 6 1 5 3.6Q-1 6.4 -7 3Z', GOLD, { sh: 1.4 }); c.restore(); }
  // Serene, faceless mask under a winged circlet
  part(c, 'M-7 -28C-10 -38 -5 -46 2 -46.4C9 -46 13 -38 10 -28L5 -24H-2Z', '#ffe9b0', { sh: 1.6, dark: '#c08a3a', inside: (q) => line(q, 'M-6 -30C-8 -36 -5 -42 -1 -45M9 -30C11 -36 9 -41 6 -44', '#a8702a', 1) });
  part(c, 'M-4.4 -31C-5.4 -37 -2 -41.6 2.4 -41.6C7 -41.4 9 -37 8 -31.4C7 -28 4.6 -25.6 2.6 -25C0 -25.6 -3.4 -27.8 -4.4 -31Z', '#fffdf4', { sh: 1.4, dark: '#b8c4d4' });
  fill(c, 'M-3.4 -35.4L1 -33.8L0.4 -32L-2.8 -32.8ZM7.6 -35.4L3.6 -33.8L4 -32L7 -33Z', '#1b3a44');
  eye(c, r, -1, -33.8, 1.4, p.core); eye(c, r, 5.8, -33.8, 1.2, p.core);
  part(c, 'M-6 -38Q2 -43 10 -38L9 -41.6Q2 -46 -5 -41.6Z', GOLD, { sh: 0.8 });
  for (const s of [-1, 1]) { c.save(); c.translate(2 + s * 7, -40); c.scale(s, 1); part(c, 'M0 0C2 -8 8 -13 14 -14C12 -10 13 -8 10 -6C10 -3 6 0 1 2Z', '#fffdf4', { sh: 1.1, dark: '#8fe6c8' }); c.restore(); }
  c.restore();
}

const REGALIA = {
  warlord: { cape: '#8e2018', mail: '#4c3a44', trim: '#f0a03a', cloth: '#5a1c1c', arm: 'axe', head: 'warhelm' },
  monarch: { cape: '#4b2a5c', mail: '#7d7466', trim: '#d8a83c', cloth: '#33233f', arm: 'scythe', head: 'skull', halo: 'spikes' },
  arbiter: { cape: '#e8e6f4', mail: '#5a679c', trim: '#f0b941', cloth: '#343c72', arm: 'greatsword', head: 'greathelm', halo: 'scales' },
  paragon: { cape: '#c8321a', mail: '#e8b23c', trim: '#fff0b0', cloth: '#7a1c1c', arm: 'halberd', head: 'sunhelm', halo: 'sun' },
  queen: { cape: '#17305e', mail: '#26527e', trim: '#8ffcf0', cloth: '#101d44', arm: 'trident', head: 'queen', halo: 'fins', gown: true },
  siren: { cape: '#2f9cb0', mail: '#e8c890', trim: '#ffd98a', cloth: '#2a7f9c', arm: 'trident', head: 'siren', tail: true },
  matron: { cape: '#7ab6c4', mail: '#f0dcd4', trim: '#ffd98a', cloth: '#3a7f9c', arm: 'pearl', head: 'siren', halo: 'shell', gown: true },
  mirror: { cape: '#3a2a80', mail: '#b8c8f4', trim: '#ffffff', cloth: '#241a5c', arm: 'shardblade', head: 'mirror', halo: 'mirrors', gown: true },
  star: { cape: '#1a1f48', mail: '#7a86c4', trim: '#ffe9a3', cloth: '#0f1230', arm: 'orb', head: 'void', halo: 'star', gown: true },
};

/** Crowned rulers. Prism sovereigns keep their crystal-winged body; the rest wear REGALIA. */
export function sovereign(c, r) {
  if (r.info.style === 'crystal') { crystalSovereign(c, r); return; }
  const { pal: p, info } = r;
  const S = REGALIA[info.style] || REGALIA.arbiter;
  const b = r.w * 1.8; const v = r.w2;
  const trimDk = dark(S.trim, 0.42);
  c.save(); c.translate(0, v * 0.6);
  regalHalo(c, r, S);
  // Mantle billowing behind
  part(c, `M-10 -24C-19 -14 -23 0 ${-33 - b * 1.6} 16L${-24 - b * 1.4} 14.6L${-22 - b} 22L${-12 - b * 0.6} 17L-5 21.4L8 18L${15 + b * 0.3} 21L${19 + b * 0.4} 14C17 0 16 -12 12 -24Z`, S.cape, {
    sh: 3, inside: (q) => { line(q, `M-11 -18C-17 -4 -20 6 ${-26 - b} 15M-7 -14C-11 0 -12 8 ${-15 - b * 0.6} 18M12 -14C14 0 15 8 15 18`, dark(S.cape, 0.5), 1.2); line(q, `M${-34 - b * 1.6} 13L${-24 - b * 1.4} 11.6L${-22 - b} 19L${-12 - b * 0.6} 14L-5 18.4L8 15L${15 + b * 0.3} 18L20 11`, S.trim, 1.5); },
  });
  // Lower body
  if (S.tail) {
    const s = tube(c, [[-34 - b, 6 - v * 2, 1.6], [-29, 17, 3.6], [-14, 18, 6], [4, 15, 8], [6, 4, 8.4], [1, -6, 7.4]], '#2f9cb0', { belly: 1, under: '#bff0e4' });
    sail(c, s, 4, 14, 5, -1, '#ff9a8a', '#c04a6a');
    part(c, `M${-34 - b} ${8 - v * 2}C${-46 - b} ${8 - v * 2} ${-49 - b} ${-3 - v * 2} ${-46 - b} ${-12 - v * 2}C${-41 - b} ${-9 - v * 2} ${-37 - b} ${-6 - v * 2} ${-35 - b} ${-1 - v * 2}C${-33 - b} ${-8 - v * 2} ${-28 - b} ${-12 - v * 2} ${-22 - b} ${-13 - v * 2}C${-22 - b} ${-3 - v * 2} ${-26 - b} ${6 - v * 2} ${-34 - b} ${8 - v * 2}Z`, '#ff9a8a', { sh: 1.6, dark: '#c04a6a', inside: (q) => line(q, `M${-34 - b} ${7 - v * 2}L${-45 - b} ${-9 - v * 2}M${-34 - b} ${7 - v * 2}L${-40 - b} ${-5 - v * 2}M${-34 - b} ${7 - v * 2}L${-24 - b} ${-10 - v * 2}`, '#c04a6a', 0.9) });
  } else if (S.gown) {
    part(c, `M-8 -8C-12 4 -15 12 -19 20.6Q-13 23 -9 20.4Q-3 23.6 2 20.8Q8 23.6 13 20.4Q17 22.6 21 20C16 11 13 2 10 -8Z`, S.cloth, { sh: 2.8, inside: (q) => { fill(q, 'M-2 -8L-6 26H11L5 -8Z', light(S.cloth, 0.16)); line(q, 'M-2 -8L-6 24M5 -8L11 24', S.trim, 1.6); line(q, 'M-8 2C-10 10 -12 14 -14 20M11 2C13 10 15 14 16 20', dark(S.cloth, 0.5), 1); for (const y of [1, 8.4, 15.4]) part(q, gemD(1.8, y, 1.9, 2.8), p.core, { sh: 0.7, ink: 0.6 }); line(q, 'M-20 18Q-13 20 -9 17.6Q-3 20.6 2 18Q8 20.6 13 17.6Q17 19.6 21 17', S.trim, 1.2); } });
  } else {
    const leg = (x, k) => {
      part(c, `M${x - 4.4} 2L${x - 5} 12L${x - 4.4} 17L${x - 6} 21H${x + 8}L${x + 4.6} 16.6L${x + 4.4} 2Z`, dark(S.mail, k), { sh: 1.8 });
      part(c, `M${x - 5} 9L${x + 0.6} 4.4L${x + 5.4} 9L${x + 1} 13.6Z`, dark(S.trim, k), { sh: 1 });
    };
    leg(8, 0.24); leg(-6, 0);
    part(c, `M-6 0L-8 15L-2.6 13L1.4 19L5.6 13L10 15L9 0Z`, S.cloth, { sh: 1.6, inside: (q) => { line(q, 'M-9 12L-3 10.4L1.4 16.4L6 10.4L11 12', S.trim, 1.3); fill(q, gemD(1.4, 6, 2.2, 3.4), p.core); } });
    for (const s of [-1, 1]) part(c, `M${1.4 + s * 3} -2L${1.4 + s * 11} -1L${1.4 + s * 12} 7L${1.4 + s * 7} 9.4L${1.4 + s * 4} 5Z`, S.mail, { sh: 1.4, inside: (q) => line(q, `M${1.4 + s * 4} 6L${1.4 + s * 7} 7L${1.4 + s * 12} 4.6`, S.trim, 1.1) });
  }
  // Off hand
  part(c, limbD(-10, -17, -17, -9, 3.8, 3), dark(S.mail, 0.14), { sh: 1.3 });
  part(c, limbD(-17, -9, -20, -16, 3.2, 2.6), S.mail, { sh: 1.2, inside: (q) => line(q, 'M-22 -12L-15 -11', S.trim, 1.3) });
  part(c, 'M-23 -15L-26 -21L-22.6 -20L-22 -24L-19.6 -20.6L-16.4 -22L-17.6 -15Z', S.head === 'skull' ? p.bone : S.trim, { sh: 0.9 });
  regalFocus(c, r, S);
  // Cuirass
  part(c, 'M-11 -21C-12 -11 -8 -6 -8 1Q1.4 5 10.6 1C10.6 -6 14.4 -11 13 -21Q1.4 -26 -11 -21Z', S.mail, {
    sh: 2.6, inside: (q) => { line(q, 'M1.2 -24V3M-10 -11Q1.4 -4 13 -11M-8.4 -4Q1.4 1 11 -4', dark(S.mail, 0.5), 1.1); line(q, 'M-12 -18Q1.4 -10 14 -18', S.trim, 1.8); },
  });
  part(c, gemD(1.4, -12, 4.4, 5.6), S.trim, { sh: 1.1 }); part(c, gemD(1.4, -12, 2.8, 3.9), p.core, { sh: 1.1, light: '#fff' });
  r.glow.push((k) => glow(k, 1.4, -12, 15, p.core, 0.6));
  part(c, 'M-8.6 -1.6Q1.4 2 11.4 -1.6L11 2.6Q1.4 6 -8.4 2.6Z', S.trim, { sh: 0.9 });
  // Weapon and leading arm
  c.save(); c.translate(20, -5 + r.w * 0.6); regalArms(c, r, S); c.restore();
  part(c, limbD(12, -17, 18, -10, 3.8, 3), S.mail, { sh: 1.3 });
  part(c, limbD(18, -10, 20.4, -5, 3.1, 2.9), light(S.mail, 0.08), { sh: 1.2, inside: (q) => line(q, 'M15 -8L23 -9', S.trim, 1.3) });
  // Pauldrons
  for (const [x, s, k] of [[-11, 1, 0], [13.4, -1, 0.1]]) {
    c.save(); c.translate(x, -20); c.scale(s, 1);
    if (S.gown || S.tail) part(c, 'M-8 3C-14 1 -16 -6 -14 -12C-10 -10 -6 -9 -4 -6C-3 -9 1 -10 4 -9C7 -5 7 0 5 4Q-1 6.4 -8 3Z', dark(S.trim, k), { sh: 1.6, inside: (q) => line(q, 'M-2 3L-13 -9M1 2L-4 -7M3 2L4 -8', trimDk, 0.9) });
    else {
      part(c, 'M-7 -3L-14 -13L-3 -7ZM-3 -5L-6 -16L3 -6Z', p.bone, { sh: 1.1, dark: dark(p.bone, 0.45) });
      part(c, 'M-9 4C-11 -5 -2 -9.6 5 -6.4C8 -3 8 1 6 4.6Q-1 8 -9 4Z', dark(S.mail, k), { sh: 2, inside: (q) => line(q, 'M-10 1Q-1 5 7 1M-8 -3Q-1 1 7 -3', S.trim, 1.2) });
    }
    c.restore();
  }
  regalHead(c, r, S);
  c.restore();
}

function regalHalo(c, r, S) {
  const { pal: p } = r;
  if (!S.halo) return;
  c.save(); c.translate(1.4, -33);
  const ring = (R, w, col) => { c.lineWidth = w + 1.8; c.strokeStyle = INK; c.beginPath(); c.arc(0, 0, R, 0, 7); c.stroke(); c.lineWidth = w; c.strokeStyle = col; c.stroke(); };
  if (S.halo === 'sun') {
    c.rotate(r.w * 0.05);
    for (let i = 0; i < 14; i++) { c.save(); c.rotate((i / 14) * Math.PI * 2); part(c, i % 2 ? 'M-2.4 -17Q2 -21 -0.6 -25Q4 -21 2.4 -17Z' : 'M-3 -17L0 -29L3 -17Z', i % 2 ? '#ff7a2a' : GOLD, { sh: 0.9, ink: 0.8 }); c.restore(); }
    ring(17, 3.4, '#ffe08a'); r.glow.push((k) => glow(k, 0, 0, 40, '#ffb03a', 0.55));
  } else if (S.halo === 'scales') {
    c.rotate(r.w * 0.04); ring(18, 2.6, GOLD); ring(13.6, 1, '#fff0c0');
    ['#ff7a3a', '#38bdf8', '#34d399', '#f5a623'].forEach((k, i) => { const a = i * Math.PI / 2 - Math.PI / 4; const x = Math.cos(a) * 18; const y = Math.sin(a) * 18; part(c, gemD(x, y, 4, 5.4), GOLD, { sh: 0.9 }); part(c, gemD(x, y, 2.6, 3.8), k, { sh: 0.8, light: '#fff', ink: 0.5 }); r.glow.push((z) => glow(z, x, y, 12, k, 0.7)); });
    for (let i = 0; i < 4; i++) { c.save(); c.rotate(i * Math.PI / 2); part(c, 'M-2 -18L0 -27L2 -18Z', GOLD, { sh: 0.7 }); c.restore(); }
  } else if (S.halo === 'spikes') {
    for (let i = -4; i <= 4; i++) { c.save(); c.rotate(i * 0.36); part(c, `M-2.4 -10L-1.4 ${-24 + Math.abs(i)}L0 ${-29 + Math.abs(i) * 1.6}L1.4 ${-24 + Math.abs(i)}L2.4 -10Z`, p.bone, { sh: 1.1, dark: dark(p.bone, 0.45) }); c.restore(); }
  } else if (S.halo === 'fins') {
    part(c, `M0 6L-25 ${2 - r.w}L-19 -6L-27 -14L-16 -15L-17 -26L-8 -20L-3 -30L0 -21L4 -30L9 -20L18 -26L17 -15L28 -14L20 -6L26 ${2 + r.w}Z`, '#1f7fa0', { sh: 2.2, dark: '#123c6c', inside: (q) => line(q, 'M0 4L-24 1M0 2L-26 -14M0 0L-16 -25M0 0L-3 -29M0 0L4 -29M0 0L17 -25M0 2L27 -14M0 4L25 1', '#8ffcf0', 1) });
    for (const [x, y] of [[-26, -14], [-17, -26], [18, -26], [27, -14]]) r.glow.push((k) => glow(k, x, y, 9, '#8ffcf0', 0.8));
  } else if (S.halo === 'shell') {
    part(c, 'M-6 12C-26 8 -31 -8 -25 -18C-20 -27 -10 -31 0 -31C10 -31 20 -27 25 -18C31 -8 26 8 6 12Z', '#ffd9d0', { sh: 2.6, dark: '#c88a94', inside: (q) => line(q, 'M0 12V-32M-3 12L-14 -29M3 12L14 -29M-5 12L-26 -18M5 12L26 -18M-6 12L-29 -4M6 12L29 -4', '#e0a0a4', 1.5) });
  } else if (S.halo === 'mirrors') {
    for (let i = 0; i < 8; i++) {
      c.save(); c.rotate((i / 8) * Math.PI * 2 + 0.39 + r.w * 0.05);
      part(c, `M-4.6 ${-16}L-6 ${-25}L0 ${i % 2 ? -31 : -35}L6 ${-25}L4.6 -16Z`, ['#cfe6ff', '#ffc8f2', '#fff0b8', '#c8ffe4'][i % 4], { sh: 1.6, dark: '#6a5ac0', light: '#fff', inside: (q) => fill(q, 'M-7 -18L4 -36L7 -30L-4 -14Z', 'rgba(255,255,255,.6)') });
      c.restore();
    }
    ring(15.6, 2, '#ffffff'); r.glow.push((k) => glow(k, 0, 0, 38, '#c25cff', 0.5));
  } else {
    r.glow.push((k) => { glow(k, 0, 0, 44, '#8fb0ff', 0.45); });
    part(c, starD(0, 0, 32, 0.4, 8, r.w * 0.05), GOLD, { sh: 1.6 }); part(c, starD(0, 0, 24, 0.5, 8, Math.PI / 8 - r.w * 0.05), '#232a66', { sh: 1.2 });
  }
  c.restore();
}

function regalFocus(c, r, S) {
  const { pal: p } = r;
  const y = -31 - r.w * 1.4;
  if (S.arm === 'axe') { r.glow.push((k) => { flame(k, -20.6, -21, 6, 17, r.w * 2); glow(k, -20.6, -28, 15, '#ff7a1f', 0.5); }); return; }
  if (S.head === 'mirror') { crystal(c, -20.6, y + 7, 12, 3, 0, '#ffc8f2'); r.glow.push((k) => glow(k, -20.6, y, 13, '#ff9df0', 0.6)); return; }
  const col = S.head === 'skull' ? '#b8ff9a' : p.core;
  part(c, circleD(-20.6, y, 4.2), col, { sh: 1.4, dark: S.head === 'skull' ? '#3f8f5a' : p.deep, light: '#fff' });
  r.glow.push((k) => { glow(k, -20.6, y, 17, col, 0.7); for (let i = 0; i < 3; i++) { const a = r.p + i * 2.1; fill(k, gemD(-20.6 + Math.cos(a) * 8, y + Math.sin(a) * 3.6, 1, 1.6), '#fff'); } });
}

function regalArms(c, r, S) {
  const { pal: p } = r;
  const steel = '#dfe3f0'; const steelDk = '#666c92';
  const shaft = (a, b, col = '#4a3038') => part(c, limbD(0, a, 0, b, 1.5, 1.5), col, { sh: 0.7 });
  const glowAt = (x, y, q, col, a = 0.6) => r.glow.push((k) => glow(k, x, y, q, col, a));
  if (S.arm === 'axe') {
    c.rotate(0.24); shaft(27, -39);
    part(c, 'M1 -22C10 -21 17 -17 21 -10C25 -20 25 -34 20 -44C15 -38 9 -35 1 -34Z', steel, { sh: 2.4, dark: '#7a4a4c', inside: (q) => { line(q, 'M18 -12C21 -22 21 -34 18 -42', '#ff8a3a', 2); line(q, 'M2 -28H12', steelDk, 1.4); } });
    part(c, 'M-1 -23C-7 -22 -11 -19 -14 -14C-17 -22 -17 -32 -14 -39C-10 -35 -6 -33 -1 -33Z', steel, { sh: 1.8, dark: '#7a4a4c' });
    part(c, 'M-3 -36H3V-20H-3Z', S.trim, { sh: 1 }); part(c, 'M-2.4 -37L0 -48L2.4 -37Z', steel, { sh: 0.9, dark: steelDk });
    glowAt(19, -28, 18, '#ff7a1f', 0.55);
  } else if (S.arm === 'halberd') {
    c.rotate(0.16); shaft(29, -34, '#7a3a24');
    part(c, 'M-3.4 -30L-2.8 -44L0 -56L2.8 -44L3.4 -30Z', '#fff4cc', { sh: 1.6, dark: '#ff8a2a', light: '#fff' });
    part(c, 'M2 -20C10 -18 15 -20 18 -27C20 -34 17 -40 13 -43C14 -36 10 -32 2 -32Z', GOLD, { sh: 1.8, inside: (q) => line(q, 'M16 -26C17 -32 16 -37 13 -41', '#fff6c8', 1.6) });
    part(c, 'M-2 -22L-13 -26L-9 -29L-14 -34L-2 -32Z', GOLD, { sh: 1.2 }); part(c, circleD(0, -26, 3.8), '#ff6a1f', { sh: 1.2, light: '#fff' });
    r.glow.push((k) => { flame(k, 0, -50, 5, 14, r.w * 2); glow(k, 0, -40, 24, '#ffa02e', 0.6); });
  } else if (S.arm === 'scythe') {
    c.rotate(0.14); part(c, 'M-1.6 29C-3 10 3 -10 -1 -40L2 -41C6 -12 1 10 2 29Z', '#5a4636', { sh: 0.8 });
    part(c, 'M-3 -36C10 -48 25 -42 29 -22C21 -33 11 -35 -1 -30Z', '#cfd8c4', { sh: 2, dark: '#5c6a5c', inside: (q) => line(q, 'M2 -34C14 -40 23 -34 28 -24', '#b8ff9a', 1.4) });
    part(c, circleD(0, -34, 4), p.bone, { sh: 1.1 }); fill(c, 'M-2 -35L-0.4 -34L-2 -33ZM2.4 -35L0.8 -34L2.4 -33Z', INK);
    glowAt(18, -36, 18, '#8aff8a', 0.5);
  } else if (S.arm === 'greatsword') {
    c.rotate(0.2); shaft(13, 0); part(c, circleD(0, 14, 2.6), S.trim, { sh: 0.9 });
    part(c, 'M-5 -3L-5.6 -36L0 -50L5.6 -36L5 -3Z', '#f2f4ff', { sh: 2.4, dark: '#7a86c0', light: '#fff', inside: (q) => { line(q, 'M0 -4V-42', p.deep, 2.6); line(q, 'M0 -4V-42', p.core, 1.2); } });
    part(c, 'M-12 -7L-6 -1H6L12 -7L8 3H-8Z', S.trim, { sh: 1.2 }); part(c, gemD(0, -0.6, 2.4, 3.2), p.core, { sh: 0.8, light: '#fff' });
    glowAt(0, -28, 22, p.core, 0.5);
  } else if (S.arm === 'trident') {
    c.rotate(0.14); shaft(29, -26, S.tail ? '#b8863c' : '#2f6a8c');
    part(c, 'M-1.6 -24L-2 -38L0 -50L2 -38L1.6 -24ZM-3 -24C-10 -25 -12 -32 -10 -44L-6.4 -36C-7 -31 -5 -29 -2 -29ZM3 -24C10 -25 12 -32 10 -44L6.4 -36C7 -31 5 -29 2 -29Z', S.trim, { sh: 1.4, dark: S.tail ? '#a8702a' : '#1f7f9c', light: '#fff' });
    part(c, gemD(0, -24, 3.4, 4.4), p.core, { sh: 1, light: '#fff' }); glowAt(0, -34, 20, p.core, 0.6);
  } else if (S.arm === 'shardblade') {
    c.rotate(0.2); shaft(14, 0, '#d8ccff'); part(c, gemD(0, 15, 2.4, 3.6), '#ffc8f2', { sh: 0.8 });
    part(c, 'M-4 -3L-8 -20L-4 -24L-7 -38L0 -53L7 -34L4 -26L8 -14L4 -3Z', '#dff2ff', { sh: 2.4, dark: '#8a5ae0', light: '#fff', inside: (q) => { fill(q, 'M0 -54L8 -34L4 -26L8 -14L4 0H0Z', 'rgba(255,170,240,.7)'); line(q, 'M0 -52V-2M-8 -20L0 -14M-7 -38L0 -30M4 -26L0 -20', '#fff', 1); } });
    part(c, 'M-11 -6L-4 -1H4L11 -6L6 3H-6Z', GOLD, { sh: 1.1 }); glowAt(0, -30, 24, '#ff9df0', 0.55);
  } else {
    // Sceptre bearing a pearl or a captive star
    c.rotate(0.12); shaft(28, -24, GOLD_DK);
    part(c, 'M-8 -34C-12 -26 -7 -20 0 -19C7 -20 12 -26 8 -34C8 -28 4 -25 0 -25C-4 -25 -8 -28 -8 -34Z', S.trim, { sh: 1.2 });
    const col = S.arm === 'pearl' ? '#fff2f4' : '#ffe9a3';
    part(c, circleD(0, -34, 6.4), col, { sh: 2, dark: S.arm === 'pearl' ? '#c8a4c8' : '#e08a3a', light: '#fff' });
    glowAt(0, -34, 24, S.arm === 'pearl' ? '#a8e8ff' : '#ffd76a', 0.65);
    if (S.arm === 'orb') r.glow.push((k) => fill(k, starD(0, -34, 13, 0.18, 4, r.w * 0.2), '#fff'));
  }
}

function regalHead(c, r, S) {
  const { pal: p } = r;
  const face = (d = 'M-5 -27C-6 -34 -2 -38.6 3 -38.6C8 -38.4 10 -34 8.8 -27.4C8 -24 5.4 -21.6 3.2 -21C0.4 -21.6 -4 -23.8 -5 -27Z', col = '#f2e2e0', dk = '#b88a9c') => part(c, d, col, { sh: 1.5, dark: dk });
  const gaze = (col, y = -30) => { eye(c, r, 0, y, 1.8, col); eye(c, r, 6.6, y, 1.4, col); };
  const horns = (col, k = 1) => { c.save(); c.translate(2, -36); c.scale(k, k); part(c, 'M-7 4C-16 3 -22 -4 -21 -16C-17 -9 -11 -6 -3 -5Z', col, { sh: 1.6, dark: dark(col, 0.45), inside: (q) => line(q, 'M-10 5L-8 -5M-15 3L-12 -7M-19 -2L-16 -10', dark(col, 0.5), 0.9) }); part(c, 'M8 3C16 2 21 -5 20 -16C16 -9 12 -7 5 -6Z', col, { sh: 1.4, dark: dark(col, 0.45), inside: (q) => line(q, 'M11 4L9 -6M16 1L13 -8', dark(col, 0.5), 0.9) }); c.restore(); };
  if (S.head === 'warhelm') {
    r.glow.push((k) => { flame(k, -6, -33, 11, 27, -9 - r.w * 3); flame(k, 1, -38, 6, 18, -5 - r.w * 2); });
    part(c, 'M-8 -20C-15 -22 -18 -30 -14 -38C-12 -32 -10 -30 -7 -30Z', '#e0561e', { sh: 1.4, dark: '#8a1c18' });
    part(c, 'M-8 -22C-11 -32 -6 -42 2 -42.6C10 -42 14 -33 12 -23L7 -18L2 -20L-3 -18Z', '#5a4650', { sh: 2.2, inside: (q) => line(q, 'M2.4 -44V-33M-8 -34Q2 -39 13 -34', S.trim, 1.7) });
    fill(c, 'M-4.6 -32L3 -29.4L11 -32L10.4 -27L5.4 -25.4L4.8 -20H2.4L1.8 -25.4L-3.6 -27Z', '#150a10'); gaze('#ffb02a', -28.8); horns(p.bone, 1.05);
    line(c, 'M-2 -21L-1 -24M0.6 -20.6L1 -24M6 -20.6L6 -24M8.6 -21.6L8 -24.6', p.bone, 1);
  } else if (S.head === 'skull') {
    part(c, 'M-9 -20C-13 -32 -7 -42 2 -42.6C11 -42 15 -31 12 -20L6 -17H-3Z', S.cape, { sh: 1.8 });
    part(c, 'M-5.4 -29C-6.6 -36 -2 -40 3 -40C8.4 -39.8 10.8 -35 9.4 -28.6L6.8 -26L6.4 -20.6H0L-0.8 -25.6Z', p.bone, { sh: 1.7, dark: dark(p.bone, 0.45) });
    fill(c, `${circleD(-0.6, -31.4, 2.6, 2.4)}${circleD(6.2, -31.4, 2.1, 2.2)}M2.6 -28.4L4 -25.6H1.8Z`, '#150c1c'); line(c, 'M1.4 -24.4V-21M3.2 -24.4V-21M5 -24.4V-21', '#3a2a30', 0.8);
    gaze('#a8ff8a', -31.2);
    part(c, 'M-8 -35Q3 -40.6 12.6 -35L16 -47L10 -42.6L7.6 -53L2.4 -44L-3 -53L-4.4 -42.6L-11 -47Z', S.trim, { sh: 1.6, inside: (q) => line(q, 'M-8 -37.6Q3 -43 13 -37.6', GOLD_DK, 1) }); part(c, gemD(2.4, -41, 2, 3), '#a8ff8a', { sh: 0.8, dark: '#3f8f5a' });
  } else if (S.head === 'greathelm') {
    part(c, 'M-8 -22L-9 -34C-8 -41 -3 -45 2.4 -45C8 -45 13 -41 13.4 -34L12 -22L3 -17Z', '#e8ebfa', { sh: 2.4, dark: '#7a86b8', inside: (q) => { line(q, 'M2.6 -46V-18', S.trim, 2); line(q, 'M-9 -36Q2 -40 14 -36', S.trim, 1.4); line(q, 'M-4 -23V-26M-1.4 -21.6V-25M7 -21.6V-25M9.6 -23V-26', '#3a4478', 1); } });
    fill(c, 'M-6.4 -32.6L1 -30.8V-28.4L-6 -29.4ZM11 -32.6L4.4 -30.8V-28.4L10.6 -29.4Z', '#10122c'); gaze('#9fe0ff', -30.4);
    for (const s of [-1, 1]) { c.save(); c.translate(2.4 + s * 10, -35); c.scale(s, 1); part(c, 'M0 3C1 -8 7 -16 15 -20C14 -14 15 -11 12 -8C12 -4 7 1 1 6Z', '#fff', { sh: 1.4, dark: '#a8b4e0', inside: (q) => line(q, 'M1 3L13 -16M3 3L12 -7', S.trim, 0.9) }); c.restore(); }
    part(c, 'M-1 -44L2.4 -54L6 -44Z', S.trim, { sh: 1 });
  } else if (S.head === 'sunhelm') {
    part(c, 'M-8 -21C-11 -32 -6 -42 2.4 -42.6C11 -42 14 -32 12 -21L6 -17H-1Z', '#ffd35a', { sh: 2.2, dark: '#c0661c', inside: (q) => line(q, 'M2.6 -44V-32M-9 -33Q2 -38 13 -33', '#fff3c0', 1.6) });
    fill(c, 'M-4.6 -31.4L2.6 -29L10 -31.4L9.4 -27L4.6 -25.6L3.8 -20H1.8L1.2 -25.6L-3.6 -27Z', '#2a0a10'); gaze('#fff0a0', -28.8);
    part(c, 'M-9 -34Q2.4 -39.6 14 -34L18 -44L10.6 -40.4L9 -51L2.6 -42L-3.6 -51L-5.4 -40.4L-13 -44Z', '#fff0b0', { sh: 1.4, dark: '#f0a02a' }); part(c, gemD(2.6, -39, 2.2, 3.2), '#ff5a1e', { sh: 0.9, light: '#fff' });
  } else if (S.head === 'queen') {
    part(c, 'M-8 -20C-15 -26 -13 -41 2 -42.6C16 -41 18 -27 12 -20L14 -10L6 -17H-2L-11 -9Z', '#101d44', { sh: 2, dark: '#080e28' });
    face(undefined, '#a8d4dc', '#4a7fa0'); fill(c, 'M-4 -32.4L1.6 -30L0.8 -28L-3.4 -29ZM9 -32.4L4.4 -30L5 -28L8.6 -29Z', '#0c1230'); gaze('#8ffcf0', -30); line(c, 'M1.6 -24.6Q3.4 -23.8 5.2 -24.8', '#3a2a5c', 1);
    part(c, 'M-8 -34Q2.6 -40 13 -34L19 -48L11 -42L9 -56L2.6 -44L-4 -56L-6 -42L-14 -48Z', '#8ffcf0', { sh: 1.6, dark: '#1f7f9c', light: '#fff' }); part(c, gemD(2.6, -40.4, 2.4, 3.6), '#ff7ad0', { sh: 0.9, light: '#fff' }); r.glow.push((k) => glow(k, 2.6, -44, 18, '#8ffcf0', 0.5));
  } else if (S.head === 'siren') {
    const h = S.gown ? '#4a86b0' : '#ff8a7a'; const hd = S.gown ? '#2a4a80' : '#b03a5c'; const f = r.w * 1.6;
    part(c, `M2 -42C-10 -43 -15 -34 -14 -24C-14 -14 ${-20 - f} -10 ${-23 - f} 0C${-15 - f} -2 -10 -6 -8 -12C-8 -18 -6 -22 -4 -28ZM4 -42C14 -42 17 -33 15 -24C15 -17 ${18 - f} -13 ${19 - f} -7C12 -9 10 -16 9 -26Z`, h, { sh: 2, dark: hd, inside: (q) => line(q, 'M-4 -40C-12 -34 -10 -20 -17 -6M9 -38C13 -32 12 -22 16 -11', hd, 1.1) });
    face(undefined, S.gown ? '#e4d4e4' : '#d8f0e4', S.gown ? '#9a7aa4' : '#6aaaa8'); fill(c, 'M-3.8 -32L1.4 -30L0.8 -27.8L-3 -28.8ZM8.8 -32L4.6 -30L5 -27.8L8.4 -29Z', '#122a44'); gaze(S.gown ? '#ffd98a' : '#4ae8ff', -29.8); line(c, 'M1.6 -24.6Q3.4 -23.4 5.2 -24.8', '#b03a5c', 1.2);
    part(c, 'M-9 -29L-19 -37L-16 -29L-20 -24L-8 -24ZM11 -29L21 -36L17 -29L20 -24L11 -24Z', p.core, { sh: 1.2, dark: p.deep });
    part(c, 'M-7 -35Q3 -41 12 -35L14 -44L8.6 -40.6L3 -51L-3 -40.6L-9.4 -44Z', S.trim, { sh: 1.4, dark: '#b87a30' }); part(c, circleD(3, -41, 2.4), '#fff2f4', { sh: 0.9 });
  } else if (S.head === 'mirror') {
    part(c, 'M-8 -20C-12 -32 -7 -42 2 -42.6C11 -42 15 -32 11.6 -20L6 -16H-2Z', '#241a5c', { sh: 1.6 });
    part(c, 'M-6 -31L-2 -40H7L11 -31L7 -21L2.6 -17L-2.4 -21Z', '#e8f4ff', { sh: 2, dark: '#8a7ae0', light: '#fff', inside: (q) => { fill(q, 'M-6 -26L6 -42L10 -38L-2 -18Z', 'rgba(255,255,255,.8)'); fill(q, 'M2.6 -17L11 -31L7 -40H4Z', 'rgba(255,150,236,.4)'); line(q, 'M-6 -31L2.4 -29L11 -31M2.4 -29V-17', '#8a7ae0', 0.9); } });
    gaze(r.charging ? '#ffd83a' : '#ff6af0', -29.6);
    for (const [x, h, a, k] of [[-5, 13, -0.5, '#7be3ff'], [-1.4, 18, -0.2, '#ff8bea'], [2.6, 22, 0, '#ffffff'], [6.6, 18, 0.2, '#ffe07a'], [10, 13, 0.5, '#9dffc4']]) crystal(c, x, -37, h, 2.3, a, k);
    part(c, 'M-8 -35Q2.6 -40 13 -35L12.4 -38.6Q2.6 -43 -7.4 -38.6Z', GOLD, { sh: 0.9 });
  } else {
    part(c, 'M-9 -20C-14 -33 -8 -43 2 -43.6C12 -43 16 -32 12.6 -20L6 -16H-2Z', S.cape, { sh: 2, inside: (q) => line(q, 'M-9 -22C-12 -33 -7 -41 2 -42.4C11 -41 14 -32 12 -22', S.trim, 1.6) });
    part(c, 'M-5.6 -24C-8 -33 -3 -39 3 -39C9 -39 12 -33 9.4 -24L3 -19.6Z', '#05061a', { sh: 0, hi: 0 });
    r.glow.push((k) => { glow(k, 2.4, -30, 13, '#a8c4ff', 0.6); fill(k, starD(2.4, -30, 8, 0.2, 4), '#fff'); });
    part(c, 'M-7 -39Q2.4 -45 12 -39L15 -47L8.4 -44.4L2.4 -55L-3.6 -44.4L-10 -47Z', GOLD, { sh: 1.4 });
  }
}

const DRAKE_LOOK = {
  drake: { col: '#7c3f34', belly: '#f0bc7a', spine: '#ff8a2a', dk: '#a8301a' },
  salamander: { col: '#d8542a', belly: '#ffe0a0', spine: '#ffc23a', dk: '#b84a18' },
  basilisk: { col: '#5f7a34', belly: '#f0d888', spine: '#e0482a', dk: '#8a1c1c' },
  manticore: { col: '#c8843c', belly: '#f8dca0', spine: '#8a2a20', dk: '#4a1218' },
  sphinx: { col: '#d8b46a', belly: '#fff0c8', spine: '#4ad0ff', dk: '#5a3ab0' },
  chimera: { col: '#7a54b8', belly: '#f0d0ff', spine: '#ff8bea', dk: '#7a2fa0' },
  thornback: { col: '#5a4a5c', belly: '#b89a80', spine: '#3a2c48', dk: '#1c1428' },
  tortoise: { col: '#7f8a5c', belly: '#e0d4a0', spine: '#ffb648', dk: '#a34c12' },
};

/** Heavy quadrupeds: drakes, basilisk, manticore, sphinx, chimera, tortoise and crabs. */
export function drake(c, r) {
  const { pal: p, info } = r;
  if (info.style === 'crab') { crab(c, r); return; }
  const st = info.style || 'drake';
  const L = DRAKE_LOOK[st] || DRAKE_LOOK.drake;
  const w = r.w; const v = r.w2;
  const { col, belly, spine, dk } = L;
  const maned = st === 'manticore' || st === 'sphinx' || st === 'chimera';
  const g = r.step * 3;
  // Tail
  const tk = { belly: maned ? 0 : -1, under: maned ? null : belly, scales: !maned };
  if (st === 'manticore') {
    const s = tube(c, [[-13 + w * 1.4, -45 + v, 2.6], [-27 + w, -46, 3], [-38, -33, 3.4], [-37, -14, 4], [-24, -3, 5]], '#8a2a20', { belly: 0, under: null, scales: false });
    line(c, s.filter((q, i) => i % 3 === 1).map((q) => `M${q.x - q.nx * q.w} ${q.y - q.ny * q.w}L${q.x + q.nx * q.w} ${q.y + q.ny * q.w}`).join(''), '#3a0c14', 1.1);
    part(c, `M${-14 + w * 1.4} ${-50 + v}C${-8 + w * 1.4} ${-52 + v} ${-3 + w * 1.4} ${-47 + v} ${-4 + w * 1.4} ${-42 + v}L${3 + w * 1.4} ${-34 + v}C${-5 + w * 1.4} ${-34 + v} ${-14 + w * 1.4} ${-38 + v} ${-16 + w * 1.4} ${-44 + v}Z`, '#ff8a2a', { sh: 1.6, dark: '#a8241a' });
    r.glow.push((k) => glow(k, 1 + w * 1.4, -36 + v, 12, '#b8ff4a', 0.7));
  } else if (st === 'chimera') {
    tube(c, [[-20 + w, -37 + v, 3.2], [-31 + w, -36, 3.4], [-39, -24, 3.6], [-36, -9, 4.2], [-24, -2, 5]], '#3fa08a', { belly: 1, under: '#d8f0a0' });
    c.save(); c.translate(-20 + w, -38 + v); c.scale(0.5, 0.5); wyrmHead(c, r, '#3fa08a', { horns: 0, frill: '#ffe07a', frillDk: '#b0702a', crest: false, eyeCol: '#ffe45c' }); c.restore();
  } else if (st === 'sphinx') {
    const d = `M-24 -2C-38 0 -44 -14 ${-37 + w * 2} -25`; line(c, d, INK, 5); line(c, d, col, 3.2);
    crystal(c, -37 + w * 2, -22, 13, 3.2, -0.1, '#ff8bea');
  } else if (st !== 'tortoise') {
    const s = tube(c, [[-47 - w * 2, -16 - v * 2, 1.2], [-45 - w, -5, 2.8], [-39, 6, 4.4], [-28, 7, 6.4], [-16, 1, 8.6]], col, tk);
    sail(c, s, 4, 18, st === 'salamander' ? 4 : 7, 1, spine, dk);
    if (st === 'salamander') r.glow.push((k) => { flame(k, -47 - w * 2, -14 - v * 2, 6, 19, w * 3); glow(k, -47 - w * 2, -22 - v * 2, 16, '#ff8a2a', 0.5); });
    else part(c, `M${-46 - w * 2} ${-13 - v * 2}L${-55 - w * 2} ${-15 - v * 2}L${-51 - w * 2} ${-21 - v * 2}L${-54 - w * 2} ${-28 - v * 2}L${-47 - w * 2} ${-25 - v * 2}L${-41 - w * 2} ${-30 - v * 2}L${-41 - w * 2} ${-21 - v * 2}L${-37 - w * 2} ${-16 - v * 2}Z`, p.bone, { sh: 1.6, dark: dark(p.bone, 0.45) });
  } else part(c, `M-26 8L${-40 - w} 12L-28 15Z`, col, { sh: 1.2 });
  // Far wing for the winged breeds
  const winged = st === 'manticore' || st === 'sphinx';
  const wing = (far) => {
    c.save(); c.translate(far ? 2 : -7, -13); c.scale(far ? -0.72 : -0.84, far ? 0.72 : 0.84); c.scale(far ? -1 : 1, 1); c.rotate(-w * 0.07);
    if (st === 'manticore') hideWing(c, '#7a2a24', '#d8502a', p.bone, far, 0);
    else plumeWing(c, { col, tip: spine, edge: '#fff', far, shard: ['#7be3ff', '#ff8bea', '#ffe07a', '#b79bff'] });
    c.restore();
  };
  if (winged) wing(true);
  // Legs like tree trunks, taloned
  const leg = (x, s, k, hind) => {
    part(c, hind
      ? `M${x - 9} -4C${x - 11} 5 ${x - 6} 9 ${x - 7 + s * 0.6} 13L${x - 7 + s} 21H${x + 7 + s}L${x + 4 + s} 15C${x + 9} 10 ${x + 10} 3 ${x + 7} -4Z`
      : `M${x - 7} -5C${x - 8} 4 ${x - 5 + s * 0.5} 9 ${x - 5 + s} 14L${x - 5.6 + s} 21H${x + 8 + s}L${x + 5 + s} 14C${x + 7} 8 ${x + 8} 2 ${x + 7} -5Z`, dark(col, k), { sh: 2, inside: (q) => { if (!maned) line(q, `M${x - 5} 4L${x} 6L${x + 5} 4M${x - 5 + s} 10L${x + s} 12L${x + 5 + s} 10`, dark(col, 0.5), 0.9); } });
    for (const t of [-3.6, 1, 5.6]) part(c, `M${x + t - 1.6 + s} 19L${x + t + 0.6 + s} 17.6L${x + t + 3.4 + s} 22H${x + t - 0.6 + s}Z`, p.bone, { sh: 0.6, ink: 0.7, dark: dark(p.bone, 0.4) });
  };
  leg(-11, -g + 1, 0.3, true); leg(18, g + 2, 0.3, false);
  if (st === 'tortoise') {
    neckAndHead(c, r, L, st);
    leg(-17, g - 1, 0, true); leg(11, -g, 0, false);
    // Geode dome split to its crystal heart
    part(c, 'M-33 7C-36 -13 -21 -30 -3 -30C15 -30 27 -14 24 7C12 12 -21 12 -33 7Z', '#8a7a66', {
      sh: 4, hi: 1.2, inside: (q) => { line(q, 'M-20 -24L-13 -10L-24 6M-13 -10L4 -9L12 6M4 -9L12 -22M-6 -30L-13 -10M4 -9L-2 6', '#4a3c38', 2); line(q, 'M-34 2C-20 7 12 7 26 2', '#c8b48c', 2.6); for (const [x, y] of [[-25, -8], [17, -8], [-4, 2]]) fill(q, circleD(x, y, 3), rgba('#c8b48c', 0.5)); },
    });
    part(c, 'M-15 -24L-9 -32L0 -28L7 -31L10 -21L3 -13L-8 -14Z', '#3a2030', { sh: 0, hi: 0 });
    for (const [x, y, h, q, a, k] of [[-11, -20, 15, 3, -0.5, '#ffb648'], [8, -19, 14, 3, 0.5, '#ffe9a0'], [-5, -18, 23, 3.6, -0.18, '#ffd36b'], [3, -17, 20, 3.4, 0.18, '#ff9a2e']]) crystal(c, x, y, h, q, a, k);
    r.glow.push((k) => glow(k, -1, -28, 26, '#ffb648', 0.55));
    return;
  }
  // Barrel body with an arched, plated back
  part(c, 'M-27 1C-30 -12 -20 -20 -6 -19C6 -19 14 -25 24 -20C31 -15 30 -1 24 5C16 11 6 8 -4 7C-14 9 -25 9 -27 1Z', col, {
    sh: 3.2, hi: 1, inside: (q) => {
      fill(q, 'M-24 8C-10 1 8 6 26 -7V14H-24Z', belly); line(q, 'M-14 4L-15 9M-6 3L-7 9M2 4L1 10M10 4L10 10M18 1L19 8', dark(belly, 0.36), 1);
      if (!maned) line(q, 'M-20 -11L-16 -8L-12 -11M-10 -13L-6 -10L-2 -13M0 -14L4 -11L8 -14M-15 -4L-11 -1L-7 -4M-3 -6L1 -3L5 -6M10 -8L14 -5L18 -8', dark(col, 0.45), 1);
      if (st === 'salamander' || st === 'drake') cracks(q, 'M-22 -4L-17 -2L-14 -6L-8 -3M6 -1L11 -3L14 0L20 -4', { core: '#ff5a1e', hot: '#ffe08a' }, 1.4);
    },
  });
  // Dorsal armour
  if (st === 'thornback') {
    for (const [x, y, h, q, a] of [[-24, -8, 17, 3.6, -0.95], [-18, -13, 24, 4.2, -0.62], [-9, -16, 30, 4.8, -0.32], [1, -17, 32, 5, -0.06], [10, -18, 27, 4.6, 0.2], [-14, -8, 15, 3.4, -0.5], [-3, -11, 18, 3.6, -0.16], [7, -12, 16, 3.4, 0.1]]) {
      c.save(); c.translate(x, y); c.rotate(a); part(c, `M${-q} 2L${-q * 0.7} ${-h * 0.6}L0 ${-h}L${q * 0.8} ${-h * 0.5}L${q} 2Z`, '#3a2c50', { sh: q * 0.8, hi: 0.9, light: '#c8a8f0', dark: '#1a1028', inside: (k) => line(k, `M0 ${-h}L${-q * 0.1} 2`, '#8a6ac0', 0.9) }); c.restore();
    }
    r.glow.push((k) => glow(k, -4, -18, 26, '#ff9a2e', 0.3));
  } else if (!maned) {
    const spikes = [[-22, -11, 9, -0.8], [-15, -16, 12, -0.5], [-7, -18, 14, -0.25], [2, -18, 14, -0.1], [11, -21, 12, 0.1]];
    if (st === 'salamander') for (const [x, y, h] of spikes) r.glow.push((k) => { flame(k, x, y + 3, 5, h * 1.35, -3 - w * 2); });
    else spikes.forEach(([x, y, h, a]) => { c.save(); c.translate(x, y); c.rotate(a - 0.3); part(c, `M-5 3L-1 ${-h}L5 3Z`, spine, { sh: 1.4, dark: dk }); c.restore(); });
  }
  leg(-18, g - 1, 0, true); leg(10, -g, 0, false);
  if (winged) wing(false);
  if (st === 'drake') { c.save(); c.translate(-3, -14); c.scale(-0.74, 0.74); hideWing(c, dark(col, 0.1), '#c8502a', p.bone, false, 0.1 - w * 0.07); c.restore(); }
  neckAndHead(c, r, L, st);
}

function neckAndHead(c, r, L, st) {
  const { pal: p } = r;
  const { col, belly, spine, dk } = L;
  const w = r.w;
  if (st === 'manticore' || st === 'chimera') {
    // Lion head in a spiked mane
    if (st === 'chimera') {
      tube(c, [[12, -14, 6], [10, -28, 5], [13, -38, 4.4]], '#e8dcc8', { belly: 0, under: null, scales: false });
      c.save(); c.translate(13 + w * 0.6, -39); part(c, 'M0 -5C-4 -12 -13 -14 -17 -7C-13 -8 -9 -5 -5 0ZM4 -6C1 -14 -5 -20 -12 -19C-8 -15 -5 -10 -1 -3Z', '#ffe07a', { sh: 1.2, dark: '#b0702a' }); part(c, 'M-6 4C-8 -4 -2 -8 4 -7L13 -1C15 1 14 4 11 4.6L4 5L1 11L-1 5Z', '#f2e8dc', { sh: 1.4, dark: '#a08ab0' }); eye(c, r, 4.4, -2, 1.7, '#4ad0ff'); fill(c, circleD(12, 1.2, 0.8), INK); c.restore();
    }
    c.save(); c.translate(28, -19 + w * 0.6);
    part(c, 'M4 -18L-3 -21L-4 -15L-13 -18L-11 -10L-20 -9L-14 -2L-21 5L-12 6L-15 15L-6 12L-4 20L2 13L8 17L9 9Z', st === 'chimera' ? '#ff8bea' : '#8a2a20', { sh: 2.2, dark: dk, inside: (q) => line(q, 'M-1 -8L-3 -19M-4 -6L-12 -16M-6 -3L-18 -8M-6 1L-19 5M-4 5L-13 13M0 8L-3 17', dk, 1.1) });
    part(c, 'M-7 -10L-10 -17L-1 -14ZM4 -14L8 -20L10 -11Z', col, { sh: 1 });
    part(c, 'M4 6L15 5L14 11L6 12Z', dark(col, 0.12), { sh: 1 }); fill(c, 'M5 5H15L13 8.6L6 9Z', '#4a0c1c');
    part(c, 'M-8 0C-9 -9 -2 -14.6 5 -13.6C11 -13 13 -8 15 -5L19 -2C20 2 18 5.6 14 6.4L4 7.4C-3 7.6 -7 5 -8 0Z', col, { sh: 2, inside: (q) => { fill(q, 'M8 -2L20 -4V9H5Z', belly); fill(q, 'M15 -4.6L20 -3L18 0L15.6 -1Z', INK); line(q, 'M14 1C12 3 9 3 8 2', dark(col, 0.5), 0.9); } });
    fill(c, 'M8 6.6L9.4 11L10.8 6.4ZM13 6L14.4 10.6L15.8 5.6Z', '#fff8e8'); line(c, 'M8 6.6L9.4 11L10.8 6.4M13 6L14.4 10.6L15.8 5.6', INK, 0.5);
    part(c, 'M2 -8.6L12 -5L11.4 -8L6 -11Z', dark(col, 0.34), { sh: 0.5, hi: 0 }); eye(c, r, 8, -4.4, 2.1, st === 'chimera' ? '#ffe07a' : '#ffd83a');
    c.restore();
  } else if (st === 'sphinx') {
    c.save(); c.translate(26, -24 + w * 0.6);
    part(c, 'M-4 6C-9 14 -8 20 -5 25L10 23C12 16 11 10 8 5Z', col, { sh: 1.8 });
    part(c, 'M-9 12Q3 18 13 10L14 16Q3 24 -10 18Z', '#2a7fd0', { sh: 1.4, inside: (q) => line(q, 'M-6 13L-7 20M0 15V22M6 14L7 21M11 12L13 18', GOLD, 1.8) });
    part(c, 'M2 -21C-10 -21 -14 -11 -15 1L-17 14L-6 11L-4 -4H9L11 9L17 10C17 0 15 -21 2 -21Z', '#2a7fd0', { sh: 2, dark: '#1c3a90', inside: (q) => line(q, 'M-14 -8L-5 -7M-16 -1L-5 -1M-17 6L-5 5M-16 12L-5 10M10 -7L16 -7M10 -1L18 -1M10 5L18 5M-10 -16L12 -16', GOLD, 1.9) });
    part(c, 'M-5 -3C-6 -11 -2 -15 4 -15C10 -14.6 12 -10 11 -3C10 2 7 5 4 6C0 5 -4 1.6 -5 -3Z', '#f0d090', { sh: 1.6, dark: '#a8703c' });
    fill(c, 'M-3.6 -7.4L2.4 -5.6L1.6 -3L-3 -4ZM10.4 -7.4L5.8 -5.6L6.4 -3L10 -4Z', '#1c1440'); line(c, 'M-4 -6L-7 -4M10.6 -6L12.6 -5M2.4 1.6Q4.4 2.4 6.4 1.2', '#1c1440', 1);
    eye(c, r, -0.4, -5.2, 1.7, '#ff6af0'); eye(c, r, 8, -5.2, 1.4, '#7be3ff');
    part(c, 'M2.4 5H6L5 12L4 14L3 12Z', GOLD, { sh: 0.7 });
    part(c, 'M-8 -14Q3 -19 13 -14L12.4 -18Q3 -23 -7.4 -18Z', GOLD, { sh: 1 }); crystal(c, 3, -18, 15, 2.8, 0, '#ff8bea'); crystal(c, -3, -18, 10, 2.2, -0.3, '#7be3ff'); crystal(c, 9, -18, 10, 2.2, 0.3, '#ffe07a');
    r.glow.push((k) => glow(k, 3, -26, 17, '#ff8bea', 0.55));
    c.restore();
  } else {
    const low = st === 'tortoise'; const lift = st === 'basilisk' ? 9 : 0;
    const n = tube(c, low ? [[10, -1, 8], [22, -4, 7], [30, -7, 6]] : [[14, -6, 10.6], [23, -15 - lift * 0.4, 9], [26 + w * 0.6, -25 - lift, 7.4]], col, { belly: 1, under: belly });
    if (!low && st !== 'salamander') sail(c, n, 1, n.length - 1, 6, -1, spine, dk);
    c.save(); c.translate(low ? 31 : 27 + w * 0.6, low ? -8 : -27 - lift); c.rotate(0.06 + r.w2 * 0.03); c.scale(low ? 0.8 : 0.96, low ? 0.8 : 0.96);
    if (st === 'basilisk') part(c, 'M6 -9L10 -22L3 -16L-1 -27L-5 -15L-14 -22L-11 -11L-20 -11L-9 -2Z', spine, { sh: 1.7, dark: dk, inside: (q) => line(q, 'M4 -9L8 -19M0 -9L-1 -24M-4 -8L-12 -19M-6 -5L-18 -10', dk, 1) });
    wyrmHead(c, r, col, st === 'salamander'
      ? { horns: 0, frill: '#ffc23a', frillDk: '#c0401c', crest: false, belly, eyeCol: '#fff27a' }
      : { horns: st === 'basilisk' || low ? 0 : 2, crest: st === 'drake' || st === 'thornback', frill: null, crestCol: spine, frillDk: dk, belly, eyeCol: st === 'basilisk' ? '#c8ff4a' : low ? '#ffd36b' : '#ffb02a', horn: st === 'thornback' ? '#8a78a8' : p.bone });
    if (st === 'basilisk') part(c, 'M2 6C0 12 3 16 6 17C8 13 7 9 7 6Z', spine, { sh: 0.9, dark: dk });
    if (low) part(c, 'M22 -6L30 -8L27 0L22 1Z', p.bone, { sh: 0.9 });
    if (st === 'drake') r.glow.push((k) => { flame(k, 27, 4, 4, 11, 5 + w * 2); glow(k, 27, 2, 12, '#ff8a2a', 0.5); });
    c.restore();
  }
}

/** Armoured crawlers: hermit crabs, reef crabs and stone beetles. */
function crab(c, r) {
  const { pal: p, info } = r;
  const v = r.w2; const w = r.w;
  const beetle = info.isBeetle; const rime = info.isRime;
  const col = beetle ? mix(p.hide, '#4a3a5a', 0.4) : rime ? '#6f9ed0' : r.el === 'earth' ? '#c07a4a' : '#e0705a';
  const legs = (k, y) => {
    for (const s of [-1, 1]) for (let i = 0; i < 3; i++) {
      const x = s * (14 + i * 6); const lift = Math.sin(r.p + i * 2 + (s > 0 ? 1 : 0)) * (r.moving ? 2 : 0.6);
      part(c, limbD(s * 10, 4 + y, x + s * 7, -3 + i * 3 + y + lift, 3, 2.2), dark(col, k), { sh: 1 }); part(c, limbD(x + s * 7, -3 + i * 3 + y + lift, x + s * 11, 20 - (2 - i) * 0.6, 2.2, 0.8), dark(col, k + 0.06), { sh: 0.9 });
    }
  };
  legs(0.2, 0);
  if (rime) {
    // Hermit's house of frozen glass
    for (const [x, y, h, q, a, k] of [[-16, -8, 27, 6, -0.6, '#a8d8f8'], [14, -10, 24, 5.6, 0.55, '#8fc4f0'], [-7, -12, 38, 7.4, -0.22, '#cfeeff'], [6, -12, 34, 7, 0.16, '#b4e2ff']]) crystal(c, x, y, h, q, a, k, { dark: '#4a7fc0' });
    r.glow.push((k) => glow(k, 0, -28, 34, '#a8e8ff', 0.45));
  } else if (!beetle) part(c, 'M-20 -4L-16 -14L-10 -9L-6 -19L0 -11L7 -19L10 -9L17 -14L20 -4Z', dark(col, 0.12), { sh: 1.4 });
  part(c, 'M-24 2C-24 -14 -12 -20 0 -20C13 -20 25 -14 25 2C20 12 -18 12 -24 2Z', col, {
    sh: 3.2, hi: 1, inside: (q) => {
      if (beetle) { line(q, 'M0 -21V10M-24 -4Q0 2 25 -4', dark(col, 0.6), 1.6); cracks(q, 'M-14 -12L-10 -6L-15 1M13 -12L10 -5L15 0', p, 1.2); } else for (const [x, y, s] of [[-13, -9, 2.6], [-5, -14, 2], [6, -13, 2.4], [15, -8, 2], [-2, -6, 1.6]]) fill(q, circleD(x, y, s), light(col, 0.5));
      fill(q, 'M-26 5Q0 13 26 5V16H-26Z', light(col, 0.55));
    },
  });
  if (beetle) {
    part(c, 'M-1 -8C-1 -17 6 -20 13 -18C20 -16 23 -9 22 -1C16 5 4 5 -1 -8Z', dark(col, 0.2), { sh: 1.8 });
    part(c, 'M10 -16C12 -28 20 -34 30 -34L26 -29L33 -25C25 -26 21 -20 19 -12Z', p.bone, { sh: 1.5, dark: dark(p.bone, 0.45) });
    eye(c, r, 9, -8, 2.2, p.core); eye(c, r, 17.4, -7, 1.8, p.core);
  } else for (const [x, h] of [[5, 9], [14, 8]]) { line(c, `M${x} -13V${-13 - h}`, INK, 3.2); line(c, `M${x} -13V${-13 - h}`, col, 1.8); part(c, circleD(x, -14 - h, 3), '#fff6d8', { sh: 0.8 }); fill(c, circleD(x + 0.8, -14 - h, 1.4), INK); }
  line(c, 'M4 2Q10 5.6 16 1.6', INK, 1.4); fill(c, 'M6 2.8L7.4 6L8.8 3.4ZM12 3.2L13.4 5.8L14.6 2.4Z', '#fff');
  // Pincers raised to guard
  const claw = (x, y, s, k, a) => {
    c.save(); c.translate(x, y); c.scale(s, 1); c.rotate(a + w * 0.05);
    part(c, 'M-6 5C-9 -5 -4 -14 5 -17C9 -18 13 -16 15 -13C10 -13 7 -11 6 -7C10 -10 15 -9 17 -6C16 1 9 8 2 9C-2 9 -5 8 -6 5Z', dark(rime ? '#8fc4f0' : col, k), { sh: 2.2, hi: 1, inside: (q) => line(q, 'M-3 3C-4 -5 0 -11 7 -14', light(col, 0.6), 1.4) });
    c.restore();
  };
  part(c, limbD(-18, 2, -29, -3, 3.4, 3), dark(col, 0.14), { sh: 1.1 }); claw(-31, -8 + v, -1, 0.14, -0.1);
  part(c, limbD(19, 4, 30, 0, 3.8, 3.2), col, { sh: 1.2 }); c.save(); c.translate(33, -5 - v); c.scale(1.2, 1.2); claw(0, 0, 1, 0, -0.1); c.restore();
}

/** Every archetype classifyEnemy() can name, keyed by `kind`. */
export const FOES = { golem, beast, spirit, knight, archon, boss, serpent, avian, sovereign, drake };
