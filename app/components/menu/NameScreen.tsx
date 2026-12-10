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
      title={restoring ? "Restore your name" : "Enter your name"}
      notice={reason(props.identity)}
    >
      <form onSubmit={submit} className="flex flex-col items-center gap-3" noValidate>
        <label className="flex flex-col items-center gap-2 text-center text-sm text-slate-300">
          {restoring
            ? "Recovery code"
            : `Up to ${NAME_MAX_LENGTH} letters, numbers or spaces. It cannot be changed later.`}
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
            className={`rounded-lg border-2 border-yellow-400 bg-slate-900 px-3 py-2 text-center text-xl font-bold text-white ${
              restoring ? "w-72 uppercase" : "w-48"
            }`}
          />
        </label>
        <p role="alert" className="min-h-5 text-sm text-red-300">
          {error}
        </p>
        <button className={PRIMARY} disabled={busy}>
          {busy ? "Checking…" : restoring ? "Restore" : "Continue"}
        </button>
      </form>

      <button className={LINK} onClick={switchMode}>
        {restoring ? "Choose a new name instead" : "Restore my name"}
      </button>
      <button className={LINK} onClick={props.onBack}>
        Back
      </button>
    </Screen>
  );
}
