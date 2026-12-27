import { TAU, sin, cos, sqrt, abs, atan, min, mod, ease, V } from './core.js';
import { prefs } from './career.js';

// The same continuous station function drives the road mesh, traffic, physics and cameras.
// Four pull-offs fit in one 60-tile period. The last merge ends before the loop seam.
export const DT = 1 / 120,
  period = 8640,
  lanes = [-5.55, -1.85, 1.85, 5.55],
  paved = 8.49;
const tunnelSections = [
  [
    [1008, 1296],
    [3168, 3456],
    [5328, 5616],
    [7200, 7776],
  ],
  [],
  [
    [864, 1296],
    [2736, 3168],
    [5040, 5616],
    [7488, 7776],
  ],
];
export const underpasses = () => tunnelSections[prefs.map];
export function pullOff(s) {
  const id = Math.round((s - 1872) / 2160);
  const offset = s - (1872 + id * 2160);
  return { id, offset, active: abs(offset) <= 50, type: id % 2 ? 'parking' : 'gas' };
}
export const pumpOffsets = [-39, -25, -7, 7, 25, 39];
export function dividerWidth(s) {
  const bay = pullOff(s);
  return bay.type === 'gas' ? 5 * ease(144, 80, abs(bay.offset)) : 0;
}
export function rightEdge(s) {
  const bay = pullOff(s), d = abs(bay.offset);
  if (bay.type === 'gas') return paved + 5 * ease(216, 144, d) + (25 - paved - 5) * ease(144, 80, d);
  return paved + (18 - paved) * ease(216, 80, d);
}
export function routeAt(s, out = {}) {
  const expressway = prefs.map === 1,
    coast = prefs.map === 2;
  const k1 = TAU / (expressway ? 2160 : 1440),
    k2 = TAU / 2880,
    k3 = TAU / 4320,
    l1 = TAU / 1440,
    l2 = TAU / 720;
  const a = k1 * s + 0.265,
    b = k2 * s - 0.466,
    c = k3 * s + 2.05,
    d = l1 * s + 0.267,
    e = l2 * s - 0.43;
  const r1 = coast ? 36 : 26,
    r2 = expressway ? 56 : 36,
    r3 = coast ? 38 : 12,
    height = coast ? 5.4 : expressway ? 3.8 : 1.7;
  const t1 = r1 * sin(a),
    t2 = r2 * sin(b),
    t3 = r3 * sin(c);
  const dx = r1 * k1 * cos(a) + r2 * k2 * cos(b) + r3 * k3 * cos(c),
    inv = 1 / sqrt(1 + dx * dx);
  const curvature = -(t1 * k1 * k1 + t2 * k2 * k2 + t3 * k3 * k3) * inv * inv * inv;
  out.x = t1 + t2 + t3;
  out.y = height * sin(d) + 0.86 * sin(e);
  out.z = -s;
  out.sin = dx * inv;
  out.cos = inv;
  out.heading = atan(dx);
  out.curve = curvature;
  out.bank = -curvature * 42;
  out.slope = (height * l1 * cos(d) + 0.86 * l2 * cos(e)) * inv;
  return out;
}
export function tunnelAt(s) {
  s = mod(s, period);
  for (let [a, b] of underpasses())
    if (s > a - 26 && s < b + 15) return min(ease(a - 18, a + 23, s), ease(b + 13, b - 34, s));
  return 0;
}
export function roadVector(f, x, y = 0, target = V()) {
  return target.set(f.x + f.cos * x - f.sin * f.slope * y, f.y + f.bank * x + y, f.z + f.sin * x + f.cos * f.slope * y);
}
export function roadRot(f, t, heading = 0) {
  const c = cos(heading), s = sin(heading);
  return t.set(f.slope * c + f.bank * s, -f.heading - heading, f.bank * c - f.slope * s, 'YXZ');
}
