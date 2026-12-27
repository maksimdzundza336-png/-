import { $, PI, abs, clamp, cos, damp, ease, hypot, max, min, mod, round, sign, sin } from './core.js';
import { prefs, config, money, earnings } from './career.js';
import { hasTouch } from './ui.js';

import {
  activeView,
  viewportW,
  viewportH,
  car,
  run,
  raceTime,
  visibleView,
  lookBack,
  flow,
  cameras,
  formatScore,
} from './main.js';
import { dialLine } from './cockpit.js';
import { rightEdge, paved } from './road.js';
/* ── HUD ── */
const cluster = $('hud'),
  pen = cluster.getContext('2d');
let hudScale = 1,
  badgeUntil = 0,
  comboFill = 0;
export function resetHUD() {
  comboFill = run.chain;
  badgeUntil = 0;
}
const counters = Object.fromEntries(
  [
    'health',
    'healthBar',
    'cash',
    'notify',
    'draftTag',
    'speedFactor',
    'bar',
    'scoreValue',
    'combo',
    'callout',
    'highBeam',
  ].map((k) => [k, $(k)]),
);
export function resizeHUD() {
  if (!cluster) return;
  hudScale = min(2.25, devicePixelRatio * 1.12);
  const w = round(viewportW * hudScale),
    h = round(viewportH * hudScale);
  if (cluster.width !== w || cluster.height !== h) {
    cluster.width = w;
    cluster.height = h;
  }
  pen.setTransform(hudScale, 0, 0, hudScale, 0, 0);
}
export function showBadge(label, sec = 1.45) {
  counters.notify.textContent = label;
  badgeUntil = raceTime + sec;
  counters.notify.style.opacity = 1;
}
function box2d(x, y, w, h, r, color) {
  pen.fillStyle = color;
  pen.beginPath();
  if (pen.roundRect) pen.roundRect(x, y, w, h, r);
  else pen.rect(x, y, w, h);
  pen.fill();
}
function arc2d(r, a, b, color, width) {
  pen.strokeStyle = color;
  pen.lineWidth = width;
  pen.beginPath();
  pen.arc(0, 0, r, a, b);
  pen.stroke();
}
function hudText(v, x, y, font, color = '#fff', align = 'center') {
  pen.font = font;
  pen.fillStyle = color;
  pen.textAlign = align;
  pen.textBaseline = 'middle';
  pen.fillText(v, x, y);
}
function radial(radius, amount = 0.64) {
  const shade = pen.createRadialGradient(0, 0, radius * 0.27, 0, 0, radius);
  shade.addColorStop(0, 'rgba(2,6,10,' + amount + ')');
  shade.addColorStop(0.628, 'rgba(2,6,10,' + amount * 0.598 + ')');
  shade.addColorStop(1, 'rgba(2,6,10,0)');
  pen.fillStyle = shade;
  pen.fillRect(-radius, -radius, radius * 2, radius * 2);
}
function drawTach(x, y, scale, slim = false) {
  const p = car,
    c = config(),
    rpm = p.rpm / c.limit,
    hot = p.rpm > c.red * 0.963;
  const yellow = '#ffce25',
    red = '#ff493e',
    white = '#fff',
    edge = '#bdc9d8',
    dim = '#f0f5ff53';
  const shiftColor = hot ? red : yellow;
  pen.save();
  pen.translate(x, y);
  pen.scale(scale, scale);
  radial(148, slim ? 0.49 : 0.678);
  pen.lineCap = 'butt';
  const begin = PI * 0.895,
    travel = PI * 1.218,
    tick = (i) => begin + i * travel;
  arc2d(96, begin, tick(1), '#08101999', 13);
  arc2d(96, begin, tick(1), '#d6e2ed62', 6);
  arc2d(96, begin, tick(rpm), hot ? red : '#fafcff', 6);
  arc2d(96, tick(0.91), tick(1), hot ? '#ffb32a' : '#ff3a26', 6);
  const end = Math.ceil(c.limit / 1000),
    steps = end * 5;
  for (let i = 0; i <= steps; i++) {
    const n = i / steps,
      a = tick(n),
      s = sin(a),
      k = cos(a),
      bold = i % 5 === 0,
      l = bold ? 109 : 105;
    const dark = i + 1 > steps * 0.91 ? red : n < rpm ? '#fff' : '#c6d4e8a8';
    dialLine(pen, [k * 101, s * 101], [k * l, s * l], dark, bold ? 2.27 : 1);
    if (bold && !slim && (!c.electric || i % 10 === 0)) hudText(i / 5, 81 * k, 81 * s, '700 13px Meter', dark);
  }
  const needle = tick(rpm);
  pen.save();
  pen.rotate(needle);
  pen.shadowColor = shiftColor;
  pen.shadowBlur = 8;
  dialLine(pen, [87, 0], [113, 0], shiftColor, 3.46);
  pen.restore();
  pen.shadowColor = '#06090fa6';
  pen.shadowBlur = 6;
  pen.shadowOffsetY = 1;
  hudText(round(p.u * 3.6), -4, -18, 'italic 800 78px Barlow', white);
  hudText('KM/H', -17, 29, '800 12px Inter', edge);
  hudText(p.gear < 0 || c.electric ? '' : prefs.manual ? 'M' : 'D', 14, 30, '700 13px Inter', edge);
  hudText(p.gear < 0 ? 'R' : c.electric ? 'D' : p.gear + 1, 35, 22, 'italic 800 44px Barlow', shiftColor);
  pen.shadowBlur = 0;
  const label = c.electric ? 'POWER' : c.boost ? 'BOOST' : 'LOAD';
  hudText(label, -69, 56, '750 10px Inter', edge, 'left');
  for (let j = 0; j < 16; j++) {
    pen.fillStyle = (c.boost ? p.spool : p.throttle) * 16 > j ? yellow : dim;
    pen.fillRect(-19 + 5.4 * j, 52, 4.1, 7);
  }
  const blink = p.blink && mod(raceTime * 1.8, 1) < 0.49;
  const y2 = 81;
  const lights = [
    ['TC', p.tc ? yellow : prefs.tc === 2 ? red : prefs.tc === 1 ? yellow : edge],
    ['ABS', p.abs ? yellow : edge],
    ['HI', p.hi ? '#62bbff' : dim],
    ['HAZ', blink ? '#ffb02b' : dim],
  ];
  for (let i = 0; i < 4; i++) {
    const [s, color] = lights[i],
      px = -54 + i * 36;
    hudText(s, px, y2, '800 11px Inter', color);
  }
  for (let j = 0; j < 2; j++) {
    const brake = j === 0,
      height = 55 * (brake ? p.brake : p.throttle),
      xx = j === 0 ? 80 : 90;
    box2d(xx, 41, 6, 55, 1.8, '#c9d9e646');
    if (height > 0.01) box2d(xx, 96 - height, 6, height, 1.4, brake ? '#ff4e4f' : '#3ce588');
  }
  if (!slim)
    hudText(visibleView === 7 ? 'REAR LOOK' : cameras[activeView].toUpperCase(), 0, 109, '710 11px Inter', '#dee7f2');
  pen.restore();
}
function drawRadar(x, y, s, compact = false) {
  const p = car,
    scale = 6.48,
    dist = 17;
  pen.save();
  pen.translate(x, y);
  pen.scale(s, s);
  radial(124, 0.51);
  pen.save();
  pen.beginPath();
  pen.rect(-86, -103, 172, 196);
  pen.clip();
  const edge = pen.createLinearGradient(0, -103, 0, 93);
  edge.addColorStop(0, '#c0ccdb00');
  edge.addColorStop(0.34, '#e6ecf06d');
  edge.addColorStop(0.64, '#e6ecf06d');
  edge.addColorStop(1, '#c0ccdb00');
  pen.strokeStyle = edge;
  for (let i = -2; i <= 2; i++) {
    const xx = (i === 2 ? rightEdge(p.s) : i === -2 ? -paved : i * 3.7) - p.x;
    pen.setLineDash(abs(i) === 2 ? [] : [9, 10]);
    pen.lineWidth = abs(i) === 2 ? 1.9 : 1;
    pen.lineDashOffset = mod(p.s * scale, 19);
    pen.beginPath();
    pen.moveTo(xx * scale, -104);
    pen.lineTo(xx * scale, 101);
    pen.stroke();
  }
  pen.setLineDash([]);
  function silhouette(w, l, color, self = false) {
    const a = w * scale * 0.5,
      h = l * scale * 0.5;
    box2d(-a - 1, -h - 1, a * 2 + 2, h * 2 + 2, 2.8, '#080e13c4');
    box2d(-a, -h, a * 2, h * 2, 2.24, color);
    if (self) {
      box2d(-a + 1.7, -h * 0.54, a * 2 - 3.4, h * 0.342, 1.9, '#17232c');
      box2d(-a + 1.7, h * 0.292, a * 2 - 3.4, h * 0.218, 1.4, '#17232c');
      pen.beginPath();
      pen.moveTo(-4, -h - 4);
      pen.lineTo(0, -h - 9);
      pen.lineTo(4, -h - 4);
      pen.strokeStyle = '#ffcf27';
      pen.lineWidth = 1.7;
      pen.stroke();
    }
  }
  let hazard = 0;
  for (let b of flow) {
    const dz = b.s - p.s,
      dx = b.x - p.x;
    if (abs(dz) > dist + 4 || abs(dx) > 13.9) continue;
    const sw = (config().W + b.type.w) * 0.5,
      st = (config().L + b.type.l) * 0.5;
    const gap = hypot(max(0, abs(dx) - sw), max(0, abs(dz) - st));
    const col = gap < 0.41 ? '#ff4036' : gap < 1.43 ? '#ffb01e' : '#d8e5ef';
    if (gap < 0.41) hazard = sign(dx);
    pen.save();
    pen.globalAlpha = 1 - ease(9, dist + 2, abs(dz));
    pen.translate(dx * scale, -dz * scale);
    pen.rotate(b.dir < 0 ? PI - b.psi : b.psi);
    silhouette(b.type.w, b.type.l, col);
    if (b.dir < 0) box2d(-4, -b.type.l * scale * 0.5, 8, 2, 1, '#89cfff');
    if (b.indicator && (raceTime + 0.213 * b.id) % 0.775 < 0.381)
      box2d(b.indicator * b.type.w * scale * 0.5 - 1, -2, 3, 5, 1, '#ffa420');
    pen.restore();
  }
  pen.rotate(p.psi);
  silhouette(config().W, config().L, '#ffd02e', true);
  pen.restore();
  if (hazard) {
    const a = hazard > 0 ? 0 : PI;
    arc2d(23, a - 0.56, a + 0.56, '#ff423a', 3);
  }
  for (let i = 0; i < 4; i++) arc2d(77, (i * PI) / 2 + 0.42, (i * PI) / 2 + 1.156, '#dfeaff45', 0.92);
  if (!compact) {
    pen.shadowBlur = 6;
    pen.shadowColor = '#000';
    hudText((run.dist / 1000).toFixed(2) + ' KM', 0, 100, '700 17px Meter', '#f1f4f8');
  }
  pen.restore();
}
function drawAssist(x, y, k) {
  const p = car,
    a = pen;
  a.save();
  a.translate(x, y);
  a.scale(k, k);
  box2d(-92, -21, 184, 42, 8, '#040a12bd');
  for (let i = 0; i < 2; i++) {
    const w = 73 * (i ? p.throttle : p.brake),
      xx = i ? 6 : -79;
    box2d(xx, 7, 73, 3.8, 1.6, '#c9d9e649');
    if (w > 0) box2d(i ? xx : -6 - w, 7, w, 3.8, 1.3, i ? '#49eca7' : '#ff4c47');
  }
  hudText(
    prefs.tc === 2 ? 'TC OFF' : prefs.tc === 1 ? 'TC S' : 'TC',
    -56,
    -6,
    '740 12px Inter',
    p.tc || prefs.tc ? '#ffcc1c' : '#ccd9e6',
  );
  hudText('ABS', -10, -6, '740 12px Inter', p.abs ? '#ffce1b' : '#ccd9e6');
  hudText('HI', 28, -6, '740 12px Inter', p.hi ? '#7bbeff' : '#627281');
  hudText('HAZ', 63, -6, '740 12px Inter', p.blink ? '#ffaf22' : '#627281');
  a.restore();
}
export function renderHUD(dt) {
  const w = viewportW,
    h = viewportH,
    touch = hasTouch(),
    portrait = w / h < 1.02,
    k = min(w / 1366, h / 791);
  pen.clearRect(0, 0, w, h);
  const cockpit = visibleView === 2;
  $('running').classList.toggle('cockpit', cockpit);
  if (touch) {
    if (portrait) {
      const t = clamp((w - 221) / 232, 0.378, 0.961),
        a = clamp(w / 633, 0.45, 0.923);
      if (cockpit) drawAssist(w * 0.5, h - 48, clamp(t, 0.55, 0.89));
      else drawTach(w * 0.5, h - t * 106 - 37, t, true);
      drawRadar(cockpit ? 81 * a + 16 : w - 82 * a - 16, h * (cockpit ? 0.208 : 0.219), a, true);
    } else {
      // Keep both the needle and the radar outside the chase silhouette.
      const s = clamp(min(h / 748, w / 1515), 0.398, 0.937);
      const free = w * 0.5 - h * 0.276 - (min(87, 0.097 * w) * 2 + 0.031 * w + 11);
      const narrow = free < s * 165;
      const left = narrow ? w * 0.107 : w * 0.5 - h * 0.27 - free * 0.475;
      const right = narrow ? w * 0.896 : w * 0.5 + h * 0.279 + free * 0.522;
      if (cockpit) drawAssist(w * 0.675, h * 0.941, clamp(w / 1240, 0.49, 0.934));
      else drawTach(right, narrow ? h * 0.233 : h - 117 * s - 13, s, true);
      drawRadar(left, narrow ? h * 0.264 : h - 126 * s - 13, s, true);
    }
  } else {
    const s = clamp(k, 0.55, 1.47),
      a = clamp(s * 0.946, 0.48, 1.4);
    if (cockpit) drawAssist(w - 125 * s - max(12, w * 0.045), h - max(29, h * 0.058), s);
    else drawTach(w - max(18, w * 0.034) - s * 111, h - max(16, h * 0.039) - s * 117, s);
    drawRadar(max(17, w * 0.026) + a * 89, h - max(25, h * 0.062) - a * 97, a);
  }
  const ui = counters,
    kmh = car.u * 3.6;
  const txt = (el, str) => {
    if (el.textContent !== str) el.textContent = str;
  };
  txt(ui.health, car.integrity + '%');
  txt(ui.cash, money(earnings(run)));
  ui.healthBar.style.transform = 'scaleX(' + car.integrity / 100 + ')';
  ui.healthBar.style.background = car.integrity > 55 ? '#80e9ca' : car.integrity > 25 ? '#ffd02b' : '#ff5545';
  txt(ui.scoreValue, formatScore(run.score));
  txt(ui.combo, run.mult.toFixed(1) + '×');
  comboFill = run.chain > comboFill ? run.chain : damp(comboFill, run.chain, 18, dt);
  ui.bar.style.transform = 'scaleX(' + comboFill + ')';
  txt(ui.speedFactor, kmh >= 100 ? 'Speed factor   ' + (kmh / 100).toFixed(1) + '×' : 'Speed factor');
  ui.speedFactor.style.color = kmh >= 100 ? '#ffe595' : '#dbe3ee';
  ui.draftTag.hidden = car.dir > 0 && car.draft < 0.116;
  txt(ui.draftTag, car.dir < 0 ? 'WRONG WAY ×3' : 'Slipstream');
  const active = raceTime < run.until;
  ui.callout.style.opacity = active ? 1 : 0;
  if (active) {
    txt(ui.callout, run.event + (run.lastGain ? '   +' + formatScore(run.lastGain) : ''));
    ui.callout.style.color = run.lastGain ? '#ffd02b' : '#ff6852';
  }
  ui.notify.style.opacity = !lookBack && raceTime < badgeUntil ? 1 : 0;
  ui.highBeam.classList.toggle('flashing', !!car.hi);
}
