/**
 * Values shared by the game, the server and the database scripts.
 * The database repeats them in check constraints (db/migrations), so a change here
 * needs a new migration.
 */

export const COURSES = [
  "lake-haruna",
  "haruna",
  "asagiri",
  "hazaka",
  "peak-drome",
  "peninsula",
] as const;
export type CourseId = (typeof COURSES)[number];

/** Courses that are loops. Their sections are laps. */
export const LOOP_COURSES: readonly CourseId[] = [
  "lake-haruna",
  "peak-drome",
  "peninsula",
];
export const isLoopCourse = (course: CourseId) => LOOP_COURSES.includes(course);

/** On a loop, forward is clockwise and reverse is counter-clockwise. */
export const DIRECTIONS = ["forward", "reverse"] as const;
export type DirectionId = (typeof DIRECTIONS)[number];

export const CARS = ["86", "rc7", "rd7", "32bn", "gc"] as const;
export type CarId = (typeof CARS)[number];

export const TIMES_OF_DAY = ["day", "night"] as const;
export type TimeOfDay = (typeof TIMES_OF_DAY)[number];

export const GAME_MODES = ["time-trial", "vs-bot"] as const;
export type GameMode = (typeof GAME_MODES)[number];

export const BOT_DIFFICULTIES = ["easy", "medium", "hard"] as const;
export type BotDifficulty = (typeof BOT_DIFFICULTIES)[number];

export const SECTION_COUNTS: Record<CourseId, number> = {
  "lake-haruna": 2,
  haruna: 3,
  asagiri: 3,
  hazaka: 3,
  "peak-drome": 1,
  peninsula: 1,
};

export const LEADERBOARD_SIZE = 100;
export const PAGE_SIZE = 10;
