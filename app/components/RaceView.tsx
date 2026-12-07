"use client";

import { useEffect, useRef, useState } from "react";
import { DEFAULT_HANDLING } from "@/game/core/handling";
import { tuning } from "@/game/core/tuning";
import { createRace, type Race, type RaceState } from "@/game/engine";
import { formatTime } from "@/game/render/format";
import type { HudInfo } from "@/game/render/hud";
import type { CameraMode } from "@/game/render/world";
import type { Track } from "@/game/track/track";
import TuningPanel from "./TuningPanel";

const DEVELOPMENT = process.env.NODE_ENV !== "production";

interface Props {
  track: Track;
  hud: HudInfo;
  cameraMode: CameraMode;
  onCameraChange: (mode: CameraMode) => void;
  onQuit: () => void;
}

export default function RaceView(props: Props) {
  const { track, hud, cameraMode, onCameraChange, onQuit } = props;
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const raceRef = useRef<Race | null>(null);
  const initialCamera = useRef(cameraMode);
  const [state, setState] = useState<RaceState>({
    phase: "countdown",
    paused: false,
    result: null,
  });

  useEffect(() => {
    const race = createRace({
      canvas: canvasRef.current!,
      track,
      handling: DEVELOPMENT ? tuning : DEFAULT_HANDLING,
      hud,
      cameraMode: initialCamera.current,
      onChange: setState,
      onCameraChange: (mode) => {
        initialCamera.current = mode;
        onCameraChange(mode);
      },
    });
    raceRef.current = race;
    return () => {
      race.destroy();
      raceRef.current = null;
    };
  }, [track, hud, onCameraChange]);

  const button =
    "w-full rounded-full bg-yellow-400 px-6 py-2 font-bold text-slate-900 hover:bg-yellow-300";

  return (
    <main className="relative h-dvh w-full overflow-hidden">
      <canvas ref={canvasRef} className="block h-full w-full" />

      {DEVELOPMENT && <TuningPanel />}

      <p className="pointer-events-none absolute bottom-2 left-1/2 -translate-x-1/2 whitespace-nowrap rounded bg-slate-900/70 px-3 py-1 text-xs">
        R restart · Esc pause · C camera
      </p>

      {state.paused && (
        <Overlay title="Paused">
          <button className={button} onClick={() => raceRef.current?.setPaused(false)}>
            Resume
          </button>
          <button className={button} onClick={() => raceRef.current?.restart()}>
            Restart
          </button>
          <button
            className={button}
            onClick={() =>
              raceRef.current?.setCameraMode(cameraMode === "rotate" ? "fixed" : "rotate")
            }
          >
            Camera: {cameraMode === "rotate" ? "rotating" : "fixed"}
          </button>
          <button className={button} onClick={onQuit}>
            Quit
          </button>
        </Overlay>
      )}

      {state.result && (
        <Overlay title="Finish!">
          <p className="text-center text-4xl font-bold">
            {formatTime(state.result.totalMs)}
          </p>
          <ul>
            {state.result.sectionMs.map((ms, i) => (
              <li key={i} className="flex justify-between">
                <span>
                  {track.closed ? "Lap" : "Section"} {i + 1}
                </span>
                <span>{formatTime(ms)}</span>
              </li>
            ))}
          </ul>
          <button className={button} onClick={() => raceRef.current?.restart()}>
            Retry
          </button>
          <button className={button} onClick={onQuit}>
            Quit
          </button>
        </Overlay>
      )}
    </main>
  );
}

function Overlay({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="absolute inset-0 z-20 flex items-center justify-center bg-slate-950/40">
      <div className="flex w-72 flex-col gap-3 rounded-2xl bg-slate-900/95 p-6">
        <h2 className="text-center text-2xl font-bold text-yellow-400">{title}</h2>
        {children}
      </div>
    </div>
  );
}
