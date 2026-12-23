/**
 * Where the HUD and the touch buttons sit. The HUD is drawn on a virtual screen
 * that scales with the window; the buttons are real page elements sized in screen
 * (CSS) pixels. Both are placed from here, so they cannot drift apart.
 */

/** HUD measurements, in virtual pixels. */
export const HUD_MARGIN = 16;
export const PLAYER_PANEL = { width: 210, height: 72 };
export const BOT_PANEL_GAP = 8;
export const MAP_SIZE = 200;
export const SPEEDO_RADIUS = 95;
/** Two side-by-side vertical pedal bars (Brake left, Accelerate right) beside the speedometer. */
export const PEDAL_GAUGE = { width: 64, height: 156, gap: 12 };

/** Touch button measurements, in screen pixels. */
export const BUTTON_MAX = 72;
const BUTTON_MIN = 44;
export const BUTTON_GAP = 8;
const BUTTON_MARGIN = 16;
export const PAUSE_SIZE = 36;
/** Room between the right-hand buttons and the speedometer. */
const SPEEDO_GAP = 12;

/** The HUD keeps its proportions at any window size. */
export const hudScale = (width: number, height: number): number =>
  Math.max(0.55, Math.min(1.6, Math.min(width / 1280, height / 720)));

/** A square's top left corner and side, in screen pixels. */
export interface Square {
  x: number;
  y: number;
  size: number;
}

/**
 * The driving buttons are 72 px, and shrink together on a short screen so that
 * the four on the right stay below the player panel.
 */
export function touchButtons(width: number, height: number, hasBot = false) {
  const scale = hudScale(width, height);
  const topPanelsHeight = hasBot
    ? PLAYER_PANEL.height * 2 + BOT_PANEL_GAP
    : PLAYER_PANEL.height;
  const panelBottom = (HUD_MARGIN + topPanelsHeight) * scale;
  const room = height - BUTTON_MARGIN - panelBottom - BUTTON_GAP - 3 * BUTTON_GAP;
  const size = Math.max(BUTTON_MIN, Math.min(BUTTON_MAX, Math.floor(room / 4)));

  const bottom = height - BUTTON_MARGIN - size;
  const column = width - BUTTON_MARGIN - size;
  /** The right-hand column, counted up from the bottom. */
  const stacked = (row: number): Square => ({
    x: column,
    y: bottom - row * (size + BUTTON_GAP),
    size,
  });
  const playerLeft = width - (HUD_MARGIN + PLAYER_PANEL.width) * scale;

  return {
    left: { x: BUTTON_MARGIN, y: bottom, size },
    right: { x: BUTTON_MARGIN + size + BUTTON_GAP, y: bottom, size },
    down: stacked(0),
    up: stacked(1),
    drift: stacked(2),
    lights: stacked(3),
    /** Left of the player panel, level with its middle. */
    pause: {
      x: playerLeft - BUTTON_GAP - PAUSE_SIZE,
      y: HUD_MARGIN * scale + (PLAYER_PANEL.height * scale - PAUSE_SIZE) / 2,
      size: PAUSE_SIZE,
    },
  };
}

/**
 * Positions of the bottom HUD, in virtual pixels. With touch buttons on screen
 * the minimap moves up above them and the speedometer moves left of them.
 */
export function hudLayout(width: number, height: number, touch: boolean, hasBot = false) {
  const scale = hudScale(width, height);
  const w = width / scale;
  const h = height / scale;
  const buttons = touch ? touchButtons(width, height, hasBot) : null;
  const mapBottom = buttons ? (buttons.left.y - BUTTON_GAP) / scale : h - HUD_MARGIN;
  const speedoRight = buttons ? (buttons.down.x - SPEEDO_GAP) / scale : w - HUD_MARGIN;
  const speedoX = speedoRight - SPEEDO_RADIUS;
  const speedoY = h - HUD_MARGIN - SPEEDO_RADIUS;

  return {
    scale,
    w,
    h,
    map: { x: HUD_MARGIN, y: mapBottom - MAP_SIZE, size: MAP_SIZE },
    speedo: {
      x: speedoX,
      y: speedoY,
      radius: SPEEDO_RADIUS,
    },
    pedals: {
      x: speedoX - SPEEDO_RADIUS - PEDAL_GAUGE.gap - PEDAL_GAUGE.width,
      y: h - HUD_MARGIN - PEDAL_GAUGE.height,
      width: PEDAL_GAUGE.width,
      height: PEDAL_GAUGE.height,
    },
  };
}
