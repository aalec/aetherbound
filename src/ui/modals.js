import { CHARACTERS, CHAR_BY_ID } from '../data/characters.js';
import { ELEMENTS } from '../data/elements.js';
import { EQUIPMENT, MATERIALS, TOWN_UPGRADES, TOME_PRICES } from '../data/items.js';
import { QUESTS } from '../data/quests.js';
import { SKILLS, TOME_SHOP_IDS } from '../data/skills.js';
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
  performRankUp,
  restAtTown,
  saveState,
  xpNeededForLevel,
} from '../engine/state.js';
import { sfx } from '../engine/sfx.js';

function pct(val) {
  return `${Math.round((val || 0) * 100)}%`;
}

function elBadge(elId) {
  const el = ELEMENTS[elId] || ELEMENTS.aether;
  return `<span class="el-badge" style="background:${el.bg};color:${el.color};border-color:${el.color}55">${el.name}</span>`;
}

export class ModalManager {
  constructor(rootEl, getState, onStateChanged, toast) {
    this.root = rootEl;
    this.getState = getState;
    this.onStateChanged = onStateChanged;
    this.toast = toast;
    this.activeModal = null;
    this.selectedCharId = 'bram';
    this.townTab = 'quests'; // 'inn' | 'gear' | 'tomes' | 'mats' | 'upgrades' | 'quests'
    this.pickingSkillSlot = null;
  }

  close() {
    this.activeModal = null;
    this.pickingSkillSlot = null;
    this.root.classList.add('hidden');
    this.root.innerHTML = '';
    this.onStateChanged();
  }

  isOpen() {
    return !!this.activeModal;
  }

  openSquad(charId) {
    if (charId) this.selectedCharId = charId;
    this.activeModal = 'squad';
    this.pickingSkillSlot = null;
    this.render();
  }

  openTown(tab = 'quests') {
    this.townTab = tab;
    this.activeModal = 'town';
    this.render();
  }

  openGlobals() {
    this.activeModal = 'globals';
    this.render();
  }

  openGuide() {
    this.activeModal = 'guide';
    this.render();
  }

  openEncounterPreview(squadDef, onFight) {
    this.activeModal = 'encounter';
    this.previewSquad = squadDef;
    this.onFightCallback = onFight;
    this.render();
  }

  openBattleSummary(summary, onContinue) {
    this.activeModal = 'summary';
    this.battleSummary = summary;
    this.onSummaryContinue = onContinue;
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

    const equipOptions = (slot) => {
      const items = state.ownedEquipment.filter(o => EQUIPMENT[o.equipId]?.slot === slot);
      return `
        <select class="eq-select" data-eq-slot="${slot}">
          <option value="">— Empty (${slot}) —</option>
          ${items.map(o => {
            const eq = EQUIPMENT[o.equipId];
            const owner = getEquippedOwner(state, o.uid);
            const ownerTag = owner && owner !== ch.id ? ` [on ${CHAR_BY_ID[owner]?.name}]` : '';
            return `<option value="${o.uid}" ${inst.equip[slot] === o.uid ? 'selected' : ''}>${eq.name} (${eq.desc})${ownerTag}</option>`;
          }).join('')}
        </select>
      `;
    };

    const renderSkillPicker = () => {
      if (this.pickingSkillSlot === null) return '';
      return `
        <div class="sub-box">
          <div class="sub-box-head">
            <strong>Choose Skill for Slot ${this.pickingSkillSlot + 1} (Freeform Build)</strong>
            <button class="btn-sm" id="closeSkillPicker">Cancel</button>
          </div>
          <div class="picker-grid">
            ${availSkills.map(sk => {
              const alreadyEquipped = inst.equippedSkills.includes(sk.id);
              return `
                <button class="picker-item ${alreadyEquipped ? 'dim' : ''}" data-pick-skill="${sk.id}">
                  <div class="row-between">
                    <strong>${sk.name}</strong>
                    ${elBadge(sk.element)}
                  </div>
                  <div class="muted xs">${sk.cost === 0 ? '+1 Focus' : `${sk.cost} Focus`} · ${sk.desc}</div>
                </button>
              `;
            }).join('')}
          </div>
        </div>
      `;
    };

    const rankUpHtml = inst.tier >= 5
      ? `<div class="rank-max">MAX TIER 5 ACHIEVED · Global Bonus ×4 Active!</div>`
      : `
        <div class="rank-panel">
          <div class="row-between">
            <strong>Rank Up → Tier ${inst.tier + 1} <span class="muted xs">(${rankCheck.cost?.label || ''})</span></strong>
            <button class="btn-primary btn-sm" id="btnRankUp" ${rankCheck.ok ? '' : 'disabled'}>
              ${rankCheck.ok ? `Rank Up (${rankCheck.cost.gold}g)` : rankCheck.reason}
            </button>
          </div>
          <div class="xs muted" style="margin-top:4px">
            Requires: Lv.${rankCheck.cost.minLevel} · ${rankCheck.cost.gold}g ·
            ${Object.entries(rankCheck.cost.mats).map(([m, q]) => {
              const have = state.materials[m] || 0;
              const col = have >= q ? '#4ade80' : '#f87171';
              return `<span style="color:${col}">${MATERIALS[m]?.name} ${have}/${q}</span>`;
            }).join(' · ')}
          </div>
          <div class="xs" style="margin-top:4px;color:#fde047">
            Permanent Global Reward: ${ch.globalLabel} (will be ×${inst.tier})
          </div>
        </div>
      `;

    this.root.innerHTML = `
      <div class="modal-card wide">
        <div class="modal-head">
          <div>
            <h2>Squad Formation &amp; Character Builder</h2>
            <div class="muted xs">Option 2 Freeform: Equip any learned skill or Tome &amp; Gear · Rank up Tiers 1–5 for permanent Global Bonuses</div>
          </div>
          <button class="btn-close" id="modalClose">✕</button>
        </div>

        <div class="formation-bar">
          <div class="form-group">
            <div class="form-label">FRONT ROW (2) — Absorbs Melee</div>
            <div class="form-slots">
              ${state.party.front.map(id => {
                const u = CHAR_BY_ID[id], ui = state.roster[id];
                return `<button class="chip-unit ${id === ch.id ? 'active' : ''}" data-select-char="${id}">
                  <span class="dot" style="background:${ELEMENTS[u.element].color}"></span>${u.name} <span class="muted">Lv.${ui.level} T${ui.tier}</span>
                </button>`;
              }).join('')}
            </div>
          </div>
          <div class="form-group">
            <div class="form-label">BACK ROW (3) — Protected Line</div>
            <div class="form-slots">
              ${state.party.back.map(id => {
                const u = CHAR_BY_ID[id], ui = state.roster[id];
                return `<button class="chip-unit ${id === ch.id ? 'active' : ''}" data-select-char="${id}">
                  <span class="dot" style="background:${ELEMENTS[u.element].color}"></span>${u.name} <span class="muted">Lv.${ui.level} T${ui.tier}</span>
                </button>`;
              }).join('')}
            </div>
          </div>
        </div>

        <div class="squad-layout">
          <div class="roster-col">
            <div class="section-lbl">Roster (${CHARACTERS.filter(c => state.roster[c.id].unlocked).length}/${CHARACTERS.length} Unlocked)</div>
            <div class="roster-list">
              ${CHARACTERS.map(c => {
                const ci = state.roster[c.id];
                const inParty = activeIds.includes(c.id);
                if (!ci.unlocked) {
                  return `<div class="roster-item locked">
                    <div class="row-between"><span>🔒 ${c.name}</span>${elBadge(c.element)}</div>
                    <div class="xs muted">${c.unlockHint || 'Quest Unlock'}</div>
                  </div>`;
                }
                return `<button class="roster-item ${c.id === ch.id ? 'selected' : ''}" data-select-char="${c.id}">
                  <div class="row-between">
                    <strong>${c.name} ${inParty ? '<span class="in-squad">IN</span>' : ''}</strong>
                    ${elBadge(c.element)}
                  </div>
                  <div class="row-between xs muted">
                    <span>Lv.${ci.level} · Tier ${ci.tier}/5</span>
                    <span>HP ${Math.round(ci.hpPct * 100)}%</span>
                  </div>
                </button>`;
              }).join('')}
            </div>
          </div>

          <div class="detail-col">
            <div class="char-header">
              <div>
                <div class="char-title">${ch.name} ${elBadge(ch.element)} <span class="tier-pill">TIER ${inst.tier}/5</span></div>
                <div class="xs muted">${ch.flavor}</div>
              </div>
              <div class="row-actions">
                ${!inFront ? `<button class="btn-sm" id="btnMoveFront">Set Front</button>` : ''}
                ${!inBack ? `<button class="btn-sm" id="btnMoveBack">Set Back</button>` : ''}
                ${(inFront || inBack) && activeIds.length > 1 ? `<button class="btn-sm" id="btnBench">Bench</button>` : ''}
              </div>
            </div>

            <div class="xp-row">
              <div class="row-between xs">
                <span><strong>Level ${inst.level}</strong> · Action XP: ${inst.xp} / ${xpNext}</span>
                <span class="muted">Lifetime: Dmg ${inst.lifetimeStats.dmgDealt} · Tank ${inst.lifetimeStats.dmgTanked} · Heal ${inst.lifetimeStats.healed} · Tac ${inst.lifetimeStats.tactics}</span>
              </div>
              <div class="prog-bar"><div class="prog-fill" style="width:${Math.min(100, Math.round(inst.xp / xpNext * 100))}%"></div></div>
            </div>

            <div class="stat-grid">
              <div class="stat-pill"><span>HP</span><strong>${stats.maxHp}</strong></div>
              <div class="stat-pill"><span>ATK</span><strong>${stats.atk}</strong></div>
              <div class="stat-pill"><span>DEF</span><strong>${stats.def}</strong></div>
              <div class="stat-pill"><span>SPD</span><strong>${stats.spd}</strong></div>
              <div class="stat-pill"><span>CRIT</span><strong>${pct(stats.crit)}</strong></div>
              <div class="stat-pill"><span>HEAL/SHD</span><strong>+${pct(stats.healPct)}/+${pct(stats.shieldPct)}</strong></div>
            </div>

            <div class="passive-box">
              <div><strong>Signature Passive — ${ch.passive.name}:</strong> <span class="muted">${ch.passive.desc}</span></div>
              <div class="xs" style="margin-top:4px;color:#fde047"><strong>Global Mastery (${inst.tier - 1}/4 Ranks):</strong> ${ch.globalLabel}</div>
            </div>

            ${rankUpHtml}

            <div class="section-lbl" style="margin-top:10px">4 Open Active Skill Slots (Click slot to swap from Learned + Owned Tomes)</div>
            <div class="equip-skills-grid">
              ${[0, 1, 2, 3].map(idx => {
                const sid = inst.equippedSkills[idx];
                const sk = sid ? SKILLS[sid] : null;
                return `<button class="skill-slot-card ${this.pickingSkillSlot === idx ? 'active' : ''}" data-slot-idx="${idx}">
                  <div class="row-between">
                    <strong>${sk ? sk.name : '+ Empty Slot'}</strong>
                    ${sk ? elBadge(sk.element) : ''}
                  </div>
                  <div class="xs muted">${sk ? `${sk.cost === 0 ? '+1 FOC' : sk.cost + ' FOC'} · ${sk.desc}` : 'Tap to equip any skill/tome'}</div>
                </button>`;
              }).join('')}
            </div>

            ${renderSkillPicker()}

            <div class="section-lbl" style="margin-top:10px">Equipment Loadout (Build Tank / Healer / Striker / Speed)</div>
            <div class="equip-row">
              ${equipOptions('weapon')}
              ${equipOptions('armor')}
              ${equipOptions('accessory')}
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
          // Swap out the last slot of that row (move to bench or other row if space)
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
          this.toast(`${ch.name} ascended to Tier ${res.newTier}! Global Bonus upgraded!`, '#facc15');
          this.render();
        }
      };
    }

    this.root.querySelectorAll('[data-slot-idx]').forEach(btn => {
      btn.onclick = () => {
        sfx.tap();
        this.pickingSkillSlot = Number(btn.dataset.slotIdx);
        this.render();
      };
    });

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
        // Remove duplicate if already equipped in another slot
        const existingIdx = inst.equippedSkills.indexOf(skId);
        if (existingIdx !== -1 && existingIdx !== idx) {
          const prev = inst.equippedSkills[idx];
          inst.equippedSkills[idx] = skId;
          if (prev) inst.equippedSkills[existingIdx] = prev;
          else inst.equippedSkills.splice(existingIdx, 1);
        } else {
          inst.equippedSkills[idx] = skId;
        }
        inst.equippedSkills = inst.equippedSkills.filter(Boolean);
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
    const tabs = [
      { id: 'quests', label: 'Quests' },
      { id: 'inn', label: 'Inn & Rest' },
      { id: 'gear', label: 'Equipment' },
      { id: 'tomes', label: 'Skill Tomes' },
      { id: 'mats', label: 'Materials' },
      { id: 'upgrades', label: 'Town Upgrades' },
    ];

    let bodyHtml = '';
    if (this.townTab === 'inn') {
      bodyHtml = `
        <div class="sub-box">
          <h3>Hearthhaven Inn &amp; Camp</h3>
          <p class="muted" style="margin:6px 0 12px">
            Resting fully restores HP across your entire roster and respawns all open-world Material Nodes and cleared Enemy Squads so you can train new characters or farm Rank-Up materials.
          </p>
          <button class="btn-primary" id="btnRestTown">Rest &amp; Respawn World (Free)</button>
        </div>
        <div class="sub-box" style="margin-top:10px">
          <h4>Your Material Satchel</h4>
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
      bodyHtml = `<div class="quest-list">
        ${QUESTS.map(q => {
          const p = getQuestProgress(state, q);
          return `
            <div class="quest-card ${p.completed ? 'done' : p.ready ? 'ready' : ''}">
              <div class="row-between">
                <strong>${q.title} <span class="tier-mini">${q.tierHint}</span></strong>
                ${p.completed
                  ? `<span class="badge-done">COMPLETED</span>`
                  : p.ready
                    ? `<button class="btn-primary btn-sm" data-claim-quest="${q.id}">Claim Reward!</button>`
                    : `<span class="muted xs">${p.current} / ${p.target}</span>`}
              </div>
              <div class="xs muted" style="margin:4px 0">${q.desc}</div>
              <div class="xs" style="color:#7dd3fc">Reward: ${q.rewardText}</div>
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
      bodyHtml = `<div class="muted xs" style="margin-bottom:8px">Skill Tomes are reusable forever — equip them onto ANY character in Squad &amp; Builds!</div>
      <div class="shop-grid">
        ${TOME_SHOP_IDS.map(sid => {
          const sk = SKILLS[sid];
          const owned = state.ownedTomes.includes(sid);
          const price = getShopPrice(state, TOME_PRICES[sid]);
          return `
            <div class="shop-card">
              <div class="row-between">
                <strong>${sk.name}</strong>
                ${elBadge(sk.element)}
              </div>
              <div class="xs muted" style="margin:4px 0 8px">${sk.cost === 0 ? '+1 FOC' : sk.cost + ' FOC'} · ${sk.desc}</div>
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
          return `
            <div class="shop-card">
              <div class="row-between">
                <strong><span class="dot" style="background:${m.color}"></span>${m.name}</strong>
                <span class="xs muted">Have: ${state.materials[m.id] || 0}</span>
              </div>
              <div class="xs muted" style="margin:4px 0 8px">${m.desc}</div>
              <div class="row-between">
                <span class="xs muted">Rank-up material</span>
                <button class="btn-primary btn-sm" data-buy-mat="${m.id}" ${state.gold < price ? 'disabled' : ''}>Buy 1 (${price}g)</button>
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
                    ? `<span class="xs muted">Requires Lv.1</span>`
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
            <div class="xs muted">Gold: <strong style="color:#facc15">${state.gold}g</strong>${globals.shopDiscountPct > 0 ? ` · Global Shop Discount: -${pct(globals.shopDiscountPct)}` : ''}</div>
          </div>
          <button class="btn-close" id="modalClose">✕</button>
        </div>

        <div class="tab-bar">
          ${tabs.map(t => `<button class="tab-btn ${this.townTab === t.id ? 'active' : ''}" data-town-tab="${t.id}">${t.label}</button>`).join('')}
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
          this.toast(res.unlockedChar ? `Quest Complete! ${res.unlockedChar} joined your roster!` : `Quest Complete: ${res.quest.title}!`, '#facc15');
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
        const res = buyMaterial(state, btn.dataset.buyMat);
        if (res.ok) { sfx.pickup(); this.render(); }
      };
    });

    this.root.querySelectorAll('[data-buy-upg]').forEach(btn => {
      btn.onclick = () => {
        const res = buyTownUpgrade(state, btn.dataset.buyUpg);
        if (res.ok) { sfx.rankUp(); this.toast('Town Upgrade built! Permanent Global Bonus active!', '#facc15'); this.render(); }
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
            <div class="xs muted">Earned by ranking up ANY character (Tiers 2–5) and building Town Upgrades — always active!</div>
          </div>
          <button class="btn-close" id="modalClose">✕</button>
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
            ? `<div class="muted xs" style="padding:10px">No Global Bonuses unlocked yet — level any character to Lv.4 and Rank Up to Tier 2, or build a Town Upgrade!</div>`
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
          <button class="btn-close" id="modalClose">✕</button>
        </div>
        <div class="guide-body xs">
          <p><strong>Movement (Mac &amp; iPhone):</strong> Tap/click anywhere on the world map to walk there, or use <code>WASD</code> / Arrow keys. Walk over glowing Material Nodes &amp; Chests to collect them.</p>
          <p><strong>Elements:</strong> <code>Water &gt; Fire &gt; Wind &gt; Earth &gt; Water</code> (<code>1.5×</code> Weak / <code>0.75×</code> Resist). <strong>Aether</strong> is <code>1.0×</code> Neutral vs everything. <strong>Prism</strong> is Volatile: <code>1.5×</code> dealt AND taken vs all 4 core elements + Prism!</p>
          <p><strong>Elemental Reactions:</strong> Skills apply a <em>Prime</em> (Soaked, Scorched, Gale, Earthed). Hitting a Primed target with a second element detonates a Reaction (Wildfire row burn, Steam weaken, Mire timeline pushback, Sandstorm DEF shred, Magma burst, Frost slow, or Prism Shatter +1 Focus).</p>
          <p><strong>5v5 Formation &amp; Focus:</strong> 2 Front + 3 Back. Melee skills must hit Front Row while Front lives. Basic skills build <code>+1 Focus</code>; heavy skills spend <code>1–3 Focus</code>. Hit a <strong>CHARGING</strong> boss with its weakness or a Reaction to interrupt it!</p>
          <p><strong>Action-Based XP:</strong> Characters only gain XP from what they actually do in battle (Damage Dealt, Damage Tanked/Mitigated, Effective Healing/Shields, and Tactical Primes/Buffs/Interrupts).</p>
          <p><strong>Tiers 1–5:</strong> Rank up characters up to 4 times (Tier 1 → 5) to scale stats, evolve visuals, and permanently unlock their unique Global Bonus for your whole account. Story climax targets Tier 3; Tiers 4–5 are endgame mastery.</p>
          <div style="margin-top:12px;display:flex;justify-content:flex-end">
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
    const sq = this.previewSquad;
    this.root.innerHTML = `
      <div class="modal-card">
        <div class="modal-head">
          <div>
            <h2>${sq.name} ${sq.boss ? '<span class="tier-pill">BOSS</span>' : ''}</h2>
            <div class="xs muted">Recommended: Tier ${sq.tier} · Enemy Lv.${sq.level} · Rewards: ${sq.gold}g + Materials</div>
          </div>
          <button class="btn-close" id="modalClose">✕</button>
        </div>
        <div class="section-lbl">Enemy Formation (${sq.units.length} Units)</div>
        <div class="preview-units">
          ${sq.units.map(u => `
            <div class="preview-unit">
              <div class="row-between">
                <strong>${u.name}</strong>
                ${elBadge(u.element)}
              </div>
              <div class="xs muted">${u.row.toUpperCase()} Row · HP ${u.hp} · SPD ${u.spd}${u.isBoss ? ' · TELEGRAPH BOSS' : ''}</div>
            </div>
          `).join('')}
        </div>
        <div class="row-between" style="margin-top:14px">
          <button class="btn-sm" id="btnSwapSquad">Adjust Squad First</button>
          <button class="btn-primary" id="btnStartBattle">Engage 5v5 Battle!</button>
        </div>
      </div>
    `;
    this.root.querySelector('#modalClose').onclick = () => this.close();
    this.root.querySelector('#btnSwapSquad').onclick = () => this.openSquad();
    this.root.querySelector('#btnStartBattle').onclick = () => {
      const fn = this.onFightCallback;
      this.close();
      if (fn) fn(sq);
    };
  }

  renderSummaryModal() {
    const s = this.battleSummary;
    this.root.innerHTML = `
      <div class="modal-card wide">
        <div class="modal-head">
          <div>
            <h2 style="color:${s.won ? '#4ade80' : '#f87171'}">${s.won ? 'VICTORY!' : 'DEFEATED — Returned to Hearthhaven'}</h2>
            <div class="xs muted">${s.squadName} ${s.won ? `· +${s.goldEarned}g` : '· Squad healed at Inn; partial Action XP kept!'}</div>
          </div>
        </div>

        ${s.won && Object.keys(s.matsEarned).length ? `
          <div class="mat-chips" style="margin-bottom:10px">
            <span class="xs muted">Loot:</span>
            <span class="mat-chip"><strong>+${s.goldEarned}g</strong></span>
            ${Object.entries(s.matsEarned).map(([m, q]) => `
              <span class="mat-chip"><span class="dot" style="background:${MATERIALS[m]?.color || '#fff'}"></span>+${q} ${MATERIALS[m]?.name}</span>
            `).join('')}
          </div>
        ` : ''}

        <div class="section-lbl">Action-Based XP Breakdown</div>
        <div class="xp-report-list">
          ${s.xpReports.map(r => `
            <div class="xp-report-card">
              <div class="row-between">
                <strong>${r.name} ${elBadge(r.element)} <span class="muted">Lv.${r.newLevel}</span></strong>
                <strong style="color:#facc15">+${r.xpGained} XP ${r.levelsGained > 0 ? `<span class="lvup">LEVEL UP +${r.levelsGained}!</span>` : ''}</strong>
              </div>
              <div class="xs muted" style="margin-top:3px">
                Damage: ${r.breakdown.dmg} · Tank/Block: ${r.breakdown.tank} · Effective Heal/Shield: ${r.breakdown.heal} · Tactics/Primes: ${r.breakdown.tactics}
              </div>
              ${r.newSkills.length ? `<div class="xs" style="color:#38bdf8;margin-top:2px">Learned: ${r.newSkills.join(', ')}!</div>` : ''}
            </div>
          `).join('')}
        </div>

        <div style="margin-top:14px;display:flex;justify-content:flex-end;gap:8px">
          <button class="btn-primary" id="btnContinueWorld">Continue</button>
        </div>
      </div>
    `;
    this.root.querySelector('#btnContinueWorld').onclick = () => {
      const fn = this.onSummaryContinue;
      this.close();
      if (fn) fn();
    };
  }
}
