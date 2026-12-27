import {
  C,
  T,
  TAU,
  V,
  abs,
  atan2,
  cached,
  cos,
  ease,
  floor,
  makeTex,
  mesh,
  min,
  mod,
  pow,
  randomSeed,
  shader,
  sin,
} from './core.js';
import { prefs, config } from './career.js';

import { model, world, wetness, underground, storm, dusk, raceTime, visibleView, flow, car } from './main.js';
import { routeAt, roadVector } from './road.js';
import { billboards, toStation } from './maps.js';
export function makeRain() {
  const n = 2700,
    geo = new T.InstancedBufferGeometry().copy(new T.PlaneGeometry(1, 1));
  const r = randomSeed(510);
  const seeds = new Float32Array(n * 4);
  for (let j = 0; j < seeds.length; j++) seeds[j] = r();
  geo.setAttribute('seed', new T.InstancedBufferAttribute(seeds, 4));
  geo.instanceCount = n;
  const material = shader(
    `attribute vec4 seed;uniform vec3 wind;uniform float t,runoff; varying vec2 tx;varying float amount;
 void main(){
  vec3 span=vec3(19.,9.,23.);
  vec3 travel=vec3(1.75*t,-t*(10.26+seed.w*7.),t*.87);
  vec3 delta=mod(seed.xyz*span+travel-cameraPosition,span)-span*.5;
  vec4 a=viewMatrix*vec4(cameraPosition+delta,1.);
  vec3 speed=mat3(viewMatrix)*(vec3(1.75,-12.3-seed.w*7.,.87)-wind);
  vec2 dir=speed.xy+speed.z*a.xy/max(-a.z,.2);
  float size=length(dir),width=clamp(-a.z*.0016,.005,.015);
  dir/=max(.002,size);
  a.xy+=dir*position.y*min(.92,size*.017)*(.49+seed.w*.62)+vec2(-dir.y,dir.x)*position.x*width;
  tx=uv;amount=runoff*(.24+.7*seed.w)*smoothstep(.12,.94,-a.z)*(1.-smoothstep(7.2,11.58,-a.z));
  gl_Position=projectionMatrix*a;
 }`,
    `varying vec2 tx;varying float amount;
 void main(){float d=max(0.,1.-abs(tx.x-.5)*2.);float a=1.-abs(tx.y-.5)*2.;
 gl_FragColor=vec4(.48,.615,.74,amount*.47*d*a);}`,
    { t: 0, wind: V(), runoff: 1 },
    { depthWrite: false, transparent: true, blending: T.AdditiveBlending },
  );
  material.forceSinglePass = true;
  const rain = mesh(world.root, geo, material);
  rain.frustumCulled = false;
  rain.renderOrder = 7;
  const plume = cached('mist', () =>
    makeTex(
      128,
      128,
      (p) => {
        let rnd = randomSeed(33);
        for (let k = 0; k < 1127; k++) {
          let a = rnd() * TAU,
            d = pow(rnd(), 1.35) * 52,
            x = 64 + cos(a) * d,
            y = 64 + sin(a) * d,
            w = 1 + rnd() * 12;
          const gr = p.createRadialGradient(x, y, 0, x, y, w);
          gr.addColorStop(0, 'rgba(255,255,255,.38)');
          gr.addColorStop(1, 'rgba(255,255,255,0)');
          p.fillStyle = gr;
          p.fillRect(x - w, y - w, 2 * w, 2 * w);
        }
      },
      false,
    ),
  );
  world.rain = rain;
  world.spray = billboards(world.root, 510, plume, false);
  world.sparks = billboards(world.root, 108);
  world.debris = [];
  world.fx = [rain, world.spray.mesh, world.sparks.mesh, world.bulbs.mesh, world.fleet.rear.mesh, world.fleet.shadows];
}
export function spraySparks(side, z, n) {
  const c = model.root.localToWorld(V(side * (config().W * 0.5), 0.325, z));
  for (let i = 0; i < n; i++) {
    world.debris.push({
      p: c.clone(),
      v: V(side * (Math.random() * 4 - 2), Math.random() * 6.4, Math.random() * 7.5 - 6.4),
      life: 0.21 + Math.random() * 0.346,
      size: 0.052 + 0.132 * Math.random(),
    });
  }
}
export function updateMist(dt) {
  const { rain, spray, sparks, debris } = world;
  const alpha = wetness * (1 - underground),
    q = prefs.quality,
    mat = rain.material.uniforms;
  rain.visible = alpha > 0.016;
  if (rain.visible) {
    rain.geometry.instanceCount = floor([1632, 1120, 865, 610][q] * (0.87 + 0.7 * storm));
    mat.runoff.value = alpha * (0.71 + storm * 0.856) * (visibleView === 2 ? 0.67 : 1);
    mat.t.value = raceTime;
    mat.wind.value.copy(world.R.forward.value).multiplyScalar(car.u);
  }
  const cold = C(0xa8b8cc).lerp(C(0xe5c394), dusk);
  const tint = C(0xbe8885);
  const v = V();
  function plume(x, s, w, l, spd, t, id, player = false, dir = 1) {
    if (spd < 8 || abs(s - car.s) > 127) return;
    const count = player ? 9 : q === 3 ? 3 : 6;
    for (let i = 0; i < count; i++) {
      const age = mod(raceTime * 2.421 + i / count + id * 0.136, 1);
      const trail = 0.465 + l * 0.44 + age * min(player ? 4.17 : 8.74, spd * 0.179);
      const f = routeAt(toStation(s) - dir * trail),
        size = player ? 0.527 + age * 1.614 : 0.631 + age * 2.521;
      for (let u of [-1, 1]) {
        const a = age * 7.114 + u * 1.777 + i * 71.097;
        const lat = x + u * (w * 0.357 + age * 0.433 + 0.185 * sin(a));
        roadVector(f, lat, 0.122 + age * (0.257 + 0.38 * sin(0.77 * a)), v);
        const strength = 0.175 * alpha * (1 - age) * ease(7, 49, spd) * (player ? 0.71 : 1.32) * (1 + 0.51 * storm);
        spray.add(v.x, v.y, v.z, t && age < 0.345 ? tint : cold, strength, size, size * 0.672, a * 0.237);
      }
    }
  }
  if (rain.visible) {
    if (visibleView < 2 || visibleView === 5 || visibleView === 6)
      plume(car.x, car.s, config().W, config().L, car.u, car.brake > 0.18, 9, true);
    for (let b of flow) plume(b.x, b.s, b.type.w, b.type.l, b.u, b.brake > 0, b.id, false, b.dir);
  }
  spray.send();
  const hot = C(0xffa136, 4.26);
  for (let i = debris.length - 1; i >= 0; i--) {
    const b = debris[i];
    b.life -= dt;
    if (b.life < 0) {
      debris.splice(i, 1);
      continue;
    }
    b.v.y -= dt * 23.124;
    b.p.addScaledVector(b.v, dt);
    if (b.p.y < model.root.position.y) {
      b.v.y = abs(b.v.y) * 0.682;
      b.p.y = model.root.position.y + 0.024;
    }
    sparks.add(b.p.x, b.p.y, b.p.z, hot, min(1, b.life * 8), b.size, 0.034, atan2(b.v.y, b.v.x));
  }
  sparks.send();
}
