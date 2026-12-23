import { CHARACTERS, CHAR_BY_ID } from '../data/characters.js';
import { CORE_ELEMENTS, ELEMENTS, getElementMultiplier } from '../data/elements.js';
import { EQUIPMENT, MATERIALS, TOWN_UPGRADES, TOME_PRICES } from '../data/items.js';
import { QUESTS } from '../data/quests.js';
import { SKILLS, TOME_SHOP_IDS } from '../data/skills.js';
import { ENEMY_SQUADS, MATERIAL_NODES } from '../data/world.js';
import { renderCharacterAvatarDataUrl } from '../engine/sprites.js';
import {
  buyEquipment,
  buyMaterial,
  buyTome,
  buyTownUpgrade,
  canRankUp,
  claimQuest,
  computeCharacterStats,
  computeGlobalBonuses,
  equipItemOnChar,
  getActivePartyIds,
  getAvailableSkillsForChar,
  getEquippedOwner,
  getQuestProgress,
  getShopPrice,
  isMaterialUnlockedInShop,
  performRankUp,
  restAtTown,
  saveState,
  xpNeededForLevel,
} from '../engine/state.js';
import { sfx } from '../engine/sfx.js';

const avatarCache = new Map();

function svgIcon(body, cls = '') {
  return `<svg class="ui-icon ${cls}" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;
}

const ICONS = {
  sword: svgIcon('<path d="M14.5 17.5 3 6V3h3l11.5 11.5"/><path d="M13 19l6-6"/><path d="M16 16l4 4"/><path d="M19 21l2-2"/>'),
  shield: svgIcon('<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>'),
  bow: svgIcon('<path d="M14 4c5 3 7 9 4 15"/><path d="M14 4 18 19"/><path d="M5 19 19 5"/><path d="M14 5h5v5"/>'),
  scroll: svgIcon('<path d="M8 21h12a2 2 0 0 0 2-2v-2H10v2a2 2 0 1 1-4 0V5a2 2 0 1 0-4 0v3h4"/><path d="M19 17V5a2 2 0 0 0-2-2H4"/><path d="M10 8h6"/><path d="M10 12h6"/>'),
  inn: svgIcon('<path d="M2 18v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5"/><path d="M2 15h20"/><path d="M4 11V7a1 1 0 0 1 1-1h5a1 1 0 0 1 1 1v4"/><path d="M2 18v2"/><path d="M22 18v2"/>'),
  tome: svgIcon('<path d="M2 4h6a4 4 0 0 1 4 4v12a3 3 0 0 0-3-3H2z"/><path d="M22 4h-6a4 4 0 0 0-4 4v12a3 3 0 0 1 3-3h7z"/>'),
  crystal: svgIcon('<polygon points="12 2 19 9 12 22 5 9 12 2"/><path d="M5 9h14"/><path d="M12 2v20"/>'),
  town: svgIcon('<path d="M3 21h18"/><path d="M5 21V9"/><path d="M19 21V9"/><path d="M9 21v-6h6v6"/><path d="M2 9l10-6 10 6z"/>'),
  sparkle: svgIcon('<path d="M12 3l2.2 6.8L21 12l-6.8 2.2L12 21l-2.2-6.8L3 12l6.8-2.2z"/>'),
  lock: svgIcon('<rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>'),
  tip: svgIcon('<path d="M9 18h6"/><path d="M10 22h4"/><path d="M12 2a7 7 0 0 0-4 12.7V17h8v-2.3A7 7 0 0 0 12 2z"/>'),
  crown: svgIcon('<path d="M3 18h18l-1.5-10-4.5 4-3-6-3 6-4.5-4z"/><path d="M4 21h16"/>'),
  heart: svgIcon('<path d="M19 14c1.5-1.5 3-3.4 3-5.6A5.4 5.4 0 0 0 16.5 3c-1.8 0-3.3.9-4.5 2.2C10.8 3.9 9.3 3 7.5 3A5.4 5.4 0 0 0 2 8.4c0 2.2 1.5 4.1 3 5.6l7 7z"/>'),
};

function pct(val) {
  return `${Math.round((val || 0) * 100)}%`;
}

function hpBarColor(hpPct) {
  const p = hpPct ?? 1;
  if (p > 0.5) return '#22c55e';
  if (p > 0.25) return '#f59e0b';
  return '#ef4444';
}

function elBadge(elId) {
  const el = ELEMENTS[elId] || ELEMENTS.aether;
  return `<span class="el-badge" style="background:${el.bg};color:${el.color};border-color:${el.color}55">${el.name}</span>`;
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

function renderAvatar(unitDef, tier = 1, size = 44, cls = '', opts = null) {
  const el = ELEMENTS[unitDef?.element] || ELEMENTS.aether;
  const renderPx = size >= 56 ? 64 : 48;
  const url = getCachedAvatar(unitDef, tier, renderPx, opts);
  if (url) {
    return `<img class="avatar-thumb ${cls}" src="${url}" alt="${unitDef?.name || ''}" width="${size}" height="${size}" style="--el-color:${el.color}" />`;
  }
  const initial = (unitDef?.name || '?').slice(0, 1).toUpperCase();
  return `<span class="avatar-thumb avatar-fallback ${cls}" style="--el-color:${el.color};background:${el.bg};color:${el.color};width:${size}px;height:${size}px">${initial}</span>`;
}

function renderTierPips(tier = 1) {
  return `<span class="tier-pips" title="Tier ${tier} of 5">${[1, 2, 3, 4, 5].map(t =>
    `<span class="tier-pip ${t <= tier ? 'filled' : ''}">★</span>`
  ).join('')}</span>`;
}

function questProgressVerb(objective) {
  if (!objective) return 'complete';
  if (objective.type === 'gather_nodes') return 'gathered';
  if (objective.type === 'tier_count') return `at Tier ${objective.tier}+`;
  return 'defeated';
}

function computeWeaknessTip(units = []) {
  if (!units.length) return '';
  const hasPrism = units.some(u => u.element === 'prism');
  const allAether = units.every(u => u.element === 'aether');

  if (allAether) {
    return 'Aether foes have no elemental weakness — lean on Elemental Reactions, Buffs & DEF shred!';
  }

  const scores = CORE_ELEMENTS.map(el => {
    let weakHits = 0;
    let resistedHits = 0;
    for (const u of units) {
      const m = getElementMultiplier(el, u.element);
      if (m > 1.0) weakHits += 1;
      else if (m < 1.0) resistedHits += 1;
    }
    return { el, weakHits, score: weakHits * 2 - resistedHits };
  }).filter(x => x.weakHits > 0)
    .sort((a, b) => b.score - a.score || b.weakHits - a.weakHits);

  if (hasPrism && scores.length) {
    const top = scores.slice(0, 2).map(s => ELEMENTS[s.el].name).join(' & ');
    return `Volatile Prism alert! Bring ${top} + Shields, and detonate Elemental Reactions to interrupt Boss charges.`;
  }
  if (scores.length >= 2) {
    return `Bring ${ELEMENTS[scores[0].el].name} & ${ELEMENTS[scores[1].el].name} for 1.5× weakness hits and Reaction chains!`;
  }
  if (scores.length === 1) {
    return `Bring ${ELEMENTS[scores[0].el].name} for 1.5× weakness hits against this squad!`;
  }
  return 'Mix two different elements to Prime enemies and detonate Elemental Reactions!';
}

function hasZeroFocusSkill(skillIds) {
  return skillIds.some(id => id && SKILLS[id] && SKILLS[id].cost === 0 && !SKILLS[id].cooldown);
}

export class ModalManager {
  constructor(rootEl, getState, onStateChanged, toast) {
    this.root = rootEl;
    this.getState = getState;
    this.onStateChanged = onStateChanged;
    this.toast = toast;
    this.activeModal = null;
    this.selectedCharId = 'bram';
    this.townTab = 'quests'; // 'quests' | 'inn' | 'gear' | 'tomes' | 'mats' | 'upgrades'
    this.pickingSkillSlot = null;
    this.onDismissCallback = null;

    if (this.root) {
      this.root.addEventListener('click', (e) => {
        if (e.target === this.root && this.activeModal && this.activeModal !== 'summary') {
          sfx.tap();
          this.close();
        }
      });
    }
  }

  close() {
    const dismiss = this.onDismissCallback;
    this.activeModal = null;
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
    if (charId) this.selectedCharId = charId;
    this.activeModal = 'squad';
    this.pickingSkillSlot = null;
    this.onDismissCallback = onDismiss;
    this.render();
  }

  openTown(tab = 'quests', onDismiss = null) {
    this.townTab = tab;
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
    if (!this.activeModal) {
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

  renderSquadModal() {
    const state = this.getState();
    const activeIds = getActivePartyIds(state);
    if (!state.roster[this.selectedCharId]?.unlocked) {
      this.selectedCharId = activeIds[0] || 'bram';
    }
    const ch = CHAR_BY_ID[this.selectedCharId];
    const inst = state.roster[this.selectedCharId];
    const stats = computeCharacterStats(state, ch.id);
    const rankCheck = canRankUp(state, ch.id);
    const xpNext = xpNeededForLevel(inst.level);
    const availSkills = getAvailableSkillsForChar(state, ch.id);

    const inFront = state.party.front.includes(ch.id);
    const inBack = state.party.back.includes(ch.id);

    // Compute roster max stats for visual stat bar comparisons
    const unlockedIds = CHARACTERS.filter(c => state.roster[c.id]?.unlocked).map(c => c.id);
    const statCaps = { maxHp: 180, atk: 42, def: 30, spd: 38 };
    for (const id of unlockedIds) {
      const s = computeCharacterStats(state, id);
      if (s.maxHp > statCaps.maxHp) statCaps.maxHp = s.maxHp;
      if (s.atk > statCaps.atk) statCaps.atk = s.atk;
      if (s.def > statCaps.def) statCaps.def = s.def;
      if (s.spd > statCaps.spd) statCaps.spd = s.spd;
    }

    const statBar = (label, value, cap, color) => {
      const w = Math.max(10, Math.min(100, Math.round((value / Math.max(1, cap)) * 100)));
      return `
        <div class="stat-bar-card">
          <div class="stat-bar-head">
            <span>${label}</span>
            <strong class="stat-val" style="color:${color}">${value}</strong>
          </div>
          <div class="stat-bar-track">
            <div class="stat-bar-fill" style="width:${w}%;background:${color}"></div>
          </div>
        </div>
      `;
    };

    const renderSkillBadges = (sk) => {
      const badges = [];
      if (sk.element === ch.element) {
        badges.push(`<span class="affinity-badge">Affinity +15%</span>`);
      }
      if (!inst.learnedSkills.includes(sk.id)) {
        badges.push(`<span class="tome-badge">Tome</span>`);
      }
      if (sk.cost === 0 && !sk.cooldown) {
        badges.push(`<span class="basic-badge">Basic · +1 FOC</span>`);
      }
      if (sk.cooldown > 0) {
        badges.push(`<span class="cd-tag">CD ${sk.cooldown}t</span>`);
      }
      return badges.join('');
    };

    const rosterRank = (c) => {
      const fi = state.party.front.indexOf(c.id);
      if (fi !== -1) return [0, fi];
      const bi = state.party.back.indexOf(c.id);
      if (bi !== -1) return [1, bi];
      if (state.roster[c.id]?.unlocked) return [2, CHARACTERS.indexOf(c)];
      return [3, CHARACTERS.indexOf(c)];
    };
    const sortedRoster = [...CHARACTERS].sort((a, b) => {
      const [ra, ia] = rosterRank(a);
      const [rb, ib] = rosterRank(b);
      return ra - rb || ia - ib;
    });

    const equipOptions = (slot, icon, label) => {
      const items = state.ownedEquipment.filter(o => EQUIPMENT[o.equipId]?.slot === slot);
      return `
        <label class="eq-field">
          <span class="eq-field-lbl">${icon} ${label}</span>
          <select class="eq-select" data-eq-slot="${slot}">
            <option value="">— Empty —</option>
            ${items.map(o => {
              const eq = EQUIPMENT[o.equipId];
              const owner = getEquippedOwner(state, o.uid);
              const ownerTag = owner && owner !== ch.id ? ` [on ${CHAR_BY_ID[owner]?.name}]` : '';
              return `<option value="${o.uid}" ${inst.equip[slot] === o.uid ? 'selected' : ''}>${eq.name} (${eq.desc})${ownerTag}</option>`;
            }).join('')}
          </select>
        </label>
      `;
    };

    const renderSkillPicker = () => {
      if (this.pickingSkillSlot === null) return '';
      const currentInSlot = inst.equippedSkills[this.pickingSkillSlot];
      return `
        <div class="sub-box">
          <div class="sub-box-head">
            <strong>Choose Skill for Slot ${this.pickingSkillSlot + 1} <span class="muted xs">(Matching element gets +15% Affinity)</span></strong>
            <div class="row-actions">
              ${currentInSlot ? `<button class="btn-sm" id="btnUnequipPicker">Unequip Slot</button>` : ''}
              <button class="btn-sm" id="closeSkillPicker">Cancel</button>
            </div>
          </div>
          <div class="picker-grid">
            ${availSkills.map(sk => {
              const alreadyEquipped = inst.equippedSkills.includes(sk.id);
              const el = ELEMENTS[sk.element] || ELEMENTS.aether;
              return `
                <button class="picker-item ${alreadyEquipped ? 'dim' : ''}" data-pick-skill="${sk.id}">
                  <div class="row-between">
                    <strong>${sk.name}</strong>
                    <span class="cost-tag" style="border-color:${el.color}66;color:${el.color}">${sk.cost === 0 ? '+1 FOC' : `${sk.cost} FOC`}</span>
                  </div>
                  <div class="skill-meta-row">
                    ${elBadge(sk.element)}
                    ${renderSkillBadges(sk)}
                    ${alreadyEquipped ? `<span class="equipped-badge">Equipped</span>` : ''}
                  </div>
                  <div class="muted xs">${sk.desc}</div>
                </button>
              `;
            }).join('')}
          </div>
        </div>
      `;
    };

    const rankUpHtml = inst.tier >= 5
      ? `<div class="rank-max">★ MAX TIER 5 ACHIEVED · Permanent Global Bonus ×4 Active!</div>`
      : `
        <div class="rank-panel ${rankCheck.ok ? 'ready' : ''}">
          <div class="row-between">
            <div>
              <strong>Ascend → Tier ${inst.tier + 1} <span class="muted xs">(${rankCheck.cost?.label || ''})</span></strong>
              <div class="xs" style="margin-top:2px;color:#fde047">
                ★ Permanent Global Bonus: ${ch.globalLabel} <strong>(→ ×${inst.tier})</strong>
              </div>
            </div>
            <button class="${rankCheck.ok ? 'btn-gold' : 'btn-primary'} btn-sm" id="btnRankUp" ${rankCheck.ok ? '' : 'disabled'}>
              ${rankCheck.ok ? `Ascend (${rankCheck.cost.gold}g)` : rankCheck.reason}
            </button>
          </div>
          <div class="rank-reqs">
            <span class="req-chip ${inst.level >= rankCheck.cost.minLevel ? 'met' : 'short'}">Lv.${inst.level}/${rankCheck.cost.minLevel}</span>
            <span class="req-chip ${state.gold >= rankCheck.cost.gold ? 'met' : 'short'}">${state.gold}/${rankCheck.cost.gold}g</span>
            ${Object.entries(rankCheck.cost.mats).map(([m, q]) => {
              const have = state.materials[m] || 0;
              return `<span class="req-chip ${have >= q ? 'met' : 'short'}">${MATERIALS[m]?.name || m} ${have}/${q}</span>`;
            }).join('')}
          </div>
        </div>
      `;

    this.root.innerHTML = `
      <div class="modal-card wide squad-modal">
        <div class="modal-head">
          <div>
            <h2>Squad Formation &amp; Character Builder</h2>
            <div class="muted xs">Freeform Builds: Mix learned skills &amp; Tomes · Same-element skills gain +15% Affinity · Ascend Tiers 1–5 for permanent Global Bonuses</div>
          </div>
          <button class="btn-close" id="modalClose" aria-label="Close">✕</button>
        </div>

        <div class="formation-bar">
          <div class="form-group">
            <div class="form-label">${ICONS.shield} FRONT ROW (${state.party.front.length}/2) — Absorbs Melee</div>
            <div class="form-slots">
              ${state.party.front.map(id => {
                const u = CHAR_BY_ID[id], ui = state.roster[id];
                return `<button class="chip-unit ${id === ch.id ? 'active' : ''}" data-select-char="${id}">
                  ${renderAvatar(u, ui.tier, 22, 'avatar-xs')}
                  <span>${u.name}</span>
                  <span class="muted xs">Lv.${ui.level} T${ui.tier}</span>
                </button>`;
              }).join('')}
            </div>
          </div>
          <div class="form-group">
            <div class="form-label">${ICONS.bow} BACK ROW (${state.party.back.length}/3) — Protected Line</div>
            <div class="form-slots">
              ${state.party.back.map(id => {
                const u = CHAR_BY_ID[id], ui = state.roster[id];
                return `<button class="chip-unit ${id === ch.id ? 'active' : ''}" data-select-char="${id}">
                  ${renderAvatar(u, ui.tier, 22, 'avatar-xs')}
                  <span>${u.name}</span>
                  <span class="muted xs">Lv.${ui.level} T${ui.tier}</span>
                </button>`;
              }).join('')}
            </div>
          </div>
        </div>

        <div class="squad-layout">
          <div class="roster-col">
            <div class="section-lbl">Roster (${CHARACTERS.filter(c => state.roster[c.id].unlocked).length}/${CHARACTERS.length} Unlocked)</div>
            <div class="roster-list">
              ${sortedRoster.map(c => {
                const ci = state.roster[c.id];
                const inParty = activeIds.includes(c.id);
                const rowTag = state.party.front.includes(c.id) ? 'FRONT' : state.party.back.includes(c.id) ? 'BACK' : '';
                if (!ci.unlocked) {
                  const silUrl = getCachedAvatar(c, 1, 48, { silhouette: true });
                  return `<div class="roster-item locked">
                    <span class="locked-avatar-wrap">
                      ${silUrl
                        ? `<img class="avatar-thumb avatar-sm locked-sil" src="${silUrl}" alt="${c.name} (Locked)" width="34" height="34" />`
                        : `<span class="avatar-thumb avatar-sm avatar-fallback locked-sil">${c.name.slice(0, 1)}</span>`}
                      <span class="locked-corner-badge" aria-label="Locked">${ICONS.lock}</span>
                    </span>
                    <div class="roster-info">
                      <div class="row-between"><strong>${c.name}</strong>${elBadge(c.element)}</div>
                      <div class="xs muted">${c.unlockHint || 'Quest Unlock'}</div>
                    </div>
                  </div>`;
                }
                const readyUp = canRankUp(state, c.id).ok;
                const hpPctNum = Math.max(0, Math.min(100, Math.round((ci.hpPct ?? 1) * 100)));
                const barColor = hpBarColor(ci.hpPct);
                return `<button class="roster-item ${c.id === ch.id ? 'selected' : ''}" data-select-char="${c.id}">
                  ${renderAvatar(c, ci.tier, 34, 'avatar-sm')}
                  <div class="roster-info">
                    <div class="row-between">
                      <strong>${c.name}${inParty ? `<span class="in-squad">${rowTag}</span>` : ''}${readyUp ? `<span class="rank-ready-dot" title="Ready for Rank Up">⬆</span>` : ''}</strong>
                      ${elBadge(c.element)}
                    </div>
                    <div class="row-between xs muted">
                      <span>Lv.${ci.level} · ${renderTierPips(ci.tier)}</span>
                      <span>${hpPctNum}% HP</span>
                    </div>
                    <div class="mini-hp"><div style="width:${hpPctNum}%;background:${barColor}"></div></div>
                  </div>
                </button>`;
              }).join('')}
            </div>
          </div>

          <div class="detail-col">
            <div class="char-detail-head">
              <div class="char-identity">
                ${renderAvatar(ch, inst.tier, 56, 'avatar-lg')}
                <div>
                  <div class="char-title">
                    <span>${ch.name}</span>
                    ${elBadge(ch.element)}
                    <span class="tier-pill">T${inst.tier}/5</span>
                    ${renderTierPips(inst.tier)}
                  </div>
                  <div class="xs muted" style="margin-top:2px">${ch.flavor}</div>
                </div>
              </div>
              <div class="row-actions">
                <button class="btn-sm ${inFront ? 'active-pos' : ''}" id="btnMoveFront" ${inFront ? 'disabled' : ''}>${ICONS.shield} ${inFront ? 'In Front' : 'Set Front'}</button>
                <button class="btn-sm ${inBack ? 'active-pos' : ''}" id="btnMoveBack" ${inBack ? 'disabled' : ''}>${ICONS.bow} ${inBack ? 'In Back' : 'Set Back'}</button>
                ${(inFront || inBack) && activeIds.length > 1 ? `<button class="btn-sm" id="btnBench">Bench</button>` : ''}
              </div>
            </div>

            <div class="xp-row">
              <div class="row-between xs">
                <span><strong>Level ${inst.level}</strong> · Action XP: <strong style="color:#f5c451">${inst.xp}</strong> / ${xpNext}</span>
                <span class="muted">DMG ${inst.lifetimeStats.dmgDealt} · TANK ${inst.lifetimeStats.dmgTanked} · HEAL ${inst.lifetimeStats.healed} · TAC ${inst.lifetimeStats.tactics}</span>
              </div>
              <div class="prog-bar"><div class="prog-fill" style="width:${Math.min(100, Math.round(inst.xp / xpNext * 100))}%"></div></div>
            </div>

            <div class="stat-bars-grid">
              ${statBar('HP', stats.maxHp, statCaps.maxHp, '#4ade80')}
              ${statBar('ATK', stats.atk, statCaps.atk, '#fb923c')}
              ${statBar('DEF', stats.def, statCaps.def, '#f5c451')}
              ${statBar('SPD', stats.spd, statCaps.spd, '#38bdf8')}
            </div>

            <div class="stat-grid">
              <div class="stat-pill"><span>CRIT</span><strong>${pct(stats.crit)}</strong></div>
              <div class="stat-pill"><span>HEAL POWER</span><strong>+${pct(stats.healPct)}</strong></div>
              <div class="stat-pill"><span>SHIELD POWER</span><strong>+${pct(stats.shieldPct)}</strong></div>
            </div>

            <div class="passive-box">
              <div><strong>${ICONS.sparkle} Signature Passive — ${ch.passive.name}:</strong> <span class="muted">${ch.passive.desc}</span></div>
              <div class="xs" style="margin-top:3px;color:#fde047"><strong>Global Mastery (${inst.tier - 1}/4 Ranks):</strong> ${ch.globalLabel}</div>
            </div>

            ${rankUpHtml}

            <div class="section-lbl" style="margin-top:7px">4 Active Skill Slots (Tap slot to swap · Keep at least one 0-Focus Basic skill)</div>
            <div class="equip-skills-grid">
              ${[0, 1, 2, 3].map(idx => {
                const sid = inst.equippedSkills[idx];
                const sk = sid ? SKILLS[sid] : null;
                const el = sk ? (ELEMENTS[sk.element] || ELEMENTS.aether) : null;
                return `
                  <div class="skill-slot-wrap">
                    <button class="skill-slot-card ${this.pickingSkillSlot === idx ? 'active' : ''} ${sk ? 'has-unequip' : 'empty-slot'}" data-slot-idx="${idx}">
                      <div class="row-between">
                        <strong>${sk ? sk.name : '+ Empty Slot'}</strong>
                        ${sk ? `<span class="cost-tag" style="border-color:${el.color}66;color:${el.color}">${sk.cost === 0 ? '+1 FOC' : `${sk.cost} FOC`}</span>` : ''}
                      </div>
                      ${sk ? `<div class="skill-meta-row">${elBadge(sk.element)}${renderSkillBadges(sk)}</div>` : ''}
                      <div class="xs muted">${sk ? sk.desc : 'Tap to equip any learned skill or Tome'}</div>
                    </button>
                    ${sk ? `<button class="btn-unequip-x" data-unequip-idx="${idx}" title="Unequip skill" aria-label="Unequip ${sk.name}">×</button>` : ''}
                  </div>
                `;
              }).join('')}
            </div>

            ${renderSkillPicker()}

            <div class="section-lbl" style="margin-top:8px">Equipment Loadout (Build Tank / Healer / Striker / Speed)</div>
            <div class="equip-row">
              ${equipOptions('weapon', ICONS.sword, 'Weapon')}
              ${equipOptions('armor', ICONS.shield, 'Armor')}
              ${equipOptions('accessory', ICONS.sparkle, 'Accessory')}
            </div>
          </div>
        </div>
      </div>
    `;

    this.root.querySelector('#modalClose').onclick = () => this.close();
    this.root.querySelectorAll('[data-select-char]').forEach(el => {
      el.onclick = () => {
        sfx.tap();
        this.selectedCharId = el.dataset.selectChar;
        this.pickingSkillSlot = null;
        this.render();
      };
    });

    const moveToRow = (targetRow) => {
      const otherRow = targetRow === 'front' ? 'back' : 'front';
      const maxLen = targetRow === 'front' ? 2 : 3;
      state.party[otherRow] = state.party[otherRow].filter(id => id !== ch.id);
      if (!state.party[targetRow].includes(ch.id)) {
        if (state.party[targetRow].length >= maxLen) {
          const displaced = state.party[targetRow].pop();
          const otherMax = otherRow === 'front' ? 2 : 3;
          if (state.party[otherRow].length < otherMax) {
            state.party[otherRow].push(displaced);
          }
        }
        state.party[targetRow].push(ch.id);
      }
      saveState(state);
      sfx.tap();
      this.render();
    };

    const btnFront = this.root.querySelector('#btnMoveFront');
    if (btnFront) btnFront.onclick = () => moveToRow('front');
    const btnBack = this.root.querySelector('#btnMoveBack');
    if (btnBack) btnBack.onclick = () => moveToRow('back');
    const btnBench = this.root.querySelector('#btnBench');
    if (btnBench) {
      btnBench.onclick = () => {
        state.party.front = state.party.front.filter(id => id !== ch.id);
        state.party.back = state.party.back.filter(id => id !== ch.id);
        saveState(state);
        sfx.tap();
        this.render();
      };
    }

    const btnRankUp = this.root.querySelector('#btnRankUp');
    if (btnRankUp) {
      btnRankUp.onclick = () => {
        const res = performRankUp(state, ch.id);
        if (res.ok) {
          sfx.rankUp();
          this.toast(`${ch.name} ascended to Tier ${res.newTier}! Global Bonus upgraded!`, '#f5c451');
          this.render();
        }
      };
    }

    // Option 2 Safeguard helper: ensure at least one permanent (non-cooldown) 0-Focus basic skill stays equipped
    const tryUnequipSlot = (slotIdx) => {
      const current = [...inst.equippedSkills];
      if (!current[slotIdx]) return;
      const next = current.filter((_, i) => i !== slotIdx).filter(Boolean);
      if (!hasZeroFocusSkill(next)) {
        sfx.tap();
        this.toast('Keep at least one permanent 0-Focus basic skill equipped!', '#f59e0b');
        return;
      }
      inst.equippedSkills = next;
      saveState(state);
      sfx.tap();
      this.pickingSkillSlot = null;
      this.render();
    };

    this.root.querySelectorAll('[data-unequip-idx]').forEach(btn => {
      btn.onclick = (e) => {
        e.stopPropagation();
        tryUnequipSlot(Number(btn.dataset.unequipIdx));
      };
    });

    this.root.querySelectorAll('[data-slot-idx]').forEach(btn => {
      btn.onclick = () => {
        sfx.tap();
        const idx = Number(btn.dataset.slotIdx);
        this.pickingSkillSlot = this.pickingSkillSlot === idx ? null : idx;
        this.render();
      };
    });

    const btnUnequipPicker = this.root.querySelector('#btnUnequipPicker');
    if (btnUnequipPicker) {
      btnUnequipPicker.onclick = () => tryUnequipSlot(this.pickingSkillSlot);
    }

    const closePicker = this.root.querySelector('#closeSkillPicker');
    if (closePicker) {
      closePicker.onclick = () => {
        this.pickingSkillSlot = null;
        this.render();
      };
    }

    this.root.querySelectorAll('[data-pick-skill]').forEach(btn => {
      btn.onclick = () => {
        const skId = btn.dataset.pickSkill;
        const idx = this.pickingSkillSlot;
        const next = [...inst.equippedSkills];
        const existingIdx = next.indexOf(skId);
        if (existingIdx !== -1 && existingIdx !== idx) {
          const prev = next[idx];
          next[idx] = skId;
          if (prev) next[existingIdx] = prev;
          else next.splice(existingIdx, 1);
        } else {
          next[idx] = skId;
        }
        const cleaned = next.filter(Boolean);
        // Option 2 Safeguard: block replacing the last permanent 0-Focus skill with a spender or cooldown skill
        if (!hasZeroFocusSkill(cleaned)) {
          sfx.tap();
          this.toast('Keep at least one permanent 0-Focus basic skill equipped!', '#f59e0b');
          return;
        }
        inst.equippedSkills = cleaned;
        saveState(state);
        sfx.tap();
        this.pickingSkillSlot = null;
        this.render();
      };
    });

    this.root.querySelectorAll('[data-eq-slot]').forEach(sel => {
      sel.onchange = () => {
        equipItemOnChar(state, ch.id, sel.dataset.eqSlot, sel.value || null);
        sfx.tap();
        this.render();
      };
    });
  }

  renderTownModal() {
    const state = this.getState();
    const globals = computeGlobalBonuses(state);
    const readyQuestCount = QUESTS.filter(q => getQuestProgress(state, q).ready).length;

    const tabs = [
      { id: 'quests', icon: ICONS.scroll, label: 'Quests', badge: readyQuestCount },
      { id: 'inn', icon: ICONS.inn, label: 'Inn & Rest' },
      { id: 'gear', icon: ICONS.sword, label: 'Gear' },
      { id: 'tomes', icon: ICONS.tome, label: 'Skill Tomes' },
      { id: 'mats', icon: ICONS.crystal, label: 'Materials' },
      { id: 'upgrades', icon: ICONS.town, label: 'Town Upgrades' },
    ];

    let bodyHtml = '';
    if (this.townTab === 'inn') {
      const activeIds = getActivePartyIds(state);
      const defeatedSquadsCount = Object.keys(state.cooldownEnemies || {}).filter(k => state.cooldownEnemies[k]).length;
      const gatheredNodesCount = Object.keys(state.gatheredNodes || {}).filter(k => state.gatheredNodes[k]).length;
      const woundedCount = Object.values(state.roster).filter(r => r.unlocked && (r.hpPct ?? 1) < 0.999).length;

      bodyHtml = `
        <div class="sub-box">
          <div class="row-between" style="flex-wrap:wrap;gap:8px">
            <h3 class="inn-heading">${ICONS.inn} Hearthhaven Inn &amp; Camp</h3>
            <button class="btn-primary" id="btnRestTown">${ICONS.sparkle} Rest &amp; Respawn World (Free)</button>
          </div>
          <p class="muted xs" style="margin:6px 0 11px;line-height:1.5">
            Resting fully restores HP across your entire roster and respawns all cleared Enemy Squads and gathered Material Nodes so you can train heroes or farm Ascension materials.
          </p>

          <div class="section-lbl">Active Squad Health</div>
          <div class="inn-squad-strip">
            ${activeIds.map(id => {
              const def = CHAR_BY_ID[id];
              const inst = state.roster[id];
              if (!def || !inst) return '';
              const hpPctNum = Math.max(0, Math.min(100, Math.round((inst.hpPct ?? 1) * 100)));
              const barColor = hpBarColor(inst.hpPct);
              const rowTag = state.party.front.includes(id) ? 'FRONT' : 'BACK';
              return `
                <div class="inn-hero-card">
                  <div class="inn-hero-top">
                    ${renderAvatar(def, inst.tier, 34, 'avatar-sm')}
                    <div class="inn-hero-meta">
                      <div class="row-between">
                        <strong class="inn-hero-name">${def.name}</strong>
                        <span class="xs muted">${rowTag}</span>
                      </div>
                      <div class="row-between xs">
                        <span class="muted">Lv.${inst.level}</span>
                        <strong class="inn-hp-pct" style="color:${barColor}">${hpPctNum}% HP</strong>
                      </div>
                    </div>
                  </div>
                  <div class="mini-hp"><div style="width:${hpPctNum}%;background:${barColor}"></div></div>
                </div>
              `;
            }).join('')}
          </div>

          <div class="section-lbl" style="margin-top:11px">World Status Summary</div>
          <div class="inn-world-status">
            <div class="inn-status-card ${defeatedSquadsCount > 0 ? 'has-respawn' : ''}">
              <span class="inn-status-icon">${ICONS.sword}</span>
              <div>
                <div class="inn-status-val"><strong>${defeatedSquadsCount}</strong> <span class="muted xs">/ ${ENEMY_SQUADS.length}</span></div>
                <div class="xs muted">Defeated Squads will respawn</div>
              </div>
            </div>
            <div class="inn-status-card ${gatheredNodesCount > 0 ? 'has-respawn' : ''}">
              <span class="inn-status-icon">${ICONS.crystal}</span>
              <div>
                <div class="inn-status-val"><strong>${gatheredNodesCount}</strong> <span class="muted xs">/ ${MATERIAL_NODES.length}</span></div>
                <div class="xs muted">Gathered Nodes will respawn</div>
              </div>
            </div>
            <div class="inn-status-card ${woundedCount > 0 ? 'has-wounded' : ''}">
              <span class="inn-status-icon">${ICONS.heart}</span>
              <div>
                <div class="inn-status-val"><strong>${woundedCount > 0 ? `${woundedCount} Wounded` : 'Full HP'}</strong></div>
                <div class="xs muted">${woundedCount > 0 ? 'Will heal to 100% on rest' : 'Entire roster is battle-ready'}</div>
              </div>
            </div>
          </div>
        </div>
        <div class="sub-box" style="margin-top:10px">
          <div class="section-lbl">Material Satchel</div>
          <div class="mat-chips">
            ${Object.values(MATERIALS).map(m => `
              <div class="mat-chip">
                <span class="dot" style="background:${m.color}"></span>
                <span>${m.name}:</span>
                <strong>${state.materials[m.id] || 0}</strong>
              </div>
            `).join('')}
          </div>
        </div>
      `;
    } else if (this.townTab === 'quests') {
      // Sort: Claimable first, then Active, then Completed
      const sortedQuests = [...QUESTS].map(q => ({ q, p: getQuestProgress(state, q) }))
        .sort((a, b) => {
          const rank = (x) => (x.p.ready ? 0 : x.p.completed ? 2 : 1);
          return rank(a) - rank(b);
        });

      bodyHtml = `<div class="quest-list">
        ${sortedQuests.map(({ q, p }) => {
          const pctDone = Math.min(100, Math.round((p.current / Math.max(1, p.target)) * 100));
          const verb = questProgressVerb(q.objective);
          return `
            <div class="quest-card ${p.completed ? 'done' : p.ready ? 'ready' : ''}">
              <div class="row-between">
                <strong>${p.ready ? '★ ' : ''}${q.title} <span class="tier-mini">${q.tierHint}</span></strong>
                ${p.completed
                  ? `<span class="badge-done">COMPLETED</span>`
                  : p.ready
                    ? `<button class="btn-gold btn-sm" data-claim-quest="${q.id}">Claim Reward!</button>`
                    : `<span class="quest-prog-text muted xs">${p.current} / ${p.target} ${verb}</span>`}
              </div>
              <div class="xs muted" style="margin-top:4px">${q.desc}</div>
              ${!p.completed ? `
                <div class="quest-prog-row">
                  <div class="prog-bar"><div class="prog-fill" style="width:${pctDone}%"></div></div>
                  <span class="quest-prog-text xs ${p.ready ? '' : 'muted'}" style="${p.ready ? 'color:#fde047;font-weight:800' : ''}">${p.current}/${p.target}</span>
                </div>
              ` : ''}
              <div class="xs" style="color:#7dd3fc;margin-top:4px">Reward: ${q.rewardText}</div>
            </div>
          `;
        }).join('')}
      </div>`;
    } else if (this.townTab === 'gear') {
      bodyHtml = `<div class="shop-grid">
        ${Object.values(EQUIPMENT).map(eq => {
          const price = getShopPrice(state, eq.price);
          const ownedCount = state.ownedEquipment.filter(o => o.equipId === eq.id).length;
          return `
            <div class="shop-card">
              <div class="row-between">
                <strong>${eq.name}</strong>
                <span class="tier-mini">${eq.slot.toUpperCase()}</span>
              </div>
              <div class="xs muted" style="margin:4px 0 8px">${eq.desc}</div>
              <div class="row-between">
                <span class="xs muted">Owned: ${ownedCount}</span>
                <button class="btn-primary btn-sm" data-buy-eq="${eq.id}" ${state.gold < price ? 'disabled' : ''}>Buy ${price}g</button>
              </div>
            </div>
          `;
        }).join('')}
      </div>`;
    } else if (this.townTab === 'tomes') {
      bodyHtml = `<div class="muted xs" style="margin-bottom:9px">Skill Tomes are reusable forever — equip them onto ANY hero in Squad &amp; Builds! Matching a hero's element grants +15% Affinity.</div>
      <div class="shop-grid">
        ${TOME_SHOP_IDS.map(sid => {
          const sk = SKILLS[sid];
          if (!sk) return '';
          const owned = state.ownedTomes.includes(sid);
          const price = getShopPrice(state, TOME_PRICES[sid]);
          const el = ELEMENTS[sk.element] || ELEMENTS.aether;
          return `
            <div class="shop-card">
              <div class="row-between">
                <strong>${sk.name}</strong>
                <span class="cost-tag" style="border-color:${el.color}66;color:${el.color}">${sk.cost === 0 ? '+1 FOC' : `${sk.cost} FOC`}</span>
              </div>
              <div class="skill-meta-row" style="margin-top:4px">
                ${elBadge(sk.element)}
                ${sk.cost === 0 && !sk.cooldown ? `<span class="basic-badge">Basic · +1 FOC</span>` : ''}
                ${sk.cooldown > 0 ? `<span class="cd-tag">CD ${sk.cooldown}t</span>` : ''}
              </div>
              <div class="xs muted" style="margin:5px 0 8px">${sk.desc}</div>
              <div class="row-between">
                <span class="xs muted">${sk.targetType.replace('_', ' ')}</span>
                ${owned
                  ? `<span class="badge-done">OWNED</span>`
                  : `<button class="btn-primary btn-sm" data-buy-tome="${sid}" ${state.gold < price ? 'disabled' : ''}>Buy ${price}g</button>`}
              </div>
            </div>
          `;
        }).join('')}
      </div>`;
    } else if (this.townTab === 'mats') {
      bodyHtml = `<div class="shop-grid">
        ${Object.values(MATERIALS).map(m => {
          const price = getShopPrice(state, m.price);
          const lockInfo = typeof isMaterialUnlockedInShop === 'function'
            ? isMaterialUnlockedInShop(state, m.id)
            : { unlocked: true, reason: '' };
          const unlocked = lockInfo?.unlocked !== false;
          return `
            <div class="shop-card ${unlocked ? '' : 'locked'}">
              <div class="row-between">
                <strong><span class="dot" style="background:${m.color}"></span>${m.name}</strong>
                <span class="xs muted">Have: ${state.materials[m.id] || 0}</span>
              </div>
              <div class="xs muted" style="margin:4px 0 8px">${m.desc}</div>
              <div class="row-between">
                ${unlocked
                  ? `
                    <span class="xs muted">Ascension material</span>
                    <button class="btn-primary btn-sm" data-buy-mat="${m.id}" ${state.gold < price ? 'disabled' : ''}>Buy 1 (${price}g)</button>
                  `
                  : `
                    <span class="lock-badge">${ICONS.lock} Locked · ${lockInfo.reason || 'Progress further to unlock'}</span>
                  `}
              </div>
            </div>
          `;
        }).join('')}
      </div>`;
    } else if (this.townTab === 'upgrades') {
      bodyHtml = `<div class="quest-list">
        ${TOWN_UPGRADES.map(u => {
          const built = state.townUpgrades.includes(u.id);
          const locked = u.requires && !state.townUpgrades.includes(u.requires);
          const price = getShopPrice(state, u.price);
          return `
            <div class="quest-card ${built ? 'done' : ''}">
              <div class="row-between">
                <strong>${u.name}</strong>
                ${built
                  ? `<span class="badge-done">BUILT</span>`
                  : locked
                    ? `<span class="lock-badge">${ICONS.lock} Requires Lv.1</span>`
                    : `<button class="btn-primary btn-sm" data-buy-upg="${u.id}" ${state.gold < price ? 'disabled' : ''}>Build ${price}g</button>`}
              </div>
              <div class="xs muted" style="margin-top:4px">${u.desc}</div>
            </div>
          `;
        }).join('')}
      </div>`;
    }

    this.root.innerHTML = `
      <div class="modal-card wide">
        <div class="modal-head">
          <div>
            <h2>Hearthhaven Town</h2>
            <div class="xs muted">Gold: <strong style="color:#f5c451">${state.gold}g</strong>${globals.shopDiscountPct > 0 ? ` · Global Shop Discount: -${pct(globals.shopDiscountPct)}` : ''}</div>
          </div>
          <button class="btn-close" id="modalClose" aria-label="Close">✕</button>
        </div>

        <div class="tab-bar">
          ${tabs.map(t => `
            <button class="tab-btn ${this.townTab === t.id ? 'active' : ''}" data-town-tab="${t.id}">
              <span class="tab-ico">${t.icon}</span>
              <span>${t.label}</span>
              ${t.badge > 0 ? `<span class="notif-dot">${t.badge}</span>` : ''}
            </button>
          `).join('')}
        </div>

        <div class="modal-body">${bodyHtml}</div>
      </div>
    `;

    this.root.querySelector('#modalClose').onclick = () => this.close();
    this.root.querySelectorAll('[data-town-tab]').forEach(btn => {
      btn.onclick = () => {
        sfx.tap();
        this.townTab = btn.dataset.townTab;
        this.render();
      };
    });

    const btnRest = this.root.querySelector('#btnRestTown');
    if (btnRest) {
      btnRest.onclick = () => {
        restAtTown(state);
        sfx.heal();
        this.toast('Squad fully healed! World material nodes & patrols respawned.', '#4ade80');
        this.render();
      };
    }

    this.root.querySelectorAll('[data-claim-quest]').forEach(btn => {
      btn.onclick = () => {
        const res = claimQuest(state, btn.dataset.claimQuest);
        if (res) {
          sfx.rankUp();
          this.toast(res.unlockedChar ? `Quest Complete! ${res.unlockedChar} joined your roster!` : `Quest Complete: ${res.quest.title}!`, '#f5c451');
          this.render();
        }
      };
    });

    this.root.querySelectorAll('[data-buy-eq]').forEach(btn => {
      btn.onclick = () => {
        const res = buyEquipment(state, btn.dataset.buyEq);
        if (res.ok) { sfx.pickup(); this.toast(`Purchased ${EQUIPMENT[btn.dataset.buyEq].name}!`, '#38bdf8'); this.render(); }
      };
    });

    this.root.querySelectorAll('[data-buy-tome]').forEach(btn => {
      btn.onclick = () => {
        const res = buyTome(state, btn.dataset.buyTome);
        if (res.ok) { sfx.pickup(); this.toast(`Learned Tome: ${SKILLS[btn.dataset.buyTome].name}! Equip in Squad.`, '#38bdf8'); this.render(); }
      };
    });

    this.root.querySelectorAll('[data-buy-mat]').forEach(btn => {
      btn.onclick = () => {
        const matId = btn.dataset.buyMat;
        if (typeof isMaterialUnlockedInShop === 'function') {
          const check = isMaterialUnlockedInShop(state, matId);
          if (check && !check.unlocked) {
            this.toast(`Locked: ${check.reason}`, '#f59e0b');
            return;
          }
        }
        const res = buyMaterial(state, matId);
        if (res.ok) { sfx.pickup(); this.render(); }
        else if (res.reason) { this.toast(res.reason, '#f59e0b'); }
      };
    });

    this.root.querySelectorAll('[data-buy-upg]').forEach(btn => {
      btn.onclick = () => {
        const res = buyTownUpgrade(state, btn.dataset.buyUpg);
        if (res.ok) { sfx.rankUp(); this.toast('Town Upgrade built! Permanent Global Bonus active!', '#f5c451'); this.render(); }
      };
    });
  }

  renderGlobalsModal() {
    const state = this.getState();
    const g = computeGlobalBonuses(state);
    this.root.innerHTML = `
      <div class="modal-card">
        <div class="modal-head">
          <div>
            <h2>Permanent Global Bonuses</h2>
            <div class="xs muted">Earned by ascending ANY hero (Tiers 2–5) and building Town Upgrades — always active account-wide!</div>
          </div>
          <button class="btn-close" id="modalClose" aria-label="Close">✕</button>
        </div>

        <div class="stat-grid" style="margin-bottom:12px">
          <div class="stat-pill"><span>Team HP</span><strong>+${pct(g.hpPct)}</strong></div>
          <div class="stat-pill"><span>Team ATK</span><strong>+${pct(g.atkPct)}</strong></div>
          <div class="stat-pill"><span>Team DEF</span><strong>+${pct(g.defPct)}</strong></div>
          <div class="stat-pill"><span>Team SPD</span><strong>+${pct(g.spdPct)}</strong></div>
          <div class="stat-pill"><span>Shields</span><strong>+${pct(g.shieldPct)}</strong></div>
          <div class="stat-pill"><span>Healing</span><strong>+${pct(g.healPct)}</strong></div>
          <div class="stat-pill"><span>Reactions</span><strong>+${pct(g.reactionPct)}</strong></div>
          <div class="stat-pill"><span>Weakness</span><strong>+${pct(g.weakPct)}</strong></div>
          <div class="stat-pill"><span>Action XP</span><strong>+${pct(g.xpPct)}</strong></div>
          <div class="stat-pill"><span>Gold/Drops</span><strong>+${pct(g.dropPct)}</strong></div>
          <div class="stat-pill"><span>Move Speed</span><strong>+${pct(g.moveSpeedPct)}</strong></div>
          <div class="stat-pill"><span>Shop Disc.</span><strong>-${pct(g.shopDiscountPct)}</strong></div>
        </div>

        <div class="section-lbl">Active Sources (${g.sources.length})</div>
        <div class="quest-list" style="max-height:240px;overflow:auto">
          ${g.sources.length === 0
            ? `<div class="muted xs" style="padding:10px">No Global Bonuses unlocked yet — level any character to Lv.6 and Ascend to Tier 2, or build a Town Upgrade!</div>`
            : g.sources.map(s => `
              <div class="quest-card">
                <div class="row-between"><strong>${s.name}</strong>${elBadge(s.element)}</div>
                <div class="xs muted">${s.desc} (Active ×${s.ranks})</div>
              </div>
            `).join('')}
        </div>
      </div>
    `;
    this.root.querySelector('#modalClose').onclick = () => this.close();
  }

  renderGuideModal() {
    this.root.innerHTML = `
      <div class="modal-card">
        <div class="modal-head">
          <h2>Mechanics &amp; Controls Guide</h2>
          <button class="btn-close" id="modalClose" aria-label="Close">✕</button>
        </div>
        <div class="guide-body xs">
          <div class="guide-card">
            <strong>Movement (Mac &amp; iPhone):</strong> Tap/click anywhere on the world map to walk there, or use <code>WASD</code> / Arrow keys. Walk over glowing Material Nodes &amp; Chests to collect them.
          </div>
          <div class="guide-card">
            <strong>Elements &amp; +15% Element Affinity:</strong> <code>Water &gt; Fire &gt; Wind &gt; Earth &gt; Water</code> (<code>1.5×</code> Weak / <code>0.75×</code> Resist). <strong>Aether</strong> is <code>1.0×</code> Neutral vs everything. <strong>Prism</strong> is Volatile: <code>1.5×</code> dealt AND taken vs all 4 core elements + Prism! Equipping a skill that matches a hero's own element grants <code>+15% Element Affinity</code> bonus power.
          </div>
          <div class="guide-card">
            <strong>Elemental Reactions &amp; Prism Boss Interrupts:</strong> Skills apply a <em>Prime</em> (Soaked, Scorched, Gale, Earthed). Hitting a Primed foe with a second element detonates a Reaction (Wildfire burn, Steam weaken, Mire pushback, Sandstorm DEF shred, Magma burst, Frost slow, or Prism Shatter +1 Focus). When a Boss is <strong>CHARGING</strong>, hit it with its elemental weakness OR trigger a Reaction to interrupt — for volatile <strong>Prism Bosses</strong>, you MUST detonate an <strong>Elemental Reaction</strong> to break their charge!
          </div>
          <div class="guide-card">
            <strong>5v5 Formation, Focus &amp; Freeform Builds:</strong> 2 Front + 3 Back. Melee skills must hit the Front Row while any Front unit lives. Basic <code>0-Focus</code> skills build <code>+1 Focus</code> (always keep at least one equipped!); heavy skills spend <code>1–3 Focus</code>. Equip any learned skill or reusable Tome onto any hero.
          </div>
          <div class="guide-card">
            <strong>Action-Based XP:</strong> Heroes earn XP strictly from what they actually contribute in combat — Damage Dealt, Damage Tanked/Mitigated, Effective Healing/Shields, and Tactical Primes/Buffs/Interrupts.
          </div>
          <div class="guide-card">
            <strong>Tiers 1–5 &amp; Permanent Global Bonuses:</strong> Ascend heroes at <code>Lv.6</code> (Tier 2), <code>Lv.14</code> (Tier 3 · Story Climax), <code>Lv.22</code> (Tier 4 · Late-Game Mastery), and <code>Lv.32</code> (Tier 5 · Apex Dedication). Every Rank-Up scales stats, evolves character art, and permanently upgrades that hero's account-wide Global Bonus!
          </div>
          <div style="margin-top:8px;display:flex;justify-content:flex-end">
            <button class="btn-danger btn-sm" id="btnResetSave">Reset Save Data</button>
          </div>
        </div>
      </div>
    `;
    this.root.querySelector('#modalClose').onclick = () => this.close();
    this.root.querySelector('#btnResetSave').onclick = () => {
      if (confirm('Reset all save progress and start fresh?')) {
        localStorage.removeItem('aetherbound_proto_v1');
        location.reload();
      }
    };
  }

  renderEncounterModal() {
    const state = this.getState();
    const sq = this.previewSquad;
    const frontUnits = sq.units.filter(u => u.row === 'front');
    const backUnits = sq.units.filter(u => u.row !== 'front');
    const tip = computeWeaknessTip(sq.units);
    const activeIds = getActivePartyIds(state);

    const renderEnemyCard = (u) => `
      <div class="preview-unit ${u.isBoss ? 'is-boss' : ''}">
        ${renderAvatar({
          ...u,
          id: `enemy_${u.name}`,
          name: u.name,
          side: 'enemy',
          isBoss: !!u.isBoss,
          shape: u.shape || inferShapeForElement(u.element),
        }, sq.tier || 1, 36, 'avatar-sm')}
        <div class="preview-unit-info">
          <div class="row-between">
            <strong class="enc-unit-name">${u.isBoss ? `${ICONS.crown} ` : ''}${u.name}</strong>
            ${elBadge(u.element)}
          </div>
          <div class="xs muted" style="margin-top:2px">
            HP ${u.hp} · ATK ${u.atk} · SPD ${u.spd}${u.isBoss ? ' · <span style="color:#fde047;font-weight:700">CHARGING BOSS</span>' : ''}
          </div>
        </div>
      </div>
    `;

    const matChips = Object.entries(sq.mats || {}).map(([m, q]) =>
      `<span class="mat-chip"><span class="dot" style="background:${MATERIALS[m]?.color || '#fff'}"></span>+${q} ${MATERIALS[m]?.name || m}</span>`
    ).join('');

    this.root.innerHTML = `
      <div class="modal-card wide">
        <div class="modal-head">
          <div>
            <h2>
              <span>${sq.name}</span>
              ${sq.boss ? `<span class="boss-tag">${ICONS.crown} BOSS ENCOUNTER</span>` : ''}
            </h2>
            <div class="xs muted" style="margin-top:3px">Recommended: Tier ${sq.tier} · Enemy Lv.${sq.level} · ${sq.units.length} Units</div>
          </div>
          <button class="btn-close" id="modalClose" aria-label="Close">✕</button>
        </div>

        <div class="weakness-tip">
          <span class="tip-ico">${ICONS.tip}</span>
          <span><strong>Tactical Tip:</strong> ${tip}</span>
        </div>

        <div class="enc-rows">
          <div class="enc-row-col">
            <div class="section-lbl" style="margin-bottom:2px">${ICONS.shield} Enemy Front Row (${frontUnits.length})</div>
            ${frontUnits.length ? frontUnits.map(renderEnemyCard).join('') : `<div class="xs muted">No frontline units</div>`}
          </div>
          <div class="enc-row-col">
            <div class="section-lbl" style="margin-bottom:2px">${ICONS.bow} Enemy Back Row (${backUnits.length})</div>
            ${backUnits.length ? backUnits.map(renderEnemyCard).join('') : `<div class="xs muted">No backline units</div>`}
          </div>
        </div>

        <div class="mat-chips" style="margin-top:0;margin-bottom:10px">
          <span class="xs muted">Rewards:</span>
          <span class="mat-chip"><strong style="color:#f5c451">+${sq.gold}g</strong></span>
          ${matChips}
        </div>

        <div class="enc-ally-strip">
          <span class="xs muted" style="font-weight:700;margin-right:2px">Your Squad:</span>
          ${activeIds.map(id => {
            const def = CHAR_BY_ID[id];
            const ui = state.roster[id];
            if (!def || !ui) return '';
            return `<span class="enc-ally-chip">
              ${renderAvatar(def, ui.tier, 22, 'avatar-xs')}
              <span>${def.name}</span>
              <span class="muted">Lv.${ui.level}</span>
            </span>`;
          }).join('')}
        </div>

        <div class="row-between" style="margin-top:12px">
          <button class="btn-secondary" id="btnSwapSquad">Adjust Squad</button>
          <button class="btn-primary" id="btnStartBattle">${ICONS.sword} Engage 5v5 Battle!</button>
        </div>
      </div>
    `;
    this.root.querySelector('#modalClose').onclick = () => this.close();
    this.root.querySelector('#btnSwapSquad').onclick = () => {
      sfx.tap();
      this.openSquad();
    };
    this.root.querySelector('#btnStartBattle').onclick = () => {
      sfx.tap();
      const fn = this.onFightCallback;
      this.onDismissCallback = null;
      this.close();
      if (fn) fn(sq);
    };
  }

  renderSummaryModal() {
    const state = this.getState();
    const s = this.battleSummary;
    const anyReadyRankUp = s.xpReports.some(r => canRankUp(state, r.charId).ok);

    this.root.innerHTML = `
      <div class="modal-card wide">
        <div class="modal-head">
          <div>
            <h2 style="color:${s.won ? '#4ade80' : '#f87171'}">
              ${s.won ? '★ VICTORY!' : 'DEFEATED — Returned to Hearthhaven'}
            </h2>
            <div class="xs muted" style="margin-top:2px">
              ${s.squadName} ${s.won ? `· +${s.goldEarned}g earned` : '· Squad healed at Inn; partial Action XP kept!'}
            </div>
          </div>
        </div>

        ${s.won ? `
          <div class="mat-chips" style="margin-top:0;margin-bottom:12px">
            <span class="xs muted">Spoils:</span>
            <span class="mat-chip"><strong style="color:#f5c451">+${s.goldEarned}g</strong></span>
            ${Object.entries(s.matsEarned || {}).map(([m, q]) => `
              <span class="mat-chip"><span class="dot" style="background:${MATERIALS[m]?.color || '#fff'}"></span>+${q} ${MATERIALS[m]?.name || m}</span>
            `).join('')}
          </div>
        ` : ''}

        <div class="section-lbl">Action-Based XP Breakdown</div>
        <div class="xp-report-list">
          ${s.xpReports.map(r => {
            const def = CHAR_BY_ID[r.charId];
            const inst = state.roster[r.charId];
            const xpNext = inst ? xpNeededForLevel(inst.level) : 100;
            const xpPct = inst ? Math.min(100, Math.round((inst.xp / Math.max(1, xpNext)) * 100)) : 0;
            const rankReady = inst ? canRankUp(state, r.charId) : { ok: false };
            return `
              <div class="xp-report-card ${r.levelsGained > 0 ? 'leveled' : ''}">
                ${renderAvatar(def || { id: r.charId, name: r.name, element: r.element }, inst?.tier || 1, 44, 'avatar-md')}
                <div class="xp-report-body">
                  <div class="row-between">
                    <div style="display:flex;align-items:center;flex-wrap:wrap;gap:5px">
                      <strong>${r.name}</strong>
                      ${elBadge(r.element)}
                      <span class="xs muted">Lv.${r.newLevel}</span>
                      ${inst ? renderTierPips(inst.tier) : ''}
                      ${rankReady.ok ? `<span class="rank-up-tag">★ Ready for Tier ${inst.tier + 1}!</span>` : ''}
                    </div>
                    <strong class="xp-gain" style="color:#f5c451;white-space:nowrap">
                      +${r.xpGained} XP${r.levelsGained > 0 ? `<span class="lvup">LEVEL UP +${r.levelsGained}!</span>` : ''}
                    </strong>
                  </div>

                  <div class="prog-bar" style="height:5px;margin-top:5px">
                    <div class="prog-fill xp-anim" style="width:${xpPct}%"></div>
                  </div>

                  <div class="xp-pills-row">
                    <span class="xp-pill dmg ${r.breakdown.dmg <= 0 ? 'zero' : ''}">${ICONS.sword} DMG ${r.breakdown.dmg}</span>
                    <span class="xp-pill tank ${r.breakdown.tank <= 0 ? 'zero' : ''}">${ICONS.shield} TANK ${r.breakdown.tank}</span>
                    <span class="xp-pill heal ${r.breakdown.heal <= 0 ? 'zero' : ''}">${ICONS.heart} HEAL ${r.breakdown.heal}</span>
                    <span class="xp-pill tac ${r.breakdown.tactics <= 0 ? 'zero' : ''}">${ICONS.sparkle} TACTICS ${r.breakdown.tactics}</span>
                  </div>

                  ${r.newSkills.length ? `<div class="xs" style="color:#38bdf8;margin-top:5px;font-weight:700">${ICONS.sparkle} Learned New Skill: ${r.newSkills.join(', ')}!</div>` : ''}
                </div>
              </div>
            `;
          }).join('')}
        </div>

        <div class="row-between" style="margin-top:14px">
          <span class="xs muted">${anyReadyRankUp ? '★ Open Squad & Builds to ascend ready heroes for permanent Global Bonuses!' : ''}</span>
          <button class="btn-primary" id="btnContinueWorld">Continue</button>
        </div>
      </div>
    `;
    this.root.querySelector('#btnContinueWorld').onclick = () => {
      sfx.tap();
      const fn = this.onSummaryContinue;
      this.close();
      if (fn) fn();
    };
  }
}
