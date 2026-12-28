import { TAU, abs, clamp, cos, ease, exp, floor, max, sign, sin } from './core.js';
import { cars } from './cars.js';
import { prefs, config } from './career.js';
import { car, raceTime, wetness, storm, visibleView, mode, underground } from './main.js';

/* ── SOUND ── */
// Four-stroke engine orders are expressed as harmonics of crank speed / 2.
// The different firing intervals of the two manifolds are audible even at idle.
export const audioMix = (() => {
  let ac,
    bus,
    main,
    master,
    viewEQ,
    roomSend,
    noiseStore,
    lastType = -1,
    cutoff,
    sub,
    mechanical,
    exciter,
    low,
    rasp,
    fire,
    whistle,
    scrub,
    wind,
    rain,
    road,
    turbo,
    burn,
    squeal,
    jet,
    air,
    listener,
    limiter;
  let lastFly = -1,
    lastWipe = -1;
  const tones = [
    { bank: [0, 1, 4, 6], lo: 122, mid: 482, hi: 1640, grit: 0.94, split: 0.68, air: 0.64 },
    { bank: [0, 2, 4], lo: 168, mid: 680, hi: 2380, grit: 0.62, split: 0.25, air: 0.78 },
    { bank: [0, 2, 4], lo: 220, mid: 854, hi: 3140, grit: 0.38, split: 0.09, air: 0.17 },
    { bank: [0, 3, 4, 6], lo: 93, mid: 388, hi: 1860, grit: 1.14, split: 0.78, air: 0.71 },
    { bank: [0, 1, 4], lo: 144, mid: 555, hi: 2170, grit: 0.87, split: 0.51, air: 1.21 },
    { bank: [0, 2, 3, 5], lo: 116, mid: 475, hi: 1720, grit: 0.67, split: 0.58, air: 0.57 },
  ];
  const voiceIndex = { V8: 0, I6: 1, 'Flat-6': 2, V6: 4, V10: 6, 'SC V8': 7, 'Italian V8': 8, Diesel: 9, EV: 10 };
  tones.push(
    { bank: [0, 2, 4, 6, 8], lo: 195, mid: 973, hi: 3890, grit: 0.51, split: 0.18, air: 0.3 },
    { bank: [0, 1, 4, 6], lo: 86, mid: 350, hi: 1490, grit: 1.26, split: 0.78, air: 1.12 },
    { bank: [0, 2, 4, 6], lo: 174, mid: 810, hi: 3420, grit: 0.58, split: 0.22, air: 0.88 },
    { bank: [0, 2], lo: 96, mid: 385, hi: 1520, grit: 1.36, split: 0.38, air: 0.54 },
    { lo: 100, mid: 600, hi: 1200, grit: 0, air: 0 },
  );
  const voices = cars.map((c) => {
    const v =
      tones[c.sound === 'V8' && c.style === 3 ? 3 : c.sound === 'V8' && c.style === 5 ? 5 : voiceIndex[c.sound]];
    const tuning = 1 + (c.limit - 7300) / 19000;
    return { ...v, mid: v.mid * tuning, hi: v.hi * tuning, air: v.air * (0.73 + 0.18 * c.boost) };
  });
  function gain(n = 1, out) {
    let x = ac.createGain();
    x.gain.value = n;
    if (out) x.connect(out);
    return x;
  }
  function filter(kind, f, q = 0.71, out) {
    const node = ac.createBiquadFilter();
    node.type = kind;
    node.frequency.value = f;
    node.Q.value = q;
    if (out) node.connect(out);
    return node;
  }
  function fade(param, x, d = 0.027) {
    if (ac && isFinite(x)) param.setTargetAtTime(x, ac.currentTime, d);
  }
  function osc(type, out, f = 90) {
    const n = ac.createOscillator();
    n.type = type;
    n.frequency.value = f;
    n.connect(out);
    n.start();
    return n;
  }
  function rollingNoise(f, kind = 'bandpass', q = 0.56, stereo = 0) {
    const src = ac.createBufferSource(),
      vol = gain(0, main),
      pass = filter(kind, f, q, vol);
    src.buffer = noiseStore;
    src.loop = true;
    if (stereo) {
      const pan = ac.createStereoPanner();
      pan.pan.value = stereo;
      src.connect(pan);
      pan.connect(pass);
    } else src.connect(pass);
    src.start(0, Math.random() * 1.73);
    return { src, vol, pass };
  }
  function pulseWave(spec, id, secondary) {
    const N = 82,
      re = new Float32Array(N),
      im = new Float32Array(N),
      c = cars[id];
    for (let i = 1; i < N; i++) {
      // The softer bank arrives a few crank degrees later, with a shorter collector on the flat six.
      for (let j = 0; j < c.cyl; j++) {
        const a = spec.bank.includes(j),
          weight = (a ? 1 : secondary ? 0.097 : 1 - spec.split) * (1 + 0.094 * cos(j * 11.8 + id));
        const delta = (a ? 0 : spec.split * 0.154) + (j % 3) * 0.02;
        const phase = ((j + delta) * TAU * i) / c.cyl + (secondary ? 0.763 : 0);
        const fall = (weight * exp(-i / (secondary ? 15 : 23))) / (1 + 0.027 * i);
        re[i] += cos(phase) * fall;
        im[i] -= sin(phase) * fall;
      }
      if (i === c.cyl * 2 && c.sound === 'Flat-6') {
        re[i] *= 1.63;
        im[i] *= 1.63;
      }
      if (i === c.cyl / 2 && c.sound === 'V6') {
        re[i] *= 2;
        im[i] *= 2;
      }
    }
    return ac.createPeriodicWave(re, im);
  }
  function setEngine() {
    const i = prefs.car,
      d = voices[i];
    if (lastType === i) return;
    lastType = i;
    if (cars[i].electric) return;
    fire.setPeriodicWave(pulseWave(d, i, false));
    sub.setPeriodicWave(pulseWave(d, i, true));
  }
  function init() {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ac = new AC({ latencyHint: 'interactive' });
    master = gain(0, ac.destination);
    limiter = ac.createDynamicsCompressor();
    limiter.connect(master);
    limiter.threshold.value = -13;
    limiter.knee.value = 8;
    limiter.ratio.value = 6.4;
    limiter.attack.value = 0.0038;
    limiter.release.value = 0.129;
    listener = gain(0, limiter);
    viewEQ = filter('lowpass', 16000, 0.468, listener);
    main = gain(0.92, viewEQ);
    const hp = filter('highpass', 28, 0.578, main);
    // Parallel, indirect path. The impulse response contains tiled-wall early
    // reflections followed by incoherent tails of different lengths on each side.
    const room = ac.createConvolver(),
      rt = 0.938,
      len = floor(ac.sampleRate * rt);
    const impulse = ac.createBuffer(2, len, ac.sampleRate);
    for (let s = 0; s < 2; s++) {
      const channel = impulse.getChannelData(s);
      let z = 0;
      for (let j = 0; j < len; j++) {
        const t = j / ac.sampleRate;
        z = 0.521 * z + 0.479 * (Math.random() * 2 - 1);
        channel[j] = t < 0.018 ? 0 : z * exp(-6.4 * t) * 0.33;
      }
      for (let k = 0; k < 8; k++) {
        let tick = floor(ac.sampleRate * (0.019 + k * 0.0137 + 0.0032 * s));
        channel[tick] = 0.92 * (k % 2 ? -1 : 1) * exp(-k * 0.36);
      }
    }
    room.buffer = impulse;
    room.connect(viewEQ);
    roomSend = gain(0, filter('lowpass', 5180, 0.6, room));
    main.connect(roomSend);
    noiseStore = ac.createBuffer(2, ac.sampleRate * 2, ac.sampleRate);
    for (let s = 0; s < 2; s++) {
      const n = noiseStore.getChannelData(s);
      for (let j = 0; j < n.length; j++) n[j] = Math.random() * 2 - 1;
    }
    bus = gain(0, hp);
    cutoff = filter('lowpass', 1880, 0.65, bus);
    const blend = gain();
    blend.connect(gain(0.19, cutoff));
    low = filter('lowpass', 192, 0.78, gain(1.29, cutoff));
    rasp = filter('bandpass', 628, 0.94, gain(0.592, cutoff));
    burn = filter('bandpass', 1850, 1.63, gain(0.263, cutoff));
    blend.connect(low);
    blend.connect(rasp);
    blend.connect(burn);
    const saturator = ac.createWaveShaper();
    saturator.curve = Float32Array.from({ length: 2049 }, (_, i) => Math.tanh((i / 1024 - 1) * 2.5) * 0.97);
    saturator.oversample = '2x';
    saturator.connect(blend);
    exciter = gain(0.72, saturator);
    fire = osc('sine', exciter, 28);
    sub = osc('sine', gain(0.486, exciter), 28);
    mechanical = osc('triangle', gain(0.067, cutoff));
    const jitter = ac.createBufferSource();
    jitter.buffer = noiseStore;
    jitter.loop = true;
    const vib = filter('lowpass', 21, 0.69, gain(63, sub.detune));
    jitter.connect(vib);
    jitter.start();
    jet = gain(0, hp);
    whistle = osc('sine', jet, 480);
    air = gain(0, hp);
    squeal = osc('triangle', air, 858);
    osc('sine', gain(27, squeal.frequency), 14);
    wind = rollingNoise(410, 'lowpass', 0.67);
    road = rollingNoise(174, 'bandpass', 0.88);
    scrub = rollingNoise(1700, 'bandpass', 1.86);
    turbo = rollingNoise(2330, 'bandpass', 2.57);
    rain = rollingNoise(3120, 'bandpass', 0.42);
    volume();
    setEngine();
  }
  function unlock() {
    if (!ac) {
      try {
        init();
      } catch {
        if (ac) ac.close().catch(() => {});
        ac = null;
        return;
      }
    }
    if (ac && ac.state !== 'running') ac.resume().catch(() => {});
  }
  function volume() {
    if (ac) fade(master.gain, prefs.mute ? 0 : clamp(prefs.volume) * 0.82, 0.018);
  }
  function focus(active) {
    if (!ac) return;
    if (active) setEngine();
    fade(listener.gain, active ? 1 : 0, active ? 0.105 : 0.043);
  }
  function tick() {
    if (!ac || (mode !== 'drive' && mode !== 'impact')) return;
    const p = car,
      c = config(),
      id = c.id,
      v = voices[id],
      n = p.rpm / c.limit,
      speed = clamp(p.u / 87);
    if (lastType !== id) setEngine();
    const f = p.rpm / 120,
      inside = visibleView === 2,
      back = visibleView < 2 || visibleView === 5;
    const intake = visibleView === 3 || visibleView === 4 || visibleView === 6;
    const shift = p.shift > 0,
      cut = shift || p.cut > 0,
      load = p.throttle * (p.tc ? 0.88 : 1);
    const factor = prefs.mute || c.electric ? 0 : (0.163 + 0.083 * n + 0.192 * load) * (cut ? 0.296 : 1);
    const timbre = n * (0.87 + load * 0.41);
    fade(fire.frequency, f, 0.017);
    fade(sub.frequency, f * (0.9956 + 0.0012 * cos(raceTime * 9.4)), 0.018);
    fade(mechanical.frequency, f * c.cyl * 2.008, 0.019);
    fade(bus.gain, factor * (back ? 1.11 : inside ? 0.82 : 0.91), cut ? 0.009 : 0.023);
    fade(exciter.gain, (0.686 + 0.542 * load) * v.grit + 0.245);
    fade(cutoff.frequency, 706 + max(0, timbre) * v.hi * (back ? 1 : 1.3) + load * 687);
    fade(low.frequency, v.lo + (0.58 + load * 0.242) * n * 241);
    fade(rasp.frequency, v.mid * (0.516 + 0.893 * n) + 110 * load);
    fade(burn.frequency, v.hi * (0.49 + 0.52 * n) + 172 * load);
    fade(viewEQ.frequency, inside ? 3940 + 965 * load : intake ? 14800 : 17800 - 2400 * underground, 0.142);
    fade(roomSend.gain, underground * (inside ? 0.291 : 0.587), 0.112);
    const blower = c.sound === 'SC V8';
    const induction = 1 + 0.16 * c.turbo;
    if (c.electric) {
      fade(whistle.frequency, 105 + 1250 * n, 0.032);
      fade(jet.gain, (0.017 + 0.045 * load) * ease(0, 3, p.u));
    } else {
      fade(whistle.frequency, blower ? 430 + 2550 * n : 555 + 2330 * p.spool + 205 * n, blower ? 0.019 : 0.082);
      fade(jet.gain, (blower ? 0.052 : 0.0097) * p.spool ** 2 * v.air * induction * (intake ? 1.89 : 1));
    }
    fade(turbo.pass.frequency, 1230 + 1820 * p.spool);
    fade(turbo.vol.gain, p.spool * 0.071 * v.air * induction);
    const slide = ease(0.04, 0.197, p.slip) * ease(2, 17, p.u);
    fade(scrub.vol.gain, slide * (0.185 - 0.054 * wetness) + p.abs * 0.056);
    fade(scrub.pass.frequency, 1120 + 372 * slide + 170 * sin(raceTime * 25));
    fade(air.gain, slide * 0.044 * (1 - 0.46 * wetness));
    fade(squeal.frequency, 632 + 237 * slide + 121 * speed + 41 * sin(raceTime * 47));
    fade(
      rain.vol.gain,
      wetness * (1 - underground) * (0.035 + 0.032 * storm + 0.032 * speed) * (inside ? 0.49 : 1),
      0.1,
    );
    fade(wind.vol.gain, (0.009 + 0.661 * speed ** 1.65) * (inside ? 0.51 : 1));
    fade(wind.pass.frequency, 265 + 340 * speed + 63 * sin(raceTime * 2.48));
    fade(road.vol.gain, clamp(1.7 * speed) * (0.254 + 0.134 * wetness) * (visibleView === 5 ? 0.149 * 10 : 1));
    fade(road.pass.frequency, 115 + 91 * speed);
  }
  function burst(amp, dur, f0, f1, delay = 0, pos = 0, q = 1, noise = true, attack = 0.002) {
    if (!ac || ac.state !== 'running' || prefs.mute || amp < 0.001) return;
    const now = ac.currentTime + delay;
    const pan = ac.createStereoPanner();
    pan.pan.value = clamp(pos, -1, 1);
    pan.connect(main);
    const g = gain(0.0001, pan);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(amp, now + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    let src, tone;
    if (noise) {
      src = ac.createBufferSource();
      src.buffer = noiseStore;
      const pass = filter('bandpass', f0, q, g);
      src.connect(pass);
      tone = pass.frequency;
    } else {
      src = ac.createOscillator();
      src.connect(g);
      tone = src.frequency;
    }
    tone.setValueAtTime(f0, now);
    tone.exponentialRampToValueAtTime(f1, now + dur * 0.72);
    if (noise) src.start(now, Math.random() * 0.7);
    else src.start(now);
    src.stop(now + dur + 0.011);
    src.onended = () => {
      pan.disconnect();
      src.disconnect();
      g.disconnect();
    };
  }
  function pop(a) {
    const tune = config().ecu;
    a *= 1 + 0.11 * tune;
    burst(0.78 * a, 0.093, 3580 + 440 * tune, 645, 0, 0.04, 0.42);
    burst(0.49 * a, 0.14, 178, 48, 0.003, 0, 0.72, false);
    burst(0.38 * a, 0.146, 1700, 128, 0.027, -0.09, 0.58);
  }
  function dump(s) {
    const c = config();
    if (c.sound === 'SC V8') return;
    const n = (c.sound === 'V6' ? 6 : 4) + floor(c.turbo / 2),
      amp = s * voices[c.id].air * (1 + 0.16 * c.turbo);
    burst(0.377 * amp, 0.388, 3550, 1090, 0, 0.1, 0.78, true, 0.025);
    for (let i = 0; i < n; i++)
      burst(
        amp * (0.285 - 0.028 * i),
        0.116,
        2426 - i * 132,
        1220,
        i * 0.046 + 0.004 * i * i,
        -0.097 * i,
        3.2,
        true,
        0.018,
      );
  }
  function wipe() {
    if (!ac || ac.currentTime - lastWipe < 0.248) return;
    lastWipe = ac.currentTime;
    burst(0.076, 0.121, 286, 92, 0, 0, 0.94, false);
    burst(0.115, 0.461, 1430, 496, 0.018, 0.062, 0.48, true, 0.136);
  }
  function crash(hard) {
    if (hard) {
      burst(0.612, 0.645, 147, 38, 0, 0, 0.76, false);
      burst(1.67, 0.78, 2100, 151, 0, 0, 0.54);
      for (let i = 0; i < 9; i++)
        burst(0.53, 0.197, 1410 + Math.random() * 5600, 780, 0.017 + i * 0.043, Math.random() * 1.8 - 0.9, 1.7);
    } else {
      burst(0.39, 0.265, 3420, 1270, 0, 0, 0.96);
      burst(0.28, 0.215, 641, 212, 0.017, -0.1, 0.46);
      burst(0.084, 0.139, 1171, 852, 0.01, 0, 0.71, false);
    }
  }
  function flyby(dx, relative, height) {
    if (!ac || abs(dx) > 12 || ac.currentTime - lastFly < 0.067) return;
    lastFly = ac.currentTime;
    const distance = max(1.61, abs(dx)),
      spd = clamp(relative / 340, 0, 0.44);
    const amp = clamp(relative / 32) * clamp(3.33 / distance, 0.13, 1) * (0.65 + height * 0.257);
    const pan = sign(dx) * clamp(0.47 + 2.5 / distance, 0.45, 0.97),
      d = clamp(16 / relative, 0.37, 1.17);
    const shift = 1 / (1 - spd);
    burst(0.543 * amp, d, 945 * shift, 574 / (1 + spd), 0, pan, 0.58, true, d * 0.277);
    burst(0.096 * amp, d, 186 * shift, 178 / (1 + spd), 0.02, pan, 1, false, d * 0.285);
  }
  function horn(side) {
    for (const f of [380, 480]) {
      burst(0.155, 0.39, f, f * 0.982, 0.067, side * 0.66, 1, false, 0.042);
      burst(0.064, 0.34, f * 2, f * 1.97, 0.072, side * 0.66, 1, false, 0.04);
    }
  }
  function bump(force, scrape) {
    const a = 0.4 + 0.6 * force;
    burst(0.53 * a, 0.23, 153, 44, 0, 0, 0.9, false);
    burst(0.77 * a, 0.3, 1030, 209, 0, 0, 0.57);
    if (scrape) {
      burst(0.57 * a, 0.51, 4830, 1230, 0, -0.2, 1.6);
      burst(0.14 * a, 0.29, 1838, 1375, 0.024, 0.2, 1, false);
    }
  }
  function thunder() {
    // Delay the low end to suggest distance from the flash.
    burst(1.88, 1.23, 211, 61, 0.66, -0.45, 0.64, true, 0.066);
    burst(1.66, 1.28, 125, 42, 1.12, 0.39, 0.58, true, 0.23);
    burst(0.154, 2.46, 57, 33, 0.89, 0.06, 1, false, 0.27);
  }
  return { unlock, volume, focus, tick, pop, dump, crash, flyby, wipe, horn, bump, thunder };
})();
