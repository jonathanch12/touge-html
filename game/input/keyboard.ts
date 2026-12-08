import type { CarInput } from "../core/car";

const KEYS = {
  throttle: ["KeyW", "ArrowUp"],
  brake: ["KeyS", "ArrowDown"],
  left: ["KeyA", "ArrowLeft"],
  right: ["KeyD", "ArrowRight"],
  handbrake: ["Space"],
};

const DRIVING_KEYS = new Set(Object.values(KEYS).flat());

export interface KeyboardOptions {
  onRestart: () => void;
  onPause: () => void;
  onCamera: () => void;
  onLights: () => void;
}

export function createKeyboard(options: KeyboardOptions) {
  const held = new Set<string>();
  const down = (codes: string[]) => codes.some((code) => held.has(code));

  const onKeyDown = (event: KeyboardEvent) => {
    // Leave typing and sliders alone, but let Esc resume from the volume slider.
    const { target } = event;
    if (target instanceof HTMLInputElement) {
      if (target.type !== "range" || event.code !== "Escape") return;
    }
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    if (DRIVING_KEYS.has(event.code)) {
      event.preventDefault();
      held.add(event.code);
      return;
    }
    if (event.repeat) return;
    if (event.code === "KeyR") options.onRestart();
    else if (event.code === "Escape") options.onPause();
    else if (event.code === "KeyC") options.onCamera();
    else if (event.code === "KeyL") options.onLights();
  };
  const onKeyUp = (event: KeyboardEvent) => {
    // Stops Space from also "clicking" a focused button.
    if (DRIVING_KEYS.has(event.code)) event.preventDefault();
    held.delete(event.code);
  };
  const clear = () => held.clear();

  window.addEventListener("keydown", onKeyDown);
  window.addEventListener("keyup", onKeyUp);
  window.addEventListener("blur", clear);

  return {
    read(): CarInput {
      return {
        throttle: down(KEYS.throttle),
        brake: down(KEYS.brake),
        handbrake: down(KEYS.handbrake),
        steer: (down(KEYS.right) ? 1 : 0) - (down(KEYS.left) ? 1 : 0),
      };
    },
    clear,
    destroy() {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("blur", clear);
    },
  };
}
