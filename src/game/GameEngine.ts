import {
  AimState,
  LevelDefinition,
  PhysicsEvent,
  SaveData,
  TurnPhase,
  Vec2,
} from '../types';
import { LEVELS } from '../levels/levels';
import { MAX_LAUNCH_SPEED, MIN_LAUNCH_SPEED } from './constants';
import { BallRuntime, PhysicsWorld } from './PhysicsWorld';
import { loadSaveData, saveMuted, saveProgress } from './Storage';

export interface VictorySummary {
  levelId: number;
  shots: number;
  stars: number;
  par: [number, number, number];
  isLastLevel: boolean;
}

export interface GameEngineCallbacks {
  onStateChange?: () => void;
  onPhysicsEvents?: (events: PhysicsEvent[]) => void;
  onLaunch?: (ball: BallRuntime, power: number) => void;
  onSelectBall?: (ball: BallRuntime) => void;
  onVictory?: (summary: VictorySummary) => void;
}

export function calculateStars(
  shots: number,
  par: [number, number, number],
): number {
  if (shots <= par[0]) return 3;
  if (shots <= par[1]) return 2;
  return 1;
}

export function createEmptyAim(): AimState {
  return {
    active: false,
    cancelled: false,
    dragOrigin: { x: 0, y: 0 },
    dragCurrent: { x: 0, y: 0 },
    direction: { x: 1, y: 0 },
    power: 0,
  };
}

export class GameEngine {
  public readonly physics: PhysicsWorld;
  public readonly levels: readonly LevelDefinition[];

  private currentLevelIndex = 0;
  private phase: TurnPhase = 'AIMING';
  private shots = 0;
  private selectedBallId: string | null = null;
  private aim: AimState = createEmptyAim();
  private saveData: SaveData;
  private callbacks: GameEngineCallbacks;

  constructor(
    levels: readonly LevelDefinition[] = LEVELS,
    callbacks: GameEngineCallbacks = {},
  ) {
    this.levels = levels;
    this.callbacks = callbacks;
    this.physics = new PhysicsWorld();
    this.saveData = loadSaveData();
    this.loadLevel(0);
  }

  public getCurrentLevelIndex(): number {
    return this.currentLevelIndex;
  }

  public getCurrentLevel(): LevelDefinition {
    return this.levels[this.currentLevelIndex];
  }

  public getPhase(): TurnPhase {
    return this.phase;
  }

  public getShots(): number {
    return this.shots;
  }

  public getSelectedBallId(): string | null {
    return this.selectedBallId;
  }

  public getSelectedBall(): BallRuntime | null {
    if (!this.selectedBallId) return null;
    return this.physics.getBalls().find((b) => b.id === this.selectedBallId) ?? null;
  }

  public getAim(): Readonly<AimState> {
    return this.aim;
  }

  public getSaveData(): Readonly<SaveData> {
    return this.saveData;
  }

  public isMuted(): boolean {
    return this.saveData.muted;
  }

  public setMuted(muted: boolean): void {
    this.saveData = saveMuted(muted);
    this.callbacks.onStateChange?.();
  }

  public toggleMuted(): boolean {
    this.setMuted(!this.saveData.muted);
    return this.saveData.muted;
  }

  public setAim(nextAim: AimState): void {
    this.aim = nextAim;
  }

  public clearAim(): void {
    this.aim = createEmptyAim();
  }

  public loadLevel(index: number): void {
    const safeIndex = Math.max(0, Math.min(this.levels.length - 1, index));
    this.currentLevelIndex = safeIndex;
    this.shots = 0;
    this.phase = 'AIMING';
    this.clearAim();

    this.physics.loadLevel(this.levels[safeIndex]);
    this.autoSelectNextFreeBall();
    this.callbacks.onStateChange?.();
  }

  public resetLevel(): void {
    this.loadLevel(this.currentLevelIndex);
  }

  public nextLevel(): boolean {
    if (this.currentLevelIndex + 1 >= this.levels.length) {
      return false;
    }
    this.loadLevel(this.currentLevelIndex + 1);
    return true;
  }

  public selectBall(ballId: string): boolean {
    if (this.phase !== 'AIMING') return false;
    const ball = this.physics.getBalls().find((b) => b.id === ballId);
    if (!ball || ball.scoredBucketId !== null) return false;

    if (this.selectedBallId !== ball.id) {
      this.selectedBallId = ball.id;
      this.callbacks.onSelectBall?.(ball);
      this.callbacks.onStateChange?.();
    }
    return true;
  }

  public cycleSelectedBall(): boolean {
    if (this.phase !== 'AIMING') return false;
    const freeBalls = this.physics
      .getBalls()
      .filter((b) => b.scoredBucketId === null);
    if (freeBalls.length === 0) return false;

    const currentIdx = freeBalls.findIndex((b) => b.id === this.selectedBallId);
    const nextIdx = currentIdx >= 0 ? (currentIdx + 1) % freeBalls.length : 0;
    const nextBall = freeBalls[nextIdx];
    this.selectedBallId = nextBall.id;
    this.callbacks.onSelectBall?.(nextBall);
    this.callbacks.onStateChange?.();
    return true;
  }

  private autoSelectNextFreeBall(): void {
    const current = this.getSelectedBall();
    if (current && current.scoredBucketId === null) {
      return;
    }
    const firstFree = this.physics
      .getBalls()
      .find((b) => b.scoredBucketId === null);
    this.selectedBallId = firstFree ? firstFree.id : null;
  }

  public fireSelectedBall(dir: Vec2, power: number): boolean {
    if (this.phase !== 'AIMING') return false;
    const clampedPower = Math.max(0, Math.min(1, power));
    if (clampedPower <= 0) return false;

    const selected = this.getSelectedBall();
    if (!selected || selected.scoredBucketId !== null) {
      return false;
    }

    this.physics.snapshotSafePositions();
    const speed60 =
      MIN_LAUNCH_SPEED + clampedPower * (MAX_LAUNCH_SPEED - MIN_LAUNCH_SPEED);

    const launched = this.physics.launchBall(selected.id, dir, speed60);
    if (!launched) return false;

    this.shots += 1;
    this.phase = 'SIMULATING';
    this.clearAim();

    this.callbacks.onLaunch?.(selected, clampedPower);
    this.callbacks.onStateChange?.();
    return true;
  }

  public update(dtMs: number): void {
    if (this.phase !== 'SIMULATING') return;

    const events = this.physics.step(dtMs);
    if (events.length > 0) {
      this.callbacks.onPhysicsEvents?.(events);
      const hasScoreChange = events.some(
        (e) => e.type === 'bucketScore' || e.type === 'bucketUnscore',
      );
      if (hasScoreChange) {
        this.callbacks.onStateChange?.();
      }
    }

    if (this.physics.areAllBallsSettled()) {
      if (this.physics.areAllBallsScored()) {
        this.phase = 'VICTORY';
        const level = this.getCurrentLevel();
        const stars = calculateStars(this.shots, level.par);
        this.saveData = saveProgress(level.id, stars, this.shots);
        this.callbacks.onStateChange?.();
        this.callbacks.onVictory?.({
          levelId: level.id,
          shots: this.shots,
          stars,
          par: level.par,
          isLastLevel: this.currentLevelIndex + 1 >= this.levels.length,
        });
      } else {
        this.phase = 'AIMING';
        this.autoSelectNextFreeBall();
        this.callbacks.onStateChange?.();
      }
    }
  }

  public destroy(): void {
    this.physics.destroy();
  }
}
