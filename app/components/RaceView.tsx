"use client";

import { useEffect, useRef, useState } from "react";
import { courseHandling } from "@/game/core/handling";
import { prepareTuning, tuning } from "@/game/core/tuning";
import { createRace, type Race, type RaceState } from "@/game/engine";
import type { Result } from "@/game/race/session";
import type { HudInfo } from "@/game/render/hud";
import { nextQuality, QUALITY_LABELS, type Quality } from "@/game/render/quality";
import type { CameraMode } from "@/game/render/world";
import type { Track } from "@/game/track/track";
import { api } from "@/lib/client/api";
import { bestFor, bestLabels, LOADING, type BestState } from "@/lib/client/bests";
import { useTouchLayout } from "@/lib/client/device";
import type { IdentityStore } from "@/lib/client/identity";
import { saveRun, startTicket, type SaveStatus, type Ticket } from "@/lib/client/run";
import type { GameStorage } from "@/lib/client/storage";
import type {
  BotDifficulty,
  CarId,
  CourseId,
  DirectionId,
  GameMode,
  TimeOfDay,
} from "@/lib/courses";
import ResultsPanel, { VsBotResultsPanel } from "./ResultsPanel";
import SoundControl from "./SoundControl";
import TouchControls from "./TouchControls";
import TuningPanel from "./TuningPanel";
import { Overlay, PRIMARY, SECONDARY } from "./ui";

const DEVELOPMENT = process.env.NODE_ENV !== "production";
/** Figure-8 infinity path reused for the 5-second VS Bot finish wait indicator. */
const INFINITY_PATH =
  "M100 50 C 120 20, 185 10, 185 50 S 120 80, 100 50 C 80 20, 15 10, 15 50 S 80 80, 100 50 Z";

/** Everything about a race that stays the same from one retry to the next. */
export interface RaceSetup {
  track: Track;
  hud: HudInfo;
  mode: GameMode;
  bot: { difficulty: BotDifficulty; car: CarId } | null;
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
    vsResult: null,
    waitingForBot: false,
  });
  const [finish, setFinish] = useState<Finish | null>(null);
  const [best, setBest] = useState<BestState>(LOADING);
  // the tuning page of the pause menu
  const [tuningOpen, setTuningOpen] = useState(false);
  // on-screen buttons, for phones and tablets
  const touchLayout = useTouchLayout();

  useEffect(() => {
    const { track, course, direction, car, timeOfDay } = setup;
    const board = { course, direction };
    let ticket: Promise<Ticket>;
    // counts runs, so a slow answer is not shown against a later one
    let run = 0;
    // likewise for the best time: only the newest answer counts
    let asked = 0;
    const loadBest = async () => {
      const request = ++asked;
      const next = bestFor(await api.bests(), course, direction);
      if (request !== asked) return;
      setBest(next);
      race.setPersonalBest(bestLabels(next).time);
    };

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
      bot: setup.bot
        ? {
            difficulty: setup.bot.difficulty,
            car: setup.bot.car,
            handling: courseHandling(course),
          }
        : undefined,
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
        // VS Bot runs never submit to the database or leaderboards.
        if (setup.mode === "vs-bot") return;
        ticket = startTicket(api, identity, board, track.revision);
        // after the ticket, which claims a name still waiting to be claimed
        void ticket.then(loadBest);
      },
      onFinish: async (result) => {
        if (setup.mode === "vs-bot") return;
        const finished = run;
        setFinish({ result, save: { state: "saving" } });
        // sent even if the player has already moved on
        const save = await saveRun(api, identity, board, await ticket, {
          car,
          timeOfDay,
          ...result,
        });
        void loadBest();
        if (finished === run) setFinish({ result, save });
      },
    });
    raceRef.current = race;
    return () => {
      asked++;
      race.destroy();
      raceRef.current = null;
    };
  }, [setup, identity, storage, onCameraChange]);

  // after the effect above, which creates the race
  useEffect(() => {
    raceRef.current?.setTouch(touchLayout === "landscape");
  }, [touchLayout, setup]);

  // racing is landscape only, so turning the device upright pauses
  const upright = touchLayout === "rotate" && state.phase !== "finished";
  useEffect(() => {
    if (upright && !state.paused) raceRef.current?.setPaused(true);
  }, [upright, state.paused]);

  return (
    <main className="relative h-dvh w-full overflow-hidden">
      <canvas
        ref={canvasRef}
        className={`block h-full w-full ${touchLayout === "none" ? "" : "touch-none select-none"}`}
      />

      {touchLayout === "none" && (
        <p className="dt-panel pointer-events-none absolute bottom-2.5 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full px-3.5 py-1 font-mono text-[11px] font-medium text-[#222428]">
          R restart · Esc pause · C camera
          {setup.timeOfDay === "night" && " · L lights"}
        </p>
      )}

      {touchLayout === "landscape" && !state.paused && state.phase !== "finished" && (
        <TouchControls
          race={raceRef}
          night={setup.timeOfDay === "night"}
          hasBot={Boolean(setup.bot)}
        />
      )}

      {state.waitingForBot && !state.paused && (
        <div
          role="status"
          className="dt-panel pointer-events-none absolute left-1/2 top-1/2 z-20 flex -translate-x-1/2 -translate-y-1/2 flex-col items-center gap-2 rounded-2xl px-6 py-4"
        >
          <svg viewBox="0 0 200 100" className="w-36" aria-hidden="true">
            <path
              d={INFINITY_PATH}
              fill="none"
              stroke="rgba(34, 36, 40, 0.16)"
              strokeWidth="10"
            />
            <path
              d={INFINITY_PATH}
              fill="none"
              stroke="#222428"
              strokeWidth="1.5"
              strokeDasharray="4 4"
            />
            {Array.from({ length: 5 }, (_, i) => (
              <circle
                key={i}
                r={i === 0 ? 6 : 4.5}
                fill={i === 0 ? "#E62E2D" : "#FF6B00"}
                opacity={1 - i * 0.16}
              >
                <animateMotion
                  path={INFINITY_PATH}
                  dur="1.8s"
                  begin={`-${(1.8 - i * 0.08).toFixed(2)}s`}
                  repeatCount="indefinite"
                />
              </circle>
            ))}
          </svg>
          <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.2em] text-[#222428]">
            Waiting for rival…
          </p>
        </div>
      )}

      {state.paused && tuningOpen && (
        <Overlay kicker="Handling Setup" title="Tuning">
          <TuningPanel
            storage={storage}
            copyValues={DEVELOPMENT}
            onBack={() => setTuningOpen(false)}
          />
        </Overlay>
      )}

      {state.paused && !tuningOpen && (
        <Overlay kicker="Session" title="Paused">
          <button className={PRIMARY} onClick={() => raceRef.current?.setPaused(false)}>
            Resume
          </button>
          <button className={SECONDARY} onClick={() => raceRef.current?.restart()}>
            Restart
          </button>
          <button
            className={SECONDARY}
            onClick={() =>
              raceRef.current?.setCameraMode(cameraMode === "rotate" ? "fixed" : "rotate")
            }
          >
            Camera: {cameraMode === "rotate" ? "rotating" : "fixed"}
          </button>
          <button
            className={SECONDARY}
            onClick={() => {
              const quality = nextQuality(props.quality);
              initialQuality.current = quality;
              raceRef.current?.setQuality(quality);
              props.onQualityChange(quality);
            }}
          >
            Graphics: {QUALITY_LABELS[props.quality]}
          </button>
          <button className={SECONDARY} onClick={() => setTuningOpen(true)}>
            Tuning
          </button>
          <SoundControl className="justify-center" />
          <button
            className={`${SECONDARY} hover:border-[#E62E2D] hover:text-[#E62E2D]`}
            onClick={props.onMainMenu}
          >
            Quit
          </button>
        </Overlay>
      )}

      {upright && (
        <div className="dt-grid-bg absolute inset-0 z-30 flex flex-col items-center justify-center bg-[#F6F5F2] p-6 text-center">
          <div className="dt-panel-strong flex max-w-xs flex-col items-center gap-4 rounded-2xl p-6">
            <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.22em] text-[#FF6B00]">
              Orientation
            </p>
            <h2 className="text-2xl font-bold uppercase tracking-[-0.02em] text-[#222428]">
              Rotate your device
            </h2>
            <p className="text-sm text-[#5A5F6B]">Racing is played in landscape.</p>
            <button className={PRIMARY} onClick={props.onMainMenu}>
              Quit
            </button>
          </div>
        </div>
      )}

      {state.result && finish && (
        <>
          <ResultsPanel
            {...finish}
            best={best}
            sectionName={setup.track.closed ? "Lap" : "Section"}
            onRetry={() => raceRef.current?.restart()}
            onChangeCourse={props.onChangeCourse}
            onMainMenu={props.onMainMenu}
            onChooseName={props.onChooseName}
          />
          {props.afterRace}
        </>
      )}

      {state.vsResult && (
        <VsBotResultsPanel
          result={state.vsResult}
          onRetry={() => raceRef.current?.restart()}
          onChangeCourse={props.onChangeCourse}
          onMainMenu={props.onMainMenu}
        />
      )}
    </main>
  );
}
