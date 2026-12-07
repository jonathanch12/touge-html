import type { TrackData } from "@/game/track/track";
import type { CourseId } from "@/lib/courses";
import lakeHaruna from "./lake-haruna.json";
import testLoop from "./test-loop.json";

export const LAKE_HARUNA = lakeHaruna as unknown as TrackData;
export const TEST_LOOP = testLoop as unknown as TrackData;

/** Courses that can be driven. The others are added in Phase 7. */
export const TRACKS: Partial<Record<CourseId, TrackData>> = {
  "lake-haruna": LAKE_HARUNA,
};
