/** Turns untrusted request input into typed values, or throws. */
import {
  CARS,
  COURSES,
  DIRECTIONS,
  SECTION_COUNTS,
  TIMES_OF_DAY,
  type CourseId,
  type DirectionId,
} from "@/lib/courses";
import { isOneOf } from "@/lib/validation";
import { ApiError } from "./errors";
import type { Submission } from "./leaderboard";

/** One hour; keeps totals well inside the database's integer range. */
export const MAX_TIME_MS = 3_600_000;
export const MAX_PAGE = 9999;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const isTime = (value: unknown): value is number =>
  Number.isInteger(value) && (value as number) > 0 && (value as number) <= MAX_TIME_MS;

export function parseBoard(params: { course: string; direction: string }) {
  const { course, direction } = params;
  if (!isOneOf(COURSES, course) || !isOneOf(DIRECTIONS, direction)) {
    throw new ApiError("not_found");
  }
  return { course, direction };
}

export function parsePage(value: string | null): number {
  if (value === null) return 1;
  const page = /^[1-9]\d*$/.test(value) ? Number(value) : NaN;
  if (!(page <= MAX_PAGE)) throw new ApiError("invalid_request");
  return page;
}

export function parseRunStart(body: Record<string, unknown>): {
  course: CourseId;
  direction: DirectionId;
  trackRevision: number;
} {
  const { course, direction, trackRevision } = body;
  if (
    !isOneOf(COURSES, course) ||
    !isOneOf(DIRECTIONS, direction) ||
    !Number.isInteger(trackRevision)
  ) {
    throw new ApiError("invalid_request");
  }
  return { course, direction, trackRevision: trackRevision as number };
}

export function parseSubmission(
  course: CourseId,
  body: Record<string, unknown>,
): Submission {
  const { token, car, timeOfDay, sectionTimesMs, totalMs } = body;
  if (
    typeof token !== "string" ||
    !UUID.test(token) ||
    !isOneOf(CARS, car) ||
    !isOneOf(TIMES_OF_DAY, timeOfDay) ||
    !Array.isArray(sectionTimesMs) ||
    sectionTimesMs.length !== SECTION_COUNTS[course] ||
    !sectionTimesMs.every(isTime) ||
    !isTime(totalMs)
  ) {
    throw new ApiError("invalid_request");
  }
  return { token, car, timeOfDay, sectionTimesMs, totalMs };
}
