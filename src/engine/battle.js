import { CHAR_BY_ID } from '../data/characters.js';
import { ELEMENTS, getElementMultiplier, resolveReaction } from '../data/elements.js';
import { SKILLS } from '../data/skills.js';
import { computeCharacterStats, computeGlobalBonuses, grantActionXp, saveState } from './state.js';
import { sfx } from './sfx.js';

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
        gauge: def.passive.id === 'tailwind' ? 15 : Math.random() * 8,
        prime: null,
        buffs: { atk: 0, atkT: 0, def: 0, defT: 0, spd: 0, spdT: 0 },
        debuffs: { atk: 0, atkT: 0, def: 0, defT: 0, spd: 0, spdT: 0, burn: 0, burnT: 0 },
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
        gauge: Math.random() * 8,
        prime: null,
        buffs: { atk: 0, atkT: 0, def: 0, defT: 0, spd: 0, spdT: 0 },
        debuffs: { atk: 0, atkT: 0, def: 0, defT: 0, spd: 0, spdT: 0, burn: 0, burnT: 0 },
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

  addLog(msg) {
    this.log.unshift(msg);
    if (this.log.length > 18) this.log.pop();
  }

  pushFloater(unit, text, color = '#ffffff', big = false) {
    this.fx.push({
      type: 'floater',
      uid: unit.uid,
      text,
      color,
      big,
      t: 0,
      dur: big ? 1.25 : 0.95,
      ox: (Math.random() - 0.5) * 26,
    });
  }

  pushProjectile(fromUnit, toUnit, color) {
    this.fx.push({
      type: 'projectile',
      fromUid: fromUnit.uid,
      toUid: toUnit.uid,
      color,
      t: 0,
      dur: 0.28,
    });
  }

  showBanner(text, color = '#facc15') {
    this.banner = { text, color, t: 0, dur: 1.6 };
  }

  getTurnDecay() {
    // Anti-stall Action XP guardrail: full XP for turns 1..12, smoothly decays afterwards
    if (this.turnCount <= 12) return 1.0;
    return Math.max(0.2, 1.0 - (this.turnCount - 12) * 0.07);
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

    // Tick Burn DoT at start of turn
    if (actor.debuffs.burnT > 0 && actor.hp > 0) {
      const burnDmg = Math.max(3, Math.round(actor.debuffs.burn));
      actor.hp = Math.max(0, actor.hp - burnDmg);
      this.pushFloater(actor, `-${burnDmg} BURN`, '#fb923c');
      actor.debuffs.burnT -= 1;
      if (actor.hp <= 0) {
        this.addLog(`${actor.name} fell to Burn!`);
        if (this.checkBattleEnd()) return;
        this.advanceToNextTurn();
        return;
      }
    }

    // Tick buff/debuff durations
    for (const key of ['atkT', 'defT', 'spdT']) {
      if (actor.buffs[key] > 0) actor.buffs[key] -= 1;
      if (actor.debuffs[key] > 0) actor.debuffs[key] -= 1;
    }
    if (actor.tauntT > 0) actor.tauntT -= 1;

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
      this.selectedSkillId = actor.skills[0];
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
    if (sk.cost > this.focus) {
      sfx.tap();
      return false;
    }
    this.selectedSkillId = skillId;
    sfx.tap();
    return true;
  }

  /**
   * Returns valid target units for a given actor & skill, enforcing 2-Front/3-Back melee rules!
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
    if (sk.targetType === 'enemy_single' || sk.targetType === 'enemy_pierce') {
      if (sk.targetType === 'enemy_pierce') {
        const frontFoes = foes.filter(f => f.row === 'front');
        if (frontFoes.length > 0) return frontFoes;
      }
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
    const valid = this.getValidTargets(this.activeUnit, this.selectedSkillId);
    const sk = SKILLS[this.selectedSkillId];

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

  performEnemyAI() {
    const actor = this.activeUnit;
    if (!actor || actor.hp <= 0) {
      this.advanceToNextTurn();
      return;
    }

    // Boss telegraph mechanic: every 3rd turn charges Shattered Cataclysm!
    if (actor.isBoss && actor.charging) {
      actor.charging = false;
      this.showBanner(`${actor.name} unleashes SHATTERED CATACLYSM!`, '#e879f9');
      this.performSkill(actor, 'boss_cataclysm', this.living('ally')[0]);
      this.busyTimer = 0.72;
      this.pendingNextTurn = true;
      return;
    }
    if (actor.isBoss && actor.turnsTaken % 3 === 0) {
      actor.charging = true;
      this.pushFloater(actor, 'CHARGING!', '#facc15', true);
      this.showBanner(`${actor.name} is CHARGING! Hit Weakness/Reaction to Interrupt!`, '#facc15');
      this.addLog(`${actor.name} begins charging a heavy move — hit its weakness to interrupt!`);
      sfx.shield();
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

    // Pick smart skill
    let chosenSkillId = actor.skills[0];
    const woundedFriend = friends.find(f => f.hp / f.maxHp < 0.62);
    const healSkill = actor.skills.find(id => SKILLS[id]?.healScale || SKILLS[id]?.healAllScale);
    const shieldSkill = actor.skills.find(id => SKILLS[id]?.shieldScale || SKILLS[id]?.shieldAllScale);

    if (woundedFriend && healSkill && Math.random() < 0.65) {
      chosenSkillId = healSkill;
    } else if (actor.shield <= 0 && shieldSkill && Math.random() < 0.35) {
      chosenSkillId = shieldSkill;
    } else if (actor.skills.length > 1 && Math.random() < 0.52) {
      chosenSkillId = actor.skills[1 + Math.floor(Math.random() * (actor.skills.length - 1))];
    }

    const sk = SKILLS[chosenSkillId];
    const valid = this.getValidTargets(actor, chosenSkillId);
    let target = valid[0];

    if (sk.targetType === 'ally_single') {
      target = [...valid].sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp)[0];
    } else if (sk.targetType === 'self' || sk.targetType === 'ally_all') {
      target = actor;
    } else {
      // Favor frontline taunters / high-threat allies, or weak element matchups
      target = valid.reduce((best, cand) => {
        const bestScore = (best.threat || 0) * 30 + getElementMultiplier(sk.element, best.element) * 20 + (best.row === 'front' ? 8 : 0) + Math.random() * 14;
        const candScore = (cand.threat || 0) * 30 + getElementMultiplier(sk.element, cand.element) * 20 + (cand.row === 'front' ? 8 : 0) + Math.random() * 14;
        return candScore > bestScore ? cand : best;
      }, valid[0]);
    }

    this.performSkill(actor, chosenSkillId, target);
    this.busyTimer = 0.65;
    this.pendingNextTurn = true;
  }

  performSkill(actor, skillId, primaryTarget) {
    const sk = SKILLS[skillId];
    const decay = this.getTurnDecay();
    actor.lunge = 1.0;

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
    const elColor = ELEMENTS[sk.element]?.color || '#ffffff';
    this.addLog(`${actor.name} uses ${sk.name}!`);

    // Self gauge boost
    if (sk.selfGaugeBoost) {
      actor.gauge = Math.min(99, actor.gauge + sk.selfGaugeBoost);
    }

    // === SUPPORT / HEAL / SHIELD / BUFF SKILLS ===
    if (sk.targetType === 'self' || sk.targetType === 'ally_single' || sk.targetType === 'ally_all') {
      let playedSound = false;
      for (const ally of targets) {
        // Healing
        const hScale = sk.healScale || sk.healAllScale || 0;
        if (hScale > 0) {
          const rawHeal = Math.round((ally.maxHp * hScale + this.effStat(actor, 'atk') * 0.45) * (1 + (actor.healPct || 0)));
          const missing = ally.maxHp - ally.hp;
          const effectiveHeal = Math.min(missing, rawHeal);
          ally.hp = Math.min(ally.maxHp, ally.hp + rawHeal);
          this.pushFloater(ally, `+${rawHeal}`, '#4ade80');
          if (actor.side === 'ally' && effectiveHeal > 0) {
            // Action XP: ONLY effective missing HP healed counts!
            actor.xpLog.healed += effectiveHeal * 0.85 * decay;
          }
          if (actor.passive?.id === 'tidal_flow') {
            ally.gauge = Math.min(99, ally.gauge + 10 + (actor.tier - 1) * 2);
          }
          if (!playedSound) { sfx.heal(); playedSound = true; }
        }

        // Shielding
        const sScale = sk.shieldScale || sk.shieldAllScale || 0;
        if (sScale > 0) {
          const shieldAmt = Math.round((actor.maxHp * sScale + this.effStat(actor, 'def') * 0.8) * (1 + (actor.shieldPct || 0)));
          ally.shield = Math.min(ally.maxHp, ally.shield + shieldAmt);
          this.pushFloater(ally, `+${shieldAmt} SHD`, '#facc15');
          if (actor.side === 'ally') {
            actor.xpLog.healed += shieldAmt * 0.45 * decay;
          }
          if (actor.passive?.id === 'tidal_flow') {
            ally.gauge = Math.min(99, ally.gauge + 10 + (actor.tier - 1) * 2);
          }
          if (!playedSound) { sfx.shield(); playedSound = true; }
        }

        // Taunt
        if (sk.tauntTurns) {
          ally.tauntT = Math.max(ally.tauntT, sk.tauntTurns);
          this.pushFloater(ally, 'TAUNT', '#f59e0b');
          if (actor.side === 'ally') actor.xpLog.tactics += 16 * decay;
        }

        // Cleanse
        if (sk.cleanse) {
          let cleansed = false;
          if (ally.debuffs.burnT > 0) { ally.debuffs.burnT = 0; cleansed = true; }
          if (ally.debuffs.atkT > 0) { ally.debuffs.atkT = 0; cleansed = true; }
          if (ally.debuffs.defT > 0) { ally.debuffs.defT = 0; cleansed = true; }
          if (ally.debuffs.spdT > 0) { ally.debuffs.spdT = 0; cleansed = true; }
          if (cleansed && actor.side === 'ally') actor.xpLog.tactics += 18 * decay;
        }

        // Buff
        if (sk.buff) {
          ally.buffs[sk.buff.stat] = sk.buff.pct;
          ally.buffs[sk.buff.stat + 'T'] = sk.buff.turns;
          this.pushFloater(ally, `+${sk.buff.stat.toUpperCase()}`, '#38bdf8');
          if (actor.side === 'ally') actor.xpLog.tactics += 14 * decay;
          if (!playedSound) { sfx.heal(); playedSound = true; }
        }

        // Turn gauge boost
        const gBoost = sk.gaugeBoost || sk.gaugeAllBoost || 0;
        if (gBoost > 0) {
          ally.gauge = Math.min(99, ally.gauge + gBoost);
          this.pushFloater(ally, `+${gBoost}% SPD`, '#34d399');
          if (actor.side === 'ally') actor.xpLog.tactics += 15 * decay;
        }
      }
      this.applyEndOfTurnPassives(actor, decay);
      return;
    }

    // === OFFENSIVE SKILLS ===
    let triggeredReaction = false;
    let triggeredWeak = false;

    targets.forEach((target, idx) => {
      if (target.hp <= 0) return;
      this.pushProjectile(actor, target, elColor);

      // Slipstream evade passive
      if (target.passive?.id === 'slipstream') {
        const dodge = 0.14 + (target.tier - 1) * 0.03;
        if (Math.random() < dodge) {
          this.pushFloater(target, 'EVADE!', '#34d399', true);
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

      const rawBase = atkVal * sk.power * pierceFalloff * (100 / (100 + defVal * 1.35));
      const elMult = getElementMultiplier(sk.element, target.element);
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
      const preMitigation = Math.round(atkVal * sk.power * pierceFalloff * finalMult * variance);
      let dmg = Math.max(4, Math.round(rawBase * finalMult * variance));
      const mitigated = Math.max(0, preMitigation - dmg);

      // Apply to Shield then HP
      const shieldAbsorbed = Math.min(target.shield, dmg);
      target.shield -= shieldAbsorbed;
      const hpDmg = dmg - shieldAbsorbed;
      target.hp = Math.max(0, target.hp - hpDmg);
      target.hitFlash = 1.0;

      // Hearthblood passive
      if (target.passive?.id === 'hearthblood' && dmg > 0) {
        target.hearthStacks = Math.min(4, target.hearthStacks + 1);
      }

      // Action XP: Attacker (Damage Dealt) & Defender (Damage Taken + Mitigated + Shielded)
      if (actor.side === 'ally') {
        const weakBonus = elMult > 1.0 ? 1.25 : 1.0;
        actor.xpLog.dmgDealt += dmg * 0.65 * weakBonus * decay;
      }
      if (target.side === 'ally') {
        target.xpLog.dmgTanked += (hpDmg * 0.55 + (mitigated + shieldAbsorbed) * 0.45) * decay;
      }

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
        if (actor.side === 'ally') actor.xpLog.tactics += 10 * decay;
      }

      // === ELEMENTAL REACTION CHECK ===
      const reaction = resolveReaction(target.prime, sk.element);
      if (reaction && target.hp > 0) {
        triggeredReaction = true;
        target.prime = null; // consume prime
        const rDmg = Math.max(6, Math.round(dmg * reaction.bonusMult * (1 + (actor.reactionPct || 0))));
        const rShd = Math.min(target.shield, rDmg);
        target.shield -= rShd;
        target.hp = Math.max(0, target.hp - (rDmg - rShd));

        this.pushFloater(target, `${reaction.name}! -${rDmg}`, reaction.color, true);
        this.showBanner(`${reaction.name}! ${reaction.desc}`, reaction.color);
        this.addLog(`REACTION: ${reaction.name} on ${target.name} (-${rDmg})!`);
        this.shake = 0.35;

        if (actor.side === 'ally') {
          actor.xpLog.dmgDealt += rDmg * 0.8 * decay;
          actor.xpLog.tactics += 22 * decay;
        }

        // Reaction bonus effect
        if (reaction.effect === 'row_burn') {
          const rowPeers = this.living(target.side).filter(u => u.row === target.row);
          for (const peer of rowPeers) {
            peer.debuffs.burn = Math.max(peer.debuffs.burn, Math.round(atkVal * 0.32));
            peer.debuffs.burnT = 2;
            if (peer !== target) {
              const spread = Math.round(rDmg * 0.6);
              peer.hp = Math.max(0, peer.hp - spread);
              this.pushFloater(peer, `-${spread} WILDFIRE`, '#fb923c');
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
        const primeId = ELEMENTS[sk.element]?.prime;
        if (primeId && Math.random() < sk.primeChance) {
          target.prime = primeId;
          if (actor.side === 'ally') actor.xpLog.tactics += 9 * decay;
        }
      }

      // === BOSS CHARGE INTERRUPT ===
      if (target.charging && (elMult > 1.0 || reaction)) {
        target.charging = false;
        target.gauge = Math.max(0, target.gauge - 30);
        if (actor.side === 'ally') {
          this.focus = Math.min(this.maxFocus, this.focus + 1);
          actor.xpLog.tactics += 35 * decay;
        }
        this.pushFloater(target, 'INTERRUPTED!', '#38bdf8', true);
        this.showBanner(`INTERRUPTED ${target.name}'s charge! (+1 Focus)`, '#38bdf8');
        this.addLog(`${actor.name} interrupted ${target.name}'s charge!`);
        this.shake = 0.4;
      }
    });

    if (triggeredReaction) sfx.reaction();
    else if (triggeredWeak) sfx.weak();
    else sfx.hit();

    if (triggeredWeak || triggeredReaction) this.shake = Math.max(this.shake, 0.24);
    this.applyEndOfTurnPassives(actor, decay);
  }

  applyEndOfTurnPassives(actor, decay) {
    if (actor.hp <= 0) return;
    if (actor.side === 'ally' && actor.passive?.id === 'earthen_grace') {
      const friends = this.living('ally');
      if (friends.length) {
        const lowest = [...friends].sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp)[0];
        const amt = Math.round(actor.maxHp * (0.10 + (actor.tier - 1) * 0.02) * (1 + actor.shieldPct));
        lowest.shield = Math.min(lowest.maxHp, lowest.shield + amt);
        this.pushFloater(lowest, `+${amt} SHD`, '#f59e0b');
        actor.xpLog.healed += amt * 0.4 * decay;
      }
    }
  }

  finishBattle(won) {
    this.phase = won ? 'victory' : 'defeat';
    this.pendingNextTurn = false;
    this.pendingEnemyAction = false;

    // Persist surviving HP% (minimum 20% after defeat back at Town)
    for (const a of this.allies) {
      const inst = this.state.roster[a.charId];
      if (!inst) continue;
      inst.hpPct = won ? Math.max(0.15, a.hp / a.maxHp) : 1.0;
    }

    // Compute Action-Based XP for every participating ally!
    // Soft cap per character based on squad level & enemy power so stalling can't break progression.
    const baseBattleXpBudget = 60 + this.squadDef.level * 28 + (this.squadDef.boss ? 95 : 0);
    const maxSingleUnitXp = Math.round(baseBattleXpBudget * 1.75);

    const xpReports = [];
    for (const a of this.allies) {
      const rawAction = a.xpLog.dmgDealt + a.xpLog.dmgTanked + a.xpLog.healed + a.xpLog.tactics;
      // Scale Action XP sensibly against enemy total HP while strictly rewarding active contribution (0 action = 0 XP!)
      const scaleFactor = baseBattleXpBudget / Math.max(85, this.totalEnemyPower * 0.36);
      const earned = Math.min(maxSingleUnitXp, Math.round(rawAction * scaleFactor * (won ? 1.0 : 0.45)));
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

    let goldEarned = 0;
    const matsEarned = {};
    if (won) {
      sfx.victory();
      const dropMult = 1 + (this.globals.dropPct || 0);
      goldEarned = Math.round(this.squadDef.gold * dropMult);
      this.state.gold += goldEarned;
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
      goldEarned,
      matsEarned,
      xpReports,
    };
    if (this.onFinish) this.onFinish(this.summary);
  }

  update(dt) {
    // Decay visual animations
    this.shake = Math.max(0, this.shake - dt * 1.4);
    for (const u of this.allUnits) {
      u.lunge = Math.max(0, u.lunge - dt * 4.2);
      u.hitFlash = Math.max(0, u.hitFlash - dt * 3.8);
    }
    for (let i = this.fx.length - 1; i >= 0; i--) {
      this.fx[i].t += dt;
      if (this.fx[i].t >= this.fx[i].dur) this.fx.splice(i, 1);
    }
    if (this.banner) {
      this.banner.t += dt;
      if (this.banner.t >= this.banner.dur) this.banner = null;
    }

    if (this.phase === 'animating') {
      this.busyTimer -= dt;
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
