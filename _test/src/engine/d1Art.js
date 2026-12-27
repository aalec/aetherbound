// D1 Crisp Botanical — Illustrated Hero Figures, Painted Portraits & Gouache Foes
// Extracted cleanly from the approved D1 prototype for the _test sandbox.
import { ELEMENTS } from "../../../src/data/elements.js";

const watercolorModule = (() => {
const ART_RES = 2;

const BIOMES = [
  {
    z: ["#5f9a58", "#f8e078", "#79a850", "#4f8a68"],
    g: ["#cfcf56", "#bccb54", "#a4c156", "#ecdc6a", "#8fb65a", "#e0d05c", "#f6e588", "#7fab5c"],
    st: ["#fff094", "#a4c052", "#5c9078", "#ece066", "#86ab48"],
    sky: ["#5a9ec6", "#a9cbd0", "#f7d2a4", "#ffdc98", "#ffe494"],
    cl: ["#b9a6bd", "#ffdcb4", "#fff5d8"],
    gr: ["#86ab48", "#aec24a", "#d8d254", "#f8e272", "#548a62"],
    dirt: ["#8a5c3c", "#c08a58", "#dfb27c", "#f2d5a2"],
    stone: ["#6f6a66", "#a69a88", "#cfc0a0", "#eee0c0"],
    wat: ["#2f7f92", "#63b3bd", "#bfe3d8"],
    bank: ["#5d6b3c", "#8f7a50"],
    fl: ["#f6c6d4", "#fff4df", "#e98fa0", "#b79be0", "#f4c04e", "#8fb8e8"],
  },
  {
    z: ["#e0b888", "#fff6e0", "#f6d8c0"],
    g: ["#f1dcab", "#f7e8c2", "#ecd09a", "#fbf0d6", "#e6c690", "#f4d9ae"],
    st: ["#fff6dc", "#dcb884", "#e8c896", "#f0d4c0"],
    sky: ["#4f9fc8", "#9fd2dc", "#e4ecd4", "#ffe8b8"],
    cl: ["#a9b8cc", "#ffe8cc", "#fffaf0"],
    gr: ["#8a9a5c", "#b0ac60", "#dcc478", "#5f9484", "#efe0a4"],
    dirt: ["#b98a5c", "#dcb684", "#efd4a6", "#fdf0d2"],
    stone: ["#8f5f6c", "#cf958e", "#ecbfaa", "#fde6d0"],
    wat: ["#1f7f98", "#46b4bd", "#a8e8d8"],
    bank: ["#c79a68", "#e6c896"],
    fl: ["#ff9f94", "#fff4df", "#ffd27a", "#f08a9c"],
  },
  {
    z: ["#8a6a94", "#4a5a86", "#a88a96"],
    g: ["#69608a", "#776c94", "#85748f", "#5c5a86", "#94809a", "#565f88", "#7a6480"],
    st: ["#a898bc", "#4f4a72", "#8f8ab0", "#b49a9c"],
    sky: ["#211c38", "#382f58", "#5c4d78", "#7d6a8c"],
    gr: ["#3f7a78", "#5aa08c", "#7fc0a0", "#4a6a8a", "#b0e0c0"],
    dirt: ["#4a3e5c", "#8a7690", "#a8909c", "#d0b4a8"],
    stone: ["#37334e", "#625b84", "#9088ac", "#ccc0d6"],
    wat: ["#1c6f7c", "#35b3b4", "#a5f4e4"],
    bank: ["#332c4c", "#4c4468"],
    fl: ["#8ff0dc", "#d8b8ff", "#ffd890"],
  },
  {
    z: ["#4f3440", "#eeb478", "#5c3a46", "#e09a68"],
    g: ["#bb7649", "#ad6643", "#cd8c58", "#93513f", "#d99e68", "#7b443c", "#a95d44"],
    st: ["#e8b070", "#7a4238", "#c07848", "#5b3a44"],
    sky: ["#6a4a78", "#d9705c", "#ffc27a"],
    cl: ["#7a4a6a", "#d9785e", "#ffc488"],
    gr: ["#6d4a36", "#9a6840", "#c99050", "#5a3b36", "#e0b068"],
    dirt: ["#5e4644", "#927268", "#bd9a86", "#e4c8a8"],
    stone: ["#3a2f38", "#665457", "#997b72", "#d0a88c"],
    wat: ["#b8401e", "#f58a32", "#ffe08a"],
    bank: ["#4a2a2c", "#33222a"],
    fl: ["#ff9d4c", "#ffd27a", "#d8584a"],
  },
];

const CANOPY_TONES = [
  ["#3b6440", "#5f8a42", "#97b34e", "#d3d678"],
  ["#1f6a6a", "#3f9a8c", "#86c8a0", "#e0e8b0"],
  ["#2a5a66", "#3f9aa0", "#7fe0d4", "#e0fff4"],
  ["#5a3a30", "#98553a", "#cc8544", "#f3bd68"],
];

const ROCK_TONES = [
  ["#6a625c", "#9a927c", "#cac09c", "#f4e8c0"],
  ["#7a5a68", "#b88a8c", "#e4bba8", "#fdeacf"],
  ["#2f2c48", "#5a5780", "#8f8ab0", "#d4c8e0"],
  ["#3a2a30", "#7a5648", "#bd8466", "#f2be90"],
];

const BARK_TONES = [
  ["#4b3a35", "#7d5f45", "#b48e5f"],
  ["#7a3a4c", "#d0707a", "#ffb8a4"],
  ["#2e2a40", "#5c4f78", "#9a88b8"],
  ["#241b20", "#4a3838", "#95694f"],
];

const CRYSTAL_TONES = [
  ["#1f6f86", "#3fb6c0", "#9df0e2", "#effff8"],
  ["#4a3488", "#8464c4", "#c2a4f0", "#f6eaff"],
  ["#8a3f7a", "#cf78ae", "#f6b6d0", "#fff0f4"],
];

const fillPoly = (t, a, e) => {
  t.beginPath();
  for (let e = 0; e < a.length; e += 2) t.lineTo(a[e], a[e + 1]);
  (t.closePath(), (t.fillStyle = e), t.fill());
};

const paintCrystal = (t, a, e, r, o, f, c) => {
  (t.save(),
    t.translate(a, e),
    t.rotate(f),
    fillPoly(t, [-r - 0.9, 2, 1.1 * -r - 0.9, 0.72 * -o, 0.1 * -r, -o - 1.6, 1.05 * r + 0.9, 0.66 * -o, 0.9 * r + 0.9, 2], rgba(c[0], 0.8)),
    fillPoly(t, [-r, 2, 1.1 * -r, 0.72 * -o, 0.1 * -r, -o, 0.2 * r, 0.6 * -o, 0.15 * r, 3], c[2]),
    fillPoly(t, [0.15 * r, 3, 0.2 * r, 0.6 * -o, 0.1 * -r, -o, 1.05 * r, 0.66 * -o, 0.9 * r, 2], c[1]),
    fillPoly(t, [0.75 * -r, 0, 0.8 * -r, 0.66 * -o, 0.4 * -r, 0.76 * -o, 0.45 * -r, 0], rgba(c[3], 0.65)),
    fillPoly(t, [0.5 * r, 2, 0.65 * r, 0.55 * -o, 1.05 * r, 0.66 * -o, 0.9 * r, 2], rgba(c[0], 0.4)),
    t.restore());
};

const paintCoralFan = (t, a, e, r, o, f) => {
  const c = [],
    s = (t, a, e, r, o, n) => {
      const l = t + sine(r) * e,
        i = a - cosine(r) * e;
      if ((c.push({ p: [t, a, (t + l) / 2 + f.r(-2, 2), (a + i) / 2, l, i], w: [o, 0.7 * o] }), n))
        for (let t = 0; t < f.i(2, 3); t++) s(l, i, e * f.r(0.55, 0.8), r + f.r(-0.75, 0.75), 0.7 * o, n - 1);
    };
  (s(a, e, 0.45 * r, o, 0.16 * r, 2),
    paintLimbs(t, c, f.pick([BARK_TONES[1], ["#a8583a", "#f09060", "#ffd0a0"], ["#8a3f7a", "#dc84ae", "#ffc6d6"]]), 0.8),
    c.forEach((a) => oval(t, a.p[4], a.p[5], 1.3, 1.2, "#fff0e4")));
};

const paintCrystalBoulder = (t, a, e, r, o, f, c) => {
  const s = [
    a - r,
    e,
    a - 0.86 * r,
    e - 0.5 * o,
    a - 0.35 * r,
    e - 0.95 * o,
    a + 0.3 * r,
    e - o,
    a + 0.85 * r,
    e - 0.5 * o,
    a + r,
    e + 1,
    a + 0.4 * r,
    e + 0.16 * o,
    a - 0.4 * r,
    e + 0.18 * o,
  ];
  (shape(t, s, f[1], 0.9),
    clipToShape(t, s, () => {
      (softSpot(t, a + 0.5 * r, e, 0.9 * r, 0.8 * o, f[0], 0.8), softSpot(t, a - 0.35 * r, e - 0.7 * o, 0.7 * r, 0.5 * o, f[2], 0.9));
      for (let f = 0; f < 9; f++)
        blob(t, a + c.r(-0.8, 0.8) * r, e - c.r(0.15, 0.85) * o, r * c.r(0.05, 0.13), o * c.r(0.05, 0.13), c, rgba("#fffbe8", 0.8), 0.2, 7);
    }),
    ribbon(t, [a - 0.96 * r, e + 0.5, a, e + 0.2 * o, a + 0.97 * r, e + 1.5], 0.12 * o, rgba(f[0], 0.6), 8));
};

const TAU = 2 * Math.PI;

const HALF_TURN = Math.PI;

const INK = "#3a281e";

const EDGE_INK = "#74492f";

const UMBER = "#5a4434";

const COOL_SHADE = "#3a5f7a";

const sine = Math.sin;

const cosine = Math.cos;

const lerp = (t, a, e) => t + (a - t) * e;

const clamp = (t, a = 0, e = 1) => (t < a ? a : t > e ? e : t);

const seededRandom = (t) => {
  let a = t >>> 0;
  const e = () => {
    a = (a + 1831565813) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    return ((t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t), ((t ^ (t >>> 14)) >>> 0) / 4294967296);
  };
  return (
    (e.r = (t, a) => t + e() * (a - t)),
    (e.i = (t, a) => Math.floor(e.r(t, a + 1))),
    (e.pick = (t) => t[(e() * t.length) | 0]),
    (e.s = () => (e() < 0.5 ? -1 : 1)),
    e
  );
};

const hexToRgb = (t) => [parseInt(t.slice(1, 3), 16), parseInt(t.slice(3, 5), 16), parseInt(t.slice(5, 7), 16)];

const rgbToHex = (t) => "#" + t.map((t) => clamp(Math.round(t), 0, 255).toString(16).padStart(2, "0")).join("");

const colorCache = new Map();

const memoColor = (t, a) => {
  let e = colorCache.get(t);
  return (void 0 === e && (colorCache.size > 6e3 && colorCache.clear(), colorCache.set(t, (e = a()))), e);
};

const mixColor = (t, a, e) =>
  memoColor(t + a + e, () => {
    const r = hexToRgb(t),
      o = hexToRgb(a);
    return rgbToHex(r.map((t, a) => lerp(t, o[a], e)));
  });

const rgba = (t, a) => ((a = Math.round(100 * clamp(a)) / 100), memoColor(t + "/" + a, () => `rgba(${hexToRgb(t)},${a})`));

const varyColor = (t, a, e = 14) => {
  const r = 2 * (a() - 0.5) * e,
    o = (a() - 0.5) * e,
    f = hexToRgb(t);
  return rgbToHex([f[0] + r + o, f[1] + r, f[2] + r - o]);
};

const makeCanvas = (t, a, e = ART_RES, r) => {
  const f = document.createElement("canvas");
  ((f.width = Math.ceil(t * e)), (f.height = Math.ceil(a * e)));
  const c = f.getContext("2d", r);
  return (c.scale(e, e), (c.lineCap = c.lineJoin = "round"), (f.c = c), (f.W = t), (f.H = a), f);
};

const traceSpline = (t, a, e) => {
  const r = a.length / 2,
    o = e ? r : r - 1;
  t.moveTo(a[0], a[1]);
  for (let f = 0; f < o; f++) {
    const o = e ? (f - 1 + r) % r : Math.max(0, f - 1),
      c = e ? (f + 1) % r : f + 1,
      s = e ? (f + 2) % r : Math.min(r - 1, f + 2),
      n = a[2 * f],
      l = a[2 * f + 1],
      i = a[2 * c],
      h = a[2 * c + 1];
    t.bezierCurveTo(n + (i - a[2 * o]) / 6, l + (h - a[2 * o + 1]) / 6, i - (a[2 * s] - n) / 6, h - (a[2 * s + 1] - l) / 6, i, h);
  }
  e && t.closePath();
};

const shape = (t, a, e, r = 0.9, o = "rgba(112,72,48,.6)") => {
  (t.beginPath(), traceSpline(t, a, 1), e && ((t.fillStyle = e), t.fill()), r && ((t.strokeStyle = o), (t.lineWidth = r), t.stroke()));
};

const clipToShape = (t, a, e) => {
  (t.save(), t.beginPath(), traceSpline(t, a, 1), t.clip(), e(), t.restore());
};

const oval = (t, a, e, r, o, f, c = 0) => {
  (t.beginPath(), t.ellipse(a, e, Math.max(0, r), Math.max(0, o), c, 0, TAU), (t.fillStyle = f), t.fill());
};

const strokeSpline = (t, a, e, r = 1) => {
  (t.beginPath(), traceSpline(t, a), (t.strokeStyle = e), (t.lineWidth = r), t.stroke());
};

const splinePoint = (t, a) => {
  const e = t.length / 2 - 1;
  a = clamp(a) * e;
  const r = Math.min(e - 1, 0 | a),
    o = a - r,
    f = (a, r) => t[2 * clamp(a, 0, e) + r],
    c = (t) => {
      const a = f(r - 1, t),
        e = f(r, t),
        c = f(r + 1, t),
        s = f(r + 2, t);
      return 0.5 * (2 * e + (c - a) * o + (2 * a - 5 * e + 4 * c - s) * o * o + (3 * e - a - 3 * c + s) * o * o * o);
    };
  return [c(0), c(1)];
};

const widthProfile = (t) => ("function" == typeof t ? t : Array.isArray(t) ? (a) => lerp(t[0], t[1], a) : (a) => t * (0.25 + 0.75 * sine(HALF_TURN * a)));

const ribbon = (t, a, e, r, o = 9, f) => {
  e = widthProfile(e);
  const c = [],
    s = [],
    n = [];
  for (let t = 0; t <= o; t++) n.push(splinePoint(a, t / o));
  for (let t = 0; t <= o; t++) {
    const a = n[Math.max(0, t - 1)],
      r = n[Math.min(o, t + 1)];
    let l = r[0] - a[0],
      i = r[1] - a[1];
    const h = Math.hypot(l, i) || 1,
      d = Math.max(0, e(t / o)) / 2;
    ((l /= h), (i /= h));
    const b = f ? f(t / o) : 0,
      p = n[t][0] - i * b,
      u = n[t][1] + l * b;
    (c.push(p - i * d, u + l * d), s.unshift(u - l * d), s.unshift(p + i * d));
  }
  t.beginPath();
  const l = c.concat(s),
    i = l.length / 2;
  t.moveTo((l[0] + l[2 * i - 2]) / 2, (l[1] + l[2 * i - 1]) / 2);
  for (let a = 0; a < i; a++) {
    const e = (a + 1) % i;
    t.quadraticCurveTo(l[2 * a], l[2 * a + 1], (l[2 * a] + l[2 * e]) / 2, (l[2 * a + 1] + l[2 * e + 1]) / 2);
  }
  (t.closePath(), (t.fillStyle = r), t.fill());
};

const offsetPoints = (t, a, e = 0) => t.map((t, r) => (1 & r ? t + e : t + a));

const blobPoints = (t, a, e, r, o, f = 0.16, c = 9) => {
  const s = [],
    n = o() * TAU;
  for (let l = 0; l < c; l++) {
    const i = n + (l / c) * TAU,
      h = 1 + 2 * (o() - 0.5) * f;
    s.push(t + cosine(i) * e * h, a + sine(i) * r * h);
  }
  return s;
};

const blob = (t, a, e, r, o, f, c, s = 0.16, n = 9) => {
  (t.beginPath(), traceSpline(t, blobPoints(a, e, r, o, f, s, n), 1), (t.fillStyle = c), t.fill());
};

const glow = (t, a, e, r, o, f) => {
  if (r <= 0 || f <= 0) return;
  const c = t.createRadialGradient(a, e, 0, a, e, r);
  (c.addColorStop(0, rgba(o, f)),
    c.addColorStop(0.45, rgba(o, 0.38 * f)),
    c.addColorStop(1, rgba(o, 0)),
    (t.fillStyle = c),
    t.fillRect(a - r, e - r, 2 * r, 2 * r));
};

const verticalGradient = (t, a, e, ...r) => {
  const o = t.createLinearGradient(0, a, 0, e);
  return (r.forEach((t, a) => o.addColorStop(a / (r.length - 1), t)), o);
};

const PAPER_GRAIN = (() => {
  const t = document.createElement("canvas");
  t.width = t.height = 256;
  const a = t.getContext("2d"),
    e = a.createImageData(256, 256),
    r = seededRandom(77),
    o = [];
  for (let t = 0; t < 4096; t++) o.push(r());
  const f = (t, a) => {
    const e = (t >> 2) & 63,
      r = (a >> 2) & 63,
      f = (3 & t) / 4,
      c = (3 & a) / 4,
      s = (t, a) => o[64 * ((r + a) & 63) + ((e + t) & 63)];
    return lerp(lerp(s(0, 0), s(1, 0), f), lerp(s(0, 1), s(1, 1), f), c);
  };
  for (let t = 0; t < 256; t++)
    for (let a = 0; a < 256; a++) {
      const o = 0.6 * f(a, t) + 0.4 * r() - 0.5,
        c = 4 * (256 * t + a),
        s = o > 0;
      ((e.data[c] = s ? 255 : 70), (e.data[c + 1] = s ? 244 : 46), (e.data[c + 2] = s ? 220 : 30), (e.data[c + 3] = 92 * Math.abs(o)));
    }
  return (a.putImageData(e, 0, 0), t);
})();

const dab = (t, a, e, r, o, f, c = 0.55) => {
  (t.beginPath(), t.ellipse(a, e, r, r * c, f, 0, TAU), (t.fillStyle = o), t.fill());
};

const foliageMass = (t, a, e, r, o, f, c, s = {}) => {
  const n = s.s || 1,
    l = s.n || ((r * o * 0.3) / n) | 0;
  if (!s.airy) {
    (blob(t, a, e, 0.96 * r, 0.94 * o, c, f[0], 0.13, 11), t.save(), (t.globalAlpha = 0.4));
    for (let s = 0; s < 4; s++) {
      const s = c.r(-0.3, 2.2),
        n = [];
      for (let t = 0; t < 4; t++) n.push(a + cosine(s + 0.2 * t) * r * c.r(0.96, 1.03), e + sine(s + 0.2 * t) * o * c.r(0.96, 1.03));
      ribbon(t, n, 1.5, mixColor(f[0], COOL_SHADE, 0.3));
    }
    t.restore();
  }
  for (let i = 0; i < l; i++) {
    const h = i / l,
      d = c() * TAU,
      b = Math.sqrt(c()) * (1.08 - 0.42 * h),
      p = cosine(d) * b,
      u = sine(d) * b,
      k = 0.45 * -p - 0.72 * u + 0.62 * (c() - 0.5) + 0.95 * h,
      g = clamp(Math.floor(2.15 * k + 1.05), 0, h < 0.3 ? 2 : 4);
    dab(t, a + (p - 0.2 * h) * r, e + (u - 0.24 * h) * o, c.r(1.5, 3.3) * n, varyColor(f[g], c, 9), c() * HALF_TURN, s.k || 0.6);
  }
};

const paintLimbs = (t, a, e, r = 1.7) => {
  (a.forEach((a) => {
    const o = widthProfile(a.w);
    ribbon(t, a.p, (t) => o(t) + 0.6 * r, mixColor(e[0], EDGE_INK, 0.25), 12);
  }),
    a.forEach((a) => ribbon(t, a.p, a.w, e[1], 12)),
    a.forEach((a) => {
      const r = widthProfile(a.w),
        o = r(0.3);
      (t.save(),
        (t.globalAlpha = 0.7),
        ribbon(t, offsetPoints(a.p, 0.2 * o, 0.05 * o), (t) => 0.5 * r(t), e[0], 12),
        (t.globalAlpha = 0.8),
        ribbon(t, offsetPoints(a.p, 0.24 * -o), (t) => 0.2 * r(t), e[2], 12),
        t.restore());
    }));
};

const mossLine = (t, a, e, r, o, f = 40) => {
  for (let c = 0; c < f; c++) {
    const s = c / f,
      [n, l] = splinePoint(a, r()),
      i = r() * e * (1 - 0.6 * s);
    dab(
      t,
      n + r.r(-2, 2),
      l + i - 1,
      r.r(1, 2.5),
      varyColor(o[clamp(Math.floor(2 * (1 - i / e) + 2 * s + r() - 0.4), 0, o.length - 1)], r, 8),
      r.r(-0.5, 0.5),
      0.65,
    );
  }
};

const paintRock = (t, a, e, r, o = {}) => {
  let f = 1e9,
    c = -1e9,
    s = 1e9,
    n = -1e9;
  a.forEach((t, a) => {
    1 & a ? ((s = Math.min(s, t)), (n = Math.max(n, t))) : ((f = Math.min(f, t)), (c = Math.max(c, t)));
  });
  const l = c - f,
    i = n - s;
  (shape(t, a, e[1], 0),
    clipToShape(t, a, () => {
      (blob(t, f + 0.8 * l, s + 0.86 * i, 0.62 * l, 0.5 * i, r, rgba(e[0], 0.8), 0.2),
        blob(t, f + 0.27 * l, s + 0.2 * i, 0.44 * l, 0.36 * i, r, rgba(e[2], 0.85), 0.22),
        blob(t, f + 0.24 * l, s + 0.12 * i, 0.25 * l, 0.17 * i, r, rgba(e[3] || e[2], 0.7), 0.25));
      for (let a = 0; a < (o.m || 12); a++) blob(t, r.r(f, c), r.r(s, n), r.r(0.03, 0.11) * l, r.r(0.03, 0.08) * i, r, rgba(r.pick(e), 0.28), 0.3);
      for (let a = 0; a < (o.k ?? 2); a++) {
        const a = r.r(f + 0.2 * l, f + 0.8 * l),
          e = r.r(s, s + 0.4 * i),
          c = [a, e];
        for (let t = 1; t < 4; t++) c.push(a + r.r(-0.13, 0.13) * l * t, e + 0.17 * i * t);
        ribbon(t, c, o.cw || 1.3, o.ck || rgba(UMBER, 0.42));
      }
      (t.beginPath(), traceSpline(t, a, 1), (t.strokeStyle = rgba(e[0], 0.5)), (t.lineWidth = 4), t.stroke());
    }),
    shape(t, a, 0, 0.8 * (o.lw || 1.1), rgba(UMBER, 0.6)));
};

const paintFlower = (t, a, e, r, o, f, c) => {
  if (2 == c) {
    for (let c = 0; c < 5; c++) oval(t, a + f.r(-r, r), e + f.r(0.8 * -r, 0.8 * r), 0.45 * r, 0.45 * r, varyColor(o, f, 12));
    return;
  }
  const s = c ? 4 : 5,
    n = f() * TAU;
  for (let c = 0; c < s; c++) {
    const l = n + (c / s) * TAU;
    dab(t, a + cosine(l) * r * 0.62, e + sine(l) * r * 0.55, 0.55 * r, varyColor(o, f, 8), l, 0.7);
  }
  oval(t, a, e, 0.34 * r, 0.32 * r, c ? "#fff3c4" : "#e9a92f");
};

const swayingSprite = (t, a, e, r, f, c, s, n) => {
  const l = c.map(() => makeCanvas(a, e, ART_RES * t));
  return (
    l.forEach((t) => t.c.translate(r, f)),
    n(...l.map((t) => t.c)),
    { l, w: a, h: e, ox: r, oy: f, sw: c, k: t, ph: s() * TAU, f: s.r(0.7, 1.25) }
  );
};

const drawSwayingSprite = (t, a, e, r, o) => {
  const f = 0.6 + 0.4 * sine(0.31 * o + 0.012 * e);
  (a.l.forEach((c, s) => {
    const n = a.sw[s] * f * (sine(o * a.f * 1.3 + a.ph + 0.9 * s) + 0.35 * sine(o * a.f * 3.1 + 2 * a.ph));
    (t.save(), t.translate(e, r), t.transform(a.k, 0, -n * a.k, a.k, 0, 0), t.drawImage(c, -a.ox, -a.oy, a.w, a.h), t.restore());
  }),
    a.live && a.live(t, e, r, a.k, o));
};

const WOOD_TONES = {
  oak: ["#4b3a35", "#7d5f45", "#b48e5f"],
  willow: ["#4c4636", "#80704c", "#b7a36c"],
  pine: ["#4a322c", "#80543c", "#b27b50"],
  apple: ["#4a3a3a", "#785b50", "#a98a72"],
  char: ["#241b20", "#4a3838", "#95694f"],
};

const LEAF_RAMPS = [
  ["#44736a", "#4f845a", "#82a448", "#c4c44c", "#f7e07c"],
  ["#4a7262", "#62884a", "#98a642", "#d2c04a", "#ffe08a"],
  ["#41706f", "#4a7f6a", "#6a9862", "#a9be68", "#ecdf92"],
  ["#465a5a", "#747f42", "#b09f3e", "#e0b84a", "#ffe08c"],
  ["#497663", "#5c9150", "#93b04c", "#cdcf58", "#fae98e"],
];

const ridgeOutline = (t, a, e, r, o, f, c = 9) => {
  const s = [-30, e + 30, -30, r + f.r(-1, 1) * o];
  for (let t = 0; t <= c; t++) s.push((t / c) * a, r + f.r(-1, 1) * o);
  return (s.push(a + 30, r, a + 30, e + 30), s);
};

const LYRA_HAIR = ["#8f82b8", "#c4bade", "#e6dff5", "#fffaff"];

const BRAM_HAIR = ["#5c463b", "#927762", "#c4b19a", "#efe8da"];

const NORI_HAIR = ["#1f6470", "#3c9c9b", "#79cbb8", "#c9f0d8"];

const PYRA_HAIR = ["#8c2a1e", "#cf5226", "#f28b35", "#ffd36b"];

const SORA_HAIR = ["#101f2a", "#21424a", "#417371", "#8bb8a5"];

const paintLockGroup = (t, a, e, r = 0.7) => {
  const o = rgba(mixColor(e[0], EDGE_INK, 0.3), 0.45),
    f = (t) => {
      const a = t[t.length - 1];
      return (t) => a * Math.min(1, 0.72 + 1.4 * t) * Math.pow(1 - t, r) + 0.2;
    },
    c = a.map((t) => t.slice(0, -1));
  (a.forEach((a, e) => {
    const r = f(a);
    ribbon(t, c[e], (t) => r(t) + 1.1 * Math.min(1, Math.max(0, 7 * t - 0.7)), o, 16);
  }),
    a.forEach((a, r) => ribbon(t, c[r], f(a), e[1], 16)),
    a.forEach((a, r) => {
      const o = f(a),
        s = c[r][c[r].length - 1] > c[r][1] ? 1 : -1,
        n = (a, e, f, n) =>
          ribbon(
            t,
            c[r],
            (t) => o(t) * e * Math.min(1, 5 * t),
            rgba(f, n),
            14,
            (t) => o(t) * a * s,
          );
      (n(-0.3, 0.4, e[0], 0.3),
        n(-0.2, 0.62, e[0], 0.2),
        n(0.16, 0.56, e[2], 0.34),
        n(0.24, 0.32, e[2], 0.42),
        n(0.27, 0.15, e[3], 0.42),
        n(-0.06, 0.13, e[0], 0.2));
    }));
};

const paintFlameGroup = (t, a, e, r = 1.22) => {
  const o = a.map((t) => t.slice(0, -1)),
    f = a.map((t) => {
      const a = t[t.length - 1] * r;
      return (t) => a * Math.min(1, 0.62 + 1.5 * t) * Math.pow(1 - t, 0.86) + 0.15;
    }),
    c = (a, e, ...r) =>
      o.forEach((o, c) => {
        const s = o.length,
          n = t.createLinearGradient(o[0], o[1], o[s - 2], o[s - 1]),
          l = o[s - 1] > o[1] ? 1 : -1;
        (r.forEach((t, a) => n.addColorStop(a / (r.length - 1), t)),
          ribbon(
            t,
            o,
            (t) => f[c](t) * a,
            n,
            18,
            (t) => f[c](t) * e * l,
          ));
      });
  (c(1.16, 0, rgba(e[0], 0), rgba(e[0], 0.3), rgba(e[1], 0.3)),
    c(1, 0, mixColor(e[0], e[1], 0.6), e[1], mixColor(e[1], e[2], 0.75)),
    c(0.6, -0.2, rgba(e[0], 0), rgba(e[0], 0.34), rgba(e[1], 0.2)),
    c(0.66, 0.1, rgba(e[2], 0), rgba(e[2], 0.5), rgba(e[2], 0.8)),
    c(0.4, 0.14, rgba(e[2], 0), rgba(mixColor(e[2], e[3], 0.4), 0.55), rgba(e[3], 0.75)),
    c(0.16, 0.17, rgba(e[3], 0), rgba(e[3], 0.5), rgba("#fff0b4", 0.8)));
};

const paintLock = (t, a, e, r) => paintLockGroup(t, [[...a, e]], r);

const paintPanelShape = (t, a, e, r) => {
  (shape(t, a, e[1], 0),
    clipToShape(t, a, () =>
      r.forEach(([a, r, o, f]) => {
        const c = rgba(e[o], 0.55 * (f || 0.6));
        (ribbon(t, a, r, c, 12), ribbon(t, a, 0.6 * r, c, 12));
        for (let f = -2; f < 3; f++)
          ribbon(
            t,
            a,
            (t) => 0.2 * r * (1 - 0.6 * t),
            rgba(e[1 & f ? (o ? o - 1 : 1) : o], 0.26),
            12,
            (t) => f * r * 0.24 * (1 + 0.4 * t),
          );
      }),
    ),
    shape(t, a, 0, 0.6, rgba(mixColor(e[0], EDGE_INK, 0.35), 0.45)));
};

const softSpot = (t, a, e, r, o, f, c, s = 0) => {
  (t.save(), t.translate(a, e), t.rotate(s), t.scale(1, o / r), glow(t, 0, 0, r, f, c), t.restore());
};

const paintPortraitNeck = (t, a) => {
  const e = a.o,
    r = a.cx,
    o = a.sk || 1;
  (shape(t, e, a.skin, 0),
    clipToShape(t, e, () => {
      const f = seededRandom(5);
      (softSpot(t, r - 9, 60, 26, 40, a.li, 0.75),
        softSpot(t, r + 27, 70, 24, 46, a.sh, 0.95 * o, 0.12),
        softSpot(t, r + 18, 88, 22, 14, a.sh, 0.6 * o, -0.7),
        softSpot(t, r + 2, 36, 40, 20, a.sh, 0.95 * o),
        blob(t, r + 28, 74, 9, 30, f, rgba(a.sh, 0.2 * o), 0.14),
        softSpot(t, r - 13, a.by, a.br || 11, 0.75 * (a.br || 11), a.bl, 1.15 * (a.ba || 0.5)),
        softSpot(t, r + 14, a.by, a.br || 11, 0.75 * (a.br || 11), a.bl, 1.15 * (a.ba || 0.5)),
        softSpot(t, r + 2, 99, 22, 9, a.sh, 0.7 * o));
      for (let e = 0; e < 14; e++) blob(t, r + f.r(-26, 26), f.r(34, 96), f.r(4, 12), f.r(3, 8), f, rgba(f.pick([a.sh, a.li, a.bl]), 0.07), 0.3);
      (t.beginPath(), traceSpline(t, e, 1), (t.strokeStyle = rgba(a.sh, 0.2)), (t.lineWidth = 5), t.stroke(), (t.lineWidth = 2.2), t.stroke());
    }),
    shape(t, e, 0, 0.6, rgba(mixColor("#8f5436", a.sh, 0.45), 0.46)));
};

const paintPortraitEye = (t, a, e, r, o) => {
  const {
    w: f = 5.8,
    h: c = 5.6,
    tilt: s = 0,
    ir: n = 3.5,
    col: l = "#667",
    lid: i = 1.7,
    lo: h = 0.85,
    gx: d = 0,
    gy: b = 0.2,
    shut: p,
    smile: u,
    lash: g = 1.3,
    fold: w = 1,
  } = o;
  if ((t.save(), t.translate(a, e), t.scale(r, 1), t.rotate(-s), p))
    return (ribbon(t, [-f, 0.4, 0.1 * -f, u ? 0.42 * -c : 0.42 * c, f, -0.2], [0.8 * i, i], "#5a382c", 8), void t.restore());
  const x = () => {
    (t.beginPath(),
      t.moveTo(-f, 0.26 * c),
      t.bezierCurveTo(0.65 * -f, 0.8 * -c, 0.35 * f, 1.02 * -c, f, 0.12 * -c),
      t.bezierCurveTo(0.6 * f, 0.8 * c * h, 0.45 * -f, 0.92 * c * h, -f, 0.26 * c),
      t.closePath());
  };
  (x(), (t.fillStyle = "#fffaf0"), t.fill(), t.save(), x(), t.clip());
  const v = d * r;
  (oval(t, v, b, 0.95 * n, 1.1 * n, mixColor(l, INK, 0.72)),
    t.save(),
    t.beginPath(),
    t.ellipse(v, b, 0.8 * n, 0.95 * n, 0, 0, TAU),
    (t.fillStyle = verticalGradient(t, b - n, b + n, mixColor(l, INK, 0.45), l, mixColor(l, "#fff6d8", 0.5))),
    t.fill(),
    t.restore(),
    oval(t, v, b - 0.1, 0.4 * n, 0.5 * n, "#1c1416"),
    (t.fillStyle = rgba("#6a4232", 0.2)),
    t.fillRect(-f, -c, 2 * f, 0.62 * c),
    oval(t, v - r * n * 0.34, b - 0.42 * n, 0.33 * n, 0.36 * n, "#fff"),
    oval(t, v + r * n * 0.36, b + 0.46 * n, 0.17 * n, 0.17 * n, rgba("#fffbe8", 0.9)),
    t.restore(),
    ribbon(
      t,
      [-f - 0.2, 0.28 * c, 0.5 * -f, 0.5 * -c, 0.3 * f, 0.7 * -c, f + g, 0.18 * -c - 0.3 * g],
      (t) => i * (0.35 + 0.9 * sine(HALF_TURN * Math.min(1, 0.62 * t + 0.14))),
      "#553428",
      10,
    ),
    ribbon(t, [0.35 * -f, 0.6 * c * h, 0.3 * f, 0.55 * c * h, 0.85 * f, 0.12 * c], 0.75, rgba("#8a5444", 0.42), 6),
    w && ribbon(t, [0.7 * -f, 0.55 * -c, 0, 1.02 * -c, 0.9 * f, 0.52 * -c], 0.75, rgba("#8a5444", 0.36), 7),
    t.restore());
};

const paintPortraitSky = (t, a, e, r = 22) => {
  ((t.fillStyle = verticalGradient(t, 0, 136, ...a)), t.fillRect(0, 0, 126, 136));
  for (let o = 0; o < r; o++) blob(t, e.r(0, 126), e.r(0, 136), e.r(14, 40), e.r(6, 20), e, rgba(e.pick(a), 0.32), 0.25);
};

const sparkle = (t, a, e, r, o) => {
  (ribbon(t, [a - r, e, a + r, e], 0.42 * r, o, 5), ribbon(t, [a, e - 1.3 * r, a, e + 1.3 * r], 0.42 * r, o, 5));
};

const paintCrescentCharm = (t, a, e, r, o, f = 0) => {
  (t.save(),
    t.translate(a, e),
    t.rotate(f),
    t.beginPath(),
    t.arc(0, 0, r, 0.85, TAU - 0.85),
    t.quadraticCurveTo(0.95 * -r, 0, 0.66 * r, 0.751 * r),
    t.closePath(),
    (t.fillStyle = o),
    t.fill(),
    (t.strokeStyle = rgba(GOLD[0], 0.6)),
    (t.lineWidth = 0.6),
    t.stroke(),
    t.restore());
};

const clothShape = (t, a, e, r = [], o = 1.1) => {
  (shape(t, a, e[1], 0),
    clipToShape(t, a, () => {
      (r.forEach(([a, r, o]) => ribbon(t, a, r, rgba(e[o], 0.6), 10)),
        t.beginPath(),
        traceSpline(t, a, 1),
        (t.strokeStyle = rgba(e[0], 0.45)),
        (t.lineWidth = 4),
        t.stroke());
    }),
    shape(t, a, 0, 0.65 * o, rgba(mixColor(e[0], EDGE_INK, 0.3), 0.5)));
};

const leaf = (t, a, e, r, o, f, c = 1) => {
  (t.save(),
    t.translate(a, e),
    t.rotate(o),
    shape(t, [0, 0, 0.35 * r, 0.24 * -r, r, 0, 0.35 * r, 0.24 * r], f, 0.7 * c),
    ribbon(t, [0.1 * r, 0, 0.8 * r, 0], 0.6, rgba(EDGE_INK, 0.35), 4),
    t.restore());
};

const feather = (t, a, e, r, o, f, c = 0.26) => {
  (t.save(),
    t.translate(a, e),
    t.rotate(o),
    shape(t, [0, 0, 0.25 * r, -r * c * 0.7, 0.7 * r, -r * c * 0.8, r, 0.05 * r, 0.62 * r, r * c * 0.6, 0.2 * r, r * c * 0.45], f[1], 0.8),
    ribbon(t, [0, 0, 0.5 * r, 0.05 * -r, 0.93 * r, 0], [1.5, 0.4], f[2], 6));
  for (let a = 0; a < 6; a++) {
    const e = 0.2 + 0.12 * a;
    (ribbon(t, [r * e, 0, r * (e + 0.13), r * c * 0.4], 0.7, rgba(f[0], 0.6), 3),
      ribbon(t, [r * e, 0.03 * -r, r * (e + 0.15), -r * c * 0.5], 0.7, rgba(f[2], 0.7), 3));
  }
  t.restore();
};

const GOLD = ["#96652a", "#dfa53e", "#ffe08c"];

const FACE = {
  lyra: {
    piv: [63, 100],
    tilt: 0.05,
    bg(t, a, e) {
      (paintPortraitSky(t, ["#5e6da6", "#a79cc8", "#efd3bd"], e),
        oval(t, 101, 25, 10, 10, "#fff3cf"),
        oval(t, 97, 22.5, 9, 9, rgba("#b8a5d0", 0.8)));
      for (let a = 0; a < 16; a++) sparkle(t, e.r(3, 123), e.r(3, 90), e.r(0.8, 2.4), rgba("#fff6d8", e.r(0.5, 0.95)));
    },
    back(t, a, e) {
      paintPanelShape(t, [63, 24, 42, 30, 33, 50, 31, 76, 24, 104, 20, 140, 106, 140, 102, 104, 95, 76, 93, 50, 84, 30], LYRA_HAIR, [
        [[40, 40, 34, 80, 24, 136], 9, 0],
        [[86, 40, 93, 80, 104, 136], 14, 0, 0.8],
        [[52, 60, 44, 100, 40, 138], 8, 2, 0.4],
        [[76, 60, 84, 100, 86, 138], 12, 0, 0.7],
        [[37, 52, 31, 90, 28, 136], 2.5, 3, 0.7],
      ]);
    },
    body(t, a, e) {
      (shape(t, [56, 86, 55, 104, 48, 112, 63, 124, 79, 112, 71, 104, 70, 86], "#ecd0c4", 0),
        clipToShape(t, [56, 86, 55, 104, 48, 112, 63, 124, 79, 112, 71, 104, 70, 86], () => softSpot(t, 65, 93, 20, 14, "#a97f98", 0.95)),
        strokeSpline(t, [56, 92, 55, 104, 49, 111], rgba(EDGE_INK, 0.36), 0.6),
        strokeSpline(t, [70, 92, 71, 104, 78, 111], rgba(EDGE_INK, 0.36), 0.6),
        clothShape(
          t,
          [46, 108, 56, 116, 63, 128, 71, 116, 81, 108, 92, 142, 34, 142],
          ["#c7ab94", "#fbf0da", "#fffdf3"],
          [
            [[60, 128, 58, 142], 5, 0],
            [[76, 114, 78, 142], 7, 0],
          ],
        ));
      const r = ["#262556", "#44478c", "#7a78bd"];
      (clothShape(t, [8, 142, 14, 124, 28, 114, 46, 106, 54, 112, 56, 126, 54, 142], r, [
        [[30, 116, 24, 142], 8, 2],
        [[46, 110, 44, 142], 6, 0],
      ]),
        clothShape(t, [118, 142, 113, 124, 99, 114, 81, 106, 73, 112, 70, 126, 72, 142], r, [
          [[98, 116, 106, 142], 10, 0],
          [[82, 112, 84, 142], 5, 2],
        ]),
        [
          [46, 106, 54, 112, 56, 126, 54, 142],
          [81, 106, 73, 112, 70, 126, 72, 142],
        ].forEach((a) => {
          (ribbon(t, a, 2.6, GOLD[0], 10), ribbon(t, a, 1.5, "#f5ead0", 10));
        }));
      for (let a = 0; a < 11; a++) {
        const a = e.s();
        sparkle(t, 63 + a * e.r(17, 46), e.r(118, 135), e.r(0.7, 1.4), rgba("#fff6e2", 0.9));
      }
    },
    head(t, a, e) {
      paintPortraitNeck(t, {
        cx: 63,
        o: [63, 31, 49, 36, 43, 50, 43.2, 65, 46.5, 79, 53.5, 90.5, 60, 96.5, 66, 96.5, 72.5, 90.5, 79.5, 79, 82.8, 65, 83, 50, 77, 36],
        skin: "#f9e8da",
        sh: "#c99fae",
        li: "#fffaf0",
        bl: "#ee9a9a",
        by: 77,
        ba: 0.42,
        br: 9,
      });
      const r = { col: "#6c6fd0", w: 6, h: 5.4, ir: 3.5, tilt: -0.04, lid: 1.6, lo: 0.8, gy: 0.5, shut: e };
      (paintPortraitEye(t, 53, 67.5, -1, r),
        paintPortraitEye(t, 73.4, 67.5, 1, r),
        ribbon(t, [46.5, 59.5, 51.5, 56.6, 58.3, 58.4], 1.5, "#8b7da6", 7),
        ribbon(t, [79.8, 59.5, 74.8, 56.6, 68, 58.4], 1.5, "#8b7da6", 7),
        softSpot(t, 65.4, 75, 2.6, 6.5, "#c08a9c", 0.42),
        softSpot(t, 63.2, 80.6, 4.4, 1.9, "#b87a8a", 0.55),
        ribbon(t, [61.4, 79.7, 63, 80.3, 64.8, 79.6], 0.6, rgba("#a5667a", 0.42), 5),
        softSpot(t, 62.4, 74, 1.7, 6, "#ffffff", 0.7),
        ribbon(t, [56.8, 84.6, 60, 85.7, 63.2, 86.1, 66.4, 85.6, 69.8, 84.4], 0.95, rgba("#a8586a", 0.75), 8),
        shape(t, [59.5, 86.6, 63.2, 87, 67, 86.4, 63.4, 89.2], rgba("#dd8189", 0.75), 0),
        ribbon(t, [60.8, 91.4, 65.6, 91.3], 0.7, rgba("#a5667a", 0.5), 4));
    },
    front(t, a, e) {
      const r = LYRA_HAIR;
      (paintPanelShape(t, [62, 25, 47, 29, 38, 44, 36, 62, 40, 72, 44, 58, 51, 46, 62, 38], r, [
        [[60, 28, 46, 40, 39, 66], 4, 2, 0.7],
        [[61, 33, 50, 43, 43, 60], 2.5, 0],
      ]),
        paintPanelShape(t, [62, 25, 78, 28, 88, 42, 90, 62, 86, 73, 82, 58, 75, 46, 62, 38], r, [
          [[64, 29, 79, 40, 87, 66], 3, 2, 0.5],
          [[64, 35, 76, 46, 85, 66], 4, 0, 0.75],
        ]),
        paintLock(t, [41, 50, 35, 70, 42, 90, 34, 112, 38, 136], 10, r),
        paintLock(t, [86, 50, 92, 72, 86, 92, 94, 112, 89, 136], 11, r),
        paintLock(t, [39, 60, 30, 84, 32, 106, 24, 130], 8, r),
        paintLock(t, [88, 60, 97, 84, 95, 108, 103, 132], 8, r),
        paintLock(t, [43, 56, 43, 70, 48, 82, 45, 95], 4, r),
        paintLock(t, [84, 56, 83.5, 70, 79, 82, 82, 96], 4, r));
    },
    top(t, a) {
      (ribbon(t, [42.5, 48, 51, 42.6, 63, 44.6, 75, 42.6, 83.5, 48], 3, EDGE_INK, 14),
        ribbon(t, [42.5, 48, 51, 42.6, 63, 44.6, 75, 42.6, 83.5, 48], 2, GOLD[1], 14),
        ribbon(t, [43, 47.4, 51, 42, 63, 44], 0.8, GOLD[2], 10),
        paintCrescentCharm(t, 63, 40.5, 4.6, GOLD[1], -1.57),
        oval(t, 63, 40, 1.4, 1.6, "#bfc4ff"),
        oval(t, 62.5, 39.4, 0.7, 0.8, "#fff"));
    },
  },
  bram: {
    piv: [63, 104],
    tilt: -0.025,
    bg(t, a, e) {
      (paintPortraitSky(t, ["#8f8455", "#c9a762", "#ecd6a0"], e),
        (t.globalAlpha = 0.8),
        [
          [16, 1],
          [112, -1],
        ].forEach(([a, r]) => {
          (paintLimbs(
            t,
            [
              { p: [a - 6 * r, 140, a - 2 * r, 90, a - 9 * r, 40, a - 3 * r, 0], w: [17, 9] },
              { p: [a - 5 * r, 60, a + 8 * r, 42, a + 20 * r, 34], w: [6, 1] },
            ],
            WOOD_TONES.oak,
          ),
            foliageMass(t, a, 14, 30, 17, ["#8a5a2c", "#b5782e", "#d99b38", "#f0c054", "#ffe594"], e),
            foliageMass(t, a + 16 * r, 34, 16, 9, ["#8a5a2c", "#b5782e", "#d99b38", "#f0c054", "#ffe594"], e));
        }),
        (t.globalAlpha = 1));
    },
    back(t, a, e) {
      paintPanelShape(t, [63, 18, 42, 22, 31, 38, 28, 60, 30, 82, 40, 92, 86, 92, 96, 82, 98, 60, 95, 38, 84, 22], BRAM_HAIR, [
        [[36, 34, 30, 60, 34, 88], 5, 2, 0.6],
        [[90, 34, 96, 60, 92, 88], 9, 0, 0.8],
      ]);
    },
    body(t, a, e) {
      clothShape(
        t,
        [2, 142, 6, 118, 24, 106, 48, 100, 78, 100, 102, 106, 120, 118, 124, 142],
        ["#4d3a2c", "#7d6242", "#b0905e"],
        [
          [[40, 104, 36, 142], 8, 0],
          [[84, 104, 92, 142], 9, 0],
        ],
      );
      const r = ["#4a5058", "#838b8e", "#bcc3bd", "#e8e8d8"];
      (paintRock(t, [68, 142, 72, 120, 86, 108, 104, 106, 118, 114, 126, 130, 126, 142], r, seededRandom(4), { k: 0, m: 5 }),
        ribbon(t, [76, 128, 94, 117, 124, 128], 1.6, rgba(EDGE_INK, 0.7), 10),
        ribbon(t, [72, 138, 94, 128, 126, 140], 1.6, rgba(EDGE_INK, 0.7), 10),
        [
          [82, 121],
          [97, 115],
          [111, 118],
        ].forEach((a) => {
          (oval(t, a[0], a[1], 2.1, 2.1, EDGE_INK), oval(t, a[0] - 0.3, a[1] - 0.4, 1.4, 1.4, r[2]));
        }));
      for (let a = 0; a < 150; a++) {
        const r = e(),
          o = lerp(12, 112, r),
          f = 113 - 13 * sine(r * HALF_TURN) + e.r(-6, 8),
          c = 1.57 + -1.7 * (r - 0.5) + e.r(-0.5, 0.5);
        ribbon(
          t,
          [o, f, o + 5 * cosine(c), f + 5 * sine(c), o + 10 * cosine(c + 0.3), f + 10 * sine(c + 0.3)],
          [3, 0.3],
          varyColor(["#6d5138", "#9c7a52", "#cfb286", "#efdfbd"][clamp((a / 45 + e()) | 0, 0, 3)], e, 9),
          4,
        );
      }
    },
    head(t, a, e) {
      const r = "#d2996c",
        o = "#8d5136";
      ([
        [33, 1],
        [93, -1],
      ].forEach(([a, e]) => {
        (shape(t, [a + 4 * e, 58, a - 2 * e, 55, a - 4 * e, 62, a - 1 * e, 71, a + 4 * e, 75], r, 0.6, rgba(o, 0.4)),
          ribbon(t, [a + 2 * e, 60, a - 1 * e, 64, a + 2 * e, 69], 1, rgba(o, 0.8), 5));
      }),
        paintPortraitNeck(t, {
          cx: 63,
          o: [63, 25, 45, 28, 36, 42, 35, 60, 37, 78, 42, 94, 54, 104, 72, 104, 84, 94, 89, 78, 91, 60, 90, 42, 81, 28],
          skin: r,
          sh: o,
          li: "#f3c493",
          bl: "#c95f42",
          by: 73,
          ba: 0.42,
          br: 11,
        }),
        [
          [45, 42, 54, 40.4, 63, 42, 73, 40.4, 81, 42.4],
          [48, 36, 57, 34.8, 68, 35.8, 78, 36.4],
          [50, 47, 58, 45.6, 66, 46.8, 76, 46],
        ].forEach((a) => {
          (ribbon(t, a, 2.2, rgba(o, 0.16), 9), ribbon(t, a, 0.8, rgba(o, 0.32), 9));
        }));
      const f = { col: "#7a5a34", w: 5.6, h: 4.4, ir: 3, tilt: -0.1, lid: 1.8, lo: 0.65, gy: 0, lash: 0.5, fold: 0, shut: e, smile: 1 };
      (paintPortraitEye(t, 50.5, 62, -1, f), paintPortraitEye(t, 76, 62, 1, f));
      for (const a of [-1, 1]) {
        const e = 63.3 + 12.7 * a;
        (ribbon(t, [e + 7 * a, 61, e + 10.5 * a, 58.5, e + 12.5 * a, 58], 0.75, rgba(o, 0.42), 4),
          ribbon(t, [e + 7 * a, 63, e + 11.5 * a, 63.4, e + 13.5 * a, 64.6], 0.75, rgba(o, 0.42), 4),
          ribbon(t, [e + 6.4 * a, 65, e + 10 * a, 67.8, e + 11.5 * a, 70.4], 0.75, rgba(o, 0.36), 4),
          softSpot(t, e, 68.6, 8, 2.6, o, 0.42),
          ribbon(t, [e - 6 * a, 58, e, 56.6, e + 7 * a, 59.2], 1.2, rgba(o, 0.35), 6));
      }
      (ribbon(t, [60.4, 49, 61.2, 55], 1.4, rgba(o, 0.28), 4),
        ribbon(t, [66, 49, 65.2, 55], 1.4, rgba(o, 0.28), 4),
        t.save(),
        (t.globalAlpha = 0.4),
        shape(
          t,
          [59.5, 55, 58.4, 66, 53.4, 75, 55, 79.6, 60, 79.2, 63.4, 81.4, 67, 79.2, 72, 79.6, 73.4, 75, 68.4, 66, 67.4, 55],
          mixColor(r, "#d0704a", 0.4),
          0,
        ),
        t.restore(),
        softSpot(t, 70, 68, 5, 14, o, 0.62, -0.12),
        softSpot(t, 57, 66, 2.4, 9, o, 0.26),
        softSpot(t, 63.4, 81, 11, 3.4, o, 0.85),
        softSpot(t, 73.6, 76.4, 2.4, 4.4, o, 0.45),
        softSpot(t, 53.4, 76.4, 2.2, 4, o, 0.36),
        softSpot(t, 61.6, 67, 3.4, 12, "#ffdfb4", 0.75),
        softSpot(t, 61.6, 75, 4.6, 3.6, "#ffe2bc", 0.7),
        softSpot(t, 63.4, 76.6, 8, 4.6, "#d9603c", 0.3),
        softSpot(t, 59.2, 79.2, 2.2, 1.2, "#6d3322", 0.7),
        softSpot(t, 67.8, 79.2, 2.2, 1.2, "#6d3322", 0.7),
        ribbon(t, [55.4, 61.6, 60.4, 65.4, 65, 66.2, 70.6, 69.6], 1.5, rgba("#f0c3a0", 0.5), 8),
        ribbon(t, [56, 62.8, 60.6, 66.4, 65, 67.1, 70.4, 70.4], 0.55, rgba(o, 0.26), 8));
      const c = ["#7a6152", "#93796a", "#b09a86", "#d3c6b4"];
      for (const a of [-1, 1])
        for (let e = 0; e < 15; e++) {
          const r = e / 14,
            o = 63 + a * (5.5 + 17.5 * r),
            f = 53.6 - 3.4 * sine(r * HALF_TURN) + 2 * r;
          ribbon(t, [o, f + 2.2, o + 2 * a, f - 1, o + 4.6 * a, f - 2.6 + 3 * r], [3.1, 0.4], c[(7 * e) % 4], 4);
        }
    },
    front(t, a, e) {
      const r = BRAM_HAIR,
        o = rgba(mixColor(r[0], EDGE_INK, 0.35), 0.45),
        f = [36, 68, 38, 84, 37, 100, 44, 116, 54, 127, 63, 131, 73, 127, 83, 116, 90, 100, 88, 84, 90, 68, 83, 78, 75, 84, 63, 82, 51, 84, 43, 78];
      (shape(t, f, r[1], 0),
        clipToShape(t, f, () => {
          for (let a = 0; a < 130; a++) {
            const a = e.r(36, 90),
              o = (a - 63) / 27,
              f = 76 + 42 * e();
            ribbon(
              t,
              [a, f, a - 3 * o + e.r(-2, 2), f + 8, a - 7 * o, f + 17],
              [2.8, 0.4],
              rgba(r[clamp(Math.floor(3.2 * e() + (o < -0.1 ? 0.6 : -0.3)), 0, 3)], 0.85),
              4,
            );
          }
        }),
        shape(t, f, 0, 0.65, o));
      for (let a = 0; a < 26; a++) {
        const o = (a / 25) * 2.6 + 0.27,
          f = 63 + 27 * cosine(o),
          c = 93 + 35 * sine(o);
        ribbon(t, [f, c - 5, f + 1.5 * cosine(o), c + 1, f + 4 * cosine(o) - 1, c + e.r(3, 7)], [4, 0.3], r[1 + (a % 3 ? 0 : 1)], 4);
      }
      (shape(t, [56, 91.6, 63, 90.4, 71, 91.6, 67, 96.4, 59, 96.4], "#93493d", 0.5),
        ribbon(t, [57, 92.2, 63, 91.6, 70, 92.2], 1.1, rgba("#5a2a24", 0.75), 5),
        ribbon(t, [59.5, 95, 63.5, 95.8, 67.5, 95], 1.6, "#c4786a", 5));
      for (const a of [-1, 1]) {
        paintLockGroup(
          t,
          [
            [63 + 1 * a, 87, 63 + 8 * a, 88, 63 + 13 * a, 92, 63 + 15 * a, 99, 7],
            [63 + 0.5 * a, 83.4, 63 + 9 * a, 82, 63 + 18 * a, 88, 63 + 22 * a, 100, 12],
          ],
          r,
        );
        const e = 63 + 11 * a,
          f = (t) => [e + a * sine(3 * t) * 1.2, 110 + 23 * t];
        for (let a = 0; a < 5; a++) {
          const [e, c] = f(a / 4.6);
          (shape(
            t,
            [e - 4.2 + 0.35 * a, c - 1, e - 1, c - 3.4, e + 4.2 - 0.35 * a, c - 0.6, e + 2.6, c + 4.4, e, c + 5.4, e - 2.8, c + 4],
            r[a % 2 ? 2 : 1],
            0.6,
            o,
          ),
            ribbon(t, [e - 3 + 0.3 * a, c, e, c + 3.6], 0.9, rgba(r[0], 0.8), 4));
        }
        (oval(t, e, 112, 5.4, 3.5, EDGE_INK), oval(t, e, 112, 4.5, 2.6, "#b0762f"), oval(t, e - 1.2, 111.2, 2.4, 1.1, "#f2cd7e"));
      }
      (paintPanelShape(
        t,
        [62, 14, 45, 17, 34, 29, 32, 46, 34, 56, 38, 48, 42, 37, 50, 31, 58, 33, 65, 29.5, 74, 31, 83, 37, 88, 47, 92, 56, 95, 44, 92, 30, 82, 18],
        r,
        [
          [[58, 18, 42, 28, 35, 52], 6, 2, 0.7],
          [[66, 17, 58, 24, 52, 30], 4, 3, 0.7],
          [[70, 18, 86, 28, 91, 54], 8, 0, 0.8],
          [[62, 18, 72, 24, 78, 33], 4, 3, 0.5],
        ],
      ),
        paintLockGroup(
          t,
          [
            [58, 18, 44, 20, 35, 34, 33, 58, 10],
            [62, 18, 50, 20, 41, 30, 37, 44, 7],
            [70, 17, 84, 20, 92, 32, 93, 56, 10],
            [66, 17, 78, 22, 86, 32, 89, 46, 7],
            [64, 17, 72, 20, 79, 27, 82, 36, 5],
            [36, 44, 31, 56, 35, 66, 33, 76, 6],
            [90, 44, 95, 56, 91, 66, 93, 76, 6],
          ],
          r,
        ));
    },
    top(t, a, e) {},
  },
  nori: {
    piv: [63, 98],
    tilt: -0.085,
    bg(t, a, e) {
      paintPortraitSky(t, ["#79bfcb", "#bfe2d2", "#f8e7be"], e);
      for (let a = 0; a < 5; a++) blob(t, e.r(10, 116), e.r(16, 34), e.r(10, 20), e.r(4, 8), e, rgba("#fffaf0", 0.75), 0.2);
      shape(t, [-10, 78, 30, 75, 70, 79, 140, 74, 140, 150, -10, 150], "#4fa7ad", 0);
      for (let a = 0; a < 20; a++) {
        const a = e.r(-5, 120),
          r = e.r(80, 134);
        ribbon(t, [a, r, a + 8, r - 1.6, a + e.r(14, 26), r], 1.7, rgba(e.pick(["#e9fff0", "#2b7f92"]), 0.6), 6);
      }
    },
    back(t, a, e) {
      paintPanelShape(
        t,
        [62, 22, 42, 26, 31, 42, 28, 62, 24, 80, 28, 96, 40, 99, 50, 94, 76, 94, 88, 99, 99, 94, 102, 79, 97, 62, 95, 42, 84, 26],
        NORI_HAIR,
        [
          [[36, 36, 30, 64, 32, 96], 6, 2, 0.5],
          [[90, 36, 97, 66, 92, 96], 10, 0, 0.75],
          [[44, 70, 40, 94], 12, 0, 0.7],
          [[80, 70, 86, 96], 10, 0, 0.7],
        ],
      );
    },
    body(t, a, e) {
      (shape(t, [55, 84, 54, 102, 46, 110, 63, 122, 81, 110, 72, 102, 71, 84], "#d69a6c", 0),
        clipToShape(t, [55, 84, 54, 102, 46, 110, 63, 122, 81, 110, 72, 102, 71, 84], () => softSpot(t, 65, 93, 20, 14, "#8d4f42", 0.95)),
        strokeSpline(t, [55, 92, 54, 102, 47, 109], rgba(EDGE_INK, 0.36), 0.6),
        strokeSpline(t, [71, 92, 72, 102, 80, 109], rgba(EDGE_INK, 0.36), 0.6),
        clothShape(
          t,
          [14, 142, 20, 120, 34, 111, 50, 105, 63, 116, 78, 105, 94, 111, 107, 120, 113, 142],
          ["#c9b08a", "#fdf3dc", "#fffef6"],
          [
            [[44, 110, 42, 142], 6, 0],
            [[84, 110, 90, 142], 8, 0],
          ],
        ),
        clothShape(
          t,
          [16, 132, 30, 113, 50, 104, 62, 117, 78, 104, 98, 113, 111, 132, 92, 126, 76, 124, 62, 136, 48, 124, 32, 126],
          ["#27738c", "#52b0bf", "#a6e2d8"],
          [
            [[36, 114, 30, 128], 5, 2],
            [[52, 108, 58, 128], 4, 0],
            [[92, 112, 98, 130], 7, 0],
          ],
        ));
      for (let a = 0; a < 9; a++) {
        const e = 22 + 10.4 * a,
          r = 131 + -1.2 * Math.abs(4 - a);
        strokeSpline(t, [e - 3.4, r, e, r - 3, e + 3.4, r], "#fffbe9", 1.2);
      }
      shape(t, [56, 116, 58, 111, 63, 109.4, 68, 111, 70, 116, 63, 120], "#f7a39a", 1);
      for (let a = -1; a < 2; a++) ribbon(t, [63, 118, 63 + 3.6 * a, 111.6], 0.8, rgba("#a04450", 0.8), 3);
    },
    head(t, a, e) {
      const r = "#a95e4a";
      paintPortraitNeck(t, {
        cx: 63,
        o: [63, 30, 47, 34, 40.5, 49, 40, 65, 42, 78, 49, 88.5, 58, 94.6, 68, 94.6, 77, 88.5, 84, 78, 86, 65, 85.5, 49, 79, 34],
        skin: "#e6ac7b",
        sh: r,
        li: "#ffd7a2",
        bl: "#ee6a5c",
        by: 75,
        ba: 0.62,
        br: 12,
      });
      const o = { col: "#2f9f98", w: 6.4, h: 6.6, ir: 4.2, tilt: -0.02, lid: 1.9, lo: 0.62, gy: -0.2, lash: 1.6, shut: e, smile: 1 };
      (paintPortraitEye(t, 51, 64.6, -1, o), paintPortraitEye(t, 75, 64.6, 1, o));
      for (const a of [-1, 1])
        (ribbon(t, [63 + 7 * a, 69.6, 63 + 12 * a, 71.6, 63 + 18 * a, 69.4], 0.8, rgba(r, 0.36), 6),
          ribbon(t, [63 + 18.6 * a, 67.4, 63 + 21 * a, 68.6], 0.6, rgba(r, 0.36), 3));
      (ribbon(t, [42.6, 54.4, 49, 49.8, 57, 52.8], 2.1, "#2b6d73", 8),
        ribbon(t, [83.4, 53.4, 77, 48.4, 69, 52], 2.1, "#2b6d73", 8),
        softSpot(t, 63, 74.4, 5, 4, "#ee7f62", 0.5),
        softSpot(t, 63.2, 77.5, 5.2, 2, r, 0.6),
        softSpot(t, 66.4, 73.4, 2, 4, r, 0.3),
        ribbon(t, [61, 76.8, 63, 77.7, 65.2, 76.7], 0.6, rgba("#a0523f", 0.42), 6),
        softSpot(t, 62.4, 73, 2, 1.8, "#fff2d8", 0.95));
      const f = seededRandom(21);
      for (let a = 0; a < 19; a++) {
        const e = 63 + (a % 2 ? 1 : -1) * f.r(1.5, 17),
          r = 73 + f.r(-3.2, 3.4) - 0.05 * Math.abs(e - 63);
        oval(t, e, r, f.r(0.5, 0.92), f.r(0.5, 0.85), rgba("#8d4a34", 0.62));
      }
      const c = [52.6, 81, 58, 82.4, 63.4, 82.7, 69, 82.2, 74.2, 80.4, 71.4, 87, 66, 90.6, 60.4, 90.4, 55.4, 87];
      (softSpot(t, 63.4, 92.2, 9, 2.8, "#d8705c", 0.45),
        shape(t, c, "#93423f", 0),
        clipToShape(t, c, () => {
          (shape(t, [51, 79, 63, 81, 76, 78.6, 73, 84.8, 63.4, 86, 54, 85], "#fffaf0", 0), oval(t, 63.6, 90.6, 6, 3.3, "#e9817c"));
        }),
        shape(t, c, 0, 0.6, rgba("#a34d43", 0.5)),
        softSpot(t, 51.4, 80.8, 2.4, 1.8, r, 0.6),
        softSpot(t, 75.6, 80, 2.4, 1.8, r, 0.6));
    },
    front(t, a, e) {
      const r = NORI_HAIR;
      (paintPanelShape(
        t,
        [70, 21, 50, 21, 36, 33, 30, 52, 33, 63, 40, 58, 46, 50, 57, 45, 66, 36, 70, 30, 76, 40, 84, 50, 92, 60, 97, 52, 93, 34, 83, 24],
        r,
        [
          [[68, 24, 50, 30, 37, 54], 5, 2, 0.7],
          [[70, 27, 58, 40, 42, 54], 3.4, 0, 0.6],
          [[66, 23, 46, 30, 34, 46], 1.7, 3, 0.8],
          [[72, 25, 86, 36, 93, 54], 5, 0, 0.7],
          [[72, 24, 82, 30, 88, 42], 1.8, 3, 0.5],
        ],
      ),
        paintLockGroup(
          t,
          [
            [40, 46, 29, 58, 34, 72, 27, 86, 30, 100, 14],
            [43, 52, 36, 64, 41, 76, 35, 86, 40, 96, 9],
            [34, 52, 24, 66, 29, 80, 20, 92, 9],
          ],
          r,
        ),
        paintLockGroup(
          t,
          [
            [87, 46, 98, 58, 92, 72, 99, 86, 95, 100, 14],
            [85, 52, 91, 64, 85, 76, 91, 86, 86, 96, 9],
            [92, 52, 103, 66, 98, 80, 107, 92, 9],
          ],
          r,
        ),
        paintLockGroup(
          t,
          [
            [70, 25, 80, 30, 89, 40, 92, 54, 8],
            [70, 25, 62, 40, 54, 46, 50, 55, 7],
            [70, 25, 56, 36, 45, 42, 36, 60, 13],
          ],
          r,
        ));
    },
    top(t, a) {
      (t.save(),
        t.translate(87, 43),
        t.rotate(0.45),
        shape(t, [0, 7, -6, 4, -9, -3, -5, -9, 0, -10.4, 5, -9, 9, -3, 6, 4], "#f58f86", 1.1),
        [-0.9, -0.45, 0, 0.45, 0.9].forEach((a) =>
          ribbon(t, [0, 6, 5 * sine(a), 3 * -cosine(a), 8.4 * sine(a), 8.6 * -cosine(a)], 1, rgba("#b04858", 0.75), 4),
        ),
        ribbon(t, [-5, -5, -2, -8, 2, -8.4], 1.4, rgba("#ffe6dc", 0.9), 4),
        oval(t, 0, 7, 2.2, 2, "#fff4e4"),
        t.restore());
    },
  },
  pyra: {
    piv: [63, 98],
    tilt: 0.075,
    bg(t, a, e) {
      (paintPortraitSky(t, ["#a4485a", "#ee8b52", "#fbd592"], e), oval(t, 28, 38, 17, 17, rgba("#fff0bd", 0.6)));
      for (let a = 0; a < 9; a++) {
        const a = e.r(0, 126),
          r = e.r(84, 136);
        ribbon(
          t,
          [a, r + 16, a + e.r(-9, 9), r - 8, a + e.r(-6, 6), r - e.r(24, 44)],
          [e.r(6, 12), 0.4],
          rgba(e.pick(["#ffbe50", "#ff7f38", "#fff0a8"]), 0.42),
          8,
        );
      }
    },
    back(t, a, e) {
      const r = PYRA_HAIR;
      (paintPanelShape(t, [58, 20, 42, 26, 34, 42, 33, 64, 38, 84, 52, 92, 82, 92, 96, 82, 100, 62, 96, 40, 84, 24], r, [
        [[40, 36, 38, 80], 8, 0, 0.6],
        [[88, 36, 94, 80], 12, 0, 0.8],
      ]),
        paintFlameGroup(
          t,
          [
            [84, 64, 100, 72, 110, 68, 122, 74, 18],
            [80, 76, 94, 86, 106, 84, 116, 92, 16],
            [42, 64, 33, 78, 34, 90, 26, 100, 14],
            [44, 54, 31, 62, 28, 76, 18, 82, 13],
            [84, 50, 104, 56, 112, 48, 127, 48, 22],
            [80, 40, 102, 40, 110, 28, 128, 26, 24],
          ],
          r,
        ));
    },
    body(t, a, e) {
      (shape(t, [54, 84, 53, 102, 38, 110, 30, 142, 98, 142, 90, 110, 74, 102, 72, 84], "#b7774c", 0),
        clipToShape(t, [54, 84, 53, 102, 38, 110, 30, 142, 98, 142, 90, 110, 74, 102, 72, 84], () => {
          (softSpot(t, 66, 94, 24, 15, "#5b2a24", 0.95),
            softSpot(t, 92, 126, 18, 30, "#6b3328", 0.8),
            ribbon(t, [42, 115, 52, 117, 60, 121], 1.6, rgba("#6b3328", 0.7), 5),
            ribbon(t, [86, 115, 76, 117, 67, 121], 1.6, rgba("#6b3328", 0.7), 5));
        }),
        strokeSpline(t, [53, 96, 53, 102, 39, 110, 31, 140], EDGE_INK),
        strokeSpline(t, [73, 96, 74, 102, 89, 110, 97, 140], EDGE_INK),
        clothShape(
          t,
          [36, 142, 40, 128, 52, 124, 63, 130, 76, 124, 88, 128, 92, 142],
          ["#3d2424", "#70403a", "#a56a52"],
          [[[60, 130, 58, 142], 4, 0]],
        ),
        clothShape(
          t,
          [40, 104, 52, 97, 63, 101, 76, 96, 87, 103, 85, 112, 74, 119, 60, 119, 45, 115],
          ["#7a1620", "#bb2f2c", "#e8674a"],
          [
            [[44, 106, 62, 111, 84, 104], 4, 0],
            [[46, 110, 62, 116, 80, 111], 2.6, 2],
            [[52, 100, 64, 105, 78, 99], 2.6, 2],
          ],
        ),
        clothShape(
          t,
          [46, 112, 56, 117, 54, 128, 60, 140, 48, 142, 40, 130],
          ["#7a1620", "#bb2f2c", "#e8674a"],
          [
            [[50, 116, 48, 140], 4, 0],
            [[46, 118, 44, 132], 2, 2],
          ],
        ));
    },
    head(t, a, e) {
      const r = "#74392d";
      (paintPortraitNeck(t, {
        cx: 63,
        o: [
          63, 30, 49, 34, 42.4, 48, 41.6, 61, 43.4, 71, 48.5, 81, 55.5, 91, 61, 95.6, 66, 95.6, 71.5, 90.6, 78, 80.6, 83, 70.6, 84.6, 61, 83.6, 48,
          77, 34,
        ],
        skin: "#c4835a",
        sh: r,
        li: "#eeb27c",
        bl: "#e0563a",
        by: 76,
        ba: 0.4,
        br: 9,
      }),
        softSpot(t, 48, 77, 7, 4, r, 0.4, 0.7),
        softSpot(t, 79, 77, 8, 5, r, 0.6, -0.8),
        softSpot(t, 50.5, 71, 8, 4.5, "#ffdca4", 0.8, 0.25),
        softSpot(t, 76, 71, 6, 3.6, "#ffdca4", 0.55, -0.25));
      const o = { col: "#f0982a", w: 6.3, h: 5, ir: 3.4, tilt: 0.17, lid: 2.3, lo: 0.62, gy: 0.1, lash: 2, shut: e };
      (paintPortraitEye(t, 53, 64.4, -1, { ...o, gx: 0.4 }),
        paintPortraitEye(t, 73.8, 64, 1, { ...o, gx: 0.4 }),
        ribbon(t, [43.8, 54.4, 49, 52.6, 58.8, 58.6], (t) => 2.9 * (1 - 0.05 * t) * Math.min(1, 3 * t + 0.35), "#7c2b1f", 8),
        ribbon(t, [83.8, 53.6, 78.2, 52, 68.6, 57.8], (t) => 2.9 * Math.min(1, 3 * t + 0.35), "#7c2b1f", 8),
        softSpot(t, 67.2, 70.4, 2.8, 8, r, 0.5),
        softSpot(t, 63.2, 77.6, 5.4, 2, r, 0.8),
        softSpot(t, 62.4, 72.4, 2, 6, "#ffd8a4", 0.8),
        ribbon(t, [60.6, 76.9, 63, 77.8, 66, 76.7], 0.6, rgba("#6a2f22", 0.45), 6),
        shape(t, [56.8, 85.2, 60.8, 83.9, 63.8, 84.5, 67.4, 83.7, 74, 82, 69.6, 85.6, 64.4, 86.4, 60, 86.2], rgba("#a14a3e", 0.85), 0),
        shape(t, [58.4, 86, 63.8, 86.4, 69.6, 85.2, 73, 82.4, 70.2, 87.4, 65, 89.6, 60.8, 88.6], rgba("#c4614c", 0.8), 0),
        ribbon(t, [56.4, 85, 60.6, 86, 65.4, 86, 70.4, 84.6, 74.8, 81.6], 0.95, rgba("#5e211c", 0.72), 12),
        softSpot(t, 64.6, 88, 4, 1.2, "#ffc2a0", 0.7),
        softSpot(t, 76.2, 80.4, 2.6, 2.8, r, 0.6),
        softSpot(t, 64.6, 91.6, 5, 1.6, r, 0.5));
    },
    front(t, a, e) {
      const r = PYRA_HAIR;
      (paintPanelShape(
        t,
        [50, 27, 40, 34, 35, 48, 37, 62, 41, 54, 46, 45, 56, 42, 62, 36, 70, 43, 80, 46, 86, 56, 90, 64, 93, 50, 90, 34, 78, 22, 62, 18],
        r,
        [
          [[54, 26, 42, 38, 39, 56], 3, 2, 0.8],
          [[62, 21, 52, 32, 46, 42], 3.6, 3, 0.6],
          [[70, 22, 84, 34, 90, 54], 5, 0, 0.7],
          [[64, 22, 74, 32, 80, 42], 3, 2, 0.6],
        ],
      ),
        paintFlameGroup(
          t,
          [
            [46, 46, 34, 46, 27, 38, 17, 42, 13],
            [48, 38, 37, 31, 34, 20, 22, 20, 16],
            [78, 36, 98, 32, 103, 18, 122, 12, 24],
            [54, 32, 46, 20, 49, 10, 40, 4, 18],
            [72, 30, 88, 20, 94, 8, 113, 2, 24],
            [60, 28, 62, 14, 72, 8, 72, -6, 22],
            [66, 28, 78, 16, 82, 6, 95, -4, 20],
          ],
          r,
        ),
        paintFlameGroup(
          t,
          [
            [43, 46, 38, 60, 42, 72, 36, 86, 9],
            [87, 48, 91, 62, 86, 74, 93, 88, 9],
          ],
          r,
        ),
        paintFlameGroup(
          t,
          [
            [68, 22, 82, 30, 88, 42, 92, 56, 11],
            [56, 24, 46, 34, 43, 44, 36, 54, 11],
            [64, 22, 59, 36, 53, 46, 54, 56, 10],
            [66, 22, 74, 34, 76, 44, 84, 52, 12],
          ],
          r,
        ));
    },
    top(t, a) {
      [
        [40.4, 75],
        [85.6, 74],
      ].forEach((a) => {
        (oval(t, a[0], a[1], 2.6, 3.4, EDGE_INK), oval(t, a[0], a[1], 1.9, 2.7, GOLD[1]), oval(t, a[0] - 0.4, a[1] - 0.8, 0.8, 1.1, GOLD[2]));
      });
    },
  },
  sora: {
    piv: [63, 98],
    tilt: 0.02,
    bg(t, a, e) {
      (paintPortraitSky(t, ["#93b9b4", "#c6d6b4", "#eee7c4"], e),
        [
          [92, "#8db28e"],
          [106, "#6f9a72"],
        ].forEach(([a, r]) => shape(t, ridgeOutline(0, 126, 136, a, 7, e, 5), rgba(r, 0.75), 0)));
      for (let a = 0; a < 8; a++) {
        const a = e.r(12, 100),
          r = e.r(-14, 70);
        ribbon(t, [r, a, r + 20, a - 5, r + 42, a + 3, r + 58, a - 5, r + 52, a - 9], 2, rgba("#fffdf0", 0.5), 12);
      }
    },
    back(t, a, e) {
      const r = SORA_HAIR;
      (paintPanelShape(t, [62, 22, 46, 25, 37, 38, 35, 56, 38, 74, 46, 86, 80, 86, 89, 74, 92, 56, 90, 38, 80, 25], r, [
        [[42, 34, 39, 70], 5, 2, 0.5],
        [[86, 34, 88, 72], 9, 0, 0.8],
      ]),
        paintLock(t, [84, 68, 94, 80, 90, 94, 102, 106], 8, r),
        paintLock(t, [86, 58, 97, 68, 97, 80, 108, 88], 6.5, r));
    },
    body(t, a, e) {
      shape(t, [56, 82, 56, 112, 72, 112, 71, 82], "#e2cbc4", 0.55);
      const r = ["#4b6a52", "#83a07a", "#b8cda0"];
      (clothShape(t, [4, 142, 9, 124, 24, 113, 42, 108, 62, 122, 84, 108, 102, 113, 117, 124, 122, 142], r, [
        [[26, 114, 18, 142], 8, 2],
        [[48, 114, 50, 142], 8, 0],
        [[90, 112, 98, 142], 10, 0],
        [[70, 124, 70, 142], 6, 0],
      ]),
        clothShape(t, [37, 113, 34, 98, 38, 84, 45, 81, 47, 92, 54, 104, 63, 111, 57, 121], r, [
          [[40, 88, 41, 110], 3, 2],
          [[48, 98, 57, 114], 4, 0],
        ]),
        clothShape(t, [88, 113, 92, 98, 89, 82, 82, 80, 79, 92, 72, 104, 63, 111, 70, 121], r, [
          [[86, 86, 86, 110], 5, 0],
          [[78, 98, 68, 114], 3, 2],
        ]));
      const o = ["#8f8a66", "#dcd6ac", "#fdf8dc"];
      for (let a = 0; a < 9; a++) {
        const r = a / 8;
        feather(t, lerp(36, 90, r), 118 + 8 * sine(r * HALF_TURN), 20 + 2 * sine(r * HALF_TURN), 1.57 + -1.3 * (r - 0.5) + e.r(-0.15, 0.15), o);
      }
      (clothShape(
        t,
        [34, 112, 48, 116, 63, 122, 79, 116, 92, 111, 92, 119, 79, 125, 63, 130, 47, 125, 34, 120],
        ["#5d6f49", "#a3b483", "#dfe6bd"],
        [[[38, 117, 62, 126, 90, 116], 2.4, 2]],
      ),
        shape(t, [63, 120, 58, 126, 63, 132, 68, 126], "#7aa06a", 1),
        oval(t, 61.6, 124.6, 1.2, 1.6, "#f4fff0"));
    },
    head(t, a, e) {
      const r = "#a88ea4";
      paintPortraitNeck(t, {
        cx: 62,
        o: [62, 30, 48, 34, 42.4, 48, 42.4, 62, 44.8, 74, 50.2, 84, 56.8, 92, 62.4, 94.5, 68.2, 92, 74.8, 84, 80.2, 74, 82.4, 62, 82.2, 48, 76, 34],
        skin: "#f5e8e0",
        sh: r,
        li: "#fffdf8",
        bl: "#dd9a9a",
        by: 78,
        ba: 0.26,
        br: 9,
      });
      const o = { col: "#2fa06f", w: 6.6, h: 5.1, ir: 3.4, tilt: 0.05, lid: 1.6, lo: 0.76, gy: 0.2, lash: 1.2, shut: e };
      (paintPortraitEye(t, 52.2, 65.6, -1, { ...o, gx: -0.1 }),
        paintPortraitEye(t, 72.8, 65.6, 1, { ...o, gx: 0.1 }),
        ribbon(t, [43.8, 57.4, 50, 55, 58.4, 57.2], 1.6, "#35525a", 8),
        ribbon(t, [81.4, 57.4, 75.2, 55, 66.8, 57.2], 1.6, "#35525a", 8),
        softSpot(t, 65, 73.4, 2.4, 7, r, 0.5),
        softSpot(t, 62.6, 79.2, 4.4, 1.8, r, 0.75),
        ribbon(t, [60.8, 78.5, 62.5, 79.1, 64.4, 78.4], 0.6, rgba("#8a6474", 0.42), 6),
        softSpot(t, 61.8, 72.6, 1.6, 6.4, "#ffffff", 0.85),
        ribbon(t, [56.4, 84.6, 60, 84.7, 63.4, 84.9, 67, 84.1, 69.4, 83], 0.95, rgba("#93566a", 0.72), 8),
        shape(t, [59.6, 85.4, 63.4, 85.7, 67, 84.7, 63.4, 87.4], rgba("#d58a90", 0.55), 0),
        softSpot(t, 62.8, 89.8, 4, 1.4, r, 0.5));
    },
    front(t, a, e) {
      const r = SORA_HAIR;
      (paintPanelShape(
        t,
        [56, 20, 44, 25, 36, 38, 35, 54, 39, 64, 43, 53, 47, 44, 53, 37, 62, 42, 69, 49, 78, 55, 87, 66, 91.4, 60, 91, 40, 82, 26, 70, 19],
        r,
        [
          [[54, 24, 43, 36, 39, 56], 3, 2, 0.8],
          [[58, 24, 50, 30, 45, 40], 1.7, 3, 0.7],
          [[58, 26, 66, 40, 80, 54], 4, 0, 0.7],
          [[62, 23, 74, 36, 87, 58], 3.4, 2, 0.65],
          [[66, 22, 80, 32, 89, 50], 1.7, 3, 0.6],
          [[56, 28, 62, 40, 71, 50], 1.4, 3, 0.45],
        ],
      ),
        paintLockGroup(
          t,
          [
            [88, 46, 94, 60, 89, 74, 93, 90, 9],
            [84, 52, 91, 68, 86, 82, 96, 98, 7],
          ],
          r,
        ),
        paintLockGroup(
          t,
          [
            [42, 40, 36, 54, 41, 68, 37, 84, 8],
            [40, 36, 32, 48, 34, 62, 30, 72, 6],
          ],
          r,
        ),
        paintLockGroup(
          t,
          [
            [60, 21, 80, 25, 90, 40, 92, 58, 9],
            [55, 24, 56, 38, 60, 48, 62.6, 58, 7],
            [54, 23, 44, 34, 41, 48, 38, 62, 9],
            [58, 23, 60, 37, 66, 48, 73, 57.4, 11],
            [60, 23, 76, 35, 86, 52, 86.4, 74, 12],
          ],
          r,
        ));
    },
    top(t, a) {
      (feather(t, 87, 56, 19, -0.75, ["#7c8a62", "#c8d0a0", "#f8f6d8"]), oval(t, 87, 57, 2.3, 2.3, "#6b5236"));
    },
  },
};

const outlinedRibbon = (t, a, e, r, o = 1.5) => {
  const f = widthProfile(e);
  (ribbon(t, a, (t) => f(t) + 0.8 * o, /^#/.test(r) ? mixColor(r, "#54342a", 0.62) : EDGE_INK, 8), ribbon(t, a, e, r, 8));
};

const paintHairFlow = (t, a, e) => {
  const r = (t) => {
      const a = t[t.length - 1];
      return (t) => a * Math.min(1, 0.75 + t) * Math.pow(1 - t, 0.7) + 0.2;
    },
    o = a.map((t) => t.slice(0, -1)),
    f = mixColor(e[0], EDGE_INK, 0.3);
  (a.forEach((a, e) => {
    const c = r(a);
    ribbon(t, o[e], (t) => c(t) + 0.9 * Math.min(1, 5 * t), f, 9);
  }),
    a.forEach((a, f) => ribbon(t, o[f], r(a), e[1], 9)),
    a.forEach((a, f) => {
      const c = r(a);
      (ribbon(
        t,
        o[f],
        (t) => 0.3 * c(t),
        rgba(e[2], 0.75),
        8,
        (t) => -0.2 * c(t),
      ),
        ribbon(
          t,
          o[f],
          (t) => 0.35 * c(t),
          rgba(e[0], 0.5),
          8,
          (t) => 0.26 * c(t),
        ));
    }));
};

const paintArm = (t, a, e, r, o, f, c, s, n = 3, l = 0, i = 1) => {
  (outlinedRibbon(t, [a, e, (a + r) / 2 + n, (e + o - 5) / 2, r - 0.4, o - 5], [f, 0.68 * f], c),
    ((t, a, e, r, o, f = 1) => {
      (t.save(),
        t.translate(a, e),
        t.rotate(r),
        t.scale(f, f),
        shape(t, [-3.4, -8, 2.6, -8, 3.2, -3.6, 7.6, -1.6, 7.2, 0.8, -3.2, 0.8], o, 1),
        ribbon(t, [-3.2, -7.6, 2.6, -7.4], 1.8, mixColor(o, "#ffe9bd", 0.45), 3),
        t.restore());
    })(t, r, o, l, s, i));
};

const stepOffset = (t, a, e = 8) => (null == t ? null : [a + sine(t) * e, 4.4 * -Math.max(0, cosine(t)), 0.28 * -cosine(t)]);

const paintFigureHead = (t, a, e, r, o, f = {}) => {
  const c = [-0.72, -0.4, -0.3, -0.95, 0.42, -0.95, 0.86, -0.38, 0.86, 0.02, 1, 0.22, 0.8, 0.42, 0.7, 0.72, 0.36, 1, -0.18, 0.82, -0.62, 0.3].map(
    (t, o) => (1 & o ? e + t * r * (f.l || 1) : a + t * r * (f.w || 1)),
  );
  (shape(t, c, o, 0.7, rgba(mixColor(o, "#7a4430", 0.65), 0.8)),
    clipToShape(t, c, () => {
      (oval(t, a - 0.45 * r, e + 0.75 * r, 0.7 * r, 0.55 * r, rgba(f.sh || "#8a4a44", 0.32)),
        oval(t, a + 0.25 * r, e + 0.4 * r, 0.3 * r, 0.2 * r, rgba(f.bl || "#ea6a5a", 0.42)));
    }));
  const s = f.e || 0.26;
  f.happy
    ? (strokeSpline(t, [a + 0.02 * r, e + 0.12 * r, a + 0.2 * r, e - 0.06 * r, a + 0.38 * r, e + 0.1 * r], INK, 1.1),
      strokeSpline(t, [a + 0.6 * r, e + 0.1 * r, a + 0.72 * r, e - 0.06 * r, a + 0.84 * r, e + 0.08 * r], INK, 1.1))
    : (oval(t, a + 0.2 * r, e + 0.07 * r, 0.13 * r, r * s, f.ec || INK),
      oval(t, a + 0.7 * r, e + 0.07 * r, 0.1 * r, r * s, f.ec || INK),
      oval(t, a + 0.17 * r, e, 0.05 * r, 0.07 * r, "#fff"),
      strokeSpline(t, [a - 0.02 * r, e - r * (s - 0.1), a + 0.2 * r, e - r * (s - 0.02), a + 0.4 * r, e - r * (s - 0.12)], INK, 1),
      strokeSpline(t, [a + 0.56 * r, e - r * (s - 0.1), a + 0.7 * r, e - r * (s - 0.02), a + 0.86 * r, e - r * (s - 0.12)], INK, 0.9));
  const n = f.b || 0;
  (strokeSpline(t, [a - 0.05 * r, e - 0.36 * r - 0.6 * n, a + 0.22 * r, e - 0.44 * r, a + 0.42 * r, e - 0.36 * r + n], f.bc || INK, 1.1),
    strokeSpline(t, [a + 0.58 * r, e - 0.36 * r + n, a + 0.72 * r, e - 0.42 * r, a + 0.88 * r, e - 0.36 * r - 0.4 * n], f.bc || INK, 1),
    0 !== f.m &&
      strokeSpline(
        t,
        [a + 0.34 * r, e + 0.56 * r, a + 0.54 * r, e + r * (0.6 + (f.sm || 0.04)), a + 0.74 * r, e + r * (0.54 - (f.sk || 0))],
        "#7a3434",
        1.1,
      ));
};

const paintEmberOrb = (t, a, e, r, o, f = 5) => {
  (glow(t, a, e, 2.8 * r, "#ff9a3c", 0.5),
    [
      ["#d8431f", 1.05],
      ["#f58a2c", 0.78],
      ["#ffd25e", 0.5],
      ["#fff6cf", 0.26],
    ].forEach(([c, s]) => {
      for (let n = 0; n < f; n++) {
        const l = 2 * (n / (f - 1) - 0.5);
        ribbon(
          t,
          [
            a + l * r * 0.32 * s,
            e + 0.35 * r * s,
            a + l * r * 0.62 * s + sine(7 * o + n) * r * 0.1,
            e - 0.35 * r * s,
            a + l * r * 0.34 * s + sine(9 * o + 2 * n) * r * 0.24,
            e - r * (1.25 - 0.5 * Math.abs(l)) * s,
          ],
          [0.68 * r * s, 0.3],
          c,
          6,
        );
      }
      oval(t, a, e + 0.2 * r * s, 0.6 * r * s, 0.48 * r * s, c);
    }));
};

const paintWaterOrb = (t, a, e, r, o) => {
  (glow(t, a, e, 3.4 * r, "#8ff0ec", 0.55),
    oval(t, a, e, r + 1, r + 1, "#2a6d7c"),
    oval(t, a, e, r, r, "#5fc4cc"),
    oval(t, a - 0.15 * r, e - 0.2 * r, 0.7 * r, 0.66 * r, "#a9ecdf"),
    oval(t, a - 0.35 * r, e - 0.42 * r, 0.26 * r, 0.2 * r, "#fff"),
    ribbon(
      t,
      [a - 0.7 * r, e + 0.3 * r + 0.6 * sine(3 * o), a, e + 0.12 * r - 0.6 * sine(3 * o), a + 0.7 * r, e + 0.3 * r],
      1.1,
      rgba("#fff", 0.8),
      6,
    ));
};

const FIG = {
  lyra(t, { t: a, ph: e, a: r = 0 }) {
    const o = sine(1.5 * a),
      f = sine(1.5 * a + 1),
      c = null == e ? -7 - 2.4 * sine(1.6 * a) : -1.5 - 1.8 * Math.abs(sine(e)),
      s = LYRA_HAIR;
    (t.save(),
      t.translate(0, c),
      paintHairFlow(
        t,
        [
          [-3, -82, -13, -66, -13, -46, 2.4 * o - 21, -26, 10],
          [0, -82, -9, -60, -8, -42, 2 * f - 13, -22, 9],
          [-5, -80, -17, -64, -19, -48, 3 * o - 29, -37, 7],
        ],
        s,
      ),
      clothShape(
        t,
        [-6, -63, -9, -50, -6, -42, -12, -22, 1.6 * o - 20, -3, -10 + o, 1, 0, -2, 9 + f, 1, 16 + 1.4 * f, -3, 11, -22, 6, -42, 8, -53, 6, -63],
        ["#cdb39c", "#fbf0da", "#fff"],
        [
          [[-3, -40, -9, -20, -14 + o, 0], 4.6, 0],
          [[4, -40, 7, -20, 9 + f, 0], 3.6, 0],
          [[0, -40, -1, -18, -2, 0], 2, 0],
        ],
        1,
      ),
      ribbon(t, [1.6 * o - 19, -3.4, -10 + o, 0.2, 0, -2.8, 9 + f, 0.2, 15 + 1.4 * f, -3.6], 1.4, "#8e86c0", 12),
      outlinedRibbon(t, [5, -60, 12, -51, 17, -53.5], [5.4, 3.6], "#4a4c92"),
      oval(t, 18, -53.6, 2.3, 2.2, "#f6e0d0"),
      clothShape(
        t,
        [-3, -67, -10, -61, -15, -46, -17 + o, -34, -8, -40, 0, -47, 7, -41, 11, -48, 8, -61, 4, -67],
        ["#262556", "#484b92", "#8280c2"],
        [
          [[-7, -62, -12, -44], 3, 2],
          [[4, -62, 6, -46], 3, 0],
        ],
        1,
      ),
      ribbon(t, [-16.5 + o, -34.8, -8, -40.6, 0, -47.4, 7, -41.6, 10.8, -48], 1.2, "#f5ead0", 10),
      outlinedRibbon(t, [18, 2 - 0.3 * c, 19, -40, 20, -88], [2, 2.4], "#8a6540", 1.2),
      t.save(),
      t.translate(20, -95),
      glow(t, 0, 0, 22, "#cfc4ff", 0.55 + 0.4 * r),
      paintCrescentCharm(t, 0, 0, 7.4, GOLD[1], -0.95),
      sparkle(t, 2, -1, 3.6 + 0.5 * sine(3 * a), "#fffbe6"),
      t.restore(),
      shape(t, [-3, -72, -3, -65, 3, -63, 5, -70], "#ecd0c4", 0.8),
      paintFigureHead(t, 0, -78, 8.6, "#f9e6d8", { ec: "#5d5cb8", sh: "#a97f98", w: 0.92, l: 1.08, sm: 0.06, bc: "#8b7da6" }),
      shape(
        t,
        [-7, -72, -9.4, -80, -6, -87.4, 1, -89.4, 7, -86.4, 8, -81, 4, -84.4, 0, -82, -2.6, -76, -4, -68],
        s[1],
        0.7,
        mixColor(s[0], EDGE_INK, 0.3),
      ),
      paintHairFlow(
        t,
        [
          [-1, -86, -6, -78, -4, -68, 0.6 * o - 8, -56, 5.4],
          [5, -86.6, 8.8, -80, 7, -73, 9 + 0.5 * f, -62, 2.8],
        ],
        s,
      ),
      ribbon(t, [-5, -84, 1, -83.4, 7.6, -82.6], 1.5, GOLD[1], 6),
      oval(t, 4.8, -83.4, 1.6, 1.8, GOLD[2]),
      t.restore());
  },
  bram(t, { t: a, ph: e, a: r = 0 }) {
    const o = 0.8 * sine(1.3 * a),
      f = BRAM_HAIR,
      c = ["#4a5058", "#858d90", "#c0c7c0", "#ecebda"],
      s = stepOffset(e, -6, 9),
      n = stepOffset(null == e ? null : e + HALF_TURN, 6, 9);
    (outlinedRibbon(t, [-20, -22, -26, -52 + o, -34, -92 + o], [3, 3.6], "#7b5638"),
      t.save(),
      t.translate(-35, -96 + o),
      t.rotate(-0.2),
      paintRock(t, [-15, -8, -12, -13, 0, -12, 13, -13, 16, -6, 16, 5, 12, 11, 0, 9, -13, 11, -16, 4], c, seededRandom(12), { k: 1, m: 4 }),
      ribbon(t, [-6, -11, -5, 9], 3, "#6d4a36", 5),
      ribbon(t, [6, -11, 6, 9], 3, "#6d4a36", 5),
      t.restore(),
      s
        ? (paintArm(t, -6, -32, s[0], s[1], 11, "#5e4a3a", "#4a3428", 2, s[2], 1.35),
          paintArm(t, 6, -32, n[0], n[1], 11.5, "#6d5642", "#5a4030", 2, n[2], 1.35))
        : (paintArm(t, -8, -32, -15, 0, 12, "#5e4a3a", "#4a3428", -2, 0, 1.4), paintArm(t, 7, -32, 12, 0, 12.5, "#6d5642", "#5a4030", 3, 0, 1.4)),
      outlinedRibbon(t, [-14, -66 + o, -24, -54 + o, -23.5, -41 + o], [11, 8], "#cf9468"),
      ribbon(t, [-24, -50 + o, -23.5, -41 + o], 9, "#6d4a36", 5),
      oval(t, -23.5, -39 + o, 5, 4.6, EDGE_INK),
      oval(t, -23.5, -39 + o, 4.2, 3.8, "#cf9468"),
      clothShape(
        t,
        [-15, -72 + o, -20, -56 + o, -17, -38, -19, -22, -6, -18, 2, -21, 12, -18, 18, -23, 16, -38, 20, -56 + o, 15, -72 + o, 0, -76 + o],
        ["#5a4030", "#8f6c48", "#c49a66"],
        [
          [[-14, -66, -14, -22], 7, 2],
          [[12, -66, 12, -22], 8, 0],
          [[0, -36, -2, -20], 3, 0],
        ],
        1.1,
      ),
      clothShape(t, [-17.6, -42, -18, -35, 0, -31, 17, -35, 16.6, -42, 0, -38], ["#4d2f22", "#74482f", "#a8714a"], [], 0.9),
      shape(t, [-4, -40, 0, -42, 4, -40, 4, -33, 0, -31, -4, -33], c[1], 0.9),
      shape(t, [-24, -68 + o, -19, -78 + o, -9, -78 + o, -6, -68 + o, -10, -60 + o, -21, -59 + o], c[1], 1.1),
      ribbon(t, [-22, -68 + o, -17, -75 + o, -10, -75 + o], 2.2, rgba(c[3], 0.8), 6),
      ribbon(t, [-21, -62 + o, -14, -65 + o, -8, -62 + o], 1.4, rgba(EDGE_INK, 0.6), 6));
    for (let a = 0; a < 13; a++) {
      const e = a / 12,
        r = 28 * e - 14,
        f = -72 + o - 4 * sine(e * HALF_TURN);
      ribbon(t, [r, f - 2, r + 7 * (e - 0.5), f + 3, r + 11 * (e - 0.5), f + 8], [6, 0.6], ["#7c5f42", "#a88760", "#cfb286"][a % 3], 4);
    }
    (paintFigureHead(t, 1, -84 + o, 10, "#cf9468", { sh: "#7a4030", w: 1.05, bc: "#d8cbb8", b: 0.6, m: 0, e: 0.2 }),
      oval(t, 10.8, -81.6 + o, 3, 2.4, EDGE_INK),
      oval(t, 10.6, -81.8 + o, 2.4, 1.9, "#d08a66"),
      shape(
        t,
        [-7, -82 + o, -6, -72 + o, 0, -62 + o, 7, -57 + o, 13, -63 + o, 13, -74 + o, 10, -78 + o, 4, -77 + o, -2, -80 + o],
        f[1],
        0.7,
        mixColor(f[0], EDGE_INK, 0.3),
      ));
    for (let a = 0; a < 7; a++)
      ribbon(t, [2.2 * a - 3, -76 + o, 2 * a - 1, -69 + o, 1 + 1.6 * a, -62 + o], [1.7, 0.3], rgba(f[(a % 3) + 1 > 3 ? 3 : (a % 3) + 1], 0.85), 4);
    (paintHairFlow(
      t,
      [
        [9, -79 + o, 4, -77.5 + o, -1, -73 + o, 4],
        [9, -79 + o, 13, -77 + o, 15, -72 + o, 3.4],
      ],
      f,
    ),
      oval(t, 5, -60 + o, 2.2, 1.6, "#d59a45"),
      shape(
        t,
        [-9, -78 + o, -11, -88 + o, -6, -96 + o, 3, -97 + o, 9, -93 + o, 9, -90 + o, 2, -92.6 + o, -3, -89 + o, -5, -82 + o],
        f[2],
        0.7,
        mixColor(f[0], EDGE_INK, 0.3),
      ),
      ribbon(t, [-9, -86 + o, -4, -94 + o, 4, -95 + o], 1.4, f[3], 6));
    const l = 4 * r;
    (t.save(), t.translate(20 + l, 0.6 * o - 37));
    const i = [-13, -24, 0, -28, 13, -24, 15, -6, 10, 14, 0, 28, -10, 14, -15, -6];
    shape(t, i, c[1], 1.3);
    const h = i.map((t, a) => 0.8 * t);
    (shape(t, h, "#7c5a3c", 0.9),
      clipToShape(t, h, () => {
        (ribbon(t, [-10, -20, -7, 0, -2, 20], 7, rgba("#b98d58", 0.8), 6), ribbon(t, [10, -20, 9, 0, 3, 22], 8, rgba("#2f2418", 0.3), 6));
      }),
      paintLimbs(t, [{ p: [0, 12, 0, 0, 0, -8], w: [3.4, 1.5] }], ["#a98a4c", "#dcc07a", "#f5e3a8"], 0.6),
      [
        [-0.9, 8],
        [-0.3, 10],
        [0.3, 10],
        [0.9, 8],
      ].forEach(([a, e]) => leaf(t, 0, -5, e, -1.57 + a, "#d8c486", 0.8)),
      [
        [-11, -20],
        [11, -20],
        [0, 23],
      ].forEach((a) => oval(t, ...a, 1.5, 1.5, c[3])),
      t.restore());
  },
  nori(t, { t: a, ph: e, a: r = 0 }) {
    const o = -2.2 * Math.abs(sine(2.1 * a)),
      f = sine(2.4 * a),
      c = NORI_HAIR,
      s = stepOffset(e, -3, 7),
      n = stepOffset(null == e ? null : e + HALF_TURN, 3, 7);
    (t.save(),
      t.translate(0, 0.6 * o),
      s
        ? (paintArm(t, -2, -26, s[0], s[1], 6.4, "#d99e70", "#7a5238", 1.5, s[2]),
          paintArm(t, 3, -26, n[0], n[1], 6.6, "#e6ac7b", "#8f6242", 1.5, n[2]))
        : (paintArm(t, -2, -26, -8, 0.6 * -o, 6.4, "#d99e70", "#7a5238", 2, 0.05), paintArm(t, 3, -26, 5, 0.6 * -o, 6.6, "#e6ac7b", "#8f6242", 2)),
      outlinedRibbon(t, [-7, -50, -15, -45, -18, -52 + f], [4.8, 3.4], "#e6ac7b"),
      clothShape(
        t,
        [-7, -54, -8, -42, -14, -26, -16 + f, -19, -6, -17, 2, -19, 10, -17, 15 + f, -20, 10, -32, 7, -42, 7, -54],
        ["#c9a880", "#fdf3dc", "#fff"],
        [
          [[-4, -40, -9, -20], 4, 0],
          [[4, -40, 8, -20], 3, 0],
        ],
        1,
      ),
      ribbon(t, [-15 + f, -20, -6, -18.4, 2, -20.4, 10, -18.4, 14 + f, -21], 2.4, "#4aa7b8", 10),
      ribbon(t, [-8.4, -39, 0, -37, 8, -39.6], 3, "#f08d7d", 6),
      clothShape(
        t,
        [-3, -58, -10, -54, -14, 0.6 * f - 42, -6, -44, 0, -47, 7, -43, 12, -47, 8, -55, 3, -58],
        ["#27738c", "#54b4c2", "#a9e5d9"],
        [[[-6, -55, -9, -44], 3, 2]],
        1,
      ),
      outlinedRibbon(t, [17, -4 - 0.6 * o, 18, -40, 21, -74, 28, -79, 32, -73], (t) => 2.3, "#9a6d44", 1.2),
      strokeSpline(t, [32, -73, 32, -68], EDGE_INK, 1),
      paintWaterOrb(t, 32, 0.6 * f - 62, 5.6 + 2 * r, a),
      ribbon(t, [27.5, -67, 32, -69, 36.5, -67], 2.2, "#8f6242", 5),
      outlinedRibbon(t, [7, -52, 13, -45, 18.4, -49], [4.8, 3.4], "#e6ac7b"),
      oval(t, 18.8, -49, 2.4, 2.4, EDGE_INK),
      oval(t, 18.8, -49, 1.8, 1.8, "#e6ac7b"),
      paintHairFlow(
        t,
        [
          [-2, -74, -11, -66, -9, -58, -14 + f, -51, 9],
          [-4, -72, -13, -68, -14, -60, -20 + f, -57, 6],
        ],
        c,
      ),
      shape(t, [-3, -60, -2, -55, 3, -54, 4, -60], "#d99e70", 0.7),
      paintFigureHead(t, 0, -67, 9.2, "#e8b080", { happy: 1, w: 1.04, l: 0.96, m: 0, bl: "#ef5f55", bc: "#2b6d73" }),
      shape(t, [2.8, -62.8, 5.4, -62.4, 7.6, -63.4, 6.6, -60.6, 4.4, -60.2], "#7c2f33", 0.7),
      ribbon(t, [3.2, -62.4, 7.2, -62.9], 1.1, "#fff", 3),
      shape(
        t,
        [-8, -63, -11, -70, -7, -78, 1, -80, 8, -77, 10, -71, 6, -74, 1, -73, -3, -68, -4, -60, -6, -57],
        c[1],
        0.7,
        mixColor(c[0], EDGE_INK, 0.3),
      ),
      paintHairFlow(
        t,
        [
          [4, -79, -3, -75, -6, -66, 0.4 * f - 5, -57, 6.4],
          [4, -79, 9, -76, 10, -70, 8.6, -66, 3.4],
        ],
        c,
      ),
      ribbon(t, [-6, -74, -2, -78, 4, -78.4], 1.5, c[3], 5),
      t.save(),
      t.translate(-3, -75),
      t.rotate(-0.4),
      shape(t, [0, 3, -3, 1, -3.6, -2, 0, -4, 3.6, -2, 3, 1], "#f58f86", 0.8));
    for (const a of [-0.5, 0, 0.5]) ribbon(t, [0, 2.4, 4 * sine(a), -3], 0.6, "#b04858", 3);
    (t.restore(), t.restore());
  },
  pyra(t, { t: a, ph: e, a: r = 0 }) {
    const o = sine(2.6 * a),
      f = sine(3.1 * a + 1),
      c = 0.9 * sine(2 * a),
      s = PYRA_HAIR,
      n = null == e,
      l = "#c4835a",
      i = stepOffset(e, -4, 9),
      h = stepOffset(null == e ? null : e + HALF_TURN, 4, 9),
      d = n ? 7 : 1,
      b = n ? -52 + c : -58,
      p = n ? 0.6 * c - 30 : -33,
      u = n ? 14 : 4,
      m = n ? -64 + c : -72,
      k = (t, a) => [d - 3, b - 5, d - 0.38 * a, b - 7 + 2 * o + t, d - 0.7 * a, b - 3 + 2 * f + t, d - a, b - 10 + 3 * o + t];
    (outlinedRibbon(t, k(0, 31), (t) => 6.2 * (1 - 0.55 * t), "#bb2f2c"), outlinedRibbon(t, k(5, 25), (t) => 5 * (1 - 0.5 * t), "#9a2028"));
    const w = "#4a2e30";
    (i
      ? (paintArm(t, -3, p, i[0], i[1], 8, w, "#6d3a2a", 2, i[2], 1.1), paintArm(t, 3, p, h[0], h[1], 8.4, "#5a3a38", "#7d4530", 2, h[2], 1.1))
      : (paintArm(t, -4, p, -23, 0, 8.4, w, "#6d3a2a", 5, 0.12, 1.1), paintArm(t, 3, p, 17, 0, 9, "#5a3a38", "#7d4530", 7, 0, 1.1)),
      outlinedRibbon(t, [d - 5, b + 2, d - 15, b + 10, d - 22, b + 3], [6, 4], "#b3724a"),
      paintEmberOrb(t, d - 24, b - 1, 5.4 + 3 * r, a + 2, 4),
      clothShape(
        t,
        [d - 7, b - 3, d - 9, b + 8, -8, p - 1, -10, p + 7, 0, p + 5, 9, p + 8, 8, p - 2, d + 6, b + 9, d + 7, b - 2],
        ["#3d2424", "#7c4538", "#c07a54"],
        [
          [[d - 4, b, -5, p + 4], 4, 2],
          [[d + 4, b, 5, p + 4], 4, 0],
        ],
        1,
      ),
      ribbon(t, [-8.4, p - 1, 0, p - 2.6, 8.6, p - 2], 3.4, "#d9924a", 6),
      outlinedRibbon(t, [d + 4, b + 1, d + 13, b + 7, d + 23, b + 1], [6.4, 4.2], l),
      ribbon(t, [d + 15, b + 6, d + 21, b + 2.4], 5.6, "#6d3a2a", 4),
      oval(t, d + 25, b, 2.8, 2.6, EDGE_INK),
      oval(t, d + 25, b, 2.2, 2, l),
      paintEmberOrb(t, d + 30, b - 3, 7 + 5 * r, a),
      shape(t, [u - 5, m + 4, u - 5, m + 11, u + 2, m + 11, u + 3, m + 6], "#b3724a", 0.7),
      paintHairFlow(
        t,
        [
          [u - 1, m - 4, u - 14, m - 6 + o, u - 20, m + 1 + o, u - 31 + f, m - 4 + 2 * o, 12],
          [u - 2, m - 2, u - 13, m + 3, u - 18, m + 9 + o, u - 28 + o, m + 7 + 2 * f, 10],
          [u, m - 6, u - 9, m - 15 + o, u - 18, m - 13 + o, u - 26 + f, m - 20 + o, 13],
          [u + 2, m - 6, u - 3, m - 18 + o, u - 11, m - 20, u - 14 + o, m - 29 + f, 11],
          [u + 4, m - 6, u + 4, m - 16, u - 1 + o, m - 21, u + 1 + f, m - 28, 8],
        ],
        s,
      ),
      paintFigureHead(t, u, m, 8.7, l, { sh: "#5b2a24", ec: "#b9651a", b: 1.5, bc: "#6a231a", sk: 0.18, sm: 0.02, w: 0.98 }),
      shape(
        t,
        [
          u - 7,
          m + 4,
          u - 9.6,
          m - 4,
          u - 5,
          m - 10.6,
          u + 3,
          m - 11.6,
          u + 9,
          m - 7,
          u + 8,
          m - 3,
          u + 4,
          m - 6.6,
          u,
          m - 4.6,
          u - 3,
          m - 1,
          u - 4,
          m + 6,
        ],
        s[1],
        0.7,
        mixColor(s[0], EDGE_INK, 0.3),
      ),
      paintHairFlow(
        t,
        [
          [u + 3, m - 10, u - 3, m - 7, u - 5, m - 1, u - 7 + 0.6 * o, m + 5, 6],
          [u + 4, m - 11, u + 9, m - 8, u + 8, m - 3, u + 11 + 0.4 * o, m - 1, 4],
        ],
        s,
      ),
      ribbon(t, [u - 5, m - 7, u, m - 10, u + 5, m - 10], 1.6, s[3], 6),
      clothShape(
        t,
        [d - 8, b - 3, d - 4, b - 9, d + 5, b - 9, d + 9, b - 4, d + 5, b + 1, d - 3, b + 1],
        ["#7a1620", "#c43430", "#ec7050"],
        [[[d - 6, b - 4, d + 1, b - 2, d + 8, b - 5], 2.6, 2]],
        1,
      ));
  },
  sora(t, { t: a, ph: e, a: r = 0 }) {
    const o = sine(1.9 * a),
      f = sine(2.3 * a + 1),
      c = 1.2 * sine(1.7 * a),
      s = SORA_HAIR,
      n = ["#48664e", "#85a47c", "#bdd1a4"],
      l = stepOffset(e, -3, 8),
      i = stepOffset(null == e ? null : e + HALF_TURN, 3, 8);
    (t.save(),
      t.translate(0, 0.5 * c - (null == e ? 2 : 0)),
      clothShape(
        t,
        [-4, -67, -12, -56, -20, 2 * o - 38, 3 * o - 34, 3 * f - 20, 4 * f - 40, 3 * o - 8, 2 * o - 26, -11, -18, -5 + o, -8, -20, 0, -44],
        n,
        [
          [[-8, -62, -18, -36, 3 * o - 34, -12], 5, 2],
          [[-4, -56, -10, -30, -20, -10], 4, 0],
        ],
        1,
      ),
      l
        ? (paintArm(t, -2, -33, l[0], l[1], 6.2, "#3e4a4a", "#5c5040", 2, l[2]),
          paintArm(t, 2, -33, i[0], i[1], 6.6, "#4c5a58", "#6c5e48", 2, i[2]))
        : (paintArm(t, -2, -33, -10, 0, 6.2, "#3e4a4a", "#5c5040", 4, 0.45), paintArm(t, 2, -33, 9, -3, 6.6, "#4c5a58", "#6c5e48", 3, 0.18)));
    const h = (a, e, o, f = 1) => {
      (t.save(), t.translate(a, e), t.rotate(o), t.scale(1, f), r && glow(t, 16, -4, 22, "#bfffd8", 0.3 + 0.4 * r));
      const c = ["#e8ece4", "#a5bdb8"];
      (ribbon(t, [2, 0, 14, -3, 25, -11, 31, -22], (t) => (6.4 * (1 - 0.96 * t) + 0.6) * Math.min(1, 4 * t + 0.4) + 1.4, EDGE_INK, 12),
        ribbon(t, [2, 0, 14, -3, 25, -11, 31, -22], (t) => 6.4 * (1 - 0.96 * t) * Math.min(1, 4 * t + 0.4), c[0], 12),
        ribbon(t, [4, 1.2, 15, -1.4, 26, -9.6], 1.5, c[1], 8),
        ribbon(t, [-6, 1, 2.6, 0], 3.4, "#6b4a34", 4),
        oval(t, 2.4, 0, 1.6, 3, "#b58d4c"),
        t.restore());
    };
    (h(-20, -58 + o, HALF_TURN + 0.55, -1),
      outlinedRibbon(t, [-4, -60, -13, -54, -19, -58 + o], [5, 3.4], "#9db892"),
      clothShape(
        t,
        [-6, -65, -7.5, -52, -5, -42, -8, -26, 0, -28, 7, -25, 6, -42, 7.6, -54, 6, -65],
        ["#5a6b52", "#dcdcbc", "#fbf8e0"],
        [[[-3, -62, -4, -30], 3, 0]],
        1,
      ),
      ribbon(t, [-6, -43, 0, -41, 6.4, -43.4], 3.2, "#6b5236", 5),
      clothShape(t, [-7, -66, -9, -55, -3, -49, 2, -56, 9, -50, 9, -60, 6, -66], n, [[[-5, -64, -5, -53], 3, 2]], 1),
      outlinedRibbon(t, [6, -61, 13, -52, 20, 0.6 * o - 47], [5, 3.4], "#b4cba2"),
      h(21, 0.6 * o - 46, -0.05));
    for (let a = 0; a < 6; a++) feather(t, -5 - 3.4 * a, 0.6 * a - 67 + o * a * 0.35, 8, 2.5 + 0.1 * o, ["#8f8a66", "#e4deb4", "#fff"]);
    (paintHairFlow(t, [[-2, -82, -10, -78, -13, -72 + o, -20 + o, -70 + f, 7]], s),
      paintFigureHead(t, 1, -77, 8.3, "#f3e4da", {
        sh: "#8f7490",
        ec: "#1f8a5c",
        e: 0.15,
        w: 0.9,
        l: 1.12,
        bl: "#dd9a9a",
        b: 0.7,
        sm: 0.02,
        sk: 0.08,
        bc: "#1f3a42",
      }),
      clothShape(t, [-7, -72, -8, -65, 0, -62, 8, -65, 7, -69.6, 0, -67.6], n, [], 1),
      shape(
        t,
        [-6, -70, -9, -78, -6, -86, 1, -88.6, 7, -86, 9.6, -80, 8.4, -74, 6, -78, 1, -80, -2, -76, -4, -69],
        s[1],
        0.7,
        mixColor(s[0], EDGE_INK, 0.3),
      ),
      paintHairFlow(
        t,
        [
          [0, -87, 5, -83, 7, -78, 9 + 0.3 * o, -72, 6],
          [-1, -87, -6, -82, -5, -74, -8, -67, 5.4],
        ],
        s,
      ),
      ribbon(t, [-6, -81, -2, -86, 4, -86.4], 1.5, s[2], 6),
      feather(t, -5, -81, 10, 0.06 * o - 2.5, ["#7c8a62", "#c8d0a0", "#f8f6d8"]),
      t.restore());
  },
};

const buildEarthshakerSprites = (t) => {
  const a = {},
    e = seededRandom(t ? 611 : 404),
    r = ROCK_TONES[t],
    o = BARK_TONES[t],
    f = CANOPY_TONES[t],
    c = (t, e) => {
      const r = makeCanvas(290, 250);
      (r.c.translate(150, 225), e(r.c), (a[t] = r));
    },
    d = (t, a) =>
      paintLimbs(
        t,
        a.map((t) => ({ p: t.slice(0, -1), w: [t[t.length - 1], 1] })),
        o,
        1.5,
      );
  return (
    c("back", (a) => {
      const f = t ? ["#4a3a34", "#6f5a38", "#9c7a3c", "#cf9c48", "#f3cd7c"] : LEAF_RAMPS[1];
      (2 == t
        ? [
            [40, -140, 9, 54, 0.1],
            [60, -136, 7, 44, 0.5],
            [26, -146, 6, 36, -0.2],
            [72, -122, 5, 30, 0.8],
          ].forEach((t, e) => paintCrystal(a, ...t, CRYSTAL_TONES[1 & e]))
        : 1 == t
          ? [
              [34, -146, 40, -0.1],
              [56, -140, 46, 0.35],
              [76, -126, 34, 0.8],
            ].forEach((t) => paintCoralFan(a, ...t, e))
          : paintLimbs(
              a,
              [
                { p: [46, -146, 42, -168, 52, -184, 46, -204], w: [11, 3] },
                { p: [46, -178, 62, -188, 74, -192], w: [5, 1.4] },
                { p: [46, -176, 32, -186, 24, -192], w: [4.6, 1.2] },
              ],
              o,
            ),
        t % 3 == 0 &&
          [
            [46, -206, 20, 11],
            [72, -194, 15, 9],
            [25, -194, 13, 8],
          ].forEach((r) => foliageMass(a, ...r, f, e, { s: 0.95, airy: t, n: t ? 70 : 0 })),
        paintRock(a, [52, -52, 64, -58, 82, -46, 86, -20, 92, 0, 72, 5, 48, 4, 46, -22], r, e, { k: 2 }),
        d(a, [
          [62, -54, 54, -34, 70, -16, 64, 4, 8],
          [80, -46, 88, -24, 82, -8, 98, 5, 7],
        ]));
    }),
    c("armR", (t) => {
      (paintRock(t, [58, -132, 82, -140, 104, -124, 112, -98, 98, -78, 74, -84, 60, -104], r, e, { k: 2 }),
        d(t, [
          [92, -92, 108, -72, 98, -48, 106, -24, 13],
          [100, -94, 92, -70, 108, -50, 96, -22, 10],
          [84, -86, 90, -60, 100, -44, 90, -26, 8],
        ]),
        paintRock(t, [82, -32, 98, -42, 118, -34, 126, -14, 118, 3, 98, 6, 82, 2, 76, -14], r, e, { k: 2 }));
      for (let a = 0; a < 4; a++) paintRock(t, blobPoints(84 + 10.5 * a, 1 + (a % 2), 6.4, 7.4, e, 0.12, 7), r, e, { k: 0, m: 2, lw: 1 });
      mossLine(t, [60, -130, 82, -139, 106, -122], 14, e, f, 130);
    }),
    c("body", (a) => {
      paintRock(a, [-34, -50, -16, -58, 4, -44, 6, -20, 12, 0, -10, 6, -38, 4, -42, -20], r, e, { k: 2 });
      for (let t = 0; t < 4; t++) paintRock(a, blobPoints(12 * t - 34, 2, 7, 5.4, e, 0.12, 7), r, e, { k: 0, m: 2, lw: 1 });
      (paintRock(a, [-46, -92, -44, -124, -16, -152, 24, -162, 62, -150, 84, -116, 84, -74, 64, -44, 22, -32, -20, -40, -42, -62], r, e, {
        k: 5,
        m: 26,
        cw: 1.7,
      }),
        [
          [34, -72, 26, 20],
          [58, -94, 20, 18],
          [-22, -66, 18, 15],
          [30, -128, 24, 15],
          [2, -132, 16, 13],
        ].forEach((t) => paintRock(a, blobPoints(...t, e, 0.13, 9), r, e, { k: 1, m: 6, lw: 0.9 })),
        d(a, [
          [62, -126, 44, -104, 50, -74, 30, -44, 10],
          [-30, -122, -38, -96, -22, -72, -30, -42, 9],
          [44, -140, 20, -118, 26, -96, 40, -60, 7],
          [78, -96, 60, -74, 66, -52, 54, -34, 8],
          [8, -48, -6, -30, 2, -14, -16, 4, 7],
          [30, -40, 22, -22, 34, -10, 26, 5, 7],
        ]));
      const c = [-14, -90, -8, -108, 6, -112, 18, -102, 20, -82, 10, -66, -4, -66, -14, -76];
      (shape(a, c, o[1], 1.4),
        clipToShape(a, c, () => {
          for (let t = 0; t < 5; t++)
            shape(
              a,
              c.map((a, e) => (1 & e ? (a + 88) * (1 - 0.17 * t) - 88 : 3 + (a - 3) * (1 - 0.17 * t))),
              0,
              1.6,
              rgba(t % 2 ? o[2] : o[0], 0.9),
            );
        }),
        shape(
          a,
          c.map((t, a) => (1 & a ? 0.56 * (t + 88) - 88 : 3 + 0.56 * (t - 3))),
          "#5a2412",
          1,
        ),
        mossLine(a, [-44, -116, -16, -151, 24, -161, 62, -149, 84, -114], 26, e, f, 420));
      for (let t = 0; t < 26; t++) {
        const t = splinePoint([-42, -112, -14, -138, 24, -146, 60, -136, 82, -104], e());
        ribbon(a, [t[0], t[1], t[0] + e.r(-1, 1), t[1] + e.r(6, 18)], [3, 0.4], varyColor(f[e.i(0, 2)], e, 8), 4);
      }
      for (let r = 0; r < 16; r++) {
        const r = splinePoint([-36, -124, -14, -149, 24, -160, 60, -148], e());
        paintFlower(a, r[0], r[1] + e.r(0, 9), e.r(1.8, 2.8), e.pick(BIOMES[t].fl), e, 0);
      }
    }),
    c("head", (t) => {
      (d(t, [
        [-46, -126, -54, -144, -50, -158, -62, -172, 7],
        [-54, -146, -66, -152, -74, -164, 4.5],
        [-34, -126, -30, -144, -36, -156, -28, -168, 6],
        [-32, -146, -22, -152, -18, -162, 4],
      ]),
        paintRock(t, [-74, -100, -72, -118, -56, -130, -36, -130, -22, -116, -20, -96, -28, -80, -44, -72, -62, -76, -72, -86], r, e, {
          k: 2,
          m: 12,
          lw: 1.4,
        }),
        paintRock(t, [-78, -108, -70, -120, -54, -120, -48, -114, -36, -122, -22, -114, -22, -106, -38, -108, -50, -104, -62, -108], r, e, {
          k: 0,
          m: 4,
        }),
        shape(t, [-68, -100, -61, -105, -54, -100, -59, -95.6], "#3a1a10", 1),
        shape(t, [-44, -99, -36, -104.6, -28, -100, -35, -95], "#3a1a10", 1),
        paintRock(t, [-54, -100, -49, -104, -44, -98, -43, -88, -50, -86, -56, -89], r, e, { k: 0, m: 2, lw: 0.9 }),
        ribbon(t, [-66, -83, -56, -80, -44, -80.6, -31, -85], 2.2, UMBER, 9));
      for (let a = 0; a < 30; a++) {
        const r = e(),
          o = lerp(-68, -26, r),
          c = -7 * Math.pow(2 * r - 1, 2) - 78;
        ribbon(
          t,
          [o, c, o + e.r(-2, 2), c + 9, o + e.r(-3, 3), c + e.r(12, 30) * (1 - 0.5 * Math.abs(2 * r - 1))],
          [4.6, 0.5],
          varyColor(f[clamp((2 * e() + a / 16) | 0, 0, 3)], e, 9),
          5,
        );
      }
      mossLine(t, [-72, -117, -55, -129, -36, -130, -22, -116], 8, e, f, 100);
    }),
    c("armL", (t) => {
      (paintRock(t, [-34, -126, -10, -134, 12, -120, 14, -98, -4, -84, -28, -90, -40, -106], r, e, { k: 2 }),
        d(t, [
          [-22, -94, -48, -80, -54, -54, -72, -28, 15],
          [-10, -92, -34, -74, -60, -58, -64, -24, 12],
          [-30, -96, -56, -74, -50, -46, -80, -30, 9],
        ]),
        paintRock(t, [-100, -20, -92, -38, -72, -44, -52, -34, -46, -14, -54, 2, -76, 7, -96, 2], r, e, { k: 3, cw: 1.6 }));
      for (let a = 0; a < 4; a++) paintRock(t, blobPoints(12.6 * a - 94, 0 + (a % 2) * 2, 7.6, 8.6, e, 0.12, 7), r, e, { k: 0, m: 2, lw: 1 });
      (mossLine(t, [-36, -118, -10, -133, 13, -116], 20, e, f, 170), mossLine(t, [-96, -32, -74, -43, -52, -32], 9, e, f, 60));
    }),
    (a.run = [
      [-24, -52, -16, -60, -8, -52, -14, -46, -20, -50],
      [52, -104, 60, -112, 68, -104, 60, -96, 56, -103, 62, -105],
      [26, -134, 34, -126, 30, -118],
      [34, -134, 26, -122],
    ]),
    a
  );
};

const buildImpSprite = (t) => {
  const a = [
    ["#35603f", "#578a43", "#8fb14c", "#c6d267", "#eef0a0"],
    ["#1f5f6a", "#3b98a0", "#74c8b8", "#b4e6cc", "#ffe6d0"],
    ["#3a2f5c", "#6a4f8e", "#9a7cb8", "#c8a8d8", "#f0dcf4"],
    ["#5a3a30", "#98553a", "#cc8544", "#f3bd68", "#ffe0a0"],
  ][t];
  return swayingSprite(1, 84, 84, 42, 72, [0.01], seededRandom(8 + t), (e) => {
    const r = seededRandom(31);
    (outlinedRibbon(e, [-6, -10, -9, -4, -8, 0], [5, 4], "#6d5138"), outlinedRibbon(e, [7, -10, 9, -4, 7, 0], [5, 4], "#6d5138"));
    for (const t of [-9, 6]) shape(e, [t - 5, 1.4, t - 4, -2.4, t + 1, -3, t + 4, 1.4], "#7d5d40", 0.9);
    outlinedRibbon(e, [-14, -24, -24, -28, -28, -38], [4, 2.6], "#6d5138");
    for (const t of [-0.6, 0, 0.6]) ribbon(e, [-28, -37, 6 * sine(t) - 28, -43], [2.2, 0.8], "#6d5138", 3);
    if (
      (outlinedRibbon(e, [14, -22, 22, -14, 20, -6], [4, 2.6], "#6d5138"),
      1 == t
        ? (paintCoralFan(e, -9, -42, 22, -0.6, r), paintCoralFan(e, 10, -42, 22, 0.6, r))
        : 2 != t && (leaf(e, -12, -44, 20, -2.5, a[2]), leaf(e, 12, -45, 21, -0.55, a[1])),
      leaf(e, 2, -50, 13, -1.7, a[3]),
      leaf(e, 0, -50, 10, -1.1, a[2]),
      foliageMass(e, 0, -28, 20, 23, a, r, { s: 0.95, n: 330 }),
      shape(e, [-15, -30, -11, -39, 0, -41, 11, -39, 15, -30, 11, -20, 0, -17, -11, -20], ["#d9cf96", "#ffd9c0", "#d8cce4", "#e6b184"][t], 1),
      oval(e, -6, -31, 4.6, 5.4, EDGE_INK),
      oval(e, 6.4, -31, 4.6, 5.4, EDGE_INK),
      oval(e, -6, -31, 3.8, 4.6, "#ffd25a"),
      oval(e, 6.4, -31, 3.8, 4.6, "#ffd25a"),
      oval(e, -7, -30.6, 1.8, 2.9, "#2a1712"),
      oval(e, 5.4, -30.6, 1.8, 2.9, "#2a1712"),
      oval(e, -7.6, -32.4, 0.9, 1, "#fff"),
      oval(e, 4.8, -32.4, 0.9, 1, "#fff"),
      ribbon(e, [-12, -38, -7, -37, -2, -34.6], 2, EDGE_INK, 5),
      ribbon(e, [12, -38, 7, -37, 2.4, -34.6], 2, EDGE_INK, 5),
      shape(e, [-8, -24, 0, -23, 8, -24.6, 4, -19.6, -3, -19.4], "#6d2a2c", 0.9),
      ribbon(e, [-5, -23.6, -4.4, -21], [2.6, 0.3], "#fff", 3),
      ribbon(e, [4.6, -23.8, 4, -21], [2.6, 0.3], "#fff", 3),
      2 == t && paintCrystalBoulder(e, 0, -41, 25, 19, ["#3f7f8a", "#5fc0b8", "#b4f0dc"], r),
      3 == t)
    )
      for (let t = -2; t < 3; t++) ribbon(e, [6 * t, -42, 7 * t, -52, 5 * t, t * t * 3 - 62], [8, 0.4], ["#f58a2c", "#ffc348"][1 & t], 6);
  });
};

const buildBloomSprite = (t) =>
  swayingSprite(1, 96, 92, 48, 80, [0.012, 0.03], seededRandom(5 + t), (a, e) => {
    const r = seededRandom(77),
      o = [
        ["#2f6048", "#558c48", "#93b650", "#d0d873"],
        ["#1f6a70", "#3f9c98", "#86cdb4", "#e0eec0"],
        ["#2f4a6a", "#4f7a90", "#7fb0b0", "#c8e6d8"],
        ["#6b3830", "#a5533a", "#d98044", "#f8b85c"],
      ][t],
      f = [
        ["#a03a5c", "#dd6a86", "#f6a8b2", "#ffe6e2"],
        ["#c0584a", "#f08a6e", "#ffc498", "#fff0d8"],
        ["#4a3a90", "#7f6acc", "#8fe0e0", "#e8fbff"],
        ["#a8401e", "#ea7a2c", "#ffb450", "#fff0b0"],
      ][t],
      c = (t) => {
        paintLimbs(a, [{ p: t, w: [4.6, 1.1] }], ["#4b3a35", "#75584a", "#ab8a66"], 1.2);
        for (let e = 1; e < 8; e++) {
          const r = splinePoint(t, e / 8);
          ribbon(a, [r[0], r[1], r[0] + (e % 2 ? 3.6 : -3.6), r[1] - 3], [2.2, 0.2], "#5a4038", 3);
        }
        for (let e = 0; e < 4; e++) {
          const f = splinePoint(t, 0.3 + 0.2 * e);
          leaf(a, f[0], f[1], r.r(6, 10), r() * TAU, varyColor(o[1 + (e % 3)], r, 8));
        }
      };
    (c([0, -26, -12, -14, -24, -8, -30, 2]),
      c([0, -26, 12, -14, 20, -4, 32, 1]),
      c([0, -24, -3, -12, 4, -4, -4, 3]),
      c([-6, -36, -22, -36, -32, -46, -26, -56]),
      c([7, -36, 18, -42, 25, -37, 31, -46]));
    for (let t = 0; t < 7; t++) leaf(a, 2.4 * (t - 3), -34, 19, 1.57 + 0.24 * (3 - t), o[(t % 3) + 1]);
    shape(a, [-7, -34, -5, -42, 0, -45, 5, -42, 7, -34, 0, -29], o[2], 1);
    for (let t = 0; t < 9; t++) leaf(e, 0, -52, 17, (t / 9) * TAU + 0.2, f[t % 2], 0.9);
    for (let t = 0; t < 7; t++) leaf(e, 0, -52, 13, (t / 7) * TAU, f[1 + (t % 2)], 0.8);
    (shape(e, blobPoints(0, -51.6, 9.4, 9, r, 0.05), ["#f3dcb4", "#ffe4cc", "#e4dcf4", "#f0c490"][t], 1),
      oval(e, -3.6, -51.6, 1.7, 2.7, EDGE_INK),
      oval(e, 3.4, -51.6, 1.7, 2.7, EDGE_INK),
      oval(e, -4, -52.6, 0.6, 0.7, "#fff"),
      oval(e, 3, -52.6, 0.6, 0.7, "#fff"),
      ribbon(e, [-6.4, -55.6, -2, -54], 1.3, EDGE_INK, 3),
      ribbon(e, [6.2, -55.6, 2, -54], 1.3, EDGE_INK, 3),
      strokeSpline(e, [-2.4, -47.6, 0, -46.8, 2.4, -47.8], "#7a3434", 1.1),
      oval(e, -6, -49, 1.6, 1, rgba("#ec6a6a", 0.6)),
      oval(e, 6, -49, 1.6, 1, rgba("#ec6a6a", 0.6)));
  });

const enemySpriteCache = [];

const enemySprites = (t) => (enemySpriteCache[t] ||= [buildImpSprite(t), buildBloomSprite(t), buildEarthshakerSprites(t)]);

const drawEnemy = (t, a, e, r, o = 0) =>
  2 == e
    ? ((t, a, e, r, o) => {
        const f = sine(1.1 * e),
          c = (e, r, o, f, c = 0, s = 0) => {
            (t.save(), t.translate(r + s, o + c), t.rotate(f), t.translate(-r, -o), t.drawImage(a[e], -150, -225, 290, 250), t.restore());
          },
          s = ["#ffb43c", "#4fd8d8", "#a58cff", "#ff7a30"][o];
        (c("back", 40, -40, 0.006 * f),
          c("armR", 84, -110, -0.02 * f - 0.05 * r),
          c("body", 0, 0, 0.03 * r, -1 * f),
          t.save(),
          t.translate(0, -f),
          glow(t, 3, -88, 34 + 4 * f, s, 0.75),
          oval(t, 3, -88, 6.4, 8.4, rgba("#ffd77a", 0.95)),
          oval(t, 2, -90, 3, 4.4, "#fffbe0"),
          a.run.forEach((a) => {
            (strokeSpline(t, a, rgba(s, 0.35 + 0.15 * f), 5), strokeSpline(t, a, "#ffe6a0", 1.7));
          }),
          t.restore(),
          c("armL", -26, -112, 0.022 * f + 0.06 * r, 0, -15),
          t.save(),
          t.translate(-30, -128 - 1.4 * f),
          t.rotate(0.025 * f - 0.1 * r),
          t.scale(1.26, 1.26),
          t.translate(48, 101),
          t.drawImage(a.head, -150, -225, 290, 250),
          [
            [-61, -100.2],
            [-36, -99.8],
          ].forEach((a) => {
            (glow(t, ...a, 12, s, 0.9), oval(t, ...a, 3.4, 3, "#ffcf5e"), oval(t, a[0], a[1], 1.5, 1.8, "#fffbe0"));
          }),
          t.restore());
      })(t, enemySprites(a)[2], r, o, a)
    : drawSwayingSprite(t, enemySprites(a)[e], 0, 0, 2 * r);

const D1_KIT = {
  TAU, HALF_TURN, INK, EDGE_INK, UMBER, COOL_SHADE, GOLD,
  WOOD_TONES, ROCK_TONES, CRYSTAL_TONES, CANOPY_TONES, LEAF_RAMPS, BIOMES,
  sine, cosine, lerp, clamp, seededRandom, mixColor, rgba, varyColor, verticalGradient,
  makeCanvas, traceSpline, shape, fillPoly, clipToShape, oval, strokeSpline, splinePoint,
  widthProfile, ribbon, outlinedRibbon, offsetPoints, blobPoints, blob, dab, glow, softSpot,
  sparkle, leaf, feather, clothShape, paintPanelShape, paintLock, paintLockGroup, paintFlameGroup,
  paintHairFlow, paintLimbs, paintRock, paintCrystal, paintCoralFan, paintCrystalBoulder,
  foliageMass, mossLine, paintFlower, ridgeOutline, paintCrescentCharm, paintEmberOrb, paintWaterOrb,
  paintPortraitSky, paintPortraitNeck, paintPortraitEye, paintFigureHead, paintArm, stepOffset,
};

return { makeCanvas, FIG, PAPER_GRAIN, drawEnemy, FACE, seededRandom, D1_KIT };
})();

const { makeCanvas, FIG, drawEnemy, FACE, seededRandom, D1_KIT } = watercolorModule;
export { D1_KIT };
const TAU = Math.PI * 2;
const OUTLINE = "#17101f";
const PORTRAIT_W = 126;
const PORTRAIT_H = 136;
const HERO_IDS = ["lyra", "bram", "nori", "pyra", "sora"];
const HERO_ELEMENT = { lyra: "aether", bram: "earth", nori: "water", pyra: "fire", sora: "wind" };
const HERO_HEIGHT = { lyra: 104, bram: 112, nori: 86, pyra: 92, sora: 92 };
const FIG_BOX = { w: 150, h: 140, ox: 74, oy: 122 };

export function registerD1HeroPack(pack) {
  if (!pack) return;
  if (pack.FACE) Object.assign(FACE, pack.FACE);
  if (pack.FIG) Object.assign(FIG, pack.FIG);
  if (pack.HERO_ELEMENT) Object.assign(HERO_ELEMENT, pack.HERO_ELEMENT);
  if (pack.HERO_HEIGHT) Object.assign(HERO_HEIGHT, pack.HERO_HEIGHT);
  for (const id of Object.keys(pack.FACE || {})) {
    if (!HERO_IDS.includes(id)) HERO_IDS.push(id);
  }
}

export function listD1HeroIds() {
  return HERO_IDS.slice();
}

// Signature gouache enemies (by lowercase name match)
const GOUACHE_MATCH = [
  [/moss imp|spore imp|cinder imp/, 0],
  [/bramble sprite|fern sprite|thorn sprite|leaf sprite/, 1],
  [/earthshaker|moss-crowned|hollow earthshaker/, 2],
];
const GOUACHE_BOX = [
  { w: 100, h: 100, ox: 50, oy: 86, height: 64, scale: 0.72 },
  { w: 110, h: 104, ox: 55, oy: 90, height: 70, scale: 0.7 },
  { w: 300, h: 260, ox: 152, oy: 230, height: 196, scale: 0.43 },
];

function layer(w, h, res) {
  const cv = document.createElement("canvas");
  cv.width = Math.max(1, Math.round(w * res));
  cv.height = Math.max(1, Math.round(h * res));
  const c = cv.getContext("2d");
  c.scale(res, res);
  cv.c = c;
  return cv;
}

const portraitCache = new Map();
function getPortraitLayers(id) {
  if (!FACE[id]) return null;
  if (portraitCache.has(id)) return portraitCache.get(id);
  const face = FACE[id];
  const random = seededRandom(99 * id.charCodeAt(0) + 7);
  const layers = {};
  const paint = (name, draw) => {
    layers[name] = layer(PORTRAIT_W, PORTRAIT_H, 2.5);
    draw(layers[name].c);
  };
  const tilted = (c, draw) => {
    c.save();
    c.translate(...face.piv);
    c.rotate(face.tilt);
    c.translate(-face.piv[0], -face.piv[1]);
    draw();
    c.restore();
  };
  paint("bg", (c) => face.bg(c, 0, random));
  paint("back", (c) => tilted(c, () => face.back(c, 0, random)));
  paint("body", (c) => face.body(c, 0, random));
  paint("head", (c) => tilted(c, () => face.head(c, 0, 0)));
  paint("shut", (c) => tilted(c, () => face.head(c, 0, 1)));
  paint("front", (c) => tilted(c, () => face.front(c, 0, random)));
  paint("top", (c) => tilted(c, () => face.top(c, 0, random)));
  portraitCache.set(id, layers);
  return layers;
}

const figures = new Map();
function finishFigure(f, rim) {
  const { box } = f;
  const paintTint = (color) => {
    const c = f.tint.c;
    c.globalCompositeOperation = "copy";
    c.drawImage(f.raw, 0, 0, box.w, box.h);
    c.globalCompositeOperation = "source-in";
    c.fillStyle = color;
    c.fillRect(0, 0, box.w, box.h);
    c.globalCompositeOperation = "source-over";
  };
  const out = f.out.c;
  out.clearRect(0, 0, box.w, box.h);
  paintTint(OUTLINE);
  const r = 1.25;
  for (let i = 0; i < 8; i++) out.drawImage(f.tint, Math.cos((i / 8) * TAU) * r, Math.sin((i / 8) * TAU) * r, box.w, box.h);
  out.drawImage(f.raw, 0, 0, box.w, box.h);
  paintTint(rim);
  const t = f.tint.c;
  t.globalCompositeOperation = "destination-out";
  t.drawImage(f.raw, -1.5 * f.rimSide, 1.4, box.w, box.h);
  t.globalCompositeOperation = "source-over";
  out.globalAlpha = 0.72;
  out.drawImage(f.tint, 0, 0, box.w, box.h);
  out.globalAlpha = 1;
}

function figure(key, box, res, stamp, rim, rimSide, draw) {
  let f = figures.get(key);
  if (!f || f.res !== res) {
    f = { res, box, rimSide, raw: layer(box.w, box.h, res), tint: layer(box.w, box.h, res), out: layer(box.w, box.h, res), stamp: "" };
    figures.set(key, f);
  }
  if (f.stamp !== stamp) {
    f.stamp = stamp;
    const c = f.raw.c;
    c.clearRect(0, 0, box.w, box.h);
    c.save();
    c.translate(box.ox, box.oy);
    draw(c);
    c.restore();
    finishFigure(f, rim);
  }
  return f.out;
}

const resFor = (px) => Math.min(3, Math.max(1, Math.ceil(px * 4) / 4));

export function hasD1Hero(id) {
  return Boolean(id && FIG[id] && FACE[id]);
}

export function d1HeroHeight(id) {
  return HERO_HEIGHT[id] || 94;
}

export function resolveD1FoeIndex(unit) {
  if (!unit) return -1;
  const n = (unit.name || "").toLowerCase().trim();
  for (const [re, idx] of GOUACHE_MATCH) {
    if (re.test(n)) return idx;
  }
  return -1;
}

export function hasD1Foe(unit) {
  return resolveD1FoeIndex(unit) >= 0;
}

export function d1FoeHeight(unit) {
  const g = resolveD1FoeIndex(unit);
  if (g < 0) return 56;
  return GOUACHE_BOX[g].height * GOUACHE_BOX[g].scale;
}

export function drawD1Portrait(ctx, id, x, y, w, h, time = 0, crop = [16, 12, 94]) {
  const layers = getPortraitLayers(id);
  if (!layers) return false;
  const seed = Math.max(0, HERO_IDS.indexOf(id));
  const breath = Math.sin(1.25 * time + 1.1 * seed);
  const bob = 0.55 * breath;
  const blinkPhase = (time * 0.24 + 0.31 * seed) % 1;
  const blink = blinkPhase > 0.965;
  const [cx, cy, cw] = crop;
  const ch = (cw * h) / Math.max(1, w);
  const k = w / cw;
  const put = (img, dy = 0) => {
    ctx.drawImage(img, (0 - cx) * k, (dy - cy) * k, PORTRAIT_W * k, PORTRAIT_H * k);
  };
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();
  ctx.translate(x, y);
  put(layers.bg, 0);
  put(layers.back, bob * 0.6);
  put(layers.body, bob * 0.35);
  put(blink ? layers.shut : layers.head, bob);
  put(layers.front, bob);
  put(layers.top, bob);
  ctx.restore();
  return true;
}

export function drawD1Hero(ctx, id, x, y, scale, time, { facing = 1, phase = null, attack = 0, slot = "map", px = 2 } = {}) {
  if (!FIG[id]) return false;
  const idx = Math.max(0, HERO_IDS.indexOf(id));
  const t = Math.floor((time + idx * 1.3) * 20) / 20;
  const ph = phase === null ? null : Math.round(phase * 5) / 5;
  const pose = Math.round(attack * 12) / 12;
  const elCol = (ELEMENTS[HERO_ELEMENT[id]] || ELEMENTS.aether).color;
  const art = figure(`${slot}:${id}`, FIG_BOX, resFor(scale * px), `${t}|${ph}|${pose}`, elCol, -1, (c) => {
    FIG[id](c, { t, T: 0, ph, a: pose });
  });
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale * facing, scale);
  ctx.drawImage(art, -FIG_BOX.ox, -FIG_BOX.oy, FIG_BOX.w, FIG_BOX.h);
  ctx.restore();
  return true;
}

export function drawD1Foe(ctx, unit, x, y, scale, time, { facing = -1, hurt = 0, px = 2, slot = "battle", biomeIdx = 0 } = {}) {
  const g = resolveD1FoeIndex(unit);
  if (g < 0) return false;
  const box = GOUACHE_BOX[g];
  const k = scale * box.scale;
  const t = Math.floor(time * 20) / 20;
  const hit = Math.round(hurt * 6) / 6;
  const bIdx = unit.element === "fire" ? 3 : unit.element === "water" ? 1 : unit.element === "aether" || unit.element === "prism" ? 2 : biomeIdx;
  const art = figure(`${slot}:g${g}:b${bIdx}`, box, resFor(k * px), `${t}|${hit}`, "#ffd9a0", 1, (c) => drawEnemy(c, bIdx, g, t, hit));
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(k * -facing, k);
  ctx.drawImage(art, -box.ox, -box.oy, box.w, box.h);
  ctx.restore();
  return true;
}

export function drawD1FoeBust(ctx, unit, size) {
  const g = resolveD1FoeIndex(unit);
  if (g < 0) return false;
  const bg = ctx.createRadialGradient(size * 0.42, size * 0.34, size * 0.05, size * 0.5, size * 0.5, size * 0.78);
  bg.addColorStop(0, "#3b4c39");
  bg.addColorStop(1, "#101815");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, size, size);
  const scale = g === 2 ? size / 115 : size / 44;
  const yOff = g === 2 ? size * 1.18 : size * 0.98;
  drawD1Foe(ctx, unit, size * 0.5, yOff, scale, 0.4, { facing: -1, px: 2, slot: "bust" });
  return true;
}
