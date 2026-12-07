export type BallColor = 'aqua' | 'coral' | 'emerald' | 'amber';

// Extensible for future mechanics: 'ice' | 'sticky' | 'moving' | 'gate'
export type ObstacleType = 'solid' | 'bumper';

export type TurnPhase = 'AIMING' | 'SIMULATING' | 'VICTORY';

export interface Vec2 {
  x: number;
  y: number;
}

export interface BallDef {
  id: string;
  x: number;
  y: number;
  color: BallColor;
}

export interface BucketDef {
  id: string;
  x: number;
  y: number;
  color: BallColor;
  width?: number;
  height?: number;
  angle?: number;
}

export interface ObstacleDef {
  id: string;
  x: number;
  y: number;
  width: number;
  height: number;
  angle?: number;
  type: ObstacleType;
  restitution?: number;
  friction?: number;
}

export interface LevelDefinition {
  id: number;
  name: string;
  subtitle: string;
  par: [number, number, number];
  balls: BallDef[];
  buckets: BucketDef[];
  obstacles: ObstacleDef[];
}

export interface AimState {
  active: boolean;
  cancelled: boolean;
  dragOrigin: Vec2;
  dragCurrent: Vec2;
  direction: Vec2;
  power: number;
}

export interface LevelProgress {
  bestStars: number;
  bestShots: number;
}

export interface SaveData {
  levels: Record<number, LevelProgress>;
  muted: boolean;
}

export type PhysicsEvent =
  | {
      type: 'impact';
      ballId: string;
      position: Vec2;
      intensity: number;
      color: BallColor;
    }
  | {
      type: 'bumper';
      ballId: string;
      obstacleId: string;
      position: Vec2;
      color: BallColor;
    }
  | {
      type: 'bucketScore';
      ballId: string;
      bucketId: string;
      position: Vec2;
      color: BallColor;
    }
  | {
      type: 'bucketUnscore';
      ballId: string;
      bucketId: string;
      position: Vec2;
      color: BallColor;
    }
  | {
      type: 'bucketReject';
      ballId: string;
      bucketId: string;
      position: Vec2;
      color: BallColor;
    }
  | {
      type: 'respawn';
      ballId: string;
      position: Vec2;
      color: BallColor;
    };
