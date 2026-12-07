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
    <main className="flex min-h-dvh flex-col items-center justify-center gap-6 p-6">
      <svg viewBox="0 0 200 100" className="w-72" aria-hidden="true">
        <path d={PATH} fill="none" stroke="#2b3750" strokeWidth="8" />
        {Array.from({ length: LIGHTS }, (_, i) => (
          <circle key={i} r="5" fill="#ffd23f" opacity={1 - i * 0.13}>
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
      <p role="status" className="text-xl font-bold text-yellow-400">
        Loading…
      </p>
    </main>
  );
}
