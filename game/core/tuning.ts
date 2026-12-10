/**
 * Live handling values, edited by the tuning panel. The player may change every
 * value except the locked ones, which always come from the course.
 */
import type { CourseId } from "../../lib/courses";
import {
  courseLocked,
  DEFAULT_HANDLING,
  HANDLING_RANGES,
  type Handling,
  type TunableKey,
} from "./handling";

export type TunedValues = Partial<Record<TunableKey, number>>;

export const TUNABLE_KEYS = Object.keys(HANDLING_RANGES) as TunableKey[];

export const tuning: Handling = { ...DEFAULT_HANDLING };

/** Prepares the values for a race: the player's tune, then the course's locked values. */
export function prepareTuning(course: CourseId, saved: TunedValues) {
  resetTuning();
  for (const key of TUNABLE_KEYS) {
    const value = saved[key];
    if (value !== undefined && isAllowed(key, value)) tuning[key] = value;
  }
  Object.assign(tuning, courseLocked(course));
}

export function setTuning(key: TunableKey, value: number) {
  if (isAllowed(key, value)) tuning[key] = value;
}

/** Back to the defaults; the locked values are left as they are. */
export function resetTuning() {
  for (const key of TUNABLE_KEYS) tuning[key] = DEFAULT_HANDLING[key];
}

/** The values the player can change, for saving. */
export function tunedValues(): Record<TunableKey, number> {
  return Object.fromEntries(TUNABLE_KEYS.map((key) => [key, tuning[key]])) as Record<
    TunableKey,
    number
  >;
}

export function isAllowed(key: TunableKey, value: unknown): value is number {
  const [min, max] = HANDLING_RANGES[key];
  return (
    typeof value === "number" && Number.isFinite(value) && value >= min && value <= max
  );
}
