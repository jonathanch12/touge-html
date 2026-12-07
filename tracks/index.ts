import type { TrackData } from "@/game/track/track";
import type { CourseId } from "@/lib/courses";
import asagiri from "./asagiri.json";
import haruna from "./haruna.json";
import hazaka from "./hazaka.json";
import lakeHaruna from "./lake-haruna.json";
import testLoop from "./test-loop.json";

export const LAKE_HARUNA = lakeHaruna as unknown as TrackData;
export const TEST_LOOP = testLoop as unknown as TrackData;

export const TRACKS: Record<CourseId, TrackData> = {
  "lake-haruna": LAKE_HARUNA,
  haruna: haruna as unknown as TrackData,
  asagiri: asagiri as unknown as TrackData,
  hazaka: hazaka as unknown as TrackData,
};
