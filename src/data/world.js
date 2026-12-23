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
    gold: 55,
    mats: { gale_plume: 2, stone_core: 1 },
    units: [
      { name: 'Moss Golem', element: 'earth', row: 'front', hp: 82, atk: 18, def: 12, spd: 16, skills: ['stone_bash', 'bulwark_stance'] },
      { name: 'Bramble Fox', element: 'fire', row: 'front', hp: 66, atk: 20, def: 9, spd: 22, skills: ['ember_bolt'] },
      { name: 'Zephyr Imp', element: 'wind', row: 'back', hp: 58, atk: 19, def: 8, spd: 25, skills: ['gale_slash'] },
      { name: 'Dew Sprite', element: 'water', row: 'back', hp: 62, atk: 17, def: 9, spd: 20, skills: ['tide_lance', 'spring_mend'] },
    ],
  },
  {
    id: 'en_meadow_south',
    name: 'Stream Bandits',
    biome: 'meadow',
    x: 920,
    y: 1070,
    tier: 1,
    level: 3,
    gold: 68,
    mats: { tide_pearl: 2, ember_shard: 1 },
    units: [
      { name: 'Pebble Guard', element: 'earth', row: 'front', hp: 96, atk: 20, def: 14, spd: 16, skills: ['stone_bash'] },
      { name: 'River Hound', element: 'water', row: 'front', hp: 84, atk: 22, def: 11, spd: 21, skills: ['tide_lance'] },
      { name: 'Spark Acolyte', element: 'fire', row: 'back', hp: 72, atk: 24, def: 9, spd: 22, skills: ['ember_bolt', 'flame_sweep'] },
      { name: 'Tide Mender', element: 'water', row: 'back', hp: 74, atk: 19, def: 10, spd: 20, skills: ['tide_lance', 'spring_mend'] },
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
    level: 4,
    gold: 95,
    mats: { stone_core: 3, gale_plume: 1 },
    units: [
      { name: 'Craghorn', element: 'earth', row: 'front', hp: 132, atk: 25, def: 18, spd: 16, skills: ['stone_bash', 'bulwark_stance', 'quake_slam'] },
      { name: 'Shale Bruiser', element: 'earth', row: 'front', hp: 115, atk: 27, def: 16, spd: 18, skills: ['stone_bash', 'crag_breaker'] },
      { name: 'Dust Harrier', element: 'wind', row: 'back', hp: 88, atk: 24, def: 11, spd: 26, skills: ['gale_slash', 'updraft_gust'] },
      { name: 'Cinder Slinger', element: 'fire', row: 'back', hp: 84, atk: 26, def: 10, spd: 22, skills: ['ember_bolt'] },
      { name: 'Quarry Adept', element: 'water', row: 'back', hp: 92, atk: 22, def: 12, spd: 20, skills: ['tide_lance', 'spring_mend'] },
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
    level: 6,
    gold: 135,
    mats: { gale_plume: 3, aether_dust: 1 },
    units: [
      { name: 'Tempest Knight', element: 'wind', row: 'front', hp: 162, atk: 32, def: 18, spd: 29, skills: ['gale_slash', 'zephyr_veil'] },
      { name: 'Cliff Sentinel', element: 'earth', row: 'front', hp: 185, atk: 29, def: 24, spd: 18, skills: ['stone_bash', 'bulwark_stance'] },
      { name: 'Skywing', element: 'wind', row: 'back', hp: 130, atk: 34, def: 14, spd: 32, skills: ['gale_slash', 'cyclone_rend'] },
      { name: 'Mist Caller', element: 'water', row: 'back', hp: 138, atk: 28, def: 15, spd: 24, skills: ['tide_lance', 'tidal_surge', 'soothing_rain'] },
      { name: 'Gale Herald', element: 'wind', row: 'back', hp: 126, atk: 30, def: 14, spd: 30, skills: ['gale_slash', 'tailwind_pulse'] },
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
    level: 6,
    gold: 145,
    mats: { ember_shard: 3, aether_dust: 1 },
    units: [
      { name: 'Basalt Hulk', element: 'earth', row: 'front', hp: 192, atk: 31, def: 24, spd: 17, skills: ['stone_bash', 'quake_slam'] },
      { name: 'Ash Lancer', element: 'fire', row: 'front', hp: 156, atk: 36, def: 16, spd: 24, skills: ['ember_bolt', 'cinder_pierce'] },
      { name: 'Pyre Weaver', element: 'fire', row: 'back', hp: 134, atk: 38, def: 14, spd: 25, skills: ['ember_bolt', 'flame_sweep'] },
      { name: 'Smoke Scout', element: 'wind', row: 'back', hp: 128, atk: 32, def: 13, spd: 29, skills: ['gale_slash', 'updraft_gust'] },
      { name: 'Cinder Priest', element: 'fire', row: 'back', hp: 136, atk: 30, def: 15, spd: 23, skills: ['ember_bolt', 'hearth_ward'] },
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
    level: 8,
    elite: true,
    gold: 210,
    mats: { tide_pearl: 4, aether_dust: 2 },
    units: [
      { name: 'Tide Colossus', element: 'water', row: 'front', hp: 270, atk: 38, def: 26, spd: 22, isBoss: true, skills: ['tide_lance', 'tidal_surge', 'riptide_pull'] },
      { name: 'Aether Guard', element: 'aether', row: 'front', hp: 230, atk: 35, def: 25, spd: 24, skills: ['aether_pulse', 'null_barrier'] },
      { name: 'Gale Oracle', element: 'wind', row: 'back', hp: 175, atk: 38, def: 17, spd: 32, skills: ['gale_slash', 'tailwind_pulse'] },
      { name: 'Surge Mender', element: 'water', row: 'back', hp: 185, atk: 32, def: 18, spd: 25, skills: ['tide_lance', 'soothing_rain'] },
      { name: 'Flame Scribe', element: 'fire', row: 'back', hp: 172, atk: 42, def: 16, spd: 26, skills: ['ember_bolt', 'flame_sweep'] },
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
    level: 10,
    gold: 275,
    mats: { aether_dust: 3, prism_core: 1, stone_core: 3 },
    units: [
      { name: 'Obsidian Wall', element: 'earth', row: 'front', hp: 315, atk: 45, def: 32, spd: 20, skills: ['stone_bash', 'earthen_aegis', 'quake_slam'] },
      { name: 'Prism Stalker', element: 'prism', row: 'front', hp: 210, atk: 54, def: 18, spd: 31, skills: ['prism_dart', 'refraction_beam'] },
      { name: 'Aether Chanter', element: 'aether', row: 'back', hp: 240, atk: 42, def: 24, spd: 27, skills: ['aether_pulse', 'harmonic_surge', 'chrono_shift'] },
      { name: 'Storm Arcanist', element: 'wind', row: 'back', hp: 225, atk: 48, def: 20, spd: 34, skills: ['gale_slash', 'cyclone_rend'] },
      { name: 'Pyre Warden', element: 'fire', row: 'back', hp: 230, atk: 50, def: 19, spd: 28, skills: ['ember_bolt', 'flame_sweep'] },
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
    level: 12,
    boss: true,
    gold: 460,
    mats: { aether_dust: 5, prism_core: 3 },
    units: [
      { name: 'Sovereign Bulwark', element: 'earth', row: 'front', hp: 370, atk: 48, def: 36, spd: 22, skills: ['stone_bash', 'bulwark_stance', 'earthen_aegis'] },
      { name: 'Aether Sentinel', element: 'aether', row: 'front', hp: 340, atk: 48, def: 32, spd: 26, skills: ['aether_pulse', 'null_barrier'] },
      { name: 'Shattered Sovereign', element: 'prism', row: 'back', hp: 520, atk: 60, def: 26, spd: 31, isBoss: true, skills: ['prism_dart', 'refraction_beam', 'prismatic_nova'] },
      { name: 'Tide Weaver', element: 'water', row: 'back', hp: 290, atk: 44, def: 24, spd: 27, skills: ['tide_lance', 'soothing_rain'] },
      { name: 'Ember Herald', element: 'fire', row: 'back', hp: 285, atk: 55, def: 22, spd: 29, skills: ['ember_bolt', 'hearth_ward', 'flame_sweep'] },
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
    level: 17,
    boss: true,
    gold: 740,
    mats: { prism_core: 4, apex_sigil: 2, aether_dust: 5 },
    units: [
      { name: 'Monolith Warden', element: 'earth', row: 'front', hp: 780, atk: 74, def: 52, spd: 26, isBoss: true, skills: ['crag_breaker', 'quake_slam', 'earthen_aegis'] },
      { name: 'Aether Bastion', element: 'aether', row: 'front', hp: 620, atk: 68, def: 46, spd: 30, skills: ['aether_pulse', 'null_barrier', 'chrono_shift'] },
      { name: 'Prism Lancer', element: 'prism', row: 'back', hp: 460, atk: 88, def: 28, spd: 38, skills: ['prism_dart', 'refraction_beam'] },
      { name: 'Cyclone Sage', element: 'wind', row: 'back', hp: 490, atk: 72, def: 32, spd: 42, skills: ['cyclone_rend', 'tailwind_pulse'] },
      { name: 'Abyss Mender', element: 'water', row: 'back', hp: 520, atk: 64, def: 34, spd: 33, skills: ['tidal_surge', 'soothing_rain'] },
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
    level: 24,
    boss: true,
    gold: 1350,
    mats: { apex_sigil: 4, prism_core: 6, aether_dust: 8 },
    units: [
      { name: 'Titan of Earth', element: 'earth', row: 'front', hp: 1180, atk: 104, def: 74, spd: 32, skills: ['crag_breaker', 'bulwark_stance', 'quake_slam'] },
      { name: 'Aether Sovereign', element: 'aether', row: 'front', hp: 1050, atk: 98, def: 68, spd: 38, skills: ['aether_pulse', 'null_barrier', 'harmonic_surge'] },
      { name: 'Apex Prism Conduit', element: 'prism', row: 'back', hp: 1320, atk: 128, def: 44, spd: 44, isBoss: true, skills: ['refraction_beam', 'prismatic_nova'] },
      { name: 'Inferno Archon', element: 'fire', row: 'back', hp: 880, atk: 116, def: 46, spd: 40, skills: ['inferno_nova', 'hearth_ward'] },
      { name: 'Tempest Archon', element: 'wind', row: 'back', hp: 860, atk: 110, def: 44, spd: 48, skills: ['updraft_gust', 'tailwind_pulse', 'cyclone_rend'] },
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

// One-time Treasure Chests rewarding gear, tomes, gold & materials
export const CHESTS = [
  { id: 'c1', x: 260, y: 740,  label: 'Meadow Cache', gold: 80, equip: 'iron_blade', desc: 'Found Iron Edge (+12 ATK) & 80g!' },
  { id: 'c2', x: 430, y: 160,  label: 'Quarry Lockbox', gold: 100, equip: 'stone_plate', desc: 'Found Granite Plate (+55 HP, +16 DEF) & 100g!' },
  { id: 'c3', x: 240, y: 1550, label: 'Ridge Chest', gold: 110, tome: 'zephyr_veil', desc: 'Found Zephyr Veil Tome & 110g!' },
  { id: 'c4', x: 1410, y: 510, label: 'Basin Reliquary', gold: 140, equip: 'tide_censer', desc: 'Found Tide Censer (+25% Heal) & 140g!' },
  { id: 'c5', x: 1940, y: 1220,label: 'Basalt Vault', gold: 220, equip: 'catalyst_ring', desc: 'Found Catalyst Band (+22% Reaction Dmg) & 220g!' },
  { id: 'c6', x: 2240, y: 980, label: 'Prism Coffer', gold: 320, mats: { prism_core: 2, aether_dust: 3 }, desc: 'Found 2 Prism Cores, 3 Aether Dust & 320g!' },
];
