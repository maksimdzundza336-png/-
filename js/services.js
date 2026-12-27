// All footprints use road coordinates (metres from the centre of a service area).
import { pumpOffsets, rightEdge, dividerWidth, paved } from './road.js';

export const pumps = pumpOffsets.map(z => ({ x: 19.6, z, w: 2.78, l: 5.55 }));
export const bays = [];
export const parked = [];
function row(x, z, count, depth, pitch, occupied, truck = false) {
  for (let i = 0; i < count; i++) {
    const bay = { x, z: z + i * pitch, depth, pitch, truck };
    bays.push(bay);
    if (occupied.includes(i)) parked.push({ ...bay, w: truck ? 17.4 : 4.57, l: truck ? 2.58 : 2.04 });
  }
}
row(31.7, -56, 8, 19, 6, [0, 3, 5], true);
row(22.2, 11, 14, 6.4, 3.7, [1, 4, 8, 12]);
row(38.2, 11, 14, 6.4, 3.7, [0, 3, 6, 10, 13]);

// The guardrail mesh joins samples four metres apart. Test the actual corners
// against those same segments so steering along the fork does not narrow it.
function rail(edge, s) {
  const start = Math.floor(s / 4) * 4, t = (s - start) / 4;
  return edge(start) * (1 - t) + edge(start + 4) * t;
}
export function rampLimits(car, width, length, divided) {
  const c = Math.cos(car.psi), s = Math.sin(car.psi);
  let left = -Infinity, right = Infinity;
  for (const side of [-width, width]) for (const end of [-length, length]) {
    const dx = side * c + end * s, z = car.s + end * c - side * s;
    right = Math.min(right, rail(rightEdge, z) - dx);
    if (divided && dividerWidth(z) > 0) left = Math.max(left, paved + rail(dividerWidth, z) - dx);
  }
  return { left, right };
}

// Minimum translation on the two road axes and both axes of the turned player.
// A rotated car can pass a corner even when its axis-aligned envelope overlaps.
export function serviceContact(car, offset, width, length, solids) {
  const c = Math.cos(car.psi), s = Math.sin(car.psi);
  const ac = Math.abs(c), as = Math.abs(s);
  const ex = ac * width + as * length, ez = as * width + ac * length;
  for (const solid of solids) {
    const dx = car.x - solid.x, dz = offset - solid.z;
    const w = solid.w / 2, l = solid.l / 2;
    const px = ex + w - Math.abs(dx), pz = ez + l - Math.abs(dz);
    if (px <= 0 || pz <= 0) continue;
    const across = dx * c - dz * s, along = dx * s + dz * c;
    const a = width + ac * w + as * l - Math.abs(across);
    const b = length + as * w + ac * l - Math.abs(along);
    const push = Math.min(px, pz, a, b);
    if (push <= 0) continue;
    let nx = 0, nz = 0;
    if (push === px) nx = Math.sign(dx) || 1;
    else if (push === pz) nz = Math.sign(dz) || 1;
    else if (push === a) { nx = c * (Math.sign(across) || 1); nz = -s * (Math.sign(across) || 1); }
    else { nx = s * (Math.sign(along) || 1); nz = c * (Math.sign(along) || 1); }
    car.x += nx * push;
    car.s += nz * push;
    offset += nz * push;
    if (car.dx * nx + car.ds * nz < 0 && Math.abs(nx * s + nz * c) > 0.65) car.u = 0;
  }
}
