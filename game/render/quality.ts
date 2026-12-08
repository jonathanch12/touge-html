/**
 * Graphics levels. They change only how the race looks, never how it drives or
 * is timed.
 */
export const QUALITIES = ["low", "medium", "max"] as const;
export type Quality = (typeof QUALITIES)[number];

export const QUALITY_LABELS: Record<Quality, string> = {
  low: "Low",
  medium: "Medium",
  max: "Max",
};

export interface Detail {
  /** Canvas pixels per screen pixel: at most the screen's own, up to this. */
  maxPixelRatio: number;
  /** Multiplies the result, to draw fewer pixels than the screen has. */
  resolution: number;
  /** Ground patches and boats. */
  ground: boolean;
  /** Grass tufts, mist and the car's shadow. */
  extras: boolean;
  /** Draw every tree, or only about half. */
  allTrees: boolean;
  /** Guardrail posts and outlines. */
  railDetail: boolean;
  smoke: boolean;
  /** Screen pixels per darkness pixel at night. */
  nightShrink: number;
  /** Warm colour added to the headlight beam. */
  beamTint: boolean;
}

export const DETAIL: Record<Quality, Detail> = {
  low: {
    maxPixelRatio: 1,
    resolution: 0.67,
    ground: false,
    extras: false,
    allTrees: false,
    railDetail: false,
    smoke: false,
    nightShrink: 6,
    beamTint: false,
  },
  medium: {
    maxPixelRatio: 1,
    resolution: 1,
    ground: true,
    extras: false,
    allTrees: true,
    railDetail: true,
    smoke: true,
    nightShrink: 4,
    beamTint: true,
  },
  max: {
    maxPixelRatio: 2,
    resolution: 1,
    ground: true,
    extras: true,
    allTrees: true,
    railDetail: true,
    smoke: true,
    nightShrink: 3,
    beamTint: true,
  },
};

export const pixelRatio = (quality: Quality, screenRatio: number): number => {
  const { maxPixelRatio, resolution } = DETAIL[quality];
  return Math.min(screenRatio || 1, maxPixelRatio) * resolution;
};

/** The next level, going round, for a single button. */
export const nextQuality = (quality: Quality): Quality =>
  QUALITIES[(QUALITIES.indexOf(quality) + 1) % QUALITIES.length];
