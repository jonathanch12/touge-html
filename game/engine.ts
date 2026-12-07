/**
 * Runs a race on a canvas: fixed 60 Hz physics, drawing at the screen's rate.
 * Independent of React; the UI talks to it through the returned controls.
 */
import { speedOf, STEP } from "./core/car";
import type { Handling } from "./core/handling";
import { lerp, lerpAngle } from "./core/math";
import { createKeyboard } from "./input/keyboard";
import {
  createSession,
  getResult,
  stepSession,
  type Phase,
  type Result,
} from "./race/session";
import { drawHud, type HudInfo } from "./render/hud";
import {
  cameraTarget,
  centreLine,
  drawWorld,
  followCamera,
  type CameraMode,
  type Pose,
} from "./render/world";
import type { Track } from "./track/track";

export interface RaceState {
  phase: Phase;
  paused: boolean;
  result: Result | null;
}

export interface RaceOptions {
  canvas: HTMLCanvasElement;
  track: Track;
  /** Read every step, so the tuning panel can change values live. */
  handling: Handling;
  hud: HudInfo;
  cameraMode: CameraMode;
  carColor: string;
  /** A countdown has begun: at the start and on every restart. */
  onRunStart: () => void;
  /** Called once for each completed run. */
  onFinish: (result: Result) => void;
  onChange: (state: RaceState) => void;
  onCameraChange: (mode: CameraMode) => void;
}

/** Longest gap simulated in one frame, so a stall does not fast-forward the car. */
const MAX_FRAME = 0.25;

export function createRace(options: RaceOptions) {
  const { canvas, track, handling, hud } = options;
  const ctx = canvas.getContext("2d")!;
  const path = centreLine(track);
  let cameraMode = options.cameraMode;
  let session = createSession(track);
  let paused = false;
  let previous: Pose = { ...session.car };
  let cameraAngle = session.car.heading;
  let accumulator = 0;
  let lastTime: number | null = null;
  let frame = 0;
  let announced = "";

  const announce = () => {
    const key = `${session.phase}:${paused}`;
    if (key === announced) return;
    announced = key;
    const result = getResult(session);
    options.onChange({ phase: session.phase, paused, result });
    if (result) options.onFinish(result);
  };

  const restart = () => {
    session = createSession(track);
    previous = { ...session.car };
    cameraAngle = session.car.heading;
    paused = false;
    accumulator = 0;
    announced = "";
    options.onRunStart();
    announce();
  };
  const setPaused = (value: boolean) => {
    if (session.phase === "finished") return;
    paused = value;
    keyboard.clear();
    announce();
  };
  const setCameraMode = (mode: CameraMode) => {
    cameraMode = mode;
    options.onCameraChange(mode);
  };

  const keyboard = createKeyboard({
    onRestart: restart,
    onPause: () => setPaused(!paused),
    onCamera: () => setCameraMode(cameraMode === "rotate" ? "fixed" : "rotate"),
  });

  const onVisibility = () => {
    if (document.hidden) setPaused(true);
  };
  document.addEventListener("visibilitychange", onVisibility);

  const resize = () => {
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(canvas.clientWidth * ratio);
    canvas.height = Math.round(canvas.clientHeight * ratio);
  };
  const observer = new ResizeObserver(resize);
  observer.observe(canvas);
  resize();

  const draw = (alpha: number) => {
    const { car } = session;
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    if (!width || !height) return;
    ctx.setTransform(canvas.width / width, 0, 0, canvas.height / height, 0, 0);
    // Blend the last two physics steps for smooth motion on fast screens.
    const pose = {
      x: lerp(previous.x, car.x, alpha),
      y: lerp(previous.y, car.y, alpha),
      heading: lerpAngle(previous.heading, car.heading, alpha),
    };
    const camera = followCamera(
      pose,
      cameraAngle,
      speedOf(car),
      handling.maxSpeed,
      cameraMode,
      width,
      height,
    );
    drawWorld(ctx, track, path, camera, pose, options.carColor, width, height);
    drawHud(ctx, session, hud, path, width, height);
  };

  const tick = (time: number) => {
    const elapsed = lastTime === null ? 0 : Math.min((time - lastTime) / 1000, MAX_FRAME);
    lastTime = time;
    if (!paused) {
      accumulator += elapsed;
      while (accumulator >= STEP) {
        const { x, y, heading } = session.car;
        previous = { x, y, heading };
        stepSession(session, keyboard.read(), handling);
        accumulator -= STEP;
      }
      const { heading, vx, vy } = session.car;
      cameraAngle = lerpAngle(
        cameraAngle,
        cameraTarget(heading, vx, vy),
        1 - Math.exp(-elapsed * 6),
      );
    }
    announce();
    draw(paused ? 1 : accumulator / STEP);
    frame = requestAnimationFrame(tick);
  };
  frame = requestAnimationFrame(tick);
  options.onRunStart();

  return {
    restart,
    setPaused,
    setCameraMode,
    destroy() {
      cancelAnimationFrame(frame);
      observer.disconnect();
      document.removeEventListener("visibilitychange", onVisibility);
      keyboard.destroy();
    },
  };
}

export type Race = ReturnType<typeof createRace>;
