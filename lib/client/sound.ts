/**
 * Connects the game's audio to the page: saved settings, the first click or key
 * press, button sounds and silence while the tab is hidden.
 */
import { playClick } from "@/game/audio/sounds";
import { audio, DEFAULT_SOUND, type SoundSettings } from "@/game/audio/system";
import { storage } from "./storage";

const listeners = new Set<() => void>();
let settings: SoundSettings | null = null;

function load(): SoundSettings {
  if (!settings) {
    settings = storage.loadSound();
    audio.setSettings(settings);
  }
  return settings;
}

export const soundStore = {
  subscribe(listener: () => void) {
    listeners.add(listener);
    return () => void listeners.delete(listener);
  },
  get: load,
  getServer: () => DEFAULT_SOUND,
  set(changes: Partial<SoundSettings>) {
    settings = { ...load(), ...changes };
    storage.saveSound(settings);
    audio.setSettings(settings);
    listeners.forEach((listener) => listener());
  },
};

/** Returns a function that removes the listeners again. */
export function attachSound(): () => void {
  load();
  const unlock = () => audio.unlock();
  const onClick = (event: MouseEvent) => {
    audio.unlock();
    const target = event.target as Element;
    if (target.closest("button, a[href]")) playClick(audio.output());
  };
  const onVisibility = () => (document.hidden ? audio.suspend() : audio.resume());

  // Capture, so the sound starts before the screen changes.
  window.addEventListener("pointerdown", unlock, true);
  window.addEventListener("keydown", unlock, true);
  window.addEventListener("click", onClick, true);
  document.addEventListener("visibilitychange", onVisibility);
  onVisibility();
  return () => {
    window.removeEventListener("pointerdown", unlock, true);
    window.removeEventListener("keydown", unlock, true);
    window.removeEventListener("click", onClick, true);
    document.removeEventListener("visibilitychange", onVisibility);
  };
}
