import { t } from './i18n.js';
import { weather, climates } from './weather.js';
import { makeGarage } from './garage.js';
import { makeRain, spraySparks, updateMist } from './effects.js';
import { resetHUD, renderHUD, showBadge } from './hud.js';
import {
  $,
  $$,
  C,
  D2R,
  EffectComposer,
  RenderPass,
  ShaderPass,
  T,
  TAU,
  UnrealBloomPass,
  V,
  V2,
  abs,
  atan,
  batch,
  box,
  clamp,
  cos,
  damp,
  dropGroup,
  ease,
  exp,
  floor,
  group,
  lerp,
  lit,
  max,
  mesh,
  min,
  mod,
  randomSeed,
  read,
  round,
  save,
  shader,
  sin,
  smooth,
  sqrt,
  uniforms,
} from './core.js';
import { cars, buildCar, applyFinish } from './cars.js';
import { prefs, config, tcModes, career, bank, recordTrip } from './career.js';
import { DT, pullOff, lanes, rightEdge, routeAt, tunnelAt, roadRot, roadVector } from './road.js';
import { isFuelLane } from './services.js';
import { surfMaps, toStation, makeSky, makeRoute, updateRoute } from './maps.js';
import {
  makeFlow,
  updateFleet,
  trafficTypes,
  populateTraffic,
  flashBeam,
  trafficStep,
  interactions,
} from './traffic.js';
import { audioMix } from './audio.js';
import { frontAngle } from './steering.js';
import { shiftGear, motionStep } from './physics.js';
import { updateInterior, makeInterior } from './cockpit.js';
import {
  viewing,
  overlay,
  entered,
  showVehicle,
  selectCar,
  refreshConditions,
  setPhoto,
  setupGarageUI,
  settingsChanged,
  openPanel,
  hidePanels,
  backPanel,
} from './ui.js';

const cameras = [
  'Chase Close',
  'Chase Far',
  'Cockpit POV',
  'Hood Cam',
  'Bumper Cam',
  'Fender / Wheel Cam',
  'Front / Reverse',
];
let mode = 'garage',
  elapsed = 0,
  raceTime = 0,
  last = 0,
  frame = 0,
  activeView = 0,
  lookBack = false,
  visibleView = 0;
let scene, cam, renderer, model, garage, world, reflector, composer, bloom, film, lights, sky, interior;
let viewportW = innerWidth,
  viewportH = innerHeight,
  ratio = 1;
/* ── RENDER ── */
let probes = {},
  pmrem,
  halfFloat,
  scaleFactor = 1;
function probe(studio) {
  const id = studio ? 'box' : 'open';
  const key = studio ? id : `road-${prefs.map}-${prefs.weather}-${prefs.quality}`;
  if (probes[id]?.texture.name === key) return probes[id].texture;
  const { daylight = 0, sunset = 0, twilight = 0, fog = 0, wet = 0, storm = 0 } = weather[prefs.weather];
  if (!pmrem) pmrem = new T.PMREMGenerator(renderer);
  const rig = new T.Scene(),
    rand = randomSeed(777);
  const dome = shader(
    `varying vec3 v;void main(){v=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    `varying vec3 v; uniform sampler2D clouds; uniform float bay,day,gold,blue,haze,rain,squall,coast;
 void main(){vec3 d=normalize(v);float y=d.y;
 vec3 c=mix(vec3(.028,.051,.09),vec3(.38,.5,.70),pow(1.-abs(y),3.4));
 c+=vec3(.09,.12,.18)*smoothstep(.55,1.,y);
 if(y<0.)c=mix(vec3(.038,.043,.05),vec3(.148,.168,.20),pow(1.+y,6.));
 if(y>.0)c+=vec3(.73,.82,1.)*pow(max(0.,dot(d,normalize(vec3(.61,.46,-.12)))),10.);
 if(bay<.5){
  float horizon=exp(-abs(y)*4.4);
  vec3 sky=mix(vec3(.014,.029,.069),vec3(.23,.33,.52),horizon);
  sky=mix(sky,vec3(.035,.036,.14)+vec3(.48,.23,.34)*horizon,blue);
  sky=mix(sky,vec3(.069,.098,.29)+vec3(1.6,.505,.13)*horizon,gold);
  sky=mix(sky,mix(vec3(.19,.46,1.06),vec3(1.5,1.89,2.12),horizon),day);
  sky=mix(sky,vec3(.18,.23,.31),.8*haze)*(1.-.32*squall);
  vec3 sun=normalize(vec3(mix(.17,-.43,coast),.079+day*.32,-1.));
  float mu=max(0.,dot(d,sun));
  sky+=(vec3(1.,.42,.13)*gold+vec3(1.,.94,.82)*day)*(2.3*pow(mu,23.)+26.*pow(mu,630.));
  vec2 uv=d.xz*.103/(max(y,0.)*1.65+.062);
  float cloud=smoothstep(.32,.68,texture2D(clouds,uv).r*.68+texture2D(clouds,uv*1.84).r*.32);
  sky=mix(sky,sky*vec3(.53,.61,.72)+vec3(.13,.16,.2)*(.4+day),cloud*(.51+.42*rain));
  sky+=vec3(.39,.16,.056)*exp(-abs(y)*19.)*(1.-day)*(1.-coast);
  vec3 ground=vec3(.028,.034,.041)*(.65+1.85*day)+sky*horizon*(.15+.42*rain);
  c=mix(ground,sky,smoothstep(-.065,.01,y));
 }
 gl_FragColor=vec4(c,1.);}`,
    { clouds: surfMaps().depth, bay: studio ? 1 : 0, day: daylight, gold: sunset, blue: twilight, haze: fog,
      rain: wet, squall: storm, coast: prefs.map === 2 ? 1 : 0 },
    { depthWrite: false },
  );
  const sphere = mesh(rig, new T.SphereGeometry(49, 28, 18), dome);
  sphere.renderOrder = -2;
  const ks = [lit(0x0a0f1a), lit(0x223141), lit(0x10171b), lit(0x43556a)];
  const neons = [lit(0xe0efff, 6), lit(0xa3d3ff, 2.2), lit(0xffbb73, 5), lit(0xff7127, 1.6)];
  if (!studio) {
    for (const light of neons) light.color.multiplyScalar(1 - 0.89 * daylight - 0.36 * sunset - 0.52 * fog);
    for (const wall of ks) wall.color.multiplyScalar(1 + 2.9 * daylight + 0.64 * sunset);
  }
  const count = studio || prefs.map === 0 ? 55 : 20;
  for (let j = 0; j < count; j++) {
    let a = (j / count) * TAU,
      d = 14 + rand() * 6,
      ww = 1.5 + rand() * 3,
      hh = 1.4 + rand() * 3.8;
    const g = group(rig, d * sin(a), 0.02, d * cos(a));
    g.rotation.y = a;
    box(g, ks[floor(rand() * ks.length)], 0, 0.45, 0, ww, hh, 0.12);
    for (let k = 0; k < 7; k++) {
      if (rand() < 0.67)
        box(
          g,
          neons[~~(rand() * 4)],
          (rand() - 0.5) * ww,
          rand() * hh * 0.51 + 0.11,
          -0.1,
          ww * 0.1 + rand() * 0.85,
          0.063 + rand() * 0.076,
          0.035,
        );
    }
  }
  if (studio) {
    // Actual geometry in an unclamped HDR environment, then roughness prefiltering.
    const cool = lit(0xe1efff, 3.55),
      strip = lit(0xfff9ed, 5.7);
    box(rig, lit(0x345477), 0, 7, 0, 18, 0.1, 24);
    for (let s of [-1, 1]) {
      box(rig, ks[0], s * 8, 2.26, 0, 0.32, 3, 12);
      box(rig, ks[1], s * 7.41, 1.07, 0, 0.32, 0.32, 14);
      for (let j of [-1, 1]) {
        box(rig, j === 1 ? cool : strip, s * 6, 3.275 + 0.29 * j, 0, 0.14, 0.149, 10.62);
        box(rig, ks[1], s * 3.21 + j * 0.816, 5.55, 0.15, 0.85, 0.07, 19);
      }
      box(rig, lit(0xa9cfff, 1.48), s * 6.1, 1.738, s * 1, 0.111, 1.21, 9.334);
      box(rig, cool, s * 3.931, 5.164, 0, 0.79, 0.03, 13.554);
      box(rig, strip, s * 4.491, 5.164, 0, 0.109, 0.03, 13.554);
      box(rig, ks[0], s * 1.65, 6.3, 0, 1.582, 0.09, 18);
      box(rig, neons[0], s * 1.35, 5.2, -0.352, 0.056, 0.053, 10.885);
      box(rig, lit(0xffffff, 1.94), 0, 2.076, s * 6.1, 5.533, 0.792, 0.074);
      box(rig, ks[1], 0, 1.315, s * 6.033, 15, 0.223, 0.073);
      for (let j = 0; j < 5; j++) box(rig, ks[2], s * 6.016, 1.879, -5 + j * 2.5, 0.12, 5.065, 0.109);
    }
    box(rig, neons[2], 5.8, 1.412, 0, 0.018, 0.088, 6.54);
    box(rig, cool, -1.11, 4.821, -4.166, 5.31, 0.15, 0.35);
    box(rig, ks[0], 0, -0.75, 0, 4, 0.1, 6);
    box(rig, lit(0x55657a), 0, -3, 0, 16, 0.1, 14);
  } else {
    for (let s of [-1, 1]) {
      box(rig, ks[2], s * 9, -0.221, 0, 0.25, 1.573, 32);
      for (let k = -2; k <= 2; k++) {
        box(rig, k % 2 === 0 ? neons[0] : neons[2], s * 5.52, 5.54, k * 11, 0.337, 0.133, 5.146);
        box(rig, neons[1], s * 8.11, 1.04, k * 11, 0.087, 0.059, 6.44);
      }
    }
  }
  sphere.removeFromParent();
  batch(rig);
  rig.add(sphere);
  // Keep only the current driving probe and the studio probe resident.
  const size = !studio && prefs.quality >= 2 ? 128 : 256;
  const rt = pmrem.fromScene(rig, studio ? 0.003 : 0.001 + 0.032 * fog, 0.1, 90, { size });
  rt.texture.name = key;
  probes[id]?.dispose();
  probes[id] = rt;
  dropGroup(rig);
  return rt.texture;
}
const filmShader = {
  uniforms: uniforms({
    tDiffuse: null,
    preceding: null,
    dissolve: 0,
    clock: 0,
    motion: 0,
    rain: 0,
    hit: 0,
    vig: 0.18,
    cockpit: 0,
    clearAngle: -0.1,
    aspect: 1,
    res: V2(1, 1),
    grain: 0.013,
    fx: 1,
  }),
  vertexShader: `varying vec2 tex;void main(){tex=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader: `uniform sampler2D tDiffuse,preceding; uniform float dissolve; varying vec2 tex;
 uniform float clock,motion,rain,hit,vig,cockpit,clearAngle,aspect,grain,fx;
 uniform vec2 res;
 float hash(vec2 p){vec3 p3=fract(p.xyx*vec3(.1031,.1030,.0973));p3+=dot(p3,p3.yzx+33.33);return fract((p3.x+p3.y)*p3.z);}
 vec3 lensWater(vec2 p,float size,float t){
   vec2 grid=vec2(size,size*.82);vec2 uv=p*grid;
   uv.y+=t;vec2 id=floor(uv);float r=hash(id);
   if(r<.39)return vec3(0.);
   vec2 q=fract(uv)-.5;
   float life=sin(clock*(.41+r)+r*122.1);
   q-=vec2(hash(id+65.1)-.5,life)*vec2(.61,.26);
   float radius=.033+.121*hash(id-2.9);q.x+=sin(q.y*15.+r*70.)*.009;
   vec2 st=q/vec2(radius,radius*(1.15+r*.34));
   float d=length(st);
   float drop=(1.-smoothstep(.65,1.2,d))*smoothstep(-.96,-.34,life);
   float trail=(1.-smoothstep(.01,.033,abs(q.x)))*(1.-smoothstep(.08,.36,q.y))*smoothstep(.033,.12,q.y);
   return vec3(st*drop+vec2(q.x*18.*trail,0.),drop*.14+trail*.06);
 }
 vec3 tap(vec2 p){return texture2D(tDiffuse,p).rgb;}
 void main(){
  vec2 p=tex,off=p-.5;
  float edge=smoothstep(.16,.667,length(off));
  float wet=rain;
  if(abs(cockpit)>.5){
    wet*=smoothstep(.325,.54,p.y)*(1.-smoothstep(.866,.994,p.y))*(1.-smoothstep(.4,.51,abs(off.x)));
    vec2 windshield=vec2(.5+off.x*cockpit,p.y);
    for(int i=0;i<2;i++){
      vec2 hinge=vec2(.428+.39*float(i),.34);
      vec2 r=(windshield-hinge)*vec2(aspect,1.);float a=atan(r.y,-r.x);
      float swept=(1.-smoothstep(.62,.664,length(r)))*smoothstep(.036,.155,length(r))*step(.045,a)*step(a,2.02);
      wet*=1.-swept*(1.-smoothstep(clearAngle-.24,clearAngle+.065,a)*.36);
    }
  }
  vec3 bead=vec3(0.);
  if(wet>.001){
   vec2 q=vec2(p.x*aspect,p.y);bead=lensWater(q,14.2,clock*.146)+lensWater(q+9.21,30.2,clock*.068)*.67;
   if(fx>.5)bead+=lensWater(q-11.14,51.,clock*.13)*.44;
   p+=bead.xy*.013*wet;
  }
  vec3 col=tap(p);
  float speed=motion*edge;
  if(speed>.0001){
   vec2 s=off*speed*.0076;
   col=(col*2.+tap(p+s)+tap(p+2.*s)+tap(p+3.*s)+tap(p-s)+tap(p-2.*s)+tap(p-3.*s))*.125;
  }
  if(hit>0.){
   vec2 v=off*.008*hit;
   col.r=tap(p+v).r;col.b=tap(p-v).b;
  }
  if(fx>.5){
   vec2 dx=vec2(3.7/res.x,.31/res.y);
   vec3 glare=tap(p+dx)+tap(p-dx);
   col+=min(max(glare-vec3(1.95),vec3(0.)),vec3(3.))*vec3(.016,.012,.010);
  }
  col+=bead.z*wet*(.026+max(0.,-bead.y)*.48);
  if(dissolve>.0001){
   vec2 lastUV=tex-off*(1.-dissolve)*.046;
   vec2 stepUV=(1.-dissolve)*off*.013;
   vec3 previous=texture2D(preceding,lastUV).rgb;
   previous+=texture2D(preceding,lastUV+stepUV).rgb+texture2D(preceding,lastUV-stepUV).rgb;
   col=mix(col,previous/3.,dissolve);
  }
  col*=1.-vig*dot(off,off)*2.;
  gl_FragColor=vec4(col,1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  gl_FragColor.rgb+=vec3((hash(gl_FragCoord.xy+fract(clock)*45.)-.5)*grain);
 }`,
};
function initRenderer() {
  const canvas = $('gl');
  renderer = new T.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: false,
    powerPreference: 'high-performance',
    stencil: false,
  });
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.outputColorSpace = T.SRGBColorSpace;
  renderer.info.autoReset = false;
  const gl = renderer.getContext(),
    info = gl.getExtension('WEBGL_debug_renderer_info');
  slowMachine = !!(
    info &&
    /SwiftShader|llvmpipe|Software Rasterizer|Software Adapter/i.test(gl.getParameter(info.UNMASKED_RENDERER_WEBGL))
  );
  if (slowMachine && read('settings.v2', {}).quality === undefined) prefs.quality = 3;
  halfFloat =
    renderer.extensions.has('EXT_color_buffer_float') || renderer.extensions.has('EXT_color_buffer_half_float');
  scene = new T.Scene();
  scene.background = C(0x37414c);
  scene.environment = probe(true);
  cam = new T.PerspectiveCamera(31, 1, 0.035, 2700);
  const target = new T.WebGLRenderTarget(1, 1, { type: halfFloat ? T.HalfFloatType : T.UnsignedByteType, samples: 0 });
  composer = new EffectComposer(renderer, target);
  composer.addPass(new RenderPass(scene, cam));
  bloom = new UnrealBloomPass(V2(256, 128), 0.31, 0.33, 1.34);
  const bloomResize = bloom.setSize.bind(bloom);
  bloom.setSize = (w, h) => {
    const f = prefs.quality === 0 ? 0.74 : prefs.quality === 1 ? 0.54 : 0.36;
    bloomResize(max(96, (w * f) | 0), max(60, (h * f) | 0));
  };
  composer.addPass(bloom);
  film = new ShaderPass(filmShader);
  composer.addPass(film);
  const hemi = new T.HemisphereLight(0xe8f3ff, 0x5d636b, 0.83);
  const key = new T.DirectionalLight(0xe3f0ff, 1.46),
    rim = new T.DirectionalLight(0xaccfff, 1.31);
  key.position.set(-6, 8, -3);
  rim.position.set(2, 6, 5);
  scene.add(hemi, key, key.target, rim);
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate = false;
  Object.assign(key.shadow.camera, { left: -16, right: 16, top: 16, bottom: -16, near: 0.3, far: 65 });
  key.shadow.camera.updateProjectionMatrix();
  key.shadow.bias = -0.00024;
  key.shadow.normalBias = 0.023;
  lights = { hemi, key, rim };
  reflector = createMirror();
  resize();
}
function resize() {
  viewportW = innerWidth;
  viewportH = max(1, innerHeight);
  const studio = mode === 'garage',
    q = prefs.quality;
  const cap = studio ? [2, 1.5, 1.12, 0.88][q] : [2, 1.35, 1, 0.82][q];
  const budget = studio ? [3900000, 2400000, 1600000, 1100000][q] : [3300000, 1920000, 1380000, 970000][q];
  const limit = slowMachine && prefs.dynamic ? min(budget, studio ? 810000 : 520000) : budget;
  ratio =
    min(devicePixelRatio * [1.16, 1, 1, 0.84][q], cap, sqrt(limit / (viewportW * viewportH))) * (studio ? 1 : scaleFactor);
  const w = max(20, round(viewportW * ratio)),
    h = max(20, round(viewportH * ratio));
  renderer.setSize(w, h, false);
  renderer.setScissorTest(false);
  renderer.setViewport(0, 0, w, h);
  cam.aspect = viewportW / viewportH;
  cam.updateProjectionMatrix();
  const aa = halfFloat && q < 2 ? (studio ? 4 : q === 0 ? 4 : 2) : 0;
  for (const t of [composer.renderTarget1, composer.renderTarget2]) {
    if (t.samples !== aa) {
      t.dispose();
      t.samples = aa;
    }
  }
  composer.setSize(w, h);
  const rp = studio ? [0.79, 0.6, 0.51, 0.46][q] : [0.56, 0.395, 0.32, 0.26][q];
  reflector.target.setSize(max(64, round(w * rp)), max(48, round(h * rp)));
  const size = studio ? 0 : [2048, 1024, 512, 0][q];
  const shadow = lights.key.shadow;
  renderer.shadowMap.enabled = lights.key.castShadow = size > 0;
  if (shadow.mapSize.x !== size) {
    shadow.map?.dispose();
    shadow.map = null;
    shadow.mapSize.set(size, size);
  }
  bloom.enabled = halfFloat && q < 3;
  bloom.strength = studio ? 0.144 : 0.27;
  bloom.threshold = studio ? 2.25 : 1.14;
  film.uniforms.res.value.set(w, h);
  film.uniforms.aspect.value = cam.aspect;
  film.uniforms.fx.value = q >= 2 ? 0 : 1;
}
function createMirror() {
  const target = new T.WebGLRenderTarget(256, 128, {
    generateMipmaps: true,
    minFilter: T.LinearMipmapLinearFilter,
    type: halfFloat ? T.HalfFloatType : T.UnsignedByteType,
  });
  const camera = new T.PerspectiveCamera(),
    matrix = new T.Matrix4(),
    plane = new T.Plane(),
    v = V(),
    d = V(),
    up = V();
  const reflect = (origin, normal, hide) => {
    cam.updateMatrixWorld();
    plane.setFromNormalAndCoplanarPoint(normal, origin);
    const height = plane.distanceToPoint(cam.position);
    if (height < 0.018) return;
    camera.copy(cam);
    camera.position.copy(cam.position).addScaledVector(normal, -2 * height);
    cam.getWorldDirection(d);
    d.reflect(normal);
    up.set(0, 1, 0).applyQuaternion(cam.quaternion).reflect(normal).negate();
    camera.up.copy(up);
    camera.lookAt(v.copy(camera.position).add(d));
    camera.updateMatrixWorld();
    matrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    const prev = renderer.getRenderTarget();
    for (let a of hide)
      if (a) {
        a.userData.refVisible = a.visible;
        a.visible = false;
      }
    renderer.setRenderTarget(target);
    renderer.render(scene, camera);
    renderer.setRenderTarget(prev);
    for (let a of hide) if (a) a.visible = a.userData.refVisible;
  };
  return { target, camera, matrix, reflect };
}
function changeModel() {
  if (model) dropGroup(model.root);
  const c = config();
  model = buildCar(c, prefs);
  for (const part of [model.shell, model.unsprung]) part.traverse((o) => {
    if (o.isMesh && !o.material.transparent) o.castShadow = o.receiveShadow = true;
  });
  const lamps = (model.reverseLights = new T.Group());
  const lens = c.van ? new T.BoxGeometry(0.095, 0.048, 0.014) : new T.BoxGeometry(0.16, 0.055, 0.036);
  const white = new T.MeshBasicMaterial({ color: 0xf4fbff, toneMapped: false });
  for (const side of [-1, 1]) {
    const lamp = new T.Mesh(lens, white);
    if (c.van) lamp.position.set(side * 0.847, 0.946, 2.487);
    else if (c.electric) lamp.position.set(side * 0.599, 0.825, model.G.Z(model.G.l, 0.599, 0.825) + 0.014);
    else lamp.position.set(side * c.W * 0.29, c.H * 0.43, model.G.back + 0.01);
    lamps.add(lamp);
  }
  lamps.visible = false;
  model.tail.add(lamps);
  scene.add(model.root);
  model.shafts.visible = false;
  model.signals(false, false, false, 0, 0, 1, 0, true);
}

/* ── PHYSICS ── */
// Coordinates in metres, seconds and radians. Longitudinal station s increases towards -Z.
// A tangent frame follows the ribbon. x and psi remain continuous across all four lanes.
let car,
  run,
  flow = [],
  roadGrip = 1,
  wetness = 1,
  storm = 0,
  dusk = 0,
  underground = 0;
let aiRand = randomSeed(899),
  simTicks = 0,
  impactTime = 0;
const held = new Set(),
  keyOn = (...a) => a.some((k) => held.has(k));
const formatScore = (n) => Math.floor(n).toLocaleString('en-US');
const controls = { gas: 0, brake: 0, steer: 0, ebrake: 0 };
function readInput() {
  controls.gas = keyOn('KeyW', 'ArrowUp') || prefs.auto ? 1 : 0;
  controls.brake = keyOn('KeyS', 'ArrowDown') ? 1 : 0;
  controls.steer = Number(keyOn('KeyD', 'ArrowRight')) - Number(keyOn('KeyA', 'ArrowLeft'));
  controls.ebrake = +keyOn('Space');
}
function clearInput() {
  held.clear();
  lookBack = false;
  Object.assign(controls, { gas: 0, brake: 0, steer: 0, ebrake: 0 });
  if (typeof document !== 'undefined') $$('.down').forEach((o) => o.classList.remove('down'));
}
function syncWeather(h = 1, instant = false) {
  const k = instant ? 1 : 1 - exp(-h * 2.26);
  const w = weather[prefs.weather];
  wetness = lerp(wetness, w.wet ?? 0, k);
  dusk = lerp(dusk, w.sunset ?? 0, k);
  storm = lerp(storm, w.storm ?? 0, k);
  roadGrip = 1 - 0.145 * wetness - 0.087 * storm;
}
function resetDynamics() {
  const c = config();
  raceTime = 0;
  simTicks = 0;
  impactTime = 0;
  underground = 0;
  syncWeather(1, true);
  aiRand = randomSeed(8865 + prefs.density * 121 + prefs.car * 26);
  car = {
    integrity: 100,
    s: 0,
    x: lanes[2],
    u: 25.65,
    v: 0,
    psi: 0,
    dir: 1,
    yaw: 0,
    dx: 0,
    ds: 25.65,
    throttle: 0,
    brake: 0,
    hand: 0,
    wheel: 0,
    delta: 0,
    spin: 0,
    rpm: 3100,
    gear: c.electric ? 0 : c.van ? 3 : 2,
    shift: 0,
    shiftTime: 0,
    lastShift: -2,
    spool: c.electric ? 0 : 0.063,
    cut: 0,
    boost: 0,
    overrun: 0,
    af: 0,
    ar: 0,
    ax: 0,
    ay: 0,
    slip: 0,
    driveSlip: 0,
    tc: false,
    abs: false,
    roll: 0,
    pitch: 0,
    heave: 0,
    rv: 0,
    pv: 0,
    hv: 0,
    heat: 0,
    draft: 0,
    blink: false,
    hi: 0,
    beamUntil: 0,
    flame: 0,
    kick: 0,
    shock: 0,
    bumpDir: 0,
    bumpAt: -50,
    wiper: 0,
    lit: false,
    path: routeAt(0),
  };
  car.rpm = (car.u * c.fd * c.gears[car.gear] * 60) / (TAU * c.r);
  car.yaw = car.path.curve * car.u;
  run = {
    id: Date.now() + '-' + aiRand.state(),
    score: 0,
    top: car.u * 3.6,
    dist: 0,
    mult: 1,
    maxCombo: 1,
    chain: 0,
    passes: 0,
    lastSide: 0,
    lastPass: -1,
    recent: [],
    event: '',
    until: 0,
  };
  populateTraffic();
}

function wreck() {
  bank(run);
  save('best', max(read('best', 0), floor(run.score)));
  save('run', null);
  mode = 'impact';
  impactTime = 0;
  emptyHands();
}

function checkBay() {
  const bay = pullOff(car.s);
  if (car.x <= 10.5 || run.lastStop === bay.id) return;
  const gas = bay.type === 'gas';
  if (!bay.active || (gas && !isFuelLane(car.x, bay.offset))) {
    if (bay.offset * car.dir < -50 && run.sign !== bay.id) {
      run.sign = bay.id;
      showBadge(t(gas ? 'Fuel • repair & bank' : 'Parking • bank cash') + '   /   ' + t('Below 43 km/h'), 3);
    }
    return;
  }
  if (car.u >= 12) {
    if (run.slowSign !== bay.id) {
      run.slowSign = bay.id;
      showBadge('Slow below 43 km/h to bank', 2);
    }
    return;
  }
  run.lastStop = bay.id;
  bank(run);
  if (gas) car.integrity = 100;
  showBadge(gas ? 'REPAIRED & CASH BANKED!' : 'Cash banked  ·  C to switch camera', 3);
  remember();
}
const fromPoint = V(), toPoint = V(), tripPath = {};
function stepSimulation(h = DT) {
  simTicks++;
  raceTime += h;
  if (mode === 'impact') {
    car.s += (car.gear < 0 ? -car.u : car.u) * cos(car.psi) * h * 0.23;
    car.psi += car.yaw * h * 0.454;
    car.yaw *= 0.956;
    car.u *= 0.966;
    car.rpm = damp(car.rpm, config().idle, 9, h);
    car.shock = max(0, car.shock - 1.25 * h);
    car.pitch = -0.07 * sin(17 * impactTime) * exp(-3.5 * impactTime);
    car.roll = car.bumpDir * 0.139 * sin(14 * impactTime) * exp(-5 * impactTime);
    impactTime += h;
    if (impactTime >= 0.66) {
      mode = 'results';
      openPanel('results');
    }
    return;
  }
  if (mode !== 'drive') return;
  underground = tunnelAt(car.s);
  syncWeather(h);
  // Sample the unwrapped road in world metres, before collision corrections.
  const startX = car.x;
  motionStep(h, roadGrip, underground);
  roadVector(car.path, startX, 0, fromPoint);
  roadVector(routeAt(car.s, tripPath), car.x, 0, toPoint);
  run.dist += fromPoint.distanceTo(toPoint);
  trafficStep(h);
  interactions(h);
  if (mode === 'drive') checkBay();
}

function updateBay(dt) {
  const a = viewing;
  const portrait = viewportW / viewportH <= 1.2;
  if (!a.drag) a.idle += dt;
  const auto =
    slowMachine || matchMedia('(prefers-reduced-motion: reduce)').matches
      ? 0
      : 0.0805 * sin(a.idle * 0.221) * ease(0.2, 1.35, a.idle);
  a.angle = damp(a.angle, a.target + auto, 14, dt);
  a.height = damp(a.height, a.yAim, 15, dt);
  a.zoom = damp(a.zoom, a.zAim, 14, dt);
  const aspect = viewportW / viewportH;
  let shiftX = portrait ? 0.039 : 0.155,
    shiftY = portrait ? 0.089 : 0.052;
  let room = portrait ? 5.58 / aspect : max(3.97, 7.63 / aspect);
  if (a.photo) {
    shiftX = 0.044;
    shiftY = 0.01;
    room = max(3.21, 5.64 / aspect);
  }
  const dist = 8.045;
  cam.near = 0.035;
  cam.fov = (2 * atan((room * a.zoom * 0.5) / dist)) / D2R;
  cam.position.set(dist * sin(a.angle), a.height, -dist * cos(a.angle));
  cam.setViewOffset(viewportW, viewportH, -viewportW * shiftX, viewportH * shiftY, viewportW, viewportH);
  cam.lookAt(0, 0.706, 0);
  cam.updateProjectionMatrix();
  const dims = garage.ground.material.uniforms;
  dims.lamp.value = [3, 4].includes(prefs.car) ? 1 : 0;
  dims.dims.value.set(config().wb * 0.5, config().W * 0.5, config().L * 0.5);
  film.uniforms.clock.value = elapsed;
  sky.mat.uniforms.time.value = elapsed;
  reflector.reflect(V(), V(0, 1, 0), [garage.ground, model.shadow]);
}
/* ── RACE ── */
let transitionFrame;
function rememberView() {
  // The last linear HDR image is still in the write buffer after the film pass.
  // Copy once when moving between two mounts separated by the chassis.
  const target = composer.writeBuffer,
    k = min(1, 1024 / target.width, 640 / target.height);
  if (!transitionFrame)
    transitionFrame = new T.WebGLRenderTarget(4, 4, { type: target.texture.type, depthBuffer: false });
  transitionFrame.setSize(round(target.width * k), round(target.height * k));
  const before = renderer.getRenderTarget();
  composer.copyPass.render(renderer, transitionFrame, target);
  renderer.setRenderTarget(before);
  film.uniforms.preceding.value = transitionFrame.texture;
}
const rig = {
  track: false,
  fade: false,
  start: V(),
  end: V(),
  f0: 0,
  yaw: 0,
  dyaw: 0,
  pitch: 0,
  side: 0,
  roll: 0,
  fov: 56,
  view: -1,
  blend: 1,
  origin: V(),
  aim: V(),
  fix: V(),
  up: V(),
  target: V(),
  wasBehind: false,
  fenderSide: -1,
};
function switchCamera(k) {
  if (mode !== 'drive') return;
  activeView = mod(k, 7);
  showBadge(activeView + 1 + ' / 7   ·   ' + t(cameras[activeView]), 1.72);
}
function moveModel() {
  const f = routeAt(toStation(car.s)),
    p = car,
    body = model.body;
  roadVector(f, p.x, 0, model.root.position);
  roadRot(f, model.root.rotation, p.psi);
  body.position.y = p.heave;
  body.rotation.set(p.pitch, 0, p.roll, 'YXZ');
  model.root.updateMatrixWorld(true);
  for (let a of model.wheels) {
    a.spin.rotation.z = -p.spin * a.s;
    a.hub.rotation.y = a.front ? -frontAngle(p.delta, config().wb, a.hub.position.x) : 0;
    a.hub.position.y = config().r + 0.0015 * ease(6, 31, p.u) * sin((p.s + (a.front ? 2 : 0)) * 3.52);
  }
  model.reverseLights.visible = p.gear < 0;
  model.signals(p.brake > 0.096 || p.hand > 0.36, p.blink, p.hi, p.heat, p.flame / 0.143, wetness, raceTime);
  const fwd = new T.Vector3(0, 0, -1).applyEuler(model.root.rotation);
  world.R.forward.value.copy(fwd);
}
const cameraRoad = {};
function changeView(dt, snap = false) {
  const r = rig,
    p = car,
    v = lookBack ? 7 : Number.isInteger(activeView) && activeView >= 0 && activeView < cameras.length ? activeView : 0;
  const fresh = r.view !== v,
    ext = v <= 1,
    carried = v === 2;
  if (fresh) {
    const old = r.view,
      cut =
        old < 0 || snap || v === 7 || old === 7 || (v >= 2 && v <= 4) || (old >= 2 && old <= 4) || dt > 0.109 || matchMedia('(prefers-reduced-motion: reduce)').matches;
    r.blend = cut ? 1 : 0;
    r.track = !cut && old <= 1 && v <= 1;
    r.fade = !cut && !r.track;
    if (r.fade) rememberView();
    if (r.track) {
      r.start.copy(r.fix);
      r.end.copy(r.target);
      r.f0 = r.fov;
    }
    r.view = v;
    r.side = 0;
    r.roll = 0;
    r.yaw = 0;
    r.pitch = 0;
    r.dyaw = 0;
  }
  visibleView = v;
  if (snap) {
    r.blend = 1;
    r.fade = r.track = false;
  }
  r.blend = clamp(r.blend + dt * (r.track ? 2.88 : 5.542));
  film.uniforms.dissolve.value = r.fade ? 1 - smooth(r.blend) : 0;
  const pan = 1 - smooth(r.blend);

  const sideSpeed = p.dx * cos(p.psi);
  const inertia = clamp((p.yaw - p.path.curve * p.ds) * -0.192 - sideSpeed * 0.0041, -0.172, 0.172);
  if (snap) r.yaw = inertia;
  const ds = min(dt, 0.041);
  r.dyaw += (129 * (inertia - r.yaw) - 17 * r.dyaw) * ds;
  r.yaw += ds * r.dyaw;
  r.pitch = damp(r.pitch, p.pitch, 7, dt);
  r.roll = damp(r.roll, p.roll, 7, dt);
  r.side = damp(r.side, clamp(-0.078 * sideSpeed, -0.54, 0.54), 6.1, dt);
  const speed = ease(22, 98, p.u),
    van = config().van,
    hp = config().H,
    ln = config().L * 0.5;
  const shake = prefs.shake * (p.kick * 0.043 + 0.00226 * speed);
  const xShake = shake * sin(raceTime * 71.24),
    yShake = shake * sin(raceTime * 104.31);
  const pos = r.origin,
    aim = r.aim;
  let roll = 0,
    fov = 56;
  switch (v) {
    case 0:
    case 1: {
      const far = v === 1;
      const distance = (far ? 8.472 : 6.028) + (van ? 0.8 : 0);
      const z = distance + pan * 0.767 + 0.191 * speed - 0.171 * max(0, -p.ax * 0.09);
      pos.set(r.side - z * sin(r.yaw), far ? 3.324 : 1.91 + speed * 0.087, z * cos(r.yaw));
      aim.set(r.side * 0.42 + sin(r.yaw) * 4.632, far ? 0.69 : 1.052 + r.pitch * 1.722, -(far ? 8.425 : 5.457));
      if (van) {
        pos.y += 0.86;
        aim.y += 0.44;
      }
      fov = (far ? 60.4 : 54.1) + speed * 7.42;
      roll = r.roll * 0.567;
      break;
    }
    case 2:
      pos.set(-0.405 * model.seating.scale.x + r.side * 0.045, (van ? 1.53 : hp - 0.249) + p.heave * 0.67, van ? -1.12 : -0.063);
      aim.set(-0.28 * model.seating.scale.x, hp - 1.256 + r.pitch * 6.43, -17.84);
      roll = r.roll * 0.748;
      fov = 63.5;
      break;
    case 3:
      pos.set(0, (van ? 1.35 : model.G.top(-1.18) + 0.32 + abs(p.pitch) * 1.2) + p.heave, van ? -2.02 : -1.18);
      aim.set(0, 0.268 + r.pitch * 9.34, -13.7);
      roll = r.roll;
      fov = 61.69 + speed * 5;
      break;
    case 4:
      pos.set(0, 0.336 + p.heave, -ln - 0.15);
      aim.set(0, 0.436 + p.pitch * 5.02, -15.6);
      roll = r.roll * 0.477;
      fov = 69.7 + speed * 5;
      break;
    case 5: {
      // Switch shoulders before the wall can squeeze the lens into the wheel.
      const lateral = p.x * p.dir;
      if (fresh || lateral > -5.6) r.fenderSide = -1;
      if (lateral < -6.2) r.fenderSide = 1;
      const side = r.fenderSide;
      pos.set(side * (config().W * 0.5 + 0.61), 0.51 + p.heave, model.G.back + 0.785);
      aim.set(side * (config().W * 0.5 + 0.82), 0.47 + p.pitch * 0.35, model.G.front + 0.227);
      roll = 0.052 * side + r.roll * 0.826;
      fov = 76.2 + speed * 4.7;
      break;
    }
    case 6:
      pos.set(r.side + 4.911 * sin(r.yaw), 1.096 + speed * 0.238, -(6.68 + pan * 1.22));
      aim.set(0.042, 0.719, -0.292);
      roll = -r.roll * 0.62;
      fov = 48.5 + speed * 4.6;
      break;
    case 7:
      pos.set(0, hp - 0.125, ln + 0.374);
      aim.set(0, 0.967, 15.27);
      roll = -r.roll * 0.48;
      fov = 63.2;
      break;
  }
  const aspect = cam.aspect,
    portrait = aspect < 1;
  if (portrait) {
    if (ext || v === 6) pos.z *= 1 + 0.39 * (1 - aspect);
    fov += min(29, 27 * (1 - aspect));
  }
  const entrance = r.track ? 0 : pan * (ext ? 1 : 0.2);
  pos.x += xShake + (v === 5 ? r.fenderSide : 1) * 0.22 * entrance;
  pos.y += yShake + entrance * 0.116;
  pos.z += 0.1 * entrance;
  if (r.track && pan > 0.001) {
    pos.lerp(r.start, pan);
    aim.lerp(r.end, pan);
    fov = lerp(fov, r.f0, pan);
  }
  r.fix.copy(pos);
  r.target.copy(aim);
  // Wheels on the far side of the car are occluded by the chassis. Keep
  // contact silhouettes but skip their drilled rotors and individual spokes.
  const x = pos.x;
  for (const a of model.wheels) {
    const detail = (v === 5 && a.s === r.fenderSide) || (v === 6 && a.front && abs(p.delta) > 0.03) || x * a.s > 0.687;
    a.copy.visible = detail;
    a.tire.visible = !detail;
  }
  model.nose.visible = v > 3;
  model.tail.visible = v < 2 || v === 5;
  model.wing.visible = v !== 3;
  model.unsprung.visible = v !== 3;
  for (let light of model.rears) light.visible = v < 2 || v === 5;
  model.root.localToWorld(pos);
  model.root.localToWorld(aim);
  // A trailing camera can swing through the rail while the car is still in lane.
  if ((ext || v >= 5) && Number.isFinite(pos.z)) {
    const road = routeAt(-pos.z, cameraRoad);
    const offset = (pos.x - road.x) * road.cos;
    const safe = clamp(offset, -8.02, rightEdge(-pos.z) - 0.34);
    pos.x += (safe - offset) / road.cos;
  }
  if (!Number.isFinite(pos.lengthSq() + aim.lengthSq()) || pos.distanceToSquared(aim) < 1e-6) {
    aim.copy(model.root.position);
    if (!Number.isFinite(aim.lengthSq())) aim.set(0, 0, 0);
    pos.set(aim.x, aim.y + 3, aim.z + 7);
    roll = 0;
  }
  cam.position.copy(pos);
  cam.up.set(0, 1, 0).applyQuaternion(model.root.quaternion);
  if (!Number.isFinite(cam.up.lengthSq())) cam.up.set(0, 1, 0);
  cam.lookAt(aim);
  const tilt = roll + 0.125 * xShake;
  if (Number.isFinite(tilt)) cam.rotateZ(tilt);
  r.fov = snap || v === 7 || r.wasBehind || (fresh && carried) ? fov : damp(r.fov, fov, 15, dt);
  r.wasBehind = v === 7;
  cam.near = 0.08;
  cam.fov = r.fov + pan * 1.62;
  if (!Number.isFinite(cam.fov)) cam.fov = r.fov = 65;
  cam.updateProjectionMatrix();
  cam.updateMatrixWorld();
  // Interior uses its own camera-space dash. Never look through exterior glazing.
  const outside = ext || v === 5 || v === 6;
  model.root.visible = outside || v === 3;
  model.hood.visible = v === 3;
  model.shell.visible = model.cabin.visible = model.windows.visible = model.eye.visible = outside;
  model.seating.visible = outside;
  for (let g of model.glows) g.visible = v === 6;
  if (interior) interior.root.visible = carried;
}

// Preserve the dynamic world, including upcoming lane changes and the PRNG state,
// at suspension. No time passes in the simulation while the page is away.
let bestRun = read('best', 0);
export function refreshProfile() {
  bestRun = read('best', 0);
  syncWeather(1, true);
  changeModel();
  resetResolution();
  audioMix.volume();
}
let savingAt = 0,
  accum = 0,
  transition = false,
  needScene = true;
let clockLast = 0,
  clockBudget = 0,
  adaptiveCount = 0,
  adaptiveTime = 0,
  slowMachine = false;
const drivenKeys = [
  'ArrowUp',
  'ArrowDown',
  'ArrowLeft',
  'ArrowRight',
  'KeyW',
  'KeyS',
  'KeyA',
  'KeyD',
  'Space',
  'KeyF',
  'KeyV',
];
const pointers = new Map(),
  keyboard = new Set();
function emptyHands() {
  keyboard.clear();
  pointers.clear();
  clearInput();
}
function remember() {
  if (!run || (mode !== 'pause' && mode !== 'drive')) return;
  recordTrip(run);
  savingAt = raceTime + 2.5;
  const best = floor(run.score);
  if (best > bestRun) {
    save('best', best);
    bestRun = best;
  }
  const state = {
    version: 3,
    carID: prefs.car,
    car,
    run,
    raceTime,
    simTicks,
    activeView,
    seed: aiRand.state(),
    storm,
    dusk,
    wetness,
    elapsed,
    traffic: flow.map(({ type, path, ...x }) => x),
  };
  save('run', state);
}
function readRun() {
  const a = read('run', null);
  if (!a || a.version !== 3 || !career.owned[a.carID] || !a.run || !a.car) return null;
  if (
    !cars[a.carID] ||
    !Number.isFinite(a.car.s + a.car.u + a.car.x + a.simTicks + a.raceTime + a.activeView + a.run.score) ||
    !Array.isArray(a.traffic)
  )
    return null;
  if (a.traffic.length > 100 || a.traffic.some((b) => !b || !trafficTypes[b.kind] || !Number.isFinite(b.s + b.u + b.x)))
    return null;
  return a;
}
function continueRun(a) {
  car = a.car;
  car.dir = cos(car.psi) < 0 ? -1 : 1;
  run = a.run;
  raceTime = a.raceTime;
  elapsed = a.elapsed;
  simTicks = a.simTicks;
  activeView = a.activeView;
  aiRand = randomSeed(a.seed);
  wetness = a.wetness;
  storm = a.storm;
  dusk = a.dusk;
  underground = tunnelAt(car.s);
  syncWeather(0);
  flow = a.traffic.map((b) => ({ ...b, type: trafficTypes[b.kind], path: routeAt(b.s), gap: b.gap ?? Infinity }));
  routeAt(car.s, car.path);
  car.hi = false;
  car.beamUntil = 0;
  impactTime = 0;
}
function drawScene(dt = 0, first = false) {
  frame++;
  renderer.info.reset();
  model.seating.scale.x = prefs.driverSide ? -1 : 1;
  if (mode === 'garage') updateBay(dt);
  else {
    scene.environment = probe(false);
    moveModel();
    changeView(dt, first);
    // The camera looks down its local -Z axis, including during view transitions.
    const reverseView = cam.matrixWorld.elements[10] < 0;
    updateRoute(dt, reverseView);
    const { daylight = 0, fog = 0, twilight = 0 } = weather[prefs.weather];
    renderer.toneMappingExposure = 1.065 - 0.18 * dusk - 0.23 * daylight + 0.06 * twilight + 0.05 * underground;
    bloom.threshold = 1.68 + 1.32 * daylight + 0.68 * dusk;
    bloom.strength = [0.24, 0.21, 0.17, 0][prefs.quality] + 0.04 * fog + 0.03 * wetness - 0.06 * daylight;
    model.shafts.visible = prefs.quality < 3 && !daylight;
    model.scatter.uniforms.power.value = (car.hi ? 0.12 : 0.049) * (1 + fog * 2.4 + wetness * 0.85);
    updateFleet(reverseView);
    updateMist(dt);
    updateInterior(dt);
    if (wetness > 0.014) {
      const omit = world.surfaces.concat(world.fx, interior.root, model.shadow);
      if (prefs.quality !== 0) {
        omit.push(model.body, model.unsprung);
        model.cast.position.copy(model.body.position);
        model.cast.rotation.copy(model.body.rotation);
        model.cast.visible = true;
        for (let j = 3; j < world.active.length; j++) omit.push(world.active[j].root);
      }
      reflector.reflect(model.root.position, V(0, 1, 0).applyEuler(model.root.rotation), omit);
      model.cast.visible = false;
    }
    renderHUD(dt);
  }
  // Only the main camera refreshes shadows, never the wet-road or rear-view passes.
  renderer.setScissorTest(false);
  renderer.setViewport(0, 0, renderer.domElement.width, renderer.domElement.height);
  renderer.shadowMap.needsUpdate = renderer.shadowMap.enabled;
  composer.render(dt);
  needScene = false;
}
function resetTime() {
  clockLast = 0;
  last = 0;
  accum = 0;
  clockBudget = 0;
  adaptiveCount = 0;
  adaptiveTime = 0;
}
function startRun(restart = false, saved = null) {
  if (transition) return;
  if (!career.owned[prefs.car]) {
    openPanel('shop');
    return;
  }
  const fromBay = mode === 'garage';
  transition = true;
  emptyHands();
  hidePanels();
  if (!saved) audioMix.unlock();
  if (!fromBay) {
    bank(run);
    save('best', max(read('best', 0), floor(run.score)));
  }
  if (!saved) save('run', null);
  const load = () => {
    mode = 'drive';
    activeView = fromBay ? 0 : activeView;
    if (saved) continueRun(saved);
    else resetDynamics();
    rig.view = -1;
    resetHUD();
    savingAt = raceTime + 1;
    frame = 0;
    garage.root.visible = false;
    scene.fog = new T.FogExp2(0x344659, 0.004);
    if (!world) {
      world = makeRoute();
      makeFlow();
      makeRain();
      interior = makeInterior();
    }
    world.root.visible = true;
    world.debris.length = 0;
    world.lightning = 0;
    world.lightningAt = raceTime + 6.8;
    interior.wasActive = false;
    cam.clearViewOffset();
    cam.up.set(0, 1, 0);
    scaleFactor = prefs.dynamic && slowMachine ? [0.71, 0.614, 0.58, 0.54][prefs.quality] : 1;
    resize();
    refreshConditions();
    $('garage').hidden = true;
    $('running').hidden = false;
    drawScene(0, true);
    $('boot').hidden = true;
    transition = false;
    if (saved) {
      mode = 'pause';
      openPanel('pause');
      $('panelOver').textContent = t('Run restored') + '  ·  ' + config().short;
    } else {
      audioMix.focus(true);
      audioMix.tick();
      showBadge(activeView + 1 + ' / 7   ·   ' + t(cameras[activeView]), 1.43);
      remember();
    }
    resetTime();
  };
  if (!world && !saved) {
    $('loadingText').textContent = t('Joining the expressway');
    $('progress').style.width = '76%';
    $('boot').hidden = false;
    requestAnimationFrame(() =>
      requestAnimationFrame(() => {
        try {
          load();
        } catch (e) {
          bootFailure(e);
        }
      }),
    );
  } else load();
}
function pauseGame() {
  if (mode !== 'drive' || transition) return;
  mode = 'pause';
  emptyHands();
  remember();
  audioMix.focus(false);
  openPanel('pause');
  resetTime();
}
function resumeGame() {
  if (mode !== 'pause') return;
  hidePanels();
  emptyHands();
  mode = 'drive';
  audioMix.unlock();
  audioMix.focus(true);
  audioMix.tick();
  resetTime();
}
function returnGarage() {
  if (transition || mode === 'garage') return;
  emptyHands();
  audioMix.focus(false);
  hidePanels();
  bank(run);
  bestRun = max(read('best', 0), floor(run.score));
  save('best', bestRun);
  save('run', null);
  mode = 'garage';
  world.root.visible = false;
  interior.root.visible = false;
  cameraGarage();
  garage.root.visible = true;
  model.reverseLights.visible = false;
  model.root.position.set(0, 0, 0);
  model.root.rotation.set(0, 0, 0);
  model.body.rotation.set(0, 0, 0);
  model.body.position.set(0, 0, 0);
  model.hood.visible = false;
  model.shell.visible = model.seating.visible = true;
  model.root.visible = model.cabin.visible = model.windows.visible = model.eye.visible = true;
  model.nose.visible = model.tail.visible = model.wing.visible = model.unsprung.visible = true;
  for (const light of model.rears) light.visible = true;
  for (const w of model.wheels) {
    w.tire.visible = false;
    w.copy.visible = true;
    w.hub.rotation.y = 0;
    w.hub.position.y = config().r;
    w.spin.rotation.z = 0;
  }
  for (const a of model.glows) a.visible = true;
  applyFinish(model, config());
  model.shafts.visible = false;
  model.signals(false, false, false, 0, 0, 1, 0, true);
  viewing.idle = 0;
  setPhoto(false);
  $('garage').hidden = false;
  $('running').hidden = true;
  showVehicle(true);
  activeView = 0;
  visibleView = 0;
  scaleFactor = 1;
  resize();
  drawScene(0, true);
  resetTime();
}
function cameraGarage() {
  cam.up.set(0, 1, 0);
  scene.fog = null;
  scene.environment = probe(true);
  scene.environmentIntensity = 1;
  scene.environmentRotation.set(0, 0, 0);
  lights.hemi.color.set(0xe8f3ff);
  lights.hemi.intensity = 0.83;
  lights.key.color.set(0xe3f0ff);
  lights.key.target.position.set(0, 0, 0);
  lights.key.position.set(-6, 8, -3);
  lights.key.intensity = 1.46;
  lights.rim.color.set(0xaccfff);
  lights.rim.position.set(2, 6, 5);
  lights.rim.intensity = 1.31;
  sky.place(0.941, -23, 0.697);
  sky.group.visible = true;
  sky.dome.position.set(0, 0, 0);
  const u = sky.mat.uniforms;
  u.studio.value = 1;
  u.day.value = u.twilight.value = u.mist.value = u.region.value = 0;
  u.dusk.value = u.storm.value = u.lightning.value = 0;
  renderer.toneMappingExposure = 1.05;
  const f = film.uniforms;
  f.rain.value = f.motion.value = f.hit.value = f.cockpit.value = f.dissolve.value = 0;
}
function setHands() {
  held.clear();
  for (let k of keyboard) held.add(k);
  for (let { code } of pointers.values()) held.add(code);
  lookBack = held.has('KeyV');
}
function pressKey(e) {
  if ($('accountDialog').open) return;
  const k = e.code;
  if (transition || e.altKey || e.ctrlKey || e.metaKey) return;
  if (e.target.tagName === 'INPUT' && k !== 'Escape' && k !== 'KeyP') return;
  if ((entered(k) || k === 'Space') && e.target.matches('button:focus-visible') && mode !== 'drive') return;
  if (k === 'Tab') return;
  if (k === 'Escape' || k === 'KeyP') {
    if (e.repeat) return;
    e.preventDefault();
    if (overlay) {
      if (overlay === 'results') returnGarage();
      else backPanel();
    } else if (mode === 'drive') pauseGame();
    else if (viewing.photo) setPhoto(false);
    else if (mode === 'garage') openPanel('setup');
    return;
  }
  if (overlay) {
    if (!e.repeat && entered(k)) {
      e.preventDefault();
      if (overlay === 'results') startRun(true);
      else backPanel();
    }
    return;
  }
  if (mode === 'garage') {
    if (!e.repeat && entered(k)) {
      e.preventDefault();
      startRun();
    } else if (!e.repeat && (k === 'ArrowRight' || k === 'ArrowLeft')) {
      e.preventDefault();
      selectCar(prefs.car + (k === 'ArrowRight' ? 1 : -1));
    } else if (!e.repeat && k === 'KeyL') {
      prefs.weather = (prefs.weather + 1) % climates.length;
      settingsChanged('weather');
    } else if (!e.repeat && k === 'KeyT') {
      prefs.tc = (prefs.tc + 1) % 3;
      settingsChanged('tc');
      openPanel('setup');
    }
    return;
  }
  if (mode !== 'drive') return;
  if (drivenKeys.includes(k)) {
    e.preventDefault();
    keyboard.add(k);
    setHands();
  }
  if (e.repeat) return;
  if (k === 'KeyC') switchCamera(activeView + 1);
  if (k === 'KeyV') $('notify').style.opacity = 0;
  if (/^(Digit|Numpad)[1-7]$/.test(k)) switchCamera(Number(k.slice(-1)) - 1);
  switch (k) {
    case 'KeyF':
      flashBeam();
      break;
    case 'KeyZ':
      car.blink = !car.blink;
      showBadge(car.blink ? 'Hazards on' : 'Hazards off');
      break;
    case 'KeyT':
      prefs.tc = (prefs.tc + 1) % 3;
      settingsChanged('tc');
      showBadge(tcModes[prefs.tc]);
      break;
    case 'KeyL':
      prefs.weather = (prefs.weather + 1) % climates.length;
      settingsChanged('weather');
      showBadge(climates[prefs.weather], 1.78);
      break;
    case 'KeyE':
    case 'KeyQ':
      if (prefs.manual) shiftGear(k === 'KeyE' ? 1 : -1, true);
      else showBadge('Automatic transmission');
      break;
    case 'KeyM':
      prefs.mute = !prefs.mute;
      settingsChanged('mute');
      showBadge(prefs.mute ? 'Sound off' : 'Sound on');
      break;
  }
}
function inputBindings() {
  window.addEventListener('pointerdown', audioMix.unlock, { capture: true, passive: true });
  window.addEventListener('keydown', audioMix.unlock, { capture: true, passive: true });
  window.addEventListener('keydown', pressKey);
  window.addEventListener('keyup', (e) => {
    keyboard.delete(e.code);
    setHands();
  });
  for (let el of $$('[data-bind], [data-shift], #highBeam')) {
    el.onpointerdown = (e) => {
      if (mode !== 'drive' || transition) return;
      e.preventDefault();
      el.setPointerCapture(e.pointerId);
      let code = el.dataset.bind || (el.id === 'highBeam' ? 'KeyF' : 'Shift');
      if (code === 'KeyF') flashBeam();
      if (el.dataset.shift) shiftGear(+el.dataset.shift, true);
      el.classList.add('down');
      pointers.set(e.pointerId, { code, el });
      setHands();
    };
    el.onpointerup =
      el.onpointercancel =
      el.onlostpointercapture =
        (e) => {
          if (!pointers.has(e.pointerId)) return;
          pointers.delete(e.pointerId);
          if (![...pointers.values()].some((a) => a.el === el)) el.classList.remove('down');
          setHands();
        };
    el.oncontextmenu = (e) => e.preventDefault();
  }
  $('highBeam').onclick = (e) => {
    if (e.detail === 0) flashBeam();
  };
  function suspend() {
    emptyHands();
    if (mode === 'drive' && !transition) pauseGame();
    else if (mode === 'pause') remember();
    resetTime();
  }
  window.addEventListener('blur', suspend);
  window.addEventListener('pagehide', suspend);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) suspend();
    else {
      resetTime();
      needScene = true;
    }
  });
  window.addEventListener('resize', () => {
    resize();
    needScene = true;
    resetTime();
  });
  // DOM-only controls never require re-rendering the garage.
  $('orbit').addEventListener('wheel', invalidate, { passive: true });
  $('gl').addEventListener('webglcontextlost', (e) => {
    e.preventDefault();
    suspend();
  });
  $('gl').addEventListener('webglcontextrestored', () => location.reload());
}
// Resolution changes use long windows and separate up/down thresholds to avoid oscillation.
function adaptFrame(dt) {
  if (!prefs.dynamic || mode !== 'drive' || dt <= 0 || frame < 9) return;
  adaptiveTime += min(0.23, dt);
  adaptiveCount++;
  if (adaptiveTime < 1.81 || adaptiveCount < 12) return;
  const target = adaptiveTime / adaptiveCount,
    lo = [0.71, 0.614, 0.58, 0.54][prefs.quality];
  let next = scaleFactor;
  if (target > 0.0195) next = max(lo, scaleFactor - (target > 0.031 ? 0.151 : 0.083));
  else if (target < 0.0178) next = min(1, scaleFactor + 0.034);
  if (abs(next - scaleFactor) > 0.019) {
    scaleFactor = next;
    resize();
  }
  adaptiveTime = 0;
  adaptiveCount = 0;
}
function tickFrame(ms) {
  requestAnimationFrame(tickFrame);
  if (document.hidden || transition || renderer.getContext().isContextLost()) return;
  const wall = ms * 0.001;
  if (!clockLast) clockLast = wall - 1 / 60;
  const interval = clamp(wall - clockLast, 0, 0.25);
  clockLast = wall;
  const widthHz = 1 / 60;
  clockBudget += interval;
  if (clockBudget + 0.0012 < widthHz && !needScene) return;
  clockBudget = clockBudget > widthHz * 2 ? 0 : clockBudget - widthHz;
  const span = last > 0 ? max(0, wall - last) : widthHz;
  if (mode === 'pause' || mode === 'results') {
    if (needScene) drawScene(0, true);
    last = wall;
    return;
  }
  if (mode === 'garage') {
    const v = viewing;
    const gesture =
      v.drag || abs(v.target - v.angle) > 0.09 || abs(v.height - v.yAim) > 0.008 || abs(v.zoom - v.zAim) > 0.0011;
    const slow = slowMachine && prefs.dynamic;
    if (!gesture && !needScene && (overlay || slow || matchMedia('(prefers-reduced-motion: reduce)').matches)) return;
    const dt = min(span, slow ? 1.14 : 0.125);
    last = wall;
    elapsed += dt;
    drawScene(dt);
    return;
  }
  const dt = min(0.13333, span);
  last = wall;
  elapsed += dt;
  accum += dt;
  readInput();
  let i = 0;
  while (accum + 1e-8 >= DT && i++ < 16) {
    stepSimulation();
    accum -= DT;
    if (mode === 'results') {
      audioMix.focus(false);
      accum = 0;
      break;
    }
  }
  if (mode === 'drive' && raceTime >= savingAt) remember();
  audioMix.tick();
  adaptFrame(span);
  drawScene(dt);
}

/* ── MAIN ── */
function bootFailure(error) {
  transition = true;
  console.error(error);
  $('boot').hidden = false;
  $('loadingText').textContent = t('Unable to load the 3D scene. Check WebGL2 support and hardware acceleration.');
}
async function stage(text, percent) {
  $('progress').style.width = percent + '%';
  $('loadingText').textContent = t(text);
  await new Promise((resolve) => setTimeout(resolve, 18));
}

function invalidate() {
  needScene = true;
}
function resetResolution() {
  scaleFactor = 1;
  resize();
  invalidate();
}
function changeTraffic() {
  populateTraffic();
  remember();
  invalidate();
}

export {
  activeView,
  formatScore,
  car,
  run,
  flow,
  aiRand,
  simTicks,
  config,
  prefs,
  world,
  cam,
  raceTime,
  wetness,
  storm,
  dusk,
  visibleView,
  audioMix,
  spraySparks,
  mode,
  wreck,
  scene,
  sky,
  model,
  lights,
  renderer,
  film,
  elapsed,
  underground,
  viewportW,
  viewportH,
  reflector,
  cameras,
  halfFloat,
  interior,
  frame,
  controls,
  keyOn,
  lookBack,
  changeModel,
  invalidate,
  resetResolution,
  changeTraffic,
  startRun,
  switchCamera,
  pauseGame,
  resumeGame,
  returnGarage,
  stepSimulation,
  drawScene,
  readInput,
};

async function boot() {
  const savedDrive = readRun();
  if (savedDrive) prefs.car = savedDrive.carID;
  await Promise.all([
    stage(savedDrive ? 'Restoring your run' : 'Opening garage', 16),
    ...[
      ['700 40px JP', '品'],
      ['italic 900 40px Race'],
      ['700 40px Barlow'],
      ['italic 800 40px Barlow'],
      ['700 12px Inter'],
      ['700 22px Meter'],
      ['500 18px Mono'],
    ].map(([font, txt]) => document.fonts.load(font, txt || 'NO HESI')),
  ]);
  initRenderer();
  await stage(t('Building') + ' ' + config().brand + ' ' + config().name, 47);
  setupGarageUI();
  changeModel();
  await stage('Lighting Tokyo Bay', 78);
  garage = makeGarage();
  sky = makeSky();
  sky.place(0.941, -23, 0.697);
  inputBindings();
  if (savedDrive) startRun(false, savedDrive);
  else {
    $('garage').hidden = false;
    showVehicle(true);
    resize();
    drawScene(0, true);
    $('progress').style.width = '100%';
    $('boot').hidden = true;
  }
  resetTime();
  requestAnimationFrame(tickFrame);
}
boot().catch(bootFailure);
