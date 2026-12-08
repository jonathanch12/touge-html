/**
 * The sounds of one race: engine, tyres, guardrail hits and the countdown.
 * It only listens to the session, so it can never affect handling or times.
 */
import type { CarId } from "../../lib/courses";
import { speedOf, STEP, type CarInput } from "../core/car";
import { IMPACT_SPEED } from "../core/collision";
import { clamp } from "../core/math";
import type { Session } from "../race/session";
import { countdownCue, nextGear, revs, screechLevel, VOICES, type Voice } from "./model";
import { playCountdown, playImpact } from "./sounds";
import { audio as gameAudio, type Audio, type Output } from "./system";

/** Shortest time between two impact sounds, so a scrape does not rattle. */
const IMPACT_GAP = 0.15;
/** How long the engine note takes to follow a change, in seconds. */
const SMOOTH = 0.04;

/** The continuous sounds. Built once, then only their levels and pitch change. */
function buildNodes({ context, master, noise }: Output, voice: Voice) {
  const sources: AudioScheduledSourceNode[] = [];
  const gain = (value: number, destination: AudioNode | AudioParam) => {
    const node = context.createGain();
    node.gain.value = value;
    // connect() has separate signatures for nodes and parameters.
    node.connect(destination as AudioNode);
    return node;
  };
  const oscillator = (type: OscillatorType, destination: AudioNode) => {
    const node = context.createOscillator();
    node.type = type;
    node.connect(destination);
    node.start();
    sources.push(node);
    return node;
  };
  const filter = (type: BiquadFilterType, hz: number, q: number, to: AudioNode) => {
    const node = context.createBiquadFilter();
    node.type = type;
    node.frequency.value = hz;
    node.Q.value = q;
    node.connect(to);
    return node;
  };

  // Everything in the race goes through here, so pausing silences it at once.
  const bus = gain(1, master);

  const engine = gain(0, bus);
  const pulse = gain(1 - voice.burble / 2, engine);
  const muffle = filter("lowpass", voice.muffle[0], 1, pulse);
  const layers = voice.layers.map(([type, ratio, level]) => {
    const node = oscillator(type, gain(level, muffle));
    return { node, ratio };
  });
  // Wobbles the engine's level for the uneven burble.
  const lfo = oscillator("sine", gain(voice.burble / 2, pulse.gain));

  const whistle = gain(0, bus);
  const turbo = oscillator("sine", whistle);

  const tyres = gain(0, bus);
  const hiss = context.createBufferSource();
  hiss.buffer = noise;
  hiss.loop = true;
  hiss.connect(filter("bandpass", 1150, 9, gain(1.4, tyres)));
  hiss.connect(filter("bandpass", 2300, 12, gain(0.7, tyres)));
  hiss.start();
  sources.push(hiss);

  return {
    bus,
    engine,
    muffle,
    layers,
    lfo,
    whistle,
    turbo,
    tyres,
    destroy() {
      for (const source of sources) source.stop();
      bus.disconnect();
    },
  };
}

export function createRaceSound(car: CarId, audio: Audio = gameAudio) {
  const voice = VOICES[car];
  let nodes: ReturnType<typeof buildNodes> | null = null;
  let gear = 0;
  /** Time left in the dip in power while changing gear. */
  let shift = 0;
  let sinceImpact = IMPACT_GAP;
  let paused = false;

  const ensure = () => {
    const output = audio.output();
    if (!output) return null;
    if (!nodes) {
      nodes = buildNodes(output, voice);
      nodes.bus.gain.value = paused ? 0 : 1;
    }
    return { output, nodes };
  };

  const setPaused = (value: boolean) => {
    paused = value;
    const output = audio.output();
    if (!output || !nodes) return;
    nodes.bus.gain.setTargetAtTime(value ? 0 : 1, output.context.currentTime, 0.015);
  };

  return {
    /** Call after every physics step. */
    step(session: Session, input: CarInput, impact: number, maxSpeed: number) {
      const built = ensure();
      if (!built) return;
      const { output, nodes } = built;
      const now = output.context.currentTime;
      const set = (param: AudioParam, value: number, smooth = SMOOTH) =>
        param.setTargetAtTime(value, now, smooth);

      const speed = speedOf(session.car);
      const next = nextGear(gear, speed, maxSpeed);
      if (next > gear) shift = 0.12;
      gear = next;
      shift = Math.max(0, shift - STEP);

      const driving = session.phase === "racing";
      const power = driving && input.throttle && !input.brake;
      const screech = screechLevel(session.car);
      // Spinning wheels lift the revs during a drift.
      const rev = clamp(revs(gear, speed, maxSpeed) + (power ? screech * 0.12 : 0), 0, 1);
      const hz = voice.idleHz + (voice.redlineHz - voice.idleHz) * rev;
      for (const layer of nodes.layers) set(layer.node.frequency, hz * layer.ratio);
      set(nodes.lfo.frequency, hz / 4);
      const [low, high] = voice.muffle;
      set(nodes.muffle.frequency, low + (high - low) * rev * (power ? 1 : 0.6));

      // After the finish the engine dies away once the car has stopped.
      const stopped = session.phase === "finished" && speed < 2;
      const load = shift > 0 ? 0.55 : power ? 1 : 0.6;
      set(
        nodes.engine.gain,
        stopped ? 0 : (0.1 + rev * 0.07) * load,
        stopped ? 0.5 : SMOOTH,
      );
      set(nodes.turbo.frequency, 1800 + rev * 3200, 0.12);
      set(nodes.whistle.gain, power ? voice.turbo * rev * rev * 0.025 : 0, 0.15);
      set(nodes.tyres.gain, screech * 0.3, screech ? 0.03 : 0.08);

      sinceImpact += STEP;
      if (impact > IMPACT_SPEED && sinceImpact >= IMPACT_GAP) {
        sinceImpact = 0;
        playImpact(output, nodes.bus, clamp(impact / 18, 0, 1));
      }
      const cue = countdownCue(session);
      if (cue) playCountdown(output, nodes.bus, cue);
    },
    setPaused,
    /** A new run: first gear, no screech, not paused. */
    reset() {
      gear = 0;
      shift = 0;
      sinceImpact = IMPACT_GAP;
      const output = audio.output();
      if (output && nodes) {
        const now = output.context.currentTime;
        for (const param of [nodes.tyres.gain, nodes.whistle.gain]) {
          param.cancelScheduledValues(now);
          param.setValueAtTime(0, now);
        }
      }
      setPaused(false);
    },
    destroy() {
      nodes?.destroy();
      nodes = null;
    },
  };
}
