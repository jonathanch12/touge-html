import { useEffect, useState } from "react";
import {
  BOT_DIFFICULTY_LABELS,
  COURSE_INFO,
  directionLabel,
  GAME_MODE_LABELS,
  TIME_OF_DAY_LABELS,
} from "@/lib/catalog";
import { api } from "@/lib/client/api";
import { bestFor, bestLabels, LOADING, type BestState } from "@/lib/client/bests";
import { useTouchLayout } from "@/lib/client/device";
import type { Choices } from "@/lib/client/storage";
import { BOT_DIFFICULTIES, COURSES, DIRECTIONS, TIMES_OF_DAY } from "@/lib/courses";
import { QUALITIES, QUALITY_LABELS } from "@/game/render/quality";
import { Choice, LINK, PRIMARY, Screen } from "../ui";
import CourseMapPreview from "./CourseMapPreview";

export default function CourseScreen(props: {
  choices: Choices;
  onChange: (changes: Partial<Choices>) => void;
  onRace: () => void;
  onBack: () => void;
}) {
  const { mode, botDifficulty, course, direction, timeOfDay, camera, quality } =
    props.choices;
  const isVsBot = mode === "vs-bot";
  const touch = useTouchLayout() !== "none";
  const board = `${course}:${direction}`;
  const [fetched, setFetched] = useState<{ board: string; best: BestState }>();

  // Asked again for each leaderboard looked at, as the leaderboard page does.
  useEffect(() => {
    if (isVsBot) return;
    let current = true;
    api.bests().then((answer) => {
      if (!current) return;
      const best = bestFor(answer, course, direction);
      setFetched({ board: `${course}:${direction}`, best });
    });
    return () => {
      current = false;
    };
  }, [course, direction, isVsBot]);
  const shown = bestLabels(fetched?.board === board ? fetched.best : LOADING);

  return (
    <Screen
      kicker={`Step 03 // ${GAME_MODE_LABELS[mode]} · Course Setup`}
      title="Choose your course"
      maxWidth="max-w-4xl"
    >
      <div className="grid gap-5 md:grid-cols-[1.05fr_1fr]">
        <div className="flex flex-col gap-3">
          <fieldset className="flex flex-col gap-2">
            <legend className="sr-only">Course</legend>
            {COURSES.map((id, index) => {
              const active = course === id;
              return (
                <button
                  key={id}
                  type="button"
                  aria-pressed={active}
                  className={`dt-snap flex items-center justify-between gap-4 rounded-xl border px-4 py-3 text-left backdrop-blur-md ${
                    active
                      ? "border-[#FF6B00] bg-white/90 shadow-[0_8px_24px_rgba(255,107,0,0.12)] ring-1 ring-[#FF6B00]/50"
                      : "border-[#222428]/15 bg-white/60 hover:border-[#222428]/40 hover:bg-white/80"
                  }`}
                  onClick={() => props.onChange({ course: id })}
                >
                  <span className="flex items-center gap-3">
                    <span
                      className={`dt-tabular font-mono text-xs font-semibold ${
                        active ? "text-[#FF6B00]" : "text-[#8B909C]"
                      }`}
                    >
                      0{index + 1}
                    </span>
                    <span className="font-bold tracking-[-0.01em] text-[#222428]">
                      {COURSE_INFO[id].name}
                    </span>
                  </span>
                  <span className="rounded border border-[#222428]/15 bg-[#ECEAE4] px-2 py-0.5 font-mono text-[11px] font-medium text-[#5A5F6B]">
                    {COURSE_INFO[id].difficulty}
                  </span>
                </button>
              );
            })}
          </fieldset>

          <CourseMapPreview course={course} direction={direction} />
        </div>

        <section className="dt-panel flex flex-col justify-between gap-5 rounded-2xl p-5">
          <div className="flex flex-col gap-4">
            {isVsBot && (
              <div className="flex flex-col gap-1.5">
                <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.2em] text-[#5A5F6B]">
                  Bot difficulty
                </span>
                <Choice
                  label="Bot difficulty"
                  value={botDifficulty}
                  options={BOT_DIFFICULTIES.map(
                    (id) => [id, BOT_DIFFICULTY_LABELS[id]] as const,
                  )}
                  onChange={(value) => props.onChange({ botDifficulty: value })}
                />
              </div>
            )}

            <div className="flex flex-col gap-1.5">
              <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.2em] text-[#5A5F6B]">
                Direction
              </span>
              <Choice
                label="Direction"
                value={direction}
                options={DIRECTIONS.map(
                  (id) => [id, directionLabel(course, id)] as const,
                )}
                onChange={(value) => props.onChange({ direction: value })}
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.2em] text-[#5A5F6B]">
                Time of day
              </span>
              <Choice
                label="Time of day"
                value={timeOfDay}
                options={TIMES_OF_DAY.map((id) => [id, TIME_OF_DAY_LABELS[id]] as const)}
                onChange={(value) => props.onChange({ timeOfDay: value })}
              />
              {timeOfDay === "night" && (
                <p className="font-mono text-[11px] text-[#5A5F6B]">
                  {touch ? "Tap LIGHT" : "Press L"} to switch your lights off and on.
                </p>
              )}
            </div>

            <div className="flex flex-col gap-1.5">
              <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.2em] text-[#5A5F6B]">
                Camera
              </span>
              <Choice
                label="Camera"
                value={camera}
                options={[
                  ["rotate", "Rotating camera"],
                  ["fixed", "Fixed camera"],
                ]}
                onChange={(value) => props.onChange({ camera: value })}
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <span
                className="font-mono text-[10px] font-semibold uppercase tracking-[0.2em] text-[#5A5F6B]"
                aria-hidden="true"
              >
                Graphics
              </span>
              <Choice
                label="Graphics"
                value={quality}
                options={QUALITIES.map((id) => [id, QUALITY_LABELS[id]] as const)}
                onChange={(value) => props.onChange({ quality: value })}
              />
            </div>
          </div>

          {!isVsBot && (
            <div
              className="dt-tabular grid grid-cols-2 gap-3 rounded-xl border border-[#222428]/15 bg-[#ECEAE4]/80 px-4 py-3 font-mono text-xs"
              aria-live="polite"
            >
              <div>
                <p className="text-[10px] uppercase tracking-[0.18em] text-[#5A5F6B]">
                  Your best
                </p>
                <p className="mt-0.5 text-sm font-bold text-[#222428]">{shown.time}</p>
              </div>
              <div>
                <p className="text-[10px] uppercase tracking-[0.18em] text-[#5A5F6B]">
                  Car
                </p>
                <p className="mt-0.5 text-sm font-bold text-[#222428]">{shown.car}</p>
              </div>
            </div>
          )}
        </section>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-4 border-t border-[#222428]/15 pt-4">
        <button className={LINK} onClick={props.onBack}>
          Back
        </button>
        <button className={PRIMARY} onClick={props.onRace}>
          Race
        </button>
      </div>
    </Screen>
  );
}
