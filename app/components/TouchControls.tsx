"use client";

import { useEffect, useRef } from "react";
import { CONTROLS, slideTo, type Control } from "@/game/input/touch";
import type { Race } from "@/game/engine";
import { BUTTON_MAX, touchButtons, type Square } from "@/game/render/layout";
import { useWindowSize } from "@/lib/client/device";

const BUTTON =
  "dt-snap absolute z-10 flex touch-none select-none items-center justify-center border border-[#222428]/25 bg-[#F6F5F2]/78 font-mono font-bold text-[#222428] shadow-[inset_0_1px_0_rgba(255,255,255,0.85),0_6px_16px_rgba(34,36,40,0.16)] backdrop-blur-md active:border-[#FF6B00] active:bg-[#FF6B00] active:text-white";

/** Which way the triangle points, turned from "up". */
const TRIANGLES: Partial<Record<Control, number>> = {
  up: 0,
  right: 90,
  down: 180,
  left: 270,
};

const LABELS: Record<Control, string> = {
  left: "Steer left",
  right: "Steer right",
  up: "Accelerate",
  down: "Brake or reverse",
  drift: "Handbrake",
};

const place = ({ x, y, size }: Square) => ({
  left: x,
  top: y,
  width: size,
  height: size,
  borderRadius: size / 4.5,
  // stops the long-press menu on iOS
  WebkitTouchCallout: "none" as const,
});

const noMenu = (event: React.MouseEvent) => event.preventDefault();

/** The control drawn at a point on the screen, if any. */
const controlAt = (x: number, y: number) =>
  (document.elementFromPoint(x, y)?.closest<HTMLElement>("[data-control]")?.dataset
    .control ?? null) as Control | null;

/**
 * Driving buttons over the race. They act on pointer events, not clicks: a click
 * is not sent for a second finger while the first is still held down.
 */
export default function TouchControls({
  race,
  night,
  hasBot = false,
}: {
  race: React.RefObject<Race | null>;
  night: boolean;
  hasBot?: boolean;
}) {
  const { width, height } = useWindowSize();
  /** The control each finger is holding. */
  const fingers = useRef(new Map<number, Control>());

  // Buttons removed from the screen report nothing more, so let go of them.
  useEffect(() => {
    const held = fingers.current;
    const current = race.current;
    return () => {
      for (const finger of held.keys()) current?.releaseControl(finger);
      held.clear();
    };
  }, [race]);

  const buttons = touchButtons(width, height, hasBot);

  const hold = (finger: number, control: Control) => {
    fingers.current.set(finger, control);
    race.current?.holdControl(finger, control);
  };
  const release = (event: React.PointerEvent) => {
    fingers.current.delete(event.pointerId);
    race.current?.releaseControl(event.pointerId);
  };

  return (
    <div onContextMenu={noMenu}>
      {CONTROLS.map((control) => (
        <button
          key={control}
          type="button"
          data-control={control}
          aria-label={LABELS[control]}
          className={BUTTON}
          style={place(buttons[control])}
          onPointerDown={(event) => {
            event.preventDefault();
            hold(event.pointerId, control);
          }}
          onPointerMove={(event) => {
            const current = fingers.current.get(event.pointerId);
            if (!current) return;
            const next = slideTo(current, controlAt(event.clientX, event.clientY));
            if (next !== current) hold(event.pointerId, next);
          }}
          onPointerUp={release}
          onPointerCancel={release}
          onLostPointerCapture={release}
        >
          {control in TRIANGLES ? (
            <svg viewBox="0 0 24 24" className="h-1/2 w-1/2" aria-hidden>
              <path
                d="M12 3 22 20H2Z"
                fill="currentColor"
                transform={`rotate(${TRIANGLES[control]} 12 12)`}
              />
            </svg>
          ) : (
            <span
              className="tracking-[0.06em]"
              style={{ fontSize: (14 * buttons.drift.size) / BUTTON_MAX }}
            >
              DRIFT
            </span>
          )}
        </button>
      ))}

      {night && (
        <button
          type="button"
          aria-label="Car lights"
          className={BUTTON}
          style={{
            ...place(buttons.lights),
            fontSize: (14 * buttons.lights.size) / BUTTON_MAX,
          }}
          onPointerDown={(event) => {
            event.preventDefault();
            race.current?.toggleLights();
          }}
        >
          LIGHT
        </button>
      )}

      {/* 36 px to look at, with 4 px more on each side to tap */}
      <button
        type="button"
        aria-label="Pause"
        className={`${BUTTON} before:absolute before:-inset-1 before:content-['']`}
        style={place(buttons.pause)}
        onPointerUp={() => race.current?.setPaused(true)}
      >
        <svg viewBox="0 0 24 24" className="h-1/2 w-1/2" aria-hidden>
          <path d="M5 4h5v16H5zM14 4h5v16h-5z" fill="currentColor" />
        </svg>
      </button>
    </div>
  );
}
