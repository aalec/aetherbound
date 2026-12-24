/**
 * Aetherbound art kit: shared colour ramps, inked cel-shading, procedural noise,
 * and offscreen-canvas helpers used by the sprite, world and battle renderers.
 *
 * Light always comes from the upper-left. Shadows lean violet, highlights lean warm.
 */
export const INK = '#17101f';
export const GOLD = '#f0b941';
export const GOLD_LT = '#ffe9a3';
export const GOLD_DK = '#94591a';
export const SERIF = '"Iowan Old Style", "Palatino Linotype", Palatino, "Book Antiqua", Georgia, serif';
export const TAU = Math.PI * 2;

// --- Colour -----------------------------------------------------------------
const rgbCache = new Map();
export function rgb(hex) {
  let v = rgbCache.get(hex);
  if (!v) {
    let h = hex.slice(1);
    if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
    const n = parseInt(h.slice(0, 6), 16);
    v = [(n >> 16) & 255, (n >> 8) & 255, n & 255];
    rgbCache.set(hex, v);
  }
  return v;
}
export function mix(a, b, t) {
  const A = rgb(a);
  const B = rgb(b);
  let out = '#';
  for (let i = 0; i < 3; i++) out += Math.round(A[i] + (B[i] - A[i]) * t).toString(16).padStart(2, '0');
  return out;
}
export const light = (c, t = 0.35) => mix(c, '#fff3cf', t);
export const dark = (c, t = 0.4) => mix(c, '#1c1140', t);
export function rgba(hex, a) {
  const [r, g, b] = rgb(hex);
  return `rgba(${r},${g},${b},${a})`;
}

// --- Deterministic randomness & noise ----------------------------------------
export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const NOISE = (() => {
  const r = rng(90210);
  const t = new Float32Array(65536);
  for (let i = 0; i < t.length; i++) t[i] = r();
  return t;
})();
/** Smooth value noise in 0..1. Tiles every `wrap` lattice cells (max 256). */
export function noise(x, y, wrap = 256) {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const xf = x - xi;
  const yf = y - yi;
  const u = xf * xf * (3 - 2 * xf);
  const v = yf * yf * (3 - 2 * yf);
  const x0 = ((xi % wrap) + wrap) % wrap;
  const y0 = (((yi % wrap) + wrap) % wrap) << 8;
  const x1 = (x0 + 1) % wrap;
  const y1 = (((yi + 1) % wrap + wrap) % wrap) << 8;
  const a = NOISE[y0 + x0];
  const b = NOISE[y0 + x1];
  const c = NOISE[y1 + x0];
  const d = NOISE[y1 + x1];
  return a + (b - a) * u + (c - a + (a - b - c + d) * u) * v;
}
export function fbm(x, y, oct = 3) {
  let s = 0;
  let amp = 0.5;
  let n = 0;
  for (let i = 0; i < oct; i++) {
    s += noise(x, y) * amp;
    n += amp;
    amp *= 0.5;
    x = x * 2.03 + 17.1;
    y = y * 2.03 + 9.7;
  }
  return s / n;
}

// --- Offscreen canvases --------------------------------------------------------
export function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.ceil(w));
  c.height = Math.max(1, Math.ceil(h));
  return c;
}
/** Device pixels per unit under the context's current transform. */
export function pixelScale(ctx) {
  const m = ctx.getTransform();
  return Math.hypot(m.a, m.b) || 1;
}

// --- Inked cel-shaded shapes -----------------------------------------------------
const FAR = 3000;
/**
 * Fill a closed SVG path with a three-tone cel ramp and ink its edge.
 * sh: shadow crescent offset, hi: highlight crescent offset, ink: line width,
 * inside(ctx): extra detail clipped to the shape and drawn below the ink line.
 */
export function part(ctx, d, color, o = {}) {
  const path = typeof d === 'string' ? new Path2D(d) : d;
  const { sh = 1.5, hi = 0.6, ink = 0.85, inside = null } = o;
  ctx.save();
  ctx.clip(path);
  ctx.fillStyle = sh ? (o.dark || dark(color, 0.42)) : color;
  ctx.fillRect(-FAR, -FAR, FAR * 2, FAR * 2);
  if (sh) {
    ctx.translate(-sh, -sh);
    ctx.fillStyle = color;
    ctx.fill(path);
    ctx.translate(sh, sh);
  }
  if (inside) {
    ctx.save();
    inside(ctx);
    ctx.restore();
  }
  if (hi) {
    const inv = new Path2D();
    inv.rect(-FAR, -FAR, FAR * 2, FAR * 2);
    inv.addPath(path, { e: hi, f: hi });
    ctx.clip(inv, 'evenodd');
    ctx.fillStyle = o.light || light(color, 0.45);
    ctx.globalAlpha *= o.hiA ?? 0.85;
    ctx.fillRect(-FAR, -FAR, FAR * 2, FAR * 2);
  }
  ctx.restore();
  if (ink) {
    ctx.strokeStyle = o.inkCol || INK;
    ctx.lineWidth = ink;
    ctx.lineJoin = 'round';
    ctx.stroke(path);
  }
  return path;
}

export function line(ctx, d, color, w = 0.8) {
  ctx.strokeStyle = color;
  ctx.lineWidth = w;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.stroke(new Path2D(d));
}

export function fill(ctx, d, color) {
  ctx.fillStyle = color;
  ctx.fill(new Path2D(d));
}

export const circleD = (x, y, r, ry = r) =>
  `M${x - r} ${y}a${r} ${ry} 0 1 0 ${r * 2} 0a${r} ${ry} 0 1 0 ${-r * 2} 0Z`;
export const gemD = (x, y, rx, ry = rx) => `M${x} ${y - ry}L${x + rx} ${y}L${x} ${y + ry}L${x - rx} ${y}Z`;
export function starD(x, y, r, inner = 0.3, pts = 4, rot = 0) {
  let s = '';
  for (let i = 0; i < pts * 2; i++) {
    const a = rot - Math.PI / 2 + (i * Math.PI) / pts;
    const q = i % 2 ? r * inner : r;
    s += `${i ? 'L' : 'M'}${(x + Math.cos(a) * q).toFixed(2)} ${(y + Math.sin(a) * q).toFixed(2)}`;
  }
  return `${s}Z`;
}
/** Tapered capsule between two points. */
export function limbD(x1, y1, x2, y2, w1, w2) {
  const a = Math.atan2(y2 - y1, x2 - x1);
  const nx = -Math.sin(a);
  const ny = Math.cos(a);
  return `M${x1 + nx * w1} ${y1 + ny * w1}L${x2 + nx * w2} ${y2 + ny * w2}`
    + `A${w2} ${w2} 0 0 0 ${x2 - nx * w2} ${y2 - ny * w2}`
    + `L${x1 - nx * w1} ${y1 - ny * w1}A${w1} ${w1} 0 0 0 ${x1 + nx * w1} ${y1 + ny * w1}Z`;
}
/** Three-tongued flame rooted at (x, y), `lean` sways the tips. */
export function flameD(x, y, w, h, lean = 0) {
  return `M${x} ${y}C${x - w * 1.15} ${y - h * 0.05} ${x - w} ${y - h * 0.4} ${x - w * 0.62 + lean * 0.5} ${y - h * 0.68}`
    + `C${x - w * 0.5} ${y - h * 0.5} ${x - w * 0.3} ${y - h * 0.5} ${x - w * 0.2} ${y - h * 0.55}`
    + `C${x - w * 0.25} ${y - h * 0.8} ${x + lean * 0.7} ${y - h * 0.86} ${x + w * 0.12 + lean} ${y - h}`
    + `C${x + w * 0.2} ${y - h * 0.72} ${x + w * 0.42} ${y - h * 0.62} ${x + w * 0.46} ${y - h * 0.46}`
    + `C${x + w * 0.62} ${y - h * 0.5} ${x + w * 0.66 + lean * 0.4} ${y - h * 0.6} ${x + w * 0.74 + lean * 0.5} ${y - h * 0.68}`
    + `C${x + w * 1.05} ${y - h * 0.36} ${x + w * 1.1} ${y - h * 0.04} ${x} ${y}Z`;
}
export function flame(ctx, x, y, w, h, lean, outer = '#f2541b', mid = '#ffa02e', core = '#fff2b0') {
  fill(ctx, flameD(x, y, w, h, lean), outer);
  fill(ctx, flameD(x + w * 0.04, y - h * 0.03, w * 0.68, h * 0.7, lean * 0.7), mid);
  fill(ctx, flameD(x + w * 0.04, y - h * 0.05, w * 0.36, h * 0.4, lean * 0.4), core);
}

/** Additive soft light. */
export function glow(ctx, x, y, r, color, a = 0.6) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, rgba(color, a));
  g.addColorStop(0.35, rgba(color, a * 0.42));
  g.addColorStop(1, rgba(color, 0));
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.fillStyle = g;
  ctx.fillRect(x - r, y - r, r * 2, r * 2);
  ctx.restore();
}

/** Contour ink, rim light from the upper-left, and a soft darkening toward the feet. */
export function finishSprite(canvas, ppu, baseY, rim, { rimA = 0.62, ink = 0.85, shade = 0.34, top = 20, bottom = 22 } = {}) {
  const w = canvas.width;
  const h = canvas.height;
  const ctx = canvas.getContext('2d');
  ctx.setTransform(1, 0, 0, 1, 0, 0);

  const edge = makeCanvas(w, h);
  const e = edge.getContext('2d');
  e.drawImage(canvas, 0, 0);
  e.globalCompositeOperation = 'source-in';
  e.fillStyle = rim;
  e.fillRect(0, 0, w, h);
  e.globalCompositeOperation = 'destination-out';
  e.drawImage(canvas, ppu * 1.15, ppu * 0.95);

  ctx.globalCompositeOperation = 'source-atop';
  const g = ctx.createLinearGradient(0, (baseY - top) * ppu, 0, (baseY + bottom) * ppu);
  g.addColorStop(0, 'rgba(255,240,205,.10)');
  g.addColorStop(0.45, 'rgba(30,14,60,0)');
  g.addColorStop(1, `rgba(30,14,60,${shade})`);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  ctx.globalAlpha = rimA;
  ctx.drawImage(edge, 0, 0);
  ctx.globalAlpha = 1;

  e.globalCompositeOperation = 'copy';
  e.drawImage(canvas, 0, 0);
  e.globalCompositeOperation = 'source-in';
  e.fillStyle = INK;
  e.fillRect(0, 0, w, h);
  ctx.globalCompositeOperation = 'destination-over';
  const o = Math.max(0.8, ppu * ink);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * TAU;
    ctx.drawImage(edge, Math.cos(a) * o, Math.sin(a) * o);
  }
  ctx.globalCompositeOperation = 'source-over';
  return canvas;
}
