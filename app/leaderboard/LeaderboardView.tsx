"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { CAR_INFO, COURSE_INFO, directionLabel, TIME_OF_DAY_LABELS } from "@/lib/catalog";
import { api, type ApiResult, type LeaderboardPage } from "@/lib/client/api";
import {
  COURSES,
  DIRECTIONS,
  isLoopCourse,
  SECTION_COUNTS,
  type CourseId,
  type DirectionId,
} from "@/lib/courses";
import { formatTime } from "@/game/render/format";
import SoundControl, { useSound } from "../components/SoundControl";
import { Choice, LINK, SECONDARY } from "../components/ui";

const DATE: Intl.DateTimeFormatOptions = {
  day: "numeric",
  month: "short",
  year: "numeric",
};

function Records({ course, data }: { course: CourseId; data: LeaderboardPage }) {
  const sectionName = isLoopCourse(course) ? "Lap" : "Section";
  const sections = Array.from({ length: SECTION_COUNTS[course] }, (_, i) => i);

  return (
    <div className="dt-panel w-full overflow-x-auto rounded-2xl">
      <table className="w-full whitespace-nowrap text-sm text-[#222428]">
        <thead className="border-b border-[#222428]/15 bg-[#ECEAE4]/70 text-left font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-[#5A5F6B]">
          <tr>
            <th className="px-3 py-3 sm:px-4">Rank</th>
            <th className="px-3 py-3 sm:px-4">Name</th>
            <th className="px-3 py-3 sm:px-4">Car</th>
            {sections.map((i) => (
              <th key={i} className="px-3 py-3 sm:px-4">
                {sectionName} {i + 1}
              </th>
            ))}
            <th className="px-3 py-3 sm:px-4">Total</th>
            <th className="px-3 py-3 sm:px-4">Time of day</th>
            <th className="px-3 py-3 sm:px-4">Date</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-[#222428]/10">
          {data.records.map((record) => (
            <tr
              key={record.rank}
              className={
                record.isYou
                  ? "bg-[#FF6B00]/14 font-bold text-[#222428]"
                  : "hover:bg-white/60"
              }
            >
              <td className="dt-tabular px-3 py-2.5 font-mono sm:px-4">
                <span
                  className={
                    record.isYou
                      ? "inline-block rounded bg-[#FF6B00] px-1.5 py-0.5 text-xs font-bold text-white"
                      : record.rank <= 3
                        ? "font-bold text-[#FF6B00]"
                        : "text-[#5A5F6B]"
                  }
                >
                  {String(record.rank).padStart(2, "0")}
                </span>
              </td>
              <td className="whitespace-pre px-3 py-2.5 font-semibold sm:px-4">
                {record.name}
                {record.isYou && <span className="sr-only"> (you)</span>}
              </td>
              <td className="px-3 py-2.5 font-mono text-xs text-[#5A5F6B] sm:px-4">
                {CAR_INFO[record.car].name}
              </td>
              {record.sectionTimesMs.map((ms, i) => (
                <td key={i} className="dt-tabular px-3 py-2.5 font-mono text-xs sm:px-4">
                  {formatTime(ms)}
                </td>
              ))}
              <td className="dt-tabular px-3 py-2.5 font-mono font-bold text-[#222428] sm:px-4">
                {formatTime(record.totalMs)}
              </td>
              <td className="px-3 py-2.5 font-mono text-xs text-[#5A5F6B] sm:px-4">
                {TIME_OF_DAY_LABELS[record.timeOfDay]}
              </td>
              <td className="dt-tabular px-3 py-2.5 font-mono text-xs text-[#5A5F6B] sm:px-4">
                {new Date(record.setAt).toLocaleDateString("en-GB", DATE)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default function LeaderboardView() {
  const [course, setCourse] = useState<CourseId>("lake-haruna");
  const [direction, setDirection] = useState<DirectionId>("forward");
  const [page, setPage] = useState(1);
  const [attempt, setAttempt] = useState(0);
  useSound();
  const [answer, setAnswer] = useState<{
    key: string;
    result: ApiResult<LeaderboardPage>;
  } | null>(null);

  const key = `${course}:${direction}:${page}:${attempt}`;

  useEffect(() => {
    let current = true;
    api.leaderboard(course, direction, page).then((result) => {
      if (current) setAnswer({ key, result });
    });
    return () => {
      current = false;
    };
  }, [course, direction, page, key]);

  // an answer for an earlier choice is not shown
  const result = answer?.key === key ? answer.result : null;

  const content = () => {
    if (!result) {
      return (
        <div className="dt-panel flex w-full items-center justify-center rounded-2xl py-12">
          <p
            role="status"
            className="font-mono text-xs font-semibold uppercase tracking-[0.2em] text-[#5A5F6B]"
          >
            Loading…
          </p>
        </div>
      );
    }
    if (!result.ok) {
      return (
        <div className="dt-panel flex w-full flex-col items-center gap-3 rounded-2xl p-8 text-center">
          <p role="alert" className="font-mono text-xs font-medium text-[#E62E2D]">
            {result.message}
          </p>
          <button className={SECONDARY} onClick={() => setAttempt(attempt + 1)}>
            Try again
          </button>
        </div>
      );
    }
    if (result.data.total === 0) {
      return (
        <div className="dt-panel flex w-full items-center justify-center rounded-2xl py-12">
          <p className="font-mono text-xs uppercase tracking-[0.16em] text-[#5A5F6B]">
            No records yet
          </p>
        </div>
      );
    }
    return (
      <>
        <Records course={course} data={result.data} />
        <nav
          aria-label="Pages"
          className="flex flex-wrap items-center justify-center gap-3 pt-1"
        >
          <button
            className={SECONDARY}
            disabled={page <= 1}
            onClick={() => setPage(page - 1)}
          >
            Previous
          </button>
          <span className="dt-tabular font-mono text-xs font-semibold uppercase tracking-[0.14em] text-[#5A5F6B]">
            Page {page} of {result.data.pageCount}
          </span>
          <button
            className={SECONDARY}
            disabled={page >= result.data.pageCount}
            onClick={() => setPage(page + 1)}
          >
            Next
          </button>
        </nav>
      </>
    );
  };

  return (
    <main className="dt-grid-bg min-h-dvh w-full px-4 py-6 sm:px-8 sm:py-10">
      <div className="mx-auto flex w-full max-w-5xl flex-col gap-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link href="/" className={LINK}>
            Back to the home menu
          </Link>
          <SoundControl />
        </div>

        <header className="flex flex-col gap-1.5 border-b border-[#222428]/15 pb-4">
          <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.22em] text-[#5A5F6B]">
            Time Attack // Top 100 Standings
          </p>
          <h1 className="text-3xl font-bold uppercase tracking-[-0.03em] text-[#222428] sm:text-4xl">
            Leaderboard
          </h1>
        </header>

        <section className="dt-panel flex flex-col gap-3 rounded-2xl p-4 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
          <Choice
            label="Course"
            value={course}
            options={COURSES.map((id) => [id, COURSE_INFO[id].name] as const)}
            onChange={(value) => {
              setCourse(value);
              setPage(1);
            }}
          />
          <Choice
            label="Direction"
            value={direction}
            options={DIRECTIONS.map((id) => [id, directionLabel(course, id)] as const)}
            onChange={(value) => {
              setDirection(value);
              setPage(1);
            }}
          />
        </section>

        {content()}
      </div>
    </main>
  );
}
