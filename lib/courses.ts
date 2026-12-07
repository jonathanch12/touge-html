/**
 * Values shared by the game, the server and the database scripts.
 * The database repeats them in check constraints (db/migrations), so a change here
 * needs a new migration.
 */

export const COURSES = ["lake-haruna", "haruna", "asagiri", "hazaka"] as const;
export type CourseId = (typeof COURSES)[number];

/** On Lake Haruna, forward is clockwise and reverse is counter-clockwise. */
export const DIRECTIONS = ["forward", "reverse"] as const;
export type DirectionId = (typeof DIRECTIONS)[number];

export const CARS = ["86", "rc7", "rd7", "32bn", "gc"] as const;
export type CarId = (typeof CARS)[number];

export const TIMES_OF_DAY = ["day", "night"] as const;
export type TimeOfDay = (typeof TIMES_OF_DAY)[number];

export const SECTION_COUNTS: Record<CourseId, number> = {
  "lake-haruna": 2,
  haruna: 3,
  asagiri: 3,
  hazaka: 3,
};

export const LEADERBOARD_SIZE = 100;
export const PAGE_SIZE = 10;
