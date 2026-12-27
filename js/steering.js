import { abs, clamp, damp, ease, lerp, move } from './core.js';

// wheel is the driver's normalized rack position, delta the equivalent bicycle angle.
export function steer(p, c, stick, h, assist) {
  const speed = p.u, reverse = p.gear < 0;
  if (stick) {
    // One continuous travel rate even when crossing centre under opposite lock.
    p.wheel = move(p.wheel, stick, h * lerp(2.7, 8.5, ease(2, 22, speed)));
  } else {
    // Caster needs rolling contact. At rest neither the rack nor the wheels move.
    if (!speed) return;
    const caster = 0.12 * ease(0, 3, speed) + 5.8 * ease(2, 20, speed) + 2.1 * ease(20, 70, speed);
    p.wheel = damp(p.wheel, 0, caster * (reverse ? 0.5 : 1), h);
  }
  const moving = ease(2, 9, speed);
  const lock = c.van ? 0.56 : 0.6;
  const rack = (0.691 * (1 + 0.878 * ease(30, 88, speed))) / (1 + 0.00439 * speed * speed);
  const range = reverse ? lock / (1 + 0.018 * speed * speed) : lerp(lock, rack, moving);
  const input = p.wheel * (1 - 0.37 * moving * (1 - p.wheel * p.wheel));
  const correction = reverse ? 0 : ease(6, 18, speed) * (1 - abs(input)) * clamp(assist, -rack, rack);
  const target = clamp(input * range + correction, -lock, lock);
  p.delta = lerp(target, damp(p.delta, target, stick ? 20 : 13, h), moving);
}

// Both front wheels roll around the same point on the rear axle.
export function frontAngle(delta, wheelbase, hubX) {
  const tangent = Math.tan(delta);
  return Math.atan2(wheelbase * tangent, wheelbase - hubX * tangent);
}
