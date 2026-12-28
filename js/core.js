import Engine from './engine.js';

export const { THREE: T, EffectComposer, RenderPass, ShaderPass, UnrealBloomPass, RoundedBoxGeometry } = Engine;
export const $ = (id) => document.getElementById(id),
  $$ = (sel) => Array.from(document.querySelectorAll(sel));
export const { sin, cos, abs, min, max, PI, pow, exp, sqrt, atan2, hypot, atan, sign, floor, round } = Math;
export const TAU = PI * 2,
  D2R = PI / 180,
  g = 9.81,
  clamp = (x, l = 0, h = 1) => max(l, min(h, x)),
  lerp = (a, b, t) => a + (b - a) * t;
export const mod = (v, l) => v - l * floor(v / l),
  sqr = (x) => x * x,
  ramp = (a, b, x) => clamp((x - a) / (b - a)),
  smooth = (t) => t * t * (3 - 2 * t),
  ease = (a, b, x) => smooth(ramp(a, b, x)),
  bell = (x) => exp(-x * x),
  damp = (a, b, k, dt) => lerp(a, b, 1 - exp(-k * dt)),
  move = (v, t, s) => v + clamp(t - v, -s, s);
export const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z),
  V2 = (x, y) => new T.Vector2(x, y),
  C = (v, m = 1) => new T.Color(v).multiplyScalar(m);
export function randomSeed(seed) {
  const rand = () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  rand.state = () => seed;
  return rand;
}
export const range = (n, f) => Array.from({ length: n }, (_, i) => f(i));
export function profile(P, x, linear = false) {
  let j = 0;
  const n = P.length - 1;
  if (x <= P[0][0]) return P[0][1];
  if (x >= P[n][0]) return P[n][1];
  while (j < n - 1 && x > P[j + 1][0]) j++;
  const a = P[j],
    b = P[j + 1],
    w = b[0] - a[0],
    t = (x - a[0]) / w;
  if (linear) return lerp(a[1], b[1], t);
  const c = P[max(j - 1, 0)],
    d = P[min(j + 2, n)];
  const m0 = (w * (b[1] - c[1])) / (b[0] - c[0]),
    m1 = (w * (d[1] - a[1])) / (d[0] - a[0]);
  return lerp(a[1], b[1], smooth(t)) + t * (1 - t) * ((1 - t) * m0 - t * m1);
}
export function read(key, def) {
  try {
    return JSON.parse(localStorage.getItem('shutoko.' + key)) ?? def;
  } catch {
    return def;
  }
}
export function save(key, val) {
  try {
    localStorage.setItem('shutoko.' + key, JSON.stringify(val));
    if (['career.v2', 'settings.v2', 'best', 'language'].includes(key))
      window.dispatchEvent(new Event('progresschange'));
  } catch {}
}
export const texCache = {};
export function makeTex(w, h, draw, srgb = true, repeat = false) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  draw(ctx, w, h, canvas);
  const m = new T.CanvasTexture(canvas);
  if (srgb) m.colorSpace = T.SRGBColorSpace;
  if (repeat) m.wrapS = m.wrapT = T.RepeatWrapping;
  m.anisotropy = 4;
  return m;
}
export function textCenter(ctx, str, x, y, size, font = 'Inter', color = 'white', weight = 700) {
  ctx.fillStyle = color;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = weight + ' ' + size + 'px ' + font;
  ctx.fillText(str, x, y);
}
export function cached(k, make) {
  return texCache[k] || (texCache[k] = make());
}
export function group(parent, x = 0, y = 0, z = 0) {
  const a = new T.Group();
  a.position.set(x, y, z);
  if (parent) parent.add(a);
  return a;
}
export function std(color, roughness = 0.45, metalness = 0.18, opt = {}) {
  return new T.MeshStandardMaterial({ color, roughness, metalness, side: T.DoubleSide, ...opt });
}
export function lit(color, intensity = 1, opt = {}) {
  return new T.MeshBasicMaterial({ color: C(color, intensity), side: T.DoubleSide, ...opt });
}
export function plastic(color, rough = 0.24, metal = 0.6, intensity = 1) {
  return new T.MeshPhysicalMaterial({
    color,
    metalness: metal,
    roughness: rough,
    clearcoat: 0.8,
    clearcoatRoughness: 0.1,
    envMapIntensity: intensity,
    side: T.DoubleSide,
  });
}
export function mesh(parent, geom, mt, x = 0, y = 0, z = 0) {
  const o = new T.Mesh(geom, mt);
  o.position.set(x, y, z);
  if (parent) parent.add(o);
  return o;
}
export function box(p, m, x, y, z, w, h, d, r = 0, n = 1) {
  return mesh(p, r ? new RoundedBoxGeometry(w, h, d, n, r) : new T.BoxGeometry(w, h, d), m, x, y, z);
}
export function oval(p, m, x, y, z, w, h, d, n = 20) {
  const a = mesh(p, new T.SphereGeometry(1, n, max(6, n >> 1)), m, x, y, z);
  a.scale.set(w, h, d);
  return a;
}
export function cyl(p, m, x, y, z, r, h, axis = 'y', n = 20, r2 = r, open = false) {
  const obj = mesh(p, new T.CylinderGeometry(r, r2, h, n, 1, open), m, x, y, z);
  if (axis === 'x') obj.rotation.z = -PI / 2;
  if (axis === 'z') obj.rotation.x = PI / 2;
  return obj;
}
export function hoop(p, m, x, y, z, r, t, axis = 'z', n = 40, a = TAU, c = 6) {
  let o = mesh(p, new T.TorusGeometry(r, t, c, n, a), m, x, y, z);
  if (axis === 'x') o.rotation.y = PI / 2;
  if (axis === 'y') o.rotation.x = PI / 2;
  return o;
}
export function sheet(p, m, x, y, z, w, h, angle = 0) {
  let o = mesh(p, new T.PlaneGeometry(w, h), m, x, y, z);
  o.rotation.y = angle;
  return o;
}
export function beam(p, m, start, end, w, h = w, round = false) {
  const a = V(...start),
    b = V(...end),
    d = b.distanceTo(a);
  const obj = round ? cyl(p, m, 0, 0, 0, w / 2, d, 'y', 8) : box(p, m, 0, 0, 0, w, d, h);
  obj.position.copy(a).lerp(b, 0.5);
  obj.quaternion.setFromUnitVectors(V(0, 1, 0), b.sub(a).normalize());
  return obj;
}
export function pipe(p, m, points, r = 0.005, n = 0, closed = false, sides = 5) {
  let pts = points.map((v) => (v.isVector3 ? v : V(...v)));
  if (points.length == 2 && !n) return beam(p, m, pts[0].toArray(), pts[1].toArray(), r * 2, r * 2, true);
  let path = new T.CatmullRomCurve3(pts, closed, 'catmullrom', 0.32);
  return mesh(p, new T.TubeGeometry(path, n || pts.length * 2, r, sides, closed), m);
}
export function geometry(pos, ind, uv, normals) {
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  if (ind) geo.setIndex(ind);
  if (uv) geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  if (normals) geo.setAttribute('normal', new T.Float32BufferAttribute(normals, 3));
  else geo.computeVertexNormals();
  return geo;
}
export function grid(n, m, point, tex = (i, j) => [i, j]) {
  const pos = [],
    ind = [],
    uv = [];
  for (let j = 0; j <= m; j++)
    for (let i = 0; i <= n; i++) {
      const a = j * (n + 1) + i,
        b = a + n + 1;
      pos.push(...point(i / n, j / m, i, j));
      uv.push(...tex(i / n, j / m, i, j));
      if (i < n && j < m) ind.push(a, a + 1, b, b, a + 1, b + 1);
    }
  return geometry(pos, ind, uv);
}
export function surface(p, mt, n, m, fn, tex) {
  return mesh(p, grid(n, m, fn, tex), mt);
}
export function panel(p, mt, coords, depth = 0.01, bevel = 0.003) {
  const shape = new T.Shape(coords.map((v) => V2(...v)));
  shape.closePath();
  const geo = new T.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: bevel > 0,
    bevelSegments: 2,
    steps: 1,
    bevelSize: bevel,
    bevelThickness: bevel,
    curveSegments: 3,
  });
  geo.translate(0, 0, -depth * 0.5);
  return mesh(p, geo, mt);
}
export function warp(o, fn) {
  const pos = o.geometry.attributes.position;
  for (let i = 0; i < pos.count; i++) pos.setXYZ(i, ...fn(pos.getX(i), pos.getY(i), pos.getZ(i)));
  o.geometry.computeVertexNormals();
  return o;
}
// Batch only rigid components, preserving one indexed surface per material.
export function batch(root) {
  root.updateWorldMatrix(true, true);
  const inv = root.matrixWorld.clone().invert(),
    buckets = new Map();
  root.traverse((o) => {
    if (!o.isMesh) return;
    const g = o.geometry.clone().applyMatrix4(new T.Matrix4().multiplyMatrices(inv, o.matrixWorld));
    const m = o.material;
    if (!buckets.has(m)) buckets.set(m, { pos: [], uv: [], nor: [], idx: [] });
    const { pos, uv, nor, idx } = buckets.get(m),
      offset = pos.length / 3;
    for (let k = 0; k < g.attributes.position.count; k++) {
      const { position, normal, uv: t } = g.attributes;
      pos.push(position.getX(k), position.getY(k), position.getZ(k));
      nor.push(normal.getX(k), normal.getY(k), normal.getZ(k));
      uv.push(t ? t.getX(k) : 0, t ? t.getY(k) : 0);
      if (!g.index) idx.push(k + offset);
    }
    if (g.index) for (let k of g.index.array) idx.push(k + offset);
    g.dispose();
    o.geometry.dispose();
  });
  root.clear();
  buckets.forEach(({ pos, uv, nor, idx }, m) => mesh(root, geometry(pos, idx, uv, nor), m));
  return root;
}
export function dropGroup(root, materials = true) {
  if (!root) return;
  root.removeFromParent();
  const disposed = new Set();
  root.traverse((o) => {
    if (o.isMesh || o.isLine || o.isPoints) {
      if (!disposed.has(o.geometry)) {
        o.geometry.dispose();
        disposed.add(o.geometry);
      }
    }
    if (o.material && materials && !disposed.has(o.material)) {
      o.material.dispose();
      disposed.add(o.material);
    }
  });
}
export function glowTex() {
  return cached('halo', () =>
    makeTex(
      128,
      128,
      (c) => {
        const gg = c.createRadialGradient(64, 64, 0, 64, 64, 64);
        [
          [0, 1],
          [0.08, 0.74],
          [0.21, 0.35],
          [0.46, 0.085],
          [0.68, 0.031],
          [1, 0],
        ].forEach(([f, a]) => gg.addColorStop(f, 'rgba(255,255,255,' + a + ')'));
        c.fillStyle = gg;
        c.fillRect(0, 0, 128, 128);
      },
      false,
    ),
  );
}
export function halo(p, x, y, z, w, h, color, intensity = 0.4, tex = glowTex()) {
  const sprite = new T.Sprite(
    new T.SpriteMaterial({
      color,
      map: tex,
      depthWrite: false,
      transparent: true,
      blending: T.AdditiveBlending,
      opacity: intensity,
    }),
  );
  p.add(sprite);
  sprite.scale.set(w, h, 1);
  sprite.position.set(x, y, z);
  return sprite;
}
export const uniforms = (obj) => Object.fromEntries(Object.entries(obj).map(([k, value]) => [k, { value }]));
export function shader(v, f, values = {}, opt = {}) {
  return new T.ShaderMaterial({
    uniforms: uniforms(values),
    vertexShader: v,
    fragmentShader: f,
    side: T.DoubleSide,
    ...opt,
  });
}
export const vWorld = `varying vec3 wp; varying vec2 tx;
void main(){vec4 pos=modelMatrix*vec4(position,1.);wp=pos.xyz;tx=uv;
gl_Position=projectionMatrix*viewMatrix*pos;}`;

// Tessellate large fascia faces before conforming them to the compound bumper surface.
export function refine(o, maxEdge) {
  const g = o.geometry,
    p = g.attributes.position,
    t = g.attributes.uv,
    pos = [],
    tex = [],
    s = maxEdge * maxEdge;
  function tri(a, b, c) {
    const d = (u, v) => sqr(u[0] - v[0]) + sqr(u[1] - v[1]),
      ab = d(a, b),
      bc = d(b, c),
      ac = d(a, c),
      m = max(ab, bc, ac);
    if (m <= s) {
      for (let v of [a, b, c]) {
        pos.push(v[0], v[1], v[2]);
        tex.push(v[3], v[4]);
      }
      return;
    }
    if (m === bc) [a, b, c] = [b, c, a];
    else if (m === ac) [a, b, c] = [c, a, b];
    let h = a.map((v, k) => (v + b[k]) * 0.5);
    tri(a, h, c);
    tri(h, b, c);
  }
  const get = (k) => [p.getX(k), p.getY(k), p.getZ(k), t.getX(k), t.getY(k)];
  for (let j = 0; j < p.count; j += 3) tri(get(j), get(j + 1), get(j + 2));
  o.geometry = geometry(pos, null, tex);
  g.dispose();
  return o;
}
