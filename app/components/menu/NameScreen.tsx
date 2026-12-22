import { useState } from "react";
import type { Attempt, Identity } from "@/lib/client/identity";
import { NAME_MAX_LENGTH, nameProblem, normaliseRecoveryCode } from "@/lib/validation";
import { LINK, PRIMARY, Screen } from "../ui";

function reason(identity: Identity): string | null {
  if (identity.status !== "none") return null;
  if (identity.takenName) {
    return `Someone else claimed "${identity.takenName}" first. Choose another name.`;
  }
  if (identity.refusedName) {
    return `"${identity.refusedName}" is not allowed as a name. Choose another name.`;
  }
  if (identity.lostName) {
    return `"${identity.lostName}" is no longer registered in this browser. Enter a name, or restore it with your recovery code.`;
  }
  return null;
}

/** Choose a new name, or restore one with its recovery code. */
export default function NameScreen(props: {
  identity: Identity;
  onClaim: (name: string) => Promise<Attempt>;
  onRecover: (code: string) => Promise<Attempt>;
  onDone: () => void;
  onBack: () => void;
}) {
  const [restoring, setRestoring] = useState(false);
  const [value, setValue] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    let problem = restoring ? null : nameProblem(value);
    if (restoring && !normaliseRecoveryCode(value)) {
      problem = "A recovery code has 16 letters and numbers.";
    }
    if (problem) return setError(problem);

    setBusy(true);
    const result = restoring
      ? await props.onRecover(value)
      : await props.onClaim(value.trim());
    setBusy(false);
    if (result.ok) props.onDone();
    else setError(result.message);
  };

  const switchMode = () => {
    setRestoring(!restoring);
    setValue("");
    setError(null);
  };

  return (
    <Screen
      kicker={restoring ? "Driver Registry // Recovery" : "Driver Registry // Entry"}
      title={restoring ? "Restore your name" : "Enter your name"}
      notice={reason(props.identity)}
      maxWidth="max-w-lg"
    >
      <form
        onSubmit={submit}
        className="dt-panel flex flex-col items-center gap-4 rounded-2xl p-6 sm:p-8"
        noValidate
      >
        <label className="flex w-full flex-col items-center gap-3 text-center font-mono text-xs text-[#5A5F6B]">
          <span>
            {restoring
              ? "Recovery code"
              : `Up to ${NAME_MAX_LENGTH} letters, numbers or spaces. It cannot be changed later.`}
          </span>
          <input
            // remount when switching, so the field is focused again
            key={String(restoring)}
            autoFocus
            autoComplete="off"
            spellCheck={false}
            maxLength={restoring ? 24 : NAME_MAX_LENGTH}
            value={value}
            onChange={(event) => {
              setValue(event.target.value);
              setError(null);
            }}
            aria-invalid={error !== null}
            className={`dt-snap dt-tabular rounded-lg border bg-white/85 px-4 py-2.5 text-center font-mono text-xl font-bold tracking-[0.14em] text-[#222428] focus:border-[#FF6B00] focus:bg-white ${
              error !== null ? "border-[#E62E2D]" : "border-[#222428]/25"
            } ${restoring ? "w-full max-w-xs uppercase" : "w-52"}`}
          />
        </label>
        <p
          role="alert"
          className="min-h-5 text-center font-mono text-xs font-medium text-[#E62E2D]"
        >
          {error}
        </p>
        <button className={PRIMARY} disabled={busy}>
          {busy ? "Checking…" : restoring ? "Restore" : "Continue"}
        </button>
      </form>

      <div className="flex flex-wrap items-center justify-between gap-4 pt-1">
        <button className={LINK} onClick={props.onBack}>
          Back
        </button>
        <button className={LINK} onClick={switchMode}>
          {restoring ? "Choose a new name instead" : "Restore my name"}
        </button>
      </div>
    </Screen>
  );
}
