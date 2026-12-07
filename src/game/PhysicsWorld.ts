import Matter from 'matter-js';
import {
  BallColor,
  LevelDefinition,
  ObstacleType,
  PhysicsEvent,
  Vec2,
} from '../types';
import {
  BALL_FRICTION_AIR,
  BALL_RADIUS,
  BUCKET_DWELL_MS,
  BUMPER_BOOST_FACTOR,
  BUMPER_MAX_SPEED,
  BUMPER_MIN_SPEED,
  EJECT_COOLDOWN_MS,
  GRAVITY_SCALE,
  GRAVITY_Y,
  OOB_BOTTOM_MARGIN,
  OOB_SIDE_MARGIN,
  SETTLE_ANGULAR_SUBSTEP,
  SETTLE_FRAMES_REQUIRED,
  SETTLE_SPEED_SUBSTEP,
  SUBSTEP_DT_MS,
  SUBSTEPS,
  WORLD_HEIGHT,
  WORLD_WIDTH,
} from './constants';
import {
  computeBucketParts,
  computeEjectionVelocity,
  isBallInsideBucketCavity,
  resolveBucket,
  ResolvedBucket,
} from './BucketGeometry';

export interface BallRuntime {
  id: string;
  color: BallColor;
  body: Matter.Body;
  safePosition: Vec2;
  scoredBucketId: string | null;
  dwellMs: number;
  settleFrames: number;
  isSettled: boolean;
  ejectCooldownMs: number;
  touchingSurface: boolean;
  inWrongBucket: boolean;
}

export interface BucketRuntime extends ResolvedBucket {
  walls: Matter.Body[];
  caps: Matter.Body[];
  sensor: Matter.Body;
  rejectFlash: number;
  scoreGlow: number;
}

export interface ObstacleRuntime {
  id: string;
  x: number;
  y: number;
  width: number;
  height: number;
  angle: number;
  type: ObstacleType;
  body: Matter.Body;
  pulse: number;
}

interface PendingBumperHit {
  ball: BallRuntime;
  obstacle: ObstacleRuntime;
  normal: Vec2;
  contactPoint: Vec2;
}

export class PhysicsWorld {
  private engine: Matter.Engine;
  private balls: BallRuntime[] = [];
  private buckets: BucketRuntime[] = [];
  private obstacles: ObstacleRuntime[] = [];

  private ballByBodyId = new Map<number, BallRuntime>();
  private obstacleByBodyId = new Map<number, ObstacleRuntime>();
  private pendingBumpers: PendingBumperHit[] = [];
  private pendingEvents: PhysicsEvent[] = [];

  constructor() {
    this.engine = Matter.Engine.create({
      gravity: { x: 0, y: GRAVITY_Y, scale: GRAVITY_SCALE },
      positionIterations: 10,
      velocityIterations: 8,
    });

    this.bindCollisionEvents();
  }

  private bindCollisionEvents(): void {
    Matter.Events.on(this.engine, 'collisionStart', (event) => {
      for (const pair of event.pairs) {
        if (pair.isSensor || pair.bodyA.isSensor || pair.bodyB.isSensor) {
          continue;
        }

        const ballA = this.ballByBodyId.get(pair.bodyA.id);
        const ballB = this.ballByBodyId.get(pair.bodyB.id);
        if (ballA) ballA.touchingSurface = true;
        if (ballB) ballB.touchingSurface = true;

        const obsA = this.obstacleByBodyId.get(pair.bodyA.id);
        const obsB = this.obstacleByBodyId.get(pair.bodyB.id);

        if (ballA && obsB && obsB.type === 'bumper') {
          this.queueBumperHit(ballA, obsB, pair);
        } else if (ballB && obsA && obsA.type === 'bumper') {
          this.queueBumperHit(ballB, obsA, pair);
        } else if (ballA || ballB) {
          const relVx = pair.bodyA.velocity.x - pair.bodyB.velocity.x;
          const relVy = pair.bodyA.velocity.y - pair.bodyB.velocity.y;
          const relSpeed = Math.hypot(relVx, relVy);
          if (relSpeed > 0.7) {
            const activeBall = ballA ?? ballB!;
            const support = pair.collision.supports[0];
            const pos: Vec2 = support
              ? { x: support.x, y: support.y }
              : { x: activeBall.body.position.x, y: activeBall.body.position.y };
            this.pendingEvents.push({
              type: 'impact',
              ballId: activeBall.id,
              position: pos,
              intensity: Math.min(1, (relSpeed - 0.7) / 6.0),
              color: activeBall.color,
            });
          }
        }
      }
    });

    Matter.Events.on(this.engine, 'collisionActive', (event) => {
      for (const pair of event.pairs) {
        if (pair.isSensor || pair.bodyA.isSensor || pair.bodyB.isSensor) {
          continue;
        }
        const ballA = this.ballByBodyId.get(pair.bodyA.id);
        const ballB = this.ballByBodyId.get(pair.bodyB.id);
        if (ballA) ballA.touchingSurface = true;
        if (ballB) ballB.touchingSurface = true;
      }
    });
  }

  private queueBumperHit(
    ball: BallRuntime,
    obstacle: ObstacleRuntime,
    pair: Matter.Pair,
  ): void {
    const alreadyQueued = this.pendingBumpers.some(
      (h) => h.ball.id === ball.id && h.obstacle.id === obstacle.id,
    );
    if (alreadyQueued) return;

    const rawN = pair.collision.normal;
    const toBallX = ball.body.position.x - obstacle.x;
    const toBallY = ball.body.position.y - obstacle.y;
    const dot = toBallX * rawN.x + toBallY * rawN.y;
    const normal: Vec2 =
      dot >= 0 ? { x: rawN.x, y: rawN.y } : { x: -rawN.x, y: -rawN.y };

    const support = pair.collision.supports[0];
    const contactPoint: Vec2 = support
      ? { x: support.x, y: support.y }
      : { x: ball.body.position.x, y: ball.body.position.y };

    this.pendingBumpers.push({ ball, obstacle, normal, contactPoint });
  }

  public loadLevel(level: LevelDefinition): void {
    Matter.Composite.clear(this.engine.world, false);
    this.balls = [];
    this.buckets = [];
    this.obstacles = [];
    this.ballByBodyId.clear();
    this.obstacleByBodyId.clear();
    this.pendingBumpers = [];
    this.pendingEvents = [];

    const bodiesToAdd: Matter.Body[] = [];

    for (const obsDef of level.obstacles) {
      const isBumper = obsDef.type === 'bumper';
      const angle = obsDef.angle ?? 0;
      const body = Matter.Bodies.rectangle(
        obsDef.x,
        obsDef.y,
        obsDef.width,
        obsDef.height,
        {
          isStatic: true,
          angle,
          restitution: obsDef.restitution ?? (isBumper ? 0.96 : 0.45),
          friction: obsDef.friction ?? (isBumper ? 0.04 : 0.25),
          label: `obstacle:${obsDef.id}`,
        },
      );

      const obsRuntime: ObstacleRuntime = {
        id: obsDef.id,
        x: obsDef.x,
        y: obsDef.y,
        width: obsDef.width,
        height: obsDef.height,
        angle,
        type: obsDef.type,
        body,
        pulse: 0,
      };
      this.obstacles.push(obsRuntime);
      this.obstacleByBodyId.set(body.id, obsRuntime);
      bodiesToAdd.push(body);
    }

    for (const bucketDef of level.buckets) {
      const resolved = resolveBucket(bucketDef);
      const parts = computeBucketParts(resolved);

      const walls = parts.walls.map((w) =>
        Matter.Bodies.rectangle(w.x, w.y, w.width, w.height, {
          isStatic: true,
          angle: w.angle,
          restitution: w.restitution,
          friction: w.friction,
          label: `bucket-wall:${resolved.id}:${w.role}`,
        }),
      );

      const caps = parts.caps.map((c) =>
        Matter.Bodies.circle(c.x, c.y, c.radius, {
          isStatic: true,
          restitution: c.restitution,
          friction: c.friction,
          label: `bucket-cap:${resolved.id}:${c.role}`,
        }),
      );

      const s = parts.sensor;
      const sensor = Matter.Bodies.rectangle(s.x, s.y, s.width, s.height, {
        isStatic: true,
        isSensor: true,
        angle: s.angle,
        label: `bucket-sensor:${resolved.id}`,
      });

      const bucketRuntime: BucketRuntime = {
        ...resolved,
        walls,
        caps,
        sensor,
        rejectFlash: 0,
        scoreGlow: 0,
      };
      this.buckets.push(bucketRuntime);
      bodiesToAdd.push(...walls, ...caps, sensor);
    }

    for (const ballDef of level.balls) {
      const body = Matter.Bodies.circle(ballDef.x, ballDef.y, BALL_RADIUS, {
        restitution: 0.62,
        friction: 0.08,
        frictionAir: BALL_FRICTION_AIR,
        frictionStatic: 0.25,
        density: 0.002,
        label: `ball:${ballDef.id}`,
      });

      const ballRuntime: BallRuntime = {
        id: ballDef.id,
        color: ballDef.color,
        body,
        safePosition: { x: ballDef.x, y: ballDef.y },
        scoredBucketId: null,
        dwellMs: 0,
        settleFrames: SETTLE_FRAMES_REQUIRED,
        isSettled: true,
        ejectCooldownMs: 0,
        touchingSurface: false,
        inWrongBucket: false,
      };
      this.balls.push(ballRuntime);
      this.ballByBodyId.set(body.id, ballRuntime);
      bodiesToAdd.push(body);
    }

    Matter.Composite.add(this.engine.world, bodiesToAdd);
  }

  public snapshotSafePositions(): void {
    for (const ball of this.balls) {
      ball.safePosition = {
        x: ball.body.position.x,
        y: ball.body.position.y,
      };
    }
  }

  public launchBall(ballId: string, dir: Vec2, speed60: number): boolean {
    const ball = this.balls.find((b) => b.id === ballId);
    if (!ball) return false;

    const len = Math.hypot(dir.x, dir.y);
    if (len < 1e-6) return false;

    const nx = dir.x / len;
    const ny = dir.y / len;

    Matter.Body.setVelocity(ball.body, {
      x: nx * speed60,
      y: ny * speed60,
    });

    ball.isSettled = false;
    ball.settleFrames = 0;
    return true;
  }

  public step(dtMs: number): PhysicsEvent[] {
    this.pendingEvents = [];
    this.pendingBumpers = [];

    for (const ball of this.balls) {
      ball.touchingSurface = false;
      ball.inWrongBucket = false;
      if (ball.ejectCooldownMs > 0) {
        ball.ejectCooldownMs = Math.max(0, ball.ejectCooldownMs - dtMs);
      }
    }

    for (const bucket of this.buckets) {
      if (bucket.rejectFlash > 0) {
        bucket.rejectFlash = Math.max(0, bucket.rejectFlash - dtMs / 360);
      }
      if (bucket.scoreGlow > 0) {
        bucket.scoreGlow = Math.max(0, bucket.scoreGlow - dtMs / 550);
      }
    }

    for (const obs of this.obstacles) {
      if (obs.pulse > 0) {
        obs.pulse = Math.max(0, obs.pulse - dtMs / 280);
      }
    }

    for (let s = 0; s < SUBSTEPS; s++) {
      Matter.Engine.update(this.engine, SUBSTEP_DT_MS);
    }

    // Apply bumper boosts safely outside collision callbacks
    for (const hit of this.pendingBumpers) {
      const { ball, obstacle, normal, contactPoint } = hit;
      obstacle.pulse = 1;

      const vx = ball.body.velocity.x;
      const vy = ball.body.velocity.y;
      const speed = Math.hypot(vx, vy);

      let dirX: number;
      let dirY: number;
      if (speed > 0.35) {
        dirX = vx / speed;
        dirY = vy / speed;
      } else {
        const nLen = Math.hypot(normal.x, normal.y) || 1;
        dirX = normal.x / nLen;
        dirY = normal.y / nLen;
      }

      const boostedSpeed = Math.max(
        BUMPER_MIN_SPEED,
        Math.min(BUMPER_MAX_SPEED, speed * BUMPER_BOOST_FACTOR),
      );

      Matter.Body.setVelocity(ball.body, {
        x: dirX * boostedSpeed,
        y: dirY * boostedSpeed,
      });

      ball.settleFrames = 0;
      ball.isSettled = false;

      this.pendingEvents.push({
        type: 'bumper',
        ballId: ball.id,
        obstacleId: obstacle.id,
        position: contactPoint,
        color: ball.color,
      });
    }

    for (const ball of this.balls) {
      this.processBallPostStep(ball, dtMs);
    }

    return this.pendingEvents;
  }

  private processBallPostStep(ball: BallRuntime, dtMs: number): void {
    const pos = ball.body.position;

    // 1. Open border out-of-bounds respawn
    if (
      pos.y > WORLD_HEIGHT + OOB_BOTTOM_MARGIN ||
      pos.x < -OOB_SIDE_MARGIN ||
      pos.x > WORLD_WIDTH + OOB_SIDE_MARGIN
    ) {
      const targetPos = this.findSafeRespawnPosition(ball);
      Matter.Body.setPosition(ball.body, targetPos);
      Matter.Body.setVelocity(ball.body, { x: 0, y: 0 });
      Matter.Body.setAngularVelocity(ball.body, 0);

      if (ball.scoredBucketId !== null) {
        const prevBucketId = ball.scoredBucketId;
        ball.scoredBucketId = null;
        this.pendingEvents.push({
          type: 'bucketUnscore',
          ballId: ball.id,
          bucketId: prevBucketId,
          position: targetPos,
          color: ball.color,
        });
      }

      ball.dwellMs = 0;
      ball.settleFrames = 0;
      ball.isSettled = false;
      this.pendingEvents.push({
        type: 'respawn',
        ballId: ball.id,
        position: { ...targetPos },
        color: ball.color,
      });
      return;
    }

    // 2. Bucket cavity evaluation
    let insideMatchingBucket: BucketRuntime | null = null;
    for (const bucket of this.buckets) {
      if (!isBallInsideBucketCavity(pos, BALL_RADIUS, bucket)) {
        continue;
      }

      if (bucket.color !== ball.color) {
        ball.inWrongBucket = true;
        if (ball.ejectCooldownMs <= 0) {
          const ejectVel = computeEjectionVelocity(pos, bucket);
          Matter.Body.setVelocity(ball.body, ejectVel);
          ball.settleFrames = 0;
          ball.isSettled = false;
          ball.ejectCooldownMs = EJECT_COOLDOWN_MS;
          bucket.rejectFlash = 1;
          this.pendingEvents.push({
            type: 'bucketReject',
            ballId: ball.id,
            bucketId: bucket.id,
            position: { x: pos.x, y: pos.y },
            color: ball.color,
          });
        }
      } else {
        insideMatchingBucket = bucket;
      }
    }

    if (insideMatchingBucket) {
      ball.dwellMs += dtMs;
      if (
        ball.dwellMs >= BUCKET_DWELL_MS &&
        ball.scoredBucketId !== insideMatchingBucket.id
      ) {
        ball.scoredBucketId = insideMatchingBucket.id;
        insideMatchingBucket.scoreGlow = 1;
        this.pendingEvents.push({
          type: 'bucketScore',
          ballId: ball.id,
          bucketId: insideMatchingBucket.id,
          position: { x: pos.x, y: pos.y },
          color: ball.color,
        });
      }
    } else if (ball.scoredBucketId !== null || ball.dwellMs > 0) {
      const prevBucketId = ball.scoredBucketId;
      ball.scoredBucketId = null;
      ball.dwellMs = 0;
      if (prevBucketId !== null) {
        this.pendingEvents.push({
          type: 'bucketUnscore',
          ballId: ball.id,
          bucketId: prevBucketId,
          position: { x: pos.x, y: pos.y },
          color: ball.color,
        });
      }
    }

    // 3. Gentle surface damping for slow rolling + settling detection
    // Note: Matter.js 0.20 Engine.update normalizes body.speed & angularVelocity to 60Hz units;
    // divide by SUBSTEPS to compare against per-substep thresholds.
    let substepSpeed = ball.body.speed / SUBSTEPS;
    if (ball.touchingSurface && substepSpeed > 0 && substepSpeed < 0.28) {
      Matter.Body.setVelocity(ball.body, {
        x: ball.body.velocity.x * 0.92,
        y: ball.body.velocity.y * 0.92,
      });
      Matter.Body.setAngularVelocity(ball.body, ball.body.angularVelocity * 0.86);
      substepSpeed = Math.hypot(ball.body.velocity.x, ball.body.velocity.y) / SUBSTEPS;
    }

    const substepAng = Math.abs(ball.body.angularVelocity) / SUBSTEPS;
    const isSlowEnough =
      !ball.inWrongBucket &&
      substepSpeed < SETTLE_SPEED_SUBSTEP &&
      substepAng < SETTLE_ANGULAR_SUBSTEP &&
      (ball.touchingSurface || substepSpeed < 0.03);

    if (isSlowEnough) {
      ball.settleFrames += 1;
    } else {
      ball.settleFrames = 0;
    }

    ball.isSettled = ball.settleFrames >= SETTLE_FRAMES_REQUIRED;
    if (ball.isSettled && substepSpeed < 0.04) {
      Matter.Body.setVelocity(ball.body, { x: 0, y: 0 });
      Matter.Body.setAngularVelocity(ball.body, 0);
    }
  }

  private findSafeRespawnPosition(targetBall: BallRuntime): Vec2 {
    const candidate: Vec2 = {
      x: targetBall.safePosition.x,
      y: targetBall.safePosition.y,
    };

    const minSpacing = BALL_RADIUS * 2 + 2;
    for (let attempt = 0; attempt < 10; attempt++) {
      let overlaps = false;
      for (const other of this.balls) {
        if (other.id === targetBall.id) continue;
        const dx = other.body.position.x - candidate.x;
        const dy = other.body.position.y - candidate.y;
        if (Math.hypot(dx, dy) < minSpacing) {
          overlaps = true;
          break;
        }
      }
      if (!overlaps) break;
      candidate.y -= BALL_RADIUS * 2 + 4;
    }

    return candidate;
  }

  public areAllBallsSettled(): boolean {
    return this.balls.length > 0 && this.balls.every((b) => b.isSettled);
  }

  public areAllBallsScored(): boolean {
    return this.balls.length > 0 && this.balls.every((b) => b.scoredBucketId !== null);
  }

  public getBalls(): readonly BallRuntime[] {
    return this.balls;
  }

  public getBuckets(): readonly BucketRuntime[] {
    return this.buckets;
  }

  public getObstacles(): readonly ObstacleRuntime[] {
    return this.obstacles;
  }

  public findBallAt(
    worldPos: Vec2,
    radius: number,
    onlyUnpocketed = true,
  ): BallRuntime | null {
    let closest: BallRuntime | null = null;
    let closestDist = radius;

    for (const ball of this.balls) {
      if (onlyUnpocketed && ball.scoredBucketId !== null) continue;
      const dist = Math.hypot(
        ball.body.position.x - worldPos.x,
        ball.body.position.y - worldPos.y,
      );
      if (dist <= closestDist) {
        closestDist = dist;
        closest = ball;
      }
    }

    return closest;
  }

  public destroy(): void {
    Matter.Events.off(this.engine, 'collisionStart');
    Matter.Events.off(this.engine, 'collisionActive');
    Matter.Composite.clear(this.engine.world, false);
    this.balls = [];
    this.buckets = [];
    this.obstacles = [];
    this.ballByBodyId.clear();
    this.obstacleByBodyId.clear();
  }
}
