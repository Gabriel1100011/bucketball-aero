import { Vec2 } from '../types';
import { computeBucketParts, ResolvedBucket } from './BucketGeometry';
import {
  BALL_FRICTION_AIR,
  BALL_RADIUS,
  FIXED_DT_MS,
  GRAVITY_SCALE,
  GRAVITY_Y,
  MAX_LAUNCH_SPEED,
  MIN_LAUNCH_SPEED,
  SUBSTEP_DT_MS,
  SUBSTEPS,
  TRAJECTORY_DOT_SPACING,
  TRAJECTORY_MAX_ARC_LENGTH,
  TRAJECTORY_MAX_DOTS,
  TRAJECTORY_MAX_FRAMES,
  TRAJECTORY_START_OFFSET,
} from './constants';

export interface ObstacleBox {
  x: number;
  y: number;
  width: number;
  height: number;
  angle?: number;
}

export interface TrajectoryPoint {
  x: number;
  y: number;
  progress: number;
}

export interface TrajectoryPreview {
  points: TrajectoryPoint[];
  tangentEnd: Vec2;
}

function intersectsOBB(
  cx: number,
  cy: number,
  radius: number,
  box: ObstacleBox,
): boolean {
  const angle = box.angle ?? 0;
  const dx = cx - box.x;
  const dy = cy - box.y;

  const cos = Math.cos(-angle);
  const sin = Math.sin(-angle);
  const localX = dx * cos - dy * sin;
  const localY = dx * sin + dy * cos;

  const halfW = box.width / 2;
  const halfH = box.height / 2;
  const clampedX = Math.max(-halfW, Math.min(halfW, localX));
  const clampedY = Math.max(-halfH, Math.min(halfH, localY));

  const distX = localX - clampedX;
  const distY = localY - clampedY;
  return distX * distX + distY * distY < radius * radius;
}

export function computeTrajectoryPreview(
  origin: Vec2,
  dir: Vec2,
  power: number,
  obstacles: readonly ObstacleBox[] = [],
  buckets: readonly ResolvedBucket[] = [],
): TrajectoryPreview {
  const dirLen = Math.hypot(dir.x, dir.y);
  if (dirLen < 1e-6) {
    return {
      points: [],
      tangentEnd: { x: origin.x, y: origin.y },
    };
  }

  const nx = dir.x / dirLen;
  const ny = dir.y / dirLen;
  const clampedPower = Math.max(0, Math.min(1, power));
  const speed60 =
    MIN_LAUNCH_SPEED + clampedPower * (MAX_LAUNCH_SPEED - MIN_LAUNCH_SPEED);

  const tangentEnd: Vec2 = {
    x: origin.x + nx * (BALL_RADIUS + 18),
    y: origin.y + ny * (BALL_RADIUS + 18),
  };

  // Collect all static OBB colliders (obstacles + bucket walls)
  const colliders: ObstacleBox[] = [...obstacles];
  for (const bucket of buckets) {
    const parts = computeBucketParts(bucket);
    for (const wall of parts.walls) {
      colliders.push({
        x: wall.x,
        y: wall.y,
        width: wall.width,
        height: wall.height,
        angle: wall.angle,
      });
    }
  }

  // Exact Matter.js 0.20 substep Verlet constants
  const airFactor = 1 - BALL_FRICTION_AIR * (SUBSTEP_DT_MS / FIXED_DT_MS);
  const gSub = GRAVITY_Y * GRAVITY_SCALE * SUBSTEP_DT_MS * SUBSTEP_DT_MS;
  const hitRadius = BALL_RADIUS - 1.5;

  let x = origin.x;
  let y = origin.y;
  let vx = (nx * speed60) / SUBSTEPS;
  let vy = (ny * speed60) / SUBSTEPS;

  let arcLen = 0;
  let nextSampleDist = TRAJECTORY_START_OFFSET;
  const rawPoints: Vec2[] = [];

  let stopped = false;
  for (let frame = 0; frame < TRAJECTORY_MAX_FRAMES && !stopped; frame++) {
    for (let s = 0; s < SUBSTEPS; s++) {
      const prevX = x;
      const prevY = y;
      const prevArcLen = arcLen;

      vx *= airFactor;
      vy = vy * airFactor + gSub;
      x += vx;
      y += vy;

      const stepDist = Math.hypot(x - prevX, y - prevY);
      arcLen += stepDist;

      // Stop cleanly before penetrating any static wall/obstacle (no bounce preview)
      let hit = false;
      for (const box of colliders) {
        if (intersectsOBB(x, y, hitRadius, box)) {
          hit = true;
          break;
        }
      }

      if (hit) {
        stopped = true;
        break;
      }

      // Sample evenly along arc length up to bounded maximums
      while (
        stepDist > 1e-6 &&
        arcLen >= nextSampleDist &&
        nextSampleDist <= TRAJECTORY_MAX_ARC_LENGTH &&
        rawPoints.length < TRAJECTORY_MAX_DOTS
      ) {
        const t = (nextSampleDist - prevArcLen) / stepDist;
        rawPoints.push({
          x: prevX + (x - prevX) * t,
          y: prevY + (y - prevY) * t,
        });
        nextSampleDist += TRAJECTORY_DOT_SPACING;
      }

      if (
        arcLen >= TRAJECTORY_MAX_ARC_LENGTH ||
        rawPoints.length >= TRAJECTORY_MAX_DOTS
      ) {
        stopped = true;
        break;
      }
    }
  }

  const count = rawPoints.length;
  const points: TrajectoryPoint[] = rawPoints.map((pt, idx) => ({
    x: pt.x,
    y: pt.y,
    progress: count <= 1 ? 0 : idx / (count - 1),
  }));

  return { points, tangentEnd };
}
