import { describe, expect, it } from 'vitest';
import {
  FIXED_DT_MS,
  MAX_LAUNCH_SPEED,
  MIN_LAUNCH_SPEED,
  TRAJECTORY_DOT_SPACING,
  TRAJECTORY_MAX_ARC_LENGTH,
  TRAJECTORY_MAX_DOTS,
} from '../src/game/constants';
import { PhysicsWorld } from '../src/game/PhysicsWorld';
import { computeTrajectoryPreview } from '../src/game/TrajectoryPreview';
import { Vec2 } from '../src/types';

function distToSegment(p: Vec2, a: Vec2, b: Vec2): number {
  const abx = b.x - a.x;
  const aby = b.y - a.y;
  const lenSq = abx * abx + aby * aby;
  if (lenSq < 1e-8) return Math.hypot(p.x - a.x, p.y - a.y);
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * abx + (p.y - a.y) * aby) / lenSq));
  const cx = a.x + t * abx;
  const cy = a.y + t * aby;
  return Math.hypot(p.x - cx, p.y - cy);
}

describe('TrajectoryPreview', () => {
  it('matches real Matter.js PhysicsWorld trajectory within 2.5px', () => {
    const world = new PhysicsWorld();
    const origin = { x: 150, y: 390 };
    world.loadLevel({
      id: 200,
      name: 'Parity',
      subtitle: '',
      par: [1, 2, 3],
      balls: [{ id: 'b1', x: origin.x, y: origin.y, color: 'aqua' }],
      buckets: [{ id: 'k1', x: 800, y: 420, color: 'aqua' }],
      obstacles: [],
    });

    const angle = -Math.PI / 4;
    const dir = { x: Math.cos(angle), y: Math.sin(angle) };
    const power = 0.7;
    const speed60 = MIN_LAUNCH_SPEED + power * (MAX_LAUNCH_SPEED - MIN_LAUNCH_SPEED);

    const preview = computeTrajectoryPreview(origin, dir, power);
    expect(preview.points.length).toBeGreaterThanOrEqual(4);

    world.launchBall('b1', dir, speed60);
    const ball = world.getBalls()[0];
    const simPath: Vec2[] = [{ x: ball.body.position.x, y: ball.body.position.y }];
    for (let i = 0; i < 25; i++) {
      world.step(FIXED_DT_MS);
      simPath.push({ x: ball.body.position.x, y: ball.body.position.y });
    }

    for (const pt of preview.points) {
      let minDist = Infinity;
      for (let i = 0; i < simPath.length - 1; i++) {
        const d = distToSegment(pt, simPath[i], simPath[i + 1]);
        if (d < minDist) minDist = d;
      }
      expect(minDist).toBeLessThan(2.5);
    }

    world.destroy();
  });

  it('curves downward relative to initial launch tangent due to gravity', () => {
    const origin = { x: 150, y: 350 };
    const dir = { x: 1, y: -0.35 };
    const len = Math.hypot(dir.x, dir.y);
    const nx = dir.x / len;
    const ny = dir.y / len;

    const preview = computeTrajectoryPreview(origin, dir, 0.55);
    expect(preview.points.length).toBeGreaterThanOrEqual(5);

    const last = preview.points[preview.points.length - 1];
    const t = (last.x - origin.x) / nx;
    const straightTangentY = origin.y + ny * t;

    expect(last.y - straightTangentY).toBeGreaterThan(8);
  });

  it('limits total arc length and dot count even at maximum power', () => {
    const origin = { x: 120, y: 400 };
    const preview = computeTrajectoryPreview(origin, { x: 0.7, y: -0.7 }, 1.0);

    expect(preview.points.length).toBeLessThanOrEqual(TRAJECTORY_MAX_DOTS);
    expect(preview.points.length).toBeGreaterThan(0);

    for (const pt of preview.points) {
      const dist = Math.hypot(pt.x - origin.x, pt.y - origin.y);
      expect(dist).toBeLessThanOrEqual(
        TRAJECTORY_MAX_ARC_LENGTH + TRAJECTORY_DOT_SPACING,
      );
    }
  });

  it('stops cleanly before solid obstacles without predicting bounces', () => {
    const origin = { x: 200, y: 300 };
    const wall = {
      x: 300,
      y: 300,
      width: 20,
      height: 160,
      angle: 0,
    };

    const preview = computeTrajectoryPreview(origin, { x: 1, y: 0 }, 0.9, [wall]);
    expect(preview.points.length).toBeGreaterThan(0);

    for (let i = 0; i < preview.points.length; i++) {
      expect(preview.points[i].x).toBeLessThan(wall.x - wall.width / 2);
      if (i > 0) {
        // Monotonically moving forward right, never bouncing backward left
        expect(preview.points[i].x).toBeGreaterThan(preview.points[i - 1].x);
      }
    }
  });
});
