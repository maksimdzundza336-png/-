import { T, V, PI, TAU, abs, clamp, cos, ease, exp, hypot, lerp, max, min, mod, sin, sqrt } from './core.js';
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

const up = V(0, 1, 0), road = {}, maxHeight = 4.65;
// Drag distances are fractions of the viewport. Only the detached cameras orbit.
export class CameraLook {
  constructor() {
    this.reset();
  }
  reset() {
    this.pointer = null;
    this.yaw = this.pitch = 0;
  }
  drag(dx, dy, view, side) {
    if (view < 2 || view === 6) {
      // Wrap at the back so release always takes the shortest way home.
      this.yaw = mod(this.yaw - dx * TAU * 1.25 + PI, TAU) - PI;
      this.pitch = clamp(this.pitch + dy, -0.55, 0.55);
    } else {
      const yaw = this.yaw - dx * PI;
      this.yaw = view === 5 ? side * clamp(side * yaw, -1.35, 0.08) : clamp(yaw, -1.08, 1.08);
      this.pitch = clamp(this.pitch + dy, -0.32, view === 2 ? 0.18 : 0.32);
    }
  }
  update(dt) {
    if (this.pointer !== null || (!this.yaw && !this.pitch)) return;
    const k = exp(-8 * dt);
    this.yaw *= k;
    this.pitch *= k;
    if (abs(this.yaw) + abs(this.pitch) < 0.001) this.reset();
  }
  orbit(pos, aim) {
    // Keep the same framing at the car centre, below gantries and above the road.
    const radiusSq = pos.x * pos.x + pos.z * pos.z;
    const rise = clamp(pos.y + this.pitch * sqrt(radiusSq), 0.85, maxHeight) - pos.y;
    aim.y += rise * (pos.x * aim.x + pos.z * aim.z) / radiusSq;
    pos.y += rise;
    pos.applyAxisAngle(up, this.yaw);
    aim.applyAxisAngle(up, this.yaw);
  }
}

// Swing the entire shot along the rail. Sliding just the lens inward can put it
// through the windshield during a spin, especially on the front-facing mount.
export function avoidRail(pos, aim, pivot, x, station, orbitYaw = 0) {
  routeAt(station, road);
  const dx = pos.x - pivot.x, dz = pos.z - pivot.z;
  const across = dx * road.cos + dz * road.sin;
  const safe = clamp(across, -paved + clearance - x, rightEdge(-pos.z) - clearance - x);
  if (safe === across) return;
  const along = dz * road.cos - dx * road.sin;
  let slide = Math.sign(along || 1) * sqrt(max(0, dx * dx + dz * dz - safe * safe));
  // A manual orbit must pass smoothly through the side view. Follow the rail
  // and rise above the roof when there isn't room beside the vehicle.
  if (orbitYaw) slide = lerp(slide, along, ease(0, 0.5, abs(orbitYaw)));
  const turn = Math.atan2(safe, slide) - Math.atan2(across, along);
  aim.sub(pivot).applyAxisAngle(up, turn).add(pivot);
  if (orbitYaw) {
    const room = hypot(safe, slide), lift = ease(5.5, 2.4, room);
    pos.x = pivot.x + safe * road.cos - slide * road.sin;
    pos.z = pivot.z + safe * road.sin + slide * road.cos;
    pos.y = lerp(pos.y, pivot.y + maxHeight, lift);
    const focus = max(lift, ease(1, 0.55, room / hypot(dx, dz)));
    aim.lerp(pivot, focus);
    aim.y += 0.8 * focus;
  } else pos.sub(pivot).applyAxisAngle(up, turn).add(pivot);
}
