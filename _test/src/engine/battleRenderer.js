import { ELEMENTS, getElementMultiplier, resolveReaction } from '../../../src/data/elements.js';
import { SKILLS } from '../../../src/data/skills.js';
import { GOLD, GOLD_LT, INK, SERIF, TAU, fill, glow, light, mix, rgba, starD } from '../../../src/engine/artkit.js';
import { ARENA, drawArena, drawArenaMotes } from './battleArena.js';
import { drawBattleFx, floaterMetrics } from './battleFx.js';
import { hasD1Foe, hasD1Hero } from './d1Art.js';
import { drawCharacterBody, renderCharacterAvatarCanvas } from './sprites.js';

export { drawCharacterBody };

const PLATE = 'rgba(13, 21, 28, 0.92)';
const UI_FONT = '-apple-system, BlinkMacSystemFont, "Segoe UI", system-ui, sans-serif';

// D1 Crisp Botanical stage grading — balanced per-arena so bright stages stay high-contrast and dark stages preserve sky landmarks & silhouettes
const D1_GRADE = {
  meadow:      { sky: '#08201e', floor: '#d9f2a0', edge: '#04100d', skyA: 0.62, satA: 0.40, fTop: '#646e82', fMid: '#a0a8b8', fBot: '#70788e', glowA: 0.24, edgeA: 0.60 },
  quarry:      { sky: '#1a1420', floor: '#ffdca0', edge: '#0e0a0c', skyA: 0.56, satA: 0.36, fTop: '#626a7e', fMid: '#98a0b0', fBot: '#6c7488', glowA: 0.22, edgeA: 0.58 },
  shoals:      { sky: '#06263d', floor: '#ffe8b0', edge: '#03141f', skyA: 0.54, satA: 0.34, fTop: '#566276', fMid: '#8892a4', fBot: '#646e82', glowA: 0.14, edgeA: 0.56 },
  river:       { sky: '#061d36', floor: '#c8f4ff', edge: '#03101e', skyA: 0.58, satA: 0.36, fTop: '#646e82', fMid: '#a0a8b8', fBot: '#70788e', glowA: 0.24, edgeA: 0.58 },
  cavern:      { sky: '#0a0a1c', floor: '#ffd28c', edge: '#05050f', skyA: 0.26, satA: 0.20, fTop: '#828ca0', fMid: '#bcc4d4', fBot: '#8c96aa', glowA: 0.26, edgeA: 0.48 },
  ember:       { sky: '#1c0610', floor: '#ffa466', edge: '#0f0307', skyA: 0.26, satA: 0.18, fTop: '#969eb0', fMid: '#ced6e4', fBot: '#9ea6b8', glowA: 0.28, edgeA: 0.44 },
  caldera:     { sky: '#1e0508', floor: '#ff9658', edge: '#110204', skyA: 0.22, satA: 0.16, fTop: '#969eb0', fMid: '#ced6e4', fBot: '#9ea6b8', glowA: 0.28, edgeA: 0.44 },
  steppe:      { sky: '#201018', floor: '#ffc890', edge: '#0f070a', skyA: 0.50, satA: 0.32, fTop: '#6a7286', fMid: '#a2aab8', fBot: '#747c90', glowA: 0.22, edgeA: 0.56 },
  gale:        { sky: '#072226', floor: '#b8f5e0', edge: '#041316', skyA: 0.56, satA: 0.36, fTop: '#646e82', fMid: '#9ea8b8', fBot: '#6e788e', glowA: 0.22, edgeA: 0.58 },
  crags:       { sky: '#0c1624', floor: '#d4e6f8', edge: '#060c14', skyA: 0.54, satA: 0.34, fTop: '#586276', fMid: '#8a94a6', fBot: '#667084', glowA: 0.14, edgeA: 0.56 },
  prism:       { sky: '#150b2b', floor: '#e2b8ff', edge: '#0a0518', skyA: 0.28, satA: 0.18, fTop: '#7e869c', fMid: '#b6bed0', fBot: '#8890a6', glowA: 0.24, edgeA: 0.48 },
  sanctum:     { sky: '#14172a', floor: '#ffe6a8', edge: '#090b16', skyA: 0.20, satA: 0.16, fTop: '#9aa2b6', fMid: '#d2dae8', fBot: '#a2aab8', glowA: 0.28, edgeA: 0.42 },
  trench:      { sky: '#031224', floor: '#8ce6ff', edge: '#020812', skyA: 0.28, satA: 0.20, fTop: '#8894aa', fMid: '#c4d0e0', fBot: '#94a0b4', glowA: 0.26, edgeA: 0.46 },
  ruins:       { sky: '#121826', floor: '#d8e4f0', edge: '#070a12', skyA: 0.30, satA: 0.20, fTop: '#80889e', fMid: '#b8c0d2', fBot: '#8a92a8', glowA: 0.24, edgeA: 0.48 },
  convergence: { sky: '#100826', floor: '#d8b4fe', edge: '#060312', skyA: 0.16, satA: 0.12, fTop: '#b4bad0', fMid: '#e4e8f4', fBot: '#bcc2d6', glowA: 0.30, edgeA: 0.38 },
};

// Subtle rim/ground separation contrast for non-D1 enemies in dark/cool arenas
const DARK_ARENA_RIM = {
  trench:      { halo: '#c8f4ff', ring: '#d8f6ff', haloA: 0.34, ringA: 0.58 },
  cavern:      { halo: '#fde68a', ring: '#fef3c7', haloA: 0.28, ringA: 0.48 },
  sanctum:     { halo: '#fef3c7', ring: '#fde68a', haloA: 0.26, ringA: 0.46 },
  convergence: { halo: '#ede9fe', ring: '#f5f3ff', haloA: 0.28, ringA: 0.48 },
  prism:       { halo: '#f5d0fe', ring: '#fae8ff', haloA: 0.28, ringA: 0.48 },
};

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

    // Desktop: expand 3-row vertical rhythm across the full lower arena (~200–220px separation)
    // so under-foot HP plates & docked chips NEVER overlap the head, crown, or staff of the unit below,
    // while keeping bottom-row plates cleanly inside the canvas (>= 10px from canvas bottom).
    const s = layout.spriteBaseScale;
    const plateH = 25;
    const plateBottomOffset = footOf(layout) * s + 4 + plateH;
    const timelineBottom = 54;
    const minRow0Y = timelineBottom + Math.round(70 * s);
    const desiredBottomPad = viewH >= 600 ? 24 : 16;
    const maxRow2Y = viewH - plateBottomOffset - desiredBottomPad;
    const availSpan = Math.max(180, maxRow2Y - minRow0Y);
    const targetMaxStep = layout.wide ? 218 : 200;
    const step = Math.min(targetMaxStep, availSpan / 2);
    const spare = Math.max(0, availSpan - step * 2);
    const row2Y = maxRow2Y - spare * 0.25;
    const row1Y = row2Y - step;
    const row0Y = row1Y - step;
    const backYs = [row0Y, row1Y, row2Y];
    const frontYs = [row0Y + step * 0.5, row1Y + step * 0.5];
    const backXs = [142, 174, 142];
    const toX = (lx) => ox + lx * scale;
    const allyBack = backYs.map((y, i) => ({ x: toX(backXs[i]), y }));
    const allyFront = frontYs.map(y => ({ x: toX(374), y }));
    const enemyFront = frontYs.map(y => ({ x: toX(logicalW - 374), y }));
    const enemyBack = backYs.map((y, i) => ({ x: toX(logicalW - backXs[i]), y }));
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
      laneTopY: Math.max(topMargin + 2, row0Y - 62 * s),
      laneBotY: Math.min(viewH - 10, row2Y + plateBottomOffset + 6),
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
    this._drawStageGrade(ctx, biome, viewW, viewH, horizonY);

    // 2. Subtle tactical arena divider lines (no cluttered FRONT/BACK text)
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
    this._drawFormationPads(ctx, battle, pos, this.layout, time, biome);

    // 4b. Compute deterministic enemy intents & shield-aware incoming HP map
    const incomingMap = typeof battle.getIncomingDamageMap === 'function' ? battle.getIncomingDamageMap() : {};

    // Subtle crimson threat arc when hovering an enemy (shows who it plans to strike)
    const hoveredEnemy = (this.hoveredUid || this.previewUid)
      ? battle.enemies.find(e => e.hp > 0 && (e.uid === this.hoveredUid || e.uid === this.previewUid))
      : null;
    if (hoveredEnemy && typeof battle.getEnemyIntent === 'function') {
      this._drawEnemyThreatArc(ctx, battle, hoveredEnemy, pos, this.layout, time);
    }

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

      const drawOpts = {
        isActive,
        isValid,
        isPreview,
        isPicking,
        sk,
        battle,
        biome,
        incoming: u.side === 'ally' ? incomingMap[u.uid] : null,
        intent: u.side === 'enemy' && typeof battle.getEnemyIntent === 'function' ? battle.getEnemyIntent(u) : null,
        compact,
        shortLandscape,
        viewW,
        time,
      };
      this._drawUnitBody(ctx, u, p, unitScale, drawOpts);
      (this._pendingPlates ||= []).push([u, p, unitScale, drawOpts]);
    }

    // 7b. Draw all unit HP plates & status chips first with a uniform HP format across the screen,
    // then place enemy intent pills & callouts cleanly clear of every unit plate and neighboring pill.
    if (this._pendingPlates?.length) {
      const hpMode = this._resolveHpFormat(ctx, this._pendingPlates);
      const plateRects = this._pendingPlates.map(([u, p, unitScale]) => ({
        uid: u.uid,
        ...this._plateRect(u, p, unitScale),
      }));
      for (let i = 0; i < this._pendingPlates.length; i++) {
        const [u, p, unitScale, drawOpts] = this._pendingPlates[i];
        drawOpts.hpMode = hpMode;
        drawOpts.plateRect = plateRects[i];
        this._drawUnitPlate(ctx, u, p, unitScale, drawOpts);
      }
      const placedIntentRects = [];
      for (const [u, p, unitScale, drawOpts] of this._pendingPlates) {
        if (u.side === 'enemy') {
          this._drawEnemyIntent(ctx, u, p, unitScale, drawOpts, plateRects, placedIntentRects);
        }
      }
      this._pendingPlates.length = 0;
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

  /** Top edge and height of a unit's nameplate — anchored cleanly beneath the fighter's boots like D1. */
  _plateSpan(u, p, s) {
    const { compact, shortLandscape, viewH } = this.layout;
    const tight = compact || shortLandscape;
    const height = tight ? 22 : 25;
    const footY = p.y + footOf(this.layout) * s;
    const bottomPad = tight ? 4 : 10;
    const top = Math.min(viewH - height - bottomPad, footY + (tight ? 3 : 4));
    return { top, height };
  }

  /** Full screen-space geometry of a unit's under-foot HP plate (shared by plate renderer and intent anti-overlap). */
  _plateRect(u, p, s) {
    const { compact, shortLandscape, wide, viewW } = this.layout;
    const tight = compact || shortLandscape;
    const bw = shortLandscape ? 74 : compact ? 84 : wide ? (viewW >= 1000 ? 144 : 136) : 104;
    const padX = tight ? 4 : 5;
    const plateW = bw + padX * 2;
    const { top: plateY, height: plateH } = this._plateSpan(u, p, s);
    const rawPlateX = p.x - plateW / 2;
    const plateX = viewW ? Math.max(4, Math.min(viewW - plateW - 4, rawPlateX)) : rawPlateX;
    return { x: plateX, y: plateY, w: plateW, h: plateH, bw, padX, bx: plateX + padX };
  }

  /** Decide one consistent HP format across ALL living non-shielded units on the same screen. */
  _resolveHpFormat(ctx, pendingPlates) {
    const { compact, shortLandscape, wide } = this.layout;
    const tight = compact || shortLandscape;
    if (tight || !wide) return 'cur';

    const hpFont = `700 8.5px ui-monospace, SFMono-Regular, system-ui, sans-serif`;
    const nameFont = `700 9.5px system-ui, sans-serif`;
    const dotR = 3.2;
    const measure = (font, txt) => {
      ctx.font = font;
      return ctx.measureText(txt).width;
    };

    for (const [u, p, unitScale] of pendingPlates) {
      if (u.shield > 0) continue;
      const rect = this._plateRect(u, p, unitScale);
      const rowW = rect.bw - (dotR * 2 + 3.5) - 4;
      const hpW = measure(hpFont, `${u.hp}/${u.maxHp}`);
      const minNameW = Math.min(measure(nameFont, u.name), measure(nameFont, shortName(u.name)));
      if (minNameW + hpW > rowW) return 'cur';
    }
    return 'cur_max';
  }

  /** Screen Y of the visual top of a unit's head (for anchoring enemy intent pills cleanly 5–7px above). */
  _headTopY(u, p, s) {
    const { compact, shortLandscape } = this.layout;
    const tight = compact || shortLandscape;
    const isD1Ally = u.side === 'ally' && hasD1Hero(u.charId || u.id);
    const isD1Enemy = u.side === 'enemy' && hasD1Foe(u);
    const lift = u.isBoss
      ? (isD1Enemy ? (tight ? 50 : 58) : (tight ? 48 : 56)) * s
      : isD1Ally
        ? (tight ? 52 : 62) * s
        : isD1Enemy
          ? (tight ? 34 : 40) * s
          : (tight ? 33 : 39) * s;
    return p.y - lift;
  }

  /** D1 atmospheric stage grade: recedes the sky, spotlights the center stage, and keeps all 15 arenas high-contrast. */
  _drawStageGrade(ctx, biome, W, H, hz) {
    const G = D1_GRADE[biome] || D1_GRADE.meadow;
    const pad = 24;
    const skyA = G.skyA ?? 0.56;
    const satA = G.satA ?? 0.34;
    ctx.save();
    ctx.globalCompositeOperation = 'saturation';
    ctx.fillStyle = `rgba(70, 80, 95, ${satA})`;
    ctx.fillRect(-pad, -pad, W + pad * 2, hz + pad);
    ctx.globalCompositeOperation = 'source-over';
    const sky = ctx.createLinearGradient(0, -pad, 0, hz + 8);
    sky.addColorStop(0, rgba(G.sky, skyA));
    sky.addColorStop(0.6, rgba(G.sky, skyA * 0.72));
    sky.addColorStop(1, rgba(G.sky, skyA * 0.42));
    ctx.fillStyle = sky;
    ctx.fillRect(-pad, -pad, W + pad * 2, hz + pad);
    ctx.globalCompositeOperation = 'multiply';
    const floor = ctx.createLinearGradient(0, hz, 0, H + pad);
    floor.addColorStop(0, G.fTop || '#646e82');
    floor.addColorStop(0.32, G.fMid || '#a0a8b8');
    floor.addColorStop(1, G.fBot || '#70788e');
    ctx.fillStyle = floor;
    ctx.fillRect(-pad, hz, W + pad * 2, H - hz + pad);
    ctx.restore();

    ctx.save();
    ctx.translate(W / 2, hz + (H - hz) * 0.54);
    ctx.scale(1, 0.36);
    glow(ctx, 0, 0, W * 0.52, G.floor, G.glowA ?? 0.24);
    ctx.restore();

    const v = ctx.createRadialGradient(W / 2, H * 0.56, H * 0.44, W / 2, H * 0.56, Math.hypot(W, H) * 0.62);
    v.addColorStop(0, rgba(G.edge, 0));
    v.addColorStop(1, rgba(G.edge, G.edgeA ?? 0.56));
    ctx.fillStyle = v;
    ctx.fillRect(-pad, -pad, W + pad * 2, H + pad * 2);
  }

  /**
   * Combat text rides on the torso of the unit it belongs to and rises cleanly upward without covering
   * the under-foot HP plate or neighboring units.
   */
  _drawFloaters(ctx, battle, pos, time) {
    const { compact, shortLandscape, spriteBaseScale: s, viewW } = this.layout;
    const tight = compact || shortLandscape;
    const timelineBottom = shortLandscape ? 38 : compact ? 50 : 56;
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
        return p.y - 10 * s - (1 - Math.pow(1 - k, 2.4)) * FLOATER_RISE * s;
      });
      for (let i = last - 1; i >= 0; i--) ys[i] = Math.min(ys[i], ys[i + 1] - metrics[i + 1].step);
      const top = timelineBottom + metrics[0].ascent;
      ys[0] = Math.max(ys[0], top);
      for (let i = 1; i <= last; i++) ys[i] = Math.max(ys[i], ys[i - 1] + metrics[i].step);
      const floor = Math.max(top, plateBox.top - 4);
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
    const { scale } = layout;
    const topY = slots.laneTopY;
    const botY = slots.laneBotY;
    const div = slots.dividers;

    ctx.save();
    // Subtle center arena line (no redundant FRONT / BACK text)
    ctx.strokeStyle = 'rgba(226, 232, 240, 0.22)';
    ctx.setLineDash([2, 10]);
    ctx.lineCap = 'round';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(div.center, topY);
    ctx.lineTo(div.center, botY);
    ctx.stroke();

    // Faint front/back rhythm guides
    ctx.strokeStyle = 'rgba(226, 232, 240, 0.1)';
    ctx.beginPath();
    ctx.moveTo(div.allyMid, topY + 12 * scale);
    ctx.lineTo(div.allyMid, botY);
    ctx.moveTo(div.enemyMid, topY + 12 * scale);
    ctx.lineTo(div.enemyMid, botY);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
  }

  _drawFormationPads(ctx, battle, pos, layout, time, biome = 'meadow') {
    const { spriteBaseScale, compact, shortLandscape } = layout;
    const s = spriteBaseScale;
    const padOffsetY = footOf(layout) * s;
    const darkRim = DARK_ARENA_RIM[biome] || null;
    // Clean D1 contact shadows + crisp glowing active-turn ring (no bulky stone discs)
    for (const side of ['allies', 'enemies']) {
      for (const u of battle[side]) {
        const p = pos[u.uid];
        if (u.hp <= 0 || !p) continue;
        const fy = p.baseY + padOffsetY * (u.isBoss ? 1.08 : 1);
        const rx = (u.isBoss ? 36 : compact || shortLandscape ? 22 : 27) * s;
        const ry = rx * 0.31;
        const isActive = battle.activeUnit?.uid === u.uid;
        ctx.save();
        // Brighter ground-ring separation for non-D1 enemies in dark/cool arenas (e.g. Abyssal Trench)
        if (darkRim && u.side === 'enemy' && !hasD1Foe(u)) {
          ctx.save();
          ctx.translate(p.x, fy);
          ctx.scale(1, 0.32);
          glow(ctx, 0, 0, rx * 1.48, darkRim.ring, 0.25);
          ctx.restore();
          ctx.beginPath();
          ctx.ellipse(p.x, fy, rx * 1.08, ry * 1.08, 0, 0, TAU);
          ctx.strokeStyle = rgba(darkRim.ring, darkRim.ringA);
          ctx.lineWidth = 1.6;
          ctx.stroke();
        }
        ctx.fillStyle = 'rgba(2, 6, 14, 0.34)';
        ctx.beginPath();
        ctx.ellipse(p.x + 5 * s, fy + 1, rx * 1.15, ry * 1.1, 0, 0, TAU);
        ctx.fill();
        ctx.fillStyle = 'rgba(2, 6, 14, 0.56)';
        ctx.beginPath();
        ctx.ellipse(p.x, fy, rx * 0.82, ry * 0.82, 0, 0, TAU);
        ctx.fill();
        if (isActive) {
          const col = u.side === 'ally' ? '#38bdf8' : '#fb7185';
          const pulse = 1 + Math.sin(time * 5.2) * 0.05;
          ctx.save();
          ctx.translate(p.x, fy);
          ctx.scale(1, 0.32);
          glow(ctx, 0, 0, rx * 1.65, col, 0.38);
          ctx.restore();
          ctx.beginPath();
          ctx.ellipse(p.x, fy, rx * 1.12 * pulse, ry * 1.12 * pulse, 0, 0, TAU);
          ctx.lineWidth = 4;
          ctx.strokeStyle = 'rgba(4, 8, 16, 0.65)';
          ctx.stroke();
          ctx.lineWidth = 2.2;
          ctx.strokeStyle = col;
          ctx.stroke();
        }
        ctx.restore();
      }
    }
  }

  _drawEnemyThreatArc(ctx, battle, enemy, pos, layout, time) {
    const intent = battle.getEnemyIntent(enemy);
    if (!intent || !intent.hits?.length) return;
    const src = pos[enemy.uid];
    if (!src) return;
    const { spriteBaseScale: s, shortLandscape, compact } = layout;
    const col = intent.kind === 'cataclysm' ? '#f59e0b' : '#fb7185';
    ctx.save();
    for (const h of intent.hits) {
      const dst = pos[h.uid];
      if (!dst) continue;
      const midX = (src.x + dst.x) / 2;
      const arcLift = Math.min(src.y, dst.y) - (shortLandscape ? 24 : compact ? 32 : 48) * s;
      ctx.strokeStyle = rgba(col, 0.24);
      ctx.lineWidth = 4.5 * s;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(src.x, src.y - 6 * s);
      ctx.quadraticCurveTo(midX, arcLift, dst.x, dst.y - 6 * s);
      ctx.stroke();

      ctx.strokeStyle = rgba(col, 0.78);
      ctx.lineWidth = 1.8 * s;
      ctx.setLineDash([5, 5]);
      ctx.lineDashOffset = -time * 28;
      ctx.beginPath();
      ctx.moveTo(src.x, src.y - 6 * s);
      ctx.quadraticCurveTo(midX, arcLift, dst.x, dst.y - 6 * s);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    ctx.restore();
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
    const bOut = Math.min(9, r * 0.24);
    const bIn = Math.min(7, r * 0.19);
    const bHalf = Math.min(8, r * 0.21);
    for (let i = 0; i < barbs; i++) {
      ctx.rotate(TAU / barbs);
      ctx.beginPath();
      ctx.moveTo(r + bOut, -bHalf); ctx.lineTo(r - bIn, 0); ctx.lineTo(r + bOut, bHalf);
      ctx.closePath();
      ctx.strokeStyle = INK;
      ctx.lineWidth = Math.min(3.4, r * 0.095);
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

  _drawUnitBody(ctx, u, p, s, opts) {
    const { isActive, isValid, isPreview, biome, compact, shortLandscape, time } = opts;
    const tight = compact || shortLandscape;
    const footY = p.y + (tight ? 19 : 22) * s;

    // Unmistakable target rings: solid gold when previewed, breathing amber when merely valid
    const ringR = (u.isBoss ? 42 : tight ? 31 : 36) * s;
    if (isPreview) this._groundRing(ctx, p.x, footY, ringR + 2 + Math.sin(time * 9) * 2, u.side === 'enemy' ? '#ff5a4a' : '#5dff9a', 1, time * 1.5, 4);
    else if (isValid) this._groundRing(ctx, p.x, footY, ringR, '#ffc83a', 0.6 + Math.sin(time * 5.2) * 0.4, time * 0.45, 4);

    // Subtle crisp rim/halo glow behind non-D1 enemies in dark/cool arenas (e.g. Abyssal Trench)
    const darkRim = DARK_ARENA_RIM[biome];
    if (darkRim && u.side === 'enemy' && !hasD1Foe(u)) {
      ctx.save();
      ctx.translate(p.x, p.y - (u.isBoss ? 14 : 8) * s);
      ctx.scale(1, 1.18);
      const hr = (u.isBoss ? 48 : 35) * s;
      const g = ctx.createRadialGradient(0, 0, hr * 0.14, 0, 0, hr);
      g.addColorStop(0, rgba(darkRim.halo, darkRim.haloA));
      g.addColorStop(0.56, rgba(darkRim.halo, darkRim.haloA * 0.42));
      g.addColorStop(1, rgba(darkRim.halo, 0));
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, 0, hr, 0, TAU);
      ctx.fill();
      ctx.restore();
      glow(ctx, p.x + 2 * s, p.y - (u.isBoss ? 22 : 14) * s, (u.isBoss ? 30 : 21) * s, '#ffffff', 0.16);
    }

    // Character Sprite via _test/src/engine/sprites.js (D1 illustrated figures + cohesive heroic battle scale)
    drawCharacterBody(ctx, p.x, p.y, u, s, u.side === 'ally', time, {
      active: isActive,
      preview: isPreview,
      hitFlash: u.hitFlash || 0,
      charging: !!u.charging,
      inBattle: true,
    });

    if (u.charging) this._drawChargeRing(ctx, p, s, u.isBoss, time);
    if (u.mirrorActive) this._drawMirrorWard(ctx, p, s, u.isBoss, time);
  }

  _drawUnitPlate(ctx, u, p, s, opts) {
    const { isActive, isPreview, incoming, compact, shortLandscape, viewW, time, hpMode = 'cur', plateRect } = opts;
    const tight = compact || shortLandscape;
    const elColor = ELEMENTS[u.element]?.color || '#cbd5e1';

    // === SLEEK 2-ROW UNIT PLATE BELOW FEET (Zero head/weapon overlap, matching D1!) ===
    const rect = plateRect || this._plateRect(u, p, s);
    const { x: plateX, y: plateY, w: plateW, h: plateH, bw, bx } = rect;

    ctx.save();
    const edge = isPreview ? '#ffd84a' : isActive ? 'rgba(255, 216, 74, 0.85)' : u.isBoss ? GOLD : u.side === 'ally' ? 'rgba(120, 208, 255, 0.55)' : 'rgba(255, 122, 134, 0.55)';
    plate(ctx, plateX, plateY, plateW, plateH, 5, edge, isPreview || isActive || u.isBoss ? 1.6 : 1.1);

    // Row 1: Element dot (left) + Unit Name (left) + Consistent HP/Shield readout (right)
    const row1Baseline = plateY + (tight ? 9.5 : 11);
    const dotR = tight ? 2.5 : 3.2;
    const dotX = bx + dotR;
    ctx.fillStyle = elColor;
    ctx.beginPath();
    ctx.arc(dotX, row1Baseline - 2.8, dotR, 0, Math.PI * 2);
    ctx.fill();

    // Right-aligned HP & Shield readout uses one screen-wide format (`cur/max` or `cur`) so neighboring
    // units never mix formats; long names fall back to shortName before ellipsis.
    const hpFont = `700 ${tight ? 7.5 : 8.5}px ui-monospace, SFMono-Regular, system-ui, sans-serif`;
    const nameFont = `700 ${tight ? 8 : 9.5}px system-ui, sans-serif`;
    const nameX = dotX + dotR + 3.5;
    const rowW = bw - (nameX - bx) - 4;
    const width = (font, txt) => {
      ctx.font = font;
      return ctx.measureText(txt).width;
    };
    const short = shortName(u.name);
    let options;
    if (u.shield > 0) {
      options = [[u.name, `${u.hp}+${u.shield}`], [short, `${u.hp}+${u.shield}`], [u.name, `${u.hp}`], [short, `${u.hp}`]];
    } else if (hpMode === 'cur_max') {
      options = [[u.name, `${u.hp}/${u.maxHp}`], [short, `${u.hp}/${u.maxHp}`]];
    } else {
      options = [[u.name, `${u.hp}`], [short, `${u.hp}`]];
    }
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

    // Crisp tier badge offset cleanly to the top-left of the plate outside the mobile target wedge
    if (u.tier > 1) {
      const tTxt = `T${u.tier}`;
      ctx.font = tight ? `800 7px ${UI_FONT}` : `800 7.5px ${UI_FONT}`;
      const tw = ctx.measureText(tTxt).width + (tight ? 6 : 7);
      const th = tight ? 10 : 11;
      const tx = Math.max(2, plateX - (tight ? 5 : 2));
      const ty = plateY - th + (tight ? 1 : 2);
      ctx.fillStyle = 'rgba(10, 16, 24, 0.96)';
      ctx.beginPath();
      ctx.roundRect(tx, ty, tw, th, 3);
      ctx.fill();
      ctx.strokeStyle = 'rgba(253, 224, 71, 0.78)';
      ctx.lineWidth = 0.9;
      ctx.stroke();
      ctx.fillStyle = '#fde047';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(tTxt, tx + tw / 2, ty + th / 2 + 0.4);
      ctx.textBaseline = 'alphabetic';
    }

    // === ALLY INCOMING-DAMAGE CHIP (docked tightly to bottom-right of its OWN HP plate) ===
    const timelineBottom = shortLandscape ? 36 : compact ? 48 : 54;
    const chipH = tight ? 13 : 16;
    let belowPlateY = plateY + plateH + 2;

    if (u.side === 'ally' && incoming && incoming.totalDmg > 0) {
      let chipTxt = `−${incoming.netHpLoss} HP`;
      let chipCol = '#fda4af';
      let chipBorder = '#fb7185';
      let chipBg = 'rgba(45, 14, 24, 0.96)';
      let bwChip = 1.25;
      if (incoming.blocked) {
        chipTxt = '◈ BLOCKED';
        chipCol = '#7dd3fc';
        chipBorder = '#38bdf8';
        chipBg = 'rgba(8, 47, 73, 0.96)';
      } else if (incoming.isLethal) {
        chipTxt = `KO −${incoming.netHpLoss}`;
        chipCol = '#fef08a';
        chipBorder = '#facc15';
        chipBg = `rgba(127, 29, 29, ${(0.90 + Math.sin(time * 8) * 0.08).toFixed(2)})`;
        bwChip = 1.45;
      }
      ctx.font = tight ? `800 7.5px ${UI_FONT}` : `800 8.5px ${UI_FONT}`;
      const tw = ctx.measureText(chipTxt).width + (tight ? 10 : 12);
      const fitsBelow = belowPlateY + chipH <= this.layout.viewH - 2;
      const chipYPos = fitsBelow ? belowPlateY : Math.max(timelineBottom + 2, plateY - chipH - 2);
      const rawLeft = plateX + plateW - tw;
      const chipX = viewW ? Math.max(4, Math.min(viewW - 4 - tw, rawLeft)) : rawLeft;
      const radii = fitsBelow ? [2, 2, 6, 6] : [6, 6, 2, 2];

      // Subtle dark backing stroke + docked tab corner binds the chip unmistakably to its parent plate
      ctx.beginPath();
      ctx.roundRect(chipX, chipYPos, tw, chipH, radii);
      ctx.strokeStyle = 'rgba(5, 9, 16, 0.92)';
      ctx.lineWidth = bwChip + 2.2;
      ctx.stroke();
      ctx.fillStyle = chipBg;
      ctx.fill();
      ctx.strokeStyle = chipBorder;
      ctx.lineWidth = bwChip;
      ctx.stroke();
      ctx.fillStyle = chipCol;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(chipTxt, chipX + tw / 2, chipYPos + chipH / 2 + 0.5);
      ctx.textBaseline = 'alphabetic';
      if (fitsBelow) belowPlateY = chipYPos + chipH + 2;
    }

    // === MINI STATUS CHIPS & GLOWING PRIME BADGE BELOW PLATE ===
    // Mechanic states get their own bold row, so everyday buffs can never crowd them out
    const states = [];
    if (u.charging) states.push(['CHARGING!', '#fb7185']);
    if (u.mirrorActive) states.push(['MIRROR', MIRROR_COL]);
    if (u.siphonStacks > 0) states.push([`SIPHON ×${u.siphonStacks}`, '#c084fc']);
    if (u.frostBrokenT > 0) states.push(['THAWED', '#fbbf24', true]);
    let chipY = belowPlateY;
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

  /** Bold crisp vector icon for enemy intent pills (crossed swords or multi-target burst). */
  _drawIntentIcon(ctx, kind, cx, cy, sz, col) {
    const r = sz * 0.48;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    if (kind === 'burst') {
      // 8-point starburst + radiant center for ALL / cataclysm AoE intents
      ctx.beginPath();
      for (let i = 0; i < 8; i++) {
        const a = (i * TAU) / 8 - Math.PI / 2;
        const rad = i % 2 === 0 ? r * 1.15 : r * 0.52;
        const px = Math.cos(a) * rad;
        const py = Math.sin(a) * rad;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.strokeStyle = 'rgba(8, 12, 22, 0.92)';
      ctx.lineWidth = 2.0;
      ctx.stroke();
      ctx.fillStyle = mix(col, '#ffffff', 0.32);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.28, 0, TAU);
      ctx.fill();
    } else {
      // Bold crossed swords with dark backing outline and crossguards
      const drawBlades = (stroke, lw) => {
        ctx.strokeStyle = stroke;
        ctx.lineWidth = lw;
        ctx.beginPath();
        ctx.moveTo(-r * 0.85, r * 0.85); ctx.lineTo(r * 0.85, -r * 0.85);
        ctx.moveTo(r * 0.85, r * 0.85); ctx.lineTo(-r * 0.85, -r * 0.85);
        ctx.stroke();
      };
      drawBlades('rgba(8, 12, 22, 0.92)', Math.max(2.6, sz * 0.34));
      drawBlades(mix(col, '#ffffff', 0.45), Math.max(1.5, sz * 0.19));
      // Crossguards near lower hilts
      ctx.strokeStyle = '#fde68a';
      ctx.lineWidth = Math.max(1.3, sz * 0.16);
      ctx.beginPath();
      ctx.moveTo(-r * 0.72, r * 0.28); ctx.lineTo(-r * 0.24, r * 0.76);
      ctx.moveTo(r * 0.72, r * 0.28); ctx.lineTo(r * 0.24, r * 0.76);
      ctx.stroke();
    }
    ctx.restore();
  }

  /**
   * Draw an enemy's deterministic intent pill and/or tactical callout cleanly 5–6px above its head,
   * running a lightweight AABB collision check against ALL living unit HP plates and previously
   * placed intent pills so pills never obscure a neighbor's HP bar on desktop or mobile.
   */
  _drawEnemyIntent(ctx, u, p, s, opts, plateRects, placedIntentRects) {
    const { isValid, isPreview, isPicking, sk, battle, intent, compact, shortLandscape, viewW, plateRect } = opts;
    const tight = compact || shortLandscape;
    const timelineBottom = shortLandscape ? 36 : compact ? 48 : 54;
    const rect = plateRect || this._plateRect(u, p, s);
    const plateCenterX = rect.x + rect.w / 2;
    const maxW = viewW || this.layout.viewW;
    const maxH = this.layout.viewH;

    // 1. Tactical callout while player is picking a target
    let callout = null;
    let calloutCol = '#facc15';
    if (isPicking && (isValid || isPreview) && sk && sk.power > 0) {
      const mult = getElementMultiplier(sk.element, u.element);
      const rx = resolveReaction(u.prime, sk.element);
      if (u.charging && canInterrupt(battle, u, sk, mult, rx)) {
        callout = 'BREAK!';
        calloutCol = '#38bdf8';
      } else if (u.mirrorActive) {
        const safe = battle._isMirrorBreaker(sk, sk.id);
        callout = safe ? 'SHATTER!' : 'COUNTERED';
        calloutCol = safe ? MIRROR_COL : '#f87171';
      } else if (rx) {
        callout = `${rx.name}!`;
        calloutCol = rx.color;
      } else if (mult > 1.0) {
        callout = 'WEAK 1.5×';
        calloutCol = '#facc15';
      } else if (mult < 1.0) {
        callout = 'RES 0.75×';
        calloutCol = '#94a3b8';
      }
    }

    // 2. Deterministic enemy intent payload
    let intentTxt = null;
    let intentIcon = null; // 'swords' | 'burst' | null
    let multiTag = null;   // 'ALL' | 'ROW' | 'PRC' | null
    let intentCol = '#fda4af';
    let intentBorder = '#fb7185';
    let intentBg = 'rgba(42, 14, 24, 0.94)';
    let tagBg = 'rgba(251, 113, 133, 0.28)';
    let tagCol = '#fff1f2';
    let targetAvatar = null;
    let targetLethal = false;

    if (intent) {
      if (intent.kind === 'cataclysm') {
        intentIcon = 'burst';
        intentTxt = `${intent.dmg}`;
        multiTag = 'ALL';
        intentCol = '#fde047';
        intentBorder = '#facc15';
        intentBg = 'rgba(113, 29, 29, 0.96)';
        tagBg = 'rgba(250, 204, 21, 0.26)';
        tagCol = '#fef9c3';
      } else if (intent.kind === 'charge') {
        intentTxt = '⚡ CHARGE';
        intentCol = '#fde047';
        intentBorder = '#facc15';
        intentBg = 'rgba(66, 32, 6, 0.95)';
      } else if (intent.kind === 'stunned') {
        intentTxt = '✕ STUN';
        intentCol = '#cbd5e1';
        intentBorder = '#94a3b8';
        intentBg = 'rgba(15, 23, 42, 0.92)';
      } else if (intent.kind === 'heal') {
        intentTxt = '✚ HEAL';
        intentCol = '#86efac';
        intentBorder = '#4ade80';
        intentBg = 'rgba(6, 46, 28, 0.94)';
      } else if (intent.kind === 'shield') {
        intentTxt = '◈ SHIELD';
        intentCol = '#7dd3fc';
        intentBorder = '#38bdf8';
        intentBg = 'rgba(8, 47, 73, 0.94)';
      } else if (intent.kind === 'buff') {
        intentTxt = '▲ BUFF';
        intentCol = '#93c5fd';
        intentBorder = '#60a5fa';
        intentBg = 'rgba(15, 34, 64, 0.94)';
      } else if (intent.kind === 'attack') {
        intentTxt = `${intent.dmg}`;
        if (intent.isAoE) {
          intentIcon = 'burst';
          multiTag = 'ALL';
        } else if (intent.isRow) {
          intentIcon = 'swords';
          multiTag = 'ROW';
        } else if (intent.isPierce) {
          intentIcon = 'swords';
          multiTag = 'PRC';
        } else {
          intentIcon = 'swords';
          const tUid = intent.hits?.[0]?.uid;
          const tUnit = tUid ? battle.allies.find(a => a.uid === tUid) : null;
          if (tUnit) {
            targetAvatar = renderCharacterAvatarCanvas(tUnit, tUnit.tier || 1, 32);
            targetLethal = intent.dmg >= (tUnit.hp + (tUnit.shield || 0));
          }
        }
      }
    }

    if (!intentTxt && !callout) return;

    ctx.save();
    const intentFont = tight ? `800 8px ${UI_FONT}` : `800 9.5px ${UI_FONT}`;
    const tagFont = tight ? `800 6.8px ${UI_FONT}` : `800 7.8px ${UI_FONT}`;
    const calloutFont = tight ? `800 7.5px ${UI_FONT}` : `800 8.5px ${UI_FONT}`;

    const avSz = targetAvatar ? (tight ? 16 : 20) : 0;
    const iconSz = intentIcon ? (tight ? 8.5 : 10.5) : 0;
    const baseH = tight ? 15 : 18;
    const intentH = targetAvatar ? (tight ? 19 : 23) : baseH;
    const calloutH = tight ? 14 : 17;

    let iw = 0;
    let tagW = 0;
    if (intentTxt) {
      ctx.font = intentFont;
      const txtW = ctx.measureText(intentTxt).width;
      if (multiTag) {
        ctx.font = tagFont;
        tagW = ctx.measureText(multiTag).width + (tight ? 7 : 9);
      }
      const leftPad = tight ? 5 : 6.5;
      const rightPad = targetAvatar ? (tight ? 2 : 2.5) : multiTag ? (tight ? 2.5 : 3) : (tight ? 5.5 : 6.5);
      const iconPart = iconSz ? iconSz + (tight ? 3 : 4) : 0;
      const tailPart = targetAvatar ? avSz + (tight ? 3.5 : 4.5) : multiTag ? tagW + (tight ? 3.5 : 4.5) : 0;
      iw = Math.ceil(leftPad + iconPart + txtW + tailPart + rightPad);
    }

    let cw = 0;
    if (callout) {
      ctx.font = calloutFont;
      cw = Math.ceil(ctx.measureText(callout).width + (tight ? 10 : 12));
    }

    // 3. Compute anchor 5–6px above visual head top & resolve any plate/pill collisions
    const primaryH = intentTxt ? intentH : calloutH;
    const headGap = tight ? 5 : 6;
    const desiredY = Math.max(timelineBottom + 2, this._headTopY(u, p, s) - primaryH - headGap);
    const maxDownY = Math.min(rect.y - primaryH - 3, p.y - (tight ? 4 : 6) * s);
    const gap = 3;

    const obstacles = [];
    for (const pr of plateRects) {
      const pad = pr.uid === u.uid ? 2 : 3;
      obstacles.push({ x: pr.x - pad, y: pr.y - pad, w: pr.w + pad * 2, h: pr.h + pad * 2, isOwn: pr.uid === u.uid });
    }
    for (const ir of placedIntentRects) {
      obstacles.push({ x: ir.x - 2, y: ir.y - 2, w: ir.w + 4, h: ir.h + 4, isOwn: false });
    }

    const overlapArea = (a, b) => {
      const ox = Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x));
      const oy = Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));
      return ox * oy;
    };

    const scoreCandidate = (rects) => {
      let col = 0;
      let hitObs = null;
      for (const r of rects) {
        if (r.x < 4) col += (4 - r.x) * r.h * 4;
        if (r.x + r.w > maxW - 4) col += (r.x + r.w - (maxW - 4)) * r.h * 4;
        if (r.y < timelineBottom + 2) col += (timelineBottom + 2 - r.y) * r.w * 4;
        if (r.y + r.h > maxH - 4) col += (r.y + r.h - (maxH - 4)) * r.w * 4;
        for (const o of obstacles) {
          const area = overlapArea(r, o);
          if (area > 0) {
            col += area * (o.isOwn ? 2 : 1);
            if (!hitObs && !o.isOwn) hitObs = o;
          }
        }
      }
      return { col, hitObs };
    };

    const clampX = (x, w) => Math.max(4, Math.min(maxW - 4 - w, x));
    const clampY = (y, h) => Math.max(timelineBottom + 2, Math.min(maxH - 4 - h, y));

    const makeSideBySide = (cx, y) => {
      const tot = iw + gap + cw;
      const left = clampX(cx - tot / 2, tot);
      const iy = clampY(y, intentH);
      const cy = iy + (intentH - calloutH) / 2;
      return {
        intentRect: { x: left, y: iy, w: iw, h: intentH },
        calloutRect: { x: left + iw + gap, y: cy, w: cw, h: calloutH },
      };
    };

    const makeStacked = (cx, y, calloutAbove) => {
      const stackH = intentH + 2 + calloutH;
      const topY = clampY(y, stackH);
      const iy = calloutAbove ? topY + calloutH + 2 : topY;
      const cy = calloutAbove ? topY : topY + intentH + 2;
      return {
        intentRect: { x: clampX(cx - iw / 2, iw), y: iy, w: iw, h: intentH },
        calloutRect: { x: clampX(cx - cw / 2, cw), y: cy, w: cw, h: calloutH },
      };
    };

    const makeSingle = (cx, y, w, h, isIntent) => {
      const box = { x: clampX(cx - w / 2, w), y: clampY(y, h), w, h };
      return isIntent ? { intentRect: box, calloutRect: null } : { intentRect: null, calloutRect: box };
    };

    const candidates = [];
    const pushCand = (layoutObj) => {
      const rects = [];
      if (layoutObj.intentRect) rects.push(layoutObj.intentRect);
      if (layoutObj.calloutRect) rects.push(layoutObj.calloutRect);
      candidates.push({ layout: layoutObj, rects });
    };

    if (intentTxt && callout) {
      pushCand(makeSideBySide(plateCenterX, desiredY));
      const firstScore = scoreCandidate(candidates[0].rects);
      if (firstScore.col > 0) {
        // 1. Slight downward nudges toward own head
        for (const dy of [5, 10, 15, 20]) {
          const ny = desiredY + dy;
          if (ny <= maxDownY) pushCand(makeSideBySide(plateCenterX, ny));
        }
        // 2. Outward horizontal nudge clear of the collided plate
        if (firstScore.hitObs) {
          const o = firstScore.hitObs;
          const tot = iw + gap + cw;
          const goRight = plateCenterX >= o.x + o.w / 2;
          const clearCx = goRight ? o.x + o.w + 3 + tot / 2 : o.x - 3 - tot / 2;
          for (const dy of [0, 6, 12]) pushCand(makeSideBySide(clearCx, desiredY + dy));
        }
        // 3. Compact 2-row stack (cuts horizontal width nearly in half — ideal for mobile!)
        const stackDxs = firstScore.hitObs
          ? [0, plateCenterX >= firstScore.hitObs.x + firstScore.hitObs.w / 2 ? 16 : -16, 28, -28]
          : [0, 16, -16, 28, -28];
        for (const dy of [0, 6, 12, 18]) {
          for (const dx of stackDxs) {
            pushCand(makeStacked(plateCenterX + dx, desiredY + dy, false));
            pushCand(makeStacked(plateCenterX + dx, desiredY + dy - calloutH - 2, true));
          }
        }
        // 4. Side-by-side horizontal sweep fallback
        for (const dy of [0, 8, 16]) {
          for (const dx of [18, -18, 34, -34, 48, -48]) {
            pushCand(makeSideBySide(plateCenterX + dx, desiredY + dy));
          }
        }
      }
    } else {
      const isIntent = Boolean(intentTxt);
      const sw = isIntent ? iw : cw;
      const sh = isIntent ? intentH : calloutH;
      pushCand(makeSingle(plateCenterX, desiredY, sw, sh, isIntent));
      const firstScore = scoreCandidate(candidates[0].rects);
      if (firstScore.col > 0) {
        for (const dy of [5, 10, 15, 20]) {
          const ny = desiredY + dy;
          if (ny <= maxDownY) pushCand(makeSingle(plateCenterX, ny, sw, sh, isIntent));
        }
        if (firstScore.hitObs) {
          const o = firstScore.hitObs;
          const goRight = plateCenterX >= o.x + o.w / 2;
          const clearCx = goRight ? o.x + o.w + 3 + sw / 2 : o.x - 3 - sw / 2;
          for (const dy of [0, 6, 12]) pushCand(makeSingle(clearCx, desiredY + dy, sw, sh, isIntent));
        }
        for (const dy of [0, 8, 16]) {
          for (const dx of [18, -18, 34, -34, 48, -48]) {
            pushCand(makeSingle(plateCenterX + dx, desiredY + dy, sw, sh, isIntent));
          }
        }
      }
    }

    let best = candidates[0];
    let bestCol = Infinity;
    for (const c of candidates) {
      const { col } = scoreCandidate(c.rects);
      if (col < bestCol) {
        bestCol = col;
        best = c;
        if (col === 0) break;
      }
    }

    const { intentRect, calloutRect } = best.layout;

    // 4. Draw intent pill
    if (intentRect) {
      const { x: x0, y, w, h } = intentRect;
      const bw = 1.15;
      ctx.beginPath();
      ctx.roundRect(x0, y, w, h, 999);
      ctx.strokeStyle = 'rgba(5, 9, 16, 0.88)';
      ctx.lineWidth = bw + 2;
      ctx.stroke();
      ctx.fillStyle = intentBg;
      ctx.fill();
      ctx.strokeStyle = intentBorder;
      ctx.lineWidth = bw;
      ctx.stroke();

      let curX = x0 + (tight ? 5 : 6.5);
      const midY = y + h / 2;

      if (intentIcon) {
        this._drawIntentIcon(ctx, intentIcon, curX + iconSz / 2, midY, iconSz, intentCol);
        curX += iconSz + (tight ? 3 : 4);
      }

      ctx.font = intentFont;
      ctx.fillStyle = intentCol;
      ctx.textBaseline = 'middle';
      if (targetAvatar || multiTag || intentIcon) {
        ctx.textAlign = 'left';
        ctx.fillText(intentTxt, curX, midY + 0.5);
      } else {
        ctx.textAlign = 'center';
        ctx.fillText(intentTxt, x0 + w / 2, midY + 0.5);
      }

      if (targetAvatar) {
        const ax = x0 + w - avSz - (tight ? 2 : 2.5);
        const ay = y + (h - avSz) / 2;
        const acx = ax + avSz / 2;
        const acy = ay + avSz / 2;
        const ar = avSz / 2;
        // Dark outer ring so the bright portrait ring reads crisply
        ctx.beginPath();
        ctx.arc(acx, acy, ar + 0.8, 0, TAU);
        ctx.fillStyle = 'rgba(6, 10, 18, 0.92)';
        ctx.fill();
        ctx.save();
        ctx.beginPath();
        ctx.arc(acx, acy, ar, 0, TAU);
        ctx.clip();
        ctx.drawImage(targetAvatar, ax, ay, avSz, avSz);
        ctx.restore();
        // Crisp bright 1.5px ring so targeted hero is identifiable at a glance
        ctx.strokeStyle = targetLethal ? '#fde047' : 'rgba(248, 250, 252, 0.95)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(acx, acy, ar, 0, TAU);
        ctx.stroke();
      } else if (multiTag) {
        const th = h - (tight ? 4 : 5);
        const tx = x0 + w - tagW - (tight ? 2.5 : 3);
        const ty = y + (h - th) / 2;
        ctx.fillStyle = tagBg;
        ctx.beginPath();
        ctx.roundRect(tx, ty, tagW, th, 999);
        ctx.fill();
        ctx.strokeStyle = rgba(intentBorder, 0.72);
        ctx.lineWidth = 0.85;
        ctx.stroke();
        ctx.font = tagFont;
        ctx.fillStyle = tagCol;
        ctx.textAlign = 'center';
        ctx.fillText(multiTag, tx + tagW / 2, ty + th / 2 + 0.5);
      }
      ctx.textBaseline = 'alphabetic';
      placedIntentRects.push(intentRect);
    }

    // 5. Draw tactical callout pill
    if (calloutRect) {
      const { x: x0, y, w, h } = calloutRect;
      const bw = isPreview ? 1.5 : 1.15;
      ctx.beginPath();
      ctx.roundRect(x0, y, w, h, 999);
      ctx.strokeStyle = 'rgba(5, 9, 16, 0.88)';
      ctx.lineWidth = bw + 2;
      ctx.stroke();
      ctx.fillStyle = isPreview ? 'rgba(15, 23, 42, 0.97)' : 'rgba(15, 23, 42, 0.93)';
      ctx.fill();
      ctx.strokeStyle = calloutCol;
      ctx.lineWidth = bw;
      ctx.stroke();
      ctx.font = calloutFont;
      ctx.fillStyle = calloutCol;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(callout, x0 + w / 2, y + h / 2 + 0.5);
      ctx.textBaseline = 'alphabetic';
      placedIntentRects.push(calloutRect);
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

        // Active unit clean full name + NOW label next to portrait
        const txtX = curX + avatarSize + 6;
        if (!shortLandscape) {
          ctx.fillStyle = isAlly ? '#7dd3fc' : '#fcd34d';
          ctx.font = `800 7.5px ${UI_FONT}`;
          ctx.textAlign = 'left';
          ctx.fillText('NOW', txtX, slotY + 8.5);
          ctx.fillStyle = '#f8fafc';
          ctx.font = nameFont;
          ctx.fillText(u.name, txtX, slotY + avatarSize - 5.5, nameTextW);
        } else {
          ctx.fillStyle = '#f8fafc';
          ctx.font = nameFont;
          ctx.textAlign = 'left';
          ctx.fillText(u.name, txtX, barY + barH / 2 + 3.5, nameTextW);
        }

        // Subtle element accent underline beneath active name
        ctx.fillStyle = elColor;
        ctx.globalAlpha = 0.7;
        ctx.fillRect(txtX, slotY + avatarSize - 2.2, Math.min(nameTextW, rawNameW), 1.6);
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
