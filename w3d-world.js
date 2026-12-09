// Welt: Gelände, Himmel, Dorf, Wald, Kollisionen, Kinderhaus
import * as THREE from './three.min.js';
import * as MD from './w3d-models.js?v=84';

// ---------- Rauschen & Gelände ----------
function hash(x, z) { const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453; return s - Math.floor(s); }
function vnoise(x, z) { const ix = Math.floor(x), iz = Math.floor(z), fx = x - ix, fz = z - iz, sx = fx * fx * (3 - 2 * fx), sz = fz * fz * (3 - 2 * fz); const a = hash(ix, iz), b = hash(ix + 1, iz), c = hash(ix, iz + 1), d = hash(ix + 1, iz + 1); return a + (b - a) * sx + (c - a) * sz + (a - b - c + d) * sx * sz; }
function fbm(x, z) { let v = 0, a = .5, f = 1; for (let i = 0; i < 5; i++) { v += vnoise(x * f, z * f) * a; f *= 2; a *= .5; } return v; }
function smooth(a, b, x) { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); }
export const WORLD_RADIUS = 1500;
export const FRONTIERS = [
  { id: 'west', name: 'Kaimond', x: -890, z: 177, y: 26, r: 103 },
  { id: 'north', name: 'Gleisstern', x: -114, z: -880, y: 44, r: 105 },
  { id: 'east', name: 'Wolkenwacht', x: 899, z: -206, y: 82, r: 108 }
];
const NEW_DISTRICTS = [
  {id:'city', x:500,z:-1120,y:56,r:148},
  {id:'copper',x:1305,z:169,y:23,r:70}
];
const OUTER_TERRAIN = [...FRONTIERS,...NEW_DISTRICTS];
export const LAKE = { x: -46, z: 44, r: 13 };
export const HARBOR = { x: 255, z: -333, r: 39, y: 27, islandX: 261, islandZ: -328, islandR: 8 };
const frozenLake = [11, 0, 1, 2].includes(new Date().getMonth());
// Andere Wichteldörfer in Tälern hinter den Bergen, über Pässe erreichbar
export const DORFER = [
  { id: 'tannenbach', n: 'Tannenbach', a: .55, r: 300, R: 53, y: 12 },
  { id: 'eisfels', n: 'Eisfels', a: -1.95, r: 300, R: 53, y: 16 },
  { id: 'lichterhof', n: 'Lichterhof', a: 2.02, r: 300, R: 53, y: 9 },
  { id: 'gipfelhof', n: 'Gipfelhof', a: 1.18, r: 405, R: 53, y: 22 },
  { id: 'sonnental', n: 'Sonnental', a: 3.0, r: 410, R: 53, y: 13 },
];
for (const d of DORFER) { d.x = Math.cos(d.a) * d.r; d.z = Math.sin(d.a) * d.r; }
function carveValleys(x, z, h) {
  for (const d of DORFER) {
    const ca = Math.cos(d.a), sa = Math.sin(d.a), along = x * ca + z * sa, side = Math.abs(-x * sa + z * ca);
    // Passstrasse vom Dorfrand (r 150) bis ins Tal
    if (along > 140 && along < d.r && side < 26) { const t = Math.max(0, Math.min(1, (along - 150) / (d.r - d.R - 150))), ty = d.y * t * t * (3 - 2 * t), k = smooth(8, 26, side); h = ty * (1 - k) + h * k; }
    const vd = Math.hypot(x - d.x, z - d.z); if (vd < d.R + 22) { const k = smooth(d.R, d.R + 22, vd); h = (d.y + (fbm(x * .05, z * .05) - .5) * .6) * (1 - k) + h * k; }
  }
  return h;
}
export const HIDE_V = { x: -182, z: 96, r: 20, y: 1 }; // verstecktes Tal der Räuber
export function H(x, z) {
  const r = Math.hypot(x, z);
  const band = smooth(72, 80, r) * (1 - smooth(122, 132, r));
  let h = (fbm(x * .02, z * .02) - .5) * 1.2 * smooth(30, 70, r) * (1 - .9 * band);
  h += Math.pow(smooth(165, 330, r), 1.4) * (30 + fbm(x * .012 + 5, z * .012) * 55);
  { const vd = Math.hypot(x - HIDE_V.x, z - HIDE_V.z); if (vd < HIDE_V.r + 16) { const k = smooth(HIDE_V.r, HIDE_V.r + 16, vd); h = HIDE_V.y * (1 - k) + h * k; } }
  h = carveValleys(x, z, h);
  const ski = DORFER[3];
  const dx = x - ski.x, dz = z - ski.z;
  const ca = Math.cos(ski.a), sa = Math.sin(ski.a);
  const uphill = dx * ca + dz * sa, across = -dx * sa + dz * ca - 12;
  if (uphill > 12 && uphill < 80 && Math.abs(across) < 14) {
    const blend = smooth(12, 17, uphill) * (1 - smooth(72, 80, uphill)) * (1 - smooth(8, 14, Math.abs(across)));
    h += (ski.y + (uphill - 17) * .57 - h) * blend;
  }
  const ld = Math.hypot(x - LAKE.x, z - LAKE.z); if (ld < LAKE.r + 4) h = h * smooth(LAKE.r, LAKE.r + 4, ld) - .25 * (1 - smooth(LAKE.r - 1, LAKE.r, ld));
  const plateau = Math.hypot((x + 105) * .83, z + 487);
  if (plateau < 112) {
    const blend = 1 - smooth(66, 112, plateau);
    h += (38 + (fbm(x * .025, z * .025) - .5) * 2 - h) * blend;
  }
  const harborDistance = Math.hypot(x - HARBOR.x, z - HARBOR.z);
  if (harborDistance < HARBOR.r + 27) {
    const island = Math.hypot(x - HARBOR.islandX, z - HARBOR.islandZ);
    const shore = HARBOR.y - 2.4 + smooth(HARBOR.r - 4, HARBOR.r + 2, harborDistance) * 3.6;
    const bed = Math.max(shore, HARBOR.y - 2.4 + 4.1 * (1 - smooth(HARBOR.islandR - 3, HARBOR.islandR, island)));
    h += (bed - h) * (1 - smooth(HARBOR.r + 9, HARBOR.r + 27, harborDistance));
  }
  if (r > 605) {
    const ridge = (fbm(x * .007 + 5, z * .007 - 3) - .32) * 136 + 26;
    h += ridge * smooth(605, 805, r);
    for (const area of OUTER_TERRAIN) {
      const distance = Math.hypot(x - area.x, z - area.z);
      if (distance > area.r + 54) continue;
      const flat = area.y + (fbm(x * .035, z * .035) - .47) * 1.2;
      let surface = flat;
      if (area.id === 'west') {
        const lake = Math.hypot(x - area.x - 10, z - area.z - 6);
        surface -= 5 * (1 - smooth(43, 61, lake));
      }
      h += (surface - h) * (1 - smooth(area.r - 5, area.r + 54, distance));
    }
  }
  // Broad alpine valley, with the ski lanes descending from north to south.
  const ax=x-330,az=z-1140;
  const alpineBlend=(1-smooth(122,180,Math.abs(ax)))*(1-smooth(138,197,Math.abs(az)));
  if(alpineBlend>0){
    const slope=112-(az+132)*.24+Math.min(22,Math.abs(ax)*.06);
    h+=(slope-h)*alpineBlend;
  }
  const copperSea=Math.hypot(x-1305,z-169);
  if (copperSea < 133) {
    const coast=smooth(41,57,copperSea), outer=1-smooth(101,133,copperSea);
    h+=(17.8-h)*coast*outer;
  }
  return h;
}
export function onIce(x, z) { return frozenLake && Math.hypot(x - LAKE.x, z - LAKE.z) < LAKE.r; }

// Statische Gruppen nach Material zusammenführen (weniger Draw-Calls, flüssiger auf dem Handy)
function matKey(m) { const c = x => x ? x.getHexString() : '-'; return [m.type, c(m.color), c(m.emissive), m.emissiveIntensity, m.map ? m.map.uuid : '-', m.normalMap ? m.normalMap.uuid : '-', m.emissiveMap ? m.emissiveMap.uuid : '-', m.roughness, m.metalness, m.transparent, m.opacity, m.side, m.vertexColors, m.flatShading, m.wireframe, m.depthWrite].join('|'); }
export function mergeStatic(group) {
  group.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(group.matrixWorld).invert(), buckets = new Map(), keep = [];
  group.traverse(o => {
    if (!o.isMesh || o.isInstancedMesh || o.userData.keep) return;
    const mat = o.material; if (Array.isArray(mat)) return;
    const key = matKey(mat); let b = buckets.get(key); if (!b) { b = [mat]; buckets.set(key, b); }
    b.push(o);
  });
  const out = new THREE.Group();
  for (const [, arr] of buckets) { const mat = arr[0], meshes = arr.slice(1);
    const pos = [], nor = [], uv = [], col = [], vc = !!mat.vertexColors;
    for (const m of meshes) {
      const g = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone();
      g.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, m.matrixWorld));
      const p = g.attributes.position, n = g.attributes.normal, u = g.attributes.uv, c = g.attributes.color;
      for (let i = 0; i < p.count; i++) { pos.push(p.getX(i), p.getY(i), p.getZ(i)); nor.push(n.getX(i), n.getY(i), n.getZ(i)); if (u) uv.push(u.getX(i), u.getY(i)); else uv.push(0, 0); if (vc) { if (c) col.push(c.getX(i), c.getY(i), c.getZ(i)); else col.push(1, 1, 1); } }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); if (vc) g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    const mesh = new THREE.Mesh(g, mat); mesh.castShadow = true; mesh.receiveShadow = true; out.add(mesh);
  }
  group.traverse(o => { if (o.userData.keep) keep.push(o); });
  for (const k of keep) { const wp = new THREE.Vector3(), wq = new THREE.Quaternion(), ws = new THREE.Vector3(); k.updateMatrixWorld(); new THREE.Matrix4().multiplyMatrices(inv, k.matrixWorld).decompose(wp, wq, ws); k.position.copy(wp); k.quaternion.copy(wq); k.scale.copy(ws); out.add(k); }
  out.userData = group.userData;
  return out;
}

// ---------- Himmel mit Nordlicht und Sternen ----------
export function makeSky() {
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { uTime: { value: 0 }, uNight: { value: 1 }, uAur: { value: 1 }, uSun: { value: new THREE.Vector3(0, .25, 1).normalize() }, uCloud: { value: .5 }, uMoonOn: { value: 1 } },
    vertexShader: 'varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: `varying vec3 vDir; uniform float uTime; uniform float uNight; uniform float uAur; uniform vec3 uSun; uniform float uCloud; uniform float uMoonOn;
      float h(vec3 p){ p=fract(p*0.3183099+.1); p*=17.0; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
      float h2(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); }
      float vn(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f); return mix(mix(h2(i),h2(i+vec2(1,0)),f.x), mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x), f.y); }
      float fbm(vec2 p){ float a=0.5, s=0.0; for(int i=0;i<5;i++){ s+=a*vn(p); p=p*2.03+vec2(1.7,9.2); a*=0.5; } return s; }
      void main(){
        float y = max(vDir.y, 0.0);
        vec3 nightTop = vec3(0.01,0.02,0.07), nightHor = vec3(0.06,0.11,0.24);
        vec3 dayTop = vec3(0.18,0.32,0.62), dayHor = vec3(0.86,0.62,0.55);
        vec3 col = mix(mix(dayHor, dayTop, pow(y,0.5)), mix(nightHor, nightTop, pow(y,0.45)), uNight);
        // Sterne
        vec3 d = vDir*420.0; float s = h(floor(d)); float star = step(0.9965, s) * smoothstep(0.0, 0.25, y);
        col += vec3(star) * (0.6 + 0.4*sin(uTime*2.0 + s*50.0)) * uNight;
        // Nordlicht: wellige Bänder
        float a = 0.0; vec2 q = vDir.xz / (vDir.y + 0.25);
        for(int i=0;i<3;i++){ float fi=float(i); float band = sin(q.x*1.3 + fi*1.7 + uTime*0.12 + sin(q.y*2.0+uTime*0.2+fi)*1.2) ; a += smoothstep(0.75, 1.0, band) * (0.6 - fi*0.15); }
        float mask = smoothstep(0.08, 0.35, y) * smoothstep(0.95, 0.45, y);
        vec3 aur = mix(vec3(0.1,1.0,0.55), vec3(0.55,0.3,1.0), smoothstep(0.3,0.8,y));
        col += aur * a * mask * 0.55 * uNight * uAur;
        // Sonne, Abendrot, Mond
        vec3 nd = normalize(vDir); vec3 sd3 = normalize(uSun); float sd = dot(nd, sd3);
        float low = 1.0 - smoothstep(0.0, 0.32, abs(sd3.y));
        vec3 sunset = vec3(1.0, 0.42, 0.18);
        col = mix(col, sunset, low * pow(1.0 - y, 4.0) * pow(max(sd, 0.0) * 0.5 + 0.5, 3.0) * 0.85);
        float sunV = smoothstep(-0.06, 0.04, sd3.y);
        col += vec3(1.0, 0.86, 0.6) * (smoothstep(0.9993, 0.9997, sd) * 4.0 + pow(max(sd, 0.0), 80.0) * 0.35) * sunV;
        vec3 mD = -sd3; float md = dot(nd, mD); float moonV = smoothstep(-0.05, 0.06, mD.y) * uMoonOn;
        float disk = smoothstep(0.9991, 0.9994, md), sh = smoothstep(0.9991, 0.9994, dot(nd, normalize(mD + vec3(0.03, 0.006, 0.0))));
        col += vec3(0.92, 0.95, 1.0) * disk * (1.0 - sh * 0.55) * 1.6 * moonV + vec3(0.45, 0.55, 0.8) * pow(max(md, 0.0), 300.0) * 0.35 * moonV;
        // Wolken
        vec2 cp = vDir.xz / (vDir.y + 0.12) * 0.9 + vec2(uTime * 0.012, uTime * 0.005);
        float n = fbm(cp);
        float cl = smoothstep(0.62 - uCloud * 0.32, 0.95, n) * smoothstep(0.0, 0.22, y) * min(1.0, uCloud * 2.0);
        vec3 cc = mix(vec3(0.95, 0.96, 1.0), vec3(0.1, 0.12, 0.19), uNight);
        cc = mix(cc, vec3(1.0, 0.6, 0.45), low * (1.0 - uNight * 0.6) * 0.7);
        cc *= 0.82 + 0.25 * smoothstep(0.4, 0.9, fbm(cp * 1.7 + 3.0));
        col = mix(col, cc, cl * 0.88);
        gl_FragColor = vec4(col, 1.0);
      }`
  });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(480, 32, 16), mat); sky.frustumCulled = false; sky.renderOrder = -1;
  return sky;
}

// ---------- Schneefall ----------
export function makeSnowfall(n = 2500) {
  const g = new THREE.BufferGeometry(), p = new Float32Array(n * 3), v = new Float32Array(n);
  for (let i = 0; i < n; i++) { p[i * 3] = (Math.random() - .5) * 80; p[i * 3 + 1] = Math.random() * 40; p[i * 3 + 2] = (Math.random() - .5) * 80; v[i] = .6 + Math.random() * 1.2; }
  g.setAttribute('position', new THREE.BufferAttribute(p, 3));
  const c = document.createElement('canvas'); c.width = c.height = 32; const x = c.getContext('2d'); const gr = x.createRadialGradient(16, 16, 0, 16, 16, 16); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = gr; x.fillRect(0, 0, 32, 32);
  const pts = new THREE.Points(g, new THREE.PointsMaterial({ size: .22, map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false, opacity: .9 }));
  pts.frustumCulled = false; pts.userData.v = v;
  pts.userData.mul = 1; pts.userData.wind = 0;
  const wrap = value => value - 80 * Math.floor((value + 40) / 80);
  pts.userData.update = (dt, cx, cz, t) => { const a = g.attributes.position.array, mu = pts.userData.mul, wi = pts.userData.wind; for (let i = 0; i < n; i++) { a[i * 3 + 1] -= v[i] * dt * 1.6 * Math.max(.4, mu * .7); a[i * 3] += (Math.sin(t * .7 + i) * .3 + wi) * dt; if (a[i * 3 + 1] < 0) { a[i * 3 + 1] = 38; a[i * 3] = cx + (Math.random() - .5) * 80; a[i * 3 + 2] = cz + (Math.random() - .5) * 80; }
    a[i * 3] = cx + wrap(a[i * 3] - cx);
    a[i * 3 + 2] = cz + wrap(a[i * 3 + 2] - cz); } g.attributes.position.needsUpdate = true; };
  return pts;
}

// ---------- Rauch aus Kaminen ----------
export function makeSmoke(points) {
  const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'); const gr = x.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(220,225,235,.55)'); gr.addColorStop(1, 'rgba(220,225,235,0)'); x.fillStyle = gr; x.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(c), grp = new THREE.Group(), puffs = [];
  for (const pt of points) for (let i = 0; i < 6; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false })); s.userData = { o: pt.clone(), t: i / 6 }; grp.add(s); puffs.push(s); }
  grp.userData.update = dt => { for (const s of puffs) { s.userData.t = (s.userData.t + dt * .12) % 1; const t = s.userData.t; s.position.set(s.userData.o.x + t * 2.5, s.userData.o.y + t * 7, s.userData.o.z + Math.sin(t * 6) * .4); s.scale.setScalar(.8 + t * 3.5); s.material.opacity = (1 - t) * .7; } };
  return grp;
}

// ---------- Das Dorf ----------
export const PLACES = [
  { id: 'schule', name: 'Wichtel-Akademie', x: 0, z: -36, w: 16, d: 10, h: 7, wall: 'brick', roof: 'roofGreen', floors: 2, tower: 1, job: 'school', door: 2 },
  { id: 'baeckerei', name: 'Bäckerei Zimtstern', x: -30, z: -20, w: 10, d: 8, h: 4.6, wall: 'woodRed', roof: 'roofDark', job: 'bake', door: 0 },
  { id: 'werkstatt', name: 'Spielzeug-Werkstatt', x: 31, z: -20, w: 16, d: 11, h: 6, wall: 'wood', roof: 'roofRed', job: 'toy', door: 1 },
  { id: 'post', name: 'Wunschzettel-Post', x: -34, z: 12, w: 9, d: 7, h: 4.5, wall: 'woodBlue', roof: 'roofRed', job: 'post', door: 1 },
  { id: 'stall', name: 'Rentierstall', x: 36, z: 14, w: 14, d: 9, h: 5, wall: 'woodGreen', roof: 'roofDark', job: 'stall', door: 0 },
  { id: 'rathaus', name: 'Rathaus Wichteldorf', x: -14, z: 36, w: 12, d: 9, h: 7, wall: 'stone', roof: 'roofDark', floors: 2, tower: 1, job: 'rathaus', door: 3 },
  { id: 'cafe', name: 'Kakao-Café', x: 15, z: 34, w: 10, d: 8, h: 4.4, wall: 'woodCream', roof: 'roofRed', job: 'cafe', door: 1 },
  { id: 'laden', name: 'Bau-Laden', x: 26, z: 0, w: 8, d: 7, h: 4.2, wall: 'woodGreen', roof: 'roofRed', job: 'build', door: 2, ry: -Math.PI / 2 },
  { id: 'home', name: 'Dein Wichtelhaus', x: -26, z: -2, w: 8, d: 7, h: 4.2, wall: 'wood', roof: 'roofGreen', job: 'home', door: 1, ry: Math.PI / 2 },
  { id: 'bib', name: 'Bibliothek', x: -52, z: -14, w: 10, d: 8, h: 5, wall: 'stone', roof: 'roofGreen', job: 'lib', door: 3 },
  { id: 'markt', name: 'Wichtel-Markt', x: 0, z: 88, w: 18, d: 12, h: 5.5, wall: 'woodCream', roof: 'roofRed', job: 'shop', door: 2 },
  { id: 'arzt', name: 'Wichtel-Doktor', x: 50, z: -6, w: 9, d: 7, h: 4.4, wall: 'woodCream', roof: 'roofGreen', job: 'talk', door: 2 },
];
const HOMES2 = []; for (let i = 0; i < 54; i++) { const ring = [92, 110, 128][i % 3], a = i / 54 * Math.PI * 2 + (i % 3) * .05; const x = Math.cos(a) * ring, z = Math.sin(a) * ring; if (Math.hypot(x - 0, z - 88) < 16 || Math.hypot(x + 50, z + 84) < 22 || Math.hypot(x - 80, z - 20) < 18 || Math.hypot(x - LAKE.x, z - LAKE.z) < 22) continue; HOMES2.push([Math.round(x), Math.round(z)]); }
export const MARKT_NAMES = { milch: 'Milch', brot: 'Brot', eier: 'Eier', mehl: 'Mehl', zucker: 'Zucker', reis: 'Reis', aepfel: 'Äpfel', rueebli: 'Rüebli', kaese: 'Käse', schoggi: 'Schoggi', zimt: 'Zimt', kakao: 'Kakaopulver' };
const HOMES = [[-12, -56], [14, -58], [-40, -44], [42, -42], [-60, 14], [60, 22], [-36, 60], [38, 56], [0, 62], [-62, -30], [62, -28], [24, -46]];
export const PAD = { x: 0, z: 46 };      // Landeplatz Wichtelmobil  (zwischen Rathaus und Café)
export const PORTAL = new THREE.Vector3(0, 34, -150);

export function buildVillage(scene) {
  const colliders = [], circles = [], doors = [], chimneys = [], anim = {};
  const props = new THREE.Group(), town = new THREE.Group();
  const addBox = (x, z, w, d, ry, top = 999, roof = null) => colliders.push({ x, z, hw: w / 2 + .2, hd: d / 2 + .2, ry: ry || 0, top, roof });
  function place(def) {
    let g = MD.makeBuilding({ w: def.w, d: def.d, h: def.h, wall: def.wall, roof: def.roof, sign: def.name, floors: def.floors || 1, door: def.door || 0, seed: def.x * 3 + def.z, lights: def.id === 'werkstatt' || def.id === 'markt' || def.id === 'cafe' });
    const ch = g.userData.chimney;
    const ry = def.ry !== undefined ? def.ry : Math.atan2(-def.x, -def.z);
    g.position.set(def.x, H(def.x, def.z) - .2, def.z); g.rotation.y = ry; (def.id === 'home' ? scene : town).add(g);
    addBox(def.x, def.z, def.w + .3, def.d + .3, ry, g.position.y + .7 + def.h, { rh: Math.min(def.w, def.d) * .45, half: def.w / 2 + .35 });
    const dir = new THREE.Vector3(Math.sin(ry), 0, Math.cos(ry));
    const dp = new THREE.Vector3(def.x, 0, def.z).addScaledVector(dir, def.d / 2 + 1.8);
    doors.push({ ...def, pos: dp, ry });
    if (def.id === 'home') HOMEREF.g = g, HOMEREF.col = colliders[colliders.length - 1], HOMEREF.def = def, HOMEREF.ry = ry, HOMEREF.parent = scene;
    if (ch) chimneys.push(ch.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), ry).add(g.position));
    // Weg vom Platz zur Tür
    if (def.tower) { const t = MD.makeTower(def.h + 3.5); t.position.copy(g.position).addScaledVector(new THREE.Vector3(Math.cos(ry), 0, -Math.sin(ry)), def.w / 2 + 1.5); t.rotation.y = ry; town.add(t); addBox(t.position.x, t.position.z, 2.8, 2.8, ry); anim.towers = anim.towers || []; anim.towers.push(t); }
    return g;
  }
  PLACES.forEach(place);
  const townLater = () => { const mt = mergeStatic(town); scene.add(mt); };
  // Wohnhäuser der anderen Wichtel
  const walls = ['wood', 'woodRed', 'woodBlue', 'woodGreen', 'woodCream', 'brick'], roofs = ['roofRed', 'roofDark', 'roofGreen'];
  HOMES2.forEach(([x, z], i) => place({ id: 'n' + i, name: '', x, z, w: 7 + (i % 3), d: 6 + (i % 2), h: 3.8 + (i % 3) * .7, floors: i % 4 === 0 ? 2 : 1, wall: ['wood', 'woodRed', 'woodBlue', 'woodGreen', 'woodCream', 'brick'][(i * 5) % 6], roof: ['roofRed', 'roofDark', 'roofGreen'][(i * 2) % 3], job: null, door: (i + 1) % 4, far: 1 }));
  HOMES.forEach(([x, z], i) => place({ id: 'h' + i, name: '', x, z, w: 7 + (i % 3), d: 6 + (i % 2), h: 3.8 + (i % 2) * .6, wall: walls[i % 6], roof: roofs[i % 3], job: null, door: i % 4 }));
  townLater();
  // Dorfplatz mit grossem Weihnachtsbaum
  const plazaMat = new THREE.MeshStandardMaterial({ map: MD.T.stone.clone(), normalMap: MD.T.stoneN.clone(), roughness: .95, polygonOffset: true, polygonOffsetFactor: -2 });
  plazaMat.map.repeat.set(8, 8); plazaMat.map.needsUpdate = true; plazaMat.normalMap.repeat.set(8, 8); plazaMat.normalMap.needsUpdate = true;
  const plaza = new THREE.Mesh(new THREE.CircleGeometry(15, 48), plazaMat); plaza.rotation.x = -Math.PI / 2; plaza.position.y = .04; plaza.receiveShadow = true; scene.add(plaza);
  const snowRing = new THREE.Mesh(new THREE.RingGeometry(14.6, 15.6, 48), new THREE.MeshStandardMaterial({ color: 0xf2f6ff, roughness: .95, polygonOffset: true, polygonOffsetFactor: -3 })); snowRing.rotation.x = -Math.PI / 2; snowRing.position.y = .06; scene.add(snowRing);
  const tree = MD.makeXmasTree(16); scene.add(tree); circles.push({ x: 0, z: 0, r: 4.2 }); anim.tree = tree;
  const gifts = [0xc4161c, 0x2a6ad8, 0x2f8a4e, 0xd8a62a, 0x8a3ad8];
  for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2, gf = MD.makeGift(gifts[i % 5]); gf.position.set(Math.cos(a) * 4.6, 0, Math.sin(a) * 4.6); gf.rotation.y = a * 3; gf.scale.setScalar(1 + (i % 3) * .3); props.add(gf); }
  for (let i = 0; i < 4; i++) { const a = i / 4 * Math.PI * 2 + Math.PI / 4, b = MD.makeBench(); b.position.set(Math.cos(a) * 11, 0, Math.sin(a) * 11); b.rotation.y = -a - Math.PI / 2; props.add(b); circles.push({ x: b.position.x, z: b.position.z, r: 1.1, top: .68 }); }
  // Laternen entlang der Wege
  const lampPos = [];
  for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2; lampPos.push([Math.cos(a) * 16.5, Math.sin(a) * 16.5]); }
  for (const d of doors) { if (d.far) { lampPos.push([d.pos.x * .94 + 1.5, d.pos.z * .94]); continue; } const mx = (d.x + 0) / 2, mz = (d.z + 0) / 2; lampPos.push([mx + (d.z > 0 ? 2 : -2), mz]); }
  for (const [x, z] of lampPos) { const l = MD.makeLantern(); l.position.set(x, H(x, z), z); props.add(l); circles.push({ x, z, r: .4, top: H(x, z) + 3.9 }); }
  // Echte Lichter an wenigen Stellen (Rest leuchtet über Emission)
  const lightsAt = [[0, 0, 9, 0xffc070, 30], [-30, -14, 3.5, 0xffb060, 16], [31, -13, 3.5, 0xffb060, 16], [15, 28, 3.5, 0xffb060, 16], [0, -29, 4, 0xffb060, 18], [-14, 30, 3.5, 0xffb060, 14]];
  for (const [x, z, y, c, dist] of lightsAt) { const pl = new THREE.PointLight(c, 40, dist, 1.6); pl.position.set(x, y, z); scene.add(pl); }
  // Wege (getretener Schnee mit Steinen)
  const pathMat = new THREE.MeshStandardMaterial({ map: MD.T.stone.clone(), roughness: .95, color: 0xc8ccd8, polygonOffset: true, polygonOffsetFactor: -1 });
  pathMat.map.repeat.set(1, 6); pathMat.map.needsUpdate = true;
  for (const d of doors) {
    if (d.far) continue; const len = Math.hypot(d.pos.x, d.pos.z) - 14; if (len < 1) continue;
    const p = new THREE.Mesh(new THREE.PlaneGeometry(2.6, len), pathMat); p.rotation.x = -Math.PI / 2; const holder = new THREE.Group(); holder.add(p);
    holder.position.set(d.pos.x * (14 + len / 2) / (14 + len), .03, d.pos.z * (14 + len / 2) / (14 + len)); holder.rotation.y = Math.atan2(d.pos.x, d.pos.z); p.receiveShadow = true; scene.add(holder);
  }
  // Ringstrassen der Neustadt + vier Hauptwege vom Dorfplatz
  for (const R of [83, 101, 119]) { const rg = new THREE.Mesh(new THREE.RingGeometry(R - 1.6, R + 1.6, 160, 1), pathMat.clone()); rg.material.map = MD.T.stone.clone(); rg.material.map.wrapS = rg.material.map.wrapT = THREE.RepeatWrapping; rg.material.map.repeat.set(1, 1); rg.rotation.x = -Math.PI / 2; rg.position.y = .05; rg.receiveShadow = true; scene.add(rg); }
  for (const a of [Math.PI / 4, 3 * Math.PI / 4, 5 * Math.PI / 4, 7 * Math.PI / 4]) { const len = 88, p = new THREE.Mesh(new THREE.PlaneGeometry(3, len), pathMat); p.rotation.x = -Math.PI / 2; const hd = new THREE.Group(); hd.add(p); hd.position.set(Math.cos(a) * (15 + len / 2), .04, Math.sin(a) * (15 + len / 2)); hd.rotation.y = -a + Math.PI / 2; p.receiveShadow = true; scene.add(hd); }
  // Landeplatz für das Wichtelmobil
  const pad = new THREE.Mesh(new THREE.CylinderGeometry(5, 5.3, .3, 40), new THREE.MeshStandardMaterial({ map: MD.T.stone, roughness: .9 })); pad.position.set(PAD.x, H(PAD.x, PAD.z) + .1, PAD.z); pad.receiveShadow = true; scene.add(pad);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(4.6, .08, 8, 60), new THREE.MeshStandardMaterial({ color: 0x9fe6ff, emissive: 0x6fd6ff, emissiveIntensity: 2 })); ring.rotation.x = Math.PI / 2; ring.position.set(PAD.x, pad.position.y + .2, PAD.z); scene.add(ring); anim.padRing = ring;
  // Rentiergehege beim Stall
  const fx = 50, fz = 30;
  const fenceDefs = [[fx, fz - 8, 16, 0], [fx, fz + 8, 16, 0], [fx + 8, fz, 16, Math.PI / 2], [fx - 8, fz - 5, 6, Math.PI / 2], [fx - 8, fz + 5, 6, Math.PI / 2]];
  for (const [x, z, l, r] of fenceDefs) { const f = MD.makeFence(l); f.position.set(x, H(x, z), z); f.rotation.y = r; props.add(f); addBox(x, z, r ? .3 : l, r ? l : .3, 0, H(x, z) + 1.25); }
  anim.reindeer = [];
  for (let i = 0; i < 4; i++) { const r = MD.makeReindeer(); r.position.set(fx - 4 + (i % 2) * 7, H(fx, fz), fz - 4 + Math.floor(i / 2) * 7); r.rotation.y = i * 1.4; r.scale.setScalar(.85); scene.add(r); anim.reindeer.push(r); circles.push({ x: r.position.x, z: r.position.z, r: 1.2 }); }
  for (let i = 0; i < 5; i++) { const hb = MD.makeHay(); hb.position.set(fx - 6 + i * 3, H(fx, fz), fz + 6); hb.rotation.y = i; props.add(hb); }
  // Schneemänner, Kisten, Geschenke verteilt
  [[-8, 20], [20, 16], [-20, -30], [44, -30], [-48, 30]].forEach(([x, z], i) => { const s = MD.makeSnowman(.9 + (i % 2) * .3); s.position.set(x, H(x, z), z); s.rotation.y = i; props.add(s); circles.push({ x, z, r: .8, top: H(x, z) + 3.1 * (.9 + (i % 2) * .3) }); });
  // Kisten-Treppen: damit man auf Dächer springen kann
  [[-36, -16, 1], [-35, -14.6, 2], [24, -12, 1], [25.2, -12.6, 2], [-28, 18, 1], [-27, 19.2, 2], [-39.5, 8, 1], [-38.6, 9.2, 2], [-21, -2, 1], [-20.4, -3.2, 2], [44, 8, 1], [44.8, 9.4, 2], [-34, -30, 1], [9, 30, 1], [10, 29, 2]].forEach(([x, z, n], i) => { for (let k = 0; k < n; k++) { const c = MD.makeCrate(); c.position.set(x, H(x, z) + k * .63, z); c.rotation.y = i + k * .4; props.add(c); } circles.push({ x, z, r: .62, top: H(x, z) + n * .63 }); });
  scene.add(mergeStatic(props));
  // Gefrorener See (Eisbahn)
  const ice = new THREE.Mesh(new THREE.CircleGeometry(LAKE.r, 48), new THREE.MeshStandardMaterial({ map: frozenLake ? MD.T.ice : null, color: frozenLake ? 0xbfe6ff : 0x4689aa, roughness: .055, metalness: .45, envMapIntensity: 1.2 })); ice.rotation.x = -Math.PI / 2; ice.position.set(LAKE.x, .02, LAKE.z); ice.receiveShadow = true; scene.add(ice);
  // Wald (instanziert)
  const forestGeo = [MD.spruceGeometry(3, 8, true), MD.spruceGeometry(7, 11, true)], nearGeo = [MD.spruceGeometry(3, 8), MD.spruceGeometry(7, 11)], fmat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .95 });
  const trees = [[], []]; let seed = 1; const rr = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 1400; i++) {
    const a = rr() * Math.PI * 2, d = 70 + Math.pow(rr(), .6) * 190, x = Math.cos(a) * d, z = Math.sin(a) * d;
    if (Math.hypot(x - LAKE.x, z - LAKE.z) < LAKE.r + 4) continue;
    if (Math.hypot(x - HIDE_V.x, z - HIDE_V.z) < HIDE_V.r - 4) continue;
    if (DORFER.some(dd => { const al = x * Math.cos(dd.a) + z * Math.sin(dd.a); return al > 130 && Math.abs(-x * Math.sin(dd.a) + z * Math.cos(dd.a)) < 10; })) continue;
    if (d > 74 && d < 140 && rr() > .1) continue; // Neustadt: nur wenige Bäume
    { const sa = 2.4; if (d > 125 && x * Math.cos(sa) + z * Math.sin(sa) > 0 && Math.abs(x * Math.sin(sa) - z * Math.cos(sa)) < 11) continue; } // Schlittenbahn frei
    if (HOMES2.some(([hx, hz]) => Math.hypot(x - hx, z - hz) < 9) || Math.hypot(x, z - 88) < 16) continue;
    if (Math.abs(x) < 10 && z < -60 && z > -150) continue; // Schneise Richtung Portal
    if (Math.hypot(x - 82, z - 30) < 22 || Math.hypot(x + 60, z + 95) < 17) continue; // Markt & Eishöhle
    if (Math.abs(x - 41) < 5 && Math.hypot(x, z) < 100 && z > 30 && z < 34) continue;
    trees[i % 2].push([x, z, .7 + rr() * .7, rr() * 6.28]);
  }
  for (let i = 0; i < 220; i++) { const a = rr() * Math.PI * 2, d = HIDE_V.r - 2 + rr() * 22, x = HIDE_V.x + Math.cos(a) * d, z = HIDE_V.z + Math.sin(a) * d; if (Math.abs(Math.atan2(Math.sin(a + .47), Math.cos(a + .47))) < .1) continue; trees[i % 2].push([x, z, 1 + rr() * .6, rr() * 6.28]); } // dichter Wald rund ums Räubertal
  for (const dd of DORFER) for (let i = 0; i < 140; i++) { const a = rr() * Math.PI * 2, d = dd.R + 2 + rr() * 30, x = dd.x + Math.cos(a) * d, z = dd.z + Math.sin(a) * d; const ca = Math.cos(dd.a), sa = Math.sin(dd.a); if (Math.abs(-x * sa + z * ca) < 12 && x * ca + z * sa < dd.r) continue; trees[i % 2].push([x, z, .8 + rr() * .7, rr() * 6.28]); }
  // ein paar Tannen im Dorf
  [[-18, -14], [18, -12], [-44, 0], [46, 4], [-22, 46], [28, 46], [-6, -48], [8, -48], [-54, -2], [54, 12]].forEach(([x, z], i) => trees[i % 2].push([x, z, .8 + (i % 3) * .15, i]));
  const split = [], treeRefs = [];
  trees.forEach((list, k) => { split.push([list.filter(t => Math.hypot(t[0], t[1]) < 95), nearGeo[k], true, k]); split.push([list.filter(t => Math.hypot(t[0], t[1]) >= 95), forestGeo[k], false, k]); });
  split.forEach(([list, geo, shadow, k]) => {
    const im = new THREE.InstancedMesh(geo, fmat, list.length), m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3();
    list.forEach(([x, z, sc, r], i) => { q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), r); s.setScalar(sc); p.set(x, H(x, z) - .2, z); m.compose(p, q, s); im.setMatrixAt(i, m); let circle = null; if (Math.hypot(x, z) < 120) { circle = { x, z, r: .7 * sc }; circles.push(circle); } treeRefs.push({ x, z, sc, ry: r, h: (k ? 11 : 8) * sc, im, i, mat: m.clone(), circle, cr: .7 * sc, geo: nearGeo[k] }); });
    im.castShadow = shadow; im.receiveShadow = true; scene.add(im);
  });
  // Berge im Hintergrund (Fels mit Schnee)
  const rock = new THREE.MeshStandardMaterial({ map: MD.T.stone, color: 0x9aa3b5, roughness: 1, flatShading: true });
  for (let i = 0; i < 18; i++) {
    const a = i / 18 * Math.PI * 2 + .2; if (DORFER.some(dd => Math.abs(Math.atan2(Math.sin(a - dd.a), Math.cos(a - dd.a))) < .3)) continue; const d = 330 + (i % 3) * 40 + 60, hh = 90 + (i * 37 % 60), g = new THREE.ConeGeometry(60 + (i % 4) * 15, hh, 9, 6);
    const pp = g.attributes.position; for (let k = 0; k < pp.count; k++) { const y = pp.getY(k); if (y < hh / 2 - 1) { pp.setX(k, pp.getX(k) * (1 + (hash(k, i) - .5) * .35)); pp.setZ(k, pp.getZ(k) * (1 + (hash(i, k) - .5) * .35)); } }
    g.computeVertexNormals();
    const mtn = new THREE.Mesh(g, rock); mtn.position.set(Math.cos(a) * d, hh / 2 - 10, Math.sin(a) * d); scene.add(mtn);
    const cap = new THREE.Mesh(new THREE.ConeGeometry((60 + (i % 4) * 15) * .45, hh * .45, 9, 2), new THREE.MeshStandardMaterial({ color: 0xf4f8ff, roughness: .9, flatShading: true })); cap.position.set(mtn.position.x, mtn.position.y + hh * .28, mtn.position.z); scene.add(cap);
  }
  // Portal zur Menschenwelt (Nordlicht-Tor)
  const portal = new THREE.Group(); portal.position.copy(PORTAL);
  const pr = new THREE.Mesh(new THREE.TorusGeometry(9, .6, 16, 80), new THREE.MeshStandardMaterial({ color: 0xa6ffe0, emissive: 0x3cffb0, emissiveIntensity: 2.5 })); portal.add(pr);
  const pf = new THREE.Mesh(new THREE.CircleGeometry(8.6, 60), new THREE.MeshBasicMaterial({ color: 0x7affd0, transparent: true, opacity: .25, side: THREE.DoubleSide, depthWrite: false })); portal.add(pf);
  scene.add(portal); anim.portal = portal;
  // Wegweiser-Turm beim Nordlicht-Tor: aus der Luft gut zu sehen, mit leuchtender Laterne
  { const tw = MD.makeTower(16, 'roofGreen', false); const tx = PORTAL.x + 14, tz = PORTAL.z + 4; tw.position.set(tx, H(tx, tz) - .3, tz); scene.add(tw); colliders.push({ x: tx, z: tz, hw: 1.5, hd: 1.5, ry: 0, top: tw.position.y + 18 });
    const lan = new THREE.Mesh(new THREE.OctahedronGeometry(.9, 0), new THREE.MeshStandardMaterial({ color: 0xa6ffe0, emissive: 0x3cffb0, emissiveIntensity: 3 })); lan.position.set(tx, tw.position.y + 23.5, tz); scene.add(lan); anim.beacon = lan;
    const bl = new THREE.PointLight(0x5affc0, 40, 40, 1.6); bl.position.copy(lan.position); scene.add(bl); }
  return { colliders, circles, doors, chimneys, anim, trees: treeRefs, treeMat: fmat };
}

// ---------- Glitzersterne zum Sammeln ----------
export const STAR_SPOTS = [[6, 0, 2], [-20, -40, 1], [44, -12, 1], [-58, 20, 1], [58, 40, 1], [-46, 44, 1.2], [-40, 36, 1], [12, -62, 1], [-30, 70, 1], [40, 70, 1], [82, 0, 2], [-84, -10, 2], [0, -100, 3], [70, -70, 4], [-75, -75, 4], [-100, 40, 5], [100, 50, 5], [30, 20, 1], [-10, 26, 1], [52, 30, 1], [-28, -2, 1], [0, 46, 1.5], [-52, -14, 6.5], [31, -20, 9.5], [0, -36, 11], [-60, -95, 1], [-56, -98, 1.5], [82, 24, 1], [82, 36, 3.2], [-64, -92, 1]];
export function makeStar() {
  const s = new THREE.Shape(); for (let i = 0; i < 10; i++) { const r = i % 2 ? .22 : .55, a = i / 10 * Math.PI * 2 + Math.PI / 2; s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); }
  const g = new THREE.ExtrudeGeometry(s, { depth: .15, bevelEnabled: true, bevelSize: .05, bevelThickness: .05, bevelSegments: 2 }); g.center();
  return new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: 0xffe28a, emissive: 0xffb820, emissiveIntensity: 1.6, metalness: .6, roughness: .3 }));
}

// ---------- Kinderhaus (Streich-Mission), alles 4x vergrössert, damit der Wichtel klein wirkt ----------
export function buildKidHouse(v = 0) {
  const PAL = [[0xe9e1d2, 0x4a5a78, 0x7a2a2a], [0xd8e6ef, 0x7a3a3a, 0x2a4a6a], [0xefe0c8, 0x2f5a3e, 0x6a3a7a], [0xe6dcef, 0x8a6a3a, 0x2a5a4a], [0xf2e8d8, 0x3a3a48, 0x8a5a2a]][Math.abs(v) % 5];
  const scene = new THREE.Scene(), S = 4, colliders = [], circles = [], spots = {};
  scene.background = new THREE.Color(0x10141f); scene.fog = new THREE.Fog(0x10141f, 60, 160);
  const W = 26 * S / 2, D = 18 * S / 2;   // Innenraum 26 x 18 m (Wohnzimmer, Küche, Eingang)
  const floorMat = new THREE.MeshStandardMaterial({ map: MD.photo('woodf', 'd', [9, 6]), normalMap: MD.photo('woodf', 'n', [9, 6]), roughness: .45 }); floorMat.map.needsUpdate = true; floorMat.normalMap.repeat.set(14, 10); floorMat.normalMap.needsUpdate = true;
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(W * 2, D * 2), floorMat); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);
  const wallMat = new THREE.MeshStandardMaterial({ color: PAL[0], roughness: .9 }), wallH = 2.6 * S;
  const wall = (x, z, w, rot) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, wallH), wallMat); m.position.set(x, wallH / 2, z); m.rotation.y = rot; m.receiveShadow = true; scene.add(m); };
  wall(0, -D, W * 2, 0); wall(0, D, W * 2, Math.PI); wall(-W, 0, D * 2, Math.PI / 2); wall(W, 0, D * 2, -Math.PI / 2);
  colliders.push({ x: 0, z: -D - .5, hw: W, hd: .5, ry: 0 }, { x: 0, z: D + .5, hw: W, hd: .5, ry: 0 }, { x: -W - .5, z: 0, hw: .5, hd: D, ry: 0 }, { x: W + .5, z: 0, hw: .5, hd: D, ry: 0 });
  // Sockelleiste
  const base = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .6 });
  [[0, -D + .15, W * 2, .3], [0, D - .15, W * 2, .3]].forEach(([x, z, w, d]) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, .5, d), base); b.position.set(x, .25, z); scene.add(b); });
  const fab = c => new THREE.MeshStandardMaterial({ color: c, roughness: .95 });
  const box = (w, h, d, mat, x, y, z, ry = 0, col = true, r = .25) => { const m = new THREE.Mesh(MD.roundBox(w, h, d, Math.min(r, w / 3, h / 3, d / 3)), mat); m.position.set(x, y, z); m.rotation.y = ry; m.castShadow = m.receiveShadow = true; scene.add(m); if (col) colliders.push({ x, z, hw: w / 2 + .3, hd: d / 2 + .3, ry }); return m; };
  // Sofa
  const sofaM = fab(PAL[1]);
  box(8.5, 1.8, 3.4, sofaM, -18, .9, -26); box(8.5, 3.2, .9, sofaM, -18, 2.2, -27.4, 0, false); box(.9, 2.6, 3.4, sofaM, -22.4, 1.6, -26, 0, false); box(.9, 2.6, 3.4, sofaM, -13.6, 1.6, -26, 0, false);
  for (const x of [-20, -16]) box(2.2, 1.4, 1, fab(0xc4161c), x, 2.6, -26.8, 0, false);
  // Teppich
  const rug = new THREE.Mesh(new THREE.CircleGeometry(9, 48), new THREE.MeshStandardMaterial({ color: PAL[2], roughness: 1 })); rug.rotation.x = -Math.PI / 2; rug.position.set(-18, .03, -14); scene.add(rug);
  // Weihnachtsbaum im Wohnzimmer
  const xt = MD.makeXmasTree(9); xt.position.set(-44, 0, -28); scene.add(xt); circles.push({ x: -44, z: -28, r: 3.4 });
  for (let i = 0; i < 6; i++) { const gf = MD.makeGift([0xc4161c, 0x2a6ad8, 0xd8a62a][i % 3]); gf.userData.isGift = true; gf.scale.setScalar(2.4); gf.position.set(-44 + Math.cos(i) * 4.5, 0, -28 + Math.sin(i) * 4.5 + 2); scene.add(gf); }
  // Esstisch mit Stühlen und Adventskranz
  const woodM = new THREE.MeshStandardMaterial({ map: MD.T.wood, roughness: .6 });
  const table = new THREE.Group(); const top = new THREE.Mesh(MD.roundBox(9, .4, 5.5, .15), woodM); top.position.y = 3; table.add(top);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const l = new THREE.Mesh(new THREE.CylinderGeometry(.18, .14, 3, 10), woodM); l.position.set(sx * 4, 1.5, sz * 2.3); table.add(l); }
  table.position.set(14, 0, -8); table.traverse(o => { if (o.isMesh) { o.castShadow = o.receiveShadow = true; } }); scene.add(table);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) circles.push({ x: 14 + sx * 4, z: -8 + sz * 2.3, r: .5 });
  const chairs = [];
  [[10.5, -12, 0], [17.5, -12, 0], [10.5, -4, Math.PI], [17.5, -4, Math.PI]].forEach(([x, z, r]) => {
    const c = new THREE.Group(); const seat = new THREE.Mesh(MD.roundBox(2.2, .25, 2.2, .08), woodM); seat.position.y = 2; c.add(seat); const back = new THREE.Mesh(MD.roundBox(2.2, 2.4, .2, .08), woodM); back.position.set(0, 3.2, -1); c.add(back);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const l = new THREE.Mesh(new THREE.CylinderGeometry(.1, .1, 2, 8), woodM); l.position.set(sx * .9, 1, sz * .9); c.add(l); }
    c.position.set(x, 0, z); c.rotation.y = r; c.traverse(o => { if (o.isMesh) o.castShadow = true; }); scene.add(c); chairs.push(c);
  });
  const wreath = new THREE.Group(); const wr = new THREE.Mesh(new THREE.TorusGeometry(1.1, .35, 10, 28), fab(0x1f5a2e)); wr.rotation.x = Math.PI / 2; wreath.add(wr);
  const candles = []; for (let i = 0; i < 4; i++) { const a = i / 4 * Math.PI * 2, c = new THREE.Mesh(new THREE.CylinderGeometry(.16, .16, .9, 12), fab(0xb81820)); c.position.set(Math.cos(a) * 1.1, .55, Math.sin(a) * 1.1); wreath.add(c); candles.push(c); }
  wreath.position.set(14, 3.25, -8); scene.add(wreath);
  // Küche: Theke, Kühlschrank, Keksdose
  const kitM = new THREE.MeshStandardMaterial({ color: 0xf4f1ea, roughness: .4 });
  box(16, 3.6, 2.6, kitM, 36, 1.8, -32.5, 0, true, .1); const ctop = box(16.4, .3, 2.9, new THREE.MeshStandardMaterial({ color: 0x3a3a40, roughness: .25, metalness: .1 }), 36, 3.75, -32.5, 0, false, .05);
  box(4.6, 9, 3.4, new THREE.MeshStandardMaterial({ color: 0xdfe3e8, roughness: .25, metalness: .4 }), 47, 4.5, -32, 0, true, .2);
  const jar = new THREE.Mesh(new THREE.CylinderGeometry(.7, .7, 1.4, 20), new THREE.MeshStandardMaterial({ color: 0xffffff, transparent: true, opacity: .5, roughness: .05 })); jar.position.set(32, 4.6, -32.5); scene.add(jar);
  const milk = new THREE.Mesh(new THREE.CylinderGeometry(.45, .45, 1.6, 16), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .4 })); milk.position.set(40, 4.7, -32.5); scene.add(milk);
  // Eingang: Schuhe und Hausschuhe
  const shoes = [];
  [[44, 30, 0x2b2b30], [46.5, 30, 0x2b2b30], [41, 31, 0x8a2a2a], [43, 32, 0x8a2a2a]].forEach(([x, z, c], i) => { const s = new THREE.Mesh(MD.roundBox(1.1, .8, 2.6, .35), fab(c)); s.position.set(x, .4, z); s.rotation.y = (i % 2) * .2; s.castShadow = true; scene.add(s); shoes.push(s); });
  const door = new THREE.Mesh(new THREE.PlaneGeometry(4, 8.4), new THREE.MeshStandardMaterial({ color: 0x5a3a24, roughness: .6 })); door.position.set(44, 4.2, D - .05); door.rotation.y = Math.PI; scene.add(door);
  // Badezimmer-Nische: Toilettenpapier
  box(.4, wallH, 14, wallMat, 30, wallH / 2, 29, 0, true, .05);
  const toilet = new THREE.Group(); const bowl = new THREE.Mesh(new THREE.CylinderGeometry(1.2, .9, 2, 20), kitM); bowl.position.y = 1; toilet.add(bowl); const tank = new THREE.Mesh(MD.roundBox(2.4, 2, 1, .2), kitM); tank.position.set(0, 2.8, -1.1); toilet.add(tank);
  toilet.position.set(24, 0, 33); toilet.traverse(o => { if (o.isMesh) o.castShadow = true; }); scene.add(toilet); circles.push({ x: 24, z: 33, r: 1.4 });
  const roll = new THREE.Mesh(new THREE.CylinderGeometry(.55, .55, 1, 20), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .9 })); roll.rotation.z = Math.PI / 2; roll.position.set(20.6, 3, 33); scene.add(roll);
  // Kinderzimmer-Tür (dahinter schläft das Kind)
  const kd = new THREE.Mesh(new THREE.PlaneGeometry(4, 8.4), new THREE.MeshStandardMaterial({ color: 0xf6f2ea, roughness: .6 })); kd.position.set(-W + .05, 4.2, 18); kd.rotation.y = Math.PI / 2; scene.add(kd);
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(2, .8), new THREE.MeshStandardMaterial({ color: 0x7ad0ff, emissive: 0x204060 })); sign.position.set(-W + .07, 6.2, 18); sign.rotation.y = Math.PI / 2; scene.add(sign);
  const kidLight = new THREE.Mesh(new THREE.PlaneGeometry(4, .25), new THREE.MeshBasicMaterial({ color: 0xffd27a, transparent: true, opacity: 0 })); kidLight.position.set(-W + .08, .15, 18); kidLight.rotation.y = Math.PI / 2; scene.add(kidLight);
  // Wichteltür an der Wand (Start und Ziel)
  const wd = new THREE.Group(); const fr = new THREE.Mesh(MD.roundBox(2.6, 3.6, .4, .15), new THREE.MeshStandardMaterial({ color: 0xc4161c, roughness: .5 })); fr.position.y = 1.8; wd.add(fr);
  const wdoor = new THREE.Mesh(MD.roundBox(2, 3, .2, .1), new THREE.MeshStandardMaterial({ map: MD.T.wood, roughness: .6 })); wdoor.position.set(0, 1.6, .2); wd.add(wdoor);
  const wl = new THREE.Mesh(new THREE.SphereGeometry(.2, 10, 8), new THREE.MeshStandardMaterial({ color: 0xffe2a0, emissive: 0xffb04a, emissiveIntensity: 2.5 })); wl.position.set(1.6, 3.5, .3); wd.add(wl);
  wd.position.set(-4, 0, -D + .3); scene.add(wd);
  // Fenster mit Mondlicht
  const win = new THREE.Mesh(new THREE.PlaneGeometry(10, 7), new THREE.MeshBasicMaterial({ color: 0x1a2a50 })); win.position.set(0, 6, D - .06); win.rotation.y = Math.PI; scene.add(win);
  // Licht: Mond, Baumlichter, Nachtlicht
  scene.add(new THREE.HemisphereLight(0x6a86c8, 0x2a2018, 1.7));
  const lampL = new THREE.PointLight(0xffc080, 90, 45, 1.4); lampL.position.set(-24, 9, -20); scene.add(lampL);
  const kitL = new THREE.PointLight(0xbfd4ff, 60, 40, 1.4); kitL.position.set(36, 9, -24); scene.add(kitL);
  const hallL = new THREE.PointLight(0xffd8a0, 50, 40, 1.4); hallL.position.set(36, 9, 26); scene.add(hallL);
  const moon = new THREE.DirectionalLight(0x9ab8ff, 1.2); moon.position.set(10, 30, 50); moon.castShadow = true; moon.shadow.mapSize.set(1024, 1024); Object.assign(moon.shadow.camera, { left: -60, right: 60, top: 40, bottom: -40, far: 140 }); scene.add(moon);
  const tl = new THREE.PointLight(0xffb060, 120, 40, 1.5); tl.position.set(-44, 6, -26); scene.add(tl);
  const nl = new THREE.PointLight(0xffd8a0, 30, 25, 1.5); nl.position.set(14, 4, -8); scene.add(nl);
  // Streich-Orte
  spots.milch = { name: 'Milch blau färben', pos: new THREE.Vector3(40, 0, -29.5), done: (sc) => { milk.material.color.set(0x3a7aff); } };
  spots.stuehle = { name: 'Stühle umdrehen', pos: new THREE.Vector3(14, 0, -15), done: () => { chairs.forEach(c => { c.rotation.z = Math.PI; c.position.y = 4.2; }); } };
  spots.kranz = { name: 'Rüebli statt Kerzen auf den Adventskranz', pos: new THREE.Vector3(14, 0, -1.5), done: () => { candles.forEach(c => { c.material = new THREE.MeshStandardMaterial({ color: 0xe8701e }); c.geometry = new THREE.ConeGeometry(.2, 1, 10); c.rotation.x = Math.PI; }); } };
  spots.schuhe = { name: 'Nüsse in die Hausschuhe legen', pos: new THREE.Vector3(42, 0, 27.5), done: () => { shoes.forEach(s => { for (let i = 0; i < 3; i++) { const n = new THREE.Mesh(new THREE.SphereGeometry(.25, 8, 6), new THREE.MeshStandardMaterial({ color: 0x8a5a2a })); n.position.set(s.position.x + (i - 1) * .3, .9, s.position.z); scene.add(n); } }); } };
  spots.klopapier = { name: 'Klopapier-Girlande aufhängen', pos: new THREE.Vector3(22, 0, 28), done: () => { const curve = new THREE.CatmullRomCurve3([new THREE.Vector3(20.6, 3, 33), new THREE.Vector3(24, 6, 30), new THREE.Vector3(27, 4, 26), new THREE.Vector3(29.6, 7, 23)]); const tp = new THREE.Mesh(new THREE.TubeGeometry(curve, 40, .25, 6), new THREE.MeshStandardMaterial({ color: 0xffffff })); scene.add(tp); } };
  spots.kekse = { name: 'Kekse naschen und Krümel verteilen', pos: new THREE.Vector3(32, 0, -29.5), done: () => { for (let i = 0; i < 14; i++) { const k = new THREE.Mesh(new THREE.SphereGeometry(.1 + Math.random() * .08, 6, 5), new THREE.MeshStandardMaterial({ color: 0xc8904a })); k.position.set(30 + Math.random() * 5, 3.95, -33 + Math.random() * 1.6); scene.add(k); } jar.scale.y = .6; } };
  spots.brief = { name: 'Brief an die Wichteltür legen', pos: new THREE.Vector3(-4, 0, -D + 3.4), done: () => { const b = new THREE.Mesh(new THREE.PlaneGeometry(1.2, .8), new THREE.MeshStandardMaterial({ color: 0xfff6e0, side: THREE.DoubleSide })); b.rotation.x = -Math.PI / 2; b.position.set(-2.4, .05, -D + 2.4); scene.add(b); } };
  spots.geschenk = { name: 'Geschenke unter dem Baum vertauschen', pos: new THREE.Vector3(-38, 0, -22), done: () => { scene.children.filter(o => o.userData.isGift).forEach(g => g.rotation.y += 1); } };
  // Weitere Streiche (★ = Schwierigkeit)
  const pillowM = fab(0xf0e0c0);
  spots.kissen = { name: 'Kissenburg auf dem Sofa bauen', stars: 2, pos: new THREE.Vector3(-18, 0, -21.5), done: () => { for (let i = 0; i < 5; i++) { const k = new THREE.Mesh(MD.roundBox(2.2, 1, 1.6, .4), i % 2 ? pillowM : fab(0xc4161c)); k.position.set(-20.5 + (i % 3) * 2.3, 2.4 + Math.floor(i / 3) * 1.1, -25.5); k.rotation.y = (i - 2) * .15; k.castShadow = true; scene.add(k); } } };
  spots.kugeln = { name: 'Wackelaugen auf die Christbaumkugeln kleben', stars: 1, pos: new THREE.Vector3(-48, 0, -22), done: () => { for (let i = 0; i < 8; i++) { const a = i * 1.7, h = 2 + i * .8, rr = 3.2 - i * .3; for (const sd of [-1, 1]) { const e = new THREE.Mesh(new THREE.SphereGeometry(.18, 10, 8), fab(0xffffff)); e.position.set(-44 + Math.cos(a) * rr + sd * .2, h, -28 + Math.sin(a) * rr + .2); scene.add(e); } } } };
  spots.kuehl = { name: 'Mini-Schneemann in den Kühlschrank stellen', stars: 2, pos: new THREE.Vector3(45, 0, -28.6), done: () => { const sm = MD.makeSnowman(.35); sm.position.set(44.2, 0, -29.6); scene.add(sm); } };
  spots.tuer = { name: 'Kinderzimmertür als Geschenk einpacken', stars: 3, pos: new THREE.Vector3(-W + 3.2, 0, 14.5), done: () => { const gp = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 8.6), new THREE.MeshStandardMaterial({ map: MD.T.knit || null, color: 0xd82030, roughness: .5 })); gp.position.set(-W + .1, 4.2, 18); gp.rotation.y = Math.PI / 2; scene.add(gp); const bw = new THREE.Mesh(new THREE.TorusKnotGeometry(.6, .18, 40, 8), MD.T && new THREE.MeshStandardMaterial({ color: 0xd8a62a, metalness: .7, roughness: .3 })); bw.position.set(-W + .5, 6.4, 18); scene.add(bw); } };
  spots.mehl = { name: 'Mehl-Fussspuren quer durchs Zimmer', stars: 1, pos: new THREE.Vector3(2, 0, 2), done: () => { for (let i = 0; i < 18; i++) { const f = new THREE.Mesh(new THREE.CircleGeometry(.32, 10), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .8 })); f.rotation.x = -Math.PI / 2; f.scale.y = 1.6; f.position.set(-6 + i * 1.6, .04, 4 + Math.sin(i * .9) * 2 + (i % 2) * .7); scene.add(f); } } };
  spots.socken = { name: 'Socken an die Lampe hängen', stars: 2, pos: new THREE.Vector3(-26, 0, -14), done: () => { for (let i = 0; i < 4; i++) { const sk = new THREE.Mesh(MD.roundBox(.5, 1.4, .3, .12), fab([0xc4161c, 0x2a6ad8, 0x2f8a4e, 0xd8a62a][i])); sk.position.set(-25.6 + i * .7, 7.2, -19.4); sk.castShadow = true; scene.add(sk); } } };
  for (const k in spots) spots[k].stars = spots[k].stars || ({ milch: 1, stuehle: 2, kranz: 2, schuhe: 1, klopapier: 2, kekse: 1, brief: 1, geschenk: 2 }[k] || 1);
  // Stehlampe neben dem Sofa (für die Socken)
  { const lp = new THREE.Mesh(new THREE.CylinderGeometry(.12, .12, 8, 8), new THREE.MeshStandardMaterial({ color: 0x2a2a2a, metalness: .5 })); lp.position.set(-25, 4, -19.4); scene.add(lp); const sh = new THREE.Mesh(new THREE.ConeGeometry(1.4, 1.6, 20, 1, true), new THREE.MeshStandardMaterial({ color: 0xf4e0b0, emissive: 0x6a4a20, side: THREE.DoubleSide })); sh.position.set(-25, 8.2, -19.4); scene.add(sh); circles.push({ x: -25, z: -19.4, r: .7 }); }
  // Knarrende Dielen (dunklere Bretter)
  const creaks = [];
  const crM = new THREE.MeshStandardMaterial({ color: 0x3a2414, roughness: .8, transparent: true, opacity: .55, depthWrite: false });
  [[-8, -6, 7, 2], [6, 10, 2, 7], [26, -12, 7, 2], [-30, 0, 2, 8], [30, 14, 8, 2], [-12, 12, 6, 2]].forEach(([x, z, w, d], i) => { if ((i + Math.abs(v)) % 5 === 4) return; const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), crM); m.rotation.x = -Math.PI / 2; m.position.set(x, .035, z); scene.add(m); creaks.push({ x, z, hw: w / 2, hd: d / 2 }); });
  // Hundekorb (nur bei manchen Familien)
  const hasDog = Math.abs(v) % 2 === 1;
  if (hasDog) { const bk = new THREE.Mesh(new THREE.TorusGeometry(2.4, .7, 10, 24), fab(0x8a5a2a)); bk.rotation.x = -Math.PI / 2; bk.position.set(22, .5, 8); bk.scale.z = .6; scene.add(bk); const cu = new THREE.Mesh(new THREE.CircleGeometry(2.2, 20), fab(0xc4161c)); cu.rotation.x = -Math.PI / 2; cu.position.set(22, .3, 8); scene.add(cu); }
  // Vorhang am Fenster (Versteck)
  const cur = new THREE.Mesh(new THREE.PlaneGeometry(6, wallH - .5, 12, 1), new THREE.MeshStandardMaterial({ color: PAL[1], roughness: 1, side: THREE.DoubleSide })); const cp = cur.geometry.attributes.position; for (let i = 0; i < cp.count; i++) cp.setZ(i, Math.sin(cp.getX(i) * 2.2) * .35); cur.geometry.computeVertexNormals(); cur.position.set(7, (wallH - .5) / 2, D - 1); cur.rotation.y = Math.PI; scene.add(cur);
  const hides = [{ x: 14, z: -8, r: 2.6, n: 'unter dem Tisch' }, { x: 7, z: D - 2, r: 2.6, n: 'hinter dem Vorhang' }, { x: -40, z: -24, r: 2.6, n: 'unter dem Weihnachtsbaum' }, { x: 51, z: -28, r: 2.2, n: 'neben dem Kühlschrank' }, { x: -18, z: -22.6, r: 2.4, n: 'im Schatten vom Sofa' }];
  const parentPath = [[-W + 4, 18], [-30, 10], [-20, -14], [0, -10], [14, -16], [30, -24], [40, 0], [20, 24], [-10, 22], [-W + 4, 18]].map(([x, z]) => new THREE.Vector3(x, 0, z));
  return { hides, parentPath, scene, colliders, circles, spots, start: new THREE.Vector3(-4, 0, -D + 3), exit: new THREE.Vector3(-4, 0, -D + 2.2), kidDoor: new THREE.Vector3(-W + 2, 0, 18), kidLight, W, D, creaks, hasDog, dogBed: new THREE.Vector3(22, 0, 8) };
}

// ---------- Extras je nach Haustyp (eigenes Haus) ----------
function homeExtras(HK, c) {
  const { scene, add, box, wood, colliders, spots, anim, W2, D2, HH, canvasTex } = c, M = (col, o = {}) => new THREE.MeshStandardMaterial({ color: col, roughness: .7, ...o });
  if (HK === 'schrott') { // Schrottbude: Löcher, Kerze, Eimer, Spinnweben
    for (const [x, z, ry] of [[-W2 + .05, -1, Math.PI / 2], [W2 - .05, 1.5, -Math.PI / 2], [1.5, -D2 + .05, 0]]) { const p = new THREE.Mesh(new THREE.PlaneGeometry(.9, .6), new THREE.MeshBasicMaterial({ color: 0x9ab4d8 })); p.position.set(x, 1.8, z); p.rotation.y = ry; scene.add(p); for (const k of [-1, 1]) { const pl = box(1.2, .14, .04, M(0x6a5038)); pl.position.set(x, 1.8 + k * .18, z); pl.rotation.y = ry; pl.rotation.z = k * .25; pl.translateZ(.04); scene.add(pl); } }
    const bucket = new THREE.Mesh(new THREE.CylinderGeometry(.25, .2, .4, 12, 1, true), M(0x7a7a80, { metalness: .6, side: THREE.DoubleSide })); add(bucket, 2.5, .2, 1.5, 0, false);
    const candle = new THREE.Mesh(new THREE.CylinderGeometry(.05, .05, .25, 8), M(0xf2ead8)); add(candle, -1.7, 1.08, 2, 0, false); const fl = new THREE.Mesh(new THREE.ConeGeometry(.03, .08, 6), M(0xffb030, { emissive: 0xff9020, emissiveIntensity: 3 })); add(fl, -1.7, 1.25, 2, 0, false); const pl = new THREE.PointLight(0xffa040, 5, 7, 1.6); pl.position.set(-1.7, 1.6, 2); scene.add(pl); anim.push(t => { pl.intensity = 4 + Math.sin(t * 13) * 1.2; fl.scale.y = 1 + Math.sin(t * 17) * .3; });
    const web = new THREE.Mesh(new THREE.CircleGeometry(.6, 6, 0, Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xdddddd, wireframe: true, transparent: true, opacity: .5 })); web.position.set(-W2 + .05, HH - .05, -D2 + .05); web.rotation.set(0, Math.PI / 4, Math.PI); scene.add(web);
  }
  if (HK === 'gross') { // zweiter Stock: Treppe und Galerie mit Kinderzimmer
    const top = 3.5, gz = -D2 + 2; const gal = box(W2 * 2 - .2, .25, 4, wood); add(gal, 0, top - .12, gz, 0, false); colliders.push({ x: 0, z: gz, hw: W2 - .1, hd: 2, ry: 0, top, under: top - .8 });
    const rail = box(W2 + 5.5, .9, .08, M(0x5a3a24)); add(rail, (5.5 - W2) / 2, top + .45, gz + 2, 0, false); colliders.push({ x: (5.5 - W2) / 2, z: gz + 2.05, hw: (W2 + 5.5) / 2, hd: .1, ry: 0, top: top + 1, under: top - .5 });
    for (let i = 0; i < 25; i++) { const y = (i + 1) * top / 25, z = gz + 2 + 7.4 - i * .3, st = box(1.4, .16, .32, wood); add(st, 7, y - .08, z, 0, false); colliders.push({ x: 7, z, hw: .7, hd: .15, ry: 0, top: y, under: y - .8 }); }
    const kb = new THREE.Group(); const f2 = box(1.4, .4, 2.2, M(0x2a6ad8)); f2.position.y = .2; kb.add(f2); const m2 = box(1.3, .25, 2.1, M(0xf2f2f2)); m2.position.y = .5; kb.add(m2); kb.position.set(-W2 + 1.5, top, gz - .6); scene.add(kb);
    spots.push({ pos: new THREE.Vector3(-W2 + 3, top, gz), label: '🛏️ Im Kinderzimmer oben schlafen', act: 'sleep' });
    const toy = new THREE.Mesh(new THREE.TorusKnotGeometry(.2, .07, 40, 8), M(0xd8a62a, { metalness: .5 })); toy.position.set(-3, top + .4, gz); scene.add(toy); anim.push(t => { toy.rotation.y = t; });
  }
  if (HK === 'villa') { // Kino, Whirlpool, Kronleuchter
    const scr = new THREE.Mesh(new THREE.PlaneGeometry(5, 2.8), new THREE.MeshBasicMaterial({ color: 0x111111 })); scr.position.set(W2 - .1, 2.4, -3); scr.rotation.y = -Math.PI / 2; scene.add(scr);
    const cv = document.createElement('canvas'); cv.width = 256; cv.height = 144; const g = cv.getContext('2d'); const tx = new THREE.CanvasTexture(cv); tx.colorSpace = THREE.SRGBColorSpace; scr.material = new THREE.MeshBasicMaterial({ map: tx });
    let kino = 0; anim.push(t => { if (!scr.userData.on) { if (kino) return; kino = 1; g.fillStyle = '#111'; g.fillRect(0, 0, 256, 144); g.fillStyle = '#888'; g.font = '16px sans-serif'; g.fillText('Wichtel-Kino', 80, 76); tx.needsUpdate = true; return; } kino = 0; if (((t * 20) | 0) % 2) return; g.fillStyle = '#1a2a5a'; g.fillRect(0, 0, 256, 144); g.fillStyle = '#fff'; for (let i = 0; i < 30; i++) g.fillRect((i * 37 + t * 30) % 256, (i * 53 + t * 60) % 144, 2, 2); const x = 128 + Math.sin(t) * 80; g.fillStyle = '#c4161c'; g.beginPath(); g.moveTo(x - 14, 90); g.lineTo(x + 14, 90); g.lineTo(x, 50); g.fill(); g.fillStyle = '#f2c8a0'; g.beginPath(); g.arc(x, 98, 10, 0, 7); g.fill(); g.fillStyle = '#2a6a3e'; g.fillRect(x - 12, 106, 24, 22); g.fillStyle = '#fff'; g.fillRect(0, 128, 256, 16); tx.needsUpdate = true; });
    const sofa = new THREE.Group(); const s1 = box(3.6, .5, 1.2, M(0x8a1a2a)); s1.position.y = .4; sofa.add(s1); const s2 = box(3.6, .9, .3, M(0x8a1a2a)); s2.position.set(0, .9, .55); sofa.add(s2); add(sofa, W2 - 6, 0, -3, -Math.PI / 2, true, .7, 1.8); sofa.rotation.y = Math.PI / 2;
    spots.push({ pos: new THREE.Vector3(W2 - 4.3, 0, -3), label: '🎬 Kino-Film schauen', act: 'kino', scr });
    const wp = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 1.6, .8, 32), M(0xf2f2f2, { roughness: .3 })); add(wp, -W2 + 3, .4, -D2 + 3, 0, true, 1.6, 1.6); const wat = new THREE.Mesh(new THREE.CircleGeometry(1.45, 32), M(0x4ac0e8, { roughness: .05, metalness: .2, emissive: 0x1a4a6a, emissiveIntensity: .4 })); wat.rotation.x = -Math.PI / 2; wat.position.set(-W2 + 3, .78, -D2 + 3); scene.add(wat);
    const bub = []; for (let i = 0; i < 24; i++) { const b = new THREE.Mesh(new THREE.SphereGeometry(.05, 6, 4), M(0xffffff, { transparent: true, opacity: .7 })); b.userData.a = i * 2.6; scene.add(b); bub.push(b); } anim.push(t => { for (const b of bub) { const a = b.userData.a, r = (a * .37) % 1.3; b.position.set(-W2 + 3 + Math.cos(a + t * .3) * r, .8 + ((t * .8 + a) % .3), -D2 + 3 + Math.sin(a + t * .3) * r); } });
    spots.push({ pos: new THREE.Vector3(-W2 + 3, 0, -D2 + 5.1), label: '🛁 In den Whirlpool', act: 'whirl' });
    const ch = new THREE.Group(); for (let i = 0; i < 8; i++) { const cr = new THREE.Mesh(new THREE.OctahedronGeometry(.12), M(0xffffff, { emissive: 0xfff0c0, emissiveIntensity: 1.5, metalness: .9, roughness: .1 })); cr.position.set(Math.cos(i * .8) * .6, -.3, Math.sin(i * .8) * .6); ch.add(cr); } ch.position.set(0, HH - .4, 0); scene.add(ch); const cl = new THREE.PointLight(0xfff0d0, 16, 18, 1.3); cl.position.set(0, HH - 1, 0); scene.add(cl);
    const gold = box(1.2, 1.6, .6, M(0xd8a62a, { metalness: .9, roughness: .25 })); add(gold, 0, .8, -D2 + .5, 0, true, .6, .3);
  }
}

// ---------- Begehbare Häuser (Innenräume) ----------
function canvasTex(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d')); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; }
export const HOMEREF = {};
export const HOUSE = { kind: 'normal' };
export const HOUSE_SIZE = { schrott: [5, 4, 3], klein: [7, 5.5, 3.6], normal: [9, 7, 4.2], gross: [11, 8, 7.4], villa: [14, 10, 5] };
export function buildInterior(type, name) {
  const HK = type === 'home' ? HOUSE.kind : null, HSZ = HK && HOUSE_SIZE[HK];
  const scene = new THREE.Scene(), colliders = [], circles = [], W2 = HSZ ? HSZ[0] : type === 'mall' ? 14 : type === 'bank' || type === 'polizei' ? 12 : 9, D2 = HSZ ? HSZ[1] : type === 'mall' ? 10 : type === 'bank' || type === 'polizei' ? 8 : 7, HH = HSZ ? HSZ[2] : type === 'mall' ? 5.5 : 4.2;
  scene.background = new THREE.Color(0x1a120c); scene.fog = new THREE.Fog(0x1a120c, 20, 40);
  const floorMat = new THREE.MeshStandardMaterial({ map: MD.T.wood.clone(), roughness: .6 }); floorMat.map.repeat.set(5, 4); floorMat.map.needsUpdate = true;
  const fl = new THREE.Mesh(new THREE.PlaneGeometry(W2 * 2, D2 * 2), floorMat); fl.rotation.x = -Math.PI / 2; fl.receiveShadow = true; scene.add(fl);
  const HS = /^[nh]x?\d/.test(type) ? [...type].reduce((a, c) => a * 31 + c.charCodeAt(0), 7) : 0;
  let wallKey = { baufirma: 'wood', bank: 'woodCream', juwelier: 'woodBlue', polizei: 'woodBlue', mall: 'woodCream', markt: 'woodCream', baeckerei: 'brick', werkstatt: 'wood', schule: 'woodCream', post: 'woodBlue', cafe: 'woodCream', bib: 'wood', home: 'woodRed' }[type] || (HS ? ['woodCream', 'woodBlue', 'woodRed', 'wood', 'brick'][HS % 5] : 'wood');
  if (HK) wallKey = { schrott: 'wood', klein: 'woodRed', normal: 'woodRed', gross: 'woodBlue', villa: 'woodCream' }[HK];
  const wm = new THREE.MeshStandardMaterial({ map: MD.T[wallKey].clone(), roughness: .85 }); wm.map.repeat.set(4, 1.4); wm.map.needsUpdate = true;
  const wall = (x, z, w, ry) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, HH), wm); m.position.set(x, HH / 2, z); m.rotation.y = ry; m.receiveShadow = true; scene.add(m); };
  wall(0, -D2, W2 * 2, 0); wall(0, D2, W2 * 2, Math.PI); wall(-W2, 0, D2 * 2, Math.PI / 2); wall(W2, 0, D2 * 2, -Math.PI / 2);
  const ceil = new THREE.Mesh(new THREE.PlaneGeometry(W2 * 2, D2 * 2), new THREE.MeshStandardMaterial({ color: 0x5a3a24, roughness: .9 })); ceil.rotation.x = Math.PI / 2; ceil.position.y = HH; scene.add(ceil);
  for (let x = -W2 + 1.5; x < W2; x += 3) { const b = new THREE.Mesh(new THREE.BoxGeometry(.3, .3, D2 * 2), new THREE.MeshStandardMaterial({ color: 0x3a2414 })); b.position.set(x, HH - .15, 0); scene.add(b); }
  colliders.push({ x: 0, z: -D2 - .5, hw: W2, hd: .5, ry: 0 }, { x: 0, z: D2 + .5, hw: W2, hd: .5, ry: 0 }, { x: -W2 - .5, z: 0, hw: .5, hd: D2, ry: 0 }, { x: W2 + .5, z: 0, hw: .5, hd: D2, ry: 0 });
  const wood = new THREE.MeshStandardMaterial({ map: MD.T.wood, roughness: .7 }), dark = new THREE.MeshStandardMaterial({ color: 0x3a2414, roughness: .8 });
  const add = (mesh, x, y, z, ry = 0, col = true, hw, hd) => { mesh.position.set(x, y, z); mesh.rotation.y = ry; mesh.traverse(o => { if (o.isMesh) { o.castShadow = o.receiveShadow = true; } }); scene.add(mesh); if (col) colliders.push({ x, z, hw: hw || .6, hd: hd || .6, ry }); return mesh; };
  const box = (w, h, d, mat, r = .06) => new THREE.Mesh(MD.roundBox(w, h, d, Math.min(r, w / 3, h / 3, d / 3)), mat);
  // Tür (Ausgang) vorne
  const door = box(1.6, 2.6, .15, new THREE.MeshStandardMaterial({ color: 0x5a2e18, roughness: .6 })); door.position.set(0, 1.3, D2 - .08); scene.add(door);
  const mat = new THREE.Mesh(new THREE.PlaneGeometry(2, 1.2), new THREE.MeshStandardMaterial({ color: 0x8a1e1e, roughness: 1 })); mat.rotation.x = -Math.PI / 2; mat.position.set(0, .02, D2 - 1); scene.add(mat);
  // Fenster mit Nordlicht draussen
  const sky = canvasTex(128, 96, g => { const gr = g.createLinearGradient(0, 0, 0, 96); gr.addColorStop(0, '#061030'); gr.addColorStop(1, '#1f4a70'); g.fillStyle = gr; g.fillRect(0, 0, 128, 96); g.fillStyle = 'rgba(80,255,170,.35)'; g.beginPath(); g.moveTo(0, 40); g.bezierCurveTo(40, 10, 80, 50, 128, 20); g.lineTo(128, 34); g.bezierCurveTo(80, 64, 40, 24, 0, 54); g.fill(); g.fillStyle = '#fff'; for (let i = 0; i < 25; i++) g.fillRect(Math.random() * 128, Math.random() * 50, 1, 1); });
  for (const x of [-5, 5]) { const w = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 1.4), new THREE.MeshBasicMaterial({ map: sky })); w.position.set(x, 2.3, -D2 + .02); scene.add(w); const fr = box(2, .12, .2, dark); fr.position.set(x, 1.55, -D2 + .1); scene.add(fr); }
  // Licht
  scene.add(new THREE.HemisphereLight(0xffe2c0, 0x3a2414, 1.1));
  const lamp = new THREE.PointLight(0xffc080, 40, 26, 1.3); lamp.position.set(0, HH - .6, 0); scene.add(lamp);
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(.25, 12, 10), new THREE.MeshStandardMaterial({ color: 0xfff2c0, emissive: 0xffc060, emissiveIntensity: 3 })); bulb.position.copy(lamp.position); scene.add(bulb);
  let station = new THREE.Vector3(0, 0, -3), stationLabel = 'Arbeiten', host = new THREE.Vector3(3, 0, -3.5), anim = []; const spots = [];
  if (type === 'baeckerei') {
    const oven = new THREE.Group(); const body = box(3.2, 2.6, 2, new THREE.MeshStandardMaterial({ map: MD.T.brick, roughness: .9 }), .2); body.position.y = 1.3; oven.add(body); const mouth = new THREE.Mesh(new THREE.CircleGeometry(.6, 24, 0, Math.PI), new THREE.MeshStandardMaterial({ color: 0xff7a20, emissive: 0xff5a10, emissiveIntensity: 2.5 })); mouth.position.set(0, .9, 1.01); oven.add(mouth); anim.push(t => { mouth.material.emissiveIntensity = 2 + Math.sin(t * 9) * .6 + Math.sin(t * 23) * .3; });
    const fire = new THREE.PointLight(0xff6a20, 12, 8, 1.5); fire.position.set(0, 1, 1.6); oven.add(fire); add(oven, 0, 0, -5.8, 0, true, 1.7, 1.1);
    station.set(0, 0, -3.6); stationLabel = 'Plätzchen in den Ofen schieben';
    const counter = box(5, 1.1, 1.2, wood); add(counter, 4.5, .55, 1, 0, true, 2.6, .7);
    for (let i = 0; i < 8; i++) { const br = new THREE.Mesh(new THREE.CapsuleGeometry(.18, .5, 4, 10), new THREE.MeshStandardMaterial({ color: 0xc98a3a, roughness: .7 })); br.rotation.z = Math.PI / 2; br.position.set(2.6 + i * .5, 1.3, 1 + (i % 2) * .25); scene.add(br); }
    for (const z of [-3, 0, 3]) { const sh = box(.6, 2.8, 2.2, wood); add(sh, -8.4, 1.4, z, 0, true, .4, 1.2); for (let k = 0; k < 3; k++) { const ck = new THREE.Mesh(new THREE.CylinderGeometry(.18, .18, .06, 14), new THREE.MeshStandardMaterial({ color: 0xb8742a })); ck.position.set(-8.1, .7 + k * .8, z); scene.add(ck); } }
    const flour = new THREE.Mesh(new THREE.CylinderGeometry(.5, .45, 1, 14), new THREE.MeshStandardMaterial({ color: 0xe8dcc0, roughness: 1 })); add(flour, 3, .5, -5.5, 0, true, .5, .5);
  } else if (type === 'werkstatt') {
    for (const [x, z] of [[-4, -3], [4, -3], [-4, 2], [4, 2]]) { const bench = new THREE.Group(); const top = box(3, .15, 1.4, wood); top.position.y = 1; bench.add(top); for (const sx of [-1.3, 1.3]) for (const sz of [-.55, .55]) { const l = new THREE.Mesh(new THREE.BoxGeometry(.12, 1, .12), dark); l.position.set(sx, .5, sz); bench.add(l); } const toy = MD.makeGift([0xc4161c, 0x2a6ad8, 0xd8a62a, 0x2f8a4e][(x + z + 20) % 4]); toy.position.set(.6, 1.08, 0); bench.add(toy); const train = box(.7, .4, .3, new THREE.MeshStandardMaterial({ color: 0x2a6ad8, roughness: .4 })); train.position.set(-.6, 1.3, 0); bench.add(train); add(bench, x, 0, z, 0, true, 1.6, .8); }
    station.set(0, 0, -3); stationLabel = 'Spielzeug zusammenbauen';
    const rack = box(6, 2.5, .3, dark); add(rack, 0, 1.25, -6.7, 0, true, 3, .3);
    for (let i = 0; i < 6; i++) { const tool = new THREE.Mesh(new THREE.BoxGeometry(.08, .7, .08), new THREE.MeshStandardMaterial({ color: 0x9aa3b5, metalness: .8, roughness: .3 })); tool.position.set(-2.5 + i, 1.6, -6.5); scene.add(tool); }
    const belt = box(8, .5, 1, new THREE.MeshStandardMaterial({ color: 0x2b2b30, roughness: .6 })); add(belt, 0, .6, 5, 0, true, 4, .6);
    const gifts = []; for (let i = 0; i < 6; i++) { const g = MD.makeGift([0xc4161c, 0x2a6ad8, 0xd8a62a][i % 3]); g.scale.setScalar(.7); g.position.set(-4 + i * 1.5, .85, 5); scene.add(g); gifts.push(g); } anim.push((t, dt) => gifts.forEach(g => { g.position.x += dt * .8; if (g.position.x > 4) g.position.x = -4; }));
  } else if (type === 'schule') {
    const board = new THREE.Mesh(new THREE.PlaneGeometry(6, 2.2), new THREE.MeshStandardMaterial({ map: canvasTex(512, 188, g => { g.fillStyle = '#1f3a2a'; g.fillRect(0, 0, 512, 188); g.fillStyle = '#e9f1e0'; g.font = '30px Georgia'; g.fillText('Regel 1: Nie erwischen lassen!', 20, 50); g.fillText('7 × 8 = 56', 20, 100); g.fillText('Nordpol = 90° Nord', 20, 150); }), roughness: .9 }));
    board.position.set(0, 2.3, -D2 + .05); scene.add(board);
    for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) { const desk = new THREE.Group(); const top = box(1.3, .1, .8, wood); top.position.y = .8; desk.add(top); const l = new THREE.Mesh(new THREE.BoxGeometry(.1, .8, .6), dark); l.position.set(0, .4, 0); desk.add(l); const book = box(.4, .08, .3, new THREE.MeshStandardMaterial({ color: [0xc4161c, 0x2a6ad8, 0x2f8a4e][(r + c) % 3] }), .02); book.position.set(.2, .9, 0); desk.add(book); add(desk, -4.5 + c * 3, 0, -1 + r * 2.2, 0, true, .7, .45); }
    station.set(0, 0, -4); stationLabel = 'Unterricht beginnen';
    const globe = new THREE.Mesh(new THREE.SphereGeometry(.45, 20, 14), new THREE.MeshStandardMaterial({ color: 0x3a7ad8, roughness: .5 })); globe.position.set(6, 1.4, -5); scene.add(globe); anim.push((t, dt) => { globe.rotation.y += dt * .5; });
  } else if (type === 'post') {
    for (let i = 0; i < 6; i++) { const sack = new THREE.Mesh(new THREE.SphereGeometry(.6, 14, 10), new THREE.MeshStandardMaterial({ color: 0x8a6a3e, roughness: 1 })); sack.scale.set(1, 1.2, 1); sack.position.set(-7 + i * .9, .6, -5.5 + (i % 2) * .6); scene.add(sack); }
    circles.push({ x: -5, z: -5.3, r: 2.6 });
    const shelf = box(.5, 3, 8, wood); add(shelf, 8.4, 1.5, 0, 0, true, .4, 4);
    for (let i = 0; i < 30; i++) { const l = new THREE.Mesh(new THREE.BoxGeometry(.05, .3, .45), new THREE.MeshStandardMaterial({ color: 0xfff6e0 })); l.position.set(8.1, .5 + (i % 5) * .55, -3.5 + Math.floor(i / 5) * 1.3); scene.add(l); }
    const desk = box(4, 1.1, 1.4, wood); add(desk, 0, .55, -3.5, 0, true, 2.1, .8); station.set(0, 0, -2); stationLabel = 'Wunschzettel sortieren';
  } else if (type === 'cafe') {
    const counter = box(6, 1.1, 1.2, wood); add(counter, 0, .55, -5, 0, true, 3.1, .7); station.set(0, 0, -3.6); stationLabel = 'Bestellen';
    for (const [x, z] of [[-5, 0], [5, 0], [-5, 4], [5, 4], [0, 2]]) { const t = new THREE.Group(); const top = new THREE.Mesh(new THREE.CylinderGeometry(.7, .7, .08, 20), wood); top.position.y = .8; t.add(top); const leg = new THREE.Mesh(new THREE.CylinderGeometry(.08, .1, .8, 8), dark); leg.position.y = .4; t.add(leg); const cup = new THREE.Mesh(new THREE.CylinderGeometry(.1, .08, .18, 12), new THREE.MeshStandardMaterial({ color: 0xffffff })); cup.position.set(.2, .93, 0); t.add(cup); add(t, x, 0, z, 0, false); circles.push({ x, z, r: .8 }); }
    const steam = []; for (let i = 0; i < 3; i++) { const s = new THREE.Mesh(new THREE.SphereGeometry(.12, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .3 })); scene.add(s); steam.push(s); } anim.push(t => steam.forEach((s, i) => { const k = (t * .5 + i / 3) % 1; s.position.set(.2 + Math.sin(k * 6) * .05, 1.05 + k * .8, 2); s.material.opacity = .35 * (1 - k); s.scale.setScalar(1 + k * 2); }));
  } else if (type === 'bib') {
    for (let i = 0; i < 4; i++) { const sh = new THREE.Group(); const fr = box(4, 3.4, .5, dark); fr.position.y = 1.7; sh.add(fr); for (let r = 0; r < 4; r++) for (let k = 0; k < 14; k++) { const b = new THREE.Mesh(new THREE.BoxGeometry(.2, .55 + (k % 3) * .08, .35), new THREE.MeshStandardMaterial({ color: [0x8a1e1e, 0x1f4a7a, 0x2f6a3e, 0xb8862a, 0x5a3a7a][(k + r + i) % 5], roughness: .8 })); b.position.set(-1.6 + k * .24, .55 + r * .8, .2); sh.add(b); } add(sh, -6 + (i % 2) * 12, 0, -2.5 + Math.floor(i / 2) * 5, Math.PI / 2 * (i % 2 ? -1 : 1), true, .4, 2.1); }
    const desk = box(3, .9, 1.4, wood); add(desk, 0, .45, -4, 0, true, 1.6, .8); station.set(0, 0, -2.6); stationLabel = 'Wichtel-Wissen lesen';
  } else if (type === 'markt') {
    // Supermarkt: Regale mit echten Produkten, Kasse vorne rechts
    const shelfM = new THREE.MeshStandardMaterial({ color: 0xe8e4dc, roughness: .6 }), metal = new THREE.MeshStandardMaterial({ color: 0x9aa3b0, metalness: .7, roughness: .35 });
    const GOODS = [['milch', 0xf4f8ff], ['brot', 0xc98a3a], ['eier', 0xf0e2c0], ['mehl', 0xe8dcc0], ['zucker', 0xffffff], ['reis', 0xf2eee0], ['aepfel', 0xd8302a], ['rueebli', 0xf08a20], ['kaese', 0xf2c84a], ['schoggi', 0x5a2e1a], ['zimt', 0x8a4a20], ['kakao', 0x6a3a22]];
    let gi = 0;
    for (const z of [-4.2, -.6, 3]) {
      const sh = new THREE.Group(); const back = box(9, 2.2, .3, shelfM); back.position.y = 1.1; sh.add(back);
      for (const y of [.35, .95, 1.55]) for (const sd of [-1, 1]) { const b = box(9, .06, .55, metal, .02); b.position.set(0, y, sd * .45); sh.add(b); }
      add(sh, -2.2, 0, z, 0, true, 4.6, .8);
      for (let k = 0; k < 4; k++) { const [id, col] = GOODS[gi++]; const x0 = -2.2 - 4.5 + k * 2.25 + .4; const pm = new THREE.MeshStandardMaterial({ color: col, roughness: .5 });
        for (const y of [.35, .95, 1.55]) for (const sd of [-1, 1]) for (let j = 0; j < 4; j++) { const it = id === 'milch' || id === 'kakao' ? new THREE.Mesh(new THREE.BoxGeometry(.16, .32, .16), pm) : id === 'aepfel' ? new THREE.Mesh(new THREE.SphereGeometry(.1, 8, 6), pm) : id === 'rueebli' ? new THREE.Mesh(new THREE.ConeGeometry(.06, .3, 6), pm) : new THREE.Mesh(new THREE.BoxGeometry(.3, .22, .18), pm); it.position.set(x0 + j * .38, y + .15, z + sd * .45); if (id === 'rueebli') it.rotation.z = Math.PI / 2; scene.add(it); }
        const tag = new THREE.Mesh(new THREE.PlaneGeometry(1.6, .35), new THREE.MeshBasicMaterial({ map: canvasTex(256, 56, g => { g.fillStyle = '#ffd200'; g.fillRect(0, 0, 256, 56); g.fillStyle = '#1a1a1a'; g.font = 'bold 30px system-ui'; g.textAlign = 'center'; g.fillText(MARKT_NAMES[id], 128, 38); }) }));
        tag.position.set(x0 + .6, 2.35, z + .17); scene.add(tag); const tag2 = tag.clone(); tag2.rotation.y = Math.PI; tag2.position.z = z - .17; scene.add(tag2);
        spots.push({ pos: new THREE.Vector3(x0 + .6, 0, z + 1.35), label: MARKT_NAMES[id] + ' in den Korb', act: 'pick', item: id }); }
    }
    const kasse = new THREE.Group(); const kb = box(1.2, 1, 3, new THREE.MeshStandardMaterial({ color: 0x2a6ad8, roughness: .5 })); kb.position.y = .5; kasse.add(kb); const belt = box(1.1, .05, 2.2, new THREE.MeshStandardMaterial({ color: 0x1a1a1a })); belt.position.set(0, 1.02, .3); kasse.add(belt); const scr = box(.5, .4, .06, new THREE.MeshStandardMaterial({ color: 0x0a1a2a, emissive: 0x2a8aff, emissiveIntensity: .8 })); scr.position.set(.2, 1.4, -1); kasse.add(scr);
    add(kasse, 6.2, 0, 3.4, 0, true, .7, 1.6); host.set(7.6, 0, 3.4);
    spots.push({ pos: new THREE.Vector3(4.9, 0, 3.4), label: 'An der Kasse bezahlen', act: 'pay' });
    const cart = new THREE.Group(); const cb = box(.8, .5, 1.2, metal, .03); cb.position.y = .7; cart.add(cb); for (const sx of [-.3, .3]) for (const sz of [-.45, .45]) { const w = new THREE.Mesh(new THREE.CylinderGeometry(.08, .08, .06, 10), dark); w.rotation.z = Math.PI / 2; w.position.set(sx, .08, sz); cart.add(w); } add(cart, 6.5, 0, -1, .3, true, .5, .7);
    station.set(99, 0, 99); stationLabel = '';
  } else if (type === 'home') {
    const kx = W2 / 9, kz = D2 / 7, A = (m, x, y, z, ry, c, hw, hd) => add(m, x * kx, y, z * kz, ry, c, hw, hd), SV = (x, y, z) => new THREE.Vector3(x * kx, y, z * kz);
    // Küche: Kühlschrank, Herd, Esstisch
    const fridge = box(1.1, 2.2, 1, new THREE.MeshStandardMaterial({ color: 0xf2f4f6, roughness: .3, metalness: .2 })); A(fridge, -8.3, 1.1, 1, Math.PI / 2, true, .6, .6);
    const stove = new THREE.Group(); const sb = box(1.1, .95, 1.1, new THREE.MeshStandardMaterial({ color: 0xe8e8ea, roughness: .4 })); sb.position.y = .47; stove.add(sb); for (const [px, pz] of [[-.25, -.25], [.25, -.25], [-.25, .25], [.25, .25]]) { const pl = new THREE.Mesh(new THREE.CylinderGeometry(.17, .17, .02, 16), new THREE.MeshStandardMaterial({ color: 0x2a2a2a, emissive: 0xff3010, emissiveIntensity: .25 })); pl.position.set(px, .96, pz); stove.add(pl); } const pot = new THREE.Mesh(new THREE.CylinderGeometry(.2, .18, .22, 14), new THREE.MeshStandardMaterial({ color: 0x9aa3b0, metalness: .8, roughness: .3 })); pot.position.set(.25, 1.08, -.25); stove.add(pot); A(stove, -8.3, 0, 3, Math.PI / 2, true, .6, .6);
    const table = new THREE.Group(); const tt = box(2.4, .1, 1.4, wood); tt.position.y = .9; table.add(tt); for (const sx of [-1, 1]) for (const sz of [-.55, .55]) { const lg = box(.1, .9, .1, wood); lg.position.set(sx * 1.05, .45, sz); table.add(lg); } for (const sx of [-.7, .7]) { const ch = box(.6, .08, .6, wood); ch.position.set(sx, .5, 1.1); table.add(ch); } A(table, -3, 0, 3.5, 0, true, 1.3, .8);
    spots.push({ pos: SV(-7.2, 0, 1), label: 'Kühlschrank öffnen', act: 'fridge' }, { pos: SV(-7.2, 0, 3), label: 'Kochen', act: 'cook' }, { pos: SV(-3, 0, 5), label: 'Am Tisch essen', act: 'eat' }, { pos: SV(-6.5, 0, -2.4), label: 'Schlafen', act: 'sleep' }, { pos: SV(4.5, 0, 4.5), label: '🛋️ Haus einrichten', act: 'furnish' });
    const bed = new THREE.Group(); const fr = box(2, .5, 3, wood); fr.position.y = .25; bed.add(fr); const mat2 = box(1.8, .3, 2.8, new THREE.MeshStandardMaterial({ map: MD.T.knit, roughness: 1 })); mat2.position.y = .6; bed.add(mat2); const pil = box(1.2, .25, .5, new THREE.MeshStandardMaterial({ color: 0xffffff }), .12); pil.position.set(0, .85, -1.1); bed.add(pil); A(bed, -6.5, 0, -4.5, 0, true, 1.1, 1.6);
    const fp = new THREE.Group(); const st = box(2.6, 2.4, 1, new THREE.MeshStandardMaterial({ map: MD.T.stone, roughness: .9 }), .1); st.position.y = 1.2; fp.add(st); const fire = new THREE.Mesh(new THREE.ConeGeometry(.35, .8, 8), new THREE.MeshStandardMaterial({ color: 0xff7a20, emissive: 0xff5a10, emissiveIntensity: 3 })); fire.position.set(0, .7, .45); fp.add(fire); const fl2 = new THREE.PointLight(0xff7a30, 14, 9, 1.5); fl2.position.set(0, 1, 1.2); fp.add(fl2); if (HK !== 'schrott') A(fp, 4, 0, -6.3, 0, true, 1.4, .6); anim.push(t => { fire.scale.y = 1 + Math.sin(t * 11) * .2; fl2.intensity = 12 + Math.sin(t * 17) * 3; });
    const ward = box(2, 3, .9, new THREE.MeshStandardMaterial({ map: MD.T.woodRed, roughness: .8 })); A(ward, 7.5, 1.5, -3, -Math.PI / 2, true, .5, 1.1); station.set(6 * kx, 0, -3 * kz); stationLabel = 'Kleiderschrank öffnen';
    const rug = new THREE.Mesh(new THREE.CircleGeometry(2, 32), new THREE.MeshStandardMaterial({ color: 0x2a5a3a, roughness: 1 })); rug.rotation.x = -Math.PI / 2; rug.position.set(0, .02, 0); scene.add(rug);
    spots.push({ pos: new THREE.Vector3(2.6, 0, D2 - 1.2), label: '🔑 Haustür ab- oder aufschliessen', act: 'lock' });
    homeExtras(HK, { scene, add, box, wood, colliders, circles, spots, anim, W2, D2, HH, wm, canvasTex });
  }
  if (HS) { // Wohnhaus eines Bewohners: Stube mit Sofa, Tisch, Kamin, Bäumchen, Regal, Bett
    const pal = [0x8a2a2a, 0x2a5a3a, 0x2a4a7a, 0x7a5a2a, 0x5a3a6a], cl = new THREE.MeshStandardMaterial({ color: pal[HS % 5], roughness: .95 }), wd = new THREE.MeshStandardMaterial({ map: MD.T.wood, roughness: .7 });
    const sofa = new THREE.Group(); const s1 = box(3.4, .55, 1.3, cl, .2); s1.position.y = .45; sofa.add(s1); const s2 = box(3.4, 1, .35, cl, .15); s2.position.set(0, 1, -.5); sofa.add(s2); for (const sx of [-1.6, 1.6]) { const a = box(.35, .75, 1.3, cl, .12); a.position.set(sx, .6, 0); sofa.add(a); } add(sofa, 4, 0, -5.5, 0, true, 1.8, .7); spots.push({ pos: new THREE.Vector3(4, 0, -3.8), label: '🛋️ Auf dem Sofa übernachten', act: 'sofasleep' }); spots.push({ pos: new THREE.Vector3(-6, 0, 2), label: '🗄️ Schubladen durchsuchen', act: 'schublade' });
    const table = new THREE.Group(); const tt = box(2, .1, 1.2, wd); tt.position.y = .85; table.add(tt); for (const sx of [-.85, .85]) for (const sz of [-.45, .45]) { const lg = box(.09, .85, .09, wd); lg.position.set(sx, .42, sz); table.add(lg); } const cup = new THREE.Mesh(new THREE.CylinderGeometry(.09, .08, .16, 12), new THREE.MeshStandardMaterial({ color: 0xffffff })); cup.position.set(.3, .98, 0); table.add(cup); const cookies = new THREE.Mesh(new THREE.CylinderGeometry(.22, .22, .04, 16), new THREE.MeshStandardMaterial({ color: 0xc8904a })); cookies.position.set(-.3, .93, .1); table.add(cookies); add(table, -2, 0, 1, 0, true, 1.1, .7);
    const tr = MD.makeXmasTree(3.2); add(tr, 7.4, 0, -5.4, 0, true, .8, .8);
    const fp = new THREE.Group(); const st = box(2.4, 2.2, .9, new THREE.MeshStandardMaterial({ map: MD.T.stone, roughness: .9 }), .1); st.position.y = 1.1; fp.add(st); const fire = new THREE.Mesh(new THREE.ConeGeometry(.3, .7, 8), new THREE.MeshStandardMaterial({ color: 0xff7a20, emissive: 0xff5a10, emissiveIntensity: 3 })); fire.position.set(0, .6, .42); fp.add(fire); const fl2 = new THREE.PointLight(0xff7a30, 12, 9, 1.5); fl2.position.set(0, 1, 1.1); fp.add(fl2); add(fp, -4.5, 0, -6.4, 0, true, 1.3, .5); anim.push(tt2 => { fire.scale.y = 1 + Math.sin(tt2 * 9) * .12; fl2.intensity = 10 + Math.sin(tt2 * 13) * 2; });
    const shelf = new THREE.Group(); const sh = box(.5, 2.6, 2.4, wd); sh.position.y = 1.3; shelf.add(sh); for (let r = 0; r < 4; r++) for (let k = 0; k < 6; k++) { const b = box(.3, .45, .14, new THREE.MeshStandardMaterial({ color: pal[(k + r + HS) % 5] })); b.position.set(.22, .5 + r * .6, -1 + k * .38); shelf.add(b); } add(shelf, -8.6, 0, -2, 0, true, .3, 1.2);
    const bed = new THREE.Group(); const fr = box(2, .5, 3, wd); fr.position.y = .25; bed.add(fr); const mt = box(1.8, .3, 2.8, new THREE.MeshStandardMaterial({ map: MD.T.knit, roughness: 1 })); mt.position.y = .6; bed.add(mt); add(bed, 6.8, 0, 3.6, 0, true, 1.1, 1.6);
    const rug = new THREE.Mesh(new THREE.CircleGeometry(2.2, 32), new THREE.MeshStandardMaterial({ color: pal[(HS + 2) % 5], roughness: 1 })); rug.rotation.x = -Math.PI / 2; rug.position.set(-2, .02, 1); scene.add(rug);
    station.set(-2, 0, 2.6); stationLabel = '☕ Plaudern und Kakao trinken'; host.set(-2, 0, -.4);
  }
  const metal = new THREE.MeshStandardMaterial({ color: 0xb8c0c8, metalness: .85, roughness: .3 }), glass = new THREE.MeshStandardMaterial({ color: 0xcfeaff, transparent: true, opacity: .28, roughness: .05, metalness: .1 }), goldM = new THREE.MeshStandardMaterial({ color: 0xffc83a, metalness: 1, roughness: .25, emissive: 0x3a2400 });
  const poster = (txt, sub, col) => canvasTex(256, 320, g => { g.fillStyle = '#f2e6c8'; g.fillRect(0, 0, 256, 320); g.fillStyle = col || '#8a1a1a'; g.font = 'bold 40px Georgia'; g.textAlign = 'center'; g.fillText(txt, 128, 52); g.fillStyle = '#3a2a1a'; g.beginPath(); g.arc(128, 150, 52, 0, 7); g.fill(); g.fillRect(70, 190, 116, 60); g.fillStyle = '#111'; g.fillRect(84, 136, 88, 16); g.fillStyle = '#3a2a1a'; g.font = 'bold 22px Georgia'; g.fillText(sub, 128, 292); });
  if (type === 'bank') {
    const counter = box(10, 1.2, 1, wood); add(counter, 0, .6, -3.2, 0, true, 5.1, .6); for (const x of [-3, 0, 3]) { const gl = box(2.6, 1.3, .06, glass); gl.position.set(x, 1.85, -3.2); scene.add(gl); }
    const vault = new THREE.Group(); const vd = new THREE.Mesh(new THREE.CylinderGeometry(2.4, 2.4, .5, 40), metal); vd.rotation.x = Math.PI / 2; vault.add(vd); for (let i = 0; i < 6; i++) { const sp = new THREE.Mesh(new THREE.BoxGeometry(.12, 1.2, .12), metal); sp.position.z = .3; sp.rotation.z = i / 6 * Math.PI; vault.add(sp); } const hub = new THREE.Mesh(new THREE.CylinderGeometry(.3, .3, .3, 16), goldM); hub.rotation.x = Math.PI / 2; hub.position.z = .35; vault.add(hub); add(vault, 5.5, 1.9, -D2 + .25, 0, false); anim.push(t2 => { vault.children[0].rotation.y = 0; });
    const atm = box(1, 1.9, .7, new THREE.MeshStandardMaterial({ color: 0x2a4a7a, metalness: .4, roughness: .4 })); add(atm, -7.6, .95, 3.5, Math.PI / 2, true, .5, .5); const scr = new THREE.Mesh(new THREE.PlaneGeometry(.55, .4), new THREE.MeshBasicMaterial({ map: canvasTex(128, 96, g => { g.fillStyle = '#0a3a6a'; g.fillRect(0, 0, 128, 96); g.fillStyle = '#9fd8ff'; g.font = 'bold 22px system-ui'; g.fillText('BANKOMAT', 8, 40); g.fillText('🍬 ...', 8, 76); }) })); scr.position.set(-7.24, 1.35, 3.5); scr.rotation.y = Math.PI / 2; scene.add(scr);
    for (let i = 0; i < 5; i++) { const bag = new THREE.Mesh(new THREE.SphereGeometry(.28, 12, 8), new THREE.MeshStandardMaterial({ color: 0x8a6a3e, roughness: 1 })); bag.scale.y = 1.2; bag.position.set(3 + i * .55, .3, -D2 + .6); scene.add(bag); const coin = new THREE.Mesh(new THREE.CylinderGeometry(.12, .12, .04, 14), goldM); coin.position.set(3.2 + i * .5, .72, -D2 + .55); scene.add(coin); }
    station.set(0, 0, -2); stationLabel = '🏦 Am Schalter: Konto, Sparen, Kredit'; host.set(0, 0, -4.4);
    spots.push({ pos: new THREE.Vector3(-6.8, 0, 3.5), label: '🏧 Bankomat: Geld abheben oder einzahlen', act: 'bank' }, { pos: new THREE.Vector3(5.5, 0, -5.2), label: '🔒 Die grosse Tresortür ansehen', act: 'tresor' });
  }
  if (type === 'juwelier') {
    const gems = [[0x5ad8ff, 'diamant'], [0xd8202a, 'rubin'], [0x2ad85a, 'smaragd'], [0x3a5ad8, 'saphir']];
    for (let k = 0; k < 4; k++) { const cx = -6 + k * 4, g = new THREE.Group(); const base = box(2.6, 1, 1.2, dark); base.position.y = .5; g.add(base); const top = box(2.6, .7, 1.2, glass); top.position.y = 1.35; g.add(top); const [col] = gems[k];
      for (let j = 0; j < 3; j++) { const gm = new THREE.Mesh(j === 1 && k === 3 ? new THREE.TorusGeometry(.12, .035, 8, 18) : new THREE.OctahedronGeometry(.13), new THREE.MeshStandardMaterial({ color: j === 1 && k === 3 ? 0xffc83a : col, metalness: .3, roughness: .05, emissive: col, emissiveIntensity: .35 })); gm.position.set(-.8 + j * .8, 1.18, 0); g.add(gm); anim.push(t2 => { gm.rotation.y = t2 + j; }); }
      add(g, cx, 0, -3.5, 0, true, 1.35, .65); spots.push({ pos: new THREE.Vector3(cx, 0, -2.3), label: '💎 Schmuck ansehen und kaufen', act: 'jewel', k }); }
    const crown = new THREE.Group(); const band = new THREE.Mesh(new THREE.CylinderGeometry(.35, .35, .3, 20, 1, true), goldM); band.material.side = THREE.DoubleSide; crown.add(band); for (let i = 0; i < 6; i++) { const sp = new THREE.Mesh(new THREE.ConeGeometry(.07, .25, 6), goldM); const a = i / 6 * 6.28; sp.position.set(Math.cos(a) * .35, .25, Math.sin(a) * .35); crown.add(sp); } const pd = box(.9, 1.2, .9, dark); add(pd, 0, .6, 2, 0, true, .5, .5); const gc = box(1, 1, 1, glass); gc.position.set(0, 1.7, 2); scene.add(gc); crown.position.set(0, 1.45, 2); scene.add(crown); anim.push(t2 => { crown.rotation.y = t2 * .6; });
    const safe = box(1.4, 1.8, 1, metal); add(safe, 7.6, .9, -5.6, 0, true, .8, .6); station.set(0, 0, 3.6); stationLabel = '👑 Die Krone ansehen'; host.set(4, 0, -5);
  }
  if (type === 'baufirma') { // Hammer & Söhne: Modelle der fünf Haustypen, Pläne, Werkzeug
    const KINDS = [['schrott', 3, 2.6, 2, 'wood'], ['klein', 4.5, 3.6, 2.6, 'woodRed'], ['normal', 6, 5, 3.4, 'wood'], ['gross', 7, 5.6, 3, 'woodBlue', 2], ['villa', 9, 6, 3, 'woodCream']];
    KINDS.forEach(([k, w, d, h, wall, fl], i) => { const x = -8 + i * 4; const tb = box(3, .9, 2.4, wood); add(tb, x, .45, -3.8, 0, true, 1.5, 1.2); const m = MD.makeBuilding({ w, d, h, wall, roof: k === 'villa' ? 'roofGreen' : 'roofRed', floors: fl || 1, door: 1, seed: i * 7 }); m.scale.setScalar(.22); m.position.set(x, .9, -3.8); if (k === 'schrott') { m.rotation.z = .06; m.traverse(o => { if (o.isMesh && o.material) { o.material = o.material.clone(); o.material.color.multiplyScalar(.55); } }); } scene.add(m); if (k === 'villa') { const pool = new THREE.Mesh(new THREE.BoxGeometry(1, .05, .5), new THREE.MeshStandardMaterial({ color: 0x3ab0e8, emissive: 0x1a5a8a, emissiveIntensity: .5 })); pool.position.set(x + .9, .93, -3); scene.add(pool); } spots.push({ pos: new THREE.Vector3(x, 0, -2.2), label: '🏠 Bauplan ansehen', act: 'hausplan', k }); });
    const helm = new THREE.Mesh(new THREE.SphereGeometry(.25, 14, 10, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0xf2c21a, roughness: .4 })); add(helm, 7.5, 1, 3, 0, false);
    const desk = box(3, 1, 1.4, wood); add(desk, 4, .5, 2, 0, true, 1.5, .7); station.set(4, 0, 3.4); stationLabel = '👷 Mit Bauleiter Hammer reden'; host.set(4, 0, 1);
    const plan = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 1), new THREE.MeshStandardMaterial({ map: canvasTex(256, 160, g => { g.fillStyle = '#1a4a8a'; g.fillRect(0, 0, 256, 160); g.strokeStyle = '#cfe6ff'; g.lineWidth = 2; g.strokeRect(30, 40, 120, 90); g.beginPath(); g.moveTo(30, 40); g.lineTo(90, 10); g.lineTo(150, 40); g.stroke(); g.strokeRect(170, 70, 60, 60); g.font = '14px sans-serif'; g.fillStyle = '#cfe6ff'; g.fillText('BAUPLAN', 60, 150); }) })); plan.rotation.x = -Math.PI / 2; plan.position.set(4, 1.01, 2); scene.add(plan);
  }
  if (type === 'polizei') {
    const desk = box(3.2, 1, 1.4, wood); add(desk, 2.5, .5, -3.5, 0, true, 1.7, .8); const lampP = new THREE.Mesh(new THREE.SphereGeometry(.18, 10, 8), new THREE.MeshStandardMaterial({ color: 0x3a6ad8, emissive: 0x2a5ad8, emissiveIntensity: 2 })); lampP.position.set(3.6, 1.2, -3.5); scene.add(lampP); anim.push(t2 => { lampP.material.emissiveIntensity = (Math.sin(t2 * 6) > 0) ? 3 : .3; });
    for (const cz of [-4.5, -.5]) { for (let i = 0; i < 9; i++) { const bar = new THREE.Mesh(new THREE.CylinderGeometry(.04, .04, HH, 6), metal); bar.position.set(-5, HH / 2, cz - 1.6 + i * .4); scene.add(bar); } const bench = box(2.6, .45, .7, wood); add(bench, -7.8, .23, cz, Math.PI / 2, false); } colliders.push({ x: -5, z: -2.5, hw: .1, hd: 4.2, ry: 0 });
    const names = [['GESUCHT', 'Räuber Rolf', '#8a1a1a'], ['GESUCHT', 'Die Bande', '#8a1a1a'], ['VERMISST', 'Katze Mimi', '#1a3a8a']];
    names.forEach(([a, b, c], i) => { const pp = new THREE.Mesh(new THREE.PlaneGeometry(1, 1.25), new THREE.MeshStandardMaterial({ map: poster(a, b, c), roughness: .9 })); pp.position.set(-1.5 + i * 1.3, 2.3, -D2 + .03); scene.add(pp); });
    station.set(2.5, 0, -2.1); stationLabel = '👮 Mit dem Polizeichef reden'; host.set(2.5, 0, -5);
    spots.push({ pos: new THREE.Vector3(-.2, 0, -5.4), label: '📋 Fahndungsplakate lesen', act: 'fahndung' });
    spots.push({ pos: new THREE.Vector3(-5.7, 0, -3.4), label: '🪚 Gitterstab heimlich durchfeilen', act: 'feilen' }, { pos: new THREE.Vector3(-7.9, 0, -5.9), label: '🥄 Mit dem Löffel einen Tunnel graben', act: 'graben' });
  }
  if (type === 'mall') {
    const zone = (x, txt, col) => { const s = new THREE.Mesh(new THREE.PlaneGeometry(5, 1), new THREE.MeshBasicMaterial({ map: canvasTex(512, 102, g => { g.fillStyle = col; g.fillRect(0, 0, 512, 102); g.fillStyle = '#fff'; g.font = 'bold 56px Georgia'; g.textAlign = 'center'; g.fillText(txt, 256, 70); }) })); s.position.set(x, HH - .8, -D2 + .05); scene.add(s); };
    zone(-9, 'Kleider', '#8a2a6a'); zone(0, 'Food-Court', '#a8501a'); zone(9, 'Spielwaren', '#2a5a9a');
    const cols = [0xc4161c, 0xf2d21a, 0x2a6ad8, 0x2f8a4e, 0xffffff, 0x1a1a1a, 0xe87a1a, 0x9a3ad8];
    for (let r = 0; r < 2; r++) { const rack = new THREE.Group(); const bar = new THREE.Mesh(new THREE.CylinderGeometry(.04, .04, 3.2, 8), metal); bar.rotation.z = Math.PI / 2; bar.position.y = 1.9; rack.add(bar); for (const s of [-1.5, 1.5]) { const p = new THREE.Mesh(new THREE.CylinderGeometry(.04, .04, 1.9, 8), metal); p.position.set(s, .95, 0); rack.add(p); } for (let i = 0; i < 7; i++) { const c = box(.35, .9, .12, new THREE.MeshStandardMaterial({ color: cols[(i + r * 3) % 8], roughness: .9 })); c.position.set(-1.3 + i * .43, 1.4, 0); rack.add(c); } add(rack, -10, 0, -6 + r * 3.5, 0, true, 1.7, .3); }
    const mirror = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 2.4), new THREE.MeshStandardMaterial({ color: 0xdfe8f0, metalness: 1, roughness: .05 })); mirror.position.set(-W2 + .05, 1.4, 1); mirror.rotation.y = Math.PI / 2; scene.add(mirror);
    const fc = box(6, 1.1, 1.2, wood); add(fc, 0, .55, -7.2, 0, true, 3.1, .7); for (let i = 0; i < 3; i++) { const t3 = new THREE.Group(); const tp = new THREE.Mesh(new THREE.CylinderGeometry(.8, .8, .08, 20), wood); tp.position.y = .85; t3.add(tp); const lg = new THREE.Mesh(new THREE.CylinderGeometry(.08, .1, .85, 8), metal); lg.position.y = .42; t3.add(lg); add(t3, -2.5 + i * 2.5, 0, -2, 0, true, .8, .8); }
    const menu = new THREE.Mesh(new THREE.PlaneGeometry(3, 1.6), new THREE.MeshBasicMaterial({ map: canvasTex(384, 205, g => { g.fillStyle = '#1a120c'; g.fillRect(0, 0, 384, 205); g.fillStyle = '#ffd27a'; g.font = 'bold 26px system-ui'; ['🍕 Pizza', '🌭 Bratwurst', '🧀 Raclette', '🍦 Glace', '☕ Kakao'].forEach((s, i) => g.fillText(s, 20, 36 + i * 38)); }) })); menu.position.set(0, 2.6, -D2 + .06); scene.add(menu);
    for (let s = 0; s < 2; s++) { const sh = new THREE.Group(); const b2 = box(.6, 2.4, 3.2, wood); b2.position.y = 1.2; sh.add(b2); for (let i = 0; i < 8; i++) { const toy = new THREE.Mesh(i % 2 ? new THREE.SphereGeometry(.18, 10, 8) : new THREE.BoxGeometry(.3, .3, .3), new THREE.MeshStandardMaterial({ color: cols[i], roughness: .5 })); toy.position.set(.35, .6 + Math.floor(i / 4) * .8, -1.1 + (i % 4) * .7); sh.add(toy); } add(sh, 12.6 - s * 3.6, 0, -5 + s * .2, Math.PI * (s ? 0 : 1) * 0, true, .4, 1.7); }
    station.set(0, 0, -5.6); stationLabel = '🍕 Food-Court: bestellen und sofort essen'; host.set(0, 0, -8.4);
    spots.push({ pos: new THREE.Vector3(-8, 0, -3), label: '👕 Kleider und Kostüme anschauen', act: 'kleider' }, { pos: new THREE.Vector3(-W2 + 1.4, 0, 1), label: '🪞 In den Spiegel schauen (Kostüm wechseln)', act: 'spiegel' }, { pos: new THREE.Vector3(10.5, 0, -3), label: '🧸 Spielwaren und Wichtel-Waffen', act: 'toys' });
  }
  // leuchtender Ring an der Arbeitsstelle
  const ring = new THREE.Mesh(new THREE.RingGeometry(.7, .9, 32), new THREE.MeshBasicMaterial({ color: 0xffd27a, transparent: true, opacity: .8, depthWrite: false })); ring.rotation.x = -Math.PI / 2; ring.position.set(station.x, .04, station.z); scene.add(ring); anim.push(t => { ring.material.opacity = .5 + Math.sin(t * 4) * .3; });
  // Namensschild innen
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(3.2, .8), new THREE.MeshStandardMaterial({ map: canvasTex(512, 128, g => { g.fillStyle = '#2b1a0e'; g.fillRect(0, 0, 512, 128); g.strokeStyle = '#ffd27a'; g.lineWidth = 6; g.strokeRect(6, 6, 500, 116); g.fillStyle = '#ffd27a'; g.font = 'bold 54px Georgia'; g.textAlign = 'center'; g.fillText(name, 256, 84); }), roughness: .6 }));
  sign.position.set(0, 3.5, -D2 + .06); scene.add(sign);
  return { scene, colliders, circles, W: W2, D: D2, spawn: new THREE.Vector3(0, 0, D2 - 3.2), exit: new THREE.Vector3(0, 0, D2 - .6), station, stationLabel, host, anim, spots };
}

// ---------- Neues Gebiet: Weihnachtsmarkt und Eishöhle ----------
export function buildRegions(scene, colliders, circles) {
  const anim = [];
  // Weihnachtsmarkt im Osten
  const MX = 82, MZ = 30, stands = [];
  for (let i = 0; i < 10; i++) {
    const a = i / 10 * Math.PI * 2, x = MX + Math.cos(a) * 13, z = MZ + Math.sin(a) * 13;
    const g = new THREE.Group(), wood = new THREE.MeshStandardMaterial({ map: MD.T.wood, roughness: .8 });
    const hut = new THREE.Mesh(MD.roundBox(3.6, 2.4, 2.4, .08), wood); hut.position.y = 1.2; g.add(hut);
    const roof = new THREE.Mesh(new THREE.ConeGeometry(3, 1.4, 4), new THREE.MeshStandardMaterial({ color: [0xa8141a, 0x2a5a3a, 0x2a3e6a][i % 3], roughness: .8 })); roof.position.y = 3.1; roof.rotation.y = Math.PI / 4; roof.scale.set(1, 1, .75); g.add(roof);
    const sn = new THREE.Mesh(new THREE.ConeGeometry(2.6, .7, 4), new THREE.MeshStandardMaterial({ color: 0xf6f9ff, roughness: .95 })); sn.position.y = 3.55; sn.rotation.y = Math.PI / 4; sn.scale.set(1, 1, .75); g.add(sn);
    const win = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 1), new THREE.MeshStandardMaterial({ color: 0x553311, emissive: 0xffb060, emissiveIntensity: 1.2 })); win.position.set(0, 1.5, 1.21); g.add(win);
    const lights = new THREE.Mesh(new THREE.TorusGeometry(1.9, .04, 6, 30, Math.PI), new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: [0xffd27a, 0xff6a6a, 0x7ad0ff][i % 3], emissiveIntensity: 3 })); lights.position.set(0, 2.4, 1.25); g.add(lights);
    g.position.set(x, H(x, z), z); g.rotation.y = Math.atan2(MX - x, MZ - z); g.traverse(o => { if (o.isMesh) { o.castShadow = o.receiveShadow = true; } }); scene.add(g);
    colliders.push({ x, z, hw: 1.9, hd: 1.3, ry: g.rotation.y, top: g.position.y + 2.4 }); stands.push(g);
  }
  const mtree = MD.makeXmasTree(9); mtree.position.set(MX, H(MX, MZ), MZ); scene.add(mtree); circles.push({ x: MX, z: MZ, r: 2.6 });
  const mlight = new THREE.PointLight(0xffc070, 40, 30, 1.5); mlight.position.set(MX, 7, MZ); scene.add(mlight);
  const garl = new THREE.Group(); for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2, b = (i + 1) / 10 * Math.PI * 2; const c = new THREE.CatmullRomCurve3([new THREE.Vector3(Math.cos(a) * 13, 3.6, Math.sin(a) * 13), new THREE.Vector3(Math.cos((a + b) / 2) * 7, 5.5, Math.sin((a + b) / 2) * 7), new THREE.Vector3(0, 8.5, 0)]); const t = new THREE.Mesh(new THREE.TubeGeometry(c, 24, .04, 5), new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xffe0a0, emissiveIntensity: 2.5 })); garl.add(t); }
  garl.position.set(MX, H(MX, MZ), MZ); scene.add(garl);
  // Eishöhle im Norden (an der Schneise zum Tor)
  const CX = -60, CZ = -95, cave = new THREE.Group();
  const rock = new THREE.MeshStandardMaterial({ map: MD.T.stone, color: 0xb0c4dc, roughness: .9, side: THREE.DoubleSide, flatShading: true });
  const dome = new THREE.SphereGeometry(12, 20, 12, .32, Math.PI * 2 - .64, 0, Math.PI / 2), dp = dome.attributes.position; for (let i = 0; i < dp.count; i++) { const k = 1 + (Math.sin(i * 12.9898) * 43758.5 % 1) * .12; dp.setXYZ(i, dp.getX(i) * k, dp.getY(i) * k, dp.getZ(i) * k); } dome.computeVertexNormals();
  const dm = new THREE.Mesh(dome, rock); dm.scale.set(1, .7, 1); cave.add(dm);
  const opening = new THREE.Mesh(new THREE.CircleGeometry(3.6, 24), new THREE.MeshBasicMaterial({ color: 0x02040a })); cave.add(opening);
  const crystals = []; const cm = new THREE.MeshStandardMaterial({ color: 0x9ff0ff, emissive: 0x3ac8ff, emissiveIntensity: 1.4, roughness: .1, metalness: .1, transparent: true, opacity: .9 });
  for (let i = 0; i < 26; i++) { const a = i * 2.39, r = 4 + (i % 5) * 1.5, cr = new THREE.Mesh(new THREE.OctahedronGeometry(.4 + (i % 4) * .25, 0), cm); cr.scale.y = 2.2; cr.position.set(Math.cos(a) * r, .6 + (i % 3) * .2, Math.sin(a) * r); cr.rotation.set(Math.sin(i) * .4, i, Math.cos(i) * .4); cave.add(cr); crystals.push(cr); }
  const cl = new THREE.PointLight(0x6ad8ff, 30, 22, 1.4); cl.position.set(0, 4, 0); cave.add(cl);
  const toV = Math.atan2(-CX, -CZ);
  cave.position.set(CX, H(CX, CZ) - .2, CZ); cave.rotation.y = toV + Math.PI / 2; scene.add(cave); cave.updateMatrixWorld(true);
  // Kollisionsring um die Höhle (mit Eingang Richtung Dorf)
  for (let i = 0; i < 28; i++) { const a = i / 28 * Math.PI * 2; let d = Math.abs(((a - toV + Math.PI * 3) % (Math.PI * 2)) - Math.PI); if (d < .3) continue; circles.push({ x: CX + Math.sin(a) * 11.6, z: CZ + Math.cos(a) * 11.6, r: 1.6 }); }
  opening.position.set(Math.sin(toV) * 11.7, 2.4, Math.cos(toV) * 11.7); opening.lookAt(new THREE.Vector3(Math.sin(toV) * 30, 2.4, Math.cos(toV) * 30)); opening.visible = false;
  for (const cr of crystals) if (cr.position.length() > 3.5) { const wp = cr.getWorldPosition(new THREE.Vector3()); circles.push({ x: wp.x, z: wp.z, r: .5 }); }
  anim.push(t => { cm.emissiveIntensity = 1.2 + Math.sin(t * 1.5) * .4; });
  return { anim, market: new THREE.Vector3(MX, 0, MZ), cave: new THREE.Vector3(CX, 0, CZ) };
}
