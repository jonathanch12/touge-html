"use client";

import { useCallback, useState } from "react";
import type { HudInfo } from "@/game/render/hud";
import type { CameraMode } from "@/game/render/world";
import { buildTrack, type Direction, type Track } from "@/game/track/track";
import { LAKE_HARUNA, TEST_LOOP } from "@/tracks";
import RaceView from "./RaceView";

/**
 * Temporary start screen for testing Phases 1 to 3.
 * The real menus and game flow arrive in Phase 6.
 */
const COURSES = [LAKE_HARUNA, TEST_LOOP];

export default function GameApp() {
  const [courseId, setCourseId] = useState(LAKE_HARUNA.id);
  const [direction, setDirection] = useState<Direction>("forward");
  const [cameraMode, setCameraMode] = useState<CameraMode>("rotate");
  const [race, setRace] = useState<{ track: Track; hud: HudInfo } | null>(null);
  const quit = useCallback(() => setRace(null), []);

  const start = () => {
    const data = COURSES.find((course) => course.id === courseId)!;
    setRace({
      track: buildTrack(data, direction),
      hud: {
        // Placeholders until name entry and car select exist.
        playerName: "DRIVER",
        carName: "86",
        courseName: data.name,
        directionLabel: direction === "forward" ? "Clockwise" : "Counter-clockwise",
        timeOfDay: "Day",
      },
    });
  };

  if (race) {
    return (
      <RaceView
        track={race.track}
        hud={race.hud}
        cameraMode={cameraMode}
        onCameraChange={setCameraMode}
        onQuit={quit}
      />
    );
  }

  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-6 p-6">
      <h1 className="text-5xl font-bold text-yellow-400">Touge HTML</h1>
      <p className="text-slate-300">Driving test build</p>

      <Choice
        label="Course"
        value={courseId}
        options={COURSES.map((course) => [course.id, course.name])}
        onChange={setCourseId}
      />
      <Choice
        label="Direction"
        value={direction}
        options={[
          ["forward", "Clockwise"],
          ["reverse", "Counter-clockwise"],
        ]}
        onChange={(value) => setDirection(value as Direction)}
      />
      <Choice
        label="Camera"
        value={cameraMode}
        options={[
          ["rotate", "Rotating"],
          ["fixed", "Fixed"],
        ]}
        onChange={(value) => setCameraMode(value as CameraMode)}
      />

      <button
        className="h-32 w-32 rounded-full bg-yellow-400 text-2xl font-bold text-slate-900 shadow-lg hover:bg-yellow-300"
        onClick={start}
      >
        START
      </button>

      <p className="max-w-md text-center text-sm text-slate-400">
        W / Up accelerate · S / Down brake and reverse · A D / Left Right steer · Space
        handbrake · R restart · Esc pause · C camera
      </p>
      <p className="text-xs text-slate-500">
        Unofficial fan project, not affiliated with any rights holder.
      </p>
    </main>
  );
}

function Choice(props: {
  label: string;
  value: string;
  options: string[][];
  onChange: (value: string) => void;
}) {
  return (
    <fieldset className="flex flex-wrap items-center justify-center gap-2">
      <legend className="sr-only">{props.label}</legend>
      {props.options.map(([value, text]) => (
        <button
          key={value}
          aria-pressed={props.value === value}
          className={`rounded-full border-2 border-yellow-400 px-4 py-1 font-bold ${
            props.value === value ? "bg-yellow-400 text-slate-900" : "text-yellow-300"
          }`}
          onClick={() => props.onChange(value)}
        >
          {text}
        </button>
      ))}
    </fieldset>
  );
}
