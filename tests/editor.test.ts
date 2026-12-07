import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { trackProblems } from "@/game/track/check";
import {
  formatTrack,
  insertPoint,
  parseTrack,
  placeLines,
  previewTrack,
  setClosed,
} from "@/game/track/edit";
import { COURSES } from "@/lib/courses";
import { TRACKS } from "@/tracks";

describe("track editor", () => {
  it.each(COURSES)("exports %s exactly as its file is written", (course) => {
    const file = readFileSync(
      new URL(`../tracks/${course}.json`, import.meta.url),
      "utf8",
    );
    expect(formatTrack(TRACKS[course])).toBe(file.replaceAll("\r\n", "\n"));
    expect(parseTrack(file)).toEqual(TRACKS[course]);
  });

  it("refuses text that is not a track", () => {
    expect(() => parseTrack("nonsense")).toThrow();
    expect(() => parseTrack("{}")).toThrow("not a track");
    expect(() => parseTrack('{"points": [[1]]}')).toThrow("not a track");
  });

  it("makes a usable course from a drawn road", () => {
    const drawn = placeLines({
      ...TRACKS.haruna,
      points: [
        [0, 0],
        [300, 0],
        [600, 100],
        [900, 100],
      ],
    });
    expect(trackProblems(drawn)).toEqual([]);
  });

  it("switches between a loop and point to point", () => {
    const open = setClosed(TRACKS["lake-haruna"], false);
    expect(open.laps).toBeUndefined();
    expect(open.sectionDistances).toHaveLength(2);
    const closed = setClosed(open, true);
    expect(closed.laps).toBe(2);
    expect(closed.finishDistance).toBeUndefined();
    expect(trackProblems(closed)).toEqual([]);
  });

  it("inserts a point between its neighbours", () => {
    const road = {
      ...TRACKS.haruna,
      points: [
        [0, 0],
        [100, 0],
        [200, 0],
      ] as [number, number][],
    };
    expect(insertPoint(road, [150, 10]).points[2]).toEqual([150, 10]);
  });

  it("shows a road even while its lines are wrong, but not without points", () => {
    expect(previewTrack({ ...TRACKS.haruna, finishDistance: 0 })).not.toBeNull();
    expect(previewTrack({ ...TRACKS.haruna, points: [[0, 0]] })).toBeNull();
  });
});
