/** Shared Daylight Telemetry UI primitives for menus and race overlays. */

export const PRIMARY =
  "dt-snap inline-flex items-center justify-center gap-2 rounded-lg border border-[#222428] bg-[#222428] px-6 py-2.5 text-sm font-bold uppercase tracking-[0.12em] text-[#F6F5F2] hover:-skew-x-6 hover:border-[#FF6B00] hover:bg-[#FF6B00] hover:text-white active:scale-[0.98] disabled:pointer-events-none disabled:opacity-45";

export const SECONDARY =
  "dt-snap inline-flex items-center justify-center gap-2 rounded-lg border border-[#222428]/25 bg-white/65 px-5 py-2 text-sm font-bold uppercase tracking-[0.1em] text-[#222428] backdrop-blur-md hover:-skew-x-6 hover:border-[#FF6B00] hover:text-[#FF6B00] active:scale-[0.98] disabled:pointer-events-none disabled:opacity-40";

export const LINK =
  "dt-snap inline-flex items-center gap-1.5 font-mono text-xs font-medium uppercase tracking-[0.14em] text-[#5A5F6B] underline decoration-[#222428]/25 underline-offset-4 hover:text-[#FF6B00] hover:decoration-[#FF6B00]";

export function Screen({
  title,
  kicker,
  notice,
  maxWidth = "max-w-3xl",
  children,
}: {
  title: string;
  kicker?: string;
  notice?: React.ReactNode;
  maxWidth?: string;
  children: React.ReactNode;
}) {
  return (
    <main className="dt-grid-bg flex min-h-dvh w-full flex-col items-center justify-center px-5 py-16 sm:px-8">
      <div className={`flex w-full ${maxWidth} flex-col gap-6`}>
        <header className="flex flex-col gap-2 border-b border-[#222428]/15 pb-4">
          {kicker && (
            <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.22em] text-[#5A5F6B]">
              {kicker}
            </p>
          )}
          <h1 className="text-3xl font-bold uppercase tracking-[-0.03em] text-[#222428] sm:text-4xl">
            {title}
          </h1>
        </header>
        {notice && (
          <p
            role="status"
            className="rounded-lg border border-[#FF6B00]/35 bg-[#FF6B00]/8 px-4 py-2.5 font-mono text-xs text-[#222428]"
          >
            {notice}
          </p>
        )}
        {children}
      </div>
    </main>
  );
}

export function Choice<T extends string>(props: {
  label: string;
  value: T;
  options: readonly (readonly [T, string])[];
  onChange: (value: T) => void;
}) {
  return (
    <fieldset className="inline-flex flex-wrap items-center gap-1.5 rounded-lg border border-[#222428]/15 bg-white/55 p-1 backdrop-blur-md">
      <legend className="sr-only">{props.label}</legend>
      {props.options.map(([value, text]) => {
        const active = props.value === value;
        return (
          <button
            key={value}
            type="button"
            aria-pressed={active}
            className={`dt-snap rounded-md px-3.5 py-1.5 text-xs font-bold uppercase tracking-[0.1em] ${
              active
                ? "bg-[#222428] text-[#F6F5F2] shadow-xs ring-1 ring-[#FF6B00]/70"
                : "text-[#5A5F6B] hover:bg-white/80 hover:text-[#FF6B00]"
            }`}
            onClick={() => props.onChange(value)}
          >
            {text}
          </button>
        );
      })}
    </fieldset>
  );
}

export function Overlay({
  title,
  kicker,
  children,
}: {
  title: string;
  kicker?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="absolute inset-0 z-20 flex items-center justify-center bg-[#222428]/35 p-4 backdrop-blur-[4px]">
      <div className="dt-panel-strong flex max-h-full w-full max-w-sm flex-col gap-3.5 overflow-y-auto rounded-2xl p-6 text-[#222428]">
        <div className="border-b border-[#222428]/15 pb-3 text-center">
          {kicker && (
            <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.22em] text-[#5A5F6B]">
              {kicker}
            </p>
          )}
          <h2 className="text-2xl font-bold uppercase tracking-[-0.02em] text-[#222428]">
            {title}
          </h2>
        </div>
        {children}
      </div>
    </div>
  );
}
