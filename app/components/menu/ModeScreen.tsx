import type { GameMode } from "@/lib/courses";
import { LINK, Screen } from "../ui";

const OPTIONS: {
  id: GameMode;
  index: string;
  tag: string;
  title: string;
  description: string;
  accent: string;
}[] = [
    {
      id: "vs-bot",
      index: "01",
      tag: "Rival Battle",
      title: "VS Bot",
      description:
        "Race head-to-head against an Easy, Medium, or Hard AI rival. Side-by-side start, live collisions, and pure driving pace.",
      accent: "bg-[#E62E2D]",
    },
    {
      id: "time-trial",
      index: "02",
      tag: "Time Attack",
      title: "Time Trial",
      description:
        "Drive solo against the clock for your fastest run and compete on the online Top 100 leaderboards.",
      accent: "bg-[#FF6B00]",
    },
  ];

export default function ModeScreen(props: {
  mode: GameMode;
  notice: string | null;
  onSelect: (mode: GameMode) => void;
  onBack: () => void;
}) {
  return (
    <Screen
      kicker="Step 01 // Mode Select"
      title="Choose your mode"
      notice={props.notice}
      maxWidth="max-w-3xl"
    >
      <div className="grid gap-4 sm:grid-cols-2">
        {OPTIONS.map((option) => {
          return (
            <button
              key={option.id}
              type="button"
              className="dt-snap group relative flex flex-col justify-between gap-5 rounded-2xl border p-6 text-left backdrop-blur-md border-[#222428]/15 bg-white/65 hover:border-[#FF6B00] hover:bg-white/90 hover:shadow-[0_14px_32px_rgba(255,107,0,0.12)]"
              onClick={() => props.onSelect(option.id)}
            >
              <div className="flex flex-col gap-3">
                <div className="dt-tabular flex items-center justify-between font-mono text-[11px] font-semibold uppercase tracking-[0.18em] text-[#5A5F6B]">
                  <span>{`${option.index} // ${option.tag}`}</span>
                  <span
                    className="h-2 w-2 rounded-full transition-colors bg-[#222428]/20 group-hover:bg-[#FF6B00]"
                  />
                </div>
                <h2 className="dt-skew-subtle text-2xl font-bold uppercase tracking-[-0.02em] text-[#222428] sm:text-3xl">
                  {option.title}
                </h2>
                <p className="text-sm leading-relaxed text-[#5A5F6B]">
                  {option.description}
                </p>
              </div>
              <div className="flex items-center justify-between border-t border-[#222428]/12 pt-3 font-mono text-xs font-semibold uppercase tracking-[0.16em] text-[#222428] group-hover:text-[#FF6B00]">
                <span>Select</span>
                <span aria-hidden="true">→</span>
              </div>
            </button>
          );
        })}
      </div>

      <div className="flex items-center justify-between border-t border-[#222428]/15 pt-4">
        <button className={LINK} onClick={props.onBack}>
          Back
        </button>
      </div>
    </Screen>
  );
}
