/**
 * The one audio context of the game, with the master volume. Browsers block sound
 * until the player clicks or presses a key, so nothing exists until `unlock`.
 */
export interface SoundSettings {
  /** 0 to 1. */
  volume: number;
  muted: boolean;
}

export const DEFAULT_SOUND: SoundSettings = { volume: 0.7, muted: false };

export interface Output {
  context: AudioContext;
  /** Connect sounds here; volume and mute apply to it. */
  master: GainNode;
  /** One second of white noise, for tyres and impacts. */
  noise: AudioBuffer;
}

/** Squared, because loudness is not heard in a straight line. */
export const masterGain = ({ volume, muted }: SoundSettings): number =>
  muted ? 0 : volume * volume;

export function createAudio(
  createContext: () => AudioContext = () => new AudioContext(),
) {
  let output: Output | null = null;
  let settings = DEFAULT_SOUND;
  /** The tab is hidden: stay silent even if a key press arrives. */
  let suspended = false;

  const build = (): Output | null => {
    try {
      const context = createContext();
      // Keeps several loud sounds together from distorting.
      const limiter = context.createDynamicsCompressor();
      limiter.connect(context.destination);
      const master = context.createGain();
      master.gain.value = masterGain(settings);
      master.connect(limiter);
      const noise = context.createBuffer(1, context.sampleRate, context.sampleRate);
      const samples = noise.getChannelData(0);
      for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
      return { context, master, noise };
    } catch {
      // No audio support: the game is simply silent.
      return null;
    }
  };

  const resumeContext = () => {
    if (!suspended && output && output.context.state !== "running") {
      output.context.resume().catch(() => {});
    }
  };

  return {
    /** Call from a click or key press. Safe to call every time. */
    unlock() {
      output ??= build();
      resumeContext();
    },
    /** Null until the first click or key press. */
    output: () => output,
    setSettings(next: SoundSettings) {
      settings = next;
      output?.master.gain.setTargetAtTime(
        masterGain(next),
        output.context.currentTime,
        0.02,
      );
    },
    /** Stops all sound while the tab is hidden. */
    suspend() {
      suspended = true;
      output?.context.suspend().catch(() => {});
    },
    resume() {
      suspended = false;
      resumeContext();
    },
  };
}

export type Audio = ReturnType<typeof createAudio>;

export const audio = createAudio();
