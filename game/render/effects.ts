/**
 * Drift smoke, skid marks and guardrail sparks. They are updated once per
 * physics step, read the car and never change it.
 */
import { speedOf, STEP, type CarState } from "../core/car";
import { IMPACT_SPEED } from "../core/collision";
import { project, type Track } from "../track/track";

export const MAX_MARKS = 900;
export const MAX_PUFFS = 90;
export const MAX_SPARKS = 60;

export interface Mark {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  age: number;
  life: number;
}

export interface Effects {
  /** A ring buffer: the oldest marks are replaced first. */
  marks: Mark[];
  nextMark: number;
  /** Where each rear tyre was on the previous step, while sliding. */
  tyres: [number, number][] | null;
  puffs: Particle[];
  sparks: Particle[];
  /** The latest hard impact, drawn as a short burst. */
  burst: { x: number; y: number; age: number } | null;
  steps: number;
}

export const createEffects = (): Effects => ({
  marks: [],
  nextMark: 0,
  tyres: null,
  puffs: [],
  sparks: [],
  burst: null,
  steps: 0,
});

export const BURST_SECONDS = 0.18;
/** Sideways speed at which the tyres start to mark the road. */
const SLIDE_SPEED = 3.5;

export function isSliding(car: CarState): boolean {
  const side = -car.vx * Math.sin(car.heading) + car.vy * Math.cos(car.heading);
  return speedOf(car) > 8 && (Math.abs(side) > SLIDE_SPEED || car.traction < 0.5);
}

function advance(list: Particle[], drag: number) {
  for (let i = list.length - 1; i >= 0; i--) {
    const p = list[i];
    p.age += STEP;
    if (p.age >= p.life) {
      list.splice(i, 1);
      continue;
    }
    p.x += p.vx * STEP;
    p.y += p.vy * STEP;
    p.vx *= drag;
    p.vy *= drag;
  }
}

function emit(list: Particle[], particle: Particle, limit: number) {
  if (list.length >= limit) list.shift();
  list.push(particle);
}

/** `impact` is the speed into the guardrail on this step, or 0. */
export function stepEffects(
  effects: Effects,
  car: CarState,
  track: Track,
  trackIndex: number,
  impact: number,
) {
  effects.steps++;
  advance(effects.puffs, 0.95);
  advance(effects.sparks, 0.92);
  if (effects.burst && (effects.burst.age += STEP) >= BURST_SECONDS) {
    effects.burst = null;
  }

  const cos = Math.cos(car.heading);
  const sin = Math.sin(car.heading);

  if (isSliding(car)) {
    const tyres = [-0.8, 0.8].map((side): [number, number] => [
      car.x - cos * 1.3 - sin * side,
      car.y - sin * 1.3 + cos * side,
    ]);
    effects.tyres?.forEach(([x1, y1], i) => {
      const [x2, y2] = tyres[i];
      effects.marks[effects.nextMark] = { x1, y1, x2, y2 };
      effects.nextMark = (effects.nextMark + 1) % MAX_MARKS;
    });
    effects.tyres = tyres;
    if (effects.steps % 3 === 0) {
      for (const [x, y] of tyres) {
        emit(
          effects.puffs,
          {
            x,
            y,
            vx: car.vx * 0.15 + (Math.random() - 0.5) * 3,
            vy: car.vy * 0.15 + (Math.random() - 0.5) * 3,
            age: 0,
            life: 0.7,
          },
          MAX_PUFFS,
        );
      }
    }
  } else {
    effects.tyres = null;
  }

  if (impact > IMPACT_SPEED) {
    // The rail is on the side of the road the car is on.
    const near = project(track, car.x, car.y, trackIndex);
    const nx = (car.x - near.x) / (near.offset || 1);
    const ny = (car.y - near.y) / (near.offset || 1);
    const x = near.x + (nx * track.width) / 2;
    const y = near.y + (ny * track.width) / 2;
    effects.burst = { x, y, age: 0 };
    const count = Math.min(18, 4 + Math.round(impact));
    for (let i = 0; i < count; i++) {
      const speed = 6 + Math.random() * 12;
      const angle = Math.atan2(-ny, -nx) + (Math.random() - 0.5) * 2.4;
      emit(
        effects.sparks,
        {
          x,
          y,
          vx: Math.cos(angle) * speed + car.vx * 0.3,
          vy: Math.sin(angle) * speed + car.vy * 0.3,
          age: 0,
          life: 0.2 + Math.random() * 0.25,
        },
        MAX_SPARKS,
      );
    }
  }
}
