/** Heads-up display, drawn on the canvas: details, times, minimap and speedometer. */
import { GO_STEPS, sectionTimes, stepsToMs, type Session } from "../race/session";
import { speedOf, STEPS_PER_SECOND } from "../core/car";
import { formatDistance, formatTime } from "./format";
import { HUD_MARGIN, hudLayout, PLAYER_PANEL } from "./layout";
import { drawMinimap } from "./minimap";
import { PANEL } from "./theme";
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
const INK = "#1c2230";
const YELLOW = "#ffd23f";
const FONT = '"Trebuchet MS", "Segoe UI", system-ui, sans-serif';

function panel(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 12);
  ctx.fillStyle = PANEL;
  ctx.fill();
}

function text(
  ctx: CanvasRenderingContext2D,
  value: string,
  x: number,
  y: number,
  size: number,
  color = "#ffffff",
  align: CanvasTextAlign = "left",
) {
  ctx.font = `bold ${size}px ${FONT}`;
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
  const angle = (value: number) => start + (value / DIAL_MAX) * sweep;

  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.fillStyle = PANEL;
  ctx.fill();
  ctx.lineWidth = 5;
  ctx.strokeStyle = YELLOW;
  ctx.stroke();

  for (let value = 0; value <= DIAL_MAX; value += 10) {
    const major = value % 40 === 0;
    const a = angle(value);
    const inner = radius - (major ? 18 : 12);
    ctx.beginPath();
    ctx.moveTo(x + Math.cos(a) * inner, y + Math.sin(a) * inner);
    ctx.lineTo(x + Math.cos(a) * (radius - 6), y + Math.sin(a) * (radius - 6));
    ctx.lineWidth = major ? 3 : 1.5;
    ctx.strokeStyle = "#ffffff";
    ctx.stroke();
    if (major) {
      const label = radius - 31;
      text(
        ctx,
        String(value),
        x + Math.cos(a) * label,
        y + Math.sin(a) * label,
        13,
        "#ffffff",
        "center",
      );
    }
  }

  text(ctx, String(Math.round(kmh)), x, y + radius * 0.42, 28, "#ffffff", "center");
  text(ctx, "km/h", x, y + radius * 0.68, 14, "#c9ced9", "center");

  const a = angle(Math.min(kmh, DIAL_MAX));
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x + Math.cos(a) * (radius - 14), y + Math.sin(a) * (radius - 14));
  ctx.lineWidth = 4;
  ctx.lineCap = "round";
  ctx.strokeStyle = "#ff4d4d";
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(x, y, 7, 0, Math.PI * 2);
  ctx.fillStyle = "#ffffff";
  ctx.fill();
}

function banner(
  ctx: CanvasRenderingContext2D,
  value: string,
  x: number,
  y: number,
  size: number,
  color: string,
) {
  ctx.font = `bold ${size}px ${FONT}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.lineJoin = "round";
  ctx.lineWidth = size / 8;
  ctx.strokeStyle = INK;
  ctx.strokeText(value, x, y);
  ctx.fillStyle = color;
  ctx.fillText(value, x, y);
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

  // Time attack details, top left.
  panel(ctx, margin, margin, 250, 106);
  text(ctx, info.courseName, margin + 16, margin + 28, 24, YELLOW);
  text(ctx, `${info.directionLabel} · ${info.timeOfDay}`, margin + 16, margin + 58, 17);
  text(ctx, `Personal Best: ${info.personalBest}`, margin + 16, margin + 84, 17);

  // Times, top centre.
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
    14,
    "#c9ced9",
    "center",
  );
  text(
    ctx,
    formatTime(stepsToMs(session.raceSteps)),
    timeX,
    margin + 52,
    34,
    "#ffffff",
    "center",
  );
  sections.forEach((ms, i) => {
    const y = margin + 88 + i * 24;
    text(ctx, `${label} ${i + 1}`, timeX - 95, y, 16, "#c9ced9");
    text(ctx, formatTime(ms), timeX + 95, y, 16, YELLOW, "right");
  });

  // Player and car, top right.
  const playerX = w - margin - PLAYER_PANEL.width;
  panel(ctx, playerX, margin, PLAYER_PANEL.width, PLAYER_PANEL.height);
  text(ctx, info.playerName, playerX + 16, margin + 25, 24, YELLOW);
  text(ctx, `Car: ${info.carName}`, playerX + 16, margin + 53, 17);

  // Minimap, bottom left.
  drawMinimap(ctx, session.track, mapPose, map.x, map.y, map.size);

  // Distance to the finish, over all laps, centred above the minimap.
  const toGo = session.track.sectionEnds[total - 1] - session.progress;
  const mapMiddle = map.x + map.size / 2;
  panel(ctx, mapMiddle - 70, map.y - 48, 140, 38);
  text(
    ctx,
    `${formatDistance(toGo)} left`,
    mapMiddle,
    map.y - 29,
    20,
    "#ffffff",
    "center",
  );

  drawSpeedometer(ctx, speedOf(session.car) * 3.6, speedo.x, speedo.y, speedo.radius);

  // Countdown and messages, centre.
  const middle = h * 0.4;
  if (session.phase === "countdown") {
    const count = Math.ceil(session.countdownSteps / STEPS_PER_SECOND);
    banner(ctx, String(count), w / 2, middle, 150, "#ffffff");
  } else if (session.phase === "racing" && session.raceSteps < GO_STEPS) {
    banner(ctx, "GO", w / 2, middle, 150, YELLOW);
  } else if (session.phase === "racing" && session.wrongWaySteps > STEPS_PER_SECOND) {
    banner(ctx, "WRONG WAY", w / 2, middle, 60, "#ff4d4d");
  }

  ctx.restore();
}
