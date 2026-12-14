import { describe, expect, it } from "vitest";
import { minimapView, toMinimap } from "@/game/render/minimap";

const SIZE = 200;
const car = { x: 500, y: -300, heading: 0.7 };
const view = minimapView(car, SIZE);

/** A world point some metres ahead of the car and to its right. */
const near = (ahead: number, right: number, pose = car) => ({
  x: pose.x + Math.cos(pose.heading) * ahead - Math.sin(pose.heading) * right,
  y: pose.y + Math.sin(pose.heading) * ahead + Math.cos(pose.heading) * right,
});
const plot = (point: { x: number; y: number }, at = view) =>
  toMinimap(at, point.x, point.y);

describe("minimap", () => {
  it("keeps the car at a fixed point below the middle", () => {
    for (const heading of [0, 2, -2]) {
      const turned = minimapView({ x: 12, y: 34, heading }, SIZE);
      const at = toMinimap(turned, 12, 34);
      expect(at.x).toBeCloseTo(SIZE / 2);
      expect(at.y).toBeCloseTo(SIZE * 0.72);
    }
  });

  it("puts what is ahead above the car and what is to its right on the right", () => {
    const ahead = plot(near(100, 0));
    expect(ahead.x).toBeCloseTo(view.anchorX);
    expect(ahead.y).toBeLessThan(view.anchorY);

    const right = plot(near(0, 100));
    expect(right.x).toBeGreaterThan(view.anchorX);
    expect(right.y).toBeCloseTo(view.anchorY);
  });

  it("swings the road counter-clockwise when the car turns right", () => {
    const point = near(100, 0);
    const turned = minimapView({ ...car, heading: car.heading + 0.3 }, SIZE);
    // A point that was dead ahead moves to the left.
    expect(plot(point, turned).x).toBeLessThan(view.anchorX);
  });

  it("looks far enough to fill the whole disc", () => {
    const radius = SIZE / 2;
    for (let angle = 0; angle < Math.PI * 2; angle += 0.1) {
      const rim = Math.hypot(
        radius + Math.cos(angle) * radius - view.anchorX,
        radius + Math.sin(angle) * radius - view.anchorY,
      );
      expect(rim / view.scale).toBeLessThanOrEqual(view.reach + 0.001);
    }
  });
});
