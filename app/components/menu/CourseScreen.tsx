import { useEffect, useState } from "react";
import { COURSE_INFO, directionLabel, TIME_OF_DAY_LABELS } from "@/lib/catalog";
import { api } from "@/lib/client/api";
import { bestFor, bestLabels, LOADING, type BestState } from "@/lib/client/bests";
import { useTouchLayout } from "@/lib/client/device";
import type { Choices } from "@/lib/client/storage";
import { COURSES, DIRECTIONS, TIMES_OF_DAY } from "@/lib/courses";
import { QUALITIES, QUALITY_LABELS } from "@/game/render/quality";
import { Choice, LINK, PRIMARY, Screen } from "../ui";

export default function CourseScreen(props: {
  choices: Choices;
  onChange: (changes: Partial<Choices>) => void;
  onRace: () => void;
  onBack: () => void;
}) {
  const { course, direction, timeOfDay, camera, quality } = props.choices;
  const touch = useTouchLayout() !== "none";
  const board = `${course}:${direction}`;
  const [fetched, setFetched] = useState<{ board: string; best: BestState }>();

  // Asked again for each leaderboard looked at, as the leaderboard page does.
  useEffect(() => {
    let current = true;
    api.bests().then((answer) => {
      if (!current) return;
      const best = bestFor(answer, course, direction);
      setFetched({ board: `${course}:${direction}`, best });
    });
    return () => {
      current = false;
    };
  }, [course, direction]);
  const shown = bestLabels(fetched?.board === board ? fetched.best : LOADING);

  return (
    <Screen title="Choose your course">
      <fieldset className="flex w-full max-w-sm flex-col gap-2">
        <legend className="sr-only">Course</legend>
        {COURSES.map((id) => (
          <button
            key={id}
            aria-pressed={course === id}
            className={`flex justify-between gap-4 rounded-xl border-4 px-4 py-2 font-bold ${
              course === id ? "border-yellow-400 bg-slate-800" : "border-slate-700"
            }`}
            onClick={() => props.onChange({ course: id })}
          >
            <span>{COURSE_INFO[id].name}</span>
            <span className="text-sm text-slate-300">{COURSE_INFO[id].difficulty}</span>
          </button>
        ))}
      </fieldset>

      <Choice
        label="Direction"
        value={direction}
        options={DIRECTIONS.map((id) => [id, directionLabel(course, id)] as const)}
        onChange={(value) => props.onChange({ direction: value })}
      />
      <Choice
        label="Time of day"
        value={timeOfDay}
        options={TIMES_OF_DAY.map((id) => [id, TIME_OF_DAY_LABELS[id]] as const)}
        onChange={(value) => props.onChange({ timeOfDay: value })}
      />
      <Choice
        label="Camera"
        value={camera}
        options={[
          ["rotate", "Rotating camera"],
          ["fixed", "Fixed camera"],
        ]}
        onChange={(value) => props.onChange({ camera: value })}
      />
      <div className="flex flex-wrap items-center justify-center gap-2">
        <span className="text-sm text-slate-300" aria-hidden="true">
          Graphics
        </span>
        <Choice
          label="Graphics"
          value={quality}
          options={QUALITIES.map((id) => [id, QUALITY_LABELS[id]] as const)}
          onChange={(value) => props.onChange({ quality: value })}
        />
      </div>
      {timeOfDay === "night" && (
        <p className="text-sm text-slate-400">
          {touch ? "Tap LIGHT" : "Press L"} to switch your lights off and on.
        </p>
      )}

      <div className="text-center text-sm text-slate-300" aria-live="polite">
        <p>Your best: {shown.time}</p>
        <p>Car: {shown.car}</p>
      </div>
      <button className={PRIMARY} onClick={props.onRace}>
        Race
      </button>
      <button className={LINK} onClick={props.onBack}>
        Back
      </button>
    </Screen>
  );
}
