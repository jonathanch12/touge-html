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
    <div className="w-full overflow-x-auto">
      <table className="w-full whitespace-nowrap text-sm">
        <thead className="text-left text-slate-400">
          <tr>
            <th className="p-2">Rank</th>
            <th className="p-2">Name</th>
            <th className="p-2">Car</th>
            {sections.map((i) => (
              <th key={i} className="p-2">
                {sectionName} {i + 1}
              </th>
            ))}
            <th className="p-2">Total</th>
            <th className="p-2">Time of day</th>
            <th className="p-2">Date</th>
          </tr>
        </thead>
        <tbody>
          {data.records.map((record) => (
            <tr
              key={record.rank}
              className={
                record.isYou
                  ? "bg-yellow-400 font-bold text-slate-900"
                  : "border-t border-slate-800"
              }
            >
              <td className="p-2">{record.rank}</td>
              <td className="whitespace-pre p-2">
                {record.name}
                {record.isYou && <span className="sr-only"> (you)</span>}
              </td>
              <td className="p-2">{CAR_INFO[record.car].name}</td>
              {record.sectionTimesMs.map((ms, i) => (
                <td key={i} className="p-2 font-mono">
                  {formatTime(ms)}
                </td>
              ))}
              <td className="p-2 font-mono font-bold">{formatTime(record.totalMs)}</td>
              <td className="p-2">{TIME_OF_DAY_LABELS[record.timeOfDay]}</td>
              <td className="p-2">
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
    if (!result) return <p role="status">Loading…</p>;
    if (!result.ok) {
      return (
        <div className="flex flex-col items-center gap-3">
          <p role="alert" className="text-amber-200">
            {result.message}
          </p>
          <button className={SECONDARY} onClick={() => setAttempt(attempt + 1)}>
            Try again
          </button>
        </div>
      );
    }
    if (result.data.total === 0) {
      return <p className="text-slate-300">No records yet</p>;
    }
    return (
      <>
        <Records course={course} data={result.data} />
        <nav aria-label="Pages" className="flex items-center gap-3">
          <button
            className={`${SECONDARY} disabled:opacity-40`}
            disabled={page <= 1}
            onClick={() => setPage(page - 1)}
          >
            Previous
          </button>
          <span>
            Page {page} of {result.data.pageCount}
          </span>
          <button
            className={`${SECONDARY} disabled:opacity-40`}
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
    <main className="mx-auto flex min-h-dvh max-w-4xl flex-col items-center gap-4 p-6">
      <SoundControl className="self-end" />
      <h1 className="text-3xl font-bold text-yellow-400">Leaderboard</h1>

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

      {content()}

      <Link href="/" className={LINK}>
        Back to the home menu
      </Link>
    </main>
  );
}
