/**
 * Prototype slice of the 36-character cast (12 handcrafted characters across all 6 elements).
 * Designed around Option 2 (No locked roles): each character has a stat shape,
 * 1 unique Signature Passive, natural level-up skills, freeform Tome/Gear slots,
 * and 4 Rank-Ups (Tier 1 -> 2 -> 3 -> 4 -> 5) granting permanent character-specific Global Bonuses.
 */

export const TIER_REQUIREMENTS = {
  2: { minLevel: 6,  elemMats: 6,  aether: 0,  prism: 0, apex: 0, cost: { bronze: 140, silver: 70,  gold: 25  }, label: 'Early Awakening' },
  3: { minLevel: 14, elemMats: 10, aether: 5,  prism: 0, apex: 0, cost: { bronze: 300, silver: 200, gold: 65  }, label: 'Story Climax Tier' },
  4: { minLevel: 22, elemMats: 14, aether: 8,  prism: 5, apex: 0, cost: { bronze: 560, silver: 420, gold: 130 }, label: 'Late-Game Mastery' },
  5: { minLevel: 32, elemMats: 18, aether: 12, prism: 9, apex: 4, cost: { bronze: 950, silver: 780, gold: 240 }, label: 'Apex Dedication' },
};

export const ELEMENT_PRIMARY_MAT = {
  earth: 'stone_core',
  water: 'tide_pearl',
  fire: 'ember_shard',
  wind: 'gale_plume',
  aether: 'aether_dust',
  prism: 'prism_core',
};

export const CHARACTERS = [
  // === STARTER 5 (Unlocked from the start) ===
  {
    id: 'bram',
    name: 'Bram',
    element: 'earth',
    shape: 'bulwark',
    starter: true,
    flavor: 'Sturdy frontline wall with high HP & DEF.',
    base: { hp: 138, atk: 24, def: 22, spd: 18 },
    growth: { hp: 18, atk: 3.1, def: 3.4, spd: 1.4 },
    passive: {
      id: 'bedrock',
      name: 'Bedrock Resolve',
      desc: 'Starts combat with a Shield equal to 18% (+4%/Tier) Max HP.',
    },
    startingSkills: ['stone_bash', 'bulwark_stance', 'quake_slam'],
    learnset: { 5: 'earthen_aegis', 10: 'crag_breaker' },
    globalLabel: '+6% Team Shield Strength per Rank-Up',
    globalPerRank: { shieldPct: 0.06 },
  },
  {
    id: 'nori',
    name: 'Nori',
    element: 'water',
    shape: 'mystic',
    starter: true,
    flavor: 'Balanced sustain specialist with steady speed.',
    base: { hp: 108, atk: 24, def: 16, spd: 24 },
    growth: { hp: 13, atk: 3.2, def: 2.3, spd: 2.0 },
    passive: {
      id: 'tidal_flow',
      name: 'Tidal Flow',
      desc: 'Healing or shielding an ally boosts their Turn Gauge by +10% (+2%/Tier).',
    },
    startingSkills: ['tide_lance', 'spring_mend', 'soothing_rain'],
    learnset: { 5: 'tidal_surge', 10: 'riptide_pull' },
    globalLabel: '+7% Team Healing Power per Rank-Up',
    globalPerRank: { healPct: 0.07 },
  },
  {
    id: 'pyra',
    name: 'Pyra',
    element: 'fire',
    shape: 'flame',
    starter: true,
    flavor: 'High-ATK elemental caster built to detonate Primes.',
    base: { hp: 96, atk: 32, def: 13, spd: 25 },
    growth: { hp: 11, atk: 4.5, def: 1.8, spd: 2.1 },
    passive: {
      id: 'kindle',
      name: 'Kindle Spark',
      desc: 'Deals +16% (+4%/Tier) bonus damage against Primed enemies.',
    },
    startingSkills: ['ember_bolt', 'flame_sweep', 'cinder_pierce'],
    learnset: { 6: 'hearth_ward', 11: 'inferno_nova' },
    globalLabel: '+9% Elemental Reaction Damage per Rank-Up',
    globalPerRank: { reactionPct: 0.09 },
  },
  {
    id: 'sora',
    name: 'Sora',
    element: 'wind',
    shape: 'winged',
    starter: true,
    flavor: 'Lightning-fast skirmisher that controls tempo & crits.',
    base: { hp: 94, atk: 27, def: 13, spd: 32 },
    growth: { hp: 11, atk: 3.8, def: 1.8, spd: 2.9 },
    passive: {
      id: 'tailwind',
      name: 'Tailwind Edge',
      desc: 'Gains +12% (+3%/Tier) Crit Chance & starts battle +15% up the Timeline.',
    },
    startingSkills: ['gale_slash', 'tailwind_pulse', 'cyclone_rend'],
    learnset: { 6: 'updraft_gust', 10: 'zephyr_veil' },
    globalLabel: '+4% Team Speed per Rank-Up',
    globalPerRank: { spdPct: 0.04 },
  },
  {
    id: 'kael',
    name: 'Kael',
    element: 'water',
    shape: 'lancer',
    starter: true,
    flavor: 'Aggressive HP/ATK front-or-back bruiser.',
    base: { hp: 120, atk: 28, def: 17, spd: 22 },
    growth: { hp: 15, atk: 3.9, def: 2.4, spd: 1.9 },
    passive: {
      id: 'undertow',
      name: 'Undertow Drain',
      desc: 'Hitting a Soaked enemy heals Kael for 14% (+3%/Tier) of damage dealt.',
    },
    startingSkills: ['tide_lance', 'tidal_surge', 'riptide_pull'],
    learnset: { 5: 'spring_mend', 10: 'soothing_rain' },
    globalLabel: '+6% Team Max HP per Rank-Up',
    globalPerRank: { hpPct: 0.06 },
  },

  // === UNLOCKABLE CHARACTERS (Quests / Progression) ===
  {
    id: 'tessa',
    name: 'Tessa',
    element: 'earth',
    shape: 'bulwark',
    starter: false,
    unlockHint: 'Complete Quest: Quarry Clearing',
    flavor: 'Heavy armor-crushing powerhouse.',
    base: { hp: 128, atk: 31, def: 20, spd: 19 },
    growth: { hp: 16, atk: 4.3, def: 2.9, spd: 1.6 },
    passive: {
      id: 'faultline',
      name: 'Faultline',
      desc: 'All attacks ignore 20% (+4%/Tier) of target Defense.',
    },
    startingSkills: ['stone_bash', 'crag_breaker', 'quake_slam'],
    learnset: { 6: 'bulwark_stance', 10: 'earthen_aegis' },
    globalLabel: '+6% Team DEF per Rank-Up',
    globalPerRank: { defPct: 0.06 },
  },
  {
    id: 'ignis',
    name: 'Ignis',
    element: 'fire',
    shape: 'flame',
    starter: false,
    unlockHint: 'Complete Quest: Ember Outriders',
    flavor: 'Ultra-aggressive burst striker.',
    base: { hp: 90, atk: 36, def: 11, spd: 27 },
    growth: { hp: 10, atk: 5.0, def: 1.6, spd: 2.3 },
    passive: {
      id: 'cinder_surge',
      name: 'Cinder Surge',
      desc: 'Weakness hits deal +15% (+4%/Tier) extra damage.',
    },
    startingSkills: ['ember_bolt', 'cinder_pierce', 'inferno_nova'],
    learnset: { 5: 'flame_sweep', 9: 'hearth_ward' },
    globalLabel: '+6% Team ATK per Rank-Up',
    globalPerRank: { atkPct: 0.06 },
  },
  {
    id: 'zeph',
    name: 'Zeph',
    element: 'wind',
    shape: 'winged',
    starter: false,
    unlockHint: 'Complete Quest: Gale Ridge Recon',
    flavor: 'Evasive tempo controller who accelerates team growth.',
    base: { hp: 98, atk: 25, def: 15, spd: 34 },
    growth: { hp: 12, atk: 3.5, def: 2.0, spd: 3.1 },
    passive: {
      id: 'slipstream',
      name: 'Slipstream',
      desc: '14% (+3%/Tier) chance to Evade hits & grants +12% self Turn Gauge on dodge.',
    },
    startingSkills: ['gale_slash', 'updraft_gust', 'zephyr_veil'],
    learnset: { 6: 'tailwind_pulse', 10: 'cyclone_rend' },
    globalLabel: '+8% Open-World Speed & +8% Action XP per Rank-Up',
    globalPerRank: { moveSpeedPct: 0.08, xpPct: 0.08 },
  },
  {
    id: 'mira',
    name: 'Mira',
    element: 'earth',
    shape: 'mystic',
    starter: false,
    unlockHint: 'Complete Quest: Supply Line Sweep',
    flavor: 'Resilient tactician who shields wounded allies passively.',
    base: { hp: 118, atk: 22, def: 21, spd: 23 },
    growth: { hp: 14, atk: 3.0, def: 3.0, spd: 2.0 },
    passive: {
      id: 'earthen_grace',
      name: 'Earthen Grace',
      desc: 'At turn end, grants a small Shield (10% + 2%/Tier HP) to lowest-HP ally.',
    },
    startingSkills: ['stone_bash', 'earthen_aegis', 'quake_slam'],
    learnset: { 5: 'bulwark_stance', 9: 'crag_breaker' },
    globalLabel: '+12% Bronze, Silver & Material Drops per Rank-Up',
    globalPerRank: { dropPct: 0.12 },
  },
  {
    id: 'cinder',
    name: 'Cinder',
    element: 'fire',
    shape: 'lancer',
    starter: false,
    unlockHint: 'Complete Quest: First Awakening',
    flavor: 'Durable fire bruiser who hits harder as combat heats up.',
    base: { hp: 124, atk: 29, def: 16, spd: 22 },
    growth: { hp: 15, atk: 4.0, def: 2.3, spd: 1.9 },
    passive: {
      id: 'hearthblood',
      name: 'Hearthblood',
      desc: 'Taking damage builds +7% (+2%/Tier) ATK for the rest of battle (up to 4 stacks).',
    },
    startingSkills: ['ember_bolt', 'hearth_ward', 'flame_sweep'],
    learnset: { 6: 'cinder_pierce', 10: 'inferno_nova' },
    globalLabel: '-6% Town Shop Prices per Rank-Up',
    globalPerRank: { shopDiscountPct: 0.06 },
  },

  // === SPECIAL ELEMENT: AETHER (NEUTRAL — 1.0x vs everything) ===
  {
    id: 'lyra',
    name: 'Lyra',
    element: 'aether',
    shape: 'aether',
    starter: false,
    unlockHint: 'Complete Quest: Echoes of Balance',
    flavor: 'Untyped Aether anchor: zero elemental weaknesses anywhere.',
    base: { hp: 126, atk: 27, def: 20, spd: 26 },
    growth: { hp: 16, atk: 3.8, def: 2.8, spd: 2.3 },
    passive: {
      id: 'harmonic',
      name: 'Harmonic Balance',
      desc: 'Every 2nd turn generates +1 bonus Team Focus. Never weak to any element.',
    },
    startingSkills: ['aether_pulse', 'harmonic_surge', 'null_barrier', 'chrono_shift'],
    learnset: {},
    globalLabel: '+4% All Stats & +0.5 Starting Focus per Rank-Up',
    globalPerRank: { atkPct: 0.04, defPct: 0.04, hpPct: 0.04, startFocus: 0.5 },
  },

  // === SPECIAL ELEMENT: PRISM (VOLATILE — 1.5x dealt & taken vs all 4 core elements + Prism) ===
  {
    id: 'vex',
    name: 'Vex',
    element: 'prism',
    shape: 'prism',
    starter: false,
    unlockHint: 'Complete Story Climax Quest: The Shattered Sovereign (Tier 3)',
    flavor: 'Volatile Prism carry: 1.5× dealt & taken vs all 4 elements. Protect at all costs.',
    base: { hp: 88, atk: 38, def: 12, spd: 30 },
    growth: { hp: 10, atk: 5.4, def: 1.6, spd: 2.6 },
    passive: {
      id: 'refraction',
      name: 'Refraction Loop',
      desc: 'Triggering Prism Shatter boosts Vex +28% (+5%/Tier) up the Turn Timeline.',
    },
    startingSkills: ['prism_dart', 'refraction_beam', 'prismatic_nova'],
    learnset: { 8: 'chrono_shift' },
    globalLabel: '+8% Weakness Damage Globally per Rank-Up',
    globalPerRank: { weakPct: 0.08 },
  },
];

export const CHAR_BY_ID = Object.fromEntries(CHARACTERS.map(c => [c.id, c]));

export function getTierUpgradeCost(charId, targetTier) {
  const def = CHAR_BY_ID[charId];
  const req = TIER_REQUIREMENTS[targetTier];
  if (!def || !req) return null;
  const mats = {};
  const primary = ELEMENT_PRIMARY_MAT[def.element];
  if (req.elemMats > 0) mats[primary] = (mats[primary] || 0) + req.elemMats;
  if (req.aether > 0) mats.aether_dust = (mats.aether_dust || 0) + req.aether;
  if (req.prism > 0) mats.prism_core = (mats.prism_core || 0) + req.prism;
  if (req.apex > 0) mats.apex_sigil = (mats.apex_sigil || 0) + req.apex;
  return {
    minLevel: req.minLevel,
    cost: { ...(req.cost || {}) },
    mats,
    label: req.label,
  };
}
