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
      className="h-28 w-16 rounded-lg bg-slate-500 p-1"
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
            <CarPicture car={car} />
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
