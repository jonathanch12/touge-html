import { describe, expect, it } from "vitest";
import {
  countdownCue,
  GEAR_COUNT,
  nextGear,
  revs,
  screechLevel,
  VOICES,
} from "@/game/audio/model";
import { createRaceSound } from "@/game/audio/race";
import { createAudio, DEFAULT_SOUND, masterGain } from "@/game/audio/system";
import { createCar, NO_INPUT } from "@/game/core/car";
import { DEFAULT_HANDLING } from "@/game/core/handling";
import { createSession, stepSession } from "@/game/race/session";
import { buildTrack } from "@/game/track/track";
import { createStorage } from "@/lib/client/storage";
import { CARS } from "@/lib/courses";
import { LAKE_HARUNA } from "@/tracks";

const MAX = DEFAULT_HANDLING.maxSpeed;

describe("gears", () => {
  it("shifts up through every gear, dropping the revs each time", () => {
    let gear = 0;
    let previous = 0;
    let drops = 0;
    for (let speed = 0; speed <= MAX; speed += 0.2) {
      gear = nextGear(gear, speed, MAX);
      const now = revs(gear, speed, MAX);
      expect(now).toBeGreaterThan(0);
      expect(now).toBeLessThanOrEqual(1);
      if (now < previous) drops++;
      previous = now;
    }
    expect(gear).toBe(GEAR_COUNT - 1);
    expect(drops).toBe(GEAR_COUNT - 1);
  });

  it("does not flutter just below a shift speed", () => {
    const gear = nextGear(0, MAX * 0.23, MAX);
    expect(gear).toBe(1);
    expect(nextGear(gear, MAX * 0.21, MAX)).toBe(1);
    expect(nextGear(gear, MAX * 0.1, MAX)).toBe(0);
  });
});

describe("car voices", () => {
  it("are different for each car", () => {
    expect(new Set(CARS.map((car) => JSON.stringify(VOICES[car]))).size).toBe(
      CARS.length,
    );
  });
});

describe("tyre screech", () => {
  const moving = (vx: number, vy: number) => ({ ...createCar(0, 0, 0), vx, vy });

  it("is silent when gripping or nearly stopped", () => {
    expect(screechLevel(moving(30, 0))).toBe(0);
    expect(screechLevel(moving(2, 5))).toBe(0);
  });

  it("is louder in a bigger drift", () => {
    const small = screechLevel(moving(30, 4));
    expect(small).toBeGreaterThan(0);
    expect(screechLevel(moving(30, 10))).toBeGreaterThan(small);
    expect(screechLevel(moving(30, 40))).toBeLessThanOrEqual(1);
  });
});

describe("countdown cues", () => {
  it("beeps three times, one second apart, then GO", () => {
    const session = createSession(buildTrack(LAKE_HARUNA, "forward"));
    const cues: [number, string][] = [];
    for (let step = 0; step < 400; step++) {
      stepSession(session, NO_INPUT, DEFAULT_HANDLING);
      const cue = countdownCue(session);
      if (cue) cues.push([step, cue]);
    }
    expect(cues).toEqual([
      [0, "count"],
      [60, "count"],
      [120, "count"],
      [179, "go"],
    ]);
  });
});

describe("audio system", () => {
  it("does nothing before the first click or key press", () => {
    let created = 0;
    const audio = createAudio(() => {
      created++;
      throw new Error("no audio");
    });
    const sound = createRaceSound("86", audio);
    const session = createSession(buildTrack(LAKE_HARUNA, "forward"));
    sound.step(session, NO_INPUT, 10, MAX);
    sound.setPaused(true);
    sound.reset();
    sound.destroy();
    expect(created).toBe(0);
    // A browser without audio stays silent and does not break the game.
    audio.unlock();
    audio.suspend();
    audio.resume();
    expect(audio.output()).toBeNull();
  });

  it("is silent when muted", () => {
    expect(masterGain({ volume: 1, muted: true })).toBe(0);
    expect(masterGain({ volume: 1, muted: false })).toBe(1);
    expect(masterGain({ volume: 0, muted: false })).toBe(0);
  });
});

describe("saved sound settings", () => {
  const items = new Map<string, string>();
  const storage = createStorage(() => ({
    getItem: (key) => items.get(key) ?? null,
    setItem: (key, value) => void items.set(key, value),
    removeItem: (key) => void items.delete(key),
  }));

  it("are remembered, and invalid values are ignored", () => {
    expect(storage.loadSound()).toEqual(DEFAULT_SOUND);
    storage.saveSound({ volume: 0.25, muted: true });
    expect(storage.loadSound()).toEqual({ volume: 0.25, muted: true });
    items.set("touge:sound", '{"volume":7,"muted":"yes"}');
    expect(storage.loadSound()).toEqual(DEFAULT_SOUND);
  });
});
