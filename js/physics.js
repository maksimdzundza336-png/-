import {
  TAU,
  abs,
  atan,
  atan2,
  bell,
  clamp,
  cos,
  damp,
  ease,
  floor,
  g,
  lerp,
  max,
  min,
  mod,
  move,
  pow,
  profile,
  sin,
  sqr,
  sqrt,
} from './core.js';
import { prefs, config } from './career.js';
import { routeAt } from './road.js';
import { audioMix } from './audio.js';
import { car, raceTime, wetness, storm, visibleView, mode, controls, keyOn, lookBack } from './main.js';

// Forward gears are zero-based. Keep speed as a magnitude for the drivetrain and gauges.
function selectDirection(p, reverse) {
  p.gear = reverse ? -1 : 0;
  p.u = p.v = p.yaw = 0;
  p.shift = p.shiftTime = 0.18;
  p.lastShift = raceTime;
  p.toFirst = false;
}

export function shiftGear(dir, manual = false) {
  if (!car || mode !== 'drive') return;
  const c = config(),
    n = car.gear + dir;
  if (n < -1 || n >= c.gears.length || car.shift > 0 || (manual && !prefs.manual)) return;
  if (n < 0 || car.gear < 0) {
    if (car.u <= 0.55) selectDirection(car, n < 0);
    else if (car.gear < 0) car.toFirst = true;
    return;
  }
  const estimate = (car.u * c.gears[n] * c.fd * 60) / (TAU * c.r);
  if (dir < 0 && estimate > c.limit * 0.996) return;
  const hot = !c.van && dir > 0 && car.rpm > c.red * 0.85;
  car.shiftTime = dir > 0 ? (c.id === 11 ? 0.083 : 0.122) : 0.154;
  car.shift = car.shiftTime;
  car.gear = n;
  car.lastShift = raceTime;
  if (dir < 0) car.rpm = lerp(car.rpm, estimate, 0.57);
  if (hot) {
    car.flame = 0.143;
    car.kick = 0.84;
    car.shock = 0.406;
    audioMix.pop(0.87);
    if (c.boost) audioMix.dump(car.spool * 0.66);
  }
}
function powertrain(h, c) {
  const p = car;
  if (p.u <= 0.55 && p.shift <= 0) {
    if (p.toFirst || (!prefs.manual && p.gear < 0 && controls.gas && !controls.brake)) selectDirection(p, false);
    else if (!prefs.manual && p.gear >= 0 && controls.brake && !controls.gas) selectDirection(p, true);
  }
  const reverse = p.gear < 0,
    n = reverse ? (c.red * TAU * c.r) / (14.5 * c.fd * 60) : c.gears[p.gear],
    revs = (p.u * c.fd * 60) / (TAU * c.r),
    mechanical = revs * n;
  p.shift = max(0, p.shift - h);
  p.cut = max(0, p.cut - h);
  const launch = lerp(1, 0, ease(2, 11, p.u));
  const swap = reverse && !prefs.manual;
  const brake = p.toFirst ? 1 : swap ? controls.gas : controls.brake;
  const demand = (swap ? controls.brake : controls.gas) * (1 - brake);
  const lift = !c.electric && !c.van && demand < p.throttle - 0.57 && p.throttle > 0.53 && p.overrun <= 0;
  if (lift) {
    if (c.boost && p.spool > 0.29) audioMix.dump(p.spool);
    if (p.rpm > c.limit * 0.577) {
      p.overrun = 0.393;
      audioMix.pop(c.style === 3 ? 0.93 : 0.56);
      p.flame = 0.094;
    }
  }
  if (p.overrun > 0) {
    p.overrun -= h;
    if (p.overrun < 0.256 && p.overrun >= 0.256 - h && p.rpm > c.limit * 0.653) {
      p.flame = 0.107;
      audioMix.pop(0.47);
    }
    if (p.overrun < 0.091 && p.overrun >= 0.091 - h && c.style === 3) {
      p.flame = 0.063;
      audioMix.pop(0.69);
    }
  }
  p.throttle = damp(p.throttle, demand, c.electric ? 36 : demand ? 12.8 : 20, h);
  p.brake = damp(p.brake, brake, brake ? [11, 22, 32][prefs.brakePower] : 12, h);
  p.hand = damp(p.hand, controls.ebrake, 15, h);
  if (c.electric) {
    // Single reduction gear: constant launch torque, then a power-limited pull.
    p.rpm = damp(p.rpm, min(c.limit, revs), 23, h);
    const thrust = min(c.nm * c.fd * 0.96 / c.r, c.hp * 745.7 / max(1, p.u));
    const drive = reverse ? min(thrust, c.mass * 3.8) * ease(14, 12.5, p.u) : thrust * ease(c.limit, c.red, revs);
    const regen = (1 - p.throttle) * c.mass * 1.12 * ease(0.1, 4, p.u);
    return p.shift > 0 ? 0 : drive * p.throttle - regen;
  }
  const targetRPM = max(c.idle + launch * p.throttle * (c.boost ? 2420 : 3610), mechanical) * (1 + 0.136 * p.driveSlip);
  p.rpm = damp(p.rpm, targetRPM, 23, h);
  if (p.rpm >= c.limit && p.cut <= 0) {
    p.cut = 0.085;
    p.rpm = c.limit * 0.966;
  }
  p.rpm = clamp(p.rpm, c.idle * 0.89, c.limit);
  if (!reverse && !prefs.manual && p.shift <= 0 && raceTime - p.lastShift > 0.235) {
    let rpmN = p.gear < c.gears.length - 1 ? c.gears[p.gear + 1] * revs : 100000;
    if (mechanical > lerp(c.van ? 2050 : 3610, c.red, p.throttle) && rpmN > c.idle * 1.46 && p.throttle > 0.083) shiftGear(1);
    else if (
      p.gear > 0 &&
      c.gears[p.gear - 1] * revs < lerp(c.limit * 0.66, c.limit * 0.902, p.throttle) &&
      (mechanical < lerp(1510, c.limit * 0.5, p.throttle) || (p.brake > 0.3 && mechanical < 0.464 * c.red))
    )
      shiftGear(-1);
  }
  const spoolAim = c.boost ? p.throttle * (0.226 + 0.774 * ease(c.idle, 3450, p.rpm)) : 0;
  p.spool = damp(p.spool, spoolAim, spoolAim > p.spool ? 3.82 + c.turbo * 0.59 : 6.41, h);
  p.boost = p.spool * c.boost;
  // Added induction on a naturally aspirated engine must retain its off-boost torque.
  const boostPart = 1 - 0.368 * clamp((c.boost - 0.13 * c.turbo) / 0.8) * (1 - p.spool);
  const mid = 1 + 0.021 * c.turbo * bell((p.rpm - 3700) / 1900);
  const shaft = (mid * p.throttle * boostPart * profile(c.curve, p.rpm) * c.nm * n * c.fd * 0.916) / c.r;
  const engineBrake = (1 - p.throttle) * c.mass * (0.12 + 0.62 * sqr(p.rpm / c.limit)) * ease(1, 7, p.u);
  if (reverse) return min(shaft, c.mass * 3.8 * p.throttle) * ease(14, 12.5, p.u) * (p.shift > 0 ? 0 : 1) - engineBrake;
  return shaft * (p.shift > 0 ? 0.133 : p.cut > 0 ? 0 : 1) - engineBrake;
}
function tireSlip(alpha, vertical, mu, rigidity) {
  const x = alpha * rigidity;
  return mu * vertical * sin(1.47 * atan(x - 0.145 * (x - atan(x))));
}
export function motionStep(h, roadGrip, underground) {
  const p = car,
    c = config(),
    m = c.mass,
    tc = prefs.tc;
  const path = routeAt(p.s, p.path);
  const forward = powertrain(h, c);
  const U = p.u, drive = p.gear < 0 ? -1 : 1;
  const down = c.id === 11 ? 0.59 : 0.174,
    Fz = m * g + down * U * U;
  const fn = clamp(Fz * c.weight - (m * p.ax * 0.488) / c.wb, Fz * 0.23, Fz * 0.728),
    rn = Fz - fn;
  const lf = c.wb * (1 - c.weight),
    lr = c.wb * c.weight;
  const mu = c.mu * (roadGrip + (1 - roadGrip) * c.grip * 0.098) * (1 - 0.047 * min(1, abs(p.ay) / g));
  // Speed-sensitive steering rack + heading hold on release. No lane coordinates are sampled.
  const stick = controls.steer,
    releasing = drive > 0 && stick === 0,
    steeringSpeed = ease(20, 75, U);
  if (releasing) {
    // Ease out of full lock while keeping small corrections short at speed.
    const returnRate = lerp(7, 11, steeringSpeed) * (2 - abs(p.wheel));
    p.wheel = damp(p.wheel, 0, returnRate, h);
    if (abs(p.wheel) < 0.0001) p.wheel = 0;
  } else {
    const rate = stick === 0 ? 8.53 : stick * p.wheel < 0 ? 14.67 : lerp(10.42, 7.9, ease(17, 81, U));
    p.wheel = move(p.wheel, stick, h * rate);
  }
  const rack = (0.691 * (1 + 0.878 * ease(30, 88, U))) / (1 + 0.00439 * U * U);
  const input = p.wheel * (0.63 + 0.37 * sqr(p.wheel));
  const facing = cos(p.psi),
    curve = path.curve * facing,
    bank = path.bank * facing - path.slope * sin(p.psi),
    slope = path.slope * facing + path.bank * sin(p.psi);
  const yaw0 = curve * U,
    autoReturn = 1 - pow(abs(input), 0.58),
    angle = atan2(p.v, max(U, 4));
  const yawSlip = (U * U * curve + g * bank) / ((mu * Fz) / m);
  const roadSlip = clamp(yawSlip, -0.9, 0.9);
  const alphaEq = Math.tan(Math.asin(roadSlip) / 1.47) / 14.865;
  const angle0 = curve * lr - alphaEq;
  const counter = clamp((angle - angle0) * (tc === 0 ? 0.464 : 0.39), -0.24, 0.24);
  // On release, align with the closer road direction, including after a U-turn.
  const correction = clamp(
    (0.5 * sin(2 * p.psi) + angle) * max(0.423, 15.52 / max(9, U)) + (p.yaw - yaw0) * 0.043,
    -rack * 1.52,
    rack * 1.52,
  );
  const base = curve * c.wb + alphaEq * (14.865 / (12.57 * c.steer) - 1);
  // Backing uses the low-speed bicycle model with signed wheel travel.
  const delta = drive < 0
    ? (input * rack) / (1 + 0.018 * U * U)
    : base + input * rack - correction * 1.153 * autoReturn * (1 - p.hand * 0.72) + counter;
  const rackRate = releasing ? lerp(12, 17, steeringSpeed) : lerp(18, 26, steeringSpeed);
  p.delta = damp(p.delta, clamp(delta, -0.61, 0.61), rackRate, h);
  const low = drive < 0 ? 0 : ease(0.73, 5.71, U),
    v = max(3.7, U);
  p.af = p.delta - atan((p.v + lf * p.yaw) / v);
  p.ar = -atan((p.v - lr * p.yaw) / v);
  const power = [0.82, 1.2, 1.5][prefs.brakePower];
  const brake = p.brake * Fz * power * (1.377 + 0.066 * c.brakes);
  const gripUse = min(power, 0.64 + 0.24 * power);
  const bite = min(1, gripUse * (1 + 0.036 * c.brakes)) * (1 - 0.12 * p.heat);
  // Reserve lateral grip as the rear unloads, including during partial braking.
  const braking = ease(10, 36, U) * ease(0, 0.42, p.brake) * (1 - p.hand);
  const corner = braking * ease(0.004, 0.064, max(abs(p.af), abs(p.ar)));
  const absF = fn * mu * bite * (0.972 - 0.048 * corner),
    absR = rn * mu * bite * (0.963 - 0.051 * braking - 0.21 * corner);
  const brakeShare = clamp(fn / Fz + 0.036 + 0.03 * corner, 0.54, 0.807);
  let front = forward * c.bias - brake * brakeShare,
    rear = forward * (1 - c.bias) - brake * (1 - brakeShare) - p.hand * rn * 1.36;
  const ratioF = front / (fn * mu),
    ratioR = rear / (rn * mu);
  p.abs = p.brake > 0.02 && p.hand < 0.13 && (front < -absF || rear < -absR) && U > 4;
  const tcLimit = [0.923, 0.984, 1][tc];
  const spin = max(0, ratioR - tcLimit, ratioF - tcLimit);
  p.tc = tc < 2 && forward > 0 && (spin > 0.022 || abs(p.ar) > 0.104);
  p.driveSlip = damp(p.driveSlip, clamp(spin * (tc === 2 ? 0.843 : tc === 1 ? 0.274 : 0.086)), 8, h);
  const reserve = tc !== 2 && p.throttle > 0.1 ? 1 - 0.49 * ease(0.01, 0.116, max(abs(p.af), abs(p.ar))) : 1;
  front = clamp(front, -absF, fn * mu * tcLimit * reserve);
  rear = clamp(rear, -absR, rn * mu * tcLimit * reserve) * (1 - (tc === 2 ? 0.206 : 0) * p.driveSlip);
  const fx = front / (fn * mu),
    rx = rear / (rn * mu);
  let fLat = tireSlip(p.af, fn, mu, 12.57 * c.steer) * sqrt(max(0.126, 1 - fx * fx * 0.921));
  let rLat =
    tireSlip(p.ar, rn, mu, 14.865) *
    sqrt(max(0.091, 1 - rx * rx * 0.936)) *
    (1 - 0.889 * p.hand) *
    (1 - 0.499 * p.driveSlip);
  const diff = p.yaw - yaw0;
  let yawAcc = (fLat * lf - rLat * lr) / (m * sqr(c.wb * 0.442));
  yawAcc -= diff * (0.657 + ease(15, 66, U) * 1.46);
  yawAcc -= diff * braking * (2.4 + 5.6 * ease(0.012, 0.086, abs(p.ar)));
  if (tc < 2 && p.hand < 0.13) {
    yawAcc += clamp((angle - angle0) * (tc === 0 ? 7.55 : 3.79) - diff * abs(angle) * 7.461, -0.93, 0.93);
  }
  const air = 0.5 * 1.218 * c.cd * sqr(U) * (1 - 0.293 * p.draft);
  const drag = air + m * g * (0.0128 + 0.003 * wetness) * ease(0.01, 1.55, U) + drive * slope * m * g;
  const ax = (front + rear - drag) / m + (drive < 0 ? 0 : p.v * p.yaw - (fLat * sin(p.delta)) / m);
  let ay = (fLat * cos(p.delta) + rLat) / m - bank * g;
  const realYaw = (drive * U * Math.tan(p.delta)) / c.wb;
  p.yaw = lerp(realYaw, clamp(p.yaw + yawAcc * h, -1.86, 1.86), low);
  p.v = lerp(realYaw * lr, p.v + (ay - p.yaw * U) * h, low);
  p.v = clamp(p.v, -max(1.23, 0.4 * U), max(1.23, 0.4 * U));
  p.u = clamp(p.u + ax * h, 0, drive < 0 ? 14 : 113 + 1.2 * c.ecu);
  if (p.u < 0.08 && p.throttle < 0.029) p.u = 0;
  p.ax = damp(p.ax, drive * ax, 12, h);
  p.ay = damp(p.ay, lerp(realYaw * drive * U, ay, low), 14, h);
  p.ds = ((drive * p.u * cos(p.psi) - p.v * sin(p.psi)) * path.cos) / max(0.84, 1 - p.x * path.curve);
  p.dx = drive * p.u * sin(p.psi) + p.v * cos(p.psi);
  p.psi += (p.yaw - (path.curve * p.ds) / path.cos) * h;
  p.dir = cos(p.psi) < 0 ? -1 : 1;
  p.x += p.dx * h;
  p.s += p.ds * h;
  p.spin = mod(p.spin + ((drive * p.u) / c.r) * h * (1 + p.driveSlip * 0.26), TAU);
  p.slip = max(abs(p.af), abs(p.ar), 0.262 * p.driveSlip, 0.31 * p.hand) * low;
  p.heat = clamp(p.heat + h * (0.65 * p.brake * ease(57.5, 69, U) - 0.088 - 0.021 * c.brakes));
  p.hi = p.beamUntil > raceTime || keyOn('KeyF');
  p.flame = max(0, p.flame - h);
  p.shock = max(0, p.shock - h * 2.83);
  p.kick = damp(p.kick, 0, 13, h);
  // Damped heave, pitch and roll modes. Body angles are separate from unsprung hubs.
  const rough = (0.0025 * sin(p.s * 2.516) + 0.0016 * sin(p.s * 4.722)) * (0.31 + wetness * 0.6) * ease(1, 19, U);
  p.hv += h * ((rough - 0.0014 * down * sqr(U) * 0.01 - p.heave) * 168 - 18 * p.hv);
  p.heave += p.hv * h;
  p.pv += h * ((clamp(p.ax * 0.0033, -0.043, 0.029) - p.pitch) * 117 - 15 * p.pv);
  p.pitch += p.pv * h;
  p.rv += h * ((clamp(p.ay * 0.00461, -0.055, 0.055) - p.roll) * 95 - 11.52 * p.rv);
  p.roll += p.rv * h;
  if ((wetness > 0.05 && underground < 0.9) || mod(p.wiper, 1) > 0.012) {
    const before = floor(p.wiper * 2);
    p.wiper += h * (0.763 + 0.516 * storm + U * 0.0019);
    if (before !== floor(p.wiper * 2) && visibleView === 2 && !lookBack) audioMix.wipe();
  } else p.wiper = 0;
}
