// Weltreise: Städte, Wahrzeichen, Menschen, Flug-Szene
import * as THREE from './three.min.js';
import * as MD from './w3d-models.js?v=63';
import * as CH from './w3d-chars.js?v=63';
import { makeSky, makeSnowfall, mergeStatic } from './w3d-world.js?v=63';

export const DEST = [
  { id: 'volketswil', name: 'Volketswil', land: 'Schweiz', x: .515, y: .30, style: 'swiss', snow: true },
  { id: 'zuerich', name: 'Zürich', land: 'Schweiz', x: .512, y: .295, style: 'swiss', snow: true, landmark: 'grossmuenster', lake: true },
  { id: 'berge', name: 'Zermatt', land: 'Schweiz', x: .51, y: .315, style: 'chalet', snow: true, landmark: 'matterhorn' },
  { id: 'paris', name: 'Paris', land: 'Frankreich', x: .5, y: .29, style: 'paris', snow: false, landmark: 'eiffel' },
  { id: 'london', name: 'London', land: 'England', x: .495, y: .265, style: 'london', snow: false, landmark: 'bigben' },
  { id: 'newyork', name: 'New York', land: 'USA', x: .29, y: .33, style: 'ny', snow: true, landmark: 'liberty' },
  { id: 'tokio', name: 'Tokio', land: 'Japan', x: .87, y: .36, style: 'tokio', snow: false, landmark: 'pagoda' },
  { id: 'suedpol', name: 'Südpol', land: 'Antarktis', x: .5, y: .93, style: 'polar', snow: true, landmark: 'station' }
];

const M = {};
const mat = (k, o) => M[k] || (M[k] = new THREE.MeshStandardMaterial(o));
function shadeAll(g) { g.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } }); return g; }
function winTex(cols, rows, lit = .6, base = '#2a2f3a') {
  const c = document.createElement('canvas'); c.width = cols * 16; c.height = rows * 24; const g = c.getContext('2d');
  g.fillStyle = base; g.fillRect(0, 0, c.width, c.height);
  for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) { const on = Math.random() < lit; g.fillStyle = on ? ['#ffd98a', '#ffe9b8', '#cfe6ff'][Math.floor(Math.random() * 3)] : '#151a24'; g.fillRect(x * 16 + 3, y * 24 + 4, 10, 15); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}

// ---------- Menschen (Eltern im Pyjama) ----------
export function makeHuman(o = {}) {
  if (CH.ready) return CH.makeHuman(o);
  const g = new THREE.Group(), pj = new THREE.MeshStandardMaterial({ color: o.pj || 0x5a7ab8, roughness: .9 }), skin = mat('hskin', { color: 0xe8b896, roughness: .6 });
  const legs = []; for (const s of [-1, 1]) { const l = new THREE.Mesh(new THREE.CapsuleGeometry(.75, 3.6, 4, 10), pj); l.position.set(s * .8, 2.5, 0); g.add(l); legs.push(l); const f = new THREE.Mesh(MD.roundBox(1.1, .6, 2, .25), mat('slipper', { color: 0x8a2a2a, roughness: .9 })); f.position.set(s * .8, .3, .4); g.add(f); }
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(1.6, 3.2, 6, 14), pj); body.position.y = 7; g.add(body);
  const arms = []; for (const s of [-1, 1]) { const a = new THREE.Group(); a.position.set(s * 2.1, 8.4, 0); const m = new THREE.Mesh(new THREE.CapsuleGeometry(.5, 3, 4, 8), pj); m.position.y = -1.8; a.add(m); const h = new THREE.Mesh(new THREE.SphereGeometry(.55, 10, 8), skin); h.position.y = -3.6; a.add(h); g.add(a); arms.push(a); }
  const head = new THREE.Mesh(new THREE.SphereGeometry(1.35, 20, 16), skin); head.position.y = 10.5; g.add(head);
  const hair = new THREE.Mesh(new THREE.SphereGeometry(1.42, 20, 16, 0, Math.PI * 2, 0, Math.PI * .55), mat('hair' + (o.hair || 0), { color: [0x3a2414, 0xc89a5a, 0x1a1a1a][o.hair || 0], roughness: .9 })); hair.position.y = 10.6; hair.rotation.x = -.25; g.add(hair);
  for (const s of [-1, 1]) { const e = new THREE.Mesh(new THREE.SphereGeometry(.16, 8, 6), mat('heye', { color: 0x111111 })); e.position.set(s * .45, 10.7, 1.25); g.add(e); }
  // Taschenlampe mit Lichtkegel
  const lamp = new THREE.Mesh(new THREE.CylinderGeometry(.25, .3, 1, 10), mat('flash', { color: 0x2a2a2a, metalness: .6, roughness: .4 })); lamp.position.set(2.1, 5, 1.2); lamp.rotation.x = Math.PI / 2; g.add(lamp); arms[1].rotation.x = -1.1;
  const cg = new THREE.ConeGeometry(5, 18, 24, 1, true); cg.translate(0, -9, 0); cg.rotateX(-Math.PI / 2);
  const cone = new THREE.Mesh(cg, new THREE.MeshBasicMaterial({ color: 0xfff2b0, transparent: true, opacity: .1, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }));
  cone.position.set(2.1, 5, 1.6); cone.rotation.x = .28; g.add(cone);
  const spot = new THREE.SpotLight(0xfff0c0, 80, 40, .4, .5, 1.2); spot.position.set(2.1, 5, 1.6); g.add(spot); const tgt = new THREE.Object3D(); tgt.position.set(2.1, 0, 16); g.add(tgt); spot.target = tgt;
  g.userData = { legs, arms, cone, spot, t: 0 };
  return shadeAll(g);
}
export function animateHuman(h, dt, speed) { if (h.userData.rig) return CH.animateHuman(h, dt, speed); const u = h.userData; u.t += dt * speed * 1.4; u.legs[0].rotation.x = Math.sin(u.t) * .35 * Math.min(1, speed); u.legs[1].rotation.x = -Math.sin(u.t) * .35 * Math.min(1, speed); u.arms[0].rotation.x = -Math.sin(u.t) * .3; }

// ---------- Katze (kann schlafen, jagen, flüchten) ----------
export function makeCat() {
  if (CH.ready) return CH.makeAnimal('cat');
  const g = new THREE.Group(), fur = new THREE.MeshStandardMaterial({ color: 0xd8823a, roughness: .95 });
  const b = new THREE.Mesh(new THREE.CapsuleGeometry(1, 2.4, 6, 14), fur); b.rotation.z = Math.PI / 2; b.position.y = 1.8; g.add(b);
  const head = new THREE.Group(); head.position.set(2, 2.6, 0); g.add(head);
  head.add(new THREE.Mesh(new THREE.SphereGeometry(1, 18, 14), fur));
  const eyes = []; for (const s of [-1, 1]) { const e = new THREE.Mesh(new THREE.ConeGeometry(.35, .7, 8), fur); e.position.set(0, 1, s * .55); head.add(e); const eye = new THREE.Mesh(new THREE.SphereGeometry(.16, 10, 8), new THREE.MeshStandardMaterial({ color: 0x9aff6a, emissive: 0x6aff40, emissiveIntensity: 1.5 })); eye.position.set(.85, .2, s * .38); head.add(eye); eyes.push(eye); }
  const legs = []; for (const x of [-1.2, 1.2]) for (const z of [-.5, .5]) { const l = new THREE.Mesh(new THREE.CapsuleGeometry(.25, 1, 4, 8), fur); l.position.set(x, .6, z); g.add(l); legs.push(l); }
  const tail = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new THREE.Vector3(-1.8, 2, 0), new THREE.Vector3(-2.8, 2.6, 0), new THREE.Vector3(-3.2, 4, .4)]), 20, .2, 8), fur); g.add(tail);
  g.userData = { head, eyes, legs, tail, t: 0 };
  return shadeAll(g);
}

// ---------- Schweizer und andere Häuser ----------
function houseStyle(style, i) {
  const r = (a) => a[i % a.length];
  if (style === 'swiss') return { w: 9 + (i % 3), d: 8, h: 6.5, wall: r(['woodCream', 'brick', 'woodCream', 'stone']), roof: r(['roofRed', 'roofDark']), floors: 2 };
  if (style === 'chalet') return { w: 9, d: 8, h: 5.5, wall: 'wood', roof: 'roofDark', floors: 2 };
  if (style === 'paris') return { w: 10, d: 8, h: 10, wall: 'stone', roof: 'roofDark', floors: 3, roofH: 2.4 };
  if (style === 'london') return { w: 8, d: 8, h: 8, wall: 'brick', roof: 'roofDark', floors: 3 };
  if (style === 'tokio') return { w: 8, d: 7, h: 4.5, wall: 'woodCream', roof: 'roofDark', floors: 1 };
  return { w: 8, d: 7, h: 4.2, wall: 'woodCream', roof: 'roofRed', floors: 1 };
}
function signTex(t, bg = '#1a3a6a', fg = '#ffffff') { const c = document.createElement('canvas'); c.width = 512; c.height = 96; const x = c.getContext('2d'); x.fillStyle = bg; x.fillRect(0, 0, 512, 96); x.fillStyle = fg; x.font = '700 ' + (t.length < 3 ? 80 : 54) + 'px system-ui'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(t, 256, 50); const tx = new THREE.CanvasTexture(c); tx.colorSpace = THREE.SRGBColorSpace; return tx; }
function tower(h, w, tex) { return new THREE.Mesh(new THREE.BoxGeometry(w, h, w), new THREE.MeshStandardMaterial({ map: tex, roughness: .8, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: .7 })); }

// ---------- Wahrzeichen ----------
function landmark(kind) {
  const g = new THREE.Group(); const stone = new THREE.MeshStandardMaterial({ map: MD.T.stone, color: 0xd8d0c0, roughness: .9 });
  if (kind === 'eiffel') {
    const iron = new THREE.MeshStandardMaterial({ color: 0x6a5240, metalness: .5, roughness: .6 });
    const lvl = [[14, 0], [8, 12], [5, 20], [2.4, 34], [.8, 50]];
    for (let i = 0; i < lvl.length - 1; i++) { const [w0, y0] = lvl[i], [w1, y1] = lvl[i + 1]; for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const a = new THREE.Vector3(sx * w0 / 2, y0, sz * w0 / 2), b = new THREE.Vector3(sx * w1 / 2, y1, sz * w1 / 2); const len = a.distanceTo(b), m = new THREE.Mesh(new THREE.BoxGeometry(.9 - i * .15, len, .9 - i * .15), iron); m.position.copy(a).lerp(b, .5); m.lookAt(b); m.rotateX(Math.PI / 2); g.add(m); } const plat = new THREE.Mesh(new THREE.BoxGeometry(w1 + 1.2, .6, w1 + 1.2), iron); plat.position.y = y1; g.add(plat); for (let k = 0; k < 6; k++) { const t = k / 6, y = y0 + (y1 - y0) * t, w = w0 + (w1 - w0) * t; const ring = new THREE.Mesh(new THREE.TorusGeometry(w * .7, .12, 4, 4), iron); ring.rotation.set(Math.PI / 2, 0, Math.PI / 4); ring.position.y = y; g.add(ring); } }
    const arch = new THREE.Mesh(new THREE.TorusGeometry(5, .5, 8, 24, Math.PI), iron); arch.position.set(0, 4, 7); g.add(arch); const a2 = arch.clone(); a2.position.z = -7; g.add(a2);
    const tip = new THREE.Mesh(new THREE.SphereGeometry(.6, 10, 8), new THREE.MeshStandardMaterial({ color: 0xffe2a0, emissive: 0xffc060, emissiveIntensity: 3 })); tip.position.y = 51; g.add(tip); g.userData.blink = tip;
    g.userData.size = 9;
  } else if (kind === 'bigben') {
    const t = new THREE.Mesh(new THREE.BoxGeometry(5, 30, 5), stone); t.position.y = 15; g.add(t);
    const cl = document.createElement('canvas'); cl.width = cl.height = 128; const x = cl.getContext('2d'); x.fillStyle = '#f6eed6'; x.beginPath(); x.arc(64, 64, 62, 0, 7); x.fill(); x.fillStyle = '#1a1208'; for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283; x.fillRect(64 + Math.sin(a) * 50 - 2, 64 - Math.cos(a) * 50 - 6, 4, 12); } x.fillRect(62, 24, 4, 42); x.fillRect(62, 62, 28, 4); const ct = new THREE.CanvasTexture(cl); ct.colorSpace = THREE.SRGBColorSpace;
    for (let i = 0; i < 4; i++) { const f = new THREE.Mesh(new THREE.CircleGeometry(1.8, 24), new THREE.MeshStandardMaterial({ map: ct, emissive: 0xffe9b0, emissiveMap: ct, emissiveIntensity: .9 })); const a = i * Math.PI / 2; f.position.set(Math.sin(a) * 2.52, 25, Math.cos(a) * 2.52); f.rotation.y = a; g.add(f); }
    const top = new THREE.Mesh(new THREE.ConeGeometry(3.6, 8, 4), new THREE.MeshStandardMaterial({ color: 0x3a4a5a, roughness: .7 })); top.position.y = 34; top.rotation.y = Math.PI / 4; g.add(top);
    const parl = new THREE.Mesh(new THREE.BoxGeometry(30, 10, 8), stone); parl.position.set(-17, 5, 0); g.add(parl);
    for (let i = 0; i < 8; i++) { const sp = new THREE.Mesh(new THREE.ConeGeometry(.6, 3, 4), stone); sp.position.set(-30 + i * 3.6, 11.5, 3.6); g.add(sp); }
    g.userData.size = 4;
  } else if (kind === 'liberty') {
    const green = new THREE.MeshStandardMaterial({ color: 0x5fa88c, roughness: .6, metalness: .2 });
    const ped = new THREE.Mesh(new THREE.CylinderGeometry(5, 6, 14, 8), stone); ped.position.y = 7; g.add(ped);
    const robe = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 2.6, 12, 16), green); robe.position.y = 20; g.add(robe);
    const head = new THREE.Mesh(new THREE.SphereGeometry(1.2, 16, 12), green); head.position.y = 27.2; g.add(head);
    for (let i = 0; i < 7; i++) { const sp = new THREE.Mesh(new THREE.ConeGeometry(.2, 1.4, 6), green); const a = -1.2 + i * .4; sp.position.set(Math.sin(a) * 1.1, 28.4, Math.cos(a) * 1.1); sp.rotation.set(Math.cos(a) * .6, 0, -Math.sin(a) * .6); g.add(sp); }
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(.45, .5, 7, 10), green); arm.position.set(1.4, 28, 0); arm.rotation.z = -.15; g.add(arm);
    const torch = new THREE.Mesh(new THREE.ConeGeometry(.7, 1.4, 12), new THREE.MeshStandardMaterial({ color: 0xffd060, emissive: 0xffa020, emissiveIntensity: 3 })); torch.position.set(1.9, 32, 0); g.add(torch); g.userData.blink = torch;
    const book = new THREE.Mesh(new THREE.BoxGeometry(1.4, 2, .4), green); book.position.set(-1.6, 21, 1); g.add(book);
    g.userData.size = 6;
  } else if (kind === 'grossmuenster') {
    const body = new THREE.Mesh(new THREE.BoxGeometry(16, 12, 10), stone); body.position.y = 6; g.add(body);
    for (const x of [-4.5, 4.5]) { const t = new THREE.Mesh(new THREE.BoxGeometry(5, 26, 5), stone); t.position.set(x, 13, 4); g.add(t); const dome = new THREE.Mesh(new THREE.SphereGeometry(2.6, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x3a3a3a, metalness: .4, roughness: .5 })); dome.position.set(x, 26, 4); dome.scale.y = 1.6; g.add(dome); const tip = new THREE.Mesh(new THREE.ConeGeometry(.4, 2.5, 8), mat('gold2', { color: 0xd8a62a, metalness: .9, roughness: .3 })); tip.position.set(x, 31, 4); g.add(tip); }
    const roof = new THREE.Mesh(new THREE.ConeGeometry(9, 5, 4), new THREE.MeshStandardMaterial({ color: 0x5a3a2a })); roof.position.y = 14.5; roof.rotation.y = Math.PI / 4; roof.scale.z = .7; g.add(roof);
    g.userData.size = 9;
  } else if (kind === 'matterhorn') {
    const geo = new THREE.ConeGeometry(40, 90, 5, 8), p = geo.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i); const k = 1 + Math.sin(i * 3.7) * .12; p.setX(i, p.getX(i) * k + (y + 45) * .12); p.setZ(i, p.getZ(i) * k); } geo.computeVertexNormals();
    const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: 0x8a8f9a, roughness: 1, flatShading: true })); m.position.y = 40; g.add(m);
    const cap = new THREE.Mesh(new THREE.ConeGeometry(22, 42, 5, 3), new THREE.MeshStandardMaterial({ color: 0xf4f8ff, roughness: .9, flatShading: true })); cap.position.set(6, 66, 0); g.add(cap);
    g.userData.size = 30;
  } else if (kind === 'pagoda') {
    const red = new THREE.MeshStandardMaterial({ color: 0xb8241c, roughness: .7 }), roofm = new THREE.MeshStandardMaterial({ color: 0x2a2a30, roughness: .6 });
    for (let i = 0; i < 5; i++) { const w = 8 - i * 1.2, y = i * 4.2; const f = new THREE.Mesh(new THREE.BoxGeometry(w, 3, w), red); f.position.y = y + 1.5; g.add(f); const r = new THREE.Mesh(new THREE.ConeGeometry(w * .95, 1.6, 4), roofm); r.position.y = y + 3.6; r.rotation.y = Math.PI / 4; g.add(r); }
    const spire = new THREE.Mesh(new THREE.CylinderGeometry(.15, .15, 5, 6), mat('gold2', { color: 0xd8a62a, metalness: .9, roughness: .3 })); spire.position.y = 23.5; g.add(spire);
    const tori = new THREE.Group(); for (const x of [-3, 3]) { const p2 = new THREE.Mesh(new THREE.CylinderGeometry(.35, .35, 7, 10), red); p2.position.set(x, 3.5, 0); tori.add(p2); } const tb = new THREE.Mesh(new THREE.BoxGeometry(9, .7, .8), red); tb.position.y = 7.2; tori.add(tb); const tb2 = new THREE.Mesh(new THREE.BoxGeometry(7.5, .4, .5), red); tb2.position.y = 6; tori.add(tb2); tori.position.z = 14; g.add(tori);
    g.userData.size = 5;
  } else if (kind === 'station') {
    const orange = new THREE.MeshStandardMaterial({ color: 0xe8701e, roughness: .6 });
    for (let i = 0; i < 3; i++) { const b = new THREE.Mesh(MD.roundBox(10, 4, 5, .4), orange); b.position.set(i * 11 - 11, 3.5, 0); g.add(b); for (const x of [-3.5, 3.5]) { const leg = new THREE.Mesh(new THREE.CylinderGeometry(.25, .25, 1.6, 8), mat('iron2', { color: 0x333333 })); leg.position.set(i * 11 - 11 + x, .8, 0); g.add(leg); } }
    const dish = new THREE.Mesh(new THREE.SphereGeometry(2, 16, 8, 0, Math.PI * 2, 0, Math.PI / 3), new THREE.MeshStandardMaterial({ color: 0xeeeeee, side: THREE.DoubleSide })); dish.position.set(12, 8, 0); dish.rotation.x = -.8; g.add(dish);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(.1, .1, 8, 6), mat('iron2', {})); pole.position.set(-16, 4, 4); g.add(pole); const sign = new THREE.Mesh(new THREE.BoxGeometry(1.6, .3, .1), new THREE.MeshStandardMaterial({ color: 0xc4161c })); sign.position.set(-16, 7.5, 4); g.add(sign);
    g.userData.size = 16;
  }
  return shadeAll(g);
}

function penguin() { const g = new THREE.Group(); const blk = mat('pblk', { color: 0x14161c, roughness: .6 }), wht = mat('pwht', { color: 0xf4f4f4, roughness: .7 }); const b = new THREE.Mesh(new THREE.CapsuleGeometry(.45, .7, 6, 12), blk); b.position.y = .9; g.add(b); const belly = new THREE.Mesh(new THREE.SphereGeometry(.42, 14, 10), wht); belly.scale.set(.9, 1.3, .6); belly.position.set(0, .85, .2); g.add(belly); const h = new THREE.Mesh(new THREE.SphereGeometry(.32, 14, 10), blk); h.position.y = 1.7; g.add(h); const beak = new THREE.Mesh(new THREE.ConeGeometry(.08, .3, 8), mat('pbeak', { color: 0xf0a020 })); beak.rotation.x = Math.PI / 2; beak.position.set(0, 1.68, .35); g.add(beak); for (const s of [-1, 1]) { const e = new THREE.Mesh(new THREE.SphereGeometry(.05, 6, 6), wht); e.position.set(s * .12, 1.78, .27); g.add(e); const w = new THREE.Mesh(new THREE.CapsuleGeometry(.1, .5, 4, 8), blk); w.position.set(s * .48, .95, 0); w.rotation.z = s * .3; g.add(w); const f = new THREE.Mesh(new THREE.BoxGeometry(.25, .06, .35), mat('pbeak', {})); f.position.set(s * .18, .05, .15); g.add(f); } g.userData.p = true; return shadeAll(g); }

// ---------- Stadt bauen ----------
function buildTownRaw(dest) {
  const scene = new THREE.Scene(), colliders = [], circles = [], houses = [], anim = [], S = dest.style;
  scene.fog = new THREE.FogExp2(dest.snow ? 0x0d1a36 : 0x141a2e, .008);
  const sky = makeSky(); scene.add(sky); anim.push(t => { sky.material.uniforms.uTime.value = t; sky.material.uniforms.uNight.value = S === 'polar' ? .8 : 1; });
  scene.add(new THREE.HemisphereLight(0xa8c4f0, 0x2a3550, 1.1));
  const moon = new THREE.DirectionalLight(0xc8d8ff, 1.4); moon.position.set(30, 60, 20); moon.castShadow = true; moon.shadow.mapSize.set(1024, 1024); Object.assign(moon.shadow.camera, { left: -60, right: 60, top: 60, bottom: -60, far: 200 }); scene.add(moon);
  const groundMat = dest.snow ? new THREE.MeshStandardMaterial({ map: MD.T.snow, normalMap: MD.T.snowN, roughness: .9 }) : new THREE.MeshStandardMaterial({ color: 0x4a4e58, roughness: .85 });
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(400, 400), groundMat); ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);
  // Strassen
  const road = new THREE.MeshStandardMaterial({ color: dest.snow ? 0x9aa0ac : 0x2e3038, roughness: .9, polygonOffset: true, polygonOffsetFactor: -1 });
  for (const r of [0, Math.PI / 2]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(9, 180), road); m.rotation.set(-Math.PI / 2, 0, r); m.position.y = .02; m.receiveShadow = true; scene.add(m); }
  if (dest.lake) { const lake = new THREE.Mesh(new THREE.PlaneGeometry(120, 60), new THREE.MeshStandardMaterial({ color: 0x1a3a5a, roughness: .15, metalness: .3 })); lake.rotation.x = -Math.PI / 2; lake.position.set(0, .03, -95); scene.add(lake); colliders.push({ x: 0, z: -95, hw: 60, hd: 30, ry: 0, top: 999 }); }
  // Häuser entlang der Strassen
  const town = new THREE.Group(); let idx = 0;
  const spots = []; for (const side of [-1, 1]) for (let k = -3; k <= 3; k++) { if (k === 0) continue; spots.push([side * 14, k * 18, side > 0 ? -Math.PI / 2 : Math.PI / 2]); spots.push([k * 18, side * 14, side > 0 ? Math.PI : 0]); }
  for (const [x, z, ry] of spots) {
    if (Math.hypot(x, z) < 22) continue;
    if (S === 'ny' && idx % 3 === 1) { const h = 30 + (idx * 13) % 40, tw = tower(h, 12, winTex(8, Math.floor(h / 3))); tw.material.map.repeat.set(1, 1); tw.position.set(x * 1.15, h / 2, z * 1.15); town.add(tw); colliders.push({ x: x * 1.15, z: z * 1.15, hw: 6.3, hd: 6.3, ry: 0, top: 999 }); idx++; continue; }
    if (S === 'polar') continue;
    const st = houseStyle(S, idx), b = MD.makeBuilding({ ...st, door: idx % 4, seed: idx * 7 + 3, sign: '' });
    b.position.set(x, -.2, z); b.rotation.y = ry; town.add(b);
    colliders.push({ x, z, hw: (st.w + .6) / 2, hd: (st.d + .6) / 2, ry, top: .5 + st.h, roof: { rh: st.roofH || Math.min(st.w, st.d) * .45, half: st.w / 2 + .35 } });
    const dir = new THREE.Vector3(Math.sin(ry), 0, Math.cos(ry)), door = new THREE.Vector3(x, 0, z).addScaledVector(dir, st.d / 2 + 1.8);
    houses.push({ pos: door, ry, name: (['Familie Meier', 'Familie Keller', 'Familie Huber', 'Familie Brunner', 'Familie Frei', 'Familie Gerber', 'Familie Moser', 'Familie Baumann'])[idx % 8], variant: idx });
    idx++;
  }
  scene.add(mergeStatic(town));
  // Wahrzeichen
  if (dest.landmark) { const lm = landmark(dest.landmark); const pos = dest.landmark === 'matterhorn' ? [60, -140] : dest.landmark === 'station' ? [0, -30] : [0, -48]; lm.position.set(pos[0], 0, pos[1]); scene.add(lm); colliders.push({ x: pos[0], z: pos[1], hw: lm.userData.size, hd: lm.userData.size, ry: 0, top: 999 }); if (lm.userData.blink) anim.push(t => { lm.userData.blink.material.emissiveIntensity = 2 + Math.sin(t * 3) * 1; }); }
  if (S === 'swiss' && !dest.landmark) { // Dorfkirche
    const ch = MD.makeTower(16, 'roofDark', true); ch.position.set(0, 0, -46); scene.add(ch); const nave = MD.makeBuilding({ w: 10, d: 16, h: 7, wall: 'woodCream', roof: 'roofDark', door: 0, seed: 5 }); nave.position.set(0, -.2, -58); scene.add(nave); colliders.push({ x: 0, z: -52, hw: 6, hd: 12, ry: 0, top: 999 });
  }
  // Volketswil: Wohnblöcke, Einkaufszentrum, Fussballplatz, Bushaltestelle
  if (dest.id === 'volketswil') {
    const blk = (x, z, w, d, h, col) => { const wt = winTex(Math.round(w / 2.2), Math.round(h / 2.8), .45, col); const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshStandardMaterial({ map: wt, roughness: .85, emissive: 0xffffff, emissiveMap: wt, emissiveIntensity: .15 })); m.position.set(x, h / 2, z); m.castShadow = m.receiveShadow = true; scene.add(m); const rf = new THREE.Mesh(new THREE.BoxGeometry(w + .6, .5, d + .6), new THREE.MeshStandardMaterial({ color: 0x8a8e96 })); rf.position.set(x, h + .25, z); scene.add(rf); colliders.push({ x, z, hw: w / 2 + .3, hd: d / 2 + .3, ry: 0, top: h + .5 }); };
    blk(-78, 25, 22, 10, 12, '#d8cfc0'); blk(-78, -25, 22, 10, 14, '#c8d0d8'); blk(-100, 0, 10, 26, 10, '#e0d6c4');
    // Einkaufszentrum mit Parkplatz
    const mall = new THREE.Mesh(new THREE.BoxGeometry(36, 7, 22), new THREE.MeshStandardMaterial({ color: 0xd8dce2, roughness: .6 })); mall.position.set(82, 3.5, -8); mall.castShadow = mall.receiveShadow = true; scene.add(mall); colliders.push({ x: 82, z: -8, hw: 18.3, hd: 11.3, ry: 0, top: 7.2 });
    const glass = new THREE.Mesh(new THREE.PlaneGeometry(20, 4), new THREE.MeshStandardMaterial({ color: 0x8ab8d8, metalness: .6, roughness: .1, emissive: 0x3a5a7a })); glass.position.set(63.9, 2.4, -8); glass.rotation.y = -Math.PI / 2; scene.add(glass);
    const sg = new THREE.Mesh(new THREE.PlaneGeometry(14, 2.4), (() => { const t = signTex('EINKAUFSZENTRUM'); return new THREE.MeshStandardMaterial({ map: t, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: .8 }); })()); sg.position.set(63.8, 6, -8); sg.rotation.y = -Math.PI / 2; scene.add(sg);
    const park = new THREE.Mesh(new THREE.PlaneGeometry(30, 26), new THREE.MeshStandardMaterial({ color: 0x55585e, roughness: .9, polygonOffset: true, polygonOffsetFactor: -1 })); park.rotation.x = -Math.PI / 2; park.position.set(82, .03, 20); scene.add(park);
    for (let i = 0; i < 8; i++) { const l = new THREE.Mesh(new THREE.PlaneGeometry(.15, 5), new THREE.MeshBasicMaterial({ color: 0xffffff })); l.rotation.x = -Math.PI / 2; l.position.set(70 + i * 3.2, .05, 12); scene.add(l); }
    // Fussballplatz
    const fld = new THREE.Mesh(new THREE.PlaneGeometry(40, 26), new THREE.MeshStandardMaterial({ color: 0x3a7a3a, roughness: .95, polygonOffset: true, polygonOffsetFactor: -1 })); fld.rotation.x = -Math.PI / 2; fld.position.set(0, .03, 82); scene.add(fld);
    const wl = new THREE.MeshBasicMaterial({ color: 0xffffff }); for (const [w, d, x, z] of [[40, .2, 0, 69], [40, .2, 0, 95], [.2, 26, -20, 82], [.2, 26, 20, 82], [.2, 26, 0, 82]]) { const l = new THREE.Mesh(new THREE.PlaneGeometry(w, d), wl); l.rotation.x = -Math.PI / 2; l.position.set(x, .05, z); scene.add(l); }
    for (const x of [-20, 20]) { const gl = new THREE.Group(); const pm = new THREE.MeshStandardMaterial({ color: 0xffffff }); for (const z of [-2.5, 2.5]) { const p = new THREE.Mesh(new THREE.CylinderGeometry(.08, .08, 2.4), pm); p.position.set(0, 1.2, z); gl.add(p); } const cb = new THREE.Mesh(new THREE.CylinderGeometry(.08, .08, 5), pm); cb.rotation.x = Math.PI / 2; cb.position.y = 2.4; gl.add(cb); gl.position.set(x, 0, 82); scene.add(gl); }
    // Bushaltestelle
    const bs = new THREE.Group(); const roofB = new THREE.Mesh(new THREE.BoxGeometry(5, .2, 2), new THREE.MeshStandardMaterial({ color: 0x3a3e46 })); roofB.position.y = 2.6; bs.add(roofB); const back = new THREE.Mesh(new THREE.BoxGeometry(5, 2.4, .1), new THREE.MeshStandardMaterial({ color: 0x9ac8e8, transparent: true, opacity: .5 })); back.position.set(0, 1.3, -.9); bs.add(back);
    const sign = new THREE.Mesh(new THREE.BoxGeometry(.9, .9, .1), new THREE.MeshStandardMaterial({ map: signTex('H', '#f4d020', '#1a6a2a') })); sign.position.set(2.8, 3, 0); bs.add(sign); bs.position.set(8, 0, 22); bs.rotation.y = -Math.PI / 2; scene.add(bs);
  }
  // Strassenlaternen & Bäume
  const props = new THREE.Group();
  for (let k = -4; k <= 4; k++) for (const s of [-1, 1]) { const l = MD.makeLantern(); l.position.set(s * 6, 0, k * 18 + 9); props.add(l); circles.push({ x: s * 6, z: k * 18 + 9, r: .4 }); }
  scene.add(mergeStatic(props));
  const tg = MD.spruceGeometry(4, 8, true), tm = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .95 }), trees = [];
  for (let i = 0; i < 160; i++) { const a = Math.random() * Math.PI * 2, d = 75 + Math.random() * 110; trees.push([Math.cos(a) * d, Math.sin(a) * d]); }
  const im = new THREE.InstancedMesh(tg, tm, trees.length), mm = new THREE.Matrix4(); trees.forEach(([x, z], i) => { mm.makeTranslation(x, 0, z); im.setMatrixAt(i, mm); }); scene.add(im);
  // Weihnachtsbaum in der Mitte
  if (S !== 'polar' && S !== 'tokio') { const xt = MD.makeXmasTree(12); scene.add(xt); circles.push({ x: 0, z: 0, r: 3.2 }); }
  if (S === 'polar') { const pg = []; for (let i = 0; i < 24; i++) { const p = penguin(); p.position.set((Math.random() - .5) * 60, 0, 10 + Math.random() * 40); p.rotation.y = Math.random() * 6; scene.add(p); pg.push(p); } anim.push((t, dt) => pg.forEach((p, i) => { p.rotation.z = Math.sin(t * 6 + i) * .12; p.position.x += Math.sin(p.rotation.y) * dt * .6; p.position.z += Math.cos(p.rotation.y) * dt * .6; if (Math.random() < dt * .2) p.rotation.y += (Math.random() - .5) * 2; if (Math.hypot(p.position.x, p.position.z - 30) > 40) p.rotation.y += Math.PI * dt; })); houses.push({ pos: new THREE.Vector3(0, 0, -23), ry: 0, name: 'Forschungsstation', variant: 99 }); }
  if (dest.snow) { const sn = makeSnowfall(900); scene.add(sn); anim.push((t, dt) => sn.userData.update(dt, 0, 10, t)); }
  // Landeplatz
  const pad = new THREE.Mesh(new THREE.CylinderGeometry(4, 4.2, .25, 32), new THREE.MeshStandardMaterial({ map: MD.T.stone, roughness: .9 })); pad.position.set(0, .12, 30); scene.add(pad);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(3.7, .08, 8, 48), new THREE.MeshStandardMaterial({ color: 0x9fe6ff, emissive: 0x6fd6ff, emissiveIntensity: 2 })); ring.rotation.x = Math.PI / 2; ring.position.set(0, .3, 30); scene.add(ring);
  // Leuchtende Wichtel-Markierung an den Kinderhäusern
  const marks = houses.map(h => { const m = new THREE.Mesh(new THREE.RingGeometry(1, 1.25, 32), new THREE.MeshBasicMaterial({ color: 0x9fffd8, transparent: true, opacity: .8, depthWrite: false })); m.rotation.x = -Math.PI / 2; m.position.set(h.pos.x, .06, h.pos.z); scene.add(m); return m; });
  anim.push(t => marks.forEach(m => m.material.opacity = .45 + Math.sin(t * 3) * .3));
  return { scene, colliders, circles, houses, anim, spawn: new THREE.Vector3(3, 0, 30), pad: new THREE.Vector3(0, 0, 30), dest, W: 999, D: 999 };
}

// ---------- Flug-Szene (zwischen den Orten) ----------
export function buildFlight() {
  const scene = new THREE.Scene(); const sky = makeSky(); scene.add(sky);
  scene.add(new THREE.HemisphereLight(0xa8c4f0, 0x2a3550, 1.2));
  const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'); const gr = x.createRadialGradient(64, 64, 4, 64, 64, 64); gr.addColorStop(0, 'rgba(230,238,255,.9)'); gr.addColorStop(1, 'rgba(230,238,255,0)'); x.fillStyle = gr; x.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c), clouds = [];
  for (let i = 0; i < 140; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, opacity: .55, depthWrite: false })); s.position.set((Math.random() - .5) * 200, -8 - Math.random() * 10, -Math.random() * 400); s.scale.setScalar(20 + Math.random() * 30); scene.add(s); clouds.push(s); }
  const mobil = MD.makeWichtelmobil(); mobil.rotation.y = Math.PI / 2; scene.add(mobil);
  // Meer und Inseln tief unten (für den Selbstflug)
  const sea = new THREE.Mesh(new THREE.PlaneGeometry(3000, 3000), new THREE.MeshStandardMaterial({ color: 0x15304e, roughness: .25, metalness: .2 })); sea.rotation.x = -Math.PI / 2; sea.position.y = -70; scene.add(sea);
  const isl = []; const im = [0x2f5a34, 0xe8eef6, 0x6a7a4a, 0xdfe8f2];
  for (let i = 0; i < 26; i++) { const g = new THREE.CylinderGeometry(20 + Math.random() * 60, 30 + Math.random() * 70, 4, 9); const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: im[i % 4], roughness: .9, flatShading: true })); m.position.set((Math.random() - .5) * 1400, -68, (Math.random() - .5) * 1400); m.scale.z = .5 + Math.random(); scene.add(m); isl.push(m); }
  const beacon = new THREE.Group(); const col = new THREE.Mesh(new THREE.CylinderGeometry(6, 6, 400, 20, 1, true), new THREE.MeshBasicMaterial({ color: 0x9fffd8, transparent: true, opacity: .25, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending })); col.position.y = 130; beacon.add(col);
  const br = new THREE.Mesh(new THREE.TorusGeometry(16, 1.2, 10, 48), new THREE.MeshBasicMaterial({ color: 0xffd27a })); br.rotation.x = Math.PI / 2; beacon.add(br); beacon.visible = false; scene.add(beacon);
  const tick = (t, dt) => { sky.material.uniforms.uTime.value = t; clouds.forEach(s => { s.position.z += dt * 60; if (s.position.z > 30) s.position.z -= 420; }); mobil.position.y = Math.sin(t * 1.5) * .4; mobil.rotation.z = Math.sin(t * .8) * .05; };
  // Selber fliegen: Welt scrollt um das Mobil herum, Ziel-Leuchtturm zeigt den Weg
  const V = { x: 0, z: 0, yaw: 0, pitchY: 0, sp: 30, tx: 0, tz: 0 };
  const setup = (dist, ang) => { V.x = 0; V.z = 0; V.yaw = ang; V.tx = Math.sin(ang) * dist; V.tz = Math.cos(ang) * dist; beacon.visible = true; mobil.position.set(0, 0, 0); };
  const steer = (t, dt, ix, iy, boost, mul) => {
    sky.material.uniforms.uTime.value = t;
    V.yaw -= ix * dt * 1.4; V.pitchY = Math.max(-25, Math.min(25, V.pitchY + iy * dt * 14));
    const target = (34 + boost * 30) * mul; V.sp += (target - V.sp) * Math.min(1, dt * 1.5);
    const dx = Math.sin(V.yaw) * V.sp * dt, dz = Math.cos(V.yaw) * V.sp * dt; V.x += dx; V.z += dz;
    for (const s of clouds) { s.position.x -= dx; s.position.z -= dz; if (s.position.x > 200) s.position.x -= 400; if (s.position.x < -200) s.position.x += 400; if (s.position.z > 200) s.position.z -= 400; if (s.position.z < -200) s.position.z += 400; }
    for (const m of isl) { m.position.x -= dx; m.position.z -= dz; if (m.position.x > 700) m.position.x -= 1400; if (m.position.x < -700) m.position.x += 1400; if (m.position.z > 700) m.position.z -= 1400; if (m.position.z < -700) m.position.z += 1400; }
    beacon.position.set(V.tx - V.x, -60, V.tz - V.z); br.rotation.z = t;
    mobil.position.y += (V.pitchY - mobil.position.y) * Math.min(1, dt * 3);
    mobil.rotation.set(0, V.yaw - Math.PI / 2, 0); mobil.rotateX(ix * .35); 
    return Math.hypot(V.tx - V.x, V.tz - V.z);
  };
  return { scene, mobil, tick, steer, setup, V, beacon };
}

// ---------- Echter Massstab: Stadt x5 (Wichtel ~15 cm, Menschen ~1.8 m) + Leben am Tag ----------
export const LIFE = { focus: new THREE.Vector3(), day: 0 };
const SC = 6.3;
function makeCar(col) {
  const g = new THREE.Group(), m = new THREE.MeshStandardMaterial({ color: col, metalness: .5, roughness: .35 });
  const body = new THREE.Mesh(MD.roundBox(4.4, 1.2, 9.5, .5), m); body.position.y = 1.5; g.add(body);
  const cab = new THREE.Mesh(MD.roundBox(4, 1.3, 5, .5), new THREE.MeshStandardMaterial({ color: 0x1a2230, metalness: .7, roughness: .15 })); cab.position.set(0, 2.7, -.4); g.add(cab);
  const wm = new THREE.MeshStandardMaterial({ color: 0x151515, roughness: .8 });
  for (const [x, z] of [[-2.1, 3], [2.1, 3], [-2.1, -3.2], [2.1, -3.2]]) { const w = new THREE.Mesh(new THREE.CylinderGeometry(.95, .95, .7, 16), wm); w.rotation.z = Math.PI / 2; w.position.set(x, .95, z); g.add(w); }
  const hl = new THREE.MeshStandardMaterial({ color: 0xfff6d0, emissive: 0xfff0b0, emissiveIntensity: 2 }); for (const x of [-1.5, 1.5]) { const h = new THREE.Mesh(new THREE.SphereGeometry(.35, 8, 6), hl); h.position.set(x, 1.6, 4.8); g.add(h); }
  g.traverse(o => { if (o.isMesh) o.castShadow = true; }); return g;
}
function makePigeon() {
  const g = new THREE.Group(), m = new THREE.MeshStandardMaterial({ color: 0x8a8f9a, roughness: .9 });
  const b = new THREE.Mesh(new THREE.SphereGeometry(.9, 10, 8), m); b.scale.set(.8, .75, 1.2); b.position.y = .9; g.add(b);
  const h = new THREE.Mesh(new THREE.SphereGeometry(.45, 8, 6), new THREE.MeshStandardMaterial({ color: 0x5a6a7a })); h.position.set(0, 1.6, .9); g.add(h);
  const bk = new THREE.Mesh(new THREE.ConeGeometry(.12, .4, 6), new THREE.MeshStandardMaterial({ color: 0xd8a040 })); bk.rotation.x = Math.PI / 2; bk.position.set(0, 1.55, 1.4); g.add(bk);
  return g;
}
export function buildTown(dest) {
  const T0 = dest.style === 'polar' ? buildTownRaw(dest) : (OSM[dest.id] && OSM[dest.id].b) ? buildCityOSM(dest, OSM[dest.id]) : buildCity(dest), scene = T0.scene, KS = new Set(T0.keepSmall || []);
  const world = new THREE.Group(); const keep = [];
  for (const o of [...scene.children]) { if (KS.has(o) || o.isLight || o.type === 'Points' || (o.material && o.material.uniforms && o.material.uniforms.uNight)) continue; keep.push(o); }
  // Landeplatz & Markierungen bleiben in Wichtelgrösse
  keep.forEach(o => { const small = o.geometry && (o.geometry.type === 'RingGeometry' || (o.geometry.type === 'CylinderGeometry' && o.geometry.parameters.radiusTop === 4) || (o.geometry.type === 'TorusGeometry' && o.geometry.parameters.radius === 3.7)); scene.remove(o); if (small) { o.position.x *= SC; o.position.z *= SC; scene.add(o); } else world.add(o); });
  world.scale.setScalar(SC); scene.add(world);
  scene.fog.density = T0.city ? .0011 : .0022;
  const c2 = T0.colliders.map(c => ({ ...c, x: c.x * SC, z: c.z * SC, hw: c.hw * SC, hd: c.hd * SC, top: c.top >= 999 ? 999 : c.top * SC, roof: c.roof ? { rh: c.roof.rh * SC, half: c.roof.half * SC } : undefined }));
  const ci2 = T0.circles.map(c => ({ ...c, x: c.x * SC, z: c.z * SC, r: c.r * SC }));
  const houses = T0.houses.map(h => ({ ...h, pos: h.pos.clone().multiplyScalar(SC) }));
  const HG = OSM[dest.id] && OSM[dest.id].hgt, th = HG ? makeTH(HG) : null;
  if (th) { applyTerrain(world, th); for (const o of scene.children) if (o !== world && !o.isLight && !(o.material && o.material.uniforms) && o.type !== 'Points') o.position.y += th(o.position.x, o.position.z); for (const c of c2) if (c.top < 999) c.top += th(c.x, c.z); for (const c of ci2) if (c.top !== undefined) c.top += th(c.x, c.z); for (const h of houses) h.pos.y = th(h.pos.x, h.pos.z); }
  // Mondlicht folgt dem Wichtel (scharfe Schatten trotz grosser Stadt)
  const moon = scene.children.find(o => o.isDirectionalLight), hemi = scene.children.find(o => o.isHemisphereLight);
  if (moon) { moon.target = new THREE.Object3D(); scene.add(moon.target); }
  const anim = T0.anim.slice();
  const sky = scene.children.find(o => o.material && o.material.uniforms && o.material.uniforms.uNight);
  anim.push(() => { const f = LIFE.focus, d = LIFE.day; if (sky) sky.position.set(f.x, 0, f.z); if (moon) { const cam = moon.shadow.camera, tex = (cam.right - cam.left) / moon.shadow.mapSize.x, sx = Math.round(f.x / tex) * tex, sz = Math.round(f.z / tex) * tex; moon.shadow.normalBias = .06; moon.position.set(sx + 30, f.y + 60, sz + 20); moon.target.position.set(sx, f.y, sz); moon.intensity = 1.2 + d * 1.8; moon.color.setRGB(.8 + d * .2, .85 + d * .12, 1 - d * .1); } if (hemi) hemi.intensity = 1 + d * 1.2; if (sky) sky.material.uniforms.uNight.value = dest.style === 'polar' ? .8 : 1 - d; scene.fog.color.setRGB(.05 + d * .5, .1 + d * .5, .2 + d * .5); });
  // ---- Stadtleben: Menschen, Autos, Busse/Trams, Tauben – und sie reagieren auf den Wichtel ----
  const life = new THREE.Group(); scene.add(life);
  const peds = [], cars = [], birds = [], G = T0.city ? { P: T0.city.P * SC, ST: T0.city.ST * SC, N: T0.city.N, E: T0.city.EXT * SC, C: T0.city.C } : { P: 0, ST: 9 * SC, N: 0, E: 90 * SC, C: {} };
  const bubble = (txt) => { const c = document.createElement('canvas'); c.width = 256; c.height = 96; const g = c.getContext('2d'); g.fillStyle = 'rgba(255,255,255,.95)'; g.beginPath(); g.roundRect(4, 4, 248, 70, 24); g.fill(); g.beginPath(); g.moveTo(110, 72); g.lineTo(128, 94); g.lineTo(140, 72); g.fill(); g.fillStyle = '#1a1a24'; g.font = '700 30px system-ui'; g.textAlign = 'center'; g.fillText(txt, 128, 50); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthTest: false })); sp.scale.set(8, 3, 1); sp.renderOrder = 9; return sp; };
  const SAY = ['Ein Wichtel?!', 'Schau mal!', 'Was war das?', 'Süss!', 'Foto!', 'Hä?!'];
  if (dest.style !== 'polar' && CH.ready) {
    const NP = LOWD ? 9 : 14; for (let i = 0; i < NP; i++) { const pr = CH.randomPerson(i * 13 + dest.id.length * 7); const h = CH.makeHuman(pr); h.userData.kid = pr.age === 'kind'; const k = (i % (2 * G.N + 1)) - G.N, sd = i % 2 ? 1 : -1, along = i % 4 < 2; h.userData.path = { along, off: k * G.P + sd * (G.ST / 2 + 1.4 * SC), t: (Math.random() * 2 - 1) * G.E, dir: Math.random() < .5 ? 1 : -1, sp: 7 + Math.random() * 3, st: 'walk', stT: 0 }; const b = bubble('❗'); b.position.y = 14; b.visible = false; h.add(b); h.userData.bub = b; h.visible = false; life.add(h); peds.push(h); }
    if (dest.id !== 'tokio') { const dg = CH.makeAnimal('dog'); dg.userData.follow = peds[0]; life.add(dg); peds.push(dg); }
    if (!G.C.nocars) { const cc = [0xc4161c, 0x2a4a8a, 0xe8e8e8, 0x1a1a1a, 0x4a6a3a, 0xd8a62a, 0x8a8e94];
      for (let i = 0; i < 9; i++) { const kind = (G.C.taxi && i % 2) ? 'taxi' : (G.C.bus && i === 0) ? 'bus' : (G.C.tram && i === 0) ? 'tram' : (dest.id === 'volketswil' && i === 0) ? 'bus' : null; const col = kind === 'taxi' ? 0xf4c20d : kind === 'bus' ? (G.C.bus ? 0xc8141a : 0x2a5aa8) : kind === 'tram' ? 0x1a5ab8 : cc[i % 7]; const c = carGeo(col, kind); c.scale.setScalar(SC); const k = (i % (2 * G.N + 1)) - G.N, dir = i % 2 ? 1 : -1; c.userData.p = { along: i % 3 !== 1, k, lane: k * G.P + dir * 2.1 * SC, dir, t: (Math.random() * 2 - 1) * G.E, sp: (kind ? 45 : 70 + Math.random() * 30), cur: 0 }; c.visible = false; life.add(c); cars.push(c); } }
    for (let i = 0; i < 12; i++) { const b = makePigeon(); b.position.set((Math.random() - .5) * 2 * G.E * .6, 0, (Math.random() - .5) * 2 * G.E * .6); b.userData.home = b.position.clone(); b.rotation.y = Math.random() * 6; life.add(b); birds.push(b); }
  }
  // Bei echten Karten: Menschen auf Gehwegen, Autos auf Strassen
  const mkPath = (pts) => { const P2 = pts.map(p => [p[0] * SC, p[1] * SC]), cum = [0]; for (let i = 1; i < P2.length; i++) cum.push(cum[i - 1] + Math.hypot(P2[i][0] - P2[i - 1][0], P2[i][1] - P2[i - 1][1])); return { P: P2, cum, len: cum[cum.length - 1] }; };
  const at = (pa, s) => { let i = 1; while (i < pa.cum.length - 1 && pa.cum[i] < s) i++; const t = (s - pa.cum[i - 1]) / Math.max(.001, pa.cum[i] - pa.cum[i - 1]), a = pa.P[i - 1], b = pa.P[i]; return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, Math.atan2(b[0] - a[0], b[1] - a[1])]; };
  if (T0.paths) { const W = T0.paths.walk.map(mkPath).filter(p => p.len > 120), Cr = T0.paths.car.map(c => mkPath(c.pts)).filter(p => p.len > 200);
    peds.forEach((h, i) => { if (!h.userData.path || !W.length) return; h.userData.path.pa = W[(i * 7) % W.length]; h.userData.path.t = Math.random() * h.userData.path.pa.len; });
    cars.forEach((c, i) => { if (!Cr.length) return; c.userData.p.pa = Cr[(i * 5) % Cr.length]; c.userData.p.t = Math.random() * c.userData.p.pa.len; c.userData.p.lat = (c.userData.p.dir > 0 ? 1 : -1) * 1.8 * SC; }); }
  LIFE.seen = 0;
  anim.push((t, dt) => {
    const dayOn = LIFE.day > .25, F = LIFE.focus, hid = LIFE.hidden;
    for (const h of peds) {
      h.visible = dayOn; if (!dayOn) continue;
      if (h.userData.follow) { const f = h.userData.follow; const tg = f.position.clone().add(new THREE.Vector3(6, 0, 4)); const to = tg.sub(h.position).setY(0); if (to.length() > 1) { h.position.addScaledVector(to.normalize(), Math.min(dt * 10, to.length())); h.rotation.y = Math.atan2(-to.z, to.x); } continue; }
      const p = h.userData.path, dx = F.x - h.position.x, dz = F.z - h.position.z, d = Math.hypot(dx, dz);
      const fwd = p.along ? [0, p.dir] : [p.dir, 0], ahead = (dx * fwd[0] + dz * fwd[1]) / Math.max(d, .01);
      if (p.st === 'walk') {
        if (p.pa) { p.t += p.dir * p.sp * dt; if (p.t > p.pa.len || p.t < 0) { p.dir *= -1; p.t = Math.max(0, Math.min(p.pa.len, p.t)); } const q = at(p.pa, p.t); h.position.set(q[0], 0, q[1]); h.rotation.y = q[2] + (p.dir > 0 ? 0 : Math.PI); }
        else { p.t += p.dir * p.sp * dt; if (Math.abs(p.t) > G.E) p.dir *= -1;
        if (p.along) h.position.set(p.off, 0, p.t); else h.position.set(p.t, 0, p.off);
        h.rotation.y = p.along ? (p.dir > 0 ? 0 : Math.PI) : (p.dir > 0 ? Math.PI / 2 : -Math.PI / 2); }
        animateHuman(h, dt, p.sp);
        if (!hid && d < (LIFE.sneak ? 28 : 50) && ahead > .3 && (LIFE.rel ?? F.y) < 20) { p.st = 'stare'; p.stT = 0; h.userData.bub.visible = true; }
      } else {
        p.stT += dt; h.rotation.y = Math.atan2(dx, dz); animateHuman(h, dt, 0);
        if (p.stT > 1.2 && !p.photo) { p.photo = true; LIFE.flash = h; h.userData.bub.material.map.dispose && 0; }
        if (!hid && d < 60) LIFE.seen += dt * (d < 25 ? 30 : 14); 
        if (hid || d > 70 || p.stT > 6) { p.st = 'walk'; p.photo = false; h.userData.bub.visible = false; }
      }
      if (d < 4) { const k = (4 - d) / 4; LIFE.push = { x: dx * k, z: dz * k }; }
    }
    for (const c of cars) {
      c.visible = dayOn || c.userData.p.night; if (!c.visible) continue; const p = c.userData.p;
      // Bremsen, wenn der Wichtel vor dem Auto auf der Fahrbahn steht
      let fx = p.along ? 0 : p.dir, fz = p.along ? p.dir : 0; if (p.pa) { fx = Math.sin(c.rotation.y); fz = Math.cos(c.rotation.y); } const rx = F.x - c.position.x, rz = F.z - c.position.z, front = rx * fx + rz * fz, lat = Math.abs(rx * fz - rz * fx);
      const block = front > 0 && front < 70 && lat < 9 && (LIFE.rel ?? F.y) < 6;
      p.cur += ((block ? 0 : p.sp) - p.cur) * Math.min(1, dt * (block ? 4 : 1));
      if (block && front < 45 && !p.honked) { p.honked = true; LIFE.honk = c; } if (!block) p.honked = false;
      if (p.pa) { p.t += p.cur * dt * p.dir; if (p.t > p.pa.len) p.t = 0; if (p.t < 0) p.t = p.pa.len; const q = at(p.pa, p.t), ry = q[2] + (p.dir > 0 ? 0 : Math.PI); c.position.set(q[0] + Math.cos(ry) * p.lat * 0 - Math.cos(q[2]) * p.lat, 0, q[1] + Math.sin(q[2]) * p.lat); c.rotation.y = ry; }
      else { p.t += p.cur * dt * p.dir; if (p.t > G.E + 60) p.t = -G.E - 60; if (p.t < -G.E - 60) p.t = G.E + 60; }
      if (p.pa) {} else if (p.along) { c.position.set(p.lane, 0, p.t); c.rotation.y = p.dir > 0 ? 0 : Math.PI; } else { c.position.set(p.t, 0, p.lane); c.rotation.y = p.dir > 0 ? Math.PI / 2 : -Math.PI / 2; }
      if (Math.hypot(rx, rz) < 10 && (LIFE.rel ?? F.y) < 6) LIFE.bump = c;
    }
    for (const b of birds) { const d = Math.hypot(F.x - b.position.x, F.z - b.position.z); if (d < 20 || b.userData.fly > 0) { b.userData.fly = (b.userData.fly || 4) - dt; b.position.y += dt * 14; b.position.x += Math.sin(b.rotation.y) * dt * 20; b.position.z += Math.cos(b.rotation.y) * dt * 20; b.rotation.x = Math.sin(t * 30) * .4; if (b.userData.fly <= 0) { b.userData.fly = 0; b.position.copy(b.userData.home); b.rotation.x = 0; } } else { b.rotation.x = Math.sin(t * 9 + b.id) > .7 ? .5 : 0; if (Math.random() < dt * .4) b.rotation.y += (Math.random() - .5) * 2; } b.visible = dayOn || b.userData.fly > 0; }
  });
  if (T0.city) scene.add(life);
  if (th) { for (const b of birds) { b.userData.home.y = th(b.userData.home.x, b.userData.home.z); b.position.y = b.userData.home.y; } anim.push(() => { for (const o of life.children) if (!birds.includes(o)) o.position.y = th(o.position.x, o.position.z); }); }
  const sp0 = T0.spawn.clone().multiplyScalar(SC), pd0 = T0.pad.clone().multiplyScalar(SC); if (th) { sp0.y = th(sp0.x, sp0.z); pd0.y = th(pd0.x, pd0.z); }
  return { ...T0, colliders: c2, circles: ci2, houses, anim, spawn: sp0, pad: pd0, W: 999 * SC, D: 999 * SC, th };
}

// ================= Neue Städte: echtes Strassennetz in Metern =================
function canvasTex(w, h, draw, rep) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; if (rep) t.repeat.set(rep[0], rep[1]); t.anisotropy = 4; return t; }
function noiseFill(g, w, h, base, v, n = 4000) { g.fillStyle = base; g.fillRect(0, 0, w, h); for (let i = 0; i < n; i++) { const k = Math.random() * v - v / 2; g.fillStyle = `rgba(${k > 0 ? '255,255,255' : '0,0,0'},${Math.abs(k)})`; g.fillRect(Math.random() * w, Math.random() * h, 2, 2); } }
const CITY = {
  volketswil: { shops: ['Bäckerei', 'Apotheke', 'Coiffeur', 'Kiosk', 'Pizzeria', 'Velos'], walls: ['#e8e0d0', '#d8d2c4', '#f0e6d2', '#cfd6dc', '#e8d8b0', '#d8e0d0', '#f0d8c8', '#c8d0e0'], roofs: [0x8a3a2a, 0x4a4a50], mode: 'suburb', car: 0x2a5a9a },
  zuerich: { shops: ['Confiserie', 'Café', 'Buchhandlung', 'Uhren', 'Apotheke', 'Bäckerei'], walls: ['#e8d8b8', '#d8c0a0', '#f0e0c8', '#c8d8d0', '#e8c8b0', '#d8a890', '#b8c8a8', '#e8b8a0', '#a8b8c8', '#f0e8a8'], roofs: [0x8a3a2a, 0x6a3020], mode: 'old', tram: true },
  berge: { shops: ['Sport', 'Bäckerei', 'Hotel', 'Café', 'Chäsi'], walls: ['#6a4a2a', '#7a5a38', '#5a3c22'], roofs: [0x5a5a60, 0x4a4a50], mode: 'chalet', nocars: true },
  paris: { shops: ['Boulangerie', 'Café', 'Fromagerie', 'Pâtisserie', 'Fleurs', 'Brasserie'], walls: ['#e8dcc4', '#efe4cc', '#e0d4bc'], roofs: [0x4a5058, 0x3a4048], mode: 'haussmann', terrace: true },
  london: { shops: ['Pub', 'Tea Room', 'Books', 'Bakery', 'Chemist', 'Fish & Chips'], walls: ['#c88878', '#b87868', '#d8a090', '#e8e0d0', '#c09080'], roofs: [0x3a3a40, 0x4a4a50], mode: 'terrace', bus: true, phone: true },
  newyork: { shops: ['DELI', 'PIZZA', 'DINER', 'BAGELS', 'DRUGSTORE', 'COFFEE'], walls: ['#8a7a6a', '#6a6a70', '#9a8a7a', '#5a5a64'], roofs: [0x3a3a40], mode: 'towers', taxi: true },
  tokio: { shops: ['ラーメン', 'コンビニ', 'カフェ', 'すし', 'ゲーム', '本屋'], walls: ['#e8e8e8', '#d0d4d8', '#c8c0b8', '#f0ece4', '#d8e0e8', '#e8d8d0'], roofs: [0x3a3a40], mode: 'tokyo', neon: true, vend: true }
};
// Fassaden-Textur: neutrale Wand (Foto) + Fenster-Stil; Farbe kommt pro Haus per Vertex-Farbe dazu
function facadeTex(fs, win, shut, seed) {
  return canvasTex(256, 320, (g, w, h) => {
    const im = MD.photoImg(fs === 'brick' ? 'brick' : (seed % 2 ? 'plast' : 'plast2'));
    if (im.complete && im.naturalWidth) { for (let y = 0; y < h; y += 128) for (let x = 0; x < w; x += 128) g.drawImage(im, x, y, 128, 128); g.globalCompositeOperation = 'multiply'; g.fillStyle = fs === 'brick' ? '#e0d4cc' : '#f4f1ea'; g.fillRect(0, 0, w, h); g.globalCompositeOperation = 'source-over'; }
    else noiseFill(g, w, h, '#ece8e0', .06, 3000);
    const R = (k) => { const x = Math.sin(seed * 91.7 + k * 12.9) * 43758.5; return x - Math.floor(x); };
    for (let f = 0; f < 4; f++) {
      // Gesims zwischen Stockwerken
      if (fs !== 'brick' || win === 'tall') { g.fillStyle = 'rgba(255,255,255,.35)'; g.fillRect(0, f * 80 + 76, w, 4); g.fillStyle = 'rgba(0,0,0,.18)'; g.fillRect(0, f * 80 + 79, w, 1); }
      for (let c = 0; c < 4; c++) {
        const k = f * 4 + c, cx = c * 64 + 32, lit = R(k) < .38, star = lit && R(k + 50) < .3, flowers = R(k + 90) < .35;
        let ww = 30, wh = 46, top = f * 80 + 14; if (win === 'tall') { ww = 26; wh = 56; top = f * 80 + 8; } if (win === 'modern') { ww = 54; wh = 36; top = f * 80 + 22; } if (win === 'small') { ww = 26; wh = 34; top = f * 80 + 24; }
        const x = cx - ww / 2;
        // Fenstergewände (Stein-Rahmen)
        g.fillStyle = fs === 'brick' ? '#e8e2d6' : 'rgba(255,255,255,.75)'; g.fillRect(x - 4, top - 4, ww + 8, wh + 9);
        if (win === 'arch' || win === 'tall') { g.beginPath(); g.arc(cx, top + 2, ww / 2 + 4, Math.PI, 0); g.fill(); }
        // Glas: dunkel mit Himmelspiegelung oder warm beleuchtet mit Vorhang
        g.fillStyle = lit ? ['#ffcf7a', '#ffe2a8', '#f8c060'][k % 3] : '#26303e'; g.fillRect(x, top, ww, wh); if (win === 'arch' || win === 'tall') { g.beginPath(); g.arc(cx, top + 1, ww / 2, Math.PI, 0); g.fill(); }
        if (!lit) { const gr = g.createLinearGradient(x, top, x + ww, top + wh); gr.addColorStop(0, 'rgba(170,200,235,.45)'); gr.addColorStop(.5, 'rgba(40,55,80,0)'); g.fillStyle = gr; g.fillRect(x, top, ww, wh); }
        else { g.fillStyle = 'rgba(255,255,255,.35)'; g.fillRect(x, top, 7, wh); g.fillRect(x + ww - 7, top, 7, wh); if (R(k + 7) < .5) { g.fillStyle = 'rgba(90,50,20,.35)'; g.fillRect(x + 8, top + wh - 14, 10, 14); } }
        // Adventsstern im Fenster
        if (star) { g.fillStyle = '#fff6c8'; g.beginPath(); for (let i = 0; i < 16; i++) { const a = i * Math.PI / 8, r = i % 2 ? 4 : 10; g.lineTo(cx + Math.cos(a) * r, top + 16 + Math.sin(a) * r); } g.fill(); }
        // Sprossen
        g.fillStyle = win === 'modern' ? '#3a3a40' : '#f4f0e8'; if (win !== 'modern') { g.fillRect(cx - 1, top, 2, wh); g.fillRect(x, top + wh * .42, ww, 2); } else g.fillRect(cx - 1, top, 2, wh);
        // Fensterbank + Blumenkasten
        g.fillStyle = '#ffffff'; g.fillRect(x - 5, top + wh + 1, ww + 10, 4);
        if (flowers && f < 3 && fs !== 'modern') { g.fillStyle = '#6a4a2a'; g.fillRect(x - 2, top + wh + 5, ww + 4, 6); for (let i = 0; i < 7; i++) { g.fillStyle = ['#d8203a', '#f0f0f0', '#2a8a3a'][i % 3]; g.beginPath(); g.arc(x + 2 + i * (ww / 6), top + wh + 4, 3, 0, 7); g.fill(); } }
        // Fensterläden
        if (shut) { g.fillStyle = shut; g.fillRect(x - 14, top, 10, wh); g.fillRect(x + ww + 4, top, 10, wh); g.fillStyle = 'rgba(0,0,0,.25)'; for (let yy = top + 3; yy < top + wh; yy += 5) { g.fillRect(x - 14, yy, 10, 1); g.fillRect(x + ww + 4, yy, 10, 1); } }
      }
    }
  });
}
let LOWD = false; export function setLow(v) { LOWD = !!v; }
const FMAT = new Map(), SMAT = new Map();
function sharedMat(k, mk) { if (!SMAT.has(k)) SMAT.set(k, mk()); return SMAT.get(k); }
function facadeMat(fs, win, shut, seed) {
  const k = [fs, win, shut, seed % 2].join('|');
  if (!FMAT.has(k)) { const t = facadeTex(fs, win, shut, seed); const m = new THREE.MeshStandardMaterial({ map: t, roughness: .88, vertexColors: true, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: .2 }); FMAT.set(k, m); const im = MD.photoImg(fs === 'brick' ? 'brick' : (seed % 2 ? 'plast' : 'plast2')); if (!(im.complete && im.naturalWidth)) im.addEventListener('load', () => { const t2 = facadeTex(fs, win, shut, seed); m.map = m.emissiveMap = t2; m.needsUpdate = true; }); }
  return FMAT.get(k);
}
function tint(geo, hex) { const c = new THREE.Color(hex), n = geo.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; } geo.setAttribute('color', new THREE.BufferAttribute(a, 3)); return geo; }
const M3 = (k, color, ex = {}) => sharedMat(k, () => new THREE.MeshStandardMaterial(Object.assign({ color, roughness: .8 }, ex)));
function bldg(o) { // Haus in Metern: w (Fassade), d (Tiefe), floors, roof: 'gable'|'flat'|'mansard'
  const g = new THREE.Group(), fh = o.fh || 3, h = o.floors * fh, cols = Math.max(1, Math.round(o.w / 3.2));
  const geo = new THREE.BoxGeometry(o.w, h, o.d), uv = geo.attributes.uv, fl = o.floors / 4;
  for (let f = 0; f < 6; f++) { const su = f < 2 ? o.d / 12.8 : f < 4 ? 0 : o.w / 12.8, sv = f === 2 || f === 3 ? 0 : fl; for (let i = 0; i < 4; i++) { const k = f * 4 + i; uv.setXY(k, uv.getX(k) * su, uv.getY(k) * sv); } }
  const rnd = (k) => { const x = Math.sin((o.seed + 1) * 127.1 + k * 311.7) * 43758.5453; return x - Math.floor(x); };
  const wc = new THREE.Color(o.wall); { const hsl = {}; wc.getHSL(hsl); wc.setHSL(hsl.h + (rnd(1) - .5) * .04, Math.min(1, hsl.s * (.8 + rnd(2) * .5)), Math.min(.92, hsl.l * (.92 + rnd(3) * .14))); }
  const body = new THREE.Mesh(tint(geo, wc), facadeMat(o.fs, o.win || 'sq', o.shut || null, o.seed)); body.position.y = h / 2; g.add(body);
  const add = (geo2, mat, x, y, z, ry = 0) => { const m = new THREE.Mesh(geo2, mat); m.position.set(x, y, z); m.rotation.y = ry; g.add(m); return m; };
  const stone = M3('stone', 0xb8b0a4, { map: MD.photo('pave', 'd', [1, 1]) }), trim = M3('trim', 0xf2eee6), iron = M3('iron', 0x1e2024, { metalness: .6, roughness: .45 }), wood = M3('woodd', 0x6a4426, { map: MD.photo('woodf', 'd', [.5, .5]) });
  // Sockel aus Stein
  add(new THREE.BoxGeometry(o.w + .12, .7, o.d + .12), stone, 0, .35, 0);
  // Gesimse aussen (3D) bei Altstadt/Paris/Chalet
  if (o.mode === 'old' || o.mode === 'haussmann' || o.mode === 'terrace') for (let f = 1; f < o.floors; f++) if (o.mode !== 'terrace' || f === 1) add(new THREE.BoxGeometry(o.w + .2, .18, o.d + .2), trim, 0, f * fh, 0);
  add(new THREE.BoxGeometry(o.w + .5, .35, o.d + .5), o.rt === 'flat' ? stone : trim, 0, h - .1, 0);
  // Balkone
  const bays = Math.max(1, Math.round(o.w / 3.2)), bx = k => -o.w / 2 + (k + .5) * (o.w / bays);
  const railGeo = (len) => LOWD ? mergedGeo([[new THREE.BoxGeometry(len, 1, .04), 0, .5, 0]]) : mergedGeo([[new THREE.BoxGeometry(len, .06, .06), 0, 1, 0], ...Array.from({ length: Math.max(2, Math.round(len / .3)) }, (_, i) => [new THREE.BoxGeometry(.03, 1, .03), -len / 2 + i * len / Math.max(1, Math.round(len / .3) - 1), .5, 0])]);
  if (o.mode === 'haussmann') { for (const f of [2, o.floors - 1]) { add(new THREE.BoxGeometry(o.w, .15, .9), stone, 0, f * fh + .1, o.d / 2 + .45); add(railGeo(o.w), iron, 0, f * fh + .15, o.d / 2 + .88); } }
  else if (o.fs === 'balcony' || (o.mode === 'old' && rnd(4) < .3)) { for (let f = 1; f < o.floors; f++) for (let k = 0; k < bays; k++) { if (o.mode !== 'suburb' && rnd(10 + f * 7 + k) > .55) continue; const bw = Math.min(2.8, o.w / bays - .3), wdM = o.mode === 'chalet' ? wood : o.mode === 'suburb' ? M3('balc', 0xd8d8d4) : iron; add(new THREE.BoxGeometry(bw, .14, 1.1), o.mode === 'chalet' ? wood : stone, bx(k), f * fh + .05, o.d / 2 + .55); if (o.mode === 'suburb') add(new THREE.BoxGeometry(bw, .9, .06), M3('glassb', 0x9ab8c8, { metalness: .4, roughness: .1, transparent: true, opacity: .55 }), bx(k), f * fh + .55, o.d / 2 + 1.08); else add(railGeo(bw), wdM, bx(k), f * fh + .1, o.d / 2 + 1.07); } }
  // New York: Feuertreppen aus Eisen
  if (o.mode === 'towers' && rnd(5) < .75) { const fx = o.w / 2 - 3; for (let f = 1; f < Math.min(o.floors, 12); f++) { add(new THREE.BoxGeometry(3.6, .08, 1.2), iron, fx - 1, f * fh, o.d / 2 + .6); add(railGeo(3.6), iron, fx - 1, f * fh, o.d / 2 + 1.18); const ld = add(new THREE.BoxGeometry(.5, .05, Math.hypot(fh, 2.6)), iron, fx - 1, f * fh - fh / 2, o.d / 2 + .6); ld.rotation.set(0, Math.PI / 2, 0); ld.rotateX(Math.atan2(fh, 2.6) * (f % 2 ? 1 : -1)); } }
  // Tokio: Klimageräte und Wäsche
  if (o.mode === 'tokyo') for (let f = 1; f < o.floors; f++) { if (rnd(20 + f) < .6) add(new THREE.BoxGeometry(.8, .55, .35), M3('ac', 0xe8e8e4), bx(f % bays) + .9, f * fh + .4, o.d / 2 + .18); if (rnd(40 + f) < .35) add(new THREE.BoxGeometry(1.6, .6, .04), M3('laundry' + (f % 3), [0x8ab8e8, 0xf0f0f0, 0xe8a0b0][f % 3]), bx((f + 1) % bays), f * fh + 1.4, o.d / 2 + .9); }
  // Kamine und Gauben auf Satteldächern
  if (o.rt === 'gable') { const rh = Math.min(o.w, o.d) * .42; const nch = 1 + Math.floor(rnd(6) * 2); for (let i = 0; i < nch; i++) { const cx = (rnd(7 + i) - .5) * o.w * .7; add(new THREE.BoxGeometry(.7, rh + 1.2, .7), o.fs === 'brick' ? M3('chimb', 0x8a4a3a, { map: MD.photo('brick', 'd', [.4, .4]) }) : M3('chimp', 0xd8d0c4), cx, h + rh * .5 + .6, (rnd(8 + i) - .5) * o.d * .3); if (o.mode === 'terrace') for (let p = 0; p < 3; p++) add(new THREE.CylinderGeometry(.09, .11, .45, 8), M3('pot', 0xb8603a), cx - .2 + p * .2, h + rh + 1.4, 0); }
    if (rnd(9) < .55 && o.w > 7) { const nd = o.w > 10 ? 2 : 1; for (let i = 0; i < nd; i++) { const dx = (i - (nd - 1) / 2) * o.w * .4, dz = o.d * .22; const dm = new THREE.Group(); const b = new THREE.Mesh(new THREE.BoxGeometry(1.6, 1.4, 1.6), M3('dorm', 0xf0ece4)); b.position.y = .7; dm.add(b); const gl = new THREE.Mesh(new THREE.PlaneGeometry(.9, .9), M3('dwin', 0x2a3442, { emissive: 0xffc870, emissiveIntensity: rnd(30 + i) < .4 ? 1 : 0 })); gl.position.set(0, .75, .81); dm.add(gl); const rf = new THREE.Mesh(new THREE.ConeGeometry(1.35, .9, 4, 1), M3('dormr', 0x5a4a44)); rf.rotation.y = Math.PI / 4; rf.position.y = 1.85; dm.add(rf); dm.position.set(dx, h + rh * .3, dz); g.add(dm); } }
    // Dachrinne
    for (const sz of [-1, 1]) add(new THREE.CylinderGeometry(.08, .08, o.w + .8, 8), M3('gutter', 0x8a8e94, { metalness: .7, roughness: .35 }), 0, h + .02, sz * (o.d / 2 + .45)).rotation.z = Math.PI / 2;
    // Weihnachtsbeleuchtung an der Dachkante (bei manchen Häusern)
    if (rnd(11) < .45) { const lm = [M3('xl0', 0xfff0c0, { emissive: 0xffe0a0, emissiveIntensity: 2.5 }), M3('xl1', 0xff4040, { emissive: 0xff2020, emissiveIntensity: 2.5 }), M3('xl2', 0x40ff80, { emissive: 0x30e070, emissiveIntensity: 2.5 }), M3('xl3', 0x60a0ff, { emissive: 0x4080ff, emissiveIntensity: 2.5 })]; const multi = rnd(12) < .5; const n = Math.round(o.d * (LOWD ? .5 : 1.1)); for (const sx of [-1, 1]) for (let i = 0; i <= n; i++) { const t = i / n, zz = -o.d / 2 - .5 + t * (o.d + 1), yy = h + (1 - Math.abs(zz) / (o.d / 2 + .5)) * rh + .15; add(new THREE.BoxGeometry(.14, .14, .14), multi ? lm[i % 4] : lm[0], sx * (o.w / 2 + .42), yy, zz); } } }
  // Flachdach: Lüftung, Antenne, Solarzellen
  if (o.rt === 'flat') { if (rnd(13) < .7) add(new THREE.BoxGeometry(1.4, .9, 1), M3('vent', 0x9a9ea4, { metalness: .5 }), (rnd(14) - .5) * o.w * .6, h + 1, (rnd(15) - .5) * o.d * .5); if (rnd(16) < .5) add(new THREE.CylinderGeometry(.03, .03, 3, 4), iron, o.w * .3, h + 2, -o.d * .3); if (o.mode === 'suburb' && rnd(17) < .6) { const sp = add(new THREE.BoxGeometry(o.w * .6, .08, o.d * .4), M3('solar', 0x1a2a4a, { metalness: .7, roughness: .2 }), 0, h + .9, 0); sp.rotation.x = -.35; } }
  // Garten bei Einfamilienhäusern und Chalets
  if ((o.mode === 'suburb' || o.mode === 'chalet') && o.floors <= 3 && !o.shop) { const hedge = M3('hedge', o.snow ? 0x3a5a3a : 0x2e5a2a); const fz = o.d / 2 + 3.2; if (rnd(18) < .6) { add(new THREE.BoxGeometry(o.w * .35, 1, .7), hedge, -o.w * .33, .5, fz); add(new THREE.BoxGeometry(o.w * .35, 1, .7), hedge, o.w * .33, .5, fz); } else { const fl = mergedGeo(Array.from({ length: Math.round(o.w / .25) }, (_, i) => [new THREE.BoxGeometry(.08, .8, .04), -o.w / 2 + i * .25, .4, 0])); add(fl, wood, 0, 0, fz); }
    const mb = add(new THREE.BoxGeometry(.4, .3, .5), M3('mailbox' + (o.seed % 3), [0xc4161c, 0x2a4a8a, 0x3a3a3a][o.seed % 3]), o.w * .1 + 1.4, 1.05, fz + .2); add(new THREE.CylinderGeometry(.04, .04, .9, 6), iron, o.w * .1 + 1.4, .45, fz + .2);
    if (rnd(19) < .4) { const sm = MD.makeSnowman(.35); sm.position.set(-o.w * .3, 0, o.d / 2 + 1.8); g.add(sm); }
    if (o.mode === 'chalet') { const wp = add(new THREE.BoxGeometry(2.4, 1.4, .6), wood, -o.w / 2 + 1.6, .7, o.d / 2 + .4); } }
  // Haustür-Details: Stufen, Vordach, Adventskranz, Hausnummer
  if (!o.shop) { const dx = o.doorX || 0; add(new THREE.BoxGeometry(1.8, .18, .9), stone, dx, .09, o.d / 2 + .45); add(new THREE.BoxGeometry(1.6, .18, .5), stone, dx, .27, o.d / 2 + .25); add(new THREE.BoxGeometry(2, .1, 1.1), o.mode === 'chalet' ? wood : M3('canopy', 0x3a3e44, { metalness: .4 }), dx, 2.75, o.d / 2 + .55); if (rnd(21) < .55) { add(new THREE.TorusGeometry(.32, .1, 8, 18), M3('wreath', 0x1e5a2a, { roughness: 1 }), dx, 1.75, o.d / 2 + .2); add(new THREE.SphereGeometry(.09, 8, 6), M3('bow', 0xc4161c), dx, 1.45, o.d / 2 + .25); } const nt = signTex(String(1 + (o.seed * 7) % 98), '#1a3a6a', '#ffffff'); add(new THREE.PlaneGeometry(.45, .3), sharedMat('hn' + (1 + (o.seed * 7) % 98), () => new THREE.MeshStandardMaterial({ map: nt })), dx + 1.1, 2.3, o.d / 2 + .03); }
  const roofM = sharedMat('roof' + o.roof, () => { const red = ((o.roof >> 16) & 255) > 100, n = red ? 'roofc' : 'roofg'; return new THREE.MeshStandardMaterial({ map: MD.photo(n, 'd', [.25, .25]), normalMap: MD.photo(n, 'n', [.25, .25]), roughness: .7, color: red ? 0xffffff : 0xb0b4bc }); });
  if (o.rt === 'gable') { const rh = Math.min(o.w, o.d) * .42; const sh = new THREE.Shape(); sh.moveTo(-o.d / 2 - .5, 0); sh.lineTo(0, rh); sh.lineTo(o.d / 2 + .5, 0); sh.lineTo(-o.d / 2 - .5, 0); const rg = new THREE.ExtrudeGeometry(sh, { depth: o.w + .8, bevelEnabled: false }); rg.translate(0, 0, -(o.w + .8) / 2); rg.rotateY(Math.PI / 2); const r = new THREE.Mesh(rg, roofM); r.position.y = h; g.add(r); if (o.snow) { const s = new THREE.Mesh(rg, sharedMat('snowroof', () => new THREE.MeshStandardMaterial({ color: 0xf2f6fc, roughness: .9 }))); s.position.y = h + .12; s.scale.set(1, .98, 1); g.add(s); } g.userData.top = h + rh; }
  else if (o.rt === 'mansard') { const r = new THREE.Mesh(new THREE.CylinderGeometry(.5, 1, 1, 4, 1), roofM); r.rotation.y = Math.PI / 4; r.scale.set((o.w + .4) * .72, 3.4, (o.d + .4) * .72); r.position.y = h + 1.7; g.add(r); for (let i = 0; i < cols; i++) { const dm = new THREE.Mesh(new THREE.BoxGeometry(1, 1.4, .8), new THREE.MeshStandardMaterial({ color: 0x2a3442, emissive: 0x6a5020, emissiveIntensity: Math.random() < .3 ? 1 : 0 })); dm.position.set(-o.w / 2 + (i + .5) * o.w / cols, h + 1.4, o.d / 2 - .2); g.add(dm); } for (const cx of [-o.w / 3, o.w / 3]) { const ch = new THREE.Mesh(new THREE.BoxGeometry(.8, 2, .8), new THREE.MeshStandardMaterial({ color: 0xb8705a })); ch.position.set(cx, h + 3.6, 0); g.add(ch); } g.userData.top = h + 3.4; }
  else { const p = new THREE.Mesh(new THREE.BoxGeometry(o.w + .3, .6, o.d + .3), sharedMat('parapet', () => new THREE.MeshStandardMaterial({ color: 0x6a6e74, roughness: .8 }))); p.position.y = h + .3; g.add(p); if (o.tank) { const tk = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.4, 3, 12), new THREE.MeshStandardMaterial({ color: 0x6a4a30, roughness: .9 })); tk.position.set(o.w / 4, h + 2.6, 0); g.add(tk); } g.userData.top = h + .6; }
  // Erdgeschoss: Laden mit Schild oder Haustür
  if (o.shop) { const sw = new THREE.Mesh(new THREE.PlaneGeometry(o.w * .8, 2.4), sharedMat('shopwin', () => { const t = canvasTex(256, 96, (g, w, h) => { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#5a4630'); gr.addColorStop(1, '#2a2018'); g.fillStyle = gr; g.fillRect(0, 0, w, h); for (let y = 24; y < h; y += 26) { g.fillStyle = '#c8a070'; g.fillRect(8, y, w - 16, 3); for (let x = 12; x < w - 12; x += 9) { g.fillStyle = ['#d84a3a', '#e8c84a', '#4a8ad8', '#6ac86a', '#f0f0f0'][(x * 7 + y) % 5]; g.fillRect(x, y - 10 - (x * 3 % 6), 6, 10 + (x * 3 % 6)); } } g.fillStyle = 'rgba(180,220,255,.18)'; g.beginPath(); g.moveTo(0, 0); g.lineTo(80, 0); g.lineTo(20, h); g.lineTo(0, h); g.fill(); }); return new THREE.MeshStandardMaterial({ map: t, metalness: .3, roughness: .08, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: .55 }); })); sw.position.set(0, 1.5, o.d / 2 + .02); g.add(sw); const t = signTex(o.shop, o.signBg || '#2a2a34', '#ffe6a0'); const sg = new THREE.Mesh(new THREE.BoxGeometry(o.w * .7, .9, .15), new THREE.MeshStandardMaterial({ map: t, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: .9 })); sg.position.set(0, 3.2, o.d / 2 + .1); g.add(sg); if (o.awning) { const aw = new THREE.Mesh(new THREE.BoxGeometry(o.w * .8, .1, 1.6), new THREE.MeshStandardMaterial({ color: o.awning })); aw.position.set(0, 2.85, o.d / 2 + .8); aw.rotation.x = .25; g.add(aw); } }
  else { const dr = new THREE.Mesh(new THREE.BoxGeometry(1.2, 2.3, .2), sharedMat('door' + o.doorC, () => new THREE.MeshStandardMaterial({ color: o.doorC || 0x4a2e1a, roughness: .6 }))); dr.position.set(o.doorX || 0, 1.15, o.d / 2 + .05); g.add(dr); const lp = new THREE.Mesh(new THREE.SphereGeometry(.15, 8, 6), sharedMat('dlamp', () => new THREE.MeshStandardMaterial({ color: 0xffe0a0, emissive: 0xffd080, emissiveIntensity: 2 }))); lp.position.set((o.doorX || 0) + .9, 2.4, o.d / 2 + .15); g.add(lp); }
  if (o.neon) for (let i = 0; i < 2; i++) { const t = signTex(o.neon[i % o.neon.length], ['#ff2a6a', '#2affd0', '#ffd02a', '#7a4aff'][(o.seed + i) % 4], '#ffffff'); const n = new THREE.Mesh(new THREE.BoxGeometry(.3, 4, 1.2), new THREE.MeshStandardMaterial({ map: t, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: 1.6 })); t.rotation = Math.PI / 2; t.center.set(.5, .5); n.position.set(-o.w / 2 + 1 + i * (o.w - 2), 5 + i * 3, o.d / 2 + .7); g.add(n); }
  g.traverse(m => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; } });
  return g;
}
function carGeo(col, kind) { // einfaches, aber stimmiges Auto (Meter)
  const g = new THREE.Group(), m = new THREE.MeshStandardMaterial({ color: col, metalness: .55, roughness: .3 });
  const L = kind === 'bus' ? 11 : kind === 'tram' ? 24 : 4.4, W = kind === 'bus' || kind === 'tram' ? 2.5 : 1.8, H = kind === 'bus' ? 3 : kind === 'tram' ? 3.2 : .8;
  const body = new THREE.Mesh(MD.roundBox(W, H, L, kind ? .25 : .3), m); body.position.y = .35 + H / 2; g.add(body);
  if (!kind) { const cab = new THREE.Mesh(MD.roundBox(1.6, .65, 2.3, .25), new THREE.MeshStandardMaterial({ color: 0x18202a, metalness: .8, roughness: .1 })); cab.position.set(0, 1.45, -.2); g.add(cab); }
  else { const win = new THREE.Mesh(new THREE.BoxGeometry(W + .02, 1, L - 1), new THREE.MeshStandardMaterial({ color: 0x18202a, metalness: .7, roughness: .15, emissive: 0xffe0a0, emissiveIntensity: .25 })); win.position.y = H * .62 + .35; g.add(win); if (kind === 'tram') { const st = new THREE.Mesh(new THREE.BoxGeometry(W + .04, .35, L), new THREE.MeshStandardMaterial({ color: 0xffffff })); st.position.y = .9; g.add(st); const pg = new THREE.Mesh(new THREE.BoxGeometry(.1, 1.2, 2), new THREE.MeshStandardMaterial({ color: 0x222222 })); pg.position.set(0, H + .9, 0); pg.rotation.x = .5; g.add(pg); } }
  const wm = new THREE.MeshStandardMaterial({ color: 0x141414, roughness: .8 });
  for (const z of [L / 2 - (kind ? 1.6 : .9), -L / 2 + (kind ? 1.6 : .9)]) for (const x of [-W / 2, W / 2]) { const w = new THREE.Mesh(new THREE.CylinderGeometry(.34, .34, .25, 14), wm); w.rotation.z = Math.PI / 2; w.position.set(x, .34, z); g.add(w); }
  const hl = new THREE.MeshStandardMaterial({ color: 0xfff6d0, emissive: 0xfff0b0, emissiveIntensity: 2.5 }), tl = new THREE.MeshStandardMaterial({ color: 0xff2020, emissive: 0xff1010, emissiveIntensity: 2 });
  for (const x of [-W / 2 + .3, W / 2 - .3]) { const h = new THREE.Mesh(new THREE.BoxGeometry(.4, .15, .05), hl); h.position.set(x, .8, L / 2 + .01); g.add(h); const t = new THREE.Mesh(new THREE.BoxGeometry(.4, .15, .05), tl); t.position.set(x, .8, -L / 2 - .01); g.add(t); }
  if (kind === 'taxi') { const s = new THREE.Mesh(new THREE.BoxGeometry(.6, .25, .3), new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff0a0 })); s.position.y = 1.95; g.add(s); }
  g.traverse(o => { if (o.isMesh) o.castShadow = true; }); return g;
}
function instanced(geo, mat, list, scaleY) { const im = new THREE.InstancedMesh(geo, mat, Math.max(1, list.length)), m = new THREE.Matrix4(), q = new THREE.Quaternion(); list.forEach((p, i) => { q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), p[2] || 0); m.compose(new THREE.Vector3(p[0], p[3] || 0, p[1]), q, new THREE.Vector3(1, scaleY ? (p[4] || 1) : 1, 1)); im.setMatrixAt(i, m); }); im.count = list.length; im.castShadow = true; im.receiveShadow = true; return im; }
function mergedGeo(parts) { // [geo, x,y,z] -> eine Geometrie (gleiches Material)
  const gs = parts.map(([g, x, y, z, rx]) => { const c = g.clone(); if (rx) c.rotateX(rx); c.translate(x, y, z); return c.index ? c.toNonIndexed() : c; });
  const n = gs.reduce((a, g) => a + g.attributes.position.count, 0), pos = new Float32Array(n * 3), nor = new Float32Array(n * 3); let o = 0;
  for (const g of gs) { pos.set(g.attributes.position.array, o * 3); nor.set(g.attributes.normal.array, o * 3); o += g.attributes.position.count; }
  const r = new THREE.BufferGeometry(); r.setAttribute('position', new THREE.BufferAttribute(pos, 3)); r.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); return r;
}
export function buildCity(dest) {
  const C = CITY[dest.id] || CITY.volketswil, scene = new THREE.Scene(), colliders = [], circles = [], houses = [], anim = [];
  scene.fog = new THREE.FogExp2(dest.snow ? 0x1a2a48 : 0x1a2034, .006);
  const sky = makeSky(); scene.add(sky); anim.push(t => { sky.material.uniforms.uTime.value = t; });
  scene.add(new THREE.HemisphereLight(0xa8c4f0, 0x3a3a48, 1.1));
  const moon = new THREE.DirectionalLight(0xc8d8ff, 1.4); moon.position.set(30, 60, 20); moon.castShadow = true; moon.shadow.mapSize.set(1024, 1024); Object.assign(moon.shadow.camera, { left: -45, right: 45, top: 45, bottom: -45, near: 1, far: 200 }); moon.shadow.bias = -.0005; scene.add(moon);
  const P = 72, ST = 14, N = 2, EXT = N * P; // Strassen bei k*P, k=-N..N
  // Boden: Asphalt, Trottoirs, Wiese
  const asph = canvasTex(256, 256, (g, w, h) => noiseFill(g, w, h, dest.snow ? '#8a8e96' : '#33363d', .12, 9000), [40, 40]);
  const gs = (EXT * 2 + 160) / 5, an = dest.snow ? 'asphs' : 'asph'; const ground = new THREE.Mesh(new THREE.PlaneGeometry(EXT * 2 + 160, EXT * 2 + 160), new THREE.MeshStandardMaterial({ map: MD.photo(an, 'd', [gs, gs]), normalMap: MD.photo(an, 'n', [gs, gs]), roughness: .9, color: dest.snow ? 0xffffff : 0xb8b8b8 })); ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);
  const side = canvasTex(256, 256, (g, w, h) => { noiseFill(g, w, h, dest.snow ? '#dfe6ee' : '#9a9a96', .1, 5000); g.strokeStyle = 'rgba(0,0,0,.15)'; for (let i = 0; i <= 256; i += 32) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, 256); g.moveTo(0, i); g.lineTo(256, i); g.stroke(); } });
  const pv = (C.mode === 'old' || C.mode === 'haussmann' || C.mode === 'terrace') ? 'cobl' : 'pave', bsz = (P - ST) / 2.5; const blockM = new THREE.MeshStandardMaterial({ map: MD.photo(pv, 'd', [bsz, bsz]), normalMap: MD.photo(pv, 'n', [bsz, bsz]), roughness: .85, color: dest.snow ? 0xe8eef6 : 0xffffff });
  const lanesM = new THREE.MeshBasicMaterial({ color: 0xf0f0e8 }), lanes = [];
  for (let i = -N; i < N; i++) for (let j = -N; j < N; j++) { const cx = (i + .5) * P, cz = (j + .5) * P, bs = P - ST; const b = new THREE.Mesh(new THREE.PlaneGeometry(bs, bs), blockM); b.rotation.x = -Math.PI / 2; b.position.set(cx, .03, cz); b.receiveShadow = true; scene.add(b); }
  for (let k = -N; k <= N; k++) for (let s = -EXT; s < EXT; s += 6) { lanes.push([new THREE.PlaneGeometry(.15, 3), k * P, .02, s + 3, -Math.PI / 2]); lanes.push([new THREE.PlaneGeometry(3, .15), s + 3, .02, k * P, -Math.PI / 2]); }
  for (let k = -N; k <= N; k++) for (let l = -N; l <= N; l++) for (let z = 0; z < 5; z++) { const x0 = k * P, z0 = l * P; lanes.push([new THREE.PlaneGeometry(.5, 3.5), x0 - 3 + z * 1.4, .025, z0 + ST / 2 + 1.5, -Math.PI / 2]); lanes.push([new THREE.PlaneGeometry(3.5, .5), x0 + ST / 2 + 1.5, .025, z0 - 3 + z * 1.4, -Math.PI / 2]); }
  scene.add(new THREE.Mesh(mergedGeo(lanes), lanesM));
  if (dest.lake) { const lake = new THREE.Mesh(new THREE.PlaneGeometry(EXT * 2 + 160, 120), new THREE.MeshStandardMaterial({ color: 0x1a3a5a, roughness: .08, metalness: .5 })); lake.rotation.x = -Math.PI / 2; lake.position.set(0, .2, -EXT - 66); scene.add(lake); colliders.push({ x: 0, z: -EXT - 66, hw: EXT + 80, hd: 58, ry: 0, top: 999 }); }
  // Häuser rund um jeden Block
  const town = new THREE.Group(); let idx = 0; const R = a => a[idx % a.length];
  const plaza = [0, -1]; // Block für das Wahrzeichen
  for (let i = -N; i < N; i++) for (let j = -N; j < N; j++) {
    const cx = (i + .5) * P, cz = (j + .5) * P, half = (P - ST) / 2 - 3;
    if (i === plaza[0] && j === plaza[1] && dest.landmark && dest.landmark !== 'matterhorn') continue;
    if (dest.id === 'volketswil' && i === 1 && j === 0) continue; // Einkaufszentrum
    if (dest.id === 'volketswil' && i === -2 && j === 1) continue; // Fussballplatz
    for (let sd = 0; sd < 4; sd++) {
      const ry = [0, Math.PI / 2, Math.PI, -Math.PI / 2][sd]; let u = -half;
      while (u < half - 4) {
        const M = C.mode; let o;
        const rr = (k) => { const x = Math.sin((idx + 1) * 78.233 + k * 12.9898) * 43758.5453; return x - Math.floor(x); }, ri = (a, b, k) => a + Math.floor(rr(k) * (b - a + 1));
        if (M === 'suburb') o = idx % 5 === 0 ? { w: ri(18, 26, 1), d: ri(11, 14, 2), floors: ri(3, 5, 3), rt: 'flat', fs: 'balcony', win: rr(4) < .5 ? 'modern' : 'sq' } : { w: ri(9, 13, 1), d: ri(8, 11, 2), floors: ri(1, 2, 3), rt: 'gable', win: rr(4) < .3 ? 'modern' : 'sq' };
        else if (M === 'old') o = { w: ri(6, 10, 1), d: 11, floors: ri(3, 5, 3), rt: 'gable', fs: '', win: rr(4) < .35 ? 'arch' : 'sq' };
        else if (M === 'chalet') o = { w: ri(10, 14, 1), d: ri(9, 12, 2), floors: ri(2, 4, 3), rt: 'gable', fs: 'balcony', win: 'small' };
        else if (M === 'haussmann') o = { w: ri(11, 16, 1), d: 12, floors: ri(5, 7, 3), rt: 'mansard', fs: '', fh: 3.2, win: 'tall' };
        else if (M === 'terrace') o = { w: ri(5, 8, 1), d: 10, floors: ri(3, 5, 3), rt: 'gable', fs: 'brick', win: rr(4) < .4 ? 'arch' : 'sq' };
        else if (M === 'towers') o = { w: ri(14, 22, 1), d: ri(14, 20, 2), floors: ri(6, 40, 3), rt: 'flat', tank: rr(5) < .4, fh: 3.4, fs: rr(6) < .5 ? 'brick' : '', win: rr(4) < .5 ? 'modern' : 'sq' };
        else o = { w: ri(6, 10, 1), d: 9, floors: ri(2, 9, 3), rt: 'flat', neon: C.shops, win: 'modern' };
        o.mode = M; o.shut = (M === 'old' || M === 'chalet' || (M === 'suburb' && o.rt === 'gable')) && rr(7) < .7 ? ['#3a6a4a', '#8a2a2a', '#2a4a7a', '#e8e0d0', '#5a3a24'][ri(0, 4, 8)] : null;
        if (u + o.w > half + 2) break;
        o.wall = M === 'terrace' && idx % 4 === 3 ? '#e8e0d0' : C.walls[ri(0, C.walls.length - 1, 9)]; if (M === 'terrace' && o.wall !== '#e8e0d0') o.fs = 'brick';
        o.roof = R(C.roofs); o.snow = dest.snow; o.seed = idx; o.doorC = [0x4a2e1a, 0x1a3a5a, 0x5a1a1a, 0x1a4a2a][idx % 4];
        const shopHere = M !== 'suburb' && M !== 'chalet' ? idx % 2 === 0 : idx % 7 === 3; if (shopHere) { o.shop = R(C.shops); o.awning = M === 'haussmann' || M === 'old' ? [0xa8141a, 0x1a5a3a, 0x2a3a6a][idx % 3] : null; }
        const b = bldg(o), lc = u + o.w / 2, dz = half - o.d / 2;
        const lx = sd === 0 ? lc : sd === 2 ? -lc : sd === 1 ? dz : -dz, lz = sd === 0 ? dz : sd === 2 ? -dz : sd === 1 ? -lc : lc;
        const x = cx + lx, z = cz + lz; b.position.set(x, .03, z); b.rotation.y = ry; town.add(b);
        const top = b.userData.top + .03;
        colliders.push({ x, z, hw: (sd % 2 ? o.d : o.w) / 2 + .2, hd: (sd % 2 ? o.w : o.d) / 2 + .2, ry: 0, top: o.rt === 'flat' ? top : o.floors * (o.fh || 3) + .03, roof: o.rt === 'gable' ? { rh: Math.min(o.w, o.d) * .42, half: (sd % 2 ? o.w : o.d) / 2 + .5 } : undefined });
        if (!o.shop && houses.length < 14) { const dir = new THREE.Vector3(Math.sin(ry), 0, Math.cos(ry)); const door = new THREE.Vector3(x, 0, z).addScaledVector(dir, (sd % 2 ? o.w : o.d) / 2 + 1.2); if (sd % 2) door.copy(new THREE.Vector3(x, 0, z).addScaledVector(dir, o.d / 2 + 1.2)); houses.push({ pos: door, ry, name: (['Familie Meier', 'Familie Keller', 'Familie Huber', 'Familie Brunner', 'Familie Frei', 'Familie Gerber', 'Familie Moser', 'Familie Baumann', 'Familie Weber', 'Familie Schmid'])[houses.length % 10], variant: idx }); }
        u += o.w + (M === 'suburb' || M === 'chalet' ? 6 : M === 'towers' ? 3 : 0); idx++;
      }
    }
  }
  scene.add(mergeStatic(town));
  // Strassenmöbel (instanziert = schnell)
  const lampsP = [], treesP = [], benchP = [], binP = [], parked = [];
  for (let k = -N; k <= N; k++) for (let s = -EXT + 10; s < EXT - 5; s += 18) { if (Math.abs(((s % P) + P) % P - 0) < 10) continue; lampsP.push([k * P + ST / 2 - .6, s, 0, 0]); lampsP.push([s, k * P - ST / 2 + .6, Math.PI / 2, 0]); if ((s / 18 | 0) % 2) treesP.push([k * P - ST / 2 + 1.2, s + 6, 0, 0]); else binP.push([k * P - ST / 2 + .8, s + 4, 0, 0]); if ((s / 18 | 0) % 3 === 0) benchP.push([s + 7, k * P + ST / 2 - 1, 0, 0]); if (!C.nocars && (s / 18 | 0) % 3 === 1) parked.push([k * P + ST / 2 - 2.6, s + 9]); }
  const lampGeo = mergedGeo([[new THREE.CylinderGeometry(.08, .12, 6, 8), 0, 3, 0], [new THREE.BoxGeometry(.15, .15, 1.6), 0, 6, -.7]]);
  scene.add(instanced(lampGeo, new THREE.MeshStandardMaterial({ color: 0x2a2e34, metalness: .6, roughness: .4 }), lampsP));
  scene.add(instanced(new THREE.BoxGeometry(.5, .2, .9), new THREE.MeshStandardMaterial({ color: 0xfff0c0, emissive: 0xffd890, emissiveIntensity: 2.4 }), lampsP.map(p => [p[0] + (p[2] ? -1.4 : 0) * 0, p[1] - (p[2] ? 0 : 1.4), p[2], 6.0 + .18 - .2]).map((p, i) => { const q = lampsP[i]; return q[2] ? [q[0], q[1] - 1.4, q[2], 5.9] : [q[0] - 1.4, q[1], q[2], 5.9]; })));
  const trunk = mergedGeo([[new THREE.CylinderGeometry(.15, .22, 3, 7), 0, 1.5, 0]]), crown = dest.snow ? mergedGeo([[new THREE.ConeGeometry(1.8, 4.5, 9), 0, 4.6, 0]]) : mergedGeo([[new THREE.SphereGeometry(1.9, 10, 8), 0, 4.4, 0]]);
  scene.add(instanced(trunk, new THREE.MeshStandardMaterial({ color: 0x4a3424, roughness: .9 }), treesP)); scene.add(instanced(crown, new THREE.MeshStandardMaterial({ color: dest.snow ? 0x2a4a34 : 0x3a6a34, roughness: .9 }), treesP));
  scene.add(instanced(mergedGeo([[new THREE.BoxGeometry(1.8, .08, .5), 0, .45, 0], [new THREE.BoxGeometry(1.8, .5, .08), 0, .75, -.22], [new THREE.BoxGeometry(.08, .45, .4), -.8, .22, 0], [new THREE.BoxGeometry(.08, .45, .4), .8, .22, 0]]), new THREE.MeshStandardMaterial({ color: 0x5a3a24, roughness: .8 }), benchP));
  scene.add(instanced(new THREE.CylinderGeometry(.3, .26, .9, 10), new THREE.MeshStandardMaterial({ color: dest.id === 'london' ? 0x1a1a1a : 0x3a5a3a, roughness: .6 }), binP.map(p => [p[0], p[1], 0, .45])));
  treesP.forEach(p => circles.push({ x: p[0], z: p[1], r: .35 })); lampsP.forEach(p => circles.push({ x: p[0], z: p[1], r: .2 }));
  // parkierte Autos (Verstecke für den Wichtel!)
  const carCols = [0xc4161c, 0x2a4a8a, 0xe8e8e8, 0x1a1a1a, 0x4a6a3a, 0x8a8e94, 0xd8a62a];
  parked.forEach(([x, z], i) => { const c = carGeo(dest.id === 'newyork' && i % 2 ? 0xf4c20d : carCols[i % 7], dest.id === 'newyork' && i % 2 ? 'taxi' : null); c.position.set(x, 0, z); scene.add(c); colliders.push({ x, z, hw: 1, hd: 2.3, ry: 0, top: 1.7 }); });
  // Stadt-Spezialitäten
  if (C.phone) for (let i = 0; i < 4; i++) { const pb = new THREE.Mesh(MD.roundBox(1, 2.6, 1, .1), new THREE.MeshStandardMaterial({ color: 0xc4161c, roughness: .4 })); pb.position.set((i - 1.5) * P + ST / 2 + 1.5, 1.48, P / 2 - 10); pb.castShadow = true; scene.add(pb); colliders.push({ x: pb.position.x, z: pb.position.z, hw: .55, hd: .55, ry: 0, top: 2.8 }); }
  if (C.vend) for (let i = 0; i < 6; i++) { const vm = new THREE.Mesh(new THREE.BoxGeometry(1, 1.9, .8), new THREE.MeshStandardMaterial({ color: [0xe8e8f0, 0xd82030, 0x2a6ad8][i % 3], emissive: 0x8ac8ff, emissiveIntensity: .35 })); vm.position.set((i - 2.5) * 24, 1.13, -P / 2 + ST / 2 + 1.2); scene.add(vm); }
  if (C.terrace) for (let i = 0; i < 8; i++) { const tx = (i % 4 - 1.5) * 30, tz = (i < 4 ? 1 : -1) * (ST / 2 + 2.2); const tb = new THREE.Mesh(new THREE.CylinderGeometry(.4, .4, .05, 12), new THREE.MeshStandardMaterial({ color: 0xf0f0f0 })); tb.position.set(tx, 1, tz); scene.add(tb); const leg = new THREE.Mesh(new THREE.CylinderGeometry(.04, .04, .8), new THREE.MeshStandardMaterial({ color: 0x222222 })); leg.position.set(tx, .58, tz); scene.add(leg); for (const s of [-1, 1]) { const ch = new THREE.Mesh(MD.roundBox(.45, .9, .45, .05), new THREE.MeshStandardMaterial({ color: 0x8a5a2a })); ch.position.set(tx + s * .7, .63, tz); scene.add(ch); } }
  if (dest.id === 'volketswil') { // Einkaufszentrum & Fussballplatz
    const mx = 1.5 * P, mz = .5 * P, mw = P - ST - 6; const mall = bldg({ w: mw, d: mw * .7, floors: 2, fh: 4.5, rt: 'flat', wall: '#dfe2e8', roof: 0x6a6e74, shop: 'EINKAUFSZENTRUM', signBg: '#1a4a8a', seed: 3 }); mall.position.set(mx, .03, mz - mw * .15); scene.add(mall); colliders.push({ x: mx, z: mz - mw * .15, hw: mw / 2, hd: mw * .35, ry: 0, top: 9.8 });
    for (let i = 0; i < 6; i++) { const c = carGeo(carCols[i]); c.position.set(mx - 20 + i * 8, 0, mz + 20); scene.add(c); colliders.push({ x: c.position.x, z: c.position.z, hw: 1, hd: 2.3, ry: 0, top: 1.9 }); }
    const fx = -1.5 * P, fz = 1.5 * P; const fld = new THREE.Mesh(new THREE.PlaneGeometry(50, 32), new THREE.MeshStandardMaterial({ map: canvasTex(256, 160, (g, w, h) => { for (let i = 0; i < 10; i++) { g.fillStyle = i % 2 ? '#3a7a3a' : '#347034'; g.fillRect(i * w / 10, 0, w / 10, h); } g.strokeStyle = '#fff'; g.lineWidth = 2; g.strokeRect(6, 6, w - 12, h - 12); g.beginPath(); g.moveTo(w / 2, 6); g.lineTo(w / 2, h - 6); g.stroke(); g.beginPath(); g.arc(w / 2, h / 2, 22, 0, 7); g.stroke(); }), roughness: .95 })); fld.rotation.x = -Math.PI / 2; fld.position.set(fx, .05, fz); scene.add(fld);
    for (const s of [-1, 1]) { const gl = new THREE.Mesh(mergedGeo([[new THREE.CylinderGeometry(.06, .06, 2.4), 0, 1.2, -3.6], [new THREE.CylinderGeometry(.06, .06, 2.4), 0, 1.2, 3.6], [new THREE.CylinderGeometry(.06, .06, 7.2), 0, 2.4, 0, Math.PI / 2]]), new THREE.MeshStandardMaterial({ color: 0xffffff })); gl.position.set(fx + s * 24, 0, fz); scene.add(gl); }
  }
  // Wahrzeichen in echter(er) Grösse
  if (dest.landmark) { const lm = landmark(dest.landmark); const box = new THREE.Box3().setFromObject(lm), hh = box.max.y - box.min.y; const want = { eiffel: 150, bigben: 96, liberty: 70, grossmuenster: 62, pagoda: 48, matterhorn: 420, station: 14 }[dest.landmark] || 40; const k = want / Math.max(1, hh); lm.scale.setScalar(k); const pos = dest.landmark === 'matterhorn' ? [120, -EXT - 260] : [(plaza[0] + .5) * P, (plaza[1] + .5) * P]; lm.position.set(pos[0], 0, pos[1]); scene.add(lm); const sz = (lm.userData.size || 8) * k; colliders.push({ x: pos[0], z: pos[1], hw: Math.min(sz, (P - ST) / 2), hd: Math.min(sz, (P - ST) / 2), ry: 0, top: 999 }); if (lm.userData.anim) anim.push(lm.userData.anim); houses.landmark = new THREE.Vector3(pos[0], 0, pos[1]); }
  // Wald und Hügel rundum
  const ring = []; for (let i = 0; i < 220; i++) { const a = Math.random() * Math.PI * 2, d = EXT + 30 + Math.random() * 90; ring.push([Math.cos(a) * d, Math.sin(a) * d, 0, 0, 1 + Math.random()]); }
  scene.add(instanced(mergedGeo([[new THREE.ConeGeometry(3, 10, 8), 0, 6, 0], [new THREE.CylinderGeometry(.3, .4, 2, 6), 0, 1, 0]]), new THREE.MeshStandardMaterial({ color: dest.snow ? 0x2a4434 : 0x2a4a2a, roughness: .9 }), ring, true));
  if (dest.snow) { const sn = makeSnowfall(900); scene.add(sn); anim.push((t, dt) => sn.userData.update(dt, LIFE.focus.x, LIFE.focus.z, t)); }
  // Landeplatz neben der mittleren Kreuzung
  const padP = new THREE.Vector3(ST / 2 + 1.4, 0, ST / 2 + 1.4);
  const pad = new THREE.Mesh(new THREE.CylinderGeometry(4, 4.2, .25, 32), new THREE.MeshStandardMaterial({ map: MD.T.stone, roughness: .9 })); pad.position.set(padP.x * 6.3, .3, padP.z * 6.3); scene.add(pad);
  const pring = new THREE.Mesh(new THREE.TorusGeometry(3.7, .08, 8, 48), new THREE.MeshStandardMaterial({ color: 0x9fe6ff, emissive: 0x6fd6ff, emissiveIntensity: 2 })); pring.rotation.x = Math.PI / 2; pring.position.set(padP.x * 6.3, .45, padP.z * 6.3); scene.add(pring);
  const marks = houses.map(h => { const m = new THREE.Mesh(new THREE.RingGeometry(1, 1.25, 32), new THREE.MeshBasicMaterial({ color: 0x9fffd8, transparent: true, opacity: .8, depthWrite: false })); m.rotation.x = -Math.PI / 2; m.position.set(h.pos.x * 6.3, .3, h.pos.z * 6.3); scene.add(m); return m; });
  anim.push(t => marks.forEach(m => m.material.opacity = .45 + Math.sin(t * 3) * .3));
  return { scene, colliders, circles, houses, anim, spawn: padP.clone().add(new THREE.Vector3(1, 0, 1)), pad: padP.clone(), dest, W: 999, D: 999, city: { P, ST, N, EXT, C }, keepSmall: [pad, pring, ...marks] };
}

// ================= Echte Orte aus OpenStreetMap (© OpenStreetMap-Mitwirkende, ODbL) =================
export const OSM = {};
export function loadOSM(id) { if (!(id in OSM)) OSM[id] = fetch('osm-' + id + '.json?v=4').then(r => r.ok ? r.json() : null).then(d => id === 'volketswil' && d ? fetch('hgt-volketswil.json?v=1').then(r => r.ok ? r.json() : null).then(h => { d.hgt = h; return d; }).catch(() => d) : d).then(d => (OSM[id] = d)).catch(() => (OSM[id] = null)); return OSM[id]; }
// Echte Höhen (swissALTI3D) als Funktion in Szenen-Einheiten
function makeTH(G) { const { step, x0, z0, nx, nz, h } = G; return (X, Z) => { let fx = (X / SC - x0) / step, fz = (Z / SC - z0) / step; fx = Math.max(0, Math.min(nx - 1.001, fx)); fz = Math.max(0, Math.min(nz - 1.001, fz)); const i = fx | 0, j = fz | 0, u = fx - i, v = fz - j, r0 = h[j], r1 = h[j + 1]; return ((r0[i] * (1 - u) + r0[i + 1] * u) * (1 - v) + (r1[i] * (1 - u) + r1[i + 1] * u) * v) * SC / 1.05; }; }
function applyTerrain(root, th) {
  root.updateMatrixWorld(true); const v = new THREE.Vector3(), inv = new THREE.Matrix4(), mm = new THREE.Matrix4(), done = new Set();
  root.traverse(o => {
    if (o.isInstancedMesh) { inv.copy(o.matrixWorld).invert(); for (let i = 0; i < o.count; i++) { o.getMatrixAt(i, mm); const w = mm.clone().premultiply(o.matrixWorld); v.setFromMatrixPosition(w); const dy = th(v.x, v.z); w.elements[13] += dy; o.setMatrixAt(i, w.premultiply(inv)); } o.instanceMatrix.needsUpdate = true; o.frustumCulled = false; return; }
    if (!o.isMesh || !o.geometry || !o.geometry.attributes.position) return;
    let g = o.geometry; if (g.type === 'PlaneGeometry' && g.parameters && g.parameters.widthSegments === 1 && g.parameters.width > 500) { const p = g.parameters; g = o.geometry = new THREE.PlaneGeometry(p.width, p.height, Math.ceil(p.width / 25), Math.ceil(p.height / 25)); }
    if (done.has(g)) { g = o.geometry = g.clone(); } done.add(g);
    const pos = g.attributes.position; inv.copy(o.matrixWorld).invert();
    for (let i = 0; i < pos.count; i++) { v.fromBufferAttribute(pos, i).applyMatrix4(o.matrixWorld); v.y += th(v.x, v.z); v.applyMatrix4(inv); pos.setXYZ(i, v.x, v.y, v.z); }
    pos.needsUpdate = true; g.computeBoundingSphere(); g.computeBoundingBox(); if (g.attributes.normal && g.type !== 'PlaneGeometry') { } else g.computeVertexNormals();
  });
}
const LMLL = { eiffel: [48.8584, 2.2945], bigben: [51.5007, -0.1246], grossmuenster: [47.3700, 8.5441] };
const CEN = { volketswil: [47.3905, 8.6905], zuerich: [47.3702, 8.5437], paris: [48.8570, 2.2970], london: [51.5005, -0.1255], newyork: [40.7580, -73.9855], tokio: [35.6595, 139.7005], berge: [46.0215, 7.7485] };
function ribbon(pts, w, y, vScale = 4) { // Polylinie -> Band (Strasse, Weg)
  const pos = [], uv = [], nor = []; let acc = 0;
  for (let i = 0; i < pts.length - 1; i++) {
    const [x1, z1] = pts[i], [x2, z2] = pts[i + 1], dx = x2 - x1, dz = z2 - z1, L = Math.hypot(dx, dz); if (L < .01) continue;
    const nx = -dz / L * w / 2, nz = dx / L * w / 2, v1 = acc / vScale, v2 = (acc + L) / vScale; acc += L;
    const A = [x1 + nx, y, z1 + nz], Bq = [x1 - nx, y, z1 - nz], Cq = [x2 + nx, y, z2 + nz], D = [x2 - nx, y, z2 - nz];
    pos.push(...A, ...Cq, ...Bq, ...Bq, ...Cq, ...D); uv.push(0, v1, 0, v2, 1, v1, 1, v1, 0, v2, 1, v2); for (let k = 0; k < 6; k++) nor.push(0, 1, 0);
    if (i < pts.length - 2) { // Gelenk füllen
      const c = new THREE.CircleGeometry(w / 2, 10).rotateX(-Math.PI / 2).toNonIndexed(); const p = c.attributes.position; for (let k = 0; k < p.count; k++) { pos.push(p.getX(k) + x2, y - .002, p.getZ(k) + z2); uv.push(.5, (acc) / vScale); nor.push(0, 1, 0); }
    }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); return g;
}
function polyShapeGeo(flat, y) { const sh = new THREE.Shape(); for (let i = 0; i < flat.length; i += 2) { if (i === 0) sh.moveTo(flat[i], -flat[i + 1]); else sh.lineTo(flat[i], -flat[i + 1]); } const g = new THREE.ShapeGeometry(sh); g.rotateX(-Math.PI / 2); g.translate(0, y, 0); const p = g.attributes.position, uv = g.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / 4, p.getZ(i) / 4); return g; }
function obb(pts) { // minimales umschliessendes Rechteck
  let best = null;
  for (let i = 0; i < pts.length; i++) { const [x1, z1] = pts[i], [x2, z2] = pts[(i + 1) % pts.length]; const a = Math.atan2(z2 - z1, x2 - x1), c = Math.cos(a), s = Math.sin(a); let mnu = 1e9, mxu = -1e9, mnv = 1e9, mxv = -1e9; for (const [x, z] of pts) { const u = x * c + z * s, v = -x * s + z * c; mnu = Math.min(mnu, u); mxu = Math.max(mxu, u); mnv = Math.min(mnv, v); mxv = Math.max(mxv, v); } const ar = (mxu - mnu) * (mxv - mnv); if (!best || ar < best.ar) { const cu = (mnu + mxu) / 2, cv = (mnv + mxv) / 2; best = { ar, a, L: mxu - mnu, W: mxv - mnv, x: cu * c - cv * s, z: cu * s + cv * c }; } }
  return best;
}
export function buildCityOSM(dest, D) {
  const C = CITY[dest.id] || CITY.volketswil, scene = new THREE.Scene(), colliders = [], circles = [], houses = [], anim = [], paths = { car: [], walk: [] };
  scene.fog = new THREE.FogExp2(dest.snow ? 0x1a2a48 : 0x1a2034, .006);
  const sky = makeSky(); scene.add(sky); anim.push(t => { sky.material.uniforms.uTime.value = t; });
  scene.add(new THREE.HemisphereLight(0xa8c4f0, 0x3a3a48, 1.1));
  const moon = new THREE.DirectionalLight(0xc8d8ff, 1.4); moon.position.set(30, 60, 20); moon.castShadow = true; moon.shadow.mapSize.set(1024, 1024); Object.assign(moon.shadow.camera, { left: -45, right: 45, top: 45, bottom: -45, near: 1, far: 200 }); moon.shadow.bias = -.0005; scene.add(moon);
  const EXT = D.hx || 440, EXTZ = D.hz || EXT, snow = !!dest.snow;
  // Boden
  const gn = snow ? 'snow' : 'pave', gr = (EXT * 2 + 200) / 6;
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(EXT * 2 + 200, EXTZ * 2 + 200), new THREE.MeshStandardMaterial({ map: MD.photo(gn, 'd', [gr, gr]), normalMap: MD.photo(gn, 'n', [gr, gr]), roughness: .9, color: snow ? 0xf4f8ff : 0x9aa89a })); ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);
  if (D.ortho) orthoGround(D.ortho, ground, snow);
  const grp = new THREE.Group();
  // Grünflächen, Wasser
  const greenM = M3('osmgreen', snow ? 0xe8f0f4 : 0x4a7a3a, { map: MD.photo(snow ? 'snow' : 'pave', 'd', [1, 1]) }), waterM = M3('osmwater', 0x1a3a58, { roughness: .06, metalness: .55 });
  const treeP = [];
  for (const [forest, f] of (D.ortho ? [] : D.g || [])) { grp.add(new THREE.Mesh(polyShapeGeo(f, .03), greenM)); const pts = []; for (let i = 0; i < f.length; i += 2) pts.push([f[i], f[i + 1]]); const bb = obb(pts); if (bb) { const n = Math.min(60, Math.round(bb.ar / (forest ? 60 : 250))); for (let i = 0; i < n; i++) { const u = (Math.random() - .5) * bb.L * .8, v = (Math.random() - .5) * bb.W * .8, c = Math.cos(bb.a), s = Math.sin(bb.a); treeP.push([bb.x + u * c - v * s, bb.z + u * s + v * c, Math.random() * 6, 0, .8 + Math.random() * .6]); } } }
  for (const f of (D.ortho ? [] : D.w || [])) grp.add(new THREE.Mesh(polyShapeGeo(f, .06), waterM));
  for (const [w, f] of D.ww || []) { const pts = []; for (let i = 0; i < f.length; i += 2) pts.push([f[i], f[i + 1]]); grp.add(new THREE.Mesh(ribbon(pts, w, .06), waterM)); }
  // Strassen, Wege, Schienen
  const an = 'asph', roadM = new THREE.MeshStandardMaterial({ map: MD.photo(an, 'd', [1, 1]), normalMap: MD.photo(an, 'n', [1, 1]), roughness: .7, color: snow ? 0x9a9ca4 : 0xb0b0b0, polygonOffset: true, polygonOffsetFactor: -2 });
  const pv = (C.mode === 'old' || C.mode === 'haussmann' || C.mode === 'terrace') ? 'cobl' : 'pave', footM = new THREE.MeshStandardMaterial({ map: MD.photo(pv, 'd', [.5, 1]), normalMap: MD.photo(pv, 'n', [.5, 1]), roughness: .85, color: snow ? 0xe8eef6 : 0xffffff, polygonOffset: true, polygonOffsetFactor: -1 });
  const lineM = new THREE.MeshBasicMaterial({ color: 0xf0f0e8, polygonOffset: true, polygonOffsetFactor: -3 });
  const lamps = [], benches = [], parked = [], roadPts = [];
  for (const [w, kind, name, f] of D.r || []) {
    const pts = []; for (let i = 0; i < f.length; i += 2) pts.push([f[i], f[i + 1]]); if (pts.length < 2) continue;
    if (kind === 1) { grp.add(new THREE.Mesh(ribbon(pts, w, .04, 2), footM)); paths.walk.push(pts); continue; }
    grp.add(new THREE.Mesh(ribbon(pts, w, .05), roadM)); if (kind === 0) { paths.car.push({ pts, w }); // Trottoirs beidseits
      for (const sd of [-1, 1]) { const off = pts.map((p, i) => { const q = pts[Math.min(i + 1, pts.length - 1)], r = pts[Math.max(i - 1, 0)], dx = q[0] - r[0], dz = q[1] - r[1], L = Math.hypot(dx, dz) || 1; return [p[0] - dz / L * (w / 2 + 1.1) * sd, p[1] + dx / L * (w / 2 + 1.1) * sd]; }); grp.add(new THREE.Mesh(ribbon(off, 2.2, .045, 2), footM)); paths.walk.push(off); } }
    // Mittellinie, Laternen, parkierte Autos
    let acc = 0; for (let i = 0; i < pts.length - 1; i++) { const [x1, z1] = pts[i], [x2, z2] = pts[i + 1], L = Math.hypot(x2 - x1, z2 - z1); if (L < .1) continue; const ux = (x2 - x1) / L, uz = (z2 - z1) / L;
      for (let s = (25 - acc % 25); s < L; s += 25) { const px = x1 + ux * s, pz = z1 + uz * s; roadPts.push([px, pz]); if (kind === 0) { lamps.push([px - uz * (w / 2 + .5), pz + ux * (w / 2 + .5), Math.atan2(ux, uz), 0]); if (w >= 7 && Math.random() < .35 && !C.nocars) parked.push([px + uz * (w / 2 - 1.2), pz - ux * (w / 2 - 1.2), Math.atan2(ux, uz)]); } }
      if (kind === 0 && w >= 7) for (let s = 0; s < L; s += 6) { const px = x1 + ux * (s + 1.5), pz = z1 + uz * (s + 1.5); const dl = new THREE.PlaneGeometry(.15, 3).rotateX(-Math.PI / 2).rotateY(-Math.atan2(uz, ux) + Math.PI / 2); dl.translate(px, .07, pz); grp.add(new THREE.Mesh(dl, lineM)); }
      acc += L; }
  }
  for (const [tram, f] of D.rl || []) { const pts = []; for (let i = 0; i < f.length; i += 2) pts.push([f[i], f[i + 1]]); grp.add(new THREE.Mesh(ribbon(pts, tram ? 1.6 : 3, .055), M3('gravel', 0x6a6460))); for (const sd of [-.72, .72]) { const off = pts.map((p, i) => { const q = pts[Math.min(i + 1, pts.length - 1)], r = pts[Math.max(i - 1, 0)], dx = q[0] - r[0], dz = q[1] - r[1], L = Math.hypot(dx, dz) || 1; return [p[0] - dz / L * sd, p[1] + dx / L * sd]; }); grp.add(new THREE.Mesh(ribbon(off, .1, .1), iron0())); } }
  function iron0() { return M3('rail', 0x8a8e94, { metalness: .8, roughness: .3 }); }
  // Nähe zur nächsten Strasse (für Haustüren)
  const nearRoad = (x, z) => { let b = 1e9, bp = null; for (const p of roadPts) { const d = (p[0] - x) ** 2 + (p[1] - z) ** 2; if (d < b) { b = d; bp = p; } } return bp; };
  // ---- Gebäude: echte Grundrisse ----
  const lmPos = {}; for (const k in LMLL) { const c = CEN[dest.id]; if (!c) continue; const x = (LMLL[k][1] - c[1]) * 111320 * Math.cos(c[0] * Math.PI / 180), z = -(LMLL[k][0] - c[0]) * 110540; if (Math.abs(x) < EXT && Math.abs(z) < EXT) lmPos[k] = [x, z]; }
  const myLm = dest.landmark && lmPos[dest.landmark];
  const town = new THREE.Group(); let idx = 0; const doors = []; let HOME = null; try { HOME = JSON.parse(localStorage.getItem('wl_home_' + dest.id) || 'null'); } catch (e) { }
  const roofSnow = M3('osmroofsnow', 0xf0f4fa, { map: MD.photo('snow', 'd', [.3, .3]) }), flatRoof = M3('osmflat', 0x7a7e84, { map: MD.photo('pave', 'd', [.25, .25]) });
  const roofTile = M3('osmrooft' + C.mode, (C.mode === 'old' || C.mode === 'suburb' || C.mode === 'chalet') ? 0xffffff : 0x9aa0a8, { map: MD.photo((C.mode === 'old' || C.mode === 'suburb') ? 'roofc' : 'roofg', 'd', [.3, .3]), normalMap: MD.photo((C.mode === 'old' || C.mode === 'suburb') ? 'roofc' : 'roofg', 'n', [.3, .3]) });
  const defLv = { suburb: [2, 4], old: [4, 5], chalet: [3, 3], haussmann: [6, 7], terrace: [3, 4], towers: [8, 30], tokyo: [3, 8] }[C.mode] || [3, 4];
  for (const [hT, lvT, kind, rs, name, f, door, yr] of D.b || []) {
    const pts = []; for (let i = 0; i < f.length - 2; i += 2) pts.push([f[i], f[i + 1]]); if (pts.length < 3) continue;
    let area = 0; for (let i = 0; i < pts.length; i++) { const a = pts[i], b = pts[(i + 1) % pts.length]; area += a[0] * b[1] - b[0] * a[1]; } const ccw = area > 0; area = Math.abs(area / 2); if (area < 8) continue;
    const bb = obb(pts); if (!bb) continue;
    if (myLm && Math.hypot(bb.x - myLm[0], bb.z - myLm[1]) < 45) continue; // Platz fürs Wahrzeichen
    const rnd = k => { const x = Math.sin((idx + 1) * 91.3 + k * 47.7) * 43758.5; return x - Math.floor(x); };
    const fh = C.mode === 'haussmann' ? 3.2 : C.mode === 'towers' ? 3.4 : 3;
    let lv = lvT || (kind === 4 ? 1 : kind === 0 ? Math.min(defLv[0], 2) + (rnd(1) < .3 ? 1 : 0) : defLv[0] + Math.floor(rnd(2) * (defLv[1] - defLv[0] + 1)));
    if (C.mode === 'towers' && !lvT && !hT && area > 400) lv = 8 + Math.floor(rnd(3) * 30);
    let h = hT || lv * fh + (kind === 4 ? 0 : .5); if (kind === 3 && !hT) h = 16;
    const modernFlat = D.ortho && rs === 0 && yr && ((kind === 1 && yr >= 1990) || (kind === 2 && yr >= 1975) || (kind === 0 && yr >= 2008 && (idx % 3 === 0)));
    const pitched = !modernFlat && rs !== 2 && (rs === 1 || (rs === 0 && (kind === 0 || kind === 3 || (C.mode !== 'towers' && C.mode !== 'tokyo' && C.mode !== 'haussmann' && area < 450))) && bb.ar < area * 1.35 && bb.W < 26);
    const wallH = pitched ? Math.max(3, h - Math.min(bb.W * .4, 6)) : h;
    // Fassade: Wände Kante für Kante (UV in Metern -> Fenster stimmen)
    const fs = C.mode === 'terrace' || (C.mode === 'towers' && rnd(4) < .5) ? 'brick' : '', win = C.mode === 'haussmann' ? 'tall' : C.mode === 'chalet' ? 'small' : C.mode === 'tokyo' || kind === 2 ? 'modern' : rnd(5) < .3 ? 'arch' : 'sq';
    const shut = (C.mode === 'old' || C.mode === 'suburb' || C.mode === 'chalet') && kind !== 2 && rnd(6) < .6 ? ['#3a6a4a', '#8a2a2a', '#2a4a7a', '#e8e0d0', '#5a3a24'][Math.floor(rnd(7) * 5)] : null;
    const fmat = kind === 4 ? M3('osmshed', 0x8a7a6a, { map: MD.photo('woodf', 'd', [.3, .3]) }) : facadeMat(fs, win, shut, idx);
    const wc = new THREE.Color(kind === 3 ? '#e8e2d4' : C.walls[Math.floor(rnd(8) * C.walls.length)]); { const hsl = {}; wc.getHSL(hsl); wc.setHSL(hsl.h + (rnd(9) - .5) * .05, hsl.s * (.75 + rnd(10) * .5), Math.min(.92, hsl.l * (.9 + rnd(11) * .15))); }
    const pos = [], uv = [], col = [], tH = fh * 4;
    let ucc = 0; for (let i = 0; i < pts.length; i++) { const a = pts[i], b = pts[(i + 1) % pts.length]; const L = Math.hypot(b[0] - a[0], b[1] - a[1]); let p1 = a, p2 = b; { const dx = b[0] - a[0], dz = b[1] - a[1], mx = (a[0] + b[0]) / 2 - bb.x, mz = (a[1] + b[1]) / 2 - bb.z; if (-dz * mx + dx * mz < 0) { p1 = b; p2 = a; } } const u1 = ucc / 12.8, u2 = (ucc + L) / 12.8; ucc += L;
      pos.push(p1[0], 0, p1[1], p2[0], 0, p2[1], p2[0], wallH, p2[1], p1[0], 0, p1[1], p2[0], wallH, p2[1], p1[0], wallH, p1[1]); uv.push(u1, 0, u2, 0, u2, wallH / tH, u1, 0, u2, wallH / tH, u1, wallH / tH); for (let k = 0; k < 6; k++) col.push(wc.r, wc.g, wc.b); }
    const wg = new THREE.BufferGeometry(); wg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); wg.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); wg.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); wg.computeVertexNormals();
    town.add(new THREE.Mesh(wg, fmat));
    // Dach
    if (pitched) { const c = Math.cos(bb.a), s = Math.sin(bb.a), L2 = bb.L / 2 + .4, W2 = bb.W / 2 + .5, rh = h - wallH; const P = (u, v, y) => [bb.x + u * c - v * s, y, bb.z + u * s + v * c];
      const q = (A, B, Cc, Dd, m) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([...A, ...B, ...Cc, ...A, ...Cc, ...Dd], 3)); const U = Math.hypot(B[0] - A[0], B[2] - A[2]), V = Math.hypot(Dd[0] - A[0], Dd[1] - A[1], Dd[2] - A[2]); g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, U / 4, 0, U / 4, V / 4, 0, 0, U / 4, V / 4, 0, V / 4], 2)); g.computeVertexNormals(); town.add(new THREE.Mesh(g, m)); };
      const rm = snow ? roofSnow : roofTile;
      q(P(-L2, -W2, wallH), P(L2, -W2, wallH), P(L2, 0, h), P(-L2, 0, h), rm); q(P(L2, W2, wallH), P(-L2, W2, wallH), P(-L2, 0, h), P(L2, 0, h), rm);
      for (const e of [-1, 1]) { const g = new THREE.BufferGeometry(); const A = P(e * bb.L / 2, -bb.W / 2, wallH), B = P(e * bb.L / 2, bb.W / 2, wallH), T = P(e * bb.L / 2, 0, h); g.setAttribute('position', new THREE.Float32BufferAttribute(e > 0 ? [...A, ...T, ...B] : [...A, ...B, ...T], 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute([0, wallH / tH, bb.W / 12.8, wallH / tH, bb.W / 25.6, h / tH], 2)); g.setAttribute('color', new THREE.Float32BufferAttribute([wc.r, wc.g, wc.b, wc.r, wc.g, wc.b, wc.r, wc.g, wc.b], 3)); g.computeVertexNormals(); town.add(new THREE.Mesh(g, fmat)); }
      if (kind !== 4 && rnd(12) < .7) { const ch = new THREE.Mesh(new THREE.BoxGeometry(.7, rh * .6 + 1.2, .7), M3('chimp', 0xd8d0c4)); const cp = P((rnd(13) - .5) * bb.L * .6, (rnd(14) - .5) * bb.W * .3, h - rh * .25); ch.position.set(cp[0], cp[1], cp[2]); town.add(ch); }
      if (kind === 3) { const tw = new THREE.Mesh(new THREE.BoxGeometry(5, h * 1.9, 5), fmat); const tp = P(bb.L / 2 - 3, 0, h * .95); tw.position.set(tp[0], tp[1], tp[2]); tw.geometry = tint(tw.geometry, wc); town.add(tw); const sp = new THREE.Mesh(new THREE.ConeGeometry(3.8, 12, 4), roofTile); sp.position.set(tp[0], h * 1.9 + 6, tp[2]); sp.rotation.y = Math.PI / 4 - bb.a; town.add(sp); }
    } else { const g = polyShapeGeo(f.slice(0, f.length - 2), h); town.add(new THREE.Mesh(g, snow ? roofSnow : flatRoof)); }
    colliders.push({ x: bb.x, z: bb.z, hw: bb.L / 2, hd: bb.W / 2, ry: -bb.a, top: pitched ? wallH : h, roof: pitched ? { rh: h - wallH, half: bb.W / 2 + .5 } : undefined });
    // Haustür zur nächsten Strasse hin
    if (kind !== 4) { const rp = (door && door.length === 2) ? door : nearRoad(bb.x, bb.z); if (rp) { let best = null; for (let i = 0; i < pts.length; i++) { const a = pts[i], b = pts[(i + 1) % pts.length]; const L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < 2.5) continue; const mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2, d = Math.hypot(mx - rp[0], mz - rp[1]); if (!best || d < best.d) best = { d, mx, mz, a, b, L }; }
      if (best) { let nx = best.b[1] - best.a[1], nz = -(best.b[0] - best.a[0]); const nl = Math.hypot(nx, nz); nx /= nl; nz /= nl; if ((bb.x - best.mx) * nx + (bb.z - best.mz) * nz > 0) { nx = -nx; nz = -nz; } const ry = Math.atan2(nx, nz);
        const shop = (kind === 2 || (C.mode !== 'suburb' && C.mode !== 'chalet' && rnd(15) < .45)) && best.L > 5;
        const dg = new THREE.Group(); dg.position.set(best.mx + nx * .05, 0, best.mz + nz * .05); dg.rotation.y = ry;
        if (shop) { const sw = new THREE.Mesh(new THREE.PlaneGeometry(Math.min(best.L * .75, 9), 2.4), SMAT.get('shopwin') || M3('shopwin2', 0x9ac0d8, { emissive: 0xffd08a, emissiveIntensity: .4 })); sw.position.y = 1.5; dg.add(sw); const nm = C.shops[Math.floor(rnd(16) * C.shops.length)]; const t = signTex(nm, '#2a2a34', '#ffe6a0'); const sg = new THREE.Mesh(new THREE.BoxGeometry(Math.min(best.L * .6, 7), .9, .15), sharedMat('sg' + nm, () => new THREE.MeshStandardMaterial({ map: t, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: .9 }))); sg.position.set(0, 3.2, .1); dg.add(sg); }
        else { const dr = new THREE.Mesh(new THREE.BoxGeometry(1.2, 2.3, .2), M3('door' + (idx % 4), [0x4a2e1a, 0x1a3a5a, 0x5a1a1a, 0x1a4a2a][idx % 4])); dr.position.y = 1.15; dg.add(dr); const st = new THREE.Mesh(new THREE.BoxGeometry(1.8, .2, .8), M3('stone', 0xb8b0a4)); st.position.set(0, .1, .45); dg.add(st); if (rnd(17) < .5) { const wr = new THREE.Mesh(new THREE.TorusGeometry(.32, .1, 8, 16), M3('wreath', 0x1e5a2a, { roughness: 1 })); wr.position.set(0, 1.75, .15); dg.add(wr); }
          if (kind === 0 || kind === 1) doors.push([best.mx + nx * 1.4, best.mz + nz * 1.4, ry]);
          if ((kind === 0 || kind === 1) && houses.length < 16 && rnd(18) < .6) houses.push({ pos: new THREE.Vector3(best.mx + nx * 1.4, 0, best.mz + nz * 1.4), ry, name: ['Familie Meier', 'Familie Keller', 'Familie Huber', 'Familie Brunner', 'Familie Frei', 'Familie Gerber', 'Familie Moser', 'Familie Baumann', 'Familie Weber', 'Familie Schmid', 'Familie Steiner', 'Familie Fischer'][houses.length % 12], variant: idx }); }
        town.add(dg); } } }
    idx++;
  }
  // Michas Haus: erfundenes Haus auf einem freien Platz bei Kindhausen (nicht am echten Wohnort)
  if (HOME && HOME.length === 3) houses.push({ pos: new THREE.Vector3(HOME[0], 0, HOME[1]), ry: HOME[2], name: 'Michas Haus', variant: 2, micha: true });
  else if (D.hx && dest.id === 'volketswil') {
    const K0 = [-300, -820]; let spot = null;
    for (let r = 0; r < 420 && !spot; r += 12) for (let a = 0; a < 6.28 && !spot; a += .35) {
      const x = K0[0] + Math.cos(a) * r, z = K0[1] + Math.sin(a) * r;
      if (colliders.some(c => Math.abs(c.x - x) < c.hw + c.hd + 16 && Math.abs(c.z - z) < c.hw + c.hd + 16)) continue;
      const rp = nearRoad(x, z); if (!rp || Math.hypot(rp[0] - x, rp[1] - z) > 26 || Math.hypot(rp[0] - x, rp[1] - z) < 13) continue;
      if ((D.t || []).some(t => Math.abs(t[0] - x) < 9 && Math.abs(t[1] - z) < 9)) continue;
      spot = [x, z, rp];
    }
    if (spot) {
      const [x, z, rp] = spot, ry = Math.atan2(rp[0] - x, rp[1] - z), g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry;
      const W2 = 11, Dd = 9, H = 6.2, wc = new THREE.Color('#f0e6d2');
      const fm = facadeMat('', 'sq', '#3a6a4a', 7); const wallsG = new THREE.BoxGeometry(W2, H, Dd); wallsG.translate(0, H / 2, 0); tint(wallsG, wc);
      { const uv = wallsG.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * W2 / 12.8, uv.getY(i) * H / 12); }
      g.add(new THREE.Mesh(wallsG, fm));
      const rm = snow ? M3('osmroofsnow', 0xf0f4fa, { map: MD.photo('snow', 'd', [.3, .3]) }) : M3('michroof', 0x8a3a2a);
      for (const sd of [-1, 1]) { const r = new THREE.Mesh(new THREE.BoxGeometry(W2 + 1, .25, Dd / 2 / Math.cos(.62) + .8), rm); r.position.set(0, H + Math.tan(.62) * Dd / 4, sd * Dd / 4); r.rotation.x = sd * .62; g.add(r); }
      const gab = new THREE.Shape(); gab.moveTo(-Dd / 2, 0); gab.lineTo(Dd / 2, 0); gab.lineTo(0, Math.tan(.62) * Dd / 2); gab.lineTo(-Dd / 2, 0);
      for (const sx of [-1, 1]) { const gm = new THREE.Mesh(new THREE.ShapeGeometry(gab), M3('michgab', 0xf0e6d2, { side: THREE.DoubleSide })); gm.rotation.y = Math.PI / 2; gm.position.set(sx * W2 / 2, H, 0); g.add(gm); }
      const door = new THREE.Mesh(new THREE.BoxGeometry(1.3, 2.4, .2), M3('michdoor', 0x2a4a7a)); door.position.set(0, 1.2, Dd / 2 + .05); g.add(door);
      const wr = new THREE.Mesh(new THREE.TorusGeometry(.34, .1, 8, 18), M3('wreath', 0x1e5a2a)); wr.position.set(0, 1.85, Dd / 2 + .2); g.add(wr);
      const sign = new THREE.Mesh(new THREE.PlaneGeometry(1.6, .5), new THREE.MeshBasicMaterial({ map: signTex('Michas Haus', '#2a4a7a', '#ffffff') })); sign.position.set(1.6, 2.2, Dd / 2 + .12); g.add(sign);
      const st = new THREE.Mesh(new THREE.BoxGeometry(2, .25, 1), M3('stone', 0xb8b0a4)); st.position.set(0, .12, Dd / 2 + .6); g.add(st);
      for (const sx of [-4, 4]) { const t = new THREE.Mesh(new THREE.ConeGeometry(.9, 2.4, 9), M3('needle', 0x23402c)); t.position.set(sx, 1.4, Dd / 2 + 2.2); g.add(t); }
      const chim = new THREE.Mesh(new THREE.BoxGeometry(.8, 2, .8), M3('chimp', 0xd8d0c4)); chim.position.set(3, H + 2.2, -1.5); g.add(chim);
      town.add(g);
      const c = Math.cos(ry), s = Math.sin(ry), fx = x + s * (Dd / 2 + 1.6), fz = z + c * (Dd / 2 + 1.6);
      colliders.push({ x, z, hw: W2 / 2, hd: Dd / 2, ry: -ry, top: H });
      houses.push({ pos: new THREE.Vector3(fx, 0, fz), ry, name: 'Michas Haus', variant: 2, micha: true });
    }
  }
  if (D.hx) { const CELLS = chunkMerge(town, scene, 120); chunkMerge(grp, scene, 160, CELLS); anim.push(() => cullCells(CELLS)); scene.userData.cells = CELLS; } else { scene.add(mergeStatic(town)); scene.add(mergeStatic(grp)); }
  // Strassenmöbel instanziert
  const lampGeo = mergedGeo([[new THREE.CylinderGeometry(.08, .12, 6, 8), 0, 3, 0], [new THREE.BoxGeometry(.15, .15, 1.6), 0, 6, -.7]]);
  if (lamps.length) { scene.add(instanced(lampGeo, M3('lampm', 0x2a2e34, { metalness: .6, roughness: .4 }), lamps)); scene.add(instanced(new THREE.BoxGeometry(.5, .2, .9), M3('lamph', 0xfff0c0, { emissive: 0xffd890, emissiveIntensity: 2.4 }), lamps.map(p => [p[0] + Math.sin(p[2] + Math.PI / 2) * 0, p[1], p[2], 5.9]))); lamps.forEach(p => circles.push({ x: p[0], z: p[1], r: .2 })); }
  if (treeP.length) { scene.add(instanced(mergedGeo([[new THREE.CylinderGeometry(.18, .25, 3, 7), 0, 1.5, 0]]), M3('trunk', 0x4a3424), treeP, true)); scene.add(instanced(snow ? mergedGeo([[new THREE.ConeGeometry(2.2, 6, 9), 0, 5.5, 0]]) : mergedGeo([[new THREE.SphereGeometry(2.4, 10, 8), 0, 5, 0]]), M3('crown' + snow, snow ? 0x2a4a34 : 0x3a6a34), treeP, true)); treeP.forEach(p => circles.push({ x: p[0], z: p[1], r: .4 })); }
  const carCols = [0xc4161c, 0x2a4a8a, 0xe8e8e8, 0x1a1a1a, 0x4a6a3a, 0x8a8e94, 0xd8a62a, 0x6a2a5a];
  parked.slice(0, 40).forEach(([x, z, ry], i) => { const c = carGeo(C.taxi && i % 3 === 0 ? 0xf4c20d : carCols[i % 8], C.taxi && i % 3 === 0 ? 'taxi' : null); c.position.set(x, 0, z); c.rotation.y = ry; scene.add(c); colliders.push({ x, z, hw: 1, hd: 2.3, ry: -ry, top: 1.7 }); });
  if (D.t || D.f || D.n) realDetails(D, scene, colliders, circles, snow, scene.userData.cells);
  // Zebrastreifen (in der Schweiz gelb) an den echten Fussgängerstreifen
  { const cr = (D.n || []).filter(n => n[0] === 'cross'), segs = []; for (const [w, kind, , f] of D.r || []) if (kind === 0 || kind === 2) for (let i = 0; i + 3 < f.length; i += 2) segs.push([f[i], f[i + 1], f[i + 2], f[i + 3], w]);
    const list = []; for (const [, x, z] of cr) { let best = null, bd = 49; for (const s of segs) { const dx = s[2] - s[0], dz = s[3] - s[1], L2 = dx * dx + dz * dz || 1, u = Math.max(0, Math.min(1, ((x - s[0]) * dx + (z - s[1]) * dz) / L2)), px = s[0] + dx * u, pz = s[1] + dz * u, d = (px - x) ** 2 + (pz - z) ** 2; if (d < bd) { bd = d; best = [px, pz, dx, dz, s[4]]; } } if (!best) continue; const [px, pz, dx, dz, w] = best, L = Math.hypot(dx, dz), ux = dx / L, uz = dz / L, ry = Math.atan2(ux, uz); for (let o = -w / 2 + .5; o <= w / 2 - .4; o += 1) list.push([px - uz * o, pz + ux * o, ry]); }
    if (list.length) { const im = new THREE.InstancedMesh(new THREE.PlaneGeometry(.5, 3).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: snow ? 0xd8c040 : 0xf2d21a, roughness: .7, polygonOffset: true, polygonOffsetFactor: -4 }), list.length), m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0); list.forEach(([x, z, ry], i) => { q.setFromAxisAngle(up, ry); m.compose(new THREE.Vector3(x, .08, z), q, new THREE.Vector3(1, 1, 1)); im.setMatrixAt(i, m); }); im.receiveShadow = true; scene.add(im); } }
  // Parkplätze: Belag, weisse Markierungen, ein paar parkierte Autos
  for (const f of D.pk || []) { const pts = []; for (let i = 0; i + 1 < f.length; i += 2) pts.push([f[i], f[i + 1]]); if (pts.length < 3) continue; const bb = obb(pts); if (!bb || bb.L < 6 || bb.W < 4.5) continue;
    grp.add(new THREE.Mesh(polyShapeGeo(f, .045), M3('parkasph', snow ? 0x8a8c94 : 0x5a5c62, { map: MD.photo('asph', 'd', [.2, .2]), polygonOffset: true, polygonOffsetFactor: -1 })));
    const c = Math.cos(bb.a), s = Math.sin(bb.a), lm = M3('parkline', 0xf0f0e8, { polygonOffset: true, polygonOffsetFactor: -3 }), rows = bb.W > 11 ? [-1, 1] : [-1], dep = Math.min(5, bb.W / (rows.length) - .3);
    for (const r of rows) for (let u = -bb.L / 2 + .3; u <= bb.L / 2 - .2; u += 2.6) { const v = r * (bb.W / 2 - dep / 2), x = bb.x + u * c - v * s, z = bb.z + u * s + v * c; const g = new THREE.PlaneGeometry(.12, dep).rotateX(-Math.PI / 2).rotateY(-bb.a); g.translate(x, .065, z); grp.add(new THREE.Mesh(g, lm));
      const k = Math.sin(x * 12.9 + z * 78.2) * 43758.5; if (k - Math.floor(k) < .45 && u + 2.6 <= bb.L / 2) { const uu = u + 1.3, cx = bb.x + uu * c - v * s, cz = bb.z + uu * s + v * c, cars = [0xc4161c, 0x2a4a8a, 0xe8e8e8, 0x1a1a1a, 0x4a6a3a, 0x8a8e94]; const car = carGeo(cars[Math.floor((k - Math.floor(k)) * 13) % 6]); car.position.set(cx, 0, cz); car.rotation.y = -bb.a + (r > 0 ? 0 : Math.PI); scene.add(car); colliders.push({ x: cx, z: cz, hw: 1, hd: 2.3, ry: -bb.a, top: 1.7 }); } } }
  // Wahrzeichen am echten Ort
  if (dest.landmark) { const lm = landmark(dest.landmark); const box = new THREE.Box3().setFromObject(lm), hh = box.max.y - box.min.y; const want = { eiffel: 300, bigben: 96, liberty: 93, grossmuenster: 64, pagoda: 48, matterhorn: 900, station: 14 }[dest.landmark] || 40; const k = want / Math.max(1, hh); lm.scale.setScalar(k); const p = myLm || (dest.landmark === 'matterhorn' ? [300, -1400] : [EXT * .8, -EXT * .8]); lm.position.set(p[0], 0, p[1]); scene.add(lm); const sz = (lm.userData.size || 8) * k; colliders.push({ x: p[0], z: p[1], hw: Math.min(sz, 40), hd: Math.min(sz, 40), ry: 0, top: 999 }); if (lm.userData.anim) anim.push(lm.userData.anim); houses.landmark = new THREE.Vector3(p[0], 0, p[1]); }
  if (snow) { const sn = makeSnowfall(900); scene.add(sn); anim.push((t, dt) => sn.userData.update(dt, LIFE.focus.x, LIFE.focus.z, t)); }
  // Landeplatz: Gehweg nahe der Mitte
  let padP = new THREE.Vector3(0, 0, 0); { const sp0 = D.spawn || [0, 0]; let b = 1e9; for (const w of paths.walk) for (const p of w) { const d = (p[0] - sp0[0]) ** 2 + (p[1] - sp0[1]) ** 2; if (d < b) { b = d; padP.set(p[0], 0, p[1]); } } }
  const pad = new THREE.Mesh(new THREE.CylinderGeometry(4, 4.2, .25, 32), new THREE.MeshStandardMaterial({ map: MD.T.stone, roughness: .9 })); pad.position.set(padP.x * 6.3, .4, padP.z * 6.3); scene.add(pad);
  const pring = new THREE.Mesh(new THREE.TorusGeometry(3.7, .08, 8, 48), new THREE.MeshStandardMaterial({ color: 0x9fe6ff, emissive: 0x6fd6ff, emissiveIntensity: 2 })); pring.rotation.x = Math.PI / 2; pring.position.set(padP.x * 6.3, .55, padP.z * 6.3); scene.add(pring);
  const marks = houses.map(hh => { const m = new THREE.Mesh(new THREE.RingGeometry(1, 1.25, 32), new THREE.MeshBasicMaterial({ color: 0x9fffd8, transparent: true, opacity: .8, depthWrite: false })); m.rotation.x = -Math.PI / 2; m.position.set(hh.pos.x * 6.3, .45, hh.pos.z * 6.3); scene.add(m); return m; });
  anim.push(t => marks.forEach(m => m.material.opacity = .45 + Math.sin(t * 3) * .3));
  return { scene, colliders, circles, houses, anim, spawn: padP.clone().add(new THREE.Vector3(.6, 0, .6)), pad: padP.clone(), dest, W: 999, D: 999, osm: true, doors, paths, city: { P: 0, ST: 0, N: 0, EXT, C }, keepSmall: [pad, pring, ...marks] };
}

// ---------- Echte Details (Luftbild, Bäume, Hecken, Möbel) ----------
function lv95(lat, lon) { const p = (lat * 3600 - 169028.66) / 10000, l = (lon * 3600 - 26782.5) / 10000; return [2600072.37 + 211455.93 * l - 10938.51 * l * p - .36 * l * p * p - 44.54 * l ** 3, 1200147.07 + 308807.95 * p + 3745.25 * l * l + 76.63 * p * p - 194.56 * l * l * p + 119.79 * p ** 3]; }
function orthoGround(O, ground, snow) {
  ground.material.color.setHex(snow ? 0xeef3f8 : 0x6a7a5a); ground.position.y = -.25;
  const big = !LOWD && (navigator.hardwareConcurrency || 4) >= 6, kx = 111320 * Math.cos(O.la * Math.PI / 180);
  const tiles = O.tiles || [{ n: '', x0: -540, x1: 540, z0: -540, z1: 540, E0: O.E - O.R, E1: O.E + O.R, N0: O.N - O.R, N1: O.N + O.R }];
  for (const T of tiles) {
    const w = T.x1 - T.x0, h = T.z1 - T.z0, g = new THREE.PlaneGeometry(w, h, Math.ceil(w / 12), Math.ceil(h / 12)), pos = g.attributes.position, uv = g.attributes.uv;
    for (let i = 0; i < pos.count; i++) { const x = pos.getX(i) + (T.x0 + T.x1) / 2, z = -pos.getY(i) + (T.z0 + T.z1) / 2; const [E, N] = lv95(O.la - z / 110540, O.lo + x / kx); uv.setXY(i, (E - T.E0) / (T.E1 - T.E0), (N - T.N0) / (T.N1 - T.N0)); }
    const og = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .95 })); og.rotation.x = -Math.PI / 2; og.position.set((T.x0 + T.x1) / 2, .012, (T.z0 + T.z1) / 2); og.receiveShadow = true; ground.parent.add(og);
    new THREE.TextureLoader().load(O.img + (T.n ? '-' + T.n : '') + (snow ? '-w' : '') + ((big && !T.n) ? '-4096' : '-2048') + '.jpg', t => { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; og.material.map = t; og.material.needsUpdate = true; });
  }
}
function instS(geo, mat, list, shadow) { const im = new THREE.InstancedMesh(geo, mat, Math.max(1, list.length)), m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0); list.forEach((p, i) => { q.setFromAxisAngle(up, p[2] || 0); const s = p[3] || 1; m.compose(new THREE.Vector3(p[0], p[4] || 0, p[1]), q, new THREE.Vector3(s, s * (p[5] || 1), s)); im.setMatrixAt(i, m); }); im.count = list.length; im.castShadow = !!shadow && !LOWD; im.receiveShadow = true; return im; }
function hsh(x, z, k = 0) { const v = Math.sin(x * 12.9898 + z * 78.233 + k * 37.7) * 43758.5453; return v - Math.floor(v); }
function bareTreeGeo() {
  const parts = [[new THREE.CylinderGeometry(.16, .3, 4.2, 7), 0, 2.1, 0]];
  for (let i = 0; i < 7; i++) { const a = i * 2.4, y = 2.6 + (i % 4) * .7, L = 2.6 - (i % 3) * .5; const b = new THREE.CylinderGeometry(.04, .1, L, 5); b.rotateZ(.75 + (i % 2) * .25); b.rotateY(a); b.translate(Math.cos(a) * L * .32, y + L * .3, -Math.sin(a) * L * .32); parts.push([b, 0, 0, 0]); }
  return mergedGeo(parts);
}
function realDetails(D, scene0, colliders, circles, snow, CELLS) {
  // Mit Feldern: jedes Objekt landet in der Gruppe seines Feldes (nur nahe Felder werden gezeichnet)
  const scene = CELLS ? { add: o => { if (o.isInstancedMesh && o.count > 1) { splitInst(o, CELLS, 120); } else { o.updateMatrixWorld(true); const b = new THREE.Box3().setFromObject(o); const c = b.getCenter(new THREE.Vector3()); cellOf(CELLS, c.x, c.z, 120).add(o); } } } : scene0;
  const SNOWM = M3('treesnow', 0xf2f6fb);
  // Bäume: Nadelbäume als Tannen, Laubbäume im Winter kahl
  const con = [], dec = [], decG = [];
  const treesAll = (D.t || []).slice();
  if (D.ortho) for (const [forest, f] of D.g || []) { if (forest !== 1) continue; const pts = []; let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (let i = 0; i < f.length; i += 2) { pts.push([f[i], f[i + 1]]); x0 = Math.min(x0, f[i]); x1 = Math.max(x1, f[i]); z0 = Math.min(z0, f[i + 1]); z1 = Math.max(z1, f[i + 1]); }
    const inPoly = (x, z) => { let c = false; for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) { const [xi, zi] = pts[i], [xj, zj] = pts[j]; if ((zi > z) !== (zj > z) && x < (xj - xi) * (z - zi) / (zj - zi + 1e-9) + xi) c = !c; } return c; };
    const SP = LOWD ? 11 : 8.5; for (let x = x0; x < x1; x += SP) for (let z = z0; z < z1; z += SP) { const jx = x + (hsh(x, z, 5) - .5) * SP * .8, jz = z + (hsh(x, z, 6) - .5) * SP * .8; if (inPoly(jx, jz)) treesAll.push([jx, jz, 14 + hsh(x, z, 7) * 14, hsh(x, z, 8) < .6 ? 1 : 0]); } }
  for (const [x, z, h, needle] of treesAll) { const n = needle || hsh(x, z) < .22; const s = (h ? h / (n ? 10 : 8) : .8 + hsh(x, z, 1) * .7); (n ? con : (snow ? dec : decG)).push([x, z, hsh(x, z, 2) * 6.28, Math.max(.45, Math.min(2.2, s))]); circles.push({ x, z, r: .35 }); }
  if (con.length) {
    scene.add(instS(mergedGeo([[new THREE.CylinderGeometry(.18, .28, 2.2, 7), 0, 1.1, 0]]), M3('trunk', 0x4a3424), con, true));
    scene.add(instS(mergedGeo([[new THREE.ConeGeometry(2.6, 4, 10), 0, 3.4, 0], [new THREE.ConeGeometry(2.0, 3.4, 10), 0, 5.4, 0], [new THREE.ConeGeometry(1.3, 3, 10), 0, 7.4, 0]]), M3('needle', 0x23402c, { roughness: .9 }), con, true));
    if (snow) scene.add(instS(mergedGeo([[new THREE.ConeGeometry(2.3, 1.2, 10), 0, 4.9, 0], [new THREE.ConeGeometry(1.7, 1, 10), 0, 6.8, 0], [new THREE.ConeGeometry(1.1, 1, 10), 0, 8.6, 0]]), SNOWM, con));
  }
  if (dec.length) scene.add(instS(bareTreeGeo(), M3('barebark', 0x5a4a3c, { roughness: 1 }), dec, true));
  if (decG.length) { scene.add(instS(mergedGeo([[new THREE.CylinderGeometry(.2, .3, 4, 7), 0, 2, 0]]), M3('trunk', 0x4a3424), decG, true)); scene.add(instS(mergedGeo([[new THREE.IcosahedronGeometry(2.6, 1), 0, 5.4, 0], [new THREE.IcosahedronGeometry(1.8, 1), 1.2, 4.6, .6], [new THREE.IcosahedronGeometry(1.7, 1), -1.1, 4.8, -.5]]), M3('crownR', 0x3d6a30), decG, true)); }
  // Hecken, Zäune, Mauern
  const hedgeM = M3('hedge', snow ? 0x2c4a2e : 0x2f5a2a, { roughness: 1 }), wallM = M3('lowwall', 0xb4aca0), fenceM = M3('fencew', 0x8a7458), hedge = [], wall = [], posts = [], rails = [];
  for (const [k, f] of D.f || []) for (let i = 0; i + 3 < f.length; i += 2) {
    const x1 = f[i], z1 = f[i + 1], x2 = f[i + 2], z2 = f[i + 3], L = Math.hypot(x2 - x1, z2 - z1); if (L < .2) continue; const ry = Math.atan2(x2 - x1, z2 - z1), cx = (x1 + x2) / 2, cz = (z1 + z2) / 2;
    if (k === 1) { hedge.push([cx, cz, ry, L]); colliders.push({ x: cx, z: cz, hw: .5, hd: L / 2, ry: -ry, top: 1.5 }); }
    else if (k === 2) { wall.push([cx, cz, ry, L]); colliders.push({ x: cx, z: cz, hw: .2, hd: L / 2, ry: -ry, top: .9 }); }
    else { rails.push([cx, cz, ry, L]); for (let d = 0; d < L; d += 2.2) posts.push([x1 + (x2 - x1) * d / L, z1 + (z2 - z1) * d / L, ry]); colliders.push({ x: cx, z: cz, hw: .1, hd: L / 2, ry: -ry, top: 1.1 }); }
  }
  const seg = (list, geoF, mat) => { if (!list.length) return; const gs = new Map(); for (const [x, z, ry, L] of list) { const k = Math.floor(x / 120) + ',' + Math.floor(z / 120); if (!gs.has(k)) gs.set(k, new THREE.Group()); const m = new THREE.Mesh(geoF(L), mat); m.position.set(x, 0, z); m.rotation.y = ry; m.castShadow = !LOWD; m.receiveShadow = true; gs.get(k).add(m); } for (const g of gs.values()) scene.add(mergeStatic(g)); };
  seg(hedge, L => new THREE.BoxGeometry(1, 1.5, L).translate(0, .75, 0), hedgeM); if (snow) seg(hedge, L => new THREE.BoxGeometry(1.05, .12, L).translate(0, 1.55, 0), SNOWM);
  seg(wall, L => new THREE.BoxGeometry(.4, .9, L).translate(0, .45, 0), wallM);
  seg(rails, L => mergedGeo([[new THREE.BoxGeometry(.05, .08, L), 0, .45, 0], [new THREE.BoxGeometry(.05, .08, L), 0, .95, 0]]), fenceM);
  if (posts.length) scene.add(instS(new THREE.BoxGeometry(.1, 1.1, .1).translate(0, .55, 0), fenceM, posts));
  // Strassenmöbel am echten Ort
  const by = k => (D.n || []).filter(n => n[0] === k).map(n => [n[1], n[2], hsh(n[1], n[2]) * 6.28]);
  const dark = M3('furnm', 0x2e3236, { metalness: .5, roughness: .45 }), wood = M3('benchw', 0x8a5a34);
  const benches = by('bench'); if (benches.length) { scene.add(instS(mergedGeo([[new THREE.BoxGeometry(1.8, .06, .45), 0, .45, 0], [new THREE.BoxGeometry(1.8, .4, .05), 0, .75, -.22]]), wood, benches, true)); scene.add(instS(mergedGeo([[new THREE.BoxGeometry(.06, .45, .45), -.8, .22, 0], [new THREE.BoxGeometry(.06, .45, .45), .8, .22, 0]]), dark, benches)); if (snow) scene.add(instS(new THREE.BoxGeometry(1.8, .05, .45).translate(0, .5, 0), SNOWM, benches)); benches.forEach(b => colliders.push({ x: b[0], z: b[1], hw: .9, hd: .25, ry: -b[2], top: .5 })); }
  const bins = by('bin').concat(by('recy')); if (bins.length) { scene.add(instS(new THREE.CylinderGeometry(.25, .22, .8, 10).translate(0, .4, 0), M3('binm', 0x3a5a3a, { metalness: .3 }), bins)); bins.forEach(b => circles.push({ x: b[0], z: b[1], r: .3 })); }
  const lamps = by('lamp'); if (lamps.length) { scene.add(instS(mergedGeo([[new THREE.CylinderGeometry(.07, .1, 5, 8), 0, 2.5, 0], [new THREE.CylinderGeometry(.3, .45, .35, 10), 0, 5.1, 0]]), dark, lamps)); scene.add(instS(new THREE.SphereGeometry(.22, 10, 8).translate(0, 4.85, 0), M3('lamph2', 0xfff0c0, { emissive: 0xffd890, emissiveIntensity: 2.4 }), lamps)); lamps.forEach(b => circles.push({ x: b[0], z: b[1], r: .18 })); }
  const post = by('post'); if (post.length) scene.add(instS(mergedGeo([[new THREE.BoxGeometry(.45, .55, .35), 0, 1.05, 0], [new THREE.CylinderGeometry(.05, .05, .8, 6), 0, .4, 0]]), M3('postbox', 0xf2c200), post));
  const fount = by('fount'); if (fount.length) { scene.add(instS(mergedGeo([[new THREE.BoxGeometry(2.2, .7, 1), 0, .35, 0], [new THREE.CylinderGeometry(.18, .2, 1.4, 10), -.8, .7, 0]]), M3('stone2', 0xb8b0a4), fount, true)); scene.add(instS(new THREE.BoxGeometry(1.9, .05, .75).translate(0, .62, 0), M3('fice', snow ? 0xcfe6f4 : 0x4a7a9a, { roughness: .1, metalness: .3 }), fount)); fount.forEach(b => colliders.push({ x: b[0], z: b[1], hw: 1.1, hd: .5, ry: -b[2], top: .7 })); }
  const bus = by('bus'); if (bus.length) { scene.add(instS(mergedGeo([[new THREE.CylinderGeometry(.05, .05, 2.6, 6), 0, 1.3, 0], [new THREE.BoxGeometry(.6, .4, .05), 0, 2.5, 0]]), M3('busstop', 0x2a8a3a), bus)); scene.add(instS(mergedGeo([[new THREE.BoxGeometry(3.4, .08, 1.5), 1.6, 2.4, 0], [new THREE.BoxGeometry(3.4, 2.3, .04), 1.6, 1.2, -.7]]), M3('glassbs', 0xa8c8d8, { transparent: true, opacity: .45, roughness: .05 }), bus)); }
  const sig = by('sig'); if (sig.length) { scene.add(instS(mergedGeo([[new THREE.CylinderGeometry(.06, .06, 3, 6), 0, 1.5, 0], [new THREE.BoxGeometry(.3, .9, .25), 0, 3.2, 0]]), dark, sig)); scene.add(instS(new THREE.SphereGeometry(.08, 8, 6).translate(0, 3.45, .14), M3('sigr', 0xff3030, { emissive: 0xff2020, emissiveIntensity: 2 }), sig)); }
  const signs = by('stopsign').concat(by('yield')); if (signs.length) scene.add(instS(mergedGeo([[new THREE.CylinderGeometry(.04, .04, 2.2, 6), 0, 1.1, 0], [new THREE.CylinderGeometry(.35, .35, .03, 8), 0, 2.2, 0, Math.PI / 2]]), M3('signr', 0xd02020), signs));
  const pic = by('picnic'); if (pic.length) scene.add(instS(mergedGeo([[new THREE.BoxGeometry(1.8, .06, .8), 0, .75, 0], [new THREE.BoxGeometry(1.8, .05, .3), 0, .45, .6], [new THREE.BoxGeometry(1.8, .05, .3), 0, .45, -.6]]), wood, pic, true));
  const bike = by('bike'); if (bike.length) scene.add(instS(mergedGeo([0, 1, 2, 3, 4].map(i => [new THREE.TorusGeometry(.35, .03, 6, 14, Math.PI), i * .6 - 1.2, 0, 0])), dark, bike));
  // Spielplätze: Schaukel, Turm mit Rutschbahn, Sandkasten
  for (const f of D.pg || []) {
    let x = 0, z = 0, n = 0; for (let i = 0; i < f.length - 2; i += 2) { x += f[i]; z += f[i + 1]; n++; } if (!n) continue; x /= n; z /= n;
    const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = hsh(x, z) * 6.28;
    const red = M3('playr', 0xd8402a), blue = M3('playb', 0x2a6ad8), yel = M3('playy', 0xf0c020);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const l = new THREE.Mesh(new THREE.CylinderGeometry(.07, .07, 2.6, 6), dark); l.position.set(sx * 1.4, 1.2, sz * .45); l.rotation.x = -sz * .35; g.add(l); }
    const top = new THREE.Mesh(new THREE.CylinderGeometry(.06, .06, 3, 6), dark); top.rotation.z = Math.PI / 2; top.position.y = 2.45; g.add(top);
    for (const sx of [-.6, .6]) { const seat = new THREE.Mesh(new THREE.BoxGeometry(.5, .06, .25), red); seat.position.set(sx, .5, 0); g.add(seat); for (const r of [-.2, .2]) { const ch = new THREE.Mesh(new THREE.CylinderGeometry(.015, .015, 1.95, 4), dark); ch.position.set(sx + r, 1.48, 0); g.add(ch); } }
    const tw = new THREE.Mesh(new THREE.BoxGeometry(1.4, 1.5, 1.4), yel); tw.position.set(4, .75, 0); g.add(tw); const rf = new THREE.Mesh(new THREE.ConeGeometry(1.1, 1, 4), blue); rf.position.set(4, 2.9, 0); rf.rotation.y = Math.PI / 4; g.add(rf);
    for (const px of [-.6, .6]) for (const pz of [-.6, .6]) { const pl = new THREE.Mesh(new THREE.CylinderGeometry(.05, .05, 1, 5), dark); pl.position.set(4 + px, 1.9, pz); g.add(pl); }
    const sl = new THREE.Mesh(new THREE.BoxGeometry(.6, .05, 2.6), blue); sl.position.set(4, .8, 1.8); sl.rotation.x = .55; g.add(sl);
    const sb = new THREE.Mesh(new THREE.BoxGeometry(2.4, .25, 2.4), wood); sb.position.set(-4, .12, 1); g.add(sb); const sand = new THREE.Mesh(new THREE.BoxGeometry(2.1, .05, 2.1), M3('sand', snow ? 0xf0f4f8 : 0xd8c08a)); sand.position.set(-4, .22, 1); g.add(sand);
    g.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } }); scene.add(g);
    const c = Math.cos(g.rotation.y), s2 = Math.sin(g.rotation.y); colliders.push({ x: x + 4 * c, z: z - 4 * s2, hw: .7, hd: .7, ry: -g.rotation.y, top: 1.5 });
  }
}

// ---------- Felder (Chunks) für grosse echte Karten ----------
function cellOf(CELLS, x, z, S) { const k = Math.floor(x / S) + ',' + Math.floor(z / S); let c = CELLS.map.get(k); if (!c) { c = new THREE.Group(); c.userData.cx = (Math.floor(x / S) + .5) * S; c.userData.cz = (Math.floor(z / S) + .5) * S; CELLS.map.set(k, c); CELLS.root.add(c); } return c; }
function chunkMerge(group, scene, S, CELLS) {
  if (!CELLS) { CELLS = { map: new Map(), root: new THREE.Group() }; scene.add(CELLS.root); }
  const tmp = new Map();
  for (const ch of [...group.children]) { ch.updateMatrixWorld(true); const b = new THREE.Box3().setFromObject(ch); if (b.isEmpty()) continue; const c = b.getCenter(new THREE.Vector3()); const k = Math.floor(c.x / S) + ',' + Math.floor(c.z / S); if (!tmp.has(k)) tmp.set(k, { g: new THREE.Group(), x: c.x, z: c.z }); tmp.get(k).g.add(ch); }
  for (const { g, x, z } of tmp.values()) cellOf(CELLS, x, z, 120).add(mergeStatic(g));
  return CELLS;
}
function splitInst(im, CELLS, S) {
  const m = new THREE.Matrix4(), p = new THREE.Vector3(), by = new Map();
  for (let i = 0; i < im.count; i++) { im.getMatrixAt(i, m); p.setFromMatrixPosition(m); const k = Math.floor(p.x / S) + ',' + Math.floor(p.z / S); if (!by.has(k)) by.set(k, { x: p.x, z: p.z, ms: [] }); by.get(k).ms.push(m.clone()); }
  for (const { x, z, ms } of by.values()) { const n = new THREE.InstancedMesh(im.geometry, im.material, ms.length); ms.forEach((mm, i) => n.setMatrixAt(i, mm)); n.castShadow = im.castShadow; n.receiveShadow = im.receiveShadow; n.computeBoundingSphere(); cellOf(CELLS, x, z, S).add(n); }
}
function cullCells(CELLS) {
  const f = LIFE.focus, fx = f.x / SC, fz = f.z / SC, R = LOWD ? 150 : 210;
  for (const c of CELLS.map.values()) { const d = Math.hypot(c.userData.cx - fx, c.userData.cz - fz); c.visible = d < R; }
}
