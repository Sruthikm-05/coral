import { AssetManager } from './assets.js';
import { SoundSynth } from './audio.js';
import { CoralAlembicEngine } from './engine.js';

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
  overlayPause: document.getElementById('overlay-pause'),
  overlayGameover: document.getElementById('overlay-gameover'),
  finalScore: document.getElementById('final-score'),
  finalBest: document.getElementById('final-best'),
  finalDistilled: document.getElementById('final-distilled'),
  finalLevel: document.getElementById('final-level'),
  btnPlay: document.getElementById('btn-play'),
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
  ui.overlayPause.classList.toggle('hidden', state !== 'paused');
  ui.overlayGameover.classList.toggle('hidden', state !== 'gameover');
}

async function bootstrap() {
  const assets = new AssetManager();
  await assets.init();

  const audio = new SoundSynth();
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

  ui.btnPlay.addEventListener('click', () => engine.start());
  ui.btnPause.addEventListener('click', () => engine.pause());
  ui.btnResume.addEventListener('click', () => engine.resume());
  ui.btnRestartPause.addEventListener('click', () => engine.start());
  ui.btnRestart.addEventListener('click', () => engine.start());
  ui.btnAudio.addEventListener('click', () => {
    const enabled = audio.toggle();
    ui.audioIcon.textContent = enabled ? '🔊' : '🔇';
  });
}

bootstrap();
