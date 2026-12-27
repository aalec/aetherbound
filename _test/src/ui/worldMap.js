/**
 * World Map: the illustrated, interactive replacement for the text-card Atlas.
 *
 *   injectWorldMapStyles()                              adds the stylesheet once
 *   renderWorldMapMarkup(state, uiState)                HTML for the modal body
 *   mountWorldMap(containerEl, state, uiState, cbs)     paints the canvas and wires clicks
 *
 * How a map is painted
 *   1. A land/sea height field is sampled on a coarse grid from the act's blobs plus noise.
 *   2. Terrain and ocean are shaded into small textures, then clipped to a vector coastline
 *      traced from the same field, so shores stay crisp at any pixel density.
 *   3. Rivers, scenery and one hand-drawn landmark per region go on top.
 *      Steps 1-3 never depend on the save, so they are cached per act and size.
 *   4. Fog and routes are drawn from the player's progress.
 * Pins are HTML buttons placed in %, so they stay sharp, focusable and easy to tap.
 */
import { CHAR_BY_ID } from '../../../src/data/characters.js';
import { ELEMENTS } from '../../../src/data/elements.js';
import { MATERIALS } from '../../../src/data/items.js';
import { getQuestsForMap } from '../../../src/data/quests.js';
import { MAPS, MAP_BY_ID } from '../../../src/data/world.js';
import {
  INK, TAU, circleD, dark, fbm, fill, flame, gemD, glow, light, limbD, line, makeCanvas, mix, noise, part, rgb,
  rgba, rng, starD,
} from '../../../src/engine/artkit.js';
import { renderCharacterAvatarDataUrl } from '../engine/sprites.js';
import { getHighestUnlockedMapIndex, getMapExploration, getQuestProgress, isMapStoryComplete } from '../../../src/engine/state.js';

const STYLE_ID = 'aetherbound-worldmap-d1-css';
const ACT_NAME = { 1: 'The Frontier', 2: 'The Deep Convergence' };
const ACT_ROMAN = { 1: 'I', 2: 'II' };

// === GEOGRAPHY =============================================================
// All positions are 0..1 across the stage. x/y is where the pin sits.
// lo/hi: ground in shade and light. shore: beach. sea/deep: water close to and far from land.
// rough: relief strength. leg: how the route to the next region travels, and how far it bows.

const REGIONS = {
  1: { x: 0.165, y: 0.795, short: 'Mossvein', lo: '#2c5a34', hi: '#72a04c', shore: '#a9a468', sea: '#3c7280', rough: 0.5, leg: ['road', 0.16] },
  2: { x: 0.43, y: 0.872, short: 'Dewdrop Cove', lo: '#4d8a5c', hi: '#a3bd74', shore: '#e8d6a0', sea: '#3fa7a8', rough: 0.3, leg: ['road', -0.2] },
  3: { x: 0.71, y: 0.805, short: 'Kindle Steppe', lo: '#8f4526', hi: '#d38a48', shore: '#c98f5a', sea: '#3f6b7a', rough: 0.55, leg: ['road', -0.18] },
  4: { x: 0.87, y: 0.575, short: 'Breezecrest', lo: '#5f9379', hi: '#b6d6b4', shore: '#b9c7a2', sea: '#467c86', rough: 0.95, leg: ['road', 0.2] },
  5: { x: 0.565, y: 0.625, short: 'Deepdelve', lo: '#584a3c', hi: '#9a8262', shore: '#a08d6a', sea: '#3f6b7a', rough: 0.9, leg: ['road', -0.2] },
  6: { x: 0.235, y: 0.55, short: 'Saltglass', lo: '#a8b9bd', hi: '#e6ebe6', shore: '#f3eedd', sea: '#6fb3bd', rough: 0.14, leg: ['sea', -0.5] },
  7: { x: 0.135, y: 0.285, short: 'Ashrift Ridge', lo: '#2a2529', hi: '#5c4d4c', shore: '#4a3f40', sea: '#3a5262', rough: 1, leg: ['road', -0.2] },
  8: { x: 0.405, y: 0.35, short: 'Windspire', lo: '#5b7480', hi: '#a9bfbd', shore: '#93a29a', sea: '#44707f', rough: 1, leg: ['sky', -0.16] },
  9: { x: 0.655, y: 0.395, short: 'Glasslight', lo: '#4d3f63', hi: '#9079a0', shore: '#8d7f98', sea: '#4b5f80', rough: 0.7, leg: ['road', 0.2] },
  10: { x: 0.8, y: 0.215, short: 'Concord Gate', lo: '#65707f', hi: '#b7bdb9', shore: '#b3ab92', sea: '#466f80', rough: 0.45, leg: null },

  11: { x: 0.155, y: 0.815, short: 'Catacombs', lo: '#3a3a3f', hi: '#75706a', shore: '#6b655c', sea: '#38556a', rough: 0.85, leg: ['sea', 0.2] },
  12: { x: 0.42, y: 0.865, short: 'Abyssal Trench', lo: '#2f4a63', hi: '#5c8291', shore: '#6f8f93', sea: '#2c4d7c', deep: '#0e1433', rough: 0.4, leg: ['sea', 0.16] },
  13: { x: 0.7, y: 0.825, short: 'Cinderfall', lo: '#40282a', hi: '#8a4a38', shore: '#5e3f3b', sea: '#3f4a5c', rough: 0.95, leg: ['road', -0.18] },
  14: { x: 0.875, y: 0.62, short: 'Tempest Roost', lo: '#3f5560', hi: '#87a09f', shore: '#74878a', sea: '#3b5f70', rough: 1, leg: ['road', -0.14] },
  15: { x: 0.86, y: 0.32, short: 'Obsidian Quarry', lo: '#2b2b38', hi: '#625f70', shore: '#5a5663', sea: '#3a5068', rough: 0.5, leg: ['sea', -0.16] },
  16: { x: 0.6, y: 0.165, short: 'Maelstrom', lo: '#4d8272', hi: '#a4bc8a', shore: '#dccf9f', sea: '#3893a0', deep: '#173349', rough: 0.3, leg: ['sea', -0.18] },
  17: { x: 0.285, y: 0.205, short: 'Sunforge', lo: '#8a5a2c', hi: '#d1a155', shore: '#c9a368', sea: '#45606e', rough: 0.45, leg: ['road', -0.2] },
  18: { x: 0.13, y: 0.42, short: 'Skybreak', lo: '#6e8896', hi: '#c3d2cf', shore: '#a9b7b2', sea: '#4b7686', rough: 1, leg: ['road', 0.2] },
  19: { x: 0.31, y: 0.61, short: 'Refraction', lo: '#584a77', hi: '#a592bb', shore: '#a196ae', sea: '#51598a', rough: 0.6, leg: ['sky', -0.2] },
  20: { x: 0.565, y: 0.5, short: 'Convergence', lo: '#4a5170', hi: '#9aa3bd', shore: '#8f95ab', sea: '#46497d', deep: '#0c0d22', rough: 0.4, leg: null },
};

/** land / sea blobs: [x, y, radius, strength]. Sea blobs bite bays out of the land. */
const ACTS = {
  1: {
    seed: 1207,
    deep: '#16232f',
    land: [
      [0.17, 0.79, 0.15, 1.05], [0.31, 0.74, 0.12, 0.7], [0.43, 0.76, 0.12, 0.85], [0.7, 0.79, 0.15, 1.05], [0.57, 0.72, 0.13, 0.6],
      [0.86, 0.6, 0.13, 1.1], [0.56, 0.57, 0.17, 1], [0.27, 0.55, 0.13, 1], [0.39, 0.49, 0.12, 0.5], [0.15, 0.26, 0.13, 1.1],
      [0.27, 0.35, 0.1, 0.65], [0.41, 0.34, 0.13, 1], [0.655, 0.395, 0.15, 1], [0.78, 0.46, 0.11, 0.5], [0.8, 0.205, 0.14, 1.1],
      [0.75, 0.29, 0.1, 0.4], [0.335, 0.935, 0.036, 0.85], [0.52, 0.945, 0.042, 0.95], [0.575, 0.885, 0.028, 0.8], [0.045, 0.45, 0.035, 0.8], [0.93, 0.375, 0.035, 0.75],
    ],
    sea: [[0.47, 0.12, 0.15, 0.8], [0.44, 0.93, 0.075, 0.95], [0.08, 0.6, 0.07, 0.5], [0.93, 0.9, 0.12, 0.7], [0.55, 0.22, 0.07, 0.3], [0.3, 0.63, 0.04, 0.3]],
    rivers: [
      [[0.8, 0.55], [0.73, 0.62], [0.65, 0.68], [0.55, 0.74], [0.48, 0.79], [0.455, 0.865]],
      [[0.42, 0.4], [0.37, 0.46], [0.29, 0.45], [0.2, 0.43], [0.11, 0.46]],
    ],
    compass: [0.475, 0.115, 7.2],
    ships: [[0.605, 0.95, 0.95, 1], [0.045, 0.62, 0.8, -1]],
    serpent: [0.87, 0.905, 0.9],
  },
  2: {
    seed: 4471,
    deep: '#121a2c',
    land: [
      [0.14, 0.8, 0.15, 1.1], [0.27, 0.74, 0.1, 0.5], [0.72, 0.84, 0.16, 1.1], [0.84, 0.72, 0.12, 0.7], [0.88, 0.57, 0.13, 1.1],
      [0.88, 0.44, 0.11, 0.6], [0.86, 0.31, 0.14, 1.1], [0.28, 0.18, 0.15, 1.15], [0.19, 0.3, 0.12, 0.7], [0.12, 0.42, 0.13, 1.1],
      [0.18, 0.55, 0.11, 0.6], [0.29, 0.62, 0.13, 1.1], [0.36, 0.3, 0.06, 0.5], [0.475, 0.76, 0.035, 0.8], [0.35, 0.95, 0.04, 0.8], [0.73, 0.53, 0.04, 0.8],
      [0.7, 0.33, 0.035, 0.7],
    ],
    sea: [[0.42, 0.88, 0.11, 0.9], [0.565, 0.49, 0.16, 0.9], [0.6, 0.165, 0.12, 0.6], [0.5, 0.66, 0.08, 0.5], [0.04, 0.62, 0.05, 0.5]],
    rivers: [
      [[0.8, 0.77], [0.82, 0.69], [0.76, 0.63], [0.69, 0.6]],
      [[0.16, 0.36], [0.22, 0.43], [0.2, 0.52], [0.09, 0.57], [0.02, 0.6]],
    ],
    compass: [0.905, 0.105, 6],
    ships: [[0.435, 0.105, 0.95, -1]],
    serpent: [0.555, 0.735, 0.9],
    entry: [0.02, 1.04],
  },
};

// === PAINT KIT =============================================================
// Landmarks and scenery are drawn in "units": 1 unit is 1% of the stage's geometric mean size,
// so the art keeps its proportions on a phone and on a desktop.

const cel = (c, d, col, o = {}) => part(c, d, col, { sh: 0.6, hi: 0.22, ink: 0.3, ...o });
const poly = (...pts) => `M${pts.map(p => `${p[0].toFixed(2)} ${p[1].toFixed(2)}`).join('L')}Z`;
const box = (x, y, w, h) => `M${x} ${y}h${w}v${h}h${-w}Z`;
const ground = (c, x, y, rx, a = 0.32) => fill(c, circleD(x, y, rx, rx * 0.3), `rgba(18,12,26,${a})`);

/** Cartographic peak: lit left face, zigzag ridge, shaded right face with hachures. */
function peak(c, x, y, w, h, col, { skew = 0, cap = null, ink = 0.3 } = {}) {
  const ax = x + skew;
  const ay = y - h;
  const d = `${poly(
    [x - w, y], [x - w * 0.66 + skew * 0.3, y - h * 0.4], [x - w * 0.46 + skew * 0.4, y - h * 0.47], [ax - w * 0.1, y - h * 0.9], [ax, ay],
    [x + w * 0.34 + skew * 0.55, y - h * 0.56], [x + w * 0.55 + skew * 0.4, y - h * 0.46], [x + w, y], [x + w * 0.3, y + h * 0.06], [x - w * 0.4, y + h * 0.05],
  )}`;
  cel(c, d, col, {
    sh: 0,
    hi: 0.2,
    ink,
    inside: (q) => {
      fill(q, poly([ax, ay], [ax + w * 0.12, y - h * 0.66], [x - w * 0.06 + skew * 0.4, y - h * 0.42], [x + w * 0.16, y - h * 0.2], [x - w * 0.02, y + h * 0.1], [x + w * 1.1, y + h * 0.1], [x + w, ay]), dark(col, 0.42));
      if (cap) {
        const r = y - h * 0.62;
        fill(q, poly([ax, ay - 1], [x - w * 0.5 + skew * 0.5, r + h * 0.1], [x - w * 0.24 + skew * 0.6, r - h * 0.02], [x - w * 0.1 + skew * 0.6, r + h * 0.13], [x + w * 0.07 + skew * 0.6, r - h * 0.03], [x + w * 0.22 + skew * 0.6, r + h * 0.08], [x + w * 0.5 + skew * 0.5, r + h * 0.04]), cap);
        fill(q, poly([ax, ay], [ax + w * 0.12, y - h * 0.66], [x + w * 0.2 + skew * 0.6, r + h * 0.09], [x + w * 0.52 + skew * 0.5, r + h * 0.04]), 'rgba(40,44,82,.34)');
      }
      for (let i = 0; i < 3; i++) {
        const t = 0.28 + i * 0.2;
        line(q, `M${x + w * t} ${y - h * (0.42 - i * 0.13)}L${x + w * (t + 0.05)} ${y - h * 0.03}`, 'rgba(20,12,30,.3)', 0.16);
      }
    },
  });
}

/** Volcano: a peak with its top bitten off and lava in the notch. */
function volcano(c, x, y, w, h, col, smoke = true) {
  if (smoke) puff(c, x + w * 0.35, y - h * 1.4, w * 0.42, '#6d6067', 0.6);
  if (smoke) puff(c, x + w * 0.02, y - h * 1.14, w * 0.26, '#877673', 0.7);
  cel(c, `M${x - w} ${y}Q${x - w * 0.42} ${y - h * 0.35} ${x - w * 0.27} ${y - h}L${x + w * 0.27} ${y - h}Q${x + w * 0.42} ${y - h * 0.35} ${x + w} ${y}Q${x} ${y + h * 0.12} ${x - w} ${y}Z`, col, {
    sh: 0,
    inside: (q) => {
      fill(q, `M${x + w * 0.06} ${y - h}Q${x + w * 0.02} ${y - h * 0.4} ${x + w * 0.2} ${y + h * 0.1}H${x + w}V${y - h}Z`, dark(col, 0.42));
      line(q, `M${x - w * 0.06} ${y - h}Q${x - w * 0.18} ${y - h * 0.6} ${x - w * 0.05} ${y - h * 0.42}T${x - w * 0.16} ${y - h * 0.06}`, '#ff8a3a', 0.75);
      line(q, `M${x + w * 0.12} ${y - h}Q${x + w * 0.24} ${y - h * 0.7} ${x + w * 0.2} ${y - h * 0.5}`, '#e8602a', 0.55);
    },
  });
  cel(c, circleD(x, y - h, w * 0.27, w * 0.09), '#ffb04a', { sh: 0, hi: 0 });
  glow(c, x, y - h, w * 0.7, '#ff8030', 0.4);
}

function puff(c, x, y, s, col, a = 1) {
  c.save();
  c.globalAlpha *= a;
  const blobs = [[-0.95, 0.12, 0.5], [-0.35, -0.22, 0.66], [0.38, -0.12, 0.6], [0.98, 0.16, 0.44], [0, 0.22, 0.7]];
  const shape = (dy, k) => {
    c.beginPath();
    for (const [bx, by, r] of blobs) {
      c.moveTo(x + (bx + r * k) * s, y + by * s + dy);
      c.ellipse(x + bx * s, y + by * s + dy, r * s * k, r * s * 0.72 * k, 0, 0, TAU);
    }
    c.fill();
  };
  c.fillStyle = dark(col, 0.38);
  shape(s * 0.16, 1);
  c.fillStyle = col;
  shape(0, 0.96);
  c.fillStyle = light(col, 0.38);
  shape(-s * 0.13, 0.66);
  c.restore();
}

function shard(c, x, y, w, h, lean, col, o = {}) {
  const top = [x + lean, y - h];
  cel(c, poly([x - w, y], [x - w * 0.95 + lean * 0.62, y - h * 0.7], top, [x + w * 0.95 + lean * 0.66, y - h * 0.62], [x + w, y], [x, y + w * 0.4]), col, {
    sh: 0,
    hi: 0.18,
    ...o,
    inside: (q) => {
      fill(q, poly(top, [x + w * 0.15 + lean * 0.5, y - h * 0.52], [x + w * 0.12, y + w * 0.5], [x + w * 2 + Math.abs(lean), y + 1], [x + w * 2 + lean, y - h]), o.shade || dark(col, 0.42));
      line(q, `M${top[0]} ${top[1]}L${x + w * 0.15 + lean * 0.5} ${y - h * 0.52}L${x + w * 0.12} ${y + w * 0.4}`, light(col, 0.6), 0.16);
    },
  });
}

/** Tall eroded stone pillar with strata, used for sky spires. */
function pillar(c, x, y, w, h, col, top) {
  cel(c, `M${x - w * 1.1} ${y}Q${x - w * 0.55} ${y - h * 0.3} ${x - w * 0.8} ${y - h * 0.62}T${x - w * 0.62} ${y - h}Q${x} ${y - h - w * 0.55} ${x + w * 0.7} ${y - h * 0.97}Q${x + w * 0.4} ${y - h * 0.7} ${x + w * 0.74} ${y - h * 0.45}T${x + w * 1.1} ${y}Q${x} ${y + w * 0.6} ${x - w * 1.1} ${y}Z`, col, {
    sh: w * 0.62,
    inside: (q) => {
      for (let i = 1; i < 5; i++) line(q, `M${x - w * 1.2} ${y - h * i * 0.18}q${w} ${w * 0.42} ${w * 2.4} ${-w * 0.1}`, 'rgba(24,16,38,.28)', 0.2);
    },
  });
  if (top) cel(c, `M${x - w * 0.9} ${y - h + w * 0.2}Q${x - w * 0.6} ${y - h - w * 0.85} ${x + w * 0.1} ${y - h - w * 0.6}Q${x + w * 0.95} ${y - h - w * 0.7} ${x + w * 0.92} ${y - h + w * 0.25}Q${x} ${y - h + w * 0.7} ${x - w * 0.9} ${y - h + w * 0.2}Z`, top, { sh: 0.35 });
}

function hut(c, x, y, s, roof, wall = '#d9c49a') {
  ground(c, x, y, s * 1.3);
  cel(c, box(x - s * 0.72, y - s * 0.95, s * 1.44, s * 0.95), wall, { sh: 0.32, hi: 0.12, ink: 0.24 });
  fill(c, box(x - s * 0.2, y - s * 0.6, s * 0.4, s * 0.6), '#4a3226');
  cel(c, poly([x - s, y - s * 0.85], [x - s * 0.1, y - s * 1.85], [x + s, y - s * 0.85]), roof, { sh: 0.32, hi: 0.14, ink: 0.24 });
}

function tower(c, x, y, w, h, col, roof = null, { crenel = !roof } = {}) {
  cel(c, `M${x - w} ${y}L${x - w * 0.86} ${y - h}H${x + w * 0.86}L${x + w} ${y}Q${x} ${y + w * 0.5} ${x - w} ${y}Z`, col, { sh: 0, inside: (q) => fill(q, box(x + w * 0.15, y - h - 1, w * 2, h + 3), dark(col, 0.36)) });
  if (crenel) {
    cel(c, `M${x - w * 1.15} ${y - h + w * 0.3}v${-w * 1.1}h${w * 0.5}v${w * 0.45}h${w * 0.4}v${-w * 0.45}h${w * 0.5}v${w * 0.45}h${w * 0.4}v${-w * 0.45}h${w * 0.5}v${w * 1.1}Z`, light(col, 0.12), { sh: 0.3, hi: 0.12, ink: 0.24 });
  }
  if (roof) cel(c, poly([x - w * 1.3, y - h + w * 0.1], [x, y - h - w * 2.7], [x + w * 1.3, y - h + w * 0.1]), roof, { sh: 0.45, hi: 0.15 });
}

function pennant(c, x, y, h, col, dir = 1) {
  line(c, `M${x} ${y}V${y - h}`, INK, 0.28);
  cel(c, `M${x} ${y - h}q${dir * 1.3} ${-0.6} ${dir * 2.6} ${0.2}q${-dir * 0.7} ${0.5} ${-dir * 0.2} ${1.1}q${-dir * 1.2} ${-0.5} ${-dir * 2.4} ${0.1}Z`, col, { sh: 0.2, hi: 0, ink: 0.2 });
}

// --- Scenery stamps: (ctx, x, y, size, random) ----------------------------------

const STAMP = {
  tree(c, x, y, s, r) {
    const col = mix('#3d7a3c', '#7fae48', r());
    ground(c, x, y, s * 0.95);
    fill(c, box(x - s * 0.14, y - s * 0.7, s * 0.28, s * 0.7), '#4f3626');
    cel(c, `M${x - s} ${y - s * 0.7}q${-s * 0.1} ${-s * 0.8} ${s * 0.6} ${-s * 0.8}q${s * 0.4} ${-s * 0.62} ${s * 0.85} ${s * 0.02}q${s * 0.72} ${s * 0.12} ${s * 0.5} ${s * 0.78}q${-s * 0.9} ${s * 0.5} ${-s * 1.95} 0Z`, col, { sh: s * 0.3, hi: 0.12, ink: 0.22 });
  },
  pine(c, x, y, s, r) {
    const col = mix('#3a6e5b', '#6ea285', r());
    ground(c, x, y, s * 0.7);
    cel(c, poly([x - s * 0.7, y], [x - s * 0.36, y - s * 0.85], [x - s * 0.5, y - s * 0.85], [x, y - s * 2.1], [x + s * 0.5, y - s * 0.85], [x + s * 0.36, y - s * 0.85], [x + s * 0.7, y]), col, { sh: s * 0.32, hi: 0.1, ink: 0.22 });
  },
  acacia(c, x, y, s, r) {
    ground(c, x, y, s * 0.9);
    line(c, `M${x} ${y}L${x - s * 0.1} ${y - s * 0.8}L${x - s * 0.6} ${y - s * 1.3}M${x - s * 0.1} ${y - s * 0.8}L${x + s * 0.5} ${y - s * 1.3}`, '#4b2a1c', s * 0.16);
    cel(c, circleD(x, y - s * 1.45, s * 1.15, s * 0.36), mix('#a8772e', '#c9a13f', r()), { sh: 0.26, hi: 0.1, ink: 0.22 });
  },
  palm(c, x, y, s) {
    ground(c, x + s * 0.2, y, s * 0.6);
    line(c, `M${x} ${y}q${s * 0.05} ${-s * 0.9} ${s * 0.5} ${-s * 1.6}`, '#6b4a2e', s * 0.2);
    const tx = x + s * 0.5;
    const ty = y - s * 1.6;
    for (const a of [-2.9, -2.2, -1.3, -0.5, 0.2]) {
      const ex = tx + Math.cos(a) * s * 1.1;
      const ey = ty + Math.sin(a) * s * 0.62 + s * 0.24;
      line(c, `M${tx} ${ty}Q${(tx + ex) / 2} ${Math.min(ty, ey) - s * 0.34} ${ex} ${ey}`, INK, s * 0.34);
      line(c, `M${tx} ${ty}Q${(tx + ex) / 2} ${Math.min(ty, ey) - s * 0.34} ${ex} ${ey}`, a < -1.8 ? '#7fb55a' : '#4e8f52', s * 0.2);
    }
  },
  rock(c, x, y, s, r, col = '#8a7d70') {
    ground(c, x, y, s * 1.1);
    cel(c, poly([x - s, y], [x - s * 0.7, y - s * 0.7], [x - s * 0.1, y - s * (0.9 + r() * 0.3)], [x + s * 0.65, y - s * 0.55], [x + s, y]), col, { sh: s * 0.34, hi: 0.12, ink: 0.22 });
  },
  mesa(c, x, y, s, r) {
    const col = mix('#a14f2c', '#c97443', r());
    ground(c, x, y, s * 1.4);
    cel(c, poly([x - s * 1.3, y], [x - s * 0.85, y - s * 0.5], [x - s * 0.8, y - s * 1.25], [x + s * 0.7, y - s * 1.3], [x + s * 0.8, y - s * 0.5], [x + s * 1.3, y]), col, {
      sh: s * 0.4,
      hi: 0.16,
      ink: 0.24,
      inside: (q) => {
        line(q, `M${x - s * 1.4} ${y - s * 0.52}h${s * 3}`, 'rgba(60,18,14,.4)', 0.22);
        line(q, `M${x - s * 1.4} ${y - s * 0.86}h${s * 3}`, 'rgba(255,214,160,.35)', 0.2);
      },
    });
  },
  hill(c, x, y, s, r, base = '#5f9145') {
    cel(c, `M${x - s * 1.4} ${y}Q${x - s * 0.5} ${y - s * 1.5} ${x + s * 0.3} ${y - s * 0.7}Q${x + s * 0.8} ${y - s * 1.1} ${x + s * 1.4} ${y}Z`, mix(base, light(base, 0.2), r()), { sh: s * 0.35, hi: 0.14, ink: 0.2 });
  },
  jade(c, x, y, s, r) { peak(c, x, y, s * 1.05, s * (1.5 + r() * 0.5), mix('#7eae92', '#a9cdaa', r()), { cap: '#edf5e6', ink: 0.24 }); },
  crag(c, x, y, s, r) { peak(c, x, y, s * 0.95, s * (1.5 + r() * 0.7), mix('#7e8f97', '#9aaaa8', r()), { cap: '#e9f0ef', ink: 0.24 }); },
  brown(c, x, y, s, r) { peak(c, x, y, s * 1.1, s * (1.3 + r() * 0.4), mix('#76604a', '#9b815f', r()), { ink: 0.24 }); },
  basalt(c, x, y, s, r) { peak(c, x, y, s * 0.85, s * (1.5 + r() * 0.9), mix('#3a3237', '#564a4c', r()), { skew: (r() - 0.5) * s, ink: 0.24 }); },
  ember(c, x, y, s, r) {
    line(c, `M${x - s} ${y}l${s * 0.6} ${-s * 0.3}l${s * 0.5} ${s * 0.35}l${s * (0.6 + r() * 0.5)} ${-s * 0.4}`, 'rgba(24,8,12,.75)', 0.62);
    line(c, `M${x - s} ${y}l${s * 0.6} ${-s * 0.3}l${s * 0.5} ${s * 0.35}l${s * 0.6} ${-s * 0.35}`, '#f0702c', 0.3);
  },
  salt(c, x, y, s) {
    const hex = Array.from({ length: 6 }, (_, i) => [x + Math.cos((i * TAU) / 6) * s * 1.1, y + Math.sin((i * TAU) / 6) * s * 0.52]);
    fill(c, poly(...hex), 'rgba(248,252,250,.5)');
    line(c, poly(...hex), 'rgba(86,110,122,.55)', 0.2);
  },
  crystal(c, x, y, s, r) {
    const col = mix('#a985d2', '#d49ad6', r());
    ground(c, x, y, s);
    shard(c, x - s * 0.4, y, s * 0.3, s * 1.1, -s * 0.45, col, { ink: 0.2 });
    shard(c, x + s * 0.25, y, s * 0.36, s * 1.6, s * 0.25, light(col, 0.2), { ink: 0.2 });
  },
  column(c, x, y, s, r) {
    for (let i = 0; i < 3; i++) {
      const h = s * (0.7 + r() * 1.1);
      const cx = x + (i - 1) * s * 0.55;
      cel(c, box(cx - s * 0.27, y - h, s * 0.54, h + (i % 2) * s * 0.2), '#5e5b5c', { sh: 0.3, hi: 0, ink: 0.2 });
      cel(c, circleD(cx, y - h, s * 0.27, s * 0.13), '#8d8882', { sh: 0, hi: 0, ink: 0.2 });
    }
  },
  tomb(c, x, y, s) {
    ground(c, x, y, s * 0.7);
    cel(c, `M${x - s * 0.45} ${y}v${-s * 0.8}q${s * 0.45} ${-s * 0.6} ${s * 0.9} 0v${s * 0.8}Z`, '#8f8a80', { sh: 0.26, hi: 0.1, ink: 0.22 });
  },
  glass(c, x, y, s, r) { shard(c, x, y, s * 0.42, s * (1 + r()), (r() - 0.5) * s, '#4d4a62', { ink: 0.2, shade: '#1d1b2b' }); },
  gold(c, x, y, s, r) { peak(c, x, y, s * 1.2, s * (0.9 + r() * 0.4), mix('#b07a38', '#d3a45a', r()), { ink: 0.22 }); },
  kelp(c, x, y, s, r) {
    const col = r() > 0.5 ? '#5fc7c4' : '#8a9ae8';
    for (const k of [-0.5, 0, 0.5]) line(c, `M${x + k * s} ${y}q${s * 0.35} ${-s * 0.5} 0 ${-s * (0.9 + r() * 0.5)}`, rgba(col, 0.62), 0.32);
    fill(c, circleD(x, y - s * 1.35, 0.32), light(col, 0.5));
  },
  float(c, x, y, s, r) {
    cel(c, poly([x - s, y - s * 0.3], [x - s * 0.4, y + s * 0.7], [x + s * 0.1, y + s * 1.25], [x + s * 0.55, y + s * 0.5], [x + s, y - s * 0.3]), '#5a5f80', { sh: s * 0.4, hi: 0, ink: 0.24 });
    cel(c, circleD(x, y - s * 0.3, s, s * 0.32), mix('#a2abc4', '#8fb2a2', r()), { sh: 0.2, hi: 0.1, ink: 0.24 });
  },
};

/** What grows where: [stamp, count, size, spread]. */
const SCENERY = {
  1: [['hill', 5, 2.7, 15], ['tree', 34, 1.75, 17]],
  2: [['palm', 11, 1.9, 15], ['tree', 9, 1.5, 15], ['hill', 2, 2, 12]],
  3: [['mesa', 7, 2, 16], ['acacia', 13, 1.7, 16], ['rock', 5, 1, 14]],
  4: [['jade', 9, 3, 14], ['pine', 16, 1.4, 15]],
  5: [['brown', 9, 2.8, 16], ['rock', 7, 1.1, 14], ['pine', 7, 1.3, 16]],
  6: [['salt', 24, 1.9, 14], ['rock', 3, 1, 13]],
  7: [['basalt', 13, 2.6, 14], ['ember', 9, 1.9, 13]],
  8: [['crag', 9, 2.7, 15], ['pine', 10, 1.3, 15]],
  9: [['crystal', 15, 1.8, 15], ['rock', 5, 1.2, 14]],
  10: [['hill', 3, 2.2, 14], ['pine', 13, 1.4, 14], ['rock', 3, 1.1, 13]],
  11: [['column', 10, 2, 15], ['tomb', 9, 1.6, 13], ['brown', 4, 2.4, 15]],
  12: [['kelp', 0, 1.6, 12]],
  13: [['basalt', 8, 2.5, 16], ['ember', 12, 2, 15], ['rock', 4, 1.2, 14]],
  14: [['crag', 11, 3, 15], ['pine', 7, 1.3, 14]],
  15: [['glass', 14, 1.9, 15], ['rock', 5, 1.2, 14]],
  16: [['palm', 0, 1.7, 12]],
  17: [['gold', 7, 2.6, 16], ['acacia', 8, 1.5, 15], ['rock', 4, 1.1, 14]],
  18: [['crag', 9, 2.9, 14], ['pine', 9, 1.3, 14]],
  19: [['crystal', 16, 2, 14], ['rock', 3, 1.1, 12]],
  20: [],
};

// === LANDMARKS =============================================================
// One per region. (0, 0) is the pin; a medallion hides roughly 5.5 units around it and its
// label sits just underneath, so the picture lives above and to both sides.

/** How far each tall landmark rises above its pin, so it can shrink to fit under the frame. */
const LANDMARK_TOP = { 8: 21, 10: 21, 16: 13.5, 17: 21.5, 18: 25.5 };

const LANDMARK = {
  // Mossvein Hollow: an ancient world-tree above a mossy hollow and its village
  1(c) {
    const r = rng(11);
    STAMP.hill(c, -8.5, -4.5, 4.6, r, '#4f8a43');
    STAMP.hill(c, 8.5, -5, 4.8, r, '#5b9446');
    ground(c, 0.4, -2.6, 6.5, 0.4);
    cel(c, 'M-2.4 -2C-1.6 -5 -1.8 -8 -3.4 -10.4L-1.6 -10L0 -12L1.7 -10L3.6 -10.8C1.8 -8 1.7 -5 3 -2L5 -1.2L1.4 -1.6L0 -0.6L-1.6 -1.6L-4.6 -1Z', '#6a4a30', { sh: 0.9 });
    cel(c, 'M-8.4 -11.4C-10.4 -14.6 -7.4 -17.4 -5 -16.8C-4 -20.2 1.2 -20.8 2.8 -18C6.4 -19 9 -15.8 7.6 -13C9.4 -10 5.6 -8 3.6 -9.4C1.6 -7.8 -1.8 -7.8 -3 -9.4C-5.4 -7.6 -8.6 -9 -8.4 -11.4Z', '#4f9142', {
      sh: 1.4,
      hi: 0.4,
      inside: (q) => {
        fill(q, circleD(-4.6, -14.4, 2.3, 1.5), '#79b552');
        fill(q, circleD(0.8, -16.8, 2.4, 1.4), '#8cc45c');
        fill(q, circleD(4.8, -13.6, 1.8, 1.1), '#6fae4d');
      },
    });
    for (const [x, y] of [[-6, -11.5], [2.4, -12.4], [5.6, -10.6], [-1.4, -14.2]]) fill(c, circleD(x, y, 0.38), '#f6e08a');
    hut(c, 9.6, -0.6, 1.9, '#b4553a');
    hut(c, 7.4, 1.6, 1.6, '#c98a3e');
    hut(c, -9.2, 0.6, 1.8, '#a8573f');
  },

  // Dewdrop Cove: lighthouse on the headland, sandbars and a moored sloop
  2(c) {
    cel(c, 'M5 -5.5Q6 -8.6 9.4 -8.2Q13 -7.6 12.6 -4.4Q8.6 -2.8 5 -5.5Z', '#a48f6c', { sh: 0.8 });
    tower(c, 9.2, -7, 1.15, 6.6, '#f0e7d2', null, { crenel: false });
    fill(c, box(8.1, -11.4, 2.2, 1.2), '#c8503c');
    fill(c, box(8.15, -8.9, 2.1, 1.1), '#c8503c');
    cel(c, box(8.3, -15, 1.8, 1.6), '#ffe08a', { sh: 0, hi: 0 });
    cel(c, poly([7.8, -14.8], [9.2, -16.7], [10.6, -14.8]), '#b8432f', { sh: 0.3 });
    glow(c, 9.2, -14.2, 4.5, '#ffdf8c', 0.34);
    hut(c, -8.2, -5.6, 2, '#3f8f94', '#ecdcb4');
    hut(c, -5.2, -7.4, 1.8, '#d9803e', '#ecdcb4');
    STAMP.palm(c, -11, -4.6, 2.3);
    STAMP.palm(c, 3.4, -7.2, 2.2);
    ship(c, -9.2, 3, 0.95, 1);
  },

  // Kindle Steppe: a smoking cone over red mesas
  3(c) {
    const r = rng(33);
    STAMP.mesa(c, -9.4, -4.4, 2.9, r);
    volcano(c, 1.4, -3.4, 7.4, 10.4, '#a04d2d');
    STAMP.mesa(c, 9.8, -1.4, 2.5, r);
    STAMP.acacia(c, -8.8, 0.8, 2.5, r);
    STAMP.acacia(c, 7.6, 2.4, 2, r);
  },

  // Breezecrest Trail: stepped jade summits, windmill and prayer pennants
  4(c) {
    peak(c, -6.6, -3.6, 5.2, 10.4, '#84b296', { cap: '#f1f7ea' });
    peak(c, 1, -4.2, 6.6, 14.6, '#9cc6a6', { cap: '#f7faf0', skew: -0.6 });
    peak(c, 7.4, -2.6, 4.4, 8.4, '#79a88c', { cap: '#eaf3e4' });
    c.save();
    c.setLineDash([0.7, 0.6]);
    line(c, 'M-9 0Q-6 -4 -2 -4.4T3 -7.4T0.6 -10.4', '#f4ead0', 0.42);
    c.restore();
    tower(c, -9.2, 0.8, 1.2, 4.4, '#efe4c8', '#b9603e');
    for (let i = 0; i < 4; i++) {
      const a = 0.5 + (i * TAU) / 4;
      cel(c, limbD(-9.2, -4.4, -9.2 + Math.cos(a) * 3.3, -4.4 + Math.sin(a) * 3.3, 0.2, 0.55), '#f7efd9', { sh: 0, hi: 0, ink: 0.2 });
    }
    pennant(c, 8.6, 1.8, 4.6, '#3f9a78');
  },

  // Deepdelve Caverns: a lantern-lit mine mouth under the mountain
  5(c) {
    peak(c, -7, -2.6, 5.4, 9.4, '#836b50');
    peak(c, 7.4, -2.8, 5.2, 8.8, '#7b644c');
    peak(c, 0, -0.6, 9.4, 16, '#94795a', { cap: '#cbb795' });
    cel(c, 'M-5.4 -1.4Q-5.8 -10.4 0 -10.8Q5.8 -10.4 5.4 -1.4Z', '#6c5540', { sh: 0.7 });
    fill(c, 'M-4.2 -1.4Q-4.4 -9 0 -9.4Q4.4 -9 4.2 -1.4Z', '#160f18');
    glow(c, 0, -5.4, 6, '#f2a03c', 0.42);
    fill(c, poly([-3.2, -9], [-2.6, -6.8], [-2, -9.2]), '#5b4736');
    fill(c, poly([1.6, -9.4], [2.2, -6.6], [2.9, -9]), '#5b4736');
    for (const x of [-7.2, 7.2]) {
      line(c, `M${x} -0.4V-4.6`, INK, 0.5);
      line(c, `M${x} -0.4V-4.4`, '#7a5638', 0.26);
      cel(c, circleD(x, -4.8, 0.75), '#ffc861', { sh: 0, hi: 0, ink: 0.2 });
      glow(c, x, -4.8, 2.8, '#ffb040', 0.4);
    }
    line(c, 'M6.6 1.4L12 3.6M7.6 0.4L13 2.6', '#3a2a22', 0.32);
    for (let i = 0; i < 5; i++) line(c, `M${6.8 + i * 1.2} ${1.7 + i * 0.5}l1.1 -1.1`, '#7a5638', 0.32);
  },

  // Saltglass Shoals: mirror pans, salt pillars and a glass obelisk
  6(c) {
    for (const [x, y, rx] of [[-9, -2.4, 4.4], [8.4, -4, 4.8], [-1.6, -8.6, 5.4], [9, 2.4, 3.2]]) {
      cel(c, circleD(x, y, rx, rx * 0.4), '#a9dbe2', {
        sh: 0,
        hi: 0,
        inkCol: '#6b8b98',
        inside: (q) => {
          fill(q, circleD(x, y + rx * 0.24, rx * 0.95, rx * 0.26), '#dff3f3');
          line(q, `M${x - rx * 0.5} ${y - rx * 0.1}h${rx * 0.7}M${x} ${y + rx * 0.12}h${rx * 0.5}`, '#ffffff', 0.24);
        },
      });
    }
    shard(c, 0.2, -6, 1.7, 12, 0.5, '#d5eef0', { shade: '#86b4c2' });
    shard(c, 3.6, -5.6, 1.1, 6.6, 1, '#e9f5f3', { shade: '#9dc2cb' });
    shard(c, -3.4, -5.8, 1.1, 5.2, -0.8, '#e2f1f0', { shade: '#94bbc6' });
    shard(c, -9.8, -3.4, 0.8, 3.8, 0.2, '#f6f4ea', { shade: '#b7bfbf' });
    shard(c, 9.6, -5, 0.8, 4.2, 0.4, '#f6f4ea', { shade: '#b7bfbf' });
  },

  // Ashrift Ridge: a black, broken lava shelf
  7(c) {
    glow(c, 0, -5, 11, '#e8551c', 0.32);
    shard(c, -8.2, -2.8, 2.2, 8.4, -1.4, '#4b3f43', { shade: '#231c22' });
    shard(c, 8.4, -3, 2.2, 9.4, 1.8, '#4f4347', { shade: '#231c22' });
    shard(c, -4, -4, 2.5, 12.6, -1, '#544649', { shade: '#261e24' });
    shard(c, 4.4, -4, 2.4, 11.2, 1.2, '#4b3f43', { shade: '#231c22' });
    shard(c, 0.2, -4, 2.7, 15.4, 0.4, '#5d4e50', { shade: '#2a2128' });
    for (const d of ['M-11 1Q-7 -1.6 -5.4 -3.8L-2 -4.6L0.2 -3.6L3.6 -5L6.6 -3Q8.6 -1 12 0.4', 'M-2 -4.6L-1.4 -8.4L-2.4 -11', 'M6.6 -3L7.6 -6.6']) {
      line(c, d, '#2a1013', 1.15);
      line(c, d, '#ef6a26', 0.62);
      line(c, d, '#ffd070', 0.2);
    }
  },

  // Windspire Crags: needle pillars strung with rope bridges, clouds at their waists
  8(c) {
    pillar(c, -9, -1.6, 1.7, 10.4, '#92a2a6', '#7fae8c');
    pillar(c, 8.8, -2, 1.8, 11.6, '#8a9aa0', '#7fae8c');
    pillar(c, -3.8, -4, 1.8, 13, '#9dacae', '#8dbb96');
    pillar(c, 3, -4, 2.1, 16.4, '#a7b5b5', '#97c49c');
    for (const d of ['M-8 -12.4Q-6 -10.6 -4.6 -16.4', 'M-2.4 -16.8Q0.6 -14.2 1.8 -19', 'M4.6 -19Q6.6 -13 8 -13.6']) {
      line(c, d, INK, 0.5);
      line(c, d, '#d9b77c', 0.24);
    }
    puff(c, -7.6, -5.4, 2.6, '#e4ecec', 0.92);
    puff(c, 7, -7, 2.9, '#e4ecec', 0.92);
    puff(c, 0, -8.8, 2.2, '#f0f4f2', 0.9);
  },

  // Glasslight Fault: a split in the earth full of leaning crystal
  9(c) {
    cel(c, 'M-12.6 -3.6L-8 -5.4L-5 -4.2L-1 -7.6L3 -6L6.6 -8L12.8 -6.4L8.4 -4.2L5.4 -4.6L2.4 -1.6L-2.4 -3.2L-6.6 -1.4Z', '#2a1838', { sh: 0, hi: 0, ink: 0.4 });
    line(c, 'M-11 -3.7L-7.6 -3.9L-5 -2.9L-1 -5.4L2.6 -4L6.4 -6.2L11 -6', '#d678c9', 0.6);
    line(c, 'M-11 -3.7L-7.6 -3.9L-5 -2.9L-1 -5.4L2.6 -4L6.4 -6.2L11 -6', '#ffe6f6', 0.18);
    glow(c, 0, -6, 10, '#c86ad0', 0.3);
    shard(c, -7.4, -5, 1.4, 6.8, -2.2, '#b489d6', { shade: '#6d4a94' });
    shard(c, -3.4, -6, 1.8, 9.8, -1.6, '#cf9add', { shade: '#7f54a0' });
    shard(c, 1.2, -6.4, 2.1, 12.8, 0.8, '#e4b4e0', { shade: '#9664ac' });
    shard(c, 5.6, -7, 1.6, 8.4, 2, '#9fa6e4', { shade: '#5a5ba0' });
    shard(c, 9.4, -6.2, 1.1, 5, 1.6, '#b489d6', { shade: '#6d4a94' });
    shard(c, 8.8, 0.8, 1, 3.6, 0.9, '#cf9add', { shade: '#7f54a0' });
    shard(c, -9.6, 0.8, 1, 3.4, -0.8, '#9fa6e4', { shade: '#5a5ba0' });
  },

  // The Concord Gate: a monumental archway between twin towers
  10(c) {
    cel(c, poly([-12.4, -1.6], [-10.6, -4.6], [10.6, -4.6], [12.4, -1.6], [10.4, 0.8], [-10.4, 0.8]), '#8d9299', { sh: 0.9 });
    cel(c, box(-11, -9.2, 22, 5.6), '#a9adae', { sh: 0.8, inside: (q) => { for (let i = 0; i < 9; i++) line(q, `M${-10 + i * 2.6} -9.2v5.6`, 'rgba(30,24,44,.18)', 0.2); } });
    tower(c, -10.6, -2.6, 1.7, 9, '#b9bbb6', '#4a6f8e');
    tower(c, 10.6, -2.6, 1.7, 9, '#b9bbb6', '#4a6f8e');
    cel(c, 'M-6.8 -3.4V-14.2Q-6.8 -20.2 0 -20.6Q6.8 -20.2 6.8 -14.2V-3.4Z', '#cfccc0', { sh: 1.1, hi: 0.35 });
    fill(c, 'M-4 -3.4V-13Q-4 -17 0 -17.2Q4 -17 4 -13V-3.4Z', '#1d2740');
    const g = c.createLinearGradient(0, -17, 0, -3);
    g.addColorStop(0, '#5a78a8');
    g.addColorStop(0.55, '#c3d4e4');
    g.addColorStop(1, '#fbf0d2');
    fill(c, 'M-3.1 -3.4V-13Q-3.1 -16 0 -16.2Q3.1 -16 3.1 -13V-3.4Z', g);
    glow(c, 0, -10, 7, '#dce9ff', 0.3);
    cel(c, starD(0, -18.8, 1.5, 0.4), '#f0c65a', { sh: 0.3, hi: 0, ink: 0.24 });
    ['#38a3d8', '#e0793c', '#3fb087', '#d99a2b'].forEach((col, i) => cel(c, gemD([-5.4, 5.4, -5.4, 5.4][i], [-13.6, -13.6, -8.6, -8.6][i], 0.7, 1), col, { sh: 0.2, hi: 0, ink: 0.22 }));
    pennant(c, -10.6, -16, 2.8, '#c9524a', -1);
    pennant(c, 10.6, -16, 2.8, '#c9524a');
  },

  // Basalt Catacombs: hexagonal columns over a carved crypt door
  11(c) {
    const cols = [[-10.4, 5.4], [-8.4, 7.8], [-6.4, 10.4], [-4.4, 12], [-2.2, 14], [0, 15], [2.2, 13.6], [4.4, 12.6], [6.4, 9.8], [8.4, 8.2], [10.4, 5]];
    for (const [x, h] of cols) {
      cel(c, box(x - 1.12, -2 - h, 2.24, h + 1), Math.abs(x) > 5 ? '#5a5658' : '#686466', { sh: 0.8, hi: 0.14 });
      cel(c, poly([x - 1.12, -2 - h], [x - 0.5, -2.6 - h], [x + 0.5, -2.6 - h], [x + 1.12, -2 - h], [x + 0.5, -1.4 - h], [x - 0.5, -1.4 - h]), '#9a948d', { sh: 0, hi: 0, ink: 0.24 });
    }
    cel(c, 'M-4.6 -1V-9L0 -12L4.6 -9V-1Z', '#8b8379', { sh: 0.8 });
    fill(c, 'M-2.8 -1V-7.2Q0 -10.2 2.8 -7.2V-1Z', '#140f1a');
    glow(c, 0, -5.4, 4.4, '#7fd0b0', 0.42);
    fill(c, circleD(0, -10, 0.72), '#d9cfb4');
    fill(c, circleD(-0.26, -10, 0.18) + circleD(0.26, -10, 0.18), '#2a2230');
    STAMP.tomb(c, -9.4, 1.6, 2.4);
    STAMP.tomb(c, 9.2, 1.8, 2.2);
  },

  // Abyssal Trench: a lightless rift ringed with drifting lights and old bones
  12(c) {
    [[13.6, 7.8, '#1b2f5a'], [11, 6.2, '#15234a'], [8.6, 4.7, '#0f1838'], [6.4, 3.4, '#090e24']].forEach(([rx, ry, col], i) => {
      cel(c, `M${-rx} -5Q${-rx * 0.7} ${-5 - ry * 1.25} 0 ${-5 - ry}T${rx} -5Q${rx * 0.6} ${-5 + ry * 1.2} 0 ${-5 + ry * 0.9}T${-rx} -5Z`, col, { sh: 0, hi: 0, ink: 0.24, inkCol: rgba('#7fb2e0', 0.42 - i * 0.07) });
    });
    glow(c, 0, -6, 10, '#3f6fd8', 0.28);
    for (let i = 0; i < 5; i++) line(c, `M${-10.4 + i * 1.5} ${-7.6 - i * 0.5}q${1.2} ${-3.8} ${2.8} ${-0.6}`, '#c9d2cf', 0.42);
    line(c, 'M-11 -7.2Q-7.4 -9.8 -2.6 -9.4', '#c9d2cf', 0.5);
    const r = rng(12);
    for (let i = 0; i < 34; i++) {
      const a = r() * TAU;
      const q = 0.55 + r() * 0.5;
      const x = Math.cos(a) * 12.6 * q;
      const y = -5 + Math.sin(a) * 7 * q;
      const col = ['#7fe6dc', '#9db0ff', '#c6a4f0'][i % 3];
      fill(c, circleD(x, y, 0.2 + r() * 0.28), rgba(col, 0.9));
      if (i % 5 === 0) glow(c, x, y, 2.2, col, 0.4);
    }
    for (const [x, y] of [[10.4, -8], [9, 1.6], [-9.6, 1.4], [6, -10.4]]) STAMP.kelp(c, x, y, 2.4, r);
  },

  // Cinderfall Caldera: rim within rim around a lake of fire
  13(c) {
    puff(c, 5, -15.2, 3, '#5a4c55', 0.6);
    puff(c, 1, -12.8, 2.4, '#74626a', 0.6);
    cel(c, 'M-13.4 0Q-11.4 -7 -8.6 -9.6L-6.8 -8.8L-4.6 -11L-1.6 -10L1.4 -11.6L4 -10L6.8 -10.8L8.8 -9Q11.6 -6.6 13.4 0Q0 6.6 -13.4 0Z', '#6b3c35', {
      sh: 1.4,
      inside: (q) => { for (let i = 0; i < 9; i++) line(q, `M${-12 + i * 3} 5Q${-9.4 + i * 2.3} 0 ${-8 + i * 2} -4`, 'rgba(24,8,16,.3)', 0.24); },
    });
    cel(c, circleD(0, -5, 9.6, 4.3), '#351c22', { sh: 0, hi: 0 });
    cel(c, circleD(0, -4.6, 8.4, 3.6), '#e2571f', { sh: 0, hi: 0, ink: 0.24, inside: (q) => { fill(q, circleD(0, -4.2, 6.8, 2.6), '#f8893a'); } });
    cel(c, `${circleD(0, -4.5, 6.6, 2.7)}`, '#4b2a2c', { sh: 0.4, hi: 0.12 });
    cel(c, circleD(0, -4.4, 5.6, 2), '#ffb04c', { sh: 0, hi: 0 });
    glow(c, 0, -5, 11, '#ff7326', 0.34);
    line(c, 'M10 -5.4Q11 -2 10 1.4M-10.4 -4Q-11.4 -1.6 -10.2 1.4', '#f0702c', 0.6);
  },

  // Tempest Roost: storm-ringed peaks with a great nest at the summit
  14(c) {
    peak(c, -7, -2, 5, 9.6, '#566e79', { cap: '#cbd8da' });
    peak(c, 7.6, -2, 4.8, 9, '#4f6672', { cap: '#c3d1d4' });
    peak(c, 0.4, -2.4, 6.8, 14.6, '#627d87', { cap: '#d9e4e4' });
    line(c, 'M-2.4 -16.6Q0.4 -14.6 3.2 -16.8M-1.9 -17.2L3 -16.1M-2.2 -16L2.6 -17.4', '#4a3426', 0.55);
    fill(c, circleD(-0.2, -17.3, 0.62, 0.8) + circleD(1.2, -17.4, 0.62, 0.8), '#f0e7cd');
    for (const [x, y, s, col] of [[-7.6, -13.8, 3.3, '#5a6879'], [8, -14.4, 3.5, '#526072'], [-10.4, -8.6, 2.3, '#66758a'], [11, -8.6, 2.2, '#5f6e82']]) puff(c, x, y, s, col, 0.95);
    for (const [x, y, k] of [[-8.2, -12, 1], [8.6, -12.4, -1], [11.2, -7.2, -0.7]]) {
      const d = poly([x, y], [x - 1.4 * k, y + 3.2], [x - 0.3 * k, y + 3], [x - 1.5 * k, y + 6.4], [x + 1.3 * k, y + 2.2], [x + 0.2 * k, y + 2.3], [x + 1.1 * k, y]);
      cel(c, d, '#ffe48a', { sh: 0, hi: 0, ink: 0.26 });
    }
  },

  // Obsidian Quarry: terraces cut into black glass, with a hoist
  15(c) {
    [[13, 7, '#56546a'], [10.8, 5.6, '#454359'], [8.6, 4.3, '#353348'], [6.6, 3.1, '#262436']].forEach(([rx, ry, col], i) => {
      const y = -4.6 + i * 0.7;
      const d = poly([-rx, y], [-rx * 0.62, y - ry * 0.86], [rx * 0.5, y - ry], [rx, y - ry * 0.2], [rx * 0.7, y + ry * 0.8], [-rx * 0.4, y + ry]);
      cel(c, d, col, { sh: 0.8, hi: 0.36, light: '#a9a6c8' });
    });
    for (const [x, y, w, h, l] of [[-9.6, -7, 1.3, 5.6, -0.8], [-6.6, -9.6, 1.4, 7, 0.4], [1.6, -10.4, 1.3, 5, 0.6]]) shard(c, x, y, w, h, l, '#6a6788', { shade: '#1f1d2e' });
    line(c, 'M7.4 -5.6V-15.4M7.4 -15.4L13 -12.4M7.4 -15.4L4 -13.4M7.4 -12.6L10.6 -13.6', INK, 0.85);
    line(c, 'M7.4 -5.6V-15.4M7.4 -15.4L13 -12.4M7.4 -15.4L4 -13.4M7.4 -12.6L10.6 -13.6', '#a9793f', 0.46);
    line(c, 'M12.6 -12.5V-9', '#cfc3a4', 0.22);
    cel(c, gemD(12.6, -8, 1, 1.2), '#6a6788', { sh: 0.4, hi: 0.1, ink: 0.24 });
    fill(c, box(-10.6, 0.6, 2.2, 0.5) + box(8.6, 0.4, 2.2, 0.5), '#a9793f');
  },

  // Maelstrom Atoll: a broken green ring around the whirlpool
  16(c) {
    cel(c, circleD(0, -2.4, 13.4, 8.8), '#4eb0b0', { sh: 0, hi: 0, ink: 0.3, inkCol: 'rgba(222,246,240,.55)' });
    const disc = [[10.8, 6.9, '#348a9b'], [9, 5.7, '#276f86'], [7.2, 4.5, '#1d566f'], [5.6, 3.5, '#143f57']];
    for (const [rx, ry, col] of disc) fill(c, circleD(0, -2.4, rx, ry), col);
    for (let arm = 0; arm < 4; arm++) {
      let d = '';
      for (let i = 0; i <= 26; i++) {
        const t = i / 26;
        const a = arm * (TAU / 4) + t * 4.4;
        const q = 10.6 * (1 - t * 0.66);
        d += `${i ? 'L' : 'M'}${(Math.cos(a) * q).toFixed(2)} ${(-2.4 + Math.sin(a) * q * 0.64).toFixed(2)}`;
      }
      line(c, d, 'rgba(226,247,246,.72)', 0.42);
    }
    const isle = (a0, a1, w, col) => {
      const out = [];
      const inn = [];
      for (let i = 0; i <= 12; i++) {
        const t = i / 12;
        const a = a0 + (a1 - a0) * t;
        const k = Math.sin(t * Math.PI) ** 0.6 * w;
        out.push([Math.cos(a) * (12.2 + k), -2.4 + Math.sin(a) * (8.1 + k * 0.8)]);
        inn.unshift([Math.cos(a) * (12.2 - k), -2.4 + Math.sin(a) * (8.1 - k * 0.8)]);
      }
      const d = poly(...out, ...inn);
      line(c, d, '#ecdcab', 1.1);
      cel(c, d, col, { sh: 0.6 });
    };
    isle(3.35, 4.9, 1.7, '#6fa565');
    isle(5.2, 6.35, 1.6, '#7bb06c');
    isle(0.35, 1.05, 1.1, '#6fa565');
    isle(2.1, 2.95, 1.2, '#7bb06c');
    for (const [x, y] of [[-9.4, -7.2], [-5.6, -9.4], [9, -7.6], [11.8, -4.4], [-10.6, 2]]) STAMP.palm(c, x, y, 2.2);
  },

  // Sunforge Bastion: golden-iron walls beneath a forge-sun
  17(c) {
    glow(c, 0, -14.6, 9.6, '#ffc050', 0.36);
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * TAU;
      cel(c, poly([Math.cos(a - 0.13) * 4 , -14.6 + Math.sin(a - 0.13) * 4], [Math.cos(a) * (i % 2 ? 5.6 : 6.8), -14.6 + Math.sin(a) * (i % 2 ? 5.6 : 6.8)], [Math.cos(a + 0.13) * 4, -14.6 + Math.sin(a + 0.13) * 4]), '#eab04a', { sh: 0, hi: 0, ink: 0.22 });
    }
    cel(c, circleD(0, -14.6, 4.1), '#f3c25c', { sh: 0.8, hi: 0.3 });
    cel(c, circleD(0, -14.6, 2.3), '#fff0b8', { sh: 0, hi: 0, ink: 0.24 });
    cel(c, box(-6, -12, 12, 10), '#c08a42', { sh: 1 });
    cel(c, poly([-12.6, 0.6], [-11.4, -7], [11.4, -7], [12.6, 0.6]), '#a9743a', {
      sh: 0.9,
      inside: (q) => { for (let i = 0; i < 4; i++) line(q, `M-13 ${-5.4 + i * 1.7}h26`, 'rgba(50,20,14,.28)', 0.2); },
    });
    tower(c, -10.4, 0.4, 2, 10.4, '#cf9a4c');
    tower(c, 10.4, 0.4, 2, 10.4, '#cf9a4c');
    tower(c, -5.6, -6.6, 1.4, 6.4, '#d9a758', '#8c3a2a');
    tower(c, 5.6, -6.6, 1.4, 6.4, '#d9a758', '#8c3a2a');
    fill(c, 'M-2.4 -6.6V-9.4Q0 -11.8 2.4 -9.4V-6.6Z', '#3a1717');
    glow(c, 0, -8, 3.4, '#ff8a3a', 0.6);
    flame(c, -10.4, -11, 1.3, 3.4, 0.4);
    flame(c, 10.4, -11, 1.3, 3.4, 0.4);
  },

  // Skybreak Spire: one needle through the cloud deck
  18(c) {
    peak(c, -6.8, -1.6, 4.8, 7.4, '#8ea5ae', { cap: '#eff5f4' });
    peak(c, 7, -1.6, 4.8, 7.8, '#849ca6', { cap: '#eff5f4' });
    cel(c, poly([-4.4, -2], [-2.6, -8.4], [-2.3, -14], [-0.9, -18.6], [0.1, -23], [1.1, -18.4], [2.4, -13.4], [2.8, -8], [4.6, -2]), '#b4c4c8', {
      sh: 0,
      hi: 0.3,
      inside: (q) => {
        fill(q, poly([0.1, -23], [0.4, -14], [0, -8], [0.8, -1], [6, -1], [6, -23]), '#74899a');
        for (let i = 0; i < 6; i++) line(q, `M${-4} ${-4.4 - i * 2.6}q4 1.6 8 -1`, 'rgba(34,40,70,.26)', 0.22);
      },
    });
    line(c, 'M-2.4 -12.6Q0.8 -11 2.6 -13.8M-1.6 -16.4Q0.6 -15.2 1.8 -17', '#f0d79a', 0.36);
    cel(c, starD(0.1, -23.4, 1.7, 0.3), '#ffe6a0', { sh: 0, hi: 0, ink: 0.24 });
    glow(c, 0.1, -23.2, 4, '#fff0c0', 0.42);
    puff(c, -6.6, -8.8, 3.6, '#e6eef0', 0.96);
    puff(c, 6.4, -10.2, 3.7, '#e6eef0', 0.96);
    puff(c, 0.4, -7.2, 3, '#f4f8f7', 0.96);
    puff(c, -10.6, -4.6, 2.2, '#dbe5e8', 0.9);
    puff(c, 11, -5.4, 2.2, '#dbe5e8', 0.9);
  },

  // Refraction Vault: a faceted dome that splits one beam into many
  19(c) {
    line(c, 'M-14 -14.6L-1.4 -11.4', 'rgba(255,255,255,.85)', 0.5);
    ['#e0793c', '#e3b84a', '#53b58c', '#4aa6d6', '#a67fd4'].forEach((col, i) => line(c, `M1.6 -11.2L${13.4 - i * 0.3} ${-17 + i * 2.4}`, rgba(col, 0.85), 0.62));
    shard(c, -9.4, -2, 1.7, 8, -1, '#a68bd0', { shade: '#5f4a8c' });
    shard(c, 9.4, -2, 1.7, 7.4, 1, '#a68bd0', { shade: '#5f4a8c' });
    cel(c, poly([-8, -1.6], [-8, -7], [-5.2, -12.4], [0, -17], [5.2, -12.4], [8, -7], [8, -1.6], [0, 1]), '#b9a3dc', {
      sh: 0,
      hi: 0.32,
      inside: (q) => {
        fill(q, poly([0, -17], [5.2, -12.4], [8, -7], [2.4, -7.4]), '#8f77bb');
        fill(q, poly([8, -7], [2.4, -7.4], [2.8, 1], [8, -1.6]), '#6f5a9c');
        fill(q, poly([-5.2, -12.4], [0, -17], [2.4, -7.4], [-2.6, -7.2]), '#dccdf0');
        fill(q, poly([-2.6, -7.2], [2.4, -7.4], [2.8, 1], [-3, 1]), '#a58cc9');
        line(q, 'M-5.2 -12.4L-2.6 -7.2L-8 -7M-2.6 -7.2L-3 1M0 -17L2.4 -7.4L2.8 1M2.4 -7.4L8 -7M-2.6 -7.2L2.4 -7.4M2.4 -7.4L5.2 -12.4', 'rgba(250,242,255,.75)', 0.24);
      },
    });
  },

  // Shattered Convergence: six elemental isles circling a broken crown
  20(c) {
    const R = [14.4, 9.6];
    glow(c, 0, -3, 15, '#8a90e0', 0.3);
    for (let i = 0; i < 3; i++) {
      c.save();
      c.setLineDash([2.2 - i * 0.4, 1.1]);
      line(c, circleD(0, -2.6, R[0] - 2.6 - i * 2, R[1] - 1.8 - i * 1.4), rgba('#c9cff2', 0.34 - i * 0.07), 0.3);
      c.restore();
    }
    line(c, circleD(0, -2.6, R[0], R[1]), 'rgba(214,220,250,.42)', 0.3);
    const isles = [['#d99a2b', 2.68], ['#3aa0d4', 3.6], ['#e8eaf2', 4.32], ['#d678c9', 5.1], ['#e0713a', 6], ['#3fae86', 0.62]];
    for (const [col, a] of isles) {
      const x = Math.cos(a) * R[0];
      const y = -2.6 + Math.sin(a) * R[1];
      line(c, `M${x * 0.86} ${-2.6 + (y + 2.6) * 0.86}L${x * 0.44} ${-2.6 + (y + 2.6) * 0.44}`, rgba(col, 0.55), 0.34);
      STAMP.float(c, x, y, 2.3, rng(i32(a)));
      glow(c, x, y - 2.8, 3.2, col, 0.4);
      cel(c, gemD(x, y - 2.8, 1.1, 1.75), col, { sh: 0.4, hi: 0.2, ink: 0.26 });
    }
    STAMP.float(c, 0, -4.4, 6.8, () => 0.2);
    cel(c, 'M-5.8 -6.2L-7.0 -12.8L-3.6 -9.8L-2.1 -14.2L-0.5 -10.8L-0.9 -8.6L-1.4 -5.8Q-3.8 -5.4 -5.8 -6.2Z', '#e8bd58', { sh: 0.9, hi: 0.32 });
    cel(c, 'M1 -6.0L0.7 -8.8L1.4 -12.0L2.7 -14.8L4.2 -10.4L7.6 -13.2L6.2 -6.4Q3.5 -5.4 1 -6.0Z', '#dcae4b', { sh: 0.9, hi: 0.32 });
    for (const [x, y, col] of [[-7.0, -13.2, '#3aa0d4'], [-2.1, -14.7, '#e0713a'], [2.8, -15.3, '#3fae86'], [7.7, -13.6, '#d678c9']]) cel(c, circleD(x, y, 0.8), col, { sh: 0.3, hi: 0.14, ink: 0.24 });
    fill(c, box(-5.3, -7.6, 4.0, 0.55) + box(1.2, -7.6, 4.8, 0.55), '#8a5f22');
  },
};

function i32(v) {
  return Math.round(v * 1000);
}

function ship(c, x, y, s, dir = 1) {
  c.save();
  c.translate(x, y);
  c.scale(s * dir, s);
  line(c, 'M-4 1.3q1 -0.6 2 0t2 0t2 0t2 0', 'rgba(232,240,240,.5)', 0.24);
  cel(c, 'M-2.8 -0.6H3.2L2 1.1H-1.9Z', '#7a4f33', { sh: 0.4, hi: 0.12, ink: 0.24 });
  line(c, 'M0 -0.6V-5.2', INK, 0.32);
  cel(c, 'M0.2 -5Q3 -3.6 2.7 -1.2H0.2Z', '#efe4c6', { sh: 0.4, hi: 0.1, ink: 0.24 });
  cel(c, 'M-0.2 -4.6Q-2.2 -3 -2.3 -1.2H-0.2Z', '#dccfae', { sh: 0.3, hi: 0.1, ink: 0.24 });
  c.restore();
}

function serpent(c, x, y, s) {
  c.save();
  c.translate(x, y);
  c.scale(s, s);
  const col = '#5a8a86';
  cel(c, 'M-6 1Q-5.6 -2.4 -3.8 -2.4T-1.8 1H-3Q-3.2 -1 -3.8 -1T-4.7 1Z', col, { sh: 0.4, hi: 0.12, ink: 0.26 });
  cel(c, 'M-0.9 1Q-0.6 -3 1.2 -3T3.2 1H2Q1.8 -1.6 1.2 -1.6T0.4 1Z', col, { sh: 0.4, hi: 0.12, ink: 0.26 });
  cel(c, 'M4 1Q4 -4.8 6 -5.2Q8.4 -5.4 8.8 -3.8L7 -3.4Q5.8 -3 5.6 1Z', col, { sh: 0.4, hi: 0.12, ink: 0.26 });
  fill(c, circleD(7, -4.4, 0.26), '#f4e6b0');
  line(c, 'M-7.4 1.2q0.8 -0.5 1.6 0t1.6 0t1.6 0t1.6 0t1.6 0t1.6 0t1.6 0t1.6 0', 'rgba(232,240,240,.42)', 0.24);
  c.restore();
}

function compassRose(c, x, y, R) {
  const cream = '#d8ceb0';
  c.save();
  c.translate(x, y);
  c.globalAlpha = 0.86;
  line(c, circleD(0, 0, R * 0.7), rgba(cream, 0.55), 0.2);
  line(c, circleD(0, 0, R * 0.62), rgba(cream, 0.35), 0.14);
  for (let i = 0; i < 32; i++) {
    const a = (i / 32) * TAU;
    line(c, `M${Math.cos(a) * R * 0.62} ${Math.sin(a) * R * 0.62}L${Math.cos(a) * R * 0.7} ${Math.sin(a) * R * 0.7}`, rgba(cream, 0.5), 0.14);
  }
  const star = (rot, len, wid, lit, shade) => {
    for (let i = 0; i < 4; i++) {
      c.save();
      c.rotate(rot + (i * TAU) / 4);
      fill(c, poly([0, -len], [-wid, -wid], [0, 0]), lit);
      fill(c, poly([0, -len], [wid, -wid], [0, 0]), shade);
      line(c, poly([0, -len], [-wid, -wid], [0, 0], [wid, -wid]), INK, 0.14);
      c.restore();
    }
  };
  star(TAU / 8, R * 0.56, R * 0.12, '#8e8a78', '#4a4d56');
  star(0, R * 0.84, R * 0.15, cream, '#6c6a62');
  cel(c, circleD(0, 0, R * 0.09), '#c79a45', { sh: 0, hi: 0, ink: 0.16 });
  c.fillStyle = cream;
  c.font = `600 ${R * 0.26}px "Iowan Old Style", Palatino, Georgia, serif`;
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillText('N', 0, -R * 1.02);
  c.restore();
}

// === HEIGHT FIELD ==========================================================

const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const smooth = (a, b, v) => {
  const t = clamp01((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};

function actMaps(act) {
  return MAPS.filter(m => m.act === act);
}

/** Samples land height (above 0 is land) plus blended biome colours on a coarse grid. */
function buildField(act, W, H, U) {
  const def = ACTS[act];
  const cell = Math.max(2.5, U * 0.62);
  const pad = 3;
  const nx = Math.ceil(W / cell) + pad * 2 + 1;
  const ny = Math.ceil(H / cell) + pad * 2 + 1;
  const height = new Float32Array(nx * ny);
  const CH = 16; // lo rgb, hi rgb, shore rgb, sea rgb, deep rgb, rough
  const biome = new Float32Array(nx * ny * CH);
  const regions = actMaps(act).map(m => {
    const r = REGIONS[m.index];
    return { x: r.x, y: r.y, ch: [...rgb(r.lo), ...rgb(r.hi), ...rgb(r.shore), ...rgb(r.sea), ...rgb(r.deep || def.deep), r.rough] };
  });

  for (let j = 0; j < ny; j++) {
    for (let i = 0; i < nx; i++) {
      const px = (i - pad) * cell;
      const py = (j - pad) * cell;
      const ux = px / U;
      const uy = py / U;
      const x = px / W + (fbm(ux * 0.07 + def.seed, uy * 0.07, 2) - 0.5) * 0.09;
      const y = py / H + (fbm(ux * 0.07, uy * 0.07 + def.seed, 2) - 0.5) * 0.09;
      let f = -0.5;
      for (const [bx, by, r, w] of def.land) f += w * Math.exp(-((x - bx) ** 2 + (y - by) ** 2) / (r * r));
      for (const [bx, by, r, w] of def.sea) f -= w * Math.exp(-((x - bx) ** 2 + (y - by) ** 2) / (r * r));
      f = Math.min(f, 0.75) + (fbm(ux * 0.17 + 40, uy * 0.17 + def.seed, 4) - 0.5) * 0.5;
      // Hold the shore off the frame, so the continent always reads as surrounded by sea
      const rim = Math.min(px / W, 1 - px / W, py / H, 1 - py / H);
      f -= (1 - smooth(-0.01, 0.055, rim)) * 1.1;
      const k = j * nx + i;
      height[k] = f;

      let sum = 0;
      const o = k * CH;
      for (const r of regions) {
        const w = Math.exp(-((x - r.x) ** 2 + (y - r.y) ** 2) / 0.0062) + 1e-9;
        sum += w;
        for (let q = 0; q < CH; q++) biome[o + q] += r.ch[q] * w;
      }
      for (let q = 0; q < CH; q++) biome[o + q] /= sum;
    }
  }
  const at = (px, py) => {
    const gx = Math.max(0, Math.min(nx - 1.001, px / cell + pad));
    const gy = Math.max(0, Math.min(ny - 1.001, py / cell + pad));
    const i = gx | 0;
    const j = gy | 0;
    const u = gx - i;
    const v = gy - j;
    const k = j * nx + i;
    return (height[k] * (1 - u) + height[k + 1] * u) * (1 - v) + (height[k + nx] * (1 - u) + height[k + nx + 1] * u) * v;
  };
  return { nx, ny, cell, pad, height, biome, CH, at };
}

/** Marching squares: closed, smoothed outlines of everything above `level`. */
function traceLevel(field, level) {
  const { nx, ny, cell, pad, height } = field;
  const val = (i, j) => (i <= 0 || j <= 0 || i >= nx - 1 || j >= ny - 1 ? -9 : height[j * nx + i]);
  const next = new Map();
  const lerp = (a, b) => (level - a) / (b - a || 1e-6);
  const edge = (i, j, side) => (side === 0 ? 2 * (j * nx + i) : side === 1 ? 2 * (j * nx + i + 1) + 1 : side === 2 ? 2 * ((j + 1) * nx + i) : 2 * (j * nx + i) + 1);
  const T = 0;
  const R = 1;
  const B = 2;
  const L = 3;
  const CASES = [[], [T, L], [R, T], [R, L], [B, R], [T, L, B, R], [B, T], [B, L], [L, B], [T, B], [R, T, L, B], [R, B], [L, R], [T, R], [L, T], []];
  for (let j = 0; j < ny - 1; j++) {
    for (let i = 0; i < nx - 1; i++) {
      const code = (val(i, j) > level ? 1 : 0) | (val(i + 1, j) > level ? 2 : 0) | (val(i + 1, j + 1) > level ? 4 : 0) | (val(i, j + 1) > level ? 8 : 0);
      const seg = CASES[code];
      for (let s = 0; s < seg.length; s += 2) next.set(edge(i, j, seg[s]), edge(i, j, seg[s + 1]));
    }
  }
  const point = (id) => {
    const k = id >> 1;
    const i = k % nx;
    const j = (k / nx) | 0;
    const a = val(i, j);
    if (id & 1) return [(i - pad) * cell, (j + clamp01(lerp(a, val(i, j + 1))) - pad) * cell];
    return [(i + clamp01(lerp(a, val(i + 1, j))) - pad) * cell, (j - pad) * cell];
  };
  const path = new Path2D();
  while (next.size) {
    const start = next.keys().next().value;
    const pts = [];
    let id = start;
    while (next.has(id)) {
      pts.push(point(id));
      const to = next.get(id);
      next.delete(id);
      id = to;
    }
    if (pts.length < 5) continue;
    const n = pts.length;
    path.moveTo((pts[n - 1][0] + pts[0][0]) / 2, (pts[n - 1][1] + pts[0][1]) / 2);
    for (let i = 0; i < n; i++) {
      const p = pts[i];
      const q = pts[(i + 1) % n];
      path.quadraticCurveTo(p[0], p[1], (p[0] + q[0]) / 2, (p[1] + q[1]) / 2);
    }
    path.closePath();
  }
  return path;
}

/** Shades ocean and ground into two small textures that are scaled up under the vector work. */
function paintTextures(act, field, W, H, U) {
  const def = ACTS[act];
  const q = Math.min(2, Math.sqrt(420000 / (W * H)));
  const tw = Math.ceil(W * q);
  const th = Math.ceil(H * q);
  const sea = makeCanvas(tw, th);
  const land = makeCanvas(tw, th);
  const sc = sea.getContext('2d');
  const lc = land.getContext('2d');
  const sImg = sc.createImageData(tw, th);
  const lImg = lc.createImageData(tw, th);
  const { nx, cell, pad, height, biome, CH } = field;
  const b = new Float32Array(CH);
  const step = 1 / (q * U);

  const relief = new Float32Array((tw + 1) * (th + 1));
  for (let y = 0; y <= th; y++) {
    for (let x = 0; x <= tw; x++) {
      const ux = x * step;
      const uy = y * step;
      const ridge = 1 - Math.abs(fbm(ux * 0.24 + 9, uy * 0.24 + def.seed, 3) * 2 - 1);
      relief[y * (tw + 1) + x] = ridge * 1.5 + fbm(ux * 0.6, uy * 0.6 + 71, 2) * 0.55;
    }
  }

  for (let y = 0; y < th; y++) {
    const gy = y / q / cell + pad;
    const j = gy | 0;
    const v = gy - j;
    for (let x = 0; x < tw; x++) {
      const gx = x / q / cell + pad;
      const i = gx | 0;
      const u = gx - i;
      const k = j * nx + i;
      const w00 = (1 - u) * (1 - v);
      const w10 = u * (1 - v);
      const w01 = (1 - u) * v;
      const w11 = u * v;
      const f = height[k] * w00 + height[k + 1] * w10 + height[k + nx] * w01 + height[k + nx + 1] * w11;
      for (let c = 0; c < CH; c++) b[c] = biome[k * CH + c] * w00 + biome[(k + 1) * CH + c] * w10 + biome[(k + nx) * CH + c] * w01 + biome[(k + nx + 1) * CH + c] * w11;
      const ux = x * step;
      const uy = y * step;
      const o = (y * tw + x) * 4;

      if (f < 0.16) {
        // Banded depth, like the tints on a printed sea chart
        const raw = clamp01(-f / 0.62);
        const band = Math.floor(raw * 6 + (noise(ux * 0.5, uy * 0.5) - 0.5) * 0.5) / 6;
        const depth = Math.sqrt(clamp01(band * 0.6 + raw * 0.4));
        const swell = (fbm(ux * 0.09 + 3, uy * 0.26 + 8, 3) - 0.5) * 20 + (noise(ux * 3.1, uy * 3.1) - 0.5) * 5;
        for (let c = 0; c < 3; c++) sImg.data[o + c] = b[9 + c] + (b[12 + c] - b[9 + c]) * depth + swell;
        sImg.data[o + 3] = 255;
      }
      if (f > -0.12) {
        const rk = y * (tw + 1) + x;
        const slope = (relief[rk + 1] + relief[rk + tw + 1] - 2 * relief[rk]) * (1 / step) * 0.42;
        const lit = Math.max(-1, Math.min(1, slope * (0.25 + b[15] * 0.75)));
        const stepLit = Math.round(lit * 3) / 3; // brush-like steps instead of a smooth ramp
        const tone = clamp01(0.5 + (fbm(ux * 0.13 + 5, uy * 0.13 + 2, 3) - 0.5) * 1.9 + stepLit * 0.36 + lit * 0.16);
        const grain = (noise(ux * 4.2, uy * 4.2) - 0.5) * 9;
        const beach = 1 - smooth(0.025, 0.075, f);
        for (let c = 0; c < 3; c++) {
          const g = b[c] + (b[3 + c] - b[c]) * tone;
          lImg.data[o + c] = g + (b[6 + c] - g) * beach + grain;
        }
        lImg.data[o + 3] = 255;
      }
    }
  }
  sc.putImageData(sImg, 0, 0);
  lc.putImageData(lImg, 0, 0);
  return { sea, land };
}

// === BASE PAINTING (save-independent, cached) ==============================

const baseCache = new Map();
const BASE_CACHE_MAX = 4;

/** A river: the given course with noise-driven bends. */
function meander(course, U, seed) {
  const pts = [];
  for (let i = 0; i < course.length - 1; i++) {
    const [ax, ay] = course[i];
    const [bx, by] = course[i + 1];
    const len = Math.hypot(bx - ax, by - ay) || 1;
    const n = Math.max(2, Math.round(len / (U * 1.6)));
    for (let k = 0; k < n; k++) {
      const x = ax + ((bx - ax) * k) / n;
      const y = ay + ((by - ay) * k) / n;
      const sway = (noise(x / U * 0.21 + seed, y / U * 0.21) - 0.5) * U * 7;
      pts.push([x - ((by - ay) / len) * sway, y + ((bx - ax) / len) * sway]);
    }
  }
  pts.push(course[course.length - 1]);
  const p = new Path2D();
  p.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length - 1; i++) p.quadraticCurveTo(pts[i][0], pts[i][1], (pts[i][0] + pts[i + 1][0]) / 2, (pts[i][1] + pts[i + 1][1]) / 2);
  p.lineTo(pts[pts.length - 1][0], pts[pts.length - 1][1]);
  return p;
}

function basePainting(act, W, H, dpr) {
  const key = `${act}|${W}|${H}|${dpr}`;
  const hit = baseCache.get(key);
  if (hit) {
    baseCache.delete(key);
    baseCache.set(key, hit);
    return hit;
  }
  const def = ACTS[act];
  const U = Math.sqrt(W * H) / 100;
  const field = buildField(act, W, H, U);
  const tex = paintTextures(act, field, W, H, U);
  const coast = traceLevel(field, 0);
  const canvas = makeCanvas(W * dpr, H * dpr);
  const c = canvas.getContext('2d');
  c.setTransform(dpr, 0, 0, dpr, 0, 0);
  c.imageSmoothingQuality = 'high';
  c.lineJoin = 'round';
  c.lineCap = 'round';
  const inUnits = (x, y, draw) => {
    c.save();
    c.translate(x, y);
    c.scale(U, U);
    draw(c);
    c.restore();
  };

  // Ocean: chart tints, rhumb lines, depth contours, wave ticks
  c.drawImage(tex.sea, 0, 0, W, H);
  const [cx, cy, cr] = def.compass;
  c.strokeStyle = 'rgba(216,206,176,.075)';
  c.lineWidth = Math.max(0.6, U * 0.14);
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * TAU;
    c.beginPath();
    c.moveTo(cx * W + Math.cos(a) * cr * U, cy * H + Math.sin(a) * cr * U);
    c.lineTo(cx * W + Math.cos(a) * W * 2, cy * H + Math.sin(a) * W * 2);
    c.stroke();
  }
  [[-0.08, 0.3], [-0.17, 0.2], [-0.27, 0.13], [-0.38, 0.09]].forEach(([level, a]) => {
    c.strokeStyle = `rgba(206,226,228,${a})`;
    c.lineWidth = Math.max(0.6, U * 0.17);
    c.stroke(traceLevel(field, level));
  });
  const r = rng(def.seed);
  for (let i = 0; i < 150; i++) {
    const x = r() * W;
    const y = r() * H;
    if (field.at(x, y) > -0.2) continue;
    inUnits(x, y, q => line(q, 'M-1.5 0q0.75 -0.7 1.5 0t1.5 0', `rgba(206,224,228,${0.12 + r() * 0.14})`, 0.2));
  }

  // Land: foam, a dark cliff slab under the shore, then the painted ground
  c.save();
  c.translate(0, U * 0.35);
  c.strokeStyle = 'rgba(226,240,238,.16)';
  c.lineWidth = U * 2.7;
  c.stroke(coast);
  c.strokeStyle = 'rgba(236,246,242,.5)';
  c.lineWidth = U * 1.25;
  c.stroke(coast);
  c.restore();
  c.save();
  c.translate(0, U * 0.72);
  c.fillStyle = '#33292f';
  c.fill(coast);
  c.strokeStyle = '#1b1420';
  c.lineWidth = U * 0.34;
  c.stroke(coast);
  c.restore();
  c.save();
  c.clip(coast);
  c.drawImage(tex.land, 0, 0, W, H);
  c.strokeStyle = 'rgba(255,244,212,.3)';
  c.lineWidth = U * 0.95;
  c.stroke(coast);
  c.restore();
  c.strokeStyle = '#1f1722';
  c.lineWidth = Math.max(0.9, U * 0.27);
  c.stroke(coast);

  c.save();
  c.clip(coast);
  for (const pts of def.rivers) {
    const p = meander(pts.map(([x, y]) => [x * W, y * H]), U, def.seed);
    c.strokeStyle = 'rgba(26,30,44,.75)';
    c.lineWidth = U * 1.25;
    c.stroke(p);
    c.strokeStyle = act === 1 ? '#6fa9b6' : '#6787ad';
    c.lineWidth = U * 0.78;
    c.stroke(p);
  }
  c.restore();

  // Scenery and landmarks, back to front
  const maps = actMaps(act);
  const pins = maps.map(m => ({ x: REGIONS[m.index].x * W, y: REGIONS[m.index].y * H }));
  const items = [];
  maps.forEach((m, n) => {
    const pin = pins[n];
    const k = Math.max(0.6, Math.min(1, (pin.y - 10) / U / (LANDMARK_TOP[m.index] || 18)));
    items.push({
      y: pin.y - U * 0.5,
      draw: () => inUnits(pin.x, pin.y, (q) => {
        q.scale(k, k);
        LANDMARK[m.index](q);
      }),
    });
    const placed = [];
    for (const [stamp, count, size, spread] of SCENERY[m.index]) {
      for (let i = 0, tries = 0; i < count && tries < count * 14; tries++) {
        const a = r() * TAU;
        const d = 4 + Math.sqrt(r()) * spread;
        const x = pin.x + Math.cos(a) * d * U;
        const y = pin.y + Math.sin(a) * d * U * 0.92;
        const s = size * (0.8 + r() * 0.4);
        if (field.at(x, y) < 0.09 || field.at(x - s * U, y) < 0.03 || field.at(x + s * U, y) < 0.03) continue;
        // Keep landmarks and pins clear of clutter
        if (pins.some(p => Math.abs(x - p.x) < U * 12.4 && y - p.y < U * 1.5 && y - p.y > -U * 13)) continue;
        if (pins.some(p => Math.hypot(x - p.x, y - p.y) < U * 6.5)) continue;
        if (placed.some(p => Math.hypot(x - p.x, (y - p.y) * 1.5) < (s + p.s) * U * 0.72)) continue;
        placed.push({ x, y, s });
        const seed = (r() * 1e9) | 0;
        items.push({ y, draw: () => inUnits(x, y, q => STAMP[stamp](q, 0, 0, s, rng(seed))) });
        i++;
      }
    }
  });
  items.sort((p, q) => p.y - q.y).forEach(it => it.draw());

  // Sea dressing
  inUnits(cx * W, cy * H, q => compassRose(q, 0, 0, cr));
  for (const [x, y, s, dir] of def.ships) inUnits(x * W, y * H, q => ship(q, 0, 0, s, dir));
  inUnits(def.serpent[0] * W, def.serpent[1] * H, q => serpent(q, 0, 0, def.serpent[2]));

  // Aged-paper vignette ties the palette to the botanical slate UI around it
  const vig = c.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.42, W / 2, H / 2, Math.hypot(W, H) * 0.56);
  vig.addColorStop(0, 'rgba(12,18,16,0)');
  vig.addColorStop(1, 'rgba(12,18,16,.52)');
  c.fillStyle = vig;
  c.fillRect(0, 0, W, H);

  baseCache.set(key, canvas);
  if (baseCache.size > BASE_CACHE_MAX) baseCache.delete(baseCache.keys().next().value);
  return canvas;
}

// === PROGRESS LAYER: fog and routes ========================================

/** Slate cloud over every region that is still locked. The next one to open is thinner. */
function paintFog(c, act, state, W, H, U) {
  const maps = actMaps(act);
  const locked = maps.map(m => !isUnlocked(state, m.id));
  if (!locked.some(Boolean)) return;
  const nextIdx = locked.indexOf(true);
  const cover = maps.map((m, i) => (!locked[i] ? 0 : i === nextIdx ? 0.78 : 1));
  const spots = maps.map(m => REGIONS[m.index]);
  const q = Math.min(0.5, 220 / Math.max(W, H));
  const w = Math.ceil(W * q);
  const h = Math.ceil(H * q);
  const cv = makeCanvas(w, h);
  const fc = cv.getContext('2d');
  const img = fc.createImageData(w, h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const ux = x / q / U;
      const uy = y / q / U;
      const nx = x / w + (fbm(ux * 0.1 + 31, uy * 0.1, 2) - 0.5) * 0.12;
      const ny = y / h + (fbm(ux * 0.1, uy * 0.1 + 57, 2) - 0.5) * 0.12;
      let sum = 1e-9;
      let lock = 0;
      for (let i = 0; i < spots.length; i++) {
        const g = Math.exp(-((nx - spots[i].x) ** 2 + (ny - spots[i].y) ** 2) / 0.011) + 1e-7;
        sum += g;
        lock += g * cover[i];
      }
      lock /= sum;
      const cloud = fbm(ux * 0.095 + 7, uy * 0.135 + 19, 3);
      const lift = fbm(ux * 0.095 + 7.3, uy * 0.135 + 19.4, 3) - cloud; // light from the upper left
      const a = smooth(0.3, 0.72, lock + (cloud - 0.5) * 0.55) * (0.52 + 0.24 * lock + (cloud - 0.5) * 0.3);
      const tone = clamp01(0.4 + (cloud - 0.5) * 0.7 - lift * 1.5);
      const o = (y * w + x) * 4;
      img.data[o] = 24 + tone * 62;
      img.data[o + 1] = 31 + tone * 68;
      img.data[o + 2] = 44 + tone * 78;
      img.data[o + 3] = clamp01(a) * 255;
    }
  }
  fc.putImageData(img, 0, 0);
  c.save();
  c.imageSmoothingEnabled = true;
  c.imageSmoothingQuality = 'high';
  c.drawImage(cv, 0, 0, W, H);
  c.restore();

  // A few inked cloud curls give the soft fog the same hand as the rest of the chart
  const r = rng(ACTS[act].seed + 5);
  maps.forEach((m, i) => {
    const at = [[-10, -7], [9.5, -3], [-3, -13.5]].map(([dx, dy]) => [dx + r() * 3, dy + r() * 3, 1.5 + r() * 0.8]);
    if (!locked[i]) return;
    for (const [dx, dy, s] of at) {
      c.save();
      c.translate(spots[i].x * W + dx * U, spots[i].y * H + dy * U);
      c.scale(U * s, U * s);
      line(c, 'M-3.4 0.6Q-3.8 -0.8 -2.4 -0.9Q-2 -2.2 -0.6 -1.7Q0.6 -2.8 1.5 -1.4Q3 -1.5 3 -0.1Q3.6 0.6 2.6 0.7M-1.4 0.6Q-0.9 -0.4 0 0.2M0.9 0.6h0.9', 'rgba(203,213,225,.26)', 0.22);
      c.restore();
    }
  });
}

function legPath(ax, ay, bx, by, bend) {
  const dx = bx - ax;
  const dy = by - ay;
  const p = new Path2D();
  p.moveTo(ax, ay);
  p.bezierCurveTo(ax + dx * 0.3 - dy * bend * 1.5, ay + dy * 0.3 + dx * bend * 1.5, ax + dx * 0.68 - dy * bend * 0.35, ay + dy * 0.68 + dx * bend * 0.35, bx, by);
  return p;
}

function paintRoutes(c, act, state, W, H, U) {
  const maps = actMaps(act);
  const def = ACTS[act];
  const legs = [];
  maps.forEach((m, i) => {
    const a = REGIONS[m.index];
    const next = maps[i + 1];
    if (!next || !a.leg) return;
    const b = REGIONS[next.index];
    legs.push({ path: legPath(a.x * W, a.y * H, b.x * W, b.y * H, a.leg[1]), kind: a.leg[0], open: isUnlocked(state, next.id) });
  });
  // The road through the Concord Gate comes ashore at the Catacombs
  if (def.entry) {
    const s = REGIONS[maps[0].index];
    legs.push({ path: legPath(s.x * W, s.y * H, def.entry[0] * W, def.entry[1] * H, 0.15), kind: 'road', open: isUnlocked(state, maps[0].id) });
  }

  c.save();
  c.lineCap = 'round';
  c.lineJoin = 'round';
  const draw = (path, color, width, dash = []) => {
    c.setLineDash(dash.map(d => d * U));
    c.strokeStyle = color;
    c.lineWidth = width * U;
    c.stroke(path);
  };
  for (const { path } of legs.filter(l => !l.open)) {
    draw(path, 'rgba(10,14,22,.45)', 0.85, [0.01, 2]);
    draw(path, 'rgba(214,222,234,.6)', 0.5, [0.01, 2]);
  }
  for (const { path, kind } of legs.filter(l => l.open)) {
    draw(path, 'rgba(255,205,120,.2)', 2.7);
    draw(path, 'rgba(32,20,26,.82)', 1.35);
    if (kind === 'sky') {
      draw(path, '#f4dca4', 0.95);
      draw(path, '#5a3f2c', 0.95, [0.16, 0.95]);
    } else if (kind === 'sea') {
      draw(path, '#e9f1e6', 0.72, [1.7, 1.35]);
    } else {
      draw(path, '#f7d99a', 0.8);
      draw(path, 'rgba(142,88,42,.7)', 0.22, [0.9, 1.1]);
    }
  }
  c.restore();
}

function paintFrame(c, W, H) {
  c.save();
  c.setLineDash([]);
  c.strokeStyle = 'rgba(232,198,112,.34)';
  c.lineWidth = 1;
  c.strokeRect(4.5, 4.5, W - 9, H - 9);
  c.strokeStyle = 'rgba(158,194,174,.18)';
  c.strokeRect(7.5, 7.5, W - 15, H - 15);
  c.restore();
}

function paintWorld(canvas, act, state, W, H) {
  const dpr = Math.min(3, Math.max(1, window.devicePixelRatio || 1));
  const base = basePainting(act, W, H, dpr);
  if (canvas.width !== base.width || canvas.height !== base.height) {
    canvas.width = base.width;
    canvas.height = base.height;
  }
  const c = canvas.getContext('2d');
  if (!c) return;
  const U = Math.sqrt(W * H) / 100;
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.drawImage(base, 0, 0);
  c.setTransform(dpr, 0, 0, dpr, 0, 0);
  paintFog(c, act, state, W, H, U);
  paintRoutes(c, act, state, W, H, U);
  paintFrame(c, W, H);
}

// === PROGRESS LOOKUPS ======================================================

function isUnlocked(state, mapId) {
  return (state.unlockedMaps || []).includes(mapId);
}

function mapStatus(state, map) {
  const unlocked = isUnlocked(state, map.id);
  const story = getQuestsForMap(map.id).filter(q => q.kind === 'story');
  const storyDone = story.filter(q => state.completedQuests?.[q.id]).length;
  const exp = getMapExploration(state, map.id);
  const boss = (map.enemySquads || []).find(sq => sq.isBoss);
  return {
    unlocked,
    here: state.currentMapId === map.id,
    complete: isMapStoryComplete(state, map.id),
    storyDone,
    storyTotal: story.length,
    exp,
    canClaim: unlocked && (exp.readyToClaim ?? (exp.complete && !exp.claimed)),
    bossName: boss?.name || 'Map Boss',
    bossDown: !!(boss && (state.firstClearedEnemies?.[boss.id] || state.defeatedEnemies?.[boss.id])),
  };
}

function lockReason(state, map) {
  const prev = MAPS.find(m => m.unlocksNext === map.id);
  if (!prev) return 'Not open yet';
  if (isUnlocked(state, prev.id)) {
    const left = getQuestsForMap(prev.id).filter(q => q.kind === 'story' && !state.completedQuests?.[q.id]);
    if (left.length && left.every(q => getQuestProgress(state, q).ready)) return `Claim Map ${prev.index} Story in Town`;
  }
  return `Complete Map ${prev.index} Story to unlock`;
}

function currentMap(state) {
  return MAP_BY_ID[state.currentMapId] || MAPS[0];
}

/** Fills in the act tab and selected pin when the caller has not chosen them. */
function resolveView(state, uiState) {
  const here = currentMap(state);
  const picked = MAP_BY_ID[uiState?.selectedMapId];
  const act = ACTS[uiState?.actTab] ? Number(uiState.actTab) : (picked || here).act;
  if (picked?.act === act) return { act, map: picked };
  return { act, map: defaultMapFor(state, act) };
}

function defaultMapFor(state, act) {
  const here = currentMap(state);
  if (here.act === act) return here;
  const maps = actMaps(act);
  const highest = getHighestUnlockedMapIndex(state);
  return [...maps].reverse().find(m => m.index <= highest) || maps[0];
}

// === MARKUP ================================================================

const svg = (body, size = 14) => `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;
const solid = (body, size = 14) => `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">${body}</svg>`;

const ICON = {
  lock: svg('<rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>'),
  check: svg('<path d="M20 6 9 17l-5-5"/>'),
  pin: svg('<path d="M12 21s7-6.2 7-11.5A7 7 0 0 0 5 9.5C5 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.3"/>'),
};
const SYSTEM_ICON = {
  resonance_forge: solid('<path d="M7 6h14c0 4-3 6-7 6v3h2v4H7v-4h2v-3C5 12 3 9.5 3 7h4z"/>', 24),
  endgame_pin: solid('<path d="M3 7l4.5 4L12 5l4.5 6L21 7l-2 12H5z"/>', 24),
  nexus: solid('<path d="M12 2l2.6 7.4L22 12l-7.4 2.6L12 22l-2.6-7.4L2 12l7.4-2.6z"/>', 24),
};
const SYSTEM_NAME = { resonance_forge: 'Resonance Forge', endgame_pin: 'Convergence Crown' };
const CREST = {
  water: solid('<path d="M12 3c4 5.2 6.5 8.3 6.5 11.5a6.5 6.5 0 0 1-13 0C5.5 11.3 8 8.2 12 3z"/>', 11),
  fire: solid('<path d="M13 2c.6 4.2 5.5 6.2 5.5 12a6.5 6.5 0 0 1-13 0c0-3 1.7-4.6 2.7-6.8.9 1 1.4 1.8 1.6 2.9C11.6 8.3 12.7 5.5 13 2z"/>', 11),
  wind: svg('<path d="M3 9h11a3 3 0 1 0-3-3"/><path d="M3 14h15a3 3 0 1 1-3 3"/>', 11),
  earth: solid('<path d="M2 20 9 6l4 7 2.5-4L22 20z"/>', 11),
  aether: solid('<path d="M12 2l2.6 7.4L22 12l-7.4 2.6L12 22l-2.6-7.4L2 12l7.4-2.6z"/>', 11),
  prism: solid('<path d="M12 2l8 7-8 13L4 9z"/>', 11),
};

function esc(text) {
  return String(text ?? '').replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
}

function elementOf(map) {
  return ELEMENTS[map.element] || ELEMENTS.aether;
}

function rewardOf(map) {
  const rw = map.unlockReward || {};
  const hero = CHAR_BY_ID[rw.charId || rw.heroId];
  if (hero) {
    const role = /\(([^)]+)\)/.exec(rw.label || '')?.[1];
    return { hero, title: `Unlocks ${hero.name}`, detail: role || '', label: rw.label || '' };
  }
  return { hero: null, title: SYSTEM_NAME[rw.system] || 'New system', detail: '', label: rw.label || '', icon: SYSTEM_ICON[rw.system] || SYSTEM_ICON.nexus };
}

function rewardFace(reward, size) {
  if (!reward.hero) return `<span class="wm-glyph">${reward.icon}</span>`;
  const url = renderCharacterAvatarDataUrl(reward.hero, 1, size);
  return url ? `<img class="wm-face" src="${url}" alt="" draggable="false">` : `<span class="wm-glyph">${esc(reward.hero.name[0])}</span>`;
}

/** Outer ring: Story quests. Inner ring: exploration. */
function ringSvg(st) {
  const ring = (r, cls, frac) => {
    const len = TAU * r;
    return `<circle class="wm-ring-track" cx="24" cy="24" r="${r}"/>${frac > 0 ? `<circle class="${cls}" cx="24" cy="24" r="${r}" stroke-dasharray="${(len * Math.min(1, frac)).toFixed(2)} ${len.toFixed(2)}" transform="rotate(-90 24 24)"/>` : ''}`;
  };
  const story = st.unlocked && st.storyTotal ? st.storyDone / st.storyTotal : 0;
  const found = st.unlocked && st.exp.total ? st.exp.found / st.exp.total : 0;
  return `<svg class="wm-ring" viewBox="0 0 48 48" aria-hidden="true">${ring(22.4, 'wm-ring-story', story)}${ring(19.4, 'wm-ring-exp', found)}</svg>`;
}

function pinClass(st, selected) {
  return ['wm-pin', st.unlocked ? '' : 'is-locked', st.complete ? 'is-complete' : '', st.here ? 'is-here' : '', selected ? 'is-selected' : ''].filter(Boolean).join(' ');
}

function pinLabel(map, st) {
  const bits = [`Map ${map.index}, ${map.name}, ${elementOf(map).name}`];
  if (st.here) bits.push('you are here');
  if (st.unlocked) bits.push(st.complete ? 'Story complete' : `Story ${st.storyDone} of ${st.storyTotal}`, `${st.exp.pct}% explored`);
  else bits.push('locked');
  if (st.canClaim) bits.push('exploration bonus ready');
  return bits.join('. ');
}

function pinInner(map, st) {
  return `
    ${st.here ? '<span class="wm-here">HERE</span>' : ''}
    <span class="wm-medal">
      <span class="wm-portrait">${rewardFace(rewardOf(map), 48)}</span>
      ${ringSvg(st)}
      <span class="wm-crest">${CREST[map.element] || CREST.aether}</span>
      <span class="wm-num">${map.index}</span>
      ${st.unlocked ? '' : `<span class="wm-lock">${ICON.lock}</span>`}
      ${st.canClaim ? '<span class="wm-ready"></span>' : ''}
    </span>
    <span class="wm-label">${esc(REGIONS[map.index].short)}</span>
  `;
}

function pinHtml(state, map, selected) {
  const st = mapStatus(state, map);
  const el = elementOf(map);
  const spot = REGIONS[map.index];
  return `<button type="button" data-wm-pin="${map.id}" class="${pinClass(st, selected)}" style="left:${(spot.x * 100).toFixed(2)}%;top:${(spot.y * 100).toFixed(2)}%;--el:${el.color};--el-dark:${el.dark}" aria-pressed="${selected}" aria-label="${esc(pinLabel(map, st))}">${pinInner(map, st)}</button>`;
}

function pinsHtml(state, act, selectedId) {
  return actMaps(act).map(m => pinHtml(state, m, m.id === selectedId)).join('');
}

function tabsHtml(state, act) {
  return [1, 2].map(n => {
    const maps = actMaps(n);
    const done = maps.filter(m => isMapStoryComplete(state, m.id)).length;
    const range = `${maps[0].index}–${maps[maps.length - 1].index}`;
    return `
      <button type="button" data-wm-act="${n}" class="wm-tab ${n === act ? 'is-active' : ''}" role="tab" aria-selected="${n === act}">
        <span class="wm-tab-act">Act ${ACT_ROMAN[n]}</span>
        <span class="wm-tab-name">${ACT_NAME[n]}<span class="wm-tab-range"> (Maps ${range})</span></span>
        <span class="wm-pill" title="Act ${ACT_ROMAN[n]}: ${done} of ${maps.length} maps cleared">${done}/${maps.length}<span class="wm-pill-word"> cleared</span></span>
      </button>`;
  }).join('');
}

function bonusHtml(bonus = {}) {
  const items = [];
  if (bonus.silver) items.push(`${bonus.silver.toLocaleString('en-US')} Silver`);
  if (bonus.gold) items.push(`${bonus.gold} Gold`);
  for (const [id, qty] of Object.entries(bonus.mats || {})) items.push(`${qty} ${MATERIALS[id]?.name || id}`);
  return items.map((item) => `<span class="wm-bonus-item">${esc(item)}</span>`).join('<span class="wm-bonus-sep"> · </span>');
}

function detailHtml(state, map) {
  const st = mapStatus(state, map);
  const el = elementOf(map);
  const reward = rewardOf(map);
  const mod = map.battleModifier;
  const modText = mod?.desc || mod?.description || mod?.tip || '';
  const flavor = mod?.name ? `<span class="wm-mod">${esc(mod.name)}</span>${modText ? `<span class="wm-mod-text">${esc(modText)}</span>` : ''}` : esc(map.subtitle || '');

  const story = !st.unlocked ? ['Locked', 'is-off'] : st.complete ? ['Complete', 'is-done'] : [`In Progress ${st.storyDone}/${st.storyTotal}`, ''];
  const boss = !st.unlocked ? ['Unknown', 'is-off'] : st.bossDown ? ['Defeated', 'is-done'] : ['Active', 'is-live'];

  let action = `<button type="button" class="btn-primary wm-action" data-wm-travel="${map.id}">Travel Here</button>`;
  if (st.here) action = `<span class="wm-action wm-current">${ICON.pin}<span>Current Location</span></span>`;
  else if (!st.unlocked) action = `<span class="wm-action wm-locked">${ICON.lock}<span>${esc(lockReason(state, map))}</span></span>`;

  const exp = st.exp;
  const pct = st.unlocked ? exp.pct : 0;
  return `
    <div class="wm-d-head">
      <span class="wm-d-num" style="--el:${el.color};--el-dark:${el.dark}">${map.index}</span>
      <div class="wm-d-id">
        <div class="wm-d-name">${esc(map.name)}</div>
        <div class="wm-d-flavor"><span class="wm-el" style="background:${el.bg};color:${el.color}">${el.name}</span><span class="wm-d-sub" title="${esc(modText || map.subtitle)}">${flavor}</span></div>
      </div>
    </div>
    <div class="wm-d-facts"><span>Rec. Tier ${map.recTier}</span><span>Lv. ${esc(map.recLevel)}</span><span>${esc(map.targetMins)}</span></div>
    <p class="wm-d-tip">${esc(modText || map.teachingTip)}</p>
    <div class="wm-d-mid">
      <div class="wm-d-reward ${st.unlocked ? '' : 'is-off'}" title="${esc(reward.label)}">
        <span class="wm-d-face">${rewardFace(reward, 48)}</span>
        <span class="wm-d-two">
          <span class="wm-k">${st.complete ? 'Unlocked' : 'Story reward'}</span>
          <strong>${esc(st.complete && reward.hero ? `${reward.hero.name} joined` : reward.title)}</strong>
          ${reward.detail ? `<span class="wm-k wm-role">${esc(reward.detail)}</span>` : ''}
        </span>
      </div>
      <div class="wm-d-status">
        <div><span class="wm-k">Story</span><span class="wm-v ${story[1]}">${story[0]}</span></div>
        <div><span class="wm-k">Boss<span class="wm-boss"> · ${esc(st.unlocked ? st.bossName : 'Not yet scouted')}</span></span><span class="wm-v ${boss[1]}">${boss[0]}</span></div>
      </div>
    </div>
    <div class="wm-d-foot">
      <div class="wm-d-exp ${st.canClaim ? 'has-claim' : ''}">
        <div class="wm-d-exp-main">
          <div class="wm-d-exp-row"><span class="wm-k">Explored</span><span class="wm-v ${st.unlocked && exp.complete ? 'is-done' : ''}">${pct}%</span></div>
          <div class="wm-bar" role="progressbar" aria-label="Exploration" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${pct}"><div class="${exp.complete ? 'is-full' : ''}" style="width:${pct}%"></div></div>
          <div class="wm-d-exp-more"><span>${exp.chestsFound}/${exp.chestsTotal} Chests</span><span>${exp.nodesFound}/${exp.nodesTotal} Materials</span><span>${exp.cachesFound}/${exp.cachesTotal} Silver</span></div>
          <div class="wm-d-bonus"><span class="wm-k">${exp.claimed ? '100% bonus claimed' : '100% bonus'}</span><span>${bonusHtml(map.explorationBonus)}</span></div>
        </div>
        ${st.canClaim ? `<button type="button" class="btn-gold wm-claim" data-wm-claim="${map.id}">Claim 100% Bonus</button>` : ''}
      </div>
      ${action}
    </div>
  `;
}

/** HTML for the World Map modal body. Call mountWorldMap() once it is in the page. */
export function renderWorldMapMarkup(state, uiState = {}) {
  injectWorldMapStyles();
  const { act, map } = resolveView(state, uiState);
  return `
    <div class="wm-root" data-wm-root data-act="${act}">
      <div class="wm-tabs" role="tablist" aria-label="World regions">${tabsHtml(state, act)}</div>
      <div class="wm-stage">
        <canvas class="wm-canvas" aria-hidden="true"></canvas>
        <div class="wm-pins" role="group" aria-label="Maps">${pinsHtml(state, act, map.id)}</div>
        <div class="wm-legend" aria-hidden="true"><span class="wm-key-story">Story</span><span class="wm-key-exp">Explored</span></div>
      </div>
      <section class="wm-detail" aria-label="Selected map" aria-live="polite">${detailHtml(state, map)}</section>
    </div>
  `;
}

// === MOUNT =================================================================

const mounted = new WeakMap();

/**
 * Paints the active act and wires every control. Selecting a pin or switching act updates the
 * page in place, so nothing moves and the caller does not have to re-render. A callback may
 * still re-render the modal: the old root is then detached and this mount goes quiet.
 * `uiState` is written back to (actTab, selectedMapId). Returns a cleanup function.
 */
export function mountWorldMap(containerEl, state, uiState = {}, callbacks = {}) {
  injectWorldMapStyles();
  const root = containerEl?.matches?.('[data-wm-root]') ? containerEl : containerEl?.querySelector?.('[data-wm-root]');
  if (!root) return () => {};
  mounted.get(root)?.();

  const ui = uiState || {};
  const stage = root.querySelector('.wm-stage');
  const canvas = root.querySelector('.wm-canvas');
  const pinLayer = root.querySelector('.wm-pins');
  const tabs = root.querySelector('.wm-tabs');
  const detail = root.querySelector('.wm-detail');
  let { act, map: selected } = resolveView(state, ui);
  let size = '';
  let frame = 0;

  const paint = () => {
    const w = stage.clientWidth;
    const h = stage.clientHeight;
    if (w < 40 || h < 40) return;
    size = `${w}x${h}`;
    paintWorld(canvas, act, state, w, h);
  };

  const showDetail = () => {
    detail.innerHTML = detailHtml(state, selected);
    detail.scrollTop = 0;
  };

  const refreshPins = () => {
    for (const m of actMaps(act)) {
      const pin = pinLayer.querySelector(`[data-wm-pin="${m.id}"]`);
      if (!pin) continue;
      const st = mapStatus(state, m);
      pin.className = pinClass(st, m.id === selected.id);
      pin.setAttribute('aria-pressed', String(m.id === selected.id));
      pin.setAttribute('aria-label', pinLabel(m, st));
      pin.innerHTML = pinInner(m, st);
    }
  };

  /** After travelling or claiming, when the caller kept this window open. */
  const refreshAll = () => {
    if (!root.isConnected) return;
    tabs.innerHTML = tabsHtml(state, act);
    refreshPins();
    showDetail();
    paint();
  };

  const select = (mapId) => {
    const map = MAP_BY_ID[mapId];
    if (!map || map.id === selected.id) return;
    const setPin = (id, on) => {
      const pin = pinLayer.querySelector(`[data-wm-pin="${id}"]`);
      pin?.classList.toggle('is-selected', on);
      pin?.setAttribute('aria-pressed', String(on));
    };
    setPin(selected.id, false);
    setPin(map.id, true);
    selected = map;
    ui.selectedMapId = map.id;
    showDetail();
    callbacks.onSelectMap?.(map.id);
  };

  const switchAct = (nextAct) => {
    if (nextAct === act || !ACTS[nextAct]) return;
    act = nextAct;
    selected = defaultMapFor(state, act);
    ui.actTab = act;
    ui.selectedMapId = selected.id;
    callbacks.onSwitchAct?.(act);
    if (!root.isConnected) return;
    root.dataset.act = String(act);
    tabs.querySelectorAll('[data-wm-act]').forEach(tab => {
      const on = Number(tab.dataset.wmAct) === act;
      tab.classList.toggle('is-active', on);
      tab.setAttribute('aria-selected', String(on));
    });
    pinLayer.innerHTML = pinsHtml(state, act, selected.id);
    showDetail();
    paint();
  };

  const onClick = (ev) => {
    const btn = ev.target.closest?.('button');
    if (!btn || !root.contains(btn)) return;
    const { wmPin, wmAct, wmTravel, wmClaim } = btn.dataset;
    if (wmPin) select(wmPin);
    else if (wmAct) switchAct(Number(wmAct));
    else if (wmTravel) {
      callbacks.onTravel?.(wmTravel);
      refreshAll();
    } else if (wmClaim) {
      callbacks.onClaimExploration?.(wmClaim);
      refreshAll();
    }
  };
  root.addEventListener('click', onClick);

  let watcher = null;
  const cleanup = () => {
    root.removeEventListener('click', onClick);
    watcher?.disconnect();
    cancelAnimationFrame(frame);
    mounted.delete(root);
  };
  if (typeof ResizeObserver !== 'undefined') {
    watcher = new ResizeObserver(() => {
      if (!root.isConnected) return cleanup();
      if (size === `${stage.clientWidth}x${stage.clientHeight}`) return undefined;
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(paint);
      return undefined;
    });
    watcher.observe(stage);
  }
  mounted.set(root, cleanup);
  paint();
  return cleanup;
}

// === STYLES ================================================================

const CSS = `
/* The map fills its modal body edge to edge */
.modal-body:has(> .wm-root), .modal-body.wm-body { padding: 0; overflow: hidden auto; scrollbar-gutter: auto; }

.wm-root {
  --wm-panel: var(--panel, #141b19);
  --wm-card: var(--card, #1b2522);
  --wm-raised: var(--raised, #23302c);
  --wm-shell: var(--shell, #0e1412);
  --wm-line: var(--line, rgba(158, 194, 174, 0.15));
  --wm-line-strong: var(--line-strong, rgba(158, 194, 174, 0.28));
  --wm-text: var(--text, #f4f1e6);
  --wm-soft: var(--text-soft, #c5cfc7);
  --wm-muted: var(--muted, #8b9d94);
  --wm-story: var(--gold, #e8c670);
  --wm-exp: #5cc4e8;
  --wm-good: var(--good, #52d198);
  --wm-medal: 46px;
  display: grid;
  grid-template: "tabs" 48px "stage" minmax(250px, 1fr) "detail" 190px / minmax(0, 1fr);
  width: 100%;
  height: 100%;
  min-height: 488px;
  overflow: hidden;
  background: var(--wm-panel);
  color: var(--wm-text);
  font-variant-numeric: tabular-nums;
}
.wm-root *, .wm-root *::before, .wm-root *::after { box-sizing: border-box; }

/* Act tabs */
.wm-tabs {
  grid-area: tabs;
  display: grid;
  grid-template-columns: 1fr 1fr;
  background: linear-gradient(180deg, #121917, var(--wm-panel));
  border-bottom: 1px solid var(--wm-line);
}
.wm-tab {
  display: grid;
  grid-template: "act pill" 18px "name name" 16px / minmax(0, 1fr) auto;
  align-content: center;
  min-width: 0;
  padding: 0 12px;
  background: transparent;
  border: 0;
  border-bottom: 2px solid transparent;
  color: var(--wm-muted);
  text-align: left;
  white-space: nowrap;
  transition: color 0.12s ease, background-color 0.12s ease, border-color 0.12s ease;
}
.wm-tab.is-active {
  background: linear-gradient(180deg, rgba(232, 198, 112, 0.07), rgba(232, 198, 112, 0.02));
  border-bottom-color: var(--wm-story);
  color: var(--wm-text);
}
.wm-tab-act { grid-area: act; font-size: 13.5px; font-weight: 650; letter-spacing: 0.01em; line-height: 18px; }
.wm-tab-name { grid-area: name; overflow: hidden; color: var(--wm-muted); font-size: 11.5px; line-height: 16px; text-overflow: ellipsis; }
.wm-tab.is-active .wm-tab-name { color: var(--wm-soft); }
.wm-tab-range { display: none; }
.wm-pill {
  grid-area: pill;
  align-self: center;
  height: 18px;
  padding: 0 7px;
  background: rgba(158, 194, 174, 0.1);
  border: 1px solid var(--wm-line);
  border-radius: 9px;
  color: var(--wm-soft);
  font-size: 11px;
  font-weight: 600;
  line-height: 16px;
}
.wm-tab.is-active .wm-pill {
  background: rgba(232, 198, 112, 0.14);
  border-color: rgba(232, 198, 112, 0.34);
  color: var(--wm-story);
}

/* Painted stage */
.wm-stage { grid-area: stage; position: relative; min-width: 0; overflow: hidden; background: #122024; }
.wm-canvas { position: absolute; inset: 0; display: block; width: 100%; height: 100%; }
.wm-pins { position: absolute; inset: 0; }
.wm-legend {
  position: absolute;
  top: 11px;
  left: 11px;
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding: 4px 9px;
  background: rgba(14, 20, 18, 0.86);
  border: 1px solid rgba(158, 194, 174, 0.22);
  border-radius: 6px;
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.32);
  color: var(--wm-soft);
  font-size: 10.5px;
  line-height: 14px;
  pointer-events: none;
}
.wm-legend span::before { content: ""; display: inline-block; width: 7px; height: 7px; margin-right: 5px; border: 2px solid var(--wm-story); border-radius: 50%; vertical-align: -0.5px; }
.wm-legend .wm-key-exp::before { border-color: var(--wm-exp); }

/* Pins: the button box is the tap target, centred on the medallion */
.wm-pin {
  position: absolute;
  z-index: 1;
  width: calc(var(--wm-medal) + 6px);
  height: calc(var(--wm-medal) + 6px);
  margin: calc((var(--wm-medal) + 6px) / -2) 0 0 calc((var(--wm-medal) + 6px) / -2);
  padding: 3px;
  background: none;
  border: 0;
  border-radius: 50%;
  color: inherit;
  cursor: pointer;
  touch-action: manipulation;
}
.wm-pin.is-here { z-index: 2; }
.wm-pin.is-selected { z-index: 3; }
.wm-pin:focus-visible { outline: 2px solid var(--wm-story); outline-offset: 2px; }
.wm-medal {
  position: relative;
  display: block;
  width: var(--wm-medal);
  height: var(--wm-medal);
  background: #0e1412;
  border-radius: 50%;
  box-shadow: 0 0 0 1.5px #090e0c, 0 0 0 2.5px rgba(158, 194, 174, 0.16), 0 3px 8px rgba(0, 0, 0, 0.55);
  transition: box-shadow 0.12s ease;
}
.wm-ring { position: absolute; inset: 0; width: 100%; height: 100%; fill: none; stroke-width: 2.4; }
.wm-ring-track { stroke: rgba(197, 207, 199, 0.18); }
.wm-ring-story { stroke: var(--wm-story); }
.wm-ring-exp { stroke: var(--wm-exp); }
.wm-portrait { position: absolute; inset: 14%; overflow: hidden; background: var(--wm-card); border-radius: 50%; }
.wm-face { display: block; width: 100%; height: 100%; object-fit: cover; object-position: center; -webkit-user-drag: none; }
.wm-glyph { display: flex; align-items: center; justify-content: center; width: 100%; height: 100%; background: #1e2a26; color: var(--wm-story); font-weight: 700; }
.wm-glyph svg { width: 66%; height: 66%; }
.wm-num {
  position: absolute;
  bottom: -3px;
  left: 50%;
  min-width: 21px;
  height: 16px;
  padding: 0 5px;
  background: #0e1412;
  border: 1.5px solid var(--el);
  border-radius: 8px;
  color: var(--wm-text);
  font-size: 10.5px;
  font-weight: 700;
  line-height: 13px;
  text-align: center;
  transform: translateX(-50%);
}
.wm-crest { position: absolute; top: -2px; right: -3px; display: flex; align-items: center; justify-content: center; width: 17px; height: 17px; background: var(--el-dark); border: 1.5px solid #0e1412; border-radius: 50%; color: #f4f1e6; }
.wm-label {
  position: absolute;
  top: calc(100% + 2px);
  left: 50%;
  padding: 0 6px;
  background: rgba(14, 20, 18, 0.88);
  border: 1px solid rgba(158, 194, 174, 0.22);
  border-radius: 5px;
  color: var(--wm-text);
  font-size: 10.5px;
  font-weight: 600;
  line-height: 15px;
  white-space: nowrap;
  transform: translateX(-50%);
}
.wm-here {
  position: absolute;
  bottom: calc(100% + 4px);
  left: 50%;
  z-index: 2;
  padding: 0 6px;
  background: var(--wm-story);
  border-radius: 4px;
  color: #191408;
  font-size: 10px;
  font-weight: 750;
  letter-spacing: 0.05em;
  line-height: 14px;
  transform: translateX(-50%);
  box-shadow: 0 0 0 1.5px rgba(14, 20, 18, 0.9), 0 2px 6px rgba(0, 0, 0, 0.48);
}
.wm-here::after { content: ""; position: absolute; top: 100%; left: 50%; margin-left: -4px; border: 4px solid transparent; border-top-color: var(--wm-story); border-bottom: 0; }
.wm-pin.is-here .wm-medal::before { content: ""; position: absolute; inset: -3px; border: 2px solid var(--wm-story); border-radius: 50%; animation: wmPulse 2s ease-out infinite; pointer-events: none; }
@keyframes wmPulse { from { opacity: 0.9; transform: scale(1); } 75%, to { opacity: 0; transform: scale(1.42); } }
.wm-ready { position: absolute; top: -1px; left: -1px; width: 12px; height: 12px; background: var(--wm-story); border: 2px solid #0e1412; border-radius: 50%; }
.wm-pin.is-selected .wm-medal {
  box-shadow: 0 0 0 1.5px #0e1412, 0 0 0 3.5px var(--wm-text), 0 0 14px rgba(232, 198, 112, 0.35), 0 4px 10px rgba(0, 0, 0, 0.6);
}
.wm-pin.is-selected .wm-label {
  background: var(--wm-text);
  border-color: var(--wm-story);
  color: #111815;
}
.wm-pin.is-locked .wm-face, .wm-pin.is-locked .wm-glyph { filter: grayscale(0.75) brightness(0.72); }
.wm-pin.is-locked .wm-num { border-color: #64766e; color: #b8c4bc; }
.wm-pin.is-locked .wm-crest { filter: saturate(0.45) brightness(0.8); }
.wm-pin.is-locked:not(.is-selected) .wm-label { color: #a7b6ad; border-color: rgba(158, 194, 174, 0.14); }
.wm-lock { position: absolute; top: -2px; left: -3px; display: flex; align-items: center; justify-content: center; width: 17px; height: 17px; background: #cfd8d1; border: 1.5px solid #0e1412; border-radius: 50%; color: #141b19; }
.wm-lock svg { width: 9px; height: 9px; stroke-width: 3; }

/* Detail strip. Every row has a fixed height, so picking a pin never moves anything. */
.wm-detail {
  grid-area: detail;
  display: grid;
  grid-template: 38px 17px 42px 40px / minmax(0, 1fr);
  gap: 8px;
  min-width: 0;
  padding: 11px 12px;
  overflow: hidden;
  background: linear-gradient(180deg, #16201d, var(--wm-panel));
  border-top: 1px solid var(--wm-line);
}
.wm-k { color: var(--wm-muted); font-size: 11.5px; }
.wm-v { flex: none; color: var(--wm-text); font-size: 12px; font-weight: 600; }
.wm-v.is-done { color: var(--wm-good); }
.wm-v.is-live { color: #f2a46d; }
.wm-v.is-off { color: var(--wm-muted); }
.wm-d-head { display: flex; align-items: center; gap: 10px; min-width: 0; }
.wm-d-num {
  flex: none;
  width: 34px;
  height: 34px;
  background: var(--el-dark);
  border: 1.5px solid var(--el);
  border-radius: 9px;
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.14);
  color: var(--wm-text);
  font-size: 15px;
  font-weight: 700;
  line-height: 31px;
  text-align: center;
}
.wm-d-id { flex: 1 1 0; min-width: 0; }
.wm-d-name { height: 20px; overflow: hidden; color: var(--wm-text); font-size: 15.5px; font-weight: 650; letter-spacing: -0.01em; line-height: 20px; text-overflow: ellipsis; white-space: nowrap; }
.wm-el { flex: none; height: 16px; padding: 0 6px; border-radius: 4px; font-size: 11px; font-weight: 600; line-height: 16px; }
.wm-d-facts { display: flex; height: 17px; overflow: hidden; color: var(--wm-soft); font-size: 12px; line-height: 17px; white-space: nowrap; }
.wm-d-facts span + span::before { content: "·"; margin: 0 5px; color: var(--wm-muted); }
.wm-d-flavor { display: flex; align-items: center; gap: 7px; height: 18px; }
.wm-d-sub { min-width: 0; overflow: hidden; color: var(--wm-muted); font-size: 12px; line-height: 17px; text-overflow: ellipsis; white-space: nowrap; }
.wm-mod { color: var(--wm-story); font-weight: 600; }
.wm-mod-text { margin-left: 6px; color: var(--wm-soft); }
.wm-d-tip, .wm-d-exp-more, .wm-d-bonus, .wm-boss, .wm-role { display: none; }
.wm-bonus-item { white-space: nowrap; }
.wm-bonus-sep { color: var(--wm-muted); }
.wm-d-mid { display: grid; grid-template-columns: minmax(0, 1.18fr) minmax(0, 0.82fr); gap: 10px; min-width: 0; }
.wm-d-reward { display: flex; align-items: center; gap: 9px; min-width: 0; }
.wm-d-face {
  flex: none;
  width: 40px;
  height: 40px;
  overflow: hidden;
  background: var(--wm-shell);
  border: 1px solid rgba(232, 198, 112, 0.28);
  border-radius: 8px;
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.06);
}
.wm-d-reward.is-off .wm-d-face { border-color: var(--wm-line); }
.wm-d-reward.is-off .wm-d-face > * { filter: grayscale(0.55) brightness(0.78); }
.wm-d-two { display: flex; flex-direction: column; min-width: 0; }
.wm-d-two > * { overflow: hidden; line-height: 17px; text-overflow: ellipsis; white-space: nowrap; }
.wm-d-two strong { color: var(--wm-text); font-size: 13px; font-weight: 600; }
.wm-d-status { display: flex; flex-direction: column; justify-content: center; gap: 4px; min-width: 0; padding-left: 12px; border-left: 1px solid var(--wm-line); }
.wm-d-status > div { display: flex; align-items: baseline; justify-content: space-between; gap: 8px; line-height: 17px; white-space: nowrap; }
.wm-d-foot { display: grid; grid-template-columns: minmax(0, 1fr) 144px; align-items: center; gap: 12px; min-width: 0; }
.wm-d-exp { display: flex; align-items: center; gap: 10px; min-width: 0; }
.wm-d-exp-main { flex: 1 1 0; min-width: 0; }
.wm-d-exp-row { display: flex; align-items: baseline; justify-content: space-between; gap: 6px; height: 18px; }
.wm-bar { height: 6px; overflow: hidden; background: rgba(158, 194, 174, 0.14); border-radius: 3px; }
.wm-bar > div { height: 100%; background: var(--wm-exp); border-radius: 3px; }
.wm-bar > .is-full { background: var(--wm-good); }
.wm-action { display: flex; align-items: center; justify-content: center; gap: 7px; width: 100%; height: 40px; padding: 0 10px; border-radius: 8px; font-size: 13.5px; font-weight: 600; }
.wm-action svg { flex: none; }
.wm-current {
  background: rgba(158, 194, 174, 0.08);
  border: 1px dashed rgba(232, 198, 112, 0.36);
  color: #dcd2ab;
  font-size: 12px;
  font-weight: 600;
  white-space: nowrap;
  cursor: default;
  user-select: none;
  box-shadow: none;
}
.wm-current svg { width: 13px; height: 13px; opacity: 0.85; }
.wm-locked { background: var(--wm-card); border: 1px solid var(--wm-line); color: var(--wm-muted); font-size: 11.5px; line-height: 14px; text-align: center; cursor: default; }
.wm-claim { flex: none; height: 34px; padding: 0 9px; font-size: 12px; }

@media (hover: hover) {
  .wm-tab:hover { color: var(--wm-text); }
  .wm-pin:not(.is-selected):hover .wm-medal {
    box-shadow: 0 0 0 1.5px #0e1412, 0 0 0 3.5px rgba(244, 241, 230, 0.58), 0 3px 9px rgba(0, 0, 0, 0.6);
  }
}
/* Portrait phones: the Claim button needs the room, and a full bar with "100%" says enough */
@media (max-width: 560px) {
  .wm-d-exp.has-claim .wm-d-exp-row .wm-k { display: none; }
}

/* Shorter phones: smaller medallions keep neighbours apart */
@media (max-height: 700px) and (max-width: 560px) {
  .wm-root { --wm-medal: 40px; }
  .wm-label { font-size: 10px; line-height: 13px; }
}
@media (max-width: 359px) {
  .wm-root { --wm-medal: 30px; min-height: 470px; }
  .wm-label { padding: 0 3px; font-size: 9px; line-height: 11px; }
  .wm-crest, .wm-lock { width: 14px; height: 14px; }
  .wm-num { height: 14px; font-size: 9.5px; line-height: 11px; }
  .wm-legend { display: none; }
  .wm-d-face { width: 34px; height: 34px; }
  .wm-d-reward { gap: 7px; }
  .wm-d-mid { grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 6px; }
  .wm-d-status { padding-left: 8px; }
  .wm-d-two strong, .wm-d-status .wm-v { font-size: 11px; }
  .wm-d-foot { grid-template-columns: minmax(0, 1fr) 108px; gap: 8px; }
  .wm-d-exp { gap: 6px; }
  .wm-claim { width: 82px; padding: 0 4px; font-size: 10.5px; line-height: 12px; white-space: normal; }
  .wm-action { gap: 4px; padding: 0 5px; font-size: 12.5px; }
  .wm-current, .wm-locked { font-size: 10.5px; }
  .wm-pill-word { display: none; }
}

/* Side panel, shared by desktop and landscape phones */
@media (min-width: 721px), (max-height: 460px) and (min-width: 561px) {
  .wm-detail { border-top: 0; border-left: 1px solid var(--wm-line); }
  .wm-d-mid { grid-template-columns: minmax(0, 1fr); }
  .wm-d-status { padding-left: 0; border-left: 0; }
}

/* Landscape phone: tabs move into the side column so the map gets the full height */
@media (max-height: 460px) and (min-width: 561px) {
  .wm-root { --wm-medal: 40px; grid-template: "stage tabs" 44px "stage detail" minmax(0, 1fr) / minmax(0, 1fr) 268px; min-height: 270px; }
  .wm-tabs { grid-template-columns: 0.8fr 1.2fr; border-left: 1px solid var(--wm-line); }
  .wm-tab { padding: 0 9px; }
  .wm-tab-name { font-size: 11px; }
  .wm-pill-word { display: none; }
  .wm-detail { grid-template-rows: 38px 17px 82px minmax(84px, 1fr); gap: 6px; padding: 9px 12px; overflow-y: auto; }
  .wm-d-mid { align-content: start; gap: 4px; }
  .wm-d-facts { font-size: 11.5px; }
  .wm-d-status { gap: 1px; }
  .wm-d-foot { grid-template-columns: minmax(0, 1fr); align-content: end; gap: 7px; }
  .wm-d-exp { min-height: 34px; }
}

@media (max-height: 460px) and (min-width: 561px) and (max-width: 740px) {
  .wm-root { --wm-medal: 36px; grid-template-columns: minmax(0, 1fr) 256px; }
  .wm-d-facts { font-size: 11px; }
  .wm-d-facts span + span::before { margin: 0 3px; }
  .wm-label { font-size: 10px; line-height: 13px; }
}

/* Desktop: a roomier panel with the fuller briefing */
@media (min-width: 721px) and (min-height: 461px) {
  .wm-root { --wm-medal: 58px; grid-template: "tabs tabs" 46px "stage detail" minmax(300px, 1fr) / minmax(0, 1fr) 292px; min-height: 420px; }
  .wm-tabs { grid-template-columns: auto auto; justify-content: start; padding: 0 6px; }
  .wm-tab { display: flex; align-items: center; gap: 8px; padding: 0 14px; font-size: 13.5px; }
  .wm-tab-name { color: inherit; font-size: 13.5px; }
  .wm-tab-name::before { content: "·"; margin-right: 8px; color: var(--wm-muted); }
  .wm-tab-range { display: inline; color: var(--wm-muted); }
  .wm-num { bottom: -4px; min-width: 25px; height: 19px; border-radius: 10px; font-size: 12px; line-height: 16px; }
  .wm-crest, .wm-lock { width: 21px; height: 21px; }
  .wm-lock svg { width: 11px; height: 11px; }
  .wm-crest svg { width: 13px; height: 13px; }
  .wm-label { top: calc(100% + 3px); font-size: 12px; line-height: 18px; }
  .wm-here { font-size: 11px; line-height: 16px; }
  .wm-legend { font-size: 11.5px; }
  .wm-detail { display: flex; flex-direction: column; gap: 14px; padding: 16px; overflow-y: auto; }
  .wm-detail > * { flex: none; }
  .wm-d-num { width: 40px; height: 40px; font-size: 17px; line-height: 37px; }
  .wm-d-head { height: 42px; }
  .wm-d-name { height: 22px; font-size: 17px; line-height: 22px; }
  .wm-d-flavor { height: 20px; }
  .wm-d-sub { font-size: 12.5px; }
  .wm-d-tip { display: -webkit-box; height: 90px; overflow: hidden; color: var(--wm-soft); font-size: 12.5px; line-height: 18px; -webkit-box-orient: vertical; -webkit-line-clamp: 5; }
  .wm-role { display: block; }
  .wm-mod-text { display: none; }
  .wm-d-mid { gap: 12px; }
  .wm-d-reward { height: 68px; padding: 0 10px; background: var(--wm-card); border: 1px solid var(--wm-line); border-radius: 9px; box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.03); }
  .wm-d-face { width: 48px; height: 48px; }
  .wm-k { font-size: 12px; }
  .wm-v { font-size: 12.5px; }
  .wm-d-status { gap: 7px; padding-top: 2px; }
  .wm-boss { display: inline; }
  .wm-d-status .wm-k { min-width: 0; overflow: hidden; text-overflow: ellipsis; }
  .wm-d-foot { display: flex; flex: 1 0 auto; flex-direction: column; align-items: stretch; gap: 12px; }
  .wm-d-exp { display: grid; grid-template-rows: auto 36px; gap: 10px; }
  .wm-d-exp-more { display: flex; justify-content: space-between; height: 18px; margin-top: 7px; color: var(--wm-soft); font-size: 11.5px; line-height: 18px; white-space: nowrap; }
  .wm-d-bonus { display: flex; flex-direction: column; height: 54px; margin-top: 8px; color: var(--wm-text); font-size: 12px; line-height: 18px; }
  .wm-claim { width: 100%; height: 36px; font-size: 13px; }
  .wm-action { margin-top: auto; }
}

@media (min-width: 721px) and (max-width: 900px) and (min-height: 461px) {
  .wm-tab-range { display: none; }
}

@media (prefers-reduced-motion: reduce) {
  .wm-pin.is-here .wm-medal::before { opacity: 0.6; transform: scale(1.1); animation: none; }
}
`;

/** Adds the World Map stylesheet once. Safe to call on every render. */
export function injectWorldMapStyles() {
  if (typeof document === 'undefined' || document.getElementById(STYLE_ID)) return;
  const style = document.createElement('style');
  style.id = STYLE_ID;
  style.textContent = CSS;
  document.head.appendChild(style);
}
