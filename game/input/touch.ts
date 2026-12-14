/** On-screen driving buttons: which fingers are holding which control. */
import type { CarInput } from "../core/car";
import { clamp } from "../core/math";

export const CONTROLS = ["left", "right", "up", "down", "drift"] as const;
export type Control = (typeof CONTROLS)[number];

const steers = (control: Control) => control === "left" || control === "right";

/**
 * The control a finger holds after moving: a thumb can slide between left and
 * right without lifting. Anywhere else it keeps what it pressed.
 */
export const slideTo = (current: Control, under: Control | null): Control =>
  under && steers(under) && steers(current) ? under : current;

export function createTouchInput() {
  /** One entry per finger, so lifting one does not release another. */
  const fingers = new Map<number, Control>();
  const down = (control: Control) => [...fingers.values()].includes(control);

  return {
    hold(finger: number, control: Control) {
      fingers.set(finger, control);
    },
    release(finger: number) {
      fingers.delete(finger);
    },
    clear() {
      fingers.clear();
    },
    read(): CarInput {
      return {
        throttle: down("up"),
        brake: down("down"),
        handbrake: down("drift"),
        steer: (down("right") ? 1 : 0) - (down("left") ? 1 : 0),
      };
    },
  };
}

/** Keyboard and touch together, so either can drive. */
export function mergeInput(a: CarInput, b: CarInput): CarInput {
  return {
    throttle: a.throttle || b.throttle,
    brake: a.brake || b.brake,
    handbrake: a.handbrake || b.handbrake,
    steer: clamp(a.steer + b.steer, -1, 1),
  };
}
