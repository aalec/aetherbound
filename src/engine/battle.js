import { CHAR_BY_ID } from '../data/characters.js';
import { ELEMENTS, getElementMultiplier, resolveReaction } from '../data/elements.js';
import { SKILLS } from '../data/skills.js';
import { computeCharacterStats, computeGlobalBonuses, grantActionXp, saveState } from './state.js';
import { sfx } from './sfx.js';

const ENEMY_SKILL_COOLDOWNS = {
  soothing_rain: 4,
  null_barrier: 4,
  earthen_aegis: 4,
  bulwark_stance: 3,
  spring_mend: 3,
  hearth_ward: 3,
  harmonic_surge: 3,
  tailwind_pulse: 3,
};

const CATACLYSM_TITLES = {
  water: 'TIDAL CATACLYSM',
  fire: 'SOLAR CATACLYSM',
  wind: 'TEMPEST CATACLYSM',
  earth: 'TECTONIC CATACLYSM',
  aether: 'AETHER CATACLYSM',
  prism: 'SHATTERED CATACLYSM',
};

export class BattleEngine {
  constructor(state, squadDef, onFinish) {
    this.state = state;
    this.squadDef = squadDef;
    this.onFinish = onFinish;
    this.globals = computeGlobalBonuses(state);

    this.turnCount = 0;
    this.focus = Math.min(5, 2 + Math.floor(this.globals.startFocus || 0));
    this.maxFocus = 5;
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

    // Build Ally Units (2 Front + 3 Back)
    this.allies = [];
    const pushAlly = (charId, row, slot) => {
      const def = CHAR_BY_ID[charId];
      const inst = state.roster[charId];
      if (!def || !inst) return;
      const stats = computeCharacterStats(state, charId);
      const startHp = Math.max(1, Math.round(stats.maxHp * (inst.hpPct ?? 1.0)));
      const unit = {
        uid: `ally_${charId}`,
        charId,
        side: 'ally',
        name: def.name,
        element: def.element,
        shape: def.shape,
        level: inst.level,
        tier: inst.tier,
        passive: def.passive,
        row,
        slot,
        maxHp: stats.maxHp,
        hp: startHp,
        shield: 0,
        atk: stats.atk,
        def: stats.def,
        spd: stats.spd,
        crit: stats.crit,
        healPct: stats.healPct,
        shieldPct: stats.shieldPct,
        reactionPct: stats.reactionPct,
        weakPct: stats.weakPct,
        threat: stats.threat,
        skills: inst.equippedSkills.length ? [...inst.equippedSkills] : [...def.startingSkills].slice(0, 4),
        skillCooldowns: {},
        gauge: def.passive.id === 'tailwind' ? 15 : Math.random() * 8,
        prime: null,
        buffs: { atk: 0, atkT: 0, def: 0, defT: 0, spd: 0, spdT: 0 },
        debuffs: { atk: 0, atkT: 0, def: 0, defT: 0, spd: 0, spdT: 0, burn: 0, burnT: 0, burnSourceUid: null },
        tauntT: 0,
        hearthStacks: 0,
        turnsTaken: 0,
        lunge: 0,
        hitFlash: 0,
        xpLog: { dmgDealt: 0, dmgTanked: 0, healed: 0, tactics: 0 },
      };

      // Bedrock Resolve passive: start with shield
      if (def.passive.id === 'bedrock') {
        const pct = 0.18 + (inst.tier - 1) * 0.04;
        unit.shield = Math.round(unit.maxHp * pct * (1 + unit.shieldPct));
      }
      this.allies.push(unit);
    };

    state.party.front.forEach((id, i) => pushAlly(id, 'front', i));
    state.party.back.forEach((id, i) => pushAlly(id, 'back', i));

    // Build Enemy Units
    this.enemies = [];
    let frontIdx = 0;
    let backIdx = 0;
    squadDef.units.forEach((u, idx) => {
      const slot = u.row === 'front' ? frontIdx++ : backIdx++;
      this.enemies.push({
        uid: `enemy_${idx}`,
        side: 'enemy',
        name: u.name,
        element: u.element,
        shape: u.element === 'earth' ? 'bulwark' : u.element === 'wind' ? 'winged' : u.element === 'fire' ? 'flame' : u.element === 'prism' ? 'prism' : u.element === 'aether' ? 'aether' : 'mystic',
        level: squadDef.level,
        tier: squadDef.tier || 1,
        isBoss: !!u.isBoss,
        row: u.row,
        slot,
        maxHp: u.hp,
        hp: u.hp,
        shield: 0,
        atk: u.atk,
        def: u.def,
        spd: u.spd,
        crit: 0.06,
        healPct: 0,
        shieldPct: 0,
        reactionPct: 0,
        weakPct: 0,
        threat: 0,
        skills: [...u.skills],
        skillCooldowns: {},
        gauge: Math.random() * 8,
        prime: null,
        buffs: { atk: 0, atkT: 0, def: 0, defT: 0, spd: 0, spdT: 0 },
        debuffs: { atk: 0, atkT: 0, def: 0, defT: 0, spd: 0, spdT: 0, burn: 0, burnT: 0, burnSourceUid: null },
        tauntT: 0,
        charging: false,
        turnsTaken: 0,
        lunge: 0,
        hitFlash: 0,
      });
    });

    // Soft Action-XP budget scales with enemy squad power so stalling never breaks balance
    this.totalEnemyPower = this.enemies.reduce((s, e) => s + e.maxHp, 0);
    this.addLog(`Encountered ${squadDef.name} (Tier ${squadDef.tier} · Lv.${squadDef.level})!`);
    this.advanceToNextTurn();
  }

  get allUnits() {
    return [...this.allies, ...this.enemies];
  }

  living(side) {
    return (side === 'ally' ? this.allies : this.enemies).filter(u => u.hp > 0);
  }

  effStat(u, stat) {
    let base = u[stat];
    if (stat === 'atk' && u.hearthStacks > 0) {
      base *= 1 + u.hearthStacks * (0.07 + ((u.tier || 1) - 1) * 0.02);
    }
    const buff = u.buffs[stat + 'T'] > 0 ? u.buffs[stat] : 0;
    const deb = u.debuffs[stat + 'T'] > 0 ? u.debuffs[stat] : 0;
    return Math.max(4, base * (1 + buff - deb));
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
    const dur = big ? 1.25 : 0.95;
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
      ox: (Math.random() - 0.5) * 26,
    });
  }

  pushFx(type, { fromUnit = null, toUnit = null, color = '#ffffff', label = '', dur = 0.36 } = {}) {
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
    this.pushFx('projectile', { fromUnit, toUnit, color, dur: 0.28 });
  }

  showBanner(text, color = '#facc15') {
    this.banner = { text, color, t: 0, dur: 1.6 };
  }

  getTurnDecay() {
    // Anti-stall Action XP guardrail: full XP for turns 1..36, smoothly decays afterwards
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
   * Unified damage pipeline: Shield -> HP -> Hearthblood -> Action XP (Attacker & Defender).
   */
  applyDamageToUnit(target, dmg, mitigated, attacker, decay, { isWeak = false, xpMult = 0.65, isRecoil = false, minHp = 0, ignoreShield = false } = {}) {
    if (!target || dmg <= 0) return { shieldAbsorbed: 0, hpDmg: 0 };

    const shieldAbsorbed = ignoreShield ? 0 : Math.min(target.shield, dmg);
    target.shield -= shieldAbsorbed;
    const rawHpDmg = dmg - shieldAbsorbed;
    const prevHp = target.hp;
    target.hp = Math.max(minHp, target.hp - rawHpDmg);
    const hpDmg = Math.max(0, prevHp - target.hp);
    target.hitFlash = 1.0;

    // Hearthblood passive
    if (!isRecoil && target.passive?.id === 'hearthblood' && dmg > 0) {
      target.hearthStacks = Math.min(4, target.hearthStacks + 1);
    }

    // Action XP: Attacker (Damage Dealt) & Defender (Damage Tanked + Mitigated + Shielded)
    if (!isRecoil && attacker && attacker.side === 'ally' && attacker !== target) {
      const weakBonus = isWeak ? 1.25 : 1.0;
      attacker.xpLog.dmgDealt += dmg * (xpMult + 0.08) * weakBonus * decay;
    }
    if (!isRecoil && target.side === 'ally') {
      const tauntMult = target.tauntT > 0 ? 1.30 : 1.0;
      target.xpLog.dmgTanked += (hpDmg * 0.58 + (mitigated + shieldAbsorbed) * 0.45) * tauntMult * decay;
    }

    return { shieldAbsorbed, hpDmg };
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
    actor.gauge = Math.max(0, actor.gauge - 100);
    this.activeUnit = actor;
    this.turnCount += 1;
    actor.turnsTaken += 1;

    // Tick Burn DoT at start of turn (properly absorbs through Shield, triggers Hearthblood, awards Action XP)
    if (actor.debuffs.burnT > 0 && actor.hp > 0) {
      const burnDmg = Math.max(3, Math.round(actor.debuffs.burn));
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

    // Ally Harmonic Balance passive (+1 Focus every 2nd turn)
    if (actor.side === 'ally' && actor.passive?.id === 'harmonic' && actor.turnsTaken % 2 === 0) {
      if (this.focus < this.maxFocus) {
        this.focus += 1;
        this.pushFloater(actor, '+1 FOCUS', '#cbd5e1');
        actor.xpLog.tactics += 14 * this.getTurnDecay();
      }
    }

    if (actor.side === 'ally') {
      this.phase = 'player_pick';
      // Pick first affordable & off-cooldown skill (fixes Slot-0 Focus cost exploit!)
      this.selectedSkillId = actor.skills.find(sid => this.canUseSkill(actor, sid)) || null;
    } else {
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

  /**
   * Fallback action so a player with zero affordable/ready skills can never softlock.
   * Grants +1 Focus and a 15% Max HP Brace Shield.
   */
  executeFallbackFocus() {
    if (this.phase !== 'player_pick' || !this.activeUnit || this.activeUnit.side !== 'ally') return false;
    const actor = this.activeUnit;
    const decay = this.getTurnDecay();

    const prevFocus = this.focus;
    this.focus = Math.min(this.maxFocus, this.focus + 1);
    const shieldAmt = Math.round(actor.maxHp * 0.15 * (1 + (actor.shieldPct || 0)));
    const prevShield = actor.shield;
    actor.shield = Math.min(actor.maxHp, actor.shield + shieldAmt);
    const actualShield = Math.max(0, actor.shield - prevShield);

    if (this.focus > prevFocus) actor.xpLog.tactics += 12 * decay;
    if (actualShield > 0) actor.xpLog.healed += actualShield * 0.5 * decay;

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

  /**
   * Returns valid target units for a given actor & skill, enforcing 2-Front/3-Back melee & taunt rules!
   */
  getValidTargets(actor, skillId) {
    const sk = SKILLS[skillId];
    if (!sk) return [];
    const foes = this.living(actor.side === 'ally' ? 'enemy' : 'ally');
    const friends = this.living(actor.side);

    if (sk.targetType === 'self') return [actor];
    if (sk.targetType === 'ally_single' || sk.targetType === 'ally_all') return friends;

    // Taunting enemy forces single/melee/pierce targeting onto taunters
    const taunters = foes.filter(f => f.tauntT > 0);
    if (sk.targetType === 'enemy_melee') {
      const frontFoes = foes.filter(f => f.row === 'front');
      if (frontFoes.length > 0) {
        const frontTaunt = frontFoes.filter(f => f.tauntT > 0);
        return frontTaunt.length ? frontTaunt : frontFoes;
      }
      return taunters.length ? taunters : foes;
    }
    if (sk.targetType === 'enemy_pierce') {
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

  /**
   * Resolves which actual targets get affected when clicking primaryTarget.
   */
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

    // Allow tapping anywhere valid for self / ally_all / enemy_all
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

  /**
   * Smart tactical decision maker for Auto-Battle.
   * Returns { skillId, target } or { fallback: true } when no skill is usable.
   */
  chooseAutoAction(actor) {
    if (!actor || actor.hp <= 0) return { fallback: true };
    const usableSkills = (actor.skills || []).filter(sid => this.canUseSkill(actor, sid) && SKILLS[sid]);
    if (!usableSkills.length) return { fallback: true };

    const allies = this.living('ally');
    const enemies = this.living('enemy');
    if (!enemies.length) return { fallback: true };

    // Helper: deduplicate representative targets for row / AoE skills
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

    // 1. PRIORITY: Interrupt any charging boss immediately!
    const chargingBoss = enemies.find(e => e.charging);
    if (chargingBoss && offensiveIds.length) {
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
          const canInterrupt = chargingBoss.element === 'prism' ? !!rx : (elMult > 1.0 || !!rx);
          if (!canInterrupt) continue;

          const score =
            200 +
            (rx ? 60 : 0) +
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

    // 2. PRIORITY: Heal wounded allies (<55% HP single, or 2+ allies <70% HP AoE)
    const sortedAllies = [...allies].sort((a, b) => (a.hp / Math.max(1, a.maxHp)) - (b.hp / Math.max(1, b.maxHp)));
    const lowestAlly = sortedAllies[0];
    const lowestPct = lowestAlly ? lowestAlly.hp / Math.max(1, lowestAlly.maxHp) : 1;
    const wounded70 = allies.filter(a => a.hp / Math.max(1, a.maxHp) < 0.70).length;

    const aoeHealIds = usableSkills
      .filter(sid => (SKILLS[sid].healAllScale || 0) > 0)
      .sort((a, b) => (SKILLS[b].healAllScale || 0) - (SKILLS[a].healAllScale || 0));
    const singleHealIds = usableSkills
      .filter(sid => (SKILLS[sid].healScale || 0) > 0)
      .sort((a, b) => (SKILLS[b].healScale || 0) - (SKILLS[a].healScale || 0));

    if (wounded70 >= 2 && aoeHealIds.length) {
      const strongAoe = aoeHealIds.find(sid => (SKILLS[sid].healAllScale || 0) >= 0.18);
      if (strongAoe && (lowestPct >= 0.30 || !singleHealIds.length)) {
        return { skillId: strongAoe, target: actor };
      }
    }
    if (lowestPct < 0.55) {
      if (singleHealIds.length && lowestAlly) {
        return { skillId: singleHealIds[0], target: lowestAlly };
      }
      if (aoeHealIds.length) {
        return { skillId: aoeHealIds[0], target: actor };
      }
    }

    // 3. PRIORITY: Helpful Shield / Buff when Focus >= 2 (or free utility when appropriate)
    const frontAllies = allies.filter(a => a.row === 'front');
    const vulnerableFront = frontAllies
      .filter(a => a.hp / Math.max(1, a.maxHp) < 0.65 && a.shield < a.maxHp * 0.12)
      .sort((a, b) => (a.hp / Math.max(1, a.maxHp)) - (b.hp / Math.max(1, b.maxHp)))[0];

    if (this.focus >= 2) {
      // Party-wide shield before boss hit or when frontliner is hurting & unshielded
      const aoeShieldId = usableSkills.find(sid => (SKILLS[sid].shieldAllScale || 0) > 0);
      if (aoeShieldId) {
        const unshieldedCount = allies.filter(a => a.shield < a.maxHp * 0.10).length;
        if ((chargingBoss && unshieldedCount >= 2) || (vulnerableFront && unshieldedCount >= 3)) {
          return { skillId: aoeShieldId, target: actor };
        }
      }

      // Self taunt/shield stance for unshielded frontliner
      const selfShieldId = usableSkills.find(sid => SKILLS[sid].targetType === 'self' && (SKILLS[sid].shieldScale || 0) > 0);
      if (selfShieldId && actor.row === 'front' && actor.shield < actor.maxHp * 0.12 && (actor.tauntT <= 0 || actor.hp / Math.max(1, actor.maxHp) < 0.70 || !!chargingBoss)) {
        return { skillId: selfShieldId, target: actor };
      }

      // Single-target shield on vulnerable frontliner
      const singleShieldId = usableSkills.find(sid => SKILLS[sid].targetType === 'ally_single' && (SKILLS[sid].shieldScale || 0) > 0);
      if (singleShieldId && vulnerableFront) {
        return { skillId: singleShieldId, target: vulnerableFront };
      }

      // Team-wide offensive/speed buff when Focus is healthy (>=3) and team isn't already buffed
      if (this.focus >= 3 && enemies.length >= 2) {
        const teamBuffId = usableSkills.find(sid => {
          const sk = SKILLS[sid];
          if (sk.targetType !== 'ally_all' || !sk.buff) return false;
          const tKey = `${sk.buff.stat}T`;
          return allies.filter(a => (a.buffs?.[tKey] || 0) <= 0).length >= Math.min(3, allies.length);
        });
        if (teamBuffId) {
          return { skillId: teamBuffId, target: actor };
        }
      }
    }

    // 4. PRIORITY: Score offensive skills across all valid targets
    let bestAction = null;
    let bestScore = -Infinity;

    for (const sid of offensiveIds) {
      const sk = SKILLS[sid];
      const stab = sk.element === actor.element ? 1.15 : 1.0;
      const atkVal = this.effStat(actor, 'atk');
      const cost = sk.cost || 0;

      for (const cand of candidateTargetsFor(sid)) {
        const affected = this.resolveAffectedTargets(actor, sid, cand);
        if (!affected.length) continue;

        let score = 0;
        let anyReaction = false;
        let anyKill = false;

        affected.forEach((t, idx) => {
          const pierceFalloff = sk.targetType === 'enemy_pierce' && idx > 0 ? 0.72 : 1.0;
          const defVal = this.effStat(t, 'def') * Math.max(0.15, 1 - (sk.ignoreDef || 0));
          const elMult = getElementMultiplier(sk.element, t.element);
          const rx = resolveReaction(t.prime, sk.element);
          const estDmg = atkVal * sk.power * pierceFalloff * stab * (100 / (100 + defVal * 1.35)) * elMult;

          score += estDmg;

          if (rx) {
            anyReaction = true;
            score += 72 + estDmg * (rx.bonusMult || 0.3);
            if (rx.effect === 'refund_focus' || rx.effect === 'row_burn') score += 20;
          }

          if (elMult > 1.0) score += 42;
          else if (elMult < 1.0) score -= 18;

          const totalEst = estDmg * (rx ? 1 + (rx.bonusMult || 0.3) : 1);
          if (totalEst >= t.hp + t.shield) {
            anyKill = true;
            score += 58;
          } else if (t.hp / Math.max(1, t.maxHp) < 0.32) {
            score += 16;
          }

          // Priming setup value (extra high on charging Prism boss so next ally can break it)
          if (!t.prime && sk.primeChance && ELEMENTS[sk.element]?.prime) {
            score += 14 * sk.primeChance;
            if (t.charging && t.element === 'prism') score += 48;
          }

          if (t.isBoss) score += 10;
          if (sk.pushback) score += 8 * ((t.gauge || 0) / 100);
        });

        // Multi-target bonus
        if (affected.length > 1) {
          score += (affected.length - 1) * 14;
        }

        // Recoil safety check for non-Prism casters at low HP
        if (sk.selfRecoilPct > 0 && actor.element !== 'prism' && actor.hp / Math.max(1, actor.maxHp) < 0.38) {
          score -= 48;
        }

        // Focus economy: conserve Focus when low (<=1), spend surplus when high (>=4)
        if (this.focus <= 1) {
          if (cost === 0) score += 48;
          else if (!anyReaction && !anyKill) score -= 32;
        } else if (this.focus === 2) {
          if (cost === 0) score += 12;
        } else if (this.focus >= 4 && cost > 0) {
          score += 16 * cost;
        }

        if (sk.focusGain > 0 && this.focus < this.maxFocus) {
          score += 10 * sk.focusGain;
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

  performEnemyAI() {
    const actor = this.activeUnit;
    if (!actor || actor.hp <= 0) {
      this.advanceToNextTurn();
      return;
    }

    // Boss telegraph mechanic: charges an element-matched Cataclysm on Turn 2, 5, 8...
    if (actor.isBoss && actor.charging) {
      actor.charging = false;
      const catTitle = CATACLYSM_TITLES[actor.element] || 'SHATTERED CATACLYSM';
      const catColor = ELEMENTS[actor.element]?.color || '#e879f9';
      this.showBanner(`${actor.name} unleashes ${catTitle}!`, catColor);
      this.performSkill(actor, 'boss_cataclysm', this.living('ally')[0]);
      this.busyTimer = 0.72;
      this.pendingNextTurn = true;
      return;
    }
    if (actor.isBoss && actor.turnsTaken % 3 === 2) {
      actor.charging = true;
      const hint = actor.element === 'prism'
        ? 'Trigger an Elemental REACTION to Interrupt!'
        : 'Hit Weakness or Reaction to Interrupt!';
      this.pushFloater(actor, 'CHARGING!', '#facc15', true);
      this.pushFx('ring', { fromUnit: actor, toUnit: actor, color: '#facc15', label: 'CHARGING', dur: 0.55 });
      this.showBanner(`${actor.name} is CHARGING! ${hint}`, '#facc15');
      this.addLog(`${actor.name} begins charging a heavy move — ${hint}`);
      sfx.shield();
      this.finishActorTurn(actor, this.getTurnDecay(), {});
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

    // Respect per-enemy skill cooldowns to eliminate heal/shield stalemates
    const readySkills = actor.skills.filter(id => !(actor.skillCooldowns?.[id] > 0));
    const pool = readySkills.length ? readySkills : [actor.skills[0]];

    let chosenSkillId = pool[0];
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

    const sk = SKILLS[chosenSkillId];
    const valid = this.getValidTargets(actor, chosenSkillId);
    let target = valid[0];

    if (sk.targetType === 'ally_single') {
      target = [...valid].sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp)[0];
    } else if (sk.targetType === 'self' || sk.targetType === 'ally_all') {
      target = actor;
    } else {
      // Pre-score each valid target once (strict Taunt/Front rules already enforced by getValidTargets)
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

    this.performSkill(actor, chosenSkillId, target);
    this.busyTimer = 0.65;
    this.pendingNextTurn = true;
  }

  performSkill(actor, skillId, primaryTarget) {
    const sk = SKILLS[skillId];
    const decay = this.getTurnDecay();
    actor.lunge = 1.0;

    // Element-matched Boss Cataclysm & +15% Element Affinity (STAB) bonus
    const effElement = skillId === 'boss_cataclysm' ? (actor.element || sk.element) : sk.element;
    const stabMult = effElement === actor.element ? 1.15 : 1.0;

    // Track freshly applied self effects so end-of-turn ticking doesn't prematurely decrement them
    const freshEffects = {
      buffs: new Set(),
      taunt: false,
      usedSkillId: skillId,
      appliedCooldown: Math.max(
        sk.cooldown || 0,
        actor.side === 'enemy' ? (ENEMY_SKILL_COOLDOWNS[skillId] || 0) : 0
      ),
    };

    // Focus cost & gain (for player squad)
    if (actor.side === 'ally') {
      if (sk.cost > 0) this.focus = Math.max(0, this.focus - sk.cost);
      if (sk.focusGain > 0) {
        const prev = this.focus;
        this.focus = Math.min(this.maxFocus, this.focus + sk.focusGain);
        if (this.focus > prev) {
          actor.xpLog.tactics += (this.focus - prev) * 10 * decay;
        }
      }
    }

    const targets = this.resolveAffectedTargets(actor, skillId, primaryTarget);
    const elColor = ELEMENTS[effElement]?.color || '#ffffff';
    const castName = skillId === 'boss_cataclysm' ? (CATACLYSM_TITLES[effElement] || sk.name) : sk.name;
    this.addLog(`${actor.name} uses ${castName}!`);

    // Self gauge boost
    if (sk.selfGaugeBoost) {
      actor.gauge = Math.min(99, actor.gauge + sk.selfGaugeBoost);
    }

    // === SUPPORT / HEAL / SHIELD / BUFF SKILLS ===
    if (sk.targetType === 'self' || sk.targetType === 'ally_single' || sk.targetType === 'ally_all') {
      let playedSound = false;
      let skillTacticsXp = 0;
      let gaveSupportAssist = false;

      const enemyAoeDamp = actor.side === 'enemy' && (sk.healAllScale || sk.shieldAllScale) ? 0.65 : 1.0;

      for (const ally of targets) {
        // Healing
        const hScale = sk.healScale || sk.healAllScale || 0;
        if (hScale > 0) {
          const rawHeal = Math.round((ally.maxHp * hScale + this.effStat(actor, 'atk') * 0.45) * (1 + (actor.healPct || 0)) * stabMult * enemyAoeDamp);
          const missing = ally.maxHp - ally.hp;
          const effectiveHeal = Math.min(missing, rawHeal);
          ally.hp = Math.min(ally.maxHp, ally.hp + rawHeal);
          this.pushFloater(ally, `+${rawHeal}`, '#4ade80');
          this.pushFx('heal_spark', { fromUnit: actor, toUnit: ally, color: '#4ade80', label: `+${rawHeal}`, dur: 0.45 });
          if (actor.side === 'ally' && effectiveHeal > 0) {
            // Action XP: ONLY effective missing HP healed counts!
            actor.xpLog.healed += effectiveHeal * 1.15 * decay;
            gaveSupportAssist = true;
          }
          if (actor.passive?.id === 'tidal_flow') {
            ally.gauge = Math.min(99, ally.gauge + 10 + (actor.tier - 1) * 2);
          }
          if (!playedSound) { sfx.heal(); playedSound = true; }
        }

        // Shielding
        const sScale = sk.shieldScale || sk.shieldAllScale || 0;
        if (sScale > 0) {
          const shieldAmt = Math.round((actor.maxHp * sScale + this.effStat(actor, 'def') * 0.8) * (1 + (actor.shieldPct || 0)) * stabMult * enemyAoeDamp);
          const prevShield = ally.shield;
          ally.shield = Math.min(ally.maxHp, ally.shield + shieldAmt);
          const actualShieldGain = Math.max(0, ally.shield - prevShield);
          this.pushFloater(ally, `+${shieldAmt} SHD`, '#facc15');
          this.pushFx('ring', { fromUnit: actor, toUnit: ally, color: '#facc15', label: 'SHIELD', dur: 0.42 });
          if (actor.side === 'ally' && actualShieldGain > 0) {
            // Action XP: ONLY effective shield added counts, capped sensibly per target!
            const cappedGain = Math.min(actualShieldGain, Math.round(ally.maxHp * 0.40));
            actor.xpLog.healed += cappedGain * 0.50 * decay;
            gaveSupportAssist = true;
          }
          if (actor.passive?.id === 'tidal_flow') {
            ally.gauge = Math.min(99, ally.gauge + 10 + (actor.tier - 1) * 2);
          }
          if (!playedSound) { sfx.shield(); playedSound = true; }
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
        if (sk.cleanse) {
          let cleansed = false;
          if (ally.debuffs.burnT > 0) { ally.debuffs.burnT = 0; ally.debuffs.burn = 0; ally.debuffs.burnSourceUid = null; cleansed = true; }
          if (ally.debuffs.atkT > 0) { ally.debuffs.atkT = 0; cleansed = true; }
          if (ally.debuffs.defT > 0) { ally.debuffs.defT = 0; cleansed = true; }
          if (ally.debuffs.spdT > 0) { ally.debuffs.spdT = 0; cleansed = true; }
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
          if (!playedSound) { sfx.heal(); playedSound = true; }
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
          if (!playedSound) { sfx.heal(); playedSound = true; }
        }
      }

      // Cap per-skill support tactics XP so AoE buffs can't farm 145 XP per cast,
      // while still giving Healers/Supports a fair +12 assist bump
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
    let offTacticsXp = 0;

    targets.forEach((target, idx) => {
      if (target.hp <= 0) return;

      // Rich attack VFX payloads: melee slash vs ranged/magic projectile
      if (sk.targetType === 'enemy_melee') {
        this.pushFx('slash', { fromUnit: actor, toUnit: target, color: elColor, label: castName, dur: 0.32 });
      } else {
        this.pushProjectile(actor, target, elColor);
        this.pushFx('slash', { fromUnit: actor, toUnit: target, color: elColor, dur: 0.26 });
      }

      // Slipstream evade passive
      if (target.passive?.id === 'slipstream') {
        const dodge = 0.14 + (target.tier - 1) * 0.03;
        if (Math.random() < dodge) {
          this.pushFloater(target, 'EVADE!', '#34d399', true);
          this.pushFx('ring', { toUnit: target, color: '#34d399', label: 'EVADE', dur: 0.35 });
          target.gauge = Math.min(99, target.gauge + 12);
          if (target.side === 'ally') target.xpLog.dmgTanked += 24 * decay;
          return;
        }
      }

      const pierceFalloff = sk.targetType === 'enemy_pierce' && idx > 0 ? 0.72 : 1.0;
      const atkVal = this.effStat(actor, 'atk');
      let defVal = this.effStat(target, 'def');

      let ignoreDef = sk.ignoreDef || 0;
      if (actor.passive?.id === 'faultline') {
        ignoreDef += 0.20 + (actor.tier - 1) * 0.04;
      }
      defVal *= Math.max(0.15, 1 - ignoreDef);

      const rawBase = atkVal * sk.power * pierceFalloff * stabMult * (100 / (100 + defVal * 1.35));
      const elMult = getElementMultiplier(effElement, target.element);
      let finalMult = elMult;

      if (elMult > 1.0) {
        triggeredWeak = true;
        finalMult += (actor.weakPct || 0);
        if (actor.passive?.id === 'cinder_surge') {
          finalMult += 0.15 + (actor.tier - 1) * 0.04;
        }
      }

      if (target.prime && actor.passive?.id === 'kindle') {
        finalMult *= 1 + (0.16 + (actor.tier - 1) * 0.04);
      }

      const isCrit = Math.random() < (actor.crit + (sk.critBonus || 0));
      if (isCrit) finalMult *= 1.45;

      const variance = 0.94 + Math.random() * 0.12;
      const preMitigation = Math.round(atkVal * sk.power * pierceFalloff * stabMult * finalMult * variance);
      const dmg = Math.max(4, Math.round(rawBase * finalMult * variance));
      const mitigated = Math.max(0, preMitigation - dmg);

      this.applyDamageToUnit(target, dmg, mitigated, actor, decay, { isWeak: elMult > 1.0, xpMult: 0.65 });

      // Lifesteal & Undertow passive
      let stealPct = sk.lifesteal || 0;
      if (actor.passive?.id === 'undertow' && target.prime === 'soaked') {
        stealPct += 0.14 + (actor.tier - 1) * 0.03;
      }
      if (stealPct > 0 && dmg > 0) {
        const healAmt = Math.max(3, Math.round(dmg * stealPct));
        const missing = actor.maxHp - actor.hp;
        actor.hp = Math.min(actor.maxHp, actor.hp + healAmt);
        this.pushFloater(actor, `+${healAmt}`, '#4ade80');
        this.pushFx('heal_spark', { fromUnit: target, toUnit: actor, color: '#4ade80', dur: 0.36 });
        if (actor.side === 'ally' && missing > 0) {
          actor.xpLog.healed += Math.min(missing, healAmt) * 0.7 * decay;
        }
      }

      // Floater text
      let label = `-${dmg}`;
      let color = '#f8fafc';
      if (elMult > 1.0) { label = `-${dmg} WEAK!`; color = '#facc15'; }
      else if (elMult < 1.0) { label = `-${dmg} RES`; color = '#94a3b8'; }
      if (isCrit) { label = `${label} ★`; color = '#fb923c'; }
      this.pushFloater(target, label, color, elMult > 1.0 || isCrit);

      // Pushback from skill
      if (sk.pushback && target.hp > 0) {
        target.gauge = Math.max(0, target.gauge - sk.pushback);
        if (actor.side === 'ally') offTacticsXp += 8 * decay;
      }

      // === ELEMENTAL REACTION CHECK ===
      const reaction = resolveReaction(target.prime, effElement);
      if (reaction && target.hp > 0) {
        triggeredReaction = true;
        target.prime = null; // consume prime
        // Magma Crack ('burst') genuinely ignores Defense by scaling from preMitigation!
        const reactionBase = reaction.effect === 'burst' ? preMitigation : dmg;
        const rDmg = Math.max(6, Math.round(reactionBase * reaction.bonusMult * (1 + (actor.reactionPct || 0))));

        this.applyDamageToUnit(target, rDmg, 0, actor, decay, { isWeak: false, xpMult: 0.75 });
        this.pushFloater(target, `${reaction.name}! -${rDmg}`, reaction.color, true);
        this.pushFx('reaction_burst', { fromUnit: actor, toUnit: target, color: reaction.color, label: reaction.name, dur: 0.55 });
        this.showBanner(`${reaction.name}! ${reaction.desc}`, reaction.color);
        this.addLog(`REACTION: ${reaction.name} on ${target.name} (-${rDmg})!`);
        this.shake = 0.35;

        if (actor.side === 'ally') {
          offTacticsXp += 20 * decay;
        }

        // Reaction bonus effect
        if (reaction.effect === 'row_burn') {
          const rowPeers = this.living(target.side).filter(u => u.row === target.row);
          for (const peer of rowPeers) {
            peer.debuffs.burn = Math.max(peer.debuffs.burn, Math.round(atkVal * 0.32));
            peer.debuffs.burnT = 2;
            peer.debuffs.burnSourceUid = actor.uid;
            if (peer !== target) {
              const spread = Math.round(rDmg * 0.6);
              // Wildfire splash goes through Shield -> HP -> Hearthblood -> Action XP!
              this.applyDamageToUnit(peer, spread, 0, actor, decay, { xpMult: 0.65 });
              this.pushFloater(peer, `-${spread} WILDFIRE`, '#fb923c');
              this.pushFx('reaction_burst', { fromUnit: target, toUnit: peer, color: '#f97316', label: 'WILDFIRE', dur: 0.42 });
            }
          }
        } else if (reaction.effect === 'weaken') {
          target.debuffs.atk = 0.25;
          target.debuffs.atkT = 2;
        } else if (reaction.effect === 'pushback') {
          target.gauge = Math.max(0, target.gauge - 35);
          this.pushFloater(target, '-35% TURN', '#eab308');
        } else if (reaction.effect === 'shred') {
          target.debuffs.def = 0.30;
          target.debuffs.defT = 2;
        } else if (reaction.effect === 'slow') {
          target.debuffs.spd = 0.25;
          target.debuffs.spdT = 2;
        } else if (reaction.effect === 'refund_focus') {
          if (actor.side === 'ally') {
            this.focus = Math.min(this.maxFocus, this.focus + 1);
            this.pushFloater(actor, '+1 FOCUS', '#e879f9');
            if (actor.passive?.id === 'refraction') {
              actor.gauge = Math.min(99, actor.gauge + 28 + (actor.tier - 1) * 5);
              this.pushFloater(actor, 'REFRACT!', '#e879f9', true);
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

      // === BOSS CHARGE INTERRUPT ===
      // Only interrupts surviving bosses; Prism bosses REQUIRE an Elemental Reaction!
      const canInterrupt = target.element === 'prism' ? !!reaction : (elMult > 1.0 || !!reaction);
      if (target.hp > 0 && target.charging && canInterrupt) {
        target.charging = false;
        target.gauge = Math.max(0, target.gauge - 30);
        if (actor.side === 'ally') {
          this.focus = Math.min(this.maxFocus, this.focus + 1);
          actor.xpLog.tactics += 35 * decay;
        }
        this.pushFloater(target, 'INTERRUPTED!', '#38bdf8', true);
        this.pushFx('ring', { fromUnit: actor, toUnit: target, color: '#38bdf8', label: 'INTERRUPTED', dur: 0.55 });
        this.showBanner(`INTERRUPTED ${target.name}'s charge! (+1 Focus)`, '#38bdf8');
        this.addLog(`${actor.name} interrupted ${target.name}'s charge!`);
        this.shake = 0.4;
      }
    });

    if (actor.side === 'ally' && offTacticsXp > 0) {
      actor.xpLog.tactics += Math.min(34 * decay, offTacticsXp);
    }

    // Volatile Prism Tome recoil when cast by non-Prism units (bypasses shields, clamped to 1 HP)
    if (sk.selfRecoilPct > 0 && actor.element !== 'prism' && actor.hp > 0) {
      const recoil = Math.max(4, Math.round(actor.maxHp * sk.selfRecoilPct));
      this.applyDamageToUnit(actor, recoil, 0, null, decay, { isRecoil: true, minHp: 1, ignoreShield: true });
      this.pushFloater(actor, `-${recoil} RECOIL`, '#e879f9');
      this.pushFx('ring', { toUnit: actor, color: '#e879f9', label: 'RECOIL', dur: 0.36 });
      this.addLog(`${actor.name} suffers -${recoil} volatile Prism recoil!`);
    }

    if (triggeredReaction) sfx.reaction();
    else if (triggeredWeak) sfx.weak();
    else sfx.hit();

    if (triggeredWeak || triggeredReaction) this.shake = Math.max(this.shake, 0.24);
    this.finishActorTurn(actor, decay, freshEffects);
  }

  finishActorTurn(actor, decay, freshEffects = {}) {
    this.applyEndOfTurnPassives(actor, decay);
    if (!actor || actor.hp <= 0) return;

    // Tick buff/debuff/taunt durations at END of actor's turn so 2-turn effects last 2 full turns!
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

    // Tick existing skill cooldowns, then apply cooldown for the skill just used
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
  }

  applyEndOfTurnPassives(actor, decay) {
    if (actor.hp <= 0) return;
    if (actor.side === 'ally' && actor.passive?.id === 'earthen_grace') {
      const friends = this.living('ally');
      if (friends.length) {
        const lowest = [...friends].sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp)[0];
        const amt = Math.round(actor.maxHp * (0.10 + (actor.tier - 1) * 0.02) * (1 + actor.shieldPct));
        const prevShield = lowest.shield;
        lowest.shield = Math.min(lowest.maxHp, lowest.shield + amt);
        const actualGain = Math.max(0, lowest.shield - prevShield);
        this.pushFloater(lowest, `+${amt} SHD`, '#f59e0b');
        this.pushFx('ring', { fromUnit: actor, toUnit: lowest, color: '#f59e0b', dur: 0.36 });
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

    // Persist surviving HP% (full restore on defeat back at Town)
    for (const a of this.allies) {
      const inst = this.state.roster[a.charId];
      if (!inst) continue;
      inst.hpPct = won ? Math.max(0.15, a.hp / a.maxHp) : 1.0;
    }

    // Action-Based XP budget smoothly scales across Lv.1 -> Lv.33 so tier milestones feel earned
    const lv = this.squadDef.level || 1;
    const baseBattleXpBudget = Math.round(
      70 + lv * 50 + lv * lv * 4.6 + (this.squadDef.elite ? 140 : 0) + (this.squadDef.boss ? 320 : 0)
    );
    const maxSingleUnitXp = Math.round(baseBattleXpBudget * 1.08);
    const activeAllies = this.allies.filter(a => a.turnsTaken > 0);
    const avgRawAction = activeAllies.length
      ? activeAllies.reduce((s, a) => s + a.xpLog.dmgDealt + a.xpLog.dmgTanked + a.xpLog.healed + a.xpLog.tactics, 0) / activeAllies.length
      : 0;

    const xpReports = [];
    for (const a of this.allies) {
      const rawAction = a.xpLog.dmgDealt + a.xpLog.dmgTanked + a.xpLog.healed + a.xpLog.tactics;
      // Scale Action XP relative to squad enemy power while preserving tight role parity across tank/healer/DPS
      const scaleFactor = baseBattleXpBudget / Math.max(95, this.totalEnemyPower * 0.34);
      let earned = Math.min(maxSingleUnitXp, Math.round(rawAction * scaleFactor * (won ? 1.0 : 0.45)));
      // Participation floor for active contributors so healers/tanks/strikers stay within ~1 level over a campaign
      if (a.turnsTaken > 0 && rawAction > 0) {
        const floorXp = Math.round(Math.min(baseBattleXpBudget * 0.93, avgRawAction * scaleFactor * 0.93) * (won ? 1.0 : 0.45));
        earned = Math.max(earned, floorXp);
      }
      const res = grantActionXp(this.state, a.charId, earned, a.xpLog);
      xpReports.push({
        charId: a.charId,
        name: a.name,
        element: a.element,
        xpGained: res.finalXp,
        levelsGained: res.levelsGained,
        newLevel: this.state.roster[a.charId].level,
        newSkills: res.newSkills,
        breakdown: {
          dmg: Math.round(a.xpLog.dmgDealt),
          tank: Math.round(a.xpLog.dmgTanked),
          heal: Math.round(a.xpLog.healed),
          tactics: Math.round(a.xpLog.tactics),
        },
      });
    }

    let bronzeEarned = 0;
    let silverEarned = 0;
    let goldEarned = 0;
    const matsEarned = {};
    if (won) {
      sfx.victory();
      const dropMult = 1 + (this.globals.dropPct || 0);
      bronzeEarned = Math.round((this.squadDef.bronze || 0) * dropMult);
      silverEarned = Math.round((this.squadDef.silver || 0) * dropMult);
      // Boss/Elite Gold is a fixed prestige reward (unaffected by farming drop%)
      goldEarned = Math.round(this.squadDef.gold || 0);
      if (bronzeEarned > 0) this.state.bronze = (this.state.bronze || 0) + bronzeEarned;
      if (silverEarned > 0) this.state.silver = (this.state.silver || 0) + silverEarned;
      if (goldEarned > 0) this.state.gold = (this.state.gold || 0) + goldEarned;
      for (const [matId, qty] of Object.entries(this.squadDef.mats || {})) {
        const finalQty = Math.max(1, Math.round(qty * dropMult));
        this.state.materials[matId] = (this.state.materials[matId] || 0) + finalQty;
        matsEarned[matId] = finalQty;
      }
      this.state.battlesWon += 1;
      this.state.defeatedEnemies[this.squadDef.id] = (this.state.defeatedEnemies[this.squadDef.id] || 0) + 1;
      this.state.cooldownEnemies[this.squadDef.id] = true;
    } else {
      sfx.defeat();
    }

    saveState(this.state);
    this.summary = {
      won,
      squadName: this.squadDef.name,
      bronzeEarned,
      silverEarned,
      goldEarned,
      matsEarned,
      xpReports,
    };
    if (this.onFinish) this.onFinish(this.summary);
  }

  update(dt) {
    const effDt = dt * (this.speedMult || 1);
    // Decay visual animations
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
