"use client";

import { useDeferredValue, useMemo, useRef, useState } from "react";
import { distanceAlong, trackProblems } from "@/game/track/check";
import {
  formatTrack,
  insertPoint,
  parseTrack,
  placeLines,
  previewTrack,
  setClosed,
} from "@/game/track/edit";
import { pointAt, type TrackData } from "@/game/track/track";
import { COURSES, type CourseId } from "@/lib/courses";
import { TRACKS } from "@/tracks";

type Tool = "move" | "insert" | "delete" | "start" | "section1" | "section2" | "finish";

interface View {
  x: number;
  y: number;
  /** Metres shown across the shorter side. */
  span: number;
}

const NEW_TRACK: TrackData = {
  id: "new-course",
  name: "New course",
  revision: 1,
  closed: false,
  width: 12,
  startDistance: 90,
  sectionDistances: [200, 300],
  finishDistance: 400,
  points: [
    [0, 0],
    [250, 0],
    [500, 0],
  ],
};

const BUTTON =
  "dt-snap rounded-md border border-[#222428]/20 bg-white/70 px-2.5 py-1.5 font-mono text-[11px] font-semibold uppercase tracking-[0.08em] text-[#222428] hover:border-[#FF6B00] hover:text-[#FF6B00] active:scale-[0.98]";
const ACTIVE =
  "dt-snap rounded-md border border-[#222428] bg-[#222428] px-2.5 py-1.5 font-mono text-[11px] font-semibold uppercase tracking-[0.08em] text-[#F6F5F2] ring-1 ring-[#FF6B00]/75";
const FIELD =
  "dt-snap dt-tabular w-full rounded-md border border-[#222428]/20 bg-white/85 px-2.5 py-1.5 font-mono text-xs text-[#222428] focus:border-[#FF6B00] focus:bg-white";
const LABEL =
  "block font-mono text-[10px] font-semibold uppercase tracking-[0.18em] text-[#5A5F6B]";

function fit(data: TrackData): View {
  const xs = data.points.map((p) => p[0]);
  const ys = data.points.map((p) => p[1]);
  const width = Math.max(...xs) - Math.min(...xs);
  const height = Math.max(...ys) - Math.min(...ys);
  return {
    x: Math.min(...xs) + width / 2,
    y: Math.min(...ys) + height / 2,
    span: Math.max(width, height, 100) * 1.1,
  };
}

export default function TrackEditor() {
  const [data, setData] = useState<TrackData>(TRACKS["lake-haruna"]);
  const [view, setView] = useState<View>(() => fit(TRACKS["lake-haruna"]));
  const [tool, setTool] = useState<Tool>("move");
  const [text, setText] = useState("");
  const [message, setMessage] = useState("");
  const svg = useRef<SVGSVGElement>(null);
  const drag = useRef<
    { point: number } | { pan: [number, number]; moved: boolean } | null
  >(null);

  const track = useMemo(() => previewTrack(data), [data]);
  // checking is the slow part, so it may lag behind a drag
  const checked = useDeferredValue(data);
  const problems = useMemo(() => trackProblems(checked), [checked]);

  const load = (next: TrackData) => {
    setData(next);
    setView(fit(next));
    setMessage("");
  };

  const toWorld = (event: React.PointerEvent | React.WheelEvent): [number, number] => {
    const point = new DOMPoint(event.clientX, event.clientY).matrixTransform(
      svg.current!.getScreenCTM()!.inverse(),
    );
    return [point.x, point.y];
  };

  const placeLine = (x: number, y: number) => {
    if (!track) return;
    const distance = Math.round(distanceAlong(track, x, y));
    const sections = data.sectionDistances ?? [0, 0];
    if (tool === "start") setData({ ...data, startDistance: distance });
    else if (tool === "finish") setData({ ...data, finishDistance: distance });
    else if (tool === "section1") {
      setData({ ...data, sectionDistances: [distance, sections[1]] });
    } else {
      setData({ ...data, sectionDistances: [sections[0], distance] });
    }
  };

  const onPointerDown = (event: React.PointerEvent) => {
    if (event.button !== 0) return;
    svg.current!.setPointerCapture(event.pointerId);
    const index = (event.target as SVGElement).dataset.point;
    if (index !== undefined && tool === "move") drag.current = { point: Number(index) };
    else if (index !== undefined && tool === "delete") {
      setData({ ...data, points: data.points.toSpliced(Number(index), 1) });
    } else drag.current = { pan: toWorld(event), moved: false };
  };

  const onPointerMove = (event: React.PointerEvent) => {
    const current = drag.current;
    if (!current) return;
    const [x, y] = toWorld(event);
    if ("point" in current) {
      const points = data.points.with(current.point, [Math.round(x), Math.round(y)]);
      setData({ ...data, points });
      return;
    }
    const dx = x - current.pan[0];
    const dy = y - current.pan[1];
    // ignore the small wobble of a click
    if (!current.moved && Math.hypot(dx, dy) < view.span / 200) return;
    current.moved = true;
    setView({ ...view, x: view.x - dx, y: view.y - dy });
  };

  /** A click that did not drag anything acts with the chosen tool. */
  const onPointerUp = (event: React.PointerEvent) => {
    const current = drag.current;
    drag.current = null;
    if (!current || "point" in current || current.moved) return;
    const [x, y] = toWorld(event);
    const point: [number, number] = [Math.round(x), Math.round(y)];
    if (tool === "move") setData({ ...data, points: [...data.points, point] });
    else if (tool === "insert") setData(insertPoint(data, point));
    else if (tool !== "delete") placeLine(x, y);
  };

  const path = track
    ? track.xs.map((x, i) => `${i ? "L" : "M"}${x} ${track.ys[i]}`).join("") +
      (data.closed ? "Z" : "")
    : "";

  const lines: [string, number | undefined, string][] = data.closed
    ? [["Start", data.startDistance, "#16A34A"]]
    : [
        ["Start", data.startDistance, "#16A34A"],
        ["1", data.sectionDistances?.[0], "#FF6B00"],
        ["2", data.sectionDistances?.[1], "#FF6B00"],
        ["Finish", data.finishDistance, "#E62E2D"],
      ];

  const tools: [Tool, string][] = [
    ["move", "Move / add"],
    ["insert", "Insert"],
    ["delete", "Delete"],
    ["start", "Start"],
    ...(data.closed
      ? []
      : ([
          ["section1", "Section 1"],
          ["section2", "Section 2"],
          ["finish", "Finish"],
        ] as [Tool, string][])),
  ];

  const number = (value: string, change: (n: number) => TrackData) => {
    if (value !== "" && Number.isFinite(Number(value))) setData(change(Number(value)));
  };

  return (
    <main className="flex h-dvh bg-[#F6F5F2] text-sm text-[#222428]">
      <aside className="dt-panel-strong flex w-84 shrink-0 flex-col gap-3.5 overflow-y-auto border-y-0 border-l-0 border-r border-[#222428]/15 p-4">
        <header className="border-b border-[#222428]/15 pb-3">
          <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.22em] text-[#FF6B00]">
            Dev Tool // Layout Studio
          </p>
          <h1 className="text-xl font-bold uppercase tracking-[-0.02em] text-[#222428]">
            Track editor
          </h1>
        </header>

        <label className="flex flex-col gap-1.5">
          <span className={LABEL}>Open</span>
          <select
            className={FIELD}
            value={(COURSES as readonly string[]).includes(data.id) ? data.id : ""}
            onChange={(event) => {
              const id = event.target.value as CourseId | "";
              load(id ? TRACKS[id] : NEW_TRACK);
            }}
          >
            {COURSES.map((id) => (
              <option key={id} value={id}>
                {TRACKS[id].name}
              </option>
            ))}
            <option value="">New course</option>
          </select>
        </label>

        <fieldset className="flex flex-wrap gap-1.5">
          <legend className={`${LABEL} mb-1.5`}>Tool</legend>
          {tools.map(([id, label]) => (
            <button
              key={id}
              type="button"
              aria-pressed={tool === id}
              className={tool === id ? ACTIVE : BUTTON}
              onClick={() => setTool(id)}
            >
              {label}
            </button>
          ))}
        </fieldset>
        <p className="font-mono text-[11px] leading-relaxed text-[#5A5F6B]">
          Drag a point to move it, or the background to pan. Scroll to zoom. With “Move /
          add”, a click adds a point at the end of the road. Line tools place the line
          nearest to the click.
        </p>

        <div className="grid grid-cols-2 gap-2.5 border-t border-[#222428]/12 pt-3">
          <label className="flex flex-col gap-1">
            <span className={LABEL}>Width (m)</span>
            <input
              className={FIELD}
              type="number"
              min={5}
              value={data.width}
              onChange={(e) => number(e.target.value, (width) => ({ ...data, width }))}
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className={LABEL}>Revision</span>
            <input
              className={FIELD}
              type="number"
              min={1}
              value={data.revision}
              onChange={(e) =>
                number(e.target.value, (revision) => ({ ...data, revision }))
              }
            />
          </label>
        </div>

        <label className="flex cursor-pointer items-center gap-2 font-mono text-xs font-semibold uppercase tracking-[0.1em] text-[#222428]">
          <input
            type="checkbox"
            className="h-4 w-4 cursor-pointer accent-[#FF6B00]"
            checked={data.closed}
            onChange={(e) => setData(setClosed(data, e.target.checked))}
          />
          Loop
        </label>

        <div className="flex gap-2">
          <button
            type="button"
            className={`${BUTTON} flex-1`}
            onClick={() => setData(placeLines(data))}
          >
            Place lines evenly
          </button>
          <button type="button" className={BUTTON} onClick={() => setView(fit(data))}>
            Fit view
          </button>
        </div>

        <p className="dt-tabular rounded-lg border border-[#222428]/12 bg-[#ECEAE4]/85 px-3 py-2 font-mono text-[11px] font-semibold text-[#222428]">
          Road: {track ? Math.round(track.length) : 0} m
          {!data.closed &&
            ` · timed: ${(data.finishDistance ?? 0) - data.startDistance} m`}
          {` · ${data.points.length} points`}
        </p>

        <ul
          role="status"
          className={`rounded-lg border px-3 py-2 font-mono text-[11px] font-medium ${
            problems.length
              ? "border-[#E62E2D]/35 bg-[#E62E2D]/8 text-[#E62E2D]"
              : "border-[#16A34A]/30 bg-[#16A34A]/8 text-[#15803D]"
          }`}
        >
          {problems.length ? (
            problems.map((problem) => <li key={problem}>{problem}</li>)
          ) : (
            <li>The layout passes the checks.</li>
          )}
        </ul>

        <div className="flex flex-wrap gap-1.5 border-t border-[#222428]/12 pt-3">
          <button
            type="button"
            className={BUTTON}
            onClick={() => {
              setText(formatTrack(data));
              setMessage("Shown below.");
            }}
          >
            Show JSON
          </button>
          <button
            type="button"
            className={BUTTON}
            onClick={() => {
              const link = document.createElement("a");
              link.href = URL.createObjectURL(new Blob([formatTrack(data)]));
              link.download = `${data.id}.json`;
              link.click();
              URL.revokeObjectURL(link.href);
            }}
          >
            Download
          </button>
          <button
            type="button"
            className={BUTTON}
            onClick={() => {
              try {
                load(parseTrack(text));
              } catch (error) {
                setMessage((error as Error).message);
              }
            }}
          >
            Load JSON
          </button>
        </div>

        <textarea
          aria-label="Track JSON"
          className={`${FIELD} min-h-36 flex-1 font-mono text-xs`}
          value={text}
          onChange={(event) => setText(event.target.value)}
          spellCheck={false}
        />

        {message && (
          <p role="status" className="font-mono text-xs font-semibold text-[#FF6B00]">
            {message}
          </p>
        )}

        <p className="font-mono text-[11px] leading-relaxed text-[#5A5F6B]">
          To use a layout, save it as tracks/{data.id}.json. If the course already has
          records, raise the revision and run: npm run db:reset -- {data.id} --yes
        </p>
      </aside>

      <svg
        ref={svg}
        className="dt-grid-bg h-full min-w-0 flex-1 touch-none bg-[#F6F5F2]"
        viewBox={`${view.x - view.span / 2} ${view.y - view.span / 2} ${view.span} ${view.span}`}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onWheel={(event) => {
          const [x, y] = toWorld(event);
          const factor = event.deltaY > 0 ? 1.2 : 1 / 1.2;
          // keep the spot under the pointer still
          setView({
            x: x + (view.x - x) * factor,
            y: y + (view.y - y) * factor,
            span: view.span * factor,
          });
        }}
      >
        <g fill="none" strokeLinejoin="round" strokeLinecap="round">
          <path d={path} stroke="#222428" strokeWidth={data.width + 2.4} />
          <path d={path} stroke="#DCE0E6" strokeWidth={data.width + 1.4} />
          <path d={path} stroke="#383C45" strokeWidth={data.width} />
        </g>
        {track &&
          lines.map(([label, distance, color]) => {
            if (distance === undefined) return null;
            const at = pointAt(track, distance);
            const half = data.width / 2 + 2;
            const nx = -Math.sin(at.heading) * half;
            const ny = Math.cos(at.heading) * half;
            return (
              <g key={label}>
                <line
                  x1={at.x - nx}
                  y1={at.y - ny}
                  x2={at.x + nx}
                  y2={at.y + ny}
                  stroke={color}
                  strokeWidth={view.span / 160}
                />
                <text
                  x={at.x + view.span / 80}
                  y={at.y - view.span / 80}
                  fontSize={view.span / 45}
                  fill="#222428"
                  stroke="#F6F5F2"
                  strokeWidth={view.span / 240}
                  paintOrder="stroke"
                  fontWeight="bold"
                >
                  {label}
                </text>
              </g>
            );
          })}
        {data.points.map(([x, y], i) => (
          <circle
            key={i}
            data-point={i}
            cx={x}
            cy={y}
            r={view.span / 180}
            fill={i === 0 ? "#16A34A" : "#222428"}
            stroke="#F6F5F2"
            strokeWidth={view.span / 900}
            className="cursor-pointer"
          />
        ))}
      </svg>
    </main>
  );
}
