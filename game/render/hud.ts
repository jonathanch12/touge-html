/** Heads-up display, drawn on the canvas: details, times, minimap and speedometer. */
import { GO_STEPS, sectionTimes, stepsToMs, type Session } from "../race/session";
import { speedOf, STEPS_PER_SECOND } from "../core/car";
import { pointAt, type Track } from "../track/track";
import { formatTime } from "./format";

export interface HudInfo {
  playerName: string;
  carName: string;
  courseName: string;
  directionLabel: string;
  timeOfDay: "Day" | "Night";
}

const DIAL_MAX = 220;
const INK = "#1c2230";
const PANEL = "rgba(20, 26, 40, 0.78)";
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

/** Fit the course outline into a square. */
export function minimapTransform(track: Track, size: number) {
  const minX = Math.min(...track.xs);
  const maxX = Math.max(...track.xs);
  const minY = Math.min(...track.ys);
  const maxY = Math.max(...track.ys);
  const scale = size / Math.max(maxX - minX, maxY - minY);
  return {
    scale,
    offsetX: (size - (maxX - minX) * scale) / 2 - minX * scale,
    offsetY: (size - (maxY - minY) * scale) / 2 - minY * scale,
  };
}

function drawMinimap(
  ctx: CanvasRenderingContext2D,
  session: Session,
  path: Path2D,
  x: number,
  y: number,
  size: number,
) {
  const { track, car } = session;
  const pad = 16;
  panel(ctx, x, y, size, size);
  const map = minimapTransform(track, size - pad * 2);

  ctx.save();
  ctx.translate(x + pad + map.offsetX, y + pad + map.offsetY);
  ctx.scale(map.scale, map.scale);
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  ctx.lineWidth = 5 / map.scale;
  ctx.strokeStyle = "#c9ced9";
  ctx.stroke(path);

  // Start line, then any section and finish lines.
  const marks = [0, ...(track.closed ? [] : track.sectionEnds)];
  marks.forEach((mark, i) => {
    const at = pointAt(track, track.startDistance + mark);
    const reach = 7 / map.scale;
    const nx = -Math.sin(at.heading) * reach;
    const ny = Math.cos(at.heading) * reach;
    ctx.beginPath();
    ctx.moveTo(at.x - nx, at.y - ny);
    ctx.lineTo(at.x + nx, at.y + ny);
    ctx.lineWidth = 3 / map.scale;
    ctx.strokeStyle = i === 0 ? "#ffffff" : YELLOW;
    ctx.stroke();
  });

  ctx.beginPath();
  ctx.arc(car.x, car.y, 5 / map.scale, 0, Math.PI * 2);
  ctx.fillStyle = "#ff4d4d";
  ctx.fill();
  ctx.lineWidth = 1.5 / map.scale;
  ctx.strokeStyle = "#ffffff";
  ctx.stroke();
  ctx.restore();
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
  path: Path2D,
  width: number,
  height: number,
) {
  // Lay out on a virtual screen so the HUD keeps its proportions at any size.
  const scale = Math.max(0.55, Math.min(1.6, Math.min(width / 1280, height / 720)));
  const w = width / scale;
  const h = height / scale;
  ctx.save();
  ctx.scale(scale, scale);

  const margin = 16;

  // Time attack details, top left.
  panel(ctx, margin, margin, 250, 80);
  text(ctx, info.courseName, margin + 16, margin + 28, 24, YELLOW);
  text(ctx, `${info.directionLabel} · ${info.timeOfDay}`, margin + 16, margin + 58, 17);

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

  const mapSize = 180;
  drawMinimap(ctx, session, path, w - margin - mapSize, margin, mapSize);

  // Player and car, bottom left.
  panel(ctx, margin, h - margin - 72, 210, 72);
  text(ctx, info.playerName, margin + 16, h - margin - 47, 24, YELLOW);
  text(ctx, `Car: ${info.carName}`, margin + 16, h - margin - 19, 17);

  const radius = 95;
  drawSpeedometer(
    ctx,
    speedOf(session.car) * 3.6,
    w - margin - radius,
    h - margin - radius,
    radius,
  );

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
