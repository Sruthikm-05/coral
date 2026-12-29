import { COLORS, SPORE_META, SPORE_TYPES } from './config.js';

/**
 * AssetManager handles both external image loading (if needed later)
 * and procedural offscreen-canvas sprite generation for silky 60fps rendering.
 */
export class AssetManager {
  constructor() {
    this.sprites = new Map();
    this.ready = false;
  }

  async init(externalManifest = []) {
    const loaders = externalManifest.map(({ key, src }) => this.loadImage(key, src));
    await Promise.allSettled(loaders);
    this.generateProceduralAssets();
    this.ready = true;
    return this;
  }

  loadImage(key, src) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => {
        this.sprites.set(key, img);
        resolve(img);
      };
      img.onerror = reject;
      img.src = src;
    });
  }

  get(key) {
    return this.sprites.get(key) || null;
  }

  createOffscreen(width, height) {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    return canvas;
  }

  generateProceduralAssets() {
    for (const type of SPORE_TYPES) {
      this.sprites.set(`spore_${type}`, this.makeSporeSprite(SPORE_META[type]));
    }
    this.sprites.set('abyssal_mote', this.makeAbyssalSprite());
    this.sprites.set('bubble', this.makeBubbleSprite());
    this.sprites.set('alembic', this.makeAlembicSprite());
  }

  makeSporeSprite(meta) {
    const size = 64;
    const c = this.createOffscreen(size, size);
    const ctx = c.getContext('2d');
    const cx = size / 2;
    const cy = size / 2;

    const halo = ctx.createRadialGradient(cx, cy, 4, cx, cy, 28);
    halo.addColorStop(0, '#ffffff');
    halo.addColorStop(0.28, meta.color);
    halo.addColorStop(0.65, meta.glow.replace('0.75', '0.28'));
    halo.addColorStop(1, 'rgba(0,0,0,0)');

    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(cx, cy, 28, 0, Math.PI * 2);
    ctx.fill();

    // Inner crystal core
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(cx, cy, 7.5, 0, Math.PI * 2);
    ctx.fill();

    // Subtle specular highlight
    ctx.fillStyle = 'rgba(255,255,255,0.65)';
    ctx.beginPath();
    ctx.arc(cx - 3, cy - 3.5, 2.8, 0, Math.PI * 2);
    ctx.fill();

    return c;
  }

  makeAbyssalSprite() {
    const size = 76;
    const c = this.createOffscreen(size, size);
    const ctx = c.getContext('2d');
    const cx = size / 2;
    const cy = size / 2;

    const aura = ctx.createRadialGradient(cx, cy, 6, cx, cy, 34);
    aura.addColorStop(0, 'rgba(155, 92, 255, 0.95)');
    aura.addColorStop(0.5, 'rgba(110, 32, 180, 0.35)');
    aura.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(cx, cy, 34, 0, Math.PI * 2);
    ctx.fill();

    // Spiky shadow hull
    ctx.save();
    ctx.translate(cx, cy);
    ctx.fillStyle = COLORS.voidCore;
    ctx.strokeStyle = '#c490ff';
    ctx.lineWidth = 2;
    ctx.beginPath();
    const spikes = 8;
    for (let i = 0; i < spikes * 2; i++) {
      const r = i % 2 === 0 ? 18 : 11;
      const a = (i * Math.PI) / spikes;
      const x = Math.cos(a) * r;
      const y = Math.sin(a) * r;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Glowing eye/core
    ctx.fillStyle = '#ff4dc4';
    ctx.beginPath();
    ctx.arc(0, 0, 4.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    return c;
  }

  makeBubbleSprite() {
    const size = 32;
    const c = this.createOffscreen(size, size);
    const ctx = c.getContext('2d');
    const cx = size / 2;
    const cy = size / 2;

    ctx.strokeStyle = 'rgba(170, 245, 255, 0.45)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(cx, cy, 11, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = 'rgba(220, 252, 255, 0.55)';
    ctx.beginPath();
    ctx.arc(cx - 4, cy - 4, 2.8, 0, Math.PI * 2);
    ctx.fill();

    return c;
  }

  makeAlembicSprite() {
    const size = 128;
    const c = this.createOffscreen(size, size);
    const ctx = c.getContext('2d');
    const cx = size / 2;
    const cy = size / 2 + 8;

    // Soft glass outer glow
    const glow = ctx.createRadialGradient(cx, cy, 10, cx, cy, 52);
    glow.addColorStop(0, 'rgba(59, 245, 255, 0.35)');
    glow.addColorStop(0.65, 'rgba(59, 245, 255, 0.08)');
    glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(cx, cy, 52, 0, Math.PI * 2);
    ctx.fill();

    // Brass / coral collar ring
    ctx.strokeStyle = '#ffd45e';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(cx - 12, cy - 28);
    ctx.lineTo(cx + 12, cy - 28);
    ctx.stroke();

    // Curved alembic spout
    ctx.strokeStyle = 'rgba(180, 248, 255, 0.85)';
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(cx + 5, cy - 35);
    ctx.quadraticCurveTo(cx + 28, cy - 42, cx + 36, cy - 18);
    ctx.stroke();

    // Glass bulb silhouette
    const glassGrad = ctx.createRadialGradient(cx - 8, cy - 8, 4, cx, cy, 30);
    glassGrad.addColorStop(0, 'rgba(235, 255, 255, 0.55)');
    glassGrad.addColorStop(0.55, 'rgba(30, 120, 155, 0.32)');
    glassGrad.addColorStop(1, 'rgba(10, 48, 72, 0.7)');

    ctx.fillStyle = glassGrad;
    ctx.strokeStyle = 'rgba(165, 248, 255, 0.88)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(cx - 9, cy - 34);
    ctx.lineTo(cx + 9, cy - 34);
    ctx.lineTo(cx + 9, cy - 22);
    ctx.bezierCurveTo(cx + 30, cy - 14, cx + 32, cy + 26, cx, cy + 28);
    ctx.bezierCurveTo(cx - 32, cy + 26, cx - 30, cy - 14, cx - 9, cy - 22);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Coral cradle fins at bottom
    ctx.strokeStyle = 'rgba(255, 95, 210, 0.75)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(cx, cy + 6, 29, 0.25 * Math.PI, 0.75 * Math.PI);
    ctx.stroke();

    // Specular glass crescent
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.65)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(cx, cy + 2, 18, Math.PI * 1.08, Math.PI * 1.48);
    ctx.stroke();

    return c;
  }
}
