import { CHAR_BY_ID } from './data/characters.js';
import { ELEMENTS } from './data/elements.js';
import { MATERIALS } from './data/items.js';
import { QUESTS } from './data/quests.js';
import { SKILLS } from './data/skills.js';
import { CHESTS, ENEMY_SQUADS, MATERIAL_NODES, PROPS, TOWN, WORLD_H, WORLD_W } from './data/world.js';
import { BattleEngine } from './engine/battle.js';
import { BattleRenderer } from './engine/battleRenderer.js';
import { sfx } from './engine/sfx.js';
import { renderCharacterAvatarDataUrl } from './engine/sprites.js';
import {
  addEquipmentToInventory,
  computeGlobalBonuses,
  getQuestProgress,
  loadState,
  saveState,
} from './engine/state.js';
import { WorldRenderer } from './engine/worldRenderer.js';
import { ModalManager } from './ui/modals.js';

const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');
const hudTop = document.getElementById('topBar');
const battleHud = document.getElementById('battleHud');
const worldControls = document.getElementById('worldControls');
const modalRoot = document.getElementById('modalRoot');
const toastEl = document.getElementById('toastBox');

let state = loadState();
let mode = 'world'; // 'world' | 'battle'
let battle = null;
let summaryTimeoutId = null;

const worldRenderer = new WorldRenderer();
const battleRenderer = new BattleRenderer();

// === INPUT, MOVEMENT & WORLD STATE ===
const keys = {};
let moveTarget = null;
let moveQueue = [];
let curVx = 0;
let curVy = 0;
let walkPhase = 0;
let stepAccum = 0.22;
let blockedTimer = 0;

let isPointerDragging = false;
let activePointerId = null;
let dragStartScreenX = 0;
let dragStartScreenY = 0;
let dragScreenX = 0;
let dragScreenY = 0;
let dragMoved = false;
let lastCanvasW = 800;
let lastCanvasH = 500;

let nearbyAction = null; // { type: 'town' | 'enemy', ref, label }
let lastBiomeId = '';
let lastTime = performance.now();
let animTime = 0;
let toastTimer = 0;

const encounterCooldowns = {}; // squadId -> seconds remaining
let lastEncounterPreviewSquad = null;

// === AVATAR CACHE ===
const avatarCache = new Map();
function getAvatarUrl(unitDef, tier = 1, size = 44) {
  if (!unitDef) return '';
  const key = `${unitDef.id || ''}|${unitDef.side || 'ally'}_${unitDef.isBoss ? 'boss' : 'unit'}_${unitDef.name || ''}|${tier}|${size}`;
  if (avatarCache.has(key)) return avatarCache.get(key);
  let url = '';
  try {
    if (typeof renderCharacterAvatarDataUrl === 'function') {
      url = renderCharacterAvatarDataUrl(unitDef, tier, size) || '';
    }
  } catch {
    url = '';
  }
  avatarCache.set(key, url);
  return url;
}

function showToast(msg, color = '#38bdf8') {
  toastEl.textContent = msg;
  toastEl.style.borderColor = color;
  toastEl.style.color = color;
  toastEl.classList.remove('hidden');
  toastTimer = 3.2;
}

function clearMovementState() {
  moveTarget = null;
  moveQueue = [];
  curVx = 0;
  curVy = 0;
  blockedTimer = 0;
  isPointerDragging = false;
  activePointerId = null;
  dragMoved = false;
}

function clearAllKeys() {
  for (const k of Object.keys(keys)) keys[k] = false;
}

// === WORLD COLLISION & PATHING HELPERS ===
const PLAYER_RADIUS = 13;
const RIVER = PROPS.find(p => p.type === 'river');
const BRIDGES = PROPS.filter(p => p.type === 'bridge');
const SOLID_CIRCLES = PROPS
  .filter(p => p.type === 'rock' || p.type === 'tree' || p.type === 'pillar' || p.type === 'lava_pool')
  .map(p => ({
    x: p.x,
    y: p.y,
    type: p.type,
    r: p.r * (p.type === 'lava_pool' ? 0.85 : 0.72),
  }));

function dist(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

function isOnBridge(x, y, yPad = 8) {
  return BRIDGES.some(b => x >= b.x - 6 && x <= b.x + b.w + 6 && y >= b.y + yPad && y <= b.y + b.h - yPad);
}

function isBlockedByBoundsOrRiver(x, y) {
  if (x < 24 || x > WORLD_W - 24 || y < 24 || y > WORLD_H - 24) return true;
  if (RIVER && x >= RIVER.x - 10 && x <= RIVER.x + RIVER.w + 10) {
    if (!isOnBridge(x, y, 8)) return true;
  }
  return false;
}

function canStandAt(x, y) {
  if (isBlockedByBoundsOrRiver(x, y)) return false;
  for (const c of SOLID_CIRCLES) {
    const minD = c.r + PLAYER_RADIUS;
    const dx = x - c.x;
    const dy = y - c.y;
    if (dx * dx + dy * dy < minD * minD) return false;
  }
  return true;
}

/**
 * Resolves player movement with riverbank sliding + smooth circular obstacle sliding.
 */
function resolveWorldMove(prevX, prevY, nextX, nextY) {
  let x = prevX;
  let y = prevY;

  const clampedX = Math.max(24, Math.min(WORLD_W - 24, nextX));
  if (!isBlockedByBoundsOrRiver(clampedX, y)) {
    x = clampedX;
  }

  const clampedY = Math.max(24, Math.min(WORLD_H - 24, nextY));
  if (!isBlockedByBoundsOrRiver(x, clampedY)) {
    y = clampedY;
  }

  // Smooth circular obstacle sliding via iterative normal push-out
  for (let iter = 0; iter < 2; iter++) {
    for (const c of SOLID_CIRCLES) {
      const dx = x - c.x;
      const dy = y - c.y;
      const minD = c.r + PLAYER_RADIUS;
      const d2 = dx * dx + dy * dy;
      if (d2 < minD * minD) {
        const d = Math.sqrt(d2);
        const nx = d > 0.001 ? dx / d : 1;
        const ny = d > 0.001 ? dy / d : 0;
        const push = minD - d;
        x += nx * push;
        y += ny * push;
      }
    }
  }

  x = Math.max(24, Math.min(WORLD_W - 24, x));
  y = Math.max(24, Math.min(WORLD_H - 24, y));

  if (isBlockedByBoundsOrRiver(x, y)) {
    return { x: prevX, y: prevY };
  }
  return { x, y };
}

/**
 * Builds a clean waypoint path, routing across the nearest wooden bridge when tapping across the river.
 */
function buildMovePath(fromX, fromY, rawToX, rawToY) {
  let tx = Math.max(24, Math.min(WORLD_W - 24, rawToX));
  let ty = Math.max(24, Math.min(WORLD_H - 24, rawToY));

  // If tapped inside a solid circular obstacle, nudge destination just outside its edge
  for (const c of SOLID_CIRCLES) {
    const dx = tx - c.x;
    const dy = ty - c.y;
    const minD = c.r + PLAYER_RADIUS + 4;
    const d = Math.hypot(dx, dy);
    if (d < minD) {
      const ux = d > 0.001 ? dx / d : (fromX >= c.x ? 1 : -1);
      const uy = d > 0.001 ? dy / d : (fromY >= c.y ? 1 : -1);
      tx = Math.max(24, Math.min(WORLD_W - 24, c.x + ux * minD));
      ty = Math.max(24, Math.min(WORLD_H - 24, c.y + uy * minD));
    }
  }

  if (!RIVER || BRIDGES.length === 0) {
    return [{ x: tx, y: ty }];
  }

  const riverMinX = RIVER.x - 10;
  const riverMaxX = RIVER.x + RIVER.w + 10;
  const riverMidX = RIVER.x + RIVER.w * 0.5;

  // If tapped in unbridged water, snap target to the nearer riverbank
  if (tx >= riverMinX && tx <= riverMaxX && !isOnBridge(tx, ty, 10)) {
    tx = tx < riverMidX ? riverMinX - 10 : riverMaxX + 10;
  }

  const fromLeft = fromX < riverMinX;
  const fromRight = fromX > riverMaxX;
  const toLeft = tx < riverMinX;
  const toRight = tx > riverMaxX;

  // Crossing from one bank to the opposite bank
  if ((fromLeft && toRight) || (fromRight && toLeft)) {
    // Check if straight line already passes cleanly through a bridge
    const dx = tx - fromX;
    if (Math.abs(dx) > 1) {
      const yAtLeft = fromY + (ty - fromY) * ((riverMinX - fromX) / dx);
      const yAtRight = fromY + (ty - fromY) * ((riverMaxX - fromX) / dx);
      const clearStraight = BRIDGES.some(
        b => yAtLeft >= b.y + 14 && yAtLeft <= b.y + b.h - 14 && yAtRight >= b.y + 14 && yAtRight <= b.y + b.h - 14
      );
      if (clearStraight) {
        return [{ x: tx, y: ty }];
      }
    }

    // Pick best wooden bridge minimizing total travel distance
    let bestBridge = BRIDGES[0];
    let bestScore = Infinity;
    for (const b of BRIDGES) {
      const by = b.y + b.h * 0.5;
      const entryX = fromLeft ? b.x - 14 : b.x + b.w + 14;
      const exitX = fromLeft ? b.x + b.w + 14 : b.x - 14;
      const score = dist(fromX, fromY, entryX, by) + dist(exitX, by, tx, ty);
      if (score < bestScore) {
        bestScore = score;
        bestBridge = b;
      }
    }

    const by = bestBridge.y + bestBridge.h * 0.5;
    const entryX = fromLeft ? bestBridge.x - 14 : bestBridge.x + bestBridge.w + 14;
    const exitX = fromLeft ? bestBridge.x + bestBridge.w + 14 : bestBridge.x - 14;
    const path = [];
    if (dist(fromX, fromY, entryX, by) > 22) {
      path.push({ x: entryX, y: by });
    }
    path.push({ x: exitX, y: by });
    path.push({ x: tx, y: ty });
    return path;
  }

  // Currently standing on a bridge and tapping onto either bank -> exit bridge smoothly first
  if (!fromLeft && !fromRight && (toLeft || toRight)) {
    const curBridge = BRIDGES.find(b => fromY >= b.y && fromY <= b.y + b.h);
    if (curBridge) {
      const by = curBridge.y + curBridge.h * 0.5;
      const exitX = toLeft ? curBridge.x - 14 : curBridge.x + curBridge.w + 14;
      if (Math.abs(ty - by) > curBridge.h * 0.45) {
        return [{ x: exitX, y: by }, { x: tx, y: ty }];
      }
    }
  }

  return [{ x: tx, y: ty }];
}

function setSmartMoveDestination(wx, wy) {
  const path = buildMovePath(state.player.x, state.player.y, wx, wy);
  moveTarget = path.shift() || null;
  moveQueue = path;
  blockedTimer = 0;
}

/**
 * Gently nudges the player outside `minDist` px from an enemy squad so Encounter Preview never softlocks.
 */
function nudgePlayerAwayFromSquad(sq, minDist = 48) {
  if (!sq) return;
  const dx = state.player.x - sq.x;
  const dy = state.player.y - sq.y;
  const d = Math.hypot(dx, dy);
  if (d >= minDist) return;

  const baseAngle = d > 0.01 ? Math.atan2(dy, dx) : Math.PI; // default nudge toward Hearthhaven (left)
  const offsets = [0, 0.5, -0.5, 1.0, -1.0, 1.6, -1.6, Math.PI];
  for (const off of offsets) {
    const a = baseAngle + off;
    const nx = Math.max(24, Math.min(WORLD_W - 24, sq.x + Math.cos(a) * minDist));
    const ny = Math.max(24, Math.min(WORLD_H - 24, sq.y + Math.sin(a) * minDist));
    if (canStandAt(nx, ny)) {
      state.player.x = nx;
      state.player.y = ny;
      return;
    }
  }
}

function openEncounterForSquad(sq, fromBump = false) {
  if (!sq) return;
  clearMovementState();
  clearAllKeys();
  encounterCooldowns[sq.id] = 2.0;
  lastEncounterPreviewSquad = sq;
  if (fromBump) {
    nudgePlayerAwayFromSquad(sq, 48);
  }
  modals.openEncounterPreview(sq, (chosen) => {
    lastEncounterPreviewSquad = null;
    startBattle(chosen);
  });
}

const modals = new ModalManager(
  modalRoot,
  () => state,
  () => {
    if (mode === 'world' && !modals.isOpen() && lastEncounterPreviewSquad) {
      const sq = lastEncounterPreviewSquad;
      lastEncounterPreviewSquad = null;
      encounterCooldowns[sq.id] = 2.0;
      nudgePlayerAwayFromSquad(sq, 48);
    }
    renderTopBar();
    renderWorldControls();
  },
  showToast
);

function startBattle(squadDef) {
  if (summaryTimeoutId) {
    clearTimeout(summaryTimeoutId);
    summaryTimeoutId = null;
  }
  mode = 'battle';
  clearMovementState();
  clearAllKeys();
  lastBattleHudKey = '';
  battleRenderer.hoveredUid = null;
  battleRenderer.previewUid = null;

  worldControls.classList.add('hidden');
  battleHud.classList.remove('hidden');

  const currentBattle = new BattleEngine(state, squadDef, (summary) => {
    renderTopBar();
    lastBattleHudKey = '';
    renderBattleHud();
    if (summaryTimeoutId) clearTimeout(summaryTimeoutId);
    summaryTimeoutId = setTimeout(() => {
      summaryTimeoutId = null;
      if (mode !== 'battle' || battle !== currentBattle) return;
      modals.openBattleSummary(summary, () => {
        if (!summary.won) {
          state.player.x = TOWN.gateX + 45;
          state.player.y = TOWN.gateY;
          saveState(state);
        }
        mode = 'world';
        battle = null;
        battleRenderer.hoveredUid = null;
        battleRenderer.previewUid = null;
        lastBattleHudKey = '';
        battleHud.classList.add('hidden');
        worldControls.classList.remove('hidden');
        renderTopBar();
        renderWorldControls();
      });
    }, 450);
  });

  battle = currentBattle;
  renderTopBar();
  renderBattleHud();
}

function openTownWithFastTravel() {
  const readyQ = countReadyQuests();
  if (dist(state.player.x, state.player.y, TOWN.x, TOWN.y) > TOWN.radius + 90) {
    state.player.x = TOWN.gateX + 40;
    state.player.y = TOWN.gateY;
    clearMovementState();
    saveState(state);
    showToast('Fast-traveled to Hearthhaven Town!', '#38bdf8');
    renderTopBar();
  }
  modals.openTown(readyQ > 0 ? 'quests' : 'inn');
}

// === TOP BAR & WORLD CONTROLS ===
function countReadyQuests() {
  return QUESTS.filter(q => getQuestProgress(state, q).ready).length;
}

function renderTopBar() {
  const biome = worldRenderer.getBiomeAt(state.player.x, state.player.y);
  lastBiomeId = biome.id;
  const readyQ = countReadyQuests();
  const g = computeGlobalBonuses(state);
  const activeParty = [...state.party.front, ...state.party.back];
  const avgLv = Math.round(activeParty.reduce((s, id) => s + state.roster[id].level, 0) / Math.max(1, activeParty.length));
  const canRetreat = mode === 'battle' && battle && battle.phase !== 'victory' && battle.phase !== 'defeat';

  hudTop.innerHTML = `
    <div class="top-left">
      <span class="brand-title">AETHERBOUND</span>
      <span class="zone-pill">${mode === 'battle' ? `5v5 · ${battle?.squadDef.name || ''}` : biome.name}</span>
      <span class="gold-pill">${state.gold}g</span>
      <span class="muted xs hide-sm">Avg Lv.${avgLv}</span>
    </div>
    <div class="top-actions">
      ${mode === 'world' ? `
        <button class="nav-btn" id="btnSquad" title="Shortcut: P">Squad &amp; Builds</button>
        <button class="nav-btn ${readyQ > 0 ? 'pulse-btn' : ''}" id="btnTown" title="Shortcut: T">
          Town / Quests ${readyQ > 0 ? `<span class="notif-dot">${readyQ}</span>` : ''}
        </button>
        <button class="nav-btn" id="btnGlobals" title="Shortcut: G">Globals (${g.sources.length})</button>
      ` : `
        <button class="nav-btn" id="btnRetreat" ${canRetreat ? '' : 'disabled'}>Retreat</button>
      `}
      <button class="nav-btn" id="btnGuide" title="Shortcut: ?">?</button>
      <button class="nav-btn" id="btnMute" title="${sfx.muted ? 'Unmute Audio' : 'Mute Audio'}" aria-label="${sfx.muted ? 'Unmute Audio' : 'Mute Audio'}">${sfx.muted
        ? '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="display:block"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><line x1="22" y1="9" x2="16" y2="15"/><line x1="16" y1="9" x2="22" y2="15"/></svg>'
        : '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="display:block"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14"/></svg>'}</button>
    </div>
  `;

  const bind = (id, fn) => {
    const el = document.getElementById(id);
    if (el) el.onclick = () => { sfx.tap(); fn(); };
  };
  bind('btnSquad', () => modals.openSquad());
  bind('btnTown', () => openTownWithFastTravel());
  bind('btnGlobals', () => modals.openGlobals());
  bind('btnGuide', () => modals.openGuide());
  bind('btnMute', () => {
    sfx.muted = !sfx.muted;
    renderTopBar();
  });
  bind('btnRetreat', () => {
    if (mode !== 'battle' || !battle || battle.phase === 'victory' || battle.phase === 'defeat') return;
    if (summaryTimeoutId) {
      clearTimeout(summaryTimeoutId);
      summaryTimeoutId = null;
    }
    mode = 'world';
    battle = null;
    battleRenderer.hoveredUid = null;
    battleRenderer.previewUid = null;
    lastBattleHudKey = '';
    clearMovementState();
    state.player.x = TOWN.gateX + 45;
    state.player.y = TOWN.gateY;
    battleHud.classList.add('hidden');
    worldControls.classList.remove('hidden');
    showToast('Retreated to Hearthhaven Town.', '#f59e0b');
    renderTopBar();
    renderWorldControls();
  });
}

function renderWorldControls() {
  const activeIds = [...state.party.front, ...state.party.back];
  worldControls.innerHTML = `
    <div class="world-strip">
      <div class="squad-mini-row">
        ${activeIds.map(id => {
          const def = CHAR_BY_ID[id];
          const inst = state.roster[id];
          const el = ELEMENTS[def.element] || ELEMENTS.aether;
          const isFront = state.party.front.includes(id);
          const hpRatio = Math.max(0, Math.min(1, inst.hpPct ?? 1));
          const hpPct = Math.round(hpRatio * 100);
          const hpColor = hpRatio > 0.55 ? '#22c55e' : hpRatio > 0.25 ? '#f59e0b' : '#ef4444';
          const avatarUrl = getAvatarUrl(def, inst.tier, 44);
          return `<button class="mini-card" data-open-char="${id}">
            <div style="display:flex;align-items:center;gap:7px;width:100%">
              ${avatarUrl
                ? `<img src="${avatarUrl}" alt="${def.name}" style="width:32px;height:32px;border-radius:7px;flex-shrink:0;background:#0f172a;border:1.5px solid ${el.color}88;object-fit:contain" />`
                : `<span style="width:28px;height:28px;border-radius:7px;flex-shrink:0;display:inline-flex;align-items:center;justify-content:center;background:${el.bg};border:1.5px solid ${el.color}88;color:${el.color};font-weight:900;font-size:12px">${def.name[0]}</span>`}
              <div style="flex:1;min-width:0;display:flex;flex-direction:column;gap:3px">
                <div class="row-between">
                  <strong style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-size:12px">${def.name}</strong>
                  <span class="tier-mini">T${inst.tier}</span>
                </div>
                <div class="mini-hp"><div style="width:${hpPct}%;background:${hpColor}"></div></div>
                <div class="row-between xs muted" style="font-size:10.5px">
                  <span>${isFront ? 'Front' : 'Back'} · Lv.${inst.level}</span>
                  <span style="color:${el.color};font-weight:700">${el.name}</span>
                </div>
              </div>
            </div>
          </button>`;
        }).join('')}
      </div>
      <div class="world-action-slot">
        ${nearbyAction
          ? `<button class="btn-primary" id="btnContextAction">${nearbyAction.label}</button>`
          : `<span class="xs muted">Tap/drag map or WASD to explore · [P] Squad · [T] Town · [G] Globals · [?] Guide</span>`}
      </div>
    </div>
  `;

  worldControls.querySelectorAll('[data-open-char]').forEach(btn => {
    btn.onclick = () => {
      sfx.tap();
      modals.openSquad(btn.dataset.openChar);
    };
  });
  const ctxBtn = document.getElementById('btnContextAction');
  if (ctxBtn && nearbyAction) {
    ctxBtn.onclick = () => triggerNearbyAction();
  }
}

function triggerNearbyAction() {
  if (!nearbyAction || modals.isOpen()) return;
  sfx.tap();
  if (nearbyAction.type === 'town') {
    modals.openTown(countReadyQuests() > 0 ? 'quests' : 'inn');
  } else if (nearbyAction.type === 'enemy') {
    openEncounterForSquad(nearbyAction.ref, false);
  }
}

function isAutoCastSkill(sk) {
  return !!sk && (sk.targetType === 'self' || sk.targetType === 'ally_all' || sk.targetType === 'enemy_all');
}

function canActorUseSkill(actor, sid) {
  if (!battle || !actor || !sid) return false;
  const sk = SKILLS[sid];
  if (!sk) return false;
  return typeof battle.canUseSkill === 'function'
    ? battle.canUseSkill(actor, sid)
    : sk.cost <= battle.focus;
}

function triggerFallbackFocus() {
  if (!battle || battle.phase !== 'player_pick') return;
  battleRenderer.previewUid = null;
  if (typeof battle.executeFallbackFocus === 'function') {
    battle.executeFallbackFocus();
  } else {
    battle.focus = Math.min(battle.maxFocus || 5, battle.focus + 1);
    battle.addLog(`${battle.activeUnit?.name || 'Hero'} uses Focus Surge (+1 FOC)!`);
    sfx.shield();
  }
  lastBattleHudKey = '';
  renderBattleHud();
}

// === BATTLE HUD ===
let lastBattleHudKey = '';
function renderBattleHud() {
  if (mode !== 'battle' || !battle) return;
  const actor = battle.activeUnit;
  const isPlayerTurn = battle.phase === 'player_pick' && actor && actor.side === 'ally';
  const selSk = battle.selectedSkillId ? SKILLS[battle.selectedSkillId] : null;
  const canUseSelected = isPlayerTurn && canActorUseSkill(actor, battle.selectedSkillId);
  const validTargets = canUseSelected && selSk ? battle.getValidTargets(actor, battle.selectedSkillId) : [];

  // Validate active mobile preview target
  let previewTarget = null;
  if (canUseSelected && selSk && battleRenderer.previewUid) {
    const candidate = battle.allUnits.find(u => u.uid === battleRenderer.previewUid && u.hp > 0);
    if (candidate && validTargets.includes(candidate)) {
      previewTarget = candidate;
    } else {
      battleRenderer.previewUid = null;
    }
  }

  const skillsSig = actor?.skills?.join(',') || '';
  const cooldownSig = JSON.stringify(actor?.skillCooldowns || {});
  const key = `${battle.phase}|${actor?.uid || ''}|${skillsSig}|${cooldownSig}|${battle.selectedSkillId || ''}|${battle.focus}|${battle.turnCount}|${battleRenderer.previewUid || ''}|${battle.log[0] || ''}`;
  if (key === lastBattleHudKey) return;
  lastBattleHudKey = key;

  const affordableSkills = isPlayerTurn
    ? actor.skills.filter(sid => canActorUseSkill(actor, sid))
    : [];
  const hasZeroAffordable = isPlayerTurn && affordableSkills.length === 0;
  const autoCastable = isPlayerTurn && !hasZeroAffordable && isAutoCastSkill(selSk) && canUseSelected;

  const actorEl = actor ? (ELEMENTS[actor.element] || ELEMENTS.aether) : ELEMENTS.aether;
  let actorAvatar = '';
  if (actor) {
    if (actor.side === 'ally') {
      const actorDef = CHAR_BY_ID[actor.charId];
      actorAvatar = actorDef ? getAvatarUrl(actorDef, actor.tier, 48) : '';
    } else if (actor.side === 'enemy') {
      actorAvatar = getAvatarUrl(
        {
          id: actor.name,
          name: actor.name,
          element: actor.element,
          shape: actor.shape,
          side: 'enemy',
          isBoss: !!actor.isBoss,
        },
        actor.tier || 1,
        48
      );
    }
  }

  let promptHtml = '';
  if (hasZeroAffordable) {
    const hasCdBlock = actor.skills.some(sid => (actor.skillCooldowns?.[sid] || 0) > 0);
    promptHtml = `<span class="xs" style="color:#facc15">${hasCdBlock ? 'No ready skills!' : 'Out of Focus!'} Use Focus Surge (+1 FOC &amp; Brace) [Space]</span>`;
  } else if (previewTarget && selSk) {
    promptHtml = `
      <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">
        <span class="xs" style="color:#facc15">Tap <strong>${previewTarget.name}</strong> again to cast ${selSk.name}!</span>
        <button class="btn-primary btn-sm" id="btnConfirmPreview">Confirm ${selSk.name}</button>
      </div>
    `;
  } else if (autoCastable) {
    promptHtml = `<button class="btn-primary btn-sm" id="btnCastNow">Cast ${selSk.name} Now</button>`;
  } else if (canUseSelected && selSk) {
    promptHtml = `<span class="xs" style="color:#facc15">Tap a highlighted ${selSk.targetType.startsWith('ally') ? 'ally' : 'enemy'} above to cast ${selSk.name}</span>`;
  }

  const skillCols = isPlayerTurn && !hasZeroAffordable
    ? Math.max(1, actor.skills.length)
    : 4;

  battleHud.innerHTML = `
    <div class="bhud-top">
      <div class="bhud-actor">
        ${actor ? `
          ${actorAvatar
            ? `<img class="avatar-thumb avatar-sm" src="${actorAvatar}" alt="${actor.name}" style="--el-color:${actorEl.color};border-color:${actorEl.color}" />`
            : `<span class="avatar-thumb avatar-sm avatar-fallback" style="background:${actorEl.bg};border-color:${actorEl.color};color:${actorEl.color}">${actor.name[0]}</span>`}
          <div style="display:flex;flex-direction:column;gap:2px;min-width:0">
            <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap">
              <strong>${actor.name}</strong>
              <span class="el-badge" style="background:${actorEl.bg};color:${actorEl.color};border-color:${actorEl.color}55">${actorEl.name}</span>
              <span class="xs muted">${actor.side === 'ally' ? `Lv.${actor.level} T${actor.tier} (${actor.row.toUpperCase()})` : 'Enemy Turn…'}</span>
            </div>
            ${actor.side === 'ally' && actor.passive ? `
              <div class="xs muted" style="font-size:10.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:520px" title="${actor.passive.name}: ${actor.passive.desc}">
                <strong style="color:#cbd5e1">${actor.passive.name}:</strong> ${actor.passive.desc}
              </div>
            ` : ''}
          </div>
        ` : ''}
      </div>
      <div class="bhud-right">
        <div class="focus-bar">
          <span class="xs muted">TEAM FOCUS</span>
          ${[0, 1, 2, 3, 4].map(i => `<span class="f-pip ${i < battle.focus ? 'on' : ''}"></span>`).join('')}
          <strong class="xs">${battle.focus}/5</strong>
        </div>
      </div>
    </div>

    <div class="bhud-log-row">
      <span class="xs muted">${battle.log[0] || ''}</span>
      ${promptHtml}
    </div>

    <div class="battle-skill-grid" style="--skill-cols:${skillCols}">
      ${isPlayerTurn
        ? hasZeroAffordable
          ? `<button class="btn-primary" id="btnFallbackFocus" style="grid-column:1 / -1;padding:10px 14px">Focus Surge (+1 FOC &amp; Brace)</button>`
          : actor.skills.map((sid, idx) => {
              const sk = SKILLS[sid];
              if (!sk) return '';
              const cd = actor.skillCooldowns?.[sid] || 0;
              const canUse = canActorUseSkill(actor, sid);
              const selected = battle.selectedSkillId === sid && canUse;
              const el = ELEMENTS[sk.element] || ELEMENTS.aether;
              const isAffinity = sk.element === actor.element;
              return `
                <button class="bskill-btn ${selected ? 'selected' : ''}" data-bskill="${sid}" ${canUse ? '' : 'disabled'}>
                  <div class="bskill-head">
                    <strong class="bskill-title"><span class="hotkey">${idx + 1}</span><span class="bskill-name">${sk.name}</span></strong>
                    <div class="bskill-tags">
                      ${isAffinity ? '<span class="affinity-tag" title="Element Affinity +15%">✦+15%</span>' : ''}
                      <span class="cost-tag${cd > 0 ? ' cd-tag' : ''}"${cd > 0 ? '' : ` style="border-color:${el.color}66;color:${el.color}"`}>${cd > 0 ? `CD ${cd}t` : (sk.cost === 0 ? '+1 FOC' : `${sk.cost} FOC`)}</span>
                    </div>
                  </div>
                  <div class="bskill-desc xs muted">${sk.desc}</div>
                </button>
              `;
            }).join('')
        : `<div class="waiting-banner xs muted">Resolving turn…</div>`}
    </div>
  `;

  battleHud.querySelectorAll('[data-bskill]').forEach(btn => {
    btn.onclick = () => {
      const sid = btn.dataset.bskill;
      const sk = SKILLS[sid];
      const curActor = battle?.activeUnit;
      if (!canActorUseSkill(curActor, sid)) {
        sfx.tap();
        return;
      }
      // Second tap on self/ally_all/enemy_all immediately casts!
      if (battle.selectedSkillId === sid && isAutoCastSkill(sk)) {
        battleRenderer.previewUid = null;
        battle.executePlayerAction(curActor);
      } else {
        battleRenderer.previewUid = null;
        battle.selectSkill(sid);
      }
      lastBattleHudKey = '';
      renderBattleHud();
    };
  });

  const btnCastNow = document.getElementById('btnCastNow');
  if (btnCastNow) {
    btnCastNow.onclick = () => {
      if (!canActorUseSkill(battle?.activeUnit, battle?.selectedSkillId)) return;
      battleRenderer.previewUid = null;
      battle.executePlayerAction(battle.activeUnit);
      lastBattleHudKey = '';
      renderBattleHud();
    };
  }

  const btnConfirmPreview = document.getElementById('btnConfirmPreview');
  if (btnConfirmPreview && previewTarget) {
    btnConfirmPreview.onclick = () => {
      if (!canActorUseSkill(battle?.activeUnit, battle?.selectedSkillId)) return;
      battleRenderer.previewUid = null;
      battle.executePlayerAction(previewTarget);
      lastBattleHudKey = '';
      renderBattleHud();
    };
  }

  const btnFallbackFocus = document.getElementById('btnFallbackFocus');
  if (btnFallbackFocus) {
    btnFallbackFocus.onclick = () => triggerFallbackFocus();
  }
}

// === WORLD UPDATE ===
let lastNearbyKey = '';
function updateWorld(dt) {
  // Tick per-squad encounter cooldowns
  for (const id of Object.keys(encounterCooldowns)) {
    encounterCooldowns[id] -= dt;
    if (encounterCooldowns[id] <= 0) delete encounterCooldowns[id];
  }

  if (modals.isOpen()) {
    curVx = 0;
    curVy = 0;
    blockedTimer = 0;
    isPointerDragging = false;
    return { isMoving: false, vx: 0, vy: 0, walkPhase, dt };
  }

  const g = computeGlobalBonuses(state);
  const speed = 230 * (1 + (g.moveSpeedPct || 0));

  let inputX = 0;
  let inputY = 0;
  if (keys['ArrowUp'] || keys['w'] || keys['W']) inputY -= 1;
  if (keys['ArrowDown'] || keys['s'] || keys['S']) inputY += 1;
  if (keys['ArrowLeft'] || keys['a'] || keys['A']) inputX -= 1;
  if (keys['ArrowRight'] || keys['d'] || keys['D']) inputX += 1;

  let targetVx = 0;
  let targetVy = 0;
  let isAutoWalking = false;

  if (inputX !== 0 || inputY !== 0) {
    moveTarget = null;
    moveQueue = [];
    blockedTimer = 0;
    isPointerDragging = false;
    const len = Math.hypot(inputX, inputY);
    targetVx = (inputX / len) * speed;
    targetVy = (inputY / len) * speed;
  } else if (isPointerDragging && dragMoved) {
    // Live click/touch-and-drag steering
    moveTarget = null;
    moveQueue = [];
    blockedTimer = 0;
    const wp = worldRenderer.screenToWorld(dragScreenX, dragScreenY, lastCanvasW, lastCanvasH);
    const dx = wp.x - state.player.x;
    const dy = wp.y - state.player.y;
    const d = Math.hypot(dx, dy);
    if (d > 10) {
      const ramp = Math.min(1, d / 42);
      targetVx = (dx / d) * speed * ramp;
      targetVy = (dy / d) * speed * ramp;
    }
  } else {
    if (!moveTarget && moveQueue.length > 0) {
      moveTarget = moveQueue.shift();
    }
    if (moveTarget) {
      const dx = moveTarget.x - state.player.x;
      const dy = moveTarget.y - state.player.y;
      const d = Math.hypot(dx, dy);
      const arriveRadius = moveQueue.length > 0 ? 15 : 7;
      if (d < arriveRadius) {
        if (moveQueue.length > 0) {
          moveTarget = moveQueue.shift();
          const ndx = moveTarget.x - state.player.x;
          const ndy = moveTarget.y - state.player.y;
          const nd = Math.hypot(ndx, ndy);
          if (nd > 1) {
            targetVx = (ndx / nd) * speed;
            targetVy = (ndy / nd) * speed;
            isAutoWalking = true;
          }
        } else {
          moveTarget = null;
          blockedTimer = 0;
        }
      } else {
        const approachFactor = moveQueue.length === 0 && d < 28 ? Math.max(0.32, d / 28) : 1;
        targetVx = (dx / d) * speed * approachFactor;
        targetVy = (dy / d) * speed * approachFactor;
        isAutoWalking = true;
      }
    }
  }

  // Smooth exponential acceleration & deceleration
  const hasTargetVel = targetVx !== 0 || targetVy !== 0;
  const smoothRate = hasTargetVel ? 16 : 18;
  const alpha = 1 - Math.exp(-smoothRate * dt);
  curVx += (targetVx - curVx) * alpha;
  curVy += (targetVy - curVy) * alpha;

  if (!hasTargetVel && Math.hypot(curVx, curVy) < 2.5) {
    curVx = 0;
    curVy = 0;
  }

  const prevX = state.player.x;
  const prevY = state.player.y;

  if (curVx !== 0 || curVy !== 0) {
    if (Math.abs(curVx) > 8) state.player.facing = curVx > 0 ? 1 : -1;
    const resolved = resolveWorldMove(prevX, prevY, prevX + curVx * dt, prevY + curVy * dt);
    state.player.x = resolved.x;
    state.player.y = resolved.y;
  }

  const movedDist = Math.hypot(state.player.x - prevX, state.player.y - prevY);
  const actualSpeed = dt > 0 ? movedDist / dt : 0;

  // Stuck detection while auto-walking
  if (isAutoWalking && moveTarget) {
    if (movedDist < speed * dt * 0.16) {
      blockedTimer += dt;
      if (blockedTimer > 0.25) {
        moveTarget = null;
        moveQueue = [];
        blockedTimer = 0;
      }
    } else {
      blockedTimer = 0;
    }
  } else {
    blockedTimer = 0;
  }

  // Walk cycle phase & subtle footsteps
  const isMoving = actualSpeed > 16;
  if (isMoving) {
    walkPhase += dt * (actualSpeed / 22);
    stepAccum += dt * (actualSpeed / 230);
    if (stepAccum >= 0.34) {
      stepAccum -= 0.34;
      sfx.step();
    }
  } else {
    stepAccum = 0.22;
  }

  // Update biome label in top bar smoothly when crossing zones
  const curBiome = worldRenderer.getBiomeAt(state.player.x, state.player.y);
  if (curBiome.id !== lastBiomeId) {
    renderTopBar();
  }

  // Auto-gather Material Nodes
  for (const node of MATERIAL_NODES) {
    if (state.gatheredNodes[node.id]) continue;
    if (dist(state.player.x, state.player.y, node.x, node.y) < 38) {
      const qty = Math.max(1, Math.round(node.qty * (1 + (g.dropPct || 0))));
      state.gatheredNodes[node.id] = true;
      state.materials[node.mat] = (state.materials[node.mat] || 0) + qty;
      state.totalNodesGathered = (state.totalNodesGathered || 0) + 1;
      saveState(state);
      sfx.pickup();
      showToast(`Gathered +${qty} ${MATERIALS[node.mat].name}!`, MATERIALS[node.mat].color);
      renderTopBar();
      renderWorldControls();
    }
  }

  // Auto-open Treasure Chests
  for (const ch of CHESTS) {
    if (state.openedChests[ch.id]) continue;
    if (dist(state.player.x, state.player.y, ch.x, ch.y) < 42) {
      state.openedChests[ch.id] = true;
      if (ch.gold) state.gold += ch.gold;
      if (ch.equip) addEquipmentToInventory(state, ch.equip);
      if (ch.tome && !state.ownedTomes.includes(ch.tome)) state.ownedTomes.push(ch.tome);
      if (ch.mats) {
        for (const [m, q] of Object.entries(ch.mats)) {
          state.materials[m] = (state.materials[m] || 0) + q;
        }
      }
      saveState(state);
      sfx.rankUp();
      showToast(`${ch.label}: ${ch.desc}`, '#facc15');
      renderTopBar();
      renderWorldControls();
    }
  }

  // Check proximity to Town or visible Enemy Squads
  let found = null;
  if (dist(state.player.x, state.player.y, TOWN.x, TOWN.y) < TOWN.radius + 28) {
    found = { type: 'town', ref: TOWN, label: 'Enter Hearthhaven Town [Space]' };
  } else {
    for (const sq of ENEMY_SQUADS) {
      if (state.cooldownEnemies[sq.id]) continue;
      const d = dist(state.player.x, state.player.y, sq.x, sq.y);
      if (d < 36 && !(encounterCooldowns[sq.id] > 0)) {
        openEncounterForSquad(sq, true);
        return { isMoving: false, vx: 0, vy: 0, walkPhase, dt };
      }
      if (d < 86) {
        found = { type: 'enemy', ref: sq, label: `Inspect / Fight ${sq.name} (T${sq.tier} Lv.${sq.level})` };
        break;
      }
    }
  }

  nearbyAction = found;
  const nKey = found ? `${found.type}:${found.ref.id}` : 'none';
  if (nKey !== lastNearbyKey) {
    lastNearbyKey = nKey;
    renderWorldControls();
  }

  return { isMoving, vx: curVx, vy: curVy, walkPhase, dt };
}

// === CANVAS POINTER & KEYBOARD INPUT ===
function getCanvasLocalCoords(e) {
  const rect = canvas.getBoundingClientRect();
  const cx = (e.touches ? e.touches[0].clientX : e.clientX) - rect.left;
  const cy = (e.touches ? e.touches[0].clientY : e.clientY) - rect.top;
  lastCanvasW = rect.width || lastCanvasW;
  lastCanvasH = rect.height || lastCanvasH;
  return { cx, cy, w: rect.width, h: rect.height };
}

function handleCanvasTap(e) {
  if (modals.isOpen()) return;
  sfx.unlock();
  const { cx, cy, w, h } = getCanvasLocalCoords(e);

  if (mode === 'world') {
    const wp = worldRenderer.screenToWorld(cx, cy, w, h);

    // Check if player tapped directly on Town while nearby
    if (dist(wp.x, wp.y, TOWN.x, TOWN.y) < TOWN.radius && dist(state.player.x, state.player.y, TOWN.x, TOWN.y) < TOWN.radius + 110) {
      sfx.tap();
      modals.openTown(countReadyQuests() > 0 ? 'quests' : 'inn');
      return;
    }

    // Check if player tapped directly on a visible enemy squad nearby
    for (const sq of ENEMY_SQUADS) {
      if (state.cooldownEnemies[sq.id]) continue;
      if (dist(wp.x, wp.y, sq.x, sq.y) < 50 && dist(state.player.x, state.player.y, sq.x, sq.y) < 160) {
        sfx.tap();
        openEncounterForSquad(sq, false);
        return;
      }
    }

    // Begin press-and-drag steering & queue smart tap-to-move destination
    isPointerDragging = true;
    activePointerId = e.pointerId;
    dragStartScreenX = cx;
    dragStartScreenY = cy;
    dragScreenX = cx;
    dragScreenY = cy;
    dragMoved = false;
    try {
      canvas.setPointerCapture?.(e.pointerId);
    } catch {
      // Ignore pointer capture errors
    }
    setSmartMoveDestination(wp.x, wp.y);
  } else if (mode === 'battle' && battle && battle.phase === 'player_pick') {
    const actor = battle.activeUnit;
    const sk = SKILLS[battle.selectedSkillId];
    if (!actor || !sk || !canActorUseSkill(actor, battle.selectedSkillId)) return;

    if (isAutoCastSkill(sk)) {
      battleRenderer.previewUid = null;
      battle.executePlayerAction(actor);
      lastBattleHudKey = '';
      renderBattleHud();
      return;
    }

    const uid = battleRenderer.hitTest(cx, cy);
    if (!uid) {
      if (battleRenderer.previewUid) {
        battleRenderer.previewUid = null;
        lastBattleHudKey = '';
        renderBattleHud();
      }
      return;
    }

    const target = battle.allUnits.find(u => u.uid === uid && u.hp > 0);
    const validTargets = battle.getValidTargets(actor, battle.selectedSkillId);
    if (!target || !validTargets.includes(target)) {
      sfx.tap();
      if (battleRenderer.previewUid) {
        battleRenderer.previewUid = null;
        lastBattleHudKey = '';
        renderBattleHud();
      }
      return;
    }

    // Mobile touch: tap-to-preview -> tap-again-to-confirm! Desktop mouse: single-click cast.
    if (e.pointerType === 'touch') {
      if (battleRenderer.previewUid === uid) {
        battleRenderer.previewUid = null;
        if (battle.executePlayerAction(target)) {
          lastBattleHudKey = '';
          renderBattleHud();
        }
      } else {
        battleRenderer.previewUid = uid;
        sfx.tap();
        lastBattleHudKey = '';
        renderBattleHud();
      }
    } else {
      battleRenderer.previewUid = null;
      if (battle.executePlayerAction(target)) {
        lastBattleHudKey = '';
        renderBattleHud();
      }
    }
  }
}

canvas.addEventListener('pointerdown', (e) => {
  handleCanvasTap(e);
});

canvas.addEventListener('pointermove', (e) => {
  const { cx, cy } = getCanvasLocalCoords(e);

  if (mode === 'world') {
    if (isPointerDragging && (activePointerId === null || e.pointerId === activePointerId)) {
      dragScreenX = cx;
      dragScreenY = cy;
      if (!dragMoved && Math.hypot(cx - dragStartScreenX, cy - dragStartScreenY) > 10) {
        dragMoved = true;
      }
    }
    return;
  }

  if (mode === 'battle' && battle && e.pointerType !== 'touch') {
    battleRenderer.hoveredUid = battleRenderer.hitTest(cx, cy);
  }
});

function handlePointerRelease(e) {
  if (!isPointerDragging) return;
  if (activePointerId !== null && e.pointerId !== activePointerId) return;
  try {
    canvas.releasePointerCapture?.(e.pointerId);
  } catch {
    // Ignore pointer capture errors
  }
  const wasDragging = dragMoved;
  isPointerDragging = false;
  activePointerId = null;
  dragMoved = false;
  if (wasDragging) {
    moveTarget = null;
    moveQueue = [];
  }
}

canvas.addEventListener('pointerup', handlePointerRelease);
canvas.addEventListener('pointercancel', handlePointerRelease);
canvas.addEventListener('pointerleave', () => {
  if (mode === 'battle') {
    battleRenderer.hoveredUid = null;
  }
});

window.addEventListener('blur', () => {
  clearAllKeys();
  isPointerDragging = false;
  activePointerId = null;
  dragMoved = false;
});

window.addEventListener('keydown', (e) => {
  const tag = e.target?.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
  if (e.metaKey || e.ctrlKey || e.altKey) return;

  sfx.unlock();
  keys[e.key] = true;

  if (e.key === 'Escape') {
    if (modals.isOpen()) {
      modals.close();
      return;
    }
    if (mode === 'battle' && battleRenderer.previewUid) {
      battleRenderer.previewUid = null;
      lastBattleHudKey = '';
      renderBattleHud();
    }
    return;
  }

  if (modals.isOpen()) return;

  // Global guide shortcut (?)
  if (e.key === '?') {
    e.preventDefault();
    sfx.tap();
    modals.openGuide();
    return;
  }

  if (mode === 'world') {
    const low = e.key.toLowerCase();
    if (low === 'p') {
      e.preventDefault();
      sfx.tap();
      modals.openSquad();
      return;
    }
    if (low === 't') {
      e.preventDefault();
      sfx.tap();
      openTownWithFastTravel();
      return;
    }
    if (low === 'g') {
      e.preventDefault();
      sfx.tap();
      modals.openGlobals();
      return;
    }
    if (e.key === ' ' || e.key === 'Enter' || low === 'e') {
      if (nearbyAction) {
        e.preventDefault();
        triggerNearbyAction();
      }
    }
  } else if (mode === 'battle' && battle && battle.phase === 'player_pick') {
    const actor = battle.activeUnit;
    if (!actor || actor.side !== 'ally') return;

    // 1-4 skill shortcuts; pressing same number again casts AoE/self immediately!
    const idx = Number(e.key) - 1;
    if (e.key >= '1' && e.key <= '4' && idx >= 0 && idx < actor.skills.length) {
      e.preventDefault();
      const sid = actor.skills[idx];
      const sk = SKILLS[sid];
      if (!sk || !canActorUseSkill(actor, sid)) {
        sfx.tap();
        return;
      }
      if (battle.selectedSkillId === sid && isAutoCastSkill(sk)) {
        battleRenderer.previewUid = null;
        battle.executePlayerAction(actor);
        lastBattleHudKey = '';
        renderBattleHud();
      } else if (battle.selectSkill(sid)) {
        battleRenderer.previewUid = null;
        lastBattleHudKey = '';
        renderBattleHud();
      }
      return;
    }

    // Space / Enter / E casts AoE/self skill, confirms preview, or triggers fallback Focus Surge
    const low = e.key.toLowerCase();
    if (e.key === ' ' || e.key === 'Enter' || low === 'e') {
      const affordable = actor.skills.filter(sid => canActorUseSkill(actor, sid));
      if (affordable.length === 0) {
        e.preventDefault();
        triggerFallbackFocus();
        return;
      }
      const selSk = SKILLS[battle.selectedSkillId];
      if (isAutoCastSkill(selSk) && canActorUseSkill(actor, battle.selectedSkillId)) {
        e.preventDefault();
        battleRenderer.previewUid = null;
        battle.executePlayerAction(actor);
        lastBattleHudKey = '';
        renderBattleHud();
      } else if (battleRenderer.previewUid && canActorUseSkill(actor, battle.selectedSkillId)) {
        const previewTarget = battle.allUnits.find(u => u.uid === battleRenderer.previewUid && u.hp > 0);
        const validTargets = battle.getValidTargets(actor, battle.selectedSkillId);
        if (previewTarget && validTargets.includes(previewTarget)) {
          e.preventDefault();
          battleRenderer.previewUid = null;
          battle.executePlayerAction(previewTarget);
          lastBattleHudKey = '';
          renderBattleHud();
        }
      }
    }
  }
});

window.addEventListener('keyup', (e) => {
  keys[e.key] = false;
});

// === MAIN LOOP ===
function resizeCanvas() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const rect = canvas.getBoundingClientRect();
  const cw = Math.max(300, Math.round(rect.width));
  const ch = Math.max(220, Math.round(rect.height));
  lastCanvasW = cw;
  lastCanvasH = ch;
  if (canvas.width !== cw * dpr || canvas.height !== ch * dpr) {
    canvas.width = cw * dpr;
    canvas.height = ch * dpr;
  }
  return { cw, ch, dpr };
}

function frame(now) {
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;
  animTime += dt;

  if (toastTimer > 0) {
    toastTimer -= dt;
    if (toastTimer <= 0) toastEl.classList.add('hidden');
  }

  const { cw, ch, dpr } = resizeCanvas();
  ctx.save();
  ctx.scale(dpr, dpr);

  if (mode === 'world') {
    const moveMeta = updateWorld(dt);
    const displayTarget = moveQueue.length ? moveQueue[moveQueue.length - 1] : moveTarget;
    worldRenderer.render(ctx, state, cw, ch, animTime, displayTarget, nearbyAction?.label || null, moveMeta);
  } else if (mode === 'battle' && battle) {
    battle.update(dt);
    if (battle.phase !== 'player_pick') {
      battleRenderer.previewUid = null;
    }
    renderBattleHud();
    battleRenderer.render(ctx, battle, cw, ch, animTime);
  }

  ctx.restore();
  requestAnimationFrame(frame);
}

// Initial boot
renderTopBar();
renderWorldControls();
requestAnimationFrame(frame);
