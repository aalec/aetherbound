/** Combat VFX: elemental projectiles, blade arcs, staged reaction bursts, healing wisps, damage type. */
import { ELEMENTS } from '../../../src/data/elements.js';
import { INK, TAU, dark, fill, flame, gemD, glow, light, mix, rgba, rng, starD } from '../../../src/engine/artkit.js';

const out = (t) => 1 - Math.pow(1 - t, 3);
const seg = (k, a, b) => Math.max(0, Math.min(1, (k - a) / (b - a)));

const byColor = {};
for (const [id, e] of Object.entries(ELEMENTS)) byColor[e.color.toLowerCase()] = id;
Object.assign(byColor, { '#f97316': 'fire', '#ef4444': 'fire', '#eab308': 'earth', '#d97706': 'earth', '#2dd4bf': 'wind', '#facc15': 'light' });
const elementOf = (col) => byColor[col.toLowerCase()] || 'light';

/** One particle in the visual language of its element. */
function bit(ctx, el, x, y, r, col, rot, a = 1) {
  if (a <= 0 || r <= 0.2) return;
  ctx.save();
  ctx.globalAlpha *= a;
  ctx.translate(x, y);
  if (el === 'earth') {
    ctx.rotate(rot);
    fill(ctx, `M${-r} ${r * 0.3}L${-r * 0.5} ${-r * 0.9}L${r * 0.6} ${-r * 0.8}L${r} ${r * 0.2}L${r * 0.2} ${r}Z`, INK);
    ctx.scale(0.78, 0.78);
    fill(ctx, `M${-r} ${r * 0.3}L${-r * 0.5} ${-r * 0.9}L${r * 0.6} ${-r * 0.8}L${r} ${r * 0.2}L${r * 0.2} ${r}Z`, '#a5793f');
    fill(ctx, `M${-r} ${r * 0.3}L${-r * 0.5} ${-r * 0.9}L${r * 0.6} ${-r * 0.8}Z`, '#ffd98a');
  } else if (el === 'water') {
    ctx.rotate(rot);
    fill(ctx, `M0 ${-r * 1.7}C${r * 0.5} ${-r * 0.6} ${r} 0 ${r} ${r * 0.4}A${r} ${r} 0 0 1 ${-r} ${r * 0.4}C${-r} 0 ${-r * 0.5} ${-r * 0.6} 0 ${-r * 1.7}Z`, col);
    ctx.fillStyle = '#eafaff';
    ctx.beginPath(); ctx.arc(-r * 0.3, r * 0.2, r * 0.32, 0, TAU); ctx.fill();
  } else if (el === 'fire') {
    flame(ctx, 0, r, r * 0.8, r * 2.5, Math.sin(rot * 3) * r * 0.5);
  } else if (el === 'wind') {
    ctx.rotate(rot);
    fill(ctx, `M${-r * 1.7} 0Q0 ${-r * 1.4} ${r * 1.7} 0Q0 ${-r * 0.2} ${-r * 1.7} 0Z`, light(col, 0.5));
  } else {
    ctx.rotate(el === 'prism' ? rot : 0);
    fill(ctx, el === 'prism' ? gemD(0, 0, r * 0.6, r * 1.3) : starD(0, 0, r * 1.5, 0.24), light(col, 0.55));
  }
  ctx.restore();
}

function projectile(ctx, fx, a, b, k, s, time) {
  const col = fx.color;
  const el = elementOf(col);
  const arc = (el === 'earth' ? 62 : el === 'wind' ? 22 : 40) * s;
  const at = (t) => {
    const wob = el === 'wind' || el === 'prism' ? Math.sin(t * 13) * 7 * s : 0;
    return [a.x + (b.x - a.x) * t, a.y - 10 * s + (b.y - a.y) * t - Math.sin(t * Math.PI) * arc + wob];
  };
  // Wind-up flare at the caster
  if (k < 0.3) glow(ctx, a.x, a.y - 8 * s, 46 * s * (1 - k), col, 0.7 * (1 - k / 0.3));

  // Ribbon trail: a tapering body with a white-hot spine
  const N = 14;
  const t0 = Math.max(0, k - 0.42);
  for (const [w, c, al] of [[13, col, 0.35], [8, col, 0.85], [3.4, light(col, 0.85), 1]]) {
    ctx.fillStyle = c;
    ctx.globalAlpha = al;
    const L = []; const R = [];
    for (let i = 0; i <= N; i++) {
      const t = t0 + (k - t0) * (i / N);
      const [x, y] = at(t);
      const [x2, y2] = at(t + 0.01);
      const d = Math.hypot(x2 - x, y2 - y) || 1;
      const q = (w * s * (i / N)) / 2;
      L.push([x - (y2 - y) / d * q, y + (x2 - x) / d * q]);
      R.push([x + (y2 - y) / d * q, y - (x2 - x) / d * q]);
    }
    ctx.beginPath();
    L.concat(R.reverse()).forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  // Shed particles
  for (let i = 0; i < 9; i++) {
    const age = i / 9;
    const t = k - age * 0.4;
    if (t < 0) continue;
    const [x, y] = at(t);
    bit(ctx, el, x + Math.sin(i * 4.1) * 15 * s * age, y + Math.cos(i * 2.7) * 13 * s * age + age * age * 14 * s, (4.6 - age * 3) * s, col, time * 6 + i, 1 - age);
  }
  // Head
  const [x, y] = at(k);
  const [xb, yb] = at(Math.max(0, k - 0.02));
  const dir = Math.atan2(y - yb, x - xb);
  glow(ctx, x, y, 44 * s, col, 0.95);
  ctx.save();
  ctx.translate(x, y);
  if (el === 'earth') {
    bit(ctx, el, 0, 0, 13 * s, col, time * 9);
  } else if (el === 'wind') {
    ctx.rotate(time * 17);
    for (let i = 0; i < 3; i++) {
      ctx.rotate(TAU / 3);
      fill(ctx, `M0 0C${5 * s} ${-14 * s} ${16 * s} ${-14 * s} ${21 * s} ${-4 * s}C${14 * s} ${-8 * s} ${8 * s} ${-6 * s} 0 0Z`, i ? light(col, 0.7) : '#ffffff');
    }
  } else if (el === 'prism' || el === 'light' || el === 'aether') {
    ctx.rotate(time * 5);
    fill(ctx, starD(0, 0, 19 * s, 0.28), col);
    fill(ctx, starD(0, 0, 12 * s, 0.34, 4, 0.78), '#8fe6ff');
    fill(ctx, starD(0, 0, 10 * s, 0.4), '#ffffff');
  } else {
    ctx.rotate(dir);
    const q = 10 * s;
    fill(ctx, `M${-q * 2.6} 0C${-q} ${-q * 0.7} ${-q * 0.6} ${-q} 0 ${-q}A${q} ${q} 0 0 1 0 ${q}C${-q * 0.6} ${q} ${-q} ${q * 0.7} ${-q * 2.6} 0Z`, el === 'fire' ? '#f2541b' : '#1f8fdc');
    ctx.scale(0.7, 0.7);
    fill(ctx, `M${-q * 2.6} 0C${-q} ${-q * 0.7} ${-q * 0.6} ${-q} 0 ${-q}A${q} ${q} 0 0 1 0 ${q}C${-q * 0.6} ${q} ${-q} ${q * 0.7} ${-q * 2.6} 0Z`, light(col, 0.35));
    ctx.scale(0.55, 0.55);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(q * 0.1, 0, q, 0, TAU); ctx.fill();
  }
  ctx.restore();
  // Impact flash
  const h = seg(k, 0.84, 1);
  if (h > 0) {
    glow(ctx, b.x, b.y - 10 * s, 64 * s * h, col, 0.9);
    ctx.globalAlpha = h;
    fill(ctx, starD(b.x, b.y - 10 * s, 40 * s * h, 0.16, 6, 0.3), '#ffffff');
    ctx.globalAlpha = 1;
  }
}

/** Crescent swept between angles a0..a1, thickest in the middle. */
function crescent(ctx, r, a0, a1, w) {
  const n = 18;
  ctx.beginPath();
  for (let i = 0; i <= n; i++) { const a = a0 + (a1 - a0) * i / n; ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
  for (let i = n; i >= 0; i--) { const a = a0 + (a1 - a0) * i / n; const q = r - w * Math.sin((i / n) * Math.PI); ctx.lineTo(Math.cos(a) * q, Math.sin(a) * q); }
  ctx.closePath();
  ctx.fill();
}

function slash(ctx, fx, p, k, s, time) {
  const col = fx.color;
  const el = elementOf(col);
  const sweep = out(seg(k, 0, 0.42));
  const fade = 1 - seg(k, 0.45, 1);
  const y = p.y - 8 * s;
  glow(ctx, p.x, y, 62 * s, col, 0.75 * fade);
  ctx.save();
  ctx.translate(p.x, y);
  ctx.globalAlpha = fade;
  for (const [rot, delay, R] of [[-0.75, 0, 46], [2.2, 0.16, 38]]) {
    const q = out(seg(k, delay, delay + 0.4));
    if (q <= 0) continue;
    ctx.save();
    ctx.rotate(rot);
    ctx.translate(-R * 0.55 * s, 0);
    ctx.scale(1, 1.25);
    const a0 = -1.25 + seg(k, 0.4, 1) * 1.1;
    const a1 = -1.25 + 2.5 * q;
    if (a1 > a0) {
      ctx.fillStyle = dark(col, 0.5); crescent(ctx, (R + 3) * s, a0 - 0.05, a1 + 0.05, 23 * s);
      ctx.fillStyle = col; crescent(ctx, R * s, a0, a1, 17 * s);
      ctx.fillStyle = light(col, 0.6); crescent(ctx, R * s, a0, a1, 10 * s);
      ctx.fillStyle = '#ffffff'; crescent(ctx, (R - 0.6) * s, a0, a1, 4.6 * s);
    }
    ctx.restore();
  }
  // Cut star at the point of contact
  if (k < 0.4) fill(ctx, starD(0, 0, 34 * s * Math.sin(k / 0.4 * Math.PI), 0.1, 4, 0.5), '#ffffff');
  ctx.restore();
  for (let i = 0; i < 12; i++) {
    const a = i * 2.4 - 0.6;
    const d = (12 + sweep * (24 + (i % 4) * 10)) * s;
    bit(ctx, el, p.x + Math.cos(a) * d, y + Math.sin(a) * d * 0.8 + k * k * 24 * s, (5 - k * 3.4) * s, col, time * 8 + i, fade);
  }
}

function ring(ctx, fx, p, k, s, time) {
  const col = fx.color;
  const e = out(k);
  const fy = p.y + 20 * s;
  const fade = 1 - seg(k, 0.35, 1);
  const label = fx.label || '';
  const warding = label === 'SHIELD' || label === 'BRACE' || label === 'INTERRUPTED';
  for (const [d, w] of [[0, 5], [0.16, 2.4]]) {
    const r = (14 + out(seg(k, d, 1)) * (fx.radius || 46)) * s;
    ctx.globalAlpha = fade * 0.5;
    ctx.strokeStyle = INK;
    ctx.lineWidth = (w + 2) * s;
    ctx.beginPath(); ctx.ellipse(p.x, fy, r, r * 0.37, 0, 0, TAU); ctx.stroke();
    ctx.globalAlpha = fade;
    ctx.strokeStyle = w > 3 ? col : '#ffffff';
    ctx.lineWidth = w * s * (1 - k * 0.7);
    ctx.stroke();
  }
  // Curtain of light standing on the ring
  const R = (14 + e * 34) * s;
  const g = ctx.createLinearGradient(0, fy, 0, fy - 58 * s);
  g.addColorStop(0, rgba(col, 0.42)); g.addColorStop(1, rgba(col, 0));
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.ellipse(p.x, fy, R, R * 0.37, 0, 0, Math.PI); ctx.lineTo(p.x - R, fy - 58 * s); ctx.ellipse(p.x, fy - 58 * s, R, R * 0.37, 0, Math.PI, 0, true); ctx.closePath(); ctx.fill();
  if (warding) {
    // Faceted barrier snapping into place (or shattering)
    const broken = label === 'INTERRUPTED';
    const c = broken ? '#8fdcff' : '#6fd6ff';
    const q = 36 * s * (broken ? 1 : 0.7 + 0.3 * out(seg(k, 0, 0.35)));
    for (let i = 0; i < 8; i++) {
      const a0 = (i / 8) * TAU; const a1 = ((i + 1) / 8) * TAU; const am = (a0 + a1) / 2;
      const push = broken ? e * 44 * s : 0;
      ctx.save();
      ctx.translate(p.x + Math.cos(am) * push, p.y - 8 * s + Math.sin(am) * push + (broken ? k * k * 26 * s : 0));
      if (broken) ctx.rotate(k * (i % 2 ? 2 : -2));
      ctx.beginPath(); ctx.moveTo(Math.cos(am) * q * 0.36, Math.sin(am) * q * 0.36);
      ctx.lineTo(Math.cos(a0) * q, Math.sin(a0) * q); ctx.lineTo(Math.cos(a1) * q, Math.sin(a1) * q); ctx.closePath();
      ctx.fillStyle = rgba(i % 3 ? c : '#ffffff', 0.34); ctx.fill();
      ctx.strokeStyle = '#eafbff'; ctx.lineWidth = 1.6 * s; ctx.stroke();
      ctx.restore();
    }
  } else if (label.startsWith('+')) {
    for (let i = 0; i < 4; i++) {
      const x = p.x + [-21, 21, -9, 11][i] * s; const y = p.y + (8 - ((k * 1.3 + i * 0.19) % 1) * 54) * s;
      fill(ctx, `M${x - 7 * s} ${y + 5 * s}L${x} ${y - 5 * s}L${x + 7 * s} ${y + 5 * s}L${x + 7 * s} ${y + 10 * s}L${x} ${y}L${x - 7 * s} ${y + 10 * s}Z`, i % 2 ? '#ffffff' : light(col, 0.3));
    }
  }
  const el = elementOf(col);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU + 0.3;
    bit(ctx, el, p.x + Math.cos(a) * R, fy + Math.sin(a) * R * 0.37 - e * (18 + (i % 3) * 14) * s, 3.4 * s * (1 - k * 0.5), col, time * 5 + i, fade);
  }
  ctx.globalAlpha = 1;
}

function burst(ctx, fx, p, k, s, time) {
  const col = fx.color;
  const el = elementOf(col);
  const x = p.x; const y = p.y - 8 * s;
  const e = out(k);
  const fade = 1 - seg(k, 0.55, 1);
  // 1. Implosion lines gather, then 2. a flash
  const pre = seg(k, 0, 0.14);
  if (pre < 1) {
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2 * s;
    for (let i = 0; i < 12; i++) { const a = i * TAU / 12; const r = (80 - pre * 60) * s; ctx.beginPath(); ctx.moveTo(x + Math.cos(a) * r, y + Math.sin(a) * r); ctx.lineTo(x + Math.cos(a) * (r + 16 * s), y + Math.sin(a) * (r + 16 * s)); ctx.stroke(); }
  }
  glow(ctx, x, y, (60 + e * 60) * s, col, fade);
  // 3. Scorched ground ring and shockwaves
  for (const [d, w, c, q] of [[0.06, 9, col, 88], [0.14, 4, '#ffffff', 74], [0.24, 3, light(col, 0.4), 104]]) {
    const t = out(seg(k, d, 1));
    if (t <= 0) continue;
    ctx.globalAlpha = 1 - t;
    ctx.strokeStyle = c; ctx.lineWidth = w * s * (1 - t * 0.7);
    ctx.beginPath(); ctx.ellipse(x, p.y + 18 * s, q * t * s, q * t * 0.38 * s, 0, 0, TAU); ctx.stroke();
    ctx.beginPath(); ctx.arc(x, y, q * 0.72 * t * s, 0, TAU); ctx.stroke();
  }
  // 4. Rolling cloud lobes, inked then coloured
  const lobes = Array.from({ length: 9 }, (_, i) => {
    const a = i * 2.399 + 0.4; const d = (4 + e * (17 + (i % 3) * 11)) * s;
    return [x + Math.cos(a) * d, y + Math.sin(a) * d * 0.8 - k * 12 * s, (23 - (i % 3) * 4) * s * Math.sin(Math.min(1, k * 3.2) * Math.PI / 2) * (1 - seg(k, 0.5, 1) * 0.8)];
  });
  ctx.globalAlpha = 1 - seg(k, 0.42, 0.9);
  for (const [g, c] of [[2.4, dark(col, 0.72)], [0, mix(col, '#7a1f4a', 0.22)], [-4, col], [-9, light(col, 0.7)]]) {
    ctx.fillStyle = c;
    for (const [lx, ly, r] of lobes) if (r + g * s > 0.5) { ctx.beginPath(); ctx.arc(lx + Math.min(0, g) * 0.3 * s, ly + Math.min(0, g) * 0.4 * s, r + g * s, 0, TAU); ctx.fill(); }
  }
  // 5. Core star
  const st = Math.sin(seg(k, 0.04, 0.5) * Math.PI);
  if (st > 0) {
    ctx.globalAlpha = 1;
    fill(ctx, starD(x, y, 74 * s * st, 0.16, 8, k * 0.6), light(col, 0.5));
    fill(ctx, starD(x, y, 50 * s * st, 0.24, 8, k * 0.6 + 0.2), '#ffffff');
  }
  // 6. Debris in the element's own shape, with gravity
  const r = rng(17);
  for (let i = 0; i < 20; i++) {
    const a = r() * TAU; const v = (36 + r() * 62) * s;
    bit(ctx, el, x + Math.cos(a) * v * e, y + Math.sin(a) * v * e * 0.85 + k * k * 34 * s, (3 + r() * 4.6) * s * (1 - k * 0.55), i % 4 ? col : light(col, 0.6), time * 7 + i, fade);
  }
  ctx.globalAlpha = 1;
}

function heal(ctx, fx, p, k, s, time) {
  const col = fx.color;
  const fade = Math.sin(Math.min(1, k * 4) * Math.PI / 2) * (1 - seg(k, 0.62, 1));
  const fy = p.y + 20 * s;
  const g = ctx.createLinearGradient(0, fy, 0, fy - 92 * s);
  g.addColorStop(0, rgba(col, 0.55 * fade)); g.addColorStop(0.6, rgba(col, 0.2 * fade)); g.addColorStop(1, rgba(col, 0));
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.ellipse(p.x, fy, 27 * s, 9 * s, 0, 0, Math.PI); ctx.lineTo(p.x - 20 * s, fy - 92 * s); ctx.lineTo(p.x + 20 * s, fy - 92 * s); ctx.closePath(); ctx.fill();
  ctx.globalAlpha = fade;
  ctx.strokeStyle = light(col, 0.5); ctx.lineWidth = 2 * s;
  ctx.beginPath(); ctx.ellipse(p.x, fy, (20 + k * 16) * s, (7 + k * 6) * s, 0, 0, TAU); ctx.stroke();
  // Twin wisps spiral up the body
  for (const ph of [0, Math.PI]) {
    for (let i = 0; i < 12; i++) {
      const t = k * 1.25 - i * 0.03;
      if (t < 0 || t > 1.1) continue;
      const a = t * 9 + ph;
      const x = p.x + Math.cos(a) * 25 * s * (1 - t * 0.35); const y = fy - t * 74 * s + Math.sin(a) * 7 * s;
      ctx.globalAlpha = fade * (1 - i / 12);
      if (!i) glow(ctx, x, y, 17 * s, col, 0.9 * fade);
      ctx.fillStyle = i ? light(col, 0.4) : '#ffffff';
      ctx.beginPath(); ctx.arc(x, y, (4.2 - i * 0.3) * s, 0, TAU); ctx.fill();
    }
  }
  for (let i = 0; i < 7; i++) {
    const t = (k * 1.1 + i * 0.137) % 1;
    const x = p.x + Math.sin(i * 2.3 + time) * 24 * s; const y = fy - t * 70 * s; const q = (i % 3 ? 3.4 : 5.4) * s;
    ctx.globalAlpha = fade * Math.sin(t * Math.PI);
    fill(ctx, `M${x - q * 0.34} ${y - q}H${x + q * 0.34}V${y - q * 0.34}H${x + q}V${y + q * 0.34}H${x + q * 0.34}V${y + q}H${x - q * 0.34}V${y + q * 0.34}H${x - q}V${y - q * 0.34}H${x - q * 0.34}Z`, i % 2 ? '#ffffff' : light(col, 0.35));
  }
  ctx.globalAlpha = 1;
}

const FLOATER_POP = 1.24;

/** Font size of a floater, its line height when stacked, and how far its ink reaches above the baseline at full pop. */
export function floaterMetrics(fx, s) {
  const size = Math.round((fx.big ? 21 : 16) * Math.max(0.82, s));
  return { size, step: size * 0.74 + 4, ascent: size * 0.74 * FLOATER_POP + 3 };
}

/** Combat text with its baseline at p.y. battleRenderer.js decides where that is. */
function floater(ctx, fx, p, k, s, W) {
  const pop = k < 0.12 ? 0.5 + (k / 0.12) * (FLOATER_POP - 0.5) : k < 0.26 ? FLOATER_POP - ((k - 0.12) / 0.14) * (FLOATER_POP - 1) : 1;
  const col = fx.color || '#ffffff';
  const { size } = floaterMetrics(fx, s);
  ctx.save();
  ctx.font = `900 ${size}px "Avenir Next", system-ui, sans-serif`;
  // Long text shrinks to the room its column has, so it never reads as the neighbor's
  const textW = ctx.measureText(fx.text).width;
  const fit = Math.min(1, (fx.maxW || Infinity) / textW);
  const half = (textW * fit) / 2 + 6;
  const sway = fx.maxW ? Math.max(0, (fx.maxW - textW) / 2) : Infinity;
  const ox = Math.max(-sway, Math.min(sway, (fx.ox || 0) * s));
  const x = Math.max(half, Math.min(W - half, p.x + ox));
  ctx.translate(x, p.y);
  ctx.globalAlpha = k > 0.74 ? 1 - (k - 0.74) / 0.26 : 1;
  if (fx.big) glow(ctx, 0, -size * 0.35, size * 2.6, col, 0.45);
  ctx.scale(pop * fit, pop * fit);
  ctx.textAlign = 'center';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = INK;
  ctx.lineWidth = fx.big ? 6.5 : 5;
  ctx.strokeText(fx.text, 0, 1.4);
  const g = ctx.createLinearGradient(0, -size * 0.8, 0, size * 0.1);
  g.addColorStop(0, '#ffffff');
  g.addColorStop(0.42, mix(col, '#ffffff', 0.35));
  g.addColorStop(1, col);
  ctx.fillStyle = g;
  ctx.fillText(fx.text, 0, 0);
  ctx.restore();
}

export function drawBattleFx(ctx, battle, pos, s, time, W) {
  const kOf = (fx) => Math.max(0, Math.min(1, fx.dur > 0 ? fx.t / fx.dur : 0));
  for (const raw of battle.fx) {
    if (raw.type === 'floater') continue;
    const fx = raw.color?.length === 7 ? raw : { ...raw, color: '#facc15' };
    const k = kOf(fx);
    const p = pos[fx.uid || fx.toUid || fx.targetUid];
    ctx.save();
    if (fx.type === 'projectile') {
      const a = pos[fx.fromUid];
      const b = pos[fx.toUid];
      if (a && b) projectile(ctx, fx, a, b, k, s, time);
    } else if (p) {
      if (fx.type === 'slash') slash(ctx, fx, p, k, s, time);
      else if (fx.type === 'ring') ring(ctx, fx, p, k, s, time);
      else if (fx.type === 'reaction_burst') burst(ctx, fx, p, k, s, time);
      else if (fx.type === 'heal_spark') heal(ctx, fx, p, k, s, time);
    }
    ctx.restore();
  }
  // Numbers last so they always read
  for (const raw of battle.fx) {
    if (raw.type !== 'floater' || !pos[raw.uid]) continue;
    floater(ctx, raw.color?.length === 7 ? raw : { ...raw, color: '#ffffff' }, pos[raw.uid], kOf(raw), s, W);
  }
}
