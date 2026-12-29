import { COLORS } from './config.js';

/**
 * Atoll Current Alembic Network:
 * Manages responsive node positioning, connected conduit rails,
 * vapor channels, condensation pipes, collection flasks, and charge visualization.
 */
export class AlembicNetwork {
  constructor() {
    this.nodes = [];
    this.rails = [];
    this.condenser = { x: 0, y: 0, r: 24 };
    this.vaporChannels = [];
    this.condensationPipes = [];
    this.flasks = [];
    this.chargeFlow = 0;
    this.selectedNodeIndex = 0;
    this.currentDir = 'both'; // 'both' | 'left' | 'right'
    this.condensingBoost = false;
    this.packets = [];
    this.packetTimer = 0.8;
  }

  getSelectedNode() {
    return this.nodes[this.selectedNodeIndex] || null;
  }

  selectNodeAt(x, y) {
    for (let i = 0; i < this.nodes.length; i++) {
      const n = this.nodes[i];
      if (Math.hypot(x - n.x, y - n.y) <= n.r + 16) {
        this.selectedNodeIndex = i;
        return { type: 'node', target: n };
      }
    }
    if (Math.hypot(x - this.condenser.x, y - this.condenser.y) <= this.condenser.r + 18) {
      this.condensingBoost = !this.condensingBoost;
      return { type: 'condenser', boost: this.condensingBoost };
    }
    return null;
  }

  cycleNode() {
    if (this.nodes.length === 0) return null;
    this.selectedNodeIndex = (this.selectedNodeIndex + 1) % this.nodes.length;
    return this.nodes[this.selectedNodeIndex];
  }

  cycleCurrentDirection() {
    const order = ['both', 'left', 'right'];
    this.currentDir = order[(order.indexOf(this.currentDir) + 1) % order.length];
    return this.currentDir;
  }

  toggleCondensation() {
    this.condensingBoost = !this.condensingBoost;
    return this.condensingBoost;
  }

  cycleSelectedCharge() {
    const node = this.getSelectedNode();
    if (!node) return null;
    const values = [2, 1, 0, -1, -2];
    const nextIdx = (values.indexOf(node.chargeValue) + 1) % values.length;
    node.chargeValue = values[nextIdx];
    node.color = node.chargeValue > 0 ? COLORS.cyan : node.chargeValue < 0 ? COLORS.magenta : COLORS.gold;
    return { node, conflict: this.hasRailConflict() };
  }

  hasRailConflict() {
    if (this.nodes.length < 2) return false;
    const a = this.nodes[0].chargeValue;
    const b = this.nodes[1].chargeValue;
    return a !== 0 && a === b;
  }

  layout(width, height, platforms = []) {
    const cx = width * 0.5;
    const nodeY = Math.max(150, height * 0.34);
    const nodeOffsetX = Math.min(width * 0.31, 310);

    // Two charged nodes positioned symmetrically in the reef current
    this.nodes = [
      { id: 'alpha', label: 'A', x: cx - nodeOffsetX, y: nodeY, r: 24, color: COLORS.cyan, charge: 1, chargeValue: 1 },
      { id: 'beta', label: 'B', x: cx + nodeOffsetX, y: nodeY, r: 24, color: COLORS.magenta, charge: 1, chargeValue: -1 },
    ];

    // Central condenser junction
    this.condenser = {
      x: cx,
      y: Math.max(125, height * 0.24),
      r: 22,
      color: COLORS.emerald,
    };

    // Connected rails linking the two nodes and feeding the condenser
    this.rails = [
      { from: this.nodes[0], to: this.condenser, curveY: -44, color: COLORS.cyan },
      { from: this.nodes[1], to: this.condenser, curveY: -44, color: COLORS.magenta },
      { from: this.nodes[0], to: this.nodes[1], curveY: 62, color: COLORS.gold },
    ];

    // Three collection flasks seated on the laboratory platforms
    const defaultFlasks = [
      { x: width * 0.14, y: height - 124, color: COLORS.cyan },
      { x: width * 0.5, y: height - 74, color: COLORS.gold },
      { x: width * 0.84, y: height - 137, color: COLORS.magenta },
    ];

    this.flasks = defaultFlasks.map((def, i) => {
      const pf = platforms[i];
      return {
        id: i,
        x: pf ? pf.x : def.x,
        y: pf ? pf.y - 16 : def.y,
        w: 30,
        h: 36,
        color: pf ? pf.lamp : def.color,
        fill: 0,
      };
    });

    // Vapor channels rising from the two charged nodes
    this.vaporChannels = this.nodes.map((n) => ({
      x: n.x,
      startY: n.y - n.r,
      endY: Math.max(78, n.y - 95),
      color: n.color,
    }));

    // Condensation pipes leading from the central condenser down to each collection flask
    this.condensationPipes = this.flasks.map((f) => ({
      fromX: this.condenser.x,
      fromY: this.condenser.y + this.condenser.r * 0.5,
      toX: f.x,
      toY: f.y - f.h * 0.5,
      color: f.color,
    }));
  }

  update(dt, chargeRatio, distilledCount, targetDistills, onFractionCollected) {
    const boostMult = this.condensingBoost ? 1.85 : 1;
    this.chargeFlow += dt * (1.2 + chargeRatio * 2.2) * boostMult;

    this.nodes.forEach((n) => {
      n.charge = chargeRatio;
    });

    // Spawn vapor fraction packets from the nodes when no rail conflict
    if (!this.hasRailConflict() && this.flasks.length === 3) {
      this.packetTimer -= dt * boostMult;
      if (this.packetTimer <= 0) {
        this.packetTimer = 1.65;
        const fractions = ['cyan', 'gold', 'magenta'];
        const type = fractions[Math.floor(Math.random() * fractions.length)];
        const pipeIdx = this.currentDir === 'left' ? 0 : this.currentDir === 'right' ? 2 : Math.floor(Math.random() * 3);
        const color = type === 'cyan' ? COLORS.cyan : type === 'gold' ? COLORS.gold : COLORS.magenta;
        this.packets.push({ type, color, pipeIdx, t: 0, speed: 0.48 + Math.random() * 0.16 });
      }
    }

    // Advance vapor/condensation droplets down the pipes to collection flasks
    this.packets = this.packets.filter((pkt) => {
      pkt.t += pkt.speed * dt * boostMult;
      if (pkt.t >= 1) {
        const flask = this.flasks[pkt.pipeIdx];
        if (flask) {
          const match = (pkt.pipeIdx === 0 && pkt.type === 'cyan')
            || (pkt.pipeIdx === 1 && pkt.type === 'gold')
            || (pkt.pipeIdx === 2 && pkt.type === 'magenta');
          if (match) {
            flask.fill = Math.min(1, flask.fill + 0.16);
          }
          onFractionCollected?.({ type: pkt.type, color: pkt.color, flask, match });
        }
        return false;
      }
      return true;
    });

    // Fill collection flasks progressively based on distillation count
    const perFlask = Math.max(1, targetDistills / this.flasks.length);
    this.flasks.forEach((f, idx) => {
      const targetFill = Math.max(f.fill, Math.max(0, Math.min(1, (distilledCount - idx * perFlask) / perFlask)));
      f.fill += (targetFill - f.fill) * Math.min(1, dt * 4);
    });
  }

  draw(ctx, elapsed, tempRatio = 0.3) {
    // 1. Condensation pipes (behind nodes & flasks)
    for (const pipe of this.condensationPipes) {
      const midY = (pipe.fromY + pipe.toY) * 0.45;
      ctx.save();
      ctx.strokeStyle = 'rgba(130, 225, 255, 0.24)';
      ctx.lineWidth = 6;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(pipe.fromX, pipe.fromY);
      ctx.bezierCurveTo(pipe.fromX, midY, pipe.toX, midY, pipe.toX, pipe.toY);
      ctx.stroke();

      // Animated condensation droplet traveling down pipe
      const t = (this.chargeFlow * 0.35 + pipe.toX * 0.002) % 1;
      const dx = this.cubicPoint(pipe.fromX, pipe.fromX, pipe.toX, pipe.toX, t);
      const dy = this.cubicPoint(pipe.fromY, midY, midY, pipe.toY, t);
      ctx.fillStyle = pipe.color;
      ctx.shadowColor = pipe.color;
      ctx.shadowBlur = 12;
      ctx.beginPath();
      ctx.arc(dx, dy, 3.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Active separated vapor fraction packets traveling down condensation pipes
    for (const pkt of this.packets) {
      const pipe = this.condensationPipes[pkt.pipeIdx];
      if (!pipe) continue;
      const midY = (pipe.fromY + pipe.toY) * 0.45;
      const px = this.cubicPoint(pipe.fromX, pipe.fromX, pipe.toX, pipe.toX, pkt.t);
      const py = this.cubicPoint(pipe.fromY, midY, midY, pipe.toY, pkt.t);
      ctx.save();
      ctx.fillStyle = pkt.color;
      ctx.shadowColor = pkt.color;
      ctx.shadowBlur = 16;
      ctx.beginPath();
      ctx.arc(px, py, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(px - 1.5, py - 1.5, 2, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 2. Vapor channels
    for (const vc of this.vaporChannels) {
      ctx.save();
      const vGrad = ctx.createLinearGradient(vc.x, vc.startY, vc.x, vc.endY);
      vGrad.addColorStop(0, vc.color);
      vGrad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.strokeStyle = vGrad;
      ctx.globalAlpha = 0.18 + tempRatio * 0.24;
      ctx.lineWidth = 10;
      ctx.lineCap = 'round';
      const sway = Math.sin(elapsed * 2.2 + vc.x * 0.01) * 10;
      ctx.beginPath();
      ctx.moveTo(vc.x, vc.startY);
      ctx.quadraticCurveTo(vc.x + sway, (vc.startY + vc.endY) * 0.5, vc.x - sway * 0.6, vc.endY);
      ctx.stroke();
      ctx.restore();
    }

    // 3. Connected rails with flowing charge pulses & conflict warning
    const conflict = this.hasRailConflict();
    for (let i = 0; i < this.rails.length; i++) {
      const rail = this.rails[i];
      const isSharedRail = i === 2;
      const isWarning = isSharedRail && conflict;
      const mx = (rail.from.x + rail.to.x) * 0.5;
      const my = (rail.from.y + rail.to.y) * 0.5 + rail.curveY;
      ctx.save();
      ctx.strokeStyle = isWarning ? 'rgba(255, 65, 95, 0.85)' : 'rgba(255, 212, 94, 0.34)';
      ctx.lineWidth = isWarning ? 7 : 5;
      ctx.beginPath();
      ctx.moveTo(rail.from.x, rail.from.y);
      ctx.quadraticCurveTo(mx, my, rail.to.x, rail.to.y);
      ctx.stroke();

      ctx.strokeStyle = isWarning ? '#ff4d6d' : rail.color;
      ctx.globalAlpha = isWarning ? (0.6 + 0.4 * Math.sin(elapsed * 14)) : (0.25 + rail.from.charge * 0.45);
      ctx.lineWidth = 2;
      ctx.setLineDash([12, 16]);
      ctx.lineDashOffset = -this.chargeFlow * (isWarning ? 90 : 45);
      ctx.shadowColor = isWarning ? '#ff4d6d' : rail.color;
      ctx.shadowBlur = isWarning ? 20 : 10;
      ctx.beginPath();
      ctx.moveTo(rail.from.x, rail.from.y);
      ctx.quadraticCurveTo(mx, my, rail.to.x, rail.to.y);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();

      if (isWarning) {
        ctx.save();
        ctx.font = '800 13px "Inter", system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = '#ff6b8b';
        ctx.shadowColor = '#ff2a5f';
        ctx.shadowBlur = 14;
        ctx.fillText('⚠ CHARGE CONFLICT — PRESS F TO BALANCE', mx, my + 24);
        ctx.restore();
      }
    }

    // 4. Central condenser junction
    const con = this.condenser;
    ctx.save();
    ctx.fillStyle = '#072235';
    ctx.strokeStyle = con.color;
    ctx.lineWidth = 2.5;
    ctx.shadowColor = con.color;
    ctx.shadowBlur = 16;
    ctx.beginPath();
    ctx.arc(con.x, con.y, con.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#ffffff';
    ctx.globalAlpha = 0.65 + 0.3 * Math.sin(elapsed * 3.5);
    ctx.beginPath();
    ctx.arc(con.x, con.y, 6.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // 5. Two charged nodes with charge rings
    for (let i = 0; i < this.nodes.length; i++) {
      const node = this.nodes[i];
      const isSelected = i === this.selectedNodeIndex;
      ctx.save();
      const pulse = 1 + Math.sin(elapsed * 3 + node.x * 0.01) * 0.08;

      if (isSelected) {
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2;
        ctx.setLineDash([6, 6]);
        ctx.lineDashOffset = -elapsed * 24;
        ctx.beginPath();
        ctx.arc(node.x, node.y, node.r + 14, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
      }

      // Ambient halo
      const halo = ctx.createRadialGradient(node.x, node.y, 4, node.x, node.y, node.r * 2.2);
      halo.addColorStop(0, node.color);
      halo.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.globalAlpha = 0.16 + node.charge * 0.28;
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(node.x, node.y, node.r * 2.2 * pulse, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;

      // Node glass housing
      ctx.fillStyle = '#061c2c';
      ctx.strokeStyle = 'rgba(234, 250, 255, 0.35)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(node.x, node.y, node.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Charge visualization arc
      ctx.strokeStyle = node.color;
      ctx.lineWidth = 4;
      ctx.lineCap = 'round';
      ctx.shadowColor = node.color;
      ctx.shadowBlur = 14;
      ctx.beginPath();
      ctx.arc(node.x, node.y, node.r + 6, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * node.charge);
      ctx.stroke();

      // Core label + dynamic charge value
      ctx.shadowBlur = 0;
      ctx.fillStyle = '#eafaff';
      ctx.font = '700 12px "Inter", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const sign = node.chargeValue > 0 ? `+${node.chargeValue}` : `${node.chargeValue}`;
      ctx.fillText(`${node.label} ${sign}`, node.x, node.y);
      ctx.restore();
    }

    // 6. Collection flasks on laboratory platforms
    for (const f of this.flasks) {
      ctx.save();
      const left = f.x - f.w / 2;
      const top = f.y - f.h / 2;

      // Glass flask outline
      ctx.fillStyle = 'rgba(8, 30, 48, 0.72)';
      ctx.strokeStyle = 'rgba(180, 245, 255, 0.65)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(left, top, f.w, f.h, [4, 4, 12, 12]);
      ctx.fill();
      ctx.stroke();

      // Liquid level
      if (f.fill > 0.01) {
        const lh = Math.max(4, (f.h - 6) * f.fill);
        ctx.fillStyle = f.color;
        ctx.shadowColor = f.color;
        ctx.shadowBlur = 14;
        ctx.beginPath();
        ctx.roundRect(left + 3, top + f.h - lh - 3, f.w - 6, lh, [2, 2, 9, 9]);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  cubicPoint(p0, p1, p2, p3, t) {
    const u = 1 - t;
    return u * u * u * p0 + 3 * u * u * t * p1 + 3 * u * t * t * p2 + t * t * t * p3;
  }
}
