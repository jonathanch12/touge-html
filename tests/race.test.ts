import { describe, expect, it } from "vitest";
import { createCar, NO_INPUT, speedOf, stepCar } from "@/game/core/car";
import { resolveRails } from "@/game/core/collision";
import { courseHandling, DEFAULT_HANDLING as handling } from "@/game/core/handling";
import {
  COUNTDOWN_STEPS,
  createSession,
  getResult,
  sectionTimes,
  stepSession,
  stepsToMs,
} from "@/game/race/session";
import { formatDistance, formatTime } from "@/game/render/format";
import { buildTrack, pointAt, project } from "@/game/track/track";
import { COURSES, DIRECTIONS, SECTION_COUNTS } from "@/lib/courses";
import { courseRules } from "@/lib/server/course-rules";
import { LAKE_HARUNA, TEST_LOOP, TRACKS } from "@/tracks";
import { drive } from "./helpers";

const gas = { ...NO_INPUT, throttle: true };

describe("countdown", () => {
  it("locks input for three seconds without running the timer", () => {
    const session = createSession(buildTrack(LAKE_HARUNA, "forward"));
    for (let i = 0; i < COUNTDOWN_STEPS - 1; i++) stepSession(session, gas, handling);
    expect(session.phase).toBe("countdown");
    expect(speedOf(session.car)).toBe(0);
    stepSession(session, gas, handling);
    expect(session.phase).toBe("racing");
    expect(session.raceSteps).toBe(0);
  });
});

const LONG_LOOPS: readonly string[] = ["peak-drome", "peninsula"];

describe("timing", () => {
  it("keeps section times adding up to the total despite rounding", () => {
    const splits = [2501, 5003, 7507];
    expect(sectionTimes(splits).reduce((a, b) => a + b)).toBe(stepsToMs(7507));
  });

  it("formats times", () => {
    expect(formatTime(83456)).toBe("1:23.456");
    expect(formatTime(5007)).toBe("0:05.007");
  });

  it("shows the distance left in km, cut to one decimal", () => {
    expect(formatDistance(4399)).toBe("4.3 km");
    expect(formatDistance(2149)).toBe("2.1 km");
    expect(formatDistance(3000)).toBe("3.0 km");
    expect(formatDistance(-5)).toBe("0.0 km");
  });

  const runs = COURSES.flatMap((course) =>
    DIRECTIONS.map((direction) => [course, direction] as const),
  );

  it.each(runs)("can be completed: %s %s", (course, direction) => {
    const session = createSession(buildTrack(TRACKS[course], direction));
    const { hits, topSpeed } = drive(session, courseHandling(course));
    const result = getResult(session)!;
    console.log(
      course,
      direction,
      formatTime(result.totalMs),
      result.sectionMs.map(formatTime),
      `hits ${hits}, top ${Math.round(topSpeed * 3.6)} km/h, minimum`,
      courseRules(course, direction).minimumSectionMs.map(formatTime),
    );
    expect(result.sectionMs).toHaveLength(SECTION_COUNTS[course]);
    expect(result.sectionMs.reduce((sum, ms) => sum + ms)).toBe(result.totalMs);
    // the target is one to two minutes, and up to four on the long one-lap loops
    expect(result.totalMs).toBeGreaterThan(60_000);
    expect(result.totalMs).toBeLessThan(LONG_LOOPS.includes(course) ? 240_000 : 150_000);
    courseRules(course, direction).minimumSectionMs.forEach((minimum, i) => {
      expect(result.sectionMs[i]).toBeGreaterThan(minimum);
    });
  });

  it("gives no credit for driving the wrong way over the line", () => {
    const session = createSession(buildTrack(TEST_LOOP, "forward"));
    session.phase = "racing";
    const reverseGear = { ...NO_INPUT, brake: true };
    for (let i = 0; i < 240; i++) stepSession(session, reverseGear, handling);
    expect(session.progress).toBeLessThan(0);
    expect(session.splits).toHaveLength(0);
    expect(session.wrongWaySteps).toBeGreaterThan(60);
  });
});

describe("guardrail", () => {
  const track = buildTrack(TEST_LOOP, "forward");
  const start = pointAt(track, track.startDistance);
  const index = project(track, start.x, start.y).index;

  /** A car at the right-hand rail, moving into it. */
  const crashing = () => {
    const car = createCar(start.x, start.y + 7, start.heading);
    car.vx = 30;
    car.vy = 6;
    return car;
  };

  it("cuts speed once and starts a 500 ms penalty", () => {
    const car = crashing();
    const before = speedOf(car);
    resolveRails(car, track, handling, index);
    expect(speedOf(car)).toBeLessThan(before * (1 - handling.railSpeedCut) + 0.1);
    expect(car.penaltySteps).toBe(30);
  });

  it("restarts the timer without cutting speed again", () => {
    const car = crashing();
    car.penaltySteps = 5;
    resolveRails(car, track, handling, index);
    expect(speedOf(car)).toBeGreaterThan(29);
    expect(car.penaltySteps).toBe(30);
  });

  it("reduces acceleration only while the penalty lasts", () => {
    const gain = (penalty: number) => {
      const car = createCar(0, 0, 0);
      car.penaltySteps = penalty;
      stepCar(car, gas, handling);
      return car.vx;
    };
    expect(gain(30)).toBeCloseTo(gain(0) * handling.railAcceleration, 5);
  });

  it("keeps the car on the road however it is driven", () => {
    const session = createSession(track);
    session.phase = "racing";
    for (let i = 0; i < 3600; i++) {
      const steer = Math.floor(i / 400) % 2 ? 1 : -1;
      stepSession(session, { ...gas, steer, handbrake: i % 200 < 40 }, handling);
      const near = project(track, session.car.x, session.car.y, session.trackIndex);
      expect(near.offset).toBeLessThan(track.width / 2 + 0.5);
    }
  });
});

describe("drifting", () => {
  const slide = (handbrake: boolean) => {
    const car = createCar(0, 0, 0);
    car.vx = 30;
    let most = 0;
    for (let i = 0; i < 60; i++) {
      stepCar(car, { ...gas, steer: 1, handbrake }, handling);
      const moving = Math.atan2(car.vy, car.vx);
      most = Math.max(
        most,
        Math.abs(
          Math.atan2(Math.sin(car.heading - moving), Math.cos(car.heading - moving)),
        ),
      );
    }
    return (most * 180) / Math.PI;
  };

  it("slides much more with the handbrake, without spinning out", () => {
    console.log("slip angle grip", slide(false), "handbrake", slide(true));
    expect(slide(true)).toBeGreaterThan(slide(false) + 10);
    expect(slide(true)).toBeLessThan(75);
  });
});
