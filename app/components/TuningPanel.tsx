"use client";

import { useState } from "react";
import { HANDLING_RANGES, type Handling } from "@/game/core/handling";
import { resetTuning, setTuning, tuning } from "@/game/core/tuning";

/** Development only: change handling values while driving. */
export default function TuningPanel() {
  const [open, setOpen] = useState(false);
  const [values, setValues] = useState<Handling>(() => ({ ...tuning }));
  const [copied, setCopied] = useState(false);

  const change = (key: keyof Handling, value: number) => {
    setTuning(key, value);
    setValues({ ...tuning });
    setCopied(false);
  };

  return (
    <div className="absolute left-4 top-1/3 z-10 text-sm">
      <button
        className="rounded bg-slate-900/80 px-3 py-1 font-bold"
        onClick={(event) => {
          setOpen(!open);
          event.currentTarget.blur();
        }}
      >
        {open ? "Close tuning" : "Tuning"}
      </button>
      {open && (
        <div className="mt-2 max-h-[42vh] w-72 overflow-y-auto rounded bg-slate-900/90 p-3">
          {(Object.keys(HANDLING_RANGES) as (keyof Handling)[]).map((key) => {
            const [min, max, step] = HANDLING_RANGES[key];
            return (
              <label key={key} className="mb-2 block">
                <span className="flex justify-between">
                  <span>{key}</span>
                  <span>{values[key]}</span>
                </span>
                <input
                  className="w-full"
                  type="range"
                  min={min}
                  max={max}
                  step={step}
                  value={values[key]}
                  onChange={(event) => change(key, Number(event.target.value))}
                  onPointerUp={(event) => event.currentTarget.blur()}
                />
              </label>
            );
          })}
          <div className="flex gap-2">
            <button
              className="rounded bg-slate-700 px-3 py-1"
              onClick={() => {
                resetTuning();
                setValues({ ...tuning });
              }}
            >
              Reset
            </button>
            <button
              className="rounded bg-slate-700 px-3 py-1"
              onClick={async () => {
                await navigator.clipboard.writeText(JSON.stringify(tuning, null, 2));
                setCopied(true);
              }}
            >
              {copied ? "Copied" : "Copy values"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
