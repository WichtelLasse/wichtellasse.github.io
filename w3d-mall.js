// Wichtel 3D – Einkaufszentrum «Nordstern Center»: zwei Stockwerke, Rolltreppen, viele Läden, Leute
import * as THREE from './three.min.js';
import * as MD from './w3d-models.js?v=84';

const W = 34, D = 24, UP = 5, HH = 10.5;
function tex(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; }
function signT(txt, bg, fg = '#fff', icon = '') { return tex(512, 128, (g, w, h) => { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, bg); gr.addColorStop(1, '#00000055'); g.fillStyle = bg; g.fillRect(0, 0, w, h); g.fillStyle = gr; g.fillRect(0, 0, w, h); g.fillStyle = fg; g.font = 'bold 58px system-ui,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(icon + ' ' + txt, w / 2, h / 2 + 3); }); }
export const MALL_SHOPS = [
  // id, Name, Icon, Farbe, Stock, Seite, Position
  ['supermarkt', 'Supermarkt', '🛒', '#c4161c', 0, 'L', -9], ['apotheke', 'Apotheke', '💊', '#1a9a4a', 0, 'L', 5],
  ['elektronik', 'Elektronik', '📱', '#1a4ad8', 0, 'R', -9], ['sport', 'Sport', '⛷️', '#e87a1a', 0, 'R', 5],
  ['toys', 'Spielwaren', '🧸', '#d83a8a', 0, 'B', -13], ['kleider', 'Mode & Kostüme', '👕', '#8a2a9a', 0, 'B', 13],
  ['cafe', 'Café Flocke', '☕', '#7a4a2a', 0, 'F', -16], ['buecher', 'Bücher', '📚', '#2a6a8a', 0, 'F', 16],
  ['zoo', 'Zoohandlung', '🐾', '#3a8a2a', 1, 'L', -9], ['arcade', 'Spielhalle', '🕹️', '#6a1ad8', 1, 'L', 6],
  ['kino', 'Kino', '🎬', '#1a1a1a', 1, 'R', -9], ['juwel', 'Schmuck', '💎', '#b08a2a', 1, 'R', 6],
  ['food', 'Food-Court', '🍕', '#d8501a', 1, 'B', 0],
  ['bakeryNew','Winterbäckerei','🥐','#996342',0,'L',17],
  ['jetsNew','Ski und Düsen','🎿','#286594',0,'R',17],
  ['furnitureNew','Wohnstudio','🛋️','#685444',0,'B',0],
  ['giftsNew','Feine Geschenke','🎁','#88204b',0,'B',25],
  ['sweetsNew','Süsswaren','🍭','#a8326e',0,'B',-25],
  ['outdoorNew','Expeditionsladen','🧭','#285b69',1,'L',17],
  ['winterFood','Winterküche','🍲','#ac542c',1,'R',17],
  ['fashionNew','Festmode','🧥','#663581',1,'B',16],
  ['arcadeNew','Spielarena','🎮','#374687',1,'B',-16],
  ['jewelsNew','Goldschmiede','💍','#93733b',1,'F',17],
];
export function buildMall() {
  const scene = new THREE.Scene(), colliders = [], circles = [], spots = [], anim = [], crowd = [];
  scene.background = new THREE.Color(0x9ab8d8); scene.fog = new THREE.Fog(0xb8c8d8, 40, 90);
  const M = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: .6, ...o });
  const box = (w, h, d, m) => new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
  const add = (m, x, y, z, ry = 0) => { m.position.set(x, y, z); m.rotation.y = ry; m.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } }); scene.add(m); return m; };
  const col = (x, z, hw, hd, o = {}) => colliders.push({ x, z, hw, hd, ry: 0, ...o });
  // Boden: glänzende Fliesen
  const tile = tex(512, 512, (g) => { g.fillStyle = '#e8e4dc'; g.fillRect(0, 0, 512, 512); g.fillStyle = '#d6d0c4'; for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) if ((i + j) % 2) g.fillRect(i * 128, j * 128, 128, 128); g.strokeStyle = '#bdb6a8'; g.lineWidth = 3; for (let i = 0; i <= 4; i++) { g.beginPath(); g.moveTo(i * 128, 0); g.lineTo(i * 128, 512); g.stroke(); g.beginPath(); g.moveTo(0, i * 128); g.lineTo(512, i * 128); g.stroke(); } });
  tile.wrapS = tile.wrapT = THREE.RepeatWrapping; tile.repeat.set(W / 4, D / 4);
  const floorM = new THREE.MeshStandardMaterial({ map: tile, roughness: .18, metalness: .05 });
  const fl = new THREE.Mesh(new THREE.PlaneGeometry(W * 2, D * 2), floorM); fl.rotation.x = -Math.PI / 2; fl.receiveShadow = true; scene.add(fl);
  // Wände und Dach mit Oberlicht
  const wallM = M(0xf2efe8, { roughness: .9 });
  for (const [x, z, w, ry] of [[0, -D, W * 2, 0], [0, D, W * 2, Math.PI], [-W, 0, D * 2, Math.PI / 2], [W, 0, D * 2, -Math.PI / 2]]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, HH), wallM); m.position.set(x, HH / 2, z); m.rotation.y = ry; scene.add(m); }
  col(0, -D - .5, W, .5); col(0, D + .5, W, .5); col(-W - .5, 0, .5, D); col(W + .5, 0, .5, D);
  const roof = new THREE.Mesh(new THREE.PlaneGeometry(W * 2, D * 2), M(0xdcd8d0)); roof.rotation.x = Math.PI / 2; roof.position.y = HH; scene.add(roof);
  const sky = new THREE.Mesh(new THREE.PlaneGeometry(18, 13), new THREE.MeshBasicMaterial({ color: 0xcfe6ff })); sky.rotation.x = Math.PI / 2; sky.position.y = HH - .02; scene.add(sky);
  for (let i = -4; i <= 4; i++) { const b = box(.12, .2, 13, M(0x8a8e94, { metalness: .8 })); add(b, i * 2, HH - .1, 0); }
  // Licht
  scene.add(new THREE.HemisphereLight(0xffffff, 0xc8b89a, 1.6));
  const sun = new THREE.DirectionalLight(0xfff4e0, 1.6); sun.position.set(6, HH + 8, 4); sun.target.position.set(0, 0, 0); sun.castShadow = true; Object.assign(sun.shadow.camera, { left: -26, right: 26, top: 20, bottom: -20, far: 40 }); sun.shadow.mapSize.set(1024, 1024); scene.add(sun, sun.target);
  for (const [x, z] of [[-16, -10], [16, -10], [-16, 10], [16, 10], [0, 12]]) { const l = new THREE.PointLight(0xfff0d8, 30, 22, 1.4); l.position.set(x, UP - .5, z); scene.add(l); }
  // Obergeschoss: Ring um das Atrium (Loch in der Mitte)
  const AX = 9, AZ = 6.5; const slabM = M(0xe0dcd4, { roughness: .3 });
  const slab = (x, z, w, d) => { const s = box(w, .35, d, slabM); add(s, x, UP - .17, z); const top = new THREE.Mesh(new THREE.PlaneGeometry(w, d), floorM); top.rotation.x = -Math.PI / 2; top.position.set(x, UP + .01, z); scene.add(top); col(x, z, w / 2, d / 2, { top: UP, under: UP - 1.2 }); };
  slab(0, -(AZ + D) / 2, W * 2, D - AZ); slab(0, (AZ + D) / 2, W * 2, D - AZ); slab(-(AX + W) / 2, 0, W - AX, AZ * 2); slab((AX + W) / 2, 0, W - AX, AZ * 2);
  // Glasgeländer ums Atrium
  const glass = new THREE.MeshStandardMaterial({ color: 0xcfeaff, transparent: true, opacity: .25, roughness: .05, metalness: .2, depthWrite: false }), chrome = M(0xd0d4d8, { metalness: .9, roughness: .2 });
  const rail = (x, z, w, d) => { const g = box(w, 1, d, glass); add(g, x, UP + .5, z); const h = box(w + .05, .06, d + .05, chrome); add(h, x, UP + 1.02, z); col(x, z, w / 2, d / 2, { top: UP + 1.1, under: UP - .6 }); };
  rail(0, -AZ, AX * 2, .08); rail(-AX, 0, .08, AZ * 2); rail(AX, 1.6, .08, AZ * 2 - 3.2);
  for (const [x, z] of [[-AX, -AZ], [AX, -AZ], [-AX, AZ], [AX, AZ]]) { const p = new THREE.Mesh(new THREE.CylinderGeometry(.35, .35, HH, 16), M(0xf8f6f2)); add(p, x, HH / 2, z); circles.push({ x, z, r: .4 }); }
  // Rolltreppen: rauf (x=-4) und runter (x=4) im Atrium, Richtung hinten
  const N = 36, Z0 = 6.2, ZL = AZ + .2, step = (Z0 + ZL) / N, ESC = [];
  for (const [ex, dir] of [[-4, -1], [4, 1]]) { const side = M(0xb8bcc4, { metalness: .7, roughness: .3 }), stM = M(0x3a3a3e, { metalness: .5, roughness: .5 });
    const len = Math.hypot(Z0 + ZL, UP), ang = Math.atan2(UP, Z0 + ZL);
    for (const s of [-1, 1]) { const sd = box(.15, 1.1, len, side); sd.position.set(ex + s * .95, UP / 2 + .55, (Z0 - ZL) / 2); sd.rotation.x = ang; scene.add(sd); const hr = box(.12, .1, len, M(0x111111)); hr.position.set(ex + s * .95, UP / 2 + 1.15, (Z0 - ZL) / 2); hr.rotation.x = ang; scene.add(hr); }
    const steps = new THREE.InstancedMesh(new THREE.BoxGeometry(1.7, .14, step + .02), stM, N); for (let i = 0; i < N; i++) { const m = new THREE.Matrix4().makeTranslation(ex, (i + 1) * UP / N - .07, Z0 - i * step - step / 2); steps.setMatrixAt(i, m); } steps.castShadow = true; scene.add(steps);
    for (let i = 0; i < N; i++) { const y = (i + 1) * UP / N, z = Z0 - i * step - step / 2; col(ex, z, .85, step / 2, { top: y, under: y - .9 }); }
    for (const s of [-1, 1]) col(ex + s * 1.05, (Z0 - ZL) / 2, .08, (Z0 + ZL) / 2, { top: UP + 1.4 });
    ESC.push({ x: ex, z0: Z0, z1: -ZL, dir, sp: 1.6 });
    const lab = new THREE.Mesh(new THREE.PlaneGeometry(1.6, .4), new THREE.MeshBasicMaterial({ map: signT(dir < 0 ? '⬆ Hoch' : '⬇ Runter', '#1a1a1a') })); lab.position.set(ex, 2.4, Z0 + .3); scene.add(lab); }
  // Atrium: Brunnen mit Wasserspielen und Weihnachtsbaum
  const fb = new THREE.Mesh(new THREE.CylinderGeometry(2.4, 2.6, .6, 40), M(0xf2f0ea, { roughness: .4 })); add(fb, 0, .3, -1); circles.push({ x: 0, z: -1, r: 2.6 });
  const fw = new THREE.Mesh(new THREE.CircleGeometry(2.2, 40), M(0x4ab8e8, { roughness: .03, metalness: .3, emissive: 0x0a3a5a, emissiveIntensity: .5 })); fw.rotation.x = -Math.PI / 2; fw.position.set(0, .58, -1); scene.add(fw);
  const jets = []; for (let i = 0; i < 8; i++) { const j = new THREE.Mesh(new THREE.CylinderGeometry(.04, .07, 1, 6), new THREE.MeshStandardMaterial({ color: 0xdff4ff, transparent: true, opacity: .55, emissive: 0x6ab8e8, emissiveIntensity: .4 })); const a = i / 8 * Math.PI * 2; j.position.set(Math.cos(a) * 1.4, 1, -1 + Math.sin(a) * 1.4); scene.add(j); jets.push(j); }
  const cj = new THREE.Mesh(new THREE.CylinderGeometry(.06, .12, 2.6, 8), jets[0].material); cj.position.set(0, 1.9, -1); scene.add(cj);
  anim.push(t => { jets.forEach((j, i) => { const h = 1 + .6 * Math.sin(t * 2 + i); j.scale.y = h; j.position.y = .6 + h / 2; }); cj.scale.y = 1 + .25 * Math.sin(t * 3); });
  const tree = MD.makeXmasTree ? MD.makeXmasTree() : null; if (tree) { tree.scale.setScalar(.75); add(tree, 0, 0, 3.8); circles.push({ x: 0, z: 3.8, r: 1.4 }); }
  for (const [x, z, ry] of [[-6.5, -3, Math.PI / 2], [6.5, -3, -Math.PI / 2], [-6.5, 2.5, Math.PI / 2], [6.5, 2.5, -Math.PI / 2]]) { const b = new THREE.Group(); const s = box(2.2, .12, .6, M(0x8a5a34)); s.position.y = .45; b.add(s); const bk = box(2.2, .5, .08, M(0x8a5a34)); bk.position.set(0, .75, -.28); b.add(bk); for (const k of [-1, 1]) { const l = box(.08, .45, .5, chrome); l.position.set(k * 1, .22, 0); b.add(l); } add(b, x, 0, z, ry); col(x, z, .35, 1.15); }
  for (const [x, z] of [[-7.5, -5.5], [7.5, -5.5], [-7.5, 5.5], [7.5, 5.5], [-24, 15], [24, 15]]) { const p = new THREE.Group(); const pt = new THREE.Mesh(new THREE.CylinderGeometry(.45, .35, .7, 14), M(0xf2f2f2)); pt.position.y = .35; p.add(pt); for (let i = 0; i < 9; i++) { const lf = new THREE.Mesh(new THREE.SphereGeometry(.4, 8, 6), M(0x2a7a3a, { roughness: .9 })); lf.position.set(Math.cos(i) * .3, 1 + (i % 3) * .35, Math.sin(i) * .3); lf.scale.y = 1.4; p.add(lf); } add(p, x, 0, z); circles.push({ x, z, r: .5 }); }
  // Läden: Nische mit Schild, Theke, Regalen voller Ware
  const prodGeo = new THREE.BoxGeometry(.28, .34, .22), PC = [0xc4161c, 0xf2d21a, 0x2a6ad8, 0x2f8a4e, 0xffffff, 0xe87a1a, 0x9a3ad8, 0x1a1a1a, 0xff7ab0, 0x6ad0ff];
  const shopPos = {};
  for (const [id, name, icon, colr, fl, side, p] of MALL_SHOPS) {
    const y0 = fl ? UP : 0, g = new THREE.Group(); let cx, cz, ry, w = side === 'B' ? (id === 'food' ? 14 : 10) : side === 'F' ? 9 : 9, dp = 4.5;
    if (side === 'L') { cx = -W + dp / 2; cz = p; ry = Math.PI / 2; } else if (side === 'R') { cx = W - dp / 2; cz = p; ry = -Math.PI / 2; } else if (side === 'B') { cx = p; cz = -D + dp / 2; ry = 0; } else { cx = p; cz = D - dp / 2; ry = Math.PI; }
    g.position.set(cx, y0, cz); g.rotation.y = ry; scene.add(g);
    // Seitenwände und Rückwand in Ladenfarbe
    const cm = M(new THREE.Color(colr).lerp(new THREE.Color(0xffffff), .55)), sm = M(new THREE.Color(colr));
    const back = box(w, UP - .4, .2, cm); back.position.set(0, (UP - .4) / 2, -dp / 2 + .1); g.add(back);
    for (const s of [-1, 1]) { const sw = box(.25, UP - .4, dp, M(0xf8f6f2)); sw.position.set(s * w / 2, (UP - .4) / 2, 0); g.add(sw); }
    const fascia = box(w + .4, .9, .3, sm); fascia.position.set(0, UP - .9, dp / 2); g.add(fascia);
    const sg = new THREE.Mesh(new THREE.PlaneGeometry(Math.min(w - .4, 6), .75), new THREE.MeshBasicMaterial({ map: signT(name, colr, '#fff', icon) })); sg.position.set(0, UP - .9, dp / 2 + .16); g.add(sg);
    // Regale mit Waren (instanziert)
    if (id !== 'food' && id !== 'kino' && id !== 'arcade' && id !== 'cafe') { const shelves = new THREE.Group(); const sh = box(w - 1, 2.4, .5, M(0xf2f2f2)); sh.position.set(0, 1.2, -dp / 2 + .45); shelves.add(sh); g.add(shelves);
      const n = Math.floor((w - 1.4) / .34) * 5, im = new THREE.InstancedMesh(prodGeo, new THREE.MeshStandardMaterial({ roughness: .5 }), n); let k = 0; for (let r = 0; r < 5; r++) for (let c = 0; c < Math.floor((w - 1.4) / .34); c++) { const m = new THREE.Matrix4().makeTranslation(-(w - 1.4) / 2 + c * .34 + .17, .3 + r * .47, -dp / 2 + .55); im.setMatrixAt(k, m); im.setColorAt(k, new THREE.Color(PC[(c * 7 + r * 3 + id.length) % PC.length])); k++; } im.castShadow = true; g.add(im);
      for (const s of [-1, 1]) { const ss = box(.5, 1.8, 2.4, M(0xf2f2f2)); ss.position.set(s * (w / 2 - .6), .9, .1); g.add(ss); const n2 = 12, im2 = new THREE.InstancedMesh(prodGeo, im.material, n2); for (let i = 0; i < n2; i++) { im2.setMatrixAt(i, new THREE.Matrix4().makeTranslation(s * (w / 2 - .6), .25 + (i % 4) * .45, -.9 + Math.floor(i / 4) * .8)); im2.setColorAt(i, new THREE.Color(PC[(i * 3 + id.length) % PC.length])); } g.add(im2); } }
    // Theke mit Kasse
    const ct = box(2.4, 1, .8, sm); ct.position.set(w / 2 - 2, .5, dp / 2 - 1.3); g.add(ct); const reg = box(.5, .35, .4, M(0x222222)); reg.position.set(w / 2 - 1.6, 1.18, dp / 2 - 1.3); g.add(reg);
    g.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    // Kollision der Ladenwände (Welt-Koordinaten)
    const wpos = (lx, lz) => { const v = new THREE.Vector3(lx, 0, lz).applyAxisAngle(new THREE.Vector3(0, 1, 0), ry); return [cx + v.x, cz + v.z]; };
    const top = fl ? { top: UP + UP, under: UP - .6 } : { top: UP - .3 };
    for (const s of [-1, 1]) { const [x, z] = wpos(s * w / 2, 0); colliders.push({ x, z, hw: .15, hd: dp / 2, ry, ...top }); }
    { const [x, z] = wpos(0, -dp / 2 + .45); colliders.push({ x, z, hw: w / 2, hd: .4, ry, ...top }); } { const [x, z] = wpos(w / 2 - 2, dp / 2 - 1.3); colliders.push({ x, z, hw: 1.25, hd: .45, ry, ...top }); }
    const [sx, sz] = wpos(-.5, dp / 2 - .4), sp = new THREE.Vector3(sx, y0, sz); shopPos[id] = { pos: sp, ry, cx, cz, y0, w, dp, g };
    spots.push({ pos: sp, label: icon + ' ' + name + ' betreten', act: 'mall_' + id, k: id });
  }
  // Spezial-Deko: Kino-Leinwand, Spielautomaten, Food-Court-Tische, Café-Tische
  { const k = shopPos.kino; const scr = new THREE.Mesh(new THREE.PlaneGeometry(6, 3), new THREE.MeshBasicMaterial({ color: 0x223 })); scr.position.set(0, 2.2, -k.dp / 2 + .25); k.g.add(scr); const cv = document.createElement('canvas'); cv.width = 256; cv.height = 128; const gx = cv.getContext('2d'); const tx = new THREE.CanvasTexture(cv); tx.colorSpace = THREE.SRGBColorSpace; scr.material = new THREE.MeshBasicMaterial({ map: tx }); k.scr = scr;
    anim.push(t => { if (((t * 12) | 0) % 2) return; gx.fillStyle = '#0a1a3a'; gx.fillRect(0, 0, 256, 128); for (let i = 0; i < 25; i++) { gx.fillStyle = '#fff'; gx.fillRect((i * 41 + t * 20) % 256, (i * 29) % 90, 2, 2); } const x = (t * 40) % 300 - 20; gx.fillStyle = '#c4161c'; gx.fillRect(x - 20, 80, 40, 14); gx.fillStyle = '#8a5a34'; gx.fillRect(x - 24, 94, 48, 4); gx.fillStyle = '#f2c8a0'; gx.beginPath(); gx.arc(x, 72, 6, 0, 7); gx.fill(); gx.fillStyle = '#eee'; gx.fillRect(0, 104, 256, 24); tx.needsUpdate = true; });
    for (let r = 0; r < 2; r++) for (let c = -2; c <= 2; c++) { const s = box(.7, .9, .6, M(0xa8141a)); s.position.set(c * 1.1, .45 + r * .3, .4 + r * 1.1); k.g.add(s); } }
  { const a = shopPos.arcade; for (let i = 0; i < 4; i++) { const m = new THREE.Group(); const b = box(1, 2, .8, M([0x6a1ad8, 0xd81a6a, 0x1ad8a8, 0xd8a81a][i])); b.position.y = 1; m.add(b); const scr = new THREE.Mesh(new THREE.PlaneGeometry(.7, .55), new THREE.MeshBasicMaterial({ color: 0x40ff80 })); scr.position.set(0, 1.5, .41); m.add(scr); anim.push(t => scr.material.color.setHSL((t * .3 + i * .25) % 1, .9, .55)); m.position.set(-3 + i * 1.6, 0, -a.dp / 2 + .8); a.g.add(m); } }
  { const f = shopPos.food; const menu = new THREE.Mesh(new THREE.PlaneGeometry(6, 1.6), new THREE.MeshBasicMaterial({ map: tex(768, 205, g => { g.fillStyle = '#1a120c'; g.fillRect(0, 0, 768, 205); g.fillStyle = '#ffd27a'; g.font = 'bold 40px system-ui'; g.fillText('🍕 Pizza 8   🌭 Wurst 6   🧀 Raclette 10', 20, 80); g.fillText('🍦 Glace 4   ☕ Kakao 3   🍭 Zucker 2', 20, 160); }) })); menu.position.set(0, 3, -f.dp / 2 + .25); f.g.add(menu);
    for (let i = 0; i < 6; i++) { const t3 = new THREE.Group(); const tp = new THREE.Mesh(new THREE.CylinderGeometry(.7, .7, .07, 20), M(0xf2f2f2)); tp.position.y = .85; t3.add(tp); const lg = new THREE.Mesh(new THREE.CylinderGeometry(.06, .06, .85, 8), chrome); lg.position.y = .42; t3.add(lg); const x = -15 + (i % 3) * 4, z = -D + 6.5 + Math.floor(i / 3) * 3.4; add(t3, x + 15, UP, z); col(x + 15, z, .7, .7, { top: UP + .9, under: UP - .5 }); } }
  { const c = shopPos.cafe; for (let i = 0; i < 2; i++) { const t3 = new THREE.Group(); const tp = new THREE.Mesh(new THREE.CylinderGeometry(.55, .55, .06, 18), M(0x8a5a34)); tp.position.y = .8; t3.add(tp); const lg = new THREE.Mesh(new THREE.CylinderGeometry(.05, .05, .8, 8), M(0x222222)); lg.position.y = .4; t3.add(lg); t3.position.set(-2 + i * 2.6, 0, .6); c.g.add(t3); } }
  // Eingang mit Glasschiebetür und Infostand
  const door = box(5, 3.2, .1, glass); add(door, 0, 1.6, D - .1); const dfr = box(5.4, .3, .3, chrome); add(dfr, 0, 3.3, D - .1);
  const info = box(3, 1.1, 1.2, M(0x1a4a8a)); add(info, 9, .55, 11); col(9, 11, 1.6, .7); const it = new THREE.Mesh(new THREE.PlaneGeometry(2.6, .6), new THREE.MeshBasicMaterial({ map: signT('Info', '#1a4a8a', '#fff', 'ℹ️') })); it.position.set(9, 2, 11.7); it.rotation.y = 0; scene.add(it);
  spots.push({ pos: new THREE.Vector3(9, 0, 12.4), label: 'ℹ️ Infostand: Wo ist was?', act: 'mall_info' });
  const bm = box(1, 2, .6, M(0x2a6a3a)); add(bm, -12, 1, 17.6); spots.push({ pos: new THREE.Vector3(-12, 0, 16.6), label: '🏧 Bankomat', act: 'bank' });
  // Weihnachtsgirlanden und Lichterketten oben
  const bulbs = new THREE.InstancedMesh(new THREE.SphereGeometry(.07, 6, 4), new THREE.MeshBasicMaterial({ color: 0xffffff }), 120); for (let i = 0; i < 120; i++) { const a = i / 120 * Math.PI * 2; bulbs.setMatrixAt(i, new THREE.Matrix4().makeTranslation(Math.cos(a) * AX * 1.05, HH - 1.2 - Math.abs(Math.sin(a * 6)) * .6, Math.sin(a) * AZ * 1.05)); bulbs.setColorAt(i, new THREE.Color([0xff4040, 0x40ff60, 0xffd040, 0x40a0ff][i % 4])); } scene.add(bulbs);
  // Leute: Einkaufende Wichtel laufen Runden (unten und oben)
  const coats = ['coatRed', 'coatGreen', 'coatBlue'], hats = [0xc4161c, 0x2f8a4e, 0x2a6ad8, 0xd8a62a, 0x1f1f1f, 0x8a3ad8];
  const paths = [[[-20, 10], [-20, -10], [-12, -12], [-12, 10]], [[20, 10], [20, -10], [12, -12], [12, 10]], [[-15, 14], [15, 14], [15, 9], [-15, 9]], [[-10, -9], [10, -9], [10, -13], [-10, -13]]];
  for (let i = 0; i < 12; i++) { const fl = i >= 8 ? 1 : 0; const pth = fl ? [[-20, -10], [20, -10], [20, -13], [-20, -13]] : paths[i % 4]; const w = MD.makeWichtel({ coat: coats[i % 3], hat: hats[i % 6], beard: i % 3 === 0 }); const bag = box(.3, .35, .12, M(PC[i % PC.length])); bag.position.set(.28, .55, 0); w.add(bag); scene.add(w); crowd.push({ m: w, path: pth, seg: i % 4, u: (i * .37) % 1, y: fl ? UP : 0, sp: 1.3 + (i % 3) * .3, wait: 0 }); }
  const guard = MD.makeWichtel({ coat: 'coatBlue', hat: 0x1a1a1a, beard: true }); add(guard, -3, 0, 15.5, Math.PI); crowd.push({ m: guard, guard: 1, y: 0 });
  anim.push((t, dt = 1 / 60) => { for (const c of crowd) { if (c.guard) continue; if (c.wait > 0) { c.wait -= dt; c.spd = 0; continue; } const a = c.path[c.seg], b = c.path[(c.seg + 1) % c.path.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]); c.u += c.sp * dt / L; if (c.u >= 1) { c.u = 0; c.seg = (c.seg + 1) % c.path.length; if (Math.random() < .35) c.wait = 1 + Math.random() * 3; } const x = a[0] + (b[0] - a[0]) * c.u, z = a[1] + (b[1] - a[1]) * c.u; c.m.position.set(x, c.y, z); c.m.rotation.y = Math.atan2(b[0] - a[0], b[1] - a[1]); c.spd = c.sp; } });
  return { scene, colliders, circles, W, D, spawn: new THREE.Vector3(0, 0, D - 3), exit: new THREE.Vector3(0, 0, D - .6), station: shopPos.food.pos.clone().setY(UP), stationLabel: '🍕 Food-Court: bestellen und sofort essen', host: new THREE.Vector3(0, UP, -D + 3), anim, spots, crowd, esc: ESC, up: UP, shops: shopPos, mall: true };
}
