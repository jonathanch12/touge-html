import type { SaveStatus } from "@/lib/client/run";
import type { Best } from "@/lib/client/storage";
import type { Result } from "@/game/race/session";
import { formatTime } from "@/game/render/format";
import { Overlay, PRIMARY, SECONDARY } from "./ui";

function describe(save: SaveStatus): { text: string; color: string } {
  switch (save.state) {
    case "saving":
      return { text: "Saving your time…", color: "text-slate-300" };
    case "saved": {
      const kind = save.outcome === "added" ? "New entry" : "Improved";
      return { text: `Saved! ${kind} at rank ${save.rank}.`, color: "text-green-300" };
    }
    case "unchanged":
      return {
        text: `Not faster than your leaderboard time (rank ${save.rank}).`,
        color: "text-slate-300",
      };
    case "not_qualified":
      return { text: "Not qualified for the top 100.", color: "text-slate-300" };
    case "not_saved":
      return { text: `Not saved. ${save.reason}`, color: "text-amber-200" };
  }
}

export default function ResultsPanel(props: {
  result: Result;
  sectionName: "Lap" | "Section";
  /** The personal best before this run, if there was one. */
  previousBest: Best | null;
  save: SaveStatus;
  onRetry: () => void;
  onChangeCourse: () => void;
  onMainMenu: () => void;
  onChooseName: () => void;
}) {
  const { result, previousBest, save } = props;
  const status = describe(save);

  return (
    <Overlay title="Finish!">
      <p className="text-center text-4xl font-bold">{formatTime(result.totalMs)}</p>
      <p className="text-center text-sm text-slate-300">
        {!previousBest || result.totalMs < previousBest.totalMs
          ? "New personal best!"
          : `Personal best: ${formatTime(previousBest.totalMs)}`}
      </p>
      <ul>
        {result.sectionMs.map((ms, i) => (
          <li key={i} className="flex justify-between">
            <span>
              {props.sectionName} {i + 1}
            </span>
            <span>{formatTime(ms)}</span>
          </li>
        ))}
      </ul>
      <p role="status" className={`text-center font-bold ${status.color}`}>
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
      <button className={PRIMARY} onClick={props.onChangeCourse}>
        Change course
      </button>
      <button className={PRIMARY} onClick={props.onMainMenu}>
        Main menu
      </button>
    </Overlay>
  );
}
