// All footprints use road coordinates (metres from the centre of a service area).
import { rightEdge, dividerWidth, paved } from './road.js';

export const trafficTypes = [
  { name: 'Sedan', w: 1.79, h: 1.438, l: 4.68, wb: 2.752, wheel: 0.328, max: 41.66 },
  { name: 'SUV', w: 1.94, h: 1.765, l: 4.825, wb: 2.83, wheel: 0.375, max: 36.34 },
  { name: 'Hatch', w: 1.732, h: 1.486, l: 4.073, wb: 2.54, wheel: 0.31, max: 35.53 },
  { name: 'Van', w: 1.89, h: 2.404, l: 5.365, wb: 3.27, wheel: 0.356, max: 29.324 },
  { name: 'Hauler', w: 2.433, h: 3.846, l: 12.559, wb: 6.33, wheel: 0.484, max: 26.64 },
  { name: 'Coupe', w: 1.86, h: 1.316, l: 4.47, wb: 2.6, wheel: 0.343, max: 53.55 },
];

export const fuelLanes = [16.8, 24, 31.2];
export function isFuelLane(x, offset) {
  return Math.abs(offset) <= 9 && fuelLanes.some(lane => Math.abs(x - lane) <= 1.8);
}
export const islands = [20.4, 27.6].map(x => ({ x, z: 0, w: 1.9, l: 13 }));
export const pillars = islands.map(({ x }) => ({ x, z: 0, w: 0.69, l: 0.71 }));
export const pumps = islands.flatMap(({ x }) => [-4.2, 4.2].map(z => ({ x, z, w: 1.08, l: 1.72 })));
export const shops = {
  gas: { x: 46.55, z: 0, w: 5.9, l: 22.6, sections: 4 },
  parking: { x: 46.55, z: 0, w: 5.9, l: 13, sections: 2 },
};
export const bays = [], gasBays = [], parked = [], gasParked = [];
// The raised pads contain their own pump bases, bollards and columns.
// The canopy and fascia have no ground footprint.
export const parkingSolids = [shops.parking], gasSolids = [...islands, ...pillars, ...pumps, shops.gas];

// All bays are perpendicular to the road. Position the stop at the back,
// leaving room for the full vehicle footprint even in the empty spaces.
function row(x, z, count, facing, occupants, gas = false, truck = false) {
  const depth = truck ? 19 : 6.4, pitch = truck ? 6 : 3.7;
  const solids = gas ? gasSolids : parkingSolids;
  for (let i = 0; i < count; i++) {
    const center = z + i * pitch;
    const stop = { x: x - facing * (depth / 2 - 0.31), z: center, w: 0.22, l: truck ? 3.5 : 1.98 };
    const bay = { x, z: center, depth, pitch, truck, facing, stop, last: i === count - 1 };
    (gas ? gasBays : bays).push(bay);
    solids.push(stop);
    if (!occupants[i]) continue;
    const [kind, paint, reverse] = occupants[i];
    const psi = facing * (reverse ? -1 : 1) * Math.PI / 2;
    const { w, l } = trafficTypes[kind];
    const vehicle = { ...bay, kind, paint, psi, w: l, l: w };
    (gas ? gasParked : parked).push(vehicle);
    solids.push(vehicle);
  }
}
// Slot -> [body style, paint, backed in].
row(31.7, -56, 8, -1, { 0: [4, 7], 3: [4, 5], 5: [4, 4] }, false, true);
row(22.2, 11, 14, 1, { 1: [5, 4], 4: [2, 7, true], 8: [1, 3], 12: [0, 5] });
row(38.2, 11, 14, -1, { 0: [1, 7], 3: [0, 0], 6: [5, 6], 10: [3, 2], 13: [2, 1, true] });
row(38.2, 15.5, 5, -1, { 0: [5, 5], 2: [1, 7], 4: [0, 4, true] }, true);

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
