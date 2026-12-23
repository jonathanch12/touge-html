/**
 * Runs a race on a canvas: fixed 60 Hz physics, drawing at the screen's rate.
 * Independent of React; the UI talks to it through the returned controls.
 */
import type { BotDifficulty, CarId } from "../lib/courses";
import { createRaceSound } from "./audio/race";
import { speedOf, STEP } from "./core/car";
import type { Handling } from "./core/handling";
import { lerp, lerpAngle } from "./core/math";
import { createKeyboard } from "./input/keyboard";
import { createTouchInput, mergeInput, type Control } from "./input/touch";
import {
  createSession,
  getResult,
  getVsBotResult,
  stepSession,
  type Phase,
  type Result,
  type VsBotResult,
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
  vsResult: VsBotResult | null;
  /** True in VS Bot when the player finished first and we are waiting up to 5 s for the bot. */
  waitingForBot: boolean;
}

export interface BotRaceOptions {
  difficulty: BotDifficulty;
  car: CarId;
  handling: Handling;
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
  /** Present in VS Bot mode. */
  bot?: BotRaceOptions;
  /** A countdown has begun: at the start and on every restart. */
  onRunStart: () => void;
  /** Called once for each completed Time Trial run. */
  onFinish: (result: Result) => void;
  /** Called once for each completed VS Bot run. */
  onVsFinish?: (result: VsBotResult) => void;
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
    createScene({
      track,
      car: options.car,
      botCar: options.bot?.car,
      night: options.night,
      quality,
    });
  let scene = buildScene();
  // The player's choice stays through restarts and retries.
  let lights = true;
  /** Touch buttons are on screen. */
  let touchShown = false;
  const touch = createTouchInput();
  let effects = createEffects();
  let botEffects = options.bot ? createEffects() : null;
  let braking = false;
  let pedalThrottle = 0;
  let pedalBrake = 0;
  let cameraMode = options.cameraMode;
  let session = createSession(track, options.bot?.difficulty);
  let paused = false;
  let previous: Pose = { ...session.car };
  let previousBot: Pose | null = session.bot ? { ...session.bot.car } : null;
  let cameraAngle = session.car.heading;
  // Eases after the car's nose, which a rail hit can turn in an instant.
  let mapAngle = session.car.heading;
  let accumulator = 0;
  let lastTime: number | null = null;
  let frame = 0;
  let announced = "";
  const sound = createRaceSound(options.car);

  const announce = () => {
    const waitingForBot = Boolean(
      session.bot &&
      session.phase === "racing" &&
      session.playerFinishedSteps !== null &&
      session.bot.finishedSteps === null,
    );
    const key = `${session.phase}:${paused}:${waitingForBot}`;
    if (key === announced) return;
    announced = key;
    const result = getResult(session);
    const vsResult = getVsBotResult(session);
    options.onChange({ phase: session.phase, paused, result, vsResult, waitingForBot });
    if (result) options.onFinish(result);
    if (vsResult) options.onVsFinish?.(vsResult);
  };

  const restart = () => {
    session = createSession(track, options.bot?.difficulty);
    previous = { ...session.car };
    previousBot = session.bot ? { ...session.bot.car } : null;
    effects = createEffects();
    botEffects = options.bot ? createEffects() : null;
    braking = false;
    pedalThrottle = 0;
    pedalBrake = 0;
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
    const botPose =
      session.bot && previousBot
        ? {
            x: lerp(previousBot.x, session.bot.car.x, alpha),
            y: lerp(previousBot.y, session.bot.car.y, alpha),
            heading: lerpAngle(previousBot.heading, session.bot.car.heading, alpha),
          }
        : undefined;
    const camera = followCamera(
      pose,
      cameraAngle,
      speedOf(car),
      handling.maxSpeed,
      cameraMode,
      width,
      height,
    );
    scene.draw(ctx, {
      camera,
      car: pose,
      braking,
      lights,
      effects,
      bot:
        botPose && session.bot && botEffects
          ? { pose: botPose, braking: session.bot.braking, effects: botEffects }
          : undefined,
      width,
      height,
    });
    const mapPose = { x: pose.x, y: pose.y, heading: mapAngle };
    drawHud(
      ctx,
      session,
      hud,
      mapPose,
      width,
      height,
      touchShown,
      {
        throttle: pedalThrottle,
        brake: pedalBrake,
      },
      botPose,
    );
  };

  const tick = (time: number) => {
    const elapsed = lastTime === null ? 0 : Math.min((time - lastTime) / 1000, MAX_FRAME);
    lastTime = time;
    if (!paused) {
      accumulator += elapsed;
      while (accumulator >= STEP) {
        const { x, y, heading } = session.car;
        previous = { x, y, heading };
        if (session.bot) {
          previousBot = {
            x: session.bot.car.x,
            y: session.bot.car.y,
            heading: session.bot.car.heading,
          };
        }
        const input = mergeInput(keyboard.read(), touch.read());
        const impact = stepSession(
          session,
          input,
          handling,
          options.bot?.handling ?? handling,
        );
        braking =
          session.phase === "racing" &&
          session.playerFinishedSteps === null &&
          !session.playerDnf &&
          input.brake;
        stepEffects(effects, session.car, track, session.trackIndex, impact);
        if (session.bot && botEffects) {
          stepEffects(botEffects, session.bot.car, track, session.bot.trackIndex, 0);
        }
        sound.step(session, input, impact, handling.maxSpeed);
        accumulator -= STEP;
      }
      const liveInput = mergeInput(keyboard.read(), touch.read());
      const activeThrottle = session.phase !== "finished" && liveInput.throttle ? 1 : 0;
      const activeBrake = session.phase !== "finished" && liveInput.brake ? 1 : 0;
      const rampStep = elapsed * 10;
      pedalThrottle =
        activeThrottle > pedalThrottle
          ? Math.min(1, pedalThrottle + rampStep)
          : Math.max(0, pedalThrottle - rampStep);
      pedalBrake =
        activeBrake > pedalBrake
          ? Math.min(1, pedalBrake + rampStep)
          : Math.max(0, pedalBrake - rampStep);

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
