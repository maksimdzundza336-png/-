import {
  PI,
  TAU,
  V,
  batch,
  box,
  cached,
  cos,
  cyl,
  group,
  halo,
  lit,
  makeTex,
  pipe,
  pow,
  randomSeed,
  shader,
  sheet,
  sin,
  std,
  textCenter,
  vWorld,
} from './core.js';

import { scene, reflector } from './main.js';
import { surfMaps } from './maps.js';
/* ── GARAGE ── */
export const wetGLSL = `
uniform sampler2D albedo;uniform sampler2D slopes;uniform sampler2D depth;
uniform mat4 reflectedMatrix; uniform sampler2D reflectedLight;
vec3 mirrorAt(vec3 position, vec2 slope, float rough){
 vec4 p=reflectedMatrix*vec4(position,1.);
 vec2 uv=p.xy/max(.001,p.w)*.5+.5;
 uv+=slope*vec2(.018,.057)*(.13+rough*3.2);
 float lod=max(.0,rough*7.3-.25);
 return textureLod(reflectedLight,clamp(uv,vec2(.002),vec2(.998)),lod).rgb;
}
float carShadow(vec2 pos,float wheelbase,float width,float size) {
 vec2 uv=abs(pos);
 float contact=smoothstep(.0,.37,length((uv-vec2(width-.117,wheelbase))*vec2(1.28,1.12)));
 float d=length(max(vec2(0.),uv-vec2(width-.21,size-.39))*vec2(1.1,.71));
 return mix(.0,1.,1.-exp(-d*4.9))*contact*(.59+.41*smoothstep(.2,1.44,d));
}
float stripe(float d,float w,float e){return 1.-smoothstep(w-e,w+e,abs(d));}
`;
export function wetParams() {
  return { ...surfMaps(), reflectedMatrix: reflector.matrix, reflectedLight: reflector.target.texture };
}
function bayFloor() {
  const mat = shader(
    vWorld,
    `varying vec3 wp; varying vec2 tx;
 uniform float lamp; uniform vec3 dims;
 ` +
      wetGLSL +
      `
 void main(){
 vec2 p=wp.xz;
 vec2 uv=(p+vec2(0.,1.13))*.162;
 float f=texture2D(albedo,uv).r;
 float grain=texture2D(albedo,p*.83).g;
 vec2 slope=texture2D(slopes,uv*.87).rg-.5;
 vec3 wet=texture2D(depth,uv*vec2(.94,1.4)+.07).rgb;
 float depthMask=.71*wet.r+.29*texture2D(depth,p*.54).r;
 float rough=mix(.34,.05,smoothstep(.304,.665,depthMask));
 float puddle=1.-smoothstep(.117,.345,rough);
 vec2 grid=abs(fract((p+vec2(2.126,.559))/vec2(4.325,3.17))-.5);
 float crack=min(grid.x,grid.y);
 float seam=1.-smoothstep(.00035,.00255,crack*.9+grain*.0005);
 float grout=smoothstep(.0026,.0035,crack)*(1.-smoothstep(.0044,.0092,crack));
 float wear=smoothstep(.071,.489,.74*grain+.26*f);
 float s=max(stripe(abs(p.x)-1.847,.055,.007),stripe(abs(p.y)-3.332,.043,.006));
 s*=1.-smoothstep(1.886,1.905,abs(p.x));
 s*=1.-smoothstep(3.33,3.45,abs(p.y));
 s+=stripe(p.x-4.6,.073,.01)+stripe(p.y-5.824,.069,.008);
 float zone=step(5.835,p.y)*step(p.y,7.36)+step(4.645,p.x)*step(p.x,6.2);
 s+=zone*stripe(fract((p.x+p.y)*1.22)-.5,.19,.009);
 vec3 cement=mix(vec3(.035,.041,.05),vec3(.087,.094,.108),f);
 cement=mix(cement,vec3(.51,.312,.048),clamp(s*wear*1.13,0.,1.));
 cement*=(1.-.45*puddle)*(.58+.63*f+.3*grain)*(1.-seam*.92+grout*.21);
 vec3 V=normalize(cameraPosition-wp);
 float edge=pow(1.-max(V.y,0.),4.);
 float shade=carShadow(p,dims.x,dims.y,dims.z);
 vec3 spec=mirrorAt(wp,slope,rough);
 vec3 colour=cement*(.15+.43*exp(-length(p)*.123));
 colour+=min(vec3(3.),spec)*mix(.138,.56,puddle)*(.54+.46*edge)*(1.-seam*.66)*(.64+f*.64);
 float pool=exp(-abs(p.y+2.975)*2.09)*exp(-abs(abs(p.x)-.669)*3.6);
 colour+=mix(vec3(.423,.542,.779),vec3(.479,.254,.026),lamp)*pool*1.13*(.2+f);
 colour+=vec3(.41,.002,.001)*exp(-length((abs(p-vec2(0.,2.884))-vec2(.655,0.))*vec2(2.89,2.33)))*(.3+f);
 colour*=mix(.021,1.,shade);
 colour*=.53+.47*exp(-.053*length(p));
 gl_FragColor=vec4(colour,1.);}`,
    { ...wetParams(), dims: V(1.49, 0.98, 2.47), lamp: 1 },
  );
  const plane = sheet(null, mat, 0, -0.0025, 0, 47, 47);
  plane.rotation.x = -PI / 2;
  return plane;
}
export function parkingWall() {
  return cached('concrete', () =>
    makeTex(
      1024,
      1024,
      (p, w, h) => {
        let rand = randomSeed(5232);
        p.fillStyle = '#595e62';
        p.fillRect(0, 0, w, h);
        for (let j = 0; j < 4500; j++) {
          let x = rand() * w,
            y = rand() * h;
          p.fillStyle = 'rgba(18,22,27,' + rand() * 0.13 + ')';
          p.fillRect(x, y, pow(rand(), 5) * 24 + 1, rand() * 56);
        }
        p.globalAlpha = 0.31;
        p.drawImage(surfMaps().albedo.image, 0, 0, w, h);
        p.globalAlpha = 1;
        for (let j = 0; j < 256; j++) {
          const x = rand() * w,
            ww = rand() * 32;
          let grad = p.createLinearGradient(x, 0, x, h * 0.9 * rand());
          grad.addColorStop(0, 'rgba(3,9,12,.15)');
          grad.addColorStop(1, 'rgba(14,16,19,0)');
          p.fillStyle = grad;
          p.fillRect(x, 0, ww, h);
        }
        for (let x = 0; x < 4; x++)
          for (let y = 0; y < 4; y++) {
            let cx = x * 256 + 114,
              cy = y * 256 + 122;
            p.fillStyle = '#70747a';
            p.beginPath();
            p.arc(cx, cy, 9, 0, TAU);
            p.fill();
            p.fillStyle = '#252a2c';
            p.beginPath();
            p.arc(cx, cy - 1, 7.8, 0, TAU);
            p.fill();
          }
        p.strokeStyle = '#232627';
        p.lineWidth = 4;
        p.strokeRect(0, 0, w, h);
      },
      true,
      true,
    ),
  );
}
function hazardTexture() {
  return cached('chevron', () =>
    makeTex(
      128,
      256,
      (p) => {
        p.fillStyle = '#191c1d';
        p.fillRect(0, 0, 128, 256);
        p.fillStyle = '#ecad18';
        for (let k = -3; k < 6; k++) {
          const h = k * 84;
          p.beginPath();
          p.moveTo(0, h);
          p.lineTo(128, h + 80);
          p.lineTo(128, h + 121);
          p.lineTo(0, h + 41);
          p.fill();
        }
        p.globalAlpha = 0.14;
        p.drawImage(surfMaps().depth.image, 0, 0, 128, 256);
      },
      true,
      true,
    ),
  );
}
function garageColumn() {
  return cached('column', () =>
    makeTex(512, 1024, (p, w, h) => {
      p.fillStyle = '#323b45';
      p.fillRect(0, 0, w, h);
      p.fillStyle = '#d7a42c';
      p.fillRect(0, 715, w, 75);
      p.fillStyle = '#1a222a';
      p.fillRect(0, 790, w, h);
      p.fillStyle = '#edb639';
      p.fillRect(85, 163, 140, 12);
      textCenter(p, 'P A R K I N G', 243, 219, 34, 'Inter', '#c6c5c1', 900);
      textCenter(p, '03', 238, 412, 374, 'Barlow', '#dcdcd6', 700);
      textCenter(p, '芝 浦  P A', 230, 624, 45, 'JP, Inter', '#e6e8e0');
      p.globalAlpha = 0.29;
      p.globalCompositeOperation = 'multiply';
      p.drawImage(parkingWall().image, 0, 0, w, h);
    }),
  );
}
export function makeGarage() {
  const root = group(scene),
    shell = group(root),
    ground = bayFloor();
  root.add(ground);
  const dirt = std(0x58595b, 0.8, 0.01, { map: parkingWall() }),
    stone = std(0x393f45, 0.64, 0.24, { map: parkingWall() }),
    iron = std(0x181f25, 0.39, 0.65),
    zinc = std(0x636d70, 0.44, 0.7),
    trim = std(0x11151b, 0.55, 0.5),
    cat = lit(0xff843a, 1.86),
    yellow = std(0xedaa1c, 0.43, 0.28);
  const white = lit(0xdaf3ff, 3.63),
    gold = lit(0xffaf58, 3.89),
    red = lit(0xff3926, 3);
  const caution = std(0xeeeeee, 0.69, 0.06, { map: hazardTexture() });
  const txt = lit(0xffffff, 0.31, { map: garageColumn() });
  // Elevated deck edge, safety rails and drainage.
  for (let k = 0; k < 4; k++) {
    const wall = group(shell);
    wall.rotation.y = k * PI * 0.5;
    const z = k === 1 ? 10.64 : 8.19;
    for (let j = -4; j <= 4; j++) {
      const x = j * 2.63;
      box(wall, dirt, x, 0.224, z, 2.61, 0.45, 0.39, 0.019);
      box(wall, iron, x, 0.059, z - 0.196, 2.621, 0.081, 0.075);
      box(wall, zinc, x, 0.743, z, 0.085, 0.674, 0.103);
      box(wall, trim, x, 0.477, z, 0.188, 0.052, 0.195);
      box(wall, cat, x, 0.523, z - 0.073, 0.084, 0.069, 0.032);
      if (j % 2 === 1) box(wall, white, x, 0.238, z - 0.213, 0.768, 0.023, 0.017);
    }
    for (let y of [0.694, 0.832, 1.093]) {
      box(wall, iron, 0, y, z + 0.034, 23, 0.063, 0.109);
      box(wall, zinc, 0, y + 0.023, z - 0.031, 23, 0.021, 0.023);
    }
    for (let j = -1; j <= 1; j++) {
      if (k <= 1) continue;
      const x = j * 8.95 - 2.92;
      box(wall, iron, x, 1.25, z + 0.143, 0.159, 2.52, 0.159);
      box(wall, red, x, 2.532, z + 0.144, 0.106, 0.088, 0.107);
      box(wall, trim, x, 1.867, z + 0.144, 0.234, 0.207, 0.224);
    }
  }
  // Concrete upper deck on the west side. Expansion joints, pipes and cable ladders.
  for (let k = -1; k <= 2; k++) {
    const x = 6.252 + k * 3.37;
    box(shell, stone, x, 3.938, 0, 3.348, 0.622, 18.55);
    box(shell, stone, x - 1.202, 3.527, 0, 0.491, 0.31, 18.695);
    box(shell, iron, x - 1.199, 3.365, 0, 0.381, 0.079, 18.72);
    for (let d = 0; d < 3; d++) {
      box(shell, zinc, x + 0.719 + d * 0.207, 3.483, 0, 0.133, 0.13, 18.55);
      for (let j = -3; j <= 3; j++) box(shell, iron, x + 0.719 + d * 0.207, 3.442, j * 2.45, 0.151, 0.191, 0.047);
    }
    for (let z of [-6.65, -1.688, 3.304, 8.278]) {
      box(shell, iron, x - 0.48, 3.324, z, 0.547, 0.152, 3.47);
      for (let dx of [-0.169, 0.169]) box(shell, white, x - 0.48 + dx, 3.22, z, 0.097, 0.037, 3.373);
      halo(root, x - 0.48, 3.17, z, 3.8, 0.892, 0xb9ddff, 0.15);
    }
  }
  for (let z of [-8.04, -3.464, 1.74]) {
    box(shell, dirt, 6.59, 1.731, z, 1.73, 3.5, 1.589, 0.041);
    box(shell, iron, 6.59, 0.18, z, 1.816, 0.36, 1.665);
    box(shell, trim, 6.59, 0.779, z, 1.749, 0.105, 1.614);
    for (let s of [-1, 1]) {
      box(shell, iron, 5.693, 1.655, z + s * 0.796, 0.109, 3.435, 0.109);
      box(shell, caution, 5.648, 0.776, z + s * 0.796, 0.114, 1.327, 0.116);
    }
    sheet(shell, txt, 5.709, 1.664, z, 1.489, 2.961, -PI / 2);
    sheet(shell, stone, 6.54, 1.682, z - 0.814, 1.541, 2.926, PI);
    box(shell, trim, 5.541, 3.112, z, 0.38, 0.136, 1.344);
    box(shell, white, 5.546, 3.025, z, 0.189, 0.059, 1.265);
    box(shell, zinc, 6.013, 3.622, z, 7.374, 0.273, 0.433);
    for (let k of [-1, 1]) {
      box(shell, trim, 6.046, 3.108, z + k * 1.247, 0.176, 0.529, 0.279);
      box(shell, cat, 5.951, 3.092, z + k * 1.247, 0.024, 0.054, 0.221);
    }
  }
  // Structural I-beam marking the opening overlooking the bay.
  box(shell, iron, 1.141, 3.641, 0, 0.332, 0.891, 19.211);
  box(shell, zinc, 1.141, 3.21, 0, 0.502, 0.051, 19.211);
  for (let j = 0; j < 16; j++) box(shell, iron, 1.141, 3.661, -9.45 + j * 1.245, 0.494, 0.843, 0.073);
  for (let j = 0; j < 5; j++) box(shell, white, 1.015, 3.286, -7.52 + j * 3.829, 0.061, 0.033, 3.557);
  // Sealed access door, ventilation grille and marking
  const sign = lit(0xffffff, 0.48, {
    map: cached('jpsign', () =>
      makeTex(768, 156, (p) => {
        p.fillStyle = '#0d1d29';
        p.fillRect(0, 0, 768, 156);
        p.fillStyle = '#efb239';
        p.fillRect(20, 17, 13, 122);
        textCenter(p, '首 都 高 速 道 路', 324, 64, 69, 'JP', '#f3f5ee');
        textCenter(p, 'S H U T O K O     E X P R E S S W A Y', 322, 121, 22, 'Inter', '#c3ccd5');
        p.fillStyle = '#e9b341';
        p.beginPath();
        p.moveTo(608, 54);
        p.lineTo(675, 54);
        p.lineTo(675, 32);
        p.lineTo(736, 79);
        p.lineTo(675, 126);
        p.lineTo(675, 104);
        p.lineTo(608, 104);
        p.fill();
      }),
    ),
  });
  box(shell, stone, 8.14, 1.577, -0.123, 1.269, 3.23, 5.789);
  for (let j = 0; j < 33; j++) box(shell, iron, 7.441, 0.188 + j * 0.078, -0.889, 0.084, 0.072, 4.296);
  sheet(shell, sign, 7.302, 2.543, -0.724, 3.962, 0.805, -PI / 2);
  // Inner hand rails, segmented reflective curbs, stop lamps
  for (let j = -4; j <= 3; j++) {
    const x = j * 2.85;
    if (j !== 1) {
      box(shell, dirt, x, 0.113, 5.599, 1.922, 0.223, 0.391, 0.034);
      for (let s of [-1, 1]) {
        box(shell, yellow, x + s * 0.771, 0.121, 5.589, 0.314, 0.226, 0.401);
        box(shell, cat, x + s * 0.771, 0.132, 5.378, 0.142, 0.061, 0.022);
      }
    }
  }
  const rooftop = group(root);
  for (let i = 0; i < 15; i++) {
    const a = (TAU * (i + 0.822)) / 15,
      r = 26 + (i % 3) * 9;
    const p = group(rooftop, r * cos(a), -11, r * sin(a));
    p.rotation.y = -PI / 2 - a;
    const sodium = i % 3 !== 0;
    cyl(p, iron, 0, 7, 0, 0.081, 16, 'y', 10, 0.207);
    pipe(
      p,
      zinc,
      [
        [0, 14.56, 0],
        [0, 15.244, 0],
        [-0.179, 15.897, 0],
        [-0.821, 16.189, 0],
        [-1.741, 16.201, 0],
      ],
      0.074,
      14,
    );
    box(p, trim, -1.94, 16.132, 0, 0.941, 0.167, 0.296);
    box(p, sodium ? gold : white, -1.96, 16.021, 0, 0.824, 0.044, 0.21);
    halo(p, -1.982, 15.99, -0.019, 5.224, 4.61, sodium ? 0xffa75b : 0xb5ddff, 0.34);
    halo(p, -1.982, 15.98, -0.019, 4.117, 0.657, sodium ? 0xffb459 : 0xc4e3ff, 0.32);
  }
  batch(shell);

  return { root, ground, shell };
}
