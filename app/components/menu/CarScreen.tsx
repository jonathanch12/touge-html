import { CAR_INFO } from "@/lib/catalog";
import { CARS, type CarId } from "@/lib/courses";
import { LINK, PRIMARY, Screen } from "../ui";

/** Placeholder top view of a car, until Phase 8 artwork. */
function CarPicture({ color }: { color: string }) {
  return (
    <svg viewBox="0 0 44 80" className="h-20 w-11" aria-hidden="true">
      <g fill="#1c2230">
        <rect x="1" y="12" width="9" height="16" rx="3" />
        <rect x="34" y="12" width="9" height="16" rx="3" />
        <rect x="1" y="52" width="9" height="16" rx="3" />
        <rect x="34" y="52" width="9" height="16" rx="3" />
      </g>
      <g stroke="#1c2230" strokeWidth="3">
        <rect x="5" y="3" width="34" height="74" rx="11" fill={color} />
        <rect x="10" y="23" width="24" height="14" rx="4" fill="#7fd4ff" />
        <rect x="10" y="42" width="24" height="24" rx="5" fill="#2b3040" />
      </g>
    </svg>
  );
}

export default function CarScreen(props: {
  car: CarId;
  notice: string | null;
  onChange: (car: CarId) => void;
  onNext: () => void;
  onBack: () => void;
}) {
  return (
    <Screen title="Choose your car" notice={props.notice}>
      <fieldset className="flex flex-wrap justify-center gap-3">
        <legend className="sr-only">Car</legend>
        {CARS.map((car) => (
          <button
            key={car}
            aria-pressed={props.car === car}
            className={`flex w-28 flex-col items-center gap-2 rounded-2xl border-4 p-3 font-bold ${
              props.car === car
                ? "border-yellow-400 bg-slate-800"
                : "border-slate-700 hover:border-slate-500"
            }`}
            onClick={() => props.onChange(car)}
          >
            <CarPicture color={CAR_INFO[car].color} />
            {CAR_INFO[car].name}
          </button>
        ))}
      </fieldset>
      <p className="text-sm text-slate-400">All cars drive the same.</p>
      <button className={PRIMARY} onClick={props.onNext}>
        Next
      </button>
      <button className={LINK} onClick={props.onBack}>
        Back
      </button>
    </Screen>
  );
}
