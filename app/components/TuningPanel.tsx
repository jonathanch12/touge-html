"use client";

import { useState } from "react";
import { DEFAULT_HANDLING, HANDLING_RANGES, type TunableKey } from "@/game/core/handling";
import { resetTuning, setTuning, TUNABLE_KEYS, tunedValues } from "@/game/core/tuning";
import type { GameStorage } from "@/lib/client/storage";
import { PRIMARY, SECONDARY } from "./ui";

interface Props {
  storage: GameStorage;
  /** Development only: copy every value, to paste into handling.ts. */
  copyValues: boolean;
  onBack: () => void;
}

/**
 * Handling values, shown in the pause menu only, so they never change during a
 * run. Top speed and acceleration are locked and set by the course, so they are
 * not shown.
 */
export default function TuningPanel({ storage, copyValues, onBack }: Props) {
  const [values, setValues] = useState(tunedValues);
  const [copied, setCopied] = useState(false);

  const update = () => {
    const tuned = tunedValues();
    storage.saveTuning(tuned);
    setValues(tuned);
    setCopied(false);
  };

  const change = (key: TunableKey, value: number) => {
    setTuning(key, value);
    update();
  };

  return (
    <>
      <div className="divide-y divide-[#222428]/10 font-mono text-xs">
        {TUNABLE_KEYS.map((key) => {
          const [min, max, step] = HANDLING_RANGES[key];
          return (
            <label key={key} className="block py-2 first:pt-0">
              <span className="dt-tabular mb-1 flex justify-between">
                <span className="text-[#5A5F6B]">{key}</span>
                <span className="font-bold text-[#222428]">{values[key]}</span>
              </span>
              <input
                className="w-full cursor-pointer accent-[#FF6B00]"
                type="range"
                min={min}
                max={max}
                step={step}
                value={values[key]}
                onChange={(event) => change(key, Number(event.target.value))}
              />
            </label>
          );
        })}
      </div>
      <div className="flex justify-center gap-2 pt-1">
        <button
          className={SECONDARY}
          onClick={() => {
            resetTuning();
            update();
          }}
        >
          Reset
        </button>
        {copyValues && (
          <button
            className={SECONDARY}
            onClick={async () => {
              await navigator.clipboard.writeText(
                JSON.stringify({ ...DEFAULT_HANDLING, ...tunedValues() }, null, 2),
              );
              setCopied(true);
            }}
          >
            {copied ? "Copied" : "Copy"}
          </button>
        )}
      </div>
      <button className={PRIMARY} onClick={onBack}>
        Back
      </button>
    </>
  );
}
