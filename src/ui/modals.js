import { CHARACTERS, CHAR_BY_ID } from '../data/characters.js';
import { CORE_ELEMENTS, ELEMENTS, getElementMultiplier } from '../data/elements.js';
import { EQUIPMENT, MATERIALS, TOWN_UPGRADES, TOME_PRICES } from '../data/items.js';
import { QUESTS } from '../data/quests.js';
import { SKILLS, TOME_SHOP_IDS } from '../data/skills.js';
import { renderCharacterAvatarDataUrl } from '../engine/sprites.js';
import {
  CURRENCIES,
  CURRENCY_ORDER,
  buyEquipment,
  buyMaterial,
  buyTome,
  buyTownUpgrade,
  canAfford,
  canRankUp,
  claimQuest,
  computeCharacterStats,
  computeGlobalBonuses,
  equipItemOnChar,
  getActivePartyIds,
  getAvailableSkillsForChar,
  getEquippedOwner,
  getQuestProgress,
  getShopCost,
  isMaterialUnlockedInShop,
  missingCostReason,
  performRankUp,
  restAtTown,
  saveState,
  xpNeededForLevel,
} from '../engine/state.js';
import { sfx } from '../engine/sfx.js';

const avatarCache = new Map();

const PARTY_MAX = { front: 2, back: 3 };
const GEAR_SLOTS = [
  { id: 'weapon', label: 'Weapon', plural: 'Weapons' },
  { id: 'armor', label: 'Armor', plural: 'Armor' },
  { id: 'accessory', label: 'Accessory', plural: 'Accessories' },
];

function svgIcon(body) {
  return `<svg class="ui-icon" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;
}

const ICONS = {
  sword: svgIcon('<path d="M14.5 17.5 3 6V3h3l11.5 11.5"/><path d="M13 19l6-6"/><path d="M16 16l4 4"/><path d="M19 21l2-2"/>'),
  shield: svgIcon('<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>'),
  scroll: svgIcon('<path d="M8 21h12a2 2 0 0 0 2-2v-2H10v2a2 2 0 1 1-4 0V5a2 2 0 1 0-4 0v3h4"/><path d="M19 17V5a2 2 0 0 0-2-2H4"/><path d="M10 8h6"/><path d="M10 12h6"/>'),
  bed: svgIcon('<path d="M2 18v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5"/><path d="M2 15h20"/><path d="M4 11V7a1 1 0 0 1 1-1h5a1 1 0 0 1 1 1v4"/><path d="M2 18v2"/><path d="M22 18v2"/>'),
  tome: svgIcon('<path d="M2 4h6a4 4 0 0 1 4 4v12a3 3 0 0 0-3-3H2z"/><path d="M22 4h-6a4 4 0 0 0-4 4v12a3 3 0 0 1 3-3h7z"/>'),
  crystal: svgIcon('<polygon points="12 2 19 9 12 22 5 9 12 2"/><path d="M5 9h14"/>'),
  town: svgIcon('<path d="M3 21h18"/><path d="M5 21V9"/><path d="M19 21V9"/><path d="M9 21v-6h6v6"/><path d="M2 9l10-6 10 6z"/>'),
  target: svgIcon('<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="3"/>'),
  lock: svgIcon('<rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>'),
  heart: svgIcon('<path d="M19 14c1.5-1.5 3-3.4 3-5.6A5.4 5.4 0 0 0 16.5 3c-1.8 0-3.3.9-4.5 2.2C10.8 3.9 9.3 3 7.5 3A5.4 5.4 0 0 0 2 8.4c0 2.2 1.5 4.1 3 5.6l7 7z"/>'),
  close: svgIcon('<path d="M18 6 6 18"/><path d="m6 6 12 12"/>'),
  up: svgIcon('<path d="m6 15 6-6 6 6"/>'),
  users: svgIcon('<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>'),
  sliders: svgIcon('<line x1="4" y1="21" x2="4" y2="14"/><line x1="4" y1="10" x2="4" y2="3"/><line x1="12" y1="21" x2="12" y2="12"/><line x1="12" y1="8" x2="12" y2="3"/><line x1="20" y1="21" x2="20" y2="16"/><line x1="20" y1="12" x2="20" y2="3"/><line x1="2" y1="14" x2="6" y2="14"/><line x1="10" y1="8" x2="14" y2="8"/><line x1="18" y1="16" x2="22" y2="16"/>'),
  grip: '<svg class="ui-icon grip-icon" width="12" height="14" viewBox="0 0 12 14" fill="currentColor" aria-hidden="true"><circle cx="3.5" cy="3" r="1.25"/><circle cx="8.5" cy="3" r="1.25"/><circle cx="3.5" cy="7" r="1.25"/><circle cx="8.5" cy="7" r="1.25"/><circle cx="3.5" cy="11" r="1.25"/><circle cx="8.5" cy="11" r="1.25"/></svg>',
};

const CLOSE_BUTTON = `<button class="btn-close" id="modalClose" aria-label="Close">${ICONS.close}</button>`;

function pct(val) {
  return `${Math.round((val || 0) * 100)}%`;
}

function plural(n, word) {
  return `${n} ${word}${n === 1 ? '' : 's'}`;
}

function listNames(names) {
  if (names.length < 2) return names.join('');
  return `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;
}

function hpBarColor(hpPct) {
  const p = hpPct ?? 1;
  if (p > 0.5) return '#22c55e';
  if (p > 0.25) return '#f59e0b';
  return '#ef4444';
}

function hpPercent(inst) {
  return Math.max(0, Math.min(100, Math.round((inst.hpPct ?? 1) * 100)));
}

function hpBar(inst) {
  return `<div class="mini-hp"><div style="width:${hpPercent(inst)}%;background:${hpBarColor(inst.hpPct)}"></div></div>`;
}

function elBadge(elId) {
  const el = ELEMENTS[elId] || ELEMENTS.aether;
  return `<span class="el-badge" style="background:${el.bg};color:${el.color}">${el.name}</span>`;
}

function elDot(elId) {
  const el = ELEMENTS[elId] || ELEMENTS.aether;
  return `<span class="el-dot" style="background:${el.color}" title="${el.name}"></span>`;
}

function skillTags(sk, heroElement = null) {
  return `
    ${sk.element === heroElement ? '<span class="affinity-tag" title="Matches this hero\'s element">+15%</span>' : ''}
    ${sk.cooldown > 0 ? `<span class="cost-tag cd-tag">CD ${sk.cooldown}t</span>` : ''}
    <span class="cost-tag ${sk.cost === 0 ? 'free' : ''}">${sk.cost === 0 ? '+1 FOC' : `${sk.cost} FOC`}</span>
  `;
}

function currencyChip(key, amount, opts = {}) {
  const c = CURRENCIES[key];
  if (!c) return '';
  const cls = opts.dim ? `cur-val cur-${key} is-short` : `cur-val cur-${key}`;
  const label = opts.full ? `${amount} ${c.name}` : `${amount}${c.short}`;
  return `<span class="${cls}" title="${c.name} (${c.source})"><span class="cur-dot"></span>${label}</span>`;
}

function costHtml(cost, state = null) {
  return CURRENCY_ORDER
    .filter(k => (cost?.[k] || 0) > 0)
    .map(k => currencyChip(k, cost[k], { dim: state ? (state[k] || 0) < cost[k] : false }))
    .join('');
}

function costAriaLabel(cost) {
  return CURRENCY_ORDER
    .filter(k => (cost?.[k] || 0) > 0)
    .map(k => `${cost[k]} ${CURRENCIES[k].name}`)
    .join(', ');
}

function walletHtml(state) {
  return CURRENCY_ORDER
    .map(k => currencyChip(k, state[k] || 0))
    .join('');
}

function rewardChips(rewards = {}, mats = {}) {
  const curChips = CURRENCY_ORDER
    .filter(k => (rewards?.[k] || 0) > 0)
    .map(k => `<span class="reward">${currencyChip(k, rewards[k], { full: true })}</span>`)
    .join('');
  const matChips = Object.entries(mats || {}).map(([m, q]) => `
    <span class="reward"><span class="dot" style="background:${MATERIALS[m]?.color || '#fff'}"></span>${q} ${MATERIALS[m]?.name || m}</span>
  `).join('');
  return `${curChips}${matChips}`;
}

function gearStats(eq) {
  return eq ? eq.desc.split('. ')[0].replace(/\.$/, '') : '';
}

function inferShapeForElement(element) {
  if (element === 'earth') return 'bulwark';
  if (element === 'wind') return 'winged';
  if (element === 'fire') return 'flame';
  if (element === 'prism') return 'prism';
  if (element === 'aether') return 'aether';
  return 'mystic';
}

function getCachedAvatar(unitDef, tier = 1, size = 64, opts = null) {
  if (!unitDef) return '';
  const shape = unitDef.shape || inferShapeForElement(unitDef.element);
  const key = `${unitDef.id || unitDef.name}_${unitDef.side || 'ally'}_${unitDef.isBoss ? 'boss' : 'std'}_${unitDef.name || ''}_${unitDef.element}_${shape}_${tier}_${size}_${opts?.silhouette ? 'sil' : 'full'}`;
  if (avatarCache.has(key)) return avatarCache.get(key);
  let url = '';
  try {
    if (typeof renderCharacterAvatarDataUrl === 'function') {
      url = renderCharacterAvatarDataUrl({ ...unitDef, shape }, tier, size, opts || undefined) || '';
    }
  } catch {
    url = '';
  }
  if (url) avatarCache.set(key, url);
  return url;
}

const AVATAR_CLASS = { 26: 'avatar-xs', 36: 'avatar-sm', 44: 'avatar-md', 56: 'avatar-lg' };

function renderAvatar(unitDef, tier = 1, size = 36, opts = null) {
  const el = ELEMENTS[unitDef?.element] || ELEMENTS.aether;
  const url = getCachedAvatar(unitDef, tier, size * 2, opts);
  if (url) {
    return `<img class="avatar-thumb ${AVATAR_CLASS[size]}" src="${url}" alt="" width="${size}" height="${size}" />`;
  }
  const initial = (unitDef?.name || '?').slice(0, 1).toUpperCase();
  return `<span class="avatar-thumb ${AVATAR_CLASS[size]}" style="background:${el.bg};color:${el.color}">${initial}</span>`;
}

/** The one or two core elements that hit this squad hardest. */
function bestElementsAgainst(units = []) {
  return CORE_ELEMENTS.map(el => {
    let weak = 0;
    let resisted = 0;
    for (const u of units) {
      const m = getElementMultiplier(el, u.element);
      if (m > 1) weak += 1;
      else if (m < 1) resisted += 1;
    }
    return { el, weak, score: weak * 2 - resisted };
  }).filter(x => x.weak > 0)
    .sort((a, b) => b.score - a.score || b.weak - a.weak)
    .slice(0, 2)
    .map(x => x.el);
}

function hasZeroFocusSkill(skillIds) {
  return skillIds.some(id => id && SKILLS[id] && SKILLS[id].cost === 0 && !SKILLS[id].cooldown);
}

function readyQuests(state) {
  return QUESTS.filter(q => getQuestProgress(state, q).ready);
}

function buttonSelector(el) {
  if (el.id) return `#${CSS.escape(el.id)}`;
  const attr = [...el.attributes].find(a => a.name.startsWith('data-'));
  return attr ? `[${attr.name}="${CSS.escape(attr.value)}"]` : null;
}

export class ModalManager {
  constructor(rootEl, getState, onStateChanged, toast) {
    this.root = rootEl;
    this.getState = getState;
    this.onStateChanged = onStateChanged;
    this.toast = toast;
    this.activeModal = null;
    this.mountedView = null;
    this.selectedCharId = 'bram';
    this.squadTab = 'formation'; // 'formation' | 'build'
    this.townTab = 'quests'; // 'quests' | 'gear' | 'tomes' | 'mats' | 'upgrades' | 'inn'
    this.questOrder = null;
    this.pickingSkillSlot = null;
    this.onDismissCallback = null;
    this._dragCleanup = null;
    this._lastTileTap = { id: null, at: 0 };

    if (this.root) {
      this.root.addEventListener('click', (e) => {
        if (e.target === this.root && this.activeModal && this.activeModal !== 'summary') {
          sfx.tap();
          this.close();
        }
      });
      // Escape backs out of the skill picker before it closes the whole window
      window.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && this.activeModal === 'squad' && this.pickingSkillSlot !== null) {
          e.stopPropagation();
          this.pickingSkillSlot = null;
          this.render();
        }
      }, true);
    }
  }

  _clearActiveDrag() {
    if (typeof this._dragCleanup === 'function') {
      this._dragCleanup();
      this._dragCleanup = null;
    }
  }

  close() {
    this._clearActiveDrag();
    const dismiss = this.onDismissCallback;
    this.activeModal = null;
    this.mountedView = null;
    this.pickingSkillSlot = null;
    this.onDismissCallback = null;
    this.root.classList.add('hidden');
    this.root.innerHTML = '';
    if (typeof dismiss === 'function') dismiss();
    this.onStateChanged();
  }

  isOpen() {
    return !!this.activeModal;
  }

  openSquad(charId, onDismiss = null) {
    if (charId) {
      this.selectedCharId = charId;
      this.squadTab = 'build';
    } else {
      this.squadTab = 'formation';
    }
    this.activeModal = 'squad';
    this.pickingSkillSlot = null;
    this.onDismissCallback = onDismiss;
    this.render();
  }

  openTown(tab = 'quests', onDismiss = null) {
    this.townTab = tab;
    this.questOrder = null;
    this.activeModal = 'town';
    this.onDismissCallback = onDismiss;
    this.render();
  }

  openGlobals(onDismiss = null) {
    this.activeModal = 'globals';
    this.onDismissCallback = onDismiss;
    this.render();
  }

  openGuide(onDismiss = null) {
    this.activeModal = 'guide';
    this.onDismissCallback = onDismiss;
    this.render();
  }

  openEncounterPreview(squadDef, onFight, onDismiss = null) {
    this.activeModal = 'encounter';
    this.previewSquad = squadDef;
    this.onFightCallback = onFight;
    this.onDismissCallback = onDismiss;
    this.render();
  }

  openBattleSummary(summary, onContinue) {
    this.activeModal = 'summary';
    this.battleSummary = summary;
    this.onSummaryContinue = onContinue;
    this.onDismissCallback = null;
    this.render();
  }

  render() {
    this._clearActiveDrag();
    if (!this.activeModal) {
      this.mountedView = null;
      this.root.classList.add('hidden');
      this.root.innerHTML = '';
      return;
    }
    this.root.classList.remove('hidden');

    if (this.activeModal === 'squad') this.renderSquadModal();
    else if (this.activeModal === 'town') this.renderTownModal();
    else if (this.activeModal === 'globals') this.renderGlobalsModal();
    else if (this.activeModal === 'guide') this.renderGuideModal();
    else if (this.activeModal === 'encounter') this.renderEncounterModal();
    else if (this.activeModal === 'summary') this.renderSummaryModal();
  }

  /**
   * Swaps in new markup. Re-rendering the same view keeps every [data-scroll]
   * position and the focused button, and skips the fade, so a click never makes
   * the window jump or flash.
   */
  mount(html) {
    this._clearActiveDrag();
    const sameView = this.mountedView === this.activeModal;
    const scroll = {};
    let focusSel = null;
    if (sameView) {
      this.root.querySelectorAll('[data-scroll]').forEach(el => {
        scroll[el.dataset.scroll] = [el.scrollTop, el.scrollLeft];
      });
      const active = document.activeElement;
      if (active?.tagName === 'BUTTON' && this.root.contains(active)) focusSel = buttonSelector(active);
    }

    this.root.classList.toggle('is-entering', !sameView);
    this.root.innerHTML = html;
    this.mountedView = this.activeModal;

    this.root.querySelectorAll('[data-scroll]').forEach(el => {
      const pos = scroll[el.dataset.scroll];
      if (pos) [el.scrollTop, el.scrollLeft] = pos;
    });
    if (!sameView) this.root.querySelector('.roster-item.selected')?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    if (focusSel) this.root.querySelector(focusSel)?.focus({ preventScroll: true });

    this.on('#modalClose', () => this.close());
  }

  /** Binds a click handler to every match inside the modal. */
  on(selector, handler) {
    this.root.querySelectorAll(selector).forEach(el => {
      el.onclick = () => handler(el);
    });
  }

  // === SQUAD (TEAM SETUP + HERO BUILD) ===

  renderSquadModal() {
    const state = this.getState();
    const activeIds = getActivePartyIds(state);
    if (!state.roster[this.selectedCharId]?.unlocked) {
      this.selectedCharId = activeIds[0] || 'bram';
    }
    const ch = CHAR_BY_ID[this.selectedCharId];
    const inst = state.roster[ch.id];
    const unlocked = CHARACTERS.filter(c => state.roster[c.id]?.unlocked);
    const readyAscendCount = unlocked.filter(c => canRankUp(state, c.id).ok).length;

    const tabs = [
      { id: 'formation', icon: ICONS.users, label: 'Team Setup' },
      { id: 'build', icon: ICONS.sliders, label: 'Hero Build', badge: readyAscendCount },
    ];

    const bodyHtml = this.squadTab === 'formation'
      ? this.renderFormationBody(state, ch, inst, unlocked, activeIds)
      : this.renderBuildBody(state, ch, inst, unlocked, activeIds);

    this.mount(`
      <div class="modal-card wide tall" role="dialog" aria-modal="true" aria-label="Squad">
        <div class="modal-head">
          <div class="modal-title">
            <h2><span>Squad</span></h2>
            <div class="modal-sub">${activeIds.length}/5 active · ${unlocked.length} of ${CHARACTERS.length} heroes</div>
          </div>
          <div class="wallet-inline">${walletHtml(state)}</div>
          ${CLOSE_BUTTON}
        </div>

        <div class="tab-bar" role="tablist">
          ${tabs.map(t => `
            <button class="tab-btn ${this.squadTab === t.id ? 'active' : ''}" role="tab" aria-selected="${this.squadTab === t.id}" data-squad-tab="${t.id}">
              <span class="tab-ico">${t.icon}</span>
              <span>${t.label}</span>
              ${t.badge > 0 ? `<span class="notif-dot">${t.badge}</span>` : ''}
            </button>
          `).join('')}
        </div>

        ${bodyHtml}
      </div>
    `);

    this.on('[data-squad-tab]', (el) => {
      sfx.tap();
      this.squadTab = el.dataset.squadTab;
      this.pickingSkillSlot = null;
      this.render();
    });

    if (this.squadTab === 'formation') {
      this.wireFormationModal(state, ch);
    } else {
      this.wireSquadModal(state, ch, inst);
    }
  }

  renderFormationBody(state, selectedCh, selectedInst, unlocked, activeIds) {
    const leaderId = activeIds[0] || null;
    const bench = unlocked.filter(c => !activeIds.includes(c.id));
    const locked = CHARACTERS.filter(c => !state.roster[c.id]?.unlocked);
    const activeElements = [...new Set(activeIds.map(id => CHAR_BY_ID[id]?.element).filter(Boolean))];

    const heroTile = (c, zone, slotIdx = -1) => {
      const ci = state.roster[c.id];
      const isSelected = c.id === selectedCh.id;
      const isLeader = c.id === leaderId;
      const canUp = canRankUp(state, c.id).ok;
      return `
        <div class="formation-tile ${isSelected ? 'selected' : ''}"
             data-drag-char="${c.id}"
             data-src-zone="${zone}"
             data-src-idx="${slotIdx}"
             tabindex="0"
             role="button"
             aria-label="${c.name}, Lv.${ci.level}, Tier ${ci.tier}. Drag to reposition.">
          <span class="tile-grip" aria-hidden="true">${ICONS.grip}</span>
          ${renderAvatar(c, ci.tier, 36)}
          <div class="tile-info">
            <div class="tile-head">
              <strong>${c.name}</strong>${elDot(c.element)}
              ${isLeader ? '<span class="leader-tag" title="Leads on the open-world map">Lead</span>' : ''}
              ${canUp ? `<span class="ascend-mark" title="Ready to ascend">${ICONS.up}</span>` : ''}
            </div>
            <div class="tile-meta">
              <span>Lv.${ci.level} · T${ci.tier}</span>
              <span>${hpPercent(ci)}% HP</span>
            </div>
            ${hpBar(ci)}
          </div>
        </div>
      `;
    };

    const renderRowSlots = (zone, maxSlots, title, hint) => {
      const ids = state.party[zone];
      const slots = [];
      for (let i = 0; i < maxSlots; i++) {
        const cid = ids[i];
        const c = cid ? CHAR_BY_ID[cid] : null;
        slots.push(`
          <div class="formation-slot ${c ? 'occupied' : 'empty'}" data-drop-zone="${zone}" data-slot-idx="${i}">
            ${c ? heroTile(c, zone, i) : `<div class="slot-placeholder">Drop hero here</div>`}
          </div>
        `);
      }
      return `
        <div class="formation-col formation-col-${zone}">
          <div class="formation-col-head">
            <strong>${title}</strong>
            <span class="xs muted">${hint} · ${ids.length}/${maxSlots}</span>
          </div>
          <div class="formation-slots">${slots.join('')}</div>
        </div>
      `;
    };

    const selInFront = state.party.front.includes(selectedCh.id);
    const selInBack = state.party.back.includes(selectedCh.id);
    const selPosLabel = selInFront ? 'Front Row' : selInBack ? 'Back Row' : 'Bench';

    return `
      <div class="modal-body formation-body" data-scroll="formation">
        <div class="formation-toolbar">
          <span>Drag heroes to swap slots, reorder rows, or move off the bench.</span>
          <span class="coverage-row" title="Elements in your active squad">
            ${activeElements.map(el => elDot(el)).join('')}
          </span>
        </div>

        <div class="formation-board">
          ${renderRowSlots('back', PARTY_MAX.back, 'Back Row', 'Protected')}
          ${renderRowSlots('front', PARTY_MAX.front, 'Front Row', 'Takes melee hits')}
        </div>

        <div class="bench-section" data-drop-zone="bench" data-slot-idx="-1">
          <div class="formation-col-head">
            <strong>Bench</strong>
            <span class="xs muted">${bench.length} ready · Drop here to bench</span>
          </div>
          ${bench.length ? `
            <div class="bench-grid">
              ${bench.map((c, idx) => heroTile(c, 'bench', idx)).join('')}
            </div>
          ` : `
            <div class="bench-empty">
              ${unlocked.length <= 5
                ? 'All unlocked heroes are active. Complete Quests to recruit more heroes, or drag a hero here to bench them.'
                : 'No heroes on the bench. Drop an active hero here to bench them.'}
            </div>
          `}
        </div>

        ${locked.length ? `
          <div class="locked-section">
            <div class="formation-col-head">
              <strong>Locked Heroes</strong>
              <span class="xs muted">${locked.length} left to unlock</span>
            </div>
            <div class="locked-grid">
              ${locked.map(c => {
                const hint = (c.unlockHint || 'Quest reward').replace(/^Complete (Story Climax )?Quest: /, '').replace(/ \(.*\)$/, '');
                return `
                  <div class="locked-chip" title="Unlock: ${hint}">
                    ${renderAvatar(c, 1, 26, { silhouette: true })}
                    <div class="locked-chip-info">
                      <div class="tile-head"><strong>${c.name}</strong>${elDot(c.element)}</div>
                      <span class="unlock-hint">${hint}</span>
                    </div>
                  </div>
                `;
              }).join('')}
            </div>
          </div>
        ` : ''}
      </div>

      <div class="modal-foot formation-foot">
        <div class="selected-bar">
          ${renderAvatar(selectedCh, selectedInst.tier, 36)}
          <div class="selected-bar-info">
            <div class="tile-head"><strong>${selectedCh.name}</strong>${elBadge(selectedCh.element)}<span class="xs muted">${selPosLabel}</span></div>
            <div class="xs muted">Lv.${selectedInst.level} · Tier ${selectedInst.tier} · ${selectedCh.passive.name}</div>
          </div>
        </div>
        <div class="formation-foot-actions">
          <div class="seg" role="group" aria-label="Quick move ${selectedCh.name}">
            <button id="btnFormFront" class="${selInFront ? 'on' : ''}" aria-pressed="${selInFront}">Front</button>
            <button id="btnFormBack" class="${selInBack ? 'on' : ''}" aria-pressed="${selInBack}">Back</button>
            <button id="btnFormBench" class="${!selInFront && !selInBack ? 'on' : ''}" aria-pressed="${!selInFront && !selInBack}" ${activeIds.length <= 1 && (selInFront || selInBack) ? 'disabled' : ''}>Bench</button>
          </div>
          <button class="btn-primary btn-sm" id="btnEditSelectedBuild">Build &amp; Skills</button>
        </div>
      </div>
    `;
  }

  _applyFormationDrop(state, charId, targetZone, targetIdx) {
    if (!state.roster[charId]?.unlocked) return false;
    const fIdx = state.party.front.indexOf(charId);
    const bIdx = state.party.back.indexOf(charId);
    const srcZone = fIdx !== -1 ? 'front' : bIdx !== -1 ? 'back' : 'bench';
    const srcIdx = fIdx !== -1 ? fIdx : bIdx !== -1 ? bIdx : -1;

    if (targetZone === 'bench') {
      if (srcZone === 'bench') return false;
      const activeCount = state.party.front.length + state.party.back.length;
      if (activeCount <= 1) {
        this.toast('Keep at least 1 hero in your active squad', '#f59e0b');
        return false;
      }
      state.party[srcZone] = state.party[srcZone].filter(id => id !== charId);
    } else if (targetZone === 'front' || targetZone === 'back') {
      const targetRow = state.party[targetZone];
      const occupant = targetIdx >= 0 && targetIdx < targetRow.length ? targetRow[targetIdx] : null;
      if (occupant === charId) return false;

      if (srcZone === targetZone) {
        if (occupant) {
          targetRow[srcIdx] = occupant;
          targetRow[targetIdx] = charId;
        } else {
          // Move to end of same row
          targetRow.splice(srcIdx, 1);
          targetRow.push(charId);
        }
      } else if (srcZone === 'front' || srcZone === 'back') {
        if (occupant) {
          // Exact slot-for-slot swap across Front & Back
          targetRow[targetIdx] = charId;
          state.party[srcZone][srcIdx] = occupant;
        } else if (targetRow.length < PARTY_MAX[targetZone]) {
          state.party[srcZone].splice(srcIdx, 1);
          targetRow.push(charId);
        }
      } else {
        // Dragging from Bench into Front/Back
        if (occupant) {
          targetRow[targetIdx] = charId;
        } else if (targetRow.length < PARTY_MAX[targetZone]) {
          targetRow.push(charId);
        }
      }
    } else {
      return false;
    }

    saveState(state);
    this.selectedCharId = charId;
    sfx.tap();
    this.onStateChanged();
    this.render();
    return true;
  }

  wireFormationModal(state, ch) {
    const moveToRow = (targetRow) => {
      if (state.party[targetRow].includes(ch.id)) return;
      const otherRow = targetRow === 'front' ? 'back' : 'front';
      state.party[otherRow] = state.party[otherRow].filter(id => id !== ch.id);
      if (state.party[targetRow].length >= PARTY_MAX[targetRow]) {
        const displaced = state.party[targetRow].pop();
        if (state.party[otherRow].length < PARTY_MAX[otherRow]) state.party[otherRow].push(displaced);
      }
      state.party[targetRow].push(ch.id);
      saveState(state);
      sfx.tap();
      this.onStateChanged();
      this.render();
    };

    this.on('#btnFormFront', () => moveToRow('front'));
    this.on('#btnFormBack', () => moveToRow('back'));
    this.on('#btnFormBench', () => this._applyFormationDrop(state, ch.id, 'bench', -1));
    this.on('#btnEditSelectedBuild', () => {
      sfx.tap();
      this.squadTab = 'build';
      this.pickingSkillSlot = null;
      this.render();
    });

    // Pointer-Events Drag-and-Drop (works seamlessly on desktop mouse & iOS/Android touch!)
    const tiles = this.root.querySelectorAll('[data-drag-char]');
    const findDropTarget = (x, y) => {
      const slots = this.root.querySelectorAll('.formation-slot[data-drop-zone]');
      for (const el of slots) {
        const r = el.getBoundingClientRect();
        if (x >= r.left && x <= r.right && y >= r.top && y <= r.bottom) return el;
      }
      const bench = this.root.querySelector('.bench-section[data-drop-zone="bench"]');
      if (bench) {
        const r = bench.getBoundingClientRect();
        if (x >= r.left && x <= r.right && y >= r.top && y <= r.bottom) return bench;
      }
      return null;
    };

    tiles.forEach(tile => {
      tile.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          sfx.tap();
          this.selectedCharId = tile.dataset.dragChar;
          this.render();
        }
      });

      tile.addEventListener('pointerdown', (e) => {
        if (e.button !== 0) return;
        const charId = tile.dataset.dragChar;
        const startX = e.clientX;
        const startY = e.clientY;
        const rect = tile.getBoundingClientRect();
        const offsetX = startX - rect.left;
        const offsetY = startY - rect.top;

        let dragging = false;
        let ghost = null;
        let hoveredTarget = null;

        const clearHighlight = () => {
          if (hoveredTarget) {
            hoveredTarget.classList.remove('is-drop-target');
            hoveredTarget = null;
          }
        };

        const cleanup = () => {
          window.removeEventListener('pointermove', onMove);
          window.removeEventListener('pointerup', onUp);
          window.removeEventListener('pointercancel', onCancel);
          clearHighlight();
          tile.classList.remove('is-dragging');
          document.body.classList.remove('is-dragging-hero');
          if (ghost && ghost.parentNode) ghost.parentNode.removeChild(ghost);
          ghost = null;
          if (this._dragCleanup === cleanup) this._dragCleanup = null;
        };

        const onMove = (ev) => {
          const dx = ev.clientX - startX;
          const dy = ev.clientY - startY;
          if (!dragging && Math.hypot(dx, dy) > 6) {
            dragging = true;
            sfx.tap();
            tile.classList.add('is-dragging');
            document.body.classList.add('is-dragging-hero');
            ghost = tile.cloneNode(true);
            ghost.classList.remove('is-dragging');
            ghost.classList.add('drag-ghost');
            ghost.style.width = `${rect.width}px`;
            ghost.style.height = `${rect.height}px`;
            ghost.style.transform = `translate3d(${ev.clientX - offsetX}px, ${ev.clientY - offsetY}px, 0)`;
            document.body.appendChild(ghost);
          }
          if (!dragging) return;
          ev.preventDefault();
          if (ghost) {
            ghost.style.transform = `translate3d(${ev.clientX - offsetX}px, ${ev.clientY - offsetY}px, 0)`;
          }
          const target = findDropTarget(ev.clientX, ev.clientY);
          if (target !== hoveredTarget) {
            clearHighlight();
            hoveredTarget = target;
            if (hoveredTarget) hoveredTarget.classList.add('is-drop-target');
          }
        };

        const onUp = (ev) => {
          const wasDragging = dragging;
          const target = wasDragging ? findDropTarget(ev.clientX, ev.clientY) : null;
          cleanup();

          if (wasDragging) {
            if (target) {
              const tZone = target.dataset.dropZone;
              const tIdx = Number(target.dataset.slotIdx);
              this._applyFormationDrop(state, charId, tZone, tIdx);
            }
            return;
          }

          // Clean tap: select hero, or double-tap to jump straight into Hero Build
          const now = Date.now();
          const isDoubleTap = this._lastTileTap.id === charId && (now - this._lastTileTap.at) < 340;
          this._lastTileTap = { id: charId, at: now };
          sfx.tap();
          this.selectedCharId = charId;
          if (isDoubleTap) {
            this.squadTab = 'build';
            this.pickingSkillSlot = null;
          }
          this.render();
        };

        const onCancel = () => cleanup();

        this._clearActiveDrag();
        this._dragCleanup = cleanup;
        window.addEventListener('pointermove', onMove, { passive: false });
        window.addEventListener('pointerup', onUp);
        window.addEventListener('pointercancel', onCancel);
      });
    });
  }

  renderBuildBody(state, ch, inst, unlocked, activeIds) {
    const stats = computeCharacterStats(state, ch.id);
    const xpNext = xpNeededForLevel(inst.level);
    const inFront = state.party.front.includes(ch.id);
    const inBack = state.party.back.includes(ch.id);

    // Stat bars compare against the best hero on the roster
    const caps = { maxHp: 180, atk: 42, def: 30, spd: 38 };
    for (const c of unlocked) {
      const s = computeCharacterStats(state, c.id);
      for (const k of Object.keys(caps)) caps[k] = Math.max(caps[k], s[k]);
    }
    const statBar = (label, key) => `
      <div>
        <div class="stat-head"><span>${label}</span><strong>${stats[key]}</strong></div>
        <div class="stat-track"><div style="width:${Math.round((stats[key] / caps[key]) * 100)}%"></div></div>
      </div>
    `;

    const rosterItem = (c) => {
      const ci = state.roster[c.id];
      if (!ci.unlocked) {
        const hint = (c.unlockHint || 'Quest reward').replace(/^Complete (Story Climax )?Quest: /, '').replace(/ \(.*\)$/, '');
        return `
          <div class="roster-item locked" title="Unlock: ${hint}">
            ${renderAvatar(c, 1, 36, { silhouette: true })}
            <div class="roster-info">
              <div class="roster-name"><strong>${c.name}</strong>${elDot(c.element)}</div>
              <div class="unlock-hint">${hint}</div>
            </div>
          </div>
        `;
      }
      return `
        <button class="roster-item ${c.id === ch.id ? 'selected' : ''}" data-select-char="${c.id}">
          ${renderAvatar(c, ci.tier, 36)}
          <div class="roster-info">
            <div class="roster-name">
              <strong>${c.name}</strong>${elDot(c.element)}
              ${canRankUp(state, c.id).ok ? `<span class="ascend-mark" title="Ready to ascend">${ICONS.up}</span>` : ''}
              <span class="roster-sub">Lv.${ci.level}</span>
            </div>
            ${hpBar(ci)}
          </div>
        </button>
      `;
    };
    const rosterGroup = (label, count, chars) => chars.length ? `
      <div class="roster-group">
        <div class="roster-label"><span>${label}</span><span>${count}</span></div>
        <div class="roster-items">${chars.map(rosterItem).join('')}</div>
      </div>
    ` : '';
    const bench = unlocked.filter(c => !activeIds.includes(c.id));
    const locked = CHARACTERS.filter(c => !state.roster[c.id]?.unlocked);

    const skillSlot = (idx) => {
      const sk = SKILLS[inst.equippedSkills[idx]];
      if (!sk) return `<div class="slot-wrap"><button class="skill-slot empty" data-slot-idx="${idx}">Add skill</button></div>`;
      return `
        <div class="slot-wrap">
          <button class="skill-slot" data-slot-idx="${idx}" title="${sk.desc}">
            <div class="skill-line">${elDot(sk.element)}<strong>${sk.name}</strong>${skillTags(sk, ch.element)}</div>
            <p>${sk.desc}</p>
          </button>
          <button class="slot-clear" data-unequip-idx="${idx}" aria-label="Remove ${sk.name}">${ICONS.close}</button>
        </div>
      `;
    };

    const gearField = ({ id, label }) => {
      const items = state.ownedEquipment.filter(o => EQUIPMENT[o.equipId]?.slot === id);
      const worn = items.find(o => o.uid === inst.equip[id]);
      const wornStats = worn ? gearStats(EQUIPMENT[worn.equipId]) : '';
      return `
        <label class="gear-field">
          <span>${label}</span>
          <select data-eq-slot="${id}">
            <option value="">None</option>
            ${items.map(o => {
              const eq = EQUIPMENT[o.equipId];
              const owner = getEquippedOwner(state, o.uid);
              const heldBy = owner && owner !== ch.id ? ` (${CHAR_BY_ID[owner]?.name})` : '';
              const effect = o === worn ? '' : `, ${gearStats(eq)}`;
              return `<option value="${o.uid}" ${o === worn ? 'selected' : ''}>${eq.name}${effect}${heldBy}</option>`;
            }).join('')}
          </select>
          <span class="gear-stats" title="${wornStats}">${wornStats}</span>
        </label>
      `;
    };

    return `
      <div class="squad-layout">
        <div class="roster-list" data-scroll="roster">
          ${rosterGroup('Front', `${state.party.front.length}/${PARTY_MAX.front}`, state.party.front.map(id => CHAR_BY_ID[id]))}
          ${rosterGroup('Back', `${state.party.back.length}/${PARTY_MAX.back}`, state.party.back.map(id => CHAR_BY_ID[id]))}
          ${rosterGroup('Bench', bench.length, bench)}
          ${rosterGroup('Locked', locked.length, locked)}
        </div>

        <div class="detail-wrap">
          <div class="detail-col" data-scroll="detail">
            <div class="hero-head">
              ${renderAvatar(ch, inst.tier, 56)}
              <div class="hero-id">
                <div class="hero-name"><strong>${ch.name}</strong>${elBadge(ch.element)}</div>
                <div class="hero-xp">
                  <span>Lv.${inst.level}, Tier ${inst.tier}</span>
                  <div class="prog-bar"><div class="prog-fill" style="width:${Math.min(100, Math.round((inst.xp / xpNext) * 100))}%"></div></div>
                  <span>${inst.xp}/${xpNext} XP</span>
                </div>
              </div>
              <div class="seg" role="group" aria-label="Position">
                <button id="btnMoveFront" class="${inFront ? 'on' : ''}" aria-pressed="${inFront}">Front</button>
                <button id="btnMoveBack" class="${inBack ? 'on' : ''}" aria-pressed="${inBack}">Back</button>
                <button id="btnBench" class="${!inFront && !inBack ? 'on' : ''}" aria-pressed="${!inFront && !inBack}" ${activeIds.length <= 1 && (inFront || inBack) ? 'disabled' : ''}>Bench</button>
              </div>
            </div>

            <div class="stat-row">
              ${statBar('HP', 'maxHp')}
              ${statBar('ATK', 'atk')}
              ${statBar('DEF', 'def')}
              ${statBar('SPD', 'spd')}
            </div>
            <div class="stat-extra">
              <span>Crit ${pct(stats.crit)}</span>
              <span>Healing +${pct(stats.healPct)}</span>
              <span>Shields +${pct(stats.shieldPct)}</span>
            </div>

            <div class="trait-row">
              <div class="trait"><strong>${ch.passive.name}</strong><p>${ch.passive.desc}</p></div>
              <div class="trait"><strong>Global bonus</strong><p>${ch.globalLabel.replace(' per Rank-Up', ' per tier')}</p></div>
            </div>

            ${this.ascendRow(state, ch, inst)}

            <div class="section-lbl">Skills</div>
            <div class="skill-slots">${[0, 1, 2, 3].map(skillSlot).join('')}</div>

            <div class="section-lbl">Gear</div>
            <div class="gear-row">${GEAR_SLOTS.map(gearField).join('')}</div>
          </div>
          ${this.skillPicker(state, ch, inst)}
        </div>
      </div>
    `;
  }

  ascendRow(state, ch, inst) {
    if (inst.tier >= 5) {
      return `<div class="ascend-row"><div><strong>Tier 5</strong><div class="reqs">Highest tier reached</div></div></div>`;
    }
    const check = canRankUp(state, ch.id);
    const { minLevel, cost, mats } = check.cost;
    const req = (met, html) => `<span class="${met ? 'met' : ''}">${html}</span>`;
    return `
      <div class="ascend-row">
        <div>
          <strong>Ascend to Tier ${inst.tier + 1}</strong>
          <div class="reqs">
            ${req(inst.level >= minLevel, `Lv.${minLevel}`)}
            ${CURRENCY_ORDER.filter(k => (cost?.[k] || 0) > 0).map(k => {
              const need = cost[k];
              const have = state[k] || 0;
              return req(have >= need, currencyChip(k, need, { dim: have < need }));
            }).join('')}
            ${Object.entries(mats).map(([m, q]) => {
              const have = state.materials[m] || 0;
              return req(have >= q, `${Math.min(have, q)}/${q} ${MATERIALS[m]?.name || m}`);
            }).join('')}
          </div>
        </div>
        <button class="btn-primary" id="btnRankUp" ${check.ok ? '' : `disabled title="${check.reason}"`}>Ascend</button>
      </div>
    `;
  }

  skillPicker(state, ch, inst) {
    if (this.pickingSkillSlot === null) return '';
    const current = SKILLS[inst.equippedSkills[this.pickingSkillSlot]];
    return `
      <div class="skill-picker">
        <div class="picker-head">
          <strong>${current ? `Replace ${current.name}` : 'Add a skill'}</strong>
          <button class="btn-ghost btn-sm" id="closeSkillPicker">Cancel</button>
        </div>
        <div class="picker-list" data-scroll="picker">
          ${getAvailableSkillsForChar(state, ch.id).map(sk => {
            const isCurrent = sk === current;
            const equipped = inst.equippedSkills.includes(sk.id);
            return `
              <button class="picker-item ${isCurrent ? 'current' : ''}" data-pick-skill="${sk.id}">
                <div class="skill-line">
                  ${elDot(sk.element)}<strong>${sk.name}</strong>
                  ${equipped ? '<span class="affinity-tag">Equipped</span>' : ''}
                  ${skillTags(sk, equipped ? null : ch.element)}
                </div>
                <p>${sk.desc}</p>
              </button>
            `;
          }).join('')}
        </div>
      </div>
    `;
  }

  wireSquadModal(state, ch, inst) {
    this.on('[data-select-char]', (el) => {
      sfx.tap();
      this.selectedCharId = el.dataset.selectChar;
      this.pickingSkillSlot = null;
      this.render();
    });

    const moveToRow = (targetRow) => {
      if (state.party[targetRow].includes(ch.id)) return;
      const otherRow = targetRow === 'front' ? 'back' : 'front';
      state.party[otherRow] = state.party[otherRow].filter(id => id !== ch.id);
      if (state.party[targetRow].length >= PARTY_MAX[targetRow]) {
        const displaced = state.party[targetRow].pop();
        if (state.party[otherRow].length < PARTY_MAX[otherRow]) state.party[otherRow].push(displaced);
      }
      state.party[targetRow].push(ch.id);
      saveState(state);
      sfx.tap();
      this.onStateChanged();
      this.render();
    };
    this.on('#btnMoveFront', () => moveToRow('front'));
    this.on('#btnMoveBack', () => moveToRow('back'));
    this.on('#btnBench', () => {
      const active = getActivePartyIds(state);
      if (!active.includes(ch.id) || active.length <= 1) return;
      state.party.front = state.party.front.filter(id => id !== ch.id);
      state.party.back = state.party.back.filter(id => id !== ch.id);
      saveState(state);
      sfx.tap();
      this.onStateChanged();
      this.render();
    });

    this.on('#btnRankUp', () => {
      const res = performRankUp(state, ch.id);
      if (!res.ok) return;
      sfx.rankUp();
      this.toast(`${ch.name} reached Tier ${res.newTier}`, '#eab308');
      this.onStateChanged();
      this.render();
    });

    // Every hero keeps at least one permanent (no cooldown) 0-Focus skill
    const setSkills = (next) => {
      sfx.tap();
      if (!hasZeroFocusSkill(next)) {
        this.toast('Keep at least one +1 FOC skill with no cooldown', '#f59e0b');
        return;
      }
      inst.equippedSkills = next;
      saveState(state);
      this.pickingSkillSlot = null;
      this.render();
    };

    this.on('[data-unequip-idx]', (el) => {
      const idx = Number(el.dataset.unequipIdx);
      setSkills(inst.equippedSkills.filter((id, i) => id && i !== idx));
    });

    this.on('[data-slot-idx]', (el) => {
      sfx.tap();
      this.pickingSkillSlot = Number(el.dataset.slotIdx);
      this.render();
    });

    this.on('#closeSkillPicker', () => {
      sfx.tap();
      this.pickingSkillSlot = null;
      this.render();
    });

    this.on('[data-pick-skill]', (el) => {
      const skId = el.dataset.pickSkill;
      const idx = this.pickingSkillSlot;
      const next = [...inst.equippedSkills];
      const existingIdx = next.indexOf(skId);
      if (existingIdx !== -1 && existingIdx !== idx) {
        // Already equipped elsewhere: swap the two slots
        const prev = next[idx];
        next[idx] = skId;
        if (prev) next[existingIdx] = prev;
        else next.splice(existingIdx, 1);
      } else {
        next[idx] = skId;
      }
      setSkills(next.filter(Boolean));
    });

    this.root.querySelectorAll('[data-eq-slot]').forEach(sel => {
      sel.onchange = () => {
        equipItemOnChar(state, ch.id, sel.dataset.eqSlot, sel.value || null);
        sfx.tap();
        this.render();
      };
    });
  }

  // === TOWN ===

  renderTownModal() {
    const state = this.getState();
    const discount = computeGlobalBonuses(state).shopDiscountPct;
    const wounded = Object.values(state.roster).filter(r => r.unlocked && (r.hpPct ?? 1) < 0.999).length;

    const tabs = [
      { id: 'quests', icon: ICONS.scroll, label: 'Quests', badge: readyQuests(state).length },
      { id: 'gear', icon: ICONS.sword, label: 'Gear' },
      { id: 'tomes', icon: ICONS.tome, label: 'Tomes' },
      { id: 'mats', icon: ICONS.crystal, label: 'Materials' },
      { id: 'upgrades', icon: ICONS.town, label: 'Upgrades' },
      { id: 'inn', icon: ICONS.bed, label: 'Rest' },
    ];
    const tabBody = {
      quests: () => this.townQuests(state),
      gear: () => this.townGear(state),
      tomes: () => this.townTomes(state),
      mats: () => this.townMaterials(state),
      upgrades: () => this.townUpgrades(state),
      inn: () => this.townRest(state),
    }[this.townTab];

    this.mount(`
      <div class="modal-card wide tall" role="dialog" aria-modal="true" aria-label="Hearthhaven">
        <div class="modal-head">
          <div class="modal-title">
            <h2><span>Hearthhaven</span></h2>
            <div class="modal-sub modal-sub-wallet">
              ${walletHtml(state)}
              <span class="wallet-note">${discount > 0 ? `${pct(discount)} off · ` : ''}Non-transferable</span>
            </div>
          </div>
          <span class="xs hide-sm ${wounded ? 'wounded-text' : 'muted'}">${wounded ? `${wounded} wounded` : 'Full HP'}</span>
          <button class="${wounded ? 'btn-primary' : 'btn-ghost'}" id="btnRestTown" title="Heals everyone. Enemies, Bronze caches, and materials return.">Rest &amp; Heal</button>
          ${CLOSE_BUTTON}
        </div>

        <div class="tab-bar" role="tablist">
          ${tabs.map(t => `
            <button class="tab-btn ${this.townTab === t.id ? 'active' : ''}" role="tab" aria-selected="${this.townTab === t.id}" data-town-tab="${t.id}">
              <span class="tab-ico">${t.icon}</span>
              <span>${t.label}</span>
              ${t.badge > 0 ? `<span class="notif-dot">${t.badge}</span>` : ''}
            </button>
          `).join('')}
        </div>

        <div class="modal-body stack" data-scroll="town-${this.townTab}">${tabBody ? tabBody() : ''}</div>
      </div>
    `);

    this.wireTownModal(state);
  }

  townQuests(state) {
    // Order is fixed while the window is open, so claiming never shuffles the list
    if (!this.questOrder) {
      const rank = (q) => {
        const p = getQuestProgress(state, q);
        return p.ready ? 0 : p.completed ? 2 : 1;
      };
      this.questOrder = [...QUESTS].sort((a, b) => rank(a) - rank(b));
    }
    const doneCount = QUESTS.filter(q => state.completedQuests[q.id]).length;

    return `
      <div class="town-toolbar">
        <span>${doneCount} of ${QUESTS.length} complete · Quests &amp; Bosses are your source of Gold.</span>
        ${readyQuests(state).length ? '<button class="btn-gold btn-sm" id="btnClaimAll">Claim All</button>' : ''}
      </div>
      <div class="row-list">
        ${this.questOrder.map(q => {
          const p = getQuestProgress(state, q);
          const { mats, unlockChar, tome } = q.rewards;
          const hero = CHAR_BY_ID[unlockChar];
          let side = `
            <span class="xs muted">${p.current}/${p.target}</span>
            <div class="prog-bar"><div class="prog-fill" style="width:${Math.round((p.current / Math.max(1, p.target)) * 100)}%"></div></div>
          `;
          if (p.completed) side = '<span class="xs">Done</span>';
          else if (p.ready) side = `<button class="btn-gold btn-sm" data-claim-quest="${q.id}">Claim</button>`;
          return `
            <div class="list-card ${p.completed ? 'done' : p.ready ? 'ready' : ''}">
              <div class="list-main">
                <strong>${q.title.replace(/\s*\[.*\]$/, '')}</strong> <span class="tier-mini">${q.tierHint}</span>
                <p>${q.desc}</p>
                <div class="reward-row">
                  ${hero ? `<span class="reward">${renderAvatar(hero, 1, 26)}${hero.name} joins</span>` : ''}
                  ${rewardChips(q.rewards, mats)}
                  ${tome ? `<span class="reward">${ICONS.tome}${SKILLS[tome]?.name || tome}</span>` : ''}
                </div>
              </div>
              <div class="list-side quest-side">${side}</div>
            </div>
          `;
        }).join('')}
      </div>
    `;
  }

  townGear(state) {
    return GEAR_SLOTS.map(slot => `
      <div class="section-lbl">${slot.plural}</div>
      <div class="shop-grid">
        ${Object.values(EQUIPMENT).filter(eq => eq.slot === slot.id).map(eq => {
          const cost = getShopCost(state, eq.cost);
          const affordable = canAfford(state, cost);
          const owned = state.ownedEquipment.filter(o => o.equipId === eq.id).length;
          return `
            <div class="shop-card">
              <strong class="shop-name">${eq.name}</strong>
              <p>${eq.desc}</p>
              <div class="shop-foot">
                <span>${owned ? `Owned ${owned}` : ''}</span>
                <button class="btn-buy btn-sm" data-buy-eq="${eq.id}" aria-label="Buy ${eq.name} for ${costAriaLabel(cost)}" title="${affordable ? '' : missingCostReason(state, cost)}" ${affordable ? '' : 'disabled'}>${costHtml(cost, state)}</button>
              </div>
            </div>
          `;
        }).join('')}
      </div>
    `).join('');
  }

  townTomes(state) {
    return `
      <div class="town-toolbar"><span>Any hero can equip an owned tome.</span></div>
      <div class="shop-grid">
        ${TOME_SHOP_IDS.filter(sid => SKILLS[sid]).map(sid => {
          const sk = SKILLS[sid];
          const cost = getShopCost(state, TOME_PRICES[sid]);
          const affordable = canAfford(state, cost);
          return `
            <div class="shop-card">
              <div class="skill-line">${elDot(sk.element)}<strong>${sk.name}</strong>${skillTags(sk)}</div>
              <p>${sk.desc}</p>
              <div class="shop-foot">
                <span>${ELEMENTS[sk.element]?.name || ''}</span>
                ${state.ownedTomes.includes(sid)
                  ? '<span>Owned</span>'
                  : `<button class="btn-buy btn-sm" data-buy-tome="${sid}" aria-label="Buy ${sk.name} for ${costAriaLabel(cost)}" title="${affordable ? '' : missingCostReason(state, cost)}" ${affordable ? '' : 'disabled'}>${costHtml(cost, state)}</button>`}
              </div>
            </div>
          `;
        }).join('')}
      </div>
    `;
  }

  townMaterials(state) {
    return `
      <div class="town-toolbar"><span>Core ores cost Bronze · Rare essence costs Silver &amp; Gold.</span></div>
      <div class="shop-grid">
        ${Object.values(MATERIALS).map(m => {
          const cost = getShopCost(state, m.cost);
          const affordable = canAfford(state, cost);
          const lock = isMaterialUnlockedInShop(state, m.id);
          return `
            <div class="shop-card">
              <strong class="shop-name"><span class="dot" style="background:${m.color}"></span>${m.name}</strong>
              <p>${m.desc}</p>
              <div class="shop-foot">
                ${lock.unlocked
                  ? `<span>Have ${state.materials[m.id] || 0}</span>
                     <button class="btn-buy btn-sm" data-buy-mat="${m.id}" aria-label="Buy ${m.name} for ${costAriaLabel(cost)}" title="${affordable ? '' : missingCostReason(state, cost)}" ${affordable ? '' : 'disabled'}>${costHtml(cost, state)}</button>`
                  : `<span class="lock-note">${ICONS.lock}<span>${lock.reason.replace('Complete Quest: ', 'Quest: ').replace(/\s*\[.*\]$/, '')}</span></span>`}
              </div>
            </div>
          `;
        }).join('')}
      </div>
    `;
  }

  townUpgrades(state) {
    return `
      <div class="town-toolbar"><span>Permanent roster upgrades require Bronze (map), Silver (battles), and Gold (quests &amp; bosses).</span></div>
      <div class="row-list">
        ${TOWN_UPGRADES.map(u => {
          const built = state.townUpgrades.includes(u.id);
          const locked = u.requires && !state.townUpgrades.includes(u.requires);
          const cost = getShopCost(state, u.cost);
          const affordable = canAfford(state, cost);
          let side = `<button class="btn-buy btn-sm" data-buy-upg="${u.id}" aria-label="Build ${u.name} for ${costAriaLabel(cost)}" title="${affordable ? '' : missingCostReason(state, cost)}" ${affordable ? '' : 'disabled'}>${costHtml(cost, state)}</button>`;
          if (built) side = '<span class="xs">Built</span>';
          else if (locked) side = `<span class="lock-note">${ICONS.lock}<span>Locked</span></span>`;
          const required = TOWN_UPGRADES.find(x => x.id === u.requires)?.name;
          return `
            <div class="list-card ${built ? 'done' : ''}">
              <div class="list-main">
                <strong>${u.name}</strong>
                <p>${u.desc}${!built && locked ? ` Needs ${required}.` : ''}</p>
              </div>
              <div class="list-side list-side-cost">${side}</div>
            </div>
          `;
        }).join('')}
      </div>
    `;
  }

  townRest(state) {
    const squads = Object.values(state.cooldownEnemies || {}).filter(Boolean).length;
    const nodes = Object.values(state.gatheredNodes || {}).filter(Boolean).length;
    const caches = Object.values(state.collectedBronze || {}).filter(Boolean).length;
    const returning = [
      squads && plural(squads, 'enemy squad'),
      nodes && plural(nodes, 'material node'),
      caches && plural(caches, 'Bronze cache'),
    ].filter(Boolean);
    const active = getActivePartyIds(state);
    const bench = CHARACTERS.filter(c => state.roster[c.id]?.unlocked && !active.includes(c.id)).map(c => c.id);
    const card = (id) => {
      const inst = state.roster[id];
      return `
        <div class="hero-hp">
          ${renderAvatar(CHAR_BY_ID[id], inst.tier, 36)}
          <div>
            <div class="row-between"><strong>${CHAR_BY_ID[id].name}</strong><span class="xs muted">${hpPercent(inst)}%</span></div>
            ${hpBar(inst)}
          </div>
        </div>
      `;
    };
    return `
      <div class="town-toolbar">
        <span>${returning.length ? `Resting also brings back ${listNames(returning)}.` : 'Resting is free and heals everyone.'}</span>
      </div>
      <div class="rest-grid">${[...active, ...bench].map(card).join('')}</div>
    `;
  }

  wireTownModal(state) {
    this.on('[data-town-tab]', (el) => {
      sfx.tap();
      this.townTab = el.dataset.townTab;
      this.questOrder = null;
      this.render();
    });

    this.on('#btnRestTown', () => {
      restAtTown(state);
      sfx.heal();
      this.toast('Everyone healed. Enemies, Bronze caches, and materials are back.', '#4ade80');
      this.onStateChanged();
      this.render();
    });

    const claim = (questIds) => {
      const claimed = questIds.map(id => claimQuest(state, id)).filter(Boolean);
      if (!claimed.length) return;
      sfx.rankUp();
      const joined = claimed.map(r => r.unlockedChar).filter(Boolean);
      const what = claimed.length === 1 ? claimed[0].quest.title.replace(/\s*\[.*\]$/, '') : `${claimed.length} quests`;
      this.toast(`${what} complete${joined.length ? `. ${listNames(joined)} joined` : ''}`, '#eab308');
      this.onStateChanged();
      this.render();
    };
    this.on('[data-claim-quest]', (el) => claim([el.dataset.claimQuest]));
    this.on('#btnClaimAll', () => claim(readyQuests(state).map(q => q.id)));

    const purchase = (res, sound, message) => {
      if (!res.ok) {
        if (res.reason) this.toast(res.reason, '#f59e0b');
        return;
      }
      sound();
      if (message) this.toast(message, '#38bdf8');
      this.onStateChanged();
      this.render();
    };
    this.on('[data-buy-eq]', ({ dataset: { buyEq } }) =>
      purchase(buyEquipment(state, buyEq), () => sfx.pickup(), `Bought ${EQUIPMENT[buyEq].name}`));
    this.on('[data-buy-tome]', ({ dataset: { buyTome: id } }) =>
      purchase(buyTome(state, id), () => sfx.pickup(), `Bought ${SKILLS[id].name}. Equip it in Squad`));
    this.on('[data-buy-mat]', ({ dataset: { buyMat } }) =>
      purchase(buyMaterial(state, buyMat), () => sfx.pickup()));
    this.on('[data-buy-upg]', ({ dataset: { buyUpg } }) =>
      purchase(buyTownUpgrade(state, buyUpg), () => sfx.rankUp(), `${TOWN_UPGRADES.find(u => u.id === buyUpg).name} built`));
  }

  // === GLOBAL BONUSES ===

  renderGlobalsModal() {
    const g = computeGlobalBonuses(this.getState());
    const bonuses = [
      ['HP', g.hpPct], ['ATK', g.atkPct], ['DEF', g.defPct],
      ['SPD', g.spdPct], ['Shields', g.shieldPct], ['Healing', g.healPct],
      ['Reactions', g.reactionPct], ['Weakness', g.weakPct], ['XP', g.xpPct],
      ['Drops', g.dropPct], ['Move speed', g.moveSpeedPct], ['Shop prices', g.shopDiscountPct, '-'],
    ];
    this.mount(`
      <div class="modal-card" role="dialog" aria-modal="true" aria-label="Global bonuses">
        <div class="modal-head">
          <div class="modal-title">
            <h2><span>Global bonuses</span></h2>
            <div class="modal-sub">Always on, for the whole roster</div>
          </div>
          ${CLOSE_BUTTON}
        </div>
        <div class="modal-body" data-scroll="globals">
          <div class="bonus-grid">
            ${bonuses.map(([label, val, sign = '+']) => `
              <div class="${val ? '' : 'zero'}"><span>${label}</span><strong>${val ? sign : ''}${pct(val)}</strong></div>
            `).join('')}
          </div>
          <div class="section-lbl">Sources</div>
          ${g.sources.length ? `
            <div class="row-list">
              ${g.sources.map(s => `
                <div class="list-card">
                  <div class="list-main">
                    <strong>${s.name}</strong>
                    <p>${s.desc.replace(' per Rank-Up', ' per tier')}${s.ranks > 1 ? `, ${s.ranks} tiers` : ''}</p>
                  </div>
                  ${elBadge(s.element)}
                </div>
              `).join('')}
            </div>
          ` : '<p class="empty-note">Ascend a hero to Tier 2 or build a town upgrade to earn your first bonus.</p>'}
        </div>
      </div>
    `);
  }

  // === GUIDE ===

  renderGuideModal() {
    this.mount(`
      <div class="modal-card" role="dialog" aria-modal="true" aria-label="Guide">
        <div class="modal-head">
          <div class="modal-title"><h2><span>Guide</span></h2></div>
          ${CLOSE_BUTTON}
        </div>
        <div class="modal-body" data-scroll="guide">
          <dl class="guide-list">
            <dt>Moving</dt>
            <dd>Tap the map or use <kbd>WASD</kbd>. Walk over Bronze caches, material nodes, and chests to collect them.</dd>
            <dt>Team Setup</dt>
            <dd>Open Squad to drag and drop heroes between Front Row, Back Row, and Bench. Double-tap a hero to edit their build.</dd>
            <dt>Currencies</dt>
            <dd>Three non-transferable coins: <strong>Bronze (B)</strong> from map caches, chests, and battles; <strong>Silver (S)</strong> from battles; <strong>Gold (G)</strong> from quests and boss fights. Major upgrades require all three.</dd>
            <dt>Shortcuts</dt>
            <dd><kbd>P</kbd> Squad, <kbd>T</kbd> Town, <kbd>G</kbd> Global bonuses, <kbd>A</kbd> Auto-Battle, <kbd>S</kbd> Speed, <kbd>Esc</kbd> Close</dd>
            <dt>Battle</dt>
            <dd>Pick a skill, then tap a target to cast. Melee skills must hit the front row while anyone there is standing.</dd>
            <dt>Focus</dt>
            <dd>Skills marked +1 FOC build Focus for the whole team. Stronger skills spend it.</dd>
            <dt>Elements</dt>
            <dd>Water beats Fire, Fire beats Wind, Wind beats Earth, Earth beats Water. Weakness hits deal 1.5× and resisted hits 0.75×. Aether is neutral. Prism deals and takes 1.5×.</dd>
            <dt>Affinity</dt>
            <dd>A skill that matches its hero's element is 15% stronger.</dd>
            <dt>Reactions</dt>
            <dd>Elemental hits can prime a target. Hit a primed target with a different element to set off a reaction.</dd>
            <dt>Bosses</dt>
            <dd>Interrupt a charging boss with its weakness or a reaction. Prism bosses need a reaction.</dd>
            <dt>XP &amp; Tiers</dt>
            <dd>Heroes earn XP from damage, tanking, healing, and tactics. Ascend at levels 6, 14, 22, and 32 to raise stats and global bonuses.</dd>
          </dl>
        </div>
        <div class="modal-foot">
          <button class="btn-danger btn-sm" id="btnResetSave">Reset save</button>
        </div>
      </div>
    `);
    this.on('#btnResetSave', () => {
      if (confirm('Erase all progress and start over?')) {
        localStorage.removeItem('aetherbound_proto_v1');
        location.reload();
      }
    });
  }

  // === ENCOUNTER ===

  encounterHint(units) {
    const boss = units.find(u => u.isBoss);
    const best = bestElementsAgainst(units);
    const parts = [best.length
      ? `<span>Weak to</span>${best.map(elBadge).join('')}`
      : '<span>No elemental weakness</span>'];
    if (boss) {
      parts.push(`<span class="muted">${['prism', 'aether'].includes(boss.element)
        ? 'Use a reaction to stop its charge'
        : 'Weakness hits and reactions stop its charge'}</span>`);
    }
    return parts.join('');
  }

  renderEncounterModal() {
    const state = this.getState();
    const sq = this.previewSquad;
    const enemyCard = (u) => `
      <div class="enemy">
        ${renderAvatar({
          ...u,
          id: `enemy_${u.name}`,
          name: u.name,
          side: 'enemy',
          isBoss: !!u.isBoss,
          shape: u.shape || inferShapeForElement(u.element),
        }, sq.tier || 1, 36)}
        <div>
          <div class="row-between"><strong>${u.name}</strong>${elBadge(u.element)}</div>
          <div class="enemy-stats">HP ${u.hp}, ATK ${u.atk}, SPD ${u.spd}</div>
        </div>
      </div>
    `;
    const row = (label, units) => `
      <div>
        <div class="section-lbl">${label}</div>
        ${units.length ? units.map(enemyCard).join('') : '<p class="empty-note">Empty</p>'}
      </div>
    `;

    this.mount(`
      <div class="modal-card mid" role="dialog" aria-modal="true" aria-label="${sq.name}">
        <div class="modal-head">
          <div class="modal-title">
            <h2><span>${sq.name}</span>${sq.boss ? '<span class="boss-tag">Boss</span>' : sq.elite ? '<span class="boss-tag">Elite</span>' : ''}</h2>
            <div class="modal-sub">Lv.${sq.level}, Tier ${sq.tier}</div>
          </div>
          ${CLOSE_BUTTON}
        </div>
        <div class="modal-body" data-scroll="encounter">
          <div class="enc-hint">${this.encounterHint(sq.units)}</div>
          <div class="enc-rows">
            ${row('Front', sq.units.filter(u => u.row === 'front'))}
            ${row('Back', sq.units.filter(u => u.row !== 'front'))}
          </div>
          <div class="section-lbl">Your squad</div>
          <div class="enc-squad">
            ${getActivePartyIds(state).map(id => `
              <div class="enc-ally">
                ${renderAvatar(CHAR_BY_ID[id], state.roster[id].tier, 36)}
                <div>
                  <div class="enc-ally-name">${CHAR_BY_ID[id].name} <span class="tier-mini">Lv.${state.roster[id].level}</span></div>
                  ${hpBar(state.roster[id])}
                </div>
              </div>
            `).join('')}
          </div>
          <div class="section-lbl">Rewards</div>
          <div class="reward-row enc-rewards">${rewardChips(sq, sq.mats)}</div>
        </div>
        <div class="modal-foot">
          <button class="btn-ghost" id="btnSwapSquad">Team Setup</button>
          <button class="btn-primary" id="btnStartBattle">Fight</button>
        </div>
      </div>
    `);

    this.on('#btnSwapSquad', () => {
      sfx.tap();
      // Closing the squad window returns here, ready to fight
      const { onFightCallback, onDismissCallback } = this;
      this.openSquad(null, () => this.openEncounterPreview(sq, onFightCallback, onDismissCallback));
    });
    this.on('#btnStartBattle', () => {
      sfx.tap();
      const fn = this.onFightCallback;
      this.onDismissCallback = null;
      this.close();
      if (fn) fn(sq);
    });
  }

  // === BATTLE SUMMARY ===

  renderSummaryModal() {
    const state = this.getState();
    const s = this.battleSummary;
    const readyId = s.xpReports.find(r => canRankUp(state, r.charId).ok)?.charId;
    const statChip = (icon, label, val) =>
      `<span class="${val > 0 ? '' : 'zero'}" title="${label}">${icon}<span class="word">${label}</span> ${val}</span>`;
    const battleCurrencies = {
      bronze: s.bronzeEarned || 0,
      silver: s.silverEarned || 0,
      gold: s.goldEarned || 0,
    };

    this.mount(`
      <div class="modal-card mid" role="dialog" aria-modal="true" aria-label="${s.won ? 'Victory' : 'Defeat'}">
        <div class="modal-head">
          <div class="modal-title">
            <h2><span class="${s.won ? 'won-text' : 'lost-text'}">${s.won ? 'Victory' : 'Defeat'}</span></h2>
            <div class="modal-sub">${s.won ? s.squadName : 'Back in Hearthhaven, fully healed'}</div>
          </div>
        </div>
        <div class="modal-body" data-scroll="summary">
          ${s.won ? `<div class="reward-row" style="margin:0 0 12px">${rewardChips(battleCurrencies, s.matsEarned)}</div>` : ''}
          <div class="row-list">
            ${s.xpReports.map(r => {
              const def = CHAR_BY_ID[r.charId] || { id: r.charId, name: r.name, element: r.element };
              const inst = state.roster[r.charId];
              const xpPct = inst ? Math.min(100, Math.round((inst.xp / xpNeededForLevel(inst.level)) * 100)) : 0;
              const canAscend = !!inst && canRankUp(state, r.charId).ok;
              return `
                <div class="xp-card">
                  ${renderAvatar(def, inst?.tier || 1, 44)}
                  <div class="xp-main">
                    <div class="xp-line">
                      ${elDot(r.element)}<strong>${r.name}</strong>
                      <span class="xs muted">Lv.${r.newLevel}</span>
                      ${r.levelsGained > 0 ? '<span class="level-up">Level up</span>' : ''}
                      <span class="xp-gain">+${r.xpGained} XP</span>
                    </div>
                    <div class="prog-bar"><div class="prog-fill" style="width:${xpPct}%"></div></div>
                    <div class="xp-stats">
                      ${statChip(ICONS.sword, 'Damage', r.breakdown.dmg)}
                      ${statChip(ICONS.shield, 'Tanked', r.breakdown.tank)}
                      ${statChip(ICONS.heart, 'Healed', r.breakdown.heal)}
                      ${statChip(ICONS.target, 'Tactics', r.breakdown.tactics)}
                    </div>
                    ${r.newSkills.length ? `<div class="xp-note">Learned ${listNames(r.newSkills)}</div>` : ''}
                    ${canAscend ? `<div class="xp-note">Ready for Tier ${inst.tier + 1}</div>` : ''}
                  </div>
                </div>
              `;
            }).join('')}
          </div>
        </div>
        <div class="modal-foot">
          ${readyId ? '<button class="btn-ghost" id="btnSummarySquad">Squad</button>' : ''}
          <button class="btn-primary" id="btnContinueWorld">Continue</button>
        </div>
      </div>
    `);

    const leave = () => {
      sfx.tap();
      const fn = this.onSummaryContinue;
      this.close();
      if (fn) fn();
    };
    this.on('#btnContinueWorld', leave);
    this.on('#btnSummarySquad', () => {
      leave();
      this.openSquad(readyId);
    });
  }
}
