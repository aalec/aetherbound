import { CHAR_BY_ID } from '../data/characters.js';
import { ELEMENTS } from '../data/elements.js';
import { MATERIALS } from '../data/items.js';
import { QUESTS } from '../data/quests.js';
import { BIOMES, BRONZE_CACHES, CHESTS, ENEMY_SQUADS, MATERIAL_NODES, PROPS, TOWN, WORLD_H, WORLD_W } from '../data/world.js';
import { GOLD, GOLD_LT, INK, SERIF, TAU, flame, glow, light, makeCanvas, pixelScale, rgba, rng, starD } from './artkit.js';
import { drawCharacterBody } from './sprites.js';
import { getQuestProgress } from './state.js';
import {
  COTTAGES, DECOR, RUNES, TOWN_R, bridgeSprites, campSprite, chestSprite, cottageSprite, fountainSprite, gateTowerSprite,
  nodeSprite, pillarSprite, put, rockSprite, shadow, sprite, stallSprite, townFrontSprite, townGroundSprite, treeSprites,
} from './worldProps.js';
import { RIVER, biomeIdAt, drawTerrain, isOpenGround, riverShape, surfacePattern, terrainField } from './worldTerrain.js';

const TIER_COLORS = {
  1: '#5fdc8a',
  2: '#4cc4ff',
  3: '#ffab3d',
  4: '#c98bff',
  5: '#ffd84a',
};

const PANEL = 'rgba(15, 23, 42, 0.88)';
const UI_FONT = '-apple-system, BlinkMacSystemFont, "Segoe UI", system-ui, sans-serif';

const AMBIENT = {
  meadow: { colors: ['#ffc3d8', '#fff0a8', '#ffffff'], mode: 'petal' },
  quarry: { colors: ['#ffe9c0', '#e8d2a8'], mode: 'dust' },
  gale: { colors: ['#e4ffe9', '#b8f0d0'], mode: 'wind' },
  river: { colors: ['#d5f7ff', '#a8ecff'], mode: 'dust' },
  ember: { colors: ['#ff7a2a', '#ffc04a'], mode: 'ember' },
  ruins: { colors: ['#ff9df0', '#8fe6ff', '#ffe9a0'], mode: 'prism' },
};

function inferEnemyShape(u) {
  if (u.shape) return u.shape;
  if (u.element === 'earth') return 'bulwark';
  if (u.element === 'fire') return 'flame';
  if (u.element === 'wind') return 'winged';
  if (u.element === 'prism') return 'prism';
  if (u.element === 'aether') return 'aether';
  return u.row === 'front' ? 'lancer' : 'mystic';
}

/** Walk-through scenery scattered by biome, kept clear of everything interactive. */
function buildDecor() {
  const r = rng(60317);
  const out = [];
  const busy = [
    ...PROPS.filter(p => p.r).map(p => [p.x, p.y, p.r + 44]),
    ...MATERIAL_NODES.map(n => [n.x, n.y, 58]),
    ...BRONZE_CACHES.map(b => [b.x, b.y, 52]),
    ...CHESTS.map(n => [n.x, n.y, 58]),
    ...ENEMY_SQUADS.map(n => [n.x, n.y, 128]),
    [TOWN.x, TOWN.y, TOWN.radius + 46],
    [706, 814, 60],
  ];
  const kinds = {
    meadow: ['bush', 'bush', 'stump', 'bush'],
    quarry: ['pine', 'pine', 'stump'],
    gale: ['pine', 'pine', 'bush'],
    river: ['bush', 'pine', 'bush'],
    ember: ['dead', 'basalt', 'basalt', 'dead'],
    ruins: ['column', 'crystal', 'column', 'crystal'],
  };
  for (let i = 0; i < 1500 && out.length < 150; i++) {
    const x = 30 + r() * (WORLD_W - 60);
    const y = 60 + r() * (WORLD_H - 80);
    const pick = r();
    const v = r() < 0.5 ? 0 : 1;
    if (!isOpenGround(x, y, 24)) continue;
    if (busy.some(([bx, by, br]) => Math.hypot(x - bx, y - by) < br)) continue;
    if (out.some(d => Math.hypot(d.x - x, d.y - y) < 62)) continue;
    const biome = biomeIdAt(x, y);
    const list = kinds[biome];
    const kind = list[(pick * list.length) | 0];
    out.push({ x, y, kind, v: kind === 'bush' ? (biome === 'meadow' ? v : 2) : v });
  }
  return out;
}

export class WorldRenderer {
  constructor() {
    this.camX = 0;
    this.camY = 0;
    this.camInitialized = false;
    this.lastTime = 0;
    this.lastPx = null;
    this.lastPy = null;

    // Breadcrumb trail for trailing RPG squad companions
    this.trail = [];
    // Footstep dust puffs
    this.dustPuffs = [];
    this.dustCooldown = 0;
    this._labels = [];

    this._decor = null;
    this._ambientSeeds = this._buildAmbientSeeds();
    this._vignette = null;
    this._minimapArt = null;
  }

  _buildAmbientSeeds() {
    const r = rng(42913);
    return Array.from({ length: 46 }, () => ({ u: r(), v: r(), speed: 0.45 + r() * 0.85, size: 1.4 + r() * 2, phase: r() * TAU }));
  }

  getBiomeAt(x, y) {
    for (let i = BIOMES.length - 1; i >= 0; i--) {
      const b = BIOMES[i];
      if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) return b;
    }
    return BIOMES[0];
  }

  screenToWorld(sx, sy, viewW, viewH) {
    return {
      x: sx + this.camX,
      y: sy + this.camY,
    };
  }

  _updateTrailAndDust(state, dt, moveMeta) {
    const px = state.player.x;
    const py = state.player.y;
    const facing = state.player.facing >= 0 ? 1 : -1;

    const jumped = this.lastPx === null || Math.hypot(px - this.lastPx, py - this.lastPy) > 200;
    const movedDist = this.lastPx === null ? 0 : Math.hypot(px - this.lastPx, py - this.lastPy);
    const isMoving = moveMeta.isMoving !== undefined ? !!moveMeta.isMoving : movedDist > 0.35;

    if (jumped) {
      this.trail = [];
      for (let i = 0; i < 36; i++) {
        this.trail.push({ x: px - facing * i * 3.5, y: py, facing });
      }
    } else if (movedDist > 2.2) {
      this.trail.unshift({ x: px, y: py, facing });
      if (this.trail.length > 96) this.trail.length = 96;
    }

    // Spawn soft footstep dust puffs while moving
    this.dustCooldown -= dt;
    if (isMoving && this.dustCooldown <= 0) {
      this.dustCooldown = 0.13;
      const biome = this.getBiomeAt(px, py);
      const puffCol = biome.id === 'ember' ? 'rgba(251, 146, 60, 0.45)'
        : biome.id === 'ruins' ? 'rgba(192, 132, 252, 0.38)'
        : biome.id === 'river' ? 'rgba(186, 230, 253, 0.42)'
        : 'rgba(226, 232, 240, 0.38)';
      this.dustPuffs.push({
        x: px - facing * 5 + (Math.random() - 0.5) * 8,
        y: py + 15 + (Math.random() - 0.5) * 4,
        vx: -facing * (8 + Math.random() * 12) + (Math.random() - 0.5) * 8,
        vy: -10 - Math.random() * 10,
        r: 3.5 + Math.random() * 2.5,
        t: 0,
        dur: 0.42 + Math.random() * 0.16,
        color: puffCol,
      });
      if (this.dustPuffs.length > 26) this.dustPuffs.shift();
    }

    for (let i = this.dustPuffs.length - 1; i >= 0; i--) {
      const p = this.dustPuffs[i];
      p.t += dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.r += dt * 7;
      if (p.t >= p.dur) this.dustPuffs.splice(i, 1);
    }

    this.lastPx = px;
    this.lastPy = py;
    return { isMoving, jumped };
  }

  _sampleTrailAtDistance(targetDist, fallbackX, fallbackY, fallbackFacing) {
    if (!this.trail.length) return { x: fallbackX, y: fallbackY, facing: fallbackFacing };
    let acc = 0;
    for (let i = 1; i < this.trail.length; i++) {
      const a = this.trail[i - 1];
      const b = this.trail[i];
      const seg = Math.hypot(b.x - a.x, b.y - a.y);
      if (acc + seg >= targetDist && seg > 0.001) {
        const k = (targetDist - acc) / seg;
        return {
          x: a.x + (b.x - a.x) * k,
          y: a.y + (b.y - a.y) * k,
          facing: b.facing,
        };
      }
      acc += seg;
    }
    const last = this.trail[this.trail.length - 1];
    return { x: last.x, y: last.y, facing: last.facing };
  }

  render(ctx, state, viewW, viewH, time, moveTarget, nearbyPrompt, moveMeta = {}) {
    const dt = this.lastTime > 0 ? Math.min(0.05, Math.max(0.001, time - this.lastTime)) : 0.016;
    this.lastTime = time;

    const { isMoving, jumped } = this._updateTrailAndDust(state, dt, moveMeta);

    // Keep player strictly centered on screen, clamped cleanly to world bounds
    const targetCamX = viewW >= WORLD_W
      ? (WORLD_W - viewW) / 2
      : Math.max(0, Math.min(WORLD_W - viewW, state.player.x - viewW / 2));
    const targetCamY = viewH >= WORLD_H
      ? (WORLD_H - viewH) / 2
      : Math.max(0, Math.min(WORLD_H - viewH, state.player.y - viewH / 2));

    this.camX = targetCamX;
    this.camY = targetCamY;
    this.camInitialized = true;

    const inView = (x, y, pad = 90) =>
      x >= this.camX - pad && x <= this.camX + viewW + pad &&
      y >= this.camY - pad && y <= this.camY + viewH + pad;
    const mmRect = this._getMinimapRect(viewW, viewH);
    this._mm = mmRect;
    const ppu = Math.max(1, Math.min(2, Math.ceil(pixelScale(ctx) * 2) / 2));

    // Outer backdrop (visible only if viewport exceeds world bounds)
    ctx.fillStyle = '#1a1428';
    ctx.fillRect(0, 0, viewW, viewH);

    ctx.save();
    ctx.translate(-Math.round(this.camX), -Math.round(this.camY));

    // 1. Painted ground (cached chunks), then the living water on top of its bed
    drawTerrain(ctx, this.camX, this.camY, this.camX + viewW, this.camY + viewH, ppu);
    this._drawRiver(ctx, viewW, viewH, time);
    const lifted = [];
    for (const p of PROPS) {
      if (p.type === 'lava_pool' && inView(p.x, p.y, p.r + 60)) this._drawLavaPool(ctx, p, time);
      if (p.type === 'bridge' && p.x + p.w > this.camX - 40 && p.x < this.camX + viewW + 40 && p.y + p.h > this.camY - 40 && p.y < this.camY + viewH + 40) {
        lifted.push(this._drawBridge(ctx, p, time, ppu));
      }
    }

    // 2. Hearthhaven's courtyard (its buildings join the Y-sorted layer below)
    const townVisible = inView(TOWN.x, TOWN.y, TOWN.radius + 150);
    if (townVisible) this.drawTown(ctx, time);

    if (moveTarget) this._drawMoveTarget(ctx, state.player.x, state.player.y, moveTarget, time);

    for (const puff of this.dustPuffs) {
      const k = puff.t / puff.dur;
      ctx.globalAlpha = Math.max(0, (1 - k) * 0.75);
      ctx.fillStyle = puff.color;
      ctx.beginPath();
      ctx.arc(puff.x, puff.y, puff.r, 0, TAU);
      ctx.arc(puff.x + puff.r * 0.9, puff.y + puff.r * 0.3, puff.r * 0.6, 0, TAU);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // 3. Y-sorted 2.5D layer
    const drawables = [...lifted];
    if (townVisible) this._pushTown(drawables, ctx, time, ppu);

    for (const p of PROPS) {
      if (p.type !== 'tree' && p.type !== 'rock' && p.type !== 'pillar') continue;
      if (!inView(p.x, p.y, 110)) continue;
      drawables.push({
        y: p.y + (p.type === 'tree' ? 16 : 12),
        draw: () => {
          if (p.type === 'tree') this._drawTree(ctx, p, time, ppu);
          else if (p.type === 'rock') this._drawRock(ctx, p, ppu);
          else this._drawPillar(ctx, p, time, ppu);
        },
      });
    }

    if (!this._decor) this._decor = buildDecor();
    for (const d of this._decor) {
      if (!inView(d.x, d.y, 80)) continue;
      drawables.push({ y: d.y, draw: () => this._drawDecor(ctx, d, time, ppu) });
    }

    for (const node of MATERIAL_NODES) {
      if (state.gatheredNodes[node.id]) continue;
      if (!inView(node.x, node.y, 70)) continue;
      drawables.push({ y: node.y + 8, draw: () => this._drawMaterialNode(ctx, node, time, mmRect, ppu) });
    }

    for (const cache of BRONZE_CACHES) {
      if (state.collectedBronze?.[cache.id]) continue;
      if (!inView(cache.x, cache.y, 60)) continue;
      drawables.push({ y: cache.y + 6, draw: () => this._drawBronzeCache(ctx, cache, time, mmRect, ppu) });
    }

    for (const ch of CHESTS) {
      if (!inView(ch.x, ch.y, 70)) continue;
      drawables.push({ y: ch.y + 8, draw: () => this._drawChest(ctx, ch, !!state.openedChests[ch.id], time, mmRect, ppu) });
    }

    for (const sq of ENEMY_SQUADS) {
      if (!inView(sq.x, sq.y, 160)) continue;
      const cooling = !!state.cooldownEnemies[sq.id];
      drawables.push({ y: sq.y - 30, draw: () => this._drawCamp(ctx, sq, cooling, time, ppu) });
      drawables.push({ y: sq.y + 12, draw: () => this._drawEnemySquad(ctx, sq, cooling, time, mmRect) });
    }

    // Crossroads signpost near the western junction
    if (inView(706, 814, 50)) drawables.push({ y: 824, draw: () => this._drawSignpost(ctx, 706, 814, ppu) });

    // Player + 2 trailing squad companions spaced cleanly behind leader!
    const allPartyIds = [...state.party.front, ...state.party.back].filter(id => CHAR_BY_ID[id] && state.roster[id]);
    const leadId = allPartyIds[0] || 'bram';
    const companions = allPartyIds.slice(1, 3);
    const walkPhase = moveMeta.walkPhase !== undefined ? moveMeta.walkPhase : time * 10;
    const faceSign = state.player.facing >= 0 ? 1 : -1;

    companions.forEach((cid, idx) => {
      const distBack = idx === 0 ? 44 : 82;
      const staggerY = idx === 0 ? -10 : 10;
      const sample = this._sampleTrailAtDistance(
        distBack,
        state.player.x - faceSign * distBack,
        state.player.y,
        state.player.facing
      );
      const drawY = sample.y + staggerY;
      const cDef = CHAR_BY_ID[cid];
      const cInst = state.roster[cid];
      drawables.push({
        y: drawY + 10,
        draw: () => {
          drawCharacterBody(ctx, sample.x, drawY - 1, {
            id: cid,
            charId: cid,
            name: cDef.name,
            side: 'ally',
            element: cDef.element,
            shape: cDef.shape,
            tier: cInst.tier,
            slot: idx + 1,
            hitFlash: 0,
          }, 0.72, sample.facing >= 0, time, { moving: isMoving, walkPhase: walkPhase - (idx + 1) * 1.1 });
        },
      });
    });

    // Player party leader
    const leadDef = CHAR_BY_ID[leadId];
    const leadInst = state.roster[leadId];
    const px = state.player.x;
    const py = state.player.y;
    drawables.push({
      y: py + 12,
      draw: () => {
        // Compass ring: a soft pool of light with a pointer in the facing direction
        const pulse = 0.75 + Math.sin(time * 4) * 0.25;
        ctx.strokeStyle = 'rgba(16, 12, 40, 0.4)';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.ellipse(px, py + 17, 25, 9.5, 0, 0, TAU);
        ctx.stroke();
        ctx.strokeStyle = `rgba(150, 230, 255, ${0.55 + 0.4 * pulse})`;
        ctx.lineWidth = 1.8;
        ctx.stroke();
        ctx.fillStyle = '#d6f6ff';
        ctx.beginPath();
        ctx.moveTo(px + faceSign * 34, py + 17);
        ctx.lineTo(px + faceSign * 27, py + 13.6);
        ctx.lineTo(px + faceSign * 27, py + 20.4);
        ctx.fill();

        drawCharacterBody(ctx, px, py - 2, {
          id: leadId,
          charId: leadId,
          name: leadDef.name,
          side: 'ally',
          element: leadDef.element,
          shape: leadDef.shape,
          tier: leadInst.tier,
          slot: 0,
          hitFlash: 0,
        }, 0.94, state.player.facing >= 0, time, { moving: isMoving, walkPhase });

        // Name ribbon, lifted clear of tall helms and Tier 5 crowns
        const ty = py - (leadInst.tier >= 5 ? 65 : 58);
        this._plate(ctx, px - 30, ty, 60, 16, 'rgba(56, 189, 248, 0.55)', 5);
        ctx.fillStyle = '#f1f5f9';
        ctx.font = `700 9.5px ${UI_FONT}`;
        ctx.textAlign = 'center';
        ctx.fillText(leadDef.name, px, ty + 11.4);
      },
    });

    this._labels = [];
    drawables.sort((a, b) => a.y - b.y);
    for (const d of drawables) d.draw();

    // Name plates always read on top of scenery
    for (const label of this._labels) label();

    if (townVisible) this._drawTownMotes(ctx, time);
    ctx.restore();

    // 4. Screen-space atmosphere
    const activeBiome = this.getBiomeAt(state.player.x, state.player.y);
    this._drawCloudShadows(ctx, viewW, viewH, time);
    this._drawAmbientParticles(ctx, activeBiome.id, viewW, viewH, time);
    this._drawVignette(ctx, viewW, viewH);

    // 5. Minimap (top-right), quest tracker (top-left), action prompt (bottom centre)
    this.drawMinimap(ctx, state, viewW, viewH, time);
    this._drawQuestTracker(ctx, state, viewW, mmRect, time);
    if (nearbyPrompt) this._drawPromptPill(ctx, nearbyPrompt, viewW, viewH, time);
  }

  /** Clean rounded dark-slate pill with a single subtle 1px border. */
  _plate(ctx, x, y, w, h, border, r = 6) {
    ctx.fillStyle = PANEL;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, r);
    ctx.fill();
    ctx.strokeStyle = border || 'rgba(148, 163, 184, 0.35)';
    ctx.lineWidth = 1;
    ctx.stroke();
  }

  _drawRiver(ctx, viewW, viewH, time) {
    if (RIVER.x + RIVER.w + 20 < this.camX || RIVER.x - 20 > this.camX + viewW) return;
    const y0 = Math.max(0, this.camY - 10);
    const y1 = Math.min(WORLD_H, this.camY + viewH + 10);
    const shape = riverShape(y0, y1);
    ctx.save();
    ctx.clip(shape);
    const water = surfacePattern(ctx, 'water');
    for (const [sx, sy, sc, a] of [[7, 34, 0.86, 0.34], [-9, 21, 1.35, 0.24]]) {
      water.setTransform(new DOMMatrix([sc * 0.8, 0, 0, sc * 1.25, RIVER.x + sx * Math.sin(time * 0.4), (time * sy) % (192 * sc * 1.25)]));
      ctx.globalAlpha = a;
      ctx.fillStyle = water;
      ctx.fillRect(RIVER.x - 20, y0, RIVER.w + 40, y1 - y0);
    }
    // Current streaks
    ctx.globalAlpha = 1;
    ctx.lineCap = 'round';
    for (let i = Math.floor((y0 - 60) / 46); i * 46 < y1 + 60; i++) {
      const s = ((i * 7919) % 97 + 97) % 97 / 97;
      const x = RIVER.x + 18 + s * (RIVER.w - 36);
      const y = i * 46 + ((time * 40) % 46);
      const a = Math.sin(((time * 40) % 46) / 46 * Math.PI);
      ctx.strokeStyle = `rgba(235, 252, 255, ${0.5 * a})`;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.quadraticCurveTo(x + 5, y + 9, x - 1, y + 20);
      ctx.stroke();
      if (i % 2 === 0) {
        const tw = Math.max(0, Math.sin(time * 3 + i * 2.3));
        ctx.fillStyle = `rgba(255, 255, 255, ${tw * 0.95})`;
        ctx.fill(new Path2D(starD(x + 14, y - 8, 1 + tw * 4, 0.2)));
      }
    }
    // Foam breathing in and out along both banks
    for (const [w, a, k] of [[11, 0.2, 0], [6, 0.42, 1.4], [2.6, 0.9, 2.8]]) {
      ctx.strokeStyle = `rgba(238, 253, 255, ${a})`;
      ctx.lineWidth = w + Math.sin(time * 1.7 + k) * w * 0.26;
      if (k > 2) { ctx.setLineDash([26, 7, 11, 9]); ctx.lineDashOffset = -time * 13; }
      ctx.stroke(shape);
    }
    ctx.restore();
  }

  _drawBridge(ctx, p, time, ppu) {
    const s = bridgeSprites(p, ppu);
    ctx.fillStyle = 'rgba(8, 26, 52, 0.42)';
    ctx.fillRect(p.x + 18, p.y + p.h - 4, p.w - 36, 20);
    put(ctx, s.deck, p.x, p.y);
    return {
      y: p.y + p.h - 2,
      draw: () => {
        put(ctx, s.front, p.x, p.y + p.h);
        for (const lx of [p.x + 2, p.x + p.w - 2]) {
          for (const ly of [p.y - 22, p.y + p.h - 24]) this._lantern(ctx, lx, ly, time);
        }
      },
    };
  }

  _lantern(ctx, x, y, time, r = 24) {
    const f = 0.85 + Math.sin(time * 8 + x) * 0.08 + Math.sin(time * 13.7 + y) * 0.07;
    glow(ctx, x, y, r * f, '#ffab3d', 0.55);
    ctx.fillStyle = INK;
    ctx.fillRect(x - 3.2, y - 4.4, 6.4, 8.8);
    ctx.fillStyle = '#ffd76a';
    ctx.fillRect(x - 2.2, y - 3, 4.4, 6);
    ctx.fillStyle = '#fff6cf';
    ctx.fillRect(x - 1, y - 1.6, 2, 3.6);
  }

  _drawLavaPool(ctx, p, time) {
    if (!this._pools) this._pools = new Map();
    let shape = this._pools.get(p);
    if (!shape) {
      const mk = (grow, k) => {
        const q = new Path2D();
        const n = 26;
        const r = rng(p.x + p.y);
        const rad = Array.from({ length: n }, () => 0.9 + r() * 0.17);
        for (let i = 0; i <= n; i++) {
          const a = (i / n) * TAU;
          const m = (rad[i % n] * p.r + grow);
          const x = p.x + Math.cos(a) * m;
          const y = p.y + Math.sin(a) * m * k;
          if (i) q.lineTo(x, y); else q.moveTo(x, y);
        }
        q.closePath();
        return q;
      };
      shape = { rim: mk(11, 0.72), lip: mk(5, 0.7), pool: mk(0, 0.68) };
      this._pools.set(p, shape);
    }
    glow(ctx, p.x, p.y, p.r * 2.1, '#ff4a1a', 0.42 + Math.sin(time * 1.6) * 0.06);
    ctx.lineJoin = 'round';
    ctx.fillStyle = '#2a1a24';
    ctx.fill(shape.rim);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    ctx.stroke(shape.rim);
    ctx.fillStyle = '#6b4644';
    ctx.fill(shape.lip);
    ctx.save();
    ctx.clip(shape.pool);
    const g = ctx.createRadialGradient(p.x, p.y, 4, p.x, p.y, p.r);
    g.addColorStop(0, '#ff9a2e');
    g.addColorStop(0.6, '#ec4f1c');
    g.addColorStop(1, '#9c1f1c');
    ctx.fillStyle = g;
    ctx.fillRect(p.x - p.r * 1.2, p.y - p.r, p.r * 2.4, p.r * 2);
    const lava = surfacePattern(ctx, 'lava');
    for (const [k, a, dir] of [[0.62, 0.95, 1], [0.95, 0.5, -1]]) {
      lava.setTransform(new DOMMatrix([k, 0, 0, k * 0.68, p.x + dir * time * 5, p.y + time * 3 * dir]));
      ctx.globalAlpha = a;
      ctx.fillStyle = lava;
      ctx.fillRect(p.x - p.r * 1.2, p.y - p.r, p.r * 2.4, p.r * 2);
    }
    ctx.globalAlpha = 1;
    // Far-bank shadow gives the pool depth
    ctx.strokeStyle = 'rgba(60, 8, 20, 0.6)';
    ctx.lineWidth = 9;
    ctx.save(); ctx.translate(0, 1.5); ctx.stroke(shape.pool); ctx.restore();
    ctx.restore();
    ctx.strokeStyle = '#ffd36b';
    ctx.lineWidth = 1.2;
    ctx.stroke(shape.pool);

    for (let i = 0; i < 4; i++) {
      const t = (time * 0.6 + i * 0.27 + p.x * 0.01) % 1;
      const bx = p.x + Math.sin(i * 2.4 + p.y) * p.r * 0.6;
      const by = p.y + Math.cos(i * 1.9 + p.x) * p.r * 0.36;
      if (t < 0.6) {
        const q = 1.5 + t * 8;
        ctx.fillStyle = '#ffc04a';
        ctx.beginPath(); ctx.ellipse(bx, by, q, q * 0.75, 0, 0, TAU); ctx.fill();
        ctx.fillStyle = '#fff2b0';
        ctx.beginPath(); ctx.ellipse(bx - q * 0.3, by - q * 0.3, q * 0.3, q * 0.2, 0, 0, TAU); ctx.fill();
      } else {
        const q = (t - 0.6) / 0.4;
        ctx.strokeStyle = `rgba(255, 236, 160, ${1 - q})`;
        ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.ellipse(bx, by, 6 + q * 9, 4 + q * 6, 0, 0, TAU); ctx.stroke();
      }
      const e = (time * 0.42 + i * 0.25) % 1;
      ctx.fillStyle = `rgba(255, ${180 - e * 90 | 0}, 70, ${(1 - e) * 0.95})`;
      ctx.beginPath();
      ctx.arc(bx + Math.sin(time * 2.4 + i * 2) * 9, by - e * 62, 1.9 * (1 - e * 0.5), 0, TAU);
      ctx.fill();
    }
  }

  _drawTree(ctx, p, time, ppu) {
    const s = treeSprites(p, ppu);
    const sway = Math.sin(time * 1.3 + p.x * 0.03) * 0.02 + Math.sin(time * 3.1 + p.y * 0.05) * 0.007;
    shadow(ctx, p.x + 5, p.y + 18, p.r * 1.5, p.r * 0.56, 0.3);
    put(ctx, s.trunk, p.x, p.y);
    ctx.save();
    ctx.translate(p.x, p.y + 6);
    ctx.transform(1, 0, sway * 2, 1, 0, 0);
    put(ctx, s.canopy, 1, -p.r * 1.42 - 6);
    ctx.restore();
  }

  _drawDecor(ctx, d, time, ppu) {
    const def = DECOR[d.kind];
    const s = sprite(`${d.kind}${d.v}`, def.box, ppu, c => def.draw(c, rng(d.v * 7 + 3), d.v), { rimA: 0.5 });
    shadow(ctx, d.x + 2, d.y + 2, def.sh[0], def.sh[1], 0.28);
    ctx.save();
    ctx.translate(d.x, d.y);
    if (d.kind === 'pine' || d.kind === 'bush') ctx.transform(1, 0, Math.sin(time * 1.5 + d.x * 0.05) * 0.028, 1, 0, 0);
    put(ctx, s, 0, 0);
    ctx.restore();
    if (d.kind === 'crystal') glow(ctx, d.x, d.y - 18, 32, d.v ? '#7bd4ff' : '#ff8bea', 0.2 + Math.sin(time * 2 + d.x) * 0.07);
  }

  _drawRock(ctx, p, ppu) {
    shadow(ctx, p.x + 3, p.y + 15, p.r * 1.22, p.r * 0.42, 0.34);
    put(ctx, rockSprite(p, ppu), p.x, p.y);
  }

  _drawPillar(ctx, p, time, ppu) {
    const pulse = 0.65 + Math.sin(time * 2.2 + p.x * 0.02) * 0.35;
    shadow(ctx, p.x + 5, p.y + 13, 30, 9, 0.4);
    put(ctx, pillarSprite(p, ppu), p.x, p.y);
    ctx.save();
    ctx.translate(p.x, p.y);
    if (!this._runes) this._runes = new Path2D(RUNES);
    ctx.lineCap = 'round';
    ctx.strokeStyle = `rgba(232, 121, 249, ${0.4 * pulse})`;
    ctx.lineWidth = 4;
    ctx.stroke(this._runes);
    ctx.strokeStyle = `rgba(255, 226, 255, ${0.35 + 0.65 * pulse})`;
    ctx.lineWidth = 1.2;
    ctx.stroke(this._runes);
    ctx.restore();
    glow(ctx, p.x, p.y - 28, 30, '#e879f9', 0.28 * pulse);
    // Hovering keystone
    const fy = p.y - 80 + Math.sin(time * 1.8 + p.y) * 3;
    glow(ctx, p.x, fy, 22, '#ff8bea', 0.55 * pulse);
    const gem = sprite('keystone', [12, 16, 12, 16], ppu, (c) => {
      c.fillStyle = '#ff8bea'; c.beginPath(); c.moveTo(0, -11); c.lineTo(6.4, -1); c.lineTo(0, 11); c.lineTo(-6.4, -1); c.fill();
      c.fillStyle = '#ffd6fb'; c.beginPath(); c.moveTo(0, -11); c.lineTo(0, -1); c.lineTo(-6.4, -1); c.fill();
      c.fillStyle = '#8a2fc0'; c.beginPath(); c.moveTo(0, 11); c.lineTo(0, -1); c.lineTo(6.4, -1); c.fill();
    });
    put(ctx, gem, p.x, fy);
  }

  _drawSignpost(ctx, x, y, ppu) {
    shadow(ctx, x, y + 10, 13, 4.4);
    const s = sprite('signpost', [30, 40, 30, 16], ppu, (c) => {
      const board = (d, k) => { c.fillStyle = k; c.fill(new Path2D(d)); c.strokeStyle = INK; c.lineWidth = 0.9; c.stroke(new Path2D(d)); };
      board('M-3 11L-2.6 -31L0 -34L2.6 -31L3 11Z', '#7d5233');
      board('M-6 -28H15L22 -23.6L15 -19H-6Z', '#c78d50');
      board('M6 -16H-15L-22 -11.6L-15 -7H6Z', '#b27a42');
      c.strokeStyle = '#5b3820'; c.lineWidth = 1;
      c.stroke(new Path2D('M-2 -25H13M-2 -22H15M2 -13H-13M2 -10H-15'));
      c.fillStyle = '#8b8073'; c.beginPath(); c.ellipse(-6, 10, 5, 3.2, 0, 0, TAU); c.ellipse(6, 11, 4, 2.6, 0, 0, TAU); c.fill();
      c.fillStyle = '#4c8f48'; c.fill(new Path2D('M-11 13L-9 5L-6 11L-3 6L-1 12L3 5L5 12L9 7L10 13Z'));
    });
    put(ctx, s, x, y);
  }

  _drawMaterialNode(ctx, node, time, mmRect = null, ppu = 2) {
    const mat = MATERIALS[node.mat];
    if (!mat) return;
    const pulse = 0.78 + Math.sin(time * 2.8 + node.x) * 0.22;
    shadow(ctx, node.x, node.y + 11, 21, 6.4, 0.34);
    glow(ctx, node.x, node.y - 4, 40, mat.color, 0.34 * pulse);
    put(ctx, nodeSprite(node.mat, mat.color, ppu), node.x, node.y);
    // Twinkles rising off the facets
    for (let i = 0; i < 4; i++) {
      const t = (time * 0.5 + i * 0.25 + node.x * 0.013) % 1;
      ctx.fillStyle = `rgba(255, 255, 255, ${Math.sin(t * Math.PI)})`;
      ctx.fill(new Path2D(starD(node.x + Math.sin(i * 2.6 + node.y) * 15, node.y + 2 - t * 30, 1.4 + Math.sin(t * Math.PI) * 2.4, 0.22)));
    }

    this._labels.push(() => {
    ctx.save();
    ctx.font = `600 9.5px ${UI_FONT}`;
    const label = mat.name;
    const tw = ctx.measureText(label).width + 18;
    if (!this._overlapsMinimap(node.x, node.y, tw / 2, 19, 35, mmRect)) {
      this._plate(ctx, node.x - tw / 2, node.y + 19, tw, 16, rgba(mat.color, 0.55), 5);
      ctx.fillStyle = mat.color;
      ctx.beginPath();
      ctx.arc(node.x - tw / 2 + 8, node.y + 27, 2.6, 0, TAU);
      ctx.fill();
      ctx.fillStyle = '#f1f5f9';
      ctx.textAlign = 'left';
      ctx.fillText(label, node.x - tw / 2 + 14, node.y + 30.3);
    }
    ctx.restore();
    });
  }

  _drawBronzeCache(ctx, cache, time, mmRect = null, ppu = 2) {
    const pulse = 0.8 + Math.sin(time * 2.6 + cache.x * 0.05) * 0.2;
    shadow(ctx, cache.x, cache.y + 8, 16, 5.2, 0.34);
    glow(ctx, cache.x, cache.y - 2, 28, '#d98a54', 0.28 * pulse);
    const coinStack = sprite('bronzeCache', [18, 18, 18, 16], ppu, (c) => {
      const coin = (cx, cy, r) => {
        c.fillStyle = '#8b4a22';
        c.beginPath(); c.ellipse(cx, cy + 2.4, r, r * 0.56, 0, 0, TAU); c.fill();
        c.fillStyle = '#d98a54';
        c.beginPath(); c.ellipse(cx, cy, r, r * 0.56, 0, 0, TAU); c.fill();
        c.strokeStyle = INK; c.lineWidth = 0.9;
        c.beginPath(); c.ellipse(cx, cy, r, r * 0.56, 0, 0, TAU); c.stroke();
        c.fillStyle = '#f3bc8f';
        c.beginPath(); c.ellipse(cx - r * 0.24, cy - r * 0.14, r * 0.34, r * 0.16, -0.3, 0, TAU); c.fill();
      };
      coin(-6, 3, 5.2);
      coin(-6, 0, 5.2);
      coin(5, 4, 5.0);
      coin(5, 1, 5.0);
      coin(0, 1, 5.5);
      coin(0, -2.2, 5.5);
      coin(0, -5.4, 5.5);
    });
    put(ctx, coinStack, cache.x, cache.y);

    this._labels.push(() => {
      ctx.save();
      ctx.font = `600 9.5px ${UI_FONT}`;
      const label = `${cache.amount}B`;
      const tw = ctx.measureText(label).width + 18;
      if (!this._overlapsMinimap(cache.x, cache.y, tw / 2, 16, 32, mmRect)) {
        this._plate(ctx, cache.x - tw / 2, cache.y + 16, tw, 15, 'rgba(217, 138, 84, 0.55)', 5);
        ctx.fillStyle = '#d98a54';
        ctx.beginPath();
        ctx.arc(cache.x - tw / 2 + 8, cache.y + 23.5, 2.5, 0, TAU);
        ctx.fill();
        ctx.fillStyle = '#f5d0b5';
        ctx.textAlign = 'left';
        ctx.fillText(label, cache.x - tw / 2 + 14, cache.y + 26.8);
      }
      ctx.restore();
    });
  }

  _drawChest(ctx, ch, opened, time, mmRect = null, ppu = 2) {
    shadow(ctx, ch.x, ch.y + 11, 21, 6.4, 0.36);
    if (!opened) glow(ctx, ch.x, ch.y - 6, 40, '#ffc24a', 0.34 + Math.sin(time * 2.4 + ch.x) * 0.1);
    put(ctx, chestSprite(opened, ppu), ch.x, ch.y);
    if (opened) return;
    for (let i = 0; i < 3; i++) {
      const t = Math.max(0, Math.sin(time * 2.6 + ch.x + i * 2.1));
      ctx.fillStyle = `rgba(255, 246, 200, ${t})`;
      ctx.fill(new Path2D(starD(ch.x + [-14, 13, 3][i], ch.y + [-18, -14, -25][i], 2 + t * 5, 0.2)));
    }
    this._labels.push(() => {
    ctx.save();
    ctx.font = `700 9.5px ${UI_FONT}`;
    const w = Math.ceil(ctx.measureText('Treasure').width) + 14;
    if (!this._overlapsMinimap(ch.x, ch.y, w / 2, -48, -33, mmRect)) {
      this._plate(ctx, ch.x - w / 2, ch.y - 48, w, 15, 'rgba(245, 196, 81, 0.55)', 5);
      ctx.fillStyle = '#fde68a';
      ctx.textAlign = 'center';
      ctx.fillText('Treasure', ch.x, ch.y - 37.3);
    }
    ctx.restore();
    });
  }

  _drawCamp(ctx, sq, cooling, time, ppu) {
    const col = TIER_COLORS[sq.tier] || '#ff5a6a';
    const cy = sq.y - 26;
    if (cooling) ctx.globalAlpha = 0.55;
    shadow(ctx, sq.x, cy + 8, sq.boss ? 66 : 62, 9, 0.24);
    put(ctx, campSprite(sq.biome, col, !!sq.boss, ppu), sq.x, cy);
    ctx.globalAlpha = 1;
    if (cooling) return;
    if (sq.boss) {
      for (const s of [-1, 1]) {
        const y = cy - 78 + Math.sin(time * 1.7 + s) * 3;
        glow(ctx, sq.x + s * 48, y, 26, col, 0.6);
        ctx.fillStyle = '#fff';
        ctx.fill(new Path2D(starD(sq.x + s * 48, y, 7, 0.32, 4, time * 0.4 * s)));
      }
      return;
    }
    const fx = sq.x + 58;
    const fy = sq.y + 14;
    glow(ctx, fx, fy - 6, 44 + Math.sin(time * 9) * 3, '#ff8a2a', 0.42);
    ctx.lineCap = 'round';
    for (const [c, w] of [[INK, 5.6], ['#7d5233', 3.4]]) {
      ctx.strokeStyle = c;
      ctx.lineWidth = w;
      ctx.beginPath();
      ctx.moveTo(fx - 9, fy + 2); ctx.lineTo(fx + 8, fy - 3);
      ctx.moveTo(fx - 8, fy - 3); ctx.lineTo(fx + 9, fy + 2);
      ctx.stroke();
    }
    flame(ctx, fx, fy, 7 + Math.sin(time * 11) * 0.7, 20 + Math.sin(time * 7) * 2.6, Math.sin(time * 5) * 2.4);
  }

  _drawEnemySquad(ctx, sq, cooling, time, mmRect = null) {
    if (cooling) {
      if (!this._overlapsMinimap(sq.x, sq.y, 30, 0, 16, mmRect)) {
        this._plate(ctx, sq.x - 28, sq.y + 1, 56, 15, 'rgba(148, 163, 184, 0.35)', 5);
        ctx.fillStyle = '#94a3b8';
        ctx.font = `600 9px ${UI_FONT}`;
        ctx.textAlign = 'center';
        ctx.fillText('Cleared', sq.x, sq.y + 11.6);
      }
      return;
    }

    const tierCol = TIER_COLORS[sq.tier] || '#f43f5e';
    const lead = sq.units.find(u => u.isBoss) || sq.units[0];
    const flankers = sq.units.filter(u => u !== lead).slice(0, 2);
    const scale = sq.boss ? 1.15 : sq.elite ? 1.02 : 0.88;
    const patrolX = Math.sin(time * 1.4 + sq.x * 0.02) * 3.5;
    const patrolY = Math.cos(time * 1.9 + sq.y * 0.02) * 1.8;

    const sx = sq.x + patrolX;
    const sy = sq.y + patrolY;

    // Threat sigil: inked ring with rotating barbs in the tier colour
    const pulse = 0.72 + Math.sin(time * 3.4 + sq.x) * 0.28;
    const ry = sy + 18 * scale;
    const rx = (sq.boss ? 46 : 33) * scale;
    ctx.save();
    ctx.translate(sx, ry);
    ctx.scale(1, 0.38);
    glow(ctx, 0, 0, rx * 1.5, sq.boss ? '#e04ff0' : tierCol, 0.4 * pulse);
    ctx.strokeStyle = 'rgba(20, 10, 34, 0.55)';
    ctx.lineWidth = 6;
    ctx.beginPath(); ctx.arc(0, 0, rx, 0, TAU); ctx.stroke();
    ctx.strokeStyle = tierCol;
    ctx.lineWidth = 2.6;
    ctx.stroke();
    ctx.rotate(time * 0.5);
    ctx.fillStyle = sq.boss ? GOLD_LT : tierCol;
    for (let i = 0; i < 8; i++) {
      ctx.rotate(TAU / 8);
      ctx.beginPath(); ctx.moveTo(rx - 3, -4); ctx.lineTo(rx + 9, 0); ctx.lineTo(rx - 3, 4); ctx.fill();
    }
    ctx.restore();

    // 2 Flanking mini-units slightly behind the leader
    const flankOffsets = [
      { dx: -(sq.boss ? 44 : 31) * scale, dy: 1 * scale },
      { dx: (sq.boss ? 44 : 31) * scale, dy: 3 * scale },
    ];
    flankers.forEach((fu, i) => {
      const off = flankOffsets[i];
      const fx = sx + off.dx;
      const fy = sy + off.dy + Math.sin(time * 3 + i * 2) * 1.5;
      drawCharacterBody(ctx, fx, fy, {
        name: fu.name,
        side: 'enemy',
        element: fu.element,
        shape: inferEnemyShape(fu),
        tier: Math.max(1, (sq.tier || 1) - 1),
        slot: i + 2,
        hitFlash: 0,
      }, scale * 0.68, false, time);
    });

    // Squad Leader sprite
    drawCharacterBody(ctx, sx, sy, {
      name: lead.name,
      side: 'enemy',
      element: lead.element,
      shape: inferEnemyShape(lead),
      tier: sq.tier,
      isBoss: !!(sq.boss || lead.isBoss),
      slot: 1,
      hitFlash: 0,
    }, scale, false, time);

    this._labels.push(() => {
    // Floating Squad Pill Badge (Name + Tier/Level + Elemental Dots — culled under minimap!)
    ctx.save();
    ctx.font = `700 11px ${UI_FONT}`;
    const titleStr = sq.name;
    const subStr = sq.boss ? `Boss · T${sq.tier} Lv.${sq.level}` : `T${sq.tier} · Lv.${sq.level}`;
    const nameW = ctx.measureText(titleStr).width;
    ctx.font = `600 9.5px ${UI_FONT}`;
    const dotsCount = sq.units.length;
    const dotsW = dotsCount * 9;
    const subW = ctx.measureText(subStr).width;
    const totalRowW = subW + 8 + dotsW;
    const badgeW = Math.max(114, Math.min(220, Math.max(nameW, totalRowW) + 22));
    const badgeH = 36;
    const bx = sx - badgeW / 2;
    const by = sy - (sq.boss || lead.isBoss ? 60 : 41) * scale - badgeH - 2;

    if (!this._overlapsMinimap(sx, by, badgeW / 2, 0, badgeH, mmRect)) {
      this._plate(ctx, bx, by, badgeW, badgeH, sq.boss ? 'rgba(245, 196, 81, 0.7)' : rgba(tierCol, 0.65), 7);

      // Name
      ctx.font = `700 11px ${UI_FONT}`;
      ctx.fillStyle = sq.boss ? '#fde68a' : '#f8fafc';
      ctx.textAlign = 'center';
      ctx.fillText(titleStr, sx, by + 14.5);

      // Tier/Level + Elemental composition dots
      ctx.font = `600 9.5px ${UI_FONT}`;
      const rowStartX = sx - totalRowW / 2;

      ctx.fillStyle = tierCol;
      ctx.textAlign = 'left';
      ctx.fillText(subStr, rowStartX, by + 28.5);

      sq.units.forEach((u, ui) => {
        const elCol = ELEMENTS[u.element]?.color || '#cbd5e1';
        const dx = rowStartX + subW + 10 + ui * 9;
        const dy = by + 25.5;
        ctx.fillStyle = elCol;
        ctx.beginPath();
        ctx.arc(dx, dy, 3.1, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(15, 23, 42, 0.9)';
        ctx.lineWidth = 0.8;
        ctx.stroke();
      });
    }

    ctx.restore();
    });
  }

  _drawMoveTarget(ctx, px, py, moveTarget, time) {
    const { x, y } = moveTarget;
    if (Math.hypot(x - px, y - py) > 26) {
      ctx.save();
      ctx.lineCap = 'round';
      ctx.setLineDash([1, 10]);
      ctx.lineDashOffset = -time * 28;
      ctx.beginPath();
      ctx.moveTo(px, py + 12);
      ctx.lineTo(x, y);
      ctx.strokeStyle = 'rgba(20, 14, 40, 0.5)';
      ctx.lineWidth = 5.4;
      ctx.stroke();
      ctx.strokeStyle = '#dff6ff';
      ctx.lineWidth = 3.2;
      ctx.stroke();
      ctx.restore();
    }
    for (const off of [0, 0.5]) {
      const ph = (time * 1.5 + off) % 1;
      ctx.strokeStyle = `rgba(150, 230, 255, ${1 - ph})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(x, y, 6 + ph * 18, 2.6 + ph * 7.6, 0, 0, TAU);
      ctx.stroke();
    }
    const b = Math.abs(Math.sin(time * 4)) * 5;
    ctx.fillStyle = '#e9faff';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(x, y - 3 - b); ctx.lineTo(x + 6, y - 14 - b); ctx.lineTo(x, y - 11 - b); ctx.lineTo(x - 6, y - 14 - b);
    ctx.closePath();
    ctx.stroke();
    ctx.fill();
  }

  /** Courtyard floor and far rampart. Upright pieces are added by _pushTown(). */
  drawTown(ctx, time) {
    const ppu = Math.max(1, Math.min(2, Math.ceil(pixelScale(ctx) * 2) / 2));
    put(ctx, townGroundSprite(ppu), TOWN.x, TOWN.y);
    // Pools of window and lamp light on the flagstones
    const f = 0.9 + Math.sin(time * 3.1) * 0.05;
    for (const c of COTTAGES) {
      ctx.save();
      ctx.translate(TOWN.x + c.x, TOWN.y + c.y + 8);
      ctx.scale(1, 0.42);
      glow(ctx, 0, 0, 52, '#ffb648', 0.42 * f);
      ctx.restore();
    }
    glow(ctx, TOWN.x - 6, TOWN.y + 4, 70, '#5cc6f2', 0.3);
  }

  _pushTown(list, ctx, time, ppu) {
    const { x, y } = TOWN;
    for (const c of COTTAGES) {
      list.push({
        y: y + c.y,
        draw: () => {
          const bx = x + c.x;
          const by = y + c.y;
          ctx.fillStyle = 'rgba(28, 14, 44, 0.3)';
          ctx.beginPath();
          ctx.moveTo(bx - 40, by + 2); ctx.lineTo(bx + 40, by + 2); ctx.lineTo(bx + 56, by - 12); ctx.lineTo(bx + 46, by - 32); ctx.lineTo(bx - 30, by - 20);
          ctx.fill();
          put(ctx, cottageSprite(c, ppu), bx, by);
          this._drawCottageLife(ctx, c, bx, by, time);
        },
      });
    }
    list.push({ y: y + 14, draw: () => this._drawFountain(ctx, x - 6, y + 2, time, ppu) });
    list.push({ y: y + 8, draw: () => { shadow(ctx, x - 108, y + 10, 27, 5); put(ctx, stallSprite(ppu), x - 106, y + 4); } });
    list.push({ y: y + 100, draw: () => put(ctx, townFrontSprite(ppu), x, y) });
    for (const s of [-1, 1]) {
      const gx = x + TOWN_R - 5;
      const gy = y + s * 41 + 4;
      list.push({
        y: gy,
        draw: () => {
          shadow(ctx, gx + 6, gy + 6, 22, 7, 0.34);
          put(ctx, gateTowerSprite(ppu), gx, gy);
          this._drawPennant(ctx, gx, gy - 91, time + s, s < 0 ? '#c9402e' : '#2f7fb8');
          // Brazier beside the road
          const fx = gx + 21;
          const fy = gy - 6 - s * 4;
          glow(ctx, fx, fy - 8, 46 + Math.sin(time * 9 + s) * 3, '#ff9a3c', 0.5);
          ctx.strokeStyle = INK;
          ctx.lineWidth = 2.4;
          ctx.beginPath(); ctx.moveTo(fx - 4, fy + 11); ctx.lineTo(fx, fy); ctx.lineTo(fx + 4, fy + 11); ctx.stroke();
          ctx.fillStyle = '#5a5668';
          ctx.beginPath(); ctx.moveTo(fx - 7, fy - 5); ctx.lineTo(fx + 7, fy - 5); ctx.lineTo(fx + 4, fy + 2); ctx.lineTo(fx - 4, fy + 2); ctx.closePath(); ctx.fill();
          ctx.lineWidth = 1.4; ctx.stroke();
          flame(ctx, fx, fy - 3.6, 5.4, 16 + Math.sin(time * 8 + s) * 2, Math.sin(time * 5 + s) * 2);
        },
      });
    }
    list.push({
      y: y + 400, // always above the town
      draw: () => {
        const by = y - TOWN_R - 58;
        ctx.save();
        ctx.font = `700 12.5px ${UI_FONT}`;
        const w = Math.ceil(ctx.measureText('Hearthhaven Town').width) + 26;
        if (!this._overlapsMinimap(x, by, w / 2, 0, 26, this._mm)) {
          this._plate(ctx, x - w / 2, by, w, 25, 'rgba(245, 196, 81, 0.5)', 7);
          ctx.fillStyle = '#f8fafc';
          ctx.textAlign = 'center';
          ctx.fillText('Hearthhaven Town', x, by + 16.5);
        }
        ctx.restore();
      },
    });
  }

  _drawPennant(ctx, x, y, time, col) {
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo(x, y + 6); ctx.lineTo(x, y - 14); ctx.stroke();
    const w = (k) => Math.sin(time * 5 - k * 1.5) * k * 1.2;
    ctx.beginPath();
    ctx.moveTo(x, y - 14);
    ctx.quadraticCurveTo(x + 8, y - 14 + w(1), x + 20, y - 9 + w(2));
    ctx.quadraticCurveTo(x + 8, y - 5 + w(1), x, y - 4);
    ctx.closePath();
    ctx.fillStyle = col;
    ctx.fill();
    ctx.lineWidth = 1.1;
    ctx.stroke();
  }

  _drawCottageLife(ctx, c, bx, by, time) {
    const f = 0.8 + Math.sin(time * 3.7 + bx) * 0.12;
    if (c.id === 'FORGE') {
      glow(ctx, bx - 21, by - 8, 34, '#ff7a1f', 0.5 + Math.sin(time * 10) * 0.08);
      flame(ctx, bx - 21, by - 2, 5, 11 + Math.sin(time * 9) * 2, Math.sin(time * 6) * 1.6);
      for (let i = 0; i < 3; i++) {
        const t = (time * 0.9 + i * 0.33) % 1;
        ctx.fillStyle = `rgba(255, 200, 90, ${1 - t})`;
        ctx.fillRect(bx - 21 + Math.sin(i * 3 + time) * 9 * t, by - 8 - t * 22, 1.8, 1.8);
      }
    } else {
      for (const wx of [-25, 25]) glow(ctx, bx + wx, by - 17, 17, '#ffc24a', 0.34 * f);
    }
    if (c.smoke) {
      for (let i = 0; i < 6; i++) {
        const t = (time * 0.16 + i / 6 + c.x * 0.01 + 10) % 1;
        const sx = bx + c.smoke[0] + Math.sin(time * 0.8 + i * 1.7) * 3 * (0.4 + t) + t * t * 26;
        const sy = by + c.smoke[1] - 6 - t * 46;
        const r = 3 + t * 8.5;
        const a = Math.sin(Math.min(1, t * 5) * Math.PI / 2) * (1 - t) * 0.62;
        ctx.fillStyle = `rgba(150, 138, 162, ${a})`;
        ctx.beginPath(); ctx.arc(sx + 1.2, sy + 1.2, r, 0, TAU); ctx.fill();
        ctx.fillStyle = `rgba(244, 238, 242, ${a})`;
        ctx.beginPath(); ctx.arc(sx, sy, r * 0.86, 0, TAU); ctx.fill();
      }
    }
  }

  _drawFountain(ctx, x, y, time, ppu) {
    shadow(ctx, x + 2, y + 15, 34, 9, 0.34);
    put(ctx, fountainSprite(ppu), x, y);
    // Ripples and caustics on the lower pool
    ctx.save();
    ctx.beginPath(); ctx.ellipse(x, y + 2, 25, 8.4, 0, 0, TAU); ctx.clip();
    const water = surfacePattern(ctx, 'water');
    water.setTransform(new DOMMatrix([0.32, 0, 0, 0.16, x + time * 4, y]));
    ctx.globalAlpha = 0.7;
    ctx.fillStyle = water;
    ctx.fillRect(x - 26, y - 8, 52, 20);
    ctx.globalAlpha = 1;
    for (let i = 0; i < 3; i++) {
      const t = (time * 0.6 + i / 3) % 1;
      ctx.strokeStyle = `rgba(232, 252, 255, ${(1 - t) * 0.9})`;
      ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.ellipse(x, y + 3, 6 + t * 21, 2 + t * 7.4, 0, 0, TAU); ctx.stroke();
    }
    ctx.restore();
    // Falling sheets from the upper bowl
    ctx.lineCap = 'round';
    for (let i = 0; i < 9; i++) {
      const a = (i / 8) * Math.PI;
      const sx = x - Math.cos(a) * 13;
      const sy = y - 13 + Math.sin(a) * 3;
      ctx.setLineDash([5, 3]);
      ctx.lineDashOffset = -time * 34 - i * 3;
      ctx.strokeStyle = 'rgba(214, 246, 255, 0.85)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.quadraticCurveTo(sx - Math.cos(a) * 4, sy + 2, sx - Math.cos(a) * 5, y + 3 + Math.sin(a) * 3);
      ctx.stroke();
    }
    ctx.setLineDash([]);
    // The Aether crystal
    const cy = y - 34 + Math.sin(time * 1.6) * 2.6;
    glow(ctx, x, cy, 54, '#4cc4ff', 0.5 + Math.sin(time * 2.2) * 0.08);
    const gem = sprite('aetherCrystal', [16, 26, 16, 26], ppu, (c) => {
      const f = (d, k) => { c.fillStyle = k; c.fill(new Path2D(d)); };
      f('M0 -21L9 -7L6 12L0 21L-6 12L-9 -7Z', '#4cc4ff');
      f('M0 -21L-3 -5L-9 -7Z', '#c9f4ff'); f('M0 -21L-3 -5L3 -5Z', '#f3fdff'); f('M0 -21L3 -5L9 -7Z', '#7fdcff');
      f('M-9 -7L-3 -5L-2 12L-6 12Z', '#8fe2ff'); f('M3 -5L9 -7L6 12L2 12Z', '#1f86cc'); f('M-6 12H6L0 21Z', '#17639e');
      c.strokeStyle = 'rgba(255,255,255,.8)'; c.lineWidth = 0.7; c.stroke(new Path2D('M-9 -7L-3 -5H3L9 -7M-3 -5L-2 12M3 -5L2 12'));
    }, { rim: '#ffffff' });
    put(ctx, gem, x, cy);
    ctx.strokeStyle = 'rgba(255, 233, 163, 0.9)';
    ctx.lineWidth = 1.3;
    ctx.beginPath(); ctx.ellipse(x, cy + 1, 17, 5, 0.22, time * 1.3, time * 1.3 + 4.4); ctx.stroke();
    for (let i = 0; i < 5; i++) {
      const t = (time * 0.35 + i / 5) % 1;
      ctx.fillStyle = `rgba(220, 248, 255, ${Math.sin(t * Math.PI)})`;
      ctx.fill(new Path2D(starD(x + Math.sin(i * 2.4 + time * 0.6) * 20, y - 8 - t * 48, 1.6 + 2 * Math.sin(t * Math.PI), 0.24)));
    }
  }

  _drawTownMotes(ctx, time) {
    for (let i = 0; i < 14; i++) {
      const a = time * 0.22 + i * 2.4;
      const r = 34 + (i % 4) * 27;
      const mx = TOWN.x + Math.cos(a) * r;
      const my = TOWN.y + Math.sin(a * 0.8) * r * 0.7 - ((time * 9 + i * 19) % 40);
      const al = 0.4 + Math.sin(time * 2.4 + i * 1.7) * 0.4;
      glow(ctx, mx, my, 7, i % 3 ? '#ffcf5a' : '#8fe2ff', al * 0.7);
      ctx.fillStyle = `rgba(255, 250, 220, ${al})`;
      ctx.beginPath(); ctx.arc(mx, my, 1.2, 0, TAU); ctx.fill();
    }
  }

  _drawCloudShadows(ctx, viewW, viewH, time) {
    if (!this._cloud) {
      const cv = makeCanvas(256, 160);
      const c = cv.getContext('2d');
      const r = rng(77);
      for (let i = 0; i < 16; i++) {
        const x = 60 + r() * 136; const y = 50 + r() * 60; const q = 24 + r() * 34;
        const g = c.createRadialGradient(x, y, 0, x, y, q);
        g.addColorStop(0, 'rgba(30,16,64,.3)'); g.addColorStop(1, 'rgba(30,16,64,0)');
        c.fillStyle = g; c.fillRect(x - q, y - q, q * 2, q * 2);
      }
      this._cloud = cv;
    }
    ctx.save();
    ctx.globalAlpha = 0.34;
    for (let i = 0; i < 4; i++) {
      const W = 1700;
      const H = 1300;
      const x = (((i * 610 + time * 11 - this.camX) % W) + W) % W - 420;
      const y = (((i * 470 + time * 4 - this.camY) % H) + H) % H - 280;
      if (x < viewW && y < viewH) ctx.drawImage(this._cloud, x, y, 420, 270);
    }
    ctx.restore();
  }

  _drawAmbientParticles(ctx, biomeId, viewW, viewH, time) {
    const cfg = AMBIENT[biomeId] || AMBIENT.meadow;
    // World-anchored parallax so motes drift with the camera instead of sticking to the glass
    const wrap = (v, m) => ((v % m) + m) % m;
    ctx.save();
    ctx.lineCap = 'round';
    this._ambientSeeds.forEach((s, i) => {
      const col = cfg.colors[i % cfg.colors.length];
      let x = s.u * (viewW + 80) - this.camX * 0.9;
      let y = s.v * (viewH + 80) - this.camY * 0.9;
      const pulse = 0.5 + Math.sin(time * 2.4 * s.speed + s.phase) * 0.5;
      if (cfg.mode === 'wind') {
        x = wrap(x + time * 150 * s.speed, viewW + 80) - 40;
        y = wrap(y + Math.sin(time * 1.4 + s.phase) * 14, viewH + 80) - 40;
        if (i % 3 === 0) {
          ctx.globalAlpha = 0.34 * pulse;
          ctx.strokeStyle = col;
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.moveTo(x - 34, y);
          ctx.bezierCurveTo(x - 8, y - 7, x + 14, y + 6, x + 28, y - 2);
          ctx.bezierCurveTo(x + 36, y - 9, x + 24, y - 14, x + 21, y - 7);
          ctx.stroke();
          return;
        }
        ctx.globalAlpha = 0.85;
        this._leaf(ctx, x, y, s.size, time * 4 * s.speed + s.phase, i % 2 ? '#a9d86a' : '#7fc99a');
        return;
      }
      if (cfg.mode === 'petal') {
        x = wrap(x + time * 20 * s.speed + Math.sin(time + s.phase) * 22, viewW + 80) - 40;
        y = wrap(y + time * 15 * s.speed, viewH + 80) - 40;
        if (i % 2) {
          ctx.globalAlpha = 0.85;
          this._leaf(ctx, x, y, s.size * 0.85, time * 1.8 * s.speed + s.phase, col);
        } else {
          glow(ctx, x, y, 8 + s.size * 2, '#d8f26a', 0.55 * pulse);
          ctx.globalAlpha = pulse;
          ctx.fillStyle = '#fdffd8';
          ctx.beginPath(); ctx.arc(x, y, s.size * 0.5, 0, TAU); ctx.fill();
        }
        return;
      }
      if (cfg.mode === 'ember') {
        x = wrap(x + Math.sin(time * 1.4 + s.phase) * 24 + time * 8, viewW + 80) - 40;
        y = wrap(y - time * 44 * s.speed, viewH + 80) - 40;
        if (i % 4 === 0) {
          ctx.globalAlpha = 0.5;
          this._leaf(ctx, x, y, s.size, time * 2 + s.phase, '#5d4a52');
          return;
        }
        glow(ctx, x, y, 6 + s.size * 2.6, col, 0.7 * pulse);
        ctx.globalAlpha = 0.4 + 0.6 * pulse;
        ctx.fillStyle = '#fff0b8';
        ctx.fillRect(x - s.size * 0.4, y - s.size * 0.4, s.size * 0.8, s.size * 0.8);
        return;
      }
      if (cfg.mode === 'prism') {
        x = wrap(x + Math.cos(time * 0.6 + s.phase) * 18, viewW + 80) - 40;
        y = wrap(y - time * 13 * s.speed, viewH + 80) - 40;
        glow(ctx, x, y, 7 + s.size * 2, col, 0.5 * pulse);
        ctx.globalAlpha = pulse;
        ctx.fillStyle = light(col, 0.6);
        ctx.fill(new Path2D(starD(x, y, s.size * 1.7, 0.26)));
        return;
      }
      x = wrap(x + Math.sin(time * 0.5 * s.speed + s.phase) * 30 + time * 9, viewW + 80) - 40;
      y = wrap(y + Math.cos(time * 0.6 * s.speed + s.phase) * 18, viewH + 80) - 40;
      ctx.globalAlpha = 0.6 * pulse;
      ctx.fillStyle = col;
      ctx.beginPath(); ctx.arc(x, y, s.size * 0.7, 0, TAU); ctx.fill();
    });
    ctx.restore();
  }

  _leaf(ctx, x, y, s, rot, col) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    ctx.scale(1, 0.45 + 0.4 * Math.abs(Math.sin(rot * 1.3)));
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.moveTo(-s * 1.6, 0);
    ctx.quadraticCurveTo(0, -s * 1.5, s * 1.6, 0);
    ctx.quadraticCurveTo(0, s * 1.5, -s * 1.6, 0);
    ctx.fill();
    ctx.restore();
  }

  _drawVignette(ctx, viewW, viewH) {
    const k = `${viewW}x${viewH}`;
    if (this._vignette?.k !== k) {
      const cv = makeCanvas(viewW / 4, viewH / 4);
      const c = cv.getContext('2d');
      const cx = cv.width / 2;
      const cy = cv.height / 2;
      const R = Math.hypot(cx, cy);
      const warm = c.createRadialGradient(cx * 0.5, 0, 0, cx * 0.5, 0, R * 1.5);
      warm.addColorStop(0, 'rgba(255,226,160,.17)');
      warm.addColorStop(1, 'rgba(255,226,160,0)');
      c.fillStyle = warm;
      c.fillRect(0, 0, cv.width, cv.height);
      const g = c.createRadialGradient(cx, cy, R * 0.52, cx, cy, R);
      g.addColorStop(0, 'rgba(24,10,48,0)');
      g.addColorStop(1, 'rgba(24,10,48,.5)');
      c.fillStyle = g;
      c.fillRect(0, 0, cv.width, cv.height);
      this._vignette = { k, cv };
    }
    ctx.drawImage(this._vignette.cv, 0, 0, viewW, viewH);
  }

  _getMinimapRect(viewW, viewH) {
    const mw = Math.min(152, Math.max(96, viewW * 0.23));
    const mh = mw * (WORLD_H / WORLD_W);
    const mx = viewW - mw - 12;
    const my = 12;
    return {
      mx,
      my,
      mw,
      mh,
      mmLeft: viewW - mw - 18,
      mmTop: 0,
      mmRight: viewW,
      mmBottom: 14 + mh + 12,
    };
  }

  _overlapsMinimap(worldX, worldY, halfW, topOff, botOff, mmRect) {
    if (!mmRect) return false;
    const sx = worldX - Math.round(this.camX);
    const sy = worldY - Math.round(this.camY);
    const left = sx - halfW;
    const right = sx + halfW;
    const top = sy + topOff;
    const bottom = sy + botOff;
    return right >= mmRect.mmLeft && left <= mmRect.mmRight && bottom >= mmRect.mmTop && top <= mmRect.mmBottom;
  }

  _getActiveQuestTarget(state) {
    const completed = state.completedQuests || {};
    for (const q of QUESTS) {
      if (completed[q.id]) continue;
      if (q.objective?.type === 'defeat_enemy' && q.objective.enemyId) {
        const sq = ENEMY_SQUADS.find(e => e.id === q.objective.enemyId);
        if (sq && !state.cooldownEnemies[sq.id]) return sq;
      }
    }
    return null;
  }

  _drawQuestTracker(ctx, state, viewW, mmRect, time = 0) {
    if (!QUESTS.length) return;
    let claimableQuest = null;
    let firstIncomplete = null;
    let firstProg = null;

    for (const q of QUESTS) {
      const prog = getQuestProgress(state, q);
      if (prog.completed) continue;
      if (prog.ready && !claimableQuest) {
        claimableQuest = q;
      }
      if (!firstIncomplete) {
        firstIncomplete = q;
        firstProg = prog;
      }
    }

    if (!claimableQuest && !firstIncomplete) return;

    const isClaimable = !!claimableQuest;
    let text = '';
    if (isClaimable) {
      text = 'Quest ready to claim in Town';
    } else {
      const q = firstIncomplete;
      const cleanTitle = q.title.replace(/\s*\[[^\]]+\]\s*/g, '').trim();
      const progStr = `${firstProg.current}/${firstProg.target}`;
      text = `${cleanTitle} (${progStr})`;
    }

    ctx.save();
    const compact = viewW < 500;
    ctx.font = compact ? `600 11px ${UI_FONT}` : `600 12px ${UI_FONT}`;
    const maxAvailW = Math.max(120, Math.min(280, (mmRect ? mmRect.mmLeft : viewW - 120) - 22));
    const padX = compact ? 10 : 12;
    const dotSpace = 12;
    let displayText = text;
    if (ctx.measureText(displayText).width + padX * 2 + dotSpace > maxAvailW) {
      while (displayText.length > 8 && ctx.measureText(`${displayText}…`).width + padX * 2 + dotSpace > maxAvailW) {
        displayText = displayText.slice(0, -1);
      }
      displayText = `${displayText.trim()}…`;
    }
    const pillW = Math.min(maxAvailW, Math.ceil(ctx.measureText(displayText).width) + padX * 2 + dotSpace);
    const pillH = compact ? 24 : 26;
    const px = 12;
    const py = 12;

    this._plate(ctx, px, py, pillW, pillH, isClaimable ? 'rgba(250, 204, 21, 0.65)' : 'rgba(148, 163, 184, 0.35)', 7);

    // Clean status indicator dot
    ctx.fillStyle = isClaimable ? '#facc15' : '#38bdf8';
    ctx.beginPath();
    ctx.arc(px + padX + 3, py + pillH / 2, 3, 0, TAU);
    ctx.fill();

    ctx.fillStyle = isClaimable ? '#fde68a' : '#f1f5f9';
    ctx.textAlign = 'left';
    ctx.fillText(displayText, px + padX + dotSpace, py + pillH / 2 + 4);
    ctx.restore();
  }

  drawMinimap(ctx, state, viewW, viewH, time = 0) {
    const { mx, my, mw, mh } = this._getMinimapRect(viewW, viewH);
    const sx = mw / WORLD_W;
    const sy = mh / WORLD_H;

    ctx.save();

    // Clean dark-slate minimap frame with subtle 1px border
    ctx.fillStyle = PANEL;
    ctx.beginPath();
    ctx.roundRect(mx - 4, my - 4, mw + 8, mh + 8, 8);
    ctx.fill();
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.35)';
    ctx.lineWidth = 1;
    ctx.stroke();

    // Clipped map area
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(mx, my, mw, mh, 6);
    ctx.clip();

    ctx.drawImage(this._getMinimapArt(), mx, my, mw, mh);

    // Uncollected Bronze cache dots
    for (const b of BRONZE_CACHES) {
      if (state.collectedBronze?.[b.id]) continue;
      ctx.fillStyle = '#d98a54';
      ctx.beginPath();
      ctx.arc(mx + b.x * sx, my + b.y * sy, 1.8, 0, Math.PI * 2);
      ctx.fill();
    }

    // Unopened Chest gold dots
    for (const ch of CHESTS) {
      if (state.openedChests[ch.id]) continue;
      ctx.fillStyle = '#facc15';
      ctx.beginPath();
      ctx.arc(mx + ch.x * sx, my + ch.y * sy, 2, 0, Math.PI * 2);
      ctx.fill();
    }

    // Glowing Town beacon
    const tx = mx + TOWN.x * sx;
    const ty = my + TOWN.y * sy;
    ctx.fillStyle = 'rgba(15, 23, 42, 0.7)';
    ctx.beginPath();
    ctx.arc(tx, ty, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#38bdf8';
    ctx.beginPath();
    ctx.arc(tx, ty, 3.6, 0, Math.PI * 2);
    ctx.fill();

    // Active quest target pulsing golden beacon
    const questTarget = this._getActiveQuestTarget(state);
    if (questTarget) {
      const qx = mx + questTarget.x * sx;
      const qy = my + questTarget.y * sy;
      const qp = (time * 1.4) % 1;
      ctx.strokeStyle = `rgba(250, 204, 21, ${(1 - qp) * 0.95})`;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(qx, qy, 3 + qp * 9, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Enemy dots & pulsing Boss diamonds
    for (const sq of ENEMY_SQUADS) {
      if (state.cooldownEnemies[sq.id]) continue;
      const ex = mx + sq.x * sx;
      const ey = my + sq.y * sy;
      if (sq.boss) {
        const s = 3.8 + Math.sin(time * 4.5) * 0.7;
        ctx.fillStyle = '#e879f9';
        ctx.beginPath();
        ctx.moveTo(ex, ey - s);
        ctx.lineTo(ex + s, ey);
        ctx.lineTo(ex, ey + s);
        ctx.lineTo(ex - s, ey);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#facc15';
        ctx.lineWidth = 1;
        ctx.stroke();
      } else {
        ctx.fillStyle = '#ff5a6a';
        ctx.beginPath();
        ctx.arc(ex, ey, 2.3, 0, Math.PI * 2);
        ctx.strokeStyle = INK;
        ctx.lineWidth = 1.4;
        ctx.stroke();
        ctx.fill();
      }
    }

    // Camera viewport frame
    ctx.strokeStyle = 'rgba(241, 245, 249, 0.55)';
    ctx.lineWidth = 1;
    ctx.strokeRect(
      mx + Math.max(0, this.camX) * sx,
      my + Math.max(0, this.camY) * sy,
      Math.min(WORLD_W, viewW) * sx,
      Math.min(WORLD_H, viewH) * sy
    );

    // Crisp white directional player arrow
    const plx = mx + state.player.x * sx;
    const ply = my + state.player.y * sy;
    const faceDir = state.player.facing >= 0 ? 1 : -1;
    ctx.save();
    ctx.translate(plx, ply);
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(faceDir * 4.8, 0);
    ctx.lineTo(-faceDir * 3.4, -3.2);
    ctx.lineTo(-faceDir * 1.6, 0);
    ctx.lineTo(-faceDir * 3.4, 3.2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    ctx.restore();
    ctx.restore();
  }

  /** The terrain painting itself, shrunk, with roads, river and bridges drawn in. */
  _getMinimapArt() {
    if (this._minimapArt) return this._minimapArt;
    const k = 0.2;
    const cv = makeCanvas(WORLD_W * k, WORLD_H * k);
    const c = cv.getContext('2d');
    c.imageSmoothingQuality = 'high';
    const f = terrainField().canvas;
    c.drawImage(f, 0, 0, f.width * 5 * k, f.height * 5 * k);
    c.scale(k, k);
    c.fillStyle = '#d9b681';
    for (const p of PROPS) if (p.type === 'road') c.fillRect(p.x - 4, p.y - 4, p.w + 8, p.h + 8);
    c.fillStyle = '#3fa4dc';
    c.fillRect(RIVER.x - 6, 0, RIVER.w + 12, WORLD_H);
    c.fillStyle = '#a8713f';
    for (const p of PROPS) if (p.type === 'bridge') c.fillRect(p.x, p.y, p.w, p.h);
    c.fillStyle = '#ff6a2a';
    for (const p of PROPS) if (p.type === 'lava_pool') { c.beginPath(); c.arc(p.x, p.y, p.r, 0, TAU); c.fill(); }
    c.fillStyle = '#d6c19b';
    c.beginPath(); c.arc(TOWN.x, TOWN.y, TOWN.radius, 0, TAU); c.fill();
    c.strokeStyle = '#5e544c';
    c.lineWidth = 22;
    c.stroke();
    this._minimapArt = cv;
    return cv;
  }

  _drawPromptPill(ctx, nearbyPrompt, viewW, viewH, time) {
    ctx.save();
    ctx.font = `600 12.5px ${UI_FONT}`;
    const tw = ctx.measureText(nearbyPrompt).width;
    const bw = Math.min(viewW - 24, tw + 28);
    const bx = (viewW - bw) / 2;
    const by = viewH - 44;
    this._plate(ctx, bx, by, bw, 30, 'rgba(56, 189, 248, 0.55)', 8);
    ctx.fillStyle = '#f8fafc';
    ctx.textAlign = 'center';
    ctx.fillText(nearbyPrompt, viewW / 2, by + 19.2, bw - 20);
    ctx.restore();
  }
}
