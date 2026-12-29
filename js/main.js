import { AssetManager } from './assets.js';
import { SoundSynth } from './audio.js';
import { CoralAlembicEngine } from './engine.js';

const LEVEL_NAMES = {
  1: 'Cycle 1 — Sunlit Shallows',
  2: 'Cycle 2 — Biolume Trench',
  3: 'Cycle 3 — Prism Caldera',
  4: 'Cycle 4 — Abyssal Sanctum',
};

const ui = {
  canvas: document.getElementById('game-canvas'),
  hud: document.getElementById('hud'),
  score: document.getElementById('hud-score'),
  level: document.getElementById('hud-level'),
  combo: document.getElementById('hud-combo'),
  health: document.getElementById('hud-health'),
  pulse: document.getElementById('hud-pulse'),
  slots: Array.from(document.querySelectorAll('#chamber-slots .slot')),
  recipeHint: document.getElementById('recipe-hint'),
  overlayMenu: document.getElementById('overlay-menu'),
  overlayLevels: document.getElementById('overlay-levels'),
  overlayInstructions: document.getElementById('overlay-instructions'),
  overlayPause: document.getElementById('overlay-pause'),
  overlayGameover: document.getElementById('overlay-gameover'),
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

function updateHud({ score, level, combo, health, pulse, chamber }) {
  ui.score.textContent = score.toLocaleString();
  ui.level.textContent = String(level);
  ui.combo.textContent = `x${combo}`;
  ui.health.style.width = `${Math.max(0, Math.min(100, health))}%`;
  ui.pulse.style.width = `${Math.max(0, Math.min(100, pulse))}%`;

  ui.slots.forEach((slotEl, idx) => {
    slotEl.className = 'slot';
    if (chamber[idx]) slotEl.classList.add(chamber[idx]);
  });

  if (chamber.length === 0) ui.recipeHint.textContent = 'Fill 3 spores to distill';
  else if (chamber.length === 1) ui.recipeHint.textContent = '2 more spores to distill';
  else ui.recipeHint.textContent = '1 more spore to distill!';
}

function updateOverlays(state) {
  ui.hud.classList.toggle('hidden', state === 'menu');
  ui.overlayMenu.classList.toggle('hidden', state !== 'menu');
  if (state !== 'menu') {
    ui.overlayLevels.classList.add('hidden');
    ui.overlayInstructions.classList.add('hidden');
  }
  ui.overlayPause.classList.toggle('hidden', state !== 'paused');
  ui.overlayGameover.classList.toggle('hidden', state !== 'gameover');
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

  const engine = new CoralAlembicEngine(ui.canvas, assets, audio, {
    onHudUpdate: updateHud,
    onStateChange: updateOverlays,
    onGameOver: ({ score, best, distilled, level }) => {
      ui.finalScore.textContent = score.toLocaleString();
      ui.finalBest.textContent = best.toLocaleString();
      ui.finalDistilled.textContent = String(distilled);
      ui.finalLevel.textContent = String(level);
    },
  });

  // Main menu actions
  ui.btnPlay.addEventListener('click', () => engine.start(selectedLevel));
  ui.btnLevels.addEventListener('click', () => {
    ui.overlayMenu.classList.add('hidden');
    ui.overlayLevels.classList.remove('hidden');
  });
  ui.btnLevelsBack.addEventListener('click', () => {
    ui.overlayLevels.classList.add('hidden');
    ui.overlayMenu.classList.remove('hidden');
  });
  ui.btnStartSelected.addEventListener('click', () => engine.start(selectedLevel));

  ui.levelCards.forEach((card) => {
    card.addEventListener('click', () => {
      selectedLevel = Number(card.dataset.level) || 1;
      ui.levelCards.forEach((c) => c.classList.toggle('selected', c === card));
      ui.selectedLevelLabel.textContent = LEVEL_NAMES[selectedLevel] || `Cycle ${selectedLevel}`;
    });
  });

  ui.btnInstructions.addEventListener('click', () => {
    ui.overlayMenu.classList.add('hidden');
    ui.overlayInstructions.classList.remove('hidden');
  });
  ui.btnInstructionsBack.addEventListener('click', () => {
    ui.overlayInstructions.classList.add('hidden');
    ui.overlayMenu.classList.remove('hidden');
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

  // In-game controls
  ui.btnPause.addEventListener('click', () => engine.pause());
  ui.btnResume.addEventListener('click', () => engine.resume());
  ui.btnRestartPause.addEventListener('click', () => engine.start(selectedLevel));
  ui.btnRestart.addEventListener('click', () => engine.start(selectedLevel));

  syncAudioUi(audio.enabled);
  syncFullscreenUi();
}

bootstrap();
