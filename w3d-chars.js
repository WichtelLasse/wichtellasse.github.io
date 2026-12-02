// Echte 3D-Figuren mit Skelett-Animationen (Quaternius CC0 + Khronos Fox CC-BY)
import * as THREE from './three.min.js';
import { GLTFLoader } from './pp-GLTFLoader.js';
import * as SU from './pp-SkeletonUtils.js';
import * as MD from './w3d-models.js?v=61';

const A = { man: null, woman: null, anims: null, fox: null };
export let ready = false;
const RIGS = new Set();

export async function load(base = '', onProg) {
  const L = new GLTFLoader(); let n = 0;
  const get = (f) => L.loadAsync(base + f).then(g => { n++; onProg && onProg(n / 4); return g; });
  const [man, woman, anims, fox] = await Promise.all([get('wm-man.glb?v=14'), get('wm-woman.glb?v=14'), get('wm-anims.glb?v=14'), get('wm-fox.glb?v=14')]);
  A.man = man; A.woman = woman; A.fox = fox;
  A.clips = {}; anims.animations.forEach(c => A.clips[c.name] = c);
  A.foxClips = {}; fox.animations.forEach(c => A.foxClips[c.name] = c);
  ready = true;
}

// ---------- Kleidung per Shader (nach Körperzonen in der Grundpose) ----------
function outfitMaterial(src, o, H, X) {
  const m = src.clone();
  m.roughness = .82; m.metalness = 0;
  const u = {
    uTop: { value: new THREE.Color(o.top) }, uPants: { value: new THREE.Color(o.pants) }, uBoot: { value: new THREE.Color(o.boot) },
    uTrim: { value: new THREE.Color(o.trim ?? o.top) }, uBelt: { value: new THREE.Color(o.belt ?? o.top) }, uMit: { value: new THREE.Color(o.mit ?? 0) },
    uOpt: { value: new THREE.Vector4(o.elf ? 1 : 0, o.mit != null ? 1 : 0, o.stripes ? 1 : 0, 0) }, uH: { value: H }, uX: { value: X }, uSkin: { value: new THREE.Color(o.skin ?? 0xffffff).multiply(new THREE.Color(1.3, 1.18, 1.1)) }
  };
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    s.vertexShader = 'varying vec3 vBind;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvBind = position;');
    s.fragmentShader = 'varying vec3 vBind; uniform vec3 uTop,uPants,uBoot,uTrim,uBelt,uMit; uniform vec4 uOpt; uniform float uH,uX; uniform vec3 uSkin;\n' + s.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
    {
      vec3 p = vBind; float y = p.y / uH; float ax = abs(p.x) / uX;
      bool head = y > (uOpt.x > .5 ? .835 : .84);
      bool hand = ax > .76;
      if (!head && !(hand && uOpt.y < .5)) {
        vec3 c = uTop;
        if (hand) c = uMit;
        else if (y < (uOpt.x > .5 ? .085 : .04)) c = uBoot;
        else if (y < (uOpt.x > .5 ? .44 : .5) && ax < .27) c = uPants;
        if (uOpt.x > .5 && !hand) {
          if (abs(y - .445) < .018 && ax < .2) c = uTrim;           // Fellsaum
          if (abs(y - .565) < .015 && ax < .2) c = (abs(p.x) < .035 && p.z > 0.) ? vec3(.85,.65,.16) : uBelt; // Gurt + Schnalle
          if (y > .805 && ax < .2) c = uTrim;                        // Kragen
          if (ax > .70 && ax < .76) c = uTrim;                       // Ärmelbund
          if (y > .085 && y < .1) c = uTrim * .9;                    // Stiefelrand
        }
        if (uOpt.z > .5 && c != uBoot && !hand) c *= .82 + .18 * step(.5, fract(p.y * 18.));  // Pyjama-Streifen
        float knit = .9 + .1 * abs(sin(p.x * 700.) * sin(p.y * 700. + p.z * 300.));
        diffuseColor.rgb = c * knit;
      } else diffuseColor.rgb *= uSkin;
    }`);
  };
  m.customProgramCacheKey = () => 'outfit2';
  return m;
}

function rig(src, clips, scale) {
  const model = SU.clone(src.scene);
  model.scale.setScalar(scale);
  const mixer = new THREE.AnimationMixer(model);
  const r = { mixer, clips, actions: {}, cur: null, model, last: new THREE.Vector3(), spd: 0, auto: true };
  model.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; o.frustumCulled = false; } });
  return r;
}
export function play(r, name, fade = .2, ts = 1, once = false) {
  const clip = r.clips[name]; if (!clip) return;
  let a = r.actions[name]; if (!a) { a = r.actions[name] = r.mixer.clipAction(clip); }
  a.timeScale = ts;
  if (r.cur === name) return a;
  if (once) { a.setLoop(THREE.LoopOnce, 1); a.clampWhenFinished = true; } else a.setLoop(THREE.LoopRepeat, Infinity);
  a.reset().play();
  const prev = r.cur && r.actions[r.cur]; if (prev) a.crossFadeFrom(prev, fade, false);
  r.cur = name; return a;
}
function bone(model, name) { let b = null; model.traverse(o => { if (!b && o.isBone && o.name === name) b = o; }); return b; }
// Objekt an Knochen hängen, so dass es in der Grundpose an Weltposition wp mit Welt-Ausrichtung steht
function attach(model, b, obj, wp) {
  model.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(b.matrixWorld).invert();
  const m = new THREE.Matrix4().compose(wp, new THREE.Quaternion(), new THREE.Vector3(1, 1, 1));
  m.premultiply(inv); m.decompose(obj.position, obj.quaternion, obj.scale);
  b.add(obj);
}

// wie attach, behält aber Drehung und Grösse des Objekts (für Kostüm-Teile)
function attachKeep(model, b, obj, wp) { model.updateMatrixWorld(true); const inv = new THREE.Matrix4().copy(b.matrixWorld).invert(); const m = new THREE.Matrix4().compose(wp, obj.quaternion.clone(), obj.scale.clone()); m.premultiply(inv); m.decompose(obj.position, obj.quaternion, obj.scale); b.add(obj); }
const COAT = { coatRed: 0xa8161c, coatGreen: 0x2a6a3e, coatBlue: 0x2c4c8c };
// ---------- Wichtel ----------
// Lustige Kostüme aus dem Kleiderladen
export const COSTUMES = [
  ['klaus', 'Samichlaus', 80, 0xb01018, 0xb01018, 0xc4161c], ['apfel', 'Apfel-Mütze', 25, null, null, 'none'], ['rentier', 'Rentier-Geweih', 30, 0x7a5232, null, 0x7a5232],
  ['eisbaer', 'Eisbär-Anzug', 60, 0xf4f4f0, 0xf4f4f0, 'none'], ['pinguin', 'Pinguin-Kostüm', 60, 0x16161a, 0x16161a, 'none'], ['pizza', 'Pizza-Mütze', 30, null, null, 'none'],
  ['banane', 'Bananen-Anzug', 50, 0xf2d21a, 0xf2d21a, 'none'], ['dino', 'Dino-Kostüm', 70, 0x3a9a3a, 0x3a9a3a, 'none'], ['astronaut', 'Astronaut', 120, 0xeeeeee, 0xdddddd, 'none'], ['koenig', 'Königsmantel von Nordbart', 0, 0x8a1a2a, 0x2a1a3a, 'none'],
  ['ritter', 'Ritter-Rüstung', 100, 0x9aa0a8, 0x7a8088, 'none'], ['pirat', 'Pirat', 60, 0x2a1a14, 0x5a3a24, 'none'], ['koch', 'Koch', 40, 0xf4f4f0, 0x2a2a2a, 'none'],
  ['detektiv', 'Detektiv wie Lasse', 50, 0x7a5a3a, 0x4a3a2a, 'none'], ['held', 'Superheld mit Umhang', 90, 0x2a4ad8, 0xc4161c, 0x2a4ad8], ['ninja', 'Ninja', 70, 0x111114, 0x111114, 'none'],
  ['clown', 'Clown', 45, 0xe83a8a, 0x2a8ad8, 0xf2d21a], ['kaese', 'Käse-Anzug', 55, 0xf2c84a, 0xf2c84a, 'none'], ['pyjama', 'Pyjama mit Bommel', 35, 0x9ac8f0, 0x9ac8f0, 0x9ac8f0], ['glitzer', 'Glitzer-Anzug', 150, 0xd8b030, 0xd8b030, 0xd8b030]];
function addCostume(r, head, hat, H, S, id) {
  const M = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: .8, ...o }), on = (obj, p, b = head) => { obj.scale.multiplyScalar(S); attachKeep(r.model, b, obj, p); obj.traverse(m => { if (m.isMesh) m.castShadow = true; }); return obj; };
  const top = new THREE.Vector3(0, (H - .02) * S, 0), sp = bone(r.model, 'spine_03'), pel = bone(r.model, 'pelvis');
  if (id === 'klaus') { const b = new THREE.Mesh(new THREE.SphereGeometry(.1, 16, 12), M(0xffffff, { roughness: 1 })); b.scale.set(1.2, 1.7, .8); on(b, new THREE.Vector3(0, (H - .26) * S, .1 * S)); }
  if (id === 'apfel') { const a = new THREE.Mesh(new THREE.SphereGeometry(.13, 18, 14), M(0xd8202a, { roughness: .4 })); a.scale.y = .85; on(a, new THREE.Vector3(0, (H + .03) * S, 0)); const st = new THREE.Mesh(new THREE.CylinderGeometry(.008, .01, .06, 6), M(0x5a3a1a)); on(st, new THREE.Vector3(0, (H + .16) * S, 0)); const lf = new THREE.Mesh(new THREE.SphereGeometry(.035, 8, 6), M(0x3a9a3a)); lf.scale.set(1.6, .3, .8); on(lf, new THREE.Vector3(.04 * S, (H + .17) * S, 0)); }
  if (id === 'rentier') { for (const s of [-1, 1]) { const g = new THREE.Group(), am = M(0x8a6a3a); const m1 = new THREE.Mesh(new THREE.CylinderGeometry(.008, .012, .2, 6), am); m1.position.y = .1; g.add(m1); for (const [y, a] of [[.1, .9], [.16, -.8]]) { const br = new THREE.Mesh(new THREE.CylinderGeometry(.006, .008, .09, 6), am); br.position.set(Math.sin(a) * .04, y + .03, 0); br.rotation.z = -a; g.add(br); } g.rotation.z = -s * .4; on(g, new THREE.Vector3(s * .07 * S, (H + .02) * S, 0)); } const n = new THREE.Mesh(new THREE.SphereGeometry(.025, 10, 8), M(0xff2020, { emissive: 0xff0000, emissiveIntensity: .6 })); on(n, new THREE.Vector3(0, (H - .15) * S, .12 * S)); }
  if (id === 'eisbaer' || id === 'pinguin' || id === 'dino' || id === 'kaese' || id === 'banane') { const hood = new THREE.Mesh(new THREE.SphereGeometry(.15, 16, 12, 0, Math.PI * 2, 0, Math.PI * .66), M(id === 'eisbaer' ? 0xf4f4f0 : id === 'pinguin' ? 0x16161a : id === 'dino' ? 0x3a9a3a : id === 'kaese' ? 0xf2c84a : 0xf2d21a, { roughness: 1 })); on(hood, new THREE.Vector3(0, (H - .07) * S, -.01 * S)); }
  if (id === 'eisbaer') for (const s of [-1, 1]) { const e = new THREE.Mesh(new THREE.SphereGeometry(.04, 10, 8), M(0xf4f4f0)); on(e, new THREE.Vector3(s * .1 * S, (H + .03) * S, 0)); }
  if (id === 'pinguin') { const bk = new THREE.Mesh(new THREE.ConeGeometry(.03, .08, 8), M(0xf0a020)); bk.rotation.x = Math.PI / 2; on(bk, new THREE.Vector3(0, (H - .02) * S, .13 * S)); if (sp) { const bel = new THREE.Mesh(new THREE.SphereGeometry(.12, 14, 10), M(0xffffff)); bel.scale.set(1, 1.4, .4); on(bel, new THREE.Vector3(0, H * .72 * S, .1 * S), sp); } }
  if (id === 'dino' && sp) { for (let i = 0; i < 5; i++) { const c = new THREE.Mesh(new THREE.ConeGeometry(.05, .14, 6), M(0xf0a020)); c.rotation.x = -.9; on(c, new THREE.Vector3(0, (H - .05 - i * .12) * S, (-.15 - i * .015) * S), i < 1 ? head : sp); } if (pel) { const tl = new THREE.Mesh(new THREE.ConeGeometry(.1, .55, 10), M(0x3a9a3a)); tl.rotation.x = -Math.PI / 2 - .35; on(tl, new THREE.Vector3(0, H * .47 * S, -.36 * S), pel); } }
  if (id === 'kaese' && sp) for (let i = 0; i < 5; i++) { const h = new THREE.Mesh(new THREE.CircleGeometry(.03 + (i % 2) * .015, 10), M(0xc89a2a)); on(h, new THREE.Vector3(((i % 3) - 1) * .07 * S, (H * .62 + (i % 2) * .1) * S, .135 * S), sp); }
  if (id === 'banane') { const tip = new THREE.Mesh(MD.bentCone(.05, .2, .08), M(0x5a4a1a)); on(tip, new THREE.Vector3(0, (H + .04) * S, 0)); }
  if (id === 'pizza') { const sh = new THREE.Shape(); sh.moveTo(-.14, 0); sh.lineTo(.14, 0); sh.lineTo(0, .3); sh.closePath(); const sl = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: .025, bevelEnabled: false }), M(0xf2c04a)); for (const [x, y] of [[-.05, .06], [.05, .07], [0, .15]]) { const pp = new THREE.Mesh(new THREE.CylinderGeometry(.025, .025, .01, 10), M(0xb02a1a)); pp.rotation.x = Math.PI / 2; pp.position.set(x, y, .028); sl.add(pp); } const cr = new THREE.Mesh(new THREE.CylinderGeometry(.02, .02, .3, 8), M(0xc8803a)); cr.rotation.z = Math.PI / 2; cr.position.y = .0; sl.add(cr); sl.rotation.x = -.3; on(sl, new THREE.Vector3(0, (H + .01) * S, -.02 * S)); }
  if (id === 'astronaut') { const hl = new THREE.Mesh(new THREE.SphereGeometry(.2, 20, 16), M(0xcfeaff, { transparent: true, opacity: .42, roughness: .05, metalness: .5, depthWrite: false })); on(hl, new THREE.Vector3(0, (H - .13) * S, .01 * S)); if (sp) { const bp = new THREE.Mesh(MD.roundBox(.24, .3, .12, .03), M(0xdddddd)); on(bp, new THREE.Vector3(0, H * .7 * S, -.16 * S), sp); } }
  if (id === 'ritter') { const hm = new THREE.Mesh(new THREE.CylinderGeometry(.14, .14, .24, 18, 1, true), M(0xb8c0c8, { metalness: .9, roughness: .3, side: THREE.DoubleSide })); on(hm, new THREE.Vector3(0, (H - .1) * S, 0)); const tp = new THREE.Mesh(new THREE.SphereGeometry(.14, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), M(0xb8c0c8, { metalness: .9, roughness: .3 })); on(tp, new THREE.Vector3(0, (H + .02) * S, 0)); const pl = new THREE.Mesh(new THREE.SphereGeometry(.03, 8, 6), M(0xc4161c)); on(pl, new THREE.Vector3(0, (H + .17) * S, 0)); }
  if (id === 'pirat') { const ph = new THREE.Mesh(new THREE.CylinderGeometry(.2, .2, .07, 3), M(0x111111)); on(ph, new THREE.Vector3(0, (H + .03) * S, 0)); const sk = new THREE.Mesh(new THREE.CircleGeometry(.03, 10), M(0xffffff)); on(sk, new THREE.Vector3(0, (H + .04) * S, .12 * S)); const pt = new THREE.Mesh(new THREE.CircleGeometry(.03, 10), M(0x111111)); on(pt, new THREE.Vector3(.04 * S, (H - .12) * S, .125 * S)); }
  if (id === 'koch') { const c1 = new THREE.Mesh(new THREE.CylinderGeometry(.11, .1, .14, 16), M(0xffffff, { roughness: 1 })); on(c1, new THREE.Vector3(0, (H + .04) * S, 0)); const c2 = new THREE.Mesh(new THREE.SphereGeometry(.15, 16, 10), M(0xffffff, { roughness: 1 })); c2.scale.y = .7; on(c2, new THREE.Vector3(0, (H + .15) * S, 0)); }
  if (id === 'detektiv') { const cp = new THREE.Mesh(new THREE.SphereGeometry(.13, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), M(0x8a6a4a)); on(cp, new THREE.Vector3(0, (H - .03) * S, 0)); for (const z of [-1, 1]) { const br = new THREE.Mesh(new THREE.SphereGeometry(.07, 10, 6), M(0x8a6a4a)); br.scale.set(1, .2, 1); on(br, new THREE.Vector3(0, (H - .03) * S, z * .12 * S)); } }
  if (id === 'held') { const mk = new THREE.Mesh(new THREE.CylinderGeometry(.128, .128, .05, 18, 1, true), M(0x111111, { side: THREE.DoubleSide })); on(mk, new THREE.Vector3(0, (H - .11) * S, 0)); if (sp) { const cp2 = new THREE.Mesh(new THREE.PlaneGeometry(.38, .6, 1, 4), M(0xc4161c, { side: THREE.DoubleSide })); cp2.rotation.x = .12; on(cp2, new THREE.Vector3(0, H * .55 * S, -.16 * S), sp); } }
  if (id === 'ninja') { const bd = new THREE.Mesh(new THREE.SphereGeometry(.135, 16, 12), M(0x111114)); on(bd, new THREE.Vector3(0, (H - .1) * S, -.005 * S)); const slit = new THREE.Mesh(new THREE.PlaneGeometry(.14, .035), M(0xd8a080)); on(slit, new THREE.Vector3(0, (H - .11) * S, .136 * S)); const bnd = new THREE.Mesh(new THREE.TorusGeometry(.137, .01, 6, 24), M(0xc4161c)); bnd.rotation.x = Math.PI / 2; on(bnd, new THREE.Vector3(0, (H - .05) * S, 0)); }
  if (id === 'koenig') { const gm = M(0xffd24a, { metalness: 1, roughness: .15, side: THREE.DoubleSide }); const cr = new THREE.Mesh(new THREE.CylinderGeometry(.13, .12, .11, 16, 1, true), gm); on(cr, new THREE.Vector3(0, (H + .01) * S, 0)); for (let i = 0; i < 8; i++) { const p = new THREE.Mesh(new THREE.ConeGeometry(.025, .08, 6), gm); const a = i / 8 * 6.28; on(p, new THREE.Vector3(Math.cos(a) * .125 * S, (H + .09) * S, Math.sin(a) * .125 * S)); } if (sp) { const cape = new THREE.Mesh(new THREE.PlaneGeometry(.5, .8), M(0xa8141a, { side: THREE.DoubleSide })); on(cape, new THREE.Vector3(0, H * .55 * S, -.13 * S), sp); } }
  if (id === 'clown') { const n = new THREE.Mesh(new THREE.SphereGeometry(.035, 12, 10), M(0xff1010, { roughness: .3 })); on(n, new THREE.Vector3(0, (H - .14) * S, .13 * S)); }
  if (id === 'glitzer') r.model.traverse(m => { if (m.isMesh && m.material && m.material.color && !m.material.map) { m.material = m.material.clone(); m.material.metalness = .8; m.material.roughness = .25; } });
}
export function makeWichtel(o = {}) {
  o = Object.assign({}, o, { female: false }); // alle Wichtel sind Männer
  const CO = o.costume && COSTUMES.find(c => c[0] === o.costume); if (CO) { if (CO[3] != null) o.coat = CO[3]; if (CO[4] != null) o.pants = CO[4]; if (typeof CO[5] === 'number') o.hat = CO[5]; if (CO[0] === 'klaus') o.beard = false; }
  const src = o.female ? A.woman : A.man, S = .74;
  const r = rig(src, A.clips, S);
  const H = o.female ? 1.767 : 1.81, X = o.female ? .834 : .929;
  const top = COAT[o.coat] ?? (typeof o.coat === 'number' ? o.coat : 0xa8161c);
  r.model.traverse(m => {
    if (m.isMesh && /Superhero/i.test(m.material.name)) m.material = outfitMaterial(m.material, { elf: 1, top, pants: o.pants || 0x3a3f4f, boot: 0x2b1a10, trim: 0xf4f1ea, belt: 0x1d1410, mit: o.mitten || 0x2f6b3e }, H, X);
  });
  const head = bone(r.model, 'Head');
  // grösserer Kopf = Wichtel-Proportionen
  head.scale.setScalar(1.42);
  r.model.scale.set(S * 1.12, S, S * 1.12);
  const fur = new THREE.MeshStandardMaterial({ color: 0xf6f3ee, roughness: 1 });
  const hatMat = new THREE.MeshStandardMaterial({ color: o.hat ?? 0xc4161c, roughness: .9, map: o.stripes && MD.T.knit ? MD.T.knit : null });
  const hat = new THREE.Group();
  const cone = new THREE.Mesh(MD.bentCone(.118, .36, -.16), hatMat); cone.castShadow = true; hat.add(cone);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(.115, .028, 10, 28), fur); rim.rotation.x = Math.PI / 2; rim.position.y = .01; hat.add(rim);
  const pom = new THREE.Mesh(new THREE.SphereGeometry(.035, 12, 10), fur); pom.position.set(-.16, .32, 0); hat.add(pom);
  hat.rotation.x = -.12;
  attach(r.model, head, hat, new THREE.Vector3(0, (H - .035) * S, -.015 * S));
  hat.scale.setScalar(S); hat.userData.cone = cone;
  if (o.beard) {
    const bd = new THREE.Mesh(new THREE.SphereGeometry(.075, 16, 12), fur); bd.scale.set(1.05, 1.35, .7);
    attach(r.model, head, bd, new THREE.Vector3(0, (H - .225) * S, .07 * S)); bd.scale.multiplyScalar(S);
    const mo = new THREE.Mesh(new THREE.CapsuleGeometry(.018, .06, 4, 8), fur); mo.rotation.z = Math.PI / 2;
    attach(r.model, head, mo, new THREE.Vector3(0, (H - .175) * S, .1 * S)); mo.scale.multiplyScalar(S); mo.rotation.z = Math.PI / 2;
  }
  // Wichtel-Kittel: ausgestellter Rock mit Fellsaum an der Hüfte
  const pel = bone(r.model, 'pelvis');
  if (pel) {
    const kit = new THREE.Group();
    const coatM = new THREE.MeshStandardMaterial({ color: top, roughness: .9 });
    const sk = new THREE.Mesh(new THREE.CylinderGeometry(.16, .2, .15, 22, 1, true), coatM); sk.position.y = -.075; sk.material.side = THREE.DoubleSide; kit.add(sk);
    const hem = new THREE.Mesh(new THREE.TorusGeometry(.2, .02, 8, 26), fur); hem.rotation.x = Math.PI / 2; hem.position.y = -.15; kit.add(hem);
    kit.scale.set(o.female ? .95 : 1, 1, .82);
    attach(r.model, pel, kit, new THREE.Vector3(0, (H * .575) * S, 0)); kit.scale.multiplyScalar(1);
    kit.traverse(m => m.castShadow = true);
  }
  // Stiefel mit Spitze
  const bootM = new THREE.MeshStandardMaterial({ color: 0x3a2214, roughness: .5 });
  for (const sd of ['l', 'r']) { const fb = bone(r.model, 'foot_' + sd); if (!fb) continue; r.model.updateMatrixWorld(true); const fp = new THREE.Vector3().setFromMatrixPosition(fb.matrixWorld);
    const bt = new THREE.Group(); const b1 = new THREE.Mesh(MD.roundBox(.12, .11, .25, .045), bootM); b1.position.z = .05; bt.add(b1); const tip = new THREE.Mesh(new THREE.ConeGeometry(.04, .12, 10), bootM); tip.rotation.x = Math.PI / 2 + .5; tip.position.set(0, .04, .2); bt.add(tip); bt.traverse(m => m.castShadow = true);
    attach(r.model, fb, bt, new THREE.Vector3(fp.x, .055 * S, fp.z + .02 * S)); bt.scale.multiplyScalar(S); }
  // spitze Ohren
  const skin = new THREE.MeshStandardMaterial({ color: 0xe9b392, roughness: .6 });
  for (const s of [-1, 1]) { const e = new THREE.Mesh(new THREE.ConeGeometry(.022, .07, 8), skin); attach(r.model, head, e, new THREE.Vector3(s * .085 * S, (H - .12) * S, -.005 * S)); e.scale.multiplyScalar(S); e.rotateZ(-s * 1.1); }
  const face = null; // Gesicht bleibt einfach (ohne Mimik)
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body); body.add(r.model);
  play(r, 'Idle_Loop', 0);
  r.mixer.setTime(Math.random() * 3);
  const dummy = () => new THREE.Object3D();
  if (CO) { if (CO[5] === 'none') hat.visible = false; try { addCostume(r, head, hat, H, S, CO[0]); } catch (e) { console.warn(e); } }
  root.userData = { rig: r, body, head, hat, face, legs: [dummy(), dummy()], arms: [dummy(), dummy()], t: 0 };
  root.userData.rig.root = root; RIGS.add(r);
  return root;
}

// Schnee bleibt auf Mütze und Schultern liegen (k = 0 … 1)
export function setSnow(w, k) { const u = w.userData; if (!u || !u.rig) return; if (!u.snow) { if (k < .02) return; const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1 }), r = u.rig.model, sp = bone(r, 'spine_03'); const parts = []; const cap = new THREE.Mesh(new THREE.SphereGeometry(.12, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2), m); cap.position.set(0, .02, 0); cap.scale.set(1, .35, 1); u.hat.add(cap); parts.push(cap);
  if (sp) { r.updateMatrixWorld(true); const p = new THREE.Vector3().setFromMatrixPosition(sp.matrixWorld); for (const s of [-1, 1]) { const sh = new THREE.Mesh(new THREE.SphereGeometry(.07, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), m); attach(r, sp, sh, new THREE.Vector3(p.x + s * .13 * r.scale.x, p.y + .17 * r.scale.y, p.z)); sh.scale.set(1.3, .35, 1); parts.push(sh); } }
  u.snow = parts.map(p => ({ p, s: p.scale.clone() })); }
  for (const { p, s } of u.snow) { p.visible = k > .03; p.scale.set(s.x * (.6 + k * .4), s.y * k, s.z * (.6 + k * .4)); } }
export function animateWichtel(w, dt, speed, st = {}) {
  const u = w.userData, r = u.rig;
  let clip = 'Idle_Loop', ts = 1, once = false;
  if (st.throwT > 0) { clip = 'Spell_Simple_Shoot'; once = true; ts = 1.6; }
  else if (st.ride) clip = 'Sitting_Idle_Loop';
  else if (st.air) {
    if (st.glide) clip = 'Swim_Fwd_Loop';
    else if (st.vy > 1.5) { clip = 'Jump_Start'; once = true; ts = 1.4; }
    else clip = 'Jump_Loop';
  }
  else if (st.land > .45) { clip = 'Jump_Land'; once = true; ts = 1.5; }
  else if (st.cheer > 0) clip = 'Dance_Loop';
  else if (st.talk) clip = 'Idle_Talking_Loop';
  else if (st.work) clip = st.work;
  else if (st.sneak) { clip = speed > .25 ? 'Crouch_Fwd_Loop' : 'Crouch_Idle_Loop'; ts = speed > .25 ? Math.max(.6, Math.min(1.6, speed / 2.2)) : 1; }
  else if (speed > .25) {
    if (speed < 3.4) { clip = 'Walk_Loop'; ts = Math.max(.7, speed / 1.9); }
    else if (speed < 7) { clip = 'Jog_Fwd_Loop'; ts = Math.max(.8, speed / 4.4); }
    else { clip = 'Sprint_Loop'; ts = Math.min(1.5, speed / 7.5); }
  }
  play(r, clip, st.air || st.land ? .1 : .22, ts, once);
  if (u.face) { const f = u.face; f.blink -= dt; if (f.blink <= 0) { f.bt = .14; f.blink = 2 + Math.random() * 4.5; } f.bt = Math.max(0, f.bt - dt); const k = f.bt > 0 ? Math.sin((1 - f.bt / .14) * Math.PI) : (st.sleep ? 1 : 0);
    for (const l of f.lids) { l.visible = k > .02; l.scale.y = l.userData.s0.y * Math.max(.02, k); }
    f.mt += dt; const s0 = f.mo.userData.s0, open = st.talk ? .25 + Math.abs(Math.sin(f.mt * 11) * Math.sin(f.mt * 4.3)) * .9 : st.cheer > 0 ? .75 : st.hurt ? .6 : .18, wide = st.cheer > 0 ? 1.35 : 1;
    f.mo.scale.y += (s0.y * open - f.mo.scale.y) * Math.min(1, dt * 18); f.mo.scale.x += (s0.x * wide - f.mo.scale.x) * Math.min(1, dt * 10); f.mo.scale.z = s0.z * .35; }
  // Saltos und Lande-Stauchung bleiben prozedural
  const L = (a, b, k) => a + (b - a) * Math.min(1, dt * k);
  if (st.flip > 0) { const th = (1 - st.flip) * Math.PI * 2; u.body.rotation.x = th; u.body.position.set(0, .6 - .6 * Math.cos(th), -.6 * Math.sin(th)); }
  else { u.body.rotation.x = L(u.body.rotation.x, 0, 10); u.body.position.set(0, st.ride ? .95 : 0, st.ride ? -.1 : 0); }
  const sq = st.land || 0; u.body.scale.set(1 + sq * .1, 1 - sq * .15, 1 + sq * .1);
  r.ticked = true;
}

// ---------- Menschen (Eltern im Pyjama) ----------
// Zufällige, unterschiedliche Menschen (Alter, Grösse, Haut, Haare, Kleider, Zubehör)
export function randomPerson(seed) {
  const R = k => { const x = Math.sin((seed + 1) * 12.9898 + k * 78.233) * 43758.5453; return x - Math.floor(x); }, pick = (a, k) => a[Math.floor(R(k) * a.length)];
  const age = R(1) < .18 ? 'kind' : R(2) < .2 ? 'alt' : 'erw', fem = R(3) < .5;
  const skin = pick([0xffe0cc, 0xf2c8a8, 0xe0b090, 0xc08a64, 0x9a6a48, 0x6a4430, 0xf8d8c0], 4);
  const hairC = age === 'alt' ? pick([0xd8d8d8, 0xb8b8b8, 0xf0f0f0], 5) : pick([0x2a1a10, 0x4a2e1a, 0x8a5a2a, 0xd8b070, 0x1a1a1a, 0xa83a1a, 0x6a4a3a], 5);
  const coat = pick([0x1e2a44, 0x7a1e22, 0x2e4a2e, 0x4a3a2a, 0x2a2a2e, 0xc8a050, 0x8a8e94, 0x5a2a5a, 0xd86a2a, 0x2a6aa8, 0xe8e0d0], 6);
  const pants = pick([0x26344e, 0x2e2e32, 0x4a3e30, 0x3a4a5a, 0x1a1a1a, 0x6a5a48], 7);
  return { fem, hair: fem ? 1 : 0, age, skin, hairC, hairStyle: fem ? pick(['long', 'bun', 'bob', 'pony'], 8) : pick(['short', 'short', 'bald', 'curly', 'cap'], 8), pj: coat, pants, beanie: R(9) < .35, scarf: R(10) < .45, scarfC: pick([0xc4161c, 0xe8e0d0, 0x2a6a3a, 0xd8a62a, 0x2a4a8a], 11), glasses: R(12) < .25, bag: R(13) < .3, beard: !fem && age !== 'kind' && R(14) < .3, h: age === 'kind' ? .55 + R(15) * .15 : age === 'alt' ? .9 + R(15) * .08 : .92 + R(15) * .16, wide: .9 + R(16) * .25, gait: age === 'alt' ? 'Walk_Formal_Loop' : 'Walk_Loop', street: true };
}
function decorate(r, g, head, o, H, S) {
  const hm = new THREE.MeshStandardMaterial({ color: o.hairC ?? 0x3a2414, roughness: .85 });
  // Frisur
  const st = o.hairStyle || 'short';
  if (st === 'long' || st === 'pony' || st === 'bob') { const back = new THREE.Mesh(new THREE.CapsuleGeometry(.085, st === 'long' ? .22 : st === 'bob' ? .08 : .14, 6, 12), hm); attach(r.model, head, back, new THREE.Vector3(0, (H - (st === 'long' ? .24 : .17)) * S, -.06 * S)); back.scale.multiplyScalar(S); back.scale.z *= .55; }
  if (st === 'bun') { const b = new THREE.Mesh(new THREE.SphereGeometry(.05, 12, 10), hm); attach(r.model, head, b, new THREE.Vector3(0, (H - .01) * S, -.07 * S)); b.scale.multiplyScalar(S); }
  if (st === 'curly') { for (let i = 0; i < 7; i++) { const c = new THREE.Mesh(new THREE.SphereGeometry(.04, 8, 6), hm); const a = i / 7 * Math.PI * 2; attach(r.model, head, c, new THREE.Vector3(Math.cos(a) * .07 * S, (H - .05) * S, (Math.sin(a) * .06 - .01) * S)); c.scale.multiplyScalar(S); } }
  // Mütze oder Kappe
  if (o.beanie || st === 'cap') { const bm = new THREE.MeshStandardMaterial({ color: o.scarfC ?? 0xc4161c, roughness: 1 }); const be = new THREE.Mesh(new THREE.SphereGeometry(.118, 16, 10, 0, Math.PI * 2, 0, Math.PI * .5), bm); attach(r.model, head, be, new THREE.Vector3(0, (H - .085) * S, -.01 * S)); be.scale.multiplyScalar(S); if (st !== 'cap') { const pp = new THREE.Mesh(new THREE.SphereGeometry(.035, 8, 6), bm); attach(r.model, head, pp, new THREE.Vector3(0, (H + .03) * S, -.01 * S)); pp.scale.multiplyScalar(S); } else { const vz = new THREE.Mesh(new THREE.CylinderGeometry(.09, .09, .01, 16, 1, false, -Math.PI / 2, Math.PI), bm); attach(r.model, head, vz, new THREE.Vector3(0, (H - .085) * S, .06 * S)); vz.scale.multiplyScalar(S); } }
  else if (st !== 'bald') { const cap = new THREE.Mesh(new THREE.SphereGeometry(.112, 18, 12, 0, Math.PI * 2, 0, Math.PI * .55), hm); attach(r.model, head, cap, new THREE.Vector3(0, (H - .1) * S, -.012 * S)); cap.scale.multiplyScalar(S); }
  // Schal
  if (o.scarf) { const nb = bone(r.model, 'neck_01') || head; const sc = new THREE.Mesh(new THREE.TorusGeometry(.07, .03, 8, 16), new THREE.MeshStandardMaterial({ color: o.scarfC, roughness: 1 })); attach(r.model, nb, sc, new THREE.Vector3(0, (H * .835) * S, .005 * S)); sc.scale.multiplyScalar(S); sc.rotation.x = Math.PI / 2; }
  // Brille
  if (o.glasses) { const gm = new THREE.MeshStandardMaterial({ color: 0x1a1a1a, metalness: .5 }); for (const sx of [-1, 1]) { const ring = new THREE.Mesh(new THREE.TorusGeometry(.022, .005, 6, 14), gm); attach(r.model, head, ring, new THREE.Vector3(sx * .034 * S, (H - .105) * S, .1 * S)); ring.scale.multiplyScalar(S); } }
  // Bart
  if (o.beard) { const bd = new THREE.Mesh(new THREE.SphereGeometry(.06, 12, 8), hm); bd.scale.set(1, 1.2, .55); attach(r.model, head, bd, new THREE.Vector3(0, (H - .225) * S, .055 * S)); bd.scale.multiplyScalar(S); }
  // Winterjacke: echtes Volumen über dem Oberkörper
  { const sp = bone(r.model, 'spine_02'), jm = new THREE.MeshStandardMaterial({ color: o.pj ?? 0x2a3a5a, roughness: .85 });
    if (sp) { const j = new THREE.Mesh(new THREE.CapsuleGeometry(.19, .28, 6, 14), jm); attach(r.model, sp, j, new THREE.Vector3(0, H * .66 * S, -.005 * S)); j.scale.multiplyScalar(S); j.scale.x *= o.fem ? 1.0 : 1.15; j.scale.z *= .82;
      const hem = new THREE.Mesh(new THREE.CylinderGeometry(.19, .2, .16, 16, 1, true), jm); hem.material.side = THREE.DoubleSide; const pv = bone(r.model, 'pelvis'); if (pv) { attach(r.model, pv, hem, new THREE.Vector3(0, H * .52 * S, 0)); hem.scale.multiplyScalar(S); hem.scale.x *= o.fem ? 1 : 1.1; hem.scale.z *= .82; }
      const col = new THREE.Mesh(new THREE.TorusGeometry(.075, .028, 8, 16), jm); const nb = bone(r.model, 'neck_01'); if (nb) { attach(r.model, nb, col, new THREE.Vector3(0, H * .82 * S, 0)); col.scale.multiplyScalar(S); col.rotation.x = Math.PI / 2; } } }
  // Rucksack / Tasche
  if (o.bag) { const sp = bone(r.model, 'spine_03') || bone(r.model, 'spine_02'); if (sp) { const bg = new THREE.Mesh(new THREE.BoxGeometry(.28, .36, .14), new THREE.MeshStandardMaterial({ color: o.scarfC ?? 0x2a4a8a, roughness: .8 })); attach(r.model, sp, bg, new THREE.Vector3(0, (H * .7) * S, -.2 * S)); bg.scale.multiplyScalar(S); } }
  // erst jetzt Grösse/Statur anpassen (Zubehör wächst mit)
  r.model.scale.set(S * (o.wide || 1) * (o.h || 1), S * (o.h || 1), S * (o.h || 1) * ((o.wide || 1) * .5 + .5));
  if (o.age === 'kind') head.scale.setScalar(1.18);
}
export function makeHuman(o = {}) {
  const fem = o.hair === 1;
  const src = fem ? A.woman : A.man, S = 6.3, H = fem ? 1.767 : 1.81, X = fem ? .834 : .929;
  const r = rig(src, A.clips, S);
  r.model.traverse(m => { if (m.isMesh && /Superhero/i.test(m.material.name)) m.material = outfitMaterial(m.material, o.street ? { top: o.pj, pants: o.pants ?? [0x2a3a5a, 0x3a3a3a, 0x5a4a3a][(o.hair || 0) % 3], boot: 0x1a1a1a, skin: o.skin } : { top: o.pj || 0x5a7ab8, pants: o.pj || 0x5a7ab8, boot: 0x8a2a2a, stripes: 1 }, H, X); });
  const g = new THREE.Group(); g.add(r.model);
  // Haare
  const head = bone(r.model, 'Head');
  if (!o.street) { const hair = new THREE.Mesh(new THREE.SphereGeometry(.112, 20, 14, 0, Math.PI * 2, 0, Math.PI * .55), new THREE.MeshStandardMaterial({ color: [0x3a2414, 0xc89a5a, 0xc8c8c8][o.hair || 0], roughness: .9 }));
  attach(r.model, head, hair, new THREE.Vector3(0, (H - .1) * S, -.01 * S)); hair.scale.multiplyScalar(S); hair.rotateX(-.25); }
  if (o.street) { decorate(r, g, head, o, H, S); play(r, o.gait || 'Walk_Loop', 0); g.userData = { rig: r, legs: [], arms: [new THREE.Object3D(), new THREE.Object3D()], t: 0, gait: o.gait }; r.root = g; RIGS.add(r); return g; }
  // Taschenlampe mit Lichtkegel (am Körper, nicht an der Hand -> ruhiger)
  const lamp = new THREE.Mesh(new THREE.CylinderGeometry(.25, .3, 1, 10), new THREE.MeshStandardMaterial({ color: 0x2a2a2a, metalness: .6, roughness: .4 }));
  lamp.position.set(2.1, 6, 1.2); lamp.rotation.x = Math.PI / 2; g.add(lamp);
  const cg = new THREE.ConeGeometry(5, 18, 24, 1, true); cg.translate(0, -9, 0); cg.rotateX(-Math.PI / 2);
  const cone = new THREE.Mesh(cg, new THREE.MeshBasicMaterial({ color: 0xfff2b0, transparent: true, opacity: .1, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }));
  cone.position.set(2.1, 6, 1.6); cone.rotation.x = .28; g.add(cone);
  const spot = new THREE.SpotLight(0xfff0c0, 80, 40, .4, .5, 1.2); spot.position.set(2.1, 6, 1.6); g.add(spot); const tgt = new THREE.Object3D(); tgt.position.set(2.1, 0, 16); g.add(tgt); spot.target = tgt;
  play(r, 'Idle_Torch_Loop', 0);
  g.userData = { rig: r, legs: [], arms: [new THREE.Object3D(), new THREE.Object3D()], cone, spot, t: 0 };
  r.root = g; RIGS.add(r);
  return g;
}
export function animateHuman(h, dt, speed) {
  const r = h.userData.rig;
  if (speed > 5.5) play(r, 'Jog_Fwd_Loop', .3, Math.max(.5, speed / 16));
  else if (speed > .3) play(r, h.userData.gait || 'Walk_Loop', .3, Math.max(.45, speed / 7.5));
  else play(r, 'Idle_Torch_Loop', .4);
  r.ticked = true;
}

// ---------- Katze / Hund (Fuchs-Modell, Khronos glTF-Beispiel, CC-BY) ----------
// Fuchs-Geometrie zur Hauskatze umformen: kurze Schnauze, kleine Ohren, dünner Schwanz
let CATGEO = null;
function catGeometry(g) {
  if (CATGEO) return CATGEO;
  const ng = g.clone(), p = ng.attributes.position, n = p.count;
  const bins = {}; for (let i = 0; i < n; i++) { const k = Math.round(p.getZ(i) / 6); (bins[k] = bins[k] || []).push(p.getY(i)); }
  const cy = {}; for (const k in bins) { const a = bins[k]; cy[k] = (Math.min(...a) + Math.max(...a)) / 2; }
  for (let i = 0; i < n; i++) {
    let x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    if (z > 48) { z = 48 + (z - 48) * .42; y = y + (52 - y) * .15; }          // Schnauze kürzer
    if (y > 68 && z > 30) { y = 68 + (y - 68) * .7; x *= .9; }                   // Ohren kleiner
    if (z < -32) { const c = cy[Math.round(p.getZ(i) / 6)]; const t = Math.min(1, (-32 - z) / 14); const k = 1 - .68 * t; x *= k; y = c + (y - c) * k; } // Schwanz dünner
    if (y < 34 && z > -38) x *= .9;                                              // schlankere Beine
    p.setXYZ(i, x, y, z);
  }
  ng.computeVertexNormals(); CATGEO = ng; return ng;
}
function catMaterial(src, fur) {
  const m = src.clone(); m.map = null; m.color.set(0xffffff); m.roughness = .95;
  m.onBeforeCompile = sh => {
    sh.uniforms.uFur = { value: new THREE.Color(fur) };
    sh.vertexShader = 'varying vec3 vB;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvB = position;');
    sh.fragmentShader = 'varying vec3 vB; uniform vec3 uFur;\n' + sh.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
      vec3 c = uFur;
      float str = smoothstep(.15, .6, sin(vB.z * .32 + sin(vB.x * .2) * 1.5)) * smoothstep(30., 55., vB.y);
      c *= 1. - str * .45;                                               // Tigerstreifen am Rücken
      c = mix(c, vec3(.95, .93, .9), smoothstep(36., 22., vB.y) * step(-30., vB.z) * .8); // heller Bauch
      c = mix(c, vec3(.96, .95, .92), smoothstep(52., 60., vB.z) * smoothstep(58., 48., vB.y)); // weisse Schnauze
      if (vB.z < -40.) c *= .8 + .2 * step(.5, fract(vB.z * .08));      // Ringelschwanz
      c *= .92 + .08 * sin(vB.x * 3. + vB.y * 2.7 + vB.z * 2.1);         // Fellstruktur
      diffuseColor.rgb = c;`);
  };
  m.customProgramCacheKey = () => 'cat' + fur; return m;
}
export function makeAnimal(kind = 'cat', fur) {
  const r = rig(A.fox, A.foxClips, 1);
  if (kind === 'cat') { const col = fur ?? [0x9a9590, 0xd08a40, 0x3a3634, 0xb8a080][Math.floor(Math.random() * 4)]; r.model.traverse(m => { if (m.isSkinnedMesh) { m.geometry = catGeometry(m.geometry); m.material = catMaterial(m.material, col); } }); }
  const box = new THREE.Box3().setFromObject(r.model); const sz = box.getSize(new THREE.Vector3());
  const len = Math.max(sz.x, sz.z), want = kind === 'dog' ? 6 : kind === 'cat' ? 3.6 : 4.6;
  r.model.scale.setScalar(want / len);
  if (kind === 'dog') r.model.traverse(m => { if (m.isMesh) { m.material = m.material.clone(); m.material.onBeforeCompile = sh => { sh.fragmentShader = sh.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\n diffuseColor.rgb = vec3(dot(diffuseColor.rgb, vec3(.3,.59,.11))) * vec3(.78,.7,.6);'); }; m.material.customProgramCacheKey = () => 'dog'; } });
  const inner = new THREE.Group(); inner.rotation.y = Math.PI / 2; inner.add(r.model); // Blick nach +x wie das alte Modell
  const g = new THREE.Group(); g.add(inner);
  // leuchtende Augen am Kopfknochen
  let hb = null; r.model.traverse(o => { if (!hb && o.isBone && /head/i.test(o.name)) hb = o; });
  const eyes = [];
  if (hb) {
    r.model.updateMatrixWorld(true);
    const hp = new THREE.Vector3().setFromMatrixPosition(hb.matrixWorld);
    const em = new THREE.MeshStandardMaterial({ color: kind === 'dog' ? 0xffc040 : 0x9aff6a, emissive: kind === 'dog' ? 0xff9a20 : 0x6aff40, emissiveIntensity: 1.5 });
    for (const s of [-1, 1]) {
      const e = new THREE.Mesh(new THREE.SphereGeometry(.018 * want, 10, 8), em);
      attach(r.model, hb, e, new THREE.Vector3(hp.x + s * .03 * want, hp.y + .0 * want, hp.z + .1 * want));
      eyes.push(e);
    }
  }
  play(r, 'Survey', 0);
  g.userData = { rig: r, head: new THREE.Object3D(), eyes, legs: [], tail: null, t: 0 };
  r.root = g; r.animal = true; RIGS.add(r);
  return g;
}

// Pro Frame: alle Mixer laufen lassen. Tiere wählen ihre Animation selbst nach Tempo.
export function tick(dt) {
  for (const r of RIGS) {
    const root = r.root; if (!root || !root.parent || !root.visible) continue;
    if (r.animal) {
      const p = root.position, sp = r.last.distanceTo(p) / Math.max(dt, 1e-4); r.last.copy(p);
      r.spd += (Math.min(sp, 30) - r.spd) * Math.min(1, dt * 6);
      const sleep = root.userData.sleep;
      if (sleep) play(r, 'Survey', .5, .15);
      else if (r.spd > 6) play(r, 'Run', .25, Math.max(.6, r.spd / 11));
      else if (r.spd > .5) play(r, 'Walk', .25, Math.max(.6, r.spd / 3.5));
      else play(r, 'Survey', .4, 1);
    } else if (!r.ticked) { /* nicht animiert in diesem Frame -> idle lassen */ }
    r.ticked = false;
    r.mixer.update(dt);
  }
}
export function forget(obj) { const r = obj.userData && obj.userData.rig; if (r) RIGS.delete(r); }
