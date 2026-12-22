import { carShapes } from "@/game/render/cars";
import { INK, OUTLINE } from "@/game/render/theme";
import { CAR_INFO } from "@/lib/catalog";
import { CARS, type CarId } from "@/lib/courses";
import { LINK, PRIMARY, Screen } from "../ui";

/** The car's race artwork, turned to point up. */
function CarPicture({ car }: { car: CarId }) {
  return (
    <svg
      viewBox="-1.3 -2.4 2.6 4.8"
      className="h-28 w-16 rounded-lg border border-[#222428]/10 bg-[#ECEAE4] p-1.5"
      aria-hidden="true"
    >
      <g
        transform="rotate(-90)"
        stroke={INK}
        strokeWidth={OUTLINE * 2}
        strokeLinejoin="round"
        paintOrder="stroke"
      >
        {carShapes(car).map((shape, i) => (
          <path
            key={i}
            d={shape.d}
            fill={shape.fill}
            stroke={shape.flat ? "none" : undefined}
          />
        ))}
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
    <Screen
      kicker="Step 01 // Chassis Select"
      title="Choose your car"
      notice={props.notice}
      maxWidth="max-w-3xl"
    >
      <fieldset className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-5">
        <legend className="sr-only">Car</legend>
        {CARS.map((car, index) => {
          const active = props.car === car;
          return (
            <button
              key={car}
              type="button"
              aria-pressed={active}
              className={`dt-snap relative flex flex-col items-center gap-3 rounded-xl border p-3.5 text-center backdrop-blur-md ${
                active
                  ? "border-[#FF6B00] bg-white/90 shadow-[0_12px_28px_rgba(255,107,0,0.14)] ring-1 ring-[#FF6B00]/60"
                  : "border-[#222428]/15 bg-white/60 hover:border-[#222428]/45 hover:bg-white/80"
              }`}
              onClick={() => props.onChange(car)}
            >
              <span className="dt-tabular flex w-full items-center justify-between font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-[#5A5F6B]">
                <span>0{index + 1}</span>
                <span
                  className={`h-1.5 w-1.5 rounded-full ${
                    active ? "bg-[#FF6B00]" : "bg-[#222428]/15"
                  }`}
                />
              </span>
              <CarPicture car={car} />
              <span className="text-base font-bold tracking-[0.04em] text-[#222428]">
                {CAR_INFO[car].name}
              </span>
            </button>
          );
        })}
      </fieldset>

      <div className="flex flex-wrap items-center justify-between gap-4 border-t border-[#222428]/15 pt-4">
        <div className="flex items-center gap-4">
          <button className={LINK} onClick={props.onBack}>
            Back
          </button>
          <p className="font-mono text-xs text-[#5A5F6B]">All cars drive the same.</p>
        </div>
        <button className={PRIMARY} onClick={props.onNext}>
          Next
        </button>
      </div>
    </Screen>
  );
}
