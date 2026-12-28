/**
 * Zero-Clutter Hybrid Synergy System (_test sandbox)
 *
 * Combines four lightweight, zero-bloat pillars onto Aetherbound's existing combat chassis:
 *  1. 1 Exclusive Signature Skill / High-Focus Ultimate per hero (slot 1, with live `+SURGE!` glow)
 *  2. Golden Overcap Focus (5 -> 6..8 FOC via 3 distinct Cap-Breakers: Lyra +2, Zeph +1, Nori +1)
 *  3. 2-Front / 3-Back Row Auras & System Cross-Links (Shield->DMG, Sub-0% Stagger, Burn Detonate, Back-Row Expose)
 *  4. 4 Iconic 1x/Turn Signature Assists (Sora, Kestrel, Ashara, Bram)
 *
 * Strictly zero new currencies or status icons. Production src/ remains untouched.
 */
import { SKILLS } from '../../../src/data/skills.js';

export const MAX_OVERCAP_FOCUS = 8;
export const BASE_MAX_FOCUS = 5;
export const STAGGER_DMG_MULT = 1.28;

/**
 * Cap-Breaker passives: each living hero adds to team maxFocus (base 5, hard cap 8).
 * Spread across 3 distinct playstyles so no single hero is a mandatory "Rowan tax".
 */
export const FOCUS_CAP_BONUS = {
  lyra: 2, // Aether Battery: 5 -> 7 (8 with Zeph or Nori)
  zeph: 1, // Wind Tempo: 5 -> 6
  nori: 1, // Water Sustain: 5 -> 6
};

/**
 * 19 Exclusive Signature Skills (replaces each hero's generic duplicate slot 1).
 * 11 Carries/Payoffs carry 5–7 FOC Ultimates; 8 Engines/Tanks/Supports carry 0–1 FOC Signatures.
 */
export const HYBRID_SKILLS = {
  // === 3 CAP-BREAKERS / FOCUS ENGINES (0 FOC) ===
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
    surgeHint: 'At 5+ FOC: +15% Squad ATK (2t)',
    desc: '+2 FOC, 16% Ward & +22% Gauge to an ally (2t CD). +SURGE at 5+ FOC: Squad +15% ATK.',
  },
  sig_gale_conduit: {
    id: 'sig_gale_conduit',
    ownerId: 'zeph',
    name: 'Gale Conduit',
    element: 'wind',
    cost: 0,
    focusGain: 1,
    power: 0,
    gaugeAllBoost: 14,
    buff: { stat: 'spd', pct: 0.16, turns: 2 },
    cooldown: 2,
    targetType: 'ally_all',
    isSignature: true,
    surgeHint: 'Focus >= 4 or ally SPD-buffed: +1 extra FOC',
    desc: '+1 FOC, Squad +14% Gauge & +16% SPD (2t CD). +SURGE at 4+ FOC: +1 extra FOC.',
  },
  sig_wellspring_tide: {
    id: 'sig_wellspring_tide',
    ownerId: 'nori',
    name: 'Wellspring Tide',
    element: 'water',
    cost: 0,
    focusGain: 1,
    power: 0,
    healAllScale: 0.14,
    cleanse: true,
    cooldown: 2,
    targetType: 'ally_all',
    isSignature: true,
    surgeHint: 'Any ally <75% HP: +1 extra FOC & +22% Gauge to slowest ally',
    desc: '+1 FOC, Squad 14% Heal & Cleanse (2t CD). +SURGE if ally <75% HP: +1 FOC & +22% pull.',
  },

  // === 5 FRONTLINERS & UTILITY SIGNATURES (0–1 FOC) ===
  sig_fortress_oath: {
    id: 'sig_fortress_oath',
    ownerId: 'bram',
    name: 'Fortress Oath',
    element: 'earth',
    cost: 0,
    focusGain: 1,
    power: 0,
    shieldScale: 0.30,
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
    surgeHint: '2+ Hearthblood stacks: heals 18% HP & shares Hearthblood to Front partner',
    desc: '+1 FOC, Melee Scorch, 18% Shield & 2t Taunt (2t CD). +SURGE at 2+ Hearth: 18% heal & Front link.',
  },
  sig_undertow_spear: {
    id: 'sig_undertow_spear',
    ownerId: 'kael',
    name: 'Undertow Spear',
    element: 'water',
    cost: 0,
    focusGain: 1,
    power: 1.38,
    lifesteal: 0.30,
    primeChance: 0.95,
    debuffAll: { stat: 'def', pct: 0.20, turns: 2 },
    cooldown: 2,
    targetType: 'enemy_pierce',
    isSignature: true,
    surgeHint: 'Target Soaked: heals Front Row 14% HP & +20% dmg',
    desc: '+1 FOC, Pierce Soak, -20% DEF & 30% Lifesteal (2t CD). +SURGE vs Soaked: +20% dmg & heals Front 14%.',
  },
  sig_crystal_loom: {
    id: 'sig_crystal_loom',
    ownerId: 'mira',
    name: 'Crystal Loom',
    element: 'earth',
    cost: 1,
    focusGain: 0,
    power: 0,
    shieldAllScale: 0.19,
    healAllScale: 0.09,
    buff: { stat: 'def', pct: 0.18, turns: 2 },
    cooldown: 2,
    targetType: 'ally_all',
    isSignature: true,
    surgeHint: '2+ allies already Shielded: detonates Shield-Bomb AoE',
    desc: '1 FOC, Squad 19% Shield, 9% Heal & +18% DEF (2t CD). +SURGE if 2+ Shielded: Shield-Bomb AoE!',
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

  // === 6 FIVE-FOCUS SIGNATURE ULTIMATES (5 FOC — Accessible at base cap, amplified by Overcap) ===
  sig_aegis_sunder: {
    id: 'sig_aegis_sunder',
    ownerId: 'tessa',
    name: 'Aegis Sunder',
    element: 'earth',
    cost: 5,
    power: 2.18,
    ignoreDef: 0.45,
    primeChance: 0.9,
    shieldToDmgPct: 0.78,
    debuffAll: { stat: 'def', pct: 0.18, turns: 2 },
    targetType: 'enemy_row',
    isSignature: true,
    isUltimate: true,
    surgeHint: 'Front ally Shielded: 65% DEF Ignore & +12% Squad Shield',
    desc: '5 FOC Ult: Row strike (-18% DEF) + 78% Squad Shields as Earth dmg (keeps Shields). +SURGE: 65% DEF ignore & 12% Shield.',
  },
  sig_pyroclasm_nova: {
    id: 'sig_pyroclasm_nova',
    ownerId: 'pyra',
    name: 'Pyroclasm Nova',
    element: 'fire',
    cost: 5,
    power: 2.18,
    ignoreDef: 0.32,
    primeChance: 0.95,
    detonateBurn: true,
    targetType: 'enemy_row',
    isSignature: true,
    isUltimate: true,
    surgeHint: 'Any foe Primed/Burning: +30% Reaction dmg & spreads Wildfire to ALL foes',
    desc: '5 FOC Ult: Row blaze (32% DEF ignore) detonating active Burn. +SURGE vs Primed/Burn: +30% Rx & full-board Wildfire.',
  },
  sig_ashen_guillotine: {
    id: 'sig_ashen_guillotine',
    ownerId: 'ashara',
    name: 'Ashen Guillotine',
    element: 'fire',
    cost: 5,
    power: 2.88,
    ignoreDef: 0.45,
    critBonus: 0.30,
    executeBonus: 0.55,
    primeChance: 0.85,
    targetType: 'enemy_single',
    isSignature: true,
    isUltimate: true,
    surgeHint: 'Target Staggered or <50% HP: +40% dmg & +2 FOC refund on kill',
    desc: '5 FOC Ult: Lethal execute (45% DEF ignore, +30% Crit, +55% <40% HP). +SURGE vs Staggered/<50%: +40% dmg & +2 FOC on kill.',
  },
  sig_absolute_zero: {
    id: 'sig_absolute_zero',
    ownerId: 'veyra',
    name: 'Absolute Zero',
    element: 'water',
    cost: 5,
    power: 1.85,
    ignoreDef: 0.32,
    pushback: 32,
    primeChance: 1.0,
    debuffAll: { stat: 'spd', pct: 0.25, turns: 2 },
    targetType: 'enemy_all',
    isSignature: true,
    isUltimate: true,
    surgeHint: 'Any foe Staggered: +45% Frost Shatter dmg & extends enemy debuffs +1t',
    desc: '5 FOC Ult: All-foe Soak (32% DEF ignore), -32% Gauge & -25% SPD. +SURGE vs Staggered: +45% dmg & +1t debuff extension.',
  },
  sig_tempest_barrage: {
    id: 'sig_tempest_barrage',
    ownerId: 'sora',
    name: 'Tempest Barrage',
    element: 'wind',
    cost: 5,
    power: 2.10,
    ignoreDef: 0.32,
    critBonus: 0.35,
    pushback: 22,
    advanceAll: 18,
    primeChance: 0.85,
    targetType: 'enemy_row',
    isSignature: true,
    isUltimate: true,
    surgeHint: 'Foe Debuffed or Primed: +28% Crit dmg & +10% self Gauge',
    desc: '5 FOC Ult: High-crit Row gale (32% DEF ignore, -22% foe / +18% Squad Gauge). +SURGE vs Debuffed/Primed: +28% Crit dmg.',
  },
  sig_zephyr_riposte_storm: {
    id: 'sig_zephyr_riposte_storm',
    ownerId: 'kestrel',
    name: 'Zephyr Riposte Storm',
    element: 'wind',
    cost: 5,
    power: 2.52,
    ignoreDef: 0.42,
    pushback: 28,
    selfShieldScale: 0.24,
    primeChance: 0.85,
    targetType: 'enemy_single',
    isSignature: true,
    isUltimate: true,
    surgeHint: 'Target Staggered: +48% burst & +1 FOC refund',
    desc: '5 FOC Ult: Duelist flurry (42% DEF ignore, -28% Gauge, +24% Shield). +SURGE vs Staggered: +48% burst & +1 FOC.',
  },

  // === 5 OVERCAP APEX ULTIMATES (6–7 FOC — Require Cap-Breaker to unlock Golden Pips!) ===
  sig_caldera_supernova: {
    id: 'sig_caldera_supernova',
    ownerId: 'ignis',
    name: 'Caldera Supernova',
    element: 'fire',
    cost: 6,
    power: 2.68,
    ignoreDef: 0.42,
    primeChance: 1.0,
    detonateBurn: true,
    burnAllTurns: 2,
    debuffAll: { stat: 'def', pct: 0.20, turns: 2 },
    targetType: 'enemy_all',
    isSignature: true,
    isUltimate: true,
    isOvercapApex: true,
    surgeHint: 'Overcap 6+ FOC & Primed/Burning foe: +30% Rx, Burn Detonation & +1 FOC refund',
    desc: '6 FOC APEX: All-foe inferno (42% DEF ignore, -20% DEF, 2t Burn). +SURGE: detonates Burn, +30% Rx & +1 FOC!',
  },
  sig_abyssal_cataclysm: {
    id: 'sig_abyssal_cataclysm',
    ownerId: 'corvus',
    name: 'Abyssal Cataclysm',
    element: 'water',
    cost: 6,
    power: 2.65,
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
  sig_worldbreaker_bastion: {
    id: 'sig_worldbreaker_bastion',
    ownerId: 'doran',
    name: 'Worldbreaker Bastion',
    element: 'earth',
    cost: 6,
    power: 2.12,
    ignoreDef: 0.42,
    shieldToDmgPct: 0.72,
    shieldAllScale: 0.25,
    tauntTurns: 2,
    primeChance: 0.9,
    targetType: 'enemy_all',
    isSignature: true,
    isUltimate: true,
    isOvercapApex: true,
    surgeHint: '3+ allies Shielded: -24% all-foe Gauge, +25% Shield-to-DMG & +1 FOC refund',
    desc: '6 FOC APEX: All-foe quake (42% DEF ignore, +72% Squad Shields as dmg) & 25% Squad Shield. +SURGE: -24% Gauge & +1 FOC!',
  },
  sig_event_horizon: {
    id: 'sig_event_horizon',
    ownerId: 'nyx',
    name: 'Event Horizon',
    element: 'prism',
    cost: 6,
    power: 1.92,
    ignoreDef: 0.36,
    shatterShields: true,
    debuffAll: { stat: 'def', pct: 0.25, turns: 2 },
    buffAll: { stat: 'atk', pct: 0.20, turns: 2 },
    targetType: 'enemy_all',
    isSignature: true,
    isUltimate: true,
    isOvercapApex: true,
    surgeHint: 'Any foe Shielded or Primed: +1 FOC refund & +18% dmg',
    desc: '6 FOC APEX: All-foe Prism burst (36% DEF ignore, shatters Shields, -25% foe DEF, +20% squad ATK). +SURGE: +1 FOC!',
  },
  sig_prismatic_singularity: {
    id: 'sig_prismatic_singularity',
    ownerId: 'vex',
    name: 'Prismatic Singularity',
    element: 'prism',
    cost: 7,
    power: 2.48,
    ignoreDef: 0.32,
    refundFocusOnCast: 1,
    targetType: 'enemy_all',
    isSignature: true,
    isUltimate: true,
    isOvercapApex: true,
    surgeHint: 'Cast at 7–8 FOC: +28% dmg & +30% self Gauge',
    desc: '7 FOC APEX: Cataclysmic Prism beam (32% DEF ignore, refunds +1 FOC). +SURGE at 7–8 FOC: +28% dmg & +30% Gauge!',
  },
};

export const ALL_SKILLS = {
  ...SKILLS,
  ...HYBRID_SKILLS,
};

/** Maps each hero id -> { sigSkillId, replacesSkillId, roleTag, synergySummary } */
export const HERO_HYBRID_META = {
  lyra:    { sigSkillId: 'sig_harmonic_reservoir', replaces: 'aether_lance',    tag: 'Cap-Breaker (+2 FOC)',   aura: 'Raises Max Focus 5→7 (+1 FOC every 2nd turn).' },
  zeph:    { sigSkillId: 'sig_gale_conduit',       replaces: 'zephyr_veil',     tag: 'Cap-Breaker (+1 FOC)',   aura: 'Raises Max Focus +1 (up to 8); evades grant +12% Gauge.' },
  nori:    { sigSkillId: 'sig_wellspring_tide',    replaces: 'soothing_rain',   tag: 'Cap-Breaker (+1 FOC)',   aura: 'Raises Max Focus +1; heals/shields boost ally Gauge +10%.' },
  bram:    { sigSkillId: 'sig_fortress_oath',      replaces: 'quake_slam',      tag: 'Front Aura + Intercept', aura: 'Front: shares 25% Shield to Back & intercepts 30% Back-row hits (1×/t).' },
  cinder:  { sigSkillId: 'sig_crucible_vow',       replaces: 'searing_brand',   tag: 'Front Fire Link',        aura: 'Front: links Hearthblood with Front partner & grants Back +15% Fire dmg.' },
  kael:    { sigSkillId: 'sig_undertow_spear',     replaces: 'riptide_pull',    tag: 'Front Soak Sustain',     aura: 'Front: Back-row hits vs Soaked heal Front Row 6% HP (1×/t).' },
  mira:    { sigSkillId: 'sig_crystal_loom',       replaces: 'quake_slam',      tag: 'Shield-Bomb Enabler',    aura: 'Ally Shields explode as Earth AoE on break or refresh (1×/t per ally).' },
  zephyra: { sigSkillId: 'sig_vortex_guard',       replaces: 'gale_counter',    tag: 'Front Expose Aura',      aura: 'Front: Back gains +10% SPD/Crit; dodges & Vortex Guard Expose enemy Back Row.' },
  tessa:   { sigSkillId: 'sig_aegis_sunder',       replaces: 'quake_slam',      tag: '5F Shield Breaker',      aura: 'Converts Squad Shields into DEF-ignoring Earth damage without stripping them.' },
  pyra:    { sigSkillId: 'sig_pyroclasm_nova',     replaces: 'cinder_pierce',   tag: '5F Burn Detonator',      aura: 'Detonates active Burn instantly without removing it; spreads full Wildfire.' },
  ashara:  { sigSkillId: 'sig_ashen_guillotine',   replaces: 'cinder_pierce',   tag: '5F Execute Assist',      aura: 'Assist (1×/t): leaps to execute when an ally drops a foe <40% HP (+1 FOC on kill).' },
  veyra:   { sigSkillId: 'sig_absolute_zero',      replaces: 'glacier_wall',    tag: '5F Stagger Warden',      aura: 'Pushing foes below 0% Gauge inflicts Stagger (+28% dmg taken); extends debuffs.' },
  sora:    { sigSkillId: 'sig_tempest_barrage',    replaces: 'cyclone_rend',    tag: '5F Tempo Assist',        aura: 'Assist (1×/t): fires a free Gale strike when an ally lands a Crit or Reaction.' },
  kestrel: { sigSkillId: 'sig_zephyr_riposte_storm', replaces: 'razor_feint',   tag: '5F Counter Assist',      aura: 'Assist (1×/t): counter-slashes (-12% Gauge) whenever a Taunting/Shielded ally is hit.' },
  ignis:   { sigSkillId: 'sig_caldera_supernova',  replaces: 'inferno_nova',    tag: '6F Apex Inferno',        aura: 'Overcap 6F Apex: all-foe Scorch + Burn detonation.' },
  corvus:  { sigSkillId: 'sig_abyssal_cataclysm',  replaces: 'tidal_detonate',  tag: '6F Apex Re-Soak',        aura: 'Overcap 6F Apex: Reactions have 60% chance (100% on Ult) to re-Soak targets.' },
  doran:   { sigSkillId: 'sig_worldbreaker_bastion', replaces: 'quake_slam',    tag: '6F Apex Fortress',       aura: 'Front: reflects 20% of Back-row AoEs; reflecting grants +1 FOC (1×/t).' },
  nyx:     { sigSkillId: 'sig_event_horizon',      replaces: 'shatter_nova',    tag: '6F Apex Amp',            aura: 'Ally 2+ FOC casts grant Squad +10% ATK (max 3×); Shielded allies +15% Crit/Weak.' },
  vex:     { sigSkillId: 'sig_prismatic_singularity', replaces: 'prismatic_nova', tag: '7F Apex Singularity',  aura: 'Overcap 7F Apex: massive Prism AoE + instant +1 FOC Refraction refund.' },
};

/**
 * Returns the hero's 4 battle skills with Slot 1 upgraded to their Exclusive Hybrid Signature Skill.
 * Preserves BOTH player-chosen Flex skills in Slots 2–3 for all 19 heroes!
 */
export function resolveHybridEquippedSkills(charId, rawEquipped, startingSkills = []) {
  const meta = HERO_HYBRID_META[charId];
  const baseList = Array.isArray(rawEquipped) && rawEquipped.length ? [...rawEquipped] : [...startingSkills];
  if (!meta) return baseList.slice(0, 4);

  const sigId = meta.sigSkillId;
  const starter0 = startingSkills[0] || baseList[0];
  const flex = [];

  // Preserve explicit user Flex slots (indices 2..3 in normalizeEquippedSkills) for all 19 heroes
  const rawFlex = baseList.slice(2);
  const isUntouchedStarterKit = baseList.length === startingSkills.length
    && baseList.every((sid, i) => sid === startingSkills[i]);

  for (const sid of rawFlex) {
    if (!sid || sid === starter0 || sid === sigId) continue;
    // On an untouched 3-skill default starter kit, avoid duplicating the replaced old Ult in slot 2
    if (isUntouchedStarterKit && sid === meta.replaces) continue;
    if (!ALL_SKILLS[sid]) continue;
    if (!flex.includes(sid)) flex.push(sid);
    if (flex.length >= 2) break;
  }

  // If the hero is on an untouched starter kit with a skipped duplicate, backfill from startingSkills[1..]
  if (isUntouchedStarterKit && flex.length === 0) {
    for (const sid of startingSkills.slice(1)) {
      if (flex.length >= 1) break;
      if (!sid || sid === starter0 || sid === sigId || sid === meta.replaces || flex.includes(sid)) continue;
      if (ALL_SKILLS[sid]) flex.push(sid);
    }
  }

  return [starter0, sigId, ...flex].filter(Boolean).slice(0, 4);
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
 * Used both in combat resolution AND to light up skill cards in the Battle HUD!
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
      return focus >= 4 || allies.some(a => (a.buffs?.spdT || 0) > 0);
    case 'sig_wellspring_tide':
      return allies.some(a => a.hp / Math.max(1, a.maxHp) < 0.75);
    case 'sig_fortress_oath':
      return actor.row === 'front' && allies.some(a => a.row === 'back');
    case 'sig_crucible_vow':
      return (actor.hearthStacks || 0) >= 2;
    case 'sig_undertow_spear':
      return target ? target.prime === 'soaked' : enemies.some(e => e.prime === 'soaked');
    case 'sig_crystal_loom':
      return allies.filter(a => (a.shield || 0) > 0).length >= 2;
    case 'sig_vortex_guard':
      return actor.row === 'front';
    case 'sig_aegis_sunder':
      return allies.some(a => a.row === 'front' && (a.shield || 0) > 0);
    case 'sig_pyroclasm_nova':
      return enemies.some(e => !!e.prime || (e.debuffs?.burnT || 0) > 0);
    case 'sig_ashen_guillotine':
      return target
        ? (!!target.staggered || target.hp / Math.max(1, target.maxHp) < 0.50)
        : enemies.some(e => !!e.staggered || e.hp / Math.max(1, e.maxHp) < 0.50);
    case 'sig_absolute_zero':
      return enemies.some(e => !!e.staggered);
    case 'sig_tempest_barrage':
      return enemies.some(e => !!e.prime || (e.debuffs?.atkT || 0) > 0 || (e.debuffs?.defT || 0) > 0 || (e.debuffs?.spdT || 0) > 0 || (e.debuffs?.burnT || 0) > 0 || !!e.staggered);
    case 'sig_zephyr_riposte_storm':
      return target ? !!target.staggered : enemies.some(e => !!e.staggered);
    case 'sig_caldera_supernova':
      return focus >= 6 && enemies.some(e => !!e.prime || (e.debuffs?.burnT || 0) > 0);
    case 'sig_abyssal_cataclysm':
      return enemies.filter(e => !!e.prime).length >= 2;
    case 'sig_worldbreaker_bastion':
      return allies.filter(a => (a.shield || 0) > 0).length >= 3;
    case 'sig_event_horizon':
      return enemies.some(e => (e.shield || 0) > 0 || !!e.prime);
    case 'sig_prismatic_singularity':
      return focus >= 7;
    default:
      return false;
  }
}

/**
 * Returns active Front-row Aura summary badges for the current living squad.
 */
export function getActiveRowAuras(allies) {
  const auras = [];
  const living = (allies || []).filter(u => u && u.hp > 0);
  const frontIds = new Set(living.filter(u => u.row === 'front').map(u => u.charId));
  if (frontIds.has('bram')) auras.push({ charId: 'bram', name: 'Bram Wall', desc: 'Shares 25% Shield + intercepts Back hits', color: '#f59e0b' });
  if (frontIds.has('doran')) auras.push({ charId: 'doran', name: 'Doran Thorns', desc: 'Reflects 20% Back AoE + +1 FOC/reflect', color: '#ca8a04' });
  if (frontIds.has('cinder')) auras.push({ charId: 'cinder', name: 'Cinder Link', desc: 'Front Hearth link + Back +15% Fire dmg', color: '#ef4444' });
  if (frontIds.has('kael')) auras.push({ charId: 'kael', name: 'Kael Undertow', desc: 'Back Soak hits heal Front 6% HP', color: '#38bdf8' });
  if (frontIds.has('zephyra')) auras.push({ charId: 'zephyra', name: 'Zephyra Gale', desc: 'Back +10% SPD/Crit + Back-Row Expose', color: '#34d399' });
  return auras;
}
