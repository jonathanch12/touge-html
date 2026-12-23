/** Draws the course, the scenery, the effects and the car, by day or night. */
import type { CarId } from "../../lib/courses";
import { lerpAngle } from "../core/math";
import { pointAt, type Track } from "../track/track";
import { drawCar } from "./cars";
import { BURST_SECONDS, type Effects } from "./effects";
import { createNight } from "./night";
import { DETAIL, type Quality } from "./quality";
import { addRun, visibleRuns } from "./road";
import { buildScenery, forNear, SHORE, type Sign } from "./scenery";
import { glow, treeSprites } from "./sprites";
import { INK, OUTLINE, themeFor, YELLOW } from "./theme";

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
        ctx.fillStyle = (row + column) & 1 ? "#ffffff" : INK;
        ctx.fillRect((row - 1) * size, -half + column * size, size, size);
      }
    }
  } else {
    ctx.fillStyle = YELLOW;
    ctx.fillRect(-0.4, -half, 0.8, track.width);
  }
  ctx.restore();
}

/** An arrow board pointing the way the corner turns. */
function drawSign(ctx: CanvasRenderingContext2D, sign: Sign) {
  ctx.save();
  ctx.translate(sign.x, sign.y);
  // x runs across the board, towards the inside of the corner.
  ctx.rotate(sign.heading + (sign.turn * Math.PI) / 2);
  ctx.beginPath();
  ctx.roundRect(-1.2, -0.9, 2.4, 1.8, 0.25);
  ctx.fillStyle = YELLOW;
  ctx.fill();
  ctx.lineWidth = OUTLINE;
  ctx.strokeStyle = INK;
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-0.45, -0.6);
  ctx.lineTo(0.45, 0);
  ctx.lineTo(-0.45, 0.6);
  ctx.lineWidth = 0.4;
  ctx.lineCap = "butt";
  ctx.lineJoin = "miter";
  ctx.stroke();
  ctx.restore();
}

export interface SceneOptions {
  track: Track;
  car: CarId;
  botCar?: CarId;
  night: boolean;
  quality: Quality;
}

export interface Frame {
  camera: Camera;
  car: Pose;
  braking: boolean;
  /** The car's lights, which matter at night. */
  lights: boolean;
  effects: Effects;
  bot?: { pose: Pose; braking: boolean; effects: Effects };
  width: number;
  height: number;
}

/** Prepare everything that does not change during a race. */
export function createScene({ track, car: carId, botCar, night, quality }: SceneOptions) {
  const detail = DETAIL[quality];
  const path = centreLine(track);
  const theme = themeFor(track.id);
  const scenery = buildScenery(track, theme);
  const trees = treeSprites(theme);
  const smoke = glow("235, 238, 245");
  const mist = detail.extras && scenery.mist.size ? glow("240, 246, 250") : null;
  const drawNight = night ? createNight(track, scenery, detail) : null;

  function drawGround(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    reach: number,
  ) {
    ctx.fillStyle = theme.patch;
    ctx.beginPath();
    forNear(scenery.patches, x, y, reach, (patch) => {
      ctx.moveTo(patch.x + patch.radius, patch.y);
      ctx.arc(patch.x, patch.y, patch.radius, 0, Math.PI * 2);
    });
    ctx.fill();
    if (!detail.extras) return;

    ctx.beginPath();
    forNear(scenery.tufts, x, y, reach, (tuft) => {
      ctx.moveTo(tuft.x - 0.7, tuft.y - 0.5);
      ctx.lineTo(tuft.x - 0.2, tuft.y + 0.3);
      ctx.lineTo(tuft.x, tuft.y - 0.8);
      ctx.lineTo(tuft.x + 0.2, tuft.y + 0.3);
      ctx.lineTo(tuft.x + 0.7, tuft.y - 0.5);
    });
    ctx.lineWidth = 0.25;
    ctx.strokeStyle = theme.tuft;
    ctx.stroke();
  }

  /** The parts of the road on screen, as one path and as separate stretches. */
  function nearbyRoad(camera: Camera, reach: number) {
    const all = new Path2D();
    const stretches = visibleRuns(track, camera.x, camera.y, reach + SHORE).map((run) => {
      const stretch = new Path2D();
      addRun(stretch, track, run);
      addRun(all, track, run);
      // Keeps dashes in place as the stretch changes.
      return { path: stretch, offset: run.from * track.spacing };
    });
    return { all, stretches };
  }
  type Road = ReturnType<typeof nearbyRoad>;

  const stroke = (
    ctx: CanvasRenderingContext2D,
    road: Road,
    lineWidth: number,
    color: string,
  ) => {
    ctx.lineWidth = lineWidth;
    ctx.strokeStyle = color;
    ctx.stroke(road.all);
  };

  const dashes = (
    ctx: CanvasRenderingContext2D,
    road: Road,
    lineWidth: number,
    color: string,
    pattern: number[],
  ) => {
    ctx.lineWidth = lineWidth;
    ctx.strokeStyle = color;
    ctx.setLineDash(pattern);
    for (const stretch of road.stretches) {
      ctx.lineDashOffset = stretch.offset;
      ctx.stroke(stretch.path);
    }
    ctx.setLineDash([]);
    ctx.lineDashOffset = 0;
  };

  /** Water fills the loop; the banks are wide strokes laid over its edge. */
  function drawLake(ctx: CanvasRenderingContext2D, road: Road) {
    if (!theme.lake) return;
    ctx.save();
    // The banks are only inside the loop.
    ctx.clip(path);
    ctx.fillStyle = theme.lake.water;
    ctx.fill(path);
    stroke(ctx, road, SHORE * 2 + 3, theme.lake.ripple);
    stroke(ctx, road, SHORE * 2, theme.lake.shore);
    stroke(ctx, road, SHORE * 2 - 8, theme.ground);
    ctx.restore();
  }

  function drawBoats(ctx: CanvasRenderingContext2D) {
    for (const boat of scenery.boats) {
      ctx.save();
      ctx.translate(boat.x, boat.y);
      ctx.rotate(boat.heading);
      ctx.lineWidth = OUTLINE * 1.5;
      ctx.strokeStyle = INK;
      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.ellipse(0, 0, 3.2, 1.7, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#ff7a59";
      ctx.beginPath();
      ctx.ellipse(-0.6, 0, 1.4, 0.9, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
  }

  /** Guardrails are the edges left showing around the road surface. */
  function drawRoad(ctx: CanvasRenderingContext2D, road: Road) {
    ctx.lineJoin = "round";
    ctx.lineCap = "round";
    stroke(ctx, road, track.width + 6, theme.verge);
    if (detail.railDetail) {
      stroke(ctx, road, track.width + 2.4, INK);
      stroke(ctx, road, track.width + 1.8, theme.rail);
      ctx.lineCap = "butt";
      dashes(ctx, road, track.width + 1.8, theme.railPost, [0.6, 3.4]);
      ctx.lineCap = "round";
      stroke(ctx, road, track.width + 0.3, INK);
    } else {
      stroke(ctx, road, track.width + 1.8, theme.rail);
    }
    stroke(ctx, road, track.width, theme.roadEdge);
    stroke(ctx, road, track.width - 0.7, theme.road);
    dashes(ctx, road, 0.35, theme.roadLine, [4, 6]);
  }

  function drawMarks(ctx: CanvasRenderingContext2D, effects: Effects) {
    ctx.beginPath();
    for (const mark of effects.marks) {
      ctx.moveTo(mark.x1, mark.y1);
      ctx.lineTo(mark.x2, mark.y2);
    }
    ctx.lineWidth = 0.36;
    ctx.lineCap = "butt";
    ctx.strokeStyle = "rgba(20, 22, 30, 0.45)";
    ctx.stroke();
  }

  function drawSmoke(ctx: CanvasRenderingContext2D, effects: Effects) {
    for (const puff of effects.puffs) {
      const age = puff.age / puff.life;
      const radius = 0.7 + age * 2;
      ctx.globalAlpha = 0.65 * (1 - age);
      ctx.drawImage(smoke, puff.x - radius, puff.y - radius, radius * 2, radius * 2);
    }
    ctx.globalAlpha = 1;
  }

  /** Drawn after the darkness, so that sparks glow at night. */
  function drawHits(ctx: CanvasRenderingContext2D, effects: Effects) {
    ctx.beginPath();
    for (const spark of effects.sparks) {
      ctx.moveTo(spark.x, spark.y);
      ctx.lineTo(spark.x - spark.vx * 0.05, spark.y - spark.vy * 0.05);
    }
    ctx.lineCap = "round";
    ctx.lineWidth = 0.45;
    ctx.strokeStyle = "#ff8a1f";
    ctx.stroke();
    ctx.lineWidth = 0.2;
    ctx.strokeStyle = "#fff3b0";
    ctx.stroke();

    const burst = effects.burst;
    if (!burst) return;
    const size = 1 + (burst.age / BURST_SECONDS) * 1.4;
    ctx.beginPath();
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      const r = size * (i & 1 ? 0.45 : 1);
      ctx.lineTo(burst.x + Math.cos(a) * r, burst.y + Math.sin(a) * r);
    }
    ctx.closePath();
    ctx.lineJoin = "round";
    ctx.lineWidth = OUTLINE;
    ctx.strokeStyle = INK;
    ctx.stroke();
    ctx.fillStyle = YELLOW;
    ctx.fill();
  }

  function enter(ctx: CanvasRenderingContext2D, camera: Camera) {
    ctx.save();
    ctx.translate(camera.screenX, camera.screenY);
    ctx.rotate(camera.rotation);
    ctx.scale(camera.scale, camera.scale);
    ctx.translate(-camera.x, -camera.y);
  }

  return {
    draw(ctx: CanvasRenderingContext2D, frame: Frame) {
      const { camera, car, effects, width, height } = frame;
      // Distance to the farthest screen corner, however the view is turned.
      const reach =
        Math.hypot(
          Math.max(camera.screenX, width - camera.screenX),
          Math.max(camera.screenY, height - camera.screenY),
        ) / camera.scale;
      const road = nearbyRoad(camera, reach);
      const seen = (x: number, y: number, size: number) =>
        Math.hypot(x - camera.x, y - camera.y) < reach + size;

      ctx.fillStyle = theme.ground;
      ctx.fillRect(0, 0, width, height);

      enter(ctx, camera);
      if (detail.ground) drawGround(ctx, camera.x, camera.y, reach);
      drawLake(ctx, road);
      if (detail.ground) drawBoats(ctx);
      drawRoad(ctx, road);

      drawLine(ctx, track, track.startDistance, true);
      if (!track.closed) {
        track.sectionEnds.forEach((end, i) =>
          drawLine(
            ctx,
            track,
            track.startDistance + end,
            i === track.sectionEnds.length - 1,
          ),
        );
      }

      drawMarks(ctx, effects);
      if (frame.bot) drawMarks(ctx, frame.bot.effects);
      for (const sign of scenery.signs) {
        if (seen(sign.x, sign.y, 2)) drawSign(ctx, sign);
      }
      forNear(scenery.trees, camera.x, camera.y, reach, (tree) => {
        if (!detail.allTrees && tree.variant) return;
        if (!seen(tree.x, tree.y, tree.radius)) return;
        ctx.drawImage(
          trees.get(tree.kind, tree.variant),
          tree.x - tree.radius,
          tree.y - tree.radius,
          tree.radius * 2,
          tree.radius * 2,
        );
      });

      if (detail.smoke) {
        drawSmoke(ctx, effects);
        if (frame.bot) drawSmoke(ctx, frame.bot.effects);
      }

      const drawVehicle = (pose: Pose, id: CarId) => {
        ctx.save();
        ctx.translate(pose.x, pose.y);
        ctx.rotate(pose.heading);
        // A soft shadow lifts the car off the road.
        if (detail.extras) {
          ctx.fillStyle = "rgba(10, 14, 24, 0.3)";
          ctx.beginPath();
          ctx.roundRect(-2.1, -0.85, 4.5, 2.1, 0.7);
          ctx.fill();
        }
        drawCar(ctx, id);
        ctx.restore();
      };

      if (frame.bot && botCar) drawVehicle(frame.bot.pose, botCar);
      drawVehicle(car, carId);

      if (mist) {
        ctx.globalAlpha = 0.28;
        forNear(scenery.mist, camera.x, camera.y, reach, ({ x, y, radius }) => {
          ctx.drawImage(mist, x - radius, y - radius, radius * 2, radius * 2);
        });
        ctx.globalAlpha = 1;
      }
      ctx.restore();

      drawNight?.(ctx, frame);

      enter(ctx, camera);
      drawHits(ctx, effects);
      ctx.restore();
    },
  };
}
