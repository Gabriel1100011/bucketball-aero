import { BallColor, BucketDef, Vec2 } from '../types';
import {
  BUCKET_WALL_THICKNESS,
  DEFAULT_BUCKET_HEIGHT,
  DEFAULT_BUCKET_WIDTH,
  EJECT_LATERAL_SPEED,
  EJECT_UP_SPEED,
  WORLD_WIDTH,
} from './constants';

export interface ResolvedBucket {
  id: string;
  x: number;
  y: number;
  color: BallColor;
  width: number;
  height: number;
  wallThickness: number;
  angle: number;
}

export interface BucketRectPartSpec {
  kind: 'wall' | 'sensor';
  role: 'left' | 'right' | 'bottom' | 'sensor';
  x: number;
  y: number;
  width: number;
  height: number;
  angle: number;
  restitution: number;
  friction: number;
  isSensor: boolean;
}

export interface BucketCapPartSpec {
  kind: 'cap';
  role: 'leftCap' | 'rightCap';
  x: number;
  y: number;
  radius: number;
  restitution: number;
  friction: number;
}

export interface BucketPartsSpec {
  walls: BucketRectPartSpec[];
  caps: BucketCapPartSpec[];
  sensor: BucketRectPartSpec;
}

export function resolveBucket(def: BucketDef): ResolvedBucket {
  return {
    id: def.id,
    x: def.x,
    y: def.y,
    color: def.color,
    width: def.width ?? DEFAULT_BUCKET_WIDTH,
    height: def.height ?? DEFAULT_BUCKET_HEIGHT,
    wallThickness: BUCKET_WALL_THICKNESS,
    angle: def.angle ?? 0,
  };
}

export function worldToBucketLocal(point: Vec2, bucket: ResolvedBucket): Vec2 {
  const dx = point.x - bucket.x;
  const dy = point.y - bucket.y;
  const cos = Math.cos(-bucket.angle);
  const sin = Math.sin(-bucket.angle);
  return {
    x: dx * cos - dy * sin,
    y: dx * sin + dy * cos,
  };
}

export function bucketLocalToWorld(local: Vec2, bucket: ResolvedBucket): Vec2 {
  const cos = Math.cos(bucket.angle);
  const sin = Math.sin(bucket.angle);
  return {
    x: bucket.x + local.x * cos - local.y * sin,
    y: bucket.y + local.x * sin + local.y * cos,
  };
}

export function isBallInsideBucketCavity(
  ballPos: Vec2,
  ballRadius: number,
  bucket: ResolvedBucket,
): boolean {
  const local = worldToBucketLocal(ballPos, bucket);
  const innerHalfW = bucket.width / 2 - bucket.wallThickness;
  const innerTop = -bucket.height / 2 + ballRadius * 0.25;
  const innerBottom = bucket.height / 2 - bucket.wallThickness;

  return (
    Math.abs(local.x) <= innerHalfW - ballRadius * 0.2 &&
    local.y >= innerTop &&
    local.y <= innerBottom + 2
  );
}

export function computeBucketParts(bucket: ResolvedBucket): BucketPartsSpec {
  const wt = bucket.wallThickness;
  const halfW = bucket.width / 2;
  const halfH = bucket.height / 2;

  const leftWorld = bucketLocalToWorld({ x: -halfW + wt / 2, y: 0 }, bucket);
  const rightWorld = bucketLocalToWorld({ x: halfW - wt / 2, y: 0 }, bucket);
  const bottomWorld = bucketLocalToWorld({ x: 0, y: halfH - wt / 2 }, bucket);

  const leftCapWorld = bucketLocalToWorld({ x: -halfW + wt / 2, y: -halfH }, bucket);
  const rightCapWorld = bucketLocalToWorld({ x: halfW - wt / 2, y: -halfH }, bucket);

  const innerW = Math.max(12, bucket.width - wt * 2 - 4);
  const innerH = Math.max(12, bucket.height - wt - 8);
  const sensorWorld = bucketLocalToWorld({ x: 0, y: (4 - wt) / 2 }, bucket);

  return {
    walls: [
      {
        kind: 'wall',
        role: 'left',
        x: leftWorld.x,
        y: leftWorld.y,
        width: wt,
        height: bucket.height,
        angle: bucket.angle,
        restitution: 0.45,
        friction: 0.2,
        isSensor: false,
      },
      {
        kind: 'wall',
        role: 'right',
        x: rightWorld.x,
        y: rightWorld.y,
        width: wt,
        height: bucket.height,
        angle: bucket.angle,
        restitution: 0.45,
        friction: 0.2,
        isSensor: false,
      },
      {
        kind: 'wall',
        role: 'bottom',
        x: bottomWorld.x,
        y: bottomWorld.y,
        width: Math.max(8, bucket.width - wt * 2),
        height: wt,
        angle: bucket.angle,
        restitution: 0.16,
        friction: 0.5,
        isSensor: false,
      },
    ],
    caps: [
      {
        kind: 'cap',
        role: 'leftCap',
        x: leftCapWorld.x,
        y: leftCapWorld.y,
        radius: wt / 2,
        restitution: 0.5,
        friction: 0.15,
      },
      {
        kind: 'cap',
        role: 'rightCap',
        x: rightCapWorld.x,
        y: rightCapWorld.y,
        radius: wt / 2,
        restitution: 0.5,
        friction: 0.15,
      },
    ],
    sensor: {
      kind: 'sensor',
      role: 'sensor',
      x: sensorWorld.x,
      y: sensorWorld.y,
      width: innerW,
      height: innerH,
      angle: bucket.angle,
      restitution: 0,
      friction: 0,
      isSensor: true,
    },
  };
}

export function computeEjectionVelocity(ballPos: Vec2, bucket: ResolvedBucket): Vec2 {
  const local = worldToBucketLocal(ballPos, bucket);
  const up: Vec2 = {
    x: Math.sin(bucket.angle),
    y: -Math.cos(bucket.angle),
  };
  const right: Vec2 = {
    x: Math.cos(bucket.angle),
    y: Math.sin(bucket.angle),
  };

  let lateralSign: number;
  if (Math.abs(bucket.angle) > 0.12) {
    lateralSign = Math.sign(Math.sin(bucket.angle)) || 1;
  } else if (Math.abs(local.x) > 2) {
    lateralSign = Math.sign(local.x);
  } else {
    lateralSign = bucket.x > WORLD_WIDTH / 2 ? -1 : 1;
  }

  return {
    x: up.x * EJECT_UP_SPEED + right.x * (lateralSign * EJECT_LATERAL_SPEED),
    y: up.y * EJECT_UP_SPEED + right.y * (lateralSign * EJECT_LATERAL_SPEED),
  };
}
