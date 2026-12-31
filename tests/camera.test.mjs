import test from 'node:test';
import assert from 'node:assert/strict';
import { T, V } from '../js/core.js';
import { cars } from '../js/cars.js';
import { paved, roadVector, routeAt } from '../js/road.js';
import { CameraLook, avoidRail, measureMounts, mountFender } from '../js/camera.js';

test('mounts include protruding mirrors and bumpers but exclude the light cones', () => {
  const mesh = (w, h, l) => new T.Mesh(new T.BoxGeometry(w, h, l));
  const shell = mesh(2, 2, 5);
  shell.position.y = 1;
  const model = {
    G: { w: 1, h: 1.9, l: 2.5 }, shell, cabin: mesh(2.4, 1, 1), windows: new T.Group(),
    fascia: mesh(2, 1, 5.4), unsprung: new T.Group(), hood: mesh(2, 0.2, 1), shafts: mesh(6, 1, 30),
  };
  const mounts = measureMounts(model);
  assert.ok(mounts.halfWidth > 1.19 && mounts.halfWidth < 1.21);
  assert.equal(mounts.roof, 2);
  assert.ok(mounts.front < -2.69 && mounts.front > -2.71);
  assert.equal(mounts.rear, -mounts.front);
});

test('fender lens stays outside every car at either rail in both travel directions', () => {
  for (const c of cars) {
    const G = { front: c.ax - c.wb / 2, r: c.r };
    const mounts = { halfWidth: c.W / 2 + 0.2, roof: c.H };
    for (const side of [-1, 1]) for (const dir of [-1, 1]) {
      const car = { s: 425, x: side * (paved - c.W / 2), psi: dir > 0 ? 0 : Math.PI, roll: 0.05, heave: 0 };
      const pos = V();
      mountFender(pos, car, { G, mounts }, side * dir);
      assert.ok(Math.abs(pos.x) >= mounts.halfWidth + 0.35);
      assert.ok(Math.abs(car.x + pos.x * dir) < paved);
    }
  }
});

test('a sideways van at a rail cannot force the front or chase lens through the cabin', () => {
  const road = routeAt(425);
  for (const side of [-1, 1]) for (const height of [1.59, 2.6]) {
    const x = side * (paved - cars[19].L / 2);
    const pivot = roadVector(road, x);
    const pos = roadVector(road, x + side * 6.95, height);
    const aim = roadVector(road, x - side, 1);
    const distance = pos.distanceTo(pivot), focus = pos.distanceTo(aim);
    avoidRail(pos, aim, pivot, x, 425);
    assert.ok(Math.abs(pos.distanceTo(pivot) - distance) < 1e-6);
    assert.ok(Math.abs(pos.distanceTo(aim) - focus) < 1e-6);
    assert.ok(Math.abs((pos.x - road.x) * road.cos + (pos.z - road.z) * road.sin) < paved);
  }
});

test('drag orbits both exterior mounts and returns by the shortest arc after release', () => {
  for (const view of [0, 1, 6]) {
    const look = new CameraLook();
    look.pointer = { id: 1 };
    look.drag(0.6, 0.8, view);
    look.update(1);
    assert.ok(Math.abs(look.yaw - Math.PI / 2) < 1e-6);
    const pos = V(0, 2, view === 6 ? -6 : 6), aim = V(0, 1, 0);
    look.orbit(pos, aim);
    assert.ok(Math.abs(pos.x) > 5.99 && Math.abs(pos.z) < 1e-6);
    assert.ok(pos.y < 5);
    look.pointer = null;
    look.update(0.08);
    assert.ok(look.yaw > 0 && look.yaw < 1);
    look.update(1.2);
    assert.equal(look.yaw, 0);
    assert.equal(look.pitch, 0);
  }
});

test('mounted look stays forward and keeps either fender clear', () => {
  const look = new CameraLook();
  for (const view of [2, 3, 4, 5]) for (const side of [-1, 1]) {
    look.drag(-2 * side, 2, view, side);
    assert.ok(Math.abs(look.yaw) < Math.PI / 2 && look.pitch < 0.4);
    if (view === 5) assert.ok(look.yaw * side < 0.1);
    look.reset();
  }
});

test('orbit passes through broadside without jumping or entering the roof at either rail', () => {
  const road = routeAt(425);
  for (const side of [-1, 1]) {
    const x = side * 6.6, pivot = roadVector(road, x);
    const sample = (angle) => {
      const pos = pivot.clone().add(V(0, 2, 8).applyAxisAngle(V(0, 1, 0), angle - road.heading));
      avoidRail(pos, pivot.clone(), pivot, x, 425, angle);
      assert.ok(pos.y - pivot.y > 4);
      return pos;
    };
    const yaw = side * Math.PI / 2;
    assert.ok(sample(yaw - 0.01).distanceTo(sample(yaw + 0.01)) < 0.2);
  }
});
