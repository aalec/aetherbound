export const MATERIALS = {
  stone_core:  { id: 'stone_core',  name: 'Stone Core',   color: '#ca8a04', cost: { bronze: 40 }, desc: 'Earth rank-up & crafting ore.' },
  tide_pearl:  { id: 'tide_pearl',  name: 'Tide Pearl',   color: '#38bdf8', cost: { bronze: 40 }, desc: 'Water rank-up & alchemy pearl.' },
  ember_shard: { id: 'ember_shard', name: 'Ember Shard',  color: '#ef4444', cost: { bronze: 40 }, desc: 'Fire rank-up & forging crystal.' },
  gale_plume:  { id: 'gale_plume',  name: 'Gale Plume',   color: '#34d399', cost: { bronze: 40 }, desc: 'Wind rank-up & swiftness feather.' },
  aether_dust: { id: 'aether_dust', name: 'Aether Dust',  color: '#cbd5e1', cost: { silver: 65 }, desc: 'Rare Tier 3+ essence for rank-ups.' },
  prism_core:  { id: 'prism_core',  name: 'Prism Core',   color: '#e879f9', cost: { silver: 95, gold: 30 }, desc: 'Volatile late-game Tier 4–5 crystal.' },
  apex_sigil:  { id: 'apex_sigil',  name: 'Apex Sigil',   color: '#facc15', cost: { silver: 160, gold: 75 }, desc: 'Mastery relic required for Tier 5 ascension.' },
};

/**
 * Equipment lets players build any character into a Tank, Healer, Striker, or Speed Support!
 * slot: 'weapon' | 'armor' | 'accessory'
 */
export const EQUIPMENT = {
  // Weapons
  iron_blade:      { id: 'iron_blade',      name: 'Iron Edge',         slot: 'weapon',    cost: { bronze: 75 },                 stats: { atk: 12 }, desc: '+12 ATK. Solid starter weapon.' },
  ember_staff:     { id: 'ember_staff',     name: 'Cinder Rod',        slot: 'weapon',    cost: { bronze: 110, silver: 95 },    stats: { atk: 22, crit: 0.08 }, desc: '+22 ATK, +8% Crit.' },
  gale_daggers:    { id: 'gale_daggers',    name: 'Zephyr Twinblades', slot: 'weapon',    cost: { bronze: 120, silver: 105 },   stats: { atk: 16, spd: 12 }, desc: '+16 ATK, +12 SPD for fast priming.' },
  tide_censer:     { id: 'tide_censer',     name: 'Tide Censer',       slot: 'weapon',    cost: { bronze: 115, silver: 95 },    stats: { atk: 10, healPct: 0.25 }, desc: '+10 ATK, +25% Healing Power.' },
  titan_maul:      { id: 'titan_maul',      name: 'Basalt Greatmaul',  slot: 'weapon',    cost: { silver: 210, gold: 55 },      stats: { atk: 38, hp: 35 }, desc: '+38 ATK, +35 HP. Late-game bruiser hammer.' },
  prism_scepter:   { id: 'prism_scepter',   name: 'Prism Scepter',     slot: 'weapon',    cost: { silver: 340, gold: 120 },     stats: { atk: 46, crit: 0.14, spd: 8 }, desc: '+46 ATK, +14% Crit, +8 SPD.' },

  // Armor
  leather_coat:    { id: 'leather_coat',    name: 'Traveler Coat',     slot: 'armor',     cost: { bronze: 70 },                 stats: { hp: 30, def: 6 }, desc: '+30 HP, +6 DEF.' },
  stone_plate:     { id: 'stone_plate',     name: 'Granite Plate',     slot: 'armor',     cost: { bronze: 110, silver: 95 },    stats: { hp: 55, def: 16, shieldPct: 0.20 }, desc: '+55 HP, +16 DEF, +20% Shield Power.' },
  wind_cloak:      { id: 'wind_cloak',      name: 'Cloudweave Cloak',  slot: 'armor',     cost: { bronze: 120, silver: 100 },   stats: { hp: 35, def: 8, spd: 10 }, desc: '+35 HP, +8 DEF, +10 SPD.' },
  aether_vestment: { id: 'aether_vestment', name: 'Aether Vestment',   slot: 'armor',     cost: { silver: 200, gold: 55 },      stats: { hp: 85, def: 22, healPct: 0.18 }, desc: '+85 HP, +22 DEF, +18% Healing.' },
  sovereign_mail:  { id: 'sovereign_mail',  name: 'Sovereign Aegis',   slot: 'armor',     cost: { silver: 330, gold: 115 },     stats: { hp: 130, def: 32, shieldPct: 0.28 }, desc: '+130 HP, +32 DEF, +28% Shields.' },

  // Accessories
  focus_charm:     { id: 'focus_charm',     name: 'Focus Prism',       slot: 'accessory', cost: { bronze: 95, silver: 30 },     stats: { spd: 6, atk: 6 }, desc: '+6 SPD, +6 ATK.' },
  guardian_crest:  { id: 'guardian_crest',  name: 'Guardian Crest',    slot: 'accessory', cost: { bronze: 110, silver: 40 },    stats: { hp: 45, def: 10, threat: 1 }, desc: '+45 HP, +10 DEF. Draws more enemy attacks.' },
  catalyst_ring:   { id: 'catalyst_ring',   name: 'Catalyst Band',     slot: 'accessory', cost: { bronze: 135, silver: 120 },   stats: { atk: 14, reactionPct: 0.22 }, desc: '+14 ATK, +22% Elemental Reaction damage.' },
  mender_locket:   { id: 'mender_locket',   name: 'Dewdrop Locket',    slot: 'accessory', cost: { bronze: 130, silver: 110 },   stats: { hp: 30, healPct: 0.22, shieldPct: 0.15 }, desc: '+30 HP, +22% Heal, +15% Shield.' },
  chrono_compass:  { id: 'chrono_compass',  name: 'Chrono Compass',    slot: 'accessory', cost: { silver: 230, gold: 70 },      stats: { spd: 20, crit: 0.10 }, desc: '+20 SPD, +10% Crit. Dominates Turn Order.' },
};

/**
 * Town Upgrades sold in Hearthhaven Town Hall / Market — persistent world upgrades!
 * Require Bronze (map), Silver (battles), and Gold (quests & bosses).
 */
export const TOWN_UPGRADES = [
  {
    id: 'smithy_1',
    name: 'Town Forge Lv.1',
    cost: { bronze: 160, silver: 90, gold: 35 },
    effect: { atkPct: 0.06, defPct: 0.06 },
    desc: '+6% ATK & +6% DEF for your entire roster permanently.',
  },
  {
    id: 'apothecary_1',
    name: 'Herbalist Clinic',
    cost: { bronze: 180, silver: 100, gold: 40 },
    effect: { healPct: 0.12, hpPct: 0.08 },
    desc: '+8% Max HP & +12% Healing globally.',
  },
  {
    id: 'wayfinder_1',
    name: 'Wayfinder Guild',
    cost: { bronze: 220, silver: 120, gold: 50 },
    effect: { moveSpeedPct: 0.15, dropPct: 0.20 },
    desc: '+15% Open-World Move Speed & +20% Bronze, Silver & Material Drops.',
  },
  {
    id: 'academy_1',
    name: 'Tactician Academy',
    cost: { bronze: 280, silver: 180, gold: 80 },
    effect: { xpPct: 0.20, reactionPct: 0.12 },
    desc: '+20% Action XP & +12% Elemental Reaction Damage globally.',
  },
  {
    id: 'smithy_2',
    name: 'Masterwork Forge Lv.2',
    cost: { bronze: 450, silver: 340, gold: 180 },
    requires: 'smithy_1',
    effect: { atkPct: 0.10, defPct: 0.10, hpPct: 0.10 },
    desc: '+10% ATK, DEF & HP globally for late-game Tiers 4–5.',
  },
];

export const TOME_PRICES = {
  bulwark_stance:  { bronze: 75,  silver: 35 },
  spring_mend:     { bronze: 75,  silver: 35 },
  hearth_ward:     { bronze: 90,  silver: 45 },
  tailwind_pulse:  { bronze: 95,  silver: 45 },
  zephyr_veil:     { bronze: 100, silver: 50 },
  quake_slam:      { bronze: 95,  silver: 80 },
  tidal_surge:     { bronze: 95,  silver: 80 },
  flame_sweep:     { bronze: 95,  silver: 80 },
  updraft_gust:    { bronze: 100, silver: 85 },
  cinder_pierce:   { bronze: 105, silver: 90 },
  riptide_pull:    { bronze: 115, silver: 100 },
  cyclone_rend:    { bronze: 115, silver: 100 },
  crag_breaker:    { bronze: 120, silver: 105 },
  soothing_rain:   { bronze: 125, silver: 115 },
  earthen_aegis:   { bronze: 130, silver: 120 },
  harmonic_surge:  { silver: 140, gold: 35 },
  chrono_shift:    { silver: 155, gold: 45 },
  null_barrier:    { silver: 170, gold: 50 },
  inferno_nova:    { silver: 195, gold: 65 },
  refraction_beam: { silver: 220, gold: 75 },
};
