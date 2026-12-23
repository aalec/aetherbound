export const ELEMENTS = {
  water: {
    id: 'water',
    name: 'Water',
    color: '#38bdf8',
    dark: '#0369a1',
    bg: 'rgba(56, 189, 248, 0.18)',
    prime: 'soaked',
    primeLabel: 'SOAKED',
    strongAgainst: ['fire', 'prism'],
    weakAgainst: ['earth', 'prism'],
    resists: ['earth'],
  },
  fire: {
    id: 'fire',
    name: 'Fire',
    color: '#fb923c',
    dark: '#c2410c',
    bg: 'rgba(251, 146, 60, 0.18)',
    prime: 'scorched',
    primeLabel: 'SCORCHED',
    strongAgainst: ['wind', 'prism'],
    weakAgainst: ['water', 'prism'],
    resists: ['water'],
  },
  wind: {
    id: 'wind',
    name: 'Wind',
    color: '#34d399',
    dark: '#047857',
    bg: 'rgba(52, 211, 153, 0.18)',
    prime: 'gale',
    primeLabel: 'GALE',
    strongAgainst: ['earth', 'prism'],
    weakAgainst: ['fire', 'prism'],
    resists: ['fire'],
  },
  earth: {
    id: 'earth',
    name: 'Earth',
    color: '#f59e0b',
    dark: '#92400e',
    bg: 'rgba(245, 158, 11, 0.18)',
    prime: 'earthed',
    primeLabel: 'EARTHED',
    strongAgainst: ['water', 'prism'],
    weakAgainst: ['wind', 'prism'],
    resists: ['wind'],
  },
  aether: {
    id: 'aether',
    name: 'Aether',
    color: '#cbd5e1',
    dark: '#475569',
    bg: 'rgba(203, 213, 225, 0.18)',
    prime: null,
    primeLabel: null,
    strongAgainst: [],
    weakAgainst: [],
    resists: [],
    special: 'Neutral (1.0× vs everything)',
  },
  prism: {
    id: 'prism',
    name: 'Prism',
    color: '#e879f9',
    dark: '#86198f',
    bg: 'rgba(232, 121, 249, 0.22)',
    prime: null,
    primeLabel: null,
    strongAgainst: ['water', 'fire', 'wind', 'earth', 'prism'],
    weakAgainst: ['water', 'fire', 'wind', 'earth', 'prism'],
    resists: [],
    special: 'Volatile (1.5× dealt & taken vs all 4 elements + Prism)',
  },
};

export const CORE_ELEMENTS = ['water', 'fire', 'wind', 'earth'];

/**
 * Returns damage multiplier for attackerElement hitting defenderElement.
 * Core cycle: Water > Fire > Wind > Earth > Water (1.5x weak, 0.75x resist).
 * Aether: 1.0x dealt & taken against all elements.
 * Prism: 1.5x dealt & taken against all 4 core elements + Prism; 1.0x vs Aether.
 */
export function getElementMultiplier(atkEl, defEl) {
  if (!atkEl || !defEl) return 1.0;
  if (atkEl === 'aether' || defEl === 'aether') return 1.0;
  if (atkEl === 'prism' || defEl === 'prism') return 1.5;

  const cycle = {
    water: { strong: 'fire', resist: 'earth' },
    fire:  { strong: 'wind', resist: 'water' },
    wind:  { strong: 'earth', resist: 'fire' },
    earth: { strong: 'water', resist: 'wind' },
  };
  if (cycle[atkEl]?.strong === defEl) return 1.5;
  if (cycle[atkEl]?.resist === defEl) return 0.75;
  return 1.0;
}

export const PRIME_TO_ELEMENT = {
  soaked: 'water',
  scorched: 'fire',
  gale: 'wind',
  earthed: 'earth',
};

export const REACTIONS = {
  'fire+wind': {
    id: 'wildfire',
    name: 'WILDFIRE',
    color: '#f97316',
    desc: 'Spreads fiery damage & Burn across the target row.',
    bonusMult: 0.35,
    effect: 'row_burn',
  },
  'fire+water': {
    id: 'steam',
    name: 'STEAM BURST',
    color: '#38bdf8',
    desc: 'Scalding vapor splashes damage & weakens enemy attacks (-25% ATK, 2 turns).',
    bonusMult: 0.30,
    effect: 'weaken',
  },
  'earth+water': {
    id: 'mire',
    name: 'MIRE BIND',
    color: '#eab308',
    desc: 'Heavy mud deals bonus damage & pushes target back -35% on Turn Timeline.',
    bonusMult: 0.28,
    effect: 'pushback',
  },
  'earth+wind': {
    id: 'sandstorm',
    name: 'SANDSTORM',
    color: '#d97706',
    desc: 'Abrasive grit shreds target Defense (-30% DEF, 2 turns).',
    bonusMult: 0.30,
    effect: 'shred',
  },
  'earth+fire': {
    id: 'magma',
    name: 'MAGMA CRACK',
    color: '#ef4444',
    desc: 'Molten burst ignores Defense for massive single-target damage.',
    bonusMult: 0.62,
    effect: 'burst',
  },
  'water+wind': {
    id: 'squall',
    name: 'FROST SQUALL',
    color: '#2dd4bf',
    desc: 'Chilling crosswind slows target Speed (-25% SPD, 2 turns).',
    bonusMult: 0.28,
    effect: 'slow',
  },
  'prism+any': {
    id: 'shatter',
    name: 'PRISM SHATTER',
    color: '#e879f9',
    desc: 'Detonates any Prime for heavy burst & refunds +1 Team Focus.',
    bonusMult: 0.55,
    effect: 'refund_focus',
  },
};

export function resolveReaction(existingPrime, incomingElement) {
  if (!existingPrime || !incomingElement) return null;
  if (incomingElement === 'aether') return null;
  if (incomingElement === 'prism') return REACTIONS['prism+any'];
  const primeEl = PRIME_TO_ELEMENT[existingPrime];
  if (!primeEl || primeEl === incomingElement) return null;
  const key = [primeEl, incomingElement].sort().join('+');
  return REACTIONS[key] || null;
}
