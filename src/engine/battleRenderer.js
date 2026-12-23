import { ELEMENTS, getElementMultiplier, resolveReaction } from '../data/elements.js';
import { SKILLS } from '../data/skills.js';
import { drawCharacterBody, renderCharacterAvatarCanvas } from './sprites.js';

export { drawCharacterBody };

const BIOME_PALETTES = {
  meadow: {
    id: 'meadow',
    skyTop: '#0d1930', skyMid: '#1c3557', skyBot: '#355c7d',
    horizonGlow: 'rgba(186, 230, 253, 0.24)',
    farMount: '#18324a', nearMount: '#153a32',
    gTop: '#2c5b43', gMid: '#214635', gBot: '#132a22',
    gridCol: 'rgba(187, 247, 208, 0.08)',
    moteCol: '#fef08a',
    celestial: '#fef3c7',
    silhouette: 'hills',
  },
  quarry: {
    id: 'quarry',
    skyTop: '#1a1615', skyMid: '#362d26', skyBot: '#59483b',
    horizonGlow: 'rgba(253, 212, 161, 0.22)',
    farMount: '#362c25', nearMount: '#2b241e',
    gTop: '#594e42', gMid: '#443b32', gBot: '#29231e',
    gridCol: 'rgba(245, 158, 11, 0.09)',
    moteCol: '#fde68a',
    celestial: '#fed7aa',
    silhouette: 'cliffs',
  },
  gale: {
    id: 'gale',
    skyTop: '#0b1e29', skyMid: '#153d4a', skyBot: '#276870',
    horizonGlow: 'rgba(153, 246, 228, 0.25)',
    farMount: '#143c44', nearMount: '#123236',
    gTop: '#275952', gMid: '#1c423e', gBot: '#112927',
    gridCol: 'rgba(94, 234, 212, 0.09)',
    moteCol: '#99f6e4',
    celestial: '#e0f2fe',
    silhouette: 'spires',
  },
  river: {
    id: 'river',
    skyTop: '#0b1930', skyMid: '#153559', skyBot: '#225d87',
    horizonGlow: 'rgba(125, 211, 252, 0.26)',
    farMount: '#123452', nearMount: '#112c42',
    gTop: '#225669', gMid: '#194152', gBot: '#102936',
    gridCol: 'rgba(56, 189, 248, 0.10)',
    moteCol: '#bae6fd',
    celestial: '#e0f2fe',
    silhouette: 'bluffs',
  },
  ember: {
    id: 'ember',
    skyTop: '#1c0c10', skyMid: '#3f1818', skyBot: '#6e281d',
    horizonGlow: 'rgba(251, 146, 60, 0.28)',
    farMount: '#381515', nearMount: '#281010',
    gTop: '#522921', gMid: '#3d1d17', gBot: '#220f0c',
    gridCol: 'rgba(251, 146, 60, 0.11)',
    moteCol: '#fb923c',
    celestial: '#fdba74',
    silhouette: 'peaks',
  },
  ruins: {
    id: 'ruins',
    skyTop: '#100b21', skyMid: '#241845', skyBot: '#3f2970',
    horizonGlow: 'rgba(232, 121, 249, 0.26)',
    farMount: '#221840', nearMount: '#1a1333',
    gTop: '#332952', gMid: '#261e40', gBot: '#161126',
    gridCol: 'rgba(232, 121, 249, 0.11)',
    moteCol: '#e879f9',
    celestial: '#f5d0fe',
    silhouette: 'ruins',
  },
};

function primeColor(prime) {
  const key = Object.keys(ELEMENTS).find(k => ELEMENTS[k].prime === prime);
  return key ? ELEMENTS[key].color : '#38bdf8';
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
    const spriteBaseScale = Math.max(0.68, Math.min(1.08, scale * (compact ? 1.12 : 1.04)));

    return {
      scale,
      ox,
      oy,
      viewW,
      viewH,
      compact,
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
      const allyBack = toScreen([{ x: 64, y: 92 }, { x: 78, y: 218 }, { x: 64, y: 344 }]);
      const allyFront = toScreen([{ x: 186, y: 156 }, { x: 186, y: 286 }]);
      const enemyFront = toScreen([{ x: logicalW - 186, y: 156 }, { x: logicalW - 186, y: 286 }]);
      const enemyBack = toScreen([{ x: logicalW - 64, y: 92 }, { x: logicalW - 78, y: 218 }, { x: logicalW - 64, y: 344 }]);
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
        laneTopY: oy + 58 * scale,
        laneBotY: oy + (layout.logicalH - 12) * scale,
      };
    }

    const allyBack = toScreen([{ x: 142, y: 118 }, { x: 174, y: 258 }, { x: 142, y: 398 }]);
    const allyFront = toScreen([{ x: 374, y: 188 }, { x: 374, y: 334 }]);
    const enemyFront = toScreen([{ x: logicalW - 374, y: 188 }, { x: logicalW - 374, y: 334 }]);
    const enemyBack = toScreen([{ x: logicalW - 142, y: 118 }, { x: logicalW - 174, y: 258 }, { x: logicalW - 142, y: 398 }]);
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

    const pal = BIOME_PALETTES[battle.squadDef?.biome] || BIOME_PALETTES.meadow;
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
    this._drawBackdrop(ctx, pal, viewW, viewH, time);

    // 2. Tactical lane dividers & row labels
    this._drawArenaLanes(ctx, slots, pal, this.layout);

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
    this._drawFormationPads(ctx, battle, slots, pos, validSet, previewSet, this.layout, time);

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
        this._drawFallenMarker(ctx, p, spriteBaseScale);
        continue;
      }

      const unitScale = (u.isBoss ? (shortLandscape ? 1.12 : 1.20) : 1.0) * spriteBaseScale;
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
        compact,
        shortLandscape,
        viewW,
        time,
      });
    }

    // 8. Juicy Combat VFX (Projectiles, Slashes, Rings, Reaction Bursts, Heal Sparks, Floaters)
    this._drawCombatFx(ctx, battle, pos, spriteBaseScale, time);

    // 9. Atmospheric ambient battle motes (subtle depth)
    this._drawArenaMotes(ctx, pal, viewW, viewH, time);

    // 10. Crisp Top Turn Order Timeline with Mini Portraits
    this.drawTimeline(ctx, battle, viewW, this.layout, time);

    // 11. Dramatic Event / Reaction Banner
    if (battle.banner) {
      this._drawBanner(ctx, battle.banner, viewW, this.layout);
    }

    ctx.restore();
  }

  _drawBackdrop(ctx, pal, W, H, time) {
    const horizonY = H * 0.37;

    // Full-bleed atmospheric sky gradient
    const sky = ctx.createLinearGradient(0, 0, 0, horizonY + 18);
    sky.addColorStop(0, pal.skyTop);
    sky.addColorStop(0.55, pal.skyMid);
    sky.addColorStop(1, pal.skyBot);
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, horizonY + 24);

    // Subtle upper-sky stars
    ctx.save();
    for (let i = 0; i < 24; i++) {
      const sx = ((i * 197 + 41) % 997) / 997 * W;
      const sy = ((i * 131 + 19) % 503) / 503 * (horizonY * 0.65);
      const tw = 0.25 + Math.sin(time * 2.2 + i * 1.7) * 0.25;
      ctx.fillStyle = `rgba(248, 250, 252, ${tw})`;
      ctx.beginPath();
      ctx.arc(sx, sy, (i % 3 === 0) ? 1.5 : 1.0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // Soft glowing sun / moon / celestial orb
    const celX = W * 0.72;
    const celY = horizonY * 0.44;
    const celRad = Math.min(W, H) * 0.16;
    const orbHalo = ctx.createRadialGradient(celX, celY, celRad * 0.1, celX, celY, celRad * 1.8);
    orbHalo.addColorStop(0, pal.celestial);
    orbHalo.addColorStop(0.28, pal.horizonGlow);
    orbHalo.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = orbHalo;
    ctx.beginPath();
    ctx.arc(celX, celY, celRad * 1.8, 0, Math.PI * 2);
    ctx.fill();

    // Far parallax mountain / ruin silhouette layer
    ctx.fillStyle = pal.farMount;
    ctx.beginPath();
    ctx.moveTo(0, horizonY + 8);
    const farPts = pal.silhouette === 'ruins'
      ? [[0.08, 0.23], [0.14, 0.23], [0.15, 0.30], [0.27, 0.19], [0.33, 0.19], [0.34, 0.31], [0.52, 0.22], [0.64, 0.29], [0.76, 0.17], [0.83, 0.17], [0.84, 0.28], [1.0, 0.26]]
      : pal.silhouette === 'peaks'
        ? [[0.10, 0.18], [0.24, 0.31], [0.39, 0.15], [0.54, 0.30], [0.71, 0.17], [0.86, 0.29], [1.0, 0.22]]
        : [[0.12, 0.24], [0.28, 0.31], [0.46, 0.20], [0.64, 0.30], [0.82, 0.22], [1.0, 0.29]];
    for (const [fx, fy] of farPts) ctx.lineTo(W * fx, H * fy);
    ctx.lineTo(W, horizonY + 8);
    ctx.closePath();
    ctx.fill();

    // Near parallax ridge / silhouette layer
    ctx.fillStyle = pal.nearMount;
    ctx.beginPath();
    ctx.moveTo(0, horizonY + 12);
    ctx.lineTo(W * 0.16, horizonY - H * 0.08);
    ctx.lineTo(W * 0.35, horizonY - H * 0.02);
    ctx.lineTo(W * 0.56, horizonY - H * 0.09);
    ctx.lineTo(W * 0.78, horizonY - H * 0.03);
    ctx.lineTo(W * 0.92, horizonY - H * 0.07);
    ctx.lineTo(W, horizonY);
    ctx.lineTo(W, horizonY + 14);
    ctx.closePath();
    ctx.fill();

    // Full-bleed textured ground plane
    const ground = ctx.createLinearGradient(0, horizonY, 0, H);
    ground.addColorStop(0, pal.gTop);
    ground.addColorStop(0.5, pal.gMid);
    ground.addColorStop(1, pal.gBot);
    ctx.fillStyle = ground;
    ctx.fillRect(0, horizonY, W, H - horizonY);

    // Luminous horizon mist band blending sky into ground
    const mist = ctx.createLinearGradient(0, horizonY - 26, 0, horizonY + 38);
    mist.addColorStop(0, 'rgba(0,0,0,0)');
    mist.addColorStop(0.5, pal.horizonGlow);
    mist.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = mist;
    ctx.fillRect(0, horizonY - 26, W, 64);

    // Subtle perspective ground floor grid lines for depth
    ctx.save();
    ctx.strokeStyle = pal.gridCol;
    ctx.lineWidth = 1;
    // Horizontal depth lines (exponentially spaced toward horizon)
    for (let i = 1; i <= 6; i++) {
      const k = Math.pow(i / 6, 1.55);
      const y = horizonY + k * (H - horizonY);
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(W, y);
      ctx.stroke();
    }
    // Radiating perspective lines from horizon vanishing point
    const vpX = W / 2;
    const vpY = horizonY - H * 0.14;
    for (let i = -5; i <= 5; i++) {
      const botX = W / 2 + i * (W * 0.14);
      const t = (horizonY - vpY) / (H - vpY);
      const topX = vpX + (botX - vpX) * t;
      ctx.beginPath();
      ctx.moveTo(topX, horizonY);
      ctx.lineTo(botX, H);
      ctx.stroke();
    }

    // Subtle biome-specific ground details (grass tufts, pebbles, scorch cracks, faint runes)
    const groundH = Math.max(40, H - horizonY);
    for (let i = 0; i < 18; i++) {
      const u = ((i * 67 + 13) % 97) / 97;
      const v = ((i * 43 + 19) % 89) / 89;
      const gx = (0.04 + u * 0.92) * W;
      const gy = horizonY + (0.14 + v * 0.80) * groundH;
      const depthS = 0.65 + v * 0.65;

      if (pal.id === 'meadow' || pal.id === 'gale') {
        const sway = Math.sin(time * (pal.id === 'gale' ? 4.2 : 2.1) + i * 1.7) * (pal.id === 'gale' ? 3.2 : 1.6);
        ctx.strokeStyle = pal.id === 'gale' ? 'rgba(94, 234, 212, 0.24)' : 'rgba(134, 239, 172, 0.24)';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(gx - 3 * depthS, gy);
        ctx.quadraticCurveTo(gx - 3 * depthS + sway, gy - 4 * depthS, gx - 4 * depthS + sway, gy - 7 * depthS);
        ctx.moveTo(gx, gy);
        ctx.quadraticCurveTo(gx + sway, gy - 5 * depthS, gx + 1 * depthS + sway, gy - 8 * depthS);
        ctx.moveTo(gx + 3 * depthS, gy);
        ctx.quadraticCurveTo(gx + 3 * depthS + sway, gy - 3.5 * depthS, gx + 5 * depthS + sway, gy - 6 * depthS);
        ctx.stroke();
        if (pal.id === 'meadow' && i % 4 === 0) {
          ctx.fillStyle = i % 8 === 0 ? 'rgba(254, 240, 138, 0.45)' : 'rgba(251, 207, 232, 0.42)';
          ctx.beginPath();
          ctx.arc(gx + 2, gy - 2, 1.5 * depthS, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (pal.id === 'quarry' || pal.id === 'river') {
        ctx.fillStyle = pal.id === 'river' ? 'rgba(125, 211, 252, 0.16)' : 'rgba(168, 162, 158, 0.22)';
        ctx.beginPath();
        ctx.ellipse(gx, gy, (i % 3 === 0 ? 7 : 4.2) * depthS, (i % 3 === 0 ? 3.2 : 2.1) * depthS, (i % 5) * 0.3, 0, Math.PI * 2);
        ctx.fill();
        if (pal.id === 'quarry' && i % 3 === 0) {
          ctx.strokeStyle = 'rgba(28, 25, 23, 0.35)';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(gx - 8 * depthS, gy + 2);
          ctx.lineTo(gx - 1 * depthS, gy - 1);
          ctx.lineTo(gx + 7 * depthS, gy + 3);
          ctx.stroke();
        }
      } else if (pal.id === 'ember') {
        const glow = 0.45 + Math.sin(time * 2.8 + i) * 0.3;
        ctx.strokeStyle = `rgba(251, 146, 60, ${0.30 * glow})`;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(gx - 10 * depthS, gy + 2);
        ctx.lineTo(gx - 1 * depthS, gy - 2);
        ctx.lineTo(gx + 9 * depthS, gy + 1);
        ctx.stroke();
        ctx.strokeStyle = `rgba(254, 240, 138, ${0.28 * glow})`;
        ctx.lineWidth = 0.8;
        ctx.stroke();
      } else if (pal.id === 'ruins') {
        const rg = 0.45 + Math.sin(time * 2.0 + i * 1.3) * 0.25;
        ctx.strokeStyle = `rgba(216, 180, 254, ${0.22 * rg})`;
        ctx.lineWidth = 1;
        ctx.beginPath();
        if (i % 2 === 0) {
          ctx.moveTo(gx, gy - 5 * depthS);
          ctx.lineTo(gx + 8 * depthS, gy);
          ctx.lineTo(gx, gy + 5 * depthS);
          ctx.lineTo(gx - 8 * depthS, gy);
          ctx.closePath();
        } else {
          ctx.ellipse(gx, gy, 7 * depthS, 3.6 * depthS, 0, 0, Math.PI * 2);
        }
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  _drawArenaLanes(ctx, slots, pal, layout) {
    const { scale, compact, shortLandscape, viewH } = layout;
    const topY = slots.laneTopY;
    const botY = slots.laneBotY;
    const div = slots.dividers;
    const useShortLabels = compact || shortLandscape;

    ctx.save();
    // Subtle center arena line
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
    ctx.setLineDash([6, 6]);
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(div.center, topY);
    ctx.lineTo(div.center, botY);
    ctx.stroke();

    // Ally & Enemy Front/Back row dividers
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
    ctx.beginPath();
    ctx.moveTo(div.allyMid, topY + 10 * scale);
    ctx.lineTo(div.allyMid, botY);
    ctx.moveTo(div.enemyMid, topY + 10 * scale);
    ctx.lineTo(div.enemyMid, botY);
    ctx.stroke();
    ctx.setLineDash([]);

    // Clean row labels tucked neatly near bottom
    const labelY = shortLandscape ? viewH - 5 : Math.min(viewH - 7, botY + 10);
    ctx.fillStyle = 'rgba(226, 232, 240, 0.44)';
    ctx.font = useShortLabels ? '800 8.5px system-ui, sans-serif' : '800 10.5px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(useShortLabels ? 'BACK' : 'ALLY BACK (3)', slots.labelXs.allyBack, labelY);
    ctx.fillText(useShortLabels ? 'FRONT' : 'ALLY FRONT (2)', slots.labelXs.allyFront, labelY);
    ctx.fillText(useShortLabels ? 'FRONT' : 'ENEMY FRONT (2)', slots.labelXs.enemyFront, labelY);
    ctx.fillText(useShortLabels ? 'BACK' : 'ENEMY BACK (3)', slots.labelXs.enemyBack, labelY);
    ctx.restore();
  }

  _drawFormationPads(ctx, battle, slots, pos, validSet, previewSet, layout, time) {
    const { spriteBaseScale, compact, shortLandscape } = layout;
    const s = spriteBaseScale;
    const padRx = (shortLandscape ? 26 : compact ? 25 : 33) * s;
    const padRy = (shortLandscape ? 9.5 : compact ? 9.5 : 12) * s;
    const padOffsetY = (shortLandscape ? 19 : compact ? 19 : 22) * s;

    const drawPad = (sx, sy, isAlly) => {
      ctx.save();
      ctx.fillStyle = isAlly ? 'rgba(56, 189, 248, 0.08)' : 'rgba(244, 63, 94, 0.08)';
      ctx.beginPath();
      ctx.ellipse(sx, sy + padOffsetY, padRx, padRy, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = isAlly ? 'rgba(125, 211, 252, 0.24)' : 'rgba(251, 113, 133, 0.22)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.ellipse(sx, sy + padOffsetY, padRx, padRy, 0, 0, Math.PI * 2);
      ctx.stroke();

      // Inner tactical rune circle
      ctx.strokeStyle = isAlly ? 'rgba(125, 211, 252, 0.14)' : 'rgba(251, 113, 133, 0.13)';
      ctx.lineWidth = 0.9;
      ctx.beginPath();
      ctx.ellipse(sx, sy + padOffsetY, padRx * 0.62, padRy * 0.62, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    };

    // ONLY draw pads for occupied, living units (hides unused empty slots!)
    for (const u of battle.allies) {
      if (u.hp <= 0) continue;
      const p = pos[u.uid];
      if (p) drawPad(p.baseX, p.baseY, true);
    }
    for (const u of battle.enemies) {
      if (u.hp <= 0) continue;
      const p = pos[u.uid];
      if (p) drawPad(p.baseX, p.baseY, false);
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
      ctx.strokeStyle = `${arcColor}44`;
      ctx.lineWidth = 6 * s;
      ctx.beginPath();
      ctx.moveTo(src.x, src.y - 8 * s);
      ctx.quadraticCurveTo(midX, arcLift, dst.x, dst.y - 8 * s);
      ctx.stroke();

      // Animated marching dashed core
      ctx.strokeStyle = arcColor;
      ctx.lineWidth = 2.4 * s;
      ctx.setLineDash([8, 6]);
      ctx.lineDashOffset = -time * 42;
      ctx.beginPath();
      ctx.moveTo(src.x, src.y - 8 * s);
      ctx.quadraticCurveTo(midX, arcLift, dst.x, dst.y - 8 * s);
      ctx.stroke();
      ctx.setLineDash([]);

      // Target lock reticle pulse
      const lockR = (10 + Math.sin(time * 8) * 2.5) * s;
      ctx.strokeStyle = '#fef08a';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(dst.x, dst.y - 8 * s, lockR, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.restore();
  }

  _drawActiveSpotlight(ctx, p, unit, layout, time) {
    const { spriteBaseScale, compact, shortLandscape } = layout;
    const s = spriteBaseScale;
    const beamTop = Math.max(shortLandscape ? 34 : 46, p.y - (shortLandscape ? 120 : 180) * s);
    const footY = p.y + (shortLandscape ? 20 : compact ? 19 : 22) * s;
    const topW = 13 * s;
    const botW = 32 * s;

    ctx.save();
    // Volumetric soft spotlight cone
    const beamG = ctx.createLinearGradient(p.x, beamTop, p.x, footY);
    beamG.addColorStop(0, 'rgba(250, 204, 21, 0)');
    beamG.addColorStop(0.65, 'rgba(250, 204, 21, 0.10)');
    beamG.addColorStop(1, 'rgba(250, 204, 21, 0.24)');
    ctx.fillStyle = beamG;
    ctx.beginPath();
    ctx.moveTo(p.x - topW, beamTop);
    ctx.lineTo(p.x + topW, beamTop);
    ctx.lineTo(p.x + botW, footY);
    ctx.lineTo(p.x - botW, footY);
    ctx.closePath();
    ctx.fill();

    // Pulsing gold ground ring
    const pulse = 0.75 + Math.sin(time * 4.8) * 0.25;
    ctx.strokeStyle = `rgba(250, 204, 21, ${0.88 * pulse})`;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.ellipse(p.x, footY, 31 * s, 11 * s, 0, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = `rgba(254, 240, 138, ${0.42 * pulse})`;
    ctx.lineWidth = 1.2;
    ctx.setLineDash([5, 5]);
    ctx.lineDashOffset = -time * 18;
    ctx.beginPath();
    ctx.ellipse(p.x, footY, 37 * s, 13.4 * s, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
  }

  _drawFallenMarker(ctx, p, scale) {
    ctx.save();
    ctx.fillStyle = 'rgba(15, 23, 42, 0.42)';
    ctx.beginPath();
    ctx.ellipse(p.x, p.y + 18 * scale, 20 * scale, 7 * scale, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.28)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = 'rgba(148, 163, 184, 0.52)';
    ctx.font = `800 ${Math.max(8, Math.round(9.5 * scale))}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillText('KO', p.x, p.y + 21 * scale);
    ctx.restore();
  }

  _drawUnit(ctx, u, p, s, opts) {
    const { isActive, isValid, isPreview, isPicking, sk, compact, shortLandscape, viewW, time } = opts;
    const footY = p.y + (shortLandscape ? 20 : 22) * s;
    const elColor = ELEMENTS[u.element]?.color || '#cbd5e1';

    // Unmistakably bright Targetable / Preview Rings
    if (isPreview) {
      ctx.save();
      const pulse = 0.8 + Math.sin(time * 9) * 0.2;
      ctx.fillStyle = 'rgba(250, 204, 21, 0.20)';
      ctx.beginPath();
      ctx.ellipse(p.x, footY, 34 * s, 12.5 * s, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = `rgba(250, 204, 21, ${pulse})`;
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.restore();
    } else if (isValid) {
      ctx.save();
      const pulse = 0.68 + Math.sin(time * 5.2) * 0.27;
      ctx.fillStyle = 'rgba(250, 204, 21, 0.12)';
      ctx.beginPath();
      ctx.ellipse(p.x, footY, 30 * s, 11 * s, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = `rgba(250, 204, 21, ${pulse})`;
      ctx.lineWidth = 2.4;
      ctx.stroke();
      ctx.restore();
    }

    // Charging Boss crackling warning aura
    if (u.charging) {
      ctx.save();
      const cp = 0.65 + Math.sin(time * 11) * 0.35;
      const cg = ctx.createRadialGradient(p.x, p.y, 4, p.x, p.y, 38 * s);
      cg.addColorStop(0, `rgba(239, 68, 68, ${0.42 * cp})`);
      cg.addColorStop(0.6, `rgba(250, 204, 21, ${0.18 * cp})`);
      cg.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = cg;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 38 * s, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Character Sprite via sprites.js!
    drawCharacterBody(ctx, p.x, p.y, u, s, u.side === 'ally', time, {
      active: isActive,
      preview: isPreview,
      hitFlash: u.hitFlash || 0,
      charging: !!u.charging,
    });

    // === SLEEK 2-ROW UNIT PLATE (Row 1: Dot + Name left & HP/Shield right; Row 2: Full-width HP + Cyan Shield bar) ===
    const tight = compact || shortLandscape;
    const bw = shortLandscape ? 74 : compact ? 66 : 104;
    const padX = tight ? 4 : 5;
    const plateW = bw + padX * 2;
    const plateH = tight ? 23 : 26;
    const rawPlateX = p.x - plateW / 2;
    const plateX = viewW ? Math.max(4, Math.min(viewW - plateW - 4, rawPlateX)) : rawPlateX;
    const bx = plateX + padX;
    const headLift = shortLandscape ? 27 * s + 1 : compact ? 33 * s : 38 * s;
    const plateY = p.y - headLift - plateH;

    ctx.save();
    // Frosted dark glass plate
    ctx.fillStyle = 'rgba(10, 17, 32, 0.90)';
    ctx.beginPath();
    ctx.roundRect(plateX, plateY, plateW, plateH, 6);
    ctx.fill();
    ctx.strokeStyle = isPreview ? '#facc15' : isActive ? 'rgba(250, 204, 21, 0.78)' : 'rgba(148, 163, 184, 0.28)';
    ctx.lineWidth = isPreview || isActive ? 1.5 : 1;
    ctx.stroke();

    // Row 1: Element dot (left) + Unit Name (left) + Exact HP/Shield readout (right)
    const row1Baseline = plateY + (tight ? 9.5 : 11);
    const dotR = tight ? 2.5 : 3.2;
    const dotX = bx + dotR;
    ctx.fillStyle = elColor;
    ctx.beginPath();
    ctx.arc(dotX, row1Baseline - 2.8, dotR, 0, Math.PI * 2);
    ctx.fill();

    // Right-aligned HP & Shield readout (always visible on Desktop, Portrait, AND Short Landscape!)
    const hpTxt = u.shield > 0 ? `${u.hp}+${u.shield}` : `${u.hp}/${u.maxHp}`;
    ctx.font = tight ? '700 7.5px ui-monospace, SFMono-Regular, system-ui, sans-serif' : '700 8.5px ui-monospace, SFMono-Regular, system-ui, sans-serif';
    const hpW = ctx.measureText(hpTxt).width;
    ctx.fillStyle = u.shield > 0 ? '#7dd3fc' : 'rgba(226, 232, 240, 0.88)';
    ctx.textAlign = 'right';
    ctx.fillText(hpTxt, bx + bw, row1Baseline);

    // Left-aligned Unit Name trimmed cleanly so it NEVER touches HP text
    const nameX = dotX + dotR + 3.5;
    const maxNameW = Math.max(18, bw - (nameX - bx) - hpW - 4);
    ctx.fillStyle = '#f8fafc';
    ctx.font = tight ? '700 8px system-ui, sans-serif' : '700 9.5px system-ui, sans-serif';
    ctx.textAlign = 'left';
    let dispName = u.name;
    if (ctx.measureText(dispName).width > maxNameW) {
      while (dispName.length > 2 && ctx.measureText(`${dispName}…`).width > maxNameW) {
        dispName = dispName.slice(0, -1);
      }
      dispName = `${dispName.trim()}…`;
    }
    ctx.fillText(dispName, nameX, row1Baseline);

    // Row 2: Full-width HP Bar + White Damage Trail + Cyan Shield Bar (zero text overlap!)
    const barY = plateY + (tight ? 14 : 16);
    const barH = tight ? 5.5 : 6;
    ctx.fillStyle = '#1e293b';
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
    ctx.fillStyle = hpRatio > 0.48 ? '#22c55e' : hpRatio > 0.24 ? '#f59e0b' : '#ef4444';
    if (hpRatio > 0) {
      ctx.beginPath();
      ctx.roundRect(bx, barY, Math.max(3, bw * hpRatio), barH, 3);
      ctx.fill();
    }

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

    // Subtle tier stars dot indicator on top-left corner of plate when Tier > 1
    if (u.tier > 1) {
      ctx.fillStyle = '#fde047';
      ctx.font = tight ? '800 7px system-ui, sans-serif' : '800 7.5px system-ui, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(`★${u.tier}`, plateX + 2, plateY - 2);
    }

    // === FLOATING TACTICAL CALLOUT BADGES (WEAK / RESIST / REACTION / BREAK!) ===
    if (isPicking && (isValid || isPreview) && sk && u.side === 'enemy' && sk.power > 0) {
      const mult = getElementMultiplier(sk.element, u.element);
      const rx = resolveReaction(u.prime, sk.element);
      let callout = null;
      let col = '#facc15';

      if (u.charging && (mult > 1.0 || rx)) {
        callout = '⚡ BREAK!';
        col = '#38bdf8';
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
        const emphasized = isPreview;
        ctx.font = emphasized
          ? (tight ? '900 8px system-ui, sans-serif' : '900 10px system-ui, sans-serif')
          : (tight ? '800 7px system-ui, sans-serif' : '800 9px system-ui, sans-serif');
        const tw = ctx.measureText(callout).width + (emphasized ? 14 : 10);
        const bh = tight ? (emphasized ? 14 : 12.5) : (emphasized ? 17 : 14.5);
        const bob = emphasized ? Math.sin(time * 8) * 1.5 : 0;
        const cy = plateY - bh - (shortLandscape ? 3 : 5) + bob;
        const badgeCenterX = plateX + plateW / 2;

        ctx.fillStyle = emphasized ? 'rgba(10, 17, 32, 0.96)' : 'rgba(10, 17, 32, 0.88)';
        ctx.beginPath();
        ctx.roundRect(badgeCenterX - tw / 2, cy, tw, bh, 999);
        ctx.fill();
        ctx.strokeStyle = col;
        ctx.lineWidth = emphasized ? 1.8 : 1.1;
        ctx.stroke();

        ctx.fillStyle = col;
        ctx.textAlign = 'center';
        ctx.fillText(callout, badgeCenterX, cy + bh - (tight ? 3.5 : 4.5));
      }
    }

    // === MINI STATUS CHIPS & GLOWING PRIME BADGE BELOW UNIT ===
    const chips = [];
    if (u.charging) chips.push({ txt: 'CHARGING!', col: '#ef4444', glow: true });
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
      const cy = footY + (shortLandscape ? 3 : 5);
      const ch = tight ? 11.5 : 14.5;

      shown.forEach((chip, ci) => {
        const w = widths[ci];
        if (chip.glow) {
          const gp = 0.5 + Math.sin(time * 6 + ci) * 0.35;
          ctx.fillStyle = 'rgba(10, 17, 32, 0.92)';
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
          ctx.fillStyle = '#0f172a';
        }
        ctx.textAlign = 'center';
        ctx.fillText(chip.txt, cx + w / 2, cy + ch - (tight ? 2.8 : 3.6));
        cx += w + gap;
      });
    }

    ctx.restore();
  }

  _drawCombatFx(ctx, battle, pos, s, time) {
    for (const fx of battle.fx) {
      const k = Math.max(0, Math.min(1, fx.dur > 0 ? fx.t / fx.dur : 0));
      const col = fx.color || '#facc15';
      const targetPos = pos[fx.uid || fx.toUid || fx.targetUid];

      if (fx.type === 'projectile') {
        const a = pos[fx.fromUid];
        const b = pos[fx.toUid];
        if (!a || !b) continue;
        const arcH = 38 * s;
        const ptAt = (t) => ({
          x: a.x + (b.x - a.x) * t,
          y: a.y + (b.y - a.y) * t - Math.sin(t * Math.PI) * arcH,
        });
        const cur = ptAt(k);
        const tail = ptAt(Math.max(0, k - 0.22));

        ctx.save();
        // Tapered luminous comet tail
        const grad = ctx.createLinearGradient(tail.x, tail.y, cur.x, cur.y);
        grad.addColorStop(0, 'rgba(255,255,255,0)');
        grad.addColorStop(0.6, `${col}99`);
        grad.addColorStop(1, col);
        ctx.strokeStyle = grad;
        ctx.lineWidth = 9 * s;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(tail.x, tail.y);
        ctx.lineTo(cur.x, cur.y);
        ctx.stroke();

        // Outer halo + hot white core
        const halo = ctx.createRadialGradient(cur.x, cur.y, 1, cur.x, cur.y, 18 * s);
        halo.addColorStop(0, '#ffffff');
        halo.addColorStop(0.35, col);
        halo.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = halo;
        ctx.beginPath();
        ctx.arc(cur.x, cur.y, 18 * s, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      } else if (fx.type === 'slash' && targetPos) {
        ctx.save();
        ctx.translate(targetPos.x, targetPos.y - 4 * s);
        ctx.rotate(fx.angle ?? -0.65);
        ctx.globalAlpha = Math.max(0, 1 - Math.pow(k, 1.5));
        const sweep = (26 + k * 28) * s;
        ctx.strokeStyle = col;
        ctx.lineWidth = (7 - k * 5) * s;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.arc(0, 0, sweep, -0.95, 0.95);
        ctx.stroke();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = (2.8 - k * 2) * s;
        ctx.beginPath();
        ctx.arc(0, 0, sweep * 0.96, -0.75, 0.75);
        ctx.stroke();
        ctx.restore();
      } else if (fx.type === 'ring' && targetPos) {
        ctx.save();
        const maxR = (fx.radius || 46) * s;
        const r = 8 * s + k * maxR;
        ctx.globalAlpha = Math.max(0, 1 - k);
        ctx.strokeStyle = col;
        ctx.lineWidth = (4 - k * 3) * s;
        ctx.beginPath();
        ctx.ellipse(targetPos.x, targetPos.y + 12 * s, r, r * 0.42, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      } else if (fx.type === 'reaction_burst' && targetPos) {
        ctx.save();
        ctx.translate(targetPos.x, targetPos.y - 4 * s);
        const alpha = Math.max(0, 1 - Math.pow(k, 1.4));
        ctx.globalAlpha = alpha;

        // Expanding double shockwave rings
        const r1 = (12 + k * 64) * s;
        const r2 = (6 + k * 42) * s;
        ctx.strokeStyle = col;
        ctx.lineWidth = (4.5 - k * 3.5) * s;
        ctx.beginPath();
        ctx.arc(0, 0, r1, 0, Math.PI * 2);
        ctx.stroke();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = (2.5 - k * 2) * s;
        ctx.beginPath();
        ctx.arc(0, 0, r2, 0, Math.PI * 2);
        ctx.stroke();

        // 8 Burst energy rays + flying sparks
        for (let i = 0; i < 8; i++) {
          const a = (i * Math.PI) / 4 + k * 0.35;
          const inner = (8 + k * 18) * s;
          const outer = (20 + k * 54) * s;
          ctx.strokeStyle = i % 2 === 0 ? col : '#fef08a';
          ctx.lineWidth = (3 - k * 2) * s;
          ctx.beginPath();
          ctx.moveTo(Math.cos(a) * inner, Math.sin(a) * inner);
          ctx.lineTo(Math.cos(a) * outer, Math.sin(a) * outer);
          ctx.stroke();
        }
        ctx.restore();
      } else if (fx.type === 'heal_spark' && targetPos) {
        ctx.save();
        const alpha = Math.max(0, 1 - Math.pow(k, 1.6));
        ctx.globalAlpha = alpha;
        // Soft rising luminous column
        const colG = ctx.createLinearGradient(targetPos.x, targetPos.y + 20 * s, targetPos.x, targetPos.y - 44 * s);
        colG.addColorStop(0, `${col}55`);
        colG.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = colG;
        ctx.fillRect(targetPos.x - 18 * s, targetPos.y - 44 * s, 36 * s, 64 * s);

        // Rising sparkle crosses
        for (let i = 0; i < 6; i++) {
          const sx = targetPos.x + Math.sin(i * 2.1 + k * 4) * 20 * s;
          const sy = targetPos.y + 14 * s - (k * 48 + i * 7) * s;
          ctx.fillStyle = i % 2 === 0 ? col : '#ffffff';
          ctx.beginPath();
          ctx.arc(sx, sy, (2.6 - k * 1.2) * s, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }
    }

    // Floating Damage / Heal / Reaction Typography (drawn last so always crisp & readable!)
    for (const fx of battle.fx) {
      if (fx.type !== 'floater') continue;
      const p = pos[fx.uid];
      if (!p) continue;
      const k = Math.max(0, Math.min(1, fx.dur > 0 ? fx.t / fx.dur : 0));
      // Snappy pop-in overshoot scale in first 16% of lifetime
      const pop = k < 0.16 ? 0.65 + (k / 0.16) * 0.70 : k < 0.30 ? 1.35 - ((k - 0.16) / 0.14) * 0.35 : 1.0;
      const rise = (1 - Math.pow(1 - k, 2.2)) * 46 * s;
      const fxX = p.x + (fx.ox || 0) * s;
      const fxY = p.y - 44 * s - rise;

      ctx.save();
      ctx.translate(fxX, fxY);
      ctx.scale(pop, pop);
      ctx.globalAlpha = Math.max(0, k > 0.72 ? 1 - (k - 0.72) / 0.28 : 1);
      const fontSize = Math.round((fx.big ? 18 : 14.5) * Math.max(0.82, s));
      ctx.font = `900 ${fontSize}px system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.lineJoin = 'round';
      ctx.strokeStyle = 'rgba(8, 13, 26, 0.94)';
      ctx.lineWidth = fx.big ? 4.5 : 3.5;
      ctx.strokeText(fx.text, 0, 0);
      ctx.fillStyle = fx.color || '#ffffff';
      ctx.fillText(fx.text, 0, 0);
      ctx.restore();
    }
  }

  _drawArenaMotes(ctx, pal, W, H, time) {
    ctx.save();
    for (let i = 0; i < 16; i++) {
      const u = ((i * 73 + 17) % 100) / 100;
      const v = ((i * 41 + 29) % 100) / 100;
      const x = (u * W + Math.sin(time * 0.7 + i) * 24 + W) % W;
      const y = ((v * H - time * 14 * (0.6 + (i % 3) * 0.25)) % H + H) % H;
      const alpha = 0.16 + Math.sin(time * 2.8 + i * 1.3) * 0.12;
      ctx.fillStyle = pal.moteCol;
      ctx.globalAlpha = Math.max(0.04, alpha);
      ctx.beginPath();
      ctx.arc(x, y, 1.8 + (i % 2), 0, Math.PI * 2);
      ctx.fill();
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
    ctx.strokeStyle = '#0f172a';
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
    const headerW = showHeader ? 70 : 0;

    ctx.save();

    // Measure active unit's clean full name pill (no mid-word chop!)
    const activeUnit = queue[0];
    const nameFont = shortLandscape ? '800 9.5px system-ui, sans-serif' : compact ? '800 10px system-ui, sans-serif' : '800 11px system-ui, sans-serif';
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

    // Frosted dark glass pill container
    ctx.fillStyle = 'rgba(10, 17, 32, 0.88)';
    ctx.beginPath();
    ctx.roundRect(startX, barY, barW, barH, shortLandscape ? 10 : 12);
    ctx.fill();
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.32)';
    ctx.lineWidth = 1.1;
    ctx.stroke();

    if (showHeader) {
      ctx.fillStyle = '#94a3b8';
      ctx.font = '800 9px system-ui, sans-serif';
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
        const glow = 0.68 + Math.sin(time * 5.2) * 0.32;
        const activeRingCol = isAlly ? '#34d399' : '#facc15';

        // Active unit expanded pill (portrait + clean full name!)
        ctx.fillStyle = isAlly ? 'rgba(16, 42, 62, 0.94)' : 'rgba(54, 18, 30, 0.94)';
        ctx.beginPath();
        ctx.roundRect(curX - 1, slotY - 1, activeChipW + 2, avatarSize + 2, avatarRadius + 2);
        ctx.fill();
        ctx.strokeStyle = activeRingCol;
        ctx.globalAlpha = 0.70 + glow * 0.30;
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.globalAlpha = 1;

        // Mini portrait inside glowing gold/emerald ring
        this._drawTimelineAvatar(ctx, u, curX, slotY, avatarSize, avatarRadius);
        ctx.strokeStyle = `rgba(250, 204, 21, ${glow})`;
        ctx.lineWidth = 1.8;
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
        ctx.lineWidth = 1.6;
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
    ctx.font = tight ? '800 10.5px system-ui, sans-serif' : '800 13px system-ui, sans-serif';
    const tw = ctx.measureText(b.text).width;
    const bw = Math.min(W - 24, tw + 36);
    const bh = shortLandscape ? 22 : compact ? 26 : 30;
    const bx = (W - bw) / 2;
    const by = shortLandscape ? 38 : compact ? 50 : 58;

    // Dark frosted glass pill
    ctx.fillStyle = 'rgba(10, 17, 32, 0.94)';
    ctx.beginPath();
    ctx.roundRect(bx, by, bw, bh, 999);
    ctx.fill();

    // Colored accent bar + glowing border
    ctx.strokeStyle = b.color || '#facc15';
    ctx.lineWidth = 1.6;
    ctx.stroke();

    ctx.fillStyle = b.color || '#facc15';
    ctx.beginPath();
    ctx.roundRect(bx + 7, by + 5, 4, bh - 10, 3);
    ctx.fill();

    ctx.fillStyle = '#f8fafc';
    ctx.textAlign = 'center';
    ctx.fillText(b.text, W / 2 + 3, by + bh / 2 + 3.8, bw - 28);
    ctx.restore();
  }
}
