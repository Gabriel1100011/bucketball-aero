import { BallColor, PhysicsEvent, Vec2 } from '../types';
import { WORLD_HEIGHT, WORLD_WIDTH } from '../game/constants';
import { COLOR_THEMES } from './Palette';

interface AmbientBubble {
  x: number;
  y: number;
  r: number;
  vy: number;
  driftAmp: number;
  driftPhase: number;
  alpha: number;
}

interface FxParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  life: number;
  maxLife: number;
  color: string;
  gravity: number;
  bubble: boolean;
}

interface FxRing {
  x: number;
  y: number;
  r: number;
  maxR: number;
  life: number;
  maxLife: number;
  color: string;
}

export class ParticleSystem {
  private ambient: AmbientBubble[] = [];
  private particles: FxParticle[] = [];
  private rings: FxRing[] = [];

  constructor() {
    for (let i = 0; i < 18; i++) {
      this.ambient.push({
        x: Math.random() * WORLD_WIDTH,
        y: Math.random() * WORLD_HEIGHT,
        r: 4 + Math.random() * 14,
        vy: 10 + Math.random() * 18,
        driftAmp: 8 + Math.random() * 14,
        driftPhase: Math.random() * Math.PI * 2,
        alpha: 0.12 + Math.random() * 0.18,
      });
    }
  }

  public handlePhysicsEvent(event: PhysicsEvent): void {
    if (event.type === 'impact') {
      this.spawnImpact(event.position, event.color, event.intensity);
    } else if (event.type === 'bumper') {
      this.spawnBumper(event.position, event.color);
    } else if (event.type === 'bucketScore') {
      this.spawnScore(event.position, event.color);
    } else if (event.type === 'bucketReject') {
      this.spawnReject(event.position);
    } else if (event.type === 'respawn') {
      this.spawnRespawn(event.position, event.color);
    }
  }

  public spawnImpact(pos: Vec2, color: BallColor, intensity: number): void {
    const count = Math.max(3, Math.round(4 + intensity * 7));
    const hue = COLOR_THEMES[color].particle;
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = (30 + Math.random() * 110) * (0.4 + intensity * 0.7);
      this.particles.push({
        x: pos.x,
        y: pos.y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 20,
        r: 2 + Math.random() * 3.2,
        life: 0.42 + Math.random() * 0.25,
        maxLife: 0.65,
        color: i % 2 === 0 ? '#ffffff' : hue,
        gravity: 180,
        bubble: i % 3 === 0,
      });
    }
  }

  public spawnBumper(pos: Vec2, color: BallColor): void {
    this.rings.push({
      x: pos.x,
      y: pos.y,
      r: 8,
      maxR: 48,
      life: 0.42,
      maxLife: 0.42,
      color: '#5effc8',
    });

    const hue = COLOR_THEMES[color].particle;
    for (let i = 0; i < 12; i++) {
      const angle = (i / 12) * Math.PI * 2 + Math.random() * 0.25;
      const speed = 75 + Math.random() * 110;
      this.particles.push({
        x: pos.x,
        y: pos.y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        r: 2.8 + Math.random() * 3.5,
        life: 0.48 + Math.random() * 0.2,
        maxLife: 0.68,
        color: i % 2 === 0 ? '#8cffdf' : hue,
        gravity: 60,
        bubble: true,
      });
    }
  }

  public spawnScore(pos: Vec2, color: BallColor): void {
    const theme = COLOR_THEMES[color];
    this.rings.push({
      x: pos.x,
      y: pos.y,
      r: 12,
      maxR: 62,
      life: 0.65,
      maxLife: 0.65,
      color: theme.highlight,
    });

    for (let i = 0; i < 16; i++) {
      const angle = -Math.PI / 2 + (Math.random() - 0.5) * 1.9;
      const speed = 55 + Math.random() * 115;
      this.particles.push({
        x: pos.x + (Math.random() - 0.5) * 20,
        y: pos.y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        r: 3.5 + Math.random() * 4.5,
        life: 0.75 + Math.random() * 0.4,
        maxLife: 1.15,
        color: i % 3 === 0 ? '#ffffff' : theme.particle,
        gravity: -35,
        bubble: true,
      });
    }
  }

  public spawnReject(pos: Vec2): void {
    this.rings.push({
      x: pos.x,
      y: pos.y,
      r: 10,
      maxR: 52,
      life: 0.4,
      maxLife: 0.4,
      color: '#ff6b7a',
    });

    for (let i = 0; i < 12; i++) {
      const angle = -Math.PI / 2 + (Math.random() - 0.5) * 1.5;
      const speed = 70 + Math.random() * 110;
      this.particles.push({
        x: pos.x,
        y: pos.y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        r: 2.6 + Math.random() * 3,
        life: 0.48 + Math.random() * 0.2,
        maxLife: 0.68,
        color: i % 2 === 0 ? '#ff6b7a' : '#ffe0e4',
        gravity: 210,
        bubble: false,
      });
    }
  }

  public spawnRespawn(pos: Vec2, color: BallColor): void {
    const theme = COLOR_THEMES[color];
    this.rings.push({
      x: pos.x,
      y: pos.y,
      r: 8,
      maxR: 44,
      life: 0.5,
      maxLife: 0.5,
      color: theme.highlight,
    });

    for (let i = 0; i < 10; i++) {
      const angle = (i / 10) * Math.PI * 2;
      const speed = 45 + Math.random() * 55;
      this.particles.push({
        x: pos.x,
        y: pos.y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        r: 3 + Math.random() * 3,
        life: 0.55,
        maxLife: 0.55,
        color: theme.particle,
        gravity: -20,
        bubble: true,
      });
    }
  }

  public spawnVictory(): void {
    const colors: BallColor[] = ['aqua', 'coral', 'emerald', 'amber'];
    for (let i = 0; i < 36; i++) {
      const c = COLOR_THEMES[colors[i % colors.length]].particle;
      this.particles.push({
        x: 160 + Math.random() * (WORLD_WIDTH - 320),
        y: WORLD_HEIGHT + 10,
        vx: (Math.random() - 0.5) * 120,
        vy: -(160 + Math.random() * 210),
        r: 4 + Math.random() * 7,
        life: 1.5 + Math.random() * 0.9,
        maxLife: 2.4,
        color: i % 4 === 0 ? '#ffffff' : c,
        gravity: 55,
        bubble: true,
      });
    }
  }

  public update(dtMs: number): void {
    const dt = dtMs / 1000;

    for (const b of this.ambient) {
      b.y -= b.vy * dt;
      b.driftPhase += dt * 1.1;
      if (b.y < -b.r - 10) {
        b.y = WORLD_HEIGHT + b.r + 10;
        b.x = Math.random() * WORLD_WIDTH;
      }
    }

    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.particles.splice(i, 1);
        continue;
      }
      p.vy += p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }

    for (let i = this.rings.length - 1; i >= 0; i--) {
      const r = this.rings[i];
      r.life -= dt;
      if (r.life <= 0) {
        this.rings.splice(i, 1);
        continue;
      }
      const progress = 1 - r.life / r.maxLife;
      r.r = 8 + (r.maxR - 8) * progress;
    }
  }

  public drawAmbient(ctx: CanvasRenderingContext2D): void {
    ctx.save();
    for (const b of this.ambient) {
      const x = b.x + Math.sin(b.driftPhase) * b.driftAmp;
      ctx.globalAlpha = b.alpha;
      ctx.beginPath();
      ctx.arc(x, b.y, b.r, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.9)';
      ctx.lineWidth = 1.25;
      ctx.stroke();

      const grad = ctx.createRadialGradient(
        x - b.r * 0.35,
        b.y - b.r * 0.35,
        1,
        x,
        b.y,
        b.r,
      );
      grad.addColorStop(0, 'rgba(255, 255, 255, 0.45)');
      grad.addColorStop(0.7, 'rgba(140, 235, 255, 0.14)');
      grad.addColorStop(1, 'rgba(255, 255, 255, 0.02)');
      ctx.fillStyle = grad;
      ctx.fill();

      ctx.beginPath();
      ctx.arc(x - b.r * 0.36, b.y - b.r * 0.36, Math.max(1.2, b.r * 0.2), 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.95)';
      ctx.fill();
    }
    ctx.restore();
  }

  public drawEffects(ctx: CanvasRenderingContext2D): void {
    ctx.save();
    for (const r of this.rings) {
      const alpha = Math.max(0, r.life / r.maxLife);
      ctx.globalAlpha = alpha * 0.85;
      ctx.beginPath();
      ctx.arc(r.x, r.y, r.r, 0, Math.PI * 2);
      ctx.strokeStyle = r.color;
      ctx.lineWidth = 2.5 * alpha + 0.8;
      ctx.stroke();
    }

    for (const p of this.particles) {
      const alpha = Math.max(0, Math.min(1, p.life / p.maxLife));
      ctx.globalAlpha = alpha;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      if (p.bubble) {
        ctx.fillStyle = 'rgba(255,255,255,0.28)';
        ctx.fill();
        ctx.strokeStyle = p.color;
        ctx.lineWidth = 1.4;
        ctx.stroke();
      } else {
        ctx.fillStyle = p.color;
        ctx.fill();
      }
    }
    ctx.restore();
  }
}
