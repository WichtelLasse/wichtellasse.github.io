// Wichtel 3D – Die Schatzkammer von König Nordbart (1000 Jahre alt): Fallen-Gang und Schatzhalle
import * as THREE from './three.min.js';
import * as MD from './w3d-models.js?v=84';

const W = 5, D = 42, HH = 5;
export function buildVault() {
  const scene = new THREE.Scene(), colliders = [], circles = [], spots = [], anim = [];
  scene.background = new THREE.Color(0x07060a); scene.fog = new THREE.Fog(0x07060a, 8, 34);
  const stone = new THREE.MeshStandardMaterial({ map: MD.T.stone, normalMap: MD.T.stoneN, roughness: .95, color: 0x8a8278 }), dark = new THREE.MeshStandardMaterial({ color: 0x2a2420, roughness: 1 });
  const fl = new THREE.Mesh(new THREE.PlaneGeometry(W * 2, D * 2), stone); fl.rotation.x = -Math.PI / 2; fl.receiveShadow = true; scene.add(fl);
  const ce = new THREE.Mesh(new THREE.PlaneGeometry(W * 2, D * 2), dark); ce.rotation.x = Math.PI / 2; ce.position.y = HH; scene.add(ce);
  for (const [x, z, w, ry] of [[0, -D, W * 2, 0], [0, D, W * 2, Math.PI], [-W, 0, D * 2, Math.PI / 2], [W, 0, D * 2, -Math.PI / 2]]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, HH), stone); m.position.set(x, HH / 2, z); m.rotation.y = ry; scene.add(m); }
  colliders.push({ x: 0, z: -D - .5, hw: W, hd: .5, ry: 0 }, { x: 0, z: D + .5, hw: W, hd: .5, ry: 0 }, { x: -W - .5, z: 0, hw: .5, hd: D, ry: 0 }, { x: W + .5, z: 0, hw: .5, hd: D, ry: 0 });
  scene.add(new THREE.HemisphereLight(0x8a7a6a, 0x1a1410, .5));
  // Fackeln an den Wänden
  const torchHolder = new THREE.CylinderGeometry(.05, .07, .6, 6);
  const torchWood = new THREE.MeshStandardMaterial({ color: 0x5a3a24 });
  const flameGeometry = new THREE.ConeGeometry(.1, .3, 6);
  const flameMaterial = new THREE.MeshStandardMaterial({ color: 0xffa030, emissive: 0xff7010, emissiveIntensity: 3 });
  const torchLights = Array.from({ length: 4 }, () => new THREE.PointLight(0xff8a40, 9, 12, 1.5));
  const cellLight = new THREE.PointLight(0x6a8aff, 5, 17, 1.6);
  scene.add(...torchLights, cellLight);
  for (let z = D - 4; z > -D; z -= 8) for (const side of [-1, 1]) {
    const holder = new THREE.Mesh(torchHolder, torchWood);
    holder.position.set(side * (W - .15), 2.2, z);
    holder.rotation.z = side * .4;
    const flame = new THREE.Mesh(flameGeometry, flameMaterial);
    flame.position.set(side * (W - .3), 2.6, z);
    scene.add(holder, flame);
    anim.push(t => { flame.scale.y = 1 + Math.sin(t * 17 + z) * .25; });
  }
  // Wandbilder der Legende
  const mural = (txt, z, s, draw) => { const c = document.createElement('canvas'); c.width = 512; c.height = 320; const g = c.getContext('2d'); g.fillStyle = '#3a2a1a'; g.fillRect(0, 0, 512, 320); g.strokeStyle = '#d8a62a'; g.lineWidth = 8; g.strokeRect(8, 8, 496, 304); draw(g); g.fillStyle = '#f2e2b8'; g.font = 'bold 26px serif'; g.textAlign = 'center'; g.fillText(txt, 256, 296); const tx = new THREE.CanvasTexture(c); tx.colorSpace = THREE.SRGBColorSpace; const m = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 2), new THREE.MeshStandardMaterial({ map: tx, roughness: .9 })); m.position.set(s * (W - .05), 2.1, z); m.rotation.y = -s * Math.PI / 2; scene.add(m); };
  const fig = (g, x, y, col, crown) => { g.fillStyle = col; g.beginPath(); g.moveTo(x - 20, y + 40); g.lineTo(x + 20, y + 40); g.lineTo(x, y - 30); g.fill(); g.fillStyle = '#f2c8a0'; g.beginPath(); g.arc(x, y + 50, 14, 0, 7); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(x, y + 68, 12, 0, 3.2); g.fill(); g.fillStyle = col; g.fillRect(x - 16, y + 64, 32, 50); if (crown) { g.fillStyle = '#ffd24a'; g.fillRect(x - 14, y - 40, 28, 10); } };
  mural('König Nordbart findet den Nordstern', D - 6, -1, g => { g.fillStyle = '#ffd24a'; g.beginPath(); for (let i = 0; i < 10; i++) { const a = i / 10 * 6.28, r = i % 2 ? 22 : 50; g.lineTo(380 + Math.cos(a) * r, 90 + Math.sin(a) * r); } g.fill(); fig(g, 160, 120, '#8a1a1a', 1); });
  mural('Er versteckt den Schatz vor den Dieben', D - 6, 1, g => { g.fillStyle = '#8a6a2a'; g.fillRect(200, 150, 120, 80); g.fillStyle = '#ffd24a'; g.fillRect(210, 140, 100, 20); fig(g, 120, 110, '#8a1a1a', 1); fig(g, 420, 110, '#222', 0); });
  mural('Sieben Wächter-Familien hüten die Zeichen', D - 13, -1, g => { for (let i = 0; i < 7; i++) fig(g, 50 + i * 68, 120, ['#8a1a1a', '#1a5a2a', '#1a3a8a', '#8a6a1a', '#5a1a6a', '#1a6a6a', '#6a3a1a'][i], 0); });
  mural('Deine Vorfahren waren eine davon', D - 13, 1, g => { fig(g, 256, 100, '#c4161c', 0); g.fillStyle = '#ffd24a'; g.font = 'bold 60px serif'; g.textAlign = 'center'; g.fillText('?', 380, 140); });
  // Fallen: Pendel-Klingen
  const pend = []; for (const [z, ph] of [[24, 0], [19, 1.2], [14, 2.6]]) { const g = new THREE.Group(); g.position.set(0, HH - .1, z); const rod = new THREE.Mesh(new THREE.CylinderGeometry(.04, .04, 3.4, 6), new THREE.MeshStandardMaterial({ color: 0x555555, metalness: .8 })); rod.position.y = -1.7; g.add(rod); const blade = new THREE.Mesh(new THREE.CylinderGeometry(.9, .9, .08, 20, 1, false, 0, Math.PI), new THREE.MeshStandardMaterial({ color: 0xb8c0c8, metalness: .95, roughness: .2 })); blade.rotation.x = Math.PI / 2; blade.rotation.z = Math.PI / 2; blade.position.y = -3.4; g.add(blade); scene.add(g); pend.push({ g, z, ph }); }
  // Fallen: Eiszapfen
  const ice = []; for (let i = 0; i < 7; i++) { const m = new THREE.Mesh(new THREE.ConeGeometry(.22, 1.2, 8), new THREE.MeshStandardMaterial({ color: 0xcfeaff, roughness: .1, metalness: .2, transparent: true, opacity: .9 })); m.rotation.x = Math.PI; m.position.set(-3.5 + (i % 4) * 2.3, HH - .6, 8 - i * 1.6); scene.add(m); const sh = new THREE.Mesh(new THREE.CircleGeometry(.5, 16), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0, depthWrite: false })); sh.rotation.x = -Math.PI / 2; sh.position.set(m.position.x, .02, m.position.z); scene.add(sh); ice.push({ m, sh, t: 1 + i * .7, y0: HH - .6 }); }
  // Fallen: Stachel-Platten
  const plates = []; for (let r = 0; r < 4; r++) for (let c = 0; c < 3; c++) { const g = new THREE.Group(); const pl = new THREE.Mesh(new THREE.BoxGeometry(3, .1, 1.6), new THREE.MeshStandardMaterial({ color: 0x4a3a2a, roughness: .8 })); g.add(pl); const sp = new THREE.InstancedMesh(new THREE.ConeGeometry(.08, .6, 6), new THREE.MeshStandardMaterial({ color: 0x9aa0a8, metalness: .9 }), 12); for (let i = 0; i < 12; i++) sp.setMatrixAt(i, new THREE.Matrix4().makeTranslation(-1.2 + (i % 4) * .8, .3, -.5 + Math.floor(i / 4) * .5)); g.add(sp); g.position.set(-3.3 + c * 3.3, .05, -9 - r * 1.7); scene.add(g); plates.push({ g, sp, x: g.position.x, z: g.position.z, ph: (r + c) % 2 }); }
  // Fallen: Feuerdüsen (Eisflammen) und rollende Riesenkugel
  const jets = []; for (const [z, ph] of [[31, 0], [28.5, 1.3]]) { const g = new THREE.Group(); for (let i = 0; i < 5; i++) { const f = new THREE.Mesh(new THREE.ConeGeometry(.35, 2.4, 8), new THREE.MeshStandardMaterial({ color: 0x6ad0ff, emissive: 0x2a8aff, emissiveIntensity: 2, transparent: true, opacity: .8 })); f.position.set(-4 + i * 2, 1.2, 0); g.add(f); const n = new THREE.Mesh(new THREE.CylinderGeometry(.2, .25, .15, 8), new THREE.MeshStandardMaterial({ color: 0x333333 })); n.position.set(-4 + i * 2, .07, 0); scene.add(n); n.position.z = z; } g.position.z = z; scene.add(g); jets.push({ g, z, ph }); }
  const ball = new THREE.Mesh(new THREE.DodecahedronGeometry(1.4, 1), new THREE.MeshStandardMaterial({ color: 0xf2f6ff, roughness: .9 })); ball.position.set(0, 1.4, -6); scene.add(ball);
  // Tiefer Kerker: wer getroffen wird, fällt hier hinein und muss den langen Weg zurück
  const KX = 34; const kf = new THREE.Mesh(new THREE.PlaneGeometry(8, D * 2), dark); kf.rotation.x = -Math.PI / 2; kf.position.set(KX, 0, 0); scene.add(kf); for (const s of [-1, 1]) { const w = new THREE.Mesh(new THREE.PlaneGeometry(D * 2, HH), stone); w.position.set(KX + s * 4, HH / 2, 0); w.rotation.y = -s * Math.PI / 2; scene.add(w); colliders.push({ x: KX + s * 4.5, z: 0, hw: .5, hd: D, ry: 0 }); }
  colliders.push(
    { x: KX, z: -D - .5, hw: 4.5, hd: .5, ry: 0 },
    { x: KX, z: D + .5, hw: 4.5, hd: .5, ry: 0 }
  );
  for (let z = -D + 6; z < D; z += 14) {
    const crystal = new THREE.Mesh(new THREE.ConeGeometry(.2, .6, 6), new THREE.MeshBasicMaterial({ color: 0x789cc9 }));
    crystal.rotation.x = Math.PI;
    crystal.position.set(KX + 1, HH - .3, z + 3);
    scene.add(crystal);
  }
  const lad = new THREE.Group(); for (const s of [-.4, .4]) { const r = new THREE.Mesh(new THREE.BoxGeometry(.1, HH, .1), new THREE.MeshStandardMaterial({ color: 0x6a4a2a })); r.position.set(s, HH / 2, 0); lad.add(r); } for (let y = .4; y < HH; y += .5) { const r = new THREE.Mesh(new THREE.BoxGeometry(.8, .07, .07), new THREE.MeshStandardMaterial({ color: 0x6a4a2a })); r.position.y = y; lad.add(r); } lad.position.set(KX, 0, D - 1.2); scene.add(lad);
  spots.push({ pos: new THREE.Vector3(KX, 0, D - 2.2), label: '🪜 Die Leiter hochklettern', act: 'vault_up' });
  // Schatzhalle
  const gold = new THREE.MeshStandardMaterial({ color: 0xe8b830, metalness: .95, roughness: .22, emissive: 0x3a2a00 });
  const piles = [[-3, -33, 1.8], [3, -34, 2], [0, -39, 2.4], [-3.4, -38, 1.4], [3.4, -39, 1.4]];
  const coins = new THREE.InstancedMesh(new THREE.CylinderGeometry(.14, .14, .03, 10), gold, piles.length * 90);
  const matrix = new THREE.Matrix4(), position = new THREE.Vector3(), rotation = new THREE.Quaternion(), unit = new THREE.Vector3(1, 1, 1);
  let k = 0;
  for (const [cx, cz, radius] of piles) {
    for (let i = 0; i < 90; i++) {
      const angle = Math.random() * Math.PI * 2, r = Math.sqrt(Math.random()) * radius;
      position.set(cx + Math.cos(angle) * r, (radius - r) * .55 + .02, cz + Math.sin(angle) * r);
      rotation.setFromEuler(new THREE.Euler(Math.random() * .6, 0, Math.random() * .6));
      coins.setMatrixAt(k++, matrix.compose(position, rotation, unit));
    }
    circles.push({ x: cx, z: cz, r: radius * .7 });
  }
  scene.add(coins);
  for (let i = 0; i < 6; i++) { const gem = new THREE.Mesh(new THREE.OctahedronGeometry(.18), new THREE.MeshStandardMaterial({ color: [0xff2040, 0x20ff80, 0x4080ff][i % 3], emissive: [0x800010, 0x008030, 0x102080][i % 3], emissiveIntensity: 1.5, metalness: .3, roughness: .1 })); gem.position.set(-3 + i * 1.2, .9, -35 - (i % 2) * 2); scene.add(gem); anim.push(t => { gem.rotation.y = t + i; gem.position.y = .9 + Math.sin(t * 2 + i) * .08; }); }
  const chest = new THREE.Group(); const cb = new THREE.Mesh(MD.roundBox(1.6, .9, 1, .08), new THREE.MeshStandardMaterial({ map: MD.T.wood, color: 0x8a5a2a })); cb.position.y = .45; chest.add(cb); const lid = new THREE.Group(); const lm = new THREE.Mesh(MD.roundBox(1.62, .35, 1.02, .08), cb.material); lm.position.set(0, .17, .5); lid.add(lm); lid.position.set(0, .9, -.5); chest.add(lid); for (const s of [-.6, .6]) { const b = new THREE.Mesh(new THREE.BoxGeometry(.12, .95, 1.05), gold); b.position.set(s, .47, 0); chest.add(b); } chest.position.set(0, 0, -36.5); scene.add(chest); colliders.push({ x: 0, z: -36.5, hw: .85, hd: .55, ry: 0 });
  const crown = new THREE.Group(); const cr = new THREE.Mesh(new THREE.CylinderGeometry(.3, .28, .25, 16, 1, true), new THREE.MeshStandardMaterial({ color: 0xffd24a, metalness: 1, roughness: .15, side: THREE.DoubleSide })); crown.add(cr); for (let i = 0; i < 8; i++) { const p = new THREE.Mesh(new THREE.ConeGeometry(.05, .18, 6), cr.material); const a = i / 8 * 6.28; p.position.set(Math.cos(a) * .29, .2, Math.sin(a) * .29); crown.add(p); } crown.position.set(0, 1.1, -36.5); crown.visible = false; scene.add(crown);
  const glow = new THREE.PointLight(0xffd27a, 0, 16, 1.2); glow.position.set(0, 2.5, -36); scene.add(glow); const hall = new THREE.PointLight(0xffc860, 20, 22, 1.3); hall.position.set(0, 4, -34); scene.add(hall);
  spots.push({ pos: new THREE.Vector3(0, 0, -35.2), label: '👑 Die Schatztruhe von König Nordbart öffnen', act: 'vault_chest' });
  const cps = [new THREE.Vector3(0, 0, D - 3), new THREE.Vector3(0, 0, 10), new THREE.Vector3(0, 0, -6.5), new THREE.Vector3(0, 0, -17)];
  return { scene, colliders, circles, W, D, spawn: new THREE.Vector3(0, 0, D - 3), exit: new THREE.Vector3(0, 0, D - .6), station: new THREE.Vector3(0, -99, 0), stationLabel: '', host: new THREE.Vector3(99, 0, 99), anim, spots, vault: { torchLights, cellLight, jets, ball, kx: KX, pend, ice, plates, chest: { lid, crown, glow }, cps, cp: 0 } };
}
// Fallen bewegen und Treffer prüfen. Gibt true zurück, wenn der Spieler getroffen wurde.
export function updateVault(V, t, dt, p) {
  const inCell = p.x > 20;
  if (inCell) {
    V.cellLight.position.set(V.kx, 2.7, p.z);
    V.cellLight.intensity = 5;
  } else {
    V.cellLight.intensity = 0;
  }
  for (const [i, light] of V.torchLights.entries()) {
    const z = THREE.MathUtils.clamp(38 - 8 * Math.round((38 - p.z) / 8) - (i > 1 ? 8 : 0), -34, 38);
    light.position.set(i % 2 ? W - .6 : -W + .6, 2.7, z);
    light.intensity = inCell ? 0 : 8 + Math.sin(t * 13 + z) * 2;
  }
  if (inCell) return null;
  let hit = null;
  for (const P of V.pend) { const a = Math.sin(t * 1.8 + P.ph) * 1.05; P.g.rotation.z = a; const bx = Math.sin(a) * 3.4; if (Math.abs(p.z - P.z) < .5 && Math.abs(p.x - bx) < .9 && p.y < 2) hit = 'Pendel'; }
  for (const I of V.ice) { I.t -= dt; if (I.t < 1.2 && I.t > 0) { I.sh.material.opacity = .5 * (1 - I.t / 1.2); } if (I.t <= 0) { I.m.position.y -= dt * 14; if (I.m.position.y < .6) { if (Math.hypot(p.x - I.m.position.x, p.z - I.m.position.z) < .65) hit = 'Eiszapfen'; I.m.position.y = I.y0; I.t = 1.6 + Math.random() * 2.2; I.sh.material.opacity = 0; } } }
  for (const L of V.plates) { const up = ((t * .8 + L.ph) % 2) < 1; L.sp.position.y = up ? 0 : -.55; if (up && Math.abs(p.x - L.x) < 1.5 && Math.abs(p.z - L.z) < .8 && p.y < .5) hit = 'Stacheln'; }
  for (const J of V.jets || []) { const on = ((t * .7 + J.ph) % 2) < 1; J.g.visible = on; J.g.scale.y = on ? 1 + Math.sin(t * 20) * .15 : .1; if (on && Math.abs(p.z - J.z) < .6 && Math.abs(p.x) < 5 && p.y < 2) hit = 'Eisflammen'; }
  if (V.ball) { const u = (t * .35) % 1; V.ball.position.z = -8 + u * 15; V.ball.rotation.x = -u * 30; if (p.x < 20 && p.distanceTo(V.ball.position.clone().setY(p.y)) < 1.7) hit = 'Riesenkugel'; }
  for (let i = V.cps.length - 1; i >= 0; i--) if (p.z < V.cps[i].z + .5 && i > V.cp) V.cp = i;
  return hit;
}
