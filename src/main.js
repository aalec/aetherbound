import { CHAR_BY_ID } from './data/characters.js';
import { ELEMENTS } from './data/elements.js';
import { EQUIPMENT, MATERIALS } from './data/items.js';
import { QUESTS } from './data/quests.js';
import { SKILLS } from './data/skills.js';
import { CHESTS, ENEMY_SQUADS, MATERIAL_NODES, PROPS, TOWN, WORLD_H, WORLD_W } from './data/world.js';
import { BattleEngine } from './engine/battle.js';
import { BattleRenderer } from './engine/battleRenderer.js';
import { sfx } from './engine/sfx.js';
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

const worldRenderer = new WorldRenderer();
const battleRenderer = new BattleRenderer();

const keys = {};
let moveTarget = null;
let nearbyAction = null; // { type: 'town' | 'enemy', ref, label }
let lastTime = performance.now();
let animTime = 0;
let toastTimer = 0;

function showToast(msg, color = '#38bdf8') {
  toastEl.textContent = msg;
  toastEl.style.borderColor = color;
  toastEl.style.color = color;
  toastEl.classList.remove('hidden');
  toastTimer = 3.2;
}

const modals = new ModalManager(
  modalRoot,
  () => state,
  () => renderTopBar(),
  showToast
);

// === WORLD COLLISION HELPERS ===
const RIVER = PROPS.find(p => p.type === 'river');
const BRIDGES = PROPS.filter(p => p.type === 'bridge');

function canStandAt(x, y) {
  if (x < 24 || x > WORLD_W - 24 || y < 24 || y > WORLD_H - 24) return false;
  if (RIVER && x >= RIVER.x - 10 && x <= RIVER.x + RIVER.w + 10) {
    const onBridge = BRIDGES.some(b => x >= b.x - 6 && x <= b.x + b.w + 6 && y >= b.y + 8 && y <= b.y + b.h - 8);
    if (!onBridge) return false;
  }
  return true;
}

function dist(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

function startBattle(squadDef) {
  mode = 'battle';
  moveTarget = null;
  worldControls.classList.add('hidden');
  battleHud.classList.remove('hidden');

  battle = new BattleEngine(state, squadDef, (summary) => {
    renderBattleHud();
    setTimeout(() => {
      modals.openBattleSummary(summary, () => {
        if (!summary.won) {
          state.player.x = TOWN.gateX + 45;
          state.player.y = TOWN.gateY;
          saveState(state);
        }
        mode = 'world';
        battle = null;
        battleHud.classList.add('hidden');
        worldControls.classList.remove('hidden');
        renderTopBar();
      });
    }, 450);
  });
  renderTopBar();
  renderBattleHud();
}

// === TOP BAR & WORLD CONTROLS ===
function countReadyQuests() {
  return QUESTS.filter(q => getQuestProgress(state, q).ready).length;
}

function renderTopBar() {
  const biome = worldRenderer.getBiomeAt(state.player.x, state.player.y);
  const readyQ = countReadyQuests();
  const g = computeGlobalBonuses(state);
  const activeParty = [...state.party.front, ...state.party.back];
  const avgLv = Math.round(activeParty.reduce((s, id) => s + state.roster[id].level, 0) / Math.max(1, activeParty.length));

  hudTop.innerHTML = `
    <div class="top-left">
      <span class="brand-title">AETHERBOUND</span>
      <span class="zone-pill">${mode === 'battle' ? `5v5 · ${battle?.squadDef.name || ''}` : biome.name}</span>
      <span class="gold-pill">${state.gold}g</span>
      <span class="muted xs hide-sm">Avg Lv.${avgLv}</span>
    </div>
    <div class="top-actions">
      ${mode === 'world' ? `
        <button class="nav-btn" id="btnSquad">Squad &amp; Builds</button>
        <button class="nav-btn ${readyQ > 0 ? 'pulse-btn' : ''}" id="btnTown">
          Town / Quests ${readyQ > 0 ? `<span class="notif-dot">${readyQ}</span>` : ''}
        </button>
        <button class="nav-btn" id="btnGlobals">Globals (${g.sources.length})</button>
      ` : `
        <button class="nav-btn" id="btnRetreat">Retreat</button>
      `}
      <button class="nav-btn" id="btnGuide">?</button>
      <button class="nav-btn" id="btnMute">${sfx.muted ? '🔇' : '🔊'}</button>
    </div>
  `;

  const bind = (id, fn) => {
    const el = document.getElementById(id);
    if (el) el.onclick = () => { sfx.tap(); fn(); };
  };
  bind('btnSquad', () => modals.openSquad());
  bind('btnTown', () => {
    // Allow quick Town entry / fast travel from anywhere for snappy testing!
    if (dist(state.player.x, state.player.y, TOWN.x, TOWN.y) > TOWN.radius + 90) {
      state.player.x = TOWN.gateX + 40;
      state.player.y = TOWN.gateY;
      moveTarget = null;
      saveState(state);
      showToast('Fast-traveled to Hearthhaven Town!', '#38bdf8');
    }
    modals.openTown(readyQ > 0 ? 'quests' : 'inn');
  });
  bind('btnGlobals', () => modals.openGlobals());
  bind('btnGuide', () => modals.openGuide());
  bind('btnMute', () => {
    sfx.muted = !sfx.muted;
    renderTopBar();
  });
  bind('btnRetreat', () => {
    if (mode === 'battle') {
      mode = 'world';
      battle = null;
      state.player.x = TOWN.gateX + 45;
      state.player.y = TOWN.gateY;
      battleHud.classList.add('hidden');
      worldControls.classList.remove('hidden');
      showToast('Retreated to Hearthhaven Town.', '#f59e0b');
      renderTopBar();
    }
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
          const el = ELEMENTS[def.element];
          const isFront = state.party.front.includes(id);
          return `<button class="mini-card" data-open-char="${id}">
            <div class="row-between">
              <span><span class="dot" style="background:${el.color}"></span><strong>${def.name}</strong></span>
              <span class="xs muted">T${inst.tier} Lv.${inst.level}</span>
            </div>
            <div class="mini-hp"><div style="width:${Math.round(inst.hpPct * 100)}%;background:${el.color}"></div></div>
            <div class="xs muted">${isFront ? 'Front' : 'Back'} · ${el.name}</div>
          </button>`;
        }).join('')}
      </div>
      <div class="world-action-slot">
        ${nearbyAction
          ? `<button class="btn-primary" id="btnContextAction">${nearbyAction.label}</button>`
          : `<span class="xs muted">Tap map or WASD to explore · Walk into squads to battle · No tall grass!</span>`}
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
    modals.openEncounterPreview(nearbyAction.ref, (sq) => startBattle(sq));
  }
}

// === BATTLE HUD ===
let lastBattleHudKey = '';
function renderBattleHud() {
  if (mode !== 'battle' || !battle) return;
  const actor = battle.activeUnit;
  const isPlayerTurn = battle.phase === 'player_pick' && actor && actor.side === 'ally';
  const selSk = battle.selectedSkillId ? SKILLS[battle.selectedSkillId] : null;
  const key = `${battle.phase}|${actor?.uid}|${battle.selectedSkillId}|${battle.focus}|${battle.turnCount}|${battle.log[0] || ''}`;
  if (key === lastBattleHudKey) return;
  lastBattleHudKey = key;

  const autoCastable = isPlayerTurn && selSk && (selSk.targetType === 'self' || selSk.targetType === 'ally_all' || selSk.targetType === 'enemy_all');

  battleHud.innerHTML = `
    <div class="bhud-top">
      <div class="bhud-actor">
        ${actor ? `
          <span class="dot" style="background:${ELEMENTS[actor.element]?.color || '#fff'}"></span>
          <strong>${actor.name}</strong>
          <span class="xs muted">${actor.side === 'ally' ? `Lv.${actor.level} T${actor.tier} (${actor.row.toUpperCase()}) · ${actor.passive?.name || ''}` : 'Enemy Turn…'}</span>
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
      ${autoCastable
        ? `<button class="btn-primary btn-sm" id="btnCastNow">Cast ${selSk.name} Now</button>`
        : isPlayerTurn && selSk
          ? `<span class="xs" style="color:#facc15">Tap a highlighted ${selSk.targetType.startsWith('ally') ? 'ally' : 'enemy'} above to cast ${selSk.name}</span>`
          : ''}
    </div>

    <div class="battle-skill-grid">
      ${isPlayerTurn ? actor.skills.map((sid, idx) => {
        const sk = SKILLS[sid];
        if (!sk) return '';
        const canAfford = sk.cost <= battle.focus;
        const selected = battle.selectedSkillId === sid;
        const el = ELEMENTS[sk.element] || ELEMENTS.aether;
        return `
          <button class="bskill-btn ${selected ? 'selected' : ''}" data-bskill="${sid}" ${canAfford ? '' : 'disabled'}>
            <div class="row-between">
              <strong><span class="hotkey">${idx + 1}</span>${sk.name}</strong>
              <span class="cost-tag" style="border-color:${el.color}66;color:${el.color}">${sk.cost === 0 ? '+1 FOC' : `${sk.cost} FOC`}</span>
            </div>
            <div class="xs muted">${sk.desc}</div>
          </button>
        `;
      }).join('') : `<div class="waiting-banner xs muted">Resolving turn…</div>`}
    </div>
  `;

  battleHud.querySelectorAll('[data-bskill]').forEach(btn => {
    btn.onclick = () => {
      const sid = btn.dataset.bskill;
      const sk = SKILLS[sid];
      // Second tap on self/ally_all/enemy_all immediately casts!
      if (battle.selectedSkillId === sid && (sk.targetType === 'self' || sk.targetType === 'ally_all' || sk.targetType === 'enemy_all')) {
        battle.executePlayerAction(battle.activeUnit);
      } else {
        battle.selectSkill(sid);
      }
      lastBattleHudKey = '';
      renderBattleHud();
    };
  });

  const btnCastNow = document.getElementById('btnCastNow');
  if (btnCastNow) {
    btnCastNow.onclick = () => {
      battle.executePlayerAction(battle.activeUnit);
      lastBattleHudKey = '';
      renderBattleHud();
    };
  }
}

// === WORLD UPDATE ===
let lastNearbyKey = '';
function updateWorld(dt) {
  if (modals.isOpen()) return;

  const g = computeGlobalBonuses(state);
  const speed = 230 * (1 + (g.moveSpeedPct || 0));
  let vx = 0;
  let vy = 0;

  if (keys['ArrowUp'] || keys['w'] || keys['W']) vy -= 1;
  if (keys['ArrowDown'] || keys['s'] || keys['S']) vy += 1;
  if (keys['ArrowLeft'] || keys['a'] || keys['A']) vx -= 1;
  if (keys['ArrowRight'] || keys['d'] || keys['D']) vx += 1;

  if (vx !== 0 || vy !== 0) {
    moveTarget = null;
    const len = Math.hypot(vx, vy);
    vx /= len;
    vy /= len;
  } else if (moveTarget) {
    const dx = moveTarget.x - state.player.x;
    const dy = moveTarget.y - state.player.y;
    const d = Math.hypot(dx, dy);
    if (d < 8) {
      moveTarget = null;
    } else {
      vx = dx / d;
      vy = dy / d;
    }
  }

  if (vx !== 0 || vy !== 0) {
    if (Math.abs(vx) > 0.1) state.player.facing = vx > 0 ? 1 : -1;
    const nx = state.player.x + vx * speed * dt;
    const ny = state.player.y + vy * speed * dt;
    if (canStandAt(nx, state.player.y)) state.player.x = nx;
    if (canStandAt(state.player.x, ny)) state.player.y = ny;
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
      if (d < 36) {
        moveTarget = null;
        modals.openEncounterPreview(sq, (chosen) => startBattle(chosen));
        return;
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
}

// === CANVAS POINTER & KEYBOARD INPUT ===
function getCanvasLocalCoords(e) {
  const rect = canvas.getBoundingClientRect();
  const cx = (e.touches ? e.touches[0].clientX : e.clientX) - rect.left;
  const cy = (e.touches ? e.touches[0].clientY : e.clientY) - rect.top;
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
      modals.openTown(countReadyQuests() > 0 ? 'quests' : 'inn');
      return;
    }
    // Check if player tapped directly on a visible enemy squad nearby
    for (const sq of ENEMY_SQUADS) {
      if (state.cooldownEnemies[sq.id]) continue;
      if (dist(wp.x, wp.y, sq.x, sq.y) < 50 && dist(state.player.x, state.player.y, sq.x, sq.y) < 160) {
        modals.openEncounterPreview(sq, (chosen) => startBattle(chosen));
        return;
      }
    }
    moveTarget = {
      x: Math.max(24, Math.min(WORLD_W - 24, wp.x)),
      y: Math.max(24, Math.min(WORLD_H - 24, wp.y)),
    };
  } else if (mode === 'battle' && battle && battle.phase === 'player_pick') {
    const lx = (cx / w) * 1120;
    const ly = (cy / h) * 580;
    const sk = SKILLS[battle.selectedSkillId];
    if (sk && (sk.targetType === 'self' || sk.targetType === 'ally_all' || sk.targetType === 'enemy_all')) {
      battle.executePlayerAction(battle.activeUnit);
      lastBattleHudKey = '';
      renderBattleHud();
      return;
    }
    const uid = battleRenderer.hitTest(lx, ly);
    if (uid) {
      const target = battle.allUnits.find(u => u.uid === uid);
      if (target && battle.executePlayerAction(target)) {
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
  if (mode !== 'battle' || !battle) return;
  const { cx, cy, w, h } = getCanvasLocalCoords(e);
  const lx = (cx / w) * 1120;
  const ly = (cy / h) * 580;
  battleRenderer.hoveredUid = battleRenderer.hitTest(lx, ly);
});

window.addEventListener('keydown', (e) => {
  keys[e.key] = true;
  if (e.key === 'Escape' && modals.isOpen()) {
    modals.close();
    return;
  }
  if (modals.isOpen()) return;

  if (mode === 'world') {
    if (e.key === ' ' || e.key === 'Enter' || e.key === 'e' || e.key === 'E') {
      if (nearbyAction) {
        e.preventDefault();
        triggerNearbyAction();
      }
    }
  } else if (mode === 'battle' && battle && battle.phase === 'player_pick') {
    const idx = Number(e.key) - 1;
    if (idx >= 0 && idx < battle.activeUnit.skills.length) {
      const sid = battle.activeUnit.skills[idx];
      if (battle.selectSkill(sid)) {
        lastBattleHudKey = '';
        renderBattleHud();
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

  if (mode === 'world') {
    updateWorld(dt);
    ctx.scale(dpr, dpr);
    worldRenderer.render(ctx, state, cw, ch, animTime, moveTarget, nearbyAction?.label || null);
  } else if (mode === 'battle' && battle) {
    battle.update(dt);
    renderBattleHud();
    ctx.scale((cw * dpr) / 1120, (ch * dpr) / 580);
    battleRenderer.render(ctx, battle, 1120, 580, animTime);
  }

  ctx.restore();
  requestAnimationFrame(frame);
}

// Initial boot
renderTopBar();
renderWorldControls();
requestAnimationFrame(frame);
