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

/** Colours are placeholders until each car has its own artwork. */
export const CAR_INFO: Record<CarId, { name: string; color: string }> = {
  "86": { name: "86", color: "#f4f6fa" },
  rc7: { name: "RC7", color: "#ff5a4d" },
  rd7: { name: "RD7", color: "#ffd23f" },
  "32bn": { name: "32 BN", color: "#8f9bb3" },
  gc: { name: "GC", color: "#3d7bff" },
};

export const TIME_OF_DAY_LABELS: Record<TimeOfDay, "Day" | "Night"> = {
  day: "Day",
  night: "Night",
};
