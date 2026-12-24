/**
 * Battle backdrops: one painted stage per biome, cached at the current viewport
 * size, plus a light animated pass (clouds, sails, lava, prisms, motes) on top.
 */
import { GOLD, INK, TAU, circleD, fbm, fill, gemD, glow, light, line, makeCanvas, mix, noise, part, pixelScale, rgba, rng, starD } from './artkit.js';
import { DECOR, shadow, sprite, treeSprites, put } from './worldProps.js';
import { GROUND, stampSet, surfacePattern } from './worldTerrain.js';

export const ARENA = {
  meadow: {
    sky: ['#3a78c2', '#7fb9e6', '#c9e2dc', '#ffe7b0'], sun: [0.7, 0.42, 0.1, '#fff3c4'], cloud: ['#ffffff', '#b9c8e6'],
    ridges: [['hill', '#9cc0d6', 0.2, 3], ['hill', '#6fa39f', 0.13, 5], ['hill', '#4f8f62', 0.07, 7]],
    haze: '#ffeec0', mote: ['#fff6b0', '#ffc8dc', '#ffffff'], mode: 'petal', grid: '#f4ffc0',
  },
  quarry: {
    sky: ['#46588c', '#a48a94', '#e8b483', '#ffe2a4'], sun: [0.3, 0.56, 0.085, '#fff0c0'], cloud: ['#ffe9cf', '#b58d8c'],
    ridges: [['mesa', '#c59c86', 0.27, 4], ['mesa', '#a37a63', 0.17, 6], ['mesa', '#7b5a4a', 0.08, 9]],
    haze: '#ffdca0', mote: ['#ffe9b8', '#e8c890'], mode: 'dust', grid: '#ffe7b4',
  },
  gale: {
    sky: ['#256a96', '#5cb3bf', '#aee3cb', '#f0fbd2'], sun: [0.52, 0.5, 0.08, '#ffffff'], cloud: ['#ffffff', '#9ed2cf'],
    ridges: [['peak', '#a0d6cf', 0.3, 4], ['peak', '#6fb2a9', 0.19, 6], ['hill', '#468a7b', 0.07, 7]],
    haze: '#eafbd8', mote: ['#d8ffe4', '#a9d86a', '#7fc99a'], mode: 'wind', grid: '#dcffe6',
  },
  river: {
    sky: ['#2658a6', '#5aa4dc', '#a6dcea', '#ecf8e2'], sun: [0.24, 0.42, 0.09, '#ffffff'], cloud: ['#ffffff', '#a3c6e8'],
    ridges: [['peak', '#9fcbe0', 0.27, 3], ['hill', '#69a4bd', 0.15, 5], ['hill', '#3f8280', 0.05, 8]],
    haze: '#dff6f4', mote: ['#d5f7ff', '#ffffff', '#a8ecff'], mode: 'dust', grid: '#d8fbff',
  },
  ember: {
    sky: ['#1f1030', '#5a1f3a', '#b8402f', '#ffa450'], stars: 0.5, cloud: ['#7a3a48', '#2c1530'],
    ridges: [['peak', '#8c3a40', 0.24, 5], ['peak', '#5c2734', 0.15, 7], ['mesa', '#371826', 0.07, 10]],
    haze: '#ff9a4c', mote: ['#ff7a2a', '#ffc04a'], mode: 'ember', grid: '#ff9a50',
  },
  ruins: {
    sky: ['#150e38', '#3a2580', '#8d4fb8', '#f5a8d2'], stars: 1, cloud: ['#b98fe0', '#54379a'],
    ridges: [['peak', '#8a64bd', 0.24, 4], ['mesa', '#5f4397', 0.14, 6], ['hill', '#3e2c70', 0.05, 8]],
    haze: '#ffb8e6', mote: ['#ff9df0', '#8fe6ff', '#ffe9a0'], mode: 'prism', grid: '#f0c8ff',
  },
};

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
  return n * 1.1;
}

function ridge(c, W, hz, H, [style, col, height, freq], seed, haze) {
  const top = (x) => hz - H * height * ridgeY(style, x / Math.max(W, 620), freq, seed) - H * 0.012;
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
  if (id === 'meadow') {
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

function paint(cv, id, W, H, hz, s, ppu) {
  const c = cv.getContext('2d');
  const A = ARENA[id];
  const G = GROUND[id];
  const u = Math.max(0.5, Math.min(1.15, hz / 190));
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
  A.ridges.forEach((rd, i) => {
    ridge(c, W, hz, H, rd, 11 + i * 13 + id.length, A.haze);
    if (i === 1) landmark(c, id, W, hz, H, u);
    const g = c.createLinearGradient(0, hz - H * 0.16, 0, hz + 8);
    g.addColorStop(0, rgba(A.haze, 0));
    g.addColorStop(1, rgba(A.haze, 0.34 - i * 0.07));
    c.fillStyle = g;
    c.fillRect(-PAD, hz - H * 0.16, W + PAD * 2, H * 0.16 + 12);
  });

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
  if (id === 'river' || id === 'ember') {
    // A channel of water / lava lies along the far edge
    const y0 = hz + 1; const y1 = hz + gh * 0.075;
    c.fillStyle = id === 'river' ? '#4ba6d4' : '#d8401c';
    c.beginPath(); c.moveTo(-PAD, y0);
    c.lineTo(W + PAD, y0);
    for (let x = W + PAD; x >= -PAD; x -= 10) c.lineTo(x, y1 + (noise(x / 60, 5) - 0.5) * 9);
    c.fill();
    c.strokeStyle = id === 'river' ? '#e8fbff' : '#2a141e'; c.lineWidth = 3; c.stroke();
  }

  // The dueling ground: a worn, stone-edged clearing
  const cx = W / 2; const cy = hz + gh * 0.54;
  const soil = { meadow: '#c9b074', quarry: '#cfb489', gale: '#a9c39a', river: '#a8b48c', ember: '#7a5148', ruins: '#8a7cb4' }[id];
  for (const [k, a] of [[1.08, 0.16], [1, 0.2], [0.86, 0.2], [0.68, 0.16]]) {
    c.fillStyle = rgba(soil, a);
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

  // Ground cover shared with the overworld, scaled by depth
  const set = stampSet(id, 2);
  const items = [];
  const count = Math.round(Math.min(330, W * gh / 1300));
  for (let i = 0; i < count; i++) {
    const v = 0.03 + Math.pow(r(), 1.15) * 0.95;
    const x = r() * W;
    const e = Math.hypot((x - cx) / (W * 0.47), (hz + v * gh - cy) / (gh * 0.46));
    if (e < 0.9 && r() < 0.55) continue;
    items.push([x, hz + v * gh, (0.5 + v * 0.75) * Math.max(0.72, s), r(), r()]);
  }
  items.sort((a, b) => a[1] - b[1]);
  for (const [x, y, k, p, q] of items) {
    const t = p * set.total;
    const st = set.find((z) => t <= z.upto) || set[0];
    c.drawImage(st.imgs[(q * st.imgs.length) | 0], x - 24 * k, y - 27 * k, 48 * k, 40 * k);
  }

  // Scenery ringing the clearing
  const deco = (kind, x, y, k, v = 0) => {
    const d = DECOR[kind];
    const sp = sprite(`${kind}${v}`, d.box, 2, (z) => d.draw(z, rng(v * 7 + 3), v), { rimA: 0.5 });
    shadow(c, x, y + 1, d.sh[0] * k, d.sh[1] * k, 0.26);
    c.save(); c.translate(x, y); c.scale(k, k); put(c, sp, 0, 0); c.restore();
  };
  const tree = (x, y, k, kind) => {
    const sp = treeSprites({ x: 7, y: 0, r: 26, kind }, 2);
    shadow(c, x, y, 36 * k, 9 * k, 0.26);
    c.save(); c.translate(x, y - 18 * k); c.scale(k, k); put(c, sp.trunk, 0, 0); put(c, sp.canopy, 1, -26 * 1.42); c.restore();
  };
  const far = { meadow: ['bush', 'bush'], quarry: ['pine', 'basalt'], gale: ['pine', 'pine'], river: ['pine', 'bush'], ember: ['basalt', 'dead'], ruins: ['crystal', 'column'] }[id];
  const n = Math.max(5, Math.round(W / 105));
  for (let i = 0; i < n; i++) {
    const x = (i + 0.2 + r() * 0.6) / n * W;
    const v = r() < 0.5 ? 0 : 1;
    if (id === 'meadow' && i % 3 === 0) tree(x, hz + 7 * u, 0.62 * u, i % 2 ? 'oak' : 'blossom');
    else deco(far[i % 2], x, hz + (id === 'river' || id === 'ember' ? gh * 0.09 : 4) + r() * 6, (0.62 + r() * 0.26) * u, far[i % 2] === 'bush' && id !== 'meadow' ? 2 : v);
  }

  // Foreground frame, kept to the very corners and dimmed
  const f = makeCanvas(cv.width, cv.height);
  const fc = f.getContext('2d');
  fc.setTransform(c.getTransform());
  const near = { meadow: ['bush', 0], quarry: ['basalt', 0], gale: ['bush', 2], river: ['bush', 2], ember: ['basalt', 1], ruins: ['crystal', 1] }[id];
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
  const u = Math.max(0.5, Math.min(1.15, hz / 190));
  // Clouds drift across the upper sky
  ctx.save();
  ctx.beginPath(); ctx.rect(-PAD, -PAD, W + PAD * 2, hz * 0.62 + PAD); ctx.clip();
  for (let i = 0; i < 5; i++) {
    const k = (0.7 + (i % 3) * 0.35) * u;
    const span = W + 260;
    const x = (((i * 0.23 + 0.06) * span + time * (4 + i * 1.3)) % span) - 130;
    ctx.globalAlpha = (id === 'ember' || id === 'ruins' ? 0.42 : 0.8) - (i % 3) * 0.14;
    ctx.save(); ctx.translate(x, hz * (0.16 + ((i * 37) % 50) / 130)); ctx.scale(k, k * 0.82);
    put(ctx, cloudSprite(i % 3, A.cloud), 0, 0);
    ctx.restore();
  }
  ctx.restore();

  if (A.stars) {
    for (let i = 0; i < 12; i++) {
      const tw = Math.max(0, Math.sin(time * 1.7 + i * 2.1));
      ctx.fillStyle = `rgba(255,246,236,${tw * 0.9})`;
      ctx.fill(new Path2D(starD(((i * 197 + 41) % 997) / 997 * W, ((i * 131 + 19) % 503) / 503 * hz * 0.5, 1 + tw * 3.4, 0.18)));
    }
  }
  if (id === 'meadow') windmill(ctx, W * 0.87, hz - H * 0.03, u, time);
  if (id === 'river' || id === 'ember') {
    const h = (H - hz) * 0.06;
    ctx.save();
    ctx.beginPath(); ctx.rect(-PAD, hz + 1, W + PAD * 2, h); ctx.clip();
    const p = surfacePattern(ctx, id === 'river' ? 'water' : 'lava');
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
    else { x += Math.sin(time * 1.1 + i) * 22; y -= time * (A.mode === 'ember' ? 46 : 14) * v; }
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
