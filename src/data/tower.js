/**
 * Aether Spire — Infinite Endgame Tower at the crown of Map 20 (Floors 1 -> 100+).
 *
 * Uses discovered campaign bosses, guardians, elites, and Rival Hero Shadow squads
 * in multi-boss and themed combinations. Starts approachable right after Map 20
 * (Floor 1) and scales along a single smooth continuous stat curve (no arbitrary
 * Tower-only rules or step-function cliffs), steepening naturally near the Floor 100 limit.
 */

export const TOWER_MAX_DESIGNED_FLOOR = 100;

export const TOWER_PORTAL = {
  mapId: 'map_20',
  x: 1250,
  y: 105,
  radius: 68,
  name: 'The Aether Spire',
  subtitle: 'Infinite Convergence Tower · Floors 1–100+',
};

const TOWER_MODIFIERS = [
  'prism_refraction',
  'volcanic_surge',
  'high_tide',
  'tailwinds',
  'cavern_echo',
  'kindle_updraft',
  'abyssal_pressure',
];

/** Base M20-anchored stat silhouettes for Tower foes (calibrated against Tier 5 Lv.100 squads). */
const TOWER_ARCHETYPES = {
  boss:     { hp: 56000, atk: 148000, def: 118, spd: 1320, isBoss: true },
  guardian: { hp: 46000, atk: 132000, def: 112, spd: 1260, isGuardian: true },
  wall:     { hp: 31000, atk: 102000, def: 136, spd: 1040 },
  brute:    { hp: 25500, atk: 130000, def: 106, spd: 1160 },
  striker:  { hp: 20500, atk: 140000, def: 86,  spd: 1340 },
  caster:   { hp: 19000, atk: 142000, def: 80,  spd: 1260 },
  swift:    { hp: 18000, atk: 128000, def: 78,  spd: 1520 },
  mender:   { hp: 20500, atk: 104000, def: 90,  spd: 1200 },
  rival:    { hp: 32000, atk: 136000, def: 112, spd: 1360, isGuardian: true },
};

function tUnit(name, element, row, kind, skills, mult = {}) {
  return { name, element, row, kind, skills, mult };
}

/**
 * Curated Milestone Floors (every 10 floors: multi-boss councils & Rival Grandmasters).
 */
const MILESTONE_FLOORS = {
  10: {
    name: 'Twin Tyrants of the Ashrift',
    mechanic: 'telegraphed_overdrive',
    mechanicName: 'Twin Overdrive',
    mechanicTip: 'Two Ashrift Tyrants charge overlapping Cataclysms — interrupt both or endure behind heavy shields!',
    battleModifier: 'volcanic_surge',
    units: [
      tUnit('Ashrift Tyrant Alpha', 'fire', 'front', 'boss', ['inferno_nova', 'flame_sweep', 'cinder_pierce'], { hp: 0.92 }),
      tUnit('Ashrift Tyrant Beta', 'fire', 'front', 'boss', ['searing_brand', 'flame_sweep', 'cinder_execute'], { hp: 0.92 }),
      tUnit('Tyrant Weaver', 'fire', 'back', 'caster', ['inferno_nova', 'ember_bolt']),
      tUnit('Rift Oracle', 'wind', 'back', 'swift', ['updraft_gust', 'tailwind_pulse']),
      tUnit('Sunforge Priest', 'water', 'back', 'mender', ['soothing_rain', 'tide_lance']),
    ],
  },
  20: {
    name: 'Abyssal Sovereign Court',
    mechanic: 'frost_lock',
    mechanicName: 'Twin Permafrost',
    mechanicTip: 'Twin Hadal Queens chill your timeline every swing — shatter Frost Lock with Fire or Cleanse!',
    battleModifier: 'high_tide',
    units: [
      tUnit('Hadal Queen', 'water', 'front', 'boss', ['frost_shackle', 'tidal_detonate', 'glacier_wall'], { hp: 0.92 }),
      tUnit('Maelstrom Kraken', 'water', 'front', 'boss', ['riptide_pull', 'tidal_surge', 'tidal_detonate'], { hp: 0.92 }),
      tUnit('Hadal Empress', 'water', 'back', 'guardian', ['frost_shackle', 'tidal_detonate']),
      tUnit('Obsidian Bastion', 'earth', 'back', 'wall', ['earthen_aegis', 'quake_slam']),
      tUnit('Abyssal Mender', 'water', 'back', 'mender', ['soothing_rain', 'spring_mend', 'tide_lance']),
    ],
  },
  30: {
    name: 'The Refracted Mirror',
    mechanic: 'mirror_counter',
    mechanicName: 'Twin Mirror Wards',
    mechanicTip: 'Double Obsidian Monoliths reflect single-target attacks — shatter with AoE, Row, Pierce, or DEF-ignore!',
    battleModifier: 'cavern_echo',
    units: [
      tUnit('Obsidian Monolith I', 'earth', 'front', 'boss', ['quake_slam', 'crag_breaker', 'thorn_bastion'], { hp: 0.92 }),
      tUnit('Obsidian Monolith II', 'earth', 'front', 'boss', ['earthen_aegis', 'crag_breaker', 'quake_slam'], { hp: 0.92 }),
      tUnit('Infinite Refraction', 'prism', 'back', 'guardian', ['prismatic_nova', 'shatter_nova']),
      tUnit('Dusk Arbiter', 'aether', 'back', 'caster', ['astral_judgment', 'null_barrier']),
      tUnit('Quarry Mender', 'water', 'back', 'mender', ['glacier_wall', 'tide_lance']),
    ],
  },
  40: {
    name: 'Triad of the Sundered Sky',
    mechanic: 'gale_tempo',
    mechanicName: 'Skybreak Blitz',
    mechanicTip: 'Three Wind Bosses start +20% up the timeline and chain row knockbacks!',
    battleModifier: 'tailwinds',
    units: [
      tUnit('Skybreak Seraph', 'wind', 'front', 'boss', ['sky_flurry', 'gale_counter', 'updraft_gust'], { hp: 0.88 }),
      tUnit('Tempest Matriarch', 'wind', 'front', 'boss', ['cyclone_rend', 'razor_feint', 'updraft_gust'], { hp: 0.88 }),
      tUnit('Stormcrest Roc', 'wind', 'back', 'guardian', ['sky_flurry', 'tailwind_pulse']),
      tUnit('Gale Sovereign', 'wind', 'back', 'swift', ['cyclone_rend', 'zephyr_veil']),
      tUnit('Skyfall Herald', 'aether', 'back', 'mender', ['aether_aegis', 'harmonic_surge', 'aether_pulse']),
    ],
  },
  50: {
    name: 'Event Horizon Council',
    mechanic: 'focus_siphon',
    mechanicName: 'Twin Event Horizon',
    mechanicTip: 'Two Hollow Stars siphon Focus every turn while Apex Convergence shifts elements!',
    battleModifier: 'prism_refraction',
    units: [
      tUnit('The Hollow Star I', 'aether', 'front', 'boss', ['astral_judgment', 'null_barrier', 'aether_lance'], { hp: 0.88 }),
      tUnit('The Hollow Star II', 'aether', 'front', 'boss', ['chrono_shift', 'aether_aegis', 'aether_lance'], { hp: 0.88 }),
      tUnit('Apex Convergence', 'prism', 'back', 'boss', ['prismatic_nova', 'shatter_nova', 'astral_judgment'], { hp: 0.90 }),
      tUnit('Sixfold Worldserpent', 'prism', 'back', 'guardian', ['shatter_nova', 'tidal_detonate']),
      tUnit('Void Chanter', 'aether', 'back', 'mender', ['harmonic_surge', 'aether_aegis', 'aether_pulse']),
    ],
  },
  60: {
    name: 'The Burning Pantheon',
    mechanic: 'ember_thorns',
    mechanicName: 'Solar Thorns',
    mechanicTip: 'Three Fire Bosses scorch melee attackers — bring ranged, Water, or heavy Shields!',
    battleModifier: 'kindle_updraft',
    units: [
      tUnit('Sunforge Paragon', 'fire', 'front', 'boss', ['inferno_nova', 'searing_brand', 'cinder_execute'], { hp: 0.90 }),
      tUnit('Caldera Phoenix', 'fire', 'front', 'boss', ['flame_sweep', 'hearth_ward', 'inferno_nova'], { hp: 0.90 }),
      tUnit('Ashrift Tyrant', 'fire', 'back', 'boss', ['cinder_pierce', 'inferno_nova'], { hp: 0.88 }),
      tUnit('Kindlemane Warlord', 'fire', 'back', 'guardian', ['searing_brand', 'cinder_execute']),
      tUnit('Forge Priest', 'fire', 'back', 'mender', ['hearth_ward', 'soothing_rain']),
    ],
  },
  70: {
    name: 'Rival Grandmasters: Aegis Fortress',
    mechanic: 'mirror_counter',
    mechanicName: 'Shadow Bastion',
    mechanicTip: 'Shadow echoes of Bram, Doran, Mira, Tessa & Nyx lock down the arena behind stacked Shields!',
    battleModifier: 'cavern_echo',
    units: [
      tUnit('Shadow Bram', 'earth', 'front', 'rival', ['bulwark_stance', 'quake_slam', 'earthen_aegis']),
      tUnit('Shadow Doran', 'earth', 'front', 'rival', ['thorn_bastion', 'crag_breaker', 'quake_slam']),
      tUnit('Shadow Mira', 'earth', 'back', 'rival', ['earthen_aegis', 'null_barrier', 'stone_bash']),
      tUnit('Shadow Tessa', 'earth', 'back', 'boss', ['crag_breaker', 'quake_slam', 'cinder_execute'], { hp: 0.92 }),
      tUnit('Shadow Nyx', 'prism', 'back', 'boss', ['prism_amplify', 'shatter_nova', 'prismatic_nova'], { hp: 0.90 }),
    ],
  },
  80: {
    name: 'Triple Apex Tribunal',
    mechanic: 'prism_shift',
    mechanicName: 'Tri-Convergence',
    mechanicTip: 'Two Apex Convergences and an Obsidian Monolith cycle all elements at terrifying speed!',
    battleModifier: 'prism_refraction',
    units: [
      tUnit('Obsidian Monolith', 'earth', 'front', 'boss', ['thorn_bastion', 'crag_breaker', 'quake_slam'], { hp: 0.92 }),
      tUnit('The Hollow Star', 'aether', 'front', 'boss', ['astral_judgment', 'null_barrier', 'aether_lance'], { hp: 0.92 }),
      tUnit('Apex Convergence I', 'prism', 'back', 'boss', ['prismatic_nova', 'shatter_nova', 'astral_judgment'], { hp: 0.92 }),
      tUnit('Apex Convergence II', 'prism', 'back', 'boss', ['shatter_nova', 'refraction_beam', 'prismatic_nova'], { hp: 0.92 }),
      tUnit('Abyss Mender', 'water', 'back', 'mender', ['glacier_wall', 'soothing_rain', 'tide_lance']),
    ],
  },
  90: {
    name: 'Rival Grandmasters: Overcap Singularity',
    mechanic: 'gale_tempo',
    mechanicName: 'Shadow Singularity',
    mechanicTip: 'Shadow Cinder, Zephyra, Lyra, Zeph & Vex unleash hyper-speed Prism storms!',
    battleModifier: 'tailwinds',
    units: [
      tUnit('Shadow Cinder', 'fire', 'front', 'rival', ['searing_brand', 'hearth_ward', 'flame_sweep']),
      tUnit('Shadow Zephyra', 'wind', 'front', 'rival', ['updraft_gust', 'gale_counter', 'sky_flurry']),
      tUnit('Shadow Lyra', 'aether', 'back', 'rival', ['harmonic_surge', 'aether_aegis', 'astral_judgment']),
      tUnit('Shadow Zeph', 'wind', 'back', 'rival', ['tailwind_pulse', 'zephyr_veil', 'sky_flurry']),
      tUnit('Shadow Vex', 'prism', 'back', 'boss', ['prismatic_nova', 'shatter_nova', 'refraction_beam'], { hp: 0.95 }),
    ],
  },
  100: {
    name: 'The Unbroken Singularity',
    mechanic: 'prism_shift',
    mechanicName: 'Absolute Convergence',
    mechanicTip: 'Floor 100 Apex Ceiling: Three Apex Convergences & Twin Hollow Stars at impossible scale.',
    battleModifier: 'prism_refraction',
    units: [
      tUnit('Hollow Star Prime', 'aether', 'front', 'boss', ['astral_judgment', 'null_barrier', 'aether_aegis'], { hp: 1.05, atk: 1.15 }),
      tUnit('Hollow Star Omega', 'aether', 'front', 'boss', ['chrono_shift', 'astral_judgment', 'null_barrier'], { hp: 1.05, atk: 1.15 }),
      tUnit('Apex Convergence α', 'prism', 'back', 'boss', ['prismatic_nova', 'shatter_nova', 'astral_judgment'], { hp: 1.10, atk: 1.18 }),
      tUnit('Apex Convergence β', 'prism', 'back', 'boss', ['prismatic_nova', 'shatter_nova', 'refraction_beam'], { hp: 1.10, atk: 1.18 }),
      tUnit('Apex Convergence Ω', 'prism', 'back', 'boss', ['shatter_nova', 'astral_judgment', 'prismatic_nova'], { hp: 1.10, atk: 1.18 }),
    ],
  },
};

/**
 * 12 Rotating Multi-Boss, Guardian, and Rival Shadow Encounter Templates for all non-milestone floors.
 */
const ROTATING_TEMPLATES = [
  {
    name: 'Brine & Cinder Vanguard',
    mechanic: 'tide_mend',
    mechanicName: 'Steam Regrowth',
    mechanicTip: 'Brinemaw Leviathan regrows the pack while Kindlemane Warlord sets off Steam Bursts.',
    units: [
      tUnit('Brinemaw Leviathan', 'water', 'front', 'guardian', ['tidal_surge', 'riptide_pull', 'glacier_wall']),
      tUnit('Kindlemane Warlord', 'fire', 'front', 'guardian', ['searing_brand', 'flame_sweep', 'cinder_execute']),
      tUnit('Saltglass Siren', 'water', 'back', 'caster', ['frost_shackle', 'tidal_detonate']),
      tUnit('Ember Weaver', 'fire', 'back', 'caster', ['inferno_nova', 'cinder_pierce']),
      tUnit('Tide Mender', 'water', 'back', 'mender', ['soothing_rain', 'tide_lance']),
    ],
  },
  {
    name: 'Twin Colossi of the Deep',
    mechanic: 'linked_twins',
    mechanicName: 'Stone Soul-Link',
    mechanicTip: 'Deepdelve Colossus and Catacomb Monarch revive each other if not dropped together!',
    units: [
      tUnit('Deepdelve Colossus', 'earth', 'front', 'guardian', ['crag_breaker', 'quake_slam', 'thorn_bastion']),
      tUnit('Catacomb Monarch', 'earth', 'front', 'guardian', ['earthen_aegis', 'quake_slam', 'bulwark_stance']),
      tUnit('Quarry Archon', 'earth', 'back', 'caster', ['quake_slam', 'crag_breaker']),
      tUnit('Ashrift Slinger', 'fire', 'back', 'striker', ['cinder_execute', 'cinder_pierce']),
      tUnit('Basalt Priest', 'water', 'back', 'mender', ['glacier_wall', 'spring_mend', 'tide_lance']),
    ],
  },
  {
    name: 'Gale & Frost Ambush',
    mechanic: 'gale_tempo',
    mechanicName: 'Frozen Squall',
    mechanicTip: 'Windspire Sovereign and Shadow Veyra race ahead to push your squad backward.',
    units: [
      tUnit('Windspire Sovereign', 'wind', 'front', 'guardian', ['updraft_gust', 'sky_flurry', 'gale_counter']),
      tUnit('Shadow Kael', 'water', 'front', 'rival', ['riptide_pull', 'tidal_surge', 'frost_shackle']),
      tUnit('Shadow Veyra', 'water', 'back', 'rival', ['frost_shackle', 'glacier_wall', 'tidal_detonate']),
      tUnit('Shadow Sora', 'wind', 'back', 'rival', ['tailwind_pulse', 'cyclone_rend', 'sky_flurry']),
      tUnit('Storm Harrier', 'wind', 'back', 'swift', ['razor_feint', 'updraft_gust']),
    ],
  },
  {
    name: 'Shattered Prism Conclave',
    mechanic: 'prism_shift',
    mechanicName: 'Prism Resonance',
    mechanicTip: 'Shattered Sovereign & Infinite Refraction amplify Prism AoEs.',
    units: [
      tUnit('Shattered Sovereign', 'prism', 'front', 'guardian', ['shatter_nova', 'refraction_beam', 'prismatic_nova']),
      tUnit('Dawn Fortress', 'aether', 'front', 'wall', ['null_barrier', 'aether_lance']),
      tUnit('Infinite Refraction', 'prism', 'back', 'guardian', ['prism_amplify', 'prismatic_nova', 'shatter_nova']),
      tUnit('Herald Sage', 'aether', 'back', 'caster', ['astral_judgment', 'aether_lance']),
      tUnit('Convergence Chanter', 'aether', 'back', 'mender', ['harmonic_surge', 'aether_aegis', 'aether_pulse']),
    ],
  },
  {
    name: 'Scylla, Charybdis & Hydra',
    mechanic: 'linked_twins',
    mechanicName: 'Maelstrom Coil',
    mechanicTip: 'Twin sea guardians link with the Whirlpool Hydra for relentless Water sustain.',
    units: [
      tUnit('Scylla Serpent', 'water', 'front', 'guardian', ['riptide_pull', 'frost_shackle', 'tidal_surge']),
      tUnit('Charybdis Colossus', 'earth', 'front', 'guardian', ['quake_slam', 'crag_breaker', 'thorn_bastion']),
      tUnit('Whirlpool Hydra', 'water', 'back', 'guardian', ['tidal_detonate', 'tidal_surge']),
      tUnit('Maelstrom Oracle', 'water', 'back', 'caster', ['tidal_detonate', 'frost_shackle']),
      tUnit('Reef Mender', 'water', 'back', 'mender', ['soothing_rain', 'glacier_wall']),
    ],
  },
  {
    name: 'Shadow Execution Squad',
    mechanic: 'telegraphed_overdrive',
    mechanicName: 'Crimson Overdrive',
    mechanicTip: 'Shadow Cinder, Kestrel & Ashara punish wounded heroes while charging Overdrive.',
    units: [
      tUnit('Shadow Cinder', 'fire', 'front', 'rival', ['searing_brand', 'hearth_ward', 'flame_sweep']),
      tUnit('Shadow Kestrel', 'wind', 'front', 'rival', ['gale_counter', 'razor_feint', 'sky_flurry']),
      tUnit('Shadow Ashara', 'fire', 'back', 'boss', ['cinder_execute', 'cinder_pierce', 'inferno_nova'], { hp: 0.82 }),
      tUnit('Shadow Ignis', 'fire', 'back', 'rival', ['inferno_nova', 'flame_sweep', 'cinder_pierce']),
      tUnit('Shadow Nori', 'water', 'back', 'mender', ['soothing_rain', 'spring_mend', 'tide_lance']),
    ],
  },
  {
    name: 'Double Overdrive Citadel',
    mechanic: 'telegraphed_overdrive',
    mechanicName: 'Forge Overdrive',
    mechanicTip: 'Sunforge Paragon & Obsidian Titan guard twin spellcasters.',
    units: [
      tUnit('Sunforge Paragon', 'fire', 'front', 'boss', ['inferno_nova', 'searing_brand', 'cinder_execute'], { hp: 0.86 }),
      tUnit('Dusk Titan', 'earth', 'front', 'wall', ['thorn_bastion', 'earthen_aegis', 'crag_breaker']),
      tUnit('Paragon Archon', 'fire', 'back', 'caster', ['inferno_nova', 'flame_sweep']),
      tUnit('Rift Oracle', 'prism', 'back', 'caster', ['shatter_nova', 'refraction_beam']),
      tUnit('Paragon Priest', 'aether', 'back', 'mender', ['aether_aegis', 'null_barrier', 'aether_pulse']),
    ],
  },
  {
    name: 'Mirror & Siphon Vault',
    mechanic: 'focus_siphon',
    mechanicName: 'Mirror Siphon',
    mechanicTip: 'Hollow Star drains your Focus while Mirror Guardians punish reckless spending.',
    units: [
      tUnit('Hollow Star Conduit', 'aether', 'front', 'guardian', ['astral_judgment', 'aether_lance', 'null_barrier']),
      tUnit('Vault Colossus', 'earth', 'front', 'wall', ['thorn_bastion', 'quake_slam']),
      tUnit('Vault Refraction', 'prism', 'back', 'guardian', ['prismatic_nova', 'shatter_nova']),
      tUnit('Hollow Wraith', 'prism', 'back', 'swift', ['refraction_beam', 'prism_dart']),
      tUnit('Hollow Chanter', 'aether', 'back', 'mender', ['harmonic_surge', 'aether_aegis', 'aether_pulse']),
    ],
  },
  {
    name: 'Fourfold Cataclysm',
    mechanic: 'prism_shift',
    mechanicName: 'Elemental Convergence',
    mechanicTip: 'All four core elements plus a Prism core chain Reactions against your frontline.',
    units: [
      tUnit('Bedrock Juggernaut', 'earth', 'front', 'wall', ['earthen_aegis', 'crag_breaker', 'quake_slam']),
      tUnit('Caldera Phoenix', 'fire', 'front', 'guardian', ['flame_sweep', 'inferno_nova', 'hearth_ward']),
      tUnit('Maelstrom Kraken', 'water', 'back', 'guardian', ['tidal_detonate', 'frost_shackle']),
      tUnit('Skybreak Seraph', 'wind', 'back', 'guardian', ['sky_flurry', 'updraft_gust']),
      tUnit('Convergence Weaver', 'prism', 'back', 'caster', ['prismatic_nova', 'prism_amplify']),
    ],
  },
  {
    name: 'Thorns & Frost Gauntlet',
    mechanic: 'frost_lock',
    mechanicName: 'Glacial Thorns',
    mechanicTip: 'Hadal Queen chills while Doran and Mira stack massive Earth shields.',
    units: [
      tUnit('Hadal Queen', 'water', 'front', 'boss', ['frost_shackle', 'tidal_detonate', 'glacier_wall'], { hp: 0.85 }),
      tUnit('Shadow Doran', 'earth', 'front', 'rival', ['thorn_bastion', 'quake_slam', 'crag_breaker']),
      tUnit('Shadow Mira', 'earth', 'back', 'rival', ['earthen_aegis', 'null_barrier', 'stone_bash']),
      tUnit('Shadow Corvus', 'water', 'back', 'rival', ['tidal_detonate', 'tidal_surge', 'frost_shackle']),
      tUnit('Drowned Chanter', 'aether', 'back', 'mender', ['aether_aegis', 'harmonic_surge', 'aether_pulse']),
    ],
  },
  {
    name: 'Twin Worldserpent Coil',
    mechanic: 'tide_mend',
    mechanicName: 'Double Molt',
    mechanicTip: 'Two Sixfold Worldserpents shed skin every 2 turns — burst one down fast!',
    units: [
      tUnit('Worldserpent Alpha', 'prism', 'front', 'guardian', ['shatter_nova', 'refraction_beam', 'tidal_detonate']),
      tUnit('Worldserpent Beta', 'prism', 'front', 'guardian', ['shatter_nova', 'prismatic_nova', 'quake_slam']),
      tUnit('Serpent Archon', 'fire', 'back', 'caster', ['inferno_nova', 'cinder_pierce']),
      tUnit('Serpent Oracle', 'aether', 'back', 'caster', ['astral_judgment', 'chrono_shift']),
      tUnit('Serpent Mender', 'water', 'back', 'mender', ['soothing_rain', 'glacier_wall']),
    ],
  },
  {
    name: 'Shadow Reaction Storm',
    mechanic: 'ember_thorns',
    mechanicName: 'Wildfire Echo',
    mechanicTip: 'Shadow Pyra, Corvus, Vex & Bram trigger nonstop Elemental Reactions!',
    units: [
      tUnit('Shadow Bram', 'earth', 'front', 'rival', ['bulwark_stance', 'earthen_aegis', 'quake_slam']),
      tUnit('Shadow Zephyra', 'wind', 'front', 'rival', ['updraft_gust', 'gale_counter', 'sky_flurry']),
      tUnit('Shadow Pyra', 'fire', 'back', 'rival', ['inferno_nova', 'flame_sweep', 'cinder_pierce']),
      tUnit('Shadow Corvus', 'water', 'back', 'rival', ['tidal_detonate', 'tidal_surge', 'frost_shackle']),
      tUnit('Shadow Vex', 'prism', 'back', 'rival', ['prismatic_nova', 'shatter_nova', 'refraction_beam']),
    ],
  },
];

/** Interleaved rotation order so high-sustain, control, and burst encounters alternate evenly across every 5-floor band. */
const ROTATING_ORDER = [0, 7, 3, 9, 1, 11, 5, 8, 4, 10, 6, 2];

/** Normalized base squad stat budgets (preserving each unit's relative boss/wall/caster silhouette without template HP whiplash). */
const SQUAD_BUDGETS = {
  regular:   { hpSum: 155000, atkAvg: 128000, defAvg: 104, spdAvg: 1280 },
  miniBoss:  { hpSum: 158000, atkAvg: 129000, defAvg: 104, spdAvg: 1280 },
  milestone: { hpSum: 162000, atkAvg: 131000, defAvg: 104, spdAvg: 1280 },
};

/**
 * Returns active Tower Affixes for a given floor.
 * Intentionally empty: the Spire uses the exact same combat rules as the rest of the game
 * (no arbitrary floor-gated mechanics), relying purely on smooth continuous stat scaling.
 */
export function getTowerAffixes(_floor) {
  return [];
}

/**
 * Computes Floor 1 -> 100+ stat scaling multipliers along a single smooth continuous curve:
 *   scale(f) = s0 * exp(a * u + b * u^14),  where u = (f - 1) / 99
 *
 * Calibrated empirically against maxed Tier 5 Lv.100 Rank-5-Gear squads:
 *  - Floor 1: approachable (~100% clear right after Map 20)
 *  - Floors 1–84: steady, uniform log-linear climb (~1.58%/fl HP, ~1.19%/fl ATK) so every
 *    synergy tier stratifies cleanly without abrupt cliffs or plateaus
 *  - Floors 85–100: smooth u^14 term naturally steepens toward an apex ceiling at Floor 100
 *    (0% clear across all squads without any arbitrary Tower-only rules)
 *  - Floors > 100: C1-continuous tangent extension beyond u = 1 so high floors stay finite.
 */
export function getTowerScale(floor) {
  const f = Math.max(1, Math.floor(Number(floor) || 1));
  const u = (f - 1) / 99;
  const p = 14;
  // Exact u^14 for F1..F100, then C1-continuous linear continuation above F100 (capped for finite arithmetic)
  const up = u <= 1 ? Math.pow(u, p) : Math.min(4.5, 1 + p * (u - 1));
  const uLin = Math.min(u, 3.0);

  return {
    hp:  0.72 * Math.exp(1.56 * uLin + 3.45 * up),
    atk: 0.68 * Math.exp(1.18 * uLin + 2.45 * up),
    def: 0.84 * Math.exp(0.75 * uLin + 1.45 * up),
    spd: 0.96 * Math.exp(0.48 * uLin + 1.15 * up),
  };
}

/**
 * Generates the exact playable SquadDef for any Infinite Tower floor (1..∞).
 */
export function getTowerFloorSquad(floor) {
  const f = Math.max(1, Math.floor(Number(floor) || 1));
  const isMilestone = f % 10 === 0;
  const isMiniBoss = !isMilestone && f % 5 === 0;

  let tpl;
  if (MILESTONE_FLOORS[f]) {
    tpl = MILESTONE_FLOORS[f];
  } else if (isMilestone) {
    // Floors 110, 120... cycle milestone councils at extreme scale
    const mKeys = Object.keys(MILESTONE_FLOORS).map(Number).sort((a, b) => a - b);
    tpl = MILESTONE_FLOORS[mKeys[((f / 10) - 1) % mKeys.length]];
  } else {
    // Deterministic interleaved rotation across all 12 multi-boss & rival templates
    const rotPos = (f - 1 - Math.floor((f - 1) / 10)) % ROTATING_TEMPLATES.length;
    tpl = ROTATING_TEMPLATES[ROTATING_ORDER[rotPos]];
  }

  const scale = getTowerScale(f);
  const budget = isMilestone ? SQUAD_BUDGETS.milestone : isMiniBoss ? SQUAD_BUDGETS.miniBoss : SQUAD_BUDGETS.regular;
  const affixes = getTowerAffixes(f);
  const modId = tpl.battleModifier || TOWER_MODIFIERS[(f - 1) % TOWER_MODIFIERS.length];

  const rawUnits = tpl.units.map(u => {
    const base = TOWER_ARCHETYPES[u.kind] || TOWER_ARCHETYPES.brute;
    const m = u.mult || {};
    return {
      u,
      base,
      rawHp:  base.hp  * (m.hp  || 1),
      rawAtk: base.atk * (m.atk || 1),
      rawDef: base.def * (m.def || 1),
      rawSpd: base.spd * (m.spd || 1),
    };
  });

  const rawHpSum  = rawUnits.reduce((s, r) => s + r.rawHp, 0);
  const rawAtkAvg = rawUnits.reduce((s, r) => s + r.rawAtk, 0) / Math.max(1, rawUnits.length);
  const rawDefAvg = rawUnits.reduce((s, r) => s + r.rawDef, 0) / Math.max(1, rawUnits.length);
  const rawSpdAvg = rawUnits.reduce((s, r) => s + r.rawSpd, 0) / Math.max(1, rawUnits.length);

  const hpNorm  = budget.hpSum  / Math.max(1, rawHpSum);
  const atkNorm = budget.atkAvg / Math.max(1, rawAtkAvg);
  const defNorm = budget.defAvg / Math.max(1, rawDefAvg);
  const spdNorm = budget.spdAvg / Math.max(1, rawSpdAvg);

  const units = rawUnits.map(({ u, base, rawHp, rawAtk, rawDef, rawSpd }) => ({
    name: u.name,
    element: u.element,
    row: u.row,
    kind: u.kind,
    skills: [...u.skills],
    hp:  Math.max(100, Math.round(rawHp  * hpNorm  * scale.hp)),
    atk: Math.max(100, Math.round(rawAtk * atkNorm * scale.atk)),
    def: Math.max(10,  Math.round(rawDef * defNorm * scale.def)),
    spd: Math.max(100, Math.round(rawSpd * spdNorm * scale.spd)),
    ...(base.isBoss || (isMilestone && u.kind === 'guardian') ? { isBoss: true } : {}),
    ...(base.isGuardian ? { isGuardian: true } : {}),
  }));

  const rewardSilver = Math.round(900 + f * 180);
  const rewardGold = Math.round(25 + f * 6);
  const mats = f % 5 === 0
    ? { apex_sigil: Math.min(5, 1 + Math.floor(f / 20)), prism_core: 4, aether_dust: 6 }
    : { prism_core: 2, aether_dust: 4 };

  return {
    id: `tower_f${f}`,
    isTower: true,
    towerFloor: f,
    isBoss: isMilestone,
    isGuardian: isMiniBoss,
    name: `Spire F${f}: ${tpl.name}`,
    floorTitle: tpl.name,
    tier: 5,
    level: 100 + (f - 1) * 2,
    mechanic: tpl.mechanic,
    mechanicName: tpl.mechanicName,
    mechanicTip: tpl.mechanicTip,
    battleModifier: modId,
    towerAffixes: affixes,
    silver: rewardSilver,
    gold: 0,
    firstGold: isMilestone ? rewardGold * 2 : rewardGold,
    rematchGold: Math.round(rewardGold * 0.4),
    mats,
    units,
  };
}
