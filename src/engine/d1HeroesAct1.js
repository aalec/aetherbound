// D1 Crisp Botanical — Act I Unlockable Heroes Pack (Tessa, Kael, Ignis, Zeph, Vex)
// Hand-painted watercolor/gouache portraits and animated figures matching d1Art.js.
import { D1_KIT } from "./d1Art.js";

const {
  TAU,
  HALF_TURN,
  INK,
  EDGE_INK,
  UMBER,
  GOLD,
  WOOD_TONES,
  CRYSTAL_TONES,
  sine,
  cosine,
  lerp,
  clamp,
  seededRandom,
  mixColor,
  rgba,
  varyColor,
  verticalGradient,
  shape,
  fillPoly,
  clipToShape,
  oval,
  strokeSpline,
  ribbon,
  outlinedRibbon,
  blob,
  glow,
  softSpot,
  sparkle,
  leaf,
  feather,
  clothShape,
  paintPanelShape,
  paintLock,
  paintLockGroup,
  paintFlameGroup,
  paintHairFlow,
  paintLimbs,
  paintRock,
  paintCrystal,
  foliageMass,
  ridgeOutline,
  paintEmberOrb,
  paintWaterOrb,
  paintPortraitSky,
  paintPortraitNeck,
  paintPortraitEye,
  paintFigureHead,
  paintArm,
  stepOffset,
} = D1_KIT;

// Canonical Act I hero hair & material ramps
const TESSA_HAIR = ["#7c2912", "#b84a1e", "#e37e3c", "#ffc27a"];
const KAEL_HAIR = ["#1b2e52", "#2f4f85", "#5a82ba", "#a4c6e8"];
const IGNIS_HAIR = ["#6e6880", "#a6a0b8", "#dedae8", "#ffffff"];
const ZEPH_HAIR = ["#486620", "#769c34", "#a9c756", "#dde898"];
const VEX_HAIR = ["#582a8e", "#9a5ce0", "#cfa6f7", "#f5e6ff"];
const VEX_CYAN = ["#186ea8", "#3cb6e8", "#7be3ff", "#e0fbff"];

const STEEL_TONES = ["#4d5a54", "#899890", "#bec9c2", "#ecf0e8"];
const SILVER_BLUE = ["#4c628a", "#9cb4d4", "#d6e4f5", "#f5faff"];
const PRISM_CYAN = ["#2c5cc4", "#5ec8f5", "#9beeff", "#ffffff"];
const PRISM_PINK = ["#7a289e", "#e062d6", "#ffa8f2", "#fff5fe"];
const PRISM_GOLD = ["#c45878", "#f2b84c", "#ffe68a", "#fffdf0"];

// Small faceted diamond gem helper matching D1 linework
const paintGem = (c, x, y, rx, ry, darkCol, midCol, lightCol) => {
  shape(c, [x, y - ry, x + rx, y, x, y + ry, x - rx, y], midCol, 0.85, rgba(darkCol, 0.85));
  fillPoly(c, [x, y - ry * 0.86, x + rx * 0.82, y, x, y + ry * 0.15, x - rx * 0.82, y], rgba(lightCol, 0.55));
  fillPoly(c, [x, y + ry * 0.86, x + rx * 0.82, y, x, y + ry * 0.15], rgba(darkCol, 0.45));
  oval(c, x - rx * 0.28, y - ry * 0.34, rx * 0.28, ry * 0.24, "#ffffff");
};

// Winged temple ornament helper for Tessa's circlet
const paintCircletWing = (c, x, y, dir, sc = 1) => {
  c.save();
  c.translate(x, y);
  c.scale(dir * sc, sc);
  shape(
    c,
    [0, 2, -5, -1, -12, -8, -16, -16, -9, -13, -6, -14, -4, -10, -1, -9, 1, -4],
    "#f5ebd2",
    0.85,
    rgba("#8c6b3a", 0.75),
  );
  ribbon(c, [-1, 0, -8, -7, -14, -14], 1.1, rgba("#b59258", 0.72), 6);
  ribbon(c, [-1, -2, -6, -8, -9, -12], 0.9, rgba("#b59258", 0.65), 5);
  ribbon(c, [-2, 0, -7, -6, -12, -13], 0.75, rgba("#fffdf4", 0.85), 5);
  c.restore();
};

// Segmented criss-cross woven braid helper for Tessa
const paintBraid = (c, pts, r0, r1, ramp) => {
  const edge = rgba(mixColor(ramp[0], EDGE_INK, 0.35), 0.62);
  const steps = pts.length / 2 - 1;
  let lastAng = 0;
  for (let i = 0; i < steps; i++) {
    const t = i / Math.max(1, steps - 1);
    const x = pts[2 * i];
    const y = pts[2 * i + 1];
    const nx = pts[2 * i + 2];
    const ny = pts[2 * i + 3];
    const ang = Math.atan2(ny - y, nx - x) - HALF_TURN / 2;
    lastAng = ang;
    const rad = lerp(r0, r1, t);
    const segH = Math.max(rad * 1.1, Math.hypot(nx - x, ny - y) * 0.62);
    c.save();
    c.translate((x + nx) * 0.5, (y + ny) * 0.5);
    c.rotate(ang);
    // Left-over-right interlocking plait lobe (catches upper-left light)
    shape(
      c,
      [-rad * 0.98, -segH * 0.55, -rad * 0.14, -segH * 0.88, rad * 0.2, -segH * 0.08, rad * 0.04, segH * 0.56, -rad * 0.76, segH * 0.36, -rad * 1.04, -segH * 0.08],
      ramp[2],
      0.62,
      edge,
    );
    ribbon(c, [-rad * 0.78, -segH * 0.36, -rad * 0.22, -segH * 0.24, rad * 0.04, segH * 0.26], Math.max(0.75, rad * 0.22), rgba(ramp[3], 0.7), 5);
    ribbon(c, [-rad * 0.74, segH * 0.14, -rad * 0.16, segH * 0.38, rad * 0.12, segH * 0.1], Math.max(0.75, rad * 0.22), rgba(ramp[0], 0.58), 5);

    // Right-over-left interlocking plait lobe (deeper shadow plane, offset down)
    shape(
      c,
      [rad * 0.98, -segH * 0.32, rad * 0.22, -segH * 0.62, -rad * 0.18, segH * 0.16, -rad * 0.02, segH * 0.82, rad * 0.76, segH * 0.6, rad * 1.04, segH * 0.16],
      ramp[1],
      0.62,
      edge,
    );
    ribbon(c, [rad * 0.74, -segH * 0.14, rad * 0.26, segH * 0.12, -rad * 0.02, segH * 0.46], Math.max(0.7, rad * 0.2), rgba(ramp[2], 0.58), 5);
    ribbon(c, [rad * 0.72, segH * 0.34, rad * 0.16, segH * 0.64, -rad * 0.12, segH * 0.32], Math.max(0.75, rad * 0.22), rgba(ramp[0], 0.68), 5);
    c.restore();
  }
  const ex = pts[pts.length - 2];
  const ey = pts[pts.length - 1];
  // Neat sculpted gold braid tie aligned with the tail
  c.save();
  c.translate(ex, ey);
  c.rotate(lastAng);
  shape(
    c,
    [-r1 * 1.04, -r1 * 0.48, 0, -r1 * 0.62, r1 * 1.04, -r1 * 0.48, r1 * 0.96, r1 * 0.42, 0, r1 * 0.58, -r1 * 0.96, r1 * 0.42],
    GOLD[1],
    0.75,
    EDGE_INK,
  );
  ribbon(c, [-r1 * 0.76, -r1 * 0.18, 0, -r1 * 0.26, r1 * 0.64, -r1 * 0.14], Math.max(0.7, r1 * 0.28), GOLD[2], 5);
  ribbon(c, [-r1 * 0.76, r1 * 0.22, 0, r1 * 0.34, r1 * 0.76, r1 * 0.22], Math.max(0.65, r1 * 0.22), rgba(GOLD[0], 0.8), 5);
  c.restore();
};

// --- 5 ACT I FACE PORTRAITS (126x136, centered around x=63) ------------------
const FACE = {
  tessa: {
    piv: [63, 100],
    tilt: 0.03,
    bg(c, a, rng) {
      paintPortraitSky(c, ["#527858", "#9eb66a", "#f4d894"], rng);
      glow(c, 34, 34, 42, "#fff3b8", 0.55);
      c.globalAlpha = 0.78;
      [
        [14, 1],
        [114, -1],
      ].forEach(([x, dir]) => {
        paintLimbs(
          c,
          [
            { p: [x - 5 * dir, 140, x - 2 * dir, 86, x - 7 * dir, 36, x - 2 * dir, 0], w: [14, 7] },
            { p: [x - 3 * dir, 56, x + 10 * dir, 40, x + 22 * dir, 32], w: [5, 1] },
          ],
          WOOD_TONES.oak,
        );
        foliageMass(c, x + 4 * dir, 16, 26, 14, ["#3b6a48", "#5c9250", "#95b84c", "#d6cf5c", "#f9e88c"], rng);
      });
      c.globalAlpha = 1;
      for (let i = 0; i < 10; i++) {
        sparkle(c, rng.r(10, 116), rng.r(10, 96), rng.r(0.8, 1.9), rgba("#fff8cf", rng.r(0.45, 0.85)));
      }
    },
    back(c, a, rng) {
      const r = TESSA_HAIR;
      paintPanelShape(
        c,
        [63, 21, 44, 26, 35, 42, 32, 64, 30, 88, 25, 136, 101, 136, 97, 88, 94, 64, 91, 42, 82, 26],
        r,
        [
          [[40, 34, 34, 74, 29, 132], 9, 0, 0.72],
          [[86, 34, 92, 74, 97, 132], 12, 0, 0.82],
          [[48, 48, 42, 88, 36, 134], 5.5, 2, 0.55],
          [[76, 52, 82, 92, 86, 134], 7, 0, 0.65],
          [[37, 44, 33, 82, 31, 126], 2.6, 3, 0.7],
        ],
      );
      // Natural layered outer wisps breaking up the back hair curtain silhouette
      paintLockGroup(
        c,
        [
          [37, 50, 29, 68, 31, 88, 26, 108, 7.2],
          [89, 50, 98, 68, 94, 90, 102, 114, 8.0],
          [91, 64, 101, 82, 98, 102, 105, 124, 6.2],
          [35, 66, 27, 84, 30, 102, 24, 118, 5.4],
        ],
        r,
        0.95,
      );
    },
    body(c, a, rng) {
      // Warm bronze neck & collar shadow
      shape(c, [55, 84, 54, 103, 46, 112, 63, 124, 80, 112, 72, 103, 71, 84], "#d6986a", 0);
      clipToShape(c, [55, 84, 54, 103, 46, 112, 63, 124, 80, 112, 72, 103, 71, 84], () =>
        softSpot(c, 65, 94, 21, 14, "#8a4834", 0.92),
      );
      strokeSpline(c, [55, 92, 54, 103, 47, 111], rgba(EDGE_INK, 0.38), 0.65);
      strokeSpline(c, [71, 92, 72, 103, 79, 111], rgba(EDGE_INK, 0.38), 0.65);

      // Deep emerald valkyrie mantle behind pauldrons
      const emerald = ["#144a32", "#26734e", "#5ab07c"];
      clothShape(
        c,
        [6, 142, 12, 122, 28, 111, 48, 104, 78, 104, 98, 111, 114, 122, 120, 142],
        emerald,
        [
          [[28, 114, 22, 142], 8, 2],
          [[98, 114, 104, 142], 9, 0],
        ],
      );

      // Brushed-steel breastplate with emerald V-plastron
      paintRock(c, [30, 142, 34, 116, 48, 106, 63, 116, 78, 106, 92, 116, 96, 142], STEEL_TONES, seededRandom(14), { k: 0, m: 6 });
      clothShape(
        c,
        [49, 106, 63, 124, 77, 106, 70, 105, 63, 115, 56, 105],
        emerald,
        [[[54, 109, 63, 120, 72, 109], 2.4, 2]],
      );
      // Gold cuirass collar trim & chest detail
      ribbon(c, [46, 108, 63, 126, 80, 108], 2.5, GOLD[0], 10);
      ribbon(c, [46, 108, 63, 126, 80, 108], 1.4, GOLD[2], 10);
      paintGem(c, 63, 126, 3.2, 4.2, "#145c38", "#3ec478", "#b8ffd4");

      // Sculpted brushed-steel valkyrie pauldrons
      [
        [10, 142, 12, 122, 24, 109, 41, 106, 48, 115, 45, 134, 38, 142],
        [116, 142, 114, 122, 102, 109, 85, 106, 78, 115, 81, 134, 88, 142],
      ].forEach((pts, idx) => {
        paintRock(c, pts, STEEL_TONES, seededRandom(22 + idx), { k: 0, m: 4 });
        const trim = idx ? [108, 119, 95, 111, 82, 116] : [18, 119, 31, 111, 44, 116];
        ribbon(c, trim, 2.2, GOLD[0], 8);
        ribbon(c, trim, 1.1, GOLD[2], 8);
      });
    },
    head(c, a, shut) {
      const sh = "#924d36";
      // Stronger, sculpted valkyrie jaw & cheekbones distinct from Lyra
      paintPortraitNeck(c, {
        cx: 63,
        o: [63, 29.5, 47.5, 33.5, 41.4, 47.5, 41.2, 63, 44.0, 78.6, 50.4, 89.8, 58.6, 95.8, 67.4, 95.8, 75.6, 89.8, 82.0, 78.6, 84.8, 63, 84.6, 47.5, 78.5, 33.5],
        skin: "#dd9f72",
        sh,
        li: "#ffd0a2",
        bl: "#df6852",
        by: 75,
        ba: 0.4,
        br: 9.5,
      });
      // Sculpted cheek & jaw planes for heroic definition
      softSpot(c, 48.0, 78.5, 6.4, 3.6, sh, 0.34, 0.65);
      softSpot(c, 78.5, 78.5, 7.2, 4.4, sh, 0.48, -0.7);
      softSpot(c, 50.0, 71.2, 7.0, 3.8, "#ffe0b6", 0.65, 0.2);

      const eyeOpts = { col: "#3cb85e", w: 6.3, h: 4.8, ir: 3.4, tilt: 0.16, lid: 2.2, lo: 0.68, gy: 0.14, lash: 1.8, shut };
      paintPortraitEye(c, 52.0, 64.4, -1, { ...eyeOpts, gx: 0.28 });
      paintPortraitEye(c, 74.2, 64.4, 1, { ...eyeOpts, gx: 0.28 });

      // Sharpened fierce valkyrie brows with crisp tapered arch
      ribbon(c, [42.6, 55.8, 49.8, 52.4, 59.2, 58.6], (t) => 2.8 * (1 - 0.15 * t) * Math.min(1, 3.2 * t + 0.28), "#68200e", 9);
      ribbon(c, [44.2, 54.6, 50.0, 52.2, 57.6, 57.2], 0.9, rgba("#c85624", 0.72), 7);
      ribbon(c, [83.6, 55.8, 76.4, 52.4, 67.0, 58.6], (t) => 2.8 * (1 - 0.15 * t) * Math.min(1, 3.2 * t + 0.28), "#68200e", 9);
      ribbon(c, [82.0, 54.6, 76.2, 52.2, 68.6, 57.2], 0.9, rgba("#c85624", 0.72), 7);
      // Subtle determined brow bridge crease
      ribbon(c, [60.2, 55.4, 60.8, 58.4], 0.85, rgba(sh, 0.36), 4);
      ribbon(c, [65.8, 55.4, 65.2, 58.4], 0.85, rgba(sh, 0.36), 4);

      // Nose & warm sunlit bridge
      softSpot(c, 66.2, 71.8, 2.7, 7.4, sh, 0.48);
      softSpot(c, 63.2, 78.4, 5.0, 2.0, sh, 0.74);
      softSpot(c, 62.2, 72.6, 1.8, 6.2, "#ffe0b8", 0.78);
      ribbon(c, [60.8, 77.6, 63.1, 78.5, 65.4, 77.5], 0.6, rgba("#7a3c28", 0.46), 6);

      // Freckles across nose & cheeks (local RNG so open/shut layers match!)
      const fr = seededRandom(41);
      for (let i = 0; i < 16; i++) {
        const fx = 63 + (i % 2 ? 1 : -1) * fr.r(2.5, 16.5);
        const fy = 74.5 + fr.r(-3.0, 3.0) - 0.05 * Math.abs(fx - 63);
        oval(c, fx, fy, fr.r(0.5, 0.85), fr.r(0.45, 0.8), rgba("#8c4428", 0.56));
      }

      // Firm resolute warrior lips
      shape(c, [56.8, 85.2, 60.8, 84.2, 63.4, 84.7, 66.4, 84.1, 70.8, 84.3, 67.2, 86.1, 63.2, 86.4, 59.6, 86.0], rgba("#a44b3c", 0.82), 0);
      shape(c, [58.4, 86.0, 63.2, 86.3, 68.4, 85.6, 65.2, 88.8, 61.2, 88.8], rgba("#cc6852", 0.78), 0);
      ribbon(c, [56.4, 85.2, 60.4, 85.9, 64.2, 85.9, 68.4, 85.2, 71.4, 83.8], 0.95, rgba("#6a281e", 0.74), 10);
      softSpot(c, 63.4, 87.6, 3.2, 1.0, "#ffccb0", 0.65);
      softSpot(c, 63.4, 91.4, 4.6, 1.5, sh, 0.5);
    },
    front(c, a, rng) {
      const r = TESSA_HAIR;
      // Draped copper Valkyrie braid resting cleanly over her left shoulder inside the frame
      const braidPts = [40.5, 73, 37.5, 82, 38.2, 91, 40.8, 100, 44.2, 109, 47.6, 117.5];
      ribbon(c, [41.5, 75, 38.8, 84, 39.8, 93, 42.4, 102, 46.0, 111, 49.4, 119.5], [11.5, 7.2], rgba("#4a180c", 0.34), 12);
      paintBraid(c, braidPts, 5.6, 3.6, r);
      // Tapered wispy copper tassel neatly below the gold tie (well inside frame)
      paintLockGroup(
        c,
        [
          [47.8, 118.2, 49.6, 123.5, 52.8, 128.5, 4.4],
          [46.8, 118.4, 46.4, 124.2, 47.6, 129.0, 3.1],
        ],
        r,
        1.1,
      );

      // Split layered auburn crown panels (breaks flat curtain into sunlit + shadowed planes)
      paintPanelShape(
        c,
        [61, 21, 46, 25, 37, 38, 35, 58, 39, 66, 43, 54, 49, 43, 57, 37, 62, 33],
        r,
        [
          [[58, 24, 45, 35, 38, 58], 4.5, 2, 0.8],
          [[60, 26, 49, 36, 42, 49], 2.0, 3, 0.78],
          [[56, 30, 46, 40, 40, 56], 2.4, 0, 0.62],
        ],
      );
      paintPanelShape(
        c,
        [61, 21, 78, 25, 89, 38, 91, 58, 87, 66, 82, 52, 74, 42, 65, 34, 62, 33],
        r,
        [
          [[66, 24, 80, 36, 88, 58], 5.5, 0, 0.78],
          [[65, 26, 76, 36, 84, 50], 2.4, 3, 0.58],
          [[69, 31, 79, 42, 85, 58], 2.6, 0, 0.62],
        ],
      );

      // Layer 1: Varied-width outer framing auburn strands with inner shadow creases
      paintLockGroup(
        c,
        [
          [41, 45, 35, 62, 39, 75, 37, 86, 7.6],
          [37, 52, 32, 66, 34, 80, 35, 89, 4.8],
          [85, 45, 92, 63, 87, 81, 93, 102, 8.4],
          [89, 54, 96, 72, 92, 92, 97, 114, 5.8],
        ],
        r,
        0.95,
      );
      // Inner shadow creases & sunlit light breaks separating the framing strands
      ribbon(c, [41.5, 50, 38.5, 64, 41.5, 76], 1.5, rgba(r[0], 0.52), 8);
      ribbon(c, [85.0, 50, 88.5, 66, 85.0, 84], 1.7, rgba(r[0], 0.52), 8);
      ribbon(c, [39.0, 48, 36.2, 61, 38.6, 73], 1.1, rgba(r[3], 0.62), 8);

      // Layer 2: Fine cheek-skimming strands & layered asymmetric crown bangs
      paintLockGroup(
        c,
        [
          [44, 48, 42, 61, 46, 73, 43, 83, 4.0],
          [82, 48, 84, 63, 80, 76, 83, 90, 4.2],
          [60, 24, 50, 35, 44, 46, 39, 58, 7.2],
          [64, 24, 74, 35, 81, 46, 86, 58, 7.4],
          [59, 25, 55, 36, 51, 44, 48, 51, 4.6],
          [66, 25, 71, 36, 75, 45, 79, 52, 4.6],
        ],
        r,
        1.02,
      );
    },
    top(c, a) {
      // Subtle hairline occlusion beneath gold circlet
      ribbon(c, [42, 47.6, 51, 42.6, 63, 43.8, 75, 42.6, 84, 47.6], 3.2, rgba("#581e0e", 0.34), 12);
      // Winged gold valkyrie circlet with emerald gem
      paintCircletWing(c, 42.5, 43.5, 1, 0.95);
      paintCircletWing(c, 83.5, 43.5, -1, 0.95);
      ribbon(c, [41, 46.5, 51, 41.2, 63, 42.4, 75, 41.2, 85, 46.5], 3.4, EDGE_INK, 14);
      ribbon(c, [41, 46.5, 51, 41.2, 63, 42.4, 75, 41.2, 85, 46.5], 2.3, GOLD[1], 14);
      ribbon(c, [43, 45.6, 52, 40.6, 63, 41.8, 74, 40.6], 0.9, GOLD[2], 12);
      paintGem(c, 63, 41.2, 3.6, 4.8, "#165c3a", "#42cc7e", "#c4ffe0");
      sparkle(c, 61.8, 39.2, 2.0, "#ffffff");
    },
  },

  kael: {
    piv: [63, 100],
    tilt: -0.065,
    bg(c, a, rng) {
      // Contrasting pale sea-mist / warm dawn-teal horizon so marine-indigo silhouette pops cleanly
      paintPortraitSky(c, ["#7ba8b0", "#c4dfd8", "#f2e8cf"], rng);
      glow(c, 92, 30, 38, "#fff7df", 0.56);
      for (let i = 0; i < 4; i++) {
        blob(c, rng.r(10, 116), rng.r(18, 44), rng.r(14, 26), rng.r(5, 10), rng, rgba("#fffbf0", 0.62), 0.22);
      }
      shape(c, ridgeOutline(0, 126, 136, 92, 7, rng, 6), rgba("#74a2a6", 0.42), 0);
      shape(c, ridgeOutline(0, 126, 136, 108, 6, rng, 6), rgba("#548490", 0.48), 0);
      for (let i = 0; i < 11; i++) {
        const sx = rng.r(-6, 114);
        const sy = rng.r(74, 128);
        ribbon(c, [sx, sy, sx + 12, sy - 3, sx + 26, sy + 1], 1.6, rgba(rng.pick(["#fffdf4", "#dcf2ec"]), 0.56), 7);
      }
      for (let i = 0; i < 12; i++) {
        oval(c, rng.r(6, 120), rng.r(10, 114), rng.r(0.8, 1.7), rng.r(0.8, 1.7), rgba("#fffcf2", rng.r(0.45, 0.8)));
      }
    },
    back(c, a, rng) {
      const r = KAEL_HAIR;
      paintPanelShape(
        c,
        [62, 19, 45, 24, 36, 38, 33, 56, 36, 76, 45, 89, 82, 89, 91, 76, 94, 56, 90, 38, 80, 24],
        r,
        [
          [[40, 32, 36, 60, 41, 84], 5.5, 2, 0.65],
          [[86, 32, 91, 60, 86, 84], 9.5, 0, 0.82],
          [[44, 28, 39, 52, 42, 74], 2.4, 3, 0.55],
        ],
      );
      // Finely tapered coastal-windswept nape & side locks (replaces chunky tentacle blobs)
      paintLockGroup(
        c,
        [
          [39, 50, 31, 59, 29, 70, 25, 78, 6.2],
          [41, 64, 35, 73, 33, 83, 5.0],
          [85, 46, 95, 54, 99, 64, 105, 71, 6.6],
          [87, 60, 96, 69, 98, 80, 104, 88, 6.0],
          [83, 70, 91, 80, 91, 91, 4.8],
        ],
        r,
        1.0,
      );
    },
    body(c, a, rng) {
      // Sun-kissed neck
      shape(c, [55, 84, 54, 103, 46, 112, 63, 124, 80, 112, 72, 103, 71, 84], "#e0ad86", 0);
      clipToShape(c, [55, 84, 54, 103, 46, 112, 63, 124, 80, 112, 72, 103, 71, 84], () =>
        softSpot(c, 65, 93, 21, 14, "#8e5246", 0.92),
      );
      strokeSpline(c, [55, 92, 54, 103, 47, 111], rgba(EDGE_INK, 0.36), 0.65);
      strokeSpline(c, [71, 92, 72, 103, 79, 111], rgba(EDGE_INK, 0.36), 0.65);

      // Deep sea-blue breaking-surf half-cape on viewer's left
      const seaBlue = ["#143b84", "#2868c8", "#6ec2f5"];
      clothShape(
        c,
        [4, 142, 8, 120, 22, 109, 46, 104, 56, 116, 48, 142],
        seaBlue,
        [
          [[22, 114, 16, 142], 8, 2],
          [[40, 110, 38, 142], 6, 0],
        ],
      );

      // Silver-blue lancer breastplate
      paintRock(c, [28, 142, 34, 114, 48, 105, 63, 114, 78, 105, 94, 114, 100, 142], SILVER_BLUE, seededRandom(17), { k: 0, m: 6 });

      // Diagonal cobalt lancer sash across chest + gold edge trim
      clothShape(
        c,
        [41, 108, 54, 105, 88, 142, 68, 142],
        seaBlue,
        [[[48, 110, 74, 140], 4, 2]],
      );
      ribbon(c, [54, 106, 87, 141], 1.8, GOLD[1], 8);
      ribbon(c, [46, 107, 63, 118, 80, 107], 2.0, "#eef8ff", 10);

      // Right shoulder silver plate
      paintRock(c, [118, 142, 114, 122, 102, 110, 84, 106, 80, 118, 88, 142], SILVER_BLUE, seededRandom(29), { k: 0, m: 4 });

      // Signature finned sea-blue pauldron flaring on left shoulder
      clothShape(
        c,
        [36, 110, 22, 98, 8, 96, 14, 108, 6, 116, 18, 122, 14, 132, 34, 126],
        ["#1a54a8", "#48a6e6", "#b8ecff"],
        [
          [[32, 112, 12, 100], 2.4, 2],
          [[32, 116, 10, 116], 2.2, 2],
          [[32, 120, 18, 128], 2.0, 2],
        ],
      );
      paintRock(c, [18, 136, 18, 118, 28, 107, 45, 106, 48, 120, 42, 136], SILVER_BLUE, seededRandom(31), { k: 0, m: 4 });
      ribbon(c, [22, 116, 34, 109, 45, 112], 1.6, GOLD[1], 6);
    },
    head(c, a, shut) {
      const sh = "#965848";
      // Subtle ear peek on near (left) side for 3/4 head turn
      shape(c, [42.8, 60, 39.2, 58.5, 38.2, 65, 39.8, 72.5, 43.6, 75], "#e0ad86", 0.55, rgba(sh, 0.45));
      ribbon(c, [41.5, 62.5, 39.8, 66, 41.6, 70], 0.85, rgba(sh, 0.72), 4);

      // Stronger masculine jaw & subtle 3/4 turn
      paintPortraitNeck(c, {
        cx: 62.5,
        o: [62.5, 29, 47.5, 33, 41.2, 47.5, 41.0, 63, 43.2, 79.5, 49.6, 90.8, 58.4, 96.6, 68.4, 96.6, 76.6, 90.2, 82.4, 78.8, 84.8, 63, 84.4, 47.5, 77.6, 33],
        skin: "#e8b892",
        sh,
        li: "#ffe2be",
        bl: "#db7060",
        by: 75,
        ba: 0.28,
        br: 9.5,
      });
      // Masculine cheek & jaw plane shading
      softSpot(c, 48.0, 79.5, 6.2, 3.8, sh, 0.32, 0.55);
      softSpot(c, 78.6, 79.0, 7.6, 4.8, sh, 0.52, -0.65);
      softSpot(c, 50.2, 70.6, 6.8, 3.6, "#ffebd0", 0.62, 0.18);

      // Focused, determined cerulean eyes (shifted slightly right for 3/4 turn)
      const eyeOpts = { col: "#2b94db", w: 6.3, h: 4.5, ir: 3.2, tilt: 0.14, lid: 2.2, lo: 0.68, gy: 0.08, lash: 0.9, shut };
      paintPortraitEye(c, 52.8, 64.2, -1, { ...eyeOpts, gx: 0.28 });
      paintPortraitEye(c, 74.8, 64.2, 1, { ...eyeOpts, gx: 0.28 });

      // Strong, lowered determined marine-indigo brows
      ribbon(c, [43.4, 55.6, 50.8, 53.0, 59.6, 57.8], (t) => 2.75 * (1 - 0.12 * t) * Math.min(1, 3 * t + 0.35), "#1b2e52", 8);
      ribbon(c, [83.6, 55.8, 76.4, 53.2, 68.2, 57.6], (t) => 2.75 * (1 - 0.12 * t) * Math.min(1, 3 * t + 0.35), "#1b2e52", 8);
      ribbon(c, [61.2, 54.8, 61.6, 58.2], 0.9, rgba(sh, 0.34), 4);

      // Sculpted straight nose bridge
      softSpot(c, 67.2, 71.4, 2.7, 7.8, sh, 0.52);
      softSpot(c, 64.0, 78.4, 5.0, 2.0, sh, 0.76);
      softSpot(c, 62.6, 72.0, 1.9, 6.6, "#ffebd0", 0.82);
      ribbon(c, [61.6, 77.6, 63.9, 78.5, 66.2, 77.5], 0.62, rgba("#7c4438", 0.48), 6);

      // Firm, resolute jaw & mouth
      ribbon(c, [57.2, 85.4, 61.6, 86.0, 66.0, 85.7, 71.2, 84.4], 1.15, rgba("#753a32", 0.8), 10);
      shape(c, [59.4, 86.2, 63.8, 86.6, 68.6, 85.6, 65.2, 88.4, 61.8, 88.2], rgba("#c47262", 0.54), 0);
      softSpot(c, 63.8, 91.2, 5.0, 1.6, sh, 0.54);
    },
    front(c, a, rng) {
      const r = KAEL_HAIR;
      // Sculpted 3-value crown base with off-center part matching 3/4 turn
      paintPanelShape(
        c,
        [58, 18, 44, 23, 36, 36, 34, 54, 38, 61, 43, 50, 50, 41, 59, 37, 68, 43, 78, 46, 85, 56, 89, 61, 92, 47, 89, 31, 78, 20],
        r,
        [
          [[55, 20, 42, 32, 37, 52], 4.6, 2, 0.82],
          [[58, 21, 47, 30, 42, 42], 2.1, 3, 0.78],
          [[61, 22, 67, 34, 75, 45], 3.4, 0, 0.7],
          [[68, 21, 82, 32, 88, 54], 5.6, 0, 0.8],
          [[65, 22, 75, 31, 83, 44], 2.2, 3, 0.62],
        ],
      );
      // Layer 1: Tapered temple & sideburn framing locks
      paintLockGroup(
        c,
        [
          [41, 44, 37, 57, 39, 70, 38, 82, 6.4],
          [44, 50, 42, 62, 44, 72, 4.4],
          [85, 44, 90, 58, 87, 72, 90, 84, 6.8],
        ],
        r,
        0.95,
      );
      // Layer 2: Swept overlapping brow-framing locks in 3 distinct values
      paintLockGroup(
        c,
        [
          [56, 22, 46, 31, 40, 43, 37, 57, 7.6],
          [58, 22, 52, 33, 47, 44, 44, 54, 6.0],
          [59, 22, 58, 34, 56, 44, 53, 52, 4.8],
          [61, 21, 66, 33, 72, 43, 76, 54, 7.4],
          [64, 21, 76, 30, 84, 43, 88, 59, 7.8],
        ],
        r,
        1.0,
      );
      // Shadow creases & crisp sunlit crown highlights separating the overlapping locks
      ribbon(c, [58, 24, 54, 36, 49, 46], 1.5, rgba(r[0], 0.5), 7);
      ribbon(c, [61, 24, 67, 36, 73, 46], 1.6, rgba(r[0], 0.5), 7);
      ribbon(c, [54, 23, 45, 32, 41, 44], 1.2, rgba(r[3], 0.62), 7);
      ribbon(c, [64, 22, 74, 30, 82, 41], 1.1, rgba(r[3], 0.52), 7);

      // Layer 3: Finely tapered windswept crest wisps (graceful flow, zero rubbery tentacles)
      paintLockGroup(
        c,
        [
          [57, 21, 49, 17, 41, 16, 35, 20, 5.6],
          [61, 20, 67, 15, 76, 15, 84, 19, 6.0],
          [60, 19, 63, 13, 69, 12, 4.6],
          [68, 23, 80, 25, 89, 32, 95, 39, 5.4],
        ],
        r,
        1.1,
      );
    },
    top(c, a) {
      // Subtle occlusion under silver circlet
      ribbon(c, [42.5, 47.2, 51, 42.2, 63, 43.4, 75, 42.2, 83.5, 47.2], 3.0, rgba("#14223d", 0.36), 12);
      // Silver wave circlet & faceted sapphire gem
      ribbon(c, [41.5, 46, 51, 40.8, 63, 42.2, 75, 40.8, 84.5, 46], 3.2, "#354b76", 14);
      ribbon(c, [41.5, 46, 51, 40.8, 63, 42.2, 75, 40.8, 84.5, 46], 2.1, "#d8e9fa", 14);
      ribbon(c, [44, 44.8, 52, 40.2, 63, 41.5, 74, 40.2], 0.9, "#ffffff", 12);
      // Small wave crest curls flanking gem
      strokeSpline(c, [55, 41.2, 58, 37.5, 60.5, 39.2], "#e8f6ff", 1.3);
      strokeSpline(c, [71, 41.2, 68, 37.5, 65.5, 39.2], "#e8f6ff", 1.3);
      paintGem(c, 63, 40.8, 3.6, 4.8, "#164e9e", "#38b6ff", "#d4f6ff");
      sparkle(c, 61.8, 38.8, 2.0, "#ffffff");
    },
  },

  ignis: {
    piv: [63, 102],
    tilt: -0.02,
    bg(c, a, rng) {
      paintPortraitSky(c, ["#3d1c2e", "#9e3424", "#f49842"], rng);
      glow(c, 63, 56, 52, "#ffae48", 0.52);
      // Subtle volcanic solar-ring halo behind his lion mane
      c.save();
      c.strokeStyle = rgba("#ffd278", 0.36);
      c.lineWidth = 2.0;
      c.beginPath();
      c.arc(63, 56, 42, 0, TAU);
      c.stroke();
      c.restore();
      for (let i = 0; i < 12; i++) {
        const ex = rng.r(4, 122);
        const ey = rng.r(78, 134);
        ribbon(
          c,
          [ex, ey + 14, ex + rng.r(-6, 6), ey - 6, ex + rng.r(-8, 8), ey - rng.r(20, 38)],
          [rng.r(4, 8), 0.3],
          rgba(rng.pick(["#ff7e28", "#ffc450", "#ffe8a0"]), 0.36),
          7,
        );
      }
      for (let i = 0; i < 12; i++) {
        sparkle(c, rng.r(8, 118), rng.r(8, 92), rng.r(0.8, 1.8), rgba("#fff2b8", rng.r(0.5, 0.9)));
      }
    },
    back(c, a, rng) {
      const r = IGNIS_HAIR;
      // Sweeping snow-white lion mane mass
      paintPanelShape(
        c,
        [63, 14, 40, 18, 26, 34, 20, 58, 22, 86, 34, 106, 92, 106, 104, 86, 106, 58, 100, 34, 86, 18],
        r,
        [
          [[36, 26, 26, 58, 30, 96], 8, 2, 0.7],
          [[90, 26, 100, 58, 96, 96], 12, 0, 0.85],
          [[46, 20, 34, 46, 34, 82], 3.5, 3, 0.75],
        ],
      );
      paintLockGroup(
        c,
        [
          [38, 34, 24, 34, 16, 42, 10, 50, 13],
          [34, 52, 20, 56, 13, 66, 9, 76, 13],
          [36, 70, 22, 78, 17, 92, 14, 104, 11],
          [88, 34, 102, 34, 110, 42, 116, 50, 13],
          [92, 52, 106, 56, 113, 66, 117, 76, 13],
          [90, 70, 104, 78, 109, 92, 112, 104, 11],
          [50, 22, 38, 15, 28, 18, 11],
          [76, 22, 88, 15, 98, 18, 11],
        ],
        r,
      );
    },
    body(c, a, rng) {
      const obs = ["#1a1422", "#342b3e", "#5b4f68"];
      // Broad obsidian archmage coat shoulders
      clothShape(
        c,
        [4, 142, 8, 118, 24, 106, 46, 100, 80, 100, 102, 106, 118, 118, 122, 142],
        obs,
        [
          [[28, 112, 22, 142], 9, 2],
          [[96, 112, 104, 142], 10, 0],
        ],
      );
      // Crimson archmage inner vest
      clothShape(
        c,
        [48, 106, 63, 122, 78, 106, 82, 142, 44, 142],
        ["#5c1218", "#9e2420", "#de5238"],
        [[[63, 118, 63, 142], 5, 0]],
      );
      // High upturned obsidian archmage collar framing jaw
      clothShape(
        c,
        [30, 122, 24, 98, 32, 84, 44, 94, 52, 112, 46, 126],
        obs,
        [[[32, 92, 40, 118], 4, 2]],
      );
      clothShape(
        c,
        [96, 122, 102, 98, 94, 84, 82, 94, 74, 112, 80, 126],
        obs,
        [[[94, 92, 86, 118], 4, 0]],
      );
      // Glowing ember seams along high collar & lapels
      [
        [27, 94, 34, 108, 45, 124, 46, 142],
        [99, 94, 92, 108, 81, 124, 80, 142],
      ].forEach((pts) => {
        ribbon(c, pts, 3.2, rgba("#e63a18", 0.85), 10);
        ribbon(c, pts, 1.3, "#ffd468", 10);
      });
      ribbon(c, [48, 114, 63, 128, 78, 114], 2.0, GOLD[1], 8);
    },
    head(c, a, shut) {
      const sh = "#7d4230";
      paintPortraitNeck(c, {
        cx: 63,
        o: [63, 28, 47, 32, 39.5, 46, 39.2, 62, 41.8, 78, 49, 91, 58, 98, 68, 98, 77, 91, 84.2, 78, 86.8, 62, 86.5, 46, 79, 32],
        skin: "#cf946c",
        sh,
        li: "#f0be92",
        bl: "#c45a40",
        by: 74,
        ba: 0.28,
        br: 9,
      });

      // Seasoned brow lines
      ribbon(c, [50, 44, 63, 45.2, 76, 44], 1.1, rgba(sh, 0.28), 7);
      ribbon(c, [59.8, 52, 60.8, 57.5], 1.2, rgba(sh, 0.34), 4);
      ribbon(c, [66.2, 52, 65.2, 57.5], 1.2, rgba(sh, 0.34), 4);

      // Fierce amber-orange eyes
      const eyeOpts = { col: "#ff8618", w: 6.1, h: 4.5, ir: 3.1, tilt: 0.16, lid: 2.1, lo: 0.68, gy: 0.05, lash: 0.7, fold: 0, shut };
      paintPortraitEye(c, 51.4, 63.4, -1, { ...eyeOpts, gx: 0.2 });
      paintPortraitEye(c, 74.8, 63.4, 1, { ...eyeOpts, gx: 0.2 });
      if (!shut) {
        glow(c, 51.4, 63.4, 7, "#ff962a", 0.22);
        glow(c, 74.8, 63.4, 7, "#ff962a", 0.22);
      }

      // Bold snow-white lion brows
      ribbon(c, [42.0, 54.4, 49.8, 52.0, 59.0, 57.6], (t) => 3.3 * Math.min(1, 3 * t + 0.4), "#dedae8", 8);
      ribbon(c, [42.6, 53.6, 50.0, 51.4, 58.0, 56.4], 1.2, "#ffffff", 7);
      ribbon(c, [84.2, 54.4, 76.4, 52.0, 67.2, 57.6], (t) => 3.3 * Math.min(1, 3 * t + 0.4), "#dedae8", 8);
      ribbon(c, [83.6, 53.6, 76.2, 51.4, 68.2, 56.4], 1.2, "#ffffff", 7);

      // Strong weathered nose
      softSpot(c, 67.4, 70, 3.2, 8.6, sh, 0.56);
      softSpot(c, 63.2, 77.8, 6.2, 2.4, sh, 0.8);
      softSpot(c, 61.8, 70.6, 2.2, 7.2, "#ffd9ae", 0.72);
      ribbon(c, [60.2, 77.0, 63.1, 78.0, 66.2, 76.8], 0.7, rgba("#6e3626", 0.5), 6);

      // Canonical cheek scar across viewer's left cheek/eye line
      ribbon(c, [46.5, 53.5, 50.8, 69.5, 54.5, 78.8], 1.5, rgba("#8a3e30", 0.72), 7);
      ribbon(c, [47.4, 53.8, 51.6, 69.4, 55.2, 78.4], 0.65, rgba("#f5c8a2", 0.55), 7);
    },
    front(c, a, rng) {
      const r = IGNIS_HAIR;
      const edge = rgba(mixColor(r[0], EDGE_INK, 0.3), 0.48);

      // Sculpted trimmed snow-white beard & jaw framing
      const beard = [40, 72, 41, 86, 48, 98, 56, 106, 63, 112, 70, 106, 78, 98, 85, 86, 86, 72, 80, 82, 72, 84, 63, 82, 54, 84, 46, 82];
      shape(c, beard, r[2], 0);
      clipToShape(c, beard, () => {
        softSpot(c, 74, 96, 20, 22, r[0], 0.65);
        softSpot(c, 52, 92, 16, 18, r[3], 0.75);
        for (let i = 0; i < 42; i++) {
          const bx = rng.r(42, 84);
          const by = rng.r(78, 102);
          ribbon(c, [bx, by, bx + (63 - bx) * 0.16, by + 9], [2.2, 0.3], rgba(rng.pick(r), 0.78), 4);
        }
      });
      shape(c, beard, 0, 0.65, edge);

      // Stern resolute mouth & white mustache
      ribbon(c, [57.2, 86.2, 63.2, 85.4, 69.2, 86.2], 1.15, rgba("#6a2c26", 0.78), 6);
      paintLockGroup(
        c,
        [
          [63, 81.8, 56, 82.4, 50, 86.2, 47, 92, 6.2],
          [63, 81.8, 70, 82.4, 76, 86.2, 79, 92, 6.2],
        ],
        r,
      );

      // Swept snow-white lion-crest crown hair
      paintPanelShape(
        c,
        [63, 15, 45, 19, 36, 32, 34, 48, 39, 54, 44, 42, 52, 34, 63, 32, 74, 34, 82, 42, 87, 54, 92, 48, 90, 32, 81, 19],
        r,
        [
          [[58, 18, 43, 28, 38, 48], 5, 3, 0.85],
          [[68, 18, 83, 28, 88, 48], 6, 0, 0.7],
          [[62, 18, 54, 26, 48, 34], 2.5, 3, 0.85],
        ],
      );
      paintLockGroup(
        c,
        [
          [58, 22, 48, 16, 40, 12, 32, 15, 11],
          [68, 22, 78, 16, 86, 12, 94, 15, 11],
          [63, 20, 62, 11, 66, 7, 10],
          [42, 40, 36, 54, 38, 68, 7.5],
          [84, 40, 90, 54, 88, 68, 7.5],
        ],
        r,
      );
    },
    top(c, a) {
      // Obsidian brow circlet & glowing crimson brow gem
      ribbon(c, [40.5, 44.5, 51, 39.8, 63, 41.0, 75, 39.8, 85.5, 44.5], 3.4, "#140e1a", 14);
      ribbon(c, [41, 44.2, 51, 39.6, 63, 40.8, 75, 39.6, 85, 44.2], 2.1, "#382c42", 14);
      ribbon(c, [45, 42.4, 54, 39.4, 63, 40.2], 0.8, GOLD[1], 8);
      glow(c, 63, 40.2, 12, "#ff5828", 0.58);
      paintGem(c, 63, 40.2, 3.8, 4.6, "#781414", "#ff4628", "#ffe08a");
      sparkle(c, 61.8, 38.4, 2.0, "#fff8d6");
    },
  },

  zeph: {
    piv: [63, 98],
    tilt: -0.07,
    bg(c, a, rng) {
      paintPortraitSky(c, ["#4d9fd0", "#95d2e4", "#f2f4d8"], rng);
      // Fluffy sunlit sky clouds
      for (let i = 0; i < 7; i++) {
        blob(c, rng.r(8, 118), rng.r(16, 118), rng.r(14, 28), rng.r(6, 13), rng, rgba("#fffdf4", 0.72), 0.22);
      }
      // Crisp high-altitude wind ribbons
      for (let i = 0; i < 8; i++) {
        const wy = rng.r(14, 110);
        const wx = rng.r(-12, 68);
        ribbon(c, [wx, wy, wx + 22, wy - 6, wx + 44, wy + 2, wx + 62, wy - 7], 2.0, rgba("#ffffff", 0.55), 10);
      }
    },
    back(c, a, rng) {
      const r = ZEPH_HAIR;
      // Compact upper-crown back mass stopping above ear/cheek line (breaks up helmet/balaclava sides)
      paintPanelShape(
        c,
        [63, 19, 46, 23, 37, 35, 36, 49, 44, 57, 82, 57, 90, 49, 89, 35, 80, 23],
        r,
        [
          [[43, 28, 38, 42, 42, 54], 5, 2, 0.72],
          [[84, 28, 89, 42, 84, 54], 7, 0, 0.78],
          [[52, 23, 44, 34, 42, 46], 2.2, 3, 0.65],
        ],
      );
      // Airy, finely tapered windswept outer locks with open sky gaps & ear/cheek breathing room
      paintLockGroup(
        c,
        [
          [44, 27, 32, 19, 21, 15, 8.2],
          [39, 39, 26, 35, 16, 33, 7.4],
          [40, 49, 29, 51, 22, 56, 5.4],
          [82, 27, 96, 18, 108, 14, 8.8],
          [87, 38, 101, 33, 113, 30, 8.0],
          [86, 49, 98, 50, 107, 55, 5.8],
        ],
        r,
        1.02,
      );
    },
    body(c, a, rng) {
      // Warm tan neck
      shape(c, [55, 84, 54, 102, 46, 112, 63, 124, 80, 112, 72, 102, 71, 84], "#d6a278", 0);
      clipToShape(c, [55, 84, 54, 102, 46, 112, 63, 124, 80, 112, 72, 102, 71, 84], () =>
        softSpot(c, 65, 93, 20, 14, "#8e543e", 0.9),
      );
      strokeSpline(c, [55, 92, 54, 102, 47, 111], rgba(EDGE_INK, 0.36), 0.6);
      strokeSpline(c, [71, 92, 72, 102, 79, 111], rgba(EDGE_INK, 0.36), 0.6);

      // Cream inner aviator shirt
      clothShape(
        c,
        [44, 106, 63, 118, 82, 106, 86, 142, 40, 142],
        ["#b5a078", "#f3e8c4", "#fffdf4"],
        [[[63, 118, 63, 142], 4, 0]],
      );
      // Olive-green bomber jacket
      const olive = ["#233c22", "#3f6236", "#6e9454"];
      clothShape(
        c,
        [8, 142, 14, 120, 30, 108, 48, 104, 54, 120, 52, 142],
        olive,
        [
          [[28, 112, 22, 142], 8, 2],
          [[46, 110, 44, 142], 5, 0],
        ],
      );
      clothShape(
        c,
        [118, 142, 112, 120, 96, 108, 78, 104, 72, 120, 74, 142],
        olive,
        [
          [[98, 112, 104, 142], 9, 0],
          [[80, 110, 82, 142], 5, 2],
        ],
      );
      // Leather cross-belt & brass aviator clasp
      ribbon(c, [34, 112, 62, 128, 92, 140], 5.2, "#5b3a22", 8);
      ribbon(c, [35, 111, 62, 127, 91, 139], 1.8, "#8c5c36", 8);
      oval(c, 63, 129, 4.4, 4.4, EDGE_INK);
      oval(c, 63, 129, 3.4, 3.4, GOLD[1]);
      oval(c, 62, 128, 1.3, 1.3, GOLD[2]);

      // Fluffy cream shearling bomber collar
      const shearling = ["#a89060", "#efe2bd", "#fffcf0"];
      clothShape(
        c,
        [28, 114, 34, 100, 46, 98, 56, 108, 63, 106, 70, 108, 80, 98, 92, 100, 98, 114, 88, 122, 74, 118, 63, 124, 52, 118, 38, 122],
        shearling,
        [
          [[36, 106, 48, 114], 4, 2],
          [[90, 106, 78, 114], 5, 0],
        ],
      );
      for (let i = 0; i < 18; i++) {
        const fx = lerp(34, 92, i / 17);
        const fy = 109 + 7 * sine((i / 17) * HALF_TURN) + rng.r(-3, 3);
        oval(c, fx, fy, rng.r(3.2, 5.2), rng.r(2.4, 4.0), rng.pick(["#efe2bd", "#fff9e8", "#dfd0a6"]));
      }
    },
    head(c, a, shut) {
      const sh = "#985e46";
      // Natural ears peeking out with open cheek/sky breathing room
      [
        [40.6, 1],
        [85.4, -1],
      ].forEach(([ex, dir]) => {
        shape(c, [ex + 2.8 * dir, 60, ex - 2.4 * dir, 58.6, ex - 3.6 * dir, 65.2, ex - 1.2 * dir, 72.4, ex + 3.0 * dir, 74.6], "#dca87c", 0.58, rgba(sh, 0.45));
        ribbon(c, [ex + 1.4 * dir, 62.2, ex - 1.2 * dir, 66.0, ex + 1.2 * dir, 70.2], 0.9, rgba(sh, 0.76), 4);
      });

      paintPortraitNeck(c, {
        cx: 63,
        o: [63, 30, 48, 34, 41.2, 48, 41.0, 63, 43.4, 77, 50.2, 88.5, 58.6, 94.8, 67.4, 94.8, 75.8, 88.5, 82.6, 77, 85.0, 63, 84.8, 48, 78, 34],
        skin: "#e0af84",
        sh,
        li: "#ffdab2",
        bl: "#e56c58",
        by: 74,
        ba: 0.52,
        br: 10.5,
      });

      // Cheerful bright-teal eyes + Nori-style lively smile cheek creases
      const eyeOpts = { col: "#1eb89c", w: 6.4, h: 6.0, ir: 3.8, tilt: -0.03, lid: 1.85, lo: 0.66, gy: -0.1, lash: 1.15, shut, smile: 1 };
      paintPortraitEye(c, 51.4, 64.4, -1, { ...eyeOpts, gx: 0.14 });
      paintPortraitEye(c, 74.6, 64.4, 1, { ...eyeOpts, gx: 0.14 });
      for (const dir of [-1, 1]) {
        ribbon(c, [63 + 7.2 * dir, 69.8, 63 + 12.0 * dir, 71.4, 63 + 17.6 * dir, 69.2], 0.72, rgba(sh, 0.34), 6);
      }

      // Energetic olive-chartreuse brows (harmonized with desaturated ZEPH_HAIR)
      ribbon(c, [42.8, 55.2, 49.6, 50.8, 57.6, 54.0], 2.2, "#486620", 8);
      ribbon(c, [83.4, 54.2, 76.4, 50.0, 68.4, 53.4], 2.2, "#486620", 8);

      // Perky sunlit nose
      softSpot(c, 63.0, 74.0, 4.4, 3.4, "#e67f60", 0.42);
      softSpot(c, 63.2, 77.2, 4.8, 1.9, sh, 0.58);
      ribbon(c, [61.0, 76.4, 63.1, 77.3, 65.2, 76.3], 0.6, rgba("#8c4e38", 0.44), 6);
      softSpot(c, 62.2, 72.6, 1.9, 1.8, "#fff2d8", 0.9);

      // Big energetic open toothy grin
      const grin = [53.2, 81.4, 58.6, 82.6, 63.8, 82.6, 69.4, 81.8, 74.4, 79.8, 71.8, 86.6, 66.4, 89.8, 60.4, 89.6, 55.6, 86.6];
      softSpot(c, 63.4, 91.6, 8, 2.4, "#d46e5a", 0.4);
      shape(c, grin, "#8e3e3c", 0);
      clipToShape(c, grin, () => {
        shape(c, [52, 79.4, 63.4, 81.2, 75.6, 78.4, 72.6, 84.8, 63.4, 85.8, 54.6, 84.8], "#fffcf2", 0);
        oval(c, 63.8, 89.8, 5.6, 3.0, "#e67e78");
      });
      shape(c, grin, 0, 0.6, rgba("#98463e", 0.55));
      softSpot(c, 52.0, 81.2, 2.2, 1.6, sh, 0.55);
      softSpot(c, 75.6, 79.6, 2.2, 1.6, sh, 0.55);
    },
    front(c, a, rng) {
      const r = ZEPH_HAIR;
      // Lighter sculpted upper-crown cap notched cleanly above brows & ears
      paintPanelShape(
        c,
        [63, 19, 46, 23, 38, 35, 39, 46, 46, 42, 54, 41, 63, 39, 72, 41, 80, 42, 87, 46, 88, 35, 80, 23],
        r,
        [
          [[58, 21, 45, 30, 41, 43], 4.2, 2, 0.82],
          [[62, 21, 52, 28, 48, 37], 2.1, 3, 0.85],
          [[68, 21, 80, 30, 85, 43], 4.6, 0, 0.72],
        ],
      );
      // Layer 1: Airy temple wisps & brow tufts leaving natural gaps over forehead & ears
      paintLockGroup(
        c,
        [
          [44, 38, 40, 48, 38, 57, 5.8],
          [82, 38, 86, 48, 88, 57, 5.8],
          [53, 37, 49, 46, 45, 54, 5.2],
          [64, 36, 61, 45, 57, 52, 4.8],
          [73, 37, 77, 46, 81, 53, 5.4],
        ],
        r,
        1.0,
      );
      // Layer 2: Dynamic windswept olive-chartreuse top tufts sweeping with sky-wind energy
      paintLockGroup(
        c,
        [
          [56, 22, 50, 13, 44, 7, 8.2],
          [62, 21, 66, 11, 75, 5, 8.8],
          [69, 22, 81, 14, 94, 10, 8.0],
          [50, 25, 38, 20, 27, 20, 6.8],
          [75, 26, 88, 22, 99, 22, 6.4],
          [60, 23, 58, 15, 61, 9, 5.2],
        ],
        r,
        1.08,
      );
      // Crisp sunlit crown highlights & wind-part shadow creases
      ribbon(c, [58, 22, 53, 14, 48, 10], 1.1, rgba(r[3], 0.65), 6);
      ribbon(c, [63, 21, 68, 13, 75, 8], 1.2, rgba(r[3], 0.62), 6);
      ribbon(c, [60, 25, 64, 33, 69, 40], 1.3, rgba(r[0], 0.44), 6);
    },
    top(c, a) {
      // Soft shadow beneath aviator goggles strap & cups so they sit naturally over hair
      ribbon(c, [39.0, 46.2, 50, 41.6, 63, 41.2, 76, 41.6, 87.0, 46.2], 4.8, rgba("#2e3f14", 0.36), 12);
      softSpot(c, 52.5, 44.2, 9.2, 4.0, "#2e3f14", 0.42, -0.08);
      softSpot(c, 73.5, 44.2, 9.2, 4.0, "#2e3f14", 0.42, 0.08);
      // Brass & cyan-glass aviator goggles perched on forehead
      ribbon(c, [37.5, 44.5, 50, 39.5, 63, 39.0, 76, 39.5, 88.5, 44.5], 5.6, "#3e2618", 12);
      ribbon(c, [38.0, 44.2, 50, 39.2, 63, 38.8, 76, 39.2, 88.0, 44.2], 4.0, "#6e462a", 12);
      // Brass bridge clasp
      ribbon(c, [59, 40.2, 63, 39.4, 67, 40.2], 3.2, EDGE_INK, 5);
      ribbon(c, [59, 40.2, 63, 39.4, 67, 40.2], 2.0, GOLD[1], 5);
      // Twin goggle cups
      [
        [52.5, 40.8, -0.08],
        [73.5, 40.8, 0.08],
      ].forEach(([gx, gy, rot]) => {
        c.save();
        c.translate(gx, gy);
        c.rotate(rot);
        oval(c, 0, 0, 8.6, 7.4, EDGE_INK);
        oval(c, 0, 0, 7.6, 6.4, GOLD[1]);
        oval(c, -1.2, -1.4, 6.0, 4.8, GOLD[2]);
        oval(c, 0, 0, 5.6, 4.7, "#1a6470");
        oval(c, -0.3, -0.3, 4.9, 4.0, "#4ec8c4");
        oval(c, -0.8, -0.8, 3.6, 2.8, "#9ef6e8");
        ribbon(c, [-3.0, -0.6, -0.4, -3.0, 2.0, -2.6], 1.4, "#ffffff", 5);
        oval(c, 2.2, 1.8, 1.0, 0.8, rgba("#e0fff8", 0.85));
        c.restore();
      });
    },
  },

  vex: {
    piv: [63, 98],
    tilt: 0.06,
    bg(c, a, rng) {
      paintPortraitSky(c, ["#2b1d52", "#693e96", "#c47cd4", "#8ce4f5"], rng);
      // Iridescent aurora ribbons
      [
        [[4, 34, 38, 18, 78, 42, 122, 22], "#6fd2ff"],
        [[0, 62, 42, 42, 86, 66, 126, 48], "#ff8bea"],
        [[6, 88, 46, 74, 90, 94, 124, 78], "#ffe07a"],
      ].forEach(([pts, col]) => {
        ribbon(c, pts, 14, rgba(col, 0.24), 12);
        ribbon(c, pts, 5, rgba(col, 0.4), 12);
      });
      for (let i = 0; i < 16; i++) {
        sparkle(c, rng.r(6, 120), rng.r(6, 108), rng.r(0.8, 2.2), rgba(rng.pick(["#ffffff", "#9beeff", "#ffb8f4", "#fff2a8"]), rng.r(0.55, 0.95)));
      }
    },
    back(c, a, rng) {
      // Main amethyst violet back bob
      paintPanelShape(
        c,
        [63, 21, 44, 25, 34, 40, 31, 62, 34, 86, 42, 99, 82, 99, 93, 86, 95, 62, 92, 40, 82, 25],
        VEX_HAIR,
        [
          [[38, 34, 33, 66, 38, 94], 7, 2, 0.65],
          [[86, 34, 92, 66, 86, 94], 10, 0, 0.8],
        ],
      );
      // Electric-cyan back under-layer peeking on viewer's right
      paintLockGroup(
        c,
        [
          [86, 56, 95, 72, 92, 88, 96, 104, 10],
          [82, 66, 90, 82, 86, 98, 7.5],
        ],
        VEX_CYAN,
        0.92,
      );
    },
    body(c, a, rng) {
      // Pale lavender-porcelain neck
      shape(c, [56, 84, 55, 103, 47, 112, 63, 124, 79, 112, 71, 103, 70, 84], "#e4d2e8", 0);
      clipToShape(c, [56, 84, 55, 103, 47, 112, 63, 124, 79, 112, 71, 103, 70, 84], () =>
        softSpot(c, 65, 93, 20, 14, "#8a68a0", 0.92),
      );
      strokeSpline(c, [56, 92, 55, 103, 48, 111], rgba(EDGE_INK, 0.34), 0.6);
      strokeSpline(c, [70, 92, 71, 103, 78, 111], rgba(EDGE_INK, 0.34), 0.6);

      // Split violet / teal-amethyst duelist coat
      clothShape(
        c,
        [8, 142, 14, 122, 30, 110, 48, 104, 63, 120, 63, 142],
        ["#2a1454", "#4b2387", "#8458c4"],
        [
          [[28, 114, 22, 142], 8, 2],
          [[48, 110, 50, 142], 6, 0],
        ],
      );
      clothShape(
        c,
        [118, 142, 112, 122, 96, 110, 78, 104, 63, 120, 63, 142],
        ["#145c78", "#2094b8", "#6fd2ff"],
        [
          [[98, 114, 104, 142], 9, 0],
          [[78, 110, 76, 142], 6, 2],
        ],
      );
      // High pale-pink geometric duelist lapels
      clothShape(
        c,
        [45, 104, 38, 114, 52, 128, 63, 121, 52, 110],
        ["#b680c4", "#f5d4fa", "#ffffff"],
        [],
      );
      clothShape(
        c,
        [81, 104, 88, 114, 74, 128, 63, 121, 74, 110],
        ["#52a4c8", "#c8f4ff", "#ffffff"],
        [],
      );
      // Floating crystal shard accent on left shoulder
      paintCrystal(c, 24, 116, 6, 20, -0.55, PRISM_PINK);
      paintCrystal(c, 32, 112, 4.5, 14, -0.22, PRISM_CYAN);

      // Glowing prismatic brooch at collar center
      glow(c, 63, 120, 14, "#ff8bea", 0.5);
      paintGem(c, 63, 120, 4.4, 5.8, "#6a2896", "#ff9df0", "#ffffff");
      fillPoly(c, [63, 114.6, 67.0, 120, 63, 125.4], rgba("#6fd2ff", 0.65));
      fillPoly(c, [63, 120, 66.2, 120, 63, 125.4, 59.8, 120], rgba("#ffe07a", 0.65));
      sparkle(c, 63, 118, 2.4, "#ffffff");
    },
    head(c, a, shut) {
      const sh = "#9874ad";
      // Sculpted high cheekbones & sharp V-tapered duelist jaw (distinct from Lyra's soft oval)
      paintPortraitNeck(c, {
        cx: 63,
        o: [
          63, 29.5, 49.5, 33.5, 43.2, 47, 42.0, 60.5, 44.0, 70.5, 48.8, 81.8, 55.8, 90.8, 61.0, 95.4, 65.0, 95.4, 70.2, 90.8, 77.2, 81.8, 82.0, 70.5,
          84.0, 60.5, 82.8, 47, 76.5, 33.5,
        ],
        skin: "#f0e2f0",
        sh,
        li: "#fffcff",
        bl: "#dc7ec0",
        by: 74.5,
        ba: 0.28,
        br: 8.2,
      });
      // High cheekbone porcelain highlights & sleek lower cheek hollow contours
      softSpot(c, 47.6, 78.6, 6.8, 3.6, sh, 0.44, 0.72);
      softSpot(c, 78.4, 78.6, 7.6, 4.2, sh, 0.56, -0.74);
      softSpot(c, 49.4, 70.6, 7.2, 3.2, "#ffffff", 0.88, 0.22);
      softSpot(c, 76.6, 70.6, 5.8, 2.8, "#ffffff", 0.64, -0.22);

      // Sharper, sleeker cat-like magenta-violet duelist eyes
      const eyeOpts = { col: "#d93ef0", w: 6.8, h: 4.5, ir: 3.3, tilt: 0.2, lid: 2.35, lo: 0.64, gy: 0.06, lash: 2.4, shut };
      paintPortraitEye(c, 52.0, 64.4, -1, { ...eyeOpts, gx: 0.28 });
      paintPortraitEye(c, 74.0, 64.2, 1, { ...eyeOpts, gx: 0.28 });
      if (!shut) {
        // Crisp winged outer eyeliner flicks
        ribbon(c, [45.0, 63.0, 42.6, 61.2], 1.15, "#3e1b52", 4);
        ribbon(c, [81.0, 62.8, 83.4, 61.0], 1.15, "#3e1b52", 4);
      }

      // Sharp asymmetric duelist brows (confident lifted arch on viewer's right)
      ribbon(c, [42.8, 56.6, 50.0, 52.8, 58.8, 58.0], (t) => 2.0 * (1 - 0.15 * t) * Math.min(1, 3 * t + 0.3), "#5c2492", 8);
      ribbon(c, [83.2, 55.0, 75.6, 51.6, 67.2, 57.4], (t) => 2.0 * (1 - 0.15 * t) * Math.min(1, 3 * t + 0.3), "#5c2492", 8);

      // Sleek sculpted porcelain nose
      softSpot(c, 65.8, 72.2, 2.5, 7.0, sh, 0.48);
      softSpot(c, 63.0, 78.6, 4.2, 1.8, sh, 0.68);
      softSpot(c, 62.0, 72.0, 1.6, 6.2, "#ffffff", 0.88);
      ribbon(c, [61.0, 77.8, 63.0, 78.5, 64.8, 77.7], 0.55, rgba("#845c96", 0.48), 5);

      // Sharp confident asymmetric duelist smirk
      ribbon(c, [57.0, 85.6, 61.2, 85.9, 66.0, 85.0, 71.2, 82.6], 1.05, rgba("#6e246c", 0.82), 10);
      shape(c, [59.4, 86.1, 63.6, 86.2, 68.8, 84.5, 65.0, 88.2, 61.4, 87.8], rgba("#d46eb2", 0.74), 0);
      softSpot(c, 72.4, 81.8, 2.2, 2.2, sh, 0.5);
      softSpot(c, 63.4, 90.8, 3.8, 1.3, sh, 0.48);
    },
    front(c, a, rng) {
      // Asymmetric two-tone bob: sweeping amethyst-violet main bangs
      paintPanelShape(
        c,
        [68, 21, 48, 23, 37, 36, 35, 56, 39, 68, 44, 56, 52, 46, 65, 39, 75, 44, 84, 54, 89, 64, 92, 50, 89, 34, 80, 24],
        VEX_HAIR,
        [
          [[64, 23, 46, 34, 38, 60], 5, 2, 0.8],
          [[66, 24, 52, 34, 44, 48], 2.2, 3, 0.8],
          [[70, 24, 84, 36, 89, 58], 5, 0, 0.72],
        ],
      );
      // Left amethyst side locks & sharp diagonal fringe
      paintLockGroup(
        c,
        [
          [42, 46, 35, 64, 38, 84, 42, 102, 10.2],
          [44, 54, 41, 70, 46, 86, 48, 98, 6.2],
          [66, 24, 54, 38, 46, 48, 41, 60, 9.2],
          [68, 24, 61, 38, 55, 48, 52, 57, 7.2],
        ],
        VEX_HAIR,
        0.95,
      );
      // Electric-cyan right-side framing lock (signature two-tone contrast!)
      paintLockGroup(
        c,
        [
          [72, 24, 84, 38, 90, 58, 86, 82, 82, 102, 10.6],
          [70, 26, 78, 40, 83, 56, 82, 74, 7.2],
          [85, 52, 92, 68, 91, 86, 88, 98, 6.2],
        ],
        VEX_CYAN,
        0.95,
      );
    },
    top(c, a) {
      // Crisp soft-dark contact shadows & hairline occlusion grounding the 3 crystal shards above her hair
      ribbon(c, [41.5, 34.8, 52, 30.8, 63, 29.4, 74, 31.2, 84.5, 35.6], 3.8, rgba("#1b0b36", 0.46), 12);
      softSpot(c, 46.4, 33.4, 8.8, 3.6, "#220e42", 0.72, -0.36);
      softSpot(c, 45.8, 32.3, 5.2, 2.0, "#120724", 0.78, -0.36);
      softSpot(c, 63.0, 29.6, 10.4, 3.8, "#220e42", 0.76, 0.03);
      softSpot(c, 63.0, 28.4, 6.4, 2.1, "#120724", 0.82, 0.03);
      softSpot(c, 79.6, 34.4, 8.8, 3.6, "#16204a", 0.72, 0.36);
      softSpot(c, 80.2, 33.3, 5.2, 2.0, "#0b122e", 0.78, 0.36);

      // Subtle prismatic bounce-light rim right beside the occlusion on the crown hair
      softSpot(c, 43.2, 31.6, 5.0, 2.2, "#8ce4f5", 0.28, -0.36);
      softSpot(c, 63.0, 27.6, 6.0, 2.2, "#ff9df0", 0.3, 0.03);
      softSpot(c, 82.4, 32.4, 5.0, 2.2, "#ffe68a", 0.28, 0.36);

      // Floating prismatic crystal crown shards hovering above her hair
      glow(c, 63, 18, 18, "#ff8bea", 0.3);
      paintCrystal(c, 45, 31, 4.4, 15.5, -0.44, PRISM_CYAN);
      paintCrystal(c, 63, 27, 5.2, 18.5, 0.04, PRISM_PINK);
      paintCrystal(c, 81, 32, 4.4, 15.0, 0.46, PRISM_GOLD);
      sparkle(c, 63, 10, 2.5, "#ffffff");
      sparkle(c, 41, 18, 1.8, "#9beeff");
      sparkle(c, 85, 19, 1.8, "#ffe68a");
    },
  },
};

// --- 5 ACT I FULL-BODY ANIMATED FIGURES (facing RIGHT, feet at y=0) ----------
const FIG = {
  tessa(c, { t, ph, a = 0 }) {
    const sw = sine(1.8 * t);
    const bob = 0.8 * sine(1.5 * t);
    const lunge = 5 * a;
    const f1 = stepOffset(ph, -5, 8);
    const f2 = stepOffset(ph == null ? null : ph + HALF_TURN, 5, 8);
    const emerald = ["#144a32", "#26734e", "#5ab07c"];

    c.save();
    // Deep emerald valkyrie cape trailing behind
    clothShape(
      c,
      [-5, -66 + bob, -15, -52 + bob, -22 + sw * 1.4, -30, -26 + sw * 2.2, -10, -14 + sw, -12, -5, -18, 2, -46],
      emerald,
      [
        [[-11, -60, -20 + sw * 1.6, -16], 5, 2],
        [[-6, -54, -13 + sw, -16], 4, 0],
      ],
      1,
    );

    // Long copper-auburn braid swinging behind her back
    const bs = sw * 2.4 + (ph != null ? 5 : 0);
    paintBraid(
      c,
      [-6, -72 + bob, -11 - bs * 0.25, -61 + bob, -14 - bs * 0.5, -49 + bob, -17 - bs * 0.75, -37 + bob, -19 - bs, -26 + bob],
      4.4,
      2.6,
      TESSA_HAIR,
    );

    // War maul held upright/tilted in back hand (surges on attack)
    c.save();
    c.translate(-17 + lunge * 0.4, -44 + bob);
    c.rotate(-0.18 + sw * 0.03 + 0.22 * a);
    outlinedRibbon(c, [0, 36, 0, 0, 0, -40], [2.4, 2.7], "#664026", 1.2);
    ribbon(c, [-2.2, -32, 2.2, -32], 2.4, GOLD[1], 4);
    paintRock(c, [-12, -44, -9, -50, 9, -50, 12, -44, 12, -36, 9, -31, -9, -31, -12, -36], STEEL_TONES, seededRandom(51), { k: 0, m: 4 });
    ribbon(c, [-6, -49, -6, -32], 1.8, "#3a4640", 5);
    ribbon(c, [6, -49, 6, -32], 1.8, "#3a4640", 5);
    shape(c, [-2.4, -50, 0, -56, 2.4, -50], GOLD[1], 0.8);
    if (a > 0.01) glow(c, 0, -41, 18 + 8 * a, "#6ff0a6", 0.35 + 0.45 * a);
    paintGem(c, 0, -40.5, 3.0, 4.0, "#145c38", "#48d684", "#d0ffe4");
    c.restore();

    // Boots & legs
    if (f1) {
      paintArm(c, -4, -31, f1[0], f1[1], 8.2, "#46352e", "#76867e", 2, f1[2], 1.15);
      paintArm(c, 4, -31, f2[0], f2[1], 8.6, "#544138", "#8a9a92", 2, f2[2], 1.15);
    } else {
      paintArm(c, -5, -31, -10, 0, 8.2, "#46352e", "#76867e", -1, 0, 1.15);
      paintArm(c, 5, -31, 9, 0, 8.6, "#544138", "#8a9a92", 3, 0, 1.15);
    }

    // Plated emerald battle skirt with gold trim
    clothShape(
      c,
      [-10, -37 + bob, -15, -18, -6, -15, 2, -17, 10, -15, 14, -20, 10, -37 + bob],
      emerald,
      [
        [[-8, -34, -10, -17], 4, 2],
        [[6, -34, 7, -18], 4, 0],
      ],
      1,
    );
    ribbon(c, [-14, -19, -5, -16.5, 2, -18.5, 10, -16.5, 13.5, -20.5], 1.6, GOLD[1], 10);

    // Back arm gripping maul
    outlinedRibbon(c, [-9, -61 + bob, -15, -52 + bob, -17 + lunge * 0.2, -44 + bob], [6.4, 4.4], "#26734e");
    oval(c, -17 + lunge * 0.2, -43 + bob, 2.8, 2.6, "#d99a6c");

    // Brushed-steel valkyrie cuirass & belt
    paintRock(
      c,
      [-11, -66 + bob, -13, -52 + bob, -10, -37 + bob, 0, -34 + bob, 10, -37 + bob, 13, -52 + bob, 11, -66 + bob, 0, -69 + bob],
      STEEL_TONES,
      seededRandom(55),
      { k: 0, m: 5 },
    );
    shape(c, [-5, -67 + bob, 1, -55 + bob, 7, -67 + bob], "#26734e", 0.8);
    ribbon(c, [-10.5, -39 + bob, 0, -36.5 + bob, 10.5, -39 + bob], 3.4, "#5c3b24", 6);
    paintGem(c, 1, -37.2 + bob, 2.4, 2.8, "#165c3a", "#48d684", "#d0ffe4");

    // Steel shoulder pauldrons
    shape(c, [-17, -63 + bob, -13, -71 + bob, -5, -70 + bob, -3, -62 + bob, -8, -56 + bob, -15, -56 + bob], STEEL_TONES[1], 1.0);
    ribbon(c, [-15, -62 + bob, -11, -68 + bob, -5, -67 + bob], 1.6, GOLD[2], 5);

    // Neck & head
    shape(c, [-3, -73 + bob, -3, -66 + bob, 3, -65 + bob, 5, -72 + bob], "#d6986a", 0.7);
    paintFigureHead(c, 1, -80 + bob, 8.8, "#dd9f72", {
      sh: "#8c4a34",
      ec: "#38a858",
      bc: "#7c2912",
      b: 1.1,
      w: 0.96,
      l: 1.04,
      sm: 0.03,
    });
    // Copper hair crown & swept framing locks
    shape(
      c,
      [-7, -74 + bob, -10, -82 + bob, -6, -90 + bob, 2, -91.5 + bob, 8.5, -88 + bob, 9.5, -82 + bob, 5, -85 + bob, 0, -83 + bob, -3, -77 + bob, -4, -70 + bob],
      TESSA_HAIR[1],
      0.7,
      mixColor(TESSA_HAIR[0], EDGE_INK, 0.3),
    );
    paintHairFlow(
      c,
      [
        [1, -90 + bob, -5, -84 + bob, -5, -76 + bob, -8, -68 + bob, 5.2],
        [4, -89 + bob, 8.5, -84 + bob, 8, -78 + bob, 10, -72 + bob, 3.0],
      ],
      TESSA_HAIR,
    );
    ribbon(c, [-6, -86 + bob, -1, -89.5 + bob, 5, -89.5 + bob], 1.4, TESSA_HAIR[3], 5);

    // Winged gold circlet + emerald brow gem
    ribbon(c, [-6.5, -84 + bob, 1, -86.2 + bob, 8.8, -84 + bob], 2.0, GOLD[1], 8);
    paintCircletWing(c, -4.5, -84.5 + bob, 1, 0.72);
    paintGem(c, 5.2, -85.0 + bob, 1.9, 2.5, "#165c3a", "#48d684", "#d0ffe4");

    // Front right arm + iconic Kite Shield with botanical leaf emblem
    outlinedRibbon(c, [8, -60 + bob, 13, -50 + bob, 16 + lunge, -43 + bob], [6.2, 4.4], "#26734e");
    c.save();
    c.translate(18 + lunge, -36 + bob * 0.7);
    c.rotate(0.06 - 0.08 * a);
    if (a > 0.01) glow(c, 0, 0, 24 + 8 * a, "#78f0a4", 0.32 + 0.35 * a);
    const shieldPts = [-11, -15, 0, -20, 11, -15, 11.5, -1, 7.5, 13, 0, 23, -7.5, 13, -11.5, -1];
    shape(c, shieldPts, GOLD[1], 1.2);
    const innerShield = shieldPts.map((v) => v * 0.78);
    shape(c, innerShield, "#1e6644", 0.9);
    clipToShape(c, innerShield, () => {
      ribbon(c, [-8, -14, -5, 2, -1, 16], 5, rgba("#46a26c", 0.65), 6);
      ribbon(c, [8, -14, 6, 2, 1, 16], 5, rgba("#0c3222", 0.45), 6);
    });
    // Leaf emblem on kite shield
    leaf(c, 0, 11, 21, -HALF_TURN / 2, "#86e0a2", 0.85);
    ribbon(c, [0, 10, 0, -8], 1.0, "#1c5a3c", 4);
    c.restore();
    c.restore();
  },

  kael(c, { t, ph, a = 0 }) {
    const sw = sine(2.1 * t);
    const sw2 = sine(2.6 * t + 1);
    const bob = 0.8 * sine(1.7 * t);
    const thrust = 9 * a;
    const f1 = stepOffset(ph, -4, 9);
    const f2 = stepOffset(ph == null ? null : ph + HALF_TURN, 4, 9);
    const seaBlue = ["#143b84", "#2868c8", "#6ec2f5"];

    c.save();
    // Breaking-surf half-cape flowing behind
    clothShape(
      c,
      [-5, -66 + bob, -16, -54 + bob, -26 + sw * 2, -36, -34 + sw * 3, -14 + sw2, -22 + sw * 1.5, -12, -12 + sw, -18, -2, -44],
      seaBlue,
      [
        [[-12, -58, -24 + sw * 2, -18], 6, 2],
        [[-6, -50, -14 + sw, -18], 4, 0],
      ],
      1,
    );
    // White breaking-surf foam edge along cape hem
    ribbon(c, [-33 + sw * 3, -14.5 + sw2, -22 + sw * 1.5, -12.5, -12 + sw, -18.5], 2.2, "#e4f8ff", 8);

    // Flowing cyan waist sash
    outlinedRibbon(c, [-6, -38 + bob, -16 + sw, -30, -25 + sw * 2.5, -22 + sw2], [5.4, 2.2], "#5ec6f2");

    // Legs & silver-blue armored lancer greaves
    if (f1) {
      paintArm(c, -4, -31, f1[0], f1[1], 7.6, "#223462", "#8ca4c8", 2, f1[2], 1.1);
      paintArm(c, 4, -31, f2[0], f2[1], 8.0, "#2b4178", "#9cb4d8", 2, f2[2], 1.1);
    } else {
      paintArm(c, -4, -31, -11, 0, 7.6, "#223462", "#8ca4c8", 2, 0.08, 1.1);
      paintArm(c, 4, -31, 10, 0, 8.0, "#2b4178", "#9cb4d8", 3, 0, 1.1);
    }

    // Sea-blue notched tassets with white wave trim
    clothShape(
      c,
      [-9, -37 + bob, -13, -19, -5, -16, 1, -24, 7, -17, 13, -21, 9, -37 + bob],
      seaBlue,
      [[[-6, -34, -8, -19], 3.5, 2]],
      1,
    );
    ribbon(c, [-12, -20.5, -5, -17.5, 1, -24.5, 7, -18.5, 12, -22], 1.5, "#e2f6ff", 10);

    // Silver-blue lancer breastplate with diagonal cobalt sash
    paintRock(
      c,
      [-10, -65 + bob, -11, -50 + bob, -9, -37 + bob, 0, -34 + bob, 9, -37 + bob, 11, -50 + bob, 10, -65 + bob, 0, -68 + bob],
      SILVER_BLUE,
      seededRandom(62),
      { k: 0, m: 5 },
    );
    clothShape(c, [-9, -64 + bob, -3, -65 + bob, 10, -40 + bob, 6, -37 + bob, -10, -56 + bob], seaBlue, [], 0.7);
    ribbon(c, [-3, -64 + bob, 10, -40 + bob], 1.4, GOLD[1], 6);
    ribbon(c, [-9.5, -38 + bob, 0, -36 + bob, 9.5, -38 + bob], 3.2, "#1c2c56", 6);
    paintGem(c, 1, -36.8 + bob, 2.3, 2.6, "#144e9e", "#3cc2ff", "#dcf8ff");

    // Back arm steadying rear of trident
    outlinedRibbon(c, [-8, -60 + bob, -14, -50 + bob, -11, -39 + bob], [5.8, 4.0], "#223462");
    oval(c, -11, -38.5 + bob, 2.6, 2.5, "#9cb4d8");

    // Sea-Trident held diagonally across body (thrusts forward on attack!)
    c.save();
    c.translate(7 + thrust, -46 + bob * 0.7 + sw * 0.6);
    c.rotate(0.84 - 0.14 * a);
    outlinedRibbon(c, [0, 34, 0, -4, 0, -28], [2.2, 2.4], "#2d4c8e", 1.2);
    ribbon(c, [-2.2, -22, 2.2, -22], 2.2, GOLD[1], 4);
    // Trident prongs
    shape(
      c,
      [-2.2, -26, -8, -29, -11.5, -38, -9.5, -49, -6.4, -39, -3.4, -34, -2.2, -46, 0, -56, 2.2, -46, 3.4, -34, 6.4, -39, 9.5, -49, 11.5, -38, 8, -29, 2.2, -26],
      "#d8e9fa",
      0.95,
      "#36548a",
    );
    ribbon(c, [0, -28, 0, -53], 1.4, "#ffffff", 6);
    glow(c, 0, -36, 14 + 12 * a, "#5ce0ff", 0.36 + 0.5 * a);
    paintGem(c, 0, -29, 2.8, 3.4, "#144e9e", "#3cc2ff", "#e0fbff");
    if (a > 0.05) {
      sparkle(c, 0, -55, 4.0 * a, "#ffffff");
      ribbon(c, [-10, -44, 0, -56, 10, -44], 1.8 * a, rgba("#b8f6ff", 0.85), 8);
    }
    c.restore();

    // Front arm gripping trident
    outlinedRibbon(c, [8, -60 + bob, 14, -52 + bob, 12 + thrust * 0.5, -47 + bob], [5.8, 4.0], "#223462");
    oval(c, 12 + thrust * 0.5, -47 + bob, 2.7, 2.6, "#c6d8ee");

    // Signature finned sea-blue pauldron on back/left shoulder
    clothShape(
      c,
      [-10, -64 + bob, -20, -76 + bob, -28, -78 + bob, -24, -67 + bob, -28, -60 + bob, -18, -56 + bob, -8, -58 + bob],
      ["#1a54a8", "#48a6e6", "#b8ecff"],
      [
        [[-10, -64 + bob, -26, -76 + bob], 1.8, 2],
        [[-10, -61 + bob, -26, -61 + bob], 1.8, 2],
      ],
      0.95,
    );
    shape(c, [-16, -63 + bob, -12, -70 + bob, -5, -69 + bob, -4, -61 + bob, -9, -56 + bob, -15, -57 + bob], SILVER_BLUE[2], 1.0, "#3a5482");
    ribbon(c, [-15, -62 + bob, -10, -68 + bob, -5, -67 + bob], 1.4, GOLD[1], 5);

    // Neck & head
    shape(c, [-3, -72 + bob, -3, -65 + bob, 3, -64 + bob, 4, -71 + bob], "#dfa882", 0.7);
    paintFigureHead(c, 1, -79 + bob, 8.7, "#e8b892", {
      sh: "#945646",
      ec: "#2a9ae6",
      bc: "#1b2e52",
      b: 1.1,
      w: 0.96,
      l: 1.04,
      sm: 0.02,
    });

    // Tousled deep-cobalt hair
    shape(
      c,
      [-7, -73 + bob, -10, -81 + bob, -6, -89 + bob, 2, -91 + bob, 9, -87 + bob, 10, -81 + bob, 6, -84 + bob, 1, -82 + bob, -3, -77 + bob, -4, -70 + bob],
      KAEL_HAIR[1],
      0.7,
      mixColor(KAEL_HAIR[0], EDGE_INK, 0.3),
    );
    paintHairFlow(
      c,
      [
        [-2, -88 + bob, -10, -86 + bob, -16 + sw, -81 + bob, 7.0],
        [0, -90 + bob, -6, -93 + bob, -12 + sw, -91 + bob, 6.2],
        [2, -90 + bob, 7, -86 + bob, 10, -80 + bob, 4.4],
        [-1, -87 + bob, -6, -80 + bob, -7, -71 + bob, 4.8],
      ],
      KAEL_HAIR,
    );
    ribbon(c, [-5, -86 + bob, 1, -89.5 + bob, 6, -88.5 + bob], 1.4, KAEL_HAIR[3], 5);

    // Silver wave circlet & sapphire gem
    ribbon(c, [-6.5, -83.5 + bob, 1, -85.8 + bob, 9.0, -83.5 + bob], 1.9, "#dcecfb", 8);
    paintGem(c, 5.4, -84.6 + bob, 1.9, 2.5, "#144e9e", "#3cc2ff", "#dcf8ff");
    c.restore();
  },

  ignis(c, { t, ph, a = 0 }) {
    const sw = sine(1.8 * t);
    const bob = 0.9 * sine(1.4 * t);
    const flare = a;
    const f1 = stepOffset(ph, -5, 8);
    const f2 = stepOffset(ph == null ? null : ph + HALF_TURN, 5, 8);
    const obs = ["#1a1422", "#342b3e", "#5b4f68"];

    c.save();
    // Obsidian cape with crimson lining
    clothShape(
      c,
      [-6, -70 + bob, -18, -54 + bob, -26 + sw * 1.6, -28, -32 + sw * 2.4, -6, -16 + sw, -10, -4, -18, 4, -48],
      obs,
      [
        [[-14, -60, -24 + sw * 1.8, -12], 6, 2],
        [[-8, -46, -16 + sw, -12], 5, 0],
      ],
      1.1,
    );
    ribbon(c, [-31 + sw * 2.4, -7, -17 + sw, -11, -5, -18], 2.4, "#9e2420", 8);

    // Billowing snow-white lion mane flowing behind
    paintHairFlow(
      c,
      [
        [-2, -84 + bob, -15, -80 + bob + sw, -25 + sw * 1.5, -70 + bob, -34 + sw * 2, -60 + bob, 12],
        [-3, -80 + bob, -16, -72 + bob, -24 + sw, -58 + bob, -31 + sw * 2, -46 + bob, 11],
        [-1, -88 + bob, -11, -94 + bob, -20 + sw, -90 + bob, -27 + sw * 1.5, -82 + bob, 10],
        [1, -90 + bob, -4, -99 + bob, -12 + sw, -100 + bob, 8.5],
      ],
      IGNIS_HAIR,
    );

    // Legs & heavy obsidian boots
    if (f1) {
      paintArm(c, -5, -32, f1[0], f1[1], 8.6, "#1f1928", "#3d2d36", 2, f1[2], 1.2);
      paintArm(c, 5, -32, f2[0], f2[1], 9.0, "#292234", "#4a3740", 2, f2[2], 1.2);
    } else {
      paintArm(c, -6, -32, -12, 0, 8.6, "#1f1928", "#3d2d36", -1, 0, 1.2);
      paintArm(c, 6, -32, 11, 0, 9.0, "#292234", "#4a3740", 3, 0, 1.2);
    }

    // Split obsidian archmage coat with glowing ember cracks
    clothShape(
      c,
      [-12, -70 + bob, -14, -50 + bob, -16, -24, -18, -11, -6, -12, -1, -26, 4, -12, 15, -13, 13, -34, 14, -50 + bob, 12, -70 + bob, 0, -73 + bob],
      obs,
      [
        [[-10, -64, -13, -15], 6, 2],
        [[10, -64, 11, -16], 7, 0],
      ],
      1.1,
    );
    // Crimson inner panel & gold trim
    clothShape(c, [-3, -68 + bob, 4, -68 + bob, 4, -36 + bob, -3, -36 + bob], ["#5c1218", "#9e2420", "#de5238"], [], 0.7);
    ribbon(c, [-3.4, -68 + bob, -3.2, -36 + bob, -10, -13], 1.5, GOLD[1], 8);
    ribbon(c, [4.2, -68 + bob, 4.0, -36 + bob, 6, -13], 1.5, GOLD[1], 8);
    // Ember cracks glowing on lower coat
    [
      [-15, -16, -11, -23, -13, -31, -8, -36],
      [13, -18, 9, -25, 11, -33],
    ].forEach((pts) => {
      strokeSpline(c, pts, rgba("#ff5218", 0.75 + 0.25 * flare), 2.2);
      strokeSpline(c, pts, "#ffd86e", 0.95);
    });
    // Belt & ember buckle
    ribbon(c, [-12, -40 + bob, 0, -38 + bob, 12, -40 + bob], 3.8, "#16111c", 6);
    paintGem(c, 1, -38.8 + bob, 2.8, 3.0, "#781414", "#ff5222", "#ffe28a");

    // Back arm in obsidian sleeve
    outlinedRibbon(c, [-10, -64 + bob, -17, -53 + bob, -14, -42 + bob], [7.0, 5.0], "#342b3e");
    ribbon(c, [-15.5, -46 + bob, -13.5, -42 + bob], 5.6, GOLD[1], 3);
    oval(c, -13, -40 + bob, 3.0, 2.8, "#cf946c");
    if (flare > 0.05) paintEmberOrb(c, -15, -39 + bob, 4.2 + 3 * flare, t + 1, 4);

    // High upturned obsidian archmage collar with glowing ember seams
    clothShape(
      c,
      [-12, -67 + bob, -16, -80 + bob, -6, -75 + bob, 1, -71 + bob, 8, -75 + bob, 16, -80 + bob, 12, -67 + bob, 1, -69 + bob],
      obs,
      [],
      1,
    );
    ribbon(c, [-15.5, -79 + bob, -11.5, -68 + bob], 2.0, "#ff521e", 5);
    ribbon(c, [15.5, -79 + bob, 11.5, -68 + bob], 2.0, "#ff521e", 5);

    // Solar-Ring Sceptre held upright in right hand
    const sx = 23 + 4 * flare;
    const sy = -88 + bob * 0.8;
    outlinedRibbon(c, [sx - 1, -2, sx, -42 + bob, sx, sy + 14], [2.4, 2.8], "#3a2c3e", 1.2);
    shape(c, [sx - 3.6, sy + 16, sx, sy + 10, sx + 3.6, sy + 16, sx + 2, sy + 20, sx - 2, sy + 20], GOLD[1], 0.8);
    // Rotating gilded solar ring with 8 sun rays
    c.save();
    c.translate(sx, sy);
    c.rotate(0.14 * sw + 0.5 * flare);
    for (let i = 0; i < 8; i++) {
      c.save();
      c.rotate((i * TAU) / 8);
      shape(c, [-2.0, -9.5, 0, i % 2 ? -13.5 : -16.5, 2.0, -9.5], i % 2 ? GOLD[1] : GOLD[2], 0.75);
      c.restore();
    }
    c.lineWidth = 3.6;
    c.strokeStyle = EDGE_INK;
    c.beginPath();
    c.arc(0, 0, 9.2, 0, TAU);
    c.stroke();
    c.lineWidth = 2.0;
    c.strokeStyle = GOLD[1];
    c.stroke();
    c.restore();
    // Molten sun core suspended in solar ring
    paintEmberOrb(c, sx, sy, 5.4 + 4.0 * flare, t, 5);

    // Front arm gripping solar sceptre
    outlinedRibbon(c, [10, -64 + bob, 17, -54 + bob, sx - 1, -50 + bob], [7.0, 5.0], "#342b3e");
    ribbon(c, [19, -52 + bob, sx - 2, -50 + bob], 5.6, GOLD[1], 3);
    oval(c, sx, -50 + bob, 3.0, 2.8, "#cf946c");

    // Head, cheek scar, trimmed white beard & swept snow-white lion crest
    paintFigureHead(c, 1, -84 + bob, 9.2, "#cf946c", {
      sh: "#7a3e2e",
      ec: "#ff8018",
      bc: "#f0ecf5",
      b: 1.4,
      m: 0,
      w: 1.0,
      l: 1.02,
    });
    // Cheek scar
    strokeSpline(c, [0.5, -87 + bob, 3.2, -79 + bob], "#8a3e30", 1.0);
    // Trimmed white beard & mustache
    shape(
      c,
      [-6, -81 + bob, -6, -74 + bob, 1, -67 + bob, 6, -65 + bob, 9.5, -72 + bob, 9, -78 + bob, 5, -77 + bob, 0, -79 + bob],
      IGNIS_HAIR[2],
      0.7,
      mixColor(IGNIS_HAIR[0], EDGE_INK, 0.3),
    );
    ribbon(c, [-2, -77 + bob, 2, -71 + bob, 6, -68 + bob], 1.5, IGNIS_HAIR[3], 5);
    ribbon(c, [4, -77 + bob, 8.5, -76.5 + bob], 1.1, "#6a2824", 4);

    // Swept white lion crest hair
    shape(
      c,
      [-8, -79 + bob, -11, -88 + bob, -6, -96 + bob, 3, -98 + bob, 10, -93 + bob, 10.5, -87 + bob, 5, -90 + bob, -1, -89 + bob, -4, -83 + bob],
      IGNIS_HAIR[2],
      0.7,
      mixColor(IGNIS_HAIR[0], EDGE_INK, 0.3),
    );
    ribbon(c, [-7, -89 + bob, -1, -95 + bob, 6, -95.5 + bob], 1.7, "#ffffff", 6);

    // Obsidian brow band & glowing crimson gem
    ribbon(c, [-7.2, -88.5 + bob, 1, -90.6 + bob, 9.6, -88.2 + bob], 2.2, "#1c1524", 8);
    glow(c, 5.6, -89.4 + bob, 8 + 4 * flare, "#ff5828", 0.55 + 0.3 * flare);
    paintGem(c, 5.6, -89.4 + bob, 2.0, 2.4, "#781414", "#ff4828", "#ffe28a");
    c.restore();
  },

  zeph(c, { t, ph, a = 0 }) {
    const sw = sine(2.5 * t);
    const bounce = ph == null ? -1.8 * Math.abs(sine(2.2 * t)) : 0;
    const lunge = 7 * a;
    const f1 = stepOffset(ph, -4, 9);
    const f2 = stepOffset(ph == null ? null : ph + HALF_TURN, 4, 9);
    const olive = ["#233c22", "#3f6236", "#6e9454"];
    const wingDark = ["#1e4e34", "#32764a", "#66b876"];
    const wingLit = ["#26623e", "#42945a", "#88d48c"];

    const drawSickle = (x, y, rot, flip) => {
      c.save();
      c.translate(x, y);
      c.rotate(rot);
      c.scale(flip, 1);
      if (a > 0.02) glow(c, 12, -16, 18 + 8 * a, "#b6ff8a", 0.32 + 0.45 * a);
      outlinedRibbon(c, [0, 8, 0, -10], [2.4, 2.4], "#5b3a22", 1.1);
      // Oversized curved storm sickle blade
      shape(
        c,
        [-2, -9, -1, -18, 6, -25, 16, -26, 24, -20, 27, -12, 20, -17, 13, -18, 7, -15, 2.5, -10],
        "#eef6dc",
        0.95,
        "#3c5a38",
      );
      ribbon(c, [1, -11, 7, -20, 16, -22, 23, -17], 2.0, "#a6cf82", 8);
      if (a > 0.05) ribbon(c, [0, -14, 8, -23, 19, -23, 26, -14], 2.2 * a, "#eeff9e", 8);
      oval(c, 0, -9.5, 2.6, 2.6, EDGE_INK);
      oval(c, 0, -9.5, 1.9, 1.9, GOLD[1]);
      c.restore();
    };

    c.save();
    c.translate(0, bounce * 0.6);

    // Folded green glider wings strapped behind back (flaring slightly on attack)
    const spread = sw * 1.8 + 8 * a;
    clothShape(
      c,
      [-4, -60, -24 - spread, -74 - 4 * a, -32 - spread, -58, -22 - spread * 0.6, -54, -20 - spread * 0.5, -46, -12, -48, -4, -46],
      wingDark,
      [
        [[-5, -57, -30 - spread, -58], 2.0, 2],
        [[-5, -53, -19 - spread * 0.5, -47], 1.8, 2],
      ],
      1,
    );
    clothShape(
      c,
      [-4, -52, -23 - spread, -56, -29 - spread, -43, -20 - spread * 0.6, -40, -18 - spread * 0.5, -33, -10, -36, -3, -38],
      wingLit,
      [
        [[-5, -49, -27 - spread, -43], 2.0, 2],
        [[-5, -45, -17 - spread * 0.5, -34], 1.8, 2],
      ],
      1,
    );
    ribbon(c, [-5, -58, -29 - spread, -60], 1.3, GOLD[1], 6);
    ribbon(c, [-5, -50, -26 - spread, -44], 1.3, GOLD[1], 6);

    // Boots & khaki adventurer pants
    if (f1) {
      paintArm(c, -4, -28, f1[0], f1[1], 7.4, "#57492f", "#7a4b26", 2, f1[2], 1.05);
      paintArm(c, 4, -28, f2[0], f2[1], 7.8, "#6b5a38", "#8e582e", 2, f2[2], 1.05);
    } else {
      paintArm(c, -4, -28, -11, -bounce * 0.6, 7.4, "#57492f", "#7a4b26", 3, 0.1, 1.05);
      paintArm(c, 4, -28, 10, -bounce * 0.6, 7.8, "#6b5a38", "#8e582e", 3, 0, 1.05);
    }

    // Back arm + left storm sickle
    drawSickle(-15 - lunge * 0.2, -41 + sw * 0.8, -0.55 - 0.35 * a, -1);
    outlinedRibbon(c, [-8, -54, -14, -47, -15 - lunge * 0.2, -41 + sw * 0.8], [5.8, 4.0], "#3f6236");
    oval(c, -15 - lunge * 0.2, -41 + sw * 0.8, 2.6, 2.5, "#5b3a22");

    // Utility shorts hem & olive-green bomber jacket
    clothShape(c, [-9, -35, -11, -22, -4, -20, 1, -26, 6, -20, 11, -23, 9, -35], ["#463924", "#6b5a38", "#948054"], [], 0.9);
    clothShape(
      c,
      [-9, -58, -11, -46, -10, -34, 0, -31, 10, -34, 11, -46, 9, -58, 0, -61],
      olive,
      [
        [[-7, -54, -8, -35], 4, 2],
        [[7, -54, 8, -35], 4, 0],
      ],
      1,
    );
    // Cream placket & cross-strap
    shape(c, [-2.4, -59, 3.6, -59, 3.2, -33, -2, -33], "#efe2bd", 0.6);
    ribbon(c, [-8, -56, 8, -37], 2.8, "#5b3a22", 6);
    oval(c, 1, -46, 2.6, 2.6, EDGE_INK);
    oval(c, 1, -46, 1.9, 1.9, GOLD[1]);

    // Front arm + right storm sickle
    drawSickle(17 + lunge, -43 - sw * 0.8, 0.38 + 0.45 * a, 1);
    outlinedRibbon(c, [8, -54, 14, -48, 17 + lunge, -43 - sw * 0.8], [5.8, 4.0], "#3f6236");
    oval(c, 17 + lunge, -43 - sw * 0.8, 2.6, 2.5, "#5b3a22");

    // Fluffy cream shearling collar
    clothShape(
      c,
      [-11, -56, -9, -63, -4, -60, 1, -63, 6, -60, 11, -63, 11, -55, 5, -52, 0, -55, -5, -52],
      ["#a89060", "#efe2bd", "#fffcf0"],
      [[[-6, -59, 6, -58], 3, 2]],
      0.95,
    );

    // Head with cheerful energetic grin
    paintFigureHead(c, 1, -70, 8.8, "#e0af84", {
      sh: "#965c44",
      ec: "#1eb89c",
      bc: "#486620",
      m: 0,
      w: 1.0,
      l: 0.98,
      bl: "#e56c58",
    });
    shape(c, [3.2, -65.4, 5.8, -65.2, 8.2, -66.4, 7.0, -63.4, 4.6, -63.2], "#7c3234", 0.65);
    ribbon(c, [3.6, -65.1, 7.6, -65.8], 1.1, "#fff", 3);

    // Spiky lime-gold windswept hair
    shape(
      c,
      [-7, -65, -11, -72, -8, -80, 1, -83, 9, -80, 11, -73, 7, -76, 1, -75, -3, -71, -4, -64],
      ZEPH_HAIR[2],
      0.7,
      mixColor(ZEPH_HAIR[0], EDGE_INK, 0.3),
    );
    paintHairFlow(
      c,
      [
        [-3, -78, -11, -80, -17 + sw, -77, 6.2],
        [-2, -81, -8, -87, -14 + sw, -87, 6.4],
        [1, -82, 0, -90, 4, -93, 6.2],
        [4, -81, 10, -86, 15, -84, 5.5],
        [-4, -73, -10, -70, -14 + sw, -66, 5.0],
      ],
      ZEPH_HAIR,
    );

    // Brass & cyan-glass aviator goggles perched on forehead
    ribbon(c, [-8.5, -75.5, 1, -79.2, 10.2, -75.8], 2.8, "#5b3a22", 8);
    [
      [1.2, -77.6, 3.6],
      [7.8, -76.8, 3.0],
    ].forEach(([gx, gy, gr]) => {
      oval(c, gx, gy, gr, gr * 0.92, EDGE_INK);
      oval(c, gx, gy, gr - 0.7, gr * 0.92 - 0.7, GOLD[1]);
      oval(c, gx, gy, gr - 1.5, gr * 0.92 - 1.5, "#6ae6d6");
      oval(c, gx - 0.6, gy - 0.6, 0.9, 0.8, "#ffffff");
    });
    c.restore();
  },

  vex(c, { t, ph, a = 0 }) {
    const sw = sine(2.0 * t);
    const sw2 = sine(2.5 * t + 1.1);
    const hover = ph == null ? -2.0 - 1.5 * sine(1.8 * t) : -0.8 * Math.abs(sine(ph));
    const thrust = 10 * a;
    const f1 = stepOffset(ph, -4, 8);
    const f2 = stepOffset(ph == null ? null : ph + HALF_TURN, 4, 8);

    c.save();
    c.translate(0, hover);

    // Floating rainbow crystal pinions behind back
    c.save();
    c.translate(-8, -56 + sw * 1.2);
    glow(c, -14, -8, 20 + 10 * a, "#e879f9", 0.28 + 0.38 * a);
    paintCrystal(c, -3, -6, 5.5, 27 + 4 * a, -0.78 + sw * 0.04, PRISM_PINK);
    paintCrystal(c, -6, 2, 5.2, 26 + 4 * a, -1.24 + sw2 * 0.04, PRISM_CYAN);
    paintCrystal(c, -3, 10, 4.6, 22 + 3 * a, -1.68 + sw * 0.05, PRISM_GOLD);
    c.restore();

    // Split-tone violet & teal duelist coat-tail flaring behind
    clothShape(
      c,
      [-6, -42, -12, -26, -22 + sw * 2, -9, -12 + sw, -14, -6 + sw * 0.5, -8, 1, -24, 3, -40],
      ["#461262", "#7a1f96", "#b858d6"],
      [[[-8, -36, -16 + sw * 1.4, -13], 5, 2]],
      1,
    );
    clothShape(
      c,
      [-4, -38, -8, -24, -12 + sw, -12, -5 + sw * 0.5, -14, 0, -28],
      ["#145c78", "#2094b8", "#6fd2ff"],
      [],
      0.8,
    );
    ribbon(c, [-21 + sw * 2, -10.5, -12 + sw, -15, -6 + sw * 0.5, -9.5], 1.5, GOLD[1], 8);

    // Legs & heeled duelist boots with cyan cuffs
    if (f1) {
      paintArm(c, -3, -31, f1[0], f1[1], 6.4, "#2d1b4e", "#5a2a8e", 2, f1[2], 1.02);
      paintArm(c, 3, -31, f2[0], f2[1], 6.8, "#3a2364", "#6e34a8", 2, f2[2], 1.02);
    } else {
      paintArm(c, -3, -31, -9, -hover * 0.4, 6.4, "#2d1b4e", "#5a2a8e", 2, 0.14, 1.02);
      paintArm(c, 3, -31, 9, -hover * 0.4, 6.8, "#3a2364", "#6e34a8", 3, 0.06, 1.02);
    }

    // Front right coat-tail flap
    clothShape(c, [4, -38, 13, -18, 7, -21, 2, -15, -1, -32], ["#461262", "#7a1f96", "#b858d6"], [], 0.9);
    ribbon(c, [12, -19.5, 7, -22, 2, -16.5], 1.3, GOLD[1], 6);

    // Split duelist bodice (indigo left / amethyst right) + prism brooch
    clothShape(c, [-8, -62, -9, -48, -7, -36, 0, -34, 1, -63], ["#2a1454", "#4b2387", "#8458c4"], [], 0.95);
    clothShape(c, [0, -63, 0, -34, 8, -36, 9, -48, 8, -62], ["#581a7a", "#8f2fb4", "#d074ec"], [], 0.95);
    strokeSpline(c, [-5, -61, 1, -51, 6, -61], "#ffd9fb", 1.2);
    ribbon(c, [-8, -37, 0, -35, 8, -37], 3.0, "#1f1238", 6);
    paintGem(c, 1, -52, 2.6, 3.5, "#6a2896", "#ff9df0", "#ffffff");
    paintGem(c, 1, -36, 2.0, 2.2, "#186ea8", "#6fd2ff", "#ffffff");

    // Back arm
    outlinedRibbon(c, [-7, -58, -13, -49, -10, -40], [5.2, 3.6], "#4b2387");
    ribbon(c, [-11.5, -43, -10, -40], 4.2, "#7be3ff", 3);
    oval(c, -9.5, -38.5, 2.3, 2.2, "#f0e2f0");

    // Prismatic Lance held diagonally forward (thrusts & shines on attack!)
    c.save();
    c.translate(10 + thrust, -46 + sw * 0.7);
    c.rotate(1.06 - 0.14 * a);
    outlinedRibbon(c, [0, 28, 0, -14], [2.0, 2.2], "#d8c8f2", 1.1);
    shape(c, [-7.5, -14, 0, -19, 7.5, -14, 3, -10, -3, -10], GOLD[1], 0.85);
    // Multi-faceted prismatic crystal lance blade
    const blade = [-5.2, -16, -3.8, -35, 0, -52, 3.8, -35, 5.2, -16, 0, -13];
    shape(c, blade, "#fbd2ff", 0.9, "#6a2896");
    fillPoly(c, [0, -51, 3.6, -35, 4.9, -16, 0, -24], "#6fd2ff");
    fillPoly(c, [0, -51, -3.6, -35, 0, -24], "#ff8bea");
    fillPoly(c, [-4.9, -16, 0, -24, 4.9, -16, 0, -13.5], "#ffe07a");
    strokeSpline(c, [0, -51, 0, -24, -4.8, -16], "#ffffff", 0.9);
    strokeSpline(c, [0, -24, 4.8, -16], "#ffffff", 0.9);
    glow(c, 0, -34, 16 + 12 * a, "#e879f9", 0.34 + 0.45 * a);
    glow(c, 0, -48, 10 + 8 * a, "#7be3ff", 0.42 + 0.4 * a);
    if (a > 0.05) sparkle(c, 0, -52, 4.4 * a, "#ffffff");
    c.restore();

    // Front arm gripping lance
    outlinedRibbon(c, [7, -58, 13, -51, 11 + thrust * 0.5, -47 + sw * 0.5], [5.2, 3.6], "#8f2fb4");
    ribbon(c, [12, -49, 11 + thrust * 0.5, -47 + sw * 0.5], 4.2, "#ffe07a", 3);
    oval(c, 11 + thrust * 0.5, -46.5 + sw * 0.5, 2.3, 2.2, "#f0e2f0");

    // Crystal shoulder guard on back shoulder
    paintCrystal(c, -10, -58, 4.2, 14, -0.58, PRISM_PINK);
    paintCrystal(c, -6, -60, 3.4, 11, -0.18, PRISM_CYAN);

    // Neck & head
    shape(c, [-2.6, -69, -2.6, -62, 2.6, -61, 4, -68], "#e4d2e8", 0.65);
    paintFigureHead(c, 1, -75, 8.6, "#f0e2f0", {
      sh: "#9c78b0",
      ec: "#e046f0",
      bc: "#6a2f9e",
      b: 1.0,
      sk: 0.14,
      sm: 0.02,
      w: 0.94,
      l: 1.06,
      bl: "#e084c4",
    });

    // Asymmetric two-tone bob (amethyst main + electric-cyan front/side lock)
    shape(
      c,
      [-7, -69, -10, -77, -6, -85, 2, -87, 9, -83, 10, -76, 6, -80, 0, -78, -3, -73, -5, -66],
      VEX_HAIR[2],
      0.7,
      mixColor(VEX_HAIR[0], EDGE_INK, 0.3),
    );
    paintHairFlow(
      c,
      [
        [1, -85, -5, -79, -7, -71, -9, -63, 5.8],
        [4, -85, 8.5, -80, 8, -74, 9.5, -68, 3.6],
      ],
      VEX_HAIR,
    );
    // Electric-cyan accent lock contrasting against the violet bob
    paintHairFlow(c, [[-2, -81, -7, -74, -8, -66, -11, -60, 5.2]], VEX_CYAN);
    ribbon(c, [-5, -82, 0, -85.5, 5, -85], 1.4, VEX_HAIR[3], 5);

    // Three floating prismatic crystal crown shards hovering above her head
    paintCrystal(c, -4.5, -86 + sw * 0.4, 2.8, 10.5, -0.36, PRISM_CYAN);
    paintCrystal(c, 2.0, -88 - sw * 0.4, 3.2, 12.5, 0.08, PRISM_PINK);
    paintCrystal(c, 8.2, -85 + sw2 * 0.4, 2.7, 10.0, 0.44, PRISM_GOLD);
    sparkle(c, 2.0, -101, 2.2 + 0.5 * sine(3 * t), "#ffffff");
    c.restore();
  },
};

const HERO_ELEMENT = {
  tessa: "earth",
  kael: "water",
  ignis: "fire",
  zeph: "wind",
  vex: "prism",
};

const HERO_HEIGHT = {
  tessa: 100,
  kael: 98,
  ignis: 104,
  zeph: 90,
  vex: 96,
};

export const ACT1_HERO_PACK = { FACE, FIG, HERO_ELEMENT, HERO_HEIGHT };
