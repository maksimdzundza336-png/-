import { t } from './i18n.js';
import { weather } from './weather.js';
import {
  D2R,
  PI,
  T,
  TAU,
  V,
  abs,
  batch,
  beam,
  bell,
  box,
  cached,
  clamp,
  cos,
  cyl,
  ease,
  floor,
  group,
  hoop,
  lerp,
  lit,
  makeTex,
  max,
  mod,
  oval,
  panel,
  pipe,
  profile,
  randomSeed,
  range,
  round,
  sheet,
  sin,
  sqr,
  std,
  surface,
  textCenter,
} from './core.js';
import { carbon, guardCarLighting } from './cars.js';
import { prefs, config, routes, tcModes } from './career.js';
import { routeAt } from './road.js';
import { hasTouch } from './ui.js';
import {
  model,
  car,
  run,
  cam,
  raceTime,
  visibleView,
  scene,
  renderer,
  film,
  halfFloat,
  interior,
  frame,
} from './main.js';

/* ── COCKPIT ── */
// Driver's cell. All parts share the eye transform but keep their real depth, so
// column, vanes, glass and wiper arms remain properly occluded as the rack turns.
function trimTex() {
  return cached('trim', () =>
    makeTex(
      256,
      256,
      (c, w, h) => {
        const nn = randomSeed(572),
          img = c.createImageData(w, h);
        for (let i = 0; i < w * h; i++) {
          const a = 154 + nn() * 90;
          img.data.set([a * 0.946, a * 0.97, a, 255], 4 * i);
        }
        c.putImageData(img, 0, 0);
        c.fillStyle = '#303538';
        for (let i = 0; i < 16; i++)
          for (let j = 0; j < 16; j++) {
            c.beginPath();
            c.arc(i * 16 + (j % 2) * 8, 8 + j * 16, 2.5, 0, TAU);
            c.fill();
          }
      },
      true,
      true,
    ),
  );
}
function dialTexture(w, h) {
  const t = makeTex(w, h, (c) => {
    c.fillStyle = '#030406';
    c.fillRect(0, 0, w, h);
  });
  t.generateMipmaps = false;
  t.minFilter = T.LinearFilter;
  t.anisotropy = 1;
  return t;
}
export function dialLine(ctx, from, to, color, width) {
  ctx.beginPath();
  ctx.moveTo(...from);
  ctx.lineTo(...to);
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.stroke();
}
function drawInstruments(tex) {
  const ctx = tex.image.getContext('2d'),
    p = car,
    c = config(),
    n = p.rpm / c.limit;
  const w = tex.image.width,
    h = tex.image.height;
  ctx.fillStyle = '#04070b';
  ctx.fillRect(0, 0, w, h);
  const warm = '#ffd044',
    white = '#edf8ff',
    red = '#ff3e20',
    dim = '#99b2c4',
    dial = '#506278';
  const grad = ctx.createLinearGradient(0, 10, 0, 185);
  grad.addColorStop(0, '#122438');
  grad.addColorStop(1, '#020405');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, 185);
  const maxR = Math.ceil(c.limit / 1000);
  for (let i = 0; i <= maxR * 8; i++) {
    const a = i / (maxR * 8),
      x = 142 + a * 612,
      y = 78 + sqr(a - 0.514) * 224,
      hot = a > c.red / maxR / 1000;
    const on = i * 125 < p.rpm;
    if (i % 8 === 0) textCenter(ctx, i / 8, x, y - 23, 31, 'Meter', hot ? red : white);
    ctx.fillStyle = hot ? (on ? '#ff5739' : '#951e18') : on ? (i / (maxR * 8) > 0.73 ? warm : '#e3f6ff') : dial;
    ctx.fillRect(x - 3.8, y, 7.6, i % 8 ? 23 : 32);
  }
  ctx.beginPath();
  ctx.moveTo(100, 160);
  ctx.quadraticCurveTo(447, 85, 797, 160);
  ctx.lineWidth = 3;
  ctx.strokeStyle = dial;
  ctx.stroke();
  const at = clamp(p.rpm / (maxR * 1000)),
    k = 142 + 612 * at,
    y = 78 + sqr(at - 0.514) * 224;
  dialLine(ctx, [k, y + 1], [k - 9 * (0.5 - at), y + 49], red, 7);
  textCenter(ctx, p.gear < 0 ? 'R' : p.gear + 1, 343, 206, 117, 'Barlow', n > 0.948 ? red : warm);
  textCenter(ctx, p.gear < 0 ? '' : prefs.manual ? 'M' : 'D', 269, 221, 36, 'Meter', dim);
  textCenter(ctx, round(p.u * 3.6), 548, 202, 122, 'Meter', white);
  textCenter(ctx, t('KM/H'), 686, 226, 26, 'Meter', dim);
  textCenter(ctx, round(p.rpm) + '  ' + t('RPM'), 441, 274, 29, 'Meter', white);
  textCenter(ctx, c.boost ? p.boost.toFixed(1) + ' ' + t('BAR') : t('OIL') + '  94°', 188, 189, 26, 'Meter', dim);
  for (let i = 0; i < 10; i++) {
    ctx.fillStyle = i / 10 < (c.boost ? p.spool : p.throttle) ? '#84cfff' : '#2d3c4e';
    ctx.fillRect(145 + 10 * i, 214, 8, 12);
  }
  textCenter(
    ctx,
    p.tc ? 'TC' : t(tcModes[prefs.tc]).toUpperCase(),
    760,
    163,
    25,
    'Meter',
    p.tc || prefs.tc === 2 ? warm : dim,
  );
  if (p.hi) textCenter(ctx, t('BEAM'), 767, 200, 22, 'Meter', '#43aaff');
  if (p.abs) textCenter(ctx, 'ABS', 762, 242, 29, 'Meter', warm);
  if (p.blink && mod(raceTime * 1.8, 1) < 0.48)
    for (let s of [-1, 1]) {
      const k = 448 + s * 373;
      dialLine(ctx, [k - 17 * s, 126], [k + 9 * s, 126], '#ffb11f', 12);
      for (let j of [-1, 1]) dialLine(ctx, [k, 111 + 15 * (1 + j)], [k + s * 17, 126], '#ffb11f', 8);
    }
  tex.needsUpdate = true;
}
function navTexBase() {
  return makeTex(
    700,
    306,
    (c, w, h) => {
      c.fillStyle = '#101825';
      c.fillRect(0, 0, w, h);
      c.save();
      c.translate(280, 128);
      c.rotate(-0.43);
      const rand = randomSeed(144);
      for (let j = -5; j < 6; j++) {
        for (let i = -6; i < 8; i++) {
          c.fillStyle = rand() > 0.81 ? '#1b3436' : '#202b3a';
          c.fillRect(i * 90, j * 36, 85, 32);
        }
      }
      for (let a of [0, 1, 2]) {
        const x = a * 258 - 80;
        dialLine(c, [x, -400], [x + 51, 540], '#344059', 7);
        dialLine(c, [-530, x - 50], [720, x + 45], '#3a4553', 6);
      }
      c.lineCap = 'round';
      c.beginPath();
      c.moveTo(343, 425);
      c.lineTo(220, 71);
      c.lineTo(253, 10);
      c.lineTo(216, -19);
      c.lineTo(155, -35);
      c.lineTo(137, -376);
      c.strokeStyle = ['#0c314e', '#12352b', '#0c314e'][prefs.map];
      c.lineWidth = 200;
      c.stroke();
      c.restore();
      const places = [
        ['TOKYO', 'TOKYO BAY', 'SHIBAURA'],
        ['INGOLSTADT', 'BAYERN', 'MÜNCHEN'],
        ['BIG SUR', 'PACIFIC', 'CARMEL'],
      ][prefs.map];
      for (let [x, y, title] of [
        [144, 115, places[0]],
        [529, 164, places[1]],
        [80, 264, places[2]],
      ]) {
        textCenter(c, title, x, y, 18, 'Inter', '#95a7bd');
      }
      c.lineWidth = 6;
      c.strokeStyle = '#566787';
      c.beginPath();
      c.moveTo(163, 306);
      c.lineTo(176, 214);
      c.lineTo(135, 161);
      c.lineTo(135, 92);
      c.lineTo(281, 42);
      c.stroke();
    },
    true,
    false,
  );
}
function drawNavigation(texture, base) {
  const a = texture.image.getContext('2d');
  a.drawImage(base.image, 0, 0);
  const center = car.path,
    route = [];
  for (let s = -270; s < 810; s += 15) {
    const r = routeAt(car.s + s);
    const x = 291 + (r.x - center.x) * 1.41,
      y = 195 - s * 0.4;
    route.push([x, y]);
  }
  a.lineJoin = 'round';
  for (let [color, w] of [
    ['#101728', 19],
    ['#399ce9', 10],
    ['#8edbff', 4],
  ]) {
    a.strokeStyle = color;
    a.lineWidth = w;
    a.beginPath();
    for (const [x, y] of route) a.lineTo(x, y);
    a.stroke();
  }
  a.fillStyle = '#ffd027';
  a.save();
  a.translate(291, 195);
  a.rotate(center.heading * 1.58);
  a.beginPath();
  a.moveTo(0, -25);
  a.lineTo(19, 22);
  a.lineTo(0, 11);
  a.lineTo(-19, 22);
  a.closePath();
  a.fill();
  a.restore();
  a.fillStyle = 'rgba(5,13,22,.9)';
  a.fillRect(0, 0, 700, 49);
  a.fillRect(499, 59, 190, 60);
  a.fillStyle = '#157c57';
  a.fillRect(12, 7, 53, 35);
  textCenter(a, ['B', 'A9', '1'][prefs.map], 39, 25, 29, 'Barlow');
  textCenter(a, routes[prefs.map].toUpperCase(), 247, 26, 23, 'Inter', '#e5f0ff');
  const sec = floor(raceTime);
  textCenter(
    a,
    String((weather[prefs.weather].hour + floor(sec / 3600)) % 24).padStart(2, '0') +
      ':' +
      String(floor(sec / 60) % 60).padStart(2, '0'),
    640,
    25,
    30,
    'Meter',
  );
  textCenter(a, (run.dist / 1000).toFixed(2) + ' ' + t('km').toUpperCase(), 594, 91, 34, 'Meter', '#f1f7fe');
  texture.needsUpdate = true;
}
// The centre display stays readable when the seat moves across the car.
function electricDash(root, m) {
  const dash = group(root), tablet = group(dash, 0, -0.203, -0.705);
  box(dash, m.leather, 0, -0.37, -0.97, 2.68, 0.432, 0.42, 0.052, 3);
  box(dash, m.shadow, 0, -0.217, -0.758, 2.68, 0.037, 0.014);
  box(dash, m.stitch, 0, -0.258, -0.758, 2.68, 0.046, 0.018);
  box(dash, lit(0x74c7ff, 1.32), 0, -0.233, -0.746, 2.68, 0.002, 0.004);
  box(tablet, m.steel, 0, 0, 0, 0.405, 0.242, 0.016, 0.008);
  box(tablet, m.shadow, 0, 0, 0.005, 0.403, 0.24, 0.014, 0.007);
  const screen = dialTexture(800, 465);
  sheet(tablet, lit(0xffffff, 1.25, { map: screen }), 0, 0, 0.013, 0.386, 0.224);
  return { dash, tablet, screen };
}
function drawTablet(screen, nav) {
  const { brand, short } = config();
  const ctx = screen.image.getContext('2d');
  ctx.fillStyle = '#101721';
  ctx.fillRect(0, 0, 800, 465);
  ctx.drawImage(nav.image, 245, 0, 555, 385);
  textCenter(ctx, brand.toUpperCase().split('').join(' '), 122, 47, 24, 'Inter', '#9fb4ca');
  textCenter(ctx, round(car.u * 3.6), 122, 151, 110, 'Inter', '#f7fbff');
  textCenter(ctx, t('KM/H'), 122, 224, 23, 'Inter', '#b9cada');
  textCenter(ctx, car.gear < 0 ? 'R' : 'D', 122, 309, 58, 'Inter', '#71c5ff');
  const regen = car.throttle < 0.02 && car.u > 1;
  ctx.fillStyle = '#253444';
  ctx.fillRect(0, 385, 800, 8);
  ctx.fillStyle = regen ? '#6ee1ba' : '#6fbfff';
  ctx.fillRect(245, 385, regen ? -225 * ease(1, 20, car.u) : 555 * car.throttle, 8);
  textCenter(ctx, short.toUpperCase(), 122, 429, 24, 'Inter', '#d1deeb');
  textCenter(ctx, t(regen ? 'REGEN' : 'DUAL MOTOR'), 517, 429, 24, 'Inter', regen ? '#6ee1ba' : '#adc7e4');
  screen.needsUpdate = true;
}
function makeColumn(parent, m) {
  const wheel = group(parent);
  // Anatomical palm grips, flattened bottom, punched suede and locator stripe.
  function rim(t, a, inner = 0) {
    const s = cos(t),
      v = sin(t),
      grip = bell((v - 0.33) * 5),
      r = 0.179 + cos(a) * (0.0179 + 0.0067 * grip) - inner;
    return [r * s, max(-0.151, v * 0.179) + v * (r - 0.179), sin(a) * (0.0193 + 0.00119 * grip)];
  }
  surface(
    wheel,
    m.suede,
    108,
    15,
    (u, v) => rim(TAU * u, TAU * v),
    (u, v) => [u * 14, v * 1.6],
  );
  surface(wheel, m.strip, 4, 15, (u, v) => rim(PI * 0.5 + (u - 0.5) * 0.083, TAU * v, -0.00073));
  for (let i = 0; i < 107; i++) {
    const t = (i / 107) * TAU;
    beam(wheel, m.stitch, rim(t, 2.02, -0.0017), rim(t + 0.035, 2.02, -0.0017), 0.00126, 0.00126);
  }
  for (let s of [-1, 1]) {
    const spoke = group(wheel);
    spoke.scale.x = s;
    oval(spoke, m.leather, 0.153, 0.062, 0.001, 0.021, 0.034, 0.02);
    panel(
      spoke,
      m.steel,
      [
        [0.033, 0.017],
        [0.132, 0.024],
        [0.166, 0.015],
        [0.154, -0.027],
        [0.106, -0.04],
        [0.043, -0.062],
      ],
      0.019,
      0.003,
    );
    const sw = panel(
      spoke,
      m.black,
      [
        [0.048, 0.017],
        [0.13, 0.02],
        [0.158, 0.01],
        [0.151, -0.021],
        [0.099, -0.032],
        [0.042, -0.054],
      ],
      0.019,
      0.002,
    );
    sw.position.z = 0.0061;
    cyl(spoke, m.red, 0.12, 0.043, -0.006, 0.012, 0.016, 'z');
    cyl(spoke, m.black, 0.12, 0.043, 0.003, 0.006, 0.003, 'z');
    for (let i = 0; i < 3; i++) {
      const x = 0.088 + 0.022 * i;
      box(spoke, m.leather, x, 0, 0.018, 0.02, 0.023, 0.006, 0.002);
      if (i !== 1) {
        for (let j of [-1, 1]) beam(spoke, m.white, [x + j * 0.003, 0.002, 0.021], [x, -0.003, 0.021], 0.0016, 0.0016);
      } else {
        cyl(spoke, m.steel, x, -0.001, 0.022, 0.0075, 0.018, 'x', 14);
        for (let j = -1; j <= 1; j++) box(spoke, m.black, x + 0.004 * j, -0.001, 0.028, 0.001, 0.01, 0.001);
      }
    }
    const blade = panel(
      spoke,
      m.steel,
      [
        [0.093, 0.018],
        [0.093, 0.055],
        [0.115, 0.107],
        [0.13, 0.104],
        [0.15, 0.023],
        [0.138, -0.05],
        [0.115, -0.059],
      ],
      0.006,
      0.003,
    );
    blade.scale.y = 0.87;
    blade.position.z = -0.044;
    box(spoke, m.white, 0.118, 0.071, -0.039, 0.011, 0.0019, 0.002);
    if (s > 0) box(spoke, m.white, 0.118, 0.071, -0.039, 0.002, 0.011, 0.002);
  }
  panel(
    wheel,
    m.steel,
    [
      [-0.022, -0.15],
      [-0.04, -0.043],
      [0.04, -0.043],
      [0.022, -0.15],
    ],
    0.016,
    0.005,
  );
  const carbonSpoke = panel(
    wheel,
    m.carbon,
    [
      [-0.015, -0.142],
      [-0.031, -0.043],
      [0.031, -0.043],
      [0.015, -0.142],
    ],
    0.016,
    0.002,
  );
  carbonSpoke.position.z = 0.006;
  cyl(wheel, m.steel, 0, -0.008, 0.006, 0.077, 0.031, 'z', 52, 0.071);
  cyl(wheel, m.leather, 0, -0.008, 0.022, 0.071, 0.043, 'z', 56, 0.068);
  hoop(wheel, m.seam, 0, -0.008, 0.044, 0.066, 0.00088, 'z', 56);
  cyl(wheel, m.steel, 0, -0.008, 0.046, 0.028, 0.004, 'z', 38);
  cyl(wheel, m.black, 0, -0.008, 0.0485, 0.025, 0.003, 'z', 38);
  for (const side of [-1, 1])
    box(wheel, m.strip, side * 0.008, -0.008, 0.05066, 0.0058, 0.028, 0.001).rotation.z = -0.6 * side;
  batch(wheel);
  return wheel;
}
export function makeInterior() {
  const root = group(scene),
    fixed = group(root);
  const cloth = trimTex();
  cloth.repeat.set(1.35, 1.35);
  const m = {
    black: std(0x090a0e, 0.47, 0.13, { envMapIntensity: 0.146 }),
    shadow: lit(0x030406),
    leather: std(0x191b20, 0.84, 0.026, { bumpMap: cloth, bumpScale: 0.00021, envMapIntensity: 0.32 }),
    suede: std(0x31343b, 0.886, 0.066, { map: cloth, bumpMap: cloth, bumpScale: 0.00037, envMapIntensity: 0.28 }),
    steel: std(0x8c939b, 0.31, 0.887, { envMapIntensity: 0.78 }),
    carbon: std(0x949eae, 0.43, 0.36, { map: carbon(), envMapIntensity: 0.5 }),
    white: lit(0xc6d7e2, 0.74),
    seam: std(0x101318, 0.52, 0.35),
    red: std(0x980900, 0.44, 0.59),
    strip: std(0xf6b62d, 0.32, 0.26, { emissive: 0x704610 }),
    stitch: std(0x947e59, 0.8, 0.05),
    stripLED: lit(0xe68843, 1.37),
  };
  const cabin = group(fixed);
  const dashProfile = [
    [-1.15, -0.157],
    [-0.86, -0.158],
    [-0.819, -0.179],
    [-0.794, -0.247],
    [-0.708, -0.347],
    [-0.627, -0.586],
  ];
  surface(
    cabin,
    m.leather,
    45,
    22,
    (u, v) => {
      const x = (u - 0.5) * 2.55,
        z = -1.15 + v * 0.619;
      return [x, profile(dashProfile, z) - 0.046 * abs(x), z + 0.052 * x * x];
    },
    (u, v) => [u * 7, v * 4],
  );
  box(cabin, m.black, 0, -0.489, -0.861, 1.89, 0.32, 0.316, 0.023);
  for (let s of [-1, 1]) {
    const side = group(cabin);
    side.scale.x = s;
    box(side, m.leather, 0.887, -0.383, -0.763, 0.464, 0.299, 0.413, 0.082, 3);
    box(side, m.black, 0.843, -0.374, -0.633, 0.315, 0.12, 0.293, 0.024);
    for (let k = 0; k < 3; k++) {
      const z = -0.595 + k * 0.018;
      pipe(
        side,
        [m.steel, m.black, m.stripLED][k],
        [
          [0.244, -0.266, z],
          [0.53, -0.259, z + 0.016],
          [0.73, -0.259, z + 0.109],
          [0.88, -0.26, z + 0.218],
        ],
        k === 2 ? 0.00152 : 0.0086,
        21,
      );
    }
    for (let k = 0; k < 11; k++) box(side, m.seam, 0.567, -0.279 - 0.006 * k, -0.546, 0.598, 0.003, 0.066, 0.001);
    for (let k = 0; k < 4; k++) box(side, m.steel, 0.322 + k * 0.129, -0.304, -0.525, 0.0031, 0.053, 0.016);
    box(side, m.carbon, 0.566, -0.355, -0.557, 0.598, 0.048, 0.109, 0.006);
    for (let k = 0; k < 5; k++) box(side, m.seam, 0.451, -0.306 - k * 0.028, -0.487, 0.085, 0.02, 0.013, 0.004);
    cyl(side, m.steel, 0.386, -0.366, -0.454, 0.032, 0.026, 'z', 28);
    cyl(side, m.leather, 0.386, -0.366, -0.441, 0.026, 0.015, 'z', 28);
    hoop(side, m.stripLED, 0.386, -0.366, -0.433, 0.024, 0.0013);
  }
  const dashboard = group(cabin, -0.079, -0.222, -0.746);
  box(dashboard, m.black, 0, 0, 0, 0.486, 0.19, 0.108, 0.028, 3);
  for (let level = 0; level < 3; level++) {
    const line = [
      [-0.26, -0.054, 0.071],
      [-0.238, 0.058, 0.078],
      [-0.157, 0.104, 0.083],
      [0, 0.114, 0.084],
      [0.157, 0.104, 0.083],
      [0.238, 0.058, 0.078],
      [0.26, -0.054, 0.071],
    ];
    pipe(
      dashboard,
      [m.leather, m.seam, m.stitch][level],
      line.map(([x, y, z]) => [x, y + 0.009 - level * 0.003, z - 0.062 + level * 0.025]),
      [0.034, 0.011, 0.0018][level],
      44,
    );
  }
  const dial = dialTexture(896, 332);
  sheet(dashboard, lit(0xffffff, 1.76, { map: dial }), 0, -0.006, 0.056, 0.371, 0.151);
  const media = group(cabin, 0.417, -0.207, -0.701);
  media.rotation.y = -0.216;
  box(media, m.steel, 0, 0, -0.011, 0.381, 0.171, 0.033, 0.009);
  box(media, m.black, 0, 0, -0.001, 0.375, 0.166, 0.019, 0.008);
  const nav = dialTexture(700, 306),
    map = navTexBase();
  sheet(media, lit(0xc1e5ff, 1.23, { map: nav }), 0, 0, 0.009, 0.355, 0.148);
  for (let s of [-1, 1]) {
    const lever = group(cabin, -0.059, -0.266, -0.611);
    beam(lever, m.black, [0.051 * s, -0.021, 0], [0.208 * s, 0.028, 0.021], 0.017, 0.019);
    box(lever, m.seam, 0.204 * s, 0.028, 0.021, 0.073, 0.025, 0.025, 0.007);
    for (let k = 0; k < 4; k++) box(lever, m.white, (0.18 + k * 0.005) * s, 0.026, 0.034, 0.0015, 0.009, 0.001);
  }
  batch(fixed);
  const pillars = [];
  for (let s of [-1, 1]) {
    const a = group(root);
    pillars.push(a);
    // Pillar bows towards the roof and follows the viewport rather than obstructing the racing line.
    pipe(
      a,
      m.suede,
      [
        [0.048, -0.321, -0.711],
        [-0.052, -0.037, -0.728],
        [-0.15, 0.25, -0.758],
        [-0.335, 0.534, -0.79],
      ],
      0.053,
      18,
      false,
      9,
    );
    pipe(
      a,
      m.leather,
      [
        [0.099, -0.307, -0.694],
        [0.008, -0.025, -0.716],
        [-0.117, 0.294, -0.75],
        [-0.296, 0.56, -0.779],
      ],
      0.019,
      18,
      false,
      9,
    );
    pipe(
      a,
      m.seam,
      [
        [0, -0.306, -0.721],
        [-0.113, -0.048, -0.726],
        [-0.218, 0.25, -0.774],
        [-0.41, 0.554, -0.793],
      ],
      0.012,
      16,
    );
    batch(a);
    a.scale.x = s;
  }
  const roof = group(root);
  surface(roof, m.leather, 32, 6, (u, v) => {
    const x = (u - 0.5) * 2.7;
    return [x, 0.41 + v * 0.189 - 0.065 * x * x, -0.68 + v * 0.15];
  });
  pipe(
    roof,
    m.black,
    range(19, (i) => [(i - 9) * 0.15, 0.41 - 0.065 * sqr((i - 9) * 0.15), -0.687]),
    0.011,
    42,
  );
  const steering = group(root, -0.061, -0.284, -0.535);
  steering.rotation.x = -0.18;
  const wheel = makeColumn(steering, m);
  const wipers = [];
  for (let i = 0; i < 2; i++) {
    const arm = group(root);
    wipers.push(arm);
    beam(arm, m.seam, [0, 0, 0], [-0.21, 0.036, 0], 0.011, 0.008);
    beam(arm, m.black, [-0.211, 0.036, 0], [-0.388, 0.013, 0], 0.006, 0.007);
    pipe(
      arm,
      m.black,
      [
        [-0.131, 0.009, 0],
        [-0.326, 0.012, 0],
        [-0.574, 0.008, 0],
        [-0.646, 0.004, 0],
      ],
      0.006,
      22,
    );
    box(arm, m.black, -0.386, 0.013, 0.003, 0.041, 0.015, 0.009, 0.003);
    beam(arm, m.shadow, [-0.134, 0.015, -0.001], [-0.644, 0.009, -0.001], 0.005, 0.003);
    batch(arm);
  }
  const mirror = group(root),
    rear = new T.PerspectiveCamera(24, 4.18, 0.08, 1520);
  const glass = new T.WebGLRenderTarget(416, 100, { type: halfFloat ? T.HalfFloatType : T.UnsignedByteType });
  box(mirror, m.black, 0, 0.101, -0.075, 0.041, 0.196, 0.054, 0.01);
  box(mirror, m.seam, 0, 0, -0.024, 0.364, 0.105, 0.047, 0.019, 3);
  box(mirror, m.shadow, 0, 0, 0.0002, 0.356, 0.098, 0.0086, 0.004);
  const display = sheet(mirror, lit(0xd0dced, 0.941, { map: glass.texture }), 0, 0.0015, 0.0054, 0.341, 0.0815);
  display.scale.x = -1;
  box(mirror, lit(0x42cd91), 0, -0.0447, 0.006, 0.0061, 0.00162, 0.003);
  guardCarLighting(root);
  root.visible = false;
  return {
    root,
    region: prefs.map,
    cabin: fixed,
    steering,
    wheel,
    dial,
    nav,
    map,
    wipers,
    mirror,
    rear,
    glass,
    m,
    pillars,
    roof,
    timer: -1,
    drawn: -99,
    wasActive: false,
  };
}
export function updateInterior(dt) {
  const b = interior,
    p = car;
  if (!b) return;
  const active = visibleView === 2;
  b.root.visible = active;
  if (!active) {
    b.wasActive = false;
    return;
  }
  b.root.position.copy(cam.position);
  b.root.quaternion.copy(cam.quaternion);
  const tan = Math.tan(cam.fov * D2R * 0.5),
    height = tan * 2,
    aspect = cam.aspect;
  const scale = height / 1.238;
  // Leave more windshield above the instruments, including narrow layouts.
  b.root.scale.set(scale, scale, 1);
  b.cabin.position.y = -0.039;
  b.roof.visible = false;
  b.wheel.rotation.z = -p.delta * (14.45 / config().steer);
  const side = model.seating.scale.x;
  const electric = !!config().electric;
  if (electric && !b.ev) b.ev = electricDash(b.root, b.m);
  b.cabin.visible = !electric;
  if (b.ev) b.ev.dash.visible = electric;
  if (electric) {
    const tablet = b.ev.tablet;
    b.ev.dash.position.y = -0.039;
    tablet.scale.setScalar(clamp(aspect / 1.12, 0.47, 1));
    tablet.position.x = side * lerp(0.094, 0.282, ease(0.5, 1.44, aspect));
    tablet.rotation.y = -0.22 * side;
  }
  b.steering.position.x = -side * lerp(0.026, 0.145, ease(0.52, 1.55, aspect));
  b.steering.position.y = -0.323 + p.heave * 0.48 - p.pitch * 0.046;
  b.steering.rotation.x = -0.18 + p.pitch * 0.32;
  b.cabin.position.x = (b.steering.position.x + 0.061 * side) * 1.35;
  if (b.cabin.scale.x !== side) {
    b.cabin.scale.x = side;
    // Keep the cluster and navigation readable when their housings swap sides.
    for (const screen of [b.dial, b.nav]) {
      screen.repeat.x = side;
      screen.offset.x = side < 0 ? 1 : 0;
    }
  }
  for (let i = 0; i < 2; i++) {
    const a = b.pillars[i],
      s = i === 0 ? -1 : 1;
    a.position.x = s * (0.51 * aspect + 0.049);
    a.scale.x = s * clamp(aspect * 0.735, 0.51, 1.19);
  }
  const angle = 0.042 + 1.855 * (0.5 - 0.5 * cos(TAU * p.wiper));
  film.uniforms.clearAngle.value = angle;
  for (let i = 0; i < 2; i++) {
    const a = b.wipers[i],
      z = 1.31 + 0.021 * i,
      k = z * 1.238;
    a.position.set(side * (0.428 + 0.39 * i - 0.5) * k * aspect, -0.16 * k, -z);
    a.rotation.z = -angle * side;
    a.scale.set(side * k * clamp(aspect / 0.96, 0.53, 1), k, k);
  }
  const mk = clamp(aspect / 1.54, 0.41, 1) * (hasTouch() && aspect > 1 ? 0.854 : 1);
  // Leave the top-left HUD controls clear in the right-hand layout.
  const inset = side < 0 ? 0.12 : 0.035;
  b.mirror.scale.setScalar(mk);
  b.mirror.position.set(
    side * (0.245 * aspect - inset * mk - (hasTouch() && aspect > 1 ? 0.071 : 0)),
    0.323 + (1 - mk) * 0.009 - (aspect < 0.85 ? 0.054 : 0),
    -0.677,
  );
  b.mirror.rotation.y = -0.119 * side;
  if (b.region !== prefs.map) {
    b.map.dispose();
    b.map = navTexBase();
    b.region = prefs.map;
  }
  if (!b.wasActive || raceTime - b.timer > 0.29) {
    drawNavigation(b.nav, b.map);
    b.timer = raceTime;
  }
  if (!b.wasActive || raceTime - b.drawn > (electric ? 0.06 : 0.024)) {
    if (electric) drawTablet(b.ev.screen, b.nav);
    else drawInstruments(b.dial);
    b.drawn = raceTime;
  }
  if (!b.wasActive || frame % [1, 2, 3, 4][prefs.quality] === 0) {
    const a = b.rear,
      save = renderer.getRenderTarget();
    b.root.visible = false;
    a.position.copy(model.root.localToWorld(V(0, model.mounts.roof + 0.1, model.mounts.rear + 0.35)));
    a.up.set(0, 1, 0).applyQuaternion(model.root.quaternion);
    a.lookAt(model.root.localToWorld(V(0, 0.81, 23)));
    renderer.setRenderTarget(b.glass);
    renderer.render(scene, a);
    renderer.setRenderTarget(save);
    b.root.visible = true;
  }
  b.wasActive = true;
}
