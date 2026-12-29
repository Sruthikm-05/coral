import { SPORE_META } from './config.js';

export class PlayerAlembic {
  constructor(x, y, radius) {
    this.x = x;
    this.y = y;
    this.vx = 0;
    this.vy = 0;
    this.radius = radius;
    this.tilt = 0;
    this.bobPhase = 0;
    this.hurtTimer = 0;
    this.flashTimer = 0;
  }

  reset(x, y) {
    this.x = x;
    this.y = y;
    this.vx = 0;
    this.vy = 0;
    this.tilt = 0;
    this.hurtTimer = 0;
    this.flashTimer = 0;
  }

  update(dt, targetX, targetY, speed, width, height) {
    this.bobPhase += dt * 2.8;
    if (this.hurtTimer > 0) this.hurtTimer = Math.max(0, this.hurtTimer - dt);
    if (this.flashTimer > 0) this.flashTimer = Math.max(0, this.flashTimer - dt);

    const dx = targetX - this.x;
    const dy = targetY - this.y;
    const dist = Math.hypot(dx, dy);

    if (dist > 2) {
      const pull = Math.min(speed, dist * 7.5);
      this.vx += ((dx / dist) * pull - this.vx) * Math.min(1, dt * 10);
      this.vy += ((dy / dist) * pull - this.vy) * Math.min(1, dt * 10);
    } else {
      this.vx *= Math.pow(0.02, dt);
      this.vy *= Math.pow(0.02, dt);
    }

    this.x += this.vx * dt;
    this.y += this.vy * dt;

    const pad = this.radius + 14;
    this.x = Math.max(pad, Math.min(width - pad, this.x));
    this.y = Math.max(pad + 64, Math.min(height - pad - 18, this.y));

    const desiredTilt = Math.max(-0.28, Math.min(0.28, this.vx / 900));
    this.tilt += (desiredTilt - this.tilt) * Math.min(1, dt * 9);
  }

  draw(ctx, assets, chamberColors) {
    const sprite = assets.get('alembic');
    const bob = Math.sin(this.bobPhase) * 4;

    ctx.save();
    ctx.translate(this.x, this.y + bob);
    ctx.rotate(this.tilt);

    // Subtle attraction ring
    ctx.save();
    ctx.strokeStyle = this.hurtTimer > 0
      ? 'rgba(255, 77, 136, 0.45)'
      : this.flashTimer > 0
        ? 'rgba(78, 255, 176, 0.5)'
        : 'rgba(59, 245, 255, 0.16)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(0, 0, this.radius + 16 + Math.sin(this.bobPhase * 1.4) * 3, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    // Glowing liquid inside the glass flask reflecting chamber spores
    if (chamberColors.length > 0) {
      const liquidColor = SPORE_META[chamberColors[chamberColors.length - 1]].color;
      const fillRatio = chamberColors.length / 3;
      const g = ctx.createRadialGradient(0, 12, 2, 0, 10, 24);
      g.addColorStop(0, '#ffffff');
      g.addColorStop(0.35, liquidColor);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.globalAlpha = 0.45 + fillRatio * 0.45;
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, 8, 12 + fillRatio * 12, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    }

    if (sprite) {
      ctx.drawImage(sprite, -46, -48, 92, 92);
    }

    // Hurt blink overlay
    if (this.hurtTimer > 0 && Math.floor(this.hurtTimer * 18) % 2 === 0) {
      ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = 'rgba(255, 60, 130, 0.35)';
      ctx.beginPath();
      ctx.arc(0, 0, this.radius + 6, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }
}

export class Spore {
  constructor(x, y, type, vx, vy) {
    this.x = x;
    this.y = y;
    this.type = type;
    this.vx = vx;
    this.vy = vy;
    this.radius = 15;
    this.phase = Math.random() * Math.PI * 2;
    this.life = 0;
  }

  update(dt, player, attractRadius, width, height) {
    this.life += dt;
    this.phase += dt * 3;
    const dx = player.x - this.x;
    const dy = player.y - this.y;
    const dist = Math.hypot(dx, dy);

    if (dist < attractRadius && dist > 1) {
      const pull = (1 - dist / attractRadius) * 420;
      this.vx += (dx / dist) * pull * dt;
      this.vy += (dy / dist) * pull * dt;
    }

    this.vx += Math.sin(this.phase) * 14 * dt;
    this.vy += Math.cos(this.phase * 0.8) * 10 * dt;

    // Gentle drag
    this.vx *= Math.pow(0.55, dt);
    this.vy *= Math.pow(0.55, dt);

    this.x += this.vx * dt;
    this.y += this.vy * dt;

    // Wrap horizontally, bounce softly vertically
    if (this.x < -30) this.x = width + 25;
    if (this.x > width + 30) this.x = -25;
    if (this.y < 70 && this.vy < 0) this.vy *= -0.7;
    if (this.y > height - 30 && this.vy > 0) this.vy *= -0.7;
  }

  draw(ctx, assets) {
    const sprite = assets.get(`spore_${this.type}`);
    const pulse = 1 + Math.sin(this.phase * 1.6) * 0.1;
    const drawSize = 46 * pulse;
    if (sprite) {
      ctx.drawImage(sprite, this.x - drawSize / 2, this.y - drawSize / 2, drawSize, drawSize);
    }
  }
}

export class AbyssalMote {
  constructor(x, y, vx, vy, radius = 17) {
    this.x = x;
    this.y = y;
    this.vx = vx;
    this.vy = vy;
    this.radius = radius;
    this.angle = Math.random() * Math.PI * 2;
    this.spin = (Math.random() - 0.5) * 2.4;
    this.age = 0;
  }

  update(dt, player, level) {
    this.age += dt;
    this.angle += this.spin * dt;
    // Slight homing drift that increases gently with cycle
    const dx = player.x - this.x;
    const dy = player.y - this.y;
    const dist = Math.hypot(dx, dy) || 1;
    const steer = 22 + level * 6;
    this.vx += (dx / dist) * steer * dt;
    this.vy += (dy / dist) * steer * dt;

    const maxSpeed = 135 + level * 14;
    const speed = Math.hypot(this.vx, this.vy);
    if (speed > maxSpeed) {
      this.vx = (this.vx / speed) * maxSpeed;
      this.vy = (this.vy / speed) * maxSpeed;
    }

    this.x += this.vx * dt;
    this.y += this.vy * dt;
  }

  draw(ctx, assets) {
    const sprite = assets.get('abyssal_mote');
    ctx.save();
    ctx.translate(this.x, this.y);
    ctx.rotate(this.angle);
    if (sprite) {
      ctx.drawImage(sprite, -28, -28, 56, 56);
    }
    ctx.restore();
  }
}

export class Particle {
  constructor(x, y, vx, vy, color, size, life) {
    this.x = x;
    this.y = y;
    this.vx = vx;
    this.vy = vy;
    this.color = color;
    this.size = size;
    this.life = life;
    this.maxLife = life;
  }

  update(dt) {
    this.life -= dt;
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    this.vx *= Math.pow(0.25, dt);
    this.vy *= Math.pow(0.25, dt);
  }

  draw(ctx) {
    const alpha = Math.max(0, this.life / this.maxLife);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = this.color;
    ctx.shadowColor = this.color;
    ctx.shadowBlur = 10;
    ctx.beginPath();
    ctx.arc(this.x, this.y, this.size * (0.4 + 0.6 * alpha), 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

export class Shockwave {
  constructor(x, y, maxRadius, color = '#3bf5ff') {
    this.x = x;
    this.y = y;
    this.radius = 12;
    this.maxRadius = maxRadius;
    this.color = color;
    this.life = 0.48;
    this.maxLife = 0.48;
  }

  update(dt) {
    this.life -= dt;
    const progress = 1 - Math.max(0, this.life / this.maxLife);
    this.radius = 14 + (this.maxRadius - 14) * (1 - Math.pow(1 - progress, 3));
  }

  draw(ctx) {
    const alpha = Math.max(0, this.life / this.maxLife);
    ctx.save();
    ctx.globalAlpha = alpha * 0.85;
    ctx.strokeStyle = this.color;
    ctx.lineWidth = 4 * alpha + 1;
    ctx.shadowColor = this.color;
    ctx.shadowBlur = 18;
    ctx.beginPath();
    ctx.arc(this.x, this.y, this.radius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
}

export class FloatingText {
  constructor(x, y, text, color = '#eafaff') {
    this.x = x;
    this.y = y;
    this.text = text;
    this.color = color;
    this.life = 1.05;
    this.maxLife = 1.05;
  }

  update(dt) {
    this.life -= dt;
    this.y -= 42 * dt;
  }

  draw(ctx) {
    const alpha = Math.max(0, this.life / this.maxLife);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.font = '700 15px "Inter", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = this.color;
    ctx.shadowColor = this.color;
    ctx.shadowBlur = 12;
    ctx.fillText(this.text, this.x, this.y);
    ctx.restore();
  }
}
