import { CHAR_BY_ID } from '../data/characters.js';
import { ELEMENTS } from '../data/elements.js';
import { MATERIALS } from '../data/items.js';
import { QUESTS } from '../data/quests.js';
import { BIOMES, CHESTS, ENEMY_SQUADS, MATERIAL_NODES, PROPS, TOWN, WORLD_H, WORLD_W } from '../data/world.js';
import { drawCharacterBody } from './sprites.js';
import { getQuestProgress } from './state.js';

const TIER_COLORS = {
  1: '#4ade80',
  2: '#38bdf8',
  3: '#f59e0b',
  4: '#c084fc',
  5: '#facc15',
};

const BIOME_AMBIENT = {
  meadow: { color: '#fef08a', glow: 'rgba(190, 242, 100, 0.35)', mode: 'firefly' },
  quarry: { color: '#e7e5e4', glow: 'rgba(214, 211, 209, 0.25)', mode: 'dust' },
  gale:   { color: '#ccfbf1', glow: 'rgba(94, 234, 212, 0.30)',  mode: 'wind' },
  river:  { color: '#bae6fd', glow: 'rgba(56, 189, 248, 0.32)',  mode: 'mist' },
  ember:  { color: '#fb923c', glow: 'rgba(249, 115, 22, 0.45)',  mode: 'ember' },
  ruins:  { color: '#e879f9', glow: 'rgba(192, 132, 252, 0.42)', mode: 'prism' },
};

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function inferEnemyShape(u) {
  if (u.shape) return u.shape;
  if (u.element === 'earth') return 'bulwark';
  if (u.element === 'fire') return 'flame';
  if (u.element === 'wind') return 'winged';
  if (u.element === 'prism') return 'prism';
  if (u.element === 'aether') return 'aether';
  return u.row === 'front' ? 'lancer' : 'mystic';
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

    // Pre-generate deterministic terrain micro-details & road pebbles once
    this._terrainPatches = this._buildTerrainPatches();
    this._biomeDetails = this._buildBiomeDetails();
    this._roadPebbles = this._buildRoadPebbles();
    this._ambientSeeds = this._buildAmbientSeeds();
  }

  _buildTerrainPatches() {
    const patches = [];
    const rand = mulberry32(104729);
    for (const b of BIOMES) {
      // Soft feather blobs near borders and interior color variation
      const count = Math.round((b.w * b.h) / 26000);
      for (let i = 0; i < count; i++) {
        const px = b.x - 36 + rand() * (b.w + 72);
        const py = b.y - 36 + rand() * (b.h + 72);
        const rx = 55 + rand() * 95;
        const ry = 36 + rand() * 68;
        const isEdge = px < b.x + 70 || px > b.x + b.w - 70 || py < b.y + 70 || py > b.y + b.h - 70;
        patches.push({
          biome: b.id,
          x: px,
          y: py,
          rx,
          ry,
          color: isEdge ? b.ground : b.accent,
          alpha: isEdge ? 0.52 : (0.28 + rand() * 0.25),
        });
      }
    }
    return patches;
  }

  _buildBiomeDetails() {
    const details = [];
    const rand = mulberry32(88317);
    const river = PROPS.find(p => p.type === 'river');
    const roads = PROPS.filter(p => p.type === 'road');

    const isClear = (x, y) => {
      if (Math.hypot(x - TOWN.x, y - TOWN.y) < TOWN.radius + 22) return false;
      if (river && x > river.x - 16 && x < river.x + river.w + 16) return false;
      for (const r of roads) {
        if (x > r.x - 10 && x < r.x + r.w + 10 && y > r.y - 10 && y < r.y + r.h + 10) return false;
      }
      return true;
    };

    for (const b of BIOMES) {
      const targetCount = Math.round((b.w * b.h) / 7200);
      for (let i = 0; i < targetCount; i++) {
        const x = b.x + 22 + rand() * (b.w - 44);
        const y = b.y + 22 + rand() * (b.h - 44);
        if (!isClear(x, y)) continue;
        const roll = rand();
        const variant = Math.floor(rand() * 4);
        const size = 0.75 + rand() * 0.65;
        const phase = rand() * Math.PI * 2;
        details.push({ biome: b.id, x, y, roll, variant, size, phase });
      }
    }
    return details;
  }

  _buildRoadPebbles() {
    const pebbles = [];
    const rand = mulberry32(55109);
    const roads = PROPS.filter(p => p.type === 'road');
    for (const p of roads) {
      const horiz = p.w > p.h;
      const len = horiz ? p.w : p.h;
      const step = 28;
      for (let d = 14; d < len - 14; d += step) {
        const side = rand() > 0.5 ? 1 : -1;
        const x = horiz ? p.x + d + (rand() - 0.5) * 14 : p.x + p.w / 2 + side * (p.w * 0.42 + (rand() - 0.5) * 6);
        const y = horiz ? p.y + p.h / 2 + side * (p.h * 0.42 + (rand() - 0.5) * 6) : p.y + d + (rand() - 0.5) * 14;
        // Skip pebbles falling inside an intersecting road's interior
        const inOtherRoad = roads.some(o => o !== p && x > o.x + 3 && x < o.x + o.w - 3 && y > o.y + 3 && y < o.y + o.h - 3);
        if (inOtherRoad) continue;
        pebbles.push({
          x,
          y,
          rx: 2.5 + rand() * 3.5,
          ry: 1.8 + rand() * 2.4,
          shade: rand() > 0.45 ? '#cbb38a' : '#6b553b',
        });
      }
    }
    return pebbles;
  }

  _buildAmbientSeeds() {
    const seeds = [];
    const rand = mulberry32(42913);
    for (let i = 0; i < 42; i++) {
      seeds.push({
        u: rand(),
        v: rand(),
        speed: 0.45 + rand() * 0.85,
        size: 1.6 + rand() * 2.4,
        phase: rand() * Math.PI * 2,
      });
    }
    return seeds;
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

    // Smooth camera follow with velocity look-ahead & first-frame/teleport snap
    const lookX = (moveMeta.vx || 0) * 44;
    const lookY = (moveMeta.vy || 0) * 32;
    const targetCamX = viewW >= WORLD_W
      ? (WORLD_W - viewW) / 2
      : Math.max(0, Math.min(WORLD_W - viewW, state.player.x + lookX - viewW / 2));
    const targetCamY = viewH >= WORLD_H
      ? (WORLD_H - viewH) / 2
      : Math.max(0, Math.min(WORLD_H - viewH, state.player.y + lookY - viewH / 2));

    if (!this.camInitialized || jumped) {
      this.camX = targetCamX;
      this.camY = targetCamY;
      this.camInitialized = true;
    } else {
      const smooth = 1 - Math.exp(-7.5 * dt);
      this.camX += (targetCamX - this.camX) * smooth;
      this.camY += (targetCamY - this.camY) * smooth;
    }

    const vLeft = this.camX - 110;
    const vRight = this.camX + viewW + 110;
    const vTop = this.camY - 110;
    const vBot = this.camY + viewH + 110;
    const inView = (x, y, pad = 90) =>
      x >= this.camX - pad && x <= this.camX + viewW + pad &&
      y >= this.camY - pad && y <= this.camY + viewH + pad;
    const mmRect = this._getMinimapRect(viewW, viewH);

    // Outer backdrop (visible only if viewport exceeds world bounds)
    ctx.fillStyle = '#0d1524';
    ctx.fillRect(0, 0, viewW, viewH);

    ctx.save();
    ctx.translate(-Math.round(this.camX), -Math.round(this.camY));

    // 1. Base world terrain + organic feathered biomes
    this._drawBiomes(ctx, vLeft, vRight, vTop, vBot, time);

    // 2. Bordered cobblestone/dirt roads + crossroads signpost
    this._drawRoads(ctx, vLeft, vRight, vTop, vBot);

    // 3. Animated river & sturdy timber bridges
    this._drawRiverAndBridges(ctx, vLeft, vRight, vTop, vBot, time);

    // 4. Ground-level lava pools (glowing magma & bubbles)
    for (const p of PROPS) {
      if (p.type === 'lava_pool' && inView(p.x, p.y, p.r + 60)) {
        this._drawLavaPool(ctx, p, time);
      }
    }

    // 5. Hearthhaven Town Hub
    if (inView(TOWN.x, TOWN.y, TOWN.radius + 140)) {
      this.drawTown(ctx, time, mmRect);
    }

    // 6. Tap-to-Move glowing waypoint & dotted path hint
    if (moveTarget) {
      this._drawMoveTarget(ctx, state.player.x, state.player.y, moveTarget, time);
    }

    // 7. Footstep dust puffs
    for (const puff of this.dustPuffs) {
      const k = puff.t / puff.dur;
      ctx.save();
      ctx.globalAlpha = Math.max(0, (1 - k) * 0.75);
      ctx.fillStyle = puff.color;
      ctx.beginPath();
      ctx.arc(puff.x, puff.y, puff.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 8. Y-Sorted 2.5D Layer: Trees, Rocks, Pillars, Material Nodes, Chests, Enemy Squads & Player Party Train
    const drawables = [];

    for (const p of PROPS) {
      if (p.type === 'tree' || p.type === 'rock' || p.type === 'pillar') {
        if (!inView(p.x, p.y, 100)) continue;
        drawables.push({
          y: p.y + (p.type === 'tree' ? 14 : 10),
          draw: () => {
            if (p.type === 'tree') this._drawTree(ctx, p, time);
            else if (p.type === 'rock') this._drawRock(ctx, p);
            else this._drawPillar(ctx, p, time);
          },
        });
      }
    }

    for (const node of MATERIAL_NODES) {
      if (state.gatheredNodes[node.id]) continue;
      if (!inView(node.x, node.y, 70)) continue;
      drawables.push({
        y: node.y + 8,
        draw: () => this._drawMaterialNode(ctx, node, time, mmRect),
      });
    }

    for (const ch of CHESTS) {
      if (!inView(ch.x, ch.y, 70)) continue;
      drawables.push({
        y: ch.y + 8,
        draw: () => this._drawChest(ctx, ch, !!state.openedChests[ch.id], time, mmRect),
      });
    }

    for (const sq of ENEMY_SQUADS) {
      if (!inView(sq.x, sq.y, 140)) continue;
      drawables.push({
        y: sq.y + 12,
        draw: () => this._drawEnemySquad(ctx, sq, !!state.cooldownEnemies[sq.id], time, mmRect),
      });
    }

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
        // Glowing directional player compass ring
        const ringPulse = 0.75 + Math.sin(time * 4) * 0.25;
        ctx.strokeStyle = `rgba(56, 189, 248, ${0.75 * ringPulse})`;
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.ellipse(px, py + 17, 25, 9.5, 0, 0, Math.PI * 2);
        ctx.stroke();

        ctx.strokeStyle = 'rgba(186, 230, 253, 0.35)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.ellipse(px, py + 17, 30, 11.5, 0, 0, Math.PI * 2);
        ctx.stroke();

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

        // Crisp floating squad tag
        ctx.fillStyle = 'rgba(10, 17, 32, 0.84)';
        ctx.beginPath();
        ctx.roundRect(px - 30, py - 48, 60, 17, 999);
        ctx.fill();
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.6)';
        ctx.lineWidth = 1.1;
        ctx.stroke();
        ctx.fillStyle = '#bae6fd';
        ctx.font = '800 9.5px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(leadDef.name.toUpperCase(), px, py - 36.5);
      },
    });

    drawables.sort((a, b) => a.y - b.y);
    for (const d of drawables) d.draw();

    // Town lantern floating motes (drawn above buildings/trees)
    if (inView(TOWN.x, TOWN.y, TOWN.radius + 100)) {
      this._drawTownMotes(ctx, time);
    }

    ctx.restore();

    // 9. Ambient Biome Particles + Atmospheric Edge Vignette (screen-space)
    const activeBiome = this.getBiomeAt(state.player.x, state.player.y);
    this._drawAmbientParticles(ctx, activeBiome.id, viewW, viewH, time);
    this._drawVignette(ctx, viewW, viewH);

    // 10. Sleek Minimap (top-right) & Active Quest Tracker Pill (top-left)
    this.drawMinimap(ctx, state, viewW, viewH, time);
    this._drawQuestTracker(ctx, state, viewW, mmRect, time);

    // 11. Contextual Action Pill (bottom center)
    if (nearbyPrompt) {
      this._drawPromptPill(ctx, nearbyPrompt, viewW, viewH, time);
    }
  }

  _drawBiomes(ctx, vLeft, vRight, vTop, vBot, time) {
    ctx.fillStyle = '#1b3024';
    ctx.fillRect(0, 0, WORLD_W, WORLD_H);

    // Base fills
    for (const b of BIOMES) {
      if (b.x + b.w < vLeft || b.x > vRight || b.y + b.h < vTop || b.y > vBot) continue;
      ctx.fillStyle = b.ground;
      ctx.fillRect(b.x, b.y, b.w, b.h);
    }

    // Soft feathered biome transition & dappled light patches
    for (const p of this._terrainPatches) {
      if (p.x + p.rx < vLeft || p.x - p.rx > vRight || p.y + p.ry < vTop || p.y - p.ry > vBot) continue;
      ctx.save();
      ctx.globalAlpha = p.alpha;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, p.rx, p.ry, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Soft radial transition gradients along major biome seams
    ctx.save();
    for (const b of BIOMES) {
      if (b.x + b.w < vLeft - 120 || b.x > vRight + 120 || b.y + b.h < vTop - 120 || b.y > vBot + 120) continue;
      const cx = b.x + b.w * 0.5;
      const cy = b.y + b.h * 0.5;
      const rad = Math.max(b.w, b.h) * 0.58;
      const g = ctx.createRadialGradient(cx, cy, rad * 0.12, cx, cy, rad);
      g.addColorStop(0, 'rgba(255,255,255,0.045)');
      g.addColorStop(0.75, 'rgba(0,0,0,0)');
      g.addColorStop(1, 'rgba(0,0,0,0.12)');
      ctx.fillStyle = g;
      ctx.fillRect(b.x, b.y, b.w, b.h);
    }
    ctx.restore();

    // Deterministic biome micro-details (viewport culled)
    for (const d of this._biomeDetails) {
      if (d.x < vLeft || d.x > vRight || d.y < vTop || d.y > vBot) continue;
      const s = d.size;
      if (d.biome === 'meadow') {
        if (d.roll < 0.52) {
          // Swaying grass blades
          const sway = Math.sin(time * 2.2 + d.phase) * 2.2;
          ctx.strokeStyle = d.variant % 2 === 0 ? '#4d8c5c' : '#3d784c';
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.moveTo(d.x - 3 * s, d.y + 2);
          ctx.quadraticCurveTo(d.x - 4 * s + sway, d.y - 4 * s, d.x - 5 * s + sway, d.y - 7 * s);
          ctx.moveTo(d.x, d.y + 2);
          ctx.quadraticCurveTo(d.x + sway, d.y - 5 * s, d.x + 1 * s + sway, d.y - 9 * s);
          ctx.moveTo(d.x + 3 * s, d.y + 2);
          ctx.quadraticCurveTo(d.x + 4 * s + sway, d.y - 4 * s, d.x + 6 * s + sway, d.y - 6 * s);
          ctx.stroke();
        } else if (d.roll < 0.80) {
          // Tiny wildflowers
          const flowerCols = ['#fef08a', '#fbcfe8', '#bae6fd', '#fde68a'];
          ctx.fillStyle = '#3f7c50';
          ctx.beginPath();
          ctx.arc(d.x, d.y + 1, 3 * s, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = flowerCols[d.variant];
          ctx.beginPath();
          ctx.arc(d.x - 2 * s, d.y - 1, 1.8 * s, 0, Math.PI * 2);
          ctx.arc(d.x + 2.2 * s, d.y + 0.5, 1.5 * s, 0, Math.PI * 2);
          ctx.arc(d.x, d.y - 2.4 * s, 1.6 * s, 0, Math.PI * 2);
          ctx.fill();
        } else {
          // Smooth meadow pebble
          ctx.fillStyle = 'rgba(203, 213, 225, 0.28)';
          ctx.beginPath();
          ctx.ellipse(d.x, d.y, 4 * s, 2.5 * s, 0.2, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (d.biome === 'quarry') {
        if (d.roll < 0.55) {
          // Cracked flagstones
          ctx.fillStyle = 'rgba(115, 102, 86, 0.42)';
          ctx.strokeStyle = 'rgba(38, 33, 28, 0.45)';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.roundRect(d.x - 9 * s, d.y - 6 * s, 18 * s, 12 * s, 2.5);
          ctx.fill();
          ctx.stroke();
          ctx.beginPath();
          ctx.moveTo(d.x - 3 * s, d.y - 6 * s);
          ctx.lineTo(d.x + 2 * s, d.y + 1 * s);
          ctx.lineTo(d.x + 6 * s, d.y + 6 * s);
          ctx.stroke();
        } else {
          // Mineral scree pebbles
          ctx.fillStyle = d.variant === 0 ? 'rgba(245, 158, 11, 0.35)' : 'rgba(168, 162, 158, 0.4)';
          ctx.beginPath();
          ctx.ellipse(d.x, d.y, 3.6 * s, 2.2 * s, d.phase, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (d.biome === 'gale') {
        if (d.roll < 0.68) {
          // Swirling wind-grass
          const gust = Math.sin(time * 4.5 + d.phase + d.x * 0.01) * 4.5;
          ctx.strokeStyle = 'rgba(94, 234, 212, 0.36)';
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.moveTo(d.x - 5 * s, d.y + 2);
          ctx.quadraticCurveTo(d.x + gust, d.y - 5 * s, d.x + 8 * s + gust, d.y - 7 * s);
          ctx.stroke();
        } else {
          // Small stacked stone cairn
          ctx.fillStyle = 'rgba(0,0,0,0.24)';
          ctx.beginPath();
          ctx.ellipse(d.x, d.y + 4, 6 * s, 2.5 * s, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#64748b';
          ctx.beginPath(); ctx.ellipse(d.x, d.y + 2, 5.2 * s, 2.8 * s, 0, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = '#94a3b8';
          ctx.beginPath(); ctx.ellipse(d.x, d.y - 1.5 * s, 3.6 * s, 2.1 * s, 0, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = '#cbd5e1';
          ctx.beginPath(); ctx.ellipse(d.x, d.y - 4.2 * s, 2.2 * s, 1.5 * s, 0, 0, Math.PI * 2); ctx.fill();
        }
      } else if (d.biome === 'river') {
        if (d.roll < 0.55) {
          // Swaying river reeds
          const sway = Math.sin(time * 2.6 + d.phase) * 2.5;
          ctx.strokeStyle = '#38767d';
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.moveTo(d.x - 2, d.y + 4);
          ctx.lineTo(d.x - 2 + sway, d.y - 8 * s);
          ctx.moveTo(d.x + 2.5, d.y + 4);
          ctx.lineTo(d.x + 3 + sway, d.y - 6 * s);
          ctx.stroke();
          ctx.fillStyle = '#5c4033';
          ctx.beginPath();
          ctx.ellipse(d.x - 2 + sway, d.y - 8 * s, 1.6, 3.2, 0.1, 0, Math.PI * 2);
          ctx.fill();
        } else {
          // Wet glossy river stones / shallow puddle
          ctx.fillStyle = d.variant === 0 ? 'rgba(56, 189, 248, 0.16)' : 'rgba(148, 163, 184, 0.35)';
          ctx.beginPath();
          ctx.ellipse(d.x, d.y, (d.variant === 0 ? 11 : 4.2) * s, (d.variant === 0 ? 5.5 : 2.6) * s, 0, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (d.biome === 'ember') {
        if (d.roll < 0.48) {
          // Glowing magma fissures
          const pulse = 0.55 + Math.sin(time * 3.1 + d.phase) * 0.35;
          ctx.strokeStyle = `rgba(249, 115, 22, ${0.55 * pulse})`;
          ctx.lineWidth = 2.6;
          ctx.beginPath();
          ctx.moveTo(d.x - 9 * s, d.y + 3 * s);
          ctx.lineTo(d.x - 1 * s, d.y - 1 * s);
          ctx.lineTo(d.x + 8 * s, d.y - 4 * s);
          ctx.stroke();
          ctx.strokeStyle = `rgba(253, 224, 71, ${0.65 * pulse})`;
          ctx.lineWidth = 1;
          ctx.stroke();
        } else {
          // Charred basalt shards
          ctx.fillStyle = 'rgba(28, 18, 16, 0.55)';
          ctx.beginPath();
          ctx.moveTo(d.x, d.y - 4 * s);
          ctx.lineTo(d.x + 5 * s, d.y + 2 * s);
          ctx.lineTo(d.x - 4 * s, d.y + 3 * s);
          ctx.closePath();
          ctx.fill();
        }
      } else if (d.biome === 'ruins') {
        if (d.roll < 0.52) {
          // Ancient carved prism mosaic tiles
          const glow = 0.45 + Math.sin(time * 2.2 + d.phase) * 0.25;
          ctx.strokeStyle = `rgba(167, 139, 250, ${0.28 * glow})`;
          ctx.fillStyle = 'rgba(76, 61, 115, 0.32)';
          ctx.lineWidth = 1.1;
          ctx.beginPath();
          ctx.moveTo(d.x, d.y - 8 * s);
          ctx.lineTo(d.x + 8 * s, d.y);
          ctx.lineTo(d.x, d.y + 8 * s);
          ctx.lineTo(d.x - 8 * s, d.y);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        } else {
          // Faint arcane rune ring
          ctx.strokeStyle = 'rgba(232, 121, 249, 0.16)';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.arc(d.x, d.y, 7 * s, 0, Math.PI * 2);
          ctx.stroke();
        }
      }
    }

    // Subtle etched biome watermarks
    ctx.save();
    for (const b of BIOMES) {
      if (b.x + b.w < vLeft || b.x > vRight || b.y + b.h < vTop || b.y > vBot) continue;
      ctx.fillStyle = 'rgba(255, 255, 255, 0.095)';
      ctx.font = '800 18px system-ui, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(`◆ ${b.name.toUpperCase()}`, b.x + 28, b.y + 40);
    }
    ctx.restore();
  }

  _drawRoads(ctx, vLeft, vRight, vTop, vBot) {
    const roads = PROPS.filter(p => p.type === 'road');
    // Pass 1: Opaque earthy outer shoulder (merges cleanly at intersections with zero double-alpha)
    ctx.fillStyle = '#4e3b26';
    for (const p of roads) {
      if (p.x + p.w < vLeft || p.x > vRight || p.y + p.h < vTop || p.y > vBot) continue;
      ctx.beginPath();
      ctx.roundRect(p.x - 5, p.y - 5, p.w + 10, p.h + 10, 16);
      ctx.fill();
    }
    // Pass 2: Main packed dirt/cobble road base (opaque)
    ctx.fillStyle = '#977a50';
    for (const p of roads) {
      if (p.x + p.w < vLeft || p.x > vRight || p.y + p.h < vTop || p.y > vBot) continue;
      ctx.beginPath();
      ctx.roundRect(p.x, p.y, p.w, p.h, 12);
      ctx.fill();
    }
    // Pass 3: Opaque warm sandy center path across all roads (zero intersection overlap square!)
    ctx.fillStyle = '#b89b6b';
    for (const p of roads) {
      if (p.x + p.w < vLeft || p.x > vRight || p.y + p.h < vTop || p.y > vBot) continue;
      const horiz = p.w > p.h;
      const insetX = horiz ? 8 : p.w * 0.22;
      const insetY = horiz ? p.h * 0.22 : 8;
      ctx.beginPath();
      ctx.roundRect(p.x + insetX, p.y + insetY, p.w - insetX * 2, p.h - insetY * 2, 8);
      ctx.fill();
    }
    // Pass 4: Edge cobble pebbles
    for (const pb of this._roadPebbles) {
      if (pb.x < vLeft || pb.x > vRight || pb.y < vTop || pb.y > vBot) continue;
      ctx.fillStyle = pb.shade;
      ctx.beginPath();
      ctx.ellipse(pb.x, pb.y, pb.rx, pb.ry, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    // Pass 5: Cute wooden crossroads signpost near the main western junction (667, 858)
    const sx = 706;
    const sy = 814;
    if (sx >= vLeft && sx <= vRight && sy >= vTop && sy <= vBot) {
      this._drawCrossroadsSignpost(ctx, sx, sy);
    }
  }

  _drawCrossroadsSignpost(ctx, x, y) {
    ctx.save();
    ctx.translate(x, y);

    // Ground shadow
    ctx.fillStyle = 'rgba(0, 0, 0, 0.30)';
    ctx.beginPath();
    ctx.ellipse(2, 10, 12, 4.5, 0, 0, Math.PI * 2);
    ctx.fill();

    // Small base grass tuft & stone wedge
    ctx.fillStyle = '#6b645c';
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.ellipse(-4, 9, 4.5, 2.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Vertical timber post
    ctx.fillStyle = '#6b4226';
    ctx.beginPath();
    ctx.roundRect(-3, -24, 6, 33, 2);
    ctx.fill();
    ctx.fillStyle = '#8d5b36';
    ctx.fillRect(-1.8, -23, 2, 30);
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(-3, -24, 6, 33, 2);
    ctx.stroke();

    // Lower arrow board pointing left (toward Hearthhaven)
    ctx.fillStyle = '#a46c3a';
    ctx.beginPath();
    ctx.moveTo(4, -10);
    ctx.lineTo(-14, -10);
    ctx.lineTo(-19, -6.5);
    ctx.lineTo(-14, -3);
    ctx.lineTo(4, -3);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1.3;
    ctx.stroke();
    // Tiny wood grain notch
    ctx.strokeStyle = '#5c3418';
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.moveTo(-11, -6.5);
    ctx.lineTo(1, -6.5);
    ctx.stroke();

    // Upper arrow board pointing right (east toward River & Ruins)
    ctx.fillStyle = '#ba7d44';
    ctx.beginPath();
    ctx.moveTo(-4, -21);
    ctx.lineTo(15, -21);
    ctx.lineTo(20, -17.5);
    ctx.lineTo(15, -14);
    ctx.lineTo(-4, -14);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1.3;
    ctx.stroke();
    ctx.strokeStyle = '#5c3418';
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.moveTo(-1, -17.5);
    ctx.lineTo(12, -17.5);
    ctx.stroke();

    // Post cap & nail dots
    ctx.fillStyle = '#d49a60';
    ctx.beginPath();
    ctx.arc(0, -24.5, 3.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    ctx.fillStyle = '#1e293b';
    ctx.beginPath();
    ctx.arc(0, -17.5, 1.1, 0, Math.PI * 2);
    ctx.arc(0, -6.5, 1.1, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  _drawRiverAndBridges(ctx, vLeft, vRight, vTop, vBot, time) {
    for (const p of PROPS) {
      if (p.type !== 'river') continue;
      if (p.x + p.w + 20 < vLeft || p.x - 20 > vRight) continue;

      // Damp shoreline & dark undercut banks
      ctx.fillStyle = 'rgba(20, 42, 52, 0.65)';
      ctx.fillRect(p.x - 12, p.y, p.w + 24, p.h);
      ctx.fillStyle = '#0d3b5c';
      ctx.fillRect(p.x - 4, p.y, p.w + 8, p.h);

      // Rich layered water gradient
      const wg = ctx.createLinearGradient(p.x, 0, p.x + p.w, 0);
      wg.addColorStop(0, '#134e78');
      wg.addColorStop(0.22, '#1a6da3');
      wg.addColorStop(0.5, '#2489c4');
      wg.addColorStop(0.78, '#1a6da3');
      wg.addColorStop(1, '#124970');
      ctx.fillStyle = wg;
      ctx.fillRect(p.x, p.y, p.w, p.h);

      // Edge foam ribbons
      ctx.strokeStyle = 'rgba(224, 242, 254, 0.34)';
      ctx.lineWidth = 2.5;
      const startY = Math.max(0, Math.floor((vTop - 60) / 40) * 40);
      const endY = Math.min(p.h, vBot + 60);
      ctx.beginPath();
      for (let ry = startY; ry <= endY; ry += 20) {
        const wave = Math.sin(ry * 0.045 - time * 2.8) * 3;
        if (ry === startY) ctx.moveTo(p.x + 6 + wave, ry);
        else ctx.lineTo(p.x + 6 + wave, ry);
      }
      ctx.stroke();

      ctx.beginPath();
      for (let ry = startY; ry <= endY; ry += 20) {
        const wave = Math.cos(ry * 0.045 - time * 2.6) * 3;
        if (ry === startY) ctx.moveTo(p.x + p.w - 6 + wave, ry);
        else ctx.lineTo(p.x + p.w - 6 + wave, ry);
      }
      ctx.stroke();

      // Scrolling shimmering water currents & sunlight glints
      const off = (time * 38) % 84;
      for (let ry = startY - 84; ry < endY + 84; ry += 84) {
        const y1 = ry + off;
        ctx.fillStyle = 'rgba(186, 230, 253, 0.24)';
        ctx.beginPath();
        ctx.roundRect(p.x + 18, y1, 34, 4, 2);
        ctx.roundRect(p.x + 56, y1 + 36, 32, 3.5, 2);
        ctx.roundRect(p.x + 34, y1 + 60, 22, 3, 1.5);
        ctx.fill();

        const sparkle = 0.25 + Math.max(0, Math.sin(time * 4 + ry * 0.13)) * 0.65;
        ctx.fillStyle = `rgba(240, 249, 255, ${sparkle})`;
        ctx.beginPath();
        ctx.arc(p.x + 38 + Math.sin(ry) * 18, y1 + 18, 1.8, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Sturdy Timber Bridges
    for (const p of PROPS) {
      if (p.type !== 'bridge') continue;
      if (p.x + p.w < vLeft || p.x > vRight || p.y + p.h < vTop || p.y > vBot) continue;

      // Cast drop shadow onto water
      ctx.fillStyle = 'rgba(4, 18, 32, 0.45)';
      ctx.beginPath();
      ctx.roundRect(p.x + 4, p.y + 8, p.w, p.h, 6);
      ctx.fill();

      // Bridge base timber frame
      ctx.fillStyle = '#5c3418';
      ctx.beginPath();
      ctx.roundRect(p.x, p.y, p.w, p.h, 6);
      ctx.fill();

      // Individual shaded planks
      const plankW = 14;
      for (let bx = p.x + 4; bx < p.x + p.w - 6; bx += plankW) {
        const w = Math.min(plankW - 2, p.x + p.w - 4 - bx);
        const alt = ((bx / plankW) | 0) % 2 === 0;
        ctx.fillStyle = alt ? '#8c552b' : '#7b4924';
        ctx.fillRect(bx, p.y + 6, w, p.h - 12);
        // Subtle sunlit center highlight
        ctx.fillStyle = 'rgba(253, 224, 171, 0.14)';
        ctx.fillRect(bx + 1, p.y + 14, w - 2, p.h - 28);
        // Plank nail dots
        ctx.fillStyle = '#3d220f';
        ctx.fillRect(bx + w * 0.4, p.y + 9, 2, 2);
        ctx.fillRect(bx + w * 0.4, p.y + p.h - 11, 2, 2);
      }

      // Top & bottom timber guard rails
      ctx.fillStyle = '#472610';
      ctx.fillRect(p.x - 2, p.y, p.w + 4, 7);
      ctx.fillRect(p.x - 2, p.y + p.h - 7, p.w + 4, 7);
      ctx.fillStyle = '#a66a38';
      ctx.fillRect(p.x, p.y + 1, p.w, 2.5);
      ctx.fillRect(p.x, p.y + p.h - 6, p.w, 2.5);

      // Railing posts + warm corner lanterns
      const posts = [p.x + 4, p.x + p.w * 0.35, p.x + p.w * 0.65, p.x + p.w - 10];
      for (const postX of posts) {
        ctx.fillStyle = '#3b1f0d';
        ctx.fillRect(postX, p.y - 3, 7, 11);
        ctx.fillRect(postX, p.y + p.h - 8, 7, 11);
        ctx.fillStyle = '#c2854d';
        ctx.fillRect(postX + 1, p.y - 2, 5, 3);
        ctx.fillRect(postX + 1, p.y + p.h - 7, 5, 3);
      }

      // Subtle warm glow at bridge entry posts
      const lGlow = 0.32 + Math.sin(time * 5 + p.y) * 0.08;
      for (const lx of [p.x + 7, p.x + p.w - 7]) {
        const g = ctx.createRadialGradient(lx, p.y + 2, 1, lx, p.y + 2, 18);
        g.addColorStop(0, `rgba(251, 191, 36, ${lGlow})`);
        g.addColorStop(1, 'rgba(251, 191, 36, 0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(lx, p.y + 2, 18, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  _drawLavaPool(ctx, p, time) {
    const pulse = 1 + Math.sin(time * 2.4 + p.x) * 0.035;
    const rx = p.r * pulse;
    const ry = p.r * 0.66 * pulse;

    // Warm outer heat glow
    const halo = ctx.createRadialGradient(p.x, p.y, rx * 0.4, p.x, p.y, rx * 1.45);
    halo.addColorStop(0, 'rgba(249, 115, 22, 0.38)');
    halo.addColorStop(1, 'rgba(249, 115, 22, 0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, rx * 1.45, ry * 1.45, 0, 0, Math.PI * 2);
    ctx.fill();

    // Basalt crust rim
    ctx.fillStyle = '#261412';
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, rx + 7, ry + 5, 0, 0, Math.PI * 2);
    ctx.fill();

    // Molten orange magma
    const mg = ctx.createRadialGradient(p.x - 8, p.y - 4, 4, p.x, p.y, rx);
    mg.addColorStop(0, '#fef08a');
    mg.addColorStop(0.45, '#f97316');
    mg.addColorStop(0.85, '#c2410c');
    mg.addColorStop(1, '#7c2d12');
    ctx.fillStyle = mg;
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();

    // Bubbling rings & rising sparks
    for (let i = 0; i < 3; i++) {
      const bt = (time * 0.75 + i * 0.33 + p.x * 0.01) % 1;
      const bx = p.x + Math.sin(i * 2.4 + p.y) * rx * 0.48;
      const by = p.y + Math.cos(i * 1.9 + p.x) * ry * 0.42;
      ctx.strokeStyle = `rgba(254, 240, 138, ${(1 - bt) * 0.8})`;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.ellipse(bx, by, 3 + bt * 9, 2 + bt * 5.5, 0, 0, Math.PI * 2);
      ctx.stroke();

      // Rising ember spark
      const sy = by - bt * 26;
      ctx.fillStyle = `rgba(254, 215, 170, ${(1 - bt) * 0.9})`;
      ctx.beginPath();
      ctx.arc(bx + Math.sin(time * 4 + i) * 4, sy, 2 * (1 - bt * 0.5), 0, Math.PI * 2);
      ctx.fill();
    }
  }

  _drawTree(ctx, p, time) {
    const sway = Math.sin(time * 1.8 + p.x * 0.03 + p.y * 0.02) * 2.2;
    const r = p.r;
    const canopyY = p.y - r * 0.42; // lift canopy cleanly so rooted bark trunk is clearly exposed below

    ctx.save();

    // Soft grounded shadow
    ctx.fillStyle = 'rgba(0, 0, 0, 0.30)';
    ctx.beginPath();
    ctx.ellipse(p.x + 4, p.y + 18, r * 1.05, r * 0.42, 0, 0, Math.PI * 2);
    ctx.fill();

    // Rooted textured bark trunk cleanly below canopy
    ctx.fillStyle = '#5c3821';
    ctx.beginPath();
    ctx.moveTo(p.x - 10, p.y + 19);
    ctx.quadraticCurveTo(p.x - 6, p.y + 13, p.x - 5.5, p.y - 4);
    ctx.lineTo(p.x + 5.5, p.y - 4);
    ctx.quadraticCurveTo(p.x + 6, p.y + 13, p.x + 11, p.y + 19);
    ctx.quadraticCurveTo(p.x + 4, p.y + 17, p.x + 1, p.y + 20);
    ctx.quadraticCurveTo(p.x - 4, p.y + 17, p.x - 10, p.y + 19);
    ctx.closePath();
    ctx.fill();

    // Sunlit left bark bevel + textured grain lines
    ctx.fillStyle = '#855333';
    ctx.beginPath();
    ctx.moveTo(p.x - 5.5, p.y + 16);
    ctx.lineTo(p.x - 4.2, p.y - 3);
    ctx.lineTo(p.x - 1.0, p.y - 3);
    ctx.lineTo(p.x - 1.6, p.y + 17);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = '#361f10';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(p.x + 1.2, p.y + 1);
    ctx.lineTo(p.x + 1.8, p.y + 14);
    ctx.moveTo(p.x - 2.6, p.y + 5);
    ctx.lineTo(p.x - 3.2, p.y + 14);
    ctx.stroke();

    // Crisp dark ink outline around trunk & roots
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1.8;
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(p.x - 10, p.y + 19);
    ctx.quadraticCurveTo(p.x - 6, p.y + 13, p.x - 5.5, p.y - 4);
    ctx.lineTo(p.x + 5.5, p.y - 4);
    ctx.quadraticCurveTo(p.x + 6, p.y + 13, p.x + 11, p.y + 19);
    ctx.quadraticCurveTo(p.x + 4, p.y + 17, p.x + 1, p.y + 20);
    ctx.quadraticCurveTo(p.x - 4, p.y + 17, p.x - 10, p.y + 19);
    ctx.closePath();
    ctx.stroke();

    // Scalloped foliage cluster definitions
    const lobes = [
      { dx: -r * 0.54, dy: r * 0.16, rad: r * 0.56 },
      { dx:  r * 0.54, dy: r * 0.16, rad: r * 0.54 },
      { dx: -r * 0.34, dy: -r * 0.30, rad: r * 0.58 },
      { dx:  r * 0.34, dy: -r * 0.28, rad: r * 0.55 },
      { dx:  0,        dy: -r * 0.48, rad: r * 0.62 },
      { dx:  0,        dy:  r * 0.04, rad: r * 0.72 },
    ];

    // Pass 1: Crisp dark ink canopy silhouette outline (#0c2618 / #0f172a matching sprites.js)
    ctx.fillStyle = '#0c2618';
    ctx.beginPath();
    for (const lb of lobes) {
      ctx.moveTo(p.x + lb.dx + sway * 0.5 + lb.rad + 2.4, canopyY + lb.dy);
      ctx.arc(p.x + lb.dx + sway * 0.5, canopyY + lb.dy, lb.rad + 2.4, 0, Math.PI * 2);
    }
    ctx.fill();

    // Pass 2: Deep shadowed canopy base
    ctx.fillStyle = '#144029';
    ctx.beginPath();
    for (const lb of lobes) {
      ctx.moveTo(p.x + lb.dx + sway * 0.5 + lb.rad, canopyY + lb.dy);
      ctx.arc(p.x + lb.dx + sway * 0.5, canopyY + lb.dy, lb.rad, 0, Math.PI * 2);
    }
    ctx.fill();

    // Pass 3: Mid-tone lush scalloped leaf clusters
    const midLobes = [
      { dx: -r * 0.44, dy: r * 0.04, rad: r * 0.45 },
      { dx:  r * 0.42, dy: r * 0.04, rad: r * 0.43 },
      { dx: -r * 0.26, dy: -r * 0.34, rad: r * 0.48 },
      { dx:  r * 0.28, dy: -r * 0.30, rad: r * 0.44 },
      { dx:  0,        dy: -r * 0.46, rad: r * 0.50 },
      { dx: -r * 0.04, dy: -r * 0.08, rad: r * 0.56 },
    ];
    ctx.fillStyle = '#246b42';
    ctx.beginPath();
    for (const lb of midLobes) {
      ctx.moveTo(p.x + lb.dx + sway * 0.72 + lb.rad, canopyY + lb.dy);
      ctx.arc(p.x + lb.dx + sway * 0.72, canopyY + lb.dy, lb.rad, 0, Math.PI * 2);
    }
    ctx.fill();

    // Pass 4: Bright sunlit leaf domes
    ctx.fillStyle = '#3f9659';
    ctx.beginPath();
    ctx.arc(p.x - r * 0.24 + sway * 0.9, canopyY - r * 0.44, r * 0.40, 0, Math.PI * 2);
    ctx.arc(p.x + r * 0.16 + sway * 0.9, canopyY - r * 0.48, r * 0.34, 0, Math.PI * 2);
    ctx.arc(p.x - r * 0.38 + sway * 0.85, canopyY - r * 0.08, r * 0.28, 0, Math.PI * 2);
    ctx.fill();

    // Pass 5: Crisp sunlit warm lime-gold top highlights
    ctx.fillStyle = 'rgba(190, 242, 100, 0.42)';
    ctx.beginPath();
    ctx.arc(p.x - r * 0.26 + sway, canopyY - r * 0.56, r * 0.23, 0, Math.PI * 2);
    ctx.arc(p.x + r * 0.10 + sway, canopyY - r * 0.62, r * 0.16, 0, Math.PI * 2);
    ctx.fill();

    // Subtle handcrafted leaf-cluster scallop crease arcs
    ctx.strokeStyle = 'rgba(12, 38, 24, 0.42)';
    ctx.lineWidth = 1.3;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(p.x - r * 0.12 + sway * 0.7, canopyY - r * 0.08, r * 0.34, 0.25 * Math.PI, 0.78 * Math.PI);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(p.x + r * 0.28 + sway * 0.65, canopyY + r * 0.02, r * 0.26, 0.18 * Math.PI, 0.72 * Math.PI);
    ctx.stroke();

    ctx.restore();
  }

  _drawRock(ctx, p) {
    const r = p.r;
    // Shadow
    ctx.fillStyle = 'rgba(0, 0, 0, 0.34)';
    ctx.beginPath();
    ctx.ellipse(p.x + 4, p.y + 14, r * 1.05, r * 0.46, 0, 0, Math.PI * 2);
    ctx.fill();

    // Faceted stone base
    ctx.fillStyle = '#524b44';
    ctx.beginPath();
    ctx.moveTo(p.x - r * 0.95, p.y + r * 0.35);
    ctx.lineTo(p.x - r * 0.72, p.y - r * 0.48);
    ctx.lineTo(p.x - r * 0.12, p.y - r * 0.88);
    ctx.lineTo(p.x + r * 0.68, p.y - r * 0.52);
    ctx.lineTo(p.x + r * 0.95, p.y + r * 0.28);
    ctx.lineTo(p.x + r * 0.35, p.y + r * 0.56);
    ctx.lineTo(p.x - r * 0.52, p.y + r * 0.54);
    ctx.closePath();
    ctx.fill();

    // Mid lit left facet
    ctx.fillStyle = '#787066';
    ctx.beginPath();
    ctx.moveTo(p.x - r * 0.72, p.y - r * 0.48);
    ctx.lineTo(p.x - r * 0.12, p.y - r * 0.88);
    ctx.lineTo(p.x + r * 0.25, p.y - r * 0.18);
    ctx.lineTo(p.x - r * 0.42, p.y + r * 0.12);
    ctx.closePath();
    ctx.fill();

    // Crisp sunlit top bevel
    ctx.fillStyle = '#9c9388';
    ctx.beginPath();
    ctx.moveTo(p.x - r * 0.48, p.y - r * 0.52);
    ctx.lineTo(p.x - r * 0.12, p.y - r * 0.84);
    ctx.lineTo(p.x + r * 0.38, p.y - r * 0.46);
    ctx.lineTo(p.x - r * 0.05, p.y - r * 0.28);
    ctx.closePath();
    ctx.fill();

    // Subtle dark edge outline
    ctx.strokeStyle = 'rgba(28, 25, 23, 0.55)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }

  _drawPillar(ctx, p, time) {
    const pulse = 0.65 + Math.sin(time * 2.6 + p.x * 0.02) * 0.35;
    // Shadow
    ctx.fillStyle = 'rgba(0, 0, 0, 0.42)';
    ctx.beginPath();
    ctx.ellipse(p.x + 8, p.y + 14, 24, 9, 0, 0, Math.PI * 2);
    ctx.fill();

    // Stepped stone pedestal
    ctx.fillStyle = '#373052';
    ctx.beginPath();
    ctx.roundRect(p.x - 19, p.y + 3, 38, 12, 3);
    ctx.fill();

    // Fluted ruins column
    const colG = ctx.createLinearGradient(p.x - 14, 0, p.x + 14, 0);
    colG.addColorStop(0, '#6a5f94');
    colG.addColorStop(0.5, '#4b4270');
    colG.addColorStop(1, '#2f284a');
    ctx.fillStyle = colG;
    ctx.beginPath();
    ctx.roundRect(p.x - 13, p.y - 38, 26, 44, 4);
    ctx.fill();
    ctx.strokeStyle = 'rgba(196, 181, 253, 0.45)';
    ctx.lineWidth = 1.4;
    ctx.stroke();

    // Glowing carved vertical rune channel
    ctx.strokeStyle = `rgba(232, 121, 249, ${0.85 * pulse})`;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(p.x, p.y - 28);
    ctx.lineTo(p.x, p.y - 4);
    ctx.stroke();

    // Floating prism shard atop pillar
    const fy = p.y - 46 + Math.sin(time * 3 + p.y) * 2.5;
    const glow = ctx.createRadialGradient(p.x, fy, 1, p.x, fy, 18);
    glow.addColorStop(0, `rgba(232, 121, 249, ${0.55 * pulse})`);
    glow.addColorStop(1, 'rgba(232, 121, 249, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(p.x, fy, 18, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#e879f9';
    ctx.beginPath();
    ctx.moveTo(p.x, fy - 7);
    ctx.lineTo(p.x + 5, fy);
    ctx.lineTo(p.x, fy + 7);
    ctx.lineTo(p.x - 5, fy);
    ctx.closePath();
    ctx.fill();
  }

  _drawMaterialNode(ctx, node, time, mmRect = null) {
    const mat = MATERIALS[node.mat];
    if (!mat) return;
    const pulse = 0.78 + Math.sin(time * 3.8 + node.x) * 0.22;
    const bob = Math.sin(time * 3.0 + node.y) * 2;

    ctx.save();
    ctx.translate(node.x, node.y);

    // Shadow & stone ring base
    ctx.fillStyle = 'rgba(0, 0, 0, 0.36)';
    ctx.beginPath();
    ctx.ellipse(0, 12, 18, 7, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#334155';
    ctx.beginPath();
    ctx.ellipse(0, 9, 13, 5.5, 0, 0, Math.PI * 2);
    ctx.fill();

    // Soft radial aura
    const aura = ctx.createRadialGradient(0, -2, 2, 0, -2, 26);
    aura.addColorStop(0, mat.color);
    aura.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.globalAlpha = 0.32 * pulse;
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(0, -2, 26, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;

    // Multi-shard pulsing crystal cluster
    const drawShard = (ox, oy, w, h, tilt) => {
      ctx.save();
      ctx.translate(ox, oy + bob * 0.6);
      ctx.rotate(tilt);
      ctx.fillStyle = mat.color;
      ctx.beginPath();
      ctx.moveTo(0, -h);
      ctx.lineTo(w, -h * 0.25);
      ctx.lineTo(w * 0.65, 2);
      ctx.lineTo(-w * 0.65, 2);
      ctx.lineTo(-w, -h * 0.25);
      ctx.closePath();
      ctx.fill();
      // Specular white highlight facet
      ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
      ctx.beginPath();
      ctx.moveTo(0, -h);
      ctx.lineTo(0, 0);
      ctx.lineTo(-w, -h * 0.25);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.75)';
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.restore();
    };
    drawShard(-7, 7, 5.5, 14, -0.32);
    drawShard(7, 7, 5.2, 13, 0.34);
    drawShard(0, 8, 7.5, 21, 0);

    // Floating shimmer particles
    for (let i = 0; i < 3; i++) {
      const a = time * 2.4 + i * 2.1 + node.x;
      const sx = Math.cos(a) * 15;
      const sy = -6 + Math.sin(a * 1.4) * 8;
      ctx.fillStyle = '#ffffff';
      ctx.globalAlpha = 0.55 + Math.sin(time * 5 + i) * 0.35;
      ctx.beginPath();
      ctx.arc(sx, sy, 1.6, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // Clean pill tag (skipped if behind/inside minimap box)
    ctx.font = '700 9.5px system-ui, sans-serif';
    const label = mat.name;
    const tw = ctx.measureText(label).width + 18;
    if (!this._overlapsMinimap(node.x, node.y, tw / 2, 18, 34, mmRect)) {
      ctx.fillStyle = 'rgba(10, 17, 32, 0.84)';
      ctx.beginPath();
      ctx.roundRect(-tw / 2, 18, tw, 16, 999);
      ctx.fill();
      ctx.strokeStyle = `${mat.color}88`;
      ctx.lineWidth = 1;
      ctx.stroke();

      ctx.fillStyle = mat.color;
      ctx.beginPath();
      ctx.arc(-tw / 2 + 7, 26, 2.8, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#f1f5f9';
      ctx.textAlign = 'left';
      ctx.fillText(label, -tw / 2 + 13, 29.2);
    }
    ctx.restore();
  }

  _drawChest(ctx, ch, opened, time, mmRect = null) {
    ctx.save();
    ctx.translate(ch.x, ch.y);

    // Ground shadow
    ctx.fillStyle = 'rgba(0, 0, 0, 0.38)';
    ctx.beginPath();
    ctx.ellipse(0, 12, 20, 7.5, 0, 0, Math.PI * 2);
    ctx.fill();

    if (!opened) {
      const glow = ctx.createRadialGradient(0, 0, 4, 0, 0, 28);
      glow.addColorStop(0, 'rgba(250, 204, 21, 0.34)');
      glow.addColorStop(1, 'rgba(250, 204, 21, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(0, 0, 28, 0, Math.PI * 2);
      ctx.fill();
    }

    // Chest body (ornate wood + gold trim)
    ctx.fillStyle = opened ? '#334155' : '#92400e';
    ctx.beginPath();
    ctx.roundRect(-16, -8, 32, 20, 4);
    ctx.fill();

    // Lid
    ctx.fillStyle = opened ? '#475569' : '#b45309';
    ctx.beginPath();
    ctx.roundRect(-17, opened ? -16 : -12, 34, 9, [5, 5, 2, 2]);
    ctx.fill();

    // Gold vertical bands & border
    ctx.strokeStyle = opened ? '#94a3b8' : '#facc15';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(-16, -10, 32, 22, 4);
    ctx.stroke();

    ctx.fillStyle = opened ? '#64748b' : '#eab308';
    ctx.fillRect(-10, -10, 3, 22);
    ctx.fillRect(7, -10, 3, 22);

    // Clasp lock
    ctx.fillStyle = opened ? '#94a3b8' : '#fef08a';
    ctx.beginPath();
    ctx.roundRect(-3.5, -3.5, 7, 7, 2);
    ctx.fill();

    if (!opened) {
      // Twinkling 4-point sparkle
      const sp = 0.5 + Math.sin(time * 5.2 + ch.x) * 0.5;
      const sx = 12;
      const sy = -14;
      ctx.save();
      ctx.translate(sx, sy);
      ctx.fillStyle = `rgba(254, 240, 138, ${0.45 + sp * 0.55})`;
      const arm = 4 + sp * 3;
      ctx.beginPath();
      ctx.moveTo(0, -arm); ctx.lineTo(1.5, -1.5);
      ctx.lineTo(arm, 0); ctx.lineTo(1.5, 1.5);
      ctx.lineTo(0, arm); ctx.lineTo(-1.5, 1.5);
      ctx.lineTo(-arm, 0); ctx.lineTo(-1.5, -1.5);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      // Dynamically measured TREASURE pill badge (never overflows & culled under minimap)
      ctx.font = '800 8.5px system-ui, sans-serif';
      const pillW = Math.ceil(ctx.measureText('TREASURE').width) + 14;
      const pillH = 15;
      if (!this._overlapsMinimap(ch.x, ch.y, pillW / 2, -32, -32 + pillH, mmRect)) {
        ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
        ctx.beginPath();
        ctx.roundRect(-pillW / 2, -32, pillW, pillH, 999);
        ctx.fill();
        ctx.strokeStyle = 'rgba(250, 204, 21, 0.72)';
        ctx.lineWidth = 1;
        ctx.stroke();
        ctx.fillStyle = '#fef08a';
        ctx.textAlign = 'center';
        ctx.fillText('TREASURE', 0, -21.5);
      }
    }
    ctx.restore();
  }

  _drawEnemySquad(ctx, sq, cooling, time, mmRect = null) {
    if (cooling) {
      ctx.save();
      ctx.fillStyle = 'rgba(15, 23, 42, 0.45)';
      ctx.beginPath();
      ctx.ellipse(sq.x, sq.y + 8, 22, 9, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.35)';
      ctx.lineWidth = 1.2;
      ctx.stroke();
      if (!this._overlapsMinimap(sq.x, sq.y, 24, 0, 16, mmRect)) {
        ctx.fillStyle = 'rgba(148, 163, 184, 0.72)';
        ctx.font = '800 9px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('CLEARED', sq.x, sq.y + 11);
      }
      ctx.restore();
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

    // Grounded threat aura ring colored by Tier
    const pulse = 0.72 + Math.sin(time * 3.4 + sq.x) * 0.28;
    const ringR = (sq.boss ? 38 : 31) * scale;
    const aura = ctx.createRadialGradient(sx, sy + 16 * scale, 4, sx, sy + 16 * scale, ringR);
    aura.addColorStop(0, `${tierCol}33`);
    aura.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.ellipse(sx, sy + 16 * scale, ringR, ringR * 0.44, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = sq.boss ? '#e879f9' : tierCol;
    ctx.lineWidth = sq.boss ? 2.6 : 2;
    ctx.globalAlpha = 0.55 + pulse * 0.4;
    ctx.beginPath();
    ctx.ellipse(sx, sy + 17 * scale, 29 * scale, 11 * scale, 0, 0, Math.PI * 2);
    ctx.stroke();

    if (sq.boss) {
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.ellipse(sx, sy + 17 * scale, 36 * scale, 13.5 * scale, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;

    // 2 Flanking mini-units slightly behind the leader
    const flankOffsets = [
      { dx: -24 * scale, dy: -4 * scale },
      { dx: 24 * scale,  dy: -2 * scale },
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
      }, scale * 0.62, false, time);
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

    // Floating Squad Pill Badge (Name + Tier/Level + Elemental Dots — culled under minimap!)
    ctx.save();
    ctx.font = '800 10.5px system-ui, sans-serif';
    const titleStr = sq.boss ? `★ ${sq.name}` : sq.name;
    const subStr = `T${sq.tier} · Lv.${sq.level}`;
    const nameW = ctx.measureText(titleStr).width;
    const badgeW = Math.max(118, Math.min(182, nameW + 24));
    const badgeH = 38;
    const bx = sx - badgeW / 2;
    const by = sy - 58 * scale - 4;

    if (!this._overlapsMinimap(sx, by, badgeW / 2, 0, badgeH, mmRect)) {
      ctx.fillStyle = 'rgba(10, 17, 32, 0.90)';
      ctx.beginPath();
      ctx.roundRect(bx, by, badgeW, badgeH, 8);
      ctx.fill();
      ctx.strokeStyle = sq.boss ? '#e879f9' : tierCol;
      ctx.lineWidth = sq.boss ? 1.8 : 1.3;
      ctx.stroke();

      // Name
      ctx.fillStyle = sq.boss ? '#f5d0fe' : '#f8fafc';
      ctx.textAlign = 'center';
      ctx.fillText(titleStr.slice(0, 24), sx, by + 13.5);

      // Tier/Level + Elemental composition dots
      ctx.font = '700 9px system-ui, sans-serif';
      const dotsCount = sq.units.length;
      const dotsW = dotsCount * 9;
      const subW = ctx.measureText(subStr).width;
      const totalRowW = subW + 8 + dotsW;
      const rowStartX = sx - totalRowW / 2;

      ctx.fillStyle = tierCol;
      ctx.textAlign = 'left';
      ctx.fillText(subStr, rowStartX, by + 29);

      sq.units.forEach((u, ui) => {
        const elCol = ELEMENTS[u.element]?.color || '#cbd5e1';
        const dx = rowStartX + subW + 10 + ui * 9;
        const dy = by + 26;
        ctx.fillStyle = elCol;
        ctx.beginPath();
        ctx.arc(dx, dy, 3.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(15, 23, 42, 0.9)';
        ctx.lineWidth = 0.8;
        ctx.stroke();
      });
    }

    ctx.restore();
  }

  _drawMoveTarget(ctx, px, py, moveTarget, time) {
    const d = Math.hypot(moveTarget.x - px, moveTarget.y - py);
    if (d > 26) {
      // Dotted path hint from player to waypoint
      ctx.save();
      ctx.strokeStyle = 'rgba(125, 211, 252, 0.45)';
      ctx.lineWidth = 2;
      ctx.setLineDash([5, 7]);
      ctx.lineDashOffset = -time * 28;
      ctx.beginPath();
      ctx.moveTo(px, py + 12);
      ctx.lineTo(moveTarget.x, moveTarget.y);
      ctx.stroke();
      ctx.restore();
    }

    // Double expanding glowing rings + center diamond
    const phase1 = (time * 1.8) % 1;
    const phase2 = (time * 1.8 + 0.5) % 1;
    for (const ph of [phase1, phase2]) {
      ctx.strokeStyle = `rgba(56, 189, 248, ${(1 - ph) * 0.85})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(moveTarget.x, moveTarget.y, 6 + ph * 18, 3.2 + ph * 8.5, 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.fillStyle = '#e0f2fe';
    ctx.beginPath();
    ctx.moveTo(moveTarget.x, moveTarget.y - 4.5);
    ctx.lineTo(moveTarget.x + 4.5, moveTarget.y);
    ctx.lineTo(moveTarget.x, moveTarget.y + 4.5);
    ctx.lineTo(moveTarget.x - 4.5, moveTarget.y);
    ctx.closePath();
    ctx.fill();
  }

  drawTown(ctx, time, mmRect = null) {
    const { x, y, radius } = TOWN;
    const fx = x - 6;
    const fy = y + 2;

    ctx.save();

    // 1. Soft warm meadow clearing halo & wall drop shadow
    ctx.fillStyle = 'rgba(20, 32, 18, 0.28)';
    ctx.beginPath();
    ctx.arc(x, y + 6, radius + 14, 0, Math.PI * 2);
    ctx.fill();

    // 2. Warm Sandstone & Cobblestone Courtyard Paving (replaces cold slate radar dish!)
    const plazaGrad = ctx.createRadialGradient(x - 10, y - 8, 18, x, y, radius);
    plazaGrad.addColorStop(0, '#c8b18a');
    plazaGrad.addColorStop(0.55, '#ad936c');
    plazaGrad.addColorStop(0.88, '#8d7554');
    plazaGrad.addColorStop(1, '#6f5c42');
    ctx.fillStyle = plazaGrad;
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.fill();

    // Warm sunlit courtyard ambient glow
    const warmGlow = ctx.createRadialGradient(x, y, 8, x, y, radius * 0.85);
    warmGlow.addColorStop(0, 'rgba(254, 240, 178, 0.20)');
    warmGlow.addColorStop(0.65, 'rgba(251, 191, 36, 0.06)');
    warmGlow.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = warmGlow;
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.fill();

    // Organic staggered cobblestone blocks clipped inside the courtyard
    ctx.save();
    ctx.beginPath();
    ctx.arc(x, y, radius - 4, 0, Math.PI * 2);
    ctx.clip();

    const paverColors = ['#d2bc96', '#bfa57d', '#a98f68', '#c6ae87', '#9c835f'];
    for (let ring = 0; ring < 5; ring++) {
      const rr = 34 + ring * 21;
      const count = 12 + ring * 6;
      for (let i = 0; i < count; i++) {
        const ang = (i / count) * Math.PI * 2 + (ring % 2) * (Math.PI / count);
        const px = x + Math.cos(ang) * rr;
        const py = y + Math.sin(ang) * rr;
        const seed = (ring * 31 + i * 17) % paverColors.length;
        ctx.save();
        ctx.translate(px, py);
        ctx.rotate(ang + Math.PI / 2);
        ctx.fillStyle = paverColors[seed];
        ctx.strokeStyle = 'rgba(72, 54, 34, 0.30)';
        ctx.lineWidth = 0.9;
        ctx.beginPath();
        ctx.roundRect(-7, -4.2, 14, 8.4, 2.4);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
    }

    // 3. Curved Warm Stone Footpaths connecting Aether Fountain to all 4 Cottages & East Gate
    const drawCurvedPath = (x1, y1, cxp, cyp, x2, y2, width = 18) => {
      ctx.lineCap = 'round';
      ctx.strokeStyle = '#6c573c';
      ctx.lineWidth = width + 4;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.quadraticCurveTo(cxp, cyp, x2, y2);
      ctx.stroke();

      ctx.strokeStyle = '#d7c3a0';
      ctx.lineWidth = width;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.quadraticCurveTo(cxp, cyp, x2, y2);
      ctx.stroke();

      // Stepping flagstone joints along curve
      ctx.fillStyle = '#e5d4b6';
      ctx.strokeStyle = 'rgba(92, 70, 44, 0.35)';
      ctx.lineWidth = 0.9;
      for (let s = 0.16; s <= 0.84; s += 0.22) {
        const inv = 1 - s;
        const px = inv * inv * x1 + 2 * inv * s * cxp + s * s * x2;
        const py = inv * inv * y1 + 2 * inv * s * cyp + s * s * y2;
        ctx.beginPath();
        ctx.ellipse(px, py, 6.2, 4.2, s * 1.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
    };

    // Fountain to East Gate main walk
    drawCurvedPath(fx + 14, fy, x + 62, y + 4, x + radius + 4, y, 22);
    // Fountain to INN (NW), FORGE (NE), TOMES (SW), QUESTS (SE)
    drawCurvedPath(fx - 8, fy - 4, x - 44, y - 14, x - 61, y - 34, 14);
    drawCurvedPath(fx + 8, fy - 6, x + 28, y - 22, x + 49, y - 42, 14);
    drawCurvedPath(fx - 10, fy + 8, x - 42, y + 36, x - 63, y + 66, 14);
    drawCurvedPath(fx + 10, fy + 8, x + 32, y + 38, x + 50, y + 70, 14);

    // Warm carved circular stone terrace around central fountain
    ctx.fillStyle = '#d8c5a3';
    ctx.strokeStyle = '#6f5a3e';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(fx, fy + 3, 34, 22, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.restore(); // end courtyard clip

    // 4. Mossy Stone Perimeter Wall with Battlements / Crenellations (open east gate)
    const gateHalfAngle = 0.28;
    const startA = gateHalfAngle;
    const endA = Math.PI * 2 - gateHalfAngle;

    // Dark ink outer edge
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 12;
    ctx.lineCap = 'butt';
    ctx.beginPath();
    ctx.arc(x, y, radius, startA, endA);
    ctx.stroke();

    // Warm weathered stone wall body
    ctx.strokeStyle = '#7c7467';
    ctx.lineWidth = 8.5;
    ctx.beginPath();
    ctx.arc(x, y, radius, startA, endA);
    ctx.stroke();

    // Sunlit inner stone ledge
    ctx.strokeStyle = '#a89f8e';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.arc(x, y, radius - 2.2, startA, endA);
    ctx.stroke();

    // Individual stone battlements (crenellations) + mossy outer tufts
    const merlonCount = 26;
    for (let i = 0; i <= merlonCount; i++) {
      const a = startA + 0.05 + (i / merlonCount) * (endA - startA - 0.10);
      const mx = x + Math.cos(a) * radius;
      const my = y + Math.sin(a) * radius;

      // Moss patch hugging outer stone wall on alternating merlons
      if (i % 2 === 0) {
        const ox = x + Math.cos(a) * (radius + 6.5);
        const oy = y + Math.sin(a) * (radius + 6.5);
        ctx.fillStyle = i % 4 === 0 ? '#3b7c46' : '#4d9255';
        ctx.beginPath();
        ctx.arc(ox, oy, 4.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#25542d';
        ctx.beginPath();
        ctx.arc(ox + 2, oy + 1.5, 2.5, 0, Math.PI * 2);
        ctx.fill();
      }

      // Battlement merlon block
      ctx.save();
      ctx.translate(mx, my);
      ctx.rotate(a + Math.PI / 2);
      ctx.fillStyle = '#9a9181';
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.roundRect(-6.5, -5.5, 13, 9.5, 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#bfb6a6';
      ctx.fillRect(-5, -4.2, 10, 3);
      ctx.restore();
    }

    // 5. Cozy Village Flowerbeds, Leafy Bushes, Wooden Crates & Barrels
    const drawFlowerBush = (bx, by, scale = 1, blossomCol = '#fef08a') => {
      ctx.save();
      ctx.translate(bx, by);
      ctx.fillStyle = 'rgba(0,0,0,0.24)';
      ctx.beginPath();
      ctx.ellipse(1, 5 * scale, 11 * scale, 5 * scale, 0, 0, Math.PI * 2);
      ctx.fill();

      // Dark ink outline + layered bush foliage
      ctx.fillStyle = '#0c2618';
      ctx.beginPath();
      ctx.arc(-5 * scale, 1, 6.8 * scale, 0, Math.PI * 2);
      ctx.arc(5 * scale, 1.5, 6.2 * scale, 0, Math.PI * 2);
      ctx.arc(0, -3 * scale, 7.2 * scale, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#266b3d';
      ctx.beginPath();
      ctx.arc(-5 * scale, 1, 5.2 * scale, 0, Math.PI * 2);
      ctx.arc(5 * scale, 1.5, 4.8 * scale, 0, Math.PI * 2);
      ctx.arc(0, -3 * scale, 5.6 * scale, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#43965b';
      ctx.beginPath();
      ctx.arc(-2 * scale, -4 * scale, 3.6 * scale, 0, Math.PI * 2);
      ctx.arc(3.5 * scale, -1 * scale, 2.8 * scale, 0, Math.PI * 2);
      ctx.fill();

      // Bright blossoms
      ctx.fillStyle = blossomCol;
      ctx.beginPath();
      ctx.arc(-4.5 * scale, -1.5 * scale, 1.7 * scale, 0, Math.PI * 2);
      ctx.arc(2.5 * scale, -4.5 * scale, 1.8 * scale, 0, Math.PI * 2);
      ctx.arc(5.2 * scale, 1 * scale, 1.5 * scale, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    };

    const drawCrate = (kx, ky, sz = 11) => {
      ctx.save();
      ctx.translate(kx, ky);
      ctx.fillStyle = 'rgba(0,0,0,0.28)';
      ctx.fillRect(-sz / 2 + 2, -sz / 2 + 3, sz, sz);
      ctx.fillStyle = '#9a602e';
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.roundRect(-sz / 2, -sz / 2, sz, sz, 2);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = '#5c3416';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(-sz / 2 + 2, -sz / 2 + 2);
      ctx.lineTo(sz / 2 - 2, sz / 2 - 2);
      ctx.moveTo(-sz / 2 + 2, 0);
      ctx.lineTo(sz / 2 - 2, 0);
      ctx.stroke();
      ctx.restore();
    };

    const drawBarrel = (bx, by) => {
      ctx.save();
      ctx.translate(bx, by);
      ctx.fillStyle = 'rgba(0,0,0,0.28)';
      ctx.beginPath();
      ctx.ellipse(1.5, 5, 6.5, 3.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#7c4820';
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.ellipse(0, 0, 5.5, 6.8, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = '#475569';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.moveTo(-5, -2.5); ctx.lineTo(5, -2.5);
      ctx.moveTo(-5, 2.5); ctx.lineTo(5, 2.5);
      ctx.stroke();
      ctx.restore();
    };

    // Flowerbeds & cozy props tucked organically around courtyard
    drawFlowerBush(x - 110, y - 6, 1.05, '#fda4af');
    drawFlowerBush(x - 102, y + 14, 0.9, '#fef08a');
    drawFlowerBush(x - 12, y - 106, 1.0, '#bae6fd');
    drawFlowerBush(x + 8, y - 108, 0.85, '#fde68a');
    drawFlowerBush(x - 16, y + 104, 1.0, '#f9a8d4');
    drawFlowerBush(x + 6, y + 108, 0.9, '#fef08a');
    drawFlowerBush(x + 92, y - 56, 0.85, '#fdba74');
    drawFlowerBush(x + 92, y + 58, 0.85, '#c4b5fd');

    drawCrate(x + 88, y - 34, 11);
    drawCrate(x + 97, y - 28, 9);
    drawBarrel(x - 24, y - 48);
    drawBarrel(x - 100, y - 22);

    // 6. 4 Cozy Dark-Outlined Shingled Cottages: INN, FORGE, TOMES, QUESTS
    const cottages = [
      { dx: -92, dy: -74, w: 62, h: 44, roof: '#b45309', roofHi: '#d97706', roofDark: '#78350f', label: 'INN',    accent: '#fef08a', chimX: 46, smoke: true },
      { dx: 18,  dy: -84, w: 62, h: 44, roof: '#9a3412', roofHi: '#ea580c', roofDark: '#6c220a', label: 'FORGE',  accent: '#fdba74', chimX: 14, smoke: true },
      { dx: -94, dy: 28,  w: 62, h: 44, roof: '#0369a1', roofHi: '#0284c7', roofDark: '#0c4a6e', label: 'TOMES',  accent: '#7dd3fc', chimX: 46, smoke: false },
      { dx: 18,  dy: 32,  w: 64, h: 44, roof: '#6d28d9', roofHi: '#7c3aed', roofDark: '#4c1d95', label: 'QUESTS', accent: '#ddd6fe', chimX: 16, smoke: true },
    ];

    for (const c of cottages) {
      const cx = x + c.dx;
      const cy = y + c.dy;

      // Ground drop shadow
      ctx.fillStyle = 'rgba(0, 0, 0, 0.34)';
      ctx.beginPath();
      ctx.roundRect(cx + 4, cy + 17, c.w, c.h - 5, 5);
      ctx.fill();

      // Warm window light spill onto courtyard pavers
      const winGlow = 0.84 + Math.sin(time * 4.2 + cx) * 0.10;
      const spillG = ctx.createRadialGradient(cx + c.w / 2, cy + c.h + 2, 4, cx + c.w / 2, cy + c.h + 2, 28);
      spillG.addColorStop(0, `rgba(253, 224, 71, ${0.22 * winGlow})`);
      spillG.addColorStop(1, 'rgba(253, 224, 71, 0)');
      ctx.fillStyle = spillG;
      ctx.beginPath();
      ctx.ellipse(cx + c.w / 2, cy + c.h + 2, 28, 12, 0, 0, Math.PI * 2);
      ctx.fill();

      // Stone foundation plinth
      ctx.fillStyle = '#6f675b';
      ctx.beginPath();
      ctx.roundRect(cx + 1, cy + c.h - 5, c.w - 2, 8, 2);
      ctx.fill();

      // Warm cream stucco walls + timber framing + crisp dark outline
      ctx.fillStyle = '#efe3cc';
      ctx.beginPath();
      ctx.roundRect(cx + 2, cy + 16, c.w - 4, c.h - 14, 3);
      ctx.fill();

      // Subtle lower wall shade
      ctx.fillStyle = 'rgba(138, 108, 72, 0.16)';
      ctx.fillRect(cx + 3, cy + 18, c.w - 6, 5);

      // Timber corner & cross beams
      ctx.strokeStyle = '#5c3a21';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(cx + 4, cy + 18); ctx.lineTo(cx + 4, cy + c.h + 1);
      ctx.moveTo(cx + c.w - 4, cy + 18); ctx.lineTo(cx + c.w - 4, cy + c.h + 1);
      ctx.moveTo(cx + 3, cy + 21); ctx.lineTo(cx + c.w - 3, cy + 21);
      ctx.stroke();

      // Crisp dark ink wall outline
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.roundRect(cx + 2, cy + 16, c.w - 4, c.h - 14, 3);
      ctx.stroke();

      // Arched oak door with iron handle
      ctx.fillStyle = '#5c3418';
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.roundRect(cx + c.w / 2 - 5.5, cy + c.h - 13, 11, 15, [4, 4, 0, 0]);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#facc15';
      ctx.beginPath();
      ctx.arc(cx + c.w / 2 + 2.5, cy + c.h - 5.5, 1.2, 0, Math.PI * 2);
      ctx.fill();

      // Warm glowing windows with mullions + cute flowerboxes
      for (const wx of [cx + 8.5, cx + c.w - 18.5]) {
        ctx.fillStyle = `rgba(254, 240, 138, ${winGlow})`;
        ctx.fillRect(wx, cy + 24, 10, 9);
        ctx.fillStyle = `rgba(251, 146, 60, ${0.42 * winGlow})`;
        ctx.fillRect(wx, cy + 29, 10, 4);
        ctx.strokeStyle = '#2b180b';
        ctx.lineWidth = 1.3;
        ctx.strokeRect(wx, cy + 24, 10, 9);
        ctx.beginPath();
        ctx.moveTo(wx + 5, cy + 24); ctx.lineTo(wx + 5, cy + 33);
        ctx.moveTo(wx, cy + 28.5); ctx.lineTo(wx + 10, cy + 28.5);
        ctx.stroke();

        // Tiny window sill flowerbox
        ctx.fillStyle = '#6b4226';
        ctx.fillRect(wx - 1, cy + 33, 12, 2.6);
        ctx.fillStyle = '#22c55e';
        ctx.fillRect(wx, cy + 31.6, 10, 1.8);
        ctx.fillStyle = c.accent;
        ctx.fillRect(wx + 2, cy + 31.2, 2, 1.6);
        ctx.fillRect(wx + 6.5, cy + 31.2, 2, 1.6);
      }

      // Brick/stone chimney + gentle drifting smoke wisps
      const chimPx = cx + c.chimX;
      const chimPy = cy - 4;
      ctx.fillStyle = '#7c6558';
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(chimPx - 4.5, chimPy, 9, 13, 1.5);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#5c493f';
      ctx.fillRect(chimPx - 5.5, chimPy - 1.5, 11, 3);
      ctx.strokeRect(chimPx - 5.5, chimPy - 1.5, 11, 3);

      if (c.smoke) {
        for (let s = 0; s < 3; s++) {
          const st = (time * 0.42 + s * 0.33 + cx * 0.01) % 1;
          const smx = chimPx + Math.sin(time * 2.1 + s * 2.3 + cx) * 4 + st * 9;
          const smy = chimPy - 3 - st * 24;
          const smr = 2.6 + st * 5.2;
          ctx.fillStyle = `rgba(241, 245, 249, ${(1 - st) * 0.36})`;
          ctx.beginPath();
          ctx.arc(smx, smy, smr, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Pitched Shingled Roof with crisp dark ink outline
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(cx - 6, cy + 19);
      ctx.lineTo(cx + c.w / 2, cy - 4);
      ctx.lineTo(cx + c.w + 6, cy + 19);
      ctx.closePath();
      ctx.fillStyle = c.roof;
      ctx.fill();

      // Clip interior roof for sunlit slope + horizontal shingle courses
      ctx.save();
      ctx.clip();
      ctx.fillStyle = c.roofHi;
      ctx.beginPath();
      ctx.moveTo(cx - 6, cy + 19);
      ctx.lineTo(cx + c.w / 2, cy - 4);
      ctx.lineTo(cx + c.w / 2, cy + 19);
      ctx.closePath();
      ctx.fill();

      // Layered shingle rows
      ctx.strokeStyle = c.roofDark;
      ctx.lineWidth = 1.1;
      for (let ry = cy + 3; ry <= cy + 16; ry += 4.5) {
        ctx.beginPath();
        ctx.moveTo(cx - 6, ry);
        ctx.lineTo(cx + c.w + 6, ry);
        ctx.stroke();
        const offset = (((ry - cy) / 4.5) | 0) % 2 === 0 ? 0 : 4;
        for (let rx = cx - 4 + offset; rx < cx + c.w + 4; rx += 8) {
          ctx.beginPath();
          ctx.moveTo(rx, ry - 4.5);
          ctx.lineTo(rx, ry);
          ctx.stroke();
        }
      }
      ctx.restore();

      // Crisp dark #0f172a roof outline & eaves trim
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 2.0;
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(cx - 6, cy + 19);
      ctx.lineTo(cx + c.w / 2, cy - 4);
      ctx.lineTo(cx + c.w + 6, cy + 19);
      ctx.closePath();
      ctx.stroke();
      ctx.restore();

      // Crisp readable building sign pill
      ctx.fillStyle = 'rgba(15, 23, 42, 0.90)';
      ctx.beginPath();
      ctx.roundRect(cx + c.w / 2 - 22, cy + 3, 44, 13.5, 999);
      ctx.fill();
      ctx.strokeStyle = `${c.accent}bb`;
      ctx.lineWidth = 1.1;
      ctx.stroke();
      ctx.fillStyle = '#f8fafc';
      ctx.font = '800 8px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(c.label, cx + c.w / 2, cy + 12.2);
    }

    // 7. Warm Wooden Gate Archway on East Side + Flickering Lanterns
    const gateTopY = y - 36;
    const gateBotY = y + 36;
    const gateX = x + radius - 4;
    const flicker = 0.78 + Math.sin(time * 7.5) * 0.12 + Math.sin(time * 13.1) * 0.08;

    // Warm timber overhead archway beam connecting north & south gate pillars
    ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
    ctx.beginPath();
    ctx.roundRect(gateX + 2, gateTopY + 4, 12, gateBotY - gateTopY - 4, 3);
    ctx.fill();

    ctx.fillStyle = '#7c4820';
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.roundRect(gateX - 3, gateTopY + 2, 11, gateBotY - gateTopY - 4, 3);
    ctx.fill();
    ctx.stroke();

    // Sunlit oak plank highlight & iron bracket bands on archway
    ctx.fillStyle = '#a86936';
    ctx.fillRect(gateX - 1.5, gateTopY + 5, 4, gateBotY - gateTopY - 10);
    ctx.fillStyle = '#334155';
    ctx.fillRect(gateX - 3, gateTopY + 13, 11, 3);
    ctx.fillRect(gateX - 3, gateBotY - 16, 11, 3);

    // Gate stone/timber pillars + warm flickering lanterns
    for (const ly of [gateTopY, gateBotY]) {
      const lg = ctx.createRadialGradient(gateX + 4, ly, 2, gateX + 4, ly, 38);
      lg.addColorStop(0, `rgba(251, 191, 36, ${0.62 * flicker})`);
      lg.addColorStop(0.5, `rgba(245, 158, 11, ${0.20 * flicker})`);
      lg.addColorStop(1, 'rgba(245, 158, 11, 0)');
      ctx.fillStyle = lg;
      ctx.beginPath();
      ctx.arc(gateX + 4, ly, 38, 0, Math.PI * 2);
      ctx.fill();

      // Mossy stone base + oak post cap
      ctx.fillStyle = '#8b8273';
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.roundRect(gateX - 7, ly - 9, 16, 18, 3);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#b45309';
      ctx.beginPath();
      ctx.roundRect(gateX - 5, ly - 7, 12, 6, 2);
      ctx.fill();

      // Glowing amber lantern orb
      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      ctx.arc(gateX + 1, ly + 1, 3.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#92400e';
      ctx.lineWidth = 1;
      ctx.stroke();
    }

    // 8. Central Glowing Aether Fountain / Obelisk (warm carved sandstone basin)
    const fGlow = ctx.createRadialGradient(fx, fy - 4, 4, fx, fy - 4, 40);
    fGlow.addColorStop(0, 'rgba(56, 189, 248, 0.52)');
    fGlow.addColorStop(0.55, 'rgba(56, 189, 248, 0.16)');
    fGlow.addColorStop(1, 'rgba(56, 189, 248, 0)');
    ctx.fillStyle = fGlow;
    ctx.beginPath();
    ctx.arc(fx, fy - 4, 40, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#7e7466';
    ctx.beginPath();
    ctx.ellipse(fx, fy + 4, 24, 14, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 2.0;
    ctx.stroke();
    ctx.strokeStyle = '#d6c7ae';
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.ellipse(fx, fy + 3, 21.5, 12, 0, 0, Math.PI * 2);
    ctx.stroke();

    // Shimmering Aether water surface
    ctx.fillStyle = '#0ea5e9';
    ctx.beginPath();
    ctx.ellipse(fx, fy + 2, 18, 10, 0, 0, Math.PI * 2);
    ctx.fill();
    const rip = (time * 0.9) % 1;
    ctx.strokeStyle = `rgba(224, 242, 254, ${(1 - rip) * 0.75})`;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.ellipse(fx, fy + 2, 4 + rip * 14, 2 + rip * 7.5, 0, 0, Math.PI * 2);
    ctx.stroke();

    // Floating Aether Obelisk Spire
    const obBob = Math.sin(time * 2.8) * 2.5;
    ctx.fillStyle = '#bae6fd';
    ctx.beginPath();
    ctx.moveTo(fx, fy - 28 + obBob);
    ctx.lineTo(fx + 7, fy - 11 + obBob);
    ctx.lineTo(fx, fy - 3 + obBob);
    ctx.lineTo(fx - 7, fy - 11 + obBob);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#38bdf8';
    ctx.beginPath();
    ctx.moveTo(fx, fy - 28 + obBob);
    ctx.lineTo(fx + 7, fy - 11 + obBob);
    ctx.lineTo(fx, fy - 3 + obBob);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(fx, fy - 28 + obBob);
    ctx.lineTo(fx + 7, fy - 11 + obBob);
    ctx.lineTo(fx, fy - 3 + obBob);
    ctx.lineTo(fx - 7, fy - 11 + obBob);
    ctx.closePath();
    ctx.stroke();

    // 9. Town Banner Pill (culled cleanly if overlapping minimap)
    const bob = Math.sin(time * 2.2) * 2;
    const bannerY = y - radius - 30 + bob;
    if (!this._overlapsMinimap(x, bannerY, 88, 0, 26, mmRect)) {
      ctx.fillStyle = 'rgba(10, 17, 32, 0.92)';
      ctx.beginPath();
      ctx.roundRect(x - 88, bannerY, 176, 26, 999);
      ctx.fill();
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.fillStyle = '#fef3c7';
      ctx.font = '800 11px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('✦ HEARTHHAVEN TOWN ✦', x, bannerY + 16.5);
    }

    ctx.restore();
  }

  _drawTownMotes(ctx, time) {
    const { x, y } = TOWN;
    ctx.save();
    for (let i = 0; i < 8; i++) {
      const a = time * 0.45 + i * (Math.PI / 4);
      const r = 38 + (i % 3) * 32;
      const mx = x + Math.cos(a) * r;
      const my = y + Math.sin(a * 0.8) * (r * 0.7) - ((time * 12 + i * 19) % 36);
      const alpha = 0.25 + Math.sin(time * 3 + i) * 0.25;
      ctx.fillStyle = i % 2 === 0 ? `rgba(253, 224, 71, ${alpha})` : `rgba(125, 211, 252, ${alpha})`;
      ctx.beginPath();
      ctx.arc(mx, my, 2.1, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  _drawAmbientParticles(ctx, biomeId, viewW, viewH, time) {
    const cfg = BIOME_AMBIENT[biomeId] || BIOME_AMBIENT.meadow;
    ctx.save();
    for (let i = 0; i < this._ambientSeeds.length; i++) {
      const s = this._ambientSeeds[i];
      let x, y;
      if (cfg.mode === 'wind') {
        x = ((s.u * viewW + time * 140 * s.speed) % (viewW + 80)) - 40;
        y = ((s.v * viewH + Math.sin(time * 2 + s.phase) * 18 + time * 26 * s.speed) % viewH);
        const alpha = 0.16 + Math.sin(time * 3 + s.phase) * 0.10;
        ctx.strokeStyle = cfg.color;
        ctx.globalAlpha = Math.max(0.05, alpha);
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(x - 16 * s.size, y - 3);
        ctx.quadraticCurveTo(x, y + 3, x + 16 * s.size, y - 2);
        ctx.stroke();
        continue;
      } else if (cfg.mode === 'ember') {
        x = (s.u * viewW + Math.sin(time * 1.4 + s.phase) * 28 + viewW) % viewW;
        y = ((s.v * viewH - time * 36 * s.speed) % viewH + viewH) % viewH;
      } else if (cfg.mode === 'prism') {
        x = (s.u * viewW + Math.cos(time * 0.8 + s.phase) * 20 + viewW) % viewW;
        y = ((s.v * viewH - time * 16 * s.speed) % viewH + viewH) % viewH;
      } else {
        // firefly / dust / mist
        x = (s.u * viewW + Math.sin(time * 0.7 * s.speed + s.phase) * 32 + viewW) % viewW;
        y = (s.v * viewH + Math.cos(time * 0.6 * s.speed + s.phase) * 22 + viewH) % viewH;
      }

      const pulse = 0.35 + Math.sin(time * 3.2 + s.phase) * 0.35;
      ctx.globalAlpha = Math.max(0.08, pulse);
      ctx.fillStyle = cfg.glow;
      ctx.beginPath();
      ctx.arc(x, y, s.size * 2.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = cfg.color;
      ctx.beginPath();
      ctx.arc(x, y, s.size * 0.75, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  _drawVignette(ctx, viewW, viewH) {
    const cx = viewW / 2;
    const cy = viewH / 2;
    const outerR = Math.hypot(cx, cy);
    const g = ctx.createRadialGradient(cx, cy, outerR * 0.56, cx, cy, outerR);
    g.addColorStop(0, 'rgba(0, 0, 0, 0)');
    g.addColorStop(1, 'rgba(5, 10, 22, 0.38)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, viewW, viewH);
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
      text = '★ Quest Ready to Claim in Town!';
    } else {
      const q = firstIncomplete;
      const cleanTitle = q.title.replace(/\s*\[[^\]]+\]\s*/g, '').trim();
      const progStr = `${firstProg.current}/${firstProg.target}`;
      text = `◆ ${cleanTitle} (${progStr})`;
    }

    ctx.save();
    const compact = viewW < 500;
    ctx.font = compact ? '700 10px system-ui, sans-serif' : '700 11px system-ui, sans-serif';
    const maxAvailW = Math.max(120, Math.min(280, (mmRect ? mmRect.mmLeft : viewW - 120) - 22));
    const padX = compact ? 10 : 12;
    let displayText = text;
    if (ctx.measureText(displayText).width + padX * 2 > maxAvailW) {
      while (displayText.length > 8 && ctx.measureText(`${displayText}…`).width + padX * 2 > maxAvailW) {
        displayText = displayText.slice(0, -1);
      }
      displayText = `${displayText.trim()}…`;
    }
    const pillW = Math.min(maxAvailW, Math.ceil(ctx.measureText(displayText).width) + padX * 2);
    const pillH = compact ? 24 : 26;
    const px = 12;
    const py = 12;

    const goldPulse = 0.72 + Math.sin(time * 4.2) * 0.28;
    ctx.fillStyle = isClaimable ? 'rgba(30, 22, 10, 0.88)' : 'rgba(10, 17, 32, 0.82)';
    ctx.beginPath();
    ctx.roundRect(px, py, pillW, pillH, 999);
    ctx.fill();

    ctx.strokeStyle = isClaimable
      ? `rgba(250, 204, 21, ${0.55 + goldPulse * 0.40})`
      : 'rgba(148, 163, 184, 0.34)';
    ctx.lineWidth = isClaimable ? 1.5 : 1.1;
    ctx.stroke();

    ctx.fillStyle = isClaimable ? '#fde047' : '#e2e8f0';
    ctx.textAlign = 'left';
    ctx.fillText(displayText, px + padX, py + pillH / 2 + 3.6);
    ctx.restore();
  }

  drawMinimap(ctx, state, viewW, viewH, time = 0) {
    const { mx, my, mw, mh } = this._getMinimapRect(viewW, viewH);
    const sx = mw / WORLD_W;
    const sy = mh / WORLD_H;

    ctx.save();

    // Frosted dark glass frame
    ctx.fillStyle = 'rgba(10, 17, 32, 0.84)';
    ctx.beginPath();
    ctx.roundRect(mx - 5, my - 5, mw + 10, mh + 10, 10);
    ctx.fill();
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.38)';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    // Clipped map area
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(mx, my, mw, mh, 6);
    ctx.clip();

    // Biome tints
    for (const b of BIOMES) {
      ctx.fillStyle = b.ground;
      ctx.fillRect(mx + b.x * sx, my + b.y * sy, b.w * sx, b.h * sy);
    }

    // Roads, River & Bridges
    for (const p of PROPS) {
      if (p.type === 'road') {
        ctx.fillStyle = 'rgba(196, 168, 120, 0.52)';
        ctx.fillRect(mx + p.x * sx, my + p.y * sy, Math.max(1.5, p.w * sx), Math.max(1.5, p.h * sy));
      } else if (p.type === 'river') {
        ctx.fillStyle = '#0284c7';
        ctx.fillRect(mx + p.x * sx, my + p.y * sy, Math.max(3, p.w * sx), p.h * sy);
      } else if (p.type === 'bridge') {
        ctx.fillStyle = '#d97706';
        ctx.fillRect(mx + p.x * sx, my + p.y * sy, Math.max(4, p.w * sx), Math.max(2.5, p.h * sy));
      }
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
    ctx.fillStyle = 'rgba(56, 189, 248, 0.34)';
    ctx.beginPath();
    ctx.arc(tx, ty, 6.5, 0, Math.PI * 2);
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
        ctx.fillStyle = '#fb7185';
        ctx.beginPath();
        ctx.arc(ex, ey, 2.3, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Camera viewport frame
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.28)';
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

  _drawPromptPill(ctx, nearbyPrompt, viewW, viewH, time) {
    ctx.save();
    ctx.font = '800 12px system-ui, sans-serif';
    const tw = ctx.measureText(nearbyPrompt).width;
    const bw = Math.min(viewW - 24, tw + 34);
    const bx = (viewW - bw) / 2;
    const by = viewH - 46;
    const pulse = 0.72 + Math.sin(time * 4.5) * 0.28;

    ctx.fillStyle = 'rgba(10, 17, 32, 0.90)';
    ctx.beginPath();
    ctx.roundRect(bx, by, bw, 32, 999);
    ctx.fill();
    ctx.strokeStyle = `rgba(56, 189, 248, ${pulse})`;
    ctx.lineWidth = 1.6;
    ctx.stroke();

    ctx.fillStyle = '#e0f2fe';
    ctx.textAlign = 'center';
    ctx.fillText(nearbyPrompt, viewW / 2, by + 20);
    ctx.restore();
  }
}
