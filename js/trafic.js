import {
  PI, abs, batch, beam, bell, box, cached, cos, cyl, ease, group, lerp, makeTex, max, min,
  oval, panel, pipe, range, sheet, sin, std, surface, textCenter, warp,
} from './core.js';

// Trafic Passenger, short wheelbase. Dimensions and axle stations come from the running gear.
export function traficBody(body, shell, m, G, plateTexture) {
  const { c, front, back, w, l, h, r } = G;
  const cabin = group(body),
    windows = group(body),
    fascia = group(body),
    nose = group(fascia),
    tail = group(fascia),
    wing = group(fascia),
    pods = [];
  const sides = [-1, 1];
  const sill = 0.226, cowl = -1.77, header = -0.876;
  const belt = (z) => 1.13 - 0.174 * ease(cowl, -l, z);
  const shoulder = w - 0.027;
  const width = (y, z) => shoulder + 0.019 * sin(PI * (y - sill) / (belt(z) - sill))
    - 0.046 * ease(0.35, sill, y) + 0.012 * bell((y - 0.935) / 0.048) * ease(belt(z), belt(z) - 0.12, y);
  // Both end caps share their boundary with the sides. The short bonnet has a
  // deeper sweep into the wings than the nearly square rear door opening.
  function endZ(s, x, y) {
    const a = abs(x) / shoulder;
    const setback = s < 0
      ? 0.061 * a ** 2 + 0.112 * a ** 8 + 0.072 * a ** 20 + 0.031 * ease(0.82, 0.96, y)
      : 0.016 * a ** 2 + 0.045 * a ** 8 + 0.11 * a ** 24 + 0.063 * ease(1.12, 1.9, y);
    return s * (l - 0.046 - setback - 0.033 * ease(0.42, sill, y));
  }
  const side = (s, z, y, d = 0) => {
    const x = width(y, z), end = z < 0 ? -1 : 1;
    const wrap = (abs(z) - 2.02) / (l - 2.02);
    return [s * (x + d), y, z + (endZ(end, x, y) - end * l) * max(0, wrap)];
  };
  const archRadius = r + 0.065;
  const arch = (z) => {
    const d = min(abs(z - front), abs(z - back));
    if (d >= archRadius + 0.018) return sill;
    if (d > archRadius) return lerp(r, sill, (d - archRadius) / 0.018);
    return r + Math.sqrt(max(0, archRadius ** 2 - d ** 2));
  };
  // Sample the arches by angle to keep a near-vertical tangent at the spring line.
  const cut = (z) => [z - archRadius - 0.018, ...range(27, (i) => z - archRadius * cos(PI * i / 26)), z + archRadius + 0.018];
  const stations = [-l, -2.46, -2.37, -2.26, -2.13, ...cut(front), -0.86, -0.35, 0, 0.54, 0.81,
    ...cut(back), 2.06, 2.17, 2.27, 2.36, 2.43, 2.49, l];
  box(shell, m.rubber, 0, 0.31, 0, 1.372, 0.217, 4.7, 0.065);
  box(shell, m.seat, 0, 0.47, 0.29, 1.75, 0.103, 3.94, 0.047);
  for (const s of sides) {
    surface(shell, m.paint, stations.length - 1, 15, (u, v, i) => {
      const z = stations[i];
      return side(s, z, lerp(arch(z), belt(z), v));
    });
    for (const z of [front, back]) {
      const path = cut(z);
      surface(shell, m.rubber, path.length - 1, 1, (u, v, i) => side(s, path[i], arch(path[i]), -v * 0.285));
      surface(shell, m.paint, path.length - 1, 3, (u, v, i) => {
        const dz = path[i] - z;
        return side(s, z + dz * (1 + v * 0.096), arch(path[i]) + 0.04 * v * max(0, 1 - (dz / archRadius) ** 2),
          0.014 * (1 - v * v));
      });
      pipe(shell, m.trim, path.map((q) => side(s, q, arch(q), 0.01)), 0.009, 32);
      cyl(shell, m.void, s * 0.693, r + 0.074, z, archRadius - 0.026, 0.033, 'x', 30);
    }
    const seam = (points, mt = m.trim, size = 0.004) =>
      pipe(shell, mt, points.map(([z, y]) => side(s, z, y, 0.003)), size);
    seam([[-1.446, 1.13], [-1.393, 0.963], [-1.34, 0.797], [-1.279, 0.736]]);
    for (const z of [-0.17, -0.074, 1.105]) {
      seam([[z, 1.13], [z, 0.948], [z, 0.727], [z, 0.493], [z, 0.355], [z - 0.016, 0.28]]);
    }
    seam([[-1.07, 0.282], [-0.17, 0.28], [1.11, 0.28]]);
    box(shell, m.rubber, s * 0.937, 0.237, 0.033, 0.057, 0.072, 2.208, 0.021);
    // Protective rubbing strips, recessed pulls and the exposed sliding door rail.
    for (const [a, b] of [[-1.085, -0.179], [-0.067, 1.098], [2.019, 2.337]]) {
      box(shell, m.trim, s * 0.96, 0.409, (a + b) / 2, 0.035, 0.128, b - a, 0.016);
    }
    box(shell, m.trim, s * 0.969, 1.005, 1.687, 0.028, 0.063, 1.148, 0.013);
    box(shell, m.void, s * 0.984, 1.002, 1.682, 0.006, 0.018, 1.105);
    for (const z of [-0.313, 0.06]) {
      oval(shell, m.trim, ...side(s, z, 0.965, 0.002), 0.014, 0.044, 0.099, 14);
      box(shell, m.paint, s * 0.99, 0.97, z, 0.042, 0.035, 0.176, 0.016);
    }
    box(shell, m.seat, s * 0.879, 0.803, 0.38, 0.11, 0.644, 3.936, 0.041);
  }

  const glassSide = (s, z, v, d = 0) => [
    s * (lerp(shoulder, 0.841, v) + 0.02 * sin(PI * v) + d), lerp(1.13, h - 0.128, v), z,
  ];
  const pillar = (v) => lerp(cowl, header, v) - 0.043 * sin(PI * v);
  const wind = (u, v) => {
    const [x, y, z] = glassSide(u, pillar(v), v);
    return [x, y + (1 - u * u) * lerp(0.025, 0.055, v), z - (1 - u * u) * lerp(0.115, 0.099, v)];
  };
  const hood = (u, v) => {
    const z = lerp(-l, cowl, v);
    const x = u * shoulder;
    const y = belt(z) + (1 - u * u) * 0.025 * v + 0.014 * bell((abs(u) - 0.687) / 0.077) * sin(PI * v);
    const wrap = max(0, (-z - 2.02) / (l - 2.02));
    return [x, y, z + (endZ(-1, x, y) + l) * wrap + (wind(u, 0)[2] - cowl) * v];
  };
  surface(shell, m.paint, 42, 12, (u, v) => hood(2 * u - 1, v));
  for (const s of sides) {
    pipe(shell, m.trim, range(15, (i) => hood(s * (0.582 + i * 0.014), i / 14)), 0.003);
  }
  surface(windows, m.glass, 26, 10, (u, v) => wind(1 - 2 * u, v));
  for (const v of [0, 1]) {
    surface(cabin, m.piano, 26, 1, (u, t) => {
      const [x, y, z] = wind(2 * u - 1, lerp(v, 1 - v, t * (v ? 0.043 : 0.078)));
      return [x, y + 0.002, z - 0.002];
    });
    pipe(cabin, m.trim, range(23, (i) => wind(i / 11 - 1, v)), 0.012);
  }
  for (const x of [-0.842, -0.035]) {
    pipe(cabin, m.rubber, range(8, (i) => {
      const [a, b, z] = wind(x + 0.102 * i, 0.07 + i * 0.004);
      return [a, b + 0.009, z - 0.015];
    }), 0.01);
    beam(cabin, m.trim, wind(x + 0.645, 0.025), wind(x + 0.344, 0.094), 0.012);
  }
  for (const s of sides) {
    const edge = (v) => glassSide(s, pillar(v), v);
    pipe(cabin, m.paint, range(12, (i) => edge(i / 11)), 0.041, 15, false, 8);
    // Broad black frit and flush B/C pillars form a continuous band of glazing.
    const strip = (parent, material, start, stop, low, high, d) =>
      surface(parent, material, 5, 10, (u, t) => {
        const v = lerp(low, high, t);
        return glassSide(s, lerp(start(v), stop(v), s > 0 ? 1 - u : u), v, d);
      });
    const first = (v) => pillar(v) + 0.069;
    const last = () => 2.245;
    strip(cabin, m.piano, pillar, first, 0, 1, 0);
    for (const [start, end] of [[first, -0.247], [() => -0.003, 1.046], [() => 1.153, 2.175]]) {
      const stop = () => end;
      strip(windows, m.glass, start, stop, 0.058, 0.931, 0);
      strip(cabin, m.piano, start, stop, 0, 0.058, 0);
      strip(cabin, m.piano, start, stop, 0.931, 1, 0);
      for (const limit of [start, stop]) {
        pipe(cabin, m.rubber, range(10, (i) => glassSide(s, limit(i / 9), i / 9)), 0.009);
      }
    }
    for (const [a, b] of [[-0.247, -0.003], [1.046, 1.153], [2.175, 2.245]]) {
      strip(cabin, m.piano, () => a, () => b, 0, 1, 0);
    }
    for (const z of [-0.17, -0.074, 0.457, 1.105]) {
      pipe(cabin, m.trim, range(10, (i) => glassSide(s, z, i / 9, 0.004)), z === 0.457 ? 0.015 : 0.006);
    }
    for (const v of [0, 1]) pipe(cabin, m.trim, [edge(v), glassSide(s, last(), v)], 0.012);
    strip(cabin, m.paint, last, (v) => endZ(1, ...glassSide(s, 0, v)), 0, 1, 0);
    const mirror = group(cabin, s * 1.074, 1.303, -1.297);
    beam(mirror, m.trim, [-s * 0.154, -0.141, -0.038], [0, -0.077, 0], 0.067, 0.083);
    mirror.rotation.y = -s * 0.209;
    box(mirror, m.rubber, 0, 0, 0, 0.204, 0.297, 0.119, 0.055, 2);
    box(mirror, m.paint, 0, 0.031, -0.042, 0.201, 0.221, 0.095, 0.046, 2);
    box(mirror, m.chrome, 0, 0, 0.056, 0.175, 0.264, 0.014, 0.007);
    box(mirror, m.trim, 0, -0.062, 0.064, 0.172, 0.008, 0.005);
    box(mirror, m.blinker[s > 0 ? 1 : 0], 0, -0.073, -0.081, 0.172, 0.018, 0.02, 0.008);
  }

  const rear = (u, v) => {
    const [x, y] = glassSide(u, 0, v);
    return [x, y, endZ(1, x, y)];
  };
  function roof(u, v) {
    const start = wind(u, 1), end = rear(u, 1);
    const lift = ease(0, 0.1, v) * ease(1, 0.94, v);
    return [start[0], lerp(lerp(start[1], end[1], v), h - 0.022 * u ** 2 - 0.106 * u ** 14, lift),
      lerp(start[2], end[2], v)];
  }
  surface(cabin, m.paint, 36, 36, (u, v) => roof(u * 2 - 1, v));
  for (const u of [-0.88, -0.63, -0.36, -0.12, 0.12, 0.36, 0.63, 0.88]) {
    pipe(cabin, abs(u) > 0.8 ? m.rubber : m.paint, range(24, (i) => roof(u, 0.103 + i * 0.035)),
      abs(u) > 0.8 ? 0.009 : 0.014);
  }
  // Stamped end panels and moulded bumper returns.
  for (const s of sides) {
    const part = s < 0 ? nose : tail;
    const cap = (u, y, d) => {
      const x = u * width(y, s * l);
      return [x, y, endZ(s, x, y) + s * d];
    };
    surface(part, m.paint, 48, 14, (u, v) => cap(2 * u - 1, lerp(sill, belt(s * l), v), 0));
    surface(part, m.rubber, 48, 4, (u, v) => cap(2 * u - 1, lerp(sill, s < 0 ? 0.358 : 0.477, v), 0.037));
    for (const t of sides) {
      box(part, m.trim, t * 0.931, 0.285, s * 2.166, 0.07, 0.115, 0.31, 0.031);
    }
    const x = s < 0 ? 0 : -0.364, y = s < 0 ? 0.503 : 0.787;
    const z = endZ(s, x, y) + s * 0.049;
    box(part, m.trim, x, y, z - s * 0.021, 0.418, 0.218, 0.044, 0.014);
    sheet(part, std(0xffffff, 0.29, 0.3, { map: plateTexture(c, s > 0) }), x, y, z + s * 0.002,
      0.396, 0.198, s > 0 ? 0 : PI);
  }

  // Contour the grille and lighting blades around the front corners.
  function insert(mt, points, depth) {
    warp(panel(nose, mt, points, 0.005, 0.002), (x, y, z) => [x, y, endZ(-1, x, y) + z - depth]);
  }
  const line = (mt, pts, d, radius) => pipe(nose, mt, pts.map(([x, y]) => [x, y, endZ(-1, x, y) - d]), radius);
  for (const [mt, base, top, lower, upper] of [[m.piano, 0.596, 0.95, 0.496, 0.616], [m.void, 0.351, 0.472, 0.61, 0.531]]) {
    surface(nose, mt, 22, 10, (u, v) => {
      const x = (2 * u - 1) * lerp(lower, upper, v), y = lerp(base, top, v);
      return [x, y, endZ(-1, x, y) - 0.014];
    });
  }
  for (let i = 0; i < 4; i++) {
    const y = 0.657 + i * 0.079;
    line(m.steel, range(13, (k) => [(k / 6 - 1) * (0.512 + 0.025 * i), y + 0.024 * ((k - 6) / 6) ** 2]), 0.023, 0.009);
  }
  for (const s of sides) {
    const lamp = [[0.55, 0.87], [0.586, 0.951], [0.786, 0.968], [0.916, 0.956], [0.927, 0.832],
      [0.872, 0.769], [0.64, 0.782], [0.585, 0.814]];
    insert(m.blackGlass, lamp.map(([x, y]) => [x * s, y]), 0.015);
    const light = (mt, points, r) => line(mt, points.map(([x, y]) => [x * s, y]), 0.029, r);
    light(m.drl, [[0.579, 0.927], [0.705, 0.944], [0.865, 0.938], [0.904, 0.919],
      [0.909, 0.861], [0.881, 0.807], [0.812, 0.793]], 0.012);
    light(m.blinker[s > 0 ? 1 : 0], [[0.63, 0.808], [0.722, 0.805], [0.787, 0.8]], 0.009);
    light(m.chrome, [[0.09, 0.695], [0.426, 0.686], [0.497, 0.71], [0.552, 0.837], [0.581, 0.927]], 0.012);
    for (const x of [0.667, 0.787]) {
      const point = [s * x, 0.873, endZ(-1, x, 0.873) - 0.029];
      const lens = group(nose, ...point);
      lens.rotation.y = -s * (x < 0.7 ? 0.16 : 0.35);
      box(lens, m.chrome, 0, 0, 0, 0.102, 0.077, 0.024, 0.012);
      box(lens, m.beam, 0, 0, -0.013, 0.081, 0.051, 0.016, 0.008);
      if (x < 0.7) pods.push([point[0], point[1], point[2] - 0.044]);
    }
    const fog = group(nose, s * 0.754, 0.454, endZ(-1, 0.754, 0.454) - 0.016);
    fog.rotation.y = -s * 0.314;
    box(fog, m.trim, 0, 0, 0, 0.233, 0.144, 0.064, 0.032);
    cyl(fog, m.chrome, 0, 0, -0.035, 0.047, 0.016, 'z');
    cyl(fog, m.blackGlass, 0, 0, -0.045, 0.038, 0.009, 'z');
    const mirrorX = (v) => s * v;
    surface(windows, m.glass, 12, 10, (u, v) => rear(mirrorX(0.035 + 0.789 * (s > 0 ? u : 1 - u)), 0.054 + 0.85 * v));
    for (const [a, b] of [[0, 0.035], [0.824, 1]]) {
      surface(tail, m.paint, 9, 10, (u, v) => rear(mirrorX(lerp(a, b, u)), v));
    }
    for (const [a, b] of [[0, 0.054], [0.904, 1]]) {
      surface(tail, m.paint, 12, 2, (u, v) => rear(mirrorX(lerp(0.035, 0.824, u)), lerp(a, b, v)));
    }
    for (const u of [0.035, 0.824]) pipe(tail, m.piano, range(12, (i) => rear(mirrorX(u), 0.054 + 0.85 * i / 11)), 0.017);
    for (const v of [0.054, 0.904]) pipe(tail, m.piano, range(13, (i) => rear(mirrorX(0.035 + 0.789 * i / 12), v)), 0.017);
    const lampX = s * 0.847;
    const cluster = group(tail, lampX, 1.103, 2.434);
    cluster.rotation.y = s * 0.18;
    cluster.rotation.x = -0.062;
    box(cluster, m.trim, 0, 0, -0.015, 0.153, 0.655, 0.074, 0.037);
    box(cluster, m.redGlass, 0, 0, 0.005, 0.137, 0.641, 0.049, 0.024);
    box(cluster, m.tail, 0.042 * s, 0.087, 0.032, 0.022, 0.412, 0.011);
    for (const y of [-0.104, 0.287, 0.224]) box(cluster, m.tail, 0, y, 0.032, 0.103, 0.023, 0.012);
    box(cluster, m.brake, -s * 0.013, 0.111, 0.032, 0.066, 0.159, 0.012);
    box(cluster, m.blinker[s > 0 ? 1 : 0], 0, -0.039, 0.031, 0.098, 0.053, 0.012);
    box(cluster, m.steel, 0, -0.157, 0.031, 0.097, 0.049, 0.012);
    box(tail, m.redGlass, s * 0.716, 0.376, 2.509, 0.151, 0.039, 0.019, 0.009);
    for (const y of [0.618, 1.588]) box(tail, m.paint, s * 0.824, y, endZ(1, 0.824, y), 0.124, 0.059, 0.051, 0.016);
  }
  pipe(tail, m.trim, range(19, (i) => {
    const y = lerp(0.471, h - 0.128, i / 18);
    return [0, y, endZ(1, 0, y)];
  }), 0.006);
  box(tail, m.trim, -0.354, 0.936, 2.509, 0.491, 0.057, 0.04, 0.018);
  box(tail, m.rubber, 0.113, 0.979, 2.502, 0.142, 0.063, 0.043, 0.014);
  box(tail, m.redGlass, -0.352, 1.823, 2.437, 0.351, 0.035, 0.036, 0.014);
  box(tail, m.brake, -0.352, 1.823, 2.456, 0.319, 0.021, 0.008);
  const badge = cached('trafic-lettering', () => makeTex(512, 96, (ctx) => {
    textCenter(ctx, 'T R A F I C', 256, 48, 78, 'Barlow', '#f1f3f6', 700);
  }));
  sheet(tail, std(0xffffff, 0.23, 0.54, { map: badge, alphaTest: 0.4 }), 0.524, 0.846, 2.497, 0.339, 0.064);
  // Bevels catch the environment along both edges of the open rhombus.
  for (const s of sides) {
    const scale = s < 0 ? 1 : 0.58;
    const logo = group(s < 0 ? nose : tail, s < 0 ? 0 : -0.132, s < 0 ? 0.808 : 1.046, s < 0 ? -2.529 : 2.509);
    logo.scale.setScalar(scale);
    for (const [radius, mat, d] of [[1, m.chrome, 0], [0.68, m.piano, 0.009], [0.53, m.chrome, 0.015], [0.41, m.piano, 0.02]]) {
      panel(logo, mat, [[0, 0.145 * radius], [0.109 * radius, 0], [0, -0.145 * radius], [-0.109 * radius, 0]],
        0.01, 0.004).position.z = s * d;
    }
  }

  for (const part of [shell, cabin, windows, nose, tail]) batch(part);
  return { cabin, windows, pods, pipes: [], fascia, nose, tail, wing };
}
