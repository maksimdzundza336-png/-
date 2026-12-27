import { sign, cos, sin, abs, max, min, clamp, round } from './core.js';

// Check both vehicles' local axes so empty corners of their road-aligned boxes cannot hit.
export function touches(dx, dz, psi, width, length, other, w, l) {
  const c = abs(cos(psi - other)), s = abs(sin(psi - other));
  return abs(dx * cos(psi) - dz * sin(psi)) < width + w * c + l * s
    && abs(dz * cos(psi) + dx * sin(psi)) < length + l * c + w * s
    && abs(dx * cos(other) - dz * sin(other)) < w + width * c + length * s
    && abs(dz * cos(other) + dx * sin(other)) < l + length * c + width * s;
}

// Project relative velocity onto the contact normal. Speeds are m/s in the road frame.
export function contact(p, b, dx, dz, band, sw) {
  const side = sign(dx) || sign(b.x) || 1,
    along = sign(dz) || 1;
  const vx = p.dx - b.dx,
    vs = (p.gear < 0 ? -p.u : p.u) * cos(p.psi) - p.v * sin(p.psi) - b.dir * b.u;
  const lateral = sw - abs(dx),
    depth = band - abs(dz);
  // Compare times since crossing the two faces of the expanded rectangle.
  // Only a fresh, well-overlapped bumper crossing transfers longitudinal momentum.
  const across = side * vx,
    closing = along * vs;
  const nose = closing > 0 && lateral > sw * 0.28 && depth < 0.1 + closing / 100
    && depth * across <= lateral * closing;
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
