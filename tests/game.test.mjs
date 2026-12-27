import { test } from 'node:test';
import assert from 'node:assert/strict';
import { contact, damage, deflect, touches } from '../js/collisions.js';
import { bays, parked, parkingSolids, gasBays, gasParked, gasSolids, rampLimits, serviceContact } from '../js/services.js';
import { period, paved, pullOff, rightEdge, dividerWidth, routeAt, tunnelAt } from '../js/road.js';
import { cars } from '../js/cars.js';
import { config, career, prefs, categories, routes, bank, buyCar, upgrade, cost } from '../js/career.js';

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
      assert.equal(rightEdge(center), bay.type === 'gas' ? 25 : 42);
      assert.equal(dividerWidth(center), 5);
      assert.equal(dividerWidth(center - 144), 0);
      assert.equal(dividerWidth(center + 144), 0);
      assert.equal(rightEdge(center - 216), paved);
      assert.equal(rightEdge(center + 216), paved);
      for (let s = center - 216; s <= center + 216; s++) {
        assert.equal(tunnelAt(s), 0);
        assert.ok(Math.abs(rightEdge(s + 1) - rightEdge(s)) < (bay.type === 'gas' ? 0.27 : 0.67));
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

test('service lanes, cross aisles and open bays remain clear in both travel directions', () => {
  for (const [spaces, occupied, solids] of [[bays, parked, parkingSolids], [gasBays, gasParked, gasSolids]]) {
    for (const { x, z } of spaces) {
      const car = { x, s: z, psi: Math.PI / 2, dx: 0, ds: 0 };
      serviceContact(car, z, 1, 2.54, solids);
      assert.equal(car.x !== x || car.s !== z, occupied.some(v => v.x === x && v.z === z));
    }
  }
  for (const psi of [0, Math.PI]) {
    for (const center of [1872, 4032]) {
      for (let d = -144; d <= 144; d++) {
        const { left, right } = rampLimits({ s: center + d, psi }, 1, 2.5, true);
        const x = paved + dividerWidth(center + d) + 2.35;
        assert.ok(left < x && x < right);
      }
    }
    for (const x of [16.2, 23]) {
      for (let z = -46; z <= 46; z++) {
        const car = { x, s: z, psi };
        serviceContact(car, z, 1, 2.5, gasSolids);
        assert.deepEqual([car.x, car.s], [x, z]);
      }
    }
  }
  const cross = { x: 19.6, s: 0, psi: Math.PI / 2 };
  serviceContact(cross, 0, 1, 2.5, gasSolids);
  assert.deepEqual([cross.x, cross.s], [19.6, 0]);
});
