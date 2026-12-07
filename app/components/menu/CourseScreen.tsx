import { COURSE_INFO, directionLabel, TIME_OF_DAY_LABELS } from "@/lib/catalog";
import type { Choices, GameStorage } from "@/lib/client/storage";
import { COURSES, DIRECTIONS, TIMES_OF_DAY } from "@/lib/courses";
import { formatTime } from "@/game/render/format";
import { TRACKS } from "@/tracks";
import { Choice, LINK, PRIMARY, Screen } from "../ui";

export default function CourseScreen(props: {
  choices: Choices;
  storage: GameStorage;
  onChange: (changes: Partial<Choices>) => void;
  onRace: () => void;
  onBack: () => void;
}) {
  const { course, direction, timeOfDay, camera } = props.choices;
  const track = TRACKS[course];
  const best = track && props.storage.loadBest(course, direction, track.revision);

  return (
    <Screen title="Choose your course">
      <fieldset className="flex w-full max-w-sm flex-col gap-2">
        <legend className="sr-only">Course</legend>
        {COURSES.map((id) => (
          <button
            key={id}
            aria-pressed={course === id}
            disabled={!TRACKS[id]}
            className={`flex justify-between gap-4 rounded-xl border-4 px-4 py-2 font-bold disabled:opacity-50 ${
              course === id ? "border-yellow-400 bg-slate-800" : "border-slate-700"
            }`}
            onClick={() => props.onChange({ course: id })}
          >
            <span>{COURSE_INFO[id].name}</span>
            <span className="text-sm text-slate-300">
              {COURSE_INFO[id].difficulty}
              {!TRACKS[id] && " · Coming soon"}
            </span>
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

      <p className="text-sm text-slate-300">
        Your best: {best ? formatTime(best.totalMs) : "none yet"}
      </p>
      <button className={PRIMARY} disabled={!track} onClick={props.onRace}>
        Race
      </button>
      <button className={LINK} onClick={props.onBack}>
        Back
      </button>
    </Screen>
  );
}
