/**
 * Runs a race on a canvas: fixed 60 Hz physics, drawing at the screen's rate.
 * Independent of React; the UI talks to it through the returned controls.
 */
import type { CarId } from "../lib/courses";
import { createRaceSound } from "./audio/race";
import { speedOf, STEP } from "./core/car";
import type { Handling } from "./core/handling";
import { lerp, lerpAngle } from "./core/math";
import { createKeyboard } from "./input/keyboard";
import { createTouchInput, mergeInput, type Control } from "./input/touch";
import {
  createSession,
  getResult,
  stepSession,
  type Phase,
  type Result,
} from "./race/session";
import { createEffects, stepEffects } from "./render/effects";
import { drawHud, type HudInfo } from "./render/hud";
import { pixelRatio, type Quality } from "./render/quality";
import {
  cameraTarget,
  createScene,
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
  car: CarId;
  night: boolean;
  quality: Quality;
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
  const { canvas, track, handling } = options;
  let hud = options.hud;
  const ctx = canvas.getContext("2d")!;
  let quality = options.quality;
  const buildScene = () =>
    createScene({ track, car: options.car, night: options.night, quality });
  let scene = buildScene();
  // The player's choice stays through restarts and retries.
  let lights = true;
  /** Touch buttons are on screen. */
  let touchShown = false;
  const touch = createTouchInput();
  let effects = createEffects();
  let braking = false;
  let cameraMode = options.cameraMode;
  let session = createSession(track);
  let paused = false;
  let previous: Pose = { ...session.car };
  let cameraAngle = session.car.heading;
  // Eases after the car's nose, which a rail hit can turn in an instant.
  let mapAngle = session.car.heading;
  let accumulator = 0;
  let lastTime: number | null = null;
  let frame = 0;
  let announced = "";
  const sound = createRaceSound(options.car);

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
    effects = createEffects();
    braking = false;
    touch.clear();
    cameraAngle = session.car.heading;
    mapAngle = session.car.heading;
    paused = false;
    accumulator = 0;
    announced = "";
    sound.reset();
    options.onRunStart();
    announce();
  };
  const setPaused = (value: boolean) => {
    if (session.phase === "finished") return;
    paused = value;
    sound.setPaused(value);
    keyboard.clear();
    touch.clear();
    announce();
  };
  const setCameraMode = (mode: CameraMode) => {
    cameraMode = mode;
    options.onCameraChange(mode);
  };

  const toggleLights = () => {
    // Only at night: by day the lights are not used.
    if (options.night && !paused) lights = !lights;
  };

  const keyboard = createKeyboard({
    onLights: toggleLights,
    onRestart: restart,
    onPause: () => setPaused(!paused),
    onCamera: () => setCameraMode(cameraMode === "rotate" ? "fixed" : "rotate"),
  });

  const onVisibility = () => {
    if (document.hidden) setPaused(true);
  };
  document.addEventListener("visibilitychange", onVisibility);
  // as for held keys: a lifted finger may never be reported
  window.addEventListener("blur", touch.clear);

  const resize = () => {
    const ratio = pixelRatio(quality, window.devicePixelRatio);
    canvas.width = Math.round(canvas.clientWidth * ratio);
    canvas.height = Math.round(canvas.clientHeight * ratio);
  };
  const observer = new ResizeObserver(resize);
  observer.observe(canvas);
  resize();

  const setQuality = (value: Quality) => {
    if (value === quality) return;
    quality = value;
    scene = buildScene();
    resize();
  };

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
    scene.draw(ctx, { camera, car: pose, braking, lights, effects, width, height });
    const mapPose = { x: pose.x, y: pose.y, heading: mapAngle };
    drawHud(ctx, session, hud, mapPose, width, height, touchShown);
  };

  const tick = (time: number) => {
    const elapsed = lastTime === null ? 0 : Math.min((time - lastTime) / 1000, MAX_FRAME);
    lastTime = time;
    if (!paused) {
      accumulator += elapsed;
      while (accumulator >= STEP) {
        const { x, y, heading } = session.car;
        previous = { x, y, heading };
        const input = mergeInput(keyboard.read(), touch.read());
        const impact = stepSession(session, input, handling);
        braking = session.phase === "racing" && input.brake;
        stepEffects(effects, session.car, track, session.trackIndex, impact);
        sound.step(session, input, impact, handling.maxSpeed);
        accumulator -= STEP;
      }
      const { heading, vx, vy } = session.car;
      cameraAngle = lerpAngle(
        cameraAngle,
        cameraTarget(heading, vx, vy),
        1 - Math.exp(-elapsed * 6),
      );
      mapAngle = lerpAngle(
        mapAngle,
        lerpAngle(previous.heading, heading, accumulator / STEP),
        1 - Math.exp(-elapsed * 12),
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
    setQuality,
    toggleLights,
    /** A finger is on a touch button. */
    holdControl(finger: number, control: Control) {
      if (!paused) touch.hold(finger, control);
    },
    releaseControl: touch.release,
    /** Moves the HUD clear of the touch buttons. */
    setTouch(shown: boolean) {
      touchShown = shown;
    },
    /** The best time arrives from the server, after the race has begun. */
    setPersonalBest(label: string) {
      hud = { ...hud, personalBest: label };
    },
    destroy() {
      cancelAnimationFrame(frame);
      observer.disconnect();
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("blur", touch.clear);
      keyboard.destroy();
      sound.destroy();
    },
  };
}

export type Race = ReturnType<typeof createRace>;
