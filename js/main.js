import { AssetManager } from './assets.js';
import { SoundSynth } from './audio.js';
import { GAME_STATES, LEVEL_META } from './config.js';
import { CoralAlembicEngine } from './engine.js';

function formatTime(seconds) {
  const s = Math.max(0, Math.floor(seconds));
  const mins = String(Math.floor(s / 60)).padStart(2, '0');
  const secs = String(s % 60).padStart(2, '0');
  return `${mins}:${secs}`;
}

const ui = {
  canvas: document.getElementById('game-canvas'),
  hud: document.getElementById('hud'),
  score: document.getElementById('hud-score'),
  level: document.getElementById('hud-level'),
  goal: document.getElementById('hud-goal'),
  purity: document.getElementById('hud-purity'),
  nodes: document.getElementById('hud-nodes'),
  timer: document.getElementById('hud-timer'),
  combo: document.getElementById('hud-combo'),
  health: document.getElementById('hud-health'),
  temp: document.getElementById('hud-temp'),
  pulse: document.getElementById('hud-pulse'),
  slots: Array.from(document.querySelectorAll('#chamber-slots .slot')),
  recipeHint: document.getElementById('recipe-hint'),
  guideBanner: document.getElementById('guide-banner'),
  guideText: document.getElementById('guide-text'),
  overlayMenu: document.getElementById('overlay-menu'),
  overlayLevels: document.getElementById('overlay-levels'),
  overlayInstructions: document.getElementById('overlay-instructions'),
  overlayPause: document.getElementById('overlay-pause'),
  overlayLevelComplete: document.getElementById('overlay-level-complete'),
  overlayGameover: document.getElementById('overlay-gameover'),
  lcSubtitle: document.getElementById('lc-subtitle'),
  lcScore: document.getElementById('lc-score'),
  lcTime: document.getElementById('lc-time'),
  lcTemp: document.getElementById('lc-temp'),
  lcCharge: document.getElementById('lc-charge'),
  btnNextLevel: document.getElementById('btn-next-level'),
  btnRestartLc: document.getElementById('btn-restart-lc'),
  btnMenuLc: document.getElementById('btn-menu-lc'),
  finalScore: document.getElementById('final-score'),
  finalBest: document.getElementById('final-best'),
  finalDistilled: document.getElementById('final-distilled'),
  finalLevel: document.getElementById('final-level'),
  btnPlay: document.getElementById('btn-play'),
  btnLevels: document.getElementById('btn-levels'),
  btnLevelsBack: document.getElementById('btn-levels-back'),
  btnStartSelected: document.getElementById('btn-start-selected'),
  btnInstructions: document.getElementById('btn-instructions'),
  btnInstructionsBack: document.getElementById('btn-instructions-back'),
  btnMenuAudio: document.getElementById('btn-menu-audio'),
  menuAudioIcon: document.getElementById('menu-audio-icon'),
  menuAudioLabel: document.getElementById('menu-audio-label'),
  btnFullscreen: document.getElementById('btn-fullscreen'),
  fullscreenIcon: document.getElementById('fullscreen-icon'),
  fullscreenLabel: document.getElementById('fullscreen-label'),
  levelCards: Array.from(document.querySelectorAll('#level-grid .level-card')),
  selectedLevelLabel: document.getElementById('selected-level-label'),
  btnPause: document.getElementById('btn-pause'),
  btnResume: document.getElementById('btn-resume'),
  btnRestartPause: document.getElementById('btn-restart-pause'),
  btnRestart: document.getElementById('btn-restart'),
  btnAudio: document.getElementById('btn-audio'),
  audioIcon: document.getElementById('audio-icon'),
};

function updateHud({ score, level, distilled, targetDistills, timer, combo, health, temp, pulse, chamber, purity, nodesText, alert }) {
  ui.score.textContent = score.toLocaleString();
  ui.level.textContent = String(level);
  ui.goal.textContent = `${distilled}/${targetDistills}`;
  if (ui.purity) ui.purity.textContent = `${purity ?? 100}%`;
  if (ui.nodes && nodesText) ui.nodes.textContent = nodesText;
  ui.timer.textContent = formatTime(timer);
  ui.combo.textContent = `x${combo}`;
  ui.health.style.width = `${Math.max(0, Math.min(100, health))}%`;
  ui.temp.style.width = `${Math.max(0, Math.min(100, temp))}%`;
  ui.temp.classList.toggle('warning', temp >= 65 && temp < 88);
  ui.temp.classList.toggle('critical', temp >= 88);
  ui.pulse.style.width = `${Math.max(0, Math.min(100, pulse))}%`;

  ui.slots.forEach((slotEl, idx) => {
    slotEl.className = 'slot';
    if (chamber[idx]) slotEl.classList.add(chamber[idx]);
  });

  if (chamber.length === 0) ui.recipeHint.textContent = 'Fill 3 spores to distill';
  else if (chamber.length === 1) ui.recipeHint.textContent = '2 more spores to distill';
  else ui.recipeHint.textContent = '1 more spore to distill!';

  if (alert) {
    ui.guideBanner.classList.remove('hidden');
    ui.guideText.textContent = alert;
  } else if (level === 1 && !ui.hud.classList.contains('hidden')) {
    ui.guideBanner.classList.remove('hidden');
    if (distilled === 0) {
      ui.guideText.textContent = 'Step 1: Collect 3 glowing spores or press [R] to route vapor fractions into matching flasks.';
    } else if (distilled === 1) {
      ui.guideText.textContent = 'Step 2: Great! Press [C] or click the center condenser to boost condensation & cool Flask Temp.';
    } else {
      ui.guideText.textContent = 'Step 3: Almost done! Keep nodes balanced ([F] flips charge) and distill 1 more elixir.';
    }
  } else {
    ui.guideBanner.classList.add('hidden');
  }
}

function updateOverlays(state) {
  ui.hud.classList.toggle('hidden', state === GAME_STATES.MENU || state === GAME_STATES.LEVEL_SELECT);
  if (state !== GAME_STATES.PLAYING) {
    ui.guideBanner.classList.add('hidden');
  }
  ui.overlayMenu.classList.toggle('hidden', state !== GAME_STATES.MENU);
  ui.overlayLevels.classList.toggle('hidden', state !== GAME_STATES.LEVEL_SELECT);
  ui.overlayInstructions.classList.add('hidden');
  ui.overlayPause.classList.toggle('hidden', state !== GAME_STATES.PAUSED);
  ui.overlayLevelComplete.classList.toggle('hidden', state !== GAME_STATES.LEVEL_COMPLETE);
  ui.overlayGameover.classList.toggle('hidden', state !== GAME_STATES.GAME_OVER);
}

function syncAudioUi(enabled) {
  const icon = enabled ? '🔊' : '🔇';
  ui.audioIcon.textContent = icon;
  ui.menuAudioIcon.textContent = icon;
  ui.menuAudioLabel.textContent = enabled ? 'Sound: On' : 'Sound: Off';
  ui.btnMenuAudio.classList.toggle('active', enabled);
  ui.btnMenuAudio.setAttribute('aria-pressed', String(enabled));
}

function syncFullscreenUi() {
  const isFull = Boolean(document.fullscreenElement);
  ui.fullscreenIcon.textContent = isFull ? '✕' : '⛶';
  ui.fullscreenLabel.textContent = isFull ? 'Exit Fullscreen' : 'Fullscreen';
  ui.btnFullscreen.classList.toggle('active', isFull);
  ui.btnFullscreen.setAttribute('aria-pressed', String(isFull));
}

async function bootstrap() {
  const assets = new AssetManager();
  await assets.init();

  const audio = new SoundSynth();
  let selectedLevel = 1;
  const PROG_KEY = 'coral_alembic_cleared_levels';
  const clearedLevels = new Set(JSON.parse(localStorage.getItem(PROG_KEY) || '[]'));

  function saveProgress() {
    localStorage.setItem(PROG_KEY, JSON.stringify([...clearedLevels]));
  }

  function renderProgression() {
    const count = clearedLevels.size;
    const progressText = document.getElementById('progress-text');
    const progressFill = document.getElementById('progress-fill');
    if (progressText) progressText.textContent = `${count} / 2 Cleared`;
    if (progressFill) progressFill.style.width = `${(count / 2) * 100}%`;

    const level2Unlocked = clearedLevels.has(1);
    ui.levelCards.forEach((card) => {
      const lvl = Number(card.dataset.level);
      const badge = card.querySelector(`[data-status-badge="${lvl}"]`);
      const isUnlocked = lvl === 1 || level2Unlocked;
      const isCleared = clearedLevels.has(lvl);
      card.classList.toggle('locked', !isUnlocked);
      if (badge) {
        badge.className = 'status-badge ' + (isCleared ? 'cleared' : isUnlocked ? 'unlocked' : 'locked');
        badge.textContent = isCleared ? '✓ CLEARED' : isUnlocked ? 'UNLOCKED' : '🔒 LOCKED';
      }
    });
  }

  const engine = new CoralAlembicEngine(ui.canvas, assets, audio, {
    onHudUpdate: updateHud,
    onStateChange: updateOverlays,
    onLevelComplete: ({ level, levelName, score, time, temp, charge, accuracy }) => {
      clearedLevels.add(level);
      saveProgress();
      renderProgression();
      const unlockNote = level === 1 ? ' — Level 2 Unlocked!' : '';
      ui.lcSubtitle.textContent = `Level ${level}: ${levelName} stabilized (${accuracy}% purity)${unlockNote}`;
      ui.lcScore.textContent = score.toLocaleString();
      ui.lcTime.textContent = formatTime(time);
      ui.lcTemp.textContent = `${temp}°`;
      ui.lcCharge.textContent = `${charge}%`;
      ui.btnNextLevel.classList.toggle('hidden', level >= 2);
    },
    onGameOver: ({ score, best, distilled, level }) => {
      ui.finalScore.textContent = score.toLocaleString();
      ui.finalBest.textContent = best.toLocaleString();
      ui.finalDistilled.textContent = String(distilled);
      ui.finalLevel.textContent = String(level);
    },
  });

  // Main menu & state transitions
  ui.btnPlay.addEventListener('click', () => engine.start(selectedLevel));
  ui.btnLevels.addEventListener('click', () => {
    renderProgression();
    engine.setState(GAME_STATES.LEVEL_SELECT);
  });
  ui.btnLevelsBack.addEventListener('click', () => engine.setState(GAME_STATES.MENU));
  ui.btnStartSelected.addEventListener('click', () => engine.start(selectedLevel));

  ui.levelCards.forEach((card) => {
    card.addEventListener('click', () => {
      const lvl = Number(card.dataset.level) || 1;
      if (card.classList.contains('locked')) return;
      selectedLevel = lvl;
      ui.levelCards.forEach((c) => c.classList.toggle('selected', c === card));
      const meta = LEVEL_META[selectedLevel];
      ui.selectedLevelLabel.textContent = meta
        ? `Level ${selectedLevel} — ${meta.name}`
        : `Level ${selectedLevel}`;
    });
  });

  renderProgression();

  ui.btnInstructions.addEventListener('click', () => {
    ui.overlayMenu.classList.add('hidden');
    ui.overlayInstructions.classList.remove('hidden');
  });
  ui.btnInstructionsBack.addEventListener('click', () => {
    ui.overlayInstructions.classList.add('hidden');
    engine.setState(GAME_STATES.MENU);
  });

  const handleAudioToggle = () => {
    audio.unlock();
    syncAudioUi(audio.toggle());
  };
  ui.btnMenuAudio.addEventListener('click', handleAudioToggle);
  ui.btnAudio.addEventListener('click', handleAudioToggle);

  ui.btnFullscreen.addEventListener('click', async () => {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch {
      // Fullscreen may be blocked by browser policy
    }
    syncFullscreenUi();
  });
  document.addEventListener('fullscreenchange', syncFullscreenUi);

  // In-game, level complete & restart utilities
  ui.btnPause.addEventListener('click', () => engine.pause());
  ui.btnResume.addEventListener('click', () => engine.resume());
  ui.btnRestartPause.addEventListener('click', () => engine.restartLevel());
  ui.btnRestartLc.addEventListener('click', () => engine.restartLevel());
  ui.btnNextLevel.addEventListener('click', () => engine.nextLevel());
  ui.btnMenuLc.addEventListener('click', () => engine.setState(GAME_STATES.MENU));
  ui.btnRestart.addEventListener('click', () => engine.restartLevel());

  syncAudioUi(audio.enabled);
  syncFullscreenUi();
}

bootstrap();
