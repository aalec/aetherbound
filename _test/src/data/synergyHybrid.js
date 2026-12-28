/**
 * Strong Hybrid Synergy & 3-Skill Character Variety System (_test/ sandbox only).
 *
 * Combines 3 pillars without touching production src/:
 *  1. 3-Skill Tight Identity ([Bespoke Basic, Signature, 1 Curated Flex]) with 4 Disciplines
 *     partitioning all 12 Shop Tomes (3 each) + 2 Hero-Specific Aspect skills per hero.
 *  2. 19 Bespoke Slot-0 Hero Basics (every hero feels distinct from Turn 1).
 *  3. Sharp Role & Kit Splits (No-Shield Vengeance Doran vs Aegis Bram, 3F Saboteur Nyx vs 7F Vex,
 *     3F Wildfire DoT Pyra vs 6F Consume-All Ignis, Squad-Evade Zeph, Bloodtide Kael, Overheal Nori,
 *     Frontline Counter-Aggro Kestrel).
 */

import { SKILLS } from '../../../src/data/skills.js';
import { CHAR_BY_ID, getTierPower } from '../../../src/data/characters.js';
import {
  computeGlobalBonuses,
  getCharacterSetBonuses,
  getEquipmentStats,
  getActivePartyIds,
  computeTeamResonance,
} from '../../../src/engine/state.js';

export const BASE_MAX_FOCUS = 5;
export const MAX_OVERCAP_FOCUS = 8;
export const STAGGER_DMG_MULT = 1.28;
export const HYBRID_SKILL_SLOTS = 3; // [0: Bespoke Basic, 1: Signature, 2: 1 Curated Flex]

/** Heroes that passively raise Team Max Focus while alive (capped at 8). */
export const FOCUS_CAP_BONUS = {
  lyra: 2,
  zeph: 1,
  nori: 1,
};

/**
 * 4 Curated Disciplines cleanly partitioning all 12 Shop Tomes (4 × 3, zero overlap on battery/barrier).
 */
export const DISCIPLINES = {
  guardian: {
    id: 'guardian',
    name: 'Guardian',
    color: '#d97706',
    identity: 'Frontline Protection, Taunt, Team Wards & Cleanse',
    tomes: ['bulwark_stance', 'null_barrier', 'spring_mend'],
  },
  conduit: {
    id: 'conduit',
    name: 'Conduit',
    color: '#38bdf8',
    identity: 'Focus Economy, Squad Tempo & Turn-Gauge Lock',
    tomes: ['harmonic_surge', 'tailwind_pulse', 'frost_shackle'],
  },
  catalyst: {
    id: 'catalyst',
    name: 'Catalyst',
    color: '#c084fc',
    identity: 'Cross-Element Row Priming, Reactions & Debuff Spread',
    tomes: ['tidal_surge', 'flame_sweep', 'updraft_gust'],
  },
  executioner: {
    id: 'executioner',
    name: 'Executioner',
    color: '#f43f5e',
    identity: 'Armor/Shell Shatter, Back-Row Pierce & Finishing Pressure',
    tomes: ['crag_breaker', 'cinder_pierce', 'quake_slam'],
  },
};

export const TOME_DISCIPLINE_BY_ID = {};
for (const disc of Object.values(DISCIPLINES)) {
  for (const tid of disc.tomes) {
    TOME_DISCIPLINE_BY_ID[tid] = disc;
  }
}

/** Per-hero Discipline, 2 Hero-Specific Aspect flex options, and default Flex skill for Slot 2. */
export const HERO_CURATED_CONFIG = {
  // Conduits (4)
  lyra:    { discipline: 'conduit',     aspects: ['chrono_shift', 'aether_aegis'],    defaultFlex: 'harmonic_surge' },
  zeph:    { discipline: 'conduit',     aspects: ['zephyr_veil', 'updraft_gust'],     defaultFlex: 'tailwind_pulse' },
  veyra:   { discipline: 'conduit',     aspects: ['glacier_wall', 'tidal_surge'],     defaultFlex: 'frost_shackle' },
  zephyra: { discipline: 'conduit',     aspects: ['updraft_gust', 'zephyr_veil'],     defaultFlex: 'tailwind_pulse' },

  // Guardians (5)
  bram:    { discipline: 'guardian',    aspects: ['earthen_aegis', 'crag_breaker'],   defaultFlex: 'null_barrier' },
  doran:   { discipline: 'guardian',    aspects: ['thorn_bastion', 'crag_breaker'],   defaultFlex: 'thorn_bastion' },
  mira:    { discipline: 'guardian',    aspects: ['earthen_aegis', 'glacier_wall'],   defaultFlex: 'null_barrier' },
  nori:    { discipline: 'guardian',    aspects: ['soothing_rain', 'spring_mend'],    defaultFlex: 'soothing_rain' },
  cinder:  { discipline: 'guardian',    aspects: ['hearth_ward', 'searing_brand'],    defaultFlex: 'hearth_ward' },

  // Catalysts (4)
  pyra:    { discipline: 'catalyst',    aspects: ['hearth_ward', 'searing_brand'],    defaultFlex: 'updraft_gust' },
  corvus:  { discipline: 'catalyst',    aspects: ['frost_shackle', 'riptide_pull'],   defaultFlex: 'flame_sweep' },
  kael:    { discipline: 'catalyst',    aspects: ['riptide_pull', 'frost_shackle'],   defaultFlex: 'riptide_pull' },
  nyx:     { discipline: 'catalyst',    aspects: ['prism_amplify', 'refraction_beam'], defaultFlex: 'prism_amplify' },

  // Executioners (6)
  tessa:   { discipline: 'executioner', aspects: ['earthen_aegis', 'bulwark_stance'], defaultFlex: 'crag_breaker' },
  ignis:   { discipline: 'executioner', aspects: ['flame_sweep', 'cinder_execute'],   defaultFlex: 'cinder_pierce' },
  sora:    { discipline: 'executioner', aspects: ['razor_feint', 'cyclone_rend'],     defaultFlex: 'razor_feint' },
  kestrel: { discipline: 'executioner', aspects: ['gale_counter', 'razor_feint'],     defaultFlex: 'gale_counter' },
  ashara:  { discipline: 'executioner', aspects: ['cinder_execute', 'razor_feint'],   defaultFlex: 'cinder_execute' },
  vex:     { discipline: 'executioner', aspects: ['refraction_beam', 'chrono_shift'], defaultFlex: 'refraction_beam' },
};

export function getHeroDiscipline(charId) {
  const cfg = HERO_CURATED_CONFIG[charId];
  return cfg ? DISCIPLINES[cfg.discipline] : null;
}

export function getTomeDiscipline(skillId) {
  return TOME_DISCIPLINE_BY_ID[skillId] || null;
}

export function getAllowedFlexPool(charId) {
  const cfg = HERO_CURATED_CONFIG[charId];
  if (!cfg) return [];
  const discTomes = DISCIPLINES[cfg.discipline]?.tomes || [];
  return [...new Set([...discTomes, ...(cfg.aspects || [])])];
}

export function isLegalFlexSkill(charId, skillId) {
  return getAllowedFlexPool(charId).includes(skillId);
}

/**
 * _test/-only Stat & Passive differentiation overrides (zero mutation of src/data/characters.js).
 */
export const HERO_HYBRID_OVERRIDES = {
  nyx: {
    role: 'support',
    flavor: 'Dark-prism saboteur who steals shields & buffs and marks foes with Eclipse without consuming Primes.',
    base: { hp: 114, atk: 25, def: 16, spd: 32 },
    growth: { hp: 14, atk: 3.4, def: 2.2, spd: 2.8 },
    passive: {
      id: 'eclipse_weave',
      name: 'Eclipse Weave',
      value: 0.18,
      perTier: 0.03,
      desc: 'Prism hits refract Primes without consuming them, deal +60% (+15%/T) Shield dmg (stealing 50% as Squad Shield), and stamp Eclipse Mark (+18% +3%/T ally dmg & +25% Reaction dmg).',
    },
  },
  vex: {
    flavor: 'Volatile 7-FOC Prism hyper-carry who consumes Primes for amplified Prism Shatter and steals turns via Refraction.',
    passive: {
      id: 'refraction',
      name: 'Refraction Loop',
      value: 0.28,
      perTier: 0.05,
      desc: 'Prism Shatter boosts Vex +28% (+5%/T) Turn Gauge and deals +12% (+3%/T) bonus Shatter Reaction damage.',
    },
  },
  doran: {
    flavor: 'No-shield obsidian juggernaut who reflects raw damage + DEF as thorns, stores hits into Vengeance, and self-heals on detonation.',
    base: { hp: 162, atk: 22, def: 30, spd: 15 },
    growth: { hp: 21.5, atk: 2.8, def: 4.4, spd: 1.2 },
    passive: {
      id: 'obsidian_vengeance',
      name: 'Obsidian Vengeance',
      value: 0.22,
      perTier: 0.05,
      desc: 'Reflects 22% (+5%/T) dmg + 32% DEF (1.5× stronger with NO Shield!), heals 10% DEF on raw HP hits, and banks incoming damage into a Vengeance Pool.',
    },
  },
  pyra: {
    flavor: 'Blazing-fast Wildfire DoT catalyst who stacks amplified Burn across all foes and double-ticks Burns without removing them.',
    base: { hp: 98, atk: 30, def: 14, spd: 31 },
    growth: { hp: 11.5, atk: 4.2, def: 1.9, spd: 2.7 },
    passive: {
      id: 'wildfire_catalyst',
      name: 'Wildfire Catalyst',
      value: 0.16,
      perTier: 0.04,
      desc: '+16% (+4%/T) dmg vs Primed/Burning foes; Fire hits stack amplified Burn (+32%/hit); all enemy Burn ticks deal +35% dmg while Pyra lives.',
    },
  },
  ignis: {
    flavor: 'Titanic-ATK slow meteor finisher who scales with every Primed/Burning foe and consumes all Burns & Primes in one apocalypse.',
    base: { hp: 94, atk: 40, def: 12, spd: 21 },
    growth: { hp: 10.5, atk: 5.6, def: 1.7, spd: 1.8 },
    passive: {
      id: 'solar_collapse',
      name: 'Solar Collapse',
      value: 0.15,
      perTier: 0.04,
      desc: 'Weakness hits deal +15% (+4%/T) extra dmg; gains +8% ATK per Burning or Primed enemy alive (up to +40%).',
    },
  },
  zeph: {
    flavor: 'Fastest hero alive; grants the whole squad Evasion & Mirage Veil, turning ANY ally dodge into Gauge, Focus, and a free Gale counter.',
    base: { hp: 100, atk: 25, def: 15, spd: 35 },
    growth: { hp: 12.5, atk: 3.5, def: 2.0, spd: 3.2 },
    passive: {
      id: 'slipstream_mirage',
      name: 'Slipstream Mirage',
      value: 0.16,
      perTier: 0.03,
      desc: '16% (+3%/T) self Evade & +10% (+2%/T) Squad Evade; ANY ally dodge grants +15% Gauge, +1 FOC (1×/t) & triggers a free Gale-priming counter.',
    },
  },
  kael: {
    flavor: 'Aggressive drain-berserker who ramps ATK when wounded, stores Overheals as Bloodtide burst & Grit (-18% dmg taken), and heals his Front partner via Soak.',
    base: { hp: 138, atk: 33, def: 18, spd: 24 },
    growth: { hp: 18, atk: 4.7, def: 2.5, spd: 2.1 },
    passive: {
      id: 'bloodtide_undertow',
      name: 'Bloodtide Undertow',
      value: 0.24,
      perTier: 0.04,
      desc: '24% (+4%/T) Drain vs Soaked/Debuffed foes; missing HP ramps ATK (+12%/15% missing); Overheals charge Bloodtide (+35% bonus Water burst & -18% dmg taken).',
    },
  },
  nori: {
    flavor: 'Pure HP-mending Cap-Breaker whose Overheals convert into Tide Surge (+Gauge & +ATK) without breaking No-Shield synergies.',
    passive: {
      id: 'tidal_flow',
      name: 'Tidal Flow',
      value: 0.12,
      perTier: 0.02,
      desc: 'Healing boosts ally Gauge +12% (+2%/T); +25% heal on allies <75% HP; Overheals grant Tide Surge (+10% extra Gauge & +15% ATK, 2t — zero Shields).',
    },
  },
  kestrel: {
    flavor: 'Bruiser duelist who Riposte-counters incoming blows, assists whenever Front/Taunting/Shielded allies are hit, and shreds single bosses.',
    base: { hp: 114, atk: 32, def: 18, spd: 29 },
    growth: { hp: 14, atk: 4.5, def: 2.4, spd: 2.4 },
    passive: {
      id: 'riposte',
      name: 'Riposte',
      value: 0.28,
      perTier: 0.04,
      desc: '28% (+4%/T) chance (100% with +ATK buff or Riposte Stance) to counter for 85% ATK; Riposte-Assists whenever any Front/Taunting/Shielded ally is hit.',
    },
  },
};

export function getHybridHeroDef(charId) {
  const base = CHAR_BY_ID[charId];
  if (!base) return null;
  const ov = HERO_HYBRID_OVERRIDES[charId];
  if (!ov) return base;
  return {
    ...base,
    ...ov,
    base: ov.base ? { ...base.base, ...ov.base } : base.base,
    growth: ov.growth ? { ...base.growth, ...ov.growth } : base.growth,
    passive: ov.passive ? { ...base.passive, ...ov.passive } : base.passive,
  };
}

/**
 * Exact mirror of src/engine/state.js computeCharacterStats using getHybridHeroDef(charId)
 * so both BattleEngine and Squad UI reflect reworked stat shapes cleanly in _test/.
 */
export function computeHybridCharacterStats(state, charId) {
  const def = getHybridHeroDef(charId);
  const inst = state.roster?.[charId];
  if (!def || !inst) {
    return { maxHp: 100, atk: 20, def: 10, spd: 20, crit: 0.08, healPct: 0, shieldPct: 0, reactionPct: 0, weakPct: 0, threat: 0 };
  }
  const g = computeGlobalBonuses(state);
  const setRes = getCharacterSetBonuses(state, charId);
  const st = setRes.totals;

  const lv = (inst.tier > 1 ? 20 : Math.min(20, inst.level)) - 1;
  const power = getTierPower(inst.tier, inst.level);

  let hp = (def.base.hp + def.growth.hp * lv) * power;
  let atk = (def.base.atk + def.growth.atk * lv) * power;
  let defStat = (def.base.def + def.growth.def * lv) * power;
  let spd = (def.base.spd + def.growth.spd * lv) * power;

  let crit = 0.08 + (g.critPct || 0) + (st.critPct || 0);
  let healPct = (g.healPct || 0) + (st.healPct || 0);
  let shieldPct = (g.shieldPct || 0) + (st.shieldPct || 0);
  let reactionPct = (g.reactionPct || 0) + (st.reactionPct || 0);
  let weakPct = (g.weakPct || 0) + (st.weakPct || 0);
  let threat = 0;

  for (const slot of ['weapon', 'armor', 'accessory']) {
    const eqUid = inst.equip?.[slot];
    if (!eqUid) continue;
    const itemObj = state.ownedEquipment.find(e => e.uid === eqUid);
    if (!itemObj) continue;
    const eqStats = getEquipmentStats(itemObj);
    if (eqStats.hp) hp += eqStats.hp;
    if (eqStats.atk) atk += eqStats.atk;
    if (eqStats.def) defStat += eqStats.def;
    if (eqStats.spd) spd += eqStats.spd;
    if (eqStats.crit) crit += eqStats.crit;
    if (eqStats.healPct) healPct += eqStats.healPct;
    if (eqStats.shieldPct) shieldPct += eqStats.shieldPct;
    if (eqStats.reactionPct) reactionPct += eqStats.reactionPct;
    if (eqStats.threat) threat += eqStats.threat;
  }

  if (def.passive?.id === 'tailwind') {
    crit += (def.passive.value || 0.12) + (inst.tier - 1) * (def.passive.perTier || 0.03);
  }

  hp = Math.round(hp * (1 + (g.hpPct || 0) + (st.hpPct || 0)));
  atk = Math.round(atk * (1 + (g.atkPct || 0) + (st.atkPct || 0)));
  defStat = Math.round(defStat * (1 + (g.defPct || 0) + (st.defPct || 0)));
  spd = Math.round(spd * (1 + (g.spdPct || 0) + (st.spdPct || 0)));

  if (state.unlockedSystems?.resonanceForge && getActivePartyIds(state).includes(charId)) {
    const rt = computeTeamResonance(state).totals;
    hp = Math.round(hp * (1 + (rt.hpPct || 0)));
    atk = Math.round(atk * (1 + (rt.atkPct || 0)));
    defStat = Math.round(defStat * (1 + (rt.defPct || 0)));
    spd = Math.round(spd * (1 + (rt.spdPct || 0)));
    crit += rt.critPct || 0;
    healPct += rt.healPct || 0;
    shieldPct += rt.shieldPct || 0;
    reactionPct += rt.reactionPct || 0;
  }

  return {
    maxHp: hp,
    atk,
    def: defStat,
    spd,
    crit,
    healPct,
    shieldPct,
    reactionPct,
    weakPct,
    threat,
  };
}

// =========================================================================
// 19 BESPOKE SLOT-0 HERO BASICS (Turn-1 Identity — Zero Shared Basic Clones!)
// =========================================================================
export const BESPOKE_BASICS = {
  // === AETHER ===
  basic_aether_chime: {
    id: 'basic_aether_chime',
    ownerId: 'lyra',
    name: 'Aether Chime',
    element: 'aether',
    cost: 0,
    focusGain: 1,
    power: 1.00,
    targetType: 'enemy_single',
    isBespokeBasic: true,
    desc: 'Neutral Aether strike (+1 FOC) pulsing +12% Turn Gauge to your highest-ATK ally.',
  },

  // === EARTH (4 distinct basics) ===
  basic_aegis_bash: {
    id: 'basic_aegis_bash',
    ownerId: 'bram',
    name: 'Aegis Bash',
    element: 'earth',
    cost: 0,
    focusGain: 1,
    power: 0.96,
    targetType: 'enemy_melee',
    primeChance: 0.70,
    isBespokeBasic: true,
    desc: 'Earth slam (+1 FOC, Earthed) building a 12% Max HP self-Shield & sharing 25% to Back Row.',
  },
  basic_obsidian_maul: {
    id: 'basic_obsidian_maul',
    ownerId: 'doran',
    name: 'Obsidian Maul',
    element: 'earth',
    cost: 0,
    focusGain: 1,
    power: 0.92,
    targetType: 'enemy_melee',
    primeChance: 0.70,
    isBespokeBasic: true,
    desc: 'No-Shield DEF maul (+1 FOC, +85% DEF dmg) granting 1 Obsidian Spike (+8% Reflect/+10% DEF, max 3) & 1t Taunt.',
  },
  basic_faultline_cleave: {
    id: 'basic_faultline_cleave',
    ownerId: 'tessa',
    name: 'Faultline Cleave',
    element: 'earth',
    cost: 0,
    focusGain: 1,
    power: 1.04,
    ignoreDef: 0.30,
    targetType: 'enemy_melee',
    primeChance: 0.75,
    isBespokeBasic: true,
    desc: 'Armor-cracking cleave (+1 FOC, 30% DEF ignore, -12% DEF 2t) + 28% personal Shield as bonus Earth dmg.',
  },
  basic_crystal_shard: {
    id: 'basic_crystal_shard',
    ownerId: 'mira',
    name: 'Crystal Shard',
    element: 'earth',
    cost: 0,
    focusGain: 1,
    power: 0.94,
    targetType: 'enemy_single',
    primeChance: 0.75,
    isBespokeBasic: true,
    desc: 'Ranged Earth shard (+1 FOC, Earthed) granting 10% Max HP Ward to lowest-Shield ally (triggers Shield-Bomb!).',
  },

  // === WATER (4 distinct basics) ===
  basic_spring_droplet: {
    id: 'basic_spring_droplet',
    ownerId: 'nori',
    name: 'Spring Droplet',
    element: 'water',
    cost: 0,
    focusGain: 1,
    power: 0.96,
    targetType: 'enemy_single',
    primeChance: 0.80,
    isBespokeBasic: true,
    desc: 'Water bolt (+1 FOC, Soaked) mending lowest-HP ally 9% HP; Overheal grants Tide Surge (+10% Gauge & +15% ATK).',
  },
  basic_undertow_thrust: {
    id: 'basic_undertow_thrust',
    ownerId: 'kael',
    name: 'Undertow Thrust',
    element: 'water',
    cost: 0,
    focusGain: 1,
    power: 0.98,
    lifesteal: 0.22,
    targetType: 'enemy_pierce',
    primeChance: 0.85,
    isBespokeBasic: true,
    desc: 'Piercing lance (+1 FOC, Soaked, 22% Drain) healing Front partner 6% HP vs Soaked & feeding Bloodtide on Overheal.',
  },
  basic_rime_needle: {
    id: 'basic_rime_needle',
    ownerId: 'veyra',
    name: 'Rime Needle',
    element: 'water',
    cost: 0,
    focusGain: 1,
    power: 0.94,
    pushback: 14,
    targetType: 'enemy_single',
    primeChance: 0.85,
    isBespokeBasic: true,
    desc: 'Chilling spike (+1 FOC, Soaked, -14% dedicated pushback) driving low-Gauge foes straight into STAGGER.',
  },
  basic_maelstrom_bolt: {
    id: 'basic_maelstrom_bolt',
    ownerId: 'corvus',
    name: 'Maelstrom Bolt',
    element: 'water',
    cost: 0,
    focusGain: 1,
    power: 1.00,
    targetType: 'enemy_single',
    primeChance: 0.90,
    isBespokeBasic: true,
    desc: 'Storm bolt (+1 FOC, +20% Reaction dmg) splashing Soak to an adjacent row foe (50%, or 100% on Reaction).',
  },

  // === FIRE (4 distinct basics) ===
  basic_wildfire_spark: {
    id: 'basic_wildfire_spark',
    ownerId: 'pyra',
    name: 'Wildfire Spark',
    element: 'fire',
    cost: 0,
    focusGain: 1,
    power: 1.02,
    targetType: 'enemy_single',
    primeChance: 0.85,
    isBespokeBasic: true,
    desc: 'Flame spark (+1 FOC, Scorched) extending Burn +1t and spreading amplified Burn to an adjacent row foe.',
  },
  basic_magma_bolt: {
    id: 'basic_magma_bolt',
    ownerId: 'ignis',
    name: 'Magma Bolt',
    element: 'fire',
    cost: 0,
    focusGain: 1,
    power: 1.08,
    targetType: 'enemy_single',
    primeChance: 0.70,
    isBespokeBasic: true,
    desc: 'Solar bolt (+1 FOC, Scorched) generating +1 bonus FOC (+2 total!) on Weakness hit or vs DEF-shredded/Scorched foe.',
  },
  basic_hearth_cleave: {
    id: 'basic_hearth_cleave',
    ownerId: 'cinder',
    name: 'Hearth Cleave',
    element: 'fire',
    cost: 0,
    focusGain: 1,
    power: 1.04,
    targetType: 'enemy_melee',
    primeChance: 0.85,
    isBespokeBasic: true,
    desc: 'Blazing swing (+1 FOC, Scorched) building +1 Hearthblood (shared with Front partner) & healing 7% HP at 2+ stacks.',
  },
  basic_crimson_mark: {
    id: 'basic_crimson_mark',
    ownerId: 'ashara',
    name: 'Crimson Mark',
    element: 'fire',
    cost: 0,
    focusGain: 1,
    power: 1.06,
    critBonus: 0.12,
    targetType: 'enemy_single',
    primeChance: 0.70,
    isBespokeBasic: true,
    desc: 'Assassin dart (+1 FOC, +12% Crit) marking foe Hunted (2t: Execute/Pursuit triggers at <55% HP & +10% ally Crit).',
  },

  // === WIND (4 distinct basics) ===
  basic_tailwind_cut: {
    id: 'basic_tailwind_cut',
    ownerId: 'sora',
    name: 'Tailwind Cut',
    element: 'wind',
    cost: 0,
    focusGain: 1,
    power: 0.98,
    critBonus: 0.15,
    selfGaugeBoost: 14,
    targetType: 'enemy_single',
    primeChance: 0.75,
    isBespokeBasic: true,
    desc: 'Agile slash (+1 FOC, +15% Crit, +14% self-Gauge, Gale) dealing +22% dmg vs Staggered/Slowed/Primed foes.',
  },
  basic_slipstream_dart: {
    id: 'basic_slipstream_dart',
    ownerId: 'zeph',
    name: 'Slipstream Dart',
    element: 'wind',
    cost: 0,
    focusGain: 1,
    power: 0.96,
    selfGaugeBoost: 12,
    targetType: 'enemy_single',
    primeChance: 0.75,
    isBespokeBasic: true,
    desc: 'Swift gale (+1 FOC, +12% self-Gauge) granting +12% Evasion (1t) to lowest-HP Front ally (+10% SPD if already evasive).',
  },
  basic_duelist_feint: {
    id: 'basic_duelist_feint',
    ownerId: 'kestrel',
    name: 'Duelist Feint',
    element: 'wind',
    cost: 0,
    focusGain: 1,
    power: 1.00,
    pushback: 10,
    selfGaugeBoost: 16,
    targetType: 'enemy_single',
    primeChance: 0.75,
    isBespokeBasic: true,
    desc: 'Riposte feint (+1 FOC, +16% self-Gauge, -10% foe Gauge) granting 10% Shield & 1t Riposte Stance (100% Counter).',
  },
  basic_mirage_sweep: {
    id: 'basic_mirage_sweep',
    ownerId: 'zephyra',
    name: 'Mirage Sweep',
    element: 'wind',
    cost: 0,
    focusGain: 1,
    power: 0.96,
    pushback: 10,
    targetType: 'enemy_single',
    primeChance: 0.80,
    isBespokeBasic: true,
    desc: 'Phasing sweep (+1 FOC, -10% Gauge, Gale) granting +10% Evasion (1t) & Exposing enemy Back Row (1t) from Front.',
  },

  // === PRISM (2 distinct basics) ===
  basic_prism_lance: {
    id: 'basic_prism_lance',
    ownerId: 'vex',
    name: 'Prism Lance',
    element: 'prism',
    cost: 0,
    focusGain: 1,
    power: 1.14,
    selfGaugeBoost: 18,
    targetType: 'enemy_single',
    isBespokeBasic: true,
    desc: 'Volatile Prism lance (+1 FOC, +18% self-Gauge, +10% extra on Prism Shatter) racing toward 7F Singularity.',
  },
  basic_eclipse_siphon: {
    id: 'basic_eclipse_siphon',
    ownerId: 'nyx',
    name: 'Eclipse Siphon',
    element: 'prism',
    cost: 0,
    focusGain: 1,
    power: 0.98,
    preservePrimes: true,
    targetType: 'enemy_single',
    isBespokeBasic: true,
    desc: 'Void siphon (+1 FOC, keeps Primes!) stealing 35% enemy Shield, -15% foe ATK (2t) & stamping Eclipse Mark.',
  },
};

export const HERO_BASIC_ID = {};
for (const sk of Object.values(BESPOKE_BASICS)) {
  HERO_BASIC_ID[sk.ownerId] = sk.id;
}

// =========================================================================
// 19 EXCLUSIVE SIGNATURE SKILLS (Slot 1 — With Sharp Role Differentiation!)
// =========================================================================
export const HYBRID_SKILLS = {
  // === 3 CAP-BREAKER BATTERY SIGNATURES ===
  sig_harmonic_reservoir: {
    id: 'sig_harmonic_reservoir',
    ownerId: 'lyra',
    name: 'Harmonic Reservoir',
    element: 'aether',
    cost: 0,
    focusGain: 2,
    power: 0,
    shieldScale: 0.16,
    gaugeBoost: 22,
    cooldown: 2,
    targetType: 'ally_single',
    isSignature: true,
    surgeHint: 'Cast at 5+ Focus: +15% Squad ATK (2t)',
    desc: '+2 FOC, 16% Ward & +22% Gauge to an ally (2t CD). +SURGE at 5+ FOC: +15% Squad ATK.',
  },
  sig_gale_conduit: {
    id: 'sig_gale_conduit',
    ownerId: 'zeph',
    name: 'Gale Conduit',
    element: 'wind',
    cost: 0,
    focusGain: 1,
    power: 0,
    gaugeAllBoost: 15,
    buff: { stat: 'spd', pct: 0.18, turns: 2 },
    mirageVeilTurns: 2,
    cooldown: 2,
    targetType: 'ally_all',
    isSignature: true,
    surgeHint: 'Focus >= 4 or any ally dodged recently: +1 extra FOC & +10% Squad Heal',
    desc: '+1 FOC, Squad +15% Gauge, +18% SPD & Mirage Veil (+17% Squad Evade, 2t). +SURGE: +1 extra FOC & +10% Squad Heal!',
  },
  sig_wellspring_tide: {
    id: 'sig_wellspring_tide',
    ownerId: 'nori',
    name: 'Wellspring Tide',
    element: 'water',
    cost: 0,
    focusGain: 1,
    power: 0,
    healAllScale: 0.16,
    cleanse: true,
    cooldown: 2,
    targetType: 'ally_all',
    isSignature: true,
    surgeHint: 'Any ally <75% HP OR 3+ allies at full HP: +1 extra FOC & +22% pull to slowest ally',
    desc: '+1 FOC, Squad 16% Heal & Cleanse (2t CD, zero Shields; Overheal grants Tide Surge). +SURGE: +1 FOC & +22% pull.',
  },

  // === 5 FRONTLINE / SUPPORT ENGINE SIGNATURES ===
  sig_fortress_oath: {
    id: 'sig_fortress_oath',
    ownerId: 'bram',
    name: 'Fortress Oath',
    element: 'earth',
    cost: 0,
    focusGain: 1,
    power: 0,
    selfShieldScale: 0.30,
    buff: { stat: 'def', pct: 0.22, turns: 2 },
    tauntTurns: 2,
    cooldown: 2,
    targetType: 'self',
    isSignature: true,
    surgeHint: 'In Front Row: shares 35% of Shield to Back Row',
    desc: '+1 FOC, 30% Shield, +22% DEF & 2t Taunt (2t CD). +SURGE in Front: shares 35% Shield to Back.',
  },
  sig_crucible_vow: {
    id: 'sig_crucible_vow',
    ownerId: 'cinder',
    name: 'Crucible Vow',
    element: 'fire',
    cost: 0,
    focusGain: 1,
    power: 1.15,
    primeChance: 1.0,
    selfShieldScale: 0.18,
    tauntTurns: 2,
    cooldown: 2,
    targetType: 'enemy_melee',
    isSignature: true,
    surgeHint: '2+ Hearthblood stacks: 25% Drain, 2t Burn, heals BOTH Front allies 15% HP & shares Hearthblood',
    desc: '+1 FOC, Melee Scorch, 18% Shield & 2t Taunt (2t CD). +SURGE at 2+ Hearth: 25% Drain, 2t Burn & 15% Front Heal.',
  },
  sig_undertow_spear: {
    id: 'sig_undertow_spear',
    ownerId: 'kael',
    name: 'Undertow Spear',
    element: 'water',
    cost: 0,
    focusGain: 1,
    power: 1.62,
    lifesteal: 0.45,
    primeChance: 1.0,
    debuffAll: { stat: 'def', pct: 0.22, turns: 2 },
    debuffAtkAll: { stat: 'atk', pct: 0.18, turns: 2 },
    cooldown: 2,
    targetType: 'enemy_pierce',
    isSignature: true,
    surgeHint: 'Target Soaked, Kael <75% HP, or Bloodtide charged: +30% dmg, +18% Front Heal & +20% Gauge',
    desc: '+1 FOC, Pierce Soak, -22% DEF, -18% ATK & 45% Drain (2t CD). +SURGE: +30% dmg, 18% Front Heal (feeds Bloodtide) & +20% Gauge.',
  },
  sig_crystal_loom: {
    id: 'sig_crystal_loom',
    ownerId: 'mira',
    name: 'Crystal Loom',
    element: 'earth',
    cost: 1,
    focusGain: 0,
    power: 0,
    shieldAllScale: 0.20,
    healAllScale: 0.10,
    buff: { stat: 'def', pct: 0.20, turns: 2 },
    cooldown: 2,
    targetType: 'ally_all',
    isSignature: true,
    surgeHint: '2+ allies already Shielded: detonates Shield-Bomb AoE & refunds +1 FOC (net 0F!)',
    desc: '1 FOC, Squad 20% Shield, 10% Heal & +20% DEF (2t CD). +SURGE if 2+ Shielded: Shield-Bomb AoE & +1 FOC refund!',
  },
  sig_vortex_guard: {
    id: 'sig_vortex_guard',
    ownerId: 'zephyra',
    name: 'Vortex Guard',
    element: 'wind',
    cost: 0,
    focusGain: 1,
    power: 0.96,
    pushback: 22,
    primeChance: 0.85,
    selfShieldScale: 0.16,
    tauntTurns: 2,
    cooldown: 2,
    targetType: 'enemy_row',
    isSignature: true,
    surgeHint: 'In Front Row: Exposes enemy Back Row for 2t (Melee can reach Back!)',
    desc: '+1 FOC, Row -22% Gauge, 16% Shield & 2t Taunt (2t CD). +SURGE in Front: Exposes enemy Back Row!',
  },

  // === 2 TACTICAL 3-FOC CATALYST / SABOTEUR SIGNATURES (Nyx & Pyra Reworks!) ===
  sig_pyroclasm_nova: {
    id: 'sig_pyroclasm_nova',
    ownerId: 'pyra',
    name: 'Pyroclasm Catalyst',
    element: 'fire',
    cost: 3,
    cooldown: 1,
    power: 1.28,
    ignoreDef: 0.25,
    primeChance: 1.0,
    detonateBurn: false,
    tickBurnImmediate: true,
    burnAllTurns: 3,
    targetType: 'enemy_all',
    isSignature: true,
    isUltimate: false,
    surgeHint: '2+ foes Burning or Primed: Double-Tick Burn, -18% foe ATK (2t) & +1 FOC refund',
    desc: '3 FOC Catalyst (1t CD): All-foe Scorch + 3t Burn & instant free Burn tick (keeps Burn!). +SURGE: Double-Tick, -18% ATK & +1 FOC!',
  },
  sig_event_horizon: {
    id: 'sig_event_horizon',
    ownerId: 'nyx',
    name: 'Eclipse Siphon',
    element: 'prism',
    cost: 3,
    cooldown: 2,
    power: 1.15,
    ignoreDef: 0.30,
    shatterShields: true,
    stealBuffs: true,
    preservePrimes: true,
    debuffAll: { stat: 'def', pct: 0.25, turns: 2 },
    buffAll: null,
    targetType: 'enemy_all',
    isSignature: true,
    isUltimate: false,
    isOvercapApex: false,
    surgeHint: 'Any foe Shielded, Buffed, or Primed: +1 FOC refund & 3t Eclipse Mark',
    desc: '3 FOC Sabotage (2t CD): Prism wave stealing Shields & Buffs, -25% DEF & Eclipse Mark without consuming Primes. +SURGE: +1 FOC!',
  },

  // === 6 FIVE-FOCUS SIGNATURE ULTIMATES (5 FOC — Including Reworked No-Shield Doran!) ===
  sig_worldbreaker_bastion: {
    id: 'sig_worldbreaker_bastion',
    ownerId: 'doran',
    name: 'Obsidian Cataclysm',
    element: 'earth',
    cost: 5,
    power: 1.00,
    defScale: 2.25,
    ignoreDef: 0.42,
    shieldToDmgPct: 0,
    shieldAllScale: 0,
    selfHealScale: 0.22,
    vengeanceDischarge: true,
    tauntTurns: 2,
    primeChance: 0.90,
    targetType: 'enemy_all',
    isSignature: true,
    isUltimate: true,
    isOvercapApex: false,
    surgeHint: 'No Shield on Doran OR Vengeance >= 15% Max HP: +30% dmg, -22% foe Gauge, +1 FOC & 22% Drain',
    desc: '5 FOC Ult: DEF-scaling Earth slam discharging stored Vengeance (zero Shield!), +35% DEF, 2t Taunt & 22% self-Heal. +SURGE: +30% dmg, -22% Gauge, +1 FOC & 22% Drain!',
  },
  sig_aegis_sunder: {
    id: 'sig_aegis_sunder',
    ownerId: 'tessa',
    name: 'Aegis Sunder',
    element: 'earth',
    cost: 5,
    power: 2.28,
    ignoreDef: 0.45,
    primeChance: 0.9,
    shieldToDmgPct: 0.84,
    debuffAll: { stat: 'def', pct: 0.20, turns: 2 },
    targetType: 'enemy_row',
    isSignature: true,
    isUltimate: true,
    surgeHint: 'Front ally Shielded: 68% DEF Ignore & +12% Squad Shield',
    desc: '5 FOC Ult: Row strike (-20% DEF) + 84% Squad Shields as Earth dmg (keeps Shields). +SURGE: 68% DEF ignore & 12% Shield.',
  },
  sig_ashen_guillotine: {
    id: 'sig_ashen_guillotine',
    ownerId: 'ashara',
    name: 'Ashen Guillotine',
    element: 'fire',
    cost: 5,
    power: 2.94,
    ignoreDef: 0.48,
    critBonus: 0.30,
    executeBonus: 0.55,
    primeChance: 0.85,
    targetType: 'enemy_single',
    isSignature: true,
    isUltimate: true,
    surgeHint: 'Target Staggered, <50% HP, Hunted <55% HP, or Boss <60% HP: +40% dmg & +2 FOC on kill',
    desc: '5 FOC Ult: Lethal execute (48% DEF ignore, +30% Crit, +55% <40% HP / <55% vs Boss/Hunted). +SURGE: +40% dmg & +2 FOC on kill.',
  },
  sig_absolute_zero: {
    id: 'sig_absolute_zero',
    ownerId: 'veyra',
    name: 'Absolute Zero',
    element: 'water',
    cost: 5,
    power: 1.92,
    ignoreDef: 0.35,
    pushback: 34,
    primeChance: 1.0,
    debuffAll: { stat: 'spd', pct: 0.25, turns: 2 },
    targetType: 'enemy_all',
    isSignature: true,
    isUltimate: true,
    surgeHint: 'Any foe Staggered: +45% Frost Shatter dmg & extends enemy debuffs +1t',
    desc: '5 FOC Ult: All-foe Soak (35% DEF ignore), -34% Gauge & -25% SPD. +SURGE vs Staggered: +45% dmg & +1t debuff extension.',
  },
  sig_tempest_barrage: {
    id: 'sig_tempest_barrage',
    ownerId: 'sora',
    name: 'Tempest Barrage',
    element: 'wind',
    cost: 5,
    power: 2.18,
    ignoreDef: 0.35,
    critBonus: 0.35,
    pushback: 22,
    advanceAll: 20,
    primeChance: 0.85,
    targetType: 'enemy_row',
    isSignature: true,
    isUltimate: true,
    surgeHint: 'Foe Debuffed or Primed: +28% Crit dmg & +10% self Gauge',
    desc: '5 FOC Ult: High-crit Row gale (35% DEF ignore, -22% foe / +20% Squad Gauge). +SURGE vs Debuffed/Primed: +28% Crit dmg.',
  },
  sig_zephyr_riposte_storm: {
    id: 'sig_zephyr_riposte_storm',
    ownerId: 'kestrel',
    name: 'Zephyr Riposte Storm',
    element: 'wind',
    cost: 5,
    power: 2.68,
    ignoreDef: 0.45,
    pushback: 30,
    selfShieldScale: 0.24,
    primeChance: 0.85,
    targetType: 'enemy_single',
    isSignature: true,
    isUltimate: true,
    surgeHint: 'Target Staggered OR attacked recently: +48% burst & +1 FOC refund',
    desc: '5 FOC Ult: Duelist flurry (45% DEF ignore, -30% Gauge, +24% Shield). +SURGE vs Staggered/Attacker: +48% burst & +1 FOC.',
  },

  // === 3 OVERCAP APEX ULTIMATES (6–7 FOC — True Unmistakable Apex Finishers!) ===
  sig_caldera_supernova: {
    id: 'sig_caldera_supernova',
    ownerId: 'ignis',
    name: 'Caldera Supernova',
    element: 'fire',
    cost: 6,
    power: 2.82,
    ignoreDef: 0.45,
    primeChance: 1.0,
    consumeAllBurns: true,
    detonateBurn: false,
    burnAllTurns: 0,
    debuffAll: { stat: 'def', pct: 0.22, turns: 2 },
    targetType: 'enemy_all',
    isSignature: true,
    isUltimate: true,
    isOvercapApex: true,
    surgeHint: '6+ FOC & 2+ Burns/Primes on board: +32% dmg, +35% Rx & +2 FOC refund',
    desc: '6 FOC APEX: Slow meteor consuming ALL Burns & Primes on the board for colossal burst (-22% DEF). +SURGE: +32% dmg & +2 FOC!',
  },
  sig_abyssal_cataclysm: {
    id: 'sig_abyssal_cataclysm',
    ownerId: 'corvus',
    name: 'Abyssal Cataclysm',
    element: 'water',
    cost: 6,
    power: 2.70,
    ignoreDef: 0.42,
    primeChance: 1.0,
    reapplySoakAll: true,
    debuffAll: { stat: 'atk', pct: 0.20, turns: 2 },
    targetType: 'enemy_all',
    isSignature: true,
    isUltimate: true,
    isOvercapApex: true,
    surgeHint: '2+ foes Primed: +35% Reaction dmg, +1 FOC refund & re-Soaks all foes',
    desc: '6 FOC APEX: All-foe deluge (42% DEF ignore, -20% foe ATK, 12% Squad Heal) & re-Soaks all. +SURGE: +35% Rx & +1 FOC!',
  },
  sig_prismatic_singularity: {
    id: 'sig_prismatic_singularity',
    ownerId: 'vex',
    name: 'Prismatic Singularity',
    element: 'prism',
    cost: 7,
    power: 2.68,
    ignoreDef: 0.38,
    refundFocusOnCast: 1,
    targetType: 'enemy_all',
    isSignature: true,
    isUltimate: true,
    isOvercapApex: true,
    surgeHint: 'Cast at 7–8 FOC: +28% dmg & +35% self Gauge',
    desc: '7 FOC APEX: Sole Prism AoE beam (38% DEF ignore, +1 FOC refund). +SURGE at 7–8 FOC: +28% dmg & +35% self Gauge!',
  },
};

export const ALL_SKILLS = {
  ...SKILLS,
  ...BESPOKE_BASICS,
  ...HYBRID_SKILLS,
};

/** Maps each hero id -> { basicSkillId, sigSkillId, replaces, discipline, tag, aura } */
export const HERO_HYBRID_META = {
  lyra:    { basicSkillId: 'basic_aether_chime',    sigSkillId: 'sig_harmonic_reservoir', replaces: 'aether_lance',    discipline: 'conduit',     tag: 'Conduit · +2 Max FOC',    aura: 'Raises Max Focus 5→7; Aether Chime accelerates highest-ATK ally (+12% Gauge).' },
  zeph:    { basicSkillId: 'basic_slipstream_dart', sigSkillId: 'sig_gale_conduit',       replaces: 'zephyr_veil',     discipline: 'conduit',     tag: 'Conduit · Mirage +1F',    aura: 'Raises Max Focus +1; +10% (+2%/T) Squad Evade & ANY ally dodge grants Gauge, +1 FOC & Gale counter.' },
  nori:    { basicSkillId: 'basic_spring_droplet',  sigSkillId: 'sig_wellspring_tide',    replaces: 'soothing_rain',   discipline: 'guardian',    tag: 'Guardian · Overheal +1F', aura: 'Pure HP-mending Cap-Breaker (+1F); Overheals grant Tide Surge (+10% Gauge & +15% ATK, zero Shields).' },
  bram:    { basicSkillId: 'basic_aegis_bash',      sigSkillId: 'sig_fortress_oath',      replaces: 'quake_slam',      discipline: 'guardian',    tag: 'Guardian · Aegis Wall',   aura: 'Front: shares 25% Shield to Back on basics/oaths & intercepts 30% of single-target Back hits (1×/t).' },
  doran:   { basicSkillId: 'basic_obsidian_maul',   sigSkillId: 'sig_worldbreaker_bastion', replaces: 'quake_slam',    discipline: 'guardian',    tag: 'Guardian · Vengeance',    aura: 'No-Shield Juggernaut: 1.5× unshielded Obsidian Thorns + DEF reflect, banks Vengeance Pool & self-heals on raw hits.' },
  cinder:  { basicSkillId: 'basic_hearth_cleave',   sigSkillId: 'sig_crucible_vow',       replaces: 'searing_brand',   discipline: 'guardian',    tag: 'Guardian · Fire Link',    aura: 'Front: builds & links Hearthblood ATK stacks with Front partner & grants Back +15% Fire dmg.' },
  kael:    { basicSkillId: 'basic_undertow_thrust', sigSkillId: 'sig_undertow_spear',     replaces: 'riptide_pull',    discipline: 'catalyst',    tag: 'Catalyst · Bloodtide',    aura: 'Front: missing HP ramps ATK; Overheals charge Bloodtide (+35% Water burst & -18% dmg taken); Soak hits heal Front.' },
  mira:    { basicSkillId: 'basic_crystal_shard',   sigSkillId: 'sig_crystal_loom',       replaces: 'quake_slam',      discipline: 'guardian',    tag: 'Guardian · Shield-Bomb',  aura: 'Crystal Shard & Loom refresh ally Shields into free Earth AoE Shield-Bombs (Surged Loom costs net 0 FOC).' },
  zephyra: { basicSkillId: 'basic_mirage_sweep',    sigSkillId: 'sig_vortex_guard',       replaces: 'gale_counter',    discipline: 'conduit',     tag: 'Conduit · Mirage Expose', aura: 'Front: Back +10% SPD/Crit; Mirage Sweep & dodges knock foes back and Expose enemy Back Row.' },
  tessa:   { basicSkillId: 'basic_faultline_cleave', sigSkillId: 'sig_aegis_sunder',      replaces: 'quake_slam',      discipline: 'executioner', tag: 'Executioner · 5F Sunder', aura: 'Sole Shield-to-DMG Boss Breaker: converts intact Squad Shields into armor-piercing Earth devastation.' },
  pyra:    { basicSkillId: 'basic_wildfire_spark',  sigSkillId: 'sig_pyroclasm_nova',     replaces: 'cinder_pierce',   discipline: 'catalyst',    tag: 'Catalyst · 3F Wildfire',  aura: 'Fast DoT catalyst: +35% Burn tick aura; Wildfire Spark spreads Burn & 3F Catalyst double-ticks without removing.' },
  ashara:  { basicSkillId: 'basic_crimson_mark',    sigSkillId: 'sig_ashen_guillotine',   replaces: 'cinder_pierce',   discipline: 'executioner', tag: 'Executioner · 5F Boss',   aura: 'Crimson Mark tags Hunted (<55% HP) & expanded Boss execute thresholds; leaps on wounded foes (+1/+2 FOC on kill).' },
  veyra:   { basicSkillId: 'basic_rime_needle',     sigSkillId: 'sig_absolute_zero',      replaces: 'glacier_wall',    discipline: 'conduit',     tag: 'Conduit · 5F Stagger',    aura: 'Rime Needle (-14% pushback) & Permafrost push foes below 0% Gauge into Stagger (+28% dmg taken) & extend debuffs.' },
  sora:    { basicSkillId: 'basic_tailwind_cut',    sigSkillId: 'sig_tempest_barrage',    replaces: 'cyclone_rend',    discipline: 'executioner', tag: 'Executioner · 5F Tempo',  aura: 'Back-row Crit skirmisher: fires Gale-priming Assists (1×/t) on ally Crits or Reactions & speeds up the squad.' },
  kestrel: { basicSkillId: 'basic_duelist_feint',   sigSkillId: 'sig_zephyr_riposte_storm', replaces: 'razor_feint',   discipline: 'executioner', tag: 'Executioner · 5F Counter', aura: 'Frontline Counter-Duelist: personal Riposte + Riposte Assist (-16% Gauge) whenever ANY Front/Taunting/Shielded ally is hit.' },
  ignis:   { basicSkillId: 'basic_magma_bolt',      sigSkillId: 'sig_caldera_supernova',  replaces: 'inferno_nova',    discipline: 'executioner', tag: 'Executioner · 6F Meteor', aura: 'Slow titanic-ATK finisher (+8% ATK/Burning or Primed foe); Magma Bolt generates +2 FOC into Consume-All 6F Meteor.' },
  corvus:  { basicSkillId: 'basic_maelstrom_bolt',  sigSkillId: 'sig_abyssal_cataclysm',  replaces: 'tidal_detonate',  discipline: 'catalyst',    tag: 'Catalyst · 6F Re-Soak',   aura: 'Maelstrom Bolt splashes Soak; Reactions have 60% (100% on 6F Cataclysm) chance to re-Soak targets for infinite loops.' },
  nyx:     { basicSkillId: 'basic_eclipse_siphon',  sigSkillId: 'sig_event_horizon',      replaces: 'shatter_nova',    discipline: 'catalyst',    tag: 'Catalyst · 3F Eclipse',   aura: 'Dark-Prism Saboteur: steals enemy Shields & Buffs, NEVER consumes Primes, & stamps Eclipse Mark (+30% ally dmg / +25% Rx).' },
  vex:     { basicSkillId: 'basic_prism_lance',     sigSkillId: 'sig_prismatic_singularity', replaces: 'prismatic_nova', discipline: 'executioner', tag: 'Executioner · 7F Apex', aura: 'Sole 7F Prism AoE hyper-carry: consumes Primes for amplified Prism Shatter & loops turns via Refraction.' },
};

/**
 * Resolves a hero's exact 3 battle skills: [Bespoke Basic, Exclusive Signature, 1 Legal Curated Flex].
 * Cleanly migrates any legacy 4-skill or non-Discipline saved flex slot to a legal Discipline/Aspect skill.
 */
export function resolveHybridEquippedSkills(charId, rawEquipped, startingSkills = []) {
  const meta = HERO_HYBRID_META[charId];
  const baseList = Array.isArray(rawEquipped) && rawEquipped.length ? [...rawEquipped] : [...startingSkills];
  if (!meta) return baseList.slice(0, HYBRID_SKILL_SLOTS);

  const basicId = meta.basicSkillId || startingSkills[0] || baseList[0];
  const sigId = meta.sigSkillId;
  const allowedPool = getAllowedFlexPool(charId);
  const allowedSet = new Set(allowedPool);

  // Pick the first explicitly chosen legal Curated Flex skill from Slot 2 (or fallback indices)
  let chosenFlex = null;
  for (const sid of baseList.slice(2)) {
    if (sid && sid !== basicId && sid !== sigId && allowedSet.has(sid) && ALL_SKILLS[sid]) {
      chosenFlex = sid;
      break;
    }
  }
  if (!chosenFlex) {
    for (const sid of baseList) {
      if (sid && sid !== basicId && sid !== sigId && allowedSet.has(sid) && ALL_SKILLS[sid]) {
        chosenFlex = sid;
        break;
      }
    }
  }
  if (!chosenFlex) {
    const defFlex = HERO_CURATED_CONFIG[charId]?.defaultFlex;
    if (defFlex && ALL_SKILLS[defFlex]) chosenFlex = defFlex;
    else chosenFlex = allowedPool.find(sid => ALL_SKILLS[sid]) || null;
  }

  return [basicId, sigId, chosenFlex].filter(Boolean).slice(0, HYBRID_SKILL_SLOTS);
}

/**
 * Computes live Max Focus for a team (Base 5 + living Cap-Breakers, hard cap 8).
 */
export function computeTeamMaxFocus(allies) {
  let bonus = 0;
  for (const u of allies || []) {
    if (!u || u.hp <= 0) continue;
    bonus += FOCUS_CAP_BONUS[u.charId] || 0;
  }
  return Math.min(MAX_OVERCAP_FOCUS, BASE_MAX_FOCUS + bonus);
}

/**
 * Evaluates whether a Signature Skill's `+SURGE!` glow condition is currently active.
 */
export function isSignatureSurgeActive(engine, actor, skillId, target = null) {
  if (!engine || !actor || !HYBRID_SKILLS[skillId]) return false;
  const allies = engine.living('ally');
  const enemies = engine.living('enemy');
  const focus = engine.focus || 0;

  switch (skillId) {
    case 'sig_harmonic_reservoir':
      return focus >= 5;
    case 'sig_gale_conduit':
      return focus >= 4 || !!engine._allyDodgedRecently || allies.some(a => (a.buffs?.spdT || 0) > 0);
    case 'sig_wellspring_tide':
      return allies.some(a => a.hp / Math.max(1, a.maxHp) < 0.75)
        || allies.filter(a => a.hp >= a.maxHp * 0.99).length >= 3;
    case 'sig_fortress_oath':
      return actor.row === 'front' && allies.some(a => a.row === 'back');
    case 'sig_crucible_vow':
      return (actor.hearthStacks || 0) >= 2;
    case 'sig_undertow_spear':
      return (target ? target.prime === 'soaked' : enemies.some(e => e.prime === 'soaked'))
        || actor.hp < actor.maxHp * 0.75
        || (actor.bloodtide || 0) > 0;
    case 'sig_crystal_loom':
      return allies.filter(a => (a.shield || 0) > 0).length >= 2;
    case 'sig_vortex_guard':
      return actor.row === 'front';
    case 'sig_aegis_sunder':
      return allies.some(a => a.row === 'front' && (a.shield || 0) > 0);
    case 'sig_pyroclasm_nova':
      return enemies.filter(e => !!e.prime || (e.debuffs?.burnT || 0) > 0).length >= 2;
    case 'sig_ashen_guillotine': {
      const checkT = (t) => !!t.staggered
        || t.hp / Math.max(1, t.maxHp) < ((t.isBoss || t.isGuardian) ? 0.60 : ((t.huntedT || 0) > 0 ? 0.55 : 0.50));
      return target ? checkT(target) : enemies.some(checkT);
    }
    case 'sig_absolute_zero':
      return enemies.some(e => !!e.staggered);
    case 'sig_tempest_barrage':
      return enemies.some(e => !!e.prime || (e.debuffs?.atkT || 0) > 0 || (e.debuffs?.defT || 0) > 0 || (e.debuffs?.spdT || 0) > 0 || (e.debuffs?.burnT || 0) > 0 || !!e.staggered);
    case 'sig_zephyr_riposte_storm': {
      const checkK = (t) => !!t.staggered || (t.lastAttackedTurn != null && (engine.turnCount - t.lastAttackedTurn) <= 3);
      return target ? checkK(target) : enemies.some(checkK);
    }
    case 'sig_caldera_supernova':
      return focus >= 6 && enemies.filter(e => !!e.prime || (e.debuffs?.burnT || 0) > 0).length >= 2;
    case 'sig_abyssal_cataclysm':
      return enemies.filter(e => !!e.prime).length >= 2;
    case 'sig_worldbreaker_bastion':
      return (actor.shield || 0) <= 0 || (actor.vengeancePool || 0) >= actor.maxHp * 0.15;
    case 'sig_event_horizon':
      return enemies.some(e =>
        (e.shield || 0) > 0
        || !!e.prime
        || (e.buffs?.atkT || 0) > 0
        || (e.buffs?.defT || 0) > 0
        || (e.buffs?.spdT || 0) > 0
      );
    case 'sig_prismatic_singularity':
      return focus >= 7;
    default:
      return false;
  }
}

/**
 * Returns active Front-row & Squad Aura summary badges for the current living squad.
 */
export function getActiveRowAuras(allies) {
  const auras = [];
  const living = (allies || []).filter(u => u && u.hp > 0);
  const frontIds = new Set(living.filter(u => u.row === 'front').map(u => u.charId));
  const allIds = new Set(living.map(u => u.charId));
  if (frontIds.has('bram')) auras.push({ charId: 'bram', name: 'Bram Wall', desc: 'Shares 25% Shield + intercepts Back hits', color: '#f59e0b' });
  if (frontIds.has('doran')) auras.push({ charId: 'doran', name: 'Doran Vengeance', desc: '1.5× unshielded Obsidian Thorns + Vengeance Pool', color: '#ca8a04' });
  if (frontIds.has('cinder')) auras.push({ charId: 'cinder', name: 'Cinder Link', desc: 'Front Hearth link + Back +15% Fire dmg', color: '#ef4444' });
  if (frontIds.has('kael')) auras.push({ charId: 'kael', name: 'Kael Bloodtide', desc: 'Drain berserker + Back Soak heals Front 6%', color: '#38bdf8' });
  if (frontIds.has('zephyra')) auras.push({ charId: 'zephyra', name: 'Zephyra Gale', desc: 'Back +10% SPD/Crit + Back-Row Expose', color: '#34d399' });
  if (allIds.has('zeph')) auras.push({ charId: 'zeph', name: 'Zeph Mirage', desc: 'Squad Evasion + dodge grants Gauge/+1 FOC/Gale', color: '#2dd4bf' });
  if (allIds.has('pyra')) auras.push({ charId: 'pyra', name: 'Pyra Wildfire', desc: '+35% Burn tick dmg across all foes', color: '#fb923c' });
  return auras;
}
