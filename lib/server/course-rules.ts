/** What the server needs to know about a course and direction to accept a run. */
import { courseLocked } from "@/game/core/handling";
import { shortestSections } from "@/game/track/check";
import { buildTrack } from "@/game/track/track";
import type { CourseId, DirectionId } from "@/lib/courses";
import { TRACKS } from "@/tracks";

/** Allows for the measurement of the shortest line not being exact. */
const MARGIN = 0.97;

export interface CourseRules {
  /** From the track file. */
  trackRevision: number;
  /** No section can be driven faster than this. */
  minimumSectionMs: number[];
}

const cache = new Map<string, CourseRules>();

/**
 * The minimum times come from the track file, so they follow any layout change:
 * the shortest line through each section, driven at top speed the whole way.
 * Real runs are much slower, so this only rejects impossible times.
 */
export function courseRules(course: CourseId, direction: DirectionId): CourseRules {
  const key = `${course}:${direction}`;
  let rules = cache.get(key);
  if (!rules) {
    const track = buildTrack(TRACKS[course], direction);
    rules = {
      trackRevision: track.revision,
      minimumSectionMs: shortestSections(track).map((metres) =>
        Math.floor((metres / courseLocked(course).maxSpeed) * 1000 * MARGIN),
      ),
    };
    cache.set(key, rules);
  }
  return rules;
}
