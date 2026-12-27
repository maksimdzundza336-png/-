import {
  PI, abs, sin, pow, lerp, ease, bell, range, profile, group, std,
  box, oval, sheet, pipe, panel, surface, warp, refine, batch,
} from './core.js';

// The Model 3's lenticular lamps turn over the leading edge of the hood.
// Keep the lamp positions in body coordinates so the reflection uses the same geometry.
export function teslaEnds(body, m, G, plateTexture) {
  const { c, l, top, skirt, SX, Z, deck, side } = G;
  const fascia = group(body),
    nose = group(fascia),
    tail = group(fascia),
    wing = group(fascia),
    pods = [];

  function bumper(parent, end, contour) {
    const z = end * l;
    const point = (x, y, depth = 0) => {
      const d = profile(contour, y) * ease(0.815, 0.616, abs(x));
      return [x, y, Z(z, x, y) + end * (d + depth)];
    };
    surface(parent, m.paint, 72, 40, (u, v) => {
      const t = 2 * u - 1,
        cap = deck(z, t),
        y = lerp(skirt, cap[1], v),
        x = lerp(t * SX(z, y), cap[0], ease(0.93, 1, v));
      return point(x, y);
    });
    function inset(mat, coords, depth = 0.009, bevel = 0.003) {
      const part = panel(parent, mat, coords, 0.006, bevel);
      refine(part, 0.075);
      warp(part, (x, y, d) => point(x, y, depth + d));
    }
    function strip(mat, coords, depth, radius) {
      const path = [];
      for (let i = 1; i < coords.length; i++) {
        const [x0, y0] = coords[i - 1], [x1, y1] = coords[i];
        const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 0.026);
        for (let j = 0; j < n; j++) path.push(point(lerp(x0, x1, j / n), lerp(y0, y1, j / n), depth));
      }
      path.push(point(...coords.at(-1), depth));
      pipe(parent, mat, path, radius, path.length + 6, false, 6);
    }
    return { point, inset, strip };
  }

  const front = bumper(nose, -1, [
    [skirt, 0.013], [0.194, 0.025], [0.282, -0.014], [0.421, 0.012],
    [0.505, 0.007], [0.566, 0], [top(-l), 0],
  ]);
  const rear = bumper(tail, 1, [
    [skirt, -0.069], [0.27, -0.035], [0.419, 0.003], [0.481, 0.016],
    [0.555, 0.001], [0.677, -0.014], [0.771, 0.001], [0.916, 0.012], [1, 0],
  ]);
  const symmetric = (half) => [...half, ...half.map(([x, y]) => [-x, y]).reverse()];
  const reflect = (s, coords) => coords.map(([x, y]) => [s * x, y]);

  // Shallow lower radiator opening with two recessed horizontal blades.
  front.inset(m.void, symmetric([
    [0.378, 0.321], [0.468, 0.312], [0.542, 0.217], [0.527, 0.202], [0.424, 0.19],
  ]));
  for (const y of [0.235, 0.276])
    front.strip(m.trim, [[-0.474, y], [0, y - 0.004], [0.474, y]], 0.019, 0.006);
  surface(nose, m.cf, 56, 3, (u, v) => {
    const x = (2 * u - 1) * 0.815;
    return front.point(x, 0.124 + 0.034 * v + 0.032 * ease(0.55, 0.8, abs(x)), 0.04 * sin(v * PI) + 0.014);
  });

  // Chrome hood emblem, formed to the bonnet crown.
  const mark = (coords) => {
    const badge = panel(nose, m.chrome, coords, 0.003, 0.001);
    warp(badge, (x, z, y) => {
      const p = deck(-l + 0.185 + z, x / 0.83);
      p[1] += 0.005 + y;
      return p;
    });
  };
  mark(symmetric([[0.002, -0.057], [0.011, 0.025], [0.037, 0.021], [0.043, 0.013],
    [0.055, 0.027], [0.011, 0.037], [0.001, 0.026]]));
  mark(symmetric([[0.003, 0.041], [0.036, 0.038], [0.059, 0.032], [0.062, 0.038],
    [0.035, 0.045], [0.003, 0.048]]));

  for (const s of [-1, 1]) {
    const blink = m.blinker[s < 0 ? 0 : 1];
    const mirror = (coords) => reflect(s, coords);
    front.inset(m.piano, mirror([
      [0.544, 0.187], [0.644, 0.201], [0.724, 0.362], [0.765, 0.411],
      [0.773, 0.396], [0.751, 0.218], [0.786, 0.182], [0.744, 0.167],
    ]));
    front.strip(m.trim, mirror([[0.569, 0.187], [0.687, 0.23], [0.739, 0.358]]), 0.026, 0.009);

    // Each headlight has a vertical projector face and swept-back upper lens.
    const lens = (u, v, d = 0) => {
      const t = s * (0.557 + 0.431 * u);
      const sweep = ease(0.59, 1, u);
      const z = -l + sweep * 0.297 + ease(0.28, 1, v) * (0.012 + 0.098 * sin(u * PI));
      const p = deck(z, t);
      const drop = (1 - ease(0, 0.28, v)) * (0.018 + 0.066 * sin(PI * u)) * (1 - sweep);
      p[1] += 0.006 + d - drop;
      p[2] -= 0.009 + d + drop * 0.61;
      return p;
    };
    surface(nose, m.blackGlass, 36, 12, (u, v) => lens(u, v));
    const guide = (mat, u0, u1, v, r) =>
      pipe(nose, mat, range(28, (k) => lens(lerp(u0, u1, k / 27), v, 0.006)), r, 32);
    guide(m.drl, 0.016, 0.984, 0.81, 0.009);
    guide(m.trim, 0.012, 0.988, 0, 0.005);
    guide(blink, 0.59, 0.847, 0.19, 0.007);
    for (let j = 0; j < 3; j++) {
      const p = lens(0.263 + j * 0.115, 0.122, 0.008);
      oval(nose, m.steel, ...p, 0.026, 0.021, 0.018, 12);
      oval(nose, m.beam, p[0], p[1], p[2] - 0.013, 0.021, 0.014, 0.012, 12);
    }
    pods.push(lens(0.423, 0.135, 0.073));

    // The taillight blades and outer return form a single red C around a painted inset.
    rear.inset(m.redGlass, mirror([
      [0.345, 0.927], [0.457, 0.948], [0.734, 0.951], [0.833, 0.933], [0.834, 0.815],
      [0.789, 0.761], [0.735, 0.747], [0.478, 0.769], [0.455, 0.785],
      [0.727, 0.806], [0.747, 0.867], [0.416, 0.879], [0.348, 0.901],
    ]), 0.014);
    rear.strip(m.tail, mirror([
      [0.355, 0.916], [0.46, 0.932], [0.731, 0.933], [0.792, 0.913], [0.81, 0.881],
      [0.802, 0.817], [0.774, 0.786], [0.733, 0.772], [0.49, 0.779],
    ]), 0.028, 0.011);
    rear.strip(m.brake, mirror([[0.411, 0.903], [0.626, 0.909], [0.754, 0.898]]), 0.026, 0.009);
    rear.strip(blink, mirror([[0.578, 0.889], [0.715, 0.884], [0.768, 0.873]]), 0.028, 0.006);
    const wrap = (u, v) => {
      const y = 0.933 - 0.123 * v * (1 - u) + 0.022 * u;
      const p = side(s, l - u * 0.315, y, 0.007);
      const q = rear.point(s * 0.83, y, 0.017);
      const a = 1 - pow(1 - u, 5);
      return [lerp(q[0], p[0], a), y, lerp(q[2], p[2], a)];
    };
    surface(tail, m.redGlass, 20, 4, wrap);
    pipe(tail, m.tail, range(19, (j) => wrap(j / 18, 0.16)), 0.007, 22);
    rear.strip(m.trim, mirror([[0.834, 0.716], [0.793, 0.669], [0.366, 0.521], [0.301, 0.51], [0, 0.51]]), 0.004, 0.003);
    rear.strip(m.redGlass, mirror([[0.523, 0.351], [0.747, 0.373], [0.799, 0.395]]), 0.014, 0.011);
  }

  // Widely spaced die-cut trunk lettering.
  const letters = [
    [[0, 1, 1, 1], [0.5, 0.85, 0.5, 0]],
    [[0, 1, 1, 1], [0, 0.5, 1, 0.5], [0, 0, 1, 0]],
    [[0, 1, 1, 1], [0, 1, 0, 0.5], [0, 0.5, 1, 0.5], [1, 0.5, 1, 0], [0, 0, 1, 0]],
    [[0, 1, 0, 0], [0, 0, 1, 0]],
    [[0, 1, 1, 1], [0, 0.58, 0, 0], [0, 0.58, 1, 0.58], [1, 0.58, 1, 0]],
  ];
  letters.forEach((strokes, i) => {
    const letterPoint = (x, y) => [(i - 2) * 0.118 + (x - 0.5) * 0.059, 0.877 + y * 0.039];
    for (const [x, y, a, b] of strokes)
      rear.strip(m.chrome, [letterPoint(x, y), letterPoint(a, b)], 0.01, 0.004);
  });
  // The Performance badge has a small fan of speed lines.
  rear.inset(m.piano, [[0.42, 0.705], [0.535, 0.705], [0.535, 0.668], [0.42, 0.668]]);
  for (let j = -2; j <= 2; j++)
    rear.strip(j === 0 ? m.redGlass : m.steel, [[0.425, 0.686 + 0.008 * j], [0.53, 0.686 + 0.002 * j]], 0.019, 0.0018);

  const plate = std(0xffffff, 0.38, 0.24, { map: plateTexture(c), emissive: 0x494b43, emissiveIntensity: 1.3 });
  box(tail, m.piano, ...rear.point(0, 0.654, 0.025), 0.428, 0.219, 0.032, 0.01);
  sheet(tail, plate, ...rear.point(0, 0.654, 0.043), 0.394, 0.198);
  for (const s of [-1, 1]) box(tail, m.beam, ...rear.point(0.124 * s, 0.773, 0.037), 0.064, 0.006, 0.011);

  // Raised carbon lip and ribbed diffuser, with a continuous EV undertray.
  function spoiler(u, v) {
    const t = u * 2 - 1;
    const p = deck(l - 0.119 + 0.113 * v - 0.049 * t * t, 0.896 * t);
    p[1] += (0.051 * v + 0.009 * sin(PI * v)) * (1 - pow(t, 6));
    p[2] += 0.042 * v;
    return p;
  }
  surface(wing, m.cf, 48, 7, spoiler);
  surface(wing, m.cf, 48, 2, (u, v) => {
    const p = spoiler(u, 1);
    p[1] -= (0.059 - 0.051 * pow(2 * u - 1, 6)) * v;
    p[2] -= 0.048 * v;
    return p;
  });
  surface(tail, m.piano, 64, 12, (u, v) => {
    const x = (2 * u - 1) * 0.825;
    const y = 0.126 + v * (0.141 + 0.06 * ease(0.436, 0.668, abs(x)));
    return rear.point(x, y, 0.015 + 0.014 * bell((v - 0.82) / 0.13));
  });
  for (const x of [-0.532, -0.253, 0.253, 0.532])
    box(tail, m.cf, ...rear.point(x, 0.169, 0.012), 0.023, 0.112, 0.187, 0.009).rotation.x = -0.27;
  batch(nose);
  batch(tail);
  batch(wing);
  return { pods, pipes: [], fascia, nose, tail, wing };
}
