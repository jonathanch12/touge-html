export const clamp = (value: number, min: number, max: number) =>
  value < min ? min : value > max ? max : value;

export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/** Interpolate between two angles the short way round. */
export const lerpAngle = (a: number, b: number, t: number) => {
  const turn = Math.PI * 2;
  const delta = ((((b - a + Math.PI) % turn) + turn) % turn) - Math.PI;
  return a + delta * t;
};
