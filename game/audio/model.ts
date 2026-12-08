/**
 * What the race should sound like: car voices, gears, tyres and countdown cues.
 * Plain calculations with no audio objects. They read the car and never change it.
 */
import type { CarId } from "../../lib/courses";
import { speedOf, STEPS_PER_SECOND, type CarState } from "../core/car";
import { clamp } from "../core/math";
import type { Session } from "../race/session";
import { isSliding } from "../render/effects";

export interface Voice {
  /** Engine note in Hz when idling and at the top of a gear. */
  idleHz: number;
  redlineHz: number;
  /** Oscillators mixed into the note: shape, multiple of the note and level. */
  layers: readonly (readonly [OscillatorType, number, number])[];
  /** Low-pass cutoff in Hz when idling and at the top of a gear. */
  muffle: readonly [number, number];
  /** Uneven pulsing, 0 to 1. Strongest in the boxer engine. */
  burble: number;
  /** Level of the turbo whistle; 0 for none. */
  turbo: number;
}

export const VOICES: Record<CarId, Voice> = {
  // Four cylinders, no turbo: raspy and eager to rev.
  "86": {
    idleHz: 38,
    redlineHz: 220,
    layers: [
      ["sawtooth", 1, 0.6],
      ["square", 0.5, 0.3],
      ["sawtooth", 2, 0.18],
    ],
    muffle: [500, 2600],
    burble: 0.15,
    turbo: 0,
  },
  // Rotary: high, even buzz.
  rc7: {
    idleHz: 46,
    redlineHz: 265,
    layers: [
      ["sawtooth", 1, 0.55],
      ["sawtooth", 1.5, 0.28],
      ["square", 2, 0.12],
    ],
    muffle: [700, 3200],
    burble: 0.08,
    turbo: 0.35,
  },
  // Newer rotary: smoother, with more turbo.
  rd7: {
    idleHz: 44,
    redlineHz: 250,
    layers: [
      ["sawtooth", 1, 0.6],
      ["triangle", 2, 0.3],
      ["sawtooth", 1.5, 0.16],
    ],
    muffle: [600, 2900],
    burble: 0.05,
    turbo: 0.7,
  },
  // Straight six: deeper and smooth.
  "32bn": {
    idleHz: 34,
    redlineHz: 190,
    layers: [
      ["sawtooth", 1, 0.5],
      ["triangle", 1.5, 0.4],
      ["square", 0.5, 0.22],
    ],
    muffle: [450, 2200],
    burble: 0.03,
    turbo: 0.55,
  },
  // Boxer four: low, lumpy burble.
  gc: {
    idleHz: 30,
    redlineHz: 175,
    layers: [
      ["square", 1, 0.4],
      ["sawtooth", 0.5, 0.45],
      ["sawtooth", 1.5, 0.2],
    ],
    muffle: [380, 1900],
    burble: 0.5,
    turbo: 0.4,
  },
};

/** Top of each simulated gear, as a share of top speed. */
const GEARS = [0.22, 0.38, 0.56, 0.76, 1.05];
export const GEAR_COUNT = GEARS.length;
/** Shift down only well below the shift-up speed, so the gear does not flutter. */
const DOWNSHIFT = 0.85;
const IDLE_REVS = 0.08;

/** The gear (from 0) for this speed, given the gear in use. */
export function nextGear(gear: number, speed: number, maxSpeed: number): number {
  const share = speed / maxSpeed;
  while (gear < GEARS.length - 1 && share > GEARS[gear]) gear++;
  while (gear > 0 && share < GEARS[gear - 1] * DOWNSHIFT) gear--;
  return gear;
}

/** Engine revs from 0 (stopped) to 1 (top of the gear). */
export function revs(gear: number, speed: number, maxSpeed: number): number {
  return clamp(speed / (GEARS[gear] * maxSpeed), IDLE_REVS, 1);
}

/** Loudness of the tyre screech, 0 to 1. Silent unless the car is drifting. */
export function screechLevel(car: CarState): number {
  if (!isSliding(car)) return 0;
  const side = -car.vx * Math.sin(car.heading) + car.vy * Math.cos(car.heading);
  return clamp(0.35 + Math.abs(side) / 16, 0, 1) * clamp(speedOf(car) / 20, 0.4, 1);
}

/** The countdown sound due after a physics step: one per number, then GO. */
export function countdownCue(session: Session): "count" | "go" | null {
  if (session.phase === "countdown") {
    // The first step of each second, as the number appears.
    return (session.countdownSteps + 1) % STEPS_PER_SECOND === 0 ? "count" : null;
  }
  const justStarted = session.phase === "racing" && session.raceSteps === 0;
  return justStarted ? "go" : null;
}
