import { describe, expect, it } from "vitest";
import { CAR_LENGTH, CAR_WIDTH, createCar } from "@/game/core/car";
import { carShapes } from "@/game/render/cars";
import { createEffects, MAX_MARKS, MAX_SPARKS, stepEffects } from "@/game/render/effects";
import { nextQuality, pixelRatio } from "@/game/render/quality";
import { buildScenery, insideLoop, SHORE, type Item } from "@/game/render/scenery";
import { themeFor } from "@/game/render/theme";
import { buildTrack, pointAt, project } from "@/game/track/track";
import { CARS, COURSES, DIRECTIONS } from "@/lib/courses";
import { LAKE_HARUNA, TRACKS } from "@/tracks";

describe("car artwork", () => {
  it.each(CARS)("%s stays within the shared collision size", (car) => {
    // Checks the end points of lines and curves in the body shapes.
    const points = carShapes(car).flatMap((shape) =>
      [...shape.d.matchAll(/[MLQ](-?[\d.]+) (-?[\d.]+)(?: (-?[\d.]+) (-?[\d.]+))?/g)].map(
        (m) => [Number(m[3] ?? m[1]), Number(m[4] ?? m[2])],
      ),
    );
    const xs = points.map(([x]) => x);
    const ys = points.map(([, y]) => Math.abs(y));
    expect(Math.max(...xs)).toBeCloseTo(CAR_LENGTH / 2);
    expect(Math.min(...xs)).toBeGreaterThanOrEqual(-CAR_LENGTH / 2 - 0.05);
    // Mirrors, tyres and wide arches may stick out a little.
    expect(Math.max(...ys)).toBeLessThanOrEqual(CAR_WIDTH / 2 + 0.2);
  });
});

const trees = (chunks: Map<string, Item[]>) => [...chunks.values()].flat();

describe("scenery", () => {
  const runs = COURSES.flatMap((course) =>
    DIRECTIONS.map((direction) => [course, direction] as const),
  );

  it.each(runs)("keeps off the road: %s %s", (course, direction) => {
    const track = buildTrack(TRACKS[course], direction);
    const scenery = buildScenery(track, themeFor(course));
    const all = trees(scenery.trees);
    expect(all.length).toBeGreaterThan(200);
    const clear = (x: number, y: number) => project(track, x, y).offset - track.width / 2;
    // Collected first: one assertion per tree would be very slow.
    expect(all.filter((tree) => clear(tree.x, tree.y) <= tree.radius)).toEqual([]);
    expect(scenery.signs.filter((sign) => clear(sign.x, sign.y) <= 1)).toEqual([]);
  });

  it("is the same every time", () => {
    const build = () =>
      buildScenery(buildTrack(TRACKS.hazaka, "forward"), themeFor("hazaka"));
    expect(build()).toEqual(build());
  });

  it("keeps trees out of the lake", () => {
    const track = buildTrack(LAKE_HARUNA, "forward");
    const scenery = buildScenery(track, themeFor("lake-haruna"));
    const swimming = trees(scenery.trees).filter(
      (tree) =>
        insideLoop(track, tree.x, tree.y) &&
        project(track, tree.x, tree.y).offset > SHORE,
    );
    expect(swimming).toEqual([]);
    expect(scenery.boats.length).toBeGreaterThan(0);
  });
});

describe("graphics levels", () => {
  it("draws fewer pixels at lower levels", () => {
    expect(pixelRatio("max", 3)).toBe(2);
    expect(pixelRatio("medium", 2)).toBe(1);
    expect(pixelRatio("low", 2)).toBeCloseTo(0.67);
    expect(pixelRatio("max", 1)).toBe(1);
  });

  it("goes round the three levels", () => {
    expect(nextQuality("max")).toBe("low");
    expect(nextQuality("low")).toBe("medium");
    expect(nextQuality("medium")).toBe("max");
  });
});

describe("effects", () => {
  const track = buildTrack(LAKE_HARUNA, "forward");
  const start = pointAt(track, track.startDistance);
  const moving = (sideways: number) => {
    const car = createCar(start.x, start.y, 0);
    car.vx = 30;
    car.vy = sideways;
    return car;
  };

  it("leaves no marks or smoke when gripping", () => {
    const effects = createEffects();
    for (let i = 0; i < 30; i++) stepEffects(effects, moving(0), track, 0, 0);
    expect(effects.marks).toHaveLength(0);
    expect(effects.puffs).toHaveLength(0);
  });

  it("marks the road while drifting, up to a limit, without changing the car", () => {
    const effects = createEffects();
    const car = moving(10);
    const before = { ...car };
    for (let i = 0; i < MAX_MARKS; i++) stepEffects(effects, car, track, 0, 0);
    expect(effects.marks).toHaveLength(MAX_MARKS);
    expect(effects.puffs.length).toBeGreaterThan(0);
    expect(car).toEqual(before);
  });

  it("throws sparks on a hit, which die away", () => {
    const effects = createEffects();
    const car = createCar(start.x, start.y + 6, 0);
    for (let i = 0; i < 20; i++) stepEffects(effects, car, track, 0, 20);
    expect(effects.burst).not.toBeNull();
    expect(effects.sparks.length).toBeLessThanOrEqual(MAX_SPARKS);
    for (let i = 0; i < 60; i++) stepEffects(effects, car, track, 0, 0);
    expect(effects.sparks).toHaveLength(0);
    expect(effects.burst).toBeNull();
  });
});
