import { Vec2 } from '../types';
import {
  BALL_RADIUS,
  MAX_DRAG_PX,
  WORLD_HEIGHT,
  WORLD_WIDTH,
} from '../game/constants';
import { GameEngine } from '../game/GameEngine';
import {
  BallRuntime,
  BucketRuntime,
  ObstacleRuntime,
} from '../game/PhysicsWorld';
import { computeTrajectoryPreview } from '../game/TrajectoryPreview';
import { COLOR_THEMES, drawEmblem } from './Palette';
import { ParticleSystem } from './Particles';

function roundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

function powerColorComponents(power: number): [number, number, number] {
  const aqua: [number, number, number] = [6, 194, 255];
  const emerald: [number, number, number] = [24, 218, 122];
  const coral: [number, number, number] = [255, 108, 72];
  const p = Math.max(0, Math.min(1, power));
  const from = p < 0.5 ? aqua : emerald;
  const to = p < 0.5 ? emerald : coral;
  const t = p < 0.5 ? p * 2 : (p - 0.5) * 2;
  return [
    Math.round(from[0] + (to[0] - from[0]) * t),
    Math.round(from[1] + (to[1] - from[1]) * t),
    Math.round(from[2] + (to[2] - from[2]) * t),
  ];
}

function powerColor(power: number): string {
  const [r, g, b] = powerColorComponents(power);
  return `rgb(${r}, ${g}, ${b})`;
}

function powerColorRgba(power: number, alpha: number): string {
  const [r, g, b] = powerColorComponents(power);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

export class CanvasRenderer {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private particles: ParticleSystem;

  private cssWidth = WORLD_WIDTH;
  private cssHeight = WORLD_HEIGHT;
  private scale = 1;
  private offsetX = 0;
  private offsetY = 0;

  constructor(canvas: HTMLCanvasElement, particles: ParticleSystem) {
    this.canvas = canvas;
    const context = canvas.getContext('2d');
    if (!context) {
      throw new Error('Could not initialize 2D canvas context');
    }
    this.ctx = context;
    this.particles = particles;
    this.resize();
  }

  public resize(): void {
    const rect = this.canvas.getBoundingClientRect();
    const cssW = Math.max(240, rect.width || WORLD_WIDTH);
    const cssH = Math.max(180, rect.height || WORLD_HEIGHT);
    const dpr = Math.min(window.devicePixelRatio || 1, 2.5);

    this.cssWidth = cssW;
    this.cssHeight = cssH;
    this.canvas.width = Math.round(cssW * dpr);
    this.canvas.height = Math.round(cssH * dpr);

    this.scale = Math.min(cssW / WORLD_WIDTH, cssH / WORLD_HEIGHT);
    this.offsetX = (cssW - WORLD_WIDTH * this.scale) / 2;
    this.offsetY = (cssH - WORLD_HEIGHT * this.scale) / 2;

    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  public clientToWorld = (clientX: number, clientY: number): Vec2 => {
    const rect = this.canvas.getBoundingClientRect();
    const localX = clientX - rect.left;
    const localY = clientY - rect.top;
    return {
      x: (localX - this.offsetX) / this.scale,
      y: (localY - this.offsetY) / this.scale,
    };
  };

  public render(engine: GameEngine, timeSec: number): void {
    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.cssWidth, this.cssHeight);

    // 1. Full-bleed Frutiger Aero sky & rolling emerald hills
    this.drawSkyBackdrop(ctx, timeSec);

    // 2. Centered 960x540 logical playfield
    ctx.save();
    ctx.translate(this.offsetX, this.offsetY);
    ctx.scale(this.scale, this.scale);

    // Subtle open-arena horizon guide & ambient bubbles
    this.drawPlayfieldGuides(ctx);
    this.particles.drawAmbient(ctx);

    const balls = engine.physics.getBalls();
    const buckets = engine.physics.getBuckets();
    const obstacles = engine.physics.getObstacles();

    // Draw bucket interior backs behind balls so balls visibly sit inside the acrylic U
    for (const bucket of buckets) {
      const hasScoredBall = balls.some((b) => b.scoredBucketId === bucket.id);
      this.drawBucketBack(ctx, bucket, hasScoredBall, timeSec);
    }

    // Draw obstacles & bumpers
    for (const obs of obstacles) {
      this.drawObstacle(ctx, obs, timeSec);
    }

    // Draw balls
    const selectedId = engine.getSelectedBallId();
    const isAimingPhase = engine.getPhase() === 'AIMING';
    for (const ball of balls) {
      this.drawBall(
        ctx,
        ball,
        isAimingPhase && ball.id === selectedId,
        timeSec,
      );
    }

    // Draw bucket acrylic foreground walls & caps over balls inside
    for (const bucket of buckets) {
      this.drawBucketFront(ctx, bucket);
    }

    // Particles & ripples
    this.particles.drawEffects(ctx);

    // Directional aim arrow (no gravity parabola)
    if (isAimingPhase) {
      this.drawAimIndicator(ctx, engine, timeSec);
    }

    // Offscreen top arc trackers
    for (const ball of balls) {
      this.drawOffscreenTopIndicator(ctx, ball);
    }

    ctx.restore();
  }

  private drawSkyBackdrop(ctx: CanvasRenderingContext2D, timeSec: number): void {
    const w = this.cssWidth;
    const h = this.cssHeight;

    const skyGrad = ctx.createLinearGradient(0, 0, 0, h);
    skyGrad.addColorStop(0, '#6ed1ff');
    skyGrad.addColorStop(0.36, '#bceeff');
    skyGrad.addColorStop(0.75, '#e8fbff');
    skyGrad.addColorStop(1, '#d7f8ee');
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, w, h);

    // Sunlit upper-left solar flare
    const sunX = w * 0.14;
    const sunY = h * 0.12;
    const sunGlow = ctx.createRadialGradient(sunX, sunY, 12, sunX, sunY, w * 0.42);
    sunGlow.addColorStop(0, 'rgba(255, 255, 245, 0.92)');
    sunGlow.addColorStop(0.22, 'rgba(235, 252, 255, 0.55)');
    sunGlow.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = sunGlow;
    ctx.fillRect(0, 0, w, h);

    // Sweeping translucent light ribbons (classic Frutiger Aero)
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(-40, h * 0.58);
    ctx.bezierCurveTo(w * 0.25, h * 0.18, w * 0.65, h * 0.42, w + 40, h * 0.12);
    ctx.lineTo(w + 40, h * 0.28);
    ctx.bezierCurveTo(w * 0.65, h * 0.54, w * 0.28, h * 0.3, -40, h * 0.72);
    ctx.closePath();
    const ribbonGrad = ctx.createLinearGradient(0, 0, w, h * 0.6);
    ribbonGrad.addColorStop(0, 'rgba(255, 255, 255, 0.34)');
    ribbonGrad.addColorStop(0.5, 'rgba(180, 248, 255, 0.2)');
    ribbonGrad.addColorStop(1, 'rgba(255, 255, 255, 0.04)');
    ctx.fillStyle = ribbonGrad;
    ctx.fill();
    ctx.restore();

    // Soft bokeh circles
    const bokehSpots = [
      { x: 0.26, y: 0.22, r: 54, a: 0.22 },
      { x: 0.38, y: 0.14, r: 32, a: 0.18 },
      { x: 0.78, y: 0.2, r: 68, a: 0.15 },
      { x: 0.64, y: 0.32, r: 28, a: 0.14 },
    ];
    for (let i = 0; i < bokehSpots.length; i++) {
      const b = bokehSpots[i];
      const bx = b.x * w + Math.sin(timeSec * 0.4 + i) * 8;
      const by = b.y * h + Math.cos(timeSec * 0.35 + i) * 5;
      const bg = ctx.createRadialGradient(bx, by, 2, bx, by, b.r);
      bg.addColorStop(0, `rgba(255, 255, 255, ${b.a})`);
      bg.addColorStop(0.8, `rgba(210, 248, 255, ${b.a * 0.55})`);
      bg.addColorStop(1, 'rgba(255, 255, 255, 0)');
      ctx.fillStyle = bg;
      ctx.beginPath();
      ctx.arc(bx, by, b.r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Soft distant aqua-emerald hills along bottom edge
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(0, h);
    ctx.lineTo(0, h * 0.84);
    ctx.bezierCurveTo(w * 0.28, h * 0.72, w * 0.58, h * 0.92, w, h * 0.79);
    ctx.lineTo(w, h);
    ctx.closePath();
    const hillBack = ctx.createLinearGradient(0, h * 0.74, 0, h);
    hillBack.addColorStop(0, 'rgba(116, 232, 198, 0.32)');
    hillBack.addColorStop(1, 'rgba(34, 186, 178, 0.28)');
    ctx.fillStyle = hillBack;
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(0, h);
    ctx.lineTo(0, h * 0.9);
    ctx.bezierCurveTo(w * 0.34, h * 0.97, w * 0.68, h * 0.77, w, h * 0.87);
    ctx.lineTo(w, h);
    ctx.closePath();
    const hillFront = ctx.createLinearGradient(0, h * 0.8, 0, h);
    hillFront.addColorStop(0, 'rgba(104, 224, 146, 0.36)');
    hillFront.addColorStop(1, 'rgba(22, 168, 130, 0.3)');
    ctx.fillStyle = hillFront;
    ctx.fill();
    ctx.restore();
  }

  private drawPlayfieldGuides(ctx: CanvasRenderingContext2D): void {
    // Subtle open-border water reflection floor cue along y = 532
    ctx.save();
    const lineGrad = ctx.createLinearGradient(0, 0, WORLD_WIDTH, 0);
    lineGrad.addColorStop(0, 'rgba(255, 255, 255, 0)');
    lineGrad.addColorStop(0.5, 'rgba(16, 152, 212, 0.22)');
    lineGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.strokeStyle = lineGrad;
    ctx.lineWidth = 1.5;
    ctx.setLineDash([8, 8]);
    ctx.beginPath();
    ctx.moveTo(24, WORLD_HEIGHT - 8);
    ctx.lineTo(WORLD_WIDTH - 24, WORLD_HEIGHT - 8);
    ctx.stroke();
    ctx.restore();
  }

  private drawObstacle(
    ctx: CanvasRenderingContext2D,
    obs: ObstacleRuntime,
    timeSec: number,
  ): void {
    ctx.save();
    ctx.translate(obs.x, obs.y);
    ctx.rotate(obs.angle);

    const pulseScale = obs.type === 'bumper' ? 1 + obs.pulse * 0.1 : 1;
    ctx.scale(pulseScale, pulseScale);

    const hw = obs.width / 2;
    const hh = obs.height / 2;
    const radius = obs.type === 'bumper' ? Math.min(12, Math.min(hw, hh)) : Math.min(8, Math.min(hw, hh));

    // Soft drop shadow
    ctx.save();
    ctx.translate(0, 4);
    roundedRectPath(ctx, -hw, -hh, obs.width, obs.height, radius);
    ctx.fillStyle =
      obs.type === 'bumper'
        ? 'rgba(5, 132, 92, 0.22)'
        : 'rgba(12, 82, 138, 0.16)';
    ctx.fill();
    ctx.restore();

    if (obs.type === 'bumper') {
      // Luminous emerald-aqua gel bumper
      if (obs.pulse > 0.02) {
        ctx.save();
        roundedRectPath(
          ctx,
          -hw - 5 * obs.pulse,
          -hh - 5 * obs.pulse,
          obs.width + 10 * obs.pulse,
          obs.height + 10 * obs.pulse,
          radius + 4,
        );
        ctx.strokeStyle = `rgba(94, 255, 200, ${obs.pulse * 0.75})`;
        ctx.lineWidth = 3;
        ctx.stroke();
        ctx.restore();
      }

      const grad = ctx.createLinearGradient(0, -hh, 0, hh);
      grad.addColorStop(0, '#72ffca');
      grad.addColorStop(0.45, '#19d68f');
      grad.addColorStop(1, '#089378');
      roundedRectPath(ctx, -hw, -hh, obs.width, obs.height, radius);
      ctx.fillStyle = grad;
      ctx.fill();

      // Subtle glossy sheen + diagonal energy chevrons clipped inside
      ctx.save();
      roundedRectPath(ctx, -hw, -hh, obs.width, obs.height, radius);
      ctx.clip();

      ctx.fillStyle = 'rgba(255, 255, 255, 0.22)';
      const stripeShift = (timeSec * 24) % 28;
      for (let sx = -hw - obs.height - 28; sx < hw + obs.height; sx += 28) {
        ctx.beginPath();
        ctx.moveTo(sx + stripeShift, hh);
        ctx.lineTo(sx + 10 + stripeShift, hh);
        ctx.lineTo(sx + 22 + stripeShift, -hh);
        ctx.lineTo(sx + 12 + stripeShift, -hh);
        ctx.closePath();
        ctx.fill();
      }

      // Top gloss band
      const gloss = ctx.createLinearGradient(0, -hh, 0, 0);
      gloss.addColorStop(0, 'rgba(255, 255, 255, 0.62)');
      gloss.addColorStop(1, 'rgba(255, 255, 255, 0.05)');
      ctx.fillStyle = gloss;
      ctx.fillRect(-hw, -hh, obs.width, obs.height * 0.5);
      ctx.restore();

      roundedRectPath(ctx, -hw, -hh, obs.width, obs.height, radius);
      ctx.strokeStyle = 'rgba(225, 255, 245, 0.92)';
      ctx.lineWidth = 1.6;
      ctx.stroke();
    } else {
      // Frosted Aero glass slab
      const glassGrad = ctx.createLinearGradient(0, -hh, 0, hh);
      glassGrad.addColorStop(0, 'rgba(255, 255, 255, 0.88)');
      glassGrad.addColorStop(0.48, 'rgba(210, 242, 255, 0.72)');
      glassGrad.addColorStop(1, 'rgba(155, 214, 244, 0.78)');
      roundedRectPath(ctx, -hw, -hh, obs.width, obs.height, radius);
      ctx.fillStyle = glassGrad;
      ctx.fill();

      // Specular top-half gloss
      ctx.save();
      roundedRectPath(ctx, -hw, -hh, obs.width, obs.height, radius);
      ctx.clip();
      const topSheen = ctx.createLinearGradient(0, -hh, 0, 0);
      topSheen.addColorStop(0, 'rgba(255, 255, 255, 0.72)');
      topSheen.addColorStop(1, 'rgba(255, 255, 255, 0.08)');
      ctx.fillStyle = topSheen;
      ctx.fillRect(-hw, -hh, obs.width, obs.height * 0.52);
      ctx.restore();

      // Crisp glass border
      roundedRectPath(ctx, -hw, -hh, obs.width, obs.height, radius);
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.95)';
      ctx.lineWidth = 1.6;
      ctx.stroke();

      roundedRectPath(ctx, -hw + 1, -hh + 1, obs.width - 2, obs.height - 2, Math.max(2, radius - 1));
      ctx.strokeStyle = 'rgba(65, 165, 222, 0.42)';
      ctx.lineWidth = 1;
      ctx.stroke();
    }

    ctx.restore();
  }

  private getBucketShakeOffset(bucket: BucketRuntime): number {
    if (bucket.rejectFlash <= 0) return 0;
    return Math.sin(bucket.rejectFlash * Math.PI * 5) * 4 * bucket.rejectFlash;
  }

  private drawBucketBack(
    ctx: CanvasRenderingContext2D,
    bucket: BucketRuntime,
    hasScoredBall: boolean,
    timeSec: number,
  ): void {
    const theme = COLOR_THEMES[bucket.color];
    const hw = bucket.width / 2;
    const hh = bucket.height / 2;
    const wt = bucket.wallThickness;

    ctx.save();
    ctx.translate(bucket.x + this.getBucketShakeOffset(bucket), bucket.y);
    ctx.rotate(bucket.angle);

    // Contrasting interior cavity backdrop
    roundedRectPath(
      ctx,
      -hw + wt * 0.5,
      -hh + 2,
      bucket.width - wt,
      bucket.height - wt * 0.5,
      8,
    );
    ctx.fillStyle = theme.cavity;
    ctx.fill();

    // Inner liquid glow when ball is scored
    if (hasScoredBall || bucket.scoreGlow > 0.02) {
      const pulse = hasScoredBall ? 0.5 + 0.18 * Math.sin(timeSec * 5) : bucket.scoreGlow * 0.6;
      const glowGrad = ctx.createRadialGradient(0, 6, 4, 0, 6, hw);
      glowGrad.addColorStop(0, theme.highlight);
      glowGrad.addColorStop(0.6, theme.glow);
      glowGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
      ctx.save();
      ctx.globalAlpha = pulse;
      ctx.fillStyle = glowGrad;
      ctx.fillRect(-hw + wt * 0.5, -hh, bucket.width - wt, bucket.height);
      ctx.restore();
    }

    ctx.restore();
  }

  private drawBucketFront(
    ctx: CanvasRenderingContext2D,
    bucket: BucketRuntime,
  ): void {
    const theme = COLOR_THEMES[bucket.color];
    const hw = bucket.width / 2;
    const hh = bucket.height / 2;
    const wt = bucket.wallThickness;

    ctx.save();
    ctx.translate(bucket.x + this.getBucketShakeOffset(bucket), bucket.y);
    ctx.rotate(bucket.angle);

    // Acrylic U-shape path
    ctx.beginPath();
    ctx.moveTo(-hw, -hh);
    ctx.lineTo(-hw + wt, -hh);
    ctx.lineTo(-hw + wt, hh - wt);
    ctx.lineTo(hw - wt, hh - wt);
    ctx.lineTo(hw - wt, -hh);
    ctx.lineTo(hw, -hh);
    ctx.lineTo(hw, hh - 8);
    ctx.quadraticCurveTo(hw, hh, hw - 8, hh);
    ctx.lineTo(-hw + 8, hh);
    ctx.quadraticCurveTo(-hw, hh, -hw, hh - 8);
    ctx.closePath();

    const acrylicGrad = ctx.createLinearGradient(-hw, -hh, hw, hh);
    acrylicGrad.addColorStop(0, theme.acrylicLight);
    acrylicGrad.addColorStop(0.5, theme.acrylic);
    acrylicGrad.addColorStop(1, theme.deep);
    ctx.fillStyle = acrylicGrad;
    ctx.fill();

    // Rim specular caps
    for (const capX of [-hw + wt / 2, hw - wt / 2]) {
      ctx.beginPath();
      ctx.arc(capX, -hh, wt / 2, 0, Math.PI * 2);
      ctx.fillStyle = theme.acrylicLight;
      ctx.fill();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
      ctx.lineWidth = 1.2;
      ctx.stroke();
    }

    // Outer glass rim stroke
    ctx.strokeStyle =
      bucket.rejectFlash > 0.05
        ? `rgba(255, 86, 102, ${0.5 + bucket.rejectFlash * 0.5})`
        : 'rgba(255, 255, 255, 0.88)';
    ctx.lineWidth = bucket.rejectFlash > 0.05 ? 2.4 : 1.5;
    ctx.stroke();

    // Embossed accessible color emblem centered on bottom wall
    ctx.translate(0, hh - wt / 2);
    drawEmblem(
      ctx,
      theme.emblem,
      4.2,
      'rgba(255, 255, 255, 0.92)',
    );

    ctx.restore();
  }

  private drawBall(
    ctx: CanvasRenderingContext2D,
    ball: BallRuntime,
    isSelected: boolean,
    timeSec: number,
  ): void {
    const theme = COLOR_THEMES[ball.color];
    const { x, y } = ball.body.position;
    const r = BALL_RADIUS;

    ctx.save();
    ctx.translate(x, y);

    // Selection halo ring
    if (isSelected) {
      const pulse = 1 + 0.08 * Math.sin(timeSec * 5.2);
      ctx.save();
      ctx.beginPath();
      ctx.arc(0, 0, (r + 7) * pulse, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.92)';
      ctx.lineWidth = 2.4;
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(0, 0, (r + 11) * pulse, 0, Math.PI * 2);
      ctx.strokeStyle = theme.glow;
      ctx.lineWidth = 2.5;
      ctx.stroke();
      ctx.restore();
    }

    // Drop shadow
    ctx.beginPath();
    ctx.arc(0, 3.5, r, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(8, 46, 84, 0.22)';
    ctx.fill();

    // Main glass sphere radial gradient
    const sphereGrad = ctx.createRadialGradient(
      -r * 0.34,
      -r * 0.36,
      r * 0.1,
      0,
      0,
      r,
    );
    sphereGrad.addColorStop(0, '#ffffff');
    sphereGrad.addColorStop(0.24, theme.highlight);
    sphereGrad.addColorStop(0.65, theme.core);
    sphereGrad.addColorStop(1, theme.deep);
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fillStyle = sphereGrad;
    ctx.fill();

    // Rotating internal color emblem so spin is tactile
    ctx.save();
    ctx.rotate(ball.body.angle);
    drawEmblem(ctx, theme.emblem, r * 0.38, 'rgba(255, 255, 255, 0.42)');
    ctx.restore();

    // Bottom caustic inner bounce light
    ctx.save();
    ctx.beginPath();
    ctx.arc(0, r * 0.48, r * 0.58, 0, Math.PI);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.24)';
    ctx.fill();
    ctx.restore();

    // Top-left glossy white specular crescent
    ctx.save();
    ctx.translate(-r * 0.33, -r * 0.36);
    ctx.rotate(-0.65);
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 0.42, r * 0.2, 0, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.78)';
    ctx.fill();
    ctx.restore();

    // Outer glass rim
    ctx.beginPath();
    ctx.arc(0, 0, r - 0.6, 0, Math.PI * 2);
    ctx.strokeStyle =
      ball.scoredBucketId !== null
        ? 'rgba(255, 255, 255, 0.98)'
        : 'rgba(255, 255, 255, 0.78)';
    ctx.lineWidth = ball.scoredBucketId !== null ? 2.1 : 1.4;
    ctx.stroke();

    ctx.restore();
  }

  private drawAimIndicator(
    ctx: CanvasRenderingContext2D,
    engine: GameEngine,
    _timeSec: number,
  ): void {
    const aim = engine.getAim();
    const ball = engine.getSelectedBall();
    if (!aim.active || !ball) return;

    const bx = ball.body.position.x;
    const by = ball.body.position.y;

    // 1. Subtle free-slingshot anchor & pull ring at dragOrigin so dragging anywhere feels natural
    ctx.save();
    ctx.beginPath();
    ctx.arc(aim.dragOrigin.x, aim.dragOrigin.y, 12, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.28)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.8)';
    ctx.lineWidth = 1.6;
    ctx.stroke();

    const pullDx = aim.dragCurrent.x - aim.dragOrigin.x;
    const pullDy = aim.dragCurrent.y - aim.dragOrigin.y;
    const pullDist = Math.hypot(pullDx, pullDy);
    const clampedDist = Math.min(MAX_DRAG_PX, pullDist);
    const handleX =
      pullDist > 0.001
        ? aim.dragOrigin.x + (pullDx / pullDist) * clampedDist
        : aim.dragOrigin.x;
    const handleY =
      pullDist > 0.001
        ? aim.dragOrigin.y + (pullDy / pullDist) * clampedDist
        : aim.dragOrigin.y;

    ctx.beginPath();
    ctx.setLineDash([4, 4]);
    ctx.moveTo(aim.dragOrigin.x, aim.dragOrigin.y);
    ctx.lineTo(handleX, handleY);
    ctx.strokeStyle = 'rgba(12, 108, 168, 0.42)';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.beginPath();
    ctx.arc(handleX, handleY, 7, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(10, 148, 224, 0.75)';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();

    if (aim.cancelled || aim.power <= 0) {
      // Cancel pill above selected ball
      ctx.save();
      const label = 'Arraste para mirar';
      ctx.font = '600 12px "Segoe UI", system-ui, sans-serif';
      const w = ctx.measureText(label).width + 18;
      const px = Math.max(12, Math.min(WORLD_WIDTH - w - 12, bx - w / 2));
      const py = Math.max(12, by - BALL_RADIUS - 36);
      roundedRectPath(ctx, px, py, w, 24, 12);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.84)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.96)';
      ctx.lineWidth = 1.2;
      ctx.stroke();
      ctx.fillStyle = '#0c4a6e';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, px + w / 2, py + 12.5);
      ctx.restore();
      return;
    }

    // 2. Bounded curved gravitational trajectory preview (no bounces shown)
    const dir = aim.direction;
    const angle = Math.atan2(dir.y, dir.x);
    const col = powerColor(aim.power);
    const preview = computeTrajectoryPreview(
      { x: bx, y: by },
      dir,
      aim.power,
      engine.physics.getObstacles(),
      engine.physics.getBuckets(),
    );

    const pts = preview.points;
    if (pts.length > 0) {
      const startGuide = {
        x: bx + dir.x * (BALL_RADIUS + 4),
        y: by + dir.y * (BALL_RADIUS + 4),
      };
      const lastPt = pts[pts.length - 1];

      // Subtle glossy translucent curve connecting beads
      ctx.save();
      const whiteGrad = ctx.createLinearGradient(
        startGuide.x,
        startGuide.y,
        lastPt.x,
        lastPt.y,
      );
      whiteGrad.addColorStop(0, 'rgba(255, 255, 255, 0.55)');
      whiteGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');

      ctx.beginPath();
      ctx.moveTo(startGuide.x, startGuide.y);
      for (const pt of pts) {
        ctx.lineTo(pt.x, pt.y);
      }
      ctx.strokeStyle = whiteGrad;
      ctx.lineWidth = 6;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.stroke();

      const colGrad = ctx.createLinearGradient(
        startGuide.x,
        startGuide.y,
        lastPt.x,
        lastPt.y,
      );
      colGrad.addColorStop(0, powerColorRgba(aim.power, 0.45));
      colGrad.addColorStop(1, powerColorRgba(aim.power, 0));
      ctx.strokeStyle = colGrad;
      ctx.lineWidth = 2.6;
      ctx.stroke();
      ctx.restore();

      // Tapered glossy Frutiger Aero beads along the curved path
      for (const pt of pts) {
        const radius = 5.4 - pt.progress * 3.0;
        const alpha = 0.95 - pt.progress * 0.79;

        ctx.save();
        ctx.globalAlpha = alpha;

        // Crisp outer glass halo for contrast against bright sky
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, radius + 1.5, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(255, 255, 255, 0.88)';
        ctx.fill();

        // Colored gel core
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, radius, 0, Math.PI * 2);
        ctx.fillStyle = col;
        ctx.fill();

        // Tiny top-left specular dot
        if (radius >= 2.8) {
          ctx.beginPath();
          ctx.arc(
            pt.x - radius * 0.3,
            pt.y - radius * 0.32,
            Math.max(0.9, radius * 0.32),
            0,
            Math.PI * 2,
          );
          ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
          ctx.fill();
        }
        ctx.restore();
      }
    }

    // Compact launch-direction chevron outside ball rim
    ctx.save();
    ctx.translate(bx, by);
    ctx.rotate(angle);
    const chevStart = BALL_RADIUS + 7;
    const chevTip = BALL_RADIUS + 18;
    ctx.beginPath();
    ctx.moveTo(chevTip, 0);
    ctx.lineTo(chevStart, -6.5);
    ctx.lineTo(chevStart + 2.6, 0);
    ctx.lineTo(chevStart, 6.5);
    ctx.closePath();
    ctx.fillStyle = col;
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.95)';
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.restore();

    // 3. Power percentage badge offset away from the trajectory arc
    const pctText = `${Math.round(aim.power * 100)}%`;
    let perpX = -dir.y;
    let perpY = dir.x;
    if (perpY > 0) {
      perpX = -perpX;
      perpY = -perpY;
    }
    const badgeOffset = BALL_RADIUS + 26;
    const rawBadgeX =
      Math.abs(perpY) < 0.25 ? bx + 38 : bx + perpX * badgeOffset;
    const rawBadgeY =
      Math.abs(perpY) < 0.25 ? by - 14 : by + perpY * badgeOffset;
    const badgeW = 46;
    const badgeH = 22;
    const clampedX = Math.max(
      8,
      Math.min(WORLD_WIDTH - badgeW - 8, rawBadgeX - badgeW / 2),
    );
    const clampedY = Math.max(
      8,
      Math.min(WORLD_HEIGHT - badgeH - 8, rawBadgeY - badgeH / 2),
    );

    ctx.save();
    roundedRectPath(ctx, clampedX, clampedY, badgeW, badgeH, 11);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
    ctx.fill();
    ctx.strokeStyle = col;
    ctx.lineWidth = 1.8;
    ctx.stroke();
    ctx.fillStyle = '#083344';
    ctx.font = '700 12px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(pctText, clampedX + badgeW / 2, clampedY + badgeH / 2 + 0.5);
    ctx.restore();
  }

  private drawOffscreenTopIndicator(
    ctx: CanvasRenderingContext2D,
    ball: BallRuntime,
  ): void {
    const { x, y } = ball.body.position;
    if (y >= -BALL_RADIUS) return;

    const theme = COLOR_THEMES[ball.color];
    const clampedX = Math.max(24, Math.min(WORLD_WIDTH - 24, x));

    ctx.save();
    ctx.translate(clampedX, 20);

    ctx.beginPath();
    ctx.arc(0, 0, 12, 0, Math.PI * 2);
    ctx.fillStyle = theme.core;
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Small upward pointer above badge
    ctx.beginPath();
    ctx.moveTo(0, -17);
    ctx.lineTo(-5, -10);
    ctx.lineTo(5, -10);
    ctx.closePath();
    ctx.fillStyle = '#ffffff';
    ctx.fill();

    drawEmblem(ctx, theme.emblem, 5, 'rgba(255, 255, 255, 0.92)');
    ctx.restore();
  }
}
