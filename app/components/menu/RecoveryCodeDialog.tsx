import { useState } from "react";
import type { Credentials } from "@/lib/client/api";
import { PRIMARY, SECONDARY } from "../ui";

/** Shown once for each new code: the server keeps only a hash of it. */
export default function RecoveryCodeDialog(props: {
  credentials: Credentials;
  onClose: () => void;
}) {
  const { name, recoveryCode } = props.credentials;
  const [copied, setCopied] = useState(false);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="recovery-title"
      className="fixed inset-0 z-30 flex items-center justify-center bg-slate-950/80 p-4"
    >
      <div className="flex w-full max-w-md flex-col items-center gap-4 rounded-2xl bg-slate-900 p-6 text-center">
        <h2 id="recovery-title" className="text-2xl font-bold text-yellow-400">
          Save your recovery code
        </h2>
        <p className="text-sm text-slate-300">
          This code restores the name <strong>{name}</strong> in another browser or after
          clearing your data. It will not be shown again.
        </p>
        <p className="select-all rounded-lg bg-slate-800 px-4 py-2 font-mono text-xl">
          {recoveryCode}
        </p>
        <button
          className={SECONDARY}
          onClick={() =>
            navigator.clipboard.writeText(recoveryCode).then(
              () => setCopied(true),
              () => setCopied(false),
            )
          }
        >
          {copied ? "Copied" : "Copy code"}
        </button>
        <button autoFocus className={PRIMARY} onClick={props.onClose}>
          I have saved it
        </button>
      </div>
    </div>
  );
}
