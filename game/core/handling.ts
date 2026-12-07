/**
 * Handling values shared by all cars (cars differ in looks only).
 * Units are metres, seconds and radians.
 * Changing these after release affects every leaderboard.
 */
export interface Handling {
  maxSpeed: number;
  acceleration: number;
  braking: number;
  reverseAcceleration: number;
  maxReverseSpeed: number;
  coastDeceleration: number;
  /** How quickly sideways sliding is cancelled while gripping. */
  grip: number;
  /** Largest sideways correction the tyres can give while gripping. */
  gripLimit: number;
  handbrakeGrip: number;
  handbrakeGripLimit: number;
  handbrakeDeceleration: number;
  /** How fast grip returns after the handbrake is released. */
  gripRecovery: number;
  turnRate: number;
  /** Extra turning allowed while drifting. */
  driftTurnBoost: number;
  steerResponse: number;
  /** How strongly the car straightens itself out of a slide. */
  selfAlign: number;
  /** Share of speed kept when the tyres redirect a slide (0 to 1). */
  driftSpeedKeep: number;
  /** Share of speed lost on a guardrail impact. */
  railSpeedCut: number;
  /** Acceleration multiplier during the guardrail penalty. */
  railAcceleration: number;
}

export const DEFAULT_HANDLING: Readonly<Handling> = Object.freeze({
  maxSpeed: 52,
  acceleration: 15,
  braking: 30,
  reverseAcceleration: 8,
  maxReverseSpeed: 12,
  coastDeceleration: 4,
  grip: 9,
  gripLimit: 30,
  handbrakeGrip: 2.2,
  handbrakeGripLimit: 12,
  handbrakeDeceleration: 5,
  gripRecovery: 2.2,
  turnRate: 2.5,
  driftTurnBoost: 1.9,
  steerResponse: 9,
  selfAlign: 1.6,
  driftSpeedKeep: 0.6,
  railSpeedCut: 0.3,
  railAcceleration: 0.5,
});

/** Slider ranges for the developer tuning panel. */
export const HANDLING_RANGES: Record<keyof Handling, [number, number, number]> = {
  maxSpeed: [20, 80, 1],
  acceleration: [5, 40, 0.5],
  braking: [10, 60, 1],
  reverseAcceleration: [2, 20, 0.5],
  maxReverseSpeed: [4, 25, 1],
  coastDeceleration: [0, 15, 0.5],
  grip: [2, 20, 0.5],
  gripLimit: [10, 60, 1],
  handbrakeGrip: [0.5, 8, 0.1],
  handbrakeGripLimit: [3, 30, 0.5],
  handbrakeDeceleration: [0, 20, 0.5],
  gripRecovery: [0.5, 8, 0.1],
  turnRate: [1, 5, 0.1],
  driftTurnBoost: [1, 3, 0.05],
  steerResponse: [3, 25, 0.5],
  selfAlign: [0, 5, 0.1],
  driftSpeedKeep: [0, 1, 0.05],
  railSpeedCut: [0, 0.8, 0.05],
  railAcceleration: [0.1, 1, 0.05],
};
