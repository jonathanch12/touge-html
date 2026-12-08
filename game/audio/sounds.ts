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

/** A soft blip for menu buttons. */
export function playClick(output: Output | null) {
  if (!ready(output)) return;
  tone(output, output.master, {
    type: "triangle",
    hz: 660,
    endHz: 990,
    seconds: 0.08,
    level: 0.2,
  });
}
