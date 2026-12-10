/**
 * What the browser remembers: last choices, personal bests, the handling tune
 * and the player name.
 * The secret key is not here; it is in a cookie that scripts cannot read.
 */
import {
  CARS,
  COURSES,
  DIRECTIONS,
  TIMES_OF_DAY,
  type CarId,
  type CourseId,
  type DirectionId,
  type TimeOfDay,
} from "@/lib/courses";
import { isOneOf, normaliseName } from "@/lib/validation";
import { DEFAULT_SOUND, type SoundSettings } from "@/game/audio/system";
import { QUALITIES, type Quality } from "@/game/render/quality";
import type { CameraMode } from "@/game/render/world";
import { isAllowed, TUNABLE_KEYS, type TunedValues } from "@/game/core/tuning";

export interface Choices {
  car: CarId;
  course: CourseId;
  direction: DirectionId;
  timeOfDay: TimeOfDay;
  camera: CameraMode;
  quality: Quality;
}

export const DEFAULT_CHOICES: Choices = {
  car: "86",
  course: "lake-haruna",
  direction: "forward",
  timeOfDay: "day",
  camera: "rotate",
  quality: "max",
};

export interface Best {
  /** Track revision the time was driven on. */
  revision: number;
  totalMs: number;
  sectionMs: number[];
}

type Backend = Pick<Storage, "getItem" | "setItem" | "removeItem">;

const CHOICES = "touge:choices";
const BESTS = "touge:bests";
const PLAYER = "touge:player";
const PENDING = "touge:pending-name";
const SOUND = "touge:sound";
const TUNING = "touge:tuning";

export function createStorage(backend: () => Backend = () => window.localStorage) {
  // Storage can be blocked or full. The game then just forgets.
  const read = (key: string): string | null => {
    try {
      return backend().getItem(key);
    } catch {
      return null;
    }
  };
  const write = (key: string, value: string | null) => {
    try {
      if (value === null) backend().removeItem(key);
      else backend().setItem(key, value);
    } catch {}
  };
  const readObject = (key: string): Record<string, unknown> => {
    try {
      const value: unknown = JSON.parse(read(key) ?? "{}");
      return typeof value === "object" && value ? (value as Record<string, unknown>) : {};
    } catch {
      return {};
    }
  };

  const loadChoices = (): Choices => {
    const saved = readObject(CHOICES);
    const pick = <T extends string>(values: readonly T[], value: unknown, or: T) =>
      isOneOf(values, value) ? value : or;
    return {
      car: pick(CARS, saved.car, DEFAULT_CHOICES.car),
      course: pick(COURSES, saved.course, DEFAULT_CHOICES.course),
      direction: pick(DIRECTIONS, saved.direction, DEFAULT_CHOICES.direction),
      timeOfDay: pick(TIMES_OF_DAY, saved.timeOfDay, DEFAULT_CHOICES.timeOfDay),
      camera: pick(["rotate", "fixed"], saved.camera, DEFAULT_CHOICES.camera),
      quality: pick(QUALITIES, saved.quality, DEFAULT_CHOICES.quality),
    };
  };

  const loadSound = (): SoundSettings => {
    const { volume, muted } = readObject(SOUND);
    const valid = typeof volume === "number" && volume >= 0 && volume <= 1;
    return {
      volume: valid ? volume : DEFAULT_SOUND.volume,
      muted: typeof muted === "boolean" ? muted : DEFAULT_SOUND.muted,
    };
  };

  /** The player's handling tune; missing or out-of-range values are left out. */
  const loadTuning = (): TunedValues => {
    const saved = readObject(TUNING);
    const values: TunedValues = {};
    for (const key of TUNABLE_KEYS) {
      const value = saved[key];
      if (isAllowed(key, value)) values[key] = value;
    }
    return values;
  };

  /** Null if there is none, or it was set on an older version of the track. */
  const loadBest = (
    course: CourseId,
    direction: DirectionId,
    revision: number,
  ): Best | null => {
    const best = readObject(BESTS)[`${course}:${direction}`] as Best | undefined;
    const valid =
      best?.revision === revision &&
      Number.isFinite(best.totalMs) &&
      Array.isArray(best.sectionMs);
    return valid ? best : null;
  };

  return {
    loadSound,
    saveSound: (settings: SoundSettings) => write(SOUND, JSON.stringify(settings)),
    loadTuning,
    saveTuning: (values: TunedValues) => write(TUNING, JSON.stringify(values)),
    loadChoices,
    saveChoices(changes: Partial<Choices>) {
      write(CHOICES, JSON.stringify({ ...loadChoices(), ...changes }));
    },
    loadBest,
    /** Saves the run if it is the fastest so far, and returns the best before it. */
    recordRun(course: CourseId, direction: DirectionId, run: Best): Best | null {
      const previous = loadBest(course, direction, run.revision);
      if (!previous || run.totalMs < previous.totalMs) {
        write(
          BESTS,
          JSON.stringify({ ...readObject(BESTS), [`${course}:${direction}`]: run }),
        );
      }
      return previous;
    },
    /** The name this browser last had registered. */
    loadPlayerName: () => normaliseName(read(PLAYER)),
    /** A name chosen while offline, still to be claimed. */
    loadPendingName: () => normaliseName(read(PENDING)),
    savePlayerName(name: string) {
      write(PLAYER, name);
      write(PENDING, null);
    },
    savePendingName: (name: string | null) => write(PENDING, name),
  };
}

export type GameStorage = ReturnType<typeof createStorage>;

export const storage = createStorage();
