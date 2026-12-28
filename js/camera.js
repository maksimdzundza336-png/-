import { T, V, abs, clamp, cos, max, min, sin, sqrt } from './core.js';
import { paved, rightEdge, routeAt } from './road.js';

export function measureMounts(model) {
  // Measure rigid parts once in car space, excluding the shadow, reflections and light cones.
  const bounds = new T.Box3();
  for (const part of [model.shell, model.cabin, model.windows, model.fascia, model.unsprung])
    bounds.expandByObject(part);
  model.hood.geometry.computeBoundingBox();
  return {
    halfWidth: max(model.G.w, -bounds.min.x, bounds.max.x),
    roof: max(model.G.h, bounds.max.y),
    front: min(-model.G.l, bounds.min.z),
    rear: max(model.G.l, bounds.max.z),
    hood: model.hood.geometry.boundingBox.max,
  };
}

// Switch sides before hitting a rail. Never squeeze the lens into the wheel.
const clearance = 0.47;
export function mountFender(pos, car, { G, mounts }, side) {
  const z = G.front + 2.25 * G.r;
  const offset = mounts.halfWidth + 0.35 + abs(car.roll) * mounts.roof;
  const x = car.x - z * sin(car.psi) + side * offset * cos(car.psi);
  if (x < -paved + clearance || x > rightEdge(car.s) - clearance) side *= -1;
  pos.set(side * offset, G.r + 0.16 + car.heave, z);
  return side;
}

const up = V(0, 1, 0), road = {};
// Swing the entire shot along the rail. Sliding just the lens inward can put it
// through the windshield during a spin, especially on the front-facing mount.
export function avoidRail(pos, aim, pivot, x, station) {
  routeAt(station, road);
  const dx = pos.x - pivot.x, dz = pos.z - pivot.z;
  const across = dx * road.cos + dz * road.sin;
  const safe = clamp(across, -paved + clearance - x, rightEdge(-pos.z) - clearance - x);
  if (safe === across) return;
  const along = dz * road.cos - dx * road.sin;
  const slide = Math.sign(along || 1) * sqrt(max(0, dx * dx + dz * dz - safe * safe));
  const turn = Math.atan2(safe, slide) - Math.atan2(across, along);
  pos.sub(pivot).applyAxisAngle(up, turn).add(pivot);
  aim.sub(pivot).applyAxisAngle(up, turn).add(pivot);
}
