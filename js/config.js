export const COLORS = {
  deep: '#020912',
  mid: '#062034',
  surface: '#0b445e',
  cyan: '#3bf5ff',
  magenta: '#ff5fd2',
  gold: '#ffd45e',
  emerald: '#4effb0',
  void: '#9b5cff',
  voidCore: '#140624',
  text: '#eafaff',
};

export const SPORE_TYPES = ['cyan', 'magenta', 'gold'];

export const SPORE_META = {
  cyan: { label: 'Aqua', color: COLORS.cyan, glow: 'rgba(59, 245, 255, 0.75)', points: 25 },
  magenta: { label: 'Rose', color: COLORS.magenta, glow: 'rgba(255, 95, 210, 0.75)', points: 30 },
  gold: { label: 'Solar', color: COLORS.gold, glow: 'rgba(255, 212, 94, 0.75)', points: 35 },
};

export const GAME_STATES = Object.freeze({
  MENU: 'menu',
  LEVEL_SELECT: 'level_select',
  PLAYING: 'playing',
  PAUSED: 'paused',
  LEVEL_COMPLETE: 'level_complete',
  GAME_OVER: 'gameover',
});

export const LEVEL_META = {
  1: { name: 'Sunlit Shallows', targetDistills: 3, timeLimit: 90 },
  2: { name: 'Biolume Trench', targetDistills: 4, timeLimit: 100 },
  3: { name: 'Prism Caldera', targetDistills: 5, timeLimit: 110 },
  4: { name: 'Abyssal Sanctum', targetDistills: 6, timeLimit: 120 },
};

export const GAME_CONFIG = {
  maxHealth: 100,
  maxPulse: 100,
  maxTemp: 100,
  baseTemp: 28,
  tempCoolPerSec: 4.5,
  tempGainPerSpore: 9,
  tempGainPerDistill: 14,
  pulseCost: 35,
  pulseRegenPerSec: 18,
  pulseRadius: 190,
  playerSpeed: 390,
  playerRadius: 28,
  attractRadius: 135,
  chamberSize: 3,
  storageKey: 'coral_alembic_best_score',
};

export function evaluateDistillation(chamber) {
  const counts = new Set(chamber).size;
  if (counts === 1) {
    const type = chamber[0];
    return {
      name: `Pure ${SPORE_META[type].label} Elixir`,
      bonus: 180,
      heal: 10,
      pulse: 20,
      color: SPORE_META[type].color,
    };
  }
  if (counts === 3) {
    return {
      name: 'Prismatic Reef Elixir',
      bonus: 240,
      heal: 14,
      pulse: 30,
      color: COLORS.emerald,
    };
  }
  return {
    name: 'Tidal Blend Elixir',
    bonus: 110,
    heal: 4,
    pulse: 10,
    color: COLORS.cyan,
  };
}
