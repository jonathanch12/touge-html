"use client";

import { useEffect, useRef, useState } from "react";
import { prepareTuning, tuning } from "@/game/core/tuning";
import { createRace, type Race, type RaceState } from "@/game/engine";
import type { Result } from "@/game/race/session";
import type { HudInfo } from "@/game/render/hud";
import { nextQuality, QUALITY_LABELS, type Quality } from "@/game/render/quality";
import type { CameraMode } from "@/game/render/world";
import type { Track } from "@/game/track/track";
import { api } from "@/lib/client/api";
import type { IdentityStore } from "@/lib/client/identity";
import { saveRun, startTicket, type SaveStatus, type Ticket } from "@/lib/client/run";
import type { Best, GameStorage } from "@/lib/client/storage";
import type { CarId, CourseId, DirectionId, TimeOfDay } from "@/lib/courses";
import ResultsPanel from "./ResultsPanel";
import SoundControl from "./SoundControl";
import TuningPanel from "./TuningPanel";
import { Overlay, PRIMARY } from "./ui";

const DEVELOPMENT = process.env.NODE_ENV !== "production";

/** Everything about a race that stays the same from one retry to the next. */
export interface RaceSetup {
  track: Track;
  hud: HudInfo;
  course: CourseId;
  direction: DirectionId;
  car: CarId;
  timeOfDay: TimeOfDay;
}

interface Props {
  setup: RaceSetup;
  identity: IdentityStore;
  storage: GameStorage;
  cameraMode: CameraMode;
  onCameraChange: (mode: CameraMode) => void;
  quality: Quality;
  onQualityChange: (quality: Quality) => void;
  onChangeCourse: () => void;
  onMainMenu: () => void;
  onChooseName: () => void;
  /** Shown over the results, never during a run. */
  afterRace: React.ReactNode;
}

interface Finish {
  result: Result;
  previousBest: Best | null;
  save: SaveStatus;
}

export default function RaceView(props: Props) {
  const { setup, identity, storage, cameraMode, onCameraChange } = props;
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const raceRef = useRef<Race | null>(null);
  const initialCamera = useRef(cameraMode);
  const initialQuality = useRef(props.quality);
  const [state, setState] = useState<RaceState>({
    phase: "countdown",
    paused: false,
    result: null,
  });
  const [finish, setFinish] = useState<Finish | null>(null);
  // the tuning page of the pause menu
  const [tuningOpen, setTuningOpen] = useState(false);

  useEffect(() => {
    const { track, course, direction, car, timeOfDay } = setup;
    const board = { course, direction };
    let ticket: Promise<Ticket>;
    // counts runs, so a slow answer is not shown against a later one
    let run = 0;

    prepareTuning(course, storage.loadTuning());
    const race = createRace({
      canvas: canvasRef.current!,
      track,
      // live, so the tuning panel changes the car at once
      handling: tuning,
      hud: setup.hud,
      car,
      night: timeOfDay === "night",
      cameraMode: initialCamera.current,
      quality: initialQuality.current,
      onChange: (next) => {
        setState(next);
        // pausing again starts on the main pause page
        if (!next.paused) setTuningOpen(false);
      },
      onCameraChange: (mode) => {
        initialCamera.current = mode;
        onCameraChange(mode);
      },
      onRunStart: () => {
        run++;
        setFinish(null);
        ticket = startTicket(api, identity, board, track.revision);
      },
      onFinish: async (result) => {
        const finished = run;
        const previousBest = storage.recordRun(course, direction, {
          revision: track.revision,
          ...result,
        });
        setFinish({ result, previousBest, save: { state: "saving" } });
        // sent even if the player has already moved on
        const save = await saveRun(api, identity, board, await ticket, {
          car,
          timeOfDay,
          ...result,
        });
        if (finished === run) setFinish({ result, previousBest, save });
      },
    });
    raceRef.current = race;
    return () => {
      race.destroy();
      raceRef.current = null;
    };
  }, [setup, identity, storage, onCameraChange]);

  return (
    <main className="relative h-dvh w-full overflow-hidden">
      <canvas ref={canvasRef} className="block h-full w-full" />

      <p className="pointer-events-none absolute bottom-2 left-1/2 -translate-x-1/2 whitespace-nowrap rounded bg-slate-900/70 px-3 py-1 text-xs">
        R restart · Esc pause · C camera
        {setup.timeOfDay === "night" && " · L lights"}
      </p>

      {state.paused && tuningOpen && (
        <Overlay title="Tuning">
          <TuningPanel
            storage={storage}
            copyValues={DEVELOPMENT}
            onBack={() => setTuningOpen(false)}
          />
        </Overlay>
      )}

      {state.paused && !tuningOpen && (
        <Overlay title="Paused">
          <button className={PRIMARY} onClick={() => raceRef.current?.setPaused(false)}>
            Resume
          </button>
          <button className={PRIMARY} onClick={() => raceRef.current?.restart()}>
            Restart
          </button>
          <button
            className={PRIMARY}
            onClick={() =>
              raceRef.current?.setCameraMode(cameraMode === "rotate" ? "fixed" : "rotate")
            }
          >
            Camera: {cameraMode === "rotate" ? "rotating" : "fixed"}
          </button>
          <button
            className={PRIMARY}
            onClick={() => {
              const quality = nextQuality(props.quality);
              initialQuality.current = quality;
              raceRef.current?.setQuality(quality);
              props.onQualityChange(quality);
            }}
          >
            Graphics: {QUALITY_LABELS[props.quality]}
          </button>
          <button className={PRIMARY} onClick={() => setTuningOpen(true)}>
            Tuning
          </button>
          <SoundControl className="justify-center" />
          <button className={PRIMARY} onClick={props.onMainMenu}>
            Quit
          </button>
        </Overlay>
      )}

      {state.result && finish && (
        <>
          <ResultsPanel
            {...finish}
            sectionName={setup.track.closed ? "Lap" : "Section"}
            onRetry={() => raceRef.current?.restart()}
            onChangeCourse={props.onChangeCourse}
            onMainMenu={props.onMainMenu}
            onChooseName={props.onChooseName}
          />
          {props.afterRace}
        </>
      )}
    </main>
  );
}
