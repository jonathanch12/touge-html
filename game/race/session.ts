/**
 * One time attack run: countdown, timing, sections and finish.
 * Time is counted in physics steps, so frame rate cannot affect it.
 */
import {
  createCar,
  NO_INPUT,
  stepCar,
  STEPS_PER_SECOND,
  type CarInput,
  type CarState,
} from "../core/car";
import { resolveRails } from "../core/collision";
import type { Handling } from "../core/handling";
import { pointAt, project, type Track } from "../track/track";

export const COUNTDOWN_STEPS = 3 * STEPS_PER_SECOND;
/** How long "GO" stays on screen after the run has started. */
export const GO_STEPS = Math.round(0.8 * STEPS_PER_SECOND);

export type Phase = "countdown" | "racing" | "finished";

export interface Result {
  sectionMs: number[];
  totalMs: number;
}

export interface Session {
  track: Track;
  car: CarState;
  phase: Phase;
  countdownSteps: number;
  raceSteps: number;
  /** Metres driven from the start line; goes down when driving the wrong way. */
  progress: number;
  /** Step count at the end of each completed section. */
  splits: number[];
  trackIndex: number;
  trackDistance: number;
  wrongWaySteps: number;
}

export const stepsToMs = (steps: number) => Math.round((steps * 1000) / STEPS_PER_SECOND);

/** Completed section times. They always add up exactly to the elapsed time. */
export function sectionTimes(splits: number[]): number[] {
  return splits.map((steps, i) => stepsToMs(steps) - stepsToMs(i ? splits[i - 1] : 0));
}

export function getResult(session: Session): Result | null {
  if (session.phase !== "finished") return null;
  return {
    sectionMs: sectionTimes(session.splits),
    totalMs: stepsToMs(session.splits[session.splits.length - 1]),
  };
}

export function createSession(track: Track): Session {
  const start = pointAt(track, track.startDistance);
  const near = project(track, start.x, start.y);
  return {
    track,
    car: createCar(start.x, start.y, start.heading),
    phase: "countdown",
    countdownSteps: COUNTDOWN_STEPS,
    raceSteps: 0,
    progress: 0,
    splits: [],
    trackIndex: near.index,
    trackDistance: near.distance,
    wrongWaySteps: 0,
  };
}

/** Advance the run by one physics step. Returns the rail impact speed, if any. */
export function stepSession(
  session: Session,
  input: CarInput,
  handling: Handling,
): number {
  if (session.phase === "countdown") {
    // Input is locked until GO.
    if (--session.countdownSteps <= 0) session.phase = "racing";
    return 0;
  }

  const { car, track } = session;
  const finished = session.phase === "finished";
  // After the finish the car brakes to a stop by itself.
  const braking = Math.hypot(car.vx, car.vy) > 1;
  stepCar(car, finished ? { ...NO_INPUT, brake: braking } : input, handling);
  const impact = resolveRails(car, track, handling, session.trackIndex);

  const near = project(track, car.x, car.y, session.trackIndex);
  let moved = near.distance - session.trackDistance;
  if (track.closed) {
    if (moved > track.length / 2) moved -= track.length;
    if (moved < -track.length / 2) moved += track.length;
  }
  session.trackIndex = near.index;
  session.trackDistance = near.distance;

  if (finished) return impact;

  session.progress += moved;
  session.raceSteps++;

  if (moved < -0.05) session.wrongWaySteps++;
  else if (moved > 0.05) session.wrongWaySteps = 0;

  if (session.progress >= track.sectionEnds[session.splits.length]) {
    session.splits.push(session.raceSteps);
    if (session.splits.length === track.sectionEnds.length) session.phase = "finished";
  }
  return impact;
}
