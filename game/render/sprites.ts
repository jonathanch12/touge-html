/**
 * Small pictures drawn once and then stamped many times, which is much cheaper
 * than drawing their shapes on every frame.
 */
import { INK, type Theme, type TreeKind } from "./theme";

/** Draws on a square canvas, in units where the square runs from -1 to 1. */
function sprite(size: number, paint: (ctx: CanvasRenderingContext2D) => void) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext("2d")!;
  ctx.scale(size / 2, size / 2);
  ctx.translate(1, 1);
  paint(ctx);
  return canvas;
}

function circle(ctx: CanvasRenderingContext2D, x: number, y: number, r: number) {
  ctx.moveTo(x + r, y);
  ctx.arc(x, y, r, 0, Math.PI * 2);
}

/** A star-like outline: points for a pine, bumps for a leafy tree. */
function crown(
  ctx: CanvasRenderingContext2D,
  radius: number,
  points: number,
  depth: number,
  turn: number,
) {
  ctx.beginPath();
  for (let i = 0; i <= points; i++) {
    const a = (i / points) * Math.PI * 2 + turn;
    const x = Math.cos(a) * radius;
    const y = Math.sin(a) * radius;
    if (i === 0) {
      ctx.moveTo(x, y);
      continue;
    }
    const mid = a - Math.PI / points;
    const reach = radius * (1 + depth);
    ctx.quadraticCurveTo(Math.cos(mid) * reach, Math.sin(mid) * reach, x, y);
  }
  ctx.closePath();
}

function paintTree(
  ctx: CanvasRenderingContext2D,
  kind: TreeKind,
  shade: string,
  top: string,
) {
  // Shadow, to the lower right.
  ctx.beginPath();
  circle(ctx, 0.14, 0.16, 0.8);
  ctx.fillStyle = "rgba(20, 30, 45, 0.25)";
  ctx.fill();

  const [points, depth] =
    kind === "pine" ? [11, -0.32] : kind === "maple" ? [9, 0.28] : [7, 0.22];
  const layer = (x: number, y: number, radius: number, fill: string, edge: boolean) => {
    ctx.save();
    ctx.translate(x, y);
    crown(ctx, radius, points, depth, radius * 3);
    ctx.fillStyle = fill;
    ctx.fill();
    if (edge) {
      ctx.lineJoin = "round";
      ctx.lineWidth = 0.07;
      ctx.strokeStyle = INK;
      ctx.stroke();
    }
    ctx.restore();
  };
  layer(-0.05, -0.05, 0.76, shade, true);
  layer(-0.13, -0.14, 0.52, top, false);
  if (kind === "pine") layer(-0.15, -0.16, 0.24, shade, false);
}

function paintRock(ctx: CanvasRenderingContext2D) {
  const shape = (points: [number, number][], fill: string) => {
    ctx.beginPath();
    points.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
  };
  shape(
    [
      [-0.8, 0.1],
      [-0.4, -0.6],
      [0.3, -0.75],
      [0.85, -0.1],
      [0.65, 0.6],
      [-0.2, 0.75],
    ],
    "#8c93a3",
  );
  ctx.lineJoin = "round";
  ctx.lineWidth = 0.09;
  ctx.strokeStyle = INK;
  ctx.stroke();
  shape(
    [
      [-0.55, 0],
      [-0.3, -0.45],
      [0.25, -0.55],
      [0.4, -0.15],
    ],
    "#b6bdcb",
  );
}

const TREE_PIXELS = 160;

export interface TreeSprites {
  get(kind: TreeKind, variant: number): HTMLCanvasElement;
}

export function treeSprites(theme: Theme): TreeSprites {
  const cache = new Map<string, HTMLCanvasElement>();
  return {
    get(kind, variant) {
      const key = `${kind}:${variant}`;
      let found = cache.get(key);
      if (!found) {
        found = sprite(TREE_PIXELS, (ctx) => {
          if (kind === "rock") return paintRock(ctx);
          const colours = theme.foliage[kind];
          const [shade, top] = colours[variant % colours.length];
          paintTree(ctx, kind, shade, top);
        });
        cache.set(key, found);
      }
      return found;
    },
  };
}

/** A round glow that fades from the centre. `color` is "r, g, b". */
export function glow(color: string, size = 64) {
  return sprite(size, (ctx) => {
    const gradient = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
    gradient.addColorStop(0, `rgba(${color}, 1)`);
    gradient.addColorStop(0.5, `rgba(${color}, 0.6)`);
    gradient.addColorStop(1, `rgba(${color}, 0)`);
    ctx.fillStyle = gradient;
    ctx.fillRect(-1, -1, 2, 2);
  });
}

/** A headlight beam pointing towards +x, starting at the left edge's middle. */
export function beam(color: string) {
  return sprite(256, (ctx) => {
    const gradient = ctx.createRadialGradient(-1, 0, 0, -1, 0, 2);
    gradient.addColorStop(0, `rgba(${color}, 1)`);
    gradient.addColorStop(0.55, `rgba(${color}, 0.85)`);
    gradient.addColorStop(1, `rgba(${color}, 0)`);
    ctx.fillStyle = gradient;
    // Two nested wedges give the beam a soft edge.
    for (const [spread, alpha] of [
      [0.5, 0.55],
      [0.34, 1],
    ]) {
      ctx.globalAlpha = alpha;
      ctx.beginPath();
      ctx.moveTo(-1, 0);
      ctx.arc(-1, 0, 2, -spread, spread);
      ctx.closePath();
      ctx.fill();
    }
  });
}
