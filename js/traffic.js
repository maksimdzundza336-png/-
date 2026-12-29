import { config, prefs } from './career.js';
import { rightEdge, dividerWidth, pullOff, paved, lanes, routeAt, roadVector, roadRot } from './road.js';
import { gasParked, parked, gasSolids, parkingSolids, rampLimits, serviceContact, trafficTypes } from './services.js';
export { trafficTypes };
import { contact, damage, deflect, touches } from './collisions.js';
import { audioMix } from './audio.js';
import {
  T,
  V,
  C,
  PI,
  TAU,
  abs,
  sign,
  floor,
  round,
  min,
  max,
  atan2,
  sin,
  cos,
  sqrt,
  pow,
  sqr,
  exp,
  bell,
  lerp,
  clamp,
  smooth,
  ease,
  mod,
  damp,
  range,
  cached,
  makeTex,
  group,
  box,
  beam,
  sheet,
  oval,
  pipe,
  surface,
  cyl,
  hoop,
  geometry,
  shader,
} from './core.js';
import { toStation, wetLighting, RouteBatch, tokyo, billboards } from './maps.js';
import { paintMaterial, plateTexture, cars } from './cars.js';
import {
  car,
  run,
  flow,
  aiRand,
  simTicks,
  world,
  cam,
  raceTime,
  wetness,
  storm,
  dusk,
  visibleView,
  spraySparks,
  mode,
  wreck,
} from './main.js';

const maxTraffic = 100;
const fleetCapacity = maxTraffic + Math.max(parked.length, gasParked.length);
const drawDistance = [492, 377, 295, 223],
  detailDistance = [62, 44, 34, 27];
const lampHeight = [0.727, 0.846, 0.765, 1.03, 0.845, 0.631];
const projectorHeight = [0.616, 0.733, 0.644, 0.841, 0.867, 0.543];
/* ── NEARBY ── */
// A second geometry level for cars close enough to see through their wheels.
// One instanced draw per body style. Static and rotating parts share a VBO.
function nearbyGeometry(i) {
  const d = trafficTypes[i],
    L = d.l * 0.5,
    W = d.w * 0.5,
    H = d.h,
    R = d.wheel,
    F = d.wb * 0.5;
  const suv = i === 1,
    hatch = i === 2,
    van = i === 3,
    truck = i === 4,
    sport = i === 5;
  const root = group(),
    materials = [];
  const mat = (n, color = 0xffffff) => {
    const m = new T.MeshBasicMaterial({ color });
    m.userData.n = n;
    materials.push(m);
    return m;
  };
  const paint = mat(0),
    glass = mat(1),
    dark = mat(2, 0x11141a),
    rubber = mat(2, 0x16191e),
    metal = mat(2, 0x9099a3),
    black = mat(2, 0x030507),
    plastic = mat(2, 0x343944);
  const tail = mat(4),
    stop = mat(5),
    drl = mat(6),
    turn = [mat(7), mat(8)],
    plate = mat(9),
    lamp = mat(10),
    meshGrille = mat(11),
    chrome = mat(15, 0x939fae),
    steel = mat(15, 0x69727b);
  const shadow = mat(2, 0x080a0d),
    red = mat(2, 0x87151c);
  const sides = [-1, 1];
  const axles = truck ? [-L + 1.318, -2.436, 3.33, 4.429, 5.514] : [-F, F];
  const cab = truck ? 1.848 : van ? 1.25 : suv ? 1.103 : hatch ? 0.986 : sport ? 0.85 : 0.948;
  const upper = (n) => cab + (0.043 * n) / L - 0.113 * pow(abs(n / L), 5) + 0.069 * bell((n - F) * 1.62) * abs(n / L);
  const axle = (z) => min(abs(F - z), abs(F + z));
  const rad = R + 0.028;
  const step = (z) => {
    const dz = axle(z);
    return dz <= rad
      ? R + 0.005 + sqrt(max(0, rad * rad - dz * dz))
      : lerp(R + 0.005, 0.173, ease(rad, rad + 0.043, dz));
  };
  const flank = (z, v) => {
    const ridge = 0.018 * bell((v - 0.782) * 17),
      flare = (sport ? 0.056 : 0.039) * bell((axle(z) - 0.123) * 3.2),
      scoop = (sport ? 0.048 : van ? 0.009 : 0.024) * bell((v - 0.39) * 5) * bell(z / F);
    return W * (0.973 - 0.041 * pow(abs(z / L), 7)) - 0.049 * pow(1 - v, 7) - 0.056 * pow(v, 8) + ridge + flare - scoop;
  };
  const trunc = (x, y) => 0.048 * pow(abs(x) / W, 2) + 0.205 * pow(abs(x) / W, 8) + 0.046 * ease(0.266, 0.15, y);
  const side = (s, z, v, off = 0) => {
    const x = flank(z, v),
      y = lerp(step(z), upper(z) - 0.025, v);
    return [s * (x + off), y, z - sign(z) * trunc(x, y) * ease(0.767, 1, abs(z) / L)];
  };
  const top = (z, u) => {
    let x = u * flank(z, 1),
      y =
        upper(z) -
        0.014 * u * u -
        0.011 * u ** 12 +
        (sport ? 0.049 : 0.031) * bell((abs(u) - 0.795) * 10.7) * bell((z + F) * 1.61) * ease(1, 0.951, abs(u));
    return [x, y, z - sign(z) * trunc(x, y) * ease(0.767, 1, abs(z) / L)];
  };
  const stations = range(19, (n) => lerp(-L, L, n / 18));
  for (let axle of [-F, F]) {
    for (let k = 0; k <= 15; k++) stations.push(axle - rad * cos((k / 15) * PI));
    stations.push(axle - rad - 0.043, axle + rad + 0.043);
  }
  stations.sort((a, b) => a - b);
  const [nose, roofA, roofC, boot] = [
    [-1.198, -0.265, 0.781, 1.631],
    [-1.184, -0.322, 1.658, 2.138],
    [-0.972, -0.137, 1.136, 1.787],
    [-2.158, -1.492, 2.271, 2.556],
    [-6.13, -5.731, -3.951, -3.839],
    [-1.132, -0.299, 0.578, 1.589],
  ][i];
  function glassEdge(s, z, v, off = 0) {
    const w = lerp(W * (van ? 0.901 : 0.878), W * (van ? 0.846 : suv ? 0.759 : 0.71), v);
    let y = lerp(upper(z) - 0.028, H - 0.039 - 0.051 * sqr((z - (roofC + roofA) * 0.5) / (roofC - roofA)), v);
    return [s * (w + 0.021 * sin(v * PI) + off), y, z];
  }
  const A = (v) => lerp(nose, roofA, v) - 0.083 * sin(v * PI),
    B = (v) => lerp(boot, roofC, v) + 0.114 * sin(v * PI);
  const screen = (rear, u, v) => {
    let x = u * 2 - 1,
      w = 1 - x * x,
      z = rear ? B(v) : A(v),
      p = glassEdge(1, z, v);
    p[0] *= x;
    p[1] += (0.041 - 0.008 * v) * w;
    p[2] += (rear ? 1 : -1) * w * (0.083 + 0.072 * (1 - v));
    return p;
  };
  if (!truck) {
    // Visible deck metal beneath windscreen masks and above the doors.
    surface(root, paint, 24, 14, (u, v) => top(lerp(-L, L, u), v * 2 - 1));
    for (let s of sides) {
      const ys = [0, 0.053, 0.19, 0.38, 0.69, 0.779, 0.859, 0.956, 1];
      surface(root, paint, stations.length - 1, ys.length - 1, (u, v, j, k) => side(s, stations[j], ys[k]));
      surface(root, dark, stations.length - 1, 1, (u, v, j) => {
        const p = side(s, stations[j], 0);
        p[0] -= s * 0.288 * v;
        return p;
      });
      for (let z of [-F, F]) {
        cyl(root, black, s * (W - 0.254), R, z, rad + 0.004, 0.024, 'x', 16);
        const trim = range(16, (k) => side(s, z - rad * cos((k * PI) / 15), 0, 0.001));
        pipe(root, suv ? plastic : paint, trim, suv ? 0.017 : 0.011, 17, false, 4);
      }
      box(root, dark, s * (W - 0.061), 0.179, 0, 0.093, 0.091, F * 2 - rad * 2 - 0.051);
      box(root, paint, s * (W - 0.045), 0.213, 0, 0.067, 0.046, F * 2 - rad * 2 - 0.044);
      pipe(
        root,
        dark,
        range(13, (k) => side(s, lerp(-F + rad + 0.052, F - rad - 0.05, k / 12), 0.092, 0.003)),
        0.0037,
        12,
        false,
        3,
      );
      const waist = (u, v) => glassEdge(s, lerp(A(v), B(v), u), v);
      surface(root, glass, 12, 5, waist);
      for (let end of [0, 1]) {
        const rear = end === 1;
        pipe(
          root,
          paint,
          range(8, (k) => waist(end, k / 7)),
          rear ? (sport ? 0.094 : hatch ? 0.076 : 0.055) : 0.037,
          8,
          false,
          6,
        );
        pipe(
          root,
          dark,
          range(8, (k) => waist(rear ? 0.966 : 0.029, k / 7)),
          0.014,
          8,
          false,
          4,
        );
      }
      pipe(
        root,
        dark,
        range(10, (k) => waist(k / 9, 0.956)),
        0.026,
        10,
        false,
        4,
      );
      pipe(
        root,
        chrome,
        range(14, (k) => waist(k / 13, 0)),
        0.011,
        13,
        false,
        5,
      );
      pipe(
        root,
        paint,
        range(14, (k) => waist(k / 13, 1)),
        0.021,
        14,
        false,
        5,
      );
      const mid = van ? 0.251 : sport ? 0.597 : 0.495;
      const post = (u, v, b0, b1) => glassEdge(s, lerp(A(v), B(v), lerp(b0, b1, u)), v, 0.009);
      surface(root, dark, 2, 4, (u, v) => post(u, v, mid - 0.019, mid + 0.032));
      if (van) {
        surface(root, paint, 8, 5, (u, v) => post(u, v, mid + 0.031, 0.999));
        box(root, metal, s * W, 1.031, 1.238, 0.014, 0.041, 1.924);
      } else {
        if (!sport) surface(root, dark, 1, 4, (u, v) => post(u, v, 0.815, 0.837));
        surface(root, paint, 3, 5, (u, v) => post(u, v, 0.995 - (sport ? 0.177 : 0.082) * v, 0.998));
      }
      for (let uu of [0, mid, ...(sport ? [] : [van ? 0.962 : 0.84])]) {
        let z0 = lerp(nose, boot, uu);
        const seam = [];
        for (let k = 0; k < 12; k++) {
          let t = k / 11,
            z = z0 - (0.094 + (uu > mid ? 0.23 : 0)) * t;
          if (step(z) > 0.328 && t > 0.273) break;
          seam.push(side(s, z, 1 - t * 0.833, 0.004));
        }
        if (seam.length >= 2) pipe(root, dark, seam, 0.0047, seam.length, false, 3);
        if (uu === 0 || (van && uu > mid)) continue;
        let [x, y, z] = side(s, z0 - 0.174, 0.816);
        box(root, dark, x, y, z, 0.013, 0.042, 0.162);
        box(root, van ? dark : chrome, x + s * 0.009, y + 0.008, z, 0.024, 0.023, 0.147);
      }
      const mount = glassEdge(s, nose + 0.23, 0.047);
      beam(root, dark, mount, [s * (W + 0.107), mount[1] + 0.069, mount[2] - 0.031], 0.042, 0.047);
      oval(root, dark, s * (W + 0.097), mount[1] + 0.084, mount[2] - 0.035, 0.11, 0.067, 0.083, 8);
      oval(root, paint, s * (W + 0.102), mount[1] + 0.112, mount[2] - 0.049, 0.107, 0.043, 0.075, 8);
      oval(root, chrome, s * (W + 0.1), mount[1] + 0.085, mount[2] + 0.029, 0.089, 0.037, 0.011, 8);
      beam(
        root,
        turn[s === -1 ? 0 : 1],
        [s * W, mount[1] + 0.089, mount[2] - 0.113],
        [s * (W + 0.172), mount[1] + 0.089, mount[2] - 0.092],
        0.012,
        0.012,
      );
      if (suv || van)
        beam(
          root,
          steel,
          [s * W * 0.728, H + 0.007, roofA + 0.2],
          [s * W * 0.731, H + 0.017, roofC - 0.12],
          0.037,
          0.038,
        );
      pipe(
        root,
        dark,
        range(10, (k) => top(lerp(-L + 0.062, nose - 0.059, k / 9), s * (0.584 + (0.237 * k) / 9))).map((a) => [
          a[0],
          a[1] + 0.003,
          a[2],
        ]),
        0.004,
        10,
        false,
        3,
      );
    }
    for (let rear of [false, true]) {
      surface(root, glass, 12, 5, (u, v) => screen(rear, u, v));
      for (let edge of [0, 1]) {
        pipe(
          root,
          dark,
          range(13, (k) => screen(rear, k / 12, edge)),
          edge ? 0.015 : 0.022,
          12,
          false,
          5,
        );
      }
      if (rear)
        pipe(
          root,
          stop,
          range(5, (k) => screen(true, 0.413 + 0.044 * k, 0.922)),
          0.012,
          5,
          false,
          4,
        );
      if (van && rear) {
        pipe(
          root,
          paint,
          range(7, (k) => screen(true, 0.5, k / 6)),
          0.028,
          7,
          false,
          4,
        );
        for (let n of [0.01, 0.937])
          pipe(
            root,
            paint,
            range(11, (k) => screen(true, k / 10, n)),
            0.053,
            10,
          );
      }
    }
    surface(root, paint, 12, 8, (u, v) => {
      const p = screen(false, u, 1),
        q = screen(true, u, 1);
      return p.map((x, k) => lerp(x, q[k], v) + (k === 1 ? 0.023 * sin(v * PI) : 0));
    });
    box(root, shadow, 0, 0.215, 0, W * 1.523, 0.179, L * 1.87);
    for (let s of [-1, 1]) {
      const front = s === -1;
      const outer = upper(L * s);
      const line = (x, y, off = 0) => [x, y, s * (L - trunc(x, y) + off)];
      const face = (u, v) => {
        const a = u * 2 - 1,
          j = side(1, L * s, v);
        return line(a * j[0], j[1] + (0.025 - 0.014 * sqr(a) - 0.011 * a ** 12) * v);
      };
      surface(root, paint, 22, 9, face);
      const across = (mt, x0, x1, y0, y1, off, camber = 0, n = 10) => {
        surface(root, mt, n, 2, (u, v) => {
          const x = lerp(x0, x1, u);
          return line(x, lerp(y0, y1, v) + camber * sqr(x / W), off);
        });
      };
      across(plastic, -W * 0.878, W * 0.878, 0.167, 0.243, 0.009, 0.036);
      if (front) {
        across(meshGrille, -W * 0.419, W * 0.419, outer * 0.51, outer * 0.821, 0.014, 0.044);
        across(meshGrille, -W * 0.525, W * 0.525, 0.256, outer * 0.445, 0.016);
        across(steel, -W * 0.535, W * 0.535, 0.236, 0.254, 0.023, 0.027);
        for (let a of [0.526, 0.741, 0.823])
          across(a === 0.741 ? plastic : chrome, -W * 0.43, W * 0.43, outer * a, outer * a + 0.013, 0.024, 0.031);
      } else {
        across(dark, -W * 0.72, W * 0.72, 0.239, 0.293, 0.018, 0.04);
        across(dark, -W * 0.616, W * 0.616, outer - 0.059, outer - 0.051, 0.017, 0.008);
        across(chrome, -W * 0.531, W * 0.531, outer - 0.275, outer - 0.26, 0.027, 0.047);
        across(dark, -0.274, 0.274, outer - 0.411, outer - 0.381, 0.029);
        cyl(root, chrome, 0, outer - 0.128, s * (L + 0.031), 0.041, 0.019, 'z', 13);
        cyl(root, dark, 0, outer - 0.128, s * (L + 0.042), 0.029, 0.019, 'z', 13);
        if (sport || suv) {
          const y = outer - (sport ? 0.14 : 0.176);
          across(black, -W * 0.431, W * 0.431, y - 0.026, y + 0.026, 0.039, 0.047);
          across(tail, -W * 0.431, W * 0.431, y - 0.011, y + 0.011, 0.049, 0.047);
        }
        if (sport) {
          across(black, -W * 0.46, W * 0.46, 0.165, 0.284, 0.027);
          for (const x of [-0.31, -0.12, 0.12, 0.31]) box(root, plastic, x, 0.208, L, 0.022, 0.125, 0.142);
        }
        if (hatch || van || suv || sport) {
          const point = hatch || suv || van ? roofC : boot + 0.424;
          const h = hatch || suv || van ? H - 0.015 : upper(L) + 0.032;
          box(root, paint, 0, h, point + 0.063, W * 1.566, 0.06, 0.203, 0.028);
          box(root, stop, 0, h - 0.019, point + 0.172, 0.312, 0.022, 0.016);
        }
      }
      for (let t of sides) {
        const lampY = front ? outer * 0.749 : outer - (suv ? 0.208 : 0.171),
          j = t === -1 ? 0 : 1;
        const band = (mt, x0, x1, y0, y1, z, curve = 0.047) =>
          across(mt, x0 * t * W, x1 * t * W, lampY + y0, lampY + y1, z, curve, 7);
        band(black, 0.374, 0.95, -0.099, 0.074, 0.029);
        if (front) {
          band(steel, 0.439, 0.889, -0.042, 0.057, 0.043);
          band(drl, 0.442, 0.9, -0.061, -0.035, 0.049);
          band(drl, 0.438, 0.467, -0.044, 0.043, 0.051);
          for (const f of [0.56, 0.716]) {
            const [x, y, z] = line(t * W * f, lampY + 0.008 + 0.047 * f * f, 0.057);
            cyl(root, dark, x, y, z, 0.052, 0.024, 'z', 12);
            cyl(root, drl, x, y, z - 0.017, f < 0.6 ? 0.039 : 0.032, 0.011, 'z', 12);
          }
          band(turn[j], 0.819, 0.922, -0.03, 0.055, 0.054);
          across(black, 0.587 * t * W, 0.844 * t * W, 0.271, 0.436, 0.011, 0.034, 5);
          across(drl, 0.63 * t * W, 0.824 * t * W, 0.319, 0.337, 0.029, 0.039, 5);
          const edge = line(t * W * 0.899, lampY + 0.012, 0.043);
          beam(root, chrome, edge, side(t, -L + 0.252, 0.72, 0.003), 0.057, 0.05);
        } else {
          band(red, 0.382, 0.946, -0.084, 0.058, 0.037);
          band(tail, 0.427, 0.891, 0.015, 0.049, 0.048);
          band(tail, 0.472, 0.923, -0.056, -0.033, 0.046);
          for (let k = 0; k < 4; k++) {
            const x = 0.528 + k * 0.076;
            band(stop, x, x + 0.061, -0.029, 0.009, 0.047);
          }
          band(tail, 0.898, 0.935, -0.052, 0.034, 0.047);
          band(turn[j], 0.834, 0.926, -0.03, 0.013, 0.055);
          if (van || hatch) band(tail, 0.858, 0.927, -0.263, -0.057, 0.047);
          for (let a of [-0.037, 0.026]) {
            const edge = line(t * W * 0.909, lampY + 0.039 + a, 0.045);
            beam(root, tail, edge, side(t, L - 0.256, 0.794 + a, 0.005), 0.019, 0.012);
          }
          if (!van) {
            let cx = 0.578 * W * t,
              y = 0.246;
            cyl(root, chrome, cx, y, L - 0.025, sport ? 0.062 : 0.047, 0.114, 'z', 12);
            cyl(root, black, cx, y, L + 0.036, sport ? 0.052 : 0.037, 0.008, 'z', 12);
          }
          across(red, t * 0.66 * W, t * 0.834 * W, 0.322, 0.348, 0.018, 0.051, 5);
        }
      }
      let y = front ? 0.383 : clamp(outer - 0.361, 0.47, 0.638);
      box(root, dark, 0, y, L * s + s * 0.024, 0.417, 0.205, 0.056);
      sheet(root, plate, 0, y, L * s + s * 0.054, 0.359, 0.17, front ? PI : 0);
      if (!front) for (let side of sides) box(root, drl, 0.119 * side, y + 0.104, L * s + 0.056, 0.059, 0.008, 0.017);
    }
  } else {
    // Cab-over heavy, separate tractor chassis and ribbed semi-trailer with five axles.
    const t0 = -3.723,
      center = (t0 + L) * 0.5;
    box(root, plastic, 0, 0.722, -3.713, 1.961, 0.57, 4.96);
    box(root, dark, 0, 1.163, center, 2.275, 0.417, L - t0);
    box(root, mat(14, 0xafb6bb), 0, 2.575, center, 2.394, 2.393, L - t0, 0.047);
    box(root, paint, 0, 1.8, -L + 1.214, 2.284, 2.021, 2.247, 0.149, 2);
    box(root, paint, 0, 3.002, -L + 1.396, 2.162, 0.809, 1.785, 0.345, 2);
    for (let z of [L, t0]) {
      box(root, chrome, 0, 3.732, z, 2.391, 0.105, 0.127);
      for (let t of sides) box(root, metal, t * 1.169, 2.589, z, 0.104, 2.461, 0.116);
    }
    for (let s of sides) {
      for (let h of [1.394, 3.748]) box(root, metal, s * 1.193, h, center, 0.081, 0.118, L - t0);
      box(root, dark, s * 1.109, 0.816, -1.143, 0.161, 0.312, 4.457);
      box(root, chrome, s * 1.117, 0.727, -0.534, 0.16, 0.143, 5.042);
      box(root, red, s * 1.187, 1.371, center, 0.036, 0.041, L - t0);
      for (let j = 0; j < 10; j++) box(root, lamp, s * 1.243, 1.237, -3.35 + j * 1.049, 0.038, 0.076, 0.139);
      box(root, steel, s * 0.574, 2.521, L + 0.023, 1.078, 2.21, 0.057);
      for (let x of [0.142, 0.868]) {
        box(root, dark, s * x, 2.532, L + 0.057, 0.052, 2.144, 0.047);
        cyl(root, chrome, s * x, 2.555, L + 0.094, 0.021, 2.147, 'y', 7);
        for (let y of [1.59, 2.468, 3.51]) box(root, metal, s * x, y, L + 0.131, 0.101, 0.061, 0.035);
      }
      box(root, metal, s * 0.56, 1.68, L + 0.105, 0.462, 0.064, 0.067);
      for (let y of [1.78, 2.608, 3.38]) box(root, dark, s * 1.113, y, L + 0.116, 0.164, 0.067, 0.035);
      box(root, dark, s * 0.78, 0.851, L - 0.023, 0.739, 0.324, 0.137);
      box(root, tail, s * 0.78, 0.845, L + 0.097, 0.663, 0.141, 0.08);
      box(root, stop, s * 0.785, 0.838, L + 0.147, 0.207, 0.112, 0.05);
      box(root, turn[s < 0 ? 0 : 1], s * 1.038, 0.843, L + 0.148, 0.118, 0.135, 0.053);
      box(root, tail, s * 0.985, 3.541, L + 0.132, 0.179, 0.072, 0.047);
      box(root, glass, s * 1.152, 2.235, -L + 0.928, 0.04, 0.81, 1.23, 0.018);
      beam(root, dark, [s * 1.09, 1.673, -L + 0.391], [s * 1.37, 2.174, -L + 0.382], 0.052, 0.062);
      box(root, dark, s * 1.368, 2.237, -L + 0.382, 0.143, 0.568, 0.127, 0.032);
      box(root, drl, s * 0.836, 0.867, -L, 0.399, 0.233, 0.081);
      box(root, turn[s < 0 ? 0 : 1], s * 1.027, 0.861, -L - 0.052, 0.076, 0.137, 0.041);
      box(root, lamp, s * 0.951, 3.235, -L + 0.526, 0.123, 0.051, 0.044);
    }
    box(root, metal, 0, 0.459, L - 0.02, 2.21, 0.242, 0.161);
    for (let j = 0; j < 9; j++) box(root, j % 2 ? red : chrome, (j - 4) * 0.226, 0.476, L + 0.066, 0.157, 0.141, 0.029);
    sheet(root, plate, 0, 0.847, L + 0.108, 0.389, 0.185);
    sheet(root, plate, 0, 0.799, -L - 0.092, 0.38, 0.186, PI);
    box(root, paint, 0, 0.74, -L + 0.136, 2.205, 0.654, 0.292, 0.094);
    box(root, meshGrille, 0, 1.289, -L + 0.031, 1.623, 0.467, 0.13);
    for (let j = 0; j < 4; j++) box(root, steel, 0, 1.083 + j * 0.094, -L - 0.043, 1.576, 0.034, 0.061);
    box(root, glass, 0, 2.228, -L + 0.069, 2.029, 0.947, 0.124, 0.057);
    for (let j = 0; j < 3; j++)
      beam(root, dark, [j * 0.599 - 0.628, 1.737, -L - 0.036], [j * 0.599 - 0.352, 1.924, -L - 0.042], 0.033, 0.026);
  }
  // Individual tyres, recessed machined faces, bright rim lips and an in-shader
  // axle transform preserve the silhouette even at very close lateral clearance.
  for (let s of sides)
    for (let z of axles) {
      const off = s * (W - 0.126);
      const radius = R * (sport ? 0.735 : suv ? 0.621 : truck ? 0.603 : 0.683);
      cyl(root, rubber, off, R, z, R, 0.211, 'x', 22);
      cyl(root, shadow, off + s * 0.111, R, z, radius, 0.012, 'x', 21);
      cyl(root, metal, off + s * 0.115, R, z, radius * 0.758, 0.01, 'x', 18);
      hoop(root, chrome, off + s * 0.127, R, z, radius, 0.011, 'x', 24, TAU, 4);
      cyl(root, dark, off + s * 0.124, R, z, radius * 0.254, 0.058, 'x', 12);
      cyl(root, chrome, off + s * 0.153, R, z, radius * 0.177, 0.009, 'x', 10);
      if (!truck) {
        box(root, sport ? red : steel, off + s * 0.122, R, z + radius * 0.599, 0.018, radius * 0.86, radius * 0.267);
        for (let k = 0; k < 5; k++) {
          const a = (k * TAU) / 5;
          const bolt = cyl(root, metal, off + s * 0.156, R + 0.045 * cos(a), z + 0.045 * sin(a), 0.008, 0.01, 'x', 6);
          bolt.userData.axle = [z, R, s];
        }
      }
      const spokes = [7, 6, 5, 6, 9, 10][i];
      for (let j = 0; j < spokes; j++) {
        const a = (j * TAU) / spokes,
          pt = (d, t) => [off + s * (0.131 + d * 0.009), R + d * radius * cos(t), z + d * radius * sin(t)];
        const part = beam(root, van || truck ? steel : chrome, pt(0.145, a), pt(0.978, a + 0.094), 0.022, sport ? 0.023 : 0.038);
        part.userData.axle = [z, R, s];
        if (sport || suv) {
          const fork = beam(root, steel, pt(0.47, a + 0.031), pt(0.98, a - 0.152), 0.017, 0.019);
          fork.userData.axle = part.userData.axle;
        }
      }
    }
  if (i === 0) {
    box(root, mat(16), 0, H + 0.028, 0.15, 1.06, 0.061, 0.222, 0.016);
    for (const s of [-1, 1]) box(root, mat(17), s * 0.302, H + 0.082, 0.15, 0.527, 0.067, 0.204, 0.023);
  }
  return bakeTraffic(root, materials);
}
function bakeTraffic(root, materials) {
  root.updateMatrixWorld(true);
  let pos = [],
    normal = [],
    id = [],
    axle = [],
    colors = [],
    uv = [],
    idx = [], body = [];
  root.traverse((o) => {
    if (!o.isMesh) return;
    const g = o.geometry.applyMatrix4(o.matrixWorld),
      p = g.attributes.position;
    const a = o.userData.axle || [0, 0, 0],
      m = o.material,
      indices = m.userData.n === 0 ? body : idx,
      c = m.color,
      b = pos.length / 3;
    for (let j = 0; j < p.count; j++) {
      pos.push(p.getX(j), p.getY(j), p.getZ(j));
      normal.push(g.attributes.normal.getX(j), g.attributes.normal.getY(j), g.attributes.normal.getZ(j));
      uv.push(g.attributes.uv.getX(j), g.attributes.uv.getY(j));
      id.push(m.userData.n);
      colors.push(c.r, c.g, c.b);
      axle.push(...a);
      if (!g.index) indices.push(b + j);
    }
    if (g.index) for (let n of g.index.array) indices.push(n + b);
    g.dispose();
  });
  for (const m of materials) m.dispose();
  const geo = geometry(pos, idx.concat(body), uv, normal);
  geo.addGroup(0, idx.length, 0);
  geo.addGroup(idx.length, body.length, 1);
  geo.setAttribute('tint', new T.Float32BufferAttribute(colors, 3));
  geo.setAttribute('modeId', new T.Float32BufferAttribute(id, 1));
  geo.setAttribute('axle', new T.Float32BufferAttribute(axle, 3));
  return geo;
}

/* ── TRAFFIC ── */
// Traffic is drawn as six hardware-instanced meshes. Axles, brakes, indicators,
// emissive glass, exposed cargo latches and paint vary independently per instance.
function trafficGeometry(index, low = false) {
  const desc = trafficTypes[index],
    L = desc.l * 0.5,
    W = desc.w * 0.5,
    H = desc.h,
    wb = desc.wb,
    R = desc.wheel;
  const truck = index === 4,
    van = index === 3,
    suv = index === 1,
    hatch = index === 2,
    coupe = index === 5;
  const b = new RouteBatch();
  b.point = (x, y, z) => {
    if (!b.path.has(z)) b.path.set(z, { sin: 0, cos: 1 });
    return [x, y, z];
  };
  const white = 0xffffff,
    black = 0x060811,
    tire = 0x11151b,
    silver = 0x8d9aa8;
  const box = (x, y, z, w, h, d, c = white, k = 0) => b.rect(x, y, z, w, h, d, c, k);
  const rod = (a, c, w, t, k = 0) => b.stick(a, c, w, t, k);
  const facet = (a, c, d, e, k = 0, col = white, u = 1, v = 1) => b.quad(a, c, d, e, col, k, u, v);
  const patch = (xn, yn, fn, k, col = white) => {
    for (let y = 0; y < yn; y++)
      for (let x = 0; x < xn; x++) {
        const u = x / xn,
          v = y / yn,
          j = (x + 1) / xn,
          k2 = (y + 1) / yn;
        facet(fn(u, v), fn(j, v), fn(j, k2), fn(u, k2), k, col);
      }
  };
  const roundTire = (s, z, rad, outer, inner) => {
    const seg = low ? 8 : 14;
    const pt = (t, r, q) => [s * q, R + cos(t) * r, z + sin(t) * r];
    for (let j = 0; j < seg; j++) {
      const t = (TAU * j) / seg,
        q = (TAU * (j + 1)) / seg;
      facet(pt(t, rad, outer), pt(q, rad, outer), pt(q, rad, inner), pt(t, rad, inner), 2, tire);
      facet(
        pt(t, rad, outer),
        pt(q, rad, outer),
        pt(q, rad * 0.649, outer + 0.014),
        pt(t, rad * 0.649, outer + 0.014),
        2,
        tire,
      );
      facet(
        pt(t, rad * 0.655, outer + 0.013),
        pt(q, rad * 0.655, outer + 0.013),
        pt(q, 0.027, outer + 0.02),
        pt(t, 0.027, outer + 0.02),
        13,
        silver,
      );
    }
  };
  const wheels = truck ? [-L + 1.136, -2.36, 3.255, 4.47, 5.518] : [-wb * 0.5, wb * 0.5];
  const width = (z) => W * (1 - 0.103 * pow(abs(z / L), 8) + 0.012 * bell((abs(z) - wb * 0.5) / R));
  const arch = (z) => {
    const d = min(...wheels.map((a) => abs(z - a))),
      r = R + 0.018;
    return d < r ? R + sqrt(max(0, sqr(r) - sqr(d))) : 0.167;
  };
  const sill = truck ? 1.678 : van ? 1.233 : suv ? 1.065 : coupe ? 0.853 : 0.924;
  const tline = (z) => sill + (0.056 * z) / L - 0.079 * pow(abs(z / L), 4);
  const sidePoint = (s, z, q) => [
    s * (width(z) - 0.036 * pow(q, 4) - 0.032 * sqr(1 - q)),
    lerp(arch(z), tline(z), q),
    z,
  ];
  const zs = range(13, (i) => lerp(-L, L, i / 12));
  for (const z of wheels) {
    let a = R + 0.018;
    for (let k = 0; k < 7; k++) zs.push(z + a * cos((k * PI) / 6));
    zs.push(z - a - 0.022, z + a + 0.022);
  }
  zs.sort((a, b) => a - b);
  const frontBack = truck
    ? [-L + 0.124, -L + 0.641, -L + 2.453, -L + 2.515]
    : van
      ? [-L + 0.385, -L + 1.149, L - 0.37, L - 0.145]
      : suv
        ? [-L + 1.269, -L + 2.018, L - 0.738, L - 0.335]
        : hatch
          ? [-L + 1.098, -L + 1.887, L - 0.743, L - 0.183]
          : coupe
            ? [-L + 1.13, -L + 2.15, L - 1.73, L - 0.587]
            : [-L + 1.206, -L + 2.188, L - 1.466, L - 0.57];
  const [nose, a0, c0, boot] = frontBack;
  const flat = (z, x, y = tline(z)) => [x * width(z), y, z + 0.107 * pow(abs(x), 5) * -sign(z) * pow(abs(z) / L, 5)];
  if (truck) {
    // Rigid cargo body with bevelled upper rail and cold-box ribs
    box(0, 0.694, 0, 1.983, 0.509, 2 * L - 0.457, black, 2);
    box(0, 2.377, 1.211, 2.367, 2.747, 10.061, 0xabb1b5, 14);
    box(0, 3.784, 1.222, 2.282, 0.094, 9.963, silver, 2);
    box(0, 1.093, 1.21, 2.4, 0.117, 10.084, 0xdce1e8, 2);
    for (let s of [-1, 1]) {
      box(s * 1.183, 1.432, 1.209, 0.028, 0.215, 10.132, 0x364451, 2);
      box(s * 1.194, 1.232, 1.209, 0.042, 0.065, 10.087, 0xc54b21, 2);
      for (let j = 0; j < 10; j++) box(s * 1.228, 1.122, -3.442 + j * 1.033, 0.054, 0.081, 0.142, white, 10);
      box(s * 0.565, 2.419, L - 0.016, 1.112, 2.568, 0.062, 0x838991, 14);
      for (let x of [0.238, 0.856]) box(x * s, 2.39, L + 0.042, 0.044, 2.475, 0.082, 0x303f50, 2);
      box(s * 1.139, 2.397, L + 0.031, 0.071, 2.675, 0.07, silver, 2);
      box(s * 0.661, 1.281, L + 0.041, 0.423, 0.109, 0.067, 0xc9c9c9, 2);
      box(s * 0.795, 0.692, L, 0.614, 0.223, 0.097, tire, 2);
      box(s * 0.778, 0.701, L + 0.073, 0.492, 0.136, 0.063, white, 4);
      box(s * 0.756, 0.714, L + 0.12, 0.149, 0.124, 0.024, white, 5);
      box(s * 1.034, 0.716, L + 0.136, 0.089, 0.13, 0.049, white, s < 0 ? 7 : 8);
      box(s * 1.014, 3.606, L + 0.082, 0.188, 0.088, 0.056, white, 4);
      box(s * 1.121, 0.922, 1.849, 0.145, 0.212, 8.712, silver, 2);
    }
    box(0, 0.375, L, 2.345, 0.204, 0.126, 0x838b93, 2);
    for (let k = 0; k < 7; k++)
      box((k - 3) * 0.317, 0.38, L + 0.068, 0.153, 0.13, 0.039, k % 2 === 0 ? 0xeae3bf : 0xb51b20, 2);
  }
  for (let s of [-1, 1]) {
    for (let z of wheels) roundTire(s, z, R, W - 0.033, W - 0.292);
    if (truck) {
      box(0, 1.044, -L + 1.315, 2.261, 1.26, 2.429);
      box(0, 2.61, -L + 1.292, 2.226, 1.874, 2.268);
    } else {
      for (let j = 1; j < zs.length; j++) {
        const p = zs[j - 1],
          q = zs[j];
        if (q - p < 0.0001) continue;
        const intervals = low ? [0, 0.842, 1] : [0, 0.219, 0.743, 0.902, 1];
        for (let k = 1; k < intervals.length; k++) {
          const u = intervals[k - 1],
            v = intervals[k];
          facet(sidePoint(s, p, u), sidePoint(s, q, u), sidePoint(s, q, v), sidePoint(s, p, v), 0);
        }
        if (!low)
          facet(
            sidePoint(s, p, 0),
            sidePoint(s, q, 0),
            [s * (W - 0.224), arch(q), q],
            [s * (W - 0.224), arch(p), p],
            2,
            tire,
          );
      }
    }
    // Windscreen frame, B-pillar, waistline, quarter glass and mirror
    const A = [s * (width(nose) - 0.061), tline(nose) - 0.006, nose],
      B = [s * (width(a0) - 0.179), H - 0.057, a0],
      D = [s * (width(boot) - 0.054), tline(boot), boot],
      E = [s * (width(c0) - 0.19), H - 0.065, c0];
    const windowPt = (u, v) => A.map((a, i) => lerp(lerp(a, D[i], u), lerp(B[i], E[i], u), v));
    facet(A, B, E, D, 1, black);
    rod(A, B, 0.062, white);
    rod(B, E, 0.068, white);
    rod(D, E, coupe ? 0.172 : 0.099, white);
    rod(A, D, 0.026, 0x607184, 2);
    if (!truck) {
      const mid = van ? 0.269 : 0.513;
      rod(windowPt(mid, 0), windowPt(mid, 1), 0.074, tire, 2);
      if (van) facet(windowPt(mid, 0.004), windowPt(mid, 1), E, D, 0);
      if (!coupe && !van) rod(windowPt(0.808, 0), windowPt(0.808, 1), 0.036, tire, 2);
      for (let k of coupe ? [0.51] : [0.461, 0.765]) {
        const z = lerp(nose, boot, k);
        box(s * (width(z) - 0.012), tline(z) - 0.098, z, 0.036, 0.032, 0.146, silver, 2);
        if (!low)
          rod(
            [s * width(z + 0.152), 0.309, z + 0.159],
            [s * width(z + 0.152), tline(z) - 0.03, z + 0.15],
            0.008,
            black,
            2,
          );
      }
      box(s * (W - 0.07), 0.184, 0, 0.128, 0.074, wb - 2 * R - 0.062, tire, 2);
    }
    const z = nose + 0.179;
    box(s * (W + 0.061), sill + 0.011, z, 0.2, 0.11, 0.116, black, 2);
    if (!low) box(s * (W + 0.064), sill + 0.041, z + 0.05, 0.146, 0.042, 0.012, silver, 2);
  }
  const topPoint = (u, v) => {
    const x = 2 * u - 1,
      z = lerp(a0, c0, v);
    return [x * (width(z) - 0.179 - 0.011 * v), H - 0.057 - 0.008 * v + 0.056 * (1 - x * x), z];
  };
  patch(5, 3, topPoint, 0);
  for (let s of [-1, 1]) {
    if (truck && s === 1) continue;
    const front = s === -1,
      z = front ? nose : boot;
    const wind = (u, v) => {
      const x = 2 * u - 1;
      const P = [x * (width(z) - (front ? 0.061 : 0.054)), tline(z) + 0.023 * (1 - x * x), z + 0.066 * (1 - x * x) * s];
      return P.map((n, j) => lerp(n, topPoint(u, front ? 0 : 1)[j], v));
    };
    patch(4, 2, wind, 1, black);
    if (!front && van) {
      rod(wind(0.5, 0), wind(0.5, 1), 0.072, white);
      rod(wind(0.1, 0.93), wind(0.9, 0.93), 0.094, white);
    }
    patch(
      7,
      2,
      (u, v) => {
        const x = 2 * u - 1,
          a = wind(u, 0);
        const b = flat(s * L, x, tline(s * L) + 0.024 * (1 - x * x));
        return a.map((q, j) => lerp(q, b[j], v));
      },
      0,
    );
    const midPoint = (x, v) => [
      x * width(s * L),
      lerp(0.162, tline(s * L) + 0.024 * (1 - x * x), v),
      s * (L + 0.013 * sin(v * PI) - 0.102 * pow(abs(x), 5)),
    ];
    patch(8, 3, (u, v) => midPoint(2 * u - 1, v), 0);
    if (!truck) {
      for (let q of [-1, 1])
        facet(
          [q * (width(z) - 0.055), tline(z), z],
          [q * width(z), tline(z) - 0.038, z],
          midPoint(q, 1),
          sidePoint(q, L * s, 0.942),
          0,
        );
    }
    const y = front ? sill * 0.674 : sill * (suv ? 0.747 : 0.768),
      d = s * L;
    for (let q of [-1, 1]) {
      const a = front ? 0.692 : 0.701;
      box(q * a * W, y, d, 0.586 * W, 0.166, 0.091, tire, 2);
      if (front) {
        box(q * 0.641 * W, y, d - 0.051, 0.236 * W, 0.078, 0.036, white, 6);
        box(q * 0.667 * W, y - 0.066, d - 0.055, 0.452 * W, 0.033, 0.034, white, 6);
      } else {
        box(q * 0.71 * W, y + 0.033, d + 0.054, 0.477 * W, 0.068, 0.039, white, 4);
        box(q * 0.757 * W, y - 0.038, d + 0.049, 0.287 * W, 0.056, 0.039, white, 5);
        box(q * 0.885 * W, y - 0.031, d + 0.077, 0.127 * W, 0.046, 0.053, white, 4);
        const ex = [q * 0.598, 0.248, d + 0.039];
        box(...ex, 0.164, 0.099, 0.129, silver, 2);
        box(ex[0], ex[1], ex[2] + 0.063, 0.131, 0.074, 0.031, black, 2);
      }
      box(q * 0.92 * W, y + 0.029, d + s * 0.072, 0.078, 0.104, 0.043, white, q < 0 ? 7 : 8);
    }
    if (front) {
      box(0, y - 0.006, d - 0.042, 0.891, 0.254, 0.094, black, 11);
      box(0, 0.235, d - 0.043, 1.66, 0.133, 0.084, tire, 2);
    } else {
      box(0, 0.334, d + 0.014, W * 1.692, 0.069, 0.046, black, 2);
      if (coupe || suv) box(0, y + 0.033, d + 0.054, W * 0.92, 0.035, 0.036, white, 4);
      else box(0, tline(d) - 0.046, d + 0.036, 0.17, 0.027, 0.047, silver, 2);
      if (coupe) box(0, tline(d) + 0.033, d - 0.039, 1.446, 0.046, 0.139, tire, 2);
      box(0, H - 0.117, c0 + 0.058, 0.34, 0.053, 0.032, white, 5);
    }
    const py = truck ? 0.726 : front ? 0.373 : 0.516;
    box(0, py, d + s * 0.067, 0.431, 0.202, 0.065, tire, 2);
    box(0, py, d + s * 0.105, 0.348, 0.167, 0.012, white, 9);
  }
  if (index === 0) {
    box(0, H + 0.025, 0.15, 1.06, 0.061, 0.222, black, 16);
    for (const s of [-1, 1]) box(s * 0.302, H + 0.082, 0.15, 0.527, 0.067, 0.204, white, 17);
  }
  if (truck) box(0, 0.687, L + 0.082, 0.381, 0.188, 0.059, white, 9);
  for (let k = 0; k < b.id.length; k++)
    if (b.id[k] === 9) {
      b.uv[2 * k] = k % 4 === 1 || k % 4 === 2 ? 1 : 0;
      b.uv[k * 2 + 1] = k % 4 >= 2 ? 1 : 0;
    }
  // Keep both LODs on the same two shared materials, independent of fleet size.
  const trim = [], body = [];
  for (let i = 0; i < b.idx.length; i += 3) {
    const indices = b.id[b.idx[i]] === 0 ? body : trim;
    indices.push(b.idx[i], b.idx[i + 1], b.idx[i + 2]);
  }
  const geo = geometry(b.pos, trim.concat(body), b.uv);
  geo.addGroup(0, trim.length, 0);
  geo.addGroup(trim.length, body.length, 1);
  geo.setAttribute('axle', new T.Float32BufferAttribute(new Float32Array(b.pos.length), 3));
  geo.setAttribute('tint', new T.Float32BufferAttribute(b.tint, 3));
  geo.setAttribute('modeId', new T.Float32BufferAttribute(b.id, 1));
  return geo;
}
const patrolPaint = ` if(patrol>.5){
   float y=localPt.y,z=localPt.z;
   bool door=abs(localPt.x)>.715 && abs(z-.076)<1.08;
   bool trunk=z>2.175 && y>.507;
   if(door||trunk||y>1.39)pigment=vec3(.842,.886,.95);
   if((door||trunk)&&abs(y-.52)<.026)pigment=vec3(.968,.588,.008);
   if(door||trunk){
    vec2 label=vec2(trunk?localPt.x*1.67:-sign(localPt.x)*(z-.076)*1.027,(y-.676)*5.8)+.5;
    if(all(greaterThan(label,vec2(0.)))&&all(lessThan(label,vec2(1.))))
     pigment*=texture2D(policeSign,label).rgb;
   }
 }
`;

// One extra instanced draw per active model for body panels. Wheels, glass and signals
// retain the animation shader.
function fleetPaint(mt) {
  const paint = paintMaterial(0xffffff), finish = paint.onBeforeCompile;
  paint.userData.wet = mt.uniforms.wetness;
  paint.onBeforeCompile = (s) => {
    finish(s);
    s.uniforms.policeSign = mt.uniforms.policeSign;
    s.vertexShader = 'attribute vec4 bodyColor; varying vec4 fleetTint;\n' +
      s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n fleetTint=bodyColor;');
    s.fragmentShader = 'uniform sampler2D policeSign; varying vec4 fleetTint;\n' +
      s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
      vec3 pigment=fleetTint.rgb, localPt=localPaint;
      float patrol=fleetTint.w;
      ${patrolPaint}
      diffuseColor.rgb*=pigment;`);
  };
  return paint;
}
function trafficMaterial(R) {
  const mat = shader(
    `attribute vec3 tint;attribute float modeId;attribute vec4 bodyColor;attribute vec4 state;attribute vec3 axle;
 varying vec3 localPt;varying float patrol;
 varying vec3 wp,nrm,baseColor,shade;varying vec4 status;varying float kind;varying vec2 tx;
 void main(){mat4 object=modelMatrix*instanceMatrix;
  vec3 coord=position,nor=normal;
  if(abs(axle.z)>.5){
   float a=-state.w;
   mat2 spin=mat2(cos(a),sin(a),-sin(a),cos(a));
   coord.yz=spin*(coord.yz-axle.yx)+axle.yx;
   nor.yz=spin*nor.yz;
  }
  vec4 w=object*vec4(coord,1.);
  wp=w.xyz;localPt=coord;nrm=mat3(object)*nor;shade=tint;status=state;kind=modeId;tx=uv;
  baseColor=bodyColor.rgb;patrol=bodyColor.w;
  gl_Position=projectionMatrix*viewMatrix*w;
 }`,
    wetLighting +
      `
 varying vec3 nrm,baseColor,shade;varying vec4 status;varying float kind;
 uniform sampler2D license,highrise,policeSign;
 varying vec3 localPt;varying float patrol;
 // Isotropic GGX with Schlick Fresnel and joint Smith visibility. The
 // finite width of the road lights sets a floor on apparent roughness.
 float coatHighlight(vec3 n,vec3 v,vec3 l,float nv,float alpha){
   vec3 h=normalize(v+l);
   float nh=max(dot(n,h),0.),nl=max(dot(n,l),0.);
   float a2=alpha*alpha;
   float t=nh*nh*(a2-1.)+1.;
   float D=a2/(3.141593*t*t);
   float Vis=.5/max(.001,mix(2.*nl*nv,nl+nv,alpha));
   float F=.04+.96*pow(clamp(1.-dot(v,h),0.,1.),5.);
   return min(D*Vis*F*nl,2.5);
 }
 // The flake pattern stays attached to the panel through turns.
 float paintFlake(vec3 p){
   p=fract(floor(p*103.)*vec3(.1031,.103,.0973));
   p+=dot(p,p.yzx+33.33);
   return fract((p.x+p.y)*p.z);
 }
 void main(){
 if(kind>15.5 && patrol<.5)discard;
 vec3 v=normalize(cameraPosition-wp);float d=length(cameraPosition-wp);
 vec3 n=normalize(nrm)*(gl_FrontFacing?1.:-1.);
 vec3 r=reflect(-v,n);
 float fy=clamp(dot(n,v),0.,1.);
 float shine=pow(1.-fy,5.);
 float fresnel=.04+.96*shine;
 float g=wrap(-wp.z-21.,mix(36.,12.,tunnel));
 vec3 l=normalize(vec3(sign(wp.x-player.x)*4.,8.,g));
 vec3 lamp=mix(lamps(-wp.z),vec3(1.,.38,.085),tunnel);
 float light=soft(g/(10.-tunnel*4.5));
 vec3 li=vec3(.227,.287,.415)+lamp*(.31+light*.94)*(.55+.53*dot(n,l))+lightning*.661;
 li+=vec3(1.443,.962,.655)*dusk*(1.-tunnel);
 li+=vec3(1.784,1.59,1.32)*day*(1.-tunnel);
 li+=vec3(.12,.17,.39)*twilight*(1.-tunnel);
 float hit=headlight(wp);
 li+=vec3(1.,1.17,1.312)*hit*2.471;
 vec3 spec=lamp*(.172+shine*.58)*pow(max(dot(l,r),.0),24.)*light;
 float ambientOcclusion=.344+.656*smoothstep(.03,.744,localPt.y);
 vec3 pigment=baseColor;
 if(kind<.5){ ${patrolPaint} }
 vec3 paint=pigment*(li*(.442+.253*n.y))+.021*li*(.32+.38*n.y);
 paint*=1.-.72*fresnel;
 float band=soft((r.y-.061)*19.);
 vec3 sky=mix(vec3(.095,.177,.298),vec3(.53,.81,1.26),day);
 sky=mix(sky,vec3(1.13,.484,.224),dusk)*(1.-tunnel);
 vec3 reflections=(sky*max(r.y,.0)*.63+spec+band*lamp*.183)*(.37+.66*shine);
 if(d<68.&&(kind<1.5||(kind>14.5&&kind<15.5))){
   float dist=1.-smoothstep(47.,68.,d);
   vec2 skyUV=vec2(fract(atan(r.z,r.x)*.15915494+.5),.148+r.y*1.45);
   vec4 building=texture2D(highrise,skyUV,kind<.5?1.15:.26);
   vec3 city=sky*(exp(-abs(r.y)*3.71)+max(.0,r.y)*.85);
   city=mix(city,building.rgb*1.17,building.a);
   float topLight=mix(8.24,5.56,tunnel);
   vec3 dp=wp-player;
   float up=max(.07,r.y);
   vec3 refl=dp+r*((topLight-localPt.y)/up);
   float g=wrap(wp.z+r.z*((topLight-localPt.y)/up)+21.,mix(36.,12.,tunnel));
   float highway=abs(dot(refl.xz,vec2(-forward.z,forward.x))+eye.x);
   float across=soft((highway-5.774)*.768);
   float streak=(.229+1.978*across)*soft(g/(.67+tunnel*1.38));
   float barrier=soft((r.y+.039)*26.)*.189;
   reflections=mix(reflections,(.061+.52*fresnel)*city*(1.-tunnel)
     +lamp*(barrier+.041*band+(.29+shine)*streak*smoothstep(.01,.158,r.y)+.067*soft((abs(r.x)-.48)*21.))
     +spec+vec3(.054,.067,.113)*max(0.,r.y),dist);
   float coat=coatHighlight(n,v,l,fy,mix(.137,.096,wetness));
   reflections+=lamp*coat*dist*(.34+1.22*light);
   if(kind<.5){
     float sheen=pow(max(0.,dot(r,l)),7.);
     vec3 pearl=mix(vec3(.35,.46,.68),sqrt(pigment),.68);
     paint+=pearl*(.084*li*shine+.24*lamp*sheen)*dist;
     if(d<13.){
       float flakes=smoothstep(.84,1.,paintFlake(localPt));
       paint+=flakes*(1.-smoothstep(3.,13.,d))*(.023*li+.14*sheen*lamp);
     }
   }
 }
 vec3 c=paint+reflections*(1.+.29*wetness);
 if(kind>.5)c=li*vec3(.005,.014,.022)+reflections*vec3(.69,.91,1.04)*(.92+1.1*fresnel);
 if(kind>1.5)c=shade*li*.544;
 c*=ambientOcclusion;
 if(kind>3.5)c=vec3(2.68,.021,.009)*(1.+3.42*status.x);
 if(kind>4.5)c=vec3(.11,.002,.003)+vec3(7.1,.19,.042)*status.x;
 if(kind>5.5)c=vec3(5.3,6.42,8.4);
 if(kind>6.5)c=vec3(1.,.328,.019)*mix(.079,5.718,kind<7.5?status.y:status.z);
 if(kind>8.5)c=texture2D(license,tx).rgb*(.38+.31*hit);
 if(kind>9.5)c=vec3(2.29,.718,.167);
 if(patrol<-.5 && kind>3.5 && kind<10.5 && abs(kind-9.)>.5)c*=.045;
 if(kind>10.5&&kind<12.5){
   vec2 cell=localPt.xy*vec2(21.,32.);
   vec2 lattice=abs(fract(vec2(cell.x+cell.y,cell.x-cell.y))-.5);
   float wire=smoothstep(.365,.475,max(lattice.x,lattice.y));
   c=li*mix(.019,.004+.087*wire,1.-smoothstep(8.,24.,d));
 }
 if(kind>12.5)c=shade*li*(.247+.408*step(.66,fract(tx.x+status.w)));
 if(kind>13.5)c=shade*li*(.431+.056*step(.479,fract(tx.x*56.)));
 if(kind>14.5)c=shade*(.48*li+reflections*2.81)*ambientOcclusion;
 if(kind>15.5)c=vec3(.03);
 if(kind>16.5){
   bool left=localPt.x<0.;
   c=left?vec3(1.,.02,.01):vec3(.02,.22,1.);
   c*=left==(sin(clock*13.)>0.)?6.2:.33;
 }
 gl_FragColor=vec4(fogAt(d,c),1.);
 }`,
    {
      license: plateTexture(cars[1]),
      highrise: tokyo(),
      policeSign: cached('patrol', () =>
        makeTex(256, 64, (ctx) => {
          ctx.fillStyle = '#fff';
          ctx.fillRect(0, 0, 256, 64);
          ctx.fillStyle = '#041123';
          ctx.font = 'italic 900 60px sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText('POLICE', 128, 55, 242);
        }),
      ),
    },
  );
  Object.assign(mat.uniforms, R);
  return mat;
}
// One instanced plane per vehicle, including the low-detail meshes.
function contactShadows(root) {
  const mat = shader(
    `
 attribute vec4 footprint;
 varying vec2 q;
 varying vec4 dims;
 void main(){
  dims=footprint;
  q=position.xz*(2.*dims.xy+vec2(1.04,1.2));
  gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(q.x,.015,q.y,1.);
 }`,
    `
 varying vec2 q;
 varying vec4 dims;
 void main(){
  vec2 edge=max(abs(q)-dims.xy+vec2(.18,.28),vec2(0.));
  float body=.56*(1.-smoothstep(.03,.65,length(edge)));
  float dz=abs(abs(q.y)-dims.z);
  if(dims.z==0.){
   // Match the two cab and three trailer axles at both geometry detail levels.
   vec2 cab=abs(q.y-mix(vec2(1.136-dims.y,-2.36),vec2(1.318-dims.y,-2.436),dims.w));
   vec3 trailer=abs(q.y-mix(vec3(3.255,4.47,5.518),vec3(3.33,4.429,5.514),dims.w));
   dz=min(min(cab.x,cab.y),min(trailer.x,min(trailer.y,trailer.z)));
  }
  float dx=abs(q.x)-dims.x+mix(.1625,.126,dims.w);
  float contact=1.-smoothstep(.2,1.,length(vec2(dx,dz)*vec2(3.8,2.9)));
  gl_FragColor=vec4(.001,.002,.004,mix(body,.87,contact));
 }`,
    {},
    {
      transparent: true,
      depthWrite: false,
      side: T.FrontSide,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    },
  );
  const plane = new T.PlaneGeometry(1, 1).rotateX(-PI / 2);
  plane.setAttribute('footprint', new T.InstancedBufferAttribute(new Float32Array(fleetCapacity * 4), 4).setUsage(T.DynamicDrawUsage));
  const shadows = new T.InstancedMesh(plane, mat, fleetCapacity);
  shadows.instanceMatrix.setUsage(T.DynamicDrawUsage);
  shadows.frustumCulled = false;
  shadows.count = 0;
  root.add(shadows);
  return shadows;
}
export function makeFlow() {
  const set = world,
    root = group(set.root),
    mt = trafficMaterial(set.R),
    materials = [mt, fleetPaint(mt)];
  const layers = range(12, (i) => {
    let geo = i < 6 ? trafficGeometry(i, true) : nearbyGeometry(i - 6);
    const tint = new T.InstancedBufferAttribute(new Float32Array(fleetCapacity * 4), 4).setUsage(T.DynamicDrawUsage);
    const state = tint.clone();
    geo.setAttribute('bodyColor', tint);
    geo.setAttribute('state', state);
    const mesh = new T.InstancedMesh(geo, materials, fleetCapacity);
    mesh.castShadow = i >= 6;
    mesh.receiveShadow = i >= 6;
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    mesh.frustumCulled = false;
    root.add(mesh);
    mesh.count = 0;
    return { tint, state, mesh, near: i >= 6 };
  });
  const colors = [0x151c29, 0x17433f, 0xabb9c3, 0x555e70, 0xaa1825, 0x194b89, 0xad7450, 0xeae9e3, 0x929da6].map((k) =>
    C(k),
  );
  set.fleet = {
    layers,
    root,
    colors,
    scratch: new T.Object3D(),
    shadowMatrix: new T.Matrix4(),
    lightPosition: V(),
    shadows: contactShadows(root),
    rear: billboards(root, maxTraffic * 6),
  };
}
export function updateFleet(reverseView) {
  const { layers, colors, scratch: dummy, rear, shadows, shadowMatrix, lightPosition } = world.fleet;
  const brake = C(0xff0b0c),
    amber = C(0xff970f),
    driving = C(0xcadfff),
    blue = C(0x2585ff);
  const footprints = shadows.geometry.attributes.footprint;
  shadows.count = 0;
  for (let k of layers) k.mesh.count = 0;
  function place(b, L, i, p, type) {
    roadVector(p, b.x, 0, dummy.position);
    roadRot(p, dummy.rotation, b.psi);
    if (b.dir < 0) dummy.rotateY(PI);
    dummy.updateMatrix();
    // A chase or fender camera can be inside nearby traffic even on a clean pass.
    if (dummy.position.distanceToSquared(cam.position) < (type.l + 1) ** 2) {
      const lens = lightPosition.copy(cam.position).applyMatrix4(shadowMatrix.copy(dummy.matrix).invert());
      if (Math.abs(lens.x) < type.w / 2 + 0.18 && Math.abs(lens.z) < type.l / 2 + 0.18 && lens.y < type.h + 0.18) {
        L.mesh.count--;
        return false;
      }
    }
    L.mesh.setMatrixAt(i, dummy.matrix);
    footprints.setXYZW(shadows.count, type.w / 2, type.l / 2, b.kind === 4 ? 0 : type.wb / 2, L.near ? 1 : 0);
    shadows.setMatrixAt(shadows.count++, dummy.matrix);
    return true;
  }
  // Share the fleet's detailed models and shadows without adding parked cars to the driving AI.
  const bay = pullOff(car.s);
  if (abs(bay.offset) < drawDistance[prefs.quality] + 80) {
    for (const b of bay.type === 'gas' ? gasParked : parked) {
      const gap = b.z - bay.offset;
      if (abs(gap) > drawDistance[prefs.quality]) continue;
      const L = layers[b.kind + (abs(gap) < detailDistance[prefs.quality] ? 6 : 0)];
      const i = L.mesh.count++, color = colors[b.paint];
      if (!place(b, L, i, routeAt(toStation(car.s + gap)), trafficTypes[b.kind])) continue;
      L.tint.setXYZW(i, color.r, color.g, color.b, -1);
      L.state.setXYZW(i, 0, 0, 0, 0);
    }
  }
  for (const b of flow) {
    const gap = (b.s - car.s) * (reverseView ? -1 : 1);
    if (abs(gap) > drawDistance[prefs.quality]) continue;
    if (gap < (visibleView === 2 ? -144 : -17)) continue;
    const high = abs(gap) < detailDistance[prefs.quality] && (gap > -14 || visibleView >= 6 || visibleView === 2);
    const L = layers[b.kind + (high ? 6 : 0)],
      i = L.mesh.count++,
      p = routeAt(toStation(b.s)),
      blink = (raceTime + 0.213 * b.id) % 0.775 < 0.381 ? 1 : 0;
    if (!place(b, L, i, p, b.type)) continue;
    const color =
      colors[
        b.police ? 0 : b.kind === 4 ? (b.id % 2 === 0 ? 7 : 5) : b.kind === 3 ? (b.id % 3 === 0 ? 2 : 7) : b.paint
      ];
    L.tint.setXYZW(i, color.r, color.g, color.b, b.police ? 1 : 0);
    L.state.setXYZW(
      i,
      b.brake > 0 ? 1 : 0,
      b.indicator * b.dir < 0 ? blink : 0,
      b.indicator * b.dir > 0 ? blink : 0,
      b.spin,
    );
    if (abs(gap) < 218) {
      const seeingBack = cam.position.z > dummy.position.z === (b.dir === 1);
      if (b.police) {
        const red = sin(raceTime * 13) > 0;
        const pos = lightPosition.set(red ? -0.304 : 0.304, b.type.h + 0.115, 0.15).applyMatrix4(dummy.matrix);
        rear.add(pos.x, pos.y, pos.z, red ? brake : blue, 0.97, 1.7, 1.11);
      }
      const y = seeingBack ? lampHeight[b.kind] : projectorHeight[b.kind];
      const radius = clamp(abs(gap) * 0.022, 0.75, 3.14);
      for (let s of [-1, 1]) {
        let v = lightPosition
          .set(s * b.type.w * 0.356, y, (b.type.l * 0.5 + 0.123) * (seeingBack ? 1 : -1))
          .applyMatrix4(dummy.matrix);
        let flash = blink && s === b.indicator * b.dir;
        let col = flash ? amber : seeingBack ? brake : driving;
        let intensity = flash ? 0.78 : seeingBack ? (b.brake > 0 ? 0.78 : 0.395) : 0.83;
        const glow = intensity * (1 - dusk * 0.48) * (1 + wetness * 0.16);
        rear.add(v.x, v.y, v.z, col, glow, radius, radius * 0.58);
        if (abs(gap) < 90 && prefs.quality < 2) rear.add(v.x, v.y, v.z, col, glow * 0.41, radius * 1.57, radius * 0.106);
      }
    }
  }
  for (const k of layers) {
    k.mesh.visible = k.mesh.count > 0;
    k.mesh.instanceMatrix.needsUpdate = k.tint.needsUpdate = k.state.needsUpdate = true;
  }
  shadows.visible = shadows.count > 0;
  shadows.instanceMatrix.needsUpdate = footprints.needsUpdate = true;
  rear.send();
}

// Longitudinal speed is a magnitude. Direction stays fixed throughout a driver's
// lifetime, including merges and recycling, to keep both carriageways populated.
const direction = (lane) => (prefs.twoWay && lane < 2 ? -1 : 1);
const velocity = (b) => b.dir * b.u;
const footprint = (b) => (1 << b.lane) | (1 << b.to);
const availableLanes = (dir) => (prefs.twoWay ? (dir < 0 ? [0, 1] : [2, 3]) : [0, 1, 2, 3]);
const heavyLane = (lane) => (prefs.twoWay ? lane === 0 || lane === 3 : lane <= 1);
const speedFactor = [0.63, 1, 1.28, 1.59];
function cruise(kind, lane, pace) {
  const factor = speedFactor[prefs.trafficSpeed];
  const normal = prefs.twoWay ? [24, 34, 34, 24] : [21.4, 25.7, 30.6, 37.2];
  const limit = trafficTypes[kind].max * (kind === 4 ? 1 : max(1, factor * 0.91));
  const congestion = 1 - 0.67 * ease(72, 100, prefs.density);
  return min(limit, (normal[lane] + pace + (kind === 5 ? 2.15 : 0)) * factor) * congestion;
}
function vehicleType(lane) {
  const choice = aiRand();
  if (heavyLane(lane)) {
    if (prefs.trucks && choice < 0.23) return 4;
    return choice < 0.35 ? 3 : choice < 0.58 ? 1 : choice < 0.73 ? 2 : 0;
  }
  return choice < 0.34 ? 5 : choice < 0.75 ? 0 : choice < 0.91 ? 1 : 2;
}
function thinkDelay() {
  return prefs.ai === 2 ? 0.55 + aiRand() * 1.45 : 3.36 + aiRand() * 8;
}
export function putDriver(s, lane, kind = vehicleType(lane), id = flow.length) {
  const police = prefs.police && id % 11 === 1;
  if (police) kind = 0;
  const type = trafficTypes[kind],
    pace = aiRand() * 6.6 - 3.5,
    u = cruise(kind, lane, pace);
  return {
    id,
    kind,
    type,
    police,
    s,
    pace,
    u,
    x: lanes[lane],
    lane,
    to: lane,
    dir: direction(lane),
    dx: 0,
    psi: 0,
    a: 0,
    brake: 0,
    indicator: 0,
    wait: 0,
    travel: 0,
    total: 0,
    nextThink: raceTime + thinkDelay(),
    paint: floor(aiRand() * 9),
    wiggle: aiRand() * TAU,
    passed: false,
    close: 999,
    lastHit: -20,
    wobble: 0,
    spin: 0,
    fly: false,
    path: routeAt(s),
  };
}
// Empty space is measured along the target lane at the current and
// predicted stations. A vehicle traversing a lane line owns both lanes.
function clearance(s, lane, time, ignore) {
  let space = Infinity;
  for (const b of flow) {
    if (b === ignore || !(footprint(b) & (1 << lane))) continue;
    space = min(space, abs(b.s + velocity(b) * time - s) - b.type.l * 0.5);
  }
  return space;
}
function spawn(s, id, dir) {
  const choices = availableLanes(dir);
  const start = floor(aiRand() * choices.length);
  let best = -Infinity,
    pick,
    centre;
  for (let i = 0; i < 5; i++) {
    const station = s + sign(s - car.s) * i * 7;
    for (let k = 0; k < choices.length; k++) {
      const lane = choices[(start + k) % choices.length];
      const space = clearance(station, lane, 0);
      if (space > best) {
        best = space;
        pick = lane;
        centre = station;
      }
      if (space > lerp(23, 10, prefs.density / 100)) return putDriver(station, lane, undefined, id);
    }
  }
  return putDriver(centre, pick, undefined, id);
}
export function populateTraffic() {
  flow.length = 0;
  car.draft = 0;
  const count = round(clamp(prefs.density, 0, maxTraffic));
  if (!count) return;
  // Distribute a short tail behind the car for reverse/cockpit cameras.
  // A fresh grid leaves room to react after changing settings mid-run.
  const tail = floor(count * 0.17);
  for (let i = 0; i < count; i++) {
    // On a rolling start the neighbouring lanes establish a sense of speed.
    // Never seed cars close to a driver changing traffic mid-run.
    if (!raceTime && mode === 'drive' && count >= 20) {
      if (i === tail) {
        flow.push(putDriver(car.s + 14, 3, 5, i));
        continue;
      }
      if (i === tail + 1) {
        flow.push(putDriver(car.s + 28, 1, 0, i));
        continue;
      }
    }
    const offset =
      i < tail ? -42 - ((i + aiRand() * 0.6) * 120) / tail : 48 + ((i - tail + aiRand() * 0.5) * 590) / (count - tail);
    flow.push(spawn(car.s + car.dir * offset, i, prefs.twoWay && i % 2 === 0 ? -1 : 1));
  }
}
function tryChange(b, d, urgent = false) {
  const lane = b.lane + d;
  if (prefs.ai === 0 || lane < 0 || lane > 3 || direction(lane) !== b.dir || b.indicator) return false;
  if (b.kind === 4 && !heavyLane(lane)) return false;
  const swift = urgent || prefs.ai === 2;
  const duration = swift ? 1.82 : b.type.l > 5 ? 3.835 : 2.5 + aiRand() * 0.83;
  const wait = swift ? 0.53 : 1.15 + aiRand() * 0.5;
  for (const t of [0, wait + duration * 0.5, wait + duration]) {
    const station = b.s + velocity(b) * t;
    if (clearance(station, lane, t, b) < b.type.l * 0.5 + (swift ? 6 : 11.5)) return false;
    if (abs(station - car.s - car.ds * t) < b.type.l * 0.5 + 5 && abs(lanes[lane] - car.x) < 2.64) return false;
  }
  b.to = lane;
  b.indicator = d;
  b.wait = wait;
  b.travel = 0;
  b.total = duration;
  b.nextThink = raceTime + wait + duration + thinkDelay();
  return true;
}
export function flashBeam() {
  if (mode !== 'drive') return;
  car.beamUntil = raceTime + 0.486;
  let leader = null,
    dist = 109;
  for (const a of flow) {
    const d = (a.s - car.s) * car.dir;
    if (a.dir === car.dir && abs(a.x - car.x) < 2.55 && d > 7 && d < dist) {
      leader = a;
      dist = d;
    }
  }
  if (leader && aiRand() < 0.71) tryChange(leader, leader.lane === 3 ? -1 : 1, true);
}
function planTraffic() {
  const headway = lerp(1.36, 0.58, prefs.density / 100);
  const c = config(), longitudinal = abs(cos(car.psi)), lateral = abs(sin(car.psi));
  const halfWidth = (c.W * longitudinal + c.L * lateral) * 0.5;
  const halfLength = (c.L * longitudinal + c.W * lateral) * 0.5;
  for (const b of flow) {
    const mask = footprint(b),
      length = b.type.l;
    let ahead = Infinity,
      lead = b.u;
    for (const e of flow) {
      if (e === b || !(mask & footprint(e))) continue;
      const dz = (e.s - b.s) * b.dir,
        space = dz - (e.type.l + length) * 0.5;
      if (dz > 0 && space < ahead) {
        ahead = space;
        lead = e.u;
      }
    }
    const dp = (car.s - b.s) * b.dir, playerSpeed = car.ds * b.dir;
    const space = dp - halfLength - length * 0.5;
    const playerAhead = dp > 0 && space < ahead && space <= clamp(45 + 1.2 * (b.u - playerSpeed), 45, 80)
      && abs(car.x - b.x) < halfWidth + b.type.w * 0.5 + 0.38;
    if (playerAhead) {
      ahead = space;
      lead = max(0, playerSpeed);
    }
    const relative = b.u - lead;
    const gap = (playerAhead ? 5 : 3) + max(0, headway * b.u * 0.768 + (b.u * relative) / 6.8);
    const desired = cruise(b.kind, b.lane, b.pace) * (1 - 0.048 * wetness - 0.079 * storm);
    const acc = (length > 6 ? 1.1 : 1.72) * (1 - pow(b.u / desired, 4) - sqr(gap / max(0.42, ahead)));
    b.a = clamp(acc, -6.9, 2.87);
    if (playerAhead) {
      // Reserve five metres between bumpers, including travel by an approaching player.
      const closing = max(0, relative);
      const required = closing * (closing - 2 * min(0, playerSpeed)) / (2 * max(0.1, space - 5));
      if (closing > 0) b.a = min(b.a, -required);
      if (lead < 0.1 && space <= 5.3) b.u = b.a = 0;
      if (b.a < 0 || b.u === 0) b.brake = 0.33;
    }
    if (prefs.ai !== 0 && !b.indicator && b.nextThink < raceTime) {
      const close = ahead < gap * 1.46 && lead < desired - 1.4;
      b.nextThink = raceTime + thinkDelay();
      if (close || aiRand() < (prefs.ai === 2 ? 0.93 : 0.19)) {
        const step = aiRand() < 0.5 ? -1 : 1;
        if (!tryChange(b, step)) tryChange(b, -step);
      }
    }
  }
}
// Sort along each driver's direction of travel. Lane reservations prohibit
// interpenetration even when the player stops abruptly in dense traffic.
const sortedFlow = [],
  frontEdge = new Float64Array(4),
  frontSpeed = new Float64Array(4);
function reserveGaps() {
  sortedFlow.length = flow.length;
  for (let i = 0; i < flow.length; i++) sortedFlow[i] = flow[i];
  sortedFlow.sort((a, b) => b.dir * b.s - a.dir * a.s);
  frontEdge.fill(Infinity);
  frontSpeed.fill(Infinity);
  for (const b of sortedFlow) {
    const j = frontEdge[b.lane] < frontEdge[b.to] ? b.lane : b.to;
    const cap = frontEdge[j] - 2.35 - b.type.l * 0.5;
    const d = cap - b.s * b.dir,
      relative = b.u - frontSpeed[j];
    if (d < 0.001) {
      b.s = cap * b.dir;
      if (relative > 0.056) b.brake = 0.43;
      b.u = min(b.u, frontSpeed[j]);
      b.a = min(0, b.a);
    } else if (relative > 0.33 && d < 1.74 * relative + 2.79) {
      b.a = min(b.a, -min(7.2, (0.63 * relative * relative) / d + 1.16));
    }
    frontEdge[b.lane] = frontEdge[b.to] = b.dir * b.s - b.type.l * 0.5;
    frontSpeed[b.lane] = frontSpeed[b.to] = b.u;
  }
}
export function trafficStep(h) {
  if (simTicks % 14 === 0) planTraffic();
  let best = 0;
  for (let i = 0; i < flow.length; i++) {
    const b = flow[i];
    b.u = max(0, b.u + b.a * h);
    b.s += velocity(b) * h * b.path.cos;
    if (simTicks % 5 === 0) routeAt(b.s, b.path);
    b.brake = b.a < -0.75 ? 0.33 : max(0, b.brake - h);
    b.spin = mod(b.spin + (b.u * h) / b.type.wheel, TAU);
    let lat = lanes[b.lane] + 0.073 * sin(b.s * 0.024 + b.wiggle);
    if (b.indicator) {
      b.wait -= h;
      if (b.wait <= 0) {
        const q = clamp((b.travel += h) / b.total);
        lat = lerp(lanes[b.lane], lanes[b.to], smooth(q)) + 0.039 * sin(b.s * 0.024 + b.wiggle);
        if (q >= 1) {
          b.lane = b.to;
          b.indicator = 0;
        }
      }
    }
    if (b.evade) {
      if ((b.s - car.s) * b.dir > b.type.l || raceTime - b.evadeAt > 4) b.evade = 0;
      else {
        const edge = paved - b.type.w * 0.5;
        lat = clamp(lat + b.evade * 2.14, -edge, edge);
      }
    }
    const age = raceTime - b.lastHit;
    if (age < 1.6) {
      lat += b.wobble * exp(-age * 2.31) * sin(age * 7.7);
      if (age < 0.72) b.brake = age % 0.34 < 0.24 ? 0.25 : 0;
    }
    b.dx = damp(b.dx, clamp((lat - b.x) * 11, -3.38, 3.38), 10, h);
    b.x += b.dx * h;
    b.psi = atan2(b.dir * b.dx, max(10, b.u));
    const dz = (b.s - car.s) * car.dir;
    if (b.dir === car.dir && dz > 3 && dz < 62 && abs(b.x - car.x) < 1.82) {
      best = max(best, (1 - ease(4, 61, dz)) * (1 - ease(0.4, 1.82, abs(b.x - car.x))) * (b.type.h / 1.53));
    }
    if (dz < -180 || dz > 690) {
      const ahead = dz < -180 || b.dir !== car.dir;
      const offset = ahead ? 605 + aiRand() * 51 : -133 - aiRand() * 16;
      flow[i] = spawn(car.s + car.dir * offset, b.id, b.dir);
    }
  }
  car.draft = damp(car.draft, clamp(best) * ease(22, 48, car.u), 3.25, h);
  if (simTicks % 3 === 0) reserveGaps();
}
function awardPass(b) {
  const v = car.u * 3.6,
    clear = b.close;
  if (raceTime - b.lastHit < 3 || v < 100 || clear > 3.37 || raceTime - car.bumpAt < 0.795) return;
  // Passing safely on our own side of the centre line is not a wrong-way pass.
  if (b.dir < 0 && !b.wrongWay && clear > 1.105) return;
  const side = sign(car.x - b.x);
  const thread =
    run.lastSide && run.lastSide !== side && raceTime - run.lastPass < 0.826 && clear < 1.67 && run.lastClear < 1.67;
  const tight = clear < 0.389,
    near = clear < 1.105;
  const addition = thread ? 3.1 : tight ? 1.76 : near ? 1.14 : 0.52;
  const speed = clamp(v / 100, 1, 4);
  run.mult = min(50, run.mult + addition);
  run.maxCombo = max(run.maxCombo, run.mult);
  const gain = round((thread ? 535 : tight ? 253 : near ? 154 : 74) * speed * run.mult * (b.wrongWay ? 3 : 1));
  run.score += gain;
  run.passes++;
  run.chain = 1;
  run.event = b.wrongWay
    ? 'Wrong way ×3'
    : thread
      ? 'Threaded the needle!'
      : tight
        ? 'Close shave'
        : near
          ? 'Near miss'
          : 'Clean pass';
  run.lastGain = gain;
  run.until = raceTime + (thread ? 1.87 : 1.13);
  run.lastSide = side;
  run.lastClear = clear;
  run.lastPass = raceTime;
}

// Resolve against a unit normal in the road's lateral/longitudinal frame.
// A side scrape at high passing speed has little closing speed. Only a direct
// bumper hit above 110 km/h can end a run before the structure is exhausted.
function impact(relSpeed, side, where, other, direct) {
  const p = car;
  const { critical, severity, loss } = damage(relSpeed, direct, config().durability);
  const feedback = other && !direct ? 0.25 + 0.5 * severity : 1;
  const previous = other ? other.lastHit : (p.railAt ?? -20);
  if (!critical && raceTime - previous < 0.65) return;
  p.integrity = max(0, p.integrity - loss);
  p.bumpAt = raceTime;
  p.bumpDir = side;
  run.mult = 1;
  run.chain = 0;
  run.lastSide = 0;
  if (other) {
    other.lastHit = raceTime;
    other.passed = true;
    other.close = 10;
    other.wobble = side * feedback * (0.61 + 0.53 * severity) * (other.kind === 4 ? 0.6 : 1);
    other.dx += other.wobble * 1.8;
    other.brake = 0.61;
    audioMix.horn(side);
  } else p.railAt = raceTime;
  const hard = critical || p.integrity === 0;
  p.shock = hard ? 1 : feedback * (0.24 + severity * 0.43);
  p.kick = hard ? 1.6 : feedback * (0.63 + severity * 0.72);
  p.rv = side * feedback * (0.31 + 0.32 * severity);
  run.event = direct ? 'Impact' : other ? 'Sideswipe' : 'Guardrail';
  run.until = raceTime + 0.98;
  run.lastGain = 0;
  spraySparks(side, where, hard ? 46 : round(11 + severity * 19));
  if (hard) {
    p.integrity = 0;
    p.yaw = -side * 1.97;
    p.v = -side * 3.25;
    p.u *= 0.39;
    p.pv = -0.77;
    audioMix.crash(true);
    wreck();
  } else audioMix.bump(severity, !direct);
}
function railContact(left, right, hLen, divider, service) {
  const p = car;
  const side = p.x > right ? 1 : -1;
  const edge = side < 0 ? (service ? dividerWidth : null) : (divider && !service ? null : rightEdge);
  const slope = edge ? edge(p.s + 0.5) - edge(p.s - 0.5) : 0;
  const relSpeed = max(0, (side * (p.dx - slope * p.ds)) / sqrt(1 + slope * slope));
  p.x = side > 0 ? right - 0.045 : left + 0.045;
  if (p.u < 0.3 && relSpeed < 0.3) return;
  impact(relSpeed, side, -hLen, null, false);
  if (mode !== 'drive') return;
  p.u = max(0, p.u * 0.976 - 0.43 * relSpeed);
  deflect(p, side, relSpeed);
}
function bump(b, dx, dz, band, sw, hLen) {
  const p = car;
  const { side, along, nose, relSpeed } = contact(p, b, dx, dz, band, sw);
  if (relSpeed > 0.14 || p.u > 2) impact(relSpeed, side, clamp(-dz, -hLen, hLen), b, nose);
  if (mode !== 'drive') return;
  if (nose) {
    p.s = b.s - along * (band + 0.045);
    if (b.dir !== (p.gear < 0 ? -p.dir : p.dir)) {
      // Slow head-on contacts stop both vehicles. Separate the bumpers and
      // steer the other driver around us before they regain cruising speed.
      b.u = 0;
      b.a = 0;
      b.evade = side;
      b.evadeAt = raceTime;
      p.u *= 0.14;
    } else {
      // Heavier trucks exchange substantially less momentum than hatchbacks.
      const fraction = b.kind === 4 ? 0.91 : b.kind === 3 ? 0.66 : b.kind === 1 ? 0.59 : 0.52;
      p.u = clamp(p.u - along * b.dir * relSpeed * 1.08 * fraction, 0, 113);
      b.u = max(0, b.u + along * b.dir * relSpeed * 1.08 * (1 - fraction));
    }
    deflect(p, side, relSpeed);
  } else {
    // Slide along the body. Apply the small impulse once, not every simulation tick.
    p.x -= side * min(0.065, sw - abs(dx) + 0.002);
    if (b.lastHit === raceTime) {
      const nudge = side * min(0.55, 0.09 + 0.12 * relSpeed);
      p.v -= nudge * cos(p.psi);
      p.dx -= nudge;
      p.u *= 1 - min(0.018, 0.002 + 0.002 * relSpeed);
    }
  }
}
export function interactions(h) {
  const p = car,
    c = config();
  run.top = max(run.top, p.u * 3.6);
  if (run.chain > 0) run.chain = max(0, run.chain - h * (p.u < 27.778 ? 0.578 : 0.169));
  if (!run.chain) {
    run.mult = max(1, run.mult - h * max(3.6, run.mult * 1.8));
    if (run.mult < 1.001) run.mult = 1;
  }
  const width = c.W * 0.492,
    length = c.L * 0.49,
    hLen = length * abs(cos(p.psi)) + width * abs(sin(p.psi)),
    extent = width * abs(cos(p.psi)) + length * abs(sin(p.psi));
  const divider = dividerWidth(p.s);
  const service = divider > 0 && p.x > paved + divider / 2;
  const ramp = service || (!divider && rightEdge(p.s) > paved);
  const limits = ramp && rampLimits(p, c.W / 2, c.L / 2, service);
  const left = service ? limits.left : -paved + 0.094 + extent,
    right = ramp ? limits.right : paved - (divider ? 0 : 0.094) - extent;
  if (p.x < left || p.x > right) {
    railContact(left, right, hLen, divider, service);
    if (mode !== 'drive') return;
  }
  if (service) {
    const bay = pullOff(p.s);
    serviceContact(p, bay.offset, c.W / 2, c.L / 2, bay.type === 'gas' ? gasSolids : parkingSolids);
  }
  for (const b of flow) {
    const dz = b.s - p.s,
      dx = b.x - p.x,
      w = b.type.w * 0.47, l = b.type.l * 0.48,
      band = hLen + l * abs(cos(b.psi)) + w * abs(sin(b.psi)),
      sw = extent + w * abs(cos(b.psi)) + l * abs(sin(b.psi));
    const overlap = band - abs(dz),
      gain = (p.ds - velocity(b)) * p.dir;
    if (overlap > -3 && gain > 5 && !b.fly) {
      audioMix.flyby(dx, gain, b.type.h);
      b.fly = true;
    }
    if (overlap > -0.44) {
      const clearance = abs(dx) - sw;
      if (clearance < b.close) {
        b.close = max(0, clearance);
        b.wrongWay = p.dir < 0 || (b.dir < 0 && p.x < -width);
      }
      if (clearance < 0 && overlap > 0 && touches(dx, dz, p.psi, width, length, b.psi, w, l)) {
        bump(b, dx, dz, band, sw, hLen);
        if (mode !== 'drive') return;
        p.x = clamp(p.x, left, right);
      }
    }
    if (dz * p.dir < -band - 0.35 && !b.passed) {
      b.passed = true;
      if (gain > 1) awardPass(b);
    } else if (dz * p.dir > band + 14) {
      b.passed = false;
      b.close = 999;
      b.fly = false;
      b.wrongWay = false;
    }
  }
  if (raceTime - p.bumpAt > 0.79) {
    const wrongWay = p.dir < 0 || (prefs.twoWay && flow.length && p.x < -width);
    const speedPoints = max(0, p.u * 3.6 - 100) * 0.23;
    const tow = p.draft * 38;
    run.score += (speedPoints * (wrongWay ? 3 : 1) + tow) * h * run.mult;
  }
}
