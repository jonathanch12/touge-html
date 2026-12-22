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
    <div
      className={`dt-panel inline-flex items-center gap-2.5 rounded-full px-3 py-1.5 text-xs ${className}`}
    >
      <button
        type="button"
        className={`dt-snap w-24 rounded-full border px-2.5 py-1 font-mono text-[11px] font-semibold uppercase tracking-[0.1em] ${
          muted
            ? "border-[#222428]/20 bg-[#ECEAE4] text-[#5A5F6B] hover:border-[#FF6B00] hover:text-[#FF6B00]"
            : "border-[#222428] bg-[#222428] text-[#F6F5F2] hover:border-[#FF6B00] hover:bg-[#FF6B00]"
        }`}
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
        className="w-20 cursor-pointer accent-[#FF6B00] sm:w-24"
      />
    </div>
  );
}
