import { describe, expect, it } from 'vitest';
import {
  BALL_RADIUS,
  FIXED_DT_MS,
  WORLD_HEIGHT,
  WORLD_WIDTH,
} from '../src/game/constants';
import { PhysicsWorld } from '../src/game/PhysicsWorld';
import { LEVELS } from '../src/levels/levels';

describe('Levels integrity', () => {
  it('contains 5 distinct levels with valid par tuples and matching buckets for every ball', () => {
    expect(LEVELS).toHaveLength(5);

    const ids = new Set<number>();
    for (const lvl of LEVELS) {
      expect(ids.has(lvl.id)).toBe(false);
      ids.add(lvl.id);

      expect(lvl.par[0]).toBeLessThanOrEqual(lvl.par[1]);
      expect(lvl.par[1]).toBeLessThanOrEqual(lvl.par[2]);
      expect(lvl.balls.length).toBeGreaterThan(0);
      expect(lvl.buckets.length).toBeGreaterThanOrEqual(lvl.balls.length);

      for (const ball of lvl.balls) {
        expect(ball.x).toBeGreaterThan(BALL_RADIUS);
        expect(ball.x).toBeLessThan(WORLD_WIDTH - BALL_RADIUS);
        expect(ball.y).toBeGreaterThan(BALL_RADIUS);
        expect(ball.y).toBeLessThan(WORLD_HEIGHT - BALL_RADIUS);

        const hasMatchingBucket = lvl.buckets.some((b) => b.color === ball.color);
        expect(hasMatchingBucket).toBe(true);
      }

      for (const bucket of lvl.buckets) {
        expect(bucket.x).toBeGreaterThan(40);
        expect(bucket.x).toBeLessThan(WORLD_WIDTH - 40);
        expect(bucket.y).toBeGreaterThan(40);
        expect(bucket.y).toBeLessThan(WORLD_HEIGHT - 20);
      }
    }
  });

  it('spawns all balls cleanly at rest without initial overlaps or ejections across all 5 levels', () => {
    for (const lvl of LEVELS) {
      const world = new PhysicsWorld();
      world.loadLevel(lvl);

      // Step 30 frames with no shot: balls should rest cleanly on their starting platforms
      for (let i = 0; i < 30; i++) {
        const events = world.step(FIXED_DT_MS);
        expect(events.some((e) => e.type === 'respawn')).toBe(false);
        expect(events.some((e) => e.type === 'bucketReject')).toBe(false);
      }

      for (const ball of world.getBalls()) {
        expect(ball.scoredBucketId).toBeNull();
        expect(ball.body.speed).toBeLessThan(0.5);
      }

      world.destroy();
    }
  });
});
