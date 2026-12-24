/**
 * Pure-driving AI rival controller.
 * Difficulties differ strictly by driving pace and cornering precision — no
 * rubber-banding or catch-up boost is ever applied.
 */
import { CARS, type BotDifficulty, type CarId } from "../../lib/courses";
import { NO_INPUT, speedOf, type CarInput, type CarState } from "./car";
import type { Handling } from "./handling";
import { pointAt, type Track } from "../track/track";

interface BotProfile {
  /** Share of course top speed the bot aims for on straights. */
  paceFactor: number;
  /** How aggressively upcoming corner curvature reduces target speed. */
  cornerCaution: number;
  /** Minimum target speed through tight hairpins, in m/s. */
  minCornerSpeed: number;
  /** Speed above target before applying brakes, in m/s. */
  brakeMargin: number;
  /** Proportional steering responsiveness. */
  steerGain: number;
  /** Base look-ahead distance in metres. */
  lookAheadBase: number;
  /** Speed multiplier for look-ahead distance. */
  lookAheadSpeed: number;
  /** Lateral apex-hugging factor (0 = centreline, higher = inside line). */
  apexBias: number;
  /** Heading error (radians) above which the bot taps handbrake in fast corners. */
  driftThreshold: number;
}

const PROFILES: Record<BotDifficulty, BotProfile> = {
  easy: {
    paceFactor: 0.8,
    cornerCaution: 36,
    minCornerSpeed: 40,
    brakeMargin: 2.5,
    steerGain: 2.5,
    lookAheadBase: 10,
    lookAheadSpeed: 0.42,
    apexBias: 0,
    driftThreshold: Infinity,
  },
  medium: {
    paceFactor: 0.9,
    cornerCaution: 19,
    minCornerSpeed: 55,
    brakeMargin: 4.5,
    steerGain: 3.8,
    lookAheadBase: 8,
    lookAheadSpeed: 0.46,
    apexBias: 0.65,
    driftThreshold: 0.82,
  },
  hard: {
    paceFactor: 0.8,
    cornerCaution: 38, //19
    minCornerSpeed: 60, //55
    brakeMargin: 8, //4.5
    steerGain: 4, //3.8
    lookAheadBase: 12, //8
    lookAheadSpeed: 0.6, //0.46
    apexBias: 0.38, //0.65
    driftThreshold: 0.99, //0.82
  },
};

const wrap = (angle: number) => Math.atan2(Math.sin(angle), Math.cos(angle));

/** Pick a random rival car from the existing roster. */
export function pickRandomBotCar(rng: () => number = Math.random): CarId {
  const index = Math.floor(Math.max(0, Math.min(0.999999, rng())) * CARS.length);
  return CARS[index];
}

/**
 * Compute pure driving inputs for the bot car based solely on its own pose,
 * speed, and upcoming track geometry.
 */
export function botInput(
  car: CarState,
  track: Track,
  trackDistance: number,
  handling: Handling,
  difficulty: BotDifficulty,
): CarInput {
  const profile = PROFILES[difficulty];
  const speed = speedOf(car);
  const here = pointAt(track, trackDistance);

  // Sample upcoming road angles to judge both near and medium-range corners.
  const nearAhead = pointAt(track, trackDistance + 14 + speed * 0.65);
  const midAhead = pointAt(track, trackDistance + 24 + speed * 1.05);
  const farAhead = pointAt(track, trackDistance + 42 + speed * 1.4);

  const bendNear = wrap(nearAhead.heading - here.heading);
  const bendMid = wrap(midAhead.heading - here.heading);
  const bendFar = wrap(farAhead.heading - nearAhead.heading);
  const maxBend = Math.max(
    Math.abs(bendNear),
    Math.abs(bendMid),
    Math.abs(bendFar) * 0.85,
  );

  // Look-ahead target point, shifted slightly toward the inside apex on higher difficulties.
  const aimDist = trackDistance + profile.lookAheadBase + speed * profile.lookAheadSpeed;
  const aim = pointAt(track, aimDist);
  const maxLane = Math.max(0, track.width / 2 - 2.3);
  const apexOffset =
    Math.max(-1, Math.min(1, bendMid * 1.2)) * maxLane * profile.apexBias;
  const targetX = aim.x - Math.sin(aim.heading) * apexOffset;
  const targetY = aim.y + Math.cos(aim.heading) * apexOffset;

  const error = wrap(Math.atan2(targetY - car.y, targetX - car.x) - car.heading);
  const steer = Math.max(-1, Math.min(1, error * profile.steerGain));

  const maxPace = handling.maxSpeed * profile.paceFactor;
  const targetSpeed = Math.max(
    profile.minCornerSpeed,
    Math.min(maxPace, maxPace - maxBend * profile.cornerCaution),
  );

  // If nearly stopped (e.g. after a hard bump), accelerate cleanly back onto the line.
  if (speed < 4) {
    return {
      ...NO_INPUT,
      throttle: true,
      brake: false,
      handbrake: false,
      steer,
    };
  }

  const brake = speed > targetSpeed + profile.brakeMargin;
  const throttle = !brake && speed < targetSpeed;
  const handbrake = !brake && speed > 22 && Math.abs(error) > profile.driftThreshold;

  return {
    throttle,
    brake,
    handbrake,
    steer,
  };
}
