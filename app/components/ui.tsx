/** Small pieces shared by the menu screens. */

export const PRIMARY =
  "rounded-full bg-yellow-400 px-6 py-2 font-bold text-slate-900 hover:bg-yellow-300 disabled:opacity-50";
export const SECONDARY =
  "rounded-full border-2 border-yellow-400 px-6 py-2 font-bold text-yellow-300 hover:bg-yellow-400/10";
export const LINK = "text-sm text-slate-300 underline hover:text-white";

export function Screen({
  title,
  notice,
  children,
}: {
  title: string;
  notice?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-6 p-6">
      <h1 className="text-center text-3xl font-bold text-yellow-400">{title}</h1>
      {notice && (
        <p role="status" className="max-w-md text-center text-sm text-amber-200">
          {notice}
        </p>
      )}
      {children}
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
    <fieldset className="flex flex-wrap items-center justify-center gap-2">
      <legend className="sr-only">{props.label}</legend>
      {props.options.map(([value, text]) => (
        <button
          key={value}
          type="button"
          aria-pressed={props.value === value}
          className={`rounded-full border-2 border-yellow-400 px-4 py-1 font-bold ${
            props.value === value ? "bg-yellow-400 text-slate-900" : "text-yellow-300"
          }`}
          onClick={() => props.onChange(value)}
        >
          {text}
        </button>
      ))}
    </fieldset>
  );
}

export function Overlay({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <div className="absolute inset-0 z-20 flex items-center justify-center bg-slate-950/40 p-4">
      <div className="flex max-h-full w-80 flex-col gap-3 overflow-y-auto rounded-2xl bg-slate-900/95 p-6">
        <h2 className="text-center text-2xl font-bold text-yellow-400">{title}</h2>
        {children}
      </div>
    </div>
  );
}
