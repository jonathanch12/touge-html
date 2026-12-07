import { describe, expect, it } from "vitest";
import { shortestSections, trackProblems } from "@/game/track/check";
import { buildTrack, pointAt, project } from "@/game/track/track";
import { COURSES, SECTION_COUNTS } from "@/lib/courses";
import { courseRules } from "@/lib/server/course-rules";
import { LAKE_HARUNA, TEST_LOOP, TRACKS } from "@/tracks";

describe.each([...Object.values(TRACKS), TEST_LOOP])("$name layout", (data) => {
  const track = buildTrack(data, "forward");

  it("passes the layout checks", () => {
    expect(trackProblems(data)).toEqual([]);
  });

  it.runIf(data.closed)("shares one start line between both directions", () => {
    const reverse = buildTrack(data, "reverse");
    const a = pointAt(track, track.startDistance);
    const b = pointAt(reverse, reverse.startDistance);
    expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeLessThan(0.5);
    expect(Math.cos(a.heading - b.heading)).toBeLessThan(-0.99);
  });

  it.runIf(!data.closed)("swaps start and finish between directions", () => {
    const reverse = buildTrack(data, "reverse");
    const finish = pointAt(track, data.finishDistance!);
    const start = pointAt(reverse, reverse.startDistance);
    expect(Math.hypot(finish.x - start.x, finish.y - start.y)).toBeLessThan(0.5);
    expect(reverse.sectionEnds[2]).toBeCloseTo(track.sectionEnds[2], 5);
  });

  it("projects a point on the road back to the same distance", () => {
    const at = pointAt(track, 123);
    expect(project(track, at.x, at.y).distance).toBeCloseTo(123, 0);
  });
});

it.each(COURSES)("gives %s the right id, name and number of sections", (course) => {
  expect(TRACKS[course].id).toBe(course);
  const track = buildTrack(TRACKS[course], "forward");
  expect(track.sectionEnds).toHaveLength(SECTION_COUNTS[course]);
});

describe("minimum times", () => {
  it("measures a shortest line no longer than the middle of the road", () => {
    for (const course of COURSES) {
      const track = buildTrack(TRACKS[course], "forward");
      const middle = track.sectionEnds.map(
        (end, i) => end - (track.sectionEnds[i - 1] ?? 0),
      );
      shortestSections(track).forEach((metres, i) => {
        expect(metres).toBeLessThanOrEqual(middle[i] + 0.1);
        expect(metres).toBeGreaterThan(middle[i] * 0.75);
      });
    }
  });

  it("reverses the order of sections for the other direction", () => {
    const forward = courseRules("hazaka", "forward").minimumSectionMs;
    const reverse = courseRules("hazaka", "reverse").minimumSectionMs;
    reverse
      .toReversed()
      .forEach((ms, i) => expect(Math.abs(ms - forward[i])).toBeLessThan(200));
  });
});

it("reports a layout that cannot be used", () => {
  const road = (points: [number, number][]) => ({
    ...TEST_LOOP,
    closed: false,
    points,
    startDistance: 10,
    sectionDistances: [20, 30],
    finishDistance: 40,
  });
  expect(
    trackProblems(
      road([
        [0, 0],
        [400, 0],
      ]),
    ).join(),
  ).toMatch("before the start line");
  expect(trackProblems(road([[0, 0]])).join()).toMatch("not enough points");
  expect(
    trackProblems(
      road([
        [0, 0],
        [900_000, 0],
      ]),
    ).join(),
  ).toMatch("too long");
  const crossing = road([
    [0, 0],
    [200, 0],
    [200, 100],
    [100, 100],
    [100, -100],
  ]);
  expect(trackProblems(crossing).join()).toMatch("runs into itself");
});

it("drives Lake Haruna forward clockwise on screen", () => {
  const { xs, ys } = buildTrack(LAKE_HARUNA, "forward");
  // With y pointing down, a positive shoelace area means clockwise.
  const area = xs.reduce((sum, x, i) => {
    const j = (i + 1) % xs.length;
    return sum + x * ys[j] - xs[j] * ys[i];
  }, 0);
  expect(area).toBeGreaterThan(0);
});

it("mirrors point to point section lines when reversed", () => {
  const data = {
    id: "line",
    name: "Line",
    revision: 1,
    closed: false,
    width: 14,
    points: [
      [0, 0],
      [100, 0],
      [200, 0],
      [300, 0],
    ] as [number, number][],
    startDistance: 20,
    sectionDistances: [80, 190],
    finishDistance: 280,
  };
  const forward = buildTrack(data, "forward");
  const reverse = buildTrack(data, "reverse");
  expect(forward.sectionEnds.map(Math.round)).toEqual([60, 170, 260]);
  expect(reverse.sectionEnds.map(Math.round)).toEqual([90, 200, 260]);
  expect(Math.round(pointAt(reverse, reverse.startDistance).x)).toBe(280);
});
