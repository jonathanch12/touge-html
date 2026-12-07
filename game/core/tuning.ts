/** Live handling values, edited by the developer tuning panel. */
import { DEFAULT_HANDLING, type Handling } from "./handling";

export const tuning: Handling = { ...DEFAULT_HANDLING };

export function setTuning(key: keyof Handling, value: number) {
  tuning[key] = value;
}

export function resetTuning() {
  Object.assign(tuning, DEFAULT_HANDLING);
}
