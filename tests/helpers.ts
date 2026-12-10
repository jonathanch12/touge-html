import { NO_INPUT, speedOf, type CarInput } from "@/game/core/car";
import { DEFAULT_HANDLING, type Handling } from "@/game/core/handling";
import { stepSession, type Session } from "@/game/race/session";
import { pointAt } from "@/game/track/track";

/** A simple computer driver that follows the middle of the road. */
export function autopilot(
  session: Session,
  handling: Handling = DEFAULT_HANDLING,
): CarInput {
  const { car, track } = session;
  const speed = speedOf(car);
  const wrap = (angle: number) => Math.atan2(Math.sin(angle), Math.cos(angle));
  const aim = pointAt(track, session.trackDistance + 8 + speed * 0.45);
  const error = wrap(Math.atan2(aim.y - car.y, aim.x - car.x) - car.heading);
  const ahead = pointAt(track, session.trackDistance + 15 + speed);
  const here = pointAt(track, session.trackDistance);
  const bend = Math.abs(wrap(ahead.heading - here.heading));
  const target = Math.max(18, handling.maxSpeed - bend * 30);
  return {
    ...NO_INPUT,
    throttle: speed < target,
    brake: speed > target + 4,
    steer: Math.max(-1, Math.min(1, error * 3)),
  };
}

export function drive(
  session: Session,
  handling: Handling = DEFAULT_HANDLING,
  maxSeconds = 300,
) {
  let hits = 0;
  let topSpeed = 0;
  for (let i = 0; i < maxSeconds * 60 && session.phase !== "finished"; i++) {
    const before = session.car.penaltySteps;
    stepSession(session, autopilot(session, handling), handling);
    if (before === 0 && session.car.penaltySteps > 0) hits++;
    topSpeed = Math.max(topSpeed, speedOf(session.car));
  }
  return { hits, topSpeed };
}
