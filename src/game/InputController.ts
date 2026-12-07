import { Vec2 } from '../types';
import { BALL_SELECT_RADIUS, MAX_DRAG_PX, MIN_DRAG_PX } from './constants';
import { GameEngine } from './GameEngine';

export type ClientToWorldFn = (clientX: number, clientY: number) => Vec2;

export class InputController {
  private canvas: HTMLCanvasElement;
  private engine: GameEngine;
  private clientToWorld: ClientToWorldFn;
  private onUserGesture?: () => void;

  private activePointerId: number | null = null;
  private dragOrigin: Vec2 = { x: 0, y: 0 };

  constructor(
    canvas: HTMLCanvasElement,
    engine: GameEngine,
    clientToWorld: ClientToWorldFn,
    onUserGesture?: () => void,
  ) {
    this.canvas = canvas;
    this.engine = engine;
    this.clientToWorld = clientToWorld;
    this.onUserGesture = onUserGesture;

    this.canvas.addEventListener('pointerdown', this.handlePointerDown);
    this.canvas.addEventListener('pointermove', this.handlePointerMove);
    this.canvas.addEventListener('pointerup', this.handlePointerUp);
    this.canvas.addEventListener('pointercancel', this.handlePointerCancel);
    this.canvas.addEventListener('contextmenu', this.handleContextMenu);
  }

  public cancelAim(): void {
    if (this.activePointerId !== null) {
      try {
        if (this.canvas.hasPointerCapture(this.activePointerId)) {
          this.canvas.releasePointerCapture(this.activePointerId);
        }
      } catch {
        // Ignore if pointer already released
      }
    }
    this.activePointerId = null;
    this.engine.clearAim();
  }

  private handleContextMenu = (e: MouseEvent): void => {
    e.preventDefault();
    this.cancelAim();
  };

  private handlePointerDown = (e: PointerEvent): void => {
    this.onUserGesture?.();

    if (e.button === 2) {
      e.preventDefault();
      this.cancelAim();
      return;
    }

    if (e.button !== 0 && e.pointerType === 'mouse') {
      return;
    }

    if (this.engine.getPhase() !== 'AIMING') {
      return;
    }

    if (this.activePointerId !== null) {
      return;
    }

    const worldPos = this.clientToWorld(e.clientX, e.clientY);

    // Clicking/tapping near an unpocketed ball switches selection to it
    const tappedBall = this.engine.physics.findBallAt(
      worldPos,
      BALL_SELECT_RADIUS,
      true,
    );
    if (tappedBall) {
      this.engine.selectBall(tappedBall.id);
    }

    if (!this.engine.getSelectedBall()) {
      return;
    }

    this.activePointerId = e.pointerId;
    this.dragOrigin = worldPos;

    try {
      this.canvas.setPointerCapture(e.pointerId);
    } catch {
      // Ignore synthetic events without active pointer
    }

    this.engine.setAim({
      active: true,
      cancelled: true,
      dragOrigin: { ...worldPos },
      dragCurrent: { ...worldPos },
      direction: { x: 1, y: 0 },
      power: 0,
    });
  };

  private handlePointerMove = (e: PointerEvent): void => {
    if (this.activePointerId !== e.pointerId) return;

    if (this.engine.getPhase() !== 'AIMING') {
      this.cancelAim();
      return;
    }

    const worldPos = this.clientToWorld(e.clientX, e.clientY);
    const pullX = this.dragOrigin.x - worldPos.x;
    const pullY = this.dragOrigin.y - worldPos.y;
    const dist = Math.hypot(pullX, pullY);

    if (dist < MIN_DRAG_PX) {
      this.engine.setAim({
        active: true,
        cancelled: true,
        dragOrigin: { ...this.dragOrigin },
        dragCurrent: { ...worldPos },
        direction: { x: 1, y: 0 },
        power: 0,
      });
      return;
    }

    const clamped = Math.min(MAX_DRAG_PX, dist);
    const power = Math.max(
      0.02,
      Math.min(1, (clamped - MIN_DRAG_PX) / (MAX_DRAG_PX - MIN_DRAG_PX)),
    );

    this.engine.setAim({
      active: true,
      cancelled: false,
      dragOrigin: { ...this.dragOrigin },
      dragCurrent: { ...worldPos },
      direction: { x: pullX / dist, y: pullY / dist },
      power,
    });
  };

  private handlePointerUp = (e: PointerEvent): void => {
    if (this.activePointerId !== e.pointerId) return;

    const aim = this.engine.getAim();
    const shouldFire =
      this.engine.getPhase() === 'AIMING' &&
      aim.active &&
      !aim.cancelled &&
      aim.power > 0;

    const dir = { ...aim.direction };
    const power = aim.power;

    this.cancelAim();

    if (shouldFire) {
      this.engine.fireSelectedBall(dir, power);
    }
  };

  private handlePointerCancel = (e: PointerEvent): void => {
    if (this.activePointerId === e.pointerId) {
      this.cancelAim();
    }
  };

  public destroy(): void {
    this.canvas.removeEventListener('pointerdown', this.handlePointerDown);
    this.canvas.removeEventListener('pointermove', this.handlePointerMove);
    this.canvas.removeEventListener('pointerup', this.handlePointerUp);
    this.canvas.removeEventListener('pointercancel', this.handlePointerCancel);
    this.canvas.removeEventListener('contextmenu', this.handleContextMenu);
  }
}
