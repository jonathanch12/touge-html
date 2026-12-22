/** Short sounds, generated in code. */
import type { Output } from "./system";

interface Tone {
  type: OscillatorType;
  hz: number;
  /** Pitch at the end, if it slides. */
  endHz?: number;
  seconds: number;
  level: number;
  /** Share of the time at full level before dying away. */
  hold?: number;
}

/**
 * A level that rises at once, holds if asked, and dies away. Returns the node
 * to feed the sound into.
 */
function envelope(
  { context }: Output,
  destination: AudioNode,
  level: number,
  seconds: number,
  hold = 0,
): GainNode {
  const now = context.currentTime;
  const gain = context.createGain();
  gain.gain.setValueAtTime(0, now);
  gain.gain.linearRampToValueAtTime(level, now + 0.005);
  if (hold) gain.gain.setValueAtTime(level, now + seconds * hold);
  gain.gain.exponentialRampToValueAtTime(0.001, now + seconds);
  gain.connect(destination);
  return gain;
}

// A suspended context would hold these back and play them all later.
const ready = (output: Output | null): output is Output =>
  output?.context.state === "running";

function tone(output: Output, destination: AudioNode, options: Tone) {
  const { context } = output;
  const { type, hz, endHz, seconds, level, hold } = options;
  const now = context.currentTime;
  const oscillator = context.createOscillator();
  oscillator.type = type;
  oscillator.frequency.setValueAtTime(hz, now);
  if (endHz) oscillator.frequency.exponentialRampToValueAtTime(endHz, now + seconds);
  oscillator.connect(envelope(output, destination, level, seconds, hold));
  oscillator.start(now);
  oscillator.stop(now + seconds);
}

/** The beep for 3, 2 and 1, or the higher, longer one for GO. */
export function playCountdown(
  output: Output | null,
  destination: AudioNode,
  cue: "count" | "go",
) {
  if (!ready(output)) return;
  const go = cue === "go";
  tone(output, destination, {
    type: "square",
    hz: go ? 880 : 440,
    seconds: go ? 0.55 : 0.18,
    level: 0.2,
    hold: 0.65,
  });
}

/** A crunch and a thump, louder for a harder hit. `strength` is 0 to 1. */
export function playImpact(
  output: Output | null,
  destination: AudioNode,
  strength: number,
) {
  if (!ready(output)) return;
  const { context, noise } = output;
  const now = context.currentTime;
  const source = context.createBufferSource();
  source.buffer = noise;
  const filter = context.createBiquadFilter();
  filter.type = "lowpass";
  filter.frequency.value = 900 + strength * 2200;
  source.connect(filter);
  filter.connect(envelope(output, destination, 0.25 + strength * 0.55, 0.22));
  source.start(now, Math.random() * 0.5);
  source.stop(now + 0.22);
  tone(output, destination, {
    type: "sine",
    hz: 140,
    endHz: 45,
    seconds: 0.2,
    level: 0.3 + strength * 0.5,
  });
}

/**
 * Crisp Japanese arcade-racer menu blip: filtered square-wave pitch snap with a
 * subtle sub-harmonic body and microswitch noise tick.
 */
export function playClick(output: Output | null) {
  if (!ready(output)) return;
  const { context, master, noise } = output;
  const now = context.currentTime;
  const duration = 0.068;

  // Resonant lowpass filter tames raw square harmonics into a clean NAOMI-era synth chirp.
  const filter = context.createBiquadFilter();
  filter.type = "lowpass";
  filter.Q.value = 2.2;
  filter.frequency.setValueAtTime(4200, now);
  filter.frequency.exponentialRampToValueAtTime(1600, now + duration);

  const mainGain = context.createGain();
  mainGain.gain.setValueAtTime(0, now);
  mainGain.gain.linearRampToValueAtTime(0.18, now + 0.002);
  mainGain.gain.setValueAtTime(0.16, now + 0.018);
  mainGain.gain.exponentialRampToValueAtTime(0.001, now + duration);

  filter.connect(mainGain);
  mainGain.connect(master);

  // Primary digital pulse: quick upward pitch snap (E6 -> A6).
  const lead = context.createOscillator();
  lead.type = "square";
  lead.frequency.setValueAtTime(1320, now);
  lead.frequency.exponentialRampToValueAtTime(1760, now + 0.016);
  lead.connect(filter);
  lead.start(now);
  lead.stop(now + duration);

  // Subtle lower harmonic for punchy arcade cabinet body.
  const body = context.createOscillator();
  body.type = "triangle";
  body.frequency.setValueAtTime(880, now);
  body.frequency.exponentialRampToValueAtTime(1175, now + 0.016);
  const bodyGain = context.createGain();
  bodyGain.gain.setValueAtTime(0, now);
  bodyGain.gain.linearRampToValueAtTime(0.1, now + 0.002);
  bodyGain.gain.exponentialRampToValueAtTime(0.001, now + 0.045);
  body.connect(bodyGain);
  bodyGain.connect(master);
  body.start(now);
  body.stop(now + 0.045);

  // Microswitch click transient at t = 0.
  const tick = context.createBufferSource();
  tick.buffer = noise;
  const hp = context.createBiquadFilter();
  hp.type = "highpass";
  hp.frequency.value = 2600;
  const tickGain = context.createGain();
  tickGain.gain.setValueAtTime(0.07, now);
  tickGain.gain.exponentialRampToValueAtTime(0.001, now + 0.014);
  tick.connect(hp);
  hp.connect(tickGain);
  tickGain.connect(master);
  tick.start(now, Math.random() * 0.5);
  tick.stop(now + 0.014);
}
