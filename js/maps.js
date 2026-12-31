import { weather } from './weather.js';
import { wetGLSL, wetParams, parkingWall } from './garage.js';
import { config, prefs } from './career.js';
import { audioMix } from './audio.js';
import {
  T,
  TAU,
  PI,
  abs,
  sin,
  cos,
  pow,
  floor,
  min,
  max,
  hypot,
  clamp,
  mod,
  sqr,
  smooth,
  ease,
  lerp,
  V,
  C,
  range,
  randomSeed,
  texCache,
  makeTex,
  cached,
  textCenter,
  grid,
  shader,
  vWorld,
  geometry,
  mesh,
  group,
  sheet,
  lit,
  std,
  halo,
  glowTex,
  uniforms,
  dropGroup,
} from './core.js';
import {
  car,
  scene,
  sky,
  model,
  world,
  lights,
  film,
  cam,
  visibleView,
  flow,
  raceTime,
  elapsed,
  wetness,
  dusk,
  storm,
  renderer,
  underground,
} from './main.js';

import { bays, gasBays, islands, pillars, pumps, fuelLanes, shops } from './services.js';
import { period, underpasses, paved, rightEdge, dividerWidth, pullOff, plazaHalfLength, routeAt, tunnelAt, roadRot, roadVector } from './road.js';
/* ── ROAD TEXTURES ── */
function roadTexture(width, height, draw) {
  const map = makeTex(width, height, draw, false, true);
  const maxAnisotropy = renderer.capabilities.getMaxAnisotropy();
  map.anisotropy = min(maxAnisotropy, navigator.maxTouchPoints ? 4 : 8);
  return map;
}
// Tileable asphalt aggregate, slopes (RG), dry roughness (B) and water depth.
function surfMaps() {
  if (texCache.roadmaps) return texCache.roadmaps;
  const n = 1024,
    rand = randomSeed(371160),
    h = new Float32Array(n * n),
    wet = new Float32Array(n * n);
  const octave = (f, amp, target) => {
    const a = Float32Array.from({ length: f * f }, () => rand() - 0.5),
      k = f / n;
    for (let y = 0, p = 0; y < n; y++) {
      const a0 = ((y * k) | 0) * f,
        a1 = (a0 + f) % (f * f),
        v = smooth(y * k - ((y * k) | 0));
      for (let x = 0; x < n; x++, p++) {
        const i = (x * k) | 0,
          j = (i + 1) % f,
          u = smooth(x * k - i);
        target[p] += amp * lerp(lerp(a[a0 + i], a[a0 + j], u), lerp(a[a1 + i], a[a1 + j], u), v);
      }
    }
  };
  for (let f = 4; f <= 1024; f *= 2) octave(f, 0.47 * pow(f / 4, -0.37), wet);
  for (let f = 8; f <= n; f *= 2) octave(f, 0.08 + 0.16 * smooth(min(1, f / 384)), h);
  // Broken mineral faces and pits span a few texels. Wrap their edges before taking derivatives.
  for (let i = 0; i < h.length; i++) {
    const r = rand();
    h[i] += (r - 0.5) * 0.12 - 0.034;
    if (r > 0.94 || r < 0.05) {
      const chip = r > 0.5 ? 0.22 : -0.21;
      h[i] += chip;
      h[(i & -n) | ((i + 1) & (n - 1))] += chip * 0.57;
      h[(i + n) & (h.length - 1)] += chip * 0.43;
    }
  }
  const albedo = new Uint8ClampedArray(n * n * 4),
    normal = new Uint8ClampedArray(n * n * 4),
    mask = new Uint8ClampedArray(n * n * 4);
  for (let y = 0, i = 0; y < n; y++)
    for (let x = 0; x < n; x++, i++) {
      const k = i * 4,
        j = n - 1,
        val = h[i],
        l = (val + 0.465) * 255;
      albedo[k] = l;
      albedo[k + 1] = l;
      albedo[k + 2] = l + 4;
      albedo[k + 3] = 255;
      const dx = h[y * n + ((x + 1) & j)] - h[y * n + ((x - 1) & j)];
      const dy = h[((y + 1) & j) * n + x] - h[((y - 1) & j) * n + x];
      normal[k] = 128 + dx * 201;
      normal[k + 1] = 128 + dy * 201;
      normal[k + 2] = 255 * (0.71 - 0.24 * val + 0.14 * (abs(dx) + abs(dy)));
      normal[k + 3] = 255;
      mask[k] = 255 * (wet[i] + 0.466);
      mask[k + 1] = 255 * lerp(0.45, 0.05, ease(0.476, 0.635, wet[i] + 0.466));
      mask[k + 2] = rand() * 255;
      mask[k + 3] = 255;
    }
  const toTex = (arr) => roadTexture(n, n, (a) => a.putImageData(new ImageData(arr, n, n), 0, 0));
  const maps = { albedo: toTex(albedo), slopes: toTex(normal), depth: toTex(mask) };
  texCache.roadmaps = maps;
  return maps;
}
// One repeat spans all four lanes. Red holds rubber and bitumen, green holds
// polished wheel paths. Wrap the brush strokes across both atlas boundaries.
function roadWear() {
  return cached('roadWear', () =>
    roadTexture(
      768,
      1536,
      (p, w, h) => {
        const rand = randomSeed(24067);
        p.fillStyle = '#000';
        p.fillRect(0, 0, w, h);
        p.scale(w / 14.8, h / 60);
        // Polish two soft tracks per lane beneath the individual tyre streaks.
        for (let lane = 0; lane < 4; lane++) {
          const left = lane * 3.7;
          const band = p.createLinearGradient(left, 0, left + 3.7, 0);
          for (const path of [0.28, 0.72]) {
            band.addColorStop(path - 0.13, '#000');
            band.addColorStop(path, '#006600');
            band.addColorStop(path + 0.13, '#000');
          }
          p.fillStyle = band;
          p.fillRect(left, 0, 3.7, 60);
        }
        p.lineCap = 'round';
        function trace(path, width, color) {
          p.lineWidth = width;
          p.strokeStyle = color;
          for (const dx of [0, -14.8, 14.8]) {
            for (const dy of [0, -60, 60]) {
              p.beginPath();
              for (const [x, y] of path) p.lineTo(x + dx, y + dy);
              p.stroke();
            }
          }
        }
        for (let i = 0; i < 132; i++) {
          const x = (i % 4 + 0.5) * 3.7 + (rand() - 0.5) * 0.78,
            y = rand() * 60,
            length = 2 + rand() * 16,
            drift = (rand() - 0.5) * (i < 6 ? 3.4 : 0.58);
          for (const side of [-0.8, 0.8]) {
            const line = range(9, (k) => [x + side + drift * sqr(k / 8), y + length * k / 8]);
            trace(line, 0.045 + rand() * 0.19, i < 6 ? '#ff501e75' : '#44ff0020');
            if (i < 6) trace(line, 0.127, '#ff250052');
          }
        }
        for (let i = 0; i < 46; i++) {
          let x = rand() * 14.8, y = rand() * 60;
          const path = [[x, y]], a = rand() * TAU;
          for (let k = 0; k < 22; k++) {
            x += 0.089 * cos(a) + (rand() - 0.5) * 0.132;
            y += 0.11 * sin(a) + (rand() - 0.5) * 0.21;
            path.push([x, y]);
          }
          trace(path, 0.056, '#ff000037');
          trace(path, 0.024, '#ff0000ca');
        }
      },
    ),
  );
}
/* ── SKY ── */
// Horizon atlas with three scales of offices, apartments and harbor facilities.
function tokyo() {
  return cached('metropolis', () =>
    makeTex(
      8192,
      768,
      (p, W, H) => {
        const rand = randomSeed(814);
        let y0 = 626;
        const point = (x, y, r, k) => {
          const grad = p.createRadialGradient(x, y, 0, x, y, r);
          grad.addColorStop(0, k);
          grad.addColorStop(0.095, k);
          grad.addColorStop(0.33, k + '85');
          grad.addColorStop(1, k + '00');
          p.fillStyle = grad;
          p.fillRect(x - r, y - r, r * 2, r * 2);
        };
        const row = (cx, cy, w, space, r, k) => {
          p.fillStyle = k;
          for (let x = cx; x < cx + w; x += space) if (rand() > 0.28) p.fillRect(x, cy, r, 1.4);
        };
        function building(x, y, bw, bh, l) {
          const t = Math.round(y - bh),
            roof = floor(rand() * 5),
            apart = rand() < 0.28,
            skin = rand(),
            side = 0.12 + 0.26 * rand();
          const shade = 7 + floor(rand() * 6) + l * 7;
          let grad = p.createLinearGradient(x, t, x, y);
          grad.addColorStop(0, 'rgb(' + shade + ',' + (shade + 8 + l * 4) + ',' + (shade + 17 + l * 7) + ')');
          grad.addColorStop(1, 'rgb(' + (shade + 6) + ',' + (shade + 17) + ',' + (shade + 33) + ')');
          p.fillStyle = grad;
          p.fillRect(x, t, bw, bh + 44);
          p.fillRect(x + bw * 0.147, t - roof, bw * 0.54, roof);
          // Stepped office crowns and thin illuminated parapets break up the horizon.
          if (bh > 82 && !apart) {
            const crown = 7 + floor(14 * skin);
            p.fillRect(x + 2, t - crown, bw - 4, crown);
            p.fillRect(x + bw * 0.29, t - crown - 6, bw * 0.42, 6);
            p.fillStyle = skin < 0.35 ? '#ffc282' : '#92c7de';
            p.fillRect(x + 2, t - crown + 2, bw - 4, 1);
            p.fillStyle = grad;
          }
          if (rand() < 0.42) p.fillRect(x + bw * 0.771, t - 3, bw * 0.114, 4);
          p.fillStyle = '#03091277';
          p.fillRect(x, t, bw * side, bh + 28);
          const ww = 1 + floor(rand() * 3),
            vh = l === 2 ? 3 : 4 + floor(rand() * 3),
            fh = rand() < 0.4 ? 1 : 2;
          const colors = [
            '#7196ad',
            '#d2ba93',
            '#7594ad',
            '#8abcd2',
            '#609aaa',
            '#93adb5',
            '#bdd5d8',
            '#8c989a',
            '#f5bf7e',
          ];
          const theme = rand() < 0.24 ? 7 : floor(rand() * colors.length);
          const power = 0.026 + 0.62 * pow(rand(), 1.7);
          for (let yy = t + 4; yy < y - 1; yy += vh) {
            const on = rand() < power,
              bright = rand() < 0.034;
            if (apart && !on && yy < t + 12) continue;
            if (!apart && skin < 0.48) {
              p.fillStyle = '#5b718627';
              p.fillRect(x + 0.5, yy - 1, bw - 1, 0.81);
            }
            for (let xx = Math.round(x) + 1; xx < x + bw - 1.1; xx += ww + (apart ? 2 : 1)) {
              const z = rand();
              if (z < (apart ? 0.52 : 0.38) && !on) continue;
              p.globalAlpha = clamp(
                (0.15 + rand() * 0.64) *
                  (on || bright ? 1.49 : 0.55) *
                  (l === 0 ? 1 : 0.77) *
                  (xx < x + bw * side ? 0.65 : 1),
              );
              const color = bright ? '#e5f6ff' : colors[rand() < 0.74 ? theme : floor(rand() * colors.length)];
              p.fillStyle = color;
              if (on || z > 0.87) p.fillRect(xx, yy, min(ww, x + bw - xx), fh);
              else {
                p.globalAlpha *= 0.43;
                p.fillRect(xx, yy, min(ww, x + bw - xx), fh * 0.77);
              }
              p.globalAlpha = 1;
            }
            if (bright && l !== 2) row(x + 1, yy, bw - 2, 2.7, 1.8, '#b3d0d8');
            if (apart && rand() < 0.54) {
              p.fillStyle = '#071322';
              p.fillRect(x, yy + fh, bw, 0.7);
            }
          }
          if (l !== 2 && bh > 48) {
            if (rand() < 0.62) {
              p.fillStyle = '#0e2136';
              p.fillRect(x + bw * 0.32, t - 8 - roof, 0.97, 9);
              point(x + bw * 0.32, t - 9 - roof, 3.66, '#fa3833');
            }
            for (let k of [0.013, 0.92]) if (rand() < 0.713) point(x + bw * k, t, rand() * 3 + 3, '#fc392b');
            if (rand() < 0.18) {
              p.fillStyle = rand() < 0.31 ? '#ff8458' : '#b8d5f7';
              p.fillRect(x + 1, t + 2, bw - 2, 1.65);
            }
            if (rand() < 0.38) {
              const type = rand() > 0.42,
                sy = 5 + rand() * 7;
              p.fillStyle = type ? '#bb3534' : '#aac4cd';
              p.fillRect(x + bw * 0.164, t - sy - 1, bw * 0.59, sy + 2);
              textCenter(
                p,
                ['芝浦', '首都', '品川', '東京', '湾岸'][~~(rand() * 5)],
                x + bw * 0.46,
                t - sy * 0.48,
                sy * 0.8,
                'JP',
                type ? '#fff3c5' : '#3c555a',
              );
            }
          }
        }
        p.fillStyle = '#182b40';
        p.fillRect(0, y0 - 11, W, H - y0 + 11);
        for (let l = 2; l >= 0; l--) {
          for (let x = -1; x < W;) {
            const w = 6 + (2 - l) * 3 + rand() * (31 - l * 3);
            const cluster = 0.43 + 0.69 * sqr(sin(x * TAU * 7 / W)) + 0.23 * sin(x * TAU * 36 / W);
            const bh =
              21 +
              (l === 2 ? 87 : l === 1 ? 160 : 101) * (pow(rand(), 2.2) * cluster * (0.7 + 0.7 * rand())) +
              rand() * 15;
            building(x, y0 - 9 * l, w, bh, l);
            x += w * (0.66 + 0.61 * rand());
          }
          p.fillStyle = 'rgba(42,72,99,.13)';
          p.fillRect(0, y0 - 68, W, 84);
        }
        for (let k = 0; k < 3700; k++) {
          let x = rand() * W,
            y = y0 - rand() * 24;
          const col = ['#ffae68', '#f6dbc7', '#fff3c8', '#b9deff', '#e54d31', '#82d0d4'][floor(rand() * 6)];
          point(x, y, rand() * 5 + 1, col);
        }
      },
      true,
    ),
  );
}
function towerTexture() {
  return cached('tower', () =>
    makeTex(
      512,
      1152,
      (p) => {
        const rand = randomSeed(1001),
          cx = 256;
        const line = (ax, ay, bx, by, w, color) => {
          p.strokeStyle = color;
          p.lineWidth = w;
          p.beginPath();
          p.moveTo(ax, ay);
          p.lineTo(bx, by);
          p.stroke();
        };
        p.lineJoin = 'round';
        p.shadowColor = '#ff5018';
        p.shadowBlur = 7;
        const width = (y) => 19 + 0.035 * (y - 361) + 180 * pow(clamp((y - 380) / 760), 3.1);
        for (let k = 0; k < 35; k++) {
          const y0 = 346 + k * 23,
            y1 = y0 + 23;
          const r = width(y0),
            r1 = width(y1);
          const c = k > 29 ? '#ee772b' : k % 7 === 0 ? '#ffa359' : '#fc6427';
          line(cx - r, y0, cx + r, y0, 3, c);
          for (let s of [-1, 1]) {
            line(cx + r * s, y0, cx + r1 * s, y1, 7, '#f35018');
            line(cx + r * s, y0, cx + r1 * s, y1, 3, '#ffc16a');
            line(cx + r * s, y0, cx + r1 * 0.58 * s, y1, 2.5, c);
            line(cx + r * 0.58 * s, y0, cx + r1 * s, y1, 2.3, c);
            line(cx + r * 0.58 * s, y0, cx + r1 * 0.58 * s, y1, 3.5, '#ff994e');
            if (k < 28) line(cx + r * 0.6 * s, y0, cx - r1 * 0.6 * s, y1, 2.4, c);
            else line(cx + r * 0.6 * s, y0, cx + r1 * 0.35 * s, y1, 2.4, c);
          }
        }
        for (let y = 0; y < 320; y += 14) {
          const w = 2 + Math.pow(y / 320, 1.7) * 14;
          p.fillStyle = floor(y / 44) % 2 === 0 ? '#ff6237' : '#e8e6dc';
          p.fillRect(cx - w, y, w * 2, 14);
        }
        for (let [y, w, h] of [
          [304, 42, 48],
          [652, 88, 67],
        ]) {
          p.fillStyle = '#ffab53';
          p.fillRect(cx - w, y, w * 2, h);
          p.shadowBlur = 0;
          for (let k = 0; k < 2; k++) {
            p.fillStyle = '#451f17';
            p.fillRect(cx - w, y + 8 + k * h * 0.43, w * 2, h * 0.235);
            for (let x = cx - w; x < cx + w - 2; x += 5) {
              p.fillStyle = rand() > 0.4 ? '#ffd991' : '#ffae59';
              p.fillRect(x, y + 11 + k * h * 0.43, 3, h * 0.115);
            }
          }
          p.shadowBlur = 15;
          p.fillStyle = '#ff5c2c';
          p.fillRect(cx - w - 4, y - 4, w * 2 + 8, 6);
        }
        p.fillStyle = '#ff3414';
        p.shadowBlur = 16;
        for (let y of [20, 164, 293, 492, 645, 810]) p.fillRect(cx - 5, y, 10, 11);
      },
      true,
    ),
  );
}
// Linear lighting and visibility for the seven presets in weather.js.
const lighting = [
  { exposure: 1.06, horizon: C(0x516681), density: 0.0045, fill: 1.04, key: 0.72 }, // Rain
  { exposure: 1.10, horizon: C(0x394c6a), density: 0.0032, fill: 0.88, key: 1.12 }, // Midnight
  { exposure: 0.98, horizon: C(0x384963), density: 0.0067, fill: 0.94, key: 0.48 }, // Storm
  { exposure: 1.00, horizon: C(0x697b90), density: 0.0165, fill: 1.18, key: 0.52 }, // Fog
  { exposure: 0.86, horizon: C(0xffb97f), density: 0.0028, fill: 1.59, key: 3.46 }, // Sunset
  { exposure: 1.03, horizon: C(0x87799b), density: 0.0036, fill: 1.32, key: 1.37 }, // Twilight
  { exposure: 0.81, horizon: C(0xc2dff5), density: 0.0021, fill: 2.22, key: 4.08 }, // Day
];

// Capture the same sky at the target weather, independent of transient lightning and tunnel light.
export function skyMaterial(capture = false) {
  const { daylight = 0, sunset = 0, fog = 0, twilight = 0, storm = 0, wet = 0 } = capture ? weather[prefs.weather] : {};
  return shader(
    vWorld,
    `varying vec3 wp;varying vec2 tx;
 uniform sampler2D cities;uniform sampler2D clouds;
 uniform float dusk,storm,time,studio,lightning,day,mist,twilight,region,rain,capture;
 uniform vec3 horizonTint;
 void main(){
 vec3 d=normalize(wp-cameraPosition);float y=d.y/max(.01,length(d.xz));
 float a=atan(d.z,d.x)*.15915494+.5;
 if(capture>.5 && y<-.06){
   vec3 ground=vec3(.024,.03,.045)*(.65+1.9*day);
   gl_FragColor=vec4(mix(ground,horizonTint,exp((y+.06)*6.)*(.45+.45*rain)),1.);
   return;
 }
 vec2 wind=vec2(time*.001,0.);
 vec2 p=d.xz/(max(y,.0)*1.65+.062)*.103;
 float noise=texture2D(clouds,p+wind).r*.62+texture2D(clouds,p*1.84-wind).r*.27+texture2D(clouds,p*3.73).r*.11;
 float halo=exp(-abs(y)*8.);
 float horizon=exp(-abs(y)*17.);
 float cloudBank=smoothstep(.4-.06*rain*(1.-studio)-.065*storm,.65,noise);
 // Uniform branches skip the other presets' scattering and disc calculations.
 vec3 c;
 if(day>.5){
   float sun=max(0.,dot(d,normalize(vec3(region>1.5?-.43:.17,.399,-1.))));
   c=mix(vec3(.034,.20,.67),vec3(.82,1.08,1.39),exp(-abs(y)*4.4));
   c+=vec3(1.,.93,.85)*(.35*pow(sun,16.)+16.*pow(sun,16000.)+.78*smoothstep(.56,.71,noise));
 }else if(twilight>.5){
   c=mix(vec3(.055,.052,.205),vec3(.524,.305,.539),exp(-abs(y)*6.))*mix(.51,1.32,noise);
   c+=vec3(.816,.197,.093)*exp(-abs(y-.042)*14.)*(1.13-.62*cloudBank);
 }else{
   c=mix(vec3(.004,.011,.037),vec3(.082,.172,.341),exp(-abs(y)*4.3));
   c*=mix(.48,1.21,cloudBank)*(1.-.42*storm);
   c+=vec3(.105,.051,.023)*cloudBank*halo*(1.+storm)+vec3(.055,.028,.022)*halo;
   if(region<.5)c+=vec3(.163,.076,.046)*horizon*(.7+.3*sin(a*50.265));
   float moon=max(0.,dot(d,normalize(vec3(-.436,.162,-1.))));
   c+=vec3(.54,.72,1.)*(.14*pow(moon,32.)+3.6*smoothstep(.99988,.99997,moon))*(1.-.94*rain)*(1.-cloudBank)*(1.-studio);
   if(dusk>.001){
     float sun=max(0.,dot(d,normalize(vec3(region>1.5?-.43:.17,.079,-1.))));
     vec3 gold=mix(vec3(.16,.21,.52),vec3(1.43,.434,.194),exp(-abs(y)*3.6))*mix(.67,1.47,noise);
     gold+=vec3(1.,.48,.21)*(pow(sun,24.)+1.32*pow(sun,584.)+5.*pow(sun,13876.));
     gold+=vec3(.64,.298,.103)*pow(sun,6.)*(1.-cloudBank);
     c=mix(c,gold,dusk);
   }
 }
 // A warm low scattering band sits above the cooler distance haze.
 c+=vec3(.34,.135,.048)*exp(-abs(y-.045)*21.)*(dusk+.45*twilight+.17*(1.-day))*(1.-studio);
 c*=1.-.33*studio;
 c+=lightning*vec3(.32,.43,.54)*(.3+noise);
 if(region<.5||studio>.5){
   vec2 skyUV=vec2(fract(a),(.185+y*1.81));
   vec4 town=texture2D(cities,skyUV,studio*1.01);
   vec3 urban=town.rgb*(.85+pow(town.b,2.)*2.11)+vec3(.006,.014,.027)*(.34+halo);
   urban+=dusk*vec3(.105,.056,.047)*(.5+halo)+day*(1.-studio)*vec3(.319,.38,.483);
   urban=mix(urban,c,(.08+.24*halo)*(1.-studio));
   c=mix(c,urban,town.a*(1.-smoothstep(.42,.46,y)));
 }else if(region<1.5){
   // Two ridgelines behind the pine canopy, stationary in azimuth.
   for(int i=0;i<2;i++){
    float angle=a+float(i)*.207;
    float ridge=.139-.076*float(i)+.033*sin(62.832*angle)+.021*sin(106.814*angle)+.009*sin(419.*angle)+.004*sin(1224.*angle);
    vec3 rock=vec3(.025,.05,.08)+day*vec3(.18,.247,.283)+dusk*vec3(.154,.109,.108);
    c=mix(c,rock*(1.-.374*float(i)),1.-smoothstep(ridge-.001,ridge+.001,y));
   }
 }else{
   // Ray / sea plane intersection. Compress the ripples into the horizon.
   if(y<0.){
    vec2 q=d.xz*(cameraPosition.y+19.)/max(.0001,-d.y)+cameraPosition.xz;
    float swell=texture2D(clouds,q*vec2(.0013,.0048)+wind*7.).r;
    float wave=texture2D(clouds,q*vec2(.003,.017)-wind*12.).r;
    vec3 ocean=vec3(.013,.052,.095)+dusk*vec3(.21,.079,.072)+day*vec3(.018,.251,.405);
    vec3 glint=mix(vec3(.627,.81,1.),vec3(1.56,.53,.221),dusk);
    float path=exp(-abs(d.x+.4+(wave-.5)*.35)*16.);
    ocean=ocean*(.22+wave+.54*swell)+glint*path*(.12+6.*smoothstep(.51,.709,.4*swell+.6*wave));
    c=mix(c,ocean,smoothstep(.0,.023,-y));
   }
 }
 float veil=mix(.69*horizon,.57+.43*halo,mist);
 c=mix(c,horizonTint,veil*(1.-studio));
 gl_FragColor=vec4(c,1.);}`,
    {
      day: daylight, mist: fog, twilight, dusk: sunset, storm, rain: wet,
      region: capture ? prefs.map : 0,
      horizonTint: lighting[prefs.weather].horizon,
      cities: tokyo(),
      clouds: surfMaps().depth,
      time: 0,
      studio: capture ? 0 : 1,
      capture: +capture,
      lightning: 0,
    },
    { depthTest: true, depthWrite: false, side: T.BackSide, fog: false },
  );
}
function makeSky() {
  const mat = skyMaterial();
  const dome = mesh(scene, new T.SphereGeometry(1768, 45, 22), mat);
  dome.renderOrder = 190;
  dome.frustumCulled = false;
  const groupSky = group(scene);
  const towerMat = lit(0xffffff, 1.48, { map: towerTexture(), transparent: true, depthWrite: false, fog: false });
  const tower = sheet(groupSky, towerMat, 0, 0, 0, 65, 182);
  tower.renderOrder = -4;
  const glow = halo(groupSky, 0, 0, 0, 157, 223, 0xff5720, 0.14);
  glow.material.fog = false;
  return {
    dome,
    tower,
    group: groupSky,
    mat,
    place: (a, y = 0, h = 1) => {
      const r = 924;
      groupSky.position.set(r * cos(a), y, r * sin(a));
      groupSky.rotation.y = -PI / 2 - a;
      groupSky.scale.setScalar(h);
      tower.position.y = 76;
      glow.position.y = 72;
    },
  };
}

/* ── ROUTE ── */
// Expressway rendering. All route geometry shares the vehicle tangent frame.
const toStation = (s) => s - floor(car.s / period) * period;
const wetLighting = `
uniform float wetness,storm,dusk,day,mist,twilight,twoWay,clock,beam,warning,fade,lightning,tunnel,high,passage;
uniform vec3 fog,player,forward,projector,beamTint;
uniform vec4 eye;
varying vec3 wp;
varying vec2 tx;
float sq(float f){return f*f;}
float soft(float d){return exp(-d*d);}
float wrap(float x,float len){return mod(x+.5*len,len)-.5*len;}
float haze(float d){return 1.-exp(-sq(d*fade));}
vec3 fogAt(float d,vec3 col){
 vec3 shade=mix(fog,vec3(.095,.053,.029),tunnel);
 float layer=exp(-max(wp.y-3.,0.)*.026)*(1.-tunnel);
 float veil=haze(d*(.83+.22*layer));
 return mix(col,shade*(.84+.16*layer),veil);
}
vec3 lamps(float s){return mix(vec3(1.,.509,.198),vec3(.51,.728,1.),smoothstep(-.36,.34,cos((s-21.)*.02181661565)));}
float headlight(vec3 at){
 vec3 dp=at-player;
 // Two cut-off beams anchored at the actual lenses, including tall vans.
 float along=dot(dp,forward);
 float d=along+projector.z;
 float reach=mix(64.,152.,beam);
 if(d<=0.||d>=reach)return 0.;
 float lateral=dot(dp.xz,vec2(-forward.z,forward.x));
 float x=abs(lateral)-abs(projector.x)-d*.019;
 float cone=1.-smoothstep(.14,1.12,abs(x)/(.36+d*.194));
 float core=soft(x/(.206+d*.068));
 float height=dp.y-along*forward.y-projector.y;
 float cut=1.-smoothstep(-.105,.21,height+d*(.009-.029*beam));
 float spill=(.39*cone+.51*core)*cut*smoothstep(.08,2.6,d);
 return spill*(1.-smoothstep(.16*reach,reach,d))*(1.+beam*.5)*(1.-.91*day*(1.-passage));
}
`;
function roadShader(R) {
  const m = shader(
    vWorld,
    wetLighting +
      wetGLSL +
      `
 uniform vec4 carsNear[10];
 uniform vec4 carLight[10];
 uniform float projectShadow;
 uniform vec4 carSize, bodyShadow;
 // Project the chassis towards the road, with a wider penumbra away from the tyres.
 float softCast(vec2 pos,vec2 size,vec2 offset){
  vec2 edge=abs(pos-offset*.61)-size+.18-abs(offset)*.26;
  float blur=.35+.19*length(offset);
  return 1.-(.31+.21*day)*(1.-smoothstep(.02,blur,length(max(edge,vec2(0.)))));
 }
 uniform sampler2D wearMap;
 uniform float region;
 uniform vec3 fuelLanes;
 void main(){
 float dist=distance(cameraPosition,wp);
 vec3 v=normalize(cameraPosition-wp);
 vec2 p=tx;
 p.y+=floor((eye.y-p.y)/8640.+.5)*8640.;
 float along=p.y,x=p.x;
 // Each longitudinal period divides the 8640 m loop, including the water and crack masks.
 vec2 g0=p/vec2(4.8,7.2);
 vec2 g1=p/vec2(1.2,1.5)+37.2;
 vec3 grit=texture2D(albedo,g1).rgb;
 vec3 large=texture2D(albedo,g0).rgb;
 vec3 water=texture2D(depth,p/vec2(10.5,13.5)).rgb;
 vec2 wear=texture2D(wearMap,p/vec2(14.8,60.)+vec2(.5,0.)).rg;
 float wd=water.r;
 vec3 grain=texture2D(slopes,g0).rgb;
 float worn=wear.g*(1.-smoothstep(7.1,7.4,abs(x)));
 float dryRough=clamp(grain.b-.26*worn,.42,.93);
 float rough=mix(dryRough,water.g,wetness)*(1.-.33*wear.r);
 rough+=wetness*(.129*(large.r-.44)-.151*smoothstep(.49,.7,wd)-.14*worn);
 rough=clamp(rough,.05,.849);
 float puddles=wetness*smoothstep(.377,.67,wd);
 float s1=wrap(x,3.7);
 float asphalt=max(.22,.16+.79*grit.r+1.02*large.r);
 asphalt*=(1.-.38*worn-.49*wear.r)*(.95+.11*wd);
 float edge=abs(x),dash=abs(wrap(along,15.));
 float aa=clamp(fwidth(x)*.42,.002,.14),span=fwidth(along);
 float da=clamp(span*.5,.01,3.);
 // Resolve six metres of paint per 15 m repeat, averaging only subpixel dashes.
 float dashed=mix(stripe(dash,3.,da),.4,smoothstep(6.,15.,span));
 float mid=stripe(s1,.082,aa)*dashed;
 float plaza=abs(wrap(along-1872.,2160.));
 bool fuel=abs(wrap(along-1872.,4320.))<216.;
 float divider=1.-smoothstep(80.,144.,plaza);
 float fork=fuel ? 1.-smoothstep(${plazaHalfLength('gas').toFixed(1)},144.,plaza) : divider;
 float extra=5.*(1.-smoothstep(144.,216.,plaza))+28.51*fork;
 float extension=x>0. ? extra : 0.;
 float curb=edge-extension;
 float ramp=smoothstep(.01,1.,extension);
 if(plaza<144.)ramp=0.;
 float lines=max(stripe(edge-7.433,.09,aa)*mix(1.,1.-smoothstep(1.,2.,dash),ramp),mid*(1.-smoothstep(7.3,7.5,edge)));
 float yellow=stripe(curb-8.085,.059,aa);
 if(twoWay>.5 && edge<.49){
  lines=0.;
  yellow=stripe(edge-.124,.063,aa);
 }
 float laneDistance=100.;
 if(x>9.){
  lines=max(lines,stripe(curb-7.45,.077,aa));
  lines=max(lines,stripe(x-9.05-5.*divider,.075,aa)*smoothstep(4.,5.,extension));
  if(fuel && plaza<9.){
   vec3 offsets=abs(vec3(x)-fuelLanes);
   laneDistance=min(offsets.x,min(offsets.y,offsets.z));
   lines=max(lines,stripe(laneDistance-1.8,.09,aa));
  }
 }
 float textureWear=mix(1.,.66+.34*smoothstep(.12,.48,grit.r),1.-smoothstep(19.,48.,dist));
 // Thin markings lose coverage as a pixel spans more road.
 float coverage=1./da;
 float marker=stripe(curb-7.775,.049,aa)*stripe(wrap(along+1.39,5.),.112,da)*min(1.,.112*coverage);
 float bridge=stripe(wrap(along,72.),.054,da)*min(1.,.054*coverage);
 float crack=texture2D(depth,p/vec2(6.7,32.)).b;
 float join=stripe(abs(wrap(x+crack*.052,3.7))-1.815,.014,aa);
 vec3 road=vec3(.062,.075,.088)*asphalt*(1.-.44*puddles)*(1.-.1*join);
 if(laneDistance<1.8)road=mix(road,vec3(.03,.33,.235),.62);
 float enamel=textureWear*(.67+.33*smoothstep(.18,.39,large.r))*(1.-.33*wear.r);
 road=mix(road,vec3(.761,.789,.822),lines*enamel);
 road=mix(road,vec3(.966,.477,.044),yellow*enamel);
 // Narrow concrete drainage channel and expansion joints inside the curb.
 float gutter=stripe(curb-8.29,.086,aa);
 float joint=stripe(wrap(along,4.),.018,da)*min(1.,.018*coverage)*(1.-smoothstep(18.,42.,dist));
 road=mix(road,vec3(.145,.149,.151)*(.59+large.r)*(1.-.78*joint),gutter);
 road=mix(road,vec3(.038,.038,.041),bridge*.795);
 float t=passage;
 float lampSpacing=mix(36.,12.,t);
 float lampHeight=mix(8.16,5.61,t);
 float farLight=wrap(along-21.,lampSpacing);
 // A broad wash and a tighter ellipse under each fixture, in road coordinates.
 float footprint=soft(farLight/mix(9.2,4.32,t));
 vec3 tint=mix(lamps(along-farLight*footprint),vec3(1.,.391,.132),t);
 // The coastal shoulder and open service entrances have no lamp posts.
 float leftRow=1.-step(1.5,region);
 float row=mix(leftRow,smoothstep(276.,300.,plaza),smoothstep(-3.,3.,x));
 float lampX=mix(6.04,5.76,t);
 float pool=soft((edge-lampX)/2.62);
 float nearLight=footprint*(.34+.98*pool*(.48+.62*footprint))*mix(row,1.,t);
 float night=1.-(day*.956+dusk*.55)*(1.-t);
 vec3 base=mix(vec3(.205,.264,.36)+lightning*.5,vec3(.37,.207,.111),t);
 base+=tint*.214;
 base=mix(base,vec3(1.184,.831,.548),dusk*(1.-t));
 base=mix(base,vec3(2.81,2.75,2.49),day*(1.-t));
 base+=twilight*vec3(.163,.202,.417)*(1.-t);
 base+=tint*nearLight*night*1.93;
 if(x>8. && plaza<58.){
   float canopy=soft((x-fuelLanes.y)*.085)*soft(plaza*.089);
   float lot=soft((x-26.)*.066)*soft(plaza*.021);
   base+=vec3(1.46,1.73,1.88)*(fuel ? canopy+.28*lot : lot);
 }
 float radial=length(wp-player);
 float hit=headlight(wp);
 vec3 wash=mix(beamTint,vec3(1.),.31-.14*beam);
 vec3 col=road*(base+hit*3.12*wash);
 float beads=max(lines,yellow)*enamel;
 col+=beads*hit*wash*road*(.81+1.22*grit.r);
 // Grazing highlights follow the sky's sun and tighten over polished wheel paths.
 vec2 tilt=(grain.rg-.5)*(.22-.16*wetness)*(1.-.63*beads);
 vec3 normalRoad=normalize(vec3(tilt.x,1.,-tilt.y));
 vec3 sun=normalize(vec3(mix(.17,-.43,step(1.5,region)),.079+day*.32,-1.));
 float shine=pow(max(0.,dot(reflect(-v,normalRoad),sun)),mix(152.,39.,rough));
 col+=tint*nearLight*night*(.009+.035*worn)*(1.4-rough)*(.29+large.r+grit.r)*(1.+tilt.y*2.);
 col+=(day*vec3(.961,.846,.628)+dusk*vec3(.54,.213,.068))*(1.-t)*shine*(1.-rough)*(.59+.8*grit.r);
 col+=marker*vec3(2.3,1.06,.279)*(.17+hit);
 float fres=pow(1.-max(.0,v.y),4.);
 if(wetness>.018){
   vec2 slope=((grain.rg-.5)*1.15+(texture2D(slopes,g1).rg-.5)*.51)*(1.-.58*puddles);
   float rr=rough*.73;
   vec3 reflected=mirrorAt(wp,slope,rr);
   vec3 hazeSpec=min(reflected,vec3(2.73))*(.09+.48*fres)*(.5+.55*puddles+.21*worn)*(.44+.88*large.r);
   col+=hazeSpec*wetness*(1.-.42*beads-.28*wear.r);
   // Analytical GGX lobe around the line of street lamps, with anisotropic wet streaks.
   float eyeH=max(.37,eye.z);
   float q=eyeH/(lampHeight+eyeH);
   float curve=eye.w*.5*sq(dist);
   float crossRoad=(x+curve)-eye.x*(1.-q);
   float dx=abs(crossRoad)-lampX*q+slope.x*.266;
   float lampS=eye.y+(along-eye.y)/q;
   float ds=wrap(lampS-21.+slope.y*7.1,lampSpacing);
   float blur=rough*.896+.006*dist;
   float hotspot=1./sq(1.+sq(dx/(.107+blur)));
   float trail=soft(dx/(.693+blur))*.167;
   float source=mix(leftRow,smoothstep(276.,300.,abs(wrap(lampS-1872.,2160.))),smoothstep(-.5,.5,crossRoad));
   vec3 lamp=mix(lamps(lampS)*source,vec3(1.,.375,.079),t);
   float sparkle=max(.06,1.+(large.r-.44)*1.5+(grit.g-.44)*1.1);
   col+=wetness*lamp*(hotspot+trail)*(.37+puddles*.87)*night*(soft(ds/(4.741+blur*19.))+.09)*sparkle*mix(1.13,.435,t);
   col*=1.-.24*smoothstep(.71,.992,water.b);
 }
 float sh=1.;
 if(radial<6.){
  vec2 q=p-vec2(carSize.x,carSize.y);
  float yaw=carSize.z;
  mat2 local=mat2(cos(yaw),sin(yaw),-sin(yaw),cos(yaw));
  q=local*q;
  sh=carShadow(q,carSize.w,bodyShadow.x,bodyShadow.y);
  if(projectShadow>.5)sh*=softCast(q,bodyShadow.xy,local*bodyShadow.zw);
  float back=exp(-abs(q.y+2.53)*1.315)*soft((abs(q.x)-.613)*1.781);
  col+=vec3(.671,.002,.0015)*back*(.289+warning*1.1)*(.32+wetness)*(.52+grit.r);
 }
 for(int i=0;i<10;i++){
  vec4 c=carsNear[i];vec2 r=p-c.xy;
  if(abs(r.y)>22.||abs(r.x)>4.)continue;
  vec4 glow=carLight[i];
  float d=length(max(vec2(.0),abs(r)-c.zw+vec2(.18,.28)));
  sh*=.192+.808*smoothstep(.0,.627,d);
  if(abs(r.y)<c.w+4.)sh*=softCast(r,c.zw,glow.zw);
  r.y*=glow.y;
  float tail=-r.y-c.w;
  if(tail>-.352&&tail<15.){
   float width=abs(abs(r.x)-c.z*.688);
   float lamp=exp(-abs(tail)*.34)*soft(width*1.49);
   float streak=soft((r.x-(eye.x-c.x)*clamp(tail/max(4.,c.y-eye.y),0.,.8))*.86)*exp(-abs(tail)*.18);
   col+=vec3(.75,.004,.002)*(.38+glow.x)*(.27+wetness*.73)*(lamp+.37*streak*wetness)*(.49+grit.r);
  }
  if(r.y>c.w){
   float ahead=r.y-c.w;
   float beamWidth=.29+ahead*.15;
   float pool=soft((abs(r.x)-c.z*.71)/beamWidth)*smoothstep(0.,1.6,ahead)*(1.-smoothstep(3.,15.,ahead));
   col+=vec3(.48,.596,.72)*pool*(.29+asphalt*.42)*(1.-.91*day*(1.-t));
  }
 }
 col*=sh*(1.-.64*smoothstep(7.927,8.504,curb));
 gl_FragColor=vec4(fogAt(dist,col),1.);
 }`,
    {
      ...wetParams(),
      wearMap: roadWear(),
      fuelLanes: V(...fuelLanes),
      carsNear: range(10, () => new T.Vector4(0, -9999, 0, 0)),
      carLight: range(10, () => new T.Vector4()),
      carSize: new T.Vector4(),
      projectShadow: 0,
      bodyShadow: new T.Vector4(),
    },
  );
  Object.assign(m.uniforms, R);
  return m;
}
// Separate highway finishes from the garage and service-area materials.
const barrierFace = -1, railFace = -2, reflectorFace = -3, streetLamp = -4;
function roadsideTexture() {
  // Eight metres per repeat. Pack concrete, galvanized steel and rust into one sample.
  return cached('roadside', () => roadTexture(1024, 128, (ctx, w, h) => {
    const rand = randomSeed(7421), pixels = ctx.createImageData(w, h);
    const brush = range(h, (y) => 152 + (rand() - 0.5) * 19 + 30 * cos(y * TAU * 2 / h));
    let streak = 0;
    for (let x = 0; x < w; x++) {
      const joint = min(x, w - 1 - x);
      const seam = joint < 2 ? -82 : joint < 4 ? 22 : 0;
      const fitting = (x + 256) % 512 - 256;
      streak = rand() < 0.021 ? rand() : streak * 0.88;
      for (let y = 0; y < h; y++) {
        const k = (y * w + x) * 4, t = y / h;
        const grit = rand(), stain = streak * (1 - t);
        const tie = sqr(abs(fitting) - 203) + sqr(abs(y - 62) - 29);
        const bolt = sqr(fitting) + sqr(y - 64);
        pixels.data[k] = 157 + 47 * (grit - 0.5) - 61 * t ** 4 - 53 * stain + seam
          - (tie < 10 || grit < 0.02 ? 58 : 0);
        pixels.data[k + 1] = brush[y] + 19 * grit
          + (bolt < 100 ? 72 : bolt < 169 ? -55 : 0) + seam;
        pixels.data[k + 2] = 130 * stain + (abs(fitting) < 10 && y > 64 ? 90 * grit : 0);
        pixels.data[k + 3] = 255;
      }
    }
    ctx.putImageData(pixels, 0, 0);
  }));
}
const structVert = `attribute vec3 tint; attribute float modeId;
varying vec3 shapeCol,wp,nrm; varying vec2 tx; varying float style;
void main(){vec4 w=modelMatrix*vec4(position,1.);wp=w.xyz;nrm=normal;tx=uv;shapeCol=tint;style=modeId;
gl_Position=projectionMatrix*viewMatrix*w;}`;
function architectureShader(R) {
  const m = shader(
    structVert,
    wetLighting +
      `varying vec3 shapeCol,nrm; varying float style;
 uniform sampler2D concrete,roadside,panes,pine,plaza;
 void main(){
 float d=distance(cameraPosition,wp);
 vec3 col=shapeCol;float t=passage;
 float H=dot(normalize(nrm),vec3(.438,.862,.284));
 if(style<-3.5){
   col*=1.-.85*day-.34*dusk;
 }else if(style<-2.5){
   float flash=headlight(wp)*(1.-smoothstep(25.,90.,d));
   col*=.58+day*.51+flash*5.4;
 }else if(style>9.5){
   col*=texture2D(plaza,tx).rgb;
   if(style>10.5){
     vec3 view=normalize(cameraPosition-wp);
     float sheen=pow(1.-abs(dot(normalize(nrm),view)),3.);
     col=mix(col,fog+vec3(.095,.155,.195),.11+sheen*.48);
   }
 }else if(style>8.5){
   col*=(1.12+.52*max(0.,H))*vec3(.77,.93,1.13);
 }else if(style>7.5){
   vec4 tree=texture2D(pine,tx);
   if(tree.a<.31)discard;
   col*=tree.rgb*(vec3(.214,.318,.546)+day*1.83+dusk*vec3(1.07,.596,.265)+lightning);
 }else if(style>5.5){
   col*=.385+.324*max(0.,H);
   if(style>6.5)col*=.581+.419*step(.0,sin(clock*3.5+wp.x));
 }else if(style>4.5){
   vec4 tex=texture2D(panes,tx);
   col=tex.rgb*(.68+shapeCol*1.282)+shapeCol*.022;
   vec3 view=normalize(cameraPosition-wp);
   float glass=pow(1.-abs(dot(normalize(nrm),view)),3.);
   float skyBand=smoothstep(-5.,54.,wp.y);
   float floorBand=fract(sin(floor(wp.y/3.4)*17.13+floor(wp.x*.032))*437.1);
   col*=mix(vec3(.72,.81,1.),vec3(1.08,.92,.72),floorBand);
   col*=.79+.21*H;col+=tex.a*(vec3(.071,.043,.032)*dusk+vec3(.26,.37,.46)*day);
   col+=fog*tex.a*(.06+glass*.34)*(.63+skyBand)+tex.rgb*tex.rgb*.57*(1.-day);
 }else if(style>2.5){
   col*=1.-dusk*.518;
 }else{
   float reach=headlight(wp);
   float line=wrap(-wp.z-21.,mix(36.,12.,t));
   float energy=soft(line/mix(8.62,4.781,t))*1.03+.112;
   vec3 lamp=mix(lamps(-wp.z),vec3(1.,.402,.123),t);
   vec3 lights=lamp*energy+mix(vec3(.251,.336,.48),vec3(.283,.117,.054),t);
   lights+=(vec3(1.6,1.59,1.42)*day+vec3(.18,.16,.38)*twilight)*(1.-t);
   lights+=vec3(.72,.401,.184)*dusk*(1.-t)+vec3(.668,.794,.907)*reach*1.16+lightning*.6;
   vec3 v=normalize(cameraPosition-wp);
   vec3 n=normalize(nrm)*(gl_FrontFacing?1.:-1.);
   col*=lights*(.64+.33*H+.25*abs(H));
   float grazing=1.-clamp(dot(n,v),0.,1.);
   if(style<-.5){
     vec3 wear=texture2D(roadside,tx.yx).rgb;
     if(style<-1.5){
       col*=wear.g*1.56*(1.-wear.b*vec3(.22,.56,.72));
       col+=(.11+.18*wetness+.23*sq(grazing))*wear.g*(fog+lamp*energy*energy);
     }else{
       col*=wear.r*1.63;
       col+=lamp*energy*wetness*sq(grazing)*.078;
     }
   }else if(style>.5&&style<1.5){
     vec3 cement=texture2D(concrete,tx).rgb;
     float runoff=texture2D(concrete,vec2(wp.z*.54,wp.y*.114)).g;
     float stain=smoothstep(.11,.28,runoff)*(1.-smoothstep(.04,1.28,wp.y));
     col*=1.-.36*stain;
     col*=(cement*4.47+.087)*(.75+runoff*2.1);
     col+=lamp*energy*wetness*sq(grazing)*(.032+.31*runoff);
   }else if(style<.5){
     float brushing=texture2D(concrete,vec2(wp.z*.051,wp.y*2.71+wp.x*.13)).g;
     vec3 skyTint=mix(vec3(.158,.224,.344),fog,day+dusk);
     float sheen=.064+.19*sq(grazing)+.122*wetness;
     col*=.81+1.72*brushing;
     col+=sheen*(skyTint*(.38+max(0.,n.y))+lamp*sq(energy)*(.23+brushing)*(.36+wetness));
   }
   if(style>1.5){vec2 seam=smoothstep(vec2(.0),vec2(.038),abs(fract(tx*vec2(4.2,5.))-vec2(.5)));col*=(.76+.24*seam.x*seam.y)*(.73+.36*texture2D(concrete,tx*.31).r);}
   col+=max(.0,n.y)*vec3(.082,.097,.143)*wetness;
   col+=lights*pow(1.-clamp(dot(n,v),0.,1.),6.)*.035*wetness;
 }
 gl_FragColor=vec4(fogAt(d,col),1.);
 }`,
    { concrete: parkingWall(), roadside: roadsideTexture(), panes: windowAtlas(), pine: pineTexture(), plaza: plazaAtlas() },
  );
  Object.assign(m.uniforms, R);
  return m;
}
function windowAtlas() {
  return cached('offices', () =>
    makeTex(
      1024,
      1024,
      (p, w, h) => {
        const rnd = randomSeed(3827);
        p.fillStyle = '#0d1825';
        p.fillRect(0, 0, w, h);
        for (let row = 0; row < 56; row++) {
          const y = Math.round(row * h / 56),
            level = rnd(),
            pct = 0.08 + rnd() * 0.46,
            bright = level > 0.932;
          p.fillStyle = '#1c2834';
          p.fillRect(0, y, w, 2);
          let suite, tint;
          for (let col = 0; col < 48; col++) {
            const x = Math.round(col * w / 48), yy = y + 3;
            // Neighbouring panes share a room's light temperature and occupancy.
            if (col % 3 === 0) {
              suite = rnd() < pct;
              tint = ['#a4c9e8', '#8bb3cf', '#b8d4d0', '#edc397', '#ffdcac'][floor(rnd() * 5)];
            }
            const occupied = bright || (suite ? rnd() < 0.84 : rnd() < 0.06);
            p.globalAlpha = occupied ? 0.41 + 0.49 * rnd() : 0.29 + 0.39 * rnd();
            p.fillStyle = occupied ? tint : '#1b3045';
            p.fillRect(x + 2, yy, 17, 12);
            p.fillStyle = occupied ? '#f3fcff' : '#283a4e';
            p.fillRect(x + 2, yy, 17, 1);
            if (rnd() < 0.69) {
              p.fillStyle = '#0a121c';
              p.fillRect(x + 2, yy + 8 + rnd() * 2, rnd() * 16, 4);
            }
            p.globalAlpha = 1;
            p.fillStyle = '#111923';
            p.fillRect(x + 10, yy, 1, 12);
            if (rnd() < 0.22) {
              p.fillStyle = '#212e41a0';
              p.fillRect(x + 2, yy, 17, rnd() * 10);
            }
          }
        }
        // Reduce sky reflections on spandrels and vertical facade piers.
        p.globalCompositeOperation = 'destination-out';
        p.fillStyle = 'rgba(0,0,0,0.63)';
        for (let y = 0; y < 56; y++) p.fillRect(0, Math.round(y * h / 56) + 15, w, 5);
        for (let x = 0; x < 48; x++) p.fillRect(Math.round(x * w / 48), 0, x % 4 ? 2 : 4, h);
      },
      true,
      true,
    ),
  );
}
// Immediate mesh writer. Baked world coordinates, indexed quads and vertex colours.
// Each concrete, metal, glass and emissive surface in a tile shares one draw call.
class RouteBatch {
  constructor() {
    this.pos = [];
    this.uv = [];
    this.tint = [];
    this.idx = [];
    this.id = [];
    this.norm = [];
    this.colors = {};
    this.path = new Map();
  }
  point(x, y, z) {
    let f = this.path.get(z);
    if (!f) {
      f = routeAt(z);
      this.path.set(z, f);
    }
    return [f.x + x * f.cos, f.y + y + x * f.bank, f.z + x * f.sin];
  }
  // Rigid fixtures share the tile's buffers. Keep every part in the same
  // horizontal frame so panels stay flush on grades and banked turns.
  fixture(x, z) {
    const [cx, cy, cz] = this.point(x, 0, z);
    const f = this.path.get(z);
    const local = Object.create(this);
    local.path = { get: () => f };
    local.point = (u, y, v) => [cx + u * f.cos + v * f.sin, cy + y, cz + u * f.sin - v * f.cos];
    return local;
  }
  quad(a, b, c, d, col, id = 0, u = 1, v = 1, left = 0, bottom = 0) {
    const first = this.pos.length / 3;
    const tint = typeof col === 'number' ? (this.colors[col] ??= C(col).toArray()) : col;
    this.pos.push(...a, ...b, ...c, ...d);
    this.uv.push(left, bottom, u, bottom, u, v, left, v);
    this.tint.push(...tint, ...tint, ...tint, ...tint);
    this.id.push(id, id, id, id);
    this.idx.push(first, first + 1, first + 2, first + 2, first + 3, first);
  }
  ribbon(start, end, x1, y1, x2, y2, col, id = 0, steps = 1, scale = 0.31) {
    // Continuous station UVs follow banking. Concrete courses share a height datum.
    const roadside = id === barrierFace || id === railFace;
    const u0 = id === barrierFace ? 0.01 + 0.98 * clamp(y1) : 0;
    const u1 = id === barrierFace ? 0.01 + 0.98 * clamp(y2) : 1;
    let station = start;
    let a = this.point(x1, y1, start),
      b = this.point(x2, y2, start);
    for (let i = 1; i <= steps; i++) {
      let q = lerp(start, end, i / steps),
        c = this.point(x2, y2, q),
        d = this.point(x1, y1, q);
      if (roadside) this.quad(a, b, c, d, col, id, u1, q / 8, u0, station / 8);
      else this.quad(a, b, c, d, col, id, max(1, hypot(x2 - x1, y2 - y1) * scale), max(1, ((end - start) / steps) * scale));
      station = q;
      a = d;
      b = c;
    }
  }
  rect(x, y, z, w, h, d, color, style = 0) {
    const p = this.point(x, y, z),
      [cx, cy, cz] = p;
    const f = this.path.get(z),
      cs = f.cos,
      sn = f.sin;
    let a = cs * w * 0.5,
      b = sn * w * 0.5,
      c = sn * d * 0.5,
      e = cs * d * 0.5,
      y1 = cy - h * 0.5,
      y2 = cy + h * 0.5;
    let v0 = [cx - a - c, y1, cz - b + e],
      v1 = [cx + a - c, y1, cz + b + e],
      v2 = [cx + a + c, y1, cz + b - e],
      v3 = [cx - a + c, y1, cz - b - e];
    let u0 = [v0[0], y2, v0[2]],
      u1 = [v1[0], y2, v1[2]],
      u2 = [v2[0], y2, v2[2]],
      u3 = [v3[0], y2, v3[2]];
    const f1 = style === 5 ? w / 114 : w * 0.29,
      f2 = style === 5 ? d / 114 : d * 0.29,
      hh = style === 5 ? h / 184 : h * 0.32;
    this.quad(v0, v1, u1, u0, color, style, f1, hh);
    this.quad(v1, v2, u2, u1, color, style, f2, hh);
    this.quad(v2, v3, u3, u2, color, style, f1, hh);
    this.quad(v3, v0, u0, u3, color, style, f2, hh);
    this.quad(u0, u1, u2, u3, color, style === 5 ? 6 : style);
    if (style !== 5) this.quad(v3, v2, v1, v0, color, style);
  }
  stick(p0, p1, thick, col, style = 0) {
    const p = V(...this.point(...p0)),
      q = V(...this.point(...p1));
    const v = q.clone().sub(p).normalize(),
      a = V(0, 1, 0);
    if (abs(v.y) > 0.85) a.set(1, 0, 0);
    a.cross(v)
      .normalize()
      .multiplyScalar(thick * 0.5);
    const b = V().crossVectors(v, a);
    for (let r of [a, b])
      this.quad(
        p.clone().sub(r).toArray(),
        p.clone().add(r).toArray(),
        q.clone().add(r).toArray(),
        q.clone().sub(r).toArray(),
        col,
        style,
      );
  }
  finish(parent, mt) {
    if (!this.idx.length) return;
    let geo = geometry(this.pos, this.idx, this.uv);
    geo.setAttribute('tint', new T.Float32BufferAttribute(this.tint, 3));
    geo.setAttribute('modeId', new T.Float32BufferAttribute(this.id, 1));
    return mesh(parent, geo, mt);
  }
}

// Regional signs use the same board sizes and supports as the urban expressway.
function routeSign(kind, region) {
  return cached('regional' + region + kind, () =>
    makeTex(384, 768, (p) => {
      const enamel = p.createLinearGradient(0, 0, 208, 768);
      enamel.addColorStop(0, region === 1 ? '#245aa2' : '#117f6c');
      enamel.addColorStop(1, region === 1 ? '#113573' : '#045145');
      p.fillStyle = enamel;
      p.fillRect(0, 0, 384, 768);
      p.strokeStyle = '#fff';
      p.lineWidth = 12;
      p.strokeRect(12, 12, 360, 744);
      textCenter(p, region === 1 ? 'A9' : 'CA', 192, 152, 139);
      textCenter(p, region === 1 ? ['München', 'Nürnberg', 'Berlin'][kind] : 'PACIFIC', 192, 331, 63);
      textCenter(p, region === 1 ? '↑' : '1', 192, 557, 232);
    }),
  );
}
function serviceSign(type, advance) {
  return cached('services' + type + advance, () =>
    makeTex(1024, 384, (p) => {
      const gas = type === 'gas';
      p.fillStyle = '#144391';
      p.fillRect(0, 0, 1024, 384);
      p.strokeStyle = 'white';
      p.lineWidth = 10;
      p.strokeRect(12, 12, 1000, 360);
      p.fillStyle = '#f0ffff';
      p.fillRect(50, 50, 282, 282);
      if (gas) {
        p.fillStyle = '#144391';
        p.fillRect(95, 100, 117, 185);
        p.fillRect(76, 265, 155, 22);
        p.fillStyle = 'white';
        p.fillRect(114, 123, 79, 57);
        p.strokeStyle = '#144391';
        p.lineWidth = 17;
        p.beginPath();
        p.moveTo(192, 190);
        p.bezierCurveTo(277, 166, 216, 250, 260, 250);
        p.lineTo(275, 250);
        p.lineTo(275, 141);
        p.lineTo(226, 92);
        p.stroke();
      } else textCenter(p, 'P', 192, 200, 268, 'Inter', '#144391');
      textCenter(p, gas ? 'SERVICE' : 'PARKING', 613, 123, 95);
      textCenter(p, advance ? '300 m' : 'EXIT', 601, 259, 114, 'Inter', '#fff499');
      p.translate(903, 183);
      p.rotate(0.77);
      p.fillStyle = 'white';
      p.beginPath();
      p.moveTo(0, -88);
      p.lineTo(61, -21);
      p.lineTo(18, -21);
      p.lineTo(18, 92);
      p.lineTo(-18, 92);
      p.lineTo(-18, -21);
      p.lineTo(-61, -21);
      p.fill();
    }),
  );
}
// One shared atlas keeps the signs, interiors and dispenser faces in the tile draw.
const panels = {
  prices: [0, 0, 384, 768], parking: [0, 768, 256, 256],
  fuel: [384, 0, 640, 160], market: [384, 160, 640, 160], cafe: [384, 320, 640, 160],
  shelf: [384, 480, 512, 544], entry: [896, 480, 384, 544], display: [1024, 0, 512, 416],
};
function plazaAtlas() {
  return cached('plaza', () => makeTex(1536, 1024, (p) => {
    const red = '#dd301e', gold = '#ffbb31', dark = '#0d1d2c';
    const fill = (x, y, w, h, color) => {
      p.fillStyle = color;
      p.fillRect(x, y, w, h);
    };
    const label = (txt, x, y, size, color) => textCenter(p, txt, x, y, size, 'Barlow, sans-serif', color, 900);
    fill(0, 0, 1536, 1024, dark);
    fill(0, 0, 384, 190, red);
    fill(0, 184, 384, 12, gold);
    label('APEX', 192, 85, 108);
    label('F U E L', 192, 155, 37);
    for (const [i, name] of ['REGULAR', 'PREMIUM', 'DIESEL'].entries()) {
      const y = 226 + i * 157;
      label(name, 192, y, 36);
      label(['1.699', '1.899', '1.569'][i], 192, y + 75, 102, i === 2 ? '#61ffd0' : gold);
      fill(22, y + 135, 340, 2, '#56758a');
    }
    label('OPEN 24 H', 192, 727, 45);
    fill(0, 768, 256, 256, '#145db6');
    label('P', 128, 908, 226);
    fill(384, 0, 640, 160, red);
    label('APEX', 704, 83, 149);
    label('MARKET', 704, 242, 125);
    label('CAFE 24', 704, 404, 119, gold);
    fill(1050, 24, 460, 164, '#b7e3de');
    label('0.00 L', 1280, 101, 104, dark);
    label('SELECT GRADE', 1280, 239, 40);
    for (let i = 0; i < 3; i++) {
      fill(1050 + i * 158, 284, 140, 98, [red, gold, '#32a98e'][i]);
      label(['91', '95', 'D'][i], 1120 + i * 158, 338, 69);
    }
    // Lit refrigerator cases and a recessed entry behind reflective glass.
    const rand = randomSeed(324);
    fill(384, 480, 896, 544, '#779295');
    fill(384, 480, 896, 93, '#ffdda3');
    fill(410, 510, 453, 16, 'white');
    fill(926, 510, 323, 16, 'white');
    for (let y = 596; y < 1010; y += 84) {
      fill(384, y, 512, 78, '#374d53');
      for (let j = 0; j < 20; j++) {
        const h = 33 + rand() * 29;
        fill(390 + j * 25, y + 70 - h, 21, h, ['#e0aa63', '#a5bcce', '#b14832', '#e7e3c2'][floor(rand() * 4)]);
        fill(390 + j * 25, y + 49, 21, 11, '#e9dac3');
      }
      fill(384, y + 72, 512, 9, '#fff9cb');
    }
    fill(897, 582, 383, 442, '#30495b');
    fill(954, 627, 266, 90, red);
    label('OPEN', 1087, 674, 68);
    fill(897, 808, 383, 17, gold);
  }));
}
function panel(r, key, x, y, z, w, h, angle = 0) {
  const [u, v, width, height] = panels[key];
  const point = (a, b) => r.point(x + a * w * cos(angle), y + b * h, z - a * w * sin(angle));
  const glass = key === 'shelf' || key === 'entry';
  r.quad(point(-.5, -.5), point(.5, -.5), point(.5, .5), point(-.5, .5),
    glass ? [1.1, 1.17, 1.2] : [1.9, 1.9, 1.9], glass ? 11 : 10,
    (u + width - 2) / 1536, 1 - (v + 2) / 1024, (u + 2) / 1536, 1 - (v + height - 2) / 1024);
}
const plazaLight = [3.8, 5.2, 6.6], amberStrip = [3.8, 1.42, .09], redStrip = [2.4, .055, .018];
const graphite = 0x172330, aluminum = 0xb8c4cd;
function store(r, s, type) {
  const gas = type === 'gas', shop = shops[type];
  const m = r.fixture(shop.x - shop.w / 2, s + shop.z);
  const { sections: n, l: length } = shop;
  const accent = gas ? redStrip : [0.04, 0.67, 1.84];
  m.rect(shop.w / 2, 1.8, 0, shop.w, 5.1, length, 0x827568, 1);
  m.rect(2.15, -.24, 0, 7.24, .92, length + 1.3, 0xa2acb2, 1);
  m.rect(2.6, 3.87, 0, 6.96, 1.19, length + .36, graphite);
  m.rect(2.6, 4.46, 0, 7, .15, length + .42, accent, 3);
  m.rect(2.6, 4.28, 0, 7, .052, length + .42, amberStrip, 3);
  m.rect(-.71, 3.26, 0, .18, .075, length, [3.7, 2.94, 1.85], 3);
  for (let i = -n; i <= n; i++) {
    const z = i * 2.4;
    panel(m, i ? 'shelf' : 'entry', -.05, 1.77, z, 2.4, 3, PI / 2);
    m.rect(-.1, 1.76, z - 1.2, .18, 3.07, .09, graphite);
    m.rect(-.09, 2.8, z, .12, .08, 2.4, graphite);
    if (i) m.rect(-.1, .42, z, .22, .4, 2.4, graphite);
  }
  m.rect(-.1, 1.76, (n + .5) * 2.4, .18, 3.07, .09, graphite);
  m.rect(-.12, 1.55, 0, .13, 2.6, .07, aluminum);
  for (const side of [-1, 1]) {
    m.rect(-.2, 1.37, side * .17, .08, .79, .06, aluminum);
    m.rect(-.65, .77, side * 1.65, .16, 1.1, .16, graphite);
    m.rect(-.65, 1.24, side * 1.65, .17, .1, .17, amberStrip, 3);
    panel(m, gas ? 'market' : 'cafe', 2.55, 3.8, side * (length / 2 + .2), 4.1, .93, side < 0 ? 0 : PI);
  }
  panel(m, gas ? 'market' : 'cafe', -.904, 3.8, 0, 4.1, .93, PI / 2);
}
function pumpIsland(r, s, { x, z, w, l }) {
  const start = s + z - l / 2, end = start + l;
  const left = x - w / 2, right = x + w / 2;
  // Follow the road grade so the curb and both ends stay on the shared footprint.
  r.ribbon(start, end, left, .225, right, .225, 0x989fa5, 1, 4);
  for (const [low, high, color, style] of [[-.05, .145, 0x989fa5, 1], [.145, .225, 0xffb52f, 9]]) {
    for (const edge of [left, right]) r.ribbon(start, end, edge, low, edge, high, color, style, 4);
    for (const at of [start, end])
      r.quad(r.point(left, low, at), r.point(right, low, at), r.point(right, high, at), r.point(left, high, at), color, style);
  }
  for (const side of [-1, 1]) {
    for (const at of [start + .44, end - .44]) {
      const post = r.fixture(x + side * (w / 2 - .27), at);
      post.rect(0, .76, 0, .165, 1.09, .165, 0xffae18, 9);
      for (const y of [.98, 1.16]) post.rect(0, y, 0, .17, .087, .17, graphite);
    }
  }
}
function dispenser(r, s, { x, z, w, l }) {
  const m = r.fixture(x, s + z);
  m.rect(0, .74, 0, w - .07, 1.04, l - .09, 0xc43021, 9);
  m.rect(0, .35, 0, w, .21, l, graphite);
  m.rect(0, 1.85, 0, w - .14, 1.24, l - .09, 0xdbdfe1, 9);
  m.rect(0, 2.51, 0, w - .03, .16, l - .02, graphite);
  m.rect(0, 2.49, 0, w, .066, l, plazaLight, 3);
  for (const side of [-1, 1]) {
    panel(m, 'display', side * (w / 2 - .06), 1.84, 0, 1.18, .97, -side * PI / 2);
    const hose = [[.4, 2.32], [.79, 2.16], [.89, 1.24], [.85, .63], [.77, .51], [.6, .63], [.65, 1.36]];
    const point = ([u, y]) => [side * u, y, side * .81];
    for (let i = 1; i < hose.length; i++)
      m.stick(point(hose[i - 1]), point(hose[i]), .065, 0x090d10);
    m.stick(point([.65, 1.3]), point([.53, 1.64]), .14, side > 0 ? 0x0bac72 : 0xff9214, 9);
  }
}
function forecourt(r, s, litAt) {
  const sign = r.fixture(43.9, s - 34);
  sign.rect(0, 1.45, 0, 2.3, 3.6, .94, graphite);
  sign.rect(0, 6.7, 0, 3.76, 7.48, .72, aluminum);
  sign.rect(0, 10.46, 0, 3.78, .13, .76, amberStrip, 3);
  for (const side of [-1, 1])
    panel(sign, 'prices', 0, 6.7, side * .375, 3.61, 7.3, side < 0 ? 0 : PI);
  const center = fuelLanes[1], m = r.fixture(center, s);
  m.rect(0, 5.22, 0, 20.08, 1.06, 18.88, 0xdee6e7, 9);
  m.rect(0, 5.36, 0, 20.16, .84, 18.96, redStrip, 3);
  m.rect(0, 4.87, 0, 20.2, .11, 19, amberStrip, 3);
  m.rect(0, 4.67, 0, 19.8, .075, 18.6, 0x96a1ab, 9);
  for (const side of [-1, 1]) {
    panel(m, 'fuel', 0, 5.36, side * 9.5, 3.42, .81, side < 0 ? 0 : PI);
    panel(m, 'fuel', side * 10.1, 5.36, 0, 3.42, .81, -side * PI / 2);
    m.rect(side * 9.7, 4.61, 0, .096, .077, 18.4, plazaLight, 3);
    litAt(center - 10.1, 5.17, s + side * 9.5, 1.85, 0xff471e);
  }
  for (const x of fuelLanes) {
    for (const z of [-7, -3.5, 0, 3.5, 7]) {
      m.rect(x - center, 4.59, z, 2.19, .09, .78, graphite);
      m.rect(x - center, 4.53, z, 2, .053, .63, plazaLight, 3);
      if (abs(z) === 7) litAt(x, 4.51, s + z, 3.4, 0xfff3d6);
    }
    for (const dz of [-13, 13]) arrow(r, x, s + dz);
  }
  for (const island of islands) pumpIsland(r, s, island);
  for (const { x, z, w, l } of pillars) {
    const pillar = r.fixture(x, s + z);
    pillar.rect(0, 2.59, 0, w - .08, 4.96, l - .08, aluminum, 9);
    pillar.rect(0, .7, 0, w, .96, l, graphite);
    pillar.rect(0, 3.15, 0, w - .05, .63, l - .05, redStrip, 3);
  }
  for (const pump of pumps) dispenser(r, s, pump);
  // Pedestrian crossing from the canopy to the shop, clear of the fuel lanes.
  for (let x = 34.2; x < 41; x += .83)
    r.ribbon(s - 1.5, s + 1.5, x, .027, x + .39, .027, 0xe3e4d9, 9);
}
function paintBays(r, s, spaces) {
  for (const bay of spaces) {
    const x = bay.x - bay.depth / 2, z = s + bay.z - bay.pitch / 2;
    const color = bay.truck ? 0xffbf43 : 0xe6eff4;
    const line = at => r.ribbon(at - .065, at + .065, x, .026, x + bay.depth, .026, color, 9);
    line(z);
    if (bay.last) line(z + bay.pitch);
    const back = bay.x - bay.facing * bay.depth / 2;
    r.ribbon(z, z + bay.pitch, back - .065, .026, back + .065, .026, color, 9, 2);
    const stop = bay.stop;
    const m = r.fixture(stop.x, s + stop.z);
    m.rect(0, .09, 0, stop.w, .22, stop.l, 0x4b5157, 1);
    for (const side of [-1, 1]) m.rect(0, .16, side * stop.l * .31, stop.w + .01, .1, stop.l * .22, 0xffbf31, 9);
  }
}
function arrow(r, x, z) {
  const p = (dx, dz) => r.point(x + dx, .026, z + dz);
  r.ribbon(z - 1.65, z + .32, x - .18, .026, x + .18, .026, 0xe2e7e3, 9);
  r.quad(p(-.98, .29), p(.98, .29), p(.02, 1.75), p(-.02, 1.75), 0xe2e7e3, 9);
}
function servicePlaza(set, root, r, s, litAt) {
  const { type } = pullOff(s), gas = type === 'gas', edge = rightEdge(s);
  const half = plazaHalfLength(type), start = s - half, end = s + half;
  r.ribbon(start, end, edge, -.05, edge + 8, -.05, 0x3e4449, 1, half / 2);
  r.ribbon(start, end, edge, -.064, edge, .19, 0xd6b269, 9, half / 2);
  r.ribbon(start, end, edge, .19, edge + 1.65, .19, 0xbbbab1, 1, half / 2);
  for (let z = start + 2; z < end; z += 4) r.rect(edge + .15, .192, z, .26, .035, 1.98, graphite, 9);
  for (const dz of gas ? [-23, 23] : [-64, -34, 30, 66]) {
    const z = s + dz;
    const m = r.fixture(edge + .25, z);
    m.rect(0, 3.96, 0, .17, 8.1, .17, aluminum);
    m.rect(0, .77, 0, .35, 1.2, .35, graphite);
    m.rect(-3, 8, 0, 6.16, .17, .24, aluminum);
    m.stick([0, 6.8, 0], [-2.56, 8, 0], .13, aluminum);
    m.rect(-5.6, 7.91, 0, 2.14, .24, .73, graphite);
    m.rect(-5.6, 7.76, 0, 1.96, .073, .55, plazaLight, 3);
    litAt(edge - 5.35, 7.7, z, 3.6, 0xc0ddff);
  }
  store(r, s, type);
  paintBays(r, s, gas ? gasBays : bays);
  if (gas) {
    forecourt(r, s, litAt);
    for (const dz of [-70, -36, 36, 70]) arrow(r, fuelLanes[0], s + dz);
  } else {
    for (const dz of [-74, -48, 48, 74]) arrow(r, 16.1, s + dz);
    for (const dz of [3, 25, 47, 68]) arrow(r, 30.2, s + dz);
    for (const dz of [-61, 10, 59]) {
      const m = r.fixture(edge + .38, s + dz);
      m.rect(0, 1.4, 0, .11, 2.8, .11, aluminum);
      m.rect(0, 3.1, 0, .16, 1.59, 1.59, aluminum);
      panel(m, 'parking', -.09, 3.1, 0, 1.47, 1.47, PI / 2);
    }
    for (const [i, z] of [s - 62, s + 5].entries()) {
      // Signs cantilever over the entry aisle from the concrete divider.
      r.rect(13.22, 3.62, z, 0.2, 7.24, 0.2, 0x697b83);
      r.rect(17.38, 7.17, z, 8.48, 0.16, 0.18, 0x8397a5);
      r.rect(18.42, 7.29, z, 6.31, 0.08, 0.25, plazaLight, 3);
      makeBoard(root, z - 0.14, 18.42, 6.29, 6.24, 1.8, set.bayLabels[i]);
      litAt(18.42, 7.34, z, 2.34, 0xc2e3ff);
    }
  }
}
function services(set, root, r, s0, litAt) {
  for (let center = 1872; center < period; center += 2160) {
    const within = (z) => s0 <= z && z < s0 + 144;
    if (within(center)) servicePlaza(set, root, r, center, litAt);
    for (const ahead of [300, 0]) {
      const z = center - 216 - ahead;
      if (!within(z)) continue;
      const type = pullOff(center).type;
      r.rect(9.6, 3.94, z, 0.234, 8, 0.28, 0x708298);
      r.rect(6.64, 6.89, z, 6.15, 0.38, 0.4, 0x939ca3);
      makeBoard(root, z - 0.45, 6.55, 6.89, 7.48, 2.81, set[type][+!!ahead]);
    }
  }
}
// Three crossed foliage cards per pine keep the dense woodland in one batch.
// The branches and needle clusters are drawn once, then shared with all route tiles.
function pineTexture() {
  return cached('pine', () =>
    makeTex(512, 1024, (p) => {
      const rand = randomSeed(717);
      p.fillStyle = '#352b21';
      p.beginPath();
      p.moveTo(246, 1024);
      p.lineTo(256, 12);
      p.lineTo(266, 1024);
      p.fill();
      const branch = (x, y, u, v, width, color) => {
        p.lineWidth = width;
        p.strokeStyle = color;
        p.beginPath();
        p.moveTo(x, y);
        p.lineTo(u, v);
        p.stroke();
      };
      for (let j = 89; j > 0; j--) {
        const y = j * 9.7;
        for (let side of [-1, 1]) {
          const width = side * (1 + pow(y / 879, 0.96) * 197) * (0.56 + rand() * 0.49);
          const sag = width * side * (0.16 + 0.32 * rand());
          branch(256, y, 256 + width, y + sag, 5, '#162e22');
          const count = abs(width) * 0.25 + 7;
          for (let k = 0; k < count; k++) {
            const t = k / count,
              x = 256 + width * t,
              d = y + sag * t;
            const l = (0.47 + rand() * 0.9) * (30 + 23 * (1 - t)) * min(1, y / 116);
            const color = ['#153022', '#213d2d', '#324936', '#446347', '#2f4b32'][floor(rand() * 5)];
            const v = (rand() - 0.32) * l;
            branch(x, d, x + side * 0.45 * l, d + v, 5, color);
            for (let i = 0; i < 9; i++) {
              const px = x + (side * l * 0.45 * i) / 9,
                py = d + (v * i) / 9;
              branch(px, py, px + side * (9 + rand() * 9), py + (rand() - 0.46) * 34, 2.3, color);
            }
          }
        }
      }
      const canopy = p.createLinearGradient(0, 0, 0, 1024);
      canopy.addColorStop(0, 'rgba(178,194,112,.26)');
      canopy.addColorStop(0.46, 'rgba(75,112,65,.04)');
      canopy.addColorStop(1, 'rgba(8,22,30,.58)');
      p.globalCompositeOperation = 'source-atop';
      p.fillStyle = canopy;
      p.fillRect(0, 0, 512, 1024);
    }),
  );
}
function roadsideForest(r, s0, random) {
  for (let side of [-1, 1]) {
    r.ribbon(s0, s0 + 144, side * 8, -0.5, side * 68, side === 1 && abs(pullOff(s0 + 72).offset) < 288 ? -0.23 : 1, 0x304334, 1, 12);
    for (let j = 0; j < 49; j++) {
      const z = s0 + j * 2.91;
      const edge = side === 1 && abs(pullOff(z).offset) < 144 ? max(38, rightEdge(z) + 12) : side === 1 ? rightEdge(z) + 9 : 17;
      const x = side * (edge + random() * 37);
      const height = 10 + random() * 18,
        width = height * (0.19 + random() * 0.128);
      const tint = [0xc2dbc7, 0x95adaf, 0x96a4ae, 0xafbba3][floor(random() * 4)];
      const rotation = random() * 1.2;
      for (let a of [rotation, rotation + PI / 3, rotation + 2 * PI / 3]) {
        const point = (side, h) => r.point(x + width * side * cos(a), h, z + width * side * sin(a));
        r.quad(point(-1, -1), point(1, -1), point(1, height), point(-1, height), tint, 8);
      }
    }
  }
}
function cliffs(r, s0, random, n) {
  const rock = (z, k) => {
    const h = 13 + 7 * sin(z * 0.027) + 3 * cos(z * 0.095);
    const edge = abs(pullOff(z).offset) < 144 ? max(34, rightEdge(z) + 6) : 21;
    return r.point(edge + [0, 6, 12, 16][k] + sin(z * 0.49), [-6, h * 0.67, h, h * 1.04][k], z);
  };
  r.ribbon(s0, s0 + 144, 8, -0.55, 45, -0.61, 0x756352, 1, 18);
  for (let z = s0; z < s0 + 144; z += 6)
    for (let k = 0; k < 3; k++) {
      const tone = [0x86705e, 0x65544e, 0x7b675a, 0x675f55][floor(random() * 4)];
      r.quad(rock(z, k), rock(z + 6, k), rock(z + 6, k + 1), rock(z, k + 1), tone, 1);
    }
  for (let z = s0 + 7; z < s0 + 144; z += 19) {
    const x = abs(pullOff(z).offset) < 144 ? max(33, rightEdge(z) + 8) : rightEdge(z) + 6.5,
      h = 7 + random() * 8;
    r.stick([x, 0, z], [x - 1.21, h, z], 0.405, 0x7b5c43);
    for (let k = 0; k < 12; k++) {
      const a = (k * TAU) / 12,
        reach = 2.5 + random() * 2.88,
        tip = h + random() * 3 - 3.2;
      const pt = (u, v, w = 0) => r.point(x - 1.21 + cos(a) * u - sin(a) * w, v, z + sin(a) * u + cos(a) * w);
      const col = k % 2 ? 0x4e763c : 0x374e29;
      const arc = (t) => lerp(h, tip, t) + 1.07 * sin(t * PI);
      for (let i = 0; i < 7; i++) {
        const u = i / 7,
          v = (i + 1) / 7;
        r.quad(
          pt(u * reach, arc(u), -0.09),
          pt(v * reach, arc(v), -0.09),
          pt(v * reach, arc(v), 0.09),
          pt(u * reach, arc(u), 0.09),
          col,
        );
        for (let side of [-1, 1]) {
          const width = side * (0.138 + 0.385 * sin(v * PI));
          r.quad(
            pt(u * reach, arc(u)),
            pt(v * reach, arc(v)),
            pt(v * reach + 0.263, arc(v) - 0.357, width),
            pt(u * reach + 0.351, arc(u) - 0.333, width),
            i % 2 ? col : 0x3b572e,
          );
        }
      }
    }
  }
  if (n % 4 === 0) {
    for (let j = 0; j < 3; j++) {
      const z = s0 + 28 + 41 * j,
        y = 17 + random() * 5;
      r.rect(49, y, z, 16, 13, 36, 0x76808c, 5);
      for (let i = -4; i <= 4; i++) r.rect(40.9, y + 2, z + i * 4, 0.23, 0.94, 2.9, [2.91, 1.54, 0.58], 3);
    }
  }
}

function gantryTex(index) {
  const region = prefs.map;
  // Only the city route varies the destinations between gantries.
  const variant = region === 0 ? index : 0;
  return cached('gantry' + region + variant, () =>
    makeTex(
      2048,
      512,
      (p, w, h) => {
        const routes =
          region === 1
            ? [
                ['A9', 'Berlin', 'Leipzig'],
                ['A9', 'München', 'Nürnberg'],
                ['A3', 'Köln', 'Frankfurt'],
              ]
            : region === 2
              ? [
                  ['1', 'Carmel', 'North'],
                  ['1', 'Big Sur', 'South'],
                  ['1', 'Malibu', 'Pacific Coast'],
                ]
              : [
                  [
                    ['B', '横浜', 'Yokohama'],
                    ['C1', '芝浦', 'Shibaura'],
                    ['11', '台場', 'Daiba'],
                  ],
                  [
                    ['1', '羽田空港', 'Haneda Airport'],
                    ['B', '東京', 'Tokyo'],
                    ['C1', '銀座', 'Ginza'],
                  ],
                  [
                    ['C2', '中央環状', 'Central Circular'],
                    ['B', '大黒', 'Daikoku'],
                    ['11', '有明', 'Ariake'],
                  ],
                  [
                    ['9', '辰巳', 'Tatsumi'],
                    ['C1', '渋谷', 'Shibuya'],
                    ['B', '湾岸線', 'Bayshore Route'],
                  ],
                ][variant];
        for (let j = 0; j < 3; j++) {
          p.save();
          p.translate(678 * j + 11, 12);
          const grad = p.createLinearGradient(0, 0, 0, 485);
          grad.addColorStop(0, region === 1 ? '#1b4d9b' : '#006c50');
          grad.addColorStop(0.58, region === 1 ? '#084ba7' : '#006348');
          grad.addColorStop(1, region === 1 ? '#00296b' : '#003d32');
          p.fillStyle = '#98abb2';
          p.fillRect(-3, -3, 670, 491);
          p.fillStyle = grad;
          p.fillRect(0, 0, 664, 485);
          // Two downlights per panel. Bake the falloff behind the lettering.
          p.save();
          p.beginPath();
          p.rect(0, 0, 664, 485);
          p.clip();
          p.scale(1, 1.67);
          for (const cx of [163, 497]) {
            const wash = p.createRadialGradient(cx, 0, 0, cx, 0, 228);
            wash.addColorStop(0, '#e0ffffb0');
            wash.addColorStop(0.26, '#b2faff4a');
            wash.addColorStop(1, '#b2faff00');
            p.fillStyle = wash;
            p.fillRect(cx - 228, 0, 456, 228);
          }
          p.restore();
          p.strokeStyle = '#f0fff8';
          p.lineWidth = 8;
          p.beginPath();
          p.roundRect(12, 12, 640, 461, 16);
          p.stroke();
          p.beginPath();
          // Keep the route shield distinct from the illuminated destination.
          if (region === 1) p.roundRect(33, 62, 126, 82, 13);
          else p.arc(96, 103, 60, 0, TAU);
          p.fillStyle = region === 1 ? '#003482' : '#034836';
          p.fill();
          p.stroke();
          textCenter(p, routes[j][0], 96, 105, 58, 'Inter', '#f2fff4', 780);
          textCenter(
            p,
            routes[j][1],
            394,
            114,
            region ? 76 : routes[j][1].length > 3 ? 90 : 123,
            region ? 'Inter' : 'JP',
            '#f1fff4',
          );
          textCenter(p, routes[j][2], 394, 218, routes[j][2].length > 10 ? 54 : 68, 'Inter', '#f8fff9', 670);
          p.fillStyle = '#e1fff5a8';
          p.fillRect(42, 369, 140, 7);
          p.fillRect(478, 369, 140, 7);
          p.translate(330, 370);
          p.fillStyle = '#f5fff8';
          p.beginPath();
          p.moveTo(-105, 19);
          p.lineTo(0, -92);
          p.lineTo(105, 19);
          p.lineTo(35, 19);
          p.lineTo(35, 92);
          p.lineTo(-35, 92);
          p.lineTo(-35, 19);
          p.fill();
          p.restore();
        }
        const r = randomSeed(variant + 1);
        for (let k = 0; k < 3200; k++) {
          p.fillStyle = r() > 0.6 ? '#d9f9f510' : '#0c140e10';
          p.fillRect(r() * w, r() * h, 1, 1);
        }
      },
      true,
    ),
  );
}
function roadsideSign(i) {
  return cached('sideboard' + i, () =>
    makeTex(256, 512, (p) => {
      if (i === 0) {
        p.fillStyle = '#083e34';
        p.fillRect(0, 0, 256, 512);
        p.strokeStyle = 'white';
        p.lineWidth = 8;
        p.strokeRect(8, 8, 240, 496);
        textCenter(p, '東京', 128, 87, 90, 'JP');
        textCenter(p, 'TOKYO', 128, 176, 60, 'Inter');
        textCenter(p, 'BAY', 126, 312, 92, 'Inter');
        textCenter(p, 'B', 125, 415, 76, 'Inter');
      } else if (i === 1) {
        p.fillStyle = '#222731';
        p.fillRect(0, 0, 256, 512);
        p.fillStyle = '#e48c16';
        p.fillRect(6, 10, 244, 494);
        textCenter(p, '急', 128, 109, 110, 'JP', '#141922');
        textCenter(p, 'カーブ', 128, 239, 75, 'JP', '#141922');
        textCenter(p, '注意', 128, 391, 105, 'JP', '#141922');
      } else {
        p.fillStyle = '#00352c';
        p.fillRect(0, 0, 256, 512);
        textCenter(p, '首都', 128, 67, 80, 'JP');
        p.strokeStyle = 'white';
        p.lineWidth = 13;
        p.beginPath();
        p.arc(128, 242, 107, 0, TAU);
        p.stroke();
        textCenter(p, 'B', 128, 254, 182, 'Inter');
        textCenter(p, '湾岸線', 128, 428, 74, 'JP');
      }
    }),
  );
}
function makeBoard(root, s, x, y, w, h, material) {
  const f = routeAt(s),
    m = sheet(root, material, 0, 0, 0, w, h);
  roadVector(f, x, y, m.position);
  roadRot(f, m.rotation);
  return m;
}
function addGantry(set, root, r, s, i, litAt) {
  const metal = 0x66707a;
  for (let u of [-1, 1]) {
    const x = u * 8.822;
    r.rect(x, 3.975, s, 0.403, 8.267, 0.402, metal);
    r.rect(x, 1.681, s, 0.53, 2.166, 0.526, 0x3a494f);
    r.rect(x, 5.964, s, 0.71, 0.483, 0.71, 0x96a0ab);
    r.rect(x, 8.324, s, 0.22, 0.243, 0.211, [4.1, 0.06, 0.03], 3);
    // Braced outboard bays flank the sign faces, clear of the travel lanes.
    const edge = u * 6.72;
    r.stick([x, 6.1, s], [edge, 8.06, s], 0.105, 0xb2bcc4);
    r.stick([x, 8.06, s], [edge, 6.1, s], 0.105, metal);
    r.stick([edge, 5.35, s], [edge, 8.12, s], 0.135, metal);
    r.stick([x, 4.19, s], [u * 7.42, 5.364, s], 0.165, metal);
  }
  for (let y of [5.364, 6.055, 8.057]) {
    r.rect(0, y, s + 0.547, 18.22, 0.177, 0.196, metal);
    r.rect(0, y, s + 0.052, 18.22, 0.126, 0.197, metal);
  }
  for (let k = 0; k < 12; k++) {
    let x = k * 1.48 - 8.85;
    r.stick([x, 5.366, s + 0.304], [x + 0.72, 6.081, s + 0.304], 0.133, metal);
    r.stick([x + 0.72, 6.081, s + 0.304], [x + 1.48, 5.366, s + 0.304], 0.133, metal);
  }
  r.rect(0, 7.064, s + 0.41, 13.158, 3.274, 0.188, 0x273435);
  r.rect(0, 5.32, s - 0.24, 13.55, 0.085, 0.82, 0x8b9ca8);
  makeBoard(root, s - 0.424, 0, 7.06, 13.278, 3.26, set.gantries[i % 4]);
  for (let k = 0; k < 6; k++) {
    const x = (k - 2.5) * 2.198;
    r.rect(x, 8.683, s - 0.391, 0.094, 0.076, 1.412, metal);
    r.rect(x, 8.57, s - 1.002, 0.742, 0.128, 0.287, 0x171e20);
    r.rect(x, 8.493, s - 1.014, 0.686, 0.039, 0.189, [3.4, 4.38, 4.12], 3);
    litAt(x, 8.441, s - 1.077, 1.12, 0xd4fff6);
  }
}
function bridgeSpan(r, s0, part, white) {
  // A pair of portal towers and the segmented main cable over three road modules.
  const start = s0 - part * 144,
    mid = start + 216;
  for (let u of [-1, 1]) {
    const x = 10.27 * u;
    r.ribbon(s0, s0 + 144, x, -1, x, 0.763, 0x666974, 0, 18);
    for (let k = 0; k <= 18; k++) {
      let s = s0 + k * 8;
      const point = (q) => {
        const dst = abs(q - mid);
        return [x, 6.46 + 34 * pow((dst > 130 ? 130 - (dst - 130) * 1.07 : dst) / 130, 2), q];
      };
      if (k < 18) r.stick(point(s), point(s + 8), 0.206, 0x8693a0);
      r.stick([x, 0.441, s], point(s), 0.083, 0x8293a1);
      let location = point(s);
      r.rect(...location, 0.193, 0.244, 0.27, [2, 2.82, 4], 3);
      r.rect(x, 1.38, s, 0.19, 0.19, 0.17, [0.38, 1.593, 3.844], 3);
    }
  }
  if (part === 1) return;
  const t = s0 + (part === 0 ? 86 : 58);
  for (const x of [-10.29, 10.29]) {
    r.rect(x, 17.11, t, 2.08, 54.174, 4.4, 0x9cadba);
    r.rect(x, 21.01, t - 2.226, 0.37, 41.7, 0.118, [0.242, 0.463, 0.576], 3);
    r.rect(x, 44.125, t, 1.37, 0.75, 3.7, 0x566676);
    r.rect(x, 44.66, t, 0.517, 0.432, 0.597, [5.38, 0.02, 0.016], 3);
    for (let z = 0; z < 6; z++) r.rect(x, 7 + z * 6, t - 2.234, 1.893, 0.113, 0.227, white, 3);
  }
  for (let h of [10.6, 21.45, 40.09]) {
    r.rect(0, h, t, 20.355, 1.56, 3.315, 0xbbc4cc);
    r.rect(0, h - 0.753, t - 1.721, 19.635, 0.07, 0.112, [0.79, 1.22, 1.635], 3);
  }
  for (let u of [-1, 1]) {
    r.stick([u * 9.34, 7.164, t], [u * 5.111, 10.568, t], 0.791, 0x7d889b);
    r.stick([u * 9.43, 13.477, t], [u * 3.312, 20.997, t], 0.317, 0x788694);
  }
}
function chunk(set, n) {
  const s0 = n * 144,
    end = s0 + 144,
    inside = tunnelAt(s0 + 72) > 0.55;
  const bridge = prefs.map === 0 ? [1, 17, 31, 46].find((k) => n >= k && n < k + 3) : undefined;
  const gen = randomSeed(n * 7427 + 1823),
    r = new RouteBatch();
  const root = group(set.root),
    extras = group(root);
  const ground = mesh(
    root,
    grid(
      6,
      36,
      (u, v) => {
        const s = lerp(s0, end, v);
        return r.point(lerp(-8.624, rightEdge(s) + 0.134, u), 0, s);
      },
      (u, v) => [lerp(-8.624, rightEdge(lerp(s0, end, v)) + 0.134, u), lerp(s0, end, v)],
    ),
    set.road[+inside],
  );
  // Reuse the curved road vertices so the shadow follows grades and banking.
  const receiver = mesh(ground, ground.geometry, set.shadow);
  receiver.receiveShadow = true;
  const steel = 0x596575,
    gray = 0x485162,
    light = 0x96a0a9,
    white = [4.2, 6.13, 8.9],
    amber = [7.4, 3.02, 0.757],
    dark = 0x1e2731;
  const lanterns = [], posts = [];
  const litAt = (x, y, z, scale, color, street = false) => {
    lanterns.push({ p: r.point(x, y, z), scale, color: C(color), street });
  };
  services(set, root, r, s0, litAt);
  const opening = abs(pullOff(s0 + 72).offset) < 288;
  for (const side of [-1, 1]) {
    if (opening && side === 1) {
      // Follow the same curve as the vehicle limit. Leave the plaza itself open.
      for (let z = s0; z < end; z += 4) {
        if (dividerWidth(z + 2) > 0) {
          const island = (s, h) => r.point(paved + dividerWidth(s), h, s);
          const main = (s, h) => r.point(paved, h, s);
          r.quad(main(z, 0), main(z, 0.76), main(z + 4, 0.76), main(z + 4, 0), light, 1);
          r.quad(island(z, 0), island(z + 4, 0), island(z + 4, 0.76), island(z, 0.76), light, 1);
          r.quad(main(z, 0.76), island(z, 0.76), island(z + 4, 0.76), main(z + 4, 0.76), 0x405345);
          r.rect(paved + dividerWidth(z) / 2, 0.8, z, 0.13, 0.08, 0.22, amber, 3);
        }
        const plaza = pullOff(z + 2);
        if (abs(plaza.offset) < plazaHalfLength(plaza.type)) continue;
        const rail = (s, h) => r.point(rightEdge(s) + 0.07, h, s);
        r.quad(rail(z, -0.15), rail(z + 4, -0.15), rail(z + 4, 0.89), rail(z, 0.89), 0x8c969f, 1);
        r.quad(rail(z, 0.865), rail(z + 4, 0.865), rail(z + 4, 0.94), rail(z, 0.94), light);
        r.rect(rightEdge(z) + 0.033, 0.704, z, 0.08, 0.099, 0.203, amber, 3);
      }
      continue;
    }
    const strip = (x1, h1, x2, h2, c, style = 0, steps = 18) =>
      r.ribbon(s0, end, side * x1, h1, side * x2, h2, c, style, steps);
    const coastal = prefs.map === 2 && !inside && side < 0;
    // Two-sided delineators share the existing route batch and skip the ramp opening.
    const lens = side > 0 ? [1.48, 0.53, 0.052] : [1.12, 1.22, 1.29];
    const markerY = inside ? 0.72 : coastal ? 0.85 : 1.23;
    for (let z = s0; z < end; z += 12) {
      const x = (inside ? 8.556 : 8.526) * side;
      if (!inside) r.rect(x, markerY - 0.11, z, 0.114, 0.48, 0.062, 0xd3dbdf);
      r.rect(x, markerY, z, 0.125, 0.176, 0.083, 0x11171e);
      r.rect(x - side * 0.012, markerY, z, 0.11, 0.098, 0.096, lens, reflectorFace);
    }
    if (coastal) {
      strip(8.43, -0.6, 8.43, 0.372, gray, barrierFace);
      strip(8.56, 0.59, 8.56, 0.751, light, railFace);
      for (let z = s0; z < end; z += 4) r.rect(-8.62, 0.519, z, 0.167, 0.48, 0.173, steel);
      continue;
    }
    strip(8.376, -0.14, 8.376, 0.177, 0x768087, barrierFace);
    strip(8.376, 0.177, 8.577, 0.419, 0x97a5ad, barrierFace);
    strip(8.577, 0.419, 8.64, 0.97, 0x727981, barrierFace);
    strip(8.64, 0.97, 9.05, 0.97, 0x9ca5ae);
    if (inside) {
      strip(8.763, 0.884, 8.934, 4.346, 0x898786, 2);
      strip(8.619, 1.233, 8.674, 1.382, [0.583, 0.148, 0.026], 3);
      strip(8.936, 4.331, 7.33, 6.232, 0x706360, 1);
      strip(7.345, 6.226, 0, 6.692, 0x4a5059, 1);
      for (let x of [1.88, 4.742, 6.693]) strip(x, 6.029, x + 0.184, 6.024, 0x292c30);
      for (let z = s0 + 9; z < end; z += 12) {
        r.rect(side * 5.756, 5.91, z, 0.421, 0.317, 4.942, dark);
        r.rect(side * 5.77, 5.692, z, 0.282, 0.097, 4.8, amber, 3);
        litAt(side * 5.756, 5.62, z - 1.18, 1.887, 0xff7521);
        r.rect(side * 8.402, 4.474, z, 0.761, 0.408, 1.731, dark);
        r.rect(side * 8.232, 4.329, z - 0.044, 0.287, 0.311, 1.172, [5.82, 2.74, 0.42], 3);
        r.rect(side * 8.811, 2.635, z, 0.173, 3.47, 0.089, 0x2a3237);
        r.rect(side * 7.081, 5.934, z, 0.176, 0.624, 0.213, dark);
      }
      for (let z = s0 + 33; z < end; z += 72) {
        r.rect(side * 8.627, 2.143, z, 0.329, 2.249, 1.652, 0x882828);
        r.rect(side * 8.417, 3.744, z - 0.063, 0.661, 0.405, 1.23, [0.156, 1.35, 0.326], 3);
      }
      for (let a of [s0, end])
        if (underpasses().some(([s, e]) => a === s || a === e)) {
          r.rect(side * 11.783, 3.24, a, 6.25, 11.837, 1.23, 0x969795, 1);
          r.rect(side * 7.615, 6.009, a, 2.821, 1.963, 1.54, 0x353e41);
          r.rect(side * 5.883, 8.122, a, 12.314, 3.86, 1.416, 0x7e8389, 1);
          r.rect(side * 5.223, 5.324, a - 0.91, 1.042, 0.46, 0.122, [0.18, 2.72, 0.87], 3);
        }
    } else {
      strip(8.56, 1.09, 8.57, 1.248, light, railFace);
      strip(8.57, 1.248, 8.72, 1.269, gray);
      strip(8.63, 1.45, 8.684, 1.534, steel, railFace);
      strip(8.653, 1.544, 8.78, 1.588, gray);
      for (let z = s0; z < end; z += 4) r.rect(side * 8.725, 1.18, z, 0.114, 0.791, 0.133, steel);
      const wall = prefs.map === 0 && bridge === undefined && mod(n + (side < 0 ? 0 : 2), 6) === 3;
      if (wall) {
        strip(9.155, 1.13, 9.155, 4.569, 0x415664, 2);
        strip(9.13, 4.571, 9.36, 4.62, light);
        strip(9.112, 2.213, 9.114, 2.33, 0x7c8795);
        for (let z = s0; z <= end; z += 3) r.rect(side * 9.087, 2.565, z, 0.162, 4.108, 0.138, steel);
      }
      for (let z = s0 + 21; z < end; z += 36) {
        const cool = ease(-0.36, 0.34, cos((z - 21) * TAU / 288));
        const bright = amber.map((v, i) => lerp(v, white[i], cool));
        const pillar = side * 9.508;
        posts.push(r.point(pillar, 3.822, z));
        r.rect(pillar, 1.568, z, 0.262, 2.52, 0.262, gray);
        r.stick([pillar, 7.811, z], [side * 9.307, 8.303, z], 0.147, light);
        r.stick([side * 9.307, 8.303, z], [side * 8.73, 8.448, z], 0.141, light);
        r.stick([side * 8.73, 8.448, z], [side * 6.048, 8.433, z], 0.123, light);
        r.rect(side * 6.128, 8.366, z, 1.43, 0.234, 0.47, steel);
        for (const offset of [-0.12, 0.12])
          r.rect(side * 6.042, 8.211, z + offset, 1.19, 0.074, 0.151, bright, streetLamp);
        litAt(side * 6.042, 8.116, z, 4.38, C(0xffb070).lerp(C(0xb4d8ff), cool), true);
      }
    }
  }
  if (!inside) {
    if (!opening && [0, 4, 6, 16, 19, 21, 30, 33, 35, 45, 48, 51].includes(n))
      addGantry(set, root, r, s0 + (n === 0 ? 49 : 70), n, litAt);
    if (n % 2 === 0 && (!opening || prefs.map !== 2))
      makeBoard(root, s0 + 98, -8.15, 2.096, 1.095, 2.183, set.signs[(n / 2) % 3]);
    if (prefs.map === 1) roadsideForest(r, s0, gen);
    else if (prefs.map === 2) cliffs(r, s0, gen, n);
    else if (bridge !== undefined) bridgeSpan(r, s0, n - bridge, white);
    else {
      const buildings = new RouteBatch();
      for (let s of [-1, 1]) {
        for (let j = 0; j < 10; j++) {
          const tower = gen() < 0.244;
          const x = s * ((opening ? 58 : 35) + gen() * 151),
            y = tower ? 31 + pow(gen(), 1.35) * 115 : 3 + gen() * 31,
            z = s0 + (j + 0.18) * 15;
          const bw = 10.3 + gen() * 23,
            bd = 11 + gen() * 18;
          const tone = gen(), uvStart = buildings.uv.length;
          buildings.rect(
            x,
            (y - 22) * 0.5,
            z,
            bw,
            22 + y,
            bd,
            [0.155 + 0.26 * tone, 0.235 + 0.21 * tone, 0.36 + 0.22 * tone],
            5,
          );
          // Offset by whole panes and floors so adjacent towers don't repeat the same lights.
          const u = floor(tone * 48) / 48, v = floor(y) / 56;
          for (let k = uvStart; k < buildings.uv.length; k += 2) {
            buildings.uv[k] += u;
            buildings.uv[k + 1] += v;
          }
          const cap = tower ? 3 + tone * 6 : 2 + tone * 2;
          buildings.rect(x, y + cap * 0.5, z, bw * (0.4 + tone * 0.35), cap, bd * 0.52, 0x192331, 6);
          if (tower) {
            buildings.rect(x, y + 5.1, z, 0.333, 12.692, 0.389, 0x1a222b, 6);
            buildings.rect(x, y + 11.6, z, 0.884, 0.825, 0.862, [9.2, 0.086, 0.052], 7);
            for (let a of [-1, 1])
              buildings.rect(x + a * bw * 0.413, y + 0.145, z - bd * 0.5, 0.642, 0.554, 0.491, [5.14, 0.012, 0.013], 7);
            buildings.rect(x, y - 0.347, z - bd * 0.5 - 0.086, bw - 0.071, 0.17, 0.226, [0.575, 0.744, 0.924], 3);
          }
        }
      }
      buildings.finish(extras, set.struct[0]);
    }
    if (!opening && prefs.map !== 2 && (prefs.map === 1 ? n % 4 === 0 : [6, 21, 39, 47].includes(n))) {
      const z = s0 + 85;
      r.rect(0, 7.72, z, 95.561, 1.506, 16.881, 0x515865, 1);
      r.rect(0, 8.773, z - 8.351, 95.714, 0.685, 0.331, 0x868f99, 1);
      for (let y of [6.86, 8.481, 9.661]) r.rect(0, y, z - 8.457, 95.231, 0.207, 0.371, steel);
      for (let x = -37; x <= 40; x += 4) {
        r.rect(x, 7.659, z - 8.587, 0.223, 1.55, 0.338, 0x868787);
        if (abs(x) > 11 && x % 3 === 0) r.rect(x, -1.576, z, 3.56, 17.57, 9.96, 0x585e63, 1);
      }
    }
  }
  r.finish(root, set.struct[+inside]);
  return { root, extras, ground, receiver, lanterns, posts, n, inside };
}

// Small billboard batch for optical glare, tyre mist, rain and sparks.
class Quads {
  constructor(parent, cap, mat) {
    const geo = new T.InstancedBufferGeometry().copy(new T.PlaneGeometry(1, 1));
    this.p = new T.InstancedBufferAttribute(new Float32Array(cap * 3), 3).setUsage(T.DynamicDrawUsage);
    this.c = new T.InstancedBufferAttribute(new Float32Array(cap * 4), 4).setUsage(T.DynamicDrawUsage);
    this.k = new T.InstancedBufferAttribute(new Float32Array(cap * 4), 4).setUsage(T.DynamicDrawUsage);
    geo.setAttribute('pivot', this.p);
    geo.setAttribute('ink', this.c);
    geo.setAttribute('info', this.k);
    this.geometry = geo;
    this.mesh = mesh(parent, geo, mat);
    this.mesh.frustumCulled = false;
    this.n = 0;
    this.capacity = cap;
    this.mesh.renderOrder = 4;
  }
  add(x, y, z, color, opacity, w, h = w, rot = 0, dim = 0) {
    if (this.n >= this.capacity) return;
    const n = this.n++;
    this.p.setXYZ(n, x, y, z);
    this.c.setXYZW(n, color.r, color.g, color.b, opacity);
    this.k.setXYZW(n, w, h, rot, dim);
  }
  send() {
    this.geometry.instanceCount = this.n;
    this.p.needsUpdate = this.k.needsUpdate = this.c.needsUpdate = true;
    this.mesh.visible = this.n > 0;
    this.n = 0;
  }
}
function billboards(parent, cap, texture = glowTex(), add = true) {
  const mat = shader(
    `attribute vec3 pivot;attribute vec4 ink;attribute vec4 info;
 varying vec4 rgba; varying vec2 tx;
 void main(){
  vec4 v=viewMatrix*vec4(pivot,1.);
  vec2 corner=position.xy*info.xy;
  float c=cos(info.z),s=sin(info.z);
  v.xy+=mat2(c,s,-s,c)*corner;
  gl_Position=projectionMatrix*v;tx=uv;
  rgba=ink;rgba.a*=1.-smoothstep(60.,380.,-v.z);
 }`,
    `varying vec4 rgba; varying vec2 tx;uniform sampler2D img;
 void main(){gl_FragColor=vec4(rgba.rgb,rgba.a*texture2D(img,tx).a);}`,
    { img: texture },
    { transparent: true, depthWrite: false, blending: add ? T.AdditiveBlending : T.NormalBlending },
  );
  mat.forceSinglePass = true;
  return new Quads(parent, cap, mat);
}
function weatherUniforms() {
  return uniforms({
    region: prefs.map,
    day: 0,
    twilight: 0,
    mist: 0,
    twoWay: 0,
    wetness: 1,
    storm: 0,
    dusk: 0,
    clock: 0,
    beam: 0,
    projector: V(),
    beamTint: C(0xffffff),
    warning: 0,
    fade: 0.00385,
    lightning: 0,
    tunnel: 0,
    high: 0,
    passage: 0,
    fog: C(0x344458),
    player: V(),
    forward: V(0, 0, -1),
    eye: new T.Vector4(),
  });
}
function makeRoute() {
  const root = group(scene),
    R = weatherUniforms(),
    tube = { ...R, passage: { value: 1 } };
  const set = {
    root,
    R,
    shadow: new T.ShadowMaterial({ opacity: 0.48, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }),
    road: [roadShader(R), roadShader(tube)],
    struct: [architectureShader(R), architectureShader(tube)],
    cache: new Map(),
    nearest: [],
    active: [],
    bulbs: billboards(root, 256),
    surfaces: [],
    lightning: 0,
    lightningAt: 6.53,
  };
  // Seven visible chunks at most, with four streetlights per side.
  set.posts = new T.InstancedMesh(
    new T.CylinderGeometry(0.065, 0.093, 8.117, 8), std(0x94a3b4, 0.29, 0.79), 7 * 8,
  );
  set.posts.frustumCulled = false;
  set.postMatrix = new T.Matrix4();
  root.add(set.posts);
  set.bayLabels = ['TRUCKS', 'CARS'].map((label, i) => signMaterial(cached('bay-' + label, () =>
    makeTex(768, 224, (p) => {
      p.fillStyle = i ? '#095399' : '#ffb528';
      p.fillRect(0, 0, 768, 224);
      p.strokeStyle = p.fillStyle = i ? '#ffffff' : '#162535';
      p.lineWidth = 7;
      p.strokeRect(12, 12, 744, 200);
      p.font = '900 97px Barlow, sans-serif';
      p.textAlign = 'center';
      p.fillText(label, 352, 146);
      p.beginPath();
      p.moveTo(610, 112); p.lineTo(699, 112);
      p.moveTo(659, 72); p.lineTo(699, 112); p.lineTo(659, 152);
      p.lineWidth = 16;
      p.stroke();
    }),
  )));
  for (let key of ['gas', 'parking']) {
    set[key] = [false, true].map((advance) => signMaterial(serviceSign(key, advance)));
  }
  return set;
}
function signMaterial(map) {
  map.anisotropy = renderer.capabilities.getMaxAnisotropy();
  return std(0xffffff, 0.36, 0.25, {
    map, alphaTest: 0.5, emissive: 0xffffff, emissiveMap: map, emissiveIntensity: 0.72,
  });
}
function changeRegion(set) {
  for (const c of set.cache.values()) dropGroup(c.root, false);
  set.cache.clear();
  for (const signs of [set.gantries, set.signs]) if (signs) for (const mat of signs) mat.dispose();
  set.gantries = range(4, (k) => signMaterial(gantryTex(k)));
  set.signs = range(3, (k) => signMaterial(prefs.map ? routeSign(k, prefs.map) : roadsideSign(k)));
  set.region = prefs.map;
  set.R.region.value = prefs.map;
}
const overhead = V(0.18, 1, -0.23), tunnelTint = C(0x533322), tunnelLight = C(0xffb378), solar = C(0xffac60), canopy = C(0xecf6ff);
function updateRoute(dt, reverse = false) {
  const b = world,
    s = toStation(car.s),
    index = floor(s / 144),
    tier = prefs.quality,
    R = b.R;
  if (b.region !== prefs.map) changeRegion(b);
  const { daylight: day = 0, fog: mist = 0, twilight = 0 } = weather[prefs.weather];
  R.day.value = day;
  R.mist.value = mist;
  R.twilight.value = twilight;
  R.twoWay.value = +!!prefs.twoWay;
  const haze = 1 + 0.48 * mist;
  const streetGlow = 0.44 * (1 - 0.43 * dusk) * (1 - 0.98 * day) * haze;
  const glow = 0.49 * (1 - 0.64 * dusk) * (1 - 0.88 * day) * haze;
  const look = reverse ? -1 : 1,
    far = tier === 3 ? 3 : tier === 2 ? 4 : 5;
  for (const c of b.active) c.root.visible = false;
  const layout = [b.region, index, look, far].join('/');
  const rebuildPosts = layout !== b.postLayout;
  if (rebuildPosts) b.posts.count = 0;
  b.active.length = 0;
  b.surfaces.length = 0;
  for (let j = -1; j <= far; j++) {
    const n = index + look * j,
      code = mod(n, period / 144);
    if (!b.cache.has(code)) b.cache.set(code, chunk(b, code));
    const piece = b.cache.get(code);
    piece.root.visible = true;
    piece.root.position.z = (code - n) * 144;
    piece.extras.visible = tier < 3 ? j <= 3 : j <= 1;
    if (rebuildPosts) for (const [x, y, z] of piece.posts) {
      b.posts.setMatrixAt(b.posts.count++, b.postMatrix.makeTranslation(x, y, z + piece.root.position.z));
    }
    b.active.push(piece);
    piece.receiver.visible = tier < 3 && j <= 1;
    b.surfaces.push(piece.ground);
    for (const a of piece.lanterns) {
      const [x, y, z] = a.p,
        q = z + piece.root.position.z,
        depth = -(q + s) * look;
      if (depth < -13 || depth > 361) continue;
      const opacity = a.street ? streetGlow : glow,
        col = a.color,
        size = a.scale * (1 + abs(depth) * 0.0048) * (1 + 0.44 * mist);
      b.bulbs.add(x, y, q, col, opacity, size, size * (a.street ? 0.78 : 0.944));
      if (tier < 3) {
        b.bulbs.add(x, y, q, col, opacity * 1.57, size * 1.16, size * 0.104);
        if (depth < 115 && a.scale > 3) {
          b.bulbs.add(x, y - 1.16, q, col, opacity * (0.097 + 0.16 * mist + 0.063 * storm), size, size * 1.91);
        }
      }
    }
  }
  if (rebuildPosts) {
    b.postLayout = layout;
    b.posts.instanceMatrix.needsUpdate = true;
  }
  b.bulbs.send();
  if (b.cache.size > 14)
    for (let [code, part] of b.cache) {
      if (!part.root.visible) {
        dropGroup(part.root, false);
        b.cache.delete(code);
        if (b.cache.size <= 12) break;
      }
    }
  const f = routeAt(s),
    rain = wetness * (1 - underground);
  const pos = roadVector(f, car.x),
    dir = V(0, 0, -1).applyEuler(model.root.rotation);
  if (storm > 0.42 && raceTime > b.lightningAt) {
    b.lightning = 1;
    b.lightningAt = raceTime + 5.8 + Math.random() * 13;
    audioMix.thunder();
  }
  b.lightning = max(0, b.lightning - dt * 2.45);
  const bolt = storm * pow(b.lightning, 1.5) * (0.62 + 0.38 * cos(b.lightning * 16)) * (1 - underground);
  const preset = lighting[prefs.weather];
  renderer.toneMappingExposure = lerp(preset.exposure, 1.08, underground);
  R.fog.value.copy(preset.horizon).lerp(tunnelTint, underground);
  R.fade.value = preset.density + 0.00115 * underground;
  R.lightning.value = bolt;
  R.player.value.copy(pos);
  R.forward.value.copy(dir);
  R.tunnel.value = underground;
  R.wetness.value = wetness * (1 - 0.86 * underground);
  R.dusk.value = dusk;
  R.storm.value = storm;
  R.clock.value = raceTime;
  R.beam.value = car.hi ? 1 : 0;
  R.projector.value.fromArray(model.pods[0]);
  R.beamTint.value.copy(model.scatter.uniforms.tint.value);
  R.warning.value = car.brake;
  const delta = cam.position.clone().sub(pos);
  R.eye.value.set(car.x + delta.x * f.cos + delta.z * f.sin, s + delta.x * f.sin - delta.z * f.cos, delta.y, f.curve);
  const obs = b.nearest;
  obs.length = 0;
  for (const vehicle of flow) {
    const distance = abs(vehicle.s - car.s);
    if (obs.length === 10 && distance >= abs(obs[9].s - car.s)) continue;
    let index = obs.length;
    while (index > 0 && distance < abs(obs[index - 1].s - car.s)) {
      if (index < 10) obs[index] = obs[index - 1];
      index--;
    }
    obs[index] = vehicle;
  }
  scene.fog.color.copy(R.fog.value);
  scene.fog.density = R.fade.value;
  sky.dome.position.copy(cam.position);
  sky.mat.uniforms.studio.value = 0;
  sky.mat.uniforms.time.value = elapsed;
  sky.mat.uniforms.storm.value = storm;
  sky.mat.uniforms.dusk.value = dusk;
  sky.mat.uniforms.lightning.value = bolt;
  const uniforms = sky.mat.uniforms;
  uniforms.region.value = prefs.map;
  uniforms.horizonTint.value = preset.horizon;
  uniforms.rain.value = wetness;
  uniforms.day.value = day;
  uniforms.mist.value = mist;
  uniforms.twilight.value = twilight;
  sky.place(-1.31 + s * 0.00012, -14, 0.82);
  sky.group.position.add(pos);
  sky.group.visible = prefs.map === 0 && underground < 0.54 && !mist;
  const pulse = 0.5 + 0.5 * cos(((s - 21) * TAU) / 36);
  const pulse2 = 0.5 + 0.5 * cos(((s - 21) * TAU) / 12);
  const spot = lerp(pulse, pulse2, underground);
  const lamps = spot * (1 - day) * (1 - 0.72 * dusk);
  lights.hemi.color.set(day ? 0xc4dfff : twilight ? 0xa79aea : 0x9dbbea).lerp(solar, dusk * 0.46).lerp(tunnelLight, underground);
  lights.hemi.intensity = lerp(preset.fill, 1.13, underground) + bolt * 4.4;
  // Keep the key aligned with the sun or moon. Passing lamps modulate the rim instead.
  const key = lights.key.position;
  const sunlight = max(day, dusk);
  key.set(lerp(-0.436, prefs.map === 2 ? -0.43 : 0.17, sunlight), lerp(0.162, day ? 0.399 : 0.079, sunlight), -1);
  key.normalize().lerp(overhead, underground);
  lights.key.color.set(day ? 0xfff1d5 : 0xc2dcff).lerp(solar, dusk).lerp(tunnelLight, underground);
  lights.key.intensity = lerp(preset.key, 2.2 + 1.7 * spot, underground);
  lights.rim.color.set(0xb2c8f3).lerp(solar, dusk).lerp(tunnelLight, underground);
  lights.rim.intensity = 0.91 + 1.65 * lamps + 0.53 * day + dusk + bolt * 2.6;
  lights.rim.position.set(-3, 4, 8);
  scene.environmentIntensity = [1.18, 1.09, 1, 0.88][tier] * lerp(0.91 + 0.28 * lamps + 0.24 * dusk + day * 0.41, 0.55, underground);
  if (car.x > 8.5) {
    const lightsAbove = ease(8.5, 13, car.x) * ease(82, 42, abs(pullOff(car.s).offset));
    lights.hemi.intensity += 1.38 * lightsAbove;
    lights.key.intensity += 1.72 * lightsAbove;
    lights.key.color.lerp(canopy, lightsAbove);
  }
  // Project the current light into road coordinates once per frame. Keep the cheap contact projection on Low.
  const sx = -(key.x * f.cos + key.z * f.sin) / key.y;
  const sz = (key.z * f.cos - key.x * f.sin) / key.y;
  lights.key.target.position.copy(model.root.position);
  key.setLength(30).add(lights.key.target.position);
  const c = config();
  for (const road of b.road) {
    const u = road.uniforms;
    u.projectShadow.value = tier === 3 ? 1 : 0;
    u.carSize.value.set(car.x, s, car.psi, c.wb * 0.5);
    u.bodyShadow.value.set(c.W * 0.5, c.L * 0.5, sx * c.H, sz * c.H);
    for (let i = 0; i < 10; i++) {
      const d = obs[i];
      if (!d) {
        u.carsNear.value[i].set(0, -9999, 0, 0);
        continue;
      }
      u.carsNear.value[i].set(d.x, toStation(d.s), d.type.w * 0.5, d.type.l * 0.5);
      u.carLight.value[i].set(d.brake > 0 ? 1 : 0, d.dir, sx * d.type.h, sz * d.type.h);
    }
  }
  model.m.paint.envMapIntensity = model.m.paint.userData.finishIntensity * (0.86 + 0.49 * spot);
  model.m.glass.envMapIntensity = 1.03 + 0.34 * lamps + 0.16 * wetness;
  film.uniforms.rain.value = rain * (0.69 + storm * 0.517);
  film.uniforms.hit.value = car.shock;
  film.uniforms.motion.value = ease(49.96, 97, car.u);
  film.uniforms.clock.value = raceTime;
  film.uniforms.cockpit.value = visibleView === 2 ? model.seating.scale.x : 0;
}

export {
  toStation,
  wetLighting,
  surfMaps,
  tokyo,
  makeSky,
  RouteBatch,
  weatherUniforms,
  billboards,
  Quads,
  makeRoute,
  updateRoute,
};
