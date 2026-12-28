import { read, save } from './core.js';
import { cars, colors, rims, calipers, tints, finishes } from './cars.js';

export const routes = ['Shutoko Wangan', 'Autobahn A9', 'Pacific Coast Highway'];
export const tcModes = ['TC On', 'TC Sport', 'TC Off'];
export const qualities = ['Ultra', 'High', 'Medium', 'Low'];
export const categories = [
  ['Engine / ECU', 'Power, top speed and exhaust crackle'],
  ['Turbo / induction', 'Midrange torque and faster spool'],
  ['Tires & suspension', 'Sharper turn-in and wet grip'],
  ['Brakes', 'Stopping force and rotor cooling'],
  ['Chassis & aero', 'Less weight, more impact resistance'],
];
const costs = [450, 950, 1650, 2600, 3900];
const defaults = {
  car: 0,
  map: 0,
  tc: 0,
  manual: 0,
  brakePower: 1,
  driverSide: 0,
  density: 46,
  trafficSpeed: 1,
  ai: 1,
  twoWay: false,
  trucks: true,
  police: true,
  weather: 0,
  quality: 1,
  volume: 0.55,
  mute: false,
  auto: false,
  touch: 0,
  shake: 0.68,
  dynamic: true,
};
export const prefs = {};
export const persist = () => save('settings.v2', prefs);
const appearances = { paints: colors, rims, calipers, tints, finishes };
export const career = {};
const tuned = new Map();
const limits = { car: cars.length - 1, map: routes.length - 1, weather: 6, quality: qualities.length - 1,
  tc: 2, manual: 1, brakePower: 2, driverSide: 1, density: 100, trafficSpeed: 3, ai: 2, touch: 2 };
export function restoreProgress(settings, stored) {
  tuned.clear();
  Object.assign(prefs, defaults);
  for (const key of Object.keys(defaults)) {
    const value = settings[key];
    if (typeof value !== typeof defaults[key]) continue;
    if (key in limits && (!Number.isInteger(value) || value < 0 || value > limits[key])) continue;
    if (key === 'volume' || key === 'shake') {
      if (!Number.isFinite(value) || value < 0 || value > 1) continue;
    }
    prefs[key] = value;
  }
  for (const key of Object.keys(appearances)) prefs[key] = settings[key];
  for (const [key, options] of Object.entries(appearances)) {
    prefs[key] = cars.map((car, i) => {
      const value = prefs[key]?.[i];
      return Number.isInteger(value) && options[value] !== undefined
        ? value
        : key === 'paints'
          ? car.paint
          : key === 'rims'
            ? car.rim
            : 0;
    });
  }

  Object.assign(career, {
    cash: Number.isSafeInteger(stored.cash) && stored.cash >= 0 ? stored.cash : 3500,
    owned: cars.map((c) => c.price === 0 || stored.owned?.[c.id] === true),
    levels: cars.map((c) =>
      categories.map((_, i) => {
        const level = stored.levels?.[c.id]?.[i];
        return Number.isInteger(level) && level >= 0 && level <= 5 ? level : 0;
      }),
    ),
    receipt: stored.receipt,
    totalMeters: Number.isFinite(stored.totalMeters) ? stored.totalMeters : 0,
    fastest: Number.isFinite(stored.fastest) ? stored.fastest : 0,
    lastTrip: stored.lastTrip,
  });
}
restoreProgress(read('settings.v2', {}), read('career.v2', {}));
const storeCareer = () => save('career.v2', career);
export const money = (n) => '$' + Math.floor(n).toLocaleString('en-US');
export const earnings = (run) => Math.floor(run.score / 10);
export const pending = (run) => Math.max(0, earnings(run) - (career.receipt?.id === run.id ? career.receipt.paid : 0));

export function recordTrip(run) {
  const previous = career.lastTrip?.id === run.id ? career.lastTrip.dist : 0;
  if (!(run.dist > previous)) return;
  career.totalMeters += run.dist - previous;
  career.fastest = Math.max(career.fastest, run.top);
  career.lastTrip = { id: run.id, dist: run.dist };
  storeCareer();
}
// A single balance/receipt write keeps a restored checkpoint from paying out twice.
export function bank(run) {
  recordTrip(run);
  const amount = pending(run);
  if (amount) {
    career.cash += amount;
    career.receipt = { id: run.id, paid: earnings(run) };
    storeCareer();
  }
  return amount;
}

export function buyCar() {
  const c = cars[prefs.car];
  if (career.owned[c.id] || career.cash < c.price) return false;
  career.cash -= c.price;
  career.owned[c.id] = true;
  storeCareer();
  return true;
}
export function cost(index) {
  return costs[career.levels[prefs.car][index]];
}
export function upgrade(index) {
  const price = cost(index);
  if (!price || !career.owned[prefs.car] || career.cash < price) return false;
  career.cash -= price;
  career.levels[prefs.car][index]++;
  tuned.delete(prefs.car);
  storeCareer();
  return true;
}

// Keep the stock records immutable. Recompute only when a part changes.
export function config() {
  const id = prefs.car;
  if (!tuned.has(id)) {
    const c = cars[id];
    const [ecu, turbo, grip, brakes, aero] = career.levels[id];
    const factor = 1 + 0.046 * ecu + 0.023 * turbo;
    tuned.set(id, {
      ...c,
      ecu,
      turbo,
      grip,
      brakes,
      aero,
      hp: Math.round(c.hp * factor),
      nm: Math.round(c.nm * factor),
      limit: c.limit + ecu * 85,
      red: c.red + ecu * 85,
      fd: c.fd * (1 - 0.009 * ecu),
      boost: c.electric ? 0 : c.boost + 0.13 * turbo,
      mass: Math.round(c.mass * (1 - 0.017 * aero)),
      cd: c.cd * (1 - 0.013 * aero),
      steer: c.steer * (1 + 0.026 * grip + 0.01 * aero),
      mu: c.mu * (1 + 0.024 * grip),
      durability: 1 + 0.08 * aero,
    });
  }
  return tuned.get(id);
}
