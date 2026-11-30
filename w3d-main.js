// Wichtel 3D – Das Leben im Wichteldorf
import * as THREE from './three.min.js';
import { makeTextures } from './w3d-tex.js?v=41';
import * as MD from './w3d-models.js?v=41';
import * as W from './w3d-world.js?v=41';
import { Particles, Footprints, candyFly } from './w3d-fx.js?v=41';
import * as TR from './w3d-travel.js?v=41';
import * as CH from './w3d-chars.js?v=41';

const $ = s => document.querySelector(s);
const isTouch = matchMedia('(pointer:coarse)').matches || 'ontouchstart' in window;
const QP = new URLSearchParams(location.search), TEST = QP.has('test');
let GFX = 'auto'; try { GFX = (JSON.parse(localStorage.getItem('wl3d_save_v1')) || {}).gfx || 'auto'; } catch (e) { }
const LOW = TEST || (GFX === 'fast') || (GFX !== 'nice' && (isTouch || (navigator.hardwareConcurrency || 8) <= 4));
document.body.classList.toggle('touch', isTouch);

// ================= Spielstand =================
const SKEY = 'wl3d_save_v1';
const def = () => ({ name: '', coat: 'coatRed', hat: 0xc4161c, beard: false, candy: 25, xp: 0, stars: [], built: [], missions: 0, rings: 0, ringIdx: 0, tut: 0, day: '', tasks: [], tp: {}, tclaimed: false, streak: 0, lastDone: '', facts: [], music: true, sound: true, jobs: 0, food: 100, energy: 100, gfx: 'auto', fest: {}, inv: {}, tool: null, mobils: ['classic'], mob: 'classic' });
let S; try { S = Object.assign(def(), JSON.parse(localStorage.getItem(SKEY)) || {}); } catch (e) { S = def(); }
const save = () => { try { localStorage.setItem(SKEY, JSON.stringify(S)); } catch (e) { } };
setInterval(() => { if (S.name) save(); }, 8000); addEventListener('pagehide', () => { if (S.name) save(); }); document.addEventListener('visibilitychange', () => { if (document.hidden && S.name) save(); });
const RANKS = [[0, 'Wichtel-Lehrling'], [120, 'Junior-Wichtel'], [350, 'Wichtel'], [800, 'Meister-Wichtel'], [1600, 'Ober-Wichtel'], [3000, 'Nordpol-Legende']];
const rank = () => { let i = 0; RANKS.forEach((r, k) => { if (S.xp >= r[0]) i = k; }); return i; };
function addXP(n) { const r0 = rank(); S.xp += n; if (n >= 10) P.cheer = 1; if (rank() > r0) { toast('🎉 Neuer Rang: ' + RANKS[rank()][1] + '!', 4000); sfx('rank'); } hud(); save(); }
function addCandy(n) { S.candy += n; if (n > 0) { try { candyFly(camera, player.getWorldPosition(new THREE.Vector3()).setY(player.getWorldPosition(new THREE.Vector3()).y + 1), Math.ceil(n / 3), $('#candy').parentNode); } catch (e) { } floatText('+' + n); } hud(); save(); }

// ================= Tagesaufgaben =================
const TASKS = { furn: ['Stell ein neues Möbel in dein Wichtelhaus', 1], skate: ['Mach bei der Eislauf-Show mit', 1], pet: ['Streichle 3 Katzen im Dorf', 3], sled: ['Fahr das Schlittenrennen bis ins Ziel', 1], snowman: ['Bau einen Schneemann auf dem Dorfplatz', 1], fish: ['Fang einen Fisch im Eisloch am See', 1], shop: ['Kauf im Wichtel-Markt ein', 1], cook: ['Koch dir zuhause etwas Feines', 1], sleep: ['Schlaf dich in deinem Bett aus', 1], bake: ['Backe Plätzchen in der Bäckerei', 1], toy: ['Baue Spielzeug in der Werkstatt', 1], school: ['Mach den Unterricht in der Akademie', 1], post: ['Sortiere Wunschzettel in der Post', 1], stall: ['Füttere die Rentiere', 1], build: ['Bau etwas Neues ins Dorf', 1], mission: ['Mach einen Streich bei einem Kind', 1], rings: ['Flieg durch 5 Nordlicht-Ringe', 5], stars: ['Finde 2 Glitzersterne', 2], talk: ['Rede mit 3 Wichteln', 3] };
function today() { const d = new Date(); return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate(); }
function ensureDay() {
  const t = today(); if (S.day === t) return;
  const keys = Object.keys(TASKS); let seed = [...t].reduce((a, c) => a * 31 + c.charCodeAt(0), 7) >>> 0; const pick = [];
  while (pick.length < 3) { seed = (seed * 1103515245 + 12345) >>> 0; const k = keys[seed % keys.length]; if (!pick.includes(k)) pick.push(k); }
  S.day = t; S.tasks = pick; S.tp = {}; S.tclaimed = false; save();
}
function taskDone(k) { return (S.tp[k] || 0) >= TASKS[k][1]; }
function progress(k, n = 1) {
  try { questEvent(k); } catch (e) { console.error(e); }
  ensureDay(); if (!S.tasks.includes(k) || taskDone(k)) return;
  S.tp[k] = (S.tp[k] || 0) + n; if (taskDone(k)) { toast('✅ Tagesaufgabe geschafft: ' + TASKS[k][0]); sfx('ok'); }
  if (S.tasks.every(taskDone) && !S.tclaimed) toast('🏆 Alle Tagesaufgaben fertig! Hol die Belohnung im Rathaus.', 4500);
  save(); renderTasks();
}

// ================= Ton =================
let AC = null, master = null, musicGain = null;
function audio() { if (AC) { if (AC.state === 'suspended') AC.resume(); return; } try { AC = new (window.AudioContext || window.webkitAudioContext)(); master = AC.createGain(); master.gain.value = S.sound ? .9 : 0; master.connect(AC.destination); musicGain = AC.createGain(); musicGain.gain.value = S.music ? .12 : 0; musicGain.connect(master); wind(); music(); } catch (e) { } }
function tone(f, d, type = 'sine', v = .12, at = 0, dest) { if (!AC) return; const t = AC.currentTime + at, o = AC.createOscillator(), g = AC.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(v, t + .01); g.gain.exponentialRampToValueAtTime(.0001, t + d); o.connect(g); g.connect(dest || master); o.start(t); o.stop(t + d + .05); }
function noiseBurst(d, f, v) { if (!AC) return; const b = AC.createBuffer(1, AC.sampleRate * d, AC.sampleRate), a = b.getChannelData(0); for (let i = 0; i < a.length; i++) a[i] = (Math.random() * 2 - 1) * (1 - i / a.length); const s = AC.createBufferSource(), fl = AC.createBiquadFilter(), g = AC.createGain(); s.buffer = b; fl.type = 'lowpass'; fl.frequency.value = f; g.gain.value = v; s.connect(fl); fl.connect(g); g.connect(master); s.start(); }
// ---- Umgebungsgeräusche: Wind, Verkehr, Vögel, Uhr, Schritte im Schnee ----
const AMB = { on: false };
function ambInit() {
  if (!AC || AMB.on) return; AMB.on = true;
  const len = AC.sampleRate * 4, buf = AC.createBuffer(1, len, AC.sampleRate), a = buf.getChannelData(0); let last = 0; for (let i = 0; i < len; i++) { const w = Math.random() * 2 - 1; last = (last + .02 * w) / 1.02; a[i] = last * 3.5; }
  const mk = (type, f, q) => { const src = AC.createBufferSource(); src.buffer = buf; src.loop = true; const fl = AC.createBiquadFilter(); fl.type = type; fl.frequency.value = f; fl.Q.value = q; const g = AC.createGain(); g.gain.value = 0; src.connect(fl).connect(g).connect(master); src.start(); return { g, fl }; };
  AMB.wind = mk('bandpass', 500, .7); AMB.traffic = mk('lowpass', 180, .5); AMB.room = mk('lowpass', 90, .3);
}
let ambT = 0, stepT = 0, tickT = 0, birdT = 0, DAYV = 0;
function updateAmb(dt) {
  if (!AC || !S.sound) return; ambInit(); const t = AC.currentTime, inTown = TOWN && P.scene === TOWN.scene, inMis = P.mode === 'mission', outside = P.scene === village || inTown;
  const wind = outside ? (.05 + WX.wind * .03 + Math.sin(T * .3) * .02) : 0;
  AMB.wind.g.gain.setTargetAtTime(Math.max(0, wind), t, .5); AMB.wind.fl.frequency.setTargetAtTime(380 + Math.sin(T * .21) * 160 + WX.wind * 60, t, .8);
  AMB.traffic.g.gain.setTargetAtTime(inTown && DAYV > .25 ? .12 : inTown ? .03 : 0, t, .8);
  AMB.room.g.gain.setTargetAtTime(inMis ? .05 : P.mode === 'inside' ? .03 : 0, t, .5);
  // Vögel am Tag in der Stadt
  if (inTown && DAYV > .3) { birdT -= dt; if (birdT <= 0) { birdT = 1.5 + Math.random() * 4; const f = 2400 + Math.random() * 1400; for (let i = 0; i < 2 + Math.random() * 3; i++) tone(f + Math.random() * 600, .07, 'sine', .025, i * .11); } }
  // Uhr im Kinderhaus tickt
  if (inMis) { tickT -= dt; if (tickT <= 0) { tickT = 1; noiseBurst(.02, 3500, .05); } }
  // Schritte: im Schnee knirschen, drinnen leise tappen
  if (P.onG && P.speed > .6 && (P.mode === 'walk' || P.mode === 'town' || inMis || P.mode === 'inside')) { stepT -= dt * Math.min(2.2, P.speed / 3.2); if (stepT <= 0) { stepT = .36; const snowy = P.scene === village || (inTown && TOWN.dest.snow); noiseBurst(snowy ? .09 : .04, snowy ? 1800 + Math.random() * 900 : 900, (inMis ? .03 : .06) * (P.speed > 4.6 ? 1.4 : .8)); } }
}
function tone2() { tone(660, .12, 'triangle', .07); tone(990, .2, 'triangle', .06, .06); }
function haptic(ms) { if (navigator.vibrate) try { navigator.vibrate(ms); } catch (e) { } }
function sfx(k) {
  if (!AC) return;
  if (k === 'coin') { tone(988, .12, 'triangle', .1); tone(1319, .25, 'triangle', .1, .08); }
  else if (k === 'star') { [784, 988, 1175, 1568].forEach((f, i) => tone(f, .3, 'triangle', .09, i * .06)); }
  else if (k === 'rank') { [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, .5, 'triangle', .1, i * .1)); }
  else if (k === 'ok') { tone(659, .15, 'square', .05); tone(988, .3, 'square', .05, .1); }
  else if (k === 'fail') { tone(220, .4, 'sawtooth', .07); tone(165, .5, 'sawtooth', .07, .2); }
  else if (k === 'jump') tone(420, .15, 'sine', .08);
  else if (k === 'step') noiseBurst(.07, 900, .05);
  else if (k === 'click') tone(1200, .05, 'square', .03);
  else if (k === 'bell') { tone(880, 1.2, 'sine', .08); tone(1760, .8, 'sine', .03); }
  else if (k === 'creak') { if (!AC) return; const t = AC.currentTime, o = AC.createOscillator(), g = AC.createGain(); o.type = 'sawtooth'; o.frequency.setValueAtTime(140, t); o.frequency.linearRampToValueAtTime(95, t + .45); g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(.09, t + .05); g.gain.exponentialRampToValueAtTime(.0001, t + .5); o.connect(g).connect(AC.destination); o.start(t); o.stop(t + .55); }
  else if (k === 'bark') { tone(320, .09, 'sawtooth', .12); tone(260, .12, 'sawtooth', .1, .12); noiseBurst(.08, 600, .08); }
  else if (k === 'meow') { if (!AC) return; const t = AC.currentTime, o = AC.createOscillator(), g = AC.createGain(); o.type = 'sawtooth'; o.frequency.setValueAtTime(600, t); o.frequency.linearRampToValueAtTime(900, t + .15); o.frequency.linearRampToValueAtTime(500, t + .5); g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(.06, t + .05); g.gain.exponentialRampToValueAtTime(.0001, t + .55); o.connect(g); g.connect(master); o.start(t); o.stop(t + .6); }
}
function wind() { const b = AC.createBuffer(1, AC.sampleRate * 4, AC.sampleRate), a = b.getChannelData(0); let l = 0; for (let i = 0; i < a.length; i++) { l = (l + .02 * (Math.random() * 2 - 1)) / 1.02; a[i] = l * 3; } const s = AC.createBufferSource(), fl = AC.createBiquadFilter(), g = AC.createGain(); s.buffer = b; s.loop = true; fl.type = 'lowpass'; fl.frequency.value = 500; g.gain.value = .25; s.connect(fl); fl.connect(g); g.connect(master); s.start(); }
// Spieluhr-Melodie: «Stille Nacht» (gemeinfrei, Franz Xaver Gruber 1818)
const MEL = [[67, 1.5], [69, .5], [67, 1], [64, 3], [67, 1.5], [69, .5], [67, 1], [64, 3], [74, 2], [74, 1], [71, 3], [72, 2], [72, 1], [67, 3], [69, 2], [69, 1], [72, 1.5], [71, .5], [69, 1], [67, 1.5], [69, .5], [67, 1], [64, 3], [69, 2], [69, 1], [72, 1.5], [71, .5], [69, 1], [67, 1.5], [69, .5], [67, 1], [64, 3], [74, 2], [74, 1], [77, 1.5], [74, .5], [71, 1], [72, 3], [76, 3], [72, 1], [67, 1], [64, 1], [67, 1.5], [65, .5], [62, 1], [60, 6]];
function music() { let t = AC.currentTime + 1; const beat = .42; const loop = () => { if (!AC) return; let tt = t; for (const [n, d] of MEL) { const f = 440 * Math.pow(2, (n - 69) / 12); tone(f, d * beat * 1.6, 'triangle', .5, tt - AC.currentTime, musicGain); tone(f * 2, d * beat, 'sine', .12, tt - AC.currentTime, musicGain); tt += d * beat; } t = tt + 6; setTimeout(loop, (t - AC.currentTime - 2) * 1000); }; loop(); }

// ================= Grafik =================
const renderer = new THREE.WebGLRenderer({ antialias: GFX !== 'fast', powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio || 1, GFX === 'fast' ? 1.25 : 2));
const PRMIN = GFX === 'fast' ? .75 : Math.min(devicePixelRatio || 1, isTouch ? 1.3 : 1);
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = !QP.has('ns') && GFX !== 'fast'; renderer.shadowMap.type = LOW ? THREE.PCFShadowMap : THREE.PCFSoftShadowMap;
// Umgebungslicht für echte Spiegelungen (Autos, Fenster, Eis)
const ENV = (() => { const es = new THREE.Scene(); const sg = new THREE.SphereGeometry(10, 32, 16); const c = new Float32Array(sg.attributes.position.count * 3); for (let i = 0; i < sg.attributes.position.count; i++) { const y = sg.attributes.position.getY(i) / 10; const top = [.16, .24, .42], hor = [.55, .5, .55], gnd = [.12, .13, .16]; const k = y > 0 ? y : -y, a = y > 0 ? top : gnd; for (let j = 0; j < 3; j++) c[i * 3 + j] = hor[j] + (a[j] - hor[j]) * Math.pow(k, .6); } sg.setAttribute('color', new THREE.BufferAttribute(c, 3)); es.add(new THREE.Mesh(sg, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide }))); const pm = new THREE.PMREMGenerator(renderer); const rt = pm.fromScene(es, .04); pm.dispose(); return rt.texture; })();
const PRMAX = renderer.getPixelRatio(); let PR = PRMAX, fpsAcc = 0, fpsN = 0, PREVF = 0;
if (QP.has('ns')) renderer.setPixelRatio(.5);
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.1; renderer.outputColorSpace = THREE.SRGBColorSpace;
$('#game').appendChild(renderer.domElement);
const camera = new THREE.PerspectiveCamera(60, innerWidth / innerHeight, .1, 1400);
function fit() { const w = innerWidth, h = innerHeight; renderer.setSize(w, h); camera.aspect = w / h; camera.updateProjectionMatrix(); }
addEventListener('resize', fit); addEventListener('orientationchange', () => setTimeout(fit, 300)); if (window.visualViewport) visualViewport.addEventListener('resize', fit);
['gesturestart', 'gesturechange', 'dblclick'].forEach(ev => document.addEventListener(ev, e => e.preventDefault(), { passive: false }));
document.addEventListener('touchmove', e => { if (!e.target.closest('.panel,.tbox,#taskbox')) e.preventDefault(); }, { passive: false });

MD.setTextures(makeTextures()); MD.setRig(CH);
if (!QP.has('proc')) {
  const ld = document.createElement('div'); ld.id = 'loading'; ld.style.cssText = 'position:fixed;inset:0;z-index:90;display:flex;flex-direction:column;align-items:center;justify-content:center;background:#05070d;color:#ffd27a;font:700 20px system-ui;gap:14px'; ld.innerHTML = '<div>🎄 Die Wichtel ziehen sich an …</div><div style="width:220px;height:8px;border-radius:6px;background:#1c2540;overflow:hidden"><i id="ldbar" style="display:block;height:100%;width:5%;background:#ffd27a;transition:width .3s"></i></div>'; document.body.appendChild(ld);
  try { await CH.load('', f => { const b = document.getElementById('ldbar'); if (b) b.style.width = (5 + f * 95) + '%'; }); } catch (e) { console.warn('Figuren konnten nicht geladen werden', e); }
  ld.remove();
}
const village = new THREE.Scene(); village.environment = ENV; TR.setLow(LOW);
village.fog = new THREE.FogExp2(0x0d1a36, .0075);
const sky = W.makeSky(); village.add(sky);
const hemi = new THREE.HemisphereLight(0xa8c4f0, 0x2a3550, 1.1); village.add(hemi);
const sun = new THREE.DirectionalLight(0xc8d8ff, 1.7); sun.castShadow = true;
sun.shadow.mapSize.set(LOW ? 1024 : 2048, LOW ? 1024 : 2048); Object.assign(sun.shadow.camera, { left: -40, right: 40, top: 40, bottom: -40, near: 1, far: 160 }); sun.shadow.bias = -.0004; sun.shadow.normalBias = .04;
village.add(sun, sun.target);
// Gelände
{
  const seg = LOW ? 150 : 230, g = new THREE.PlaneGeometry(760, 760, seg, seg); g.rotateX(-Math.PI / 2);
  const p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, W.H(p.getX(i), p.getZ(i))); g.computeVertexNormals();
  const ground = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: MD.photo('snow', 'd', [60, 60]), normalMap: MD.photo('snow', 'n', [60, 60]), normalScale: new THREE.Vector2(.8, .8), roughness: .85, color: 0xf4f8ff }));
  ground.receiveShadow = true; village.add(ground);
}
const V = W.buildVillage(village);
const snow = W.makeSnowfall(LOW ? 1300 : 2800); village.add(snow);
const smoke = W.makeSmoke(V.chimneys); village.add(smoke);
const colliders = V.colliders, circles = V.circles;
const REG = W.buildRegions(village, colliders, circles);
const FX = new Particles(village, LOW ? 260 : 500);
const STEPS = new Footprints(village, LOW ? 120 : 220);
// Leuchten (Bloom) auf starken Geräten
let composer = null, renderPass = null;
if (!LOW && !QP.has('nobloom')) {
  Promise.all([import('./pp-EffectComposer.js'), import('./pp-RenderPass.js'), import('./pp-UnrealBloomPass.js'), import('./pp-OutputPass.js')]).then(([E, R, U, O]) => {
    composer = new E.EffectComposer(renderer); renderPass = new R.RenderPass(village, camera); composer.addPass(renderPass);
    composer.addPass(new U.UnrealBloomPass(new THREE.Vector2(innerWidth / 2, innerHeight / 2), .55, .5, .82)); composer.addPass(new O.OutputPass());
    composer.setSize(innerWidth, innerHeight);
  }).catch(() => { composer = null; });
}
addEventListener('resize', () => { if (composer) composer.setSize(innerWidth, innerHeight); FX.resize(); });

// ================= Spieler =================
let player = null;
function makePlayer() {
  const old = player; if (old) CH.forget(old); player = MD.makeWichtel({ coat: S.coat, hat: S.hat, beard: S.beard, stripes: S.hat === 'stripes' });
  if (S.hat === 'stripes' && player.userData.rig) { const c = player.userData.hat.userData.cone; c.material.map = MD.T.knit; c.material.color.set(0xffffff); c.material.needsUpdate = true; }
  else if (S.hat === 'stripes') player.userData.head.children.forEach(c => { if (c.material && c.material.map === null && c.geometry.type === 'ConeGeometry') { c.material.map = MD.T.knit; c.material.color.set(0xffffff); c.material.needsUpdate = true; } });
  if (old) { player.position.copy(old.position); player.rotation.copy(old.rotation); old.parent && old.parent.remove(old); }
  return player;
}
makePlayer(); village.add(player);
const P = { pos: new THREE.Vector3(0, 0, 22), vel: new THREE.Vector3(), vy: 0, onG: true, mode: 'title', boost: 0, stepT: 0, scene: village, jumps: 0, flip: 0, land: 0, cheer: 0, glide: false, airT: 0, throwT: 0 };
player.position.copy(P.pos);

// Kamera
const CAM = { yaw: 0, pitch: .38, dist: 7.5, tgt: new THREE.Vector3() };

// ================= NPC-Wichtel =================
const NPCS = [
  { n: 'Oma Zimt', female: 1, coat: 'coatGreen', hat: 0xd8a62a, beard: false, home: 'baeckerei', say: ['Probier meine Zimtsterne, Liebes! Aber nicht alle auf einmal.', 'In der Bäckerei kannst du dir Zuckerstangen verdienen. Trau dich!', 'Weisst du, warum Wichtel nachts arbeiten? Weil dann die Kinder schlafen.'] },
  { n: 'Professor Knopf', coat: 'coatBlue', hat: 0x2a3e6a, beard: true, home: 'schule', say: ['In der Akademie lernst du alles, was ein guter Wichtel wissen muss.', 'Merke: Ein Wichtel lässt sich nie erwischen. Sonst verliert er seine Zauberkraft!', 'Wer viel lernt, steigt schneller im Rang auf.'] },
  { n: 'Flocki', coat: 'coatRed', hat: 0x2a6ad8, beard: false, home: 'werkstatt', say: ['Hast du schon das Nordlicht-Tor gesehen? Dahinter liegt die Menschenwelt!', 'Mit dem Wichtelmobil kannst du durch die Ringe am Himmel fliegen. Das macht so Spass!', 'Ich habe einen Glitzerstern auf einem Dach gesehen. Nur von oben erreichbar …'] },
  { n: 'Funki', coat: 'coatGreen', hat: 0x7a2a22, beard: false, home: 'stall', say: ['Die Rentiere haben Hunger. Hilfst du mir beim Füttern?', 'Blitzi klaut mir jeden Morgen die Mütze.', 'Rentiere lieben Äpfel. Und Kraulen hinter den Ohren.'] },
  { n: 'Frau Post', female: 1, coat: 'coatBlue', hat: 0xc4161c, beard: false, home: 'post', say: ['So viele Wunschzettel! Ich komme gar nicht nach.', 'Kinder aus der ganzen Welt schreiben uns. Sogar aus der Schweiz!', 'Hilf mir sortieren, dann gibt es Zuckerstangen.'] },
  { n: 'Bürgermeister Bommel', coat: 'coatRed', hat: 0x1f1f1f, beard: true, home: 'rathaus', say: ['Im Rathaus holst du die Belohnung für deine Tagesaufgaben ab.', 'Unser Dorf wird jedes Jahr schöner. Bau mit!', 'Jeden Tag gibt es neue Aufgaben. Wer dranbleibt, bekommt einen Bonus.'] },
  { n: 'Kakao-Kurt', coat: 'coatGreen', hat: 0x8a5a2a, beard: true, home: 'cafe', say: ['Ein heisser Kakao macht schnelle Beine!', 'Mit Sahne oder mit extra Sahne?', 'Im Café ist es immer warm.'] },
  { n: 'Marktfrau Nelli', female: 1, coat: 'coatGreen', hat: 0xd8a62a, beard: false, home: 'bib', stay: [80, 20], say: ['Willkommen auf dem Weihnachtsmarkt! Hier duftet es nach gebrannten Mandeln.', 'Hast du die Eishöhle im Norden schon gesehen? Dort glitzert es überall!', 'Die Lichterketten hier hat Flocki aufgehängt. Ganz allein!'] },
  { n: 'Höhlenforscher Ole', coat: 'coatBlue', hat: 0x2f8a4e, beard: true, home: 'bib', stay: [-50, -84], say: ['Die Eishöhle ist uralt. Die Kristalle leuchten seit tausend Jahren.', 'Irgendwo hier drin sollen Glitzersterne versteckt sein …', 'Pass auf, der Boden ist rutschig!'] },
  { n: 'Lotte', female: 1, coat: 'coatRed', hat: 0xff4fa8, beard: false, home: 'bib', say: ['In der Bibliothek gibt es Wichtel-Wissen. Lies alles, dann wirst du schlauer!', 'Auf dem gefrorenen See kann man rutschen. Juhuu!', 'Hast du schon alle Glitzersterne gefunden?'] },
  { n: 'Graf Frostbart', coat: 'coatBlue', hat: 0x9fd8ff, beard: true, home: 'bib', stay: [108, -138], say: ['Geh weg, kleiner Wichtel. Hier oben ist es kalt.', 'Hmpf. Weihnachten. Brauche ich nicht.'] },
  { n: 'Kassiererin Mina', female: 1, coat: 'coatBlue', hat: 0xd8302a, beard: false, home: 'markt', say: ['Grüezi! Heute sind die Rüebli frisch vom Feld.', 'Für Milchreis brauchst du Milch, Reis, Zucker und Zimt.', 'Sammelst du auch Zuckerstangen-Pünktli?'] },
  { n: 'Herr Tannzapf', coat: 'coatGreen', hat: 0x5a3a22, beard: true, home: 'n0', say: ['Ich schaufle jeden Morgen Schnee. Und dann schneit es wieder.', 'Mein Rücken! Ich werde alt.'] },
  { n: 'Frieda', female: 1, coat: 'coatRed', hat: 0xffffff, beard: false, home: 'n3', say: ['Ich gehe gleich einkaufen. Brauchst du auch etwas?', 'Heute Abend gibt es bei uns Fondue!'] },
  { n: 'Pips', coat: 'coatBlue', hat: 0x30c0a0, beard: false, home: 'n6', say: ['Fang mich doch!', 'Ich habe einen Schneemann gebaut, der ist grösser als das Rathaus! Fast.'] },
  { n: 'Tante Kringel', female: 1, coat: 'coatGreen', hat: 0xc04080, beard: false, home: 'n9', say: ['Hast du schon Zimtsterne gebacken? Mehl, Zucker, Zimt und ein Ei.', 'Mein Kühlschrank ist leer. Ab in den Markt!'] },
  { n: 'Bruno Bart', coat: 'coatRed', hat: 0x2a2a2a, beard: true, home: 'n12', say: ['Ich arbeite in der Werkstatt. Spielzeug für die ganze Welt!', 'Nach der Arbeit ein heisser Kakao. Das ist das Beste.'] },
  { n: 'Sternli', female: 1, coat: 'coatBlue', hat: 0xffd200, beard: false, home: 'n15', say: ['Ich will auch mal in die Menschenwelt fliegen!', 'In Volketswil gibt es einen grossen Wald. Warst du schon dort?'] },
  { n: 'Opa Fichte', coat: 'coatGreen', hat: 0x2f6a3a, beard: true, home: 'n18', say: ['Früher hatten wir kein Wichtelmobil. Wir sind gelaufen!', 'Setz dich, ich erzähl dir eine Geschichte vom Nordpol.'] },
  { n: 'Lumi', female: 1, coat: 'coatRed', hat: 0x9a6aff, beard: false, home: 'n21', say: ['Ich arbeite in der Post. So viele Briefe!', 'Morgen ist mein freier Tag. Dann gehe ich Schlittschuh laufen.'] },
  { n: 'Knut', coat: 'coatBlue', hat: 0xd86a20, beard: false, home: 'n24', say: ['Ich habe meinen Schlitten verloren. Hast du ihn gesehen?', 'Im Markt gibt es heute Schoggi im Angebot!'] },
  { n: 'Mila', female: 1, coat: 'coatRed', hat: 0xd8302a, beard: false, home: 'n1', gen: 1, say: ['Ich arbeite in der Bäckerei. Um vier Uhr früh geht es los!', 'Hoi! Schöner Tag heute, oder?', 'Hast du schon vom gestohlenen Nordstern gehört?'] },
  { n: 'Theo', coat: 'coatGreen', hat: 0x2a7a3a, beard: false, home: 'n2', gen: 1, say: ['Ich bin Briefträger. Heute 300 Briefe!', 'Hoi! Schöner Tag heute, oder?', 'Hast du schon vom gestohlenen Nordstern gehört?'] },
  { n: 'Lina', female: 1, coat: 'coatBlue', hat: 0x2a4aa8, beard: false, home: 'n4', gen: 1, say: ['In der Schule lernen wir, wie man leise schleicht.', 'Hoi! Schöner Tag heute, oder?', 'Hast du schon vom gestohlenen Nordstern gehört?'] },
  { n: 'Ruedi', coat: 'coatRed', hat: 0xd8a62a, beard: true, home: 'n5', gen: 1, say: ['Ich repariere die Schlitten im Dorf.', 'Hoi! Schöner Tag heute, oder?', 'Hast du schon vom gestohlenen Nordstern gehört?'] },
  { n: 'Anouk', female: 1, coat: 'coatGreen', hat: 0x7a2a8a, beard: false, home: 'n7', gen: 1, say: ['Ich male Weihnachtskarten. Willst du eine?', 'Hoi! Schöner Tag heute, oder?', 'Hast du schon vom gestohlenen Nordstern gehört?'] },
  { n: 'Fritz', coat: 'coatBlue', hat: 0xe8e8e8, beard: false, home: 'n8', gen: 1, say: ['Ich füttere jeden Morgen die Rentiere.', 'Hoi! Schöner Tag heute, oder?', 'Hast du schon vom gestohlenen Nordstern gehört?'] },
  { n: 'Zoe', female: 1, coat: 'coatRed', hat: 0x30c0a0, beard: false, home: 'n10', gen: 1, say: ['Heute Abend gehe ich Schlittschuh laufen!', 'Hoi! Schöner Tag heute, oder?', 'Hast du schon vom gestohlenen Nordstern gehört?'] },
  { n: 'Hugo', coat: 'coatGreen', hat: 0xc04080, beard: false, home: 'n11', gen: 1, say: ['Ich koche im Kakao-Café. Mein Geheimrezept? Extra Zimt!', 'Hoi! Schöner Tag heute, oder?', 'Hast du schon vom gestohlenen Nordstern gehört?'] },
  { n: 'Nele', female: 1, coat: 'coatBlue', hat: 0xd8302a, beard: false, home: 'n13', gen: 1, say: ['Ich arbeite in der Bibliothek. Psst!', 'Hoi! Schöner Tag heute, oder?', 'Hast du schon vom gestohlenen Nordstern gehört?'] },
  { n: 'Jonas', coat: 'coatRed', hat: 0x2a7a3a, beard: true, home: 'n14', gen: 1, say: ['Ich baue Spielzeug in der Werkstatt.', 'Hoi! Schöner Tag heute, oder?', 'Hast du schon vom gestohlenen Nordstern gehört?'] },
  { n: 'Elsa', female: 1, coat: 'coatGreen', hat: 0x2a4aa8, beard: false, home: 'n16', gen: 1, say: ['Bei Schneesturm bleibe ich lieber zuhause.', 'Hoi! Schöner Tag heute, oder?', 'Hast du schon vom gestohlenen Nordstern gehört?'] },
  { n: 'Max', coat: 'coatBlue', hat: 0xd8a62a, beard: false, home: 'n17', gen: 1, say: ['Ich trainiere für das Schlittenrennen!', 'Hoi! Schöner Tag heute, oder?', 'Hast du schon vom gestohlenen Nordstern gehört?'] },
  { n: 'Greta', female: 1, coat: 'coatRed', hat: 0x7a2a8a, beard: false, home: 'n19', gen: 1, say: ['Mein Garten ist voller Schneeglöckchen.', 'Hoi! Schöner Tag heute, oder?', 'Hast du schon vom gestohlenen Nordstern gehört?'] },
  { n: 'Paul', coat: 'coatGreen', hat: 0xe8e8e8, beard: false, home: 'n20', gen: 1, say: ['Ich bin der Dorfmusiker. Hörst du die Glocken?', 'Hoi! Schöner Tag heute, oder?', 'Hast du schon vom gestohlenen Nordstern gehört?'] },
  { n: 'Ida', female: 1, coat: 'coatBlue', hat: 0xffd200, beard: false, home: 'nx0', gen: 1, say: ['Ich trage jeden Morgen die Zeitung aus.', 'Grüezi mitenand!', 'Bei Sturm bleib ich drin, das ist sicherer.'] },
  { n: 'Benno', coat: 'coatRed', hat: 0x9a6aff, beard: true, home: 'nx1', gen: 1, say: ['Ich bin der Eismeister am See. Das Eis ist dick genug!', 'Grüezi mitenand!', 'Bei Sturm bleib ich drin, das ist sicherer.'] },
  { n: 'Clara', female: 1, coat: 'coatGreen', hat: 0xd86a20, beard: false, home: 'nx2', gen: 1, say: ['Ich nähe Mützen für alle Wichtel.', 'Grüezi mitenand!', 'Bei Sturm bleib ich drin, das ist sicherer.'] },
  { n: 'Emil', coat: 'coatBlue', hat: 0x2f6a3a, beard: true, home: 'nx3', gen: 1, say: ['Ich schaufle die Wege frei. Den ganzen Tag!', 'Grüezi mitenand!', 'Bei Sturm bleib ich drin, das ist sicherer.'] },
  { n: 'Hanna', female: 1, coat: 'coatRed', hat: 0xffd200, beard: false, home: 'nx4', gen: 1, say: ['Ich hüte die Rentierkälber auf dem Hof.', 'Grüezi mitenand!', 'Bei Sturm bleib ich drin, das ist sicherer.'] },
  { n: 'Leo', coat: 'coatGreen', hat: 0x9a6aff, beard: true, home: 'nx5', gen: 1, say: ['Ich will Pilot vom Wichtel-Express werden!', 'Grüezi mitenand!', 'Bei Sturm bleib ich drin, das ist sicherer.'] },
  { n: 'Rosa', female: 1, coat: 'coatBlue', hat: 0xd86a20, beard: false, home: 'nx6', gen: 1, say: ['Ich backe die besten Lebkuchen im Dorf. Fast so gut wie Oma Zimt.', 'Grüezi mitenand!', 'Bei Sturm bleib ich drin, das ist sicherer.'] },
  { n: 'Sami', coat: 'coatRed', hat: 0x2f6a3a, beard: true, home: 'nx7', gen: 1, say: ['Ich sammle Eiszapfen. Ich habe schon 412!', 'Grüezi mitenand!', 'Bei Sturm bleib ich drin, das ist sicherer.'] },
];
{ const used = new Set(NPCS.map(d => d.home)); const free = V.doors.filter(x => /^[nh]\d/.test(x.id) && !used.has(x.id)).map(x => x.id); for (const d of NPCS) if (d.gen && !V.doors.some(x => x.id === d.home)) d.home = free.shift() || null; NPCS.splice(0, NPCS.length, ...NPCS.filter(d => !d.gen || d.home)); }
const npcs = NPCS.map((d, i) => { const m = MD.makeWichtel({ coat: d.coat, hat: d.hat, beard: d.beard, female: d.female }); const door = V.doors.find(x => x.id === d.home) || V.doors[0]; m.position.set(door.pos.x, 0, door.pos.z); if (d.stay) m.position.set(d.stay[0], W.H(d.stay[0], d.stay[1]), d.stay[1]); village.add(m); return { d, m, target: null, wait: Math.random() * 3, talkedToday: false }; });
let PHASE = 'abend';
function say(n, txt) {
  if (n.bub) n.m.remove(n.bub);
  const c = document.createElement('canvas'); c.width = 320; c.height = 96; const g = c.getContext('2d'); g.font = '700 30px system-ui'; const w = Math.min(310, g.measureText(txt).width + 40); g.fillStyle = 'rgba(255,255,255,.95)'; g.beginPath(); g.roundRect((320 - w) / 2, 4, w, 66, 22); g.fill(); g.beginPath(); g.moveTo(150, 68); g.lineTo(160, 92); g.lineTo(172, 68); g.fill(); g.fillStyle = '#1a1a24'; g.textAlign = 'center'; g.fillText(txt, 160, 47);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthTest: false })); sp.scale.set(2.4, .72, 1); sp.position.y = 2.35; sp.renderOrder = 10; n.m.add(sp); n.bub = sp; n.bubT = 2.8;
}
function questNpc() { try { const q = qState(), st = Q[q.ch] && Q[q.ch].steps[q.st]; return st && st.npc; } catch (e) { return null; } }
function npcHome(n) { return (V.doors.find(x => x.id === n.d.home) || V.doors[0]).pos.clone(); }
function npcTarget(n) {
  if (WX.kind === 'sturm' && !n.d.stay && n.d.n !== questNpc()) { n.target = npcHome(n); n.goSleep = true; n.storm = true; return; }
  const sleeper = npcs.indexOf(n) % 3 !== 0;
  if (PHASE === 'nacht' && sleeper && n.d.n !== questNpc()) { n.target = npcHome(n); n.goSleep = true; return; }
  if (PHASE !== 'nacht' && /^n\d/.test(n.d.home) && Math.random() < .4) { const mk = V.doors.find(x => x.id === 'markt'); if (mk) { n.target = mk.pos.clone().add(new THREE.Vector3((Math.random() - .5) * 4, 0, (Math.random() - .5) * 2)); return; } }
  if (PHASE === 'tag' && Math.random() < .7) { const h = npcHome(n); n.target = h.add(new THREE.Vector3((Math.random() - .5) * 3, 0, (Math.random() - .5) * 3)); n.goWork = true; return; }
  const all = V.doors.filter(x => x.job); const t = Math.random() < .35 ? new THREE.Vector3((Math.random() - .5) * 20, 0, (Math.random() - .5) * 20) : all[Math.floor(Math.random() * all.length)].pos.clone(); n.target = t; }

// ================= Glitzersterne =================
const starMeshes = [];
W.STAR_SPOTS.forEach(([x, z, y], i) => { if (S.stars.includes(i)) return; const s = W.makeStar(); s.position.set(x, W.H(x, z) + y + .8, z); s.userData.i = i; village.add(s); starMeshes.push(s); });

// ================= Ringe am Himmel =================
const rings = [];
for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2, r = 70 + Math.sin(i * 1.7) * 18; const g = new THREE.Mesh(new THREE.TorusGeometry(4, .35, 10, 40), new THREE.MeshStandardMaterial({ color: 0x9fffd8, emissive: 0x30ffa8, emissiveIntensity: .6, transparent: true, opacity: .55 })); g.position.set(Math.cos(a) * r, 18 + Math.sin(i * 2.3) * 9, Math.sin(a) * r); g.lookAt(Math.cos(a + .3) * r, g.position.y, Math.sin(a + .3) * r); village.add(g); rings.push(g); }
function ringStyle() { rings.forEach((r, i) => { const on = i === S.ringIdx % 12; r.material.emissive.set(on ? 0xffc040 : 0x30ffa8); r.material.emissiveIntensity = on ? 2.2 : .5; r.material.opacity = on ? .95 : .4; r.scale.setScalar(on ? 1.15 : 1); }); }
ringStyle();

// ================= Wichtelmobil =================
const mobil = MD.makeWichtelmobil(); mobil.position.set(W.PAD.x, W.H(W.PAD.x, W.PAD.z) + .7, W.PAD.z); mobil.rotation.y = Math.PI; village.add(mobil);
const F = { speed: 18, yaw: Math.PI, pitch: 0, roll: 0 };

// ================= Gebautes laden =================
const CAT = [
  { id: 'tanne', n: 'Tanne', p: 10, r: 0, rad: 1.4 }, { id: 'laterne', n: 'Laterne', p: 15, r: 0, rad: .6 }, { id: 'bank', n: 'Bank', p: 12, r: 0, rad: 1.2 },
  { id: 'schneemann', n: 'Schneemann', p: 20, r: 0, rad: .9 }, { id: 'geschenke', n: 'Geschenkberg', p: 25, r: 0, rad: 1.3 }, { id: 'brunnen', n: 'Eisbrunnen', p: 60, r: 1, rad: 2.6 },
  { id: 'stand', n: 'Marktstand', p: 70, r: 1, rad: 2.4 }, { id: 'rentier', n: 'Rentier', p: 90, r: 1, rad: 1.4 }, { id: 'haus', n: 'Wichtelhaus', p: 120, r: 1, rad: 4.6 },
  { id: 'lebkuchen', n: 'Lebkuchenhaus', p: 180, r: 2, rad: 4.4 }, { id: 'turm', n: 'Glockenturm', p: 250, r: 3, rad: 2.2 }, { id: 'christbaum', n: 'Grosser Christbaum', p: 300, r: 3, rad: 3.6 }
];
const treeGeo = MD.spruceGeometry(5, 7), treeMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .95 });
function makeItem(id) {
  let g;
  if (id === 'tanne') { g = new THREE.Group(); const m = new THREE.Mesh(treeGeo, treeMat); m.castShadow = m.receiveShadow = true; g.add(m); }
  else if (id === 'laterne') g = MD.makeLantern();
  else if (id === 'bank') g = MD.makeBench();
  else if (id === 'schneemann') g = MD.makeSnowman();
  else if (id === 'geschenke') { g = new THREE.Group(); [0xc4161c, 0x2a6ad8, 0x2f8a4e, 0xd8a62a, 0x8a3ad8, 0xc4161c].forEach((c, i) => { const b = MD.makeGift(c); b.position.set(Math.cos(i * 2.1) * .7 * (i < 4 ? 1 : .2), i < 4 ? 0 : .45 * (i - 3), Math.sin(i * 2.1) * .7 * (i < 4 ? 1 : .2)); b.scale.setScalar(1.2 - i * .08); b.rotation.y = i; g.add(b); }); }
  else if (id === 'brunnen') { g = new THREE.Group(); const basin = new THREE.Mesh(new THREE.CylinderGeometry(2.3, 2.5, .9, 32, 1, true), new THREE.MeshStandardMaterial({ map: MD.T.stone, roughness: .9, side: THREE.DoubleSide })); basin.position.y = .45; g.add(basin); const ice = new THREE.Mesh(new THREE.CircleGeometry(2.25, 32), new THREE.MeshStandardMaterial({ color: 0xbfe6ff, roughness: .05, metalness: .2 })); ice.rotation.x = -Math.PI / 2; ice.position.y = .7; g.add(ice); const col = new THREE.Mesh(new THREE.LatheGeometry([[0, 0], [.5, 0], [.25, .8], [.4, 1.6], [.15, 2.4], [.3, 2.9], [0, 3.1]].map(([x, y]) => new THREE.Vector2(x, y)), 18), new THREE.MeshStandardMaterial({ color: 0xd8f2ff, roughness: .05, metalness: .1, transparent: true, opacity: .85 })); col.position.y = .7; g.add(col); g.traverse(o => { if (o.isMesh) o.castShadow = o.receiveShadow = true; }); }
  else if (id === 'stand') { g = new THREE.Group(); const wood = new THREE.MeshStandardMaterial({ map: MD.T.wood, roughness: .8 }); const counter = new THREE.Mesh(MD.roundBox(3.6, 1.1, 1.4, .08), wood); counter.position.y = .55; g.add(counter); for (const sx of [-1, 1]) { const post = new THREE.Mesh(new THREE.CylinderGeometry(.08, .08, 2.8, 8), wood); post.position.set(sx * 1.7, 1.4, -.6); g.add(post); const p2 = post.clone(); p2.position.z = .6; g.add(p2); } const c = document.createElement('canvas'); c.width = 128; c.height = 8; const x = c.getContext('2d'); for (let i = 0; i < 8; i++) { x.fillStyle = i % 2 ? '#fff' : '#c4161c'; x.fillRect(i * 16, 0, 16, 8); } const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const roof = new THREE.Mesh(new THREE.BoxGeometry(4.2, .12, 2), new THREE.MeshStandardMaterial({ map: t, roughness: .9 })); roof.position.set(0, 2.85, 0); roof.rotation.x = .25; g.add(roof); const sn = new THREE.Mesh(MD.roundBox(4.1, .14, 1.9, .07), new THREE.MeshStandardMaterial({ color: 0xf6f9ff, roughness: .95 })); sn.position.set(0, 3, .02); sn.rotation.x = .25; g.add(sn); for (let i = 0; i < 6; i++) { const ck = new THREE.Mesh(new THREE.CylinderGeometry(.18, .18, .06, 12), new THREE.MeshStandardMaterial({ color: 0xb8742a, roughness: .7 })); ck.position.set(-1.3 + i * .5, 1.14, .2); g.add(ck); } const lamp = new THREE.Mesh(new THREE.SphereGeometry(.12, 10, 8), new THREE.MeshStandardMaterial({ color: 0xffe2a0, emissive: 0xffb04a, emissiveIntensity: 2.5 })); lamp.position.set(0, 2.5, .3); g.add(lamp); g.traverse(o => { if (o.isMesh) o.castShadow = o.receiveShadow = true; }); }
  else if (id === 'rentier') { g = MD.makeReindeer(); g.scale.setScalar(.85); }
  else if (id === 'haus') g = W.mergeStatic(MD.makeBuilding({ w: 7, d: 6, h: 3.8, wall: ['wood', 'woodRed', 'woodBlue', 'woodGreen'][Math.floor(Math.random() * 4)], roof: 'roofRed', door: 1, seed: Math.floor(Math.random() * 50) }));
  else if (id === 'lebkuchen') { const b = MD.makeBuilding({ w: 7, d: 6, h: 3.6, wall: 'woodCream', roof: 'roofDark', door: 1, seed: 7 }); b.traverse(o => { if (o.isMesh && o.material.map && o.material.map.image === MD.T.woodCream.image) { o.material = o.material.clone(); o.material.color.set(0xa0622a); } }); g = W.mergeStatic(b); for (let i = 0; i < 4; i++) { const cane = new THREE.Mesh(new THREE.CylinderGeometry(.12, .12, 2.2, 10), new THREE.MeshStandardMaterial({ map: MD.T.knit, roughness: .4 })); cane.position.set(-1.4 + (i % 2) * 2.8, 1.8, 3.4 + (i > 1 ? .2 : 0)); g.add(cane); } }
  else if (id === 'turm') g = MD.makeTower(7);
  else if (id === 'christbaum') g = MD.makeXmasTree(10);
  return g;
}
const builtObjs = [];
function placeBuilt(b) { const def = CAT.find(c => c.id === b.id); if (!def) return; const g = makeItem(b.id); g.position.set(b.x, W.H(b.x, b.z) - (b.id === 'haus' || b.id === 'lebkuchen' ? .2 : 0), b.z); g.rotation.y = b.r; village.add(g); const c = { x: b.x, z: b.z, r: def.rad * .75, built: true }; circles.push(c); builtObjs.push({ b, g, c }); }
S.built.forEach(placeBuilt);

// ================= UI-Helfer =================
let toastT = 0;
const TQ = []; let toastBusy = 0;
function toast(m, ms = 2600) { if (TQ.some(q => q[0] === m) || $('#toast').textContent === m && toastBusy > performance.now()) return; if (toastBusy > performance.now()) { if (TQ.length < 2) TQ.push([m, ms]); else TQ[1] = [m, ms]; return; } showToast(m, ms); }
function showToast(m, ms) { ms = Math.max(1800, Math.min(ms, isTouch ? 3400 : 4200)); const t = $('#toast'); t.textContent = m; t.classList.add('on'); toastBusy = performance.now() + ms; clearTimeout(toastT); toastT = setTimeout(() => { t.classList.remove('on'); toastBusy = 0; const n = TQ.shift(); if (n) setTimeout(() => showToast(n[0], n[1]), 250); }, ms); }
function floatText(m) { const e = document.createElement('div'); e.className = 'float'; e.textContent = m; document.body.appendChild(e); setTimeout(() => e.remove(), 1400); }
function needs() {
  let e = document.getElementById('needs');
  if (!e) { e = document.createElement('div'); e.id = 'needs'; e.style.cssText = 'display:flex;gap:6px;margin-top:5px;font-size:.62rem;align-items:center'; e.innerHTML = '<span>🍪</span><i style="flex:1;height:5px;border-radius:4px;background:#ffffff22;overflow:hidden"><b id="nfood" style="display:block;height:100%;background:#ffb347"></b></i><span>⚡</span><i style="flex:1;height:5px;border-radius:4px;background:#ffffff22;overflow:hidden"><b id="nen" style="display:block;height:100%;background:#7ad0ff"></b></i>'; const me = document.querySelector('.card.me'); if (me) me.appendChild(e); }
  const f = document.getElementById('nfood'), n = document.getElementById('nen'); if (f) f.style.width = S.food + '%'; if (n) n.style.width = S.energy + '%';
}
let needT = 0, needWarn = 0;
function updateNeeds(dt) {
  if (P.mode === 'title' || P.mode === 'ui') return;
  S.food = Math.max(0, S.food - dt / 9); S.energy = Math.max(0, S.energy - dt * (P.speed > 7 ? 1 / 5 : 1 / 14));
  needT += dt; if (needT > 1) { needT = 0; needs(); }
  needWarn -= dt; if (needWarn <= 0 && (S.food < 15 || S.energy < 15)) { needWarn = 60; toast(S.food < 15 ? '🍪 Dein Bauch knurrt! Kauf im Wichtel-Markt ein und koch dir zuhause etwas.' : '😪 Du bist müde! Leg dich zuhause ins Bett, sonst wirst du langsam.', 4200); }
}
function hud() { $('#candy').textContent = S.candy; $('#starsN').textContent = S.stars.length + '/' + W.STAR_SPOTS.length; const r = rank(), lo = RANKS[r][0], hi = RANKS[r + 1] ? RANKS[r + 1][0] : lo + 1; $('#rank').textContent = RANKS[r][1]; $('#xpbar').style.width = Math.min(100, (S.xp - lo) / (hi - lo) * 100) + '%'; $('#pname').textContent = S.name || 'Wichtel'; }
function renderTasks() { ensureDay(); $('#tasks').innerHTML = S.tasks.map(k => `<li class="${taskDone(k) ? 'ok' : ''}">${taskDone(k) ? '✅' : '⬜'} ${TASKS[k][0]} <b>${Math.min(S.tp[k] || 0, TASKS[k][1])}/${TASKS[k][1]}</b></li>`).join('') + `<li class="streak">🔥 Serie: ${S.streak} Tag${S.streak === 1 ? '' : 'e'}</li>`; }
function panel(html, cls = '') { const old = $('#panel'), p = old.cloneNode(false); old.replaceWith(p); p.className = 'panel on ' + cls; p.innerHTML = html; P.prev = P.mode === 'ui' ? P.prev : P.mode; P.mode = 'ui'; return p; }
function closePanel() { $('#panel').className = 'panel'; $('#panel').innerHTML = ''; if (P.mode === 'ui') P.mode = P.prev || 'walk'; }
window.addEventListener('click', e => { if (e.target.closest('[data-close]')) { sfx('click'); closePanel(); } });

// ================= Tutorial / Ziel-Kompass =================
const TUT = [['Lauf zur Bäckerei Zimtstern und backe Plätzchen', 'baeckerei'], ['Kauf im Bau-Laden etwas und stell es ins Dorf', 'laden'], ['Steig auf dem Landeplatz ins Wichtelmobil', 'pad'], ['Flieg durch das grüne Nordlicht-Tor zur Menschenwelt', 'portal']];
function tutTarget() { const qt = questTarget(); if (qt) return qt; if (S.tut >= TUT.length) return null; const [txt, id] = TUT[S.tut]; let pos; if (id === 'pad') pos = new THREE.Vector3(W.PAD.x, 0, W.PAD.z); else if (id === 'portal') pos = W.PORTAL.clone(); else pos = V.doors.find(d => d.id === id).pos; return { txt, pos }; }
function tutStep(n) { if (S.tut === n) { S.tut++; save(); } }

// ================= Eingabe =================
const K = {}; let joy = { x: 0, y: 0, on: false }, actionPressed = false, jumpPressed = false;
addEventListener('keydown', e => { K[e.code] = true; if (e.code === 'KeyG' && P.mode !== 'ui') useTool(); if (e.code === 'KeyC' && P.mode !== 'ui') cycleTool(); if (e.code === 'KeyL' && P.mode !== 'ui') shop(); if (e.code === 'KeyE' || e.code === 'Enter') actionPressed = true; if (e.code === 'Space') { jumpPressed = true; if (P.mode !== 'ui') e.preventDefault(); } if (e.code === 'KeyB' && P.mode === 'walk') openBuild(); if (e.code === 'KeyM') toggleMap(); if (e.code === 'KeyF') throwBall(); if (e.code === 'Escape') { if (P.mode === 'ui') closePanel(); else if (P.mode === 'build') endBuild(); } if (e.code === 'KeyR' && P.mode === 'build') BUILD.r += Math.PI / 8; });
addEventListener('keyup', e => { K[e.code] = false; });
// Kamera ziehen (Maus/Touch ausserhalb der Steuerung)
let drag = null;
const cvs = renderer.domElement;
cvs.addEventListener('pointerdown', e => { if (e.pointerType === 'touch' && e.clientX < innerWidth * .45 && e.clientY > innerHeight * .45) return; drag = { id: e.pointerId, x: e.clientX, y: e.clientY }; cvs.setPointerCapture(e.pointerId); });
cvs.addEventListener('pointermove', e => { if (!drag || drag.id !== e.pointerId) return; const dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag.x = e.clientX; drag.y = e.clientY; CAM.yaw -= dx * .006; CAM.pitch = Math.max(.05, Math.min(1.25, CAM.pitch + dy * .004)); });
cvs.addEventListener('pointerup', e => { if (drag && drag.id === e.pointerId) drag = null; });
cvs.addEventListener('wheel', e => { CAM.dist = Math.max(3.5, Math.min(16, CAM.dist + e.deltaY * .01)); }, { passive: true });
// Joystick
{
  const z = $('#joy'), k = $('#knob'); let id = null, cx = 0, cy = 0;
  const set = (x, y) => { const dx = x - cx, dy = y - cy, l = Math.min(55, Math.hypot(dx, dy)), a = Math.atan2(dy, dx); joy.x = Math.cos(a) * l / 55; joy.y = -Math.sin(a) * l / 55; k.style.transform = `translate(${Math.cos(a) * l}px,${Math.sin(a) * l}px)`; };
  z.addEventListener('pointerdown', e => { id = e.pointerId; const r = z.getBoundingClientRect(); cx = r.left + r.width / 2; cy = r.top + r.height / 2; joy.on = true; z.setPointerCapture(id); set(e.clientX, e.clientY); });
  z.addEventListener('pointermove', e => { if (e.pointerId === id) set(e.clientX, e.clientY); });
  const up = e => { if (e.pointerId !== id) return; id = null; joy.on = false; joy.x = joy.y = 0; k.style.transform = ''; }; z.addEventListener('pointerup', up); z.addEventListener('pointercancel', up);
}
$('#btnA').addEventListener('pointerdown', e => { e.preventDefault(); actionPressed = true; holdA = true; });
let holdA = false; addEventListener('pointerup', () => { holdA = false; });
$('#btnJ').addEventListener('pointerdown', e => { e.preventDefault(); jumpPressed = true; holdJ = true; });
let holdJ = false; addEventListener('pointerup', () => { holdJ = false; });
$('#btnD').addEventListener('pointerdown', e => { e.preventDefault(); holdD = true; });
$('#btnS').addEventListener('pointerdown', e => { e.preventDefault(); throwBall(); });
$('#btnT').addEventListener('pointerdown', e => { e.preventDefault(); useTool(); }); $('#btnTs').addEventListener('pointerdown', e => { e.preventDefault(); cycleTool(); }); $('#hShop').onclick = () => shop(); let holdD = false; addEventListener('pointerup', () => { holdD = false; });

// ================= Kollision =================
function collide(p, cols, circs, r = .42) {
  for (const c of cols) {
    const dx = p.x - c.x, dz = p.z - c.z; if (Math.abs(dx) > c.hw + c.hd + 2 || Math.abs(dz) > c.hw + c.hd + 2) continue;
    if (c.top !== undefined && p.y !== undefined && p.y >= topAt(c, dx, dz) - .15) continue;
    const cs = Math.cos(c.ry), sn = Math.sin(c.ry), lx = dx * cs - dz * sn, lz = dx * sn + dz * cs, ex = c.hw + r, ez = c.hd + r;
    if (Math.abs(lx) < ex && Math.abs(lz) < ez) { let nx = lx, nz = lz; if (ex - Math.abs(lx) < ez - Math.abs(lz)) nx = Math.sign(lx) * ex; else nz = Math.sign(lz) * ez; p.x = c.x + nx * cs + nz * sn; p.z = c.z - nx * sn + nz * cs; }
  }
  for (const c of circs) { const dx = p.x - c.x, dz = p.z - c.z; if (Math.abs(dx) > 6 || Math.abs(dz) > 6) continue; if (c.top !== undefined && p.y !== undefined && p.y >= c.top - .15) continue; const d = Math.hypot(dx, dz), m = c.r + r; if (d < m && d > 1e-4) { p.x = c.x + dx / d * m; p.z = c.z + dz / d * m; } }
}

// Höhe eines Hindernisses an einer Stelle (Dächer sind schräg!)
function topAt(c, dx, dz) {
  if (!c.roof) return c.top;
  const cs = Math.cos(c.ry), sn = Math.sin(c.ry), lx = dx * cs - dz * sn;
  return c.top + .3 + c.roof.rh * Math.max(0, 1 - Math.abs(lx) / c.roof.half);
}
// Worauf steht der Wichtel? Boden, Kiste, Bank, Dach …
function supportY(p, cols, circs, base) {
  let g = base;
  for (const c of cols) {
    if (c.top === undefined || c.top > 500) continue;
    const dx = p.x - c.x, dz = p.z - c.z; if (Math.abs(dx) > c.hw + c.hd || Math.abs(dz) > c.hw + c.hd) continue;
    const cs = Math.cos(c.ry), sn = Math.sin(c.ry), lx = dx * cs - dz * sn, lz = dx * sn + dz * cs;
    if (Math.abs(lx) < c.hw + .25 && Math.abs(lz) < c.hd + .25) { const h = topAt(c, dx, dz); if (p.y >= h - .6) g = Math.max(g, h); }
  }
  for (const c of circs) { if (c.top === undefined) continue; const dx = p.x - c.x, dz = p.z - c.z; if (Math.abs(dx) > c.r + .3 || Math.abs(dz) > c.r + .3) continue; if (Math.hypot(dx, dz) < c.r + .2 && p.y >= c.top - .6) g = Math.max(g, c.top); }
  return g;
}
// Kamera nicht durch Häuser
function camBlock(from, to, cols) {
  const d = to.clone().sub(from), steps = 22, pt = new THREE.Vector3(), L = d.length() + 3;
  const near = (cols || colliders).filter(c => c.top !== undefined && c.top >= 1 && Math.abs(c.x - from.x) < L + c.hw + c.hd && Math.abs(c.z - from.z) < L + c.hw + c.hd);
  for (let i = 1; i <= steps; i++) {
    pt.copy(from).addScaledVector(d, i / steps);
    for (const c of near) {
      if (c.top === undefined || c.top < 1) continue;
      const dx = pt.x - c.x, dz = pt.z - c.z; if (Math.abs(dx) > c.hw + c.hd || Math.abs(dz) > c.hw + c.hd) continue;
      const cs = Math.cos(c.ry), sn = Math.sin(c.ry), lx = dx * cs - dz * sn, lz = dx * sn + dz * cs;
      if (Math.abs(lx) < c.hw && Math.abs(lz) < c.hd && pt.y < (c.top > 500 ? 30 : topAt(c, dx, dz)) + .4) return from.clone().addScaledVector(d, Math.max(.12, (i - 1.3) / steps));
    }
  }
  return to;
}

// ================= Schneebälle =================
const balls = [];
const ballGeo = new THREE.SphereGeometry(.16, 12, 10), ballMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .8 });
function throwBall(kind = 'snow', spread = 0) {
  if (P.mode !== 'walk' && P.mode !== 'mission' && P.mode !== 'town') return;
  const yaw = player.rotation.y + spread + (spread === 0 && P.mode === 'walk' ? aimAssist() : 0), m = new THREE.Mesh(ballGeo, kind === 'schlaf' ? GEARMAT.schlaf : kind === 'feder' ? GEARMAT.feder : ballMat); m.castShadow = true; m.userData.kind = kind;
  m.position.set(P.pos.x + Math.sin(yaw) * .4, P.pos.y + 1.1, P.pos.z + Math.cos(yaw) * .4);
  m.userData.v = new THREE.Vector3(Math.sin(yaw) * 16 + P.vel.x * .5, 5, Math.cos(yaw) * 16 + P.vel.z * .5); m.userData.t = 3;
  // Zielhilfe: nächstes Ziel vor dem Wichtel automatisch anvisieren
  if (P.scene === village) {
    const fw = new THREE.Vector3(Math.sin(CAM.yaw + Math.PI), 0, Math.cos(CAM.yaw + Math.PI)); let best = null, bs = 1e9;
    const cands = targets.map(t => t.userData.root.position.clone().setY(t.userData.root.position.y + 1.6)).concat(npcs.filter(n => n.m.visible).map(n => n.m.position.clone().setY(n.m.position.y + .9)));
    for (const c of cands) { const d = c.clone().sub(m.position); const hd = Math.hypot(d.x, d.z); if (hd > 28 || hd < 1) continue; const dot = (d.x * fw.x + d.z * fw.z) / hd; if (dot < .6) continue; const sc = hd * (1.6 - dot); if (sc < bs) { bs = sc; best = c; } }
    if (best) { const d = best.clone().sub(m.position), hd = Math.hypot(d.x, d.z), t = hd / 17; m.userData.v.set(d.x / t, (d.y + .5 * 14 * t * t) / t, d.z / t); player.rotation.y = Math.atan2(d.x, d.z); }
  }
  else if (P.mode === 'mission' && ((MS.cat && MS.catState !== 'sleep') || (MS.dog && MS.dogState !== 'sleep' && MS.dogState !== 'back'))) { const an = (MS.dog && MS.dogState !== 'sleep' && MS.dogState !== 'back' && (MS.catState === 'sleep' || MS.dog.position.distanceTo(P.pos) < MS.cat.position.distanceTo(P.pos))) ? MS.dog : MS.cat; const c = an.position.clone().setY(2); const d = c.sub(m.position), hd = Math.hypot(d.x, d.z); if (hd < 30) { const t = hd / 17; m.userData.v.set(d.x / t, (d.y + .5 * 14 * t * t) / t, d.z / t); player.rotation.y = Math.atan2(d.x, d.z); } }
  if (spread) m.userData.v.applyAxisAngle(new THREE.Vector3(0, 1, 0), spread);
  P.scene.add(m); balls.push(m); P.throwT = .35; sfx('jump'); if (P.mode === 'mission') MS.noise += kind === 'snow' ? 10 : 3;
}
function updateBalls(dt) {
  for (let i = balls.length - 1; i >= 0; i--) {
    const b = balls[i], v = b.userData.v; v.y -= 14 * dt; b.position.addScaledVector(v, dt); b.userData.t -= dt;
    let hit = false; const gy = P.scene === village ? W.H(b.position.x, b.position.z) : 0;
    if (b.position.y < gy + .1) hit = true;
    if (b.userData.fromNpc) { if (b.position.distanceTo(P.pos.clone().setY(P.pos.y + .7)) < .8) { hit = true; P.cheer = 0; P.vy = 3; sfx('fail'); toast('❄️ Erwischt! Schneeballschlacht!', 1500); } }
    else if (P.scene === village) {
      for (const n of npcs) if (n.m.visible && n.m.position.distanceTo(b.position.clone().setY(b.position.y - .8)) < .7) { hit = true; n.hitT = 1.2; n.wait = 1.5; { const tx = ['Hey! Na warte!', 'Hihi, getroffen!', 'Das gibt Revanche!', 'Brrr, kalt!'][Math.floor(Math.random() * 4)]; say(n, tx); n.greetT = 8; if (Math.random() < .5) setTimeout(() => { if (P.mode === 'walk' && n.m.visible) { const b = new THREE.Mesh(ballGeo, ballMat); b.position.copy(n.m.position).setY(n.m.position.y + 1.4); const v = P.pos.clone().sub(b.position); v.y += 3; b.userData.v = v.normalize().multiplyScalar(13); b.userData.v.y += 2.5; b.userData.t = 2.2; b.userData.fromNpc = true; P.scene.add(b); balls.push(b); } }, 900); } addXP(1); QUEST && QUEST.ev('hitnpc', n.d.n); }
      for (const t of [...targets]) { const rp = t.userData.root.position; if (t.userData.root.visible && Math.hypot(rp.x - b.position.x, rp.z - b.position.z) < 1.1 && Math.abs(rp.y + 1.6 - b.position.y) < 1.1) { hit = true; QUEST && QUEST.ev('target', t); } }
      for (const c of colliders) { const dx = b.position.x - c.x, dz = b.position.z - c.z, cs = Math.cos(c.ry), sn = Math.sin(c.ry), lx = dx * cs - dz * sn, lz = dx * sn + dz * cs; if (Math.abs(lx) < c.hw && Math.abs(lz) < c.hd && b.position.y < (c.top > 500 ? 30 : topAt(c, dx, dz))) { hit = true; break; } }
    }
    const kd = b.userData.kind || 'snow';
    if (P.mode === 'mission' && MS.dog && MS.dogState !== 'sleep' && b.position.distanceTo(MS.dog.position.clone().setY(2)) < 3) { hit = true; gearHit('dog', kd); }
    if (P.mode === 'mission' && MS.cat && b.position.distanceTo(MS.cat.position.clone().setY(1.5)) < 2.6) { hit = true; gearHit('cat', kd); }
    if (P.mode === 'mission' && MS.par && MS.par.visible && Math.hypot(b.position.x - MS.par.position.x, b.position.z - MS.par.position.z) < 2.4 && b.position.y < 14) { hit = true; gearHit('par', kd); }
    if (hit || b.userData.t < 0) { FX.emit(b.position, 14, { speed: 2.5, life: .7, size: .35, grav: 6 }); P.scene.remove(b); balls.splice(i, 1); }
  }
}
const targets = [];
let QUEST = null;

// ================= Interaktion =================
let near = null;
function findNear() {
  if (P.mode === 'walk') {
    { const qn = questNpc(); let best = null, bd = 2.6; for (const n of npcs) { const dd = n.m.position.distanceTo(P.pos) - (n.d.n === qn ? 1.2 : 0); if (n.m.visible !== false && dd < bd) { bd = dd; best = n; } } if (best) return { t: 'npc', n: best, label: (best.d.n === qn ? '💬 ' : '') + 'Mit ' + best.d.n + ' reden' }; }
    { const e = exploreNear() || sledNear() || snowmanNear() || skateNear() || catNear(); if (e) return e; }
    for (const d of V.doors) if (d.job && P.pos.distanceTo(d.pos) < 3.2) return { t: 'door', d, label: INSIDE_JOB[d.id] ? d.name + ' betreten' : (JOBLABEL[d.job] ? d.name + ': ' + JOBLABEL[d.job] : d.name) };
    for (const n of npcs) if (n.m.position.distanceTo(P.pos) < 2.4) return { t: 'npc', n, label: 'Mit ' + n.d.n + ' reden' };
    if (Math.hypot(P.pos.x - W.PAD.x, P.pos.z - W.PAD.z) < 5.5) return { t: 'mobil', label: 'Ins Wichtelmobil steigen' };
    if (hay.length) for (const h of hay) if (h.position.distanceTo(P.pos) < 2) return { t: 'hay', h, label: 'Futter aufheben' };
  } else if (P.mode === 'tfly' && TOWN) {
    const gy = supportY(new THREE.Vector3(TF.m.position.x, 999, TF.m.position.z), TOWN.colliders, TOWN.circles, 0); if (TF.m.position.y - gy < 16) return { t: 'tland', label: 'Hier landen' };
  } else if (P.mode === 'bus' && BUS.ph === 'stop') { return { t: 'busout', label: 'Hier aussteigen' };
  } else if (P.mode === 'town' && TOWN) {
    if (QP.has('haus') && TOWN.doors) { let best = null, bd = 3.2; for (const d of TOWN.doors) { const dd = Math.hypot(d[0] * 6.3 - P.pos.x, d[1] * 6.3 - P.pos.z); if (dd < bd) { bd = dd; best = d; } } if (best) return { t: 'sethome', d: best, label: '🏠 Hier wohnt Micha (nur auf diesem Handy speichern)' }; }
    if (TF.m && TF.m.parent === TOWN.scene && TF.m.position.distanceTo(P.pos) < 5) return { t: 'tboard', label: 'Ins Wichtelmobil steigen und frei fliegen' };
    for (const h of TOWN.houses) if (Math.hypot(P.pos.x - h.pos.x, P.pos.z - h.pos.z) < 2.4) return { t: 'kidhouse', h, label: 'Durch die Wichteltür: ' + h.name };
    if (Math.hypot(P.pos.x - TOWN.pad.x, P.pos.z - TOWN.pad.z) < 4.5) return { t: 'order', label: orderT > 0 ? 'Wichtelmobil kommt …' : 'Wichtelmobil bestellen (5 Zuckerstangen)' };
  } else if (P.mode === 'inside' && IN) {
    if (IN.spots) for (const sp of IN.spots) if (Math.hypot(P.pos.x - sp.pos.x, P.pos.z - sp.pos.z) < 1.3) return { t: 'spot', s: sp, label: sp.label };
    if (Math.hypot(P.pos.x - IN.station.x, P.pos.z - IN.station.z) < 1.5) return { t: 'station', label: IN.stationLabel };
    if (Math.hypot(P.pos.x - IN.exit.x, P.pos.z - IN.exit.z) < 1.6) return { t: 'out', label: 'Nach draussen gehen' };
    if (IN.owner && IN.owner.m.position.distanceTo(P.pos) < 2.2) { const n = npcs.find(x => x.d.n === IN.owner.d.n); if (n) return { t: 'npc', n, label: 'Mit ' + n.d.n + ' reden' }; }
  } else if (P.mode === 'fly') {
    if (Math.hypot(mobil.position.x - W.PAD.x, mobil.position.z - W.PAD.z) < 14 && mobil.position.y < 30) return { t: 'land', label: 'Landen' };
  } else if (P.mode === 'mission') {
    for (const k of MS.todo) { const s = MS.kh.spots[k]; if (!MS.done.includes(k) && Math.hypot(P.pos.x - s.pos.x, P.pos.z - s.pos.z) < 3.6) return { t: 'prank', k, label: 'Halten: ' + s.name }; }
    if (MS.done.length === MS.todo.length && Math.hypot(P.pos.x - MS.kh.exit.x, P.pos.z - MS.kh.exit.z) < 3.5) return { t: 'exit', label: 'Durch die Wichteltür verschwinden' };
  }
  return null;
}
const JOBLABEL = { shop: 'Einkaufen', bake: 'Plätzchen backen', toy: 'Spielzeug bauen', school: 'Unterricht', post: 'Wunschzettel sortieren', stall: 'Rentiere füttern', cafe: 'Kakao kaufen', build: 'Bau-Laden', home: 'Kleiderschrank', rathaus: 'Tagesaufgaben', lib: 'Wichtel-Wissen lesen', talk: 'Besuchen' };
function interact(n) {
  sfx('click');
  if (n.t === 'door') { if (INSIDE_JOB[n.d.id]) enterBuilding(n.d); else JOBS[n.d.job] && JOBS[n.d.job](n.d); }
  else if (n.t === 'spot') spotAct(n.s);
  else if (n.t === 'cr' || n.t === 'di' || n.t === 'fish') exploreAct(n);
  else if (n.t === 'sled') startSled();
  else if (n.t === 'skate') startSkate();
  else if (n.t === 'cat') petCat(n.A);
  else if (n.t === 'snowman') snowmanGame();
  else if (n.t === 'station') JOBS[INSIDE_JOB[IN.door.id]](IN.door);
  else if (n.t === 'out') exitBuilding();
  else if (n.t === 'npc' && questTalk(n.n.d.n)) { if (!n.n.talkedToday) { n.n.talkedToday = true; progress('talk'); } }
  else if (n.t === 'npc') { const line = n.n.d.say[Math.floor(Math.random() * n.n.d.say.length)]; panel(`<h2>${n.n.d.n}</h2><p class="say">«${line}»</p><button class="btn" data-close>Tschüss!</button>`); if (!n.n.talkedToday) { n.n.talkedToday = true; progress('talk'); addXP(2); } }
  else if (n.t === 'mobil') travelMenu();
  else if (n.t === 'sethome') { try { localStorage.setItem('wl_home_' + TOWN.dest.id, JSON.stringify(n.d)); } catch (e) { } delete TOWNS[TOWN.dest.id]; sfx('star'); toast('🏠 Gespeichert – nur auf diesem Handy. Lade das Spiel neu (ohne ?haus=1), dann ist hier Michas Haus.', 6000); }
  else if (n.t === 'tboard') startTownFly(false);
  else if (n.t === 'tland') landTownFly();
  else if (n.t === 'busout') busExit();
  else if (n.t === 'kidhouse') { n.h.done = true; startMission({ town: TOWN, pos: P.pos.clone(), variant: n.h.variant }); }
  else if (n.t === 'order') { if (orderT > 0) return; if (S.candy < 5) { toast('Du brauchst 5 Zuckerstangen für die Bestellung.'); return; } addCandy(-5); orderT = 8; toast('📞 Wichtelmobil bestellt! Es landet in 8 Sekunden.'); }
  else if (n.t === 'land') land();
  else if (n.t === 'hay') { village.remove(n.h); hay.splice(hay.indexOf(n.h), 1); sfx('coin'); if (!hay.length) { clearTimeout(hayTimer); addCandy(14); addXP(14); progress('stall'); toast('🦌 Alle Rentiere sind satt! Danke!'); S.jobs++; save(); } else toast('Noch ' + hay.length + ' Futter übrig'); }
  else if (n.t === 'exit') endMission(true);
}

// ================= Begehbare Häuser =================
const INSIDE_JOB = { markt: 'shop', baeckerei: 'bake', werkstatt: 'toy', schule: 'school', post: 'post', cafe: 'cafe', bib: 'lib', home: 'home' };
const ROOMS = {}; let IN = null;
function enterBuilding(d) {
  fade(() => {
    IN = ROOMS[d.id] || (ROOMS[d.id] = W.buildInterior(d.id, d.name)); IN.door = d; IN.scene.environment = ENV;
    village.remove(player); IN.scene.add(player); P.scene = IN.scene; P.mode = 'inside'; placeFurnAll(); P.pos.copy(IN.spawn); P.vel.set(0, 0, 0); P.vy = 0; player.rotation.y = Math.PI; CAM.yaw = 0; CAM.pitch = .55; CAM.dist = 4.2; FX.move(IN.scene);
    $('#quest').style.display = 'none'; sfx('bell');
    // Besitzer/in steht drinnen bei der Arbeit (z. B. Frau Post am Schalter)
    { const od = NPCS.find(x => x.home === d.id && !x.stay); if (od && d.id !== 'home') { if (!IN.owner) { const m = MD.makeWichtel({ coat: od.coat, hat: od.hat, beard: od.beard, female: od.female }); m.position.copy(IN.host); IN.scene.add(m); IN.owner = { m, d: od }; IN.anim.push((t, dt) => { const o = IN.owner, a = Math.atan2(P.pos.x - o.m.position.x, P.pos.z - o.m.position.z); o.m.rotation.y += Math.atan2(Math.sin(a - o.m.rotation.y), Math.cos(a - o.m.rotation.y)) * Math.min(1, dt * 3); MD.animateWichtel(o.m, dt, 0, { talk: P.pos.distanceTo(o.m.position) < 3 }); if (o.bubT > 0) { o.bubT -= dt; if (o.bubT <= 0 && o.bub) { o.m.remove(o.bub); o.bub = null; } } }); IN.colliders.push({ x: IN.host.x, z: IN.host.z, hw: .4, hd: .4, ry: 0 }); }
      setTimeout(() => { if (IN && IN.owner) say(IN.owner, (od.say && od.say[Math.floor(Math.random() * od.say.length)]) || 'Hoi ' + S.name + '!'); }, 600); } }
    if (d.id === 'home') setTimeout(() => toast('🏠 Zuhause! Kühlschrank, Herd, Esstisch und Bett warten auf dich.', 3500), 400);
    if (d.id === 'markt') { S.bag = {}; setTimeout(() => toast('🛒 Willkommen im Wichtel-Markt! Geh zu einem Regal und tippe ✋, dann an die Kasse.', 4200), 400); }
    if (d.id === 'baeckerei' && S.food < 80 && (!S.lastSnack || Date.now() - S.lastSnack > 120000)) { S.lastSnack = Date.now(); S.food = Math.min(100, S.food + 30); setTimeout(() => toast('🍪 Oma Zimt schenkt dir einen warmen Zimtstern. Mmmh!', 3500), 400); needs(); }
  });
}
function exitBuilding() {
  if (FU.on) endFurn();
  if (IN && IN.door && IN.door.id === 'markt' && bagN()) { S.bag = {}; sfx('fail'); toast('🚨 Piep piep piep! Du hast nicht bezahlt. Die Sachen bleiben im Laden.', 3800); }
  fade(() => { IN.scene.remove(player); village.add(player); P.scene = village; P.mode = 'walk'; const d = IN.door; P.pos.set(d.pos.x, W.H(d.pos.x, d.pos.z), d.pos.z); player.rotation.y = d.ry; CAM.yaw = d.ry + Math.PI; CAM.dist = 7.5; FX.move(village); $('#quest').style.display = ''; IN = null; });
}

// ================= Jobs / Minispiele =================
const JOBS = {};
JOBS.bake = () => {
  let round = 0, total = 0, pos = 0, dir = 1, raf, zone = Math.max(.12, .26 - rank() * .025), z0 = .3 + Math.random() * .4, speed = 1 + rank() * .15;
  const p = panel(`<h2>🍪 Plätzchen backen</h2><p>Stopp die Nadel im goldenen Bereich, dann sind die Plätzchen perfekt!</p><div class="meter"><div class="zone" id="bz"></div><div class="needle" id="bn"></div></div><p id="bmsg" class="big">Blech 1/5</p><button class="btn" id="bgo">Jetzt aus dem Ofen!</button><button class="btn ghost" data-close>Abbrechen</button>`);
  const setZone = () => { z0 = .1 + Math.random() * (.8 - zone); $('#bz').style.left = z0 * 100 + '%'; $('#bz').style.width = zone * 100 + '%'; }; setZone();
  let last = performance.now(); const loop = n => { const dt = (n - last) / 1000; last = n; pos += dir * dt * .9 * speed; if (pos > 1) { pos = 1; dir = -1; } if (pos < 0) { pos = 0; dir = 1; } const e = $('#bn'); if (!e) return; e.style.left = pos * 100 + '%'; raf = requestAnimationFrame(loop); }; raf = requestAnimationFrame(loop);
  const hit = () => { const c = z0 + zone / 2, d = Math.abs(pos - c); let pts = 0, m; if (d < zone * .18) { pts = 4; m = 'Perfekt goldbraun! ⭐'; } else if (d < zone / 2) { pts = 2; m = 'Gut gebacken!'; } else { m = pos < c ? 'Noch roh …' : 'Angebrannt! 🔥'; } total += pts; round++; sfx(pts ? 'coin' : 'fail'); $('#bmsg').textContent = m; if (round >= 5) { cancelAnimationFrame(raf); setTimeout(() => { closePanel(); addCandy(total + 2); addXP(12 + total); progress('bake'); S.jobs++; save(); toast('🍪 ' + total + ' Punkte beim Backen!'); tutStep(0); }, 900); } else { setTimeout(() => { if ($('#bmsg')) $('#bmsg').textContent = 'Blech ' + (round + 1) + '/5'; setZone(); }, 700); } };
  $('#bgo').onclick = hit; P.uiAction = hit;
};
JOBS.toy = () => {
  const PARTS = ['🪵', '🔩', '🎨', '🎀', '⚙️', '🧸', '🚂', '🪀', '🧩'], TOYS = ['Holzeisenbahn', 'Teddybär', 'Kreisel', 'Puppenhaus', 'Roboter', 'Schaukelpferd'];
  let toy = 0, score = 0, seq, pos;
  const p = panel(`<h2>🧸 Spielzeug-Werkstatt</h2><p id="tmsg">Merk dir die Reihenfolge der Teile!</p><div id="tseq" class="seq"></div><div id="tbtn" class="grid3"></div><button class="btn ghost" data-close>Abbrechen</button>`);
  const next = () => { const n = 3 + Math.min(4, rank()) + Math.min(toy, 2); seq = []; while (seq.length < n) seq.push(PARTS[Math.floor(Math.random() * PARTS.length)]); pos = 0; $('#tmsg').textContent = 'Bauplan für: ' + TOYS[Math.floor(Math.random() * TOYS.length)] + ' (merken!)'; $('#tseq').innerHTML = seq.map(s => `<span>${s}</span>`).join(''); $('#tbtn').innerHTML = ''; setTimeout(() => { if (!$('#tseq')) return; $('#tseq').innerHTML = seq.map(() => '<span>❔</span>').join(''); $('#tmsg').textContent = 'Jetzt zusammenbauen!'; $('#tbtn').innerHTML = PARTS.map(s => `<button class="tile">${s}</button>`).join(''); }, 1600 + n * 350); };
  p.addEventListener('click', e => { const b = e.target.closest('.tile'); if (!b) return; if (b.textContent === seq[pos]) { $('#tseq').children[pos].textContent = seq[pos]; pos++; sfx('click'); if (pos === seq.length) { score += 5; toy++; sfx('ok'); if (toy >= 3) { setTimeout(() => { closePanel(); addCandy(score + 3); addXP(15 + score); progress('toy'); S.jobs++; save(); toast('🧸 3 Spielzeuge gebaut!'); }, 600); } else setTimeout(next, 700); } } else { sfx('fail'); $('#tmsg').textContent = 'Falsches Teil! Nochmal von vorn.'; score = Math.max(0, score - 1); pos = 0; [...$('#tseq').children].forEach(c => c.textContent = '❔'); } });
  next();
};
const QUIZ = [['Wann schlafen Wichtel meistens?', 'Am Tag', 'In der Nacht', 'Nie', 0], ['Was passiert, wenn ein Mensch einen Wichtel berührt (laut Legende)?', 'Er verliert seine Zauberkraft', 'Er wird grösser', 'Er wird unsichtbar', 0], ['Wie viele Kerzen hat ein Adventskranz?', '3', '4', '6', 1], ['Was frisst ein Rentier am liebsten im Winter?', 'Flechten und Moos', 'Fisch', 'Schokolade', 0], ['Wie heisst die Hauptstadt der Schweiz (Bundesstadt)?', 'Zürich', 'Bern', 'Genf', 1], ['12 Wichtel backen je 5 Plätzchen. Wie viele sind es?', '50', '60', '70', 1], ['Wo wohnt der Weihnachtsmann der Legende nach?', 'Am Nordpol', 'In Australien', 'Auf dem Mond', 0], ['Was ist ein Polarlicht?', 'Leuchten am Himmel', 'Eine Taschenlampe', 'Ein Eis', 0], ['Welches Tier lebt am Nordpol?', 'Pinguin', 'Eisbär', 'Känguru', 1], ['Wann ist Heiligabend?', '24. Dezember', '6. Dezember', '31. Dezember', 0], ['Was bringt der Samichlaus am 6. Dezember in der Schweiz?', 'Nüsse, Mandarinen, Lebkuchen', 'Ostereier', 'Feuerwerk', 0], ['48 Geschenke auf 6 Schlitten verteilt. Wie viele pro Schlitten?', '6', '8', '9', 1], ['Wie viele Tage hat der Dezember?', '30', '31', '28', 1], ['Was braucht ein Schneemann als Nase?', 'Rüebli', 'Gurke', 'Banane', 0], ['Wie heisst der Monat nach Dezember?', 'Februar', 'Januar', 'November', 1], ['Welche Farbe hat die Mütze eines klassischen Wichtels?', 'Rot', 'Gelb', 'Lila', 0], ['Was ist 7 × 8?', '54', '56', '64', 1], ['Wo baut man eine Wichteltür hin?', 'An die Wand, unten', 'Aufs Dach', 'In den Kühlschrank', 0], ['Wie lange dauert die Polarnacht am Nordpol ungefähr?', 'Ein Tag', 'Etwa ein halbes Jahr', 'Eine Woche', 1], ['Welches Gewürz ist in Zimtsternen?', 'Pfeffer', 'Zimt', 'Salz', 1], ['Welcher Kontinent liegt am Südpol?', 'Antarktis', 'Arktis', 'Afrika', 0], ['Was ist 125 + 75?', '190', '200', '210', 1], ['Wie heisst Schnee, der vom Wind verweht wird?', 'Schneewehe', 'Schneesuppe', 'Schneeball', 0], ['Was machen Wichtel in der Nacht bei Kindern?', 'Streiche und Überraschungen', 'Hausaufgaben', 'Rasen mähen', 0], ['Wie viele Beine hat ein Rentier?', '2', '4', '6', 1], ['Was ist kälter?', '-5 Grad', '-20 Grad', '0 Grad', 1], ['Welche Form hat eine Schneeflocke meistens?', 'Sechseckig', 'Dreieckig', 'Rund', 0], ['Wie viele Minuten hat eine Stunde?', '100', '60', '30', 1], ['Was ist Milchreis?', 'Reis in Milch gekocht', 'Reis mit Käse', 'Milch aus Reisfeldern', 0], ['Welche Zahl kommt nach 999?', '1000', '9100', '1001', 0]];
JOBS.school = () => {
  const qs = QUIZ.slice().sort(() => Math.random() - .5).slice(0, 5); let i = 0, right = 0;
  const p = panel(`<h2>🎓 Wichtel-Akademie</h2><p id="qn"></p><p class="q" id="qq"></p><div id="qa" class="answers"></div><button class="btn ghost" data-close>Pause</button>`);
  const show = () => { const q = qs[i]; $('#qn').textContent = 'Frage ' + (i + 1) + ' von 5'; $('#qq').textContent = q[0]; $('#qa').innerHTML = [1, 2, 3].map(k => `<button class="ans" data-k="${k - 1}">${q[k]}</button>`).join(''); };
  p.addEventListener('click', e => { const b = e.target.closest('.ans'); if (!b || b.disabled) return; const q = qs[i], ok = +b.dataset.k === q[4]; [...$('#qa').children].forEach((x, k) => { x.disabled = true; if (k === q[4]) x.classList.add('right'); }); if (ok) { right++; sfx('coin'); } else { b.classList.add('wrong'); sfx('fail'); } setTimeout(() => { i++; if (i < 5) show(); else { closePanel(); addCandy(right * 3); addXP(8 + right * 6); progress('school'); S.jobs++; save(); toast('🎓 ' + right + ' von 5 richtig!'); } }, 1000); });
  show();
};
const WISHES = [['Ich wünsche mir einen Fussball', 'Sport'], ['Bitte ein Buch über Dinosaurier', 'Bücher'], ['Eine Tüte Gummibärchen', 'Süsses'], ['Ein ferngesteuertes Auto', 'Spielzeug'], ['Neue Skier', 'Sport'], ['Ein Comic-Heft', 'Bücher'], ['Schoggi! Ganz viel Schoggi!', 'Süsses'], ['Ein Lego-Set', 'Spielzeug'], ['Einen Schlitten', 'Sport'], ['Ein Rätselbuch', 'Bücher'], ['Lebkuchen mit Zuckerguss', 'Süsses'], ['Eine Puppe', 'Spielzeug'], ['Ein Unihockey-Stock', 'Sport'], ['Ein Detektiv-Roman', 'Bücher'], ['Zuckerstangen', 'Süsses'], ['Einen Kreisel', 'Spielzeug'], ['Schlittschuhe', 'Sport'], ['Ein Märchenbuch', 'Bücher'], ['Mandarinen und Nüsse', 'Süsses'], ['Ein Puzzle mit 1000 Teilen', 'Spielzeug']];
JOBS.post = () => {
  let t = 25, score = 0, cur, timer; const cats = ['Spielzeug', 'Bücher', 'Süsses', 'Sport'];
  const p = panel(`<h2>✉️ Wunschzettel-Post</h2><p>Sortiere so viele Briefe wie möglich! <b id="pt">25</b> s</p><div class="letter" id="pl"></div><div class="grid2">${cats.map(c => `<button class="ans" data-c="${c}">${c}</button>`).join('')}</div><p class="big" id="ps">0 Briefe</p><button class="btn ghost" data-close>Abbrechen</button>`);
  const next = () => { cur = WISHES[Math.floor(Math.random() * WISHES.length)]; $('#pl').textContent = '«' + cur[0] + '»'; };
  p.addEventListener('click', e => { const b = e.target.closest('[data-c]'); if (!b || t <= 0) return; if (b.dataset.c === cur[1]) { score++; sfx('coin'); $('#ps').textContent = score + ' Briefe'; } else { sfx('fail'); t = Math.max(0, t - 2); } next(); });
  timer = setInterval(() => { if (!$('#pt')) { clearInterval(timer); return; } t--; $('#pt').textContent = t; if (t <= 0) { clearInterval(timer); closePanel(); addCandy(score); addXP(6 + score * 2); progress('post'); S.jobs++; save(); toast('✉️ ' + score + ' Briefe sortiert!'); } }, 1000);
  next();
};
let hay = [], hayTimer = 0;
JOBS.stall = () => {
  if (hay.length) { toast('Sammle zuerst das restliche Futter!'); return; }
  panel(`<h2>🦌 Rentierstall</h2><p class="say">«Die Rentiere haben Hunger! Sammle die 6 leuchtenden Futterbündel rund um den Stall. Du hast 90 Sekunden.»</p><button class="btn" id="hs">Los geht's!</button><button class="btn ghost" data-close>Später</button>`);
  $('#hs').onclick = () => {
    closePanel();
    for (let i = 0; i < 6; i++) { const a = Math.random() * Math.PI * 2, d = 8 + Math.random() * 16, x = 40 + Math.cos(a) * d, z = 18 + Math.sin(a) * d; const h = MD.makeHay(); h.scale.setScalar(.6); h.position.set(x, W.H(x, z), z); const glow = new THREE.Mesh(new THREE.RingGeometry(.7, .9, 24), new THREE.MeshBasicMaterial({ color: 0xffd27a, transparent: true, opacity: .8 })); glow.rotation.x = -Math.PI / 2; glow.position.y = .05; h.add(glow); village.add(h); hay.push(h); }
    toast('Finde 6 Futterbündel!'); hayTimer = setTimeout(() => { hay.forEach(h => village.remove(h)); if (hay.length) toast('Zeit um! Versuch es nochmal.'); hay = []; }, 90000);
  };
};
let kakaoT = 0;
JOBS.cafe = () => {
  const p = panel(`<h2>☕ Kakao-Café</h2><p class="say">«Hereinspaziert! Was darf's sein?»</p><div class="shop"><button class="buy" data-b="kakao">☕ Heisser Kakao<br><small>Schneller laufen und fliegen (2 Min)</small><b>8 🍬</b></button><button class="buy" data-b="lebkuchen">🍪 Lebkuchen<br><small>+15 Erfahrung</small><b>6 🍬</b></button><button class="buy" data-b="milchreis">🍚 Milchreis mit Zimt<br><small>+40 Erfahrung</small><b>15 🍬</b></button></div><button class="btn ghost" data-close>Tschüss</button>`);
  p.addEventListener('click', e => { const b = e.target.closest('.buy'); if (!b) return; const k = b.dataset.b, price = { kakao: 8, lebkuchen: 6, milchreis: 15 }[k]; if (S.candy < price) { sfx('fail'); toast('Zu wenig Zuckerstangen!'); return; } addCandy(-price); sfx('coin'); progress('cafe'); S.food = Math.min(100, S.food + (k === 'milchreis' ? 70 : 35)); if (k === 'kakao') { kakaoT = 120; toast('☕ Mmmh! Du bist jetzt superschnell.'); } else { addXP(k === 'lebkuchen' ? 15 : 40); toast('😋 Lecker! Dein Bauch ist wieder voller.'); } needs(); });
};
JOBS.rathaus = () => {
  ensureDay(); const all = S.tasks.every(taskDone);
  const p = panel(`<h2>🏛️ Rathaus</h2><p class="say">«Hallo ${S.name || 'Wichtel'}! Das sind deine Aufgaben für heute:»</p><ul class="tl">${S.tasks.map(k => `<li>${taskDone(k) ? '✅' : '⬜'} ${TASKS[k][0]} (${Math.min(S.tp[k] || 0, TASKS[k][1])}/${TASKS[k][1]})</li>`).join('')}</ul><p>🔥 Serie: <b>${S.streak}</b> Tage · Rang: <b>${RANKS[rank()][1]}</b> · Streiche: <b>${S.missions}</b></p>${all && !S.tclaimed ? '<button class="btn" id="claim">Belohnung abholen (40 🍬 + Bonus)</button>' : ''}<button class="btn ghost" data-close>Danke!</button>`);
  const c = $('#claim'); if (c) c.onclick = () => { const y = new Date(Date.now() - 864e5), yk = y.getFullYear() + '-' + (y.getMonth() + 1) + '-' + y.getDate(); S.streak = S.lastDone === yk ? S.streak + 1 : 1; S.lastDone = today(); S.tclaimed = true; const bonus = Math.min(50, S.streak * 5); addCandy(40 + bonus); addXP(30 + bonus); sfx('rank'); closePanel(); toast('🏆 Belohnung: ' + (40 + bonus) + ' Zuckerstangen! Serie: ' + S.streak); renderTasks(); };
};
const FACTS = ['Wichtel kommen aus alten Geschichten aus Skandinavien. Dort heissen sie Tomte oder Nisse.', 'Eine Wichteltür ist nur etwa 10 Zentimeter hoch. Wichtel kommen nachts hindurch.', 'Laut Legende darf ein Wichtel nie von Menschen berührt werden, sonst verliert er seine Zauberkraft.', 'Am Nordpol geht im Winter die Sonne monatelang nicht auf. Das nennt man Polarnacht.', 'Rentiere sind die einzigen Hirsche, bei denen auch die Weibchen ein Geweih tragen.', 'Polarlichter entstehen, wenn Teilchen der Sonne auf die Luft hoch über der Erde treffen.', 'Eisbären haben schwarze Haut unter ihrem hellen Fell. So speichern sie Wärme.', 'Wichtel lieben Milchreis mit Zimt und Zucker. Das ist sozusagen ihr Lieblingsessen.', 'In der Schweiz kommt am 6. Dezember der Samichlaus mit dem Schmutzli.', 'Schneeflocken haben fast immer sechs Arme. Keine sieht genau gleich aus wie eine andere.', 'Der Adventskranz wurde 1839 von Johann Hinrich Wichern erfunden. Er hatte am Anfang sogar über 20 Kerzen!', 'Ein Rentier kann im Schnee bis zu 80 Kilometer pro Stunde schnell rennen.'];
JOBS.lib = () => {
  const p = panel(`<h2>📚 Bibliothek</h2><p>Lies das Wichtel-Wissen. Jede neue Seite gibt Erfahrung.</p><div class="facts">${FACTS.map((f, i) => `<button class="fact ${S.facts.includes(i) ? 'read' : ''}" data-i="${i}">${S.facts.includes(i) ? '📖 ' + f : '📕 Seite ' + (i + 1) + ' lesen'}</button>`).join('')}</div><button class="btn ghost" data-close>Zuklappen</button>`, 'wide');
  p.addEventListener('click', e => { const b = e.target.closest('.fact'); if (!b) return; const i = +b.dataset.i; if (!S.facts.includes(i)) { S.facts.push(i); addXP(6); sfx('coin'); } b.classList.add('read'); b.textContent = '📖 ' + FACTS[i]; save(); });
};
JOBS.talk = d => { panel(`<h2>${d.name}</h2><p class="say">«Hallo! Hier werden kranke Wichtel wieder gesund. Zum Glück ist heute niemand krank. Trink genug Kakao und zieh die Mütze an, dann bleibst du fit!»</p><button class="btn" data-close>Mach ich!</button>`); };
const HATS = [[0xc4161c, 'Rot', 0], [0x2f8a4e, 'Grün', 0], [0x2a6ad8, 'Blau', 1], [0xd8a62a, 'Gold', 2], [0x8a3ad8, 'Lila', 2], ['stripes', 'Geringelt', 3], [0x1f1f1f, 'Schwarz', 4]];
const COATS = [['coatRed', 'Rot', 0], ['coatGreen', 'Grün', 0], ['coatBlue', 'Blau', 1]];
JOBS.home = () => {
  const r = rank();
  const p = panel(`<h2>🏠 Dein Wichtelhaus</h2><h3>Mütze</h3><div class="sw">${HATS.map(([c, n, rr]) => `<button class="opt ${S.hat === c ? 'on' : ''}" data-hat="${c}" ${rr > r ? 'disabled' : ''}>${n}${rr > r ? '<br><small>🔒 ' + RANKS[rr][1] + '</small>' : ''}</button>`).join('')}</div><h3>Mantel</h3><div class="sw">${COATS.map(([c, n, rr]) => `<button class="opt ${S.coat === c ? 'on' : ''}" data-coat="${c}" ${rr > r ? 'disabled' : ''}>${n}${rr > r ? '<br><small>🔒 ' + RANKS[rr][1] + '</small>' : ''}</button>`).join('')}</div><h3>Bart</h3><div class="sw"><button class="opt ${!S.beard ? 'on' : ''}" data-beard="0">Ohne</button><button class="opt ${S.beard ? 'on' : ''}" data-beard="1">Mit Bart</button></div><button class="btn" data-close>Fertig</button>`, 'wide');
  p.addEventListener('click', e => { const b = e.target.closest('.opt'); if (!b || b.disabled) return; if (b.dataset.hat) S.hat = b.dataset.hat === 'stripes' ? 'stripes' : +b.dataset.hat; if (b.dataset.coat) S.coat = b.dataset.coat; if (b.dataset.beard) S.beard = b.dataset.beard === '1'; save(); makePlayer(); village.add(player); sfx('click'); [...b.parentNode.children].forEach(x => x.classList.toggle('on', x === b)); });
};
JOBS.build = () => openBuild();

// ================= Bauen =================
const BUILD = { item: null, ghost: null, r: 0, ok: false };
function openBuild() {
  if (P.mode !== 'walk' && P.mode !== 'ui') return; const r = rank();
  const p = panel(`<h2>🔨 Bau-Laden</h2><p>Kauf etwas und stell es irgendwo im Dorf auf. Du hast <b>${S.candy} 🍬</b>.</p><div class="shop">${CAT.map(c => `<button class="buy" data-id="${c.id}" ${c.r > r ? 'disabled' : ''}>${c.n}<b>${c.p} 🍬</b>${c.r > r ? '<small>🔒 ab ' + RANKS[c.r][1] + '</small>' : ''}</button>`).join('')}</div><button class="btn ghost" id="demol">Etwas in der Nähe abbauen (50% zurück)</button><button class="btn ghost" data-close>Schliessen</button>`, 'wide');
  p.addEventListener('click', e => { const b = e.target.closest('.buy'); if (b && !b.disabled) { const c = CAT.find(x => x.id === b.dataset.id); if (S.candy < c.p) { sfx('fail'); toast('Zu wenig Zuckerstangen! Arbeite in Bäckerei, Werkstatt, Post …'); return; } closePanel(); startBuild(c); } });
  $('#demol').onclick = () => { let best = null, bd = 9; for (const o of builtObjs) { const d = Math.hypot(o.b.x - P.pos.x, o.b.z - P.pos.z); if (d < bd) { bd = d; best = o; } } if (!best) { toast('Hier steht nichts von dir.'); return; } village.remove(best.g); circles.splice(circles.indexOf(best.c), 1); builtObjs.splice(builtObjs.indexOf(best), 1); S.built.splice(S.built.indexOf(best.b), 1); addCandy(Math.floor(CAT.find(c => c.id === best.b.id).p / 2)); closePanel(); toast('Abgebaut.'); };
}
function startBuild(c) { BUILD.item = c; BUILD.ghost = makeItem(c.id); BUILD.r = CAM.yaw + Math.PI; village.add(BUILD.ghost); BUILD.ring = new THREE.Mesh(new THREE.RingGeometry(c.rad, c.rad + .25, 40), new THREE.MeshBasicMaterial({ color: 0x40ff80, transparent: true, opacity: .8, depthWrite: false })); BUILD.ring.rotation.x = -Math.PI / 2; village.add(BUILD.ring); P.mode = 'build'; $('#buildbar').classList.add('on'); toast('Lauf herum, um den Platz zu wählen. Dann «Platzieren».'); }
function updateBuild() {
  const c = BUILD.item, fwd = new THREE.Vector3(-Math.sin(CAM.yaw), 0, -Math.cos(CAM.yaw)), d = c.rad + 3.5;
  const x = P.pos.x + fwd.x * d, z = P.pos.z + fwd.z * d; BUILD.ghost.position.set(x, W.H(x, z), z); BUILD.ghost.rotation.y = BUILD.r; BUILD.ring.position.set(x, W.H(x, z) + .08, z);
  let ok = Math.hypot(x, z) < 82 && Math.hypot(x, z) > 15.5 + c.rad && !W.onIce(x, z) && Math.hypot(x - W.PAD.x, z - W.PAD.z) > 6 + c.rad;
  if (ok) for (const k of colliders) { const dx = x - k.x, dz = z - k.z, cs = Math.cos(k.ry), sn = Math.sin(k.ry), lx = dx * cs - dz * sn, lz = dx * sn + dz * cs; if (Math.abs(lx) < k.hw + c.rad && Math.abs(lz) < k.hd + c.rad) { ok = false; break; } }
  if (ok) for (const k of circles) { if (Math.hypot(x - k.x, z - k.z) < k.r + c.rad * .8) { ok = false; break; } }
  if (ok) for (const dd of V.doors) if (Math.hypot(x - dd.pos.x, z - dd.pos.z) < c.rad + 1.5) { ok = false; break; }
  BUILD.ok = ok; BUILD.ring.material.color.set(ok ? 0x40ff80 : 0xff4040);
}
function placeNow() { if (!BUILD.ok) { sfx('fail'); toast('Hier ist kein Platz.'); return; } const c = BUILD.item; const b = { id: c.id, x: +BUILD.ghost.position.x.toFixed(2), z: +BUILD.ghost.position.z.toFixed(2), r: +BUILD.r.toFixed(3) }; S.built.push(b); addCandy(-c.p); village.remove(BUILD.ghost); placeBuilt(b); addXP(Math.round(c.p / 4) + 5); progress('build'); sfx('bell'); toast('🏡 ' + c.n + ' gebaut!'); tutStep(1); endBuild(); }
function endBuild() { if (BUILD.ghost && BUILD.ghost.parent && !S.built.find(b => b.x === +BUILD.ghost.position.x.toFixed(2) && b.z === +BUILD.ghost.position.z.toFixed(2))) village.remove(BUILD.ghost); if (BUILD.ring) village.remove(BUILD.ring); BUILD.ghost = BUILD.ring = null; $('#buildbar').classList.remove('on'); P.mode = 'walk'; }
$('#bRot').onclick = () => { if (FU.on) FU.r += Math.PI / 8; else BUILD.r += Math.PI / 8; sfx('click'); };
$('#bPlace').onclick = () => FU.on ? placeFurn() : placeNow();
$('#bCancel').onclick = () => { sfx('click'); if (FU.on) endFurn(); else endBuild(); };
$('#hBuild').onclick = () => { if (P.mode === 'walk') openBuild(); else toast('Bauen geht nur zu Fuss im Dorf.'); };

// ================= Fliegen =================
function startFly() {
  P.mode = 'fly'; F.yaw = mobil.rotation.y + Math.PI / 2; F.pitch = 0; F.speed = 16; village.remove(player);
  player.position.set(-.5, .55, 0); player.rotation.set(0, Math.PI / 2, 0); player.scale.setScalar(1.2); mobil.add(player);
  $('#btnJ').textContent = '🚀'; $('#btnD').classList.add('on'); toast('Fliegen: Joystick/WASD lenken & steigen · 🚀 Turbo · Lande auf dem Landeplatz · Flieg über den Dorfrand hinaus = echtes Volketswil!', 5000); tutStep(2); sfx('bell');
}
function land() {
  P.mode = 'walk'; mobil.remove(player); player.scale.setScalar(1); village.add(player);
  mobil.position.set(W.PAD.x, W.H(W.PAD.x, W.PAD.z) + .7, W.PAD.z); mobil.rotation.set(0, F.yaw - Math.PI / 2, 0);
  P.pos.set(W.PAD.x + 3, 0, W.PAD.z + 3); P.vy = 0; $('#btnJ').textContent = '⤒'; $('#btnD').classList.remove('on'); toast('Gelandet!'); sfx('ok');
}
function updateFly(dt) {
  const ix = (K.KeyD || K.ArrowRight ? 1 : 0) - (K.KeyA || K.ArrowLeft ? 1 : 0) + joy.x, iy = (K.KeyW || K.ArrowUp ? 1 : 0) - (K.KeyS || K.ArrowDown ? 1 : 0) + joy.y;
  const down = holdD || K.ShiftLeft || K.KeyQ;
  const boost = (K.Space || holdJ) ? 1 : 0, target = ((kakaoT > 0 ? 24 : 18) + boost * 18) * ((MOBILS[S.mob] || MOBILS.classic).sp);
  F.speed += (target - F.speed) * Math.min(1, dt * 2);
  F.yaw -= ix * dt * 1.4; F.roll += (-ix * .5 - F.roll) * Math.min(1, dt * 4);
  F.pitch += ((iy - (down ? 1 : 0)) * .55 - F.pitch) * Math.min(1, dt * 3);
  const dir = new THREE.Vector3(Math.sin(F.yaw) * Math.cos(F.pitch), Math.sin(F.pitch), Math.cos(F.yaw) * Math.cos(F.pitch));
  mobil.position.addScaledVector(dir, F.speed * dt);
  const gy = Math.max(0, W.H(mobil.position.x, mobil.position.z)) + 1.6; if (mobil.position.y < gy) { mobil.position.y = gy; F.pitch = Math.max(F.pitch, 0); }
  mobil.position.y = Math.min(mobil.position.y, 120); const r = Math.hypot(mobil.position.x, mobil.position.z); if (r > 400 && !F.leaving) { F.leaving = true; setTimeout(() => F.leaving = false, 5000); enterRealWorld(); } if (r > 430) { mobil.position.x *= 430 / r; mobil.position.z *= 430 / r; F.yaw += Math.PI * dt; }
  mobil.rotation.set(0, 0, 0); mobil.rotateY(F.yaw - Math.PI / 2); mobil.rotateX(F.roll); mobil.rotateZ(F.pitch);
  // Ringe
  const ring = rings[S.ringIdx % 12]; if (ring.position.distanceTo(mobil.position) < 5) { S.ringIdx++; S.rings++; addCandy(3); addXP(4); progress('rings'); sfx('star'); if (S.ringIdx % 12 === 0) { addCandy(30); toast('🌌 Ganze Ring-Runde geschafft! +30 🍬'); } ringStyle(); }
  // Sterne auf Dächern
  for (const s of starMeshes) if (s.visible && s.position.distanceTo(mobil.position) < 3.2) collectStar(s);
  // Portal
  if (mobil.position.distanceTo(W.PORTAL) < 9) startMission();
  if (Math.random() < dt * 40) FX.emit(mobil.position.clone().addScaledVector(dir, -2), 1, { speed: .4, life: 1.2, size: .45, glow: 1, color: [0x9fffd8, 0xffd27a, 0xbfe6ff][Math.floor(Math.random() * 3)], grav: 0 });
  P.pos.copy(mobil.position);
}

// ================= Streich-Mission beim Kind =================
const MS = { kh: null, todo: [], done: [], noise: 0, t: 0, hold: 0, cat: null, over: false, hearts: 3, par: null, parState: 'sleep', parI: 0, alertT: 0, seenT: 0, lostT: 0, catState: 'sleep', catT: 0, origin: null, hidden: false, hideName: '' };
function startMission(opt = {}) {
  if (P.mode === 'mission') return;
  fade(() => {
    MS.kh = W.buildKidHouse(opt.variant !== undefined ? opt.variant : Math.floor(Math.random() * 5)); MS.kh.scene.environment = ENV;
    const keys = Object.keys(MS.kh.spots).sort(() => Math.random() - .5); MS.todo = keys.slice(0, Math.min(5, 3 + Math.floor(S.missions / 3))); MS.done = []; MS.noise = 0; MS.t = 240; MS.over = false; MS.hearts = 3; MS.parState = 'sleep'; MS.catState = 'sleep'; MS.seenT = 0;
    MS.origin = opt.town ? { town: opt.town, pos: opt.pos.clone() } : null;
    if (player.parent) player.parent.remove(player); player.scale.setScalar(1); MS.kh.scene.add(player); FX.move(MS.kh.scene); P.scene = MS.kh.scene; P.mode = 'mission'; P.pos.copy(MS.kh.start); P.vy = 0; player.rotation.y = 0; CAM.yaw = Math.PI; CAM.pitch = .6; CAM.dist = 7;
    MS.marks = {}; for (const k of MS.todo) { const sp = MS.kh.spots[k], m = new THREE.Mesh(new THREE.RingGeometry(1.6, 2.1, 40), new THREE.MeshBasicMaterial({ color: 0xffd27a, transparent: true, opacity: .85, depthWrite: false })); m.rotation.x = -Math.PI / 2; m.position.set(sp.pos.x, .06, sp.pos.z); MS.kh.scene.add(m); MS.marks[k] = m; }
    MS.hideMarks = MS.kh.hides.map(h => { const m = new THREE.Mesh(new THREE.RingGeometry(h.r - .25, h.r, 40), new THREE.MeshBasicMaterial({ color: 0x7ad0ff, transparent: true, opacity: .35, depthWrite: false })); m.rotation.x = -Math.PI / 2; m.position.set(h.x, .05, h.z); MS.kh.scene.add(m); return m; });
    MS.cat = TR.makeCat(); MS.cat.position.set(-18, 0, -14); MS.cat.rotation.y = 1; MS.kh.scene.add(MS.cat);
    MS.dog = null; MS.dogState = 'sleep'; MS.trail = []; MS.trailT = 0; MS.onCreak = false; MS.creakWarn = false;
    if (MS.kh.hasDog && CH.ready) { MS.dog = CH.makeAnimal('dog'); MS.dog.position.copy(MS.kh.dogBed); MS.kh.scene.add(MS.dog); }
    const vv = Math.abs(opt.variant || 0) + S.missions;
    // Grossvater geht nachts manchmal Wasser trinken (langsam, aber er sieht dich!)
    MS.opa = null; if (vv % 3 === 2) { MS.opa = TR.makeHuman({ pj: 0x6a5a4a, hair: 2 }); MS.opa.visible = false; MS.kh.scene.add(MS.opa); MS.opaT = 25 + Math.random() * 20; MS.opaI = 0; MS.opaPath = [new THREE.Vector3(-MS.kh.W + 6, 0, -20), new THREE.Vector3(10, 0, -20), new THREE.Vector3(42, 0, -26), new THREE.Vector3(10, 0, -20), new THREE.Vector3(-MS.kh.W + 6, 0, -20)].map(v => { v.x = Math.max(-MS.kh.W + 5, Math.min(MS.kh.W - 5, v.x)); return v; }); }
    // Baby im Bettchen: wird es zu laut, weint es
    MS.baby = null; if (vv % 2 === 0) { const g = new THREE.Group(); const fm = new THREE.MeshStandardMaterial({ color: 0xf0e6d8, roughness: .6 }); const base = new THREE.Mesh(MD.roundBox(5, 2.2, 3, .3), fm); base.position.y = 2.6; g.add(base); for (let i = 0; i < 9; i++) for (const sz of [-1.45, 1.45]) { const bar = new THREE.Mesh(new THREE.CylinderGeometry(.06, .06, 2.4), fm); bar.position.set(-2.2 + i * .55, 4.6, sz); g.add(bar); } const blk = new THREE.Mesh(MD.roundBox(4.4, .5, 2.6, .25), new THREE.MeshStandardMaterial({ color: 0x9ac8e8 })); blk.position.y = 3.9; g.add(blk); for (const [x, z] of [[-2.2, -1.3], [2.2, -1.3], [-2.2, 1.3], [2.2, 1.3]]) { const l = new THREE.Mesh(new THREE.CylinderGeometry(.12, .12, 1.6), fm); l.position.set(x, .8, z); g.add(l); } g.position.set(MS.kh.W - 8, 0, MS.kh.D - 8); MS.kh.scene.add(g); MS.baby = g; MS.babyCry = 0; MS.kh.colliders.push({ x: g.position.x, z: g.position.z, hw: 2.6, hd: 1.6, ry: 0, top: 4.2 }); }
    // Bewegungsmelder-Lampe im Gang
    MS.pir = { x: -12, z: 6, r: 5, on: 0 }; if (!MS.kh.pirLamp) { const pl = new THREE.PointLight(0xfff0c0, 0, 40, 1.5); pl.position.set(-12, 12, 6); MS.kh.scene.add(pl); const box = new THREE.Mesh(new THREE.SphereGeometry(.35, 10, 8), new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff0c0, emissiveIntensity: 0 })); box.position.set(-12, 13.5, 6); MS.kh.scene.add(box); MS.kh.pirLamp = { pl, box }; }
    MS.par = TR.makeHuman({ pj: [0x5a7ab8, 0x7a4a8a, 0x3a6a4a][Math.floor(Math.random() * 3)], hair: Math.floor(Math.random() * 3) }); MS.par.visible = false; MS.kh.scene.add(MS.par);
    $('#mission').classList.add('on'); $('#mission').classList.remove('mini'); if (isTouch) setTimeout(() => $('#mission').classList.add('mini'), 7000); $('#quest').style.display = 'none'; $('#btnJ').textContent = '⤒'; $('#btnD').classList.remove('on'); renderMission(); tutStep(3);
    toast('🌙 Psst! Die Katze schläft auf dem Teppich.' + (MS.dog ? ' Im Korb schläft ein Hund mit guter Nase.' : '') + (MS.baby ? ' Im Bettchen schläft ein Baby – nicht zu laut!' : '') + (MS.opa ? ' Und der Grossvater wacht manchmal auf …' : '') + ' Meide die knarrenden Dielen und die Lampe mit Bewegungsmelder.', 6500);
  });
}
function renderMission() { $('#mlist').innerHTML = MS.todo.map(k => `<li class="${MS.done.includes(k) ? 'ok' : ''}">${MS.done.includes(k) ? '✅' : '⬜'} ${MS.kh.spots[k].name} <span style="color:#ffd27a">${'★'.repeat(MS.kh.spots[k].stars || 1)}</span></li>`).join('') + (MS.done.length === MS.todo.length ? '<li class="go">➡️ Zurück zur Wichteltür!</li>' : ''); }
function endMission(win, why) {
  if (MS.over) return; MS.over = true;
  const back = MS.origin ? 'Zurück nach ' + MS.origin.town.dest.name : 'Zurück ins Wichteldorf';
  if (win && MS.origin && MS.origin.town && MS.origin.town.dest) { const ps = passOf(MS.origin.town.dest.id); if (!ps.streich) { ps.streich = true; setTimeout(() => { toast('🎫 Stempel «Streich» im Wichtel-Pass ' + MS.origin.town.dest.name + '!'); }, 3000); } passCheck(MS.origin.town.dest); }
  if (win) { const st = MS.todo.reduce((a, k) => a + (MS.kh.spots[k].stars || 1), 0); const rew = (Math.min(90, 35 + S.missions * 3) + MS.hearts * 5 + st * 6) * (FEST.list.includes('heilig') ? 2 : 1); const photo = morningPhoto(); S.missions++; addCandy(rew); addXP(70 + MS.todo.length * 8); progress('mission'); sfx('rank'); panel(`<h2>🌟 Streich gelungen!</h2>${photo ? `<img src="${photo}" alt="Am Morgen" style="width:100%;border-radius:12px;margin:6px 0"><p style="font-size:.8rem;opacity:.7">📸 Am Morgen: So findet das Kind die Wohnung vor.</p>` : ''}<p class="say">${MS.hearts === 3 ? 'Niemand hat dich bemerkt!' : 'Knapp, aber geschafft!'} ${'★'.repeat(st)}</p><p class="big">+${rew} 🍬</p><button class="btn" data-close>${back}</button>`); }
  else { sfx('fail'); addCandy(3); panel(`<h2>😱 Erwischt!</h2><p class="say">${why}</p><p>Zum Glück bist du gerade noch durch die Wichteltür entkommen. Versuch es nochmal!</p><button class="btn" data-close>${back}</button>`); }
  P.prev = 'walk';
  setTimeout(() => fade(() => {
    MS.kh.scene.remove(player); if (MS.cat) CH.forget(MS.cat); if (MS.par) CH.forget(MS.par); if (MS.dog) CH.forget(MS.dog); if (MS.opa) { CH.forget(MS.opa); MS.kh.scene.remove(MS.opa); } if (MS.baby) MS.kh.scene.remove(MS.baby);
    if (MS.origin) { const T2 = MS.origin.town; T2.scene.add(player); P.scene = T2.scene; FX.move(T2.scene); P.pos.copy(MS.origin.pos); P.prev = 'town'; }
    else { village.add(player); P.scene = village; FX.move(village); P.pos.set(W.PAD.x + 3, 0, W.PAD.z + 4); mobil.position.set(W.PAD.x, W.H(W.PAD.x, W.PAD.z) + .7, W.PAD.z); }
    $('#mission').classList.remove('on'); MS.kh = null; $('#quest').style.display = '';
  }), 50);
}
function morningPhoto() {
  try {
    const sc = MS.kh.scene, bg = sc.background.clone(), fogC = sc.fog.color.clone(); const was = player.visible; player.visible = false; if (MS.par) MS.par.visible = false;
    const sunL = new THREE.HemisphereLight(0xfff4e0, 0x806040, 2.6); sc.add(sunL); sc.background.set(0xcfe4ff); sc.fog.color.set(0xcfe4ff);
    const cam = new THREE.PerspectiveCamera(55, 16 / 9, .5, 300); cam.position.set(6, 24, 34); cam.lookAt(0, 0, -10);
    const w = 640, h = 360, oldSize = renderer.getSize(new THREE.Vector2()), pr = renderer.getPixelRatio(); renderer.setPixelRatio(1); renderer.setSize(w, h, false);
    renderer.render(sc, cam); const url = renderer.domElement.toDataURL('image/jpeg', .82);
    renderer.setPixelRatio(pr); renderer.setSize(oldSize.x, oldSize.y, false); fit();
    sc.remove(sunL); sc.background.copy(bg); sc.fog.color.copy(fogC); player.visible = was; return url;
  } catch (e) { return null; }
}
function loseHeart(why) {
  MS.hearts--; sfx('fail'); P.land = 1; if (navigator.vibrate) try { navigator.vibrate(200); } catch (e) { }
  if (MS.hearts <= 0) { endMission(false, why); return true; }
  toast('💔 ' + why + ' Noch ' + MS.hearts + ' Leben!', 3200); return false;
}
function sees(from, yaw, to, range, cosA) { const d = to.clone().sub(from); d.y = 0; const l = d.length(); if (l > range) return false; d.multiplyScalar(1 / l); return d.x * Math.sin(yaw) + d.z * Math.cos(yaw) > cosA; }
function updateMission(dt) {
  const K2 = MS.kh; MS.t -= dt; MS.noise = Math.max(0, MS.noise - dt * 7);
  // Versteckt?
  const hz = K2.hides.find(h => Math.hypot(P.pos.x - h.x, P.pos.z - h.z) < h.r); MS.hidden = (!!hz && P.speed < 4.6) || GEAR.invisT > 0;
  const hn = hz ? hz.n : 'Unsichtbar'; if (MS.hidden && MS.hideName !== hn) { MS.hideName = hn; toast('🤫 Versteckt: ' + hn); } if (!MS.hidden) MS.hideName = '';
  MS.hideMarks.forEach(m => m.material.opacity = MS.parState !== 'sleep' || MS.catState === 'hunt' ? .5 + Math.sin(T * 6) * .3 : .25);
  // ---- Katze ----
  const c = MS.cat, cu = c.userData; cu.t += dt;
  const toP = P.pos.clone().sub(c.position); toP.y = 0; const dP = toP.length();
  c.userData.sleep = MS.catState === 'sleep';
  if (MS.catState === 'sleep') { MS.catT -= dt; cu.head.rotation.z = -.6; c.scale.y = 1 + Math.sin(T * 1.5) * .03; cu.eyes.forEach(e => e.visible = false); if (MS.catT <= 0 && (MS.noise > 35 || (dP < 7 && P.speed > 4.6))) { MS.catState = 'hunt'; sfx('meow'); toast('🐱 Die Katze ist aufgewacht und will dich fressen! Renn weg oder wirf einen Schneeball!', 3500); } }
  else {
    cu.eyes.forEach(e => e.visible = true); cu.head.rotation.z = 0; c.scale.y = 1;
    let target, sp;
    if (MS.catState === 'hunt') { target = MS.hidden ? null : P.pos; sp = 8.6; if (!target) { MS.catT += dt; if (MS.catT > 4) { MS.catState = 'sleep'; MS.catT = 8; toast('😼 Die Katze hat dich verloren und legt sich wieder hin.'); } } else MS.catT = 0; }
    else if (MS.catState === 'scared') { target = new THREE.Vector3(c.position.x - toP.x, 0, c.position.z - toP.z); sp = 11; MS.catT -= dt; if (MS.catT <= 0) { MS.catState = 'sleep'; MS.catT = 25; } }
    else if (MS.catState === 'pause') { MS.catT -= dt; if (MS.catT <= 0) MS.catState = 'hunt'; }
    if (target && MS.catState !== 'pause') { const to = target.clone().sub(c.position); to.y = 0; if (to.length() > .5) { to.normalize(); c.position.addScaledVector(to, dt * sp); c.rotation.y = Math.atan2(-to.z, to.x); collide(c.position, K2.colliders, K2.circles, 1.6); cu.legs.forEach((l, i) => l.rotation.z = Math.sin(cu.t * 14 + i * 1.6) * .6); } }
    if (MS.catState === 'hunt' && dP < 2.4 && !MS.hidden) { sfx('meow'); const away = toP.normalize(); P.pos.addScaledVector(away, 9); P.vy = 6; P.onG = false; MS.catState = 'pause'; MS.catT = 2; FX.emit(c.position.clone().setY(2), 20, { speed: 3, life: .6, size: .4, color: 0xd8823a, grav: 4 }); if (loseHeart('Die Katze hat dich geschnappt!')) return; }
  }
  updateTraps(dt);
  // ---- Bewegungsmelder ----
  if (MS.pir && K2.pirLamp) { const inZ = Math.hypot(P.pos.x - MS.pir.x, P.pos.z - MS.pir.z) < MS.pir.r; if (inZ && P.speed > 1.5 && !GEAR.invisT) { if (MS.pir.on <= 0) { MS.noise += 12; sfx('click'); toast('💡 Klick! Die Lampe mit Bewegungsmelder geht an!', 2000); } MS.pir.on = 6; } MS.pir.on -= dt; const on = MS.pir.on > 0; K2.pirLamp.pl.intensity = on ? 60 : 0; K2.pirLamp.box.material.emissiveIntensity = on ? 2 : 0; }
  // ---- Baby ----
  if (MS.baby) { if (MS.noise > 55 && MS.babyCry <= 0) { MS.babyCry = 6; MS.noise += 15; toast('👶 Uääää! Das Baby ist aufgewacht und weint!', 2500); if (MS.parState === 'sleep') { MS.parState = 'search'; MS.alertT = 14; MS.par.visible = true; MS.par.position.copy(K2.parentPath[0]); } } if (MS.babyCry > 0) { MS.babyCry -= dt; if (Math.random() < dt * 3) { tone(520 + Math.random() * 120, .25, 'sawtooth', .03); } MS.noise = Math.max(MS.noise, 30); } }
  // ---- Grossvater ----
  if (MS.opa) { const o = MS.opa; if (!o.visible) { MS.opaT -= dt; if (MS.opaT <= 0) { o.visible = true; MS.opaI = 0; o.position.copy(MS.opaPath[0]); toast('👴 Schlurf, schlurf … Der Grossvater holt sich ein Glas Wasser!', 2500); } } else { const tg = MS.opaPath[MS.opaI + 1]; if (!tg) { o.visible = false; MS.opaT = 40 + Math.random() * 30; } else { const to = tg.clone().sub(o.position).setY(0); if (to.length() < 1) MS.opaI++; else { to.normalize(); o.position.addScaledVector(to, dt * 2.6); o.rotation.y = Math.atan2(to.x, to.z); TR.animateHuman(o, dt, 2.6); } if (!MS.hidden && sees(o.position, o.rotation.y, P.pos, 20, .6)) { o.visible = false; MS.opaT = 50; if (loseHeart('Der Grossvater hat dich gesehen! Zum Glück glaubt ihm niemand …')) return; } } } }
  // ---- Knarrende Dielen ----
  const onCr = P.onG && K2.creaks.some(c => Math.abs(P.pos.x - c.x) < c.hw && Math.abs(P.pos.z - c.z) < c.hd);
  if (onCr && !MS.onCreak && P.speed > .8) { const loud = P.speed > 4.6 ? 22 : 10; MS.noise += loud; sfx('creak'); if (!MS.creakWarn) { MS.creakWarn = true; toast('🪵 Knaaarz! Diese Diele knarrt. Geh drumherum!', 2600); } }
  MS.onCreak = onCr;
  // ---- Spur für den Hund ----
  MS.trailT -= dt; if (MS.trailT <= 0) { MS.trailT = .25; MS.trail.push(P.pos.clone()); if (MS.trail.length > 400) MS.trail.shift(); }
  // ---- Hund (folgt der Spur mit der Nase) ----
  if (MS.dog) {
    const dg = MS.dog, dd = dg.position.distanceTo(P.pos); dg.userData.sleep = MS.dogState === 'sleep';
    if (MS.dogState === 'sleep') { if (MS.dogNap > 0) MS.dogNap -= dt; else if (MS.noise > 30 || (dd < 6 && P.speed > 3)) { MS.dogState = 'sniff'; MS.dogI = Math.max(0, MS.trail.length - 60); sfx('bark'); MS.noise += 8; toast('🐶 Der Hund ist wach und schnüffelt deiner Spur nach! Wirf einen Schneeball oder versteck dich.', 3500); } }
    else {
      let tg = null, sp = 0;
      if (MS.dogState === 'sniff') { if (dd < 9 && !MS.hidden) { MS.dogState = 'chase'; sfx('bark'); MS.noise += 12; } else { const pt = MS.trail[Math.min(MS.dogI, MS.trail.length - 1)]; tg = pt; sp = 5.2; if (pt && dg.position.distanceTo(pt) < 1.2) MS.dogI = Math.min(MS.dogI + 1, MS.trail.length - 1); if (MS.hidden && dd < 4) { MS.dogState = 'back'; toast('🐶 «Hmm …» Der Hund verliert die Spur.'); } } }
      else if (MS.dogState === 'chase') { tg = P.pos; sp = 7.4; if (Math.random() < dt * .8) { sfx('bark'); MS.noise += 6; } if (MS.hidden) { MS.dogState = 'sniff'; MS.dogI = Math.max(0, MS.trail.length - 8); } if (dd < 2.2) { const away = P.pos.clone().sub(dg.position).setY(0).normalize(); P.pos.addScaledVector(away, 8); P.vy = 6; P.onG = false; MS.dogState = 'back'; if (loseHeart('Der Hund hat dich angestupst und gebellt!')) return; } }
      else if (MS.dogState === 'back') { tg = K2.dogBed; sp = 4; if (dg.position.distanceTo(K2.dogBed) < 1.2) { MS.dogState = 'sleep'; MS.trail = []; } }
      if (MS.dogStun > 0) { MS.dogStun -= dt; tg = null; } else if (MS.lure && MS.dogState !== 'back') tg = MS.lure.pos;
      if (tg) { const to = tg.clone().sub(dg.position); to.y = 0; if (to.length() > .4) { to.normalize(); dg.position.addScaledVector(to, dt * sp); dg.rotation.y = Math.atan2(-to.z, to.x); collide(dg.position, K2.colliders, K2.circles, 1.8); } }
    }
  }
  // ---- Eltern ----
  const p = MS.par, pu = p.userData;
  if (MS.parState === 'sleep') { if (MS.noise >= 55) { MS.parState = 'search'; MS.parI = 0; MS.alertT = 35; p.visible = true; p.position.copy(K2.parentPath[0]); K2.kidLight.material.opacity = 1; sfx('fail'); toast('😨 Zu laut! Mama/Papa ist aufgewacht und sucht mit der Taschenlampe. Versteck dich!', 4000); } }
  else {
    let target, sp = 4.2;
    if (MS.parState === 'search') { target = K2.parentPath[MS.parI]; if (p.position.distanceTo(target) < 1.5) MS.parI = (MS.parI + 1) % K2.parentPath.length; MS.alertT -= dt; if (MS.alertT <= 0) MS.parState = 'back'; }
    else if (MS.parState === 'chase') { target = P.pos; sp = 6.2; if (MS.hidden) { MS.lostT += dt; if (MS.lostT > 2) { MS.parState = 'search'; toast('🤔 «Hm … war wohl nichts.»'); } } else MS.lostT = 0; }
    else if (MS.parState === 'back') { target = K2.parentPath[0]; if (p.position.distanceTo(target) < 1.5) { MS.parState = 'sleep'; p.visible = false; MS.noise = 20; K2.kidLight.material.opacity = 0; toast('😴 Alle schlafen wieder. Weiter geht\'s!'); } }
    if (MS.lure && MS.parState !== 'back') { target = MS.lure.pos; sp = 5; }
    for (const tr of MS.traps || []) if (tr.k === 'banane' && !tr.used && p.visible && p.position.distanceTo(tr.pos) < 2.5) { tr.used = true; P.scene.remove(tr.m); MS.parStun = 4; MS.parState = 'back'; sfx('fail'); toast('🍌 Rutsch! Mama/Papa ist ausgerutscht und schlurft brummelnd zurück ins Bett.', 3500); }
    if (MS.parStun > 0) { MS.parStun -= dt; target = null; TR.animateHuman(p, dt, 0); }
    if (target) { const to = target.clone().sub(p.position); to.y = 0; if (to.length() > .3) { to.normalize(); p.position.addScaledVector(to, dt * sp); const ry = Math.atan2(to.x, to.z); let dd = ry - p.rotation.y; while (dd > Math.PI) dd -= Math.PI * 2; while (dd < -Math.PI) dd += Math.PI * 2; p.rotation.y += dd * Math.min(1, dt * 4); collide(p.position, K2.colliders, [], 2); TR.animateHuman(p, dt, sp); } }
    pu.cone.material.opacity = .08 + Math.sin(T * 7) * .015;
    if (MS.parState !== 'back' && !MS.hidden && sees(p.position, p.rotation.y, P.pos, 22, .88)) { MS.seenT += dt; if (MS.seenT > .5 && MS.parState === 'search') { MS.parState = 'chase'; toast('😲 «Was war das?!» Lauf und versteck dich!', 2500); sfx('fail'); } } else MS.seenT = Math.max(0, MS.seenT - dt);
    if (MS.parState === 'chase' && p.position.distanceTo(P.pos) < 3.5) { P.pos.copy(K2.start); MS.parState = 'search'; if (loseHeart('Fast hätte dich Mama/Papa gepackt! Du bist zur Wichteltür geflüchtet.')) return; }
  }
  if (MS.t <= 0) { endMission(false, 'Die Nacht ist vorbei, es wird schon hell!'); return; }
  const hh = Math.floor(1 + (240 - MS.t) / 60), mm = Math.floor(((240 - MS.t) % 60));
  $('#mclock').innerHTML = '🕐 0' + hh + ':' + String(mm).padStart(2, '0') + ' <span style="color:#ff5a6a;letter-spacing:2px">' + '♥'.repeat(MS.hearts) + '<span style="opacity:.25">' + '♥'.repeat(3 - MS.hearts) + '</span></span>' + (MS.hidden ? ' <small>🤫</small>' : '');
  $('#noisebar').style.width = Math.min(100, MS.noise / .55) + '%'; $('#noisebar').style.background = MS.noise > 40 ? '#ff4a4a' : MS.noise > 25 ? '#ffb347' : '#6fe39a';
  // Streich halten
  const holding = (holdA || K.KeyE) && near && near.t === 'prank';
  if (holding) { MS.hold += dt; MS.noise += dt * 3; const need = 1.2 + (K2.spots[near.k].stars || 1) * .6; $('#hold').style.width = Math.min(100, MS.hold / need * 100) + '%'; if (MS.hold >= need) { const s = K2.spots[near.k]; s.done(); MS.done.push(near.k); if (MS.marks[near.k]) K2.scene.remove(MS.marks[near.k]); MS.hold = 0; sfx('star'); toast('✨ ' + s.name + ' – erledigt!'); renderMission(); } } else { MS.hold = Math.max(0, MS.hold - dt * 2); $('#hold').style.width = Math.min(100, MS.hold / 2.2 * 100) + '%'; }
}

// ================= Wichtel-Laden: Gadgets & Wichtelmobile =================
const GEARMAT = { schlaf: new THREE.MeshStandardMaterial({ color: 0xc89aff, emissive: 0x8a4aff, emissiveIntensity: 1.6 }), feder: new THREE.MeshStandardMaterial({ color: 0xfff6d0, emissive: 0xffd27a, emissiveIntensity: .6 }) };
const GEAR = { invisT: 0, invisCd: 0, boostT: 0, boostCd: 0, fuel: 4, riding: false, deer: null };
const ITEMS = {
  kanone: { i: '🌨️', n: 'Schneeball-Kanone', p: 60, d: 'Feuert 6 Schneebälle auf einmal.', tool: 1 },
  konfetti: { i: '🎉', n: 'Konfetti-Blaster', p: 80, d: 'Katze und Hund erschrecken und rennen weg.', tool: 1 },
  feder: { i: '🪶', n: 'Kitzelfeder-Werfer', p: 70, d: 'Getroffene Tiere müssen lachen und bleiben 5 Sekunden liegen.', tool: 1 },
  schlaf: { i: '💤', n: 'Schlafstaub-Pistole', p: 140, d: 'Wer getroffen wird, schläft sofort ein – sogar Mama und Papa!', tool: 1 },
  muetze: { i: '🎩', n: 'Unsichtbarkeits-Mütze', p: 150, d: '8 Sekunden unsichtbar für Menschen und Tiere.', tool: 1 },
  schlitten: { i: '🛷', n: 'Raketen-Schlitten', p: 180, d: '6 Sekunden Turbo mit Raketenflammen.', tool: 1 },
  jetpack: { i: '🚀', n: 'Wichtel-Jetpack', p: 220, d: 'Sprung-Knopf gedrückt halten = hochfliegen. Lädt sich von selbst auf.' },
  rentier: { i: '🦌', n: 'Eigenes Rentier', p: 400, d: 'Zum Reiten: doppelt so schnell und hohe Sprünge. Taste R / 🦌-Knopf.', tool: 1 },
  magnet: { i: '🧲', n: 'Glitzer-Magnet', p: 120, d: 'Glitzersterne werden aus grosser Entfernung angezogen.' },
  leim: { i: '🍯', n: 'Leim-Falle', p: 25, d: 'Hinlegen: Katze oder Hund kleben 8 Sekunden fest.', tool: 1, cons: 1 },
  wecker: { i: '⏰', n: 'Wecker-Ablenkung', p: 35, d: 'Hinlegen: klingelt nach 3 Sekunden, alle laufen hin.', tool: 1, cons: 1 },
  banane: { i: '🍌', n: 'Bananenschale', p: 20, d: 'Hinlegen: Mama/Papa rutscht aus und geht zurück ins Bett.', tool: 1, cons: 1 },
  doppel: { i: '⛄', n: 'Schneemann-Doppelgänger', p: 45, d: 'Ein Mini-Schneemann lenkt Katze und Hund ab.', tool: 1, cons: 1 }
};
const MOBILS = { classic: { n: 'Klassik-Wichtelmobil', p: 0, sp: 1, c: 0xc4161c, d: 'Das gute alte Wichtelmobil.' }, turbo: { n: 'Turbo-Schlitten', p: 250, sp: 1.3, c: 0x1a7a4a, d: '30 % schneller, grüner Lack.' }, jet: { n: 'Polar-Jet', p: 600, sp: 1.65, c: 0xc8d0dc, d: 'Silberner Düsen-Schlitten, 65 % schneller.' }, gold: { n: 'Gold-Express', p: 1000, sp: 2, c: 0xd8a62a, d: 'Doppelt so schnell und glänzt wie ein Stern.' } };
const has = k => ITEMS[k].cons ? (S.inv[k] || 0) > 0 : !!S.inv[k];
function toolList() { return Object.keys(ITEMS).filter(k => ITEMS[k].tool && has(k)); }
function renderTool() {
  const b = document.getElementById('btnT'), sw = document.getElementById('btnTs'); const L = toolList();
  if (!L.length) { b.style.display = sw.style.display = 'none'; return; }
  if (!L.includes(S.tool)) S.tool = L[0];
  b.style.display = 'grid'; sw.style.display = L.length > 1 ? 'grid' : 'none';
  b.innerHTML = ITEMS[S.tool].i + (ITEMS[S.tool].cons ? `<small>${S.inv[S.tool]}</small>` : '');
}
function cycleTool() { const L = toolList(); if (L.length < 2) return; S.tool = L[(L.indexOf(S.tool) + 1) % L.length]; renderTool(); toast(ITEMS[S.tool].i + ' ' + ITEMS[S.tool].n, 1200); sfx('click'); }
function useTool() {
  const k = S.tool; if (!k || !has(k) || P.mode === 'ui' || P.mode === 'title') return;
  const fw = new THREE.Vector3(Math.sin(player.rotation.y), 0, Math.cos(player.rotation.y));
  if (k === 'kanone') { for (let i = 0; i < 6; i++) setTimeout(() => throwBall('snow', (i - 2.5) * .07), i * 70); }
  else if (k === 'feder' || k === 'schlaf') { if (k === 'schlaf' && (GEAR.sleepCd || 0) > 0) { toast('💤 Lädt noch …', 1000); return; } throwBall(k); if (k === 'schlaf') GEAR.sleepCd = 6; }
  else if (k === 'konfetti') {
    for (let i = 0; i < 4; i++) FX.emit(P.pos.clone().addScaledVector(fw, 1 + i * 1.2).setY(P.pos.y + 1), 18, { speed: 4, life: 1.2, size: .3, grav: 3, glow: true, color: [0xff4a6a, 0xffd27a, 0x6ad8ff, 0x8aff6a][i] });
    sfx('star');
    if (P.mode === 'mission') { MS.noise += 4; for (const [an, nm] of [[MS.cat, 'cat'], [MS.dog, 'dog']]) if (an) { const d = an.position.clone().sub(P.pos); if (d.length() < 11 && d.normalize().dot(fw) > .3) gearHit(nm, 'konfetti'); } }
  }
  else if (k === 'muetze') { if (GEAR.invisCd > 0) { toast('🎩 Die Mütze muss sich noch aufladen (' + Math.ceil(GEAR.invisCd) + ' s)', 1400); return; } GEAR.invisT = 8; GEAR.invisCd = 30; sfx('star'); toast('🎩 Unsichtbar! 8 Sekunden …', 1600); }
  else if (k === 'schlitten') { if (GEAR.boostCd > 0) { toast('🛷 Raketen kühlen ab (' + Math.ceil(GEAR.boostCd) + ' s)', 1400); return; } GEAR.boostT = 6; GEAR.boostCd = 20; sfx('whoosh'); if (P.mode === 'mission') MS.noise += 15; }
  else if (k === 'rentier') toggleRide();
  else if (ITEMS[k].cons) {
    if (P.mode !== 'mission' && k !== 'doppel') { toast(ITEMS[k].i + ' Das legst du am besten in einem Kinderhaus hin.', 1800); return; }
    S.inv[k]--; save(); renderTool();
    const pos = P.pos.clone().setY(0), m = k === 'doppel' ? MD.makeSnowman(.3) : new THREE.Mesh(k === 'leim' ? new THREE.CircleGeometry(1.1, 20) : k === 'wecker' ? new THREE.CylinderGeometry(.4, .4, .25, 16) : new THREE.TorusGeometry(.35, .12, 6, 12, 3.4), new THREE.MeshStandardMaterial({ color: { leim: 0xd8a020, wecker: 0xc4161c, banane: 0xf4d030 }[k] || 0xffffff, roughness: .4, transparent: k === 'leim', opacity: .8 }));
    if (k === 'leim') { m.rotation.x = -Math.PI / 2; pos.y = .05; } else if (k === 'wecker') { m.rotation.x = Math.PI / 2; pos.y = .3; } else if (k === 'banane') { m.rotation.x = -Math.PI / 2; pos.y = .1; }
    m.position.copy(pos); P.scene.add(m);
    if (P.mode === 'mission') { MS.traps = MS.traps || []; MS.traps.push({ k, pos, m, t: k === 'wecker' ? 3 : 0 }); }
    toast(ITEMS[k].i + ' ' + ITEMS[k].n + ' liegt bereit.', 1400); sfx('click');
  }
}
function gearHit(who, kd) {
  const nm = who === 'cat' ? 'Die Katze' : who === 'dog' ? 'Der Hund' : 'Mama/Papa';
  if (who === 'par') { if (kd === 'schlaf') { MS.parState = 'back'; MS.parStun = 2.5; toast('💤 Volltreffer! Mama/Papa gähnt riesig und schlurft schlafend zurück ins Bett.', 3500); sfx('star'); } return; }
  if (kd === 'schlaf') { if (who === 'cat') { MS.catState = 'sleep'; MS.catT = 25; } else { MS.dogState = 'sleep'; MS.dogNap = 25; } toast('💤 ' + nm + ' schläft tief und fest ein. Zzz …', 2500); sfx('star'); }
  else if (kd === 'feder') { if (who === 'cat') { MS.catState = 'pause'; MS.catT = 5; } else MS.dogStun = 5; toast('🪶 Kitzel-kitzel! ' + nm + ' kugelt sich vor Lachen.', 2200); }
  else if (kd === 'konfetti') { if (who === 'cat') { if (MS.catState !== 'sleep') { MS.catState = 'scared'; MS.catT = 5; } } else MS.dogState = 'back'; toast('🎉 ' + nm + ' erschrickt und rennt weg!', 2000); }
  else { if (who === 'cat') { if (MS.catState !== 'sleep') { MS.catState = 'scared'; MS.catT = 4; sfx('meow'); toast('❄️ Treffer! Die Katze rennt davon.'); } } else if (MS.dogState !== 'sleep') { MS.dogState = 'back'; sfx('bark'); toast('❄️ Treffer! Der Hund trottet beleidigt in seinen Korb.'); } }
}
function updateTraps(dt) {
  MS.lure = null;
  for (const tr of MS.traps || []) {
    if (tr.k === 'wecker' && !tr.used) { tr.t -= dt; if (tr.t <= 0) { if (!tr.ring) { tr.ring = 8; sfx('bell'); toast('⏰ RRRING! Alle wollen wissen, was da klingelt …', 2500); MS.noise += 10; if (MS.parState === 'sleep') { MS.parState = 'search'; MS.alertT = 12; MS.par.visible = true; MS.par.position.copy(MS.kh.parentPath[0]); } if (MS.catState === 'sleep') MS.catState = 'hunt'; } tr.ring -= dt; tr.m.rotation.z = Math.sin(T * 40) * .3; MS.lure = tr; if (tr.ring <= 0) { tr.used = true; P.scene.remove(tr.m); } } }
    if (tr.k === 'doppel' && !tr.used) { tr.t += dt; if (tr.t < 12) { if (!MS.lure) MS.lure = tr; } else { tr.used = true; P.scene.remove(tr.m); } }
    if (tr.k === 'leim' && !tr.used) for (const [an, nm] of [[MS.cat, 'cat'], [MS.dog, 'dog']]) if (an && an.position.distanceTo(tr.pos) < 1.6) { tr.used = true; P.scene.remove(tr.m); if (nm === 'cat') { MS.catState = 'pause'; MS.catT = 8; } else MS.dogStun = 8; toast('🍯 Pappig! ' + (nm === 'cat' ? 'Die Katze' : 'Der Hund') + ' klebt fest.', 2200); }
  }
  if (MS.lure && MS.cat && MS.catState === 'hunt') { const to = MS.lure.pos.clone().sub(MS.cat.position).setY(0); if (to.length() > 1) { MS.cat.position.addScaledVector(to.normalize(), dt * 6); MS.cat.rotation.y = Math.atan2(-to.z, to.x); } }
}
function updateGear(dt) {
  if (!(TOWN && P.scene === TOWN.scene)) { const sb = document.getElementById('seenbar'); if (sb) sb.style.display = 'none'; }
  GEAR.invisCd = Math.max(0, GEAR.invisCd - dt); GEAR.boostCd = Math.max(0, GEAR.boostCd - dt); GEAR.sleepCd = Math.max(0, (GEAR.sleepCd || 0) - dt);
  if (GEAR.invisT > 0) { GEAR.invisT -= dt; player.traverse(o => { if (o.material && !o.userData.keepOp) { o.material.transparent = true; o.material.opacity = GEAR.invisT > 0 ? .22 : 1; } }); }
  if (GEAR.boostT > 0) { GEAR.boostT -= dt; FX.emit(P.pos.clone().setY(P.pos.y + .4).addScaledVector(new THREE.Vector3(Math.sin(player.rotation.y), 0, Math.cos(player.rotation.y)), -.6), 3, { speed: 1, life: .4, size: .3, grav: -1, glow: true, color: 0xff8a2a }); }
  // Jetpack: Sprung gedrückt halten
  if (S.inv.jetpack && (P.mode === 'walk' || P.mode === 'town' || P.mode === 'mission') && (K.Space || holdJ) && !P.onG && GEAR.fuel > 0 && P.vy < 7) { P.vy += 26 * dt; GEAR.fuel -= dt; FX.emit(P.pos.clone().setY(P.pos.y + .2), 2, { speed: .6, life: .35, size: .25, grav: -2, glow: true, color: 0xffb040 }); }
  else if (P.onG) GEAR.fuel = Math.min(4, GEAR.fuel + dt * 1.5);
  if (GEAR.riding && GEAR.deer) { const d = GEAR.deer; d.position.set(P.pos.x, P.pos.y - .05, P.pos.z); d.rotation.y = player.rotation.y; d.userData.legs && d.userData.legs.forEach((l, i) => l.rotation.x = Math.sin(T * 12 + i * 1.6) * Math.min(1, P.speed / 6) * .6); }
}
function speedMul() { return (GEAR.boostT > 0 ? 2.2 : 1) * (GEAR.riding ? 1.9 : 1); }
function toggleRide() {
  if (!(P.mode === 'walk' || P.mode === 'town')) { toast('🦌 Dein Rentier wartet draussen.', 1500); return; }
  GEAR.riding = !GEAR.riding;
  if (GEAR.riding) { if (!GEAR.deer) { GEAR.deer = MD.makeReindeer(); GEAR.deer.scale.setScalar(.75); } P.scene.add(GEAR.deer); toast('🦌 Hü! Du reitest auf deinem Rentier.', 1500); }
  else { if (GEAR.deer && GEAR.deer.parent) GEAR.deer.parent.remove(GEAR.deer); toast('🦌 Abgestiegen.', 1000); }
}
function shop(tab = 'gear') {
  const L = tab === 'gear' ? Object.entries(ITEMS).map(([k, it]) => `<div class="shopit"><b>${it.i} ${it.n}</b><span>${it.d}</span><button class="btn ${has(k) && !it.cons ? 'ghost' : ''}" data-buy="${k}" ${has(k) && !it.cons ? 'disabled' : ''}>${has(k) && !it.cons ? '✓ Gekauft' : it.p + ' 🍬' + (it.cons ? ` (hast ${S.inv[k] || 0})` : '')}</button></div>`).join('')
    : Object.entries(MOBILS).map(([k, m]) => `<div class="shopit"><b>✈️ ${m.n}</b><span>${m.d}</span><button class="btn ${S.mob === k ? 'ghost' : ''}" data-mob="${k}">${S.mobils.includes(k) ? (S.mob === k ? '✓ Aktiv' : 'Benutzen') : m.p + ' 🍬'}</button></div>`).join('');
  const p = panel(`<h2>🛒 Wichtel-Laden</h2><div class="sw"><button class="opt ${tab === 'gear' ? 'on' : ''}" data-tab="gear">Erfindungen</button><button class="opt ${tab === 'mob' ? 'on' : ''}" data-tab="mob">Wichtelmobile</button></div><p style="font-size:.8rem;opacity:.75">Du hast ${S.candy} 🍬. Alles ist harmlos: Niemand wird verletzt, alle werden nur ausgetrickst.</p><div class="shoplist">${L}</div><button class="btn ghost" id="shopX">Schliessen</button>`);
  p.addEventListener('click', e => {
    const t = e.target.closest('[data-tab]'); if (t) { shop(t.dataset.tab); return; }
    const b = e.target.closest('[data-buy]'); if (b) { const k = b.dataset.buy, it = ITEMS[k]; if (S.candy < it.p) { sfx('fail'); toast('Zu wenig Zuckerstangen!'); return; } addCandy(-it.p); if (it.cons) S.inv[k] = (S.inv[k] || 0) + 1; else S.inv[k] = 1; S.tool = it.tool ? k : S.tool; save(); renderTool(); sfx('coin'); toast('🎁 ' + it.n + ' gekauft!'); shop('gear'); return; }
    const mb = e.target.closest('[data-mob]'); if (mb) { const k = mb.dataset.mob, m = MOBILS[k]; if (!S.mobils.includes(k)) { if (S.candy < m.p) { sfx('fail'); toast('Zu wenig Zuckerstangen!'); return; } addCandy(-m.p); S.mobils.push(k); sfx('coin'); toast('✈️ ' + m.n + ' gehört jetzt dir!'); } S.mob = k; save(); paintMobil(); shop('mob'); return; }
    if (e.target.id === 'shopX') closePanel();
  });
}
function paintMobil() { const m = MOBILS[S.mob] || MOBILS.classic; [mobil, FL && FL.mobil].forEach(o => o && o.traverse(x => { if (x.isMesh && x.material && x.material.userData && x.material.userData.body) x.material.color.set(m.c); })); }

// ================= Weltreise =================
const TOWNS = {}; let TOWN = null, FL = null, TRV = null;
const EXPRESS_MS = 20 * 60 * 1000;
function nextExpress() { return Math.ceil(Date.now() / EXPRESS_MS) * EXPRESS_MS; }
function expressDest() { return TR.DEST[Math.floor(Date.now() / EXPRESS_MS + 1) % TR.DEST.length]; }
function mmss(ms) { const s = Math.max(0, Math.ceil(ms / 1000)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); }
function drawWorld(cv, sel) {
  const x = cv.getContext('2d'), w = cv.width, h = cv.height;
  const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#0c2a4a'); g.addColorStop(1, '#06182c'); x.fillStyle = g; x.fillRect(0, 0, w, h);
  x.strokeStyle = 'rgba(255,255,255,.06)'; for (let i = 1; i < 12; i++) { x.beginPath(); x.moveTo(i * w / 12, 0); x.lineTo(i * w / 12, h); x.stroke(); } for (let i = 1; i < 6; i++) { x.beginPath(); x.moveTo(0, i * h / 6); x.lineTo(w, i * h / 6); x.stroke(); }
  const land = [[.18, .3, .14, .14], [.3, .62, .07, .16], [.52, .28, .07, .06], [.55, .55, .08, .15], [.7, .3, .18, .14], [.85, .68, .06, .05], [.5, .95, .45, .05], [.45, .1, .08, .04], [.83, .38, .02, .05]];
  x.fillStyle = '#2f6a4e'; land.forEach(([cx, cy, rx, ry]) => { x.beginPath(); x.ellipse(cx * w, cy * h, rx * w, ry * h, 0, 0, 7); x.fill(); });
  x.fillStyle = '#e8f2ff'; x.beginPath(); x.ellipse(.5 * w, .02 * h, .5 * w, .05 * h, 0, 0, 7); x.fill(); x.beginPath(); x.ellipse(.5 * w, .98 * h, .5 * w, .05 * h, 0, 0, 7); x.fill();
  // Nordpol / Wichteldorf
  x.fillStyle = '#ffd27a'; x.beginPath(); x.arc(.5 * w, .04 * h, 7, 0, 7); x.fill(); x.font = 'bold 13px system-ui'; x.textAlign = 'center'; x.fillText('Wichteldorf', .5 * w, .04 * h + 22);
  TR.DEST.forEach(d => { x.fillStyle = d.id === sel ? '#ffd27a' : '#ff5a5a'; x.beginPath(); x.arc(d.x * w, d.y * h, d.id === sel ? 8 : 6, 0, 7); x.fill(); x.fillStyle = '#fff'; x.font = (d.id === sel ? 'bold ' : '') + '12px system-ui'; x.fillText(d.name, d.x * w, d.y * h - 11); });
}
function travelMenu() {
  const nx = nextExpress(), ed = expressDest();
  const p = panel(`<h2>🛷 Wichtelmobil</h2><div class="shop"><button class="buy" data-t="free">Rund ums Dorf fliegen<small>Ringe, Sterne auf Dächern, Nordlicht-Tor</small></button><button class="buy" data-t="world">Weltreise<small>Alleine zu einem Ort auf der Weltkarte fliegen</small></button><button class="buy" data-t="express">Wichtel-Express<small>Mit allen Wichteln nach ${ed.name} · Abfahrt in <b id="excd">${mmss(nx - Date.now())}</b></small></button></div><button class="btn ghost" data-close>Doch nicht</button>`, 'wide');
  const iv = setInterval(() => { const e = $('#excd'); if (!e) { clearInterval(iv); return; } e.textContent = mmss(nextExpress() - Date.now()); }, 500);
  p.addEventListener('click', e => { const b = e.target.closest('.buy'); if (!b) return; sfx('click'); const t = b.dataset.t; if (t === 'free') { closePanel(); startFly(); } else if (t === 'world') worldMap(); else if (t === 'express') { closePanel(); waitExpress(); } });
}
function worldMap(fromTown) {
  let sel = TR.DEST[0].id;
  const p = panel(`<h2>🌍 Weltkarte</h2><canvas id="wmap" width="760" height="380" style="width:100%;border-radius:14px;cursor:pointer"></canvas><div class="sw" id="wlist">${TR.DEST.map(d => `<button class="opt" data-d="${d.id}">${d.name}</button>`).join('')}</div><p id="wsel" class="big"></p><button class="btn" id="wgo">Losfliegen!</button>${fromTown ? '<button class="btn ghost" id="whome">Nach Hause ins Wichteldorf</button>' : ''}<button class="btn ghost" data-close>Abbrechen</button>`, 'wide');
  const cv = $('#wmap'); const upd = () => { drawWorld(cv, sel); const d = TR.DEST.find(d => d.id === sel); $('#wsel').textContent = d.name + ' · ' + d.land; [...document.querySelectorAll('#wlist .opt')].forEach(b => b.classList.toggle('on', b.dataset.d === sel)); }; upd();
  $('#wlist').addEventListener('click', e => { const b = e.target.closest('.opt'); if (b) { sel = b.dataset.d; sfx('click'); upd(); } });
  cv.addEventListener('click', e => { const r = cv.getBoundingClientRect(), mx = (e.clientX - r.left) / r.width, my = (e.clientY - r.top) / r.height; let best = null, bd = 1; TR.DEST.forEach(d => { const dd = Math.hypot(d.x - mx, (d.y - my) * .5); if (dd < bd) { bd = dd; best = d; } }); if (best) { sel = best.id; sfx('click'); upd(); } });
  $('#wgo').onclick = () => { closePanel(); travelTo(TR.DEST.find(d => d.id === sel)); };
  if (fromTown) $('#whome').onclick = () => { closePanel(); travelTo(null); };
}
function waitExpress() {
  P.mode = 'express'; village.remove(player); player.position.set(-.5, .55, 0); player.rotation.set(0, Math.PI / 2, 0); player.scale.setScalar(1.2); mobil.add(player);
  toast('Du sitzt im Wichtel-Express. Die anderen Wichtel steigen auch ein …', 4000); $('#expressbar').classList.add('on');
}
function updateExpress() { const left = nextExpress() - Date.now(); const ed = expressDest(); $('#extext').textContent = 'Wichtel-Express nach ' + ed.name + ' · Abfahrt in ' + mmss(left); if (left < 900) { $('#expressbar').classList.remove('on'); mobil.remove(player); player.scale.setScalar(1); travelTo(TR.DEST[Math.floor(Date.now() / EXPRESS_MS) % TR.DEST.length], true); } }
$('#exLeave').onclick = () => { $('#expressbar').classList.remove('on'); mobil.remove(player); player.scale.setScalar(1); village.add(player); P.mode = 'walk'; P.pos.set(W.PAD.x + 3, 0, W.PAD.z + 3); };
function travelTo(dest, express) {
  if (dest && dest.style !== 'polar') TR.loadOSM(dest.id);
  fade(() => {
    if (player.parent) player.parent.remove(player);
    FL = FL || TR.buildFlight(); FL.scene.add(player); player.position.set(-.5, .55, 0); player.rotation.set(0, Math.PI / 2, 0); player.scale.setScalar(1.2); FL.mobil.add(player);
    TRV = { dest, t: 0, dur: 6, express, self: !express }; P.scene = FL.scene; P.mode = 'travel'; FX.move(FL.scene); FL.beacon.visible = false; FL.mobil.rotation.set(0, Math.PI / 2, 0);
    if (TRV.self) { const from = TOWN ? TOWN.dest : { x: .5, y: .08 }, to = dest || { x: .5, y: .08 }; const md = Math.hypot(to.x - from.x, (to.y - from.y) * .5); TRV.dist = 500 + md * 2200; FL.setup(TRV.dist, Math.random() * Math.PI * 2); TRV.dur = 9999; setTimeout(() => toast('🧭 Du fliegst selbst! Lenk mit Joystick/WASD zum leuchtenden Turm. Springen = Turbo.', 5000), 700); }
    $('#travelbar').classList.add('on'); $('#trtext').textContent = (dest ? 'Flug nach ' + dest.name : 'Flug nach Hause ins Wichteldorf') + (express ? ' (Wichtel-Express)' : '');
    $('#quest').style.display = 'none'; sfx('bell');
  });
}
function arrive() {
  const dest = TRV.dest; { const o = dest && TR.OSM[dest.id]; if (o && typeof o.then === 'function') { $('#trtext').textContent = 'Karte wird geladen …'; o.then(() => arrive()); return; } } $('#travelbar').classList.remove('on');
  fade(() => {
    FL.mobil.remove(player); player.scale.setScalar(1); player.rotation.set(0, 0, 0);
    if (!dest) { TOWN = null; village.add(player); P.scene = village; FX.move(village); P.mode = 'walk'; P.pos.set(W.PAD.x + 3, 0, W.PAD.z + 3); mobil.position.set(W.PAD.x, W.H(W.PAD.x, W.PAD.z) + .7, W.PAD.z); $('#quest').style.display = ''; toast('Willkommen zurück im Wichteldorf!'); return; }
    TOWN = TOWNS[dest.id] || (TOWNS[dest.id] = TR.buildTown(dest)); TOWN.scene.environment = ENV;
    TOWN.scene.add(player); P.scene = TOWN.scene; FX.move(TOWN.scene); P.mode = 'town'; P.pos.copy(TOWN.spawn); P.vel.set(0, 0, 0); CAM.yaw = 0; CAM.dist = 8; CAM.pitch = .35;
    setupPass(dest); try { questEvent('visit', dest.id); } catch (e) { }
    { const ex = TRV && TRV.express, self = TRV && TRV.self; parkTownMobil(); if (ex && TOWN.osm && startBus()) { } else if (self && TOWN.osm) setTimeout(() => { if (P.mode === 'town') startTownFly(true); }, 600); }
    if (!S.visited) S.visited = []; if (!S.visited.includes(dest.id)) { S.visited.push(dest.id); addXP(25); addCandy(15); save(); toast('🌍 Neuer Ort entdeckt: ' + dest.name + '! Leuchtende Ringe an den Türen = Kinderhäuser für Streiche.', 5000); } else toast('Willkommen in ' + dest.name + '!');
  });
}
let orderT = 0;
// ================= Wichtel-Pass: 3 Stempel pro Stadt =================
function passOf(id) { S.pass = S.pass || {}; return S.pass[id] = S.pass[id] || { g: [], foto: false, streich: false }; }
function setupPass(dest) {
  const ps = passOf(dest.id);
  if (!TOWN.gifts) {
    TOWN.gifts = []; let seed = dest.id.length * 977; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const low = TOWN.colliders.filter(c => c.top < 999 && c.top > 5);
    for (let i = 0; i < 5; i++) { let x, y, z; if (low.length && i % 2 === 0) { const c = low[Math.floor(rnd() * low.length)]; x = c.x; z = c.z; y = c.roof ? c.top + c.roof.rh : c.top; } else { const a = rnd() * Math.PI * 2, d = 60 + rnd() * 700; x = Math.cos(a) * d; z = Math.sin(a) * d; y = 0; } const gm = MD.makeGift([0xd8a62a, 0xc4161c, 0x2a8a4a][i % 3]); gm.scale.setScalar(1.3); gm.position.set(x, y + .05, z); gm.userData.i = i; TOWN.scene.add(gm); TOWN.gifts.push(gm); }
  }
  TOWN.gifts.forEach(g => g.visible = !ps.g.includes(g.userData.i));
  setTimeout(() => toast(`🎫 Wichtel-Pass ${dest.name}: ${ps.g.length}/5 goldene Päckli · ${ps.foto ? '✅' : '⬜'} Foto beim Wahrzeichen · ${ps.streich ? '✅' : '⬜'} Streich im Kinderhaus`, 5500), 5200);
}
function updatePass(dt) {
  { let at = document.getElementById('osmattr'); if (!at) { at = document.createElement('div'); at.id = 'osmattr'; at.textContent = '© OpenStreetMap-Mitwirkende'; at.style.cssText = 'position:fixed;left:50%;transform:translateX(-50%);bottom:calc(4px + env(safe-area-inset-bottom));font:600 10px system-ui;color:#fff;opacity:.6;z-index:6;pointer-events:none'; document.body.appendChild(at); } at.style.display = TOWN && P.scene === TOWN.scene && TOWN.osm ? 'block' : 'none'; }
  if (!TOWN || P.scene !== TOWN.scene || P.mode !== 'town') return; const dest = TOWN.dest, ps = passOf(dest.id);
  for (const g of TOWN.gifts || []) { if (!g.visible) continue; g.rotation.y += dt; if (Math.abs(P.pos.y - g.position.y) < 3 && Math.hypot(P.pos.x - g.position.x, P.pos.z - g.position.z) < 2.4) { g.visible = false; ps.g.push(g.userData.i); FX.emit(g.position, 40, { speed: 4, life: 1, size: .5, glow: 1, color: 0xffd27a }); sfx('star'); addCandy(10); addXP(10); toast(`🎁 Goldenes Päckli! ${ps.g.length}/5 in ${dest.name}`); passCheck(dest); save(); } }
  const lm = TOWN.houses.landmark; if (lm && !ps.foto) { const lmS = lm.clone().multiplyScalar(6.3); if (Math.hypot(P.pos.x - lmS.x, P.pos.z - lmS.z) < 300) { ps.foto = true; const f = $('#fade'); f.style.transition = 'none'; f.style.background = '#fff'; f.style.opacity = .8; requestAnimationFrame(() => { f.style.transition = 'opacity .6s'; f.style.opacity = 0; setTimeout(() => f.style.background = '', 650); }); sfx('click'); addCandy(15); addXP(20); toast('📸 Wichtel-Selfie beim Wahrzeichen! Stempel erhalten.', 3500); passCheck(dest); save(); } }
}
function passCheck(dest) { const ps = passOf(dest.id); if (ps.g.length >= 5 && ps.foto && ps.streich && !ps.done) { ps.done = true; addCandy(80); addXP(80); sfx('win'); toast(`🏅 Wichtel-Pass ${dest.name} komplett! +80 🍬`, 5000); } }

// ================= Stern einsammeln =================
function collectStar(s) { FX.emit(s.position, 40, { speed: 4, life: 1.1, size: .5, glow: 1, color: 0xffd27a, grav: 1 }); P.cheer = 1; s.visible = false; village.remove(s); S.stars.push(s.userData.i); addCandy(5); addXP(10); progress('stars'); sfx('star'); toast('✨ Glitzerstern gefunden! (' + S.stars.length + '/' + W.STAR_SPOTS.length + ')'); if (S.stars.length === W.STAR_SPOTS.length) { addCandy(100); toast('🌟 ALLE Glitzersterne gefunden! +100 🍬', 5000); } }

// ================= Übergänge & Karte =================
function fade(fn) { const f = $('#fade'); f.classList.add('on'); setTimeout(() => { fn(); setTimeout(() => f.classList.remove('on'), 120); }, 450); }
function toggleMap() { const m = $('#map'); m.classList.toggle('on'); if (m.classList.contains('on')) { if (realMapInfo() && (P.mode === 'town' || P.mode === 'tfly')) drawRealMap(); else { const c = $('#mapc'); c.classList.remove('real'); c.width = c.height = 800; drawMap(); } } }
function drawMap() {
  const c = $('#mapc'), x = c.getContext('2d'), s = c.width / 230; x.fillStyle = '#e9f1fb'; x.fillRect(0, 0, c.width, c.height);
  const tx = v => (v + 115) * s; x.fillStyle = '#9ac0dc'; x.beginPath(); x.arc(tx(W.LAKE.x), tx(W.LAKE.z), W.LAKE.r * s, 0, 7); x.fill();
  x.fillStyle = '#c9cfd8'; x.beginPath(); x.arc(tx(0), tx(0), 15 * s, 0, 7); x.fill(); x.fillStyle = '#2f8a4e'; x.beginPath(); x.arc(tx(0), tx(0), 3 * s, 0, 7); x.fill();
  x.font = `bold ${Math.round(9 * s / 2.2)}px system-ui`; x.textAlign = 'center';
  for (const d of V.doors) { x.fillStyle = d.job ? '#a8141a' : '#8a6a4a'; x.save(); x.translate(tx(d.x), tx(d.z)); x.rotate(-d.ry); x.fillRect(-d.w / 2 * s, -d.d / 2 * s, d.w * s, d.d * s); x.restore(); if (d.job) { x.fillStyle = '#1a2440'; x.fillText(d.name, tx(d.x), tx(d.z) - d.d / 2 * s - 4); } }
  x.fillStyle = '#3cbcff'; x.beginPath(); x.arc(tx(W.PAD.x), tx(W.PAD.z), 5 * s, 0, 7); x.fill(); x.fillStyle = '#1a2440'; x.fillText('Wichtelmobil', tx(W.PAD.x), tx(W.PAD.z) + 7 * s);
  x.fillStyle = '#1a2440'; x.fillText('Weihnachtsmarkt', tx(REG.market.x), tx(REG.market.z) + 22 * s / 2.2); x.fillText('Eishöhle', tx(REG.cave.x), tx(REG.cave.z)); x.fillStyle = '#7ad0ff'; x.beginPath(); x.arc(tx(REG.cave.x), tx(REG.cave.z), 11 * s, 0, 7); x.globalAlpha = .4; x.fill(); x.globalAlpha = 1; x.fillStyle = '#c4161c'; x.beginPath(); x.arc(tx(REG.market.x), tx(REG.market.z), 13 * s, 0, 7); x.globalAlpha = .3; x.fill(); x.globalAlpha = 1;
  for (const b of S.built) { x.fillStyle = '#d8a62a'; x.fillRect(tx(b.x) - 2, tx(b.z) - 2, 4, 4); }
  x.save(); x.translate(tx(P.pos.x), tx(P.pos.z)); x.rotate(-player.rotation.y + Math.PI); x.fillStyle = '#ff2a2a'; x.beginPath(); x.moveTo(0, -9); x.lineTo(6, 7); x.lineTo(-6, 7); x.closePath(); x.fill(); x.restore();
}
$('#hMap').onclick = toggleMap; $('#map').onclick = e => { if (e.target.id === 'mapc' && $('#mapc').classList.contains('real')) return; toggleMap(); };
$('#hTasks').onclick = () => book();
function book(tab = 'jetzt') {
  ensureDay(); const q = qState(), ch = Q[q.ch], step = ch && ch.steps[q.st];
  const tabs = { jetzt: '⭐ Jetzt', heute: '📅 Heute', samml: '📚 Sammelbuch', welt: '🌍 Welt', ich: '🧝 Ich' };
  let body = '';
  if (tab === 'jetzt') body = ch ? `<div class="bk-main"><small>${ch.t}</small><b>${step ? step.txt : 'Kapitel geschafft!'}</b><span>Schritt ${Math.min(q.st + 1, ch.steps.length)} von ${ch.steps.length}</span><i style="display:block;height:6px;border-radius:4px;background:#ffffff22;margin-top:6px"><i style="display:block;height:100%;width:${Math.round(q.st / ch.steps.length * 100)}%;background:#ffd27a;border-radius:4px"></i></i></div><p style="font-size:.78rem;opacity:.75">Folge dem Pfeil oben. Kapitel ${q.ch + 1} von ${Q.length}.</p>` : '<p>🎉 Du hast die ganze Geschichte geschafft! Mach Streiche in der ganzen Welt.</p>';
  else if (tab === 'samml') body = collectionHtml();
  else if (tab === 'heute') body = '<ul class="bk-list">' + S.tasks.map(k => `<li class="${taskDone(k) ? 'ok' : ''}">${taskDone(k) ? '✅' : '⬜'} ${TASKS[k][0]} <b>${Math.min(S.tp[k] || 0, TASKS[k][1])}/${TASKS[k][1]}</b></li>`).join('') + `</ul><p style="font-size:.78rem;opacity:.75">🔥 Serie: ${S.streak} Tage · Neue Aufträge jeden Tag</p>`;
  else if (tab === 'welt') body = '<ul class="bk-list">' + TR.DEST.filter(d => d.id !== 'nordpol').map(d => { const ps = (S.pass || {})[d.id]; const vis = (S.visited || []).includes(d.id); return `<li>${ps && ps.done ? '🏅' : vis ? '📍' : '❔'} <b>${d.name}</b> <span style="opacity:.8">${ps ? `🎁 ${ps.g.length}/5 · ${ps.foto ? '📸✅' : '📸⬜'} · ${ps.streich ? '😈✅' : '😈⬜'}` : vis ? 'noch nichts' : 'noch nicht besucht'}</span></li>`; }).join('') + '</ul>';
  else body = `<div class="bk-main"><b>${S.name}</b><span>${RANKS[rank()][1]} · ${S.xp} XP</span></div><ul class="bk-list"><li>🍬 Zuckerstangen: <b>${S.candy}</b></li><li>😈 Streiche geschafft: <b>${S.missions || 0}</b></li><li>✨ Glitzersterne: <b>${(S.stars || []).length}/30</b></li><li>🌍 Orte besucht: <b>${(S.visited || []).length}</b></li><li>🎒 Erfindungen: <b>${Object.keys(S.inv || {}).filter(k => S.inv[k]).length}</b></li><li>🍪 Hunger ${Math.round(S.food)} % · ⚡ Energie ${Math.round(S.energy)} %</li></ul><p style="font-size:.8rem;text-align:left;margin:6px 2px">💛 Freunde im Dorf (jeden Tag grüssen):</p><ul class="bk-list">${NPCS.map(d => `<li>${d.n} <b style="float:right;color:#ffd27a">${'♥'.repeat(Math.ceil(((S.fr || {})[d.n] || 0) / 2))}${'♡'.repeat(5 - Math.ceil(((S.fr || {})[d.n] || 0) / 2))}</b></li>`).join('')}</ul>`;
  const p = panel(`<h2>📖 Wichtel-Buch</h2><div class="sw">${Object.entries(tabs).map(([k, v]) => `<button class="opt ${k === tab ? 'on' : ''}" data-bt="${k}">${v}</button>`).join('')}</div>${body}<button class="btn ghost" data-close>Schliessen</button>`);
  p.addEventListener('click', e => { const b = e.target.closest('[data-bt]'); if (b) { sfx('click'); book(b.dataset.bt); } });
}
$('#hMenu').onclick = () => {
  const p = panel(`<h2>☰ Pause</h2><h3 style="margin:.2em 0">🌦️ Wettervorhersage</h3>${forecastHtml()}<div class="sw" id="mGfx">Grafik: ${['auto', 'nice', 'fast'].map(g => `<button class="opt ${S.gfx === g ? 'on' : ''}" data-g="${g}">${{ auto: 'Automatisch', nice: 'Schön', fast: 'Schnell' }[g]}</button>`).join('')}</div><button class="btn ghost" id="mCode">💾 Speichercode (für anderes Gerät)</button><div id="mCodeBox"></div><button class="btn" id="mSound">${S.sound ? '🔊 Ton an' : '🔇 Ton aus'}</button><button class="btn" id="mMusic">${S.music ? '🎵 Musik an' : '🎵 Musik aus'}</button><div class="help"><h3>Steuerung</h3><p><b>Handy:</b> Joystick links = laufen (weit drücken = rennen) · Bildschirm wischen = Kamera · ✋ = Aktion · ⤒ = Springen (2x = Doppelsprung, halten = gleiten) · Schneeball-Knopf = werfen</p><p><b>Computer:</b> WASD/Pfeile = laufen · Shift = rennen/schleichen · Maus ziehen = Kamera · Mausrad = Zoom · E = Aktion · Leertaste = Springen (2x = Doppelsprung, gedrückt halten = mit der Mütze gleiten) · F = Schneeball · B = Bauen · M = Karte</p><p><b>Tipp:</b> Über Kisten kommst du auf die Dächer!</p><p><b>Wichtelmobil:</b> lenken & steigen mit Joystick/WASD · ⬇ = sinken · 🚀/Leertaste = Turbo</p></div><a class="btn ghost" href="index.html">Zurück zur Website</a><button class="btn ghost" id="mReset">Spielstand löschen</button><button class="btn" data-close>Weiterspielen</button>`, 'wide');
  $('#mGfx').onclick = e => { const b = e.target.closest('[data-g]'); if (!b) return; S.gfx = b.dataset.g; save(); toast('Grafik wird neu geladen …'); setTimeout(() => location.reload(), 600); };
  $('#mCode').onclick = () => { const code = btoa(unescape(encodeURIComponent(JSON.stringify(S)))); $('#mCodeBox').innerHTML = `<p style="font-size:.8rem">Kopiere diesen Code und füge ihn auf dem anderen Gerät hier ein:</p><textarea id="mCodeT" style="width:100%;height:70px;font-size:.6rem;border-radius:8px">${code}</textarea><button class="btn ghost" id="mLoad">Code laden</button>`; $('#mLoad').onclick = () => { try { const o = JSON.parse(decodeURIComponent(escape(atob($('#mCodeT').value.trim())))); if (!o || typeof o.xp !== 'number') throw 0; localStorage.setItem(SKEY, JSON.stringify(Object.assign(def(), o))); toast('✅ Spielstand geladen!'); setTimeout(() => location.reload(), 700); } catch (e) { toast('❌ Der Code stimmt nicht.'); } }; };
  $('#mSound').onclick = () => { S.sound = !S.sound; if (master) master.gain.value = S.sound ? .9 : 0; save(); $('#mSound').textContent = S.sound ? '🔊 Ton an' : '🔇 Ton aus'; };
  $('#mMusic').onclick = () => { S.music = !S.music; if (musicGain) musicGain.gain.value = S.music ? .12 : 0; save(); $('#mMusic').textContent = S.music ? '🎵 Musik an' : '🎵 Musik aus'; };
  $('#mReset').onclick = () => { if ($('#mReset').dataset.sure) { localStorage.removeItem(SKEY); location.reload(); } else { $('#mReset').dataset.sure = 1; $('#mReset').textContent = 'Wirklich? Nochmal tippen'; } };
};

// ================= Story & Aufträge =================
const npcBy = name => npcs.find(n => n.d.n === name);
const doorPos = id => V.doors.find(d => d.id === id).pos.clone();
const qGroup = new THREE.Group(); village.add(qGroup);
function letterMesh() { const g = new THREE.Group(); const p = new THREE.Mesh(MD.roundBox(.6, .05, .42, .02), new THREE.MeshStandardMaterial({ color: 0xfff6e0, roughness: .8 })); g.add(p); const seal = new THREE.Mesh(new THREE.CylinderGeometry(.07, .07, .03, 12), new THREE.MeshStandardMaterial({ color: 0xc4161c, roughness: .4 })); seal.position.y = .04; g.add(seal); const glow = new THREE.Mesh(new THREE.RingGeometry(.5, .62, 28), new THREE.MeshBasicMaterial({ color: 0xffd27a, transparent: true, opacity: .8, side: THREE.DoubleSide, depthWrite: false })); glow.rotation.x = -Math.PI / 2; glow.position.y = -.3; g.add(glow); g.userData.spin = true; return g; }
function targetMesh() { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'); ['#c4161c', '#fff', '#c4161c', '#fff', '#c4161c'].forEach((col, i) => { x.fillStyle = col; x.beginPath(); x.arc(64, 64, 62 - i * 12, 0, 7); x.fill(); }); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const g = new THREE.Group(); const board = new THREE.Mesh(new THREE.CylinderGeometry(.8, .8, .12, 32), [new THREE.MeshStandardMaterial({ color: 0x6a4a30 }), new THREE.MeshStandardMaterial({ map: t }), new THREE.MeshStandardMaterial({ map: t })]); board.rotation.x = Math.PI / 2; board.position.y = 1.6; g.add(board); const post = new THREE.Mesh(new THREE.CylinderGeometry(.07, .09, 1.6, 8), new THREE.MeshStandardMaterial({ color: 0x4a3424 })); post.position.y = .8; g.add(post); g.traverse(o => { if (o.isMesh) o.castShadow = true; }); return g; }
function archMesh(i) { const g = new THREE.Group(); const a = new THREE.Mesh(new THREE.TorusGeometry(2.4, .18, 10, 40, Math.PI), new THREE.MeshStandardMaterial({ color: 0x9fffd8, emissive: 0x30ffa8, emissiveIntensity: 1.6 })); g.add(a); g.userData.i = i; return g; }
function giftCarry() { const g = MD.makeGift(0xc4161c); g.scale.setScalar(.8); return g; }
const Q = [
  { t: 'Kapitel 1: Neu im Wichteldorf', steps: [
    { k: 'talk', npc: 'Bürgermeister Bommel', say: 'Willkommen im Wichteldorf! Ich bin Bürgermeister Bommel. Jeder neue Wichtel lernt bei uns zuerst die wichtigsten Dinge. Geh zur Wichtel-Akademie, Professor Knopf wartet schon.', txt: 'Sprich mit Bürgermeister Bommel' },
    { k: 'talk', npc: 'Professor Knopf', say: 'Ah, der Neue! Regel Nummer 1: Ein Wichtel lässt sich nie erwischen. Regel Nummer 2: Ohne Wissen kein guter Wichtel. Setz dich, wir machen gleich einen Test!', txt: 'Sprich mit Professor Knopf bei der Akademie' },
    { k: 'job', job: 'school', txt: 'Mach den Unterricht in der Wichtel-Akademie', at: () => doorPos('schule') },
    { k: 'job', job: 'bake', txt: 'Hilf Oma Zimt in der Bäckerei beim Backen', at: () => doorPos('baeckerei') },
    { k: 'talk', npc: 'Bürgermeister Bommel', say: 'Bravo! Du bist jetzt offiziell ein Wichtel des Dorfes. Hier ist deine Belohnung. Und schau dich um: Mit Doppelsprung kommst du über Kisten sogar auf die Dächer!', txt: 'Zurück zu Bürgermeister Bommel', reward: 25 }
  ] },
  { t: 'Kapitel 2: Der Wunschzettel-Sturm', steps: [
    { k: 'talk', npc: 'Frau Post', say: 'Oh nein, oh nein! Ein Windstoss hat mir 8 Wunschzettel aus dem Sack geweht. Sie liegen überall im Dorf, einer sogar auf einem Dach! Bitte sammle sie ein, die Kinder warten!', txt: 'Sprich mit Frau Post' },
    { k: 'collect', n: 8, spawn: 'letters', txt: 'Sammle die verwehten Wunschzettel' },
    { k: 'talk', npc: 'Frau Post', say: 'Alle 8! Du bist ein Schatz. Jetzt müssen sie nur noch sortiert werden …', txt: 'Bring die Briefe zu Frau Post' },
    { k: 'job', job: 'post', txt: 'Sortiere die Wunschzettel in der Post', at: () => doorPos('post'), reward: 30 }
  ] },
  { t: 'Kapitel 3: Wo ist Blitzi?', steps: [
    { k: 'talk', npc: 'Funki', say: 'Blitzi ist weg! Das freche Rentier ist heute Nacht abgehauen. Siehst du die leuchtenden Hufspuren? Folge ihnen in den Wald!', txt: 'Sprich mit Funki beim Rentierstall' },
    { k: 'trail', txt: 'Folge den Hufspuren in den Wald' },
    { k: 'lead', txt: 'Bring Blitzi zurück zum Rentierstall (er folgt dir)', at: () => new THREE.Vector3(42, 0, 22) },
    { k: 'talk', npc: 'Funki', say: 'Blitzi! Da bist du ja, du Ausreisser! Danke, kleiner Wichtel. Hilfst du mir noch, alle Rentiere zu füttern?', txt: 'Sprich mit Funki' },
    { k: 'job', job: 'stall', txt: 'Füttere die Rentiere (sammle das Futter)', at: () => doorPos('stall'), reward: 35 }
  ] },
  { t: 'Kapitel 4: Die grosse Schneeballschlacht', steps: [
    { k: 'talk', npc: 'Flocki', say: 'Hey du! Ich bin der beste Schneeballwerfer im Dorf. Glaubst du, du kannst mich schlagen? Triff zuerst alle 10 Zielscheiben auf dem Dorfplatz, und zwar in 60 Sekunden!', txt: 'Sprich mit Flocki' },
    { k: 'targets', n: 10, time: 60, txt: 'Triff 10 Zielscheiben mit Schneebällen (F / Schneeball-Knopf)' },
    { k: 'hitnpc', npc: 'Flocki', n: 3, txt: 'Jetzt Revanche: Triff Flocki 3-mal!' },
    { k: 'talk', npc: 'Flocki', say: 'Okay, okay, du hast gewonnen! Du bist echt gut. Ab jetzt bist du mein bester Freund.', txt: 'Sprich mit Flocki', reward: 40 }
  ] },
  { t: 'Kapitel 5: Rennen um den Eissee', steps: [
    { k: 'talk', npc: 'Lotte', say: 'Jedes Jahr gibt es das grosse Wichtel-Rennen um den Eissee. Lauf durch alle 8 leuchtenden Tore in 70 Sekunden! Auf dem Eis rutschst du, pass auf!', txt: 'Sprich mit Lotte bei der Bibliothek' },
    { k: 'race', time: 70, txt: 'Lauf durch alle Tore!' },
    { k: 'talk', npc: 'Lotte', say: 'Wahnsinn, was für ein Tempo! Du bist der neue Rennmeister!', txt: 'Sprich mit Lotte', reward: 40 }
  ] },
  { t: 'Kapitel 6: Geschenke-Lieferdienst', steps: [
    { k: 'job', job: 'toy', txt: 'Baue Spielzeug in der Werkstatt', at: () => doorPos('werkstatt') },
    { k: 'deliver', n: 3, txt: 'Bring die 3 Geschenke zu den Wichtelhäusern (Tür)' },
    { k: 'talk', npc: 'Bürgermeister Bommel', say: 'Die ganze Nachbarschaft redet von dir! So einen fleissigen Wichtel hatten wir lange nicht.', txt: 'Sprich mit Bürgermeister Bommel', reward: 45 }
  ] },
  { t: 'Kapitel 7: Der erste Streich', steps: [
    { k: 'talk', npc: 'Professor Knopf', say: 'Jetzt kommt die Meisterprüfung. Flieg mit dem Wichtelmobil durch das Nordlicht-Tor in die Menschenwelt und mach einen Streich, ohne dass das Kind aufwacht. Viel Glück!', txt: 'Sprich mit Professor Knopf' },
    { k: 'fly', txt: 'Steig ins Wichtelmobil auf dem Landeplatz', at: () => new THREE.Vector3(W.PAD.x, 0, W.PAD.z) },
    { k: 'mission', txt: 'Flieg durch das Nordlicht-Tor und mach einen Streich', at: () => W.PORTAL.clone() },
    { k: 'talk', npc: 'Professor Knopf', say: 'Ausgezeichnet! Niemand hat dich gesehen. Du hast die Prüfung bestanden, Meisterwichtel in Ausbildung!', txt: 'Melde dich bei Professor Knopf', reward: 60 }
  ] },
  { t: 'Kapitel 8: Herr der Ringe am Himmel', steps: [
    { k: 'rings', n: 12, txt: 'Flieg mit dem Wichtelmobil durch 12 Nordlicht-Ringe' },
    { k: 'talk', npc: 'Flocki', say: 'Ich hab dich am Himmel gesehen! Das sah unglaublich aus!', txt: 'Erzähl es Flocki', reward: 50 }
  ] },
  { t: 'Kapitel 9: Das grosse Dorffest', steps: [
    { k: 'talk', npc: 'Bürgermeister Bommel', say: 'Heute Abend ist das grosse Dorffest! Hilf mir, das Dorf zu schmücken: Stell 3 Sachen aus dem Bau-Laden auf.', txt: 'Sprich mit Bürgermeister Bommel' },
    { k: 'build', n: 3, txt: 'Bau 3 Sachen ins Dorf', at: () => doorPos('laden') },
    { k: 'talk', npc: 'Bürgermeister Bommel', say: 'Es ist wunderschön! Liebe Wichtel, ich ernenne unseren Freund zum DORFHELDEN! Feuerwerk los!', txt: 'Geh zum Fest bei Bürgermeister Bommel', reward: 100, fireworks: true }
  ] }
];

// ================= Hauptgeschichte: Der Fall des verschwundenen Nordsterns =================
const TOWER = new THREE.Vector3(118, 0, -150);
const STORY = [
  { t: 'Kapitel 10: Der Stern ist weg!', day: 0, steps: [
    { k: 'scene', at: () => new THREE.Vector3(0, 0, 0), lines: [['Erzähler', 'Mitten in der Nacht. Das ganze Wichteldorf schläft …'], ['Erzähler', 'Plötzlich: ein eisiges Knistern. Ein Schatten huscht über den Dorfplatz.'], ['Bürgermeister Bommel', 'NEIN! Der Nordstern! Er ist weg! Ohne ihn findet der Weihnachtsmann den Weg nicht!'], ['Erzähler', 'Auf dem grossen Weihnachtsbaum leuchtet nichts mehr. Nur Eis glitzert im Schnee.']], txt: 'Was ist auf dem Dorfplatz passiert?' },
    { k: 'talk', npc: 'Bürgermeister Bommel', say: 'Das ist eine Katastrophe! Ohne den Nordstern gibt es kein Weihnachten. Du bist unser bester Wichtel. Bitte finde heraus, wer das war! Schau dir zuerst den Platz genau an.', txt: 'Sprich mit Bürgermeister Bommel' },
    { k: 'collect', n: 5, mesh: 'clue', spots: [[3, 5, 0], [-6, -4, 0], [9, -7, 0], [-11, 8, 0], [14, 2, 0]], txt: 'Suche Spuren rund um den Weihnachtsbaum' },
    { k: 'talk', npc: 'Professor Knopf', say: 'Zeig her … Das sind keine normalen Eiskristalle. Die sind magisch! So etwas kann nur ein Eiszauberer machen. Ich habe da einen schlimmen Verdacht …', txt: 'Bring die Eiskristalle zu Professor Knopf', reward: 30 }
  ] },
  { t: 'Kapitel 11: Die Eisspur', day: 1, steps: [
    { k: 'talk', npc: 'Professor Knopf', say: 'Vor langer Zeit lebte hier Graf Frostbart. Er hasst Weihnachten. Seit Jahren hat ihn niemand gesehen. Folge der Eisspur, vielleicht führt sie zu ihm.', txt: 'Hör Professor Knopf zu' },
    { k: 'trail', from: [0, -18], to: () => [REG.cave.x + 6, REG.cave.z + 6], txt: 'Folge der glitzernden Eisspur' },
    { k: 'talk', npc: 'Höhlenforscher Ole', say: 'Die Spur? Die geht hier vorbei und dann weiter in die Berge. Gestern Nacht hab ich ein blaues Licht gesehen. Ganz oben, beim alten Eisturm im Nordosten!', txt: 'Frag Höhlenforscher Ole', reward: 30 }
  ] },
  { t: 'Kapitel 12: Zeugen gesucht', day: 2, steps: [
    { k: 'talk', npc: 'Frieda', say: 'Ja! Ich hab gestern Nacht jemanden gesehen. Klein, mit einer grauen Mütze. Er ist zum Markt gerannt!', txt: 'Frag Frieda in der Neustadt' },
    { k: 'talk', npc: 'Pips', say: 'Ich hab gar nix gesehen. Aber Knut hat heute ganz komisch geschaut. Und seine Mütze ist grau!', txt: 'Frag Pips' },
    { k: 'talk', npc: 'Opa Fichte', say: 'Frostbart … Den kenne ich noch von früher. Er war nicht immer böse. Er war einfach sehr allein. Pass gut auf dich auf.', txt: 'Frag Opa Fichte', reward: 35 }
  ] },
  { t: 'Kapitel 13: Proviant für die Suche', day: 3, steps: [
    { k: 'talk', npc: 'Oma Zimt', say: 'Eine Suche in den Bergen? Nicht mit leerem Bauch! Kauf im Wichtel-Markt ein und back dir Zimtsterne. Mehl, Zucker, Zimt und ein Ei.', txt: 'Sprich mit Oma Zimt' },
    { k: 'job', job: 'shop', txt: 'Kauf im Wichtel-Markt ein (Mehl, Zucker, Zimt, Eier)', at: () => doorPos('markt') },
    { k: 'job', job: 'cook', txt: 'Koch zuhause etwas für die Reise', at: () => doorPos('home'), reward: 40 }
  ] },
  { t: 'Kapitel 14: Spur in der Menschenwelt', day: 4, steps: [
    { k: 'talk', npc: 'Lotte', say: 'Hast du gehört? Ein Splitter vom Nordstern ist in die Menschenwelt gefallen, nach Volketswil! Flieg hin und schau dich um!', txt: 'Sprich mit Lotte' },
    { k: 'visit', dest: 'volketswil', txt: 'Flieg nach Volketswil (über den Dorfrand hinaus)' },
    { k: 'mission', txt: 'Mach einen Streich in einem Kinderhaus und such dort nach dem Splitter', reward: 50 }
  ] },
  { t: 'Kapitel 15: Der Verdächtige', day: 5, steps: [
    { k: 'talk', npc: 'Knut', say: 'W-was? Ich? Nein! Ich war das nicht! Ich … ich muss jetzt dringend weg!', txt: 'Stell Knut zur Rede' },
    { k: 'race', time: 75, txt: 'Knut rennt weg! Jag ihn um den Eissee (alle Tore)!' },
    { k: 'talk', npc: 'Knut', say: 'Okay, okay … Ich war es. Aber Graf Frostbart hat mich gezwungen! Er hat gesagt, sonst friert er unser ganzes Dorf ein. Es tut mir so leid!', txt: 'Hör dir Knuts Geständnis an', reward: 50 }
  ] },
  { t: 'Kapitel 16: Frostbarts Eissoldaten', day: 6, steps: [
    { k: 'scene', at: () => TOWER.clone(), lines: [['Erzähler', 'Hoch oben in den Bergen steht ein Turm aus blauem Eis.'], ['Graf Frostbart', 'Hahaha! Der Nordstern gehört jetzt MIR! Und niemand wird ihn je zurückholen!'], ['Graf Frostbart', 'Meine Eissoldaten bewachen den Weg. Kein Wichtel kommt hier vorbei!']], txt: 'Was passiert beim Eisturm?' },
    { k: 'talk', npc: 'Flocki', say: 'Eissoldaten? Pah! Mit Schneebällen werden wir mit denen fertig. Üb zuerst an den Zielscheiben!', txt: 'Hol dir Hilfe bei Flocki' },
    { k: 'targets', n: 12, time: 70, txt: 'Triff 12 Eissoldaten-Ziele mit Schneebällen', reward: 55 }
  ] },
  { t: 'Kapitel 17: Durch die Nordlichter', day: 7, steps: [
    { k: 'talk', npc: 'Funki', say: 'Zum Eisturm kommst du nur von oben. Flieg durch die Nordlicht-Ringe, die geben dem Wichtelmobil Kraft für den hohen Berg!', txt: 'Sprich mit Funki' },
    { k: 'rings', n: 8, txt: 'Flieg durch 8 Nordlicht-Ringe', reward: 55 }
  ] },
  { t: 'Kapitel 18: Das Rätsel am Tor', day: 8, steps: [
    { k: 'goto', at: () => TOWER.clone(), r: 12, txt: 'Geh zum Eisturm im Nordosten' },
    { k: 'riddle', q: 'Das Eistor spricht: «Was wird nasser, je mehr es trocknet?»', a: ['Ein Handtuch', 'Ein Schneemann', 'Ein Fisch', 'Eine Wolke'], ok: 0, txt: 'Löse das Rätsel am Eistor' },
    { k: 'riddle', q: '«Ich habe Hände, aber kann nicht klatschen. Wer bin ich?»', a: ['Ein Handschuh', 'Eine Uhr', 'Ein Baum', 'Ein Wichtel'], ok: 1, txt: 'Löse das zweite Rätsel', reward: 60 }
  ] },
  { t: 'Kapitel 19: Geschenke in Gefahr', day: 9, steps: [
    { k: 'talk', npc: 'Bürgermeister Bommel', say: 'Frostbart lässt Eis auf die Häuser regnen! Bring schnell die Geschenke in Sicherheit, zu den Wichtelhäusern!', txt: 'Sprich mit Bürgermeister Bommel' },
    { k: 'deliver', n: 3, txt: 'Bring 3 Geschenke in Sicherheit', reward: 60 }
  ] },
  { t: 'Kapitel 20: Der Plan', day: 10, steps: [
    { k: 'talk', npc: 'Professor Knopf', say: 'Ich habe es! Frostbarts Eis schmilzt bei Wärme. Ein Wichtel-Kakao mit extra Zimt, das ist unsere Geheimwaffe!', txt: 'Hör Professor Knopf zu' },
    { k: 'job', job: 'cafe', txt: 'Hol Kakao im Kakao-Café', at: () => doorPos('cafe') },
    { k: 'job', job: 'toy', txt: 'Bau in der Werkstatt eine Kakao-Kanone', at: () => doorPos('werkstatt'), reward: 60 }
  ] },
  { t: 'Kapitel 21: Showdown im Eisturm', day: 11, steps: [
    { k: 'goto', at: () => TOWER.clone(), r: 10, txt: 'Zum Eisturm, jetzt gilt es!' },
    { k: 'scene', at: () => TOWER.clone(), lines: [['Graf Frostbart', 'DU schon wieder! Du gibst wohl nie auf?'], [null, 'Niemals! Gib den Nordstern zurück!'], ['Graf Frostbart', 'Dann zeig mir, was du kannst, kleiner Wichtel!']], txt: 'Stell dich Graf Frostbart' },
    { k: 'targets', n: 15, time: 75, txt: 'Triff Frostbarts Eisschilde (15 Ziele)!' },
    { k: 'hitnpc', npc: 'Graf Frostbart', n: 3, txt: 'Triff Graf Frostbart 3-mal mit Schneebällen!', reward: 80 }
  ] },
  { t: 'Kapitel 22: Die Wahrheit', day: 12, steps: [
    { k: 'scene', at: () => TOWER.clone(), lines: [['Graf Frostbart', '… Ich gebe auf. Hier, nimm den Stern.'], ['Graf Frostbart', 'Weisst du, warum ich ihn genommen habe? Jedes Jahr feiert ihr zusammen. Und ich sitze hier oben. Ganz allein.'], ['Erzähler', 'Eine kleine Eisträne läuft über Frostbarts Bart.']], txt: 'Was sagt Graf Frostbart?' },
    { k: 'talk', npc: 'Graf Frostbart', say: 'Niemand hat mich je eingeladen. Nicht ein einziges Mal. Bring den Stern zurück. Ich bleibe hier.', txt: 'Sprich mit Graf Frostbart', reward: 60 }
  ] },
  { t: 'Kapitel 23: Eine Einladung', day: 13, steps: [
    { k: 'talk', npc: 'Opa Fichte', say: 'Ich hab es doch gesagt. Er war nur allein. Wie wäre es, wenn wir ihn zum Dorffest einladen? Ein selbstgebackenes Geschenk wäre schön.', txt: 'Erzähl es Opa Fichte' },
    { k: 'job', job: 'bake', txt: 'Back in der Bäckerei ein Geschenk für Frostbart', at: () => doorPos('baeckerei') },
    { k: 'talk', npc: 'Graf Frostbart', say: 'Für … mich? Zimtsterne? Und eine Einladung? Ich … ich komme. Danke, kleiner Wichtel.', txt: 'Bring Frostbart das Geschenk und die Einladung', reward: 70 }
  ] },
  { t: 'Kapitel 24: Das schönste Fest', day: 14, steps: [
    { k: 'build', n: 3, txt: 'Schmück das Dorf: Bau 3 Sachen für das Fest', at: () => doorPos('laden') },
    { k: 'scene', at: () => new THREE.Vector3(0, 0, 0), fireworks: true, lines: [['Bürgermeister Bommel', 'Liebe Wichtel! Der Nordstern leuchtet wieder!'], ['Graf Frostbart', 'Und dieses Jahr … feiere ich mit euch. Wenn ihr mich lasst.'], ['Alle Wichtel', 'HURRA! Frohe Weihnachten, Frostbart!'], ['Erzähler', 'Und so wurde aus dem eisigsten Wichtel der Welt ein Freund. Ende.']], txt: 'Das grosse Fest!' },
    { k: 'talk', npc: 'Bürgermeister Bommel', say: 'Du hast Weihnachten gerettet. Und einen Freund gefunden. Du bist der grösste Held, den das Wichteldorf je hatte!', txt: 'Lass dich feiern', reward: 150, fireworks: true }
  ] },
];
Q.push(...STORY);
// Ganzjährig: Ein neues Kapitel pro Tag, sobald das vorherige fertig ist (kein Adventskalender)
function storyDayOk(ch) { if (!ch || ch.day === undefined || ch.day === 0 || QP.has('alle')) return true; const i = Q.indexOf(ch), prev = (S.chDone || {})[i - 1]; return !prev || prev !== today(); }
function clueMesh() { const g = new THREE.Group(); const c = new THREE.Mesh(new THREE.OctahedronGeometry(.32, 0), new THREE.MeshStandardMaterial({ color: 0xbfeaff, emissive: 0x6fd6ff, emissiveIntensity: 1.6, roughness: .1, metalness: .3, transparent: true, opacity: .9 })); c.scale.y = 1.6; c.position.y = .5; g.add(c); g.userData.spin = true; return g; }
function iceTower() { const g = new THREE.Group(), ice = new THREE.MeshStandardMaterial({ color: 0x9fd8ff, emissive: 0x2a6aaa, emissiveIntensity: .5, roughness: .15, metalness: .2, transparent: true, opacity: .92 });
  const b = new THREE.Mesh(new THREE.CylinderGeometry(4, 6, 22, 7), ice); b.position.y = 11; g.add(b); const top = new THREE.Mesh(new THREE.ConeGeometry(5, 10, 7), ice); top.position.y = 27; g.add(top);
  for (let i = 0; i < 7; i++) { const a = i / 7 * 6.28, sp = new THREE.Mesh(new THREE.ConeGeometry(1.2, 9, 5), ice); sp.position.set(Math.cos(a) * 7, 4, Math.sin(a) * 7); sp.rotation.z = Math.cos(a) * .3; sp.rotation.x = -Math.sin(a) * .3; g.add(sp); }
  const l = new THREE.PointLight(0x6fd6ff, 60, 50, 1.4); l.position.y = 24; g.add(l); return g; }
{ const tw = iceTower(); tw.position.set(TOWER.x, W.H(TOWER.x, TOWER.z) - .5, TOWER.z); village.add(tw); colliders.push({ x: TOWER.x, z: TOWER.z, hw: 5, hd: 5, ry: 0, top: W.H(TOWER.x, TOWER.z) + 22 }); }
// Zwischenszene: Kinobalken, Kamera kreist, Text Zeile für Zeile
const SCN = { on: false };
function playScene(s, done) {
  let el = $('#scene'); if (!el) { el = document.createElement('div'); el.id = 'scene'; el.innerHTML = '<div class="bar top"></div><div class="bar bot"><div class="who"></div><div class="line"></div><small>Tippen = weiter</small></div>'; document.body.appendChild(el); }
  const at = s.at ? s.at() : P.pos.clone(); SCN.on = true; SCN.at = at; SCN.prev = P.mode; P.mode = 'ui'; el.classList.add('on'); let i = 0;
  const show = () => { const [w, t] = s.lines[i]; el.querySelector('.who').textContent = w || (S.name || 'Du'); el.querySelector('.line').textContent = t; const my = i; playVO(voId(s, i), () => setTimeout(() => { if (i === my && SCN.on) next(); }, 700)); };
  const next = e => { e && e.preventDefault(); stopVO(); i++; if (i >= s.lines.length) { el.classList.remove('on'); el.onclick = null; SCN.on = false; P.mode = SCN.prev === 'ui' ? 'walk' : SCN.prev; if (s.fireworks) fireworks(); done(); return; } show(); };
  el.onclick = next; show();
}
function sceneCam(dt) { if (!SCN.on) return;
  if (SCN.path) { SCN.t += dt; const u = Math.min(1, SCN.t / SCN.dur), seg = u * (SCN.path.length - 1), i = Math.min(SCN.path.length - 2, Math.floor(seg)), f = seg - i, a = SCN.path[i], b = SCN.path[i + 1], e = f * f * (3 - 2 * f); SCN.at = new THREE.Vector3(a[0] + (b[0] - a[0]) * e, 0, a[1] + (b[1] - a[1]) * e); CAM.dist = 70 - 58 * u; CAM.pitch = .62 - .27 * u; CAM.yaw += dt * .35; CAM.tgt.set(SCN.at.x, W.H(SCN.at.x, SCN.at.z) + 3 + 10 * (1 - u), SCN.at.z); if (u >= 1) SCN.end(); return; }
  CAM.yaw += dt * .25; CAM.pitch += (.32 - CAM.pitch) * dt; CAM.dist += (22 - CAM.dist) * dt; CAM.tgt.lerp(new THREE.Vector3(SCN.at.x, W.H(SCN.at.x, SCN.at.z) + 4, SCN.at.z), Math.min(1, dt * 1.5)); }
function riddle(s) {
  panel(`<h2>❄️ Das Eistor</h2><p class="say">${s.q}</p><div class="rlist">${s.a.map((a, i) => `<button class="btn" data-a="${i}">${a}</button>`).join('')}</div>`);
  $('#panel').addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (!b) return; if (+b.dataset.a === s.ok) { closePanel(); toast('✅ Richtig! Das Eistor knackt …', 2500); stepDone(); } else { sfx('fail'); b.classList.add('off'); toast('❌ Falsch! Versuch es nochmal.'); } });
}

function qState() { if (!S.q) S.q = { ch: 0, st: 0, n: 0 }; return S.q; }
function curStep() { const q = qState(); const ch = Q[q.ch]; if (ch && !storyDayOk(ch)) return null; return ch ? ch.steps[q.st] : null; }
const QS = { objs: [], blitzi: null, carry: null, timer: 0, gate: 0 };
function clearQ() { QS.objs.forEach(o => qGroup.remove(o)); QS.objs = []; targets.length = 0; if (QS.carry) { player.remove(QS.carry); QS.carry = null; } }
function setupStep() {
  clearQ(); const s = curStep(); renderQuest(); { const q = qState(); const stolen = q.ch >= 9 && !(q.ch === 23 && q.st >= 1) && q.ch < 24; try { if (V.anim.tree) V.anim.tree.userData.star.visible = !stolen; } catch (e) { } }
  if (!s) return;
  if (s.k === 'scene') setTimeout(() => { if (curStep() === s) playScene(s, stepDone); }, 500);
  if (s.k === 'riddle') setTimeout(() => { if (curStep() === s) riddle(s); }, 700);
  if (s.k === 'goto') { const at = s.at(); const m = new THREE.Mesh(new THREE.CylinderGeometry(2, 2, 40, 24, 1, true), new THREE.MeshBasicMaterial({ color: 0x9fd8ff, transparent: true, opacity: .22, side: THREE.DoubleSide, depthWrite: false })); m.position.set(at.x, W.H(at.x, at.z) + 20, at.z); qGroup.add(m); QS.objs.push(m); }
  if (s.k === 'trail' && s.to) { const to = s.to(); for (let i = 0; i <= 26; i++) { const t = i / 26, x = s.from[0] + (to[0] - s.from[0]) * t + Math.sin(t * 11) * 3, z = s.from[1] + (to[1] - s.from[1]) * t; const c = clueMesh(); c.scale.setScalar(.6); c.position.set(x, W.H(x, z), z); qGroup.add(c); QS.objs.push(c); } QS.trailEnd = new THREE.Vector3(to[0], 0, to[1]); }
  if (s.k === 'collect') { const spots = s.spots || [[12, 22, 0], [-18, 26, 0], [40, -4, 0], [-44, -8, 0], [22, -40, 0], [-30, 40, 0], [60, 34, 0], [-30, -20, 'roof']]; spots.slice(qState().n).forEach(([x, z, r]) => { const l = s.mesh === 'clue' ? clueMesh() : letterMesh(); let y = W.H(x, z) + .5; if (r === 'roof') { const c = colliders.find(c => Math.hypot(c.x - x, c.z - z) < 2); y = (c ? c.top + c.roof.rh + .6 : 8); } l.position.set(x, y, z); qGroup.add(l); QS.objs.push(l); }); }
  if (s.k === 'trail' && !s.to) { const from = new THREE.Vector2(44, 8), to = new THREE.Vector2(96, -62); for (let i = 0; i <= 22; i++) { const t = i / 22, x = from.x + (to.x - from.x) * t + Math.sin(t * 9) * 4, z = from.y + (to.y - from.y) * t; const hp = new THREE.Mesh(new THREE.CircleGeometry(.22, 12), new THREE.MeshBasicMaterial({ color: 0x7affd0, transparent: true, opacity: .85, depthWrite: false })); hp.rotation.x = -Math.PI / 2; hp.position.set(x, W.H(x, z) + .05, z); qGroup.add(hp); QS.objs.push(hp); }
    if (!QS.blitzi) { QS.blitzi = MD.makeReindeer(); QS.blitzi.scale.setScalar(.85); village.add(QS.blitzi); } QS.blitzi.position.set(96, W.H(96, -62), -62); }
  if (s.k === 'lead' && !QS.blitzi) { QS.blitzi = MD.makeReindeer(); QS.blitzi.scale.setScalar(.85); village.add(QS.blitzi); QS.blitzi.position.set(P.pos.x + 3, 0, P.pos.z); }
  if (s.k === 'targets') { for (let i = 0; i < s.n; i++) { const a = i / s.n * Math.PI * 2 + .3, r = 20 + (i % 3) * 2.5, x = Math.cos(a) * r, z = Math.sin(a) * r; const t = targetMesh(); t.position.set(x, W.H(x, z), z); t.rotation.y = Math.atan2(-x, -z) + Math.PI; qGroup.add(t); QS.objs.push(t); t.userData.board = t.children[0]; targets.push(t.children[0]); t.children[0].userData.root = t; } QS.timer = s.time; }
  if (s.k === 'race') { const L = W.LAKE, pts = []; for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; pts.push([L.x + Math.cos(a) * (L.r + 5), L.z + Math.sin(a) * (L.r + 5)]); } pts.forEach(([x, z], i) => { const g = archMesh(i); g.position.set(x, W.H(x, z), z); const a = i / 8 * Math.PI * 2; g.rotation.y = -a; qGroup.add(g); QS.objs.push(g); }); QS.gate = 0; QS.timer = s.time; raceStyle(); }
  if (s.k === 'deliver') { QS.carry = giftCarry(); QS.carry.position.set(0, 1.75, 0); player.add(QS.carry); QS.homes = V.doors.filter(d => !d.job).sort((a, b) => a.pos.distanceTo(P.pos) - b.pos.distanceTo(P.pos)).slice(0, 3).map(d => d.pos.clone()); QS.homes.slice(qState().n).forEach(p => { const m = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.2, 6, 24, 1, true), new THREE.MeshBasicMaterial({ color: 0xffd27a, transparent: true, opacity: .25, side: THREE.DoubleSide, depthWrite: false })); m.position.set(p.x, W.H(p.x, p.z) + 3, p.z); m.userData.home = p; qGroup.add(m); QS.objs.push(m); }); }
}
function raceStyle() { QS.objs.forEach(o => { const on = o.userData.i === QS.gate; o.children[0].material.emissive.set(on ? 0xffc040 : 0x30ffa8); o.children[0].material.emissiveIntensity = on ? 2.6 : .5; o.visible = o.userData.i >= QS.gate; }); }
function stepDone() {
  const s = curStep(), q = qState(); if (!s) return;
  if (s.reward) { addCandy(s.reward); addXP(s.reward); }
  if (s.fireworks) fireworks();
  q.st++; q.n = 0; sfx('ok'); FX.emit(P.pos.clone().setY(P.pos.y + 1), 30, { speed: 3, life: 1, size: .45, glow: 1, color: 0x9fffd8, grav: 1 }); P.cheer = 1;
  if (q.st >= Q[q.ch].steps.length) { toast('🏆 ' + Q[q.ch].t + ' geschafft!', 4500); sfx('rank'); q.ch++; q.st = 0; addXP(40); if (Q[q.ch]) { const nt = Q[q.ch].t; S.chDone = S.chDone || {}; S.chDone[q.ch - 1] = today(); setTimeout(() => toast(storyDayOk(Q[q.ch]) ? 'Neues Kapitel: ' + nt : '📖 Morgen geht die Geschichte weiter: ' + nt, 4500), 4600); } else setTimeout(() => toast('🎉 Du hast die ganze Geschichte geschafft! Jetzt warten jeden Tag neue Aufgaben im Rathaus.', 6000), 4600); }
  save(); setupStep();
}
function questTalk(name) {
  const s = curStep(); if (!s || s.k !== 'talk' || s.npc !== name) return false;
  panel(`<h2>${name}</h2><p class="say">«${s.say}»</p><button class="btn" data-close>${s.reward ? 'Danke!' : 'Mach ich!'}</button>`); playVO(voId(s)); const pb = $('#panel [data-close]'); if (pb) pb.addEventListener('click', stopVO); stepDone(); return true;
}
function questEvent(type, data) {
  const s = curStep(), q = qState(); if (!s) return;
  if (s.k === 'job' && type === s.job) stepDone();
  else if (s.k === 'mission' && type === 'mission') stepDone();
  else if (s.k === 'visit' && type === 'visit' && data === s.dest) stepDone();
  else if (s.k === 'build' && type === 'build') { q.n++; renderQuest(); if (q.n >= s.n) stepDone(); else save(); }
  else if (s.k === 'rings' && type === 'rings') { q.n++; renderQuest(); if (q.n >= s.n) stepDone(); else save(); }
  else if (s.k === 'target' + 's' && type === 'target') { const root = data.userData.root; if (!root.visible) return; root.visible = false; FX.emit(root.position.clone().setY(1.6), 25, { speed: 3, life: .8, size: .4, glow: 1, color: 0xff6a6a, grav: 2 }); targets.splice(targets.indexOf(data), 1); q.n++; sfx('coin'); renderQuest(); if (q.n >= s.n) stepDone(); }
  else if (s.k === 'hitnpc' && type === 'hitnpc' && data === s.npc) { q.n++; renderQuest(); if (q.n >= s.n) stepDone(); }
}
const QUESTAPI = { ev: (t, d) => { if (t === 'hitnpc') return; questEvent(t, d); } };
function updateQuest(dt) {
  const s = curStep(), q = qState(); if (!s || P.scene !== village) return;
  for (const o of QS.objs) if (o.userData.spin) { o.rotation.y += dt * 2; o.position.y += Math.sin(T * 3 + o.position.x) * .003; }
  if (s.k === 'collect') for (const o of [...QS.objs]) { if (o.position.distanceTo(P.pos.clone().setY(P.pos.y + .6)) < 1.4) { qGroup.remove(o); QS.objs.splice(QS.objs.indexOf(o), 1); q.n++; sfx('star'); FX.emit(o.position, 20, { speed: 2.5, life: .8, size: .4, glow: 1, color: 0xfff0c0, grav: 1 }); toast('✉️ Wunschzettel ' + q.n + '/' + s.n); renderQuest(); save(); if (q.n >= s.n) stepDone(); break; } }
  if (s.k === 'goto') { const at = s.at(); if (Math.hypot(at.x - P.pos.x, at.z - P.pos.z) < (s.r || 8)) { stepDone(); return; } }
  if (s.k === 'trail' && s.to && QS.trailEnd && Math.hypot(QS.trailEnd.x - P.pos.x, QS.trailEnd.z - P.pos.z) < 5) { toast('Die Spur endet hier …'); stepDone(); return; }
  if (s.k === 'trail' && !s.to && QS.blitzi && QS.blitzi.position.distanceTo(P.pos) < 4) { toast('🦌 Da ist Blitzi! Er versteckt sich hinter einer Tanne.'); stepDone(); }
  if ((s.k === 'lead' || s.k === 'trail') && QS.blitzi) { const b = QS.blitzi; if (s.k === 'lead') { const to = P.pos.clone().sub(b.position); to.y = 0; const d = to.length(); if (d > 3) { to.normalize(); b.position.addScaledVector(to, Math.min(d - 3, dt * (d > 8 ? 9 : 5))); b.rotation.y = Math.atan2(-to.z, to.x); b.userData.legs.forEach((l, i) => l.rotation.z = Math.sin(T * 12 + i * 1.6) * .5); } b.position.y = W.H(b.position.x, b.position.z); if (b.position.distanceTo(new THREE.Vector3(42, b.position.y, 22)) < 6) { village.remove(b); QS.blitzi = null; stepDone(); } } else { b.userData.head.rotation.z = Math.sin(T * 2) * .2; } }
  if (s.k === 'targets') { QS.timer -= dt; for (const o of QS.objs) if (o.visible) o.rotation.y += Math.sin(T + o.position.x) * dt * .5; if (QS.timer <= 0) { toast('⏱ Zeit um! Nochmal von vorn.'); q.n = 0; setupStep(); } renderQuestTimer(); }
  if (s.k === 'race') { QS.timer -= dt; const g = QS.objs.find(o => o.userData.i === QS.gate); if (g && Math.hypot(g.position.x - P.pos.x, g.position.z - P.pos.z) < 2.8) { QS.gate++; sfx('coin'); FX.emit(g.position.clone().setY(2), 20, { speed: 3, life: .8, size: .4, glow: 1, color: 0x9fffd8, grav: 0 }); if (QS.gate >= 8) { stepDone(); return; } raceStyle(); } if (QS.timer <= 0) { toast('⏱ Zu langsam! Versuch es nochmal.'); QS.gate = 0; QS.timer = s.time; raceStyle(); } renderQuestTimer(); }
  if (s.k === 'deliver') for (const o of [...QS.objs]) { const h = o.userData.home; if (Math.hypot(h.x - P.pos.x, h.z - P.pos.z) < 2.6) { qGroup.remove(o); QS.objs.splice(QS.objs.indexOf(o), 1); q.n++; sfx('bell'); toast('🎁 Geschenk geliefert! (' + q.n + '/3)'); FX.emit(h.clone().setY(W.H(h.x, h.z) + 1.5), 25, { speed: 3, life: 1, size: .4, glow: 1, color: 0xffd27a, grav: 1 }); renderQuest(); save(); if (q.n >= s.n) { stepDone(); } break; } }
  if (s.k === 'fly' && P.mode === 'fly') stepDone();
}
function questTarget() {
  const s = curStep(); if (!s) return null; const q = qState();
  if (s.k === 'talk') { const n = npcBy(s.npc); return n ? { txt: s.txt, pos: n.m.position } : null; }
  if (s.at) return { txt: s.txt, pos: s.at() };
  if (s.k === 'collect' && QS.objs.length) { const o = QS.objs.slice().sort((a, b) => a.position.distanceTo(P.pos) - b.position.distanceTo(P.pos))[0]; return { txt: s.txt + ' (' + q.n + '/' + s.n + ')', pos: o.position }; }
  if (s.k === 'trail') return { txt: s.txt, pos: new THREE.Vector3(96, 0, -62) };
  if (s.k === 'race') { const g = QS.objs.find(o => o.userData.i === QS.gate) || QS.objs[0]; return g ? { txt: s.txt + ' Tor ' + (QS.gate + 1) + '/8', pos: g.position } : null; }
  if (s.k === 'targets' && targets.length) return { txt: s.txt + ' ' + q.n + '/' + s.n, pos: targets[0].userData.root.position };
  if (s.k === 'deliver' && QS.objs.length) return { txt: s.txt + ' ' + q.n + '/3', pos: QS.objs[0].userData.home };
  if (s.k === 'hitnpc') { const n = npcBy(s.npc); return n ? { txt: s.txt + ' ' + q.n + '/' + s.n, pos: n.m.position } : null; }
  return { txt: s.txt, pos: null };
}
function renderQuest() { const s = curStep(), q = qState(), el = $('#quest'); if (!el) return; if (!s) { const ch = Q[q.ch]; el.innerHTML = ch ? `<small>${ch.t}</small><b>📖 Morgen geht die Geschichte weiter. Bis dann: Alltag, Tagesaufgaben, Erkunden und Streiche!</b>` : '<small>Dorfheld</small><b>Alle Kapitel geschafft! Tagesaufgaben gibt es im Rathaus.</b>'; return; } el.innerHTML = `<small>${Q[q.ch].t}</small><b>${s.txt}${s.n ? ' <span>' + q.n + '/' + s.n + '</span>' : ''}</b><i id="qtimer"></i>`; }
function renderQuestTimer() { const e = $('#qtimer'); if (e) e.textContent = Math.max(0, Math.ceil(QS.timer)) + ' s'; }
// ================= Wetter =================
const WX = { kind: 'schnee', t: 90, fog: .0075, snowMul: 1, wind: 0, tgt: { fog: .0075, snowMul: 1, wind: 0 } };
const WXK = { leicht: { fog: .006, snowMul: .5, wind: .1, txt: '🌨️ Leichter Schneefall.' }, nordlicht: { fog: .0038, snowMul: .05, wind: 0, txt: '🌌 Nordlicht! Schau in den Himmel!' }, klar: { fog: .0045, snowMul: .15, wind: 0, txt: '🌌 Klare Polarnacht – perfekt für Nordlichter!' }, schnee: { fog: .0075, snowMul: 1, wind: .3, txt: '❄️ Es schneit leise im Wichteldorf.' }, sturm: { fog: .02, snowMul: 3.2, wind: 5, txt: '🌨️ Schneesturm! Kaum Sicht – bleib in der Nähe der Häuser.' }, nebel: { fog: .03, snowMul: .3, wind: .2, txt: '🌫️ Dichter Nebel zieht über den See.' } };
function updateWeather(dt) {
  if (!WX.queue) { WX.queue = []; } while (WX.queue.length < 4) { const ks = Object.keys(WXK), prev = WX.queue.length ? WX.queue[WX.queue.length - 1][0] : WX.kind; let k; do k = ks[Math.floor(Math.random() * ks.length)]; while (k === prev); if (k === 'sturm' && Math.random() < .5) k = 'schnee'; if (k === 'nordlicht' && Math.random() < .4) k = 'klar'; WX.queue.push([k, 150 + Math.random() * 180]); }
  WX.t -= dt; if (WX.t <= 0) { const [k, dur] = WX.queue.shift(); WX.kind = k; WX.t = dur; Object.assign(WX.tgt, WXK[k]); if (P.scene === village && P.mode !== 'title') toast(WXK[k].txt, 3500); }
  const L = (a, b) => a + (b - a) * Math.min(1, dt * .25);
  WX.fog = L(WX.fog, WX.tgt.fog); WX.snowMul = L(WX.snowMul, WX.tgt.snowMul); WX.wind = L(WX.wind, WX.tgt.wind);
  village.fog.density = WX.fog; snow.userData.mul = WX.snowMul; snow.userData.wind = WX.wind;
  snow.material.opacity = Math.min(1, .35 + WX.snowMul * .3);
}

// ================= Feste (nach echtem Datum) =================
const FEST = { list: [], objs: [] };
function festivals() {
  const d = new Date(), m = d.getMonth() + 1, day = d.getDate(), key = d.getFullYear() + '-';
  const say = [];
  if ((m === 11 && day >= 1) || (m === 12 && day <= 5)) { FEST.list.push('laterne'); say.push('🏮 Laternen-Zeit! Am Abend laufen die Wichtel mit Laternen durchs Dorf.'); }
  if (m === 12 && day >= 1 && day <= 6) { FEST.list.push('klaus'); say.push('🎅 Der Samichlaus ist im Dorf! Er wartet beim Rathaus.' + (day === 6 ? ' Heute ist Samichlaustag!' : '')); }
  if (m === 12 && day >= 7 && day <= 23) { FEST.list.push('markt'); say.push('🎄 Weihnachtsmarkt-Nächte: Auf dem Markt gibt es heute doppelte Belohnungen beim Café.'); }
  if (m === 12 && day >= 24 && day <= 26) { FEST.list.push('heilig'); say.push('🎁 Heiligabend! Streiche bei Kindern geben heute doppelt Zuckerstangen.'); }
  if ((m === 12 && day === 31) || (m === 1 && day === 1)) { FEST.list.push('silvester'); say.push('🎆 Silvester! Um Mitternacht (und jede Minute) knallt Feuerwerk über dem Dorf.'); }
  if (m === 1 && day >= 2 && day <= 6) { FEST.list.push('olymp'); say.push('🏅 Wichtel-Olympiade! Das Ringrennen gibt dreifache Belohnung.'); }
  // Laternen: jeder Wichtel trägt eine leuchtende Laterne
  if (FEST.list.includes('laterne')) npcs.forEach((n, i) => { const g = new THREE.Group(); const l = new THREE.Mesh(new THREE.SphereGeometry(.12, 12, 10), new THREE.MeshStandardMaterial({ color: [0xffb040, 0xff6a6a, 0x9fd0ff, 0xffe070][i % 4], emissive: [0xffb040, 0xff6a6a, 0x9fd0ff, 0xffe070][i % 4], emissiveIntensity: 2.2 })); l.position.set(.35, .75, .25); const st = new THREE.Mesh(new THREE.CylinderGeometry(.01, .01, .5, 4), new THREE.MeshStandardMaterial({ color: 0x3a2a1a })); st.position.set(.35, 1.05, .2); st.rotation.x = .4; g.add(l, st); n.m.add(g); });
  if (FEST.list.includes('klaus')) {
    const k = MD.makeWichtel({ coat: 'coatRed', hat: 0xc4161c, beard: true }); k.scale.setScalar(1.5); const dp = doorPos('rathaus'); k.position.set(dp.x + 3, W.H(dp.x + 3, dp.z + 3), dp.z + 3); village.add(k); FEST.klaus = k;
  }
  if (say.length) setTimeout(() => toast(say.join(' '), 6000), 5000);
}
function updateFest(dt) {
  if (FEST.klaus && P.scene === village) { MD.animateWichtel(FEST.klaus, dt, 0, { talk: FEST.klaus.position.distanceTo(P.pos) < 4 }); const d = FEST.klaus.position.distanceTo(P.pos); const tk = today(); if (d < 2.8 && S.fest.klaus !== tk) { S.fest.klaus = tk; addCandy(new Date().getDate() === 6 ? 60 : 20); addXP(20); sfx('bell'); toast('🎅 «Ho ho! Du warst ein fleissiger Wichtel.» Der Samichlaus schenkt dir Nüssli, Mandarinli und Zuckerstangen!', 5000); save(); } }
  if (FEST.list.includes('silvester') && P.scene === village) { const d = new Date(); FEST.fwT = (FEST.fwT || 0) - dt; if (FEST.fwT <= 0 && (d.getHours() >= 18 || d.getHours() < 2)) { FEST.fwT = 60; fireworks(); } }
}
// Feuerwerk über dem Dorfplatz
function fireworks() {
  const cols = [0xff4a4a, 0xffd27a, 0x7ad0ff, 0x8aff9a, 0xff7ae0, 0xffffff]; let k = 0;
  const one = () => { const p = new THREE.Vector3((Math.random() - .5) * 30, 26 + Math.random() * 14, (Math.random() - .5) * 30); FX.emit(p, 70, { speed: 9, life: 1.6, size: .7, glow: 1, color: cols[k % cols.length], grav: 3, spread: .2 }); tone(200 + Math.random() * 100, .4, 'sawtooth', .05); noiseBurst(.4, 1200, .2); if (++k < 24) setTimeout(one, 260 + Math.random() * 300); };
  one();
}
// Zufalls-Aufträge nach der Story (Auftragsbrett im Rathaus)

QUEST = { ev: questEvent };

// ================= Titel =================
function title() {
  const has = !!S.name; $('#title').classList.add('on');
  $('#tname').value = S.name || '';
  $('#tcont').style.display = has ? '' : 'none';
  const sel = (q, v) => [...document.querySelectorAll(q)].forEach(b => b.classList.toggle('on', b.dataset.v === String(v)));
  sel('[data-th]', S.hat); sel('[data-tc]', S.coat);
  document.querySelectorAll('[data-th]').forEach(b => b.onclick = () => { S.hat = +b.dataset.v; sel('[data-th]', S.hat); makePlayer(); village.add(player); });
  document.querySelectorAll('[data-tc]').forEach(b => b.onclick = () => { S.coat = b.dataset.v; sel('[data-tc]', S.coat); makePlayer(); village.add(player); });
  const go = () => { S.name = ($('#tname').value || '').trim().slice(0, 16) || S.name || 'Wichtel'; save(); $('#title').classList.remove('on'); audio(); P.mode = 'walk'; CAM.yaw = 0; hud(); renderTasks(); $('#hudwrap').classList.add('on'); const fin = () => { setupStep(); const t = tutTarget(); toast(t ? 'Hallo ' + S.name + '! ' + t.txt : 'Willkommen zurück, ' + S.name + '!', 4500); }; if (!QP.has('qa')) playIntro(fin); else fin(); };
  const land = () => { try { if (isTouch && document.documentElement.requestFullscreen && !document.fullscreenElement) document.documentElement.requestFullscreen({ navigationUI: 'hide' }).then(() => screen.orientation && screen.orientation.lock && screen.orientation.lock('landscape').catch(() => { })).catch(() => { }); } catch (e) { } };
  $('#tstart').onclick = () => { land(); go(); }; $('#tcont').onclick = () => { land(); go(); };
}

// ================= Hauptschleife =================
let last = performance.now(), T = 0, dayT = typeof S.dayT === 'number' ? S.dayT : .1;
P.speed = 0;
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(.05, (now - last) / 1000); last = now; T += dt;
  if (kakaoT > 0) kakaoT -= dt;
  updateNeeds(dt); updateWeather(dt); updateFest(dt); updateGear(dt); updatePass(dt); updateAmb(dt);
  { const ws = (P.mode === 'town' || P.mode === 'mission') ? .72 : 1; if (P.mode !== 'express' && P.mode !== 'travel' && player.scale.x !== ws) player.scale.setScalar(ws); }
  // Tag/Nacht (Polarnacht mit kurzer Dämmerung)
  fpsAcc += now - (PREVF || now); PREVF = now; fpsN++; if (fpsAcc > 2500 && !TEST) { const fps = fpsN * 1000 / fpsAcc; fpsAcc = 0; fpsN = 0; const np = fps < 45 ? Math.max(PRMIN, PR - .2) : fps > 56 ? Math.min(PRMAX, PR + .05) : PR; if (Math.abs(np - PR) > .01) { PR = np; renderer.setPixelRatio(PR); fit(); } }
  dayT = (dayT + dt / 1440) % 1; S.dayT = dayT; const day = Math.pow(Math.max(0, Math.sin(dayT * Math.PI * 2)), 1.2) * .8; DAYV = day;
  sky.material.uniforms.uTime.value = T; sky.material.uniforms.uNight.value = 1 - day; { const u = sky.material.uniforms.uAur; if (u) { const tg = WX.kind === 'nordlicht' ? 2.6 : WX.kind === 'klar' ? 1.1 : WX.kind === 'sturm' || WX.kind === 'nebel' ? 0 : .5; u.value += (tg - u.value) * Math.min(1, dt * .3); } }
  hemi.intensity = .75 + day * .9; sun.intensity = 1.2 + day * 1.4; sun.color.setRGB(.75 + day * .25, .82 + day * .1, 1 - day * .15);
  village.fog.color.setRGB(.05 + day * .35, .1 + day * .3, .21 + day * .3);
  const inVillage = P.scene === village;
  // Eingabe → Bewegung
  if (P.mode === 'walk' || P.mode === 'build' || P.mode === 'mission' || P.mode === 'inside' || P.mode === 'town') {
    const RM = inVillage ? null : (P.mode === 'mission' ? MS.kh : P.mode === 'town' ? TOWN : IN);
    let ix = (K.KeyD || K.ArrowRight ? 1 : 0) - (K.KeyA || K.ArrowLeft ? 1 : 0) + joy.x, iy = (K.KeyW || K.ArrowUp ? 1 : 0) - (K.KeyS || K.ArrowDown ? 1 : 0) + joy.y;
    const l = Math.hypot(ix, iy); if (l > 1) { ix /= l; iy /= l; }
    const mag = Math.min(1, l);
    const shift = K.ShiftLeft || K.ShiftRight;
    let sp = P.mode === 'mission' ? (shift || (joy.on && mag < .55) ? 2.4 : 6.5) : (shift || (joy.on && mag > .9) ? 9 : 5);
    if (kakaoT > 0 && P.mode !== 'mission') sp *= 1.45;
    if (S.food < 15 || S.energy < 15) sp *= .75;
    sp *= speedMul();
    if (P.mode === 'mission') sp *= 1.6;
    const fx = -Math.sin(CAM.yaw), fz = -Math.cos(CAM.yaw);
    const mx = (fx * iy + -fz * ix) * mag * sp, mz = (fz * iy + fx * ix) * mag * sp;
    const ice = inVillage && W.onIce(P.pos.x, P.pos.z); const accel = mx * P.vel.x + mz * P.vel.z > 0 || Math.hypot(P.vel.x, P.vel.z) < .5; const k = ice ? 1.2 : (mag > .05 ? (accel ? 14 : 9) : 7.5);
    if (P.onG && !ice && P.speed > 6 && mag > .3 && (mx * P.vel.x + mz * P.vel.z) < 0 && Math.random() < dt * 30) FX.emit(P.pos, 2, { speed: 1.4, life: .45, size: .35, grav: 2, up: .3 });
    P.vel.x += (mx - P.vel.x) * Math.min(1, dt * k); P.vel.z += (mz - P.vel.z) * Math.min(1, dt * k);
    P.pos.x += P.vel.x * dt; P.pos.z += P.vel.z * dt;
    P.speed = Math.hypot(P.vel.x, P.vel.z);
    if (P.speed > .3) { const a = Math.atan2(P.vel.x, P.vel.z); let d = a - player.rotation.y; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2; player.rotation.y += d * Math.min(1, dt * 10); }
    if (inVillage) { collide(P.pos, colliders, circles); const r = Math.hypot(P.pos.x, P.pos.z); if (r > 235) { P.pos.x *= 235 / r; P.pos.z *= 235 / r; } }
    else collide(P.pos, RM.colliders, RM.circles);
    const base = inVillage ? (ice ? .02 : W.H(P.pos.x, P.pos.z)) : 0;
    const gy = inVillage ? supportY(P.pos, colliders, circles, base) : supportY(P.pos, RM.colliders, RM.circles, base);
    const jumpHeld = K.Space || holdJ;
    P.coy = P.onG ? .12 : Math.max(0, (P.coy || 0) - dt); if (jumpPressed) P.jbuf = .14; else P.jbuf = Math.max(0, (P.jbuf || 0) - dt);
    if (P.jbuf > 0 && P.coy > 0 && !P.onG && P.jumps === 0 && P.mode !== 'build') { P.onG = true; }
    if (!jumpHeld && P.vy > 3 && P.jumps === 1 && !P.cut) { P.vy *= .55; P.cut = true; }
    if (P.jbuf > 0 && P.onG && !jumpPressed && P.mode !== 'build') jumpPressed = true;
    if (jumpPressed && P.mode !== 'build') {
      P.jbuf = 0; P.coy = 0; P.cut = false; haptic(12);
      if (P.onG) { P.vy = 8.2; P.onG = false; P.jumps = 1; sfx('jump'); FX.emit(P.pos, 8, { speed: 1.5, life: .5, size: .4, grav: 2 }); if (P.mode === 'mission') MS.noise += 6; }
      else if (P.jumps < 2) { P.vy = 7.6; P.jumps = 2; P.flip = 1; sfx('jump'); tone2(); FX.emit(P.pos.clone().setY(P.pos.y + .4), 14, { speed: 2, life: .6, size: .25, glow: 1, color: 0xffe7a0, grav: 0 }); if (P.mode === 'mission') MS.noise += 8; }
    }
    P.glide = !P.onG && P.vy < 0 && jumpHeld && P.jumps >= 1 && P.airT > .25;
    P.vy -= (P.glide ? 6 : 20) * dt; if (P.glide) { P.vy = Math.max(P.vy, -2.2); if (Math.random() < dt * 20) FX.emit(P.pos.clone().setY(P.pos.y + .2), 1, { speed: .3, life: .8, size: .18, glow: 1, color: 0xbfe6ff, grav: -0.3 }); }
    const wasAir = !P.onG; P.pos.y += P.vy * dt;
    if (P.pos.y <= gy) {
      if (wasAir) { const hard = -P.vy; if (hard > 4) { P.land = Math.min(1, hard / 14); CAM.shake = Math.min(.35, hard * .025); if (hard > 9) haptic(25); FX.emit(P.pos, Math.min(22, 6 + hard * 1.2), { speed: 1.2 + hard * .15, life: .7, size: .45, grav: 3, up: .6 }); sfx('step'); if (P.mode === 'mission') MS.noise += hard > 9 ? 10 : 3; } }
      P.pos.y = gy; P.vy = 0; P.onG = true; P.jumps = 0; P.airT = 0;
    } else if (P.pos.y > gy + .05) { P.onG = false; P.airT += dt; }
    P.flip = Math.max(0, P.flip - dt * 2.2); P.land = Math.max(0, P.land - dt * 5); P.cheer = Math.max(0, P.cheer - dt); P.throwT = Math.max(0, P.throwT - dt);
    player.position.copy(P.pos);
    MD.animateWichtel(player, dt, P.onG ? P.speed : 0, { ride: GEAR.riding, air: !P.onG && !GEAR.riding, vy: P.vy, glide: P.glide, flip: P.flip, land: P.land, cheer: P.cheer, throwT: P.throwT, sneak: P.mode === 'mission' && P.speed < 4.6 });
    if (P.throwT > 0 && !player.userData.rig) player.userData.arms[1].rotation.x = -2.6 + (1 - P.throwT / .35) * 3.4;
    if (P.onG && P.speed > 1) { P.stepT -= dt * P.speed; if (P.stepT < 0) { P.stepT = 2.2; if (inVillage && !ice && P.pos.y - base < .1) { STEPS.add(P.pos.x, P.pos.y, P.pos.z, player.rotation.y); if (P.speed > 6) FX.emit(P.pos, 2, { speed: .8, life: .5, size: .3, grav: 3, up: .4 }); } if (P.mode !== 'mission') sfx('step'); else if (P.speed > 4) { sfx('step'); } } }
    if (ice && P.speed > 6 && P.onG && Math.random() < dt * 30) FX.emit(P.pos, 1, { speed: .5, life: .4, size: .2, glow: 1, color: 0xcff0ff, grav: 0 });
    if (P.mode === 'mission' && P.speed > 4.5) MS.noise += dt * (P.speed > 7 ? 20 : 5);
    if (P.mode === 'build') updateBuild();
    if (FU.on) updateFurn(); if (P.mode === 'inside' && FU.objs.length) furnTick(dt);
  } else if (P.mode === 'fly') updateFly(dt);
  else if (P.mode === 'tfly') updateTownFly(dt); else if (P.mode === 'sled') updateSled(dt); else if (P.mode === 'bus') updateBus(dt);
  else if (P.mode === 'title') { CAM.yaw += dt * .08; }
  busTick(dt);
  if (P.scene === village) { updateFauna(dt); updateSkate(dt); }
  if (P.scene === village) { for (const o of EXPL.objs) if (o.parent && o.userData.kind === 'cr') { o.rotation.y += dt * 1.5; o.position.y += Math.sin(T * 2 + o.userData.i) * .003; } if (P.mode === 'walk' && Math.random() < .2) viewCheck(); }
  // Sterne
  updateBalls(dt); FX.update(dt); if (P.mode === 'walk' || P.mode === 'fly') updateQuest(dt);
  for (const s of starMeshes) if (s.visible) { s.rotation.y += dt * 2; s.position.y += Math.sin(T * 2 + s.userData.i) * .004; if (P.mode === 'walk' && s.position.distanceTo(player.position.clone().setY(player.position.y + .8)) < 1.4) collectStar(s); }
  // NPC
  { const ph = day > .3 ? 'tag' : day > .02 ? 'abend' : 'nacht'; if (ph !== PHASE) { PHASE = ph; npcs.forEach(n => { if (!n.d.stay) { n.target = null; n.wait = Math.random() * 3; } }); if (inVillage && P.mode === 'walk') toast(ph === 'tag' ? '☀️ Der Wichtel-Tag beginnt: Alle gehen an die Arbeit.' : ph === 'abend' ? '🌆 Feierabend! Die Wichtel bummeln durchs Dorf.' : '🌙 Nacht im Dorf: Die meisten Wichtel gehen schlafen. Zeit für Streiche bei den Menschen!', 3500); } }
  if (inVillage) for (const n of npcs) {
    const m = n.m, d = m.position.distanceTo(P.pos);
    if (n.asleep) { if ((PHASE !== 'nacht' && WX.kind !== 'sturm') || n.d.n === questNpc()) { n.asleep = false; n.target = null; } else { m.visible = false; continue; } }
    if (d > 70) { m.visible = false; continue; } m.visible = true;
    // Wichtel grüssen, schauen dich an und reagieren
    n.greetT = (n.greetT || 0) - dt; if (n.bub) { n.bubT -= dt; if (n.bubT <= 0) { m.remove(n.bub); n.bub = null; } }
    if (d < 3.6 && n.greetT <= 0 && P.mode === 'walk' && !n.asleep) { n.greetT = 25 + Math.random() * 20; const g = PHASE === 'nacht' ? ['Gähn … noch wach?', 'Pssst, alle schlafen!'] : PHASE === 'tag' ? ['Hoi ' + S.name + '!', 'Viel Arbeit heute!', 'Grüezi!', 'Schön dich zu sehen!'] : ['Schöner Abend, oder?', 'Hoi ' + S.name + '!', 'Gehst du auch zum Markt?']; say(n, g[Math.floor(Math.random() * g.length)]); S.fr = S.fr || {}; const fk = n.d.n, td = today(); if (!S.frd) S.frd = {}; if (S.frd[fk] !== td) { S.frd[fk] = td; S.fr[fk] = Math.min(10, (S.fr[fk] || 0) + 1); if (S.fr[fk] % 3 === 0) toast('💛 Du und ' + fk + ' werdet bessere Freunde! (' + S.fr[fk] + '/10)', 2500); save(); } }
    if (d < 3.2 && !n.target && !n.working) { const a = Math.atan2(P.pos.x - m.position.x, P.pos.z - m.position.z); m.rotation.y += Math.atan2(Math.sin(a - m.rotation.y), Math.cos(a - m.rotation.y)) * Math.min(1, dt * 4); }
    if (n.hitT > 0) { n.hitT -= dt; MD.animateWichtel(m, dt, 0, { work: 'Hit_Chest' }); continue; }
    if (n.hitT > 0) { n.hitT -= dt; m.rotation.y += dt * 10; MD.animateWichtel(m, dt, 0, { cheer: n.hitT }); continue; }
    if (d < 2.6 && P.mode === 'walk') { const a = Math.atan2(P.pos.x - m.position.x, P.pos.z - m.position.z); m.rotation.y += (a - m.rotation.y) * .1; MD.animateWichtel(m, dt, 0, { talk: true }); continue; }
    if (n.wait > 0 || n.d.stay) { n.wait -= dt; MD.animateWichtel(m, dt, 0, n.working ? { work: n.working } : {}); continue; }
    if (!n.target) npcTarget(n);
    const to = n.target.clone().sub(m.position); to.y = 0; const l = to.length();
    if (l < 1) { n.target = null; n.working = null; if (n.goSleep && (PHASE === 'nacht' || WX.kind === 'sturm')) { n.asleep = true; n.goSleep = false; continue; } if (n.goWork) { n.goWork = false; n.working = ['Interact', 'Fixing_Kneeling', 'PickUp_Table', 'Idle_Talking_Loop'][npcs.indexOf(n) % 4]; n.wait = 12 + Math.random() * 15; continue; } n.wait = 2 + Math.random() * 5; continue; }
    to.multiplyScalar(1 / l); m.position.addScaledVector(to, dt * 1.8); collide(m.position, colliders, circles, .4); m.position.y = W.H(m.position.x, m.position.z); m.rotation.y = Math.atan2(to.x, to.z); MD.animateWichtel(m, dt, 1.8);
  }
  // Animationen im Dorf
  if (inVillage) {
    const A = V.anim; if (A.tree) A.tree.userData.star.rotation.y += dt; if (A.padRing) A.padRing.material.emissiveIntensity = 1.5 + Math.sin(T * 3) * .8; if (A.beacon) { A.beacon.rotation.y += dt; A.beacon.material.emissiveIntensity = 2.5 + Math.sin(T * 2) * 1; } if (A.portal) { A.portal.rotation.z += dt * .3; A.portal.children[1].material.opacity = .2 + Math.sin(T * 2) * .08; }
    if (A.towers) A.towers.forEach(t => { const h = t.userData.hands; if (h) { const d = new Date(); h[0].rotation.z = -(d.getHours() % 12 + d.getMinutes() / 60) / 12 * Math.PI * 2; h[1].rotation.z = -d.getMinutes() / 60 * Math.PI * 2; } if (t.userData.bell) t.userData.bell.rotation.z = Math.sin(T * 1.2) * .08; });
    if (A.reindeer) A.reindeer.forEach((r, i) => { r.userData.head.rotation.z = Math.sin(T * .8 + i) * .15 - .1; });
    mobil.userData.glow.material.opacity = .2 + Math.sin(T * 4) * .08; if (P.mode !== 'fly') mobil.position.y = W.H(W.PAD.x, W.PAD.z) + .7 + Math.sin(T * 1.5) * .12;
    snow.userData.update(dt, P.pos.x, P.pos.z, T); smoke.userData.update(dt);
    sun.position.set(P.pos.x + 30, P.pos.y + 55, P.pos.z + 18); sun.target.position.copy(P.pos);
  }
  if (P.mode === 'mission') updateMission(dt);
  if (IN && P.scene === IN.scene) IN.anim.forEach(f => f(T, dt));
  if (TOWN && P.scene === TOWN.scene) { TR.LIFE.focus.copy(P.pos); TR.LIFE.day = day; TR.LIFE.push = null; TR.LIFE.honk = null; TR.LIFE.bump = null; TR.LIFE.flash = null;
    TR.LIFE.sneak = P.speed < 4.6; TR.LIFE.hidden = GEAR.invisT > 0 || P.mode !== 'town' || (TOWN.colliders.some(c => c.top < 16 && Math.abs(P.pos.x - c.x) < c.hw + 1.2 && Math.abs(P.pos.z - c.z) < c.hd + 1.2));
    TOWN.anim.forEach(f => f(T, dt));
    if (P.mode === 'town') {
      if (TR.LIFE.push) { P.pos.x += TR.LIFE.push.x * dt * 6; P.pos.z += TR.LIFE.push.z * dt * 6; }
      if (TR.LIFE.honk && (!P.honkT || T - P.honkT > 4)) { P.honkT = T; sfx('fail'); toast('🚗 Huuup! Das Auto bremst für dich. Geh lieber aufs Trottoir!', 2200); }
      if (TR.LIFE.bump && TR.LIFE.bump.userData.p.cur > 8 && !GEAR.invisT) { const c = TR.LIFE.bump; P.vy = 8; P.onG = false; P.pos.x += (P.pos.x - c.position.x) * .25; P.pos.z += (P.pos.z - c.position.z) * .25; }
      if (TR.LIFE.flash) { const f = $('#fade'); f.style.transition = 'none'; f.style.background = '#fff'; f.style.opacity = .55; requestAnimationFrame(() => { f.style.transition = 'opacity .4s'; f.style.opacity = 0; setTimeout(() => f.style.background = '', 450); }); sfx('click'); }
      let sb = document.getElementById('seenbar'); if (!sb) { sb = document.createElement('div'); sb.id = 'seenbar'; sb.style.cssText = 'position:fixed;left:50%;top:calc(58px + env(safe-area-inset-top));transform:translateX(-50%);z-index:6;font:700 .7rem system-ui;color:#fff;background:#0008;border-radius:10px;padding:4px 10px;display:flex;gap:6px;align-items:center;pointer-events:none'; sb.innerHTML = '👀 Gesehen <i style="width:90px;height:6px;border-radius:4px;background:#ffffff30;overflow:hidden;display:block"><b id="seenfill" style="display:block;height:100%;width:0;background:#ff6a4a"></b></i>'; document.body.appendChild(sb); }
      TR.LIFE.seen = Math.max(0, TR.LIFE.seen - dt * 4); $('#seenfill').style.width = Math.min(100, TR.LIFE.seen) + '%'; sb.style.display = day > .25 ? 'flex' : 'none';
      if (TR.LIFE.seen >= 100) { TR.LIFE.seen = 0; addCandy(-Math.min(S.candy, 15)); sfx('fail'); toast('📸 Oh nein! Ein Foto von dir ist im Internet gelandet. Wichtel-Regel Nr. 1: Nicht gesehen werden! (-15 🍬) Versteck dich hinter Autos, schleich oder nimm die Unsichtbarkeits-Mütze.', 6000); P.pos.copy(TOWN.spawn); }
    } else { const sb = document.getElementById('seenbar'); if (sb) sb.style.display = 'none'; } if (orderT > 0) { orderT -= dt; if (orderT <= 0) { toast('🛷 Dein Wichtelmobil ist da!'); worldMap(true); } } }
  if (P.mode === 'travel' && FL && TRV.self) { let ix = (K.KeyD || K.ArrowRight ? 1 : 0) - (K.KeyA || K.ArrowLeft ? 1 : 0) + joy.x, iy = (K.KeyW || K.ArrowUp ? 1 : 0) - (K.KeyS || K.ArrowDown ? 1 : 0) + joy.y; const left = FL.steer(T, dt, ix, iy, (K.Space || holdJ) ? 1 : 0, (MOBILS[S.mob] || MOBILS.classic).sp); const bd = FL.beacon.position; const rel = Math.atan2(bd.x, bd.z) - FL.V.yaw; $('#trtext').innerHTML = (TRV.dest ? TRV.dest.name : 'Wichteldorf') + ' · noch ' + Math.round(left) + ' m <span style="display:inline-block;transform:rotate(' + (-rel) + 'rad)">⬆️</span>'; if (left < 40 && !TRV.done) { TRV.done = true; arrive(); } }
  else if (P.mode === 'travel' && FL) { FL.tick(T, dt); TRV.t += dt; if (TRV.t >= TRV.dur && !TRV.done) { TRV.done = true; arrive(); } }
  if (P.mode === 'express') updateExpress();
  if (inVillage) REG.anim.forEach(f => f(T, dt));
  // Kamera
  const tgt = P.mode === 'tfly' ? TF.m.position : P.mode === 'bus' ? BUS.m.position : P.mode === 'fly' || P.mode === 'express' ? mobil.position : P.mode === 'travel' ? FL.mobil.position : (P.mode === 'title' ? new THREE.Vector3(0, 6, 0) : P.pos);
  CAM.tgt.lerp(new THREE.Vector3(tgt.x, tgt.y + (P.mode === 'fly' ? 2 : 1.5), tgt.z), P.mode === 'title' ? 1 : Math.min(1, dt * 10));
  if (SCN.on) sceneCam(dt);
  let dist = CAM.dist, yaw = CAM.yaw, pitch = CAM.pitch;
  if (P.mode === 'tfly') { dist = 14; yaw = TF.yaw + Math.PI; pitch = .3 - TF.pitch * .4; CAM.yaw += (yaw - CAM.yaw) * .05; }
  if (P.mode === 'bus') { dist = 20; pitch = .42; yaw = BUS.m.rotation.y + Math.PI / 2 + Math.PI + .5; CAM.yaw += (yaw - CAM.yaw) * .03; yaw = CAM.yaw; }
  if (P.mode === 'fly') { dist = 13; yaw = F.yaw + Math.PI; pitch = .28 - F.pitch * .4; CAM.yaw += (yaw - CAM.yaw) * .05; }
  if (P.mode === 'title') { dist = 48; pitch = .3; }
  if (P.mode === 'travel') { if (TRV && TRV.self) { dist = 12; pitch = .3; yaw = FL.V.yaw + Math.PI; CAM.yaw += (yaw - CAM.yaw) * .08; } else { dist = 9; pitch = .25; yaw = -Math.PI / 2 + Math.sin(T * .3) * .6; } }
  const cp = new THREE.Vector3(CAM.tgt.x + Math.sin(yaw) * Math.cos(pitch) * dist, CAM.tgt.y + Math.sin(pitch) * dist, CAM.tgt.z + Math.cos(yaw) * Math.cos(pitch) * dist);
  if (inVillage) { const gh = W.H(cp.x, cp.z) + .6; if (cp.y < gh) cp.y = gh; if (P.mode === 'walk' || P.mode === 'build') cp.copy(camBlock(CAM.tgt, cp)); } else { const RMc = P.mode === 'inside' ? IN : P.mode === 'mission' ? MS.kh : null; if (RMc) { cp.x = Math.max(-RMc.W + .6, Math.min(RMc.W - .6, cp.x)); cp.z = Math.max(-RMc.D + .6, Math.min(RMc.D - .6, cp.z)); cp.y = Math.min(cp.y, P.mode === 'inside' ? 3.7 : 10); } }
  if (!inVillage && (P.mode === 'town' || P.mode === 'mission' || P.mode === 'inside')) { const RMb = P.mode === 'town' ? TOWN : P.mode === 'mission' ? MS.kh : IN; if (RMb && RMb.colliders) cp.copy(camBlock(CAM.tgt, cp, RMb.colliders)); }
  { const want = cp.distanceTo(CAM.tgt); CAM.cd = CAM.cd === undefined ? want : (want < CAM.cd ? want : CAM.cd + (want - CAM.cd) * Math.min(1, dt * 2.5)); if (CAM.cd < want - .01) cp.sub(CAM.tgt).setLength(CAM.cd).add(CAM.tgt); }
  camera.position.lerp(cp, P.mode === 'title' ? 1 : Math.min(1, dt * 8));
  { const run = (P.mode === 'walk' || P.mode === 'town') ? Math.max(0, Math.min(1, (P.speed - 5) / 4)) : 0; const fov = 60 + run * 6; if (Math.abs(camera.fov - fov) > .05) { camera.fov += (fov - camera.fov) * Math.min(1, dt * 4); camera.updateProjectionMatrix(); } }
  if (CAM.shake > 0) { CAM.shake = Math.max(0, CAM.shake - dt * 1.6); camera.position.y -= Math.sin(T * 60) * CAM.shake * .3; }
  { const nr = (TOWN && P.scene === TOWN.scene && P.mode !== 'mission') ? (P.mode === 'tfly' || P.mode === 'bus' ? .8 : .3) : .1; if (camera.near !== nr) { camera.near = nr; camera.updateProjectionMatrix(); } }
  camera.lookAt(CAM.tgt);
  // Interaktionen
  near = (P.mode === 'walk' || P.mode === 'fly' || P.mode === 'mission' || P.mode === 'inside' || P.mode === 'town') ? findNear() : null;
  const pr = $('#prompt'); if (near) { pr.textContent = (isTouch ? '✋ ' : '[E] ') + near.label; pr.classList.add('on'); } else pr.classList.remove('on');
  if (actionPressed) { if (P.mode === 'ui' && P.uiAction) P.uiAction(); else if (near && near.t !== 'prank') interact(near); else if (P.mode === 'build') placeNow(); }
  if (P.mode !== 'ui') P.uiAction = null;
  actionPressed = false; jumpPressed = false;
  // Kompass zum Ziel
  let tt = P.mode === 'walk' || P.mode === 'fly' ? tutTarget() : null; const cmp = $('#compass');
  if (P.mode === 'mission' && MS.kh) { let best = null, bd = 1e9; for (const k of MS.todo) if (!MS.done.includes(k)) { const sp = MS.kh.spots[k], d = Math.hypot(sp.pos.x - P.pos.x, sp.pos.z - P.pos.z); if (d < bd) { bd = d; best = { txt: sp.name, pos: sp.pos }; } } tt = best || { txt: 'Zurück zur Wichteltür', pos: MS.kh.exit }; for (const k in MS.marks) MS.marks[k].material.opacity = .5 + Math.sin(T * 4) * .35; }
  if (P.mode === 'town' && TOWN && TOWN.houses && TOWN.houses.length) { let best = null, bd = 1e9, any = null, ad = 1e9; for (const h of TOWN.houses) { const d = Math.hypot(h.pos.x - P.pos.x, h.pos.z - P.pos.z); if (d < ad) { ad = d; any = h; } if (!h.done && d < bd) { bd = d; best = h; } } const h = best || any; if (h) tt = { txt: '🏠 Kinderhaus' + (h.name ? ': ' + h.name : ''), pos: h.pos }; }
  if (tt && tt.pos) { const dx = tt.pos.x - P.pos.x, dz = tt.pos.z - P.pos.z, a = Math.atan2(dx, dz) - (CAM.yaw + Math.PI); cmp.classList.add('on'); $('#carrow').style.transform = `rotate(${-a}rad)`; $('#ctext').textContent = tt.txt; $('#cdist').textContent = Math.round(Math.hypot(dx, dz)) + ' m'; } else cmp.classList.remove('on');
  CH.tick(Math.min(dt, .1));
  if (composer && P.scene === village) { renderPass.scene = P.scene; composer.render(); } else renderer.render(P.scene, camera);
  if (!window.__ready) { window.__ready = 1; $('#loading').classList.remove('on'); }
}
ensureDay(); hud(); needs(); festivals(); renderTool(); $('#mission').addEventListener('click', () => $('#mission').classList.toggle('mini')); title();
requestAnimationFrame(frame);
window.__dbg = { TR, travelTo, getTOWN: () => TOWN, worldMap, waitExpress, enterBuilding, exitBuilding, REG, getIN: () => IN, Q, qState, setupStep, stepDone, questEvent, questTalk, QS, targets, npcs, throwBall, renderer, village, S, P, V, MS, startMission, endMission, useTool, S, setDay: v => { dayT = v; }, get TOWN() { return TOWN; }, getTRV: () => TRV, startFly, land, JOBS, toggleMap, CAM, interact, findNear: () => near };

// ================= Freier Flug über echten Städten + Wichtel-Bus =================
const TF = { m: null, speed: 0, yaw: 0, pitch: 0, roll: 0 }; window.__tf = { start: a => startTownFly(a), land: () => landTownFly(), upd: dt => updateTownFly(dt), TF };
function townBounds() { const o = TOWN && TOWN.dest && TR.OSM[TOWN.dest.id]; const sc = 6.3; return o && o.hx ? [o.hx * sc, o.hz * sc] : [440 * sc, 440 * sc]; }
function parkTownMobil() {
  if (!TOWN) return; if (!TF.m) TF.m = MD.makeWichtelmobil();
  TOWN.scene.add(TF.m); TF.m.position.set(TOWN.spawn.x - 3.2, .7, TOWN.spawn.z + 1.5); TF.m.rotation.set(0, 0, 0); TF.m.scale.setScalar(1);
}
function startTownFly(air) {
  if (!TOWN) return; if (!TF.m || TF.m.parent !== TOWN.scene) parkTownMobil();
  if (air) TF.m.position.set(P.pos.x, 40, P.pos.z);
  P.mode = 'tfly'; TF.yaw = (TF.m.rotation.y || 0) + Math.PI / 2; TF.pitch = air ? -.1 : .5; TF.speed = air ? 22 : 10; TF.roll = 0; TF.takeoff = air ? 0 : 1.8; TF.auto = null;
  if (player.parent) player.parent.remove(player); player.position.set(-.5, .55, 0); player.rotation.set(0, Math.PI / 2, 0); player.scale.setScalar(1.2); TF.m.add(player);
  $('#btnJ').textContent = '⬆'; $('#btnD').classList.add('on'); sfx('bell'); haptic(20);
  toast('🛷 ⬆ steigen · ⬇ sinken · Joystick lenken (ganz nach vorn = Turbo) · 🗺️ Karte: Ziel antippen = Autopilot · tief über dem Boden: «Hier landen»', 6000);
}
function landTownFly() {
  if (!TF.m) return; TF.m.remove(player); player.scale.setScalar(1); TOWN.scene.add(player);
  const gy = supportY(new THREE.Vector3(TF.m.position.x, 999, TF.m.position.z), TOWN.colliders, TOWN.circles, 0);
  TF.m.position.y = gy + .7; TF.m.rotation.set(0, TF.yaw - Math.PI / 2, 0);
  P.mode = 'town'; P.pos.set(TF.m.position.x + Math.cos(TF.yaw) * 3, gy, TF.m.position.z - Math.sin(TF.yaw) * 3); P.vel.set(0, 0, 0); P.vy = 0; P.onG = false;
  CAM.dist = 8; CAM.pitch = .35; $('#btnJ').textContent = '⤒'; $('#btnD').classList.remove('on'); toast('Gelandet!'); sfx('ok'); haptic(30);
}
function updateTownFly(dt) {
  let ix = (K.KeyD || K.ArrowRight ? 1 : 0) - (K.KeyA || K.ArrowLeft ? 1 : 0) + joy.x, iy = (K.KeyW || K.ArrowUp ? 1 : 0) - (K.KeyS || K.ArrowDown ? 1 : 0) + joy.y;
  const up = (K.Space || holdJ) ? 1 : 0, down = (holdD || K.ShiftLeft || K.KeyQ) ? 1 : 0;
  if (TF.auto && (Math.abs(joy.x) > .25 || Math.abs(joy.y) > .25 || K.KeyA || K.KeyD || K.KeyW || K.KeyS)) { TF.auto = null; toast('Selber steuern'); }
  TF.takeoff = Math.max(0, (TF.takeoff || 0) - dt);
  let pitchIn = up - down + (TF.takeoff > 0 ? 1 : 0), speedIn = .55 + Math.max(0, iy) * .45 + (iy > .92 ? .6 : 0) - Math.max(0, -iy) * .35;
  if (TF.auto) { const dx = TF.auto.x - TF.m.position.x, dz = TF.auto.z - TF.m.position.z, L = Math.hypot(dx, dz); let dy = Math.atan2(dx, dz) - TF.yaw; while (dy > Math.PI) dy -= Math.PI * 2; while (dy < -Math.PI) dy += Math.PI * 2; ix = Math.max(-1, Math.min(1, -dy * 2));
    const gy0 = supportY(new THREE.Vector3(TF.m.position.x, 999, TF.m.position.z), TOWN.colliders, TOWN.circles, 0);
    if (L > 60) { pitchIn = TF.m.position.y < 70 ? 1 : TF.m.position.y > 90 ? -1 : 0; speedIn = 1.4; } else { pitchIn = -1; speedIn = Math.max(.25, L / 60); if (TF.m.position.y - gy0 < 2.2) { TF.auto = null; landTownFly(); return; } } }
  const target = 24 * speedIn * ((MOBILS[S.mob] || MOBILS.classic).sp);
  TF.speed += (target - TF.speed) * Math.min(1, dt * 2);
  TF.yaw -= ix * dt * 1.4; TF.roll += (-ix * .5 - TF.roll) * Math.min(1, dt * 4);
  TF.pitch += (pitchIn * .6 - TF.pitch) * Math.min(1, dt * 3);
  const dir = new THREE.Vector3(Math.sin(TF.yaw) * Math.cos(TF.pitch), Math.sin(TF.pitch), Math.cos(TF.yaw) * Math.cos(TF.pitch));
  const m = TF.m; m.position.addScaledVector(dir, TF.speed * dt);
  const gy = supportY(new THREE.Vector3(m.position.x, m.position.y, m.position.z), TOWN.colliders, TOWN.circles, 0) + 1.6;
  if (m.position.y < gy) { m.position.y = gy; TF.pitch = Math.max(TF.pitch, 0); }
  // nicht durch Hauswände fliegen
  const pp = new THREE.Vector3(m.position.x, m.position.y - 1, m.position.z); collide(pp, TOWN.colliders, TOWN.circles, 1.2); m.position.x = pp.x; m.position.z = pp.z;
  m.position.y = Math.min(m.position.y, 260);
  const [bx, bz] = townBounds(); if (Math.abs(m.position.x) > bx || Math.abs(m.position.z) > bz) { m.position.x = Math.max(-bx, Math.min(bx, m.position.x)); m.position.z = Math.max(-bz, Math.min(bz, m.position.z)); TF.yaw += Math.PI * dt * 1.5; }
  m.rotation.set(0, 0, 0); m.rotateY(TF.yaw - Math.PI / 2); m.rotateX(TF.roll); m.rotateZ(TF.pitch);
  if (Math.random() < dt * 40) FX.emit(m.position.clone().addScaledVector(dir, -2), 1, { speed: .4, life: 1.2, size: .45, glow: 1, color: [0x9fffd8, 0xffd27a, 0xbfe6ff][Math.floor(Math.random() * 3)], grav: 0 });
  P.pos.copy(m.position);
}
// ---------- Wichtel-Bus: viele Wichtel, Halt bei Häusern, du steigst bei Michas Haus aus ----------
const BUS = { m: null, pax: [], stops: [], i: 0, ph: 'up', t: 0, walkers: [], me: false }; window.__bus = BUS; window.__busUpd = dt => updateBus(dt);
const PAXCOATS = ['coatRed', 'coatGreen', 'coatBlue'], PAXHATS = [0xc4161c, 0x2a7a3a, 0x2a4aa8, 0xd8a62a, 0x7a2a8a, 0xe8e8e8];
function startBus() {
  if (!TOWN || !TOWN.houses.length) return false;
  if (!BUS.m) { BUS.m = MD.makeWichtelmobil(); BUS.m.scale.setScalar(2.1); }
  BUS.pax.forEach(p => { p.parent && p.parent.remove(p); CH.forget && CH.forget(p); }); BUS.pax = []; BUS.walkers = [];
  const seats = []; for (let r = 0; r < 4; r++) for (const sd of [-.36, .36]) seats.push([-1.15 + r * .62, .55, sd]);
  seats.slice(1).forEach(([x, y, z], i) => { const w = MD.makeWichtel({ coat: PAXCOATS[i % 3], hat: PAXHATS[(i * 5) % 6], beard: i % 3 === 0 }); w.scale.setScalar(.46); w.position.set(x, y, z); w.rotation.y = Math.PI / 2; w.userData.seat = i; BUS.m.add(w); BUS.pax.push(w); });
  // Route: Häuser nach Nähe, Michas Haus zuletzt
  const micha = TOWN.houses.find(h => h.micha); let pool = TOWN.houses.filter(h => !h.micha), cur = TOWN.spawn.clone(); const route = [];
  while (route.length < Math.min(5, pool.length)) { pool.sort((a, b) => a.pos.distanceTo(cur) - b.pos.distanceTo(cur)); const h = pool.shift(); route.push(h); cur = h.pos; }
  if (micha) route.push(micha);
  BUS.stops = route; BUS.i = 0; BUS.ph = 'up'; BUS.t = 0; BUS.me = false;
  TOWN.scene.add(BUS.m); BUS.m.position.set(TOWN.spawn.x, 2, TOWN.spawn.z);
  if (player.parent) player.parent.remove(player); player.position.set(seats[0][0], seats[0][1], seats[0][2]); player.rotation.set(0, Math.PI / 2, 0); player.scale.setScalar(.56); BUS.m.add(player);
  P.mode = 'bus'; CAM.dist = 16; sfx('bell');
  toast('🚌 Wichtel-Bus! ' + BUS.pax.length + ' Wichtel fahren mit. Nächster Halt: ' + route[0].name, 4200);
  return true;
}
function busStopPos(h) { return new THREE.Vector3(h.pos.x + Math.sin(h.ry) * 7, 0, h.pos.z + Math.cos(h.ry) * 7); }
function updateBus(dt) {
  const m = BUS.m, st = BUS.stops[BUS.i]; BUS.t += dt;
  const fly = (to, hgt, sp) => { const d = new THREE.Vector3(to.x - m.position.x, 0, to.z - m.position.z), L = d.length(); if (L > .5) { d.normalize(); const step = Math.min(L, sp * dt); m.position.addScaledVector(d, step); const ry = Math.atan2(d.x, d.z) - Math.PI / 2; let dr = ry - m.rotation.y; while (dr > Math.PI) dr -= Math.PI * 2; while (dr < -Math.PI) dr += Math.PI * 2; m.rotation.y += dr * Math.min(1, dt * 2.5); } m.position.y += (hgt - m.position.y) * Math.min(1, dt * 1.6); return L; };
  if (!st) { // Bus fliegt weg
    m.position.y += dt * 14; m.position.x += Math.sin(m.rotation.y + Math.PI / 2) * dt * 30; m.position.z += Math.cos(m.rotation.y + Math.PI / 2) * dt * 30; if (BUS.t > 6) { TOWN.scene.remove(m); BUS.ph = 'gone'; } return;
  }
  const sp = busStopPos(st);
  if (BUS.ph === 'up') { m.position.y += (60 - m.position.y) * Math.min(1, dt * 1.2); if (m.position.y > 50) BUS.ph = 'go'; }
  else if (BUS.ph === 'go') { const L = fly(sp, 60, 38); if (L < 60) BUS.ph = 'down'; }
  else if (BUS.ph === 'down') { const L = fly(sp, 1.2, 14); if (L < 1 && m.position.y < 2) { BUS.ph = 'stop'; BUS.t = 0; sfx('ok'); toast('🔔 Halt: ' + st.name + (st.micha ? ' – hier steigst du aus!' : ''), 2600);
      if (!st.micha) { const n = Math.min(BUS.pax.length, 1 + (BUS.i % 2)); for (let k = 0; k < n; k++) { const w = BUS.pax.pop(); const wp = new THREE.Vector3(); w.getWorldPosition(wp); BUS.m.remove(w); w.scale.setScalar(1); w.position.copy(wp).setY(0); TOWN.scene.add(w); BUS.walkers.push({ w, to: st.pos.clone(), t: 0 }); } }
      else busExit(); } }
  else if (BUS.ph === 'stop') { if (BUS.t > 4.5 && !BUS.me) { BUS.i++; BUS.ph = 'up'; BUS.t = 0; const nx = BUS.stops[BUS.i]; if (nx) toast('Nächster Halt: ' + nx.name, 2200); } }
  // Wichtel, die ausgestiegen sind, laufen zur Haustür und verschwinden
  for (const wk of BUS.walkers) { if (!wk.w.parent) continue; const d = wk.to.clone().sub(wk.w.position); d.y = 0; const L = d.length(); wk.t += dt; if (L > .4) { d.normalize(); wk.w.position.addScaledVector(d, dt * 4.2); wk.w.rotation.y = Math.atan2(d.x, d.z); MD.animateWichtel(wk.w, dt, 4.2, {}); } else { wk.w.scale.multiplyScalar(Math.max(0, 1 - dt * 3)); if (wk.w.scale.x < .05) { TOWN.scene.remove(wk.w); } } }
  BUS.pax.forEach((w, i) => MD.animateWichtel(w, dt, 0, { ride: true }));
  if (BUS.me && P.mode === 'bus') P.pos.copy(m.position);
  if (P.mode === 'bus') P.pos.copy(m.position);
}
function busExit() {
  if (P.mode !== 'bus') return; const st = BUS.stops[BUS.i] || BUS.stops[BUS.stops.length - 1];
  BUS.m.remove(player); player.scale.setScalar(1); TOWN.scene.add(player);
  const sp = busStopPos(st); P.mode = 'town'; P.pos.set(sp.x, 0, sp.z); P.vel.set(0, 0, 0); P.vy = 0; CAM.dist = 8; CAM.pitch = .35; CAM.yaw = st.ry;
  BUS.me = true; BUS.ph = 'stop'; BUS.t = 3; setTimeout(() => { BUS.i = BUS.stops.length; BUS.t = 0; }, 2500);
  toast(st.micha ? '🏠 Du bist bei Michas Haus! Durch die Wichteltür (grüner Ring) kommst du hinein.' : '👋 Ausgestiegen bei ' + st.name + '.', 4200); sfx('bell');
  if (!TF.m || TF.m.parent !== TOWN.scene) { parkTownMobil(); TF.m.position.set(sp.x + 5, .7, sp.z + 4); }
}
function busTick(dt) { if (BUS.m && BUS.m.parent && P.mode !== 'bus' && BUS.ph !== 'gone') updateBus(dt); }

// ================= Echte Luftbild-Karte mit Ziel antippen =================
const RMAP = { img: null, id: null, v: null, drag: null }; window.__rmap = RMAP;
function realMapInfo() { const o = TOWN && TOWN.dest && TR.OSM[TOWN.dest.id]; return o && o.hx && o.ortho ? o : null; }
function drawRealMap(keepView) {
  const o = realMapInfo(), c = $('#mapc'), x = c.getContext('2d'), land = innerWidth >= innerHeight; c.width = land ? 960 : 600; c.height = land ? 600 : 900; c.classList.add('real');
  if (RMAP.id !== TOWN.dest.id) { RMAP.id = TOWN.dest.id; RMAP.img = new Image(); RMAP.img.onload = () => { if ($('#map').classList.contains('on')) drawRealMap(true); }; RMAP.img.src = 'map-' + TOWN.dest.id + '.jpg?v=1'; }
  const pos = P.mode === 'tfly' ? TF.m.position : P.pos;
  if (!keepView || !RMAP.v) RMAP.v = { cx: pos.x / 6.3, cz: pos.z / 6.3, s: 1.1 };
  const V = RMAP.v; V.s = Math.max(.25, Math.min(3.2, V.s)); { const hw = c.width / 2 * V.s, hh = c.height / 2 * V.s; V.cx = hw < o.hx ? Math.max(-o.hx + hw, Math.min(o.hx - hw, V.cx)) : 0; V.cz = hh < o.hz ? Math.max(-o.hz + hh, Math.min(o.hz - hh, V.cz)) : 0; }
  const tx = v => (v / 6.3 - V.cx) / V.s + c.width / 2, tz = v => (v / 6.3 - V.cz) / V.s + c.height / 2;
  x.fillStyle = '#1d2a1d'; x.fillRect(0, 0, c.width, c.height);
  if (RMAP.img.complete && RMAP.img.naturalWidth) { const I = RMAP.img, ppm = I.naturalWidth / (2 * o.hx), mx0 = V.cx - c.width / 2 * V.s, mz0 = V.cz - c.height / 2 * V.s; x.imageSmoothingQuality = 'high'; x.drawImage(I, (mx0 + o.hx) * ppm, (mz0 + o.hz) * ppm, c.width * V.s * ppm, c.height * V.s * ppm, 0, 0, c.width, c.height); }
  x.font = 'bold 17px system-ui'; x.textAlign = 'center'; x.lineWidth = 4; x.strokeStyle = 'rgba(0,0,0,.75)';
  for (const h of TOWN.houses) { x.fillStyle = h.micha ? '#ffd27a' : '#9fffd8'; x.beginPath(); x.arc(tx(h.pos.x), tz(h.pos.z), h.micha ? 9 : 6, 0, 7); x.fill(); if (h.micha) { x.strokeText('🏠 Michas Haus', tx(h.pos.x), tz(h.pos.z) - 14); x.fillText('🏠 Michas Haus', tx(h.pos.x), tz(h.pos.z) - 14); } }
  const ry = P.mode === 'tfly' ? -TF.yaw : -player.rotation.y + Math.PI;
  if (TF.auto) { x.strokeStyle = '#ffd27a'; x.setLineDash([8, 6]); x.lineWidth = 3; x.beginPath(); x.moveTo(tx(pos.x), tz(pos.z)); x.lineTo(tx(TF.auto.x), tz(TF.auto.z)); x.stroke(); x.setLineDash([]); x.fillStyle = '#ffd27a'; x.beginPath(); x.arc(tx(TF.auto.x), tz(TF.auto.z), 10, 0, 7); x.fill(); }
  x.save(); x.translate(tx(pos.x), tz(pos.z)); x.rotate(ry + Math.PI); x.fillStyle = '#ff2a2a'; x.strokeStyle = '#fff'; x.lineWidth = 2.5; x.beginPath(); x.moveTo(0, -15); x.lineTo(10, 11); x.lineTo(-10, 11); x.closePath(); x.fill(); x.stroke(); x.restore();
  // Knöpfe: Zoom und Schliessen
  RMAP.btn = [{ k: '+', x: 14, y: c.height - 120 }, { k: '−', x: 14, y: c.height - 64 }, { k: '◎', x: 14, y: c.height - 176 }, { k: '✕', x: c.width - 64, y: 14 }];
  for (const b of RMAP.btn) { x.fillStyle = 'rgba(10,16,30,.8)'; x.beginPath(); x.roundRect(b.x, b.y, 50, 50, 12); x.fill(); x.fillStyle = '#fff'; x.font = 'bold 28px system-ui'; x.fillText(b.k, b.x + 25, b.y + 35); }
  x.fillStyle = 'rgba(10,16,30,.75)'; x.fillRect(80, c.height - 40, c.width - 160, 30); x.fillStyle = '#fff'; x.font = '600 15px system-ui'; x.fillText('Ziel antippen = hinfliegen und landen · ziehen = verschieben', c.width / 2, c.height - 19);
  x.font = '11px system-ui'; x.textAlign = 'right'; x.fillStyle = 'rgba(255,255,255,.85)'; x.fillText('Luftbild © swisstopo', c.width - 8, c.height - 46); x.textAlign = 'center';
}
function rmPt(e) { const c = $('#mapc'), r = c.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * c.width, (e.clientY - r.top) / r.height * c.height]; }
$('#mapc').addEventListener('pointerdown', e => { if (!$('#mapc').classList.contains('real')) return; e.stopPropagation(); const [px, pz] = rmPt(e); RMAP.drag = { px, pz, cx: RMAP.v.cx, cz: RMAP.v.cz, moved: false }; try { $('#mapc').setPointerCapture(e.pointerId); } catch (er) { } });
$('#mapc').addEventListener('pointermove', e => { const D = RMAP.drag; if (!D) return; const [px, pz] = rmPt(e); if (Math.hypot(px - D.px, pz - D.pz) > 10) D.moved = true; if (D.moved) { RMAP.v.cx = D.cx - (px - D.px) * RMAP.v.s; RMAP.v.cz = D.cz - (pz - D.pz) * RMAP.v.s; drawRealMap(true); } });
$('#mapc').addEventListener('pointerup', e => { const D = RMAP.drag; RMAP.drag = null; if (!D || D.moved) return; const [px, pz] = rmPt(e);
  const b = (RMAP.btn || []).find(b => px >= b.x && px <= b.x + 50 && pz >= b.y && pz <= b.y + 50);
  if (b) { if (b.k === '+') RMAP.v.s /= 1.6; else if (b.k === '−') RMAP.v.s *= 1.6; else if (b.k === '◎') RMAP.v = null; else { $('#map').classList.remove('on'); return; } sfx('click'); drawRealMap(!!RMAP.v); return; }
  realMapTap(px, pz); });
$('#mapc').addEventListener('wheel', e => { if (!$('#mapc').classList.contains('real')) return; e.preventDefault(); RMAP.v.s *= e.deltaY > 0 ? 1.15 : 1 / 1.15; drawRealMap(true); }, { passive: false });
function realMapTap(px, pz) {
  const o = realMapInfo(), c = $('#mapc'); if (!o) return false; const V = RMAP.v;
  const gx = ((px - c.width / 2) * V.s + V.cx) * 6.3, gz = ((pz - c.height / 2) * V.s + V.cz) * 6.3;
  if (Math.abs(gx) > o.hx * 6.3 || Math.abs(gz) > o.hz * 6.3) { toast('Dort ist die Karte zu Ende.'); return false; }
  if (P.mode === 'town') startTownFly(false); if (P.mode !== 'tfly') return false;
  TF.auto = { x: gx, z: gz }; $('#map').classList.remove('on'); toast('🛷 Autopilot: Das Wichtelmobil fliegt hin und landet. Joystick bewegen = selber steuern.', 3800); sfx('bell'); return true;
}
// Aus dem Wichteldorf direkt in die echte Welt fliegen
function enterRealWorld() {
  const dest = TR.DEST.find(d => d.id === 'volketswil'); if (!dest) return;
  const o = TR.loadOSM(dest.id); if (o && typeof o.then === 'function') { toast('🗺️ Die echte Karte von Volketswil lädt …', 2500); o.then(() => enterRealWorld()); return; }
  mobil.remove(player); mobil.position.set(W.PAD.x, W.H(W.PAD.x, W.PAD.z) + .7, W.PAD.z); mobil.rotation.set(0, Math.PI, 0);
  FL = FL || TR.buildFlight(); FL.mobil.add(player); TRV = { dest, t: 0, dur: 0, express: false, self: true, done: true };
  toast('✨ Du fliegst aus dem Wichteldorf hinaus … nach Volketswil!', 3000); arrive();
}

// ================= Alltag: Einkaufen, Kochen, Essen, Schlafen =================
const PRICE = { milch: 2, brot: 3, eier: 2, mehl: 2, zucker: 1, reis: 2, aepfel: 2, rueebli: 1, kaese: 4, schoggi: 3, zimt: 1, kakao: 2 };
const ICON = { milch: '🥛', brot: '🍞', eier: '🥚', mehl: '🌾', zucker: '🧂', reis: '🍚', aepfel: '🍎', rueebli: '🥕', kaese: '🧀', schoggi: '🍫', zimt: '🌰', kakao: '☕' };
const RECIPES = [
  { id: 'milchreis', n: 'Milchreis mit Zimt', i: { milch: 1, reis: 1, zucker: 1, zimt: 1 }, food: 70, en: 5, t: 'Lasses Lieblingsessen! Langsam rühren, sonst brennt er an.' },
  { id: 'rueeblikuchen', n: 'Rüeblitorte', i: { mehl: 1, eier: 1, rueebli: 1, zucker: 1 }, food: 55, en: 5, t: 'Eine echte Aargauer Rüeblitorte.' },
  { id: 'zimtsterne', n: 'Zimtsterne', i: { mehl: 1, zucker: 1, zimt: 1, eier: 1 }, food: 40, en: 10, t: 'Die gehören zu Weihnachten wie der Schnee.' },
  { id: 'kaesebrot', n: 'Käsebrot', i: { brot: 1, kaese: 1 }, food: 40, en: 0, t: 'Schnell gemacht und macht satt.' },
  { id: 'fondue', n: 'Mini-Fondue', i: { kaese: 2, brot: 1 }, food: 80, en: 10, t: 'Wer sein Brot verliert, muss singen!' },
  { id: 'schoggi', n: 'Heisse Schoggi', i: { milch: 1, kakao: 1 }, food: 20, en: 25, t: 'Wärmt von innen.' },
  { id: 'apfel', n: 'Bratapfel', i: { aepfel: 1, zucker: 1 }, food: 25, en: 5, t: 'Duftet durchs ganze Haus.' },
];
const MARKTN = W.MARKT_NAMES || {};
function bagN() { return Object.values(S.bag || {}).reduce((a, b) => a + b, 0); }
function bagSum() { return Object.entries(S.bag || {}).reduce((a, [k, v]) => a + PRICE[k] * v, 0); }
function itemsHtml(o) { const e = Object.entries(o || {}).filter(([, v]) => v > 0); return e.length ? e.map(([k, v]) => `<span class="chip">${ICON[k] || '📦'} ${MARKTN[k] || k} × ${v}</span>`).join(' ') : '<i>leer</i>'; }
function spotAct(s) {
  S.bag = S.bag || {}; S.fridge = S.fridge || {}; S.meals = S.meals || {};
  if (s.act === 'furnish') { furnMenu(); return; }
  if (s.act === 'pick') { if (bagN() >= 20) { toast('🧺 Dein Korb ist voll!'); return; } S.bag[s.item] = (S.bag[s.item] || 0) + 1; sfx('pop'); P.cheer = .4; toast(`🧺 ${ICON[s.item]} ${MARKTN[s.item]} im Korb · ${bagN()} Sachen · ${bagSum()} 🍬`, 1800); return; }
  if (s.act === 'pay') { const sum = bagSum(); if (!bagN()) { if (IN.owner) say(IN.owner, 'Grüezi! Nimm dir einen Korb und such dir etwas aus.'); return; } if (S.candy < sum) { if (IN.owner) say(IN.owner, `Das macht ${sum} Zuckerstangen. Du hast nur ${S.candy}. Leg etwas zurück!`); sfx('fail'); return; }
    addCandy(-sum); for (const [k, v] of Object.entries(S.bag)) S.fridge[k] = (S.fridge[k] || 0) + v; S.bag = {}; sfx('ok'); progress('shop'); if (IN.owner) say(IN.owner, 'Merci vielmal! E schöne Tag no!'); toast(`🧾 Bezahlt: ${sum} 🍬. Alles kommt in deinen Kühlschrank zuhause.`, 3500); save(); return; }
  if (s.act === 'fridge') { panel(`<h2>🧊 Kühlschrank</h2><p>${itemsHtml(S.fridge)}</p><p style="opacity:.8">Einkaufen kannst du im <b>Wichtel-Markt</b> im Süden der Neustadt.</p><button class="btn" id="pclose">Zu</button>`); $('#pclose').onclick = closePanel; return; }
  if (s.act === 'cook') { const can = r => Object.entries(r.i).every(([k, v]) => (S.fridge[k] || 0) >= v);
    panel(`<h2>🍳 Kochen</h2><p style="opacity:.85">Im Kühlschrank: ${itemsHtml(S.fridge)}</p><div class="rlist">${RECIPES.map(r => `<button class="btn ${can(r) ? '' : 'off'}" data-r="${r.id}">${r.n}<br><small>${Object.entries(r.i).map(([k, v]) => (ICON[k] || '') + (v > 1 ? '×' + v : '')).join(' ')} · +${r.food} 🍪</small></button>`).join('')}</div><button class="btn" id="pclose">Zu</button>`);
    $('#pclose').onclick = closePanel;
    $('#panel').addEventListener('click', e => { const b = e.target.closest('[data-r]'); if (!b) return; const r = RECIPES.find(x => x.id === b.dataset.r); if (!can(r)) { toast('Dir fehlen Zutaten. Geh einkaufen!'); sfx('fail'); return; }
      for (const [k, v] of Object.entries(r.i)) S.fridge[k] -= v; S.meals[r.id] = (S.meals[r.id] || 0) + 1; closePanel(); sfx('bell'); FX.emit(P.pos.clone().setY(P.pos.y + 1.2), 18, { speed: .8, life: 1.4, size: .35, color: 0xffffff, grav: -1 });
      toast(`🍳 ${r.n} ist fertig! ${r.t} Setz dich an den Tisch zum Essen.`, 4200); S.plate = r.id; progress('cook'); save(); });
    return; }
  if (s.act === 'eat') { if (!S.plate) { toast('Der Teller ist leer. Koch zuerst etwas am Herd!'); return; } const r = RECIPES.find(x => x.id === S.plate); S.food = Math.min(100, S.food + r.food); S.energy = Math.min(100, S.energy + r.en); S.plate = null; needs(); sfx('ok'); P.cheer = 1.2; toast(`😋 Mmmh, ${r.n}! Bauch +${r.food}`, 3000); save(); return; }
  if (s.act === 'sleep') { const f = $('#fade'); f.style.transition = 'opacity 1s'; f.style.opacity = 1; P.mode = 'ui'; toast('😴 Zzz … Gute Nacht, ' + (S.name || 'Wichtel') + '!', 2000);
    setTimeout(() => { S.energy = 100; S.food = Math.max(0, S.food - 15); needs(); progress('sleep'); save(); f.style.opacity = 0; P.mode = 'inside'; toast('☀️ Ausgeschlafen! Energie voll. Zeit fürs Frühstück?', 3500); sfx('bell'); }, 2600); return; }
}

// ================= Start-Kamerafahrt (überspringbar) =================
function playIntro(done) {
  let el = $('#intro'); if (!el) { el = document.createElement('div'); el.id = 'intro'; el.innerHTML = '<div class="bar top"></div><div class="ititle"><small>Willkommen im</small><b>Wichteldorf</b><i>am Nordpol</i></div><div class="bar bot"><small>Tippen zum Überspringen</small></div>'; document.body.appendChild(el); }
  SCN.on = true; SCN.prev = 'walk'; P.mode = 'ui'; SCN.t = 0; SCN.dur = 9; SCN.path = [[0, -60], [-40, -10], [-20, 40], [30, 30], [P.pos.x, P.pos.z]];
  el.classList.add('on'); $('#hudwrap').classList.remove('on'); sfx('bell'); setTimeout(() => { if (SCN.on) playVO('intro'); }, 1200);
  SCN.end = () => { if (!SCN.on) return; SCN.on = false; SCN.path = null; el.classList.remove('on'); P.mode = 'walk'; CAM.dist = 7.5; CAM.pitch = .38; $('#hudwrap').classList.add('on'); el.onclick = null; done && done(); };
  el.onclick = () => { stopVO(); SCN.end(); };
}

// ================= Echte Stimme (ElevenLabs «Finn Fable») =================
const VO = { a: null, have: null };
function voId(st, li) { for (let ci = 0; ci < STORY.length; ci++) { const si = STORY[ci].steps.indexOf(st); if (si >= 0) return 'c' + (ci + 10) + '_' + si + (li !== undefined ? '_' + li : ''); } return null; }
function stopVO() { if (VO.a) { try { VO.a.pause(); } catch (e) { } VO.a = null; } if (musicGain && S.music) musicGain.gain.value = .12; }
function playVO(id, onEnd) {
  stopVO(); if (!id || !S.sound) return false;
  const a = new Audio('vo3/' + id + '.mp3'); a.volume = 1; VO.a = a; if (musicGain && S.music) musicGain.gain.value = .035;
  a.onended = () => { if (VO.a === a) { VO.a = null; if (musicGain && S.music) musicGain.gain.value = .12; onEnd && onEnd(); } };
  a.onerror = () => { if (VO.a === a) VO.a = null; };
  a.play().catch(() => { }); return true;
}

// ================= Uhrzeit + Wetter-Anzeige =================
const WXI = { leicht: '🌨️', nordlicht: '🌌', klar: '✨', schnee: '❄️', sturm: '🌪️', nebel: '🌫️' }, WXN = { leicht: 'Leichter Schnee', nordlicht: 'Nordlicht', klar: 'Klar', schnee: 'Schneefall', sturm: 'Schneesturm', nebel: 'Nebel' };
function gameHour() { return (dayT * 24 + 6) % 24; }
function clockTxt(h) { const hh = Math.floor(h), mm = Math.floor((h - hh) * 60 / 10) * 10; return String(hh).padStart(2, '0') + ':' + String(mm).padStart(2, '0'); }
setInterval(() => { const el = $('#clock'); if (!el) return; el.innerHTML = `<b>${clockTxt(gameHour())}</b><small>${WXI[WX.kind] || ''} ${WXN[WX.kind] || ''}</small>`; }, 1000);
function forecastHtml() { let t = WX.t, out = [`<li><b>Jetzt</b> ${WXI[WX.kind]} ${WXN[WX.kind]}</li>`]; for (const [k, d] of (WX.queue || []).slice(0, 3)) { const h = (gameHour() + t / 60) % 24; out.push(`<li><b>ab ${clockTxt(h)}</b> ${WXI[k]} ${WXN[k]}</li>`); t += d; } return '<ul class="fc">' + out.join('') + '</ul>'; }

// ================= Zoomen mit zwei Fingern =================
{ const T2 = new Map(); let d0 = 0, z0 = 0;
  cvs.addEventListener('touchstart', e => { for (const t of e.changedTouches) T2.set(t.identifier, t); if (e.touches.length === 2) { const [a, b] = e.touches; d0 = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY); z0 = CAM.dist; } }, { passive: true });
  cvs.addEventListener('touchmove', e => { if (e.touches.length === 2 && d0) { const [a, b] = e.touches, d = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY); CAM.dist = Math.max(3.5, Math.min(P.mode === 'town' ? 40 : 22, z0 * d0 / d)); } }, { passive: true });
  cvs.addEventListener('touchend', e => { if (e.touches.length < 2) d0 = 0; }, { passive: true }); }

// ================= Zielhilfe: Schneeball dreht zum nächsten Ziel =================
function aimAssist() {
  const fwd = player.rotation.y; let best = null, bs = .45;
  const cands = []; if (typeof targets !== 'undefined' && targets) for (const t of targets) if (t.visible !== false && t.position) cands.push(t.position);
  for (const n of npcs) if (n.m.visible) cands.push(n.m.position);
  for (const c of cands) { const dx = c.x - P.pos.x, dz = c.z - P.pos.z, L = Math.hypot(dx, dz); if (L < 2 || L > 26) continue; let da = Math.atan2(dx, dz) - fwd; while (da > Math.PI) da -= Math.PI * 2; while (da < -Math.PI) da += Math.PI * 2; const sc = Math.abs(da) + L * .004; if (Math.abs(da) < .45 && sc < bs) { bs = sc; best = da; } }
  return best || 0;
}

// ================= Sammelbuch: Eiskristalle, Tagebücher, Aussichtspunkte, Fische =================
const CRYSTALS = [[22, -30, 0], [-35, -20, 0], [60, 18, 0], [-70, 62, 0], [14, 78, 0], [-88, -12, 0], [95, -40, 0], [0, -120, 0], [-120, 40, 0], [118, 70, 0], [40, 130, 0], [-60, -110, 0], [130, -110, 0], [-150, -80, 0], [78, -150, 0], [-25, 150, 0], [150, 20, 0], [-140, 120, 0], [105, -146, 0], [-46, 58, 0]];
const DIARIES = [
  { at: [30, -60], t: 'Tagebuch von Opa Fichte, Seite 1', x: 'Heute habe ich Frostbart gesehen. Er sass allein am Eissee und hat den Kindern beim Schlittschuhlaufen zugeschaut. Niemand hat ihn eingeladen.' },
  { at: [-110, -40], t: 'Ein zerknitterter Brief', x: 'An den Weihnachtsmann: Ich wünsche mir nur einen Freund. Unterschrift: F.' },
  { at: [70, 110], t: 'Notiz von Professor Knopf', x: 'Der Nordstern ist kein gewöhnlicher Stern. Er leuchtet heller, je mehr Wichtel zusammen feiern.' },
  { at: [-90, 150], t: 'Tagebuch eines Rentiers (?)', x: 'Heu. Heu. Schnee. Heu. Ein Wichtel hat mich gekrault. Bester Tag.' },
  { at: [140, -60], t: 'Altes Schild', x: 'Hier stand früher Frostbarts Haus, mitten im Dorf. Bis er nach dem grossen Streit in die Berge zog.' },
];
const VIEWS = [{ at: [118, -150], n: 'Eisturm-Blick', r: 9 }, { at: [0, 0], n: 'Dorfbaum', r: 3, high: 6 }, { at: [-46, 44], n: 'Mitte des Eissees', r: 3 }];
const FISH = [['Silberforelle', 3, .45], ['Eisbarsch', 4, .3], ['Polarlachs', 7, .15], ['Goldfisch des Nordens', 20, .05], ['Alter Stiefel', 0, .05]];
const EXPL = { objs: [], hole: null };
function setupExplore() {
  S.col = S.col || { cr: [], di: [], vw: [], fi: {} };
  const crG = new THREE.OctahedronGeometry(.28, 0), crM = new THREE.MeshStandardMaterial({ color: 0xcff4ff, emissive: 0x7fdcff, emissiveIntensity: 2, roughness: .05, metalness: .2 });
  CRYSTALS.forEach(([x0, z0], i) => { if (S.col.cr.includes(i)) return; let x = x0, z = z0; for (let k = 0; k < 8 && colliders.some(c => Math.abs(c.x - x) < c.hw + 1.5 && Math.abs(c.z - z) < (c.hd || c.hw) + 1.5); k++) { x += 5; z += 3; } const m = new THREE.Mesh(crG, crM); m.scale.y = 1.7; const y = W.H(x, z); m.position.set(x, y + .9, z); m.userData = { kind: 'cr', i }; village.add(m); EXPL.objs.push(m); });
  const paper = new THREE.MeshStandardMaterial({ color: 0xf2e6c8, roughness: .9 });
  DIARIES.forEach((d, i) => { if (S.col.di.includes(i)) return; const g = new THREE.Group(); const b = new THREE.Mesh(new THREE.BoxGeometry(.5, .08, .38), new THREE.MeshStandardMaterial({ color: 0x6a3a22 })); g.add(b); const p = new THREE.Mesh(new THREE.BoxGeometry(.46, .03, .34), paper); p.position.y = .05; g.add(p); const [x, z] = d.at; g.position.set(x, W.H(x, z) + .25, z); g.rotation.y = i; g.userData = { kind: 'di', i }; village.add(g); EXPL.objs.push(g); });
  // Eisloch zum Angeln am See
  const hole = new THREE.Mesh(new THREE.CircleGeometry(.9, 24), new THREE.MeshStandardMaterial({ color: 0x0a2a44, roughness: .05, metalness: .6 })); hole.rotation.x = -Math.PI / 2; hole.position.set(W.LAKE.x + 5, W.H(W.LAKE.x + 5, W.LAKE.z - 3) + .06, W.LAKE.z - 3); village.add(hole); EXPL.hole = hole;
  const stool = new THREE.Mesh(new THREE.CylinderGeometry(.25, .25, .35, 10), new THREE.MeshStandardMaterial({ color: 0x8a5a34 })); stool.position.set(hole.position.x + 1.3, hole.position.y + .17, hole.position.z); village.add(stool);
}
function exploreNear() {
  for (const o of EXPL.objs) if (o.parent && Math.hypot(o.position.x - P.pos.x, o.position.z - P.pos.z) < (o.userData.kind === 'cr' ? 1.3 : 1.6) && Math.abs(o.position.y - P.pos.y) < 2.5) return o.userData.kind === 'cr' ? { t: 'cr', o, label: 'Eiskristall einsammeln' } : { t: 'di', o, label: 'Tagebuchseite lesen' };
  if (EXPL.hole && Math.hypot(EXPL.hole.position.x - P.pos.x, EXPL.hole.position.z - P.pos.z) < 2) return { t: 'fish', label: 'Angeln im Eisloch' };
  return null;
}
function exploreAct(n) {
  const C = S.col;
  if (n.t === 'cr') { village.remove(n.o); C.cr.push(n.o.userData.i); sfx('star'); FX.emit(n.o.position, 24, { speed: 2, life: 1, size: .3, glow: 1, color: 0x9fe6ff }); addCandy(2); toast(`❄️ Eiskristall ${C.cr.length}/${CRYSTALS.length}!` + (C.cr.length === 10 ? ' Belohnung: 25 🍬!' : C.cr.length === CRYSTALS.length ? ' ALLE! Belohnung: Kristall-Mütze und 60 🍬!' : ''), 3200); if (C.cr.length === 10) addCandy(25); if (C.cr.length === CRYSTALS.length) { addCandy(60); S.items = S.items || {}; S.items.kristallmuetze = 1; } addXP(5); save(); return; }
  if (n.t === 'di') { const d = DIARIES[n.o.userData.i]; village.remove(n.o); C.di.push(n.o.userData.i); sfx('bell'); addXP(8); panel(`<h2>📜 ${d.t}</h2><p class="say">${d.x}</p><p style="opacity:.7;font-size:.85rem">Seite ${C.di.length}/${DIARIES.length} im Sammelbuch</p><button class="btn" data-close>Weiter</button>`); save(); return; }
  if (n.t === 'fish') fishGame();
}
function viewCheck() {
  const C = S.col; if (!C) return;
  VIEWS.forEach((v, i) => { if (C.vw.includes(i)) return; const [x, z] = v.at; if (Math.hypot(x - P.pos.x, z - P.pos.z) < v.r && P.pos.y > W.H(x, z) + (v.high || 0) - 1) { C.vw.push(i); sfx('rank'); addXP(15); addCandy(10); toast(`🔭 Aussichtspunkt entdeckt: ${v.n}! (+10 🍬)`, 3500); const y0 = CAM.yaw; let t = 0; const iv = setInterval(() => { t += .05; CAM.yaw = y0 + t * 2.4; CAM.dist = Math.min(22, CAM.dist + .3); if (t >= 2.6) clearInterval(iv); }, 50); save(); } });
}
// Angeln: warten, bis der Schwimmer zuckt, dann im richtigen Moment tippen
function fishGame() {
  const p = panel(`<h2>🎣 Eisloch-Angeln</h2><div id="fishbox" style="height:120px;border-radius:14px;background:radial-gradient(circle,#0a3a5a,#041a2a);position:relative;overflow:hidden"><div id="bob" style="position:absolute;left:50%;top:45%;width:18px;height:18px;margin-left:-9px;border-radius:50%;background:#e8402a;box-shadow:0 0 0 3px #fff inset"></div></div><p id="fishtxt" style="text-align:center">Warte, bis der Schwimmer untertaucht … dann schnell tippen!</p><button class="btn" id="fishbtn">🎣 Ziehen!</button><button class="btn ghost" data-close>Aufhören</button>`);
  let bite = false, t0 = performance.now(), wait = 2000 + Math.random() * 4000, done = false;
  const bob = $('#bob'); const iv = setInterval(() => { if (done || !$('#bob')) { clearInterval(iv); return; } const t = performance.now() - t0; if (!bite && t > wait) { bite = true; t0 = performance.now(); sfx('pop'); haptic(40); } const bt = performance.now() - t0; bob.style.top = bite ? (bt < 900 ? '62%' : '45%') : (45 + Math.sin(t / 300) * 2) + '%'; if (bite && bt > 900) { bite = false; t0 = performance.now(); wait = 2000 + Math.random() * 3500; $('#fishtxt').textContent = 'Zu langsam! Der Fisch ist weg. Nochmal warten …'; } }, 40);
  $('#fishbtn').onclick = () => { if (done) return; if (!bite) { $('#fishtxt').textContent = 'Zu früh! Der Fisch erschrickt.'; t0 = performance.now(); wait = 2500 + Math.random() * 3000; sfx('fail'); return; }
    done = true; let r = Math.random(), f = FISH[0]; for (const F of FISH) { if (r < F[2]) { f = F; break; } r -= F[2]; } S.col.fi[f[0]] = (S.col.fi[f[0]] || 0) + 1; if (f[1]) addCandy(f[1]); sfx(f[1] ? 'star' : 'fail'); addXP(4); progress('fish'); save();
    $('#fishtxt').innerHTML = f[1] ? `🐟 <b>${f[0]}</b>! +${f[1]} 🍬` : `👢 Ein alter Stiefel … Pech gehabt!`; $('#fishbtn').textContent = '🎣 Nochmal'; $('#fishbtn').onclick = () => { closePanel(); fishGame(); }; };
}
function collectionHtml() {
  const C = S.col || { cr: [], di: [], vw: [], fi: {} };
  return `<ul class="bk-list"><li>❄️ Eiskristalle <b>${C.cr.length}/${CRYSTALS.length}</b></li><li>📜 Tagebuchseiten <b>${C.di.length}/${DIARIES.length}</b></li><li>🔭 Aussichtspunkte <b>${C.vw.length}/${VIEWS.length}</b></li><li>🎣 Fische: ${Object.entries(C.fi).map(([k, v]) => k + ' ×' + v).join(', ') || 'noch keine'}</li></ul>` + (C.di.length ? '<h3>Gelesene Seiten</h3>' + C.di.map(i => `<p style="font-size:.85rem"><b>${DIARIES[i].t}:</b> ${DIARIES[i].x}</p>`).join('') : '');
}
setupExplore();
window.__ex = { exploreNear, EXPL, fishGame };

// ================= Schlittenrennen den Berg hinunter =================
const SL = { on: false, A: 2.4, R0: 226, R1: 138, gates: [], gi: 0, t: 0, v: 0, yaw: 0, sled: null, start: null, finish: null, objs: [] };
function sledPt(f, side) { const r = SL.R0 + (SL.R1 - SL.R0) * f, a = SL.A + Math.sin(f * 9) * .07 * side; return new THREE.Vector3(Math.cos(a) * r, 0, Math.sin(a) * r); }
function setupSled() {
  const flag = (p, col) => { const g = new THREE.Group(); for (const s of [-1, 1]) { const pole = new THREE.Mesh(new THREE.CylinderGeometry(.08, .08, 2.4, 6), new THREE.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: .6 })); pole.position.set(s * 2.6, 1.2, 0); g.add(pole); } const ban = new THREE.Mesh(new THREE.BoxGeometry(5.4, .35, .05), new THREE.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: .8 })); ban.position.y = 2.3; g.add(ban); g.position.set(p.x, W.H(p.x, p.z), p.z); return g; };
  const N = 12; for (let i = 1; i <= N; i++) { const p = sledPt(i / N, i % 2 ? 1 : -1); const nx = sledPt((i + .2) / N, 1); const g = flag(p, i === N ? 0xffd23a : i % 2 ? 0xd8302a : 0x2a6ad8); g.rotation.y = Math.atan2(nx.x - p.x, nx.z - p.z) + Math.PI / 2; village.add(g); SL.gates.push(p); }
  SL.start = sledPt(0, 1); SL.finish = sledPt(1, 1);
  const mk = (p, txt) => { const g = new THREE.Group(); const post = new THREE.Mesh(new THREE.CylinderGeometry(.1, .1, 2.2, 6), new THREE.MeshStandardMaterial({ color: 0x6a4a2a })); post.position.y = 1.1; g.add(post); const sg = new THREE.Mesh(new THREE.PlaneGeometry(2.4, .8), new THREE.MeshBasicMaterial({ map: (() => { const c = document.createElement('canvas'); c.width = 256; c.height = 86; const x = c.getContext('2d'); x.fillStyle = '#7a2a1a'; x.fillRect(0, 0, 256, 86); x.strokeStyle = '#f2d8a8'; x.lineWidth = 6; x.strokeRect(4, 4, 248, 78); x.fillStyle = '#fff'; x.font = 'bold 30px system-ui'; x.textAlign = 'center'; x.fillText(txt, 128, 55); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })(), side: THREE.DoubleSide })); sg.position.y = 2.2; g.add(sg); g.position.set(p.x, W.H(p.x, p.z), p.z); village.add(g); };
  const lift = SL.finish.clone().multiplyScalar(.93); SL.lift = lift; mk(lift, '🛷 Schlittenbahn'); mk(SL.start, 'Start');
  const sled = new THREE.Group(); const wood = new THREE.MeshStandardMaterial({ color: 0xa8541e, roughness: .6 }), metal = new THREE.MeshStandardMaterial({ color: 0x9aa3b0, metalness: .8, roughness: .3 });
  const seat = new THREE.Mesh(new THREE.BoxGeometry(.7, .08, 1.4), wood); seat.position.y = .32; sled.add(seat); for (const s of [-1, 1]) { const run = new THREE.Mesh(new THREE.BoxGeometry(.06, .06, 1.6), metal); run.position.set(s * .3, .05, 0); sled.add(run); const tip = new THREE.Mesh(new THREE.TorusGeometry(.18, .03, 6, 10, Math.PI), metal); tip.rotation.y = Math.PI / 2; tip.position.set(s * .3, .2, .8); sled.add(tip); for (const z of [-.45, .45]) { const leg = new THREE.Mesh(new THREE.BoxGeometry(.05, .26, .05), wood); leg.position.set(s * .3, .18, z); sled.add(leg); } }
  SL.sled = sled;
}
function sledNear() { if (Math.hypot(SL.lift.x - P.pos.x, SL.lift.z - P.pos.z) < 2.5) return { t: 'sled', label: 'Schlittenrennen starten (Lift nach oben)' }; return null; }
function startSled() {
  SL.on = true; SL.gi = 0; SL.t = -3; SL.v = 0; P.mode = 'sled';
  const s = SL.start, n = SL.gates[0]; SL.yaw = Math.atan2(n.x - s.x, n.z - s.z);
  village.add(SL.sled); SL.sled.position.set(s.x, W.H(s.x, s.z), s.z); SL.sled.rotation.y = SL.yaw;
  if (player.parent) player.parent.remove(player); player.position.set(0, .35, -.1); player.rotation.set(0, 0, 0); SL.sled.add(player);
  $('#btnD').classList.add('on'); CAM.dist = 7; CAM.pitch = .3; toast('🛷 3 … 2 … 1 … Fahr durch alle 12 Tore! Lenken mit Joystick, ⬇ bremst.', 3000); sfx('bell');
}
function updateSled(dt) {
  const s = SL.sled; SL.t += dt;
  if (SL.t < 0) { P.pos.copy(s.position); return; }
  const ix = (K.KeyD || K.ArrowRight ? 1 : 0) - (K.KeyA || K.ArrowLeft ? 1 : 0) + joy.x, brake = holdD || K.KeyS || K.ArrowDown || joy.y < -.5;
  SL.yaw -= ix * dt * 1.7;
  const dir = new THREE.Vector3(Math.sin(SL.yaw), 0, Math.cos(SL.yaw)), p = s.position;
  const h0 = W.H(p.x, p.z), h1 = W.H(p.x + dir.x, p.z + dir.z), slope = h1 - h0;
  SL.v += (-slope * 9.5 - SL.v * .06 - (brake ? SL.v * 1.6 : 0) + 1.2) * dt; SL.v = Math.max(2, Math.min(34, SL.v));
  p.addScaledVector(dir, SL.v * dt); const before = p.clone(); collide(p, colliders, circles, .5); if (p.distanceToSquared(before) > .0001) { SL.v *= .6; haptic(30); sfx('fail'); }
  p.y = W.H(p.x, p.z); s.rotation.set(Math.atan2(-slope, 1) * .8, SL.yaw, -ix * .18, 'YXZ');
  if (Math.random() < dt * 30) FX.emit(p.clone().add(new THREE.Vector3(0, .1, 0)), 2, { speed: 1.2, life: .5, size: .3, grav: 3, up: .4 });
  const g = SL.gates[SL.gi]; if (g && Math.hypot(g.x - p.x, g.z - p.z) < 3.4) { SL.gi++; sfx('coin'); haptic(15); if (SL.gi < SL.gates.length) toast(`Tor ${SL.gi}/${SL.gates.length} · ${SL.t.toFixed(1)} s`, 900); }
  if (g && SL.gi < SL.gates.length - 1) { const g2 = SL.gates[SL.gi + 1]; if (Math.hypot(g2.x - p.x, g2.z - p.z) < Math.hypot(g2.x - g.x, g2.z - g.z) - 4) { SL.gi++; SL.missed = (SL.missed || 0) + 1; toast('Tor verpasst! +3 Sekunden', 1200); SL.t += 3; } }
  P.pos.copy(p); { let dy = SL.yaw + Math.PI - CAM.yaw; while (dy > Math.PI) dy -= Math.PI * 2; while (dy < -Math.PI) dy += Math.PI * 2; CAM.yaw += dy * Math.min(1, dt * 3); }
  if (SL.gi >= SL.gates.length || SL.t > 120 || Math.hypot(p.x, p.z) < SL.R1 - 15) endSled(SL.gi >= SL.gates.length);
}
function endSled(ok) {
  SL.on = false; $('#btnD').classList.remove('on'); SL.sled.remove(player); village.remove(SL.sled); village.add(player); P.mode = 'walk'; P.pos.copy(SL.sled.position); P.pos.y = W.H(P.pos.x, P.pos.z); P.vel.set(0, 0, 0); CAM.dist = 7.5;
  const t = SL.t, best = S.sledBest || 999; SL.missed = 0;
  if (!ok) { toast('🛷 Rennen abgebrochen. Probier es nochmal!', 2500); return; }
  const prize = t < 40 ? 30 : t < 55 ? 20 : 10; addCandy(prize); addXP(12); progress('sled');
  if (t < best) S.sledBest = t; save(); sfx('rank'); FX.emit(P.pos.clone().setY(P.pos.y + 1), 40, { speed: 4, life: 1.2, size: .3, glow: 1 });
  panel(`<h2>🏁 Ziel!</h2><p class="say">Deine Zeit: <b>${t.toFixed(1)} Sekunden</b>${t < best ? '<br>🏆 Neuer Rekord!' : '<br>Rekord: ' + best.toFixed(1) + ' s'}</p><p>+${prize} 🍬 ${t < 40 ? '(Gold!)' : t < 55 ? '(Silber)' : '(Bronze)'}</p><button class="btn" id="slagain">Nochmal fahren</button><button class="btn ghost" data-close>Fertig</button>`);
  $('#slagain').onclick = () => { closePanel(); startSled(); };
}

// ================= Schneemann bauen =================
const SNOWMAN_SPOT = new THREE.Vector3(14, 0, 16);
function snowmanNear() { if (Math.hypot(SNOWMAN_SPOT.x - P.pos.x, SNOWMAN_SPOT.z - P.pos.z) < 3) return { t: 'snowman', label: 'Schneemann bauen' }; return null; }
function buildSnowmanMesh(o) {
  const g = new THREE.Group(), sn = new THREE.MeshStandardMaterial({ color: 0xf6f9ff, roughness: .95 }); let y = 0;
  o.sizes.forEach(r => { const b = new THREE.Mesh(new THREE.SphereGeometry(r, 18, 14), sn); y += r; b.position.y = y; y += r * .75; g.add(b); });
  const head = g.children[2], hr = o.sizes[2], hy = head.position.y;
  const nose = new THREE.Mesh(new THREE.ConeGeometry(.07 * hr / .35, .35 * hr / .35, 8), new THREE.MeshStandardMaterial({ color: 0xf08a20 })); nose.rotation.x = Math.PI / 2; nose.position.set(0, hy, hr + .1); g.add(nose);
  for (const s of [-1, 1]) { const e = new THREE.Mesh(new THREE.SphereGeometry(.04 * hr / .35, 6, 5), new THREE.MeshStandardMaterial({ color: 0x111111 })); e.position.set(s * hr * .35, hy + hr * .3, hr * .88); g.add(e); }
  const hatC = [0x111111, 0xd8302a, 0x2a6ad8][o.hat]; const hat = new THREE.Mesh(new THREE.CylinderGeometry(hr * .55, hr * .6, hr * .8, 14), new THREE.MeshStandardMaterial({ color: hatC })); hat.position.y = hy + hr * 1.1; g.add(hat); const brim = new THREE.Mesh(new THREE.CylinderGeometry(hr * .85, hr * .85, .05, 16), hat.material); brim.position.y = hy + hr * .72; g.add(brim);
  const scarf = new THREE.Mesh(new THREE.TorusGeometry(hr * .85, .07, 6, 16), new THREE.MeshStandardMaterial({ color: [0xd8302a, 0x2a7a3a, 0xf0c020][o.scarf] })); scarf.rotation.x = Math.PI / 2; scarf.position.y = hy - hr * .8; g.add(scarf);
  for (const s of [-1, 1]) { const arm = new THREE.Mesh(new THREE.CylinderGeometry(.03, .04, 1.1, 5), new THREE.MeshStandardMaterial({ color: 0x5a3a22 })); arm.position.set(s * (o.sizes[1] + .35), o.sizes[0] * 2 + o.sizes[1] * .8, 0); arm.rotation.z = s * -1.1; g.add(arm); }
  g.position.set(o.x, W.H(o.x, o.z), o.z); g.rotation.y = o.ry; g.traverse(m => { if (m.isMesh) m.castShadow = true; }); return g;
}
const SNOWMEN = [];
function placeSnowmen() { SNOWMEN.forEach(m => village.remove(m)); SNOWMEN.length = 0; for (const o of (S.snowmen || [])) { const m = buildSnowmanMesh(o); village.add(m); SNOWMEN.push(m); } }
function snowmanGame() {
  const sizes = []; let r = .2, tap = 0;
  const step = () => { const k = sizes.length; if (k === 3) return choose();
    panel(`<h2>⛄ Schneemann bauen</h2><p>Kugel ${k + 1} von 3: Tippe ganz schnell, um die Kugel durch den Schnee zu rollen! ${k === 0 ? '(gross für unten)' : k === 1 ? '(mittel)' : '(klein für den Kopf)'}</p><div style="height:110px;display:grid;place-items:center"><div id="smball" style="width:30px;height:30px;border-radius:50%;background:radial-gradient(circle at 35% 30%,#fff,#cfd8e6)"></div></div><button class="btn" id="smroll">❄️ Rollen!</button><button class="btn ghost" id="smok">Fertig mit dieser Kugel</button>`);
    r = .2; const upd = () => { const px = 30 + r * 120; $('#smball').style.width = $('#smball').style.height = px + 'px'; };
    $('#smroll').onclick = () => { r = Math.min(k === 0 ? .9 : k === 1 ? .65 : .45, r + .035); upd(); sfx('pop'); };
    $('#smok').onclick = () => { if (r < .3) { toast('Die Kugel ist noch zu klein!'); return; } sizes.push(r); step(); }; };
  const choose = () => { if (sizes[1] > sizes[0]) sizes.reverse(); panel(`<h2>⛄ Fast fertig!</h2><p>Hut:</p><div class="sw" id="smh"><button class="opt on" data-v="0">Schwarz</button><button class="opt" data-v="1">Rot</button><button class="opt" data-v="2">Blau</button></div><p>Schal:</p><div class="sw" id="sms"><button class="opt on" data-v="0">Rot</button><button class="opt" data-v="1">Grün</button><button class="opt" data-v="2">Gelb</button></div><button class="btn" id="smdone">Aufstellen!</button>`);
    let hat = 0, scarf = 0; $('#smh').onclick = e => { const b = e.target.closest('[data-v]'); if (!b) return; hat = +b.dataset.v; [...$('#smh').children].forEach(x => x.classList.toggle('on', x === b)); };
    $('#sms').onclick = e => { const b = e.target.closest('[data-v]'); if (!b) return; scarf = +b.dataset.v; [...$('#sms').children].forEach(x => x.classList.toggle('on', x === b)); };
    $('#smdone').onclick = () => { S.snowmen = S.snowmen || []; const n = S.snowmen.length; const a = n * 1.25; S.snowmen.push({ x: SNOWMAN_SPOT.x + Math.cos(a) * (3 + n), z: SNOWMAN_SPOT.z + Math.sin(a) * (3 + n), ry: Math.random() * 6.28, sizes, hat, scarf }); if (S.snowmen.length > 6) S.snowmen.shift(); placeSnowmen(); closePanel(); addCandy(5); addXP(6); progress('snowman'); sfx('rank'); toast('⛄ Dein Schneemann steht! Er bleibt im Dorf stehen. +5 🍬', 3000); save(); }; };
  step();
}
setupSled(); placeSnowmen();

window.__sl = { startSled, updateSled, SL, snowmanGame };

// ================= Tiere mit Spuren im Schnee =================
const FAUNA = { list: [], birds: [], tracks: null, ti: 0 };
function hareMesh() { const g = new THREE.Group(), fur = new THREE.MeshStandardMaterial({ color: 0xece6dc, roughness: 1 }), dark = new THREE.MeshStandardMaterial({ color: 0x222222 });
  const b = new THREE.Mesh(new THREE.SphereGeometry(.32, 12, 10), fur); b.scale.set(1, .85, 1.25); b.position.y = .32; g.add(b); const h = new THREE.Mesh(new THREE.SphereGeometry(.2, 12, 10), fur); h.position.set(0, .55, .32); g.add(h);
  for (const s of [-1, 1]) { const e = new THREE.Mesh(new THREE.CapsuleGeometry(.05, .32, 4, 8), fur); e.position.set(s * .08, .85, .26); e.rotation.x = -.25; e.rotation.z = s * .15; g.add(e); const ey = new THREE.Mesh(new THREE.SphereGeometry(.03, 6, 5), dark); ey.position.set(s * .1, .6, .48); g.add(ey); }
  const t = new THREE.Mesh(new THREE.SphereGeometry(.09, 8, 6), fur); t.position.set(0, .35, -.4); g.add(t); g.traverse(m => { if (m.isMesh) m.castShadow = true; }); return g; }
function birdMesh() { const g = new THREE.Group(), m = new THREE.MeshStandardMaterial({ color: 0x2a2a30, roughness: .8, side: THREE.DoubleSide }), red = new THREE.MeshStandardMaterial({ color: 0xc8402a });
  const b = new THREE.Mesh(new THREE.SphereGeometry(.12, 8, 6), m); b.scale.z = 1.6; g.add(b); const br = new THREE.Mesh(new THREE.SphereGeometry(.08, 6, 5), red); br.position.set(0, -.03, .1); g.add(br);
  const wl = new THREE.Mesh(new THREE.PlaneGeometry(.45, .18), m); wl.position.x = -.22; const wr = wl.clone(); wr.position.x = .22; const pl = new THREE.Group(); pl.add(wl); const pr = new THREE.Group(); pr.add(wr); g.add(pl, pr); g.userData.w = [pl, pr]; return g; }
function setupFauna() {
  const N = 420; FAUNA.tracks = new THREE.InstancedMesh(new THREE.CircleGeometry(.09, 8).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x6a7a90, transparent: true, opacity: .45, depthWrite: false }), N); FAUNA.tracks.count = N; const hid = new THREE.Matrix4().makeTranslation(0, -999, 0); for (let i = 0; i < N; i++) FAUNA.tracks.setMatrixAt(i, hid); village.add(FAUNA.tracks);
  const add = (kind, n, r0, r1) => { for (let i = 0; i < n; i++) { let m; if (kind === 'hare') m = hareMesh(); else if (CH.ready) { m = CH.makeAnimal(kind === 'cat' ? 'cat' : 'fox'); if (kind === 'fox') m.scale.setScalar(.6); } else continue; const a = Math.random() * 6.28, r = r0 + Math.random() * (r1 - r0); m.position.set(Math.cos(a) * r, 0, Math.sin(a) * r); m.position.y = W.H(m.position.x, m.position.z); village.add(m); FAUNA.list.push({ m, kind, r0, r1, target: null, wait: Math.random() * 4, hop: 0, tT: 0, pet: 0 }); } };
  add('hare', 7, 135, 225); const iv = setInterval(() => { if (!CH.ready) return; clearInterval(iv); add('fox', 4, 140, 225); add('cat', 5, 12, 70); }, 500);
  for (let f = 0; f < 3; f++) { const c = { a: Math.random() * 6.28, r: 40 + f * 35, y: 25 + f * 8, s: .15 + f * .05, birds: [] }; for (let i = 0; i < 6; i++) { const b = birdMesh(); village.add(b); c.birds.push({ b, o: new THREE.Vector3((Math.random() - .5) * 6, (Math.random() - .5) * 3, (Math.random() - .5) * 6), ph: Math.random() * 6 }); } FAUNA.birds.push(c); }
}
function trackAt(x, z, ry, side) { const m = new THREE.Matrix4(), q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), ry); const ox = Math.cos(ry) * .09 * side, oz = -Math.sin(ry) * .09 * side; m.compose(new THREE.Vector3(x + ox, W.H(x, z) + .03, z + oz), q, new THREE.Vector3(1, 1, 1.4)); FAUNA.tracks.setMatrixAt(FAUNA.ti, m); FAUNA.ti = (FAUNA.ti + 1) % FAUNA.tracks.count; FAUNA.tracks.instanceMatrix.needsUpdate = true; }
function updateFauna(dt) {
  if (P.scene !== village) return;
  for (const A of FAUNA.list) { const m = A.m, d = m.position.distanceTo(P.pos); if (d > 90) { m.visible = false; continue; } m.visible = true;
    const scared = A.kind !== 'cat' && d < (P.speed > 5 ? 9 : 5);
    if (scared && (!A.flee || Math.random() < dt)) { const aw = m.position.clone().sub(P.pos).setY(0).normalize(); A.target = m.position.clone().addScaledVector(aw, 14); A.flee = 2; A.wait = 0; }
    A.flee = Math.max(0, (A.flee || 0) - dt);
    if (A.wait > 0) { A.wait -= dt; if (A.kind === 'hare') m.position.y = W.H(m.position.x, m.position.z); continue; }
    if (!A.target) { const a = Math.random() * 6.28, r = A.r0 + Math.random() * (A.r1 - A.r0); A.target = new THREE.Vector3(Math.cos(a) * r, 0, Math.sin(a) * r); if (A.kind !== 'cat') A.target.lerp(m.position, .7); }
    const to = A.target.clone().sub(m.position); to.y = 0; const L = to.length(); if (L < .6) { A.target = null; A.wait = 2 + Math.random() * 6; continue; }
    to.normalize(); const sp = A.flee ? (A.kind === 'hare' ? 9 : 7) : (A.kind === 'hare' ? 2.6 : A.kind === 'fox' ? 2.2 : 1.4);
    m.position.addScaledVector(to, sp * dt); collide(m.position, colliders, circles, .35); m.rotation.y = Math.atan2(to.x, to.z) + (A.kind === 'hare' ? 0 : -Math.PI / 2);
    const gy = W.H(m.position.x, m.position.z); if (A.kind === 'hare') { A.hop += dt * sp * 2.2; m.position.y = gy + Math.abs(Math.sin(A.hop)) * .35; } else m.position.y = gy;
    A.tT -= dt; if (A.tT <= 0 && !W.onIce(m.position.x, m.position.z)) { A.tT = A.kind === 'hare' ? .35 : .28; A.side = -(A.side || 1); trackAt(m.position.x, m.position.z, Math.atan2(to.x, to.z), A.side); }
  }
  for (const c of FAUNA.birds) { c.a += dt * c.s; const cx = Math.cos(c.a) * c.r, cz = Math.sin(c.a) * c.r; for (const B of c.birds) { B.ph += dt * 9; B.b.position.set(cx + B.o.x + Math.sin(B.ph * .2) * .8, W.H(cx, cz) + c.y + B.o.y + Math.sin(B.ph * .13), cz + B.o.z); B.b.rotation.y = -c.a; const fl = Math.sin(B.ph) * .7; B.b.userData.w[0].rotation.z = fl; B.b.userData.w[1].rotation.z = -fl; } }
}
function catNear() { for (const A of FAUNA.list) if (A.kind === 'cat' && A.m.visible && A.m.position.distanceTo(P.pos) < 1.8) return { t: 'cat', A, label: 'Katze streicheln' }; return null; }
function petCat(A) { A.wait = 5; A.target = null; sfx('pop'); P.cheer = .8; FX.emit(A.m.position.clone().setY(A.m.position.y + .6), 6, { speed: .6, life: 1.2, size: .3, color: 0xff6a9a, glow: 1, grav: -1 }); S.pets = (S.pets || 0) + 1; toast(['Miau! 😺', 'Schnurrrr … 💕', 'Die Katze reibt sich an deinem Bein.', 'Miiiau!'][S.pets % 4], 1800); progress('pet'); if (S.pets % 10 === 0) { addCandy(5); toast('🐈 Die Katzen mögen dich! +5 🍬'); } }

// ================= Eislauf-Show mit Tricks =================
const SK = { on: false, t: 0, score: 0, stars: [], air: 0, offT: 0, sign: null };
function setupSkate() { const L = W.LAKE; SK.sign = new THREE.Vector3(L.x + L.r + 2.5, 0, L.z + 3); const g = new THREE.Group(); const post = new THREE.Mesh(new THREE.CylinderGeometry(.1, .1, 2.2, 6), new THREE.MeshStandardMaterial({ color: 0x6a4a2a })); post.position.y = 1.1; g.add(post); const c = document.createElement('canvas'); c.width = 256; c.height = 86; const x = c.getContext('2d'); x.fillStyle = '#1a4a7a'; x.fillRect(0, 0, 256, 86); x.fillStyle = '#fff'; x.font = 'bold 30px system-ui'; x.textAlign = 'center'; x.fillText('⛸️ Eislauf-Show', 128, 55); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const sg = new THREE.Mesh(new THREE.PlaneGeometry(2.4, .8), new THREE.MeshBasicMaterial({ map: t, side: THREE.DoubleSide })); sg.position.y = 2.2; g.add(sg); g.position.set(SK.sign.x, W.H(SK.sign.x, SK.sign.z), SK.sign.z); g.rotation.y = -Math.PI / 2; village.add(g); }
function skateNear() { if (!SK.on && Math.hypot(SK.sign.x - P.pos.x, SK.sign.z - P.pos.z) < 2.5) return { t: 'skate', label: 'Eislauf-Show starten (45 s)' }; return null; }
function startSkate() {
  const L = W.LAKE; SK.on = true; SK.t = 45; SK.score = 0; SK.air = 0; SK.offT = 0; SK.combo = 0;
  SK.stars.forEach(s => village.remove(s)); SK.stars = [];
  const sm = new THREE.MeshStandardMaterial({ color: 0xffe27a, emissive: 0xffc030, emissiveIntensity: 2 }), sg = new THREE.OctahedronGeometry(.35, 0);
  for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2, r = L.r * (.35 + (i % 2) * .45); const s = new THREE.Mesh(sg, sm); s.position.set(L.x + Math.cos(a) * r, W.H(L.x, L.z) + .8, L.z + Math.sin(a) * r); village.add(s); SK.stars.push(s); }
  P.pos.set(L.x, W.H(L.x, L.z), L.z); P.vel.set(0, 0, 0); sfx('bell'); toast('⛸️ Sammle die Sterne auf dem Eis! Springen = Pirouette (Doppelsprung = Doppel-Axel!)', 4200);
}
function updateSkate(dt) {
  if (!SK.on) return; SK.t -= dt; const L = W.LAKE, onI = W.onIce(P.pos.x, P.pos.z);
  for (const s of SK.stars) { if (!s.parent) continue; s.rotation.y += dt * 3; if (s.position.distanceTo(P.pos.clone().setY(P.pos.y + .8)) < 1.3) { village.remove(s); SK.combo++; const pts = 100 + SK.combo * 20; SK.score += pts; sfx('coin'); toast(`⭐ +${pts}` + (SK.combo > 1 ? ` (Kombi ×${SK.combo})` : ''), 900); } }
  if (!P.onG && onI) { SK.air += dt; player.rotation.y += dt * (P.jumps > 1 ? 22 : 13); } else if (SK.air > 0) { const a = SK.air; SK.air = 0; if (a > .35) { const dbl = P.jumps > 1 || a > .8; const pts = dbl ? 250 : 120; SK.score += pts; sfx(dbl ? 'rank' : 'star'); haptic(25); toast(dbl ? `🌀 Doppel-Axel! +${pts}` : `💫 Pirouette! +${pts}`, 1200); } }
  if (!onI) { SK.offT += dt; if (SK.offT > 2.5) return endSkate(); } else SK.offT = 0;
  if (SK.t <= 0 || SK.stars.every(s => !s.parent) && SK.t < 44) { if (SK.stars.every(s => !s.parent)) SK.score += Math.round(SK.t * 20); endSkate(); }
}
function endSkate() { SK.on = false; SK.stars.forEach(s => village.remove(s)); const sc = SK.score, best = S.skateBest || 0, prize = Math.min(40, Math.round(sc / 60)); if (prize) addCandy(prize); addXP(10); if (sc > best) S.skateBest = sc; progress('skate'); save(); sfx('rank');
  panel(`<h2>⛸️ Eislauf-Show</h2><p class="say">Punkte: <b>${sc}</b>${sc > best ? '<br>🏆 Neuer Rekord!' : '<br>Rekord: ' + best}</p><p>+${prize} 🍬</p><button class="btn" id="skagain">Nochmal</button><button class="btn ghost" data-close>Fertig</button>`); $('#skagain').onclick = () => { closePanel(); startSkate(); }; }
setupFauna(); setupSkate();
window.__fa = { FAUNA, SK, startSkate, updateSkate, updateFauna };

// ================= Eigenes Haus einrichten =================
const FURN = [
  { id: 'teppich', n: 'Runder Teppich', p: 8, r: 1.3 }, { id: 'sessel', n: 'Ohrensessel', p: 14, r: .7 }, { id: 'sofa', n: 'Sofa', p: 25, r: 1.2 },
  { id: 'regal', n: 'Bücherregal', p: 18, r: .8 }, { id: 'lampe', n: 'Stehlampe', p: 10, r: .4 }, { id: 'pflanze', n: 'Zimmerpflanze', p: 6, r: .4 },
  { id: 'baum', n: 'Weihnachtsbaum', p: 30, r: .9 }, { id: 'kommode', n: 'Kommode', p: 16, r: .7 }, { id: 'klavier', n: 'Klavier', p: 40, r: 1 },
  { id: 'aquarium', n: 'Aquarium', p: 35, r: .8 }, { id: 'zug', n: 'Spielzeug-Eisenbahn', p: 22, r: 1.1 }, { id: 'kissen', n: 'Sitzkissen', p: 5, r: .5 },
];
function makeFurn(id) {
  const g = new THREE.Group(), M = (c, o = {}) => new THREE.MeshStandardMaterial(Object.assign({ color: c, roughness: .7 }, o)), B = (w, h, d, m, x = 0, y = 0, z = 0) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y, z); g.add(b); return b; };
  const wood = M(0x8a5a34), dark = M(0x3a2a20), red = M(0xa8302a), green = M(0x2f6a3a), cream = M(0xe8dcc4);
  if (id === 'teppich') { const t = new THREE.Mesh(new THREE.CylinderGeometry(1.3, 1.3, .03, 32), M(0xa8302a, { roughness: 1 })); t.position.y = .02; g.add(t); const t2 = new THREE.Mesh(new THREE.TorusGeometry(1.05, .05, 6, 40), M(0xf2d8a8)); t2.rotation.x = Math.PI / 2; t2.position.y = .05; g.add(t2); }
  else if (id === 'sessel') { B(1, .45, .9, red, 0, .3, 0); B(1, .9, .2, red, 0, .7, -.38); for (const s of [-1, 1]) B(.18, .55, .9, red, s * .42, .55, 0); }
  else if (id === 'sofa') { B(2.2, .45, .9, green, 0, .3, 0); B(2.2, .8, .22, green, 0, .65, -.36); for (const s of [-1, 1]) B(.22, .55, .9, green, s * 1, .5, 0); for (const s of [-.5, .5]) B(.9, .12, .7, M(0x3a8a4a), s, .58, .05); }
  else if (id === 'regal') { B(1.6, 2.2, .4, wood, 0, 1.1, 0); const cols = [0xa8302a, 0x2a6ad8, 0xd8a62a, 0x2f6a3a, 0x7a2a8a]; for (let r = 0; r < 4; r++) for (let k = 0; k < 6; k++) B(.16, .38, .28, M(cols[(r * 3 + k) % 5]), -.6 + k * .24, .35 + r * .5, .04); }
  else if (id === 'lampe') { B(.08, 1.6, .08, dark, 0, .8, 0); const sh = new THREE.Mesh(new THREE.ConeGeometry(.35, .4, 16, 1, true), M(0xf2e6c8, { side: THREE.DoubleSide, emissive: 0xffc070, emissiveIntensity: .6 })); sh.position.y = 1.7; g.add(sh); const l = new THREE.PointLight(0xffc070, 6, 7, 2); l.position.y = 1.6; g.add(l); }
  else if (id === 'pflanze') { const pt = new THREE.Mesh(new THREE.CylinderGeometry(.25, .2, .4, 12), M(0xb8683a)); pt.position.y = .2; g.add(pt); for (let i = 0; i < 7; i++) { const lf = new THREE.Mesh(new THREE.SphereGeometry(.22, 8, 6), green); lf.position.set(Math.cos(i) * .18, .55 + (i % 3) * .15, Math.sin(i) * .18); g.add(lf); } }
  else if (id === 'baum') { const t = MD.makeXmasTree ? MD.makeXmasTree() : null; if (t) { t.scale.setScalar(.35); g.add(t); } else { for (let i = 0; i < 3; i++) { const c = new THREE.Mesh(new THREE.ConeGeometry(.9 - i * .25, 1, 10), green); c.position.y = .7 + i * .6; g.add(c); } } }
  else if (id === 'kommode') { B(1.3, .9, .5, wood, 0, .45, 0); for (let r = 0; r < 3; r++) { B(1.2, .22, .02, M(0x6a4428), 0, .18 + r * .28, .26); B(.12, .04, .04, M(0xd8a62a, { metalness: .8 }), 0, .18 + r * .28, .28); } }
  else if (id === 'klavier') { B(1.6, 1.2, .6, dark, 0, .6, 0); B(1.5, .05, .25, cream, 0, .75, .35); for (let k = 0; k < 10; k++) B(.05, .03, .14, dark, -.6 + k * .14, .79, .35); B(.6, .5, .3, dark, 0, .25, -.6); }
  else if (id === 'aquarium') { B(1.3, .7, .2, dark, 0, .35, 0).scale.z = 2.5; const gl = new THREE.Mesh(new THREE.BoxGeometry(1.2, .7, .45), M(0x6ac0e8, { transparent: true, opacity: .45, roughness: .05 })); gl.position.y = 1.05; g.add(gl); for (let i = 0; i < 4; i++) { const f = new THREE.Mesh(new THREE.SphereGeometry(.05, 6, 5), M([0xff8a20, 0xffd23a, 0xff4a7a, 0x4ab0ff][i], { emissive: 0x331100 })); f.scale.x = 1.8; f.position.set(-.4 + i * .25, .95 + (i % 2) * .15, 0); f.userData.fish = i; g.add(f); } }
  else if (id === 'zug') { const tr = new THREE.Mesh(new THREE.TorusGeometry(.9, .04, 6, 40), dark); tr.rotation.x = Math.PI / 2; tr.position.y = .04; g.add(tr); const loco = new THREE.Group(); const lb = new THREE.Mesh(new THREE.BoxGeometry(.3, .2, .16), red); lb.position.y = .16; loco.add(lb); const ch = new THREE.Mesh(new THREE.CylinderGeometry(.04, .04, .14, 8), dark); ch.position.set(.08, .32, 0); loco.add(ch); loco.position.x = .9; g.add(loco); g.userData.loco = loco; }
  else if (id === 'kissen') { const k = new THREE.Mesh(new THREE.SphereGeometry(.45, 14, 10), M(0xd8a62a, { roughness: 1 })); k.scale.y = .4; k.position.y = .18; g.add(k); }
  g.traverse(m => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; } }); g.userData.furn = id; return g;
}
const FU = { on: false, item: null, ghost: null, r: 0, ok: false, objs: [] };
function homeIn() { return P.mode === 'inside' && IN && IN.door && IN.door.id === 'home'; }
function placeFurnAll() { if (!homeIn()) return; FU.objs.forEach(o => IN.scene.remove(o)); FU.objs = []; for (const f of (S.furn || [])) { const m = makeFurn(f.id); m.position.set(f.x, 0, f.z); m.rotation.y = f.r; IN.scene.add(m); FU.objs.push(m); } }
function furnMenu() {
  S.finv = S.finv || {}; S.furn = S.furn || [];
  panel(`<h2>🛋️ Haus einrichten</h2><p style="opacity:.85">Kauf Möbel und stell sie in dein Wichtelhaus. Du hast ${S.candy} 🍬.</p><div class="rlist">${FURN.map(f => `<button class="btn ${S.candy < f.p ? 'off' : ''}" data-f="${f.id}">${f.n}<br><small>${f.p} 🍬</small></button>`).join('')}</div><button class="btn ghost" id="fuRemove">🧹 Nächstes Möbel wegräumen (Geld zurück)</button><button class="btn ghost" data-close>Zu</button>`);
  $('#panel').addEventListener('click', e => { const b = e.target.closest('[data-f]'); if (!b) return; const f = FURN.find(x => x.id === b.dataset.f); if (S.candy < f.p) { toast('Dafür reichen die Zuckerstangen noch nicht.'); sfx('fail'); return; } closePanel(); startFurn(f); });
  $('#fuRemove').onclick = () => { let bi = -1, bd = 3; (S.furn || []).forEach((f, i) => { const d = Math.hypot(f.x - P.pos.x, f.z - P.pos.z); if (d < bd) { bd = d; bi = i; } }); if (bi < 0) { toast('Stell dich neben das Möbel, das weg soll.'); return; } const f = S.furn.splice(bi, 1)[0]; addCandy((FURN.find(x => x.id === f.id) || { p: 0 }).p); placeFurnAll(); save(); closePanel(); sfx('click'); toast('🧹 Weggeräumt, Zuckerstangen zurück.'); };
}
function startFurn(f) { FU.on = true; FU.item = f; FU.ghost = makeFurn(f.id); FU.r = CAM.yaw + Math.PI; IN.scene.add(FU.ghost); $('#buildbar').classList.add('on'); toast('Lauf herum, um den Platz zu wählen. ↻ dreht, ✔ stellt hin.', 3500); }
function updateFurn() {
  if (!FU.on || !homeIn()) return; const f = FU.item, fwd = new THREE.Vector3(-Math.sin(CAM.yaw), 0, -Math.cos(CAM.yaw)), d = f.r + 1.4;
  const x = P.pos.x + fwd.x * d, z = P.pos.z + fwd.z * d; FU.ghost.position.set(x, 0, z); FU.ghost.rotation.y = FU.r;
  let ok = Math.abs(x) < 8.3 - f.r && Math.abs(z) < 6.3 - f.r;
  if (ok) for (const k of IN.colliders) { const dx = x - k.x, dz = z - k.z, cs = Math.cos(k.ry || 0), sn = Math.sin(k.ry || 0), lx = dx * cs - dz * sn, lz = dx * sn + dz * cs; if (Math.abs(lx) < k.hw + f.r * .8 && Math.abs(lz) < k.hd + f.r * .8) { ok = false; break; } }
  if (ok && f.id !== 'teppich') for (const o of (S.furn || [])) { const of = FURN.find(x => x.id === o.id); if (o.id !== 'teppich' && Math.hypot(o.x - x, o.z - z) < f.r + (of ? of.r : .5) - .1) { ok = false; break; } }
  FU.ok = ok; FU.ghost.traverse(m => { if (m.isMesh) { m.material = m.material.clone ? m.material : m.material; if (m.material.emissive) m.material.emissive.setHex(ok ? 0x103a10 : 0x5a1010); } });
}
function placeFurn() { if (!FU.ok) { sfx('fail'); toast('Hier ist kein Platz.'); return; } const f = FU.item; S.furn.push({ id: f.id, x: +FU.ghost.position.x.toFixed(2), z: +FU.ghost.position.z.toFixed(2), r: +FU.r.toFixed(3) }); addCandy(-f.p); IN.scene.remove(FU.ghost); endFurn(); placeFurnAll(); addXP(5); progress('furn'); sfx('bell'); toast('🛋️ ' + f.n + ' steht jetzt in deinem Haus!'); save(); }
function endFurn() { if (FU.ghost && FU.ghost.parent) FU.ghost.parent.remove(FU.ghost); FU.ghost = null; FU.on = false; $('#buildbar').classList.remove('on'); }
function furnTick(dt) { for (const o of FU.objs) { if (o.userData.loco) { o.userData.t = (o.userData.t || 0) + dt; const a = o.userData.t * 1.2; o.userData.loco.position.set(Math.cos(a) * .9, 0, Math.sin(a) * .9); o.userData.loco.rotation.y = -a; } o.traverse(m => { if (m.userData.fish !== undefined) m.position.x = -.4 + ((performance.now() / 2000 + m.userData.fish * .3) % 1) * .8; }); } }

window.__fu = { FU, startFurn, placeFurn, furnMenu, FURN };
