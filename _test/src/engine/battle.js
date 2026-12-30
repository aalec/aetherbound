import { CHAR_BY_ID, TIER_LEVEL_CAPS } from '../../../src/data/characters.js';
import { ELEMENTS, getElementMultiplier, resolveReaction } from '../../../src/data/elements.js';
import { QUESTS } from '../../../src/data/quests.js';
import {
  ALL_SKILLS as SKILLS,
  STAGGER_DMG_MULT,
  computeHybridCharacterStats,
  computeTeamMaxFocus,
  getHybridHeroDef,
  isSignatureSurgeActive,
  resolveHybridEquippedSkills,
} from '../data/synergyHybrid.js';
import { getMap } from '../../../src/data/world.js';
import {
  computeCharacterStats,
  computeGlobalBonuses,
  computeTeamResonance,
  getQuestProgress,
  grantActionXp,
  recordBountyEvent,
  saveState,
  xpNeededForLevel,
} from '../../../src/engine/state.js';
import { sfx } from '../../../src/engine/sfx.js';

export const BATTLE_MODIFIERS = {
  high_tide: {
    id: 'high_tide',
    name: 'High Tide',
    color: '#38bdf8',
    desc: 'Water skills +12% dmg/heal; Mire Bind reactions +20% dmg.',
  },
  kindle_updraft: {
    id: 'kindle_updraft',
    name: 'Kindle Updraft',
    color: '#fb923c',
    desc: 'Fire skills & Burn +15% dmg; Water hitting Burning foes heals caster 6% HP.',
  },
  tailwinds: {
    id: 'tailwinds',
    name: 'Tailwinds',
    color: '#34d399',
    desc: 'Back-row units (both sides) gain +12% effective Speed.',
  },
  cavern_echo: {
    id: 'cavern_echo',
    name: 'Cavern Echo',
    color: '#f59e0b',
    desc: 'AoE & Row skills +12% dmg; Shields absorb +10% more.',
  },
  prism_refraction: {
    id: 'prism_refraction',
    name: 'Prism Refraction',
    color: '#e879f9',
    desc: 'All Elemental Reactions +18% dmg & refund +1 Focus (once/turn).',
  },
  abyssal_pressure: {
    id: 'abyssal_pressure',
    name: 'Abyssal Pressure',
    color: '#60a5fa',
    desc: 'Heroes start with +1 Focus; healing skills restore +12% more.',
  },
  volcanic_surge: {
    id: 'volcanic_surge',
    name: 'Volcanic Surge',
    color: '#ef4444',
    desc: 'Front-row units gain +12% ATK and take +8% more damage.',
  },
};

const ENEMY_SKILL_COOLDOWNS = {
  soothing_rain: 4,
  null_barrier: 4,
  earthen_aegis: 4,
  glacier_wall: 4,
  thorn_bastion: 4,
  prism_amplify: 4,
  bulwark_stance: 3,
  spring_mend: 3,
  hearth_ward: 3,
  harmonic_surge: 3,
  tailwind_pulse: 3,
  gale_counter: 3,
  frost_shackle: 3,
  aether_aegis: 3,
};

const CATACLYSM_TITLES = {
  water: 'TIDAL CATACLYSM',
  fire: 'SOLAR CATACLYSM',
  wind: 'TEMPEST CATACLYSM',
  earth: 'TECTONIC CATACLYSM',
  aether: 'AETHER CATACLYSM',
  prism: 'SHATTERED CATACLYSM',
};

const SHIFT_CORE_CYCLE = ['earth', 'water', 'fire', 'wind'];
const SHIFT_PRISM_CYCLE = ['earth', 'water', 'fire', 'wind', 'prism'];

// === PACING: one at-level patrol win pays this fraction of a level ===
// Tier 1 starts generous (first maps teach) and settles by Lv.12, so Lv.20 lands around Map 4-5.
const T1_XP_FRAC = { early: 0.42, late: 0.115, fromLv: 4, toLv: 12 };
const TIER_XP_FRAC = { 2: 0.145, 3: 0.15, 4: 0.15, 5: 0.15 };
const PREV_TIER_XP_SLOPE = 0.02; // how much a Tier 2+ squad's floor payout grows per level
const XP_BUDGET_MIN = 24;

function xpFrac(level, tier) {
  if (tier > 1) return TIER_XP_FRAC[Math.min(5, tier)];
  const { early, late, fromLv, toLv } = T1_XP_FRAC;
  const k = Math.max(0, Math.min(1, (level - fromLv) / (toLv - fromLv)));
  return early + (late - early) * k;
}

/**
 * Action-XP budget of a regular squad. Levels reset on Ascension, so a Tier 2+ squad is floored
 * at the previous Tier's level-cap payout: a higher-Tier squad always beats every lower-Tier one.
 */
function squadXpBudget(level, tier) {
  const own = xpNeededForLevel(level, tier) * xpFrac(level, tier);
  if (tier <= 1) return own;
  const prevCap = TIER_LEVEL_CAPS[tier - 1];
  const prevBest = xpNeededForLevel(prevCap, tier - 1) * xpFrac(prevCap, tier - 1);
  // The previous cap squad may itself have been lifted by its own floor, so clear its real payout too
  // (1.12 also covers the level-gap bonus a hero one level under the cap gets)
  const prevPaid = squadXpBudget(prevCap, tier - 1);
  return Math.max(own, prevBest * (1 + level * PREV_TIER_XP_SLOPE), prevPaid * (1.12 + level * 0.005));
}

// === GUARDIAN / TACTICAL MECHANICS ===
const SHELL_PCT = 0.30;           // Stone Shell: Shield per cast, fraction of max HP
const SHELL_NORMAL_MULT = 0.6;    // ordinary hits glance off the Shell
const SHELL_WIND_MULT = 1.5;
const SHELL_BREAK_MULT = 4.0;     // skills that ignore SHELL_BREAK_IGNORE_DEF+ of DEF (Crag Breaker)
const SHELL_BREAK_IGNORE_DEF = 0.35;
const THORNS_MELEE_MULT = 0.65;   // Ember Thorns
const THORNS_RANGED_MULT = 1.2;
const THORNS_RECOIL_PCT = 0.22;   // of the attacker's max HP
const MEND_ALL_PCT = 0.12;        // Tide Mend, whole squad
const MEND_LOWEST_PCT = 0.18;     // Tide Mend, `mendTarget: 'lowest'`
const FROST_LOCK_DRAIN = 16;      // Frost Lock: Turn Gauge drained on hit
const FROST_STAGGER_PCT = 0.08;   // Frost Lock: stagger damage on Fire/Cleanse shatter
const MIRROR_COUNTER_MULT = 0.55; // Mirror Counter: counter-slash ATK multiplier
const LINKED_TWINS_REVIVE_TURNS = 2;
const LINKED_TWINS_REVIVE_PCT = 0.35;
const SIPHON_ATK_PER_STACK = 0.12;
const SIPHON_MAX_STACKS = 3;
const OVERDRIVE_STAGGER_PCT = 0.12;
const OVERDRIVE_PUSHBACK = 40;

// === AUTO AI WEIGHTS (each bonus is a flat part + a share of the hit's estimated damage) ===
const THREAT_FLAT = 20;
const THREAT_DMG = 0.3;

/** Heroes leave a lost battle with at least this share of their HP. */
const DEFEAT_HP_FLOOR = 0.6;

/**
 * XP for losing, so that it never beats winning: a small consolation on the first defeat by a squad,
 * then nothing until that squad is beaten. The cap is a share of the hero's current level, measured
 * after grantActionXp's own bonuses (CATCH_UP_XP is the most its level-gap boost can add).
 */
const DEFEAT_XP_MULT = 0.15;
const DEFEAT_XP_LEVEL_SHARE = 0.12;
const DEFEAT_XP_MIN_CAP = 5;
const CATCH_UP_XP = 1.35;

/** Sideways spread for floaters that share a unit, so a burst fans out around its own target. */
const FLOATER_FAN = [0, -18, 18, -10, 10];
const HEALER_FLAT = 40;
const HEALER_DMG = 0.4;
const SHELL_BREAK_SCORE = 90;
const HEAL_RESERVE_PENALTY = 30;
const SHELL_RESERVE_PENALTY = 60;

// === SOFT ENRAGE ===
const ENRAGE_TURN = 60;
const ENRAGE_ATK_PER_TURN = 0.12;

/** Knockback on a unit that is mid-turn (gauge already reset) carries over as debt to its next turn. */
const GAUGE_DEBT_FLOOR = -25;

const isMeleeSkill = (sk) => sk.targetType === 'enemy_melee' || sk.targetType === 'enemy_pierce';
const isShellBreaker = (sk) => (sk.ignoreDef || 0) >= SHELL_BREAK_IGNORE_DEF;

function passiveVal(unit) {
  if (!unit?.passive) return 0;
  return (unit.passive.value || 0) + ((unit.tier || 1) - 1) * (unit.passive.perTier || 0);
}

export const PRACTICE_RATES = {
  xpMult: 0.50,
  silverMult: 0.40,
  matChance: 0.45,
  rematchGoldMult: 1.0,
};

export const AUTO_SPAR_RATES = {
  speedMult: 3,
  xpMult: 0.50,
  silverMult: 0.25,
  matChance: 0.20,
  rematchGoldMult: 0.50,
};

export class BattleEngine {
  constructor(state, squadDef, onFinish, options = {}) {
    this.state = state;
    this.squadDef = squadDef;
    this.onFinish = onFinish;
    this.autoSpar = Boolean(options?.autoSpar);
    this.practice = Boolean(options?.practice || this.autoSpar);
    this.persistHp = Boolean(options?.persistHp);
    this.headless = Boolean(options?.headless);
    this.vanillaMode = Boolean(options?.vanillaMode);
    const map = state?.currentMapId ? getMap(state.currentMapId) : null;
    this.battleModifier = squadDef?.battleModifier || map?.battleModifier || null;
    this.towerAffixIds = new Set((squadDef?.towerAffixes || []).map(a => a.id));
    this._prismRefractTurn = -1;
    this.globals = computeGlobalBonuses(state);
    this.resonance = computeTeamResonance(state);

    this.turnCount = 0;
    const resFocus = this.resonance.unlocked ? Math.floor(this.resonance.totals.startFocus || 0) : 0;
    const modFocus = this._modId() === 'abyssal_pressure' ? 1 : 0;
    this.maxFocus = 5;
    this.focus = 2;
    this.activeUnit = null;
    this.selectedSkillId = null;
    this.phase = 'init'; // 'player_pick' | 'animating' | 'victory' | 'defeat'
    this.log = [];
    this.fx = [];
    this.shake = 0;
    this.banner = null;
    this.summary = null;
    this.busyTimer = 0;
    this.speedMult = 1;
    this.allyReactionsTriggered = 0;

    // Strong Hybrid synergy combat state
    this.exposedBackRowT = 0;
    this.mirageVeilT = 0;
    this._allyDodgedRecently = false;
    this._zephDodgeFocusTurn = -1;
    this._zephCounterTurn = -1;
    this.kaelHealTurn = -1;
    this.doranConduitTurn = -1;
    this.metrics = {
      peakFocus: 0,
      ults5: 0,
      ults6: 0,
      surges: 0,
      assists: 0,
      shieldBombs: 0,
      staggers: 0,
      bespokeBasics: 0,
      squadDodges: 0,
      eclipseMarks: 0,
      vengeanceDischarges: 0,
      bloodtideProcs: 0,
      overhealSurges: 0,
    };

    // Snapshot quests already ready before battle to surface newly ready quests cleanly in summary
    this._readyQuestsBefore = this.headless
      ? new Set()
      : new Set(QUESTS.filter(q => getQuestProgress(state, q).ready).map(q => q.id));

    const useStances = !!state.unlockedSystems?.resonanceForge;

    // Build Ally Units (2 Front + 3 Back)
    this.allies = [];
    const pushAlly = (charId, row, slot) => {
      const def = this.vanillaMode ? CHAR_BY_ID[charId] : getHybridHeroDef(charId);
      const inst = state.roster[charId];
      if (!def || !inst) return;
      const stats = this.vanillaMode
        ? computeCharacterStats(state, charId)
        : computeHybridCharacterStats(state, charId);

      // Global, Gear Set and Team Resonance bonuses are already included in stats
      const { maxHp, atk, def: defStat, spd, crit, healPct, shieldPct, reactionPct } = stats;

      const startHp = Math.max(1, Math.round(maxHp * (inst.hpPct ?? 1.0)));
      const rawSkills = inst.equippedSkills?.length ? [...inst.equippedSkills] : [...def.startingSkills].slice(0, 4);
      const battleSkills = this.vanillaMode
        ? rawSkills
        : resolveHybridEquippedSkills(charId, rawSkills, def.startingSkills);

      const unit = {
        uid: `ally_${charId}`,
        charId,
        side: 'ally',
        name: def.name,
        element: def.element,
        shape: def.shape,
        role: def.role,
        level: inst.level,
        tier: inst.tier,
        passive: def.passive,
        aiStance: useStances ? (inst.aiStance || 'balanced') : 'balanced',
        row,
        slot,
        maxHp,
        hp: startHp,
        shield: 0,
        atk,
        def: defStat,
        spd,
        crit,
        healPct,
        shieldPct,
        reactionPct,
        weakPct: stats.weakPct,
        threat: stats.threat,
        skills: battleSkills,
        skillCooldowns: {},
        gauge: def.passive?.id === 'tailwind' ? 15 : Math.random() * 8,
        prime: null,
        buffs: { atk: 0, atkT: 0, def: 0, defT: 0, spd: 0, spdT: 0 },
        debuffs: { atk: 0, atkT: 0, def: 0, defT: 0, spd: 0, spdT: 0, burn: 0, burnT: 0, burnSourceUid: null },
        tauntT: 0,
        stunT: 0,
        hearthStacks: 0,
        obsidianSpikes: 0,
        vengeancePool: 0,
        bloodtide: 0,
        evasionBuff: 0,
        evasionBuffT: 0,
        riposteStanceT: 0,
        staggered: false,
        pushbacksSinceTurn: 0,
        assistUsedThisTurn: false,
        shieldBombUsedThisTurn: false,
        turnsTaken: 0,
        lunge: 0,
        hitFlash: 0,
        xpLog: { dmgDealt: 0, dmgTanked: 0, healed: 0, tactics: 0 },
      };

      // Bedrock Resolve passive: starts combat with Shield = (18% + 4%/Tier) Max HP
      if (def.passive?.id === 'bedrock') {
        const pct = passiveVal(unit);
        unit.shield = Math.round(unit.maxHp * pct * (1 + unit.shieldPct));
      }
      unit.startHpPct = unit.hp / unit.maxHp;
      this.allies.push(unit);
    };

    (state.party?.front || []).forEach((id, i) => pushAlly(id, 'front', i));
    (state.party?.back || []).forEach((id, i) => pushAlly(id, 'back', i));

    // Bram Front Row Aura: shares 25% of starting Bedrock Shield to Back-row allies
    if (!this.vanillaMode) {
      const bram = this.allies.find(u => u.charId === 'bram' && u.row === 'front' && u.shield > 0);
      if (bram) {
        const shared = Math.round(bram.shield * 0.25);
        for (const backAlly of this.allies) {
          if (backAlly.row === 'back') {
            backAlly.shield = Math.min(backAlly.maxHp, backAlly.shield + shared);
          }
        }
      }
    }

    // Dynamic Team Max Focus (5 base + Cap-Breakers: Lyra +2, Zeph +1, Nori +1 -> max 8)
    this.maxFocus = this.vanillaMode ? 5 : computeTeamMaxFocus(this.allies);
    this.focus = Math.min(this.maxFocus, 2 + Math.floor(this.globals.startFocus || 0) + resFocus + modFocus);
    this.metrics.peakFocus = this.focus;

    // Build Enemy Units
    this.enemies = [];
    let frontIdx = 0;
    let backIdx = 0;
    const isGaleTempo = squadDef.mechanic === 'gale_tempo';
    const hasAscendancy = this.towerAffixIds.has('spire_ascendancy');
    const hasSingularity = this.towerAffixIds.has('absolute_singularity');
    const towerStartGauge = hasSingularity ? 42 : hasAscendancy ? 18 : 0;
    const towerStartShieldPct = hasSingularity ? 0.25 : hasAscendancy ? 0.15 : 0;

    squadDef.units.forEach((u, idx) => {
      const slot = u.row === 'front' ? frontIdx++ : backIdx++;
      this.enemies.push({
        uid: `enemy_${idx}`,
        side: 'enemy',
        name: u.name,
        element: u.element,
        initialElement: u.element,
        shape: u.element === 'earth' ? 'bulwark' : u.element === 'wind' ? 'winged' : u.element === 'fire' ? 'flame' : u.element === 'prism' ? 'prism' : u.element === 'aether' ? 'aether' : 'mystic',
        level: squadDef.level,
        tier: squadDef.tier || 1,
        isBoss: !!u.isBoss,
        isGuardian: !!u.isGuardian,
        kind: u.kind || null,
        row: u.row,
        slot,
        maxHp: u.hp,
        hp: u.hp,
        shield: towerStartShieldPct > 0 ? Math.round(u.hp * towerStartShieldPct) : 0,
        shellActive: false,
        atk: u.atk,
        def: u.def,
        spd: u.spd,
        crit: hasSingularity ? 0.18 : 0.06,
        healPct: 0,
        shieldPct: 0,
        reactionPct: 0,
        weakPct: 0,
        threat: 0,
        skills: [...u.skills],
        skillCooldowns: {},
        gauge: Math.min(92, (isGaleTempo ? 20 : 0) + towerStartGauge + Math.random() * 8),
        prime: null,
        buffs: { atk: 0, atkT: 0, def: 0, defT: 0, spd: 0, spdT: 0 },
        debuffs: { atk: 0, atkT: 0, def: 0, defT: 0, spd: 0, spdT: 0, burn: 0, burnT: 0, burnSourceUid: null },
        tauntT: 0,
        stunT: 0,
        eclipseT: 0,
        eclipseAmp: 0,
        huntedT: 0,
        lastAttackedTurn: null,
        staggered: false,
        pushbacksSinceTurn: 0,
        charging: false,
        frostBrokenT: 0,
        mirrorActive: false,
        reviveCountdown: 0,
        siphonStacks: 0,
        turnsTaken: 0,
        lunge: 0,
        hitFlash: 0,
      });
    });

    // Soft Action-XP budget scales with enemy squad power so stalling never breaks balance
    this.totalEnemyPower = this.enemies.reduce((s, e) => s + e.maxHp, 0);
    if (this.autoSpar) {
      const rg = Math.round((squadDef.rematchGold || 0) * AUTO_SPAR_RATES.rematchGoldMult);
      this.addLog(`[AUTO-SPAR 3×] ${squadDef.name} (Tier ${squadDef.tier} · Lv.${squadDef.level}) — ~50% XP, 25% Silver, ~20% Mats${rg > 0 ? `, +${rg}G` : ''}.`);
    } else if (this.practice) {
      const rg = Math.round(squadDef.rematchGold || 0);
      this.addLog(`[PRACTICE SPAR] ${squadDef.name} (Tier ${squadDef.tier} · Lv.${squadDef.level}) — ~50% XP, 40% Silver${rg > 0 ? `, +${rg}G` : ''}.`);
    } else {
      this.addLog(`Encountered ${squadDef.name} (Tier ${squadDef.tier} · Lv.${squadDef.level})!`);
    }
    if (this.maxFocus > 5) {
      this.addLog(`Overcap Focus active: Max Focus raised to ${this.maxFocus} (Golden pips unlocked)!`);
    }
    if (squadDef.mechanic && squadDef.mechanicName) {
      this.addLog(`Mechanic: ${squadDef.mechanicName} — ${squadDef.mechanicTip || ''}`);
    }
    if (squadDef.towerAffixes?.length) {
      this.addLog(`Spire Affixes: ${squadDef.towerAffixes.map(a => a.name).join(' · ')}`);
    }
    const modDef = BATTLE_MODIFIERS[this._modId()];
    if (modDef) {
      this.addLog(`Field Modifier: ${modDef.name} — ${modDef.desc}`);
    }
    if (this.resonance.unlocked && this.resonance.active.length > 0) {
      this.addLog(`Resonance active: ${this.resonance.active.map(r => r.name).join(' · ')}`);
    }
    this.planEnemyIntents(true);
    this.advanceToNextTurn();
  }

  get allUnits() {
    return [...this.allies, ...this.enemies];
  }

  living(side) {
    return (side === 'ally' ? this.allies : this.enemies).filter(u => u.hp > 0);
  }

  _modId() {
    return typeof this.battleModifier === 'string' ? this.battleModifier : (this.battleModifier?.id || null);
  }

  _hasTowerAffix(id) {
    return this.towerAffixIds.has(id);
  }

  _isMechanicHost(unit) {
    if (!unit || unit.side !== 'enemy' || !this.squadDef?.mechanic) return false;
    if (unit.isGuardian || unit.isBoss) return true;
    const hasFlagged = this.enemies.some(e => e.isGuardian || e.isBoss);
    return !hasFlagged && unit === this.enemies[0];
  }

  _hasFrostLock(unit) {
    return this.squadDef?.mechanic === 'frost_lock' && this._isMechanicHost(unit) && unit.hp > 0 && !(unit.frostBrokenT > 0);
  }

  _isMirrorBreaker(sk, skillId) {
    if (!sk) return false;
    return (
      sk.targetType === 'enemy_all' ||
      sk.targetType === 'enemy_row' ||
      sk.targetType === 'enemy_pierce' ||
      !!sk.pierce ||
      !!sk.breakShell ||
      isShellBreaker(sk) ||
      !!sk.cleanse ||
      !!sk.dispel ||
      skillId === 'crag_breaker' ||
      skillId === 'cinder_pierce'
    );
  }

  _isOverdriveInterrupt(sk, actor, reaction) {
    if (!sk) return !!reaction;
    return (
      !!reaction ||
      (sk.pushback || 0) > 0 ||
      !!sk.stun ||
      !!sk.breakShell ||
      isShellBreaker(sk) ||
      actor?.passive?.id === 'permafrost'
    );
  }

  _onUnitDefeated(unit) {
    if (!unit) return;
    unit.charging = false;
    unit.mirrorActive = false;
    unit.tauntT = 0;
    unit.stunT = 0;
    unit.staggered = false;

    // Recompute Max Focus if a Cap-Breaker ally falls
    if (!this.vanillaMode && unit.side === 'ally') {
      this.maxFocus = computeTeamMaxFocus(this.allies);
      this.focus = Math.min(this.maxFocus, this.focus);
    }

    // Linked Twins: when one of the first two enemy units falls while the other lives, start 2-turn revive countdown
    if (this.squadDef?.mechanic === 'linked_twins' && unit.side === 'enemy' && this.enemies.length >= 2) {
      const twins = this.enemies.slice(0, 2);
      if (twins.includes(unit)) {
        const other = twins[0] === unit ? twins[1] : twins[0];
        if (other && other.hp > 0) {
          unit.reviveCountdown = LINKED_TWINS_REVIVE_TURNS;
          this.pushFloater(unit, `SOUL LINK: ${LINKED_TWINS_REVIVE_TURNS}t`, '#e879f9', true);
          this.pushFx('ring', { fromUnit: other, toUnit: unit, color: '#e879f9', label: 'SOUL LINK', dur: 0.55 });
          this.showBanner(`Soul Link! ${unit.name} revives in ${unit.reviveCountdown}t — defeat ${other.name} first!`, '#e879f9', 2.4);
          this.addLog(`Soul Link! Defeat ${other.name} within ${LINKED_TWINS_REVIVE_TURNS} turns or ${unit.name} revives!`);
        } else {
          twins[0].reviveCountdown = 0;
          twins[1].reviveCountdown = 0;
        }
      }
    }
  }

  _addFocus(amount, sourceUnit = null, label = null) {
    if (!(amount > 0)) return 0;
    const prev = this.focus;
    this.focus = Math.min(this.maxFocus, this.focus + amount);
    if (this.focus > this.metrics.peakFocus) this.metrics.peakFocus = this.focus;
    const gained = this.focus - prev;
    if (gained > 0 && sourceUnit && label) {
      this.pushFloater(sourceUnit, label, this.focus > 5 ? '#facc15' : '#38bdf8');
    }
    return gained;
  }

  _hasLivingFront(charId) {
    return !this.vanillaMode && this.allies.some(u => u.hp > 0 && u.charId === charId && u.row === 'front');
  }

  _getLivingAlly(charId) {
    if (this.vanillaMode) return null;
    return this.allies.find(u => u.hp > 0 && u.charId === charId) || null;
  }

  _applyAllyShieldWithBomb(target, amount, floaterLabel = 'SHD') {
    if (!target || target.hp <= 0 || !(amount > 0)) return 0;
    const prev = target.shield || 0;
    target.shield = Math.min(target.maxHp, prev + amount);
    const gained = Math.max(0, target.shield - prev);
    if (floaterLabel) this.pushFloater(target, `+${amount} ${floaterLabel}`, '#facc15');
    if (!this.vanillaMode && prev > 0 && target.shield > 0) {
      this._triggerShieldBomb(target, prev);
    }
    return gained;
  }

  _feedKaelBloodtide(unit, overheal) {
    if (this.vanillaMode || !unit || unit.hp <= 0 || !(overheal > 0)) return;
    if (unit.passive?.id === 'bloodtide_undertow') {
      unit.bloodtide = Math.min(Math.round(unit.maxHp * 0.50), (unit.bloodtide || 0) + overheal);
      this.pushFloater(unit, `+${overheal} BLOODTIDE`, '#38bdf8');
    }
  }

  _trySquadEvade(actor, target, decay) {
    if (this.vanillaMode || !target || target.side !== 'ally') return false;
    const zeph = this._getLivingAlly('zeph');
    const mirageVeilBonus = this.mirageVeilT > 0 ? 0.17 : 0;
    const personalEvadeBuff = (target.evasionBuffT || 0) > 0 ? (target.evasionBuff || 0) : 0;

    let dodge = 0;
    const isZephyra = target.passive?.id === 'mirage';
    const isZeph = target.passive?.id === 'slipstream_mirage';
    if (isZephyra) dodge += passiveVal(target);
    if (isZeph) dodge += passiveVal(target);
    if (zeph && !isZeph) dodge += 0.10 + ((zeph.tier || 1) - 1) * 0.02;
    dodge += mirageVeilBonus + personalEvadeBuff;
    dodge = Math.min(0.64, dodge);

    if (dodge <= 0 || Math.random() >= dodge) return false;

    this._allyDodgedRecently = true;
    this.metrics.squadDodges += 1;

    if (isZephyra) {
      this.pushFloater(target, 'MIRAGE!', '#34d399', true);
      this.pushFx('ring', { toUnit: target, color: '#34d399', label: 'MIRAGE', dur: 0.38 });
      this._knockback(actor, 15, GAUGE_DEBT_FLOOR);
      this.pushFloater(actor, '-15% TURN', '#34d399');
      if (target.row === 'front') {
        this.exposedBackRowT = Math.max(this.exposedBackRowT, 2);
        this.pushFloater(target, 'BACK EXPOSED!', '#34d399');
      }
      target.xpLog.dmgTanked += 26 * decay;
      target.xpLog.tactics += 10 * decay;
    } else {
      this.pushFloater(target, 'EVADE!', '#34d399', true);
      this.pushFx('ring', { toUnit: target, color: '#34d399', label: 'EVADE', dur: 0.35 });
      target.xpLog.dmgTanked += 24 * decay;
    }

    target.gauge = Math.min(99, target.gauge + (zeph ? 15 : 12));

    if (zeph) {
      if (this._zephDodgeFocusTurn !== this.turnCount) {
        this._zephDodgeFocusTurn = this.turnCount;
        this._addFocus(1, zeph, '+1 FOC EVADE');
      }
      if (this._zephCounterTurn !== this.turnCount && actor && actor.hp > 0) {
        this._zephCounterTurn = this.turnCount;
        const prevAssist = zeph.assistUsedThisTurn;
        zeph.assistUsedThisTurn = false;
        this._triggerAssistHit(zeph, actor, { power: 0.68, element: 'wind', label: 'SLIPSTREAM', pushback: 12, prime: 'gale' });
        zeph.assistUsedThisTurn = prevAssist;
      }
    }
    return true;
  }

  _shareBramShield(bram, gainedAmt, shareFrac = 0.25) {
    if (this.vanillaMode || !bram || bram.charId !== 'bram' || bram.row !== 'front' || !(gainedAmt > 0)) return;
    const share = Math.round(gainedAmt * shareFrac);
    if (share <= 0) return;
    for (const ally of this.living('ally')) {
      if (ally.row !== 'back') continue;
      const hadShield = ally.shield > 0;
      ally.shield = Math.min(ally.maxHp, ally.shield + share);
      this.pushFloater(ally, `+${share} WALL`, '#f59e0b');
      if (hadShield) this._triggerShieldBomb(ally, share);
    }
  }

  _triggerShieldBomb(shieldedAlly, shieldAmount) {
    if (this.vanillaMode || !shieldedAlly || shieldedAlly.side !== 'ally' || !(shieldAmount > 0)) return;
    const mira = this._getLivingAlly('mira');
    if (!mira || shieldedAlly.shieldBombUsedThisTurn) return;
    const foes = this.living('enemy');
    if (!foes.length) return;
    shieldedAlly.shieldBombUsedThisTurn = true;
    this.metrics.shieldBombs += 1;

    const rawBomb = Math.min(Math.round(shieldAmount * 0.55), Math.round(this.effStat(mira, 'atk') * 1.35));
    const decay = this.getTurnDecay();
    this.pushFloater(shieldedAlly, 'SHIELD BOMB!', '#f59e0b', true);
    for (const foe of foes) {
      if (foe.hp <= 0) continue;
      const defVal = this.effStat(foe, 'def');
      const elMult = getElementMultiplier('earth', foe.element);
      const eclipseMult = foe.eclipseT > 0 ? (1 + (foe.eclipseAmp || 0.18)) : 1.0;
      const dmg = Math.max(8, Math.round(rawBomb * (100 / (100 + defVal * 1.35)) * elMult * (foe.staggered ? STAGGER_DMG_MULT : 1) * eclipseMult));
      this.applyDamageToUnit(foe, dmg, 0, mira, decay, { isWeak: elMult > 1.0, xpMult: 0.45, isAssist: true });
      this.pushFloater(foe, `-${dmg} BOMB`, '#f59e0b');
      if (foe.hp > 0 && !foe.prime) foe.prime = 'earthed';
    }
    this.addLog(`Mira's Shield-Bomb erupts from ${shieldedAlly.name}'s ward across all foes!`);
  }

  _triggerAssistHit(assister, target, { power = 0.60, element = null, label = 'ASSIST', pushback = 0, executeBonus = 0, refundFocusOnKill = false, prime = null } = {}) {
    if (this.vanillaMode || !assister || assister.hp <= 0 || !target || target.hp <= 0) return;
    if (assister.assistUsedThisTurn) return;
    assister.assistUsedThisTurn = true;
    this.metrics.assists += 1;

    const el = element || assister.element;
    const atkVal = this.effStat(assister, 'atk');
    let defVal = this.effStat(target, 'def');
    if (assister.passive?.id === 'faultline') defVal *= Math.max(0.15, 1 - passiveVal(assister));
    const elMult = getElementMultiplier(el, target.element);
    let mult = elMult * 1.15;
    if (elMult > 1.0) mult += (assister.weakPct || 0);
    const execThresh = (target.huntedT || 0) > 0 ? 0.55 : 0.45;
    if (executeBonus > 0 && target.hp / Math.max(1, target.maxHp) < execThresh) mult *= 1 + executeBonus;
    if (target.staggered) mult *= STAGGER_DMG_MULT;
    if (assister.charId !== 'nyx' && target.eclipseT > 0) mult *= 1 + (target.eclipseAmp || 0.18);
    const critChance = (assister.crit || 0.1) + ((target.huntedT || 0) > 0 ? 0.10 : 0);
    const isCrit = Math.random() < critChance;
    if (isCrit) mult *= 1.45;

    const dmg = Math.max(6, Math.round(atkVal * power * (100 / (100 + defVal * 1.35)) * mult));
    const decay = this.getTurnDecay();
    const prevHp = target.hp;
    this.applyDamageToUnit(target, dmg, 0, assister, decay, { isWeak: elMult > 1.0, xpMult: 0.50, isAssist: true });
    assister.lunge = 0.72;
    const col = ELEMENTS[el]?.color || '#38bdf8';
    this.pushFloater(target, `${label}! -${dmg}${isCrit ? ' ★' : ''}`, col, true);
    this.pushFx('slash', { fromUnit: assister, toUnit: target, color: col, label, dur: 0.30 });

    if (pushback > 0 && target.hp > 0) {
      this._knockback(target, pushback, GAUGE_DEBT_FLOOR, { dedicated: pushback >= 12 });
    }
    if (prime && target.hp > 0 && !target.prime) {
      target.prime = prime;
    }
    if (refundFocusOnKill && prevHp > 0 && target.hp <= 0) {
      this._addFocus(1, assister, '+1 FOC KILL');
    }
    this.addLog(`[ASSIST] ${assister.name} triggers ${label} on ${target.name} (-${dmg})!`);
  }

  effStat(u, stat) {
    let base = u[stat];
    if (stat === 'atk' && u.hearthStacks > 0) {
      const perStack = u.passive?.id === 'hearthblood' ? passiveVal(u) : (0.07 + ((u.tier || 1) - 1) * 0.02);
      base *= 1 + u.hearthStacks * perStack;
    }
    if (stat === 'atk' && (u.siphonStacks || 0) > 0) {
      base *= 1 + u.siphonStacks * SIPHON_ATK_PER_STACK;
    }
    if (stat === 'atk' && u.row === 'front' && this._modId() === 'volcanic_surge') {
      base *= 1.12;
    }
    if (stat === 'spd' && u.row === 'back' && this._modId() === 'tailwinds') {
      base *= 1.12;
    }
    if (!this.vanillaMode && u.side === 'ally') {
      // Zephyra Front Aura: Back-row allies gain +10% SPD
      if (stat === 'spd' && u.row === 'back' && this._hasLivingFront('zephyra')) {
        base *= 1.10;
      }
      // Doran Obsidian Spikes: +10% DEF per Spike (max 3)
      if (stat === 'def' && (u.obsidianSpikes || 0) > 0) {
        base *= 1 + u.obsidianSpikes * 0.10;
      }
      // Ignis Solar Collapse: +8% ATK per Burning or Primed enemy alive (up to +40%)
      if (stat === 'atk' && u.passive?.id === 'solar_collapse') {
        const lit = this.living('enemy').filter(e => !!e.prime || (e.debuffs?.burnT || 0) > 0).length;
        if (lit > 0) base *= 1 + Math.min(5, lit) * 0.08;
      }
      // Kael Bloodtide Undertow: +12% ATK per 15% missing HP (max 4 steps = +48%)
      if (stat === 'atk' && u.passive?.id === 'bloodtide_undertow') {
        const missingPct = Math.max(0, 1 - u.hp / Math.max(1, u.maxHp));
        const steps = Math.min(4, Math.floor(missingPct / 0.15));
        if (steps > 0) base *= 1 + steps * 0.12;
      }
    }
    if (stat === 'atk' && u.side === 'enemy') base *= this.getEnrageMult();
    const buff = u.buffs[stat + 'T'] > 0 ? u.buffs[stat] : 0;
    const deb = u.debuffs[stat + 'T'] > 0 ? u.debuffs[stat] : 0;
    return Math.max(4, base * (1 + buff - deb));
  }

  /** Enemy ATK multiplier: 1 until ENRAGE_TURN (or Turn 34 on Spire Cataclysm), then ramps per turn. */
  getEnrageMult() {
    const startTurn = this.towerAffixIds.has('spire_cataclysm') ? 34 : ENRAGE_TURN;
    const step = this.towerAffixIds.has('spire_cataclysm') ? 0.18 : ENRAGE_ATK_PER_TURN;
    return this.turnCount < startTurn ? 1 : 1 + (this.turnCount - startTurn + 1) * step;
  }

  _announceEnrage() {
    const startTurn = this.towerAffixIds.has('spire_cataclysm') ? 34 : ENRAGE_TURN;
    const color = '#f87171';
    const pct = Math.round((this.getEnrageMult() - 1) * 100);
    if (this.turnCount === startTurn) {
      for (const foe of this.living('enemy')) {
        this.pushFloater(foe, 'Foes Enrage!', color, true);
        this.pushFx('ring', { toUnit: foe, color, label: 'ENRAGE', dur: 0.5 });
      }
      this.showBanner(`Foes Enrage! +${pct}% ATK every turn`, color);
      this.addLog(`Foes Enrage! They gain +${pct}% ATK every turn — finish it!`);
      this.shake = Math.max(this.shake, 0.3);
    } else if (this.turnCount > startTurn) {
      if (this.activeUnit?.side === 'enemy') this.pushFloater(this.activeUnit, `ENRAGE +${pct}%`, color);
      if ((this.turnCount - startTurn) % 5 === 0) this.addLog(`Foes Enrage! (+${pct}% ATK)`);
    }
  }

  /**
   * Moves a unit back on the Timeline without refunding debt.
   * Dedicated pushbacks that push an enemy below 0% Gauge inflict STAGGER (+28% dmg taken),
   * bounded by Boss Tenacity and Absolute Singularity (Floor 90+ immunity).
   */
  _knockback(unit, amount, floor = 0, { dedicated = false } = {}) {
    if (!unit || unit.hp <= 0 || !(amount > 0)) return;
    let effAmt = amount;
    let effFloor = floor;

    if (unit.side === 'enemy') {
      if (this.towerAffixIds.has('absolute_singularity')) {
        // Floor 90+ Apex Singularity: immune to sub-0% Stagger and resists 75% pushback
        effAmt = Math.round(effAmt * 0.25);
        effFloor = Math.max(0, effFloor);
      } else {
        const resLimit = this.towerAffixIds.has('spire_resilience') ? 1 : 2;
        if ((unit.isBoss || unit.isGuardian || this.towerAffixIds.has('spire_resilience')) && (unit.pushbacksSinceTurn || 0) >= resLimit) {
          effAmt = Math.round(effAmt * 0.50);
        }
        unit.pushbacksSinceTurn = (unit.pushbacksSinceTurn || 0) + 1;
        if (!this.vanillaMode && (dedicated || amount >= 18)) {
          effFloor = Math.min(effFloor, GAUGE_DEBT_FLOOR);
        }
      }
    }

    const prevGauge = unit.gauge;
    unit.gauge = Math.max(Math.min(unit.gauge, effFloor), unit.gauge - effAmt);

    if (!this.vanillaMode && unit.side === 'enemy' && !this.towerAffixIds.has('absolute_singularity')) {
      if ((dedicated || amount >= 18) && unit.gauge < 0 && !unit.staggered && prevGauge > GAUGE_DEBT_FLOOR) {
        unit.staggered = true;
        this.metrics.staggers += 1;
        this.pushFloater(unit, 'STAGGERED! +28% DMG', '#38bdf8', true);
        this.pushFx('ring', { toUnit: unit, color: '#38bdf8', label: 'STAGGER', dur: 0.45 });
        this.addLog(`${unit.name} is pushed below 0% Gauge — STAGGERED (+28% damage taken)!`);
      }
    }
  }

  /** Stone Shell: how hard this skill hits the Shell. 1 when there is no Shell up. */
  _shellDamageMult(sk, element, target) {
    if (!target.shellActive || target.shield <= 0) return 1.0;
    if (isShellBreaker(sk)) return SHELL_BREAK_MULT;
    return element === 'wind' ? SHELL_WIND_MULT : SHELL_NORMAL_MULT;
  }

  _hasEmberThorns(actor, target) {
    return actor.side === 'ally' && this.squadDef?.mechanic === 'ember_thorns' && this._isMechanicHost(target);
  }

  canUseSkill(actor, skillId) {
    if (!actor || !skillId) return false;
    const sk = SKILLS[skillId];
    if (!sk) return false;
    if (actor.side === 'ally' && (sk.cost || 0) > this.focus) return false;
    if ((actor.skillCooldowns?.[skillId] || 0) > 0) return false;
    return true;
  }

  addLog(msg) {
    this.log.unshift(msg);
    if (this.log.length > 18) this.log.pop();
  }

  pushFloater(unit, text, color = '#ffffff', big = false) {
    if (this.headless) return;
    const dur = big ? 1.25 : 0.95;
    // Take the first sideways slot no live text on this unit is using. battleRenderer.js stacks them.
    const taken = this.fx.filter(f => f.type === 'floater' && f.uid === unit.uid).map(f => f.ox);
    const ox = FLOATER_FAN.find(x => !taken.includes(x)) ?? FLOATER_FAN[taken.length % FLOATER_FAN.length];
    this.fx.push({
      type: 'floater',
      uid: unit.uid,
      text,
      color,
      big,
      t: 0,
      dur,
      life: dur,
      maxLife: dur,
      ox,
    });
  }

  pushFx(type, { fromUnit = null, toUnit = null, color = '#ffffff', label = '', dur = 0.36 } = {}) {
    if (this.headless) return;
    this.fx.push({
      type, // 'projectile' | 'slash' | 'ring' | 'reaction_burst' | 'heal_spark'
      uid: toUnit?.uid || fromUnit?.uid || null,
      fromUid: fromUnit?.uid || null,
      toUid: toUnit?.uid || fromUnit?.uid || null,
      color,
      label,
      t: 0,
      dur,
      life: dur,
      maxLife: dur,
    });
  }

  pushProjectile(fromUnit, toUnit, color) {
    if (this.headless) return;
    this.pushFx('projectile', { fromUnit, toUnit, color, dur: 0.28 });
  }

  showBanner(text, color = '#facc15', dur = 1.6) {
    if (this.headless) return;
    this.banner = { text, color, t: 0, dur };
  }

  getTurnDecay() {
    if (this.turnCount <= 36) return 1.0;
    return Math.max(0.35, 1.0 - (this.turnCount - 36) * 0.04);
  }

  getTurnPreview(count = 7) {
    const sims = this.allUnits
      .filter(u => u.hp > 0)
      .map(u => ({ unit: u, gauge: u.gauge, spd: this.effStat(u, 'spd') }));
    const out = [];
    if (!sims.length) return out;
    for (let step = 0; step < count; step++) {
      let bestDt = Infinity;
      for (const s of sims) {
        const dt = Math.max(0, (100 - s.gauge) / Math.max(1, s.spd));
        if (dt < bestDt) bestDt = dt;
      }
      for (const s of sims) s.gauge += s.spd * bestDt;
      sims.sort((a, b) => {
        if (Math.abs(b.gauge - a.gauge) > 0.01) return b.gauge - a.gauge;
        if (b.spd !== a.spd) return b.spd - a.spd;
        return a.unit.side === 'ally' ? -1 : 1;
      });
      const next = sims[0];
      out.push(next.unit);
      next.gauge -= 100;
    }
    return out;
  }

  checkBattleEnd() {
    if (this.living('enemy').length === 0) {
      this.finishBattle(true);
      return true;
    }
    if (this.living('ally').length === 0) {
      this.finishBattle(false);
      return true;
    }
    return false;
  }

  /**
   * Unified damage pipeline: Bram Intercept -> Shield (with Null Facet / Cataclysm Pierce) -> HP -> Hearthblood Link -> Shield-Bomb -> Kestrel/Ashara Assists.
   */
  applyDamageToUnit(
    target,
    dmg,
    mitigated,
    attacker,
    decay,
    { isWeak = false, xpMult = 0.65, isRecoil = false, minHp = 0, ignoreShield = false, shieldDmgMult = 1.0, isAssist = false, isAoE = false } = {}
  ) {
    if (!target || dmg <= 0) return { shieldAbsorbed: 0, hpDmg: 0, shieldBroken: false };

    let effDmg = dmg;
    const targetHadShieldBefore = target.shield > 0;
    const targetShieldBefore = target.shield;

    // Tower Absolute Singularity (F90+): enemy hits gain +35% true resonance
    if (attacker?.side === 'enemy' && target.side === 'ally' && !isRecoil && this.towerAffixIds.has('absolute_singularity')) {
      effDmg = Math.round(effDmg * 1.35);
    }

    // Kael Bloodtide Grit: -18% incoming damage while Bloodtide reservoir is charged
    if (!this.vanillaMode && !isRecoil && target.side === 'ally' && target.passive?.id === 'bloodtide_undertow' && (target.bloodtide || 0) > 0) {
      effDmg = Math.max(1, Math.round(effDmg * 0.82));
    }

    // Record enemy attack turn for Kestrel Zephyr Riposte Storm Surge
    if (!this.vanillaMode && !isRecoil && !isAssist && attacker?.side === 'enemy' && target.side === 'ally') {
      attacker.lastAttackedTurn = this.turnCount;
    }

    // Bram Front-Row Intercept (1x/turn): intercepts 30% of single-target enemy hit on Back-row ally & Earth-counters
    if (!this.vanillaMode && !isRecoil && !isAssist && !isAoE && attacker?.side === 'enemy' && target.side === 'ally' && target.row === 'back') {
      const bram = this._getLivingAlly('bram');
      if (bram && bram.row === 'front' && !bram.assistUsedThisTurn) {
        const intercepted = Math.round(effDmg * 0.30);
        effDmg = Math.max(1, effDmg - intercepted);
        this.applyDamageToUnit(bram, intercepted, 0, attacker, decay, { xpMult: 0.4, isAssist: true });
        this.pushFloater(bram, `GUARD -${intercepted}`, '#f59e0b');
        this._triggerAssistHit(bram, attacker, { power: 0.55, element: 'earth', label: 'INTERCEPT', prime: 'earthed' });
      }
    }

    let shieldAbsorbed = 0;
    let shieldBroken = false;
    let rawHpDmg = effDmg;

    if (!ignoreShield && target.shield > 0) {
      const hadShield = target.shield;
      // Spire Cataclysm (F75+): enemy hits pierce 20% straight past ally shields
      let pierced = 0;
      let shieldableDmg = effDmg;
      if (attacker?.side === 'enemy' && target.side === 'ally' && !isRecoil && this.towerAffixIds.has('spire_cataclysm')) {
        pierced = Math.round(effDmg * 0.20);
        shieldableDmg = Math.max(0, effDmg - pierced);
      }

      const effShieldDmgMult = this._modId() === 'cavern_echo' ? shieldDmgMult / 1.10 : shieldDmgMult;
      const effShieldDmg = Math.round(shieldableDmg * effShieldDmgMult);
      if (effShieldDmg <= target.shield) {
        shieldAbsorbed = effShieldDmg;
        target.shield -= effShieldDmg;
        rawHpDmg = pierced;
      } else {
        shieldAbsorbed = target.shield;
        target.shield = 0;
        shieldBroken = hadShield > 0;
        const usedRaw = effShieldDmgMult > 0 ? shieldAbsorbed / effShieldDmgMult : shieldAbsorbed;
        rawHpDmg = pierced + Math.max(0, Math.round(shieldableDmg - usedRaw));
      }
    }

    if (target.shield <= 0) target.shellActive = false;

    const prevHp = target.hp;
    target.hp = Math.max(minHp, target.hp - rawHpDmg);
    const hpDmg = Math.max(0, prevHp - target.hp);
    target.hitFlash = 1.0;

    // Hearthblood passive + Cinder Frontline Partner Link
    if (!isRecoil && target.side === 'ally' && effDmg > 0) {
      if (target.passive?.id === 'hearthblood') {
        target.hearthStacks = Math.min(4, target.hearthStacks + 1);
      }
      if (!this.vanillaMode && target.row === 'front' && this._hasLivingFront('cinder')) {
        for (const frontMate of this.living('ally')) {
          if (frontMate.row === 'front' && frontMate !== target) {
            frontMate.hearthStacks = Math.min(4, (frontMate.hearthStacks || 0) + 1);
          }
        }
      }
    }

    // Action XP: Attacker & Defender
    if (!isRecoil && attacker && attacker.side === 'ally' && attacker !== target) {
      const weakBonus = isWeak ? 1.25 : 1.0;
      attacker.xpLog.dmgDealt += effDmg * (xpMult + 0.08) * weakBonus * decay;
    }
    if (!isRecoil && target.side === 'ally') {
      const tauntMult = target.tauntT > 0 ? 1.30 : 1.0;
      target.xpLog.dmgTanked += (hpDmg * 0.58 + (mitigated + shieldAbsorbed) * 0.45) * tauntMult * decay;
    }

    // Mira Shield-Bomb Cross-Link: ally shield breaks -> Earth AoE explosion!
    if (!this.vanillaMode && shieldBroken && target.side === 'ally' && !isRecoil) {
      this._triggerShieldBomb(target, targetShieldBefore);
    }

    // Doran Obsidian Vengeance Pool banking + unshielded raw-HP self-heal
    if (!this.vanillaMode && !isRecoil && !isAssist && attacker?.side === 'enemy' && target.side === 'ally' && target.charId === 'doran' && target.hp > 0) {
      const noShield = !targetHadShieldBefore;
      const bank = noShield ? hpDmg : Math.round(shieldAbsorbed * 0.50 + hpDmg);
      if (bank > 0) {
        target.vengeancePool = Math.min(Math.round(target.maxHp * 1.8), (target.vengeancePool || 0) + bank);
      }
      if (noShield && hpDmg > 0) {
        const healAmt = Math.max(4, Math.round(this.effStat(target, 'def') * 0.10));
        target.hp = Math.min(target.maxHp, target.hp + healAmt);
        this.pushFloater(target, `+${healAmt} OBSIDIAN`, '#ca8a04');
      }
    }

    // Doran Front Row Aura: reflects 20% of Back-row AoE damage, banks 32% into Vengeance Pool & grants +1 FOC (1x/turn)
    if (!this.vanillaMode && !isRecoil && !isAssist && isAoE && attacker?.side === 'enemy' && target.side === 'ally' && target.row === 'back' && attacker.hp > 0) {
      const doran = this._getLivingAlly('doran');
      if (doran && doran.row === 'front') {
        const refDmg = Math.max(4, Math.round(effDmg * 0.20));
        doran.vengeancePool = Math.min(Math.round(doran.maxHp * 1.8), (doran.vengeancePool || 0) + Math.round(effDmg * 0.32));
        this.applyDamageToUnit(attacker, refDmg, 0, doran, decay, { xpMult: 0.4, isAssist: true });
        this.pushFloater(attacker, `-${refDmg} AEGIS THORN`, '#ca8a04');
        if (this.doranConduitTurn !== this.turnCount) {
          this.doranConduitTurn = this.turnCount;
          this._addFocus(1, doran, '+1 FOC CONDUIT');
        }
      }
    }

    // Kestrel Riposte Assist (1x/turn): when ANY Front, Taunting, or Shielded ally is hit by an enemy
    if (!this.vanillaMode && !isRecoil && !isAssist && attacker?.side === 'enemy' && target.side === 'ally' && attacker.hp > 0) {
      if (target.row === 'front' || target.tauntT > 0 || targetHadShieldBefore) {
        const kestrel = this._getLivingAlly('kestrel');
        if (kestrel && kestrel !== target && !kestrel.assistUsedThisTurn) {
          this._triggerAssistHit(kestrel, attacker, { power: 0.85, element: 'wind', label: 'RIPOSTE ASSIST', pushback: 16 });
          kestrel.gauge = Math.min(99, kestrel.gauge + 12);
        }
      }
    }

    // Ashara Executioner's Pursuit (1x/turn): when an ally drops an enemy below 45% HP (or <55% if Hunted!)
    if (!this.vanillaMode && !isRecoil && !isAssist && attacker?.side === 'ally' && target.side === 'enemy' && target.hp > 0) {
      const thresh = (target.huntedT || 0) > 0 ? 0.55 : 0.45;
      const prevPct = prevHp / Math.max(1, target.maxHp);
      const curPct = target.hp / Math.max(1, target.maxHp);
      if (prevPct >= thresh && curPct < thresh) {
        const ashara = this._getLivingAlly('ashara');
        if (ashara && ashara !== attacker && !ashara.assistUsedThisTurn) {
          this._triggerAssistHit(ashara, target, {
            power: 0.95,
            element: 'fire',
            label: (target.huntedT || 0) > 0 ? 'HUNTED PURSUIT' : 'EXEC PURSUIT',
            executeBonus: 0.28,
            refundFocusOnKill: true,
          });
        }
      }
    }

    if (prevHp > 0 && target.hp <= 0) {
      this._onUnitDefeated(target);
    }

    return { shieldAbsorbed, hpDmg, shieldBroken };
  }

  /**
   * Fires Thematic Guardian / Boss mechanics on the mechanic host's turn start.
   */
  _triggerTurnStartMechanic(actor) {
    const mech = this.squadDef?.mechanic;
    if (!mech || !this._isMechanicHost(actor) || actor.hp <= 0) return;
    const mechLabel = this.squadDef.mechanicName || mech;

    if (mech === 'stone_shell' && actor.turnsTaken % 2 === 1) {
      const amt = Math.round(actor.maxHp * SHELL_PCT);
      actor.shield = Math.min(actor.maxHp, actor.shield + amt);
      actor.shellActive = true;
      this.pushFloater(actor, `${mechLabel.toUpperCase()} +${amt}`, '#f59e0b', true);
      this.pushFx('ring', { toUnit: actor, color: '#f59e0b', label: 'SHELL', dur: 0.48 });
      this.addLog(`${actor.name} activates ${mechLabel} (+${amt} Shield)!`);
      if (!this.headless) sfx.shield();
    } else if (mech === 'tide_mend' && actor.turnsTaken % 2 === 0) {
      const wounded = this.living('enemy').filter(f => f.hp < f.maxHp);
      const lowestOnly = this.squadDef.mendTarget === 'lowest';
      const mendPct = lowestOnly ? MEND_LOWEST_PCT : MEND_ALL_PCT;
      const targets = lowestOnly
        ? wounded.sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp).slice(0, 1)
        : wounded;
      let healedAny = false;
      for (const f of targets) {
        const amt = Math.max(8, Math.round(f.maxHp * mendPct));
        f.hp = Math.min(f.maxHp, f.hp + amt);
        this.pushFloater(f, `+${amt} MEND`, '#38bdf8');
        this.pushFx('heal_spark', { fromUnit: actor, toUnit: f, color: '#38bdf8', dur: 0.42 });
        healedAny = true;
      }
      if (healedAny) {
        this.addLog(`${actor.name} pulses ${mechLabel}, healing ${lowestOnly ? targets[0].name : 'its squad'}!`);
        sfx.heal();
      }
    } else if (mech === 'gale_tempo' && actor.turnsTaken % 2 === 0) {
      for (const f of this.living('enemy')) {
        if (f === actor) continue;
        f.gauge = Math.min(99, f.gauge + 18);
        this.pushFloater(f, '+18% TEMPO', '#34d399');
        this.pushFx('ring', { fromUnit: actor, toUnit: f, color: '#34d399', dur: 0.36 });
      }
      this.pushFloater(actor, mechLabel.toUpperCase(), '#34d399', true);
      this.addLog(`${actor.name} triggers ${mechLabel} (+18% Turn Gauge to allies)!`);
    } else if (mech === 'prism_shift' && actor.turnsTaken % 2 === 0) {
      const cycle = actor.initialElement === 'prism' ? SHIFT_PRISM_CYCLE : SHIFT_CORE_CYCLE;
      const curIdx = cycle.indexOf(actor.element);
      const nextEl = cycle[(curIdx + 1) % cycle.length];
      actor.element = nextEl;
      const elDef = ELEMENTS[nextEl] || ELEMENTS.prism;
      this.pushFloater(actor, `SHIFT → ${elDef.name.toUpperCase()}`, elDef.color, true);
      this.pushFx('ring', { toUnit: actor, color: elDef.color, label: elDef.name.toUpperCase(), dur: 0.52 });
      this.showBanner(`${actor.name} (${mechLabel}) shifts to ${elDef.name}!`, elDef.color);
      this.addLog(`${actor.name} shifts element to ${elDef.name}!`);
      sfx.shield();
    } else if (mech === 'mirror_counter' && actor.turnsTaken % 2 === 0) {
      actor.mirrorActive = true;
      this.pushFloater(actor, 'Mirror Ward!', '#e879f9', true);
      this.pushFx('ring', { toUnit: actor, color: '#e879f9', label: 'MIRROR', dur: 0.50 });
      this.showBanner(`Mirror Ward! ${actor.name} counters single-target hits — use AoE, Break/Pierce, or Cleanse!`, '#e879f9');
      this.addLog(`${actor.name} raises Mirror Ward!`);
      sfx.shield();
    } else if (mech === 'focus_siphon') {
      const livingAllies = this.living('ally');
      if (livingAllies.length) {
        const heroWithUnitFocus = [...livingAllies]
          .filter(a => (a.focus || 0) >= 1)
          .sort((a, b) => (b.focus || 0) - (a.focus || 0))[0];
        if (heroWithUnitFocus) {
          heroWithUnitFocus.focus = Math.max(0, heroWithUnitFocus.focus - 1);
          actor.siphonStacks = Math.min(SIPHON_MAX_STACKS, (actor.siphonStacks || 0) + 1);
          this.pushFloater(heroWithUnitFocus, 'SIPHON -1F', '#a855f7', true);
          this.pushFloater(actor, `SIPHON ×${actor.siphonStacks}`, '#a855f7');
          this.pushFx('projectile', { fromUnit: heroWithUnitFocus, toUnit: actor, color: '#a855f7', label: 'SIPHON', dur: 0.42 });
          this.addLog(`${actor.name} siphons 1 Focus from ${heroWithUnitFocus.name} (${actor.siphonStacks}/${SIPHON_MAX_STACKS} stacks, +${actor.siphonStacks * 12}% ATK)!`);
          sfx.shield();
        } else if (this.focus >= 1) {
          const targetHero = [...livingAllies].sort((a, b) => (b.gauge || 0) - (a.gauge || 0))[0];
          this.focus = Math.max(0, this.focus - 1);
          actor.siphonStacks = Math.min(SIPHON_MAX_STACKS, (actor.siphonStacks || 0) + 1);
          this.pushFloater(targetHero, 'SIPHON -1F', '#a855f7', true);
          this.pushFloater(actor, `SIPHON ×${actor.siphonStacks}`, '#a855f7');
          this.pushFx('projectile', { fromUnit: targetHero, toUnit: actor, color: '#a855f7', label: 'SIPHON', dur: 0.42 });
          this.addLog(`${actor.name} siphons 1 Focus (${actor.siphonStacks}/${SIPHON_MAX_STACKS} stacks, +${actor.siphonStacks * 12}% ATK)!`);
          sfx.shield();
        }
      }
    }
  }

  advanceToNextTurn() {
    if (this.checkBattleEnd()) return;

    const alive = this.allUnits.filter(u => u.hp > 0);
    let minDt = Infinity;
    for (const u of alive) {
      const spd = this.effStat(u, 'spd');
      const dt = Math.max(0, (100 - u.gauge) / Math.max(1, spd));
      if (dt < minDt) minDt = dt;
    }
    for (const u of alive) {
      u.gauge += this.effStat(u, 'spd') * minDt;
    }

    alive.sort((a, b) => {
      if (Math.abs(b.gauge - a.gauge) > 0.01) return b.gauge - a.gauge;
      if (this.effStat(b, 'spd') !== this.effStat(a, 'spd')) return this.effStat(b, 'spd') - this.effStat(a, 'spd');
      return a.side === 'ally' ? -1 : 1;
    });

    const actor = alive[0];
    actor.gauge = Math.max(0, actor.gauge - 100); // knockback taken during this turn can push it below 0
    this.activeUnit = actor;
    this.turnCount += 1;
    actor.turnsTaken += 1;

    // Hybrid per-turn resets
    actor.assistUsedThisTurn = false;
    actor.shieldBombUsedThisTurn = false;
    actor.pushbacksSinceTurn = 0;
    actor.staggered = false;
    if (!this.vanillaMode) {
      if (actor.side === 'ally') {
        if (actor.charId === 'zephyra' && this.exposedBackRowT > 0) {
          this.exposedBackRowT -= 1;
        }
        if (actor.charId === 'zeph' && this.mirageVeilT > 0) {
          this.mirageVeilT -= 1;
        }
      } else if (actor.side === 'enemy') {
        if ((actor.eclipseT || 0) > 0) {
          actor.eclipseT -= 1;
          if (actor.eclipseT <= 0) actor.eclipseAmp = 0;
        }
        if ((actor.huntedT || 0) > 0) {
          actor.huntedT -= 1;
        }
      }
    }
    this._announceEnrage();

    // Tick Burn DoT at start of turn
    if (actor.debuffs.burnT > 0 && actor.hp > 0) {
      let burnMult = this._modId() === 'kindle_updraft' ? 1.15 : 1.0;
      if (!this.vanillaMode && actor.side === 'enemy') {
        const pyra = this._getLivingAlly('pyra');
        if (pyra) burnMult *= 1.35 + (pyra.reactionPct || 0) * 0.22;
        if ((actor.eclipseT || 0) > 0) burnMult *= 1 + (actor.eclipseAmp || 0.18);
      }
      const burnDmg = Math.max(3, Math.round(actor.debuffs.burn * burnMult));
      const burnAttacker = actor.debuffs.burnSourceUid
        ? this.allUnits.find(u => u.uid === actor.debuffs.burnSourceUid)
        : null;
      this.applyDamageToUnit(actor, burnDmg, 0, burnAttacker, this.getTurnDecay(), { xpMult: 0.65 });
      this.pushFloater(actor, `-${burnDmg} BURN`, '#fb923c');
      this.pushFx('ring', { toUnit: actor, color: '#fb923c', label: 'BURN', dur: 0.35 });
      actor.debuffs.burnT -= 1;
      if (actor.debuffs.burnT <= 0) {
        actor.debuffs.burn = 0;
        actor.debuffs.burnSourceUid = null;
      }
      if (actor.hp <= 0) {
        this.addLog(`${actor.name} fell to Burn!`);
        if (this.checkBattleEnd()) return;
        this.advanceToNextTurn();
        return;
      }
    }

    // Stun check: stunned unit loses its turn cleanly (Absolute Singularity enemies are immune)
    if (actor.stunT > 0 && actor.side === 'enemy' && this._hasTowerAffix('absolute_singularity')) {
      actor.stunT = 0;
    }
    if (actor.stunT > 0 && actor.hp > 0) {
      actor.stunT -= 1;
      actor.charging = false;
      this.pushFloater(actor, 'STUNNED!', '#facc15', true);
      this.pushFx('ring', { toUnit: actor, color: '#facc15', label: 'STUN', dur: 0.4 });
      this.addLog(`${actor.name} is Stunned and skips their turn!`);
      this.finishActorTurn(actor, this.getTurnDecay(), {});
      this.phase = 'animating';
      this.busyTimer = 0.48;
      this.pendingNextTurn = true;
      return;
    }

    // Ally Harmonic Balance passive (+1 Focus every 2nd turn)
    if (actor.side === 'ally' && actor.passive?.id === 'harmonic' && actor.turnsTaken % 2 === 0) {
      const gain = Math.max(1, Math.round(passiveVal(actor) || 1));
      const added = this._addFocus(gain, actor, `+${gain} FOCUS`);
      if (added > 0) {
        actor.xpLog.tactics += 14 * this.getTurnDecay();
      }
    }

    if (actor.side === 'ally') {
      this.planEnemyIntents(false);
      this.phase = 'player_pick';
      this.selectedSkillId = actor.skills.find(sid => this.canUseSkill(actor, sid)) || null;
    } else {
      this._triggerTurnStartMechanic(actor);
      this.phase = 'animating';
      this.busyTimer = 0.55;
      this.pendingEnemyAction = true;
    }
  }

  selectSkill(skillId) {
    if (this.phase !== 'player_pick' || !this.activeUnit) return false;
    const sk = SKILLS[skillId];
    if (!sk) return false;
    if (!this.canUseSkill(this.activeUnit, skillId)) {
      const cd = this.activeUnit.skillCooldowns?.[skillId] || 0;
      if (cd > 0) {
        this.pushFloater(this.activeUnit, `CD ${cd}t`, '#94a3b8');
        this.addLog(`${sk.name} is on cooldown (${cd} turn${cd > 1 ? 's' : ''} left).`);
      }
      sfx.tap();
      return false;
    }
    this.selectedSkillId = skillId;
    sfx.tap();
    return true;
  }

  executeFallbackFocus() {
    if (this.phase !== 'player_pick' || !this.activeUnit || this.activeUnit.side !== 'ally') return false;
    const actor = this.activeUnit;
    const decay = this.getTurnDecay();

    const added = this._addFocus(1, null, '');
    const shieldAmt = Math.round(actor.maxHp * 0.15 * (1 + (actor.shieldPct || 0)));
    const prevShield = actor.shield;
    actor.shield = Math.min(actor.maxHp, actor.shield + shieldAmt);
    const actualShield = Math.max(0, actor.shield - prevShield);

    if (added > 0) actor.xpLog.tactics += 12 * decay;
    if (actualShield > 0) actor.xpLog.healed += actualShield * 0.5 * decay;
    if (!this.vanillaMode && actor.charId === 'bram' && shieldAmt > 0) {
      this._shareBramShield(actor, shieldAmt, 0.25);
    }

    this.pushFloater(actor, `+1 FOC / +${shieldAmt} SHD`, '#facc15');
    this.pushFx('ring', { fromUnit: actor, toUnit: actor, color: '#facc15', label: 'BRACE', dur: 0.4 });
    this.addLog(`${actor.name} braces (+1 Focus, +${shieldAmt} Shield)!`);
    sfx.shield();

    this.finishActorTurn(actor, decay, {});
    this.phase = 'animating';
    this.busyTimer = 0.55;
    this.pendingNextTurn = true;
    return true;
  }

  getValidTargets(actor, skillId) {
    const sk = SKILLS[skillId];
    if (!sk) return [];
    const foes = this.living(actor.side === 'ally' ? 'enemy' : 'ally');
    const friends = this.living(actor.side);

    if (sk.targetType === 'self') return [actor];
    if (sk.targetType === 'ally_single' || sk.targetType === 'ally_all') return friends;

    const taunters = foes.filter(f => f.tauntT > 0);
    if (sk.targetType === 'enemy_melee' || sk.targetType === 'enemy_pierce') {
      // Zephyra Back-Row Expose: ally Melee & Pierce can reach Back Row directly!
      if (!this.vanillaMode && actor.side === 'ally' && this.exposedBackRowT > 0) {
        return taunters.length ? taunters : foes;
      }
      const frontFoes = foes.filter(f => f.row === 'front');
      if (frontFoes.length > 0) {
        const frontTaunt = frontFoes.filter(f => f.tauntT > 0);
        return frontTaunt.length ? frontTaunt : frontFoes;
      }
      return taunters.length ? taunters : foes;
    }
    if (sk.targetType === 'enemy_single') {
      return taunters.length ? taunters : foes;
    }
    if (sk.targetType === 'enemy_row' || sk.targetType === 'enemy_all') {
      return foes;
    }
    return foes;
  }

  resolveAffectedTargets(actor, skillId, primaryTarget) {
    const sk = SKILLS[skillId];
    if (!sk) return [];
    const foes = this.living(actor.side === 'ally' ? 'enemy' : 'ally');
    const friends = this.living(actor.side);

    if (sk.targetType === 'self') return [actor];
    if (sk.targetType === 'ally_all') return friends;
    if (sk.targetType === 'ally_single') return [primaryTarget];
    if (sk.targetType === 'enemy_all') return foes;
    if (sk.targetType === 'enemy_row') {
      return foes.filter(f => f.row === primaryTarget.row);
    }
    if (sk.targetType === 'enemy_pierce') {
      const list = [primaryTarget];
      if (primaryTarget.row === 'front') {
        const backFoes = foes.filter(f => f.row === 'back');
        if (backFoes.length > 0) {
          const behind = backFoes[Math.min(primaryTarget.slot, backFoes.length - 1)];
          list.push(behind);
        }
      }
      return list;
    }
    return [primaryTarget];
  }

  executePlayerAction(targetUnit) {
    if (this.phase !== 'player_pick' || !this.activeUnit || !this.selectedSkillId) return false;
    const sk = SKILLS[this.selectedSkillId];
    if (!sk || !this.canUseSkill(this.activeUnit, this.selectedSkillId)) return false;

    const valid = this.getValidTargets(this.activeUnit, this.selectedSkillId);
    let primary = targetUnit;
    if (sk.targetType === 'self') primary = this.activeUnit;
    else if (sk.targetType === 'ally_all') primary = this.activeUnit;
    else if (sk.targetType === 'enemy_all') primary = valid[0];

    if (!primary || !valid.includes(primary)) return false;

    this.performSkill(this.activeUnit, this.selectedSkillId, primary);
    this.phase = 'animating';
    this.busyTimer = 0.62;
    this.pendingNextTurn = true;
    return true;
  }

  executeSkill(skillId, targetUnit) {
    if (this.phase !== 'player_pick' || !this.activeUnit || !skillId) return false;
    if (!this.canUseSkill(this.activeUnit, skillId)) return false;
    this.selectedSkillId = skillId;
    return this.executePlayerAction(targetUnit);
  }

  _pickAutoAction(actor) {
    return this.chooseAutoAction(actor);
  }

  /**
   * Smart tactical decision maker for Auto-Battle respecting Hero AI Stances:
   * 'balanced' | 'aggressive' | 'conserve' | 'support'
   */
  chooseAutoAction(actor) {
    if (!actor || actor.hp <= 0) return { fallback: true };
    const usableSkills = (actor.skills || []).filter(sid => this.canUseSkill(actor, sid) && SKILLS[sid]);
    if (!usableSkills.length) return { fallback: true };

    const allies = this.living('ally');
    const enemies = this.living('enemy');
    if (!enemies.length) return { fallback: true };

    const stance = actor.aiStance || 'balanced';

    const candidateTargetsFor = (sid) => {
      const sk = SKILLS[sid];
      const valid = this.getValidTargets(actor, sid);
      if (!valid.length) return [];
      if (sk.targetType === 'self' || sk.targetType === 'ally_all') return [actor];
      if (sk.targetType === 'enemy_all') return [valid[0]];
      if (sk.targetType === 'enemy_row') {
        const seenRows = new Set();
        const reps = [];
        for (const u of valid) {
          if (!seenRows.has(u.row)) {
            seenRows.add(u.row);
            reps.push(u);
          }
        }
        return reps;
      }
      return valid;
    };

    const offensiveIds = usableSkills.filter(sid => (SKILLS[sid].power || 0) > 0);

    // 1. PRIORITY: Interrupt any charging boss / Overdrive host immediately!
    const chargingBoss = enemies.find(e => e.charging);
    if (chargingBoss && offensiveIds.length) {
      const isOverdriveTarget = this.squadDef?.mechanic === 'telegraphed_overdrive' && this._isMechanicHost(chargingBoss);
      let bestBreak = null;
      let bestBreakScore = -Infinity;
      for (const sid of offensiveIds) {
        const sk = SKILLS[sid];
        const stab = sk.element === actor.element ? 1.15 : 1.0;
        for (const cand of candidateTargetsFor(sid)) {
          const affected = this.resolveAffectedTargets(actor, sid, cand);
          if (!affected.includes(chargingBoss)) continue;
          const elMult = getElementMultiplier(sk.element, chargingBoss.element);
          const rx = resolveReaction(chargingBoss.prime, sk.element);
          const canInterrupt = isOverdriveTarget
            ? this._isOverdriveInterrupt(sk, actor, rx)
            : (chargingBoss.element === 'prism' ? !!rx : (elMult > 1.0 || !!rx));
          if (!canInterrupt) continue;

          const score =
            200 +
            (rx ? 60 : 0) +
            (isOverdriveTarget && ((sk.pushback || 0) > 0 || sk.stun || sk.breakShell || isShellBreaker(sk)) ? 50 : 0) +
            elMult * 25 +
            (sk.power || 1) * stab * 20 +
            (affected.length - 1) * 12 -
            (sk.cost || 0) * 6;
          if (score > bestBreakScore) {
            bestBreakScore = score;
            bestBreak = { skillId: sid, target: cand };
          }
        }
      }
      if (bestBreak) return bestBreak;
    }

    // 2. PRIORITY: Heal wounded allies (thresholds tuned by Hero AI Stance!)
    const sortedAllies = [...allies].sort((a, b) => (a.hp / Math.max(1, a.maxHp)) - (b.hp / Math.max(1, b.maxHp)));
    const lowestAlly = sortedAllies[0];
    const lowestPct = lowestAlly ? lowestAlly.hp / Math.max(1, lowestAlly.maxHp) : 1;

    const singleHealThreshold = stance === 'support' ? 0.74 : stance === 'aggressive' ? 0.32 : 0.55;
    const aoeHealThreshold = stance === 'support' ? 0.82 : stance === 'aggressive' ? 0.42 : 0.70;
    const woundedAoe = allies.filter(a => a.hp / Math.max(1, a.maxHp) < aoeHealThreshold).length;

    const aoeHealIds = usableSkills
      .filter(sid => (SKILLS[sid].healAllScale || 0) > 0)
      .sort((a, b) => (SKILLS[b].healAllScale || 0) - (SKILLS[a].healAllScale || 0));
    const singleHealIds = usableSkills
      .filter(sid => (SKILLS[sid].healScale || 0) > 0)
      .sort((a, b) => (SKILLS[b].healScale || 0) - (SKILLS[a].healScale || 0));

    if (woundedAoe >= 2 && aoeHealIds.length) {
      const strongAoe = aoeHealIds.find(sid => (SKILLS[sid].healAllScale || 0) >= 0.14);
      if (strongAoe && (lowestPct >= 0.30 || !singleHealIds.length)) {
        return { skillId: strongAoe, target: actor };
      }
    }
    if (lowestPct < singleHealThreshold) {
      if (singleHealIds.length && lowestAlly) {
        return { skillId: singleHealIds[0], target: lowestAlly };
      }
      if (aoeHealIds.length) {
        return { skillId: aoeHealIds[0], target: actor };
      }
    }

    // Support stance proactive Cleanse if an ally has Burn or debuffs
    if (stance === 'support') {
      const debuffedAlly = allies.find(a => a.debuffs.burnT > 0 || a.debuffs.atkT > 0 || a.debuffs.defT > 0);
      if (debuffedAlly) {
        const cleanseId = usableSkills.find(sid => SKILLS[sid].cleanse);
        if (cleanseId) {
          const sk = SKILLS[cleanseId];
          return { skillId: cleanseId, target: sk.targetType === 'ally_single' ? debuffedAlly : actor };
        }
      }
    }

    // 2.5 PRIORITY (Strong Hybrid): Signature Engines, Reworked Roles & Apex Finishers
    if (!this.vanillaMode) {
      let teamApexCost = 0;
      for (const a of allies) {
        for (const sid of (a.skills || [])) {
          const c = SKILLS[sid]?.cost || 0;
          if (c >= 5 && c <= this.maxFocus && !(a.skillCooldowns?.[sid] > 1)) {
            if (c > teamApexCost) teamApexCost = c;
          }
        }
      }
      const hasHighUltCarry = teamApexCost >= 5;
      const bankForApex = hasHighUltCarry && this.focus >= teamApexCost - 2 && this.focus < teamApexCost && stance !== 'aggressive';

      if (usableSkills.includes('sig_harmonic_reservoir') && (this.focus < this.maxFocus || isSignatureSurgeActive(this, actor, 'sig_harmonic_reservoir'))) {
        const bestAlly = [...allies]
          .filter(a => a !== actor)
          .sort((a, b) => {
            const aUlt = (a.skills || []).some(sid => (SKILLS[sid]?.cost || 0) >= 5 && (SKILLS[sid]?.cost || 0) <= this.maxFocus) ? 1 : 0;
            const bUlt = (b.skills || []).some(sid => (SKILLS[sid]?.cost || 0) >= 5 && (SKILLS[sid]?.cost || 0) <= this.maxFocus) ? 1 : 0;
            if (bUlt !== aUlt) return bUlt - aUlt;
            return (this.effStat(b, 'atk') * (1 - (b.gauge || 0) / 140)) - (this.effStat(a, 'atk') * (1 - (a.gauge || 0) / 140));
          })[0] || actor;
        return { skillId: 'sig_harmonic_reservoir', target: bestAlly };
      }
      if (usableSkills.includes('sig_gale_conduit') && (this.mirageVeilT <= 0 || this.focus < this.maxFocus || lowestPct < 0.85 || allies.filter(a => (a.buffs?.spdT || 0) <= 0).length >= 2)) {
        return { skillId: 'sig_gale_conduit', target: actor };
      }
      if (usableSkills.includes('sig_wellspring_tide') && (lowestPct < 0.86 || this.focus < this.maxFocus || isSignatureSurgeActive(this, actor, 'sig_wellspring_tide') || allies.some(a => a.debuffs.burnT > 0 || a.debuffs.defT > 0 || a.debuffs.atkT > 0))) {
        return { skillId: 'sig_wellspring_tide', target: actor };
      }
      if (usableSkills.includes('sig_fortress_oath') && (actor.tauntT <= 0 || actor.shield < actor.maxHp * 0.35 || this.focus < this.maxFocus)) {
        return { skillId: 'sig_fortress_oath', target: actor };
      }
      if (usableSkills.includes('sig_crystal_loom') && stance !== 'conserve') {
        const loomSurged = isSignatureSurgeActive(this, actor, 'sig_crystal_loom');
        const unshieldedCount = allies.filter(a => a.charId !== 'doran' && a.shield < a.maxHp * 0.12).length;
        if (loomSurged || (unshieldedCount >= 2 && this.focus >= 2 && !bankForApex)) {
          return { skillId: 'sig_crystal_loom', target: actor };
        }
      }

      // Immediate 5-7F Apex Signature Execution when Focus is ready!
      if (usableSkills.includes('sig_prismatic_singularity')) {
        return { skillId: 'sig_prismatic_singularity', target: enemies[0] };
      }
      if (usableSkills.includes('sig_caldera_supernova')) {
        return { skillId: 'sig_caldera_supernova', target: enemies[0] };
      }
      if (usableSkills.includes('sig_abyssal_cataclysm')) {
        return { skillId: 'sig_abyssal_cataclysm', target: enemies[0] };
      }
      if (usableSkills.includes('sig_worldbreaker_bastion')) {
        if (isSignatureSurgeActive(this, actor, 'sig_worldbreaker_bastion') || actor.tauntT <= 0 || actor.hp / actor.maxHp < 0.72) {
          return { skillId: 'sig_worldbreaker_bastion', target: enemies[0] };
        }
      }
      if (usableSkills.includes('sig_aegis_sunder') && (teamApexCost <= 5 || this.focus >= teamApexCost)) {
        const valid = this.getValidTargets(actor, 'sig_aegis_sunder');
        const bestT = [...valid].sort((a, b) => (b.isBoss || b.isGuardian ? 1 : 0) - (a.isBoss || a.isGuardian ? 1 : 0) || b.shield - a.shield || b.hp - a.hp)[0];
        if (bestT) return { skillId: 'sig_aegis_sunder', target: bestT };
      }
      if (usableSkills.includes('sig_ashen_guillotine') && (teamApexCost <= 5 || this.focus >= teamApexCost)) {
        const valid = this.getValidTargets(actor, 'sig_ashen_guillotine');
        const bestT = [...valid].sort((a, b) => {
          const aExec = (a.hp / Math.max(1, a.maxHp) < (a.isBoss || a.isGuardian || a.huntedT > 0 ? 0.58 : 0.45)) ? 1 : 0;
          const bExec = (b.hp / Math.max(1, b.maxHp) < (b.isBoss || b.isGuardian || b.huntedT > 0 ? 0.58 : 0.45)) ? 1 : 0;
          if (bExec !== aExec) return bExec - aExec;
          return (a.hp / Math.max(1, a.maxHp)) - (b.hp / Math.max(1, b.maxHp));
        })[0];
        if (bestT) return { skillId: 'sig_ashen_guillotine', target: bestT };
      }
      if (usableSkills.includes('sig_absolute_zero') && (teamApexCost <= 5 || this.focus >= teamApexCost)) {
        return { skillId: 'sig_absolute_zero', target: enemies[0] };
      }
      if (usableSkills.includes('sig_tempest_barrage') && (teamApexCost <= 5 || this.focus >= teamApexCost)) {
        return { skillId: 'sig_tempest_barrage', target: enemies[0] };
      }
      if (usableSkills.includes('sig_zephyr_riposte_storm') && (teamApexCost <= 5 || this.focus >= teamApexCost)) {
        const valid = this.getValidTargets(actor, 'sig_zephyr_riposte_storm');
        const bestT = [...valid].sort((a, b) => (b.gauge || 0) - (a.gauge || 0))[0];
        if (bestT) return { skillId: 'sig_zephyr_riposte_storm', target: bestT };
      }

      // 2-3F Setup & Bruiser Signatures (yield when banking 1-2 FOC for a teammate's 5-7F Apex!)
      if (!bankForApex) {
        if (actor.charId === 'cinder' && usableSkills.includes('sig_crucible_vow')) {
          const frontHurt = allies.some(a => a.row === 'front' && a.hp / Math.max(1, a.maxHp) < 0.84);
          if (frontHurt || isSignatureSurgeActive(this, actor, 'sig_crucible_vow')) {
            const valid = this.getValidTargets(actor, 'sig_crucible_vow');
            if (valid.length) return { skillId: 'sig_crucible_vow', target: valid[0] };
          }
        }
        if (actor.charId === 'nyx' && usableSkills.includes('sig_event_horizon')) {
          const unmarked = enemies.filter(e => !(e.eclipseT > 0)).length;
          const hasStealable = enemies.some(e => e.shield > 0 || e.buffs?.atkT > 0 || e.buffs?.defT > 0 || e.buffs?.spdT > 0);
          if (hasStealable || unmarked >= Math.min(2, enemies.length)) {
            return { skillId: 'sig_event_horizon', target: enemies[0] };
          }
        }
        if (actor.charId === 'pyra' && usableSkills.includes('sig_pyroclasm_nova')) {
          const burningCnt = enemies.filter(e => (e.debuffs?.burnT || 0) > 0).length;
          if (burningCnt < enemies.length || isSignatureSurgeActive(this, actor, 'sig_pyroclasm_nova')) {
            return { skillId: 'sig_pyroclasm_nova', target: enemies[0] };
          }
        }
        if (actor.charId === 'kael' && usableSkills.includes('sig_undertow_spear')) {
          const valid = this.getValidTargets(actor, 'sig_undertow_spear');
          const bestT = [...valid].sort((a, b) => (b.prime === 'soaked' ? 1 : 0) - (a.prime === 'soaked' ? 1 : 0) || b.atk - a.atk)[0];
          if (bestT) return { skillId: 'sig_undertow_spear', target: bestT };
        }
      }
    }

    // 3. PRIORITY: Helpful Shield / Buff
    const frontAllies = allies.filter(a => a.row === 'front');
    const vulnerableFront = frontAllies
      .filter(a => a.charId !== 'doran' && a.hp / Math.max(1, a.maxHp) < (stance === 'support' ? 0.85 : 0.65) && a.shield < a.maxHp * 0.14)
      .sort((a, b) => (a.hp / Math.max(1, a.maxHp)) - (b.hp / Math.max(1, b.maxHp)))[0];

    const shieldFocusMin = stance === 'support' ? 1 : stance === 'conserve' ? 4 : 2;
    const allowDefensiveUtility = stance !== 'aggressive' || (!!chargingBoss && lowestPct < 0.48);

    if (allowDefensiveUtility && this.focus >= shieldFocusMin) {
      const aoeShieldId = usableSkills.find(sid => (SKILLS[sid].shieldAllScale || 0) > 0);
      if (aoeShieldId) {
        const unshieldedCount = allies.filter(a => a.charId !== 'doran' && a.shield < a.maxHp * 0.10).length;
        if ((chargingBoss && unshieldedCount >= 2) || (vulnerableFront && unshieldedCount >= 2) || (stance === 'support' && unshieldedCount >= Math.min(3, allies.length))) {
          return { skillId: aoeShieldId, target: actor };
        }
      }

      const selfShieldId = usableSkills.find(sid => SKILLS[sid].targetType === 'self' && (SKILLS[sid].shieldScale || 0) > 0);
      // No-Shield Doran avoids self-shielding when healthy unless facing a charging boss
      const doranSkipSelfShield = !this.vanillaMode && actor.charId === 'doran' && !chargingBoss && actor.hp / Math.max(1, actor.maxHp) > 0.42;
      if (selfShieldId && !doranSkipSelfShield && actor.row === 'front' && actor.shield < actor.maxHp * 0.12 && (actor.tauntT <= 0 || actor.hp / Math.max(1, actor.maxHp) < 0.72 || !!chargingBoss)) {
        return { skillId: selfShieldId, target: actor };
      }

      const singleShieldId = usableSkills.find(sid => SKILLS[sid].targetType === 'ally_single' && (SKILLS[sid].shieldScale || 0) > 0);
      if (singleShieldId && vulnerableFront) {
        return { skillId: singleShieldId, target: vulnerableFront };
      }

      const buffFocusMin = stance === 'support' ? 1 : 3;
      if (this.focus >= buffFocusMin && (enemies.length >= 2 || enemies.some(e => e.isBoss || e.isGuardian))) {
        const teamBuffId = usableSkills.find(sid => {
          const sk = SKILLS[sid];
          if (sk.targetType !== 'ally_all' || !sk.buff) return false;
          const tKey = `${sk.buff.stat}T`;
          return allies.filter(a => (a.buffs?.[tKey] || 0) <= 0).length >= Math.min(2, allies.length);
        });
        if (teamBuffId) {
          return { skillId: teamBuffId, target: actor };
        }
      }
    }

    // 4. PRIORITY: Score offensive skills across all valid targets
    let bestAction = null;
    let bestScore = -Infinity;

    // Threat = how much ATK leaves the field per point of HP removed: fragile glass cannons first, walls last
    const threatOf = (t) => this.effStat(t, 'atk') / Math.max(1, t.hp);
    const avgThreat = enemies.reduce((sum, e) => sum + threatOf(e), 0) / enemies.length || 1;
    const isHealer = (t) => t.skills.some(id => (SKILLS[id]?.healScale || 0) > 0 || (SKILLS[id]?.healAllScale || 0) > 0);

    // Keep enough Focus for a heal when someone is hurting and a healer is about to need it
    const healCosts = lowestPct < 0.55
      ? allies.flatMap(a => (a.skills || [])
        .filter(sid => ((SKILLS[sid]?.healScale || 0) > 0 || (SKILLS[sid]?.healAllScale || 0) > 0) && !(a.skillCooldowns?.[sid] > 1))
        .map(sid => SKILLS[sid].cost || 0)
        .filter(cost => cost > 0)) // free mends need no reserve
      : [];
    const healReserve = healCosts.length ? Math.min(...healCosts) : 0;

    // While a Shell is up, leave Focus for the teammate whose skill shatters it
    const breakerCosts = enemies.some(e => e.shellActive && e.shield > 0)
      ? allies.filter(a => a !== actor).flatMap(a => (a.skills || [])
        .filter(sid => SKILLS[sid] && isShellBreaker(SKILLS[sid]) && !(a.skillCooldowns?.[sid] > 1))
        .map(sid => SKILLS[sid].cost || 0))
      : [];
    const breakerReserve = breakerCosts.length ? Math.min(...breakerCosts) : 0;

    // Hybrid Focus Banking: if a living teammate carries a 5-7 FOC Ultimate reachable within maxFocus,
    // prefer banking Focus when we are within 2 FOC of unleashing it!
    let targetUltCost = 0;
    if (!this.vanillaMode) {
      for (const a of allies) {
        for (const sid of (a.skills || [])) {
          const c = SKILLS[sid]?.cost || 0;
          if (c >= 5 && c <= this.maxFocus && !(a.skillCooldowns?.[sid] > 1)) {
            if (c > targetUltCost) targetUltCost = c;
          }
        }
      }
    }
    const shouldBankForUlt = !this.vanillaMode && targetUltCost >= 5 && this.focus >= targetUltCost - 2 && this.focus < targetUltCost && stance !== 'aggressive';
    const squadShieldTotal = !this.vanillaMode ? allies.reduce((s, a) => s + (a.shield || 0), 0) : 0;

    for (const sid of offensiveIds) {
      const sk = SKILLS[sid];
      const stab = sk.element === actor.element ? 1.15 : 1.0;
      const atkVal = (!this.vanillaMode && sk.defScale > 0) ? this.effStat(actor, 'def') : this.effStat(actor, 'atk');
      const effPower = (!this.vanillaMode && sk.defScale > 0) ? sk.defScale : sk.power;
      const cost = sk.cost || 0;
      const isUlt = cost >= 5;

      for (const cand of candidateTargetsFor(sid)) {
        const affected = this.resolveAffectedTargets(actor, sid, cand);
        if (!affected.length) continue;

        const isSurged = !this.vanillaMode && sk.isSignature && isSignatureSurgeActive(this, actor, sid, cand);
        let score = 0;
        let anyReaction = false;
        let anyKill = false;

        affected.forEach((t, idx) => {
          const pierceFalloff = sk.targetType === 'enemy_pierce' && idx > 0 ? 0.72 : 1.0;
          let ignoreDef = sk.ignoreDef || 0;
          if (sid === 'sig_aegis_sunder' && isSurged) ignoreDef = Math.max(ignoreDef, 0.68);
          const defVal = this.effStat(t, 'def') * Math.max(0.15, 1 - ignoreDef);
          const elMult = getElementMultiplier(sk.element, t.element);
          const rx = sk.preservePrimes ? null : resolveReaction(t.prime, sk.element);
          let dmgMult = elMult;

          const isBossT = !!(t.isBoss || t.isGuardian);
          const execThresh = isBossT ? 0.55 : ((t.huntedT || 0) > 0 ? 0.55 : 0.40);
          if (sk.executeBonus && t.hp / Math.max(1, t.maxHp) < execThresh) {
            dmgMult *= 1 + sk.executeBonus;
          }
          if (actor.passive?.id === 'final_ember' && t.hp / Math.max(1, t.maxHp) < (isBossT ? 0.55 : ((t.huntedT || 0) > 0 ? 0.55 : 0.50))) {
            dmgMult *= 1 + passiveVal(actor);
          }
          if ((actor.passive?.id === 'null_facet' || actor.passive?.id === 'eclipse_weave') && t.shield > 0) {
            dmgMult *= 1 + passiveVal(actor) * 0.5;
          }
          if (!this.vanillaMode && t.staggered) {
            dmgMult *= STAGGER_DMG_MULT;
          }
          if (!this.vanillaMode && actor.charId !== 'nyx' && (t.eclipseT || 0) > 0) {
            dmgMult *= 1 + (t.eclipseAmp || 0.18);
          }

          const shellMult = this._shellDamageMult(sk, sk.element, t);
          if (shellMult < 1.0) dmgMult *= shellMult;

          const thorned = this._hasEmberThorns(actor, t);
          if (thorned) dmgMult *= isMeleeSkill(sk) ? THORNS_MELEE_MULT : THORNS_RANGED_MULT;

          let estDmg = atkVal * effPower * pierceFalloff * stab * (100 / (100 + defVal * 1.35)) * dmgMult;
          if (!this.vanillaMode && sk.shieldToDmgPct > 0 && squadShieldTotal > 0) {
            const shieldBonus = Math.min(atkVal * 3.2, squadShieldTotal * sk.shieldToDmgPct) * (100 / (100 + defVal * 1.35));
            estDmg += shieldBonus;
          }
          if (!this.vanillaMode && (sk.detonateBurn || sk.consumeAllBurns || sk.tickBurnImmediate) && t.debuffs.burnT > 0) {
            estDmg += t.debuffs.burn * (sk.tickBurnImmediate ? (isSurged ? 2.7 : 1.35) : t.debuffs.burnT);
          }
          score += estDmg;

          const threat = Math.min(2.5, threatOf(t) / avgThreat);
          score += threat * (THREAT_FLAT + estDmg * THREAT_DMG);
          if (isHealer(t)) score += HEALER_FLAT + estDmg * HEALER_DMG;

          if (shellMult >= SHELL_BREAK_MULT) score += SHELL_BREAK_SCORE;
          if (!this.vanillaMode && sk.shatterShields && t.shield > 0) score += 95;
          if (!this.vanillaMode && t.staggered) score += 28;

          if (rx) {
            anyReaction = true;
            score += 72 + estDmg * (rx.bonusMult || 0.3);
            if (rx.effect === 'refund_focus' || rx.effect === 'row_burn') score += 20;
          }

          if (elMult > 1.0) score += 42;
          else if (elMult < 1.0) score -= 18;

          // Avoid smacking Ember Thorns with melee if any other option exists, and never die to the recoil
          if (thorned && isMeleeSkill(sk)) {
            score -= 60;
            if (actor.hp + actor.shield <= actor.maxHp * THORNS_RECOIL_PCT) score -= 400;
          }

          // Mirror Counter awareness: shatter with AoE/Row/Pierce/Break, avoid suiciding with single-target
          if (t.mirrorActive) {
            if (this._isMirrorBreaker(sk, sid)) {
              score += 75;
            } else {
              score -= 65;
              const estCounter = this.effStat(t, 'atk') * MIRROR_COUNTER_MULT;
              if (actor.hp + actor.shield <= estCounter) score -= 380;
            }
          }

          // Frost Lock awareness: Fire skills shatter Frost Lock for stagger + tempo
          if (this._hasFrostLock(t) && sk.element === 'fire') {
            score += 55;
          }

          // Linked Twins awareness: focus surviving twin while its partner is counting down to revive
          if (this.squadDef?.mechanic === 'linked_twins' && this.enemies.length >= 2) {
            const twins = this.enemies.slice(0, 2);
            if (twins.includes(t)) {
              const other = twins[0] === t ? twins[1] : twins[0];
              if (other && other.hp <= 0 && other.reviveCountdown > 0) score += 45;
            }
          }

          const totalEst = estDmg * (rx ? 1 + (rx.bonusMult || 0.3) : 1);
          if (totalEst >= t.hp + t.shield) {
            anyKill = true;
            score += 62;
          } else if (t.hp / Math.max(1, t.maxHp) < 0.35) {
            score += 18;
          }

          if (!t.prime && sk.primeChance && ELEMENTS[sk.element]?.prime) {
            score += (stance === 'support' ? 24 : 14) * sk.primeChance;
            if (t.charging && (t.element === 'prism' || this.squadDef?.mechanic === 'telegraphed_overdrive')) score += 48;
          }

          if (t.isBoss || t.isGuardian) score += 10;
          if (sk.pushback) score += (stance === 'support' ? 16 : 8) * ((t.gauge || 0) / 100);
        });

        if (affected.length > 1) {
          score += (affected.length - 1) * 14;
        }
        if (sk.advanceAll) {
          score += (stance === 'support' ? 28 : 16);
        }

        // Hybrid Signature & Ultimate synergy bonuses
        if (!this.vanillaMode) {
          if (isSurged) {
            score += isUlt ? 165 : 85;
          }
          if (isUlt) {
            score += 110 + cost * 22;
            if (sk.shieldAllScale) score += 55;
            if (sk.refundFocusOnCast) score += 40;
          }
          if (sk.isSignature && cost === 0) {
            score += 52;
          }
        }

        if (sk.selfRecoilPct > 0 && actor.element !== 'prism' && actor.hp / Math.max(1, actor.maxHp) < 0.38) {
          score -= 48;
        }

        // Stance-aware Focus economy
        if (stance === 'aggressive') {
          if (cost > 0) score += 22 * cost;
        } else if (stance === 'conserve') {
          if (cost === 0) score += 85;
          else if (!anyKill && !isUlt && this.focus < this.maxFocus) score -= 45 * cost;
        } else {
          if (shouldBankForUlt && cost > 0 && !isUlt && !anyKill) {
            score -= 68 * cost;
          } else if (this.focus <= 1) {
            if (cost === 0) score += 48;
            else if (!anyReaction && !anyKill) score -= 32;
          } else if (this.focus === 2) {
            if (cost === 0) score += 12;
          } else if (this.focus >= 4 && cost > 0) {
            score += 16 * cost;
          }
        }

        if (cost > 0 && healReserve > 0 && !anyKill && this.focus - cost < healReserve) {
          score -= HEAL_RESERVE_PENALTY;
        }
        if (cost > 0 && breakerReserve > 0 && !anyKill && !isShellBreaker(sk) && this.focus - cost < breakerReserve) {
          score -= SHELL_RESERVE_PENALTY;
        }

        if (sk.focusGain > 0 && this.focus < this.maxFocus) {
          score += (stance === 'conserve' ? 24 : shouldBankForUlt ? 34 : 10) * sk.focusGain;
        }

        if (score > bestScore) {
          bestScore = score;
          bestAction = { skillId: sid, target: cand };
        }
      }
    }

    if (bestAction) return bestAction;

    // 5. Fallback when actor only has non-offensive skills ready
    const freeFocusSupport = usableSkills.find(sid => (SKILLS[sid].focusGain || 0) > 0);
    const chosenId = freeFocusSupport || usableSkills[0];
    const valid = this.getValidTargets(actor, chosenId);
    const sk = SKILLS[chosenId];
    let target = valid[0] || actor;
    if (sk.targetType === 'ally_single') {
      target = (sk.healScale || sk.shieldScale)
        ? (lowestAlly || valid[0])
        : ([...allies].sort((a, b) => this.effStat(b, 'atk') - this.effStat(a, 'atk'))[0] || valid[0]);
    } else if (sk.targetType === 'self' || sk.targetType === 'ally_all') {
      target = actor;
    }
    return { skillId: chosenId, target };
  }

  _estimateHitDamage(actor, skillId, target, idx = 0) {
    const sk = SKILLS[skillId];
    if (!sk || !actor || !target || !(sk.power > 0)) return { dmg: 0, elMult: 1, shellMult: 1, reaction: null, isBreak: false, didExecute: false, isSurged: false };
    const effElement = (skillId === 'boss_cataclysm' || skillId === 'overdrive_cataclysm')
      ? (actor.element || sk.element)
      : sk.element;
    const stabMult = effElement === actor.element ? 1.15 : 1.0;
    const modId = this._modId();
    const isSurged = !this.vanillaMode && actor.side === 'ally' && !!sk.isSignature && isSignatureSurgeActive(this, actor, skillId, target);
    const pierceFalloff = sk.targetType === 'enemy_pierce' && idx > 0 ? 0.72 : 1.0;
    const atkVal = (!this.vanillaMode && sk.defScale > 0) ? this.effStat(actor, 'def') : this.effStat(actor, 'atk');
    const effPower = (!this.vanillaMode && sk.defScale > 0) ? sk.defScale : sk.power;
    let defVal = this.effStat(target, 'def');
    let ignoreDef = sk.ignoreDef || 0;
    if (skillId === 'sig_aegis_sunder' && isSurged) ignoreDef = Math.max(ignoreDef, 0.68);
    if (actor.passive?.id === 'faultline') ignoreDef += passiveVal(actor);
    defVal *= Math.max(0.15, 1 - ignoreDef);

    const defFactor = 100 / (100 + defVal * 1.35);
    const rawBase = atkVal * effPower * pierceFalloff * stabMult * defFactor;
    const elMult = getElementMultiplier(effElement, target.element);
    let finalMult = elMult;
    if (elMult > 1.0) {
      finalMult += (actor.weakPct || 0);
      if (actor.passive?.id === 'cinder_surge' || actor.passive?.id === 'solar_collapse') finalMult += passiveVal(actor);
    }
    if (modId === 'high_tide' && effElement === 'water') finalMult *= 1.12;
    if (modId === 'kindle_updraft' && effElement === 'fire') finalMult *= 1.15;
    if (modId === 'cavern_echo' && (sk.targetType === 'enemy_all' || sk.targetType === 'enemy_row')) finalMult *= 1.12;
    if (modId === 'volcanic_surge' && target.row === 'front') finalMult *= 1.08;
    if ((target.prime || (target.debuffs?.burnT || 0) > 0) && (actor.passive?.id === 'kindle' || actor.passive?.id === 'wildfire_catalyst')) {
      finalMult *= 1 + passiveVal(actor);
    }
    const isBossT = !!(target.isBoss || target.isGuardian);
    const hpFrac = target.hp / Math.max(1, target.maxHp);
    if (actor.passive?.id === 'final_ember' && hpFrac < (isBossT ? 0.55 : ((target.huntedT || 0) > 0 ? 0.55 : 0.50))) {
      finalMult *= 1 + passiveVal(actor);
    }
    let didExecute = false;
    if (sk.executeBonus > 0 && hpFrac < (isBossT ? 0.55 : ((target.huntedT || 0) > 0 ? 0.55 : 0.40))) {
      finalMult *= 1 + sk.executeBonus;
      didExecute = true;
    }
    if (!this.vanillaMode) {
      if (target.staggered) finalMult *= STAGGER_DMG_MULT;
      if (actor.side === 'ally' && actor.charId !== 'nyx' && (target.eclipseT || 0) > 0) {
        finalMult *= 1 + (target.eclipseAmp || 0.18);
      }
      if (actor.side === 'ally' && actor.row === 'back' && (effElement === 'fire' || target.prime === 'scorched')) {
        const cinder = this._getLivingAlly('cinder');
        if (cinder && cinder.row === 'front') finalMult *= 1.15;
      }
      if (skillId === 'basic_tailwind_cut' && (target.staggered || (target.debuffs?.spdT || 0) > 0 || !!target.prime)) {
        finalMult *= 1.22;
      }
      if (isSurged) {
        if (skillId === 'sig_undertow_spear') finalMult *= 1.30;
        else if (skillId === 'sig_ashen_guillotine') finalMult *= 1.40;
        else if (skillId === 'sig_absolute_zero') finalMult *= 1.45;
        else if (skillId === 'sig_zephyr_riposte_storm') finalMult *= 1.48;
        else if (skillId === 'sig_caldera_supernova') finalMult *= 1.32;
        else if (skillId === 'sig_worldbreaker_bastion') finalMult *= 1.30;
        else if (skillId === 'sig_prismatic_singularity') finalMult *= 1.28;
      }
    }
    if (this._hasEmberThorns(actor, target)) finalMult *= isMeleeSkill(sk) ? THORNS_MELEE_MULT : THORNS_RANGED_MULT;

    let dmg = Math.max(4, Math.round(rawBase * finalMult));
    if (!this.vanillaMode && actor.side === 'ally') {
      if (skillId === 'basic_obsidian_maul') {
        dmg += Math.round(this.effStat(actor, 'def') * 0.85 * defFactor * elMult);
      } else if (skillId === 'basic_faultline_cleave' && (actor.shield || 0) > 0) {
        dmg += Math.round(Math.min(this.effStat(actor, 'atk') * 1.4, actor.shield * 0.28) * defFactor);
      } else if (sk.shieldToDmgPct > 0) {
        const squadShield = this.living('ally').reduce((s, a) => s + (a.shield || 0), 0);
        const shieldBonus = Math.min(atkVal * 3.2, squadShield * sk.shieldToDmgPct) * defFactor;
        dmg += Math.round(shieldBonus);
      }
    }
    const shellMult = this._shellDamageMult(sk, effElement, target);
    const reaction = (target.prime && !sk.preservePrimes) ? resolveReaction(target.prime, effElement) : null;
    const isBreak = Boolean(
      (target.charging && (this._isOverdriveInterrupt(sk, actor, reaction) || elMult > 1.0)) ||
      (target.mirrorActive && this._isMirrorBreaker(sk, skillId)) ||
      (this._hasFrostLock(target) && effElement === 'fire') ||
      (shellMult > 1.0 && target.shield > 0) ||
      (sk.shatterShields && target.shield > 0)
    );
    return { dmg, elMult, shellMult, reaction, isBreak, didExecute, isSurged };
  }

  estimateSkillPreview(actor, skillId, preferredTarget = null) {
    const sk = SKILLS[skillId];
    if (!sk || !actor) return null;
    const valid = this.getValidTargets(actor, skillId);
    const isSupport = !sk.power || sk.power <= 0;
    const effElement = sk.element;
    const stabMult = effElement === actor.element ? 1.15 : 1.0;
    const modId = this._modId();
    const isSurged = !this.vanillaMode && actor.side === 'ally' && !!sk.isSignature && isSignatureSurgeActive(this, actor, skillId, preferredTarget);

    if (isSupport) {
      let target = preferredTarget && valid.includes(preferredTarget) ? preferredTarget : (valid[0] || actor);
      if (sk.targetType === 'ally_single' && (!preferredTarget || !valid.includes(preferredTarget)) && valid.length) {
        target = [...valid].sort((a, b) => a.hp / Math.max(1, a.maxHp) - b.hp / Math.max(1, b.maxHp))[0];
      }
      const hScale = sk.healScale || sk.healAllScale || 0;
      const sScale = sk.shieldScale || sk.shieldAllScale || 0;
      let heal = 0;
      let shield = 0;
      if (hScale > 0 && target) {
        let healModMult = 1.0;
        if (modId === 'high_tide' && effElement === 'water') healModMult *= 1.12;
        if (modId === 'abyssal_pressure') healModMult *= 1.12;
        heal = Math.round((target.maxHp * hScale + this.effStat(actor, 'atk') * 0.45) * (1 + (actor.healPct || 0)) * stabMult * healModMult);
      }
      if (sScale > 0) {
        shield = Math.round((actor.maxHp * sScale + this.effStat(actor, 'def') * 0.8) * (1 + (actor.shieldPct || 0)) * stabMult);
      }
      const isBreak = Boolean(
        (sk.cleanse || sk.dispel) && this.living('enemy').some(f => this._hasFrostLock(f) || f.mirrorActive)
      );
      return {
        kind: heal > 0 ? 'heal' : shield > 0 ? 'shield' : 'support',
        dmg: 0,
        heal,
        shield,
        mult: 1,
        reaction: null,
        isBreak,
        isSurged,
        isCountered: false,
        aoeLabel: sk.targetType === 'ally_all' ? 'ALL' : '',
        targetName: target?.name || '',
      };
    }

    const target = (preferredTarget && valid.includes(preferredTarget)) ? preferredTarget : (valid[0] || null);
    if (!target) return null;
    const est = this._estimateHitDamage(actor, skillId, target, 0);
    const isCountered = Boolean(
      (target.mirrorActive && !this._isMirrorBreaker(sk, skillId)) ||
      (this._hasEmberThorns(actor, target) && isMeleeSkill(sk))
    );
    const aoeLabel = sk.targetType === 'enemy_all' ? 'ALL' : sk.targetType === 'enemy_row' ? 'ROW' : sk.targetType === 'enemy_pierce' ? 'PIERCE' : '';
    return {
      kind: 'attack',
      dmg: est.dmg,
      heal: 0,
      shield: 0,
      mult: est.elMult,
      reaction: est.reaction,
      isBreak: est.isBreak,
      isSurged: est.isSurged,
      didExecute: est.didExecute,
      isCountered,
      aoeLabel,
      targetName: target.name,
    };
  }

  _planIntentFor(actor, forceRepick = false) {
    if (!actor || actor.side !== 'enemy' || actor.hp <= 0) {
      if (actor) actor.plannedIntent = null;
      return null;
    }
    const foes = this.living('ally');
    const friends = this.living('enemy');
    if (!foes.length) {
      actor.plannedIntent = null;
      return null;
    }

    if (actor.stunT > 0) {
      actor.plannedIntent = { kind: 'stunned', skillId: null, targetUid: null, dmg: 0, label: 'STUNNED', targets: [] };
      return actor.plannedIntent;
    }

    // Overdrive / Boss telegraph checks (mirrors performEnemyAI exactly)
    const nextTurnNum = (actor.turnsTaken || 0) + 1;
    if (this.squadDef?.mechanic === 'telegraphed_overdrive' && this._isMechanicHost(actor)) {
      if (actor.charging) {
        const hits = foes.map(f => ({ uid: f.uid, dmg: this._estimateHitDamage(actor, 'overdrive_cataclysm', f, 0).dmg }));
        const avg = Math.round(hits.reduce((s, h) => s + h.dmg, 0) / Math.max(1, hits.length));
        actor.plannedIntent = {
          kind: 'cataclysm',
          skillId: 'overdrive_cataclysm',
          targetUid: foes[0].uid,
          dmg: avg,
          isAoE: true,
          hits,
          label: 'CATACLYSM',
        };
        return actor.plannedIntent;
      }
      if (nextTurnNum % 3 === 0) {
        actor.plannedIntent = { kind: 'charge', skillId: null, targetUid: null, dmg: 0, label: 'CHARGING', hits: [] };
        return actor.plannedIntent;
      }
    } else if (actor.isBoss) {
      if (actor.charging) {
        const hits = foes.map(f => ({ uid: f.uid, dmg: this._estimateHitDamage(actor, 'boss_cataclysm', f, 0).dmg }));
        const avg = Math.round(hits.reduce((s, h) => s + h.dmg, 0) / Math.max(1, hits.length));
        actor.plannedIntent = {
          kind: 'cataclysm',
          skillId: 'boss_cataclysm',
          targetUid: foes[0].uid,
          dmg: avg,
          isAoE: true,
          hits,
          label: 'CATACLYSM',
        };
        return actor.plannedIntent;
      }
      if (nextTurnNum % 3 === 2) {
        actor.plannedIntent = { kind: 'charge', skillId: null, targetUid: null, dmg: 0, label: 'CHARGING', hits: [] };
        return actor.plannedIntent;
      }
    }

    const readySkills = actor.skills.filter(id => !(actor.skillCooldowns?.[id] > 0));
    const pool = readySkills.length ? readySkills : [actor.skills[0]];

    let chosenSkillId = null;
    let target = null;
    const prev = !forceRepick ? actor.plannedIntent : null;

    if (prev && prev.skillId && pool.includes(prev.skillId) && SKILLS[prev.skillId]) {
      chosenSkillId = prev.skillId;
      const valid = this.getValidTargets(actor, chosenSkillId);
      const prevTarget = valid.find(u => u.uid === prev.targetUid);
      if (prevTarget) target = prevTarget;
    }

    if (!chosenSkillId) {
      chosenSkillId = pool[0];
      const woundedFriend = friends.find(f => f.hp / f.maxHp < 0.60);
      const healSkill = pool.find(id => SKILLS[id]?.healScale || SKILLS[id]?.healAllScale);
      const shieldSkill = pool.find(id => SKILLS[id]?.shieldScale || SKILLS[id]?.shieldAllScale);
      const offensiveSkills = pool.filter(id => (SKILLS[id]?.power || 0) > 0);

      if (woundedFriend && healSkill && Math.random() < 0.60) {
        chosenSkillId = healSkill;
      } else if (actor.shield <= 0 && shieldSkill && Math.random() < 0.35) {
        chosenSkillId = shieldSkill;
      } else if (offensiveSkills.length > 1 && Math.random() < 0.58) {
        chosenSkillId = offensiveSkills[1 + Math.floor(Math.random() * (offensiveSkills.length - 1))];
      } else if (pool.length > 1 && Math.random() < 0.55) {
        chosenSkillId = pool[1 + Math.floor(Math.random() * (pool.length - 1))];
      }
    }

    const sk = SKILLS[chosenSkillId];
    const valid = this.getValidTargets(actor, chosenSkillId);
    if (!target) {
      if (sk.targetType === 'ally_single') {
        target = [...valid].sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp)[0] || actor;
      } else if (sk.targetType === 'self' || sk.targetType === 'ally_all') {
        target = actor;
      } else {
        const scored = valid.map(cand => ({
          unit: cand,
          score:
            (cand.threat || 0) * 30 +
            getElementMultiplier(sk.element, cand.element) * 20 +
            (cand.row === 'front' ? 8 : 0) +
            (cand.hp / cand.maxHp < 0.35 ? 14 : 0) +
            Math.random() * 14,
        }));
        scored.sort((a, b) => b.score - a.score);
        target = scored[0]?.unit || valid[0];
      }
    }

    if (!sk.power || sk.power <= 0) {
      const isHeal = !!(sk.healScale || sk.healAllScale);
      const isShield = !!(sk.shieldScale || sk.shieldAllScale);
      actor.plannedIntent = {
        kind: isHeal ? 'heal' : isShield ? 'shield' : 'buff',
        skillId: chosenSkillId,
        targetUid: target?.uid || actor.uid,
        dmg: 0,
        isAoE: sk.targetType === 'ally_all',
        hits: [],
        label: isHeal ? 'HEAL' : isShield ? 'SHIELD' : 'BUFF',
      };
      return actor.plannedIntent;
    }

    const affected = this.resolveAffectedTargets(actor, chosenSkillId, target);
    const hits = affected.map((u, i) => ({
      uid: u.uid,
      dmg: this._estimateHitDamage(actor, chosenSkillId, u, i).dmg,
    }));
    const primaryDmg = hits[0]?.dmg || 0;
    const isAoE = sk.targetType === 'enemy_all';
    const isRow = sk.targetType === 'enemy_row';
    const isPierce = sk.targetType === 'enemy_pierce';

    actor.plannedIntent = {
      kind: 'attack',
      skillId: chosenSkillId,
      targetUid: target?.uid || null,
      targetName: target?.name || '',
      dmg: isAoE || isRow
        ? Math.round(hits.reduce((s, h) => s + h.dmg, 0) / Math.max(1, hits.length))
        : primaryDmg,
      isAoE,
      isRow,
      isPierce,
      hits,
      element: sk.element,
      label: isAoE ? 'ALL' : isRow ? 'ROW' : isPierce ? 'PIERCE' : (target?.name || ''),
    };
    return actor.plannedIntent;
  }

  planEnemyIntents(forceRepick = false) {
    for (const enemy of this.enemies) {
      if (enemy.hp > 0) this._planIntentFor(enemy, forceRepick);
      else enemy.plannedIntent = null;
    }
  }

  getEnemyIntent(unit) {
    if (!unit || unit.side !== 'enemy' || unit.hp <= 0) return null;
    return unit.plannedIntent || this._planIntentFor(unit, false);
  }

  getIncomingDamageMap() {
    const map = {};
    for (const ally of this.allies) {
      if (ally.hp <= 0) continue;
      map[ally.uid] = {
        totalDmg: 0,
        shield: Math.round(ally.shield || 0),
        netHpLoss: 0,
        blocked: false,
        isLethal: false,
        attackers: 0,
      };
    }
    for (const enemy of this.enemies) {
      if (enemy.hp <= 0) continue;
      const intent = enemy.plannedIntent || this._planIntentFor(enemy, false);
      if (!intent || !intent.hits?.length) continue;
      for (const h of intent.hits) {
        const entry = map[h.uid];
        if (!entry || h.dmg <= 0) continue;
        entry.totalDmg += h.dmg;
        entry.attackers += 1;
      }
    }
    for (const ally of this.allies) {
      const entry = map[ally.uid];
      if (!entry || entry.totalDmg <= 0) continue;
      entry.blocked = entry.shield >= entry.totalDmg;
      entry.netHpLoss = Math.max(0, entry.totalDmg - entry.shield);
      entry.isLethal = entry.netHpLoss >= ally.hp;
    }
    return map;
  }

  performEnemyAI() {
    const actor = this.activeUnit;
    if (!actor || actor.hp <= 0) {
      this.advanceToNextTurn();
      return;
    }

    // Overdrive Charge mechanic: charges on turns 3, 6, 9... and unleashes 1.45x AoE next turn unless interrupted
    if (this.squadDef?.mechanic === 'telegraphed_overdrive' && this._isMechanicHost(actor)) {
      if (actor.charging) {
        actor.charging = false;
        actor.plannedIntent = null;
        const catColor = ELEMENTS[actor.element]?.color || '#e879f9';
        this.showBanner(`${actor.name} unleashes OVERDRIVE CATACLYSM!`, catColor);
        this.performSkill(actor, 'overdrive_cataclysm', this.living('ally')[0]);
        this.busyTimer = 0.72;
        this.pendingNextTurn = true;
        return;
      }
      if (actor.turnsTaken % 3 === 0) {
        actor.charging = true;
        actor.plannedIntent = null;
        this.pushFloater(actor, 'CHARGING CATACLYSM!', '#facc15', true);
        this.pushFx('ring', { fromUnit: actor, toUnit: actor, color: '#facc15', label: 'OVERDRIVE', dur: 0.55 });
        this.showBanner('CHARGING CATACLYSM! Interrupt with Reaction, Pushback, or Stun!', '#facc15');
        this.addLog(`${actor.name} is CHARGING CATACLYSM! Interrupt with Reaction, Pushback, Stun, or Break!`);
        sfx.shield();
        this.finishActorTurn(actor, this.getTurnDecay(), {});
        this._planIntentFor(actor, true);
        this.busyTimer = 0.65;
        this.pendingNextTurn = true;
        return;
      }
    } else if (actor.isBoss && actor.charging) {
      // Standard Boss telegraph mechanic: charges an element-matched Cataclysm on Turn 2, 5, 8...
      actor.charging = false;
      actor.plannedIntent = null;
      const catTitle = CATACLYSM_TITLES[actor.element] || 'SHATTERED CATACLYSM';
      const catColor = ELEMENTS[actor.element]?.color || '#e879f9';
      this.showBanner(`${actor.name} unleashes ${catTitle}!`, catColor);
      this.performSkill(actor, 'boss_cataclysm', this.living('ally')[0]);
      this.busyTimer = 0.72;
      this.pendingNextTurn = true;
      return;
    } else if (actor.isBoss && actor.turnsTaken % 3 === 2) {
      actor.charging = true;
      actor.plannedIntent = null;
      const hint = actor.element === 'prism'
        ? 'Trigger an Elemental REACTION to Interrupt!'
        : 'Hit Weakness or Reaction to Interrupt!';
      this.pushFloater(actor, 'CHARGING!', '#facc15', true);
      this.pushFx('ring', { fromUnit: actor, toUnit: actor, color: '#facc15', label: 'CHARGING', dur: 0.55 });
      this.showBanner(`${actor.name} is CHARGING! ${hint}`, '#facc15');
      this.addLog(`${actor.name} begins charging a heavy move — ${hint}`);
      sfx.shield();
      this.finishActorTurn(actor, this.getTurnDecay(), {});
      this._planIntentFor(actor, true);
      this.busyTimer = 0.65;
      this.pendingNextTurn = true;
      return;
    }

    const friends = this.living('enemy');
    const foes = this.living('ally');
    if (!foes.length) {
      this.checkBattleEnd();
      return;
    }

    const readySkills = actor.skills.filter(id => !(actor.skillCooldowns?.[id] > 0));
    const pool = readySkills.length ? readySkills : [actor.skills[0]];

    // Honor the telegraphed intent whenever still valid, re-validating targets for Taunt/KOs
    const planned = actor.plannedIntent;
    let chosenSkillId = (planned?.skillId && pool.includes(planned.skillId) && SKILLS[planned.skillId])
      ? planned.skillId
      : null;

    if (!chosenSkillId) {
      chosenSkillId = pool[0];
      const woundedFriend = friends.find(f => f.hp / f.maxHp < 0.60);
      const healSkill = pool.find(id => SKILLS[id]?.healScale || SKILLS[id]?.healAllScale);
      const shieldSkill = pool.find(id => SKILLS[id]?.shieldScale || SKILLS[id]?.shieldAllScale);
      const offensiveSkills = pool.filter(id => (SKILLS[id]?.power || 0) > 0);

      if (woundedFriend && healSkill && Math.random() < 0.60) {
        chosenSkillId = healSkill;
      } else if (actor.shield <= 0 && shieldSkill && Math.random() < 0.35) {
        chosenSkillId = shieldSkill;
      } else if (offensiveSkills.length > 1 && Math.random() < 0.58) {
        chosenSkillId = offensiveSkills[1 + Math.floor(Math.random() * (offensiveSkills.length - 1))];
      } else if (pool.length > 1 && Math.random() < 0.55) {
        chosenSkillId = pool[1 + Math.floor(Math.random() * (pool.length - 1))];
      }
    }

    const sk = SKILLS[chosenSkillId];
    const valid = this.getValidTargets(actor, chosenSkillId);
    let target = planned?.targetUid ? valid.find(u => u.uid === planned.targetUid) : null;

    if (!target) {
      target = valid[0];
      if (sk.targetType === 'ally_single') {
        target = [...valid].sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp)[0];
      } else if (sk.targetType === 'self' || sk.targetType === 'ally_all') {
        target = actor;
      } else {
        const scored = valid.map(cand => ({
          unit: cand,
          score:
            (cand.threat || 0) * 30 +
            getElementMultiplier(sk.element, cand.element) * 20 +
            (cand.row === 'front' ? 8 : 0) +
            (cand.hp / cand.maxHp < 0.35 ? 14 : 0) +
            Math.random() * 14,
        }));
        scored.sort((a, b) => b.score - a.score);
        target = scored[0]?.unit || valid[0];
      }
    }

    actor.plannedIntent = null;
    this.performSkill(actor, chosenSkillId, target);
    if (actor.hp > 0) this._planIntentFor(actor, true);
    this.busyTimer = 0.65;
    this.pendingNextTurn = true;
  }

  performSkill(actor, skillId, primaryTarget) {
    const sk = SKILLS[skillId];
    const decay = this.getTurnDecay();
    actor.lunge = 1.0;

    const effElement = (skillId === 'boss_cataclysm' || skillId === 'overdrive_cataclysm')
      ? (actor.element || sk.element)
      : sk.element;
    const stabMult = effElement === actor.element ? 1.15 : 1.0;
    const modId = this._modId();
    const isSurged = !this.vanillaMode && actor.side === 'ally' && !!sk.isSignature && isSignatureSurgeActive(this, actor, skillId, primaryTarget);

    const freshEffects = {
      buffs: new Set(),
      taunt: false,
      evasion: false,
      riposte: false,
      usedSkillId: skillId,
      appliedCooldown: Math.max(
        sk.cooldown || 0,
        actor.side === 'enemy' ? (ENEMY_SKILL_COOLDOWNS[skillId] || 0) : 0
      ),
    };

    if (actor.side === 'ally') {
      const cost = sk.cost || 0;
      if (cost >= 6) this.metrics.ults6 += 1;
      else if (cost >= 5) this.metrics.ults5 += 1;
      if (isSurged) this.metrics.surges += 1;
      if (!this.vanillaMode && sk.isBespokeBasic) this.metrics.bespokeBasics += 1;

      if (cost > 0) {
        this.focus = Math.max(0, this.focus - cost);
      }
      if (sk.focusGain > 0) {
        const added = this._addFocus(sk.focusGain, null, '');
        if (added > 0) {
          actor.xpLog.tactics += added * 10 * decay;
        }
      }
      if (!this.vanillaMode && sk.refundFocusOnCast > 0) {
        this._addFocus(sk.refundFocusOnCast, actor, `+${sk.refundFocusOnCast} FOC`);
      }
    }

    const targets = this.resolveAffectedTargets(actor, skillId, primaryTarget);
    const elColor = ELEMENTS[effElement]?.color || '#ffffff';
    const castName = skillId === 'boss_cataclysm'
      ? (CATACLYSM_TITLES[effElement] || sk.name)
      : skillId === 'overdrive_cataclysm'
        ? 'OVERDRIVE CATACLYSM'
        : sk.name;
    this.addLog(`${actor.name} uses ${castName}${isSurged ? ' (+SURGE!)' : ''}!`);
    if (isSurged && sk.isUltimate) {
      this.pushFloater(actor, 'SURGE ULT!', '#facc15', true);
    } else if (isSurged) {
      this.pushFloater(actor, '+SURGE!', '#facc15');
    }

    if (sk.selfGaugeBoost) {
      actor.gauge = Math.min(99, actor.gauge + sk.selfGaugeBoost);
    }

    // === SUPPORT / HEAL / SHIELD / BUFF SKILLS ===
    if (sk.targetType === 'self' || sk.targetType === 'ally_single' || sk.targetType === 'ally_all') {
      let playedSound = false;
      let skillTacticsXp = 0;
      let gaveSupportAssist = false;

      const enemyAoeDamp = actor.side === 'enemy' && (sk.healAllScale || sk.shieldAllScale) ? 0.65 : 1.0;
      const isNoriHealer = !this.vanillaMode && actor.side === 'ally' && actor.passive?.id === 'tidal_flow';

      // Zeph Gale Conduit Mirage Veil (+14% Squad Evade, 2t)
      if (!this.vanillaMode && actor.side === 'ally' && sk.mirageVeilTurns > 0) {
        this.mirageVeilT = Math.max(this.mirageVeilT, sk.mirageVeilTurns);
        this.pushFloater(actor, 'MIRAGE VEIL +14% EVD', '#2dd4bf', true);
      }

      for (const ally of targets) {
        let tidalFlowApplied = false;
        // Healing
        const hScale = sk.healScale || sk.healAllScale || 0;
        if (hScale > 0) {
          let healModMult = 1.0;
          if (modId === 'high_tide' && effElement === 'water') healModMult *= 1.12;
          if (modId === 'abyssal_pressure') healModMult *= 1.12;
          const prevHp = ally.hp;
          let rawHeal = Math.round((ally.maxHp * hScale + this.effStat(actor, 'atk') * 0.45) * (1 + (actor.healPct || 0)) * stabMult * enemyAoeDamp * healModMult);
          if (isNoriHealer && prevHp / Math.max(1, ally.maxHp) < 0.75) {
            rawHeal = Math.round(rawHeal * 1.25);
          }
          const missing = Math.max(0, ally.maxHp - prevHp);
          const effectiveHeal = Math.min(missing, rawHeal);
          const overheal = Math.max(0, rawHeal - missing);
          ally.hp = Math.min(ally.maxHp, ally.hp + rawHeal);
          this.pushFloater(ally, `+${rawHeal}`, '#4ade80');
          this.pushFx('heal_spark', { fromUnit: actor, toUnit: ally, color: '#4ade80', label: `+${rawHeal}`, dur: 0.45 });
          if (actor.side === 'ally' && effectiveHeal > 0) {
            actor.xpLog.healed += effectiveHeal * 1.15 * decay;
            gaveSupportAssist = true;
          }
          if (actor.passive?.id === 'tidal_flow' && !tidalFlowApplied) {
            tidalFlowApplied = true;
            ally.gauge = Math.min(99, ally.gauge + Math.round(passiveVal(actor) * 100));
          }
          // Strong Hybrid Overheal hooks: Kael Bloodtide + Nori Tide Surge (zero Shields!)
          if (!this.vanillaMode && actor.side === 'ally' && overheal > 0) {
            this._feedKaelBloodtide(ally, overheal);
            if (isNoriHealer) {
              this.metrics.overhealSurges += 1;
              ally.gauge = Math.min(99, ally.gauge + 10);
              ally.buffs.atk = Math.max(ally.buffs.atk || 0, 0.15);
              ally.buffs.atkT = Math.max(ally.buffs.atkT || 0, 2);
              if (ally === actor) freshEffects.buffs.add('atkT');
              this.pushFloater(ally, 'TIDE SURGE +10%/+ATK', '#38bdf8');
            }
          }
          if (!playedSound) { if (!this.headless) sfx.heal(); playedSound = true; }
        }

        // Shielding
        const sScale = sk.shieldScale || sk.shieldAllScale || 0;
        if (sScale > 0) {
          const shieldAmt = Math.round((actor.maxHp * sScale + this.effStat(actor, 'def') * 0.8) * (1 + (actor.shieldPct || 0)) * stabMult * enemyAoeDamp);
          const prevShield = ally.shield;
          const hadShield = prevShield > 0;
          ally.shield = Math.min(ally.maxHp, ally.shield + shieldAmt);
          const actualShieldGain = Math.max(0, ally.shield - prevShield);
          this.pushFloater(ally, `+${shieldAmt} SHD`, '#facc15');
          this.pushFx('ring', { fromUnit: actor, toUnit: ally, color: '#facc15', label: 'SHIELD', dur: 0.42 });
          if (actor.side === 'ally' && actualShieldGain > 0) {
            const cappedGain = Math.min(actualShieldGain, Math.round(ally.maxHp * 0.40));
            actor.xpLog.healed += cappedGain * 0.50 * decay;
            gaveSupportAssist = true;
          }
          if (actor.passive?.id === 'tidal_flow' && !tidalFlowApplied) {
            tidalFlowApplied = true;
            ally.gauge = Math.min(99, ally.gauge + Math.round(passiveVal(actor) * 100));
          }
          // Mira Shield-Bomb Cross-Link on Shield refresh
          if (!this.vanillaMode && actor.side === 'ally' && hadShield && ally.shield > 0) {
            this._triggerShieldBomb(ally, prevShield);
          }
          // Bram Front Aura: shares Shield with Back Row
          if (!this.vanillaMode && actor.side === 'ally' && actor.charId === 'bram' && ally === actor && shieldAmt > 0) {
            const sharePct = (skillId === 'sig_fortress_oath' && isSurged) ? 0.35 : 0.25;
            this._shareBramShield(actor, shieldAmt, sharePct);
          }
          if (!playedSound) { if (!this.headless) sfx.shield(); playedSound = true; }
        }

        // Taunt
        if (sk.tauntTurns) {
          const wasFull = ally.tauntT >= sk.tauntTurns;
          ally.tauntT = Math.max(ally.tauntT, sk.tauntTurns);
          if (ally === actor) freshEffects.taunt = true;
          this.pushFloater(ally, 'TAUNT', '#f59e0b');
          this.pushFx('ring', { fromUnit: actor, toUnit: ally, color: '#f59e0b', label: 'TAUNT', dur: 0.45 });
          if (actor.side === 'ally' && !wasFull) skillTacticsXp += 16 * decay;
        }

        // Cleanse
        if (sk.cleanse || sk.dispel) {
          let cleansed = false;
          if (ally.debuffs.burnT > 0) { ally.debuffs.burnT = 0; ally.debuffs.burn = 0; ally.debuffs.burnSourceUid = null; cleansed = true; }
          if (ally.debuffs.atkT > 0) { ally.debuffs.atkT = 0; cleansed = true; }
          if (ally.debuffs.defT > 0) { ally.debuffs.defT = 0; cleansed = true; }
          if (ally.debuffs.spdT > 0) { ally.debuffs.spdT = 0; cleansed = true; }
          if (ally.stunT > 0) { ally.stunT = 0; cleansed = true; }
          if (cleansed) {
            this.pushFx('heal_spark', { fromUnit: actor, toUnit: ally, color: '#38bdf8', label: 'CLEANSE', dur: 0.4 });
            if (actor.side === 'ally') {
              skillTacticsXp += 16 * decay;
              gaveSupportAssist = true;
            }
          }
        }

        // Buff
        if (sk.buff) {
          const statKey = sk.buff.stat;
          const tKey = statKey + 'T';
          const alreadyFull = ally.buffs[tKey] >= sk.buff.turns && ally.buffs[statKey] >= sk.buff.pct;
          ally.buffs[statKey] = Math.max(ally.buffs[statKey], sk.buff.pct);
          ally.buffs[tKey] = Math.max(ally.buffs[tKey], sk.buff.turns);
          if (ally === actor) freshEffects.buffs.add(tKey);
          this.pushFloater(ally, `+${statKey.toUpperCase()}`, '#38bdf8');
          this.pushFx('ring', { fromUnit: actor, toUnit: ally, color: elColor, label: `+${statKey.toUpperCase()}`, dur: 0.38 });
          if (actor.side === 'ally' && !alreadyFull) {
            skillTacticsXp += 6 * decay;
            gaveSupportAssist = true;
          }
          if (!playedSound) { if (!this.headless) sfx.heal(); playedSound = true; }
        }

        // Turn gauge boost
        const gBoost = sk.gaugeBoost || sk.gaugeAllBoost || 0;
        if (gBoost > 0) {
          ally.gauge = Math.min(99, ally.gauge + gBoost);
          this.pushFloater(ally, `+${gBoost}% SPD`, '#34d399');
          this.pushFx('ring', { fromUnit: actor, toUnit: ally, color: '#34d399', label: `+${gBoost}%`, dur: 0.38 });
          if (actor.side === 'ally') {
            skillTacticsXp += 6 * decay;
            gaveSupportAssist = true;
          }
          if (!playedSound) { if (!this.headless) sfx.heal(); playedSound = true; }
        }
      }

      // Support Signature +SURGE! payoffs
      if (isSurged) {
        if (skillId === 'sig_harmonic_reservoir') {
          for (const a of this.living('ally')) {
            a.buffs.atk = Math.max(a.buffs.atk, 0.15);
            a.buffs.atkT = Math.max(a.buffs.atkT, 2);
            if (a === actor) freshEffects.buffs.add('atkT');
            this.pushFloater(a, '+15% ATK SURGE', '#facc15');
          }
        } else if (skillId === 'sig_gale_conduit') {
          this._addFocus(1, actor, '+1 FOC SURGE');
          for (const a of this.living('ally')) {
            const hAmt = Math.round(a.maxHp * 0.10 * (1 + (actor.healPct || 0)));
            const missing = Math.max(0, a.maxHp - a.hp);
            a.hp = Math.min(a.maxHp, a.hp + hAmt);
            if (hAmt > missing) this._feedKaelBloodtide(a, hAmt - missing);
            this.pushFloater(a, `+${hAmt} GALE`, '#4ade80');
          }
        } else if (skillId === 'sig_wellspring_tide') {
          this._addFocus(1, actor, '+1 FOC SURGE');
          const slowest = [...this.living('ally')].sort((a, b) => (a.gauge || 0) - (b.gauge || 0))[0];
          if (slowest) {
            slowest.gauge = Math.min(99, slowest.gauge + 22);
            this.pushFloater(slowest, '+22% TIDE PULL', '#38bdf8');
          }
        } else if (skillId === 'sig_crystal_loom') {
          this._addFocus(1, actor, '+1 FOC LOOM');
        }
      }

      // Cleanse / Dispel counterplay against Frost Lock and Mirror Counter
      if (actor.side === 'ally' && (sk.cleanse || sk.dispel)) {
        for (const foe of this.living('enemy')) {
          if (this._hasFrostLock(foe)) {
            foe.frostBrokenT = 2;
            const staggerDmg = Math.max(8, Math.round(foe.maxHp * FROST_STAGGER_PCT));
            this.applyDamageToUnit(foe, staggerDmg, 0, actor, decay, { xpMult: 0.75 });
            actor.gauge = Math.min(99, actor.gauge + 20);
            this.pushFloater(foe, `FROST SHATTERED! -${staggerDmg}`, '#38bdf8', true);
            this.pushFloater(actor, '+20% TURN', '#34d399');
            this.pushFx('reaction_burst', { fromUnit: actor, toUnit: foe, color: '#38bdf8', label: 'THAWED', dur: 0.45 });
            this.showBanner(`Frost Lock SHATTERED by Cleanse! ${actor.name} gains +20% Turn Gauge!`, '#38bdf8');
            this.addLog(`${actor.name}'s ${castName} shatters ${foe.name}'s Frost Lock (-${staggerDmg}, +20% Turn)!`);
            skillTacticsXp += 20 * decay;
            gaveSupportAssist = true;
          }
          if (foe.mirrorActive) {
            foe.mirrorActive = false;
            this.pushFloater(foe, 'MIRROR DISPELLED!', '#38bdf8', true);
            this.pushFx('ring', { fromUnit: actor, toUnit: foe, color: '#38bdf8', label: 'DISPEL', dur: 0.42 });
            this.showBanner(`${actor.name} dispelled ${foe.name}'s Mirror Ward!`, '#38bdf8');
            this.addLog(`${actor.name}'s ${castName} dispels ${foe.name}'s Mirror Ward!`);
            skillTacticsXp += 18 * decay;
            gaveSupportAssist = true;
          }
        }
      }

      if (actor.side === 'ally') {
        const assistBonus = gaveSupportAssist ? 12 * decay : 0;
        actor.xpLog.tactics += Math.min(28 * decay, skillTacticsXp + assistBonus);
      }

      this.finishActorTurn(actor, decay, freshEffects);
      return;
    }

    // === OFFENSIVE SKILLS ===
    let triggeredReaction = false;
    let triggeredWeak = false;
    let anyCritThisCast = false;
    let anyKillThisCast = false;
    let firstHitTarget = null;
    let offTacticsXp = 0;
    let prismShatterFocusProcs = 0;
    let prismRefractProcs = 0;
    let totalDmgDealtThisCast = 0;

    // Pre-hit snapshots for Bespoke Basic riders
    const preTargetInfo = !this.vanillaMode && actor.side === 'ally'
      ? new Map(targets.map(t => [t.uid, {
        prime: t.prime,
        hadBurn: (t.debuffs?.burnT || 0) > 0,
        hadDefDebuff: (t.debuffs?.defT || 0) > 0,
        shield: t.shield || 0,
      }]))
      : null;

    const isAoE = sk.targetType === 'enemy_all' || sk.targetType === 'enemy_row' || sk.targetType === 'enemy_pierce';
    const squadShieldTotal = (!this.vanillaMode && actor.side === 'ally' && sk.shieldToDmgPct > 0)
      ? this.living('ally').reduce((s, a) => s + (a.shield || 0), 0)
      : 0;
    const cinderFront = !this.vanillaMode && actor.side === 'ally' && actor.row === 'back'
      ? (() => { const c = this._getLivingAlly('cinder'); return c && c.row === 'front' ? c : null; })()
      : null;
    const zephyraFront = !this.vanillaMode && actor.side === 'ally' && actor.row === 'back'
      ? (() => { const z = this._getLivingAlly('zephyra'); return z && z.row === 'front' ? z : null; })()
      : null;

    // Doran Vengeance Discharge (sig_worldbreaker_bastion)
    let doranVengeanceBonusPerTarget = 0;
    if (!this.vanillaMode && actor.side === 'ally' && sk.vengeanceDischarge && targets.length > 0) {
      const defVal = this.effStat(actor, 'def');
      const pool = actor.vengeancePool || 0;
      if (pool > 0) {
        this.metrics.vengeanceDischarges += 1;
        doranVengeanceBonusPerTarget = Math.min(Math.round(defVal * 2.8), Math.round(pool / Math.max(1, targets.length * 0.80)));
        actor.vengeancePool = Math.round(pool * 0.30);
        this.pushFloater(actor, `VENGEANCE UNLEASHED!`, '#ca8a04', true);
      }
    }

    // Kael Bloodtide Reservoir discharge (+35% bonus Water burst)
    let kaelBloodtideBonus = 0;
    if (!this.vanillaMode && actor.side === 'ally' && actor.passive?.id === 'bloodtide_undertow' && (actor.bloodtide || 0) > 0) {
      this.metrics.bloodtideProcs += 1;
      kaelBloodtideBonus = Math.round(actor.bloodtide * 0.35);
      actor.bloodtide = Math.round(actor.bloodtide * 0.40);
      this.pushFloater(actor, `BLOODTIDE +${kaelBloodtideBonus}`, '#38bdf8');
    }

    // Ignis Consume-All board burn count
    const boardBurnCount = (!this.vanillaMode && actor.side === 'ally' && sk.consumeAllBurns)
      ? this.living('enemy').filter(e => (e.debuffs?.burnT || 0) > 0).length
      : 0;

    for (const [idx, target] of targets.entries()) {
      // Riposte, Obsidian Vengeance, Mirror Counter or Ember Thorns can drop the attacker mid-swing
      if (actor.hp <= 0) break;
      if (target.hp <= 0) continue;

      if (sk.targetType === 'enemy_melee') {
        this.pushFx('slash', { fromUnit: actor, toUnit: target, color: elColor, label: castName, dur: 0.32 });
      } else {
        this.pushProjectile(actor, target, elColor);
        this.pushFx('slash', { fromUnit: actor, toUnit: target, color: elColor, dur: 0.26 });
      }

      // Evasion Check: Strong Hybrid unified Squad Evade (Zeph + Mirage Veil + Zephyra + Evasion Buffs) vs Vanilla
      if (!this.vanillaMode && target.side === 'ally') {
        if (this._trySquadEvade(actor, target, decay)) {
          continue;
        }
      } else {
        if (target.passive?.id === 'slipstream') {
          const dodge = passiveVal(target);
          if (Math.random() < dodge) {
            this.pushFloater(target, 'EVADE!', '#34d399', true);
            this.pushFx('ring', { toUnit: target, color: '#34d399', label: 'EVADE', dur: 0.35 });
            target.gauge = Math.min(99, target.gauge + 12);
            if (target.side === 'ally') target.xpLog.dmgTanked += 24 * decay;
            continue;
          }
        }
        if (target.passive?.id === 'mirage') {
          const dodge = passiveVal(target);
          if (Math.random() < dodge) {
            this.pushFloater(target, 'MIRAGE!', '#34d399', true);
            this.pushFx('ring', { toUnit: target, color: '#34d399', label: 'MIRAGE', dur: 0.38 });
            this._knockback(actor, 15, GAUGE_DEBT_FLOOR);
            this.pushFloater(actor, '-15% TURN', '#34d399');
            if (target.side === 'ally') {
              target.xpLog.dmgTanked += 26 * decay;
              target.xpLog.tactics += 10 * decay;
            }
            continue;
          }
        }
      }

      // Snapshot pre-hit statuses so lethal hits still credit reactions & mechanic counters cleanly
      const targetHadFrostLock = this._hasFrostLock(target);
      const targetHadMirror = !!target.mirrorActive;
      const targetWasBurning = target.debuffs.burnT > 0;
      const targetWasCharging = !!target.charging;
      const targetWasSoaked = target.prime === 'soaked';
      const targetWasDebuffed = target.debuffs.atkT > 0 || target.debuffs.defT > 0 || target.debuffs.spdT > 0 || target.debuffs.burnT > 0 || (target.eclipseT || 0) > 0;
      const targetHadShieldBeforeHit = target.shield > 0;

      const pierceFalloff = sk.targetType === 'enemy_pierce' && idx > 0 ? 0.72 : 1.0;
      const atkVal = (!this.vanillaMode && sk.defScale > 0) ? this.effStat(actor, 'def') : this.effStat(actor, 'atk');
      const effPower = (!this.vanillaMode && sk.defScale > 0) ? sk.defScale : sk.power;
      let defVal = this.effStat(target, 'def');

      let ignoreDef = sk.ignoreDef || 0;
      if (skillId === 'sig_aegis_sunder' && isSurged) {
        ignoreDef = Math.max(ignoreDef, 0.68);
      }
      if (actor.passive?.id === 'faultline') {
        ignoreDef += passiveVal(actor);
      }
      defVal *= Math.max(0.15, 1 - ignoreDef);

      const defFactor = 100 / (100 + defVal * 1.35);
      const rawBase = atkVal * effPower * pierceFalloff * stabMult * defFactor;
      const elMult = getElementMultiplier(effElement, target.element);
      let finalMult = elMult;

      if (elMult > 1.0) {
        triggeredWeak = true;
        finalMult += (actor.weakPct || 0);
        if (actor.passive?.id === 'cinder_surge' || actor.passive?.id === 'solar_collapse') {
          finalMult += passiveVal(actor);
        }
      }

      // Regional Map Battle Modifiers on offensive damage
      if (modId === 'high_tide' && effElement === 'water') finalMult *= 1.12;
      if (modId === 'kindle_updraft' && effElement === 'fire') finalMult *= 1.15;
      if (modId === 'cavern_echo' && (sk.targetType === 'enemy_all' || sk.targetType === 'enemy_row')) finalMult *= 1.12;
      if (modId === 'volcanic_surge' && target.row === 'front') finalMult *= 1.08;

      // Kindle / Wildfire Catalyst (Pyra): bonus damage vs Primed or Burning enemies
      if ((target.prime || targetWasBurning) && (actor.passive?.id === 'kindle' || actor.passive?.id === 'wildfire_catalyst')) {
        finalMult *= 1 + passiveVal(actor);
      }

      // Final Ember & Execute bonus (expanded Boss & Hunted thresholds in Strong Hybrid!)
      const isBossTarget = !!(target.isBoss || target.isGuardian);
      const hpFrac = target.hp / Math.max(1, target.maxHp);
      const finalEmberThresh = this.vanillaMode ? 0.50 : (isBossTarget ? 0.55 : ((target.huntedT || 0) > 0 ? 0.55 : 0.50));
      const execSkillThresh = this.vanillaMode ? 0.40 : (isBossTarget ? 0.55 : ((target.huntedT || 0) > 0 ? 0.55 : 0.40));
      let didExecute = false;
      if (actor.passive?.id === 'final_ember' && hpFrac < finalEmberThresh) {
        finalMult *= 1 + passiveVal(actor);
      }
      if (sk.executeBonus > 0 && hpFrac < execSkillThresh) {
        finalMult *= 1 + sk.executeBonus;
        didExecute = true;
      }

      // Strong Hybrid cross-links, Eclipse Mark, Bespoke Basic modifiers & +SURGE! multipliers
      if (!this.vanillaMode) {
        if (target.staggered) {
          finalMult *= STAGGER_DMG_MULT;
        }
        if (cinderFront && (effElement === 'fire' || target.prime === 'scorched')) {
          finalMult *= 1.15;
        }
        if (actor.side === 'ally' && actor.charId !== 'nyx' && (target.eclipseT || 0) > 0) {
          finalMult *= 1 + (target.eclipseAmp || 0.18);
        }
        if (skillId === 'basic_tailwind_cut' && (target.staggered || (target.debuffs?.spdT || 0) > 0 || !!target.prime)) {
          finalMult *= 1.22;
        }
        if (isSurged) {
          if (skillId === 'sig_undertow_spear') finalMult *= 1.30;
          else if (skillId === 'sig_ashen_guillotine') finalMult *= 1.40;
          else if (skillId === 'sig_absolute_zero') finalMult *= 1.45;
          else if (skillId === 'sig_zephyr_riposte_storm') finalMult *= 1.48;
          else if (skillId === 'sig_caldera_supernova') finalMult *= 1.32;
          else if (skillId === 'sig_worldbreaker_bastion') finalMult *= 1.30;
          else if (skillId === 'sig_prismatic_singularity') finalMult *= 1.28;
        }
      }

      // Ember Thorns: resists melee & pierce, wide open to ranged skills
      const thorned = this._hasEmberThorns(actor, target);
      if (thorned) finalMult *= isMeleeSkill(sk) ? THORNS_MELEE_MULT : THORNS_RANGED_MULT;

      const huntedCritBonus = (!this.vanillaMode && actor.side === 'ally' && (target.huntedT || 0) > 0) ? 0.10 : 0;
      const critChance = actor.crit + (sk.critBonus || 0) + (zephyraFront ? 0.10 : 0) + huntedCritBonus;
      const isCrit = Math.random() < critChance;
      if (isCrit) {
        anyCritThisCast = true;
        let critMult = 1.45;
        if (isSurged && skillId === 'sig_tempest_barrage') critMult += 0.28;
        finalMult *= critMult;
      }

      const variance = 0.94 + Math.random() * 0.12;
      const preMitigation = Math.round(atkVal * effPower * pierceFalloff * stabMult * finalMult * variance);
      let dmg = Math.max(4, Math.round(rawBase * finalMult * variance));

      // Flat bonus damage adders: Bespoke Basics, Tessa Shield-to-DMG, Doran Vengeance, Kael Bloodtide
      if (!this.vanillaMode && actor.side === 'ally') {
        if (skillId === 'basic_obsidian_maul') {
          dmg += Math.round(this.effStat(actor, 'def') * 0.85 * defFactor * elMult * variance);
        } else if (skillId === 'basic_faultline_cleave' && (actor.shield || 0) > 0) {
          dmg += Math.round(Math.min(this.effStat(actor, 'atk') * 1.4, actor.shield * 0.28) * defFactor * variance);
        }
        if (sk.shieldToDmgPct > 0 && squadShieldTotal > 0) {
          const shieldBonus = Math.round(Math.min(atkVal * 4.0, squadShieldTotal * sk.shieldToDmgPct) * defFactor * variance);
          dmg += shieldBonus;
        }
        if (doranVengeanceBonusPerTarget > 0) {
          dmg += Math.round(doranVengeanceBonusPerTarget * defFactor * (isSurged ? 1.30 : 1.0));
        }
        if (kaelBloodtideBonus > 0) {
          dmg += Math.round(kaelBloodtideBonus * pierceFalloff * defFactor);
        }
      }

      const mitigated = Math.max(0, preMitigation - dmg);

      // Nyx Eclipse Siphon: Shatter & Steal enemy Shields (50% shared to non-Doran squad!) + Steal Buffs
      if (!this.vanillaMode && actor.side === 'ally' && sk.shatterShields && target.shield > 0) {
        const stolen = Math.round(target.shield * 0.50);
        target.shield = 0;
        target.shellActive = false;
        this.pushFloater(target, 'SHIELD STOLEN!', '#e879f9', true);
        if (stolen > 0 && actor.charId === 'nyx') {
          const eligible = this.living('ally').filter(a => a.charId !== 'doran');
          const perAlly = Math.round(stolen / Math.max(1, eligible.length));
          for (const a of eligible) {
            this._applyAllyShieldWithBomb(a, perAlly, 'STOLEN');
          }
        }
      }
      if (!this.vanillaMode && actor.side === 'ally' && sk.stealBuffs && target.side === 'enemy') {
        for (const stKey of ['atk', 'def', 'spd']) {
          const tKey = `${stKey}T`;
          if ((target.buffs?.[tKey] || 0) > 0 && (target.buffs?.[stKey] || 0) > 0) {
            const val = target.buffs[stKey];
            target.buffs[stKey] = 0;
            target.buffs[tKey] = 0;
            this.pushFloater(target, `STOLE +${stKey.toUpperCase()}!`, '#e879f9');
            for (const a of this.living('ally')) {
              a.buffs[stKey] = Math.max(a.buffs[stKey] || 0, val);
              a.buffs[tKey] = Math.max(a.buffs[tKey] || 0, 2);
              if (a === actor) freshEffects.buffs.add(tKey);
            }
          }
        }
      }

      // Shield damage multipliers: Stone Shell, Null Facet (vanilla), or Eclipse Weave (+60% +15%/T)
      const isNyxWeave = !this.vanillaMode && actor.passive?.id === 'eclipse_weave';
      const nullFacet = actor.passive?.id === 'null_facet' && target.shield > 0;
      const shellMult = this._shellDamageMult(sk, effElement, target);
      const nyxShieldMult = isNyxWeave && target.shield > 0 ? (1 + 0.60 + ((actor.tier || 1) - 1) * 0.15) : 1.0;
      const shieldDmgMult = shellMult * (nullFacet ? 1 + passiveVal(actor) : 1.0) * nyxShieldMult;

      const dmgRes = this.applyDamageToUnit(target, dmg, mitigated, actor, decay, {
        isWeak: elMult > 1.0,
        xpMult: 0.65,
        shieldDmgMult,
        isAoE,
      });
      totalDmgDealtThisCast += dmg;

      // Nyx Eclipse Weave passive: steals 45% of shield absorbed on non-shatter hits & stamps Eclipse Mark
      if (isNyxWeave && actor.side === 'ally') {
        if (dmgRes.shieldAbsorbed > 0 && !sk.shatterShields) {
          const eligible = this.living('ally').filter(a => a.charId !== 'doran');
          const share = Math.round((dmgRes.shieldAbsorbed * 0.45) / Math.max(1, eligible.length));
          for (const a of eligible) {
            this._applyAllyShieldWithBomb(a, share, 'SIPHON');
          }
        }
        if (target.hp > 0 && target.side === 'enemy') {
          target.eclipseT = Math.max(target.eclipseT || 0, (skillId === 'sig_event_horizon' && isSurged) ? 3 : 2);
          target.eclipseAmp = Math.max(target.eclipseAmp || 0, passiveVal(actor));
          this.metrics.eclipseMarks += 1;
          this.pushFloater(target, 'ECLIPSE MARK', '#c084fc');
        }
      }

      if (target.hp <= 0) anyKillThisCast = true;
      else if (!firstHitTarget) firstHitTarget = target;

      if (dmgRes.shieldBroken && shieldDmgMult > 1.0) {
        this.pushFloater(target, shellMult > 1.0 ? 'SHELL SHATTERED!' : 'SHIELD BREAK!', shellMult > 1.0 ? '#f59e0b' : '#e879f9', true);
        if (shellMult > 1.0) this.addLog(`${actor.name}'s ${castName} shatters ${target.name}'s Shell!`);
      } else if (shellMult >= SHELL_BREAK_MULT) {
        this.pushFloater(target, `SHELL CRACK ×${SHELL_BREAK_MULT}!`, '#f59e0b', true);
      }

      // Pyra Wildfire Catalyst passive: Fire hits stack amplified Burn (+32%/hit up to 2.1x)
      if (!this.vanillaMode && actor.side === 'ally' && actor.passive?.id === 'wildfire_catalyst' && effElement === 'fire' && target.hp > 0) {
        const baseBurn = Math.round(this.effStat(actor, 'atk') * (0.28 + ((actor.tier || 1) - 1) * 0.04));
        if (target.debuffs.burnT > 0) {
          target.debuffs.burn = Math.min(Math.round(baseBurn * 2.1), Math.round(Math.max(target.debuffs.burn, baseBurn) * 1.32));
          target.debuffs.burnT = Math.max(target.debuffs.burnT, sk.burnAllTurns || 2);
        } else {
          target.debuffs.burn = Math.max(target.debuffs.burn, baseBurn);
          target.debuffs.burnT = Math.max(target.debuffs.burnT, sk.burnAllTurns || 2);
        }
        target.debuffs.burnSourceUid = actor.uid;
      } else if (!this.vanillaMode && sk.burnAllTurns > 0 && target.hp > 0) {
        target.debuffs.burn = Math.max(target.debuffs.burn, Math.round(this.effStat(actor, 'atk') * 0.34));
        target.debuffs.burnT = Math.max(target.debuffs.burnT, sk.burnAllTurns);
        target.debuffs.burnSourceUid = actor.uid;
      }

      // Pyra 3F Pyroclasm Catalyst: Immediate Burn tick (2x when Surged!) WITHOUT removing Burn!
      if (!this.vanillaMode && actor.side === 'ally' && sk.tickBurnImmediate && target.hp > 0 && target.debuffs.burnT > 0) {
        const ticks = isSurged ? 2 : 1;
        const tickBase = Math.round(target.debuffs.burn * (1.35 + (actor.reactionPct || 0) * 0.22));
        const eclipseMult = (target.eclipseT || 0) > 0 ? (1 + (target.eclipseAmp || 0.18)) : 1.0;
        const tickDmg = Math.max(8, Math.round(tickBase * ticks * eclipseMult));
        this.applyDamageToUnit(target, tickDmg, 0, actor, decay, { xpMult: 0.65, isAoE });
        this.pushFloater(target, `-${tickDmg} ${isSurged ? '2× BURN!' : 'BURN TICK'}`, '#fb923c', isSurged);
        if (target.hp <= 0) anyKillThisCast = true;
      }

      // Ignis 6F Caldera Supernova: Consume ALL Burns on board for colossal burst!
      if (!this.vanillaMode && actor.side === 'ally' && sk.consumeAllBurns && target.hp > 0 && target.debuffs.burnT > 0) {
        const hpSlice = Math.min(Math.round(atkVal * 2.4), Math.round(target.maxHp * 0.05));
        const boardMult = 1 + Math.max(0, boardBurnCount - 1) * 0.12;
        const eclipseMult = (target.eclipseT || 0) > 0 ? (1 + (target.eclipseAmp || 0.18)) : 1.0;
        const detDmg = Math.max(10, Math.round((target.debuffs.burn * target.debuffs.burnT * 1.80 + hpSlice) * boardMult * eclipseMult));
        target.debuffs.burn = 0;
        target.debuffs.burnT = 0;
        target.debuffs.burnSourceUid = null;
        this.applyDamageToUnit(target, detDmg, 0, actor, decay, { xpMult: 0.65, isAoE });
        this.pushFloater(target, `-${detDmg} SUPERNOVA!`, '#ef4444', true);
        if (target.hp <= 0) anyKillThisCast = true;
      }

      // Generic Burn Detonation fallback if any skill uses detonateBurn
      if (!this.vanillaMode && sk.detonateBurn && target.hp > 0 && target.debuffs.burnT > 0) {
        const hpSlice = Math.min(Math.round(atkVal * 2.2), Math.round(target.maxHp * 0.04));
        const detDmg = Math.max(8, Math.round(target.debuffs.burn * target.debuffs.burnT * 1.65) + hpSlice);
        this.applyDamageToUnit(target, detDmg, 0, actor, decay, { xpMult: 0.65, isAoE });
        this.pushFloater(target, `-${detDmg} DETONATE!`, '#f97316', true);
        if (target.hp <= 0) anyKillThisCast = true;
      }

      // Apply AoE stat debuffs (Absolute Zero -SPD, Eclipse Siphon -DEF, Undertow Spear -DEF/-ATK)
      if (!this.vanillaMode && sk.debuffAll && target.hp > 0) {
        const dStat = sk.debuffAll.stat;
        const dKey = dStat + 'T';
        target.debuffs[dStat] = Math.max(target.debuffs[dStat] || 0, sk.debuffAll.pct);
        target.debuffs[dKey] = Math.max(target.debuffs[dKey] || 0, sk.debuffAll.turns);
        this.pushFloater(target, `-${dStat.toUpperCase()}`, '#38bdf8');
      }
      if (!this.vanillaMode && sk.debuffAtkAll && target.hp > 0) {
        target.debuffs.atk = Math.max(target.debuffs.atk || 0, sk.debuffAtkAll.pct);
        target.debuffs.atkT = Math.max(target.debuffs.atkT || 0, sk.debuffAtkAll.turns);
        this.pushFloater(target, '-ATK', '#38bdf8');
      }

      // Kael Front-Row Soak Sustain Aura: Back-row hits vs Soaked heal Front Row 8% HP (1x/turn) & feed Bloodtide!
      if (!this.vanillaMode && actor.side === 'ally' && actor.row === 'back' && targetWasSoaked && dmg > 0 && this.kaelHealTurn !== this.turnCount) {
        const kael = this._getLivingAlly('kael');
        if (kael && kael.row === 'front') {
          this.kaelHealTurn = this.turnCount;
          for (const frontAlly of this.living('ally').filter(a => a.row === 'front')) {
            const hAmt = Math.max(5, Math.round(frontAlly.maxHp * 0.08));
            const missing = Math.max(0, frontAlly.maxHp - frontAlly.hp);
            frontAlly.hp = Math.min(frontAlly.maxHp, frontAlly.hp + hAmt);
            this.pushFloater(frontAlly, `+${hAmt} UNDERTOW`, '#38bdf8');
            if (hAmt > missing) this._feedKaelBloodtide(frontAlly, hAmt - missing);
          }
        }
      }

      // Kindle Updraft modifier: Water skills hitting Burning foes heal the caster for 6% max HP
      if (modId === 'kindle_updraft' && effElement === 'water' && targetWasBurning && dmg > 0 && actor.hp > 0) {
        const healAmt = Math.max(3, Math.round(actor.maxHp * 0.06));
        const missing = actor.maxHp - actor.hp;
        actor.hp = Math.min(actor.maxHp, actor.hp + healAmt);
        this.pushFloater(actor, `+${healAmt} STEAM`, '#38bdf8');
        this.pushFx('heal_spark', { fromUnit: target, toUnit: actor, color: '#38bdf8', dur: 0.36 });
        if (actor.side === 'ally' && missing > 0) {
          actor.xpLog.healed += Math.min(missing, healAmt) * 0.7 * decay;
        }
        if (healAmt > missing) this._feedKaelBloodtide(actor, healAmt - missing);
      }

      // Lifesteal, Bloodtide Undertow Drain (Kael), and Surged Crucible Vow Drain (Cinder)
      let stealPct = sk.lifesteal || 0;
      if (actor.passive?.id === 'undertow' && target.prime === 'soaked') {
        stealPct += passiveVal(actor);
      } else if (!this.vanillaMode && actor.passive?.id === 'bloodtide_undertow' && (targetWasSoaked || targetWasDebuffed)) {
        const missingPct = Math.max(0, 1 - actor.hp / Math.max(1, actor.maxHp));
        const steps = Math.min(4, Math.floor(missingPct / 0.15));
        stealPct += passiveVal(actor) + steps * 0.10;
      }
      if (!this.vanillaMode && skillId === 'sig_crucible_vow' && isSurged) {
        stealPct += 0.25;
      }
      if (stealPct > 0 && dmg > 0 && actor.hp > 0) {
        const healAmt = Math.max(3, Math.round(dmg * stealPct));
        const missing = Math.max(0, actor.maxHp - actor.hp);
        actor.hp = Math.min(actor.maxHp, actor.hp + healAmt);
        this.pushFloater(actor, `+${healAmt}`, '#4ade80');
        this.pushFx('heal_spark', { fromUnit: target, toUnit: actor, color: '#4ade80', dur: 0.36 });
        if (actor.side === 'ally' && missing > 0) {
          actor.xpLog.healed += Math.min(missing, healAmt) * 0.7 * decay;
        }
        if (healAmt > missing) this._feedKaelBloodtide(actor, healAmt - missing);
      }

      // Floater text
      const shown = shellMult !== 1.0 ? Math.max(1, dmgRes.shieldAbsorbed + dmgRes.hpDmg) : dmg;
      let label = `-${shown}`;
      let color = '#f8fafc';
      if (didExecute) { label = `-${shown} EXEC!`; color = '#fb7185'; }
      else if (elMult > 1.0) { label = `-${shown} WEAK!`; color = '#facc15'; }
      else if (shellMult < 1.0) { label = `-${shown} SHELL`; color = '#94a3b8'; }
      else if (elMult < 1.0) { label = `-${shown} RES`; color = '#94a3b8'; }
      if (isCrit) { label = `${label} ★`; color = '#fb923c'; }
      this.pushFloater(target, label, color, elMult > 1.0 || isCrit || didExecute);

      // Pushback from skill (Rime Needle is dedicated so it can push foes into STAGGER!)
      if (sk.pushback && target.hp > 0) {
        this._knockback(target, sk.pushback, 0, { dedicated: skillId === 'basic_rime_needle' });
        if (actor.side === 'ally') offTacticsXp += 8 * decay;
      }

      // Stun from skill (Absolute Singularity enemies are immune)
      if (sk.stun && target.hp > 0 && !(target.side === 'enemy' && this._hasTowerAffix('absolute_singularity'))) {
        target.stunT = Math.max(target.stunT || 0, Number(sk.stun) || 1);
        this.pushFloater(target, 'STUNNED!', '#facc15');
        if (actor.side === 'ally') offTacticsXp += 12 * decay;
      }

      // Frost Lock mechanic: host hits drain -16% turn gauge from hero
      if (actor.side === 'enemy' && target.side === 'ally' && dmg > 0 && target.hp > 0 && this._hasFrostLock(actor)) {
        this._knockback(target, FROST_LOCK_DRAIN);
        this.pushFloater(target, `CHILL -${FROST_LOCK_DRAIN}%`, '#38bdf8');
        this.pushFx('ring', { fromUnit: actor, toUnit: target, color: '#38bdf8', label: 'FROST', dur: 0.34 });
      }

      // Frost Lock counterplay: Fire hits shatter Frost Lock for 2 turns, deal stagger dmg, grant +20% turn gauge
      if (actor.side === 'ally' && effElement === 'fire' && targetHadFrostLock) {
        target.frostBrokenT = 2;
        actor.gauge = Math.min(99, actor.gauge + 20);
        let staggerDmg = 0;
        if (target.hp > 0) {
          staggerDmg = Math.max(8, Math.round(target.maxHp * FROST_STAGGER_PCT));
          this.applyDamageToUnit(target, staggerDmg, 0, actor, decay, { xpMult: 0.75 });
        }
        this.pushFloater(target, staggerDmg > 0 ? `FROST SHATTERED! -${staggerDmg}` : 'FROST SHATTERED!', '#fb923c', true);
        this.pushFloater(actor, '+20% TURN', '#34d399');
        this.pushFx('reaction_burst', { fromUnit: actor, toUnit: target, color: '#fb923c', label: 'THAWED', dur: 0.45 });
        this.showBanner(`Frost Lock SHATTERED! ${actor.name} gains +20% Turn Gauge!`, '#fb923c');
        this.addLog(`${actor.name}'s Fire shatters ${target.name}'s Frost Lock for 2 turns${staggerDmg > 0 ? ` (-${staggerDmg})` : ''} (+20% Turn)!`);
        offTacticsXp += 20 * decay;
        this.shake = Math.max(this.shake, 0.25);
      }

      // Permafrost (Veyra) passive: every damaging hit chills target (-12% - 2%/Tier Turn Gauge)
      if (actor.passive?.id === 'permafrost' && target.hp > 0 && dmg > 0) {
        const chillPct = Math.round(passiveVal(actor) * 100);
        this._knockback(target, chillPct);
        this.pushFloater(target, `CHILL -${chillPct}%`, '#38bdf8');
        if (actor.side === 'ally') offTacticsXp += 6 * decay;
      }

      // Obsidian Vengeance (Strong Hybrid Doran) OR Thornhide (vanilla Doran) reflect passive
      if (!this.vanillaMode && target.passive?.id === 'obsidian_vengeance' && dmg > 0 && actor.hp > 0 && actor !== target) {
        const noShield = !targetHadShieldBeforeHit;
        const mult = noShield ? 1.50 : 1.0;
        const spikeBonusPct = (target.obsidianSpikes || 0) * 0.08;
        const defThorns = Math.round(this.effStat(target, 'def') * 0.32);
        const reflectDmg = Math.max(4, Math.round((dmg * (passiveVal(target) + spikeBonusPct) + defThorns) * mult));
        this.applyDamageToUnit(actor, reflectDmg, 0, target, decay, { xpMult: 0.55, isAssist: true });
        this.pushFloater(actor, `-${reflectDmg} ${noShield ? 'OBSIDIAN 1.5×' : 'THORNS'}`, '#ca8a04', noShield);
        this.pushFx('ring', { fromUnit: target, toUnit: actor, color: '#ca8a04', dur: 0.32 });
        if (target.side === 'ally') {
          target.vengeancePool = Math.min(Math.round(target.maxHp * 1.8), (target.vengeancePool || 0) + reflectDmg);
          if (this.doranConduitTurn !== this.turnCount) {
            this.doranConduitTurn = this.turnCount;
            this._addFocus(1, target, '+1 FOC VENGEANCE');
          }
        }
      } else if (target.passive?.id === 'thornhide' && dmg > 0 && actor.hp > 0 && actor !== target) {
        const reflectDmg = Math.max(2, Math.round(dmg * passiveVal(target)));
        this.applyDamageToUnit(actor, reflectDmg, 0, target, decay, { xpMult: 0.55, isAssist: true });
        this.pushFloater(actor, `-${reflectDmg} THORNS`, '#f59e0b');
        this.pushFx('ring', { fromUnit: target, toUnit: actor, color: '#f59e0b', dur: 0.32 });
      }

      // Riposte (Kestrel) passive: 100% with +ATK buff or Riposte Stance, else 28% (+4%/T) for 85% ATK (60% in vanilla)
      if (target.passive?.id === 'riposte' && target.hp > 0 && actor.hp > 0 && actor !== target) {
        const guaranteed = !this.vanillaMode && ((target.buffs?.atkT || 0) > 0 || (target.riposteStanceT || 0) > 0);
        const procChance = guaranteed ? 1.0 : passiveVal(target);
        if (Math.random() < procChance) {
          const cAtk = this.effStat(target, 'atk');
          const cDef = this.effStat(actor, 'def');
          const cElMult = getElementMultiplier(target.element, actor.element);
          const cMult = this.vanillaMode ? 0.60 : 0.85;
          const cDmg = Math.max(4, Math.round(cAtk * cMult * (100 / (100 + cDef * 1.35)) * cElMult));
          this.applyDamageToUnit(actor, cDmg, 0, target, decay, { isWeak: cElMult > 1.0, xpMult: 0.65, isAssist: true });
          target.lunge = 0.7;
          this.pushFloater(actor, `RIPOSTE! -${cDmg}`, '#34d399', true);
          this.pushFx('slash', { fromUnit: target, toUnit: actor, color: '#34d399', label: 'RIPOSTE', dur: 0.32 });
          this.addLog(`${target.name} counters ${actor.name} with Riposte (-${cDmg})!`);
        }
      }

      // Mirror Counter mechanic: AoE/Row/Break/Pierce/Dispel shatters Mirror Ward safely; single-target triggers 55% ATK counter
      if (targetHadMirror && actor !== target) {
        if (this._isMirrorBreaker(sk, skillId)) {
          target.mirrorActive = false;
          this.pushFloater(target, 'MIRROR SHATTERED!', '#38bdf8', true);
          this.pushFx('ring', { fromUnit: actor, toUnit: target, color: '#38bdf8', label: 'SHATTER', dur: 0.42 });
          this.showBanner(`${actor.name} shattered ${target.name}'s Mirror Ward!`, '#38bdf8');
          this.addLog(`${actor.name}'s ${castName} shatters ${target.name}'s Mirror Ward!`);
          if (actor.side === 'ally') offTacticsXp += 18 * decay;
        } else if (target.hp > 0 && actor.hp > 0) {
          const cAtk = this.effStat(target, 'atk');
          const cDef = this.effStat(actor, 'def');
          const cElMult = getElementMultiplier(target.element, actor.element);
          const cDmg = Math.max(4, Math.round(cAtk * MIRROR_COUNTER_MULT * (100 / (100 + cDef * 1.35)) * cElMult));
          this.applyDamageToUnit(actor, cDmg, 0, target, decay, { isWeak: cElMult > 1.0, xpMult: 0, isAssist: true });
          target.lunge = 0.75;
          this.pushFloater(actor, `MIRROR COUNTER! -${cDmg}`, '#e879f9', true);
          this.pushFx('slash', { fromUnit: target, toUnit: actor, color: '#e879f9', label: 'COUNTER', dur: 0.36 });
          this.addLog(`${target.name}'s Mirror Ward counters ${actor.name} (-${cDmg})!`);
        }
      }

      // Ember Thorns Guardian mechanic: melee & pierce attackers burn for a chunk of their own max HP
      if (thorned && isMeleeSkill(sk) && actor.hp > 0) {
        const thornDmg = Math.max(4, Math.round(actor.maxHp * THORNS_RECOIL_PCT));
        this.applyDamageToUnit(actor, thornDmg, 0, target, decay, { xpMult: 0, isAssist: true });
        this.pushFloater(actor, `Ember Thorns! -${thornDmg}`, '#fb923c', true);
        this.pushFx('ring', { fromUnit: target, toUnit: actor, color: '#fb923c', label: 'THORNS', dur: 0.4 });
        this.addLog(`Ember Thorns! ${target.name} burns ${actor.name} for ${thornDmg}. Ranged skills are safe.`);
      }

      // === ELEMENTAL REACTION CHECK ===
      const reaction = resolveReaction(target.prime, effElement);
      if (reaction && !this.vanillaMode && actor.side === 'ally' && (sk.preservePrimes || isNyxWeave)) {
        // Nyx Eclipse Weave NEVER consumes Primes — refracts for a small Echo and leaves Prime intact for carries!
        if (target.hp > 0) {
          const echoDmg = Math.max(4, Math.round(dmg * 0.16));
          this.applyDamageToUnit(target, echoDmg, 0, actor, decay, { xpMult: 0.50, isAoE });
          this.pushFloater(target, `-${echoDmg} REFRACT`, '#c084fc');
          if (target.hp <= 0) anyKillThisCast = true;
        }
      } else if (reaction) {
        triggeredReaction = true;
        if (actor.side === 'ally') this.allyReactionsTriggered += 1;
        target.prime = null;

        const undercurrentBonus = actor.passive?.id === 'undercurrent' ? passiveVal(actor) : 0;
        const vexShatterBonus = (!this.vanillaMode && actor.passive?.id === 'refraction' && reaction.id === 'shatter')
          ? (0.12 + ((actor.tier || 1) - 1) * 0.03)
          : 0;
        const eclipseRxBonus = (!this.vanillaMode && actor.side === 'ally' && actor.charId !== 'nyx' && (target.eclipseT || 0) > 0)
          ? 0.25
          : 0;
        const basicRxBonus = (!this.vanillaMode && skillId === 'basic_maelstrom_bolt') ? 0.20 : 0;
        let surgeRxBonus = 0;
        if (isSurged) {
          if (skillId === 'sig_caldera_supernova' || skillId === 'sig_abyssal_cataclysm') surgeRxBonus = 0.35;
        }
        const reactionBase = reaction.effect === 'burst' ? preMitigation : dmg;
        let rDmg = Math.max(6, Math.round(reactionBase * reaction.bonusMult * (1 + (actor.reactionPct || 0) + undercurrentBonus + vexShatterBonus + eclipseRxBonus + basicRxBonus + surgeRxBonus)));

        if (modId === 'high_tide' && reaction.id === 'mire') rDmg = Math.round(rDmg * 1.20);
        if (modId === 'prism_refraction') rDmg = Math.round(rDmg * 1.18);

        if (actor.side === 'enemy' && target.side === 'ally' && reaction.effect === 'burst') {
          rDmg = Math.min(rDmg, Math.max(8, Math.round(target.maxHp * 0.38)));
        }

        if (target.hp > 0) {
          this.applyDamageToUnit(target, rDmg, 0, actor, decay, {
            isWeak: false,
            xpMult: 0.75,
            shieldDmgMult: this._shellDamageMult(sk, effElement, target),
            isAoE,
          });
          if (target.hp <= 0) anyKillThisCast = true;
          this.pushFloater(target, `${reaction.name}! -${rDmg}`, reaction.color, true);
          this.addLog(`REACTION: ${reaction.name} on ${target.name} (-${rDmg})!`);
        } else {
          this.pushFloater(target, `${reaction.name}!`, reaction.color, true);
          this.addLog(`REACTION: ${reaction.name} detonates on ${target.name}!`);
        }

        this.pushFx('reaction_burst', { fromUnit: actor, toUnit: target, color: reaction.color, label: reaction.name, dur: 0.55 });
        this.showBanner(`${reaction.name}! ${reaction.desc}`, reaction.color);
        this.shake = 0.35;

        if (actor.side === 'ally') {
          offTacticsXp += 20 * decay;
          if (modId === 'prism_refraction' && this._prismRefractTurn !== this.turnCount) {
            this._prismRefractTurn = this.turnCount;
            this._addFocus(1, actor, '+1 FOCUS');
          }
          // Corvus Hybrid Re-Soak: 60% chance (100% on Abyssal Cataclysm) to re-Soak target after Reaction!
          if (!this.vanillaMode && target.hp > 0 && actor.charId === 'corvus') {
            const reSoakChance = skillId === 'sig_abyssal_cataclysm' ? 1.0 : 0.60;
            if (Math.random() < reSoakChance) {
              target.prime = 'soaked';
              this.pushFloater(target, 'RE-SOAKED!', '#38bdf8');
            }
          }
        }

        if (reaction.effect === 'row_burn') {
          const rowPeers = this.living(target.side).filter(u => u.row === target.row);
          for (const peer of rowPeers) {
            peer.debuffs.burn = Math.max(peer.debuffs.burn, Math.round(atkVal * 0.32));
            peer.debuffs.burnT = Math.max(peer.debuffs.burnT, 2);
            peer.debuffs.burnSourceUid = actor.uid;
            if (peer !== target) {
              const spread = Math.round(rDmg * 0.6);
              this.applyDamageToUnit(peer, spread, 0, actor, decay, { xpMult: 0.65, isAoE: true });
              if (peer.hp <= 0) anyKillThisCast = true;
              this.pushFloater(peer, `-${spread} WILDFIRE`, '#fb923c');
              this.pushFx('reaction_burst', { fromUnit: target, toUnit: peer, color: '#f97316', label: 'WILDFIRE', dur: 0.42 });
            }
          }
        } else if (reaction.effect === 'weaken' && target.hp > 0) {
          target.debuffs.atk = 0.25;
          target.debuffs.atkT = 2;
        } else if (reaction.effect === 'pushback' && target.hp > 0) {
          this._knockback(target, 35);
          this.pushFloater(target, '-35% TURN', '#eab308');
        } else if (reaction.effect === 'shred' && target.hp > 0) {
          target.debuffs.def = 0.30;
          target.debuffs.defT = 2;
        } else if (reaction.effect === 'slow' && target.hp > 0) {
          target.debuffs.spd = 0.25;
          target.debuffs.spdT = 2;
        } else if (reaction.effect === 'refund_focus') {
          if (actor.side === 'ally') {
            if (this.vanillaMode || prismShatterFocusProcs < 2) {
              prismShatterFocusProcs += 1;
              this._addFocus(1, actor, '+1 FOCUS');
            }
            if (actor.passive?.id === 'refraction' && (this.vanillaMode || prismRefractProcs < 2)) {
              prismRefractProcs += 1;
              const boost = Math.round(passiveVal(actor) * 100);
              actor.gauge = Math.min(99, actor.gauge + boost);
              this.pushFloater(actor, `REFRACT +${boost}%`, '#e879f9', true);
            }
          }
        }
      } else if (sk.primeChance && target.hp > 0) {
        const primeId = ELEMENTS[effElement]?.prime;
        if (primeId && Math.random() < sk.primeChance) {
          target.prime = primeId;
          if (actor.side === 'ally') offTacticsXp += 8 * decay;
        }
      }

      // === CHARGE INTERRUPT (Overdrive Charge + Standard Boss Charge) ===
      if (target.hp > 0 && targetWasCharging && target.charging) {
        const isOverdriveTarget = this.squadDef?.mechanic === 'telegraphed_overdrive' && this._isMechanicHost(target);
        if (isOverdriveTarget) {
          if (this._isOverdriveInterrupt(sk, actor, reaction)) {
            target.charging = false;
            const staggerDmg = Math.max(8, Math.round(target.maxHp * OVERDRIVE_STAGGER_PCT));
            this.applyDamageToUnit(target, staggerDmg, 0, actor, decay, { xpMult: 0.8 });
            this._knockback(target, OVERDRIVE_PUSHBACK);
            if (actor.side === 'ally') {
              this._addFocus(1, null, '');
              actor.xpLog.tactics += 35 * decay;
            }
            this.pushFloater(target, `INTERRUPTED! -${staggerDmg}`, '#38bdf8', true);
            this.pushFx('ring', { fromUnit: actor, toUnit: target, color: '#38bdf8', label: 'STAGGERED', dur: 0.55 });
            this.showBanner('INTERRUPTED! Staggered!', '#38bdf8');
            this.addLog(`${actor.name} interrupted ${target.name}'s Overdrive (-${staggerDmg} Stagger, -${OVERDRIVE_PUSHBACK}% Turn)!`);
            this.shake = 0.45;
          }
        } else {
          const canInterrupt = target.element === 'prism' ? !!reaction : (elMult > 1.0 || !!reaction);
          if (canInterrupt) {
            target.charging = false;
            this._knockback(target, 30);
            if (actor.side === 'ally') {
              this._addFocus(1, null, '');
              actor.xpLog.tactics += 35 * decay;
            }
            this.pushFloater(target, 'INTERRUPTED!', '#38bdf8', true);
            this.pushFx('ring', { fromUnit: actor, toUnit: target, color: '#38bdf8', label: 'INTERRUPTED', dur: 0.55 });
            this.showBanner(`INTERRUPTED ${target.name}'s charge! (+1 Focus)`, '#38bdf8');
            this.addLog(`${actor.name} interrupted ${target.name}'s charge!`);
            this.shake = 0.4;
          }
        }
      }
    }

    // === POST-HIT STRONG HYBRID SIGNATURES, ULTIMATES & 19 BESPOKE BASIC RIDERS ===
    if (!this.vanillaMode && actor.side === 'ally' && actor.hp > 0) {
      if (sk.selfShieldScale > 0) {
        const shieldAmt = Math.round((actor.maxHp * sk.selfShieldScale + this.effStat(actor, 'def') * 0.65) * (1 + (actor.shieldPct || 0)) * stabMult);
        this._applyAllyShieldWithBomb(actor, shieldAmt, 'SHD');
      }
      if (sk.selfHealScale > 0) {
        const hAmt = Math.round(actor.maxHp * sk.selfHealScale * (1 + (actor.healPct || 0)));
        actor.hp = Math.min(actor.maxHp, actor.hp + hAmt);
        this.pushFloater(actor, `+${hAmt} HP`, '#4ade80');
      }
      if (sk.shieldAllScale > 0) {
        const shieldAmt = Math.round((actor.maxHp * sk.shieldAllScale + this.effStat(actor, 'def') * 0.7) * (1 + (actor.shieldPct || 0)) * stabMult);
        for (const a of this.living('ally')) {
          this._applyAllyShieldWithBomb(a, shieldAmt, 'SHD');
        }
      }
      if (sk.tauntTurns > 0) {
        actor.tauntT = Math.max(actor.tauntT, sk.tauntTurns);
        freshEffects.taunt = true;
        this.pushFloater(actor, 'TAUNT', '#f59e0b');
      }
      if (sk.buffAll) {
        const statKey = sk.buffAll.stat;
        const tKey = statKey + 'T';
        for (const a of this.living('ally')) {
          a.buffs[statKey] = Math.max(a.buffs[statKey] || 0, sk.buffAll.pct);
          a.buffs[tKey] = Math.max(a.buffs[tKey] || 0, sk.buffAll.turns);
          if (a === actor) freshEffects.buffs.add(tKey);
          this.pushFloater(a, `+${statKey.toUpperCase()}`, '#e879f9');
        }
      }
      if (sk.reapplySoakAll) {
        for (const foe of this.living('enemy')) {
          foe.prime = 'soaked';
        }
      }

      // Doran Obsidian Cataclysm always grants +35% DEF (2t)
      if (skillId === 'sig_worldbreaker_bastion') {
        actor.buffs.def = Math.max(actor.buffs.def || 0, 0.35);
        actor.buffs.defT = Math.max(actor.buffs.defT || 0, 2);
        freshEffects.buffs.add('defT');
        this.pushFloater(actor, '+35% DEF', '#ca8a04');
      }

      // Specific Offensive +SURGE! payoffs
      if (isSurged) {
        if (skillId === 'sig_crucible_vow') {
          for (const frontAlly of this.living('ally').filter(a => a.row === 'front')) {
            const healAmt = Math.round(frontAlly.maxHp * 0.15);
            const missing = Math.max(0, frontAlly.maxHp - frontAlly.hp);
            frontAlly.hp = Math.min(frontAlly.maxHp, frontAlly.hp + healAmt);
            this.pushFloater(frontAlly, `+${healAmt} HEARTH`, '#4ade80');
            if (healAmt > missing) this._feedKaelBloodtide(frontAlly, healAmt - missing);
          }
          const frontPartner = this.living('ally').find(a => a !== actor && a.row === 'front');
          if (frontPartner) {
            frontPartner.hearthStacks = Math.max(frontPartner.hearthStacks || 0, actor.hearthStacks || 0);
            this.pushFloater(frontPartner, `HEARTH ×${frontPartner.hearthStacks}`, '#ef4444');
          }
          if (primaryTarget && primaryTarget.hp > 0) {
            primaryTarget.debuffs.burn = Math.max(primaryTarget.debuffs.burn, Math.round(this.effStat(actor, 'atk') * 0.30));
            primaryTarget.debuffs.burnT = Math.max(primaryTarget.debuffs.burnT, 2);
            primaryTarget.debuffs.burnSourceUid = actor.uid;
          }
        } else if (skillId === 'sig_undertow_spear') {
          for (const frontAlly of this.living('ally').filter(a => a.row === 'front')) {
            const hAmt = Math.round(frontAlly.maxHp * 0.18);
            const missing = Math.max(0, frontAlly.maxHp - frontAlly.hp);
            frontAlly.hp = Math.min(frontAlly.maxHp, frontAlly.hp + hAmt);
            this.pushFloater(frontAlly, `+${hAmt} SURGE`, '#38bdf8');
            if (hAmt > missing) this._feedKaelBloodtide(frontAlly, hAmt - missing);
          }
          actor.gauge = Math.min(99, actor.gauge + 20);
          this.pushFloater(actor, '+20% GAUGE', '#38bdf8');
        } else if (skillId === 'sig_vortex_guard') {
          this.exposedBackRowT = Math.max(this.exposedBackRowT, 2);
          this.pushFloater(actor, 'BACK EXPOSED!', '#34d399', true);
          this.showBanner('Back Row EXPOSED! Melee & Pierce skills can target enemy Back Row for 2 turns!', '#34d399');
        } else if (skillId === 'sig_aegis_sunder') {
          const shAmt = Math.round(actor.maxHp * 0.12 * (1 + (actor.shieldPct || 0)));
          for (const friend of this.living('ally')) {
            if (friend.charId === 'doran') continue;
            this._applyAllyShieldWithBomb(friend, shAmt, 'AEGIS');
          }
        } else if (skillId === 'sig_pyroclasm_nova') {
          for (const foe of this.living('enemy')) {
            foe.debuffs.atk = Math.max(foe.debuffs.atk || 0, 0.18);
            foe.debuffs.atkT = Math.max(foe.debuffs.atkT || 0, 2);
          }
          this._addFocus(1, actor, '+1 FOC CATALYST');
        } else if (skillId === 'sig_caldera_supernova') {
          this._addFocus(2, actor, '+2 FOC METEOR');
        } else if (skillId === 'sig_abyssal_cataclysm') {
          this._addFocus(1, actor, '+1 FOC SURGE');
        } else if (skillId === 'sig_ashen_guillotine' && anyKillThisCast) {
          this._addFocus(2, actor, '+2 FOC EXEC');
        } else if (skillId === 'sig_absolute_zero') {
          for (const foe of this.living('enemy')) {
            if (foe.debuffs.atkT > 0) foe.debuffs.atkT += 1;
            if (foe.debuffs.defT > 0) foe.debuffs.defT += 1;
            if (foe.debuffs.spdT > 0) foe.debuffs.spdT += 1;
            if (foe.debuffs.burnT > 0) foe.debuffs.burnT += 1;
          }
        } else if (skillId === 'sig_tempest_barrage') {
          actor.gauge = Math.min(99, actor.gauge + 10);
        } else if (skillId === 'sig_zephyr_riposte_storm') {
          this._addFocus(1, actor, '+1 FOC SURGE');
        } else if (skillId === 'sig_worldbreaker_bastion') {
          for (const foe of this.living('enemy')) {
            this._knockback(foe, 22);
          }
          this._addFocus(1, actor, '+1 FOC VENGEANCE');
          const drain = Math.round(totalDmgDealtThisCast * 0.22);
          if (drain > 0) {
            actor.hp = Math.min(actor.maxHp, actor.hp + drain);
            this.pushFloater(actor, `+${drain} DRAIN`, '#4ade80');
          }
        } else if (skillId === 'sig_event_horizon') {
          this._addFocus(1, actor, '+1 FOC SIPHON');
        } else if (skillId === 'sig_prismatic_singularity') {
          actor.gauge = Math.min(99, actor.gauge + 35);
          this.pushFloater(actor, '+35% SINGULARITY', '#e879f9');
        }
      }

      // Abyssal Cataclysm restores 12% max HP to all living allies (feeding Kael Bloodtide on Overheal!)
      if (skillId === 'sig_abyssal_cataclysm') {
        for (const friend of this.living('ally')) {
          const hAmt = Math.round(friend.maxHp * 0.12 * (1 + (actor.healPct || 0)));
          const missing = Math.max(0, friend.maxHp - friend.hp);
          friend.hp = Math.min(friend.maxHp, friend.hp + hAmt);
          this.pushFloater(friend, `+${hAmt} TIDE`, '#38bdf8');
          if (hAmt > missing) this._feedKaelBloodtide(friend, hAmt - missing);
        }
      }

      // 19 Bespoke Basic Post-Hit Riders
      if (sk.isBespokeBasic) {
        this._runBespokeBasicRider(actor, skillId, primaryTarget, preTargetInfo, triggeredReaction, freshEffects);
      }

      // Sora Gale Assist (1x/turn): fires a free Wind strike when an ally lands a Crit or Reaction!
      if (anyCritThisCast || triggeredReaction) {
        const sora = this._getLivingAlly('sora');
        const assistTarget = (firstHitTarget && firstHitTarget.hp > 0) ? firstHitTarget : this.living('enemy')[0];
        if (sora && sora !== actor && !sora.assistUsedThisTurn && assistTarget) {
          this._triggerAssistHit(sora, assistTarget, { power: 0.78, element: 'wind', label: 'GALE ASSIST', pushback: 14, prime: 'gale' });
        }
      }
    }

    // advanceAll skill effect (e.g. Sky Flurry / Tempest Barrage)
    if (sk.advanceAll > 0 && actor.hp > 0) {
      for (const friend of this.living(actor.side)) {
        friend.gauge = Math.min(99, friend.gauge + sk.advanceAll);
        this.pushFloater(friend, `+${sk.advanceAll}% SPD`, '#34d399');
      }
      if (actor.side === 'ally') offTacticsXp += 14 * decay;
    }

    if (actor.side === 'ally' && offTacticsXp > 0) {
      actor.xpLog.tactics += Math.min(34 * decay, offTacticsXp);
    }

    // Volatile Prism Tome recoil when cast by non-Prism units
    if (sk.selfRecoilPct > 0 && actor.element !== 'prism' && actor.hp > 0) {
      const recoil = Math.max(4, Math.round(actor.maxHp * sk.selfRecoilPct));
      this.applyDamageToUnit(actor, recoil, 0, null, decay, { isRecoil: true, minHp: 1, ignoreShield: true });
      this.pushFloater(actor, `-${recoil} RECOIL`, '#e879f9');
      this.pushFx('ring', { toUnit: actor, color: '#e879f9', label: 'RECOIL', dur: 0.36 });
      this.addLog(`${actor.name} suffers -${recoil} volatile Prism recoil!`);
    }

    if (!this.headless) {
      if (triggeredReaction) sfx.reaction();
      else if (triggeredWeak) sfx.weak();
      else sfx.hit();
    }

    if (triggeredWeak || triggeredReaction) this.shake = Math.max(this.shake, 0.24);
    this.finishActorTurn(actor, decay, freshEffects);
  }

  _runBespokeBasicRider(actor, skillId, primaryTarget, preTargetInfo, rxTriggered, freshEffects) {
    const allies = this.living('ally');
    const enemies = this.living('enemy');
    const pre0 = primaryTarget && preTargetInfo ? preTargetInfo.get(primaryTarget.uid) : null;

    switch (skillId) {
      case 'basic_aether_chime': {
        const bestAlly = allies.filter(a => a !== actor).sort((a, b) => this.effStat(b, 'atk') - this.effStat(a, 'atk'))[0];
        if (bestAlly) {
          bestAlly.gauge = Math.min(99, bestAlly.gauge + 12);
          this.pushFloater(bestAlly, '+12% CHIME', '#facc15');
        }
        break;
      }
      case 'basic_aegis_bash': {
        const shAmt = Math.round((actor.maxHp * 0.12 + this.effStat(actor, 'def') * 0.45) * (1 + (actor.shieldPct || 0)));
        this._applyAllyShieldWithBomb(actor, shAmt, 'AEGIS');
        this._shareBramShield(actor, shAmt, 0.25);
        break;
      }
      case 'basic_obsidian_maul': {
        actor.obsidianSpikes = Math.min(3, (actor.obsidianSpikes || 0) + 1);
        actor.tauntT = Math.max(actor.tauntT || 0, 1);
        freshEffects.taunt = true;
        this.pushFloater(actor, `SPIKE ×${actor.obsidianSpikes}`, '#ca8a04');
        break;
      }
      case 'basic_faultline_cleave': {
        if (primaryTarget && primaryTarget.hp > 0) {
          primaryTarget.debuffs.def = Math.max(primaryTarget.debuffs.def || 0, 0.12);
          primaryTarget.debuffs.defT = Math.max(primaryTarget.debuffs.defT || 0, 2);
          this.pushFloater(primaryTarget, '-12% DEF', '#f59e0b');
        }
        break;
      }
      case 'basic_crystal_shard': {
        const pool = allies.filter(a => a.charId !== 'doran');
        const list = pool.length ? pool : allies;
        const lowestShield = [...list].sort((a, b) => (a.shield || 0) - (b.shield || 0))[0];
        if (lowestShield) {
          const shAmt = Math.round((actor.maxHp * 0.10 + this.effStat(actor, 'def') * 0.40) * (1 + (actor.shieldPct || 0)));
          this._applyAllyShieldWithBomb(lowestShield, shAmt, 'CRYSTAL');
        }
        break;
      }
      case 'basic_spring_droplet': {
        const lowestHp = [...allies].sort((a, b) => (a.hp / a.maxHp) - (b.hp / b.maxHp))[0];
        if (lowestHp) {
          const prevHp = lowestHp.hp;
          let rawHeal = Math.round(lowestHp.maxHp * 0.09 * (1 + (actor.healPct || 0)));
          if (prevHp / Math.max(1, lowestHp.maxHp) < 0.75) rawHeal = Math.round(rawHeal * 1.25);
          const missing = Math.max(0, lowestHp.maxHp - prevHp);
          const actualHeal = Math.min(missing, rawHeal);
          const overheal = Math.max(0, rawHeal - missing);
          lowestHp.hp = Math.min(lowestHp.maxHp, lowestHp.hp + actualHeal);
          this.pushFloater(lowestHp, `+${rawHeal}`, '#4ade80');
          lowestHp.gauge = Math.min(99, lowestHp.gauge + Math.round(passiveVal(actor) * 100));
          if (overheal > 0) {
            this._feedKaelBloodtide(lowestHp, overheal);
            this.metrics.overhealSurges += 1;
            lowestHp.gauge = Math.min(99, lowestHp.gauge + 10);
            lowestHp.buffs.atk = Math.max(lowestHp.buffs.atk || 0, 0.15);
            lowestHp.buffs.atkT = Math.max(lowestHp.buffs.atkT || 0, 2);
            if (lowestHp === actor) freshEffects.buffs.add('atkT');
            this.pushFloater(lowestHp, 'TIDE SURGE!', '#38bdf8');
          }
        }
        break;
      }
      case 'basic_undertow_thrust': {
        if (pre0?.prime === 'soaked' || primaryTarget?.prime === 'soaked') {
          const partner = allies.find(a => a !== actor && a.row === 'front');
          if (partner) {
            const hAmt = Math.round(partner.maxHp * 0.06);
            const missing = Math.max(0, partner.maxHp - partner.hp);
            partner.hp = Math.min(partner.maxHp, partner.hp + hAmt);
            this.pushFloater(partner, `+${hAmt} TIDE`, '#38bdf8');
            if (hAmt > missing) this._feedKaelBloodtide(partner, hAmt - missing);
          }
        }
        break;
      }
      case 'basic_maelstrom_bolt': {
        if (primaryTarget) {
          const peers = enemies.filter(e => e !== primaryTarget && e.row === primaryTarget.row);
          if (peers.length && (rxTriggered || Math.random() < 0.50)) {
            const adj = peers[0];
            if (!adj.prime) {
              adj.prime = 'soaked';
              this.pushFloater(adj, 'SPLASH SOAK', '#38bdf8');
            }
          }
        }
        break;
      }
      case 'basic_wildfire_spark': {
        if (primaryTarget) {
          const burnVal = Math.round(this.effStat(actor, 'atk') * 0.28);
          if (primaryTarget.hp > 0 && (pre0?.prime || pre0?.hadBurn)) {
            primaryTarget.debuffs.burn = Math.max(primaryTarget.debuffs.burn || 0, burnVal);
            primaryTarget.debuffs.burnT = Math.min(4, Math.max(2, (primaryTarget.debuffs.burnT || 0) + 1));
            primaryTarget.debuffs.burnSourceUid = actor.uid;
          }
          const peers = enemies.filter(e => e !== primaryTarget && e.row === primaryTarget.row);
          if (peers.length) {
            const adj = peers[0];
            adj.debuffs.burn = Math.max(adj.debuffs.burn || 0, burnVal);
            adj.debuffs.burnT = Math.max(adj.debuffs.burnT || 0, 2);
            adj.debuffs.burnSourceUid = actor.uid;
            this.pushFloater(adj, 'BURN SPREAD', '#fb923c');
          }
        }
        break;
      }
      case 'basic_magma_bolt': {
        if (primaryTarget) {
          const isWeak = getElementMultiplier('fire', primaryTarget.element) > 1.0;
          if (isWeak || pre0?.hadDefDebuff || pre0?.prime === 'scorched') {
            this._addFocus(1, actor, '+1 MAGMA FOC');
          }
        }
        break;
      }
      case 'basic_hearth_cleave': {
        actor.hearthStacks = Math.min(4, (actor.hearthStacks || 0) + 1);
        const frontMate = allies.find(a => a !== actor && a.row === 'front');
        if (frontMate) {
          frontMate.hearthStacks = Math.min(4, Math.max(frontMate.hearthStacks || 0, actor.hearthStacks));
        }
        if (actor.hearthStacks >= 2) {
          const hAmt = Math.round(actor.maxHp * 0.07);
          actor.hp = Math.min(actor.maxHp, actor.hp + hAmt);
          this.pushFloater(actor, `+${hAmt} HEARTH`, '#4ade80');
        }
        break;
      }
      case 'basic_crimson_mark': {
        if (primaryTarget && primaryTarget.hp > 0) {
          primaryTarget.huntedT = Math.max(primaryTarget.huntedT || 0, 2);
          this.pushFloater(primaryTarget, 'HUNTED', '#f43f5e');
        }
        break;
      }
      case 'basic_slipstream_dart': {
        const frontLowest = allies.filter(a => a.row === 'front').sort((a, b) => (a.hp / a.maxHp) - (b.hp / b.maxHp))[0] || actor;
        if (frontLowest) {
          const hadEv = (frontLowest.evasionBuffT || 0) > 0;
          frontLowest.evasionBuff = Math.max(frontLowest.evasionBuff || 0, 0.12);
          frontLowest.evasionBuffT = Math.max(frontLowest.evasionBuffT || 0, 1);
          if (frontLowest === actor) freshEffects.evasion = true;
          this.pushFloater(frontLowest, '+12% EVADE', '#2dd4bf');
          if (hadEv) {
            frontLowest.buffs.spd = Math.max(frontLowest.buffs.spd || 0, 0.10);
            frontLowest.buffs.spdT = Math.max(frontLowest.buffs.spdT || 0, 2);
            if (frontLowest === actor) freshEffects.buffs.add('spdT');
          }
        }
        break;
      }
      case 'basic_duelist_feint': {
        const shAmt = Math.round(actor.maxHp * 0.10 * (1 + (actor.shieldPct || 0)));
        this._applyAllyShieldWithBomb(actor, shAmt, 'FEINT');
        actor.riposteStanceT = Math.max(actor.riposteStanceT || 0, 1);
        freshEffects.riposte = true;
        this.pushFloater(actor, 'RIPOSTE STANCE', '#34d399');
        break;
      }
      case 'basic_mirage_sweep': {
        actor.evasionBuff = Math.max(actor.evasionBuff || 0, 0.10);
        actor.evasionBuffT = Math.max(actor.evasionBuffT || 0, 1);
        freshEffects.evasion = true;
        this.pushFloater(actor, '+10% EVADE', '#34d399');
        if (actor.row === 'front') {
          this.exposedBackRowT = Math.max(this.exposedBackRowT || 0, 1);
          this.pushFloater(actor, 'BACK EXPOSED', '#34d399');
        }
        break;
      }
      case 'basic_prism_lance': {
        if (rxTriggered) {
          actor.gauge = Math.min(99, actor.gauge + 10);
          this.pushFloater(actor, '+10% LANCE', '#e879f9');
        }
        break;
      }
      case 'basic_eclipse_siphon': {
        if (primaryTarget) {
          if (pre0 && pre0.shield > 0 && primaryTarget.shield > 0) {
            const stolen = Math.min(primaryTarget.shield, Math.round(pre0.shield * 0.35));
            primaryTarget.shield = Math.max(0, primaryTarget.shield - stolen);
            this._applyAllyShieldWithBomb(actor, Math.min(Math.round(actor.maxHp * 0.25), stolen), 'SIPHON');
          } else {
            const ward = Math.round(actor.maxHp * 0.10 * (1 + (actor.shieldPct || 0)));
            this._applyAllyShieldWithBomb(actor, ward, 'ECLIPSE');
          }
          if (primaryTarget.hp > 0) {
            primaryTarget.debuffs.atk = Math.max(primaryTarget.debuffs.atk || 0, 0.15);
            primaryTarget.debuffs.atkT = Math.max(primaryTarget.debuffs.atkT || 0, 2);
            this.pushFloater(primaryTarget, '-15% ATK', '#c084fc');
          }
        }
        break;
      }
      default:
        break;
    }
  }

  finishActorTurn(actor, decay, freshEffects = {}) {
    this.applyEndOfTurnPassives(actor, decay);
    if (!actor || actor.hp <= 0) return;

    const freshBuffs = freshEffects.buffs || new Set();
    for (const key of ['atkT', 'defT', 'spdT']) {
      if (actor.buffs[key] > 0 && !freshBuffs.has(key)) {
        actor.buffs[key] -= 1;
        if (actor.buffs[key] <= 0) actor.buffs[key.slice(0, -1)] = 0;
      }
      if (actor.debuffs[key] > 0) {
        actor.debuffs[key] -= 1;
        if (actor.debuffs[key] <= 0) actor.debuffs[key.slice(0, -1)] = 0;
      }
    }
    if (actor.tauntT > 0 && !freshEffects.taunt) {
      actor.tauntT -= 1;
    }
    if (actor.frostBrokenT > 0) {
      actor.frostBrokenT -= 1;
    }
    if (!this.vanillaMode && actor.side === 'ally') {
      if ((actor.evasionBuffT || 0) > 0 && !freshEffects.evasion) {
        actor.evasionBuffT -= 1;
        if (actor.evasionBuffT <= 0) actor.evasionBuff = 0;
      }
      if ((actor.riposteStanceT || 0) > 0 && !freshEffects.riposte) {
        actor.riposteStanceT -= 1;
      }
      if (actor.charId === 'zeph') {
        this._allyDodgedRecently = false;
      }
    }

    if (actor.skillCooldowns) {
      for (const sid of Object.keys(actor.skillCooldowns)) {
        if (sid === freshEffects.usedSkillId && freshEffects.appliedCooldown > 0) continue;
        if (actor.skillCooldowns[sid] > 0) {
          actor.skillCooldowns[sid] -= 1;
          if (actor.skillCooldowns[sid] <= 0) delete actor.skillCooldowns[sid];
        }
      }
      if (freshEffects.usedSkillId && freshEffects.appliedCooldown > 0) {
        actor.skillCooldowns[freshEffects.usedSkillId] = freshEffects.appliedCooldown;
      }
    }

    // Linked Twins: each time the surviving twin finishes a turn, decrement fallen twin's countdown; at 0, revive at 35% max HP
    if (this.squadDef?.mechanic === 'linked_twins' && actor.side === 'enemy' && actor.hp > 0 && this.enemies.length >= 2) {
      const twins = this.enemies.slice(0, 2);
      if (twins.includes(actor)) {
        const fallen = twins[0] === actor ? twins[1] : twins[0];
        if (fallen && fallen.hp <= 0 && fallen.reviveCountdown > 0) {
          fallen.reviveCountdown -= 1;
          if (fallen.reviveCountdown <= 0) {
            fallen.hp = Math.max(1, Math.round(fallen.maxHp * LINKED_TWINS_REVIVE_PCT));
            fallen.shield = 0;
            fallen.prime = null;
            fallen.debuffs = { atk: 0, atkT: 0, def: 0, defT: 0, spd: 0, spdT: 0, burn: 0, burnT: 0, burnSourceUid: null };
            fallen.gauge = 25;
            this.pushFloater(fallen, `REVIVED! +${fallen.hp}`, '#e879f9', true);
            this.pushFx('heal_spark', { fromUnit: actor, toUnit: fallen, color: '#e879f9', label: 'SOUL LINK', dur: 0.55 });
            this.showBanner(`Soul Link! ${actor.name} revives ${fallen.name} at 35% HP!`, '#e879f9');
            this.addLog(`Soul Link! ${fallen.name} revives with ${fallen.hp} HP!`);
            if (!this.headless) sfx.heal();
          } else {
            this.pushFloater(fallen, `REVIVE IN ${fallen.reviveCountdown}t`, '#e879f9');
            this.addLog(`Soul Link: ${fallen.name} revives in ${fallen.reviveCountdown} turn!`);
          }
        }
      }
    }
  }

  applyEndOfTurnPassives(actor, decay) {
    if (actor.hp <= 0) return;
    if (actor.side === 'ally' && actor.passive?.id === 'earthen_grace') {
      const friends = this.living('ally');
      if (friends.length) {
        const lowest = [...friends].sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp)[0];
        const amt = Math.round(actor.maxHp * passiveVal(actor) * (1 + actor.shieldPct));
        const prevShield = lowest.shield;
        lowest.shield = Math.min(lowest.maxHp, lowest.shield + amt);
        const actualGain = Math.max(0, lowest.shield - prevShield);
        this.pushFloater(lowest, `+${amt} SHD`, '#f59e0b');
        this.pushFx('ring', { fromUnit: actor, toUnit: lowest, color: '#f59e0b', dur: 0.36 });
        if (!this.vanillaMode && prevShield > 0 && lowest.shield > 0) {
          this._triggerShieldBomb(lowest, prevShield);
        }
        if (actualGain > 0) {
          actor.xpLog.healed += Math.min(actualGain, Math.round(lowest.maxHp * 0.35)) * 0.45 * decay;
        }
      }
    }
  }

  finishBattle(won) {
    this.phase = won ? 'victory' : 'defeat';
    this.pendingNextTurn = false;
    this.pendingEnemyAction = false;

    // Overworld & Spar battles automatically restore heroes to full HP afterwards.
    // Dungeon / roguelike modes can pass { persistHp: true } to carry HP across encounters.
    for (const a of this.allies) {
      const inst = this.state.roster[a.charId];
      if (!inst) continue;
      inst.hpPct = this.persistHp
        ? (won ? Math.max(0.15, a.hp / a.maxHp) : Math.max(DEFEAT_HP_FLOOR, a.startHpPct))
        : 1.0;
      const stats = this.vanillaMode
        ? computeCharacterStats(this.state, a.charId)
        : computeHybridCharacterStats(this.state, a.charId);
      inst.hp = Math.max(1, Math.round(stats.maxHp * inst.hpPct));
    }

    // Tier-aware Action-XP budget (see squadXpBudget)
    const sq = this.squadDef;
    const squadTier = sq.tier || 1;
    const squadLv = sq.level || 1;
    const typeMult = sq.isBoss ? 1.85 : (sq.isGuardian || sq.isElite) ? 1.45 : 1.0;
    const baseBattleXpBudget = Math.max(XP_BUDGET_MIN, Math.round(squadXpBudget(squadLv, squadTier) * typeMult));
    const firstClearXp = won && !this.practice && !this.state.firstClearedEnemies?.[sq.id] ? (sq.firstClearXp || 0) : 0;
    const maxSingleUnitXp = Math.round(baseBattleXpBudget * 1.08);

    const activeAllies = this.allies.filter(a => a.turnsTaken > 0);
    const avgRawAction = activeAllies.length
      ? activeAllies.reduce((s, a) => s + a.xpLog.dmgDealt + a.xpLog.dmgTanked + a.xpLog.healed + a.xpLog.tactics, 0) / activeAllies.length
      : 0;

    // Consecutive defeats per squad. Any win against it, practice included, wipes the slate.
    if (!this.state.defeatCounts) this.state.defeatCounts = {};
    const { defeatCounts } = this.state;
    if (won) delete defeatCounts[sq.id];
    else defeatCounts[sq.id] = (defeatCounts[sq.id] || 0) + 1;
    const repeatDefeat = !won && defeatCounts[sq.id] >= 2;
    const resultMult = won ? 1 : repeatDefeat ? 0 : DEFEAT_XP_MULT;

    const practiceRates = this.autoSpar ? AUTO_SPAR_RATES : PRACTICE_RATES;
    const xpReport = [];
    for (const a of this.allies) {
      const rawAction = a.xpLog.dmgDealt + a.xpLog.dmgTanked + a.xpLog.healed + a.xpLog.tactics;
      const scaleFactor = baseBattleXpBudget / Math.max(95, this.totalEnemyPower * 0.34);
      let earned = Math.min(maxSingleUnitXp, Math.round(rawAction * scaleFactor * resultMult));
      if (won || (a.turnsTaken > 0 && rawAction > 0)) {
        const floorXp = Math.round(Math.min(baseBattleXpBudget * 0.93, Math.max(avgRawAction * scaleFactor, baseBattleXpBudget * 0.78) * 0.93) * resultMult);
        earned = Math.max(earned, floorXp, firstClearXp);
      }
      if (this.practice) {
        earned = Math.round(earned * practiceRates.xpMult);
      }
      const inst = this.state.roster[a.charId];
      if (!won && inst) {
        const cap = Math.max(DEFEAT_XP_MIN_CAP, Math.round(xpNeededForLevel(inst.level, inst.tier) * DEFEAT_XP_LEVEL_SHARE));
        earned = Math.min(earned, cap / (CATCH_UP_XP * (1 + (this.globals.xpPct || 0))));
      }
      const res = this.headless
        ? { xpGranted: 0, levelsGained: 0, capped: false, newSkills: [] }
        : grantActionXp(this.state, a.charId, earned, a.xpLog, squadLv, squadTier);
      xpReport.push({
        charId: a.charId,
        name: a.name,
        element: a.element,
        xpGained: res.xpGranted,
        levelsGained: res.levelsGained,
        newLevel: inst.level,
        tier: inst.tier,
        capped: res.capped,
        newSkills: res.newSkills,
        breakdown: {
          dmg: Math.round(a.xpLog.dmgDealt),
          tank: Math.round(a.xpLog.dmgTanked),
          heal: Math.round(a.xpLog.healed),
          tactics: Math.round(a.xpLog.tactics),
        },
      });
    }

    let silverEarned = 0;
    let goldEarned = 0;
    let isFirstClear = false;
    const matsEarned = {};
    const flawless = won && this.allies.every(a => a.hp > 0);

    if (won) {
      if (!this.headless) sfx.victory();
      if (!this.state.stats) {
        this.state.stats = { battlesWon: 0, reactionsTriggered: 0, nodesGathered: 0, flawlessWins: 0, bossesDefeated: 0 };
      }

      if (sq.isTower && sq.towerFloor) {
        if (!this.state.tower) this.state.tower = { highestFloor: 0 };
        this.state.tower.highestFloor = Math.max(this.state.tower.highestFloor || 0, sq.towerFloor);
        if (!this.headless && !this.state.tower.sandbox) {
          try {
            localStorage.setItem('aetherbound_test_tower_v1', JSON.stringify({ highestFloor: this.state.tower.highestFloor }));
          } catch {
            // Ignore storage errors
          }
        }
      }

      if (this.practice) {
        // Standard Practice Spar: 50% XP, 40% Silver (min 1), 100% rematch Gold, 45% mat rolls.
        // Auto-Spar (3× speed): 50% XP, 25% Silver (min 1), 50% rematch Gold, 20% mat rolls.
        silverEarned = Math.max(1, Math.round((sq.silver || 0) * practiceRates.silverMult));
        goldEarned = Math.round((sq.rematchGold || 0) * practiceRates.rematchGoldMult);
        isFirstClear = false;
        this.state.silver = (this.state.silver || 0) + silverEarned;
        if (goldEarned > 0) this.state.gold = (this.state.gold || 0) + goldEarned;

        for (const [matId, qty] of Object.entries(sq.mats || {})) {
          let rolled = 0;
          const units = Math.max(0, Math.round(qty || 0));
          for (let k = 0; k < units; k++) {
            if (Math.random() < practiceRates.matChance) rolled += 1;
          }
          if (rolled > 0) {
            this.state.materials[matId] = (this.state.materials[matId] || 0) + rolled;
            matsEarned[matId] = rolled;
          }
        }

        this.state.stats.reactionsTriggered += this.allyReactionsTriggered;
      } else {
        const dropMult = 1 + (this.globals.dropPct || 0);
        silverEarned = Math.round((sq.silver || 0) * dropMult);
        isFirstClear = !this.state.firstClearedEnemies?.[sq.id];
        goldEarned = isFirstClear
          ? Math.round((sq.gold || 0) + (sq.firstGold || 0))
          : Math.round(sq.rematchGold || 0);

        if (silverEarned > 0) this.state.silver = (this.state.silver || 0) + silverEarned;
        if (goldEarned > 0) this.state.gold = (this.state.gold || 0) + goldEarned;
        for (const [matId, qty] of Object.entries(sq.mats || {})) {
          const finalQty = Math.max(1, Math.round(qty * dropMult));
          this.state.materials[matId] = (this.state.materials[matId] || 0) + finalQty;
          matsEarned[matId] = finalQty;
        }

        if (!this.state.firstClearedEnemies) this.state.firstClearedEnemies = {};
        if (!this.state.defeatedEnemies) this.state.defeatedEnemies = {};
        this.state.firstClearedEnemies[sq.id] = true;
        this.state.defeatedEnemies[sq.id] = true;

        this.state.stats.battlesWon += 1;
        this.state.stats.reactionsTriggered += this.allyReactionsTriggered;
        if (flawless) this.state.stats.flawlessWins += 1;
        if (sq.isBoss) this.state.stats.bossesDefeated += 1;
      }

      if (!this.headless) {
        const meta = { mapId: this.state.currentMapId };
        const bountiesCompleted = [];
        bountiesCompleted.push(...recordBountyEvent(this.state, 'win_battles', 1, meta));
        if (this.allyReactionsTriggered > 0) {
          bountiesCompleted.push(...recordBountyEvent(this.state, 'trigger_reactions', this.allyReactionsTriggered, meta));
        }
        if (sq.isBoss) bountiesCompleted.push(...recordBountyEvent(this.state, 'defeat_boss', 1, meta));
        if (sq.isGuardian) bountiesCompleted.push(...recordBountyEvent(this.state, 'defeat_guardian', 1, meta));
        if (flawless) bountiesCompleted.push(...recordBountyEvent(this.state, 'flawless_win', 1, meta));
        this._bountiesCompleted = bountiesCompleted;
      } else {
        this._bountiesCompleted = [];
      }
    } else {
      this._bountiesCompleted = [];
      if (!this.headless) sfx.defeat();
    }

    const newlyReadyQuests = this.headless
      ? []
      : QUESTS
        .filter(q => !this._readyQuestsBefore.has(q.id) && getQuestProgress(this.state, q).ready)
        .map(q => ({ id: q.id, title: q.title, kind: q.kind, mapId: q.mapId }));

    if (!this.headless) saveState(this.state);
    this.summary = {
      won,
      repeatDefeat,
      practice: this.practice,
      autoSpar: this.autoSpar,
      squadDef: this.squadDef,
      battleModifier: this.battleModifier,
      squadName: sq.name,
      towerFloor: sq.towerFloor || 0,
      silverEarned,
      goldEarned,
      isFirstClear,
      matsEarned,
      xpReport,
      xpReports: xpReport,
      newlyReadyQuests,
      bountiesCompleted: this._bountiesCompleted || [],
      flawless,
      reactionsTriggered: this.allyReactionsTriggered,
      turns: this.turnCount,
      metrics: { ...this.metrics },
    };
    if (this.onFinish) this.onFinish(this.summary);
  }

  update(dt) {
    const effDt = dt * (this.speedMult || 1);
    this.shake = Math.max(0, this.shake - effDt * 1.4);
    for (const u of this.allUnits) {
      u.lunge = Math.max(0, u.lunge - effDt * 4.2);
      u.hitFlash = Math.max(0, u.hitFlash - effDt * 3.8);
    }
    for (let i = this.fx.length - 1; i >= 0; i--) {
      const f = this.fx[i];
      f.t += effDt;
      f.life = Math.max(0, f.dur - f.t);
      if (f.t >= f.dur) this.fx.splice(i, 1);
    }
    if (this.banner) {
      this.banner.t += effDt;
      if (this.banner.t >= this.banner.dur) this.banner = null;
    }

    if (this.phase === 'animating') {
      this.busyTimer -= effDt;
      if (this.busyTimer <= 0) {
        if (this.pendingEnemyAction) {
          this.pendingEnemyAction = false;
          this.performEnemyAI();
        } else if (this.pendingNextTurn) {
          this.pendingNextTurn = false;
          this.advanceToNextTurn();
        }
      }
    }
  }
}
