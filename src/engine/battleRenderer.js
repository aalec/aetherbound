import { ELEMENTS, getElementMultiplier, resolveReaction } from '../data/elements.js';
import { SKILLS } from '../data/skills.js';
import { GOLD, GOLD_LT, INK, SERIF, TAU, fill, glow, light, mix, rgba, starD } from './artkit.js';
import { ARENA, drawArena, drawArenaMotes, drawPad } from './battleArena.js';
import { drawBattleFx, floaterMetrics } from './battleFx.js';
import { drawCharacterBody, renderCharacterAvatarCanvas } from './sprites.js';

export { drawCharacterBody };

const PLATE = 'rgba(15, 23, 42, 0.90)';
const UI_FONT = '-apple-system, BlinkMacSystemFont, "Segoe UI", system-ui, sans-serif';

/** Vertical distance from a unit's origin to its feet, before unit scale. */
const footOf = (layout) => (layout.shortLandscape ? 19 : layout.compact ? 19 : 22);

/** Canvas width from which the arena has room for bigger units and full-name plates. */
const WIDE_W = 880; // a 900px window, less the page gutter

/** Combat text starts on a unit's torso and drifts up its body, px from the unit's origin before unit scale. */
const FLOATER_START = 2;
const FLOATER_RISE = 22;
/** Lowest a stack may reach: just under the feet, short of the nameplate of the unit below. */
const FLOATER_FLOOR = 32;
const FLOATER_MAX_LINES = 5;
/** Widest a line may be on phones, where columns stand close together. */
const FLOATER_TIGHT_W = 84;

/** "Roost Lancer" -> "R. Lancer": squads share their first word, so the last one tells them apart. */
function shortName(name) {
  const words = name.trim().split(/\s+/);
  if (words.length < 2) return name;
  return `${words.slice(0, -1).map(w => `${w[0]}.`).join('')} ${words[words.length - 1]}`;
}

/** Clean dark-slate rounded plate with a crisp border. */
function plate(ctx, x, y, w, h, r, border, bw = 1) {
  ctx.fillStyle = PLATE;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.fill();
  ctx.strokeStyle = border || 'rgba(148, 163, 184, 0.35)';
  ctx.lineWidth = bw;
  ctx.stroke();
}

function primeColor(prime) {
  const key = Object.keys(ELEMENTS).find(k => ELEMENTS[k].prime === prime);
  return key ? ELEMENTS[key].color : '#38bdf8';
}

const REVIVE_COL = '#e879f9';
const MIRROR_COL = '#a5f3fc';

/** Bold outlined status pill centered on x. Returns its height. */
function drawPill(ctx, x, y, text, col, tight, pulse = 1, cracked = false) {
  ctx.save();
  ctx.font = `800 ${tight ? 8 : 9.5}px ${UI_FONT}`;
  const h = tight ? 13 : 16;
  const icon = cracked ? h - 3 : 0;
  const w = ctx.measureText(text).width + (tight ? 11 : 15) + icon;
  const left = x - w / 2;
  ctx.fillStyle = 'rgba(15, 15, 28, 0.95)';
  ctx.beginPath();
  ctx.roundRect(left, y, w, h, h / 2);
  ctx.fill();
  ctx.fillStyle = rgba(col, 0.12 + pulse * 0.16);
  ctx.fill();
  ctx.strokeStyle = rgba(col, 0.65 + pulse * 0.35);
  ctx.lineWidth = 1.6;
  ctx.stroke();
  if (cracked) {
    // Shard of ice split by a crack
    const cx = left + h * 0.72;
    const cy = y + h / 2;
    const r = h * 0.3;
    ctx.fillStyle = '#7dd3fc';
    ctx.beginPath();
    ctx.moveTo(cx, cy - r * 1.25); ctx.lineTo(cx + r, cy); ctx.lineTo(cx, cy + r * 1.25); ctx.lineTo(cx - r, cy);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(cx + r * 0.1, cy - r * 1.2); ctx.lineTo(cx - r * 0.3, cy - r * 0.2); ctx.lineTo(cx + r * 0.35, cy + r * 0.2); ctx.lineTo(cx - r * 0.1, cy + r * 1.2);
    ctx.stroke();
  }
  ctx.fillStyle = mix(col, '#ffffff', 0.25);
  ctx.textAlign = 'center';
  ctx.fillText(text, x + icon / 2, y + h / 2 + (tight ? 2.9 : 3.4));
  ctx.restore();
  return h;
}

/** Whether this hit stops the target's charge. Overdrive and regular boss charges break differently. */
function canInterrupt(battle, target, sk, mult, reaction) {
  if (battle.squadDef?.mechanic === 'telegraphed_overdrive' && battle._isMechanicHost(target)) {
    return battle._isOverdriveInterrupt(sk, battle.activeUnit, reaction);
  }
  return target.element === 'prism' ? !!reaction : mult > 1 || !!reaction;
}

export class BattleRenderer {
  constructor() {
    this.unitScreenBounds = {}; // uid -> { x, y, rx, ry, r } in screen CSS pixels
    this.unitRects = {};        // backwards-compat mirror of unitScreenBounds
    this.hoveredUid = null;
    this.previewUid = null;     // touch preview target on mobile
    this.layout = { scale: 1, ox: 0, oy: 0, viewW: 1060, viewH: 520, compact: false, shortLandscape: false };
    this.visualHp = {};         // uid -> smoothly trailing HP value for white damage trail
    this.lastTime = 0;
    this.dt = 0.016;
  }

  computeLayout(viewW, viewH) {
    const compact = viewW < 620;
    const shortLandscape = !compact && viewH < 320;

    if (shortLandscape) {
      const topMargin = 42;
      const botMargin = 18;
      const scale = Math.max(0.46, Math.min(0.68, viewH / 340));
      return {
        scale,
        ox: 0,
        oy: 0,
        viewW,
        viewH,
        compact: false,
        shortLandscape: true,
        logicalW: viewW,
        logicalH: viewH,
        topMargin,
        botMargin,
        spriteBaseScale: scale,
      };
    }

    const logicalW = compact ? 540 : 1060;
    const logicalH = compact ? 440 : 520;
    const topMargin = compact ? 52 : 60;
    const botMargin = compact ? 18 : 22;
    const sideMargin = compact ? 8 : 16;

    const availW = Math.max(180, viewW - sideMargin * 2);
    const availH = Math.max(180, viewH - topMargin - botMargin);
    const scale = Math.min(availW / logicalW, availH / logicalH);
    const ox = (viewW - logicalW * scale) / 2;
    const oy = topMargin + (availH - logicalH * scale) / 2;
    const wide = viewW >= WIDE_W;
    const spriteBaseScale = Math.max(0.68, Math.min(wide ? 1.21 : 1.08, scale * (compact ? 1.12 : wide ? 1.165 : 1.04)));

    return {
      scale,
      ox,
      oy,
      viewW,
      viewH,
      compact,
      wide,
      shortLandscape: false,
      logicalW,
      logicalH,
      topMargin,
      botMargin,
      spriteBaseScale,
    };
  }

  // Returns screen-space slot coordinates directly for all 3 layout modes
  _getSlotDefinitions(layout) {
    const { compact, shortLandscape, logicalW, scale, ox, oy, viewW, viewH, topMargin, botMargin } = layout;

    if (shortLandscape) {
      // Spread 4 tactical columns across full horizontal width with clean vertical band
      const bandTop = Math.max(topMargin + 36, topMargin + (viewH - botMargin - topMargin) * 0.24);
      const bandBot = Math.max(bandTop + 68, viewH - botMargin - 12);
      const bandMid = (bandTop + bandBot) * 0.5;
      const frontTop = bandTop + (bandBot - bandTop) * 0.16;
      const frontBot = bandTop + (bandBot - bandTop) * 0.84;

      // Subtle back-row X stagger around 0.11 / 0.89 so 3 back-row sprites & plates NEVER touch
      const allyBackOuter = Math.max(46, viewW * 0.075);
      const allyBackInner = Math.max(allyBackOuter + 76, viewW * 0.175);
      const allyFrontX = viewW * 0.32;
      const enemyFrontX = viewW * 0.68;
      const enemyBackOuter = Math.min(viewW - 46, viewW * 0.925);
      const enemyBackInner = Math.min(enemyBackOuter - 76, viewW * 0.825);

      return {
        allyBack: [
          { x: allyBackOuter, y: bandTop },
          { x: allyBackInner, y: bandMid },
          { x: allyBackOuter, y: bandBot },
        ],
        allyFront: [
          { x: allyFrontX, y: frontTop },
          { x: allyFrontX, y: frontBot },
        ],
        enemyFront: [
          { x: enemyFrontX, y: frontTop },
          { x: enemyFrontX, y: frontBot },
        ],
        enemyBack: [
          { x: enemyBackOuter, y: bandTop },
          { x: enemyBackInner, y: bandMid },
          { x: enemyBackOuter, y: bandBot },
        ],
        dividers: {
          allyMid: viewW * 0.245,
          center: viewW * 0.50,
          enemyMid: viewW * 0.755,
        },
        labelXs: {
          allyBack: viewW * 0.11,
          allyFront: allyFrontX,
          enemyFront: enemyFrontX,
          enemyBack: viewW * 0.89,
        },
        laneTopY: topMargin + 2,
        laneBotY: viewH - botMargin + 2,
      };
    }

    const toScreen = (pts) => pts.map(pt => ({ x: ox + pt.x * scale, y: oy + pt.y * scale }));

    if (compact) {
      // Portrait stages are taller than the formation, so the rows spread down into the spare ground
      const availH = viewH - topMargin - botMargin;
      const stretch = Math.max(1, Math.min(1.3, availH / (layout.logicalH * scale)));
      const stageTop = topMargin + 8 + (availH - layout.logicalH * scale * stretch) / 2;
      const column = (pts) => pts.map(pt => ({ x: ox + pt.x * scale, y: stageTop + pt.y * scale * stretch }));
      const mirror = (pts) => pts.map(pt => ({ x: logicalW - pt.x, y: pt.y }));
      const backPts = [{ x: 68, y: 92 }, { x: 80, y: 218 }, { x: 68, y: 344 }];
      const frontPts = [{ x: 190, y: 156 }, { x: 190, y: 286 }];
      const allyBack = column(backPts);
      const allyFront = column(frontPts);
      const enemyFront = column(mirror(frontPts));
      const enemyBack = column(mirror(backPts));
      return {
        allyBack,
        allyFront,
        enemyFront,
        enemyBack,
        dividers: {
          allyMid: ox + 126 * scale,
          center: ox + (logicalW / 2) * scale,
          enemyMid: ox + (logicalW - 126) * scale,
        },
        labelXs: {
          allyBack: allyBack[0].x,
          allyFront: allyFront[0].x,
          enemyFront: enemyFront[0].x,
          enemyBack: enemyBack[0].x,
        },
        laneTopY: stageTop + 58 * scale,
        laneBotY: stageTop + (layout.logicalH * stretch - 12) * scale,
      };
    }

    // Bigger units spread down into the lower field, which also leaves headroom for combat text
    const backYs = layout.wide ? [134, 279, 424] : [118, 258, 398];
    const frontYs = layout.wide ? [204, 356] : [188, 334];
    const backXs = [142, 174, 142];
    const allyBack = toScreen(backYs.map((y, i) => ({ x: backXs[i], y })));
    const allyFront = toScreen(frontYs.map(y => ({ x: 374, y })));
    const enemyFront = toScreen(frontYs.map(y => ({ x: logicalW - 374, y })));
    const enemyBack = toScreen(backYs.map((y, i) => ({ x: logicalW - backXs[i], y })));
    return {
      allyBack,
      allyFront,
      enemyFront,
      enemyBack,
      dividers: {
        allyMid: ox + 264 * scale,
        center: ox + (logicalW / 2) * scale,
        enemyMid: ox + (logicalW - 264) * scale,
      },
      labelXs: {
        allyBack: allyBack[0].x,
        allyFront: allyFront[0].x,
        enemyFront: enemyFront[0].x,
        enemyBack: enemyBack[0].x,
      },
      laneTopY: oy + 58 * scale,
      laneBotY: oy + (layout.logicalH - 12) * scale,
    };
  }

  getUnitPositions(battle, viewW, viewH) {
    const layout = this.computeLayout(viewW, viewH);
    const slots = this._getSlotDefinitions(layout);
    const { scale, compact, shortLandscape } = layout;
    const lungeAmp = (shortLandscape ? 26 : compact ? 22 : 34) * scale;
    const pos = {};

    battle.allies.forEach(u => {
      const list = u.row === 'front' ? slots.allyFront : slots.allyBack;
      const base = list[Math.min(u.slot, list.length - 1)] || list[0];
      const recoil = (u.hitFlash || 0) * 6;
      pos[u.uid] = {
        x: base.x + (u.lunge || 0) * lungeAmp - recoil,
        y: base.y,
        baseX: base.x,
        baseY: base.y,
      };
    });

    battle.enemies.forEach(u => {
      const list = u.row === 'front' ? slots.enemyFront : slots.enemyBack;
      const base = list[Math.min(u.slot, list.length - 1)] || list[0];
      const recoil = (u.hitFlash || 0) * 6;
      pos[u.uid] = {
        x: base.x - (u.lunge || 0) * lungeAmp + recoil,
        y: base.y,
        baseX: base.x,
        baseY: base.y,
      };
    });

    return pos;
  }

  hitTest(sx, sy) {
    let bestUid = null;
    let bestNormDist = Infinity;
    for (const [uid, b] of Object.entries(this.unitScreenBounds)) {
      const dx = (sx - b.x) / b.rx;
      const dy = (sy - b.y) / b.ry;
      const normD2 = dx * dx + dy * dy;
      if (normD2 <= 1.0 && normD2 < bestNormDist) {
        bestNormDist = normD2;
        bestUid = uid;
      }
    }
    return bestUid;
  }

  render(ctx, battle, viewW, viewH, time) {
    const dt = this.lastTime > 0 ? Math.min(0.05, Math.max(0.001, time - this.lastTime)) : 0.016;
    this.lastTime = time;
    this.dt = dt;

    const biome = ARENA[battle.squadDef?.biome] ? battle.squadDef.biome : 'meadow';
    this.layout = this.computeLayout(viewW, viewH);
    const { scale, compact, shortLandscape, spriteBaseScale } = this.layout;
    const slots = this._getSlotDefinitions(this.layout);

    // Update smooth trailing HP values for all units
    for (const u of battle.allUnits) {
      if (this.visualHp[u.uid] === undefined || this.visualHp[u.uid] < u.hp) {
        this.visualHp[u.uid] = u.hp;
      } else {
        this.visualHp[u.uid] += (u.hp - this.visualHp[u.uid]) * Math.min(1, dt * 6.5);
        if (Math.abs(this.visualHp[u.uid] - u.hp) < 0.4) this.visualHp[u.uid] = u.hp;
      }
    }

    ctx.save();

    // Screen shake
    if (battle.shake > 0) {
      const amp = battle.shake * (compact || shortLandscape ? 9 : 15);
      ctx.translate((Math.random() - 0.5) * amp, (Math.random() - 0.5) * amp);
    }

    // 1. Full-bleed atmospheric sky, parallax silhouettes, horizon mist & biome ground details
    const backFeet = slots.allyBack[0].y + footOf(this.layout) * spriteBaseScale;
    const horizonY = Math.max(viewH * 0.2, Math.min(viewH * 0.46, backFeet - 17 * spriteBaseScale));
    drawArena(ctx, biome, viewW, viewH, horizonY, spriteBaseScale, time);

    // 2. Tactical lane dividers & row labels
    this._drawArenaLanes(ctx, slots, this.layout);

    // 3. Compute unit screen positions & valid/preview targeting sets
    const pos = this.getUnitPositions(battle, viewW, viewH);
    this.unitScreenBounds = {};
    this.unitRects = {};

    const isPicking = battle.phase === 'player_pick' && battle.activeUnit && battle.activeUnit.hp > 0 && battle.selectedSkillId;
    const validTargets = isPicking ? battle.getValidTargets(battle.activeUnit, battle.selectedSkillId) : [];
    const validSet = new Set(validTargets.map(u => u.uid));
    const sk = isPicking ? SKILLS[battle.selectedSkillId] : null;

    // Resolve hoveredUid OR touch previewUid
    const activeHoverUid = (this.hoveredUid && validSet.has(this.hoveredUid))
      ? this.hoveredUid
      : (this.previewUid && validSet.has(this.previewUid))
        ? this.previewUid
        : null;

    let previewSet = new Set();
    let previewPrimary = null;
    if (isPicking && sk) {
      if (sk.targetType === 'self' || sk.targetType === 'ally_all') previewPrimary = battle.activeUnit;
      else if (sk.targetType === 'enemy_all') previewPrimary = validTargets[0];
      else if (activeHoverUid) {
        previewPrimary = battle.allUnits.find(u => u.uid === activeHoverUid) || null;
      }
      if (previewPrimary) {
        battle.resolveAffectedTargets(battle.activeUnit, battle.selectedSkillId, previewPrimary)
          .forEach(u => previewSet.add(u.uid));
      }
    }

    // 4. Grounded Tactical Formation Rune Pads ONLY for occupied slots
    this._drawFormationPads(ctx, battle, pos, this.layout, time);

    // 5. Row Highlight / Pierce Beam / Targeting Arcs
    if (isPicking && previewSet.size > 0 && sk) {
      this._drawTargetingPreview(ctx, battle, sk, pos, slots, previewPrimary, previewSet, this.layout, time);
    }

    // 6. Active unit spotlight beam behind actor
    const activeAlive = battle.activeUnit && battle.activeUnit.hp > 0 ? battle.activeUnit : null;
    if (activeAlive && pos[activeAlive.uid]) {
      this._drawActiveSpotlight(ctx, pos[activeAlive.uid], activeAlive, this.layout, time);
    }

    // 7. Depth-sorted living & KO units (sorted by screen Y)
    const sortedUnits = [...battle.allUnits].sort((a, b) => (pos[a.uid]?.y || 0) - (pos[b.uid]?.y || 0));

    for (const u of sortedUnits) {
      const p = pos[u.uid];
      if (!p) continue;
      if (u.hp <= 0) {
        if (u.reviveCountdown > 0) this._drawRevivingUnit(ctx, u, p, (u.isBoss ? 1.2 : 1) * spriteBaseScale, time);
        else this._drawFallenMarker(ctx, p, spriteBaseScale);
        continue;
      }

      const unitScale = this._unitScale(u);
      // Generous yet non-overlapping screen-space hitbox
      const hitRx = shortLandscape ? Math.max(24, 38 * unitScale) : Math.max(28, 42 * unitScale);
      const hitRy = shortLandscape ? Math.max(20, 34 * unitScale) : Math.max(34, 48 * unitScale);
      const bound = { x: p.x, y: p.y - 4 * unitScale, rx: hitRx, ry: hitRy, r: Math.max(hitRx, hitRy) };
      this.unitScreenBounds[u.uid] = bound;
      this.unitRects[u.uid] = bound;

      const isActive = activeAlive?.uid === u.uid;
      const isValid = validSet.has(u.uid);
      const isPreview = previewSet.has(u.uid);

      this._drawUnit(ctx, u, p, unitScale, {
        isActive,
        isValid,
        isPreview,
        isPicking,
        sk,
        battle,
        compact,
        shortLandscape,
        viewW,
        time,
      });
    }

    // 8. Juicy Combat VFX (Projectiles, Slashes, Rings, Reaction Bursts, Heal Sparks, Floaters)
    drawBattleFx(ctx, { fx: battle.fx.filter(f => f.type !== 'floater') }, pos, spriteBaseScale, time, viewW);
    this._drawFloaters(ctx, battle, pos, time);

    // 9. Atmospheric ambient battle motes (subtle depth)
    drawArenaMotes(ctx, biome, viewW, viewH, time);

    // 10. Crisp Top Turn Order Timeline with Mini Portraits
    this.drawTimeline(ctx, battle, viewW, this.layout, time);

    // 11. Dramatic Event / Reaction Banner
    if (battle.banner) {
      this._drawBanner(ctx, battle.banner, viewW, this.layout);
    }

    ctx.restore();
  }

  _unitScale(u) {
    const { shortLandscape, spriteBaseScale } = this.layout;
    return (u.isBoss ? (shortLandscape ? 1.12 : 1.20) : 1.0) * spriteBaseScale;
  }

  /** Top edge and height of a unit's nameplate. */
  _plateSpan(u, p, s) {
    const { compact, shortLandscape } = this.layout;
    const tight = compact || shortLandscape;
    const height = tight ? 23 : 26;
    const headLift = u.isBoss ? (tight ? 46 : 56) * s : (tight ? 36 : 41) * s;
    // Never let a tall unit's plate climb into the turn-order bar. On landscape phones that bar ends
    // well short of the back rows, so a boss there keeps its plate clear of its head.
    const minTop = shortLandscape ? (u.isBoss && u.row === 'back' ? 22 : 38) : compact ? 70 : 62;
    const top = Math.max(minTop, p.y - headLift - height);
    return { top, height };
  }

  /**
   * Combat text rides on the body of the unit it belongs to, always below that unit's own nameplate,
   * so it can never be read as a hit on the unit standing above. Text that shares a unit stacks with
   * the oldest line on top, and slides rather than jumps when a line joins or fades.
   */
  _drawFloaters(ctx, battle, pos, time) {
    const { compact, shortLandscape, spriteBaseScale: s, viewW } = this.layout;
    const tight = compact || shortLandscape;
    const byUnit = new Map();
    for (const f of battle.fx) {
      if (f.type !== 'floater' || !pos[f.uid]) continue;
      if (!byUnit.has(f.uid)) byUnit.set(f.uid, []);
      byUnit.get(f.uid).push(f);
    }

    for (const [uid, all] of byUnit) {
      const u = battle.allUnits.find(x => x.uid === uid);
      if (!u) continue;
      const p = pos[uid];
      const lines = all.slice(-FLOATER_MAX_LINES);
      const metrics = lines.map(f => floaterMetrics(f, s));
      const plateBox = this._plateSpan(u, p, this._unitScale(u));
      const last = lines.length - 1;

      const ys = lines.map(f => {
        const k = f.dur > 0 ? Math.min(1, f.t / f.dur) : 0;
        return p.y + FLOATER_START * s - (1 - Math.pow(1 - k, 2.4)) * FLOATER_RISE * s;
      });
      // Older lines make room upward until they meet the plate, then the rest make room downward
      for (let i = last - 1; i >= 0; i--) ys[i] = Math.min(ys[i], ys[i + 1] - metrics[i + 1].step);
      const top = plateBox.top + plateBox.height + metrics[0].ascent;
      ys[0] = Math.max(ys[0], top);
      for (let i = 1; i <= last; i++) ys[i] = Math.max(ys[i], ys[i - 1] + metrics[i].step);
      // A burst too tall for the body closes up; the sideways fan keeps its lines apart
      const floor = Math.max(top, p.y + FLOATER_FLOOR * s);
      const squeeze = ys[last] > floor ? (floor - ys[0]) / (ys[last] - ys[0] || 1) : 1;

      lines.forEach((f, i) => {
        const target = ys[0] + (ys[i] - ys[0]) * squeeze - p.y;
        f.drawY = f.drawY === undefined ? target : f.drawY + (target - f.drawY) * Math.min(1, this.dt * 18);
        const fx = tight ? { ...f, maxW: FLOATER_TIGHT_W, ox: f.ox * 0.6 } : f;
        drawBattleFx(ctx, { fx: [fx] }, { [uid]: { ...p, y: p.y + f.drawY } }, s, time, viewW);
      });
    }
  }

  _drawArenaLanes(ctx, slots, layout) {
    const { scale, compact, shortLandscape, viewH } = layout;
    const topY = slots.laneTopY;
    const botY = slots.laneBotY;
    const div = slots.dividers;
    const useShortLabels = compact || shortLandscape;

    ctx.save();
    // Subtle center arena line
    ctx.strokeStyle = 'rgba(255, 246, 214, 0.3)';
    ctx.setLineDash([2, 9]);
    ctx.lineCap = 'round';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(div.center, topY);
    ctx.lineTo(div.center, botY);
    ctx.stroke();

    // Ally & Enemy Front/Back row dividers
    ctx.strokeStyle = 'rgba(255, 246, 214, 0.15)';
    ctx.beginPath();
    ctx.moveTo(div.allyMid, topY + 10 * scale);
    ctx.lineTo(div.allyMid, botY);
    ctx.moveTo(div.enemyMid, topY + 10 * scale);
    ctx.lineTo(div.enemyMid, botY);
    ctx.stroke();
    ctx.setLineDash([]);

    // Clean row labels tucked neatly near bottom
    const labelY = shortLandscape ? viewH - 5 : Math.min(viewH - 7, botY + 10);
    ctx.shadowColor = 'rgba(15, 23, 42, 0.9)';
    ctx.shadowBlur = 3;
    ctx.fillStyle = 'rgba(226, 232, 240, 0.68)';
    ctx.font = useShortLabels ? `700 8.5px ${UI_FONT}` : `700 10px ${UI_FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText(useShortLabels ? 'BACK' : 'ALLY BACK (3)', slots.labelXs.allyBack, labelY);
    ctx.fillText(useShortLabels ? 'FRONT' : 'ALLY FRONT (2)', slots.labelXs.allyFront, labelY);
    ctx.fillText(useShortLabels ? 'FRONT' : 'ENEMY FRONT (2)', slots.labelXs.enemyFront, labelY);
    ctx.fillText(useShortLabels ? 'BACK' : 'ENEMY BACK (3)', slots.labelXs.enemyBack, labelY);
    ctx.restore();
  }

  _drawFormationPads(ctx, battle, pos, layout, time) {
    const { spriteBaseScale, compact, shortLandscape } = layout;
    const s = spriteBaseScale;
    const padOffsetY = footOf(layout) * s;
    // Only occupied, living slots get a dais
    for (const side of ['allies', 'enemies']) {
      for (const u of battle[side]) {
        const p = pos[u.uid];
        if (u.hp <= 0 || !p) continue;
        const k = (compact || shortLandscape ? 0.74 : 0.88) * (u.isBoss ? 1.34 : 1) * s;
        drawPad(ctx, p.baseX, p.baseY + padOffsetY * (u.isBoss ? 1.16 : 1), k, u.side, time, battle.activeUnit?.uid === u.uid);
      }
    }
  }

  _drawTargetingPreview(ctx, battle, sk, pos, slots, previewPrimary, previewSet, layout, time) {
    const { spriteBaseScale, compact, shortLandscape } = layout;
    const s = spriteBaseScale;
    const src = pos[battle.activeUnit.uid];
    const arcColor = ELEMENTS[sk.element]?.color || '#facc15';
    if (!src) return;

    ctx.save();

    // Row highlight ribbon for enemy_row skills
    if (sk.targetType === 'enemy_row' && previewPrimary) {
      const rowList = previewPrimary.row === 'front' ? slots.enemyFront : slots.enemyBack;
      const minX = Math.min(...rowList.map(pt => pt.x));
      const maxX = Math.max(...rowList.map(pt => pt.x));
      const rx = (minX + maxX) / 2;
      const padY = (shortLandscape ? 26 : 44) * s;
      const topY = rowList[0].y - padY;
      const botY = rowList[rowList.length - 1].y + padY;
      const rw = Math.max((compact || shortLandscape ? 62 : 94) * s, (maxX - minX) + 56 * s);
      const grad = ctx.createLinearGradient(rx - rw / 2, 0, rx + rw / 2, 0);
      grad.addColorStop(0, 'rgba(0,0,0,0)');
      grad.addColorStop(0.5, `${arcColor}33`);
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.roundRect(rx - rw / 2, topY, rw, botY - topY, 16);
      ctx.fill();
      ctx.strokeStyle = `${arcColor}88`;
      ctx.lineWidth = 1.6;
      ctx.setLineDash([6, 5]);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // Pierce beam passing straight through front target into back target
    if (sk.targetType === 'enemy_pierce' && previewSet.size >= 2) {
      const uids = Array.from(previewSet);
      const frontP = pos[uids[0]];
      const backP = pos[uids[1]];
      if (frontP && backP) {
        ctx.strokeStyle = `${arcColor}55`;
        ctx.lineWidth = 10 * s;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(src.x, src.y - 6 * s);
        ctx.lineTo(frontP.x, frontP.y - 6 * s);
        ctx.lineTo(backP.x, backP.y - 6 * s);
        ctx.stroke();

        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2.4 * s;
        ctx.setLineDash([10, 8]);
        ctx.lineDashOffset = -time * 55;
        ctx.stroke();
        ctx.setLineDash([]);
      }
    }

    // Glowing curved targeting arcs to every affected target
    for (const uid of previewSet) {
      const dst = pos[uid];
      if (!dst || uid === battle.activeUnit.uid) continue;

      const midX = (src.x + dst.x) / 2;
      const arcLift = Math.min(src.y, dst.y) - (shortLandscape ? 32 : compact ? 42 : 66) * s;

      // Soft outer glow arc
      ctx.strokeStyle = 'rgba(22, 14, 36, 0.55)';
      ctx.lineCap = 'round';
      ctx.lineWidth = 6.5 * s;
      ctx.beginPath();
      ctx.moveTo(src.x, src.y - 8 * s);
      ctx.quadraticCurveTo(midX, arcLift, dst.x, dst.y - 8 * s);
      ctx.stroke();

      // Animated marching dashed core
      ctx.strokeStyle = light(arcColor, 0.3);
      ctx.lineWidth = 3 * s;
      ctx.setLineDash([8, 6]);
      ctx.lineDashOffset = -time * 42;
      ctx.beginPath();
      ctx.moveTo(src.x, src.y - 8 * s);
      ctx.quadraticCurveTo(midX, arcLift, dst.x, dst.y - 8 * s);
      ctx.stroke();
      ctx.setLineDash([]);

      // Arrowhead landing on the target
      const ax = dst.x - midX;
      const ay = dst.y - 8 * s - arcLift;
      const al = Math.hypot(ax, ay) || 1;
      ctx.save();
      ctx.translate(dst.x - (ax / al) * 16 * s, dst.y - 8 * s - (ay / al) * 16 * s);
      ctx.rotate(Math.atan2(ay, ax));
      ctx.fillStyle = arcColor;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(12 * s, 0); ctx.lineTo(-7 * s, -8 * s); ctx.lineTo(-3 * s, 0); ctx.lineTo(-7 * s, 8 * s);
      ctx.closePath();
      ctx.stroke();
      ctx.fill();
      ctx.restore();
    }

    ctx.restore();
  }

  _drawActiveSpotlight(ctx, p, unit, layout, time) {
    const { spriteBaseScale, shortLandscape } = layout;
    const s = spriteBaseScale * (unit.isBoss ? 1.3 : 1);
    const beamTop = Math.max(shortLandscape ? 34 : 46, p.y - (shortLandscape ? 120 : 190) * s);
    const footY = p.y + footOf(layout) * s;
    const pulse = 0.75 + Math.sin(time * 4.8) * 0.25;

    ctx.save();
    // Nested shafts of light, brightest at the ground
    for (const [topW, botW, a] of [[9, 40, 0.2], [6, 30, 0.24], [3, 16, 0.26]]) {
      const g = ctx.createLinearGradient(0, beamTop, 0, footY);
      g.addColorStop(0, 'rgba(255, 226, 130, 0)');
      g.addColorStop(1, `rgba(255, 226, 130, ${a})`);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(p.x - topW * s, beamTop);
      ctx.lineTo(p.x + topW * s, beamTop);
      ctx.lineTo(p.x + botW * s, footY);
      ctx.ellipse(p.x, footY, botW * s, botW * 0.36 * s, 0, 0, Math.PI);
      ctx.closePath();
      ctx.fill();
    }
    this._groundRing(ctx, p.x, footY, 38 * s, '#ffd84a', pulse, time * 0.7, 4);
    for (let i = 0; i < 5; i++) {
      const t = (time * 0.5 + i * 0.2) % 1;
      ctx.globalAlpha = Math.sin(t * Math.PI);
      fill(ctx, starD(p.x + Math.sin(i * 2.6 + time * 0.4) * 27 * s, footY - t * 74 * s, 3.4 * s, 0.24), '#fff3c0');
    }
    ctx.restore();
  }

  /** Inked, rotating ground ring with inward-pointing barbs. */
  _groundRing(ctx, x, y, r, col, a, rot, barbs) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(1, 0.37);
    glow(ctx, 0, 0, r * 1.35, col, 0.34 * a);
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, TAU);
    ctx.strokeStyle = 'rgba(26, 14, 40, 0.7)';
    ctx.lineWidth = 7;
    ctx.stroke();
    ctx.strokeStyle = rgba(col, 0.55 + 0.45 * a);
    ctx.lineWidth = 3.6;
    ctx.stroke();
    ctx.rotate(rot);
    ctx.lineJoin = 'round';
    for (let i = 0; i < barbs; i++) {
      ctx.rotate(TAU / barbs);
      ctx.beginPath();
      ctx.moveTo(r + 9, -8); ctx.lineTo(r - 7, 0); ctx.lineTo(r + 9, 8);
      ctx.closePath();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 3.4;
      ctx.stroke();
      ctx.fillStyle = light(col, 0.4);
      ctx.fill();
    }
    ctx.restore();
  }

  _drawFallenMarker(ctx, p, s) {
    const y = p.y + 20 * s;
    ctx.save();
    ctx.globalAlpha = 0.86;
    ctx.fillStyle = 'rgba(20, 10, 36, 0.4)';
    ctx.beginPath();
    ctx.ellipse(p.x, y, 24 * s, 8 * s, 0, 0, TAU);
    ctx.fill();
    // Weathered grave marker
    ctx.fillStyle = '#8d8798';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(p.x - 11 * s, y);
    ctx.lineTo(p.x - 11 * s, y - 17 * s);
    ctx.quadraticCurveTo(p.x - 10 * s, y - 28 * s, p.x, y - 28 * s);
    ctx.quadraticCurveTo(p.x + 10 * s, y - 28 * s, p.x + 11 * s, y - 17 * s);
    ctx.lineTo(p.x + 11 * s, y);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = 'rgba(40, 26, 58, 0.34)';
    ctx.fillRect(p.x + 4 * s, y - 24 * s, 6 * s, 23.4 * s);
    ctx.fillStyle = '#3a3048';
    ctx.font = `700 ${Math.max(8, Math.round(10 * s))}px ${SERIF}`;
    ctx.textAlign = 'center';
    ctx.fillText('KO', p.x, y - 10 * s);
    ctx.restore();
  }

  /** A fallen Linked Twin that is coming back: a pulsing ghost with the turns left to finish the other one. */
  _drawRevivingUnit(ctx, u, p, s, time) {
    const { compact, shortLandscape } = this.layout;
    const tight = compact || shortLandscape;
    const footY = p.y + footOf(this.layout) * s;
    const pulse = 0.5 + Math.sin(time * 4.6) * 0.5;

    this._groundRing(ctx, p.x, footY, 34 * s, REVIVE_COL, 0.45 + pulse * 0.55, -time * 0.8, 3);
    ctx.save();
    ctx.globalAlpha = 0.36 + pulse * 0.24;
    drawCharacterBody(ctx, p.x, p.y, { ...u, prime: null, shield: 0 }, s, u.side === 'ally', time * 0.5, {});
    ctx.globalAlpha = 0.5 + pulse * 0.5;
    ctx.strokeStyle = REVIVE_COL;
    ctx.lineWidth = 2.4;
    ctx.setLineDash([6, 4]);
    ctx.lineDashOffset = -time * 14;
    ctx.beginPath();
    ctx.ellipse(p.x, p.y - 6 * s, 27 * s, 34 * s, 0, 0, TAU);
    ctx.stroke();
    ctx.restore();

    drawPill(ctx, p.x, footY + (shortLandscape ? 3 : 5), `REVIVE ${u.reviveCountdown}T`, REVIVE_COL, tight, pulse);
  }

  /** Pulsing amber-to-crimson ring that closes in while a unit charges, readable from the first glance. */
  _drawChargeRing(ctx, p, s, isBoss, time) {
    const r = (isBoss ? 45 : 38) * s;
    const cy = p.y - 6 * s;
    const t = (time * 1.15) % 1;
    ctx.save();
    ctx.lineCap = 'round';
    ctx.globalAlpha = 0.7 + Math.sin(time * 9) * 0.3;
    ctx.strokeStyle = mix('#fbbf24', '#ef4444', 0.5 + Math.sin(time * 6) * 0.5);
    ctx.lineWidth = 3;
    ctx.beginPath();
    for (let i = 0; i < 4; i++) {
      const a = time * 1.8 + (i * TAU) / 4;
      ctx.moveTo(p.x + Math.cos(a) * r, cy + Math.sin(a) * r);
      ctx.arc(p.x, cy, r, a, a + TAU * 0.19);
    }
    ctx.stroke();
    ctx.globalAlpha = Math.sin(t * Math.PI) * 0.75;
    ctx.strokeStyle = '#ef4444';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(p.x, cy, r * (1.45 - t * 0.45), 0, TAU);
    ctx.stroke();
    ctx.restore();
  }

  /** Faceted glass ward: a hexagon with a glint that travels around its edge. */
  _drawMirrorWard(ctx, p, s, isBoss, time) {
    const r = (isBoss ? 46 : 39) * s;
    const cy = p.y - 6 * s;
    const pts = Array.from({ length: 6 }, (_, i) => {
      const a = (i * TAU) / 6 - Math.PI / 2;
      return [p.x + Math.cos(a) * r * 0.9, cy + Math.sin(a) * r];
    });
    const hex = new Path2D();
    pts.forEach(([x, y], i) => (i ? hex.lineTo(x, y) : hex.moveTo(x, y)));
    hex.closePath();

    ctx.save();
    ctx.lineJoin = 'round';
    ctx.fillStyle = `rgba(165, 243, 252, ${0.1 + Math.sin(time * 3) * 0.04})`;
    ctx.fill(hex);
    ctx.strokeStyle = 'rgba(8, 47, 73, 0.55)';
    ctx.lineWidth = 4.5;
    ctx.stroke(hex);
    ctx.strokeStyle = MIRROR_COL;
    ctx.lineWidth = 2;
    ctx.stroke(hex);
    // Two facet glints sweep across the glass
    ctx.clip(hex);
    const x = p.x - r * 1.6 + ((time * 0.55) % 1) * r * 3.2;
    ctx.fillStyle = 'rgba(241, 245, 249, 0.3)';
    for (const [off, w] of [[0, 9], [14, 4]]) {
      ctx.beginPath();
      ctx.moveTo(x + (off + 16) * s, cy - r);
      ctx.lineTo(x + (off + 16 + w) * s, cy - r);
      ctx.lineTo(x + (off - 16 + w) * s, cy + r);
      ctx.lineTo(x + (off - 16) * s, cy + r);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  _drawUnit(ctx, u, p, s, opts) {
    const { isActive, isValid, isPreview, isPicking, sk, battle, compact, shortLandscape, viewW, time } = opts;
    const tight = compact || shortLandscape;
    const footY = p.y + (tight ? 19 : 22) * s;
    const elColor = ELEMENTS[u.element]?.color || '#cbd5e1';

    // Unmistakable target rings: solid gold when previewed, breathing amber when merely valid
    const ringR = (u.isBoss ? 44 : 36) * s;
    if (isPreview) this._groundRing(ctx, p.x, footY, ringR + 2 + Math.sin(time * 9) * 2, u.side === 'enemy' ? '#ff5a4a' : '#5dff9a', 1, time * 1.5, 4);
    else if (isValid) this._groundRing(ctx, p.x, footY, ringR, '#ffc83a', 0.6 + Math.sin(time * 5.2) * 0.4, time * 0.45, 4);

    // Character Sprite via sprites.js!
    drawCharacterBody(ctx, p.x, p.y, u, s, u.side === 'ally', time, {
      active: isActive,
      preview: isPreview,
      hitFlash: u.hitFlash || 0,
      charging: !!u.charging,
    });

    if (u.charging) this._drawChargeRing(ctx, p, s, u.isBoss, time);
    if (u.mirrorActive) this._drawMirrorWard(ctx, p, s, u.isBoss, time);

    // === SLEEK 2-ROW UNIT PLATE (Row 1: Dot + Name left & HP/Shield right; Row 2: Full-width HP + Cyan Shield bar) ===
    const bw = shortLandscape ? 74 : compact ? 84 : this.layout.wide ? 152 : 104;
    const padX = tight ? 4 : 5;
    const plateW = bw + padX * 2;
    const { top: plateY, height: plateH } = this._plateSpan(u, p, s);
    const rawPlateX = p.x - plateW / 2;
    const plateX = viewW ? Math.max(4, Math.min(viewW - plateW - 4, rawPlateX)) : rawPlateX;
    const bx = plateX + padX;

    ctx.save();
    const edge = isPreview ? '#ffd84a' : isActive ? 'rgba(255, 216, 74, 0.85)' : u.isBoss ? GOLD : u.side === 'ally' ? 'rgba(120, 208, 255, 0.55)' : 'rgba(255, 122, 134, 0.55)';
    plate(ctx, plateX, plateY, plateW, plateH, 5, edge, isPreview || isActive || u.isBoss ? 1.6 : 1.1);

    // Row 1: Element dot (left) + Unit Name (left) + Exact HP/Shield readout (right)
    const row1Baseline = plateY + (tight ? 9.5 : 11);
    const dotR = tight ? 2.5 : 3.2;
    const dotX = bx + dotR;
    ctx.fillStyle = elColor;
    ctx.beginPath();
    ctx.arc(dotX, row1Baseline - 2.8, dotR, 0, Math.PI * 2);
    ctx.fill();

    // Right-aligned HP & Shield readout and left-aligned name. When both do not fit, the name wins:
    // first over the maximum (the bar shows the ratio), then as "R. Lancer", then over the Shield
    // number (the cyan strip shows it). Only a name too long for the whole row is ever cut.
    const hpFont = `700 ${tight ? 7.5 : 8.5}px ui-monospace, SFMono-Regular, system-ui, sans-serif`;
    const nameFont = `700 ${tight ? 8 : 9.5}px system-ui, sans-serif`;
    const nameX = dotX + dotR + 3.5;
    const rowW = bw - (nameX - bx) - 4;
    const width = (font, txt) => {
      ctx.font = font;
      return ctx.measureText(txt).width;
    };
    const short = shortName(u.name);
    const options = u.shield > 0
      ? [[u.name, `${u.hp}+${u.shield}`], [short, `${u.hp}+${u.shield}`], [u.name, `${u.hp}`], [short, `${u.hp}`]]
      : [[u.name, `${u.hp}/${u.maxHp}`], [u.name, `${u.hp}`], [short, `${u.hp}`]];
    let [dispName, hpTxt] = options.find(([n, h]) => width(nameFont, n) + width(hpFont, h) <= rowW) || options[options.length - 1];

    ctx.fillStyle = u.shield > 0 ? '#7dd3fc' : 'rgba(226, 232, 240, 0.88)';
    ctx.textAlign = 'right';
    const maxNameW = Math.max(18, rowW - width(hpFont, hpTxt));
    ctx.fillText(hpTxt, bx + bw, row1Baseline);

    ctx.fillStyle = '#fdf6e4';
    ctx.textAlign = 'left';
    if (width(nameFont, dispName) > maxNameW) {
      while (dispName.length > 2 && width(nameFont, `${dispName}…`) > maxNameW) dispName = dispName.slice(0, -1);
      dispName = `${dispName.trim()}…`;
    }
    ctx.fillText(dispName, nameX, row1Baseline);

    // Row 2: Full-width HP Bar + White Damage Trail + Cyan Shield Bar (zero text overlap!)
    const barY = plateY + (tight ? 14 : 16);
    const barH = tight ? 5.5 : 6;
    ctx.fillStyle = '#0e0916';
    ctx.beginPath();
    ctx.roundRect(bx, barY, bw, barH, 3);
    ctx.fill();

    // Smooth white damage trail behind HP fill!
    const visRatio = Math.max(0, Math.min(1, (this.visualHp[u.uid] ?? u.hp) / Math.max(1, u.maxHp)));
    const hpRatio = Math.max(0, Math.min(1, u.hp / Math.max(1, u.maxHp)));
    if (visRatio > hpRatio + 0.005) {
      ctx.fillStyle = 'rgba(248, 250, 252, 0.85)';
      ctx.beginPath();
      ctx.roundRect(bx, barY, bw * visRatio, barH, 3);
      ctx.fill();
    }

    // True HP bar fill
    const hpCol = hpRatio > 0.48 ? '#3ecf5e' : hpRatio > 0.24 ? '#ffab2e' : '#f2443c';
    const hpG = ctx.createLinearGradient(0, barY, 0, barY + barH);
    hpG.addColorStop(0, mix(hpCol, '#ffffff', 0.5));
    hpG.addColorStop(0.4, hpCol);
    hpG.addColorStop(1, mix(hpCol, '#1c1140', 0.4));
    ctx.fillStyle = hpG;
    if (hpRatio > 0) {
      ctx.beginPath();
      ctx.roundRect(bx, barY, Math.max(3, bw * hpRatio), barH, 3);
      ctx.fill();
    }

    // Quarter notches make remaining health easy to judge
    ctx.fillStyle = 'rgba(14, 9, 22, 0.55)';
    for (const q of [0.25, 0.5, 0.75]) ctx.fillRect(bx + bw * q - 0.5, barY, 1, barH);

    // Cyan Shield overlay bar (bright readable top strip)
    if (u.shield > 0) {
      const shRatio = Math.min(1, u.shield / Math.max(1, u.maxHp));
      ctx.fillStyle = '#38bdf8';
      ctx.beginPath();
      ctx.roundRect(bx, barY - 1, Math.max(4, bw * shRatio), 3, 1.5);
      ctx.fill();
      ctx.fillStyle = 'rgba(224, 242, 254, 0.85)';
      ctx.fillRect(bx + 1, barY - 1, Math.max(2, bw * shRatio - 2), 1);
    }

    // Subtle tier badge on top-left corner of plate when Tier > 1
    if (u.tier > 1) {
      ctx.fillStyle = '#fde047';
      ctx.font = tight ? `700 7px ${UI_FONT}` : `700 7.5px ${UI_FONT}`;
      ctx.textAlign = 'left';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.4;
      ctx.lineJoin = 'round';
      ctx.strokeText(`T${u.tier}`, plateX + 2, plateY - 2);
      ctx.fillText(`T${u.tier}`, plateX + 2, plateY - 2);
    }

    // === FLOATING TACTICAL CALLOUT BADGES (WEAK / RESIST / REACTION / BREAK!) ===
    if (isPicking && (isValid || isPreview) && sk && u.side === 'enemy' && sk.power > 0) {
      const mult = getElementMultiplier(sk.element, u.element);
      const rx = resolveReaction(u.prime, sk.element);
      let callout = null;
      let col = '#facc15';

      if (u.charging && canInterrupt(battle, u, sk, mult, rx)) {
        callout = 'BREAK!';
        col = '#38bdf8';
      } else if (u.mirrorActive) {
        const safe = battle._isMirrorBreaker(sk, sk.id);
        callout = safe ? 'SHATTER!' : 'COUNTERED';
        col = safe ? MIRROR_COL : '#f87171';
      } else if (rx) {
        callout = `${rx.name}!`;
        col = rx.color;
      } else if (mult > 1.0) {
        callout = 'WEAK 1.5×';
        col = '#facc15';
      } else if (mult < 1.0) {
        callout = 'RESIST 0.75×';
        col = '#94a3b8';
      }

      if (callout) {
        // Keep font, size, and Y position strictly constant on hover so badges never jump
        ctx.font = tight ? `700 7.5px ${UI_FONT}` : `700 9px ${UI_FONT}`;
        const tw = ctx.measureText(callout).width + 12;
        const bh = tight ? 13 : 15;
        const cy = plateY - bh - (shortLandscape ? 3 : 4);
        const badgeCenterX = plateX + plateW / 2;

        ctx.fillStyle = isPreview ? 'rgba(15, 23, 42, 0.96)' : 'rgba(15, 23, 42, 0.88)';
        ctx.beginPath();
        ctx.roundRect(badgeCenterX - tw / 2, cy, tw, bh, 999);
        ctx.fill();
        ctx.strokeStyle = col;
        ctx.lineWidth = isPreview ? 1.5 : 1;
        ctx.stroke();

        ctx.fillStyle = col;
        ctx.textAlign = 'center';
        ctx.fillText(callout, badgeCenterX, cy + bh - (tight ? 3.5 : 4.2));
      }
    }

    // === MINI STATUS CHIPS & GLOWING PRIME BADGE BELOW UNIT ===
    // Mechanic states get their own bold row, so everyday buffs can never crowd them out
    const states = [];
    if (u.charging) states.push(['CHARGING!', '#fb7185']);
    if (u.mirrorActive) states.push(['MIRROR', MIRROR_COL]);
    if (u.siphonStacks > 0) states.push([`SIPHON ×${u.siphonStacks}`, '#c084fc']);
    if (u.frostBrokenT > 0) states.push(['THAWED', '#fbbf24', true]);
    let chipY = footY + (shortLandscape ? 3 : 5);
    if (states.length) {
      // Landscape phones have no room under the lowest slot, so lift the stack to keep it on screen
      const stackH = states.length * ((tight ? 13 : 16) + 2) + (tight ? 12 : 15);
      chipY = Math.min(chipY, this.layout.viewH - stackH - 2);
      const pulse = 0.5 + Math.sin(time * 7) * 0.5;
      for (const [txt, col, cracked] of states) {
        chipY += drawPill(ctx, p.x, chipY, txt, col, tight, pulse, cracked) + 2;
      }
    }

    const chips = [];
    if (u.prime) chips.push({ txt: u.prime.toUpperCase(), col: primeColor(u.prime), glow: true });
    if (u.tauntT > 0) chips.push({ txt: 'TAUNT', col: '#f59e0b' });
    if (u.debuffs?.burnT > 0) chips.push({ txt: 'BURN', col: '#fb923c' });
    if (u.debuffs?.defT > 0) chips.push({ txt: 'DEF-', col: '#d97706' });
    if (u.debuffs?.atkT > 0) chips.push({ txt: 'ATK-', col: '#60a5fa' });
    if (u.debuffs?.spdT > 0) chips.push({ txt: 'SPD-', col: '#2dd4bf' });
    if (u.buffs?.atkT > 0) chips.push({ txt: 'ATK+', col: '#38bdf8' });
    if (u.buffs?.defT > 0) chips.push({ txt: 'DEF+', col: '#4ade80' });
    if (u.buffs?.spdT > 0) chips.push({ txt: 'SPD+', col: '#34d399' });

    if (chips.length) {
      const shown = chips.slice(0, tight ? 2 : 3);
      ctx.font = tight ? '800 7px system-ui, sans-serif' : '800 8.5px system-ui, sans-serif';
      const widths = shown.map(c => ctx.measureText(c.txt).width + (tight ? 8 : 10));
      const gap = 3;
      const totalW = widths.reduce((a, b) => a + b, 0) + gap * (shown.length - 1);
      let cx = p.x - totalW / 2;
      const cy = chipY;
      const ch = tight ? 11.5 : 14.5;

      shown.forEach((chip, ci) => {
        const w = widths[ci];
        if (chip.glow) {
          const gp = 0.5 + Math.sin(time * 6 + ci) * 0.35;
          ctx.fillStyle = 'rgba(22, 16, 34, 0.92)';
          ctx.beginPath();
          ctx.roundRect(cx, cy, w, ch, 999);
          ctx.fill();
          ctx.strokeStyle = chip.col;
          ctx.lineWidth = 1.5;
          ctx.globalAlpha = 0.65 + gp * 0.35;
          ctx.stroke();
          ctx.globalAlpha = 1;
          ctx.fillStyle = chip.col;
        } else {
          ctx.fillStyle = chip.col;
          ctx.beginPath();
          ctx.roundRect(cx, cy, w, ch, 4);
          ctx.fill();
          ctx.fillStyle = INK;
        }
        ctx.textAlign = 'center';
        ctx.fillText(chip.txt, cx + w / 2, cy + ch - (tight ? 2.8 : 3.6));
        cx += w + gap;
      });
    }

    ctx.restore();
  }

  _drawTimelineAvatar(ctx, u, x, y, size, radius) {
    const elColor = ELEMENTS[u.element]?.color || '#cbd5e1';
    const elDark = ELEMENTS[u.element]?.dark || '#1e293b';
    const avatarCanvas = typeof renderCharacterAvatarCanvas === 'function'
      ? renderCharacterAvatarCanvas({
        id: u.charId || u.name,
        name: u.name,
        element: u.element,
        shape: u.shape,
        side: u.side,
        isBoss: !!u.isBoss,
      }, u.tier || 1, 36)
      : null;

    ctx.save();
    ctx.beginPath();
    ctx.roundRect(x, y, size, size, radius);
    ctx.clip();

    if (avatarCanvas) {
      ctx.drawImage(avatarCanvas, x, y, size, size);
    } else {
      // Crisp fallback mini-portrait when offscreen DOM canvas is unavailable
      const bg = ctx.createRadialGradient(x + size * 0.5, y + size * 0.45, 1, x + size * 0.5, y + size * 0.5, size * 0.72);
      bg.addColorStop(0, elDark);
      bg.addColorStop(1, '#0b1120');
      ctx.fillStyle = bg;
      ctx.fillRect(x, y, size, size);

      drawCharacterBody(ctx, x + size * 0.5, y + size * 0.74, {
        charId: u.charId,
        name: u.name,
        element: u.element,
        shape: u.shape,
        tier: u.tier || 1,
        side: u.side,
        isBoss: !!u.isBoss,
        hitFlash: 0,
      }, size / 50, u.side === 'ally', 0.6, { isPortrait: true });
    }

    // Subtle tiny elemental corner pip for instant readability
    ctx.fillStyle = elColor;
    ctx.beginPath();
    ctx.arc(x + size - 4, y + size - 4, 2.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 0.8;
    ctx.stroke();

    ctx.restore();
  }

  drawTimeline(ctx, battle, W, layoutOrCompact = false, time = 0) {
    const compact = typeof layoutOrCompact === 'object' ? !!layoutOrCompact.compact : !!layoutOrCompact;
    const shortLandscape = typeof layoutOrCompact === 'object' ? !!layoutOrCompact.shortLandscape : false;

    // Never prepend a dead battle.activeUnit (hp <= 0)
    const maxSlots = compact ? 6 : shortLandscape ? 7 : 8;
    const activeAlive = battle.activeUnit && battle.activeUnit.hp > 0 ? battle.activeUnit : null;
    const upcoming = battle.getTurnPreview(maxSlots).filter(u => u && u.hp > 0);
    const queue = (activeAlive ? [activeAlive, ...upcoming] : upcoming).slice(0, maxSlots);
    if (!queue.length) return;

    const barH = shortLandscape ? 30 : compact ? 38 : 42;
    const barY = shortLandscape ? 4 : compact ? 6 : 8;
    const avatarSize = shortLandscape ? 22 : compact ? 26 : 30;
    const avatarRadius = shortLandscape ? 6 : 7;
    const gap = shortLandscape ? 5 : compact ? 5 : 6;
    const padX = shortLandscape ? 8 : compact ? 8 : 11;
    const showHeader = !compact && !shortLandscape;
    const headerW = showHeader ? 82 : 0;

    ctx.save();

    // Measure active unit's clean full name pill (no mid-word chop!)
    const activeUnit = queue[0];
    const nameFont = `700 ${shortLandscape ? 10.5 : compact ? 11 : 12}px ${UI_FONT}`;
    ctx.font = nameFont;
    const rawNameW = ctx.measureText(activeUnit.name).width;
    const maxNamePillTextW = compact ? 92 : shortLandscape ? 115 : 140;
    const nameTextW = Math.min(maxNamePillTextW, Math.ceil(rawNameW));
    const activePillPad = shortLandscape ? 12 : 16;
    const activeChipW = avatarSize + nameTextW + activePillPad;

    // Fit as many upcoming mini-portrait slots as comfortably fit within W - 16
    const maxBarW = W - 16;
    let visibleCount = queue.length;
    while (visibleCount > 2) {
      const candidateW = padX * 2 + headerW + activeChipW + (visibleCount - 1) * (avatarSize + gap) + 4;
      if (candidateW <= maxBarW) break;
      visibleCount--;
    }
    const shownQueue = queue.slice(0, visibleCount);
    const sepGap = 4;
    const barW = Math.min(
      maxBarW,
      padX * 2 + headerW + activeChipW + (shownQueue.length > 1 ? sepGap + (shownQueue.length - 1) * (avatarSize + gap) : 0)
    );
    const startX = (W - barW) / 2;

    plate(ctx, startX, barY, barW, barH, shortLandscape ? 8 : 10, 'rgba(148, 163, 184, 0.34)', 1);

    if (showHeader) {
      ctx.fillStyle = '#94a3b8';
      ctx.font = `700 9.5px ${UI_FONT}`;
      ctx.textAlign = 'left';
      ctx.fillText('TURN ORDER', startX + padX, barY + barH / 2 + 3.2);
    }

    let curX = startX + padX + headerW;
    const slotY = barY + (barH - avatarSize) / 2;

    shownQueue.forEach((u, i) => {
      const isNow = i === 0;
      const isAlly = u.side === 'ally';
      const sideBorder = isAlly ? '#38bdf8' : '#fb7185';
      const elColor = ELEMENTS[u.element]?.color || '#cbd5e1';

      if (isNow) {
        const activeRingCol = isAlly ? '#38bdf8' : '#f59e0b';

        // Active unit expanded pill (portrait + clean full name)
        ctx.fillStyle = isAlly ? 'rgba(15, 39, 64, 0.94)' : 'rgba(54, 18, 30, 0.94)';
        ctx.beginPath();
        ctx.roundRect(curX - 1, slotY - 1, activeChipW + 2, avatarSize + 2, avatarRadius + 2);
        ctx.fill();
        ctx.strokeStyle = activeRingCol;
        ctx.lineWidth = 1.6;
        ctx.stroke();

        // Mini portrait inside clean accent border
        this._drawTimelineAvatar(ctx, u, curX, slotY, avatarSize, avatarRadius);
        ctx.strokeStyle = activeRingCol;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.roundRect(curX, slotY, avatarSize, avatarSize, avatarRadius);
        ctx.stroke();

        // Active unit clean full name next to portrait
        const txtX = curX + avatarSize + 6;
        ctx.fillStyle = '#f8fafc';
        ctx.font = nameFont;
        ctx.textAlign = 'left';
        ctx.fillText(u.name, txtX, barY + barH / 2 + 3.5, nameTextW);

        // Subtle element accent underline beneath active name
        ctx.fillStyle = elColor;
        ctx.globalAlpha = 0.7;
        ctx.fillRect(txtX, slotY + avatarSize - 3, Math.min(nameTextW, rawNameW), 1.6);
        ctx.globalAlpha = 1;

        curX += activeChipW + gap + sepGap;

        // Tiny subtle divider before upcoming queue
        if (shownQueue.length > 1) {
          ctx.strokeStyle = 'rgba(148, 163, 184, 0.25)';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(curX - gap / 2 - sepGap / 2, slotY + 3);
          ctx.lineTo(curX - gap / 2 - sepGap / 2, slotY + avatarSize - 3);
          ctx.stroke();
        }
      } else {
        // Upcoming unit mini-portrait chip with cyan (ally) or rose (enemy) border
        this._drawTimelineAvatar(ctx, u, curX, slotY, avatarSize, avatarRadius);
        ctx.strokeStyle = sideBorder;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.roundRect(curX, slotY, avatarSize, avatarSize, avatarRadius);
        ctx.stroke();

        curX += avatarSize + gap;
      }
    });

    ctx.restore();
  }

  _drawBanner(ctx, b, W, layoutOrCompact = false) {
    const compact = typeof layoutOrCompact === 'object' ? !!layoutOrCompact.compact : !!layoutOrCompact;
    const shortLandscape = typeof layoutOrCompact === 'object' ? !!layoutOrCompact.shortLandscape : false;
    const tight = compact || shortLandscape;

    const k = b.dur > 0 ? Math.min(1, b.t / b.dur) : 0;
    const alpha = k < 0.12 ? k / 0.12 : k > 0.82 ? Math.max(0, (1 - k) / 0.18) : 1;

    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.font = `700 ${tight ? 11 : 13.5}px ${UI_FONT}`;
    const tw = ctx.measureText(b.text).width;
    const bw = Math.min(W - 24, tw + 28);
    const bh = shortLandscape ? 19 : compact ? 22 : 26;
    const bx = (W - bw) / 2;
    const by = shortLandscape ? 36 : compact ? 47 : 53; // just under the turn-order bar

    const col = b.color || '#facc15';
    plate(ctx, bx, by, bw, bh, 7, col, 1.5);

    ctx.fillStyle = '#f8fafc';
    ctx.textAlign = 'center';
    ctx.fillText(b.text, W / 2, by + bh / 2 + (tight ? 3.8 : 4.5), bw - 22);
    ctx.restore();
  }
}
