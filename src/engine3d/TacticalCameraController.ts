import * as THREE from 'three';

const MIN_DISTANCE = 20;
const MAX_DISTANCE = 112;
const MIN_PITCH = 0.42; // ~24 deg
const MAX_PITCH = 1.28; // ~73 deg

export class TacticalCameraController {
  public target = new THREE.Vector3(0, 0, 2);
  public desiredTarget = new THREE.Vector3(0, 0, 2);
  public yaw = 0; // radians around Y
  public desiredYaw = 0;
  public pitch = 0.87; // ~50 deg tactical TDX pitch
  public desiredPitch = 0.87;
  public distance = 68;
  public desiredDistance = 68;

  private keysDown = new Set<string>();
  private draggingMode: 'none' | 'orbit' | 'pan' = 'none';
  private lastPointerX = 0;
  private lastPointerY = 0;
  private pointerDownPos = { x: 0, y: 0 };
  public rightDragMoved = false;

  // Mobile Touch Gesture State
  private touchMode: 'none' | 'pan' | 'pinch' = 'none';
  private lastTouchPos = { x: 0, y: 0 };
  private lastPinchDist = 0;
  private lastPinchAngle = 0;
  private lastPinchMid = { x: 0, y: 0 };

  // Camera Shake (e.g. Generator Overdrive Explosion)
  private shakeIntensity = 0;

  private domElement: HTMLElement;

  constructor(domElement: HTMLElement) {
    this.domElement = domElement;
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    domElement.addEventListener('pointerdown', this.onPointerDown);
    window.addEventListener('pointermove', this.onPointerMove);
    window.addEventListener('pointerup', this.onPointerUp);
    domElement.addEventListener('wheel', this.onWheel, { passive: false });

    domElement.addEventListener('touchstart', this.onTouchStart, { passive: false });
    domElement.addEventListener('touchmove', this.onTouchMove, { passive: false });
    domElement.addEventListener('touchend', this.onTouchEnd);
    domElement.addEventListener('touchcancel', this.onTouchEnd);
  }

  public dispose() {
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    this.domElement.removeEventListener('pointerdown', this.onPointerDown);
    window.removeEventListener('pointermove', this.onPointerMove);
    window.removeEventListener('pointerup', this.onPointerUp);
    this.domElement.removeEventListener('wheel', this.onWheel);

    this.domElement.removeEventListener('touchstart', this.onTouchStart);
    this.domElement.removeEventListener('touchmove', this.onTouchMove);
    this.domElement.removeEventListener('touchend', this.onTouchEnd);
    this.domElement.removeEventListener('touchcancel', this.onTouchEnd);
  }

  public rotateBy(deltaYawRad: number) {
    this.desiredYaw += deltaYawRad;
  }

  public zoomBy(factor: number) {
    this.desiredDistance = THREE.MathUtils.clamp(
      this.desiredDistance * factor,
      MIN_DISTANCE,
      MAX_DISTANCE
    );
  }

  public triggerShake(intensity = 1.4) {
    this.shakeIntensity = Math.max(this.shakeIntensity, intensity);
  }

  private onKeyDown = (e: KeyboardEvent) => {
    const tag = (e.target as HTMLElement | null)?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA') return;
    this.keysDown.add(e.code);
  };

  private onKeyUp = (e: KeyboardEvent) => {
    this.keysDown.delete(e.code);
  };

  private onPointerDown = (e: PointerEvent) => {
    if (e.pointerType === 'touch') return;
    if (e.button === 2) {
      this.draggingMode = 'orbit';
      this.rightDragMoved = false;
    } else if (e.button === 1) {
      e.preventDefault();
      this.draggingMode = 'pan';
    }
    this.lastPointerX = e.clientX;
    this.lastPointerY = e.clientY;
    this.pointerDownPos = { x: e.clientX, y: e.clientY };
  };

  private onPointerMove = (e: PointerEvent) => {
    if (e.pointerType === 'touch' || this.draggingMode === 'none') return;
    const dx = e.clientX - this.lastPointerX;
    const dy = e.clientY - this.lastPointerY;
    this.lastPointerX = e.clientX;
    this.lastPointerY = e.clientY;

    if (this.draggingMode === 'orbit') {
      if (
        Math.hypot(e.clientX - this.pointerDownPos.x, e.clientY - this.pointerDownPos.y) > 5
      ) {
        this.rightDragMoved = true;
      }
      this.desiredYaw -= dx * 0.0075;
      this.desiredPitch = THREE.MathUtils.clamp(
        this.desiredPitch + dy * 0.0055,
        MIN_PITCH,
        MAX_PITCH
      );
    } else if (this.draggingMode === 'pan') {
      const panScale = this.distance * 0.0018;
      this.panByScreenDelta(-dx * panScale, -dy * panScale);
    }
  };

  private onPointerUp = (e: PointerEvent) => {
    if (
      (e.button === 2 && this.draggingMode === 'orbit') ||
      (e.button === 1 && this.draggingMode === 'pan')
    ) {
      this.draggingMode = 'none';
    }
  };

  private onTouchStart = (e: TouchEvent) => {
    if (e.touches.length === 1) {
      this.touchMode = 'pan';
      this.lastTouchPos = { x: e.touches[0].clientX, y: e.touches[0].clientY };
    } else if (e.touches.length >= 2) {
      e.preventDefault();
      this.touchMode = 'pinch';
      const t0 = e.touches[0];
      const t1 = e.touches[1];
      this.lastPinchDist = Math.hypot(t1.clientX - t0.clientX, t1.clientY - t0.clientY);
      this.lastPinchAngle = Math.atan2(t1.clientY - t0.clientY, t1.clientX - t0.clientX);
      this.lastPinchMid = {
        x: (t0.clientX + t1.clientX) / 2,
        y: (t0.clientY + t1.clientY) / 2,
      };
    }
  };

  private onTouchMove = (e: TouchEvent) => {
    if (this.touchMode === 'pan' && e.touches.length === 1) {
      const t = e.touches[0];
      const dx = t.clientX - this.lastTouchPos.x;
      const dy = t.clientY - this.lastTouchPos.y;
      if (Math.hypot(dx, dy) > 2) {
        e.preventDefault();
      }
      this.lastTouchPos = { x: t.clientX, y: t.clientY };
      const panScale = this.distance * 0.0021;
      this.panByScreenDelta(-dx * panScale, -dy * panScale);
    } else if (e.touches.length >= 2) {
      e.preventDefault();
      this.touchMode = 'pinch';
      const t0 = e.touches[0];
      const t1 = e.touches[1];
      const dist = Math.max(10, Math.hypot(t1.clientX - t0.clientX, t1.clientY - t0.clientY));
      const angle = Math.atan2(t1.clientY - t0.clientY, t1.clientX - t0.clientX);
      const mid = {
        x: (t0.clientX + t1.clientX) / 2,
        y: (t0.clientY + t1.clientY) / 2,
      };

      if (this.lastPinchDist > 10) {
        const ratio = this.lastPinchDist / dist;
        this.zoomBy(ratio);
      }
      let dAngle = angle - this.lastPinchAngle;
      while (dAngle > Math.PI) dAngle -= Math.PI * 2;
      while (dAngle < -Math.PI) dAngle += Math.PI * 2;
      this.desiredYaw += dAngle * 1.1;

      const mdx = mid.x - this.lastPinchMid.x;
      const mdy = mid.y - this.lastPinchMid.y;
      const panScale = this.distance * 0.0016;
      this.panByScreenDelta(-mdx * panScale, -mdy * panScale);

      this.lastPinchDist = dist;
      this.lastPinchAngle = angle;
      this.lastPinchMid = mid;
    }
  };

  private onTouchEnd = (e: TouchEvent) => {
    if (e.touches.length === 0) {
      this.touchMode = 'none';
    } else if (e.touches.length === 1) {
      this.touchMode = 'pan';
      this.lastTouchPos = { x: e.touches[0].clientX, y: e.touches[0].clientY };
    }
  };

  private onWheel = (e: WheelEvent) => {
    e.preventDefault();
    const zoomFactor = 1 + Math.sign(e.deltaY) * 0.1;
    this.zoomBy(zoomFactor);
  };

  private panByScreenDelta(rightAmount: number, upAmount: number) {
    const sinY = Math.sin(this.desiredYaw);
    const cosY = Math.cos(this.desiredYaw);
    this.desiredTarget.x += cosY * rightAmount - sinY * upAmount;
    this.desiredTarget.z += -sinY * rightAmount - cosY * upAmount;
    this.clampTarget();
  }

  private clampTarget() {
    this.desiredTarget.x = THREE.MathUtils.clamp(this.desiredTarget.x, -62, 62);
    this.desiredTarget.z = THREE.MathUtils.clamp(this.desiredTarget.z, -38, 38);
  }

  public update(dt: number, camera: THREE.PerspectiveCamera) {
    const safeDt = Math.min(dt, 0.05);

    let moveRight = 0;
    let moveUp = 0;
    if (this.keysDown.has('KeyA') || this.keysDown.has('ArrowLeft')) moveRight -= 1;
    if (this.keysDown.has('KeyD') || this.keysDown.has('ArrowRight')) moveRight += 1;
    if (this.keysDown.has('KeyW') || this.keysDown.has('ArrowUp')) moveUp += 1;
    if (this.keysDown.has('KeyS') || this.keysDown.has('ArrowDown')) moveUp -= 1;

    if (moveRight !== 0 || moveUp !== 0) {
      const len = Math.hypot(moveRight, moveUp);
      const speed = (28 + this.distance * 0.45) * safeDt;
      this.panByScreenDelta((moveRight / len) * speed, (moveUp / len) * speed);
    }

    if (this.keysDown.has('KeyQ')) this.desiredYaw += 1.65 * safeDt;
    if (this.keysDown.has('KeyE')) this.desiredYaw -= 1.65 * safeDt;

    const lambda = 12;
    this.target.x = THREE.MathUtils.damp(this.target.x, this.desiredTarget.x, lambda, safeDt);
    this.target.z = THREE.MathUtils.damp(this.target.z, this.desiredTarget.z, lambda, safeDt);
    this.yaw = THREE.MathUtils.damp(this.yaw, this.desiredYaw, lambda, safeDt);
    this.pitch = THREE.MathUtils.damp(this.pitch, this.desiredPitch, lambda, safeDt);
    this.distance = THREE.MathUtils.damp(this.distance, this.desiredDistance, lambda, safeDt);

    let shakeX = 0;
    let shakeY = 0;
    let shakeZ = 0;
    if (this.shakeIntensity > 0.01) {
      shakeX = (Math.random() - 0.5) * 2 * this.shakeIntensity;
      shakeY = (Math.random() - 0.5) * 1.4 * this.shakeIntensity;
      shakeZ = (Math.random() - 0.5) * 2 * this.shakeIntensity;
      this.shakeIntensity = Math.max(0, this.shakeIntensity - safeDt * 2.2);
    }

    const horizDist = Math.cos(this.pitch) * this.distance;
    const height = Math.sin(this.pitch) * this.distance;
    camera.position.set(
      this.target.x + Math.sin(this.yaw) * horizDist + shakeX,
      height + shakeY,
      this.target.z + Math.cos(this.yaw) * horizDist + shakeZ
    );
    camera.lookAt(this.target.x + shakeX * 0.4, this.target.y, this.target.z + shakeZ * 0.4);
  }
}
