import type { BestState } from "@/lib/client/bests";
import type { SaveStatus } from "@/lib/client/run";
import type { Result, VsBotResult } from "@/game/race/session";
import { formatTime } from "@/game/render/format";
import { Overlay, PRIMARY, SECONDARY } from "./ui";

function describe(save: SaveStatus): { text: string; color: string } {
  switch (save.state) {
    case "saving":
      return { text: "Saving your time…", color: "text-[#5A5F6B]" };
    case "saved": {
      const kind = save.outcome === "added" ? "New entry" : "Improved";
      return { text: `Saved! ${kind}.`, color: "text-[#FF6B00]" };
    }
    case "unchanged":
      return {
        text: `Not faster than your leaderboard time (rank ${save.rank}).`,
        color: "text-[#5A5F6B]",
      };
    case "not_qualified":
      return { text: "Not qualified for the top 100.", color: "text-[#5A5F6B]" };
    case "not_saved":
      return { text: `Not saved. ${save.reason}`, color: "text-[#E62E2D]" };
  }
}

export default function ResultsPanel(props: {
  result: Result;
  sectionName: "Lap" | "Section";
  /** The player's record on this leaderboard, from the server. */
  best: BestState;
  save: SaveStatus;
  onRetry: () => void;
  onChangeCourse: () => void;
  onMainMenu: () => void;
  onChooseName: () => void;
}) {
  const { result, best, save } = props;
  const status = describe(save);
  const record = best.state === "ready" ? best.best : null;

  return (
    <Overlay kicker="Time Attack // Complete" title="Finish!">
      <p className="dt-tabular text-center font-mono text-4xl font-bold tracking-[-0.03em] text-[#222428]">
        {formatTime(result.totalMs)}
      </p>
      {/* The server decides what is a personal best. */}
      {save.state === "saved" && (
        <div className="dt-tabular rounded-lg border border-[#FF6B00]/40 bg-[#FF6B00]/10 px-3 py-2 text-center font-mono text-xs font-semibold text-[#222428]">
          <p className="uppercase tracking-[0.14em] text-[#FF6B00]">New personal best!</p>
          <p className="mt-0.5">New rank: {save.rank}</p>
        </div>
      )}
      {save.state === "unchanged" && record && (
        <p className="dt-tabular text-center font-mono text-xs text-[#5A5F6B]">
          Personal best: {formatTime(record.totalMs)}
        </p>
      )}
      <ul className="divide-y divide-[#222428]/12 rounded-xl border border-[#222428]/12 bg-[#ECEAE4]/70 px-3.5 py-1 font-mono text-xs">
        {result.sectionMs.map((ms, i) => (
          <li key={i} className="dt-tabular flex justify-between py-2">
            <span className="uppercase tracking-[0.12em] text-[#5A5F6B]">
              {props.sectionName} {i + 1}
            </span>
            <span className="font-bold text-[#222428]">{formatTime(ms)}</span>
          </li>
        ))}
      </ul>
      <p
        role="status"
        className={`text-center font-mono text-xs font-semibold ${status.color}`}
      >
        {status.text}
      </p>
      {save.state === "not_saved" && save.needsName && (
        <button className={SECONDARY} onClick={props.onChooseName}>
          Choose a name
        </button>
      )}
      <button className={PRIMARY} onClick={props.onRetry}>
        Retry
      </button>
      <button className={SECONDARY} onClick={props.onChangeCourse}>
        Change course
      </button>
      <button className={SECONDARY} onClick={props.onMainMenu}>
        Main menu
      </button>
    </Overlay>
  );
}

export function VsBotResultsPanel(props: {
  result: VsBotResult;
  onRetry: () => void;
  onChangeCourse: () => void;
  onMainMenu: () => void;
}) {
  const { result } = props;
  const won = result.outcome === "win";

  return (
    <Overlay kicker="VS Bot // Complete" title={won ? "WIN" : "LOSE"}>
      <p
        className={`dt-skew-subtle text-center font-mono text-xs font-bold uppercase tracking-[0.22em] ${
          won ? "text-[#FF6B00]" : "text-[#E62E2D]"
        }`}
      >
        {won ? "Victory" : "Defeat"}
      </p>

      <ul className="divide-y divide-[#222428]/12 rounded-xl border border-[#222428]/12 bg-[#ECEAE4]/70 px-3.5 py-1 font-mono text-xs">
        <li className="dt-tabular flex items-center justify-between py-2.5">
          <span className="uppercase tracking-[0.12em] text-[#5A5F6B]">Your time</span>
          <span
            className={`text-base font-bold ${
              result.playerMs === null ? "text-[#E62E2D]" : "text-[#222428]"
            }`}
          >
            {result.playerMs === null ? "DNF" : formatTime(result.playerMs)}
          </span>
        </li>
        <li className="dt-tabular flex items-center justify-between py-2.5">
          <span className="uppercase tracking-[0.12em] text-[#5A5F6B]">Bot time</span>
          <span
            className={`text-base font-bold ${
              result.botMs === null ? "text-[#E62E2D]" : "text-[#222428]"
            }`}
          >
            {result.botMs === null ? "DNF" : formatTime(result.botMs)}
          </span>
        </li>
      </ul>

      <button className={PRIMARY} onClick={props.onRetry}>
        Retry
      </button>
      <button className={SECONDARY} onClick={props.onChangeCourse}>
        Change course
      </button>
      <button className={SECONDARY} onClick={props.onMainMenu}>
        Main menu
      </button>
    </Overlay>
  );
}
