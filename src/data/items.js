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

export const MAX_GEAR_RANK = 5;

/**
 * Unified Gear Upgrade Track (Rank 1 -> Rank 5).
 * Replaces both the 5-tier shop treadmill and separate +1..+5 Tempering.
 */
export const GEAR_UPGRADE_STEPS = {
  2: { cost: { silver: 340,  gold: 40  }, mats: {} },
  3: { cost: { silver: 1050, gold: 115 }, mats: { aether_dust: 3 } },
  4: { cost: { silver: 2600, gold: 240 }, mats: { prism_core: 3 } },
  5: { cost: { silver: 6200, gold: 500 }, mats: { apex_sigil: 2 } },
};

const GEAR_SELL_BY_RANK = {
  1: { silver: 35 },
  2: { silver: 140,  gold: 12 },
  3: { silver: 450,  gold: 40 },
  4: { silver: 1150, gold: 95 },
  5: { silver: 2800, gold: 210 },
};

function template(id, name, slot, role, setId, minMap, craftCost, rankStats, note) {
  const r1 = rankStats[0];
  return {
    id,
    name,
    slot,
    role,
    setId,
    minMap,
    cost: craftCost,
    stats: r1,
    rankStats, // index 0..4 => Rank 1..5
    note,
    desc: `${describeStats(r1)}. ${note}`,
  };
}

/**
 * 15 Unified Class Gear Templates (5 Class Sets × 3 Slots), each upgradable Rank 1 -> Rank 5.
 * `role` guides Auto-Equip only; any hero can equip any template.
 */
const GEAR_LIST = [
  // === BULWARK (Tank — HP, DEF, Shields, Threat) ===
  template('bulwark_weapon', 'Bulwark Maul', 'weapon', 'tank', 'bulwark', 1, { silver: 95 }, [
    { atk: 12,  hp: 40,   def: 8   },
    { atk: 28,  hp: 105,  def: 18  },
    { atk: 68,  hp: 240,  def: 36  },
    { atk: 150, hp: 560,  def: 85  },
    { atk: 310, hp: 1250, def: 190 },
  ], 'Heavy front-row maul forged to hold the line.'),
  template('bulwark_armor', 'Bulwark Plate', 'armor', 'tank', 'bulwark', 1, { silver: 100 }, [
    { hp: 60,   def: 16,  shieldPct: 0.16 },
    { hp: 145,  def: 34,  shieldPct: 0.20 },
    { hp: 350,  def: 66,  shieldPct: 0.24 },
    { hp: 760,  def: 138, shieldPct: 0.28 },
    { hp: 1550, def: 270, shieldPct: 0.34 },
  ], 'Layered tank plate built to absorb boss slams.'),
  template('bulwark_accessory', 'Bulwark Crest', 'accessory', 'tank', 'bulwark', 1, { silver: 90 }, [
    { hp: 48,   def: 12,  shieldPct: 0.10, threat: 1 },
    { hp: 120,  def: 26,  shieldPct: 0.15, threat: 1 },
    { hp: 310,  def: 58,  shieldPct: 0.20, threat: 1 },
    { hp: 720,  def: 125, shieldPct: 0.26, threat: 1 },
    { hp: 1600, def: 255, shieldPct: 0.32, threat: 1 },
  ], 'Draws enemy attacks onto your front row.'),

  // === AETHERWEAVE (Healer — Healing, HP, Shields) ===
  template('aetherweave_weapon', 'Aetherweave Censer', 'weapon', 'healer', 'aetherweave', 1, { silver: 95 }, [
    { atk: 11,  hp: 25,  healPct: 0.22 },
    { atk: 26,  hp: 75,  healPct: 0.28 },
    { atk: 58,  hp: 160, healPct: 0.34 },
    { atk: 130, hp: 360, healPct: 0.40 },
    { atk: 270, hp: 780, healPct: 0.48 },
  ], 'Channels restorative mist across your squad.'),
  template('aetherweave_armor', 'Aetherweave Vestment', 'armor', 'healer', 'aetherweave', 1, { silver: 95 }, [
    { hp: 50,   def: 10,  healPct: 0.14 },
    { hp: 135,  def: 24,  healPct: 0.19 },
    { hp: 310,  def: 52,  healPct: 0.24 },
    { hp: 660,  def: 108, healPct: 0.30 },
    { hp: 1350, def: 215, healPct: 0.36 },
  ], 'Woven from calm light to keep healers standing.'),
  template('aetherweave_accessory', 'Aetherweave Locket', 'accessory', 'healer', 'aetherweave', 1, { silver: 95 }, [
    { hp: 36,   healPct: 0.18, shieldPct: 0.14 },
    { hp: 105,  healPct: 0.24, shieldPct: 0.18 },
    { hp: 245,  healPct: 0.30, shieldPct: 0.22 },
    { hp: 520,  healPct: 0.36, shieldPct: 0.26 },
    { hp: 1100, healPct: 0.44, shieldPct: 0.32 },
  ], 'Amplifies both heals and protective wards.'),

  // === WILDFIRE (Reaction Carry — ATK, Reaction Damage, Crit) ===
  template('wildfire_weapon', 'Wildfire Blade', 'weapon', 'carry', 'wildfire', 1, { silver: 100 }, [
    { atk: 22,  crit: 0.06, reactionPct: 0.10 },
    { atk: 48,  crit: 0.08, reactionPct: 0.15 },
    { atk: 105, crit: 0.10, reactionPct: 0.20 },
    { atk: 215, crit: 0.12, reactionPct: 0.26 },
    { atk: 430, crit: 0.16, reactionPct: 0.34 },
  ], 'Ignites primed foes for explosive Reactions.'),
  template('wildfire_armor', 'Wildfire Mantle', 'armor', 'carry', 'wildfire', 1, { silver: 95 }, [
    { hp: 40,   def: 8,   atk: 10  },
    { hp: 110,  def: 18,  atk: 22  },
    { hp: 260,  def: 42,  atk: 54  },
    { hp: 560,  def: 88,  atk: 115 },
    { hp: 1150, def: 170, atk: 220 },
  ], 'Offensive mantle that trades extra armor for raw ATK.'),
  template('wildfire_accessory', 'Wildfire Sigil', 'accessory', 'carry', 'wildfire', 1, { silver: 95 }, [
    { atk: 14,  crit: 0.05, reactionPct: 0.14 },
    { atk: 32,  crit: 0.07, reactionPct: 0.20 },
    { atk: 68,  crit: 0.09, reactionPct: 0.26 },
    { atk: 145, crit: 0.12, reactionPct: 0.32 },
    { atk: 295, crit: 0.16, reactionPct: 0.40 },
  ], 'Rewards elemental combos and Reaction triggers.'),

  // === TEMPO (Support / Speed — SPD, ATK, Crit) ===
  template('tempo_weapon', 'Tempo Twinblades', 'weapon', 'support', 'tempo', 1, { silver: 95 }, [
    { atk: 16,  spd: 12, crit: 0.04 },
    { atk: 38,  spd: 22, crit: 0.06 },
    { atk: 84,  spd: 38, crit: 0.08 },
    { atk: 175, spd: 62, crit: 0.10 },
    { atk: 350, spd: 96, crit: 0.14 },
  ], 'Fast blades built to prime targets first.'),
  template('tempo_armor', 'Tempo Cloak', 'armor', 'support', 'tempo', 1, { silver: 95 }, [
    { hp: 40,   def: 9,   spd: 10 },
    { hp: 115,  def: 22,  spd: 20 },
    { hp: 270,  def: 46,  spd: 36 },
    { hp: 580,  def: 92,  spd: 62 },
    { hp: 1200, def: 180, spd: 95 },
  ], 'Featherlight cloak that accelerates Turn Order.'),
  template('tempo_accessory', 'Tempo Compass', 'accessory', 'support', 'tempo', 1, { silver: 95 }, [
    { atk: 8,   spd: 10, crit: 0.05 },
    { atk: 22,  spd: 22, crit: 0.09 },
    { atk: 54,  spd: 38, crit: 0.12 },
    { atk: 115, spd: 62, crit: 0.15 },
    { atk: 240, spd: 95, crit: 0.19 },
  ], 'Points straight to the front of the Timeline.'),

  // === PRISMCORE (Crit Carry — Pure ATK & Crit, unlocks Map 9) ===
  template('prismcore_weapon', 'Prismcore Scepter', 'weapon', 'carry', 'prismcore', 9, { silver: 160 }, [
    { atk: 24,  crit: 0.08 },
    { atk: 52,  crit: 0.11 },
    { atk: 112, crit: 0.14 },
    { atk: 225, crit: 0.17 },
    { atk: 455, crit: 0.22 },
  ], 'Refracted crystalline focus built for massive Crits.'),
  template('prismcore_armor', 'Prismcore Raiment', 'armor', 'carry', 'prismcore', 9, { silver: 160 }, [
    { hp: 44,   def: 10,  atk: 10,  crit: 0.04 },
    { hp: 120,  def: 24,  atk: 24,  crit: 0.06 },
    { hp: 280,  def: 52,  atk: 58,  crit: 0.08 },
    { hp: 600,  def: 105, atk: 125, crit: 0.10 },
    { hp: 1250, def: 195, atk: 240, crit: 0.13 },
  ], 'Woven prism-cloth balancing durability and Crit power.'),
  template('prismcore_accessory', 'Prismcore Crown', 'accessory', 'carry', 'prismcore', 9, { silver: 160 }, [
    { atk: 16,  crit: 0.08, reactionPct: 0.08 },
    { atk: 36,  crit: 0.11, reactionPct: 0.14 },
    { atk: 78,  crit: 0.14, reactionPct: 0.20 },
    { atk: 165, crit: 0.17, reactionPct: 0.26 },
    { atk: 330, crit: 0.21, reactionPct: 0.34 },
  ], 'Apex carry crown magnifying Crits and Weakness strikes.'),
];

export const EQUIPMENT = Object.fromEntries(GEAR_LIST.map(g => [g.id, g]));

/** Maps all 30 legacy tiered item IDs -> { equipId, rank } for chests, quests, and save migration. */
export const LEGACY_EQUIP_MAP = {
  // Tier 1
  iron_blade:       { equipId: 'wildfire_weapon',       rank: 1 },
  leather_coat:     { equipId: 'tempo_armor',           rank: 1 },
  focus_charm:      { equipId: 'tempo_accessory',       rank: 1 },
  guardian_crest:   { equipId: 'bulwark_accessory',     rank: 1 },
  stone_plate:      { equipId: 'bulwark_armor',         rank: 1 },
  tide_censer:      { equipId: 'aetherweave_weapon',    rank: 1 },
  mender_locket:    { equipId: 'aetherweave_accessory', rank: 1 },
  ember_staff:      { equipId: 'wildfire_weapon',       rank: 1 },
  gale_daggers:     { equipId: 'tempo_weapon',          rank: 1 },
  wind_cloak:       { equipId: 'tempo_armor',           rank: 1 },
  // Tier 2
  faultline_maul:   { equipId: 'bulwark_weapon',        rank: 2 },
  aether_vestment:  { equipId: 'aetherweave_armor',     rank: 2 },
  catalyst_ring:    { equipId: 'wildfire_accessory',    rank: 2 },
  cinder_mantle:    { equipId: 'wildfire_armor',        rank: 2 },
  chrono_compass:   { equipId: 'tempo_accessory',       rank: 2 },
  glasslight_rod:   { equipId: 'prismcore_weapon',      rank: 2 },
  // Tier 3
  titan_maul:       { equipId: 'bulwark_weapon',        rank: 3 },
  obsidian_plate:   { equipId: 'bulwark_armor',         rank: 3 },
  abyssal_censer:   { equipId: 'aetherweave_weapon',    rank: 3 },
  emberheart_sigil: { equipId: 'wildfire_accessory',    rank: 3 },
  tempest_fangs:    { equipId: 'tempo_weapon',          rank: 3 },
  // Tier 4
  sovereign_mail:   { equipId: 'bulwark_armor',         rank: 4 },
  prism_scepter:    { equipId: 'prismcore_weapon',      rank: 4 },
  maelstrom_locket: { equipId: 'aetherweave_accessory', rank: 4 },
  sunforge_blade:   { equipId: 'wildfire_weapon',       rank: 4 },
  skybreak_mantle:  { equipId: 'tempo_armor',           rank: 4 },
  // Tier 5
  refraction_crown: { equipId: 'prismcore_accessory',   rank: 5 },
  prismweave_robe:  { equipId: 'prismcore_armor',       rank: 5 },
  worldheart_crest: { equipId: 'bulwark_accessory',     rank: 5 },
  convergence_edge: { equipId: 'prismcore_weapon',      rank: 5 },
};

/** Resolves any template ID or legacy item ID to { equipId, rank, eq }. */
export function resolveEquipmentRef(id, rankOverride = null) {
  if (!id) return null;
  if (EQUIPMENT[id]) {
    const rank = Math.max(1, Math.min(MAX_GEAR_RANK, Math.floor(Number(rankOverride) || 1)));
    return { equipId: id, rank, eq: EQUIPMENT[id] };
  }
  const mapped = LEGACY_EQUIP_MAP[id];
  if (mapped && EQUIPMENT[mapped.equipId]) {
    const rank = Math.max(1, Math.min(MAX_GEAR_RANK, Math.floor(Number(rankOverride) || mapped.rank)));
    return { equipId: mapped.equipId, rank, eq: EQUIPMENT[mapped.equipId] };
  }
  return null;
}

export function formatEquipmentRef(id, rankOverride = null) {
  const ref = resolveEquipmentRef(id, rankOverride);
  if (!ref) return String(id || '');
  return ref.rank > 1 ? `${ref.eq.name} (R${ref.rank})` : ref.eq.name;
}

export function getGearRankStats(equipId, rank = 1) {
  const eq = EQUIPMENT[equipId];
  if (!eq || !Array.isArray(eq.rankStats)) return {};
  const idx = Math.max(0, Math.min(eq.rankStats.length - 1, Math.floor(Number(rank) || 1) - 1));
  return { ...(eq.rankStats[idx] || {}) };
}

export function getGearSellValue(itemObj) {
  const rank = Math.max(1, Math.min(MAX_GEAR_RANK, Math.floor(Number(itemObj?.rank) || 1)));
  return { ...(GEAR_SELL_BY_RANK[rank] || GEAR_SELL_BY_RANK[1]) };
}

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
  // Early tactical counters & utility (Silver only)
  bulwark_stance: { silver: 70 },
  spring_mend:    { silver: 70 },
  crag_breaker:   { silver: 110 },
  tidal_surge:    { silver: 120 },
  flame_sweep:    { silver: 120 },
  quake_slam:     { silver: 130 },
  updraft_gust:   { silver: 130 },
  tailwind_pulse: { silver: 150 },
  cinder_pierce:  { silver: 180 },
  // Mid-game utility & tempo control (Silver + Gold)
  harmonic_surge: { silver: 300, gold: 20 },
  frost_shackle:  { silver: 380, gold: 25 },
  null_barrier:   { silver: 420, gold: 35 },
};
