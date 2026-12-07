import { describe, expect, it } from "vitest";
import { buildTrack, pointAt, project } from "@/game/track/track";
import { LAKE_HARUNA, TEST_LOOP } from "@/tracks";

describe.each([LAKE_HARUNA, TEST_LOOP])("$name layout", (data) => {
  const track = buildTrack(data, "forward");

  it("never runs into another part of itself", () => {
    const count = track.xs.length;
    // Points far apart along the road must be far apart on the ground too.
    const skip = Math.ceil((track.width * 3) / track.spacing);
    let closest = Infinity;
    for (let i = 0; i < count; i++) {
      for (let j = i + skip; j < count; j++) {
        if (count - (j - i) < skip) continue;
        closest = Math.min(
          closest,
          Math.hypot(track.xs[i] - track.xs[j], track.ys[i] - track.ys[j]),
        );
      }
    }
    expect(closest).toBeGreaterThan(track.width + 2);
  });

  it("has no corner tighter than the road allows", () => {
    let tightest = Infinity;
    for (let s = 0; s < track.length; s += 4) {
      const turn = pointAt(track, s + 8).heading - pointAt(track, s - 8).heading;
      const angle = Math.abs(Math.atan2(Math.sin(turn), Math.cos(turn)));
      tightest = Math.min(tightest, 16 / angle);
    }
    expect(tightest).toBeGreaterThan(track.width / 2 + 3);
  });

  it("shares one start line between both directions", () => {
    const reverse = buildTrack(data, "reverse");
    const a = pointAt(track, track.startDistance);
    const b = pointAt(reverse, reverse.startDistance);
    expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeLessThan(0.5);
    expect(Math.cos(a.heading - b.heading)).toBeLessThan(-0.99);
  });

  it("projects a point on the road back to the same distance", () => {
    const at = pointAt(track, 123);
    expect(project(track, at.x, at.y).distance).toBeCloseTo(123, 0);
  });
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
