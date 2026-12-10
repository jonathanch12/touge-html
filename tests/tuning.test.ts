import { beforeEach, describe, expect, it } from "vitest";
import { createCar, NO_INPUT, speedOf, stepCar } from "@/game/core/car";
import {
  courseHandling,
  courseLocked,
  DEFAULT_HANDLING,
  HANDLING_RANGES,
  LOCKED_HANDLING,
  type Handling,
} from "@/game/core/handling";
import { prepareTuning, setTuning, TUNABLE_KEYS, tuning } from "@/game/core/tuning";
import { createStorage } from "@/lib/client/storage";
import { COURSES, type CourseId } from "@/lib/courses";

const FAST: readonly CourseId[] = ["peak-drome", "peninsula"];
const kmh = (metresPerSecond: number) => metresPerSecond * 3.6;

/** Top speed after holding the throttle in a straight line. */
function topSpeed(handling: Handling, seconds: number) {
  const car = createCar(0, 0, 0);
  for (let i = 0; i < seconds * 60; i++) {
    stepCar(car, { ...NO_INPUT, throttle: true }, handling);
  }
  return kmh(speedOf(car));
}

describe("top speed", () => {
  it.each(COURSES)("%s", (course) => {
    const handling = courseHandling(course);
    expect(handling.acceleration).toBe(DEFAULT_HANDLING.acceleration);
    if (FAST.includes(course)) {
      // about 200 km/h on a long straight, and never above 210
      expect(kmh(handling.maxSpeed)).toBeLessThanOrEqual(210);
      expect(topSpeed(handling, 30)).toBeGreaterThan(195);
    } else {
      expect(handling.maxSpeed).toBe(DEFAULT_HANDLING.maxSpeed);
      expect(topSpeed(handling, 30)).toBeLessThan(190);
    }
  });

  it("cannot be raised by any tune", () => {
    const loosest = { ...courseHandling("peninsula") };
    for (const key of TUNABLE_KEYS) {
      const [min, max] = HANDLING_RANGES[key];
      // the extremes that keep the most speed
      loosest[key] = key === "coastDeceleration" || key === "railSpeedCut" ? min : max;
    }
    expect(topSpeed(loosest, 120)).toBeLessThanOrEqual(kmh(loosest.maxSpeed));
  });
});

describe("player tuning", () => {
  beforeEach(() => prepareTuning("lake-haruna", {}));

  it("offers every value except top speed and acceleration", () => {
    for (const key of LOCKED_HANDLING) expect(TUNABLE_KEYS).not.toContain(key);
    expect(TUNABLE_KEYS.length + LOCKED_HANDLING.length).toBe(
      Object.keys(DEFAULT_HANDLING).length,
    );
  });

  it("applies the saved tune and the course's locked values", () => {
    const saved = { grip: 14, maxSpeed: 80, acceleration: 40 } as Record<string, number>;
    prepareTuning("peak-drome", saved);
    expect(tuning.grip).toBe(14);
    expect(tuning.maxSpeed).toBe(courseLocked("peak-drome").maxSpeed);
    expect(tuning.acceleration).toBe(DEFAULT_HANDLING.acceleration);
  });

  it("ignores values outside the slider ranges", () => {
    prepareTuning("haruna", { braking: 999 });
    expect(tuning.braking).toBe(DEFAULT_HANDLING.braking);
    setTuning("turnRate", -1);
    expect(tuning.turnRate).toBe(DEFAULT_HANDLING.turnRate);
  });

  it("is remembered by the browser, without locked or invalid values", () => {
    const items = new Map<string, string>();
    const storage = createStorage(() => ({
      getItem: (key) => items.get(key) ?? null,
      setItem: (key, value) => void items.set(key, value),
      removeItem: (key) => void items.delete(key),
    }));
    expect(storage.loadTuning()).toEqual({});
    items.set(
      "touge:tuning",
      JSON.stringify({ grip: 12, maxSpeed: 80, braking: "fast", selfAlign: 99 }),
    );
    expect(storage.loadTuning()).toEqual({ grip: 12 });
    storage.saveTuning({ steerResponse: 20 });
    expect(storage.loadTuning()).toEqual({ steerResponse: 20 });
  });
});
