import { test } from 'node:test';
import assert from 'node:assert/strict';
import { steer, frontAngle } from '../js/steering.js';
import { contact, damage, deflect, touches } from '../js/collisions.js';
import {
  bays, parked, parkingSolids, gasBays, gasParked, gasSolids, islands, pumps, shops, fuelLanes, isFuelLane,
  rampLimits, serviceContact,
} from '../js/services.js';
import { period, paved, pullOff, rightEdge, dividerWidth, routeAt, tunnelAt } from '../js/road.js';
import { cars } from '../js/cars.js';
import { config, career, prefs, categories, routes, bank, buyCar, upgrade, cost } from '../js/career.js';

test('caster holds at rest, unwinds gradually with speed and allows smooth countersteering', () => {
  const c = cars[19], dt = 1 / 120;
  const p = { wheel: 0, delta: 0, gear: 0, u: 0 };
  for (let i = 0; i < 30; i++) steer(p, c, 1, dt, 0);
  const held = p.delta;
  for (let i = 0; i < 360; i++) steer(p, c, 0, dt, -0.2);
  assert.equal(p.delta, held);
  assert.ok(held > 0.3);
  for (const gear of [0, -1]) {
    const rolling = { ...p, gear, u: 1 };
    for (let i = 0; i < 120; i++) steer(rolling, c, 0, dt, -0.2);
    assert.ok(rolling.delta < held && rolling.delta > held * 0.95);
  }
  for (let i = 0; i < 60; i++) {
    const previous = p.delta;
    steer(p, c, -1, dt, 0);
    assert.ok(previous > p.delta && previous - p.delta < 0.015);
  }
  assert.ok(p.delta < 0);
  const unwind = u => {
    const moving = { ...p, u };
    for (let i = 0; i < 24; i++) steer(moving, c, 0, dt, 0);
    assert.ok(moving.delta < 0);
    return Math.abs(moving.wheel);
  };
  assert.ok(unwind(30) < unwind(10) && unwind(10) < unwind(1));
});

test('inside and outside steering angles share one rear-axle turning centre', () => {
  for (const { wb, W } of cars) for (const delta of [-0.55, 0.55]) {
    const halfTrack = W / 2 - 0.146;
    for (const x of [-halfTrack, halfTrack]) {
      const angle = frontAngle(delta, wb, x);
      assert.ok(Math.abs(x + wb / Math.tan(angle) - wb / Math.tan(delta)) < 1e-8);
    }
  }
});

test('a high passing speed does not turn a scrape into a rear-end collision', () => {
  const driver = { u: 75, dx: 2, v: 0, psi: 0, delta: 0.08 };
  const other = { dx: 0.25, u: 14, x: 1.8, dir: 1 };
  const hit = contact(driver, other, 1.8, 0.3, 4.7, 1.93);
  assert.equal(hit.nose, false);
  assert.equal(hit.relSpeed, 1.75);
  assert.equal(damage(hit.relSpeed, hit.nose, 1).critical, false);
  assert.equal(contact(driver, other, 1.5, 4.6, 4.7, 1.93).nose, false);
  assert.equal(touches(2, -3, Math.PI / 4, 0.9, 2.3, 0, 0.9, 2.3), false);
  deflect(driver, hit.side, hit.relSpeed);
  assert.ok(driver.dx < 0 && driver.v < 0 && driver.delta <= 0);
});

test('only direct contacts above 110 km/h relative speed are catastrophic', () => {
  const player = { u: 36, dx: 0, v: 0, psi: 0 };
  const driver = { dx: 0, u: 26, x: 1.85, dir: 1 };
  const hit = () => contact(player, driver, 0, 4.69, 4.7, 1.9);
  assert.equal(hit().relSpeed, 10);
  assert.ok(damage(hit().relSpeed, hit().nose, 1).loss < 25);
  driver.dir = -1;
  assert.equal(hit().relSpeed, 62);
  assert.equal(damage(hit().relSpeed, hit().nose, 1).critical, true);
  assert.equal(damage(110 / 3.6, true, 1).critical, false);
  assert.equal(damage(110.001 / 3.6, true, 1).critical, true);
  assert.equal(damage(45, false, 1).critical, false);
  assert.ok(damage(20, true, 1.4).loss < damage(20, true, 1).loss);
});

for (const [map, route] of routes.entries()) {
  test(route + ' repeats continuously with four drivable pull-offs', () => {
    prefs.map = map;
    for (const key of ['x', 'y', 'slope', 'heading', 'bank', 'curve']) {
      assert.ok(Math.abs(routeAt(0)[key] - routeAt(period)[key]) < 1e-10);
    }
    for (let i = 0; i < 4; i++) {
      const center = 1872 + 2160 * i;
      const bay = pullOff(center);
      assert.ok(bay.active);
      assert.equal(bay.type, i % 2 ? 'parking' : 'gas');
      assert.equal(rightEdge(center), 42);
      assert.equal(dividerWidth(center), 5);
      assert.equal(dividerWidth(center - 144), 0);
      assert.equal(dividerWidth(center + 144), 0);
      assert.equal(rightEdge(center - 216), paved);
      assert.equal(rightEdge(center + 216), paved);
      for (let s = center - 216; s <= center + 216; s++) {
        assert.equal(tunnelAt(s), 0);
        assert.ok(Math.abs(rightEdge(s + 1) - rightEdge(s)) < (bay.type === 'gas' ? 0.42 : 0.67));
        if (dividerWidth(s)) assert.ok(rightEdge(s) - paved - dividerWidth(s) >= 4.99);
        assert.equal(rightEdge(s), rightEdge(s + period));
      }
    }
  });
}

test('banking pays only new whole dollars, including after restoring an older checkpoint', () => {
  const balance = career.cash;
  const run = { score: 29, id: 'first' };
  assert.equal(bank(run), 2);
  assert.equal(bank(run), 0);
  assert.equal(bank({ ...run, score: 10 }), 0);
  run.score++;
  assert.equal(bank(run), 1);
  assert.equal(bank({ score: 30, id: 'next' }), 3);
  assert.equal(career.cash, balance + 6);
});

test('two starters and five independent upgrade categories for each of twenty vehicles', () => {
  assert.equal(cars.length, 20);
  assert.equal(career.owned.filter(Boolean).length, 2);
  assert.equal(categories.length, 5);
  prefs.car = 2;
  assert.equal(buyCar(), false);
  assert.equal(upgrade(0), false);
  bank({ score: 25000000, id: 'garage' });
  for (const c of cars) {
    prefs.car = c.id;
    const before = career.cash;
    assert.equal(buyCar(), c.price > 0);
    assert.equal(buyCar(), false);
    assert.equal(career.cash, before - c.price);
    assert.equal(config().hp, c.hp);
    for (let i = 0; i < categories.length; i++) {
      for (let j = 0; j < 5; j++) {
        const price = cost(i),
          cash = career.cash;
        assert.ok(price > 0 && upgrade(i));
        assert.equal(career.cash, cash - price);
      }
      assert.equal(upgrade(i), false);
    }
    const tuned = config();
    assert.ok(tuned.hp > c.hp && tuned.nm > c.nm && tuned.limit > c.limit);
    assert.ok(tuned.mass < c.mass && tuned.durability > 1 && tuned.mu > c.mu);
  }
});

test('each fuel island has two pumps and only the adjacent lanes offer service', () => {
  assert.equal(islands.length, 2);
  assert.equal(fuelLanes.length, 3);
  for (const island of islands) {
    assert.equal(pumps.filter(p => p.x === island.x).length, 2);
    assert.ok(!isFuelLane(island.x, 0));
  }
  for (const x of fuelLanes) {
    assert.ok(isFuelLane(x, 0));
    assert.ok(!isFuelLane(x, 12));
  }
});

test('contact starts at the visible edge of each island, shop and parked vehicle', () => {
  const { W, L } = cars[19];
  for (const solid of [...islands, ...parked, ...gasParked, ...Object.values(shops)]) {
    for (const side of [-1, 1]) {
      const edge = solid.x + side * (solid.w + W) / 2;
      for (const gap of [0.01, -0.01]) {
        const car = { x: edge + side * gap, s: solid.z, psi: 0, dx: 0, ds: 0 };
        serviceContact(car, solid.z, W / 2, L / 2, [solid]);
        assert.ok(Math.abs(car.x - (edge + side * Math.max(0, gap))) < 1e-8);
      }
    }
  }
});

for (const { short, W, L } of [cars[18], cars[19]]) {
  test(short + ' clears the ramps, pump lanes and parking aisles in both directions', () => {
    for (const psi of [0, Math.PI]) {
      function clear(center, x, z, solids, heading = psi) {
        const car = { x, s: center + z, psi: heading };
        const { left, right } = rampLimits(car, W / 2, L / 2, true);
        assert.ok(left < x && x < right);
        serviceContact(car, z, W / 2, L / 2, solids);
        assert.deepEqual([car.x, car.s], [x, center + z]);
      }
      for (let z = -144; z <= 144; z++) {
        const x = paved + dividerWidth(1872 + z) + 2.35;
        clear(1872, x, z, gasSolids);
        clear(4032, x, z, parkingSolids);
        if (Math.abs(z) <= 40) for (const lane of fuelLanes) clear(1872, lane, z, gasSolids);
        if (Math.abs(z) <= 72) clear(4032, z < 0 ? 18 : 30.2, z, parkingSolids);
      }
      for (let x = 17; x <= 39; x++) {
        clear(1872, x, -11, gasSolids, psi + Math.PI / 2);
        clear(1872, x, 11, gasSolids, psi + Math.PI / 2);
        clear(4032, x, 0, parkingSolids, psi + Math.PI / 2);
      }
    }
  });

  test(short + ' fits empty bays up to the wheel stops and cannot park through other cars', () => {
    for (const [spaces, occupied, solids] of [[bays, parked, parkingSolids], [gasBays, gasParked, gasSolids]]) {
      for (const { x, z, stop, facing } of spaces) {
        const car = { x, s: z, psi: facing * Math.PI / 2, dx: 0, ds: 0 };
        serviceContact(car, z, W / 2, L / 2, solids);
        const taken = occupied.some(v => v.x === x && v.z === z);
        assert.equal(car.x !== x || car.s !== z, taken);
        if (taken) continue;
        const limit = stop.x + facing * (L + stop.w) / 2;
        car.x = limit - facing * 0.03;
        serviceContact(car, z, W / 2, L / 2, solids);
        assert.ok(Math.abs(car.x - limit) < 1e-8);
      }
    }
  });
}
