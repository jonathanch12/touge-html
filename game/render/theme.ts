/**
 * The cartoon art style: bold ink outlines and bright flat colours, with one
 * shade and one highlight at most. All art is drawn in code from these values.
 */

/** Outline colour used around cars, trees, signs and text (Machined Slate). */
export const INK = "#222428";
/** Outline thickness in metres. */
export const OUTLINE = 0.16;
/** Iconic yellow used for car liveries and roadside arrow signs. */
export const YELLOW = "#ffd23f";
/** Daylight Telemetry signal colours for HUD, minimap and peak cues. */
export const AMBER = "#ff6b00";
export const SHIFT_RED = "#e62e2d";
/** Milky Mist translucent backdrop for heads-up display surfaces. */
export const PANEL = "rgba(246, 245, 242, 0.86)";
export const PANEL_BORDER = "rgba(34, 36, 40, 0.2)";
export const PANEL_HIGHLIGHT = "rgba(255, 255, 255, 0.85)";
export const MUTED_INK = "#5a5f6b";

export type TreeKind = "pine" | "round" | "maple" | "bush" | "rock";

export interface Theme {
  ground: string;
  /** Large soft patches that break up the ground. */
  patch: string;
  /** Small tufts, which also show that the car is moving. */
  tuft: string;
  /** Strip beside the guardrail. */
  verge: string;
  road: string;
  roadEdge: string;
  roadLine: string;
  rail: string;
  railPost: string;
  /** Canopy colours: shade first, then the top. */
  foliage: Record<"pine" | "round" | "maple" | "bush", [string, string][]>;
  /** What grows here, with relative weights. */
  mix: [TreeKind, number][];
  /** Share of scenery spots that are filled. */
  density: number;
  /** Water inside the loop. */
  lake?: { water: string; ripple: string; shore: string };
  /** Drifting patches of morning mist. */
  mist?: boolean;
}

const BASE: Theme = {
  ground: "#7fcc5e",
  patch: "#74c255",
  tuft: "#5fae45",
  verge: "#c9b98a",
  road: "#59606f",
  roadEdge: "#e9ecf3",
  roadLine: "#c9ced9",
  rail: "#eef1f6",
  railPost: "#8b93a7",
  foliage: {
    pine: [
      ["#1f6b46", "#2f8f5b"],
      ["#25754a", "#3aa064"],
    ],
    round: [
      ["#3d9440", "#58b64d"],
      ["#4c9c35", "#73c244"],
    ],
    maple: [
      ["#c4472f", "#ee6a3c"],
      ["#d3841f", "#f7ad2f"],
    ],
    bush: [["#3f8f43", "#62b653"]],
  },
  mix: [
    ["round", 5],
    ["pine", 3],
    ["bush", 2],
  ],
  density: 0.45,
};

const THEMES: Record<string, Theme> = {
  // Bright lakeside.
  "lake-haruna": {
    ...BASE,
    mix: [
      ["round", 4],
      ["pine", 3],
      ["bush", 3],
      ["rock", 1],
    ],
    density: 0.38,
    lake: { water: "#3fa9e0", ripple: "#9fdcf7", shore: "#ecd9a0" },
  },
  // Deep cedar forest.
  haruna: {
    ...BASE,
    ground: "#63ad56",
    patch: "#58a04d",
    tuft: "#468b40",
    verge: "#a89a72",
    mix: [
      ["pine", 7],
      ["round", 1],
      ["bush", 1],
      ["rock", 1],
    ],
    density: 0.62,
  },
  // Misty morning on a high, rocky pass.
  asagiri: {
    ...BASE,
    ground: "#9cc39a",
    patch: "#90b890",
    tuft: "#739f7b",
    verge: "#bdb7a6",
    road: "#626877",
    foliage: {
      ...BASE.foliage,
      pine: [["#3d6f66", "#548c7f"]],
      round: [["#5c9168", "#7cb383"]],
      bush: [["#5c8f66", "#80b184"]],
    },
    mix: [
      ["pine", 3],
      ["round", 2],
      ["rock", 3],
      ["bush", 2],
    ],
    density: 0.4,
    mist: true,
  },
  // Autumn colours around the hairpins.
  hazaka: {
    ...BASE,
    ground: "#c9b35c",
    patch: "#bea74f",
    tuft: "#a08c3c",
    verge: "#b59a72",
    road: "#565b69",
    rail: "#f3efe6",
    railPost: "#b0533f",
    mix: [
      ["maple", 6],
      ["pine", 2],
      ["bush", 1],
      ["rock", 1],
    ],
    density: 0.55,
  },
  // High, bare mountain top with rock and a few hardy pines.
  "peak-drome": {
    ...BASE,
    ground: "#a7b58a",
    patch: "#9aab7e",
    tuft: "#7f9468",
    verge: "#b9b09a",
    road: "#5d6272",
    foliage: {
      ...BASE.foliage,
      pine: [["#35604f", "#4c7c68"]],
      bush: [["#6a8a55", "#8aae6c"]],
    },
    mix: [
      ["rock", 5],
      ["pine", 3],
      ["bush", 2],
    ],
    density: 0.42,
  },
  // Coast road with the sea inside the loop.
  peninsula: {
    ...BASE,
    ground: "#8fd06a",
    patch: "#82c45e",
    tuft: "#68b04c",
    verge: "#e2d3a0",
    mix: [
      ["round", 4],
      ["bush", 4],
      ["pine", 2],
      ["rock", 1],
    ],
    density: 0.34,
    lake: { water: "#2f9fd8", ripple: "#8fd6f5", shore: "#f0dfa6" },
  },
};

export const themeFor = (trackId: string): Theme => THEMES[trackId] ?? BASE;
