/**
 * Heading-up radar: the road around the car, seen from above. The car is a fixed
 * arrow near the bottom pointing up, and the map turns and scrolls underneath.
 */
import { pointAt, type Track } from "../track/track";
import { addRun, visibleRuns } from "./road";
import { AMBER, INK, PANEL, PANEL_HIGHLIGHT, SHIFT_RED } from "./theme";
import type { Pose } from "./world";

/** Where the car sits, as a share of the diameter from the top. */
const ANCHOR_Y = 0.72;
/**
 * Road visible ahead of the car, in metres. Fixed, so that a sudden loss of
 * speed (a rail hit) never zooms the map.
 */
const AHEAD = 260;
/** Narrowest the road is drawn, in minimap pixels. */
const MIN_ROAD = 8;
const ROAD = "#383c45";
const HALO = "rgba(34, 36, 40, 0.14)";

export interface MinimapView {
  /** World position shown at the anchor. */
  x: number;
  y: number;
  rotation: number;
  /** Minimap pixels per metre. */
  scale: number;
  anchorX: number;
  anchorY: number;
  /** Metres from the car to the farthest point of the disc. */
  reach: number;
}

/** `pose.heading` is the direction that points up. */
export function minimapView(pose: Pose, size: number): MinimapView {
  const anchorY = size * ANCHOR_Y;
  const scale = anchorY / AHEAD;
  return {
    x: pose.x,
    y: pose.y,
    // Heading 0 points along +x, so a further quarter turn puts it at the top.
    rotation: -Math.PI / 2 - pose.heading,
    scale,
    anchorX: size / 2,
    anchorY,
    // The rim is farthest from the car straight ahead: the whole look-ahead.
    reach: AHEAD,
  };
}

/** A world point in minimap pixels, from the top left of the minimap. */
export function toMinimap(view: MinimapView, x: number, y: number) {
  const dx = (x - view.x) * view.scale;
  const dy = (y - view.y) * view.scale;
  const cos = Math.cos(view.rotation);
  const sin = Math.sin(view.rotation);
  return {
    x: view.anchorX + dx * cos - dy * sin,
    y: view.anchorY + dx * sin + dy * cos,
  };
}

/** A line across the road: plain, or chequered for a finish. */
function drawMark(
  ctx: CanvasRenderingContext2D,
  track: Track,
  view: MinimapView,
  distance: number,
  width: number,
  color: string | null,
) {
  const at = pointAt(track, distance);
  if (Math.hypot(at.x - view.x, at.y - view.y) > view.reach + width) return;
  ctx.save();
  ctx.translate(at.x, at.y);
  ctx.rotate(at.heading);
  if (color) {
    const thickness = 3.5 / view.scale;
    ctx.fillStyle = color;
    ctx.fillRect(-thickness / 2, -width / 2, thickness, width);
  } else {
    const size = width / 4;
    for (let row = 0; row < 2; row++) {
      for (let column = 0; column < 4; column++) {
        ctx.fillStyle = (row + column) & 1 ? "#ffffff" : INK;
        ctx.fillRect((row - 1) * size, -width / 2 + column * size, size, size);
      }
    }
  }
  ctx.restore();
}

function drawRoad(ctx: CanvasRenderingContext2D, track: Track, view: MinimapView) {
  const width = Math.max(track.width, MIN_ROAD / view.scale);
  const road = new Path2D();
  for (const run of visibleRuns(track, view.x, view.y, view.reach + width)) {
    addRun(road, track, run);
  }
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  const layers: [number, string][] = [
    [9, HALO],
    [3, INK],
    [0, ROAD],
  ];
  for (const [border, color] of layers) {
    ctx.lineWidth = width + border / view.scale;
    ctx.strokeStyle = color;
    ctx.stroke(road);
  }

  // Start line, then any section and finish lines.
  drawMark(ctx, track, view, track.startDistance, width, "#ffffff");
  if (track.closed) return;
  track.sectionEnds.forEach((end, i) => {
    const finish = i === track.sectionEnds.length - 1;
    drawMark(ctx, track, view, track.startDistance + end, width, finish ? null : AMBER);
  });
}

/** The car: always upright, whatever the map does. */
function drawArrow(ctx: CanvasRenderingContext2D, x: number, y: number) {
  ctx.beginPath();
  ctx.moveTo(x, y - 11);
  ctx.lineTo(x + 8, y + 9);
  ctx.lineTo(x, y + 4);
  ctx.lineTo(x - 8, y + 9);
  ctx.closePath();
  ctx.lineJoin = "round";
  ctx.lineWidth = 5;
  ctx.strokeStyle = INK;
  ctx.stroke();
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = "#ffffff";
  ctx.stroke();
  ctx.fillStyle = SHIFT_RED;
  ctx.fill();
}

/** The rival car marker in VS Bot mode, clamped to the radar rim when distant. */
function drawRivalMarker(
  ctx: CanvasRenderingContext2D,
  view: MinimapView,
  rival: Pose,
  originX: number,
  originY: number,
  radius: number,
) {
  const pt = toMinimap(view, rival.x, rival.y);
  const cx = radius;
  const cy = radius;
  const dx = pt.x - cx;
  const dy = pt.y - cy;
  const dist = Math.hypot(dx, dy);
  const maxR = radius - 9;
  const clamped = dist > maxR;
  const drawX = originX + (clamped ? cx + (dx / dist) * maxR : pt.x);
  const drawY = originY + (clamped ? cy + (dy / dist) * maxR : pt.y);

  ctx.save();
  ctx.globalAlpha = clamped ? 0.85 : 1;
  ctx.translate(drawX, drawY);
  // Rotate marker to show rival's heading on the rotated radar.
  ctx.rotate(rival.heading + view.rotation + Math.PI / 2);
  ctx.beginPath();
  ctx.moveTo(0, -8);
  ctx.lineTo(6, 6);
  ctx.lineTo(0, 2.5);
  ctx.lineTo(-6, 6);
  ctx.closePath();
  ctx.lineJoin = "round";
  ctx.lineWidth = 4;
  ctx.strokeStyle = INK;
  ctx.stroke();
  ctx.lineWidth = 2;
  ctx.strokeStyle = "#ffffff";
  ctx.stroke();
  ctx.fillStyle = "#0A84FF";
  ctx.fill();
  ctx.restore();
}

/** Draw the radar in a disc of diameter `size` whose square starts at (x, y). */
export function drawMinimap(
  ctx: CanvasRenderingContext2D,
  track: Track,
  pose: Pose,
  x: number,
  y: number,
  size: number,
  rival?: Pose,
) {
  const view = minimapView(pose, size);
  const radius = size / 2;
  const disc = () => {
    ctx.beginPath();
    ctx.arc(x + radius, y + radius, radius, 0, Math.PI * 2);
  };

  ctx.save();
  disc();
  ctx.fillStyle = PANEL;
  ctx.fill();
  ctx.clip();
  ctx.translate(x + view.anchorX, y + view.anchorY);
  ctx.rotate(view.rotation);
  ctx.scale(view.scale, view.scale);
  ctx.translate(-view.x, -view.y);
  drawRoad(ctx, track, view);
  ctx.restore();

  ctx.save();
  disc();
  ctx.lineWidth = 2;
  ctx.strokeStyle = INK;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(x + radius, y + radius, radius - 2, 0, Math.PI * 2);
  ctx.lineWidth = 1;
  ctx.strokeStyle = PANEL_HIGHLIGHT;
  ctx.stroke();
  if (rival) drawRivalMarker(ctx, view, rival, x, y, radius);
  drawArrow(ctx, x + view.anchorX, y + view.anchorY);
  ctx.restore();
}
