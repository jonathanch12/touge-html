import { describe, expect, it } from "vitest";
import { botInput, pickRandomBotCar } from "@/game/core/bot";
import { createCar, NO_INPUT, speedOf } from "@/game/core/car";
import { resolveCarCollision } from "@/game/core/collision";
import { courseHandling, DEFAULT_HANDLING } from "@/game/core/handling";
import {
  COUNTDOWN_STEPS,
  createSession,
  FINISH_WAIT_STEPS,
  getVsBotResult,
  playerPosition,
  rivalGapMetres,
  stepSession,
} from "@/game/race/session";
import { buildTrack } from "@/game/track/track";
import { CARS, type BotDifficulty } from "@/lib/courses";
import { LAKE_HARUNA, TRACKS } from "@/tracks";
import { autopilot } from "./helpers";

function runBotSolo(
  track: ReturnType<typeof buildTrack>,
  difficulty: BotDifficulty,
  handling = DEFAULT_HANDLING,
  maxSeconds = 240,
) {
  const session = createSession(track, difficulty);
  // Keep the player parked at the start so the bot drives completely solo.
  for (let i = 0; i < maxSeconds * 60 && session.bot!.finishedSteps === null; i++) {
    stepSession(session, NO_INPUT, handling, handling);
  }
  return session;
}

describe("bot rival AI", () => {
  it("picks a valid random car from the roster", () => {
    expect(CARS).toContain(pickRandomBotCar(() => 0));
    expect(CARS).toContain(pickRandomBotCar(() => 0.5));
    expect(CARS).toContain(pickRandomBotCar(() => 0.99));
  });

  it("finishes Lake Haruna across all difficulties with Easy < Medium < Hard pace", () => {
    const track = buildTrack(LAKE_HARUNA, "forward");
    const handling = courseHandling("lake-haruna");
    const easy = runBotSolo(track, "easy", handling);
    const medium = runBotSolo(track, "medium", handling);
    const hard = runBotSolo(track, "hard", handling);

    expect(easy.bot!.finishedSteps).not.toBeNull();
    expect(medium.bot!.finishedSteps).not.toBeNull();
    expect(hard.bot!.finishedSteps).not.toBeNull();
    expect(hard.bot!.finishedSteps!).toBeLessThan(medium.bot!.finishedSteps!);
    expect(medium.bot!.finishedSteps!).toBeLessThan(easy.bot!.finishedSteps!);
  });

  it("finishes Haruna and Hazaka point-to-point cleanly on Hard", () => {
    for (const id of ["haruna", "hazaka"] as const) {
      const track = buildTrack(TRACKS[id], "forward");
      const handling = courseHandling(id);
      const hard = runBotSolo(track, "hard", handling);
      expect(hard.bot!.finishedSteps).not.toBeNull();
    }
  });

  it("uses pure driving logic with zero rubber-banding", () => {
    const track = buildTrack(LAKE_HARUNA, "forward");
    const handling = courseHandling("lake-haruna");
    const car = createCar(track.xs[10], track.ys[10], 0);
    car.vx = 30;
    // botInput takes only the bot's own state and track, never the player's progress.
    const a = botInput(car, track, 50, handling, "medium");
    const b = botInput(car, track, 50, handling, "medium");
    expect(a).toEqual(b);
  });
});

describe("car-to-car collision", () => {
  it("separates overlapping cars and exchanges momentum", () => {
    const a = createCar(0, 0, 0);
    const b = createCar(0, 1.4, 0); // closer than CAR_WIDTH (1.9 m)
    a.vy = 5;
    b.vy = -5;
    const impact = resolveCarCollision(a, b);
    expect(impact).toBeGreaterThan(0);
    expect(b.y - a.y).toBeGreaterThan(1.4);
    expect(a.vy).toBeLessThan(5);
    expect(b.vy).toBeGreaterThan(-5);
  });

  it("starts player and bot side by side with no initial overlap", () => {
    const track = buildTrack(LAKE_HARUNA, "forward");
    const session = createSession(track, "medium");
    const dist = Math.hypot(
      session.car.x - session.bot!.car.x,
      session.car.y - session.bot!.car.y,
    );
    expect(dist).toBeGreaterThan(3.5);
    expect(resolveCarCollision(session.car, session.bot!.car)).toBe(0);
  });
});

describe("VS Bot 5-second finish window & DNF", () => {
  it("marks the player DNF and stops the player car 5 seconds after bot finishes first", () => {
    const track = buildTrack(LAKE_HARUNA, "forward");
    const handling = courseHandling("lake-haruna");
    const session = createSession(track, "hard");
    // Advance countdown + let bot finish while player stays parked.
    for (let i = 0; i < COUNTDOWN_STEPS + 200 * 60 && session.phase !== "finished"; i++) {
      stepSession(session, NO_INPUT, handling, handling);
    }
    expect(session.phase).toBe("finished");
    expect(session.playerDnf).toBe(true);
    const result = getVsBotResult(session)!;
    expect(result.outcome).toBe("lose");
    expect(result.playerMs).toBeNull();
    expect(result.botMs).toBeGreaterThan(0);
    expect(playerPosition(session)).toBe(2);
    expect(rivalGapMetres(session)).toBeLessThan(0);
  });

  it("waits 5 seconds when player finishes first and marks bot DNF if it does not finish", () => {
    const track = buildTrack(LAKE_HARUNA, "forward");
    const handling = courseHandling("lake-haruna");
    const session = createSession(track, "easy");
    // Drive the player with autopilot until the player crosses the finish line.
    for (
      let i = 0;
      i < COUNTDOWN_STEPS + 200 * 60 && session.playerFinishedSteps === null;
      i++
    ) {
      stepSession(session, autopilot(session, handling), handling, handling);
    }
    expect(session.playerFinishedSteps).not.toBeNull();
    expect(session.phase).toBe("racing");
    expect(session.finishCountdownSteps).toBe(FINISH_WAIT_STEPS);
    expect(playerPosition(session)).toBe(1);
    expect(rivalGapMetres(session)).toBeGreaterThan(0);

    // Step through the 5-second waiting window.
    for (let i = 0; i < FINISH_WAIT_STEPS; i++) {
      stepSession(session, NO_INPUT, handling, handling);
    }
    expect(session.phase).toBe("finished");
    const result = getVsBotResult(session)!;
    expect(result.outcome).toBe("win");
    expect(result.playerMs).toBeGreaterThan(0);
    expect(result.botMs).toBeNull();
    expect(session.bot!.dnf).toBe(true);

    // After finish, both cars brake smoothly toward a stop.
    for (let i = 0; i < 300; i++) stepSession(session, NO_INPUT, handling, handling);
    expect(speedOf(session.car)).toBeLessThan(1.5);
    expect(speedOf(session.bot!.car)).toBeLessThan(1.5);
  });
});
