/**
 * One race run (Time Trial or VS Bot): countdown, timing, sections, rival and finish.
 * Time is counted in physics steps, so frame rate cannot affect it.
 */
import type { BotDifficulty } from "../../lib/courses";
import { botInput } from "../core/bot";
import {
  createCar,
  NO_INPUT,
  stepCar,
  STEPS_PER_SECOND,
  type CarInput,
  type CarState,
} from "../core/car";
import { resolveCarCollision, resolveRails } from "../core/collision";
import type { Handling } from "../core/handling";
import { pointAt, project, type Track } from "../track/track";

export const COUNTDOWN_STEPS = 3 * STEPS_PER_SECOND;
/** How long "GO" stays on screen after the run has started. */
export const GO_STEPS = Math.round(0.8 * STEPS_PER_SECOND);
/** Time allowed for the trailing car to finish once the leader crosses the line. */
export const FINISH_WAIT_STEPS = 5 * STEPS_PER_SECOND;
/** Lateral offset from road centre for side-by-side VS Bot starts, in metres. */
const GRID_OFFSET = 2.0;

export type Phase = "countdown" | "racing" | "finished";

export interface Result {
  sectionMs: number[];
  totalMs: number;
}

export interface VsBotResult {
  outcome: "win" | "lose";
  /** Player total time in ms, or null if DNF. */
  playerMs: number | null;
  /** Bot total time in ms, or null if DNF. */
  botMs: number | null;
}

export interface BotState {
  difficulty: BotDifficulty;
  car: CarState;
  progress: number;
  splits: number[];
  trackIndex: number;
  trackDistance: number;
  finishedSteps: number | null;
  dnf: boolean;
  braking: boolean;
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
  /** Present in VS Bot mode; null in Time Trial. */
  bot: BotState | null;
  /** Step count when the player crossed the finish line (VS Bot). */
  playerFinishedSteps: number | null;
  /** True when the bot finished first and the player timed out after 5 s. */
  playerDnf: boolean;
  /** Remaining steps in the 5-second post-finish window, or null if inactive. */
  finishCountdownSteps: number | null;
  /** Final VS Bot outcome once the race finishes. */
  vsResult: VsBotResult | null;
}

export const stepsToMs = (steps: number) => Math.round((steps * 1000) / STEPS_PER_SECOND);

/** Completed section times. They always add up exactly to the elapsed time. */
export function sectionTimes(splits: number[]): number[] {
  return splits.map((steps, i) => stepsToMs(steps) - stepsToMs(i ? splits[i - 1] : 0));
}

export function getResult(session: Session): Result | null {
  if (session.phase !== "finished" || session.bot) return null;
  return {
    sectionMs: sectionTimes(session.splits),
    totalMs: stepsToMs(session.splits[session.splits.length - 1]),
  };
}

export function getVsBotResult(session: Session): VsBotResult | null {
  if (session.phase !== "finished" || !session.bot) return null;
  return session.vsResult;
}

/** Live race position for the player in VS Bot mode: 1 (1ST) or 2 (2ND). */
export function playerPosition(session: Session): 1 | 2 {
  const { bot } = session;
  if (!bot) return 1;
  if (session.playerFinishedSteps !== null && bot.finishedSteps === null) return 1;
  if (bot.finishedSteps !== null && session.playerFinishedSteps === null) return 2;
  if (session.playerFinishedSteps !== null && bot.finishedSteps !== null) {
    return session.playerFinishedSteps <= bot.finishedSteps ? 1 : 2;
  }
  return session.progress >= bot.progress ? 1 : 2;
}

/** Signed distance gap in metres: positive when player leads, negative when trailing. */
export function rivalGapMetres(session: Session): number {
  if (!session.bot) return 0;
  return session.progress - session.bot.progress;
}

export function createSession(track: Track, botDifficulty?: BotDifficulty): Session {
  const start = pointAt(track, track.startDistance);
  const near = project(track, start.x, start.y);

  if (!botDifficulty) {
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
      bot: null,
      playerFinishedSteps: null,
      playerDnf: false,
      finishCountdownSteps: null,
      vsResult: null,
    };
  }

  // Side-by-side start: player on left lane, bot on right lane.
  const sideX = -Math.sin(start.heading) * GRID_OFFSET;
  const sideY = Math.cos(start.heading) * GRID_OFFSET;
  const playerCar = createCar(start.x - sideX, start.y - sideY, start.heading);
  const botCar = createCar(start.x + sideX, start.y + sideY, start.heading);

  return {
    track,
    car: playerCar,
    phase: "countdown",
    countdownSteps: COUNTDOWN_STEPS,
    raceSteps: 0,
    progress: 0,
    splits: [],
    trackIndex: near.index,
    trackDistance: near.distance,
    wrongWaySteps: 0,
    bot: {
      difficulty: botDifficulty,
      car: botCar,
      progress: 0,
      splits: [],
      trackIndex: near.index,
      trackDistance: near.distance,
      finishedSteps: null,
      dnf: false,
      braking: false,
    },
    playerFinishedSteps: null,
    playerDnf: false,
    finishCountdownSteps: null,
    vsResult: null,
  };
}

function advanceTrackProgress(
  track: Track,
  car: CarState,
  prevIndex: number,
  prevDistance: number,
) {
  const near = project(track, car.x, car.y, prevIndex);
  let moved = near.distance - prevDistance;
  if (track.closed) {
    if (moved > track.length / 2) moved -= track.length;
    if (moved < -track.length / 2) moved += track.length;
  }
  return { index: near.index, distance: near.distance, moved };
}

/** Advance the run by one physics step. Returns the player's impact speed, if any. */
export function stepSession(
  session: Session,
  input: CarInput,
  handling: Handling,
  botHandling: Handling = handling,
): number {
  if (session.phase === "countdown") {
    // Input is locked until GO.
    if (--session.countdownSteps <= 0) session.phase = "racing";
    return 0;
  }

  const { car, track, bot } = session;
  const finished = session.phase === "finished";
  const playerStopped =
    finished || session.playerFinishedSteps !== null || session.playerDnf;
  // After finishing or DNF, the car brakes to a stop by itself.
  const playerAutoBrake = Math.hypot(car.vx, car.vy) > 1;
  stepCar(car, playerStopped ? { ...NO_INPUT, brake: playerAutoBrake } : input, handling);

  let carImpact = 0;
  if (bot) {
    const botStopped = finished || bot.finishedSteps !== null || bot.dnf;
    const botAutoBrake = Math.hypot(bot.car.vx, bot.car.vy) > 1;
    const aiInput = botStopped
      ? { ...NO_INPUT, brake: botAutoBrake }
      : botInput(bot.car, track, bot.trackDistance, botHandling, bot.difficulty);
    bot.braking = !botStopped && aiInput.brake;
    stepCar(bot.car, aiInput, botHandling);

    carImpact = resolveCarCollision(car, bot.car);
  }

  const railImpact = resolveRails(car, track, handling, session.trackIndex);
  const playerMove = advanceTrackProgress(
    track,
    car,
    session.trackIndex,
    session.trackDistance,
  );
  session.trackIndex = playerMove.index;
  session.trackDistance = playerMove.distance;

  let botMove = 0;
  if (bot) {
    resolveRails(bot.car, track, botHandling, bot.trackIndex);
    const nextBot = advanceTrackProgress(
      track,
      bot.car,
      bot.trackIndex,
      bot.trackDistance,
    );
    bot.trackIndex = nextBot.index;
    bot.trackDistance = nextBot.distance;
    botMove = nextBot.moved;
  }

  const impact = Math.max(railImpact, carImpact);
  if (finished) return impact;

  session.raceSteps++;

  // Update player progress while the player is still racing.
  if (session.playerFinishedSteps === null && !session.playerDnf) {
    session.progress += playerMove.moved;
    if (playerMove.moved < -0.05) session.wrongWaySteps++;
    else if (playerMove.moved > 0.05) session.wrongWaySteps = 0;

    if (session.progress >= track.sectionEnds[session.splits.length]) {
      session.splits.push(session.raceSteps);
      if (session.splits.length === track.sectionEnds.length) {
        if (!bot) {
          session.phase = "finished";
          return impact;
        }
        session.playerFinishedSteps = session.raceSteps;
      }
    }
  } else {
    session.wrongWaySteps = 0;
  }

  if (!bot) return impact;

  // Update bot progress while the bot is still racing.
  if (bot.finishedSteps === null && !bot.dnf) {
    bot.progress += botMove;
    if (bot.progress >= track.sectionEnds[bot.splits.length]) {
      bot.splits.push(session.raceSteps);
      if (bot.splits.length === track.sectionEnds.length) {
        bot.finishedSteps = session.raceSteps;
      }
    }
  }

  // Both cars have crossed the finish line.
  if (session.playerFinishedSteps !== null && bot.finishedSteps !== null) {
    const outcome = session.playerFinishedSteps <= bot.finishedSteps ? "win" : "lose";
    session.vsResult = {
      outcome,
      playerMs: stepsToMs(session.playerFinishedSteps),
      botMs: stepsToMs(bot.finishedSteps),
    };
    session.finishCountdownSteps = null;
    session.phase = "finished";
    return impact;
  }

  // One car has finished: start or tick the 5-second finish window.
  if (session.playerFinishedSteps !== null || bot.finishedSteps !== null) {
    if (session.finishCountdownSteps === null) {
      session.finishCountdownSteps = FINISH_WAIT_STEPS;
    } else if (--session.finishCountdownSteps <= 0) {
      if (session.playerFinishedSteps !== null) {
        bot.dnf = true;
        session.vsResult = {
          outcome: "win",
          playerMs: stepsToMs(session.playerFinishedSteps),
          botMs: null,
        };
      } else {
        session.playerDnf = true;
        session.vsResult = {
          outcome: "lose",
          playerMs: null,
          botMs: stepsToMs(bot.finishedSteps!),
        };
      }
      session.phase = "finished";
    }
  }

  return impact;
}
