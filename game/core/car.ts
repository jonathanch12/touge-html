import type { Handling } from "./handling";
import { clamp } from "./math";

export const STEPS_PER_SECOND = 60;
export const STEP = 1 / STEPS_PER_SECOND;
/** The guardrail penalty lasts 500 ms. */
export const RAIL_PENALTY_STEPS = STEPS_PER_SECOND / 2;

export const CAR_LENGTH = 4.4;
export const CAR_WIDTH = 2;

export interface CarInput {
  throttle: boolean;
  brake: boolean;
  handbrake: boolean;
  /** -1 is left, 1 is right. */
  steer: number;
}

export const NO_INPUT: CarInput = {
  throttle: false,
  brake: false,
  handbrake: false,
  steer: 0,
};

export interface CarState {
  x: number;
  y: number;
  /** Radians; 0 points along +x and positive turns clockwise on screen. */
  heading: number;
  vx: number;
  vy: number;
  steer: number;
  /** 1 is full grip, 0 is fully sliding. */
  traction: number;
  penaltySteps: number;
}

export function createCar(x: number, y: number, heading: number): CarState {
  return {
    x,
    y,
    heading,
    vx: 0,
    vy: 0,
    steer: 0,
    traction: 1,
    penaltySteps: 0,
  };
}

export const speedOf = (car: CarState) => Math.hypot(car.vx, car.vy);

/** Advance the car by one fixed physics step (collisions are handled separately). */
export function stepCar(car: CarState, input: CarInput, handling: Handling): void {
  const accelScale = car.penaltySteps > 0 ? handling.railAcceleration : 1;
  if (car.penaltySteps > 0) car.penaltySteps--;

  car.steer += clamp(
    input.steer - car.steer,
    -handling.steerResponse * STEP,
    handling.steerResponse * STEP,
  );
  car.traction = input.handbrake
    ? 0
    : Math.min(1, car.traction + handling.gripRecovery * STEP);

  let forwardX = Math.cos(car.heading);
  let forwardY = Math.sin(car.heading);
  const forwardSpeed = car.vx * forwardX + car.vy * forwardY;
  const sideSpeed = -car.vx * forwardY + car.vy * forwardX;
  const speed = Math.hypot(forwardSpeed, sideSpeed);

  // Turning. Tyres limit how tightly a gripping car can turn at speed.
  const direction = forwardSpeed < -0.5 ? -1 : 1;
  const rolling = clamp(speed / 7, 0, 1);
  const gripping = car.traction;
  const boost = 1 + (handling.driftTurnBoost - 1) * (1 - gripping);
  const limit = (handling.gripLimit / Math.max(speed, 1)) * boost;
  let yawRate =
    car.steer * Math.min(handling.turnRate * boost, limit) * rolling * direction;

  // Straighten out of slides so drifts stay controllable.
  if (speed > 3 && forwardSpeed > 0) {
    const slip = Math.atan2(sideSpeed, forwardSpeed);
    yawRate += clamp(slip, -1, 1) * handling.selfAlign * (0.4 + 0.6 * gripping);
  }
  car.heading += yawRate * STEP;

  // Re-measure velocity against the new heading.
  forwardX = Math.cos(car.heading);
  forwardY = Math.sin(car.heading);
  let forward = car.vx * forwardX + car.vy * forwardY;
  let side = -car.vx * forwardY + car.vy * forwardX;

  // Tyre grip removes sideways motion, handing part of that speed back.
  const grip =
    handling.handbrakeGrip + (handling.grip - handling.handbrakeGrip) * gripping;
  const gripLimit =
    handling.handbrakeGripLimit +
    (handling.gripLimit - handling.handbrakeGripLimit) * gripping;
  const before = Math.hypot(forward, side);
  side -= clamp(side * grip, -gripLimit, gripLimit) * STEP;
  const after = Math.hypot(forward, side);
  if (after > 0.001) {
    const kept = after + (before - after) * handling.driftSpeedKeep;
    forward *= kept / after;
    side *= kept / after;
  }

  // Pedals.
  if (input.throttle && !input.brake) {
    if (forward < -0.5) {
      forward += handling.braking * STEP;
    } else {
      const headroom = Math.max(0, 1 - (forward / handling.maxSpeed) ** 2);
      forward += handling.acceleration * headroom * accelScale * STEP;
    }
  } else if (input.brake && !input.throttle) {
    if (forward > 0.5) {
      forward = Math.max(0, forward - handling.braking * STEP);
    } else {
      forward = Math.max(
        -handling.maxReverseSpeed,
        forward - handling.reverseAcceleration * accelScale * STEP,
      );
    }
  } else {
    const slow = handling.coastDeceleration * STEP;
    forward = Math.abs(forward) <= slow ? 0 : forward - Math.sign(forward) * slow;
  }

  if (input.handbrake) {
    const slow = handling.handbrakeDeceleration * STEP;
    forward = Math.abs(forward) <= slow ? 0 : forward - Math.sign(forward) * slow;
  }

  car.vx = forward * forwardX - side * forwardY;
  car.vy = forward * forwardY + side * forwardX;
  car.x += car.vx * STEP;
  car.y += car.vy * STEP;
}
