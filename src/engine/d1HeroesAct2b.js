// D1 Crisp Botanical — Act II Heroes Part B (Corvus, Ashara, Zephyra, Nyx)
// Painted in the exact watercolor/gouache style of the D1 starter heroes.
import { D1_KIT } from "./d1Art.js";

const {
  TAU,
  HALF_TURN,
  INK,
  EDGE_INK,
  GOLD,
  sine,
  cosine,
  lerp,
  clamp,
  seededRandom,
  mixColor,
  rgba,
  traceSpline,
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
  feather,
  clothShape,
  paintPanelShape,
  paintLock,
  paintLockGroup,
  paintHairFlow,
  paintCrystal,
  paintPortraitSky,
  paintPortraitNeck,
  paintPortraitEye,
  paintFigureHead,
  paintArm,
  stepOffset,
} = D1_KIT;

// Hair & signature material ramps
const CORVUS_HAIR = ["#0e1b38", "#1e3766", "#3e649c", "#88b8e0"];
const CORVUS_COAT = ["#0c1d3a", "#173564", "#34629a"];
const CORVUS_TEAL = ["#0f5064", "#1b8098", "#6fd0e2"];
const CORVUS_PLUME = ["#14629a", "#4fc8f6", "#d6f7ff"];

const ASHARA_OBS = ["#140f1d", "#261e32", "#473958", "#74618a"];
const ASHARA_OBS_CLOTH = ["#140f1d", "#261e32", "#4b3c5e"];
const ASHARA_CRIMSON = ["#5c1118", "#9c1f24", "#dd463a"];
const ASHARA_HAIR = ["#161020", "#2a1e38", "#4f3b66", "#8c72a8"];

const ZEPHYRA_HAIR = ["#4e9684", "#8cd6c2", "#ccf5e6", "#ffffff"];
const ZEPHYRA_TEAL = ["#0f4c48", "#18786d", "#45b8a4"];
const ZEPHYRA_SILVER = ["#5a7a88", "#a8c4ce", "#dceef4", "#ffffff"];
const ZEPHYRA_SILVER_CLOTH = ["#5e7e8c", "#b6d0d8", "#eff9fc"];

const NYX_HAIR = ["#191030", "#32215c", "#6545a8", "#b292f2"];
const NYX_ROBE = ["#120e28", "#231b4c", "#49378a"];
const PRISM_COLS = ["#6fe3ff", "#ff8bf0", "#ffd86b", "#86efac", "#b79bff"];

// Small shared helpers for crisp botanical gems & facets
const paintGem = (c, x, y, rx, ry, col, darkCol, lightCol = "#ffffff") => {
  const pts = [x, y - ry, x + rx, y, x, y + ry, x - rx, y];
  fillPoly(c, [x, y - ry - 0.8, x + rx + 0.8, y, x, y + ry + 0.8, x - rx - 0.8, y], rgba(mixColor(darkCol, EDGE_INK, 0.35), 0.85));
  fillPoly(c, pts, col);
  fillPoly(c, [x, y - ry, x, y, x - rx, y], rgba(lightCol, 0.45));
  fillPoly(c, [x, y + ry, x + rx, y, x, y], rgba(darkCol, 0.45));
  oval(c, x - rx * 0.28, y - ry * 0.3, Math.max(0.6, rx * 0.28), Math.max(0.6, ry * 0.26), rgba(lightCol, 0.92));
};

const paintPrismOctahedron = (c, x, y, rx, ry) => {
  fillPoly(c, [x, y - ry - 1, x + rx + 1, y, x, y + ry + 1, x - rx - 1, y], rgba("#321f5e", 0.72));
  fillPoly(c, [x, y - ry, x - rx, y, x, y], "#6fe3ff");
  fillPoly(c, [x, y - ry, x + rx, y, x, y], "#ff8bf0");
  fillPoly(c, [x - rx, y, x, y + ry, x, y], "#86efac");
  fillPoly(c, [x + rx, y, x, y + ry, x, y], "#ffd86b");
  c.save();
  c.strokeStyle = rgba("#ffffff", 0.88);
  c.lineWidth = 0.85;
  c.beginPath();
  c.moveTo(x, y - ry);
  c.lineTo(x, y + ry);
  c.moveTo(x - rx, y);
  c.lineTo(x + rx, y);
  c.stroke();
  c.restore();
  oval(c, x - rx * 0.22, y - ry * 0.25, rx * 0.22, ry * 0.18, "#ffffff");
};

const paintPrismHalo = (c, cx, cy, rx, ry, shardScale = 1, glowAlpha = 0.24) => {
  const ring = [
    [cx, cy - ry],
    [cx + rx * 0.92, cy - ry * 0.42],
    [cx + rx * 0.78, cy + ry * 0.56],
    [cx, cy + ry * 0.88],
    [cx - rx * 0.78, cy + ry * 0.56],
    [cx - rx * 0.92, cy - ry * 0.42],
  ];
  glow(c, cx, cy - ry * 0.12, rx * 1.15, "#d884ff", glowAlpha);
  glow(c, cx + rx * 0.35, cy - ry * 0.25, rx * 0.75, "#6fe3ff", glowAlpha * 0.85);
  c.save();
  c.beginPath();
  ring.forEach(([px, py], i) => (i ? c.lineTo(px, py) : c.moveTo(px, py)));
  c.closePath();
  c.strokeStyle = rgba(EDGE_INK, 0.75);
  c.lineWidth = 2.8 * shardScale;
  c.stroke();
  c.strokeStyle = GOLD[1];
  c.lineWidth = 1.55 * shardScale;
  c.stroke();
  c.strokeStyle = rgba("#fff6dc", 0.85);
  c.lineWidth = 0.6 * shardScale;
  c.stroke();
  // Subtle inner astral triangle filigree
  c.beginPath();
  c.moveTo(ring[0][0], ring[0][1] + 2);
  c.lineTo(ring[2][0] - 2, ring[2][1] - 1);
  c.lineTo(ring[4][0] + 2, ring[4][1] - 1);
  c.closePath();
  c.strokeStyle = rgba("#e4d2ff", 0.42);
  c.lineWidth = 0.8 * shardScale;
  c.stroke();
  c.restore();

  const shards = [
    [ring[0][0], ring[0][1], PRISM_COLS[0], 0],
    [ring[1][0], ring[1][1], PRISM_COLS[1], 0.85],
    [ring[2][0], ring[2][1], PRISM_COLS[2], 2.15],
    [ring[4][0], ring[4][1], PRISM_COLS[3], -2.15],
    [ring[5][0], ring[5][1], PRISM_COLS[4], -0.85],
  ];
  for (const [sx, sy, col, rot] of shards) {
    c.save();
    c.translate(sx, sy);
    c.rotate(rot);
    paintCrystal(c, 0, 2.2 * shardScale, 2.6 * shardScale, 6.2 * shardScale, 0, [
      mixColor(col, "#321c5e", 0.55),
      col,
      mixColor(col, "#ffffff", 0.45),
      "#ffffff",
    ]);
    c.restore();
  }
};

// ============================================================================
// PORTRAITS (FACE) — 126x136 canvas, cropped around [16, 12, 94]
// ============================================================================
const FACE = {
  corvus: {
    piv: [63, 100],
    tilt: -0.045,
    bg(c, a, rng) {
      paintPortraitSky(c, ["#1c3050", "#3a648a", "#92bac6"], rng, 24);
      // Stormy twilight clouds & moonlit break
      softSpot(c, 96, 28, 22, 16, "#d9f3ff", 0.35);
      for (let i = 0; i < 6; i++) {
        blob(c, rng.r(8, 118), rng.r(14, 54), rng.r(14, 28), rng.r(5, 11), rng, rgba(rng.pick(["#1a2d4c", "#4b799c", "#b8dce8"]), 0.36), 0.24);
      }
      // Rolling ocean horizon
      shape(c, [-10, 86, 24, 81, 62, 87, 98, 80, 136, 85, 136, 146, -10, 146], "#183e5e", 0);
      for (let i = 0; i < 16; i++) {
        const wx = rng.r(-6, 114);
        const wy = rng.r(86, 132);
        ribbon(c, [wx, wy, wx + 10, wy - 2.2, wx + rng.r(18, 30), wy], 1.6, rgba(rng.pick(["#8be2f6", "#0e2844", "#dcf9ff"]), 0.48), 6);
      }
      // Diagonal sea-spray glints
      for (let i = 0; i < 7; i++) {
        const sx = rng.r(10, 118);
        const sy = rng.r(10, 74);
        ribbon(c, [sx, sy, sx - 6, sy + 9], 0.8, rgba("#d2f4ff", 0.32), 4);
      }
    },
    back(c, a, rng) {
      // Back sweep of tricorne brim & feather plume tail
      paintPanelShape(c, [14, 43, 30, 34, 63, 28, 96, 34, 112, 44, 102, 54, 63, 48, 24, 54], ["#0a152e", "#12264a", "#26487a", "#527eb4"], [
        [[20, 44, 63, 34, 106, 44], 6, 0, 0.75],
      ]);
      feather(c, 34, 34, 34, -2.52, CORVUS_PLUME, 0.25);
      // Tousled navy back hair
      paintPanelShape(c, [63, 30, 42, 34, 33, 48, 30, 68, 33, 86, 44, 98, 82, 98, 93, 86, 96, 68, 93, 48, 84, 34], CORVUS_HAIR, [
        [[37, 48, 33, 74, 38, 94], 7, 2, 0.45],
        [[89, 48, 93, 74, 88, 94], 10, 0, 0.8],
      ]);
    },
    body(c, a, rng) {
      // Weathered bronze neck
      const neck = [54, 84, 53, 104, 46, 114, 63, 126, 80, 114, 73, 104, 72, 84];
      shape(c, neck, "#ca9572", 0);
      clipToShape(c, neck, () => {
        softSpot(c, 65, 92, 22, 15, "#7c4534", 0.95);
        softSpot(c, 72, 108, 12, 16, "#854c3a", 0.6);
      });
      strokeSpline(c, [54, 92, 53, 104, 47, 113], rgba(EDGE_INK, 0.4), 0.65);
      strokeSpline(c, [72, 92, 73, 104, 79, 113], rgba(EDGE_INK, 0.4), 0.65);

      // Cream sea-shirt / cravat V-inset
      clothShape(c, [46, 108, 56, 116, 63, 130, 71, 116, 80, 108, 88, 142, 38, 142], ["#bfa994", "#eef6fa", "#ffffff"], [
        [[56, 116, 60, 140], 4, 0],
        [[70, 116, 67, 140], 4, 0],
      ]);

      // Broad navy corsair coat shoulders
      clothShape(c, [4, 142, 10, 120, 26, 110, 48, 104, 57, 122, 55, 142], CORVUS_COAT, [
        [[26, 114, 18, 142], 9, 2],
        [[46, 110, 44, 142], 7, 0],
      ]);
      clothShape(c, [122, 142, 116, 120, 100, 110, 78, 104, 69, 122, 71, 142], CORVUS_COAT, [
        [[98, 114, 106, 142], 10, 0],
        [[80, 112, 82, 142], 6, 2],
      ]);

      // High upturned corsair coat lapels & collar
      clothShape(c, [34, 114, 30, 96, 36, 84, 46, 86, 52, 104, 59, 120, 48, 124], CORVUS_COAT, [
        [[36, 90, 40, 114], 4, 2],
        [[48, 102, 54, 120], 4, 0],
      ]);
      clothShape(c, [92, 114, 96, 96, 90, 84, 80, 86, 74, 104, 67, 120, 78, 124], CORVUS_COAT, [
        [[90, 90, 86, 114], 5, 0],
        [[78, 102, 72, 120], 3.5, 2],
      ]);
      // Gold lapel edging & brass coat buttons
      [
        [34, 96, 37, 86, 46, 88, 53, 106, 58, 122],
        [92, 96, 89, 86, 80, 88, 73, 106, 68, 122],
      ].forEach((pts) => {
        ribbon(c, pts, 2.5, GOLD[0], 10);
        ribbon(c, pts, 1.4, GOLD[2], 10);
      });
      [
        [45, 128],
        [81, 128],
      ].forEach(([bx, by]) => {
        oval(c, bx, by, 2.3, 2.3, GOLD[0]);
        oval(c, bx - 0.3, by - 0.4, 1.5, 1.5, GOLD[2]);
      });

      // Harpoon bandolier across chest with glowing cyan harpoon darts
      outlinedRibbon(c, [24, 114, 54, 124, 94, 138], [4.4, 4.6], "#543422", 1.1);
      ribbon(c, [26, 113.2, 54, 123, 92, 136.8], 1.2, "#9a6642", 8);
      for (const [hx, hy] of [
        [38, 118.5],
        [52, 123.5],
        [67, 128.5],
      ]) {
        ribbon(c, [hx - 4, hy + 6, hx + 4.8, hy - 6.8], 1.8, "#c2f2ff", 5);
        glow(c, hx + 4.8, hy - 6.8, 6.5, "#38bdf8", 0.5);
        paintGem(c, hx + 4.8, hy - 6.8, 2.2, 2.9, "#38bdf8", "#125c92");
      }
    },
    head(c, a, shut) {
      const sh = "#8c523c";
      // Ears
      [
        [39, 1],
        [87, -1],
      ].forEach(([ex, dir]) => {
        shape(c, [ex + 3 * dir, 60, ex - 2 * dir, 58, ex - 3.2 * dir, 65, ex - 0.8 * dir, 73, ex + 3 * dir, 75], "#d6a07c", 0.6, rgba(sh, 0.45));
        ribbon(c, [ex + 1.4 * dir, 62, ex - 1 * dir, 66, ex + 1.4 * dir, 70], 0.9, rgba(sh, 0.72), 4);
      });
      paintPortraitNeck(c, {
        cx: 63,
        o: [63, 30, 47, 34, 41, 48, 40.5, 63, 43, 76, 49.5, 88, 57.5, 95.5, 68.5, 95.5, 76.5, 88, 83, 76, 85.5, 63, 85, 48, 79, 34],
        skin: "#d8a682",
        sh,
        li: "#f5cfa8",
        bl: "#c86a50",
        by: 75,
        ba: 0.28,
        br: 9,
      });
      // Cheekbone sculpt & subtle weathered shadow
      softSpot(c, 47, 77, 6.5, 4, sh, 0.36, 0.6);
      softSpot(c, 79, 77, 7.5, 4.8, sh, 0.54, -0.7);
      // Sharp storm-cyan eyes
      const eyeOpts = { col: "#28a6dc", w: 6.1, h: 4.8, ir: 3.3, tilt: 0.12, lid: 1.9, lo: 0.68, gy: 0.05, lash: 1.1, shut };
      paintPortraitEye(c, 52.2, 65.4, -1, { ...eyeOpts, gx: 0.2 });
      paintPortraitEye(c, 74, 65.2, 1, { ...eyeOpts, gx: 0.2 });
      // Expressive cocked navy eyebrows
      ribbon(c, [44.2, 57.2, 50.5, 55.2, 59, 58.6], [2.4, 1.8], "#102040", 8);
      ribbon(c, [82.6, 55.2, 76, 53.6, 67.6, 58], [2.5, 1.8], "#102040", 8);
      // Sculpted nose
      softSpot(c, 66.8, 71.2, 2.7, 7.8, sh, 0.48);
      softSpot(c, 63.2, 78.2, 5.2, 2.1, sh, 0.78);
      softSpot(c, 62.2, 72.6, 2.1, 6.6, "#ffe0bc", 0.78);
      ribbon(c, [60.6, 77.6, 63.2, 78.5, 65.8, 77.4], 0.65, rgba("#6e3928", 0.48), 6);
      // Confident roguish smirk
      ribbon(c, [55.8, 85.4, 60.4, 86.2, 65.6, 85.8, 70.6, 84.2, 74.2, 81.8], 1.05, rgba("#622c24", 0.8), 10);
      shape(c, [58.2, 86.2, 63.6, 86.4, 69.4, 84.8, 66.4, 88.8, 61.2, 88.6], rgba("#b56a58", 0.62), 0);
      softSpot(c, 64.2, 87.6, 3.6, 1.1, "#f6c7a8", 0.55);
      softSpot(c, 75.6, 80.8, 2.6, 2.6, sh, 0.52);
      softSpot(c, 63.2, 92, 5.5, 1.8, sh, 0.48);
    },
    front(c, a, rng) {
      const h = CORVUS_HAIR;
      // Tousled navy hair sweeping out from under the tricorne brim
      paintPanelShape(c, [44, 38, 36, 48, 35, 64, 39, 72, 43, 58, 49, 48, 60, 44, 72, 46, 81, 56, 86, 70, 91, 62, 90, 46, 82, 36], h, [
        [[46, 42, 40, 56, 38, 66], 3.4, 2, 0.75],
        [[78, 42, 86, 54, 88, 64], 4.4, 0, 0.75],
      ]);
      paintLockGroup(
        c,
        [
          [56, 38, 48, 46, 44, 56, 41, 65, 8.5],
          [62, 38, 56, 48, 54, 56, 50, 62, 6.8],
          [66, 38, 72, 47, 77, 55, 81, 63, 7.6],
          [42, 46, 36, 58, 38, 72, 34, 84, 7.5],
          [84, 46, 90, 58, 88, 72, 92, 84, 7.5],
          [70, 39, 64, 48, 63, 55, 67, 59, 5.2],
        ],
        h,
      );
    },
    top(c, a, rng) {
      // Sweeping cyan plume arching from left side of tricorne
      feather(c, 42, 31, 36, -2.75, CORVUS_PLUME, 0.27);
      feather(c, 44, 34, 26, -2.28, ["#14629a", "#7ee0ff", "#effdff"], 0.22);

      // Tricorne crown
      clothShape(c, [36, 38, 39, 22, 52, 15, 65, 14, 79, 18, 88, 28, 89, 39, 63, 33], CORVUS_COAT, [
        [[48, 18, 44, 34], 6, 2],
        [[76, 20, 81, 36], 8, 0],
      ]);

      // Iconic rolled tricorne brim
      clothShape(c, [14, 43, 28, 34, 48, 30, 64, 29, 82, 31, 100, 35, 112, 43, 98, 46, 80, 41, 63, 40, 45, 41, 26, 46], ["#0a152e", "#132952", "#2c548a"], [
        [[24, 41, 52, 34, 84, 35], 3.8, 2],
        [[70, 38, 96, 41, 108, 43], 5, 0],
      ]);
      // Gold trim along the brim edge
      ribbon(c, [16, 43, 34, 35, 63, 30.8, 92, 35, 110, 42.8], 2.7, GOLD[0], 14);
      ribbon(c, [16.5, 42.6, 34, 34.6, 63, 30.4, 92, 34.6, 109.5, 42.4], 1.5, GOLD[2], 14);

      // Glowing cyan tidal brooch on crown front
      glow(c, 64, 27, 11, "#38bdf8", 0.45);
      oval(c, 64, 27, 5.2, 6, GOLD[0]);
      oval(c, 64, 27, 4.3, 5.1, GOLD[1]);
      paintGem(c, 64, 27, 3.1, 4.2, "#38bdf8", "#125c92");
      sparkle(c, 62.6, 24.4, 2.2, "#ffffff");
    },
  },

  ashara: {
    piv: [63, 100],
    tilt: 0.055,
    bg(c, a, rng) {
      paintPortraitSky(c, ["#1a1122", "#471e2b", "#9b3a26"], rng, 22);
      softSpot(c, 64, 112, 56, 34, "#ff6a1f", 0.34);
      for (let i = 0; i < 9; i++) {
        const ex = rng.r(4, 122);
        const ey = rng.r(78, 136);
        ribbon(c, [ex, ey + 12, ex + rng.r(-8, 8), ey - 10, ex + rng.r(-6, 6), ey - rng.r(24, 44)], [rng.r(3.5, 7), 0.3], rgba(rng.pick(["#ff6a1f", "#d93224", "#ffc85c"]), 0.38), 7);
      }
      for (let i = 0; i < 16; i++) {
        oval(c, rng.r(6, 120), rng.r(10, 116), rng.r(0.8, 1.8), rng.r(0.8, 1.8), rgba(rng.pick(["#ffd36b", "#ff7a1f", "#fff2c2"]), rng.r(0.55, 0.95)));
      }
    },
    back(c, a, rng) {
      const cowlBack = ["#171122", "#2c223c", "#4f3e68", "#7e689c"];
      // Pointed assassin hood back silhouette & trailing shroud with volume
      paintPanelShape(c, [63, 10, 44, 18, 30, 36, 24, 62, 24, 90, 20, 118, 106, 118, 102, 90, 102, 62, 96, 36, 82, 18], cowlBack, [
        [[46, 20, 32, 48, 28, 92], 9, 2, 0.65],
        [[80, 20, 94, 48, 98, 92], 12, 0, 0.85],
        [[56, 16, 40, 34, 32, 62], 5, 3, 0.35],
      ]);
      // Deep shadow inside cowl opening
      shape(c, [63, 28, 44, 34, 36, 52, 36, 78, 46, 98, 80, 98, 90, 78, 90, 52, 82, 34], "#120c18", 0);
    },
    body(c, a, rng) {
      // Sleek dark obsidian assassin shoulders & armored collar
      clothShape(c, [4, 142, 12, 118, 30, 106, 52, 100, 74, 100, 96, 106, 114, 118, 122, 142], ASHARA_OBS_CLOTH, [
        [[28, 110, 20, 142], 9, 2],
        [[50, 106, 48, 142], 7, 0],
        [[94, 110, 102, 142], 10, 0],
      ]);
      // Layered crimson assassin scarf/shroud wraps across collarbone
      clothShape(c, [24, 114, 44, 102, 63, 108, 82, 102, 102, 114, 92, 126, 63, 122, 34, 126], ASHARA_CRIMSON, [
        [[34, 112, 63, 118, 92, 112], 4.5, 0],
        [[42, 106, 63, 112, 84, 106], 2.5, 2],
      ]);
      // Sculpted obsidian pauldrons with glowing molten seams
      for (const dir of [-1, 1]) {
        const px = 63 + dir * 38;
        paintPanelShape(
          c,
          [px - dir * 16, 128, px - dir * 14, 110, px + dir * 4, 106, px + dir * 20, 116, px + dir * 22, 134, px, 136],
          ASHARA_OBS,
          [
            [[px - dir * 10, 112, px + dir * 12, 118], 4, 2, 0.7],
            [[px, 122, px + dir * 18, 130], 5, 0, 0.75],
          ],
        );
        // Molten seam crack across pauldron
        glow(c, px + dir * 2, 120, 12, "#ff6a1f", 0.35);
        ribbon(c, [px - dir * 10, 117, px + dir * 2, 121, px + dir * 14, 118], 2.1, "#ff5a1f", 6);
        ribbon(c, [px - dir * 9, 117, px + dir * 2, 121, px + dir * 13, 118], 0.9, "#ffd972", 6);
      }
      // Molten chest V-seams & gold clasp
      glow(c, 63, 130, 16, "#ff6a1f", 0.4);
      ribbon(c, [46, 124, 63, 135, 80, 124], 2.3, "#ff5a1f", 8);
      ribbon(c, [47, 124, 63, 135, 79, 124], 1, "#ffe086", 8);
      paintGem(c, 63, 122, 3.2, 4.4, "#ff7a1f", "#7a1610", "#fff4c0");
    },
    head(c, a, shut) {
      const sh = "#76402e";
      const faceO = [63, 30, 48, 35, 42, 49, 41.5, 63, 44, 75, 50, 86, 58, 94.5, 68, 94.5, 76, 86, 82, 75, 84.5, 63, 84, 49, 78, 35];
      // Lower sk prevents default fuzzy forehead smudge; we paint a crisp cowl cast shadow below
      paintPortraitNeck(c, {
        cx: 63,
        o: faceO,
        skin: "#d8a27c",
        sh,
        li: "#f2c69c",
        bl: "#c85b42",
        by: 74,
        ba: 0.24,
        br: 8,
        sk: 0.44,
      });
      // Crisp-edged cast shadow clipped cleanly to face along the cowl opening contour
      clipToShape(c, faceO, () => {
        // Right cheekbone modeling to keep warm sculptural depth
        softSpot(c, 84, 68, 16, 26, sh, 0.46, 0.1);
        // Clean graphic cowl shadow hugging the arched opening (zero airbrush smudge!)
        shape(
          c,
          [38, 28, 88, 28, 87, 56, 82, 52, 77, 47, 69, 44, 63, 43, 57, 44, 49, 47, 44, 52, 39, 56],
          rgba("#3a1e28", 0.48),
          0,
        );
        // Tighter inner occlusion band right under the cowl lip
        shape(
          c,
          [38, 28, 88, 28, 86, 48, 79, 43, 70, 39.5, 63, 38.5, 56, 39.5, 47, 43, 40, 48],
          rgba("#1b0e1e", 0.42),
          0,
        );
      });
      // Intense glowing molten-amber eyes with dark lashes
      if (!shut) {
        glow(c, 52.4, 64.2, 10.5, "#ff7a1f", 0.36);
        glow(c, 73.8, 64.2, 10.5, "#ff7a1f", 0.36);
      }
      const eyeOpts = { col: "#ff861c", w: 6.4, h: 4.9, ir: 3.5, tilt: 0.2, lid: 2.3, lo: 0.64, gy: 0.05, lash: 2.2, shut };
      paintPortraitEye(c, 52.4, 64.2, -1, { ...eyeOpts, gx: 0.15 });
      paintPortraitEye(c, 73.8, 64.2, 1, { ...eyeOpts, gx: 0.15 });
      if (!shut) {
        // Subtle inner ember gleam in irises
        oval(c, 52.8, 65.4, 1.3, 0.9, rgba("#ffe47a", 0.72));
        oval(c, 74.2, 65.4, 1.3, 0.9, rgba("#ffe47a", 0.72));
      }
      // Sharp dark brows
      ribbon(c, [43.8, 55.2, 50.2, 54.4, 59, 59.2], [2.4, 1.8], "#1c1324", 8);
      ribbon(c, [82.6, 55.2, 76.2, 54.4, 67.4, 59.2], [2.4, 1.8], "#1c1324", 8);
      // Bridge of nose above half-mask
      softSpot(c, 62.4, 68.4, 1.8, 4.6, "#ffe0bc", 0.65);
      softSpot(c, 66.2, 69, 2.2, 4.6, sh, 0.45);
    },
    front(c, a, rng) {
      // Sculpted obsidian half-mask over lower face
      const mask = [42.5, 69.5, 53, 72.4, 63, 70.6, 73, 72.4, 83.5, 69.5, 81.5, 81, 75, 91.5, 63, 98, 51, 91.5, 44.5, 81];
      paintPanelShape(c, mask, ["#1c1528", "#312644", "#564470", "#826ca2"], [
        [[46, 73, 52, 86, 61, 95], 5.5, 2, 0.8],
        [[80, 73, 74, 86, 65, 95], 7, 0, 0.85],
        [[62.5, 72, 62.5, 95], 2.2, 3, 0.5],
      ]);
      // Crisp metallic upper mask rim
      ribbon(c, [43, 69.8, 53, 72.5, 63, 70.8, 73, 72.5, 83, 69.8], 1.5, "#7b6696", 10);
      // Glowing molten-orange V-rune etched on half-mask
      glow(c, 63, 84, 14, "#ff6a1f", 0.52);
      ribbon(c, [50.4, 78.6, 57.2, 84.4, 63, 89.2, 68.8, 84.4, 75.6, 78.6], 2.5, "#ff5a1f", 10);
      ribbon(c, [51.2, 78.8, 57.4, 84.3, 63, 88.8, 68.6, 84.3, 74.8, 78.8], 1.05, "#ffe488", 10);
      ribbon(c, [63, 89.2, 63, 94.4], 1.3, "#ff7a1f", 4);

      // Loose dark hair wisps escaping under cowl
      paintLockGroup(
        c,
        [
          [44, 48, 39, 58, 41, 68, 43, 75, 4.6],
          [82, 48, 87, 58, 85, 68, 83, 75, 4.6],
        ],
        ASHARA_HAIR,
      );

      // Pointed obsidian assassin cowl with rich plum-obsidian volume & 4 draped cloth folds
      const cowlRamp = ["#161022", "#2d2340", "#544270"];
      const cowlOuter = [63, 11.5, 44, 19.5, 31, 38, 27, 62, 30, 86, 41.5, 102, 47, 94, 42, 74, 41, 54, 48, 40.5, 63, 35.5, 78, 40.5, 85, 54, 84, 74, 79, 94, 84.5, 102, 96, 86, 99, 62, 95, 38, 82, 19.5];
      clothShape(
        c,
        cowlOuter,
        cowlRamp,
        [
          [[59, 15, 41, 32, 34, 62, 37, 94], 7.5, 2],
          [[67, 15, 85, 32, 92, 62, 89, 94], 9.5, 0],
          [[53, 22, 42, 39, 39, 66, 42, 90], 4.8, 0],
          [[73, 22, 84, 39, 87, 66, 84, 90], 5.2, 2],
        ],
        1.1,
      );
      // 4 crisp gouache draped obsidian cloth fold shadows & warm crimson-amber rim highlights clipped to cowl
      clipToShape(c, cowlOuter, () => {
        // Fold 1: deep left vertical drape crease
        ribbon(c, [55, 19, 39, 38, 34, 64, 38, 92], 5.2, rgba("#120b1c", 0.72), 12);
        ribbon(c, [57, 17, 43, 35, 37.5, 62, 41, 88], 2.6, rgba("#6a548a", 0.65), 12);
        // Fold 2: upper-left gathered hood pleat
        ribbon(c, [61, 16, 48, 28, 44, 42], 3.8, rgba("#140d20", 0.68), 8);
        ribbon(c, [62, 18, 51, 30, 46, 42], 2.0, rgba("#7c649e", 0.58), 8);
        // Fold 3: right-side sweeping diagonal drape
        ribbon(c, [71, 18, 86, 38, 91, 66, 86, 94], 6.4, rgba("#100a18", 0.76), 12);
        ribbon(c, [68, 22, 79, 36, 86, 56, 84, 84], 3.2, rgba("#5a4678", 0.6), 12);
        // Fold 4: lower cowl hem wrap folds
        ribbon(c, [28, 72, 34, 84, 43, 96], 4.0, rgba("#120b1c", 0.65), 8);
        ribbon(c, [98, 72, 92, 84, 83, 96], 4.5, rgba("#100a18", 0.72), 8);
        // Warm crimson-amber firelight rim highlights catching the outer cowl silhouette & crown edge
        ribbon(c, [62, 12.5, 44, 20.5, 31.5, 38.5, 28, 62, 30.5, 86], 3.2, rgba("#d94426", 0.7), 14);
        ribbon(c, [61.5, 13, 44.5, 21, 32.2, 39, 28.8, 62], 1.5, rgba("#ffaa48", 0.78), 12);
        ribbon(c, [65, 13, 81.5, 21, 94, 39, 97.5, 62, 95, 86], 2.4, rgba("#c83824", 0.56), 14);
        ribbon(c, [83, 23, 93.5, 40, 96.8, 62], 1.1, rgba("#ff8636", 0.62), 10);
      });
      // Crimson & gold cowl inner border trim
      const hoodEdge = [44, 96, 40, 74, 40, 53, 47, 40, 63, 35, 79, 40, 86, 53, 86, 74, 82, 96];
      ribbon(c, hoodEdge, 3.2, "#78141a", 16);
      ribbon(c, hoodEdge, 2, "#df3a2e", 16);
      ribbon(c, [42, 54, 48, 41, 63, 36, 78, 41, 84, 54], 0.9, GOLD[2], 12);
    },
    top(c, a, rng) {
      // Gold filigree crest at cowl peak
      ribbon(c, [54, 24, 63, 17, 72, 24], 1.7, GOLD[1], 8);
      paintGem(c, 63, 35, 2.5, 3.4, "#ff7a1f", "#7a1610", "#fff4c0");
      // Drifting ember sparks
      sparkle(c, 28, 32, 1.8, rgba("#ffd36b", 0.85));
      sparkle(c, 98, 48, 1.5, rgba("#ff8c3a", 0.8));
    },
  },

  zephyra: {
    piv: [63, 100],
    tilt: -0.03,
    bg(c, a, rng) {
      paintPortraitSky(c, ["#2b5566", "#568a94", "#b2d6cb"], rng, 20);
      // Deepened storm-spire clouds so pale silver-mint hair & fair skin pop dramatically
      for (let i = 0; i < 6; i++) {
        blob(c, rng.r(8, 118), rng.r(18, 92), rng.r(14, 28), rng.r(5, 11), rng, rgba(rng.pick(["#3a6c7b", "#6da0a6", "#cfe8e0"]), 0.28), 0.22);
      }
      // Crisp windswept gale ribbons
      for (let i = 0; i < 7; i++) {
        const wy = rng.r(16, 108);
        const wx = rng.r(-12, 62);
        ribbon(c, [wx, wy, wx + 22, wy - 6, wx + 46, wy + 2, wx + 66, wy - 7], 1.7, rgba("#e8fff8", 0.34), 10);
      }
      for (let i = 0; i < 7; i++) {
        sparkle(c, rng.r(10, 116), rng.r(12, 86), rng.r(0.9, 1.9), rgba("#e8fff8", 0.72));
      }
    },
    back(c, a, rng) {
      // Sweeping silver-mint ponytail streaming behind left shoulder
      paintLockGroup(
        c,
        [
          [44, 42, 28, 52, 20, 74, 12, 104, 18, 134, 16],
          [42, 52, 24, 68, 16, 94, 8, 124, 11],
          [84, 52, 96, 70, 100, 96, 108, 126, 10],
        ],
        ZEPHYRA_HAIR,
      );
      paintPanelShape(c, [63, 22, 44, 27, 34, 44, 32, 68, 38, 92, 88, 92, 94, 68, 92, 44, 82, 27], ZEPHYRA_HAIR, [
        [[40, 36, 35, 68, 40, 90], 6, 2, 0.65],
        [[86, 36, 91, 68, 86, 90], 10, 0, 0.85],
      ]);
    },
    body(c, a, rng) {
      // Sturdy fair-peach neck tucked into high vanguard gorget
      const neck = [55.5, 84, 54.5, 101, 48, 109, 63, 120, 78, 109, 71.5, 101, 70.5, 84];
      shape(c, neck, "#e8beaa", 0);
      clipToShape(c, neck, () => softSpot(c, 65, 92, 20, 14, "#9c6d70", 0.94));
      strokeSpline(c, [55.5, 92, 54.5, 101, 49, 108], rgba(EDGE_INK, 0.4), 0.65);
      strokeSpline(c, [70.5, 92, 71.5, 101, 77, 108], rgba(EDGE_INK, 0.4), 0.65);

      const plateSilver = ["#3c5c6c", "#96b6c4", "#dceef4", "#ffffff"];

      // Deep teal armored under-tunic
      clothShape(c, [20, 142, 28, 112, 48, 103, 63, 116, 78, 103, 98, 112, 106, 142], ZEPHYRA_TEAL, [
        [[42, 110, 38, 142], 6, 2],
        [[84, 110, 88, 142], 7, 0],
      ]);

      // Heavy beveled silver-teal vanguard breastplate
      paintPanelShape(
        c,
        [30, 142, 34, 115, 50, 109, 63, 118, 76, 109, 92, 115, 96, 142],
        plateSilver,
        [
          [[44, 114, 42, 142], 6.5, 2, 0.75],
          [[82, 114, 84, 142], 8, 0, 0.8],
          [[62, 118, 62, 142], 3, 3, 0.65],
        ],
      );
      ribbon(c, [35, 122, 63, 134, 91, 122], 2.6, "#16866a", 10);
      ribbon(c, [36, 121.5, 63, 133.2, 90, 121.5], 1.2, "#46e0a8", 10);

      // Prominent armored vanguard gorget / high collar framing the jaw & throat
      paintPanelShape(
        c,
        [36, 108, 41, 96, 51, 99, 63, 105, 75, 99, 85, 96, 90, 108, 82, 119, 63, 124, 44, 119],
        plateSilver,
        [
          [[44, 100, 48, 116], 5, 2, 0.8],
          [[82, 100, 78, 116], 6.5, 0, 0.85],
          [[46, 114, 63, 120, 80, 114], 4, 0, 0.65],
        ],
      );
      // Deep teal inner collar lining peeking above gorget edge
      clothShape(c, [42, 98, 52, 101, 63, 106, 74, 101, 84, 98, 82, 104, 63, 110, 44, 104], ZEPHYRA_TEAL, [], 0.8);
      // Gold gorget bevel trim & shield-crest emerald gem
      ribbon(c, [38, 108, 42, 97, 52, 100, 63, 106, 74, 100, 84, 97, 88, 108], 2.0, GOLD[0], 12);
      ribbon(c, [39, 107.6, 42.5, 97.4, 52, 100, 63, 105.6, 74, 100, 83.5, 97.4, 87, 107.6], 1.1, GOLD[2], 12);
      ribbon(c, [44, 118, 63, 124, 82, 118], 1.7, GOLD[1], 10);
      paintGem(c, 63, 115, 3.8, 5.2, "#24d094", "#0c5e48");

      // Prominent, elevated silver-teal winged tank pauldrons framing the portrait
      for (const dir of [-1, 1]) {
        const sx = 63 + dir * 28;
        // Bold tall swept silver wing-fin rising cleanly into frame (y = 80..124)
        paintPanelShape(
          c,
          [
            sx - dir * 1, 116,
            sx + dir * 10, 96,
            sx + dir * 25, 80,
            sx + dir * 32, 90,
            sx + dir * 22, 103,
            sx + dir * 31, 105,
            sx + dir * 19, 118,
            sx - dir * 3, 124,
          ],
          plateSilver,
          [
            [[sx + dir * 6, 106, sx + dir * 24, 86], 5, 3, 0.88],
            [[sx + dir * 10, 112, sx + dir * 27, 104], 5, 0, 0.75],
          ],
        );
        ribbon(c, [sx + dir * 4, 108, sx + dir * 18, 92, sx + dir * 26, 83], 1.5, "#1d8c70", 8);
        // Layered emerald-teal inner wing feathers
        clothShape(
          c,
          [sx - dir * 2, 118, sx + dir * 15, 104, sx + dir * 32, 110, sx + dir * 26, 124, sx + dir * 6, 128],
          ["#0f5c4a", "#26b288", "#94f2d4"],
          [
            [[sx + dir * 6, 114, sx + dir * 25, 112], 3.0, 2],
            [[sx + dir * 10, 121, sx + dir * 24, 121], 3.2, 0],
          ],
        );
        // Heavy domed silver vanguard shoulder plate with gold trim & rivets
        paintPanelShape(
          c,
          [sx - dir * 8, 124, sx - dir * 6, 106, sx + dir * 12, 105, sx + dir * 26, 118, sx + dir * 26, 140, sx - dir * 4, 140],
          plateSilver,
          [
            [[sx - dir * 2, 110, sx + dir * 16, 120], 5.5, 3, 0.78],
            [[sx + dir * 12, 124, sx + dir * 22, 138], 6.5, 0, 0.8],
          ],
        );
        ribbon(c, [sx - dir * 6, 108, sx + dir * 12, 107, sx + dir * 25, 119], 2.2, GOLD[0], 10);
        ribbon(c, [sx - dir * 5, 107.6, sx + dir * 12, 106.8, sx + dir * 24, 118.4], 1.2, GOLD[2], 10);
        oval(c, sx + dir * 8, 114, 1.8, 1.8, "#2c4654");
        oval(c, sx + dir * 7.6, 113.6, 1.0, 1.0, "#eef9fc");
      }
    },
    head(c, a, shut) {
      const sh = "#a87476";
      // Slightly stronger sculpted vanguard jawline & cheekbones
      const faceO = [63, 30, 48.2, 34.5, 42.2, 49, 42, 64, 44.6, 77.5, 50.6, 89.2, 58.6, 95.6, 67.4, 95.6, 75.4, 89.2, 81.4, 77.5, 84, 64, 83.8, 49, 77.8, 34.5];
      paintPortraitNeck(c, {
        cx: 63,
        o: faceO,
        skin: "#f2ceba",
        sh,
        li: "#fff5ec",
        bl: "#df847e",
        by: 76,
        ba: 0.28,
        br: 8.5,
      });
      // Subtle sculpted cheekbone & jaw plane definition for a battle-ready knight
      clipToShape(c, faceO, () => {
        softSpot(c, 47.5, 79, 5.5, 3.6, sh, 0.26, 0.5);
        softSpot(c, 78.5, 79, 6.8, 4.2, sh, 0.42, -0.55);
      });
      // Fierce, focused emerald-jade tank gaze
      const eyeOpts = { col: "#14a474", w: 6.3, h: 4.8, ir: 3.4, tilt: 0.14, lid: 2.1, lo: 0.72, gy: 0.12, lash: 1.85, shut };
      paintPortraitEye(c, 52.4, 65.2, -1, { ...eyeOpts, gx: 0.1 });
      paintPortraitEye(c, 73.6, 65.2, 1, { ...eyeOpts, gx: 0.1 });
      // Fiercer, determined teal-pine eyebrows angled boldly inward + subtle furrow
      ribbon(c, [43.6, 56.2, 50.4, 54.0, 59.0, 58.4], (t) => 2.25 * Math.min(1, 2.6 * t + 0.45), "#1d584e", 8);
      ribbon(c, [82.4, 56.2, 75.6, 54.0, 67.0, 58.4], (t) => 2.25 * Math.min(1, 2.6 * t + 0.45), "#1d584e", 8);
      ribbon(c, [60.8, 56.8, 61.2, 60.2], 0.75, rgba(sh, 0.42), 4);
      ribbon(c, [65.2, 56.8, 64.8, 60.2], 0.75, rgba(sh, 0.42), 4);
      // Clean sculpted nose
      softSpot(c, 65.6, 73.6, 2.5, 6.8, sh, 0.48);
      softSpot(c, 63, 79.4, 4.5, 1.8, sh, 0.66);
      ribbon(c, [61.2, 78.6, 63, 79.3, 64.8, 78.6], 0.6, rgba("#925a60", 0.46), 5);
      softSpot(c, 62.2, 72.8, 1.7, 6.2, "#ffffff", 0.8);
      // Resolute, confident lips & firm chin highlight
      ribbon(c, [56.2, 85.0, 60.2, 84.8, 63.1, 85.0, 66.2, 84.7, 70.0, 84.2], 1.0, rgba("#924a56", 0.78), 8);
      shape(c, [59.2, 85.6, 63.1, 85.8, 67.0, 85.4, 63.2, 88.2], rgba("#cf7b80", 0.64), 0);
      softSpot(c, 63.2, 87.0, 2.8, 0.85, "#ffe4dc", 0.55);
      softSpot(c, 63, 91.0, 4.6, 1.5, sh, 0.52);
    },
    front(c, a, rng) {
      const h = ["#3a7e6e", "#88d2be", "#ccf5e6", "#ffffff"];
      paintPanelShape(
        c,
        [60, 21, 46, 26, 36, 40, 35, 58, 39, 68, 43, 54, 49, 44, 59, 39, 68, 42, 77, 48, 84, 58, 88, 68, 91, 56, 89, 38, 79, 25],
        h,
        [
          [[56, 24, 44, 36, 39, 58], 4.2, 2, 0.82],
          [[60, 24, 50, 32, 45, 42], 2, 3, 0.85],
          [[66, 24, 80, 36, 87, 56], 5.2, 0, 0.78],
          [[57, 29, 47, 40, 42, 56], 2.8, 0, 0.6],
          [[64, 25, 74, 34, 81, 46], 2.2, 3, 0.7],
        ],
      );
      // Sweeping bangs & cheek-framing wind locks
      paintLockGroup(
        c,
        [
          [58, 25, 50, 36, 45, 46, 41, 58, 9],
          [60, 25, 56, 38, 54, 48, 50, 56, 6.5],
          [62, 25, 68, 37, 74, 46, 80, 56, 8.5],
          [40, 48, 34, 66, 38, 86, 32, 108, 8.5],
          [86, 48, 92, 66, 88, 86, 94, 108, 8.5],
          [43, 56, 43, 72, 47, 84, 44, 96, 4.2],
          [83, 56, 83, 72, 79, 84, 82, 96, 4.2],
        ],
        h,
      );
    },
    top(c, a, rng) {
      // Gleaming silver vanguard circlet with sharper winged side finials & emerald gem
      const band = [41, 46.5, 51, 41.2, 63, 43.2, 75, 41.2, 85, 46.5];
      ribbon(c, band, 3.4, "#2f4d5c", 14);
      ribbon(c, band, 2.2, "#cde6ee", 14);
      ribbon(c, [43, 45.6, 51, 40.6, 63, 42.4, 75, 40.6], 0.9, "#ffffff", 10);
      // Sharper armored winglet finials on circlet sides
      shape(c, [43, 45, 34, 38, 32, 45, 41, 48], "#e6f8fc", 0.75, rgba("#2f4d5c", 0.85));
      shape(c, [83, 45, 92, 38, 94, 45, 85, 48], "#e6f8fc", 0.75, rgba("#2f4d5c", 0.85));
      // Centered emerald gem
      glow(c, 63, 42.6, 8, "#34d399", 0.4);
      paintGem(c, 63, 42.6, 3.2, 4.5, "#24c68c", "#0f6e52");
      sparkle(c, 61.8, 40.2, 2, "#ffffff");
    },
  },

  nyx: {
    piv: [63, 100],
    tilt: 0.03,
    bg(c, a, rng) {
      paintPortraitSky(c, ["#140f2c", "#2c1e58", "#6b3e82"], rng, 20);
      // Cosmic nebula watercolor blooms
      softSpot(c, 32, 34, 34, 24, "#6fe3ff", 0.24, -0.3);
      softSpot(c, 98, 42, 34, 28, "#ff8bf0", 0.24, 0.35);
      softSpot(c, 64, 108, 48, 26, "#ffd86b", 0.16);
      for (let i = 0; i < 20; i++) {
        sparkle(c, rng.r(4, 122), rng.r(4, 104), rng.r(0.7, 2.1), rgba(rng.pick(["#fff8dc", "#a8f0ff", "#ffd4fa", "#d8c4ff"]), rng.r(0.45, 0.95)));
      }
    },
    back(c, a, rng) {
      // Iconic floating geometric rainbow-prism halo framing behind head
      paintPrismHalo(c, 63, 56, 41, 40, 1.05, 0.22);
      // Long starlit-violet back hair
      paintPanelShape(c, [63, 23, 43, 29, 34, 48, 31, 74, 24, 104, 20, 140, 106, 140, 102, 104, 95, 74, 92, 48, 83, 29], NYX_HAIR, [
        [[40, 42, 34, 80, 26, 136], 8, 2, 0.45],
        [[86, 42, 92, 80, 100, 136], 13, 0, 0.85],
        [[52, 62, 46, 102, 42, 138], 7, 2, 0.35],
        [[76, 62, 82, 102, 86, 138], 10, 0, 0.72],
        [[37, 52, 32, 90, 29, 134], 2.2, 3, 0.55],
      ]);
    },
    body(c, a, rng) {
      // Ethereal pale-lavender neck
      const neck = [56, 85, 55, 104, 48, 112, 63, 124, 78, 112, 71, 104, 70, 85];
      shape(c, neck, "#e0c8ec", 0);
      clipToShape(c, neck, () => softSpot(c, 65, 93, 20, 14, "#8a68a8", 0.92));
      strokeSpline(c, [56, 92, 55, 104, 49, 111], rgba(EDGE_INK, 0.34), 0.6);
      strokeSpline(c, [70, 92, 71, 104, 77, 111], rgba(EDGE_INK, 0.34), 0.6);

      // Dark astral robes & inner violet bodice
      clothShape(c, [34, 142, 44, 110, 63, 122, 82, 110, 92, 142], ["#1e1542", "#322466", "#5c46a8"], [
        [[56, 124, 54, 142], 5, 0],
        [[74, 116, 76, 142], 6, 0],
      ]);
      // Structured dark astral mantle shoulders
      clothShape(c, [6, 142, 12, 122, 28, 111, 46, 105, 55, 118, 53, 142], NYX_ROBE, [
        [[28, 114, 22, 142], 8, 2],
        [[46, 110, 44, 142], 6, 0],
      ]);
      clothShape(c, [120, 142, 114, 122, 98, 111, 80, 105, 71, 118, 73, 142], NYX_ROBE, [
        [[98, 114, 104, 142], 9, 0],
        [[80, 110, 82, 142], 5, 2],
      ]);
      // Gold astral piping along mantle edges
      [
        [46, 105, 54, 116, 55, 128, 53, 142],
        [80, 105, 72, 116, 71, 128, 73, 142],
      ].forEach((pts) => {
        ribbon(c, pts, 2.4, GOLD[0], 10);
        ribbon(c, pts, 1.3, GOLD[2], 10);
      });
      // Luminous prism chest sigil
      glow(c, 63, 124, 12, "#e879f9", 0.42);
      paintPrismOctahedron(c, 63, 124, 5.4, 7.6);
      // Starlight embroidery on dark robes
      for (let i = 0; i < 9; i++) {
        const dir = rng.s();
        sparkle(c, 63 + dir * rng.r(18, 44), rng.r(118, 136), rng.r(0.7, 1.4), rgba(rng.pick(["#fff6dc", "#9eeeff", "#ffbcf8"]), 0.9));
      }
    },
    head(c, a, shut) {
      const sh = "#9676b2";
      paintPortraitNeck(c, {
        cx: 63,
        o: [63, 30.5, 49, 35, 43, 49.5, 43.2, 64.5, 46.2, 78, 53, 89.5, 59.8, 96, 66.2, 96, 73, 89.5, 79.8, 78, 82.8, 64.5, 83, 49.5, 77, 35],
        skin: "#ebd9f4",
        sh,
        li: "#fef9ff",
        bl: "#dd94cf",
        by: 77,
        ba: 0.34,
        br: 9,
      });
      // Calm luminous orchid-magenta eyes
      if (!shut) {
        glow(c, 52.8, 66.4, 8.5, "#e879f9", 0.22);
        glow(c, 73.4, 66.4, 8.5, "#e879f9", 0.22);
      }
      const eyeOpts = { col: "#d958eb", w: 6.1, h: 5.4, ir: 3.6, tilt: -0.03, lid: 1.7, lo: 0.82, gy: 0.3, lash: 1.8, shut };
      paintPortraitEye(c, 52.8, 66.4, -1, eyeOpts);
      paintPortraitEye(c, 73.4, 66.4, 1, eyeOpts);
      if (!shut) {
        oval(c, 52.2, 67.6, 1.1, 0.85, rgba("#9df4ff", 0.72));
        oval(c, 72.8, 67.6, 1.1, 0.85, rgba("#9df4ff", 0.72));
      }
      // Serene violet eyebrows
      ribbon(c, [46, 58.6, 51.4, 55.8, 58.4, 57.6], 1.5, "#5c3e94", 7);
      ribbon(c, [80.2, 58.6, 74.8, 55.8, 67.8, 57.6], 1.5, "#5c3e94", 7);
      // Delicate nose contour
      softSpot(c, 65.2, 74.2, 2.4, 6.5, sh, 0.4);
      softSpot(c, 63, 79.8, 4.2, 1.8, sh, 0.55);
      ribbon(c, [61.3, 79, 63, 79.6, 64.7, 79], 0.56, rgba("#845ca4", 0.42), 5);
      softSpot(c, 62.2, 73.4, 1.6, 6, "#ffffff", 0.75);
      // Serene gentle orchid-rose lips
      ribbon(c, [57.2, 84.8, 60.2, 85.7, 63.1, 86, 66, 85.6, 69.2, 84.7], 0.92, rgba("#8f4a7c", 0.72), 8);
      shape(c, [59.8, 86.3, 63.1, 86.6, 66.6, 86.1, 63.2, 88.8], rgba("#d486b4", 0.7), 0);
      ribbon(c, [60.8, 90.8, 65.4, 90.8], 0.68, rgba("#845ca4", 0.45), 4);
    },
    front(c, a, rng) {
      const h = NYX_HAIR;
      paintPanelShape(c, [62, 23, 47, 27, 37, 42, 35, 62, 39, 73, 43, 57, 50, 45, 62, 37], h, [
        [[60, 26, 46, 39, 39, 64], 4, 2, 0.75],
        [[60, 31, 49, 42, 43, 58], 2.4, 0, 0.7],
        [[56, 26, 46, 36, 42, 48], 1.6, 3, 0.7],
      ]);
      paintPanelShape(c, [62, 23, 78, 27, 88, 42, 90, 62, 86, 73, 82, 57, 75, 45, 62, 37], h, [
        [[64, 26, 79, 39, 87, 64], 3.4, 2, 0.55],
        [[64, 33, 76, 45, 85, 64], 4.4, 0, 0.78],
      ]);
      // Long cascading starlit-violet framing locks
      paintLock(c, [40, 50, 34, 72, 39, 94, 33, 116, 37, 138], 10, h);
      paintLock(c, [86, 50, 92, 72, 87, 94, 93, 116, 89, 138], 10.5, h);
      paintLock(c, [38, 62, 29, 88, 30, 112, 23, 134], 7.5, h);
      paintLock(c, [88, 62, 97, 88, 96, 112, 103, 134], 7.5, h);
      paintLock(c, [44, 54, 43, 70, 47, 84, 44, 98], 4.2, h);
      paintLock(c, [82, 54, 83, 70, 79, 84, 82, 98], 4.2, h);
    },
    top(c, a, rng) {
      // Golden astral diadem with white-prism diamond
      const band = [42, 47.4, 51, 41.8, 63, 44, 75, 41.8, 84, 47.4];
      ribbon(c, band, 3, EDGE_INK, 14);
      ribbon(c, band, 1.9, GOLD[1], 14);
      ribbon(c, [43, 46.8, 51, 41.2, 63, 43.4, 75, 41.2], 0.8, GOLD[2], 10);
      // Small astral points flanking center diamond
      fillPoly(c, [55.5, 42.2, 57, 37.6, 58.6, 42.8], GOLD[1]);
      fillPoly(c, [67.4, 42.8, 69, 37.6, 70.5, 42.2], GOLD[1]);
      // White-prism center diamond
      glow(c, 63, 41.2, 10, "#e879f9", 0.45);
      paintPrismOctahedron(c, 63, 41.2, 3.6, 5.4);
      sparkle(c, 63, 35.6, 2.4, "#ffffff");
    },
  },
};

// ============================================================================
// FULL-BODY ANIMATED FIGURES (FIG) — Facing RIGHT, feet at y = 0
// Fits cleanly inside FIG_BOX = { w: 150, h: 140, ox: 74, oy: 122 }
// ============================================================================
const FIG = {
  corvus(c, { t, ph, a = 0 }) {
    const sw = sine(1.8 * t);
    const wv = sine(2.3 * t + 0.9);
    const bob = 0.85 * sine(1.6 * t);
    const moving = ph != null;
    const strideA = stepOffset(ph, -5, 9);
    const strideB = stepOffset(moving ? ph + HALF_TURN : null, 5, 9);
    const atk = a * 8;
    const coatFlare = (moving ? 5 : 0) + 2.4 * sw;

    // 1. Sweeping deep-sea corsair coat-tail behind legs
    clothShape(
      c,
      [-6, -62 + bob, -11, -44, -18, -24, -27 - coatFlare, -5 + wv, -14 - coatFlare * 0.4, -9, -3, -5, 2, -26, 6, -54 + bob],
      CORVUS_COAT,
      [
        [[-8, -54, -15, -26, -24 - coatFlare * 0.7, -8], 4.6, 2],
        [[-2, -46, -6, -24, -11, -10], 4, 0],
      ],
      1,
    );
    // Teal inner coat lining peek & gold hem trim
    shape(c, [-10, -26, -15 - coatFlare * 0.35, -9, -4, -6, 0, -24], CORVUS_TEAL[1], 0.6);
    ribbon(c, [-26 - coatFlare, -6.4 + wv, -14 - coatFlare * 0.4, -10.4, -3.5, -6.8], 1.7, GOLD[1], 8);

    // 2. Legs & sea-boots
    if (strideA) {
      paintArm(c, -4, -32, strideA[0], strideA[1], 7.4, "#1a2642", "#342422", 2, strideA[2], 1.05);
      paintArm(c, 4, -32, strideB[0], strideB[1], 7.8, "#223154", "#422e2a", 2, strideB[2], 1.05);
    } else {
      paintArm(c, -4, -32, -12, 0, 7.6, "#1a2642", "#342422", 2, 0.08, 1.08);
      paintArm(c, 4, -32, 10, 0, 8, "#223154", "#422e2a", 3, -0.02, 1.08);
    }

    // Front coat-tail flap with gold trim
    clothShape(c, [4, -34, 15, -16, 9, -18, 4, -11, 0, -28], ["#0a1730", "#142c54", "#2a5084"], [], 0.95);
    ribbon(c, [14.4, -17.6, 9, -19.2, 4.4, -13], 1.4, GOLD[1], 5);

    // 3. Back off-hand arm holding a swinging glowing deep-sea storm lantern (distinct swashbuckling silhouette!)
    const lx = -24 - atk * 0.12;
    const ly = -51 + bob + 0.6 * sw;
    outlinedRibbon(c, [-7, -60 + bob, -16, -54 + bob, lx + 1.5, ly], [6.2, 4.4], CORVUS_COAT[1]);
    ribbon(c, [-18, -53 + bob, lx + 2.2, ly], 5.0, GOLD[1], 4);
    oval(c, lx, ly, 2.5, 2.3, "#d8a682");

    // Swinging brass-caged deep-sea storm lantern hanging from left hand
    c.save();
    c.translate(lx - 0.5, ly + 1.2);
    c.rotate(0.08 * wv - 0.14 * a);
    // Brass ring & short chain
    strokeSpline(c, [0, 0, 0, 5.5], GOLD[0], 1.5);
    strokeSpline(c, [0, 0.5, 0, 5.2], GOLD[2], 0.7);
    // Cyan tidal lantern aura
    glow(c, 0, 14.5, 16 + 7 * a, "#38bdf8", 0.52 + 0.36 * a);
    glow(c, 0, 14.5, 8 + 3 * a, "#c8f8ff", 0.58 + 0.25 * a);
    // Glowing cyan glass housing
    shape(c, [-4.8, 9.5, 4.8, 9.5, 5.8, 15, 4.2, 20.5, -4.2, 20.5, -5.8, 15], "#78e8ff", 0.9, "#125c92");
    shape(c, [-2.8, 10.5, 2.8, 10.5, 3.2, 15, 2.2, 19.2, -2.2, 19.2, -3.2, 15], "#e8ffff", 0);
    // Inner tidal wisp flame
    oval(c, 0, 15.2 + 0.4 * sw, 1.8, 2.8, "#ffffff");
    // Brass cap dome, base & cage struts
    shape(c, [-5.6, 9.5, -3.5, 5.5, 3.5, 5.5, 5.6, 9.5], GOLD[1], 0.85, EDGE_INK);
    ribbon(c, [-4.4, 8.6, 4.4, 8.6], 1.1, GOLD[2], 4);
    shape(c, [-4.8, 20.5, 4.8, 20.5, 5.6, 22.8, -5.6, 22.8], GOLD[1], 0.85, EDGE_INK);
    strokeSpline(c, [-4.6, 9.5, -5.6, 15, -4.2, 20.5], GOLD[0], 1.1);
    strokeSpline(c, [4.6, 9.5, 5.6, 15, 4.2, 20.5], GOLD[0], 1.1);
    strokeSpline(c, [0, 9.5, 0, 20.5], GOLD[0], 0.9);
    if (a > 0.08) sparkle(c, 0, 14.5, 3.0 + 1.4 * a, "#ffffff");
    c.restore();

    // 4. Double-breasted corsair torso + cravat + harpoon bandolier
    clothShape(
      c,
      [-8, -66 + bob, -10, -52 + bob, -8, -36, 0, -33, 8, -36, 10, -52 + bob, 8, -66 + bob, 0, -69 + bob],
      CORVUS_COAT,
      [
        [[-5, -62 + bob, -5, -37], 4.5, 2],
        [[6, -62 + bob, 6, -37], 5, 0],
      ],
      1.05,
    );
    // Cream V-cravat & brass buttons
    shape(c, [-3, -67 + bob, 1.5, -53 + bob, 5.5, -67 + bob], "#eef7fc", 0.6);
    ribbon(c, [-2.8, -66.5 + bob, 1.5, -52.8 + bob, 5.4, -66.5 + bob], 1.3, GOLD[1], 6);
    for (const [bx, by] of [
      [-3.5, -53 + bob],
      [5, -53 + bob],
      [-3.2, -45 + bob],
      [4.8, -45 + bob],
    ]) {
      oval(c, bx, by, 1.3, 1.3, GOLD[2]);
    }
    // Harpoon bandolier
    ribbon(c, [-8, -63 + bob, 8, -40 + bob], 2.6, "#4d2f1e", 6);
    for (const [hx, hy] of [
      [-3.6, -57 + bob],
      [0.4, -51 + bob],
      [4.4, -45 + bob],
    ]) {
      ribbon(c, [hx - 2.4, hy + 3.6, hx + 3, hy - 4], 1.3, "#b8f0ff", 4);
      oval(c, hx + 3, hy - 4, 1.4, 1.7, "#38bdf8");
    }
    // Sea-teal belt & gold buckle
    ribbon(c, [-8.6, -38, 0, -35.8, 8.6, -38], 3.8, CORVUS_TEAL[1], 6);
    oval(c, 1, -36.5, 2.8, 2.4, GOLD[1]);
    oval(c, 1, -36.5, 1.3, 1.2, "#5fd3ff");

    // 5. Curved sea-captain boarding cutlass held forward-right with glowing cyan tidal edge
    const hx = 18.5 + atk * 0.75;
    const hy = -50 + bob + 0.5 * sw - a * 3;
    c.save();
    c.translate(hx, hy);
    c.rotate(-0.34 + a * 0.72 + 0.04 * sw);
    // Subtle tidal edge glow along the curved blade
    glow(c, 22, -6, 15 + 8 * a, "#38bdf8", 0.34 + 0.38 * a);
    // Broad, strongly curved pirate cutlass blade widening toward its clipped sweeping point
    const cutlassBlade = [
      3.5, -2.2,
      14, -3.4,
      25, -7.2,
      36.5, -16.5,
      34.5, -6.5,
      26, 0.4,
      14.5, 3.0,
      3.5, 2.6,
    ];
    shape(c, cutlassBlade, "#d8f0fc", 1.0, "#124678");
    // Dark navy-steel spine & fuller along upper curve for crisp metallic contrast
    fillPoly(c, [3.8, -2.0, 14, -3.0, 25, -6.6, 35.2, -15.2, 24.5, -4.4, 14, -1.0, 3.8, -0.2], "#365a84");
    // Glowing cyan tidal cutting edge along outer curved belly
    ribbon(c, [4.5, 2.2, 15, 2.6, 26.2, -0.2, 34.4, -7.0, 36.2, -15.6], 2.5, "#38bdf8", 10);
    ribbon(c, [5.5, 1.9, 15.5, 2.2, 26, -0.5, 34, -7.2, 35.8, -14.8], 1.05, "#e6fbff", 10);
    // Leather grip, brass pommel & ornate golden basket-hilt knuckle-bow
    ribbon(c, [-7.5, 0.4, 2.5, 0.2], 3.2, "#4a2c1c", 4);
    oval(c, -8.2, 0.5, 2.0, 2.0, GOLD[1]);
    // Sweeping brass basket handguard
    ribbon(c, [3.2, -5.6, 4.6, 0.2, 3.2, 5.8], 2.6, GOLD[0], 6);
    ribbon(c, [3.2, -5.2, 4.4, 0.2, 3.2, 5.4], 1.5, GOLD[2], 6);
    strokeSpline(c, [3.2, 5.6, -1.2, 6.8, -6.4, 4.4, -8.0, 1.2], GOLD[0], 2.4);
    strokeSpline(c, [3.2, 5.4, -1.2, 6.5, -6.4, 4.2, -7.8, 1.2], GOLD[2], 1.2);
    paintGem(c, 3.6, 0.2, 1.6, 2.1, "#38bdf8", "#125c92");
    if (a > 0.08) sparkle(c, 35.5, -15.5, 3.2 + 1.8 * a, "#ffffff");
    c.restore();

    // 6. Front arm gripping cutlass basket-hilt
    outlinedRibbon(c, [7, -60 + bob, 14, -52.5 + bob, hx - 1.5, hy + 0.5], [6.4, 4.6], CORVUS_COAT[1]);
    ribbon(c, [14, -52 + bob, hx - 2.0, hy + 0.2], 5.2, GOLD[1], 4);
    oval(c, hx - 0.5, hy + 0.4, 2.5, 2.3, "#d8a682");

    // 7. Upturned corsair collar
    clothShape(c, [-10, -64 + bob, -13, -75 + bob, -4, -71 + bob, 1, -67 + bob, 6, -71 + bob, 12, -74 + bob, 9, -64 + bob, 1, -65 + bob], CORVUS_COAT, [], 0.95);
    ribbon(c, [-12, -73.8 + bob, -9.4, -64.8 + bob], 1.4, GOLD[2], 4);
    ribbon(c, [11.2, -73 + bob, 8.6, -64.8 + bob], 1.4, GOLD[2], 4);

    // 8. Head, tousled navy hair, rakish tricorne hat & cyan plume
    paintFigureHead(c, 1, -78 + bob, 8.8, "#d8a682", {
      sh: "#8a503a",
      ec: "#28a6dc",
      bc: "#102040",
      bl: "#c86a50",
      b: 1.1,
      sm: 0.02,
      sk: 0.16,
      w: 0.98,
    });
    paintHairFlow(
      c,
      [
        [-2, -84 + bob, -9, -80 + bob, -11, -72 + bob, -14 + sw, -67 + bob, 6.2],
        [4, -84 + bob, 8, -81 + bob, 9, -76 + bob, 7.6, -72 + bob, 3.6],
      ],
      CORVUS_HAIR,
    );
    // Sweeping cyan plume off back of tricorne
    feather(c, -8, -89 + bob, 24, -2.62 + 0.09 * sw, CORVUS_PLUME, 0.27);
    // Tricorne crown + wide rolled brim
    clothShape(c, [-10, -86 + bob, -8, -96 + bob, 1, -99 + bob, 10, -95 + bob, 11, -86 + bob, 0, -89 + bob], CORVUS_COAT, [[[-4, -95 + bob, -4, -88 + bob], 3.5, 2]], 0.95);
    clothShape(c, [-20, -84 + bob, -10, -89 + bob, 2, -90 + bob, 13, -88.5 + bob, 21, -84.5 + bob, 12, -83 + bob, 1, -85 + bob, -11, -82.5 + bob], ["#0a152e", "#132952", "#2c548a"], [], 1);
    ribbon(c, [-19, -84.2 + bob, 1, -89.4 + bob, 20, -84.6 + bob], 1.6, GOLD[2], 8);
    paintGem(c, 4.5, -91.5 + bob, 2.3, 3.1, "#38bdf8", "#125c92");
  },

  ashara(c, { t, ph, a = 0 }) {
    const sw = sine(2.5 * t);
    const wv = sine(3.1 * t + 1);
    const bob = 0.85 * sine(2.1 * t);
    const moving = ph != null;
    const strideA = stepOffset(ph, -4, 9);
    const strideB = stepOffset(moving ? ph + HALF_TURN : null, 4, 9);
    const lunge = a * 9;
    const flow = (moving ? 6 : 0) + 2.8 * sw;

    // Lightened obsidian & brighter crimson ramps so her assassin silhouette reads crisply on its own
    const obsFig = ["#241d2a", "#3a3046", "#584866"];
    const crimFig = ["#741822", "#be2a32", "#f45c48"];

    // 1. Flowing crimson & lightened obsidian assassin shroud ribbons
    outlinedRibbon(
      c,
      [-4, -64 + bob, -14, -65 + bob + sw, -25 - flow * 0.6, -59 + 2 * wv, -36 - flow, -64 + 2.4 * sw],
      (u) => 5.6 * (1 - 0.6 * u),
      crimFig[1],
    );
    outlinedRibbon(
      c,
      [-4, -58 + bob, -14, -48 + bob, -23 - flow * 0.7, -36 + 1.8 * sw, -34 - flow, -30 + 2 * wv],
      (u) => 6.4 * (1 - 0.52 * u),
      obsFig[1],
    );
    ribbon(c, [-8, -56 + bob, -20 - flow * 0.6, -39 + 1.6 * sw, -31 - flow, -32 + 2 * wv], 1.8, obsFig[2], 8);
    ribbon(c, [-7, -54 + bob, -21 - flow * 0.6, -37 + 1.6 * sw, -32 - flow, -30 + 2 * wv], 1.1, "#ff6a1f", 8);

    // 2. Agile obsidian legs & boots with lifted midtones
    if (strideA) {
      paintArm(c, -3, -31, strideA[0], strideA[1], 6.4, "#2c2436", "#463a56", 2, strideA[2], 1.02);
      paintArm(c, 3, -31, strideB[0], strideB[1], 6.8, "#3a3046", "#584866", 2, strideB[2], 1.02);
    } else {
      paintArm(c, -4, -31, -15, 0, 6.6, "#2c2436", "#463a56", 4, 0.14, 1.02);
      paintArm(c, 4, -31, 13, 0, 7, "#3a3046", "#584866", 5, -0.02, 1.02);
    }

    // Brighter split crimson tabard with crisp gold center stripe
    clothShape(c, [-7, -34, -12, -15, -4, -20, 1, -10, 6, -20, 11, -16, 7, -34], crimFig, [[[1, -32, 1, -12], 2.6, 2]], 0.95);
    ribbon(c, [1, -32, 1, -12], 1.3, GOLD[2], 5);

    // Molten-edged obsidian dagger helper
    const paintDagger = (dx, dy, rot, flip) => {
      c.save();
      c.translate(dx, dy);
      c.rotate(rot);
      c.scale(1, flip);
      glow(c, 15, 1, 12 + 7 * a, "#ff6a1f", 0.36 + 0.35 * a);
      ribbon(c, [-6, 0, 2, 0], 2.8, "#4c323a", 4);
      shape(c, [2, -3.2, 11, -4, 21, 0, 26, 5.2, 16, 3.2, 2, 2.6], "#463858", 0.9, "#1c1526");
      ribbon(c, [3.2, -2.5, 12, -3, 20.5, 0.5, 24.4, 4.4], 2.3, "#ff5a1f", 7);
      ribbon(c, [4, -2.4, 12, -2.8, 20, 0.5, 23.8, 4], 1, "#ffe07e", 7);
      oval(c, 2, 0, 1.4, 4.2, GOLD[1]);
      c.restore();
    };

    // 3. Back arm & reverse-grip obsidian dagger
    paintDagger(-17 - lunge * 0.25, -40 + bob + sw, 2.75 - a * 0.25, -1);
    outlinedRibbon(c, [-6, -58 + bob, -13, -49 + bob, -16 - lunge * 0.25, -41 + bob + sw], [5.4, 3.8], obsFig[1]);
    ribbon(c, [-7, -57 + bob, -13.5, -49.5 + bob], 1.6, obsFig[2], 4);
    ribbon(c, [-14.5, -45 + bob, -16 - lunge * 0.25, -41.5 + bob + sw], 4.4, crimFig[1], 4);
    oval(c, -16.5 - lunge * 0.25, -40.5 + bob + sw, 2.2, 2.1, "#2a2234");

    // 4. Sleek obsidian cuirass with lifted #3a3046 midtone, crisp #584866 highlights & molten seams
    clothShape(
      c,
      [-7, -63 + bob, -8.5, -50 + bob, -6.5, -35, 0, -32.5, 6.8, -35, 8.5, -50 + bob, 7, -63 + bob, 0, -66 + bob],
      obsFig,
      [
        [[-4, -60 + bob, -4, -36], 4.2, 2],
        [[5, -60 + bob, 5, -36], 4.2, 0],
      ],
      1,
    );
    ribbon(c, [-5.6, -61 + bob, -6.2, -49 + bob, -4.6, -37], 1.5, "#6b5a7d", 6);
    ribbon(c, [-6, -60 + bob, 1, -50 + bob, 6.8, -60 + bob], 2.2, crimFig[2], 6);
    ribbon(c, [-5, -48 + bob, -1, -41 + bob], 1.5, "#ff6a1f", 4);
    ribbon(c, [5.5, -48 + bob, 2, -41 + bob], 1.5, "#ff6a1f", 4);
    // Belt with ember gem
    ribbon(c, [-7.2, -36.5, 0, -34.5, 7.2, -36.5], 3.4, "#241d2a", 6);
    oval(c, 1, -35.2, 2.4, 2.2, GOLD[1]);
    oval(c, 1, -35.2, 1.3, 1.3, "#ff7a1f");

    // 5. Front arm & slashing forward molten dagger
    paintDagger(17 + lunge, -47 + bob - sw, -0.45 + a * 0.35, 1);
    outlinedRibbon(c, [6, -58 + bob, 12, -51 + bob, 16.5 + lunge, -47 + bob - sw], [5.4, 3.8], obsFig[1]);
    ribbon(c, [6.8, -57 + bob, 12.2, -51.5 + bob], 1.6, obsFig[2], 4);
    ribbon(c, [13.5, -49.5 + bob, 16 + lunge, -47.4 + bob - sw], 4.4, crimFig[1], 4);
    oval(c, 17 + lunge, -47 + bob - sw, 2.2, 2.1, "#2a2234");

    // 6. Head, glowing amber eyes, sculpted obsidian half-mask & pointed assassin cowl
    paintFigureHead(c, 2 + lunge * 0.2, -74 + bob, 8.5, "#d8a27c", {
      sh: "#76402e",
      ec: "#ff821c",
      bc: "#1c1324",
      b: 1.5,
      m: 0,
      w: 0.96,
    });
    glow(c, 4.2 + lunge * 0.2, -73.4 + bob, 5.2, "#ff7a1f", 0.42);
    glow(c, 8.4 + lunge * 0.2, -73.4 + bob, 4.6, "#ff7a1f", 0.38);

    // Sculpted obsidian half-mask with glowing V-rune
    const hx = 2 + lunge * 0.2;
    shape(c, [hx - 4.8, -71 + bob, hx + 2.4, -69.6 + bob, hx + 8.8, -71 + bob, hx + 7.2, -65.5 + bob, hx + 3.2, -64 + bob, hx - 3.6, -66.5 + bob], obsFig[1], 0.85, "#1a1422");
    ribbon(c, [hx - 4.2, -70.6 + bob, hx + 2.4, -69.4 + bob, hx + 8.2, -70.6 + bob], 1.0, obsFig[2], 6);
    ribbon(c, [hx - 1.2, -68.6 + bob, hx + 3, -66.4 + bob, hx + 7, -68.6 + bob], 1.4, "#ff7a1f", 5);

    // Pointed obsidian assassin cowl with crisp #584866 highlight fold
    clothShape(
      c,
      [hx - 7.5, -67 + bob, hx - 13.5, -76 + bob, hx - 12, -87 + bob, hx - 1, -92 + bob, hx + 8, -87 + bob, hx + 11.4, -77 + bob, hx + 7.5, -80 + bob, hx + 2, -82 + bob, hx - 3.5, -78 + bob, hx - 5, -70 + bob],
      obsFig,
      [
        [[hx - 9, -84 + bob, hx - 1, -90 + bob, hx + 6, -84 + bob], 3.4, 2],
        [[hx - 11, -76 + bob, hx - 9, -86 + bob], 2.4, 2],
      ],
      1,
    );
    ribbon(c, [hx - 6.8, -68.5 + bob, hx - 4.5, -78 + bob, hx + 2.2, -82.4 + bob, hx + 9.8, -78.2 + bob], 1.9, crimFig[2], 8);
    ribbon(c, [hx - 9, -83 + bob, hx - 1, -89.4 + bob, hx + 5.5, -87 + bob], 1.2, GOLD[2], 6);
  },

  zephyra(c, { t, ph, a = 0 }) {
    const sw = sine(2.1 * t);
    const wv = sine(2.6 * t + 0.8);
    const bob = 0.9 * sine(1.8 * t);
    const moving = ph != null;
    const strideA = stepOffset(ph, -4, 8.5);
    const strideB = stepOffset(moving ? ph + HALF_TURN : null, 4, 8.5);
    const atk = a * 8.5;
    const breeze = (moving ? 5 : 0) + 2.4 * sw;

    // 1. Flowing teal vanguard cape with pale-mint inner lining
    clothShape(
      c,
      [-6, -65 + bob, -13, -46, -21 - breeze * 0.5, -24, -28 - breeze, -6 + wv, -14 - breeze * 0.4, -10, -4, -6, 2, -26, 6, -58 + bob],
      ZEPHYRA_TEAL,
      [
        [[-10, -56, -18, -28, -24 - breeze * 0.7, -9], 4.5, 2],
        [[-4, -48, -8, -24, -12, -10], 4, 0],
      ],
      1,
    );
    shape(c, [-10, -28, -16 - breeze * 0.3, -10, -4, -7, 0, -26], "#c2f4e4", 0.55);

    // 2. Swept silver-mint ponytail streaming dynamically behind her
    paintHairFlow(
      c,
      [
        [-3, -81 + bob, -13, -83 + bob + sw, -21 - breeze * 0.5, -72 + bob + wv, -29 - breeze, -56 + 1.8 * sw, 9.5],
        [-5, -79 + bob, -15, -76 + bob, -23 - breeze * 0.6, -64 + 1.5 * sw, -32 - breeze, -50 + 2 * wv, 6.2],
      ],
      ZEPHYRA_HAIR,
    );

    // 3. Armored legs & silver vanguard greaves
    if (strideA) {
      paintArm(c, -4, -32, strideA[0], strideA[1], 6.8, "#1b4046", "#b8d0d8", 2, strideA[2], 1.05);
      paintArm(c, 4, -32, strideB[0], strideB[1], 7.2, "#245258", "#d2e8ee", 2, strideB[2], 1.05);
    } else {
      paintArm(c, -4, -32, -11, 0, 7, "#1b4046", "#b8d0d8", 3, 0.1, 1.05);
      paintArm(c, 4, -32, 10, 0, 7.4, "#245258", "#d2e8ee", 3, -0.02, 1.05);
    }

    // Layered teal vanguard tasset skirt
    clothShape(c, [-8, -35, -13, -18, -5, -15, -2, -33], ["#0b3c38", "#146258", "#329886"], [], 0.9);
    clothShape(c, [8, -35, 13, -18, 5, -15, 2, -33], ["#0b3c38", "#146258", "#329886"], [], 0.9);
    clothShape(c, [-4.5, -35, -5.5, -15, 1, -11, 6.5, -15, 5, -35], ZEPHYRA_TEAL, [[[0.5, -33, 0.8, -14], 2.5, 2]], 0.95);
    ribbon(c, [-4.8, -16.5, 1, -13, 6, -16.5], 1.4, GOLD[1], 6);

    // 4. Back arm
    outlinedRibbon(c, [-7, -61 + bob, -14, -51 + bob, -10, -40 + bob], [5.8, 4.2], ZEPHYRA_TEAL[1]);
    oval(c, -9.5, -39 + bob, 2.5, 2.3, "#cde4ea");

    // 5. Gleaming silver-teal cuirass
    clothShape(
      c,
      [-8, -66 + bob, -9.5, -52 + bob, -7.5, -36, 0, -33, 7.5, -36, 9.5, -52 + bob, 8, -66 + bob, 0, -69 + bob],
      ZEPHYRA_SILVER_CLOTH,
      [
        [[-4.5, -62 + bob, -4.5, -38], 4.2, 2],
        [[5.5, -62 + bob, 5.5, -38], 4.5, 0],
      ],
      1.05,
    );
    shape(c, [-3.4, -67.5 + bob, 1.2, -55 + bob, 5.6, -67.5 + bob], ZEPHYRA_TEAL[1], 0.6);
    ribbon(c, [-7.5, -50 + bob, 1, -44 + bob, 8, -50 + bob], 2.1, "#26be8a", 8);
    ribbon(c, [-8.2, -37.5, 0, -35.5, 8.2, -37.5], 3.5, "#144a48", 6);
    oval(c, 1, -36.2, 2.5, 2.2, GOLD[1]);
    oval(c, 1, -36.2, 1.4, 1.4, "#34d399");

    // 6. Razor-sharp crescent poleaxe held diagonally forward with fluttering emerald pennant
    c.save();
    c.translate(13.5 + atk * 0.78, -49 + bob + 0.6 * sw);
    c.rotate(0.58 + a * 0.24);
    outlinedRibbon(c, [0, 33, 0, -34], [2.2, 2.4], "#8eaab6", 1.15);
    ribbon(c, [0, -14, 0, -28], 3.4, GOLD[1], 4);
    // Fluttering emerald wind pennant below poleaxe socket
    clothShape(
      c,
      [-1.5, -20, -10, -18 + sw, -18 - 2 * wv, -23 + 1.5 * sw, -25 - 2.5 * sw, -18 + 2 * wv, -14, -13, -1.5, -15],
      ["#127a5e", "#28c890", "#9ef8d8"],
      [[[-4, -17, -16, -19 + sw], 2.2, 2]],
      0.85,
    );
    // Focused wind-glint along blade arc only (avoids any round glowing disc silhouette!)
    if (a > 0.05) glow(c, 15, -35, 13 + 7 * a, "#34d399", 0.22 + 0.36 * a);
    // Dark-steel poleaxe collar & aggressive concave-swept crescent axe head
    const crescentHead = [
      1.6, -40,
      7.5, -42.5,
      16.5, -49.5,
      21.5, -39,
      20.5, -28,
      13.5, -18.5,
      7.0, -24.5,
      1.6, -26.5,
      5.2, -30.5,
      5.2, -36,
    ];
    fillPoly(c, crescentHead, "#3a5b68");
    // Swept gleaming silver outer cutting bevel
    fillPoly(c, [12.5, -45.5, 16.5, -49.5, 21.5, -39, 20.5, -28, 13.5, -18.5, 11.0, -21.8, 16.2, -29.2, 17.0, -38.0], "#ecfbf8");
    // Crisp dark-steel inner fuller / cutout carving unmistakable crescent depth
    fillPoly(c, [4.6, -37.2, 10.6, -40.8, 13.4, -34.2, 12.6, -28.4, 9.6, -25.6, 4.6, -28.6, 6.8, -32.8], "#1c333e");
    // Razor outline & subtle emerald wind-edge gleam
    c.save();
    c.beginPath();
    for (let i = 0; i < crescentHead.length; i += 2) i ? c.lineTo(crescentHead[i], crescentHead[i + 1]) : c.moveTo(crescentHead[i], crescentHead[i + 1]);
    c.closePath();
    c.strokeStyle = "#19323d";
    c.lineWidth = 1.05;
    c.stroke();
    c.restore();
    ribbon(c, [16.2, -48.6, 20.8, -38.8, 19.8, -28.2, 13.6, -19.2], 1.6, "#34d399", 8);
    ribbon(c, [16.0, -47.2, 19.6, -38.4, 18.8, -28.8, 13.4, -20.6], 0.85, "#ffffff", 8);
    // Sharp armored dark-steel back-beak fluke
    fillPoly(c, [-1.5, -39, -13.5, -41.5, -7.2, -33.2, -1.5, -30.5], "#456472");
    fillPoly(c, [-1.8, -38.4, -12.8, -40.8, -8.5, -37.2, -1.8, -35.8], "#cde4ec");
    strokeSpline(c, [-1.5, -39, -13.5, -41.5, -7.2, -33.2, -1.5, -30.5], "#19323d", 0.9);
    // Tall needle-sharp diamond top spear point with dark-steel/silver split center ridge
    fillPoly(c, [-2.5, -33, -2.0, -44, 0, -58, 2.0, -44, 2.5, -33], "#dceef4");
    fillPoly(c, [0, -33, 0, -58, 2.0, -44, 2.5, -33], "#4a6c7a");
    strokeSpline(c, [-2.5, -33, -2.0, -44, 0, -58, 2.0, -44, 2.5, -33], "#19323d", 0.95);
    ribbon(c, [0, -34, 0, -55], 0.85, "#ffffff", 5);
    paintGem(c, 0, -33.5, 2.4, 3.4, "#24c68c", "#0f5e48");
    if (a > 0.08) sparkle(c, 16.5, -49, 3.2 + 1.8 * a, "#ffffff");
    c.restore();

    // 7. Front arm gripping halberd shaft
    outlinedRibbon(c, [7, -60 + bob, 13.5, -52 + bob, 15.6 + atk * 0.65, -49.5 + bob + 0.5 * sw], [5.8, 4.2], ZEPHYRA_TEAL[1]);
    ribbon(c, [13, -51.5 + bob, 15.3 + atk * 0.65, -49.8 + bob + 0.5 * sw], 4.8, "#d4eaef", 4);
    oval(c, 16.6 + atk * 0.65, -49.2 + bob + 0.5 * sw, 2.4, 2.2, "#d8eef4");

    // 8. Winged silver-teal pauldrons on both shoulders
    const paintWingPauldron = (wx, wy, dir, sc) => {
      c.save();
      c.translate(wx, wy);
      c.scale(dir * sc, sc);
      shape(c, [0, -1, -8, -8, -17, -16, -21, -24, -14, -20, -10, -20, -9, -15, -4, -13, 1, -4], "#e8faf6", 0.9, "#48747e");
      ribbon(c, [-3, -5, -11, -13, -18, -21], 1.4, "#24a886", 5);
      shape(c, [-1, 2, -9, -2, -16, -7, -20, -13, -12, -11, -5, -9, 2, -1], "#4fd4ae", 0.85, "#16705a");
      shape(c, [-5, -5, 2, -6, 6, -1, 4, 5, -4, 5, -8, 0], "#c4dae0", 0.9, "#486876");
      ribbon(c, [-5, -3, 1, -4, 4, 0], 1.4, "#ffffff", 4);
      c.restore();
    };
    paintWingPauldron(-8, -62 + bob, 1, 0.95);
    paintWingPauldron(8, -62 + bob, -1, 0.74);

    // 9. Head, windswept silver-mint hair & emerald circlet
    paintFigureHead(c, 1, -78 + bob, 8.4, "#f4d2bc", {
      sh: "#a8787c",
      ec: "#149e70",
      bc: "#2f7868",
      bl: "#e68e86",
      b: 1.0,
      sm: 0.02,
      w: 0.96,
      l: 1.04,
    });
    shape(
      c,
      [-7, -73 + bob, -9.6, -80 + bob, -6, -88 + bob, 1, -90 + bob, 7.6, -87 + bob, 9.4, -81 + bob, 6, -84 + bob, 1, -83 + bob, -2.6, -78 + bob, -4.4, -71 + bob],
      ZEPHYRA_HAIR[1],
      0.7,
      mixColor(ZEPHYRA_HAIR[0], EDGE_INK, 0.3),
    );
    paintHairFlow(
      c,
      [
        [1, -88 + bob, -5, -82 + bob, -5, -73 + bob, -8 + 0.5 * sw, -65 + bob, 5.2],
        [4, -88 + bob, 8.6, -82 + bob, 8, -76 + bob, 9.5, -69 + bob, 3.2],
      ],
      ZEPHYRA_HAIR,
    );
    ribbon(c, [-6, -84.5 + bob, 1.5, -84 + bob, 8.4, -83 + bob], 1.8, "#e6f8fc", 6);
    paintGem(c, 4.4, -84 + bob, 1.9, 2.6, "#34d399", "#0f6e52");
  },

  nyx(c, { t, ph, a = 0 }) {
    const sw = sine(1.5 * t);
    const wv = sine(1.9 * t + 1);
    const floatY = ph == null ? -6.5 - 2.2 * sine(1.5 * t) : -1.5 - 1.6 * Math.abs(sine(ph));

    c.save();
    c.translate(0, floatY);

    // 1. Floating geometric rainbow-prism halo behind head/upper back
    c.save();
    c.translate(-1, -78);
    c.rotate(0.08 * sw);
    paintPrismHalo(c, 0, 0, 23, 22, 0.76, 0.24 + 0.16 * a);
    c.restore();

    // 2. Long flowing deep starlit-violet back hair
    paintHairFlow(
      c,
      [
        [-3, -82, -12, -66, -13, -44, -20 + 2.2 * sw, -20, 9.5],
        [0, -82, -8, -60, -8, -38, -12 + 1.8 * wv, -16, 8.2],
        [-5, -80, -17, -64, -20, -46, -28 + 2.6 * sw, -32, 6.4],
      ],
      NYX_HAIR,
    );

    // 3. Dark astral floor-length robes with prismatic geometric embroidery
    clothShape(
      c,
      [-6.5, -64, -8.5, -50, -6.5, -40, -12, -20, -19 + 1.5 * sw, -2, -9 + sw, 2, 0, -1, 9 + wv, 2, 16 + 1.3 * wv, -2, 11, -20, 6.5, -40, 8.5, -50, 6.5, -64],
      NYX_ROBE,
      [
        [[-4, -40, -9, -18, -14 + sw, 0], 5, 2],
        [[5, -40, 8, -18, 10 + wv, 0], 4.5, 0],
      ],
      1.05,
    );
    // Lighter astral center panel
    shape(c, [-3.4, -40, -8, -2, 9, -2, 4, -40], "#2e2162", 0.5);
    // Gold astral hem ribbon
    ribbon(c, [-18.2 + 1.5 * sw, -3.2, -9 + sw, 0.8, 0, -2.2, 9 + wv, 0.8, 15.2 + 1.3 * wv, -3.2], 1.6, GOLD[1], 12);
    // Prismatic embroidered gems & starlight glints on skirt
    paintGem(c, 0.6, -21, 2.5, 3.8, "#6fe3ff", "#1c588a");
    paintGem(c, -6.2, -13, 1.7, 2.6, "#ff8bf0", "#6e2478");
    paintGem(c, 7.2, -13, 1.7, 2.6, "#ffd86b", "#8a5a18");
    for (const [sx, sy] of [
      [-9.5, -24],
      [8.5, -25],
      [-3, -8],
      [4.2, -8.4],
    ]) {
      sparkle(c, sx, sy, 1.6, "#fff6d8");
    }

    // 4. Sweeping back astral sleeve
    clothShape(c, [-5, -62, -13, -52, -17 + sw, -36, -11, -34, -5, -48], ["#1a133c", "#2d215e", "#5642a2"], [], 0.95);
    ribbon(c, [-16.8 + sw, -37.2, -11.4, -35.4], 1.7, GOLD[2], 4);

    // 5. Astral bodice with prism sigil & belt
    clothShape(c, [-6.5, -65, -7.5, -52, -6, -40, 0, -37.5, 6.2, -40, 7.5, -52, 6.5, -65, 0, -68], ["#1a133c", "#2c205c", "#54409e"], [], 1);
    ribbon(c, [-5.6, -63, 0.8, -53, 6.2, -63], 1.4, GOLD[2], 6);
    paintPrismOctahedron(c, 0.8, -54, 3.2, 4.4);
    ribbon(c, [-6.8, -41, 0, -39, 6.8, -41], 3, "#140e2a", 6);
    oval(c, 0.8, -39.8, 2.2, 2, GOLD[1]);
    oval(c, 0.8, -39.8, 1.2, 1.2, "#ff8bf0");

    // 6. Prism scepter cradling floating rainbow octahedron
    const scepX = 21 + a * 4;
    const octaY = -83 + 1.6 * sw - a * 3.5;
    outlinedRibbon(c, [scepX, 2 - 0.3 * floatY, scepX + 0.5, -42, scepX + 1, -68], [2, 2.2], "#3d2c6c", 1.15);
    ribbon(c, [scepX + 0.6, -52, scepX + 1, -66], 2.8, GOLD[1], 5);
    // Golden geometric diamond cradle at top of scepter
    shape(c, [scepX - 6, -75, scepX + 1, -67, scepX + 8, -75, scepX + 5.5, -77.5, scepX + 1, -70.5, scepX - 3.5, -77.5], GOLD[1], 0.85, EDGE_INK);
    // Floating rainbow octahedron
    glow(c, scepX + 1, octaY, 16 + 7 * a, "#e879f9", 0.45 + 0.32 * a);
    glow(c, scepX + 1, octaY - 2, 11 + 4 * a, "#6fe3ff", 0.42 + 0.25 * a);
    paintPrismOctahedron(c, scepX + 1, octaY, 6 + a * 1, 8.6 + a * 1.2);
    sparkle(c, scepX + 1, octaY - 9.8 - a * 1.2, 2.6 + 0.5 * sine(3 * t) + a * 1.2, "#ffffff");

    // 7. Front wide astral sleeve & hand gripping scepter
    clothShape(c, [5, -62, 13, -56, scepX, -51, scepX - 1.5, -43, 10, -42, 4, -52], ["#1a133c", "#2d215e", "#5642a2"], [[[8, -56, 15, -48], 3, 2]], 0.95);
    ribbon(c, [scepX - 0.5, -51.5, scepX - 1.6, -43.5], 1.8, GOLD[2], 5);
    oval(c, scepX + 0.4, -48, 2.4, 2.2, "#ebd9f4");

    // 8. Pale-lavender neck, head, deep starlit-violet hair & golden astral diadem
    shape(c, [-3, -72, -3, -65, 3, -63, 5, -70], "#e0c8ec", 0.75);
    paintFigureHead(c, 0, -78, 8.6, "#ebd9f4", {
      sh: "#8a6ca8",
      ec: "#c846df",
      bc: "#5c3e94",
      bl: "#d994cc",
      w: 0.92,
      l: 1.08,
      sm: 0.05,
    });
    shape(
      c,
      [-7, -72, -9.4, -80, -6, -87.4, 1, -89.4, 7, -86.4, 8.2, -81, 4, -84.4, 0, -82, -2.6, -76, -4, -68],
      NYX_HAIR[1],
      0.7,
      mixColor(NYX_HAIR[0], EDGE_INK, 0.3),
    );
    paintHairFlow(
      c,
      [
        [-1, -86, -6, -78, -4, -68, -8 + 0.6 * sw, -54, 5.4],
        [5, -86.6, 8.8, -80, 7.2, -73, 9 + 0.5 * wv, -60, 3],
      ],
      NYX_HAIR,
    );
    // Golden astral diadem & white-prism diamond
    ribbon(c, [-5.2, -84.2, 1, -83.4, 7.8, -82.6], 1.6, GOLD[1], 6);
    paintPrismOctahedron(c, 4.6, -83.6, 2.2, 3.2);

    c.restore();
  },
};

const HERO_ELEMENT = {
  corvus: "water",
  ashara: "fire",
  zephyra: "wind",
  nyx: "prism",
};

const HERO_HEIGHT = {
  corvus: 102,
  ashara: 94,
  zephyra: 98,
  nyx: 104,
};

export const ACT2B_HERO_PACK = { FACE, FIG, HERO_ELEMENT, HERO_HEIGHT };
