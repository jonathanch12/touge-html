/** Names and labels shown in menus, the HUD and the leaderboard. */
import type { CarId, CourseId, DirectionId, TimeOfDay } from "./courses";

export const COURSE_INFO: Record<CourseId, { name: string; difficulty: string }> = {
  "lake-haruna": { name: "Lake Haruna", difficulty: "Very Easy" },
  haruna: { name: "Haruna", difficulty: "Easy" },
  asagiri: { name: "Asagiri", difficulty: "Challenging" },
  hazaka: { name: "Hazaka", difficulty: "Extreme" },
};

export function directionLabel(course: CourseId, direction: DirectionId): string {
  if (course === "lake-haruna") {
    return direction === "forward" ? "Clockwise" : "Counter-clockwise";
  }
  return direction === "forward" ? "Forward" : "Reverse";
}

/** The artwork is in game/render/cars.ts. */
export const CAR_INFO: Record<CarId, { name: string }> = {
  "86": { name: "86" },
  rc7: { name: "RC7" },
  rd7: { name: "RD7" },
  "32bn": { name: "32 BN" },
  gc: { name: "GC" },
};

export const TIME_OF_DAY_LABELS: Record<TimeOfDay, "Day" | "Night"> = {
  day: "Day",
  night: "Night",
};
