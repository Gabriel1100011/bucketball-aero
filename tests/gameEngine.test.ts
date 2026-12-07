import { beforeEach, describe, expect, it } from 'vitest';
import { FIXED_DT_MS } from '../src/game/constants';
import { calculateStars, GameEngine } from '../src/game/GameEngine';
import { LevelDefinition } from '../src/types';

function createMemoryStorage(): Storage {
  const store = new Map<string, string>();
  return {
    get length() {
      return store.size;
    },
    clear() {
      store.clear();
    },
    getItem(key: string) {
      return store.get(key) ?? null;
    },
    key(index: number) {
      return Array.from(store.keys())[index] ?? null;
    },
    removeItem(key: string) {
      store.delete(key);
    },
    setItem(key: string, value: string) {
      store.set(key, value);
    },
  };
}

const TEST_LEVELS: LevelDefinition[] = [
  {
    id: 1,
    name: 'Test 1',
    subtitle: '',
    par: [1, 2, 4],
    balls: [
      { id: 'b1', x: 150, y: 391, color: 'aqua' },
      { id: 'b2', x: 220, y: 391, color: 'coral' },
    ],
    buckets: [
      { id: 'k1', x: 500, y: 420, color: 'aqua' },
      { id: 'k2', x: 640, y: 420, color: 'coral' },
    ],
    obstacles: [
      { id: 'floor', x: 400, y: 445, width: 700, height: 24, type: 'solid' },
    ],
  },
  {
    id: 2,
    name: 'Test 2',
    subtitle: '',
    par: [2, 3, 5],
    balls: [{ id: 'b3', x: 150, y: 391, color: 'emerald' }],
    buckets: [{ id: 'k3', x: 500, y: 420, color: 'emerald' }],
    obstacles: [
      { id: 'floor2', x: 400, y: 445, width: 700, height: 24, type: 'solid' },
    ],
  },
];

describe('GameEngine', () => {
  beforeEach(() => {
    Object.defineProperty(globalThis, 'localStorage', {
      value: createMemoryStorage(),
      configurable: true,
      writable: true,
    });
  });

  it('enforces strict golf turn cadence and blocks firing during SIMULATING', () => {
    const engine = new GameEngine(TEST_LEVELS);
    expect(engine.getPhase()).toBe('AIMING');
    expect(engine.getSelectedBallId()).toBe('b1');

    const fired = engine.fireSelectedBall({ x: 1, y: -0.6 }, 0.5);
    expect(fired).toBe(true);
    expect(engine.getPhase()).toBe('SIMULATING');
    expect(engine.getShots()).toBe(1);

    // Must reject firing or switching while balls are moving
    expect(engine.fireSelectedBall({ x: 1, y: -0.5 }, 0.5)).toBe(false);
    expect(engine.selectBall('b2')).toBe(false);

    for (let i = 0; i < 400 && engine.getPhase() === 'SIMULATING'; i++) {
      engine.update(FIXED_DT_MS);
    }

    expect(engine.getPhase()).toBe('AIMING');
    engine.destroy();
  });

  it('switches selection between unpocketed balls and forbids selecting scored balls', () => {
    const engine = new GameEngine(TEST_LEVELS);
    expect(engine.selectBall('b2')).toBe(true);
    expect(engine.getSelectedBallId()).toBe('b2');

    expect(engine.cycleSelectedBall()).toBe(true);
    expect(engine.getSelectedBallId()).toBe('b1');

    // Simulate b1 already scored inside k1
    const b1 = engine.physics.getBalls().find((b) => b.id === 'b1')!;
    b1.scoredBucketId = 'k1';
    expect(engine.selectBall('b1')).toBe(false);
    engine.destroy();
  });

  it('calculates 1 to 3 stars properly from par thresholds', () => {
    expect(calculateStars(1, [1, 2, 4])).toBe(3);
    expect(calculateStars(2, [1, 2, 4])).toBe(2);
    expect(calculateStars(3, [1, 2, 4])).toBe(1);
    expect(calculateStars(10, [1, 2, 4])).toBe(1);
  });

  it('transitions to VICTORY, saves progress, and supports instant reset', () => {
    const victories: number[] = [];
    const instantLevel: LevelDefinition[] = [
      {
        id: 7,
        name: 'Quick Win',
        subtitle: '',
        par: [1, 2, 3],
        balls: [{ id: 'b1', x: 500, y: 360, color: 'aqua' }],
        buckets: [{ id: 'k1', x: 500, y: 420, color: 'aqua' }],
        obstacles: [
          { id: 'floor', x: 500, y: 465, width: 240, height: 24, type: 'solid' },
        ],
      },
    ];

    const engine = new GameEngine(instantLevel, {
      onVictory: (summary) => victories.push(summary.stars),
    });

    // Small upward tap drops right back into matching bucket below
    engine.fireSelectedBall({ x: 0, y: -1 }, 0.05);
    for (let i = 0; i < 200 && engine.getPhase() === 'SIMULATING'; i++) {
      engine.update(FIXED_DT_MS);
    }

    expect(engine.getPhase()).toBe('VICTORY');
    expect(victories).toEqual([3]);
    expect(engine.getSaveData().levels[7]).toEqual({ bestStars: 3, bestShots: 1 });

    // Instant reset
    engine.resetLevel();
    expect(engine.getPhase()).toBe('AIMING');
    expect(engine.getShots()).toBe(0);
    expect(engine.physics.getBalls()[0].scoredBucketId).toBeNull();
    engine.destroy();
  });
});
