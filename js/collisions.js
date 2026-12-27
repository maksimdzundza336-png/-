import { sign, cos, sin, abs, max, min, clamp, round } from './core.js';

// Project relative velocity onto the contact normal. Speeds are m/s in the road frame.
export function contact(p, b, dx, dz, band, sw) {
  const side = sign(dx) || sign(b.x) || 1,
    along = sign(dz) || 1;
  const vx = p.dx - b.dx,
    vs = (p.gear < 0 ? -p.u : p.u) * cos(p.psi) - p.v * sin(p.psi) - b.dir * b.u;
  const lateral = sw - abs(dx),
    depth = band - abs(dz);
  // Compare times since crossing the two faces of the expanded rectangle.
  // The rounded outer 32 cm of each bumper deflects a glancing corner clip.
  const across = side * vx,
    closing = along * vs;
  const nose = closing > 0 && lateral > 0.32 && (across <= 0 || depth / closing <= lateral / across || depth < lateral);
  const nx = nose ? 0 : side,
    ns = nose ? along : 0;
  const relSpeed = max(0, nx * vx + ns * vs);
  return { side, along, nose, relSpeed, vs };
}

export function damage(relSpeed, direct, durability) {
  const critical = direct && relSpeed * 3.6 > 110 + 1e-9;
  const severity = clamp(relSpeed / (direct ? 110 / 3.6 : 18));
  const loss = round((8 + 17 * severity) / durability);
  return { critical, severity, loss };
}

export function deflect(p, side, relSpeed) {
  const impulse = clamp(0.66 + relSpeed * 0.16, 0.66, 2.62);
  // Convert the road-side normal to the car's frame without resetting its heading.
  side *= cos(p.psi) < 0 ? -1 : 1;
  p.v = -side * impulse;
  p.psi -= side * min(0.052, impulse * 0.023);
  p.yaw = -side * (0.052 + 0.053 * impulse);
  p.delta = side * min(0, p.delta * side);
  p.dx = (p.gear < 0 ? -p.u : p.u) * sin(p.psi) + p.v * cos(p.psi);
}
