import { CHAR_BY_ID } from '../../../src/data/characters.js';
import { ELEMENTS } from '../../../src/data/elements.js';
import { MATERIALS } from '../../../src/data/items.js';
import * as QuestsData from '../../../src/data/quests.js';
import * as WorldData from '../../../src/data/world.js';
import { GOLD, GOLD_LT, INK, TAU, flame, glow, light, makeCanvas, pixelScale, rgba, rng, starD } from '../../../src/engine/artkit.js';
import { drawCharacterBody } from './sprites.js';
import * as StateMod from '../../../src/engine/state.js';
import {
  COTTAGES, DECOR, RUNES, TOWN_R, bridgeSprites, campSprite, cottageSprite, drawChest, drawCrystal,
  drawPassage, drawSparBanner, drawTidePool, drawWindSpire, fountainSprite, gateTowerSprite, nodeSprite,
  pillarSprite, put, rockSprite, shadow, sprite, stallSprite, townFrontSprite, townGroundSprite, treeSprites,
} from './worldProps.js';
import {
  biomeIdAt, drawTerrain, drawTerrainMinimap, getObstacleShapes, isInsideObstacle, isOpenGround, nearRiver,
  onPassage, riverShape, surfacePattern,
} from '../../../src/engine/worldTerrain.js';
import { TOWER_PORTAL } from '../data/tower.js';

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
  meadow:  { colors: ['#ffc3d8', '#fff0a8', '#ffffff'], mode: 'petal' },
  cavern:  { colors: ['#7ef0c4', '#a7f3d0', '#bae6fd'], mode: 'dust' },
  quarry:  { colors: ['#ffe9c0', '#e8d2a8'], mode: 'dust' },
  shoals:  { colors: ['#e0f9ff', '#99f6e4', '#ffffff'], mode: 'dust' },
  river:   { colors: ['#d5f7ff', '#a8ecff'], mode: 'dust' },
  trench:  { colors: ['#7dd3fc', '#38bdf8', '#a5f3fc'], mode: 'prism' },
  steppe:  { colors: ['#fde68a', '#fbbf24', '#fed7aa'], mode: 'wind' },
  ember:   { colors: ['#ff7a2a', '#ffc04a'], mode: 'ember' },
  caldera: { colors: ['#ff5a1f', '#ffb347', '#fca5a5'], mode: 'ember' },
  gale:    { colors: ['#e4ffe9', '#b8f0d0'], mode: 'wind' },
  crags:   { colors: ['#f1f5f9', '#d1fae5', '#e2e8f0'], mode: 'wind' },
  ruins:   { colors: ['#ff9df0', '#8fe6ff', '#ffe9a0'], mode: 'prism' },
  prism:   { colors: ['#6fe3ff', '#ff8bf0', '#ffe07a'], mode: 'prism' },
  sanctum: { colors: ['#fff3c4', '#c7d2fe', '#e0f2fe'], mode: 'prism' },
};

const BIOME_DECOR_KINDS = {
  meadow:  ['bush', 'fern', 'wildflower', 'bramble', 'bush', 'fern', 'wildflower', 'mushroom_log', 'stump'],
  cavern:  ['stalagmite', 'glow_shroom', 'crystal', 'fern', 'glow_shroom', 'mushroom_log'],
  quarry:  ['pine', 'bramble', 'fern', 'stump', 'wildflower'],
  shoals:  ['coral', 'reeds', 'bush', 'kelp_frond', 'wildflower', 'fern'],
  river:   ['reeds', 'fern', 'bush', 'wildflower', 'pine'],
  trench:  ['kelp_frond', 'coral', 'glow_shroom', 'crystal', 'kelp_frond'],
  steppe:  ['prairie_tuft', 'scrub', 'prairie_tuft', 'ember_bracken', 'stump'],
  ember:   ['dead', 'basalt', 'ember_bracken', 'basalt', 'ember_bracken', 'dead'],
  caldera: ['basalt', 'dead', 'ember_bracken', 'basalt'],
  gale:    ['pine', 'fern', 'wildflower', 'frost_scrub', 'bush'],
  crags:   ['pine', 'frost_scrub', 'basalt', 'scrub', 'bramble'],
  ruins:   ['column', 'crystal', 'prism_fern', 'wildflower'],
  prism:   ['crystal', 'prism_fern', 'column', 'prism_fern'],
  sanctum: ['column', 'prism_fern', 'crystal', 'wildflower'],
};

const RIDGE_TREE_POOLS = {
  meadow:  ['pine', 'oak', 'bluepine', 'birch', 'willow', 'maple', 'blossom', 'oak'],
  shoals:  ['palm', 'willow', 'palm', 'blossom'],
  river:   ['willow', 'birch', 'oak', 'pine'],
  steppe:  ['acacia', 'acacia', 'maple', 'gold'],
  gale:    ['wind_pine', 'pine', 'birch', 'bluepine'],
  crags:   ['wind_pine', 'bluepine', 'pine'],
  ember:   ['ash', 'ash', 'ash'],
  caldera: ['ash', 'ash', 'ash'],
  quarry:  ['pine', 'bluepine', 'oak'],
  prism:   ['crystal_tree', 'crystal_tree', 'blossom'],
  ruins:   ['crystal_tree', 'sanctum_oak', 'birch'],
  sanctum: ['sanctum_oak', 'sanctum_oak', 'crystal_tree'],
  trench:  ['kelp_tree', 'kelp_tree', 'crystal_tree'],
};

function pointInPoly(x, y, pts) {
  let inside = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const xi = pts[i][0], yi = pts[i][1], xj = pts[j][0], yj = pts[j][1];
    if (((yi > y) !== (yj > y)) && (x < ((xj - xi) * (y - yi)) / (yj - yi + 1e-9) + xi)) inside = !inside;
  }
  return inside;
}

function insideCliffInset(x, y, pts, pad = 26) {
  return pointInPoly(x, y, pts)
    && pointInPoly(x - pad, y, pts) && pointInPoly(x + pad, y, pts)
    && pointInPoly(x, y - pad, pts) && pointInPoly(x, y + pad, pts);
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

function getMapQuests(mapId) {
  if (typeof QuestsData.getQuestsForMap === 'function') {
    return QuestsData.getQuestsForMap(mapId) || [];
  }
  const all = QuestsData.QUESTS || [];
  return all.filter((q) => !q.mapId || q.mapId === mapId);
}

function getMap(mapId) {
  if (typeof WorldData.getMap === 'function') return WorldData.getMap(mapId);
  return {
    id: mapId || 'map_1',
    name: 'Frontier',
    theme: 'meadow',
    width: WorldData.WORLD_W || 1800,
    height: WorldData.WORLD_H || 1300,
    town: WorldData.TOWN || { x: 280, y: 610, radius: 110, name: 'Camp' },
    biomes: WorldData.BIOMES || [{ id: 'meadow', name: 'Frontier', x: 0, y: 0, w: 1800, h: 1300 }],
    props: WorldData.PROPS || [],
    enemySquads: WorldData.ENEMY_SQUADS || [],
    materialNodes: WorldData.MATERIAL_NODES || [],
    silverCaches: WorldData.SILVER_CACHES || WorldData.BRONZE_CACHES || [],
    chests: WorldData.CHESTS || [],
  };
}

function hashMapId(id = 'map_1') {
  let h = 60317;
  for (let i = 0; i < id.length; i++) h = ((h * 33) ^ id.charCodeAt(i)) >>> 0;
  return h;
}

/** Walk-through scenery scattered by biome for a given map, kept clear of interactables. */
function buildDecor(map) {
  const mapW = map.width || 1800;
  const mapH = map.height || 1300;
  const props = map.props || [];
  const nodes = map.materialNodes || [];
  const caches = map.silverCaches || [];
  const chests = map.chests || [];
  const squads = map.enemySquads || [];
  const town = map.town;
  const spawn = map.spawn;

  const r = rng(hashMapId((map.id || 'map_1') + '_d1'));
  const out = [];
  const busy = [
    ...props.filter((p) => p && p.r).map((p) => [p.x, p.y, p.r + 44]),
    ...nodes.map((n) => [n.x, n.y, 58]),
    ...caches.map((b) => [b.x, b.y, 52]),
    ...chests.map((n) => [n.x, n.y, 58]),
    ...squads.map((n) => [n.x, n.y, 128]),
  ];
  if (town && town.radius) busy.push([town.x, town.y, town.radius + 50]);
  if (spawn) busy.push([spawn.x, spawn.y, 54]);

  const targetCount = Math.min(108, Math.max(48, Math.round((mapW * mapH) / 23000)));
  for (let i = 0; i < targetCount * 10 && out.length < targetCount; i++) {
    const x = 32 + r() * (mapW - 64);
    const y = 60 + r() * (mapH - 86);
    const pick = r();
    const v = (r() * 4) | 0;
    if (!isOpenGround(x, y, 24, map)) continue;
    if (isInsideObstacle(x, y, map, 24)) continue;
    if (onPassage(x, y, 22, map)) continue;
    if (busy.some(([bx, by, br]) => Math.hypot(x - bx, y - by) < br)) continue;
    if (out.some((d) => Math.hypot(d.x - x, d.y - y) < 82)) continue;
    const biome = biomeIdAt(x, y, map);
    const list = BIOME_DECOR_KINDS[biome] || BIOME_DECOR_KINDS.meadow;
    const kind = list[(pick * list.length) | 0];
    out.push({ x, y, kind, v: kind === 'bush' ? v : (v % 3) });
  }

  // Sparse biome-appropriate cliff-top understory accents along elevated ridges
  const cliffs = (map.obstacles || []).filter((o) => o && o.shape === 'poly' && o.kind === 'cliff' && o.points?.length >= 3);
  for (const cl of cliffs) {
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    for (const [px, py] of cl.points) {
      if (px < minX) minX = px; if (px > maxX) maxX = px;
      if (py < minY) minY = py; if (py > maxY) maxY = py;
    }
    const tries = Math.min(18, Math.max(4, Math.round(((maxX - minX) * (maxY - minY)) / 20000)));
    for (let i = 0; i < tries; i++) {
      const x = minX + 22 + r() * Math.max(4, maxX - minX - 44);
      const y = minY + 22 + r() * Math.max(4, maxY - minY - 44);
      if (r() > 0.55) continue;
      if (!insideCliffInset(x, y, cl.points, 24)) continue;
      if (out.some((d) => Math.hypot(d.x - x, d.y - y) < 92)) continue;
      const b = biomeIdAt(x, y, map);
      const kinds = (b === 'ember' || b === 'caldera') ? ['ember_bracken', 'basalt', 'dead']
        : b === 'steppe' ? ['prairie_tuft', 'scrub', 'ember_bracken']
        : b === 'cavern' ? ['stalagmite', 'glow_shroom', 'crystal']
        : (b === 'prism' || b === 'sanctum' || b === 'ruins') ? ['prism_fern', 'crystal', 'column']
        : (b === 'crags' || b === 'gale') ? ['frost_scrub', 'pine', 'bramble']
        : b === 'trench' ? ['kelp_frond', 'coral', 'glow_shroom']
        : ['bramble', 'fern', 'bush', 'wildflower'];
      out.push({ x, y, kind: kinds[(r() * kinds.length) | 0], v: (r() * 4) | 0 });
    }
  }
  return out;
}

/** Sparse scenic woodland accents crowning elevated polygon cliff plateaus (never blocking paths). */
function buildRidgeTrees(map) {
  if (map.theme === 'cavern') return [];
  const r = rng(hashMapId((map.id || 'map_1') + '_ridge_d1'));
  const cliffs = (map.obstacles || []).filter((o) => o && o.shape === 'poly' && o.kind === 'cliff' && o.points?.length >= 3);
  const existing = (map.props || []).filter((p) => p.type === 'tree');
  const town = map.town;
  const out = [];
  for (const cl of cliffs) {
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    for (const [px, py] of cl.points) {
      if (px < minX) minX = px; if (px > maxX) maxX = px;
      if (py < minY) minY = py; if (py > maxY) maxY = py;
    }
    const area = (maxX - minX) * (maxY - minY);
    const want = Math.min(5, Math.max(1, Math.round(area / 52000)));
    let placed = 0;
    for (let i = 0; i < want * 8 && placed < want; i++) {
      const x = minX + 26 + r() * Math.max(4, maxX - minX - 52);
      const y = minY + 26 + r() * Math.max(4, maxY - minY - 52);
      if (!insideCliffInset(x, y, cl.points, 30)) continue;
      if (town && Math.hypot(x - town.x, y - town.y) < town.radius + 64) continue;
      if (existing.some((t) => Math.hypot(t.x - x, t.y - y) < 82)) continue;
      if (out.some((t) => Math.hypot(t.x - x, t.y - y) < 98)) continue;
      const biome = biomeIdAt(x, y, map);
      if (biome === 'cavern') continue;
      const pool = RIDGE_TREE_POOLS[biome] || RIDGE_TREE_POOLS.meadow;
      const species = pool[(r() * pool.length) | 0];
      out.push({ type: 'tree', x, y, r: 21 + ((r() * 6) | 0), species, ridge: true });
      placed++;
    }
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

    this._activeMapId = null;
    this._currentMap = null;

    // Breadcrumb trail for trailing RPG squad companions
    this.trail = [];
    // Footstep dust puffs
    this.dustPuffs = [];
    this.dustCooldown = 0;
    this._labels = [];

    this._decor = null;
    this._ridgeTrees = [];
    this._trackerRect = { right: 240, bottom: 72 };
    this._ambientSeeds = this._buildAmbientSeeds();
    this._vignette = null;
    this._minimapArt = null;
    this._pools = new Map();
  }

  _buildAmbientSeeds() {
    const r = rng(42913);
    return Array.from({ length: 46 }, () => ({
      u: r(), v: r(), speed: 0.45 + r() * 0.85, size: 1.4 + r() * 2, phase: r() * TAU,
    }));
  }

  _resolveMap(state) {
    const mapId = state?.currentMapId || 'map_1';
    return getMap(mapId);
  }

  _syncMap(state, viewW, viewH) {
    const map = this._resolveMap(state);
    if (!map) return null;
    if (this._activeMapId !== map.id || this._currentMap !== map) {
      this._activeMapId = map.id;
      this._currentMap = map;
      this._decor = buildDecor(map);
      this._ridgeTrees = buildRidgeTrees(map);
      this._minimapArt = null;
      this._pools = new Map();
      this.trail = [];
      this.dustPuffs = [];
      this.lastPx = null;
      this.lastPy = null;

      // Snap camera cleanly to player position clamped to new map bounds
      const mapW = map.width || 1800;
      const mapH = map.height || 1300;
      const px = state?.player?.x ?? map.spawn?.x ?? mapW / 2;
      const py = state?.player?.y ?? map.spawn?.y ?? mapH / 2;
      this.camX = viewW >= mapW
        ? (mapW - viewW) / 2
        : Math.max(0, Math.min(mapW - viewW, px - viewW / 2));
      this.camY = viewH >= mapH
        ? (mapH - viewH) / 2
        : Math.max(0, Math.min(mapH - viewH, py - viewH / 2));
      this.camInitialized = true;
    }
    return map;
  }

  getBiomeAt(x, y, mapArg = null) {
    const map = (mapArg && mapArg.biomes) ? mapArg : (this._currentMap || getMap('map_1'));
    const biomes = map?.biomes || [];
    for (let i = biomes.length - 1; i >= 0; i--) {
      const b = biomes[i];
      if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) return b;
    }
    return biomes[0] || { id: map?.theme || 'meadow', name: map?.name || 'Wilds' };
  }

  screenToWorld(sx, sy, viewW, viewH) {
    return {
      x: sx + this.camX,
      y: sy + this.camY,
    };
  }

  _isEnemyDefeated(state, enemyId) {
    return !!(state?.defeatedEnemies?.[enemyId] || state?.cooldownEnemies?.[enemyId]);
  }

  _isNodeCollected(state, nodeId) {
    return !!(state?.collectedNodes?.[nodeId] || state?.gatheredNodes?.[nodeId]);
  }

  _isChestGuarded(state, map, ch) {
    if (!ch || state?.openedChests?.[ch.id]) return false;
    if (ch.guardedBy && !this._isEnemyDefeated(state, ch.guardedBy)) return true;
    const squads = map.enemySquads || [];
    return squads.some((sq) => sq.isGuardian && sq.guardsChest === ch.id && !this._isEnemyDefeated(state, sq.id));
  }

  _isCompanionBlocked(x, y, map, pad = 6, avoidTown = false) {
    if (!map) return false;
    const mapW = map.width || 1800;
    const mapH = map.height || 1300;
    if (x < 24 || x > mapW - 24 || y < 24 || y > mapH - 24) return true;
    const onWalkablePassage = onPassage(x, y, 0, map);
    if (!onWalkablePassage) {
      if (isInsideObstacle(x, y, map, pad)) return true;
      if (nearRiver(x, y, pad, map)) return true;
    }
    const props = map.props || [];
    for (let i = 0; i < props.length; i++) {
      const pr = props[i];
      if (!pr) continue;
      if (pr.type === 'lava_pool' && Math.hypot(x - pr.x, (y - pr.y) * 1.4) < (pr.r || 40) + pad + 4) return true;
      if (pr.type === 'tide_pool' && Math.hypot(x - pr.x, (y - pr.y) * 1.35) < (pr.r || 36) + pad + 2) return true;
    }
    if (avoidTown && map.town && map.town.radius) {
      if (Math.hypot(x - map.town.x, y - map.town.y) < map.town.radius + 14) return true;
    }
    return false;
  }

  _updateTrailAndDust(state, map, dt, moveMeta) {
    const px = state.player.x;
    const py = state.player.y;
    const facing = state.player.facing >= 0 ? 1 : -1;

    const jumped = this.lastPx === null || Math.hypot(px - this.lastPx, py - this.lastPy) > 200;
    const movedDist = this.lastPx === null ? 0 : Math.hypot(px - this.lastPx, py - this.lastPy);
    const isMoving = moveMeta.isMoving !== undefined ? !!moveMeta.isMoving : movedDist > 0.35;

    if (jumped) {
      this.trail = [];
      const outsideTown = !!(map?.town?.radius && Math.hypot(px - map.town.x, py - map.town.y) > map.town.radius + 8);
      const dirs = [
        [-facing, 0],
        [0, -1],
        [facing, 0],
        [0, 1],
        [-facing * 0.707, -0.707],
        [facing * 0.707, -0.707],
        [-facing * 0.707, 0.707],
        [facing * 0.707, 0.707],
      ];
      let bestPts = null;
      let bestCount = -1;
      for (const [dx, dy] of dirs) {
        const pts = [{ x: px, y: py, facing }];
        let validSteps = 0;
        for (let i = 1; i < 36; i++) {
          const tx = px + dx * i * 3.5;
          const ty = py + dy * i * 3.5;
          if (!this._isCompanionBlocked(tx, ty, map, 6, outsideTown)) {
            pts.push({ x: tx, y: ty, facing });
            validSteps = i;
          } else {
            break;
          }
        }
        if (validSteps > bestCount) {
          bestCount = validSteps;
          bestPts = pts;
        }
        if (validSteps >= 28) break;
      }
      this.trail = bestPts || [{ x: px, y: py, facing }];
      const tail = this.trail[this.trail.length - 1];
      while (this.trail.length < 36) this.trail.push({ x: tail.x, y: tail.y, facing });
    } else if (movedDist > 2.2) {
      this.trail.unshift({ x: px, y: py, facing });
      if (this.trail.length > 96) this.trail.length = 96;
    }

    this.dustCooldown -= dt;
    if (isMoving && this.dustCooldown <= 0) {
      this.dustCooldown = 0.13;
      const biome = this.getBiomeAt(px, py, map);
      const puffCol = (biome.id === 'ember' || biome.id === 'caldera') ? 'rgba(251, 146, 60, 0.45)'
        : (biome.id === 'ruins' || biome.id === 'prism' || biome.id === 'sanctum') ? 'rgba(192, 132, 252, 0.38)'
        : (biome.id === 'river' || biome.id === 'shoals' || biome.id === 'trench') ? 'rgba(186, 230, 253, 0.42)'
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

  _sampleTrailAtDistance(targetDist, fallbackX, fallbackY, fallbackFacing, map = null) {
    if (!this.trail.length) return { x: fallbackX, y: fallbackY, facing: fallbackFacing };
    let acc = 0;
    let chosenIdx = this.trail.length - 1;
    let res = { ...this.trail[chosenIdx] };
    for (let i = 1; i < this.trail.length; i++) {
      const a = this.trail[i - 1];
      const b = this.trail[i];
      const seg = Math.hypot(b.x - a.x, b.y - a.y);
      if (acc + seg >= targetDist && seg > 0.001) {
        const k = (targetDist - acc) / seg;
        chosenIdx = i;
        res = {
          x: a.x + (b.x - a.x) * k,
          y: a.y + (b.y - a.y) * k,
          facing: b.facing,
        };
        break;
      }
      acc += seg;
    }
    if (map && this._isCompanionBlocked(res.x, res.y, map, 4)) {
      for (let j = chosenIdx - 1; j >= 0; j--) {
        const pt = this.trail[j];
        if (!this._isCompanionBlocked(pt.x, pt.y, map, 4)) {
          return { x: pt.x, y: pt.y, facing: pt.facing };
        }
      }
      return { x: this.trail[0].x, y: this.trail[0].y, facing: this.trail[0].facing };
    }
    return res;
  }

  render(ctx, state, viewW, viewH, time, moveTarget, nearbyPrompt, moveMeta = {}) {
    const dt = this.lastTime > 0 ? Math.min(0.05, Math.max(0.001, time - this.lastTime)) : 0.016;
    this.lastTime = time;

    const map = this._syncMap(state, viewW, viewH);
    if (!map) return;

    const mapW = map.width || 1800;
    const mapH = map.height || 1300;
    const props = map.props || [];
    const nodes = map.materialNodes || [];
    const silverCaches = map.silverCaches || [];
    const chests = map.chests || [];
    const enemySquads = map.enemySquads || [];
    const town = map.town;

    const { isMoving } = this._updateTrailAndDust(state, map, dt, moveMeta);

    // Strictly centered player camera, clamped cleanly to active map bounds (no velocity look-ahead)
    const targetCamX = viewW >= mapW
      ? (mapW - viewW) / 2
      : Math.max(0, Math.min(mapW - viewW, state.player.x - viewW / 2));
    const targetCamY = viewH >= mapH
      ? (mapH - viewH) / 2
      : Math.max(0, Math.min(mapH - viewH, state.player.y - viewH / 2));

    this.camX = targetCamX;
    this.camY = targetCamY;
    this.camInitialized = true;

    const inView = (x, y, pad = 90) =>
      x >= this.camX - pad && x <= this.camX + viewW + pad &&
      y >= this.camY - pad && y <= this.camY + viewH + pad;
    const mmRect = this._getMinimapRect(viewW, viewH, map);
    this._mm = mmRect;
    const ppu = Math.max(1, Math.min(2, Math.ceil(pixelScale(ctx) * 2) / 2));

    // Outer backdrop (visible only if viewport exceeds map bounds)
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 0, viewW, viewH);

    ctx.save();
    ctx.translate(-Math.round(this.camX), -Math.round(this.camY));

    // 1. Painted ground (per-map cached chunks), animated rivers/obstacles, pools, bridges & passages
    drawTerrain(ctx, this.camX, this.camY, viewW, viewH, map, ppu);
    this._drawRivers(ctx, map, viewW, viewH, time);
    this._drawObstacleEffects(ctx, map, viewW, viewH, time);

    const lifted = [];
    for (const p of props) {
      if (!p) continue;
      if (p.type === 'lava_pool' && inView(p.x, p.y, (p.r || 40) + 60)) {
        this._drawLavaPool(ctx, p, time);
      } else if (p.type === 'tide_pool' && inView(p.x, p.y, (p.r || 36) + 60)) {
        drawTidePool(ctx, p.x, p.y, p.r || 36, time, ppu);
      } else if (
        p.type === 'bridge' &&
        p.x + p.w > this.camX - 40 && p.x < this.camX + viewW + 40 &&
        p.y + p.h > this.camY - 40 && p.y < this.camY + viewH + 40
      ) {
        lifted.push(this._drawBridge(ctx, p, time, ppu, map));
      }
    }
    for (const item of this._drawPassages(ctx, map, viewW, viewH, time, ppu)) {
      lifted.push(item);
    }

    // 2. Base Camp / Town courtyard (buildings join the Y-sorted layer below)
    const townVisible = !!(town && inView(town.x, town.y, (town.radius || TOWN_R) + 150));
    if (townVisible) this.drawTown(ctx, town, time, map);

    // Subtle dashed/pulsing energy tethers connecting Guardians to their Warded Chests
    this._drawGuardianTethers(ctx, state, map, time, inView);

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
    if (townVisible) this._pushTown(drawables, ctx, town, time, ppu, map);

    for (const p of props) {
      if (!p) continue;
      if (p.type !== 'tree' && p.type !== 'rock' && p.type !== 'pillar' && p.type !== 'crystal' && p.type !== 'wind_spire') continue;
      if (!inView(p.x, p.y, 120)) continue;
      drawables.push({
        y: p.y + (p.type === 'tree' ? 16 : 12),
        draw: () => {
          if (p.type === 'tree') this._drawTree(ctx, p, time, ppu, map);
          else if (p.type === 'rock') this._drawRock(ctx, p, ppu, map);
          else if (p.type === 'pillar') this._drawPillar(ctx, p, time, ppu);
          else if (p.type === 'crystal') drawCrystal(ctx, p.x, p.y, p.r || 24, time, ppu);
          else drawWindSpire(ctx, p.x, p.y, p.r || 24, time, ppu);
        },
      });
    }

    if (this._ridgeTrees?.length) {
      for (const rt of this._ridgeTrees) {
        if (!inView(rt.x, rt.y, 130)) continue;
        drawables.push({ y: rt.y + 16, draw: () => this._drawTree(ctx, rt, time, ppu, map) });
      }
    }

    if (!this._decor) this._decor = buildDecor(map);
    for (const d of this._decor) {
      if (!inView(d.x, d.y, 80)) continue;
      drawables.push({ y: d.y, draw: () => this._drawDecor(ctx, d, time, ppu) });
    }

    for (const node of nodes) {
      if (this._isNodeCollected(state, node.id)) continue;
      if (!inView(node.x, node.y, 70)) continue;
      drawables.push({ y: node.y + 8, draw: () => this._drawMaterialNode(ctx, node, time, mmRect, ppu) });
    }

    for (const cache of silverCaches) {
      if (state.collectedSilver?.[cache.id]) continue;
      if (!inView(cache.x, cache.y, 60)) continue;
      drawables.push({ y: cache.y + 6, draw: () => this._drawSilverCache(ctx, cache, time, mmRect, ppu) });
    }

    for (const ch of chests) {
      if (!inView(ch.x, ch.y, 70)) continue;
      const opened = !!state.openedChests?.[ch.id];
      const guarded = this._isChestGuarded(state, map, ch);
      drawables.push({ y: ch.y + 8, draw: () => this._drawChest(ctx, ch, opened, guarded, time, mmRect, ppu) });
    }

    for (const sq of enemySquads) {
      if (sq.isHidden) continue;
      if (!inView(sq.x, sq.y, 160)) continue;
      const defeated = this._isEnemyDefeated(state, sq.id);
      drawables.push({ y: sq.y - 30, draw: () => this._drawCamp(ctx, sq, defeated, time, ppu) });
      drawables.push({ y: sq.y + 12, draw: () => this._drawEnemySquad(ctx, sq, defeated, time, mmRect, state.player, ppu) });
    }

    // Player + up to 2 trailing squad companions
    const frontIds = state.party?.front || [];
    const backIds = state.party?.back || [];
    const allPartyIds = [...frontIds, ...backIds].filter((id) => CHAR_BY_ID[id] && state.roster?.[id]);
    const leadId = StateMod.getLeaderId(state);
    const companions = allPartyIds.filter((id) => id !== leadId).slice(0, 2);
    const walkPhase = moveMeta.walkPhase !== undefined ? moveMeta.walkPhase : time * 10;
    const faceSign = state.player.facing >= 0 ? 1 : -1;

    companions.forEach((cid, idx) => {
      const distBack = idx === 0 ? 44 : 82;
      const staggerY = idx === 0 ? -10 : 10;
      const sample = this._sampleTrailAtDistance(
        distBack,
        state.player.x,
        state.player.y,
        state.player.facing,
        map
      );
      let drawX = sample.x;
      let drawY = sample.y + staggerY;
      if (this._isCompanionBlocked(drawX, drawY, map, 4)) {
        if (!this._isCompanionBlocked(drawX, sample.y + staggerY * 0.4, map, 4)) {
          drawY = sample.y + staggerY * 0.4;
        } else if (!this._isCompanionBlocked(drawX, sample.y, map, 4)) {
          drawY = sample.y;
        } else {
          // Pull cleanly toward the leader's exact position if trail edge grazes an obstacle
          drawX = state.player.x;
          drawY = state.player.y;
          for (const k of [0.7, 0.45, 0.25]) {
            const tx = state.player.x + (sample.x - state.player.x) * k;
            const ty = state.player.y + (sample.y - state.player.y) * k;
            if (!this._isCompanionBlocked(tx, ty, map, 4)) {
              drawX = tx;
              drawY = ty;
              break;
            }
          }
        }
      }
      const cDef = CHAR_BY_ID[cid];
      const cInst = state.roster[cid];
      drawables.push({
        y: drawY + 10,
        draw: () => {
          drawCharacterBody(ctx, drawX, drawY - 1, {
            id: cid,
            charId: cid,
            name: cDef.name,
            side: 'ally',
            element: cDef.element,
            shape: cDef.shape,
            tier: cInst.tier || 1,
            slot: idx + 1,
            hitFlash: 0,
          }, 0.72, sample.facing >= 0, time, { moving: isMoving, walkPhase: walkPhase - (idx + 1) * 1.1 });
        },
      });
    });

    // Player party leader
    const leadDef = CHAR_BY_ID[leadId] || { name: 'Hero', element: 'aether', shape: 'aether' };
    const leadInst = state.roster?.[leadId] || { tier: 1 };
    const px = state.player.x;
    const py = state.player.y;
    drawables.push({
      y: py + 12,
      draw: () => {
        const pulse = 0.75 + Math.sin(time * 4) * 0.25;
        // High-contrast dark outer backing ring so player reads immediately on bright sand/shoals
        ctx.strokeStyle = 'rgba(10, 16, 20, 0.85)';
        ctx.lineWidth = 4.8;
        ctx.beginPath();
        ctx.ellipse(px, py + 17, 25, 9.5, 0, 0, TAU);
        ctx.stroke();
        ctx.strokeStyle = `rgba(140, 236, 255, ${0.78 + 0.22 * pulse})`;
        ctx.lineWidth = 2.3;
        ctx.stroke();
        ctx.fillStyle = '#dff8ff';
        ctx.strokeStyle = 'rgba(10, 16, 20, 0.88)';
        ctx.lineWidth = 2.4;
        ctx.lineJoin = 'round';
        ctx.beginPath();
        ctx.moveTo(px + faceSign * 34, py + 17);
        ctx.lineTo(px + faceSign * 26.5, py + 13.4);
        ctx.lineTo(px + faceSign * 26.5, py + 20.6);
        ctx.closePath();
        ctx.stroke();
        ctx.fill();

        drawCharacterBody(ctx, px, py - 2, {
          id: leadId,
          charId: leadId,
          name: leadDef.name,
          side: 'ally',
          element: leadDef.element,
          shape: leadDef.shape,
          tier: leadInst.tier || 1,
          slot: 0,
          hitFlash: 0,
        }, 0.94, state.player.facing >= 0, time, { moving: isMoving, walkPhase });

        this._labels.push({
          priority: 1,
          draw: (placedLabels) => {
            ctx.save();
            ctx.font = `700 9.5px ${UI_FONT}`;
            const labelW = Math.max(60, Math.ceil(ctx.measureText(leadDef.name).width) + 18);
            const prefY = py - ((leadInst.tier || 1) >= 5 ? 65 : 58);
            const altY = py + 28;
            const ty = this._placeLabelBox(placedLabels, px, prefY, labelW, 16, mmRect, altY);
            if (ty !== null) {
              this._plate(ctx, px - labelW / 2, ty, labelW, 16, 'rgba(56, 189, 248, 0.65)', 5);
              ctx.fillStyle = '#f8fafc';
              ctx.textAlign = 'center';
              ctx.fillText(leadDef.name, px, ty + 11.4);
            }
            ctx.restore();
          },
        });
      },
    });

    // Aether Spire Infinite Tower Portal at the crown of Map 20
    if (map.id === TOWER_PORTAL.mapId) {
      const tx = TOWER_PORTAL.x;
      const ty = TOWER_PORTAL.y;
      const bestF = state.tower?.highestFloor || 0;
      drawables.push({
        y: ty,
        draw: () => {
          ctx.save();
          const pulse = 0.85 + Math.sin(time * 3.2) * 0.15;
          // Ground prismatic shadow & summoning runes
          ctx.save();
          ctx.translate(tx, ty + 6);
          ctx.scale(1, 0.48);
          glow(ctx, 0, 0, 56 * pulse, '#e879f9', 0.42);
          glow(ctx, 0, 0, 34 * pulse, '#facc15', 0.34);
          ctx.strokeStyle = 'rgba(232, 121, 249, 0.72)';
          ctx.lineWidth = 2.2;
          ctx.beginPath();
          ctx.arc(0, 0, 34, 0, TAU);
          ctx.stroke();
          ctx.strokeStyle = 'rgba(250, 204, 21, 0.65)';
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.arc(0, 0, 24, time * 1.1, time * 1.1 + TAU * 0.72);
          ctx.stroke();
          ctx.restore();

          // Floating prismatic monolith obelisk
          const hoverY = Math.sin(time * 2.6) * 4;
          const grad = ctx.createLinearGradient(tx - 16, ty - 52 + hoverY, tx + 16, ty + 4 + hoverY);
          grad.addColorStop(0, '#fef08a');
          grad.addColorStop(0.45, '#e879f9');
          grad.addColorStop(1, '#38bdf8');
          ctx.fillStyle = grad;
          ctx.strokeStyle = '#0f172a';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(tx, ty - 56 + hoverY);
          ctx.lineTo(tx + 16, ty - 26 + hoverY);
          ctx.lineTo(tx, ty - 2 + hoverY);
          ctx.lineTo(tx - 16, ty - 26 + hoverY);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();

          // Orbiting shards
          for (let k = 0; k < 3; k++) {
            const ang = time * 2.1 + (k * TAU) / 3;
            const sx = tx + Math.cos(ang) * 26;
            const sy = ty - 26 + Math.sin(ang) * 10 + hoverY * 0.5;
            ctx.fillStyle = k === 0 ? '#facc15' : k === 1 ? '#e879f9' : '#38bdf8';
            ctx.beginPath();
            ctx.arc(sx, sy, 3.2, 0, TAU);
            ctx.fill();
          }
          ctx.restore();

          this._labels.push({
            priority: 2,
            draw: (placedLabels) => {
              ctx.save();
              ctx.font = `700 10px ${UI_FONT}`;
              const text = bestF > 0 ? `✦ Aether Spire · Best F${bestF}` : '✦ Aether Spire · Floor 1';
              const lw = Math.ceil(ctx.measureText(text).width) + 18;
              const tyPos = this._placeLabelBox(placedLabels, tx, ty - 74, lw, 18, mmRect, ty + 20);
              if (tyPos !== null) {
                this._plate(ctx, tx - lw / 2, tyPos, lw, 18, 'rgba(232, 121, 249, 0.85)', 6);
                ctx.fillStyle = '#fde68a';
                ctx.textAlign = 'center';
                ctx.fillText(text, tx, tyPos + 12.6);
              }
              ctx.restore();
            },
          });
        },
      });
    }

    this._labels = [];
    drawables.sort((a, b) => a.y - b.y);
    for (const d of drawables) d.draw();

    if (townVisible) this._drawTownMotes(ctx, town, time);
    ctx.restore();

    // 4. Screen-space atmosphere (drawn BEFORE deferred nameplates so wind/motes never slice across text)
    const activeBiome = this.getBiomeAt(state.player.x, state.player.y, map);
    this._drawCloudShadows(ctx, viewW, viewH, time);
    this._drawAmbientParticles(ctx, activeBiome.id, viewW, viewH, time);
    this._drawVignette(ctx, viewW, viewH);

    // 5. Minimap (top-right) & Story + Exploration tracker (top-left) — updates _trackerRect before label placement
    this.drawMinimap(ctx, state, map, viewW, viewH, time);
    this._drawQuestTracker(ctx, state, map, viewW, mmRect, time);

    // 6. Deferred priority-sorted world nameplates (with per-frame bounding-box collision avoidance)
    if (this._labels.length) {
      const placedLabels = [];
      if (nearbyPrompt) {
        placedLabels.push({
          left: viewW / 2 - 140,
          right: viewW / 2 + 140,
          top: viewH - 50,
          bottom: viewH - 8,
        });
      }
      this._labels.sort((a, b) => (a.priority ?? 5) - (b.priority ?? 5));
      ctx.save();
      ctx.translate(-Math.round(this.camX), -Math.round(this.camY));
      for (const item of this._labels) {
        if (typeof item === 'function') item(placedLabels);
        else item.draw(placedLabels);
      }
      ctx.restore();
    }

    if (nearbyPrompt) this._drawPromptPill(ctx, nearbyPrompt, viewW, viewH, time);
  }

  /** Clean flat dark-slate pill with a single subtle 1px border. */
  _plate(ctx, x, y, w, h, border, r = 6, fill = PANEL) {
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, r);
    ctx.fill();
    ctx.strokeStyle = border || 'rgba(148, 163, 184, 0.35)';
    ctx.lineWidth = 1;
    ctx.stroke();
  }

  /**
   * Resolve a collision-free world Y for a world-space label pill so labels never stack
   * over higher-priority plates, HUD tracker, minimap, or viewport edges.
   */
  _placeLabelBox(placedLabels, worldCenterX, prefTopY, w, h, mmRect, altTopY = null) {
    const camX = Math.round(this.camX);
    const camY = Math.round(this.camY);
    const halfW = w / 2;
    const padX = 4;
    const padY = 3;
    const step = h + 4;
    const candidates = [prefTopY];
    if (altTopY !== null && altTopY !== undefined) candidates.push(altTopY);
    candidates.push(
      prefTopY - step,
      prefTopY + step,
      prefTopY - step * 2,
      prefTopY + step * 2,
      prefTopY - step * 3,
      prefTopY + step * 3
    );
    if (altTopY !== null && altTopY !== undefined) {
      candidates.push(altTopY + step, altTopY - step);
    }

    for (const cy of candidates) {
      if (this._overlapsMinimap(worldCenterX, cy, halfW + 2, -2, h + 2, mmRect)) continue;
      const left = worldCenterX - halfW - camX;
      const right = left + w;
      const top = cy - camY;
      const bottom = top + h;
      let hit = false;
      for (let i = 0; i < placedLabels.length; i++) {
        const b = placedLabels[i];
        if (left < b.right + padX && right > b.left - padX && top < b.bottom + padY && bottom > b.top - padY) {
          hit = true;
          break;
        }
      }
      if (!hit) {
        placedLabels.push({ left, right, top, bottom });
        return cy;
      }
    }
    return null;
  }

  /** Subtle dashed/pulsing arcane tether line connecting undefeated Guardians to their Warded Chest. */
  _drawGuardianTethers(ctx, state, map, time, inView) {
    const squads = map.enemySquads || [];
    const chests = map.chests || [];
    if (!squads.length || !chests.length) return;

    const chestById = new Map(chests.map((c) => [c.id, c]));
    for (const sq of squads) {
      if (!sq.isGuardian || !sq.guardsChest) continue;
      if (this._isEnemyDefeated(state, sq.id)) continue;
      const ch = chestById.get(sq.guardsChest);
      if (!ch || state.openedChests?.[ch.id]) continue;
      if (!inView(sq.x, sq.y, 260) && !inView(ch.x, ch.y, 260)) continue;

      const x1 = sq.x;
      const y1 = sq.y + 10;
      const x2 = ch.x;
      const y2 = ch.y + 4;
      const pulse = 0.5 + Math.sin(time * 3.2 + sq.x * 0.02) * 0.5;

      ctx.save();
      ctx.lineCap = 'round';
      ctx.setLineDash([7, 6]);
      ctx.lineDashOffset = -time * 22;

      // Subtle dark contrast track
      ctx.strokeStyle = 'rgba(15, 23, 42, 0.45)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();

      // Pulsing violet-arcane tether
      ctx.strokeStyle = `rgba(192, 132, 252, ${0.48 + pulse * 0.32})`;
      ctx.lineWidth = 2;
      ctx.stroke();

      // Anchor rings at guardian feet and warded chest
      ctx.setLineDash([]);
      ctx.strokeStyle = `rgba(216, 180, 254, ${0.42 + pulse * 0.32})`;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.ellipse(x2, y2 + 4, 24, 8.5, 0, 0, TAU);
      ctx.stroke();
      ctx.restore();
    }
  }

  _drawRivers(ctx, map, viewW, viewH, time) {
    const rivers = (map.props || []).filter((p) => p && p.type === 'river');
    if (!rivers.length) return;
    const mapW = map.width || 1800;
    const mapH = map.height || 1300;
    const water = surfacePattern(ctx, 'water');

    rivers.forEach((rv, rIdx) => {
      const horiz = rv.w > rv.h;
      if (horiz) {
        if (rv.y + rv.h + 20 < this.camY || rv.y - 20 > this.camY + viewH) return;
        const x0 = Math.max(rv.x, this.camX - 10);
        const x1 = Math.min(Math.min(mapW, rv.x + rv.w), this.camX + viewW + 10);
        if (x1 <= x0) return;
        const shape = riverShape(x0, x1, 0, rv, rIdx);
        ctx.save();
        ctx.clip(shape);
        for (const [sx, sy, sc, a] of [[34, 7, 0.86, 0.34], [21, -9, 1.35, 0.24]]) {
          water.setTransform(new DOMMatrix([sc * 1.25, 0, 0, sc * 0.8, (time * sx) % (192 * sc * 1.25), rv.y + sy * Math.sin(time * 0.4)]));
          ctx.globalAlpha = a;
          ctx.fillStyle = water;
          ctx.fillRect(x0, rv.y - 20, x1 - x0, rv.h + 40);
        }
        ctx.globalAlpha = 1;
        for (const [w, a, k] of [[11, 0.2, 0], [6, 0.42, 1.4], [2.6, 0.9, 2.8]]) {
          ctx.strokeStyle = `rgba(238, 253, 255, ${a})`;
          ctx.lineWidth = w + Math.sin(time * 1.7 + k) * w * 0.26;
          if (k > 2) { ctx.setLineDash([26, 7, 11, 9]); ctx.lineDashOffset = -time * 13; }
          ctx.stroke(shape);
        }
        ctx.restore();
      } else {
        if (rv.x + rv.w + 20 < this.camX || rv.x - 20 > this.camX + viewW) return;
        const y0 = Math.max(rv.y, this.camY - 10);
        const y1 = Math.min(Math.min(mapH, rv.y + rv.h), this.camY + viewH + 10);
        if (y1 <= y0) return;
        const shape = riverShape(y0, y1, 0, rv, rIdx);
        ctx.save();
        ctx.clip(shape);
        for (const [sx, sy, sc, a] of [[7, 34, 0.86, 0.34], [-9, 21, 1.35, 0.24]]) {
          water.setTransform(new DOMMatrix([sc * 0.8, 0, 0, sc * 1.25, rv.x + sx * Math.sin(time * 0.4), (time * sy) % (192 * sc * 1.25)]));
          ctx.globalAlpha = a;
          ctx.fillStyle = water;
          ctx.fillRect(rv.x - 20, y0, rv.w + 40, y1 - y0);
        }
        ctx.globalAlpha = 1;
        ctx.lineCap = 'round';
        for (let i = Math.floor((y0 - 60) / 46); i * 46 < y1 + 60; i++) {
          const s = ((i * 7919) % 97 + 97) % 97 / 97;
          const x = rv.x + 18 + s * Math.max(8, rv.w - 36);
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
        for (const [w, a, k] of [[11, 0.2, 0], [6, 0.42, 1.4], [2.6, 0.9, 2.8]]) {
          ctx.strokeStyle = `rgba(238, 253, 255, ${a})`;
          ctx.lineWidth = w + Math.sin(time * 1.7 + k) * w * 0.26;
          if (k > 2) { ctx.setLineDash([26, 7, 11, 9]); ctx.lineDashOffset = -time * 13; }
          ctx.stroke(shape);
        }
        ctx.restore();
      }
    });
  }

  /** Subtle animated overlays for water, lava, and chasm obstacles (drawn below passages). */
  _drawObstacleEffects(ctx, map, viewW, viewH, time) {
    const shapes = getObstacleShapes(map);
    if (!shapes.length) return;
    const vx0 = this.camX - 30;
    const vy0 = this.camY - 30;
    const vx1 = this.camX + viewW + 30;
    const vy1 = this.camY + viewH + 30;

    let waterPat = null;
    let lavaPat = null;

    for (const info of shapes) {
      if (info.kind !== 'water' && info.kind !== 'lava' && info.kind !== 'chasm') continue;
      const b = info.bbox;
      if (b.x1 < vx0 || b.x0 > vx1 || b.y1 < vy0 || b.y0 > vy1) continue;
      const rx0 = Math.max(b.x0 - 8, vx0);
      const ry0 = Math.max(b.y0 - 8, vy0);
      const rw = Math.min(b.x1 + 8, vx1) - rx0;
      const rh = Math.min(b.y1 + 8, vy1) - ry0;
      if (rw <= 0 || rh <= 0) continue;

      if (info.kind === 'water') {
        if (!waterPat) waterPat = surfacePattern(ctx, 'water');
        ctx.save();
        ctx.clip(info.path);
        for (const [sx, sy, sc, a] of [[18, 8, 1.05, 0.22], [-11, 14, 1.48, 0.14]]) {
          waterPat.setTransform(new DOMMatrix([sc, 0, 0, sc * 0.85, (time * sx) % (192 * sc), (time * sy) % (192 * sc * 0.85)]));
          ctx.globalAlpha = a;
          ctx.fillStyle = waterPat;
          ctx.fillRect(rx0, ry0, rw, rh);
        }
        ctx.globalAlpha = 1;
        const foamPulse = 0.28 + Math.sin(time * 1.8 + info.seed) * 0.12;
        ctx.strokeStyle = `rgba(240, 253, 255, ${foamPulse})`;
        ctx.lineWidth = 3.2 + Math.sin(time * 1.8 + info.seed) * 0.9;
        ctx.setLineDash([20, 9, 10, 8]);
        ctx.lineDashOffset = -time * 9;
        ctx.stroke(info.path);
        ctx.setLineDash([]);
        ctx.restore();
      } else if (info.kind === 'lava') {
        if (!lavaPat) lavaPat = surfacePattern(ctx, 'lava');
        ctx.save();
        ctx.clip(info.path);
        for (const [sc, a, dir] of [[0.72, 0.56, 1], [1.1, 0.3, -1]]) {
          lavaPat.setTransform(new DOMMatrix([sc, 0, 0, sc * 0.72, dir * time * 6, dir * time * 3.5]));
          ctx.globalAlpha = a;
          ctx.fillStyle = lavaPat;
          ctx.fillRect(rx0, ry0, rw, rh);
        }
        ctx.globalAlpha = 1;
        const heat = 0.35 + Math.sin(time * 2.1 + info.seed) * 0.14;
        ctx.strokeStyle = `rgba(255, 198, 98, ${heat})`;
        ctx.lineWidth = 2.2;
        ctx.stroke(info.path);
        ctx.restore();
      } else if (info.kind === 'chasm') {
        const isPrism = info.biome === 'ruins' || info.biome === 'prism' || info.biome === 'sanctum';
        ctx.save();
        ctx.clip(info.path);
        const drift = (time * 9 + info.seed * 7) % 140;
        ctx.fillStyle = isPrism ? 'rgba(176, 152, 224, 0.08)' : 'rgba(182, 198, 224, 0.07)';
        const step = 110;
        const gx0 = Math.floor(rx0 / step) - 1;
        const gx1 = Math.ceil((rx0 + rw) / step) + 1;
        const gy0 = Math.floor(ry0 / step) - 1;
        const gy1 = Math.ceil((ry0 + rh) / step) + 1;
        for (let gy = gy0; gy <= gy1; gy++) {
          for (let gx = gx0; gx <= gx1; gx++) {
            const wx = gx * step + ((drift + gy * 37) % step);
            const wy = gy * step + 40;
            ctx.beginPath();
            ctx.ellipse(wx, wy, 36, 11, 0.08, 0, TAU);
            ctx.fill();
          }
        }
        ctx.restore();
      }
    }
  }

  /** Render walkable passages (bridge, ramp, causeway, archway, sandbar) on top of obstacles & rivers. */
  _drawPassages(ctx, map, viewW, viewH, time, ppu) {
    const passages = map.passages;
    if (!Array.isArray(passages) || !passages.length) return [];
    const theme = map?.theme || 'meadow';
    const element = map?.element || '';
    const isTimber =
      !['sanctum', 'prism', 'ruins', 'caldera', 'ember', 'trench', 'cavern', 'quarry'].includes(theme) &&
      !['aether', 'prism', 'fire'].includes(element);
    const lifted = [];
    for (const p of passages) {
      if (!p) continue;
      const w = p.w || 64;
      const h = p.h || 64;
      if (
        p.x + w < this.camX - 60 || p.x > this.camX + viewW + 60 ||
        p.y + h < this.camY - 60 || p.y > this.camY + viewH + 60
      ) continue;
      const kind = p.kind || 'bridge';
      if (kind === 'bridge' || kind === 'causeway' || kind === 'ramp') {
        this._drawStructureShadow(ctx, p.x, p.y, w, h, kind);
      }
      const items = drawPassage(ctx, p, map, time, ppu);
      for (const it of items) lifted.push(it);
      if (kind === 'bridge' || kind === 'causeway' || kind === 'ramp') {
        const extra = this._drawPassageFinish(ctx, p, w, h, kind, isTimber && kind === 'bridge', theme);
        if (extra) lifted.push(extra);
      }
    }
    return lifted;
  }

  _drawStructureShadow(ctx, x, y, w, h, kind = 'bridge') {
    ctx.save();
    const drop = kind === 'ramp' ? 10 : 18;
    const inset = kind === 'ramp' ? 2 : 6;
    const grad = ctx.createLinearGradient(0, y + h - 3, 0, y + h + drop);
    grad.addColorStop(0, 'rgba(7, 14, 24, 0.48)');
    grad.addColorStop(0.55, 'rgba(7, 14, 24, 0.22)');
    grad.addColorStop(1, 'rgba(7, 14, 24, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.roundRect(x + inset, y + h - 3, Math.max(8, w - inset * 2), drop + 3, 6);
    ctx.fill();
    // Subtle ground ambient occlusion along side edges
    ctx.fillStyle = 'rgba(7, 14, 24, 0.16)';
    ctx.beginPath();
    ctx.roundRect(x - 3, y + 2, w + 6, h + 2, 5);
    ctx.fill();
    ctx.restore();
  }

  _drawEndCapPost(ctx, cx, cy, isTimber, theme = 'meadow') {
    const pw = 9;
    const ph = 14;
    const x = cx - pw / 2;
    const y = cy - ph + 3;
    let body = isTimber ? '#7a5234' : '#737d8c';
    let cap = isTimber ? '#a7774e' : '#a7b2c2';
    let shade = isTimber ? '#4d311d' : '#4a5260';
    if (!isTimber && (theme === 'ember' || theme === 'caldera')) {
      body = '#52444a'; cap = '#7c656c'; shade = '#33282c';
    } else if (!isTimber && (theme === 'prism' || theme === 'sanctum' || theme === 'ruins')) {
      body = '#68628a'; cap = '#a296c8'; shade = '#433e5c';
    } else if (!isTimber && (theme === 'shoals' || theme === 'steppe' || theme === 'quarry')) {
      body = '#968770'; cap = '#c4b496'; shade = '#645847';
    }
    ctx.save();
    // Contact shadow
    ctx.fillStyle = 'rgba(8, 12, 20, 0.36)';
    ctx.beginPath();
    ctx.ellipse(cx, cy + 3, 6.2, 2.8, 0, 0, TAU);
    ctx.fill();
    // Post body
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.roundRect(x, y, pw, ph, 2);
    ctx.fill();
    // Right bevel shade
    ctx.fillStyle = shade;
    ctx.fillRect(x + pw - 2.6, y + 2, 2.2, ph - 3);
    // Top cap
    ctx.fillStyle = cap;
    ctx.beginPath();
    ctx.roundRect(x - 1, y - 1.5, pw + 2, 4.4, 1.5);
    ctx.fill();
    // Crisp dark outline
    ctx.strokeStyle = 'rgba(18, 16, 24, 0.85)';
    ctx.lineWidth = 1.25;
    ctx.beginPath();
    ctx.roundRect(x, y, pw, ph, 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.roundRect(x - 1, y - 1.5, pw + 2, 4.4, 1.5);
    ctx.stroke();
    ctx.restore();
  }

  _drawPassageFinish(ctx, p, w, h, kind, isTimber, theme) {
    const horiz = p.axis ? p.axis === 'h' : w >= h;
    ctx.save();

    // Subtle weathered stone/plank wear lines & sunlit edge bevel so passages read as finished stonework/timber
    const step = kind === 'ramp' ? 11 : 14;
    ctx.lineWidth = 1;
    if (horiz) {
      // Side stone curbs / railings along top & bottom edges
      ctx.fillStyle = isTimber ? 'rgba(92, 58, 32, 0.55)' : 'rgba(42, 48, 58, 0.45)';
      ctx.fillRect(p.x + 2, p.y, w - 4, 4.5);
      ctx.fillRect(p.x + 2, p.y + h - 4.5, w - 4, 4.5);
      ctx.fillStyle = 'rgba(255, 252, 240, 0.22)';
      ctx.fillRect(p.x + 3, p.y + 0.8, w - 6, 1.4);
      ctx.fillRect(p.x + 3, p.y + h - 4.2, w - 6, 1.2);
      // Weathered tread/plank seams with warm highlight & recessed groove
      for (let x = p.x + step; x < p.x + w - 4; x += step) {
        ctx.strokeStyle = 'rgba(16, 18, 26, 0.24)';
        ctx.beginPath();
        ctx.moveTo(x, p.y + 4.5);
        ctx.lineTo(x, p.y + h - 4.5);
        ctx.stroke();
        ctx.strokeStyle = 'rgba(255, 250, 236, 0.14)';
        ctx.beginPath();
        ctx.moveTo(x + 1.2, p.y + 5);
        ctx.lineTo(x + 1.2, p.y + h - 5);
        ctx.stroke();
      }
      // Subtle center worn path sheen
      ctx.fillStyle = isTimber ? 'rgba(235, 200, 150, 0.08)' : 'rgba(236, 234, 224, 0.08)';
      ctx.fillRect(p.x + 4, p.y + h * 0.28, w - 8, h * 0.44);
    } else {
      // Side curbs / stone balusters along left & right edges
      ctx.fillStyle = isTimber ? 'rgba(92, 58, 32, 0.55)' : 'rgba(42, 48, 58, 0.45)';
      ctx.fillRect(p.x, p.y + 2, 4.5, h - 4);
      ctx.fillRect(p.x + w - 4.5, p.y + 2, 4.5, h - 4);
      ctx.fillStyle = 'rgba(255, 252, 240, 0.22)';
      ctx.fillRect(p.x + 0.8, p.y + 3, 1.4, h - 6);
      ctx.fillRect(p.x + w - 3.6, p.y + 3, 1.2, h - 6);
      // Horizontal stair treads / plank seams
      for (let y = p.y + step; y < p.y + h - 4; y += step) {
        ctx.strokeStyle = 'rgba(16, 18, 26, 0.28)';
        ctx.beginPath();
        ctx.moveTo(p.x + 4.5, y);
        ctx.lineTo(p.x + w - 4.5, y);
        ctx.stroke();
        ctx.strokeStyle = 'rgba(255, 250, 236, 0.16)';
        ctx.beginPath();
        ctx.moveTo(p.x + 5, y + 1.2);
        ctx.lineTo(p.x + w - 5, y + 1.2);
        ctx.stroke();
      }
      ctx.fillStyle = isTimber ? 'rgba(235, 200, 150, 0.08)' : 'rgba(236, 234, 224, 0.08)';
      ctx.fillRect(p.x + w * 0.28, p.y + 4, w * 0.44, h - 8);
    }

    // Far (north) corner end-cap posts drawn behind walkers
    this._drawEndCapPost(ctx, p.x + 3.5, p.y + 3.5, isTimber, theme);
    this._drawEndCapPost(ctx, p.x + w - 3.5, p.y + 3.5, isTimber, theme);
    ctx.restore();

    // Near (south) corner end-cap posts join Y-sorted lifted layer
    return {
      y: p.y + h + 1,
      draw: () => {
        this._drawEndCapPost(ctx, p.x + 3.5, p.y + h - 2.5, isTimber, theme);
        this._drawEndCapPost(ctx, p.x + w - 3.5, p.y + h - 2.5, isTimber, theme);
      },
    };
  }

  _drawBridge(ctx, p, time, ppu, map = null) {
    const theme = map?.theme || 'meadow';
    const element = map?.element || '';
    const s = bridgeSprites(p, ppu, theme, element);
    const isTimber =
      !['sanctum', 'prism', 'ruins', 'caldera', 'ember', 'trench', 'cavern', 'quarry'].includes(theme) &&
      !['aether', 'prism', 'fire'].includes(element);
    this._drawStructureShadow(ctx, p.x, p.y, p.w, p.h, 'bridge');
    put(ctx, s.deck, p.x, p.y);
    // Subtle top bevel & plank wear sheen on bridge deck
    ctx.save();
    ctx.fillStyle = isTimber ? 'rgba(255, 238, 205, 0.12)' : 'rgba(235, 240, 248, 0.12)';
    ctx.fillRect(p.x + 6, p.y + 2, p.w - 12, 2);
    for (let x = p.x + 16; x < p.x + p.w - 10; x += 16) {
      ctx.strokeStyle = 'rgba(14, 16, 22, 0.16)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x, p.y + 4);
      ctx.lineTo(x, p.y + p.h - 4);
      ctx.stroke();
    }
    this._drawEndCapPost(ctx, p.x + 3, p.y + 3, isTimber, theme);
    this._drawEndCapPost(ctx, p.x + p.w - 3, p.y + 3, isTimber, theme);
    ctx.restore();
    return {
      y: p.y + p.h - 2,
      draw: () => {
        put(ctx, s.front, p.x, p.y + p.h);
        this._drawEndCapPost(ctx, p.x + 3, p.y + p.h - 2, isTimber, theme);
        this._drawEndCapPost(ctx, p.x + p.w - 3, p.y + p.h - 2, isTimber, theme);
        if (isTimber) {
          for (const lx of [p.x + 2, p.x + p.w - 2]) {
            for (const ly of [p.y - 22, p.y + p.h - 24]) this._lantern(ctx, lx, ly, time);
          }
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
    const pr = p.r || 42;
    if (!shape) {
      const mk = (grow, k) => {
        const q = new Path2D();
        const n = 26;
        const r = rng(p.x + p.y);
        const rad = Array.from({ length: n }, () => 0.9 + r() * 0.17);
        for (let i = 0; i <= n; i++) {
          const a = (i / n) * TAU;
          const m = rad[i % n] * pr + grow;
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
    glow(ctx, p.x, p.y, pr * 2.1, '#ff4a1a', 0.42 + Math.sin(time * 1.6) * 0.06);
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
    const g = ctx.createRadialGradient(p.x, p.y, 4, p.x, p.y, pr);
    g.addColorStop(0, '#ff9a2e');
    g.addColorStop(0.6, '#ec4f1c');
    g.addColorStop(1, '#9c1f1c');
    ctx.fillStyle = g;
    ctx.fillRect(p.x - pr * 1.2, p.y - pr, pr * 2.4, pr * 2);
    const lava = surfacePattern(ctx, 'lava');
    for (const [k, a, dir] of [[0.62, 0.95, 1], [0.95, 0.5, -1]]) {
      lava.setTransform(new DOMMatrix([k, 0, 0, k * 0.68, p.x + dir * time * 5, p.y + time * 3 * dir]));
      ctx.globalAlpha = a;
      ctx.fillStyle = lava;
      ctx.fillRect(p.x - pr * 1.2, p.y - pr, pr * 2.4, pr * 2);
    }
    ctx.globalAlpha = 1;
    ctx.strokeStyle = 'rgba(60, 8, 20, 0.6)';
    ctx.lineWidth = 9;
    ctx.save(); ctx.translate(0, 1.5); ctx.stroke(shape.pool); ctx.restore();
    ctx.restore();
    ctx.strokeStyle = '#ffd36b';
    ctx.lineWidth = 1.2;
    ctx.stroke(shape.pool);

    for (let i = 0; i < 4; i++) {
      const t = (time * 0.6 + i * 0.27 + p.x * 0.01) % 1;
      const bx = p.x + Math.sin(i * 2.4 + p.y) * pr * 0.6;
      const by = p.y + Math.cos(i * 1.9 + p.x) * pr * 0.36;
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

  _drawTree(ctx, p, time, ppu, map = null) {
    const biome = map ? biomeIdAt(p.x, p.y, map) : 'meadow';
    const s = treeSprites(p, ppu, biome);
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
    const def = DECOR[d.kind] || DECOR.bush;
    const s = sprite(`${d.kind}${d.v}`, def.box, ppu, (c) => def.draw(c, rng(d.v * 7 + 3), d.v), { rimA: 0.5 });
    shadow(ctx, d.x + 2, d.y + 2, def.sh[0], def.sh[1], 0.28);
    ctx.save();
    ctx.translate(d.x, d.y);
    if (
      d.kind === 'pine' || d.kind === 'bush' || d.kind === 'scrub' ||
      d.kind === 'fern' || d.kind === 'wildflower' || d.kind === 'reeds' ||
      d.kind === 'bramble' || d.kind === 'ember_bracken' || d.kind === 'prairie_tuft' ||
      d.kind === 'kelp_frond' || d.kind === 'prism_fern' || d.kind === 'frost_scrub'
    ) {
      ctx.transform(1, 0, Math.sin(time * 1.5 + d.x * 0.05) * 0.028, 1, 0, 0);
    }
    put(ctx, s, 0, 0);
    ctx.restore();
    if (d.kind === 'crystal' || d.kind === 'prism_fern') {
      glow(ctx, d.x, d.y - 16, 30, d.v ? '#7bd4ff' : '#ff8bea', 0.18 + Math.sin(time * 2 + d.x) * 0.06);
    } else if (d.kind === 'glow_shroom') {
      glow(ctx, d.x, d.y - 12, 26, d.v ? '#38bdf8' : '#34d399', 0.22 + Math.sin(time * 2.2 + d.y) * 0.06);
    }
  }

  _drawRock(ctx, p, ppu, map = null) {
    const biome = map ? biomeIdAt(p.x, p.y, map) : null;
    const style = (biome === 'ember' || biome === 'caldera' || map?.element === 'fire')
      ? 'basalt'
      : (biome === 'prism' || biome === 'sanctum' || biome === 'ruins')
        ? 'prism'
        : biome === 'trench'
          ? 'trench'
          : 'default';
    shadow(ctx, p.x + 3, p.y + 15, p.r * 1.22, p.r * 0.42, 0.34);
    put(ctx, rockSprite(p, ppu, style), p.x, p.y);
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
    const fy = p.y - 80 + Math.sin(time * 1.8 + p.y) * 3;
    glow(ctx, p.x, fy, 22, '#ff8bea', 0.55 * pulse);
    const gem = sprite('keystone', [12, 16, 12, 16], ppu, (c) => {
      c.fillStyle = '#ff8bea'; c.beginPath(); c.moveTo(0, -11); c.lineTo(6.4, -1); c.lineTo(0, 11); c.lineTo(-6.4, -1); c.fill();
      c.fillStyle = '#ffd6fb'; c.beginPath(); c.moveTo(0, -11); c.lineTo(0, -1); c.lineTo(-6.4, -1); c.fill();
      c.fillStyle = '#8a2fc0'; c.beginPath(); c.moveTo(0, 11); c.lineTo(0, -1); c.lineTo(6.4, -1); c.fill();
    });
    put(ctx, gem, p.x, fy);
  }

  _drawMaterialNode(ctx, node, time, mmRect = null, ppu = 2) {
    const mat = MATERIALS[node.mat];
    if (!mat) return;
    const pulse = 0.78 + Math.sin(time * 2.8 + node.x) * 0.22;
    shadow(ctx, node.x, node.y + 11, 21, 6.4, 0.34);
    glow(ctx, node.x, node.y - 4, 40, mat.color, 0.34 * pulse);
    put(ctx, nodeSprite(node.mat, mat.color, ppu), node.x, node.y);
    for (let i = 0; i < 4; i++) {
      const t = (time * 0.5 + i * 0.25 + node.x * 0.013) % 1;
      ctx.fillStyle = `rgba(255, 255, 255, ${Math.sin(t * Math.PI)})`;
      ctx.fill(new Path2D(starD(node.x + Math.sin(i * 2.6 + node.y) * 15, node.y + 2 - t * 30, 1.4 + Math.sin(t * Math.PI) * 2.4, 0.22)));
    }

    this._labels.push({
      priority: 4,
      draw: (placedLabels) => {
        ctx.save();
        ctx.font = `700 9.5px ${UI_FONT}`;
        const label = mat.name;
        const tw = Math.ceil(ctx.measureText(label).width) + 20;
        const ty = this._placeLabelBox(placedLabels, node.x, node.y + 19, tw, 16, mmRect, node.y - 34);
        if (ty !== null) {
          this._plate(ctx, node.x - tw / 2, ty, tw, 16, rgba(mat.color, 0.68), 5, 'rgba(14, 20, 18, 0.88)');
          ctx.fillStyle = mat.color;
          ctx.beginPath();
          ctx.arc(node.x - tw / 2 + 8, ty + 8, 2.7, 0, TAU);
          ctx.fill();
          ctx.fillStyle = '#f4f1e6';
          ctx.textAlign = 'left';
          ctx.fillText(label, node.x - tw / 2 + 14.5, ty + 11.4);
        }
        ctx.restore();
      },
    });
  }

  /** Crisp bright-silver coin stack with clean `45S` plate. */
  _drawSilverCache(ctx, cache, time, mmRect = null, ppu = 2) {
    const pulse = 0.8 + Math.sin(time * 2.6 + cache.x * 0.05) * 0.2;
    shadow(ctx, cache.x, cache.y + 8, 16, 5.2, 0.34);
    glow(ctx, cache.x, cache.y - 2, 28, '#cbd5e1', 0.28 * pulse);
    const coinStack = sprite('silverCache', [18, 18, 18, 16], ppu, (c) => {
      const coin = (cx, cy, r) => {
        c.fillStyle = '#64748b';
        c.beginPath(); c.ellipse(cx, cy + 2.4, r, r * 0.56, 0, 0, TAU); c.fill();
        c.fillStyle = '#cbd5e1';
        c.beginPath(); c.ellipse(cx, cy, r, r * 0.56, 0, 0, TAU); c.fill();
        c.strokeStyle = INK; c.lineWidth = 0.9;
        c.beginPath(); c.ellipse(cx, cy, r, r * 0.56, 0, 0, TAU); c.stroke();
        c.fillStyle = '#f8fafc';
        c.beginPath(); c.ellipse(cx - r * 0.24, cy - r * 0.14, r * 0.36, r * 0.17, -0.3, 0, TAU); c.fill();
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

    this._labels.push({
      priority: 4,
      draw: (placedLabels) => {
        ctx.save();
        ctx.font = `700 9.5px ${UI_FONT}`;
        const label = `${cache.amount}S`;
        const tw = Math.ceil(ctx.measureText(label).width) + 20;
        const ty = this._placeLabelBox(placedLabels, cache.x, cache.y + 16, tw, 16, mmRect, cache.y - 28);
        if (ty !== null) {
          this._plate(ctx, cache.x - tw / 2, ty, tw, 16, 'rgba(214, 224, 236, 0.65)', 5, 'rgba(14, 20, 18, 0.88)');
          ctx.fillStyle = '#e2e8f0';
          ctx.beginPath();
          ctx.arc(cache.x - tw / 2 + 8, ty + 8, 2.6, 0, TAU);
          ctx.fill();
          ctx.fillStyle = '#f4f1e6';
          ctx.textAlign = 'left';
          ctx.fillText(label, cache.x - tw / 2 + 14.5, ty + 11.4);
        }
        ctx.restore();
      },
    });
  }

  _drawChest(ctx, ch, opened, guarded, time, mmRect = null, ppu = 2) {
    drawChest(ctx, ch.x, ch.y, opened, guarded, time, ppu);
    if (opened) return;

    this._labels.push({
      priority: 3,
      draw: (placedLabels) => {
        ctx.save();
        ctx.font = `700 9.5px ${UI_FONT}`;
        const label = guarded ? 'Warded Chest' : 'Treasure';
        const w = Math.ceil(ctx.measureText(label).width) + 16;
        const cyAbove = ch.y - 48;
        const cyBelow = ch.y + 18;
        const cy = this._placeLabelBox(placedLabels, ch.x, cyAbove, w, 16, mmRect, cyBelow);
        if (cy !== null) {
          this._plate(
            ctx,
            ch.x - w / 2,
            cy,
            w,
            16,
            guarded ? 'rgba(192, 132, 252, 0.72)' : 'rgba(245, 196, 81, 0.62)',
            5
          );
          ctx.fillStyle = guarded ? '#f3e8ff' : '#fde68a';
          ctx.textAlign = 'center';
          ctx.fillText(label, ch.x, cy + 11.3);
        }
        ctx.restore();
      },
    });
  }

  _drawCamp(ctx, sq, cooling, time, ppu) {
    if (sq.isHidden) return;
    const isBoss = !!(sq.isBoss || sq.boss);
    const col = sq.isGuardian ? '#c084fc' : (TIER_COLORS[sq.tier] || '#ff5a6a');
    const cy = sq.y - 26;
    if (cooling) ctx.globalAlpha = 0.42;
    shadow(ctx, sq.x, cy + 8, isBoss ? 66 : 62, 9, cooling ? 0.16 : 0.24);
    put(ctx, campSprite(sq.biome, col, isBoss, ppu), sq.x, cy);
    ctx.globalAlpha = 1;
    if (cooling) return;
    if (isBoss) {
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
    ctx.fillStyle = 'rgba(24, 14, 20, 0.42)';
    ctx.beginPath();
    ctx.ellipse(fx, fy + 2, 13, 5.2, 0, 0, TAU);
    ctx.fill();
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

  _drawEnemySquad(ctx, sq, cooling, time, mmRect = null, playerPos = null, ppu = 2) {
    if (sq.isHidden) return;
    if (cooling) {
      const isBoss = !!(sq.isBoss || sq.boss);
      const isGuardian = !!sq.isGuardian;
      const variant = isBoss ? 'boss' : isGuardian ? 'guardian' : 'patrol';
      drawSparBanner(ctx, sq.x, sq.y, variant, time, ppu);

      if (playerPos && Math.hypot(playerPos.x - sq.x, playerPos.y - sq.y) <= 150) {
        this._labels.push({
          priority: 2,
          draw: (placedLabels) => {
            ctx.save();
            ctx.font = `600 9.5px ${UI_FONT}`;
            const label = `Spar · ${sq.name}`;
            const w = Math.min(200, Math.ceil(ctx.measureText(label).width) + 16);
            const bx = sq.x - w / 2;
            const by = this._placeLabelBox(placedLabels, sq.x, sq.y + 16, w, 16, mmRect, sq.y - 44);
            if (by !== null) {
              const borderCol = isBoss
                ? 'rgba(210, 184, 126, 0.55)'
                : isGuardian
                  ? 'rgba(182, 160, 214, 0.55)'
                  : 'rgba(148, 163, 184, 0.48)';
              this._plate(ctx, bx, by, w, 16, borderCol, 5);
              ctx.fillStyle = isBoss ? '#e5d6b3' : isGuardian ? '#d8ccf0' : '#cbd5e1';
              ctx.textAlign = 'center';
              ctx.fillText(label, sq.x, by + 11.4, w - 10);
            }
            ctx.restore();
          },
        });
      }
      return;
    }

    const isBoss = !!(sq.isBoss || sq.boss);
    const isElite = !!(sq.isElite || sq.elite);
    const isGuardian = !!sq.isGuardian;
    const tierCol = TIER_COLORS[sq.tier] || '#f43f5e';
    const ringCol = isBoss ? '#e04ff0' : isGuardian ? '#c084fc' : tierCol;
    const units = sq.units || [];
    const lead = units.find((u) => u.isBoss) || units[0];
    if (!lead) return;
    const flankers = units.filter((u) => u !== lead).slice(0, 2);
    const scale = isBoss ? 1.15 : (isElite || isGuardian) ? 1.02 : 0.88;
    const patrolX = Math.sin(time * 1.4 + sq.x * 0.02) * 3.5;
    const patrolY = Math.cos(time * 1.9 + sq.y * 0.02) * 1.8;

    const sx = sq.x + patrolX;
    const sy = sq.y + patrolY;

    // Threat sigil ring on the ground
    const pulse = 0.72 + Math.sin(time * 3.4 + sq.x) * 0.28;
    const ry = sy + 18 * scale;
    const rx = (isBoss ? 46 : isGuardian ? 36 : 33) * scale;
    ctx.save();
    ctx.translate(sx, ry);
    ctx.scale(1, 0.38);
    glow(ctx, 0, 0, rx * 1.5, ringCol, 0.4 * pulse);
    ctx.strokeStyle = 'rgba(15, 10, 28, 0.72)';
    ctx.lineWidth = 6.2;
    ctx.beginPath(); ctx.arc(0, 0, rx, 0, TAU); ctx.stroke();
    ctx.strokeStyle = isGuardian ? '#c084fc' : tierCol;
    ctx.lineWidth = 2.6;
    ctx.stroke();
    ctx.rotate(time * 0.5);
    ctx.fillStyle = (isBoss || isGuardian) ? GOLD_LT : tierCol;
    ctx.strokeStyle = 'rgba(15, 10, 28, 0.72)';
    ctx.lineWidth = 2.2;
    ctx.lineJoin = 'round';
    for (let i = 0; i < 8; i++) {
      ctx.rotate(TAU / 8);
      ctx.beginPath(); ctx.moveTo(rx - 3, -4); ctx.lineTo(rx + 9, 0); ctx.lineTo(rx - 3, 4); ctx.closePath();
      ctx.stroke();
      ctx.fill();
    }
    ctx.restore();

    const flankOffsets = [
      { dx: -(isBoss ? 44 : 31) * scale, dy: 1 * scale },
      { dx: (isBoss ? 44 : 31) * scale, dy: 3 * scale },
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

    drawCharacterBody(ctx, sx, sy, {
      name: lead.name,
      side: 'enemy',
      element: lead.element,
      shape: inferEnemyShape(lead),
      tier: sq.tier || 1,
      isBoss: !!(isBoss || lead.isBoss),
      slot: 1,
      hitFlash: 0,
    }, scale, false, time);

    this._labels.push({
      priority: 2,
      draw: (placedLabels) => {
        ctx.save();
        ctx.font = `700 11px ${UI_FONT}`;
        const titleStr = sq.name;
        const subStr = isBoss
          ? `Boss · T${sq.tier} Lv.${sq.level}`
          : isGuardian
            ? `GUARDIAN · T${sq.tier} Lv.${sq.level}`
            : isElite
              ? `Elite · T${sq.tier} Lv.${sq.level}`
              : `T${sq.tier} · Lv.${sq.level}`;
        const nameW = ctx.measureText(titleStr).width;
        ctx.font = `600 9.5px ${UI_FONT}`;
        const dotsCount = units.length;
        const dotsW = dotsCount * 9;
        const subW = ctx.measureText(subStr).width;
        const totalRowW = subW + 8 + dotsW;
        const badgeW = Math.max(118, Math.min(238, Math.max(nameW, totalRowW) + 22));
        const badgeH = 36;
        const bx = sx - badgeW / 2;
        const byAbove = sy - (isBoss || lead.isBoss ? 60 : 41) * scale - badgeH - 2;
        const byBelow = sy + (isBoss || lead.isBoss ? 28 : 22) * scale + 6;
        const by = this._placeLabelBox(placedLabels, sx, byAbove, badgeW, badgeH, mmRect, byBelow);

        if (by !== null) {
          const borderCol = isBoss
            ? 'rgba(245, 196, 81, 0.7)'
            : isGuardian
              ? 'rgba(192, 132, 252, 0.72)'
              : rgba(tierCol, 0.65);
          this._plate(ctx, bx, by, badgeW, badgeH, borderCol, 7);

          ctx.font = `700 11px ${UI_FONT}`;
          ctx.fillStyle = isBoss ? '#fde68a' : isGuardian ? '#f3e8ff' : '#f8fafc';
          ctx.textAlign = 'center';
          ctx.fillText(titleStr, sx, by + 14.5, badgeW - 14);

          ctx.font = `600 9.5px ${UI_FONT}`;
          const rowStartX = sx - totalRowW / 2;

          ctx.fillStyle = isGuardian ? '#d8b4fe' : tierCol;
          ctx.textAlign = 'left';
          ctx.fillText(subStr, rowStartX, by + 28.5);

          units.forEach((u, ui) => {
            const elCol = ELEMENTS[u.element]?.color || '#cbd5e1';
            const dx = rowStartX + subW + 10 + ui * 9;
            const dy = by + 25.5;
            ctx.fillStyle = elCol;
            ctx.beginPath();
            ctx.arc(dx, dy, 3.1, 0, TAU);
            ctx.fill();
            ctx.strokeStyle = 'rgba(15, 23, 42, 0.9)';
            ctx.lineWidth = 0.8;
            ctx.stroke();
          });
        }

        ctx.restore();
      },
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
      const rx = 6 + ph * 18;
      const ry = 2.6 + ph * 7.6;
      ctx.beginPath();
      ctx.ellipse(x, y, rx, ry, 0, 0, TAU);
      ctx.strokeStyle = `rgba(15, 23, 42, ${(1 - ph) * 0.48})`;
      ctx.lineWidth = 3.8;
      ctx.stroke();
      ctx.strokeStyle = `rgba(150, 230, 255, ${1 - ph})`;
      ctx.lineWidth = 2;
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

  _getTownBiomeTint(map) {
    const theme = String(map?.theme || '').toLowerCase();
    const el = String(map?.element || '').toLowerCase();
    if (['ember', 'caldera', 'volcanic', 'ash', 'fault'].includes(theme) || (theme === '' && el === 'fire')) {
      return {
        multiply: 'rgba(130, 74, 70, 0.42)',
        wash: 'rgba(56, 26, 30, 0.28)',
        rim: 'rgba(232, 128, 72, 0.34)',
      };
    }
    if (['cavern', 'trench', 'catacombs', 'abyss'].includes(theme)) {
      return {
        multiply: 'rgba(92, 124, 178, 0.40)',
        wash: 'rgba(42, 68, 114, 0.24)',
        rim: 'rgba(126, 174, 224, 0.32)',
      };
    }
    if (['prism', 'sanctum', 'ruins', 'spire', 'vault', 'convergence', 'bastion'].includes(theme) || el === 'prism') {
      return {
        multiply: 'rgba(154, 124, 212, 0.36)',
        wash: 'rgba(94, 70, 152, 0.20)',
        rim: 'rgba(206, 176, 255, 0.34)',
      };
    }
    if (['shoals', 'steppe', 'atoll', 'coast', 'sand'].includes(theme)) {
      return {
        multiply: 'rgba(228, 198, 134, 0.26)',
        wash: 'rgba(218, 182, 118, 0.16)',
        rim: 'rgba(242, 212, 152, 0.30)',
      };
    }
    if (['crags', 'gale', 'ridge', 'roost', 'frost'].includes(theme)) {
      return {
        multiply: 'rgba(148, 178, 192, 0.30)',
        wash: 'rgba(104, 138, 154, 0.16)',
        rim: 'rgba(182, 212, 224, 0.28)',
      };
    }
    if (['quarry', 'canyon', 'trail'].includes(theme)) {
      return {
        multiply: 'rgba(182, 166, 138, 0.28)',
        wash: 'rgba(148, 132, 108, 0.14)',
        rim: 'rgba(212, 196, 164, 0.26)',
      };
    }
    return null;
  }

  /** Courtyard floor and far rampart. Upright pieces are added by _pushTown(). */
  drawTown(ctx, town, time, map = null) {
    if (!town) return;
    const ppu = Math.max(1, Math.min(2, Math.ceil(pixelScale(ctx) * 2) / 2));
    put(ctx, townGroundSprite(ppu), town.x, town.y);
    const tint = this._getTownBiomeTint(map);
    if (tint) {
      const r = (town.radius || TOWN_R) + 22;
      ctx.save();
      ctx.beginPath();
      ctx.ellipse(town.x, town.y + 2, r, r * 0.94, 0, 0, TAU);
      ctx.clip();
      ctx.globalCompositeOperation = 'multiply';
      ctx.fillStyle = tint.multiply;
      ctx.fillRect(town.x - r - 4, town.y - r - 4, (r + 4) * 2, (r + 4) * 2);
      ctx.globalCompositeOperation = 'source-over';
      ctx.fillStyle = tint.wash;
      ctx.fillRect(town.x - r - 4, town.y - r - 4, (r + 4) * 2, (r + 4) * 2);
      // Subtle biome-matched courtyard stone curb accent
      ctx.strokeStyle = tint.rim;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(town.x, town.y + 2, (town.radius || TOWN_R) - 6, ((town.radius || TOWN_R) - 6) * 0.94, 0, 0, TAU);
      ctx.stroke();
      ctx.restore();
    }
    const f = 0.9 + Math.sin(time * 3.1) * 0.05;
    for (const c of COTTAGES) {
      ctx.save();
      ctx.translate(town.x + c.x, town.y + c.y + 8);
      ctx.scale(1, 0.42);
      glow(ctx, 0, 0, 52, '#ffb648', 0.42 * f);
      ctx.restore();
    }
    glow(ctx, town.x - 6, town.y + 4, 70, '#5cc6f2', 0.3);
  }

  _pushTown(list, ctx, town, time, ppu, map = null) {
    const { x, y } = town;
    const townLabel = town.name || 'Base Camp';
    const spawn = map?.spawn;
    const dx = spawn ? spawn.x - x : 1;
    const dy = spawn ? spawn.y - y : 0;
    const northSpawn = !!(spawn && spawn.y < y - 40);

    let gateDir = 'east';
    if (dx >= Math.abs(dy)) gateDir = 'east';
    else if (-dx >= Math.abs(dy)) gateDir = 'west';
    else if (-dy > Math.abs(dx)) gateDir = 'north';
    else gateDir = 'south';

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
    const frontTint = this._getTownBiomeTint(map);
    list.push({
      y: y + 100,
      draw: () => {
        put(ctx, townFrontSprite(ppu), x, y);
        if (frontTint) {
          const r = (town.radius || TOWN_R) + 18;
          ctx.save();
          ctx.beginPath();
          ctx.ellipse(x, y + 4, r, r * 0.94, 0, 0.14 * Math.PI, 0.86 * Math.PI);
          ctx.lineWidth = 22;
          ctx.strokeStyle = frontTint.wash;
          ctx.stroke();
          ctx.restore();
        }
      },
    });
    for (const s of [-1, 1]) {
      let gx;
      let gy;
      let fx;
      let fy;
      if (gateDir === 'east') {
        gx = x + TOWN_R - 5;
        gy = y + s * 41 + 4;
        fx = gx + 21;
        fy = gy - 6 - s * 4;
      } else if (gateDir === 'west') {
        gx = x - TOWN_R + 5;
        gy = y + s * 41 + 4;
        fx = gx - 21;
        fy = gy - 6 - s * 4;
      } else if (gateDir === 'north') {
        gx = x + s * 28;
        gy = y - TOWN_R + 10;
        fx = gx + s * 20;
        fy = gy - 8;
      } else {
        gx = x + s * 28;
        gy = y + TOWN_R - 6;
        fx = gx + s * 20;
        fy = gy + 4;
      }
      list.push({
        y: gy,
        draw: () => {
          shadow(ctx, gx + 6, gy + 6, 22, 7, 0.34);
          put(ctx, gateTowerSprite(ppu), gx, gy);
          this._drawPennant(ctx, gx, gy - 91, time + s, s < 0 ? '#c9402e' : '#2f7fb8');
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
      y: y + 400,
      draw: () => {
        this._labels.push({
          priority: 3,
          draw: (placedLabels) => {
            const prefBy = northSpawn ? (y + TOWN_R + 22) : (y - TOWN_R - 58);
            const altBy = northSpawn ? (y - TOWN_R - 58) : (y + TOWN_R + 22);
            ctx.save();
            ctx.font = `700 12.5px ${UI_FONT}`;
            const w = Math.ceil(ctx.measureText(townLabel).width) + 26;
            const by = this._placeLabelBox(placedLabels, x, prefBy, w, 25, this._mm, altBy);
            if (by !== null) {
              this._plate(ctx, x - w / 2, by, w, 25, 'rgba(245, 196, 81, 0.55)', 7);
              ctx.fillStyle = '#f8fafc';
              ctx.textAlign = 'center';
              ctx.fillText(townLabel, x, by + 16.5);
            }
            ctx.restore();
          },
        });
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

  _drawTownMotes(ctx, town, time) {
    for (let i = 0; i < 14; i++) {
      const a = time * 0.22 + i * 2.4;
      const r = 34 + (i % 4) * 27;
      const mx = town.x + Math.cos(a) * r;
      const my = town.y + Math.sin(a * 0.8) * r * 0.7 - ((time * 9 + i * 19) % 40);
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
        this._leaf(ctx, x, y, s.size, time * 4 * s.speed + s.phase, col);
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

  _getMinimapRect(viewW, viewH, map = this._currentMap) {
    const mapW = map?.width || 1800;
    const mapH = map?.height || 1300;
    const mw = Math.min(152, Math.max(96, viewW * 0.23));
    const maxH = viewH < 440 ? 108 : 130;
    const mh = Math.min(maxH, Math.max(66, mw * (mapH / mapW)));
    const mx = viewW - mw - 12;
    const my = 12;
    return {
      mx,
      my,
      mw,
      mh,
      viewW,
      viewH,
      mmLeft: mx - 14,
      mmTop: -64,
      mmRight: viewW + 16,
      mmBottom: my + mh + 16,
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
    if (left < 6 || right > mmRect.viewW - 6 || top < 6 || bottom > mmRect.viewH - 6) return true;
    const tr = this._trackerRect;
    if (tr && left <= tr.right && right >= 0 && top <= tr.bottom && bottom >= 0) return true;
    return right >= mmRect.mmLeft && left <= mmRect.mmRight && bottom >= mmRect.mmTop && top <= mmRect.mmBottom;
  }

  _getActiveQuestTarget(state, map) {
    const completed = state.completedQuests || {};
    const quests = getMapQuests(map.id);
    const ordered = [
      ...quests.filter((q) => q.kind === 'story'),
      ...quests.filter((q) => q.kind !== 'story'),
    ];
    for (const q of ordered) {
      if (completed[q.id]) continue;
      if (q.objective?.type === 'defeat_enemy' && q.objective.enemyId) {
        const sq = (map.enemySquads || []).find((e) => e.id === q.objective.enemyId);
        if (sq && !this._isEnemyDefeated(state, sq.id)) return sq;
      }
      if (q.objective?.type === 'open_chest' && q.objective.chestId) {
        const ch = (map.chests || []).find((c) => c.id === q.objective.chestId);
        if (ch && !state.openedChests?.[ch.id]) return ch;
      }
    }
    return null;
  }

  _computeExploration(state, map) {
    if (typeof StateMod.getMapExploration === 'function') {
      const res = StateMod.getMapExploration(state, map.id);
      if (res && typeof res === 'object') {
        const done = res.done ?? res.completed ?? res.current ?? 0;
        const total = res.total ?? 0;
        return { done, total };
      }
    }
    const squads = map.enemySquads || [];
    const nodes = map.materialNodes || [];
    const caches = map.silverCaches || [];
    const chests = map.chests || [];
    const total = squads.length + nodes.length + caches.length + chests.length;
    let done = 0;
    for (const sq of squads) {
      if (state.firstClearedEnemies?.[sq.id] || this._isEnemyDefeated(state, sq.id)) done++;
    }
    for (const n of nodes) if (this._isNodeCollected(state, n.id)) done++;
    for (const c of caches) if (state.collectedSilver?.[c.id]) done++;
    for (const ch of chests) if (state.openedChests?.[ch.id]) done++;
    return { done, total };
  }

  _drawQuestTracker(ctx, state, map, viewW, mmRect, time = 0) {
    const quests = getMapQuests(map.id);
    const getProg = typeof StateMod.getQuestProgress === 'function'
      ? (q) => StateMod.getQuestProgress(state, q)
      : (q) => ({ completed: !!state.completedQuests?.[q.id], ready: false, current: 0, target: 1 });

    let claimableQuest = null;
    let nextStory = null;
    let nextStoryProg = null;
    let nextOptional = null;
    let nextOptionalProg = null;

    for (const q of quests) {
      const prog = getProg(q);
      if (prog.completed) continue;
      if (prog.ready && !claimableQuest) claimableQuest = q;
      if (q.kind === 'story' && !nextStory) {
        nextStory = q;
        nextStoryProg = prog;
      } else if (!nextOptional) {
        nextOptional = q;
        nextOptionalProg = prog;
      }
    }

    const activeQuest = nextStory || nextOptional;
    const activeProg = nextStory ? nextStoryProg : nextOptionalProg;
    const isClaimable = !!claimableQuest;

    let primaryText = '';
    if (isClaimable) {
      primaryText = 'Quest ready to claim in Camp';
    } else if (activeQuest) {
      const cleanTitle = (activeQuest.title || 'Story Quest').replace(/\s*\[[^\]]+\]\s*/g, '').trim();
      const targetSq = activeQuest.objective?.type === 'defeat_enemy' && activeQuest.objective.enemyId
        ? (map.enemySquads || []).find((e) => e.id === activeQuest.objective.enemyId)
        : null;
      const lvSuffix = targetSq?.level ? ` · Lv.${targetSq.level}` : '';
      const progStr = `${activeProg.current}/${activeProg.target}`;
      primaryText = targetSq?.level && activeProg.target <= 1
        ? `${cleanTitle}${lvSuffix}`
        : `${cleanTitle}${lvSuffix} (${progStr})`;
    } else {
      primaryText = `${map.name || 'Map'} · Story Complete`;
    }

    const exp = this._computeExploration(state, map);
    const expFull = exp.total > 0 && exp.done >= exp.total;
    const secondaryText = exp.total > 0
      ? `${map.name || 'Region'} · Explored ${exp.done}/${exp.total}`
      : (map.name || 'Region');

    ctx.save();
    const compact = viewW < 500;
    const maxAvailW = Math.max(136, Math.min(340, (mmRect ? mmRect.mmLeft : viewW - 120) - 22));
    const padX = compact ? 10 : 12;
    const dotSpace = 12;
    const textAvailW = maxAvailW - padX * 2 - dotSpace;

    const clipText = (str, font, avail) => {
      ctx.font = font;
      let s = str;
      if (ctx.measureText(s).width > avail) {
        while (s.length > 8 && ctx.measureText(`${s}…`).width > avail) s = s.slice(0, -1);
        s = `${s.trim()}…`;
      }
      return { text: s, width: ctx.measureText(s).width };
    };

    const wrapLines = (str, font, avail, maxLines = 2) => {
      ctx.font = font;
      const words = String(str).trim().split(/\s+/).filter(Boolean);
      if (!words.length) return [];
      const lines = [];
      let cur = words[0];
      for (let i = 1; i < words.length; i++) {
        const next = `${cur} ${words[i]}`;
        if (ctx.measureText(next).width <= avail) {
          cur = next;
        } else if (lines.length + 1 < maxLines) {
          lines.push({ text: cur, width: ctx.measureText(cur).width });
          cur = words[i];
        } else {
          const rest = [cur, ...words.slice(i)].join(' ');
          lines.push(clipText(rest, font, avail));
          return lines;
        }
      }
      lines.push(clipText(cur, font, avail));
      return lines;
    };

    const primaryFont = compact ? `600 11px ${UI_FONT}` : `600 12px ${UI_FONT}`;
    const secondaryFont = compact ? `500 10px ${UI_FONT}` : `500 10.5px ${UI_FONT}`;
    const tipFont = `500 10px ${UI_FONT}`;
    const p1 = clipText(primaryText, primaryFont, textAvailW);
    const p2 = clipText(secondaryText, secondaryFont, textAvailW);

    let tipLines = [];
    if ((map.index || 1) <= 4 && map.teachingTip && !compact && maxAvailW >= 220) {
      const sentences = String(map.teachingTip).split(/(?<=[.!?])\s+/).filter(Boolean);
      let shortTip = sentences[0] || String(map.teachingTip);
      if (shortTip.length < 28 && sentences[1]) shortTip = `${shortTip} ${sentences[1]}`;
      tipLines = wrapLines(`Tip: ${shortTip}`, tipFont, textAvailW, 2);
    }

    const tipMaxW = tipLines.reduce((m, l) => Math.max(m, l.width), 0);
    const contentW = Math.max(p1.width, p2.width, tipMaxW);
    const pillW = Math.min(maxAvailW, Math.ceil(contentW) + padX * 2 + dotSpace);
    const pillH = compact ? 38 : (tipLines.length >= 2 ? 69 : tipLines.length === 1 ? 56 : 42);
    const px = 12;
    const py = 12;
    this._trackerRect = { right: px + pillW + 10, bottom: py + pillH + 8 };

    this._plate(
      ctx,
      px,
      py,
      pillW,
      pillH,
      isClaimable ? 'rgba(250, 204, 21, 0.65)' : expFull ? 'rgba(52, 211, 153, 0.5)' : 'rgba(148, 163, 184, 0.35)',
      7
    );

    // Status dot aligned with top line
    ctx.fillStyle = isClaimable ? '#facc15' : activeQuest ? '#38bdf8' : '#34d399';
    ctx.beginPath();
    ctx.arc(px + padX + 3, py + (compact ? 12.5 : 14), 3, 0, TAU);
    ctx.fill();

    // Primary line: Story Quest
    ctx.font = primaryFont;
    ctx.fillStyle = isClaimable ? '#fde68a' : '#f1f5f9';
    ctx.textAlign = 'left';
    ctx.fillText(p1.text, px + padX + dotSpace, py + (compact ? 16 : 17.5));

    // Secondary line: Compact Exploration Progress
    ctx.font = secondaryFont;
    ctx.fillStyle = expFull ? '#6ee7b7' : '#94a3b8';
    ctx.fillText(p2.text, px + padX + dotSpace, py + (compact ? 30 : 33));

    // Optional early-map tip wrapped cleanly up to 2 short lines (Maps 1–4)
    if (tipLines.length) {
      ctx.font = tipFont;
      ctx.fillStyle = '#7dd3fc';
      tipLines.forEach((line, idx) => {
        ctx.fillText(line.text, px + padX + dotSpace, py + 47 + idx * 13);
      });
    }
    ctx.restore();
  }

  drawMinimap(ctx, state, map, viewW, viewH, time = 0) {
    const mapW = map.width || 1800;
    const mapH = map.height || 1300;
    const { mx, my, mw, mh } = this._getMinimapRect(viewW, viewH, map);
    const sx = mw / mapW;
    const sy = mh / mapH;

    ctx.save();

    // Clean dark-slate minimap frame with single 1px border
    ctx.fillStyle = PANEL;
    ctx.beginPath();
    ctx.roundRect(mx - 4, my - 4, mw + 8, mh + 8, 8);
    ctx.fill();
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.35)';
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.save();
    ctx.beginPath();
    ctx.roundRect(mx, my, mw, mh, 6);
    ctx.clip();

    ctx.drawImage(this._getMinimapArt(map), mx, my, mw, mh);

    // Uncollected Silver cache dots
    for (const sc of (map.silverCaches || [])) {
      if (state.collectedSilver?.[sc.id]) continue;
      ctx.fillStyle = '#e2e8f0';
      ctx.beginPath();
      ctx.arc(mx + sc.x * sx, my + sc.y * sy, 1.8, 0, TAU);
      ctx.fill();
    }

    // Unopened Chest dots (gold, with violet rim if warded)
    for (const ch of (map.chests || [])) {
      if (state.openedChests?.[ch.id]) continue;
      const guarded = this._isChestGuarded(state, map, ch);
      ctx.fillStyle = '#facc15';
      ctx.beginPath();
      ctx.arc(mx + ch.x * sx, my + ch.y * sy, 2.1, 0, TAU);
      ctx.fill();
      if (guarded) {
        ctx.strokeStyle = '#c084fc';
        ctx.lineWidth = 1.1;
        ctx.stroke();
      }
    }

    // Town / Camp beacon
    if (map.town) {
      const tx = mx + map.town.x * sx;
      const ty = my + map.town.y * sy;
      ctx.fillStyle = 'rgba(15, 23, 42, 0.7)';
      ctx.beginPath();
      ctx.arc(tx, ty, 5, 0, TAU);
      ctx.fill();
      ctx.fillStyle = '#38bdf8';
      ctx.beginPath();
      ctx.arc(tx, ty, 3.6, 0, TAU);
      ctx.fill();
    }

    // Aether Spire Portal beacon on Map 20 minimap
    if (map.id === TOWER_PORTAL.mapId) {
      const px = mx + TOWER_PORTAL.x * sx;
      const py = my + TOWER_PORTAL.y * sy;
      const s = 4.6 + Math.sin(time * 4.2) * 0.8;
      ctx.fillStyle = '#facc15';
      ctx.beginPath();
      ctx.moveTo(px, py - s);
      ctx.lineTo(px + s, py);
      ctx.lineTo(px, py + s);
      ctx.lineTo(px - s, py);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#e879f9';
      ctx.lineWidth = 1.3;
      ctx.stroke();
    }

    // Active quest target pulsing beacon
    const questTarget = this._getActiveQuestTarget(state, map);
    if (questTarget) {
      const qx = mx + questTarget.x * sx;
      const qy = my + questTarget.y * sy;
      const qp = (time * 1.4) % 1;
      ctx.strokeStyle = `rgba(250, 204, 21, ${(1 - qp) * 0.95})`;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(qx, qy, 3 + qp * 9, 0, TAU);
      ctx.stroke();
    }

    // Cleared camp / Spar markers: subtle hollow muted rings drawn below live threats
    for (const sq of (map.enemySquads || [])) {
      if (sq.isHidden || !this._isEnemyDefeated(state, sq.id)) continue;
      const ex = mx + sq.x * sx;
      const ey = my + sq.y * sy;
      const isBoss = !!(sq.isBoss || sq.boss);
      ctx.save();
      ctx.globalAlpha = 0.55;
      ctx.strokeStyle = isBoss ? '#dac288' : sq.isGuardian ? '#c4b5e0' : '#94a3b8';
      ctx.lineWidth = isBoss ? 1.3 : 1.2;
      ctx.beginPath();
      ctx.arc(ex, ey, 2.5, 0, TAU);
      ctx.stroke();
      ctx.restore();
    }

    // Active enemy dots, Guardian purple/gold markers & pulsing Boss diamonds
    for (const sq of (map.enemySquads || [])) {
      if (sq.isHidden || this._isEnemyDefeated(state, sq.id)) continue;
      const ex = mx + sq.x * sx;
      const ey = my + sq.y * sy;
      const isBoss = !!(sq.isBoss || sq.boss);
      if (isBoss) {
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
      } else if (sq.isGuardian) {
        ctx.fillStyle = '#c084fc';
        ctx.beginPath();
        ctx.arc(ex, ey, 3.0, 0, TAU);
        ctx.fill();
        ctx.strokeStyle = '#facc15';
        ctx.lineWidth = 1.25;
        ctx.stroke();
      } else {
        ctx.fillStyle = '#ff5a6a';
        ctx.beginPath();
        ctx.arc(ex, ey, 2.3, 0, TAU);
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
      Math.min(mapW, viewW) * sx,
      Math.min(mapH, viewH) * sy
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

  _getMinimapArt(map) {
    if (this._minimapArt && this._minimapArt.mapId === map.id && this._minimapArt.mapRef === map) {
      return this._minimapArt.cv;
    }
    const mapW = map.width || 1800;
    const mapH = map.height || 1300;
    const k = 0.2;
    const cv = makeCanvas(mapW * k, mapH * k);
    const c = cv.getContext('2d');
    drawTerrainMinimap(c, cv.width, cv.height, map);
    this._minimapArt = { mapId: map.id, mapRef: map, cv };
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
