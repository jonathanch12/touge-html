import { useEffect } from "react";

const DURATION_MS = 1800;
/** A figure of eight lying on its side. */
const PATH =
  "M100 50 C 120 20, 185 10, 185 50 S 120 80, 100 50 C 80 20, 15 10, 15 50 S 80 80, 100 50 Z";
const LIGHTS = 6;
const LAP_SECONDS = 2.4;

export default function LoadingScreen({ onDone }: { onDone: () => void }) {
  useEffect(() => {
    const timer = setTimeout(onDone, DURATION_MS);
    return () => clearTimeout(timer);
  }, [onDone]);

  return (
    <main className="dt-grid-bg flex min-h-dvh flex-col items-center justify-center gap-6 p-6">
      <div className="dt-panel flex flex-col items-center gap-5 rounded-2xl px-10 py-8">
        <svg viewBox="0 0 200 100" className="w-72" aria-hidden="true">
          <path d={PATH} fill="none" stroke="rgba(34, 36, 40, 0.16)" strokeWidth="9" />
          <path
            d={PATH}
            fill="none"
            stroke="#222428"
            strokeWidth="1.5"
            strokeDasharray="4 4"
          />
          {Array.from({ length: LIGHTS }, (_, i) => (
            <circle
              key={i}
              r={i === 0 ? 5.5 : 4.5}
              fill={i === 0 ? "#E62E2D" : "#FF6B00"}
              opacity={1 - i * 0.14}
            >
              <animateMotion
                path={PATH}
                dur={`${LAP_SECONDS}s`}
                // negative: already spread out when the screen appears
                begin={`-${(LAP_SECONDS - i * 0.09).toFixed(2)}s`}
                repeatCount="indefinite"
              />
            </circle>
          ))}
        </svg>
        <p
          role="status"
          className="font-mono text-xs font-semibold uppercase tracking-[0.24em] text-[#222428]"
        >
          Loading…
        </p>
      </div>
    </main>
  );
}
