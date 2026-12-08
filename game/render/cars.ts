/**
 * Original top-down artwork for the five cars, with no badges or logos.
 *
 * Each car is a list of SVG path shapes in metres, nose towards +x, so the race
 * canvas and the menu pictures share one source. All cars have the same size,
 * and the size matches the one used for collisions.
 */
import type { CarId } from "../../lib/courses";
import { CAR_LENGTH, CAR_WIDTH } from "../core/car";
import { INK, OUTLINE, YELLOW } from "./theme";

export interface Shape {
  d: string;
  fill: string;
  /** Drawn without the ink outline. */
  flat?: boolean;
}

const NOSE = CAR_LENGTH / 2;
const TAIL = -CAR_LENGTH / 2;
const HALF = CAR_WIDTH / 2;

const GLASS = "#7fd4ff";
const TRIM = "#2b3040";
const LAMP = "#fff3b0";
const TAIL_LAMP = "#ff3b3b";

/** `[x, y]` is a straight edge; `[cx, cy, x, y]` is a curve. */
type Step = [number, number] | [number, number, number, number];

/** A shape that is the same on both sides, from its right half, rear to front. */
function body(rear: number, right: Step[], front: number): string {
  const path = [`M${rear} 0`];
  const points: [number, number][] = [[rear, 0]];
  const steps: Step[] = [...right, [front, 0]];
  for (const step of steps) {
    path.push(step.length === 2 ? `L${step.join(" ")}` : `Q${step.join(" ")}`);
    points.push(step.length === 2 ? step : [step[2], step[3]]);
  }
  for (let i = steps.length - 1; i >= 0; i--) {
    const step = steps[i];
    const [x, y] = points[i];
    path.push(step.length === 2 ? `L${x} ${-y}` : `Q${step[0]} ${-step[1]} ${x} ${-y}`);
  }
  return `${path.join(" ")}Z`;
}

const box = (x: number, y: number, w: number, h: number) => `M${x} ${y}h${w}v${h}h${-w}Z`;

/** The same box on both sides; `y` is the distance of its near edge from the middle. */
const pair = (x: number, y: number, w: number, h: number) =>
  box(x, y, w, h) + box(x, -y - h, w, h);

function wheels(hub: string): Shape[] {
  const at = [TAIL + 0.4, NOSE - 1.35];
  return [
    { d: at.map((x) => pair(x, HALF - 0.27, 0.95, 0.42)).join(""), fill: INK },
    {
      d: at.map((x) => pair(x + 0.2, HALF + 0.02, 0.55, 0.09)).join(""),
      fill: hub,
      flat: true,
    },
  ];
}

const mirrors = (x: number, fill: string): Shape => ({
  d: pair(x, HALF - 0.08, 0.24, 0.26),
  fill,
});

const ART: Record<CarId, Shape[]> = {
  // Boxy hatchback in white over black, with raised pop-up lamps.
  "86": [
    ...wheels("#d7dce6"),
    mirrors(0.55, TRIM),
    {
      d: body(
        TAIL,
        [
          [TAIL, 0.78],
          [TAIL, 0.95, TAIL + 0.2, 0.95],
          [NOSE - 0.35, 0.95],
          [NOSE, 0.92, NOSE, 0.66],
        ],
        NOSE,
      ),
      fill: "#f4f6fa",
    },
    {
      d: box(TAIL + 0.05, -0.8, 0.2, 1.6) + box(NOSE - 0.25, -0.62, 0.2, 1.24),
      fill: TRIM,
    },
    // Dark bonnet.
    {
      d: body(
        0.85,
        [
          [0.85, 0.62],
          [NOSE - 0.8, 0.52],
        ],
        NOSE - 0.8,
      ),
      fill: "#3a4052",
    },
    {
      d: body(
        -1.75,
        [
          [-1.75, 0.68],
          [0.2, 0.74],
          [0.75, 0.7],
          [0.95, 0.4, 0.95, 0],
        ],
        0.95,
      ),
      fill: GLASS,
    },
    {
      d: body(
        -1.15,
        [
          [-1.15, 0.68],
          [0.2, 0.68],
        ],
        0.2,
      ),
      fill: "#f4f6fa",
    },
    { d: pair(NOSE - 0.62, 0.42, 0.3, 0.38), fill: "#f4f6fa" },
    { d: pair(NOSE - 0.34, 0.46, 0.1, 0.3), fill: LAMP, flat: true },
    { d: pair(TAIL + 0.04, 0.42, 0.14, 0.4), fill: TAIL_LAMP, flat: true },
  ],

  // Long wedge in red, with a wide glass hatch and a small lip wing.
  rc7: [
    ...wheels("#d7dce6"),
    mirrors(0.45, "#e33f33"),
    {
      d: body(
        TAIL,
        [
          [TAIL, 0.8],
          [TAIL + 0.05, 0.97, TAIL + 0.45, 0.97],
          [0.7, 0.97],
          [NOSE - 0.1, 0.78],
          [NOSE, 0.72, NOSE, 0.45],
        ],
        NOSE,
      ),
      fill: "#ff5a4d",
    },
    {
      d: body(
        -1.7,
        [
          [-1.7, 0.55],
          [-0.9, 0.76],
          [0.1, 0.74],
          [0.7, 0.62],
          [0.95, 0.35, 0.95, 0],
        ],
        0.95,
      ),
      fill: GLASS,
    },
    {
      d: body(
        -0.85,
        [
          [-0.85, 0.66],
          [0.1, 0.62],
        ],
        0.1,
      ),
      fill: "#e33f33",
    },
    { d: box(TAIL + 0.1, -0.85, 0.28, 1.7), fill: "#c52f26" },
    { d: pair(NOSE - 0.78, 0.38, 0.36, 0.28), fill: "#e33f33" },
    { d: box(1.35, -0.18, 0.5, 0.36), fill: "#c52f26" },
    { d: pair(NOSE - 0.14, 0.34, 0.1, 0.28), fill: LAMP, flat: true },
    { d: pair(TAIL + 0.02, 0.35, 0.09, 0.45), fill: TAIL_LAMP, flat: true },
  ],

  // Rounded yellow coupe with a bubble cabin and a hoop wing.
  rd7: [
    ...wheels("#c9ced9"),
    mirrors(0.4, YELLOW),
    {
      d: body(
        TAIL,
        [
          [TAIL, 0.75, TAIL + 0.45, 0.92],
          [-1.15, 1.05, -0.5, 0.92],
          [0.2, 0.82, 0.9, 0.95],
          [1.65, 1.04, 1.95, 0.7],
          [NOSE, 0.45, NOSE, 0],
        ],
        NOSE,
      ),
      fill: YELLOW,
    },
    {
      d: body(
        -1.35,
        [
          [-1.3, 0.62, -0.5, 0.7],
          [0.65, 0.78, 0.95, 0],
        ],
        0.95,
      ),
      fill: GLASS,
    },
    {
      d: body(
        -0.75,
        [
          [-0.75, 0.55, -0.3, 0.57],
          [0.2, 0.55, 0.2, 0],
        ],
        0.2,
      ),
      fill: TRIM,
    },
    { d: pair(TAIL + 0.35, 0.58, 0.2, 0.18), fill: TRIM },
    {
      d: `M${TAIL + 0.2} -0.92Q${TAIL - 0.02} 0 ${TAIL + 0.2} 0.92L${TAIL + 0.5} 0.9Q${TAIL + 0.3} 0 ${TAIL + 0.5} -0.9Z`,
      fill: YELLOW,
    },
    { d: pair(1.3, 0.42, 0.42, 0.14), fill: "#e0ae1a", flat: true },
    { d: pair(NOSE - 0.4, 0.45, 0.24, 0.22), fill: LAMP },
    { d: pair(TAIL + 0.04, 0.2, 0.12, 0.34), fill: TAIL_LAMP, flat: true },
  ],

  // Square-shouldered saloon in gunmetal, with a tall wing and round tail lamps.
  "32bn": [
    ...wheels("#aeb6c6"),
    mirrors(0.55, "#7d889f"),
    {
      d: body(
        TAIL,
        [
          [TAIL, 0.85],
          [TAIL + 0.02, 0.98, TAIL + 0.25, 0.98],
          [-0.8, 1.02],
          [0.2, 0.92],
          [1.2, 1.02],
          [NOSE - 0.2, 0.95],
          [NOSE, 0.9, NOSE, 0.7],
        ],
        NOSE,
      ),
      fill: "#8f9bb3",
    },
    {
      d: body(
        -1.35,
        [
          [-1.35, 0.62],
          [-0.9, 0.75],
          [0.35, 0.75],
          [0.8, 0.62],
        ],
        0.8,
      ),
      fill: GLASS,
    },
    {
      d: body(
        -0.9,
        [
          [-0.9, 0.7],
          [0.2, 0.7],
        ],
        0.2,
      ),
      fill: "#7d889f",
    },
    { d: pair(1.05, 0.28, 0.5, 0.12), fill: TRIM, flat: true },
    { d: pair(TAIL + 0.3, 0.5, 0.2, 0.2), fill: TRIM },
    { d: box(TAIL + 0.08, -0.96, 0.34, 1.92), fill: "#6c778e" },
    { d: box(NOSE - 0.18, -0.4, 0.1, 0.8), fill: TRIM, flat: true },
    { d: pair(NOSE - 0.22, 0.46, 0.16, 0.4), fill: LAMP, flat: true },
    {
      d:
        circle(TAIL + 0.12, 0.68, 0.11) +
        circle(TAIL + 0.12, 0.4, 0.09) +
        circle(TAIL + 0.12, -0.68, 0.11) +
        circle(TAIL + 0.12, -0.4, 0.09),
      fill: TAIL_LAMP,
      flat: true,
    },
  ],

  // Blue rally saloon with gold wheels, a bonnet scoop, flared arches and a big wing.
  gc: [
    ...wheels(YELLOW),
    mirrors(0.55, "#3d7bff"),
    {
      d: body(
        TAIL,
        [
          [TAIL, 0.82],
          [TAIL + 0.05, 0.95, TAIL + 0.35, 0.95],
          [-1.2, 1.06, -0.7, 0.9],
          [0.8, 0.9],
          [1.35, 1.08, 1.8, 0.9],
          [NOSE, 0.75, NOSE, 0.35],
        ],
        NOSE,
      ),
      fill: "#3d7bff",
    },
    {
      d: body(
        -1.25,
        [
          [-1.25, 0.6],
          [-0.8, 0.74],
          [0.35, 0.74],
          [0.85, 0.55, 0.85, 0],
        ],
        0.85,
      ),
      fill: GLASS,
    },
    {
      d: body(
        -0.8,
        [
          [-0.8, 0.68],
          [0.2, 0.68],
        ],
        0.2,
      ),
      fill: "#2f66dd",
    },
    { d: box(1.05, -0.36, 0.55, 0.72), fill: "#2f66dd" },
    { d: box(1.5, -0.28, 0.1, 0.56), fill: INK, flat: true },
    { d: pair(TAIL + 0.3, 0.5, 0.18, 0.14), fill: INK },
    { d: box(TAIL + 0.02, -0.98, 0.4, 1.96), fill: "#2450b8" },
    { d: pair(NOSE - 0.36, 0.36, 0.24, 0.34), fill: LAMP },
    { d: pair(TAIL, 0.5, 0.07, 0.34), fill: TAIL_LAMP, flat: true },
  ],
};

function circle(x: number, y: number, r: number): string {
  return `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0Z`;
}

export const carShapes = (car: CarId): Shape[] => ART[car];

const paths = new Map<CarId, [Path2D, Shape][]>();

/** Draw a car at the origin, nose towards +x, in metres. */
export function drawCar(ctx: CanvasRenderingContext2D, car: CarId) {
  let built = paths.get(car);
  if (!built) {
    built = ART[car].map((shape) => [new Path2D(shape.d), shape]);
    paths.set(car, built);
  }
  ctx.lineJoin = "round";
  ctx.lineWidth = OUTLINE;
  ctx.strokeStyle = INK;
  for (const [path, shape] of built) {
    ctx.fillStyle = shape.fill;
    if (!shape.flat) ctx.stroke(path);
    ctx.fill(path);
  }
}
