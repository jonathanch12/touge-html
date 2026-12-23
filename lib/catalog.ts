/** Names and labels shown in menus, the HUD and the leaderboard. */
import {
  isLoopCourse,
  type BotDifficulty,
  type CarId,
  type CourseId,
  type DirectionId,
  type GameMode,
  type TimeOfDay,
} from "./courses";

export const COURSE_INFO: Record<CourseId, { name: string; difficulty: string }> = {
  "lake-haruna": { name: "Lake Haruna", difficulty: "Very Easy" },
  haruna: { name: "Haruna", difficulty: "Easy" },
  asagiri: { name: "Asagiri", difficulty: "Challenging" },
  hazaka: { name: "Hazaka", difficulty: "Extreme" },
  "peak-drome": { name: "Peak Drome", difficulty: "Hard" },
  peninsula: { name: "Peninsula", difficulty: "Moderate" },
};

export function directionLabel(course: CourseId, direction: DirectionId): string {
  if (isLoopCourse(course)) {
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

export const GAME_MODE_LABELS: Record<GameMode, string> = {
  "vs-bot": "VS Bot",
  "time-trial": "Time Trial",
};

export const BOT_DIFFICULTY_LABELS: Record<BotDifficulty, string> = {
  easy: "Easy",
  medium: "Medium",
  hard: "Hard",
};
