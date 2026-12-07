/** Draws the course and the car. Art is a placeholder until Phase 8. */
import { CAR_LENGTH, CAR_WIDTH } from "../core/car";
import { lerpAngle } from "../core/math";
import { pointAt, type Track } from "../track/track";

export interface Pose {
  x: number;
  y: number;
  heading: number;
}

export type CameraMode = "rotate" | "fixed";

export interface Camera {
  x: number;
  y: number;
  rotation: number;
  /** Screen pixels per metre. */
  scale: number;
  /** Where the camera centre appears on screen. */
  screenX: number;
  screenY: number;
}

/**
 * The rotating camera mostly faces the direction of travel, not the car's nose,
 * so the angle of a drift can be seen.
 */
export function cameraTarget(heading: number, vx: number, vy: number): number {
  const forward = vx * Math.cos(heading) + vy * Math.sin(heading);
  return forward > 4 ? lerpAngle(heading, Math.atan2(vy, vx), 0.85) : heading;
}

export function followCamera(
  car: Pose,
  angle: number,
  speed: number,
  maxSpeed: number,
  mode: CameraMode,
  width: number,
  height: number,
): Camera {
  // Zoom out a little with speed to show more road ahead.
  const metres = 60 + 35 * Math.min(1, speed / maxSpeed);
  return {
    x: car.x,
    y: car.y,
    rotation: mode === "rotate" ? -Math.PI / 2 - angle : 0,
    scale: Math.min(height, width * 0.9) / metres,
    screenX: width / 2,
    // When rotating, sit the car low so the road ahead is visible.
    screenY: mode === "rotate" ? height * 0.68 : height / 2,
  };
}

export function centreLine(track: Track): Path2D {
  const path = new Path2D();
  path.moveTo(track.xs[0], track.ys[0]);
  for (let i = 1; i < track.xs.length; i++) path.lineTo(track.xs[i], track.ys[i]);
  if (track.closed) path.closePath();
  return path;
}

const TILE = 24;

/** Checked grass, so that movement is easy to see. */
function drawGround(
  ctx: CanvasRenderingContext2D,
  camera: Camera,
  width: number,
  height: number,
) {
  const reach = Math.hypot(width, height) / camera.scale;
  const left = Math.floor((camera.x - reach) / TILE);
  const right = Math.ceil((camera.x + reach) / TILE);
  const top = Math.floor((camera.y - reach) / TILE);
  const bottom = Math.ceil((camera.y + reach) / TILE);
  ctx.fillStyle = "#74c255";
  for (let i = left; i <= right; i++) {
    for (let j = top; j <= bottom; j++) {
      if ((i + j) & 1) ctx.fillRect(i * TILE, j * TILE, TILE, TILE);
    }
  }
}

function drawLine(
  ctx: CanvasRenderingContext2D,
  track: Track,
  distance: number,
  checked: boolean,
) {
  const at = pointAt(track, distance);
  ctx.save();
  ctx.translate(at.x, at.y);
  ctx.rotate(at.heading);
  const half = track.width / 2;
  if (checked) {
    const size = track.width / 10;
    for (let row = 0; row < 2; row++) {
      for (let column = 0; column < 10; column++) {
        ctx.fillStyle = (row + column) & 1 ? "#ffffff" : "#1c2230";
        ctx.fillRect((row - 1) * size, -half + column * size, size, size);
      }
    }
  } else {
    ctx.fillStyle = "#ffd23f";
    ctx.fillRect(-0.4, -half, 0.8, track.width);
  }
  ctx.restore();
}

export function drawWorld(
  ctx: CanvasRenderingContext2D,
  track: Track,
  path: Path2D,
  camera: Camera,
  car: Pose,
  carColor: string,
  width: number,
  height: number,
) {
  ctx.fillStyle = "#7fcc5e";
  ctx.fillRect(0, 0, width, height);

  ctx.save();
  ctx.translate(camera.screenX, camera.screenY);
  ctx.rotate(camera.rotation);
  ctx.scale(camera.scale, camera.scale);
  ctx.translate(-camera.x, -camera.y);

  drawGround(ctx, camera, width, height);

  // Guardrails are the edges left showing around the road surface.
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  const stroke = (lineWidth: number, color: string) => {
    ctx.lineWidth = lineWidth;
    ctx.strokeStyle = color;
    ctx.stroke(path);
  };
  stroke(track.width + 2.4, "#2b3040");
  stroke(track.width + 1.6, "#eef1f6");
  stroke(track.width, "#59606f");
  ctx.setLineDash([4, 6]);
  stroke(0.35, "#c9ced9");
  ctx.setLineDash([]);

  drawLine(ctx, track, track.startDistance, true);
  if (!track.closed) {
    track.sectionEnds.forEach((end, i) =>
      drawLine(ctx, track, track.startDistance + end, i === track.sectionEnds.length - 1),
    );
  }

  drawCar(ctx, car, carColor);
  ctx.restore();
}

function drawCar(ctx: CanvasRenderingContext2D, car: Pose, color: string) {
  ctx.save();
  ctx.translate(car.x, car.y);
  ctx.rotate(car.heading);
  const long = CAR_LENGTH / 2;
  const wide = CAR_WIDTH / 2;
  const box = (
    x: number,
    y: number,
    w: number,
    h: number,
    radius: number,
    color: string,
  ) => {
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, radius);
    ctx.fillStyle = color;
    ctx.fill();
    ctx.lineWidth = 0.18;
    ctx.strokeStyle = "#1c2230";
    ctx.stroke();
  };
  for (const x of [-long + 0.4, long - 1.3]) {
    for (const y of [-wide - 0.15, wide - 0.25]) box(x, y, 0.9, 0.4, 0.15, "#1c2230");
  }
  box(-long, -wide, CAR_LENGTH, CAR_WIDTH, 0.6, color);
  box(-long + 0.3, -wide + 0.25, 1.4, CAR_WIDTH - 0.5, 0.3, "#2b3040");
  box(0.1, -wide + 0.25, 0.8, CAR_WIDTH - 0.5, 0.2, "#7fd4ff");
  ctx.fillStyle = "#ffd23f";
  ctx.fillRect(long - 0.3, -wide + 0.2, 0.25, 0.45);
  ctx.fillRect(long - 0.3, wide - 0.65, 0.25, 0.45);
  ctx.restore();
}
