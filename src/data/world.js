/**
 * The 20-map campaign. Every map is a self-contained MapDef: carved impassable
 * obstacles, walkable passages, terrain props, 11-14 escalating squads (patrols,
 * gatekeepers, warded chest guardians, and a boss), one-time pickups, and a
 * regional battle modifier.
 *
 * Map layouts live in mapsAct1.js (Maps 1-10), mapsAct2a.js (Maps 11-15), and
 * mapsAct2b.js (Maps 16-20). Enemy stats and rewards are derived centrally here
 * via ENEMY_BASE, ENEMY_KINDS, MAP_PRESSURE, and finalizeSquad.
 */
import { getTierPower } from './characters.js';
import { MAPS_ACT1 } from './mapsAct1.js';
import { MAPS_ACT2A } from './mapsAct2a.js';
import { MAPS_ACT2B } from './mapsAct2b.js';

// === BALANCE ===============================================================

/** An average enemy at Tier 1 Lv.1, plus growth per level up to Lv.20. */
const ENEMY_BASE = {
  hp:  { base: 62, growth: 11 },
  atk: { base: 10, growth: 14 },
  def: { base: 7,  growth: 1.6 },
  spd: { base: 21, growth: 2.1 },
};

/**
 * battle.js mitigates by 100 / (100 + DEF * 1.35) with a constant 100, while hero DEF grows
 * ~20x across the Tiers. Enemy ATK has to grow by the same factor or late hits do nothing.
 * If the damage formula ever scales its constant with level, set DEF_COEFF to 0.
 */
const DEF_COEFF = 1.35 / 100;
const EXPECTED_HERO_DEF = { base: 16, growth: 2.4 };

/** Combat silhouettes: multipliers on the average enemy. */
const ENEMY_KINDS = {
  wall:     { hp: 1.35, atk: 0.82, def: 1.40, spd: 0.82 },
  brute:    { hp: 1.12, atk: 1.05, def: 1.10, spd: 0.92 },
  striker:  { hp: 0.88, atk: 1.12, def: 0.88, spd: 1.10 },
  caster:   { hp: 0.80, atk: 1.12, def: 0.80, spd: 1.00 },
  swift:    { hp: 0.74, atk: 1.00, def: 0.78, spd: 1.24 },
  mender:   { hp: 0.86, atk: 0.78, def: 0.90, spd: 0.94 },
  guardian: { hp: 2.30, atk: 1.12, def: 1.20, spd: 1.00 },
  boss:     { hp: 2.90, atk: 1.18, def: 1.20, spd: 1.04 },
};

/**
 * Per-map pressure on top of the raw level curve: [hp, atk, guardian, boss].
 * guardian / boss scale that whole squad: ATK by the value, HP by its square root.
 *
 * Tuned together with the XP rates in battle.js, against the squad a player really has at that
 * point: levels, gear and bench Global Bonuses after ~25 min on Map 1, rising to ~80-100 on Map 20.
 * Patrols are priced so default skills on Auto win about 9 in 10 at that point; Guardians and
 * Bosses so a squad built for the fight wins about 3 in 4 (more on Maps 1-3). The rows are not a
 * smooth curve because squads sit below the party's Tier on some maps (5, 9, 10, 15, 19).
 */
const MAP_PRESSURE = [
  [1.18, 0.56, 2.05, 2.25], // 1 Mossvein Hollow
  [1.62, 0.64, 1.32, 1.55], // 2 Dewdrop Cove
  [1.56, 0.57, 1.88, 1.66], // 3 Kindle Steppe
  [1.90, 1.22, 1.12, 1.02], // 4 Breezecrest Trail
  [3.21, 1.66, 1.88, 1.52], // 5 Deepdelve Caverns
  [1.81, 1.40, 1.09, 0.89], // 6 Saltglass Shoals
  [2.05, 1.16, 1.54, 1.02], // 7 Ashrift Ridge
  [2.20, 1.26, 1.35, 1.21], // 8 Windspire Crags
  [4.12, 2.05, 1.38, 1.06], // 9 Glasslight Fault
  [4.40, 2.95, 1.50, 1.44], // 10 The Concord Gate
  [4.60, 3.10, 1.60, 1.38], // 11 Basalt Catacombs
  [3.62, 3.61, 1.83, 1.08], // 12 Abyssal Trench
  [3.10, 2.31, 1.89, 0.92], // 13 Cinderfall Caldera
  [2.67, 2.38, 1.29, 1.04], // 14 Tempest Roost
  [5.19, 3.02, 1.60, 1.25], // 15 Obsidian Quarry
  [3.35, 1.68, 1.45, 1.19], // 16 Maelstrom Atoll
  [2.95, 1.22, 2.42, 1.65], // 17 Sunforge Bastion
  [2.68, 1.88, 2.25, 2.60], // 18 Skybreak Spire
  [4.60, 3.08, 2.42, 2.35], // 19 Refraction Vault
  [2.49, 1.05, 1.68, 2.24], // 20 Shattered Convergence
];

function enemyStats(kind, sq, mapIndex) {
  const { tier, level } = sq;
  const k = ENEMY_KINDS[kind];
  const [hpMult, atkMult, guardianMult, bossMult] = MAP_PRESSURE[mapIndex - 1];
  const squadMult = sq.isBoss ? bossMult : sq.isGuardian ? guardianMult : sq.isGatekeeper ? 1.10 : 1;
  const lv = Math.min(20, tier > 1 ? 20 : level) - 1;
  const power = getTierPower(tier, level);
  const heroDef = EXPECTED_HERO_DEF.base + EXPECTED_HERO_DEF.growth * lv;
  const mitigation = (1 + heroDef * power * DEF_COEFF) / (1 + heroDef * DEF_COEFF);
  const at = (stat) => ENEMY_BASE[stat].base + ENEMY_BASE[stat].growth * lv;
  return {
    hp: Math.round(at('hp') * power * k.hp * hpMult * Math.sqrt(squadMult)),
    atk: Math.round(at('atk') * power * mitigation * k.atk * atkMult * squadMult),
    // DEF grows slowly on purpose: HP carries late-game durability so hits stay readable
    def: Math.round(at('def') * Math.pow(power, 0.3) * k.def),
    spd: Math.round(at('spd') * power * k.spd),
  };
}

/** Silver growth per map: 1.21x through Act I, then 1.14x, since maps with 11-14 squads get re-cleared. */
export function silverScale(mapIndex) {
  return Math.pow(1.21, Math.min(mapIndex, 10) - 1) * Math.pow(1.14, Math.max(0, mapIndex - 10));
}

/** Early Act I (Maps 1-5) patrols pay a little less Silver so early gear and Ascensions feel earned. */
const EARLY_PATROL_SILVER = 0.78;

/**
 * Fills in rewards and unit stats.
 *  - silver:      every win
 *  - gold:        base Gold on the first clear
 *  - firstGold:   one-time bonus, so the first clear pays gold + firstGold
 *  - rematchGold: Gold for every later win (pays this INSTEAD of gold, not on top)
 *  - firstClearXp: optional XP floor per hero on the first clear (set on the squad itself)
 */
function finalizeSquad(sq, mapIndex) {
  const i = mapIndex;
  const patrolSilver = 22 * silverScale(i);
  const silverMult = sq.isBoss
    ? 2.4
    : sq.isGuardian
      ? 1.8
      : sq.isGatekeeper
        ? 1.32
        : i <= 5 ? EARLY_PATROL_SILVER : 1;
  const silver = Math.round(patrolSilver * silverMult);
  const rematchGold = sq.isBoss ? 6 + 4 * i : sq.isGuardian ? 3 + 2 * i : 0;
  const firstGold = sq.isBoss ? 20 + 14 * i : sq.isGuardian ? 8 + 6 * i : sq.isGatekeeper ? 3 + 2 * i : 0;
  return {
    ...sq,
    silver,
    gold: rematchGold,
    firstGold,
    rematchGold,
    units: sq.units.map(({ kind, ...u }) => ({
      ...u,
      kind,
      ...enemyStats(kind, sq, i),
      ...(kind === 'boss' ? { isBoss: true } : {}),
      ...(kind === 'guardian' ? { isGuardian: true } : {}),
    })),
  };
}

// === MAPS ==================================================================

const MAP_DEFS = [
  ...MAPS_ACT1,
  ...MAPS_ACT2A,
  ...MAPS_ACT2B,
];

export const MAPS = MAP_DEFS.map(m => ({
  ...m,
  enemySquads: m.enemySquads.map(sq => finalizeSquad(sq, m.index)),
}));

export const MAP_BY_ID = Object.fromEntries(MAPS.map(m => [m.id, m]));

export function getMap(mapId) {
  return MAP_BY_ID[mapId] || MAPS[0];
}

// === FALLBACKS (Map 1) =====================================================
// Engine code should use getMap(state.currentMapId); these keep older imports safe.

export const WORLD_W = MAPS[0].width;
export const WORLD_H = MAPS[0].height;
export const TOWN = { ...MAPS[0].town, gateX: MAPS[0].spawn.x, gateY: MAPS[0].spawn.y };
export const BIOMES = MAPS[0].biomes;
export const PROPS = MAPS[0].props;
export const ENEMY_SQUADS = MAPS[0].enemySquads;
export const MATERIAL_NODES = MAPS[0].materialNodes;
export const SILVER_CACHES = MAPS[0].silverCaches;
export const CHESTS = MAPS[0].chests;
