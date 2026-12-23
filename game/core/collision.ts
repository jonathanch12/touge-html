import { project, type Track } from "../track/track";
import { CAR_LENGTH, CAR_WIDTH, RAIL_PENALTY_STEPS, type CarState } from "./car";
import type { Handling } from "./handling";

/** The car is treated as two circles, one at the front and one at the rear. */
const RADIUS = CAR_WIDTH / 2;
const AXLE = CAR_LENGTH / 2 - RADIUS;
const BOUNCE = 0.25;
const CAR_BOUNCE = 0.35;
/** Slower contact than this is a graze: no immediate speed cut. */
export const IMPACT_SPEED = 1.5;

/**
 * Resolve physical contact between two cars, modelled as front and rear circles.
 * Returns the hardest closing impact speed, or 0 if they did not touch.
 */
export function resolveCarCollision(a: CarState, b: CarState): number {
  const minDist = RADIUS * 2;
  let hardest = 0;

  for (const endA of [AXLE, -AXLE]) {
    const rax = Math.cos(a.heading) * endA;
    const ray = Math.sin(a.heading) * endA;
    for (const endB of [AXLE, -AXLE]) {
      const rbx = Math.cos(b.heading) * endB;
      const rby = Math.sin(b.heading) * endB;
      const dx = b.x + rbx - (a.x + rax);
      const dy = b.y + rby - (a.y + ray);
      const dist = Math.hypot(dx, dy);
      if (dist >= minDist) continue;

      const nx = dist > 1e-6 ? dx / dist : Math.cos(a.heading + Math.PI / 2);
      const ny = dist > 1e-6 ? dy / dist : Math.sin(a.heading + Math.PI / 2);
      const depth = minDist - dist;

      // Push both cars apart equally.
      a.x -= nx * depth * 0.5;
      a.y -= ny * depth * 0.5;
      b.x += nx * depth * 0.5;
      b.y += ny * depth * 0.5;

      // Subtle yaw nudge so side-to-side contact feels physical without wild spin-outs.
      const yawA = ((rax * -ny - ray * -nx) * depth) / (AXLE * AXLE) / 6;
      const yawB = ((rbx * ny - rby * nx) * depth) / (AXLE * AXLE) / 6;
      a.heading += yawA;
      b.heading += yawB;

      const closing = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
      if (closing > 0) {
        const impulse = ((1 + CAR_BOUNCE) * closing) / 2;
        a.vx -= impulse * nx;
        a.vy -= impulse * ny;
        b.vx += impulse * nx;
        b.vy += impulse * ny;
        hardest = Math.max(hardest, closing);
      }
    }
  }

  return hardest;
}

/**
 * Keep the car between the guardrails and apply the penalty.
 * `hint` is the car's current centre line index.
 * Returns the speed of the impact into the rail, or 0 if there was no contact.
 */
export function resolveRails(
  car: CarState,
  track: Track,
  handling: Handling,
  hint: number,
): number {
  const limit = track.width / 2 - RADIUS;
  let hardest = 0;
  let touched = false;

  for (const end of [AXLE, -AXLE]) {
    const rx = Math.cos(car.heading) * end;
    const ry = Math.sin(car.heading) * end;
    const near = project(track, car.x + rx, car.y + ry, hint);
    if (near.offset <= limit) continue;
    touched = true;

    // Normal pointing out of the road.
    const nx = (car.x + rx - near.x) / near.offset;
    const ny = (car.y + ry - near.y) / near.offset;
    const depth = near.offset - limit;
    car.x -= nx * depth;
    car.y -= ny * depth;

    // Turn the car away from the rail so it does not stay wedged.
    car.heading += ((rx * -ny - ry * -nx) * depth) / (AXLE * AXLE) / 2;

    const outward = car.vx * nx + car.vy * ny;
    if (outward > 0) {
      car.vx -= (1 + BOUNCE) * outward * nx;
      car.vy -= (1 + BOUNCE) * outward * ny;
      hardest = Math.max(hardest, outward);
    }
  }

  if (touched) {
    // The speed cut happens once; contact during the penalty only restarts it.
    if (car.penaltySteps === 0 && hardest > IMPACT_SPEED) {
      car.vx *= 1 - handling.railSpeedCut;
      car.vy *= 1 - handling.railSpeedCut;
    }
    car.penaltySteps = RAIL_PENALTY_STEPS;
  }
  return hardest;
}
