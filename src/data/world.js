/**
 * The 20-map campaign. Every map is a self-contained MapDef: terrain, props, squads,
 * one-time pickups, a warded guardian chest and a boss.
 *
 * Coordinates are world pixels. Each map has at most one river, always vertical and
 * full height, crossed by its bridges (that is what movement and terrain code expect).
 *
 * Enemy stats are derived from each squad's (tier, level) so the whole difficulty curve
 * is tuned in one place: see ENEMY_BASE, ENEMY_KINDS and MAP_PRESSURE below.
 */
import { getTierPower } from './characters.js';
import { EQUIPMENT, MATERIALS } from './items.js';
import { SKILLS } from './skills.js';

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
  guardian: { hp: 2.50, atk: 1.12, def: 1.20, spd: 1.00 },
  boss:     { hp: 3.40, atk: 1.18, def: 1.20, spd: 1.04 },
};

/**
 * Per-map pressure on top of the raw level curve: [hp, atk, guardian, boss].
 * This is where squad size, expected gear and bench Global Bonuses are priced in. From
 * Map 5 on it assumes the wider roster is being Ascended, not just the active five.
 * guardian / boss scale that whole squad: ATK by the value, HP by its square root.
 *
 * Calibrated with Auto-Battle at the listed level: patrols are safe farming, guardians win
 * 9+ in 10 (their mechanic is what makes them hard), bosses roughly 3 in 4.
 */
const MAP_PRESSURE = [
  [1.00, 0.20, 1.65, 0.92], // 1 Mossvein Hollow
  [1.15, 0.40, 1.33, 1.53], // 2 Dewdrop Cove
  [1.25, 0.80, 1.20, 0.99], // 3 Kindle Steppe
  [1.35, 0.82, 1.02, 1.26], // 4 Breezecrest Trail
  [1.55, 1.09, 1.41, 1.50], // 5 Deepdelve Caverns
  [1.55, 1.16, 1.22, 1.25], // 6 Saltglass Shoals
  [1.60, 0.90, 1.31, 1.06], // 7 Ashrift Ridge
  [1.75, 1.08, 1.20, 1.09], // 8 Windspire Crags
  [1.80, 1.06, 1.06, 1.19], // 9 Glasslight Fault
  [2.00, 0.84, 1.11, 1.44], // 10 The Concord Gate
  [1.90, 0.76, 1.23, 1.33], // 11 Basalt Catacombs
  [2.10, 1.43, 2.00, 1.63], // 12 Abyssal Trench
  [2.00, 1.01, 1.06, 0.92], // 13 Cinderfall Caldera
  [2.20, 1.25, 1.54, 1.07], // 14 Tempest Roost
  [2.60, 0.85, 1.40, 2.41], // 15 Obsidian Quarry
  [2.20, 0.96, 2.00, 1.67], // 16 Maelstrom Atoll
  [2.00, 1.02, 0.84, 1.24], // 17 Sunforge Bastion
  [2.70, 1.00, 2.00, 1.30], // 18 Skybreak Spire
  [3.20, 1.11, 1.65, 1.77], // 19 Refraction Vault
  [3.50, 0.36, 1.54, 1.83], // 20 Shattered Convergence
];

function enemyStats(kind, sq, mapIndex) {
  const { tier, level } = sq;
  const k = ENEMY_KINDS[kind];
  const [hpMult, atkMult, guardianMult, bossMult] = MAP_PRESSURE[mapIndex - 1];
  const squadMult = sq.isBoss ? bossMult : sq.isGuardian ? guardianMult : 1;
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

// === BUILDERS ==============================================================

const circles = (type, list) => list.map(([x, y, r]) => ({ type, x, y, r }));

const foe = (name, element, row, kind, skills) => ({ name, element, row, kind, skills });

const squad = (id, name, biome, x, y, tier, level, mats, units, extra) => ({
  id, name, biome, x, y, tier, level,
  silver: 0, gold: 0, firstGold: 0, rematchGold: 0,
  mats,
  isBoss: false, isElite: false, isGuardian: false,
  guardsChest: null, mechanic: null, mechanicName: '', mechanicTip: '',
  ...extra,
  units,
});

/** Regular farming squad: Silver, materials and XP. */
const patrol = (id, name, biome, x, y, tier, level, mats, units, extra = {}) =>
  squad(id, name, biome, x, y, tier, level, mats, units, extra);

/** Optional elite with a signature mechanic, warding the map's best chest. */
const guardian = (id, name, biome, x, y, tier, level, mats, units, extra) =>
  squad(id, name, biome, x, y, tier, level, mats, units, { isElite: true, isGuardian: true, ...extra });

const boss = (id, name, biome, x, y, tier, level, mats, units, extra) =>
  squad(id, name, biome, x, y, tier, level, mats, units, { isBoss: true, ...extra });

const chest = (def) => {
  const loot = [];
  if (def.equip) loot.push(EQUIPMENT[def.equip].name);
  if (def.tome) loot.push(`${SKILLS[def.tome].name} Tome`);
  for (const [id, qty] of Object.entries(def.mats || {})) loot.push(`${qty} ${MATERIALS[id].name}`);
  loot.push(`${def.silver} Silver`, `${def.gold} Gold`);
  return { ...def, desc: `Found ${loot.slice(0, -1).join(', ')} & ${loot[loot.length - 1]}!` };
};

/** Act I (Maps 1-5) patrols pay a little less Silver so early gear and Ascensions feel earned. */
const EARLY_PATROL_SILVER = 0.82;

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
  const patrolSilver = 24 * Math.pow(1.21, i - 1);
  const silverMult = sq.isBoss ? 2.4 : sq.isGuardian ? 1.8 : i <= 5 ? EARLY_PATROL_SILVER : 1;
  const silver = Math.round(patrolSilver * silverMult);
  const rematchGold = sq.isBoss ? 6 + 4 * i : sq.isGuardian ? 3 + 2 * i : 0;
  const firstGold = sq.isBoss ? 20 + 14 * i : sq.isGuardian ? 8 + 6 * i : 0;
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

  // ═══ MAP 1 · Mossvein Hollow ═══
  {
    id: 'map_1',
    index: 1,
    act: 1,
    name: 'Mossvein Hollow',
    subtitle: 'Earth Frontier',
    element: 'earth',
    theme: 'meadow',
    recTier: 1,
    recLevel: '1–10',
    targetMins: '20–25m',
    width: 1680,
    height: 1220,
    spawn: { x: 466, y: 610 },
    town: { id: 'hub_1', name: 'Mossvein Camp', x: 280, y: 610, radius: 150 },
    biomes: [
      { id: 'meadow', name: 'Mossvein Glade', x: 0, y: 0, w: 1680, h: 1220 },
      { id: 'cavern', name: 'Hollow Mouth', x: 1090, y: 0, w: 590, h: 540 },
      { id: 'quarry', name: 'Pebble Cut', x: 1110, y: 800, w: 570, h: 420 },
    ],
    props: [
      { type: 'river', x: 880, y: 0, w: 90, h: 1220 },
      { type: 'bridge', x: 862, y: 566, w: 126, h: 88 },
      { type: 'bridge', x: 862, y: 956, w: 126, h: 88 },
      { type: 'road', x: 253, y: 583, w: 1074, h: 54 },
      { type: 'road', x: 533, y: 973, w: 854, h: 54 },
      { type: 'road', x: 1273, y: 303, w: 54, h: 334 },
      ...circles('rock', [
        [1545, 161, 26], [1355, 161, 26], [1545, 439, 26], [1643, 1058, 28], [1635, 1120, 28], [1583, 1155, 28],
        [621, 794, 31], [617, 717, 31], [1617, 724, 30], [1386, 421, 31], [1473, 416, 28], [1368, 495, 28],
        [154, 819, 30],
      ]),
      ...circles('tree', [
        [547, 764, 25], [1565, 785, 27], [484, 162, 26], [418, 177, 27], [227, 61, 26], [271, 117, 28],
        [1385, 668, 25], [1439, 616, 25], [1311, 707, 27], [230, 810, 26], [164, 754, 27], [321, 1121, 28],
        [265, 1074, 28], [384, 1162, 27],
      ]),
      ...circles('crystal', [
        [1102, 291, 20], [1065, 243, 23],
      ]),
    ],
    enemySquads: [
      patrol('m1_patrol_1', 'Moss Crawlers', 'meadow', 680, 560, 1, 1, { stone_core: 2 }, [
        foe('Moss Imp', 'earth', 'front', 'striker', ['stone_bash']),
        foe('Bramble Sprite', 'wind', 'back', 'caster', ['gale_slash']),
      ], { firstClearXp: 78 }), // Lv.1 needs 71 XP: a new player's first win is always a level-up
      patrol('m1_patrol_2', 'Rootbound Pack', 'meadow', 700, 1000, 1, 3, { stone_core: 2, gale_plume: 1 }, [
        foe('Rootback Hound', 'earth', 'front', 'brute', ['stone_bash']),
        foe('Clay Golem', 'earth', 'front', 'wall', ['stone_bash', 'bulwark_stance']),
        foe('Dew Sprite', 'water', 'back', 'mender', ['tide_lance', 'spring_mend']),
      ]),
      patrol('m1_patrol_3', 'Hollow Prowlers', 'meadow', 1150, 610, 1, 6, { stone_core: 2 }, [
        foe('Craghorn', 'earth', 'front', 'brute', ['stone_bash', 'crag_breaker']),
        foe('Thorn Fox', 'fire', 'front', 'striker', ['ember_bolt']),
        foe('Dust Harrier', 'wind', 'back', 'swift', ['gale_slash']),
      ]),
      guardian('m1_guardian_1', 'Moss-Crowned Golem', 'quarry', 1440, 1000, 1, 8, { stone_core: 4 }, [
        foe('Moss-Crowned Golem', 'earth', 'front', 'guardian', ['stone_bash', 'quake_slam', 'bulwark_stance']),
        foe('Moss Acolyte', 'earth', 'back', 'caster', ['stone_bash']),
      ], {
        guardsChest: 'm1_c3',
        mechanic: 'stone_shell',
        mechanicName: 'Stone Shell',
        mechanicTip: 'Its Shell shrugs off normal hits and regrows every 2 turns — equip Crag Breaker to shatter it (4×), or hit it with Wind!',
      }),
      boss('m1_boss_1', 'Hollow Earthshaker', 'cavern', 1450, 300, 1, 10, { stone_core: 6 }, [
        foe('Hollow Earthshaker', 'earth', 'front', 'boss', ['stone_bash', 'quake_slam', 'crag_breaker']),
        foe('Hollow Caller', 'water', 'back', 'mender', ['tide_lance', 'spring_mend']),
      ]),
    ],
    materialNodes: [
      { id: 'm1_n1', x: 98, y: 644, mat: 'stone_core', qty: 2 },
      { id: 'm1_n2', x: 236, y: 940, mat: 'stone_core', qty: 2 },
      { id: 'm1_n3', x: 382, y: 84, mat: 'tide_pearl', qty: 2 },
      { id: 'm1_n4', x: 1255, y: 936, mat: 'stone_core', qty: 3 },
      { id: 'm1_n5', x: 1366, y: 572, mat: 'aether_dust', qty: 1 },
    ],
    silverCaches: [
      { id: 'm1_s1', x: 433, y: 430, amount: 35 },
      { id: 'm1_s2', x: 685, y: 753, amount: 40 },
      { id: 'm1_s3', x: 653, y: 1121, amount: 45 },
      { id: 'm1_s4', x: 1235, y: 179, amount: 50 },
      { id: 'm1_s5', x: 1604, y: 350, amount: 55 },
    ],
    chests: [
      chest({ id: 'm1_c1', x: 170, y: 330, label: 'Camp Footlocker', guardedBy: null, silver: 60, gold: 4, equip: 'iron_blade' }),
      chest({ id: 'm1_c2', x: 700, y: 200, label: 'Fallen Scout\'s Pack', guardedBy: null, silver: 60, gold: 4, tome: 'updraft_gust' }),
      chest({ id: 'm1_c3', x: 1570, y: 1080, label: 'Mossbound Strongbox', guardedBy: 'm1_guardian_1', silver: 95, gold: 17, equip: 'ember_staff', mats: { stone_core: 3 } }),
    ],
    explorationBonus: { silver: 120, gold: 25, mats: { stone_core: 4, aether_dust: 1 } },
    unlocksNext: 'map_2',
    unlockReward: { type: 'char', charId: 'bram', label: 'Unlocks Bram (Earth Tank)' },
    teachingTip: 'Basic skills build Focus; big skills spend it. Once Bram joins, keep them in the Front Row and equip the Crag Breaker Tome to shatter Shells. Updraft Gust (Wind) interrupts the Earthshaker\'s charge.',
  },

  // ═══ MAP 2 · Dewdrop Cove ═══
  {
    id: 'map_2',
    index: 2,
    act: 1,
    name: 'Dewdrop Cove',
    subtitle: 'Tidepool Coast',
    element: 'water',
    theme: 'shoals',
    recTier: 1,
    recLevel: '8–14',
    targetMins: '20–30m',
    width: 1760,
    height: 1240,
    spawn: { x: 516, y: 960 },
    town: { id: 'hub_2', name: 'Dewdrop Landing', x: 330, y: 960, radius: 150 },
    biomes: [
      { id: 'shoals', name: 'Dewdrop Sands', x: 0, y: 0, w: 1760, h: 1240 },
      { id: 'meadow', name: 'Seagrass Bank', x: 0, y: 780, w: 620, h: 460 },
      { id: 'river', name: 'Cove Inlet', x: 900, y: 180, w: 420, h: 1060 },
    ],
    props: [
      { type: 'river', x: 1030, y: 0, w: 120, h: 1240 },
      { type: 'bridge', x: 1012, y: 256, w: 156, h: 88 },
      { type: 'bridge', x: 1012, y: 916, w: 156, h: 88 },
      { type: 'road', x: 303, y: 933, w: 1144, h: 54 },
      { type: 'road', x: 673, y: 273, w: 854, h: 54 },
      { type: 'road', x: 673, y: 273, w: 54, h: 714 },
      ...circles('tide_pool', [
        [1635, 181, 44], [1445, 181, 44], [1635, 459, 44], [1445, 459, 44], [1268, 626, 44], [1690, 709, 53],
        [1577, 756, 45], [559, 288, 47], [423, 431, 55], [454, 69, 51], [340, 100, 51], [498, 541, 43],
        [345, 683, 47], [444, 768, 48], [887, 679, 46], [1263, 1168, 51],
      ]),
      ...circles('rock', [
        [54, 238, 28], [74, 179, 28], [132, 154, 28], [1238, 735, 28], [460, 259, 27], [300, 460, 30],
        [246, 510, 26], [589, 517, 30], [46, 812, 27], [818, 587, 29], [1345, 1195, 28],
      ]),
      ...circles('tree', [
        [1306, 769, 26], [111, 832, 24], [134, 776, 26], [180, 816, 25], [1234, 1090, 25],
      ]),
    ],
    enemySquads: [
      patrol('m2_patrol_1', 'Shore Snappers', 'shoals', 700, 690, 1, 8, { tide_pearl: 2 }, [
        foe('Shellback Guard', 'water', 'front', 'wall', ['tide_lance']),
        foe('Tide Hound', 'water', 'front', 'striker', ['tide_lance']),
        foe('Foam Sprite', 'water', 'back', 'caster', ['tide_lance']),
      ]),
      patrol('m2_patrol_2', 'Reef Raiders', 'shoals', 760, 300, 1, 10, { tide_pearl: 2, stone_core: 1 }, [
        foe('Coral Bruiser', 'earth', 'front', 'brute', ['stone_bash', 'quake_slam']),
        foe('Brine Hound', 'water', 'front', 'striker', ['tide_lance']),
        foe('Spray Imp', 'wind', 'back', 'swift', ['gale_slash']),
      ]),
      patrol('m2_patrol_3', 'Inlet Watch', 'shoals', 1360, 960, 1, 12, { tide_pearl: 2 }, [
        foe('Kelp Colossus', 'water', 'front', 'wall', ['tide_lance', 'tidal_surge']),
        foe('Mud Bruiser', 'earth', 'front', 'brute', ['stone_bash', 'crag_breaker']),
        foe('Dew Mender', 'water', 'back', 'mender', ['tide_lance', 'spring_mend']),
      ]),
      guardian('m2_guardian_1', 'Tidepool Matriarch', 'shoals', 250, 340, 1, 13, { tide_pearl: 4 }, [
        foe('Tidepool Matriarch', 'water', 'back', 'guardian', ['tide_lance', 'tidal_surge']),
        foe('Shellback Bulwark', 'water', 'front', 'wall', ['tide_lance', 'bulwark_stance']),
        foe('Tidepool Hound', 'water', 'front', 'striker', ['tide_lance']),
      ], {
        guardsChest: 'm2_c3',
        mechanic: 'tide_mend',
        mechanicName: 'Tide Mend',
        mendTarget: 'lowest',
        mechanicTip: 'Heals lowest ally every 2 turns — equip back-row reach (Tidal Surge, Tide Lance, ranged skills) to burst the Matriarch!',
      }),
      boss('m2_boss_1', 'Brinemaw Leviathan', 'shoals', 1540, 320, 1, 14, { tide_pearl: 6 }, [
        foe('Brinemaw Leviathan', 'water', 'front', 'boss', ['tide_lance', 'tidal_surge', 'riptide_pull']),
        foe('Reef Guard', 'earth', 'front', 'wall', ['stone_bash']),
        foe('Brine Caller', 'water', 'back', 'caster', ['tide_lance']),
      ]),
    ],
    materialNodes: [
      { id: 'm2_n1', x: 127, y: 993, mat: 'tide_pearl', qty: 2 },
      { id: 'm2_n2', x: 121, y: 653, mat: 'tide_pearl', qty: 2 },
      { id: 'm2_n3', x: 419, y: 200, mat: 'ember_shard', qty: 2 },
      { id: 'm2_n4', x: 717, y: 176, mat: 'tide_pearl', qty: 3 },
      { id: 'm2_n5', x: 1356, y: 215, mat: 'aether_dust', qty: 1 },
    ],
    silverCaches: [
      { id: 'm2_s1', x: 540, y: 689, amount: 45 },
      { id: 'm2_s2', x: 790, y: 1158, amount: 50 },
      { id: 'm2_s3', x: 1192, y: 902, amount: 55 },
      { id: 'm2_s4', x: 1364, y: 561, amount: 65 },
      { id: 'm2_s5', x: 1649, y: 589, amount: 70 },
    ],
    chests: [
      chest({ id: 'm2_c1', x: 900, y: 560, label: 'Driftwood Crate', guardedBy: null, silver: 70, gold: 5, equip: 'guardian_crest' }),
      chest({ id: 'm2_c2', x: 1600, y: 1110, label: 'Sunken Satchel', guardedBy: null, silver: 70, gold: 5, tome: 'tidal_surge' }),
      chest({ id: 'm2_c3', x: 130, y: 230, label: 'Matriarch\'s Clutch', guardedBy: 'm2_guardian_1', silver: 120, gold: 22, equip: 'mender_locket', mats: { tide_pearl: 4 } }),
    ],
    explorationBonus: { silver: 150, gold: 30, mats: { tide_pearl: 5, aether_dust: 1 } },
    unlocksNext: 'map_3',
    unlockReward: { type: 'char', charId: 'nori', label: 'Unlocks Nori (Water Healer)' },
    teachingTip: 'Earth beats Water. Lead with Bram for 1.5× Weakness hits. Put the Tidal Surge Tome on Lyra to Soak a row, then follow with Bram to trigger Mire Bind.',
  },

  // ═══ MAP 3 · Kindle Steppe ═══
  {
    id: 'map_3',
    index: 3,
    act: 1,
    name: 'Kindle Steppe',
    subtitle: 'Scorched Savanna',
    element: 'fire',
    theme: 'steppe',
    recTier: 1,
    recLevel: '12–17',
    targetMins: '25–30m',
    width: 1820,
    height: 1260,
    spawn: { x: 1354, y: 640 },
    town: { id: 'hub_3', name: 'Kindle Waypost', x: 1540, y: 640, radius: 150 },
    biomes: [
      { id: 'steppe', name: 'Kindle Plains', x: 0, y: 0, w: 1820, h: 1260 },
      { id: 'ember', name: 'Cindermouth', x: 0, y: 0, w: 680, h: 520 },
      { id: 'quarry', name: 'Redstone Shelf', x: 0, y: 840, w: 720, h: 420 },
    ],
    props: [
      { type: 'road', x: 453, y: 613, w: 1114, h: 54 },
      { type: 'road', x: 273, y: 293, w: 714, h: 54 },
      { type: 'road', x: 393, y: 1013, w: 594, h: 54 },
      { type: 'road', x: 933, y: 293, w: 54, h: 774 },
      ...circles('lava_pool', [
        [355, 161, 44], [165, 161, 44], [355, 439, 44], [165, 439, 44], [590, 112, 45],
      ]),
      ...circles('rock', [
        [179, 1215, 28], [126, 1181, 28], [117, 1119, 28], [1538, 1189, 28], [1460, 1211, 30], [1735, 392, 27],
        [1203, 120, 31], [1344, 118, 29], [597, 234, 31], [1238, 1109, 30], [1311, 1064, 28], [1507, 891, 32],
        [1545, 958, 30], [712, 416, 32], [795, 421, 26], [755, 486, 31], [721, 920, 31], [763, 859, 30],
        [928, 214, 30], [195, 1016, 28],
      ]),
      ...circles('tree', [
        [1597, 1130, 27], [1478, 1149, 25], [1692, 337, 26], [1224, 858, 26], [1289, 854, 25], [1238, 790, 25],
        [1280, 138, 26], [1167, 1079, 27], [1564, 843, 24], [659, 475, 27], [693, 842, 26], [891, 141, 26],
        [979, 251, 25], [230, 951, 27], [291, 938, 25],
      ]),
    ],
    enemySquads: [
      patrol('m3_patrol_1', 'Grassfire Runners', 'steppe', 1170, 640, 1, 12, { ember_shard: 2 }, [
        foe('Kindle Fox', 'fire', 'front', 'striker', ['ember_bolt']),
        foe('Sootback Bruiser', 'fire', 'front', 'brute', ['ember_bolt']),
        foe('Spark Imp', 'fire', 'back', 'swift', ['ember_bolt']),
      ]),
      patrol('m3_patrol_2', 'Drywind Hunters', 'steppe', 960, 360, 1, 13, { ember_shard: 2, tide_pearl: 1 }, [
        foe('Dune Stalker', 'fire', 'front', 'striker', ['ember_bolt']),
        foe('Steppe Lancer', 'wind', 'front', 'brute', ['gale_slash']),
        foe('Dust Scout', 'wind', 'back', 'swift', ['gale_slash', 'updraft_gust']),
      ]),
      patrol('m3_patrol_3', 'Redstone Diggers', 'steppe', 800, 1040, 1, 14, { ember_shard: 2 }, [
        foe('Redstone Golem', 'earth', 'front', 'wall', ['stone_bash', 'bulwark_stance']),
        foe('Shale Bruiser', 'earth', 'front', 'brute', ['stone_bash', 'quake_slam']),
        foe('Ember Slinger', 'fire', 'back', 'caster', ['ember_bolt']),
      ]),
      patrol('m3_patrol_4', 'Cinder Riders', 'steppe', 560, 640, 1, 15, { ember_shard: 2, stone_core: 1 }, [
        foe('Cinder Lancer', 'fire', 'front', 'brute', ['ember_bolt', 'cinder_pierce']),
        foe('Ash Hound', 'fire', 'front', 'striker', ['ember_bolt']),
        foe('Pyre Acolyte', 'fire', 'back', 'caster', ['ember_bolt', 'flame_sweep']),
        foe('Smoke Mender', 'water', 'back', 'mender', ['tide_lance', 'spring_mend']),
      ]),
      guardian('m3_guardian_1', 'Cinderback Drake', 'quarry', 330, 1050, 1, 16, { ember_shard: 4 }, [
        foe('Cinderback Drake', 'fire', 'front', 'guardian', ['ember_bolt', 'flame_sweep', 'searing_brand']),
        foe('Scale Guard', 'earth', 'front', 'wall', ['stone_bash']),
        foe('Drake Acolyte', 'fire', 'back', 'caster', ['ember_bolt']),
      ], {
        guardsChest: 'm3_c3',
        mechanic: 'ember_thorns',
        mechanicName: 'Ember Thorns',
        mechanicTip: 'Burns melee hits & resists melee — equip ranged Back-Row skills (Tide Lance, Aether Pulse, Flame Sweep) + Nori heals!',
      }),
      boss('m3_boss_1', 'Kindlemane Warlord', 'ember', 260, 300, 1, 17, { ember_shard: 6, aether_dust: 1 }, [
        foe('Kindlemane Warlord', 'fire', 'front', 'boss', ['ember_bolt', 'flame_sweep', 'cinder_pierce']),
        foe('Warlord Guard', 'earth', 'front', 'wall', ['stone_bash', 'bulwark_stance']),
        foe('Kindle Herald', 'fire', 'back', 'caster', ['ember_bolt', 'hearth_ward']),
      ]),
    ],
    materialNodes: [
      { id: 'm3_n1', x: 1380, y: 470, mat: 'ember_shard', qty: 2 },
      { id: 'm3_n2', x: 1687, y: 898, mat: 'ember_shard', qty: 2 },
      { id: 'm3_n3', x: 1035, y: 470, mat: 'gale_plume', qty: 2 },
      { id: 'm3_n4', x: 1023, y: 175, mat: 'ember_shard', qty: 3 },
      { id: 'm3_n5', x: 402, y: 554, mat: 'aether_dust', qty: 1 },
    ],
    silverCaches: [
      { id: 'm3_s1', x: 1350, y: 778, amount: 55 },
      { id: 'm3_s2', x: 1406, y: 1131, amount: 60 },
      { id: 'm3_s3', x: 1020, y: 949, amount: 70 },
      { id: 'm3_s4', x: 542, y: 863, amount: 75 },
      { id: 'm3_s5', x: 90, y: 717, amount: 85 },
      { id: 'm3_s6', x: 104, y: 83, amount: 90 },
    ],
    chests: [
      chest({ id: 'm3_c1', x: 1620, y: 230, label: 'Waypost Stores', guardedBy: null, silver: 85, gold: 6, tome: 'flame_sweep' }),
      chest({ id: 'm3_c2', x: 720, y: 150, label: 'Scorched Coffer', guardedBy: null, silver: 85, gold: 6, equip: 'focus_charm' }),
      chest({ id: 'm3_c3', x: 190, y: 1140, label: 'Drake Hoard', guardedBy: 'm3_guardian_1', silver: 140, gold: 27, equip: 'catalyst_ring', mats: { ember_shard: 4 } }),
    ],
    explorationBonus: { silver: 180, gold: 35, mats: { ember_shard: 5, aether_dust: 2 } },
    unlocksNext: 'map_4',
    unlockReward: { type: 'char', charId: 'pyra', label: 'Unlocks Pyra (Fire Caster)' },
    teachingTip: 'Two different elements on one target make a Reaction. Soak with Nori, then hit with Fire for Steam Burst. Fire + Earth is Magma Crack. Equip the Flame Sweep Tome to start.',
  },

  // ═══ MAP 4 · Breezecrest Trail ═══
  {
    id: 'map_4',
    index: 4,
    act: 1,
    name: 'Breezecrest Trail',
    subtitle: 'Highland Pass',
    element: 'wind',
    theme: 'gale',
    recTier: 1,
    recLevel: '15–20',
    targetMins: '25–35m',
    width: 1500,
    height: 1500,
    spawn: { x: 750, y: 1075 },
    town: { id: 'hub_4', name: 'Breezecrest Lodge', x: 750, y: 1290, radius: 180 },
    biomes: [
      { id: 'gale', name: 'Breezecrest Slopes', x: 0, y: 0, w: 1500, h: 1500 },
      { id: 'crags', name: 'Stormcrest Rise', x: 0, y: 0, w: 1500, h: 430 },
      { id: 'meadow', name: 'Lodge Meadow', x: 0, y: 1130, w: 520, h: 370 },
    ],
    props: [
      { type: 'road', x: 313, y: 833, w: 464, h: 54 },
      { type: 'road', x: 723, y: 573, w: 504, h: 54 },
      { type: 'road', x: 723, y: 273, w: 54, h: 1044 },
      ...circles('wind_spire', [
        [845, 91, 26], [655, 91, 26], [845, 369, 26], [655, 369, 26], [421, 1127, 28], [505, 1141, 26],
        [412, 474, 25], [1370, 769, 26], [316, 50, 27], [1232, 1315, 25],
      ]),
      ...circles('rock', [
        [1425, 1095, 28], [1410, 1156, 28], [1355, 1186, 28], [168, 875, 28], [460, 432, 31], [413, 372, 31],
        [875, 997, 28], [868, 866, 31], [257, 89, 32], [1348, 1300, 26],
      ]),
      ...circles('tree', [
        [378, 1399, 27], [312, 1397, 28], [412, 1350, 25], [217, 802, 27], [132, 938, 24], [1331, 719, 27],
        [852, 934, 26], [148, 1306, 24], [88, 1360, 27], [104, 1235, 27], [981, 1171, 25], [1058, 1159, 24],
        [1296, 1345, 25], [1270, 1271, 26], [72, 452, 27], [110, 380, 28], [131, 479, 27],
      ]),
    ],
    enemySquads: [
      patrol('m4_patrol_1', 'Trail Gliders', 'gale', 750, 900, 1, 15, { gale_plume: 3 }, [
        foe('Ridge Lancer', 'wind', 'front', 'brute', ['gale_slash']),
        foe('Boulder Guard', 'earth', 'front', 'wall', ['stone_bash', 'bulwark_stance']),
        foe('Gust Harrier', 'wind', 'back', 'swift', ['gale_slash']),
        foe('Breeze Sprite', 'wind', 'back', 'caster', ['gale_slash']),
      ]),
      patrol('m4_patrol_2', 'Westridge Pack', 'gale', 340, 840, 1, 16, { gale_plume: 3, ember_shard: 2 }, [
        foe('Gale Wolf', 'wind', 'front', 'striker', ['gale_slash']),
        foe('Gale Hound', 'wind', 'front', 'striker', ['gale_slash']),
        foe('Skywing', 'wind', 'back', 'swift', ['gale_slash', 'updraft_gust']),
        foe('Mist Mender', 'water', 'back', 'mender', ['tide_lance', 'spring_mend']),
      ]),
      patrol('m4_patrol_3', 'Cliffside Snipers', 'gale', 1190, 600, 1, 17, { gale_plume: 3 }, [
        foe('Cliff Sentinel', 'earth', 'front', 'wall', ['stone_bash', 'bulwark_stance']),
        foe('Ember Lancer', 'fire', 'front', 'brute', ['ember_bolt']),
        foe('Skywing Scout', 'wind', 'back', 'swift', ['gale_slash', 'cyclone_rend']),
        foe('Storm Slinger', 'wind', 'back', 'caster', ['gale_slash']),
      ]),
      patrol('m4_patrol_4', 'Crest Wardens', 'gale', 750, 560, 1, 18, { gale_plume: 3, tide_pearl: 2 }, [
        foe('Crest Knight', 'wind', 'front', 'brute', ['gale_slash', 'updraft_gust']),
        foe('Crest Golem', 'earth', 'front', 'wall', ['stone_bash', 'quake_slam']),
        foe('Gale Herald', 'wind', 'back', 'caster', ['gale_slash', 'tailwind_pulse']),
        foe('Spark Slinger', 'fire', 'back', 'caster', ['ember_bolt']),
      ]),
      guardian('m4_guardian_1', 'Gale Talon Alpha', 'gale', 1220, 1010, 1, 19, { gale_plume: 5, aether_dust: 1 }, [
        foe('Gale Talon Alpha', 'wind', 'back', 'guardian', ['gale_slash', 'cyclone_rend', 'updraft_gust']),
        foe('Talon Knight', 'wind', 'front', 'brute', ['gale_slash']),
        foe('Talon Wolf', 'wind', 'front', 'striker', ['gale_slash']),
        foe('Talon Harrier', 'wind', 'back', 'swift', ['gale_slash']),
      ], {
        guardsChest: 'm4_c3',
        mechanic: 'gale_tempo',
        mechanicName: 'Gale Tempo',
        mechanicTip: 'Fast back-row snipers — put Bram + Taunt up front and pack AOE/Pushback!',
      }),
      boss('m4_boss_1', 'Stormcrest Roc', 'crags', 750, 230, 1, 20, { gale_plume: 7, aether_dust: 2 }, [
        foe('Stormcrest Roc', 'wind', 'back', 'boss', ['gale_slash', 'updraft_gust', 'cyclone_rend']),
        foe('Roost Guard', 'earth', 'front', 'wall', ['stone_bash', 'bulwark_stance']),
        foe('Roost Lancer', 'wind', 'front', 'brute', ['gale_slash']),
        foe('Roost Caller', 'wind', 'back', 'caster', ['gale_slash', 'tailwind_pulse']),
      ]),
    ],
    materialNodes: [
      { id: 'm4_n1', x: 1023, y: 1280, mat: 'gale_plume', qty: 2 },
      { id: 'm4_n2', x: 953, y: 855, mat: 'gale_plume', qty: 2 },
      { id: 'm4_n3', x: 160, y: 1417, mat: 'stone_core', qty: 2 },
      { id: 'm4_n4', x: 1081, y: 493, mat: 'gale_plume', qty: 3 },
      { id: 'm4_n5', x: 78, y: 564, mat: 'gale_plume', qty: 3 },
      { id: 'm4_n6', x: 906, y: 164, mat: 'aether_dust', qty: 2 },
    ],
    silverCaches: [
      { id: 'm4_s1', x: 500, y: 1404, amount: 65 },
      { id: 'm4_s2', x: 606, y: 799, amount: 75 },
      { id: 'm4_s3', x: 600, y: 499, amount: 85 },
      { id: 'm4_s4', x: 1382, y: 665, amount: 95 },
      { id: 'm4_s5', x: 427, y: 209, amount: 100 },
      { id: 'm4_s6', x: 105, y: 203, amount: 110 },
    ],
    chests: [
      chest({ id: 'm4_c1', x: 190, y: 1090, label: 'Trailhead Cache', guardedBy: null, silver: 100, gold: 7, tome: 'updraft_gust' }),
      chest({ id: 'm4_c2', x: 1320, y: 250, label: 'Cliffhanger Crate', guardedBy: null, silver: 100, gold: 7, equip: 'wind_cloak' }),
      chest({ id: 'm4_c3', x: 1350, y: 1110, label: 'Alpha\'s Nest', guardedBy: 'm4_guardian_1', silver: 170, gold: 32, equip: 'chrono_compass', mats: { gale_plume: 5 } }),
    ],
    explorationBonus: { silver: 220, gold: 40, mats: { gale_plume: 6, aether_dust: 2 } },
    unlocksNext: 'map_5',
    unlockReward: { type: 'char', charId: 'sora', label: 'Unlocks Sora (Wind Crit Striker)' },
    teachingTip: 'Watch the Turn Timeline: Pushback delays enemies and Fire beats Wind. Save a Loadout for bosses and swap skills before each fight.',
  },

  // ═══ MAP 5 · Deepdelve Caverns ═══
  {
    id: 'map_5',
    index: 5,
    act: 1,
    name: 'Deepdelve Caverns',
    subtitle: 'Undermountain',
    element: 'earth',
    theme: 'cavern',
    recTier: 1,
    recLevel: '19–20 → T2 10',
    targetMins: '40–50m',
    width: 1800,
    height: 1300,
    spawn: { x: 476, y: 280 },
    town: { id: 'hub_5', name: 'Lanternrest', x: 290, y: 280, radius: 150 },
    biomes: [
      { id: 'cavern', name: 'Deepdelve Galleries', x: 0, y: 0, w: 1800, h: 1300 },
      { id: 'quarry', name: 'Miner\'s Cut', x: 1080, y: 0, w: 720, h: 480 },
      { id: 'river', name: 'Blindfish Run', x: 780, y: 520, w: 420, h: 780 },
    ],
    props: [
      { type: 'river', x: 900, y: 0, w: 110, h: 1300 },
      { type: 'bridge', x: 882, y: 236, w: 146, h: 88 },
      { type: 'bridge', x: 882, y: 936, w: 146, h: 88 },
      { type: 'road', x: 263, y: 253, w: 1094, h: 54 },
      { type: 'road', x: 263, y: 953, w: 1324, h: 54 },
      { type: 'road', x: 263, y: 253, w: 54, h: 754 },
      ...circles('crystal', [
        [1675, 901, 26], [1485, 901, 26], [1675, 1179, 26], [1485, 1179, 26], [368, 919, 21], [639, 835, 23],
        [212, 485, 22], [569, 349, 21], [593, 414, 23], [523, 369, 20], [1433, 489, 22], [788, 377, 24],
        [218, 811, 22], [698, 121, 22], [734, 67, 23], [717, 190, 22],
      ]),
      ...circles('rock', [
        [1530, 583, 28], [1556, 640, 28], [1530, 697, 28], [700, 806, 28], [778, 1118, 31], [732, 1072, 28],
        [449, 1195, 32], [537, 1215, 31], [477, 1125, 27], [161, 437, 31], [80, 421, 29], [1153, 398, 31],
        [1210, 361, 28], [841, 593, 32], [776, 622, 27], [1385, 535, 29], [1309, 494, 30], [782, 445, 28],
        [168, 776, 29], [145, 715, 28], [155, 843, 29], [646, 56, 27],
      ]),
      ...circles('tide_pool', [
        [1193, 875, 46], [1302, 846, 46],
      ]),
    ],
    enemySquads: [
      patrol('m5_patrol_1', 'Lantern Thieves', 'cavern', 640, 280, 1, 19, { stone_core: 3 }, [
        foe('Delve Bruiser', 'earth', 'front', 'brute', ['stone_bash', 'crag_breaker']),
        foe('Gravel Golem', 'earth', 'front', 'wall', ['stone_bash', 'bulwark_stance']),
        foe('Cave Imp', 'wind', 'back', 'swift', ['gale_slash']),
        foe('Tunnel Slinger', 'fire', 'back', 'caster', ['ember_bolt']),
        foe('Drip Mender', 'water', 'back', 'mender', ['tide_lance', 'spring_mend']),
      ]),
      patrol('m5_patrol_2', 'Gallery Crawlers', 'cavern', 290, 740, 1, 20, { stone_core: 3, tide_pearl: 2 }, [
        foe('Quartz Stalker', 'earth', 'front', 'striker', ['stone_bash']),
        foe('Quartz Hulk', 'earth', 'front', 'wall', ['stone_bash', 'quake_slam']),
        foe('Glow Wisp', 'wind', 'back', 'swift', ['gale_slash']),
        foe('Spore Caller', 'water', 'back', 'caster', ['tide_lance']),
        foe('Quarry Adept', 'earth', 'back', 'caster', ['stone_bash']),
      ]),
      patrol('m5_patrol_3', 'Blindfish Ambush', 'cavern', 660, 980, 2, 4, { stone_core: 3 }, [
        foe('Blind Colossus', 'water', 'front', 'wall', ['tide_lance', 'tidal_surge']),
        foe('Delve Lancer', 'earth', 'front', 'brute', ['stone_bash', 'crag_breaker']),
        foe('Cave Harrier', 'wind', 'back', 'swift', ['gale_slash', 'updraft_gust']),
        foe('Echo Caller', 'water', 'back', 'mender', ['tide_lance', 'spring_mend']),
        foe('Ember Miner Acolyte', 'fire', 'back', 'caster', ['ember_bolt']),
      ]),
      patrol('m5_patrol_4', 'Deepcut Foremen', 'quarry', 1300, 290, 2, 7, { stone_core: 3, gale_plume: 2 }, [
        foe('Foreman Bruiser', 'earth', 'front', 'brute', ['stone_bash', 'quake_slam']),
        foe('Ironstone Golem', 'earth', 'front', 'wall', ['stone_bash', 'bulwark_stance']),
        foe('Blast Slinger', 'fire', 'back', 'caster', ['ember_bolt', 'flame_sweep']),
        foe('Dust Harrier', 'wind', 'back', 'swift', ['gale_slash']),
        foe('Delve Priest', 'water', 'back', 'mender', ['tide_lance', 'soothing_rain']),
      ]),
      guardian('m5_guardian_1', 'Geode Tortoise', 'cavern', 1340, 640, 2, 8, { stone_core: 5, aether_dust: 1 }, [
        foe('Geode Tortoise', 'earth', 'front', 'guardian', ['stone_bash', 'quake_slam', 'bulwark_stance']),
        foe('Geode Golem', 'earth', 'front', 'wall', ['stone_bash']),
        foe('Crystal Acolyte', 'earth', 'back', 'caster', ['stone_bash', 'crag_breaker']),
        foe('Glint Wisp', 'wind', 'back', 'swift', ['gale_slash']),
      ], {
        guardsChest: 'm5_c4',
        mechanic: 'stone_shell',
        mechanicName: 'Geode Shell',
        mechanicTip: 'Its Shell shrugs off normal hits and regrows every 2 turns — Crag Breaker shatters it (4×) and Sora\'s Wind skills crack it (1.5×)!',
      }),
      boss('m5_boss_1', 'Deepdelve Colossus', 'cavern', 1580, 1040, 2, 10, { stone_core: 7, aether_dust: 2 }, [
        foe('Deepdelve Colossus', 'earth', 'front', 'boss', ['crag_breaker', 'quake_slam', 'stone_bash']),
        foe('Delve Sentinel', 'earth', 'front', 'wall', ['stone_bash', 'bulwark_stance']),
        foe('Deep Oracle', 'water', 'back', 'mender', ['tide_lance', 'spring_mend']),
        foe('Rubble Slinger', 'earth', 'back', 'caster', ['stone_bash']),
        foe('Cinder Slinger', 'fire', 'back', 'caster', ['ember_bolt']),
      ]),
    ],
    materialNodes: [
      { id: 'm5_n1', x: 468, y: 422, mat: 'stone_core', qty: 3 },
      { id: 'm5_n2', x: 119, y: 72, mat: 'stone_core', qty: 3 },
      { id: 'm5_n3', x: 666, y: 663, mat: 'ember_shard', qty: 3 },
      { id: 'm5_n4', x: 430, y: 898, mat: 'stone_core', qty: 4 },
      { id: 'm5_n5', x: 1116, y: 108, mat: 'stone_core', qty: 4 },
      { id: 'm5_n6', x: 657, y: 1223, mat: 'aether_dust', qty: 2 },
    ],
    silverCaches: [
      { id: 'm5_s1', x: 470, y: 120, amount: 75 },
      { id: 'm5_s2', x: 136, y: 601, amount: 90 },
      { id: 'm5_s3', x: 797, y: 89, amount: 100 },
      { id: 'm5_s4', x: 1075, y: 406, amount: 110 },
      { id: 'm5_s5', x: 1115, y: 719, amount: 120 },
      { id: 'm5_s6', x: 1694, y: 1108, amount: 130 },
    ],
    chests: [
      chest({ id: 'm5_c1', x: 130, y: 1150, label: 'Miner\'s Locker', guardedBy: null, silver: 120, gold: 8, tome: 'quake_slam' }),
      chest({ id: 'm5_c2', x: 1660, y: 170, label: 'Ore Cart', guardedBy: null, silver: 120, gold: 8, mats: { stone_core: 6, aether_dust: 2 } }),
      chest({ id: 'm5_c3', x: 1200, y: 1170, label: 'Flooded Crate', guardedBy: null, silver: 120, gold: 8, equip: 'stone_plate' }),
      chest({ id: 'm5_c4', x: 1480, y: 640, label: 'Geode Vault', guardedBy: 'm5_guardian_1', silver: 200, gold: 37, equip: 'faultline_maul', mats: { stone_core: 5 } }),
    ],
    explorationBonus: { silver: 260, gold: 45, mats: { stone_core: 6, aether_dust: 2 } },
    unlocksNext: 'map_6',
    unlockReward: { type: 'char', charId: 'tessa', label: 'Unlocks Tessa (Earth Guard-Breaker)' },
    teachingTip: 'Heroes at Lv.20 can Ascend to Tier 2. They restart at Lv.1, so keep them in the Back Row while they catch up. Every Ascension adds a permanent Global Bonus.',
  },

  // ═══ MAP 6 · Saltglass Shoals ═══
  {
    id: 'map_6',
    index: 6,
    act: 1,
    name: 'Saltglass Shoals',
    subtitle: 'Mirror Coast',
    element: 'water',
    theme: 'shoals',
    recTier: 2,
    recLevel: '10–25',
    targetMins: '45–55m',
    width: 1900,
    height: 1300,
    spawn: { x: 1414, y: 1040 },
    town: { id: 'hub_6', name: 'Saltglass Pier', x: 1600, y: 1040, radius: 150 },
    biomes: [
      { id: 'shoals', name: 'Saltglass Flats', x: 0, y: 0, w: 1900, h: 1300 },
      { id: 'trench', name: 'Drowned Shelf', x: 0, y: 0, w: 740, h: 600 },
      { id: 'river', name: 'Mirror Channel', x: 700, y: 640, w: 520, h: 660 },
    ],
    props: [
      { type: 'river', x: 830, y: 0, w: 130, h: 1300 },
      { type: 'bridge', x: 812, y: 356, w: 166, h: 88 },
      { type: 'bridge', x: 812, y: 996, w: 166, h: 88 },
      { type: 'road', x: 393, y: 1013, w: 1234, h: 54 },
      { type: 'road', x: 333, y: 373, w: 1034, h: 54 },
      { type: 'road', x: 1313, y: 373, w: 54, h: 694 },
      ...circles('tide_pool', [
        [425, 221, 44], [235, 221, 44], [425, 499, 44], [235, 499, 44], [1373, 270, 51], [1653, 694, 41],
        [274, 781, 43], [1210, 694, 47], [1484, 713, 49], [1165, 1180, 49], [1618, 225, 54], [593, 1188, 56],
      ]),
      ...circles('rock', [
        [1778, 234, 28], [1836, 259, 28], [1856, 318, 28], [412, 895, 32], [1637, 784, 31], [232, 672, 29],
        [1589, 90, 32], [214, 1215, 26], [87, 428, 29], [1047, 614, 28], [1117, 620, 30],
      ]),
      ...circles('crystal', [
        [1374, 188, 25], [420, 976, 24], [344, 955, 23], [1238, 794, 22], [1403, 811, 22], [1650, 55, 26],
        [239, 1270, 21], [66, 356, 25], [64, 295, 21],
      ]),
      ...circles('tree', [
        [1233, 1132, 27], [702, 1106, 26], [1022, 899, 24], [1098, 898, 25],
      ]),
    ],
    enemySquads: [
      patrol('m6_patrol_1', 'Glassfin Patrol', 'river', 1180, 1040, 2, 10, { tide_pearl: 3 }, [
        foe('Glassfin Knight', 'water', 'front', 'brute', ['tide_lance', 'riptide_pull']),
        foe('Salt Golem', 'earth', 'front', 'wall', ['stone_bash', 'bulwark_stance']),
        foe('Brine Sprite', 'water', 'back', 'caster', ['tide_lance']),
        foe('Gull Harrier', 'wind', 'back', 'swift', ['gale_slash']),
        foe('Pearl Mender', 'water', 'back', 'mender', ['tide_lance', 'spring_mend']),
      ]),
      patrol('m6_patrol_2', 'Mirror Mirages', 'shoals', 1340, 720, 2, 13, { tide_pearl: 3, ember_shard: 2 }, [
        foe('Mirage Stalker', 'water', 'front', 'striker', ['tide_lance']),
        foe('Mirage Lancer', 'water', 'front', 'brute', ['tide_lance', 'riptide_pull']),
        foe('Glint Imp', 'wind', 'back', 'swift', ['gale_slash', 'updraft_gust']),
        foe('Sunflash Acolyte', 'fire', 'back', 'caster', ['ember_bolt', 'flame_sweep']),
        foe('Salt Caller', 'water', 'back', 'caster', ['tide_lance', 'tidal_surge']),
      ]),
      patrol('m6_patrol_3', 'Channel Smugglers', 'shoals', 1090, 400, 2, 16, { tide_pearl: 3 }, [
        foe('Smuggler Bruiser', 'earth', 'front', 'brute', ['stone_bash', 'crag_breaker']),
        foe('Barge Colossus', 'water', 'front', 'wall', ['tide_lance', 'tidal_surge']),
        foe('Powder Slinger', 'fire', 'back', 'caster', ['ember_bolt', 'cinder_pierce']),
        foe('Signal Scout', 'wind', 'back', 'swift', ['gale_slash', 'tailwind_pulse']),
        foe('Tide Priest', 'water', 'back', 'mender', ['tide_lance', 'soothing_rain']),
      ]),
      patrol('m6_patrol_4', 'Drowned Choir', 'shoals', 500, 1040, 2, 19, { tide_pearl: 3, stone_core: 2 }, [
        foe('Drowned Knight', 'water', 'front', 'brute', ['tide_lance', 'riptide_pull']),
        foe('Barnacle Hulk', 'earth', 'front', 'wall', ['stone_bash', 'quake_slam']),
        foe('Choir Caller', 'water', 'back', 'caster', ['tide_lance', 'tidal_surge']),
        foe('Choir Chanter', 'water', 'back', 'mender', ['tide_lance', 'soothing_rain']),
        foe('Squall Sprite', 'wind', 'back', 'swift', ['gale_slash', 'updraft_gust']),
      ]),
      guardian('m6_guardian_1', 'Pearlback Matron', 'shoals', 1660, 420, 2, 22, { tide_pearl: 5, aether_dust: 1 }, [
        foe('Pearlback Matron', 'water', 'back', 'guardian', ['tide_lance', 'tidal_surge', 'soothing_rain']),
        foe('Pearl Bulwark', 'water', 'front', 'wall', ['tide_lance', 'bulwark_stance']),
        foe('Reef Bruiser', 'earth', 'front', 'brute', ['stone_bash', 'quake_slam']),
        foe('Pearl Adept', 'water', 'back', 'caster', ['tide_lance']),
      ], {
        guardsChest: 'm6_c4',
        mechanic: 'tide_mend',
        mechanicName: 'Pearl Mend',
        mechanicTip: 'Heals the whole squad every 2 turns — snipe the back row with Sora, Pyra and Pierce skills!',
      }),
      boss('m6_boss_1', 'Saltglass Siren', 'trench', 330, 360, 2, 25, { tide_pearl: 7, aether_dust: 2 }, [
        foe('Saltglass Siren', 'water', 'back', 'boss', ['tide_lance', 'tidal_surge', 'riptide_pull']),
        foe('Glass Sentinel', 'earth', 'front', 'wall', ['stone_bash', 'bulwark_stance']),
        foe('Siren Knight', 'water', 'front', 'brute', ['tide_lance', 'riptide_pull']),
        foe('Siren Chanter', 'water', 'back', 'mender', ['tide_lance', 'spring_mend']),
        foe('Gale Chanter', 'wind', 'back', 'caster', ['gale_slash', 'updraft_gust']),
      ]),
    ],
    materialNodes: [
      { id: 'm6_n1', x: 1659, y: 855, mat: 'tide_pearl', qty: 3 },
      { id: 'm6_n2', x: 1363, y: 1154, mat: 'tide_pearl', qty: 3 },
      { id: 'm6_n3', x: 764, y: 1204, mat: 'gale_plume', qty: 3 },
      { id: 'm6_n4', x: 1007, y: 160, mat: 'tide_pearl', qty: 4 },
      { id: 'm6_n5', x: 213, y: 881, mat: 'tide_pearl', qty: 4 },
      { id: 'm6_n6', x: 135, y: 543, mat: 'aether_dust', qty: 2 },
    ],
    silverCaches: [
      { id: 'm6_s1', x: 1803, y: 1203, amount: 95 },
      { id: 'm6_s2', x: 1282, y: 461, amount: 110 },
      { id: 'm6_s3', x: 1313, y: 151, amount: 120 },
      { id: 'm6_s4', x: 694, y: 218, amount: 130 },
      { id: 'm6_s5', x: 372, y: 129, amount: 150 },
      { id: 'm6_s6', x: 73, y: 86, amount: 160 },
    ],
    chests: [
      chest({ id: 'm6_c1', x: 150, y: 1170, label: 'Tideworn Trunk', guardedBy: null, silver: 150, gold: 9, tome: 'soothing_rain' }),
      chest({ id: 'm6_c2', x: 640, y: 720, label: 'Mirror Box', guardedBy: null, silver: 150, gold: 9, mats: { tide_pearl: 7, aether_dust: 3 } }),
      chest({ id: 'm6_c3', x: 1120, y: 770, label: 'Smuggler Stash', guardedBy: null, silver: 150, gold: 9, equip: 'tide_censer' }),
      chest({ id: 'm6_c4', x: 1780, y: 310, label: 'Matron\'s Pearl', guardedBy: 'm6_guardian_1', silver: 250, gold: 42, equip: 'aether_vestment', mats: { tide_pearl: 6 } }),
    ],
    explorationBonus: { silver: 310, gold: 50, mats: { tide_pearl: 7, aether_dust: 3 } },
    unlocksNext: 'map_7',
    unlockReward: { type: 'char', charId: 'kael', label: 'Unlocks Kael (Water Drain Vanguard)' },
    teachingTip: 'Bring both Earth heroes: Bram holds the front while Tessa breaks guards. Rotate a third hero in so your bench keeps pace.',
  },

  // ═══ MAP 7 · Ashrift Ridge ═══
  {
    id: 'map_7',
    index: 7,
    act: 1,
    name: 'Ashrift Ridge',
    subtitle: 'Broken Lava Shelf',
    element: 'fire',
    theme: 'ember',
    recTier: 2,
    recLevel: '18–32',
    targetMins: '45–60m',
    width: 1900,
    height: 1340,
    spawn: { x: 506, y: 1060 },
    town: { id: 'hub_7', name: 'Ashrift Bunker', x: 320, y: 1060, radius: 150 },
    biomes: [
      { id: 'ember', name: 'Ashrift Shelf', x: 0, y: 0, w: 1900, h: 1340 },
      { id: 'caldera', name: 'Tyrant\'s Rim', x: 1200, y: 0, w: 700, h: 660 },
      { id: 'steppe', name: 'Burnt Verge', x: 0, y: 820, w: 660, h: 520 },
    ],
    props: [
      { type: 'road', x: 293, y: 1033, w: 914, h: 54 },
      { type: 'road', x: 533, y: 393, w: 1094, h: 54 },
      { type: 'road', x: 1153, y: 393, w: 54, h: 694 },
      ...circles('lava_pool', [
        [1735, 221, 44], [1545, 221, 44], [1735, 499, 44], [1115, 1147, 48], [1034, 1227, 43], [1543, 534, 46],
        [1202, 236, 54], [1279, 1125, 50], [1406, 1122, 55],
      ]),
      ...circles('rock', [
        [76, 307, 28], [88, 246, 28], [142, 214, 28], [1853, 39, 27], [557, 1144, 26], [341, 277, 29],
        [261, 287, 27], [332, 187, 31], [1488, 602, 27], [1596, 608, 30], [517, 62, 27], [473, 113, 29],
        [566, 115, 29], [1012, 106, 26], [1064, 164, 31], [1078, 59, 27], [1295, 821, 27], [1263, 741, 29],
        [819, 1253, 28], [890, 1280, 31], [1140, 343, 29], [225, 750, 32], [236, 672, 32], [926, 523, 28],
        [993, 560, 28],
      ]),
      ...circles('pillar', [
        [1778, 64, 25], [1720, 45, 25],
      ]),
      ...circles('tree', [
        [590, 1211, 27],
      ]),
    ],
    enemySquads: [
      patrol('m7_patrol_1', 'Slag Walkers', 'ember', 760, 1060, 2, 18, { ember_shard: 3 }, [
        foe('Slag Golem', 'earth', 'front', 'wall', ['stone_bash', 'quake_slam']),
        foe('Ash Lancer', 'fire', 'front', 'brute', ['ember_bolt', 'cinder_pierce']),
        foe('Cinder Imp', 'fire', 'back', 'swift', ['ember_bolt']),
        foe('Pyre Weaver', 'fire', 'back', 'caster', ['ember_bolt', 'flame_sweep']),
        foe('Smoke Priest', 'water', 'back', 'mender', ['tide_lance', 'spring_mend']),
      ]),
      patrol('m7_patrol_2', 'Rift Hounds', 'ember', 1180, 940, 2, 21, { ember_shard: 3, gale_plume: 2 }, [
        foe('Rift Hound', 'fire', 'front', 'striker', ['ember_bolt', 'searing_brand']),
        foe('Rift Wolf', 'fire', 'front', 'striker', ['ember_bolt', 'searing_brand']),
        foe('Heat Wisp', 'wind', 'back', 'swift', ['gale_slash', 'updraft_gust']),
        foe('Coal Slinger', 'fire', 'back', 'caster', ['ember_bolt']),
        foe('Coal Chanter', 'fire', 'back', 'mender', ['ember_bolt', 'hearth_ward']),
      ]),
      patrol('m7_patrol_3', 'Obsidian Miners', 'ember', 1180, 590, 2, 25, { ember_shard: 3 }, [
        foe('Obsidian Hulk', 'earth', 'front', 'wall', ['stone_bash', 'bulwark_stance']),
        foe('Basalt Bruiser', 'earth', 'front', 'brute', ['stone_bash', 'crag_breaker']),
        foe('Fuse Slinger', 'fire', 'back', 'caster', ['ember_bolt', 'flame_sweep']),
        foe('Ash Harrier', 'wind', 'back', 'swift', ['gale_slash', 'cyclone_rend']),
        foe('Steam Adept', 'water', 'back', 'mender', ['tide_lance', 'soothing_rain']),
      ]),
      patrol('m7_patrol_4', 'Ashen Vanguard', 'ember', 700, 420, 2, 28, { ember_shard: 3, tide_pearl: 2 }, [
        foe('Ashen Knight', 'fire', 'front', 'brute', ['ember_bolt', 'searing_brand']),
        foe('Basalt Juggernaut', 'earth', 'front', 'wall', ['stone_bash', 'quake_slam']),
        foe('Ashen Arcanist', 'fire', 'back', 'caster', ['ember_bolt', 'flame_sweep']),
        foe('Ashen Scout', 'wind', 'back', 'swift', ['gale_slash', 'cyclone_rend']),
        foe('Ashen Priest', 'fire', 'back', 'mender', ['ember_bolt', 'hearth_ward']),
      ]),
      guardian('m7_guardian_1', 'Magmahide Salamander', 'ember', 290, 390, 2, 30, { ember_shard: 5, aether_dust: 2 }, [
        foe('Magmahide Salamander', 'fire', 'front', 'guardian', ['searing_brand', 'flame_sweep', 'ember_bolt']),
        foe('Magma Golem', 'earth', 'front', 'wall', ['stone_bash', 'bulwark_stance']),
        foe('Brood Weaver', 'fire', 'back', 'caster', ['ember_bolt', 'cinder_pierce']),
        foe('Brood Imp', 'fire', 'back', 'swift', ['ember_bolt']),
      ], {
        guardsChest: 'm7_c4',
        mechanic: 'ember_thorns',
        mechanicName: 'Magma Hide',
        mechanicTip: 'Burns anyone who touches it — Tide Lance and other ranged Water skills are safe and hit Weakness!',
      }),
      boss('m7_boss_1', 'Ashrift Tyrant', 'caldera', 1640, 360, 2, 32, { ember_shard: 7, aether_dust: 3 }, [
        foe('Ashrift Tyrant', 'fire', 'front', 'boss', ['flame_sweep', 'cinder_pierce', 'searing_brand']),
        foe('Tyrant Bulwark', 'earth', 'front', 'wall', ['stone_bash', 'bulwark_stance']),
        foe('Tyrant Weaver', 'fire', 'back', 'caster', ['ember_bolt', 'flame_sweep']),
        foe('Tyrant Priest', 'fire', 'back', 'mender', ['ember_bolt', 'hearth_ward']),
        foe('Rift Oracle', 'wind', 'back', 'caster', ['gale_slash', 'updraft_gust']),
      ]),
    ],
    materialNodes: [
      { id: 'm7_n1', x: 164, y: 1163, mat: 'ember_shard', qty: 3 },
      { id: 'm7_n2', x: 130, y: 604, mat: 'ember_shard', qty: 3 },
      { id: 'm7_n3', x: 422, y: 440, mat: 'stone_core', qty: 3 },
      { id: 'm7_n4', x: 1170, y: 1232, mat: 'ember_shard', qty: 4 },
      { id: 'm7_n5', x: 1408, y: 632, mat: 'ember_shard', qty: 4 },
      { id: 'm7_n6', x: 1660, y: 812, mat: 'aether_dust', qty: 2 },
    ],
    silverCaches: [
      { id: 'm7_s1', x: 663, y: 1250, amount: 110 },
      { id: 'm7_s2', x: 813, y: 794, amount: 130 },
      { id: 'm7_s3', x: 822, y: 515, amount: 150 },
      { id: 'm7_s4', x: 529, y: 197, amount: 160 },
      { id: 'm7_s5', x: 1349, y: 306, amount: 180 },
      { id: 'm7_s6', x: 1568, y: 116, amount: 200 },
      { id: 'm7_s7', x: 1803, y: 415, amount: 210 },
    ],
    chests: [
      chest({ id: 'm7_c1', x: 1690, y: 1130, label: 'Heatproof Locker', guardedBy: null, silver: 180, gold: 10, tome: 'cinder_pierce' }),
      chest({ id: 'm7_c2', x: 980, y: 170, label: 'Ashfall Coffer', guardedBy: null, silver: 180, gold: 10, mats: { ember_shard: 7, aether_dust: 3 } }),
      chest({ id: 'm7_c3', x: 440, y: 740, label: 'Bunker Reserve', guardedBy: null, silver: 180, gold: 10, equip: 'ember_staff' }),
      chest({ id: 'm7_c4', x: 150, y: 290, label: 'Salamander Clutch', guardedBy: 'm7_guardian_1', silver: 300, gold: 47, equip: 'cinder_mantle', mats: { ember_shard: 6 } }),
    ],
    explorationBonus: { silver: 380, gold: 55, mats: { ember_shard: 7, aether_dust: 3 } },
    unlocksNext: 'map_8',
    unlockReward: { type: 'char', charId: 'ignis', label: 'Unlocks Ignis (Fire Row Sweeper)' },
    teachingTip: 'Fire hits hard but folds to Water. Nori and Kael carry here, and Cleanse removes Burn before it stacks up.',
  },

  // ═══ MAP 8 · Windspire Crags ═══
  {
    id: 'map_8',
    index: 8,
    act: 1,
    name: 'Windspire Crags',
    subtitle: 'Sky-Ridge Ascent',
    element: 'wind',
    theme: 'crags',
    recTier: 2,
    recLevel: '25–38',
    targetMins: '50–60m',
    width: 1560,
    height: 1680,
    spawn: { x: 486, y: 1400 },
    town: { id: 'hub_8', name: 'Windspire Refuge', x: 300, y: 1400, radius: 150 },
    biomes: [
      { id: 'crags', name: 'Windspire Ledges', x: 0, y: 0, w: 1560, h: 1680 },
      { id: 'gale', name: 'Refuge Terrace', x: 0, y: 1180, w: 1560, h: 500 },
      { id: 'ruins', name: 'Old Observatory', x: 880, y: 0, w: 680, h: 380 },
    ],
    props: [
      { type: 'road', x: 273, y: 1373, w: 934, h: 54 },
      { type: 'road', x: 353, y: 953, w: 854, h: 54 },
      { type: 'road', x: 353, y: 513, w: 904, h: 54 },
      { type: 'road', x: 1153, y: 953, w: 54, h: 474 },
      { type: 'road', x: 353, y: 513, w: 54, h: 494 },
      ...circles('wind_spire', [
        [1345, 331, 26], [1155, 331, 26], [1345, 609, 26], [1155, 609, 26], [637, 230, 24], [867, 1045, 25],
        [640, 631, 26], [1517, 742, 27], [118, 1076, 26], [173, 863, 27], [1408, 962, 25],
      ]),
      ...circles('rock', [
        [86, 177, 28], [98, 116, 28], [152, 84, 28], [580, 169, 29], [297, 1165, 31], [226, 1174, 30],
        [832, 1118, 27], [1397, 1190, 31], [671, 687, 28], [558, 666, 29], [1498, 657, 27], [1407, 664, 30],
        [75, 1013, 30], [55, 932, 31], [152, 973, 29], [150, 787, 31], [1334, 992, 30], [1359, 920, 27],
        [1287, 1064, 29], [219, 569, 27], [227, 491, 29],
      ]),
      ...circles('tree', [
        [1311, 1185, 24], [1431, 1470, 25], [1353, 1499, 25], [998, 1333, 26], [953, 1281, 26], [1044, 1283, 26],
      ]),
      ...circles('crystal', [
        [1250, 187, 22], [1203, 237, 25],
      ]),
      ...circles('pillar', [
        [1283, 127, 25], [1309, 221, 26],
      ]),
    ],
    enemySquads: [
      patrol('m8_patrol_1', 'Ledge Raiders', 'gale', 790, 1400, 2, 25, { gale_plume: 4 }, [
        foe('Ledge Knight', 'wind', 'front', 'brute', ['gale_slash', 'updraft_gust']),
        foe('Ledge Golem', 'earth', 'front', 'wall', ['stone_bash', 'bulwark_stance']),
        foe('Ledge Harrier', 'wind', 'back', 'swift', ['gale_slash', 'razor_feint']),
        foe('Kite Slinger', 'fire', 'back', 'caster', ['ember_bolt']),
        foe('Cloud Mender', 'water', 'back', 'mender', ['tide_lance', 'spring_mend']),
      ]),
      patrol('m8_patrol_2', 'Updraft Dancers', 'crags', 1180, 1150, 2, 28, { gale_plume: 4, stone_core: 2 }, [
        foe('Updraft Lancer', 'wind', 'front', 'brute', ['gale_slash', 'updraft_gust']),
        foe('Gale Wolf', 'wind', 'front', 'striker', ['gale_slash', 'razor_feint']),
        foe('Skywing Dancer', 'wind', 'back', 'swift', ['gale_slash', 'cyclone_rend']),
        foe('Zephyr Caller', 'wind', 'back', 'caster', ['gale_slash', 'tailwind_pulse']),
        foe('Rain Priest', 'water', 'back', 'mender', ['tide_lance', 'soothing_rain']),
      ]),
      patrol('m8_patrol_3', 'Stonewind Order', 'crags', 740, 980, 2, 31, { gale_plume: 4 }, [
        foe('Order Sentinel', 'earth', 'front', 'wall', ['stone_bash', 'bulwark_stance']),
        foe('Order Knight', 'wind', 'front', 'brute', ['gale_slash', 'updraft_gust']),
        foe('Order Arcanist', 'fire', 'back', 'caster', ['ember_bolt', 'flame_sweep']),
        foe('Order Scout', 'wind', 'back', 'swift', ['gale_slash', 'razor_feint']),
        foe('Order Oracle', 'wind', 'back', 'caster', ['gale_slash', 'zephyr_veil']),
      ]),
      patrol('m8_patrol_4', 'Observatory Echoes', 'crags', 380, 740, 2, 34, { gale_plume: 4, ember_shard: 2 }, [
        foe('Echo Knight', 'aether', 'front', 'brute', ['aether_pulse', 'aether_lance']),
        foe('Echo Bastion', 'earth', 'front', 'wall', ['stone_bash', 'earthen_aegis']),
        foe('Echo Wisp', 'wind', 'back', 'swift', ['gale_slash', 'cyclone_rend']),
        foe('Echo Scribe', 'fire', 'back', 'caster', ['ember_bolt', 'cinder_pierce']),
        foe('Echo Chanter', 'water', 'back', 'mender', ['tide_lance', 'soothing_rain']),
      ]),
      guardian('m8_guardian_1', 'Cloudreaver Hawk', 'crags', 300, 260, 2, 36, { gale_plume: 6, aether_dust: 2 }, [
        foe('Cloudreaver Hawk', 'wind', 'back', 'guardian', ['cyclone_rend', 'razor_feint', 'updraft_gust']),
        foe('Reaver Lancer', 'wind', 'front', 'brute', ['gale_slash', 'updraft_gust']),
        foe('Reaver Wolf', 'wind', 'front', 'striker', ['gale_slash', 'razor_feint']),
        foe('Reaver Harrier', 'wind', 'back', 'swift', ['gale_slash', 'cyclone_rend']),
      ], {
        guardsChest: 'm8_c4',
        mechanic: 'gale_tempo',
        mechanicName: 'Skyrend Tempo',
        mechanicTip: 'Gains Speed and Crit every cycle — Taunt early, delay it with Pushback and burn it down with Ignis!',
      }),
      boss('m8_boss_1', 'Windspire Sovereign', 'crags', 1250, 470, 2, 38, { gale_plume: 8, aether_dust: 3, prism_core: 1 }, [
        foe('Windspire Sovereign', 'wind', 'back', 'boss', ['cyclone_rend', 'updraft_gust', 'gale_slash']),
        foe('Spire Sentinel', 'earth', 'front', 'wall', ['stone_bash', 'bulwark_stance']),
        foe('Spire Knight', 'wind', 'front', 'brute', ['gale_slash', 'razor_feint']),
        foe('Spire Arcanist', 'fire', 'back', 'caster', ['ember_bolt', 'flame_sweep']),
        foe('Spire Herald', 'wind', 'back', 'caster', ['gale_slash', 'tailwind_pulse']),
      ]),
    ],
    materialNodes: [
      { id: 'm8_n1', x: 166, y: 1209, mat: 'gale_plume', qty: 3 },
      { id: 'm8_n2', x: 496, y: 1545, mat: 'gale_plume', qty: 3 },
      { id: 'm8_n3', x: 310, y: 944, mat: 'tide_pearl', qty: 3 },
      { id: 'm8_n4', x: 1068, y: 1347, mat: 'gale_plume', qty: 4 },
      { id: 'm8_n5', x: 162, y: 513, mat: 'gale_plume', qty: 4 },
      { id: 'm8_n6', x: 1423, y: 1116, mat: 'tide_pearl', qty: 3 },
      { id: 'm8_n7', x: 1391, y: 461, mat: 'aether_dust', qty: 3 },
    ],
    silverCaches: [
      { id: 'm8_s1', x: 151, y: 1581, amount: 140 },
      { id: 'm8_s2', x: 677, y: 1200, amount: 160 },
      { id: 'm8_s3', x: 508, y: 712, amount: 180 },
      { id: 'm8_s4', x: 875, y: 846, amount: 200 },
      { id: 'm8_s5', x: 519, y: 448, amount: 220 },
      { id: 'm8_s6', x: 1046, y: 244, amount: 240 },
      { id: 'm8_s7', x: 1413, y: 172, amount: 260 },
    ],
    chests: [
      chest({ id: 'm8_c1', x: 1410, y: 1550, label: 'Refuge Strongbox', guardedBy: null, silver: 220, gold: 11, tome: 'cyclone_rend' }),
      chest({ id: 'm8_c2', x: 1410, y: 770, label: 'Weather Station', guardedBy: null, silver: 220, gold: 11, mats: { gale_plume: 8, aether_dust: 3 } }),
      chest({ id: 'm8_c3', x: 740, y: 220, label: 'Star Chart Case', guardedBy: null, silver: 220, gold: 11, equip: 'gale_daggers' }),
      chest({ id: 'm8_c4', x: 160, y: 160, label: 'Hawk\'s Eyrie', guardedBy: 'm8_guardian_1', silver: 360, gold: 52, equip: 'tempest_fangs', mats: { prism_core: 2 } }),
    ],
    explorationBonus: { silver: 450, gold: 60, mats: { gale_plume: 8, aether_dust: 3 } },
    unlocksNext: 'map_9',
    unlockReward: { type: 'char', charId: 'zeph', label: 'Unlocks Zeph (Wind Tempo Support)' },
    teachingTip: 'Speed decides everything up here. Slow, push back or out-tank the snipers, and use Ignis to sweep rows for Weakness.',
  },

  // ═══ MAP 9 · Glasslight Fault ═══
  {
    id: 'map_9',
    index: 9,
    act: 1,
    name: 'Glasslight Fault',
    subtitle: 'Fractured Crystal Rift',
    element: 'prism',
    theme: 'prism',
    recTier: 2,
    recLevel: '30–40',
    targetMins: '60–75m',
    width: 2000,
    height: 1400,
    spawn: { x: 446, y: 700 },
    town: { id: 'hub_9', name: 'Faultwatch', x: 260, y: 700, radius: 150 },
    biomes: [
      { id: 'prism', name: 'Glasslight Fields', x: 0, y: 0, w: 2000, h: 1400 },
      { id: 'ruins', name: 'Faultwatch Ruins', x: 0, y: 340, w: 580, h: 720 },
      { id: 'sanctum', name: 'Sovereign\'s Mirror', x: 1500, y: 440, w: 500, h: 520 },
    ],
    props: [
      { type: 'road', x: 233, y: 673, w: 1514, h: 54 },
      { type: 'road', x: 933, y: 303, w: 54, h: 814 },
      ...circles('crystal', [
        [1855, 561, 26], [1665, 561, 26], [1855, 839, 26], [1665, 839, 26], [1153, 425, 22], [829, 1198, 21],
        [760, 1243, 24], [1845, 1184, 20], [761, 368, 26], [834, 367, 22], [93, 944, 24], [363, 857, 24],
        [309, 900, 22], [1029, 296, 20], [1078, 353, 24], [1191, 1211, 23], [1284, 1280, 21], [1468, 78, 21],
        [1421, 132, 23], [1530, 40, 22], [68, 1353, 24],
      ]),
      ...circles('rock', [
        [1806, 76, 28], [1856, 113, 28], [1862, 175, 28], [611, 474, 29], [1203, 465, 27], [855, 1279, 27],
        [1904, 1200, 27], [1079, 944, 29], [1109, 999, 26], [441, 821, 27], [1268, 1211, 31], [1271, 1134, 32],
        [1336, 276, 29], [1344, 194, 28], [1532, 1151, 29], [1537, 1228, 28], [1602, 1198, 30], [1394, 45, 30],
        [119, 1312, 28],
      ]),
      ...circles('pillar', [
        [561, 542, 25], [609, 572, 24], [98, 1003, 25], [176, 990, 26], [362, 933, 25],
      ]),
    ],
    enemySquads: [
      patrol('m9_patrol_1', 'Glass Stalkers', 'prism', 690, 700, 2, 30, { prism_core: 1, aether_dust: 1, stone_core: 4 }, [
        foe('Prism Stalker', 'prism', 'front', 'striker', ['prism_dart']),
        foe('Shard Golem', 'earth', 'front', 'wall', ['stone_bash', 'bulwark_stance']),
        foe('Glass Harrier', 'wind', 'back', 'swift', ['gale_slash', 'cyclone_rend']),
        foe('Ray Slinger', 'fire', 'back', 'caster', ['ember_bolt', 'cinder_pierce']),
        foe('Lens Mender', 'water', 'back', 'mender', ['tide_lance', 'soothing_rain']),
      ]),
      patrol('m9_patrol_2', 'Refracted Knights', 'prism', 960, 370, 2, 32, { prism_core: 1, aether_dust: 1, tide_pearl: 4 }, [
        foe('Refracted Knight', 'prism', 'front', 'brute', ['prism_dart', 'refraction_beam']),
        foe('Refracted Bastion', 'earth', 'front', 'wall', ['stone_bash', 'quake_slam']),
        foe('Tide Scribe', 'water', 'back', 'caster', ['tide_lance', 'tidal_surge']),
        foe('Flame Scribe', 'fire', 'back', 'caster', ['ember_bolt', 'flame_sweep']),
        foe('Gale Scribe', 'wind', 'back', 'swift', ['gale_slash', 'updraft_gust']),
      ]),
      patrol('m9_patrol_3', 'Fault Crawlers', 'prism', 960, 1050, 2, 35, { prism_core: 1, aether_dust: 1, ember_shard: 4 }, [
        foe('Fault Reaver', 'prism', 'front', 'striker', ['prism_dart', 'refraction_beam']),
        foe('Fault Hulk', 'earth', 'front', 'wall', ['stone_bash', 'crag_breaker']),
        foe('Fault Wisp', 'prism', 'back', 'swift', ['prism_dart']),
        foe('Fault Caller', 'water', 'back', 'mender', ['tide_lance', 'spring_mend']),
        foe('Fault Arcanist', 'fire', 'back', 'caster', ['ember_bolt', 'flame_sweep']),
      ]),
      patrol('m9_patrol_4', 'Mirror Court', 'prism', 1330, 700, 2, 37, { prism_core: 1, aether_dust: 1, gale_plume: 4 }, [
        foe('Mirror Knight', 'aether', 'front', 'brute', ['aether_pulse', 'aether_lance']),
        foe('Mirror Sentinel', 'earth', 'front', 'wall', ['stone_bash', 'earthen_aegis']),
        foe('Mirror Oracle', 'prism', 'back', 'caster', ['prism_dart', 'refraction_beam']),
        foe('Mirror Scout', 'wind', 'back', 'swift', ['gale_slash', 'razor_feint']),
        foe('Mirror Priest', 'water', 'back', 'mender', ['tide_lance', 'soothing_rain']),
      ]),
      guardian('m9_guardian_1', 'Kaleidoscope Chimera', 'prism', 1630, 240, 2, 39, { prism_core: 2, aether_dust: 2 }, [
        foe('Kaleidoscope Chimera', 'prism', 'front', 'guardian', ['prism_dart', 'refraction_beam', 'prismatic_nova']),
        foe('Chimera Guard', 'earth', 'front', 'wall', ['stone_bash', 'bulwark_stance']),
        foe('Chimera Weaver', 'water', 'back', 'caster', ['tide_lance', 'tidal_surge']),
        foe('Chimera Imp', 'fire', 'back', 'swift', ['ember_bolt']),
      ], {
        guardsChest: 'm9_c4',
        mechanic: 'prism_shift',
        mechanicName: 'Prism Shift',
        mechanicTip: 'Changes element every 2 turns — carry all four elements and check its color before you swing!',
      }),
      boss('m9_boss_1', 'The Shattered Sovereign', 'sanctum', 1760, 700, 2, 40, { prism_core: 2, aether_dust: 3 }, [
        foe('Shattered Sovereign', 'prism', 'back', 'boss', ['prism_dart', 'refraction_beam', 'prismatic_nova']),
        foe('Sovereign Bulwark', 'earth', 'front', 'wall', ['stone_bash', 'bulwark_stance']),
        foe('Aether Sentinel', 'aether', 'front', 'brute', ['aether_pulse', 'null_barrier']),
        foe('Tide Weaver', 'water', 'back', 'mender', ['tide_lance', 'soothing_rain']),
        foe('Ember Herald', 'fire', 'back', 'caster', ['ember_bolt', 'flame_sweep']),
      ]),
    ],
    materialNodes: [
      { id: 'm9_n1', x: 139, y: 891, mat: 'prism_core', qty: 2 },
      { id: 'm9_n2', x: 746, y: 533, mat: 'tide_pearl', qty: 4 },
      { id: 'm9_n3', x: 779, y: 922, mat: 'prism_core', qty: 2 },
      { id: 'm9_n4', x: 914, y: 1250, mat: 'stone_core', qty: 4 },
      { id: 'm9_n5', x: 1226, y: 1024, mat: 'prism_core', qty: 2 },
      { id: 'm9_n6', x: 1501, y: 811, mat: 'gale_plume', qty: 4 },
      { id: 'm9_n7', x: 1803, y: 923, mat: 'prism_core', qty: 1 },
    ],
    silverCaches: [
      { id: 'm9_s1', x: 76, y: 550, amount: 170 },
      { id: 'm9_s2', x: 71, y: 1227, amount: 190 },
      { id: 'm9_s3', x: 886, y: 126, amount: 210 },
      { id: 'm9_s4', x: 1148, y: 608, amount: 240 },
      { id: 'm9_s5', x: 1194, y: 251, amount: 260 },
      { id: 'm9_s6', x: 1589, y: 456, amount: 290 },
      { id: 'm9_s7', x: 1904, y: 501, amount: 310 },
    ],
    chests: [
      chest({ id: 'm9_c1', x: 330, y: 210, label: 'Survey Case', guardedBy: null, silver: 260, gold: 12, tome: 'refraction_beam' }),
      chest({ id: 'm9_c2', x: 1710, y: 1240, label: 'Shattered Reliquary', guardedBy: null, silver: 260, gold: 12, mats: { aether_dust: 6, prism_core: 3 } }),
      chest({ id: 'm9_c3', x: 520, y: 1230, label: 'Faultline Drop', guardedBy: null, silver: 260, gold: 12, equip: 'catalyst_ring' }),
      chest({ id: 'm9_c4', x: 1790, y: 150, label: 'Kaleidoscope Vault', guardedBy: 'm9_guardian_1', silver: 450, gold: 57, equip: 'glasslight_rod', mats: { prism_core: 2 } }),
    ],
    explorationBonus: { silver: 550, gold: 65, mats: { prism_core: 3, aether_dust: 4 } },
    unlocksNext: 'map_10',
    unlockReward: { type: 'char', charId: 'vex', label: 'Unlocks Vex (Prism Carry)' },
    teachingTip: 'Prism deals and takes 1.5× against every core element. Prime first, then trigger Reactions to interrupt the Sovereign\'s charge. Lyra is the safest anchor.',
  },

  // ═══ MAP 10 · The Concord Gate ═══
  {
    id: 'map_10',
    index: 10,
    act: 1,
    name: 'The Concord Gate',
    subtitle: 'Act I Finale',
    element: 'aether',
    theme: 'sanctum',
    recTier: 2,
    recLevel: '34–40',
    targetMins: '60–90m',
    width: 1900,
    height: 1500,
    spawn: { x: 950, y: 1075 },
    town: { id: 'hub_10', name: 'Concord Vigil', x: 950, y: 1290, radius: 180 },
    biomes: [
      { id: 'sanctum', name: 'Concord Plaza', x: 0, y: 0, w: 1900, h: 1500 },
      { id: 'gale', name: 'Gate of Wind', x: 0, y: 0, w: 580, h: 580 },
      { id: 'ember', name: 'Gate of Fire', x: 1320, y: 0, w: 580, h: 580 },
      { id: 'shoals', name: 'Gate of Water', x: 0, y: 920, w: 580, h: 580 },
      { id: 'cavern', name: 'Gate of Earth', x: 1320, y: 920, w: 580, h: 580 },
    ],
    props: [
      { type: 'road', x: 293, y: 723, w: 1314, h: 54 },
      { type: 'road', x: 923, y: 273, w: 54, h: 1044 },
      ...circles('pillar', [
        [1045, 111, 26], [855, 111, 26], [1045, 389, 26], [855, 389, 26], [1669, 888, 24], [136, 877, 26],
        [161, 810, 26], [204, 854, 25], [1280, 910, 25], [587, 851, 26], [512, 846, 25],
      ]),
      ...circles('rock', [
        [1740, 109, 28], [1795, 138, 28], [1810, 199, 28], [1389, 221, 31], [279, 1384, 26], [374, 1372, 31],
        [326, 1306, 31], [1546, 165, 27], [1663, 1180, 30], [1591, 1191, 30],
      ]),
      ...circles('crystal', [
        [1667, 818, 23], [1141, 1298, 24], [1183, 1243, 25], [1189, 1321, 21], [1320, 971, 26], [1486, 1282, 21],
        [1560, 1302, 22], [1138, 831, 23], [1139, 896, 23], [1196, 868, 25], [1619, 1111, 21], [546, 891, 24],
      ]),
      ...circles('wind_spire', [
        [520, 554, 27], [562, 509, 26], [122, 124, 27],
      ]),
      ...circles('tree', [
        [467, 515, 28], [80, 69, 25],
      ]),
      ...circles('lava_pool', [
        [1409, 310, 54], [1587, 92, 43], [1491, 77, 44], [1579, 436, 44], [1614, 531, 43],
      ]),
    ],
    enemySquads: [
      patrol('m10_patrol_1', 'Vigil of Tides', 'sanctum', 950, 930, 2, 34, { stone_core: 5, aether_dust: 2 }, [
        foe('Vigil Colossus', 'water', 'front', 'wall', ['tide_lance', 'tidal_surge']),
        foe('Vigil Lancer', 'water', 'front', 'brute', ['tide_lance', 'riptide_pull']),
        foe('Vigil Adept', 'water', 'back', 'mender', ['tide_lance', 'soothing_rain']),
        foe('Storm Scribe', 'wind', 'back', 'swift', ['gale_slash', 'cyclone_rend']),
        foe('Vigil Oracle', 'aether', 'back', 'caster', ['aether_pulse', 'aether_lance']),
      ]),
      patrol('m10_patrol_2', 'Vigil of Gales', 'sanctum', 340, 750, 2, 36, { tide_pearl: 5, aether_dust: 2 }, [
        foe('Vigil Knight', 'wind', 'front', 'brute', ['gale_slash', 'updraft_gust']),
        foe('Vigil Sentinel', 'earth', 'front', 'wall', ['stone_bash', 'bulwark_stance']),
        foe('Vigil Skywing', 'wind', 'back', 'swift', ['gale_slash', 'razor_feint']),
        foe('Flame Herald', 'fire', 'back', 'caster', ['ember_bolt', 'flame_sweep']),
        foe('Vigil Chanter', 'aether', 'back', 'mender', ['aether_pulse', 'harmonic_surge']),
      ]),
      patrol('m10_patrol_3', 'Vigil of Embers', 'sanctum', 1560, 750, 2, 38, { ember_shard: 5, aether_dust: 2 }, [
        foe('Solar Knight', 'fire', 'front', 'brute', ['ember_bolt', 'searing_brand']),
        foe('Vigil Juggernaut', 'earth', 'front', 'wall', ['stone_bash', 'quake_slam']),
        foe('Vigil Arcanist', 'fire', 'back', 'caster', ['ember_bolt', 'flame_sweep']),
        foe('Vigil Scout', 'wind', 'back', 'swift', ['gale_slash', 'cyclone_rend']),
        foe('Vigil Priest', 'fire', 'back', 'mender', ['ember_bolt', 'hearth_ward']),
      ]),
      patrol('m10_patrol_4', 'Concord Honor Guard', 'sanctum', 950, 560, 2, 40, { gale_plume: 5, aether_dust: 2 }, [
        foe('Honor Bastion', 'aether', 'front', 'wall', ['aether_pulse', 'null_barrier']),
        foe('Honor Bruiser', 'earth', 'front', 'brute', ['stone_bash', 'crag_breaker']),
        foe('Honor Archon', 'prism', 'back', 'caster', ['prism_dart', 'refraction_beam']),
        foe('Honor Mender', 'water', 'back', 'mender', ['tide_lance', 'soothing_rain']),
        foe('Honor Harrier', 'wind', 'back', 'swift', ['gale_slash', 'cyclone_rend']),
      ]),
      guardian('m10_guardian_1', 'Fourfold Sentinel', 'ember', 1600, 290, 2, 40, { tide_pearl: 6, aether_dust: 2 }, [
        foe('Fourfold Sentinel', 'prism', 'front', 'guardian', ['refraction_beam', 'quake_slam', 'prism_dart']),
        foe('Tide Aspect Guard', 'water', 'front', 'wall', ['tide_lance', 'tidal_surge']),
        foe('Flame Aspect Weaver', 'fire', 'back', 'caster', ['ember_bolt', 'flame_sweep']),
        foe('Gale Aspect Scout', 'wind', 'back', 'swift', ['gale_slash', 'cyclone_rend']),
      ], {
        guardsChest: 'm10_c4',
        mechanic: 'prism_shift',
        mechanicName: 'Fourfold Shift',
        mechanicTip: 'Cycles through all four elements — hold your big skills until its color is weak to them!',
      }),
      boss('m10_boss_1', 'The Concord Arbiter', 'sanctum', 950, 250, 2, 40, { tide_pearl: 8, aether_dust: 3, prism_core: 1 }, [
        foe('Concord Arbiter', 'aether', 'front', 'boss', ['aether_lance', 'astral_judgment', 'aether_pulse']),
        foe('Arbiter Bulwark', 'earth', 'front', 'wall', ['stone_bash', 'earthen_aegis']),
        foe('Arbiter of Tides Mender', 'water', 'back', 'mender', ['tide_lance', 'soothing_rain']),
        foe('Arbiter of Flame Archon', 'fire', 'back', 'caster', ['ember_bolt', 'flame_sweep']),
        foe('Arbiter of Gales Archon', 'wind', 'back', 'caster', ['gale_slash', 'updraft_gust']),
      ], {
        mechanic: 'prism_shift',
        mechanicName: 'Judgment of Elements',
        mechanicTip: 'Shifts element every 2 turns — a team with four different elements always has an answer!',
      }),
    ],
    materialNodes: [
      { id: 'm10_n1', x: 765, y: 1233, mat: 'aether_dust', qty: 3 },
      { id: 'm10_n2', x: 1330, y: 1321, mat: 'tide_pearl', qty: 5 },
      { id: 'm10_n3', x: 424, y: 1023, mat: 'aether_dust', qty: 3 },
      { id: 'm10_n4', x: 624, y: 615, mat: 'stone_core', qty: 5 },
      { id: 'm10_n5', x: 1173, y: 475, mat: 'aether_dust', qty: 3 },
      { id: 'm10_n6', x: 146, y: 731, mat: 'gale_plume', qty: 5 },
      { id: 'm10_n7', x: 597, y: 173, mat: 'prism_core', qty: 1 },
    ],
    silverCaches: [
      { id: 'm10_s1', x: 811, y: 937, amount: 200 },
      { id: 'm10_s2', x: 1071, y: 824, amount: 230 },
      { id: 'm10_s3', x: 1497, y: 905, amount: 260 },
      { id: 'm10_s4', x: 1729, y: 1066, amount: 290 },
      { id: 'm10_s5', x: 1503, y: 555, amount: 320 },
      { id: 'm10_s6', x: 1813, y: 670, amount: 350 },
      { id: 'm10_s7', x: 1343, y: 86, amount: 380 },
    ],
    chests: [
      chest({ id: 'm10_c1', x: 170, y: 200, label: 'Offering of Wind', guardedBy: null, silver: 320, gold: 13, tome: 'chrono_shift' }),
      chest({ id: 'm10_c2', x: 170, y: 1330, label: 'Offering of Water', guardedBy: null, silver: 320, gold: 13, mats: { aether_dust: 6, prism_core: 4 } }),
      chest({ id: 'm10_c3', x: 1730, y: 1330, label: 'Offering of Earth', guardedBy: null, silver: 320, gold: 13, equip: 'mender_locket' }),
      chest({ id: 'm10_c4', x: 1735, y: 185, label: 'Fourfold Reliquary', guardedBy: 'm10_guardian_1', silver: 525, gold: 62, equip: 'titan_maul', mats: { prism_core: 2 } }),
    ],
    explorationBonus: { silver: 675, gold: 70, mats: { aether_dust: 6, prism_core: 3 } },
    unlocksNext: 'map_11',
    unlockReward: { type: 'system', system: 'resonance_forge', label: 'Unlocks Elemental Team Resonance, Gear Tempering (+1..+5) & Hero AI Stances' },
    teachingTip: 'The Act I exam. Bring four elements, at least four Tier 2 heroes for their Global Bonuses, and a healer who has already Ascended.',
  },

  // ═══ MAP 11 · Basalt Catacombs ═══
  {
    id: 'map_11',
    index: 11,
    act: 2,
    name: 'Basalt Catacombs',
    subtitle: 'Buried Kingdom',
    element: 'earth',
    theme: 'cavern',
    recTier: 3,
    recLevel: '10–28',
    targetMins: '60–75m',
    width: 2000,
    height: 1440,
    spawn: { x: 1000, y: 906 },
    town: { id: 'hub_11', name: 'Undercroft Hearth', x: 1000, y: 720, radius: 150 },
    biomes: [
      { id: 'cavern', name: 'Basalt Halls', x: 0, y: 0, w: 2000, h: 1440 },
      { id: 'ruins', name: 'Royal Crypts', x: 0, y: 0, w: 620, h: 1440 },
      { id: 'quarry', name: 'Collapsed Works', x: 1420, y: 820, w: 580, h: 620 },
    ],
    props: [
      { type: 'road', x: 273, y: 693, w: 1494, h: 54 },
      { type: 'road', x: 973, y: 213, w: 54, h: 1044 },
      { type: 'road', x: 273, y: 353, w: 54, h: 394 },
      ...circles('pillar', [
        [395, 181, 26], [205, 181, 26], [395, 459, 26], [205, 459, 26], [312, 1346, 26], [558, 570, 26],
        [635, 563, 26], [147, 1141, 25],
      ]),
      ...circles('rock', [
        [1925, 1259, 28], [1908, 1319, 28], [1851, 1346, 28], [1676, 376, 28], [1739, 309, 31], [810, 858, 29],
        [1665, 932, 30], [1742, 965, 27], [240, 1350, 31], [828, 126, 30], [902, 172, 30], [598, 491, 28],
        [1932, 582, 30], [1940, 486, 31], [1311, 1118, 28], [1956, 940, 27], [1928, 215, 28], [1345, 1343, 29],
        [1427, 1381, 30], [78, 1106, 26], [1525, 436, 29], [1535, 353, 26],
      ]),
      ...circles('crystal', [
        [1726, 411, 23], [740, 804, 23], [1296, 337, 25], [1230, 347, 22], [770, 134, 22], [1359, 1171, 25],
        [1905, 989, 21], [1882, 176, 23], [1868, 246, 26], [850, 1215, 21], [823, 1280, 23], [1335, 1408, 22],
        [1593, 393, 25],
      ]),
    ],
    enemySquads: [
      patrol('m11_patrol_1', 'Crypt Diggers', 'cavern', 1400, 720, 3, 10, { stone_core: 4, aether_dust: 1 }, [
        foe('Crypt Bruiser', 'earth', 'front', 'brute', ['stone_bash', 'crag_breaker']),
        foe('Crypt Golem', 'earth', 'front', 'wall', ['stone_bash', 'bulwark_stance']),
        foe('Lantern Wisp', 'fire', 'back', 'swift', ['ember_bolt']),
        foe('Dirge Caller', 'water', 'back', 'caster', ['tide_lance', 'tidal_surge']),
        foe('Bone Mender', 'water', 'back', 'mender', ['tide_lance', 'spring_mend']),
      ]),
      patrol('m11_patrol_2', 'Basalt Honorbound', 'cavern', 1000, 1180, 3, 14, { stone_core: 4, tide_pearl: 2, aether_dust: 1 }, [
        foe('Honorbound Knight', 'earth', 'front', 'brute', ['stone_bash', 'quake_slam']),
        foe('Honorbound Wall', 'earth', 'front', 'wall', ['stone_bash', 'earthen_aegis']),
        foe('Dust Harrier', 'wind', 'back', 'swift', ['gale_slash', 'cyclone_rend']),
        foe('Tomb Slinger', 'fire', 'back', 'caster', ['ember_bolt', 'cinder_pierce']),
        foe('Tomb Adept', 'earth', 'back', 'mender', ['stone_bash', 'earthen_aegis']),
      ]),
      patrol('m11_patrol_3', 'Restless Court', 'ruins', 580, 720, 3, 18, { stone_core: 4, aether_dust: 1 }, [
        foe('Court Knight', 'aether', 'front', 'brute', ['aether_pulse', 'aether_lance']),
        foe('Court Hulk', 'earth', 'front', 'wall', ['stone_bash', 'quake_slam']),
        foe('Court Oracle', 'water', 'back', 'caster', ['tide_lance', 'frost_shackle']),
        foe('Court Scout', 'wind', 'back', 'swift', ['gale_slash', 'razor_feint']),
        foe('Court Priest', 'water', 'back', 'mender', ['tide_lance', 'soothing_rain']),
      ]),
      patrol('m11_patrol_4', 'Monolith Keepers', 'cavern', 1000, 290, 3, 23, { stone_core: 4, gale_plume: 2, aether_dust: 1 }, [
        foe('Obsidian Wall', 'earth', 'front', 'wall', ['stone_bash', 'thorn_bastion']),
        foe('Keeper Bruiser', 'earth', 'front', 'brute', ['crag_breaker', 'quake_slam']),
        foe('Keeper Arcanist', 'fire', 'back', 'caster', ['ember_bolt', 'flame_sweep']),
        foe('Keeper Harrier', 'wind', 'back', 'swift', ['gale_slash', 'cyclone_rend']),
        foe('Keeper Chanter', 'aether', 'back', 'mender', ['aether_pulse', 'harmonic_surge']),
      ]),
      guardian('m11_guardian_1', 'Gravewarden Behemoth', 'quarry', 1720, 1160, 3, 26, { stone_core: 6, aether_dust: 3, prism_core: 1 }, [
        foe('Gravewarden Behemoth', 'earth', 'front', 'guardian', ['crag_breaker', 'quake_slam', 'stone_bash']),
        foe('Grave Golem', 'earth', 'front', 'wall', ['stone_bash', 'bulwark_stance']),
        foe('Grave Weaver', 'earth', 'back', 'caster', ['stone_bash', 'quake_slam']),
        foe('Grave Wisp', 'fire', 'back', 'swift', ['ember_bolt']),
      ], {
        guardsChest: 'm11_c4',
        mechanic: 'stone_shell',
        mechanicName: 'Grave Shell',
        mechanicTip: 'Buries itself in a Shell every 2 turns — Tessa\'s Crag Breaker shatters it (4×) and Wind heroes crack it (1.5×)!',
      }),
      boss('m11_boss_1', 'Catacomb Monarch', 'ruins', 300, 320, 3, 28, { stone_core: 8, aether_dust: 4, prism_core: 2 }, [
        foe('Catacomb Monarch', 'earth', 'front', 'boss', ['crag_breaker', 'quake_slam', 'stone_bash']),
        foe('Monarch Sentinel', 'earth', 'front', 'wall', ['stone_bash', 'earthen_aegis']),
        foe('Monarch Oracle', 'water', 'back', 'caster', ['tide_lance', 'frost_shackle']),
        foe('Monarch Archon', 'fire', 'back', 'caster', ['ember_bolt', 'flame_sweep']),
        foe('Monarch Priest', 'water', 'back', 'mender', ['tide_lance', 'soothing_rain']),
      ]),
    ],
    materialNodes: [
      { id: 'm11_n1', x: 1219, y: 943, mat: 'stone_core', qty: 4 },
      { id: 'm11_n2', x: 1135, y: 431, mat: 'stone_core', qty: 4 },
      { id: 'm11_n3', x: 1532, y: 505, mat: 'aether_dust', qty: 2 },
      { id: 'm11_n4', x: 944, y: 82, mat: 'stone_core', qty: 5 },
      { id: 'm11_n5', x: 1391, y: 1291, mat: 'stone_core', qty: 5 },
      { id: 'm11_n6', x: 204, y: 958, mat: 'aether_dust', qty: 2 },
      { id: 'm11_n7', x: 85, y: 688, mat: 'prism_core', qty: 1 },
    ],
    silverCaches: [
      { id: 'm11_s1', x: 782, y: 951, amount: 240 },
      { id: 'm11_s2', x: 704, y: 589, amount: 280 },
      { id: 'm11_s3', x: 634, y: 1244, amount: 310 },
      { id: 'm11_s4', x: 1646, y: 820, amount: 350 },
      { id: 'm11_s5', x: 1450, y: 189, amount: 380 },
      { id: 'm11_s6', x: 1864, y: 604, amount: 425 },
      { id: 'm11_s7', x: 98, y: 394, amount: 450 },
      { id: 'm11_s8', x: 110, y: 90, amount: 500 },
    ],
    chests: [
      chest({ id: 'm11_c1', x: 1790, y: 210, label: 'Royal Annex', guardedBy: null, silver: 390, gold: 14, tome: 'earthen_aegis' }),
      chest({ id: 'm11_c2', x: 190, y: 1270, label: 'Pilgrim\'s Niche', guardedBy: null, silver: 390, gold: 14, mats: { stone_core: 9, aether_dust: 4 } }),
      chest({ id: 'm11_c3', x: 640, y: 180, label: 'Mason\'s Chest', guardedBy: null, silver: 390, gold: 14, equip: 'faultline_maul' }),
      chest({ id: 'm11_c4', x: 1850, y: 1270, label: 'Gravewarden Tomb', guardedBy: 'm11_guardian_1', silver: 650, gold: 67, equip: 'obsidian_plate', mats: { prism_core: 2 } }),
    ],
    explorationBonus: { silver: 800, gold: 75, mats: { stone_core: 9, aether_dust: 4 } },
    unlocksNext: 'map_12',
    unlockReward: { type: 'char', charId: 'mira', label: 'Unlocks Mira (Earth Barrier Support)' },
    teachingTip: 'Act II. Team Resonance is live: two Wind heroes boost each other and hit Earth for Weakness. Temper your favorite weapon first.',
  },

  // ═══ MAP 12 · Abyssal Trench ═══
  {
    id: 'map_12',
    index: 12,
    act: 2,
    name: 'Abyssal Trench',
    subtitle: 'Lightless Seafloor',
    element: 'water',
    theme: 'trench',
    recTier: 3,
    recLevel: '20–38',
    targetMins: '65–80m',
    width: 2000,
    height: 1500,
    spawn: { x: 260, y: 446 },
    town: { id: 'hub_12', name: 'Pressure Dome', x: 260, y: 260, radius: 150 },
    biomes: [
      { id: 'trench', name: 'Abyssal Plain', x: 0, y: 0, w: 2000, h: 1500 },
      { id: 'shoals', name: 'Dome Shelf', x: 0, y: 0, w: 640, h: 500 },
      { id: 'ruins', name: 'Sunken Throne', x: 1420, y: 960, w: 580, h: 540 },
    ],
    props: [
      { type: 'river', x: 1040, y: 0, w: 150, h: 1500 },
      { type: 'bridge', x: 1022, y: 576, w: 186, h: 88 },
      { type: 'bridge', x: 1022, y: 1196, w: 186, h: 88 },
      { type: 'road', x: 233, y: 593, w: 1354, h: 54 },
      { type: 'road', x: 233, y: 1213, w: 1494, h: 54 },
      { type: 'road', x: 233, y: 233, w: 54, h: 1034 },
      ...circles('crystal', [
        [1805, 1081, 26], [1615, 1081, 26], [1805, 1359, 26], [1615, 1359, 26], [363, 1434, 24], [1426, 280, 25],
        [1359, 317, 21], [382, 1075, 25], [975, 74, 26], [917, 103, 24], [1735, 318, 24], [1695, 386, 24],
        [164, 650, 23], [728, 938, 23],
      ]),
      ...circles('rock', [
        [1836, 76, 28], [1886, 113, 28], [1892, 175, 28], [388, 1361, 31], [313, 1360, 30], [343, 1145, 30],
        [421, 1149, 27], [1375, 1341, 28], [1790, 269, 27], [160, 718, 26], [91, 672, 29], [1560, 767, 30],
        [1621, 840, 31], [374, 497, 30], [439, 485, 29], [662, 982, 31], [1541, 172, 26], [1570, 114, 27],
      ]),
      ...circles('tide_pool', [
        [1317, 1399, 45], [412, 889, 46], [475, 989, 46], [1530, 902, 52], [1281, 469, 47], [1388, 421, 52],
        [756, 1433, 46], [640, 1407, 48], [621, 190, 52], [714, 137, 47],
      ]),
    ],
    enemySquads: [
      patrol('m12_patrol_1', 'Anglerlight Pack', 'trench', 680, 620, 3, 20, { tide_pearl: 5, aether_dust: 1 }, [
        foe('Angler Beast', 'water', 'front', 'striker', ['tide_lance', 'riptide_pull']),
        foe('Trench Colossus', 'water', 'front', 'wall', ['tide_lance', 'tidal_surge']),
        foe('Lure Wisp', 'fire', 'back', 'swift', ['ember_bolt']),
        foe('Ink Caller', 'water', 'back', 'caster', ['tide_lance', 'frost_shackle']),
        foe('Brine Mender', 'water', 'back', 'mender', ['tide_lance', 'spring_mend']),
      ]),
      patrol('m12_patrol_2', 'Pressure Knights', 'trench', 260, 900, 3, 25, { tide_pearl: 5, ember_shard: 3, aether_dust: 1 }, [
        foe('Pressure Knight', 'water', 'front', 'brute', ['tide_lance', 'riptide_pull']),
        foe('Ballast Hulk', 'earth', 'front', 'wall', ['stone_bash', 'quake_slam']),
        foe('Current Harrier', 'wind', 'back', 'swift', ['gale_slash', 'updraft_gust']),
        foe('Pressure Arcanist', 'water', 'back', 'caster', ['tide_lance', 'tidal_surge']),
        foe('Pressure Priest', 'water', 'back', 'mender', ['tide_lance', 'glacier_wall']),
      ]),
      patrol('m12_patrol_3', 'Frostfin Hunters', 'trench', 740, 1240, 3, 29, { tide_pearl: 5, aether_dust: 1 }, [
        foe('Frostfin Lancer', 'water', 'front', 'brute', ['tide_lance', 'riptide_pull']),
        foe('Frostfin Hound', 'water', 'front', 'striker', ['tide_lance', 'frost_shackle']),
        foe('Squall Scout', 'wind', 'back', 'swift', ['gale_slash', 'razor_feint']),
        foe('Vent Slinger', 'fire', 'back', 'caster', ['ember_bolt', 'cinder_pierce']),
        foe('Frost Adept', 'water', 'back', 'mender', ['tide_lance', 'soothing_rain']),
      ]),
      patrol('m12_patrol_4', 'Sunken Sentries', 'trench', 1500, 620, 3, 33, { tide_pearl: 5, stone_core: 3, aether_dust: 1 }, [
        foe('Sunken Bastion', 'earth', 'front', 'wall', ['stone_bash', 'thorn_bastion']),
        foe('Sunken Reaver', 'water', 'front', 'brute', ['riptide_pull', 'tidal_surge']),
        foe('Sunken Oracle', 'aether', 'back', 'caster', ['aether_pulse', 'aether_lance']),
        foe('Sunken Wisp', 'wind', 'back', 'swift', ['gale_slash', 'cyclone_rend']),
        foe('Sunken Chanter', 'water', 'back', 'mender', ['tide_lance', 'glacier_wall']),
      ]),
      guardian('m12_guardian_1', 'Maw of the Deep', 'trench', 1660, 240, 3, 36, { tide_pearl: 7, aether_dust: 3, prism_core: 1 }, [
        foe('Maw of the Deep', 'water', 'front', 'guardian', ['riptide_pull', 'tidal_surge', 'frost_shackle']),
        foe('Maw Bulwark', 'water', 'front', 'wall', ['tide_lance', 'bulwark_stance']),
        foe('Maw Caller', 'water', 'back', 'caster', ['tide_lance', 'frost_shackle']),
        foe('Maw Mender', 'water', 'back', 'mender', ['tide_lance', 'spring_mend']),
      ], {
        guardsChest: 'm12_c4',
        mechanic: 'tide_mend',
        mechanicName: 'Abyssal Mend',
        mechanicTip: 'Regenerates the squad every 2 turns — kill the Mender first, then burst with Mira and Tessa!',
      }),
      boss('m12_boss_1', 'Abyssal Hadal Queen', 'ruins', 1710, 1220, 3, 38, { tide_pearl: 9, aether_dust: 4, prism_core: 2 }, [
        foe('Hadal Queen', 'water', 'back', 'boss', ['tidal_surge', 'frost_shackle', 'riptide_pull']),
        foe('Queen\'s Bastion', 'earth', 'front', 'wall', ['stone_bash', 'thorn_bastion']),
        foe('Queen\'s Lancer', 'water', 'front', 'brute', ['tide_lance', 'riptide_pull']),
        foe('Queen\'s Oracle', 'aether', 'back', 'caster', ['aether_pulse', 'aether_lance']),
        foe('Queen\'s Mender', 'water', 'back', 'mender', ['tide_lance', 'glacier_wall']),
      ]),
    ],
    materialNodes: [
      { id: 'm12_n1', x: 97, y: 113, mat: 'tide_pearl', qty: 4 },
      { id: 'm12_n2', x: 504, y: 455, mat: 'tide_pearl', qty: 4 },
      { id: 'm12_n3', x: 645, y: 769, mat: 'aether_dust', qty: 2 },
      { id: 'm12_n4', x: 968, y: 539, mat: 'tide_pearl', qty: 5 },
      { id: 'm12_n5', x: 997, y: 925, mat: 'tide_pearl', qty: 5 },
      { id: 'm12_n6', x: 1374, y: 510, mat: 'aether_dust', qty: 2 },
      { id: 'm12_n7', x: 978, y: 1352, mat: 'tide_pearl', qty: 5 },
      { id: 'm12_n8', x: 1779, y: 466, mat: 'prism_core', qty: 2 },
    ],
    silverCaches: [
      { id: 'm12_s1', x: 416, y: 83, amount: 290 },
      { id: 'm12_s2', x: 126, y: 552, amount: 340 },
      { id: 'm12_s3', x: 384, y: 972, amount: 380 },
      { id: 'm12_s4', x: 664, y: 1132, amount: 425 },
      { id: 'm12_s5', x: 90, y: 1341, amount: 475 },
      { id: 'm12_s6', x: 1476, y: 150, amount: 500 },
      { id: 'm12_s7', x: 1344, y: 1035, amount: 550 },
      { id: 'm12_s8', x: 1679, y: 1396, amount: 600 },
    ],
    chests: [
      chest({ id: 'm12_c1', x: 820, y: 190, label: 'Diver\'s Locker', guardedBy: null, silver: 475, gold: 15, tome: 'frost_shackle' }),
      chest({ id: 'm12_c2', x: 1840, y: 830, label: 'Black Pearl Case', guardedBy: null, silver: 475, gold: 15, mats: { tide_pearl: 10, aether_dust: 5 } }),
      chest({ id: 'm12_c3', x: 500, y: 1400, label: 'Wreck Hold', guardedBy: null, silver: 475, gold: 15, equip: 'aether_vestment' }),
      chest({ id: 'm12_c4', x: 1820, y: 150, label: 'Maw\'s Hoard', guardedBy: 'm12_guardian_1', silver: 775, gold: 72, equip: 'abyssal_censer', mats: { prism_core: 3 } }),
    ],
    explorationBonus: { silver: 975, gold: 80, mats: { tide_pearl: 10, aether_dust: 5 } },
    unlocksNext: 'map_13',
    unlockReward: { type: 'char', charId: 'veyra', label: 'Unlocks Veyra (Water Frost Control)' },
    teachingTip: 'Frost Shackle and Pushback stall your turns, so Cleanse and Tailwind matter. Earth heroes still hit everything here for Weakness.',
  },

  // ═══ MAP 13 · Cinderfall Caldera ═══
  {
    id: 'map_13',
    index: 13,
    act: 2,
    name: 'Cinderfall Caldera',
    subtitle: 'Ring of Fire',
    element: 'fire',
    theme: 'caldera',
    recTier: 3,
    recLevel: '30–48',
    targetMins: '70–85m',
    width: 2060,
    height: 1500,
    spawn: { x: 1594, y: 1250 },
    town: { id: 'hub_13', name: 'Caldera Hold', x: 1780, y: 1250, radius: 150 },
    biomes: [
      { id: 'caldera', name: 'Cinderfall Ring', x: 0, y: 0, w: 2060, h: 1500 },
      { id: 'ember', name: 'Phoenix Slopes', x: 0, y: 0, w: 820, h: 640 },
      { id: 'steppe', name: 'Hold Approach', x: 1420, y: 980, w: 640, h: 520 },
    ],
    props: [
      { type: 'road', x: 393, y: 1223, w: 1414, h: 54 },
      { type: 'road', x: 293, y: 353, w: 1294, h: 54 },
      { type: 'road', x: 393, y: 353, w: 54, h: 924 },
      { type: 'road', x: 1533, y: 353, w: 54, h: 924 },
      ...circles('lava_pool', [
        [1000, 800, 92], [820, 900, 62], [1170, 700, 64], [1160, 940, 56], [830, 690, 54], [425, 191, 44],
        [235, 191, 44], [235, 469, 44], [1462, 148, 48], [1952, 742, 55], [1285, 828, 46], [79, 948, 47],
      ]),
      ...circles('rock', [
        [1952, 234, 28], [2011, 254, 28], [1385, 183, 28], [62, 1326, 29], [1973, 618, 31], [593, 946, 28],
        [1829, 1020, 29], [1970, 1326, 29], [1970, 1256, 29], [2006, 1399, 30], [1683, 956, 29], [1405, 1397, 26],
        [1279, 911, 28], [462, 1435, 32], [511, 1363, 31], [1694, 178, 28], [1754, 233, 32], [116, 1054, 30],
      ]),
      ...circles('pillar', [
        [110, 1281, 26], [633, 895, 25], [1673, 866, 25], [1710, 795, 24], [1394, 1332, 25], [393, 1426, 24],
        [141, 1120, 24],
      ]),
      ...circles('tree', [
        [1717, 1080, 26], [1652, 1103, 27], [1666, 1023, 26], [1904, 1047, 26],
      ]),
    ],
    enemySquads: [
      patrol('m13_patrol_1', 'Ringfire Wardens', 'caldera', 1240, 1250, 3, 30, { ember_shard: 5, aether_dust: 2 }, [
        foe('Ringfire Knight', 'fire', 'front', 'brute', ['ember_bolt', 'searing_brand']),
        foe('Magma Juggernaut', 'earth', 'front', 'wall', ['stone_bash', 'quake_slam']),
        foe('Ringfire Weaver', 'fire', 'back', 'caster', ['ember_bolt', 'flame_sweep']),
        foe('Ash Harrier', 'wind', 'back', 'swift', ['gale_slash', 'cyclone_rend']),
        foe('Ringfire Priest', 'fire', 'back', 'mender', ['ember_bolt', 'hearth_ward']),
      ]),
      patrol('m13_patrol_2', 'Embermaw Beasts', 'caldera', 1560, 830, 3, 35, { ember_shard: 5, gale_plume: 3, aether_dust: 2 }, [
        foe('Embermaw Hound', 'fire', 'front', 'striker', ['ember_bolt', 'searing_brand']),
        foe('Embermaw Stalker', 'fire', 'front', 'striker', ['ember_bolt', 'cinder_pierce']),
        foe('Flare Wisp', 'fire', 'back', 'swift', ['ember_bolt']),
        foe('Pyroclast Slinger', 'fire', 'back', 'caster', ['ember_bolt', 'flame_sweep']),
        foe('Steam Mender', 'water', 'back', 'mender', ['tide_lance', 'soothing_rain']),
      ]),
      patrol('m13_patrol_3', 'Obsidian Legion', 'caldera', 780, 1250, 3, 39, { ember_shard: 5, aether_dust: 2 }, [
        foe('Legion Wall', 'earth', 'front', 'wall', ['stone_bash', 'thorn_bastion']),
        foe('Legion Lancer', 'fire', 'front', 'brute', ['cinder_pierce', 'searing_brand']),
        foe('Legion Arcanist', 'fire', 'back', 'caster', ['ember_bolt', 'inferno_nova']),
        foe('Legion Scout', 'wind', 'back', 'swift', ['gale_slash', 'razor_feint']),
        foe('Legion Adept', 'water', 'back', 'mender', ['tide_lance', 'glacier_wall']),
      ]),
      patrol('m13_patrol_4', 'Phoenix Acolytes', 'caldera', 1060, 380, 3, 43, { ember_shard: 5, tide_pearl: 3, aether_dust: 2 }, [
        foe('Phoenix Knight', 'fire', 'front', 'brute', ['searing_brand', 'cinder_pierce']),
        foe('Cinder Bastion', 'earth', 'front', 'wall', ['stone_bash', 'earthen_aegis']),
        foe('Phoenix Acolyte', 'fire', 'back', 'caster', ['ember_bolt', 'flame_sweep']),
        foe('Phoenix Harrier', 'wind', 'back', 'swift', ['gale_slash', 'cyclone_rend']),
        foe('Phoenix Priest', 'fire', 'back', 'mender', ['ember_bolt', 'hearth_ward']),
      ]),
      guardian('m13_guardian_1', 'Pyreclaw Basilisk', 'caldera', 1850, 430, 3, 46, { ember_shard: 7, aether_dust: 3, prism_core: 1 }, [
        foe('Pyreclaw Basilisk', 'fire', 'front', 'guardian', ['searing_brand', 'flame_sweep', 'cinder_execute']),
        foe('Basilisk Golem', 'earth', 'front', 'wall', ['stone_bash', 'bulwark_stance']),
        foe('Basilisk Weaver', 'fire', 'back', 'caster', ['ember_bolt', 'cinder_pierce']),
        foe('Basilisk Imp', 'fire', 'back', 'swift', ['ember_bolt']),
      ], {
        guardsChest: 'm13_c4',
        mechanic: 'ember_thorns',
        mechanicName: 'Pyre Scales',
        mechanicTip: 'Melee strikes burn you back — lead with Veyra and Nori from range and keep Cleanse ready!',
      }),
      boss('m13_boss_1', 'Caldera Phoenix', 'ember', 330, 330, 3, 48, { ember_shard: 9, aether_dust: 4, prism_core: 2 }, [
        foe('Caldera Phoenix', 'fire', 'back', 'boss', ['flame_sweep', 'inferno_nova', 'cinder_pierce']),
        foe('Nest Juggernaut', 'earth', 'front', 'wall', ['stone_bash', 'thorn_bastion']),
        foe('Nest Knight', 'fire', 'front', 'brute', ['searing_brand', 'cinder_pierce']),
        foe('Nest Oracle', 'wind', 'back', 'caster', ['gale_slash', 'updraft_gust']),
        foe('Nest Priest', 'fire', 'back', 'mender', ['ember_bolt', 'hearth_ward']),
      ]),
    ],
    materialNodes: [
      { id: 'm13_n1', x: 1918, y: 1381, mat: 'ember_shard', qty: 4 },
      { id: 'm13_n2', x: 1477, y: 1407, mat: 'ember_shard', qty: 4 },
      { id: 'm13_n3', x: 1176, y: 1095, mat: 'aether_dust', qty: 2 },
      { id: 'm13_n4', x: 1279, y: 535, mat: 'ember_shard', qty: 5 },
      { id: 'm13_n5', x: 956, y: 484, mat: 'ember_shard', qty: 5 },
      { id: 'm13_n6', x: 583, y: 1304, mat: 'aether_dust', qty: 2 },
      { id: 'm13_n7', x: 607, y: 306, mat: 'ember_shard', qty: 5 },
      { id: 'm13_n8', x: 98, y: 520, mat: 'prism_core', qty: 2 },
    ],
    silverCaches: [
      { id: 'm13_s1', x: 1488, y: 1083, amount: 350 },
      { id: 'm13_s2', x: 1729, y: 905, amount: 400 },
      { id: 'm13_s3', x: 1793, y: 587, amount: 450 },
      { id: 'm13_s4', x: 1682, y: 341, amount: 500 },
      { id: 'm13_s5', x: 1605, y: 89, amount: 550 },
      { id: 'm13_s6', x: 1094, y: 176, amount: 625 },
      { id: 'm13_s7', x: 270, y: 947, amount: 675 },
      { id: 'm13_s8', x: 297, y: 128, amount: 725 },
    ],
    chests: [
      chest({ id: 'm13_c1', x: 160, y: 1390, label: 'Ashglass Case', guardedBy: null, silver: 575, gold: 16, tome: 'searing_brand' }),
      chest({ id: 'm13_c2', x: 1010, y: 1410, label: 'Caldera Drop', guardedBy: null, silver: 575, gold: 16, mats: { ember_shard: 10, aether_dust: 5 } }),
      chest({ id: 'm13_c3', x: 660, y: 790, label: 'Islet Coffer', guardedBy: null, silver: 575, gold: 16, equip: 'cinder_mantle' }),
      chest({ id: 'm13_c4', x: 1960, y: 310, label: 'Basilisk Gaze', guardedBy: 'm13_guardian_1', silver: 950, gold: 77, equip: 'emberheart_sigil', mats: { prism_core: 3 } }),
    ],
    explorationBonus: { silver: 1175, gold: 85, mats: { ember_shard: 10, aether_dust: 5 } },
    unlocksNext: 'map_14',
    unlockReward: { type: 'char', charId: 'cinder', label: 'Unlocks Cinder (Fire Paladin Tank)' },
    teachingTip: 'Two Water heroes switch on Water Resonance and hit Weakness all map long. Watch for inferno waves and shield up before the Phoenix charges.',
  },

  // ═══ MAP 14 · Tempest Roost ═══
  {
    id: 'map_14',
    index: 14,
    act: 2,
    name: 'Tempest Roost',
    subtitle: 'Eye of the Storm',
    element: 'wind',
    theme: 'gale',
    recTier: 3,
    recLevel: '40–58',
    targetMins: '75–90m',
    width: 1700,
    height: 1800,
    spawn: { x: 850, y: 1375 },
    town: { id: 'hub_14', name: 'Stormbreak Inn', x: 850, y: 1590, radius: 180 },
    biomes: [
      { id: 'gale', name: 'Tempest Heights', x: 0, y: 0, w: 1700, h: 1800 },
      { id: 'crags', name: 'Thunder Crown', x: 0, y: 0, w: 1700, h: 560 },
      { id: 'meadow', name: 'Sheltered Vale', x: 0, y: 1380, w: 560, h: 420 },
    ],
    props: [
      { type: 'road', x: 333, y: 1153, w: 1034, h: 54 },
      { type: 'road', x: 333, y: 653, w: 1034, h: 54 },
      { type: 'road', x: 823, y: 1153, w: 54, h: 464 },
      { type: 'road', x: 333, y: 653, w: 54, h: 554 },
      { type: 'road', x: 1313, y: 653, w: 54, h: 554 },
      { type: 'road', x: 823, y: 273, w: 54, h: 434 },
      ...circles('wind_spire', [
        [945, 101, 26], [755, 101, 26], [945, 379, 26], [755, 379, 26], [1166, 1245, 26], [1220, 1283, 24],
        [1441, 827, 27], [853, 956, 26], [915, 914, 27], [784, 941, 27], [1578, 1183, 25], [1629, 1218, 26],
        [1440, 217, 27], [109, 1213, 24], [53, 1164, 25], [294, 503, 24], [562, 127, 25], [1077, 328, 27],
        [1014, 211, 25],
      ]),
      ...circles('rock', [
        [54, 198, 28], [74, 139, 28], [132, 114, 28], [1571, 836, 27], [511, 778, 28], [436, 763, 31],
        [579, 1646, 28], [538, 1561, 31], [1497, 1555, 27], [1449, 1602, 27], [1423, 282, 31], [1434, 360, 27],
        [312, 153, 28], [246, 167, 27], [124, 1128, 27], [325, 577, 31], [559, 213, 28], [1061, 256, 28],
        [1135, 958, 29],
      ]),
      ...circles('tree', [
        [401, 1633, 25], [410, 1567, 27], [348, 1697, 27], [1514, 871, 24], [515, 850, 24], [1633, 1133, 25],
        [1451, 1483, 26], [1049, 987, 24], [1024, 1040, 25],
      ]),
    ],
    enemySquads: [
      patrol('m14_patrol_1', 'Stormfront Riders', 'gale', 850, 1190, 3, 40, { gale_plume: 5, aether_dust: 2 }, [
        foe('Stormfront Lancer', 'wind', 'front', 'brute', ['gale_slash', 'updraft_gust']),
        foe('Thunderhead Golem', 'earth', 'front', 'wall', ['stone_bash', 'quake_slam']),
        foe('Stormfront Harrier', 'wind', 'back', 'swift', ['gale_slash', 'razor_feint']),
        foe('Volt Slinger', 'fire', 'back', 'caster', ['ember_bolt', 'cinder_pierce']),
        foe('Rain Mender', 'water', 'back', 'mender', ['tide_lance', 'soothing_rain']),
      ]),
      patrol('m14_patrol_2', 'Westwind Duelists', 'gale', 360, 930, 3, 45, { gale_plume: 5, stone_core: 3, aether_dust: 2, prism_core: 1 }, [
        foe('Westwind Knight', 'wind', 'front', 'brute', ['razor_feint', 'updraft_gust']),
        foe('Westwind Assassin', 'wind', 'front', 'striker', ['gale_slash', 'razor_feint']),
        foe('Westwind Skywing', 'wind', 'back', 'swift', ['gale_slash', 'cyclone_rend']),
        foe('Westwind Herald', 'wind', 'back', 'caster', ['gale_slash', 'tailwind_pulse']),
        foe('Westwind Adept', 'water', 'back', 'mender', ['tide_lance', 'glacier_wall']),
      ]),
      patrol('m14_patrol_3', 'Eastwind Bulwarks', 'gale', 1340, 930, 3, 49, { gale_plume: 5, aether_dust: 2 }, [
        foe('Eastwind Bastion', 'earth', 'front', 'wall', ['stone_bash', 'thorn_bastion']),
        foe('Eastwind Lancer', 'wind', 'front', 'brute', ['gale_slash', 'updraft_gust']),
        foe('Eastwind Arcanist', 'fire', 'back', 'caster', ['ember_bolt', 'flame_sweep']),
        foe('Eastwind Scout', 'wind', 'back', 'swift', ['gale_slash', 'cyclone_rend']),
        foe('Eastwind Oracle', 'aether', 'back', 'caster', ['aether_pulse', 'aether_lance']),
      ]),
      patrol('m14_patrol_4', 'Eyewall Choir', 'gale', 850, 700, 3, 53, { gale_plume: 5, ember_shard: 3, aether_dust: 2, prism_core: 1 }, [
        foe('Eyewall Knight', 'wind', 'front', 'brute', ['razor_feint', 'sky_flurry']),
        foe('Eyewall Colossus', 'water', 'front', 'wall', ['tide_lance', 'tidal_surge']),
        foe('Eyewall Sage', 'wind', 'back', 'caster', ['cyclone_rend', 'updraft_gust']),
        foe('Eyewall Chanter', 'aether', 'back', 'mender', ['aether_pulse', 'harmonic_surge']),
        foe('Eyewall Harrier', 'wind', 'back', 'swift', ['gale_slash', 'razor_feint']),
      ]),
      guardian('m14_guardian_1', 'Thunderplume Gryphon', 'crags', 250, 300, 3, 56, { gale_plume: 7, aether_dust: 4, prism_core: 2 }, [
        foe('Thunderplume Gryphon', 'wind', 'front', 'guardian', ['sky_flurry', 'cyclone_rend', 'razor_feint']),
        foe('Gryphon Knight', 'wind', 'front', 'brute', ['gale_slash', 'updraft_gust']),
        foe('Gryphon Skywing', 'wind', 'back', 'swift', ['gale_slash', 'cyclone_rend']),
        foe('Gryphon Caller', 'wind', 'back', 'caster', ['gale_slash', 'tailwind_pulse']),
      ], {
        guardsChest: 'm14_c4',
        mechanic: 'gale_tempo',
        mechanicName: 'Thunder Tempo',
        mechanicTip: 'Its squad speeds up every cycle — open with Frost Shackle, Quake Slam and Cinder on the front line!',
      }),
      boss('m14_boss_1', 'Tempest Matriarch', 'crags', 850, 240, 3, 58, { gale_plume: 9, aether_dust: 5, prism_core: 3 }, [
        foe('Tempest Matriarch', 'wind', 'back', 'boss', ['sky_flurry', 'cyclone_rend', 'updraft_gust']),
        foe('Matriarch Bastion', 'earth', 'front', 'wall', ['stone_bash', 'thorn_bastion']),
        foe('Matriarch Knight', 'wind', 'front', 'brute', ['razor_feint', 'updraft_gust']),
        foe('Matriarch Archon', 'fire', 'back', 'caster', ['ember_bolt', 'flame_sweep']),
        foe('Matriarch Herald', 'wind', 'back', 'caster', ['gale_slash', 'tailwind_pulse']),
      ]),
    ],
    materialNodes: [
      { id: 'm14_n1', x: 642, y: 1668, mat: 'gale_plume', qty: 4 },
      { id: 'm14_n2', x: 663, y: 1303, mat: 'gale_plume', qty: 4 },
      { id: 'm14_n3', x: 874, y: 1058, mat: 'aether_dust', qty: 2 },
      { id: 'm14_n4', x: 1464, y: 1230, mat: 'gale_plume', qty: 5 },
      { id: 'm14_n5', x: 95, y: 986, mat: 'gale_plume', qty: 5 },
      { id: 'm14_n6', x: 1049, y: 585, mat: 'aether_dust', qty: 2 },
      { id: 'm14_n7', x: 1459, y: 578, mat: 'gale_plume', qty: 5 },
      { id: 'm14_n8', x: 507, y: 163, mat: 'prism_core', qty: 2 },
    ],
    silverCaches: [
      { id: 'm14_s1', x: 989, y: 1408, amount: 425 },
      { id: 'm14_s2', x: 1245, y: 1502, amount: 500 },
      { id: 'm14_s3', x: 1219, y: 1065, amount: 550 },
      { id: 'm14_s4', x: 544, y: 933, amount: 625 },
      { id: 'm14_s5', x: 1573, y: 926, amount: 675 },
      { id: 'm14_s6', x: 504, y: 578, amount: 750 },
      { id: 'm14_s7', x: 112, y: 518, amount: 800 },
      { id: 'm14_s8', x: 1071, y: 94, amount: 875 },
    ],
    chests: [
      chest({ id: 'm14_c1', x: 1560, y: 1660, label: 'Stormglass Jar', guardedBy: null, silver: 675, gold: 17, tome: 'razor_feint' }),
      chest({ id: 'm14_c2', x: 1560, y: 290, label: 'Lightning Rod Cache', guardedBy: null, silver: 675, gold: 17, mats: { gale_plume: 11, aether_dust: 5 } }),
      chest({ id: 'm14_c3', x: 160, y: 1470, label: 'Shepherd\'s Lockbox', guardedBy: null, silver: 675, gold: 17, equip: 'chrono_compass' }),
      chest({ id: 'm14_c4', x: 130, y: 190, label: 'Gryphon\'s Hoard', guardedBy: 'm14_guardian_1', silver: 1150, gold: 82, equip: 'skybreak_mantle', mats: { prism_core: 3 } }),
    ],
    explorationBonus: { silver: 1425, gold: 90, mats: { gale_plume: 11, aether_dust: 5 } },
    unlocksNext: 'map_15',
    unlockReward: { type: 'char', charId: 'kestrel', label: 'Unlocks Kestrel (Wind Counter Striker)' },
    teachingTip: 'Kestrel\'s rivals act twice before slow teams act once. Stack Speed bonuses, delay their back row, and let Fire do the rest.',
  },

  // ═══ MAP 15 · Obsidian Quarry ═══
  {
    id: 'map_15',
    index: 15,
    act: 2,
    name: 'Obsidian Quarry',
    subtitle: 'Black Glass Terraces',
    element: 'earth',
    theme: 'quarry',
    recTier: 3,
    recLevel: '56–60 → T4 25',
    targetMins: '80–100m',
    width: 2100,
    height: 1500,
    spawn: { x: 486, y: 1230 },
    town: { id: 'hub_15', name: 'Foreman\'s Rest', x: 300, y: 1230, radius: 150 },
    biomes: [
      { id: 'quarry', name: 'Obsidian Terraces', x: 0, y: 0, w: 2100, h: 1500 },
      { id: 'caldera', name: 'Glass Kilns', x: 1300, y: 0, w: 800, h: 620 },
      { id: 'cavern', name: 'Old Shafts', x: 0, y: 0, w: 600, h: 540 },
    ],
    props: [
      { type: 'road', x: 273, y: 1203, w: 1554, h: 54 },
      { type: 'road', x: 393, y: 833, w: 1434, h: 54 },
      { type: 'road', x: 393, y: 433, w: 1134, h: 54 },
      { type: 'road', x: 1773, y: 833, w: 54, h: 424 },
      { type: 'road', x: 393, y: 433, w: 54, h: 454 },
      ...circles('pillar', [
        [1595, 271, 26], [1405, 271, 26], [1595, 549, 26], [1405, 549, 26], [454, 1353, 25], [759, 612, 25],
        [679, 599, 24], [548, 733, 25],
      ]),
      ...circles('rock', [
        [1978, 274, 28], [2036, 299, 28], [2056, 358, 28], [518, 1355, 29], [556, 1433, 28], [899, 988, 28],
        [843, 1034, 27], [840, 948, 28], [597, 941, 31], [611, 1023, 32], [1028, 273, 31], [1044, 359, 30],
        [1109, 307, 30], [1974, 1218, 27], [2017, 1150, 26], [316, 296, 27], [345, 355, 28], [249, 263, 28],
        [1965, 948, 32], [2041, 962, 31], [1240, 1340, 28], [1257, 1428, 29], [761, 544, 29], [847, 133, 31],
        [892, 81, 27], [1675, 707, 27], [1669, 635, 28], [512, 787, 26], [1059, 642, 26], [984, 596, 30],
        [1112, 591, 28], [1903, 65, 29], [1822, 96, 27],
      ]),
      ...circles('crystal', [
        [515, 254, 23], [592, 248, 24], [545, 202, 24],
      ]),
    ],
    enemySquads: [
      patrol('m15_patrol_1', 'Terrace Overseers', 'quarry', 860, 1230, 3, 56, { stone_core: 5, aether_dust: 2 }, [
        foe('Overseer Bruiser', 'earth', 'front', 'brute', ['crag_breaker', 'quake_slam']),
        foe('Overseer Golem', 'earth', 'front', 'wall', ['stone_bash', 'thorn_bastion']),
        foe('Overseer Slinger', 'fire', 'back', 'caster', ['ember_bolt', 'cinder_pierce']),
        foe('Overseer Harrier', 'wind', 'back', 'swift', ['gale_slash', 'razor_feint']),
        foe('Overseer Priest', 'water', 'back', 'mender', ['tide_lance', 'soothing_rain']),
      ]),
      patrol('m15_patrol_2', 'Glassblown Horrors', 'quarry', 1500, 1230, 3, 60, { stone_core: 5, ember_shard: 3, aether_dust: 2, prism_core: 1 }, [
        foe('Glass Stalker', 'prism', 'front', 'striker', ['prism_dart', 'refraction_beam']),
        foe('Glass Hulk', 'earth', 'front', 'wall', ['stone_bash', 'quake_slam']),
        foe('Kiln Weaver', 'fire', 'back', 'caster', ['ember_bolt', 'inferno_nova']),
        foe('Glass Wisp', 'wind', 'back', 'swift', ['gale_slash', 'cyclone_rend']),
        foe('Kiln Priest', 'fire', 'back', 'mender', ['ember_bolt', 'hearth_ward']),
      ]),
      patrol('m15_patrol_3', 'Blackstone Phalanx', 'quarry', 1200, 860, 4, 10, { stone_core: 5, aether_dust: 2 }, [
        foe('Blackstone Bastion', 'earth', 'front', 'wall', ['stone_bash', 'thorn_bastion']),
        foe('Blackstone Lancer', 'earth', 'front', 'brute', ['crag_breaker', 'quake_slam']),
        foe('Blackstone Arcanist', 'fire', 'back', 'caster', ['ember_bolt', 'flame_sweep']),
        foe('Blackstone Scout', 'wind', 'back', 'swift', ['gale_slash', 'cyclone_rend']),
        foe('Blackstone Chanter', 'aether', 'back', 'mender', ['aether_pulse', 'null_barrier']),
      ]),
      patrol('m15_patrol_4', 'Deep Shaft Horde', 'quarry', 600, 470, 4, 17, { stone_core: 5, tide_pearl: 3, aether_dust: 2, prism_core: 1 }, [
        foe('Shaft Bruiser', 'earth', 'front', 'brute', ['crag_breaker', 'quake_slam']),
        foe('Shaft Craghorn', 'earth', 'front', 'brute', ['stone_bash', 'quake_slam']),
        foe('Shaft Caller', 'water', 'back', 'caster', ['tide_lance', 'frost_shackle']),
        foe('Shaft Imp', 'wind', 'back', 'swift', ['gale_slash', 'razor_feint']),
        foe('Shaft Mender', 'water', 'back', 'mender', ['tide_lance', 'glacier_wall']),
      ]),
      guardian('m15_guardian_1', 'Obsidian Thornback', 'caldera', 1860, 460, 4, 22, { stone_core: 7, aether_dust: 4, prism_core: 2 }, [
        foe('Obsidian Thornback', 'earth', 'front', 'guardian', ['crag_breaker', 'quake_slam', 'stone_bash']),
        foe('Thornback Golem', 'earth', 'front', 'wall', ['stone_bash', 'thorn_bastion']),
        foe('Thornback Weaver', 'fire', 'back', 'caster', ['ember_bolt', 'flame_sweep']),
        foe('Thornback Wisp', 'wind', 'back', 'swift', ['gale_slash', 'cyclone_rend']),
      ], {
        guardsChest: 'm15_c4',
        mechanic: 'stone_shell',
        mechanicName: 'Obsidian Shell',
        mechanicTip: 'A huge Shell returns every 2 turns — Crag Breaker and Shatter Nova shatter glass (4×), Kestrel and Sora crack it (1.5×)!',
      }),
      boss('m15_boss_1', 'Obsidian Monolith', 'caldera', 1500, 410, 4, 25, { stone_core: 9, aether_dust: 5, prism_core: 3, apex_sigil: 1 }, [
        foe('Obsidian Monolith', 'earth', 'front', 'boss', ['crag_breaker', 'quake_slam', 'stone_bash']),
        foe('Monolith Wall', 'earth', 'front', 'wall', ['stone_bash', 'thorn_bastion']),
        foe('Monolith Archon', 'fire', 'back', 'caster', ['ember_bolt', 'inferno_nova']),
        foe('Monolith Sage', 'aether', 'back', 'caster', ['aether_pulse', 'aether_lance']),
        foe('Monolith Priest', 'water', 'back', 'mender', ['tide_lance', 'soothing_rain']),
      ]),
    ],
    materialNodes: [
      { id: 'm15_n1', x: 140, y: 1382, mat: 'stone_core', qty: 5 },
      { id: 'm15_n2', x: 123, y: 988, mat: 'stone_core', qty: 5 },
      { id: 'm15_n3', x: 746, y: 1103, mat: 'aether_dust', qty: 2 },
      { id: 'm15_n4', x: 158, y: 538, mat: 'stone_core', qty: 6 },
      { id: 'm15_n5', x: 1044, y: 1098, mat: 'stone_core', qty: 6 },
      { id: 'm15_n6', x: 1310, y: 941, mat: 'aether_dust', qty: 2 },
      { id: 'm15_n7', x: 1625, y: 1041, mat: 'stone_core', qty: 6 },
      { id: 'm15_n8', x: 1331, y: 167, mat: 'prism_core', qty: 2 },
    ],
    silverCaches: [
      { id: 'm15_s1', x: 458, y: 1416, amount: 525 },
      { id: 'm15_s2', x: 353, y: 827, amount: 600 },
      { id: 'm15_s3', x: 619, y: 745, amount: 675 },
      { id: 'm15_s4', x: 989, y: 1413, amount: 750 },
      { id: 'm15_s5', x: 690, y: 291, amount: 825 },
      { id: 'm15_s6', x: 1394, y: 1416, amount: 900 },
      { id: 'm15_s7', x: 1577, y: 642, amount: 975 },
      { id: 'm15_s8', x: 1873, y: 872, amount: 1050 },
      { id: 'm15_s9', x: 1713, y: 211, amount: 1125 },
    ],
    chests: [
      chest({ id: 'm15_c1', x: 170, y: 190, label: 'Foreman\'s Safe', guardedBy: null, silver: 825, gold: 18, tome: 'thorn_bastion' }),
      chest({ id: 'm15_c2', x: 1970, y: 1390, label: 'Kiln Reserve', guardedBy: null, silver: 825, gold: 18, mats: { aether_dust: 8, prism_core: 5 } }),
      chest({ id: 'm15_c3', x: 900, y: 650, label: 'Terrace Lockbox', guardedBy: null, silver: 825, gold: 18, equip: 'titan_maul' }),
      chest({ id: 'm15_c4', x: 1980, y: 350, label: 'Thornback Den', guardedBy: 'm15_guardian_1', silver: 1375, gold: 87, equip: 'sovereign_mail', mats: { prism_core: 2, apex_sigil: 1 } }),
    ],
    explorationBonus: { silver: 1725, gold: 95, mats: { stone_core: 11, aether_dust: 6, prism_core: 3 } },
    unlocksNext: 'map_16',
    unlockReward: { type: 'char', charId: 'doran', label: 'Unlocks Doran (Earth Thorns Fortress)' },
    teachingTip: 'Tier 4 starts here. Six or more Tier 3 heroes on the bench make their Global Bonuses add up. Wind heroes break these walls fastest.',
  },

  // ═══ MAP 16 · Maelstrom Atoll ═══
  {
    id: 'map_16',
    index: 16,
    act: 2,
    name: 'Maelstrom Atoll',
    subtitle: 'Drowned Ring',
    element: 'water',
    theme: 'shoals',
    recTier: 4,
    recLevel: '25–50',
    targetMins: '85–105m',
    width: 2200,
    height: 1500,
    spawn: { x: 380, y: 946 },
    town: { id: 'hub_16', name: 'Atoll Beacon', x: 380, y: 760, radius: 150 },
    biomes: [
      { id: 'shoals', name: 'Atoll Sands', x: 0, y: 0, w: 2200, h: 1500 },
      { id: 'trench', name: 'The Maelstrom', x: 1040, y: 500, w: 560, h: 540 },
      { id: 'gale', name: 'Stormward Reef', x: 1780, y: 0, w: 420, h: 560 },
    ],
    props: [
      { type: 'river', x: 740, y: 0, w: 150, h: 1500 },
      { type: 'bridge', x: 722, y: 356, w: 186, h: 88 },
      { type: 'bridge', x: 722, y: 1086, w: 186, h: 88 },
      { type: 'road', x: 353, y: 373, w: 1554, h: 54 },
      { type: 'road', x: 353, y: 1103, w: 1554, h: 54 },
      { type: 'road', x: 353, y: 373, w: 54, h: 784 },
      { type: 'road', x: 1853, y: 373, w: 54, h: 784 },
      ...circles('tide_pool', [
        [1995, 631, 44], [1995, 909, 44], [596, 924, 53], [211, 429, 41], [1695, 789, 41], [1073, 902, 48],
        [429, 286, 47], [1169, 187, 50], [1417, 629, 52], [1508, 684, 42], [1545, 830, 48], [1614, 936, 47],
      ]),
      ...circles('rock', [
        [1136, 813, 28], [1114, 755, 28], [1144, 699, 28], [682, 837, 26], [323, 268, 27], [1135, 110, 28],
        [180, 1317, 32], [1532, 1355, 27], [1485, 1404, 26], [2157, 567, 31], [1895, 1303, 30],
      ]),
      ...circles('tree', [
        [311, 443, 27], [1736, 855, 25], [1003, 986, 27], [248, 297, 24], [97, 323, 25], [66, 389, 25],
        [77, 246, 25], [192, 1394, 26], [1566, 1427, 25], [1611, 604, 26], [1555, 551, 25], [938, 181, 24],
        [1822, 1343, 27], [1830, 1266, 27],
      ]),
      ...circles('wind_spire', [
        [1954, 190, 25], [1972, 129, 26], [1969, 256, 24], [2137, 497, 26], [2055, 482, 26],
      ]),
    ],
    enemySquads: [
      patrol('m16_patrol_1', 'Reefbreaker Crew', 'shoals', 1080, 1130, 4, 25, { tide_pearl: 6, aether_dust: 2 }, [
        foe('Reefbreaker Bruiser', 'earth', 'front', 'brute', ['crag_breaker', 'quake_slam']),
        foe('Reefbreaker Colossus', 'water', 'front', 'wall', ['tide_lance', 'tidal_surge']),
        foe('Harpoon Slinger', 'fire', 'back', 'caster', ['ember_bolt', 'cinder_pierce']),
        foe('Reef Harrier', 'wind', 'back', 'swift', ['gale_slash', 'razor_feint']),
        foe('Reef Mender', 'water', 'back', 'mender', ['tide_lance', 'soothing_rain']),
      ]),
      patrol('m16_patrol_2', 'Riptide Lancers', 'shoals', 1080, 400, 4, 31, { tide_pearl: 6, gale_plume: 3, aether_dust: 2, prism_core: 2 }, [
        foe('Riptide Lancer', 'water', 'front', 'brute', ['riptide_pull', 'tidal_surge']),
        foe('Riptide Stalker', 'water', 'front', 'striker', ['tide_lance', 'frost_shackle']),
        foe('Riptide Oracle', 'water', 'back', 'caster', ['tide_lance', 'tidal_detonate']),
        foe('Squall Harrier', 'wind', 'back', 'swift', ['gale_slash', 'cyclone_rend']),
        foe('Riptide Priest', 'water', 'back', 'mender', ['tide_lance', 'glacier_wall']),
      ]),
      patrol('m16_patrol_3', 'Stormcallers', 'shoals', 1500, 1130, 4, 37, { tide_pearl: 6, aether_dust: 2 }, [
        foe('Stormcaller Knight', 'wind', 'front', 'brute', ['razor_feint', 'updraft_gust']),
        foe('Coral Bastion', 'earth', 'front', 'wall', ['stone_bash', 'thorn_bastion']),
        foe('Stormcaller Sage', 'wind', 'back', 'caster', ['cyclone_rend', 'sky_flurry']),
        foe('Stormcaller Caller', 'water', 'back', 'caster', ['tide_lance', 'tidal_surge']),
        foe('Stormcaller Mender', 'water', 'back', 'mender', ['tide_lance', 'soothing_rain']),
      ]),
      patrol('m16_patrol_4', 'Drowned Admiralty', 'shoals', 1640, 400, 4, 43, { tide_pearl: 6, ember_shard: 3, aether_dust: 2, prism_core: 2 }, [
        foe('Admiral Knight', 'water', 'front', 'brute', ['riptide_pull', 'frost_shackle']),
        foe('Admiral Bastion', 'aether', 'front', 'wall', ['aether_pulse', 'null_barrier']),
        foe('Admiral Archon', 'water', 'back', 'caster', ['tidal_surge', 'tidal_detonate']),
        foe('Gunner Slinger', 'fire', 'back', 'caster', ['ember_bolt', 'inferno_nova']),
        foe('Admiral Adept', 'water', 'back', 'mender', ['tide_lance', 'glacier_wall']),
      ]),
      guardian('m16_guardian_1', 'Whirlpool Hydra', 'trench', 1330, 770, 4, 47, { tide_pearl: 8, aether_dust: 4, prism_core: 2 }, [
        foe('Whirlpool Hydra', 'water', 'front', 'guardian', ['tidal_surge', 'riptide_pull', 'tidal_detonate']),
        foe('Hydra Colossus', 'water', 'front', 'wall', ['tide_lance', 'bulwark_stance']),
        foe('Hydra Caller', 'water', 'back', 'caster', ['tide_lance', 'frost_shackle']),
        foe('Hydra Mender', 'water', 'back', 'mender', ['tide_lance', 'soothing_rain']),
      ], {
        guardsChest: 'm16_c4',
        mechanic: 'tide_mend',
        mechanicName: 'Hydra Regrowth',
        mechanicTip: 'Regrows the squad every 2 turns — line up Primes and detonate them together with Doran and Mira!',
      }),
      boss('m16_boss_1', 'Maelstrom Kraken', 'shoals', 1900, 770, 4, 50, { tide_pearl: 10, aether_dust: 5, prism_core: 3, apex_sigil: 1 }, [
        foe('Maelstrom Kraken', 'water', 'front', 'boss', ['tidal_detonate', 'riptide_pull', 'tidal_surge']),
        foe('Kraken Bastion', 'earth', 'front', 'wall', ['stone_bash', 'thorn_bastion']),
        foe('Kraken Oracle', 'wind', 'back', 'caster', ['cyclone_rend', 'updraft_gust']),
        foe('Kraken Archon', 'water', 'back', 'caster', ['tide_lance', 'frost_shackle']),
        foe('Kraken Mender', 'water', 'back', 'mender', ['tide_lance', 'glacier_wall']),
      ]),
    ],
    materialNodes: [
      { id: 'm16_n1', x: 187, y: 646, mat: 'tide_pearl', qty: 5 },
      { id: 'm16_n2', x: 674, y: 690, mat: 'tide_pearl', qty: 5 },
      { id: 'm16_n3', x: 560, y: 279, mat: 'aether_dust', qty: 3 },
      { id: 'm16_n4', x: 960, y: 1050, mat: 'tide_pearl', qty: 6 },
      { id: 'm16_n5', x: 932, y: 1404, mat: 'tide_pearl', qty: 6 },
      { id: 'm16_n6', x: 1276, y: 1309, mat: 'aether_dust', qty: 3 },
      { id: 'm16_n7', x: 1608, y: 1047, mat: 'tide_pearl', qty: 6 },
      { id: 'm16_n8', x: 1775, y: 622, mat: 'tide_pearl', qty: 6 },
      { id: 'm16_n9', x: 2080, y: 631, mat: 'prism_core', qty: 3 },
    ],
    silverCaches: [
      { id: 'm16_s1', x: 513, y: 995, amount: 625 },
      { id: 'm16_s2', x: 184, y: 1113, amount: 725 },
      { id: 'm16_s3', x: 369, y: 1377, amount: 825 },
      { id: 'm16_s4', x: 652, y: 1369, amount: 900 },
      { id: 'm16_s5', x: 1111, y: 258, amount: 1000 },
      { id: 'm16_s6', x: 1431, y: 509, amount: 1100 },
      { id: 'm16_s7', x: 1479, y: 106, amount: 1175 },
      { id: 'm16_s8', x: 1693, y: 1368, amount: 1275 },
      { id: 'm16_s9', x: 2117, y: 986, amount: 1375 },
    ],
    chests: [
      chest({ id: 'm16_c1', x: 180, y: 200, label: 'Castaway Chest', guardedBy: null, silver: 1000, gold: 19, tome: 'tidal_detonate' }),
      chest({ id: 'm16_c2', x: 2060, y: 170, label: 'Stormward Cache', guardedBy: null, silver: 1000, gold: 19, mats: { aether_dust: 8, prism_core: 5 } }),
      chest({ id: 'm16_c3', x: 2060, y: 1370, label: 'Captain\'s Log Box', guardedBy: null, silver: 1000, gold: 19, equip: 'abyssal_censer' }),
      chest({ id: 'm16_c4', x: 1190, y: 760, label: 'Heart of the Whirlpool', guardedBy: 'm16_guardian_1', silver: 1675, gold: 92, equip: 'maelstrom_locket', mats: { prism_core: 3, apex_sigil: 1 } }),
    ],
    explorationBonus: { silver: 2100, gold: 100, mats: { tide_pearl: 12, aether_dust: 6, prism_core: 3 } },
    unlocksNext: 'map_17',
    unlockReward: { type: 'char', charId: 'corvus', label: 'Unlocks Corvus (Water Reaction Detonator)' },
    teachingTip: 'Enemies here chain Reactions too. Four Earth heroes are available by now, so build a full Earth Resonance squad and shrug off the waves.',
  },

  // ═══ MAP 17 · Sunforge Bastion ═══
  {
    id: 'map_17',
    index: 17,
    act: 2,
    name: 'Sunforge Bastion',
    subtitle: 'Citadel of Flame',
    element: 'fire',
    theme: 'ember',
    recTier: 4,
    recLevel: '45–68',
    targetMins: '90–110m',
    width: 2200,
    height: 1600,
    spawn: { x: 1100, y: 1175 },
    town: { id: 'hub_17', name: 'Siege Camp', x: 1100, y: 1390, radius: 180 },
    biomes: [
      { id: 'ember', name: 'Bastion Yard', x: 0, y: 0, w: 2200, h: 1600 },
      { id: 'sanctum', name: 'Sunforge Keep', x: 760, y: 0, w: 680, h: 560 },
      { id: 'caldera', name: 'Slag Moat', x: 1560, y: 520, w: 640, h: 1080 },
      { id: 'steppe', name: 'Siege Fields', x: 0, y: 1080, w: 640, h: 520 },
    ],
    props: [
      { type: 'road', x: 373, y: 1003, w: 1454, h: 54 },
      { type: 'road', x: 393, y: 593, w: 1414, h: 54 },
      { type: 'road', x: 1073, y: 273, w: 54, h: 1144 },
      ...circles('pillar', [
        [1195, 111, 26], [1005, 111, 26], [1195, 389, 26], [1005, 389, 26], [642, 106, 24], [826, 1444, 25],
        [911, 1410, 24], [1358, 527, 24], [563, 330, 24], [1472, 277, 25], [1430, 330, 25], [1514, 340, 26],
        [744, 721, 25],
      ]),
      ...circles('rock', [
        [165, 264, 28], [180, 203, 28], [236, 174, 28], [213, 678, 27], [580, 120, 27], [842, 1381, 30],
        [1618, 1229, 28], [473, 845, 28], [534, 775, 31], [2103, 530, 30], [117, 1355, 30], [40, 1331, 26],
        [1943, 1337, 30], [633, 1281, 29],
      ]),
      ...circles('tree', [
        [468, 1134, 26], [528, 1121, 26], [407, 1163, 26], [127, 1431, 27], [544, 1275, 24], [567, 1220, 25],
        [581, 1338, 28],
      ]),
      ...circles('lava_pool', [
        [166, 792, 55], [1553, 1126, 47], [2100, 692, 55], [2025, 793, 54], [363, 884, 53], [559, 443, 48],
        [744, 855, 55], [2049, 454, 55], [1427, 1478, 53], [1456, 1380, 43], [1844, 1399, 42],
      ]),
      ...circles('crystal', [
        [1303, 547, 21],
      ]),
    ],
    enemySquads: [
      patrol('m17_patrol_1', 'Gatehouse Garrison', 'ember', 1100, 1010, 4, 45, { ember_shard: 6, aether_dust: 3 }, [
        foe('Garrison Knight', 'fire', 'front', 'brute', ['searing_brand', 'cinder_pierce']),
        foe('Garrison Bastion', 'earth', 'front', 'wall', ['stone_bash', 'thorn_bastion']),
        foe('Garrison Arcanist', 'fire', 'back', 'caster', ['ember_bolt', 'flame_sweep']),
        foe('Garrison Scout', 'wind', 'back', 'swift', ['gale_slash', 'razor_feint']),
        foe('Garrison Priest', 'fire', 'back', 'mender', ['ember_bolt', 'hearth_ward']),
      ]),
      patrol('m17_patrol_2', 'Siegebreaker Line', 'ember', 460, 1030, 4, 51, { ember_shard: 6, stone_core: 3, aether_dust: 3, prism_core: 2 }, [
        foe('Siege Juggernaut', 'earth', 'front', 'wall', ['crag_breaker', 'quake_slam']),
        foe('Siege Lancer', 'fire', 'front', 'brute', ['cinder_pierce', 'searing_brand']),
        foe('Siege Slinger', 'fire', 'back', 'caster', ['ember_bolt', 'inferno_nova']),
        foe('Siege Harrier', 'wind', 'back', 'swift', ['gale_slash', 'cyclone_rend']),
        foe('Siege Mender', 'water', 'back', 'mender', ['tide_lance', 'glacier_wall']),
      ]),
      patrol('m17_patrol_3', 'Slagforged', 'caldera', 1740, 1030, 4, 57, { ember_shard: 6, aether_dust: 3 }, [
        foe('Slagforged Golem', 'earth', 'front', 'wall', ['stone_bash', 'thorn_bastion']),
        foe('Slagforged Reaver', 'fire', 'front', 'striker', ['searing_brand', 'cinder_execute']),
        foe('Slagforged Weaver', 'fire', 'back', 'caster', ['ember_bolt', 'flame_sweep']),
        foe('Slagforged Wisp', 'fire', 'back', 'swift', ['ember_bolt']),
        foe('Slagforged Adept', 'water', 'back', 'mender', ['tide_lance', 'soothing_rain']),
      ]),
      patrol('m17_patrol_4', 'Sunblade Templars', 'ember', 1100, 600, 4, 62, { ember_shard: 6, gale_plume: 3, aether_dust: 3, prism_core: 2 }, [
        foe('Sunblade Knight', 'fire', 'front', 'brute', ['searing_brand', 'cinder_execute']),
        foe('Sunblade Bastion', 'aether', 'front', 'wall', ['aether_pulse', 'null_barrier']),
        foe('Sunblade Archon', 'fire', 'back', 'caster', ['inferno_nova', 'cinder_pierce']),
        foe('Sunblade Skywing', 'wind', 'back', 'swift', ['gale_slash', 'sky_flurry']),
        foe('Sunblade Chanter', 'aether', 'back', 'mender', ['aether_pulse', 'harmonic_surge']),
      ]),
      guardian('m17_guardian_1', 'Forgefire Manticore', 'ember', 380, 360, 4, 65, { ember_shard: 8, aether_dust: 4, prism_core: 2, apex_sigil: 1 }, [
        foe('Forgefire Manticore', 'fire', 'front', 'guardian', ['cinder_execute', 'flame_sweep', 'searing_brand']),
        foe('Forge Golem', 'earth', 'front', 'wall', ['stone_bash', 'thorn_bastion']),
        foe('Forge Weaver', 'fire', 'back', 'caster', ['ember_bolt', 'inferno_nova']),
        foe('Forge Imp', 'fire', 'back', 'swift', ['ember_bolt']),
      ], {
        guardsChest: 'm17_c4',
        mechanic: 'ember_thorns',
        mechanicName: 'Forgefire Quills',
        mechanicTip: 'Quills burn every melee hit and it executes the wounded — stay ranged, stay above half HP!',
      }),
      boss('m17_boss_1', 'Sunforge Paragon', 'sanctum', 1100, 250, 4, 68, { ember_shard: 10, aether_dust: 5, prism_core: 3, apex_sigil: 2 }, [
        foe('Sunforge Paragon', 'fire', 'front', 'boss', ['cinder_execute', 'inferno_nova', 'searing_brand']),
        foe('Paragon Bastion', 'aether', 'front', 'wall', ['aether_pulse', 'null_barrier']),
        foe('Paragon Archon', 'fire', 'back', 'caster', ['flame_sweep', 'cinder_pierce']),
        foe('Paragon Oracle', 'wind', 'back', 'caster', ['cyclone_rend', 'updraft_gust']),
        foe('Paragon Priest', 'fire', 'back', 'mender', ['ember_bolt', 'hearth_ward']),
      ]),
    ],
    materialNodes: [
      { id: 'm17_n1', x: 1291, y: 1345, mat: 'ember_shard', qty: 5 },
      { id: 'm17_n2', x: 1246, y: 952, mat: 'ember_shard', qty: 5 },
      { id: 'm17_n3', x: 848, y: 899, mat: 'aether_dust', qty: 3 },
      { id: 'm17_n4', x: 469, y: 1436, mat: 'ember_shard', qty: 6 },
      { id: 'm17_n5', x: 316, y: 990, mat: 'ember_shard', qty: 6 },
      { id: 'm17_n6', x: 469, y: 731, mat: 'aether_dust', qty: 3 },
      { id: 'm17_n7', x: 735, y: 390, mat: 'ember_shard', qty: 6 },
      { id: 'm17_n8', x: 1240, y: 273, mat: 'ember_shard', qty: 6 },
      { id: 'm17_n9', x: 1618, y: 303, mat: 'prism_core', qty: 3 },
    ],
    silverCaches: [
      { id: 'm17_s1', x: 755, y: 1472, amount: 750 },
      { id: 'm17_s2', x: 624, y: 1177, amount: 875 },
      { id: 'm17_s3', x: 1648, y: 1288, amount: 975 },
      { id: 'm17_s4', x: 969, y: 535, amount: 1100 },
      { id: 'm17_s5', x: 1750, y: 752, amount: 1200 },
      { id: 'm17_s6', x: 2025, y: 1192, amount: 1325 },
      { id: 'm17_s7', x: 2065, y: 902, amount: 1425 },
      { id: 'm17_s8', x: 142, y: 683, amount: 1550 },
      { id: 'm17_s9', x: 512, y: 120, amount: 1650 },
    ],
    chests: [
      chest({ id: 'm17_c1', x: 1990, y: 260, label: 'Armory Rack', guardedBy: null, silver: 1225, gold: 20, tome: 'cinder_execute' }),
      chest({ id: 'm17_c2', x: 180, y: 1480, label: 'Quartermaster Crate', guardedBy: null, silver: 1225, gold: 20, mats: { aether_dust: 8, prism_core: 5 } }),
      chest({ id: 'm17_c3', x: 2060, y: 1470, label: 'Slag Coffer', guardedBy: null, silver: 1225, gold: 20, equip: 'emberheart_sigil' }),
      chest({ id: 'm17_c4', x: 240, y: 250, label: 'Manticore\'s Prize', guardedBy: 'm17_guardian_1', silver: 2025, gold: 97, equip: 'sunforge_blade', mats: { prism_core: 3, apex_sigil: 1 } }),
    ],
    explorationBonus: { silver: 2525, gold: 105, mats: { ember_shard: 12, aether_dust: 6, prism_core: 3 } },
    unlocksNext: 'map_18',
    unlockReward: { type: 'char', charId: 'ashara', label: 'Unlocks Ashara (Fire Execute Assassin)' },
    teachingTip: 'Executes punish anyone under 40% HP. Corvus, Nori, Kael and Veyra make a brutal Water squad. Heal early, not late.',
  },

  // ═══ MAP 18 · Skybreak Spire ═══
  {
    id: 'map_18',
    index: 18,
    act: 2,
    name: 'Skybreak Spire',
    subtitle: 'Above the Clouds',
    element: 'wind',
    theme: 'crags',
    recTier: 4,
    recLevel: '60–80',
    targetMins: '90–115m',
    width: 1800,
    height: 2000,
    spawn: { x: 446, y: 1770 },
    town: { id: 'hub_18', name: 'Cloudbase Camp', x: 260, y: 1770, radius: 150 },
    biomes: [
      { id: 'crags', name: 'Skybreak Steps', x: 0, y: 0, w: 1800, h: 2000 },
      { id: 'gale', name: 'Cloudbase', x: 0, y: 1460, w: 1800, h: 540 },
      { id: 'sanctum', name: 'Seraph\'s Landing', x: 520, y: 0, w: 760, h: 500 },
    ],
    props: [
      { type: 'road', x: 233, y: 1743, w: 1294, h: 54 },
      { type: 'road', x: 273, y: 1313, w: 1254, h: 54 },
      { type: 'road', x: 273, y: 873, w: 1294, h: 54 },
      { type: 'road', x: 1473, y: 1313, w: 54, h: 484 },
      { type: 'road', x: 273, y: 873, w: 54, h: 494 },
      { type: 'road', x: 873, y: 293, w: 54, h: 634 },
      ...circles('wind_spire', [
        [995, 131, 26], [805, 131, 26], [995, 409, 26], [805, 409, 26], [261, 1471, 28], [208, 1378, 25],
        [1486, 1275, 24], [1479, 1197, 26], [626, 1410, 27], [1698, 1069, 25], [1535, 272, 25], [1469, 241, 26],
        [461, 1601, 27], [745, 1099, 27], [924, 1963, 24], [580, 793, 26],
      ]),
      ...circles('rock', [
        [1679, 726, 28], [1728, 766, 28], [1730, 829, 28], [309, 155, 26], [390, 203, 32], [225, 115, 32],
        [192, 1456, 27], [1335, 780, 32], [1344, 713, 28], [1407, 783, 31], [68, 993, 28], [43, 1065, 29],
        [155, 1021, 30], [680, 1458, 27], [731, 1526, 27], [62, 1892, 30], [783, 653, 30], [728, 595, 29],
        [1496, 1867, 31], [1699, 982, 30], [1712, 1152, 28], [1569, 341, 29], [668, 1087, 27], [639, 761, 28],
        [663, 826, 30],
      ]),
      ...circles('crystal', [
        [1161, 69, 25], [1117, 36, 21],
      ]),
      ...circles('tree', [
        [39, 1962, 27], [1570, 1843, 24], [1566, 1779, 27], [494, 1537, 25], [923, 1895, 26], [853, 1893, 25],
      ]),
    ],
    enemySquads: [
      patrol('m18_patrol_1', 'Cloudbase Marauders', 'gale', 880, 1770, 4, 60, { gale_plume: 6, aether_dust: 3 }, [
        foe('Marauder Lancer', 'wind', 'front', 'brute', ['razor_feint', 'updraft_gust']),
        foe('Marauder Hulk', 'earth', 'front', 'wall', ['crag_breaker', 'quake_slam']),
        foe('Marauder Slinger', 'fire', 'back', 'caster', ['ember_bolt', 'cinder_pierce']),
        foe('Marauder Harrier', 'wind', 'back', 'swift', ['gale_slash', 'cyclone_rend']),
        foe('Marauder Mender', 'water', 'back', 'mender', ['tide_lance', 'soothing_rain']),
      ]),
      patrol('m18_patrol_2', 'Skyblade Dancers', 'gale', 1500, 1530, 4, 65, { gale_plume: 6, tide_pearl: 3, aether_dust: 3, prism_core: 2 }, [
        foe('Skyblade Assassin', 'wind', 'front', 'striker', ['razor_feint', 'cyclone_rend']),
        foe('Skyblade Knight', 'wind', 'front', 'brute', ['razor_feint', 'sky_flurry']),
        foe('Skyblade Skywing', 'wind', 'back', 'swift', ['gale_slash', 'cyclone_rend']),
        foe('Skyblade Herald', 'wind', 'back', 'caster', ['gale_slash', 'tailwind_pulse']),
        foe('Skyblade Adept', 'water', 'back', 'mender', ['tide_lance', 'glacier_wall']),
      ]),
      patrol('m18_patrol_3', 'Lightning Wardens', 'crags', 820, 1340, 4, 70, { gale_plume: 6, aether_dust: 3 }, [
        foe('Lightning Bastion', 'earth', 'front', 'wall', ['stone_bash', 'thorn_bastion']),
        foe('Lightning Lancer', 'wind', 'front', 'brute', ['sky_flurry', 'updraft_gust']),
        foe('Lightning Arcanist', 'fire', 'back', 'caster', ['inferno_nova', 'ember_bolt']),
        foe('Lightning Wisp', 'prism', 'back', 'swift', ['prism_dart', 'refraction_beam']),
        foe('Lightning Oracle', 'aether', 'back', 'caster', ['aether_pulse', 'aether_lance']),
      ]),
      patrol('m18_patrol_4', 'Seraph Vanguard', 'crags', 320, 1100, 4, 75, { gale_plume: 6, stone_core: 3, aether_dust: 3, prism_core: 2, apex_sigil: 1 }, [
        foe('Seraph Knight', 'wind', 'front', 'brute', ['razor_feint', 'sky_flurry']),
        foe('Seraph Bastion', 'aether', 'front', 'wall', ['aether_pulse', 'null_barrier']),
        foe('Seraph Sage', 'wind', 'back', 'caster', ['cyclone_rend', 'sky_flurry']),
        foe('Seraph Scout', 'wind', 'back', 'swift', ['gale_slash', 'razor_feint']),
        foe('Seraph Priest', 'water', 'back', 'mender', ['tide_lance', 'glacier_wall']),
      ]),
      guardian('m18_guardian_1', 'Skybreak Wyvern', 'crags', 1500, 880, 4, 78, { gale_plume: 8, aether_dust: 5, prism_core: 3, apex_sigil: 1 }, [
        foe('Skybreak Wyvern', 'wind', 'front', 'guardian', ['sky_flurry', 'cyclone_rend', 'razor_feint']),
        foe('Wyvern Knight', 'wind', 'front', 'brute', ['razor_feint', 'updraft_gust']),
        foe('Wyvern Skywing', 'wind', 'back', 'swift', ['gale_slash', 'cyclone_rend']),
        foe('Wyvern Caller', 'wind', 'back', 'caster', ['gale_slash', 'tailwind_pulse']),
      ], {
        guardsChest: 'm18_c4',
        mechanic: 'gale_tempo',
        mechanicName: 'Skybreak Tempo',
        mechanicTip: 'Accelerates until it never stops acting — end it fast with Ashara\'s executes or lock it with Veyra!',
      }),
      boss('m18_boss_1', 'Skybreak Seraph', 'sanctum', 900, 270, 4, 80, { gale_plume: 10, aether_dust: 6, prism_core: 4, apex_sigil: 2 }, [
        foe('Skybreak Seraph', 'wind', 'back', 'boss', ['sky_flurry', 'cyclone_rend', 'updraft_gust']),
        foe('Halo Bastion', 'aether', 'front', 'wall', ['aether_pulse', 'null_barrier']),
        foe('Halo Knight', 'wind', 'front', 'brute', ['razor_feint', 'sky_flurry']),
        foe('Halo Archon', 'fire', 'back', 'caster', ['inferno_nova', 'ember_bolt']),
        foe('Halo Herald', 'wind', 'back', 'caster', ['gale_slash', 'tailwind_pulse']),
      ]),
    ],
    materialNodes: [
      { id: 'm18_n1', x: 78, y: 1754, mat: 'gale_plume', qty: 5 },
      { id: 'm18_n2', x: 509, y: 1411, mat: 'gale_plume', qty: 5 },
      { id: 'm18_n3', x: 784, y: 1465, mat: 'aether_dust', qty: 3 },
      { id: 'm18_n4', x: 532, y: 1043, mat: 'gale_plume', qty: 6 },
      { id: 'm18_n5', x: 412, y: 728, mat: 'gale_plume', qty: 6 },
      { id: 'm18_n6', x: 837, y: 842, mat: 'aether_dust', qty: 3 },
      { id: 'm18_n7', x: 116, y: 609, mat: 'gale_plume', qty: 6 },
      { id: 'm18_n8', x: 1634, y: 1427, mat: 'gale_plume', qty: 6 },
      { id: 'm18_n9', x: 700, y: 244, mat: 'apex_sigil', qty: 1 },
    ],
    silverCaches: [
      { id: 'm18_s1', x: 107, y: 1469, amount: 925 },
      { id: 'm18_s2', x: 689, y: 1911, amount: 1050 },
      { id: 'm18_s3', x: 164, y: 1118, amount: 1200 },
      { id: 'm18_s4', x: 1055, y: 1853, amount: 1325 },
      { id: 'm18_s5', x: 1181, y: 1222, amount: 1450 },
      { id: 'm18_s6', x: 1375, y: 1600, amount: 1600 },
      { id: 'm18_s7', x: 1154, y: 682, amount: 1725 },
      { id: 'm18_s8', x: 1550, y: 1081, amount: 1875 },
      { id: 'm18_s9', x: 1292, y: 213, amount: 2000 },
    ],
    chests: [
      chest({ id: 'm18_c1', x: 1660, y: 1880, label: 'Balloonist\'s Trunk', guardedBy: null, silver: 1475, gold: 21, tome: 'sky_flurry' }),
      chest({ id: 'm18_c2', x: 170, y: 290, label: 'Cloud Shrine', guardedBy: null, silver: 1475, gold: 21, mats: { aether_dust: 9, prism_core: 5 } }),
      chest({ id: 'm18_c3', x: 1620, y: 250, label: 'Broken Halo', guardedBy: null, silver: 1475, gold: 21, equip: 'tempest_fangs' }),
      chest({ id: 'm18_c4', x: 1660, y: 800, label: 'Wyvern\'s Perch', guardedBy: 'm18_guardian_1', silver: 2450, gold: 102, equip: 'prism_scepter', mats: { prism_core: 4, apex_sigil: 2 } }),
    ],
    explorationBonus: { silver: 3075, gold: 110, mats: { gale_plume: 13, aether_dust: 7, prism_core: 3 } },
    unlocksNext: 'map_19',
    unlockReward: { type: 'char', charId: 'zephyra', label: 'Unlocks Zephyra (Wind Evasion Tank)' },
    teachingTip: 'The Seraph hides behind an Aether front line. Pierce, snipe or burn rows down with all four Fire heroes, and interrupt every charge.',
  },

  // ═══ MAP 19 · Refraction Vault ═══
  {
    id: 'map_19',
    index: 19,
    act: 2,
    name: 'Refraction Vault',
    subtitle: 'Hall of Infinite Mirrors',
    element: 'prism',
    theme: 'prism',
    recTier: 4,
    recLevel: '75–80 → T5 20',
    targetMins: '95–120m',
    width: 2300,
    height: 1600,
    spawn: { x: 476, y: 1330 },
    town: { id: 'hub_19', name: 'Last Lantern', x: 290, y: 1330, radius: 150 },
    biomes: [
      { id: 'prism', name: 'Mirror Halls', x: 0, y: 0, w: 2300, h: 1600 },
      { id: 'sanctum', name: 'Refraction Core', x: 1620, y: 0, w: 680, h: 640 },
      { id: 'ruins', name: 'Broken Gallery', x: 0, y: 0, w: 560, h: 720 },
    ],
    props: [
      { type: 'road', x: 263, y: 1303, w: 1784, h: 54 },
      { type: 'road', x: 673, y: 293, w: 1334, h: 54 },
      { type: 'road', x: 673, y: 293, w: 54, h: 1064 },
      { type: 'road', x: 1373, y: 293, w: 54, h: 1064 },
      ...circles('crystal', [
        [2075, 221, 26], [1885, 221, 26], [2075, 499, 26], [1885, 499, 26], [78, 1214, 23], [100, 1148, 23],
        [81, 1279, 21], [912, 1449, 22], [1058, 1050, 22], [1084, 1104, 25], [994, 1025, 24], [1309, 966, 26],
        [1753, 808, 22], [1745, 733, 21], [1695, 767, 26], [1571, 1064, 22], [1628, 1007, 24], [1614, 1095, 21],
        [498, 835, 22], [441, 814, 21], [2148, 837, 21], [2068, 841, 24], [2195, 879, 23], [1282, 1067, 20],
        [1231, 1160, 26], [1328, 1200, 23], [627, 1045, 20], [574, 996, 20], [599, 371, 24], [523, 376, 25],
        [633, 318, 26], [2229, 1370, 25], [2178, 1339, 24], [862, 660, 23], [1674, 537, 26], [1479, 169, 23],
        [1448, 225, 23], [890, 424, 21], [952, 405, 25], [848, 383, 22],
      ]),
      ...circles('rock', [
        [95, 244, 28], [110, 183, 28], [166, 154, 28],
      ]),
      ...circles('pillar', [
        [916, 1527, 26], [990, 1444, 25], [1293, 911, 25], [560, 856, 25], [1292, 1140, 25], [637, 990, 24],
        [600, 1096, 24], [1653, 148, 25], [1673, 90, 26], [1673, 230, 26], [2185, 1432, 25], [785, 648, 25],
        [1735, 503, 25],
      ]),
    ],
    enemySquads: [
      patrol('m19_patrol_1', 'Mirrorborn Hunters', 'prism', 1050, 1330, 4, 75, { prism_core: 3, aether_dust: 3, stone_core: 6, apex_sigil: 1 }, [
        foe('Mirrorborn Stalker', 'prism', 'front', 'striker', ['prism_dart', 'refraction_beam']),
        foe('Mirrorborn Hulk', 'earth', 'front', 'wall', ['crag_breaker', 'thorn_bastion']),
        foe('Mirrorborn Caller', 'water', 'back', 'caster', ['tidal_surge', 'tidal_detonate']),
        foe('Mirrorborn Weaver', 'fire', 'back', 'caster', ['flame_sweep', 'cinder_execute']),
        foe('Mirrorborn Skywing', 'wind', 'back', 'swift', ['razor_feint', 'cyclone_rend']),
      ]),
      patrol('m19_patrol_2', 'Inverted Knights', 'prism', 700, 850, 4, 78, { prism_core: 3, aether_dust: 3, tide_pearl: 6, apex_sigil: 1 }, [
        foe('Inverted Knight', 'prism', 'front', 'brute', ['refraction_beam', 'shatter_nova']),
        foe('Inverted Bastion', 'aether', 'front', 'wall', ['aether_pulse', 'null_barrier']),
        foe('Inverted Oracle', 'prism', 'back', 'caster', ['prism_dart', 'prismatic_nova']),
        foe('Inverted Scout', 'wind', 'back', 'swift', ['razor_feint', 'cyclone_rend']),
        foe('Inverted Mender', 'water', 'back', 'mender', ['tide_lance', 'soothing_rain']),
      ]),
      patrol('m19_patrol_3', 'Gallery of Selves', 'prism', 1400, 850, 4, 80, { prism_core: 3, aether_dust: 3, ember_shard: 6, apex_sigil: 1 }, [
        foe('Reflected Bulwark', 'earth', 'front', 'wall', ['crag_breaker', 'bulwark_stance']),
        foe('Reflected Lancer', 'water', 'front', 'brute', ['riptide_pull', 'frost_shackle']),
        foe('Reflected Arcanist', 'fire', 'back', 'caster', ['inferno_nova', 'cinder_pierce']),
        foe('Reflected Harrier', 'wind', 'back', 'swift', ['razor_feint', 'sky_flurry']),
        foe('Reflected Chanter', 'aether', 'back', 'mender', ['aether_pulse', 'harmonic_surge']),
      ]),
      patrol('m19_patrol_4', 'Core Custodians', 'prism', 1060, 330, 5, 10, { prism_core: 3, aether_dust: 3, gale_plume: 6, apex_sigil: 1 }, [
        foe('Custodian Knight', 'prism', 'front', 'brute', ['refraction_beam', 'shatter_nova']),
        foe('Custodian Bastion', 'earth', 'front', 'wall', ['stone_bash', 'thorn_bastion']),
        foe('Custodian Archon', 'prism', 'back', 'caster', ['prismatic_nova', 'refraction_beam']),
        foe('Custodian Sage', 'aether', 'back', 'caster', ['aether_lance', 'astral_judgment']),
        foe('Custodian Priest', 'water', 'back', 'mender', ['tide_lance', 'glacier_wall']),
      ]),
      guardian('m19_guardian_1', 'Prismatic Sphinx', 'ruins', 310, 340, 5, 14, { prism_core: 5, aether_dust: 5, apex_sigil: 1 }, [
        foe('Prismatic Sphinx', 'prism', 'front', 'guardian', ['shatter_nova', 'refraction_beam', 'prismatic_nova']),
        foe('Sphinx Sentinel', 'earth', 'front', 'wall', ['stone_bash', 'thorn_bastion']),
        foe('Sphinx Oracle', 'aether', 'back', 'caster', ['aether_pulse', 'aether_lance']),
        foe('Sphinx Wisp', 'prism', 'back', 'swift', ['prism_dart']),
      ], {
        guardsChest: 'm19_c4',
        mechanic: 'prism_shift',
        mechanicName: 'Riddle of Color',
        mechanicTip: 'Swaps element every 2 turns — bring Vex plus four elements so someone always hits Weakness!',
      }),
      boss('m19_boss_1', 'The Infinite Refraction', 'sanctum', 1980, 360, 5, 20, { prism_core: 5, aether_dust: 6, apex_sigil: 2 }, [
        foe('Infinite Refraction', 'prism', 'back', 'boss', ['shatter_nova', 'prismatic_nova', 'refraction_beam']),
        foe('Refraction Bastion', 'aether', 'front', 'wall', ['aether_pulse', 'null_barrier']),
        foe('Refraction Knight', 'prism', 'front', 'brute', ['refraction_beam', 'shatter_nova']),
        foe('Refraction Sage', 'wind', 'back', 'caster', ['cyclone_rend', 'sky_flurry']),
        foe('Refraction Mender', 'water', 'back', 'mender', ['tide_lance', 'glacier_wall']),
      ], {
        mechanic: 'prism_shift',
        mechanicName: 'Infinite Shift',
        mechanicTip: 'Shifts element every 2 turns — Prime it with anything, then Reaction to stop the charge!',
      }),
    ],
    materialNodes: [
      { id: 'm19_n1', x: 82, y: 1478, mat: 'prism_core', qty: 3 },
      { id: 'm19_n2', x: 406, y: 577, mat: 'tide_pearl', qty: 6 },
      { id: 'm19_n3', x: 1123, y: 1028, mat: 'prism_core', qty: 3 },
      { id: 'm19_n4', x: 823, y: 499, mat: 'stone_core', qty: 6 },
      { id: 'm19_n5', x: 1514, y: 1217, mat: 'prism_core', qty: 3 },
      { id: 'm19_n6', x: 840, y: 120, mat: 'gale_plume', qty: 6 },
      { id: 'm19_n7', x: 1791, y: 1465, mat: 'prism_core', qty: 3 },
      { id: 'm19_n8', x: 1730, y: 400, mat: 'ember_shard', qty: 6 },
      { id: 'm19_n9', x: 1756, y: 115, mat: 'apex_sigil', qty: 1 },
    ],
    silverCaches: [
      { id: 'm19_s1', x: 819, y: 1194, amount: 1125 },
      { id: 'm19_s2', x: 913, y: 801, amount: 1275 },
      { id: 'm19_s3', x: 1207, y: 1462, amount: 1450 },
      { id: 'm19_s4', x: 1188, y: 730, amount: 1600 },
      { id: 'm19_s5', x: 460, y: 112, amount: 1775 },
      { id: 'm19_s6', x: 1513, y: 753, amount: 1925 },
      { id: 'm19_s7', x: 1328, y: 208, amount: 2100 },
      { id: 'm19_s8', x: 2121, y: 892, amount: 2250 },
      { id: 'm19_s9', x: 2211, y: 440, amount: 2425 },
      { id: 'm19_s10', x: 2075, y: 110, amount: 2575 },
    ],
    chests: [
      chest({ id: 'm19_c1', x: 2110, y: 1240, label: 'Lantern Reserve', guardedBy: null, silver: 1775, gold: 22, tome: 'shatter_nova' }),
      chest({ id: 'm19_c2', x: 1860, y: 870, label: 'Mirror Alcove', guardedBy: null, silver: 1775, gold: 22, mats: { aether_dust: 9, prism_core: 5 } }),
      chest({ id: 'm19_c3', x: 340, y: 900, label: 'Shattered Frame', guardedBy: null, silver: 1775, gold: 22, equip: 'maelstrom_locket' }),
      chest({ id: 'm19_c4', x: 170, y: 230, label: 'Sphinx\'s Answer', guardedBy: 'm19_guardian_1', silver: 2975, gold: 107, equip: 'refraction_crown', mats: { prism_core: 4, apex_sigil: 2 } }),
    ],
    explorationBonus: { silver: 3700, gold: 115, mats: { prism_core: 8, aether_dust: 8 } },
    unlocksNext: 'map_20',
    unlockReward: { type: 'char', charId: 'nyx', label: 'Unlocks Nyx (Prism Amplifier)' },
    teachingTip: 'Everything here is glass: you hit for 1.5× and so do they. Taunt tanks, Aether anchors and constant Reactions win. Start Ascending to Tier 5.',
  },

  // ═══ MAP 20 · Shattered Convergence ═══
  {
    id: 'map_20',
    index: 20,
    act: 2,
    name: 'Shattered Convergence',
    subtitle: 'Grand Finale',
    element: 'aether',
    theme: 'sanctum',
    recTier: 5,
    recLevel: '60–100',
    targetMins: '100–120m',
    width: 2400,
    height: 1700,
    spawn: { x: 1200, y: 1255 },
    town: { id: 'hub_20', name: 'The Last Hearth', x: 1200, y: 1470, radius: 180 },
    biomes: [
      { id: 'sanctum', name: 'Convergence Heart', x: 0, y: 0, w: 2400, h: 1700 },
      { id: 'ember', name: 'Sundered Forge', x: 0, y: 0, w: 760, h: 640 },
      { id: 'trench', name: 'Sundered Deep', x: 1640, y: 0, w: 760, h: 640 },
      { id: 'gale', name: 'Sundered Sky', x: 0, y: 1100, w: 720, h: 600 },
      { id: 'cavern', name: 'Sundered Stone', x: 1680, y: 1100, w: 720, h: 600 },
      { id: 'prism', name: 'The Fracture', x: 860, y: 480, w: 680, h: 460 },
    ],
    props: [
      { type: 'road', x: 353, y: 973, w: 1694, h: 54 },
      { type: 'road', x: 1173, y: 273, w: 54, h: 1224 },
      ...circles('crystal', [
        [1295, 111, 26], [1105, 111, 26], [1295, 389, 26], [1105, 389, 26], [1610, 1112, 23], [1638, 1061, 21],
        [427, 812, 23], [1579, 1400, 23], [224, 1041, 20], [250, 977, 22], [182, 1095, 20], [889, 1127, 23],
        [931, 1501, 24], [864, 1517, 23], [916, 1425, 22], [2026, 1139, 20], [1800, 73, 23], [1766, 117, 21],
        [1808, 152, 26], [690, 624, 20], [223, 823, 24], [168, 864, 23], [2091, 855, 22], [624, 1059, 20],
      ]),
      ...circles('rock', [
        [2243, 124, 28], [2299, 153, 28], [2315, 213, 28], [1963, 1169, 29], [2087, 1172, 26],
      ]),
      ...circles('pillar', [
        [1537, 1121, 26], [1065, 1103, 24], [1001, 1088, 25], [1064, 1185, 25], [423, 755, 25], [472, 696, 24],
        [1517, 1366, 25], [1519, 236, 24], [1539, 312, 26], [839, 1069, 26], [725, 679, 25], [2070, 912, 26],
        [680, 1082, 25],
      ]),
      ...circles('lava_pool', [
        [450, 240, 47], [475, 339, 45], [300, 290, 45], [248, 369, 43], [708, 125, 52], [620, 189, 48],
      ]),
      ...circles('tide_pool', [
        [2205, 476, 42], [2298, 437, 41],
      ]),
      ...circles('wind_spire', [
        [520, 1606, 24], [462, 1549, 26],
      ]),
    ],
    enemySquads: [
      patrol('m20_patrol_1', 'Fallen Champions', 'sanctum', 1200, 1080, 5, 60, { stone_core: 8, aether_dust: 5, prism_core: 2, apex_sigil: 1 }, [
        foe('Fallen Titan', 'earth', 'front', 'wall', ['crag_breaker', 'thorn_bastion']),
        foe('Fallen Knight', 'fire', 'front', 'brute', ['searing_brand', 'cinder_execute']),
        foe('Fallen Oracle', 'water', 'back', 'caster', ['tidal_surge', 'tidal_detonate']),
        foe('Fallen Skywing', 'wind', 'back', 'swift', ['razor_feint', 'sky_flurry']),
        foe('Fallen Priest', 'water', 'back', 'mender', ['tide_lance', 'soothing_rain']),
      ]),
      patrol('m20_patrol_2', 'Forge & Sky Remnants', 'sanctum', 440, 1000, 5, 70, { tide_pearl: 8, aether_dust: 5, prism_core: 2, apex_sigil: 1 }, [
        foe('Remnant Juggernaut', 'earth', 'front', 'wall', ['crag_breaker', 'quake_slam']),
        foe('Remnant Lancer', 'fire', 'front', 'brute', ['cinder_pierce', 'cinder_execute']),
        foe('Remnant Archon', 'fire', 'back', 'caster', ['inferno_nova', 'flame_sweep']),
        foe('Remnant Harrier', 'wind', 'back', 'swift', ['razor_feint', 'cyclone_rend']),
        foe('Remnant Herald', 'wind', 'back', 'caster', ['sky_flurry', 'tailwind_pulse']),
      ]),
      patrol('m20_patrol_3', 'Deep & Stone Remnants', 'sanctum', 1960, 1000, 5, 80, { ember_shard: 8, aether_dust: 5, prism_core: 2, apex_sigil: 1 }, [
        foe('Remnant Colossus', 'water', 'front', 'wall', ['tidal_surge', 'bulwark_stance']),
        foe('Remnant Reaver', 'water', 'front', 'brute', ['riptide_pull', 'frost_shackle']),
        foe('Remnant Sage', 'earth', 'back', 'caster', ['quake_slam', 'crag_breaker']),
        foe('Remnant Caller', 'water', 'back', 'caster', ['tidal_detonate', 'tidal_surge']),
        foe('Remnant Mender', 'water', 'back', 'mender', ['tide_lance', 'glacier_wall']),
      ]),
      patrol('m20_patrol_4', 'Convergence Heralds', 'prism', 1200, 690, 5, 90, { gale_plume: 8, aether_dust: 5, prism_core: 2, apex_sigil: 1 }, [
        foe('Herald Knight', 'prism', 'front', 'brute', ['shatter_nova', 'refraction_beam']),
        foe('Herald Bastion', 'aether', 'front', 'wall', ['aether_pulse', 'null_barrier']),
        foe('Herald Archon', 'prism', 'back', 'caster', ['prismatic_nova', 'shatter_nova']),
        foe('Herald Sage', 'aether', 'back', 'caster', ['astral_judgment', 'aether_lance']),
        foe('Herald Chanter', 'aether', 'back', 'mender', ['aether_pulse', 'harmonic_surge']),
      ]),
      guardian('m20_guardian_1', 'Sixfold Worldserpent', 'trench', 2090, 320, 5, 95, { ember_shard: 9, aether_dust: 5, prism_core: 3, apex_sigil: 2 }, [
        foe('Sixfold Worldserpent', 'prism', 'front', 'guardian', ['shatter_nova', 'refraction_beam', 'tidal_detonate']),
        foe('Serpent Bastion', 'earth', 'front', 'wall', ['stone_bash', 'thorn_bastion']),
        foe('Serpent Archon', 'fire', 'back', 'caster', ['inferno_nova', 'cinder_pierce']),
        foe('Serpent Oracle', 'aether', 'back', 'caster', ['aether_lance', 'astral_judgment']),
        foe('Serpent Mender', 'water', 'back', 'mender', ['tide_lance', 'glacier_wall']),
      ], {
        guardsChest: 'm20_c4',
        mechanic: 'prism_shift',
        mechanicName: 'Sixfold Coil',
        mechanicTip: 'Sheds its element every 2 turns — rotate two carries of different elements and keep Nyx amplifying!',
      }),
      boss('m20_boss_1', 'Apex Convergence', 'sanctum', 1200, 250, 5, 100, { ember_shard: 11, aether_dust: 6, prism_core: 4, apex_sigil: 3 }, [
        foe('Apex Convergence', 'prism', 'back', 'boss', ['prismatic_nova', 'shatter_nova', 'astral_judgment']),
        foe('Convergence Titan', 'earth', 'front', 'wall', ['crag_breaker', 'thorn_bastion']),
        foe('Aether Sovereign', 'aether', 'front', 'brute', ['aether_lance', 'null_barrier']),
        foe('Inferno Archon', 'fire', 'back', 'caster', ['inferno_nova', 'cinder_execute']),
        foe('Abyss Mender', 'water', 'back', 'mender', ['tide_lance', 'glacier_wall']),
      ], {
        mechanic: 'prism_shift',
        mechanicName: 'Convergence',
        mechanicTip: 'Cycles through every element — Resonance, interrupts and a Lv.100 core squad are all required!',
      }),
    ],
    materialNodes: [
      { id: 'm20_n1', x: 999, y: 1426, mat: 'aether_dust', qty: 4 },
      { id: 'm20_n2', x: 1632, y: 1582, mat: 'tide_pearl', qty: 7 },
      { id: 'm20_n3', x: 615, y: 1613, mat: 'aether_dust', qty: 4 },
      { id: 'm20_n4', x: 1883, y: 1295, mat: 'stone_core', qty: 7 },
      { id: 'm20_n5', x: 1725, y: 922, mat: 'aether_dust', qty: 4 },
      { id: 'm20_n6', x: 519, y: 767, mat: 'gale_plume', qty: 7 },
      { id: 'm20_n7', x: 1850, y: 588, mat: 'aether_dust', qty: 4 },
      { id: 'm20_n8', x: 100, y: 937, mat: 'ember_shard', qty: 7 },
      { id: 'm20_n9', x: 551, y: 411, mat: 'aether_dust', qty: 4 },
      { id: 'm20_n10', x: 1860, y: 98, mat: 'apex_sigil', qty: 2 },
    ],
    silverCaches: [
      { id: 'm20_s1', x: 1353, y: 1302, amount: 1350 },
      { id: 'm20_s2', x: 1330, y: 904, amount: 1550 },
      { id: 'm20_s3', x: 796, y: 938, amount: 1750 },
      { id: 'm20_s4', x: 533, y: 1236, amount: 1950 },
      { id: 'm20_s5', x: 965, y: 599, amount: 2125 },
      { id: 'm20_s6', x: 2118, y: 1098, amount: 2325 },
      { id: 'm20_s7', x: 1382, y: 354, amount: 2525 },
      { id: 'm20_s8', x: 851, y: 294, amount: 2725 },
      { id: 'm20_s9', x: 2292, y: 723, amount: 2925 },
      { id: 'm20_s10', x: 564, y: 77, amount: 3125 },
    ],
    chests: [
      chest({ id: 'm20_c1', x: 200, y: 210, label: 'Ember of the First Cycle', guardedBy: null, silver: 2150, gold: 23, tome: 'astral_judgment' }),
      chest({ id: 'm20_c2', x: 200, y: 1530, label: 'Feather of the First Cycle', guardedBy: null, silver: 2150, gold: 23, mats: { prism_core: 8, apex_sigil: 4 } }),
      chest({ id: 'm20_c3', x: 2210, y: 1530, label: 'Stone of the First Cycle', guardedBy: null, silver: 2150, gold: 23, equip: 'sovereign_mail' }),
      chest({ id: 'm20_c4', x: 2240, y: 200, label: 'Worldserpent\'s Egg', guardedBy: 'm20_guardian_1', silver: 3600, gold: 112, equip: 'worldheart_crest', mats: { prism_core: 5, apex_sigil: 2 } }),
    ],
    explorationBonus: { silver: 4500, gold: 120, mats: { aether_dust: 12, prism_core: 10, apex_sigil: 5 } },
    unlocksNext: null,
    unlockReward: { type: 'system', system: 'endgame_pin', label: 'Grand Convergence Crown (Act II Complete)' },
    teachingTip: 'Everything you have built meets here. Bring a Tier 5 squad, broad Global Bonuses, a full Gear Set and a saved Loadout for each fight.',
  },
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
