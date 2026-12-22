/** Heads-up display, drawn on the canvas: details, times, minimap and speedometer. */
import { GO_STEPS, sectionTimes, stepsToMs, type Session } from "../race/session";
import { speedOf, STEPS_PER_SECOND } from "../core/car";
import { formatDistance, formatTime } from "./format";
import { HUD_MARGIN, hudLayout, PLAYER_PANEL } from "./layout";
import { drawMinimap } from "./minimap";
import {
  AMBER,
  INK,
  MUTED_INK,
  PANEL,
  PANEL_BORDER,
  PANEL_HIGHLIGHT,
  SHIFT_RED,
} from "./theme";
import type { Pose } from "./world";

export interface HudInfo {
  playerName: string;
  carName: string;
  courseName: string;
  directionLabel: string;
  timeOfDay: "Day" | "Night";
  /** Already worded: a time, "none" or why there is none to show. */
  personalBest: string;
}

const DIAL_MAX = 220;
const REDLINE_KMH = 170;
const FALLBACK_DISPLAY = '"Space Grotesk", "Segoe UI", system-ui, sans-serif';
const FALLBACK_MONO = '"JetBrains Mono", ui-monospace, "Cascadia Mono", monospace';

let cachedFonts: { display: string; mono: string } | null = null;

function hudFonts(): { display: string; mono: string } {
  if (cachedFonts) return cachedFonts;
  if (typeof document === "undefined") {
    return { display: FALLBACK_DISPLAY, mono: FALLBACK_MONO };
  }
  const style = getComputedStyle(document.documentElement);
  const displayVar = style.getPropertyValue("--font-display-face").trim();
  const monoVar = style.getPropertyValue("--font-mono-face").trim();
  cachedFonts = {
    display: displayVar ? `${displayVar}, ${FALLBACK_DISPLAY}` : FALLBACK_DISPLAY,
    mono: monoVar ? `${monoVar}, ${FALLBACK_MONO}` : FALLBACK_MONO,
  };
  return cachedFonts;
}

function panel(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
) {
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 10);
  ctx.fillStyle = PANEL;
  ctx.fill();
  ctx.lineWidth = 1;
  ctx.strokeStyle = PANEL_BORDER;
  ctx.stroke();

  // Subtle warm edge-lit top highlight for frosted glass depth.
  ctx.beginPath();
  ctx.moveTo(x + 10, y + 1);
  ctx.lineTo(x + w - 10, y + 1);
  ctx.lineWidth = 1;
  ctx.strokeStyle = PANEL_HIGHLIGHT;
  ctx.stroke();
  ctx.restore();
}

function text(
  ctx: CanvasRenderingContext2D,
  value: string,
  x: number,
  y: number,
  size: number,
  color = INK,
  align: CanvasTextAlign = "left",
  kind: "display" | "mono" = "display",
  weight: "600" | "700" = "700",
) {
  const fonts = hudFonts();
  ctx.font = `${weight} ${size}px ${kind === "mono" ? fonts.mono : fonts.display}`;
  ctx.textAlign = align;
  ctx.textBaseline = "middle";
  ctx.fillStyle = color;
  ctx.fillText(value, x, y);
}

function drawSpeedometer(
  ctx: CanvasRenderingContext2D,
  kmh: number,
  x: number,
  y: number,
  radius: number,
) {
  const start = Math.PI * 0.75;
  const sweep = Math.PI * 1.5;
  const clamped = Math.max(0, Math.min(kmh, DIAL_MAX));
  const angle = (value: number) => start + (value / DIAL_MAX) * sweep;

  // Milky Mist dial disc with Machined Slate hairline bezel.
  ctx.save();
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.fillStyle = PANEL;
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = INK;
  ctx.stroke();

  // Subtle recessed inner ring.
  ctx.beginPath();
  ctx.arc(x, y, radius - 3, 0, Math.PI * 2);
  ctx.lineWidth = 1;
  ctx.strokeStyle = PANEL_HIGHLIGHT;
  ctx.stroke();

  // Base telemetry track arc + active Tachometer Amber / Shift-Red sweep.
  const trackRadius = radius - 8;
  ctx.beginPath();
  ctx.arc(x, y, trackRadius, start, start + sweep);
  ctx.lineWidth = 4;
  ctx.lineCap = "butt";
  ctx.strokeStyle = "rgba(34, 36, 40, 0.12)";
  ctx.stroke();

  if (clamped > 0.5) {
    const amberEnd = Math.min(clamped, REDLINE_KMH);
    ctx.beginPath();
    ctx.arc(x, y, trackRadius, start, angle(amberEnd));
    ctx.lineWidth = 4;
    ctx.strokeStyle = AMBER;
    ctx.stroke();

    if (clamped > REDLINE_KMH) {
      ctx.beginPath();
      ctx.arc(x, y, trackRadius, angle(REDLINE_KMH), angle(clamped));
      ctx.lineWidth = 4;
      ctx.strokeStyle = SHIFT_RED;
      ctx.stroke();
    }
  }

  for (let value = 0; value <= DIAL_MAX; value += 10) {
    const major = value % 40 === 0;
    const redZone = value >= REDLINE_KMH;
    const a = angle(value);
    const inner = radius - (major ? 20 : 14);
    ctx.beginPath();
    ctx.moveTo(x + Math.cos(a) * inner, y + Math.sin(a) * inner);
    ctx.lineTo(x + Math.cos(a) * (radius - 11), y + Math.sin(a) * (radius - 11));
    ctx.lineWidth = major ? 2.2 : 1.2;
    ctx.strokeStyle = redZone ? SHIFT_RED : major ? INK : MUTED_INK;
    ctx.stroke();
    if (major) {
      const label = radius - 33;
      text(
        ctx,
        String(value),
        x + Math.cos(a) * label,
        y + Math.sin(a) * label,
        11,
        redZone ? SHIFT_RED : MUTED_INK,
        "center",
        "mono",
        "600",
      );
    }
  }

  text(
    ctx,
    String(Math.round(kmh)),
    x,
    y + radius * 0.4,
    28,
    clamped >= REDLINE_KMH ? SHIFT_RED : INK,
    "center",
    "mono",
  );
  text(ctx, "KM/H", x, y + radius * 0.67, 11, MUTED_INK, "center", "mono", "600");

  // Needle in Shift-Red with Machined Slate + amber center cap.
  const a = angle(clamped);
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x + Math.cos(a) * (radius - 15), y + Math.sin(a) * (radius - 15));
  ctx.lineWidth = 3;
  ctx.lineCap = "round";
  ctx.strokeStyle = SHIFT_RED;
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(x, y, 6.5, 0, Math.PI * 2);
  ctx.fillStyle = INK;
  ctx.fill();
  ctx.beginPath();
  ctx.arc(x, y, 2.5, 0, Math.PI * 2);
  ctx.fillStyle = AMBER;
  ctx.fill();
  ctx.restore();
}

function banner(
  ctx: CanvasRenderingContext2D,
  value: string,
  x: number,
  y: number,
  size: number,
  color: string,
) {
  const fonts = hudFonts();
  ctx.save();
  ctx.translate(x, y);
  // Subtle kinetic angular skew (~-8deg) for motorsport telemetry energy.
  ctx.transform(1, 0, -0.14, 1, 0, 0);
  ctx.font = `700 ${size}px ${fonts.display}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.lineJoin = "round";
  ctx.lineWidth = Math.max(6, size / 10);
  ctx.strokeStyle = INK;
  ctx.strokeText(value, 0, 0);
  ctx.fillStyle = color;
  ctx.fillText(value, 0, 0);
  ctx.restore();
}

export function drawHud(
  ctx: CanvasRenderingContext2D,
  session: Session,
  info: HudInfo,
  /** The car's interpolated position; its heading is the minimap's "up". */
  mapPose: Pose,
  width: number,
  height: number,
  /** Touch buttons are on screen, so leave them room. */
  touch = false,
) {
  // Lay out on a virtual screen so the HUD keeps its proportions at any size.
  const { scale, w, h, map, speedo } = hudLayout(width, height, touch);
  ctx.save();
  ctx.scale(scale, scale);

  const margin = HUD_MARGIN;

  // Time attack details, top left (250 x 106).
  panel(ctx, margin, margin, 250, 106);
  // Subtle amber signal bar along the left edge.
  ctx.fillStyle = AMBER;
  ctx.fillRect(margin + 1, margin + 14, 3, 24);
  text(ctx, info.courseName.toUpperCase(), margin + 16, margin + 26, 20, INK);
  text(
    ctx,
    `${info.directionLabel} · ${info.timeOfDay}`,
    margin + 16,
    margin + 56,
    13,
    MUTED_INK,
    "left",
    "mono",
    "600",
  );
  text(
    ctx,
    `BEST ${info.personalBest}`,
    margin + 16,
    margin + 82,
    13,
    INK,
    "left",
    "mono",
    "700",
  );

  // Times, top centre (230 x (80 + rows * 24)).
  const sections = sectionTimes(session.splits);
  const total = session.track.sectionEnds.length;
  const label = session.track.closed ? "Lap" : "Section";
  const rows = sections.length;
  const timeX = w / 2;
  panel(ctx, timeX - 115, margin, 230, 80 + rows * 24);
  text(
    ctx,
    `${label.toUpperCase()} ${Math.min(rows + 1, total)} / ${total}`,
    timeX,
    margin + 20,
    12,
    MUTED_INK,
    "center",
    "mono",
    "600",
  );
  text(
    ctx,
    formatTime(stepsToMs(session.raceSteps)),
    timeX,
    margin + 52,
    30,
    INK,
    "center",
    "mono",
  );
  if (rows > 0) {
    ctx.beginPath();
    ctx.moveTo(timeX - 98, margin + 74);
    ctx.lineTo(timeX + 98, margin + 74);
    ctx.lineWidth = 1;
    ctx.strokeStyle = PANEL_BORDER;
    ctx.stroke();
  }
  sections.forEach((ms, i) => {
    const y = margin + 88 + i * 24;
    text(
      ctx,
      `${label.toUpperCase()} ${i + 1}`,
      timeX - 95,
      y,
      12,
      MUTED_INK,
      "left",
      "mono",
      "600",
    );
    text(ctx, formatTime(ms), timeX + 95, y, 14, AMBER, "right", "mono");
  });

  // Player and car, top right (PLAYER_PANEL.width x PLAYER_PANEL.height).
  const playerX = w - margin - PLAYER_PANEL.width;
  panel(ctx, playerX, margin, PLAYER_PANEL.width, PLAYER_PANEL.height);
  text(ctx, info.playerName, playerX + 16, margin + 24, 20, INK);
  text(
    ctx,
    `CAR // ${info.carName}`,
    playerX + 16,
    margin + 51,
    13,
    MUTED_INK,
    "left",
    "mono",
    "600",
  );

  // Minimap, bottom left.
  drawMinimap(ctx, session.track, mapPose, map.x, map.y, map.size);

  // Distance to the finish, over all laps, centred above the minimap (140 x 38).
  const toGo = session.track.sectionEnds[total - 1] - session.progress;
  const mapMiddle = map.x + map.size / 2;
  panel(ctx, mapMiddle - 70, map.y - 48, 140, 38);
  text(
    ctx,
    `${formatDistance(toGo)} left`,
    mapMiddle,
    map.y - 29,
    16,
    INK,
    "center",
    "mono",
  );

  drawSpeedometer(ctx, speedOf(session.car) * 3.6, speedo.x, speedo.y, speedo.radius);

  // Countdown and messages, centre.
  const middle = h * 0.4;
  if (session.phase === "countdown") {
    const count = Math.ceil(session.countdownSteps / STEPS_PER_SECOND);
    banner(ctx, String(count), w / 2, middle, 144, "#F6F5F2");
  } else if (session.phase === "racing" && session.raceSteps < GO_STEPS) {
    banner(ctx, "GO", w / 2, middle, 144, AMBER);
  } else if (session.phase === "racing" && session.wrongWaySteps > STEPS_PER_SECOND) {
    banner(ctx, "WRONG WAY", w / 2, middle, 58, SHIFT_RED);
  }

  ctx.restore();
}
