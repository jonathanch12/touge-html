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
      className="fixed inset-0 z-30 flex items-center justify-center bg-[#222428]/45 p-4 backdrop-blur-sm"
    >
      <div className="dt-panel-strong flex w-full max-w-md flex-col items-center gap-4 rounded-2xl p-6 text-center text-[#222428] sm:p-8">
        <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.22em] text-[#FF6B00]">
          One-time credential
        </p>
        <h2
          id="recovery-title"
          className="text-2xl font-bold uppercase tracking-[-0.02em]"
        >
          Save your recovery code
        </h2>
        <p className="text-sm leading-relaxed text-[#5A5F6B]">
          This code restores the name{" "}
          <strong className="font-mono text-[#222428]">{name}</strong> in another browser
          or after clearing your data. It will not be shown again.
        </p>
        <p className="dt-tabular w-full select-all rounded-lg border border-[#222428]/20 bg-[#ECEAE4] px-4 py-3 font-mono text-lg font-bold tracking-[0.16em] text-[#222428]">
          {recoveryCode}
        </p>
        <div className="flex w-full flex-col gap-2.5 pt-1 sm:flex-row sm:justify-center">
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
    </div>
  );
}
