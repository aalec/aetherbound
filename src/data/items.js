/**
 * Economy data. Two currencies only:
 *  - Silver: battles, caches, chests, selling gear
 *  - Gold:   quests, bounties, bosses, guardians
 */
export const MATERIALS = {
  stone_core:  { id: 'stone_core',  name: 'Stone Core',   color: '#ca8a04', cost: { silver: 45 }, desc: 'Ascends Earth heroes. Drops on Earth maps.' },
  tide_pearl:  { id: 'tide_pearl',  name: 'Tide Pearl',   color: '#38bdf8', cost: { silver: 45 }, desc: 'Ascends Water heroes. Drops on Water maps.' },
  ember_shard: { id: 'ember_shard', name: 'Ember Shard',  color: '#ef4444', cost: { silver: 45 }, desc: 'Ascends Fire heroes. Drops on Fire maps.' },
  gale_plume:  { id: 'gale_plume',  name: 'Gale Plume',   color: '#34d399', cost: { silver: 45 }, desc: 'Ascends Wind heroes. Drops on Wind maps.' },
  aether_dust: { id: 'aether_dust', name: 'Aether Dust',  color: '#cbd5e1', cost: { silver: 160 }, desc: 'Rare essence for Tier 3+ ascensions and all Aether heroes.' },
  prism_core:  { id: 'prism_core',  name: 'Prism Core',   color: '#e879f9', cost: { silver: 420, gold: 25 }, desc: 'Volatile crystal for Tier 4+ ascensions and all Prism heroes.' },
  apex_sigil:  { id: 'apex_sigil',  name: 'Apex Sigil',   color: '#facc15', cost: { silver: 1400, gold: 90 }, desc: 'Mastery relic required for Tier 5 ascension.' },
};

const STAT_LABELS = {
  atk: 'ATK', hp: 'HP', def: 'DEF', spd: 'SPD', crit: 'Crit', healPct: 'Healing', shieldPct: 'Shields', reactionPct: 'Reaction Damage',
};

/** "+22 ATK, +8% Crit" — generated so descriptions can never drift from the real stats. */
function describeStats(stats) {
  return Object.entries(stats)
    .filter(([k]) => STAT_LABELS[k])
    .map(([k, v]) => (k === 'crit' || k.endsWith('Pct') ? `+${Math.round(v * 100)}% ${STAT_LABELS[k]}` : `+${v} ${STAT_LABELS[k]}`))
    .join(', ');
}

/** Fills in the sell price (35% Silver, 25% Gold of the shop cost) and description. */
function gear(id, name, slot, tier, role, setId, minMap, cost, stats, note) {
  const sell = { silver: Math.round((cost.silver || 0) * 0.35) };
  if (cost.gold) sell.gold = Math.max(1, Math.round(cost.gold * 0.25));
  return { id, name, slot, tier, role, setId, minMap, cost, sell, stats, desc: `${describeStats(stats)}. ${note}` };
}

/**
 * slot: 'weapon' | 'armor' | 'accessory'.  minMap: first campaign map whose shop stocks it.
 * `role` guides Auto-Equip only; any hero can wear anything.
 */
const GEAR_LIST = [
  // === TIER 1 (Maps 1-4) ===
  gear('iron_blade',       'Iron Edge',          'weapon',    1, 'carry',   null,          1,  { silver: 60 },             { atk: 12 }, 'Solid starter weapon.'),
  gear('leather_coat',     'Traveler Coat',      'armor',     1, 'support', null,          1,  { silver: 55 },             { hp: 30, def: 6 }, 'Comfortable, cheap, dependable.'),
  gear('focus_charm',      'Focus Prism',        'accessory', 1, 'support', null,          1,  { silver: 70 },             { spd: 6, atk: 6 }, 'A little of everything.'),
  gear('guardian_crest',   'Guardian Crest',     'accessory', 1, 'tank',    'bulwark',     1,  { silver: 85 },             { hp: 45, def: 10, threat: 1 }, 'Draws more enemy attacks.'),
  gear('stone_plate',      'Granite Plate',      'armor',     1, 'tank',    'bulwark',     1,  { silver: 130 },            { hp: 55, def: 16, shieldPct: 0.20 }, 'Made for the Front Row.'),
  gear('tide_censer',      'Tide Censer',        'weapon',    1, 'healer',  'aetherweave', 2,  { silver: 135 },            { atk: 10, healPct: 0.25 }, 'Every healer\'s first real weapon.'),
  gear('mender_locket',    'Dewdrop Locket',     'accessory', 1, 'healer',  'aetherweave', 2,  { silver: 140 },            { hp: 30, healPct: 0.22, shieldPct: 0.15 }, 'Holds one drop that never dries.'),
  gear('ember_staff',      'Cinder Rod',         'weapon',    1, 'carry',   'wildfire',    3,  { silver: 160 },            { atk: 22, crit: 0.08 }, 'Runs hot.'),
  gear('gale_daggers',     'Zephyr Twinblades',  'weapon',    1, 'support', 'tempo',       4,  { silver: 175 },            { atk: 16, spd: 12 }, 'Prime first, ask later.'),
  gear('wind_cloak',       'Cloudweave Cloak',   'armor',     1, 'support', 'tempo',       4,  { silver: 170 },            { hp: 35, def: 8, spd: 10 }, 'Light as weather.'),

  // === TIER 2 (Maps 5-10) ===
  gear('faultline_maul',   'Faultline Maul',     'weapon',    2, 'tank',    'bulwark',     5,  { silver: 340, gold: 40 },  { atk: 24, hp: 90, def: 14 }, 'Hits like a cave-in.'),
  gear('aether_vestment',  'Aether Vestment',    'armor',     2, 'healer',  'aetherweave', 6,  { silver: 400, gold: 50 },  { hp: 130, def: 22, healPct: 0.18 }, 'Woven from quiet light.'),
  gear('catalyst_ring',    'Catalyst Band',      'accessory', 2, 'carry',   'wildfire',    7,  { silver: 460, gold: 60 },  { atk: 24, reactionPct: 0.22 }, 'Loves a Primed target.'),
  gear('cinder_mantle',    'Cinder Mantle',      'armor',     2, 'carry',   'wildfire',    7,  { silver: 440, gold: 55 },  { hp: 100, def: 16, atk: 18 }, 'Still smoldering at the hem.'),
  gear('chrono_compass',   'Chrono Compass',     'accessory', 2, 'support', 'tempo',       8,  { silver: 540, gold: 70 },  { spd: 20, crit: 0.10 }, 'Points at whoever moves next.'),
  gear('glasslight_rod',   'Glasslight Rod',     'weapon',    2, 'carry',   'prismcore',   9,  { silver: 640, gold: 90 },  { atk: 46, crit: 0.10 }, 'A bottled sunrise with sharp edges.'),

  // === TIER 3 (Maps 11-14) ===
  gear('titan_maul',       'Basalt Greatmaul',   'weapon',    3, 'tank',    'bulwark',     11, { silver: 1100, gold: 120 }, { atk: 62, hp: 210, def: 26 }, 'Needs two hands and a plan.'),
  gear('obsidian_plate',   'Catacomb Plate',     'armor',     3, 'tank',    'bulwark',     11, { silver: 1150, gold: 130 }, { hp: 320, def: 58, shieldPct: 0.22 }, 'Older than the tomb it came from.'),
  gear('abyssal_censer',   'Abyssal Censer',     'weapon',    3, 'healer',  'aetherweave', 12, { silver: 1250, gold: 135 }, { atk: 48, hp: 120, healPct: 0.34 }, 'Breathes slow, cold mist.'),
  gear('emberheart_sigil', 'Emberheart Sigil',   'accessory', 3, 'carry',   'wildfire',    13, { silver: 1400, gold: 155 }, { atk: 54, crit: 0.08, reactionPct: 0.24 }, 'A coal from the caldera floor.'),
  gear('tempest_fangs',    'Tempest Fangs',      'weapon',    3, 'support', 'tempo',       14, { silver: 1550, gold: 170 }, { atk: 72, spd: 34, crit: 0.06 }, 'Two blades, one lightning strike.'),

  // === TIER 4 (Maps 15-18) ===
  gear('sovereign_mail',   'Sovereign Aegis',    'armor',     4, 'tank',    'bulwark',     15, { silver: 2700, gold: 255 }, { hp: 680, def: 120, shieldPct: 0.28 }, 'The last thing a boss wants to see.'),
  gear('prism_scepter',    'Prism Scepter',      'weapon',    4, 'carry',   'prismcore',   15, { silver: 2900, gold: 280 }, { atk: 175, crit: 0.14 }, 'Every facet is an opinion.'),
  gear('maelstrom_locket', 'Maelstrom Locket',   'accessory', 4, 'healer',  'aetherweave', 16, { silver: 3000, gold: 285 }, { hp: 420, healPct: 0.32, shieldPct: 0.22 }, 'The eye of a very small storm.'),
  gear('sunforge_blade',   'Sunforge Blade',     'weapon',    4, 'carry',   'wildfire',    17, { silver: 3400, gold: 320 }, { atk: 195, crit: 0.08, reactionPct: 0.20 }, 'Never fully cools.'),
  gear('skybreak_mantle',  'Skybreak Mantle',    'armor',     4, 'support', 'tempo',       18, { silver: 3700, gold: 350 }, { hp: 520, def: 78, spd: 60 }, 'Cut from the top of the sky.'),

  // === TIER 5 (Maps 19-20) ===
  gear('refraction_crown', 'Refraction Crown',   'accessory', 5, 'carry',   'prismcore',   19, { silver: 6800, gold: 545 }, { atk: 230, crit: 0.16, reactionPct: 0.30 }, 'Shows you every way to win.'),
  gear('prismweave_robe',  'Prismweave Raiment', 'armor',     5, 'carry',   'prismcore',   19, { silver: 7000, gold: 560 }, { hp: 1050, def: 150, atk: 140 }, 'Light, folded into cloth.'),
  gear('worldheart_crest', 'Worldheart Crest',   'accessory', 5, 'tank',    'bulwark',     20, { silver: 8200, gold: 650 }, { hp: 1500, def: 230, shieldPct: 0.30, threat: 1 }, 'Beats once a year.'),
  gear('convergence_edge', 'Convergence Edge',   'weapon',    5, 'carry',   'prismcore',   20, { silver: 9000, gold: 715 }, { atk: 400, crit: 0.18 }, 'Six elements, one very sharp argument.'),
];

export const EQUIPMENT = Object.fromEntries(GEAR_LIST.map(g => [g.id, g]));

/**
 * Set bonuses activate with the Map 10 Resonance Forge. Pieces can be any Tier.
 * `bonuses[n]` is active at n or more equipped pieces and stacks with lower counts.
 */
export const GEAR_SETS = {
  bulwark: {
    id: 'bulwark',
    name: 'Bulwark',
    color: '#f59e0b',
    role: 'tank',
    bonuses: {
      2: { stats: { defPct: 0.12, shieldPct: 0.15 }, desc: '+12% DEF & +15% Shields' },
      3: { stats: { hpPct: 0.18 }, desc: '+18% Max HP' },
    },
  },
  wildfire: {
    id: 'wildfire',
    name: 'Wildfire',
    color: '#fb923c',
    role: 'carry',
    bonuses: {
      2: { stats: { reactionPct: 0.20 }, desc: '+20% Reaction Damage' },
      3: { stats: { atkPct: 0.12, critPct: 0.08 }, desc: '+12% ATK & +8% Crit' },
    },
  },
  tempo: {
    id: 'tempo',
    name: 'Tempo',
    color: '#34d399',
    role: 'support',
    bonuses: {
      2: { stats: { spdPct: 0.10 }, desc: '+10% SPD' },
      3: { stats: { spdPct: 0.06, atkPct: 0.10 }, desc: '+6% SPD & +10% ATK' },
    },
  },
  aetherweave: {
    id: 'aetherweave',
    name: 'Aetherweave',
    color: '#a5b4fc',
    role: 'healer',
    bonuses: {
      2: { stats: { healPct: 0.20 }, desc: '+20% Healing' },
      3: { stats: { hpPct: 0.12, shieldPct: 0.20 }, desc: '+12% Max HP & +20% Shields' },
    },
  },
  prismcore: {
    id: 'prismcore',
    name: 'Prismcore',
    color: '#e879f9',
    role: 'carry',
    bonuses: {
      2: { stats: { critPct: 0.12 }, desc: '+12% Crit' },
      3: { stats: { atkPct: 0.14, weakPct: 0.15 }, desc: '+14% ATK & +15% Weakness Damage' },
    },
  },
};

/**
 * Town Upgrades: 6 permanent account-wide buildings, each upgradeable Lv.1 -> Lv.5
 * with diminishing returns per level and sharply escalating Silver + Gold costs.
 */
export const TOWN_UPGRADES = [
  {
    id: 'smithy',
    name: 'Town Forge',
    summary: 'Boosts roster ATK, DEF & HP.',
    levels: [
      { level: 1, cost: { silver: 180,   gold: 50   }, effect: { atkPct: 0.05, defPct: 0.05 },             desc: '+5% ATK & DEF' },
      { level: 2, cost: { silver: 650,   gold: 160  }, effect: { atkPct: 0.04, defPct: 0.04, hpPct: 0.04 }, desc: '+4% ATK, DEF & HP' },
      { level: 3, cost: { silver: 2200,  gold: 450  }, effect: { atkPct: 0.03, defPct: 0.03, hpPct: 0.03 }, desc: '+3% ATK, DEF & HP' },
      { level: 4, cost: { silver: 6800,  gold: 1100 }, effect: { atkPct: 0.02, defPct: 0.02, hpPct: 0.02 }, desc: '+2% ATK, DEF & HP' },
      { level: 5, cost: { silver: 18000, gold: 2500 }, effect: { atkPct: 0.02, defPct: 0.02, hpPct: 0.02 }, desc: '+2% ATK, DEF & HP' },
    ],
  },
  {
    id: 'apothecary',
    name: 'Herbalist Clinic',
    summary: 'Boosts roster Max HP & Healing.',
    levels: [
      { level: 1, cost: { silver: 220,   gold: 60   }, effect: { hpPct: 0.06, healPct: 0.10 }, desc: '+6% Max HP & +10% Healing' },
      { level: 2, cost: { silver: 780,   gold: 180  }, effect: { hpPct: 0.05, healPct: 0.08 }, desc: '+5% Max HP & +8% Healing' },
      { level: 3, cost: { silver: 2500,  gold: 480  }, effect: { hpPct: 0.04, healPct: 0.06 }, desc: '+4% Max HP & +6% Healing' },
      { level: 4, cost: { silver: 7500,  gold: 1150 }, effect: { hpPct: 0.03, healPct: 0.04 }, desc: '+3% Max HP & +4% Healing' },
      { level: 5, cost: { silver: 19500, gold: 2600 }, effect: { hpPct: 0.02, healPct: 0.03 }, desc: '+2% Max HP & +3% Healing' },
    ],
  },
  {
    id: 'wayfinder',
    name: 'Wayfinder Guild',
    summary: 'Boosts Move Speed & Silver/Material Drops.',
    levels: [
      { level: 1, cost: { silver: 350,   gold: 90   }, effect: { moveSpeedPct: 0.10, dropPct: 0.12 }, desc: '+10% Move Speed & +12% Drops' },
      { level: 2, cost: { silver: 1150,  gold: 260  }, effect: { moveSpeedPct: 0.07, dropPct: 0.09 }, desc: '+7% Move Speed & +9% Drops' },
      { level: 3, cost: { silver: 3400,  gold: 650  }, effect: { moveSpeedPct: 0.05, dropPct: 0.07 }, desc: '+5% Move Speed & +7% Drops' },
      { level: 4, cost: { silver: 9500,  gold: 1450 }, effect: { moveSpeedPct: 0.03, dropPct: 0.05 }, desc: '+3% Move Speed & +5% Drops' },
      { level: 5, cost: { silver: 24000, gold: 3000 }, effect: { moveSpeedPct: 0.02, dropPct: 0.04 }, desc: '+2% Move Speed & +4% Drops' },
    ],
  },
  {
    id: 'academy',
    name: 'Tactician Academy',
    summary: 'Boosts Action XP & Reaction Damage.',
    levels: [
      { level: 1, cost: { silver: 550,   gold: 140  }, effect: { xpPct: 0.15, reactionPct: 0.08 }, desc: '+15% XP & +8% Reactions' },
      { level: 2, cost: { silver: 1750,  gold: 360  }, effect: { xpPct: 0.11, reactionPct: 0.06 }, desc: '+11% XP & +6% Reactions' },
      { level: 3, cost: { silver: 4800,  gold: 850  }, effect: { xpPct: 0.08, reactionPct: 0.05 }, desc: '+8% XP & +5% Reactions' },
      { level: 4, cost: { silver: 12500, gold: 1800 }, effect: { xpPct: 0.05, reactionPct: 0.04 }, desc: '+5% XP & +4% Reactions' },
      { level: 5, cost: { silver: 28000, gold: 3500 }, effect: { xpPct: 0.04, reactionPct: 0.03 }, desc: '+4% XP & +3% Reactions' },
    ],
  },
  {
    id: 'exchange',
    name: 'Silver Exchange',
    summary: 'Lowers Shop Prices & boosts Drops.',
    levels: [
      { level: 1, cost: { silver: 900,   gold: 200  }, effect: { shopDiscountPct: 0.06, dropPct: 0.08 }, desc: '-6% Shop Prices & +8% Drops' },
      { level: 2, cost: { silver: 2800,  gold: 500  }, effect: { shopDiscountPct: 0.05, dropPct: 0.06 }, desc: '-5% Shop Prices & +6% Drops' },
      { level: 3, cost: { silver: 7500,  gold: 1150 }, effect: { shopDiscountPct: 0.04, dropPct: 0.05 }, desc: '-4% Shop Prices & +5% Drops' },
      { level: 4, cost: { silver: 17000, gold: 2200 }, effect: { shopDiscountPct: 0.03, dropPct: 0.04 }, desc: '-3% Shop Prices & +4% Drops' },
      { level: 5, cost: { silver: 36000, gold: 4200 }, effect: { shopDiscountPct: 0.02, dropPct: 0.03 }, desc: '-2% Shop Prices & +3% Drops' },
    ],
  },
  {
    id: 'sanctum',
    name: 'Aether Sanctum',
    summary: 'Boosts SPD, Weakness Damage & Starting Focus.',
    levels: [
      { level: 1, cost: { silver: 1600,  gold: 320  }, effect: { spdPct: 0.04, weakPct: 0.06 },                  desc: '+4% SPD & +6% Weakness' },
      { level: 2, cost: { silver: 4800,  gold: 780  }, effect: { spdPct: 0.03, weakPct: 0.05, startFocus: 0.5 }, desc: '+3% SPD, +5% Weakness & +0.5 Focus' },
      { level: 3, cost: { silver: 12000, gold: 1650 }, effect: { spdPct: 0.02, weakPct: 0.04, startFocus: 0.5 }, desc: '+2% SPD, +4% Weakness & +0.5 Focus' },
      { level: 4, cost: { silver: 26000, gold: 3200 }, effect: { spdPct: 0.02, weakPct: 0.03 },                  desc: '+2% SPD & +3% Weakness' },
      { level: 5, cost: { silver: 52000, gold: 5800 }, effect: { spdPct: 0.02, weakPct: 0.03, startFocus: 1 },   desc: '+2% SPD, +3% Weakness & +1 Focus' },
    ],
  },
];

export const LEGACY_TOWN_UPGRADE_MAP = {
  smithy_1:     { id: 'smithy',     level: 1 },
  smithy_2:     { id: 'smithy',     level: 2 },
  apothecary_1: { id: 'apothecary', level: 1 },
  wayfinder_1:  { id: 'wayfinder',  level: 1 },
  academy_1:    { id: 'academy',    level: 1 },
  exchange_1:   { id: 'exchange',   level: 1 },
  sanctum_1:    { id: 'sanctum',    level: 1 },
};

export const TOME_PRICES = {
  // Early staples: Silver only
  bulwark_stance:  { silver: 70 },
  spring_mend:     { silver: 70 },
  crag_breaker:    { silver: 110 },
  quake_slam:      { silver: 110 },
  tidal_surge:     { silver: 120 },
  flame_sweep:     { silver: 120 },
  updraft_gust:    { silver: 130 },
  hearth_ward:     { silver: 130 },
  tailwind_pulse:  { silver: 140 },
  zephyr_veil:     { silver: 150 },
  cinder_pierce:   { silver: 170 },
  riptide_pull:    { silver: 180 },
  cyclone_rend:    { silver: 190 },
  // Mid campaign
  soothing_rain:   { silver: 220, gold: 10 },
  earthen_aegis:   { silver: 240, gold: 12 },
  harmonic_surge:  { silver: 300, gold: 20 },
  aether_lance:    { silver: 340, gold: 25 },
  chrono_shift:    { silver: 380, gold: 30 },
  null_barrier:    { silver: 420, gold: 35 },
  inferno_nova:    { silver: 520, gold: 45 },
  refraction_beam: { silver: 600, gold: 55 },
  // Act II
  aether_aegis:    { silver: 800, gold: 70 },
  searing_brand:   { silver: 850, gold: 70 },
  razor_feint:     { silver: 850, gold: 70 },
  frost_shackle:   { silver: 950, gold: 80 },
  gale_counter:    { silver: 1000, gold: 85 },
  glacier_wall:    { silver: 1200, gold: 100 },
  thorn_bastion:   { silver: 1300, gold: 110 },
  cinder_execute:  { silver: 1600, gold: 130 },
  tidal_detonate:  { silver: 1900, gold: 150 },
  sky_flurry:      { silver: 1900, gold: 150 },
  prismatic_nova:  { silver: 2200, gold: 170 },
  prism_amplify:   { silver: 2600, gold: 200 },
  shatter_nova:    { silver: 3000, gold: 230 },
  astral_judgment: { silver: 3600, gold: 280 },
};
