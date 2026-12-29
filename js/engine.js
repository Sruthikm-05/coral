import { COLORS, GAME_CONFIG, GAME_STATES, LEVEL_META, SPORE_META, SPORE_TYPES, evaluateDistillation } from './config.js';
import { AbyssalMote, FloatingText, Particle, PlayerAlembic, Shockwave, Spore } from './entities.js';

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
    this.flaskTemp = GAME_CONFIG.baseTemp;
    this.levelTimer = 0;
    this.chamber = [];
    this.spores = [];
    this.motes = [];
    this.particles = [];
    this.shockwaves = [];
    this.texts = [];
    this.sporeTimer = 0.2;
    this.moteTimer = 1.6;
    this.shakeTime = 0;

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
    this.callbacks.onLevelComplete?.({
      level: this.level,
      levelName: meta.name,
      score: this.score,
      time: this.levelTimer,
      temp: Math.round(this.flaskTemp),
      charge: Math.round(this.pulseEnergy),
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
    this.flaskTemp = Math.max(GAME_CONFIG.baseTemp, this.flaskTemp - GAME_CONFIG.tempCoolPerSec * dt);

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
  }

  render() {
    const ctx = this.ctx;
    ctx.save();

    if (this.shakeTime > 0) {
      const mag = (this.shakeTime / 0.25) * 6;
      ctx.translate((Math.random() - 0.5) * mag, (Math.random() - 0.5) * mag);
    }

    this.renderBackground(ctx);

    for (const s of this.shockwaves) s.draw(ctx);
    for (const sp of this.spores) sp.draw(ctx, this.assets);
    for (const m of this.motes) m.draw(ctx, this.assets);
    this.player.draw(ctx, this.assets, this.chamber);
    for (const p of this.particles) p.draw(ctx);
    for (const t of this.texts) t.draw(ctx);

    ctx.restore();
  }
}
