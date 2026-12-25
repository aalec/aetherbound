/**
 * Shared builders for MapDefs, so every act file and world.js emit the same schema.
 * Coordinates are world pixels. Collision semantics live in engine/mapNav.js.
 *
 * Authoring rules that keep maps navigable:
 *  - Leave at least 54px between obstacles (28px nav cell + 13px player radius per side).
 *  - Make passages at least 28px wide (60+ looks and feels better) and let them span the
 *    whole obstacle, edge to edge or beyond.
 */
import { formatEquipmentRef, MATERIALS } from './items.js';
import { SKILLS } from './skills.js';

// === TERRAIN ===============================================================

/** Impassable terrain, listed in `map.obstacles`. */
export const OBSTACLE_KINDS = ['cliff', 'cavern', 'water', 'lava', 'ruin', 'chasm'];

/** Walkable cut-throughs, listed in `map.passages`. They override any obstacle beneath them. */
export const PASSAGE_KINDS = ['bridge', 'ramp', 'causeway', 'archway', 'sandbar'];

export const rectObstacle = (kind, x, y, w, h, r = null) => ({
  shape: 'rect', kind, x, y, w, h, r: r ?? (kind === 'ruin' ? 4 : 14),
});

/** `points` is a simple (non self-intersecting) polygon: [[x, y], ...], either winding. */
export const polyObstacle = (kind, points) => ({ shape: 'poly', kind, points });

export const passage = (kind, x, y, w, h, extra = {}) => ({ kind, x, y, w, h, ...extra });

export const circles = (type, list) => list.map(([x, y, r]) => ({ type, x, y, r }));

// === ENCOUNTERS ============================================================

export const foe = (name, element, row, kind, skills) => ({ name, element, row, kind, skills });

export const squad = (id, name, biome, x, y, tier, level, mats, units, extra = {}) => ({
  id, name, biome, x, y, tier, level,
  silver: 0, gold: 0, firstGold: 0, rematchGold: 0,
  mats,
  isBoss: false, isElite: false, isGuardian: false, isGatekeeper: false,
  guardsChest: null, mechanic: null, mechanicName: '', mechanicTip: '',
  ...extra,
  units,
});

/** Regular farming squad: Silver, materials and XP. */
export const patrol = (id, name, biome, x, y, tier, level, mats, units, extra = {}) =>
  squad(id, name, biome, x, y, tier, level, mats, units, extra);

/** Mini-elite holding a bridge, junction or shortcut. */
export const gatekeeper = (id, name, biome, x, y, tier, level, mats, units, extra = {}) =>
  squad(id, name, biome, x, y, tier, level, mats, units, { isElite: true, isGatekeeper: true, ...extra });

/** Optional elite with a signature mechanic, warding one of the map's best chests. */
export const guardian = (id, name, biome, x, y, tier, level, mats, units, extra = {}) =>
  squad(id, name, biome, x, y, tier, level, mats, units, { isElite: true, isGuardian: true, ...extra });

export const boss = (id, name, biome, x, y, tier, level, mats, units, extra = {}) =>
  squad(id, name, biome, x, y, tier, level, mats, units, { isBoss: true, ...extra });

// === LOOT ==================================================================

export const chest = (def) => {
  const loot = [];
  if (def.equip) loot.push(formatEquipmentRef(def.equip));
  if (def.tome) loot.push(`${SKILLS[def.tome].name} Tome`);
  for (const [id, qty] of Object.entries(def.mats || {})) loot.push(`${qty} ${MATERIALS[id].name}`);
  loot.push(`${def.silver} Silver`, `${def.gold} Gold`);
  return { ...def, desc: `Found ${loot.slice(0, -1).join(', ')} & ${loot[loot.length - 1]}!` };
};
