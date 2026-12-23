/**
 * Night: the finished day scene is darkened, with holes where lights shine.
 * The darkness is drawn on a small canvas and stretched, which keeps it cheap.
 */
import { CAR_LENGTH } from "../core/car";
import { pointAt, type Track } from "../track/track";
import type { Detail } from "./quality";
import { forNear, type Scenery } from "./scenery";
import { beam, glow } from "./sprites";
import type { Camera, Pose } from "./world";

const DARKNESS = "rgba(8, 14, 42, 0.72)";
const BEAM_LENGTH = 38;
const BEAM_WIDTH = 34;

export interface NightFrame {
  camera: Camera;
  car: Pose;
  braking: boolean;
  /** The car's lights. Off, only the brake lights still work. */
  lights: boolean;
  /** Optional bot rival car (headlights always on at night). */
  bot?: { pose: Pose; braking: boolean };
  width: number;
  height: number;
}

export function createNight(track: Track, scenery: Scenery, detail: Detail) {
  // Screen pixels per darkness pixel. Light edges are soft, so this hardly shows.
  const shrinkBy = detail.nightShrink;
  const canvas = document.createElement("canvas");
  const dark = canvas.getContext("2d")!;
  const lightCone = beam("255, 255, 255");
  const warmCone = beam("255, 226, 150");
  const hole = glow("255, 255, 255");
  const red = glow("255, 60, 50");
  const amber = glow("255, 190, 70");

  // Lamps beside the start, section and finish lines.
  const marks = track.closed ? [0] : [0, ...track.sectionEnds];
  const lamps = marks.flatMap((mark) => {
    const at = pointAt(track, track.startDistance + mark);
    return [-1, 1].map((side) => ({
      x: at.x - Math.sin(at.heading) * side * (track.width / 2 + 1),
      y: at.y + Math.cos(at.heading) * side * (track.width / 2 + 1),
    }));
  });

  /** Put a context into world coordinates, at `1 / shrink` of screen size. */
  const toWorld = (ctx: CanvasRenderingContext2D, camera: Camera, shrink: number) => {
    ctx.translate(camera.screenX / shrink, camera.screenY / shrink);
    ctx.rotate(camera.rotation);
    ctx.scale(camera.scale / shrink, camera.scale / shrink);
    ctx.translate(-camera.x, -camera.y);
  };

  const around = (
    ctx: CanvasRenderingContext2D,
    image: HTMLCanvasElement,
    x: number,
    y: number,
    radius: number,
  ) => ctx.drawImage(image, x - radius, y - radius, radius * 2, radius * 2);

  const cones = (ctx: CanvasRenderingContext2D, image: HTMLCanvasElement, car: Pose) => {
    ctx.save();
    ctx.translate(car.x, car.y);
    ctx.rotate(car.heading);
    for (const side of [-0.6, 0.6]) {
      ctx.drawImage(
        image,
        CAR_LENGTH / 2 - 0.4,
        side - BEAM_WIDTH / 2,
        BEAM_LENGTH,
        BEAM_WIDTH,
      );
    }
    ctx.restore();
  };

  return function drawNight(ctx: CanvasRenderingContext2D, frame: NightFrame) {
    const { camera, car, braking, lights, bot, width, height } = frame;
    const w = Math.ceil(width / shrinkBy);
    const h = Math.ceil(height / shrinkBy);
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    dark.globalCompositeOperation = "source-over";
    dark.clearRect(0, 0, w, h);
    dark.fillStyle = DARKNESS;
    dark.fillRect(0, 0, w, h);
    dark.save();
    dark.globalCompositeOperation = "destination-out";
    toWorld(dark, camera, shrinkBy);
    if (lights) cones(dark, lightCone, car);
    if (bot) cones(dark, lightCone, bot.pose);
    dark.globalAlpha = 0.7;
    if (lights) around(dark, hole, car.x, car.y, 8);
    if (bot) around(dark, hole, bot.pose.x, bot.pose.y, 8);
    for (const lamp of lamps) around(dark, hole, lamp.x, lamp.y, 13);
    dark.restore();
    ctx.drawImage(canvas, 0, 0, w * shrinkBy, h * shrinkBy);

    // Coloured light on top of the darkness.
    ctx.save();
    toWorld(ctx, camera, 1);
    ctx.globalCompositeOperation = "lighter";
    if (detail.beamTint) {
      ctx.globalAlpha = 0.08;
      if (lights) cones(ctx, warmCone, car);
      if (bot) cones(ctx, warmCone, bot.pose);
    }
    ctx.globalAlpha = 0.5;
    for (const lamp of lamps) around(ctx, amber, lamp.x, lamp.y, 2.5);

    const drawCarLights = (pose: Pose, isLightsOn: boolean, isBraking: boolean) => {
      const cos = Math.cos(pose.heading);
      const sin = Math.sin(pose.heading);
      const back = CAR_LENGTH / 2;
      for (const side of [-0.6, 0.6]) {
        if (isLightsOn || isBraking) {
          ctx.globalAlpha = isBraking ? 1 : 0.7;
          around(
            ctx,
            red,
            pose.x - cos * back - sin * side,
            pose.y - sin * back + cos * side,
            isBraking ? 1.7 : 1,
          );
        }
        if (!isLightsOn) continue;
        ctx.globalAlpha = 0.9;
        around(
          ctx,
          amber,
          pose.x + cos * (back - 0.1) - sin * side,
          pose.y + sin * (back - 0.1) + cos * side,
          0.8,
        );
      }
    };

    drawCarLights(car, lights, braking);
    if (bot) drawCarLights(bot.pose, true, bot.braking);

    // Reflectors only shine back the player car's own light, more brightly when closer.
    if (!lights) return ctx.restore();
    const reach = Math.hypot(width, height) / camera.scale;
    forNear(scenery.reflectors, camera.x, camera.y, reach, (spot) => {
      const distance = Math.hypot(spot.x - car.x, spot.y - car.y);
      ctx.globalAlpha = Math.max(0.35, 1 - distance / 70);
      around(ctx, amber, spot.x, spot.y, 0.7);
    });
    ctx.restore();
  };
}
