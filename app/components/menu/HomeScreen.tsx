import Link from "next/link";
import { useTouchLayout } from "@/lib/client/device";
import type { Identity } from "@/lib/client/identity";
import { SECONDARY } from "../ui";

export default function HomeScreen(props: {
  identity: Identity;
  busy: boolean;
  onStart: () => void;
}) {
  const { identity } = props;
  const touch = useTouchLayout() !== "none";
  const name =
    identity.status === "registered" || identity.status === "offline"
      ? identity.name
      : null;

  return (
    <main className="dt-grid-bg flex min-h-dvh w-full flex-col justify-between px-6 py-16 sm:px-12">
      <div className="mx-auto flex w-full max-w-4xl flex-1 flex-col justify-center gap-10">
        <div className="grid items-center gap-10 md:grid-cols-[1.35fr_auto]">
          <section className="flex flex-col gap-5">
            <div className="flex items-center gap-3 font-mono text-[11px] font-semibold uppercase tracking-[0.22em] text-[#5A5F6B]">
              <span className="inline-block h-2 w-2 rounded-full bg-[#FF6B00]" />
              <span>Time Attack // 06 Courses · 05 Chassis</span>
            </div>

            <h1 className="text-5xl font-bold uppercase leading-[0.94] tracking-[-0.04em] text-[#222428] sm:text-7xl">
              Touge
              <span className="block text-[#5A5F6B]">HTML</span>
            </h1>

            <div className="min-h-8 border-l-2 border-[#FF6B00] pl-3.5 font-mono text-xs text-[#222428]">
              {name ? (
                <p className="dt-tabular uppercase tracking-[0.12em]">
                  <span className="text-[#5A5F6B]">Driver // </span>
                  <span className="whitespace-pre font-semibold">{name}</span>
                </p>
              ) : (
                <p className="uppercase tracking-[0.12em] text-[#5A5F6B]">
                  Single-player mountain time attack
                </p>
              )}
              {identity.status === "offline" && (
                <p className="mt-1 text-[#E62E2D]">
                  {identity.pending
                    ? "Offline: your name will be claimed when the connection returns."
                    : "Offline: times may not be saved."}
                </p>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Link href="/leaderboard" className={SECONDARY}>
                Leaderboard
              </Link>
            </div>
          </section>

          <div className="flex flex-col items-center gap-3">
            <button
              className="dt-snap group relative flex h-40 w-40 items-center justify-center rounded-full border border-[#222428] bg-[#222428] text-2xl font-bold uppercase tracking-[0.16em] text-[#F6F5F2] shadow-[0_18px_40px_rgba(34,36,40,0.18)] hover:scale-[1.03] hover:border-[#FF6B00] hover:bg-[#FF6B00] hover:text-white active:scale-[0.97] active:border-[#E62E2D] active:bg-[#E62E2D] disabled:pointer-events-none disabled:opacity-55"
              disabled={props.busy}
              onClick={props.onStart}
            >
              <span
                aria-hidden="true"
                className="pointer-events-none absolute inset-2 rounded-full border border-white/25 transition-colors group-hover:border-white/50"
              />
              <span className="dt-snap group-hover:-skew-x-6">
                {props.busy ? "…" : "START"}
              </span>
            </button>
            <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#5A5F6B]">
              Ignition
            </span>
          </div>
        </div>
      </div>

      <footer className="mx-auto flex w-full max-w-4xl flex-col gap-2 border-t border-[#222428]/15 pt-4 text-center sm:flex-row sm:items-center sm:justify-between sm:text-left">
        {!touch && (
          <p className="font-mono text-[11px] leading-relaxed text-[#5A5F6B]">
            W / Up accelerate · S / Down brake &amp; reverse · A D / Left Right steer ·
            Space handbrake · R restart · Esc pause · C camera
          </p>
        )}
        <p className="shrink-0 font-mono text-[11px] text-[#8B909C]">
          Unofficial fan project, not affiliated with any rights holder.
        </p>
      </footer>
    </main>
  );
}
