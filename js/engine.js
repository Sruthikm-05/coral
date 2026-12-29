import { COLORS, GAME_CONFIG, GAME_STATES, LEVEL_META, SPORE_META, SPORE_TYPES, evaluateDistillation } from './config.js';
import { AbyssalMote, FloatingText, Particle, PlayerAlembic, Shockwave, Spore } from './entities.js';
import { AlembicNetwork } from './network.js';

export class CoralAlembicEngine {
  constructor(canvas, assets, audio, callbacks) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.assets = assets;
    this.audio = audio;
    this.callbacks = callbacks || {};

    this.width = window.innerWidth;
    this.height = window.innerHeight;
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);

    this.state = GAME_STATES.MENU;
    this.rafId = null;
    this.lastTime = 0;
    this.elapsed = 0;

    // World entities
    this.player = new PlayerAlembic(this.width / 2, this.height / 2, GAME_CONFIG.playerRadius);
    this.spores = [];
    this.motes = [];
    this.particles = [];
    this.shockwaves = [];
    this.texts = [];
    this.bubbles = [];
    this.corals = [];
    this.plankton = [];
    this.jellies = [];
    this.shelves = [];
    this.kelp = [];
    this.currents = [];
    this.platforms = [];
    this.barriers = [];
    this.network = new AlembicNetwork();

    // Game stats
    this.score = 0;
    this.bestScore = Number(localStorage.getItem(GAME_CONFIG.storageKey) || 0);
    this.level = 1;
    this.combo = 1;
    this.comboTimer = 0;
    this.distilledCount = 0;
    this.health = GAME_CONFIG.maxHealth;
    this.pulseEnergy = GAME_CONFIG.maxPulse;
    this.chamber = [];
    this.sporeTimer = 0;
    this.moteTimer = 0;
    this.shakeTime = 0;

    // Input state
    this.pointer = { x: this.width / 2, y: this.height / 2, active: false };
    this.keys = new Set();

    this.handleResize();
    this.seedAmbientReef();
    this.bindEvents();
    this.startLoop();
  }

  seedAmbientReef() {
    this.bubbles = Array.from({ length: 28 }, () => ({
      x: Math.random() * this.width,
      y: Math.random() * this.height,
      size: 6 + Math.random() * 14,
      speed: 18 + Math.random() * 34,
      drift: Math.random() * Math.PI * 2,
    }));

    const coralCount = Math.max(8, Math.floor(this.width / 110));
    this.corals = Array.from({ length: coralCount }, (_, i) => ({
      x: (i / (coralCount - 1 || 1)) * this.width + (Math.random() - 0.5) * 40,
      height: 55 + Math.random() * 110,
      width: 18 + Math.random() * 26,
      hue: i % 3 === 0 ? '#0d5f78' : i % 3 === 1 ? '#293066' : '#164d63',
      glow: i % 2 === 0 ? COLORS.cyan : COLORS.magenta,
      phase: Math.random() * Math.PI * 2,
    }));

    this.plankton = Array.from({ length: 42 }, () => ({
      x: Math.random() * this.width,
      y: Math.random() * this.height,
      r: 1.2 + Math.random() * 2.4,
      speedY: 8 + Math.random() * 14,
      phase: Math.random() * Math.PI * 2,
      color: Math.random() < 0.5 ? COLORS.cyan : Math.random() < 0.75 ? COLORS.magenta : COLORS.gold,
    }));

    this.jellies = Array.from({ length: 4 }, (_, i) => ({
      x: (i + 0.5) * (this.width / 4) + (Math.random() - 0.5) * 80,
      y: this.height * (0.25 + Math.random() * 0.5),
      scale: 0.7 + Math.random() * 0.55,
      speed: 14 + Math.random() * 10,
      phase: Math.random() * Math.PI * 2,
      color: i % 2 === 0 ? COLORS.cyan : COLORS.magenta,
    }));

    // Layered glowing coral shelves (left, center-low, right)
    this.shelves = [
      { x: 0, y: this.height - 95, w: this.width * 0.34, h: 110, glow: COLORS.cyan },
      { x: this.width * 0.28, y: this.height - 46, w: this.width * 0.44, h: 65, glow: COLORS.emerald },
      { x: this.width * 0.66, y: this.height - 108, w: this.width * 0.36, h: 122, glow: COLORS.magenta },
    ];

    // Sunken alchemical laboratory platforms resting on the shelves
    this.platforms = [
      { x: this.width * 0.14, y: this.height - 108, w: 128, h: 16, lamp: COLORS.cyan },
      { x: this.width * 0.5, y: this.height - 58, w: 156, h: 16, lamp: COLORS.gold },
      { x: this.width * 0.84, y: this.height - 121, w: 132, h: 16, lamp: COLORS.magenta },
    ];

    // Swaying underwater kelp/plants
    const kelpCount = Math.max(10, Math.floor(this.width / 95));
    this.kelp = Array.from({ length: kelpCount }, (_, i) => ({
      x: (i + 0.3) * (this.width / kelpCount) + (Math.random() - 0.5) * 30,
      baseY: this.height + 6,
      len: 75 + Math.random() * 95,
      width: 6 + Math.random() * 5,
      phase: Math.random() * Math.PI * 2,
      color: i % 2 === 0 ? 'rgba(32, 168, 152, 0.55)' : 'rgba(20, 122, 168, 0.55)',
      tip: i % 3 === 0 ? COLORS.emerald : COLORS.cyan,
    }));

    // Translucent ocean current ribbons
    this.currents = Array.from({ length: 6 }, (_, i) => ({
      y: this.height * (0.18 + i * 0.11),
      amp: 12 + Math.random() * 14,
      speed: 0.45 + Math.random() * 0.4,
      offset: Math.random() * Math.PI * 2,
      color: i % 2 === 0 ? 'rgba(59, 245, 255, 0.09)' : 'rgba(78, 255, 176, 0.07)',
    }));

    this.network.layout(this.width, this.height, this.platforms);
  }

  bindEvents() {
    window.addEventListener('resize', () => this.handleResize());

    this.canvas.addEventListener('pointermove', (e) => {
      const rect = this.canvas.getBoundingClientRect();
      this.pointer.x = e.clientX - rect.left;
      this.pointer.y = e.clientY - rect.top;
      this.pointer.active = true;
    });

    this.canvas.addEventListener('pointerdown', (e) => {
      this.audio.unlock();
      const rect = this.canvas.getBoundingClientRect();
      this.pointer.x = e.clientX - rect.left;
      this.pointer.y = e.clientY - rect.top;
      this.pointer.active = true;
      if (this.state === 'playing') {
        const hit = this.network.selectNodeAt(this.pointer.x, this.pointer.y);
        if (hit?.type === 'node') {
          this.audio.collect(0);
          this.spawnBurst(hit.target.x, hit.target.y, hit.target.color, 10);
          this.texts.push(new FloatingText(hit.target.x, hit.target.y - 34, `Node ${hit.target.label} Selected`, hit.target.color));
          return;
        }
        if (hit?.type === 'condenser') {
          this.audio.collect(2);
          const msg = hit.boost ? 'Condensation: BOOST' : 'Condensation: Normal';
          this.spawnBurst(this.network.condenser.x, this.network.condenser.y, COLORS.emerald, 10);
          this.texts.push(new FloatingText(this.network.condenser.x, this.network.condenser.y - 32, msg, COLORS.emerald));
          return;
        }
        this.triggerPulse();
      }
    });

    window.addEventListener('keydown', (e) => {
      const k = e.key.toLowerCase();
      if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) {
        e.preventDefault();
      }
      this.keys.add(k);

      if (k === 'p' || k === 'escape') {
        if (this.state === 'playing') this.pause();
        else if (this.state === 'paused') this.resume();
      } else if (k === ' ' && this.state === 'playing') {
        this.audio.unlock();
        this.triggerPulse();
      } else if ((k === 'q' || k === 'e' || k === 'tab') && this.state === 'playing') {
        e.preventDefault();
        const node = this.network.cycleNode();
        if (node) {
          this.audio.collect(0);
          this.texts.push(new FloatingText(node.x, node.y - 34, `Node ${node.label} Selected`, node.color));
        }
      } else if (k === 'r' && this.state === 'playing') {
        const dir = this.network.cycleCurrentDirection();
        this.audio.collect(1);
        const label = dir === 'both' ? 'Current: Balanced' : dir === 'left' ? 'Current: ← Left' : 'Current: Right →';
        this.texts.push(new FloatingText(this.network.condenser.x, this.network.condenser.y - 36, label, COLORS.cyan));
      } else if (k === 'c' && this.state === 'playing') {
        const boost = this.network.toggleCondensation();
        this.audio.collect(2);
        const msg = boost ? 'Condensation: BOOST' : 'Condensation: Normal';
        this.texts.push(new FloatingText(this.network.condenser.x, this.network.condenser.y - 36, msg, COLORS.emerald));
      } else if (k === 'f' && this.state === 'playing') {
        const res = this.network.cycleSelectedCharge();
        if (res) {
          const sign = res.node.chargeValue > 0 ? `+${res.node.chargeValue}` : `${res.node.chargeValue}`;
          if (res.conflict) {
            this.audio.hit();
            this.shakeTime = 0.16;
            this.texts.push(new FloatingText(res.node.x, res.node.y - 36, `⚠ Conflict! Both ${sign}`, '#ff6b8b'));
          } else {
            this.audio.collect(1);
            this.spawnBurst(res.node.x, res.node.y, res.node.color, 10);
            this.texts.push(new FloatingText(res.node.x, res.node.y - 36, `Node ${res.node.label}: ${sign}`, res.node.color));
          }
        }
      }
    });

    window.addEventListener('keyup', (e) => {
      this.keys.delete(e.key.toLowerCase());
    });
  }

  handleResize() {
    this.width = window.innerWidth;
    this.height = window.innerHeight;
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.canvas.width = Math.floor(this.width * this.dpr);
    this.canvas.height = Math.floor(this.height * this.dpr);
    this.canvas.style.width = `${this.width}px`;
    this.canvas.style.height = `${this.height}px`;
    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    this.seedAmbientReef();
  }

  setState(nextState) {
    if (!Object.values(GAME_STATES).includes(nextState)) return;
    this.state = nextState;
    if (nextState === GAME_STATES.PLAYING) {
      this.lastTime = performance.now();
    }
    this.callbacks.onStateChange?.(this.state);
  }

  start(startLevel = 1) {
    this.audio.unlock();
    this.score = 0;
    this.level = Math.max(1, Number(startLevel) || 1);
    const meta = LEVEL_META[this.level] || { name: `Cycle ${this.level}`, targetDistills: 3 + this.level };
    this.targetDistills = meta.targetDistills;
    this.combo = 1;
    this.comboTimer = 0;
    this.distilledCount = 0;
    this.health = GAME_CONFIG.maxHealth;
    this.pulseEnergy = GAME_CONFIG.maxPulse;
    this.flaskTemp = this.level >= 2 ? 52 : GAME_CONFIG.baseTemp;
    this.levelTimer = 0;
    this.correctCondenses = 0;
    this.totalCondenses = 0;
    this.chamber = [];
    this.spores = [];
    this.motes = [];
    this.particles = [];
    this.shockwaves = [];
    this.texts = [];
    this.sporeTimer = 0.2;
    this.moteTimer = this.level >= 2 ? 1.0 : 1.6;
    this.shakeTime = 0;

    // Set challenging charge values & moving tide barriers for Level 2
    if (this.network.nodes.length >= 2) {
      this.network.nodes[0].chargeValue = this.level >= 2 ? 2 : 1;
      this.network.nodes[0].color = COLORS.cyan;
      this.network.nodes[1].chargeValue = this.level >= 2 ? -2 : -1;
      this.network.nodes[1].color = COLORS.magenta;
    }

    this.barriers = this.level >= 2
      ? [
          { x: this.width * 0.25, y: this.height * 0.48, w: 120, h: 16, vx: 115, color: '#ff4d88', cycle: 0, period: 5.5, open: false },
          { x: this.width * 0.72, y: this.height * 0.64, w: 136, h: 16, vx: -135, color: '#a855f7', cycle: 2.75, period: 5.5, open: false },
        ]
      : [];

    this.player.reset(this.width / 2, this.height / 2);
    this.pointer.x = this.width / 2;
    this.pointer.y = this.height / 2;

    for (let i = 0; i < 6; i++) {
      this.spawnSpore();
    }

    this.emitHud();
    this.setState(GAME_STATES.PLAYING);
  }

  restartLevel() {
    this.start(this.level);
  }

  nextLevel() {
    const next = Math.min(4, this.level + 1);
    this.start(next);
  }

  pause() {
    if (this.state !== GAME_STATES.PLAYING) return;
    this.setState(GAME_STATES.PAUSED);
  }

  resume() {
    if (this.state !== GAME_STATES.PAUSED) return;
    this.setState(GAME_STATES.PLAYING);
  }

  levelComplete() {
    if (this.score > this.bestScore) {
      this.bestScore = this.score;
      localStorage.setItem(GAME_CONFIG.storageKey, String(this.bestScore));
    }
    this.audio.distill();
    const meta = LEVEL_META[this.level] || { name: `Cycle ${this.level}` };
    const accuracy = this.totalCondenses > 0
      ? Math.round((this.correctCondenses / this.totalCondenses) * 100)
      : 100;
    const purityBonus = Math.round(accuracy * 2);
    this.score += purityBonus;
    this.callbacks.onLevelComplete?.({
      level: this.level,
      levelName: meta.name,
      score: this.score,
      time: this.levelTimer,
      temp: Math.round(this.flaskTemp),
      charge: Math.round(this.pulseEnergy),
      accuracy,
    });
    this.setState(GAME_STATES.LEVEL_COMPLETE);
  }

  gameOver() {
    if (this.score > this.bestScore) {
      this.bestScore = this.score;
      localStorage.setItem(GAME_CONFIG.storageKey, String(this.bestScore));
    }
    this.callbacks.onGameOver?.({
      score: this.score,
      best: this.bestScore,
      distilled: this.distilledCount,
      level: this.level,
    });
    this.setState(GAME_STATES.GAME_OVER);
  }

  triggerPulse() {
    if (this.pulseEnergy < GAME_CONFIG.pulseCost) return;
    this.pulseEnergy -= GAME_CONFIG.pulseCost;
    this.audio.pulse();
    this.shockwaves.push(new Shockwave(this.player.x, this.player.y, GAME_CONFIG.pulseRadius, COLORS.cyan));
    this.spawnBurst(this.player.x, this.player.y, COLORS.cyan, 16);

    let cleared = 0;
    this.motes = this.motes.filter((mote) => {
      const dist = Math.hypot(mote.x - this.player.x, mote.y - this.player.y);
      if (dist <= GAME_CONFIG.pulseRadius) {
        cleared += 1;
        this.score += 40 * this.combo;
        this.spawnBurst(mote.x, mote.y, COLORS.void, 12);
        this.texts.push(new FloatingText(mote.x, mote.y - 10, `+${40 * this.combo}`, '#d7b4ff'));
        return false;
      }
      return true;
    });

    if (cleared > 0) {
      this.texts.push(new FloatingText(this.player.x, this.player.y - 42, `Purged x${cleared}`, COLORS.cyan));
    }
    this.emitHud();
  }

  spawnSpore() {
    const type = SPORE_TYPES[Math.floor(Math.random() * SPORE_TYPES.length)];
    const fromSide = Math.random() < 0.7;
    const x = fromSide ? (Math.random() < 0.5 ? 20 : this.width - 20) : 60 + Math.random() * (this.width - 120);
    const y = fromSide ? 90 + Math.random() * (this.height - 150) : 85;
    const vx = (Math.random() - 0.5) * 90;
    const vy = (Math.random() - 0.5) * 70;
    this.spores.push(new Spore(x, y, type, vx, vy));
  }

  spawnMote() {
    const edge = Math.floor(Math.random() * 4);
    let x = 0;
    let y = 0;
    if (edge === 0) { x = Math.random() * this.width; y = -20; }
    else if (edge === 1) { x = this.width + 20; y = Math.random() * this.height; }
    else if (edge === 2) { x = Math.random() * this.width; y = this.height + 20; }
    else { x = -20; y = Math.random() * this.height; }

    const dx = this.player.x - x;
    const dy = this.player.y - y;
    const dist = Math.hypot(dx, dy) || 1;
    const speed = 70 + this.level * 10;
    this.motes.push(new AbyssalMote(x, y, (dx / dist) * speed, (dy / dist) * speed));
  }

  spawnBurst(x, y, color, count = 10) {
    for (let i = 0; i < count; i++) {
      const a = (Math.PI * 2 * i) / count + Math.random() * 0.4;
      const spd = 60 + Math.random() * 190;
      this.particles.push(new Particle(x, y, Math.cos(a) * spd, Math.sin(a) * spd, color, 2.5 + Math.random() * 3.5, 0.55 + Math.random() * 0.35));
    }
  }

  startLoop() {
    this.lastTime = performance.now();
    const tick = (now) => {
      const dt = Math.min(0.05, (now - this.lastTime) / 1000);
      this.lastTime = now;
      this.elapsed += dt;

      if (this.state === 'playing') {
        this.update(dt);
      } else {
        this.updateAmbient(dt);
      }

      this.render();
      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  updateAmbient(dt) {
    for (const b of this.bubbles) {
      b.y -= b.speed * dt;
      b.x += Math.sin(this.elapsed * 1.4 + b.drift) * 14 * dt;
      if (b.y < -24) {
        b.y = this.height + 24;
        b.x = Math.random() * this.width;
      }
    }

    for (const p of this.plankton) {
      p.y -= p.speedY * dt;
      p.x += Math.sin(this.elapsed * 0.9 + p.phase) * 12 * dt;
      if (p.y < -12) {
        p.y = this.height + 12;
        p.x = Math.random() * this.width;
      }
    }

    for (const j of this.jellies) {
      j.y -= j.speed * dt;
      j.x += Math.sin(this.elapsed * 0.65 + j.phase) * 18 * dt;
      if (j.y < -90) {
        j.y = this.height + 90;
        j.x = 60 + Math.random() * Math.max(100, this.width - 120);
      }
    }

    const chargeRatio = this.pulseEnergy / GAME_CONFIG.maxPulse;
    this.network.update(dt, chargeRatio, this.distilledCount, this.targetDistills, ({ type, color, flask, match }) => {
      if (this.state !== GAME_STATES.PLAYING) return;
      this.totalCondenses += 1;
      if (match) {
        this.correctCondenses += 1;
        const reward = 60 * this.combo;
        this.score += reward;
        this.pulseEnergy = Math.min(GAME_CONFIG.maxPulse, this.pulseEnergy + 8);
        this.flaskTemp = Math.max(GAME_CONFIG.baseTemp, this.flaskTemp - 4);
        this.audio.collect(1);
        this.spawnBurst(flask.x, flask.y - 12, color, 8);
        this.texts.push(new FloatingText(flask.x, flask.y - 34, `+${reward} ${SPORE_META[type].label} Condensed`, color));
      } else {
        this.flaskTemp = Math.min(GAME_CONFIG.maxTemp, this.flaskTemp + 14);
        this.shakeTime = 0.14;
        this.audio.hit();
        this.spawnBurst(flask.x, flask.y - 12, '#ff4d6d', 8);
        this.texts.push(new FloatingText(flask.x, flask.y - 30, 'Mismatch! +14° Temp', '#ff6b8b'));
        if (this.flaskTemp >= GAME_CONFIG.maxTemp) {
          this.texts.push(new FloatingText(this.player.x, this.player.y - 44, 'OVERHEAT FAILURE!', '#ff2a5f'));
          this.emitHud();
          this.gameOver();
        }
      }
    });
  }

  update(dt) {
    this.updateAmbient(dt);

    if (this.shakeTime > 0) this.shakeTime = Math.max(0, this.shakeTime - dt);

    // Keyboard movement overrides pointer target smoothly
    let moveX = 0;
    let moveY = 0;
    if (this.keys.has('w') || this.keys.has('arrowup')) moveY -= 1;
    if (this.keys.has('s') || this.keys.has('arrowdown')) moveY += 1;
    if (this.keys.has('a') || this.keys.has('arrowleft')) moveX -= 1;
    if (this.keys.has('d') || this.keys.has('arrowright')) moveX += 1;

    if (moveX !== 0 || moveY !== 0) {
      const len = Math.hypot(moveX, moveY);
      this.pointer.x = this.player.x + (moveX / len) * 90;
      this.pointer.y = this.player.y + (moveY / len) * 90;
    }

    this.player.update(dt, this.pointer.x, this.pointer.y, GAME_CONFIG.playerSpeed, this.width, this.height);

    // Pulse energy regeneration & timer/temperature update
    this.levelTimer += dt;
    this.pulseEnergy = Math.min(GAME_CONFIG.maxPulse, this.pulseEnergy + GAME_CONFIG.pulseRegenPerSec * dt);
    const coolRate = this.network.condensingBoost ? GAME_CONFIG.tempCoolPerSec * 2.2 : GAME_CONFIG.tempCoolPerSec;
    this.flaskTemp = Math.max(GAME_CONFIG.baseTemp, this.flaskTemp - coolRate * dt);
    if (this.flaskTemp >= GAME_CONFIG.maxTemp) {
      this.emitHud();
      this.gameOver();
    }

    // Combo decay
    if (this.comboTimer > 0) {
      this.comboTimer -= dt;
      if (this.comboTimer <= 0) {
        this.combo = 1;
      }
    }

    // Spawners
    this.sporeTimer -= dt;
    if (this.sporeTimer <= 0 && this.spores.length < 14) {
      this.spawnSpore();
      this.sporeTimer = Math.max(0.55, 1.35 - this.level * 0.08);
    }

    this.moteTimer -= dt;
    if (this.moteTimer <= 0 && this.motes.length < 5 + this.level * 2) {
      this.spawnMote();
      this.moteTimer = Math.max(0.85, 2.3 - this.level * 0.14);
    }

    // Update spores & collect
    this.spores = this.spores.filter((spore) => {
      spore.update(dt, this.player, GAME_CONFIG.attractRadius, this.width, this.height);
      const dist = Math.hypot(spore.x - this.player.x, spore.y - this.player.y);
      if (dist < this.player.radius + spore.radius) {
        this.collectSpore(spore);
        return false;
      }
      return true;
    });

    // Update moving tide barriers (Level 2) with timed openings & rail restriction
    for (const b of this.barriers) {
      b.cycle = (b.cycle + dt) % b.period;
      b.open = b.cycle > b.period * 0.65;
      b.warning = !b.open && b.cycle > b.period * 0.5;
      b.x += b.vx * dt;
      if (b.x - b.w / 2 < 24 || b.x + b.w / 2 > this.width - 24) {
        b.vx *= -1;
      }
      if (!b.open) {
        const hitX = Math.abs(this.player.x - b.x) < b.w / 2 + this.player.radius * 0.7;
        const hitY = Math.abs(this.player.y - b.y) < b.h / 2 + this.player.radius * 0.7;
        if (hitX && hitY && this.player.hurtTimer <= 0) {
          this.damagePlayer(14, this.player.x, this.player.y);
        }
      }
    }

    // Update abyssal motes & collisions
    this.motes = this.motes.filter((mote) => {
      mote.update(dt, this.player, this.level);
      const dist = Math.hypot(mote.x - this.player.x, mote.y - this.player.y);
      if (dist < this.player.radius + mote.radius - 4) {
        this.damagePlayer(18, mote.x, mote.y);
        return false;
      }
      return mote.age < 18;
    });

    // Update VFX
    this.particles = this.particles.filter((p) => { p.update(dt); return p.life > 0; });
    this.shockwaves = this.shockwaves.filter((s) => { s.update(dt); return s.life > 0; });
    this.texts = this.texts.filter((t) => { t.update(dt); return t.life > 0; });

    this.emitHud();
  }

  collectSpore(spore) {
    const meta = SPORE_META[spore.type];
    this.score += meta.points * this.combo;
    this.flaskTemp = Math.min(GAME_CONFIG.maxTemp, this.flaskTemp + GAME_CONFIG.tempGainPerSpore);
    this.pulseEnergy = Math.min(GAME_CONFIG.maxPulse, this.pulseEnergy + 6);
    this.audio.collect(this.chamber.length);
    this.spawnBurst(spore.x, spore.y, meta.color, 9);
    this.chamber.push(spore.type);

    if (this.chamber.length >= GAME_CONFIG.chamberSize) {
      const elixir = evaluateDistillation(this.chamber);
      this.chamber = [];
      this.distilledCount += 1;
      this.combo = Math.min(8, this.combo + 1);
      this.comboTimer = 6.5;
      this.score += elixir.bonus * this.combo;
      this.health = Math.min(GAME_CONFIG.maxHealth, this.health + elixir.heal);
      this.pulseEnergy = Math.min(GAME_CONFIG.maxPulse, this.pulseEnergy + elixir.pulse);
      this.flaskTemp = Math.min(GAME_CONFIG.maxTemp, this.flaskTemp + GAME_CONFIG.tempGainPerDistill);
      this.player.flashTimer = 0.4;

      this.audio.distill();
      this.shockwaves.push(new Shockwave(this.player.x, this.player.y, 130, elixir.color));
      this.spawnBurst(this.player.x, this.player.y, elixir.color, 20);
      this.texts.push(new FloatingText(this.player.x, this.player.y - 38, `${elixir.name}! +${elixir.bonus * this.combo}`, elixir.color));

      if (this.distilledCount >= this.targetDistills) {
        this.emitHud();
        this.levelComplete();
      }
    }
  }

  damagePlayer(amount, x, y) {
    this.health = Math.max(0, this.health - amount);
    this.combo = 1;
    this.comboTimer = 0;
    this.player.hurtTimer = 0.7;
    this.shakeTime = 0.25;
    this.audio.hit();
    this.spawnBurst(x, y, '#ff4d88', 14);
    this.texts.push(new FloatingText(this.player.x, this.player.y - 30, `-${amount} Vitality`, '#ff77a8'));

    if (this.health <= 0) {
      this.emitHud();
      this.gameOver();
    }
  }

  emitHud() {
    this.callbacks.onHudUpdate?.({
      score: this.score,
      level: this.level,
      distilled: this.distilledCount,
      targetDistills: this.targetDistills,
      timer: this.levelTimer,
      combo: this.combo,
      health: this.health,
      temp: this.flaskTemp,
      pulse: this.pulseEnergy,
      chamber: this.chamber,
      purity: this.totalCondenses > 0 ? Math.round((this.correctCondenses / this.totalCondenses) * 100) : 100,
      nodesText: this.network.nodes.map((n) => `${n.label}${n.chargeValue > 0 ? '+' : ''}${n.chargeValue}`).join(' '),
      alert: this.network.hasRailConflict()
        ? '⚠ Rail Charge Conflict! Press [F]'
        : this.flaskTemp >= 88
          ? '🔥 CRITICAL TEMP! Boost [C]'
          : this.flaskTemp >= 65
            ? '⚠ High Flask Temp — Cool with [C]'
            : '',
    });
  }

  renderBackground(ctx) {
    // Deep bioluminescent water gradient
    const bg = ctx.createLinearGradient(0, 0, 0, this.height);
    bg.addColorStop(0, '#0a3a52');
    bg.addColorStop(0.42, '#051d30');
    bg.addColorStop(1, '#020912');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, this.width, this.height);

    // Animated caustic light shafts from the surface
    ctx.save();
    for (let i = 0; i < 5; i++) {
      const baseX = (i / 4) * this.width + Math.sin(this.elapsed * 0.35 + i * 1.7) * 70;
      const beamW = 90 + Math.sin(this.elapsed * 0.5 + i) * 35;
      const ray = ctx.createLinearGradient(baseX, 0, baseX + 60, this.height * 0.78);
      ray.addColorStop(0, 'rgba(72, 232, 255, 0.14)');
      ray.addColorStop(0.6, 'rgba(30, 170, 210, 0.04)');
      ray.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = ray;
      ctx.beginPath();
      ctx.moveTo(baseX - beamW * 0.5, 0);
      ctx.lineTo(baseX + beamW * 0.5, 0);
      ctx.lineTo(baseX + beamW * 1.4, this.height * 0.8);
      ctx.lineTo(baseX - beamW * 0.8, this.height * 0.8);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();

    // Ambient drifting bioluminescent plankton
    for (const p of this.plankton) {
      const twinkle = 0.35 + 0.55 * (0.5 + 0.5 * Math.sin(this.elapsed * 2.4 + p.phase));
      ctx.save();
      ctx.globalAlpha = twinkle;
      ctx.fillStyle = p.color;
      ctx.shadowColor = p.color;
      ctx.shadowBlur = 10;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Gentle glowing jellyfish silhouettes
    for (const j of this.jellies) {
      const pulse = 1 + Math.sin(this.elapsed * 2.1 + j.phase) * 0.1;
      ctx.save();
      ctx.translate(j.x, j.y);
      ctx.scale(j.scale * pulse, j.scale / pulse);
      ctx.globalAlpha = 0.24;
      ctx.fillStyle = j.color;
      ctx.shadowColor = j.color;
      ctx.shadowBlur = 22;
      ctx.beginPath();
      ctx.arc(0, 0, 22, Math.PI, 0);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = j.color;
      ctx.lineWidth = 1.6;
      for (let t = -1; t <= 1; t++) {
        ctx.beginPath();
        ctx.moveTo(t * 10, 0);
        const wave = Math.sin(this.elapsed * 2.6 + j.phase + t) * 8;
        ctx.quadraticCurveTo(t * 12 + wave, 18, t * 8 - wave * 0.5, 42);
        ctx.stroke();
      }
      ctx.restore();
    }

    // Ambient bubbles
    const bubbleSprite = this.assets.get('bubble');
    for (const b of this.bubbles) {
      if (bubbleSprite) {
        ctx.globalAlpha = 0.45;
        ctx.drawImage(bubbleSprite, b.x - b.size / 2, b.y - b.size / 2, b.size, b.size);
      }
    }
    ctx.globalAlpha = 1;

    // Swaying underwater plants (kelp blades)
    for (const k of this.kelp) {
      const sway1 = Math.sin(this.elapsed * 1.15 + k.phase) * 18;
      const sway2 = Math.cos(this.elapsed * 0.9 + k.phase) * 24;
      ctx.save();
      ctx.strokeStyle = k.color;
      ctx.lineWidth = k.width;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(k.x, k.baseY);
      ctx.bezierCurveTo(
        k.x + sway1, k.baseY - k.len * 0.35,
        k.x - sway2 * 0.6, k.baseY - k.len * 0.7,
        k.x + sway2, k.baseY - k.len
      );
      ctx.stroke();

      // Bioluminescent leaf tip
      ctx.fillStyle = k.tip;
      ctx.shadowColor = k.tip;
      ctx.shadowBlur = 10;
      ctx.beginPath();
      ctx.arc(k.x + sway2, k.baseY - k.len, 3.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Flowing ocean currents
    for (const cur of this.currents) {
      ctx.save();
      ctx.strokeStyle = cur.color;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      for (let x = 0; x <= this.width; x += 28) {
        const y = cur.y + Math.sin(x * 0.008 + this.elapsed * cur.speed + cur.offset) * cur.amp;
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
      ctx.restore();
    }

    // Glowing coral shelves
    for (const s of this.shelves) {
      ctx.save();
      const shelfGrad = ctx.createLinearGradient(0, s.y, 0, s.y + s.h);
      shelfGrad.addColorStop(0, '#0c3048');
      shelfGrad.addColorStop(1, '#020b15');
      ctx.fillStyle = shelfGrad;
      ctx.beginPath();
      ctx.moveTo(s.x - 10, this.height + 10);
      ctx.lineTo(s.x - 10, s.y + 18);
      ctx.quadraticCurveTo(s.x + s.w * 0.5, s.y - 16, s.x + s.w + 10, s.y + 20);
      ctx.lineTo(s.x + s.w + 10, this.height + 10);
      ctx.closePath();
      ctx.fill();

      // Glowing shelf rim
      ctx.strokeStyle = s.glow;
      ctx.globalAlpha = 0.42;
      ctx.lineWidth = 3;
      ctx.shadowColor = s.glow;
      ctx.shadowBlur = 16;
      ctx.beginPath();
      ctx.moveTo(s.x, s.y + 14);
      ctx.quadraticCurveTo(s.x + s.w * 0.5, s.y - 16, s.x + s.w, s.y + 16);
      ctx.stroke();
      ctx.restore();
    }

    // Laboratory platforms on reef shelves
    for (const pf of this.platforms) {
      const px = pf.x - pf.w / 2;
      ctx.save();
      // Support struts
      ctx.strokeStyle = 'rgba(130, 175, 195, 0.35)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(px + 20, pf.y + pf.h);
      ctx.lineTo(px + 12, this.height);
      ctx.moveTo(px + pf.w - 20, pf.y + pf.h);
      ctx.lineTo(px + pf.w - 12, this.height);
      ctx.stroke();

      // Brass/glass deck
      ctx.fillStyle = '#0e293c';
      ctx.strokeStyle = 'rgba(255, 212, 94, 0.55)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(px, pf.y, pf.w, pf.h, 6);
      ctx.fill();
      ctx.stroke();

      // Glowing node lamps along platform
      const pulse = 0.7 + 0.3 * Math.sin(this.elapsed * 3.2 + pf.x * 0.02);
      ctx.fillStyle = pf.lamp;
      ctx.shadowColor = pf.lamp;
      ctx.shadowBlur = 14 * pulse;
      for (let i = 0; i < 3; i++) {
        const lx = px + 26 + i * ((pf.w - 52) / 2);
        ctx.beginPath();
        ctx.arc(lx, pf.y + pf.h / 2, 3.2, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // Swaying bioluminescent coral silhouettes along seabed
    for (const c of this.corals) {
      const sway = Math.sin(this.elapsed * 1.1 + c.phase) * 12;
      ctx.save();
      ctx.strokeStyle = c.hue;
      ctx.lineWidth = c.width;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(c.x, this.height + 10);
      ctx.quadraticCurveTo(c.x + sway * 0.6, this.height - c.height * 0.55, c.x + sway, this.height - c.height);
      ctx.stroke();

      // Bioluminescent coral tip polyp
      ctx.fillStyle = c.glow;
      ctx.shadowColor = c.glow;
      ctx.shadowBlur = 14;
      ctx.beginPath();
      ctx.arc(c.x + sway, this.height - c.height, 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Subtle deep-water vignette for aquatic lighting depth
    const vig = ctx.createRadialGradient(
      this.width * 0.5, this.height * 0.42, Math.min(this.width, this.height) * 0.28,
      this.width * 0.5, this.height * 0.5, Math.max(this.width, this.height) * 0.78
    );
    vig.addColorStop(0, 'rgba(0, 0, 0, 0)');
    vig.addColorStop(1, 'rgba(1, 6, 14, 0.48)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, this.width, this.height);
  }

  render() {
    const ctx = this.ctx;
    ctx.save();

    if (this.shakeTime > 0) {
      const mag = (this.shakeTime / 0.25) * 6;
      ctx.translate((Math.random() - 0.5) * mag, (Math.random() - 0.5) * mag);
    }

    this.renderBackground(ctx);
    const tempRatio = (this.flaskTemp - GAME_CONFIG.baseTemp) / (GAME_CONFIG.maxTemp - GAME_CONFIG.baseTemp);
    this.network.draw(ctx, this.elapsed, Math.max(0, Math.min(1, tempRatio)));

    // Render moving tide barriers (Level 2) with timed opening & warning indicators
    for (const b of this.barriers) {
      ctx.save();
      if (b.open) {
        // Timed opening: translucent dashed outline, safe to pass
        ctx.strokeStyle = 'rgba(78, 255, 176, 0.45)';
        ctx.lineWidth = 2;
        ctx.setLineDash([6, 6]);
        ctx.beginPath();
        ctx.roundRect(b.x - b.w / 2, b.y - b.h / 2, b.w, b.h, 8);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = 'rgba(78, 255, 176, 0.75)';
        ctx.font = '700 10px "Inter", system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('OPEN', b.x, b.y + 3.5);
      } else {
        ctx.fillStyle = 'rgba(22, 8, 36, 0.88)';
        ctx.strokeStyle = b.warning ? '#ffd45e' : b.color;
        ctx.lineWidth = b.warning ? 3 : 2.5;
        ctx.shadowColor = b.warning ? '#ffd45e' : b.color;
        ctx.shadowBlur = b.warning ? 22 : 16;
        ctx.beginPath();
        ctx.roundRect(b.x - b.w / 2, b.y - b.h / 2, b.w, b.h, 8);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = b.warning ? '#ffd45e' : b.color;
        ctx.globalAlpha = 0.65;
        ctx.beginPath();
        ctx.roundRect(b.x - b.w / 2 + 8, b.y - 2, b.w - 16, 4, 2);
        ctx.fill();

        if (b.warning) {
          ctx.globalAlpha = 0.95;
          ctx.fillStyle = '#ffd45e';
          ctx.font = '800 10px "Inter", system-ui, sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText('⚠ OPENING SOON', b.x, b.y - 12);
        }
      }
      ctx.restore();
    }

    for (const s of this.shockwaves) s.draw(ctx);
    for (const sp of this.spores) sp.draw(ctx, this.assets);
    for (const m of this.motes) m.draw(ctx, this.assets);
    this.player.draw(ctx, this.assets, this.chamber);
    for (const p of this.particles) p.draw(ctx);
    for (const t of this.texts) t.draw(ctx);

    ctx.restore();
  }
}
