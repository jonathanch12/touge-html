import { useMemo } from "react";
import { buildTrack, pointAt } from "@/game/track/track";
import { directionLabel } from "@/lib/catalog";
import {
  isLoopCourse,
  SECTION_COUNTS,
  type CourseId,
  type DirectionId,
} from "@/lib/courses";
import { TRACKS } from "@/tracks";

const VIEW_W = 360;
const VIEW_H = 160;
const PAD = 20;

export default function CourseMapPreview(props: {
  course: CourseId;
  direction: DirectionId;
}) {
  const { course, direction } = props;

  const map = useMemo(() => {
    const track = buildTrack(TRACKS[course], direction);
    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;
    for (let i = 0; i < track.xs.length; i++) {
      const x = track.xs[i];
      const y = track.ys[i];
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
    }
    const spanX = Math.max(1, maxX - minX);
    const spanY = Math.max(1, maxY - minY);
    const scale = Math.min((VIEW_W - PAD * 2) / spanX, (VIEW_H - PAD * 2) / spanY);
    const offsetX = (VIEW_W - spanX * scale) / 2 - minX * scale;
    const offsetY = (VIEW_H - spanY * scale) / 2 - minY * scale;

    const toSvg = (x: number, y: number) => ({
      x: x * scale + offsetX,
      y: y * scale + offsetY,
    });

    // Subsample dense track points for a lightweight, sharp SVG polyline.
    const step = Math.max(1, Math.floor(track.xs.length / 260));
    const commands: string[] = [];
    for (let i = 0; i < track.xs.length; i += step) {
      const p = toSvg(track.xs[i], track.ys[i]);
      commands.push(
        `${commands.length === 0 ? "M" : "L"}${p.x.toFixed(1)} ${p.y.toFixed(1)}`,
      );
    }
    if (track.closed) {
      commands.push("Z");
    } else {
      const last = toSvg(track.xs[track.xs.length - 1], track.ys[track.ys.length - 1]);
      commands.push(`L${last.x.toFixed(1)} ${last.y.toFixed(1)}`);
    }

    const startPt = pointAt(track, track.startDistance);
    const start = { ...toSvg(startPt.x, startPt.y), heading: startPt.heading };

    const totalDist = track.sectionEnds[track.sectionEnds.length - 1];
    const finishPt = track.closed
      ? null
      : pointAt(track, track.startDistance + totalDist);
    const finish = finishPt ? toSvg(finishPt.x, finishPt.y) : null;

    const sections = track.closed
      ? []
      : track.sectionEnds.slice(0, -1).map((end) => {
          const pt = pointAt(track, track.startDistance + end);
          return toSvg(pt.x, pt.y);
        });

    // Two directional arrows along the route to make CW/CCW or Forward/Reverse clear.
    const arrows = [0.22, 0.65].map((fraction) => {
      const pt = pointAt(track, track.startDistance + track.length * fraction);
      const pos = toSvg(pt.x, pt.y);
      return { x: pos.x, y: pos.y, deg: (pt.heading * 180) / Math.PI };
    });

    const lapLengthKm = (track.length / 1000).toFixed(1);
    const totalLengthKm = (totalDist / 1000).toFixed(1);
    const laps = SECTION_COUNTS[course];
    const format = isLoopCourse(course)
      ? `Loop · ${laps} ${laps === 1 ? "lap" : "laps"}`
      : `Point to point · ${laps} sections`;

    return {
      d: commands.join(" "),
      start,
      finish,
      sections,
      arrows,
      lengthLabel:
        isLoopCourse(course) && laps > 1
          ? `${totalLengthKm} km (${lapLengthKm} km/lap)`
          : `${totalLengthKm} km`,
      format,
    };
  }, [course, direction]);

  return (
    <div className="flex flex-col gap-2 rounded-xl border border-[#222428]/15 bg-[#ECEAE4]/75 p-3">
      <div className="flex items-center justify-between gap-2 font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-[#5A5F6B]">
        <span>Course Layout // {directionLabel(course, direction)}</span>
        <span className="dt-tabular text-[#222428]">{map.lengthLabel}</span>
      </div>
      <svg
        viewBox={`0 0 ${VIEW_W} ${VIEW_H}`}
        className="h-32 w-full rounded-lg border border-[#222428]/10 bg-[#F6F5F2]"
        role="img"
        aria-label={`Track layout for ${course} (${directionLabel(course, direction)})`}
      >
        {/* Outer ink silhouette + road surface */}
        <path
          d={map.d}
          fill="none"
          stroke="#222428"
          strokeWidth={8}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d={map.d}
          fill="none"
          stroke="#5A5F6B"
          strokeWidth={4.5}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        {/* Intermediate section ticks */}
        {map.sections.map((pt, i) => (
          <circle
            key={i}
            cx={pt.x}
            cy={pt.y}
            r={3.5}
            fill="#FF6B00"
            stroke="#F6F5F2"
            strokeWidth={1.5}
          />
        ))}
        {/* Direction chevrons */}
        {map.arrows.map((arrow, i) => (
          <g key={i} transform={`translate(${arrow.x} ${arrow.y}) rotate(${arrow.deg})`}>
            <path
              d="M -4 -4.5 L 5 0 L -4 4.5 L -1.5 0 Z"
              fill="#FF6B00"
              stroke="#222428"
              strokeWidth={1}
              strokeLinejoin="round"
            />
          </g>
        ))}
        {/* Finish marker (point-to-point) */}
        {map.finish && (
          <circle
            cx={map.finish.x}
            cy={map.finish.y}
            r={5}
            fill="#222428"
            stroke="#F6F5F2"
            strokeWidth={2}
          />
        )}
        {/* Start marker */}
        <circle
          cx={map.start.x}
          cy={map.start.y}
          r={5}
          fill="#E62E2D"
          stroke="#F6F5F2"
          strokeWidth={2}
        />
      </svg>
      <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[10px] text-[#5A5F6B]">
        <span>{map.format}</span>
        <span className="flex items-center gap-3">
          <span className="inline-flex items-center gap-1">
            <span className="inline-block h-2 w-2 rounded-full bg-[#E62E2D]" />
            Start
          </span>
          {map.finish && (
            <span className="inline-flex items-center gap-1">
              <span className="inline-block h-2 w-2 rounded-full bg-[#222428]" />
              Finish
            </span>
          )}
        </span>
      </div>
    </div>
  );
}
