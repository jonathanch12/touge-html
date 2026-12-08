"use client";

import { useEffect, useSyncExternalStore } from "react";
import { attachSound, soundStore } from "@/lib/client/sound";

/** Sound for a whole page: use it once in each page with buttons or a race. */
export function useSound() {
  useEffect(() => attachSound(), []);
}

/** Mute button and volume slider. */
export default function SoundControl({ className = "" }: { className?: string }) {
  const { volume, muted } = useSyncExternalStore(
    soundStore.subscribe,
    soundStore.get,
    soundStore.getServer,
  );

  return (
    <div className={`flex items-center gap-2 text-sm ${className}`}>
      <button
        type="button"
        className="w-24 rounded-full border-2 border-yellow-400 bg-slate-900/80 py-1 font-bold text-yellow-300"
        onClick={() => soundStore.set({ muted: !muted })}
      >
        Sound: {muted ? "off" : "on"}
      </button>
      <input
        type="range"
        aria-label="Volume"
        min={0}
        max={100}
        step={5}
        value={Math.round(volume * 100)}
        // moving the slider also turns the sound back on
        onChange={(event) =>
          soundStore.set({ volume: Number(event.target.value) / 100, muted: false })
        }
        className="w-24 accent-yellow-400"
      />
    </div>
  );
}
