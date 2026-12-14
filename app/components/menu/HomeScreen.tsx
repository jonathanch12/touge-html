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
    <main className="flex min-h-dvh flex-col items-center justify-center gap-6 p-6">
      <h1 className="text-5xl font-bold text-yellow-400">Touge HTML</h1>

      <p className="min-h-6 text-center text-slate-300">
        {name && <span className="whitespace-pre">Driver: {name}</span>}
        {identity.status === "offline" && (
          <span className="block text-sm text-amber-200">
            {identity.pending
              ? "Offline: your name will be claimed when the connection returns."
              : "Offline: times may not be saved."}
          </span>
        )}
      </p>

      <button
        className="h-36 w-36 rounded-full bg-yellow-400 text-3xl font-bold text-slate-900 shadow-lg hover:bg-yellow-300 disabled:opacity-60"
        disabled={props.busy}
        onClick={props.onStart}
      >
        {props.busy ? "…" : "START"}
      </button>

      <Link href="/leaderboard" className={SECONDARY}>
        Leaderboard
      </Link>

      {!touch && (
        <p className="max-w-md text-center text-sm text-slate-400">
          W / Up accelerate · S / Down brake and reverse · A D / Left Right steer · Space
          handbrake · R restart · Esc pause · C camera
        </p>
      )}
      <p className="text-xs text-slate-500">
        Unofficial fan project, not affiliated with any rights holder.
      </p>
    </main>
  );
}
