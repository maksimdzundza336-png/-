import { electricEnds } from './electric.js';
import { vanBody } from './van.js';
import {
  T,
  sign,
  PI,
  TAU,
  C,
  sin,
  cos,
  abs,
  min,
  max,
  sqrt,
  pow,
  hypot,
  clamp,
  lerp,
  ease,
  ramp,
  bell,
  sqr,
  range,
  profile,
  cached,
  makeTex,
  textCenter,
  group,
  std,
  lit,
  plastic,
  box,
  oval,
  cyl,
  hoop,
  sheet,
  beam,
  pipe,
  surface,
  panel,
  warp,
  batch,
  halo,
  shader,
  vWorld,
  refine,
} from './core.js';

const auto8 = [5, 3.2, 2.14, 1.72, 1.314, 1, 0.823, 0.64];
const auto9 = [5.354, 3.243, 2.252, 1.636, 1.211, 1, 0.865, 0.717, 0.601];
const sport8 = [4.714, 3.143, 2.106, 1.667, 1.285, 1, 0.839, 0.667];

// Metres, kg, N·m. Profile samples are torque fractions at crank rpm.
// Cabin dimensions: windscreen bases, roof ends, nose height and roof width fraction.
// style selects a family of grilles and lenses; id is the persistent garage key.
export const cars = [
  {
    brand: 'Aureld',
    name: 'Vela 36',
    short: 'Vela 36',
    price: 0,
    style: 0,
    sound: 'I6',
    engine: '3.0L Turbo I6',
    hp: 382,
    nm: 500,
    drive: 'AWD',
    mass: 1790,
    L: 4.714,
    W: 1.827,
    H: 1.44,
    wb: 2.851,
    ax: -0.05,
    r: 0.342,
    paint: 1,
    rim: 2,
    cabin: [-1, 1.54, -0.221, 0.795, 0.837, 0.684],
    sedan: true,
    gears: auto8,
    fd: 2.81,
    limit: 7000,
    idle: 730,
    red: 6750,
    cyl: 6,
    bias: 0.39,
    cd: 0.616,
    mu: 1.06,
    boost: 1.14,
    steer: 1,
    weight: 0.532,
    curve: [
      [0, 0.32],
      [1100, 0.71],
      [1850, 1],
      [5000, 1],
      [5800, 0.935],
      [6500, 0.825],
      [7000, 0.725],
    ],
  },
  {
    brand: 'Kuro',
    name: 'Sazan',
    short: 'Sazan',
    price: 0,
    style: 6,
    sound: 'V6',
    engine: '3.7L Naturally Aspirated V6',
    hp: 332,
    nm: 366,
    drive: 'RWD',
    mass: 1496,
    L: 4.25,
    W: 1.845,
    H: 1.315,
    wb: 2.55,
    ax: -0.019,
    r: 0.335,
    paint: 7,
    rim: 3,
    cabin: [-0.952, 1.445, -0.157, 0.49, 0.702, 0.635],
    gears: [3.794, 2.324, 1.624, 1.271, 1, 0.794],
    fd: 3.692,
    limit: 7600,
    idle: 830,
    red: 7430,
    cyl: 6,
    bias: 0,
    cd: 0.618,
    mu: 1.08,
    boost: 0,
    steer: 1.16,
    weight: 0.539,
    curve: [
      [0, 0.38],
      [1250, 0.57],
      [2200, 0.76],
      [4050, 0.92],
      [5200, 1],
      [6250, 0.971],
      [7000, 0.918],
      [7600, 0.821],
    ],
  },
  {
    brand: 'Aureld',
    name: 'Vela R',
    short: 'Vela R',
    price: 6200,
    style: 1,
    sound: 'I6',
    engine: '3.0L Twin-Turbo I6',
    hp: 510,
    nm: 650,
    drive: 'RWD',
    mass: 1730,
    L: 4.8,
    W: 1.913,
    H: 1.408,
    wb: 2.86,
    ax: -0.065,
    r: 0.35,
    paint: 2,
    rim: 2,
    cabin: [-0.955, 1.585, -0.205, 0.826, 0.831, 0.665],
    sedan: true,
    gears: auto8,
    fd: 3.15,
    limit: 7300,
    idle: 840,
    red: 7070,
    cyl: 6,
    bias: 0,
    cd: 0.73,
    mu: 1.14,
    boost: 1.65,
    steer: 1.12,
    weight: 0.526,
    curve: [
      [0, 0.33],
      [1450, 0.54],
      [2300, 0.84],
      [2750, 1],
      [5500, 1],
      [6250, 0.885],
      [7000, 0.78],
      [7300, 0.7],
    ],
  },
  {
    brand: 'Aureld',
    name: 'Vyr Coupe',
    short: 'Vyr',
    price: 12500,
    style: 1,
    sound: 'I6',
    engine: '3.0L Twin-Turbo I6',
    hp: 550,
    nm: 650,
    drive: 'RWD',
    mass: 1625,
    L: 4.794,
    W: 1.921,
    H: 1.383,
    wb: 2.857,
    ax: -0.06,
    r: 0.355,
    paint: 6,
    rim: 1,
    cabin: [-0.98, 1.724, -0.218, 0.612, 0.809, 0.64],
    gears: auto8,
    fd: 3.15,
    limit: 7350,
    idle: 890,
    red: 7160,
    cyl: 6,
    bias: 0,
    cd: 0.72,
    mu: 1.21,
    boost: 2.1,
    steer: 1.16,
    weight: 0.519,
    curve: [
      [0, 0.33],
      [1450, 0.54],
      [2300, 0.84],
      [2750, 1],
      [5950, 1],
      [6250, 0.946],
      [7000, 0.844],
      [7350, 0.75],
    ],
  },
  {
    brand: 'Aureld',
    name: 'Arden XR',
    short: 'Arden XR',
    price: 17400,
    style: 0,
    sound: 'V8',
    engine: '4.4L Twin-Turbo V8',
    hp: 635,
    nm: 750,
    drive: 'AWD',
    mass: 1825,
    L: 5,
    W: 1.948,
    H: 1.453,
    wb: 2.982,
    ax: -0.045,
    r: 0.358,
    paint: 0,
    rim: 0,
    cabin: [-0.99, 1.677, -0.196, 0.856, 0.855, 0.665],
    sedan: true,
    gears: auto8,
    fd: 3.15,
    limit: 7200,
    idle: 760,
    red: 6860,
    cyl: 8,
    bias: 0.34,
    cd: 0.7,
    mu: 1.13,
    boost: 1.5,
    steer: 0.98,
    weight: 0.539,
    curve: [
      [0, 0.37],
      [1100, 0.62],
      [1800, 0.94],
      [2200, 1],
      [5700, 1],
      [6250, 0.951],
      [6850, 0.852],
      [7200, 0.76],
    ],
  },
  {
    brand: 'Aureld',
    name: 'Ronel R',
    short: 'Ronel R',
    price: 21000,
    style: 0,
    sound: 'V8',
    engine: '4.4L Twin-Turbo V8',
    hp: 625,
    nm: 750,
    drive: 'AWD',
    mass: 1960,
    L: 4.867,
    W: 1.907,
    H: 1.362,
    wb: 2.827,
    ax: 0.008,
    r: 0.36,
    paint: 8,
    rim: 3,
    cabin: [-0.862, 1.742, -0.052, 0.752, 0.799, 0.653],
    gears: auto8,
    fd: 3.15,
    limit: 7200,
    idle: 760,
    red: 6850,
    cyl: 8,
    bias: 0.36,
    cd: 0.681,
    mu: 1.14,
    boost: 1.48,
    steer: 0.966,
    weight: 0.545,
    curve: [
      [0, 0.363],
      [1070, 0.641],
      [1750, 0.946],
      [2100, 1],
      [5550, 1],
      [6200, 0.942],
      [6900, 0.84],
      [7200, 0.76],
    ],
  },
  {
    brand: 'Arvion',
    name: 'Cinder',
    short: 'Cinder',
    price: 8400,
    style: 3,
    sound: 'V8',
    engine: '4.0L Biturbo V8',
    hp: 510,
    nm: 700,
    drive: 'RWD',
    mass: 1730,
    L: 4.756,
    W: 1.877,
    H: 1.401,
    wb: 2.84,
    ax: -0.065,
    r: 0.348,
    paint: 3,
    rim: 2,
    cabin: [-0.905, 1.527, -0.134, 0.742, 0.816, 0.676],
    sedan: true,
    gears: auto9,
    fd: 3.06,
    limit: 7050,
    idle: 810,
    red: 6710,
    cyl: 8,
    bias: 0,
    cd: 0.693,
    mu: 1.114,
    boost: 1.28,
    steer: 1.074,
    weight: 0.535,
    curve: [
      [0, 0.407],
      [1200, 0.72],
      [1750, 1],
      [4400, 1],
      [5500, 0.93],
      [6200, 0.82],
      [7050, 0.68],
    ],
  },
  {
    brand: 'Arvion',
    name: 'Ember 8',
    short: 'Ember 8',
    price: 15200,
    style: 3,
    sound: 'V8',
    engine: '4.0L Biturbo V8',
    hp: 612,
    nm: 850,
    drive: 'AWD',
    mass: 1880,
    L: 4.986,
    W: 1.928,
    H: 1.456,
    wb: 2.94,
    ax: -0.03,
    r: 0.357,
    paint: 9,
    rim: 2,
    cabin: [-1.065, 1.632, -0.166, 0.775, 0.854, 0.665],
    sedan: true,
    gears: auto9,
    fd: 3.07,
    limit: 7050,
    idle: 750,
    red: 6660,
    cyl: 8,
    bias: 0.31,
    cd: 0.686,
    mu: 1.09,
    boost: 1.45,
    steer: 0.96,
    weight: 0.556,
    curve: [
      [0, 0.41],
      [1300, 0.61],
      [2000, 0.86],
      [2500, 1],
      [4500, 1],
      [5700, 0.892],
      [6400, 0.793],
      [7050, 0.65],
    ],
  },
  {
    brand: 'Arvion',
    name: 'Lumen GT',
    short: 'Lumen GT',
    price: 24700,
    style: 3,
    sound: 'V8',
    engine: '4.0L Biturbo V8',
    hp: 639,
    nm: 900,
    drive: 'AWD',
    mass: 2045,
    L: 5.054,
    W: 1.953,
    H: 1.442,
    wb: 2.951,
    ax: -0.03,
    r: 0.367,
    paint: 0,
    rim: 1,
    cabin: [-0.908, 1.884, -0.108, 0.713, 0.814, 0.651],
    sedan: true,
    gears: auto9,
    fd: 3.27,
    limit: 7100,
    idle: 800,
    red: 6810,
    cyl: 8,
    bias: 0.34,
    cd: 0.659,
    mu: 1.143,
    boost: 1.53,
    steer: 1.01,
    weight: 0.544,
    curve: [
      [0, 0.397],
      [1300, 0.61],
      [2060, 0.907],
      [2500, 1],
      [4500, 1],
      [5700, 0.878],
      [6400, 0.773],
      [7100, 0.647],
    ],
  },
  {
    brand: 'Vandor',
    name: 'Rime Tour',
    short: 'Rime Tour',
    price: 15800,
    style: 5,
    sound: 'V8',
    engine: '4.0L Twin-Turbo V8',
    hp: 600,
    nm: 800,
    drive: 'AWD',
    mass: 2075,
    L: 4.995,
    W: 1.951,
    H: 1.487,
    wb: 2.93,
    ax: 0.051,
    r: 0.368,
    paint: 10,
    rim: 3,
    cabin: [-1.08, 1.913, -0.242, 1.637, 0.846, 0.733],
    sedan: true,
    gears: sport8,
    fd: 3.204,
    limit: 6850,
    idle: 740,
    red: 6510,
    cyl: 8,
    bias: 0.4,
    cd: 0.773,
    mu: 1.1,
    boost: 1.36,
    steer: 0.918,
    weight: 0.568,
    curve: [
      [0, 0.42],
      [1100, 0.607],
      [1700, 0.922],
      [2050, 1],
      [4500, 1],
      [5500, 0.958],
      [6150, 0.85],
      [6850, 0.71],
    ],
  },
  {
    brand: 'Vandor',
    name: 'Skell S',
    short: 'Skell S',
    price: 21000,
    style: 5,
    sound: 'V8',
    engine: '4.0L Twin-Turbo V8',
    hp: 630,
    nm: 850,
    drive: 'AWD',
    mass: 1990,
    L: 5.002,
    W: 1.971,
    H: 1.412,
    wb: 2.934,
    ax: 0.044,
    r: 0.367,
    paint: 6,
    rim: 2,
    cabin: [-1.06, 1.815, -0.191, 0.735, 0.811, 0.665],
    sedan: true,
    gears: sport8,
    fd: 3.204,
    limit: 6900,
    idle: 740,
    red: 6560,
    cyl: 8,
    bias: 0.39,
    cd: 0.642,
    mu: 1.13,
    boost: 1.47,
    steer: 0.927,
    weight: 0.564,
    curve: [
      [0, 0.4],
      [1200, 0.58],
      [1950, 0.93],
      [2300, 1],
      [4900, 1],
      [6000, 0.867],
      [6550, 0.782],
      [6900, 0.683],
    ],
  },
  {
    brand: 'Zuffen',
    name: 'Hauk R',
    short: 'Hauk R',
    price: 39000,
    style: 2,
    sound: 'Flat-6',
    engine: '4.0L Naturally Aspirated Flat-6',
    hp: 525,
    nm: 465,
    drive: 'RWD',
    mass: 1450,
    L: 4.57,
    W: 1.943,
    H: 1.304,
    wb: 2.457,
    ax: 0.003,
    r: 0.365,
    paint: 4,
    rim: 3,
    cabin: [-1.12, 1.53, -0.351, 0.537, 0.665, 0.665],
    gears: [3.75, 2.38, 1.72, 1.34, 1.11, 0.96, 0.84],
    fd: 4.19,
    limit: 9000,
    idle: 1120,
    red: 8870,
    cyl: 6,
    bias: 0,
    cd: 0.83,
    mu: 1.28,
    boost: 0,
    steer: 1.12,
    weight: 0.412,
    curve: [
      [0, 0.33],
      [1500, 0.59],
      [3500, 0.753],
      [5000, 0.89],
      [6300, 1],
      [7400, 0.98],
      [8500, 0.936],
      [9000, 0.85],
    ],
  },
  {
    brand: 'Zuffen',
    name: 'Hauk T',
    short: 'Hauk T',
    price: 44600,
    style: 2,
    sound: 'Flat-6',
    engine: '3.8L Twin-Turbo Flat-6',
    hp: 650,
    nm: 800,
    drive: 'AWD',
    mass: 1650,
    L: 4.535,
    W: 1.9,
    H: 1.303,
    wb: 2.45,
    ax: -0.02,
    r: 0.354,
    paint: 11,
    rim: 2,
    cabin: [-1.12, 1.543, -0.304, 0.664, 0.672, 0.684],
    gears: [4.89, 3.17, 2.15, 1.56, 1.18, 0.94, 0.76, 0.61],
    fd: 3.02,
    limit: 7200,
    idle: 830,
    red: 7030,
    cyl: 6,
    bias: 0.29,
    cd: 0.654,
    mu: 1.227,
    boost: 1.55,
    steer: 1.089,
    weight: 0.389,
    curve: [
      [0, 0.375],
      [1100, 0.516],
      [2150, 0.887],
      [2500, 1],
      [4000, 1],
      [5300, 0.97],
      [6750, 0.85],
      [7200, 0.769],
    ],
  },
  {
    brand: 'Kuro',
    name: 'Kage X',
    short: 'Kage X',
    price: 29400,
    style: 4,
    sound: 'V6',
    engine: '3.8L Twin-Turbo V6',
    hp: 600,
    nm: 652,
    drive: 'AWD',
    mass: 1720,
    L: 4.69,
    W: 1.918,
    H: 1.366,
    wb: 2.78,
    ax: 0.04,
    r: 0.364,
    paint: 5,
    rim: 1,
    cabin: [-0.97, 1.537, -0.22, 0.802, 0.743, 0.665],
    gears: [4.05, 2.38, 1.72, 1.33, 1.09, 0.88, 0.745],
    fd: 3.7,
    limit: 7200,
    idle: 920,
    red: 7000,
    cyl: 6,
    bias: 0.4,
    cd: 0.66,
    mu: 1.19,
    boost: 1.69,
    steer: 1.025,
    weight: 0.539,
    curve: [
      [0, 0.34],
      [1450, 0.51],
      [2450, 0.83],
      [3600, 1],
      [5800, 1],
      [6750, 0.963],
      [7200, 0.853],
    ],
  },
  {
    brand: 'Aoki',
    name: 'Tsurugi',
    short: 'Tsurugi',
    price: 6700,
    style: 7,
    sound: 'I6',
    engine: '3.0L Turbo I6',
    hp: 382,
    nm: 500,
    drive: 'RWD',
    mass: 1520,
    L: 4.379,
    W: 1.854,
    H: 1.292,
    wb: 2.47,
    ax: 0.036,
    r: 0.34,
    paint: 12,
    rim: 3,
    cabin: [-0.78, 1.437, -0.079, 0.583, 0.69, 0.592],
    gears: auto8,
    fd: 3.154,
    limit: 7150,
    idle: 795,
    red: 6840,
    cyl: 6,
    bias: 0,
    cd: 0.634,
    mu: 1.152,
    boost: 1.21,
    steer: 1.12,
    weight: 0.51,
    curve: [
      [0, 0.352],
      [1150, 0.74],
      [1850, 1],
      [5000, 1],
      [5800, 0.934],
      [6500, 0.829],
      [7150, 0.689],
    ],
  },
  {
    brand: 'Irondale',
    name: 'Raze Widebody',
    short: 'Raze',
    price: 19200,
    style: 8,
    sound: 'SC V8',
    engine: '6.2L Supercharged V8',
    hp: 717,
    nm: 889,
    drive: 'RWD',
    mass: 2017,
    L: 5.027,
    W: 1.989,
    H: 1.457,
    wb: 2.951,
    ax: 0.014,
    r: 0.361,
    paint: 13,
    rim: 1,
    cabin: [-1.045, 1.418, -0.312, 0.838, 0.945, 0.725],
    gears: [4.71, 3.14, 2.1, 1.67, 1.29, 1, 0.84, 0.67],
    fd: 2.62,
    limit: 6450,
    idle: 790,
    red: 6210,
    cyl: 8,
    bias: 0,
    cd: 0.861,
    mu: 1.107,
    boost: 0.8,
    steer: 0.932,
    weight: 0.563,
    curve: [
      [0, 0.446],
      [1200, 0.63],
      [2260, 0.837],
      [3370, 0.932],
      [4500, 1],
      [5200, 0.987],
      [6000, 0.958],
      [6450, 0.878],
    ],
  },
  {
    brand: 'Altovio',
    name: 'Scoria',
    short: 'Scoria',
    price: 56800,
    style: 9,
    sound: 'V10',
    engine: '5.2L Naturally Aspirated V10',
    hp: 640,
    nm: 565,
    drive: 'RWD',
    mass: 1479,
    L: 4.567,
    W: 1.933,
    H: 1.165,
    wb: 2.62,
    ax: -0.072,
    r: 0.35,
    paint: 14,
    rim: 1,
    cabin: [-1.397, 1.132, -0.437, 0.35, 0.581, 0.641],
    gears: [3.13, 2.59, 1.88, 1.4, 1.1, 0.9, 0.72],
    fd: 4.458,
    limit: 8650,
    idle: 1030,
    red: 8510,
    cyl: 10,
    bias: 0,
    cd: 0.684,
    mu: 1.247,
    boost: 0,
    steer: 1.152,
    weight: 0.41,
    curve: [
      [0, 0.36],
      [1950, 0.595],
      [3750, 0.782],
      [5550, 0.911],
      [6500, 1],
      [7450, 0.99],
      [8000, 0.994],
      [8650, 0.861],
    ],
  },
  {
    brand: 'Montelli',
    name: 'Freccia',
    short: 'Freccia',
    price: 65000,
    style: 10,
    sound: 'Italian V8',
    engine: '3.9L Twin-Turbo V8',
    hp: 720,
    nm: 770,
    drive: 'RWD',
    mass: 1385,
    L: 4.605,
    W: 1.975,
    H: 1.206,
    wb: 2.65,
    ax: -0.048,
    r: 0.351,
    paint: 5,
    rim: 4,
    cabin: [-1.311, 1.321, -0.418, 0.383, 0.611, 0.621],
    gears: [3.334, 2.285, 1.728, 1.369, 1.115, 0.875, 0.642],
    fd: 4.375,
    limit: 8150,
    idle: 970,
    red: 7960,
    cyl: 8,
    bias: 0,
    cd: 0.659,
    mu: 1.268,
    boost: 1.53,
    steer: 1.157,
    weight: 0.415,
    curve: [
      [0, 0.333],
      [1530, 0.571],
      [2200, 0.79],
      [3000, 1],
      [4600, 0.983],
      [6000, 0.957],
      [7350, 0.888],
      [8000, 0.825],
      [8150, 0.763],
    ],
  },
  {
    brand: 'Voryn',
    name: 'Flux S',
    short: 'Flux S',
    price: 38000,
    style: 1,
    sedan: true,
    electric: true,
    sound: 'EV',
    engine: 'Dual Motor Electric',
    hp: 510,
    nm: 740,
    drive: 'AWD',
    mass: 1851,
    L: 4.72,
    W: 1.85,
    H: 1.443,
    wb: 2.875,
    ax: -0.005,
    r: 0.336,
    paint: 5,
    rim: 4,
    cabin: [-1.31, 1.58, -0.47, 0.59, 0.621, 0.686],
    gears: [1],
    fd: 9,
    limit: 18500,
    idle: 0,
    red: 17400,
    cyl: 0,
    bias: 0.42,
    cd: 0.51,
    mu: 1.14,
    boost: 0,
    steer: 1.06,
    weight: 0.48,
  },
  {
    brand: 'Renoir',
    name: 'Cargo',
    short: 'Cargo',
    price: 3000,
    style: 0,
    van: true,
    sound: 'Diesel',
    engine: '2.0L Turbo Diesel',
    hp: 170,
    nm: 380,
    drive: 'FWD',
    mass: 2110,
    L: 5.08,
    W: 1.956,
    H: 1.971,
    wb: 3.098,
    ax: 0.033,
    r: 0.343,
    paint: 6,
    rim: 1,
    cabin: [-1.91, 2.39, -1.14, 2.16, 0.94, 0.89],
    gears: [3.73, 2.105, 1.344, 0.971, 0.731, 0.59],
    fd: 4.19,
    limit: 4850,
    idle: 815,
    red: 4450,
    cyl: 4,
    bias: 1,
    cd: 1.05,
    mu: 0.9,
    boost: 1.4,
    steer: 0.84,
    weight: 0.6,
    curve: [
      [0, 0.28], [820, 0.485], [1500, 0.925], [1750, 1],
      [2600, 1], [3500, 0.86], [4200, 0.74], [4850, 0.51],
    ],
  },
];
cars.forEach((c, i) => (c.id = i));

export const colors = [
  ['Mineral Graphite', 0x626e78],
  ['Midnight Sapphire', 0x19457e],
  ['Fjord Green', 0x09684e],
  ['Carbon Black', 0x21252b],
  ['Chalk White', 0xe1e1d7],
  ['Signal Red', 0xbd190e],
  ['Glacier Silver', 0xb4bcc4],
  ['Solar Orange', 0xd86321],
  ['Strait Blue', 0x23598e],
  ['Polar White', 0xeaeff3],
  ['Quarry Grey', 0x90999c],
  ['Aventurine', 0x466760],
  ['Nitro Yellow', 0xe4ad15],
  ['Plum Mist', 0x663e77],
  ['Fern Green', 0x759635],
];
export const rims = [
  ['Satin Bronze', 0x997b56],
  ['Jet Black', 0x25262a],
  ['Brushed Silver', 0xc1c6cb],
  ['Graphite', 0x656870],
  ['Polished Titanium', 0x99938a],
];
export const calipers = [
  ['Racing Red', 0xc71a19],
  ['Ceramic Gold', 0xf2ab16],
  ['Ultramarine', 0x125abb],
  ['Acid Green', 0xa5d628],
  ['Anthracite', 0x404347],
];
export const tints = [
  ['Factory', 0x5a6b78, 0.71],
  ['Clear', 0x99acb9, 0.44],
  ['Smoke', 0x384653, 0.82],
  ['Privacy', 0x121921, 0.96],
];
export const finishes = ['Metallic', 'Satin', 'Pearl', 'Gloss'];
const coatings = [
  { metalness: 0.58, roughness: 0.23, clearcoat: 1, clearcoatRoughness: 0.072, envMapIntensity: 1.64 },
  { metalness: 0.46, roughness: 0.46, clearcoat: 1, clearcoatRoughness: 0.26, envMapIntensity: 1.32 },
  { metalness: 0.39, roughness: 0.26, clearcoat: 1, clearcoatRoughness: 0.09, envMapIntensity: 1.72 },
  { metalness: 0.23, roughness: 0.165, clearcoat: 1, clearcoatRoughness: 0.055, envMapIntensity: 1.56 },
];
export function applyFinish({ m, appearance }, c) {
  const i = c.id,
    finish = appearance.finishes[i],
    rim = appearance.rims[i];
  m.paint.color.set(colors[appearance.paints[i]][1]);
  Object.assign(m.paint, coatings[finish]);
  m.paint.userData.finishIntensity = coatings[finish].envMapIntensity;
  m.alloy.color.set(rims[rim][1]);
  m.alloy.roughness = [0.373, 0.243, 0.295, 0.235, 0.144][rim];
  m.caliper.color.set(calipers[appearance.calipers[i]][1]);
  const [, tint, opacity] = tints[appearance.tints[i]];
  m.glass.color.set(tint).multiplyScalar(0.105);
  m.glass.opacity = opacity;
}

/* ── CAR ── */
// A half-body loft with wheel spats, rolled panel edges and separate greenhouse.
export function carbon() {
  return cached('cf', () =>
    makeTex(
      256,
      256,
      (c, w, h) => {
        for (let i = 0; i < 32; i++)
          for (let j = 0; j < 32; j++) {
            c.fillStyle = (i + j) % 4 < 2 ? '#191e22' : '#101317';
            c.fillRect(i * 8, j * 8, 8, 8);
            c.fillStyle = 'rgba(255,255,255,.03)';
            for (let k = 0; k < 4; k++) c.fillRect(i * 8 + k * 2, j * 8, 1, 8);
          }
      },
      true,
      true,
    ),
  );
}
export function paintMaterial(color) {
  const mat = new T.MeshPhysicalMaterial({
    color,
    ...coatings[0],
    side: T.DoubleSide,
  });
  mat.userData.wet = { value: 1 };
  mat.onBeforeCompile = (s) => {
    s.uniforms.dampCoat = mat.userData.wet;
    s.vertexShader =
      'varying vec3 localPaint;\n' +
      s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n localPaint=position;');
    s.fragmentShader =
      `uniform float dampCoat;
  varying vec3 localPaint;
  float flake(vec3 p){p=fract(p*.1031);p+=dot(p,p.yzx+33.33);return fract((p.x+p.y)*p.z);}
  ` +
      s.fragmentShader.replace(
        '#include <clearcoat_normal_fragment_maps>',
        `#include <clearcoat_normal_fragment_maps>
   vec3 coord=localPaint*142.;
   float footprint=max(length(dFdx(coord)),length(dFdy(coord)));
   // Keep the clearcoat reflection on the panel normal, above the metallic flakes.
   float grazing=1.-clamp(abs(dot(normal,normalize(vViewPosition))),0.,1.);
   diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.19,.235,.32),.28*metalnessFactor*grazing*grazing);
   if(footprint<1.4){
     float clarity=1.-smoothstep(.3,1.4,footprint);
     vec3 cell=fract(coord)-.5;
     float rnd=flake(floor(coord));
     float drop=(1.-smoothstep(.075,.28,length(cell)))*step(.63,rnd)*dampCoat*clarity;
     float speck=(flake(floor(coord*1.6))-.5)*(1.-smoothstep(.16,.68,footprint));
     float sparkle=((rnd-.5)*clarity+speck)*metalnessFactor;
     clearcoatNormal=normalize(clearcoatNormal+cell*drop*1.15);
     roughnessFactor=clamp(roughnessFactor-.12*sparkle,.09,1.);
     diffuseColor.rgb*=1.+sparkle*.29-drop*.26;
   }`,
      );
  };
  return mat;
}
const yellowLights = (c) => c.id === 3 || c.id === 4;
// Diffuser ribs in lens space. Average to a continuous strip below pixel size.
function ledLens(color, intensity) {
  const lens = lit(color, intensity);
  lens.onBeforeCompile = (s) => {
    s.vertexShader = 'varying vec2 lensUV;\n' + s.vertexShader.replace(
      '#include <begin_vertex>', '#include <begin_vertex>\n lensUV=position.xy*vec2(53.,84.);',
    );
    s.fragmentShader = 'varying vec2 lensUV;\n' + s.fragmentShader.replace(
      '#include <color_fragment>',
      `#include <color_fragment>
      vec2 ribs=abs(fract(lensUV)-.5);
      vec2 fade=1.-smoothstep(vec2(.18),vec2(.7),fwidth(lensUV));
      diffuseColor.rgb*=1.+dot(vec2(.075)-smoothstep(vec2(.34),vec2(.49),ribs)*.44,fade);`,
    );
  };
  return lens;
}
function carMaterials(c) {
  const paint = paintMaterial(0xffffff);
  const cf = std(0xffffff, 0.27, 0.42, { map: carbon() });
  cf.map.repeat.set(3, 3);
  const stripe = c.id === 4 ? 0xdcb169 : 0xb0b9c0;
  return {
    paint,
    cf,
    trim: std(0x101217, 0.27, 0.58),
    void: lit(0x050609),
    rubber: std(0x101216, 0.84, 0.01),
    piano: plastic(0x080b10, 0.17, 0.65, 1.35),
    chrome: std(0xc5cbd1, 0.185, 0.94, { envMapIntensity: 1.7 }),
    steel: std(0x7a838a, 0.3, 0.88),
    alloy: std(0xffffff, 0.255, 0.83, { envMapIntensity: 1.55 }),
    accent: std(stripe, 0.25, 0.84, { envMapIntensity: 1.56 }),
    caliper: plastic(0xcc1615, 0.32, 0.4),
    seat: std(0x161a1f, 0.82, 0.04),
    glass: new T.MeshPhysicalMaterial({
      color: 0x0c1b27,
      roughness: 0.105,
      metalness: 0.06,
      ior: 1.52,
      clearcoat: 0.78,
      clearcoatRoughness: 0.064,
      envMapIntensity: 1.35,
      transparent: true,
      opacity: 0.77,
      side: T.FrontSide,
      depthWrite: false,
    }),
    redGlass: plastic(0x73000c, 0.105, 0.36, 1.38),
    blackGlass: plastic(0x091420, 0.085, 0.42, 1.25),
    tail: ledLens(0xff1221, 2.8),
    brake: ledLens(0x5b0105, 0.8),
    drl: ledLens(yellowLights(c) ? 0xffc92c : 0xddf3ff, 3.65),
    beam: ledLens(0xedf5ff, 2.8),
    blinker: [lit(0x47230b, 0.45), lit(0x47230b, 0.45)],
    calLight: lit(0xff4d13, 0.9),
  };
}
function layout(c) {
  const [windowFront, windowBack, roofFront, roofBack, nose, roofWidth] = c.cabin;
  const i = c.style,
    rs = i === 2,
    kage = i === 4,
    sport = i === 5,
    sedan = !!c.sedan,
    midEngine = i >= 9;
  const front = c.ax - c.wb / 2,
    back = c.ax + c.wb / 2,
    w = c.W / 2,
    l = c.L / 2;
  const h = c.H,
    r = c.r,
    skirt = midEngine ? 0.104 : rs ? 0.115 : i === 8 ? 0.148 : 0.128;
  const hood = c.electric
    ? [
        [-1, nose],
        [-0.952, 0.711],
        [-0.837, 0.813],
        [-0.625, 0.895],
        [-0.411, 0.93],
        [-0.15, 0.945],
        [0.25, 0.987],
        [0.58, 1.042],
        [0.82, 1.066],
        [0.952, 1.048],
        [1, 1.053],
      ]
    : midEngine
    ? [
        [-1, nose],
        [-0.93, 0.665],
        [-0.79, 0.731],
        [-0.56, 0.795],
        [-0.26, 0.803],
        [0.17, 0.781],
        [0.54, 0.874],
        [0.79, 0.909],
        [1, 0.854],
      ]
    : i === 8
      ? [
          [-1, nose],
          [-0.9, 0.973],
          [-0.66, 1.022],
          [-0.41, 1.027],
          [0.4, 1.071],
          [0.76, 1.086],
          [1, 1.054],
        ]
      : rs
        ? [
            [-1, nose],
            [-0.88, 0.753],
            [-0.67, 0.848],
            [-0.45, 0.888],
            [0, 0.893],
            [0.46, 0.916],
            [0.82, 0.895],
            [1, 0.822],
          ]
        : [
            [-1, nose],
            [-0.933, 0.908 - (1.45 - h) * 0.8],
            [-0.77, 0.952 - (1.45 - h) * 0.62],
            [-0.472, 0.991 - (1.45 - h) * 0.5],
            [-0.33, 0.999 - (1.45 - h) * 0.5],
            [0, 0.994 - (1.45 - h) * 0.43],
            [0.36, 1.015 - (1.45 - h) * 0.32],
            [0.65, 1.037 - (1.45 - h) * 0.44],
            [0.926, 1.023 - (1.45 - h) * 0.67],
            [1, 0.993 - (1.45 - h) * 0.68],
          ];
  const top = (z) => profile(hood, z / l);
  const waist = midEngine ? 0.892 : rs || i === 7 ? 0.923 : i === 8 ? 0.949 : 0.954;
  const widthProfile = [
    [-1, c.electric ? 0.915 : midEngine ? 0.931 : 0.951],
    [-0.94, c.electric ? 0.956 : 0.978],
    [front / l, 1],
    [-0.375, 0.973],
    [0, waist],
    [0.28, waist + 0.012],
    [back / l, 1.006],
    [0.85, 0.991],
    [1, 0.954],
  ];
  const width = (z) => w * profile(widthProfile, z / l);
  const dist = (z) => min(abs(z - front), abs(z - back)),
    lip = r + 0.021;
  const base = (z) => {
    let d = dist(z);
    return d < lip ? r + 0.008 + sqrt(max(0, lip * lip - d * d)) : lerp(r + 0.008, skirt, ease(lip, lip + 0.045, d));
  };
  const recess = (x, y) => {
    let a = abs(x) / (0.946 * w);
    return (
      (i === 8 ? 0.41 : 1) * (0.079 * a * a + 0.108 * pow(a, 6) + 0.071 * pow(a, 13)) + 0.035 * ease(0.41, skirt, y)
    );
  };
  const Z = (z, x, y) =>
    z - sign(z) * ease(0.784, 1, abs(z) / l) * (recess(x, y) + 0.039 * ease(top(z) - 0.079, top(z) + 0.01, y));
  const sideContour = [
    [0, -0.065],
    [0.048, -0.018],
    [0.087, -0.017],
    [0.115, -0.023],
    [0.174, -0.034],
    [0.24, -0.038],
    [0.46, -0.03],
    [0.615, -0.021],
    [0.719, -0.011],
    [0.77, -0.002],
    [0.785, 0.001],
    [0.808, 0.003],
    [0.859, 0.002],
    [0.936, -0.008],
    [1, -0.038],
  ];
  function SX(z, y) {
    const a = base(z),
      p = clamp((y - a) / max(0.04, top(z) - 0.039 - a)),
      over = 1 - ease(0.18, 0.575, dist(z)),
      wy = profile(sideContour, p);
    return (
      width(z) +
      (i === 8 ? 0.041 : 0.016) * bell(dist(z) / 0.49) +
      lerp(wy, -0.034 * pow(p, 3) + 0.014 * (1 - p), over) +
      0.004 * bell((p - 0.78) / 0.12) * ease(0.34, 0.58, abs(z) / l)
    );
  }
  const side = (s, z, y, off = 0) => {
    const x = SX(z, y) + off;
    return [x * s, y, Z(z, x, y)];
  };
  function deck(z, u) {
    let a = abs(u),
      sideHeight = top(z) - 0.039;
    let x = u * SX(z, sideHeight),
      y = top(z) + 0.012 - 0.021 * a * a - 0.03 * pow(a, 14);
    let crown = bell((z - front) / 0.64);
    if (i === 8) y += 0.061 * bell((z - front) / 0.706) * ease(0.54, 0.372, a);
    const mask = ease(-l, -l + 0.2, z) * ease(-0.625, -1.115, z);
    y +=
      crown *
        bell((a - 0.822) / 0.157) *
        (rs ? 0.116 : midEngine ? 0.076 : !sedan ? 0.043 : 0.027) *
        ease(-l, -l + 0.17, z) *
        ease(1, 0.935, a) +
      mask * (c.electric ? 0.35 : 1) *
        (bell((a - (0.42 - 0.065 * (-z - 1))) / 0.061) * 0.019 + 0.014 * ease(0.29, 0.14, a));
    // A shallow channel separates the bonnet crease from each wheel arch.
    y -= mask * (sedan ? 0.011 : 0.019) * bell((a - 0.566 - 0.078 * (z + 1.5)) / 0.102);
    y +=
      (midEngine ? 0.067 : 0.039) *
      bell((a - 0.825) / 0.13) *
      bell((z - back) / 0.59) *
      ease(l, l - 0.18, z) *
      ease(1, 0.941, a);
    return [x, y, Z(z, x, y)];
  }

  const aLine = (v) => lerp(windowFront, roofFront, v) - (c.electric ? 0.014 : 0.065) * sin(PI * v) + 0.048 * pow(v, 8);
  const cLine = (v) => lerp(windowBack, roofBack, v) + (c.electric ? 0.011 : rs || sport ? 0.111 : 0.157) * sin(PI * v);
  const rearSet = (v) => (rs || sport ? 0.25 : kage ? 0.196 : 0.23) * (1 - 0.66 * v);
  const halfGlass = (z, v) =>
    lerp(width(z) * (midEngine ? 0.871 : 0.907), roofWidth * w, v) + 0.021 * sin(PI * v) - 0.008 * sqr(z - 0.28);
  const glassY = (z, v) =>
    lerp(top(z) - 0.021, h - 0.044 - (c.id === 9 ? 0.016 : 0.066) * sqr((z - 0.23) / 1.16), v) +
    (c.electric ? 0.067 : 0.009) * sin(PI * v);
  const glassPos = (s, z, v, off = 0) => [s * (halfGlass(z, v) + off), glassY(z, v), z];
  return {
    c,
    i,
    midEngine,
    rs,
    kage,
    sport,
    sedan,
    front,
    back,
    w,
    l,
    h,
    r,
    skirt,
    top,
    width,
    dist,
    lip,
    base,
    recess,
    Z,
    SX,
    side,
    deck,
    windowFront,
    windowBack,
    roofFront,
    roofBack,
    aLine,
    cLine,
    halfGlass,
    glassY,
    glassPos,
    rearSet,
  };
}
function coachwork(root, m, G) {
  const {
    c,
    i,
    midEngine,
    rs,
    kage,
    sport,
    sedan,
    w,
    l,
    r,
    front,
    back,
    side,
    deck,
    base,
    skirt,
    lip,
    top,
    width,
    SX,
  } = G;
  const lines = range(111, (k) => lerp(-l, l, k / 110));
  for (const z of [front, back]) {
    for (let k = 0; k <= 40; k++) lines.push(z - lip * cos((PI * k) / 40));
    for (const s of [-1, 1]) for (let j = 1; j <= 6; j++) lines.push(z + s * (lip + 0.009 * j));
  }
  lines.sort((a, b) => a - b);
  const stations = lines.filter((a, j) => !j || a - lines[j - 1] > 0.0001);
  const verts = [
    0, 0.028, 0.057, 0.084, 0.106, 0.13, 0.166, 0.236, 0.35, 0.49, 0.62, 0.714, 0.765, 0.788, 0.802, 0.818, 0.85, 0.903,
    0.944, 0.981, 1,
  ];
  for (const s of [-1, 1]) {
    surface(root, m.paint, stations.length - 1, verts.length - 1, (u, v, j, k) => {
      const z = stations[j],
        y = lerp(base(z), top(z) - 0.039, verts[k]);
      return side(s, z, y);
    });
    surface(root, m.paint, stations.length - 1, 2, (u, v, j) => {
      let z = stations[j],
        pt = side(s, z, base(z));
      pt[0] -= s * v * 0.064;
      pt[1] -= 0.006 * v;
      return pt;
    });
    for (const z of [front, back]) {
      const edge = (t, b, d) => {
        const a = t * PI,
          zz = z - (lip + b) * cos(a),
          y = r + 0.008 + (lip + b) * sin(a);
        return side(s, zz, y, d);
      };
      surface(root, m.paint, 68, 4, (u, v) => edge(u, 0.001 + 0.022 * v, 0.0035 + 0.003 * sin(v * PI)));
      surface(root, m.rubber, 48, 1, (u, v) => edge(u, 0, -0.02 - v * 0.32));
      cyl(root, m.void, s * 0.61, r + 0.003, z, lip, 0.052, 'x', 40);
      pipe(
        root,
        m.trim,
        range(49, (k) => edge(k / 48, 0, 0.0001)),
        0.0038,
        50,
      );
    }
    // Lower rocker extrusion and receding door character line
    const lz = front + lip + 0.06,
      rz = back - lip - 0.06;
    const rock = (z, t) => {
      const a = width(z),
        u = ramp(lz, rz, z);
      let h = 0.025 * pow(u, 5);
      return [s * (a + [-0.048, -0.018, 0.012, 0.015, -0.028][t]), [0.224, 0.157, 0.151, 0.12, 0.12][t] + h, z];
    };
    surface(root, m.paint, 28, 2, (u, v, j, k) => rock(lerp(lz, rz, u), k));
    surface(root, m.cf, 28, 2, (u, v, j, k) => rock(lerp(lz - 0.029, rz + 0.021, u), k + 2));
    pipe(
      root,
      kage ? m.caliper : m.piano,
      range(12, (k) => rock(lerp(lz, rz, k / 11), 3)),
      0.008,
    );
    const z0 = c.electric ? -0.903 : G.windowFront + 0.065,
      mid = c.electric ? 0.211 : sedan ? 0.247 : midEngine ? 0.451 : 0.711,
      end = min(1.4, G.windowBack - (sport ? 0.254 : 0.278));
    for (const [index, z] of [z0, mid, ...(sedan ? [end] : [])].entries()) {
      let arr = [];
      for (let k = 0; k <= 22; k++) {
        const v = k / 22;
        const zz =
          index === 0
            ? z - 0.067 * v + 0.067 * pow(v, 6)
            : index === 1
              ? z - 0.063 * v - 0.061 * v * v
              : z - 0.149 * v - 0.368 * ease(0, 0.82, v);
        const y = lerp(top(zz) - 0.032, skirt + 0.055, v);
        if (y >= base(zz) - 0.023) arr.push(side(s, zz, y, 0.0017));
      }
      if (arr.length > 1) pipe(root, m.void, arr, 0.0033, 26);
      if (index === 0) continue;
      let hz = z - (index === 1 ? 0.168 : 0.25),
        hy = top(hz) - 0.183;
      if (base(hz) > hy - 0.05) hy = base(hz) + 0.048;
      if (c.electric) {
        // Flush pivot handles follow the door skin, with a wider push pad at the rear.
        const handle = panel(root, m.piano, [
          [-0.094, -0.007], [-0.094, 0.006], [0.086, 0.012], [0.095, 0.008],
          [0.095, -0.014], [0.054, -0.016], [0.037, -0.008],
        ], 0.003, 0.002);
        warp(handle, (z, y, d) => side(s, hz + z, hy + y + z * 0.04, 0.005 + d));
        continue;
      }
      const x = SX(hz, hy);
      oval(root, m.trim, s * (x + 0.002), hy, hz, 0.009, 0.027, 0.084, 14);
      box(root, m.paint, s * (x + 0.016), hy + 0.003, hz, 0.031, 0.028, 0.177, 0.013, 2);
      box(root, m.chrome, s * (x + 0.032), hy + 0.012, hz, 0.001, 0.0025, 0.12);
    }
    pipe(
      root,
      m.void,
      range(26, (j) => {
        let z = lerp(z0, sedan ? min(rz, end) : mid, j / 25);
        return side(s, z, 0.195, 0.0025);
      }),
      0.0033,
    );
    // Fender relief, gill and motorsport trim
    const vz = front + lip + 0.122;
    if (c.electric) {
      const repeater = panel(root, m.piano, [
        [-0.063, 0.745], [0.046, 0.743], [0.046, 0.687], [0.022, 0.687], [-0.063, 0.732],
      ], 0.014, 0.003);
      warp(repeater, (z, y, d) => side(s, vz + z, y, 0.009 + d));
      pipe(root, m.blinker[s < 0 ? 0 : 1], [side(s, vz - 0.046, 0.739, 0.021), side(s, vz + 0.039, 0.738, 0.021)], 0.004);
    } else if (i < 2 || rs || kage) {
      let z = vz - 0.045;
      if (rs) z = back - lip - 0.12;
      const shape = rs
        ? [
            [0.135, 0.76],
            [0.145, 0.53],
            [0.016, 0.312],
            [-0.025, 0.331],
            [-0.023, 0.56],
            [-0.102, 0.762],
          ]
        : [
            [0.113, 0.743],
            [0.118, 0.716],
            [0.022, 0.681],
            [-0.061, 0.41],
            [-0.103, 0.418],
            [-0.088, 0.697],
            [-0.071, 0.737],
          ];
      const gill = panel(root, m.piano, shape, 0.009, 0.005);
      warp(gill, (x, y, b) => {
        let pos = side(s, z + x, y, 0.007 + b);
        return pos;
      });
      if (!rs) {
        box(root, m.accent, s * (SX(z, 0.721) + 0.019), 0.722, z + 0.008, 0.008, 0.009, 0.164, 0.003);
        box(root, m.caliper, s * (SX(z, 0.713) + 0.021), 0.709, z + 0.063, 0.008, 0.013, 0.02);
      }
    }
    if (midEngine || i === 7) {
      const z = back - lip - 0.121;
      const scoop = panel(
        root,
        m.piano,
        i === 9
          ? [
              [0.08, 0.74],
              [0.085, 0.333],
              [-0.034, 0.213],
              [-0.62, 0.198],
              [-0.324, 0.252],
            ]
          : [
              [0.07, 0.74],
              [0.074, 0.59],
              [-0.044, 0.416],
              [-0.366, 0.354],
              [-0.242, 0.429],
              [-0.145, 0.657],
            ],
        0.016,
        0.004,
      );
      warp(scoop, (x, y, b) => side(s, z + x, y, 0.014 + b));
      for (let j = 0; j < 3; j++) {
        const yy = 0.491 + 0.06 * j;
        pipe(root, m.cf, [side(s, z - 0.114, yy, 0.023), side(s, z + 0.071, yy + 0.027, 0.023)], 0.008);
      }
    }
    if (i === 8) {
      // A separate rolled extension follows the muscle car's wider track.
      for (const z of [front, back])
        surface(root, m.paint, 44, 6, (u, v) => {
          const r0 = lip + 0.061 * v;
          return side(s, z - r0 * cos(PI * u), r + 0.008 + r0 * sin(PI * u), 0.022 * (1 - v) + 0.013 * sin(v * PI));
        });
    }
    if (c.id === 11)
      for (let k = 0; k < 6; k++) {
        let z = front + 0.134 + k * 0.04;
        pipe(
          root,
          m.cf,
          range(12, (j) => deck(z, s * (0.7 + j * 0.019))).map(([x, y, z]) => [x, y + 0.009, z]),
          0.015,
          12,
        );
      }
  }
  // Bonnet and boot with sharp shut lines, panel crown and fender ridges
  const bonnetEnd = G.windowFront - 0.074,
    bootStart = G.windowBack + 0.192;
  surface(root, m.paint, 46, 72, (u, v) => deck(lerp(-l, bonnetEnd, u), v * 2 - 1));
  surface(root, m.paint, 20, 72, (u, v) => deck(lerp(bootStart, l, u), v * 2 - 1));
  for (let s of [-1, 1])
    surface(root, m.paint, 66, 10, (u, v) => deck(lerp(bonnetEnd, bootStart, u), s * lerp(0.761, 1, v)));
  const shelf = min(0.862, top(0) - 0.09);
  box(root, m.rubber, 0, shelf, (bonnetEnd + bootStart) * 0.5, 1.685, 0.079, bootStart - bonnetEnd + 0.081, 0.033, 2);
  box(root, m.seat, 0, shelf + 0.038, bonnetEnd + 0.225, 1.575, 0.055, 0.565, 0.027);
  for (let s of [-1, 1])
    box(root, m.rubber, s * 0.731, shelf + 0.046, 0.267, 0.219, 0.061, bootStart - bonnetEnd, 0.031);
  for (const s of [-1, 1]) {
    pipe(
      root,
      m.void,
      range(44, (k) => {
        let a = k / 43,
          z = lerp(-l + 0.075, G.windowFront - 0.1, a);
        let pt = deck(z, s * (0.578 + 0.204 * a + 0.015 * sin(a * PI)));
        pt[1] += 0.002;
        return pt;
      }),
      0.0035,
      48,
    );
    pipe(
      root,
      m.void,
      range(22, (k) => {
        let a = k / 21,
          z = lerp(G.windowBack - 0.1, l - 0.033, a);
        return deck(z, s * (0.76 - 0.15 * a));
      }),
      0.0038,
      24,
    );
    if (kage || c.id === 11 || (i === 1 && !c.electric) || i === 8) {
      for (let j = 0; j < (rs ? 2 : 1); j++) {
        const z = rs ? -1.556 + j * 0.23 : kage ? -1.651 : -1.439;
        surface(root, m.piano, 15, 6, (u, v) => {
          let pt = deck(z + 0.22 * v, s * (0.204 + 0.133 * u + 0.091 * v));
          pt[1] += 0.006 + 0.018 * sin(PI * v);
          return pt;
        });
      }
    }
  }
  pipe(
    root,
    m.trim,
    range(53, (j) => deck(-l + 0.073, 0.625 * (j / 26 - 1))),
    0.003,
    54,
  );
  box(root, m.void, 0, 0.19, 0, w * 1.45, 0.14, l * 1.84, 0.051);
  box(root, m.seat, 0, shelf - 0.179, 0.177, 1.405, 0.416, 2.839, 0.146, 2);
  if (midEngine) {
    // Vented engine cover and paired buttresses behind the rear glass.
    const start = bootStart + 0.012;
    surface(root, m.blackGlass, 16, 12, (u, v) => {
      const p = deck(lerp(start, l - 0.209, u), (0.593 - 0.077 * u) * (v * 2 - 1));
      p[1] += 0.021 + 0.072 * (1 - u);
      return p;
    });
    for (let k = 0; k < 7; k++) {
      const q = k / 7,
        p = deck(lerp(start, l - 0.23, q), 0);
      box(root, m.cf, 0, p[1] + 0.035 + 0.072 * (1 - q), p[2], 1.121 - 0.146 * q, 0.023, 0.054, 0.009).rotation.x =
        -0.29;
    }
  }
}
function greenhouse(p, m, G) {
  const { c, i, rs, sedan, w, h, top, windowFront, roofBack, aLine, cLine, halfGlass, glassY, glassPos, rearSet } = G;
  const body = group(p);
  const windows = group(p);
  // Curved windscreens. Each border is sampled from the glass surface itself.
  m.glass.side = T.DoubleSide;
  m.glass.forceSinglePass = true;
  const line = (rear, x, v, off = 0) => {
    const edge = rear ? cLine(v) + rearSet(v) : aLine(v) - (0.063 - 0.022 * v);
    const z = edge + (rear ? 1 : -1) * (0.142 - 0.053 * v) * (1 - x * x);
    const y = glassY(edge, v) + (0.037 + 0.014 * (1 - v)) * (1 - x * x) - 0.027 * (1 - v);
    return [x * (halfGlass(edge, v) - 0.044 - 0.03 * v), y + off, z];
  };
  const screen = (rear, x, v, off = 0) => {
    let pt = line(rear, x, v, off);
    pt[1] -= 0.026 * (1 - v);
    return pt;
  };
  for (let rear of [false, true]) {
    surface(windows, m.glass, 32, 14, (u, v) => screen(rear, 2 * u - 1, v));
    for (let side of [-1, 1]) {
      surface(body, m.paint, 6, 26, (u, v) => {
        const a = screen(rear, side, v),
          z = rear ? cLine(v) : aLine(v),
          b = glassPos(side, z, v);
        return [
          lerp(a[0], b[0], u) + side * 0.011 * sin(u * PI),
          lerp(a[1], b[1], u) + 0.013 * sin(u * PI) - 0.003,
          lerp(a[2], b[2], u),
        ];
      });
      pipe(
        body,
        m.piano,
        range(14, (k) => screen(rear, side, k / 13)),
        0.012,
        18,
      );
    }
    for (const t of [0, 1])
      pipe(
        body,
        m.piano,
        range(28, (k) => screen(rear, k / 13.5 - 1, t)),
        0.012,
        28,
      );
    surface(body, m.piano, 26, 1, (u, v) => screen(rear, u * 2 - 1, 0.993 - 0.035 * v, 0.002));
    if (rear)
      for (let k = 2; k < 13; k++)
        pipe(
          body,
          m.trim,
          range(9, (n) => screen(true, n / 4 - 1, k / 14, 0.002)),
          0.00091,
          12,
          false,
          3,
        );
  }
  // Roof with a smooth cross crown and integrated rain channels.
  const roof = (x, v) => {
    const a = screen(false, x, 1),
      b = screen(true, x, 1);
    const contour = bell((abs(x) - 0.51) / 0.32) * (sedan ? 0.005 : 0.014)
      - 0.008 * bell((abs(x) - 0.87) / 0.075);
    return [
      lerp(a[0], b[0], v) + 0.017 * sin(v * PI) * x,
      lerp(a[1], b[1], v) + (0.053 + contour) * sin(v * PI),
      lerp(a[2], b[2], v),
    ];
  };
  if (c.electric) {
    surface(windows, m.glass, 32, 28, (u, v) => roof(2 * u - 1, v));
    // The transverse roof bow sits under the two panes of the glass canopy.
    surface(body, m.piano, 24, 2, (u, v) => {
      const pt = roof(2 * u - 1, 0.55 + 0.064 * v);
      pt[1] -= 0.008;
      return pt;
    });
    pipe(body, m.trim, range(25, (k) => roof(k / 12 - 1, 0.582)), 0.005, 26);
  } else surface(body, rs || i < 2 ? m.cf : m.paint, 24, 28, (u, v) => roof(u * 2 - 1, v));
  for (const s of [-1, 1]) {
    surface(body, m.paint, 7, 26, (u, v) => {
      const a = roof(s, v),
        z = lerp(aLine(1), cLine(1), v),
        b = glassPos(s, z, 1);
      return [lerp(a[0], b[0], u), lerp(a[1], b[1], u) + 0.009 * sin(u * PI), lerp(a[2], b[2], u)];
    });
    pipe(
      body,
      m.trim,
      range(18, (k) => roof(s, k / 17)),
      0.006,
      20,
    );
    const win = (u, v, off = 0) => {
      const z = lerp(aLine(v), cLine(v), u);
      return glassPos(s, z, v, off);
    };
    surface(windows, m.glass, 32, 16, (u, v) => win(u, v));
    const border = [];
    for (let j = 0; j < 30; j++) border.push(win(j / 30, 0, 0.004));
    for (let j = 0; j < 16; j++) border.push(win(1, j / 16, 0.004));
    for (let j = 0; j < 30; j++) border.push(win(1 - j / 30, 1, 0.004));
    for (let j = 0; j < 16; j++) border.push(win(0, 1 - j / 16, 0.004));
    pipe(body, m.piano, border, 0.022, 96, true);
    pipe(
      body,
      i === 3 || i === 5 ? m.chrome : m.trim,
      border.map(([x, y, z]) => [x + 0.02 * s, y, z]),
      0.0056,
      98,
      true,
    );
    // Black ceramic frit and swept rear quarter kick
    for (const rear of [0, 1]) {
      surface(body, m.piano, 3, 23, (u, v) => {
        const edge = rear ? 1 : 0;
        return win(
          edge +
            (rear ? -1 : 1) *
              u *
              (rear
                ? 0.044 + 0.083 * pow(1 - v, 9) + 0.033 * pow(v, 7)
                : 0.013 + 0.019 * pow(v, 8) + 0.016 * pow(1 - v, 9)),
          v,
          0.005,
        );
      });
    }
    if (c.id === 9) {
      const rail = range(23, (j) => {
        const pt = roof(s * 0.886, j / 22);
        pt[1] += 0.022 + 0.032 * sin((PI * j) / 22);
        return pt;
      });
      pipe(body, m.chrome, rail, 0.018, 26);
      for (const j of [0, 11, 22]) beam(body, m.trim, rail[j], roof(s * 0.886, j / 22), 0.032, 0.071);
    }
    for (let base of sedan ? [0.228, 1.036] : [G.midEngine ? 0.426 : 0.714]) {
      const vlim = base > 0.96 ? 0.74 : 1;
      surface(body, m.piano, 4, 15, (u, v) => {
        let q = v * vlim;
        return glassPos(s, min(cLine(q), base + (u - 0.5) * (base > 0.96 ? 0.038 : 0.103) - 0.037 * q), q, 0.007);
      });
      if (base < 0.96)
        pipe(
          body,
          m.rubber,
          range(13, (k) => glassPos(s, base - (0.037 * k) / 12, k / 12, 0.011)),
          0.0038,
          18,
        );
    }
    for (let j of [0, 1]) {
      surface(body, m.trim, 32, 1, (u, v) => win(u, j === 0 ? 0.043 * v : 1 - 0.044 * v, 0.003));
    }
    // Rear shoulder to rear screen, including broad C-post.
    surface(body, m.paint, 14, 22, (u, v) => {
      const a = glassPos(s, cLine(v) - 0.012, v),
        b = screen(true, s, v);
      return [
        lerp(a[0], b[0], u) + 0.021 * s * sin(u * PI),
        lerp(a[1], b[1], u) + 0.024 * sin(u * PI),
        lerp(a[2], b[2], u),
      ];
    });
    // Sculpted mirror and turn repeater
    const mirrorZ = windowFront + (c.electric ? 0.423 : 0.175);
    const mirror = group(body, s * (w - 0.1), top(mirrorZ - 0.027) + 0.035, mirrorZ);
    if (c.electric) mirror.scale.set(0.92, 0.89, 0.91);
    beam(mirror, m.piano, [0, -0.036, 0.011], [s * 0.143, 0.022, -0.025], 0.049, 0.061);
    oval(mirror, m.piano, s * 0.19, 0.053, 0, 0.129, 0.071, 0.092, 22);
    oval(mirror, i === 3 || c.electric ? m.paint : m.cf, s * 0.195, 0.072, -0.009, 0.129, 0.057, 0.091, 22);
    const mirrorFace = group(mirror, s * 0.19, 0.058, 0.086);
    mirrorFace.rotation.y = -s * 0.21;
    // A shallow convex face sits inside the rolled edge of the housing.
    oval(mirrorFace, m.piano, 0, 0, -0.008, 0.116, 0.056, 0.02, 16);
    oval(mirrorFace, m.chrome, 0, 0, 0.013, 0.106, 0.048, 0.004, 16);
    const gasket = range(20, (j) => [0.109 * cos(j * TAU / 20), 0.051 * sin(j * TAU / 20), 0.013]);
    pipe(mirrorFace, m.trim, gasket, 0.004, 20, true, 4);
    pipe(
      mirror,
      m.blinker[s === -1 ? 0 : 1],
      [
        [s * 0.119, 0.053, -0.082],
        [s * 0.234, 0.049, -0.089],
        [s * 0.312, 0.051, -0.033],
        [s * 0.315, 0.059, 0],
      ],
      0.006,
      12,
    );
    if (i < 2 && !c.electric) beam(mirror, m.piano, [s * 0.112, 0.09, -0.034], [s * 0.045, 0.106, -0.048], 0.019, 0.019);
  }
  if (!c.electric && !rs && !G.midEngine && i !== 7 && i !== 6) {
    const fin = panel(
      body,
      m.piano,
      [
        [-0.077, 0],
        [0.022, 0.06],
        [0.049, 0.056],
        [0.097, -0.013],
      ],
      0.036,
      0.012,
    );
    fin.rotation.y = -PI / 2;
    fin.position.set(0, h - 0.007, roofBack - 0.145);
  }
  batch(body);
  batch(windows);
  return { cabin: body, windows };
}
function frontSeats(body, m, { c, h }) {
  const seating = group();
  for (const s of [-1, 1]) {
    // Seatbacks, halos and belt guide visible under the tinted glass
    const seat = group(seating, 0.405 * s, min(0, h - 1.393), s < 0 ? 0.36 : 0.411);
    box(seat, m.seat, 0, 0.813, 0, 0.453, 0.672, 0.174, 0.083, 2).rotation.x = 0.199;
    box(seat, m.rubber, 0, 1.156, 0.069, 0.262, 0.213, 0.158, 0.067, 2).rotation.x = 0.096;
    pipe(
      seat,
      m.trim,
      [
        [-0.117, 1.116, 0.143],
        [-0.101, 1.244, 0.146],
        [0.1, 1.244, 0.146],
        [0.117, 1.116, 0.143],
      ],
      0.005,
    );
  }
  // Keep the two seats and driver controls in one reversible batch.
  const column = group(seating, -0.405, h - 0.51, -0.38);
  column.rotation.x = -0.24;
  hoop(column, m.rubber, 0, 0, 0, 0.173, 0.019, 'z', 28, TAU, 6);
  box(column, m.trim, 0, -0.01, 0, 0.32, 0.046, 0.03);
  cyl(column, m.seat, 0, 0, 0, 0.064, 0.055, 'z', 16);
  if (c.van) {
    seating.position.z = -1.1;
    seating.position.y = 0.32;
    column.position.y = 0.89;
  }
  body.add(batch(seating));
  return seating;
}

/* ── CLADDING ── */
export function plateTexture(c, back = true) {
  return cached('plate' + c.id + back, () =>
    makeTex(512, 256, (ctx) => {
      ctx.fillStyle = back ? '#e6eadf' : '#14161b';
      ctx.fillRect(0, 0, 512, 256);
      if (back) {
        const ink = '#103d34';
        textCenter(ctx, '品 川   3' + String(14 + c.id), 263, 50, 59, 'JP, Inter', ink);
        textCenter(ctx, 'わ', 46, 157, 55, 'JP', ink);
        textCenter(
          ctx,
          [
            '34-01',
            '03-70',
            '03-80',
            '04-82',
            '05-90',
            '08-92',
            '63-01',
            '63-02',
            '63-03',
            '06-06',
            '07-07',
            '09-92',
            '09-11',
            '03-35',
            '00-90',
            '07-17',
            '05-20',
            '04-88',
            '03-51',
            '02-17',
          ][c.id],
          278,
          164,
          123,
          'Barlow',
          ink,
        );
        for (let x of [59, 453]) {
          ctx.fillStyle = '#637070';
          ctx.beginPath();
          ctx.arc(x, 37, 13, 0, TAU);
          ctx.fill();
        }
      } else {
        textCenter(ctx, 'VELOX', 252, 126, 117, 'Race', '#eceeea', 'italic 900');
      }
    }),
  );
}
function buildEnds(root, m, G) {
  const { i, c, rs, kage, sport, l, w, side, top, SX, Z, deck } = G;
  const ends = group(root),
    nose = group(ends),
    tail = group(ends),
    wing = group(ends),
    pick = i === 1;
  let fascia;
  const grille = std(0xffffff, 0.55, 0.39, {
    map: cached('meshgrille', () =>
      makeTex(
        256,
        256,
        (p) => {
          p.fillStyle = '#030405';
          p.fillRect(0, 0, 256, 256);
          p.lineWidth = 2.15;
          for (let b = -1; b <= 16; b++) {
            const y = b * 16;
            const rim = p.createLinearGradient(0, y - 11, 0, y + 11);
            rim.addColorStop(0, '#17191c');
            rim.addColorStop(0.64, '#343b41');
            rim.addColorStop(1, '#798089');
            p.strokeStyle = rim;
            for (let a = -1; a <= 17; a++) {
              p.beginPath();
              for (let k = 0; k <= 6; k++)
                p.lineTo(a * 16 + (b % 2) * 8 + 9.24 * sin((k * PI) / 3), y + 10.667 * cos((k * PI) / 3));
              p.stroke();
            }
          }
        },
        true,
        true,
      ),
    ),
  });
  grille.map.repeat.set(2, 2);
  const pods = [],
    pipes = [];
  for (const end of [-1, 1]) {
    fascia = end === 1 ? tail : nose;
    const back = end === 1,
      z = l * end,
      H = top(z),
      bottom = G.skirt;
    const contours = back
      ? [
          [0, -0.081],
          [0.18, -0.052],
          [0.26, -0.015],
          [0.34, 0.002],
          [0.57, -0.005],
          [0.652, 0.004],
          [0.71, 0.015],
          [0.81, 0.003],
          [0.91, -0.012],
          [1, 0.001],
        ]
      : [
          [0, 0.054],
          [0.08, 0.021],
          [0.24, -0.012],
          [0.428, -0.036],
          [0.525, -0.001],
          [0.66, 0.006],
          [0.757, 0.006],
          [0.89, 0.013],
          [1, 0.001],
        ];
    const surf = (x, y) =>
      Z(z, x, y) + end * profile(contours, clamp((y - bottom) / (H - bottom))) * (1 - ease(0.695, 0.835, abs(x)));
    const at = (x, y, a = 0) => [x, y, surf(x, y) + end * (a * 0.47 + 0.0015)];
    surface(fascia, m.paint, 62, 30, (u, v) => {
      const d = deck(z, 2 * u - 1),
        y = lerp(bottom, d[1], v),
        xx = (2 * u - 1) * SX(z, y);
      const xx1 = lerp(xx, d[0], ease(0.865, 1, v));
      const p = at(xx1, y);
      p[2] = lerp(p[2], d[2], ease(0.935, 1, v));
      return p;
    });
    for (let s of [-1, 1]) {
      surface(fascia, m.paint, 7, 24, (u, v) => {
        const d = deck(z, s),
          y = lerp(bottom, d[1], v);
        const pt = side(s, z, y);
        const x = lerp(SX(z, y), abs(d[0]), ease(0.865, 1, v)) * s;
        const corner = at(x, y);
        corner[2] = lerp(corner[2], d[2], ease(0.935, 1, v));
        return [lerp(corner[0], pt[0], u), y, lerp(corner[2], pt[2], u)];
      });
    }
    function face(mat, coords, d = 0.025, b = 0.004, th = 0.009) {
      if (mat === grille) {
        // A rolled intake lip casts the dark reveal around the mesh.
        const cx = coords.reduce((sum, pt) => sum + pt[0], 0) / coords.length;
        const cy = coords.reduce((sum, pt) => sum + pt[1], 0) / coords.length;
        const rim = coords.map(([x, y]) => [x + (x - cx) * 0.036, y + (y - cy) * 0.104]);
        surface(fascia, m.trim, coords.length, 1, (u, v, j) => {
          const k = j % coords.length;
          return at(lerp(coords[k][0], rim[k][0], v), lerp(coords[k][1], rim[k][1], v), d + 0.05 * v);
        });
        string(m.piano, rim, d + 0.05, 0.005, true);
      }
      const o = panel(fascia, mat, coords, th, b);
      if (d < 0.09) refine(o, 0.159);
      return warp(o, (x, y, t) => at(x, y, d + t));
    }
    function string(mat, arr, d, r, closed = false, steps = 3) {
      let ps = [];
      const lim = arr.length - (closed ? 0 : 1);
      for (let j = 0; j < lim; j++) {
        let a = arr[j],
          b = arr[(j + 1) % arr.length];
        const cnt = max(steps, Math.ceil(hypot(a[0] - b[0], a[1] - b[1]) / 0.044));
        for (let n = 0; n < cnt; n++) ps.push(at(lerp(a[0], b[0], n / cnt), lerp(a[1], b[1], n / cnt), d));
        if (mat === m.tail && cnt >= 5 && r >= 0.009) {
          // Individual emitters visible through the continuous light guide.
          for (let n = 0; n < cnt; n++) {
            const t = (n + 0.5) / cnt;
            const pt = at(lerp(a[0], b[0], t), lerp(a[1], b[1], t), d + 2.15 * r);
            const led = box(fascia, m.brake, ...pt, 0.011, r * 0.54, 0.004);
            led.rotation.z = Math.atan2(b[1] - a[1], b[0] - a[0]);
          }
        }
      }
      if (!closed) ps.push(at(...arr.at(-1), d));
      return pipe(fascia, mat, ps, r, ps.length, closed, 6);
    }
    function badge(x, y, d, size = 1, mt = m.chrome) {
      let p = at(x, y, d);
      cyl(fascia, m.piano, ...p, 0.047 * size, 0.012, 'z', 26);
      hoop(fascia, mt, p[0], p[1], p[2] + 0.007 * end, 0.0445 * size, 0.003 * size, 'z', 32);
      cyl(fascia, m.steel, p[0], p[1], p[2] + 0.008 * end, 0.028 * size, 0.006, 'z', 23);
      const dot = sheet(
        fascia,
        lit(0xffffff, 0.72, {
          map: cached('mark' + i, () =>
            makeTex(128, 128, (a) => {
              a.fillStyle = '#14191e';
              a.fillRect(0, 0, 128, 128);
              a.translate(64, 64);
              a.lineWidth = 17;
              a.strokeStyle = '#f3f6fa';
              a.beginPath();
              a.moveTo(-45, -35);
              a.lineTo(0, 32);
              a.lineTo(45, -35);
              a.stroke();
            }),
          ),
        }),
        p[0],
        p[1],
        p[2] + 0.012 * end,
        0.051 * size,
        0.051 * size,
        back ? 0 : PI,
      );
      return dot;
    }
    if (!back) {
      const floorY = bottom - 0.01;
      const splitter = (v, t) => {
        const x = (v * 2 - 1) * w * 0.963;
        return [
          x,
          floorY + [0.044, 0.016, 0.003, 0.009, 0.03][t] + 0.017 * ease(0.667, 0.88, abs(x)),
          Z(z, x, 0.17) - [0.024, 0.133, 0.143, 0.11, -0.196][t] + 0.031 * bell(x / 0.442),
        ];
      };
      surface(fascia, m.cf, 60, 4, (u, v, j, k) => splitter(u, k));
      pipe(
        fascia,
        kage ? m.caliper : m.piano,
        range(53, (k) => splitter(k / 52, 2)),
        0.009,
        54,
      );
      if (i >= 6) {
        // Wedge bodies carry lamps on the deck rather than on a vertical fascia.
        const muscle = i === 8;
        const half =
          i === 6
            ? [
                [0.38, 0.205],
                [0.458, 0.376],
                [0.436, 0.523],
              ]
            : i === 7
              ? [
                  [0.218, 0.171],
                  [0.379, 0.238],
                  [0.281, 0.403],
                  [0.172, 0.489],
                ]
              : muscle
                ? [
                    [0.495, 0.241],
                    [0.568, 0.427],
                    [0.526, 0.469],
                  ]
                : i === 9
                  ? [
                      [0.257, 0.189],
                      [0.368, 0.279],
                      [0.284, 0.35],
                    ]
                  : [
                      [0.04, 0.181],
                      [0.483, 0.218],
                      [0.429, 0.374],
                      [0.33, 0.423],
                    ];
        const mouth = half.concat(half.map(([x, y]) => [-x, y]).reverse());
        face(m.void, mouth, 0.042, 0.009, 0.019);
        face(
          grille,
          mouth.map(([x, y]) => [x * 0.942, 0.322 + (y - 0.322) * 0.87]),
          0.064,
          0.002,
        );
        string(m.piano, mouth, 0.069, 0.016, true);
        if (muscle) {
          face(
            grille,
            [
              [-0.846, 0.854],
              [0.846, 0.854],
              [0.813, 0.572],
              [-0.813, 0.572],
            ],
            0.05,
            0.015,
          );
          string(
            m.cf,
            [
              [-0.846, 0.86],
              [0.846, 0.86],
              [0.813, 0.562],
              [-0.813, 0.562],
            ],
            0.076,
            0.018,
            true,
          );
        }
        for (const s of [-1, 1]) {
          const mir = (pts) => pts.map(([x, y]) => [x * s, y]);
          const vent = mir(
            muscle
              ? [
                  [0.624, 0.237],
                  [0.665, 0.442],
                  [0.847, 0.438],
                  [0.811, 0.234],
                ]
              : i === 6
                ? [
                    [0.714, 0.237],
                    [0.744, 0.291],
                    [0.799, 0.449],
                    [0.84, 0.425],
                    [0.804, 0.243],
                  ]
                : i === 7
                  ? [
                      [0.477, 0.199],
                      [0.41, 0.434],
                      [0.696, 0.52],
                      [0.822, 0.461],
                      [0.784, 0.228],
                    ]
                  : i === 9
                    ? [
                        [0.348, 0.188],
                        [0.591, 0.446],
                        [0.843, 0.489],
                        [0.911, 0.211],
                      ]
                    : [
                        [0.539, 0.205],
                        [0.454, 0.422],
                        [0.833, 0.474],
                        [0.862, 0.299],
                        [0.794, 0.216],
                      ],
          );
          face(m.piano, vent, 0.045, 0.008, 0.019);
          string(m.cf, vent, 0.078, 0.016, true);
          if (i === 9)
            string(
              m.paint,
              mir([
                [0.423, 0.204],
                [0.739, 0.318],
                [0.854, 0.478],
              ]),
              0.103,
              0.021,
            );
          if (i === 10)
            string(
              m.paint,
              mir([
                [0.481, 0.376],
                [0.68, 0.371],
                [0.833, 0.301],
              ]),
              0.091,
              0.038,
            );
          if (i === 6)
            string(
              m.drl,
              mir([
                [0.76, 0.289],
                [0.796, 0.414],
              ]),
              0.106,
              0.01,
            );
          if (muscle) {
            for (let j = 0; j < 2; j++) {
              const pt = at(s * (0.456 + j * 0.24), 0.714, 0.083);
              const pod = group(fascia, ...pt);
              pod.rotation.y = -s * (0.115 + 0.166 * j);
              cyl(pod, m.piano, 0, 0, 0, 0.121, 0.04, 'z', 32);
              hoop(pod, m.chrome, 0, 0, -0.025, 0.108, 0.004, 'z', 38);
              hoop(pod, m.drl, 0, 0, -0.032, 0.086, 0.012, 'z', 38);
              cyl(pod, j ? m.beam : m.blackGlass, 0, 0, -0.029, 0.063, 0.023, 'z', 26);
              hoop(pod, m.chrome, 0, 0, -0.041, 0.061, 0.004, 'z', 28);
              if (j) pods.push(pt);
            }
            const scoop = deck(-1.67, s * 0.29);
            box(fascia, m.paint, scoop[0], scoop[1] + 0.013, -1.67, 0.4, 0.108, 0.658, 0.046, 2).rotation.x = 0.117;
            box(fascia, m.piano, scoop[0], scoop[1] + 0.047, -1.987, 0.317, 0.083, 0.063, 0.029, 2).rotation.x = 0.117;
            string(
              m.blinker[s < 0 ? 0 : 1],
              mir([
                [0.601, 0.248],
                [0.798, 0.247],
              ]),
              0.089,
              0.013,
            );
            continue;
          }
          // Parameterise each swept lens by its inner and outer rails (distance from nose, half-width).
          const rails =
            i === 6
              ? [
                  [0.014, 0.53, 0.11, 0.924],
                  [0.197, 0.661, 0.576, 0.858],
                ]
              : i === 7
                ? [
                    [0.007, 0.424, 0.135, 0.915],
                    [0.168, 0.558, 0.342, 0.888],
                  ]
                : i === 9
                  ? [
                      [0.009, 0.391, 0.136, 0.93],
                      [0.105, 0.471, 0.318, 0.848],
                    ]
                  : [
                      [0.075, 0.642, 0.123, 0.905],
                      [0.733, 0.79, 0.808, 0.914],
                    ];
          const lamp = (u, v, lift = 0.017) => {
            const [a, b, d, e] = rails[0].map((value, k) => lerp(value, rails[1][k], v));
            const p = deck(-l + lerp(a, d, u), s * lerp(b, e, u));
            p[1] += lift + 0.024 * sin(PI * u) * sin(PI * v);
            return p;
          };
          surface(fascia, m.blackGlass, 20, 14, (u, v) => lamp(u, v));
          for (let v of [0, 1])
            pipe(
              fascia,
              m.piano,
              range(19, (k) => lamp(k / 18, v)),
              0.007,
            );
          for (let u of [0, 1])
            pipe(
              fascia,
              m.piano,
              range(19, (k) => lamp(u, k / 18)),
              0.008,
            );
          const ribbon = (mat, points, r = 0.009) =>
            pipe(
              fascia,
              mat,
              points.map(([u, v]) => lamp(u, v, 0.034)),
              r,
              24,
            );
          if (i === 9) {
            ribbon(
              m.drl,
              [
                [0.077, 0.28],
                [0.281, 0.4],
                [0.48, 0.52],
                [0.927, 0.207],
              ],
              0.012,
            );
            ribbon(
              m.drl,
              [
                [0.48, 0.52],
                [0.709, 0.731],
                [0.9, 0.832],
              ],
              0.011,
            );
          } else if (i === 10) {
            for (let j = 0; j < 7; j++)
              ribbon(
                m.drl,
                [
                  [0.276, 0.42 + j * 0.078],
                  [0.804, 0.459 + j * 0.078],
                ],
                0.009,
              );
          } else if (i === 6) {
            ribbon(
              m.drl,
              [
                [0.084, 0.153],
                [0.533, 0.147],
                [0.838, 0.109],
                [0.888, 0.48],
                [0.854, 0.883],
              ],
              0.011,
            );
          } else {
            ribbon(m.drl, [
              [0.076, 0.914],
              [0.06, 0.474],
              [0.184, 0.223],
              [0.553, 0.226],
              [0.956, 0.163],
            ]);
            for (let j = 0; j < 4; j++)
              ribbon(
                m.drl,
                [
                  [0.26 + 0.151 * j, 0.646],
                  [0.36 + 0.151 * j, 0.643],
                ],
                0.011,
              );
          }
          const pt = lamp(i === 9 ? 0.727 : 0.447, i === 10 ? 0.173 : 0.44, 0.034);
          oval(fascia, m.piano, ...pt, 0.078, 0.025, 0.064, 16);
          oval(fascia, m.chrome, ...pt, 0.063, 0.022, 0.051, 16);
          oval(fascia, m.beam, pt[0], pt[1] + 0.009, pt[2] - 0.016, 0.046, 0.026, 0.031, 16);
          ribbon(m.blinker[s < 0 ? 0 : 1], [
            [0.917, 0.351],
            [0.94, 0.74],
          ]);
          pods.push(pt);
        }
        if (!muscle) badge(0, H - 0.104, 0.049, 0.67);
      } else {
        for (const s of [-1, 1]) {
          const mirror = (coords) => coords.map(([x, y]) => [s * x, y]);
          if (i !== 1 && i !== 5) {
            let coords = mirror(
              rs
                ? [
                    [0.53, 0.41],
                    [0.611, 0.437],
                    [0.841, 0.432],
                    [0.876, 0.364],
                    [0.832, 0.24],
                    [0.649, 0.198],
                    [0.571, 0.235],
                  ]
                : kage
                  ? [
                      [0.585, 0.505],
                      [0.807, 0.501],
                      [0.864, 0.446],
                      [0.846, 0.231],
                      [0.578, 0.202],
                      [0.524, 0.253],
                    ]
                  : [
                      [0.526, 0.478],
                      [0.748, 0.514],
                      [0.847, 0.477],
                      [0.858, 0.446],
                      [0.862, 0.283],
                      [0.798, 0.224],
                      [0.497, 0.215],
                      [0.458, 0.25],
                    ],
            );
            face(m.piano, coords, 0.029, 0.011, 0.023);
            string(m.paint, coords, 0.024, 0.014, true);
            const inner = coords.map(([x, y]) => [x * 0.848 + 0.104 * s, y * 0.807 + 0.065]);
            face(grille, inner, 0.056, 0.005);
            for (let j = 0; j < 3; j++) {
              const yy = 0.288 + j * 0.055;
              string(
                m.trim,
                mirror([
                  [0.551, yy],
                  [0.768, yy + 0.016],
                  [0.81, yy + 0.028],
                ]),
                0.071,
                0.011,
              );
            }
            string(
              m.cf,
              mirror([
                [0.48, 0.219],
                [0.749, 0.23],
                [0.808, 0.285],
                [0.819, 0.434],
              ]),
              0.092,
              0.013,
            );
            if (kage)
              string(
                m.drl,
                mirror([
                  [0.612, 0.265],
                  [0.79, 0.28],
                ]),
                0.09,
                0.0095,
              );
          } else {
            let coords = mirror(
              pick
                ? [
                    [0.469, 0.49],
                    [0.661, 0.551],
                    [0.856, 0.535],
                    [0.865, 0.275],
                    [0.582, 0.223],
                    [0.492, 0.272],
                  ]
                : [
                    [0.618, 0.524],
                    [0.84, 0.521],
                    [0.868, 0.361],
                    [0.826, 0.234],
                    [0.569, 0.203],
                    [0.524, 0.239],
                  ],
            );
            face(m.piano, coords, 0.04, 0.008);
            string(m.piano, coords, 0.052, 0.021, true);
            string(
              m.paint,
              mirror([
                [0.5, 0.449],
                [0.791, 0.534],
                [0.825, 0.502],
                [0.773, 0.479],
                [0.665, 0.435],
                [0.582, 0.354],
              ]),
              0.079,
              0.02,
            );
            string(
              m.chrome,
              mirror([
                [0.559, 0.269],
                [0.734, 0.316],
                [0.838, 0.326],
              ]),
              0.075,
              0.008,
            );
          }
        }
        if (i !== 1) {
          let opening = rs
            ? [
                [0.409, 0.187],
                [0.547, 0.33],
                [0.481, 0.432],
                [0.337, 0.436],
              ]
            : kage
              ? [
                  [0.477, 0.191],
                  [0.524, 0.312],
                  [0.504, 0.695],
                  [0.358, 0.702],
                ]
              : sport
                ? [
                    [0.373, 0.194],
                    [0.622, 0.421],
                    [0.559, 0.653],
                    [0.361, 0.698],
                  ]
                : i === 3
                  ? [
                      [0.337, 0.198],
                      [0.477, 0.305],
                      [0.438, 0.422],
                      [0.358, 0.442],
                    ]
                  : [
                      [0.372, 0.19],
                      [0.457, 0.227],
                      [0.391, 0.445],
                      [0.305, 0.47],
                    ];
          const full = opening.concat(opening.map(([x, y]) => [-x, y]).reverse());
          const depth = kage || sport ? 0.07 : 0.066;
          face(m.void, full, depth - 0.012, 0.01, 0.012);
          face(
            grille,
            full.map(([x, y]) => [x * 0.93, (y - 0.31) * 0.86 + 0.31]),
            depth + 0.02,
            0.003,
          );
          string(m.piano, full, depth + 0.025, 0.02, true);
          string(
            m.cf,
            [
              [0.378, 0.21],
              [0.171, 0.183],
              [-0.171, 0.183],
              [-0.378, 0.21],
            ],
            depth + 0.036,
            0.017,
          );
          for (const s of [-1, 1])
            string(
              m.trim,
              [
                [0.276 * s, 0.219],
                [0.252 * s, 0.412],
              ],
              depth + 0.03,
              0.009,
            );
        }
        if (i < 2) {
          for (const s of [-1, 1]) {
            let opening = (
              pick
                ? [
                    [0.021, 0.68],
                    [0.053, 0.747],
                    [0.283, 0.732],
                    [0.366, 0.679],
                    [0.383, 0.369],
                    [0.323, 0.242],
                    [0.073, 0.21],
                    [0.022, 0.253],
                  ]
                : [
                    [0.018, 0.701],
                    [0.051, 0.764],
                    [0.377, 0.75],
                    [0.417, 0.715],
                    [0.393, 0.606],
                    [0.337, 0.536],
                    [0.055, 0.531],
                    [0.021, 0.563],
                  ]
            ).map(([x, y]) => [s * x, y]);
            face(m.void, opening, 0.067, 0.01, 0.026);
            string(m.piano, opening, 0.08, 0.032, true);
            string(pick ? m.piano : m.accent, opening, 0.093, 0.013, true);
            if (!pick) {
              for (let k = 0; k < 7; k++)
                for (let j = 0; j < 2; j++) {
                  let x = 0.057 + k * 0.047 + j * 0.015,
                    low = 0.549 + 0.043 * ease(0.292, 0.37, x),
                    high = 0.748 - 0.016 * (x / 0.4);
                  string(
                    j === 0 ? m.trim : m.piano,
                    [
                      [s * x, low],
                      [s * (x + 0.008), 0.63],
                      [s * (x + 0.009), high],
                    ],
                    0.095,
                    0.0078,
                  );
                  string(
                    m.steel,
                    [
                      [s * x, low],
                      [s * (x + 0.009), high],
                    ],
                    0.1,
                    0.0018,
                  );
                }
            } else {
              for (let j = 0; j < 9; j++) {
                let y = 0.269 + j * 0.052,
                  x = 0.296 + 0.048 * sin((j / 8) * PI);
                string(
                  m.trim,
                  [
                    [s * 0.047, y - 0.017],
                    [s * x, y],
                  ],
                  0.097,
                  0.013,
                );
              }
            }
            if (s === -1) {
              string(m.caliper, [[-0.311, 0.679], [-0.287, 0.646], [-0.263, 0.679]], 0.108, 0.006);
              box(fascia, m.chrome, ...at(s * 0.348, 0.662, 0.108), 0.052, 0.018, 0.006);
            }
          }
          badge(0, H - 0.031, 0.047, 0.86);
        }
        if (i === 3) {
          const opening = [
            [0.04, 0.784],
            [0.311, 0.772],
            [0.438, 0.703],
            [0.405, 0.554],
            [0.319, 0.501],
            [0.046, 0.479],
          ];
          let grillePts = opening.concat(opening.map(([x, y]) => [-x, y]).reverse());
          face(m.void, grillePts, 0.048, 0.013);
          string(m.chrome, grillePts, 0.075, 0.014, true);
          for (let k = -7; k <= 7; k++) {
            let x = 0.054 * k,
              dr = pow(abs(x) / 0.38, 3);
            string(
              m.steel,
              [
                [x, 0.494 + 0.062 * dr],
                [x * 1.055, 0.646],
                [x, 0.771 - 0.053 * dr],
              ],
              0.075,
              0.012,
            );
          }
          badge(0, 0.626, 0.1, 2.28);
        }
        if (kage || sport) {
          if (kage) {
            for (const s of [-1, 1])
              string(
                m.steel,
                [
                  [s * 0.48, 0.682],
                  [s * 0.306, 0.505],
                  [s * 0.239, 0.483],
                  [0, 0.483],
                ],
                0.105,
                0.021,
              );
            badge(0, 0.568, 0.104, 1.3);
          } else {
            for (const x of [-0.062, 0.062])
              string(m.chrome, [[x - 0.058, 0.612], [x, 0.534], [x + 0.058, 0.612]], 0.125, 0.009);
            for (let k = 0; k < 4; k++)
              string(
                m.piano,
                [
                  [-0.433, 0.295 + k * 0.079],
                  [0.433, 0.295 + k * 0.079],
                ],
                0.1,
                0.007,
              );
          }
        }
        if (rs) {
          const pt = deck(-l + 0.21, 0);
          oval(fascia, m.accent, pt[0], pt[1] + 0.009, pt[2], 0.038, 0.004, 0.052);
          for (let s of [-1, 1])
            string(
              m.piano,
              [
                [0.111 * s, 0.562],
                [0.426 * s, 0.552],
              ],
              0.037,
              0.023,
            );
        }
        // Projector bezels, running lights, eyebrow and amber repeaters.
        for (const s of [-1, 1]) {
          if (rs) {
            const hub = group(fascia, s * 0.691, 0.704, -l + 0.259);
            hub.rotation.order = 'YXZ';
            hub.rotation.y = -s * 0.201;
            hub.rotation.x = 0.875;
            oval(hub, m.paint, 0, 0, 0.065, 0.185, 0.234, 0.136);
            oval(hub, m.piano, 0, 0, 0, 0.164, 0.207, 0.075);
            oval(hub, m.blackGlass, 0, 0, -0.021, 0.153, 0.201, 0.083);
            hoop(hub, m.steel, 0, 0, -0.084, 0.128, 0.009, 'z', 42).scale.y = 1.205;
            if (c.id === 11) hoop(hub, m.drl, 0, 0, -0.096, 0.129, 0.006, 'z', 42).scale.y = 1.205;
            else
              for (const y of [-1, 1]) beam(hub, m.drl, [-0.085, 0.082 * y, -0.111], [0.085, 0.082 * y, -0.111], 0.011);
            cyl(hub, m.beam, 0, 0, -0.109, 0.059, 0.017, 'z', 26);
            hoop(hub, m.chrome, 0, 0, -0.115, 0.061, 0.005, 'z', 28);
            hoop(hub, m.piano, 0, 0, -0.114, 0.047, 0.004, 'z', 28);
            for (let x of [-1, 1])
              for (let y of [-1, 1]) box(hub, m.drl, x * 0.078, y * 0.085, -0.112, 0.046, 0.025, 0.014, 0.006);
            box(hub, m.blinker[s < 0 ? 0 : 1], 0, -0.126, -0.1, 0.088, 0.014, 0.022);
            pods.push([s * 0.709, 0.743, -l + 0.086]);
            continue;
          }
          const dy = H - 0.855,
            dx = sport ? 0.09 : pick ? -0.023 : i === 3 ? 0.032 : kage ? 0.069 : 0;
          const mir = (pts) => pts.map(([x, y]) => [s * (x + (dx * (0.875 - x)) / 0.469), y + dy]);
          const outline = mir(
            kage
              ? [
                  [0.462, 0.723],
                  [0.805, 0.774],
                  [0.866, 0.755],
                  [0.852, 0.696],
                  [0.797, 0.664],
                  [0.548, 0.631],
                  [0.505, 0.655],
                ]
              : i === 3
                ? [
                    [0.398, 0.723],
                    [0.499, 0.765],
                    [0.715, 0.776],
                    [0.845, 0.747],
                    [0.874, 0.696],
                    [0.85, 0.605],
                    [0.768, 0.563],
                    [0.55, 0.578],
                    [0.44, 0.624],
                  ]
                : [
                    [0.403, 0.741],
                    [0.511, 0.76],
                    [0.724, 0.771],
                    [0.875, 0.775],
                    [0.86, 0.691],
                    [0.811, 0.618],
                    [0.71, 0.59],
                    [0.554, 0.585],
                    [0.432, 0.616],
                  ],
          );
          face(m.piano, outline, 0.039, 0.009, 0.022);
          string(m.trim, outline, 0.06, 0.012, true);
          face(
            m.blackGlass,
            outline.map(([x, y]) => [x * 0.938 + s * 0.04, y * 0.825 + 0.117]),
            0.061,
            0.002,
            0.009,
          );
          if (!kage)
            string(
              m.chrome,
              mir([
                [0.437, 0.734],
                [0.68, 0.756],
                [0.854, 0.767],
              ]),
              0.071,
              0.0048,
            );
          for (let k = 0; k < 2; k++) {
            const x = 0.518 + k * 0.173;
            const loc = mir([[x, 0.681 + k * 0.009]])[0];
            let pt = at(...loc, 0.079);
            const lamp = group(fascia, ...pt);
            lamp.rotation.y = -s * (0.138 + k * 0.3);
            lamp.scale.z = 0.61;
            cyl(lamp, m.steel, 0, 0, 0, 0.057, 0.013, 'z', 26);
            cyl(lamp, m.piano, 0, 0, -0.012, 0.049, 0.018, 'z', 26);
            oval(lamp, m.chrome, 0, 0, -0.021, 0.038, 0.038, 0.017);
            hoop(lamp, m.chrome, 0, 0, -0.027, 0.045, 0.003, 'z', 24);
            hoop(lamp, m.blackGlass, 0, 0, -0.036, 0.032, 0.005, 'z', 24);
            oval(lamp, m.beam, 0, 0.006, -0.035, 0.03, 0.021, 0.011);
            if (!sport && i !== 3 && !kage) {
              const yy = 0.604 + k * 0.004;
              const d =
                c.id === 0
                  ? [
                      [x - 0.072, 0.686],
                      [x - 0.049, 0.647],
                      [x + 0.045, 0.626],
                      [x + 0.057, 0.668],
                    ]
                  : c.id === 5
                    ? [
                        [x - 0.075, 0.627],
                        [x + 0.017, 0.618],
                        [x + 0.075, 0.702],
                      ]
                    : c.id === 3
                      ? [
                          [x - 0.068, 0.715],
                          [x - 0.042, 0.645],
                          [x + 0.055, 0.628],
                        ]
                      : pick
                        ? [
                            [x - 0.072, 0.686],
                            [x - 0.027, yy + 0.024],
                            [x + 0.025, yy + 0.026],
                            [x + 0.065, 0.709],
                          ]
                        : [
                            [x - 0.067, 0.679],
                            [x - 0.047, yy + 0.019],
                            [x - 0.03, yy + 0.01],
                            [x + 0.035, yy + 0.009],
                            [x + 0.059, yy + 0.026],
                            [x + 0.076, 0.693 + k * 0.025],
                          ];
              string(m.drl, mir(d), 0.133, 0.0094);
              string(
                m.drl,
                mir([
                  [x - 0.034, yy + 0.017],
                  [x + 0.04, yy + 0.016],
                ]),
                0.127,
                0.006,
              );
              if (c.id === 4)
                string(
                  m.accent,
                  mir([
                    [x - 0.05, 0.73],
                    [x + 0.035, 0.733],
                  ]),
                  0.108,
                  0.005,
                );
            }
          }
          if (sport) {
            if (c.id === 9) {
              for (let k = 0; k < 4; k++)
                string(
                  m.drl,
                  mir([
                    [0.592 + k * 0.066, 0.753],
                    [0.588 + k * 0.066, 0.698],
                  ]),
                  0.121,
                  0.012,
                );
            } else
              for (let k = 0; k < 7; k++)
                string(
                  m.drl,
                  mir([
                    [0.479 + k * 0.05, 0.732],
                    [0.501 + k * 0.05, 0.704],
                  ]),
                  0.12,
                  0.009,
                );
            string(
              m.drl,
              mir([
                [0.47, 0.723],
                [0.837, 0.748],
              ]),
              0.119,
              0.009,
            );
          } else if (i === 3 || kage) {
            if (c.id === 8) {
              string(
                m.drl,
                mir([
                  [0.469, 0.608],
                  [0.606, 0.616],
                  [0.79, 0.665],
                  [0.829, 0.722],
                ]),
                0.121,
                0.011,
              );
              for (let k = 0; k < 3; k++)
                string(
                  m.drl,
                  mir([
                    [0.489 + k * 0.056, 0.737],
                    [0.504 + k * 0.056, 0.684],
                  ]),
                  0.124,
                  0.008,
                );
            } else
              string(
                m.drl,
                mir([
                  [0.466, 0.633],
                  [0.481, 0.688],
                  [0.562, 0.728],
                  [0.746, 0.737],
                  [0.815, 0.713],
                ]),
                0.123,
                0.011,
              );
            if (c.id === 7)
              string(
                m.drl,
                mir([
                  [0.468, 0.716],
                  [0.534, 0.747],
                  [0.705, 0.755],
                ]),
                0.129,
                0.005,
              );
          }
          string(
            m.blinker[s < 0 ? 0 : 1],
            mir([
              [0.779, 0.729],
              [0.852, 0.746],
              [0.845, 0.705],
            ]),
            0.082,
            0.009,
          );
          pods.push(at(s * (0.645 + dx * 0.54), 0.672 + dy, 0.155));
        }
      }
    } else {
      const y0 = H - 0.205;
      // Lower apron: carbon valance, inlet mesh, individual strakes.
      const edge = [
        [0.866, 0.253],
        [0.783, 0.371],
        [0.458, 0.397],
        [0.351, 0.36],
        [0.207, 0.345],
      ];
      const coords = edge.concat(edge.map(([x, y]) => [-x, y]).reverse(), [
        [-0.777, 0.149],
        [0.777, 0.149],
      ]);
      face(m.cf, coords, 0.092, 0.009, 0.04);
      for (let k = -3; k <= 3; k++) {
        if (c.id === 11 && abs(k) === 1) continue;
        const x = 0.123 * k;
        const fin = panel(
          fascia,
          m.cf,
          [
            [-0.078, 0.148],
            [0.17, 0.117],
            [0.249, 0.239],
            [0.144, 0.31],
            [-0.067, 0.3],
          ],
          0.017,
          0.004,
        );
        fin.rotation.y = -PI / 2;
        const inset = 0.094 + 0.026 * abs(k);
        fin.position.set(x, 0, z - inset);
        beam(fascia, m.steel, [x, 0.118, z + 0.17 - inset], [x, 0.239, z + 0.249 - inset], 0.016, 0.006);
      }
      for (let s of [-1, 1]) {
        const mir = (pts) => pts.map(([x, y]) => [x * s, y]);
        const vent = mir([
          [0.684, 0.431],
          [0.788, 0.461],
          [0.843, 0.638],
          [0.87, 0.637],
          [0.875, 0.407],
          [0.678, 0.385],
        ]);
        face(m.piano, vent, 0.056, 0.006);
        for (let k = 0; k < 4; k++) {
          const y = 0.48 + 0.037 * k;
          string(m.trim, mir([[0.801 + 0.015 * k, y], [0.864, y + 0.011]]), 0.082, 0.005);
        }
        string(
          m.redGlass,
          mir([
            [0.641, 0.439],
            [0.811, 0.468],
          ]),
          0.074,
          0.015,
        );
        string(
          m.brake,
          mir([
            [0.66, 0.44],
            [0.805, 0.465],
          ]),
          0.083,
          0.007,
        );
        if (i === 10) {
          const pt = at(s * 0.652, 0.704, 0.078);
          const lamp = group(fascia, ...pt);
          lamp.rotation.y = 0.196 * s;
          cyl(lamp, m.piano, 0, 0, 0, 0.135, 0.057, 'z', 40);
          cyl(lamp, m.redGlass, 0, 0, 0.028, 0.124, 0.014, 'z', 36);
          hoop(lamp, m.tail, 0, 0, 0.044, 0.102, 0.014, 'z', 40);
          hoop(lamp, m.brake, 0, 0, 0.041, 0.067, 0.018, 'z', 40);
          cyl(lamp, m.blinker[s < 0 ? 0 : 1], 0, 0, 0.043, 0.043, 0.014, 'z', 30);
        } else if (kage) {
          face(
            m.piano,
            mir([
              [0.237, 0.626],
              [0.315, 0.91],
              [0.817, 0.939],
              [0.861, 0.862],
              [0.845, 0.615],
            ]),
            0.049,
            0.012,
          );
          for (let k = 0; k < 2; k++) {
            let pt = at(s * (0.411 + k * 0.275), 0.774 + k * 0.015, 0.087);
            let lamp = group(fascia, ...pt);
            lamp.rotation.y = s * (0.094 + k * 0.205);
            const R = 0.117 + k * 0.017;
            cyl(lamp, m.redGlass, 0, 0, 0, R, 0.051, 'z', 36);
            hoop(lamp, m.tail, 0, 0, 0.035, R * 0.795, 0.018, 'z', 36);
            hoop(lamp, m.brake, 0, 0, 0.036, R * 0.495, 0.016, 'z', 36);
            cyl(lamp, k === 1 ? m.blinker[s < 0 ? 0 : 1] : m.piano, 0, 0, 0.027, R * 0.348, 0.024, 'z', 26);
          }
        } else {
          let Hm = rs ? 0.107 : sport ? 0.125 : 0.185;
          const ta = (v) => mir(v.map(([x, y]) => [x, y0 + y * Hm]));
          let lens = ta(
            i === 8
              ? [
                  [0.06, 0.53],
                  [0.79, 0.53],
                  [0.812, 0.34],
                  [0.812, -0.31],
                  [0.777, -0.43],
                  [0.053, -0.43],
                ]
              : [
                  [0.221, 0.206],
                  [0.294, 0.49],
                  [0.636, 0.626],
                  [0.84, 0.608],
                  [0.888, 0.448],
                  [0.852, -0.234],
                  [0.731, -0.456],
                  [0.314, -0.429],
                  [0.277, -0.302],
                ],
          );
          face(m.piano, lens, 0.048, 0.011, 0.023);
          face(
            m.redGlass,
            lens.map(([x, y]) => [0.96 * x + 0.023 * s, (y - y0) * 0.844 + y0]),
            0.068,
            0.004,
          );
          string(m.piano, lens, 0.078, 0.009, true);
          if (i === 6) {
            string(
              m.tail,
              ta([
                [0.273, 0.241],
                [0.477, 0.263],
                [0.795, 0.432],
                [0.827, -0.116],
                [0.7, -0.333],
                [0.524, 0.038],
                [0.29, 0.029],
              ]),
              0.112,
              0.013,
            );
            string(
              m.brake,
              ta([
                [0.562, 0.094],
                [0.776, 0.263],
              ]),
              0.113,
              0.012,
            );
          } else if (i === 7) {
            string(
              m.tail,
              ta([
                [0.266, 0.187],
                [0.559, 0.383],
                [0.807, 0.427],
                [0.833, 0.071],
                [0.764, -0.219],
                [0.548, -0.256],
                [0.371, -0.126],
                [0.336, 0.004],
              ]),
              0.108,
              0.009,
              true,
            );
            string(
              m.brake,
              ta([
                [0.468, 0.091],
                [0.773, 0.127],
              ]),
              0.103,
              0.015,
            );
          } else if (i === 8) {
            string(
              m.tail,
              ta([
                [0.12, 0.354],
                [0.752, 0.354],
                [0.774, 0.258],
                [0.774, -0.201],
                [0.748, -0.272],
                [0.113, -0.272],
                [0.096, -0.197],
                [0.096, 0.242],
              ]),
              0.115,
              0.011,
              true,
            );
            string(
              m.brake,
              ta([
                [0.137, 0.039],
                [0.749, 0.039],
              ]),
              0.106,
              0.023,
            );
          } else if (i === 9) {
            for (let j = 0; j < 3; j++) {
              const x = 0.302 + j * 0.173;
              string(
                m.tail,
                ta([
                  [x, 0.334],
                  [x + 0.11, 0.063],
                  [x, -0.209],
                ]),
                0.113,
                0.013,
              );
              string(
                m.tail,
                ta([
                  [x + 0.11, 0.063],
                  [x + 0.169, 0.063],
                ]),
                0.113,
                0.012,
              );
            }
            string(
              m.brake,
              ta([
                [0.37, -0.277],
                [0.797, -0.274],
              ]),
              0.114,
              0.009,
            );
          } else if (c.id === 9) {
            string(
              m.tail,
              ta([
                [0.238, 0.237],
                [0.59, 0.243],
                [0.638, 0.46],
                [0.836, 0.389],
                [0.824, -0.197],
                [0.303, -0.157],
              ]),
              0.111,
              0.011,
            );
            string(
              m.brake,
              ta([
                [0.474, 0.138],
                [0.72, 0.143],
              ]),
              0.116,
              0.011,
            );
            for (let j = 0; j < 4; j++)
              string(
                m.tail,
                ta([
                  [0.336 + j * 0.066, -0.25],
                  [0.348 + j * 0.066, 0.23],
                ]),
                0.113,
                0.011,
              );
          } else if (rs || sport) {
            if (c.id === 12)
              string(
                m.tail,
                ta([
                  [0.21, 0.215],
                  [0.298, -0.167],
                  [0.797, -0.127],
                  [0.856, 0.233],
                ]),
                0.104,
                0.009,
              );
            string(
              m.tail,
              ta([
                [0, 0.217],
                [0.519, 0.259],
                [0.837, 0.363],
                [0.876, 0.289],
              ]),
              0.093,
              0.011,
            );
            string(
              m.brake,
              ta([
                [0.314, -0.127],
                [0.765, -0.096],
              ]),
              0.088,
              0.011,
            );
            if (sport)
              for (let j = 0; j < 8; j++) {
                const x = 0.394 + j * 0.052;
                string(
                  m.tail,
                  ta([
                    [x, 0.267],
                    [x + 0.036, -0.234],
                  ]),
                  0.108,
                  0.008,
                );
              }
          } else if (c.id === 6) {
            for (let j = 0; j < 2; j++)
              string(
                m.tail,
                ta([
                  [0.363, 0.28 - j * 0.43],
                  [0.798, 0.393 - j * 0.55],
                  [0.808, 0.311 - j * 0.39],
                  [0.385, 0.161 - j * 0.391],
                ]),
                0.118,
                0.012,
              );
            string(
              m.brake,
              ta([
                [0.365, 0.047],
                [0.788, 0.109],
              ]),
              0.11,
              0.019,
            );
          } else if (c.id === 8) {
            string(
              m.tail,
              ta([
                [0.259, 0.396],
                [0.837, 0.48],
                [0.796, -0.136],
                [0.497, -0.197],
                [0.265, 0.072],
              ]),
              0.11,
              0.012,
              true,
            );
            string(
              m.brake,
              ta([
                [0.307, 0.245],
                [0.772, 0.324],
              ]),
              0.101,
              0.018,
            );
          } else if (i === 3) {
            for (let j = 0; j < 3; j++)
              string(
                m.tail,
                ta([
                  [0.341, 0.313 - j * 0.197],
                  [0.671, 0.383 - j * 0.241],
                  [0.831, 0.283 - j * 0.214],
                ]),
                0.099,
                0.008,
              );
            string(
              m.brake,
              ta([
                [0.554, 0.45],
                [0.83, 0.458],
              ]),
              0.1,
              0.013,
            );
          } else {
            if (c.id === 0) {
              string(
                m.tail,
                ta([
                  [0.269, 0.377],
                  [0.773, 0.456],
                  [0.816, 0.393],
                  [0.782, -0.168],
                  [0.412, -0.236],
                  [0.327, -0.046],
                ]),
                0.111,
                0.014,
              );
            } else if (c.id === 5) {
              string(
                m.tail,
                ta([
                  [0.268, 0.098],
                  [0.74, 0.39],
                  [0.82, 0.34],
                  [0.714, -0.138],
                  [0.382, -0.019],
                ]),
                0.112,
                0.012,
              );
            } else if (c.id === 3) {
              for (let j = 0; j < 5; j++) {
                const x = 0.328 + 0.086 * j;
                string(
                  m.tail,
                  ta([
                    [x, 0.34],
                    [x + 0.096, 0.156],
                    [x + 0.121, -0.196],
                    [x + 0.119, -0.239],
                  ]),
                  0.117,
                  0.011,
                );
              }
            } else {
              const drl = ta([
                [0.27, 0.208],
                [0.372, 0.347],
                [0.632, 0.414],
                [0.813, 0.428],
                [0.847, 0.34],
                [0.815, -0.073],
                [0.749, -0.231],
                [0.584, -0.214],
                [0.48, -0.032],
                [0.362, -0.015],
              ]);
              string(m.tail, drl, 0.095, 0.013);
            }
            string(
              m.tail,
              ta([
                [0.419, -0.246],
                [0.764, -0.289],
                [0.813, -0.178],
              ]),
              0.1,
              0.006,
            );
            if (c.id === 4)
              string(
                m.trim,
                ta([
                  [0.57, 0.473],
                  [0.548, -0.475],
                ]),
                0.112,
                0.005,
              );
            string(
              m.brake,
              ta([
                [0.33, 0.23],
                [0.464, 0.248],
                [0.715, 0.296],
                [0.795, 0.266],
              ]),
              0.098,
              0.011,
            );
          }
          string(
            m.blinker[s < 0 ? 0 : 1],
            ta([
              [0.545, 0.072],
              [0.783, 0.087],
            ]),
            0.104,
            0.011,
          );
        }
        for (let j = 0; j < (sport || rs || i >= 6 || c.id === 0 ? 1 : 2); j++) {
          const x = s * (c.id === 11 ? 0.088 : sport ? 0.619 : i >= 6 || c.id === 0 ? 0.632 : 0.521 + j * 0.159);
          const pt = at(x, 0.251, 0.069);
          const radial = kage ? 0.079 : rs ? 0.08 : 0.071;
          // Roll the metal lip back into the bore on both round and rectangular tips.
          const split = sport || i === 3 || i === 8 || c.id === 0;
          const rx = !split ? radial : sport ? 0.145 : i === 3 ? 0.076 : 0.121;
          const ry = !split ? radial : sport ? 0.073 : 0.052;
          const tip = (u, inset, depth) => {
            const a = cos(TAU * u), b = sin(TAU * u);
            const scale = split ? 1 / sqrt(sqrt(a ** 4 + b ** 4)) : 1;
            return [x + (rx - inset) * a * scale, pt[1] + (ry - inset) * b * scale, pt[2] + depth];
          };
          surface(fascia, m.steel, 24, 1, (u, v) => tip(u, 0, -0.09 + v * 0.18));
          surface(fascia, split ? m.steel : m.chrome, 24, 2, (u, v) => tip(u, 0.009 * v, 0.09 + 0.006 * sin(PI * v)));
          surface(fascia, m.trim, 24, 1, (u, v) => tip(u, 0.009 + 0.004 * v, 0.09 - v * 0.05));
          panel(fascia, m.void, range(24, (k) => tip(k / 24, 0.013, 0)), 0.002, 0).position.z = pt[2] + 0.04;
          if (split) box(fascia, m.steel, x, pt[1], pt[2] + 0.065, 0.007, 2 * ry - 0.017, 0.052);
          pipes.push([x, 0.251, pt[2] + 0.103]);
        }
      }
      if (rs || c.id === 10)
        string(
          m.piano,
          [
            [-0.312, y0 + 0.002],
            [0.312, y0 + 0.002],
          ],
          0.06,
          0.038,
        );
      if (!rs && !sport && i !== 8) badge(0, H - 0.116, 0.037, 0.88);
      const y = i === 10 ? 0.509 : rs || i >= 9 ? 0.48 : 0.537;
      box(fascia, m.trim, ...at(0, y, 0.041), 0.442, 0.235, 0.016, 0.007);
      sheet(
        fascia,
        std(0xffffff, 0.38, 0.24, { map: plateTexture(c), emissive: 0x494b43, emissiveIntensity: 1.3 }),
        ...at(0, y, 0.063),
        0.394,
        0.198,
      );
      for (let s of [-1, 1]) box(fascia, m.beam, ...at(0.123 * s, y + 0.124, 0.068), 0.078, 0.008, 0.013);
      if (!rs) {
        for (let s of [-1, 1])
          string(
            m.trim,
            [
              [s * 0.842, 0.681],
              [s * 0.743, 0.641],
              [s * 0.342, 0.634],
              [s * 0.226, 0.397],
              [0, 0.397],
            ],
            0.021,
            0.004,
          );
        const label = lit(0xffffff, 0.8, {
          transparent: true,
          map: cached('label' + c.id, () =>
            makeTex(256, 64, (a) => {
              textCenter(
                a,
                c.short.toUpperCase(),
                133,
                34,
                c.short.length > 6 ? 34 : 46,
                'Race',
                '#e8e8e8',
                'italic 900',
              );
            }),
          ),
        });
        sheet(fascia, label, ...at(0.479, H - 0.045, 0.044), 0.213, 0.049).rotation.y = 0.106;
      }
    }
  }
  // Wrap the side corners of head and tail lamps onto the fenders
  for (let s of [-1, 1])
    for (let a of [-1, 1]) {
      if (((rs || i >= 6) && a === -1) || kage || i === 10 || i === 8) continue;
      fascia = a === 1 ? tail : nose;
      const y0 = a < 0 ? top(-l) - 0.093 : top(l) - 0.094;
      const coords = (u, v) => {
        let z = a * (l - pow(u, 1.36) * (a === 1 ? 0.28 : 0.233));
        const y = y0 + 0.055 * u - (1 - u * 0.94) * v * (a === 1 ? (rs || sport ? 0.083 : 0.155) : 0.106);
        let initial = (a === 1 ? 0.83 : 0.827) - v * (a === 1 ? 0.017 : 0.039);
        let from = [s * initial, y, Z(a * l, initial, y) + a * (a === 1 ? 0.038 : 0.032)];
        const b = side(s, z, y, 0.0065);
        const t = 1 - pow(1 - u, 3);
        return [lerp(from[0], b[0], t) + 0.019 * s * sin(u * PI), y, lerp(from[2], b[2], u) + 0.017 * a * sin(u * PI)];
      };
      surface(fascia, a === 1 ? m.redGlass : m.blackGlass, 22, 5, coords);
      pipe(
        fascia,
        a === 1 ? m.tail : m.trim,
        range(18, (j) => coords(j / 17, 0.21)),
        a === 1 ? 0.006 : 0.004,
        23,
      );
      pipe(
        fascia,
        m.trim,
        range(16, (j) => coords(j / 15, 0.972)),
        0.0045,
        18,
      );
    }
  fascia = wing;
  if (c.id === 12) {
    for (const s of [-1, 1]) box(fascia, m.piano, s * 0.461, 0.873, l - 0.224, 0.084, 0.203, 0.118, 0.015);
    box(fascia, m.paint, 0, 0.978, l - 0.18, 1.495, 0.071, 0.346, 0.032, 3).rotation.x = -0.127;
    box(fascia, m.cf, 0, 1.016, l - 0.041, 1.439, 0.036, 0.102, 0.017).rotation.x = -0.216;
  } else if (c.id === 11 || kage || c.id === 16) {
    const y = c.id === 16 ? 1.086 : rs ? 1.388 : 1.241,
      z = l - 0.21;
    for (const s of [-1, 1]) {
      const a = panel(
        fascia,
        m.cf,
        rs
          ? [
              [-0.18, -0.511],
              [-0.031, -0.486],
              [0.116, -0.316],
              [0.133, 0.029],
              [0.032, 0.067],
              [-0.131, 0.05],
              [-0.113, -0.02],
              [0.032, -0.042],
              [0.016, -0.24],
            ]
          : [
              [-0.172, -0.29],
              [0.023, -0.287],
              [0.103, -0.007],
              [-0.057, -0.024],
            ],
        0.036,
        0.01,
      );
      a.rotation.y = -PI / 2;
      a.position.set(s * (rs ? 0.431 : 0.621), y, z);
      const b = panel(
        fascia,
        m.cf,
        [
          [-0.229, -0.036],
          [0.174, -0.105],
          [0.194, 0.087],
          [-0.186, 0.068],
        ],
        0.024,
        0.007,
      );
      b.rotation.y = -PI / 2;
      b.position.set(s * (rs ? 0.932 : 0.85), y, z);
    }
    for (let j = 0; j < (rs ? 2 : 1); j++)
      box(
        fascia,
        m.cf,
        0,
        y - 0.035 * j,
        z - 0.071 + j * 0.169,
        rs ? 1.877 : 1.712,
        0.042,
        j ? 0.137 : 0.216,
        0.02,
        2,
      ).rotation.x = -0.114 - j * 0.248;
  } else {
    surface(fascia, m.cf, 48, 6, (u, v) => {
      const a = 2 * u - 1,
        z = l - 0.139 + 0.132 * v - 0.076 * a * a,
        pt = deck(z, a * 0.874);
      return [pt[0], pt[1] + 0.017 + 0.047 * v + 0.013 * sin(PI * v), pt[2] + 0.046 * v];
    });
    pipe(
      fascia,
      m.piano,
      range(30, (j) => {
        let a = j / 14.5 - 1;
        let p = deck(l - 0.012 - 0.076 * a * a, a * 0.88);
        return [p[0], p[1] + 0.062, p[2] + 0.047];
      }),
      0.014,
      34,
    );
  }
  batch(nose);
  batch(tail);
  batch(wing);
  return { pods, pipes, fascia: ends, nose, tail, wing };
}

/* ── WHEELS ── */
function tireMap() {
  return cached('sidewall', () =>
    makeTex(
      2048,
      128,
      (c, w, h) => {
        c.fillStyle = '#25272a';
        c.fillRect(0, 0, w, h);
        const grad = c.createLinearGradient(0, 0, 0, h);
        for (let [p, col] of [
          [0, '#121319'],
          [0.13, '#282a2e'],
          [0.17, '#1f2126'],
          [0.52, '#212329'],
          [0.81, '#1b1d22'],
          [1, '#12151b'],
        ])
          grad.addColorStop(p, col);
        c.fillStyle = grad;
        c.fillRect(0, 0, w, h);
        for (let j = 0; j < 2; j++) {
          textCenter(c, 'V E L O X     G R I P    X', j * 1024 + 278, 66, 39, 'Inter', '#34383b', 850);
          textCenter(c, '295 / 30  ZR 21    102 Y     EXTRA LOAD', j * 1024 + 784, 66, 20, 'Inter', '#373a3d');
          for (let k = 0; k < 9; k++) {
            c.fillStyle = '#32353a';
            c.fillRect(j * 1024 + k * 16 + 442, 87, 6, 11);
          }
        }
        for (let j = 0; j < 256; j++) {
          c.fillStyle = '#121317';
          c.fillRect(j * 8, 7, 2, 7);
        }
      },
      true,
      true,
    ),
  );
}
function wheelAssembly(c, m) {
  const r = c.r,
    scale = r / 0.358,
    section = c.style === 2 ? 0.154 : 0.142;
  const fixed = group(),
    spin = group();
  const brushed = cached('brushed', () => makeTex(256, 256, (p, w, h) => {
    for (let y = 0; y < h; y++) {
      const level = Math.round(217 + 21 * sin(2.47 * y) + 16 * cos(0.79 * y));
      p.fillStyle = 'rgb(' + level + ',' + level + ',' + level + ')';
      p.fillRect(0, y, w, 1);
    }
  }, false, true));
  m.alloy.roughnessMap = brushed;
  const tread = std(0xffffff, 0.71, 0.01, { map: tireMap(), bumpMap: tireMap(), bumpScale: 0.0012 });
  const tireProfile = [
    [0.25, -0.127],
    [0.277, -0.145],
    [0.308, -0.15],
    [0.337, -0.143],
    [0.353, -0.127],
    [0.358, -0.102],
    [0.358, -0.065],
    [0.351, -0.061],
    [0.351, -0.057],
    [0.358, -0.054],
    [0.358, -0.005],
    [0.353, -0.003],
    [0.353, 0.003],
    [0.358, 0.006],
    [0.358, 0.054],
    [0.351, 0.057],
    [0.351, 0.062],
    [0.358, 0.065],
    [0.358, 0.101],
    [0.354, 0.125],
    [0.351, 0.13],
    [0.341, 0.141],
    [0.32, 0.149],
    [0.287, 0.15],
    [0.264, 0.146],
    [0.253, 0.141],
    [0.249, 0.13],
  ];
  function lathe(mat, prof, n = 54) {
    surface(
      spin,
      mat,
      n,
      prof.length - 1,
      (u, v, j, k) => {
        const [a, b] = prof[k];
        return [a * cos(TAU * u), a * sin(TAU * u), b];
      },
      (u, v) => [1 - u, 1 - v],
    );
  }
  lathe(m.rubber, tireProfile.slice(0, 21), 64);
  lathe(tread, tireProfile.slice(20), 72);
  // Flush bead and milled lip
  lathe(
    m.alloy,
    [
      [0.255, -0.126],
      [0.255, 0.139],
      [0.267, 0.145],
      [0.265, 0.152],
      [0.258, 0.154],
      [0.251, 0.15],
      [0.248, 0.144],
      [0.239, 0.137],
      [0.235, 0.123],
      [0.235, 0.076],
    ],
    60,
  );
  hoop(spin, m.rubber, 0, 0, 0.149, 0.273, 0.004, 'z', 52);
  hoop(spin, m.steel, 0, 0, 0.147, 0.248, 0.003, 'z', 56);
  cyl(spin, m.void, 0, 0, -0.037, 0.25, 0.178, 'z', 48);
  // Bake the machined rings, drill holes and slots into the planar cap UVs.
  const disc = cached('drilled-disc', () => makeTex(256, 256, (p) => {
    p.translate(128, 128);
    p.fillStyle = '#777b80';
    p.fillRect(-128, -128, 256, 256);
    for (let r = 72; r < 126; r++) {
      const l = Math.round(191 + 12 * sin(2.31 * r) + 7 * cos(0.43 * r));
      p.strokeStyle = `rgb(${l},${l + 3},${l + 6})`;
      p.beginPath();
      p.arc(0, 0, r, 0, TAU);
      p.stroke();
    }
    for (let j = 0; j < 14; j++) {
      p.rotate(TAU / 14);
      p.strokeStyle = '#454950';
      p.beginPath();
      p.moveTo(84, -10);
      p.lineTo(118, 7);
      p.stroke();
      p.fillStyle = '#18191d';
      p.strokeStyle = '#e5e7e9';
      for (let k = 0; k < 4; k++) {
        p.beginPath();
        p.arc(81 + 12 * k, 10 * k, 3.1, 0, TAU);
        p.fill();
        p.stroke();
      }
    }
  }));
  const rotor = std(0xffffff, 0.33, 0.72, { map: disc, emissive: 0xff3207, emissiveIntensity: 0 });
  cyl(spin, rotor, 0, 0, 0.064, 0.212, 0.031, 'z', 48);
  cyl(spin, m.steel, 0, 0, 0.084, 0.113, 0.023, 'z', 32);
  hoop(spin, m.trim, 0, 0, 0.082, 0.118, 0.005, 'z', 36);
  hoop(spin, m.chrome, 0, 0, 0.08, 0.209, 0.002, 'z', 48);
  box(fixed, m.caliper, 0.167, 0, 0.073, 0.081, 0.22, 0.071, 0.029, 2);
  box(fixed, m.caliper, 0.168, 0, 0.107, 0.068, 0.182, 0.017, 0.008);
  for (let j of [-1, 1]) cyl(fixed, m.caliper, 0.17, j * 0.036, 0.109, 0.024, 0.023, 'z', 12);
  for (const s of [-1, 1])
    box(fixed, m.chrome, 0.165, s * 0.016, 0.124, 0.006, 0.036, 0.002).rotation.z = 0.42 * s;
  for (const s of [-1, 1]) {
    cyl(fixed, m.chrome, 0.17, s * 0.068, 0.116, 0.008, 0.006, 'z', 6);
    box(fixed, m.caliper, 0.181, s * 0.043, 0.119, 0.009, 0.068, 0.009);
  }
  const n = [5, 6, 7, 9, 5, 8, 7, 5, 8, 5, 5, 10, 7, 6, 5, 6, 9, 5, 10, 6][c.id];
  // Fit each fork inside its angular sector so dense designs leave the disc visible.
  const fan = min(1, 1.85 * sin(PI / n));
  const twist = [
    0.012, -0.019, 0.009, 0.018, 0.0, 0.023, -0.009, 0.022, 0.023, -0.025, 0.027, 0.018, 0.011, -0.018, -0.028, 0.016,
    0.027, -0.012, -0.024, 0.005,
  ][c.id];
  for (let j = 0; j < n; j++) {
    let base = group(spin);
    base.rotation.z = (TAU * j) / n;
    const double = ![1, 3, 5, 8, 11, 13, 15, 16].includes(c.id);
    for (let k of double ? [-1, 1] : [1]) {
      const broad = c.style === 4 || c.style === 8 ? 0.009 : c.style === 5 ? 0.004 : 0;
      const delta = c.style === 3 ? 0.062 : 0.042;
      const sp = panel(
        base,
        m.alloy,
        [
          [0.04, -0.01 - broad],
          [0.073, -0.012 - broad],
          [0.148, -0.007 - broad * 0.5],
          [0.227, delta - 0.022],
          [0.247, delta - 0.02],
          [0.24, delta + 0.009],
          [0.164, 0.027],
          [0.111, 0.021 + broad],
          [0.067, 0.021 + broad],
        ],
        0.021,
        0.003,
      );
      warp(sp, (x, y, a) => [
        x,
        (double ? k * (0.76 * y + 0.017) * fan : y * 0.82) + (twist * x) / 0.23,
        0.116 + 0.032 * ease(0.06, 0.218, x) - 0.022 * ease(0.21, 0.248, x) + y * 0.09 + a,
      ]);
      if (double && ![0, 2, 6, 12, 14, 17].includes(c.id)) {
        const sub = panel(
          base,
          m.alloy,
          [
            [0.105, 0.005],
            [0.142, 0.004],
            [0.247, 0.083],
            [0.233, 0.101],
            [0.18, 0.062],
          ],
          0.011,
          0.002,
        );
        warp(sub, (x, y, a) => [x, k * y * fan + (twist * x) / 0.23, 0.124 + 0.019 * sin((x * PI) / 0.247) + a]);
      }
      if (c.style === 5)
        pipe(
          base,
          m.chrome,
          [
            [0.084, k * 0.019, 0.137],
            [0.161, k * 0.034 + 0.018, 0.15],
            [0.221, k * 0.064 + 0.024, 0.153],
          ],
          0.004,
          7,
        );
    }
  }
  cyl(spin, m.alloy, 0, 0, 0.111, 0.076, 0.056, 'z', 32);
  cyl(spin, m.piano, 0, 0, 0.144, 0.034, 0.018, 'z', 26);
  hoop(spin, m.chrome, 0, 0, 0.15, 0.033, 0.0022, 'z', 28);
  if (c.id !== 11)
    for (let k = 0; k < 5; k++) {
      const x = 0.054 * sin((k * TAU) / 5),
        y = 0.054 * cos((k * TAU) / 5);
      cyl(spin, m.void, x, y, 0.141, 0.012, 0.009, 'z', 12);
      cyl(spin, m.steel, x, y, 0.147, 0.008, 0.011, 'z', 6);
    }
  for (const side of [-1, 1])
    box(spin, m.chrome, 0.008 * side, 0, 0.155, 0.006, 0.028, 0.003).rotation.z = -0.6 * side;
  for (let j = 0; j < 48; j++) {
    let a = (j * TAU) / 48;
    const slot = box(spin, m.void, 0.355 * cos(a), 0.355 * sin(a), 0.088, 0.007, 0.006, 0.056);
    slot.rotation.order = 'ZXY';
    slot.rotation.z = a;
    slot.rotation.x = 0.429;
  }
  batch(spin);
  batch(fixed);
  const hub = group();
  hub.add(fixed, spin);
  hub.scale.set(scale, scale, section / 0.142);
  return { hub, rotor };
}
function reflectedCar(root, fascia, m, G) {
  const r = group(root),
    { l, w, front, back, c, top, deck, side } = G;
  // Only sub-pixel details are discarded in the rough planar reflection.
  // Lighting elements below are the very same lens geometries as the body.
  const skin = std(m.paint.color, 0.32, 0.68, { envMapIntensity: 0.72 });
  skin.color = m.paint.color;
  for (let s of [-1, 1]) {
    surface(r, skin, 17, 4, (u, v) => {
      const z = lerp(-l, l, u);
      return side(s, z, lerp(0.148, top(z) - 0.032, v));
    });
    for (let z of [front, back]) cyl(r, m.rubber, s * (w - 0.142), c.r, z, c.r, 0.28, 'x', 15);
    surface(r, skin, 16, 5, (u, v) => {
      const d = deck(l * s, 2 * u - 1);
      const x = d[0],
        y = lerp(0.157, d[1], v);
      return [x, y, G.Z(s * l, x, y) - s * 0.017];
    });
  }
  box(r, m.rubber, 0, 0.213, 0, w * 1.853, 0.127, l * 1.873);
  surface(r, skin, 15, 8, (u, v) => deck(lerp(-l, l, u), v * 2 - 1));
  box(r, m.trim, 0, (G.h + 0.77) * 0.5, 0.249, w * 1.52, G.h - 0.84, l * 0.84, 0.196);
  batch(r);
  const bulbs = new Set([m.drl, m.tail, m.beam, m.brake, ...m.blinker]);
  fascia.traverse((o) => {
    if (o.isMesh && bulbs.has(o.material)) {
      const lamp = new T.Mesh(o.geometry, o.material);
      r.add(lamp);
    }
  });
  r.visible = false;
  return r;
}
// A feathered footprint with denser contact at the tyres follows the road frame,
// independent of sprung body roll and paint reflections.
function contactShadow(root, { c, w, rs, front, back }) {
  const track = w - (rs ? 0.157 : 0.146);
  const width = c.W + 1.04, length = c.L + 1.2;
  const map = cached('contact-' + c.id, () =>
    makeTex(
      192,
      384,
      (ctx, w, h) => {
        // Work in metres so the falloff and tyre patches stay consistent across models.
        ctx.translate(w / 2, h / 2);
        ctx.scale(w / width, h / length);
        ctx.filter = 'blur(11px)';
        ctx.fillStyle = 'rgba(0,0,0,.55)';
        ctx.beginPath();
        ctx.roundRect(-c.W / 2 + 0.12, -c.L / 2 + 0.2, c.W - 0.24, c.L - 0.4, 0.36);
        ctx.fill();
        ctx.filter = 'none';
        for (const x of [-track, track])
          for (const z of [front, back]) {
            ctx.save();
            ctx.translate(x, z);
            ctx.scale(1, 1.3);
            const contact = ctx.createRadialGradient(0, 0, 0.065, 0, 0, 0.28);
            contact.addColorStop(0, '#000');
            contact.addColorStop(0.38, 'rgba(0,0,0,.72)');
            contact.addColorStop(1, 'rgba(0,0,0,0)');
            ctx.fillStyle = contact;
            ctx.fillRect(-0.28, -0.28, 0.56, 0.56);
            ctx.restore();
          }
      },
      false,
    ),
  );
  const mat = new T.MeshBasicMaterial({ map, transparent: true, depthWrite: false, color: 0x000000, opacity: 0.84 });
  const o = sheet(root, mat, 0, 0.014, 0, width, length);
  o.rotation.x = -PI / 2;
  o.renderOrder = -1;
  return o;
}

// A single invalid HDR fragment can spread across a whole rectangle in the
// bloom mip chain. Keep the surface colour and alpha when lighting fails.
export function guardCarLighting(root) {
  const materials = new Set();
  root.traverse(({ material }) => {
    if (material?.isMeshStandardMaterial) materials.add(material);
  });
  for (const material of materials) {
    const compile = material.onBeforeCompile;
    const key = material.customProgramCacheKey();
    material.customProgramCacheKey = () => key + ':finite-car';
    material.onBeforeCompile = function (shader, renderer) {
      compile.call(this, shader, renderer);
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <opaque_fragment>',
        `#include <opaque_fragment>
        if (any(isnan(gl_FragColor.rgb)) || any(isinf(gl_FragColor.rgb))) gl_FragColor.rgb = diffuse;
        gl_FragColor.rgb = clamp(gl_FragColor.rgb, 0., 1024.);`,
      );
    };
  }
}

export function buildCar(c, appearance) {
  const root = group(),
    body = group(root),
    shell = group(body);
  const m = carMaterials(c),
    G = layout(c),
    shadow = contactShadow(root, G);
  applyFinish({ m, appearance }, c);
  const van = c.van && vanBody(body, shell, m, G, plateTexture);
  if (!van) {
    coachwork(shell, m, G);
    batch(shell);
  }
  const { cabin, windows } = van || greenhouse(body, m, G);
  const seating = frontSeats(cabin, m, G);
  const { pods, pipes, fascia, nose, tail, wing } = van || (c.electric
    ? electricEnds(body, m, G, plateTexture)
    : buildEnds(body, m, G));
  const wheels = [],
    { hub, rotor } = wheelAssembly(c, m);
  const lowTire = cyl(null, m.rubber, 0, 0, 0, c.r, 0.274, 'x', 24);
  // Render just the bonnet surface from this mount, without the closed body shell.
  const hood = surface(root, m.paint, 24, 32, (u, v) =>
    G.deck(lerp(-G.l, van ? -1.78 : -1, u), 2 * v - 1));
  hood.visible = false;
  const cast = reflectedCar(root, fascia, m, G);
  const unsprung = group(root);
  for (let ax of [G.front, G.back])
    for (let s of [-1, 1]) {
      const hubRoot = group(unsprung, s * (G.w - (G.rs ? 0.157 : 0.146)), c.r, ax);
      const copy = hub.clone();
      copy.rotation.y = (s * PI) / 2;
      const tire = lowTire.clone();
      tire.visible = false;
      hubRoot.add(copy, tire);
      wheels.push({ hub: hubRoot, copy, tire, spin: copy.children[1], s, front: ax === G.front });
    }
  // Use a tapered sheet per lens. Interpolate lateral distance in metres so the
  // feathered edges stay smooth even when looking straight into a headlight.
  const shafts = group(body);
  const scatter = shader(vWorld, `
    varying vec2 tx;
    uniform float power;
    uniform vec3 tint;
    void main(){
      float fade=smoothstep(0.,.018,tx.y)*(1.-tx.y)*(1.-tx.y);
      float cone=1.-smoothstep(0.,.085+2.15*tx.y,abs(tx.x));
      gl_FragColor=vec4(tint,fade*power*cone);
    }`, { power: 0, tint: C(yellowLights(c) ? 0xffd571 : 0xc5e3ff) },
    { transparent: true, depthWrite: false, side: T.FrontSide, blending: T.AdditiveBlending });
  const spread = (u, v) => (2 * u - 1) * (0.085 + 2.15 * v);
  for (const side of [-1, 1]) {
    const [x, y, z] = pods.find(p => p[0] * side > 0) || [side * G.w * 0.68, 0.65, -G.l];
    surface(shafts, scatter, 1, 1, (u, v) => [
      x + side * 0.31 * v + spread(u, v),
      y * (1 - v) + 0.018,
      z - 0.09 - 16 * v,
    ], (u, v) => [spread(u, v), v]);
  }
  const glows = pods.map((pt) => halo(body, ...pt, 1.06, 0.35, yellowLights(c) ? 0xffc238 : 0xc9e5ff, 0.26));
  const rearY = van ? 1.135 : c.electric ? 0.91 : G.top(G.l) - 0.191;
  const rears = [-1, 1].map((s) =>
    halo(body, s * (van ? 0.847 : 0.626), rearY, G.l + 0.061, van ? 0.32 : 0.95, van ? 0.74 : 0.25, 0xff1012, 0.29),
  );
  const exhaust = group(body);
  const hot = shader(
    vWorld,
    `varying vec3 wp; varying vec2 tx;
 uniform float t;
 void main(){float d=length(tx-vec2(.5,.02));
 float a=smoothstep(.0,.19,1.-tx.y)*(1.-smoothstep(.15,.65,d));
 vec3 col=mix(vec3(.17,1.35,5.2),vec3(6.4,1.75,.28),smoothstep(.11,.48,tx.y));
 gl_FragColor=vec4(col*a,a*.86);}`,
    { t: 0 },
    { transparent: true, blending: T.AdditiveBlending, depthWrite: false },
  );
  for (const [x, y, z] of pipes) {
    surface(exhaust, hot, 9, 5, (u, v) => [
      x + 0.055 * cos(u * TAU) * (1 - v),
      y + 0.055 * sin(u * TAU) * (1 - v) - v * 0.018,
      z + v * 0.415,
    ]);
    halo(exhaust, x, y, z + 0.041, 0.51, 0.304, 0xff630e, 0.74);
  }
  exhaust.visible = false;
  const eye = group(body);
  if (!van) pipe(
    eye,
    m.brake,
    [
      [-0.252, G.h - 0.125, G.roofBack + 0.39],
      [0.252, G.h - 0.125, G.roofBack + 0.39],
    ],
    0.009,
  );
  guardCarLighting(root);
  function signals(braking, blink, beam, heat, flame, wet, time, garage = false) {
    m.tail.color.set(0xff0c1b).multiplyScalar(braking ? 9.4 : 2.65);
    m.brake.color.set(0xff1923).multiplyScalar(braking ? 14.2 : 0.13);
    m.beam.color.set(yellowLights(c) ? 0xffdc83 : 0xe0f3ff).multiplyScalar(beam ? 14 : garage ? 1.65 : 5.8);
    const on = blink && time % 0.736 < 0.37;
    for (let j = 0; j < 2; j++) {
      m.blinker[j].color.set(on ? 0xff8b09 : 0x2b1b13).multiplyScalar(on ? 5.8 : 0.8);
      glows[j].material.opacity = beam ? 0.83 : garage ? 0.26 : 0.46;
      rears[j].material.opacity = braking ? 0.91 : 0.28;
    }
    rotor.emissiveIntensity = heat * 2.85;
    m.paint.userData.wet.value = wet;
    exhaust.visible = flame > 0;
    if (flame > 0) {
      hot.uniforms.t.value = time;
      exhaust.scale.z = 1 + flame * (0.085 + 0.047 * sin(time * 184));
      exhaust.position.z = (1 - exhaust.scale.z) * G.l;
    }
  }
  return {
    root,
    shadow,
    body,
    shell,
    hood,
    appearance,
    fascia,
    nose,
    tail,
    wing,
    cabin,
    seating,
    windows,
    m,
    G,
    wheels,
    rotor,
    pods,
    pipes,
    shafts,
    scatter,
    glows,
    rears,
    signals,
    exhaust,
    eye,
    cast,
    unsprung,
  };
}
