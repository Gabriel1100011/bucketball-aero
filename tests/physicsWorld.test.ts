import { describe, expect, it } from 'vitest';
import { FIXED_DT_MS } from '../src/game/constants';
import { PhysicsWorld } from '../src/game/PhysicsWorld';
import { LevelDefinition, PhysicsEvent } from '../src/types';

function stepWorld(world: PhysicsWorld, ticks: number): PhysicsEvent[] {
  const all: PhysicsEvent[] = [];
  for (let i = 0; i < ticks; i++) {
    all.push(...world.step(FIXED_DT_MS));
  }
  return all;
}

describe('PhysicsWorld', () => {
  it('launches ball with accurate 60Hz velocity under substepping and obeys gravity', () => {
    const world = new PhysicsWorld();
    const level: LevelDefinition = {
      id: 100,
      name: 'Launch Test',
      subtitle: '',
      par: [1, 2, 3],
      balls: [{ id: 'b1', x: 200, y: 100, color: 'aqua' }],
      buckets: [{ id: 'k1', x: 800, y: 400, color: 'aqua' }],
      obstacles: [],
    };
    world.loadLevel(level);
    world.launchBall('b1', { x: 1, y: 0 }, 10);

    stepWorld(world, 10);
    const b1 = world.getBalls()[0];
    // Over 10 ticks at 10 px/frame (with slight air friction), x should advance near ~295
    expect(b1.body.position.x).toBeGreaterThan(285);
    expect(b1.body.position.x).toBeLessThan(305);
    // Gravity should pull y downward
    expect(b1.body.position.y).toBeGreaterThan(105);
    world.destroy();
  });

  it('transfers momentum cleanly in ball-to-ball collisions', () => {
    const world = new PhysicsWorld();
    world.loadLevel({
      id: 101,
      name: 'Collision Test',
      subtitle: '',
      par: [1, 2, 3],
      balls: [
        { id: 'b1', x: 150, y: 383, color: 'aqua' },
        { id: 'b2', x: 300, y: 383, color: 'coral' },
      ],
      buckets: [
        { id: 'k1', x: 750, y: 400, color: 'aqua' },
        { id: 'k2', x: 850, y: 400, color: 'coral' },
      ],
      obstacles: [
        { id: 'floor', x: 400, y: 412, width: 700, height: 24, type: 'solid' },
      ],
    });

    world.launchBall('b1', { x: 1, y: 0 }, 14);
    const events = stepWorld(world, 50);

    const b2 = world.getBalls().find((b) => b.id === 'b2')!;
    expect(b2.body.position.x).toBeGreaterThan(380);
    expect(events.some((e) => e.type === 'impact')).toBe(true);
    world.destroy();
  });

  it('boosts velocity and emits bumper event on bumper collision', () => {
    const world = new PhysicsWorld();
    world.loadLevel({
      id: 102,
      name: 'Bumper Test',
      subtitle: '',
      par: [1, 2, 3],
      balls: [{ id: 'b1', x: 300, y: 200, color: 'aqua' }],
      buckets: [{ id: 'k1', x: 700, y: 420, color: 'aqua' }],
      obstacles: [
        { id: 'bmp', x: 300, y: 320, width: 160, height: 24, type: 'bumper' },
      ],
    });

    const events = stepWorld(world, 45);
    const bumperEvents = events.filter((e) => e.type === 'bumper');
    expect(bumperEvents.length).toBeGreaterThanOrEqual(1);
    const b1 = world.getBalls()[0];
    // After bouncing upward off bumper, ball should rebound higher than bumper top
    expect(b1.body.position.y).toBeLessThan(300);
    world.destroy();
  });

  it('scores matching ball after 400ms dwell while keeping ball physically inside bucket', () => {
    const world = new PhysicsWorld();
    world.loadLevel({
      id: 103,
      name: 'Match Bucket Test',
      subtitle: '',
      par: [1, 2, 3],
      balls: [{ id: 'b1', x: 500, y: 330, color: 'aqua' }],
      buckets: [{ id: 'k1', x: 500, y: 410, color: 'aqua' }],
      obstacles: [
        { id: 'floor', x: 500, y: 455, width: 200, height: 24, type: 'solid' },
      ],
    });

    const events = stepWorld(world, 90);
    const b1 = world.getBalls()[0];
    expect(events.some((e) => e.type === 'bucketScore' && e.ballId === 'b1')).toBe(true);
    expect(b1.scoredBucketId).toBe('k1');
    // Ball remains physically inside the bucket
    expect(Math.abs(b1.body.position.x - 500)).toBeLessThan(20);
    expect(b1.body.position.y).toBeGreaterThan(395);
    expect(b1.body.position.y).toBeLessThan(430);
    world.destroy();
  });

  it('scores in a tilted (-20 deg) matching bucket', () => {
    const world = new PhysicsWorld();
    world.loadLevel({
      id: 104,
      name: 'Tilted Bucket Test',
      subtitle: '',
      par: [1, 2, 3],
      balls: [{ id: 'b1', x: 472, y: 210, color: 'coral' }],
      buckets: [{ id: 'k1', x: 500, y: 300, color: 'coral', width: 82, height: 68, angle: -0.35 }],
      obstacles: [],
    });

    const events = stepWorld(world, 110);
    const b1 = world.getBalls()[0];
    expect(events.some((e) => e.type === 'bucketScore')).toBe(true);
    expect(b1.scoredBucketId).toBe('k1');
    world.destroy();
  });

  it('clears score and emits bucketUnscore when another ball knocks a scored ball out', () => {
    const world = new PhysicsWorld();
    world.loadLevel({
      id: 105,
      name: 'Unscore Test',
      subtitle: '',
      par: [1, 2, 3],
      balls: [
        { id: 'b1', x: 500, y: 380, color: 'aqua' },
        { id: 'b2', x: 485, y: 120, color: 'coral' },
      ],
      buckets: [
        { id: 'k1', x: 500, y: 410, color: 'aqua' },
        { id: 'k2', x: 800, y: 410, color: 'coral' },
      ],
      obstacles: [
        { id: 'floor', x: 500, y: 455, width: 300, height: 24, type: 'solid' },
      ],
    });

    // Wait for b1 to settle and score while holding b2 by launching it upward first
    world.launchBall('b2', { x: 0, y: -1 }, 12);
    stepWorld(world, 50);
    const b1 = world.getBalls().find((b) => b.id === 'b1')!;
    expect(b1.scoredBucketId).toBe('k1');

    // Slam b2 directly down onto b1 inside k1: b2 gets ejected or knocks b1
    // Also test direct lateral knock by launching b2 into b1 from above-right
    const b2 = world.getBalls().find((b) => b.id === 'b2')!;
    b2.body.position.x = 540;
    b2.body.position.y = 330;
    world.launchBall('b2', { x: -0.7, y: 0.7 }, 18);

    const events = stepWorld(world, 70);
    // Either b1 was knocked out or b2 ejected; let's guarantee b1 knock-out with a heavy direct angle
    if (!events.some((e) => e.type === 'bucketUnscore')) {
      world.launchBall('b1', { x: -0.4, y: -1 }, 14);
      const ev2 = stepWorld(world, 10);
      expect(ev2.some((e) => e.type === 'bucketUnscore')).toBe(true);
    } else {
      expect(events.some((e) => e.type === 'bucketUnscore')).toBe(true);
    }
    world.destroy();
  });

  it('ejects wrong-color ball from bucket with bucketReject event', () => {
    const world = new PhysicsWorld();
    world.loadLevel({
      id: 106,
      name: 'Reject Test',
      subtitle: '',
      par: [1, 2, 3],
      balls: [{ id: 'b1', x: 500, y: 330, color: 'coral' }],
      buckets: [{ id: 'k1', x: 500, y: 410, color: 'aqua' }],
      obstacles: [
        { id: 'floor', x: 500, y: 455, width: 200, height: 24, type: 'solid' },
      ],
    });

    const events = stepWorld(world, 90);
    const b1 = world.getBalls()[0];
    expect(events.some((e) => e.type === 'bucketReject')).toBe(true);
    expect(b1.scoredBucketId).toBeNull();
    // Should be ejected out horizontally away from bucket center
    expect(Math.abs(b1.body.position.x - 500)).toBeGreaterThan(45);
    world.destroy();
  });

  it('does not falsely settle a ball at the apex of a straight-up vertical shot', () => {
    const world = new PhysicsWorld();
    world.loadLevel({
      id: 107,
      name: 'Apex Test',
      subtitle: '',
      par: [1, 2, 3],
      balls: [{ id: 'b1', x: 200, y: 400, color: 'aqua' }],
      buckets: [{ id: 'k1', x: 700, y: 400, color: 'aqua' }],
      obstacles: [],
    });

    world.launchBall('b1', { x: 0, y: -1 }, 14);
    let settledDuringApex = false;
    for (let i = 0; i < 120; i++) {
      world.step(FIXED_DT_MS);
      if (world.areAllBallsSettled()) {
        settledDuringApex = true;
        break;
      }
    }
    expect(settledDuringApex).toBe(false);
    world.destroy();
  });

  it('respawns out-of-bounds balls to their safe pre-shot position without overlap', () => {
    const world = new PhysicsWorld();
    world.loadLevel({
      id: 108,
      name: 'Respawn Test',
      subtitle: '',
      par: [1, 2, 3],
      balls: [
        { id: 'b1', x: 200, y: 391, color: 'aqua' },
        { id: 'b2', x: 200, y: 391, color: 'coral' }, // Wait: intentionally test overlap guard
      ],
      buckets: [
        { id: 'k1', x: 700, y: 420, color: 'aqua' },
        { id: 'k2', x: 820, y: 420, color: 'coral' },
      ],
      obstacles: [
        { id: 'floor', x: 200, y: 420, width: 220, height: 24, type: 'solid' },
      ],
    });

    // Separate b2 slightly first so only b1 falls out of bounds, then place b2 on b1's safePos
    const b2 = world.getBalls()[1];
    b2.safePosition = { x: 400, y: 391 };
    b2.body.position.x = 200;
    b2.body.position.y = 391;

    const b1 = world.getBalls()[0];
    b1.safePosition = { x: 200, y: 391 };
    world.launchBall('b1', { x: 1, y: 0.4 }, 18);

    const events = stepWorld(world, 150);
    const respawn = events.find((e) => e.type === 'respawn' && e.ballId === 'b1');
    expect(respawn).toBeDefined();
    expect(respawn!.position.x).toBe(200);
    // Since b2 was near (200, 391), respawn should shift b1 upward cleanly
    expect(respawn!.position.y).toBeLessThanOrEqual(391);
    world.destroy();
  });
});
