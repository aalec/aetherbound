/**
 * Open 2D World map (2400 x 1700 px) with seamless biomes, Hearthhaven Town hub,
 * visible enemy squads (NO tall grass!), gatherable material nodes, and treasure chests.
 */
export const WORLD_W = 2400;
export const WORLD_H = 1700;

export const TOWN = {
  id: 'hearthhaven',
  name: 'Hearthhaven Town',
  x: 420,
  y: 860,
  radius: 135,
  gateX: 550,
  gateY: 860,
};

export const BIOMES = [
  { id: 'meadow', name: 'Hearth Meadows', x: 0, y: 500, w: 1050, h: 720, ground: '#2d583c', accent: '#396d4b' },
  { id: 'quarry', name: 'Crag Quarry', x: 0, y: 0, w: 1350, h: 520, ground: '#4b4338', accent: '#5f5547' },
  { id: 'gale',   name: 'Gale Ridge', x: 0, y: 1200, w: 1200, h: 500, ground: '#28524d', accent: '#346b65' },
  { id: 'river',  name: 'Tide Basin', x: 980, y: 420, w: 520, h: 860, ground: '#244e5a', accent: '#2f6574' },
  { id: 'ember',  name: 'Ember Basalt Flats', x: 1180, y: 1120, w: 1220, h: 580, ground: '#4a2b25', accent: '#61382f' },
  { id: 'ruins',  name: 'Sunken Prism Ruins', x: 1460, y: 0, w: 940, h: 1150, ground: '#2a2442', accent: '#3a3159' },
];

// Decorative landmarks / props rendered cleanly on the canvas
export const PROPS = [
  // River channel + wooden bridges
  { type: 'river', x: 1140, y: 0, w: 110, h: 1700 },
  { type: 'bridge', x: 1122, y: 810, w: 146, h: 92 },
  { type: 'bridge', x: 1122, y: 290, w: 146, h: 80 },
  { type: 'bridge', x: 1122, y: 1370, w: 146, h: 80 },

  // Dirt roads radiating from Town
  { type: 'road', x: 420, y: 830, w: 1180, h: 56 },
  { type: 'road', x: 640, y: 280, w: 54, h: 1140 },
  { type: 'road', x: 1560, y: 320, w: 54, h: 1120 },

  // Trees, boulders, ruins pillars (non-blocking visual polish + light collisions for big stones)
  { type: 'tree', x: 200, y: 620, r: 28 },
  { type: 'tree', x: 290, y: 580, r: 24 },
  { type: 'tree', x: 760, y: 660, r: 28 },
  { type: 'tree', x: 840, y: 710, r: 24 },
  { type: 'tree', x: 790, y: 1030, r: 28 },
  { type: 'tree', x: 300, y: 1110, r: 26 },
  { type: 'tree', x: 180, y: 1020, r: 24 },

  { type: 'rock', x: 350, y: 220, r: 30 },
  { type: 'rock', x: 520, y: 180, r: 26 },
  { type: 'rock', x: 860, y: 240, r: 32 },
  { type: 'rock', x: 960, y: 140, r: 26 },

  { type: 'lava_pool', x: 1430, y: 1480, r: 62 },
  { type: 'lava_pool', x: 1840, y: 1320, r: 54 },

  { type: 'pillar', x: 1750, y: 660, r: 26 },
  { type: 'pillar', x: 1750, y: 920, r: 26 },
  { type: 'pillar', x: 2050, y: 660, r: 26 },
  { type: 'pillar', x: 2050, y: 920, r: 26 },
  { type: 'pillar', x: 1860, y: 250, r: 26 },
  { type: 'pillar', x: 2120, y: 250, r: 26 },
];

/**
 * Visible enemy squads on the open-world map.
 * Each squad has up to 5 enemies (2 Front + 3 Back), scaling cleanly from Tier 1 to Tier 5.
 */
export const ENEMY_SQUADS = [
  // === TIER 1 STARTER SQUADS (Near Hearthhaven) ===
  {
    id: 'en_meadow_scouts',
    name: 'Meadow Raiders',
    biome: 'meadow',
    x: 840,
    y: 860,
    tier: 1,
    level: 2,
    bronze: 30,
    silver: 18,
    mats: { gale_plume: 2, stone_core: 2 },
    units: [
      { name: 'Moss Golem', element: 'earth', row: 'front', hp: 90, atk: 27, def: 12, spd: 19, skills: ['stone_bash', 'bulwark_stance'] },
      { name: 'Bramble Fox', element: 'fire', row: 'front', hp: 74, atk: 30, def: 9, spd: 25, skills: ['ember_bolt'] },
      { name: 'Zephyr Imp', element: 'wind', row: 'back', hp: 64, atk: 27, def: 8, spd: 28, skills: ['gale_slash'] },
      { name: 'Dew Sprite', element: 'water', row: 'back', hp: 68, atk: 24, def: 9, spd: 23, skills: ['tide_lance', 'spring_mend'] },
    ],
  },
  {
    id: 'en_meadow_south',
    name: 'Stream Bandits',
    biome: 'meadow',
    x: 920,
    y: 1070,
    tier: 1,
    level: 4,
    bronze: 42,
    silver: 26,
    mats: { tide_pearl: 2, ember_shard: 2 },
    units: [
      { name: 'Pebble Guard', element: 'earth', row: 'front', hp: 118, atk: 32, def: 14, spd: 21, skills: ['stone_bash'] },
      { name: 'River Hound', element: 'water', row: 'front', hp: 102, atk: 35, def: 12, spd: 26, skills: ['tide_lance'] },
      { name: 'Spark Acolyte', element: 'fire', row: 'back', hp: 88, atk: 37, def: 10, spd: 28, skills: ['ember_bolt', 'flame_sweep'] },
      { name: 'Tide Mender', element: 'water', row: 'back', hp: 92, atk: 29, def: 11, spd: 25, skills: ['tide_lance', 'spring_mend'] },
    ],
  },

  // === QUARRY (Quest: Quarry Clearing) ===
  {
    id: 'en_quarry_pack',
    name: 'Stoneback Pack',
    biome: 'quarry',
    x: 690,
    y: 260,
    tier: 1,
    level: 5,
    bronze: 55,
    silver: 35,
    mats: { stone_core: 3, gale_plume: 2 },
    units: [
      { name: 'Craghorn', element: 'earth', row: 'front', hp: 145, atk: 40, def: 18, spd: 23, skills: ['stone_bash', 'bulwark_stance', 'quake_slam'] },
      { name: 'Shale Bruiser', element: 'earth', row: 'front', hp: 128, atk: 42, def: 16, spd: 25, skills: ['stone_bash', 'crag_breaker'] },
      { name: 'Dust Harrier', element: 'wind', row: 'back', hp: 98, atk: 38, def: 12, spd: 34, skills: ['gale_slash', 'updraft_gust'] },
      { name: 'Cinder Slinger', element: 'fire', row: 'back', hp: 94, atk: 42, def: 11, spd: 30, skills: ['ember_bolt'] },
      { name: 'Quarry Adept', element: 'water', row: 'back', hp: 102, atk: 34, def: 13, spd: 28, skills: ['tide_lance', 'spring_mend'] },
    ],
  },

  // === GALE RIDGE (Quest: Gale Ridge Recon) ===
  {
    id: 'en_gale_runners',
    name: 'Ridge Windrunners',
    biome: 'gale',
    x: 560,
    y: 1460,
    tier: 2,
    level: 8,
    bronze: 75,
    silver: 55,
    mats: { gale_plume: 4, aether_dust: 1 },
    units: [
      { name: 'Tempest Knight', element: 'wind', row: 'front', hp: 241, atk: 92, def: 27, spd: 48, skills: ['gale_slash', 'zephyr_veil'] },
      { name: 'Cliff Sentinel', element: 'earth', row: 'front', hp: 280, atk: 83, def: 35, spd: 34, skills: ['stone_bash', 'bulwark_stance'] },
      { name: 'Skywing', element: 'wind', row: 'back', hp: 192, atk: 99, def: 22, spd: 54, skills: ['gale_slash', 'cyclone_rend'] },
      { name: 'Mist Caller', element: 'water', row: 'back', hp: 203, atk: 76, def: 23, spd: 42, skills: ['tide_lance', 'tidal_surge', 'soothing_rain'] },
      { name: 'Gale Herald', element: 'wind', row: 'back', hp: 192, atk: 85, def: 23, spd: 50, skills: ['gale_slash', 'tailwind_pulse'] },
    ],
  },

  // === EMBER FLATS (Quest: Ember Outriders) ===
  {
    id: 'en_ember_vanguard',
    name: 'Scorched Vanguard',
    biome: 'ember',
    x: 1540,
    y: 1380,
    tier: 2,
    level: 9,
    bronze: 85,
    silver: 65,
    mats: { ember_shard: 4, aether_dust: 1 },
    units: [
      { name: 'Basalt Hulk', element: 'earth', row: 'front', hp: 319, atk: 83, def: 35, spd: 32, skills: ['stone_bash', 'quake_slam'] },
      { name: 'Ash Lancer', element: 'fire', row: 'front', hp: 260, atk: 94, def: 27, spd: 43, skills: ['ember_bolt', 'cinder_pierce'] },
      { name: 'Pyre Weaver', element: 'fire', row: 'back', hp: 218, atk: 99, def: 23, spd: 45, skills: ['ember_bolt', 'flame_sweep'] },
      { name: 'Smoke Scout', element: 'wind', row: 'back', hp: 211, atk: 83, def: 22, spd: 50, skills: ['gale_slash', 'updraft_gust'] },
      { name: 'Cinder Priest', element: 'fire', row: 'back', hp: 224, atk: 76, def: 24, spd: 41, skills: ['ember_bolt', 'hearth_ward'] },
    ],
  },

  // === RIVER BASIN ELITE (Quest: Echoes of Balance) ===
  {
    id: 'en_river_elite',
    name: 'Twin Tide Wardens',
    biome: 'river',
    x: 1340,
    y: 660,
    tier: 2,
    level: 11,
    elite: true,
    bronze: 110,
    silver: 95,
    gold: 30,
    mats: { tide_pearl: 5, aether_dust: 2 },
    units: [
      { name: 'Tide Colossus', element: 'water', row: 'front', hp: 583, atk: 120, def: 47, spd: 44, isBoss: true, skills: ['tide_lance', 'tidal_surge', 'riptide_pull'] },
      { name: 'Aether Guard', element: 'aether', row: 'front', hp: 363, atk: 110, def: 42, spd: 48, skills: ['aether_pulse', 'null_barrier'] },
      { name: 'Gale Oracle', element: 'wind', row: 'back', hp: 283, atk: 115, def: 31, spd: 60, skills: ['gale_slash', 'tailwind_pulse'] },
      { name: 'Surge Mender', element: 'water', row: 'back', hp: 290, atk: 98, def: 33, spd: 50, skills: ['tide_lance', 'soothing_rain'] },
      { name: 'Flame Scribe', element: 'fire', row: 'back', hp: 276, atk: 125, def: 29, spd: 52, skills: ['ember_bolt', 'flame_sweep'] },
    ],
  },

  // === RUINS GUARD (Tier 3 Farm) ===
  {
    id: 'en_ruins_sentinels',
    name: 'Ruins Sentinels',
    biome: 'ruins',
    x: 1690,
    y: 780,
    tier: 3,
    level: 13,
    bronze: 135,
    silver: 120,
    mats: { aether_dust: 4, prism_core: 1, stone_core: 4, tide_pearl: 3 },
    units: [
      { name: 'Obsidian Wall', element: 'earth', row: 'front', hp: 518, atk: 137, def: 53, spd: 43, skills: ['stone_bash', 'earthen_aegis', 'quake_slam'] },
      { name: 'Prism Stalker', element: 'prism', row: 'front', hp: 368, atk: 156, def: 33, spd: 61, skills: ['prism_dart', 'refraction_beam'] },
      { name: 'Aether Chanter', element: 'aether', row: 'back', hp: 390, atk: 124, def: 41, spd: 53, skills: ['aether_pulse', 'harmonic_surge', 'chrono_shift'] },
      { name: 'Storm Arcanist', element: 'wind', row: 'back', hp: 375, atk: 144, def: 35, spd: 67, skills: ['gale_slash', 'cyclone_rend'] },
      { name: 'Pyre Warden', element: 'fire', row: 'back', hp: 383, atk: 149, def: 33, spd: 57, skills: ['ember_bolt', 'flame_sweep'] },
    ],
  },

  // === TIER 3 STORY CLIMAX BOSS ===
  {
    id: 'en_story_boss',
    name: 'The Shattered Sovereign',
    biome: 'ruins',
    x: 2040,
    y: 790,
    tier: 3,
    level: 15,
    boss: true,
    bronze: 180,
    silver: 165,
    gold: 65,
    mats: { aether_dust: 5, prism_core: 3 },
    units: [
      { name: 'Sovereign Bulwark', element: 'earth', row: 'front', hp: 611, atk: 200, def: 63, spd: 53, skills: ['stone_bash', 'bulwark_stance', 'earthen_aegis'] },
      { name: 'Aether Sentinel', element: 'aether', row: 'front', hp: 553, atk: 192, def: 56, spd: 61, skills: ['aether_pulse', 'null_barrier'] },
      { name: 'Shattered Sovereign', element: 'prism', row: 'back', hp: 1215, atk: 231, def: 46, spd: 76, isBoss: true, skills: ['prism_dart', 'refraction_beam', 'prismatic_nova'] },
      { name: 'Tide Weaver', element: 'water', row: 'back', hp: 462, atk: 174, def: 43, spd: 63, skills: ['tide_lance', 'soothing_rain'] },
      { name: 'Ember Herald', element: 'fire', row: 'back', hp: 454, atk: 215, def: 40, spd: 67, skills: ['ember_bolt', 'hearth_ward', 'flame_sweep'] },
    ],
  },

  // === TIER 4 RUINS VAULT PATROL (Bridge Lv.15 -> Lv.22) ===
  {
    id: 'en_vault_guardians',
    name: 'Vault Guardians',
    biome: 'ruins',
    x: 1680,
    y: 320,
    tier: 4,
    level: 19,
    bronze: 210,
    silver: 200,
    mats: { aether_dust: 5, prism_core: 3, stone_core: 4, tide_pearl: 4 },
    units: [
      { name: 'Granite Golem', element: 'earth', row: 'front', hp: 823, atk: 209, def: 77, spd: 58, skills: ['crag_breaker', 'bulwark_stance', 'quake_slam'] },
      { name: 'Prism Reaver', element: 'prism', row: 'front', hp: 613, atk: 235, def: 49, spd: 82, skills: ['prism_dart', 'refraction_beam'] },
      { name: 'Gale Weaver', element: 'wind', row: 'back', hp: 639, atk: 214, def: 56, spd: 91, skills: ['cyclone_rend', 'updraft_gust'] },
      { name: 'Tide Warden', element: 'water', row: 'back', hp: 665, atk: 195, def: 60, spd: 74, skills: ['tidal_surge', 'soothing_rain'] },
      { name: 'Ember Arcanist', element: 'fire', row: 'back', hp: 639, atk: 230, def: 53, spd: 78, skills: ['cinder_pierce', 'flame_sweep'] },
    ],
  },

  // === TIER 4 LATE-GAME BOSS ===
  {
    id: 'en_postgame_t4',
    name: 'Monolith Warden [T4]',
    biome: 'ruins',
    x: 1990,
    y: 250,
    tier: 4,
    level: 23,
    boss: true,
    bronze: 280,
    silver: 275,
    gold: 110,
    mats: { prism_core: 5, apex_sigil: 2, aether_dust: 6 },
    units: [
      { name: 'Monolith Warden', element: 'earth', row: 'front', hp: 1961, atk: 457, def: 120, spd: 78, isBoss: true, skills: ['crag_breaker', 'quake_slam', 'earthen_aegis'] },
      { name: 'Aether Bastion', element: 'aether', row: 'front', hp: 1140, atk: 415, def: 103, spd: 89, skills: ['aether_pulse', 'null_barrier', 'chrono_shift'] },
      { name: 'Prism Lancer', element: 'prism', row: 'back', hp: 880, atk: 473, def: 73, spd: 110, skills: ['prism_dart', 'refraction_beam'] },
      { name: 'Cyclone Sage', element: 'wind', row: 'back', hp: 930, atk: 425, def: 82, spd: 121, skills: ['cyclone_rend', 'tailwind_pulse'] },
      { name: 'Abyss Mender', element: 'water', row: 'back', hp: 960, atk: 388, def: 86, spd: 98, skills: ['tidal_surge', 'soothing_rain'] },
    ],
  },

  // === TIER 5 SANCTUM OUTPOST (Bridge Lv.23 -> Lv.32) ===
  {
    id: 'en_apex_outpost',
    name: 'Sanctum Vanguard',
    biome: 'ember',
    x: 1860,
    y: 1460,
    tier: 5,
    level: 28,
    bronze: 340,
    silver: 340,
    mats: { prism_core: 5, apex_sigil: 2, ember_shard: 6, gale_plume: 5 },
    units: [
      { name: 'Magma Juggernaut', element: 'earth', row: 'front', hp: 1484, atk: 422, def: 129, spd: 84, skills: ['crag_breaker', 'quake_slam'] },
      { name: 'Solar Knight', element: 'fire', row: 'front', hp: 1312, atk: 462, def: 108, spd: 105, skills: ['cinder_pierce', 'flame_sweep'] },
      { name: 'Prism Seer', element: 'prism', row: 'back', hp: 1075, atk: 481, def: 82, spd: 128, skills: ['prism_dart', 'refraction_beam'] },
      { name: 'Zephyr Assassin', element: 'wind', row: 'back', hp: 1129, atk: 441, def: 90, spd: 139, skills: ['cyclone_rend', 'updraft_gust'] },
      { name: 'Aether Archon', element: 'aether', row: 'back', hp: 1236, atk: 408, def: 103, spd: 109, skills: ['aether_pulse', 'null_barrier'] },
    ],
  },

  // === TIER 5 APEX MASTERY BOSS ===
  {
    id: 'en_postgame_t5',
    name: 'Apex Prism Conduit [T5]',
    biome: 'ember',
    x: 2120,
    y: 1460,
    tier: 5,
    level: 33,
    boss: true,
    bronze: 460,
    silver: 460,
    gold: 180,
    mats: { apex_sigil: 4, prism_core: 7, aether_dust: 8 },
    units: [
      { name: 'Titan of Earth', element: 'earth', row: 'front', hp: 1968, atk: 636, def: 151, spd: 106, skills: ['crag_breaker', 'bulwark_stance', 'quake_slam'] },
      { name: 'Aether Sovereign', element: 'aether', row: 'front', hp: 1743, atk: 599, def: 134, spd: 123, skills: ['aether_pulse', 'null_barrier', 'harmonic_surge'] },
      { name: 'Apex Prism Conduit', element: 'prism', row: 'back', hp: 3009, atk: 688, def: 101, spd: 148, isBoss: true, skills: ['refraction_beam', 'prismatic_nova'] },
      { name: 'Inferno Archon', element: 'fire', row: 'back', hp: 1435, atk: 663, def: 109, spd: 136, skills: ['inferno_nova', 'hearth_ward'] },
      { name: 'Tempest Archon', element: 'wind', row: 'back', hp: 1404, atk: 630, def: 105, spd: 161, skills: ['updraft_gust', 'tailwind_pulse', 'cyclone_rend'] },
    ],
  },
];

// Gatherable material nodes across the open world
export const MATERIAL_NODES = [
  { id: 'n1', x: 740, y: 740, mat: 'stone_core', qty: 2 },
  { id: 'n2', x: 960, y: 950, mat: 'tide_pearl', qty: 2 },
  { id: 'n3', x: 460, y: 410, mat: 'stone_core', qty: 2 },
  { id: 'n4', x: 890, y: 310, mat: 'stone_core', qty: 3 },
  { id: 'n5', x: 310, y: 1380, mat: 'gale_plume', qty: 2 },
  { id: 'n6', x: 790, y: 1520, mat: 'gale_plume', qty: 3 },
  { id: 'n7', x: 1060, y: 600, mat: 'tide_pearl', qty: 2 },
  { id: 'n8', x: 1320, y: 980, mat: 'tide_pearl', qty: 3 },
  { id: 'n9', x: 1360, y: 1290, mat: 'ember_shard', qty: 2 },
  { id: 'n10', x: 1740, y: 1520, mat: 'ember_shard', qty: 3 },
  { id: 'n11', x: 1620, y: 540, mat: 'aether_dust', qty: 2 },
  { id: 'n12', x: 1920, y: 960, mat: 'aether_dust', qty: 2 },
  { id: 'n13', x: 2220, y: 510, mat: 'prism_core', qty: 1 },
  { id: 'n14', x: 1740, y: 190, mat: 'prism_core', qty: 2 },
];

// Collectible Bronze coin caches found across the open world (respawn on Town Rest)
export const BRONZE_CACHES = [
  { id: 'b1',  x: 610,  y: 960,  amount: 22 },
  { id: 'b2',  x: 870,  y: 580,  amount: 25 },
  { id: 'b3',  x: 1020, y: 740,  amount: 28 },
  { id: 'b4',  x: 310,  y: 320,  amount: 32 },
  { id: 'b5',  x: 1020, y: 190,  amount: 36 },
  { id: 'b6',  x: 430,  y: 1280, amount: 38 },
  { id: 'b7',  x: 960,  y: 1470, amount: 42 },
  { id: 'b8',  x: 1290, y: 470,  amount: 45 },
  { id: 'b9',  x: 1360, y: 1120, amount: 50 },
  { id: 'b10', x: 1640, y: 1240, amount: 55 },
  { id: 'b11', x: 1820, y: 560,  amount: 65 },
  { id: 'b12', x: 2180, y: 700,  amount: 75 },
];

// One-time Treasure Chests rewarding gear, tomes, Bronze & materials
export const CHESTS = [
  { id: 'c1', x: 260, y: 740,  label: 'Meadow Cache', bronze: 65, equip: 'iron_blade', desc: 'Found Iron Edge (+12 ATK) & 65 Bronze!' },
  { id: 'c2', x: 430, y: 160,  label: 'Quarry Lockbox', bronze: 90, equip: 'stone_plate', desc: 'Found Granite Plate (+55 HP, +16 DEF) & 90 Bronze!' },
  { id: 'c3', x: 240, y: 1550, label: 'Ridge Chest', bronze: 100, tome: 'zephyr_veil', desc: 'Found Zephyr Veil Tome & 100 Bronze!' },
  { id: 'c4', x: 1410, y: 510, label: 'Basin Reliquary', bronze: 130, equip: 'tide_censer', desc: 'Found Tide Censer (+25% Heal) & 130 Bronze!' },
  { id: 'c5', x: 1940, y: 1220,label: 'Basalt Vault', bronze: 180, equip: 'catalyst_ring', desc: 'Found Catalyst Band (+22% Reaction Dmg) & 180 Bronze!' },
  { id: 'c6', x: 2240, y: 980, label: 'Prism Coffer', bronze: 240, mats: { prism_core: 2, aether_dust: 3 }, desc: 'Found 2 Prism Cores, 3 Aether Dust & 240 Bronze!' },
];
