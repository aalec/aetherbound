// D1 Crisp Botanical — Act II Heroes (Part A: Mira, Veyra, Cinder, Kestrel, Doran)
// Painted portraits (FACE) and animated full-body figures (FIG) matching the D1 starter art kit.
import { D1_KIT } from "./d1Art.js";

const {
  HALF_TURN,
  INK,
  EDGE_INK,
  UMBER,
  GOLD,
  LEAF_RAMPS,
  sine,
  cosine,
  lerp,
  seededRandom,
  mixColor,
  rgba,
  varyColor,
  shape,
  fillPoly,
  clipToShape,
  oval,
  strokeSpline,
  ribbon,
  outlinedRibbon,
  blob,
  dab,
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
  paintFlower,
  ridgeOutline,
  paintPortraitSky,
  paintPortraitNeck,
  paintPortraitEye,
  paintFigureHead,
  paintArm,
  stepOffset,
} = D1_KIT;

// Hair & material ramps matching the 4-stop D1 convention [shadow, mid, light, specular]
const MIRA_HAIR = ["#4e2a14", "#7d4522", "#b06c3c", "#e0a66e"];
const VEYRA_HAIR = ["#5a8cb0", "#98cde8", "#d4f0ff", "#ffffff"];
const CINDER_HAIR = ["#1f1722", "#3a2e42", "#6c5472", "#ff8636"];
const CINDER_EMBER = ["#8a1f18", "#d9421c", "#ff8636", "#ffd36b"];
const KESTREL_HAIR = ["#122624", "#1f3d38", "#3a695f", "#74ad9c"];

const ICE_CRYSTAL = ["#1f70b8", "#58c4f0", "#b8efff", "#ffffff"];
const BASALT_PLATE = ["#221c26", "#443c46", "#6c6270", "#988e9c"];
const DORAN_GRANITE = ["#3a3f4a", "#6e7582", "#a2aab6", "#dce0e8"];
const DORAN_BASALT = ["#242730", "#4b515e", "#767d8c", "#aeb4c2"];
const DORAN_HORN = ["#484d58", "#8d94a0", "#c2c8d2", "#eef2f6"];

const HERO_ELEMENT = {
  mira: "earth",
  veyra: "water",
  cinder: "fire",
  kestrel: "wind",
  doran: "earth",
};

const HERO_HEIGHT = {
  mira: 102,
  veyra: 100,
  cinder: 98,
  kestrel: 92,
  doran: 112,
};

// ============================================================================
// PORTRAITS (126x136 canvas, cropped around [16, 12, 94])
// ============================================================================

const FACE = {
  // --------------------------------------------------------------------------
  // MIRA — Wandering herbalist: broad leaf-pinned mossy hat, chestnut hair,
  // warm honey skin, golden-amber eyes, moss cape over ochre travel dress.
  // --------------------------------------------------------------------------
  mira: {
    piv: [63, 100],
    tilt: 0.04,
    bg(c, a, rng) {
      paintPortraitSky(c, ["#7ea868", "#c4d684", "#f8e8b4"], rng);
      softSpot(c, 28, 30, 32, 24, "#fff6cf", 0.52);
      // Soft woodland meadow hills
      shape(c, ridgeOutline(0, 126, 136, 94, 7, rng, 5), rgba("#6f9852", 0.65), 0);
      shape(c, ridgeOutline(0, 126, 136, 110, 6, rng, 5), rgba("#4e7638", 0.72), 0);
      // Framing sunlit boughs & tiny herb blossoms
      c.save();
      c.globalAlpha = 0.78;
      foliageMass(c, 12, 20, 26, 16, LEAF_RAMPS[0], rng);
      foliageMass(c, 114, 24, 24, 15, LEAF_RAMPS[1], rng);
      c.restore();
      for (let i = 0; i < 6; i++) {
        paintFlower(c, rng.r(10, 116), rng.r(88, 128), rng.r(3.2, 4.8), rng.pick(["#fff4d8", "#f6d268", "#f4a498"]), rng, i % 2);
      }
      for (let i = 0; i < 10; i++) {
        sparkle(c, rng.r(10, 116), rng.r(16, 98), rng.r(0.8, 1.8), rgba("#fff8dc", rng.r(0.45, 0.85)));
      }
    },
    back(c, a, rng) {
      // Back underside of the broad mossy hat brim wrapping behind head
      clothShape(
        c,
        [15, 48, 34, 41, 63, 39, 92, 41, 111, 48, 102, 55, 63, 52, 24, 55],
        ["#2d461a", "#426124", "#658632"],
        [[[26, 48, 63, 45, 100, 48], 5, 0]],
        1,
      );
      // Flowing chestnut hair behind shoulders
      paintPanelShape(
        c,
        [63, 36, 41, 42, 31, 60, 27, 86, 22, 112, 20, 140, 106, 140, 104, 112, 99, 86, 95, 60, 85, 42],
        MIRA_HAIR,
        [
          [[38, 48, 31, 86, 25, 136], 10, 0, 0.75],
          [[88, 48, 95, 86, 102, 136], 13, 0, 0.82],
          [[50, 66, 44, 102, 40, 138], 8, 2, 0.45],
          [[76, 66, 82, 102, 86, 138], 10, 0, 0.65],
          [[35, 62, 29, 98, 28, 134], 2.8, 3, 0.65],
        ],
      );
    },
    body(c, a, rng) {
      // Warm honey neck
      const neck = [56, 86, 55, 104, 47, 112, 63, 124, 80, 112, 71, 104, 70, 86];
      shape(c, neck, "#e0ae84", 0);
      clipToShape(c, neck, () => softSpot(c, 65, 93, 21, 14, "#9a5d3e", 0.92));
      strokeSpline(c, [56, 92, 55, 104, 48, 111], rgba(EDGE_INK, 0.36), 0.6);
      strokeSpline(c, [70, 92, 71, 104, 79, 111], rgba(EDGE_INK, 0.36), 0.6);

      // Ochre travel dress with cream front panel
      clothShape(
        c,
        [16, 142, 22, 120, 38, 110, 52, 106, 63, 118, 74, 106, 88, 110, 104, 120, 110, 142],
        ["#684518", "#9a6c2a", "#d2a24c"],
        [
          [[36, 114, 30, 142], 7, 2],
          [[88, 114, 96, 142], 9, 0],
        ],
      );
      clothShape(
        c,
        [50, 108, 63, 120, 76, 108, 82, 142, 44, 142],
        ["#c8b082", "#f4e4bc", "#fffdf2"],
        [
          [[56, 118, 54, 142], 4.5, 0],
          [[70, 118, 72, 142], 5, 0],
        ],
      );

      // Leather satchel strap crossing chest
      outlinedRibbon(c, [77, 106, 64, 122, 48, 142], 4.2, "#6c4224", 1);
      ribbon(c, [76, 106, 63, 122, 47, 142], 1.2, "#a87242", 8);

      // Scalloped moss shoulder-cape
      clothShape(
        c,
        [10, 138, 16, 120, 30, 110, 48, 104, 63, 116, 78, 104, 96, 110, 110, 120, 116, 138, 99, 128, 84, 133, 72, 123, 63, 129, 54, 123, 42, 133, 27, 128],
        ["#36521e", "#56782c", "#8eb246"],
        [
          [[30, 112, 24, 128], 6, 2],
          [[46, 108, 44, 128], 5, 0],
          [[82, 108, 86, 128], 6, 0],
          [[98, 112, 104, 128], 7, 0],
        ],
      );
      // Botanical moss speckles on cape
      for (let i = 0; i < 14; i++) {
        dab(c, rng.r(20, 106), rng.r(110, 130), rng.r(1.5, 2.8), rgba(rng.pick(["#9cc44a", "#c6dc68", "#3a5a20"]), 0.65), rng.r(-0.6, 0.6), 0.7);
      }
      // Golden herbal leaf clasp at throat
      oval(c, 63, 116.5, 4.4, 4.2, EDGE_INK);
      oval(c, 63, 116.5, 3.4, 3.2, GOLD[1]);
      oval(c, 61.8, 115.4, 1.3, 1.2, GOLD[2]);
      leaf(c, 65.5, 117, 9, 0.45, "#8ab03a", 0.75);
    },
    head(c, a, shut) {
      paintPortraitNeck(c, {
        cx: 63,
        o: [63, 33, 49, 38, 43, 51, 43, 65, 46, 79, 53, 90, 60, 96, 66, 96, 73, 90, 80, 79, 83, 65, 83, 51, 77, 38],
        skin: "#ebc096",
        sh: "#a86846",
        li: "#ffe4c0",
        bl: "#e27e68",
        by: 76.5,
        ba: 0.46,
        br: 9.5,
      });
      const eye = { col: "#d08a18", w: 6.1, h: 5.5, ir: 3.6, tilt: -0.04, lid: 1.65, lo: 0.78, gy: 0.35, lash: 1.4, shut, smile: 1 };
      paintPortraitEye(c, 52.8, 66.8, -1, eye);
      paintPortraitEye(c, 73.4, 66.8, 1, eye);
      // Warm chestnut brows
      ribbon(c, [46, 58.6, 51.4, 55.8, 58.2, 57.6], 1.6, "#5c3218", 7);
      ribbon(c, [80.2, 58.6, 74.8, 55.8, 68, 57.6], 1.6, "#5c3218", 7);
      // Nose & gentle warm smile
      softSpot(c, 65.4, 74.6, 2.5, 6.2, "#a86846", 0.38);
      softSpot(c, 63.2, 80, 4.4, 1.8, "#9c5c3e", 0.55);
      ribbon(c, [61.4, 79.2, 63.1, 79.8, 64.8, 79.1], 0.6, rgba("#8c4e36", 0.44), 5);
      softSpot(c, 62.3, 73.6, 1.7, 5.6, "#fff2da", 0.72);
      ribbon(c, [56.2, 84.2, 59.8, 86, 63.2, 86.5, 66.8, 85.9, 70.2, 84], 1.0, rgba("#984a40", 0.78), 8);
      shape(c, [59.4, 86.5, 63.2, 87, 67, 86.4, 63.2, 89.2], rgba("#d47568", 0.72), 0);
      ribbon(c, [60.8, 91.2, 65.6, 91.1], 0.7, rgba("#9a5a42", 0.48), 4);
    },
    front(c, a, rng) {
      const h = MIRA_HAIR;
      // Soft side-parted chestnut bangs tucked cleanly beneath the hat brim
      paintPanelShape(
        c,
        [60, 38, 44, 42, 37, 54, 36, 68, 40, 74, 44, 62, 51, 51, 61, 46, 73, 50, 81, 60, 85, 73, 89, 64, 88, 50, 80, 40],
        h,
        [
          [[58, 41, 45, 50, 39, 68], 4, 2, 0.75],
          [[64, 42, 78, 50, 85, 68], 4.2, 0, 0.75],
          [[55, 42, 46, 48, 41, 58], 1.8, 3, 0.65],
        ],
      );
      // Warm shoulder-framing chestnut locks
      paintLockGroup(
        c,
        [
          [40, 52, 33, 72, 39, 94, 31, 116, 36, 136, 10.5],
          [38, 60, 29, 82, 31, 106, 23, 128, 7.5],
          [43, 56, 42, 70, 46, 84, 43, 96, 4.2],
        ],
        h,
      );
      paintLockGroup(
        c,
        [
          [86, 52, 93, 72, 87, 94, 95, 116, 90, 136, 10.5],
          [88, 60, 97, 82, 95, 106, 103, 128, 7.5],
          [83, 56, 84, 70, 80, 84, 83, 96, 4.2],
        ],
        h,
      );
    },
    top(c, a, rng) {
      // Broad mossy-green herbalist hat framed cleanly in y = 14..50
      // Front upper brim arching neatly above the brows
      clothShape(
        c,
        [15, 47, 29, 39, 48, 35, 63, 34, 78, 35, 97, 39, 111, 47, 98, 49, 80, 44, 63, 42.5, 46, 44, 28, 49],
        ["#395420", "#5f7d32", "#92b44a"],
        [
          [[24, 45, 48, 38, 76, 38], 3.8, 2],
          [[68, 39, 94, 42, 106, 47], 4.5, 0],
        ],
        1.1,
      );
      // Softly bent conical crown (y = 14..38)
      clothShape(
        c,
        [37, 39, 40, 27, 48, 19, 60, 15.5, 72, 16, 78, 20, 74, 23, 81, 28, 88, 39, 63, 36.5],
        ["#3d5a22", "#6c8f3a", "#a2c456"],
        [
          [[44, 34, 51, 22, 62, 17], 5, 2],
          [[72, 22, 80, 30, 84, 38], 6, 0],
          [[56, 20, 54, 30, 52, 36], 2.4, 0],
        ],
        1.05,
      );
      // Warm leather hatband
      clothShape(
        c,
        [36.5, 39.5, 50, 36, 63, 35, 76, 36, 89, 39.5, 89.5, 35.5, 76, 32, 63, 31, 50, 32, 37.5, 35.5],
        ["#4a2812", "#7a4520", "#b2703a"],
        [[[42, 36, 63, 33, 84, 36], 2.2, 2]],
        0.9,
      );
      // Golden autumn leaf & brass pin tucked into hatband
      leaf(c, 74, 34.5, 19, -0.45, "#e8a13a", 0.95);
      ribbon(c, [76, 33.5, 86, 29], 1.1, rgba("#fff0b0", 0.75), 5);
      leaf(c, 76, 36, 11, 0.12, "#a0c446", 0.8);
      oval(c, 73.5, 35.2, 3.2, 3.2, EDGE_INK);
      oval(c, 73.5, 35.2, 2.3, 2.3, GOLD[1]);
      oval(c, 72.7, 34.4, 0.9, 0.9, GOLD[2]);
    },
  },

  // --------------------------------------------------------------------------
  // VEYRA — Frostbinder: porcelain-ivory skin, glacier-cyan eyes, ice-white
  // winter hair, 3-spike crystal circlet, frost-blue crystalline mantle.
  // --------------------------------------------------------------------------
  veyra: {
    piv: [63, 100],
    tilt: -0.03,
    bg(c, a, rng) {
      paintPortraitSky(c, ["#253d68", "#4c7aa4", "#9bcbe4"], rng);
      // Sweeping twilight aurora ribbons (kept subtle so hair & crown pop cleanly)
      ribbon(c, [-8, 38, 28, 26, 72, 34, 134, 16], [13, 6], rgba("#6ee7e0", 0.2), 14);
      ribbon(c, [-6, 62, 36, 52, 86, 60, 132, 44], [12, 6], rgba("#88b8e6", 0.22), 14);
      ribbon(c, [8, 30, 48, 22, 92, 28, 128, 20], [4, 1.8], rgba("#d4f4ff", 0.26), 12);
      // Low glacial mist along bottom only (preserves dark indigo behind hair/crown)
      for (let i = 0; i < 6; i++) {
        blob(c, rng.r(0, 126), rng.r(104, 136), rng.r(18, 34), rng.r(7, 14), rng, rgba("#cbe9f8", 0.24), 0.2);
      }
      for (let i = 0; i < 16; i++) {
        sparkle(c, rng.r(6, 120), rng.r(6, 104), rng.r(0.8, 2.2), rgba("#e8f8ff", rng.r(0.45, 0.9)));
      }
    },
    back(c, a, rng) {
      const h = ["#4272a2", "#8fc4e6", "#d4f0ff", "#ffffff"];
      // Sleek winter hair behind neck & shoulders with rich glacier-blue shadow troughs
      paintPanelShape(
        c,
        [63, 24, 43, 29, 33, 46, 30, 72, 25, 102, 22, 140, 104, 140, 101, 102, 96, 72, 93, 46, 83, 29],
        h,
        [
          [[38, 38, 32, 80, 26, 136], 11, 0, 0.85],
          [[88, 38, 94, 80, 100, 136], 14, 0, 0.9],
          [[48, 56, 42, 98, 38, 136], 7, 2, 0.6],
          [[76, 56, 82, 98, 86, 136], 9, 0, 0.78],
          [[36, 52, 32, 90, 30, 134], 2.5, 3, 0.85],
        ],
      );
      // Deep glacier-blue shadow creases behind jaw and along outer hair volume
      ribbon(c, [41, 66, 36, 98, 33, 134], 4.2, rgba("#5889b8", 0.62), 10);
      ribbon(c, [85, 66, 90, 98, 93, 134], 4.8, rgba("#4474a4", 0.72), 10);
    },
    body(c, a, rng) {
      // Cool porcelain neck with gentle warm-porcelain undertone
      const neck = [56, 86, 55, 104, 48, 112, 63, 124, 78, 112, 71, 104, 70, 86];
      shape(c, neck, "#eadce4", 0);
      clipToShape(c, neck, () => softSpot(c, 65, 93, 20, 14, "#8e8cb2", 0.92));
      strokeSpline(c, [56, 92, 55, 104, 49, 111], rgba("#3d5a7c", 0.44), 0.65);
      strokeSpline(c, [70, 92, 71, 104, 77, 111], rgba("#3d5a7c", 0.44), 0.65);

      // Deep glacial-blue frostbinder robe + ice-white stole
      clothShape(
        c,
        [10, 142, 16, 122, 34, 112, 50, 106, 63, 118, 76, 106, 92, 112, 110, 122, 116, 142],
        ["#123c6c", "#1e62a0", "#5aaae0"],
        [
          [[32, 116, 26, 142], 8, 2],
          [[92, 116, 100, 142], 10, 0],
        ],
      );
      clothShape(
        c,
        [49, 108, 63, 122, 77, 108, 82, 142, 44, 142],
        ["#9ac6e4", "#e4f8ff", "#ffffff"],
        [[[58, 124, 56, 142], 4, 0]],
      );
      // Frost-blue crystalline shoulder mantle with icicle hem
      clothShape(
        c,
        [12, 134, 20, 114, 38, 105, 52, 104, 63, 115, 74, 104, 88, 105, 106, 114, 114, 134, 100, 125, 90, 136, 78, 124, 63, 136, 48, 124, 36, 136, 26, 125],
        ["#1e64a4", "#68c6f2", "#e2faff"],
        [
          [[28, 112, 24, 126], 5, 2],
          [[46, 108, 44, 124], 4, 2],
          [[82, 108, 88, 128], 6, 0],
          [[100, 114, 106, 128], 7, 0],
        ],
        1.05,
      );
      ribbon(c, [24, 114, 48, 119, 63, 122, 78, 119, 102, 114], 1.5, rgba("#ffffff", 0.8), 10);
      // Sapphire & frost brooch at throat
      shape(c, [63, 111, 57, 118, 63, 126, 69, 118], "#1c62b4", 1.1, "#183a62");
      fillPoly(c, [63, 112.2, 58.2, 118, 63, 119.5], "#b8f0ff");
      fillPoly(c, [63, 112.2, 67.8, 118, 63, 119.5], "#58beee");
      oval(c, 61.4, 116.4, 1.2, 1.5, "#ffffff");
    },
    head(c, a, shut) {
      // Warm-ivory porcelain skin clearly separated in hue & value from cool glacier hair
      paintPortraitNeck(c, {
        cx: 63,
        o: [63, 30, 49, 35, 43, 49, 43.2, 64, 46.5, 78, 53.5, 89.5, 60, 95.5, 66, 95.5, 72.5, 89.5, 79.5, 78, 82.8, 64, 83, 49, 77, 35],
        skin: "#f6eae8",
        sh: "#9c8fb2",
        li: "#fffaf8",
        bl: "#dc94ae",
        by: 76.5,
        ba: 0.34,
        br: 9.2,
      });
      const eye = { col: "#26a8ee", w: 6.2, h: 5.2, ir: 3.5, tilt: 0.03, lid: 1.75, lo: 0.78, gy: 0.2, lash: 1.5, shut };
      paintPortraitEye(c, 52.8, 66.4, -1, eye);
      paintPortraitEye(c, 73.4, 66.4, 1, eye);
      // Crisp glacier-blue brows
      ribbon(c, [45.6, 58.2, 51.4, 55.6, 58.4, 57.6], 1.65, "#3e76a6", 7);
      ribbon(c, [80.6, 58.2, 74.8, 55.6, 67.8, 57.6], 1.65, "#3e76a6", 7);
      // Refined nose & calm rose-plum lips
      softSpot(c, 65.2, 74.2, 2.4, 6.2, "#9a8ab0", 0.44);
      softSpot(c, 63.1, 79.6, 4.1, 1.7, "#8e7ea6", 0.56);
      ribbon(c, [61.4, 78.9, 63.1, 79.5, 64.7, 78.8], 0.55, rgba("#6e648c", 0.45), 5);
      softSpot(c, 62.3, 73.2, 1.5, 6, "#ffffff", 0.85);
      ribbon(c, [57.2, 84.4, 60.2, 85, 63.2, 85.2, 66.2, 84.9, 69.2, 84.2], 0.95, rgba("#8a526e", 0.78), 8);
      shape(c, [59.8, 85.7, 63.2, 86, 66.6, 85.6, 63.2, 88.2], rgba("#cb829c", 0.68), 0);
      softSpot(c, 63.2, 90.2, 3.8, 1.3, "#9c8fb2", 0.48);
    },
    front(c, a, rng) {
      const h = ["#4272a2", "#8ec4e6", "#d6f0ff", "#ffffff"];
      // Sleek winter bangs curving cleanly around her temples with richer glacier-blue shadow creases
      const bangs = [63, 24, 47, 28, 38, 42, 36, 62, 40, 74, 44, 60, 50, 48, 60, 44, 70, 46, 78, 54, 83, 66, 86, 75, 90, 62, 88, 42, 79, 28];
      paintPanelShape(
        c,
        bangs,
        h,
        [
          [[60, 27, 46, 38, 39, 66], 4.2, 2, 0.82],
          [[62, 30, 52, 40, 45, 56], 2.2, 3, 0.85],
          [[65, 29, 79, 40, 86, 66], 5.4, 0, 0.86],
          [[58, 31, 47, 43, 41, 64], 3.2, 0, 0.72],
          [[66, 28, 76, 38, 82, 54], 2, 3, 0.62],
        ],
      );
      // Explicit glacier-blue (#5889b8) shadow creases carving clear strands inside the ice-white hair
      clipToShape(c, bangs, () => {
        ribbon(c, [61, 25, 52, 38, 43, 58], 2.2, rgba("#5889b8", 0.72), 10);
        ribbon(c, [64, 25, 73, 38, 82, 58], 2.8, rgba("#5889b8", 0.78), 10);
        ribbon(c, [46, 34, 40, 48, 39, 68], 2.0, rgba("#5889b8", 0.65), 8);
        ribbon(c, [80, 34, 86, 48, 87, 68], 2.6, rgba("#4474a4", 0.75), 8);
        ribbon(c, [44, 52, 54, 45, 68, 46, 80, 54], 2.4, rgba("#5889b8", 0.62), 10);
      });
      paintLockGroup(
        c,
        [
          [40, 48, 34, 68, 37, 90, 32, 114, 37, 134, 9.5],
          [38, 58, 30, 82, 31, 106, 24, 128, 7],
          [43, 52, 43, 68, 46, 82, 44, 94, 3.8],
        ],
        h,
      );
      paintLockGroup(
        c,
        [
          [86, 48, 92, 68, 89, 90, 94, 114, 89, 134, 9.5],
          [88, 58, 96, 82, 95, 106, 102, 128, 7],
          [83, 52, 83, 68, 80, 82, 82, 94, 3.8],
        ],
        h,
      );
      // Crisp glacier-blue trough lines separating foreground locks from face
      ribbon(c, [41, 56, 39, 76, 36, 98], 1.5, rgba("#5889b8", 0.68), 8);
      ribbon(c, [85, 56, 87, 76, 90, 98], 1.7, rgba("#4a7aa8", 0.72), 8);
    },
    top(c, a, rng) {
      // Crisp 3-spike faceted ice-crystal circlet with deep glacier-blue shadow facets
      const crownCrystal = ["#164e8c", "#3a98d8", "#9ae4ff", "#ffffff"];
      // Cast shadow from circlet onto bangs so the crown sits with real depth
      ribbon(c, [42, 49, 52, 44.6, 63, 43.8, 74, 44.6, 84, 49], 2.6, rgba("#2c5888", 0.45), 14);
      ribbon(c, [41, 47.5, 51, 43, 63, 42, 75, 43, 85, 47.5], 3.5, "#15365c", 14);
      ribbon(c, [41, 47.5, 51, 43, 63, 42, 75, 43, 85, 47.5], 2.1, "#8cd2f5", 14);
      ribbon(c, [43, 46.8, 52, 42.4, 63, 41.5, 74, 42.4], 0.95, "#ffffff", 10);
      // Left, center, right crystal spires with distinct glacier-blue right-side shadow facets
      paintCrystal(c, 50.5, 43.5, 3.9, 16, -0.26, crownCrystal);
      paintCrystal(c, 75.5, 43.5, 3.9, 16, 0.26, crownCrystal);
      paintCrystal(c, 63, 43, 5.4, 24.5, 0, crownCrystal);
      // Sharp internal glacier-blue facet ridges on spires so crown separates sharply from hair
      fillPoly(c, [63.2, 42.5, 64.2, 28, 62.6, 18.8, 68.4, 27, 67.6, 42.2], rgba("#2a68a6", 0.42));
      ribbon(c, [62.6, 19.2, 63.4, 30, 63.2, 41.5], 0.85, rgba("#ffffff", 0.9), 5);
      ribbon(c, [46.8, 29.2, 49.4, 36.5, 50.8, 42.5], 0.75, rgba("#5889b8", 0.75), 5);
      ribbon(c, [79.2, 29.2, 76.6, 36.5, 75.2, 42.5], 0.85, rgba("#2c629c", 0.8), 5);
      glow(c, 63, 29, 13, "#60ccff", 0.28);
      sparkle(c, 63, 20.5, 2.8, "#ffffff");
      // Deep sapphire center bezel gem
      oval(c, 63, 41.8, 2.6, 3.0, "#12345a");
      oval(c, 63, 41.8, 1.9, 2.3, "#247ad0");
      oval(c, 62.3, 40.9, 0.85, 1.05, "#e6faff");
    },
  },

  // --------------------------------------------------------------------------
  // CINDER — Masked ash-knight: bronzed skin, fierce blazing-amber eyes,
  // sculpted crimson half-mask, charcoal hair with ember streaks, cracked basalt.
  // --------------------------------------------------------------------------
  cinder: {
    piv: [63, 98],
    tilt: 0.055,
    bg(c, a, rng) {
      paintPortraitSky(c, ["#2b1c2a", "#78312e", "#dc7234"], rng);
      // Drifting dark ash plumes
      for (let i = 0; i < 6; i++) {
        blob(c, rng.r(0, 126), rng.r(24, 120), rng.r(18, 36), rng.r(10, 22), rng, rgba("#241722", 0.3), 0.28);
      }
      // Rising ember heat ribbons & sparks
      for (let i = 0; i < 9; i++) {
        const x = rng.r(4, 122);
        const y = rng.r(78, 134);
        ribbon(c, [x, y + 14, x + rng.r(-8, 8), y - 6, x + rng.r(-6, 6), y - rng.r(22, 42)], [rng.r(3, 6), 0.4], rgba(rng.pick(["#ff7e2e", "#ffb848", "#ff5222"]), 0.46), 8);
      }
      for (let i = 0; i < 16; i++) {
        oval(c, rng.r(6, 120), rng.r(10, 126), rng.r(0.8, 1.9), rng.r(0.8, 1.9), rgba(rng.pick(["#ffd268", "#ff7828", "#fff0b0"]), rng.r(0.55, 0.95)));
      }
    },
    back(c, a, rng) {
      // Dark charcoal back hair + high sweeping ember-tipped ponytail
      paintPanelShape(
        c,
        [62, 22, 44, 26, 34, 42, 33, 64, 38, 84, 52, 92, 76, 92, 92, 82, 96, 62, 92, 40, 82, 26],
        CINDER_HAIR,
        [
          [[40, 34, 38, 80], 7, 0, 0.7],
          [[86, 34, 92, 78], 10, 0, 0.85],
        ],
      );
      // High ponytail sweeping out to upper-right with glowing ember tips
      paintLockGroup(
        c,
        [
          [78, 30, 96, 26, 108, 38, 118, 56, 14],
          [82, 36, 98, 40, 108, 54, 114, 72, 12],
          [76, 26, 94, 18, 108, 22, 120, 34, 10],
        ],
        CINDER_HAIR,
      );
      paintFlameGroup(
        c,
        [
          [98, 34, 108, 44, 116, 56, 122, 66, 9],
          [100, 48, 108, 60, 113, 72, 118, 82, 8],
        ],
        CINDER_EMBER,
        0.95,
      );
    },
    body(c, a, rng) {
      // Bronzed neck
      const neck = [55, 84, 54, 104, 44, 112, 63, 124, 82, 112, 72, 104, 71, 84];
      shape(c, neck, "#be835c", 0);
      clipToShape(c, neck, () => softSpot(c, 66, 95, 22, 15, "#663226", 0.92));

      // Tattered crimson inner collar/cape
      clothShape(
        c,
        [14, 142, 22, 114, 42, 104, 63, 114, 84, 104, 104, 114, 112, 142],
        ["#4a0e14", "#821e1c", "#be3e32"],
        [
          [[38, 108, 34, 142], 6, 0],
          [[88, 108, 94, 142], 8, 0],
        ],
      );

      // Cracked basalt cuirass
      paintRock(
        c,
        [30, 142, 34, 116, 48, 108, 63, 114, 78, 108, 92, 116, 96, 142],
        BASALT_PLATE,
        seededRandom(31),
        { k: 0, m: 7 },
      );
      // Spiked basalt shoulder pauldrons
      paintRock(
        c,
        [6, 142, 8, 120, 20, 106, 38, 104, 48, 114, 44, 134, 34, 142],
        BASALT_PLATE,
        seededRandom(32),
        { k: 0, m: 5 },
      );
      paintRock(
        c,
        [120, 142, 118, 120, 106, 106, 88, 104, 78, 114, 82, 134, 92, 142],
        BASALT_PLATE,
        seededRandom(33),
        { k: 0, m: 5 },
      );
      // Pauldron spikes
      shape(c, [14, 112, 6, 98, 22, 106], "#5c5260", 0.9, INK);
      shape(c, [112, 112, 120, 98, 104, 106], "#5c5260", 0.9, INK);

      // Glowing molten cracks across basalt plates
      const cracks = [
        [38, 116, 48, 122, 46, 132, 54, 140],
        [86, 116, 76, 124, 80, 134, 72, 140],
        [16, 122, 28, 118, 36, 126],
        [108, 122, 96, 118, 88, 126],
      ];
      cracks.forEach((pts) => {
        ribbon(c, pts, 3.0, rgba("#ff5a18", 0.5), 7);
        ribbon(c, pts, 1.6, "#ff8c28", 7);
        ribbon(c, pts, 0.7, "#ffe088", 7);
      });
    },
    head(c, a, shut) {
      const sh = "#743c2c";
      const faceO = [63, 30, 49, 34, 42.4, 48, 41.8, 62, 44, 74, 49.5, 84, 56, 92.5, 63, 96, 70, 92.5, 76.5, 84, 82, 74, 84.2, 62, 83.6, 48, 77, 34];
      // Lower sk eliminates the muddy default airbrush over the forehead; crisp hair occlusion is painted below
      paintPortraitNeck(c, {
        cx: 63,
        o: faceO,
        skin: "#cc9068",
        sh,
        li: "#f2be90",
        bl: "#d45e3e",
        by: 74,
        ba: 0.22,
        br: 8,
        sk: 0.44,
      });
      clipToShape(c, faceO, () => {
        // Warm right-side cheekbone plane modeling
        softSpot(c, 84, 68, 16, 26, sh, 0.48, 0.1);
        // Crisp-edged jagged cast shadow directly hugging the spiky bangs
        fillPoly(
          c,
          [38, 28, 88, 28, 86, 55, 80, 49, 73, 55, 67, 60, 64, 49, 57, 51, 51, 59, 46, 49, 40, 56],
          rgba("#5c2a1f", 0.36),
        );
        fillPoly(
          c,
          [38, 28, 88, 28, 85, 48, 76, 44, 68, 52, 63, 44, 55, 51, 47, 45, 40, 49],
          rgba("#3a1916", 0.28),
        );
      });
      // Fierce blazing-amber eyes
      const eye = { col: "#ff8c1a", w: 6.4, h: 4.8, ir: 3.4, tilt: 0.16, lid: 2.2, lo: 0.64, gy: 0.1, lash: 1.7, shut };
      paintPortraitEye(c, 52.6, 63.8, -1, { ...eye, gx: 0.35 });
      paintPortraitEye(c, 73.6, 63.6, 1, { ...eye, gx: 0.35 });
      if (!shut) {
        glow(c, 52.6, 63.8, 6.5, "#ff8c1a", 0.25);
        glow(c, 73.6, 63.6, 6.5, "#ff8c1a", 0.25);
      }
      // Sharp furrowed charcoal brows
      ribbon(c, [43.5, 54.4, 49, 53, 59, 58.2], (t) => 2.6 * Math.min(1, 3 * t + 0.35), "#221826", 8);
      ribbon(c, [83, 54, 77.5, 52.6, 67.8, 57.8], (t) => 2.6 * Math.min(1, 3 * t + 0.35), "#221826", 8);
      // Subtle nose bridge highlight above mask
      softSpot(c, 62.6, 69.5, 1.8, 4.5, "#ffe0b4", 0.65);

      // Sculpted crimson cloth half-mask covering nose & mouth
      clothShape(
        c,
        [42.4, 71, 52, 74.2, 63, 71.8, 74, 74.2, 83.6, 71, 82.6, 80, 76, 90, 63, 97.5, 50, 90, 43.4, 80],
        ["#4c0f16", "#8e2320", "#c94638"],
        [
          [[46, 76, 63, 79, 80, 76], 3.2, 0],
          [[49, 83, 63, 87, 77, 83], 3.5, 0],
          [[52, 73.5, 63, 75.5, 74, 73.5], 2.0, 2],
          [[54, 88, 63, 93, 72, 88], 2.2, 2],
        ],
        1.05,
      );
      // Upper stitched crimson/gold edge of mask
      ribbon(c, [42.6, 71.2, 52.5, 74.2, 63, 71.8, 73.5, 74.2, 83.4, 71.2], 1.3, "#3c0c12", 10);
      ribbon(c, [44, 71.6, 52.5, 74.4, 63, 72.2], 0.7, rgba("#e88a68", 0.55), 8);
    },
    front(c, a, rng) {
      const h = CINDER_HAIR;
      // Spiky dark charcoal bangs sweeping across brow
      paintPanelShape(
        c,
        [56, 20, 44, 26, 36, 38, 35, 54, 38, 66, 42, 54, 48, 44, 56, 42, 63, 38, 72, 43, 80, 48, 85, 60, 89, 68, 92, 52, 89, 36, 79, 24, 68, 19],
        h,
        [
          [[54, 24, 43, 36, 39, 58], 3.8, 2, 0.72],
          [[68, 23, 82, 34, 88, 56], 5, 0, 0.8],
        ],
      );
      // Sharp layered charcoal bangs & side locks
      paintLockGroup(
        c,
        [
          [56, 22, 46, 34, 42, 46, 36, 62, 10],
          [62, 22, 57, 36, 54, 48, 51, 58, 8],
          [66, 22, 68, 36, 70, 48, 67, 59, 8],
          [70, 23, 80, 34, 86, 48, 90, 64, 10],
          [40, 50, 35, 66, 39, 80, 36, 92, 7.5],
          [86, 50, 91, 66, 87, 80, 91, 92, 7.5],
        ],
        h,
      );
      // Vivid glowing ember-orange hair streaks woven into bangs
      ribbon(c, [61, 25, 57, 38, 54, 50, 51.5, 57], [2.4, 0.5], "#ff6a1f", 8);
      ribbon(c, [61, 27, 57.5, 39, 54.5, 50], [1.0, 0.3], "#ffd268", 8);
      ribbon(c, [68, 26, 70, 38, 70, 49, 67.5, 58], [2.4, 0.5], "#ff6a1f", 8);
      ribbon(c, [68, 28, 69.8, 39, 69.6, 49], [1.0, 0.3], "#ffd268", 8);
    },
    top(c, a, rng) {
      // Gold ponytail clasp peeking at upper right + warm ember flecks
      oval(c, 84, 30, 3.8, 3.6, EDGE_INK);
      oval(c, 84, 30, 2.8, 2.6, GOLD[1]);
      oval(c, 83.2, 29.2, 1.1, 1.0, GOLD[2]);
      sparkle(c, 106, 44, 2.2, "#ffd36b");
      sparkle(c, 53, 52, 1.6, "#ffb23e");
    },
  },

  // --------------------------------------------------------------------------
  // KESTREL — Agile wind counter-striker: sunlit tan skin, sharp emerald eyes,
  // dark-pine bangs, gold-trimmed emerald feathered hunter hood, twin plumes.
  // --------------------------------------------------------------------------
  kestrel: {
    piv: [63, 98],
    tilt: -0.05,
    bg(c, a, rng) {
      // Lighter warm sunlit mist / amber-sage canyon sky so the deep-emerald hood pops crisply
      paintPortraitSky(c, ["#8ca69e", "#d8dfc4", "#f6ebd0"], rng);
      softSpot(c, 34, 34, 44, 30, "#fff8e2", 0.48);
      // Warm sunlit amber-sage distant canyon ridges (lighter/warmer than hood)
      shape(c, ridgeOutline(0, 126, 136, 88, 8, rng, 6), rgba("#a5ae94", 0.55), 0);
      shape(c, ridgeOutline(0, 126, 136, 108, 7, rng, 5), rgba("#84947e", 0.62), 0);
      // Crisp warm sunlit wind currents
      for (let i = 0; i < 8; i++) {
        const y = rng.r(14, 96);
        const x = rng.r(-16, 68);
        ribbon(c, [x, y, x + 22, y - 6, x + 46, y + 3, x + 64, y - 5], [2.0, 0.4], rgba("#fffef2", 0.56), 12);
      }
      for (let i = 0; i < 7; i++) {
        sparkle(c, rng.r(10, 116), rng.r(14, 90), rng.r(0.8, 1.7), rgba("#fff8dc", rng.r(0.45, 0.85)));
      }
    },
    back(c, a, rng) {
      // Asymmetric outer shadow volume & deep dark-pine interior cavern of the draped hunter hood
      clothShape(
        c,
        [59, 15, 38, 22, 24, 42, 22, 68, 29, 96, 44, 105, 82, 104, 94, 92, 99, 66, 96, 42, 83, 22],
        ["#051914", "#0a2d24", "#15473a"],
        [
          [[34, 36, 30, 88], 11, 0],
          [[88, 36, 92, 88], 12, 0],
        ],
        1.05,
      );
      // Recessed dark-pine hair mass inside lower hood cavern behind cheeks/jaw (eliminates cut-out gap)
      paintPanelShape(
        c,
        [62, 34, 42, 42, 35, 64, 36, 88, 46, 102, 80, 102, 89, 86, 90, 62, 82, 40],
        KESTREL_HAIR,
        [
          [[40, 56, 38, 94], 7, 0, 0.85],
          [[84, 56, 86, 94], 8, 0, 0.88],
        ],
      );
      // Streaming scarf tail peeking behind left shoulder
      clothShape(
        c,
        [34, 96, 15, 92, 5, 104, 13, 117, 36, 110],
        ["#0f4d3d", "#1e8262", "#74dcb8"],
        [[[30, 100, 12, 102], 3.2, 2]],
        0.95,
      );
    },
    body(c, a, rng) {
      // Shortened sunlit-tan throat tucked cleanly into the raised wrapped hunter scarf
      const neck = [56, 86, 55.5, 98, 50, 105, 63, 111, 76, 105, 70.5, 98, 70, 86];
      shape(c, neck, "#d6a47e", 0);
      clipToShape(c, neck, () => softSpot(c, 64, 91, 18, 11, "#7d4632", 0.94));

      // Emerald brigandine tunic + leather cross-straps
      clothShape(
        c,
        [10, 142, 16, 120, 32, 109, 50, 104, 63, 115, 76, 104, 94, 109, 110, 120, 116, 142],
        ["#0c4032", "#166e54", "#36a47e"],
        [
          [[30, 114, 24, 142], 7, 2],
          [[94, 114, 100, 142], 9, 0],
        ],
      );
      outlinedRibbon(c, [36, 109, 62, 128, 86, 142], 4.2, "#5c3a22", 0.9);
      outlinedRibbon(c, [90, 109, 64, 128, 40, 142], 4.2, "#5c3a22", 0.9);

      // Feathered left shoulder guard
      const fTeal = ["#125a45", "#2ba87f", "#9ef2d2"];
      const fCream = ["#589e82", "#d8faec", "#ffffff"];
      for (let i = 0; i < 4; i++) {
        feather(c, 26 + i * 5.5, 115 + i * 1.5, 18 - i * 1.2, 2.35 - i * 0.22, i % 2 ? fCream : fTeal);
      }

      // Raised, plush asymmetric wrapped hunter scarf hugging snugly beneath the chin/jawline
      clothShape(
        c,
        [27, 100, 40, 94, 54, 95, 63, 98, 72, 95, 86, 94, 99, 100, 96, 116, 80, 122, 63, 126, 46, 122, 30, 116],
        ["#0e4939", "#1c7e5f", "#68d2ae"],
        [
          [[32, 103, 56, 109, 92, 101], 3.8, 2],
          [[34, 111, 63, 119, 91, 110], 4.5, 0],
          [[40, 97, 63, 103, 86, 97], 3.0, 0],
        ],
        1.05,
      );
      // Overlapping diagonal upper scarf fold tucking cleanly under chin
      clothShape(
        c,
        [33, 99, 48, 95, 63, 99, 82, 96, 94, 102, 86, 112, 63, 115, 40, 110],
        ["#105240", "#228d6b", "#7ce2be"],
        [
          [[38, 102, 63, 108, 88, 102], 2.8, 2],
          [[46, 109, 68, 112, 86, 108], 3.2, 0],
        ],
        0.95,
      );
      ribbon(c, [36, 106.5, 63, 113, 90, 106.5], 1.4, rgba("#c8fae6", 0.72), 10);
      // Emerald collar gem pin
      shape(c, [63, 111, 58.5, 116.5, 63, 122, 67.5, 116.5], "#2dd49a", 0.95, "#104032");
      oval(c, 61.8, 115.2, 1.1, 1.3, "#e8fff6");
    },
    head(c, a, shut) {
      const sh = "#985e42";
      const faceO = [63, 30, 49, 34, 42.5, 48, 42, 62, 44.5, 74, 50, 84.5, 56.5, 92.5, 63, 95.2, 69.5, 92.5, 76, 84.5, 81.5, 74, 84, 62, 83.5, 48, 77, 34];
      // Lower sk prevents default fuzzy forehead smudge so our crisp hood cast shadow reads cleanly
      paintPortraitNeck(c, {
        cx: 63,
        o: faceO,
        skin: "#e6b994",
        sh,
        li: "#ffdfc0",
        bl: "#d9785c",
        by: 76,
        ba: 0.26,
        br: 8.5,
        sk: 0.46,
      });
      // Crisp-edged curved hood cast shadow across upper forehead & temples
      clipToShape(c, faceO, () => {
        softSpot(c, 84, 70, 15, 25, sh, 0.44, 0.1);
        // Primary crisp-edged hood occlusion arc (slightly asymmetric, dipping deeper on right)
        shape(
          c,
          [38, 28, 88, 28, 87, 56, 81, 51, 74, 47.5, 63, 45.5, 52, 47, 45, 50.5, 39, 54],
          rgba("#462a26", 0.36),
          0,
        );
        // Tighter deep-pine inner shadow rim hugging the draped hood opening
        shape(
          c,
          [38, 28, 88, 28, 86, 48, 78, 43, 68, 40, 58, 39.5, 48, 42, 40, 47],
          rgba("#172a24", 0.32),
          0,
        );
      });
      // Sharp emerald-green eyes
      const eye = { col: "#24b882", w: 6.3, h: 4.9, ir: 3.4, tilt: 0.12, lid: 2.0, lo: 0.68, gy: 0.15, lash: 1.55, shut };
      paintPortraitEye(c, 52.6, 65.2, -1, { ...eye, gx: 0.2 });
      paintPortraitEye(c, 73.6, 65.2, 1, { ...eye, gx: 0.2 });
      // Sharp focused dark-pine brows
      ribbon(c, [44.2, 56.6, 50.4, 54.4, 58.8, 57.6], 2.0, "#164238", 8);
      ribbon(c, [81.8, 56.4, 75.8, 54.2, 67.4, 57.6], 2.0, "#164238", 8);
      // Clean nose & confident smirk
      softSpot(c, 65.4, 73.4, 2.3, 6.4, sh, 0.44);
      softSpot(c, 63.1, 78.8, 4.4, 1.8, sh, 0.62);
      ribbon(c, [61.2, 78.2, 63, 78.9, 64.8, 78.1], 0.6, rgba("#844a34", 0.44), 5);
      softSpot(c, 62.2, 72.4, 1.6, 6, "#fff0d6", 0.75);
      ribbon(c, [56.8, 84.8, 60.6, 85.4, 64.6, 85.2, 68.8, 84, 71.8, 82.4], 0.95, rgba("#7c4036", 0.76), 9);
      shape(c, [59.8, 85.8, 64, 86, 68.4, 84.6, 64.4, 88.2], rgba("#c27060", 0.6), 0);
      softSpot(c, 63.2, 90.4, 4, 1.4, sh, 0.45);
    },
    front(c, a, rng) {
      // Rich layered dark-pine bangs & cheek-framing hair strands tucking into the raised scarf
      paintPanelShape(
        c,
        [60, 32, 44, 37, 37, 50, 37, 66, 42, 56, 49, 48, 56, 55, 62, 46, 70, 54, 76, 47, 83, 56, 88, 66, 88, 50, 80, 36],
        KESTREL_HAIR,
        [
          [[54, 37, 45, 46, 40, 58], 3.0, 2, 0.75],
          [[66, 37, 77, 45, 84, 58], 3.4, 0, 0.8],
        ],
      );
      paintLockGroup(
        c,
        [
          // Swept forehead bangs
          [56, 35, 49, 45, 44, 55, 6.2],
          [61, 35, 58, 46, 54, 56, 5.4],
          [66, 35, 69, 45, 73, 55, 5.8],
          [72, 36, 78, 46, 83, 58, 5.6],
          // Layered cheek-framing locks curving down both sides into the scarf collar
          [42, 48, 37, 64, 40, 80, 44, 96, 6.4],
          [44, 54, 43, 68, 47, 82, 46, 92, 4.0],
          [84, 48, 89, 64, 86, 80, 82, 96, 6.4],
          [82, 54, 83, 68, 79, 82, 80, 92, 4.0],
        ],
        KESTREL_HAIR,
      );

      // Deep dark inner hood lining peeking along the inner opening for real cloth thickness
      clothShape(
        c,
        [59, 27, 43, 34, 34, 52, 34, 76, 38, 100, 44, 97, 41, 76, 41, 55, 48, 41, 61, 34.5, 76, 40, 85, 54, 85, 75, 82, 96, 88, 99, 92, 74, 91, 50, 81, 33],
        ["#041511", "#08271f", "#124236"],
        [
          [[39, 46, 38, 86], 4, 0],
          [[86, 46, 87, 86], 4.5, 0],
        ],
        0.95,
      );

      // Organic, slightly asymmetric draped emerald hunter hood (peak shifted gently left, natural drape & gather)
      const hood = ["#0a352a", "#145d49", "#2e9674"];
      const hoodOuter = [
        59, 14.5,
        42, 20.5,
        29, 36,
        23, 58,
        25, 82,
        32, 102,
        41, 98,
        38.5, 76,
        39.5, 55,
        47, 39.5,
        61, 33,
        77, 38.5,
        86, 53,
        87.5, 75,
        84, 97,
        92, 100,
        98, 80,
        99, 57,
        94, 36,
        82, 22,
        70, 17,
      ];
      clothShape(
        c,
        hoodOuter,
        hood,
        [
          [[46, 22, 32, 46, 30, 88], 8.5, 2],
          [[78, 24, 91, 46, 93, 88], 9.5, 0],
          [[55, 19, 41, 35, 36, 62], 5.5, 0],
          [[70, 22, 82, 38, 88, 66], 5.0, 2],
        ],
        1.1,
      );

      // 4 deep gouache cloth fold shadows + sunlit emerald ridges clipped cleanly inside the hood
      clipToShape(c, hoodOuter, () => {
        // Fold 1: upper-crown asymmetric slouch crease sweeping from peak toward right temple
        ribbon(c, [59, 15.5, 68, 22, 78, 30, 88, 39], 4.8, rgba("#06231c", 0.72), 10);
        ribbon(c, [57, 17.5, 65, 24, 75, 32], 2.2, rgba("#3aa884", 0.65), 8);
        // Fold 2: main sweeping left cheek drape fold + sunlit sage-emerald crest
        ribbon(c, [48, 22, 34, 42, 29, 68, 34, 96], 5.4, rgba("#07261e", 0.72), 12);
        ribbon(c, [44, 21, 30, 42, 26, 66, 30, 90], 3.2, rgba("#44b890", 0.68), 12);
        // Fold 3: inner-left tuck crease descending into scarf collar
        ribbon(c, [42, 40, 36.5, 62, 36, 84, 40, 98], 4.2, rgba("#051d17", 0.7), 10);
        // Fold 4: deep right-side gathered shadow folds radiating from the plume clasp gather
        ribbon(c, [84, 38, 93, 56, 94, 78, 88, 98], 6.2, rgba("#06201a", 0.78), 12);
        ribbon(c, [79, 34, 87, 50, 90, 72, 86, 95], 3.4, rgba("#257e62", 0.58), 12);
        // Warm sunlit rim highlight along upper-left crown edge separating hood from amber sky
        ribbon(c, [58, 15, 42, 21, 29.5, 36.5, 24, 58], 1.9, rgba("#7ce0bc", 0.62), 12);
      });

      // Soft overlapping left cowl drape fold breaking symmetry at the crown-temple junction
      clothShape(
        c,
        [58, 16, 44, 23, 33, 39, 30, 58, 36, 52, 43, 38, 54, 30, 62, 28],
        ["#0b3b2f", "#176852", "#3aa884"],
        [
          [[52, 21, 39, 34, 33, 50], 3.6, 2],
          [[56, 26, 45, 35, 37, 49], 2.8, 0],
        ],
        0.9,
      );

      // Gold embroidered trim following the slightly asymmetric hood opening
      const trim = [37, 98, 37.5, 74, 39, 54, 46.5, 39, 61, 32.5, 77, 38, 86, 52, 88, 74, 86, 97];
      ribbon(c, trim, 3.0, GOLD[0], 18);
      ribbon(c, trim, 1.8, GOLD[1], 18);
      ribbon(c, [40, 52, 47, 39, 61, 32.5, 76, 38], 0.9, GOLD[2], 12);
    },
    top(c, a, rng) {
      // Twin sweeping kestrel plume feathers pinned on the gathered right hood fold (within crop)
      feather(c, 85, 39, 26, -0.76, ["#125a45", "#2eb88c", "#a8f5d8"], 0.24);
      feather(c, 86, 42, 23, -0.32, ["#4a9a7e", "#dffcf0", "#ffffff"], 0.23);
      oval(c, 85, 41, 3.6, 3.6, EDGE_INK);
      oval(c, 85, 41, 2.6, 2.6, GOLD[1]);
      oval(c, 84.2, 40.2, 1.0, 1.0, GOLD[2]);
    },
  },

  // --------------------------------------------------------------------------
  // DORAN — Fortress juggernaut: horned granite great-helm, recessed dark visor
  // with glowing amber eyes (dim/narrow on blink!), spiked granite pauldrons,
  // earth-veined basalt chestplate with amber core gem.
  // --------------------------------------------------------------------------
  doran: {
    piv: [63, 102],
    tilt: -0.02,
    bg(c, a, rng) {
      paintPortraitSky(c, ["#201c26", "#4b3a32", "#9a6c3a"], rng);
      // Subterranean cavern silhouettes & warm golden earth glow
      shape(c, ridgeOutline(0, 126, 136, 86, 10, rng, 6), rgba("#2a242c", 0.72), 0);
      shape(c, ridgeOutline(0, 126, 136, 106, 8, rng, 5), rgba("#1b171e", 0.8), 0);
      softSpot(c, 63, 114, 58, 34, "#f59e0b", 0.34);
      for (let i = 0; i < 14; i++) {
        sparkle(c, rng.r(10, 116), rng.r(12, 112), rng.r(0.8, 2.0), rgba("#ffd882", rng.r(0.42, 0.88)));
      }
    },
    back(c, a, rng) {
      // Dark tattered slate-moss mantle behind shoulders
      clothShape(
        c,
        [10, 142, 16, 114, 34, 98, 63, 94, 92, 98, 110, 114, 116, 142],
        ["#1c2420", "#35403a", "#56665c"],
        [
          [[32, 102, 26, 138], 8, 0],
          [[94, 102, 100, 138], 9, 0],
        ],
      );
      // Twin curved granite horns curving out and upward inside crop (x=18..108, y=16..50)
      paintRock(
        c,
        [40, 48, 28, 45, 20, 34, 19, 19, 25, 26, 33, 33, 45, 36],
        DORAN_HORN,
        seededRandom(51),
        { k: 1, m: 4, lw: 1.0 },
      );
      paintRock(
        c,
        [86, 48, 98, 45, 106, 34, 107, 19, 101, 26, 93, 33, 81, 36],
        DORAN_HORN,
        seededRandom(52),
        { k: 1, m: 4, lw: 1.0 },
      );
      // Ridged horn shading grooves
      ribbon(c, [34, 44, 26, 37, 22, 26], 1.4, rgba("#2c303a", 0.55), 6);
      ribbon(c, [92, 44, 100, 37, 104, 26], 1.4, rgba("#2c303a", 0.55), 6);
    },
    body(c, a, rng) {
      // Massive basalt cuirass
      paintRock(
        c,
        [24, 142, 28, 112, 46, 100, 63, 104, 80, 100, 98, 112, 102, 142],
        DORAN_BASALT,
        seededRandom(53),
        { k: 0, m: 8, lw: 1.15 },
      );
      // Earth-veined amber glowing cracks on cuirass
      const veins = [
        [36, 114, 48, 122, 44, 136],
        [90, 114, 78, 122, 82, 136],
        [52, 108, 63, 116, 74, 108],
      ];
      veins.forEach((pts) => {
        ribbon(c, pts, 3.0, rgba("#f59e0b", 0.45), 6);
        ribbon(c, pts, 1.4, "#ffb428", 6);
        ribbon(c, pts, 0.6, "#fff0a8", 6);
      });

      // Massive spiked granite pauldrons
      paintRock(
        c,
        [2, 142, 4, 116, 16, 102, 36, 99, 48, 112, 42, 134, 30, 142],
        DORAN_GRANITE,
        seededRandom(54),
        { k: 1, m: 6, lw: 1.15 },
      );
      paintRock(
        c,
        [124, 142, 122, 116, 110, 102, 90, 99, 78, 112, 84, 134, 96, 142],
        DORAN_GRANITE,
        seededRandom(55),
        { k: 1, m: 6, lw: 1.15 },
      );
      // Protruding granite pauldron spikes
      shape(c, [14, 106, 4, 90, 23, 99], "#a2aab6", 1.0, INK);
      shape(c, [28, 101, 24, 86, 37, 99], "#8c94a0", 1.0, INK);
      shape(c, [112, 106, 122, 90, 103, 99], "#a2aab6", 1.0, INK);
      shape(c, [98, 101, 102, 86, 89, 99], "#8c94a0", 1.0, INK);

      // Amber fortress core gem on chestplate
      glow(c, 63, 123, 14, "#f59e0b", 0.45);
      shape(c, [63, 113, 55.5, 123, 63, 133, 70.5, 123], "#e68a14", 1.2, INK);
      fillPoly(c, [63, 114.5, 57, 123, 63, 124.5], "#ffe27a");
      fillPoly(c, [63, 114.5, 69, 123, 63, 124.5], "#f5a020");
      oval(c, 61.2, 120.8, 1.4, 2.0, "#fffbe0");
    },
    head(c, a, shut) {
      // Faceted granite great-helm (fixed seeds so shut=0 and shut=1 layers align identically)
      const helm = [
        63, 25, 47, 29, 38, 42, 36, 62, 38, 82, 45, 95, 56, 101, 63, 96, 70, 101, 81, 95, 88, 82, 90, 62, 88, 42, 79, 29,
      ];
      paintRock(c, helm, DORAN_GRANITE, seededRandom(57), { k: 1, m: 9, lw: 1.2 });

      // Faceted vertical central ridge & brow plate shadows
      clipToShape(c, helm, () => {
        fillPoly(c, [63, 24, 92, 24, 92, 104, 63, 104], rgba("#262a36", 0.22));
        fillPoly(c, [34, 24, 63, 24, 63, 54, 34, 62], rgba("#eef2f8", 0.16));
      });
      // Brow plate seam & cheek rivets
      ribbon(c, [37, 56, 63, 50, 89, 56], 2.0, rgba("#242832", 0.72), 8);
      ribbon(c, [38, 54.5, 63, 48.6, 88, 54.5], 1.0, rgba("#dce2ec", 0.65), 8);

      // Gold central helm crest strip
      ribbon(c, [63, 26, 63, 52], 4.8, GOLD[0], 6);
      ribbon(c, [63, 27, 63, 51], 2.6, GOLD[1], 6);
      ribbon(c, [62.2, 28, 62.2, 48], 0.9, GOLD[2], 6);

      // Recessed dark T-visor slit
      const visor = [42, 60, 63, 57, 84, 60, 82, 70, 68, 70.5, 66, 86, 63, 90, 60, 86, 58, 70.5, 44, 70];
      shape(c, visor, "#120c14", 1.2, "#242832");
      // Metallic inner rim around visor
      strokeSpline(c, [43, 60, 63, 57, 83, 60], rgba("#c6ccd8", 0.55), 0.9);

      // Twin glowing amber eyes inside visor — dim & narrow subtly on blink (`shut`)
      for (const [ex, dir] of [
        [52.4, -1],
        [73.6, 1],
      ]) {
        if (shut) {
          glow(c, ex, 65.2, 6.5, "#f59e0b", 0.28);
          ribbon(c, [ex - 4.4, 65.4 + 0.4 * dir, ex, 65.1, ex + 4.4, 65.4 - 0.4 * dir], 1.5, "#c87816", 5);
          ribbon(c, [ex - 3.2, 65.3, ex + 3.2, 65.3], 0.7, "#ffe088", 4);
        } else {
          glow(c, ex, 65.2, 12.5, "#f59e0b", 0.72);
          fillPoly(c, [ex - 5 * dir, 63.2, ex + 4.6 * dir, 64.6, ex + 2.4 * dir, 67.4, ex - 4.2 * dir, 66.8], "#ffbe3b");
          oval(c, ex, 65.2, 2.2, 1.5, "#fff8d4");
        }
      }
      // Subtle chin vent slits on lower cheek plates
      for (const s of [-1, 1]) {
        ribbon(c, [63 + 11 * s, 77, 63 + 18 * s, 79], 1.4, "#1a1822", 4);
        ribbon(c, [63 + 10 * s, 83, 63 + 17 * s, 85], 1.4, "#1a1822", 4);
      }
    },
    front(c, a, rng) {
      // Riveted iron bands where horns join the helm crown
      for (const [hx, rot] of [
        [41, -0.35],
        [85, 0.35],
      ]) {
        c.save();
        c.translate(hx, 41);
        c.rotate(rot);
        shape(c, [-3.5, -7, 3.5, -7, 4, 7, -4, 7], GOLD[1], 1.0, INK);
        ribbon(c, [-2.5, -5.5, 2.5, -5.5], 1.2, GOLD[2], 3);
        c.restore();
      }
      // Cheek rivets
      for (const [rx, ry] of [
        [43, 88],
        [83, 88],
        [41, 52],
        [85, 52],
      ]) {
        oval(c, rx, ry, 2.0, 2.0, INK);
        oval(c, rx - 0.3, ry - 0.3, 1.2, 1.2, DORAN_GRANITE[3]);
      }
    },
    top(c, a, rng) {
      // Crown ridge stud & warm mineral rim glint
      oval(c, 63, 28, 3.0, 3.0, INK);
      oval(c, 63, 28, 2.1, 2.1, GOLD[1]);
      oval(c, 62.3, 27.3, 0.8, 0.8, GOLD[2]);
      sparkle(c, 53, 33, 2.0, rgba("#fff4d0", 0.8));
    },
  },
};

// ============================================================================
// FULL-BODY ANIMATED FIGURES (feet at y = 0, facing RIGHT, inside [-64..68, -112..12])
// ============================================================================

const FIG = {
  // --------------------------------------------------------------------------
  // MIRA — Wandering herbalist: broad leaf-pinned mossy hat, moss cape,
  // scroll satchel, gnarled staff with swinging golden glowing censer.
  // --------------------------------------------------------------------------
  mira(c, { t, ph, a = 0 }) {
    const sw = sine(1.6 * t);
    const sw2 = sine(2.1 * t + 0.9);
    const bob = ph == null ? 0.9 * sine(1.7 * t) : -1.4 * Math.abs(sine(ph));
    const stL = stepOffset(ph, -4, 8);
    const stR = stepOffset(ph == null ? null : ph + HALF_TURN, 4, 8);

    c.save();
    c.translate(0, bob);

    // Flowing chestnut hair behind shoulders
    paintHairFlow(
      c,
      [
        [-3, -78, -12, -62, -14, -44, -20 + 2.2 * sw, -26, 9.5],
        [-5, -76, -16, -60, -19, -46, -26 + 2.8 * sw2, -34, 7],
      ],
      MIRA_HAIR,
    );

    // Legs & boots
    if (stL) {
      paintArm(c, -3, -26, stL[0], stL[1], 7.4, "#5b4630", "#6b4329", 2, stL[2], 1.05);
      paintArm(c, 3, -26, stR[0], stR[1], 7.8, "#6a5238", "#7d4f32", 2, stR[2], 1.05);
    } else {
      paintArm(c, -4, -26, -8, -bob, 7.4, "#5b4630", "#6b4329", 1, 0.04, 1.05);
      paintArm(c, 4, -26, 8, -bob, 7.8, "#6a5238", "#7d4f32", 2, 0, 1.05);
    }

    // Back arm resting near satchel
    outlinedRibbon(c, [-7, -58, -14, -49, -11, -41], [5.4, 3.8], "#a87b45");
    oval(c, -11, -40.5, 2.3, 2.2, "#ebc096");

    // Layered ochre travelling dress with cream front panel
    clothShape(
      c,
      [-7, -61, -9, -46, -14, -28, -17 + 1.4 * sw, -12, -7, -9, 2, -11, 11, -9, 16 + 1.2 * sw2, -13, 11, -30, 8, -46, 7, -61],
      ["#684518", "#9a6c2a", "#d2a24c"],
      [
        [[-5, -44, -10, -14], 4.5, 0],
        [[5, -44, 8, -14], 4, 0],
      ],
      1,
    );
    clothShape(
      c,
      [-3, -58, -4, -36, -6, -11, 6, -11, 5, -36, 4, -58],
      ["#c8b082", "#f4e4bc", "#fffdf0"],
      [[[-1, -36, -2, -12], 2.4, 0]],
      0.85,
    );
    ribbon(c, [-16 + 1.2 * sw, -13.5, -6, -10.5, 2, -12.5, 11, -10.5, 15 + sw2, -14], 1.6, GOLD[1], 10);

    // Belt + cross-body herbalist satchel with parchment scrolls
    ribbon(c, [-9, -44, 0, -42, 8.5, -44], 3.4, "#5c361e", 6);
    oval(c, 1, -42.5, 2.4, 2.2, GOLD[1]);
    ribbon(c, [6, -59, -3, -49, -11, -39], 2.2, "#4a2c18", 6);
    // Scrolls peeking out of satchel
    shape(c, [-17, -40, -15, -47, -11.5, -40], "#f4e6c2", 0.7);
    shape(c, [-13, -40, -10.5, -46.5, -8, -40], "#fff4d8", 0.7);
    clothShape(
      c,
      [-19, -40, -7, -40, -8, -28, -13, -26, -18.5, -28],
      ["#5e381c", "#8c5a30", "#b87e48"],
      [[[-18, -36, -13, -33, -8, -36], 2.4, 2]],
      0.95,
    );
    oval(c, -13, -33, 1.5, 1.5, GOLD[1]);

    // Scalloped moss shoulder-cape
    clothShape(
      c,
      [-4, -64, -12, -59, -19 + 1.4 * sw, -45, -13, -47, -9, -42, -4, -47, 2, -45, 8, -49, 12, -54, 8, -62, 3, -64],
      ["#36521e", "#56782c", "#8eb246"],
      [
        [[-10, -60, -15, -47], 3.5, 2],
        [[3, -60, 6, -50], 3, 0],
      ],
      1,
    );
    for (const [mx, my] of [
      [-12, -52],
      [-7, -56],
      [-14, -48],
      [4, -55],
    ]) {
      oval(c, mx, my, 1.6, 1.2, "#9cc44a");
    }

    // Gnarled wooden staff + swinging golden censer (thrusts forward on attack `a`)
    const staffX = 18 + 8 * a;
    const staffTilt = 0.24 * a;
    c.save();
    c.translate(staffX, -42);
    c.rotate(staffTilt);
    paintLimbs(
      c,
      [
        { p: [-1, 41 - bob, 1, 14, -1, -16, 2, -34, 10, -41, 16, -36, 12, -30], w: [3.2, 2.2] },
      ],
      ["#4a2c18", "#784b2a", "#ad774a"],
      1.1,
    );
    // Sprouting green herb leaf on staff crook
    leaf(c, 0, -26, 9.5, -2.3, "#8dbb3f", 0.85);
    // Swinging golden censer hanging from crook tip (12, -30)
    const swing = 3.2 * sw2 + 6.5 * a;
    const cx = 13 + swing;
    const cy = -13 - 2.5 * a;
    strokeSpline(c, [12, -30, cx - 3.6, cy - 3], GOLD[0], 0.9);
    strokeSpline(c, [12, -30, cx + 3.6, cy - 3], GOLD[0], 0.9);
    strokeSpline(c, [12, -30, cx, cy - 3], GOLD[0], 0.8);
    glow(c, cx, cy, 14 + 8 * a, "#ffb648", 0.52 + 0.35 * a);
    shape(c, [cx - 5.5, cy - 3.5, cx + 5.5, cy - 3.5, cx + 4.4, cy + 3, cx, cy + 5.6, cx - 4.4, cy + 3], GOLD[1], 0.9, EDGE_INK);
    ribbon(c, [cx - 4.5, cy - 2.6, cx + 4.5, cy - 2.6], 1.4, GOLD[2], 4);
    for (const dx of [-2.4, 0, 2.4]) {
      oval(c, cx + dx, cy + 0.4, 0.9, 1.8, "#5e2810");
    }
    // Rising fragrant herbal incense wisps
    for (let i = 0; i < 3; i++) {
      oval(c, cx + sine(t * 2.4 + i * 2) * 2.8, cy - 7 - i * 4.5, 2.2 + i * 0.8, 1.8 + i * 0.6, rgba("#fff0c4", 0.42 - i * 0.1));
    }
    c.restore();

    // Front arm holding staff
    outlinedRibbon(c, [6, -58, 12, -50, 17 + 7 * a, -52 - 3 * a], [5.4, 3.8], "#a87b45");
    oval(c, 18 + 7 * a, -52 - 3 * a, 2.4, 2.3, "#ebc096");

    // Neck & head
    shape(c, [-3, -68, -3, -62, 3, -61, 5, -67], "#e0ae84", 0.7);
    paintFigureHead(c, 0, -75, 8.6, "#ebc096", { ec: "#b87612", sh: "#9a5d3e", w: 0.96, l: 1.02, sm: 0.08, bc: "#5c3218" });

    // Front hair frame
    shape(c, [-7, -70, -9.2, -77, -6, -83, 2, -84, 7.6, -80, 8, -76, 4, -79, -1, -78, -3, -72, -4, -65], MIRA_HAIR[1], 0.7, mixColor(MIRA_HAIR[0], EDGE_INK, 0.3));
    paintHairFlow(c, [[-2, -81, -6, -73, -5, -63, -8 + 0.8 * sw, -53, 5.2]], MIRA_HAIR);

    // Broad mossy-green herbalist hat with leather band & golden autumn leaf
    clothShape(
      c,
      [-21, -80, -10, -87, 4, -88, 16, -85, 22, -80, 12, -78, 0, -80, -12, -77],
      ["#395420", "#5f7d32", "#92b44a"],
      [[[-16, -81, 0, -84, 16, -81], 3, 2]],
      1.05,
    );
    clothShape(
      c,
      [-11, -84, -9, -95, -2, -103, 5, -105, 11, -102, 8, -98, 11, -92, 12, -84, 0, -86],
      ["#3d5a22", "#6c8f3a", "#a2c456"],
      [
        [[-6, -88, -2, -98, 5, -102], 3.8, 2],
        [[7, -96, 9, -86], 3.5, 0],
      ],
      1.05,
    );
    ribbon(c, [-11.5, -83.5, 0, -86.5, 12, -83.5], 3.2, "#7a4520", 8);
    leaf(c, 5, -86, 11, -0.55, "#e8a13a", 0.85);
    oval(c, 5, -85.5, 1.9, 1.9, GOLD[1]);

    c.restore();
  },

  // --------------------------------------------------------------------------
  // VEYRA — Frostbinder: frost-blue icicle mantle, deep glacial robe,
  // winter hair + 3-spike crystal circlet, crystalline frost staff with aura.
  // --------------------------------------------------------------------------
  veyra(c, { t, ph, a = 0 }) {
    const sw = sine(1.5 * t);
    const sw2 = sine(1.9 * t + 1.1);
    const bob = ph == null ? -1.4 - 1.5 * sine(1.5 * t) : -1.5 * Math.abs(sine(ph));
    const stL = stepOffset(ph, -4, 8);
    const stR = stepOffset(ph == null ? null : ph + HALF_TURN, 4, 8);

    c.save();
    c.translate(0, bob);

    // Deep sapphire cape with frost-cyan lining
    clothShape(
      c,
      [-4, -64, -14, -52, -22 + 1.6 * sw, -30, -26 + 2.4 * sw2, -8, -14 + sw, -5, -4, -16, 4, -42],
      ["#103460", "#1a4c84", "#4688c6"],
      [
        [[-10, -56, -20 + sw, -14], 5, 2],
        [[-6, -46, -12, -12], 4, 0],
      ],
      1,
    );
    ribbon(c, [-24 + 2.2 * sw2, -9, -14 + sw, -6, -5, -16], 1.6, "#8fe4ff", 8);

    // Flowing pale winter hair trailing behind
    paintHairFlow(
      c,
      [
        [-3, -80, -12, -64, -14, -46, -21 + 2.2 * sw, -28, 9.5],
        [-5, -78, -16, -62, -18, -48, -25 + 2.4 * sw2, -38, 6.8],
      ],
      VEYRA_HAIR,
    );

    // Legs & frost-cuffed boots
    if (stL) {
      paintArm(c, -3, -26, stL[0], stL[1], 6.8, "#173056", "#2c5b8f", 2, stL[2]);
      paintArm(c, 3, -26, stR[0], stR[1], 7.0, "#1d3d6c", "#346ca8", 2, stR[2]);
    } else {
      paintArm(c, -4, -26, -7, -bob, 6.8, "#173056", "#2c5b8f", 1, 0.04);
      paintArm(c, 4, -26, 7, -bob, 7.0, "#1d3d6c", "#346ca8", 2, 0);
    }

    // Back arm
    outlinedRibbon(c, [-7, -58, -14, -49, -11, -41], [5, 3.4], "#1e62a0");
    oval(c, -11, -40.5, 2.2, 2.1, "#eef3fc");

    // Layered glacial frostbinder robe with ice-white center panel
    clothShape(
      c,
      [-7, -62, -9, -46, -13, -24, -16 + 1.4 * sw, -7, -8, -4, -1, -8, 6, -4, 15 + 1.2 * sw2, -7, 11, -26, 8, -46, 7, -62],
      ["#123c6c", "#1e62a0", "#5aaae0"],
      [
        [[-5, -42, -10, -8], 4.5, 0],
        [[5, -42, 8, -8], 4, 0],
      ],
      1,
    );
    clothShape(
      c,
      [-3, -58, -4, -34, -6, -7, 6, -7, 5, -34, 4, -58],
      ["#9ac6e4", "#e4f8ff", "#ffffff"],
      [[[-1, -34, -2, -8], 2.2, 0]],
      0.85,
    );
    // Cyan diamond frost sigil on robe front
    shape(c, [0.5, -30, -3, -22, 0.5, -14, 4, -22], "#38bdf8", 0.8, "#16508a");
    ribbon(c, [-8.5, -44, 0, -42, 8.5, -44], 3.0, "#133a68", 6);
    oval(c, 0.5, -42.5, 2.2, 2.0, "#a8e8ff");

    // Jagged icicle-hemmed frost-blue shoulder mantle
    clothShape(
      c,
      [-4, -66, -13, -60, -17 + sw, -46, -11, -50, -7, -43, -2, -49, 2, -42, 6, -49, 11, -45, 13, -55, 8, -62, 4, -66],
      ["#1e64a4", "#68c6f2", "#e2faff"],
      [
        [[-9, -61, -12, -49], 3.5, 2],
        [[4, -60, 7, -48], 3.5, 0],
      ],
      1.05,
    );
    shape(c, [1, -60, -2, -55, 1, -50, 4, -55], "#e6fbff", 0.85, "#1e62a0");

    // Crystalline frost staff (advances & flares on attack `a`)
    const sx = 20 + 8 * a;
    c.save();
    c.translate(sx, -46);
    c.rotate(0.22 * a);
    outlinedRibbon(c, [0, 45 - bob, 0.5, 10, 1, -26], [2.4, 2.2], "#9fc4e2", 1.1);
    // Ice cradle prongs
    shape(c, [-5, -26, -8, -36, -3, -31, 0.5, -26, 4, -31, 9, -36, 6, -26, 0.5, -23], "#b8ecff", 0.9, "#1f68a8");
    // Floating glowing frost crystal head
    const cy = -37 + 1.4 * sw2;
    glow(c, 0.5, cy - 6, 16 + 10 * a, "#5fd3ff", 0.52 + 0.38 * a);
    paintCrystal(c, 0.5, cy + 4, 6.2, 20, 0, ICE_CRYSTAL);
    sparkle(c, 0.5, cy - 8, 3.0 + 1.4 * a, "#ffffff");
    // Orbiting mini ice shards
    const orbX = 10 * cosine(t * 2.2);
    const orbY = cy - 4 + 3 * sine(t * 2.2);
    shape(c, [orbX, orbY - 3, orbX - 2, orbY, orbX, orbY + 3, orbX + 2, orbY], "#d8f7ff", 0.6, "#2c7cb8");
    c.restore();

    // Front arm gripping staff
    outlinedRibbon(c, [6, -58, 12, -51, sx - 1, -50 - 3 * a], [5, 3.4], "#1e62a0");
    oval(c, sx - 0.5, -50 - 3 * a, 2.3, 2.2, "#eef3fc");

    // Neck & head
    shape(c, [-3, -70, -3, -63, 3, -62, 5, -69], "#e2e8f6", 0.7);
    paintFigureHead(c, 0, -76, 8.6, "#eef3fc", { ec: "#22a8e8", sh: "#8aa4c8", w: 0.92, l: 1.06, sm: 0.02, bc: "#4d86b2", bl: "#d49eb8" });

    // Sleek winter hair cap & side bangs
    shape(c, [-7, -70, -9.4, -78, -6, -85.5, 1, -87.4, 7.6, -84.4, 8.4, -79, 4, -82.4, 0, -80, -2.8, -74, -4, -67], VEYRA_HAIR[1], 0.7, mixColor(VEYRA_HAIR[0], EDGE_INK, 0.3));
    paintHairFlow(
      c,
      [
        [-1, -85, -6, -77, -4.5, -66, -7.5 + 0.6 * sw, -56, 5.2],
        [5, -85, 8.4, -79, 7.2, -72, 8.6 + 0.4 * sw2, -64, 2.8],
      ],
      VEYRA_HAIR,
    );

    // 3-spike translucent ice-crystal circlet
    ribbon(c, [-6, -83, 1, -84.4, 8.4, -82.4], 1.8, "#c8ecff", 6);
    paintCrystal(c, -2.5, -84, 2.2, 8.5, -0.32, ICE_CRYSTAL);
    paintCrystal(c, 2.2, -84.5, 2.9, 13.5, 0.04, ICE_CRYSTAL);
    paintCrystal(c, 6.8, -83, 2.0, 8.0, 0.34, ICE_CRYSTAL);

    c.restore();
  },

  // --------------------------------------------------------------------------
  // CINDER — Masked ash-knight: high ember-tipped ponytail, crimson half-mask,
  // tattered crimson cape, cracked basalt armor, molten-edged halberd.
  // --------------------------------------------------------------------------
  cinder(c, { t, ph, a = 0 }) {
    const sw = sine(2.2 * t);
    const sw2 = sine(2.8 * t + 0.8);
    const bob = ph == null ? 0.8 * sine(2.0 * t) : -1.5 * Math.abs(sine(ph));
    const stL = stepOffset(ph, -6, 9);
    const stR = stepOffset(ph == null ? null : ph + HALF_TURN, 6, 9);
    const tankPlate = ["#241e2a", "#4c4354", "#7c7288", "#b6acc2"];

    c.save();
    c.translate(0, bob);

    // 1. Tattered crimson cape kept cleanly lower behind legs/back (clear gap below high ponytail)
    clothShape(
      c,
      [-6, -57, -16, -46, -26 + 2 * sw, -28, -35 + 3 * sw2, -10, -25 + 2 * sw, -14, -19 + sw, -6, -12, -14, -6, -24, 2, -46],
      ["#4a0e14", "#8a2220", "#cc4434"],
      [
        [[-11, -50, -26 + 2 * sw, -12], 5, 2],
        [[-6, -42, -16, -15], 4, 0],
      ],
      1.05,
    );

    // 2. High sweeping charcoal ponytail arcing UP-LEFT well above the cape with glowing ember tips
    paintHairFlow(
      c,
      [
        [-5, -83, -15, -94 + sw, -27 + 1.5 * sw, -88 + sw2, -37 + 2.4 * sw2, -72 + 1.5 * sw, 9.5],
        [-6, -81, -17, -87 + sw, -28 + sw, -78, -39 + 2.4 * sw, -65 + sw2, 6.8],
      ],
      CINDER_HAIR,
    );
    paintFlameGroup(
      c,
      [
        [-27 + 1.5 * sw, -84 + sw2, -34 + 2 * sw2, -75 + sw, -40 + 2.6 * sw2, -64 + sw2, 8.2],
        [-29 + sw, -76, -36 + 2 * sw, -68 + sw2, -42 + 2.4 * sw, -59 + sw, 6.5],
      ],
      CINDER_EMBER,
      0.95,
    );

    // 3. Wider fire-tank stance & heavy armored basalt greaves with crisp rim highlights
    if (stL) {
      paintArm(c, -5, -30, stL[0], stL[1], 9.0, "#2f2634", "#584e62", 2, stL[2], 1.18);
      paintArm(c, 5, -30, stR[0], stR[1], 9.4, "#3c3244", "#6b6076", 2, stR[2], 1.18);
    } else {
      paintArm(c, -6, -30, -13, -bob, 9.0, "#2f2634", "#584e62", 2, 0.08, 1.18);
      paintArm(c, 6, -30, 13, -bob, 9.4, "#3c3244", "#6b6076", 3, 0, 1.18);
    }
    // Crisp basalt knee/shin bevel highlights
    ribbon(c, [-10.5, -18, -12, -9], 1.4, "#9e94ac", 4);
    ribbon(c, [9.5, -18, 11, -9], 1.5, "#b0a6be", 4);

    // Back armored arm braced at hip
    outlinedRibbon(c, [-10, -59, -18, -48, -15, -38], [6.8, 4.8], "#52485c");
    ribbon(c, [-11.5, -57, -17.5, -48], 1.6, "#968ca4", 4);
    oval(c, -15, -37.5, 2.9, 2.7, "#362d3c");

    // Crimson tattered waist tasset
    clothShape(
      c,
      [-12, -38, -15, -21, -7, -24, -2, -17, 3, -24, 9, -18, 15, -22, 12, -38],
      ["#481016", "#842020", "#c23e32"],
      [[[-7, -35, -8, -22], 3.2, 0]],
      0.95,
    );

    // Wider cracked basalt tank cuirass with sharp beveled plate highlights
    paintRock(
      c,
      [-12.5, -65, -14.5, -50, -11.5, -36, 0, -33, 11.5, -36, 14.5, -50, 12.5, -65, 0, -68],
      tankPlate,
      seededRandom(61),
      { k: 0, m: 6, lw: 1.1 },
    );
    // Crisp metallic plate rim & chest chevron highlights separating basalt armor from crimson cloth
    ribbon(c, [-11.5, -63, -13, -50, -10.5, -37.5], 1.8, "#b0a6be", 6);
    ribbon(c, [-11, -64, 0, -67, 11, -64], 1.5, "#9c92aa", 6);
    ribbon(c, [-12, -52, 0, -47, 12, -52], 1.4, "#1e1722", 6);
    // Glowing molten armor veins
    ribbon(c, [-8, -59, -3, -51, -5.5, -43, 0, -39], 2.4, "#ff6a1f", 6);
    ribbon(c, [-8, -59, -3, -51, -5.5, -43], 1.0, "#ffe088", 6);
    ribbon(c, [8, -59, 4.5, -50, 6.5, -43], 2.2, "#ff6a1f", 5);
    ribbon(c, [8, -59, 4.5, -50], 0.9, "#ffe088", 4);
    ribbon(c, [-12, -39, 0, -36, 12, -39], 3.6, "#241a24", 6);
    oval(c, 1, -36.5, 2.9, 2.4, GOLD[1]);
    oval(c, 1, -36.5, 1.5, 1.3, "#ff7a1f");

    // Front right shoulder pauldron (reinforces broad fire-tank silhouette)
    paintRock(c, [8, -60, 11, -68, 18, -66, 19, -58, 12, -54], tankPlate, seededRandom(64), { k: 0, m: 3 });
    shape(c, [17, -64, 24, -71, 13, -67], "#8c8298", 0.85, INK);

    // 4. Molten-edged halberd separated cleanly FORWARD & UPWARD away from cape, body & ponytail
    const hx = 23 + 8 * a;
    const hy = -47 - 3 * a;
    c.save();
    c.translate(hx, hy);
    c.rotate(0.22 + 0.56 * a + 0.03 * sw);
    outlinedRibbon(c, [0, 36, 0, -40], [2.5, 2.7], "#423642", 1.15);
    ribbon(c, [-0.6, 26, -0.6, -34], 0.9, "#90869c", 6);
    // Rear pick hook
    shape(c, [-1.2, -26, -13, -30, -8.5, -22, -11.5, -16, -1.2, -18], "#6c6276", 0.95, INK);
    ribbon(c, [-2.5, -26.5, -11.8, -29.4], 1.1, "#c4bacd", 4);
    // Curved basalt axe head with crisp bevel & blazing molten cutting edge
    const blade = [1.2, -34, 13, -37, 21, -28, 22, -17, 14, -9, 1.2, -13, 5.5, -22];
    paintRock(c, blade, tankPlate, seededRandom(62), { k: 0, m: 3, lw: 1.05 });
    glow(c, 18, -22, 15 + 10 * a, "#ff6a1f", 0.48 + 0.4 * a);
    ribbon(c, [11, -36, 20.4, -28, 21.4, -17.5, 13.2, -10], 3.4, "#ff5c18", 8);
    ribbon(c, [12, -35.4, 20.6, -27.5, 21.5, -18, 13.6, -10.8], 1.45, "#ffe078", 8);
    // Tall gleaming spear-tip spire
    shape(c, [-2.6, -33, -2.0, -46, 0, -57, 2.0, -46, 2.6, -33], "#e6dcf0", 0.95, INK);
    fillPoly(c, [0, -33, 0, -57, 2.0, -46, 2.6, -33], "#6a6074");
    c.restore();

    // Front armored arm extended cleanly forward gripping halberd shaft
    outlinedRibbon(c, [10, -58, 17, -51, hx - 1.5, hy + 1], [6.6, 4.6], "#52485c");
    ribbon(c, [10.5, -57.5, 17, -51.5, hx - 2.5, hy], 1.6, "#a49ab2", 5);
    oval(c, hx - 0.5, hy + 1, 2.8, 2.6, "#362d3c");

    // Heavy left spiked basalt shoulder pauldron with bright rim highlight
    paintRock(c, [-19, -60, -16, -70, -5, -69, -3, -59, -10, -54], tankPlate, seededRandom(63), { k: 0, m: 3 });
    ribbon(c, [-17, -64, -14, -69, -6, -68], 1.8, "#b8aec4", 5);
    shape(c, [-17, -63, -24, -73, -12, -69], "#8c8298", 0.9, INK);
    shape(c, [-11, -69, -12, -78, -6, -69], "#8c8298", 0.9, INK);

    // Neck & head with fierce amber eyes + crimson cloth half-mask
    shape(c, [-3, -70, -3, -63, 3, -62, 5, -69], "#be835c", 0.7);
    paintFigureHead(c, 1, -76, 8.6, "#cc9068", { ec: "#ff8a1f", sh: "#743c2c", b: 1.5, bc: "#221826", m: 0, w: 0.98 });
    // Sculpted crimson cloth half-mask over lower half of face
    clothShape(
      c,
      [-5, -75, 2, -73.5, 9.6, -75, 8.8, -70, 5, -67, -1, -68, -4.6, -71],
      ["#4c0f16", "#8e2320", "#c94638"],
      [[[-3, -72, 3, -70.5, 8, -72], 1.8, 0]],
      0.85,
    );

    // Spiky charcoal hair crown + ember streaks
    shape(
      c,
      [-7, -72, -9.6, -79, -6, -86.5, 2, -88, 9, -84, 9.4, -78, 5, -82, 1, -79, -2, -76, -4, -70],
      CINDER_HAIR[1],
      0.75,
      INK,
    );
    paintHairFlow(
      c,
      [
        [2, -86, -4, -82, -6, -75, -7, -69, 4.8],
        [4, -86, 9, -82, 8.4, -77, 10, -74, 3.6],
      ],
      CINDER_HAIR,
    );
    ribbon(c, [2, -85, 5, -80, 6.5, -76], [1.8, 0.5], "#ff7624", 5);
    oval(c, -6.5, -82.5, 2.2, 2.0, GOLD[1]);

    c.restore();
  },

  // --------------------------------------------------------------------------
  // KESTREL — Agile wind counter-striker: gold-trimmed emerald hunter hood,
  // twin sweeping plumes, billowing scarf, twin curved emerald sabers.
  // --------------------------------------------------------------------------
  kestrel(c, { t, ph, a = 0 }) {
    const sw = sine(2.1 * t);
    const sw2 = sine(2.7 * t + 1.0);
    const bob = ph == null ? 1.1 * sine(1.9 * t) : -1.6 * Math.abs(sine(ph));
    const stL = stepOffset(ph, -5, 9);
    const stR = stepOffset(ph == null ? null : ph + HALF_TURN, 5, 9);

    c.save();
    c.translate(0, bob);

    // Sweeping wind-tossed emerald & mint scarf streamers
    clothShape(
      c,
      [-4, -63, -16, -68 + sw, -28 + 2.2 * sw, -60 + 2 * sw2, -40 + 3 * sw, -66 + 2 * sw, -44 + 3 * sw2, -55 + 2.5 * sw, -29 + 2 * sw, -52 + sw, -14, -56, -3, -57],
      ["#105240", "#1f8a68", "#74dcb8"],
      [[[-10, -61, -26 + 2 * sw, -58 + sw, -40 + 3 * sw, -60 + 2 * sw], 2.5, 2]],
      0.95,
    );
    clothShape(
      c,
      [-4, -59, -14, -50, -24 + 2 * sw, -38 + sw2, -33 + 2.5 * sw2, -36 + 2 * sw, -25 + 2 * sw, -30 + sw, -12, -42, -3, -53],
      ["#489a7e", "#c4f6e2", "#ffffff"],
      [[[-12, -48, -26 + 2 * sw, -36 + sw], 2, 0]],
      0.9,
    );

    // Agile legs & scout boots
    if (stL) {
      paintArm(c, -3, -29, stL[0], stL[1], 6.8, "#243a3a", "#4a3122", 2, stL[2]);
      paintArm(c, 3, -29, stR[0], stR[1], 7.0, "#2c4646", "#5a3c28", 2, stR[2]);
    } else {
      paintArm(c, -4, -29, -12, -bob, 6.8, "#243a3a", "#4a3122", 3, 0.2);
      paintArm(c, 4, -29, 10, -bob, 7.0, "#2c4646", "#5a3c28", 4, 0);
    }

    // Helper for curved emerald wind-sabers
    const drawSaber = (x, y, rot, flip = 1, len = 28) => {
      c.save();
      c.translate(x, y);
      c.rotate(rot);
      c.scale(1, flip);
      if (a > 0.05) glow(c, len * 0.55, 2, 14 + 8 * a, "#34d399", 0.25 + 0.45 * a);
      // Curved blade
      const blade = [2, -3.2, len * 0.42, -4.4, len * 0.8, -1.6, len, 7.2, len * 0.72, 3.4, len * 0.38, 2.6, 2, 2.4];
      shape(c, blade, "#dffcf2", 1.0, "#124d3d");
      ribbon(c, [4, -2.2, len * 0.45, -3.2, len * 0.78, -0.5, len * 0.94, 5.4], 1.7, "#34d399", 9);
      ribbon(c, [5, -1.6, len * 0.45, -2.5, len * 0.72, -0.2], 0.8, "#ffffff", 7);
      // Hilt & curved gold guard
      ribbon(c, [-7, 0, 2, 0], 3.0, "#4e301e", 4);
      shape(c, [1.5, -5.2, 4.2, -3.6, 4.2, 3.6, 1.5, 5.2, 0.5, 3, 0.5, -3], GOLD[1], 0.8, EDGE_INK);
      c.restore();
    };

    // Back counter-saber & arm
    const bx = -18 - 4 * a;
    const by = -44 + 1.2 * sw - 4 * a;
    drawSaber(bx, by, 2.45 - 0.5 * a, -1, 26);
    outlinedRibbon(c, [-7, -58, -13, -51, bx + 1, by], [5.2, 3.6], "#166e54");
    oval(c, bx + 0.5, by, 2.2, 2.1, "#e6b994");

    // Split dark-emerald scout skirt
    clothShape(
      c,
      [-8, -38, -13, -22, -6, -24, -2, -17, 2, -25, 7, -19, 12, -23, 8, -38],
      ["#0a362a", "#115442", "#268266"],
      [[[-5, -35, -7, -23], 3, 0]],
      0.95,
    );
    ribbon(c, [-12, -23.5, -6, -25, -2, -18.5, 2, -26, 7, -20.5, 11.5, -24], 1.2, GOLD[1], 10);

    // Emerald brigandine torso with leather X-straps
    clothShape(
      c,
      [-8, -62, -9, -49, -8, -37, 0, -35, 8, -37, 9, -49, 8, -62, 0, -64],
      ["#0c4032", "#166e54", "#36a47e"],
      [
        [[-5, -58, -5, -40], 3, 2],
        [[5, -58, 5, -40], 3, 0],
      ],
      1,
    );
    ribbon(c, [-7, -59, 7, -41], 2.2, "#5c3a22", 5);
    ribbon(c, [7, -59, -7, -41], 2.2, "#5c3a22", 5);
    ribbon(c, [-8.5, -40, 0, -38, 8.5, -40], 3.0, "#4e301e", 6);
    oval(c, 0.5, -38.5, 2.2, 2.0, "#34d399");

    // Front strike-saber & arm (slashes outward on attack `a`)
    const fx = 18 + 8 * a;
    const fy = -48 - 1.2 * sw - 4 * a;
    drawSaber(fx, fy, -0.52 + 0.72 * a, 1, 29);
    outlinedRibbon(c, [6, -58, 13, -52, fx - 1, fy], [5.2, 3.6], "#166e54");
    oval(c, fx - 0.5, fy, 2.2, 2.1, "#e6b994");

    // Feathered shoulder guard
    for (let i = 0; i < 4; i++) {
      feather(c, -8 + i * 2, -60 + i * 0.8, 11 - i * 0.6, 2.2 - i * 0.25 + 0.05 * sw, i % 2 ? ["#589e82", "#d8faec", "#ffffff"] : ["#125a45", "#2ba87f", "#9ef2d2"]);
    }

    // Wrapped forest scarf collar
    clothShape(
      c,
      [-9, -64, -7, -57, 1, -55, 9, -57, 10, -64, 1, -62],
      ["#105240", "#1f8a68", "#74dcb8"],
      [[[-7, -61, 1, -59, 8, -61], 2, 2]],
      0.95,
    );

    // Head with sunlit tan skin, sharp emerald eyes & dark-pine bangs
    paintFigureHead(c, 1, -73, 8.2, "#e6b994", { ec: "#1fa876", sh: "#985e42", b: 1.1, bc: "#164238", w: 0.94, l: 1.04, sm: 0.02, sk: 0.1 });
    shape(c, [-5, -77, -2, -80, 1, -77.5, 4, -80, 7.6, -77, 8, -81, -5.5, -81], KESTREL_HAIR[1], 0.6, INK);

    // Pointed deep-emerald hunter hood with gold trim
    clothShape(
      c,
      [-7, -66, -12, -74, -13, -84, -4, -91, 5, -90.5, 11, -85, 10.6, -78, 7.6, -81, 2, -82.5, -3.5, -79.5, -4.5, -72],
      ["#0c3c30", "#135a47", "#2c9272"],
      [[[-8, -76, -5, -86, 4, -88], 3, 2]],
      1.05,
    );
    ribbon(c, [-6.5, -67, -4.5, -75, -3, -80, 3, -82.5, 9.6, -79], 1.5, GOLD[1], 10);

    // Twin sweeping kestrel plume feathers sweeping back from hood
    feather(c, -6, -82, 21, -2.85 + 0.06 * sw, ["#4a9a7e", "#dffcf0", "#ffffff"], 0.24);
    feather(c, -5, -84, 19, -2.55 + 0.08 * sw2, ["#125a45", "#2eb88c", "#a8f5d8"], 0.23);
    oval(c, -6, -82.5, 2.2, 2.2, GOLD[1]);

    c.restore();
  },

  // --------------------------------------------------------------------------
  // DORAN — Fortress juggernaut: horned granite great-helm, glowing amber visor,
  // massive spiked granite pauldrons, spiked basalt tower-shield, gripped granite war-pick.
  // --------------------------------------------------------------------------
  doran(c, { t, ph, a = 0 }) {
    const bob = ph == null ? 0.7 * sine(1.3 * t) : -1.2 * Math.abs(sine(ph));
    const sw = sine(1.4 * t);
    const stL = stepOffset(ph, -6, 9);
    const stR = stepOffset(ph == null ? null : ph + HALF_TURN, 6, 9);

    // Tattered dark fortress cloak behind
    clothShape(
      c,
      [-8, -68 + bob, -20, -54 + bob, -27 + 1.5 * sw, -28, -30 + 2 * sw, -8, -18, -12, -10, -6, -4, -18, 6, -46],
      ["#1a221e", "#35403a", "#56665c"],
      [[[-14, -58, -24 + sw, -14], 6, 0]],
      1.05,
    );

    // Heavy armored legs & granite-cuffed boots
    if (stL) {
      paintArm(c, -6, -32, stL[0], stL[1], 11.4, "#33363e", "#4f5560", 2, stL[2], 1.35);
      paintArm(c, 6, -32, stR[0], stR[1], 12.0, "#3c404a", "#5c626e", 2, stR[2], 1.35);
    } else {
      paintArm(c, -8, -32, -15, 0, 11.4, "#33363e", "#4f5560", -2, 0, 1.38);
      paintArm(c, 7, -32, 12, 0, 12.0, "#3c404a", "#5c626e", 3, 0, 1.38);
    }

    // Back armored upper arm leading cleanly into the weapon-gripping gauntlet
    const gx = -25 - 1.5 * a;
    const gy = -45 + bob - 2 * a;
    outlinedRibbon(c, [-14, -64 + bob, -22, -55 + bob, gx, gy], [10.4, 7.6], "#4f5560");
    ribbon(c, [-16, -63 + bob, -22.5, -55 + bob], 2.2, "#9ca4b2", 4);

    // Heavy granite war-pick / warhammer gripped firmly in Doran's back gauntlet, angled boldly up-left
    c.save();
    c.translate(gx, gy);
    c.rotate(-0.28 - 0.16 * a);
    // Thick iron-bound oak haft running cleanly through the gauntlet grip
    outlinedRibbon(c, [0, 24, 0, -52], [3.2, 3.6], "#5c3b24", 1.25);
    ribbon(c, [-0.8, 20, -0.8, -48], 1.0, "#8c5f3c", 6);
    // Iron pommel cap & upper shaft iron bands
    shape(c, [-3.0, 22, 3.0, 22, 2.6, 27, -2.6, 27], "#5c6472", 0.85, INK);
    ribbon(c, [-2.4, -38, 2.4, -38], 3.2, GOLD[1], 3);
    // Bold faceted granite warhammer face (right side of head)
    paintRock(
      c,
      [-2, -57, 14, -59, 17, -52, 16, -45, 13, -42, -2, -44],
      DORAN_GRANITE,
      seededRandom(71),
      { k: 1, m: 4, lw: 1.05 },
    );
    // Crisp iron collar straps & beveled silver hammer edge
    ribbon(c, [3, -57, 3, -44], 2.6, "#343944", 4);
    ribbon(c, [13.5, -57.5, 16, -51.5, 14.5, -44], 1.6, "#eef2f8", 5);
    // Long curved razor-sharp granite/steel war-pick spike thrusting outward-left
    fillPoly(c, [-2, -56, -14, -55, -24, -46, -14, -47, -2, -45], "#8d96a4");
    fillPoly(c, [-2, -56, -14, -55, -24, -46, -13, -51, -2, -52], "#e2e7f0");
    strokeSpline(c, [-2, -56, -14, -55, -24, -46, -14, -47, -2, -45], INK, 1.0);
    // Top iron spike finial & glowing amber earth-rune core
    fillPoly(c, [-3.4, -56, 0, -65, 3.4, -56], "#aeb6c4");
    strokeSpline(c, [-3.4, -56, 0, -65, 3.4, -56], INK, 0.9);
    glow(c, 7, -50.5, 8 + 5 * a, "#f59e0b", 0.48 + 0.35 * a);
    shape(c, [7, -54.5, 3.8, -50.5, 7, -46.5, 10.2, -50.5], "#f59e0b", 0.85, INK);
    oval(c, 6.4, -51.4, 1.0, 1.2, "#fff8cc");
    c.restore();

    // Articulated iron-and-granite gauntlet cuff & armored fingers wrapping firmly OVER the weapon haft
    shape(c, [gx - 4.8, gy - 5.2, gx + 4.4, gy - 4.6, gx + 5.2, gy + 4.2, gx - 4.2, gy + 4.8], "#525866", 1.05, INK);
    ribbon(c, [gx - 3.6, gy - 3.6, gx + 3.4, gy - 3.0], 1.8, "#c2cad6", 4);
    ribbon(c, [gx - 3.2, gy + 0.6, gx + 3.6, gy + 1.0], 1.4, "#242832", 4);
    ribbon(c, [gx - 2.6, gy - 6.0, gx + 3.2, gy - 5.6], 3.0, GOLD[1], 4);

    // Plated basalt waist tasset
    paintRock(
      c,
      [-15, -39, -18, -21, -7, -18, 1, -22, 9, -18, 17, -21, 15, -39],
      DORAN_BASALT,
      seededRandom(72),
      { k: 0, m: 4, lw: 1.0 },
    );
    ribbon(c, [-7, -38, -7, -19], 1.6, "#1d2028", 4);
    ribbon(c, [8, -38, 8, -19], 1.6, "#1d2028", 4);

    // Broad fortress basalt cuirass with glowing amber earth-veins
    paintRock(
      c,
      [-16, -71 + bob, -20, -55 + bob, -16, -37, 0, -33, 16, -37, 20, -55 + bob, 16, -71 + bob, 0, -75 + bob],
      DORAN_BASALT,
      seededRandom(73),
      { k: 0, m: 7, lw: 1.15 },
    );
    ribbon(c, [-11, -64 + bob, -5, -56 + bob, -7, -46], 2.0, "#f59e0b", 5);
    ribbon(c, [11, -64 + bob, 6, -56 + bob, 8, -46], 2.0, "#f59e0b", 5);
    // Heavy iron belt + chest amber core gem
    clothShape(c, [-17, -42, -17, -35, 0, -31.5, 17, -35, 17, -42, 0, -38.5], ["#1c1e26", "#2f333e", "#565c6c"], [], 0.9);
    shape(c, [1, -62 + bob, -3.6, -54 + bob, 1, -46 + bob, 5.6, -54 + bob], "#f59e0b", 0.95, INK);
    oval(c, 0, -56 + bob, 1.4, 2.0, "#fff8cc");

    // Massive spiked granite pauldrons
    paintRock(c, [-26, -65 + bob, -22, -77 + bob, -10, -76 + bob, -6, -65 + bob, -12, -57 + bob, -22, -57 + bob], DORAN_GRANITE, seededRandom(74), { k: 0, m: 4 });
    shape(c, [-24, -71 + bob, -31, -83 + bob, -18, -77 + bob], "#a8b0bc", 0.9, INK);
    shape(c, [-16, -76 + bob, -16, -86 + bob, -10, -76 + bob], "#a8b0bc", 0.9, INK);

    paintRock(c, [8, -67 + bob, 14, -76 + bob, 24, -74 + bob, 26, -63 + bob, 18, -57 + bob, 9, -60 + bob], DORAN_GRANITE, seededRandom(75), { k: 0, m: 3 });
    shape(c, [22, -72 + bob, 29, -82 + bob, 17, -75 + bob], "#a8b0bc", 0.9, INK);

    // Horned granite great-helm (crown near y = -101, horns to y = -106)
    const hy = -86 + bob;
    // Twin curved stone horns
    paintRock(c, [-9, hy - 5, -20, hy - 8, -24, hy - 16, -21, hy - 22, -17, hy - 16, -12, hy - 12, -5, hy - 11], DORAN_HORN, seededRandom(76), { k: 0, m: 3 });
    paintRock(c, [10, hy - 5, 20, hy - 8, 24, hy - 15, 21, hy - 21, 17, hy - 15, 13, hy - 12, 7, hy - 11], DORAN_HORN, seededRandom(77), { k: 0, m: 3 });
    // Great-helm body
    paintRock(
      c,
      [-11, hy + 12, -13, hy - 3, -7, hy - 13, 2, hy - 15, 10, hy - 12, 14, hy - 2, 13, hy + 12, 6, hy + 15, 2, hy + 11, -3, hy + 15],
      DORAN_GRANITE,
      seededRandom(78),
      { k: 1, m: 5, lw: 1.1 },
    );
    // Gold central helm crest
    ribbon(c, [2, hy - 14, 2, hy - 3], 3.0, GOLD[1], 5);
    // Dark recessed visor slit + glowing amber eyes
    shape(c, [-5, hy - 1, 12.5, hy - 1.5, 12, hy + 4, 5, hy + 4.5, 2.5, hy + 7.5, 0, hy + 4.5, -4.5, hy + 4.5], "#120c14", 0.85, "#262a34");
    for (const ex of [0.2, 7.6]) {
      glow(c, ex, hy + 1.4, 6.5, "#f59e0b", 0.72);
      oval(c, ex, hy + 1.4, 2.2, 1.3, "#ffbf3f");
      oval(c, ex, hy + 1.2, 0.9, 0.7, "#fffbe0");
    }

    // Spiked basalt tower-shield held in front (surges forward with amber glow on attack `a`)
    c.save();
    c.translate(22 + 6 * a, -36 + 0.6 * bob);
    // Protruding iron/granite thorns around the shield perimeter
    const spikes = [
      [-12, -20, -8, -6],
      [12, -20, 8, -6],
      [14, -2, 10, 0],
      [13, 14, 9, 4],
      [0, 27, 0, 9],
      [-13, 14, -9, 4],
    ];
    for (const [tx, ty, dx, dy] of spikes) {
      shape(c, [tx - dy * 0.28, ty + dx * 0.28, tx + dx, ty + dy, tx + dy * 0.28, ty - dx * 0.28], "#b8bec8", 0.9, INK);
    }
    // Gold-rimmed shield frame
    const outer = [-13, -24, 0, -29, 13, -24, 15, 12, 0, 28, -15, 12];
    shape(c, outer, GOLD[1], 1.25, INK);
    // Faceted basalt face
    const inner = [-10, -21, 0, -25, 10, -21, 11.5, 10, 0, 23, -11.5, 10];
    paintRock(c, inner, DORAN_BASALT, seededRandom(79), { k: 1, m: 5, lw: 0.95 });
    // Glowing amber chevron runes
    ribbon(c, [-9, -8, 0, -14, 9, -8], 2.2, "#f59e0b", 6);
    ribbon(c, [-8.5, 8, 0, 15, 8.5, 8], 2.2, "#f59e0b", 6);
    // Central amber fortress gem + glow
    glow(c, 0, 0, 14 + 10 * a, "#f59e0b", 0.36 + 0.42 * a);
    shape(c, [0, -8, -6, 0, 0, 8, 6, 0], "#f59e0b", 1.0, INK);
    fillPoly(c, [0, -6.5, -4.6, 0, 0, 1], "#ffe480");
    oval(c, -1.4, -2, 1.4, 2.0, "#fffbe0");
    c.restore();
  },
};

export const ACT2A_HERO_PACK = { FACE, FIG, HERO_ELEMENT, HERO_HEIGHT };
