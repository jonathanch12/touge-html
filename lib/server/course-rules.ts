/** What the server needs to know about each course to accept a run. */
import type { CourseId } from "@/lib/courses";
import lakeHaruna from "@/tracks/lake-haruna.json";
import { ApiError } from "./errors";

export interface CourseRules {
  /** From the track file. */
  trackRevision: number;
  /** No section can be driven faster than this, in either direction. */
  minimumSectionMs: number;
}

/**
 * Courses without a track file accept no runs until Phase 7 adds them.
 *
 * Lake Haruna: a lap is 1884 m and top speed 52 m/s, so even a perfect line takes
 * about 35 s. Provisional until task 7.8; revisit if handling or the layout changes.
 */
const RULES: Partial<Record<CourseId, CourseRules>> = {
  "lake-haruna": { trackRevision: lakeHaruna.revision, minimumSectionMs: 34_000 },
};

export function courseRules(course: CourseId): CourseRules {
  const rules = RULES[course];
  if (!rules) throw new ApiError("course_unavailable");
  return rules;
}
