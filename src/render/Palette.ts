import { BallColor } from '../types';

export type EmblemKind = 'droplet' | 'star' | 'leaf' | 'ring';

export interface ColorTheme {
  label: string;
  core: string;
  highlight: string;
  deep: string;
  glow: string;
  acrylic: string;
  acrylicLight: string;
  cavity: string;
  particle: string;
  emblem: EmblemKind;
}

export const COLOR_THEMES: Record<BallColor, ColorTheme> = {
  aqua: {
    label: 'Aqua',
    core: '#09a6f3',
    highlight: '#b5f3ff',
    deep: '#025c9c',
    glow: 'rgba(14, 185, 255, 0.48)',
    acrylic: 'rgba(12, 168, 244, 0.76)',
    acrylicLight: 'rgba(155, 234, 255, 0.85)',
    cavity: 'rgba(3, 55, 102, 0.34)',
    particle: '#5ee4ff',
    emblem: 'droplet',
  },
  coral: {
    label: 'Coral',
    core: '#ff5d6c',
    highlight: '#ffd0d4',
    deep: '#b21f38',
    glow: 'rgba(255, 93, 108, 0.48)',
    acrylic: 'rgba(250, 82, 102, 0.76)',
    acrylicLight: 'rgba(255, 198, 206, 0.85)',
    cavity: 'rgba(116, 15, 36, 0.34)',
    particle: '#ff96a2',
    emblem: 'star',
  },
  emerald: {
    label: 'Esmeralda',
    core: '#14c977',
    highlight: '#b3ffda',
    deep: '#057546',
    glow: 'rgba(20, 201, 119, 0.48)',
    acrylic: 'rgba(18, 194, 114, 0.76)',
    acrylicLight: 'rgba(166, 252, 210, 0.85)',
    cavity: 'rgba(4, 72, 43, 0.34)',
    particle: '#6df4b3',
    emblem: 'leaf',
  },
  amber: {
    label: 'Âmbar',
    core: '#f59e0b',
    highlight: '#fef08a',
    deep: '#b45309',
    glow: 'rgba(245, 158, 11, 0.48)',
    acrylic: 'rgba(245, 158, 11, 0.76)',
    acrylicLight: 'rgba(254, 232, 154, 0.85)',
    cavity: 'rgba(120, 53, 15, 0.34)',
    particle: '#fcd34d',
    emblem: 'ring',
  },
};

export function drawEmblem(
  ctx: CanvasRenderingContext2D,
  emblem: EmblemKind,
  radius: number,
  fillStyle: string,
): void {
  ctx.save();
  ctx.fillStyle = fillStyle;
  ctx.strokeStyle = fillStyle;
  ctx.beginPath();

  if (emblem === 'droplet') {
    ctx.moveTo(0, -radius);
    ctx.bezierCurveTo(
      radius * 0.75,
      -radius * 0.15,
      radius * 0.82,
      radius * 0.75,
      0,
      radius * 0.9,
    );
    ctx.bezierCurveTo(
      -radius * 0.82,
      radius * 0.75,
      -radius * 0.75,
      -radius * 0.15,
      0,
      -radius,
    );
    ctx.fill();
  } else if (emblem === 'star') {
    const spikes = 4;
    const outer = radius;
    const inner = radius * 0.42;
    for (let i = 0; i < spikes * 2; i++) {
      const r = i % 2 === 0 ? outer : inner;
      const a = (i * Math.PI) / spikes - Math.PI / 2;
      const x = Math.cos(a) * r;
      const y = Math.sin(a) * r;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fill();
  } else if (emblem === 'leaf') {
    ctx.moveTo(0, -radius);
    ctx.quadraticCurveTo(radius * 0.95, -radius * 0.15, 0, radius);
    ctx.quadraticCurveTo(-radius * 0.95, -radius * 0.15, 0, -radius);
    ctx.fill();
  } else {
    ctx.lineWidth = Math.max(1.5, radius * 0.32);
    ctx.arc(0, 0, radius * 0.65, 0, Math.PI * 2);
    ctx.stroke();
  }

  ctx.restore();
}
