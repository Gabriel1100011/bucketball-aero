import { describe, expect, it } from 'vitest';
import {
  bucketLocalToWorld,
  computeBucketParts,
  computeEjectionVelocity,
  isBallInsideBucketCavity,
  resolveBucket,
} from '../src/game/BucketGeometry';
import { BALL_RADIUS } from '../src/game/constants';

describe('BucketGeometry', () => {
  const upright = resolveBucket({
    id: 'b-up',
    x: 500,
    y: 400,
    color: 'aqua',
    width: 80,
    height: 66,
    angle: 0,
  });

  const tilted = resolveBucket({
    id: 'b-tilt',
    x: 780,
    y: 240,
    color: 'coral',
    width: 80,
    height: 66,
    angle: -0.35, // ~ -20 deg
  });

  it('detects ball seated inside upright bucket cavity', () => {
    const insideCenter = { x: upright.x, y: upright.y + 6 };
    expect(isBallInsideBucketCavity(insideCenter, BALL_RADIUS, upright)).toBe(true);
  });

  it('rejects balls touching outer walls, underside, or top rim of upright bucket', () => {
    const halfW = upright.width / 2;
    const halfH = upright.height / 2;

    const outsideLeft = { x: upright.x - halfW - BALL_RADIUS, y: upright.y };
    const outsideRight = { x: upright.x + halfW + BALL_RADIUS, y: upright.y };
    const underside = { x: upright.x, y: upright.y + halfH + BALL_RADIUS };
    const aboveRim = { x: upright.x, y: upright.y - halfH - BALL_RADIUS * 0.4 };
    const onLeftRimCap = { x: upright.x - halfW + 5, y: upright.y - halfH - BALL_RADIUS };

    expect(isBallInsideBucketCavity(outsideLeft, BALL_RADIUS, upright)).toBe(false);
    expect(isBallInsideBucketCavity(outsideRight, BALL_RADIUS, upright)).toBe(false);
    expect(isBallInsideBucketCavity(underside, BALL_RADIUS, upright)).toBe(false);
    expect(isBallInsideBucketCavity(aboveRim, BALL_RADIUS, upright)).toBe(false);
    expect(isBallInsideBucketCavity(onLeftRimCap, BALL_RADIUS, upright)).toBe(false);
  });

  it('detects ball inside tilted (-20 deg) bucket cavity and rejects underside/outer touches', () => {
    const insideWorld = bucketLocalToWorld({ x: 0, y: 4 }, tilted);
    const undersideWorld = bucketLocalToWorld(
      { x: 0, y: tilted.height / 2 + BALL_RADIUS },
      tilted,
    );
    const outsideLeftWorld = bucketLocalToWorld(
      { x: -tilted.width / 2 - BALL_RADIUS, y: 0 },
      tilted,
    );

    expect(isBallInsideBucketCavity(insideWorld, BALL_RADIUS, tilted)).toBe(true);
    expect(isBallInsideBucketCavity(undersideWorld, BALL_RADIUS, tilted)).toBe(false);
    expect(isBallInsideBucketCavity(outsideLeftWorld, BALL_RADIUS, tilted)).toBe(false);
  });

  it('builds 3 static walls, 2 rim caps, and 1 inset sensor for a U-bucket', () => {
    const parts = computeBucketParts(upright);
    expect(parts.walls).toHaveLength(3);
    expect(parts.caps).toHaveLength(2);
    expect(parts.sensor.isSensor).toBe(true);
    expect(parts.walls.every((w) => !w.isSensor)).toBe(true);
  });

  it('computes outward anti-loop ejection velocity for upright and tilted buckets', () => {
    // Center of upright bucket: must have upward y < 0 AND non-zero lateral x component
    const vUp = computeEjectionVelocity({ x: upright.x, y: upright.y }, upright);
    expect(vUp.y).toBeLessThan(-8);
    expect(Math.abs(vUp.x)).toBeGreaterThan(2);

    // Tilted bucket: dot product with opening normal (sin(angle), -cos(angle)) must be strongly positive
    const vTilt = computeEjectionVelocity({ x: tilted.x, y: tilted.y }, tilted);
    const normal = { x: Math.sin(tilted.angle), y: -Math.cos(tilted.angle) };
    const dot = vTilt.x * normal.x + vTilt.y * normal.y;
    expect(dot).toBeGreaterThan(8);
    expect(Math.hypot(vTilt.x, vTilt.y)).toBeGreaterThan(10);
  });
});
