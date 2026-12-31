/**
 * Meta Sanctuary Hub & Aether Spire Hall UI.
 *
 * Provides the top-level realm gateway where players choose between:
 *  1. Campaign Realms (Overworld Maps 1–20 + Illustrated World Atlas)
 *  2. The Aether Spire (Standalone Infinite Tower Staging Hall, accessible anytime)
 */
import { CHARACTERS, CHAR_BY_ID } from '../data/characters.js';
import { ELEMENTS } from '../data/elements.js';
import { TOWER_MAX_DESIGNED_FLOOR, getTowerFloorSquad } from '../data/tower.js';
import { MAPS, getMap } from '../data/world.js';
import { BATTLE_MODIFIERS } from '../engine/battle.js';
import { renderCharacterAvatarDataUrl } from '../engine/sprites.js';
import {
  computeGlobalBonuses,
  getActivePartyIds,
  getLeaderId,
  getMapExploration,
  getPartyAvgLevel,
} from '../engine/state.js';

function isMapUnlocked(state, mapId) {
  return (state.unlockedMaps || ['map_1']).includes(mapId);
}

const avatarCache = new Map();
function getAvatar(def, tier = 1, size = 44) {
  const key = `${def.id}:${tier}:${size}`;
  if (!avatarCache.has(key)) {
    avatarCache.set(key, renderCharacterAvatarDataUrl(def, tier, size));
  }
  return avatarCache.get(key);
}

function esc(s) {
  return String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function fmtNum(v) {
  return Math.round(v || 0).toLocaleString('en-US');
}

function modInfo(modId) {
  if (!modId) return null;
  const m = BATTLE_MODIFIERS[modId];
  return m ? { id: modId, ...m } : null;
}

function muteIconSvg(muted) {
  return muted
    ? '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="display:block"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><line x1="22" y1="9" x2="16" y2="15"/><line x1="16" y1="9" x2="22" y2="15"/></svg>'
    : '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="display:block"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14"/></svg>';
}

function crestSvg() {
  return `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <polygon points="12,2.5 20.5,12 12,21.5 3.5,12" fill="rgba(56,189,248,0.18)" stroke="#38bdf8" stroke-width="1.8" stroke-linejoin="round"/>
    <polygon points="12,6.5 16.5,12 12,17.5 7.5,12" fill="#38bdf8" opacity="0.85"/>
  </svg>`;
}

/** Crisp Botanical panoramic illustration for the Campaign Realms portal card. */
function worldPortalArtSvg() {
  return `<svg class="portal-art-svg" viewBox="0 0 480 184" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
    <defs>
      <linearGradient id="wpSky" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#17384a"/>
        <stop offset="52%" stop-color="#28666e"/>
        <stop offset="100%" stop-color="#4e8c72"/>
      </linearGradient>
      <radialGradient id="wpSun" cx="0.74" cy="0.28" r="0.45">
        <stop offset="0%" stop-color="#fef3c7" stop-opacity="0.72"/>
        <stop offset="45%" stop-color="#86efac" stop-opacity="0.22"/>
        <stop offset="100%" stop-color="#86efac" stop-opacity="0"/>
      </radialGradient>
      <linearGradient id="wpHillBack" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#29595c"/>
        <stop offset="100%" stop-color="#1a3b42"/>
      </linearGradient>
      <linearGradient id="wpHillMid" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#35725c"/>
        <stop offset="100%" stop-color="#1f493e"/>
      </linearGradient>
      <linearGradient id="wpHillFront" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#488c63"/>
        <stop offset="100%" stop-color="#1a392f"/>
      </linearGradient>
      <linearGradient id="wpRoad" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="#e7d9b5" stop-opacity="0.82"/>
        <stop offset="100%" stop-color="#a89974" stop-opacity="0.45"/>
      </linearGradient>
    </defs>
    <rect width="480" height="184" fill="url(#wpSky)"/>
    <rect width="480" height="184" fill="url(#wpSun)"/>
    <circle cx="356" cy="48" r="20" fill="#fef3c7" opacity="0.25"/>
    <circle cx="356" cy="48" r="11" fill="#fef9c3" opacity="0.65"/>

    <!-- Soft drifting clouds -->
    <g fill="#d1fae5" opacity="0.16">
      <ellipse cx="105" cy="42" rx="46" ry="11"/>
      <ellipse cx="132" cy="37" rx="28" ry="9"/>
      <ellipse cx="290" cy="32" rx="38" ry="8"/>
    </g>

    <!-- Distant mountain silhouette -->
    <path d="M0 124 L62 74 L126 108 L194 64 L268 104 L344 76 L418 102 L480 68 L480 184 L0 184 Z" fill="url(#wpHillBack)"/>
    <!-- Mid rolling highlands -->
    <path d="M0 136 Q95 96 196 122 T388 112 Q440 102 480 120 L480 184 L0 184 Z" fill="url(#wpHillMid)"/>

    <!-- Distant citadel / watchtower on ridge -->
    <g transform="translate(324, 78)" opacity="0.92">
      <rect x="-8" y="8" width="16" height="24" rx="1" fill="#234848" stroke="#99f6e4" stroke-opacity="0.28" stroke-width="1"/>
      <polygon points="-11,9 0,-6 11,9" fill="#3b7a6c"/>
      <circle cx="0" cy="-9" r="2.2" fill="#fde68a"/>
      <rect x="-2" y="15" width="4" height="5" rx="1" fill="#fef08a" opacity="0.85"/>
    </g>

    <!-- Foreground verdant meadow & winding trail -->
    <path d="M0 144 Q120 122 246 146 T480 138 L480 184 L0 184 Z" fill="url(#wpHillFront)"/>
    <path d="M168 184 Q202 152 248 144 T326 106 L334 108 Q286 144 252 154 T202 184 Z" fill="url(#wpRoad)"/>

    <!-- Crisp pine clusters -->
    <g fill="#16352c" stroke="#7dd3fc" stroke-opacity="0.12" stroke-width="0.8">
      <polygon points="48,156 59,122 70,156"/>
      <polygon points="66,162 80,116 94,162"/>
      <polygon points="88,158 98,130 108,158"/>
      <polygon points="392,158 406,118 420,158"/>
      <polygon points="416,164 432,110 448,164"/>
      <polygon points="442,160 454,128 466,160"/>
    </g>

    <!-- Compass rose watermark -->
    <g transform="translate(66, 52)" opacity="0.26" stroke="#d1fae5" stroke-width="1.2" fill="none">
      <circle cx="0" cy="0" r="18"/>
      <path d="M0 -24 L4 -4 L24 0 L4 4 L0 24 L-4 4 L-24 0 L-4 -4 Z" fill="#d1fae5" fill-opacity="0.2"/>
    </g>
  </svg>`;
}

/** Celestial Convergence panoramic illustration for the Aether Spire portal card. */
function spirePortalArtSvg() {
  return `<svg class="portal-art-svg" viewBox="0 0 480 184" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
    <defs>
      <linearGradient id="spSky" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#13102b"/>
        <stop offset="55%" stop-color="#261c4c"/>
        <stop offset="100%" stop-color="#1b2c42"/>
      </linearGradient>
      <radialGradient id="spAura" cx="0.5" cy="0.46" r="0.48">
        <stop offset="0%" stop-color="#e879f9" stop-opacity="0.42"/>
        <stop offset="48%" stop-color="#38bdf8" stop-opacity="0.2"/>
        <stop offset="100%" stop-color="#0f172a" stop-opacity="0"/>
      </radialGradient>
      <linearGradient id="spMonolith" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="#fef08a"/>
        <stop offset="42%" stop-color="#e879f9"/>
        <stop offset="100%" stop-color="#38bdf8"/>
      </linearGradient>
      <linearGradient id="spBeam" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#fef08a" stop-opacity="0.55"/>
        <stop offset="100%" stop-color="#e879f9" stop-opacity="0"/>
      </linearGradient>
    </defs>
    <rect width="480" height="184" fill="url(#spSky)"/>
    <rect width="480" height="184" fill="url(#spAura)"/>

    <!-- Ascending aether beam -->
    <polygon points="216,0 264,0 286,184 194,184" fill="url(#spBeam)" opacity="0.34"/>

    <!-- Starfield motes -->
    <g fill="#fef9c3">
      <circle cx="58" cy="36" r="1.4" opacity="0.7"/>
      <circle cx="114" cy="64" r="1.1" opacity="0.5"/>
      <circle cx="156" cy="28" r="1.7" opacity="0.8"/>
      <circle cx="328" cy="34" r="1.5" opacity="0.75"/>
      <circle cx="378" cy="62" r="1.2" opacity="0.55"/>
      <circle cx="424" cy="30" r="1.6" opacity="0.7"/>
      <circle cx="92" cy="112" r="1.2" opacity="0.45"/>
      <circle cx="394" cy="108" r="1.4" opacity="0.5"/>
    </g>

    <!-- Orbital convergence rings -->
    <g transform="translate(240, 86)" fill="none">
      <ellipse cx="0" cy="0" rx="116" ry="26" stroke="#38bdf8" stroke-opacity="0.34" stroke-width="1.3" transform="rotate(-11)"/>
      <ellipse cx="0" cy="0" rx="88" ry="21" stroke="#facc15" stroke-opacity="0.46" stroke-width="1.4" stroke-dasharray="14 8" transform="rotate(9)"/>
      <ellipse cx="0" cy="48" rx="64" ry="14" stroke="#e879f9" stroke-opacity="0.44" stroke-width="1.5"/>
    </g>

    <!-- Twilight cloud shelf -->
    <path d="M0 148 Q84 126 168 144 T342 140 Q420 128 480 146 L480 184 L0 184 Z" fill="#171f36" opacity="0.9"/>
    <path d="M0 162 Q122 144 240 160 T480 156 L480 184 L0 184 Z" fill="#101826"/>

    <!-- Towering Crystalline Spire -->
    <g transform="translate(240, 92)">
      <!-- Side floating obelisk shards -->
      <polygon points="-58,28 -48,-6 -40,28 -49,40" fill="#38bdf8" fill-opacity="0.36" stroke="#7dd3fc" stroke-opacity="0.55" stroke-width="1"/>
      <polygon points="58,22 49,-12 41,22 50,34" fill="#e879f9" fill-opacity="0.36" stroke="#f0abfc" stroke-opacity="0.55" stroke-width="1"/>
      <!-- Main Spire -->
      <polygon points="0,-78 24,18 14,76 -14,76 -24,18" fill="url(#spMonolith)" stroke="#0f172a" stroke-width="1.8" stroke-linejoin="round"/>
      <polygon points="0,-78 0,76 -14,76 -24,18" fill="#0f172a" opacity="0.22"/>
      <polygon points="0,-78 6,-12 0,32 -6,-12" fill="#ffffff" opacity="0.35"/>
      <!-- Crown star -->
      <circle cx="0" cy="-78" r="5" fill="#fef08a"/>
      <circle cx="0" cy="-78" r="12" fill="#fef08a" opacity="0.28"/>
    </g>
  </svg>`;
}

function renderHeroStripMarkup(state) {
  const activeIds = getActivePartyIds(state);
  const leaderId = getLeaderId(state);
  return activeIds.map(id => {
    const def = CHAR_BY_ID[id];
    const inst = state.roster[id];
    if (!def || !inst) return '';
    const el = ELEMENTS[def.element] || ELEMENTS.aether;
    const isFront = state.party.front.includes(id);
    const isLeader = id === leaderId;
    const hpRatio = Math.max(0, Math.min(1, inst.hpPct ?? 1));
    const hpPct = Math.round(hpRatio * 100);
    const hpColor = hpRatio > 0.55 ? '#22c55e' : hpRatio > 0.25 ? '#f59e0b' : '#ef4444';
    const avatarUrl = getAvatar(def, inst.tier, 44);
    return `<button class="mini-card ${isLeader ? 'is-leader' : ''}" data-hub-char="${id}" title="${esc(def.name)} · Click to edit build">
      <div style="display:flex;align-items:center;gap:7px;width:100%">
        ${avatarUrl
          ? `<img class="avatar-thumb avatar-sm" src="${avatarUrl}" alt="${esc(def.name)}" style="border-color:${el.color}88" />`
          : `<span class="avatar-thumb avatar-sm" style="display:inline-flex;align-items:center;justify-content:center;background:${el.bg};border-color:${el.color}88;color:${el.color};font-weight:800;font-size:12px">${esc(def.name[0])}</span>`}
        <div style="flex:1;min-width:0;display:flex;flex-direction:column;gap:3px">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:4px">
            <strong style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-size:12px">${isLeader ? '<span class="mini-lead-star" aria-label="Leader">★</span> ' : ''}${esc(def.name)}</strong>
            <span class="xs muted">T${inst.tier}</span>
          </div>
          <div class="mini-hp"><div style="width:${hpPct}%;background:${hpColor}"></div></div>
          <div style="display:flex;align-items:center;justify-content:space-between;font-size:10.5px" class="xs muted">
            <span>${isFront ? 'Front' : 'Back'} · Lv.${inst.level}</span>
            <span style="color:${el.color};font-weight:700">${el.name}</span>
          </div>
        </div>
      </div>
    </button>`;
  }).join('');
}

/**
 * Renders the top-level Meta Sanctuary Hub (Campaign Realms vs. Aether Spire).
 */
export function renderSanctuaryHub(containerEl, state, cbs) {
  if (!containerEl) return;
  const map = getMap(state.currentMapId);
  const exp = getMapExploration(state, map.id);
  const expPct = exp.total > 0 ? Math.round((exp.found / exp.total) * 100) : 0;
  const unlockedMaps = MAPS.filter(m => isMapUnlocked(state, m.id)).length;
  const actRoman = map.index > 10 ? 'II' : 'I';
  const actName = map.index > 10 ? 'The Deep Convergence' : 'The Frontier';
  const avgLv = getPartyAvgLevel(state);
  const g = computeGlobalBonuses(state);
  const unlockedHeroes = CHARACTERS.filter(c => state.roster[c.id]?.unlocked).length;
  const activeIds = getActivePartyIds(state);

  const highest = Math.max(0, Number(state.tower?.highestFloor) || 0);
  const nextFloor = Math.min(TOWER_MAX_DESIGNED_FLOOR, highest + 1);
  const nextSq = getTowerFloorSquad(nextFloor);
  const m20Cleared = Boolean(state.firstClearedEnemies?.m20_boss_1 || state.unlockedSystems?.endgamePin || highest > 0);
  const readyQuests = cbs.readyQuestCount || 0;
  const atlasAlerts = cbs.atlasAlertCount || 0;
  const worldAlerts = readyQuests + atlasAlerts;

  containerEl.innerHTML = `
    <div class="hub-frame">
      <header class="hub-header">
        <div class="hub-brand-block">
          <div class="hub-crest">${crestSvg()}</div>
          <div>
            <h1 class="hub-title">Aetherbound</h1>
            <div class="hub-subtitle">Convergence Sanctuary · Choose Your Realm</div>
          </div>
        </div>
        <div class="hub-utility">
          <span class="wallet-pill" title="Silver &amp; Gold">
            <span class="cur-val cur-silver"><span class="cur-dot"></span>${fmtNum(state.silver || 0)}S</span>
            <span class="cur-val cur-gold"><span class="cur-dot"></span>${fmtNum(state.gold || 0)}G</span>
          </span>
          <span class="lv-pill">Lv.${avgLv}</span>
          <button class="nav-btn" id="hubBtnSquad" title="Squad &amp; Builds (P)">Squad</button>
          <button class="nav-btn" id="hubBtnGlobals" title="Global Bonuses (G)">Globals${g.sources.length ? ` <span class="nav-count">· ${g.sources.length}</span>` : ''}</button>
          <button class="nav-btn" id="hubBtnGuide" title="Guide &amp; Save (?)">?</button>
          <button class="nav-btn" id="hubBtnMute" title="${cbs.muted ? 'Unmute Audio' : 'Mute Audio'}" aria-label="${cbs.muted ? 'Unmute Audio' : 'Mute Audio'}">${muteIconSvg(cbs.muted)}</button>
        </div>
      </header>

      <div class="hub-scroll">
        <div class="hub-realm-grid">
          <article class="hub-portal-card is-world">
            <div class="portal-banner" id="hubBannerWorld" role="button" tabindex="0" aria-label="Enter Campaign World">
              ${worldPortalArtSvg()}
              <div class="portal-banner-scrim"></div>
              <div class="portal-badge-row">
                <span class="portal-pill is-world-pill">ACT ${actRoman} · ${unlockedMaps}/${MAPS.length} MAPS</span>
                ${worldAlerts > 0 ? `<span class="portal-pill is-alert">${readyQuests > 0 ? `${readyQuests} Ready` : `${atlasAlerts} Alert`}</span>` : ''}
              </div>
              <div class="portal-banner-title">
                <h2>Campaign Realms</h2>
                <span>${actName} · Overworld &amp; Atlas</span>
              </div>
            </div>
            <div class="portal-body">
              <div class="portal-stat-line">
                <span class="portal-stat-label">Active Region</span>
                <strong class="portal-stat-val">Map ${map.index} · ${esc(map.name)}</strong>
              </div>
              <div class="portal-stat-line">
                <span class="portal-stat-label">Exploration</span>
                <span class="portal-stat-val">${expPct}% <span class="muted">(${exp.found}/${exp.total}) · Rec. Lv.${map.recLevel}</span></span>
              </div>
              <div class="portal-prog-track"><div class="portal-prog-fill is-world" style="width:${expPct}%"></div></div>
              <p class="portal-desc">Roam the open regions, claim chests &amp; bounties, recruit new heroes, and chart all 20 maps across Act I and Act II.</p>
              <div class="portal-actions">
                <button class="btn-primary portal-cta" id="hubEnterWorld">Enter Map ${map.index}</button>
                <button class="btn-ghost" id="hubOpenAtlas">World Atlas</button>
              </div>
            </div>
          </article>

          <article class="hub-portal-card is-spire">
            <div class="portal-banner" id="hubBannerSpire" role="button" tabindex="0" aria-label="Enter The Aether Spire">
              ${spirePortalArtSvg()}
              <div class="portal-banner-scrim"></div>
              <div class="portal-badge-row">
                <span class="portal-pill is-spire-pill">ENDLESS TOWER</span>
                <span class="portal-pill is-best-pill">${highest > 0 ? `BEST F${highest}` : 'FLOORS 1–100+'}</span>
              </div>
              <div class="portal-banner-title">
                <h2>The Aether Spire</h2>
                <span>Infinite Convergence Gauntlet</span>
              </div>
            </div>
            <div class="portal-body">
              <div class="portal-stat-line">
                <span class="portal-stat-label">Next Floor</span>
                <strong class="portal-stat-val">Floor ${nextFloor} · ${esc(nextSq.name)}</strong>
              </div>
              <div class="portal-stat-line">
                <span class="portal-stat-label">Ascent Progress</span>
                <span class="portal-stat-val">${highest} / ${TOWER_MAX_DESIGNED_FLOOR} <span class="muted">${m20Cleared ? '· Endgame Ready' : '· Rec. T5 Lv.100+'}</span></span>
              </div>
              <div class="portal-prog-track"><div class="portal-prog-fill is-spire" style="width:${Math.min(100, Math.round((highest / TOWER_MAX_DESIGNED_FLOOR) * 100))}%"></div></div>
              <p class="portal-desc">${m20Cleared
                ? 'Challenge smoothly scaling boss councils, shadow squads, and regional modifiers with hands-free Auto-Climb.'
                : 'Open anytime from the Sanctuary — preview multi-boss trials, test squad synergies, or climb from Floor 1 without traveling to Map 20.'}</p>
              <div class="portal-actions">
                <button class="btn-spire portal-cta" id="hubEnterSpire">Enter The Spire</button>
              </div>
            </div>
          </article>
        </div>

        <section class="hub-squad-panel">
          <div class="hub-squad-head">
            <span>Active Squad <span class="muted">· ${activeIds.length}/5 deployed · ${unlockedHeroes}/${CHARACTERS.length} recruited</span></span>
            <button class="btn-ghost btn-sm" id="hubEditSquad">Manage Squad</button>
          </div>
          <div class="squad-mini-row">
            ${renderHeroStripMarkup(state)}
          </div>
        </section>
      </div>
    </div>
  `;

  const bind = (id, fn) => {
    const el = containerEl.querySelector(`#${id}`);
    if (el) el.onclick = () => fn();
  };
  const bindBanner = (id, fn) => {
    const el = containerEl.querySelector(`#${id}`);
    if (!el) return;
    el.onclick = () => fn();
    el.onkeydown = (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        fn();
      }
    };
  };

  bind('hubEnterWorld', () => cbs.onEnterWorld());
  bindBanner('hubBannerWorld', () => cbs.onEnterWorld());
  bind('hubOpenAtlas', () => cbs.onOpenAtlas());
  bind('hubEnterSpire', () => cbs.onEnterSpire());
  bindBanner('hubBannerSpire', () => cbs.onEnterSpire());
  bind('hubBtnSquad', () => cbs.onOpenSquad(null));
  bind('hubEditSquad', () => cbs.onOpenSquad(null));
  bind('hubBtnGlobals', () => cbs.onOpenGlobals());
  bind('hubBtnGuide', () => cbs.onOpenGuide());
  bind('hubBtnMute', () => cbs.onToggleMute());

  containerEl.querySelectorAll('[data-hub-char]').forEach(btn => {
    btn.onclick = () => cbs.onOpenSquad(btn.dataset.hubChar);
  });
}

/**
 * Renders the standalone Aether Spire Area (Tower Staging Hall).
 */
export function renderSpireHall(containerEl, state, selectedFloor, cbs) {
  if (!containerEl) return;
  const highest = Math.max(0, Number(state.tower?.highestFloor) || 0);
  const maxSelectable = Math.max(1, highest + 1);
  const floor = Math.max(1, Math.min(maxSelectable, Math.floor(Number(selectedFloor) || Math.min(TOWER_MAX_DESIGNED_FLOOR, highest + 1))));
  const sq = getTowerFloorSquad(floor);
  const mod = modInfo(sq.battleModifier);
  const front = sq.units.filter(u => u.row === 'front');
  const back = sq.units.filter(u => u.row !== 'front');
  const affixes = sq.towerAffixes || [];
  const activeIds = getActivePartyIds(state);
  const avgLv = getPartyAvgLevel(state);
  const g = computeGlobalBonuses(state);
  const isMilestone = floor % 10 === 0;
  const m20Cleared = Boolean(state.firstClearedEnemies?.m20_boss_1 || state.unlockedSystems?.endgamePin || highest > 0);

  const milestones = [1, 10, 20, 30, 40, 50, 60, 70, 80, 90, 100].filter(m => m <= Math.max(10, Math.min(100, Math.ceil((maxSelectable + 1) / 10) * 10)));

  const enemyChip = (u) => {
    const el = ELEMENTS[u.element] || ELEMENTS.aether;
    const tag = u.isBoss ? '<span class="boss-tag">Boss</span>' : u.isGuardian ? '<span class="boss-tag">Guard</span>' : '';
    return `
      <div class="enc-enemy">
        <span class="el-dot" style="background:${el.color}" aria-hidden="true"></span>
        <span>${esc(u.name)}</span>
        ${tag}
        <span class="xs muted">${el.name}</span>
      </div>
    `;
  };

  containerEl.innerHTML = `
    <div class="spire-frame">
      <header class="hub-header spire-header">
        <div class="hub-brand-block">
          <button class="btn-ghost btn-sm spire-back-btn" id="spireBtnBackHub" title="Return to Sanctuary Hub (H)">← Sanctuary</button>
          <div>
            <h1 class="hub-title spire-title-row">The Aether Spire <span class="autospar-pill">BEST F${highest}</span></h1>
            <div class="hub-subtitle">Infinite Convergence Tower · Accessible From Any Region</div>
          </div>
        </div>
        <div class="hub-utility">
          <span class="wallet-pill" title="Silver &amp; Gold">
            <span class="cur-val cur-silver"><span class="cur-dot"></span>${fmtNum(state.silver || 0)}S</span>
            <span class="cur-val cur-gold"><span class="cur-dot"></span>${fmtNum(state.gold || 0)}G</span>
          </span>
          <span class="lv-pill">Lv.${avgLv}</span>
          <button class="nav-btn" id="spireBtnSquad" title="Squad &amp; Builds (P)">Squad</button>
          <button class="nav-btn" id="spireBtnGlobals" title="Global Bonuses (G)">Globals${g.sources.length ? ` <span class="nav-count">· ${g.sources.length}</span>` : ''}</button>
          <button class="nav-btn" id="spireBtnGuide" title="Guide &amp; Save (?)">?</button>
          <button class="nav-btn" id="spireBtnMute" title="${cbs.muted ? 'Unmute Audio' : 'Mute Audio'}" aria-label="${cbs.muted ? 'Unmute Audio' : 'Mute Audio'}">${muteIconSvg(cbs.muted)}</button>
        </div>
      </header>

      <div class="spire-scroll">
        <div class="spire-stage-grid">
          <section class="spire-panel spire-ascent-panel">
            <div class="spire-floor-hero">
              <div class="spire-hero-art">${spirePortalArtSvg()}</div>
              <div class="spire-hero-scrim"></div>
              <div class="spire-hero-content">
                <div class="spire-hero-eyebrow">
                  <span class="portal-pill is-spire-pill">FLOOR ${floor}</span>
                  ${isMilestone ? '<span class="portal-pill is-best-pill">MILESTONE COUNCIL</span>' : ''}
                  ${floor <= highest ? '<span class="portal-pill is-cleared-pill">CLEARED</span>' : '<span class="portal-pill is-new-pill">FIRST CLEAR</span>'}
                </div>
                <h2 class="spire-floor-name">${esc(sq.name)}</h2>
              </div>
            </div>

            ${(!m20Cleared && avgLv < 85) ? `
              <div class="spire-advisory">
                <strong>Endgame Gauntlet (Rec. Tier 5 · Lv.100+)</strong> — Floor 1 is calibrated for late-campaign squads, but you can inspect or challenge the Spire anytime to test builds.
              </div>
            ` : ''}

            <div class="tower-controls spire-controls">
              <button class="btn-ghost btn-sm" id="spireM10">-10</button>
              <button class="btn-ghost btn-sm" id="spireM1">-1</button>
              <label class="tower-floor-input-wrap">
                <span class="xs muted">Floor</span>
                <input id="spireFloorInput" type="number" min="1" max="${maxSelectable}" value="${floor}" />
              </label>
              <button class="btn-ghost btn-sm" id="spireP1">+1</button>
              <button class="btn-ghost btn-sm" id="spireP10">+10</button>
              <button class="btn-ghost btn-sm" id="spireNext">Next (F${Math.min(TOWER_MAX_DESIGNED_FLOOR, highest + 1)})</button>
              ${highest >= 99 ? '<button class="btn-ghost btn-sm" id="spireF100">F100</button>' : ''}
            </div>

            <div class="spire-milestones" aria-label="Floor milestones">
              ${milestones.map(m => {
                const locked = m > maxSelectable;
                const active = m === floor;
                const cleared = m <= highest;
                return `<button class="spire-mile-chip ${active ? 'is-active' : ''} ${cleared ? 'is-cleared' : ''}" data-spire-floor="${m}" ${locked ? 'disabled' : ''}>F${m}</button>`;
              }).join('')}
            </div>

            ${affixes.length ? `
              <div class="tower-affix-row">
                ${affixes.map(a => `<span class="tower-affix-chip" title="${esc(a.desc)}"><strong>${esc(a.name)}</strong> · ${esc(a.desc)}</span>`).join('')}
              </div>
            ` : ''}

            <div class="mechanic-card">
              <div class="mechanic-head">
                <span class="mechanic-badge">${esc(sq.mechanicName || 'Spire Trial')}</span>
                ${mod ? `<span class="mod-chip" style="--mod:${mod.color}">${esc(mod.name)}</span>` : ''}
              </div>
              <p>${esc(sq.mechanicTip || '')}</p>
            </div>
          </section>

          <section class="spire-panel spire-prep-panel">
            <div class="section-lbl" style="margin-top:0">Floor ${floor} Opposition <span class="xs muted">· ${sq.units.length} foes</span></div>
            <div class="enc-rows">
              <div class="enc-row">
                <div class="xs muted">Front Row</div>
                ${front.map(enemyChip).join('')}
              </div>
              <div class="enc-row">
                <div class="xs muted">Back Row</div>
                ${back.map(enemyChip).join('')}
              </div>
            </div>

            <div class="section-lbl">Your Active Squad <span class="xs muted">· ${activeIds.length}/5 heroes · click hero to edit</span></div>
            <div class="spire-squad-grid">
              ${renderHeroStripMarkup(state)}
            </div>

            <div class="spire-launch-bar">
              <button class="btn-ghost" id="spireBtnLoadout">Loadouts &amp; Team</button>
              <button class="btn-autospar" id="spireBtnAutoClimb">Auto-Climb</button>
              <button class="btn-spire" id="spireBtnFight">Challenge F${floor}</button>
            </div>
          </section>
        </div>
      </div>
    </div>
  `;

  const bind = (id, fn) => {
    const el = containerEl.querySelector(`#${id}`);
    if (el) el.onclick = () => fn();
  };
  const setFloor = (nextF) => {
    const clamped = Math.max(1, Math.min(maxSelectable, Math.floor(Number(nextF) || 1)));
    cbs.onSelectFloor(clamped);
  };

  bind('spireBtnBackHub', () => cbs.onReturnHub());
  bind('spireBtnSquad', () => cbs.onOpenSquad(null));
  bind('spireBtnLoadout', () => cbs.onOpenSquad(null));
  bind('spireBtnGlobals', () => cbs.onOpenGlobals());
  bind('spireBtnGuide', () => cbs.onOpenGuide());
  bind('spireBtnMute', () => cbs.onToggleMute());
  bind('spireM10', () => setFloor(floor - 10));
  bind('spireM1', () => setFloor(floor - 1));
  bind('spireP1', () => setFloor(floor + 1));
  bind('spireP10', () => setFloor(floor + 10));
  bind('spireNext', () => setFloor(Math.min(TOWER_MAX_DESIGNED_FLOOR, highest + 1)));
  bind('spireF100', () => setFloor(100));
  bind('spireBtnAutoClimb', () => cbs.onStartFloor(floor, { autoClimb: true }));
  bind('spireBtnFight', () => cbs.onStartFloor(floor, { autoClimb: false }));

  const input = containerEl.querySelector('#spireFloorInput');
  if (input) {
    input.onchange = () => setFloor(input.value);
  }

  containerEl.querySelectorAll('[data-spire-floor]').forEach(btn => {
    btn.onclick = () => setFloor(btn.dataset.spireFloor);
  });
  containerEl.querySelectorAll('[data-hub-char]').forEach(btn => {
    btn.onclick = () => cbs.onOpenSquad(btn.dataset.hubChar);
  });

  return floor;
}
