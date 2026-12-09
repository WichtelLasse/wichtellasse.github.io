// Wichtel 3D – Das Leben im Wichteldorf
import * as THREE from './three.min.js';
import {CAR_BADGES} from './w3d-car-badges.js?v=104';
import {carBodyProfile,carBodySurfaces} from './w3d-car-shape.js?v=105';
import {buildLaFerrari} from './w3d-laferrari.js?v=104';
import {sweptDistanceSquared,newJump,flyStep,landingSeverity} from './w3d-driving.js?v=103';
import { installGuide } from './w3d-guide.js?v=100';
import { installCity } from './w3d-city.js?v=103';
import { installAlpine } from './w3d-alpine.js?v=103';
import { makeTextures } from './w3d-tex.js?v=84';
import * as MD from './w3d-models.js?v=84';
import { installFrontiers } from './w3d-frontiers.js?v=103';
import * as W from './w3d-world.js?v=99';
import { Particles, Footprints, candyFly } from './w3d-fx.js?v=84';
import * as TR from './w3d-travel.js?v=99';
import * as CH from './w3d-chars.js?v=84';
import * as MALL from './w3d-mall.js?v=97';
import * as TRE from './w3d-treasure.js?v=88';
import { installMysteries } from './w3d-mysteries.js?v=90';
import { installCouncil } from './w3d-council.js?v=103';
import { installLife } from './w3d-life.js?v=91';
import { installLostVillage } from './w3d-lost-village.js?v=91';
import { installTransport } from './w3d-transport.js?v=103';
import { installOutdoors } from './w3d-outdoors.js?v=92';

const $ = s => document.querySelector(s);
const isTouch = matchMedia('(pointer:coarse)').matches || 'ontouchstart' in window;
const QP = new URLSearchParams(location.search), TEST = QP.has('test');
let GFX = 'auto'; try { GFX = (JSON.parse(localStorage.getItem('wl3d_save_v1')) || {}).gfx || 'auto'; } catch (e) { }
const LOW = TEST || (GFX === 'fast') || (GFX !== 'nice' && (isTouch || (navigator.hardwareConcurrency || 8) <= 4));
document.body.classList.toggle('touch', isTouch);

// ================= Spielstand =================
const SKEY = 'wl3d_save_v1', BACKUP_KEY = 'wl3d_restart_backup';
let changingSave = false;
const def = () => ({ house: 'none', name: '', coat: 'coatRed', hat: 0xc4161c, beard: false, candy: 0, xp: 0, stars: [], built: [], missions: 0, rings: 0, ringIdx: 0, tut: 0, day: '', tasks: [], tp: {}, tclaimed: false, streak: 0, lastDone: '', facts: [], music: true, sound: true, jobs: 0, food: 100, energy: 100, gfx: 'auto', fest: {}, inv: {}, tool: null, mobils: ['classic'], mob: 'classic' });
let S; try { const sv = JSON.parse(localStorage.getItem(SKEY)) || {}; S = Object.assign(def(), sv); if (sv.name && !sv.house) S.house = 'normal'; } catch (e) { S = def(); }
const PET_SPECIES = ['katze', 'hund', 'pinguin', 'rentier'];
if (!Array.isArray(S.pets)) {
  const legacy = typeof S.pets === 'string' ? /^(.*?)(1*)$/.exec(S.pets) : null;
  const visits = Number.isFinite(S.pets) ? S.pets : (legacy?.[2].length || 0);
  S.catsPetted = Math.max(S.catsPetted || 0, visits);
  S.pets = [...new Set((legacy?.[1] || '').split(',').filter(pet => PET_SPECIES.includes(pet)))];
}
if (PET_SPECIES.includes(S.pet) && !S.pets.includes(S.pet)) S.pets.push(S.pet);
const save = () => { if (changingSave) return; try { localStorage.setItem(SKEY, JSON.stringify(S)); } catch (e) { } };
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
const gameVolume = () => S.sound ? .9 * (S.volume ?? 1) : 0;
function audio() { if (AC) { if (AC.state === 'suspended') AC.resume(); return; } try { AC = new (window.AudioContext || window.webkitAudioContext)(); master = AC.createGain(); master.gain.value = gameVolume(); master.connect(AC.destination); musicGain = AC.createGain(); musicGain.gain.value = S.music ? .12 : 0; musicGain.connect(master); wind(); music(); } catch (e) { } }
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
  const nearM = P.scene === village && REG && Math.hypot(P.pos.x - REG.market.x, P.pos.z - REG.market.z) < 28 && PHASE !== 'nacht';
  AMB.traffic.g.gain.setTargetAtTime(inTown && DAYV > .25 ? .12 : inTown ? .03 : nearM ? .07 : 0, t, .8);
  { const hr = Math.floor(gameHour()); if (MUS.hr !== undefined && hr !== MUS.hr && outside && P.scene === village) { const n = hr % 12 || 12; for (let i = 0; i < Math.min(n, 6); i++) { tone(392, 2.2, 'sine', .09, i * 1.1); tone(784, 1.2, 'sine', .04, i * 1.1); tone(523, 1.6, 'triangle', .03, i * 1.1 + .02); } } MUS.hr = hr; }
  AMB.room.g.gain.setTargetAtTime(inMis ? .05 : P.mode === 'inside' ? .03 : 0, t, .5);
  // Vögel am Tag in der Stadt
  if (inTown && DAYV > .3) { birdT -= dt; if (birdT <= 0) { birdT = 1.5 + Math.random() * 4; const f = 2400 + Math.random() * 1400; for (let i = 0; i < 2 + Math.random() * 3; i++) tone(f + Math.random() * 600, .07, 'sine', .025, i * .11); } }
  // Uhr im Kinderhaus tickt
  if (inMis) { tickT -= dt; if (tickT <= 0) { tickT = 1; noiseBurst(.02, 3500, .05); } }
  // Schritte: im Schnee knirschen, drinnen leise tappen
  if (P.onG && P.speed > .6 && (P.mode === 'walk' || P.mode === 'town' || inMis || P.mode === 'inside')) { stepT -= dt * Math.min(2.2, P.speed / 3.2); if (stepT <= 0) { stepT = .36; const snowy = P.scene === village || (inTown && TOWN.dest.snow); const lv = (inMis ? .03 : .06) * (P.speed > 4.6 ? 1.4 : .8), gy0 = P.scene === village ? W.H(P.pos.x, P.pos.z) : 0, onIceS = P.scene === village && (W.onIce(P.pos.x, P.pos.z) || Math.hypot(P.pos.x - THIN.x, P.pos.z - THIN.z) < THIN.r), roof = P.scene === village && P.pos.y - gy0 > .6, stone = P.scene === village && Math.hypot(P.pos.x, P.pos.z) < 22;
      if (onIceS) { noiseBurst(.03, 5200, lv * .6); tone(2600 + Math.random() * 400, .03, 'sine', lv * .25); } else if (roof || P.mode === 'inside') { tone(130 + Math.random() * 30, .06, 'triangle', lv * 1.6); noiseBurst(.03, 700, lv * .5); } else if (stone || (inTown && !TOWN.dest.snow)) { noiseBurst(.035, 2600, lv * .8); tone(200, .03, 'square', lv * .3); } else noiseBurst(snowy ? .09 : .04, snowy ? 1800 + Math.random() * 900 : 900, lv); } }
}
function tone2() { tone(660, .12, 'triangle', .07); tone(990, .2, 'triangle', .06, .06); }
function haptic(ms) { if (navigator.vibrate) try { navigator.vibrate(ms); } catch (e) { } }
function sfx(k) {
  if (!AC) return;
  if (k === 'splash') { tone(330, .18, 'sawtooth', .04); tone(196, .35, 'triangle', .07, .05); tone(523, .12, 'sine', .04, .12); }
  else if (k === 'chop') { tone(150, .05, 'square', .05); tone(90, .08, 'triangle', .06, .02); }
  else if (k === 'coin') { tone(988, .12, 'triangle', .1); tone(1319, .25, 'triangle', .1, .08); }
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
const TANNE = [[62, 1], [67, .75], [67, .25], [67, 1.5], [69, .5], [71, .75], [71, .25], [71, 1.5], [71, .5], [69, .5], [71, .5], [72, 1], [66, 1], [69, 1], [67, 2], [74, .5], [74, .5], [71, .5], [76, 1.5], [74, .5], [74, .5], [72, .5], [72, 1.5], [72, .5], [72, .5], [69, .5], [74, 1.5], [72, .5], [72, .5], [71, .5], [71, 2], [62, 1], [67, .75], [67, .25], [67, 1.5], [69, .5], [71, .75], [71, .25], [71, 1.5], [71, .5], [69, .5], [71, .5], [72, 1], [66, 1], [69, 1], [67, 3]];
const JINGLE = [[71, .5], [71, .5], [71, 1], [71, .5], [71, .5], [71, 1], [71, .5], [74, .5], [67, .75], [69, .25], [71, 2], [72, .5], [72, .5], [72, .75], [72, .25], [72, .5], [71, .5], [71, .5], [71, .25], [71, .25], [71, .5], [69, .5], [69, .5], [71, .5], [69, 1], [74, 1], [71, .5], [71, .5], [71, 1], [71, .5], [71, .5], [71, 1], [71, .5], [74, .5], [67, .75], [69, .25], [71, 2], [72, .5], [72, .5], [72, .75], [72, .25], [72, .5], [71, .5], [71, .5], [71, .25], [71, .25], [74, .5], [74, .5], [72, .5], [69, .5], [67, 2]];
const MUS = { kind: '' };
function musicKind() { const inTown = TOWN && P.scene === TOWN.scene; if (P.mode === 'mission') return 'still'; if (inTown) return 'stadt'; if (P.scene === village && REG && Math.hypot(P.pos.x - REG.market.x, P.pos.z - REG.market.z) < 32) return 'markt'; if (PHASE === 'nacht') return 'nacht'; if (P.mode === 'inside') return 'drinnen'; return 'dorf'; }
function music() { let t = AC.currentTime + 1; const loop = () => { if (!AC) return; const k = musicKind(); MUS.kind = k; let tt = t;
  const mel = k === 'markt' ? TANNE : k === 'stadt' ? JINGLE : MEL, beat = k === 'nacht' ? .6 : k === 'stadt' ? .3 : k === 'markt' ? .36 : k === 'drinnen' ? .5 : .42, oct = k === 'nacht' ? .5 : 1, vol = k === 'still' ? 0 : k === 'nacht' ? .35 : k === 'drinnen' ? .3 : .5;
  if (vol > 0) for (const [n, d] of mel) { const f = 440 * Math.pow(2, (n - 69) / 12) * oct, at = tt - AC.currentTime; tone(f, d * beat * 1.6, k === 'nacht' ? 'sine' : 'triangle', vol, at, musicGain); tone(f * 2, d * beat, 'sine', k === 'stadt' ? .18 : .12, at, musicGain); if (k === 'stadt' && d >= .5) tone(f * 4, .05, 'square', .03, at, musicGain); if (k === 'markt' && d >= 1) tone(f / 2, d * beat, 'triangle', .2, at, musicGain); tt += d * beat; }
  else tt += 12;
  t = tt + (k === 'nacht' ? 10 : 6); setTimeout(loop, Math.max(500, (t - AC.currentTime - 2) * 1000)); }; loop(); }

// ================= Grafik =================
const renderer = new THREE.WebGLRenderer({ antialias: GFX !== 'fast', powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio || 1, LOW ? 1.25 : 2));
const PRMIN = GFX === 'fast' ? .85 : Math.min(1, devicePixelRatio || 1);
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = !QP.has('ns') && GFX !== 'fast'; renderer.shadowMap.type = LOW ? THREE.PCFShadowMap : THREE.PCFSoftShadowMap;
// Umgebungslicht für echte Spiegelungen (Autos, Fenster, Eis)
const ENV = (() => { const es = new THREE.Scene(); const sg = new THREE.SphereGeometry(10, 32, 16); const c = new Float32Array(sg.attributes.position.count * 3); for (let i = 0; i < sg.attributes.position.count; i++) { const y = sg.attributes.position.getY(i) / 10; const top = [.16, .24, .42], hor = [.55, .5, .55], gnd = [.12, .13, .16]; const k = y > 0 ? y : -y, a = y > 0 ? top : gnd; for (let j = 0; j < 3; j++) c[i * 3 + j] = hor[j] + (a[j] - hor[j]) * Math.pow(k, .6); } sg.setAttribute('color', new THREE.BufferAttribute(c, 3)); es.add(new THREE.Mesh(sg, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide }))); const pm = new THREE.PMREMGenerator(renderer); const rt = pm.fromScene(es, .04); pm.dispose(); return rt.texture; })();
const QUAL = { fps: 60, slow: 0 }; const PRMAX = renderer.getPixelRatio(); let PR = PRMAX, fpsAcc = 0, fpsN = 0, PREVF = 0;
if (QP.has('ns')) renderer.setPixelRatio(.5);
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.1; renderer.outputColorSpace = THREE.SRGBColorSpace;
$('#game').appendChild(renderer.domElement);
const camera = new THREE.PerspectiveCamera(60, innerWidth / innerHeight, .1, 1400);
function fit() { const w = innerWidth, h = innerHeight; renderer.setSize(w, h); camera.aspect = w / h; camera.updateProjectionMatrix(); }
addEventListener('resize', fit); addEventListener('orientationchange', () => setTimeout(fit, 300)); if (window.visualViewport) visualViewport.addEventListener('resize', fit);
['gesturestart', 'gesturechange', 'dblclick'].forEach(ev => document.addEventListener(ev, e => e.preventDefault(), { passive: false }));
document.addEventListener('touchmove', e => { if (!e.target.closest('.panel,.tbox,#taskbox')) e.preventDefault(); }, { passive: false });

MD.setAniso(Math.min(renderer.capabilities.getMaxAnisotropy ? renderer.capabilities.getMaxAnisotropy() : 4, LOW ? 4 : 12)); MD.setTextures(makeTextures()); MD.setRig(CH);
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
  const seg = LOW ? 150 : 230, g = new THREE.PlaneGeometry(1200, 1200, seg, seg); g.rotateX(-Math.PI / 2);
  const p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, W.H(p.getX(i), p.getZ(i))); g.computeVertexNormals();
  const ground = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: MD.photo('snow', 'd', [60, 60]), normalMap: MD.photo('snow', 'n', [60, 60]), normalScale: new THREE.Vector2(.8, .8), roughness: .85, color: 0xf4f8ff }));
  ground.receiveShadow = true; village.add(ground);
}
const V = W.buildVillage(village);
const snow = W.makeSnowfall(LOW ? 900 : 2800); village.add(snow);
const smoke = W.makeSmoke(V.chimneys); village.add(smoke);
const colliders = V.colliders, circles = V.circles;
const REG = W.buildRegions(village, colliders, circles);
const FX = new Particles(village, LOW ? 260 : 500);
const STEPS = new Footprints(village, LOW ? 120 : 220);
// Leuchten (Bloom) auf starken Geräten
let composer = null, renderPass = null;
if (!LOW && !QP.has('nobloom')) {
  Promise.all([import('./pp-EffectComposer.js'), import('./pp-RenderPass.js'), import('./pp-UnrealBloomPass.js'), import('./pp-OutputPass.js')]).then(([E, R, U, O]) => {
    const rt = new THREE.WebGLRenderTarget(innerWidth * renderer.getPixelRatio(), innerHeight * renderer.getPixelRatio(), { type: THREE.HalfFloatType, samples: renderer.capabilities.isWebGL2 ? 4 : 0 }); composer = new E.EffectComposer(renderer, rt); renderPass = new R.RenderPass(village, camera); composer.addPass(renderPass);
    composer.addPass(new U.UnrealBloomPass(new THREE.Vector2(innerWidth / 2, innerHeight / 2), .55, .5, .82)); composer.addPass(new O.OutputPass());
    composer.setSize(innerWidth, innerHeight);
  }).catch(() => { composer = null; });
}
addEventListener('resize', () => { if (composer) composer.setSize(innerWidth, innerHeight); FX.resize(); });

// ================= Spieler =================
let player = null;
function makePlayer() {
  const old = player; if (old) CH.forget(old); player = MD.makeWichtel({ coat: S.coat, hat: S.hat, beard: S.beard, stripes: S.hat === 'stripes', costume: S.costume || '' });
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
// ================= Orte der Geschichte (Teil 3) =================
const SPEICHER = new THREE.Vector3(30, 0, -60), BURO = new THREE.Vector3(-30, 0, 28), KNORZ = new THREE.Vector3(-138, 0, -16), BRUECKE = new THREE.Vector3(-50, 0, -62), INSEL = new THREE.Vector3(W.LAKE.x, 0, W.LAKE.z), SKULPT = new THREE.Vector3(-30, 0, 53), SLEIGH = new THREE.Vector3(-12, 0, 52), FROSTHOME = [17, 38];
// Punkt vor einem Gebäude (Gebäude schauen zur Dorfmitte), side = seitlich versetzt
function front(p, dist, side = 0) { const l = Math.hypot(p.x, p.z) || 1, dx = -p.x / l, dz = -p.z / l; return [+(p.x + dx * dist + dz * side).toFixed(2), +(p.z + dz * dist - dx * side).toFixed(2)]; }
const NPCS = [
  { n: 'Opa Zimt', female: 1, coat: 'coatGreen', hat: 0xd8a62a, beard: false, home: 'baeckerei', say: ['Probier meine Zimtsterne, Liebes! Aber nicht alle auf einmal.', 'In der Bäckerei kannst du dir Zuckerstangen verdienen. Trau dich!', 'Weisst du, warum Wichtel nachts arbeiten? Weil dann die Kinder schlafen.'] },
  { n: 'Professor Knopf', coat: 'coatBlue', hat: 0x2a3e6a, beard: true, home: 'schule', say: ['In der Akademie lernst du alles, was ein guter Wichtel wissen muss.', 'Merke: Ein Wichtel lässt sich nie erwischen. Sonst verliert er seine Zauberkraft!', 'Wer viel lernt, steigt schneller im Rang auf.'] },
  { n: 'Flocki', coat: 'coatRed', hat: 0x2a6ad8, beard: false, home: 'werkstatt', say: ['Hast du schon das Nordlicht-Tor gesehen? Dahinter liegt die Menschenwelt!', 'Mit dem Wichtelmobil kannst du durch die Ringe am Himmel fliegen. Das macht so Spass!', 'Ich habe einen Glitzerstern auf einem Dach gesehen. Nur von oben erreichbar …'] },
  { n: 'Funki', coat: 'coatGreen', hat: 0x7a2a22, beard: false, home: 'stall', say: ['Die Rentiere haben Hunger. Hilfst du mir beim Füttern?', 'Blitzi klaut mir jeden Morgen die Mütze.', 'Rentiere lieben Äpfel. Und Kraulen hinter den Ohren.'] },
  { n: 'Herr Post', female: 1, coat: 'coatBlue', hat: 0xc4161c, beard: false, home: 'post', say: ['So viele Wunschzettel! Ich komme gar nicht nach.', 'Kinder aus der ganzen Welt schreiben uns. Sogar aus der Schweiz!', 'Hilf mir sortieren, dann gibt es Zuckerstangen.'] },
  { n: 'Bürgermeister Bommel', coat: 'coatRed', hat: 0x1f1f1f, beard: true, home: 'rathaus', say: ['Im Rathaus holst du die Belohnung für deine Tagesaufgaben ab.', 'Unser Dorf wird jedes Jahr schöner. Bau mit!', 'Jeden Tag gibt es neue Aufgaben. Wer dranbleibt, bekommt einen Bonus.'] },
  { n: 'Kakao-Kurt', coat: 'coatGreen', hat: 0x8a5a2a, beard: true, home: 'cafe', say: ['Ein heisser Kakao macht schnelle Beine!', 'Mit Sahne oder mit extra Sahne?', 'Im Café ist es immer warm.'] },
  { n: 'Marktmann Nils', female: 1, coat: 'coatGreen', hat: 0xd8a62a, beard: false, home: 'bib', stay: [80, 20], say: ['Willkommen auf dem Weihnachtsmarkt! Hier duftet es nach gebrannten Mandeln.', 'Hast du die Eishöhle im Norden schon gesehen? Dort glitzert es überall!', 'Die Lichterketten hier hat Flocki aufgehängt. Ganz allein!'] },
  { n: 'Höhlenforscher Ole', coat: 'coatBlue', hat: 0x2f8a4e, beard: true, home: 'bib', stay: [-50, -84], say: ['Die Eishöhle ist uralt. Die Kristalle leuchten seit tausend Jahren.', 'Irgendwo hier drin sollen Glitzersterne versteckt sein …', 'Pass auf, der Boden ist rutschig!'] },
  { n: 'Lukas', female: 1, coat: 'coatRed', hat: 0xff4fa8, beard: false, home: 'bib', say: ['In der Bibliothek gibt es Wichtel-Wissen. Lies alles, dann wirst du schlauer!', 'Auf dem gefrorenen See kann man rutschen. Juhuu!', 'Hast du schon alle Glitzersterne gefunden?'] },
  { n: 'Graf Frostbart', coat: 'coatBlue', hat: 0x9fd8ff, beard: true, home: 'bib', stay: [108, -138], say: ['Geh weg, kleiner Wichtel. Hier oben ist es kalt.', 'Hmpf. Weihnachten. Brauche ich nicht.'] },
  { n: 'Kassierer Mino', female: 1, coat: 'coatBlue', hat: 0xd8302a, beard: false, home: 'markt', say: ['Grüezi! Heute sind die Rüebli frisch vom Feld.', 'Für Milchreis brauchst du Milch, Reis, Zucker und Zimt.', 'Sammelst du auch Zuckerstangen-Pünktli?'] },
  { n: 'Herr Tannzapf', coat: 'coatGreen', hat: 0x5a3a22, beard: true, home: 'n0', say: ['Ich schaufle jeden Morgen Schnee. Und dann schneit es wieder.', 'Mein Rücken! Ich werde alt.'] },
  { n: 'Fred', female: 1, coat: 'coatRed', hat: 0xffffff, beard: false, home: 'n3', say: ['Ich gehe gleich einkaufen. Brauchst du auch etwas?', 'Heute Abend gibt es bei uns Fondue!'] },
  { n: 'Pips', coat: 'coatBlue', hat: 0x30c0a0, beard: false, home: 'n6', say: ['Fang mich doch!', 'Ich habe einen Schneemann gebaut, der ist grösser als das Rathaus! Fast.'] },
  { n: 'Onkel Kringel', female: 1, coat: 'coatGreen', hat: 0xc04080, beard: false, home: 'n9', say: ['Hast du schon Zimtsterne gebacken? Mehl, Zucker, Zimt und ein Ei.', 'Mein Kühlschrank ist leer. Ab in den Markt!'] },
  { n: 'Bruno Bart', coat: 'coatRed', hat: 0x2a2a2a, beard: true, home: 'n12', say: ['Ich arbeite in der Werkstatt. Spielzeug für die ganze Welt!', 'Nach der Arbeit ein heisser Kakao. Das ist das Beste.'] },
  { n: 'Sternli', female: 1, coat: 'coatBlue', hat: 0xffd200, beard: false, home: 'n15', say: ['Ich will auch mal in die Menschenwelt fliegen!', 'In Volketswil gibt es einen grossen Wald. Warst du schon dort?'] },
  { n: 'Opa Fichte', coat: 'coatGreen', hat: 0x2f6a3a, beard: true, home: 'n18', say: ['Früher hatten wir kein Wichtelmobil. Wir sind gelaufen!', 'Setz dich, ich erzähl dir eine Geschichte vom Nordpol.'] },
  { n: 'Lumi', female: 1, coat: 'coatRed', hat: 0x9a6aff, beard: false, home: 'n21', say: ['Ich arbeite in der Post. So viele Briefe!', 'Morgen ist mein freier Tag. Dann gehe ich Schlittschuh laufen.'] },
  { n: 'Knut', coat: 'coatBlue', hat: 0xd86a20, beard: false, home: 'n24', say: ['Ich habe meinen Schlitten verloren. Hast du ihn gesehen?', 'Im Markt gibt es heute Schoggi im Angebot!'] },
  { n: 'Milo', female: 1, coat: 'coatRed', hat: 0xd8302a, beard: false, home: 'n1', gen: 1, say: ['Ich arbeite in der Bäckerei. Um vier Uhr früh geht es los!', 'Hoi! Schöner Tag heute, oder?', 'Hast du schon vom gestohlenen Nordstern gehört?'] },
  { n: 'Theo', coat: 'coatGreen', hat: 0x2a7a3a, beard: false, home: 'n2', gen: 1, say: ['Ich bin Briefträger. Heute 300 Briefe!', 'Hoi! Schöner Tag heute, oder?', 'Hast du schon vom gestohlenen Nordstern gehört?'] },
  { n: 'Linus', female: 1, coat: 'coatBlue', hat: 0x2a4aa8, beard: false, home: 'n4', gen: 1, say: ['In der Schule lernen wir, wie man leise schleicht.', 'Hoi! Schöner Tag heute, oder?', 'Hast du schon vom gestohlenen Nordstern gehört?'] },
  { n: 'Ruedi', coat: 'coatRed', hat: 0xd8a62a, beard: true, home: 'n5', gen: 1, say: ['Ich repariere die Schlitten im Dorf.', 'Hoi! Schöner Tag heute, oder?', 'Hast du schon vom gestohlenen Nordstern gehört?'] },
  { n: 'Arno', female: 1, coat: 'coatGreen', hat: 0x7a2a8a, beard: false, home: 'n7', gen: 1, say: ['Ich male Weihnachtskarten. Willst du eine?', 'Hoi! Schöner Tag heute, oder?', 'Hast du schon vom gestohlenen Nordstern gehört?'] },
  { n: 'Fritz', coat: 'coatBlue', hat: 0xe8e8e8, beard: false, home: 'n8', gen: 1, say: ['Ich füttere jeden Morgen die Rentiere.', 'Hoi! Schöner Tag heute, oder?', 'Hast du schon vom gestohlenen Nordstern gehört?'] },
  { n: 'Zeno', female: 1, coat: 'coatRed', hat: 0x30c0a0, beard: false, home: 'n10', gen: 1, say: ['Heute Abend gehe ich Schlittschuh laufen!', 'Hoi! Schöner Tag heute, oder?', 'Hast du schon vom gestohlenen Nordstern gehört?'] },
  { n: 'Hugo', coat: 'coatGreen', hat: 0xc04080, beard: false, home: 'n11', gen: 1, say: ['Ich koche im Kakao-Café. Mein Geheimrezept? Extra Zimt!', 'Hoi! Schöner Tag heute, oder?', 'Hast du schon vom gestohlenen Nordstern gehört?'] },
  { n: 'Nico', female: 1, coat: 'coatBlue', hat: 0xd8302a, beard: false, home: 'n13', gen: 1, say: ['Ich arbeite in der Bibliothek. Psst!', 'Hoi! Schöner Tag heute, oder?', 'Hast du schon vom gestohlenen Nordstern gehört?'] },
  { n: 'Jonas', coat: 'coatRed', hat: 0x2a7a3a, beard: true, home: 'n14', gen: 1, say: ['Ich baue Spielzeug in der Werkstatt.', 'Hoi! Schöner Tag heute, oder?', 'Hast du schon vom gestohlenen Nordstern gehört?'] },
  { n: 'Elias', female: 1, coat: 'coatGreen', hat: 0x2a4aa8, beard: false, home: 'n16', gen: 1, say: ['Bei Schneesturm bleibe ich lieber zuhause.', 'Hoi! Schöner Tag heute, oder?', 'Hast du schon vom gestohlenen Nordstern gehört?'] },
  { n: 'Max', coat: 'coatBlue', hat: 0xd8a62a, beard: false, home: 'n17', gen: 1, say: ['Ich trainiere für das Schlittenrennen!', 'Hoi! Schöner Tag heute, oder?', 'Hast du schon vom gestohlenen Nordstern gehört?'] },
  { n: 'Gregor', female: 1, coat: 'coatRed', hat: 0x7a2a8a, beard: false, home: 'n19', gen: 1, say: ['Mein Garten ist voller Schneeglöckchen.', 'Hoi! Schöner Tag heute, oder?', 'Hast du schon vom gestohlenen Nordstern gehört?'] },
  { n: 'Paul', coat: 'coatGreen', hat: 0xe8e8e8, beard: false, home: 'n20', gen: 1, say: ['Ich bin der Dorfmusiker. Hörst du die Glocken?', 'Hoi! Schöner Tag heute, oder?', 'Hast du schon vom gestohlenen Nordstern gehört?'] },
  { n: 'Ivo', female: 1, coat: 'coatBlue', hat: 0xffd200, beard: false, home: 'nx0', gen: 1, say: ['Ich trage jeden Morgen die Zeitung aus.', 'Grüezi mitenand!', 'Bei Sturm bleib ich drin, das ist sicherer.'] },
  { n: 'Benno', coat: 'coatRed', hat: 0x9a6aff, beard: true, home: 'nx1', gen: 1, say: ['Ich helfe Herrn Kroll, dem Eismeister. Das Eis ist dick genug!', 'Grüezi mitenand!', 'Bei Sturm bleib ich drin, das ist sicherer.'] },
  { n: 'Claudio', female: 1, coat: 'coatGreen', hat: 0xd86a20, beard: false, home: 'nx2', gen: 1, say: ['Ich nähe Mützen für alle Wichtel.', 'Grüezi mitenand!', 'Bei Sturm bleib ich drin, das ist sicherer.'] },
  { n: 'Emil', coat: 'coatBlue', hat: 0x2f6a3a, beard: true, home: 'nx3', gen: 1, say: ['Ich schaufle die Wege frei. Den ganzen Tag!', 'Grüezi mitenand!', 'Bei Sturm bleib ich drin, das ist sicherer.'] },
  { n: 'Hannes', female: 1, coat: 'coatRed', hat: 0xffd200, beard: false, home: 'nx4', gen: 1, say: ['Ich hüte die Rentierkälber auf dem Hof.', 'Grüezi mitenand!', 'Bei Sturm bleib ich drin, das ist sicherer.'] },
  { n: 'Leo', coat: 'coatGreen', hat: 0x9a6aff, beard: true, home: 'nx5', gen: 1, say: ['Ich will Pilot vom Wichtel-Express werden!', 'Grüezi mitenand!', 'Bei Sturm bleib ich drin, das ist sicherer.'] },
  { n: 'Rolf', female: 1, coat: 'coatBlue', hat: 0xd86a20, beard: false, home: 'nx6', gen: 1, say: ['Ich backe die besten Lebkuchen im Dorf. Fast so gut wie Opa Zimt.', 'Grüezi mitenand!', 'Bei Sturm bleib ich drin, das ist sicherer.'] },
  { n: 'Sami', coat: 'coatRed', hat: 0x2f6a3a, beard: true, home: 'nx7', gen: 1, say: ['Ich sammle Eiszapfen. Ich habe schon 412!', 'Grüezi mitenand!', 'Bei Sturm bleib ich drin, das ist sicherer.'] },
  { n: 'Lasse', coat: 'coatRed', hat: 0x1f3a6a, beard: false, home: 'bib', stay: front(BURO, 4.6, 1.3), say: ['Ein guter Detektiv schaut zweimal hin. Mindestens.', 'Mein Notizbuch ist mein bester Freund. Gleich nach Funke.', 'Im Wichteldorf passiert selten etwas. Aber wenn, dann bin ich da.'] },
  { n: 'Franz', coat: 'coatGreen', hat: 0x30c0a0, beard: false, home: 'bib', stay: front(BURO, 4.6, -1.3), say: ['Ich knacke jeden Computer. Langsam, aber gründlich.', 'Hast du das Passwort? Nein? Ich auch nicht. Noch nicht.'] },
  { n: 'Gunnar', coat: 'coatBlue', hat: 0x2f8a4e, beard: true, home: 'bib', stay: front(SPEICHER, 5.6, 1.6), say: ['Ich passe auf den Geschenke-Speicher auf. Tag und Nacht. Meistens.', 'Weisst du, wie viele Mützen es im Dorf gibt? Ich schon.'] },
  { n: 'Till', female: 1, coat: 'coatRed', hat: 0xb04aa0, beard: false, home: 'bib', stay: [72.6, 28.6], say: ['Wolle, Wolle, nichts als Wolle. Willst du einen Schal?', 'Von meinem Stand aus sehe ich alles, was im Dorf passiert.'] },
  { n: 'Herr Krümel', female: 1, coat: 'coatGreen', hat: 0xd86a20, beard: false, home: 'bib', stay: [82, 39.4], say: ['Zimtsterne! Frisch aus dem Ofen!', 'Probier mal. Aber nur einen. Oder zwei.'] },
  { n: 'Herr Kroll', coat: 'coatBlue', hat: 0xbfeaff, beard: true, home: 'bib', stay: [SKULPT.x - 2.4, SKULPT.z - 1.6], say: ['Eis ist wie Musik. Nur kälter.', 'Fass meine Skulptur nicht an! Sie ist noch nicht fertig.'] },
  { n: 'Schatzsucher Gottfried', coat: 'coatGreen', hat: 0x5a3a24, beard: true, home: 'bib', works: 'schatzhaus', stay: front(new THREE.Vector3(150, 0, -25), 5, 2), say: ['Seit 1000 Jahren sucht man den Nordstern-Schatz …', 'Ich habe Karten von jedem Winkel des Nordens.'] },
  { n: 'Bauleiter Hammer', coat: 'coatGreen', hat: 0xf2c21a, beard: true, home: 'bib', works: 'baufirma', stay: front(new THREE.Vector3(86, 0, 138), 6, 2.4), say: ['Hammer & Söhne bauen alles, sogar Villen mit Pool!', 'Meine Söhne sind die schnellsten Bauarbeiter im Norden.'] },
  { n: 'Bankdirektor Gold', coat: 'coatBlue', hat: 0x1a1a1a, beard: true, home: 'bib', works: 'bank', stay: front(new THREE.Vector3(50, 0, 150), 6.2, 2.4), say: ['Sparen lohnt sich! 3 % Zins jeden Tag.', 'Unser Tresor ist der sicherste im ganzen Norden.'] },
  { n: 'Polizeichef Brummer', coat: 'coatBlue', hat: 0x1a2a5a, beard: true, home: 'bib', works: 'polizei', stay: front(new THREE.Vector3(-62, 0, 150), 6.2, 2.4), say: ['Ruhe und Ordnung im Wichteldorf!', 'Hast du verdächtige Gestalten im Wald gesehen?'] },
  { n: 'Juwelier Funkel', coat: 'coatRed', hat: 0xd8a62a, beard: true, home: 'bib', works: 'juwelier', stay: front(new THREE.Vector3(-90, 0, 146), 5.8, 2.2), say: ['Diamanten funkeln wie Schnee in der Sonne.', 'Ein Ring als Geschenk? Da freut sich jeder!'] },
  { n: 'Verkäufer Ueli', coat: 'coatGreen', hat: 0xe87a1a, beard: false, home: 'bib', works: 'mall', stay: front(new THREE.Vector3(8, 0, 166), 14, 4), say: ['Neue Kostüme im Kleiderladen! Der Dino ist der Hit.', 'Im Food-Court gibt es heute Raclette!'] },
  { n: 'Bauer Jakob', coat: 'coatGreen', hat: 0x7a5a2a, beard: true, home: 'bib', stay: front(new THREE.Vector3(150, 0, 40), 6, 3), say: ['Die Kühe wollen jeden Tag gemolken werden. Hilfst du mir?', 'Die Hühner legen die Eier überall hin. Such sie!', 'Frische Milch und Eier kommen direkt in deinen Kühlschrank.'] },
  { n: 'Holzfäller Sepp', coat: 'coatGreen', hat: 0x8a2a1a, beard: true, home: 'bib', stay: front(new THREE.Vector3(140, 0, -34), 4.6, 2.2), say: ['Ein guter Baum braucht hundert Jahre. Fällen geht schneller. Darum wachsen meine nach.', 'Scheite oder ganze Stämme, ich kaufe alles!', 'Pass auf, wohin der Baum fällt. Immer weg von dir!'] },
  { n: 'Herr Knorz', coat: 'coatBlue', hat: 0x6a6a70, beard: true, home: 'bib', stay: front(KNORZ, 5), say: ['Was willst du? Geh weg.', 'Weihnachten, Weihnachten. Immer dieses Weihnachten.', 'Ich habe zu tun. Nichts, aber das gründlich.'] },
];
NPCS.push(
  {n:'Alva',female:1,adultPartner:true,coat:'coatBlue',hat:0x586ca8,home:'n4',stay:[21,42],say:['Ich zeichne die neuen Wanderkarten.','Beim See ruh ich mich nach der Arbeit aus.']},
  {n:'Mira',female:1,adultPartner:true,coat:'coatRed',hat:0xdd8f60,home:'n7',stay:[72,12],say:['Ich arbeite in der Konditorei.','Beim nächsten Dorffest bringe ich Kuchen mit.']},
  {n:'Svea',female:1,adultPartner:true,coat:'coatGreen',hat:0x448871,home:'n9',stay:[17,-19],say:['Heute hatte ich viel zu tun in der Werkstatt.','Ich würde irgendwann gern am Hafen wohnen.']},
  {n:'Nelia',female:1,adultPartner:true,coat:'coatRed',hat:0x9660b8,home:'n11',stay:[-35,38],say:['Ich organisiere die Rennen im Winter.','Ein freier Nachmittag am See ist mir am liebsten.']}
);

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
  if (P.mode === 'title' || P.mode === 'ui' || S.cozy) return;
  S.food = Math.max(0, S.food - dt / 9); S.energy = Math.max(0, S.energy - dt * (P.speed > 7 ? 1 / 5 : 1 / 14));
  needT += dt; if (needT > 1) { needT = 0; needs(); }
  needWarn -= dt; if (needWarn <= 0 && (S.food < 15 || S.energy < 15)) { needWarn = 60; toast(S.food < 15 ? '🍪 Dein Bauch knurrt! Kauf im Wichtel-Markt ein und koch dir zuhause etwas.' : '😪 Du bist müde! Leg dich zuhause ins Bett, sonst wirst du langsam.', 4200); }
}
function hud() { $('#candy').textContent = formatCandy(S.candy); $('#starsN').textContent = S.stars.length + '/' + W.STAR_SPOTS.length; const r = rank(), lo = RANKS[r][0], hi = RANKS[r + 1] ? RANKS[r + 1][0] : lo + 1; $('#rank').textContent = RANKS[r][1]; $('#xpbar').style.width = Math.min(100, (S.xp - lo) / (hi - lo) * 100) + '%'; $('#pname').textContent = S.name || 'Wichtel'; }
function renderTasks() { ensureDay(); $('#tasks').innerHTML = S.tasks.map(k => `<li class="${taskDone(k) ? 'ok' : ''}">${taskDone(k) ? '✅' : '⬜'} ${TASKS[k][0]} <b>${Math.min(S.tp[k] || 0, TASKS[k][1])}/${TASKS[k][1]}</b></li>`).join('') + `<li class="streak">🔥 Serie: ${S.streak} Tag${S.streak === 1 ? '' : 'e'}</li>`; }
function panel(html, cls = '') { const old = $('#panel'), p = old.cloneNode(false); old.replaceWith(p); p.className = 'panel on ' + cls; p.innerHTML = html; P.prev = P.mode === 'ui' ? P.prev : P.mode; P.mode = 'ui'; return p; }
function closePanel() { $('#panel').className = 'panel'; $('#panel').innerHTML = ''; if (P.mode === 'ui') P.mode = P.prev || 'walk'; }
window.addEventListener('click', e => { if (e.target.closest('[data-close]')) { sfx('click'); closePanel(); } });

// ================= Tutorial / Ziel-Kompass =================
const TUT = [['Lauf zur Bäckerei Zimtstern und backe Plätzchen', 'baeckerei'], ['Kauf im Bau-Laden etwas und stell es ins Dorf', 'laden'], ['Steig auf dem Landeplatz ins Wichtelmobil', 'pad'], ['Flieg durch das grüne Nordlicht-Tor zur Menschenwelt', 'portal']];
function tutTarget() { const qt = questTarget() || (() => { try { return wishTarget(); } catch (e) { return null; } })(); if (qt) return qt; if (S.tut >= TUT.length) return null; const [txt, id] = TUT[S.tut]; let pos; if (id === 'pad') pos = new THREE.Vector3(W.PAD.x, 0, W.PAD.z); else if (id === 'portal') pos = W.PORTAL.clone(); else pos = V.doors.find(d => d.id === id).pos; return { txt, pos }; }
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
    if (c.under !== undefined && p.y !== undefined && p.y < c.under) continue;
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
function tgy(x, z) { return TOWN && TOWN.th && P.scene === TOWN.scene ? TOWN.th(x, z) : 0; }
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
      if (Math.abs(lx) < c.hw && Math.abs(lz) < c.hd && pt.y < (c.top > 500 ? 30 : topAt(c, dx, dz)) + .4 && !(c.under !== undefined && pt.y < c.under + .6)) return from.clone().addScaledVector(d, Math.max(.12, (i - 1.3) / steps));
    }
  }
  return to;
}

// ================= Schneebälle =================
const balls = [];
const ballGeo = new THREE.SphereGeometry(.16, 12, 10), ballMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .8 });
const WMAT = {};
function throwBall(kind = 'snow', spread = 0) {
  if (P.mode !== 'walk' && P.mode !== 'mission' && P.mode !== 'town') return;
  if (kind === 'snow' && P.mode === 'walk' && S.weapon) { kind = S.weapon; if (kind === 'kanone' && !spread) { throwBall('kanone', .14); throwBall('kanone', -.14); } if (kind === 'werfer' && !spread) { for (const s of [-.24, -.12, .12, .24]) throwBall('werfer', s); } }
  const yaw = player.rotation.y + spread + (spread === 0 && P.mode === 'walk' && S.aimGuide !== false ? aimAssist() : 0), m = new THREE.Mesh(ballGeo, kind === 'schlaf' ? GEARMAT.schlaf : kind === 'feder' ? GEARMAT.feder : WFX[kind] && kind !== 'kanone' ? (WMAT[kind] || (WMAT[kind] = new THREE.MeshStandardMaterial({ color: WFX[kind][0], emissive: WFX[kind][0], emissiveIntensity: .6, roughness: .4 }))) : ballMat); m.castShadow = true; m.userData.kind = kind;
  m.position.set(P.pos.x + Math.sin(yaw) * .4, P.pos.y + 1.1, P.pos.z + Math.cos(yaw) * .4);
  m.userData.v = new THREE.Vector3(Math.sin(yaw) * 16 + P.vel.x * .5, 5, Math.cos(yaw) * 16 + P.vel.z * .5); m.userData.t = 3; m.userData.kind = kind;
  // Zielhilfe: nächstes Ziel vor dem Wichtel automatisch anvisieren
  if (P.scene === village && S.aimGuide !== false) {
    const fw = new THREE.Vector3(Math.sin(CAM.yaw + Math.PI), 0, Math.cos(CAM.yaw + Math.PI)); let best = null, bs = 1e9;
    const cands = targets.map(t => t.userData.root.position.clone().setY(t.userData.root.position.y + 1.6)).concat(npcs.filter(n => n.m.visible).map(n => n.m.position.clone().setY(n.m.position.y + .9))).concat([GANG.boss, ...GANG.men, ...CR.cops, ...MAYOR.guards, ...UP.guards, UP.boss].filter(a => a && !a.caught && a.m.parent).map(a => a.m.position.clone().setY(a.m.position.y + .9))).concat(HELI.m && !HELI.crash ? [HELI.m.position.clone().setY(HELI.m.position.y + 1.3)] : []).concat(SB.on ? SB.bots.filter(x => x.team === 'b' && x.hp > 0).map(x => x.m.position.clone().setY(x.m.position.y + .9)) : []);
    cands.push(...towerAimTargets());
    for (const c of cands) { const d = c.clone().sub(m.position); const hd = Math.hypot(d.x, d.z); if (hd > 28 || hd < 1 || Math.abs(d.y) > 8) continue; const dot = (d.x * fw.x + d.z * fw.z) / hd; if (dot < .6) continue; const sc = hd * (1.6 - dot); if (sc < bs) { bs = sc; best = c; } }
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
    if (b.userData.fromNpc) { if (b.position.distanceTo(P.pos.clone().setY(P.pos.y + .7)) < .8) { hit = true; P.cheer = 0; P.vy = 3; if (b.userData.bommel) towerDamage(); sfx('fail'); toast('❄️ Erwischt! Schneeballschlacht!', 1500); } }
    else if (P.scene === village) {
      if (!hit && towerRelayHit(b.position)) hit = true;
      if (!hit) for (const a of [GANG.boss, ...GANG.men, ...CR.cops, ...MAYOR.guards, ...UP.guards, UP.boss]) if (a && !a.caught && a.m.parent && a.m.position.clone().setY(a.m.position.y + .9).distanceTo(b.position) < 1) { hit = true; const k = b.userData.kind; if (UP.on && upHit(a, k)) break; if (a.cop || a.guard) { if (k === 'wasser' || k === 'netz' || k === 'werfer' || k === 'schleim') { a.frozenT = 4; sayA(a, k === 'wasser' ? 'Brrr! Eingefroren!' : 'Ein Netz! Hilfe!'); weaponHitNpc(a, k); } else sayA(a, 'Hey! Das gibt Ärger!'); } else { if (k === 'wasser' || k === 'netz' || k === 'werfer') { a.hp = Math.min(a.hp, 1); weaponHitNpc(a, k); } gangHit(a); } break; }
      for (const n of npcs) if (n.m.visible && n.m.position.distanceTo(b.position.clone().setY(b.position.y - .8)) < .7) { hit = true; n.hitT = 1.2; n.wait = 1.5; if (!weaponHitNpc(n, b.userData.kind)) { const tx = ['Hey! Na warte!', 'Hihi, getroffen!', 'Das gibt Revanche!', 'Brrr, kalt!'][Math.floor(Math.random() * 4)]; say(n, tx); n.greetT = 8; if (Math.random() < .5) setTimeout(() => { if (P.mode === 'walk' && n.m.visible) { const b = new THREE.Mesh(ballGeo, ballMat); b.position.copy(n.m.position).setY(n.m.position.y + 1.4); const v = P.pos.clone().sub(b.position); v.y += 3; b.userData.v = v.normalize().multiplyScalar(13); b.userData.v.y += 2.5; b.userData.t = 2.2; b.userData.fromNpc = true; P.scene.add(b); balls.push(b); } }, 900); } addXP(1); QUEST && QUEST.ev('hitnpc', n.d.n); }
      for (const t of [...targets]) { const rp = t.userData.root.position; if (t.userData.root.visible && Math.hypot(rp.x - b.position.x, rp.z - b.position.z) < 1.1 && Math.abs(rp.y + 1.6 - b.position.y) < 1.1) { hit = true; QUEST && QUEST.ev('target', t); } }
      for (const c of colliders) { const dx = b.position.x - c.x, dz = b.position.z - c.z, cs = Math.cos(c.ry), sn = Math.sin(c.ry), lx = dx * cs - dz * sn, lz = dx * sn + dz * cs; if (Math.abs(lx) < c.hw && Math.abs(lz) < c.hd && b.position.y < (c.top > 500 ? 30 : topAt(c, dx, dz))) { hit = true; break; } }
    }
    const kd = b.userData.kind || 'snow';
    if (P.mode === 'mission' && MS.dog && MS.dogState !== 'sleep' && b.position.distanceTo(MS.dog.position.clone().setY(2)) < 3) { hit = true; gearHit('dog', kd); }
    if (P.mode === 'mission' && MS.cat && b.position.distanceTo(MS.cat.position.clone().setY(1.5)) < 2.6) { hit = true; gearHit('cat', kd); }
    if (P.mode === 'mission' && MS.par && MS.par.visible && Math.hypot(b.position.x - MS.par.position.x, b.position.z - MS.par.position.z) < 2.4 && b.position.y < 14) { hit = true; gearHit('par', kd); }
    if (hit && b.userData.kind) areaHit(b);
    if (hit || b.userData.t < 0) { FX.emit(b.position, 14, { speed: 2.5, life: .7, size: .35, grav: 6 }); P.scene.remove(b); balls.splice(i, 1); }
  }
}
const targets = [];
let QUEST = null;

// ================= Interaktion =================
let near = null;
function findNear() {
  if (P.mode === 'walk') {
    { const qn = questNpc(); let best = null, bd = 2.6; for (const n of npcs) { const dd = n.m.position.distanceTo(P.pos) - (n.d.n === qn ? 1.2 : 0); if (!n.roadInjury && n.m.visible !== false && dd < bd) { bd = dd; best = n; } } if (best) return { t: 'npc', n: best, label: (best.d.n === qn ? '💬 ' : '') + 'Mit ' + best.d.n + ' reden' }; }
    { const e = ALPINE.near(P.pos) || CITY.near(P.pos) || FRONTIER.near(P.pos) || OUTDOORS.near(P.pos) || LOST.near(P.pos) || TRANSPORT.near(P.pos) || LIVING.near(P.pos) || dailyChestNear() || MYSTERIES.near(P.pos) || COUNCIL.near(P.pos) || expansionNear() || huntNear() || treasureNear() || gangNear() || gondelNear() || fwNear() || champNear() || garageNear() || vehNear() || clubNear() || castingNear() || jobNear() || boardNear() || petNear() || showNear() || dorfNear() || palaceNear() || clueNear() || houseSpotNear() || exploreNear() || sledNear() || snowmanNear() || skateNear() || catNear(); if (e) return e; }
    for (const d of V.doors) if (d.job && P.pos.distanceTo(d.pos) < 3.2) return { t: 'door', d, label: INSIDE_JOB[d.id] ? d.name + ' betreten' : (JOBLABEL[d.job] ? d.name + ': ' + JOBLABEL[d.job] : d.name) };
    { let bd = null, bdd = 2.4; for (const d of V.doors) if (!d.job && /^[nh]x?\d/.test(d.id)) { const dd = P.pos.distanceTo(d.pos); if (dd < bdd) { bdd = dd; bd = d; } } if (bd) { const od = NPCS.find(x => x.home === bd.id && !x.stay); return { t: 'visit', d: bd, od, label: od ? '🚪 Bei ' + od.n + ' klopfen' : '🚪 Leeres Haus anschauen' }; } }
    if (S.mobWreck && (Math.hypot(P.pos.x - W.PAD.x, P.pos.z - W.PAD.z) < 5.5 || Math.hypot(P.pos.x - mobil.position.x, P.pos.z - mobil.position.z) < 4.5)) return { t: 'repair', label: '🔧 Wichtelmobil reparieren lassen (20 🍬)' };
    { const sn = secretNear() || farmNear(); if (sn) return sn; }
    { const w = woodNear(); if (w && (S.axe || w.t === 'holz' || w.t === 'drop')) return w; }
    for (const n of npcs) if (n.m.position.distanceTo(P.pos) < 2.4) return { t: 'npc', n, label: 'Mit ' + n.d.n + ' reden' };
    if (Math.hypot(P.pos.x - W.PAD.x, P.pos.z - W.PAD.z) < 5.5) return { t: 'mobil', label: 'Ins Wichtelmobil steigen' };
    if (hay.length) for (const h of hay) if (h.position.distanceTo(P.pos) < 2) return { t: 'hay', h, label: 'Futter aufheben' };
  } else if (P.mode === 'tfly' && TOWN) {
    const gy = supportY(new THREE.Vector3(TF.m.position.x, 999, TF.m.position.z), TOWN.colliders, TOWN.circles, tgy(TF.m.position.x, TF.m.position.z)); if (TF.m.position.y - gy < 16) return { t: 'tland', label: 'Hier landen' };
  } else if (P.mode === 'bus' && BUS.ph === 'stop') { return { t: 'busout', label: 'Hier aussteigen' };
  } else if (P.mode === 'town' && TOWN) {
    if (QP.has('haus') && TOWN.doors) { let best = null, bd = 3.2; for (const d of TOWN.doors) { const dd = Math.hypot(d[0] * 6.3 - P.pos.x, d[1] * 6.3 - P.pos.z); if (dd < bd) { bd = dd; best = d; } } if (best) return { t: 'sethome', d: best, label: '🏠 Hier wohnt Micha (nur auf diesem Handy speichern)' }; }
    if (TF.m && TF.m.parent === TOWN.scene && TF.m.position.distanceTo(P.pos) < 5) return TF.wreck ? { t: 'repair', label: '🔧 Wichtelmobil reparieren (20 🍬)' } : { t: 'tboard', label: 'Ins Wichtelmobil steigen und frei fliegen' };
    for (const h of TOWN.houses) if (Math.hypot(P.pos.x - h.pos.x, P.pos.z - h.pos.z) < 2.4) return { t: 'kidhouse', h, label: 'Durch die Wichteltür: ' + h.name };
    if (Math.hypot(P.pos.x - TOWN.pad.x, P.pos.z - TOWN.pad.z) < 4.5) return { t: 'order', label: orderT > 0 ? 'Wichtelmobil kommt …' : 'Wichtelmobil bestellen (5 Zuckerstangen)' };
  } else if (P.mode === 'inside' && IN) {
    if (IN.spots) for (const sp of IN.spots) if (Math.hypot(P.pos.x - sp.pos.x, P.pos.z - sp.pos.z) < 1.3 && Math.abs(P.pos.y - (sp.pos.y || 0)) < 1.6) return { t: 'spot', s: sp, label: sp.label };
    if (Math.hypot(P.pos.x - IN.station.x, P.pos.z - IN.station.z) < 1.5 && Math.abs(P.pos.y - (IN.station.y || 0)) < 1.6) return { t: 'station', label: IN.stationLabel };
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
  if (n.t === 'hspot') { n.s.fn(); return; }
  if (n.t === 'door') { if (n.d.id === 'palast' && S.mayorDown) { openMayorResidence(); return; } if (n.d.id === 'home' && S.build) { siteInfo(); return; } if (n.d.id === 'home' && (S.house === 'none' || S.house === 'ruine')) { panel(`<h2>${S.house === 'ruine' ? '🏚️ Ruine' : '🌱 Dein Grundstück'}</h2><p class="say">${S.house === 'ruine' ? 'Von deinem Haus ist nur noch Asche übrig.' : 'Hier darfst du bauen, aber du hast noch gar nichts.'} Bei <b>Hammer & Söhne</b> in der Neustadt (Süden, beim Nordstern Center) bekommst du eine Schrottbude gratis. Bis dahin kannst du bei Nachbarn auf dem Sofa schlafen.</p><button class="btn" data-close>OK</button>`); return; } if (INSIDE_JOB[n.d.id]) enterBuilding(n.d); else JOBS[n.d.job] && JOBS[n.d.job](n.d); }
  else if (n.t === 'spot') spotAct(n.s);
  else if (n.t === 'cr' || n.t === 'di' || n.t === 'fish') exploreAct(n);
  else if (n.t === 'sled') startSled();
  else if (n.t === 'skate') startSkate();
  else if (n.t === 'cat') petCat(n.A);
  else if (n.t === 'snowman') snowmanGame();
  else if (n.t === 'station') { if (IN.door.visit) visitChat(); else JOBS[INSIDE_JOB[IN.door.id]](IN.door); }
  else if (n.t === 'out') exitBuilding();
  else if (n.t === 'npc' && n.n.d.adultPartner) familyTalk(n.n);
  else if (n.t === 'npc' && questTalk(n.n.d.n)) { if (!n.n.talkedToday) { n.n.talkedToday = true; progress('talk'); } }
  else if (n.t === 'npc' && (letterTalk(n.n) || wishTalk(n.n))) { if (!n.n.talkedToday) { n.n.talkedToday = true; progress('talk'); } }
  else if (n.t === 'npc') { const line = n.n.d.say[Math.floor(Math.random() * n.n.d.say.length)], fr = (S.fr || {})[n.n.d.n] || 0; const p = panel(`<h2>${n.n.d.n}</h2><p class="say">«${line}»</p><p style="font-size:.8rem;margin:2px">💛 Freundschaft: ${'♥'.repeat(Math.ceil(fr / 2))}${'♡'.repeat(5 - Math.ceil(fr / 2))}</p>${giftHtml(n.n)}${['Flocki', 'Pips', 'Max', 'Zeno'].includes(n.n.d.n) && !SB.on ? '<button class="btn" data-sb>❄️ Schneeballschlacht im Team!</button>' : ''}${['Pips', 'Zeno', 'Linus', 'Max', 'Sternli'].includes(n.n.d.n) && !HIDE.on ? '<button class="btn" data-hide>🙈 Verstecken spielen!</button>' : ''}<button class="btn ghost" data-close>Tschüss!</button>`); p.addEventListener('click', e => { const g = e.target.closest('[data-gift]'); if (g) { giveGift(n.n, g.dataset.gift); closePanel(); } if (e.target.closest('[data-sb]')) { closePanel(); sbStart(); } if (e.target.closest('[data-hide]')) { closePanel(); hideStart(); } }); if (!n.n.talkedToday) { n.n.talkedToday = true; progress('talk'); addXP(2); } }
  else if (n.t === 'mobil') travelMenu();
  else if (n.t === 'repair') roadsidePanel();
  else if (n.t === 'secret') useSecret(n.e);
  else if (n.t === 'cow') milkCow(n.c);
  else if (n.t === 'train') waitExpress();
  else if (n.t === 'visit') { const od = n.od, nn = od && npcBy(od.n); if (od && PHASE === 'nacht' && nn && nn.asleep) { const pp = panel(`<h2>🌙 Alles dunkel</h2><p class="say">Drinnen schnarcht ${od.n}. Die Tür ist zu …</p><button class="btn" data-in>🦹 Heimlich einbrechen</button><button class="btn ghost" data-close>Lieber nicht</button>`); pp.querySelector('[data-in]').onclick = () => { closePanel(); n.d.name = n.d.name || ('Haus von ' + od.n); enterBuilding(n.d); }; return; } n.d.name = n.d.name || (od ? 'Bei ' + od.n : 'Leeres Haus'); n.d.visit = true; enterBuilding(n.d); }
  else if (n.t === 'tree') chopTree(n.tr);
  else if (n.t === 'log') { if (!(n.l.hits > 0) && S.axe) { const p = panel(`<h2>🌲 Baumstamm</h2><p class="say">Was machst du mit dem Stamm?</p><div class="rlist"><button class="btn" data-lg="chop">🪓 Holz hacken (Scheite)</button><button class="btn" data-lg="carry">💪 Ganzen Stamm tragen (mehr wert)</button></div>`); p.addEventListener('click', e => { const b = e.target.closest('[data-lg]'); if (!b) return; closePanel(); chopLog(n.l, b.dataset.lg === 'carry'); }); } else chopLog(n.l); }
  else if (n.t === 'holz') holzShop();
  else if (n.t === 'drop') dropLog();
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
const INSIDE_JOB = { palast: 'palast', schatzhaus: 'schatzhaus', baufirma: 'baufirma', bank: 'bank', juwelier: 'juwelier', polizei: 'polizei', mall: 'mall', markt: 'shop', baeckerei: 'bake', werkstatt: 'toy', schule: 'school', post: 'post', cafe: 'cafe', bib: 'lib', home: 'home' };
const ROOMS = {}; let IN = null;
function enterBuilding(d) {
  fade(() => {
    IN = ROOMS[d.id] || (ROOMS[d.id] = d.id === 'mall' ? MALL.buildMall() : W.buildInterior(d.id, d.name)); IN.door = d; IN.scene.environment = ENV; if (IN.sec) IN.sec.active = false; nightBreakIn(d); setTimeout(() => { if (IN && IN.door === d) nightLoot(d); }, 950);
    if (d.id === 'home') {
      addHomeRooms(IN);
      if (!IN.spots.some(spot=>spot.familyWing)) IN.spots.push({
        familyWing:true,pos:new THREE.Vector3(-1.8,0,IN.D-2.8),label:'🏡 Familienzimmer',act:'lifeAction',
        fn:()=>FRONTIER.estateRoom({...d,id:'home_family_wing',name:'Familienzimmer'},'chalet',true,familyPanel)
      });
    }
    village.remove(player); IN.scene.add(player); P.scene = IN.scene; P.mode = 'inside'; placeFurnAll(); installDeliveredObjects(IN); P.pos.copy(IN.spawn); P.vel.set(0, 0, 0); P.vy = 0; player.rotation.y = Math.PI; CAM.yaw = 0; CAM.pitch = .55; CAM.dist = 4.2; FX.move(IN.scene);
    $('#quest').style.display = 'none'; sfx('bell');
    // Besitzer/in steht drinnen bei der Arbeit (z. B. Herr Post am Schalter)
    { const od = NPCS.find(x => (x.home === d.id && !x.stay) || x.works === d.id); if (od && d.id !== 'home') { if (!IN.owner) { const m = MD.makeWichtel({ coat: od.coat, hat: od.hat, beard: od.beard, female: od.female }); m.position.copy(IN.host); IN.scene.add(m); IN.owner = { m, d: od }; IN.anim.push((t, dt) => { const o = IN.owner, a = Math.atan2(P.pos.x - o.m.position.x, P.pos.z - o.m.position.z); o.m.rotation.y += Math.atan2(Math.sin(a - o.m.rotation.y), Math.cos(a - o.m.rotation.y)) * Math.min(1, dt * 3); MD.animateWichtel(o.m, dt, 0, { talk: P.pos.distanceTo(o.m.position) < 3 }); if (o.bubT > 0) { o.bubT -= dt; if (o.bubT <= 0 && o.bub) { o.m.remove(o.bub); o.bub = null; } } }); IN.colliders.push({ x: IN.host.x, z: IN.host.z, hw: .4, hd: .4, ry: 0 }); }
      setTimeout(() => { if (IN && IN.owner) say(IN.owner, (od.say && od.say[Math.floor(Math.random() * od.say.length)]) || 'Hoi ' + S.name + '!'); }, 600); } }
    if (d.id === 'home') setTimeout(() => toast('🏠 Zuhause! Kühlschrank, Herd, Esstisch und Bett warten auf dich.', 3500), 400);
    if (d.id === 'markt') { S.bag = {}; setTimeout(() => toast('🛒 Willkommen im Wichtel-Markt! Geh zu einem Regal und tippe ✋, dann an die Kasse.', 4200), 400); }
    if (d.id === 'baeckerei' && S.food < 80 && (!S.lastSnack || Date.now() - S.lastSnack > 120000)) { S.lastSnack = Date.now(); S.food = Math.min(100, S.food + 30); setTimeout(() => toast('🍪 Opa Zimt schenkt dir einen warmen Zimtstern. Mmmh!', 3500), 400); needs(); }
  });
}
function visitChat() { const o = IN.owner; if (!o) { toast('Hier wohnt gerade niemand. Gemütlich ist es trotzdem.'); return; } const k = 'v_' + o.d.n; S.visits = S.visits || {}; const first = S.visits[k] !== today(); const lines = ['Schön, dass du vorbeikommst! Setz dich, ich mache dir einen Kakao.', 'Weisst du was? Im Winter ist es nirgends so gemütlich wie hier am Kamin.', 'Erzähl mal, was hast du heute erlebt?', 'Nimm dir einen Guetzli! Selbst gebacken.'];
  panel(`<h2>☕ ${o.d.n}</h2><p class="say">«${lines[(o.d.n.length + (S.visits.n || 0)) % lines.length]}»</p>${first ? '<p style="font-size:.85rem">☕ +15 % Hunger · 💛 +1 Freundschaft</p>' : '<p style="font-size:.8rem;opacity:.75">Heute warst du schon zu Besuch.</p>'}<button class="btn" data-close>Danke!</button>`);
  if (first) { S.visits[k] = today(); S.visits.n = (S.visits.n || 0) + 1; S.food = Math.min(100, S.food + 15); friendUp(o.d.n, 1); kakaoT = Math.max(kakaoT, 20); sfx('coin'); needs(); save(); } say(o, 'Zum Wohl!'); }
function exitBuilding(afterExit) {
  if (IN?.returnTo) {
    const from = IN, { room, pos, yaw } = from.returnTo;
    fade(() => {
      if (IN !== from) return;
      from.scene.remove(player); room.scene.add(player);
      IN = room; P.scene = room.scene; P.mode = 'inside';
      expansionTeleport(pos, yaw); FX.move(room.scene);
      from.returnTo = null;
      afterExit?.();
    });
    return;
  }
  if (FU.on) endFurn();
  if (IN && IN.door && IN.door.id === 'markt' && bagN()) { S.bag = {}; sfx('fail'); toast('🚨 Piep piep piep! Du hast nicht bezahlt. Die Sachen bleiben im Laden.', 3800); }
  fade(() => { if (!IN) return; IN.scene.remove(player); village.add(player); P.scene = village; P.mode = 'walk'; const d = IN.door; P.pos.set(d.pos.x, W.H(d.pos.x, d.pos.z), d.pos.z); player.rotation.y = d.ry; CAM.yaw = d.ry + Math.PI; CAM.dist = 7.5; FX.move(village); $('#quest').style.display = ''; IN = null; afterExit?.(); });
}

// ================= Jobs / Minispiele =================
const JOBS = { skiOutlet: () => mallShop('sport'), foodOutlet: foodPanel, toyOutlet: toysPanel, autohaus: () => autoPanel(), palast: () => palastSafe(), estate: d => estatePanel(d), waffen: () => waffenPanel(), zauber: () => zauberPanel(), dorfladen: d => dorfladenPanel(d), schatzhaus: () => gottfriedTalk(), baufirma: () => baufirmaPanel(), bank: () => bankPanel(), juwelier: () => jewelPanel(), polizei: () => policePanel(), mall: () => foodPanel() };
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
  if (S.mobWreck) { toast('🔧 Das Wichtelmobil ist kaputt. Lass es zuerst reparieren (20 🍬).', 3500); return; }
  if (WOOD.carry) dropLog();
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
  const gy = Math.max(0, W.H(mobil.position.x, mobil.position.z)) + 1.6; if (mobil.position.y < gy) { mobil.position.y = gy; if (F.pitch < -.25 && F.speed > 16 && Math.hypot(mobil.position.x - W.PAD.x, mobil.position.z - W.PAD.z) > 14) mobDamage(Math.round(F.speed * .7), mobil, '💥 Bauchlandung! Nicht so steil runter!'); F.pitch = Math.max(F.pitch, 0); }
  mobil.position.y = Math.min(mobil.position.y, 120); const r = Math.hypot(mobil.position.x, mobil.position.z); if (r > W.WORLD_RADIUS + 20 && !F.leaving) { F.leaving = true; setTimeout(() => F.leaving = false, 5000); enterRealWorld(); } if (r > W.WORLD_RADIUS + 50) { const edge = (W.WORLD_RADIUS + 50) / r; mobil.position.x *= edge; mobil.position.z *= edge; F.yaw += Math.PI * dt; }
  mobCollide(dt); if (P.mode !== 'fly') return;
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
function speedMul() { return (GEAR.boostT > 0 ? 2.2 : 1) * (GEAR.riding ? 1.9 : 1) * (WOOD.carry ? .62 : 1); }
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
  const p = panel(`<h2>🛷 Wichtelmobil</h2><div class="shop">${mobHP() < 100 ? `<button class="buy" data-t="fix">🔧 Reparieren · ${Math.ceil((100 - mobHP()) / 10)} 🍬<small>Zustand: ${Math.round(mobHP())} %</small></button>` : ''}<button class="buy" data-t="free">Rund ums Dorf fliegen<small>Ringe, Sterne auf Dächern, Nordlicht-Tor</small></button><button class="buy" data-t="world">Weltreise<small>Alleine zu einem Ort auf der Weltkarte fliegen</small></button><button class="buy" data-t="express">Wichtel-Express<small>Mit allen Wichteln nach ${ed.name} · Abfahrt in <b id="excd">${mmss(nx - Date.now())}</b></small></button></div><button class="btn ghost" data-close>Doch nicht</button>`, 'wide');
  const iv = setInterval(() => { const e = $('#excd'); if (!e) { clearInterval(iv); return; } e.textContent = mmss(nextExpress() - Date.now()); }, 500);
  p.addEventListener('click', e => { const b = e.target.closest('.buy'); if (!b) return; sfx('click'); const t = b.dataset.t; if (t === 'fix') { const c = Math.ceil((100 - mobHP()) / 10); if (S.candy < c) { toast('Zu wenig Zuckerstangen.'); return; } addCandy(-c); S.mobHP = 100; save(); toast('🔧 Wieder wie neu!'); closePanel(); travelMenu(); return; } if (t === 'free') { closePanel(); startFly(); } else if (t === 'world') worldMap(); else if (t === 'express') { closePanel(); waitExpress(); } });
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
function toggleMap() { const m = $('#map'); m.classList.toggle('on'); if (m.classList.contains('on')) { if (realMapInfo() && (P.mode === 'town' || P.mode === 'tfly')) drawRealMap(); else { const c = $('#mapc'); c.classList.remove('real'); c.width = c.height = 800; MAPZ ? drawMap() : drawWorldMap(); } } }
function drawMap() {
  const c = $('#mapc'), x = c.getContext('2d'), s = c.width / 230; x.fillStyle = '#e9f1fb'; x.fillRect(0, 0, c.width, c.height);
  const tx = v => (v + 115) * s; x.fillStyle = '#9ac0dc'; x.beginPath(); x.arc(tx(W.LAKE.x), tx(W.LAKE.z), W.LAKE.r * s, 0, 7); x.fill();
  x.fillStyle = '#c9cfd8'; x.beginPath(); x.arc(tx(0), tx(0), 15 * s, 0, 7); x.fill(); x.fillStyle = '#2f8a4e'; x.beginPath(); x.arc(tx(0), tx(0), 3 * s, 0, 7); x.fill();
  x.font = `bold ${Math.round(9 * s / 2.2)}px system-ui`; x.textAlign = 'center';
  for (const d of V.doors) { if(!Number.isFinite(d.x)||!Number.isFinite(d.z))continue; x.fillStyle = d.job ? '#a8141a' : '#8a6a4a'; x.save(); x.translate(tx(d.x), tx(d.z)); x.rotate(-d.ry); x.fillRect(-d.w / 2 * s, -d.d / 2 * s, d.w * s, d.d * s); x.restore(); if (d.job && ['rathaus','mall','autohaus','bank','polizei','baufirma','estate'].includes(d.job)) { x.fillStyle = '#1a2440'; x.fillText(d.name, tx(d.x), tx(d.z) - (d.d||3) / 2 * s - 4,130); } }
  x.fillStyle = '#3cbcff'; x.beginPath(); x.arc(tx(W.PAD.x), tx(W.PAD.z), 5 * s, 0, 7); x.fill(); x.fillStyle = '#1a2440'; x.fillText('Wichtelmobil', tx(W.PAD.x), tx(W.PAD.z) + 7 * s);
  x.fillStyle = '#1a2440'; x.fillText('Weihnachtsmarkt', tx(REG.market.x), tx(REG.market.z) + 22 * s / 2.2); x.fillText('Eishöhle', tx(REG.cave.x), tx(REG.cave.z)); x.fillStyle = '#7ad0ff'; x.beginPath(); x.arc(tx(REG.cave.x), tx(REG.cave.z), 11 * s, 0, 7); x.globalAlpha = .4; x.fill(); x.globalAlpha = 1; x.fillStyle = '#c4161c'; x.beginPath(); x.arc(tx(REG.market.x), tx(REG.market.z), 13 * s, 0, 7); x.globalAlpha = .3; x.fill(); x.globalAlpha = 1;
  for (const b of S.built) { x.fillStyle = '#d8a62a'; x.fillRect(tx(b.x) - 2, tx(b.z) - 2, 4, 4); }
  x.save(); x.translate(tx(P.pos.x), tx(P.pos.z)); x.rotate(-player.rotation.y + Math.PI); x.fillStyle = '#ff2a2a'; x.beginPath(); x.moveTo(0, -9); x.lineTo(6, 7); x.lineTo(-6, 7); x.closePath(); x.fill(); x.restore();
}
$('#hMap').onclick = toggleMap;
let pendingPin=null;
const PIN_TYPES=['Später suchen','Mein Lieblingsort','Abkürzung','Schatz gefunden'];
$('#map').onclick = e => {
  if(e.target.id==='mapSearch'){toggleMap();GUIDE.directory();return;}
  if(e.target.id==='mapDetail'&&!$('#mapc').classList.contains('real')){MAPZ=1-MAPZ;MAPZ?drawMap():drawWorldMap();return;}
  if(e.target.id==='mapPin') {toggleMap();pinPanel();return;}
  if (e.target.id === 'mapc' && $('#mapc').classList.contains('real')) return;
  if (e.target.id === 'mapc') {
    if(pendingPin!==null){
      const rect=e.target.getBoundingClientRect(), radius=W.WORLD_RADIUS;
      const x=Math.round(((e.clientX-rect.left)/rect.width*2-1)*radius);
      const z=Math.round(((e.clientY-rect.top)/rect.height*2-1)*radius);
      if(Math.hypot(x,z)>radius-15)return toast('Wähle einen Punkt innerhalb der Karte.');
      const list=S.mapPins ||= [];
      if(list.length>=8)list.shift();
      list.push({x,z,kind:pendingPin});S.activePin=list.length-1;
      pendingPin=null;save();drawWorldMap();return;
    }
    MAPZ=1-MAPZ;MAPZ?drawMap():drawWorldMap();return;
  }
  pendingPin=null;toggleMap();
};
function pinPanel() {
  const list=S.mapPins ||= [];
  const p=panel(`<h2>📍 Kartenmarkierungen</h2><p>Wähle eine Markierung und tippe danach auf die Weltkarte. Bis zu acht Orte werden gespeichert.</p><div class="shop">${PIN_TYPES.map((name,i)=>`<button class="buy" data-pin-new="${i}">＋ ${name}</button>`).join('')}${list.map((pin,i)=>`<button class="buy" data-pin-go="${i}">📍 ${PIN_TYPES[pin.kind]} · ${pin.x}, ${pin.z}</button>`).join('')}</div>${list.length?'<button class="btn ghost" data-pin-off>Kompassmarkierung ausblenden</button>':''}<button class="btn ghost" data-close>Zu</button>`);
  p.addEventListener('click',event=>{
    const add=event.target.closest('[data-pin-new]'),go=event.target.closest('[data-pin-go]');
    if(add){
      const kind=+add.dataset.pinNew;closePanel();MAPZ=0;pendingPin=kind;
      if(!$('#map').classList.contains('on'))toggleMap();
      drawWorldMap();return;
    }
    if(go){S.activePin=+go.dataset.pinGo;save();closePanel();}
    if(event.target.closest('[data-pin-off]')){S.activePin=null;save();closePanel();}
  });
}
function pinTarget() {
  const p=S.mapPins?.[S.activePin];
  return p?{txt:'📍 '+PIN_TYPES[p.kind],pos:glacierPoint(p.x,p.z)}:null;
}
$('#hTasks').onclick = () => book();
function book(tab = 'jetzt') {
  ensureDay(); const q = qState(), ch = Q[q.ch], step = ch && ch.steps[q.st];
  const tabs = Object.assign({ jetzt: '⭐ Jetzt', heute: '📅 Heute' }, (S.notes || []).length ? { fall: '🔎 Fall' } : {}, { samml: '📚 Sammelbuch', welt: '🌍 Welt', ich: '🧝 Ich' });
  let body = '';
  if (tab === 'jetzt') body = ch ? `<div class="bk-main"><small>${ch.t}</small><b>${step ? step.txt : 'Kapitel geschafft!'}</b><span>Schritt ${Math.min(q.st + 1, ch.steps.length)} von ${ch.steps.length}</span><i style="display:block;height:6px;border-radius:4px;background:#ffffff22;margin-top:6px"><i style="display:block;height:100%;width:${Math.round(q.st / ch.steps.length * 100)}%;background:#ffd27a;border-radius:4px"></i></i></div><p style="font-size:.78rem;opacity:.75">Folge dem Pfeil oben. Kapitel ${q.ch + 1} von ${Q.length}.</p>` : '<p>🎉 Du hast die ganze Geschichte geschafft! Mach Streiche in der ganzen Welt.</p>';
  else if (tab === 'samml') body = collectionHtml();
  else if (tab === 'fall') body = `<div class="bk-main"><small>Detektiv-Notizbuch</small><b>Der Fall der verschwundenen Geschenke</b></div>` + notesHtml();
  else if (tab === 'heute') body = '<ul class="bk-list">' + S.tasks.map(k => `<li class="${taskDone(k) ? 'ok' : ''}">${taskDone(k) ? '✅' : '⬜'} ${TASKS[k][0]} <b>${Math.min(S.tp[k] || 0, TASKS[k][1])}/${TASKS[k][1]}</b></li>`).join('') + `</ul><p style="font-size:.78rem;opacity:.75">🔥 Serie: ${S.streak} Tage · Neue Aufträge jeden Tag</p>` + wishesHtml();
  else if (tab === 'welt') body = '<ul class="bk-list">' + TR.DEST.filter(d => d.id !== 'nordpol').map(d => { const ps = (S.pass || {})[d.id]; const vis = (S.visited || []).includes(d.id); return `<li>${ps && ps.done ? '🏅' : vis ? '📍' : '❔'} <b>${d.name}</b> <span style="opacity:.8">${ps ? `🎁 ${ps.g.length}/5 · ${ps.foto ? '📸✅' : '📸⬜'} · ${ps.streich ? '😈✅' : '😈⬜'}` : vis ? 'noch nichts' : 'noch nicht besucht'}</span></li>`; }).join('') + '</ul>';
  else body = `<div class="bk-main"><b>${S.name}</b><span>${RANKS[rank()][1]} · ${S.xp} XP</span></div><ul class="bk-list"><li>🍬 Zuckerstangen: <b>${S.candy}</b></li><li>😈 Streiche geschafft: <b>${S.missions || 0}</b></li><li>✨ Glitzersterne: <b>${(S.stars || []).length}/30</b></li><li>🌍 Orte besucht: <b>${(S.visited || []).length}</b></li><li>🗝️ Geheimgänge: <b>${(S.secrets || []).length}/${SECRETS.length}</b> · 🙈 Verstecken gewonnen: <b>${S.hideWins || 0}</b> · ❄️ Schlachten: <b>${S.sbWins || 0}</b></li><li>🪵 Holz: <b>${S.wood || 0}</b> Scheite · Axt: <b>${S.axe === 2 ? 'gross' : S.axe ? 'ja' : 'nein'}</b> · 🛷 ${Math.round(mobHP())} %</li><li>🎒 Erfindungen: <b>${Object.keys(S.inv || {}).filter(k => S.inv[k]).length}</b></li><li>🍪 Hunger ${Math.round(S.food)} % · ⚡ Energie ${Math.round(S.energy)} %</li></ul><p style="font-size:.8rem;text-align:left;margin:6px 2px">💛 Freunde im Dorf (jeden Tag grüssen):</p><ul class="bk-list">${NPCS.map(d => `<li>${d.n} <b style="float:right;color:#ffd27a">${'♥'.repeat(Math.ceil(((S.fr || {})[d.n] || 0) / 2))}${'♡'.repeat(5 - Math.ceil(((S.fr || {})[d.n] || 0) / 2))}</b></li>`).join('')}</ul>`;
  const p = panel(`<h2>📖 Wichtel-Buch</h2><div class="sw">${Object.entries(tabs).map(([k, v]) => `<button class="opt ${k === tab ? 'on' : ''}" data-bt="${k}">${v}</button>`).join('')}</div>${body}<button class="btn ghost" data-close>Schliessen</button>`);
  p.addEventListener('click', e => { const b = e.target.closest('[data-bt]'); if (b) { sfx('click'); book(b.dataset.bt); } });
}
$('#hMenu').onclick = () => {
  const p = panel(`<h2>☰ Pause</h2><h3 style="margin:.2em 0">🌦️ Wettervorhersage</h3>${forecastHtml()}<div class="sw" id="mGfx">Grafik: ${['auto', 'nice', 'fast'].map(g => `<button class="opt ${S.gfx === g ? 'on' : ''}" data-g="${g}">${{ auto: 'Automatisch', nice: 'Schön', fast: 'Schnell' }[g]}</button>`).join('')}</div><button class="btn ghost" id="mCode">💾 Speichercode (für anderes Gerät)</button><div id="mCodeBox"></div><button class="btn" id="mSound">${S.sound ? '🔊 Ton an' : '🔇 Ton aus'}</button><button class="btn" id="mMusic">${S.music ? '🎵 Musik an' : '🎵 Musik aus'}</button><div class="help"><h3>Steuerung</h3><p><b>Handy:</b> Joystick links = laufen (weit drücken = rennen) · Bildschirm wischen = Kamera · ✋ = Aktion · ⤒ = Springen (2x = Doppelsprung, halten = gleiten) · Schneeball-Knopf = werfen</p><p><b>Computer:</b> WASD/Pfeile = laufen · Shift = rennen/schleichen · Maus ziehen = Kamera · Mausrad = Zoom · E = Aktion · Leertaste = Springen (2x = Doppelsprung, gedrückt halten = mit der Mütze gleiten) · F = Schneeball · B = Bauen · M = Karte</p><p><b>Tipp:</b> Über Kisten kommst du auf die Dächer!</p><p><b>Wichtelmobil:</b> lenken & steigen mit Joystick/WASD · ⬇ = sinken · 🚀/Leertaste = Turbo</p></div><a class="btn ghost" href="index.html">Zurück zur Website</a><button class="btn ghost" id="mReset">Spielstand löschen</button><button class="btn" data-close>Weiterspielen</button>`, 'wide');
  $('#mGfx').onclick = e => { const b = e.target.closest('[data-g]'); if (!b) return; S.gfx = b.dataset.g; save(); toast('Grafik wird neu geladen …'); setTimeout(() => location.reload(), 600); };
  $('#mCode').onclick = () => { const code = btoa(unescape(encodeURIComponent(JSON.stringify(S)))); $('#mCodeBox').innerHTML = `<p style="font-size:.8rem">Kopiere diesen Code und füge ihn auf dem anderen Gerät hier ein:</p><textarea id="mCodeT" style="width:100%;height:70px;font-size:.6rem;border-radius:8px">${code}</textarea><button class="btn ghost" id="mLoad">Code laden</button>`; $('#mLoad').onclick = () => { try { const o = JSON.parse(decodeURIComponent(escape(atob($('#mCodeT').value.trim())))); if (!o || typeof o.xp !== 'number') throw 0; localStorage.setItem(SKEY, JSON.stringify(Object.assign(def(), o))); toast('✅ Spielstand geladen!'); setTimeout(() => location.reload(), 700); } catch (e) { toast('❌ Der Code stimmt nicht.'); } }; };
  $('#mSound').onclick = () => { S.sound = !S.sound; if (master) master.gain.value = gameVolume(); save(); $('#mSound').textContent = S.sound ? '🔊 Ton an' : '🔇 Ton aus'; };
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
    { k: 'scene', add: 1, at: () => new THREE.Vector3(0, 0, 8), dist: 18, lines: [['Erzähler', 'Hoch im Norden, wo der Schnee nie schmilzt, liegt das Wichteldorf.'], ['Erzähler', 'Heute kommt ein neuer Wichtel an. Noch ahnt niemand, dass er bald das ganze Dorf retten wird. Sogar zweimal.'], ['Bürgermeister Bommel', 'Da ist er ja, unser Neuer! Komm her, komm her!']], actors: [{ n: 'Bürgermeister Bommel', at: [7, 7], to: [2, 3], t0: 2, dur: 4 }], txt: 'Ankunft im Wichteldorf' },
    { k: 'talk', npc: 'Bürgermeister Bommel', say: 'Willkommen im Wichteldorf! Ich bin Bürgermeister Bommel. Jeder neue Wichtel lernt bei uns zuerst die wichtigsten Dinge. Geh zur Wichtel-Akademie, Professor Knopf wartet schon.', txt: 'Sprich mit Bürgermeister Bommel' },
    { k: 'talk', npc: 'Professor Knopf', say: 'Ah, der Neue! Regel Nummer 1: Ein Wichtel lässt sich nie erwischen. Regel Nummer 2: Ohne Wissen kein guter Wichtel. Setz dich, wir machen gleich einen Test!', txt: 'Sprich mit Professor Knopf bei der Akademie' },
    { k: 'job', job: 'school', txt: 'Mach den Unterricht in der Wichtel-Akademie', at: () => doorPos('schule') },
    { k: 'job', job: 'bake', txt: 'Hilf Opa Zimt in der Bäckerei beim Backen', at: () => doorPos('baeckerei') },
    { k: 'talk', npc: 'Bürgermeister Bommel', say: 'Bravo! Du bist jetzt offiziell ein Wichtel des Dorfes. Hier ist deine Belohnung. Und schau dich um: Mit Doppelsprung kommst du über Kisten sogar auf die Dächer!', txt: 'Zurück zu Bürgermeister Bommel', reward: 25 }
  ] },
  { t: 'Kapitel 2: Der Wunschzettel-Sturm', steps: [
    { k: 'talk', npc: 'Herr Post', say: 'Oh nein, oh nein! Ein Windstoss hat mir 8 Wunschzettel aus dem Sack geweht. Sie liegen überall im Dorf, einer sogar auf einem Dach! Bitte sammle sie ein, die Kinder warten!', txt: 'Sprich mit Herr Post' },
    { k: 'collect', n: 8, spawn: 'letters', txt: 'Sammle die verwehten Wunschzettel' },
    { k: 'talk', npc: 'Herr Post', say: 'Alle 8! Du bist ein Schatz. Aber halt … auf meiner Liste stehen 9. Der neunte ist bis zum Dorfrand im Westen geflogen, zu Herrn Knorz. Holst du ihn? Pass auf, er ist ein ziemlicher Brummbär.', txt: 'Bring die Briefe zu Herr Post' },
    { k: 'talk', add: 1, npc: 'Herr Knorz', say: 'Hier. Dein Zettel. Er lag in meinem Garten. Und jetzt geh. Ich mag keine Wunschzettel. Mir hat noch nie jemand etwas geschenkt.', txt: 'Hol den neunten Wunschzettel bei Herrn Knorz am westlichen Dorfrand' },
    { k: 'job', job: 'post', txt: 'Sortiere die Wunschzettel in der Post', at: () => doorPos('post'), reward: 30 }
  ] },
  { t: 'Kapitel 3: Wo ist Blitzi?', steps: [
    { k: 'talk', npc: 'Funki', say: 'Blitzi ist weg! Das freche Rentier ist heute Nacht abgehauen. Siehst du die leuchtenden Hufspuren? Folge ihnen in den Wald!', txt: 'Sprich mit Funki beim Rentierstall' },
    { k: 'trail', txt: 'Folge den Hufspuren in den Wald' },
    { k: 'scene', add: 1, at: () => new THREE.Vector3(96, 0, -62), dist: 13, lines: [['Erzähler', 'Im Wald ist es still. Dann knackt es zwischen den Tannen.'], ['Erzähler', 'Zwei Augen leuchten im Dunkeln …'], [null, 'Blitzi! Da bist du ja, du Ausreisser!'], ['Erzähler', 'Neben den Hufspuren glitzert noch etwas im Schnee: eine dünne, blaue Eisspur. Sie führt hinauf in die Berge.']], txt: 'Was leuchtet da im Wald?' },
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
    { k: 'talk', npc: 'Lukas', say: 'Jedes Jahr gibt es das grosse Wichtel-Rennen um den Eissee. Lauf durch alle 8 leuchtenden Tore in 70 Sekunden! Auf dem Eis rutschst du, pass auf!', txt: 'Sprich mit Lukas bei der Bibliothek' },
    { k: 'race', time: 70, txt: 'Lauf durch alle Tore!' },
    { k: 'talk', npc: 'Lukas', say: 'Wahnsinn, was für ein Tempo! Du bist der neue Rennmeister!', txt: 'Sprich mit Lukas', reward: 40 }
  ] },
  { t: 'Kapitel 6: Geschenke-Lieferdienst', steps: [
    { k: 'job', job: 'toy', txt: 'Baue Spielzeug in der Werkstatt', at: () => doorPos('werkstatt') },
    { k: 'deliver', n: 3, txt: 'Bring die 3 Geschenke zu den Wichtelhäusern (Tür)' },
    { k: 'talk', add: 1, npc: 'Knut', say: 'Psst! Hast du heute Nacht auch das blaue Licht oben in den Bergen gesehen? Opa Fichte sagt, da oben wohnt einer, der Weihnachten nicht mag.', txt: 'Knut will dir etwas erzählen' },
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
    { k: 'talk', npc: 'Flocki', say: 'Ich hab dich am Himmel gesehen! Das sah unglaublich aus!', txt: 'Erzähl es Flocki', reward: 50 },
    { k: 'scene', add: 1, at: () => TOWER.clone(), dist: 46, lines: [['Erzähler', 'Am Abend schaut Flocki noch lange zum Himmel. Ganz hinten im Nordosten leuchtet ein Turm aus blauem Eis.'], ['Flocki', 'Komisch. Den Turm habe ich noch nie bemerkt. Und da oben … bewegt sich jemand.']], actors: [{ n: 'Graf Frostbart', at: [0, 9] }], txt: 'Was leuchtet da im Nordosten?' }
  ] },
  { t: 'Kapitel 9: Das grosse Dorffest', steps: [
    { k: 'talk', npc: 'Bürgermeister Bommel', say: 'Heute Abend ist das grosse Dorffest! Hilf mir, das Dorf zu schmücken: Stell 3 Sachen aus dem Bau-Laden auf.', txt: 'Sprich mit Bürgermeister Bommel' },
    { k: 'build', n: 3, txt: 'Bau 3 Sachen ins Dorf', at: () => doorPos('laden') },
    { k: 'talk', npc: 'Bürgermeister Bommel', say: 'Es ist wunderschön! Liebe Wichtel, ich ernenne unseren Freund zum DORFHELDEN! Feuerwerk los!', txt: 'Geh zum Fest bei Bürgermeister Bommel', reward: 100, fireworks: true },
    { k: 'scene', add: 1, at: () => TOWER.clone(), dist: 30, lines: [['Erzähler', 'Spät in der Nacht ist das Fest vorbei. Das ganze Dorf schläft.'], ['Erzähler', 'Nur hoch oben in den Bergen brennt noch ein blaues Licht.'], ['Graf Frostbart', 'Feiert nur, ihr Wichtel. Feiert, solange ihr noch könnt.'], ['Graf Frostbart', 'Euer schöner Stern … bald gehört er MIR.']], actors: [{ n: 'Graf Frostbart', at: [0, 9] }], txt: 'Und dann, in der Nacht …' }
  ] }
];

// ================= Hauptgeschichte: Der Fall des verschwundenen Nordsterns =================
const TOWER = new THREE.Vector3(118, 0, -150);
const STORY = [
  { t: 'Kapitel 10: Der Stern ist weg!', day: 0, steps: [
    { k: 'scene', at: () => new THREE.Vector3(0, 0, 0), lines: [['Erzähler', 'Mitten in der Nacht. Das ganze Wichteldorf schläft …'], ['Erzähler', 'Plötzlich: ein eisiges Knistern. Ein Schatten huscht über den Dorfplatz.'], ['Bürgermeister Bommel', 'NEIN! Der Nordstern! Er ist weg! Ohne ihn findet der Weihnachtsmann den Weg nicht!'], ['Erzähler', 'Auf dem grossen Weihnachtsbaum leuchtet nichts mehr. Nur Eis glitzert im Schnee.']], actors: [{ model: 'smallshadow', at: [-16, 7], to: [20, -12], t0: 3, dur: 4 }], txt: 'Was ist auf dem Dorfplatz passiert?' },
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
    { k: 'talk', npc: 'Fred', say: 'Ja! Ich hab gestern Nacht jemanden gesehen. Klein, mit einer grauen Mütze. Er ist zum Markt gerannt!', txt: 'Frag Fred in der Neustadt' },
    { k: 'talk', npc: 'Pips', say: 'Ich hab gar nix gesehen. Aber Knut hat heute ganz komisch geschaut. Und seine Mütze ist grau!', txt: 'Frag Pips' },
    { k: 'talk', npc: 'Opa Fichte', say: 'Frostbart … Den kenne ich noch von früher. Er war nicht immer böse. Er war einfach sehr allein. Pass gut auf dich auf.', txt: 'Frag Opa Fichte', reward: 35 }
  ] },
  { t: 'Kapitel 13: Proviant für die Suche', day: 3, steps: [
    { k: 'talk', npc: 'Opa Zimt', say: 'Eine Suche in den Bergen? Nicht mit leerem Bauch! Kauf im Wichtel-Markt ein und back dir Zimtsterne. Mehl, Zucker, Zimt und ein Ei.', txt: 'Sprich mit Opa Zimt' },
    { k: 'job', job: 'shop', txt: 'Kauf im Wichtel-Markt ein (Mehl, Zucker, Zimt, Eier)', at: () => doorPos('markt') },
    { k: 'job', job: 'cook', txt: 'Koch zuhause etwas für die Reise', at: () => doorPos('home'), reward: 40 }
  ] },
  { t: 'Kapitel 14: Spur in der Menschenwelt', day: 4, steps: [
    { k: 'talk', npc: 'Lukas', say: 'Hast du gehört? Ein Splitter vom Nordstern ist in die Menschenwelt gefallen, nach Volketswil! Flieg hin und schau dich um!', txt: 'Sprich mit Lukas' },
    { k: 'visit', dest: 'volketswil', txt: 'Flieg nach Volketswil (über den Dorfrand hinaus)' },
    { k: 'mission', txt: 'Mach einen Streich in einem Kinderhaus und such dort nach dem Splitter', reward: 50 }
  ] },
  { t: 'Kapitel 15: Der Verdächtige', day: 5, steps: [
    { k: 'talk', npc: 'Knut', say: 'W-was? Ich? Nein! Ich war das nicht! Ich … ich muss jetzt dringend weg!', txt: 'Stell Knut zur Rede' },
    { k: 'race', time: 75, txt: 'Knut rennt weg! Jag ihn um den Eissee (alle Tore)!' },
    { k: 'talk', npc: 'Knut', say: 'Okay, okay … Ich war es. Aber Graf Frostbart hat mich gezwungen! Er hat gesagt, sonst friert er unser ganzes Dorf ein. Es tut mir so leid!', txt: 'Hör dir Knuts Geständnis an', reward: 50 }
  ] },
  { t: 'Kapitel 16: Frostbarts Eissoldaten', day: 6, steps: [
    { k: 'scene', at: () => TOWER.clone(), lines: [['Erzähler', 'Hoch oben in den Bergen steht ein Turm aus blauem Eis.'], ['Graf Frostbart', 'Hahaha! Der Nordstern gehört jetzt MIR! Und niemand wird ihn je zurückholen!'], ['Graf Frostbart', 'Meine Eissoldaten bewachen den Weg. Kein Wichtel kommt hier vorbei!']], actors: [{ n: 'Graf Frostbart', at: [0, 9] }], txt: 'Was passiert beim Eisturm?' },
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
    { k: 'scene', at: () => TOWER.clone(), lines: [['Graf Frostbart', 'DU schon wieder! Du gibst wohl nie auf?'], [null, 'Niemals! Gib den Nordstern zurück!'], ['Graf Frostbart', 'Dann zeig mir, was du kannst, kleiner Wichtel!']], actors: [{ n: 'Graf Frostbart', at: [0, 9] }], txt: 'Stell dich Graf Frostbart' },
    { k: 'targets', n: 15, time: 75, txt: 'Triff Frostbarts Eisschilde (15 Ziele)!' },
    { k: 'hitnpc', npc: 'Graf Frostbart', n: 3, txt: 'Triff Graf Frostbart 3-mal mit Schneebällen!', reward: 80 }
  ] },
  { t: 'Kapitel 22: Die Wahrheit', day: 12, steps: [
    { k: 'scene', at: () => TOWER.clone(), lines: [['Graf Frostbart', '… Ich gebe auf. Hier, nimm den Stern.'], ['Graf Frostbart', 'Weisst du, warum ich ihn genommen habe? Jedes Jahr feiert ihr zusammen. Und ich sitze hier oben. Ganz allein.'], ['Erzähler', 'Eine kleine Eisträne läuft über Frostbarts Bart.']], actors: [{ n: 'Graf Frostbart', at: [0, 9] }], txt: 'Was sagt Graf Frostbart?' },
    { k: 'talk', npc: 'Graf Frostbart', say: 'Niemand hat mich je eingeladen. Nicht ein einziges Mal. Bring den Stern zurück. Ich bleibe hier.', txt: 'Sprich mit Graf Frostbart', reward: 60 }
  ] },
  { t: 'Kapitel 23: Eine Einladung', day: 13, steps: [
    { k: 'talk', npc: 'Opa Fichte', say: 'Ich hab es doch gesagt. Er war nur allein. Wie wäre es, wenn wir ihn zum Dorffest einladen? Ein selbstgebackenes Geschenk wäre schön.', txt: 'Erzähl es Opa Fichte' },
    { k: 'job', job: 'bake', txt: 'Back in der Bäckerei ein Geschenk für Frostbart', at: () => doorPos('baeckerei') },
    { k: 'talk', npc: 'Graf Frostbart', say: 'Für … mich? Zimtsterne? Und eine Einladung? Ich … ich komme. Danke, kleiner Wichtel.', txt: 'Bring Frostbart das Geschenk und die Einladung', reward: 70 }
  ] },
  { t: 'Kapitel 24: Das schönste Fest', day: 14, steps: [
    { k: 'build', n: 3, txt: 'Schmück das Dorf: Bau 3 Sachen für das Fest', at: () => doorPos('laden') },
    { k: 'scene', at: () => new THREE.Vector3(0, 0, 0), fireworks: true, lines: [['Bürgermeister Bommel', 'Liebe Wichtel! Der Nordstern leuchtet wieder!'], ['Graf Frostbart', 'Und dieses Jahr … feiere ich mit euch. Wenn ihr mich lasst.'], ['Alle Wichtel', 'HURRA! Frohe Weihnachten, Frostbart!'], ['Erzähler', 'Und so wurde aus dem eisigsten Wichtel der Welt ein Freund. Ende.']], actors: [{ n: 'Bürgermeister Bommel', at: [-2.5, 5.5] }, { n: 'Graf Frostbart', at: [2.5, 5.5] }, { n: 'Knut', at: [5.5, 3] }, { n: 'Opa Zimt', at: [-5.5, 3] }, { n: 'Opa Fichte', at: [0, 7.5] }, { n: 'Flocki', at: [4, 7.2] }], txt: 'Das grosse Fest!' },
    { k: 'talk', npc: 'Bürgermeister Bommel', say: 'Du hast Weihnachten gerettet. Und einen Freund gefunden. Du bist der grösste Held, den das Wichteldorf je hatte!', txt: 'Lass dich feiern', reward: 150, fireworks: true },
    { k: 'scene', add: 1, at: () => SPEICHER.clone(), dist: 18, lines: [['Erzähler', 'Das Fest dauert bis tief in die Nacht. Doch die Geschichte ist noch nicht zu Ende.'], ['Erzähler', 'Niemand bemerkt den grossen Schatten, der mit einem riesigen Sack zum Geschenke-Speicher schleicht.'], ['Erzähler', 'Nur zwei lila Socken blitzen kurz im Mondlicht. Dann ist er weg.'], ['Erzähler', 'Fortsetzung folgt: Der Fall der verschwundenen Geschenke.']], actors: [{ model: 'shadow', at: [-3, 6], to: [12, 14], t0: 3, dur: 7 }], txt: 'Und in derselben Nacht …' }
  ] },
];
Q.push(...STORY);

// ================= Teil 3: Der Fall der verschwundenen Geschenke (Adventskrimi) =================
const K0 = Q.length; // erstes Krimi-Kapitel (Index)
const KRIMI = [
  { t: 'Kapitel 25: Der leere Speicher', day: 15, steps: [
    { k: 'scene', at: () => SPEICHER.clone(), lines: [['Erzähler', 'Am Morgen nach dem grossen Fest. Die Sonne ist kaum aufgegangen.'], ['Gunnar', 'ALARM! ALARM! Alle Geschenke sind weg!'], ['Erzähler', 'Der grosse Geschenke-Speicher ist leer. Die Türe steht offen, und der Wind weht Schnee herein.'], ['Lasse', 'Kein einziges Päckchen ist übrig … Das ist ein Fall für mich.']], actors: [{ n: 'Gunnar', at: [-14, 9], to: [-2, 5], dur: 3 }, { n: 'Lasse', at: [10, 14], to: [2, 5.5], t0: 5, dur: 4 }], txt: 'Was ist beim Geschenke-Speicher los?' },
    { k: 'talk', npc: 'Gunnar', say: 'Ich bin Gunnar, ich passe auf den Speicher auf. Gestern Abend waren noch zwölf Säcke voller Geschenke hier drin. Und heute: nichts! In ein paar Tagen kommt der Weihnachtsmann!', txt: 'Sprich mit Gunnar beim Speicher' },
    { k: 'talk', npc: 'Lasse', say: 'Ich bin Lasse, der Chef der Detektive. Du hast den Nordstern zurückgeholt, das weiss das ganze Dorf. Willst du in mein Team? Gut! Erste Regel: Schau ganz genau hin. Such Spuren rund um den Speicher.', txt: 'Sprich mit Lasse vom Detektivbüro', note: 'Lasse hat mich in sein Detektiv-Team geholt.' },
    { k: 'collect', n: 4, spots: () => [[SPEICHER.x + 4, SPEICHER.z + 7, 0, 'boot', '👣 Riesige Stiefelabdrücke!'], [SPEICHER.x - 6, SPEICHER.z + 5, 0, 'crumb', '🍪 Zimtkrümel, wie eine kleine Spur.'], [SPEICHER.x + 8, SPEICHER.z - 2, 0, 'paper', '📜 Ein zerrissener Zettel: «Zwölf Säcke. Mitternacht.»'], [SPEICHER.x - 3, SPEICHER.z + 3.6, 0, 'thread', '🧶 Ein lila Wollfaden am Türgriff.']], notes: true, txt: 'Such Spuren rund um den Speicher' },
    { k: 'talk', npc: 'Lasse', say: 'Stiefel, so gross wie ein Schlitten. Zimtkrümel. Ein lila Faden. Und ein Zettel: Zwölf Säcke, Mitternacht. Das schreibe ich alles in mein Notizbuch. Morgen lernst du das Team kennen.', txt: 'Zeig Lasse die Spuren', reward: 50 }
  ] },
  { t: 'Kapitel 26: Das Team', day: 16, steps: [
    { k: 'talk', npc: 'Franz', say: 'Hallo, ich bin Franz. Ich knacke jeden Computer, langsam, aber gründlich. Uns fehlt noch die Nase: Funke, der Fuchs. Der ist mal wieder abgehauen, irgendwo am Waldrand im Osten.', txt: 'Sprich mit Franz beim Detektivbüro' },
    { k: 'buddy', who: 'fox', from: [134, 6], to: () => new THREE.Vector3(...front(BURO, 5)).setY(0), join: 'funke', found: '🦊 Funke! Der Fuchs schnüffelt an deiner Hand und läuft dir nach.', txt: 'Find Funke am Waldrand im Osten und bring ihn zum Büro' },
    { k: 'collect', n: 1, spots: () => [roofSpot(-58, 16)], mesh: 'squirrel', join: 'nuss', item: '🐿️ Nuss springt dir auf die Schulter!', txt: 'Nuss, der Kletterer, sitzt auf einem Dach. Spring hoch (Doppelsprung, Kisten)!' },
    { k: 'scene', at: () => BURO.clone(), dist: 16, lines: [['Lasse', 'Das ist mein Team. Funke ist die Nase, Nuss klettert überall hoch, und Franz knackt jeden Computer.'], ['Nuss', 'Und ich bringe die Nüsse!'], ['Erzähler', 'Alle lachen. Sogar Funke wedelt mit dem Schwanz.'], ['Lasse', 'Und du bist ab heute unser jüngster Detektiv. Willkommen im Team!']], actors: [{ n: 'Lasse', at: [-1.2, 4.5] }, { n: 'Franz', at: [1.4, 4.4] }, { model: 'fox', at: [0, 6.2] }, { model: 'squirrel', at: [-.4, 6.6] }], txt: 'Lerne das Detektiv-Team kennen' },
    { k: 'talk', npc: 'Lasse', say: 'Hier, dein eigenes Notizbuch. Alles, was wir herausfinden, steht ab jetzt im Wichtel-Buch unter «Fall». Funke und Nuss bleiben bei dir. Morgen befragen wir die Zeugen.', txt: 'Sprich mit Lasse', reward: 55, note: 'Das Team: Lasse (Boss), Funke (Nase), Nuss (Kletterer), Franz (Computer) und ich.' }
  ] },
  { t: 'Kapitel 27: Die Zeugen', day: 17, steps: [
    { k: 'talk', npc: 'Till', say: 'Gestern Nacht habe ich vom Wollstand aus einen Schatten gesehen. Gross, mit einem riesigen Sack auf dem Rücken. Gesagt hat er nichts. Nur gebrummt, wie ein Bär mit Husten.', txt: 'Befrag Till am Wollstand auf dem Weihnachtsmarkt', note: 'Till: Der Dieb ist gross, trägt einen Sack und brummt wie ein Bär mit Husten.' },
    { k: 'talk', npc: 'Gunnar', say: 'Wo ich heute Nacht war? Ich habe Mützen gezählt. Die ganze Nacht. Es waren viertausendsiebenhundertzwölf. Willst du nachzählen?', txt: 'Frag Gunnar nach seinem Alibi', note: 'Gunnar hat die ganze Nacht Mützen gezählt. Langweilig genug, um wahr zu sein.' },
    { k: 'riddle', title: '🔎 Lasses Frage', q: 'Lasse fragt: «Was wissen wir sicher über den Dieb?»', a: ['Er ist gross und trägt einen Sack', 'Er ist klein und hat eine graue Mütze', 'Er ist ein Rentier', 'Er kann fliegen'], ok: 0, txt: 'Beantworte Lasses Frage' },
    { k: 'talk', npc: 'Lasse', say: 'Genau. Gross, mit Sack, brummt. Und er mag Zimt. Funke hat beim Speicher eine Spur Richtung Wald gerochen. Morgen gehen wir ihr nach.', txt: 'Melde dich bei Lasse', reward: 55 }
  ] },
  { t: 'Kapitel 28: Geräusche im Wald', day: 18, steps: [
    { k: 'trail', mesh: 'step', from: [SPEICHER.x, SPEICHER.z + 4], to: () => [96, -118], txt: 'Folge mit Funke den Fussspuren in den Wald' },
    { k: 'scene', at: () => new THREE.Vector3(96, 0, -118), dist: 15, lines: [['Erzähler', 'Die Spur führt in den dunklen Wald. Es knackt.'], ['Erzähler', 'Es knackt wieder, lauter. Etwas bewegt sich zwischen den Bäumen!'], ['Lasse', 'Taschenlampe an! Da … zwei leuchtende Augen!'], ['Erzähler', 'Dann hört man ein zufriedenes Mampfen. Es ist nur Nuss, die heimlich eine Haselnuss knackt.'], ['Lasse', 'Nuss! Du hast uns zu Tode erschreckt.']], actors: [{ n: 'Lasse', at: [-2, 3] }, { model: 'squirrel', at: [3, -2], to: [1.5, -.5], t0: 6, dur: 2 }], txt: 'Was knackt da im Wald?' },
    { k: 'talk', npc: 'Franz', say: 'Ich habe den Zettel fast geknackt. Jede Zahl ist ein Buchstabe: A ist 1, B ist 2, C ist 3 und so weiter. Hilf mir bei den letzten zwei Wörtern!', txt: 'Geh zu Franz ins Detektivbüro' },
    { k: 'riddle', title: '💻 Franz knackt den Code', q: 'Auf dem Zettel steht: 5 – 9 – 19. Welches Wort ist das? (A = 1, B = 2, C = 3 …)', a: ['EIS', 'ZUG', 'SACK', 'TOR'], ok: 0, txt: 'Knack das erste Wort' },
    { k: 'riddle', title: '💻 Franz knackt den Code', q: 'Und das zweite: 2 – 18 – 21 – 5 – 3 – 11 – 5', a: ['BAECKER', 'BRUECKE', 'BLITZER', 'BRUMMER'], ok: 1, txt: 'Knack das zweite Wort' },
    { k: 'talk', npc: 'Lasse', say: 'Eisbrücke, Mitternacht! Das ist ein Treffpunkt. Vielleicht holt der Dieb dort heute Nacht die Säcke ab. Wir legen uns auf die Lauer.', txt: 'Erzähl es Lasse', reward: 60, note: 'Der Code heisst: EIS BRUECKE, Mitternacht. Ein Treffpunkt!' }
  ] },
  { t: 'Kapitel 29: Auf der Lauer', day: 19, steps: [
    { k: 'goto', at: () => BRUECKE.clone(), r: 9, txt: 'Geh zur Eisbrücke auf dem Weg zur Eishöhle' },
    { k: 'wait', at: () => new THREE.Vector3(BRUECKE.x + 5, 0, BRUECKE.z + 6), r: 2.6, time: 10, night: true, txt: 'Versteck dich hinter dem Schneehaufen und bleib ganz still' },
    { k: 'scene', at: () => BRUECKE.clone(), dist: 17, lines: [['Erzähler', 'Mitternacht. Es ist eiskalt, und der Mond scheint hell.'], ['Erzähler', 'Eine dunkle Gestalt kommt über die Brücke. Langsam. Schritt für Schritt.'], ['Lasse', 'Pssst! Gleich haben wir ihn …'], ['Erzähler', 'Die Gestalt bleibt stehen. Es ist … Theo, der Nachtbriefträger.']], actors: [{ n: 'Theo', at: [-9, 0], to: [-1, 0], t0: 3, dur: 7 }, { n: 'Lasse', at: [5, 5.5] }], txt: 'Wer kommt da über die Brücke?' },
    { k: 'talk', npc: 'Theo', say: 'Huch! Habt ihr mich erschreckt! Ich bringe nur ein Paket zur Post. Aber vorhin ist ein riesiger Schlitten an mir vorbeigerast. Richtung Weihnachtsmarkt!', txt: 'Sprich mit Theo', reward: 60, note: 'Falscher Alarm: Es war Theo. Er hat einen riesigen Schlitten Richtung Markt gesehen.' }
  ] },
  { t: 'Kapitel 30: Die wilde Verfolgung', day: 20, steps: [
    { k: 'talk', npc: 'Herr Krümel', say: 'Gestern hat mir einer dreihundert Zimtsterne auf einmal abgekauft! Gross, dunkler Mantel, hat nur gebrummt. Und sein Schlitten hatte Kufen so lang wie ein Wal … Da! Da hinten ist er!', txt: 'Frag Herr Krümel auf dem Weihnachtsmarkt', note: 'Herr Krümel: Jemand hat 300 Zimtsterne gekauft. Riesiger Schlitten!' },
    { k: 'chase', who: 'sled', path: [[76, 22], [60, 18], [42, 26], [24, 34], [6, 38], [-8, 42], [-24, 44], [-34, 60], [-52, 66], [-74, 62], [-90, 40], [-104, 22], [-112, 0]], speed: 7.6, txt: 'Hinterher! Renn dem Schlitten nach und bleib dran' },
    { k: 'collect', n: 1, spots: () => [[-112, 0, 0, 'hat', '🎩 Die Mütze vom Schlitten! Innen ist ein K eingestickt.']], notes: true, txt: 'Der Schlitten ist weg … aber da liegt etwas im Schnee!' },
    { k: 'talk', npc: 'Lasse', say: 'Ein K! Jetzt wird es spannend. Franz soll herausfinden, wer im Dorf alles ein K im Namen hat.', txt: 'Bring die Mütze zu Lasse', reward: 65 }
  ] },
  { t: 'Kapitel 31: Drei Verdächtige', day: 21, steps: [
    { k: 'scene', at: () => BURO.clone(), dist: 15, lines: [['Franz', 'Ich habe alle Namen im Dorf durchsucht. Drei fangen mit K an: Knorz, Kroll und Krümel.'], ['Erzähler', 'Funke schnüffelt an der Mütze. Dann bellt er … bei allen drei Namen.'], ['Lasse', 'Das ist keine grosse Hilfe, Funke.'], ['Nuss', 'Vielleicht waren es alle drei zusammen?'], ['Erzähler', 'Franz schaut Nuss sehr, sehr lange an.']], actors: [{ n: 'Lasse', at: [-1.2, 4.5] }, { n: 'Franz', at: [1.4, 4.4] }, { model: 'fox', at: [0, 6.2] }, { model: 'squirrel', at: [-.6, 6.4] }], txt: 'Was hat Franz herausgefunden?' },
    { k: 'talks', list: [['Herr Kroll', 'Ich?! Ich habe die ganze Nacht an meiner Eisskulptur gearbeitet! Zeugen? Da, die Skulptur! … Sie sagt halt nichts.'], ['Herr Krümel', 'Ich soll Geschenke gestohlen haben? Ich habe die ganze Nacht Zimtsterne gebacken. Meine Füsse tun heute noch weh!'], ['Herr Knorz', 'Geschenke? Pah! Ich brauche keine Geschenke. Hab nie welche bekommen. Und jetzt verschwinde von meiner Tür!']], txt: 'Befrag die drei Verdächtigen' },
    { k: 'riddle', title: '🔎 Wer ist verdächtig?', q: 'Wer von den dreien hat GAR KEIN Alibi?', a: ['Herr Kroll, der Eismeister', 'Herr Krümel, der Bäcker', 'Herr Knorz, der Brummbär'], ok: 2, txt: 'Wer hat kein Alibi?' },
    { k: 'talk', npc: 'Lasse', say: 'Knorz hat gar kein Alibi. Aber Beweise haben wir noch keine. Franz versucht jetzt, die Dorfkamera am Speicher zu knacken.', txt: 'Erzähl es Lasse', reward: 65, note: 'Verdächtig: Knorz, Kroll, Krümel. Nur Knorz hat kein Alibi.' }
  ] },
  { t: 'Kapitel 32: Das Kamerabild', day: 22, steps: [
    { k: 'scene', at: () => BURO.clone(), dist: 15, lines: [['Franz', 'Geschafft! Die Kamera am Speicher. Da ist der Dieb, von hinten.'], ['Erzähler', 'Gross. Dunkler Mantel. Der Sack über der Schulter. Ein Gesicht sieht man nicht.'], ['Franz', 'Ich zoome heran …'], ['Erzähler', 'Unter dem Mantel blitzen zwei Socken hervor. Lila, mit weissen Schneeflocken.']], actors: [{ n: 'Franz', at: [1.4, 4.4] }, { n: 'Lasse', at: [-1.2, 4.5] }], txt: 'Was zeigt die Kamera?' },
    { k: 'talks', list: [['Gunnar', 'Meine Socken? Grün! Grün wie Tannen. Siehst du?'], ['Till', 'Gestreift und selbst gestrickt. Lila mag ich gar nicht.'], ['Herr Krümel', 'Ich trage zwei verschiedene, eine rote und eine gelbe. Das bringt Glück!'], ['Herr Kroll', 'Eismeister tragen keine Socken. Nur ganz dicke Stiefel!']], txt: 'Socken-Suche: Schau dir die Socken der Wichtel an' },
    { k: 'scene', at: () => new THREE.Vector3(74, 0, 37), dist: 12, lines: [['Erzähler', 'Im ganzen Dorf findet ihr nur ein einziges Paar lila Socken …'], ['Erzähler', '… und das hängt an einer Wäscheleine und gehört einem Schneemann.'], ['Lasse', 'Der Fall wird immer komischer.']], actors: [{ n: 'Lasse', at: [-3, 2] }, { model: 'fox', at: [-2, 3.5] }], txt: 'Wem gehören die lila Socken?' },
    { k: 'talk', npc: 'Lasse', say: 'Nuss hat etwas entdeckt: frische Fussspuren, die zum gefrorenen Wasserfall bei der Eishöhle führen. Wir gehen hin.', txt: 'Sprich mit Lasse', reward: 70, note: 'Kamera: Der Dieb trägt lila Socken mit Schneeflocken.' }
  ] },
  { t: 'Kapitel 33: Hinter dem Wasserfall', day: 23, steps: [
    { k: 'trail', mesh: 'step', from: [BRUECKE.x, BRUECKE.z - 4], to: () => [W_CAVE().x + 9, W_CAVE().z + 9], txt: 'Folge den frischen Fussspuren zur Eishöhle' },
    { k: 'scene', at: () => W_CAVE(), dist: 20, lines: [['Erzähler', 'Die Spur führt direkt in die Eiswand. Lasse tastet das Eis ab …'], ['Erzähler', 'Ganz leise knirscht eine Tür. Dahinter: eine Höhle, stockdunkel. Wassertropfen hallen.'], ['Lasse', 'Ich gehe zuerst. Und ich zittere nicht. Das ist nur die Kälte.']], actors: [{ n: 'Lasse', at: [8, 8], to: [5, 5], dur: 4 }], txt: 'Was ist bei der Eishöhle?' },
    { k: 'goto', at: () => W_CAVE(), r: 5, txt: 'Geh in die Eishöhle hinein' },
    { k: 'riddle', title: '🔒 Das Schloss mit vier Ringen', q: 'Auf der Eisentür steht: «Je mehr du davon nimmst, desto mehr lässt du zurück.» Was ist es?', a: ['Schneebälle', 'Zimtsterne', 'Schritte', 'Geschenke'], ok: 2, txt: 'Knack das Schloss' },
    { k: 'scene', at: () => W_CAVE(), dist: 12, lines: [['Erzähler', 'Klack! Die Tür springt auf. Dahinter: nur leere Säcke.'], ['Eine tiefe Stimme', 'Ihr kommt zu spät, kleine Detektive! HAHAHA!'], ['Erzähler', 'Funke knurrt, Nuss versteckt sich. Aber da ist niemand. Nur ein kleiner Lautsprecher blinkt im Staub.'], ['Lasse', 'Eine Aufnahme! Der Dieb wollte uns nur erschrecken.']], actors: [{ n: 'Lasse', at: [2, 2] }, { model: 'fox', at: [3, 0] }], txt: 'Was ist hinter der Tür?' },
    { k: 'collect', n: 1, spots: () => [[W_CAVE().x - 2, W_CAVE().z - 3, 0, 'photo', '📷 Ein Foto: ein Haus im Schnee, davor ein grimmiger Mann mit grauem Hut. Hinten steht: Herr Knorz.']], notes: true, txt: 'An der Wand hängt etwas. Schau es dir an!' },
    { k: 'talk', npc: 'Lasse', say: 'Herr Knorz, der Weihnachtsmuffel. Er wohnt ganz am Dorfrand im Westen und lässt nie jemanden rein. Morgen klopfen wir bei ihm an.', txt: 'Bring das Foto zu Lasse', reward: 75 }
  ] },
  { t: 'Kapitel 34: Das Verhör', day: 24, steps: [
    { k: 'goto', at: () => KNORZ.clone(), r: 9, txt: 'Geh zum Haus von Herrn Knorz am westlichen Dorfrand' },
    { k: 'talk', npc: 'Herr Knorz', say: 'Was wollt ihr schon wieder? Ich habe nichts gemacht! … Was guckt ihr so auf meine Füsse?!', txt: 'Klopf bei Herrn Knorz an' },
    { k: 'scene', at: () => KNORZ.clone(), dist: 14, lines: [['Erzähler', 'Unter Knorz\' Hose blitzen zwei Socken hervor. Lila. Mit weissen Schneeflocken.'], ['Lasse', 'Herr Knorz. Ihre Socken.'], ['Herr Knorz', 'Mist!'], ['Erzähler', 'Knorz springt über den Zaun und rennt davon, Richtung Eissee!']], actors: [{ n: 'Herr Knorz', at: [0, 5] }, { n: 'Lasse', at: [-1.5, 7.5] }], txt: 'Was hat Knorz an den Füssen?' },
    { k: 'chase', who: 'knorz', path: [[-128, -14], [-112, -2], [-94, 12], [-76, 26], [-60, 36], [-50, 42], [-40, 48], [-38, 38], [-48, 36], [-54, 44]], speed: 7.2, txt: 'Fang Knorz! Er rennt zum Eissee' },
    { k: 'scene', at: () => INSEL.clone(), dist: 22, lines: [['Erzähler', 'Das Eis ist spiegelglatt. Gunnar rutscht auf dem Bauch, Nuss dreht Pirouetten, Franz verliert fast seinen Laptop.'], ['Erzähler', 'Am Ende landen alle im Schnee. Niemand ist verletzt, aber alle sind nass.'], ['Lasse', 'Und Knorz? WO IST KNORZ?'], ['Erzähler', 'Durch den Eisnebel sieht man nur noch einen Schatten, der zur kleinen Eisinsel mitten im See schlittert.']], actors: [{ n: 'Gunnar', at: [6, 8], to: [3, 5], dur: 3 }, { n: 'Franz', at: [-6, 9] }, { n: 'Lasse', at: [-2, 11] }, { model: 'squirrel', at: [2, 9] }], txt: 'Rutschpartie!' },
    { k: 'talk', npc: 'Lasse', say: 'Wir brauchen Hilfe. Jemanden, der das Eis kennt wie kein anderer. Ich glaube, du weisst, wen ich meine.', txt: 'Sprich mit Lasse beim Büro', reward: 80, note: 'Knorz trägt die lila Socken! Er ist auf die Eisinsel geflüchtet.' }
  ] },
  { t: 'Kapitel 35: Die Eisinsel', day: 25, steps: [
    { k: 'talk', npc: 'Graf Frostbart', say: 'Knorz … Ich kenne ihn. Wir waren beide immer allein, jeder auf seinem Berg. Er ist nicht böse. Er ist traurig. Komm, ich mache dir einen Weg übers Eis.', txt: 'Bitte Graf Frostbart um Hilfe (er wohnt jetzt im Dorf)' },
    { k: 'scene', at: () => INSEL.clone(), dist: 22, lines: [['Erzähler', 'Frostbart hebt die Hände. Das Eis knistert, und ein Pfad aus weissem Raureif wächst bis zur Eisinsel.'], ['Graf Frostbart', 'Geh. Und sei freundlich zu ihm.']], actors: [{ n: 'Graf Frostbart', at: [16, 8] }], path: true, txt: 'Frostbart zaubert' },
    { k: 'goto', at: () => INSEL.clone(), r: 3.6, txt: 'Geh über den Raureif-Pfad zur Eisinsel' },
    { k: 'scene', at: () => INSEL.clone(), dist: 11, lines: [['Erzähler', 'Auf der Eisinsel liegt ein riesiger Berg aus Päckchen, schön in Reihen gestapelt.'], ['Erzähler', 'Mittendrin sitzt Knorz auf einem Sack und weint leise.'], ['Herr Knorz', 'Ich wollte nur einmal ein Geschenk. Aber ich habe nie eins bekommen. Kein einziges Mal.'], ['Herr Knorz', 'Da dachte ich: Wenn niemand eins hat, ist es wenigstens gerecht.'], ['Erzähler', 'Niemand sagt etwas. Der Schnee fällt leise.']], txt: 'Wer sitzt auf der Insel?' },
    { k: 'choice', title: '💬 Was sagst du zu Knorz?', q: 'Knorz schaut dich an. Was sagst du?', a: ['«Stehlen geht nicht. Aber du musst nicht allein sein.»', '«Komm mit uns. Wir feiern zusammen Weihnachten.»', '«Gib die Geschenke zurück, dann reden wir.»'], set: 'kc', txt: 'Sprich mit Knorz' },
    { k: 'scene', at: () => INSEL.clone(), dist: 11, lines: () => [['Herr Knorz', ['Nicht allein? Das sagt ihr nur so!', 'Feiern? Mit mir? Das glaube ich euch nicht!', 'Reden? Ihr wollt mich doch nur einsperren!'][S.kc || 0]], ['Erzähler', 'Knorz springt auf und schlittert davon, rund um die Insel!']], txt: 'Was macht Knorz?' },
    { k: 'hitnpc', npc: 'Herr Knorz', n: 3, txt: 'Halt Knorz mit Schneebällen auf (3 Treffer)!' },
    { k: 'scene', at: () => INSEL.clone(), dist: 12, net: true, lines: [['Erzähler', 'Da drückt Franz am Ufer eine Taste. Ein riesiges Glitzernetz fällt vom Himmel und fängt Knorz ganz sanft ein.'], ['Erzähler', 'Funke bellt triumphierend, und Gunnar legt Knorz Handschellen aus Lametta an.'], ['Lasse', 'Fall gelöst!'], ['Erzähler', 'Lasse wirft sein Notizbuch hoch in die Luft.']], actors: [{ n: 'Herr Knorz', at: [1.5, 0] }, { model: 'net', at: [1.5, 0] }, { n: 'Lasse', at: [-2.5, 2] }, { n: 'Gunnar', at: [3, 2.5] }], fireworks: true, txt: 'Die Falle!' },
    { k: 'talk', npc: 'Lasse', say: 'Gute Arbeit, Detektiv! Knorz kommt jetzt in die gemütliche Wichtelzelle, mit heissem Kakao. Aber die Geschenke liegen noch auf der Insel. Und morgen ist Heiligabend …', txt: 'Sprich mit Lasse', reward: 90, note: 'Fall gelöst: Knorz hat die Geschenke gestohlen, weil er nie selbst eins bekommen hat.' }
  ] },
  { t: 'Kapitel 36: Die Heilige Nacht', day: 26, steps: [
    { k: 'scene', at: () => SLEIGH.clone(), dist: 17, lines: [['Bürgermeister Bommel', 'Liebe Wichtel! Heute ist Heiligabend, und der Weihnachtsmann ist gelandet!'], ['Erzähler', 'Mitten im Dorf steht ein grosser roter Schlitten. Aber er ist leer.'], ['Weihnachtsmann', 'Ho ho … oh. Wo sind denn die Geschenke?'], ['Lasse', 'Auf der Eisinsel! Schnell, alle helfen mit!']], actors: [{ model: 'santa', at: [2.6, 1.5] }, { n: 'Bürgermeister Bommel', at: [-2.5, 3] }, { n: 'Lasse', at: [0, 4.5] }], txt: 'Heiligabend im Wichteldorf' },
    { k: 'haul', n: 6, time: 150, from: () => INSEL.clone(), to: () => SLEIGH.clone(), txt: 'Trag die Geschenke von der Eisinsel zum Schlitten' },
    { k: 'talk', npc: 'Herr Knorz', say: 'Ich … ich will auch helfen. Darf ich das letzte Päckchen tragen? Es tut mir leid. Wirklich.', txt: 'Sprich mit Knorz beim Schlitten' },
    { k: 'scene', at: () => SLEIGH.clone(), dist: 16, lines: [['Weihnachtsmann', 'Alles da! Aber es schneit so dicht. Ich sehe den Weg nicht!'], ['Graf Frostbart', 'Der Nordstern zeigt dir den Weg. Und unser bester Wichtel fliegt voraus.'], ['Herr Knorz', 'Ich halte die Zügel, bis du oben bist. Versprochen.']], actors: [{ model: 'santa', at: [2.6, 1.5] }, { n: 'Graf Frostbart', at: [-2.5, 3.5] }, { n: 'Herr Knorz', at: [.5, 4.6] }], txt: 'Der Weihnachtsmann braucht Hilfe' },
    { k: 'rings', n: 6, txt: 'Steig ins Wichtelmobil und flieg dem Schlitten voraus durch 6 Nordlicht-Ringe' },
    { k: 'landed', txt: 'Lande wieder auf dem Landeplatz im Dorf', at: () => new THREE.Vector3(W.PAD.x, 0, W.PAD.z) },
    { k: 'scene', at: () => SLEIGH.clone(), dist: 20, fireworks: true, lines: [['Erzähler', 'Hoch über dem Wichteldorf zieht der Schlitten seine Bahn. Der Nordstern leuchtet heller als je zuvor.'], ['Weihnachtsmann', 'Ho ho ho! Frohe Weihnachten, Wichteldorf!'], ['Bürgermeister Bommel', 'Und ein Geschenk ist noch übrig. Es ist für … Herrn Knorz.'], ['Herr Knorz', 'Für … mich? Mein allererstes Geschenk.'], ['Graf Frostbart', 'Willkommen bei uns, alter Brummbär.'], ['Alle Wichtel', 'FROHE WEIHNACHTEN!'], ['Erzähler', 'Und so endet die Geschichte vom Nordstern und den verschwundenen Geschenken. Fall abgeschlossen.']], actors: [{ n: 'Bürgermeister Bommel', at: [-3, 3] }, { n: 'Herr Knorz', at: [0, 4.6] }, { n: 'Graf Frostbart', at: [2.6, 3.4] }, { n: 'Lasse', at: [-1.5, 6] }, { n: 'Franz', at: [1.5, 6.2] }, { n: 'Gunnar', at: [4, 5.5] }, { n: 'Opa Zimt', at: [-4.2, 5.4] }, { n: 'Knut', at: [5.2, 2] }, { model: 'fox', at: [-.2, 7.4] }], txt: 'Frohe Weihnachten!' },
    { k: 'credits', txt: 'Das Ende der Geschichte' },
    { k: 'talk', npc: 'Lasse', say: 'Detektiv, du warst grossartig. Wenn im Wichteldorf wieder etwas passiert, weiss ich genau, wen ich rufe.', txt: 'Ein letztes Wort von Lasse', reward: 200, fireworks: true }
  ] }
];
Q.push(...KRIMI);
// Sprachaufnahmen und Spielstand-Umbau: Jeder alte Schritt behält seine Nummer (_o), neue Schritte sind mit add markiert
Q.forEach((ch, ci) => { let oi = 0; ch.steps.forEach(s => { if (!s.add) { s._o = oi; if (ci >= 9 && ci < 24) s._vo = 'c' + (ci + 1) + '_' + oi; oi++; } }); });
function W_CAVE() { return new THREE.Vector3(REG.cave.x, 0, REG.cave.z); }
function roofSpot(x, z) { let best = null, bd = 1e9; for (const c of colliders) { if (!c.roof || c.top > 40) continue; const d = Math.hypot(c.x - x, c.z - z); if (d < bd) { bd = d; best = c; } } return best ? [best.x, best.z, 'roof'] : [x, z, 0]; }

// ================= Geschichte: Figuren, Orte und neue Aufgaben-Arten =================
const VO_HAVE = new Set(['intro', 'c10_0_0', 'c10_0_1', 'c10_0_2', 'c10_0_3', 'c10_1', 'c10_3', 'c11_0', 'c11_2', 'c12_0', 'c12_1', 'c12_2', 'c13_0', 'c14_0', 'c15_0', 'c15_2', 'c16_0_0', 'c16_0_1', 'c16_0_2', 'c16_1', 'c17_0', 'c19_0', 'c20_0', 'c21_1_0', 'c21_1_1', 'c21_1_2', 'c22_0_0', 'c22_0_1', 'c22_0_2', 'c22_1', 'c23_0', 'c23_2', 'c24_1_0', 'c24_1_1', 'c24_1_2', 'c24_1_3', 'c24_2']);
function glowRing(r = .55, col = 0xffd27a) { const m = new THREE.Mesh(new THREE.RingGeometry(r, r + .12, 28), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: .8, side: THREE.DoubleSide, depthWrite: false })); m.rotation.x = -Math.PI / 2; m.position.y = -.42; return m; }
function squirrelMesh() { const g = new THREE.Group(), fur = new THREE.MeshStandardMaterial({ color: 0xa8582a, roughness: 1 }), belly = new THREE.MeshStandardMaterial({ color: 0xf0dcc0, roughness: 1 }), dark = new THREE.MeshStandardMaterial({ color: 0x111111, roughness: .3 });
  const b = new THREE.Mesh(new THREE.SphereGeometry(.17, 14, 10), fur); b.scale.set(1, 1.25, .95); b.position.y = .2; g.add(b); const be = new THREE.Mesh(new THREE.SphereGeometry(.12, 12, 8), belly); be.scale.set(1, 1.3, .6); be.position.set(0, .2, .1); g.add(be);
  const h = new THREE.Mesh(new THREE.SphereGeometry(.12, 14, 10), fur); h.position.set(0, .43, .05); g.add(h);
  for (const s of [-1, 1]) { const e = new THREE.Mesh(new THREE.ConeGeometry(.04, .1, 6), fur); e.position.set(s * .06, .56, .03); g.add(e); const ey = new THREE.Mesh(new THREE.SphereGeometry(.022, 8, 6), dark); ey.position.set(s * .05, .46, .15); g.add(ey); }
  const nose = new THREE.Mesh(new THREE.SphereGeometry(.018, 6, 5), dark); nose.position.set(0, .42, .17); g.add(nose);
  const tail = new THREE.Mesh(new THREE.TorusGeometry(.17, .085, 8, 16, Math.PI * 1.4), fur); tail.position.set(0, .3, -.2); tail.rotation.y = Math.PI / 2; tail.rotation.z = -.4; g.add(tail);
  const nut = new THREE.Mesh(new THREE.SphereGeometry(.045, 8, 6), new THREE.MeshStandardMaterial({ color: 0x7a5228 })); nut.position.set(0, .3, .17); g.add(nut);
  g.traverse(o => { if (o.isMesh) o.castShadow = true; }); g.scale.setScalar(1.3); return g; }
function darken(m, col = 0x161b28) { const mat = new THREE.MeshStandardMaterial({ color: col, roughness: 1, metalness: 0 }); m.traverse(o => { if (o.isMesh) { o.material = mat; o.castShadow = true; } }); return m; }
function shadowMesh() { const m = MD.makeWichtel({ coat: 'coatBlue', hat: 0x333333, beard: true }); darken(m); const sack = new THREE.Mesh(new THREE.SphereGeometry(.42, 14, 10), new THREE.MeshStandardMaterial({ color: 0x3a2c1e, roughness: 1 })); sack.scale.set(1, 1.2, .8); sack.position.set(0, 1.25, -.42); m.add(sack); m.scale.multiplyScalar(1.35); return m; }
function sledMesh() { const g = new THREE.Group(), s = MD.makeWichtelmobil(); s.traverse(o => { if (o.isMesh && o.material && o.material.userData && o.material.userData.body) { o.material = o.material.clone(); o.material.color.set(0x2a2a34); } }); s.scale.multiplyScalar(1.45); g.add(s); const f = shadowMesh(); f.scale.multiplyScalar(.8); f.position.set(-.5, .55, 0); f.rotation.y = Math.PI / 2; g.add(f); g.userData.fwdX = true; return g; }
function santaMesh() { const m = MD.makeWichtel({ coat: 'coatRed', hat: 0xc4161c, beard: true }); m.scale.multiplyScalar(1.45); return m; }
function netMesh() { const m = new THREE.Mesh(new THREE.IcosahedronGeometry(1.3, 1), new THREE.MeshStandardMaterial({ color: 0xfff0b0, emissive: 0xffd27a, emissiveIntensity: 1.6, wireframe: true })); m.scale.y = .8; m.userData.net = true; return m; }
function foxMesh(sc = .38) { if (!CH.ready) { const h = hareMesh(); h.traverse(o => { if (o.isMesh && o.material.color && o.material.color.getHex() === 0xece6dc) { o.material = o.material.clone(); o.material.color.set(0xd2702a); } }); return h; } const m = CH.makeAnimal('fox'); m.scale.setScalar(sc); m.userData.fox = true; return m; }
function lookOf(name) { const d = NPCS.find(x => x.n === name); return d ? { coat: d.coat, hat: d.hat, beard: d.beard, female: d.female } : {}; }
function actorMesh(a) { if (a.n) return MD.makeWichtel(lookOf(a.n)); if (a.look) return MD.makeWichtel(a.look);
  return ({ fox: () => foxMesh(), squirrel: squirrelMesh, shadow: shadowMesh, sled: sledMesh, santa: santaMesh, net: netMesh, snowman: () => MD.makeSnowman(1), knorz: () => MD.makeWichtel(lookOf('Herr Knorz')), smallshadow: () => darken(MD.makeWichtel(lookOf('Knut'))) }[a.model] || shadowMesh)(); }
function storyMesh(kind) { const g = new THREE.Group(); let spin = true;
  if (kind === 'boot') { spin = false; const mat = new THREE.MeshBasicMaterial({ color: 0x2a3448, transparent: true, opacity: .75, depthWrite: false }); for (const s of [-1, 1]) { const f = new THREE.Mesh(new THREE.CircleGeometry(.32, 16), mat); f.scale.set(.6, 1.5, 1); f.rotation.x = -Math.PI / 2; f.position.set(s * .32, -.44, s * .3); g.add(f); } g.add(glowRing(.9)); }
  else if (kind === 'crumb') { const mat = new THREE.MeshStandardMaterial({ color: 0x9a5a2a, roughness: 1 }); for (let i = 0; i < 7; i++) { const c = new THREE.Mesh(new THREE.DodecahedronGeometry(.06 + (i % 3) * .02, 0), mat); c.position.set(Math.sin(i * 2.4) * .3, -.4, Math.cos(i * 2.4) * .3); g.add(c); } g.add(glowRing(.6)); spin = false; }
  else if (kind === 'paper') { const p = new THREE.Mesh(MD.roundBox(.5, .03, .36, .01), new THREE.MeshStandardMaterial({ color: 0xf2e6c8, roughness: .9 })); p.rotation.z = .2; g.add(p); g.add(glowRing()); }
  else if (kind === 'thread') { const t = new THREE.Mesh(new THREE.TorusKnotGeometry(.14, .025, 48, 6), new THREE.MeshStandardMaterial({ color: 0x9a4ad8, roughness: .8 })); g.add(t); g.add(glowRing()); }
  else if (kind === 'hat') { const mat = new THREE.MeshStandardMaterial({ color: 0x5a5a62, roughness: .9 }); const c = new THREE.Mesh(new THREE.CylinderGeometry(.22, .24, .4, 16), mat); g.add(c); const b = new THREE.Mesh(new THREE.CylinderGeometry(.38, .38, .04, 18), mat); b.position.y = -.19; g.add(b); g.add(glowRing()); }
  else if (kind === 'photo') { const c = document.createElement('canvas'); c.width = 128; c.height = 96; const x = c.getContext('2d'); x.fillStyle = '#e8eef6'; x.fillRect(0, 0, 128, 96); x.fillStyle = '#8a93a6'; x.fillRect(18, 40, 50, 38); x.fillStyle = '#4a4a55'; x.beginPath(); x.moveTo(12, 42); x.lineTo(43, 16); x.lineTo(74, 42); x.fill(); x.fillStyle = '#222'; x.fillRect(86, 34, 14, 44); x.fillRect(82, 30, 22, 6); x.fillRect(86, 18, 14, 12); x.strokeStyle = '#c4161c'; x.lineWidth = 5; x.beginPath(); x.moveTo(78, 20); x.lineTo(110, 80); x.moveTo(110, 20); x.lineTo(78, 80); x.stroke(); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const p = new THREE.Mesh(new THREE.PlaneGeometry(.7, .52), new THREE.MeshStandardMaterial({ map: t, side: THREE.DoubleSide, roughness: .7 })); g.add(p); g.add(glowRing()); }
  else if (kind === 'squirrel') { const s = squirrelMesh(); s.position.y = -.45; g.add(s); g.add(glowRing(.5, 0xffb060)); spin = false; g.userData.face = true; }
  else return clueMesh();
  g.userData.spin = spin; return g; }
function footMesh(ry) { const g = new THREE.Group(), mat = new THREE.MeshBasicMaterial({ color: 0x31405a, transparent: true, opacity: .7, depthWrite: false }); for (const s of [-1, 1]) { const f = new THREE.Mesh(new THREE.CircleGeometry(.2, 12), mat); f.scale.set(.6, 1.5, 1); f.rotation.x = -Math.PI / 2; f.position.set(s * .2, .05, s * .25); g.add(f); } g.rotation.y = ry; return g; }

// ---------- Neue Orte im Dorf ----------
function signTex(txt, bg = '#3a2414', fg = '#ffe2a0') { const c = document.createElement('canvas'); c.width = 512; c.height = 128; const x = c.getContext('2d'); x.fillStyle = bg; x.fillRect(0, 0, 512, 128); x.strokeStyle = fg; x.lineWidth = 6; x.strokeRect(8, 8, 496, 112); x.fillStyle = fg; x.font = 'bold 54px Georgia, serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(txt, 256, 68); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; }
function hutMesh(o) {
  const g = new THREE.Group(), pitch = .55, wall = new THREE.MeshStandardMaterial({ map: MD.T.wood, color: o.col || 0xffffff, roughness: .85 });
  const body = new THREE.Mesh(MD.roundBox(o.w, o.h, o.d, .08), wall); body.position.y = o.h / 2; g.add(body);
  const rw = o.w / 2 + .45, rl = o.d + .9, rise = Math.tan(pitch) * rw, roofMat = new THREE.MeshStandardMaterial({ color: o.roof || 0x7a2a22, roughness: .8 }), snowMat = new THREE.MeshStandardMaterial({ color: 0xf4f8ff, roughness: .95 });
  for (const s of [-1, 1]) { const len = rw / Math.cos(pitch) + .15; const r = new THREE.Mesh(new THREE.BoxGeometry(len, .16, rl), roofMat); r.position.set(s * rw / 2, o.h + rise / 2, 0); r.rotation.z = -s * pitch; g.add(r); const sn = new THREE.Mesh(new THREE.BoxGeometry(len - .1, .1, rl - .12), snowMat); sn.position.set(s * rw / 2 - s * Math.sin(pitch) * .12, o.h + rise / 2 + Math.cos(pitch) * .12, 0); sn.rotation.z = r.rotation.z; g.add(sn); }
  const tri = new THREE.Shape(); tri.moveTo(-o.w / 2, 0); tri.lineTo(o.w / 2, 0); tri.lineTo(0, Math.tan(pitch) * o.w / 2); tri.closePath();
  for (const s of [-1, 1]) { const m = new THREE.Mesh(new THREE.ShapeGeometry(tri), wall); m.position.set(0, o.h, s * (o.d / 2 + .01)); if (s < 0) m.rotation.y = Math.PI; g.add(m); }
  const door = new THREE.Mesh(MD.roundBox(1.1, 1.95, .12, .04), new THREE.MeshStandardMaterial({ color: o.door || 0x5a3420, roughness: .7 })); door.position.set(0, .98, o.d / 2 + .04); g.add(door);
  const knob = new THREE.Mesh(new THREE.SphereGeometry(.05, 8, 6), new THREE.MeshStandardMaterial({ color: 0xd8a62a, metalness: .8, roughness: .3 })); knob.position.set(.38, .95, o.d / 2 + .12); g.add(knob);
  const win = new THREE.MeshStandardMaterial({ color: 0x3a2a1a, emissive: 0xffb060, emissiveIntensity: o.dark ? .08 : 1.1 });
  for (const s of [-1, 1]) { const w = new THREE.Mesh(new THREE.PlaneGeometry(.85, .75), win); w.position.set(s * (o.w / 2 - .95), o.h * .55, o.d / 2 + .02); g.add(w); const fr = new THREE.Mesh(new THREE.BoxGeometry(.97, .08, .06), new THREE.MeshStandardMaterial({ color: 0xf2efe6 })); fr.position.set(w.position.x, w.position.y - .4, o.d / 2 + .05); g.add(fr); }
  if (o.sign) { const sg = new THREE.Mesh(new THREE.PlaneGeometry(Math.min(o.w - .4, 3.2), .62), new THREE.MeshStandardMaterial({ map: signTex(o.sign), roughness: .8 })); sg.position.set(0, Math.min(o.h - .3, 2.55), o.d / 2 + .05); g.add(sg); }
  g.traverse(m => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; } });
  return g;
}
const STP = { gifts: null, giftCol: null, path: null, sleigh: null, sleighGifts: null };
function placeProp(m, p, w, d, h) { const ry = Math.atan2(-p.x, -p.z); m.position.set(p.x, W.H(p.x, p.z) - .05, p.z); m.rotation.y = ry; village.add(m); colliders.push({ x: p.x, z: p.z, hw: w / 2, hd: d / 2, ry, top: m.position.y + h }); }
function buildStoryProps() {
  placeProp(hutMesh({ w: 7.5, d: 5.5, h: 4.2, roof: 0x8a1a1a, sign: 'Geschenke-Speicher', door: 0x2a5a3a }), SPEICHER, 7.5, 5.5, 4.2);
  placeProp(hutMesh({ w: 5.4, d: 4.2, h: 3.3, col: 0xd8e4ff, roof: 0x1f3a6a, sign: 'Detektivbüro', door: 0x1f3a6a }), BURO, 5.4, 4.2, 3.3);
  placeProp(hutMesh({ w: 5, d: 4, h: 3, col: 0x8a8a90, roof: 0x34343c, sign: 'KNORZ', door: 0x2a2a2a, dark: true }), KNORZ, 5, 4, 3);
  { const p = KNORZ, ry = Math.atan2(-p.x, -p.z), fm = new THREE.MeshStandardMaterial({ map: MD.T.wood, color: 0x8a8070, roughness: .9 }); for (let i = -6; i <= 6; i++) { if (Math.abs(i) < 2) continue; const x = p.x + Math.sin(ry) * 6.5 + Math.cos(ry) * i * .8, z = p.z + Math.cos(ry) * 6.5 - Math.sin(ry) * i * .8; const post = new THREE.Mesh(new THREE.BoxGeometry(.12, 1, .12), fm); post.position.set(x, W.H(x, z) + .5, z); post.castShadow = true; village.add(post); } }
  // Eisbrücke über die Schneise zur Höhle
  { const g = new THREE.Group(), ice = new THREE.MeshStandardMaterial({ color: 0xbfe6ff, emissive: 0x2a6aaa, emissiveIntensity: .35, roughness: .12, metalness: .1, transparent: true, opacity: .9 }); const R = 6.5, N = 12; for (let i = 0; i < N; i++) { const a0 = Math.PI * (.12 + .76 * i / N), a1 = Math.PI * (.12 + .76 * (i + 1) / N), am = (a0 + a1) / 2; const seg = new THREE.Mesh(new THREE.BoxGeometry(R * (a1 - a0) + .08, .35, 2.4), ice); seg.position.set(Math.cos(am) * R, Math.sin(am) * R - 1.6, 0); seg.rotation.z = am - Math.PI / 2; g.add(seg); for (const s of [-1, 1]) { const rl = new THREE.Mesh(new THREE.BoxGeometry(R * (a1 - a0) + .08, .5, .12), ice); rl.position.set(seg.position.x, seg.position.y + .4, s * 1.15); rl.rotation.z = seg.rotation.z; g.add(rl); } } for (const s of [-1, 1]) { const f = new THREE.Mesh(new THREE.CylinderGeometry(1, 1.4, 2.2, 7), ice); f.position.set(s * R * .93, -.6, 0); g.add(f); circles.push({ x: BRUECKE.x + s * R * .93, z: BRUECKE.z, r: 1.3 }); } g.position.set(BRUECKE.x, W.H(BRUECKE.x, BRUECKE.z), BRUECKE.z); g.traverse(m => { if (m.isMesh) m.castShadow = true; }); village.add(g);
    const sm = new THREE.MeshStandardMaterial({ color: 0xf6f9ff, roughness: .95 }); const hx = BRUECKE.x + 3.6, hz = BRUECKE.z + 5.2; for (const [ox, oz, r] of [[0, 0, 1.3], [1.2, .4, 1], [-1, .3, .9]]) { const b = new THREE.Mesh(new THREE.SphereGeometry(r, 16, 10), sm); b.scale.y = .7; b.position.set(hx + ox, W.H(hx, hz) + .2, hz + oz); b.receiveShadow = b.castShadow = true; village.add(b); } circles.push({ x: hx, z: hz, r: 1.6 }); }
  // Eisskulptur von Herrn Kroll
  { const ice = new THREE.MeshStandardMaterial({ color: 0xcfeeff, emissive: 0x3a8acc, emissiveIntensity: .3, roughness: .08, metalness: .15, transparent: true, opacity: .88 }); const r = MD.makeReindeer(); r.traverse(o => { if (o.isMesh) o.material = ice; }); r.scale.setScalar(1.5); const ped = new THREE.Mesh(MD.roundBox(2.4, .6, 1.4, .1), ice); const g = new THREE.Group(); ped.position.y = .3; r.position.y = .6; g.add(ped, r); g.position.set(SKULPT.x, W.H(SKULPT.x, SKULPT.z), SKULPT.z); g.rotation.y = .6; village.add(g); circles.push({ x: SKULPT.x, z: SKULPT.z, r: 1.4 }); }
  // Schneemann mit lila Socken an der Wäscheleine (Weihnachtsmarkt)
  { const sx = 74, sz = 37, sm = MD.makeSnowman(.9); sm.position.set(sx, W.H(sx, sz), sz); sm.rotation.y = 2.4; village.add(sm); circles.push({ x: sx, z: sz, r: .8 }); const pm = new THREE.MeshStandardMaterial({ map: MD.T.wood, color: 0x8a6a4a }); const ends = [[sx + 1, sz - 1.2], [sx + 3.4, sz + .6]]; for (const [x, z] of ends) { const p = new THREE.Mesh(new THREE.CylinderGeometry(.05, .05, 1.9, 6), pm); p.position.set(x, W.H(x, z) + .95, z); village.add(p); } const a = ends[0], b = ends[1]; const L = Math.hypot(b[0] - a[0], b[1] - a[1]); const line = new THREE.Mesh(new THREE.CylinderGeometry(.01, .01, L, 4), new THREE.MeshBasicMaterial({ color: 0xdddddd })); line.rotation.z = Math.PI / 2; line.rotation.y = -Math.atan2(b[1] - a[1], b[0] - a[0]); line.position.set((a[0] + b[0]) / 2, W.H(sx, sz) + 1.8, (a[1] + b[1]) / 2); village.add(line); const sockM = new THREE.MeshStandardMaterial({ color: 0x8a3ad8, roughness: .9 }); for (const t of [.35, .55]) { const s = new THREE.Group(), leg = new THREE.Mesh(new THREE.BoxGeometry(.14, .4, .06), sockM), foot = new THREE.Mesh(new THREE.BoxGeometry(.24, .12, .06), sockM); foot.position.set(.05, -.2, 0); s.add(leg, foot); for (let k = 0; k < 2; k++) { const fl = new THREE.Mesh(new THREE.CircleGeometry(.03, 6), new THREE.MeshBasicMaterial({ color: 0xffffff })); fl.position.set(0, .05 - k * .14, .035); s.add(fl); } s.position.set(a[0] + (b[0] - a[0]) * t, W.H(sx, sz) + 1.58, a[1] + (b[1] - a[1]) * t); s.rotation.y = line.rotation.y; village.add(s); } }
  // Eisinsel mitten im See mit dem Geschenkeberg
  { const isl = new THREE.Mesh(new THREE.CylinderGeometry(3.4, 3.8, .3, 28), new THREE.MeshStandardMaterial({ color: 0xf2f7ff, roughness: .95 })); isl.position.set(INSEL.x, W.H(INSEL.x, INSEL.z) - .1, INSEL.z); isl.receiveShadow = true; village.add(isl); STP.island = isl;
    const gp = new THREE.Group(), cols = [0xc4161c, 0x2f8a4e, 0x2a6ad8, 0xd8a62a, 0x8a3ad8, 0xffffff]; let i = 0; for (let ly = 0; ly < 3; ly++) for (let k = 0; k < 9 - ly * 3; k++) { const gm = MD.makeGift(cols[i++ % cols.length]); const a = k / (9 - ly * 3) * 6.28 + ly; gm.position.set(Math.cos(a) * (1.1 - ly * .35), ly * .42, Math.sin(a) * (1.1 - ly * .35)); gm.rotation.y = a; gp.add(gm); } const sack = new THREE.Mesh(new THREE.SphereGeometry(.5, 14, 10), new THREE.MeshStandardMaterial({ color: 0x8a6a3e, roughness: 1 })); sack.scale.set(1.2, .8, 1); sack.position.set(1.9, .2, .4); gp.add(sack); gp.position.set(INSEL.x - .6, W.H(INSEL.x, INSEL.z) + .1, INSEL.z - .8); gp.visible = false; village.add(gp); STP.gifts = gp; STP.giftCol = { x: INSEL.x - .6, z: INSEL.z - .8, r: 0 }; circles.push(STP.giftCol);
    const pth = new THREE.Mesh(new THREE.PlaneGeometry(2.2, W.LAKE.r - 2.6), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, transparent: true, opacity: .85 })); pth.rotation.x = -Math.PI / 2; const ang = Math.atan2(SLEIGH.x - INSEL.x, SLEIGH.z - INSEL.z); pth.rotation.z = ang; const mid = (W.LAKE.r + 2.6) / 2; pth.position.set(INSEL.x + Math.sin(ang) * mid, W.H(INSEL.x, INSEL.z) + .03, INSEL.z + Math.cos(ang) * mid); pth.visible = false; village.add(pth); STP.path = pth; }
  // Schlitten des Weihnachtsmanns (nur an Heiligabend)
  { const g = new THREE.Group(), s = MD.makeWichtelmobil(); s.scale.multiplyScalar(2.1); s.rotation.y = -Math.PI / 2; g.add(s); for (const x of [-1, 1]) { const r = MD.makeReindeer(); r.position.set(x * 1.1, 0, 4.8); r.rotation.y = -Math.PI / 2; g.add(r); const r2 = MD.makeReindeer(); r2.position.set(x * 1.1, 0, 6.8); r2.rotation.y = -Math.PI / 2; g.add(r2); } const sg = new THREE.Group(); g.add(sg); STP.sleighGifts = sg; g.position.set(SLEIGH.x, W.H(SLEIGH.x, SLEIGH.z), SLEIGH.z); g.rotation.y = Math.atan2(-SLEIGH.x, -SLEIGH.z); g.visible = false; village.add(g); STP.sleigh = g; STP.sleighCol = { x: SLEIGH.x, z: SLEIGH.z, r: 0 }; circles.push(STP.sleighCol); }
}
function sleighGifts(n) { const sg = STP.sleighGifts; if (!sg) return; while (sg.children.length > n) sg.remove(sg.children[sg.children.length - 1]); const cols = [0xc4161c, 0x2f8a4e, 0x2a6ad8, 0xd8a62a, 0x8a3ad8, 0xffffff]; while (sg.children.length < n) { const i = sg.children.length, gm = MD.makeGift(cols[i % 6]); gm.scale.setScalar(1.3); gm.position.set(((i % 3) - 1) * .7, 1.9 + Math.floor(i / 3) * .6, -.9 + (i % 2) * .3); sg.add(gm); } }
// Wer steht wo? (hängt vom Kapitel ab)
function setStay(name, xz) { const n = npcBy(name); if (!n) return; if (!xz) { n.d.stay = [9999, 9999]; n.m.position.set(9999, 0, 9999); return; } n.d.stay = xz; n.m.position.set(xz[0], W.H(xz[0], xz[1]), xz[1]); }
function placeStory() {
  const q = qState(), c = q.ch, st = q.st;
  setStay('Graf Frostbart', c >= 23 ? FROSTHOME : [108, -138]);
  const kIsl = [INSEL.x + 2.4, INSEL.z + 1.2], kSl = [SLEIGH.x + 1, SLEIGH.z + 4.2];
  setStay('Herr Knorz', c < K0 + 9 || (c === K0 + 9 && st < 3) ? front(KNORZ, 5) : c === K0 + 9 ? null : c === K0 + 10 ? kIsl : c === K0 + 11 ? kSl : [FROSTHOME[0] + 2.2, FROSTHOME[1] + 1]);
  const giftsOn = (c === K0 + 10 && st >= 3) || (c === K0 + 11 && st <= 1);
  if (STP.gifts) { STP.gifts.visible = giftsOn; STP.giftCol.r = giftsOn ? 1.5 : 0; }
  if (STP.island) STP.island.visible = c >= K0 + 9;
  if (STP.path) STP.path.visible = c > K0 + 10 || (c === K0 + 10 && st >= 2);
  const sl = c === K0 + 11; if (STP.sleigh) { STP.sleigh.visible = sl; STP.sleighCol.r = sl ? 2.4 : 0; sleighGifts(sl ? (st >= 2 ? 6 : st === 1 ? q.n : 0) : 0); }
}
// Funke und Nuss begleiten dich während des Krimis
const TEAM = { fox: null, nuss: null, t: 0 };
function teamActive() { const c = qState().ch; return S.team && S.team.funke && c >= K0 + 1 && c <= K0 + 11 && P.scene === village && !IN; }
function updateTeam(dt) {
  const on = teamActive() && (P.mode === 'walk' || P.mode === 'ui') && !SCN.on;
  if (!on) { if (TEAM.fox) TEAM.fox.visible = false; if (TEAM.nuss) TEAM.nuss.visible = false; return; }
  if (!TEAM.fox || (!TEAM.fox.userData.fox && CH.ready)) { if (TEAM.fox) village.remove(TEAM.fox); TEAM.fox = foxMesh(); TEAM.fox.position.copy(P.pos); village.add(TEAM.fox); }
  if (S.team.nuss && !TEAM.nuss) { TEAM.nuss = squirrelMesh(); TEAM.nuss.scale.setScalar(1.1); TEAM.nuss.position.copy(P.pos); village.add(TEAM.nuss); }
  const ry = player.rotation.y, follow = (m, side, back, sp) => { m.visible = true; const tx = P.pos.x - Math.sin(ry) * back + Math.cos(ry) * side, tz = P.pos.z - Math.cos(ry) * back - Math.sin(ry) * side; const dx = tx - m.position.x, dz = tz - m.position.z, d = Math.hypot(dx, dz); if (d > 25) m.position.set(tx, 0, tz); else if (d > .4) { const v = Math.min(d, dt * Math.min(sp, 2 + d * 2.2)); m.position.x += dx / d * v; m.position.z += dz / d * v; const a = Math.atan2(dx, dz); m.rotation.y = m.userData.fox ? a - Math.PI / 2 : a; } m.position.y = W.H(m.position.x, m.position.z); return d; };
  follow(TEAM.fox, 1.4, 1.6, 12);
  if (TEAM.nuss) { TEAM.t += dt; const d = follow(TEAM.nuss, -1.3, 1.3, 11); TEAM.nuss.position.y += d > .5 ? Math.abs(Math.sin(TEAM.t * 12)) * .25 : 0; }
}
// Notizbuch des Falls
function addNote(t) { if (!t) return; S.notes = S.notes || []; if (!S.notes.includes(t)) { S.notes.push(t); toast('📓 Notiert: ' + (t.length > 60 ? t.slice(0, 58) + '…' : t), 3200); } }
function notesHtml() { const n = S.notes || []; return n.length ? '<ul class="bk-list">' + n.map((t, i) => `<li>🔎 <b>${i + 1}.</b> ${t}</li>`).join('') + '</ul>' : '<p>Noch keine Notizen.</p>'; }
function choicePanel(s) {
  panel(`<h2>${s.title || '💬 Was sagst du?'}</h2><p class="say">${s.q}</p><div class="rlist">${s.a.map((a, i) => `<button class="btn" data-a="${i}">${a}</button>`).join('')}</div>`);
  $('#panel').addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (!b) return; S[s.set || 'choice'] = +b.dataset.a; closePanel(); stepDone(); });
}
function creditsPanel() {
  const ppl = [['Lasse', 'Chef der Detektive'], ['Funke', 'die Nase'], ['Nuss', 'der Kletterer'], ['Franz', 'der Computer-Wichtel'], ['Graf Frostbart', 'nicht mehr allein'], ['Herr Knorz', 'mit den lila Socken'], ['Bürgermeister Bommel', 'Wichteldorf'], ['und du', S.name || 'Wichtel']];
  panel(`<h2>🌟 Ende</h2><p class="say">Teil 1: Neu im Wichteldorf · Teil 2: Der Fall des verschwundenen Nordsterns · Teil 3: Der Fall der verschwundenen Geschenke</p><ul class="bk-list">${ppl.map(([a, b]) => `<li><b>${a}</b> <span style="float:right;opacity:.8">${b}</span></li>`).join('')}</ul><p style="font-size:.85rem">Danke fürs Spielen! Das Dorf, die Tagesaufgaben, die Städte und alle Spiele warten weiter auf dich.</p><button class="btn" id="crOk">Weiter</button>`);
  $('#crOk').onclick = () => { closePanel(); stepDone(); };
}
// Zwischenszene: Figuren auftreten lassen
function sceneActors(s, at) {
  const list = []; if (!s.actors) return list;
  for (const a of s.actors) { const m = actorMesh(a); const x0 = at.x + a.at[0], z0 = at.z + a.at[1]; m.position.set(x0, W.H(x0, z0), z0); village.add(m); if (a.n) { const n = npcBy(a.n); if (n) n.scnHide = true; } if (m.userData.net) m.position.y += 7; list.push({ a, m, x0, z0 }); }
  return list;
}
function updateActors(dt) {
  if (!SCN.actors) return; SCN.tt = (SCN.tt || 0) + dt; const at = SCN.at;
  for (const A of SCN.actors) { const { a, m } = A; let sp = 0;
    if (m.userData.net) { const gy = W.H(m.position.x, m.position.z) + .8; m.position.y = Math.max(gy, m.position.y - dt * 6); m.rotation.y += dt; continue; }
    if (a.to) { const t0 = a.t0 || 0, dur = a.dur || 3, u = Math.min(1, Math.max(0, (SCN.tt - t0) / dur)), x = A.x0 + (at.x + a.to[0] - A.x0) * u, z = A.z0 + (at.z + a.to[1] - A.z0) * u; const dx = x - m.position.x, dz = z - m.position.z, d = Math.hypot(dx, dz); if (d > 1e-4) { sp = d / dt; const ang = Math.atan2(dx, dz); m.rotation.y = m.userData.fox ? ang - Math.PI / 2 : ang; } m.position.set(x, W.H(x, z), z); }
    if (sp < .05) { const fx = (at.x + camera.position.x) / 2, fz = (at.z + camera.position.z) / 2, ang = Math.atan2(fx - m.position.x, fz - m.position.z); const tgt = m.userData.fox ? ang - Math.PI / 2 : ang; m.rotation.y += Math.atan2(Math.sin(tgt - m.rotation.y), Math.cos(tgt - m.rotation.y)) * Math.min(1, dt * 3); }
    if (m.userData.rig || m.userData.t !== undefined) { if (!m.userData.fox) MD.animateWichtel(m, dt, Math.min(sp, 9), sp < .05 ? { talk: true } : {}); }
  }
}
function endActors() { if (!SCN.actors) return; for (const A of SCN.actors) { village.remove(A.m); try { CH.forget(A.m); } catch (e) { } } SCN.actors = null; npcs.forEach(n => n.scnHide = false); }

// Neue Aufgaben-Arten: buddy (Tier finden und mitnehmen), wait (still verstecken), chase (verfolgen), haul (tragen), talks (mehrere befragen)
function markerAt(p, col = 0xffd27a, r = 1.4, h = 6) { const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, 24, 1, true), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: .25, side: THREE.DoubleSide, depthWrite: false })); m.position.set(p.x, W.H(p.x, p.z) + h / 2, p.z); qGroup.add(m); QS.objs.push(m); return m; }
function setupStep2(s) {
  const q = qState();
  if (QS.bud && s.k !== 'buddy') { village.remove(QS.bud); QS.bud = null; }
  if (QS.act) { village.remove(QS.act); QS.act = null; }
  if (s.k === 'buddy') { if (QS.bud) village.remove(QS.bud); QS.bud = s.who === 'fox' ? foxMesh() : squirrelMesh(); const p = q.n ? P.pos : new THREE.Vector3(s.from[0], 0, s.from[1]); QS.bud.position.set(p.x + (q.n ? 2 : 0), W.H(p.x, p.z), p.z); village.add(QS.bud); if (q.n) markerAt(s.to()); }
  if (s.k === 'wait') { QS.timer = 0; QS.hint = 0; markerAt(s.at(), 0x9fd8ff, s.r || 2.5, 3); }
  if (s.k === 'chase') { const p0 = s.path[0]; QS.act = s.who === 'sled' ? sledMesh() : actorMesh({ model: s.who }); QS.act.position.set(p0[0], W.H(p0[0], p0[1]), p0[1]); village.add(QS.act); QS.ci = 0; QS.go = false; QS.lostT = 0; }
  if (s.k === 'haul') { QS.timer = s.time; QS.has = false; QS.hf = markerAt(s.from(), 0xffd27a, 2.2, 5); QS.ht = markerAt(s.to(), 0x9fffd8, 2.8, 6); QS.ht.visible = false; }
}
function updateQuest2(s, q, dt) {
  if (s.k === 'buddy' && QS.bud) { const b = QS.bud, d = b.position.distanceTo(P.pos);
    if (!q.n) { if (d < 3.2) { q.n = 1; toast(s.found || 'Gefunden!', 4000); sfx('star'); save(); markerAt(s.to()); } b.position.y = W.H(b.position.x, b.position.z); return false; }
    const to = P.pos.clone().sub(b.position); to.y = 0; const l = to.length(); if (l > 2.4) { to.normalize(); b.position.addScaledVector(to, Math.min(l - 2.4, dt * (l > 8 ? 10 : 6))); const a = Math.atan2(to.x, to.z); b.rotation.y = b.userData.fox ? a - Math.PI / 2 : a; } if (l > 40) b.position.copy(P.pos).add(new THREE.Vector3(2, 0, 0)); b.position.y = W.H(b.position.x, b.position.z);
    const tp = s.to(); if (Math.hypot(tp.x - b.position.x, tp.z - b.position.z) < 5 && Math.hypot(tp.x - P.pos.x, tp.z - P.pos.z) < 6) { village.remove(b); QS.bud = null; stepDone(); return true; } }
  if (s.k === 'wait') { const a = s.at(); if (Math.hypot(a.x - P.pos.x, a.z - P.pos.z) < (s.r || 2.5)) { if (P.speed > 1.2) { if (QS.timer > 1 && T - QS.hint > 2) { QS.hint = T; toast('Pssst! Nicht bewegen, sonst sieht man dich!'); } QS.timer = 0; } else QS.timer += dt; renderQuestTimer2(Math.max(0, s.time - QS.timer)); if (QS.timer >= s.time) { if (s.night) { dayT = .76; toast('🌙 Mitternacht …', 2500); } stepDone(); return true; } } else if (QS.timer) { QS.timer = 0; renderQuestTimer2(s.time); } }
  if (s.k === 'chase' && QS.act) { const m = QS.act, pth = s.path, dP = Math.hypot(m.position.x - P.pos.x, m.position.z - P.pos.z);
    if (!QS.go) { if (dP < 16) { QS.go = true; sfx('bell'); toast(s.who === 'sled' ? '🛷 Da ist er! Hinterher!' : '🏃 Knorz rennt los! Hinterher!', 2500); } else return false; }
    const nx = pth[QS.ci + 1]; const dx = nx[0] - m.position.x, dz = nx[1] - m.position.z, dl = Math.hypot(dx, dz);
    const sp = s.speed * (dP < 5 ? 1.35 : dP > 22 ? .7 : 1), st = Math.min(dl, sp * dt);
    if (dl > 1e-3) { m.position.x += dx / dl * st; m.position.z += dz / dl * st; m.rotation.y = m.userData.fwdX ? Math.atan2(-dz, dx) : Math.atan2(dx, dz); }
    m.position.y = W.H(m.position.x, m.position.z); if (!m.userData.fwdX) MD.animateWichtel(m, dt, sp, {}); else if (Math.random() < dt * 25) FX.emit(m.position.clone().setY(m.position.y + .3), 2, { speed: 2, life: .6, size: .5, grav: 1, up: .5 });
    if (dl < .6) { QS.ci++; if (QS.ci >= pth.length - 1) { village.remove(m); QS.act = null; toast(s.who === 'sled' ? '🌨️ Der Schlitten verschwindet im Schneegestöber …' : '🧊 Knorz schlittert aufs Eis …', 3000); stepDone(); return true; } }
    if (dP > 34) { QS.lostT += dt; if (QS.lostT > 1.2) { toast('😮 Zu weit weg! Er wartet am Anfang … nochmal!', 3000); const p0 = pth[0]; m.position.set(p0[0], W.H(p0[0], p0[1]), p0[1]); QS.ci = 0; QS.go = false; QS.lostT = 0; } } else QS.lostT = 0; }
  if (s.k === 'haul') { QS.timer -= dt; renderQuestTimer2(QS.timer); const f = s.from(), to = s.to();
    if (!QS.has && Math.hypot(f.x - P.pos.x, f.z - P.pos.z) < 3.4) { QS.has = true; QS.carry = giftCarry(); QS.carry.position.set(0, 1.75, 0); player.add(QS.carry); sfx('pop'); QS.hf.visible = false; QS.ht.visible = true; }
    if (QS.has && Math.hypot(to.x - P.pos.x, to.z - P.pos.z) < 4.2) { QS.has = false; player.remove(QS.carry); QS.carry = null; q.n++; sfx('bell'); sleighGifts(q.n); toast('🎁 Im Schlitten! (' + q.n + '/' + s.n + ')', 1600); QS.hf.visible = true; QS.ht.visible = false; renderQuest(); save(); if (q.n >= s.n) { stepDone(); return true; } }
    if (QS.timer <= 0) { toast('⏱ Zu langsam! Die Geschenke rutschen zurück. Nochmal!', 3500); q.n = 0; sleighGifts(0); setupStep(); return true; } }
  if (s.k === 'hitnpc' && s.npc === 'Herr Knorz') { const n = npcBy(s.npc); if (n && !(n.hitT > 0)) { QS.ka = (QS.ka || 0) + dt * .55; const x = INSEL.x + Math.cos(QS.ka) * 5.5, z = INSEL.z + Math.sin(QS.ka) * 5.5; n.m.position.set(x, W.H(x, z), z); n.m.rotation.y = Math.atan2(-Math.sin(QS.ka), Math.cos(QS.ka)); } }
  return false;
}
function renderQuestTimer2(v) { const e = $('#qtimer'); if (e) e.textContent = Math.max(0, Math.ceil(v)) + ' s'; }
function questTarget2(s, q) {
  if (s.k === 'buddy') return { txt: s.txt, pos: q.n ? s.to() : new THREE.Vector3(s.from[0], 0, s.from[1]) };
  if (s.k === 'chase' && QS.act) return { txt: s.txt, pos: QS.act.position };
  if (s.k === 'haul') return { txt: s.txt + ' ' + q.n + '/' + s.n, pos: QS.has ? s.to() : s.from() };
  if (s.k === 'talks') { const left = s.list.filter(l => !(q.d || []).includes(l[0])).map(l => npcBy(l[0])).filter(Boolean).sort((a, b) => a.m.position.distanceTo(P.pos) - b.m.position.distanceTo(P.pos)); return left.length ? { txt: s.txt + ' ' + (q.d || []).length + '/' + s.list.length + ' (' + left[0].d.n + ')', pos: left[0].m.position } : null; }
  if (s.k === 'rings') return { txt: s.txt + ' ' + q.n + '/' + s.n, pos: P.mode === 'fly' ? null : new THREE.Vector3(W.PAD.x, 0, W.PAD.z) };
  return null;
}

buildStoryProps();

// ================= Holz: Bäume fällen, Holz hacken, beim Holzladen verkaufen =================
const HOLZ = new THREE.Vector3(140, 0, -34), REGROW = 3 * 3600 * 1000;
const WOOD = { trees: V.trees || [], falling: [], logs: [], hitT: 0, axe: null, carry: null };
const HIDE_M = new THREE.Matrix4().makeScale(0, 0, 0);
function treeHide(t, hide) { t.im.setMatrixAt(t.i, hide ? HIDE_M : t.mat); t.im.instanceMatrix.needsUpdate = true; if (t.circle) t.circle.r = hide ? 0 : t.cr; t.gone = hide; }
function clearTreesAround(p, r) { WOOD.trees.forEach(t => { if (Math.hypot(t.x - p.x, t.z - p.z) < r) { treeHide(t, true); t.blocked = true; } }); }
function axeMesh() { const g = new THREE.Group(); const h = new THREE.Mesh(new THREE.CylinderGeometry(.035, .04, .75, 8), new THREE.MeshStandardMaterial({ color: 0x8a5a30, roughness: .8 })); h.position.y = .3; g.add(h); const b = new THREE.Mesh(new THREE.BoxGeometry(.24, .16, .04), new THREE.MeshStandardMaterial({ color: 0xb8c0c8, metalness: .8, roughness: .3 })); b.position.set(.1, .62, 0); g.add(b); g.traverse(o => { if (o.isMesh) o.castShadow = true; }); return g; }
function logMesh(len) { const g = new THREE.Group(), bark = new THREE.MeshStandardMaterial({ color: 0x6a4a30, roughness: 1 }), wood = new THREE.MeshStandardMaterial({ color: 0xd8b07a, roughness: .9 }); const c = new THREE.Mesh(new THREE.CylinderGeometry(.32, .38, len, 12), [bark, wood, wood]); c.rotation.z = Math.PI / 2; c.position.y = .36; c.castShadow = c.receiveShadow = true; g.add(c); return g; }
function woodInit() {
  if (S.carryLog) { (S.logs = S.logs || []).push({ x: W.PAD.x + 6, z: W.PAD.z + 4, ry: 0, len: S.carryLog, hits: 0 }); S.carryLog = 0; }
  S.cut = S.cut || {}; const now = Date.now();
  for (const k of Object.keys(S.cut)) { if (now - S.cut[k] > REGROW) delete S.cut[k]; else if (WOOD.trees[k]) treeHide(WOOD.trees[k], true); }
  (S.logs || []).forEach(l => spawnLog(l));
  { const m = hutMesh({ w: 6.4, d: 4.6, h: 3.4, col: 0xc89a6a, roof: 0x3a5a2a, sign: 'Holzladen', door: 0x5a3420 }); clearTreesAround(HOLZ, 9); placeProp(m, HOLZ, 6.4, 4.6, 3.4); const ry = m.rotation.y; for (let i = 0; i < 9; i++) { const l = logMesh(2.2); const x = HOLZ.x + Math.cos(ry) * 4.6, z = HOLZ.z - Math.sin(ry) * 4.6; l.position.set(x + Math.sin(ry) * ((i % 4) * .7 - 1), W.H(x, z) + Math.floor(i / 4) * .6, z + Math.cos(ry) * ((i % 4) * .7 - 1)); l.rotation.y = ry; village.add(l); } colliders.push({ x: HOLZ.x + Math.cos(ry) * 4.6, z: HOLZ.z - Math.sin(ry) * 4.6, hw: 1.2, hd: 1.6, ry, top: W.H(HOLZ.x, HOLZ.z) + 1.6 }); }
  clearTreesAround(KNORZ, 8); clearTreesAround(SPEICHER, 7); clearTreesAround(BURO, 5); clearTreesAround(BRUECKE, 8);
}
function spawnLog(l) { const m = logMesh(l.len); m.position.set(l.x, W.H(l.x, l.z), l.z); m.rotation.y = l.ry; village.add(m); const o = { ...l, m }; WOOD.logs.push(o); return o; }
function saveLogs() { S.logs = WOOD.logs.map(({ x, z, ry, len, hits }) => ({ x, z, ry, len, hits })); }
function woodNear() {
  if (WOOD.carry) { if (Math.hypot(P.pos.x - HOLZ.x, P.pos.z - HOLZ.z) < 7) return { t: 'holz', label: '🪵 Stamm verkaufen (Holzladen)' }; return { t: 'drop', label: 'Stamm ablegen' }; }
  for (const l of WOOD.logs) if (Math.hypot(P.pos.x - l.x, P.pos.z - l.z) < 2.6) return { t: 'log', l, label: S.axe ? '🪓 Holz hacken (' + (l.hits || 0) + '/5)' : 'Baumstamm (Axt gibt es im Holzladen)' };
  { const fr = front(HOLZ, 4.2); if (Math.hypot(P.pos.x - fr[0], P.pos.z - fr[1]) < 3.4) return { t: 'holz', label: '🪵 Holzladen: kaufen und verkaufen' }; }
  let best = null, bd = 2.3; for (const t of WOOD.trees) { if (t.gone) continue; const d = Math.hypot(P.pos.x - t.x, P.pos.z - t.z) - t.cr; if (d < bd) { bd = d; best = t; } }
  if (best) return { t: 'tree', tr: best, label: S.axe ? '🪓 Baum fällen (' + (best.hits || 0) + '/' + treeHits(best) + ')' : '🌲 Baum (eine Axt gibt es im Holzladen)' };
  return null;
}
const treeHits = t => Math.max(2, Math.round((t.h > 9 ? 6 : 4) - (S.axe === 2 ? 2 : 0)));
function chopFx(p, col = 0xd8b07a) { FX.emit(p, 14, { speed: 3, life: .7, size: .22, color: col, grav: 6, up: 1.5 }); sfx('pop'); try { noiseBurst(.07, 1200, .25); tone(140, .07, 'square', .06); } catch (e) { } haptic(18); P.throwT = .35; }
function chopTree(t) {
  if (!S.axe) { toast('🪓 Du brauchst eine Axt. Die gibt es im Holzladen am östlichen Waldrand.', 3500); return; }
  if (WOOD.hitT > 0) return; WOOD.hitT = .35; t.hits = (t.hits || 0) + 1; chopFx(new THREE.Vector3(t.x, W.H(t.x, t.z) + 1, t.z)); t.shake = .3;
  if (t.hits >= treeHits(t)) fellTree(t);
}
function fellTree(t) {
  const idx = WOOD.trees.indexOf(t); treeHide(t, true); t.hits = 0; S.cut[idx] = Date.now();
  const m = new THREE.Mesh(t.geo, V.treeMat); m.castShadow = true; m.scale.setScalar(t.sc); const piv = new THREE.Group(); piv.position.set(t.x, W.H(t.x, t.z) - .2, t.z); piv.add(m); m.rotation.y = t.ry; village.add(piv);
  const away = Math.atan2(t.x - P.pos.x, t.z - P.pos.z); piv.rotation.y = away; WOOD.falling.push({ piv, t: 0, t0: t, away });
  try { noiseBurst(.6, 320, .45); } catch (e) { } toast('🌲 Baum fäääällt!', 1800); save();
}
function updateWood(dt) {
  WOOD.hitT -= dt;
  for (const f of [...WOOD.falling]) { f.t += dt; const u = Math.min(1, f.t * f.t * .9); f.piv.rotation.x = u * Math.PI / 2 * 1.0 + (u >= 1 ? Math.sin(f.t * 14) * .03 * Math.max(0, 1.6 - f.t) : 0);
    if (u >= 1 && !f.landed) { f.landed = true; haptic(40); try { noiseBurst(.4, 160, .6); } catch (e) { } const tip = new THREE.Vector3(f.t0.x + Math.sin(f.away) * f.t0.h * .5, 0, f.t0.z + Math.cos(f.away) * f.t0.h * .5); tip.y = W.H(tip.x, tip.z) + .3; FX.emit(tip, 40, { speed: 4, life: 1.2, size: .6, grav: 1.5, up: 1 }); }
    if (f.t > 2.6) { village.remove(f.piv); WOOD.falling.splice(WOOD.falling.indexOf(f), 1); const len = Math.min(5, f.t0.h * .55); const l = spawnLog({ x: f.t0.x + Math.sin(f.away) * len * .55, z: f.t0.z + Math.cos(f.away) * len * .55, ry: f.away + Math.PI / 2, len, hits: 0 }); FX.emit(new THREE.Vector3(l.x, W.H(l.x, l.z) + .5, l.z), 30, { speed: 2.5, life: .9, size: .5, grav: 1, color: 0x3a6a3a }); saveLogs(); save(); } }
  for (const t of WOOD.trees) if (t.shake > 0) { t.shake -= dt; const m = new THREE.Matrix4(), q = new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.sin(t.shake * 60) * .04 * Math.max(0, t.shake) * 3, t.ry, 0)); m.compose(new THREE.Vector3(t.x, W.H(t.x, t.z) - .2, t.z), q, new THREE.Vector3(t.sc, t.sc, t.sc)); t.im.setMatrixAt(t.i, t.shake > 0 ? m : t.mat); t.im.instanceMatrix.needsUpdate = true; }
  if (WOOD.carry && P.scene === village) { WOOD.carry.rotation.y = Math.PI / 2; }
  if (Math.random() < dt * .05) { const now = Date.now(); for (const k of Object.keys(S.cut || {})) if (now - S.cut[k] > REGROW && WOOD.trees[k] && !WOOD.trees[k].blocked && Math.hypot(P.pos.x - WOOD.trees[k].x, P.pos.z - WOOD.trees[k].z) > 30) { treeHide(WOOD.trees[k], false); delete S.cut[k]; } }
}
function chopLog(l, hold) {
  if (!S.axe) { toast('🪓 Ohne Axt geht das nicht. Holzladen: östlicher Waldrand.'); return; }
  if (hold) { carryLog(l); return; }
  if (WOOD.hitT > 0) return; WOOD.hitT = .35; l.hits = (l.hits || 0) + 1; chopFx(new THREE.Vector3(l.x, W.H(l.x, l.z) + .5, l.z));
  if (l.hits >= 5) { const n = Math.max(4, Math.round(l.len * 1.6)); S.wood = (S.wood || 0) + n; village.remove(l.m); WOOD.logs.splice(WOOD.logs.indexOf(l), 1); FX.emit(new THREE.Vector3(l.x, W.H(l.x, l.z) + .5, l.z), 30, { speed: 3, life: 1, size: .35, color: 0xd8b07a, grav: 5, up: 2 }); sfx('coin'); toast('🪵 +' + n + ' Holzscheite (du hast ' + S.wood + '). Verkaufen im Holzladen!', 3000); addXP(6); saveLogs(); save(); }
  else saveLogs();
}
function carryLog(l) { village.remove(l.m); WOOD.logs.splice(WOOD.logs.indexOf(l), 1); WOOD.carry = logMesh(Math.min(3, l.len)); WOOD.carry.userData.len = l.len; WOOD.carry.position.set(0, 1.15, 0); WOOD.carry.scale.setScalar(.7); player.add(WOOD.carry); saveLogs(); S.carryLog = l.len; save(); toast('💪 Schwer! Bring den Stamm zum Holzladen (östlicher Waldrand). Aktion = ablegen.', 3500); }
function dropLog() { if (!WOOD.carry) return; const len = WOOD.carry.userData.len || 3; player.remove(WOOD.carry); WOOD.carry = null; S.carryLog = 0; spawnLog({ x: P.pos.x + Math.sin(player.rotation.y) * 1.5, z: P.pos.z + Math.cos(player.rotation.y) * 1.5, ry: player.rotation.y + Math.PI / 2, len, hits: 0 }); saveLogs(); save(); }
function holzShop() {
  const w = S.wood || 0, logV = WOOD.carry ? Math.round(10 + (WOOD.carry.userData.len || 3) * 5) : 0;
  const p = panel(`<h2>🪵 Holzladen</h2><p class="say">«Grüezi! Ich bin Sepp. Ich kaufe Holz, so viel du willst. Scheite gibt es 2 🍬 das Stück, ganze Stämme sind mehr wert.»</p><div class="shop">
  ${S.axe ? '' : '<button class="buy" data-h="axe">🪓 Axt kaufen · 25 🍬<small>Damit kannst du Bäume fällen und Holz hacken</small></button>'}
  ${S.axe === 1 ? '<button class="buy" data-h="axe2">⚒️ Grosse Axt · 90 🍬<small>Bäume fallen 2 Schläge schneller</small></button>' : ''}
  ${w ? `<button class="buy" data-h="sell">🪵 ${w} Scheite verkaufen · ${w * 2} 🍬</button>` : ''}
  ${logV ? `<button class="buy" data-h="log">🌲 Ganzen Stamm verkaufen · ${logV} 🍬<small>Ein ganzer Stamm bringt mehr als gehackt</small></button>` : ''}
  </div><p style="font-size:.78rem;opacity:.75">Tipp: Gefällte Bäume wachsen nach ein paar Stunden wieder nach.</p><button class="btn ghost" data-close>Tschüss!</button>`, 'wide');
  p.addEventListener('click', e => { const b = e.target.closest('[data-h]'); if (!b) return; const h = b.dataset.h;
    if (h === 'axe') { if (S.candy < 25) return toast('Du brauchst 25 Zuckerstangen.'); addCandy(-25); S.axe = 1; sfx('rank'); toast('🪓 Axt gekauft! Geh zu einem Baum und drück Aktion.', 3500); }
    if (h === 'axe2') { if (S.candy < 90) return toast('Du brauchst 90 Zuckerstangen.'); addCandy(-90); S.axe = 2; sfx('rank'); toast('⚒️ Grosse Axt! Jetzt geht es schneller.'); }
    if (h === 'sell') { addCandy(w * 2); addXP(Math.ceil(w / 2)); S.wood = 0; sfx('coin'); toast('💰 Verkauft: +' + w * 2 + ' 🍬'); }
    if (h === 'log') { player.remove(WOOD.carry); WOOD.carry = null; S.carryLog = 0; addCandy(logV); addXP(10); sfx('coin'); toast('💰 Stamm verkauft: +' + logV + ' 🍬'); }
    save(); hud(); holzShop(); });
}

// ================= Wichtelmobil: Zusammenstösse, Rauch, Feuer, Explosion =================
const CRASH = { cd: 0, light: null, wreckAt: null, shake: 0, warn: 0 };
function mobHP() { return typeof S.mobHP === 'number' ? S.mobHP : 100; }
function charMobil(m, on) { if (!m) return; const ch = new THREE.MeshStandardMaterial({ color: 0x1a1612, roughness: 1 }); m.traverse(o => { if (!o.isMesh) return; if (on) { if (!o.userData.m0) o.userData.m0 = o.material; o.material = ch; } else if (o.userData.m0) { o.material = o.userData.m0; o.userData.m0 = null; } }); }
function hpBar() { let e = $('#mobhp'); if (!e) { e = document.createElement('div'); e.id = 'mobhp'; e.style.cssText = 'position:fixed;left:50%;top:calc(env(safe-area-inset-top) + 58px);transform:translateX(-50%);width:150px;height:9px;border-radius:6px;background:#0008;border:1px solid #fff5;z-index:30;overflow:hidden;display:none;pointer-events:none'; e.innerHTML = '<i style="display:block;height:100%;width:100%;background:#5ad06a;transition:width .3s"></i>'; document.body.appendChild(e); } const fly = P.mode === 'fly' || P.mode === 'tfly'; e.style.display = fly && mobHP() < 100 ? 'block' : 'none'; const h = mobHP(); e.firstChild.style.width = h + '%'; e.firstChild.style.background = h > 60 ? '#5ad06a' : h > 30 ? '#ffb030' : '#ff3a2a'; }
function mobDamage(n, m, why) {
  if (CRASH.cd > 0 || n <= 0) return; CRASH.cd = .7; const h0 = mobHP(); S.mobHP = Math.max(0, h0 - n); CRASH.shake = Math.min(1, n / 30);
  haptic(Math.min(120, 30 + n * 2)); try { noiseBurst(.25, 500, .5); tone(80, .2, 'sawtooth', .12); } catch (e) { }
  FX.emit(m.position.clone(), 26, { speed: 5, life: .7, size: .35, glow: 1, color: 0xffc060, grav: 4, up: 1 });
  if (S.mobHP <= 0) return mobExplode(m);
  if (h0 > 60 && S.mobHP <= 60) toast('💨 Autsch! Das Wichtelmobil raucht!', 2500);
  else if (h0 > 30 && S.mobHP <= 30) toast('🔥 Das Wichtelmobil BRENNT! Schnell landen, sonst explodiert es!', 3500);
  else toast(why || '💥 Bumm! Pass auf, wohin du fliegst!', 1800);
  save();
}
function mobEffects(dt, m) {
  CRASH.cd -= dt; const h = mobHP(); hpBar();
  if (CRASH.shake > 0 && S.motion !== false) { CRASH.shake -= dt * 2; camera.position.x += (Math.random() - .5) * CRASH.shake * .6; camera.position.y += (Math.random() - .5) * CRASH.shake * .6; }
  if (!m) return;
  if (h <= 60 && Math.random() < dt * (h <= 30 ? 30 : 12)) FX.emit(m.position.clone().setY(m.position.y + .8), 1, { speed: .6, life: 1.8, size: .9, color: 0x3a3a3a, grav: -1.5 });
  if (h <= 30) { if (Math.random() < dt * 40) FX.emit(m.position.clone().setY(m.position.y + .6), 1, { speed: 1, life: .5, size: .6, glow: 1, color: Math.random() < .5 ? 0xff6a20 : 0xffd040, grav: -3 });
    if (!CRASH.light) { CRASH.light = new THREE.PointLight(0xff7a30, 30, 18, 1.5); CRASH.light.position.set(0, 1.5, 0); } if (CRASH.light.parent !== m) m.add(CRASH.light); CRASH.light.intensity = 20 + Math.random() * 25;
    if (P.mode === 'fly' || P.mode === 'tfly') { S.mobHP = Math.max(0, h - dt * 1.2); if (S.mobHP <= 0) mobExplode(m); else if (T - CRASH.warn > 8) { CRASH.warn = T; toast('🔥 Es brennt! Lande schnell!', 1800); } } }
  else if (CRASH.light && CRASH.light.parent) CRASH.light.parent.remove(CRASH.light);
}
function mobExplode(m) {
  S.mobHP = 0; CRASH.shake = 1.4; haptic([80, 40, 160]); try { noiseBurst(1.4, 180, .9); tone(55, .8, 'sawtooth', .2); tone(40, 1.2, 'sine', .25, .1); } catch (e) { }
  const p = m.position.clone(); for (let i = 0; i < 4; i++) setTimeout(() => FX.emit(p.clone().add(new THREE.Vector3((Math.random() - .5) * 2, Math.random() * 2, (Math.random() - .5) * 2)), 50, { speed: 9, life: 1.3, size: 1.1, glow: 1, color: [0xff4a10, 0xffb030, 0xfff0a0, 0x555555][i], grav: i === 3 ? -1 : 2, up: 2 }), i * 90);
  if (CRASH.light && CRASH.light.parent) CRASH.light.parent.remove(CRASH.light);
  charMobil(m, true); S.mobWreck = 1; save();
  if (P.mode === 'fly') { const gy = W.H(p.x, p.z); m.remove(player); player.scale.setScalar(1); village.add(player); P.mode = 'walk'; P.pos.set(p.x, Math.max(p.y, gy), p.z); P.vy = 7; P.onG = false; m.position.set(p.x, gy + .4, p.z); m.rotation.set(.12, m.rotation.y, .22); CRASH.wreckAt = m.position.clone(); $('#btnJ').textContent = '⤒'; $('#btnD').classList.remove('on'); }
  else if (P.mode === 'tfly') { landTownFly(); TF.wreck = true; }
  toast('💥💥 BUMM! Das Wichtelmobil ist explodiert! Du bist zum Glück mit der Mütze abgesprungen. Reparieren kostet 20 🍬.', 6000);
}
let roadsideCar = null;
function mobRepair() {
  const grounded = P.mode !== 'fly' && P.mode !== 'tfly';
  if (!grounded) return false;
  S.mobHP=100; S.mobWreck=0; TF.wreck=false;
  charMobil(mobil,false);
  if (TF.m) charMobil(TF.m,false);
  CRASH.wreckAt=null;
  mobil.position.set(W.PAD.x,W.H(W.PAD.x,W.PAD.z)+.7,W.PAD.z);
  mobil.rotation.set(0,Math.PI,0);
  return true;
}
function roadHP(v) { return v.id ? S.roadDamage?.[v.id] ?? 100 : v.hp ?? 100; }
function roadHealth(v,hp) {
  if (v.id) (S.roadDamage ||= {})[v.id]=hp;
  else v.hp=hp;
}
let roadsideCrew=null;
function roadsidePanel() {
  const current=VEH.cur || VEH.lastDamaged;
  const air=!!S.mobWreck || mobHP()<100;
  const car=current && (roadHP(current)<100||current.flatTire) ? current : null;
  const active=S.roadside;
  const p=panel(`<h2>🔧 Pannendienst</h2><p>${active ? 'Ruedi ist unterwegs. Noch '+Math.max(0,Math.ceil((active.ready-Date.now())/1000))+' s.' : 'Eine Reparatur kostet 20 🍬 und dauert 20 Sekunden.'}</p><div class="shop">${!active && air ? '<button class="buy" data-fix="air">Wichtelmobil reparieren · 20 🍬</button>' : ''}${!active && car ? '<button class="buy" data-fix="car">Auto oder Schneetöff reparieren · 20 🍬</button>' : ''}</div><button class="btn ghost" data-close>Zu</button>`);
  p.addEventListener('click',e=>{
    const kind=e.target.closest('[data-fix]')?.dataset.fix;
    if (!kind || S.roadside) return;
    if(S.candy<20) return toast('Für den Pannendienst brauchst du 20 🍬.');
    if(kind==='car') roadsideCar=car;
    const target=kind==='car'?car.m.position:CRASH.wreckAt||mobil.position;
    const now=Date.now();
    S.roadside={kind,id:kind==='car'?car.id:null,started:now,ready:now+20000,x:target.x,z:target.z};
    addCandy(-20); closePanel(); toast('🔧 Der Werkstattwagen ist unterwegs.');
  });
}
function updateRoadside() {
  const order=S.roadside;
  if(!order){
    if(roadsideCrew){village.remove(roadsideCrew.group);roadsideCrew=null;}
    return;
  }
  const now=Date.now();
  if(Number.isFinite(order.x)&&now<order.ready){
    const current=order.kind==='car'?roadsideCar?.m.position:null;
    const x=current?.x??order.x,z=current?.z??order.z;
    const target=glacierPoint(x+2.8,z+1.4);
    if(!roadsideCrew){
      const group=new THREE.Group(),van=fireTruck();
      const work=MD.makeWichtel({coat:'coatBlue',hat:0xe88e33,beard:true});
      const helper=MD.makeWichtel({coat:'coatGreen',hat:0xe88e33});
      group.add(van,work,helper);village.add(group);
      const sign=new THREE.Mesh(new THREE.PlaneGeometry(2.1,.45),new THREE.MeshBasicMaterial({map:signTex('WERKSTATT'),side:THREE.DoubleSide}));
      sign.rotation.y=Math.PI/2;sign.position.set(1.2,2.25,-.45);van.add(sign);
      roadsideCrew={group,van,work,helper,announced:false};
    }
    const phase=THREE.MathUtils.clamp((now-(order.started??order.ready-20000))/9500,0,1);
    const {van,work,helper}=roadsideCrew;
    van.position.copy(target).add(new THREE.Vector3(15*(1-phase),0,11*(1-phase)));
    van.position.y=W.H(van.position.x,van.position.z);van.rotation.y=Math.atan2(-15,-11);
    work.visible=helper.visible=phase>=1;
    if(phase>=1){
      const rx=x+1.6,rz=z+.35;
      work.position.set(rx,W.H(rx,rz),rz);work.rotation.set(.21,-Math.PI/2,Math.sin(now/140)*.07);
      MD.animateWichtel(work,.025,0,{talk:true});
      helper.position.set(x-1.7,W.H(x-1.7,z-.8),z-.8);helper.rotation.set(.16,Math.PI/2,Math.cos(now/160)*.09);
      MD.animateWichtel(helper,.025,0,{talk:true});
      if(!roadsideCrew.announced){roadsideCrew.announced=true;toast('🔧 Ruedi und sein Team reparieren dein Fahrzeug.');}
    }
    return;
  }
  if(now<order.ready)return;
  if(roadsideCrew){village.remove(roadsideCrew.group);roadsideCrew=null;}
  if(order.kind==='air') {
    if (!mobRepair()) return;
  } else {
    if(order.id && S.roadDamage) delete S.roadDamage[order.id];
    if(roadsideCar){roadHealth(roadsideCar,100);roadsideCar.flatTire=false;}
  }
  S.roadside=null; roadsideCar=null;
  sfx('rank'); toast('🔧 Reparatur abgeschlossen. Gute Fahrt!'); save();
}
// Zusammenstösse im Wichteldorf (Häuser, Bäume, Weihnachtsbaum, Boden)
const _prevMob = new THREE.Vector3();
function mobCollide(dt) {
  const m = mobil, p = m.position; let hit = null;
  for (const c of colliders) { if (c.top === undefined || c.top > 500) continue; const dx = p.x - c.x, dz = p.z - c.z; if (Math.abs(dx) > c.hw + c.hd + 2 || Math.abs(dz) > c.hw + c.hd + 2) continue; const cs = Math.cos(c.ry), sn = Math.sin(c.ry), lx = dx * cs - dz * sn, lz = dx * sn + dz * cs; if (Math.abs(lx) < c.hw + .9 && Math.abs(lz) < c.hd + .9 && p.y < topAt(c, dx, dz) + .3) { hit = '🏠 Krach! Mitten in ein Haus!'; break; } }
  if (!hit && Math.hypot(p.x, p.z) < 5 && p.y < 17) hit = '🎄 Bumm! In den grossen Weihnachtsbaum!';
  if (!hit) for (const t of WOOD.trees) { if (t.gone) continue; const dx = p.x - t.x, dz = p.z - t.z; if (Math.abs(dx) > 4 || Math.abs(dz) > 4) continue; const gy = W.H(t.x, t.z), rel = (p.y - gy) / t.h; if (rel < 1 && Math.hypot(dx, dz) < (2.4 * t.sc) * (1 - rel) + .6) { hit = '🌲 Zack! In einen Baum!'; t.shake = .5; break; } }
  if (hit) { const v = F.speed; mobDamage(Math.round(8 + v * 1.1), m, hit); p.copy(_prevMob); F.yaw += Math.PI * .75; F.pitch = .35; F.speed = Math.max(6, v * .35); }

  _prevMob.copy(p);
}

woodInit(); if (S.mobWreck) charMobil(mobil, true);

// ================= Dünnes Eis im Wald: einbrechen =================
const THIN = { x: -150, z: -60, r: 6.5, t: 0, hole: 0, dunk: 0, crackN: 0, mesh: null, water: null };
function buildThinIce() {
  clearTreesAround(new THREE.Vector3(THIN.x, 0, THIN.z), THIN.r + 4);
  const c = document.createElement('canvas'); c.width = c.height = 512; const x = c.getContext('2d'); const g = x.createRadialGradient(256, 256, 40, 256, 256, 256); g.addColorStop(0, '#5a8ab0'); g.addColorStop(.7, '#8ab8d8'); g.addColorStop(1, '#d8ecf8'); x.fillStyle = g; x.fillRect(0, 0, 512, 512); x.strokeStyle = 'rgba(255,255,255,.55)'; x.lineWidth = 2; for (let i = 0; i < 22; i++) { let px = 256, py = 256, a = i / 22 * 6.28; x.beginPath(); x.moveTo(px, py); for (let k = 0; k < 7; k++) { a += (Math.sin(i * 7 + k * 3) * .6); px += Math.cos(a) * 34; py += Math.sin(a) * 34; x.lineTo(px, py); } x.stroke(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const gy = W.H(THIN.x, THIN.z);
  THIN.mesh = new THREE.Mesh(new THREE.CircleGeometry(THIN.r, 40), new THREE.MeshStandardMaterial({ map: t, roughness: .05, metalness: .35, transparent: true, opacity: .92 })); THIN.mesh.rotation.x = -Math.PI / 2; THIN.mesh.position.set(THIN.x, gy + .03, THIN.z); THIN.mesh.receiveShadow = true; village.add(THIN.mesh);
  THIN.water = new THREE.Mesh(new THREE.CircleGeometry(1.6, 24), new THREE.MeshStandardMaterial({ color: 0x0a1a2a, roughness: .02, metalness: .6 })); THIN.water.rotation.x = -Math.PI / 2; THIN.water.position.set(THIN.x, gy + .05, THIN.z); THIN.water.visible = false; village.add(THIN.water);
  const post = new THREE.Group(), pm = new THREE.MeshStandardMaterial({ map: MD.T.wood, color: 0x8a6a4a }); const pl = new THREE.Mesh(new THREE.CylinderGeometry(.07, .07, 1.6, 6), pm); pl.position.y = .8; post.add(pl); const sg = new THREE.Mesh(new THREE.PlaneGeometry(1.5, .55), new THREE.MeshStandardMaterial({ map: signTex('⚠ Dünnes Eis!', '#c4161c', '#fff'), side: THREE.DoubleSide })); sg.position.y = 1.5; post.add(sg); const sx = THIN.x + THIN.r + 1.2, sz = THIN.z + 1; post.position.set(sx, W.H(sx, sz), sz); post.rotation.y = Math.atan2(-sx, -sz); village.add(post);
}
function updateThinIce(dt) {
  if (P.scene !== village || !THIN.mesh) return;
  THIN.hole = Math.max(0, THIN.hole - dt); THIN.water.visible = THIN.hole > 0;
  if (THIN.dunk > 0) { THIN.dunk -= dt; P.pos.set(THIN.x, W.H(THIN.x, THIN.z) - .85 + Math.sin(T * 6) * .08, THIN.z); player.position.copy(P.pos); if (Math.random() < dt * 20) FX.emit(P.pos.clone().setY(P.pos.y + .9), 2, { speed: 1.5, life: .5, size: .3, color: 0x9fd8ff, grav: 4, up: 1 });
    if (THIN.dunk <= 0) { const a = Math.atan2(P.pos.z - 0, P.pos.x - 0) + Math.PI; P.pos.set(THIN.x + Math.cos(a) * (THIN.r + 1.5), 0, THIN.z + Math.sin(a) * (THIN.r + 1.5)); P.pos.y = W.H(P.pos.x, P.pos.z); P.vel.set(0, 0, 0); P.mode = 'walk'; toast('🥶 Brrr! Raus aus dem Wasser. Ein heisser Kakao im Café wärmt dich auf.', 4000); } return; }
  if (P.mode !== 'walk') return;
  const d = Math.hypot(P.pos.x - THIN.x, P.pos.z - THIN.z), on = d < THIN.r && P.onG;
  if (!on) { THIN.t = Math.max(0, THIN.t - dt * .5); THIN.crackN = Math.min(THIN.crackN, Math.floor(THIN.t / .6)); return; }
  if (THIN.hole > 0 && d < 1.8) return iceBreak();
  THIN.t += dt * (P.speed > 6 ? 1.8 : P.speed > 1 ? 1 : .55) * (GEAR.riding ? 2 : 1);
  const n = Math.floor(THIN.t / .6); if (n > THIN.crackN) { THIN.crackN = n; try { noiseBurst(.12, 2400, .35); tone(1800, .05, 'square', .04); } catch (e) { } haptic(15); if (n === 1) toast('😬 Knacks! Das Eis knirscht …', 1800); if (n === 3) toast('⚠️ Es knackt überall! Schnell weg hier!', 1800); }
  if (THIN.t > 2.6) iceBreak();
}
function iceBreak() {
  THIN.t = 0; THIN.crackN = 0; THIN.hole = 90; THIN.dunk = 2.6; THIN.water.position.x = THIN.x; P.mode = 'ui'; if (GEAR.riding) toggleRide();
  try { noiseBurst(.9, 260, .7); noiseBurst(.6, 1400, .3); } catch (e) { } haptic([60, 30, 90]);
  FX.emit(new THREE.Vector3(THIN.x, W.H(THIN.x, THIN.z) + .3, THIN.z), 60, { speed: 5, life: 1, size: .5, color: 0xbfe6ff, grav: 6, up: 2.5 });
  S.energy = Math.max(0, (S.energy || 100) - 20); S.dunks = (S.dunks || 0) + 1; toast('💦 PLATSCH! Du bist ins Eis eingebrochen!', 3000); save();
}

// ================= Klettern an Wänden =================
const CLIMB = { hint: false };
function climbStep(dt, pushed, mag, jumpHeld) {
  P.wall = pushed > .002 && mag > .35 ? .18 : Math.max(0, (P.wall || 0) - dt);
  if (P.onG) P.climbT = 0;
  const can = P.wall > 0 && jumpHeld && !P.onG && (P.climbT || 0) < 3.5 && P.mode === 'walk' && !GEAR.riding && !WOOD.carry;
  if (can) { P.climbT = (P.climbT || 0) + dt; P.climbing = true; if (!CLIMB.hint) { CLIMB.hint = true; S.climbed = 1; toast('🧗 Du kletterst! Springen gedrückt halten, bis du oben bist.', 2500); } if (Math.random() < dt * 8) FX.emit(P.pos.clone().setY(P.pos.y + 1), 1, { speed: .6, life: .5, size: .25, grav: 3 }); }
  else P.climbing = false;
  if (P.wall > 0 && !P.onG && !jumpHeld && P.vy < 0 && (P.climbT || 0) > 0 && (P.climbT || 0) < 3.5) { P.vy = Math.max(P.vy, -1.2); P.hanging = true; } else P.hanging = false;
  return P.climbing;
}

// ================= Controller (Gamepad) =================
const PADC = { on: false, prev: [], focus: 0, run: false };
addEventListener('gamepadconnected', e => { toast('🎮 Controller verbunden: ' + (e.gamepad.id || '').split('(')[0].slice(0, 28) + ' · A springen · X Aktion · B Schneeball · Y Buch · LB Karte', 5000); });
function padButtons() { return [...document.querySelectorAll('#panel.on button, #panel.on .buy, #title.on button, #scene.on')].filter(b => b.offsetParent !== null); }
function pollPad(dt) {
  const gp = navigator.getGamepads ? [...navigator.getGamepads()].find(g => g && g.connected) : null;
  if (!gp) { if (PADC.on) { PADC.on = false; joy.x = joy.y = 0; joy.on = false; } return; }
  const b = i => !!(gp.buttons[i] && gp.buttons[i].pressed), was = i => !!PADC.prev[i], down = i => b(i) && !was(i);
  const ax = gp.axes, dz = v => Math.abs(v) > .18 ? v : 0, lx = dz(ax[0] || 0), ly = dz(ax[1] || 0), rx = dz(ax[2] || 0), ry = dz(ax[3] || 0);
  if (lx || ly) { joy.x = lx; joy.y = -ly; joy.on = true; PADC.on = true; } else if (PADC.on) { joy.x = joy.y = 0; joy.on = false; }
  if (rx || ry) { CAM.yaw -= rx * dt * 2.6; CAM.pitch = Math.max(.05, Math.min(1.25, CAM.pitch + ry * dt * 1.6)); PADC.on = true; }
  const uiBtns = padButtons();
  if (uiBtns.length && (P.mode === 'ui' || $('#title.on'))) {
    if (down(12) || down(14)) PADC.focus = (PADC.focus - 1 + uiBtns.length) % uiBtns.length;
    if (down(13) || down(15)) PADC.focus = (PADC.focus + 1) % uiBtns.length;
    uiBtns.forEach((x, i) => x.style.outline = i === PADC.focus % uiBtns.length ? '3px solid #ffd27a' : '');
    if (down(0)) { const t = uiBtns[PADC.focus % uiBtns.length]; if (t) t.click(); PADC.focus = 0; }
    if (down(1)) { const c = $('#panel [data-close]'); if (c) c.click(); }
  } else {
    const hold = (i, set) => { if (b(i)) set(true); else if (was(i)) set(false); };
    hold(0, v => holdJ = v); hold(2, v => holdA = v); hold(6, v => holdD = v); hold(7, v => K.ShiftLeft = v);
    if (down(0)) jumpPressed = true; if (down(2)) actionPressed = true;
    if (down(1)) throwBall(); if (down(3)) book(); if (down(4)) toggleMap(); if (down(5)) useTool(); if (down(9)) $('#hMenu').click();
  }
  PADC.prev = gp.buttons.map(x => x.pressed);
}

buildThinIce();

// ================= Bewohner: Geschenke, eigene Wünsche/Aufträge =================
const STORYN = new Set(['Graf Frostbart', 'Herr Knorz', 'Lasse', 'Franz', 'Gunnar', 'Till', 'Herr Krümel', 'Herr Kroll', 'Holzfäller Sepp']);
function hashS(s) { let h = 7; for (const c of s) h = (h * 31 + c.charCodeAt(0)) % 100003; return h; }
function familyTalk(person) {
  const name=person.d.n, family=S.family ||= {connections:{}};
  const tie=family.connections[name] ||= {visits:0};
  const friendship=(S.fr||{})[name]||0;
  const married=family.partner===name;
  const p=panel(`<h2>💬 ${name}</h2><p class="say">«${person.d.say[tie.visits%person.d.say.length]}»</p><p>Freundschaft ${friendship}/10 · gemeinsame Treffen ${tie.visits}</p><div class="shop"><button class="buy" data-coffee>☕ Gemeinsam Kakao trinken · 12 🍬</button>${!family.partner ? '<button class="buy" data-propose>💍 Heiratsantrag machen</button>' : ''}${married ? '<button class="buy" data-family>🏡 Familienleben</button>' : ''}</div>${giftHtml(person)}<button class="btn ghost" data-close>Bis bald</button>`);
  p.addEventListener('click',e=>{
    if (e.target.closest('[data-family]')) return familyPanel();
    const gift=e.target.closest('[data-gift]');
    if(gift) { giveGift(person,gift.dataset.gift); return familyTalk(person); }
    if(e.target.closest('[data-coffee]')) {
      if (Date.now()-(tie.lastVisit||0)<25000) return toast('Kommt später wieder auf einen Kakao zusammen.');
      if (S.candy<12) return toast('Der Kakao kostet 12 🍬.');
      tie.lastVisit=Date.now();tie.visits++;friendUp(name,2);addCandy(-12);
      return familyTalk(person);
    }
    if(e.target.closest('[data-propose]')) {
      if (family.partner) return;
      const conditions={Alva:[8,3],Mira:[9,3],Svea:[8,4],Nelia:[10,3]}[name];
      if(friendship<conditions[0] || tie.visits<conditions[1]) return toast('«Ich möchte dich noch besser kennenlernen.»');
      family.partner=name;family.marriedAt=Date.now();save();fireworks();
      familyPanel();
    }
  });
}
function furnishFamily(space) {
  const partner=NPCS.find(n=>n.n===S.family?.partner);
  if(!partner) return;
  const adult=MD.makeWichtel({coat:partner.coat,hat:partner.hat,female:true});
  adult.position.set(-3.3,0,-2.8);
  space.scene.add(adult);
  const animateResident=(model,route)=>{
    space.anim.push((t,dt)=>{
      const hour=gameHour();
      const target=route[hour<8||hour>=21?0:hour<16?1:2];
      const x=target[0]-model.position.x,z=target[1]-model.position.z;
      const distance=Math.hypot(x,z);
      if(distance>.12){
        const step=Math.min(distance,dt*1.05);
        model.position.x+=x*step/distance;model.position.z+=z*step/distance;
        model.rotation.y=Math.atan2(x,z);
      }
      MD.animateWichtel(model,dt,distance>.12?1:0);
    });
  };
  animateResident(adult,[[-3.3,-2.8],[-2,3],[-2,0]]);
  if(S.family.child) {
    const child=MD.makeWichtel({coat:'coatGreen',hat:0xe3aa69,female:true});
    child.scale.setScalar(.58);
    child.position.set(2.7,0,-2);
    space.scene.add(child);
    animateResident(child,[[2.7,-2],[3,3],[3,0]]);
    const maple=new THREE.MeshStandardMaterial({color:0xb78765});
    const blanket=new THREE.MeshStandardMaterial({color:0x6385b7});
    expansionBox(space.scene,maple,3.5,.26,-4,1.15,.52,1.7);
    expansionBox(space.scene,blanket,3.5,.57,-4,1.05,.18,1.55);
  }
}
function familyPanel() {
  const family=S.family;
  if(!family?.partner) return panel('<h2>🏡 Familie</h2><p>Lerne Alva, Mira, Svea oder Nelia im Dorf kennen.</p><button class="btn" data-close>Zu</button>');
  if(family.childAt && !family.child && Date.now()>=family.childAt) {
    family.child='Sternchen';save();
  }
  const home=S.mayorDown || S.house && !['none','ruine'].includes(S.house);
  const p=panel(`<h2>🏡 Familie mit ${family.partner}</h2><p>${family.child ? 'Euer Kind '+family.child+' ist da. Ihr habt jetzt ein Kinderzimmer im Palast oder bei euch zu Hause.' : family.childAt ? 'Ihr bereitet das Kinderzimmer vor. Schaut in Kürze wieder vorbei.' : 'Ihr seid verheiratet. Möchtet ihr später ein gemeinsames Kind?'}</p><div class="shop">${!family.childAt && !family.child ? '<button class="buy" data-plan>🧸 Gemeinsam ein Kinderzimmer vorbereiten</button>' : ''}${family.child ? '<button class="buy" data-read>📚 Eine Geschichte vorlesen</button>' : ''}</div><button class="btn ghost" data-close>Zu</button>`);
  p.querySelector('[data-plan]')?.addEventListener('click',()=>{
    if(!home) return toast('Ihr braucht zuerst ein Zuhause.');
    if(Date.now()-family.marriedAt<60000) return toast('Geniesst zuerst ein bisschen Zeit als Ehepaar.');
    family.childAt=Date.now()+90000;save();familyPanel();
  });
  const outing=document.createElement('button');
  outing.className='buy';outing.textContent='🧺 Familienpicknick im Park';
  p.querySelector('.shop').append(outing);
  outing.onclick=()=>{
    if(family.outingDay===today())return toast('Heute wart ihr schon gemeinsam unterwegs.');
    const park=COUNCIL.parkInfo();
    if(!park.ready)return toast('Baue zuerst den Nordlicht-Freizeitpark.');
    closePanel();
    directGuideTravel(park.pos,()=>{
      family.outingDay=today();S.energy=Math.min(100,(S.energy||0)+15);needs();save();
      panel('<h2>🧺 Familienpicknick</h2><p class="say">Ihr teilt Gipfeli, schaut den Wagen am Riesenrad zu und plant den nächsten Ausflug.</p><button class="btn" data-close>Weiter</button>');
    });
  };
  p.querySelector('[data-read]')?.addEventListener('click',()=>{
    family.readings=(family.readings||0)+1;save();
    toast('📚 Sternchen hört dir gespannt zu.');
  });
}
function friendUp(name, n) { S.fr = S.fr || {}; const a = S.fr[name] || 0; S.fr[name] = Math.min(10, a + n); if (Math.floor(S.fr[name] / 5) > Math.floor(a / 5)) { toast('💛 ' + name + ' ist jetzt ' + (S.fr[name] >= 10 ? 'dein bester Freund!' : 'ein guter Freund!') + ' +20 🍬', 3200); addCandy(20); } }
const GIFTS = [['zimt', '🍪 Zimtsterne', 4], ['kakao', '☕ Kakao', 6], ['blume', '💐 Eisblume', 3], ['holz', '🪵 3 Holzscheite', 0]];
function favGift(name) { return GIFTS[hashS(name) % GIFTS.length][0]; }
function giftHtml(n) { const d = n.d.n, done = (S.gifted || {})[d] === today(); if (done) return `<p style="font-size:.8rem;opacity:.75">🎁 Heute hast du ${d} schon etwas geschenkt.</p>`; return `<div class="sw" style="flex-wrap:wrap">${GIFTS.map(([k, l, c]) => k === 'holz' ? ((S.wood || 0) >= 3 ? `<button class="opt" data-gift="${k}">${l}</button>` : '') : `<button class="opt" data-gift="${k}">${l} · ${c} 🍬</button>`).join('')}</div>`; }
function giveGift(n, k) {
  const g = GIFTS.find(x => x[0] === k), d = n.d.n; if (!g) return;
  if (k === 'holz') { if ((S.wood || 0) < 3) return; S.wood -= 3; } else { if (S.candy < g[2]) { toast('Zu wenig Zuckerstangen.'); return; } addCandy(-g[2]); }
  S.gifted = S.gifted || {}; S.gifted[d] = today(); const fav = favGift(d) === k;
  friendUp(d, fav ? 3 : 2); sfx(fav ? 'rank' : 'coin'); say(n, fav ? 'Mein Lieblingsgeschenk! 😍' : 'Oh, danke schön!'); n.hitT = 0; P.cheer = 1;
  FX.emit(n.m.position.clone().setY(n.m.position.y + 1.6), 18, { speed: 1.5, life: 1.2, size: .35, glow: 1, color: 0xff6a9a, grav: -1 });
  toast(fav ? '😍 Genau das wollte ' + d + '! (+3 💛)' : '🎁 ' + d + ' freut sich! (+2 💛)', 2600); save();
}
// Tägliche Wünsche der Bewohner
const WISH_SPOTS = [[38, 60, 'beim Café'], [-58, 30, 'beim Eissee'], [60, -20, 'beim Doktor'], [-40, -30, 'bei der Bibliothek'], [10, -60, 'hinter der Akademie'], [-70, 60, 'in der Neustadt'], [96, 8, 'beim Weihnachtsmarkt'], [0, 100, 'beim Wichtel-Markt']];
function wishes() {
  const td = today(); if (S.req && S.req.date === td) return S.req.list;
  const pool = NPCS.filter(d => !STORYN.has(d.n) && npcBy(d.n)).map(d => d.n), h = hashS(td), list = [];
  for (let i = 0; i < 3 && pool.length > 1; i++) { const n = pool.splice((h * (i + 3)) % pool.length, 1)[0], k = ['wood', 'lost', 'letter'][(h + i) % 3];
    const w = { n, k, st: 'new' }; if (k === 'wood') w.need = 3 + (h + i) % 4; if (k === 'lost') { const sp = WISH_SPOTS[(h + i * 3) % WISH_SPOTS.length]; w.spot = [sp[0] + (h % 5) - 2, sp[1] + (h % 7) - 3]; w.where = sp[2]; w.item = ['Schal', 'Handschuh', 'Mütze'][(h + i) % 3]; } if (k === 'letter') w.to = pool[(h + i * 7) % pool.length]; list.push(w); }
  S.req = { date: td, list }; save(); return list;
}
const WISHV = { mesh: null, marks: new Map() };
function wishFor(name) { return wishes().find(w => w.n === name && w.st !== 'done') || null; }
function wishTalk(n) {
  const w = wishFor(n.d.n), d = n.d.n; if (!w) return false;
  const ok = (txt, rew) => { panel(`<h2>${d}</h2><p class="say">«${txt}»</p><button class="btn" data-close>Gern geschehen!</button>`); w.st = 'done'; addCandy(rew); addXP(rew); friendUp(d, 3); sfx('rank'); P.cheer = 1; toast('✅ Wunsch erfüllt: +' + rew + ' 🍬 · +3 💛', 3000); save(); };
  if (w.k === 'wood') { if (w.st === 'new') { w.st = 'open'; panel(`<h2>${d}</h2><p class="say">«Mein Ofen ist kalt. Kannst du mir ${w.need} Holzscheite bringen? Holz gibt es im Wald, eine Axt im Holzladen.»</p><button class="btn" data-close>Mach ich!</button>`); save(); return true; } if ((S.wood || 0) >= w.need) { S.wood -= w.need; ok('Wunderbar, jetzt wird es warm! Danke!', 10 + w.need * 3); return true; } panel(`<h2>${d}</h2><p class="say">«Hast du schon ${w.need} Holzscheite? Du hast erst ${S.wood || 0}.»</p><button class="btn" data-close>Bin dran!</button>`); return true; }
  if (w.k === 'lost') { if (w.st === 'new') { w.st = 'open'; panel(`<h2>${d}</h2><p class="say">«Ich habe meinen ${w.item} verloren! Irgendwo ${w.where}. Findest du ihn?»</p><button class="btn" data-close>Ich suche ihn!</button>`); save(); return true; } if (w.st === 'got') { ok('Mein ' + w.item + '! Du bist ein Schatz!', 22); return true; } panel(`<h2>${d}</h2><p class="say">«Mein ${w.item} liegt irgendwo ${w.where}. Der Pfeil zeigt dir die Richtung.»</p><button class="btn" data-close>Okay!</button>`); return true; }
  if (w.k === 'letter') { if (w.st === 'new') { w.st = 'open'; panel(`<h2>${d}</h2><p class="say">«Bringst du diesen Brief zu ${w.to}? Aber nicht reinschauen!»</p><button class="btn" data-close>Klar!</button>`); toast('✉️ Brief für ' + w.to + ' eingesteckt', 2200); save(); return true; } panel(`<h2>${d}</h2><p class="say">«Hast du den Brief schon zu ${w.to} gebracht?»</p><button class="btn" data-close>Gleich!</button>`); return true; }
  return false;
}
function letterTalk(n) { const w = wishes().find(x => x.k === 'letter' && x.st === 'open' && x.to === n.d.n); if (!w) return false; w.st = 'done'; panel(`<h2>${n.d.n}</h2><p class="say">«Ein Brief von ${w.n}? Für mich? Wie lieb! Sag danke von mir.»</p><button class="btn" data-close>Mach ich!</button>`); addCandy(18); addXP(18); friendUp(w.n, 2); friendUp(n.d.n, 2); sfx('rank'); toast('✅ Brief abgegeben: +18 🍬', 2600); save(); return true; }
function wishTarget() { const l = wishes(); const lo = l.find(w => w.k === 'lost' && w.st === 'open'); if (lo) return { txt: '🧣 Such den ' + lo.item + ' von ' + lo.n + ' ' + lo.where, pos: new THREE.Vector3(lo.spot[0], 0, lo.spot[1]) }; const le = l.find(w => w.k === 'letter' && w.st === 'open'); if (le) { const n = npcBy(le.to); if (n) return { txt: '✉️ Bring den Brief zu ' + le.to, pos: n.m.position }; } const g = l.find(w => w.k === 'lost' && w.st === 'got'); if (g) { const n = npcBy(g.n); if (n) return { txt: 'Bring den ' + g.item + ' zu ' + g.n, pos: n.m.position }; } return null; }
function updateWishes(dt) {
  if (P.scene !== village) return; const l = wishes();
  for (const w of l) { const n = npcBy(w.n); if (!n) continue; let mk = WISHV.marks.get(w.n); const show = w.st !== 'done' && n.m.visible;
    if (show && !mk) { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'); x.fillStyle = '#ffd27a'; x.beginPath(); x.arc(32, 32, 28, 0, 7); x.fill(); x.fillStyle = '#7a2a0a'; x.font = 'bold 44px system-ui'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(w.st === 'new' ? '!' : '…', 32, 34); const t = new THREE.CanvasTexture(c); mk = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthTest: false })); mk.scale.setScalar(.55); mk.position.y = 2.6; mk.renderOrder = 9; mk.userData.st = w.st; n.m.add(mk); WISHV.marks.set(w.n, mk); }
    if (mk && (!show || mk.userData.st !== w.st)) { n.m.remove(mk); WISHV.marks.delete(w.n); }
    if (mk) mk.position.y = 2.6 + Math.sin(T * 3) * .08; }
  const lo = l.find(w => w.k === 'lost' && w.st === 'open');
  if (lo) { if (!WISHV.mesh) { WISHV.mesh = storyMesh('hat'); WISHV.mesh.traverse(o => { if (o.isMesh && o.material.color && !o.material.transparent) { o.material = o.material.clone(); o.material.color.set(0xc4161c); } }); village.add(WISHV.mesh); } const x = lo.spot[0], z = lo.spot[1]; WISHV.mesh.position.set(x, W.H(x, z) + .5, z); WISHV.mesh.rotation.y += dt * 2;
    if (Math.hypot(P.pos.x - x, P.pos.z - z) < 1.6) { lo.st = 'got'; village.remove(WISHV.mesh); WISHV.mesh = null; sfx('star'); toast('🧣 Gefunden! Bring den ' + lo.item + ' zu ' + lo.n + '.', 3000); save(); } }
  else if (WISHV.mesh) { village.remove(WISHV.mesh); WISHV.mesh = null; }
}
function wishesHtml() { const l = wishes(); return '<p style="font-size:.8rem;text-align:left;margin:8px 2px 4px">🙋 Wünsche der Bewohner (jeden Tag neu):</p><ul class="bk-list">' + l.map(w => `<li class="${w.st === 'done' ? 'ok' : ''}">${w.st === 'done' ? '✅' : w.st === 'new' ? '❗' : '⏳'} <b>${w.n}</b>: ${w.k === 'wood' ? w.need + ' Holzscheite' : w.k === 'lost' ? w.item + ' finden (' + w.where + ')' : 'Brief zu ' + w.to}</li>`).join('') + '</ul>'; }

// ================= Verstecken spielen =================
const HIDE = { on: false, kids: [], t: 0, el: null, gig: 0 };
function hideSpots() { const out = []; for (const c of colliders) { if (c.top === undefined || c.top > 40 || c.hw < 2 || Math.hypot(c.x, c.z) > 75 || Math.hypot(c.x, c.z) < 12) continue; const a = Math.atan2(c.z, c.x); out.push([c.x + Math.cos(a) * (c.hd + 1.1), c.z + Math.sin(a) * (c.hd + 1.1)]); } for (const t of WOOD.trees) if (!t.gone && Math.hypot(t.x, t.z) < 80 && Math.hypot(t.x, t.z) > 15) out.push([t.x + 1.2, t.z + 1.2]); return out; }
function hideStart() {
  if (HIDE.on || SB.on || P.mode !== 'walk') return; const sp = hideSpots().sort(() => Math.random() - .5); if (sp.length < 4) return;
  HIDE.on = true; HIDE.t = 120; HIDE.kids = []; const looks = [['Pips', 'coatBlue', 0x30c0a0], ['Zeno', 'coatRed', 0x30c0a0], ['Max', 'coatBlue', 0xd8a62a], ['Linus', 'coatGreen', 0x2a4aa8]];
  for (let i = 0; i < 4; i++) { const [n, coat, hat] = looks[i], [x, z] = sp[i]; const m = MD.makeWichtel({ coat, hat, female: i % 2 }); m.scale.multiplyScalar(.82); m.position.set(x, W.H(x, z), z); m.rotation.y = Math.atan2(-x, -z) + Math.PI; village.add(m); HIDE.kids.push({ n, m, found: false }); const real = npcBy(n); if (real) real.scnHide = true; }
  HIDE.el = document.createElement('div'); HIDE.el.style.cssText = 'position:fixed;top:calc(env(safe-area-inset-top) + 64px);left:50%;transform:translateX(-50%);background:#0b1430cc;color:#fff;padding:6px 14px;border-radius:14px;font:700 .9rem system-ui;z-index:30;pointer-events:none'; document.body.appendChild(HIDE.el);
  sfx('bell'); toast('🙈 … 8, 9, 10! Ich komme! Finde die 4 Kinder (hinter Häusern und Tannen). Hör gut hin: sie kichern!', 5000);
}
function hideEnd(win) { HIDE.on = false; HIDE.kids.forEach(k => { village.remove(k.m); const r = npcBy(k.n); if (r) r.scnHide = false; }); const f = HIDE.kids.filter(k => k.found).length; HIDE.kids = []; if (HIDE.el) HIDE.el.remove(); HIDE.el = null; const r = f * 8 + (win ? 15 : 0); if (r) { addCandy(r); addXP(r); } S.hideWins = (S.hideWins || 0) + (win ? 1 : 0); toast(win ? '🎉 Alle gefunden! +' + r + ' 🍬' : '⏱ Zeit um! ' + f + ' von 4 gefunden. +' + r + ' 🍬', 4000); sfx(win ? 'rank' : 'ok'); save(); }
function updateHide(dt) {
  if (!HIDE.on) return; HIDE.t -= dt; if (P.scene !== village) return hideEnd(false);
  let nearest = 1e9;
  for (const k of HIDE.kids) { if (k.found) { k.m.position.y += dt * .8; k.m.rotation.y += dt * 8; MD.animateWichtel(k.m, dt, 0, { cheer: 1 }); continue; } const d = Math.hypot(P.pos.x - k.m.position.x, P.pos.z - k.m.position.z); nearest = Math.min(nearest, d); MD.animateWichtel(k.m, dt, 0, {});
    if (d < 2.6) { k.found = true; sfx('star'); P.cheer = 1; FX.emit(k.m.position.clone().setY(k.m.position.y + 1), 25, { speed: 2.5, life: 1, size: .35, glow: 1, color: 0xffd27a, grav: -1 }); toast('👀 ' + k.n + ' gefunden! «Mist, erwischt!»', 2000); setTimeout(() => { if (k.m.parent) village.remove(k.m); }, 1500); } }
  HIDE.gig -= dt; if (nearest < 16 && HIDE.gig <= 0) { HIDE.gig = 2.5 + nearest * .15; for (let i = 0; i < 3; i++) tone(900 + Math.random() * 300 + (16 - nearest) * 20, .06, 'triangle', .05 * (1 - nearest / 18), i * .09); }
  const left = HIDE.kids.filter(k => !k.found).length; if (HIDE.el) HIDE.el.innerHTML = `🙈 ${Math.ceil(HIDE.t)} s · noch ${left} versteckt ${nearest < 10 ? '🔥 ganz heiss!' : nearest < 20 ? '♨️ warm' : '❄️ kalt'}`;
  if (!left) hideEnd(true); else if (HIDE.t <= 0) hideEnd(false);
}

// ================= Geheimgänge =================
const SECRETS = [{ id: 'bib', a: [-50.5, -17.5], b: [REG.cave.x + 1.5, REG.cave.z + 1.5], name: 'Bibliothek ↔ Eishöhle' }, { id: 'brunnen', a: [-6.5, 6.5], b: [SPEICHER.x - 5, SPEICHER.z + 4], name: 'Dorfplatz ↔ Geschenke-Speicher' }, { id: 'knorz', a: [KNORZ.x + 3.5, KNORZ.z - 5], b: [INSEL.x + 13.5, INSEL.z - 6], name: 'Knorz’ Keller ↔ Eissee' }];
const SECM = [];
function buildSecrets() {
  const stone = new THREE.MeshStandardMaterial({ map: MD.T.stone, color: 0x8a8f9a, roughness: .95 }), rune = new THREE.MeshStandardMaterial({ color: 0x6fd6ff, emissive: 0x3ab0ff, emissiveIntensity: 0, transparent: true, opacity: .9 });
  for (const s of SECRETS) for (const end of ['a', 'b']) { const pv = new THREE.Vector3(s[end][0], 0, s[end][1]); for (let i = 0; i < 4; i++) collide(pv, colliders, circles, 1.1); s[end] = [pv.x, pv.z]; const [x, z] = s[end]; const g = new THREE.Group(); const slab = new THREE.Mesh(new THREE.CylinderGeometry(.75, .8, .12, 8), stone); g.add(slab); const r = new THREE.Mesh(new THREE.TorusGeometry(.45, .04, 6, 20), rune.clone()); r.rotation.x = Math.PI / 2; r.position.y = .07; g.add(r); g.position.set(x, W.H(x, z) + .02, z); village.add(g); SECM.push({ s, end, g, rune: r.material }); }
}
function secretNear() { for (const e of SECM) { const d = Math.hypot(P.pos.x - e.g.position.x, P.pos.z - e.g.position.z); if (d < 1.4) return { t: 'secret', e, label: (S.secrets || []).includes(e.s.id) ? '🕳️ Geheimgang: ' + e.s.name : '🕳️ Komische Steinplatte … hineinklettern?' }; } return null; }
function useSecret(e) { const to = e.s[e.end === 'a' ? 'b' : 'a']; S.secrets = S.secrets || []; const neu = !S.secrets.includes(e.s.id); fade(() => { P.pos.set(to[0] + 1.6, 0, to[1] + 1.6); P.pos.y = W.H(P.pos.x, P.pos.z); P.vel.set(0, 0, 0); }); sfx('pop'); try { noiseBurst(.5, 300, .3); } catch (er) { } if (neu) { S.secrets.push(e.s.id); addCandy(15); addXP(20); setTimeout(() => toast('🗝️ Geheimgang entdeckt: ' + e.s.name + '! (' + S.secrets.length + '/' + SECRETS.length + ') +15 🍬', 4000), 600); } else setTimeout(() => toast('🕳️ ' + e.s.name, 1600), 600); save(); }
function updateSecrets() { for (const e of SECM) { const d = Math.hypot(P.pos.x - e.g.position.x, P.pos.z - e.g.position.z); e.rune.emissiveIntensity = d < 6 ? (1 - d / 6) * 2.2 + Math.sin(T * 4) * .3 : 0; e.rune.opacity = d < 6 ? .9 : .15; } }
buildSecrets();

// ================= Bauernhof (Osten) und Bahnhof (Süden) =================
const FARM = new THREE.Vector3(150, 0, 40), STATION = new THREE.Vector3(-25, 0, 145);
const FA = { cows: [], hens: [], eggs: [], pen: { x: FARM.x - 14, z: FARM.z + 2, w: 16, d: 12 } };
function cowMesh(i) { const g = new THREE.Group(), white = new THREE.MeshStandardMaterial({ color: 0xf2efe8, roughness: .9 }), dark = new THREE.MeshStandardMaterial({ color: i % 2 ? 0x2a2420 : 0x7a4a2a, roughness: .9 }), pink = new THREE.MeshStandardMaterial({ color: 0xe8a8a0, roughness: .8 });
  const body = new THREE.Mesh(MD.roundBox(1.1, 1, 2.1, .3), white); body.position.y = 1.15; g.add(body);
  for (let k = 0; k < 4; k++) { const sp = new THREE.Mesh(new THREE.SphereGeometry(.28 + (k % 2) * .1, 10, 8), dark); sp.scale.set(1, .9, 1.3); sp.position.set((k % 2 ? .45 : -.45), 1.2 + (k > 1 ? .2 : 0), -.6 + k * .4); g.add(sp); }
  const head = new THREE.Mesh(MD.roundBox(.6, .6, .75, .2), white); head.position.set(0, 1.5, 1.35); g.add(head); const snout = new THREE.Mesh(MD.roundBox(.5, .32, .3, .12), pink); snout.position.set(0, 1.35, 1.75); g.add(snout);
  for (const s of [-1, 1]) { const horn = new THREE.Mesh(new THREE.ConeGeometry(.06, .25, 6), new THREE.MeshStandardMaterial({ color: 0xe8e0c8 })); horn.position.set(s * .25, 1.9, 1.25); horn.rotation.z = -s * .5; g.add(horn); const eye = new THREE.Mesh(new THREE.SphereGeometry(.05, 6, 5), new THREE.MeshStandardMaterial({ color: 0x111111 })); eye.position.set(s * .2, 1.6, 1.72); g.add(eye); }
  const legs = []; for (const [x, z] of [[-.4, .8], [.4, .8], [-.4, -.8], [.4, -.8]]) { const l = new THREE.Mesh(new THREE.CylinderGeometry(.1, .09, .7, 6), white); l.position.set(x, .35, z); g.add(l); legs.push(l); }
  const bell = new THREE.Mesh(new THREE.SphereGeometry(.12, 8, 6), new THREE.MeshStandardMaterial({ color: 0xd8a62a, metalness: .8, roughness: .3 })); bell.position.set(0, 1.05, 1.15); g.add(bell);
  g.traverse(o => { if (o.isMesh) o.castShadow = true; }); g.userData.legs = legs; return g; }
function henMesh() { const g = new THREE.Group(), f = new THREE.MeshStandardMaterial({ color: [0xf4f0e8, 0xb0703a, 0x3a2a20][Math.floor(Math.random() * 3)], roughness: .9 }); const b = new THREE.Mesh(new THREE.SphereGeometry(.22, 10, 8), f); b.scale.set(1, .9, 1.2); b.position.y = .3; g.add(b); const h = new THREE.Mesh(new THREE.SphereGeometry(.12, 8, 6), f); h.position.set(0, .5, .2); g.add(h); const c = new THREE.Mesh(new THREE.BoxGeometry(.04, .08, .12), new THREE.MeshStandardMaterial({ color: 0xd8202a })); c.position.set(0, .63, .2); g.add(c); const bk = new THREE.Mesh(new THREE.ConeGeometry(.04, .1, 5), new THREE.MeshStandardMaterial({ color: 0xf0b020 })); bk.rotation.x = Math.PI / 2; bk.position.set(0, .5, .34); g.add(bk); g.traverse(o => { if (o.isMesh) o.castShadow = true; }); return g; }
function buildFarm() {
  clearTreesAround(FARM, 26);
  const barn = hutMesh({ w: 10, d: 7, h: 5, col: 0xc8584a, roof: 0x5a2a1a, sign: 'Bauernhof', door: 0x6a3a22 }); placeProp(barn, FARM, 10, 7, 5);
  const P0 = FA.pen, fm = new THREE.MeshStandardMaterial({ map: MD.T.wood, color: 0xb08a5a, roughness: .9 });
  const post = (x, z) => { const p = new THREE.Mesh(new THREE.BoxGeometry(.14, 1.1, .14), fm); p.position.set(x, W.H(x, z) + .55, z); p.castShadow = true; village.add(p); };
  const rail = (x1, z1, x2, z2) => { const L = Math.hypot(x2 - x1, z2 - z1); for (const y of [.45, .9]) { const r = new THREE.Mesh(new THREE.BoxGeometry(.08, .1, L), fm); r.position.set((x1 + x2) / 2, W.H(x1, z1) + y, (z1 + z2) / 2); r.rotation.y = Math.atan2(x2 - x1, z2 - z1); village.add(r); } const n = Math.ceil(L / 2); for (let i = 0; i <= n; i++) post(x1 + (x2 - x1) * i / n, z1 + (z2 - z1) * i / n); };
  const x0 = P0.x - P0.w / 2, x1 = P0.x + P0.w / 2, z0 = P0.z - P0.d / 2, z1 = P0.z + P0.d / 2;
  rail(x0, z0, x1, z0); rail(x0, z1, x1, z1); rail(x0, z0, x0, P0.z - 1.5); rail(x0, P0.z + 1.5, x0, z1); rail(x1, z0, x1, z1);
  const wallC = (x, z, hw, hd) => colliders.push({ x, z, hw, hd, ry: 0, top: W.H(x, z) + 1 }); wallC(P0.x, z0, P0.w / 2, .1); wallC(P0.x, z1, P0.w / 2, .1); wallC(x1, P0.z, .1, P0.d / 2); wallC(x0, (z0 + P0.z - 1.5) / 2, .1, (P0.z - 1.5 - z0) / 2); wallC(x0, (z1 + P0.z + 1.5) / 2, .1, (z1 - P0.z - 1.5) / 2);
  for (let i = 0; i < 3; i++) { const c = cowMesh(i); const x = P0.x - 4 + i * 4, z = P0.z + (i % 2 ? 2 : -2); c.position.set(x, W.H(x, z), z); c.rotation.y = i; village.add(c); FA.cows.push({ m: c, t: null, wait: Math.random() * 4, milkT: 0 }); }
  for (let i = 0; i < 6; i++) { const h = henMesh(); const x = FARM.x + 8 + Math.random() * 6, z = FARM.z - 8 + Math.random() * 6; h.position.set(x, W.H(x, z), z); village.add(h); FA.hens.push({ m: h, t: null, wait: Math.random() * 3 }); }
  for (let i = 0; i < 6; i++) { const hb = MD.makeHay(); const x = FARM.x - 6 + (i % 3) * 1.3, z = FARM.z + 7 + Math.floor(i / 3) * 1.2; hb.position.set(x, W.H(x, z) + Math.floor(i / 3) * 0, z); village.add(hb); }
  circles.push({ x: FARM.x - 4.7, z: FARM.z + 7.6, r: 2 });
  // Bahnhof mit Gleis und dem Wichtel-Express
  clearTreesAround(STATION, 22);
  const st = hutMesh({ w: 9, d: 5, h: 4, col: 0xe8d8b0, roof: 0x2a3e6a, sign: 'Bahnhof Wichteldorf', door: 0x2a4a2a }); placeProp(st, STATION, 9, 5, 4);
  const ry = Math.atan2(-STATION.x, -STATION.z), fx = Math.sin(ry), fz = Math.cos(ry), px = -fz, pz = fx; // vorne zum Dorf, Gleis quer davor
  const tx = STATION.x + fx * 9, tz = STATION.z + fz * 9; FA.track = { x: tx, z: tz, px, pz, ry };
  const plat = new THREE.Mesh(MD.roundBox(24, .4, 3, .05), new THREE.MeshStandardMaterial({ map: MD.T.stone, roughness: .9 })); plat.position.set(STATION.x + fx * 6, W.H(STATION.x, STATION.z) + .2, STATION.z + fz * 6); plat.rotation.y = ry + Math.PI / 2; plat.receiveShadow = true; village.add(plat);
  const railM = new THREE.MeshStandardMaterial({ color: 0x8a8e94, metalness: .8, roughness: .35 }), sleeper = new THREE.MeshStandardMaterial({ map: MD.T.wood, color: 0x6a4a30 });
  for (const s of [-.7, .7]) { const r = new THREE.Mesh(new THREE.BoxGeometry(.1, .12, 120), railM); r.position.set(tx + fx * s, W.H(tx, tz) + .1, tz + fz * s); r.rotation.y = ry + Math.PI / 2; village.add(r); }
  for (let i = -30; i <= 30; i++) { const sl = new THREE.Mesh(new THREE.BoxGeometry(2, .08, .3), sleeper); const x = tx + px * i * 2, z = tz + pz * i * 2; sl.position.set(x, W.H(x, z) + .04, z); sl.rotation.y = ry; village.add(sl); }
  const loco = new THREE.Group(), red = new THREE.MeshStandardMaterial({ color: 0xa8141a, metalness: .3, roughness: .4 }), blk = new THREE.MeshStandardMaterial({ color: 0x1a1a1e, metalness: .4, roughness: .5 }), gold = new THREE.MeshStandardMaterial({ color: 0xd8a62a, metalness: .8, roughness: .3 });
  const boiler = new THREE.Mesh(new THREE.CylinderGeometry(.75, .75, 3.6, 18), red); boiler.rotation.x = Math.PI / 2; boiler.position.set(0, 1.5, .6); loco.add(boiler); const cab = new THREE.Mesh(MD.roundBox(1.8, 2, 1.6, .1), red); cab.position.set(0, 1.8, -1.7); loco.add(cab); const roofC = new THREE.Mesh(MD.roundBox(2, .15, 1.9, .05), blk); roofC.position.set(0, 2.85, -1.7); loco.add(roofC);
  const chim = new THREE.Mesh(new THREE.CylinderGeometry(.22, .3, .9, 12), blk); chim.position.set(0, 2.5, 1.8); loco.add(chim); const lamp = new THREE.Mesh(new THREE.SphereGeometry(.2, 10, 8), new THREE.MeshStandardMaterial({ color: 0xfff2c0, emissive: 0xffd070, emissiveIntensity: 3 })); lamp.position.set(0, 1.7, 2.45); loco.add(lamp);
  for (const z of [-1.4, 0, 1.4]) for (const s of [-.75, .75]) { const w = new THREE.Mesh(new THREE.CylinderGeometry(.45, .45, .15, 16), blk); w.rotation.z = Math.PI / 2; w.position.set(s, .5, z); loco.add(w); }
  const band = new THREE.Mesh(new THREE.TorusGeometry(.76, .05, 6, 20), gold); band.position.set(0, 1.5, 1.2); loco.add(band);
  for (let k = 0; k < 2; k++) { const car = new THREE.Group(); const cb = new THREE.Mesh(MD.roundBox(1.8, 1.8, 3.6, .15), new THREE.MeshStandardMaterial({ color: k ? 0x2a5a3a : 0x2a4a7a, roughness: .6 })); cb.position.y = 1.5; car.add(cb); for (const s of [-1, 1]) for (let j = 0; j < 3; j++) { const w2 = new THREE.Mesh(new THREE.PlaneGeometry(.7, .6), new THREE.MeshStandardMaterial({ color: 0x3a2a1a, emissive: 0xffc070, emissiveIntensity: 1.2 })); w2.position.set(s * .91, 1.8, -1.1 + j * 1.1); w2.rotation.y = s * Math.PI / 2; car.add(w2); } for (const z of [-1.2, 1.2]) for (const s of [-.75, .75]) { const w = new THREE.Mesh(new THREE.CylinderGeometry(.35, .35, .12, 12), blk); w.rotation.z = Math.PI / 2; w.position.set(s, .4, z); car.add(w); } car.position.z = -4.4 - k * 4; loco.add(car); }
  loco.traverse(o => { if (o.isMesh) o.castShadow = true; }); FA.loco = loco; FA.chim = chim; village.add(loco); FA.trainU = 0;
  const board = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 1.1), new THREE.MeshBasicMaterial({ map: signTex('Wichtel-Express', '#0a1a3a', '#ffd27a') })); board.position.set(STATION.x + fx * 4.2 + px * 3.5, W.H(STATION.x, STATION.z) + 2.6, STATION.z + fz * 4.2 + pz * 3.5); board.rotation.y = ry; village.add(board); FA.board = board;
}
function trainPos(u) { const T0 = FA.track; return [T0.x + T0.px * u, T0.z + T0.pz * u]; }
function updateFarm(dt) {
  if (P.scene !== village || !FA.loco) return;
  const P0 = FA.pen;
  for (const c of FA.cows) { const m = c.m; c.milkT = Math.max(0, c.milkT - dt); if (c.wait > 0) { c.wait -= dt; m.userData.legs.forEach(l => l.rotation.x *= .9); continue; } if (!c.t) c.t = new THREE.Vector3(P0.x + (Math.random() - .5) * (P0.w - 3), 0, P0.z + (Math.random() - .5) * (P0.d - 3)); const to = c.t.clone().sub(m.position); to.y = 0; const L = to.length(); if (L < .4) { c.t = null; c.wait = 4 + Math.random() * 8; if (Math.random() < .3 && Math.hypot(P.pos.x - m.position.x, P.pos.z - m.position.z) < 25) { tone(110, .6, 'sawtooth', .04); tone(98, .8, 'sawtooth', .03, .3); } continue; } to.normalize(); m.position.addScaledVector(to, dt * .7); m.position.y = W.H(m.position.x, m.position.z); m.rotation.y += Math.atan2(Math.sin(Math.atan2(to.x, to.z) - m.rotation.y), Math.cos(Math.atan2(to.x, to.z) - m.rotation.y)) * Math.min(1, dt * 2); m.userData.legs.forEach((l, i) => l.rotation.x = Math.sin(T * 5 + i * 1.6) * .35); }
  for (const h of FA.hens) { const m = h.m; if (h.wait > 0) { h.wait -= dt; m.rotation.x = Math.max(0, Math.sin(T * 9 + m.position.x)) * .5; continue; } m.rotation.x = 0; if (!h.t) h.t = new THREE.Vector3(FARM.x + 7 + Math.random() * 8, 0, FARM.z - 10 + Math.random() * 8); const to = h.t.clone().sub(m.position); to.y = 0; const L = to.length(); if (L < .3) { h.t = null; h.wait = 1 + Math.random() * 4; continue; } to.normalize(); const d = Math.hypot(P.pos.x - m.position.x, P.pos.z - m.position.z); m.position.addScaledVector(to, dt * (d < 3 ? 3.5 : 1.4)); m.position.y = W.H(m.position.x, m.position.z) + Math.abs(Math.sin(T * 14)) * .05; m.rotation.y = Math.atan2(to.x, to.z); }
  S.farm = S.farm && S.farm.d === today() ? S.farm : { d: today(), eggs: 0, milk: 0 };
  if (FA.eggs.length + S.farm.eggs < 4 && !FA.spawned) { FA.spawned = true; for (let i = S.farm.eggs; i < 4; i++) { const e = new THREE.Mesh(new THREE.SphereGeometry(.12, 10, 8), new THREE.MeshStandardMaterial({ color: 0xf4ead8, roughness: .6 })); e.scale.y = 1.3; const x = FARM.x + 7 + Math.random() * 8, z = FARM.z - 10 + Math.random() * 8; e.position.set(x, W.H(x, z) + .14, z); village.add(e); FA.eggs.push(e); } }
  for (const e of [...FA.eggs]) if (Math.hypot(P.pos.x - e.position.x, P.pos.z - e.position.z) < 1.1) { village.remove(e); FA.eggs.splice(FA.eggs.indexOf(e), 1); S.farm.eggs++; S.fridge = S.fridge || {}; S.fridge.eier = (S.fridge.eier || 0) + 1; addCandy(2); sfx('coin'); toast('🥚 Frisches Ei! (' + S.farm.eggs + '/4 heute) – liegt jetzt in deinem Kühlschrank.', 2200); save(); }
  // Zug: steht am Bahnsteig, fährt bei Abfahrt des Wichtel-Express weg und kommt wieder
  const left = nextExpress() - Date.now(); FA.trainTgt = left < 8000 ? 140 : left > EXPRESS_MS - 25000 ? -140 : 0; if (FA.trainTgt === -140 && FA.trainU > 100) FA.trainU = -140;
  const du = FA.trainTgt - FA.trainU; FA.trainU += Math.sign(du) * Math.min(Math.abs(du), dt * (Math.abs(du) > 20 ? 16 : 4 + Math.abs(du) * .5));
  const [lx, lz] = trainPos(FA.trainU); FA.loco.position.set(lx, W.H(lx, lz) + .15, lz); FA.loco.rotation.y = Math.atan2(FA.track.px, FA.track.pz);
  if (Math.random() < dt * (Math.abs(du) > 1 ? 14 : 3)) FX.emit(FA.chim.getWorldPosition(new THREE.Vector3()).setY(FA.loco.position.y + 3.1), 1, { speed: .7, life: 2, size: 1, color: 0xe8eef4, grav: -1.2 });
  if (Math.abs(du) > 1 && Math.random() < dt * 2 && Math.hypot(P.pos.x - lx, P.pos.z - lz) < 60) { tone(523, .25, 'square', .03); tone(659, .25, 'square', .025, .02); }
  FA.boardT = (FA.boardT || 0) - dt; if (FA.boardT <= 0) { FA.boardT = 1; const ed = expressDest(); FA.board.material.map = signTex('→ ' + ed.name + ' ' + mmss(left), '#0a1a3a', '#ffd27a'); FA.board.material.needsUpdate = true; }
}
function farmNear() {
  for (const c of FA.cows) if (Math.hypot(P.pos.x - c.m.position.x, P.pos.z - c.m.position.z) < 2.6) return { t: 'cow', c, label: S.farm && S.farm.milk >= 3 ? '🐄 Die Kühe sind für heute gemolken' : '🥛 Kuh melken' };
  if (FA.track) { const fr = front(STATION, 6.2); if (Math.hypot(P.pos.x - fr[0], P.pos.z - fr[1]) < 4) return { t: 'train', label: '🚂 Auf den Wichtel-Express warten (' + expressDest().name + ', ' + mmss(nextExpress() - Date.now()) + ')' }; }
  return null;
}
function milkCow(c) { S.farm = S.farm && S.farm.d === today() ? S.farm : { d: today(), eggs: 0, milk: 0 }; if (S.farm.milk >= 3) { toast('🐄 Muuuh. Morgen wieder!'); return; } if (c.milkT > 0) { toast('Die Kuh braucht eine Pause. Versuch eine andere!'); return; } c.milkT = 30; c.wait = 3; S.farm.milk++; S.fridge = S.fridge || {}; S.fridge.milch = (S.fridge.milch || 0) + 1; addCandy(3); addXP(3); P.throwT = .35; sfx('pop'); tone(98, .7, 'sawtooth', .05); FX.emit(c.m.position.clone().setY(c.m.position.y + .5), 10, { speed: 1, life: .6, size: .2, color: 0xffffff, grav: 4 }); toast('🥛 Frische Milch! (' + S.farm.milk + '/3 heute) – ab in den Kühlschrank.', 2400); save(); }
buildFarm();

// Schnee sammelt sich bei Schneefall auf Mütze und Schultern, drinnen oder beim Rennen fällt er ab
const SNOWF = { k: 0, t: 0 };
function snowOnFigures(dt) {
  const out = P.scene === village && P.mode !== 'inside' && !IN, kind = WX.kind, rate = kind === 'sturm' ? 1 / 25 : kind === 'schnee' ? 1 / 50 : kind === 'leicht' ? 1 / 110 : 0;
  if (out && rate) SNOWF.k = Math.min(1, SNOWF.k + dt * rate * (P.speed > 7 ? .3 : 1)); else SNOWF.k = Math.max(0, SNOWF.k - dt * (IN || P.mode === 'inside' ? .25 : .03));
  if (P.vy > 5 && SNOWF.k > .3) { SNOWF.k *= .6; FX.emit(P.pos.clone().setY(P.pos.y + 1.6), 14, { speed: 1.5, life: .7, size: .25, grav: 4 }); }
  if (P.mode !== 'fly') CH.setSnow(player, SNOWF.k);
  SNOWF.t -= dt; if (SNOWF.t > 0) return; SNOWF.t = .5; const nk = out && rate ? Math.min(1, .25 + SNOWF.k * .8) : 0;
  for (const n of npcs) if (n.m.visible && n.m.position.distanceTo(P.pos) < 35) CH.setSnow(n.m, n.d.stay || !rate ? nk * .6 : nk);
}
// ================= Neustadt Süd: Einkaufszentrum, Bank, Polizeiposten, Juwelier =================
const POLHQ = { cars: [] };
// Leistung: statische Gruppen zusammenführen und weit entfernte Dinge ausblenden
function bake(g, keep = []) { keep.forEach(o => { if (o) o.userData.keep = true; }); g.traverse(o => { if (o.isLight || o.isSkinnedMesh || o.isSprite) o.userData.keep = true; }); const par = g.parent; const out = W.mergeStatic(g); out.position.copy(g.position); out.rotation.copy(g.rotation); out.scale.copy(g.scale); if (par) { par.remove(g); par.add(out); } return out; }
const LODS = []; let lodT = 0;
function lod(o, x, z, r = 190) { LODS.push({ o, x, z, r }); return o; }
function updateLod(dt, force) { if (!force && performance.now() < lodT) return; lodT = performance.now() + 400; const px = P.pos.x, pz = P.pos.z, inV = P.scene === village; let n = 0; for (const L of LODS) { const v = inV && Math.hypot(px - L.x, pz - L.z) < L.r; if (L.o.visible !== v) { L.o.visible = v; n++; } } return [n, inV, px, pz]; }
const NEU = { mall: new THREE.Vector3(8, 0, 166), bank: new THREE.Vector3(50, 0, 150), polizei: new THREE.Vector3(-62, 0, 150), juwelier: new THREE.Vector3(-90, 0, 146) };
// Aussenansicht Einkaufszentrum: Glasfront, Leuchtschrift, zwei Stockwerke
function mallMesh(o) { const g = new THREE.Group(), M = (c, x = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: .6, ...x });
  const body = new THREE.Mesh(new THREE.BoxGeometry(o.w, o.h, o.d), M(0xe8e4dc, { roughness: .8 })); body.position.y = o.h / 2; g.add(body);
  const glassM = M(0x9ac8e8, { roughness: .05, metalness: .6, emissive: 0x3a5a7a, emissiveIntensity: .35 });
  for (const lv of [0, 1]) { const gl = new THREE.Mesh(new THREE.PlaneGeometry(o.w - 4, 3.4), glassM); gl.position.set(0, 1.3 + lv * 5 + 1.7, o.d / 2 + .02); g.add(gl); for (let i = -9; i <= 9; i++) { const f = new THREE.Mesh(new THREE.BoxGeometry(.12, 3.4, .1), M(0x6a7078, { metalness: .8 })); f.position.set(i * (o.w - 4) / 18, 1.3 + lv * 5 + 1.7, o.d / 2 + .05); g.add(f); } }
  const band = new THREE.Mesh(new THREE.BoxGeometry(o.w + .4, .6, o.d + .4), M(0x2a3a5a)); band.position.y = 5.2; g.add(band); const top = new THREE.Mesh(new THREE.BoxGeometry(o.w + .6, .5, o.d + .6), M(0x2a3a5a)); top.position.y = o.h; g.add(top);
  const ent = new THREE.Mesh(new THREE.BoxGeometry(8, 4.2, 2.2), M(0xd8d4cc)); ent.position.set(0, 2.1, o.d / 2 + 1.1); g.add(ent); const dg = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 3), glassM); dg.position.set(0, 1.5, o.d / 2 + 2.22); g.add(dg);
  const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 160; const c = cv.getContext('2d'); c.fillStyle = '#0a1a3a'; c.fillRect(0, 0, 1024, 160); c.fillStyle = '#ffd27a'; c.font = 'bold 110px system-ui,sans-serif'; c.textAlign = 'center'; c.fillText('★ NORDSTERN CENTER', 512, 118); const tx = new THREE.CanvasTexture(cv); tx.colorSpace = THREE.SRGBColorSpace;
  const sg = new THREE.Mesh(new THREE.PlaneGeometry(18, 2.8), new THREE.MeshStandardMaterial({ map: tx, emissive: 0xffffff, emissiveMap: tx, emissiveIntensity: .9 })); sg.position.set(0, o.h - 1.8, o.d / 2 + .08); g.add(sg);
  for (const s of [-1, 1]) { const st = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.2, o.h + 3, 24), M(0x2a3a5a)); st.position.set(s * (o.w / 2 - 1.2), (o.h + 3) / 2, o.d / 2 - 1.2); g.add(st); const star = new THREE.Mesh(new THREE.OctahedronGeometry(1), M(0xffd27a, { emissive: 0xffc040, emissiveIntensity: 2 })); star.position.set(s * (o.w / 2 - 1.2), o.h + 4.2, o.d / 2 - 1.2); g.add(star); }
  g.traverse(x => { if (x.isMesh) { x.castShadow = true; x.receiveShadow = true; } }); return g; }
function mallParking(p, ry, o) { const fx = Math.sin(ry), fz = Math.cos(ry), sx = Math.cos(ry), sz = -Math.sin(ry), M = (c) => new THREE.MeshStandardMaterial({ color: c, roughness: .9 });
  const cols = [0xc4161c, 0x2a6ad8, 0xf2f2f2, 0x1a1a1a, 0x2f8a4e, 0xf2d21a];
  for (let i = -7; i <= 7; i++) { if (Math.abs(i) < 2) continue; for (const row of [0]) { const f = o.d / 2 + 6 + row * 6, s = i * 2.6, x = p.x + fx * f + sx * s, z = p.z + fz * f + sz * s; const ln = new THREE.Mesh(new THREE.PlaneGeometry(.12, 4.6), new THREE.MeshBasicMaterial({ color: 0xffffff })); ln.rotation.x = -Math.PI / 2; ln.rotation.z = -ry; ln.position.set(x + sx * 1.3, W.H(x, z) + .04, z + sz * 1.3); village.add(ln);
      if ((i * 7 + 3) % 3) { const car = new THREE.Group(); const b = new THREE.Mesh(MD.roundBox(1.7, .7, 3.6, .25), M(cols[(i + 9) % 6])); b.position.y = .6; car.add(b); const cab = new THREE.Mesh(MD.roundBox(1.5, .6, 1.9, .2), new THREE.MeshStandardMaterial({ color: 0x223040, roughness: .1, metalness: .6 })); cab.position.set(0, 1.2, -.2); car.add(cab); for (const a of [-1, 1]) for (const b2 of [-1.2, 1.2]) { const w = new THREE.Mesh(new THREE.CylinderGeometry(.33, .33, .25, 14), M(0x111111)); w.rotation.z = Math.PI / 2; w.position.set(a * .85, .33, b2); car.add(w); } car.position.set(x, W.H(x, z), z); car.rotation.y = ry; car.traverse(m => { if (m.isMesh) m.castShadow = true; }); (NEU.park || (NEU.park = new THREE.Group())).add(car); colliders.push({ x, z, hw: .9, hd: 1.85, ry, top: W.H(x, z) + 1.5 }); } } }
  clearTreesAround(new THREE.Vector3(p.x + fx * (o.d / 2 + 6), 0, p.z + fz * (o.d / 2 + 6)), 20); if (NEU.park) { village.add(NEU.park); lod(bake(NEU.park), p.x, p.z, 200); } }
function buildNeustadt() {
  const defs = [['mall', 'Nordstern Center', { w: 40, d: 24, h: 11, col: 0xe8e0d0, roof: 0x2a3a5a, sign: 'Einkaufszentrum', door: 0x2a4a6a }], ['bank', 'Wichtelbank', { w: 13, d: 9, h: 9, col: 0xf0e8d8, roof: 0x5a2a1a, sign: 'Wichtelbank', door: 0x3a2a1a }], ['polizei', 'Polizei-Hauptquartier', { w: 15, d: 9, h: 8, col: 0xdfe8f4, roof: 0x1a2a5a, sign: 'POLIZEI', door: 0x1a3a7a }], ['juwelier', 'Juwelier Funkel', { w: 7, d: 6, h: 4.2, col: 0x2a2a3a, roof: 0x8a6a1a, sign: 'Juwelier', door: 0xb08a2a }]];
  for (const [id, name, o] of defs) { const p = NEU[id]; clearTreesAround(p, Math.max(o.w, o.d) + 4); let m = id === 'mall' ? mallMesh(o) : id === 'polizei' ? policeMesh(o) : id === 'bank' ? bankMesh(o) : id === 'juwelier' ? fancyShop(o, 'woodBlue') : hutMesh(o); placeProp(m, p, o.w, o.d, o.h); m = lod(bake(m, [POLHQ.flag, POLHQ.heliRotor]), p.x, p.z, 230); const fr = front(p, o.d / 2 + 1.3); V.doors.push({ id, name, job: id, x: p.x, z: p.z, ry: m.rotation.y, far: 1, pos: new THREE.Vector3(fr[0], W.H(fr[0], fr[1]), fr[1]) });
    if (id === 'polizei') { const ry = m.rotation.y; const l = new THREE.Mesh(new THREE.SphereGeometry(.25, 10, 8), new THREE.MeshStandardMaterial({ color: 0x3a6ad8, emissive: 0x2a5ad8, emissiveIntensity: 2 })); l.position.set(p.x + Math.sin(ry) * (o.d / 2 + .2), W.H(p.x, p.z) + o.h + .9, p.z + Math.cos(ry) * (o.d / 2 + .2)); village.add(l); NEU.blue = l; }
    if (id === 'mall') mallParking(p, m.rotation.y, o);
    if (id === 'polizei') policeParking(p, m.rotation.y, o);
    if (id === 'mallOLD') { for (const s of [-1, 1]) { const ry = m.rotation.y, x = p.x + Math.sin(ry) * (o.d / 2 + .1) + Math.cos(ry) * s * 5, z = p.z + Math.cos(ry) * (o.d / 2 + .1) - Math.sin(ry) * s * 5; const sh = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 2.2), new THREE.MeshStandardMaterial({ color: 0x3a2a1a, emissive: 0xffc070, emissiveIntensity: .9 })); sh.position.set(x, W.H(x, z) + 1.6, z); sh.rotation.y = ry; village.add(sh); } } }
}
const JEWELS = [['ring', '💍 Goldring', 60], ['diamant', '💎 Diamant', 150], ['rubin', '❤️ Rubin', 110], ['krone', '👑 Kleine Krone', 250]];
const FOODS = [['pizza', '🍕 Pizza', 8, 45, 0, 'Mmmh, mit viel Käse!'], ['wurst', '🌭 Bratwurst mit Bürli', 6, 35, 5, 'Knusprig!'], ['raclette', '🧀 Raclette', 10, 55, 0, 'Warm bis in die Zehen.'], ['glace', '🍦 Glace', 4, 15, 15, 'Brrr, kalt, aber fein!'], ['kakao', '☕ Heisser Kakao', 3, 10, 20, 'Wärmt so schön.'], ['zucker', '🍭 Zuckerstange', 2, 8, 30, 'Zuckerschub! Du bist schneller.']];
const WEAPONS = [['kanone', '❄️ Schneeball-Kanone', 60, 'Wirft 3 Schneebälle auf einmal'], ['konfetti', '🎉 Konfetti-Blaster', 40, 'Bunte Konfetti-Wolke, alle lachen'], ['wasser', '💧 Eis-Wasserpistole', 70, 'Friert Getroffene kurz ein'], ['netz', '🕸️ Netz-Werfer', 90, 'Fängt Räuber mit einem Glitzernetz'], ['feder', '🪶 Kitzel-Feder', 25, 'Getroffene müssen lachen'], ['schaum', '🟣 Schaumpistole', 160, 'Bunte Schaumkugeln gegen Zielscheiben'], ['glitzer', '✨ Glitzerbombe', 80, 'Glitzer-Explosion rundherum']];
function eatNow(f) { const [id, name, price0, food, en, txt] = f; const price = Math.ceil(price0 * PRICEF()); if (S.candy < price) { toast('Zu wenig Zuckerstangen.'); return false; } addCandy(-price); S.food = Math.min(100, S.food + food); S.energy = Math.min(100, (S.energy || 0) + en); if (id === 'zucker') GEAR.boostT = Math.max(GEAR.boostT || 0, 20); if (id === 'kakao' || id === 'raclette') kakaoT = Math.max(kakaoT, 40); P.cheer = 1; sfx('coin'); FX.emit(P.pos.clone().setY(P.pos.y + 1.4), 12, { speed: 1.2, life: .8, size: .25, glow: 1, color: 0xffd27a, grav: -1 }); toast(name + ' gegessen. ' + txt + ' (Hunger +' + food + ')', 2600); needs(); save(); return true; }
function foodPanel() { const p = panel(`<h2>🍕 Food-Court</h2><p class="say">«Was darf's sein? Wird gleich hier gegessen!»</p><div class="shop">${FOODS.map((f, i) => `<button class="buy" data-f="${i}">${f[1]} · ${f[2]} 🍬<small>Hunger +${f[3]}${f[4] ? ' · Energie +' + f[4] : ''}</small></button>`).join('')}</div><p style="font-size:.8rem">🍽️ Hunger: ${Math.round(S.food)} % · ⚡ Energie: ${Math.round(S.energy || 0)} %</p><button class="btn ghost" data-close>Fertig</button>`, 'wide'); p.addEventListener('click', e => { const b = e.target.closest('[data-f]'); if (b && eatNow(FOODS[+b.dataset.f])) foodPanel(); }); }
function kleiderPanel(tryOn) { S.costumes = S.costumes || []; const own = id => S.costumes.includes(id);
  const p = panel(`<h2>${tryOn ? '🪞 Spiegel' : '👕 Kleider und Kostüme'}</h2><p class="say">${tryOn ? 'Was ziehst du an?' : '«Neu eingetroffen! Probier ruhig alles an.»'}</p><div class="shop">${tryOn ? `<button class="buy ${!S.costume ? 'on' : ''}" data-c="">🧝 Normale Wichtel-Kleider</button>` : ''}${CH.COSTUMES.filter(c => tryOn ? own(c[0]) : c[0] !== 'koenig').map(c => `<button class="buy ${S.costume === c[0] ? 'on' : ''}" data-c="${c[0]}">${c[1]}${own(c[0]) ? (S.costume === c[0] ? ' ✓ an' : ' · anziehen') : ' · ' + c[2] + ' 🍬'}</button>`).join('')}</div><button class="btn ghost" data-close>Fertig</button>`, 'wide');
  p.addEventListener('click', e => { const b = e.target.closest('[data-c]'); if (!b) return; const id = b.dataset.c, c = CH.COSTUMES.find(x => x[0] === id);
    if (id && !own(id)) { if (S.candy < c[2]) { toast('Zu wenig Zuckerstangen für ' + c[1] + '.'); return; } addCandy(-c[2]); S.costumes.push(id); sfx('rank'); toast('🛍️ ' + c[1] + ' gekauft!', 2000); }
    S.costume = id || ''; const pos = player.position.clone(), ry = player.rotation.y, par = player.parent; if (par) par.remove(player); makePlayer(); player.position.copy(pos); player.rotation.y = ry; if (par) par.add(player); P.cheer = 1; save(); kleiderPanel(tryOn); }); }
function toysPanel() { S.weapons = S.weapons || []; const p = panel(`<h2>🧸 Spielwaren: Wichtel-Waffen</h2><p class="say">«Alles harmlos, aber sehr lustig! Werfen mit der Schneeball-Taste.»</p><div class="shop"><button class="buy ${!S.weapon ? 'on' : ''}" data-w="">⚪ Normale Schneebälle</button>${WEAPONS.map(w => `<button class="buy ${S.weapon === w[0] ? 'on' : ''}" data-w="${w[0]}">${w[1]}${S.weapons.includes(w[0]) ? (S.weapon === w[0] ? ' ✓' : ' · nehmen') : ' · ' + w[2] + ' 🍬'}<small>${w[3]}</small></button>`).join('')}</div><button class="btn ghost" data-close>Fertig</button>`, 'wide');
  p.addEventListener('click', e => { const b = e.target.closest('[data-w]'); if (!b) return; const id = b.dataset.w, w = WEAPONS.find(x => x[0] === id); if (id && !S.weapons.includes(id)) { if (S.candy < w[2]) { toast('Zu wenig Zuckerstangen.'); return; } addCandy(-w[2]); S.weapons.push(id); sfx('rank'); } S.weapon = id || ''; save(); toysPanel(); }); }
// Bank: Konto mit Zins, Kredit
function bankTick() { S.bank = S.bank || { bal: 0, loan: 0, day: today() }; if (S.bank.day !== today()) { const dd = s => { const a = s.split('-').map(Number); return Date.UTC(a[0], a[1] - 1, a[2]); }; const d = Math.max(1, Math.round((dd(today()) - dd(S.bank.day)) / 864e5) || 1); const z = Math.floor(S.bank.bal * .03 * Math.min(d, 30)); if (z > 0) { S.bank.bal += z; setTimeout(() => toast('🏦 Zins gutgeschrieben: +' + z + ' 🍬 auf dein Sparkonto', 3500), 1500); } S.bank.day = today(); save(); } }
function bankPanel() { bankTick(); const B = S.bank;
  const p = panel(`<h2>🏦 Wichtelbank</h2><p class="say">«Grüezi! Bei uns wachsen Zuckerstangen: 3 % Zins pro Tag auf dem Sparkonto.»</p><p>👛 Im Portemonnaie: <b>${S.candy} 🍬</b><br>🏦 Sparkonto: <b>${B.bal} 🍬</b>${B.loan ? `<br>📄 Kredit offen: <b>${B.loan} 🍬</b>` : ''}</p><div class="shop">
  <button class="buy" data-b="in10">Einzahlen · 10 🍬</button><button class="buy" data-b="inall">Alles einzahlen</button><button class="buy" data-b="out10">Abheben · 10 🍬</button><button class="buy" data-b="outall">Alles abheben</button>
  ${B.loan ? `<button class="buy" data-b="pay">Kredit zurückzahlen · ${Math.min(B.loan, S.candy)} 🍬</button>` : `<button class="buy" data-b="loan">📄 Kredit nehmen · 200 🍬<small>Zurück musst du 220 🍬 zahlen</small></button>`}</div><button class="btn ghost" data-close>Tschüss</button>`, 'wide');
  p.addEventListener('click', e => { const b = e.target.closest('[data-b]'); if (!b) return; const k = b.dataset.b; let a = 0;
    if (k === 'in10' || k === 'inall') { a = k === 'in10' ? Math.min(10, S.candy) : S.candy; addCandy(-a); B.bal += a; }
    if (k === 'out10' || k === 'outall') { a = k === 'out10' ? Math.min(10, B.bal) : B.bal; B.bal -= a; addCandy(a); }
    if (k === 'loan') { B.loan = 220; addCandy(200); toast('📄 Kredit: 200 🍬 erhalten. Zurückzahlen: 220 🍬.', 3500); }
    if (k === 'pay') { a = Math.min(B.loan, S.candy); addCandy(-a); B.loan -= a; if (!B.loan) toast('✅ Kredit abbezahlt!'); }
    sfx('coin'); hud(); save(); bankPanel(); }); }
function jewelPanel(k) { S.jewels = S.jewels || {}; const list = k === undefined ? JEWELS : [JEWELS[k]]; const p = panel(`<h2>💎 Juwelier Funkel</h2><p class="say">«Echt Wichtelgold! Schmuck kannst du verschenken, das freut jeden riesig.»</p><div class="shop">${list.map(j => `<button class="buy" data-j="${j[0]}">${j[1]} · ${j[2]} 🍬<small>Du hast: ${S.jewels[j[0]] || 0}</small></button>`).join('')}</div><button class="btn ghost" data-brk style="color:#ff8a8a">🔨 Vitrine einschlagen (klauen)</button><button class="btn ghost" data-close>Fertig</button>`, 'wide');
  p.querySelector('[data-brk]').onclick = () => breakIn('juwelier');
  p.addEventListener('click', e => { const b = e.target.closest('[data-j]'); if (!b) return; const j = JEWELS.find(x => x[0] === b.dataset.j); if (S.candy < j[2]) { toast('Zu wenig Zuckerstangen.'); return; } addCandy(-j[2]); S.jewels[j[0]] = (S.jewels[j[0]] || 0) + 1; sfx('rank'); toast(j[1] + ' gekauft!', 1800); save(); jewelPanel(k); }); }
function policePanel() { const cop = S.cop;
  const p = panel(`<h2>👮 Polizeichef Brummer</h2><p class="say">«${cop ? 'Hilfspolizist ' + S.name + '! Halte Augen und Ohren offen. Wenn nachts der Alarm losgeht, brauchen wir dich.' : 'Seit ein paar Wochen treibt sich eine Räuberbande im Wald herum. Wir brauchen Hilfe. Willst du Hilfspolizist werden?'}»</p>${cop ? `<p>🎖️ Abzeichen: Hilfspolizist · Gefangene Räuber: <b>${S.caught || 0}</b></p>` : '<button class="btn" data-cop>🎖️ Ja, ich werde Hilfspolizist!</button>'}${S.ev1 && S.ev2 && (S.allies || []).length >= 6 && mayorLv() >= 5 && !S.mayorDown && !UP.on ? '<button class="btn" data-up style="background:#c4161c;color:#fff">✊ Beweise zeigen: Bommel muss weg!</button>' : (S.ev1 || S.ev2) && !S.mayorDown ? '<p style="font-size:.8rem">«Beweise gegen den Bürgermeister? Ich brauche beide Beweise und genug Leute, die mithelfen. Allein schaffen wir das nicht gegen seine Securitys.»</p>' : ''}<button class="btn ghost" data-close>Tschüss</button>`);
  p.addEventListener('click', e => { if (e.target.closest('[data-up]')) { closePanel(); exitBuilding(); setTimeout(startUprising, 1500); return; } if (e.target.closest('[data-cop]')) { S.cop = 1; sfx('rank'); fireworks(); toast('🎖️ Du bist jetzt Hilfspolizist! Abzeichen und Funkgerät erhalten.', 4000); save(); policePanel(); } }); }
// Wichtel-Waffen beim Werfen
const WFX = { konfetti: [0xff4a8a, 0x4ad8ff, 0xffd24a, 0x7aff4a], wasser: [0x6ad0ff], netz: [0xfff0b0], feder: [0xffffff], glitzer: [0xffd27a, 0xffffff], kanone: [0xffffff] };
function weaponHitNpc(n, kind) { if (!kind || kind === 'snow') return false; const fx = WFX[kind] || [0xffffff]; FX.emit(n.m.position.clone().setY(n.m.position.y + 1.2), kind === 'glitzer' ? 50 : 22, { speed: kind === 'glitzer' ? 5 : 2.5, life: 1, size: .3, glow: 1, color: fx[Math.floor(Math.random() * fx.length)], grav: kind === 'konfetti' ? 2 : -.5 });
  const wrap = (mat, dur, geo) => { if (n.wrapM) n.m.remove(n.wrapM); const w = new THREE.Mesh(geo, mat); w.position.y = .7; n.m.add(w); n.wrapM = w; setTimeout(() => { if (n.wrapM === w) { n.m.remove(w); n.wrapM = null; } }, dur * 1000); };
  if (kind === 'wasser') { n.frozenT = 4; n.wait = 4; say(n, 'Brrr! Ich bin eingefroren!'); wrap(WMAT.ice || (WMAT.ice = new THREE.MeshStandardMaterial({ color: 0xbfe8ff, transparent: true, opacity: .45, roughness: .05, metalness: .2, depthWrite: false })), 4, new THREE.BoxGeometry(.9, 1.6, .9)); }
  else if (kind === 'netz') { n.wait = 5; say(n, 'Hey! Ein Netz! Lass mich raus!'); wrap(WMAT.net || (WMAT.net = new THREE.MeshBasicMaterial({ color: 0xfff0b0, wireframe: true })), 5, new THREE.SphereGeometry(.75, 10, 8)); }
  else if (kind === 'feder' || kind === 'konfetti') { n.wait = 2.5; say(n, kind === 'feder' ? 'Hihihihi! Aufhören, das kitzelt!' : 'Juhuu, Party!'); }
  else if (kind === 'glitzer') { n.wait = 3; say(n, 'Alles glitzert! Wow!'); }
  return true; }
buildNeustadt();

// ================= Räuber und Polizei: Fahndung, Räuberbande, Einbrüche =================
const CR = { cops: [], robbers: [], wanted: 0, calmT: 0, inT: 0, loot: 0, heistT: 150, heist: null, alarms: [], clues: [], jail: 0 };
const isNight = () => { const h = gameHour(); return h >= 21 || h < 6; };
const HIDEOUT = new THREE.Vector3(-182, 0, 96), STATIONP = () => NEU.polizei;
function mkActor(o, x, z, extra) { const m = MD.makeWichtel(o); m.position.set(x, W.H(x, z), z); village.add(m); const a = { m, spd: 0, bubT: 0, ...extra }; if (o.mask) { const b = new THREE.Mesh(new THREE.TorusGeometry(.13, .035, 6, 18), new THREE.MeshStandardMaterial({ color: 0x111111 })); b.rotation.x = Math.PI / 2; b.position.y = 1.16; m.add(b); } if (o.cap) { const c = new THREE.Mesh(new THREE.CylinderGeometry(.16, .17, .12, 14), new THREE.MeshStandardMaterial({ color: 0x1a2a5a })); c.position.y = 1.36; m.add(c); const s = new THREE.Mesh(new THREE.CylinderGeometry(.04, .04, .02, 8), new THREE.MeshStandardMaterial({ color: 0xffd24a, metalness: .8 })); s.rotation.x = Math.PI / 2; s.position.set(0, 1.36, .17); m.add(s); } return a; }
function sayA(a, txt, t = 2.5) { say(a, txt); a.bubT = t; }
function moveA(a, tx, tz, speed, dt) { const p = a.m.position, dx = tx - p.x, dz = tz - p.z, l = Math.hypot(dx, dz); if (l > .3) { const s = Math.min(l, speed * dt); p.x += dx / l * s; p.z += dz / l * s; p.y = 0; collide(p, colliders, circles, .4); p.y = W.H(p.x, p.z); const ry = Math.atan2(dx, dz); a.m.rotation.y += Math.atan2(Math.sin(ry - a.m.rotation.y), Math.cos(ry - a.m.rotation.y)) * Math.min(1, dt * 8); a.spd = speed; } else a.spd = 0; return l; }
function tickA(a, dt, st) { if (!a.cop && P.scene === village) { const far = a.m.position.distanceTo(P.pos) > 85; if (far) { if (a.m.visible) a.m.visible = false; return; } else if (!a.m.visible && !(a.dorf && PHASE === 'nacht')) a.m.visible = true; } if (a.bubT > 0) { a.bubT -= dt; if (a.bubT <= 0 && a.bub) { a.m.remove(a.bub); a.bub = null; } } MD.animateWichtel(a.m, dt, a.spd, st || {}); }
function wantedHud() { let e = $('#wanted'); if (!e) { e = document.createElement('div'); e.id = 'wanted'; e.style.cssText = 'position:fixed;top:58px;left:50%;transform:translateX(-50%);z-index:30;font:800 1.15rem system-ui;color:#ffd24a;text-shadow:0 2px 6px #000;pointer-events:none;letter-spacing:2px'; document.body.appendChild(e); }
  e.textContent = CR.wanted ? '★'.repeat(CR.wanted) + '☆'.repeat(5 - CR.wanted) : ''; e.style.color = CR.wanted && (T * 3 | 0) % 2 ? '#ff4a4a' : '#ffd24a'; }
function crime(stars, what, loot = 0) { S.lastCrime = what; if (S.tools && S.tools.maske) stars = Math.max(1, stars - 1); else if (!/Fahndungsplakat/.test(what)) S.poster = { until: Date.now() + 8 * 60000, costume: S.costume || '' }; CR.wanted = Math.min(5, Math.max(CR.wanted, stars)); CR.calmT = 0; CR.loot += loot; S.crimes = (S.crimes || 0) + 1; if (S.cop) { S.cop = 0; toast('🎖️ Dein Hilfspolizisten-Abzeichen ist weg!', 3000); }
  sfx('fail'); haptic([60, 40, 60]); toast('🚨 ' + what + '! Die Polizei sucht dich. Flieh und versteck dich!', 4200); siren(); const want = Math.min(5, CR.wanted + 1);
  while (CR.cops.length < want) { const sp = P.scene === village ? P.pos : (IN && IN.door ? IN.door.pos : P.pos), a = Math.random() * 6.28, r = 38 + Math.random() * 12; const c = mkActor({ coat: 'coatBlue', hat: 0x1a2a5a, beard: CR.cops.length % 2 === 0, cap: 1 }, sp.x + Math.cos(a) * r, sp.z + Math.sin(a) * r, { cop: 1 }); if (CR.cops.length === 0) c.dog = mkDog(c.m.position); CR.cops.push(c); }
  if (CR.wanted >= 4 && !CR.cops.some(c => c.sled)) { const c = CR.cops[CR.cops.length - 1]; c.sled = MD.makeSled ? MD.makeSled() : null; if (c.sled) { c.sled.scale.setScalar(.9); c.m.add(c.sled); c.sled.position.y = -.1; } } save(); }
function mkDog(pos) { const g = new THREE.Group(), M = new THREE.MeshStandardMaterial({ color: 0x5a3a1a, roughness: .8 }); const b = new THREE.Mesh(new THREE.CapsuleGeometry(.18, .5, 4, 8), M); b.rotation.z = Math.PI / 2; b.position.y = .4; g.add(b); const h = new THREE.Mesh(new THREE.SphereGeometry(.17, 10, 8), M); h.position.set(.42, .55, 0); g.add(h); const sn = new THREE.Mesh(new THREE.BoxGeometry(.16, .1, .12), M); sn.position.set(.6, .5, 0); g.add(sn); for (const s of [-1, 1]) { const e = new THREE.Mesh(new THREE.BoxGeometry(.06, .18, .1), M); e.position.set(.4, .72, s * .1); g.add(e); } for (const a of [-.2, .2]) for (const s of [-1, 1]) { const l = new THREE.Mesh(new THREE.CylinderGeometry(.04, .04, .3, 6), M); l.position.set(a, .15, s * .1); g.add(l); } const t = new THREE.Mesh(new THREE.CylinderGeometry(.02, .04, .3, 6), M); t.rotation.z = -1; t.position.set(-.38, .55, 0); g.add(t); g.position.copy(pos); village.add(g); return { m: g, t }; }
let sirenT = 0; function siren() { sirenT = 6; }
function arrest(by) { if(policeAirborne())return; S.poster = null; if (POW.schildT > 0) { toast('🛡️ Das Schutzschild hält sie ab!', 1500); for (const c of [...CR.cops, ...MAYOR.guards]) if (c.m.position.distanceTo(P.pos) < 3) { c.frozenT = 2; c.m.position.addScaledVector(c.m.position.clone().sub(P.pos).setY(0).normalize(), 3); } return; } if (P.mode === 'ui' && $('#panel').classList.contains('on')) closePanel(); const fine = Math.min(S.candy, CR.wanted * 25 + CR.loot); addCandy(-fine); CR.loot = 0; const stars = CR.wanted; clearWanted(true); if (P.mode !== 'ui') P.prev = P.mode; sfx('fail'); haptic([200]);
  const p = panel(`<h2>🚔 Festgenommen!</h2><p class="say">«${by || 'Polizei'}: Halt, stehen bleiben! Du bist verhaftet!»</p><p>Strafe: <b>${fine} 🍬</b> (die Beute ist weg). Jetzt geht es vor Gericht …</p><button class="btn" data-j>⚖️ Vor Gericht</button>`); S.jailed = (S.jailed || 0) + 1;
  p.querySelector('[data-j]').onclick = () => { closePanel(); court(stars, fine, s => jail(s)); }; save(); }
function clearWanted(silent) { CR.wanted = 0; CR.calmT = 0; for (const c of CR.cops) { village.remove(c.m); CH.forget(c.m); if (c.dog) village.remove(c.dog.m); } CR.cops = []; wantedHud(); if (!silent) { toast('😮‍💨 Die Polizei hat deine Spur verloren. Du bist frei!', 3500); sfx('ok'); } }
function updateCops(dt) {
  wantedHud(); if (sirenT > 0) { sirenT -= dt; if (((sirenT * 2.5) | 0) !== (((sirenT + dt) * 2.5) | 0)) tone(sirenT * 2.5 % 2 < 1 ? 880 : 660, .35, 'square', .025); }
  if (!CR.wanted) return;
  const hidden = GEAR.invisT > 0 || (P.mode === 'inside' && IN && IN.door && (IN.door.id === 'home' || IN.door.estate || IN.door.id === 'versteck')) || (P.scene === village && P.pos.distanceTo(HIDEOUT) < 10);
  if (P.mode === 'inside' && !hidden) { CR.inT += dt; if (CR.inT > (IN && IN.mall ? 8 : 12)) { CR.inT = 0; toast('🐕 Der Spürhund hat dich aufgespürt!', 2500); arrest('Polizist'); return; } } else CR.inT = 0;
  let near = 1e9;
  for (const c of CR.cops) { if (c.frozenT > 0) { c.frozenT -= dt; c.spd = 0; tickA(c, dt); continue; } const tgt = P.scene === village ? P.pos : (IN && IN.door ? IN.door.pos : P.pos); const sp = c.sled ? 10.5 : 7.6;
    const d = hidden ? moveA(c, c.m.position.x + Math.sin(T + c.m.id) * 3, c.m.position.z + Math.cos(T + c.m.id) * 3, 2, dt) : moveA(c, tgt.x, tgt.z, sp * (P.scene === village ? 1 : .6), dt); near = Math.min(near, d);
    if (c.dog) { const dg = c.dog.m, dp = c.m.position; const a = Math.atan2(tgt.x - dp.x, tgt.z - dp.z); dg.position.lerp(new THREE.Vector3(dp.x + Math.sin(a) * 1.6, W.H(dp.x, dp.z), dp.z + Math.cos(a) * 1.6), Math.min(1, dt * 6)); dg.rotation.y = a - Math.PI / 2; c.dog.t.rotation.y = Math.sin(T * 14) * .6; if (Math.random() < dt * .6) sfx('bark'); }
    tickA(c, dt); if (!hidden && P.scene === village && d < 1.3 && P.mode==='walk') { sayA(c, 'Halt! Polizei!'); arrest('Polizist'); return; }
    if (Math.random() < dt * .15) sayA(c, ['Stehen bleiben!', 'Da vorne ist er!', 'Der Hund hat eine Spur!', 'Zentrale, wir brauchen Verstärkung!'][Math.floor(Math.random() * 4)]); }
  if (near > 40 || hidden) { CR.calmT += dt * (hidden ? 2 : 1); if (CR.calmT > 12) { CR.calmT = 0; CR.wanted--; if (!CR.wanted) clearWanted(); else { const c = CR.cops.pop(); if (c) { village.remove(c.m); if (c.dog) village.remove(c.dog.m); } toast('⭐ Fahndung: noch ' + CR.wanted + ' Sterne', 1800); } } } else CR.calmT = Math.max(0, CR.calmT - dt);
}
// ---- Räuberbande im Versteck ----
const GANG = { boss: null, men: [], built: false, stash: 0, stolen: [] };
function buildHideout() { const H0 = HIDEOUT, g = new THREE.Group(); g.position.set(H0.x, W.H(H0.x, H0.z), H0.z); village.add(g); clearTreesAround(H0, 14); const M = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: .9, ...o });
  for (let i = 0; i < 34; i++) { const a = i / 34 * Math.PI * 2; if (Math.abs(Math.atan2(Math.sin(a + .47), Math.cos(a + .47))) < .22 || Math.abs(Math.atan2(Math.sin(a + Math.PI / 2), Math.cos(a + Math.PI / 2))) < .3) continue; const x = Math.cos(a) * 11, z = Math.sin(a) * 11, h = 2.6 + (i % 3) * .3; const p = new THREE.Mesh(new THREE.CylinderGeometry(.22, .25, h, 7), new THREE.MeshStandardMaterial({ map: MD.T.wood, roughness: .9 })); p.position.set(x, h / 2, z); g.add(p); const tip = new THREE.Mesh(new THREE.ConeGeometry(.22, .5, 7), p.material); tip.position.set(x, h + .25, z); g.add(tip); circles.push({ x: H0.x + x, z: H0.z + z, r: .45 }); }
  for (let i = 0; i < 3; i++) { const a = 2 + i * 1.3, t = new THREE.Mesh(new THREE.ConeGeometry(2, 2.6, 6), M([0x5a4a2a, 0x3a4a2a, 0x6a2a1a][i])); t.position.set(Math.cos(a) * 6.5, 1.3, Math.sin(a) * 6.5); g.add(t); circles.push({ x: H0.x + t.position.x, z: H0.z + t.position.z, r: 2 }); }
  const fire = new THREE.Mesh(new THREE.ConeGeometry(.5, 1.2, 8), M(0xff7a20, { emissive: 0xff5010, emissiveIntensity: 3 })); fire.position.y = .6; g.add(fire); const fl = new THREE.PointLight(0xff7a30, 30, 18, 1.4); fl.position.y = 1.5; g.add(fl); for (let i = 0; i < 8; i++) { const s = new THREE.Mesh(new THREE.DodecahedronGeometry(.3), M(0x6a6a6a)); s.position.set(Math.cos(i) * .9, .15, Math.sin(i) * .9); g.add(s); } circles.push({ x: H0.x, z: H0.z, r: 1.1 }); GANG.fire = { fire, fl };
  const pile = new THREE.Group(); for (let i = 0; i < 9; i++) { const k = i % 3 ? new THREE.Mesh(new THREE.BoxGeometry(.6, .45, .45), M(0xd8a62a, { metalness: .8, roughness: .3, emissive: 0x3a2a00 })) : new THREE.Mesh(new THREE.SphereGeometry(.4, 10, 8), M(0x8a7a5a)); k.position.set((i % 3) * .7 - .7, .25 + Math.floor(i / 3) * .4, (i % 2) * .5); pile.add(k); } pile.position.set(-5, 0, -5); g.add(pile); circles.push({ x: H0.x - 5, z: H0.z - 5, r: 1.3 }); GANG.pile = pile;
  const cave = new THREE.Mesh(new THREE.SphereGeometry(4.5, 18, 12, 0, Math.PI * 2, 0, Math.PI / 2), M(0x6a6a72)); cave.position.set(0, 0, -15.5); cave.scale.set(1.4, 1, 1); g.add(cave); const hole = new THREE.Mesh(new THREE.CircleGeometry(1.8, 20, 0, Math.PI), M(0x050505)); hole.position.set(0, 0, -11.2); g.add(hole); circles.push({ x: H0.x, z: H0.z - 15.5, r: 5.5 });
  const sg = new THREE.Mesh(new THREE.PlaneGeometry(2.6, .8), new THREE.MeshStandardMaterial({ map: signTex('Betreten verboten!'), roughness: .9 })); const ga = -.47; sg.position.set(Math.cos(ga) * 12.5, 1.6, Math.sin(ga) * 12.5); sg.rotation.y = -ga + Math.PI / 2; g.add(sg);
  g.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } }); lod(bake(g, [fire, GANG.pile]), H0.x, H0.z, 150); { const cv = document.createElement('canvas'); cv.width = 256; cv.height = 96; const c2 = cv.getContext('2d'); c2.fillStyle = '#000a'; c2.beginPath(); c2.roundRect(4, 4, 248, 88, 20); c2.fill(); c2.font = 'bold 40px system-ui'; c2.fillStyle = '#ffd24a'; c2.textAlign = 'center'; c2.fillText('💰 Beute ✋', 128, 62); const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(cv), depthTest: false })); sp.scale.set(2.6, 1, 1); sp.position.set(H0.x - 5, W.H(H0.x, H0.z) + 3.2, H0.z - 5); village.add(sp); GANG.pileTag = sp; } GANG.built = true; spawnGang(); }
function spawnGang() { setTimeout(() => { if (S.gangEsc && S.gangEsc > Date.now()) for (const a of [GANG.boss, ...GANG.men]) { a.caught = 1; a.hp = 0; toYard(a); } }, 100); for (const a of [GANG.boss, ...GANG.men]) if (a) { village.remove(a.m); CH.forget(a.m); } GANG.men = []; const H0 = HIDEOUT;
  GANG.boss = mkActor({ coat: 0x1a1a1a, hat: 0x3a1a1a, beard: true, mask: 1 }, H0.x + 2.2, H0.z + 1.5, { name: 'Räuber Rolf', hp: 5 });
  ['Räuber Knut', 'Räuber Bruno', 'Räuber Fritz'].forEach((n, i) => GANG.men.push(mkActor({ coat: [0x2a2a2a, 0x3a2a1a, 0x1a2a2a][i], hat: 0x1a1a1a, beard: i !== 1, mask: 1 }, H0.x + Math.cos(i * 2) * 3.5, H0.z + Math.sin(i * 2) * 3.5, { name: n, hp: 3 }))); GANG.fight = false; }
function gangNear() { if (P.scene !== village || !GANG.boss) return null; if (!GANG.boss.caught && P.pos.distanceTo(GANG.boss.m.position) < 2.6) return { t: 'hspot', s: { fn: rolfTalk }, label: '🦹 Mit Räuber Rolf reden' }; if (GANG.pile && Math.hypot(P.pos.x - HIDEOUT.x + 5, P.pos.z - HIDEOUT.z + 5) < 3.4) return { t: 'hspot', s: { fn: pileAct }, label: '💰 Beutehaufen der Räuber' }; return null; }
function rolfTalk() { speakWichtel('Rolf', 'Hoi. Was führt dich in unser Tal?'); const R = GANG.boss;
  if (S.cop) { sayA(R, 'Ein Bulle! Schnappt ihn, Jungs!'); GANG.fight = true; toast('⚔️ Die Räuber greifen an! Triff sie mit Schneebällen oder Wichtel-Waffen, bis sie aufgeben.', 4500); return; }
  const p = panel(`<h2>🦹 Räuber Rolf</h2><p class="say">«${S.gang ? 'Na, Kumpel? Heute Nacht gibt es was zu holen. Such dir ein Ziel aus. Wir teilen die Beute!' : 'Wer bist DU denn? Hier draussen im Wald wohnen die gefährlichsten Räuber des Nordens. Willst du bei uns mitmachen? Dann gibt es Beute. Aber die Polizei wird dich jagen …'}»</p>${S.gang ? `<div class="shop"><button class="buy" data-h="juwelier">💎 Juwelier ausrauben<small>Beute ca. 120 🍬 · 3 Sterne</small></button><button class="buy" data-h="bank">🏦 Bank ausrauben<small>Beute ca. 300 🍬 · 5 Sterne</small></button><button class="buy" data-h="mall">🏬 Elektronikladen ausräumen<small>Beute ca. 80 🍬 · 2 Sterne</small></button></div><p style="font-size:.8rem">Geh zum Ziel. Dort knackst du mit uns das Schloss. Danach: zurück ins Versteck, hier sucht dich keiner!</p>` : '<button class="btn" data-join>🦹 Ja, ich mache mit!</button>'}<button class="btn" data-hehl>💎 Schmuck beim Hehler verkaufen</button><button class="btn ghost" data-close>Lieber nicht</button>`);
  p.querySelector('[data-hehl]').onclick = hehler;
  p.addEventListener('click', e => { if (e.target.closest('[data-join]')) { S.gang = 1; sayA(R, 'Willkommen in der Bande!'); sfx('rank'); save(); rolfTalk(); } const h = e.target.closest('[data-h]'); if (h) { S.gangJob = h.dataset.h; closePanel(); toast('🗺️ Auftrag: ' + ({ juwelier: 'Juwelier', bank: 'Bank', mall: 'Elektronikladen im Nordstern Center' })[S.gangJob] + '. Geh hin und brich ein!', 4000); save(); } }); }
function hehler() { const PR = { ring: 30, rubin: 60, diamant: 80, krone: 120 }; S.jewels = S.jewels || {}; let sum = 0, n = 0; for (const [k, v] of Object.entries(S.jewels)) if (PR[k] && v > 0) { sum += PR[k] * v; n += v; S.jewels[k] = 0; } closePanel(); if (!n) { toast('🦹 «Du hast ja gar keinen Schmuck, Kleiner!»', 2500); return; } addCandy(sum); mayorEarn(Math.floor(sum / 4)); sfx('coin'); toast('💰 Der Hehler kauft ' + n + ' Schmuckstücke für ' + sum + ' 🍬. (Ein Teil geht heimlich an Bommel …)', 4500); save(); }
function pileAct() { if (GANG.pileTag) GANG.pileTag.visible = false; if (S.ev1 && !S.gang && !(GANG.boss && GANG.boss.caught)) { panel(`<h2>💰 Beutehaufen</h2><p class="say">✅ Den geheimen Brief von Bommel hast du schon (steht im Handy unter «🔎 Notizen und Beweise»).</p><p class="say">👉 <b>Nächster Schritt:</b> ${S.ev2 ? 'Du hast beide Beweise! Jetzt muss Bommel noch mächtiger werden (Stufe ' + mayorLv() + ' von 6, ab Stufe 5 geht es los), dann sammle 6 Verbündete und geh zum Polizeichef.' : 'Hol nachts (wenn die Securitys schlafen) Bommels <b>Geheimbuch</b> aus seinem Palast im Nordwesten.'}</p><p>Das Gold selber bewachen die Räuber. Schnapp zuerst die Bande, dann gehört die Beute dir.</p><button class="btn" data-close>OK</button>`); return; } if (!S.ev1) { S.ev1 = 1; addXP(40); S.notes = S.notes || []; S.notes.push('Beweis 1: Geheimer Brief von Bommel an Rolf.'); panel(`<h2>📜 Ein geheimer Brief!</h2><p class="say" style="font-family:Georgia,serif">«Rolf, alter Freund. Heute Nacht der Juwelier. Die Hälfte gehört wie immer mir. Die Polizei schicke ich in die andere Richtung. Verbrenn diesen Brief! – B.»</p><p>B. wie <b>Bommel</b>! Das ist ein Beweis!</p><p class="say">👉 <b>Nächster Schritt:</b> Hol nachts (wenn die Securitys schlafen) Bommels <b>Geheimbuch</b> aus seinem Palast im Nordwesten. Danach brauchst du 6 Verbündete, aber erst wenn Bommel Stufe 5 erreicht hat.</p><button class="btn" data-close>Einstecken</button>`); save(); return; } const st = GANG.stolen.length; if (S.gang && !S.cop) { const take = Math.floor(GANG.stash / 3); if (!take) { toast('💰 Der Beutehaufen ist fast leer.', 2000); return; } GANG.stash -= take; addCandy(take); toast('💰 Dein Anteil an der Beute: ' + take + ' 🍬', 2600); return; }
  if (GANG.boss && !GANG.boss.caught) { toast('Die Räuber passen auf ihre Beute auf! Zuerst musst du sie schnappen.', 3000); return; }
  const back = GANG.stash; GANG.stash = 0; addCandy(Math.floor(back / 2)); for (const f of GANG.stolen) (S.furn = S.furn || []).push(f); GANG.stolen = []; sfx('rank'); toast('✅ Beute sichergestellt! ' + (st ? st + ' gestohlene Möbel sind zurück in deinem Haus. ' : '') + 'Finderlohn: ' + Math.floor(back / 2) + ' 🍬', 4500); save(); }
function gangHit(a) { if (!GANG.fight && !CR.heist) GANG.fight = true; a.hp--; sayA(a, a.hp > 0 ? ['Au!', 'Na warte!', 'Hey!'][a.hp % 3] : 'Ich gebe auf!'); if (a.hp <= 0) { a.caught = 1; a.spd = 0; a.jailT = 4; a.esc = 0; S.caught = (S.caught || 0) + 1; addCandy(40); toast('🚔 ' + a.name + ' ist geschnappt! Belohnung: 40 🍬', 2600); if (a.loot) { a.loot = 0; addCandy(30); toast('💰 Beute zurückgeholt! +30 🍬', 2000); } if (a.sack) { a.m.remove(a.sack); a.sack = null; } if ([GANG.boss, ...GANG.men].every(x => x.caught)) { fireworks(); toast('🎉 Die ganze Räuberbande ist geschnappt! Hol dir die Beute aus dem Versteck zurück.', 5000); S.gangCaught = today(); } save(); } }
function updateGang(dt) { if (!GANG.built) return; const all = [GANG.boss, ...GANG.men]; GANG.fire.fire.scale.y = 1 + Math.sin(T * 11) * .2; GANG.fire.fl.intensity = 26 + Math.sin(T * 17) * 5;
  const pd = P.scene === village ? P.pos.distanceTo(HIDEOUT) : 1e9; if (!S.ev1 && P.mode === 'walk' && P.scene === village && Math.hypot(P.pos.x - HIDEOUT.x + 5, P.pos.z - HIDEOUT.z + 5) < 3.6) pileAct();
  if (pd < 40 && !S.hideKnown) { S.hideKnown = 1; toast('🦹 Du hast das geheime Räuberversteck entdeckt! (Jetzt auf der Karte)', 3500); save(); }
  for (const a of all) { if (a.frozenT > 0) { a.frozenT -= dt; a.spd = 0; tickA(a, dt); continue; } if (a.esc) { const l = moveA(a, HIDEOUT.x, HIDEOUT.z, 7, dt); tickA(a, dt); if (l < 5) { a.esc = 0; } continue; } if (a.caught) { if (a.jailT > 0) { a.jailT -= dt; if (a.jailT <= 0) toYard(a); } a.spd = 0; tickA(a, dt, { ride: true }); continue; } if (a.job) { continue; }
    if (GANG.fight && pd < 40) { const d = moveA(a, P.pos.x + Math.sin(a.m.id) * 4, P.pos.z + Math.cos(a.m.id) * 4, 3.5, dt); a.thT = (a.thT || 1 + Math.random()) - dt; if (a.thT <= 0 && d < 14) { a.thT = 1.6 + Math.random(); npcThrow(a.m); } }
    else { a.spd = 0; const ry = Math.atan2(HIDEOUT.x - a.m.position.x, HIDEOUT.z - a.m.position.z); a.m.rotation.y = ry; }
    tickA(a, dt, { talk: pd < 6 }); }
  if (GANG.fight && pd > 60) GANG.fight = false;
  updateGangJail(dt);
  updateHeist(dt); }
// ---- Gefängnishof: gefangene Räuber, Ausbruch oder Befreiung durch Bommels Securitys ----
const YARD = { built: false };
function yardPos() { return new THREE.Vector3(NEU.polizei.x, 0, NEU.polizei.z + 15); }
function buildYard() { if (YARD.built) return; YARD.built = true; clearTreesAround(yardPos(), 11); const c = yardPos(), M = new THREE.MeshStandardMaterial({ color: 0x8a909a, metalness: .7, roughness: .4 }), g = new THREE.Group(); for (let i = 0; i < 40; i++) { const a = i / 40 * Math.PI * 2, x = Math.cos(a) * 8, z = Math.sin(a) * 6; const p = new THREE.Mesh(new THREE.CylinderGeometry(.06, .06, 3.2, 6), M); p.position.set(x, 1.6, z); g.add(p); if (i % 2 === 0) circles.push({ x: c.x + x, z: c.z + z, r: .7 }); } const wire = new THREE.Mesh(new THREE.TorusGeometry(1, .04, 4, 48), M); wire.scale.set(8, 6, 1); wire.rotation.x = Math.PI / 2; wire.position.y = 3.1; g.add(wire); const tw = new THREE.Mesh(new THREE.BoxGeometry(2, 6, 2), new THREE.MeshStandardMaterial({ color: 0xdfe4ec })); tw.position.set(8.5, 3, -6.5); g.add(tw); const lamp = new THREE.SpotLight(0xfff6d0, 40, 30, .6, .5); lamp.position.set(8.5, 6.5, -6.5); lamp.target.position.set(0, 0, 0); g.add(lamp, lamp.target); g.position.set(c.x, W.H(c.x, c.z), c.z); village.add(g); colliders.push({ x: c.x + 8.5, z: c.z - 6.5, hw: 1.1, hd: 1.1, ry: 0 }); const sg = new THREE.Mesh(new THREE.PlaneGeometry(3, .9), new THREE.MeshStandardMaterial({ map: signTex('Gefängnishof'), roughness: .9 })); sg.position.set(c.x, W.H(c.x, c.z) + 3.6, c.z - 6.2); village.add(sg); }
function toYard(a) { buildYard(); const c = yardPos(), i = [GANG.boss, ...GANG.men].indexOf(a); a.m.position.set(c.x - 4 + i * 2.6, W.H(c.x, c.z), c.z + (i % 2 ? 1.5 : -1)); a.m.rotation.y = Math.PI; a.inYard = 1; if (a.sack) { a.m.remove(a.sack); a.sack = null; } if ([GANG.boss, ...GANG.men].every(x => x.inYard)) { S.gangEsc = Date.now() + (window.__escS || (360 + Math.random() * 300)) * 1000; newsBanner('🚔 Die ganze Räuberbande sitzt im Gefängnishof! Ob sie da bleibt …?', 10); save(); } }
function updateGangJail(dt) { const all = [GANG.boss, ...GANG.men]; if (!S.gangEsc) return; if (Date.now() < S.gangEsc) { if (!all.every(a => a.inYard)) for (const a of all) { if (!a.caught) { a.caught = 1; a.hp = 0; } if (!a.inYard) toYard(a); } return; }
  S.gangEsc = 0; const bommel = !S.mayorDown && Math.random() < .55; for (const a of all) { a.caught = 0; a.inYard = 0; a.hp = a === GANG.boss ? 5 : 3; a.esc = 1; a.job = 0; } GANG.fight = false; save();
  if (bommel) { const c = yardPos(); for (let i = 0; i < 2; i++) { const g = mkActor({ coat: 0x111111, hat: 0x111111 }, c.x + 6 + i * 2, c.z - 8, { name: 'Security' }); g.m.scale.setScalar(1.25); sayA(g, i ? 'Befehl vom Bürgermeister!' : 'Aufmachen! Die kommen mit uns!', 5); setTimeout(() => { village.remove(g.m); CH.forget(g.m); }, 12000); } sayA(GANG.boss, 'Danke, Boss Bommel! Hahaha!', 5); newsBanner('😡 Bommels Securitys haben die Räuberbande aus dem Gefängnis befreit! Sie flüchten in den Wald!', 14); mayorEarn(80); }
  else { FX.emit(yardPos().setY(W.H(yardPos().x, yardPos().z) + .3), 60, { speed: 3, life: 1.2, size: .4, color: 0x7a5a3a, grav: 4 }); sayA(GANG.boss, 'Der Tunnel ist fertig! LAUFT!', 5); newsBanner('🕳️ AUSBRUCH! Räuber Rolfs Bande hat einen Tunnel gegraben und ist geflohen!', 14); } siren(); }
function npcThrow(m, bommel = false) { const b = new THREE.Mesh(ballGeo, ballMat); b.position.copy(m.position).setY(m.position.y + 1.3); const to = P.pos.clone().setY(P.pos.y + 1).sub(b.position), l = to.length(), t = l / 14; b.userData.v = new THREE.Vector3(to.x / t, (to.y + .5 * 14 * t * t) / t, to.z / t); b.userData.t = 3; b.userData.fromNpc = 1; village.add(b); balls.push(b); }
// ---- Einbrüche in der Nacht ----
const HEIST_T = { juwelier: ['Juwelier Funkel', 120], bank: ['Wichtelbank', 250], mall: ['Nordstern Center', 90] };
function heistTarget() { const c = ['juwelier', 'bank', 'mall']; if (!S.locked && S.house && S.house !== 'none' && !S.build) c.push('home'); const res = V.doors.filter(d => /^n\d/.test(d.id)); c.push(res[Math.floor(Math.random() * res.length)].id); return c[Math.floor(Math.random() * c.length)]; }
function startHeist(tid) { const d = V.doors.find(x => x.id === tid); if (!d || CR.heist) return; const free = GANG.men.filter(a => !a.caught && !a.job); if (free.length < 1) return; const crew = free.slice(0, 2);
  CR.heist = { tid, d, crew, ph: 'go', t: 0, name: tid === 'home' ? 'dein Haus' : HEIST_T[tid] ? HEIST_T[tid][0] : 'ein Wohnhaus' };
  for (const a of crew) { a.job = 1; a.loot = 0; const r = 18; a.m.position.set(d.pos.x + (Math.random() - .5) * r, 0, d.pos.z + r); a.m.position.y = W.H(a.m.position.x, a.m.position.z); } }
function updateHeist(dt) { const H = CR.heist; CR.heistT -= dt;
  if (!H) { if (CR.heistT <= 0 && !S.gangJob) { CR.heistT = window.__heistS || 240; if (isNight() || Math.random() < .15) startHeist(heistTarget()); } return; }
  H.t += dt; const d = H.d;
  for (const a of H.crew) { if (a.caught) continue;
    if (H.ph === 'go') { if (moveA(a, d.pos.x + (a === H.crew[0] ? -1 : 1), d.pos.z, 5.5, dt) < .6) a.at = 1; }
    else if (H.ph === 'break') { a.spd = 0; a.m.rotation.y = d.ry + Math.PI; }
    else if (H.ph === 'flee') { a.loot = 1; if (!a.sack) { a.sack = new THREE.Mesh(new THREE.SphereGeometry(.32, 10, 8), new THREE.MeshStandardMaterial({ color: 0x8a7a5a, roughness: 1 })); a.sack.position.set(0, 1.1, -.35); a.m.add(a.sack); } const seen = P.scene === village && P.pos.distanceTo(a.m.position) < 14; if (seen && Math.random() < dt * .4) sayA(a, ['Lauf! Da ist jemand!', 'Schnell weg hier!', 'Uns kriegt keiner!'][Math.floor(Math.random() * 3)]); const l = moveA(a, HIDEOUT.x, HIDEOUT.z, seen ? 7.8 : 6.2, dt); if (Math.random() < dt * 3) trackAt(a.m.position.x, a.m.position.z, a.m.rotation.y, Math.random() < .5 ? 1 : -1); if (l < 4) { a.job = 0; a.loot = 0; if (a.sack) { a.m.remove(a.sack); a.sack = null; } GANG.stash += 30; mayorEarn(30); } }
    tickA(a, dt); }
  if (H.ph === 'go' && (H.crew.every(a => a.at || a.caught) || H.t > 25)) { H.ph = 'break'; H.t = 0; H.crew.forEach(a => a.m.position.set(d.pos.x + (Math.random() - .5) * 2, W.H(d.pos.x, d.pos.z), d.pos.z + (Math.random() - .5) * 2)); }
  if (H.ph === 'break') { if (H.t > 1 && !H.alarm) { H.alarm = alarmAt(d); const dist = P.scene === village ? P.pos.distanceTo(d.pos) : 999; newsBanner('🚨 RAUBÜBERFALL bei ' + H.name + '! Die Räuber flüchten Richtung Wald im Westen.'); if (dist < 90) siren(); if (H.tid === 'home') { const f = (S.furn || []).splice(0, 1)[0]; if (f) GANG.stolen.push(f); S.robbed = (S.robbed || 0) + 1; save(); } CR.clues.push({ x: d.pos.x + 1.5, z: d.pos.z + .8, where: H.name, t: 600 }); } if (H.t > 6) { H.ph = 'flee'; H.t = 0; } }
  if (H.ph === 'flee' && (H.crew.every(a => !a.job || a.caught) || H.t > 90)) { H.crew.forEach(a => { a.job = 0; if (a.sack) { a.m.remove(a.sack); a.sack = null; } }); if (H.alarm) setTimeout(() => { village.remove(H.alarm.g); }, 30000); CR.heist = null; } }
function alarmAt(d) { const g = new THREE.Group(); g.position.set(d.pos.x, W.H(d.pos.x, d.pos.z), d.pos.z); const l = new THREE.PointLight(0xff2020, 0, 22, 1.4); l.position.y = 3; g.add(l); const b = new THREE.Mesh(new THREE.SphereGeometry(.25, 10, 8), new THREE.MeshStandardMaterial({ color: 0xff2020, emissive: 0xff0000, emissiveIntensity: 2 })); b.position.y = 3.4; g.add(b);
  const shards = new THREE.InstancedMesh(new THREE.TetrahedronGeometry(.12), new THREE.MeshStandardMaterial({ color: 0xcfeaff, transparent: true, opacity: .8, roughness: .05, metalness: .5 }), 24); for (let i = 0; i < 24; i++) shards.setMatrixAt(i, new THREE.Matrix4().compose(new THREE.Vector3((Math.random() - .5) * 3, .05, (Math.random() - .5) * 2 + .6), new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.random() * 3, Math.random() * 3, 0)), new THREE.Vector3(1, .4, 1))); g.add(shards);
  village.add(g); const al = { g, l, b }; CR.alarms.push(al); noiseBurst(.5, 2400, .5); return al; }
function updateAlarms(dt) { for (const a of CR.alarms) if (a.g.parent) { const on = (T * 4 | 0) % 2; a.l.intensity = on ? 40 : 0; a.b.visible = !!on; } for (const c of CR.clues) c.t -= dt; CR.clues = CR.clues.filter(c => c.t > 0); }
function clueNear() { if (P.scene !== village) return null; for (const c of CR.clues) if (Math.hypot(P.pos.x - c.x, P.pos.z - c.z) < 2) return { t: 'hspot', s: { fn: () => { c.t = 0; addXP(10); toast('🔎 Spuren bei ' + c.where + ': eingeschlagenes Glas, schwarze Fussspuren und Fingerabdrücke von Räuber Rolfs Bande. Die Spur führt in den Wald im Nordwesten!', 6000); if (!S.notes) S.notes = []; } }, label: '🔎 Spuren untersuchen' }; return null; }
// ---- Selber einbrechen ----
function breakIn(kind) { const p = panel(`<h2>🦹 Einbruch</h2><p class="say">${{ palast: 'Bommels Goldtresor! 16-mal knacken, schnell!', bank: 'Der Tresor! Knack das Schloss: tippe 10-mal schnell auf «Knacken», bevor der Alarm losgeht.', juwelier: 'Die Vitrine einschlagen und den Schmuck schnappen?', shop: 'Etwas einstecken, ohne zu bezahlen?', house: 'Die Schubladen durchsuchen?' }[kind]}</p><div id="brk" style="height:12px;background:#ffffff22;border-radius:8px;overflow:hidden;margin:8px 0"><i style="display:block;height:100%;width:0;background:#ffd24a"></i></div><button class="btn" data-b>🔓 Knacken</button><button class="btn ghost" data-close>Lieber nicht</button>`);
  let n = 0, need = kind === 'bank' ? 10 : kind === 'palast' ? (S.catKey ? 6 : 16) : 4; p.querySelector('[data-b]').onclick = () => { n++; sfx('click'); p.querySelector('#brk i').style.width = (100 * n / need) + '%'; if (n >= need) { closePanel(); const loot = { bank: 280, palast: 600, juwelier: 150, shop: 40, house: 20 + Math.floor(Math.random() * 30) }[kind]; if (loot) addCandy(loot); if (kind === 'juwelier') { S.jewels = S.jewels || {}; S.jewels.diamant = (S.jewels.diamant || 0) + 1; } if (kind === 'shop') { S.finv = S.finv || {}; S.finv.konsole = (S.finv.konsole || 0) + 1; }
      const done = S.gangJob && ((S.gangJob === 'bank' && kind === 'bank') || (S.gangJob === 'juwelier' && kind === 'juwelier') || (S.gangJob === 'mall' && kind === 'shop')); if (done) { S.gangJob = ''; GANG.stash += 60; }
      crime({ bank: 5, palast: 5, juwelier: 3, shop: 2, house: 2 }[kind], { bank: 'Bankraub', palast: 'Einbruch beim Bürgermeister', juwelier: 'Juwelenraub', shop: 'Ladendiebstahl', house: 'Einbruch' }[kind], loot); toast(loot ? '💰 Beute: ' + loot + ' 🍬! Weg hier!' : '💎 Geschnappt! Weg hier!', 2500); } }; }

buildHideout();

// ================= Bürgermeister-Palast, Securitys, Steuern, Brände, Bettler =================
const PALACE = new THREE.Vector3(-158, 0, -62);
const MAYOR = { guards: [], col: null, taxT: 420, fires: [], beggars: [] };
function goldify(o) { o.traverse(m => { if (m.isMesh && m.material) { m.material = m.material.clone(); m.material.color = new THREE.Color(0xe8b830); m.material.metalness = .9; m.material.roughness = .25; m.material.map = null; m.material.needsUpdate = true; } }); }
function buildPalace() { const P0 = PALACE; clearTreesAround(P0, 30); const g = new THREE.Group(); g.position.set(P0.x, W.H(P0.x, P0.z), P0.z); const ry = Math.atan2(-P0.x, -P0.z); g.rotation.y = ry; village.add(g); MAYOR.g = g;
  const M = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: .5, ...o }), gold = M(0xe8b830, { metalness: .9, roughness: .25 });
  const main = MD.makeBuilding({ w: 18, d: 12, h: 4, wall: 'woodCream', roof: 'roofDark', floors: 3, door: 1, seed: 99, sign: 'Palast des Bürgermeisters' }); g.add(main); main.traverse(m => { if (m.isMesh && m.material && m.position.y > 13) { m.material = gold; } });
  for (const s of [-1, 1]) { const tw = new THREE.Mesh(new THREE.CylinderGeometry(2, 2.2, 17, 20), M(0xf2ece0)); tw.position.set(s * 10.5, 8.5, 0); g.add(tw); const cp = new THREE.Mesh(new THREE.ConeGeometry(2.6, 4, 20), gold); cp.position.set(s * 10.5, 19, 0); g.add(cp); const fl = new THREE.Mesh(new THREE.PlaneGeometry(1.4, .9), M(0xc4161c, { side: THREE.DoubleSide })); fl.position.set(s * 10.5 + .7, 21.8, 0); g.add(fl); const fp = new THREE.Mesh(new THREE.CylinderGeometry(.04, .04, 2), gold); fp.position.set(s * 10.5, 21.5, 0); g.add(fp); MAYOR.flags = (MAYOR.flags || []).concat(fl); }
  for (const s of [-1, 1]) for (let k = 0; k < 2; k++) { const c = new THREE.Mesh(new THREE.CylinderGeometry(.45, .5, 7, 16), M(0xffffff)); c.position.set(s * (2.4 + k * 2.4), 3.5, 7.2); g.add(c); } const port = new THREE.Mesh(new THREE.BoxGeometry(11, .6, 3), M(0xf2ece0)); port.position.set(0, 7.2, 6.4); g.add(port); const ped = new THREE.Mesh(new THREE.ConeGeometry(6.2, 2, 3), gold); ped.rotation.z = Math.PI / 2; ped.rotation.y = Math.PI / 2; ped.scale.set(1, .5, 1); ped.position.set(0, 8.4, 7.4); g.add(ped);
  // Goldzaun mit Tor
  const R = 22; for (let i = 0; i < 70; i++) { const a = i / 70 * Math.PI * 2; if (Math.abs(Math.atan2(Math.sin(a - Math.PI / 2), Math.cos(a - Math.PI / 2))) < .13) continue; const x = Math.cos(a) * R, z = Math.sin(a) * R; const b = new THREE.Mesh(new THREE.CylinderGeometry(.06, .06, 2.4, 6), gold); b.position.set(x, 1.2, z); g.add(b); const tip = new THREE.Mesh(new THREE.ConeGeometry(.12, .3, 6), gold); tip.position.set(x, 2.5, z); g.add(tip); }
  const wv = new THREE.Vector3(); for (let i = 0; i < 40; i++) { const a = i / 40 * Math.PI * 2; if (Math.abs(Math.atan2(Math.sin(a - Math.PI / 2), Math.cos(a - Math.PI / 2))) < .13) continue; wv.set(Math.cos(a) * R, 0, Math.sin(a) * R).applyAxisAngle(new THREE.Vector3(0, 1, 0), ry); circles.push({ x: P0.x + wv.x, z: P0.z + wv.z, r: 1.7 }); }
  for (const s of [-1, 1]) { const gp = new THREE.Mesh(new THREE.BoxGeometry(1, 3.4, 1), M(0xf2ece0)); gp.position.set(s * 3.2, 1.7, R); g.add(gp); const lion = new THREE.Mesh(new THREE.SphereGeometry(.5, 12, 10), gold); lion.position.set(s * 3.2, 3.8, R); g.add(lion); wv.set(s * 3.2, 0, R).applyAxisAngle(new THREE.Vector3(0, 1, 0), ry); circles.push({ x: P0.x + wv.x, z: P0.z + wv.z, r: .8 }); }
  const gate = new THREE.Group(); for (let i = -6; i <= 6; i++) { const b = new THREE.Mesh(new THREE.CylinderGeometry(.05, .05, 2.6, 6), gold); b.position.set(i * .45, 1.3, 0); gate.add(b); } gate.position.set(0, 0, R); g.add(gate); MAYOR.gate = gate; wv.set(0, 0, R).applyAxisAngle(new THREE.Vector3(0, 1, 0), ry); MAYOR.gateCol = { x: P0.x + wv.x, z: P0.z + wv.z, hw: 2.9, hd: .3, ry }; colliders.push(MAYOR.gateCol); MAYOR.gatePos = new THREE.Vector3(P0.x + wv.x * 1.12, 0, P0.z + wv.z * 1.12);
  // Brunnen, goldene Statue, Helikopterlandeplatz, Pool
  const fb = new THREE.Mesh(new THREE.CylinderGeometry(3, 3.2, .6, 32), M(0xf2ece0)); fb.position.set(0, .3, 14); g.add(fb); const fw = new THREE.Mesh(new THREE.CircleGeometry(2.8, 32), M(0x4ab8e8, { emissive: 0x0a3a5a, emissiveIntensity: .5, roughness: .03 })); fw.rotation.x = -Math.PI / 2; fw.position.set(0, .62, 14); g.add(fw);
  const st = MD.makeWichtel({ coat: 'coatRed', hat: 0x1f1f1f, beard: true }); st.scale.setScalar(2.2); st.position.set(0, .6, 14); goldify(st); g.add(st); MAYOR.statue = st; { const v = new THREE.Vector3(0, 0, 14).applyAxisAngle(new THREE.Vector3(0, 1, 0), ry); MAYOR.statueW = new THREE.Vector3(P0.x + v.x, 0, P0.z + v.z); }
  const hp = new THREE.Mesh(new THREE.CylinderGeometry(4, 4, .15, 32), M(0x3a3a3a)); hp.position.set(-14, .08, 6); g.add(hp); const hH = new THREE.Mesh(new THREE.PlaneGeometry(3, 3), new THREE.MeshBasicMaterial({ map: signTex('H'), transparent: true })); hH.rotation.x = -Math.PI / 2; hH.position.set(-14, .17, 6); g.add(hH);
  const heli = new THREE.Group(); const hb = new THREE.Mesh(new THREE.SphereGeometry(1.4, 16, 12), M(0xc4161c, { metalness: .5 })); hb.scale.set(1.5, 1, 1); hb.position.y = 1.4; heli.add(hb); const tail = new THREE.Mesh(new THREE.CylinderGeometry(.2, .1, 3.5), hb.material); tail.rotation.z = Math.PI / 2; tail.position.set(-3, 1.6, 0); heli.add(tail); const rot = new THREE.Mesh(new THREE.BoxGeometry(7, .06, .3), M(0x222222)); rot.position.y = 2.6; heli.add(rot); for (const s of [-1, 1]) { const sk = new THREE.Mesh(new THREE.BoxGeometry(3, .1, .1), M(0x222222)); sk.position.set(0, .1, s * .8); heli.add(sk); } heli.position.set(-14, .15, 6); g.add(heli); MAYOR.rotor = rot;
  const pool = new THREE.Mesh(new THREE.BoxGeometry(8, .1, 4), M(0x2aa8e8, { emissive: 0x0a4a7a, emissiveIntensity: .5, roughness: .03 })); pool.position.set(13, .05, 8); g.add(pool);
  g.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } }); g.remove(MAYOR.gate); MAYOR.g = lod(bake(g, [MAYOR.rotor, MAYOR.statue, ...(MAYOR.flags || [])]), P0.x, P0.z, 260); MAYOR.g.add(MAYOR.gate); colliders.push({ x: P0.x, z: P0.z, hw: 12.5, hd: 6.5, ry, top: g.position.y + 14 });
  // Securitys am Tor
  for (const s of [-1, 1]) { const p2 = new THREE.Vector3(s * 4.5, 0, R + 1.5).applyAxisAngle(new THREE.Vector3(0, 1, 0), ry); const a = mkActor({ coat: 0x111111, hat: 0x111111, beard: false }, P0.x + p2.x, P0.z + p2.z, { guard: 1, home: P0.clone().add(p2), name: s < 0 ? 'Security Brutus' : 'Security Grimm' }); a.m.scale.setScalar(1.25); const gl = new THREE.Mesh(new THREE.BoxGeometry(.26, .06, .04), new THREE.MeshStandardMaterial({ color: 0x050505, roughness: .1, metalness: .6 })); gl.position.set(0, 1.2, .12); a.m.add(gl); MAYOR.guards.push(a); } }
function palaceNear() { if (P.scene !== village || !MAYOR.gatePos) return null; if (Math.hypot(P.pos.x - MAYOR.gatePos.x, P.pos.z - MAYOR.gatePos.z) < 3) return { t: 'hspot', s: { fn: ringPalace }, label: S.mayorDown ? '🏰 Deinen Palast verwalten' : '🔔 Am Palast klingeln' }; for (const b of MAYOR.beggars) if (P.pos.distanceTo(b.m.position) < 2.2) return { t: 'hspot', s: { fn: () => beggarTalk(b) }, label: '🪙 ' + b.name + ' etwas geben' }; return null; }
function ringPalace() { if (S.mayorDown) return mayorEstatePanel(); sfx('bell'); const p = panel(`<h2>🎩 Bürgermeister Bommel</h2><p class="say">«Was willst DU denn hier? Das ist MEIN Palast! Bezahlt von EUREN Steuern, hehehe. Jeder im Dorf zahlt mir jeden Tag Steuern, sonst holen dich meine Securitys. Und wer nicht zahlt … dessen Haus … nun ja, Häuser brennen manchmal.»</p><p>💰 Bezahlte Steuern bisher: <b>${S.taxPaid || 0} 🍬</b></p><div class="shop"><button class="buy" data-t>💰 Freiwillig Steuern zahlen (10 🍬)</button><button class="buy" data-r>✊ «Du bist ein gemeiner Bürgermeister!»</button></div><button class="btn ghost" data-close>Gehen</button>`);
  p.addEventListener('click', e => { if (e.target.closest('[data-t]')) { if (S.candy < 10) { toast('Zu wenig Zuckerstangen.'); return; } addCandy(-10); S.taxPaid = (S.taxPaid || 0) + 10; toast('🎩 «Brav, brav!»', 2000); save(); closePanel(); } if (e.target.closest('[data-r]')) { closePanel(); for (const a of MAYOR.guards) sayA(a, 'Verschwinde, Kleiner!'); toast('🎩 «Securitys! Werft ihn raus!»', 2500); } }); }
// Steuereintreiber kommt
function updateMayor(dt) { if (S.mayorDown) { for (const b of MAYOR.beggars) b.m.visible = false; updateFires(dt); return; } if (UP.on) { updateFires(dt); return; } if (!MAYOR.guards.length) return; if (MAYOR.rotor) MAYOR.rotor.rotation.y += dt * (MAYOR.heliOn ? 25 : .3); for (const f of MAYOR.flags || []) f.rotation.y = Math.sin(T * 2) * .3;
  const night = isNight(); if (MAYOR.gateCol) { MAYOR.gateCol.hw = night ? 0 : 2.9; MAYOR.gate.rotation.y += ((night ? 1.5 : 0) - MAYOR.gate.rotation.y) * Math.min(1, dt * 2); }
  const inside = P.scene === village && P.pos.distanceTo(PALACE) < 21;
  for (const a of MAYOR.guards) { if (a.frozenT > 0) { a.frozenT -= dt; a.spd = 0; tickA(a, dt); continue; }
    if (night && !a.collect) { moveA(a, a.home.x, a.home.z, 3, dt); if (a.spd === 0) { tickA(a, dt, { ride: true }); if (Math.random() < dt * .1) sayA(a, 'Zzzz …'); continue; } }
    if (!night && inside && !a.collect && P.mode === 'walk') { a.collect = 1; a.angry = 1; sayA(a, 'Unbefugt! Stehen bleiben!'); }
    if (a.collect) { const d = moveA(a, P.pos.x, P.pos.z, a.angry ? 8 : 4.5, dt); if (P.scene !== village || P.mode === 'inside') { if ((a.waitT = (a.waitT || 0) + dt) > 60) { a.collect = 0; a.angry = 0; } } else if (d < 2.2 && !a.angry && P.mode !== 'ui') taxDemand(a); else if (a.angry && d < 1.3 && P.mode !== 'ui') { a.collect = 0; a.angry = 0; arrest(a.name); } if (a.angry && d > 70) { a.collect = 0; a.angry = 0; toast('😮‍💨 Die Securitys haben dich verloren.', 2500); } }
    else moveA(a, a.home.x, a.home.z, 3, dt); tickA(a, dt); }
  if (P.scene === village && P.mode === 'walk' && !MAYOR.guards.some(a => a.collect)) { MAYOR.taxT -= dt; if (MAYOR.taxT <= 0) { MAYOR.taxT = window.__taxS || 600; mayorEarn(60 + mayorLv() * 40); const a = MAYOR.guards[0]; const sp = P.pos, ang = Math.random() * 6.28; a.m.position.set(sp.x + Math.cos(ang) * 25, 0, sp.z + Math.sin(ang) * 25); a.m.position.y = W.H(a.m.position.x, a.m.position.z); a.collect = 1; a.waitT = 0; toast('🕶️ Ein Steuereintreiber vom Bürgermeister kommt auf dich zu …', 3500);
      if (Math.random() < .5) { const res = V.doors.filter(d => /^[nh]\d/.test(d.id)); const d = res[Math.floor(Math.random() * res.length)]; const who = NPCS.find(n => n.home === d.id); burnAt(d.pos, 40, who ? who.n : 'ein Nachbar'); } } }
  updateFires(dt); updateBeggars(dt); }
function wealth() { const est = (S.estates || []).length * 400, hv = { schrott: 0, klein: 150, normal: 350, gross: 700, villa: 1500 }[S.house] || 0; return S.candy + ((S.bank && S.bank.bal) || 0) + est + hv; }
function taxDemand(a) { const W0 = wealth(), rate = .05 + mayorLv() * .025, amt = Math.max(5 * mayorLv(), Math.ceil(W0 * rate)); a.m.rotation.y = Math.atan2(P.pos.x - a.m.position.x, P.pos.z - a.m.position.z);
  const p = panel(`<h2>🕶️ ${a.name}</h2><p class="say">«Steuern für Bürgermeister Bommel! Dein Vermögen: ${W0} 🍬 (Geld, Konto, Häuser). Steuer: ${Math.round(rate * 100)} %. Das macht <b>${amt} 🍬</b>. Zahlen, oder es gibt Ärger. Und dein Haus … das wäre doch schade, wenn es brennt.»</p><div class="shop"><button class="buy" data-pay>💰 Zahlen (${amt} 🍬)</button><button class="buy" data-no>✋ Nein, ich zahle nicht!</button></div>`);
  p.addEventListener('click', e => { if (e.target.closest('[data-pay]')) { let pay = Math.min(S.candy, amt); addCandy(-pay); if (pay < amt && S.bank && S.bank.bal > 0) { const fromB = Math.min(S.bank.bal, amt - pay); S.bank.bal -= fromB; pay += fromB; toast('🏦 Der Rest wurde von deinem Bankkonto abgebucht: ' + fromB + ' 🍬', 3000); } S.taxPaid = (S.taxPaid || 0) + pay; mayorEarn(pay); closePanel(); a.collect = 0; sayA(a, pay < amt ? 'Das ist zu wenig … nächstes Mal mehr!' : 'Gut so. Bis morgen.'); save(); if (pay < amt) refuseTax(a); }
    if (e.target.closest('[data-no]')) { closePanel(); refuseTax(a); } }); }
function refuseTax(a) { sayA(a, 'Das wird dir leidtun! Polizei!', 3); a.collect = 0; a.angry = 0; setTimeout(() => crime(3, 'Steuern nicht bezahlt (Befehl vom Bürgermeister)'), 1200); S.taxRefused = (S.taxRefused || 0) + 1; toast('🔥 Der Security rennt los! Und am Haus von ' + (S.name || 'dir') + ' riecht es plötzlich nach Rauch …', 4500); sfx('fail');
  if (S.house && S.house !== 'none' && S.house !== 'ruine' && !S.build) { const d = homeDoor(); burnAt(d.pos, window.__burnS || 25, null, true); } }
function burnAt(pos, dur, who, home) { const g = new THREE.Group(); g.position.set(pos.x, W.H(pos.x, pos.z), pos.z); const l = new THREE.PointLight(0xff6a20, 60, 30, 1.3); l.position.y = 4; g.add(l); village.add(g); const f = { g, l, t: dur, dur, home, pos: pos.clone() }; MAYOR.fires.push(f);
  if (who) toast('🔥 ' + who + ' hat keine Steuern bezahlt. Die Securitys haben sein Haus angezündet! Er wird abgeführt.', 5000); }
function updateFires(dt) { for (const f of MAYOR.fires) { f.t -= dt; const k = Math.max(0, Math.min(1, f.t / 6)); f.l.intensity = (40 + Math.random() * 40) * k; if (f.t > 0) { const R = W.HOMEREF; let c = f.pos; if (f.home && R.g) c = R.g.position; for (let i = 0; i < 2; i++) FX.emit(new THREE.Vector3(c.x + (Math.random() - .5) * 6, W.H(c.x, c.z) + 1 + Math.random() * 4, c.z + (Math.random() - .5) * 6), 3, { speed: 2.5, life: 1, size: .9, glow: 1, color: [0xff4a10, 0xffb030, 0xff7a20][i % 3], grav: -5 }); FX.emit(new THREE.Vector3(c.x, W.H(c.x, c.z) + 6, c.z), 1, { speed: 1.5, life: 3, size: 2.2, color: 0x333333, grav: -2 }); if (Math.random() < dt * 2) noiseBurst(.25, 500, .08); }
    if (f.t <= 0 && !f.done) { f.done = 1; village.remove(f.g); if (f.home) { S.house = 'ruine'; applyHouse('ruine'); save(); toast('🏚️ Dein Haus ist abgebrannt! Nur noch eine Ruine. Hammer & Söhne können es wieder aufbauen.', 6000); } } }
  MAYOR.fires = MAYOR.fires.filter(f => !f.done); }
// Bettler
const BEGGARS = [['Bettler Fridolin', 6, 16], ['Bettlerin Grete', 0, 0], ['Bettler Hugo', 0, 0]];
function buildBeggars() { const spots = [[6, 16], [NEU.mall.x - 22, NEU.mall.z - 10], [-30, 131]]; ['Bettler Fridolin', 'Bettler Hugo', 'Bettler Kurt'].forEach((n, i) => { const [x, z] = spots[i]; const a = mkActor({ coat: 0x6a5a4a, hat: 0x5a5a5a, beard: true }, x, z, { name: n, beg: 1 }); a.m.rotation.y = Math.atan2(-x, -z); const cup = new THREE.Mesh(new THREE.CylinderGeometry(.12, .1, .2, 10), new THREE.MeshStandardMaterial({ color: 0x8a8a90, metalness: .7 })); cup.position.set(0, .1, .6); a.m.add(cup); const sg = new THREE.Mesh(new THREE.PlaneGeometry(.8, .5), new THREE.MeshStandardMaterial({ map: signTex('Hunger'), roughness: 1 })); sg.position.set(.5, .35, .5); sg.rotation.x = -.6; a.m.add(sg); circles.push({ x, z, r: .5 }); MAYOR.beggars.push(a); }); }
function updateBeggars(dt) { for (const b of MAYOR.beggars) { tickA(b, dt, { ride: true }); if (P.scene === village && P.pos.distanceTo(b.m.position) < 5 && Math.random() < dt * .08) sayA(b, ['Hast du eine Zuckerstange für mich?', 'Bitte, nur eine kleine Spende …', 'Mir ist so kalt …'][Math.floor(Math.random() * 3)]); } }
function beggarTalk(b) { const p = panel(`<h2>🪙 ${b.name}</h2><p class="say">«${b.name === 'Bettler Fridolin' && (S.karma || 0) >= 15 ? 'Du bist so gut zu mir. Ich verrate dir zwei Geheimnisse: Meine Familie suchte schon vor 1000 Jahren den Nordstern-Schatz, genau wie deine Vorfahren! Frag den Schatzsucher Gottfried. Und: Hinter der Bäckerei ist eine alte Kellertür. Das Passwort für den Geheimclub ist «Nordstern».' : 'Seit der Bürgermeister die Steuern so hoch gemacht hat, habe ich kein Haus mehr. Er hat es anzünden lassen … Hast du etwas für mich?'}»</p><div class="shop"><button class="buy" data-g="1">1 🍬 geben</button><button class="buy" data-g="5">5 🍬 geben</button><button class="buy" data-g="10">10 🍬 geben</button></div><button class="btn ghost" data-close>Tschüss</button>`);
  p.addEventListener('click', e => { const g = e.target.closest('[data-g]'); if (!g) return; const n = +g.dataset.g; if (S.candy < n) { toast('Du hast selber nicht so viel.'); return; } addCandy(-n); S.karma = (S.karma || 0) + n; addXP(n * 2); if (n >= 5) recruit(b.name); sayA(b, n >= 5 ? 'Danke! Du hast ein grosses Herz!' : 'Merci vielmal!'); sfx('coin'); P.cheer = 1; if (b.name === 'Bettler Fridolin' && S.karma >= 15 && !S.tipFrido) { S.tipFrido = 1; } save(); beggarTalk(b); }); }

buildPalace(); buildBeggars();

// ================= Der Nordstern-Schatz: 1000 Jahre alt, sieben Zeichen =================
const SCHATZHAUS = new THREE.Vector3(150, 0, -25);
const TCLUES = [
  { n: 'Die uralte Tanne', at: () => TREAS.oldTree, r: 3, txt: 'Wo das Wasser schläft und eine Insel träumt, liegt das zweite Zeichen.' },
  { n: 'Der Stein auf der Insel', at: () => new THREE.Vector3(LAKEC.x + 2.5, 0, LAKEC.z - 1.5), r: 2.2, txt: 'Wenn die Glocke zwölfmal schlägt, schau dem Rathaus in die Augen.' },
  { n: 'Das Rathaus um Mittag', at: () => doorPos('rathaus'), r: 3, need: () => { const h = gameHour(); return h >= 12 && h < 13; }, no: 'Hier ist nichts … Vielleicht zu einer bestimmten Uhrzeit?', txt: 'Im Bauch des Eises leuchten Zeichen nur, wenn der Mond scheint.' },
  { n: 'Die Leuchtschrift in der Eishöhle', at: () => new THREE.Vector3(-60, 0, -101), r: 3.5, need: () => isNight(), no: 'Die Wände sind dunkel. Vielleicht leuchtet hier etwas, wenn der Mond scheint?', txt: 'Der Gierige steht aus Gold. Grabe zu seinen Füssen, wenn seine Wächter schlafen.' },
  { n: 'Unter der Goldstatue', at: () => MAYOR.statueW, r: 3, need: () => isNight(), no: 'Die Securitys schauen her! Komm wieder, wenn sie schlafen.', txt: 'Die Diebe des Waldes hüten den sechsten Stein in ihrer Höhle, tief im versteckten Tal.' },
  { n: 'Der Stein in der Räuberhöhle', at: () => new THREE.Vector3(HIDEOUT.x + 1.5, 0, HIDEOUT.z - 9.2), r: 4, need: () => S.gang || (GANG.boss && GANG.boss.caught), no: 'Räuber Rolf versperrt dir den Weg: «Das ist unsere Höhle!» (Mach bei der Bande mit oder schnapp sie.)', txt: 'Wo einst der Frostgraf allein war, zeigt der Himmel den letzten Weg.' },
  { n: 'Das Himmelszeichen am Eisturm', at: () => TOWER.clone(), r: 9, txt: 'Das Herz des Dorfes öffnet sich nur für den, der alle sieben Zeichen trägt. Grabe unter dem grossen Baum auf dem Dorfplatz.' },
];
const TREAS = { oldTree: new THREE.Vector3(108, 0, -128), stones: [] };
const LAKEC = W.LAKE;
function buildTreasure() {
  // Haus des alten Schatzsuchers
  { const p = SCHATZHAUS; clearTreesAround(p, 9); const o = { w: 6, d: 5, h: 3.4, col: 0x6a5a4a, roof: 0x3a2a1a, sign: 'Schatzsucher', door: 0x8a5a24 }; const m = fancyShop(o, 'wood', 'roofGreen'); placeProp(m, p, o.w, o.d, o.h); const fr = front(p, o.d / 2 + 1.3); V.doors.push({ id: 'schatzhaus', name: 'Haus des Schatzsuchers', job: 'schatzhaus', x: p.x, z: p.z, ry: m.rotation.y, far: 1, pos: new THREE.Vector3(fr[0], W.H(fr[0], fr[1]), fr[1]) }); }
  // Uralte Riesentanne
  { const p = TREAS.oldTree; clearTreesAround(p, 8); const g = new THREE.Group(); const trunk = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.8, 9, 12), new THREE.MeshStandardMaterial({ map: MD.T.wood, color: 0x5a3a24, roughness: 1 })); trunk.position.y = 4.5; g.add(trunk); for (let i = 0; i < 6; i++) { const c = new THREE.Mesh(new THREE.ConeGeometry(7 - i * .9, 6, 10), new THREE.MeshStandardMaterial({ color: 0x1f4a2a, roughness: .9 })); c.position.y = 8 + i * 3.2; g.add(c); const sn = new THREE.Mesh(new THREE.ConeGeometry(6.4 - i * .9, 2.2, 10), new THREE.MeshStandardMaterial({ color: 0xf2f6ff, roughness: 1 })); sn.position.y = 9.5 + i * 3.2; g.add(sn); } for (let i = 0; i < 5; i++) { const r = new THREE.Mesh(new THREE.CylinderGeometry(.25, .4, 3, 6), trunk.material); const a = i * 1.26; r.position.set(Math.cos(a) * 1.8, .3, Math.sin(a) * 1.8); r.rotation.set(Math.sin(a) * 1.2, 0, -Math.cos(a) * 1.2); g.add(r); } g.position.set(p.x, W.H(p.x, p.z) - .2, p.z); g.traverse(o => { if (o.isMesh) o.castShadow = true; }); village.add(g); lod(bake(g), p.x, p.z, 230); circles.push({ x: p.x, z: p.z, r: 1.9 }); }
  // Runensteine (klein, halb im Schnee: schwer zu finden)
  TCLUES.forEach((c, i) => { const p = c.at(); if (!p) return; const off = i === 0 ? [2.6, 0] : i === 6 ? [5, 4] : i === 2 ? [4.5, 2.5] : [0, 0]; const s = new THREE.Mesh(new THREE.DodecahedronGeometry(.45), new THREE.MeshStandardMaterial({ color: 0x6a6a72, roughness: .9, emissive: 0x2a6aff, emissiveIntensity: 0 })); s.scale.set(1, .6, .8); s.position.set(p.x + off[0], W.H(p.x + off[0], p.z + off[1]) + .1, p.z + off[1]); village.add(s); TREAS.stones[i] = s; });
}
function treasureNear() { if (P.scene !== village) return null; S.tclues = S.tclues || [];
  if (S.tclues.length >= 7 && Math.hypot(P.pos.x, P.pos.z) < 6.5) return { t: 'hspot', s: { fn: openVault }, label: '⛏️ Unter dem grossen Baum graben' };
  const i = S.tclues.length; if (i >= 7 || (i === 0 && !S.tipGott)) return null; const c = TCLUES[i], p = c.at(); if (!p) return null; const st = TREAS.stones[i]; const sp = st ? st.position : p;
  if (Math.hypot(P.pos.x - sp.x, P.pos.z - sp.z) < c.r) return { t: 'hspot', s: { fn: () => findClue(i) }, label: '🔍 Etwas Seltsames untersuchen' }; return null; }
function findClue(i) { const c = TCLUES[i]; if (c.need && !c.need()) { toast('🤔 ' + c.no, 4000); return; } S.tclues.push(i); addXP(40); sfx('rank'); P.cheer = 1.4; const st = TREAS.stones[i]; if (st) { st.material.emissiveIntensity = 2; FX.emit(st.position.clone().setY(st.position.y + .5), 40, { speed: 2, life: 1.2, size: .3, glow: 1, color: 0x6ab8ff, grav: -1 }); }
  S.notes = S.notes || []; S.notes.push('Schatz-Zeichen ' + (i + 1) + ': ' + c.txt);
  panel(`<h2>✨ Zeichen ${i + 1} von 7: ${c.n}</h2><p class="say">Runen leuchten blau auf. Du liest:<br><b>«${c.txt}»</b></p><p style="font-size:.8rem">Steht jetzt auch in deinem Buch (🔎 Fall).</p><button class="btn" data-close>Weiter suchen</button>`); save(); }
function gottfriedTalk() { const n = (S.tclues || []).length; S.tipGott = 1; save();
  speakWichtel('Gottfried', 'Eine alte Karte führt durch fünf Dörfer. Gute Reise!');
  panel(`<h2>🗺️ Schatzsucher Gottfried</h2><p class="say">«${n >= 7 ? 'Du hast alle sieben Zeichen?! Dann geh zum Herzen des Dorfes. Ich bin zu alt, aber du schaffst das!' : n ? 'Du hast schon ' + n + ' Zeichen gefunden! Weiter so. Ich habe in 60 Jahren nur das erste gefunden …' : 'Ah, ein junger Wichtel! Seit 1000 Jahren sucht man den Schatz von König Nordbart. Auch deine Vorfahren haben ihn gesucht, das weiss ich von ihrem alten Tagebuch hier. Ich selbst suche seit 60 Jahren. Einen Tipp gebe ich dir: Mein Grossvater sagte immer: «Der Weg beginnt beim ältesten Lebewesen des Waldes.» Das ist die uralte Riesentanne im Nordosten, viel grösser als alle anderen Bäume. Such an ihren Wurzeln nach einem Stein, der anders aussieht. Viel Glück!'}»</p><p style="font-size:.8rem">🗒️ Im Tagebuch deiner Vorfahren steht nur ein Satz: «Wir waren die Hüter des ersten Zeichens.»</p><button class="btn" data-maps>📜 Weitere Schatzkarten</button><button class="btn ghost" data-close>Danke</button>`).querySelector('[data-maps]').onclick = huntPanel; }
// Schatzkammer
let vaultOpening = false;
function openVault() { if (vaultOpening || IN?.door?.id === 'vault') return; vaultOpening = true; if (S.treasure) { toast('Die Schatzkammer ist leer. Den Schatz hast du schon!', 2500); } sfx('creak'); toast('⛏️ Du gräbst … KLONG! Eine alte Falltür!', 2500); setTimeout(() => { ROOMS.vault = ROOMS.vault || TRE.buildVault(); const d = { id: 'vault', name: 'Schatzkammer', pos: new THREE.Vector3(6.5, 0, 0), ry: Math.PI / 2 }; enterBuilding(d); setTimeout(() => { vaultOpening = false; if (IN?.door?.id === 'vault') loreRide(); }, 1200); }, 1500); }
function loreRide() { const slides = ['Vor 1000 Jahren lebte im hohen Norden König Nordbart. Er fand den Nordstern, das hellste Licht der Welt.', 'Viele wollten seinen Schatz stehlen. Darum baute er tief unter dem Dorf eine Kammer voller Fallen.', 'Sieben Wächter-Familien bekamen je ein Zeichen. Eine davon war deine Familie. Seit 1000 Jahren haben alle danach gesucht …', 'Und jetzt stehst DU hier. Pass auf die Pendel, die Eiszapfen und die Stacheln auf!']; let i = 0;
  const ov = document.createElement('div'); ov.style.cssText = 'position:fixed;inset:0;z-index:60;background:#000c;color:#f2e2b8;display:flex;flex-direction:column;align-items:center;justify-content:center;padding:30px;text-align:center;font:600 1.25rem Georgia,serif;gap:20px'; document.body.appendChild(ov); P.mode = 'ui';
  const show = () => { ov.innerHTML = `<div style="font-size:2.6rem">${['👑', '🏰', '🛡️', '⚔️'][i]}</div><div style="max-width:560px">${slides[i]}</div><button class="btn" id="loreBtn">${i < 3 ? 'Weiter ▶' : 'Los geht’s!'}</button>`; ov.querySelector('button').onclick = () => { i++; if (i < 4) show(); else { ov.remove(); P.mode = 'inside'; } }; }; show(); }
function updateVaultMain(dt) {
  const room = IN, vault = room.vault;
  vault.hurtT = Math.max(0, (vault.hurtT || 0) - dt);
  const hit = TRE.updateVault(vault, T, dt, P.pos);
  if (!hit || P.mode !== 'inside' || vault.hurtT > 0 || vault.falling) return;
  vault.falling = true;
  vault.hurtT = 2;
  sfx('fail');
  haptic([200, 80, 200]);
  S.energy = Math.max(0, (S.energy || 0) - 10);
  needs();
  vault.cp = 0;
  fade(() => {
    vault.falling = false;
    if (IN !== room || P.scene !== room.scene) return;
    expansionTeleport(new THREE.Vector3(vault.kx, 0, -room.D + 3), Math.PI);
  });
  toast('💥 ' + hit + '! Du fällst in den Kerker. Die Leiter ist am anderen Ende.', 4500);
}
function vaultChest() { const C = IN.vault.chest; if (S.treasure) { toast('Die Truhe ist leer.', 1500); return; } S.treasure = 1; C.lid.rotation.x = -1.9; C.crown.visible = true; C.glow.intensity = 40; addCandy(2000); addXP(1500); S.jewels = S.jewels || {}; S.jewels.krone = (S.jewels.krone || 0) + 1; S.jewels.diamant = (S.jewels.diamant || 0) + 3; S.costumes = S.costumes || []; if (!S.costumes.includes('koenig')) S.costumes.push('koenig'); fireworks(); sfx('rank'); P.cheer = 3;
  FX.emit(new THREE.Vector3(0, 1.5, -36.5), 120, { speed: 4, life: 2, size: .25, glow: 1, color: 0xffd24a, grav: 2 });
  panel(`<h2>👑 DU HAST DEN SCHATZ GEFUNDEN!</h2><p class="say">Nach 1000 Jahren! In der Truhe: <b>2000 Zuckerstangen</b>, <b>3 Diamanten</b>, <b>eine goldene Krone</b>, die <b>Krone von König Nordbart</b> (im Spiegel als Kostüm) und ein Brief:</p><p class="say" style="font-family:Georgia,serif">«An den Nachfahren der Hüter-Familie: Wer diesen Brief liest, ist mutig, klug und geduldig. Teile den Schatz mit denen, die nichts haben. – König Nordbart»</p><button class="btn" data-close>Juhuuu!</button>`); S.notes = S.notes || []; S.notes.push('Den Nordstern-Schatz gefunden!'); save(); }

buildTreasure();

// ================= Andere Wichteldörfer hinter den Bergen =================
const DORF_INFO = {
  tannenbach: { wall: ['wood', 'woodRed', 'woodGreen'], roof: 'roofRed', land: 'saege', people: ['Säger Balthasar', 'Förster Urs', 'Bäcker Toni', 'Hirte Matthias', 'Holzschnitzer Gian'], say: ['Willkommen in Tannenbach! Hier wird das beste Holz im Norden gesägt.', 'Die Pass-Strasse ist im Winter gefährlich, pass auf!', 'Unser Mühlrad ist 300 Jahre alt.'] },
  eisfels: { wall: ['woodBlue', 'woodCream', 'stone'], roof: 'roofDark', land: 'schloss', people: ['Eismeister Sven', 'Zauberer Merlin', 'Eishockey-Trainer Olaf', 'Glaser Henrik', 'Wächter Ivo'], say: ['Eisfels liegt am höchsten von allen Wichteldörfern.', 'Im Eisschloss wohnt der Zauberer. Er kann dich stark machen!', 'Lust auf eine Runde Eishockey?'] },
  lichterhof: { wall: ['woodCream', 'brick', 'woodRed'], roof: 'roofGreen', land: 'lichter', people: ['Lampenmacher Luzius', 'Kerzenzieher Beni', 'Musikant Raffael', 'Marktfrau-los: Händler Kaspar', 'Laternenwart Pius'], say: ['In Lichterhof brennen tausend Laternen!', 'Jeden Abend spielt hier Musik auf dem Platz.', 'Kauf eine Laterne, dann findest du nachts immer heim.'] },
};
Object.assign(DORF_INFO, {
  gipfelhof: { wall: ['woodBlue', 'woodRed', 'woodCream'], roof: 'roofDark', people: ['Skilehrerin Alina', 'Liftwart Beat', 'Pistenchef Flurin', 'Rennfahrer Nico', 'Hüttenwirt Reto'], say: ['Der Winterpass führt bis zu unserem Skidorf.', 'Beim Lift beginnt die Abfahrt.'] },
  sonnental: { wall: ['brick', 'woodCream', 'woodRed'], roof: 'roofRed', people: ['Burgherrin Emma', 'Steinmetz Hugo', 'Bäckerin Ida', 'Gärtner Leo', 'Chronistin Mira'], say: ['Über Sonnental wacht die Burg Sonnenstein.', 'Gottfried erzählt von einer Karte, die durch alle fünf Dörfer führt.'] }
});
const DORF_NPC = [];
function buildDorf(d) { const I = DORF_INFO[d.id], cx = d.x, cz = d.z, gy = x => W.H(x[0], x[1]); const town = new THREE.Group(); village.add(town);
  // Platz mit Baum
  const plaza = new THREE.Mesh(new THREE.CircleGeometry(11, 40), new THREE.MeshStandardMaterial({ map: MD.T.stone, roughness: .95, polygonOffset: true, polygonOffsetFactor: -2 })); plaza.rotation.x = -Math.PI / 2; plaza.position.set(cx, W.H(cx, cz) + .05, cz); plaza.receiveShadow = true; village.add(plaza);
  const tr = MD.makeXmasTree(9); tr.position.set(cx, W.H(cx, cz), cz); village.add(tr); circles.push({ x: cx, z: cz, r: 2.6 });
  // Häuser im Kreis, Eingang zum Platz
  const N = 9; for (let i = 0; i < N; i++) { const a = i / N * Math.PI * 2 + .3; const toV = Math.atan2(Math.sin(a - (d.a + Math.PI)), Math.cos(a - (d.a + Math.PI))); if (Math.abs(toV) < .35 && i !== 1) continue; const rr = 22 + (i % 2) * 3, x = cx + Math.cos(a) * rr, z = cz + Math.sin(a) * rr, w = 6 + (i % 3), dp = 5 + (i % 2), h = 3.6 + (i % 3) * .6;
    const g = MD.makeBuilding({ w, d: dp, h, wall: I.wall[i % 3], roof: I.roof, floors: i % 4 === 0 ? 2 : 1, door: i % 4, seed: i * 13 + d.r, sign: i === 1 ? 'Dorfladen ' + d.n : '' }); const ry = Math.atan2(cx - x, cz - z); g.position.set(x, W.H(x, z) - .2, z); g.rotation.y = ry; town.add(g); colliders.push({ x, z, hw: w / 2 + .35, hd: dp / 2 + .35, ry, top: W.H(x, z) + .7 + h * (i % 4 === 0 ? 2 : 1) });
    if (i === 1) { const fr = [x + Math.sin(ry) * (dp / 2 + 1.6), z + Math.cos(ry) * (dp / 2 + 1.6)]; V.doors.push({ id: 'dorfladen_' + d.id, name: 'Dorfladen ' + d.n, job: 'dorfladen', x, z, ry, far: 1, pos: new THREE.Vector3(fr[0], W.H(fr[0], fr[1]), fr[1]), dorf: d.id }); } }
  // Ortsschild am Dorfeingang
  { const ex = cx - Math.cos(d.a) * (d.R + 4), ez = cz - Math.sin(d.a) * (d.R + 4); const sg = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 1.2), new THREE.MeshStandardMaterial({ map: signTex(d.n), roughness: .8 })); sg.position.set(ex + 3, W.H(ex, ez) + 2, ez); sg.rotation.y = d.a + Math.PI / 2 - Math.PI / 2 + Math.PI; sg.lookAt(0, W.H(ex, ez) + 2, 0); village.add(sg); const post = new THREE.Mesh(new THREE.BoxGeometry(.15, 2, .15), new THREE.MeshStandardMaterial({ color: 0x5a3a24 })); post.position.set(ex + 3, W.H(ex, ez) + 1, ez); village.add(post); }
  // Wahrzeichen
  const M = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: .6, ...o }); const lx = cx + Math.cos(d.a) * 30, lz = cz + Math.sin(d.a) * 30;
  if (I.land === 'saege') { const wh = new THREE.Group(); const rim = new THREE.Mesh(new THREE.TorusGeometry(4, .3, 8, 32), M(0x5a3a24)); wh.add(rim); for (let i = 0; i < 12; i++) { const s = new THREE.Mesh(new THREE.BoxGeometry(.25, 8, .25), M(0x6a4a2a)); s.rotation.z = i / 12 * Math.PI; wh.add(s); const p = new THREE.Mesh(new THREE.BoxGeometry(1.2, .2, 1.4), M(0x8a5a34)); const a = i / 12 * 6.28; p.position.set(Math.cos(a) * 4, Math.sin(a) * 4, 0); p.rotation.z = a; wh.add(p); } wh.position.set(lx, W.H(lx, lz) + 4.6, lz); wh.rotation.y = d.a; village.add(wh); DORFX.push(t => wh.rotateZ(.004));
    const mill = MD.makeBuilding({ w: 7, d: 6, h: 4, wall: 'wood', roof: 'roofRed', door: 1, seed: 5, sign: 'Sägerei' }); const mx = lx - Math.sin(d.a) * 6, mz = lz + Math.cos(d.a) * 6; mill.position.set(mx, W.H(mx, mz) - .2, mz); mill.rotation.y = d.a; town.add(mill); colliders.push({ x: mx, z: mz, hw: 3.85, hd: 3.35, ry: d.a, top: W.H(mx, mz) + 5 }); circles.push({ x: lx, z: lz, r: 1.2 }); }
  if (I.land === 'schloss') { const g = new THREE.Group(), ice = M(0xbfe6ff, { emissive: 0x2a6aaa, emissiveIntensity: .4, roughness: .1, transparent: true, opacity: .92 }); const keep = new THREE.Mesh(new THREE.BoxGeometry(10, 9, 8), ice); keep.position.y = 4.5; g.add(keep); for (const [sx, sz] of [[-5, -4], [5, -4], [-5, 4], [5, 4]]) { const tw = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.6, 13, 12), ice); tw.position.set(sx, 6.5, sz); g.add(tw); const cp = new THREE.Mesh(new THREE.ConeGeometry(1.9, 4, 12), M(0x8ad0ff, { emissive: 0x4a8ad8, emissiveIntensity: .6 })); cp.position.set(sx, 15, sz); g.add(cp); } g.position.set(lx, W.H(lx, lz), lz); g.rotation.y = d.a; village.add(g); colliders.push({ x: lx, z: lz, hw: 6.7, hd: 5.7, ry: d.a, top: W.H(lx, lz) + 9 }); const fr = [lx - Math.cos(d.a) * 6.5, lz - Math.sin(d.a) * 6.5]; V.doors.push({ id: 'zauber', name: 'Eisschloss des Zauberers', job: 'zauber', x: lx, z: lz, ry: d.a + Math.PI, far: 1, pos: new THREE.Vector3(fr[0], W.H(fr[0], fr[1]), fr[1]) });
    const rink = new THREE.Mesh(new THREE.PlaneGeometry(16, 9), new THREE.MeshStandardMaterial({ map: MD.T.ice, color: 0xcfeaff, roughness: .05, metalness: .4 })); rink.rotation.x = -Math.PI / 2; const rx = cx - Math.sin(d.a) * 14, rz = cz + Math.cos(d.a) * 14; rink.position.set(rx, W.H(rx, rz) + .06, rz); rink.rotation.z = d.a; village.add(rink); }
  if (I.land === 'lichter') { const lamps = new THREE.InstancedMesh(new THREE.SphereGeometry(.22, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffffff }), 160); for (let i = 0; i < 160; i++) { const a = i / 160 * Math.PI * 2, r = 12 + (i % 4) * 4.5, x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r; lamps.setMatrixAt(i, new THREE.Matrix4().makeTranslation(x, W.H(x, z) + 3.2 + Math.sin(i) * .4, z)); lamps.setColorAt(i, new THREE.Color([0xffc040, 0xff6a40, 0xfff0a0, 0x60c0ff][i % 4])); } village.add(lamps);
    const fw = new THREE.Group(); const rim = new THREE.Mesh(new THREE.TorusGeometry(7, .15, 6, 40), M(0xf2f2f2, { metalness: .6 })); fw.add(rim); for (let i = 0; i < 10; i++) { const a = i / 10 * 6.28; const sp = new THREE.Mesh(new THREE.BoxGeometry(.1, 7, .1), rim.material); sp.rotation.z = a; sp.position.set(Math.cos(a + Math.PI / 2) * 3.5, Math.sin(a + Math.PI / 2) * 3.5, 0); fw.add(sp); const gd = new THREE.Mesh(new THREE.BoxGeometry(1, .9, .9), M([0xc4161c, 0xf2d21a, 0x2a6ad8, 0x2f8a4e][i % 4])); gd.position.set(Math.cos(a) * 7, Math.sin(a) * 7 - .6, 0); fw.add(gd); } fw.position.set(lx, W.H(lx, lz) + 8, lz); fw.rotation.y = d.a + Math.PI / 2; village.add(fw); DORFX.push(t => fw.rotateZ(.003)); circles.push({ x: lx, z: lz, r: 1.5 }); }
  buildVillageQuarter(d, town);
  town.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } }); village.add(W.mergeStatic(town)); village.remove(town);
  // Bewohner, die auf dem Platz herumlaufen
  const residents = [...I.people, 'Wirtin ' + d.n, 'Marktwächter ' + d.n, 'Postbotin ' + d.n];
  residents.forEach((n, i) => { const a = i / residents.length * Math.PI * 2, r = i < 5 ? 8 : 34, x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r; const ac = mkActor({ coat: ['coatRed', 'coatGreen', 'coatBlue'][i % 3], hat: [0xc4161c, 0x2f8a4e, 0x2a6ad8, 0xd8a62a, 0x5a3a24][i % 5], beard: i % 2 === 0 }, x, z, { name: n, dorf: d, ph: a, patrol: r, say: I.say }); DORF_NPC.push(ac); });
}
const DORFX = [];
function updateDorfer(dt) {
  for (const f of DORFX) f(T);
  for (const a of DORF_NPC) {
    const distance = P.pos.distanceToSquared(a.m.position);
    if (distance > 145 ** 2) { a.m.visible = false; a.awake = false; continue; }
    const plan = LIVING.schedule(a);
    if (plan.asleep) { a.m.visible = false; a.awake = false; a.m.position.copy(plan.pos); continue; }
    if (!a.awake) a.m.position.copy(plan.pos);
    a.awake = true;
    a.m.visible = true;
    if (distance > 95 ** 2) continue;
    const near = P.pos.distanceToSquared(a.m.position) < 3 ** 2 && P.mode === 'walk';
    if (near) { a.spd = 0; a.m.rotation.y = Math.atan2(P.pos.x - a.m.position.x, P.pos.z - a.m.position.z); }
    else {
      const dest = plan.pos;
      if (a.m.position.distanceToSquared(dest) > .5) moveA(a, dest.x, dest.z, 2.3, dt);
      else a.spd = 0;
    }
    tickA(a, dt, { talk: near });
  }
}
function dorfNear() { if (P.scene !== village) return null; for (const a of DORF_NPC) if (a.m.visible && P.pos.distanceTo(a.m.position) < 2.2) return { t: 'hspot', s: { fn: () => { if (mayorLv() >= 5 && !S.mayorDown && !(S.allies || []).includes(a.name)) { dorfRecruitHook(a); return; } sayA(a, a.say[Math.floor(Math.random() * a.say.length)], 4); S.visited = S.visited || []; if (!S.visited.includes(a.dorf.id)) { S.visited.push(a.dorf.id); addXP(30); addCandy(10); toast('🗺️ Neues Dorf entdeckt: ' + a.dorf.n + '! +30 XP, +10 🍬', 3500); save(); } LIVING.resident(a); } }, label: '💬 Mit ' + a.name + ' reden' }; return null; }
function dorfRecruitHook(a) { if (recruit(a.name)) sayA(a, 'Gegen Bommel? Ich bin dabei!', 4); }
function dorfladenPanel(d) { const dn = W.DORFER.find(x => x.id === d.dorf); const items = { tannenbach: [['holzpferd', '🐴 Holzpferd (für dein Haus)', 30, 'm'], ['kakao', '☕ Bergkakao', 3, 'e', 10, 20]], eisfels: [['schlitt', '⛸️ Profi-Schlittschuhe', 60, 's'], ['glace', '🍦 Gletscher-Glace', 4, 'e', 15, 15]], lichterhof: [['laterne', '🏮 Laterne (für dein Haus)', 25, 'm'], ['lebkuchen', '🍪 Lebkuchen', 3, 'e', 20, 5]], gipfelhof: [['ovo', '🥛 Ovomaltine', 5, 'e', 12, 24]], sonnental: [['brezel', '🥨 Riesenbrezel', 5, 'e', 28, 6]] }[d.dorf];
  const p = panel(`<h2>🛒 Dorfladen ${dn.n}</h2><p class="say">«Grüezi! Das gibt es nur bei uns in ${dn.n}.»</p><div class="shop">${items.map((it, i) => `<button class="buy" data-i="${i}">${it[1]} · ${it[2]} 🍬</button>`).join('')}</div><button class="btn ghost" data-close>Tschüss</button>`);
  p.addEventListener('click', e => { const b = e.target.closest('[data-i]'); if (!b) return; const it = items[+b.dataset.i]; if (it[3] === 'e') { eatNow([it[0], it[1], it[2], it[4], it[5], 'Fein!']); return; } if (S.candy < it[2]) { toast('Zu wenig Zuckerstangen.'); return; } addCandy(-it[2]); if (it[3] === 'm') { S.finv = S.finv || {}; S.finv[it[0]] = (S.finv[it[0]] || 0) + 1; } else { S.skates = 1; } sfx('coin'); toast(it[1] + ' gekauft!', 2000); save(); }); }

// ================= Superkräfte vom Zauberer Merlin (Eisfels) =================
const POWERS = [
  ['sprung', '🦘 Super-Sprung', 150, 'Springt fast doppelt so hoch (immer an).', 0],
  ['turbo', '⚡ Turbo-Beine', 200, 'Rennt 60 % schneller (immer an).', 0],
  ['unsicht', '👻 Unsichtbarkeit', 250, '20 Sekunden unsichtbar. Polizei und Securitys sehen dich nicht.', 60],
  ['schild', '🛡️ Schutzschild', 250, '30 Sekunden: Niemand kann dich festnehmen.', 75],
  ['eis', '❄️ Eis-Blick', 300, 'Friert alle Polizisten, Securitys und Räuber in der Nähe 8 Sekunden ein.', 45],
  ['riese', '🗿 Riesen-Modus', 400, '25 Sekunden lang dreimal so gross und schneller. Wer dir zu nahe kommt, fliegt um!', 90],
  ['flug', '🦸 Flug-Umhang', 600, '30 Sekunden fliegen: Sprung-Taste gedrückt halten, um hochzusteigen.', 80],
];
const POW = { cd: {}, unsichtT: 0, schildT: 0, riesT: 0, flugT: 0 };
function zauberPanel() { speakWichtel('Merlin', 'Im Eis wohnen alte Zauber. Sieh dich um.'); S.pw = S.pw || {};
  const p = panel(`<h2>🧙 Zauberer Merlin</h2><p class="say">«Ah, ein mutiger Wichtel! Ich kann dir Kräfte geben, die kein anderer Wichtel hat. Aber Magie kostet Zuckerstangen.»</p><div class="shop">${POWERS.map(w => `<button class="buy ${S.pw[w[0]] ? 'on' : ''}" data-p="${w[0]}" ${S.pw[w[0]] ? 'disabled' : ''}>${w[1]} · ${S.pw[w[0]] ? 'hast du' : w[2] + ' 🍬'}<small>${w[3]}</small></button>`).join('')}</div><button class="btn ghost" data-close>Tschüss</button>`, 'wide');
  p.addEventListener('click', e => { const b = e.target.closest('[data-p]'); if (!b || b.disabled) return; const w = POWERS.find(x => x[0] === b.dataset.p); if (S.candy < w[2]) { toast('Zu wenig Zuckerstangen. Magie ist teuer!'); return; } addCandy(-w[2]); S.pw[w[0]] = 1; sfx('rank'); FX.emit(P.pos.clone().setY(P.pos.y + 1), 50, { speed: 3, life: 1.2, size: .3, glow: 1, color: 0xb070ff, grav: -1 }); toast('✨ Neue Superkraft: ' + w[1] + '! ' + (w[4] ? 'Aktivieren mit der ⚡-Taste.' : 'Sie ist ab jetzt immer an.'), 4000); powBtn(); save(); zauberPanel(); }); }
function powBtn() { quickBtn(); return; if (!S.pw || !POWERS.some(w => w[4] && S.pw[w[0]])) return; let b = $('#powBtn'); if (b) return; b = document.createElement('button'); b.id = 'powBtn'; b.className = 'card icon'; b.textContent = '⚡'; b.setAttribute('aria-label', 'Superkräfte'); b.style.cssText = 'position:fixed;right:14px;bottom:150px;z-index:25;width:52px;height:52px;border-radius:50%;font-size:1.5rem'; document.body.appendChild(b); b.onclick = () => powMenu(); }
function powMenu() { if (P.mode === 'ui') return; const act = POWERS.filter(w => w[4] && S.pw[w[0]]);
  const p = panel(`<h2>⚡ Superkräfte</h2><div class="shop">${act.map(w => { const cd = POW.cd[w[0]] || 0; return `<button class="buy" data-u="${w[0]}" ${cd > 0 ? 'disabled' : ''}>${w[1]}${cd > 0 ? ' · lädt (' + Math.ceil(cd) + ' s)' : ' · JETZT!'}</button>`; }).join('')}</div><button class="btn ghost" data-close>Zu</button>`);
  p.addEventListener('click', e => { const b = e.target.closest('[data-u]'); if (!b || b.disabled) return; closePanel(); usePower(b.dataset.u); }); }
function usePower(id) { const w = POWERS.find(x => x[0] === id); POW.cd[id] = w[4]; sfx('rank'); haptic([30, 30, 60]); FX.emit(P.pos.clone().setY(P.pos.y + 1), 60, { speed: 4, life: 1, size: .35, glow: 1, color: 0xb070ff, grav: 0 });
  if (id === 'unsicht') { POW.unsichtT = 20; GEAR.invisT = 20; toast('👻 Unsichtbar! 20 Sekunden.', 2500); }
  if (id === 'schild') { POW.schildT = 30; toast('🛡️ Schutzschild an! 30 Sekunden kann dich niemand festnehmen.', 2800); }
  if (id === 'eis') { let n = 0; for (const a of [...CR.cops, ...MAYOR.guards, GANG.boss, ...GANG.men]) if (a && a.m.parent && a.m.position.distanceTo(P.pos) < 25) { a.frozenT = 8; weaponHitNpc(a, 'wasser'); n++; } toast('❄️ Eis-Blick! ' + n + ' eingefroren.', 2500); }
  if (id === 'riese') { POW.riesT = 25; toast('🗿 RIESEN-MODUS!', 2500); CRASH.shake = .8; }
  if (id === 'flug') { POW.flugT = 30; toast('🦸 Flug-Umhang! Sprung gedrückt halten zum Fliegen.', 3000); } save(); }
function updatePowers(dt) { for (const k in POW.cd) if (POW.cd[k] > 0) POW.cd[k] -= dt; if (POW.unsichtT > 0 || POW.wasU) { POW.wasU = POW.unsichtT > 0; POW.unsichtT -= dt; player.traverse(o => { if (o.isMesh && o.material) { o.material.transparent = true; o.material.opacity = POW.unsichtT > 0 ? .25 : 1; } }); }
  if (POW.schildT > 0) { POW.schildT -= dt; if (!POW.shield) { POW.shield = new THREE.Mesh(new THREE.SphereGeometry(1.1, 20, 14), new THREE.MeshStandardMaterial({ color: 0x6ad0ff, emissive: 0x2a8ad8, emissiveIntensity: .8, transparent: true, opacity: .22, depthWrite: false })); POW.shield.position.y = .8; player.add(POW.shield); } POW.shield.rotation.y += dt; if (POW.schildT <= 0) { player.remove(POW.shield); POW.shield = null; } }
  const tgt = POW.riesT > 0 ? 3 : 1; if (POW.riesT > 0) { POW.riesT -= dt; for (const a of [...CR.cops, ...MAYOR.guards, GANG.boss, ...GANG.men, ...DORF_NPC]) if (a && a.m.parent && !(a.frozenT > 0) && a.m.position.distanceTo(P.pos) < 3) { a.frozenT = 3; const d = a.m.position.clone().sub(P.pos).setY(0).normalize(); a.m.position.addScaledVector(d, 4); sayA(a, 'Waaah, ein Riese!'); sfx('jump'); } }
  if (POW.riesT > 0 || POW.wasR) { const sc = player.scale.x + (tgt - player.scale.x) * Math.min(1, dt * 4); player.scale.setScalar(sc); POW.wasR = POW.riesT > 0 || Math.abs(sc - 1) > .01; if (!POW.wasR) player.scale.setScalar(1); } if (POW.flugT > 0) POW.flugT -= dt; }

for (const d of W.DORFER) { const n0 = village.children.length; buildDorf(d); village.children.slice(n0).forEach(o => { if (!DORF_NPC.some(a => a.m === o)) lod(o, d.x, d.z, 220); }); } setTimeout(powBtn, 500);

// ================= Polizei-Hauptquartier, Bank, Gefängnis, Bommels Macht, Haustiere, Waffenladen =================
function policeMesh(o) { const g = new THREE.Group(), M = (c, x = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: .6, ...x });
  const b = MD.makeBuilding({ w: o.w, d: o.d, h: o.h / 2, wall: 'woodBlue', roof: 'roofDark', floors: 2, door: 1, seed: 77, sign: 'POLIZEI' }); g.add(b);
  const band = new THREE.Mesh(new THREE.BoxGeometry(o.w + .1, .5, o.d + .1), M(0xf2f2f2)); band.position.y = .7 + o.h / 2; g.add(band);
  const gar = new THREE.Mesh(new THREE.BoxGeometry(7, 3.6, 6), M(0xdfe4ec)); gar.position.set(o.w / 2 + 3.6, 1.8, 0); g.add(gar); const gd = new THREE.Mesh(new THREE.PlaneGeometry(5, 2.8), M(0x8a909a, { metalness: .6 })); gd.position.set(o.w / 2 + 3.6, 1.4, 3.02); g.add(gd);
  const pad = new THREE.Mesh(new THREE.CylinderGeometry(4, 4, .15, 28), M(0x3a3a3a)); pad.position.set(-(o.w / 2 + 5), .08, 0); g.add(pad); const hT = new THREE.Mesh(new THREE.PlaneGeometry(3, 3), new THREE.MeshBasicMaterial({ map: signTex('H'), transparent: true })); hT.rotation.x = -Math.PI / 2; hT.position.set(-(o.w / 2 + 5), .17, 0); g.add(hT);
  const heli = makeHeli(0x1a3a8a); heli.position.set(-(o.w / 2 + 5), .15, 0); g.add(heli); POLHQ.heliRotor = heli.userData.rot;
  for (let i = 0; i < 6; i++) { const k = new THREE.Mesh(new THREE.BoxGeometry(1.2, 1, 1.2), M(0x8a5a34)); k.position.set(o.w / 2 + 1 + (i % 3) * 1.4, .5, -o.d / 2 - 1.4 - Math.floor(i / 3) * 1.4); if (i < 3) g.add(k); }
  const fl = new THREE.Mesh(new THREE.CylinderGeometry(.06, .06, 8), M(0xdddddd, { metalness: .7 })); fl.position.set(-o.w / 2 + 1, 4, o.d / 2 + 2); g.add(fl); const flag = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 1.1), M(0x1a3a8a, { side: THREE.DoubleSide })); flag.position.set(-o.w / 2 + 1.9, 7.3, o.d / 2 + 2); g.add(flag); POLHQ.flag = flag;
  g.traverse(x => { if (x.isMesh) { x.castShadow = true; x.receiveShadow = true; } }); return g; }
function makeHeli(col) { const h = new THREE.Group(), M = (c, x = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: .4, ...x }); const b = new THREE.Mesh(new THREE.SphereGeometry(1.3, 16, 12), M(col, { metalness: .5 })); b.scale.set(1.5, 1, 1); b.position.y = 1.35; h.add(b); const w = new THREE.Mesh(new THREE.SphereGeometry(.9, 12, 8, 0, Math.PI), M(0x223344, { roughness: .05, metalness: .8 })); w.position.set(1.1, 1.5, 0); w.rotation.y = -Math.PI / 2; h.add(w); const tail = new THREE.Mesh(new THREE.CylinderGeometry(.18, .08, 3.4), b.material); tail.rotation.z = Math.PI / 2; tail.position.set(-2.9, 1.55, 0); h.add(tail); const rot = new THREE.Mesh(new THREE.BoxGeometry(7, .05, .3), M(0x222222)); rot.position.y = 2.55; h.add(rot); const tr = new THREE.Mesh(new THREE.BoxGeometry(.05, 1.2, .2), M(0x222222)); tr.position.set(-4.5, 1.6, .2); h.add(tr); for (const s of [-1, 1]) { const sk = new THREE.Mesh(new THREE.BoxGeometry(2.8, .1, .1), M(0x222222)); sk.position.set(0, .1, s * .75); h.add(sk); } h.userData.rot = rot; h.userData.tr = tr; return h; }
function policeCar() { const c = new THREE.Group(), M = (x, o = {}) => new THREE.MeshStandardMaterial({ color: x, roughness: .4, ...o }); const b = new THREE.Mesh(MD.roundBox(1.8, .75, 3.8, .25), M(0xf2f2f2, { metalness: .3 })); b.position.y = .62; c.add(b); const st = new THREE.Mesh(new THREE.BoxGeometry(1.82, .25, 3.82), M(0x1a3a8a)); st.position.y = .62; c.add(st); const cab = new THREE.Mesh(MD.roundBox(1.6, .62, 2, .2), M(0x1a2430, { roughness: .1, metalness: .7 })); cab.position.set(0, 1.25, -.2); c.add(cab); const lb = [new THREE.Mesh(new THREE.BoxGeometry(.5, .14, .25), M(0x2040ff, { emissive: 0x2040ff, emissiveIntensity: 2 })), new THREE.Mesh(new THREE.BoxGeometry(.5, .14, .25), M(0xff2020, { emissive: 0xff2020, emissiveIntensity: 2 }))]; lb[0].position.set(-.3, 1.63, -.2); lb[1].position.set(.3, 1.63, -.2); c.add(...lb); for (const a of [-1, 1]) for (const z of [-1.25, 1.25]) { const w = new THREE.Mesh(new THREE.CylinderGeometry(.34, .34, .26, 14), M(0x111111)); w.rotation.z = Math.PI / 2; w.position.set(a * .9, .34, z); c.add(w); } c.userData.lb = lb; c.traverse(o => { if (o.isMesh) o.castShadow = true; }); return c; }
function policeParking(p, ry, o) { const fx = Math.sin(ry), fz = Math.cos(ry), sx = Math.cos(ry), sz = -Math.sin(ry); for (let i = 0; i < 3; i++) { const f = o.d / 2 + 4.5, s = -4 + i * 3.2, x = p.x + fx * f + sx * s, z = p.z + fz * f + sz * s; const c = policeCar(); c.position.set(x, W.H(x, z), z); c.rotation.y = ry; village.add(c); POLHQ.cars.push(c); colliders.push({ x, z, hw: .95, hd: 1.95, ry, top: W.H(x, z) + 1.6 }); } }
function bankMesh(o) { const g = new THREE.Group(), M = (c, x = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: .5, ...x });
  const b = MD.makeBuilding({ w: o.w, d: o.d, h: o.h / 2, wall: 'stone', roof: 'roofDark', floors: 2, door: 1, seed: 33, sign: 'Wichtelbank' }); g.add(b);
  for (let i = 0; i < 6; i++) { const c = new THREE.Mesh(new THREE.CylinderGeometry(.4, .45, 6.5, 16), M(0xf2ece0)); c.position.set(-o.w / 2 + 1.4 + i * (o.w - 2.8) / 5, 3.25, o.d / 2 + 1.4); g.add(c); }
  const roofP = new THREE.Mesh(new THREE.BoxGeometry(o.w + .4, .6, 3.2), M(0xf2ece0)); roofP.position.set(0, 6.8, o.d / 2 + 1.2); g.add(roofP); const tri = new THREE.Mesh(new THREE.ConeGeometry(o.w / 2 + .6, 2.2, 3), M(0xf2ece0)); tri.rotation.z = Math.PI / 2; tri.rotation.y = Math.PI / 2; tri.scale.set(1, .35, 1); tri.position.set(0, 7.9, o.d / 2 + 1.3); g.add(tri);
  const dome = new THREE.Mesh(new THREE.SphereGeometry(2.6, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2), M(0xd8a62a, { metalness: .9, roughness: .25 })); dome.position.y = o.h + 1.6; g.add(dome);
  const sg = new THREE.Mesh(new THREE.PlaneGeometry(6, 1), new THREE.MeshStandardMaterial({ map: signTex('WICHTELBANK'), roughness: .6 })); sg.position.set(0, 6.1, o.d / 2 + 2.85); g.add(sg); NEU.bankSign = sg;
  for (const s of [-1, 1]) { const st = new THREE.Mesh(new THREE.BoxGeometry(o.w, .3, 1), M(0xe8e4dc)); st.position.set(0, .15 + (s + 1) * .15, o.d / 2 + 2.2 + (s + 1) * .4); g.add(st); }
  g.traverse(x => { if (x.isMesh) { x.castShadow = true; x.receiveShadow = true; } }); return g; }
// ---- Gefängnis: 20 Minuten oder ausbrechen ----
const JAIL = { look: 0, lookT: 6, prog: 0, how: '' };
function jailLeft() { return Math.max(0, ((S.jailUntil || 0) - Date.now()) / 1000); }
function jailHud() { let e = $('#jailHud'); const on = jailLeft() > 0; if (!on) { if (e) e.remove(); return; } if (!e) { e = document.createElement('div'); e.id = 'jailHud'; e.style.cssText = 'position:fixed;top:88px;left:50%;transform:translateX(-50%);z-index:30;background:#000a;color:#fff;padding:6px 14px;border-radius:12px;font:700 .95rem system-ui;pointer-events:none;text-align:center'; document.body.appendChild(e); } const l = Math.ceil(jailLeft()); e.innerHTML = `🔒 Gefängnis: ${Math.floor(l / 60)}:${String(l % 60).padStart(2, '0')}${JAIL.prog ? '<br>🪚 Ausbruch: ' + Math.round(JAIL.prog) + ' %' : ''}${JAIL.look ? '<br><span style="color:#ff8a8a">👀 Der Wärter schaut!</span>' : ''}`; }
function jailWork(how) { if (jailLeft() <= 0) { toast('Du bist doch frei!'); return; } JAIL.how = how; if (JAIL.look) { S.jailUntil = Math.min(S.jailUntil + 60000, Date.now() + 240000); JAIL.prog = Math.max(0, JAIL.prog - 30); sfx('fail'); toast('🚨 Erwischt! Der Wärter hat dich gesehen. +1 Minute!', 3000); if (IN && IN.owner) say(IN.owner, 'Hey! Lass das!'); save(); return; }
  JAIL.prog += how === 'feilen' ? 6 : 3.5; sfx(how === 'feilen' ? 'chop' : 'step'); FX.emit(P.pos.clone().setY(P.pos.y + (how === 'feilen' ? 1.2 : .1)), 6, { speed: 1, life: .5, size: .12, color: how === 'feilen' ? 0xcccccc : 0x7a5a3a, grav: 4 });
  if (JAIL.prog >= 100) { JAIL.prog = 0; S.jailUntil = 0; CR.jailOn = 0; S.escapes = (S.escapes || 0) + 1; save(); toast(how === 'feilen' ? '🪚 Der Gitterstab ist durch! AUSBRUCH!' : '🕳️ Der Tunnel ist fertig! Du kriechst raus!', 3500); exitBuilding(); setTimeout(() => { const pd = V.doors.find(d => d.id === 'polizei'); P.pos.set(pd.pos.x - 12, 0, pd.pos.z + 6); crime(3, 'Gefängnisausbruch'); }, 900); } }
function jail(sec) { S.jailUntil = Date.now() + (window.__jailS || sec) * 1000; JAIL.prog = 0; save(); const d = V.doors.find(x => x.id === 'polizei'); if (!(IN && IN.door && IN.door.id === 'polizei' && P.scene === IN.scene)) { if (P.scene !== village && P.scene) { P.scene.remove(player); village.add(player); P.scene = village; } P.mode = 'walk'; enterBuilding(d); }
  setTimeout(() => { P.pos.set(-7, 0, -4.5); toast('🔒 Ab in die Zelle! ' + Math.ceil(jailLeft() / 60) + ' Minuten. Oder … du findest einen Weg raus. Pass auf den Wärter auf!', 5000); }, 900); }
function updateJail(dt) { jailHud(); if (jailLeft() <= 0) { if (CR.jailOn) { CR.jailOn = 0; toast('🔓 Deine Zeit ist um. Du bist frei!', 3000); if (P.mode === 'inside' && IN && P.scene === IN.scene && IN.door && IN.door.id === 'polizei') exitBuilding(); } return; } CR.jailOn = 1;
  if (P.mode === 'inside' && IN && IN.door && IN.door.id === 'polizei') { P.pos.x = Math.max(-8.4, Math.min(-5.6, P.pos.x)); P.pos.z = Math.max(-6.2, Math.min(-1, P.pos.z)); JAIL.lookT -= dt; if (JAIL.lookT <= 0) { JAIL.look = !JAIL.look; JAIL.lookT = JAIL.look ? 2.5 + Math.random() * 2 : 4 + Math.random() * 5; if (IN.owner) { IN.owner.m.rotation.y = JAIL.look ? Math.atan2(-7 - IN.owner.m.position.x, -4 - IN.owner.m.position.z) : 0; if (JAIL.look) say(IN.owner, 'Ich hab dich im Auge …'); } } }
  else if (P.mode === 'walk' && P.scene === village && !(JAIL.busy > T)) { JAIL.busy = T + 4; toast('🚔 Du gehörst noch ins Gefängnis!', 2000); jail(jailLeft()); } }
// ---- Bommels Macht: wird immer reicher, baut aus, kauft auf ----
function mayorLv() { return Math.min(6, 1 + Math.floor((S.mayorBank || 0) / 500)); }
function mayorEarn(n, why) { const before = mayorLv(); S.mayorBank = (S.mayorBank || 0) + n; const lv = mayorLv(); if (lv > before) { growPalace(lv); toast('🎩 ' + ['', '', 'Bommel baut eine goldene Mauer um seinen Palast!', 'Bommel lässt eine riesige Goldkuppel bauen!', 'Bommel kauft die Bank und den Supermarkt! Alles wird teurer.', 'Bommel baut zwei neue Palast-Flügel und hat jetzt noch mehr Securitys!', 'Der BOMMEL-TOWER steht! Ihm gehört fast das ganze Dorf …'][lv], 6000); sfx('bell'); } save(); }
function PRICEF() { const lv = mayorLv(); return lv >= 4 ? 1 + (lv - 3) * .15 : 1; }
function growPalace(lv) { if (!MAYOR.g) return; const g = MAYOR.g, M = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: .4, ...o }), gold = M(0xe8b830, { metalness: .9, roughness: .22 }); MAYOR.built = MAYOR.built || 1;
  for (let L = MAYOR.built + 1; L <= lv; L++) {
    if (L === 2) { setTimeout(luxuryCars, 0); const pool = new THREE.Mesh(new THREE.BoxGeometry(10, .12, 5), new THREE.MeshStandardMaterial({ color: 0x2aa8e8, emissive: 0x0a4a7a, emissiveIntensity: .5, roughness: .03 })); pool.position.set(-12, .08, 12); g.add(pool); const sl = new THREE.Mesh(new THREE.TorusGeometry(2, .25, 8, 20, Math.PI), new THREE.MeshStandardMaterial({ color: 0xf2c21a })); sl.position.set(-16, 2, 12); sl.rotation.y = Math.PI / 2; g.add(sl); for (let i = 0; i < 48; i++) { const a = i / 48 * Math.PI * 2; if (Math.abs(Math.atan2(Math.sin(a - Math.PI / 2), Math.cos(a - Math.PI / 2))) < .16) continue; const w = new THREE.Mesh(new THREE.BoxGeometry(2.9, 1.2, .5), gold); w.position.set(Math.cos(a) * 23, .6, Math.sin(a) * 23); w.rotation.y = -a + Math.PI / 2; g.add(w); } }
    if (L === 3) { const d = new THREE.Mesh(new THREE.SphereGeometry(5, 24, 14, 0, Math.PI * 2, 0, Math.PI / 2), gold); d.position.set(0, 15.5, 0); g.add(d); const tip = new THREE.Mesh(new THREE.OctahedronGeometry(1.2), M(0xff2040, { emissive: 0xff0020, emissiveIntensity: 1.5 })); tip.position.set(0, 21.5, 0); g.add(tip); }
    if (L === 4) { for (const s of [-1, 1]) { const st = MD.makeWichtel({ coat: 'coatRed', hat: 0x1f1f1f, beard: true }); st.scale.setScalar(1.6); st.position.set(s * 6, .6, 18); goldify(st); g.add(st); } }
    if (L === 5) { for (const s of [-1, 1]) { const wing = MD.makeBuilding({ w: 9, d: 9, h: 4, wall: 'woodCream', roof: 'roofDark', floors: 2, door: 0, seed: 40 + s }); wing.position.set(s * 16, 0, -2); g.add(wing); } addGuards(2); }
    if (L === 6) { const t = new THREE.Mesh(new THREE.BoxGeometry(7, 46, 7), M(0x2a3040, { metalness: .6, roughness: .2, emissive: 0x101826 })); t.position.set(0, 23, -14); g.add(t); for (let y = 2; y < 46; y += 3) { const w = new THREE.Mesh(new THREE.BoxGeometry(7.1, .5, 7.1), M(0xffd27a, { emissive: 0xffc040, emissiveIntensity: .8 })); w.position.set(0, y, -14); g.add(w); } const top = new THREE.Mesh(new THREE.ConeGeometry(4, 8, 4), gold); top.position.set(0, 50, -14); top.rotation.y = Math.PI / 4; g.add(top); const bb = new THREE.Mesh(new THREE.PlaneGeometry(6.6, 3), new THREE.MeshStandardMaterial({ map: signTex('BOMMEL'), emissive: 0xffffff, emissiveIntensity: .5 })); bb.position.set(0, 40, -10.4); g.add(bb); colliders.push({ x: PALACE.x, z: PALACE.z, hw: 4, hd: 4, ry: 0 }); addGuards(2); }
  } MAYOR.built = Math.max(MAYOR.built, lv); g.traverse(o => { if (o.isMesh) o.castShadow = true; }); if (lv >= 4 && NEU.bankSign) NEU.bankSign.material.map = signTex('BOMMEL-BANK'); }
function addGuards(n) { for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, p2 = new THREE.Vector3(PALACE.x + Math.cos(a) * 16, 0, PALACE.z + Math.sin(a) * 16); const gd = mkActor({ coat: 0x111111, hat: 0x111111 }, p2.x, p2.z, { guard: 1, home: p2, name: 'Security ' + ['Rambo', 'Brocken', 'Faust', 'Granit'][MAYOR.guards.length % 4] }); gd.m.scale.setScalar(1.25); MAYOR.guards.push(gd); } }
// ---- Bommels Reden und Shows auf dem Dorfplatz ----
const SHOW = { t: 300, on: null };
const SHOWS = [
  { n: 'Rede', lines: ['Liebe Wichtel! Ich bin der beste Bürgermeister aller Zeiten!', 'Die Steuern sind nur zu eurem Besten. Hehehe.', 'Räuber? Was für Räuber? Bei uns gibt es keine Räuber!', 'Wählt mich! Ach so, ihr müsst ja nicht wählen. Ich bin einfach immer Bürgermeister!'] },
  { n: 'Feuerwerk-Show', lines: ['Heute schenke ich euch ein riesiges Feuerwerk!', 'Bezahlt habt ihr es natürlich mit euren Steuern.', 'Ooooh! Aaaah! Klatscht für BOMMEL!'], fw: 1 },
  { n: 'Gratis-Kakao', lines: ['Gratis Kakao für alle! Weil ich so grosszügig bin!', 'Morgen gibt es dafür neue Steuern. Hehe.'], gift: 1 },
  { n: 'Bommel-Preis', lines: ['Und der Preis für den besten Wichtel des Jahres geht an …', '… MICH! Bürgermeister Bommel! Danke, danke!', 'Ich habe mir den Pokal selbst gekauft. Aus purem Gold!'] },
];
function startShow() { const sh = SHOWS[Math.floor(Math.random() * SHOWS.length)]; const g = new THREE.Group(); const st = new THREE.Mesh(new THREE.BoxGeometry(6, .8, 3.4), new THREE.MeshStandardMaterial({ color: 0x8a1a2a })); st.position.y = .4; g.add(st); const bn = new THREE.Mesh(new THREE.PlaneGeometry(5, 1.2), new THREE.MeshStandardMaterial({ map: signTex('BOMMEL ' + sh.n.toUpperCase()), roughness: .8 })); bn.position.set(0, 3.2, -1.5); g.add(bn); for (const s of [-1, 1]) { const p = new THREE.Mesh(new THREE.CylinderGeometry(.06, .06, 3.2), new THREE.MeshStandardMaterial({ color: 0xd8a62a })); p.position.set(s * 2.5, 1.6, -1.5); g.add(p); }
  const x = 9, z = 9; g.position.set(x, W.H(x, z), z); g.rotation.y = Math.atan2(-x, -z) + Math.PI; village.add(g); const bm = mkActor({ coat: 'coatRed', hat: 0x1f1f1f, beard: true }, x, z, { name: 'Bürgermeister Bommel' }); bm.m.position.y += .8; bm.m.rotation.y = Math.atan2(-x, -z) + Math.PI + Math.PI;
  SHOW.on = { sh, g, bm, i: 0, t: 1 }; if (P.scene === village && P.pos.length() < 80) toast('🎤 Bürgermeister Bommel macht auf dem Dorfplatz: ' + sh.n + '!', 4000); }
function updateShow(dt) { if (S.mayorDown || UP.on) return; if (!SHOW.on) { if (P.scene === village && P.mode === 'walk') { SHOW.t -= dt; if (SHOW.t <= 0) { SHOW.t = window.__showS || 480; startShow(); } } return; } const O = SHOW.on; O.t -= dt; O.bm.m.position.y = W.H(O.g.position.x, O.g.position.z) + .8; tickA(O.bm, dt, { talk: true });
  if (O.t <= 0) { if (O.i < O.sh.lines.length) { sayA(O.bm, O.sh.lines[O.i], 4.5); O.i++; O.t = 4.8; if (O.sh.fw && O.i === 2 && P.pos.length() < 90) fireworks(); } else { village.remove(O.g); village.remove(O.bm.m); CH.forget(O.bm.m); SHOW.on = null; if (O.sh.gift && P.pos.length() < 30) { S.energy = Math.min(100, (S.energy || 0) + 20); needs(); toast('☕ Gratis-Kakao vom Bürgermeister. Energie +20 (aber morgen gibt es neue Steuern …)', 3500); } mayorEarn(20); } } }
function showNear() { if (!SHOW.on || P.scene !== village || P.pos.distanceTo(SHOW.on.bm.m.position) > 7) return null; return { t: 'hspot', s: { fn: () => { const p = panel(`<h2>🎤 Bommels ${SHOW.on.sh.n}</h2><p class="say">Was machst du?</p><div class="shop"><button class="buy" data-c>👏 Klatschen</button><button class="buy" data-b>👎 «Buuuh! Du Betrüger!»</button></div>`); p.addEventListener('click', e => { if (e.target.closest('[data-c]')) { closePanel(); sayA(SHOW.on.bm, 'Danke, danke! Du bist ein braver Wichtel.'); addCandy(2); } if (e.target.closest('[data-b]')) { closePanel(); sayA(SHOW.on.bm, 'WER war das?! Securitys!'); S.boos = (S.boos || 0) + 1; addXP(5); crime(1, 'Bürgermeister ausgebuht'); } }); } }, label: '🎤 Bei Bommels Show mitmachen' }; }
// ---- Haustiere, die leben ----
const PET = { m: null, kind: '', t: 0, hop: 0 };
function petMesh(k) { const g = new THREE.Group(), M = c => new THREE.MeshStandardMaterial({ color: c, roughness: .8 }), add = (geo, mat, x, y, z) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; g.add(m); return m; };
  if (k === 'pinguin') { const b = add(new THREE.SphereGeometry(.3, 14, 10), M(0x16161a), 0, .38, 0); b.scale.set(1, 1.35, .9); add(new THREE.SphereGeometry(.22, 12, 8), M(0xf2f2f2), 0, .34, .1).scale.set(1, 1.3, .7); add(new THREE.SphereGeometry(.18, 12, 8), M(0x16161a), 0, .78, 0); add(new THREE.ConeGeometry(.05, .14, 8), M(0xf0a020), 0, .76, .19).rotation.x = Math.PI / 2; for (const s of [-1, 1]) { add(new THREE.SphereGeometry(.03, 6, 4), M(0xffffff), s * .07, .82, .15); const w = add(new THREE.BoxGeometry(.05, .3, .14), M(0x16161a), s * .3, .42, 0); w.rotation.z = s * .3; g.userData['w' + s] = w; } g.userData.tail = null; return g; }
  const col = { katze: 0x8a8a90, hund: 0xb8783a, rentier: 0x9a6a3a }[k], m = M(col), big = k === 'rentier' ? 1.25 : k === 'hund' ? 1.05 : .8;
  const body = add(new THREE.CapsuleGeometry(.17 * big, .45 * big, 4, 10), m, 0, .38 * big, 0); body.rotation.x = Math.PI / 2; const head = add(new THREE.SphereGeometry(.16 * big, 12, 10), m, 0, .58 * big, .36 * big); g.userData.head = head;
  add(new THREE.SphereGeometry(.07 * big, 8, 6), M(k === 'katze' ? 0xffb0c0 : 0x222222), 0, .55 * big, .5 * big);
  for (const s of [-1, 1]) { add(new THREE.SphereGeometry(.03 * big, 6, 4), M(0x111111), s * .06 * big, .63 * big, .49 * big); if (k === 'katze') add(new THREE.ConeGeometry(.06, .12, 6), m, s * .09, .73, .34); if (k === 'hund') { const e = add(new THREE.BoxGeometry(.06, .16, .1), M(0x6a4020), s * .13, .62, .32); e.rotation.z = s * .4; } if (k === 'rentier') { const a = add(new THREE.CylinderGeometry(.02, .025, .35, 5), M(0x6a4a2a), s * .1, .98, .4); a.rotation.z = s * .4; } }
  const legs = []; for (const z of [-.2, .2]) for (const s of [-1, 1]) legs.push(add(new THREE.CylinderGeometry(.04 * big, .04 * big, .3 * big, 6), m, s * .1 * big, .15 * big, z * big)); g.userData.legs = legs;
  const tail = add(new THREE.CylinderGeometry(.02, .04, .3 * big, 6), m, 0, .5 * big, -.32 * big); tail.rotation.x = -.8; g.userData.tail = tail; if (k === 'rentier') add(new THREE.SphereGeometry(.05, 8, 6), new THREE.MeshStandardMaterial({ color: 0xff2020, emissive: 0xff0000, emissiveIntensity: 1.5 }), 0, .55 * big, .52 * big); return g; }
function petRefresh() { if(PET.m&&PET.kind===S.pet)return; if (PET.m) { if (PET.m.parent) PET.m.parent.remove(PET.m); PET.m = null; } if (!S.pet) return; PET.kind = S.pet; PET.m = petMesh(S.pet); PET.m.position.copy(P.pos).add(new THREE.Vector3(1.5, 0, 1.5)); (P.scene || village).add(PET.m); if (S.petFood === undefined) S.petFood = 100; }
function updatePet(dt) { if (!S.pet) return; if (!PET.m || PET.kind !== S.pet) petRefresh(); const m = PET.m; if (m.parent !== P.scene) { if (m.parent) m.parent.remove(m); P.scene.add(m); m.position.copy(P.pos).add(new THREE.Vector3(1.2, 0, 1.2)); }
  S.petFood = Math.max(0, (S.petFood || 0) - dt / 25); const hungry = S.petFood < 20; const bed = S.life?.petBed; const tgt = bed && IN?.door.id === bed.room && P.scene === IN.scene && isNight() && !(PET.followUntil > T) ? new THREE.Vector3(bed.x, bed.y, bed.z) : P.pos.clone().add(new THREE.Vector3(Math.sin(player.rotation.y + 2.4) * 1.6, 0, Math.cos(player.rotation.y + 2.4) * 1.6)); const d = tgt.clone().sub(m.position).setY(0), l = d.length();
  let sp = 0; if (l > .4) { sp = Math.min(l * 2.5, l > 8 ? 12 : 6) * (hungry ? .6 : 1); m.position.addScaledVector(d.normalize(), Math.min(l, sp * dt)); m.rotation.y = Math.atan2(d.x, d.z); } if (l > 25) m.position.copy(tgt);
  const gy = P.scene === village ? W.H(m.position.x, m.position.z) : (P.scene === (IN && IN.scene) ? supportY(P.pos, IN.colliders, IN.circles, 0) : m.position.y); PET.t += dt * (sp > .5 ? 10 : 2); PET.hop = Math.max(0, PET.hop - dt);
  m.position.y = gy + (PET.kind === 'pinguin' ? Math.abs(Math.sin(PET.t)) * .05 : 0) + (PET.hop > 0 ? Math.sin(PET.hop * Math.PI) * .5 : 0); const u = m.userData;
  if (u.legs) u.legs.forEach((lg, i) => lg.rotation.x = sp > .5 ? Math.sin(PET.t + (i % 2 ? Math.PI : 0) + (i > 1 ? Math.PI : 0)) * .7 : 0); if (u.tail) u.tail.rotation.z = Math.sin(T * (PET.kind === 'hund' ? 14 : 4)) * (hungry ? .1 : .6); if (u.w1) { u.w1.rotation.z = .3 + Math.sin(PET.t) * .3; u['w-1'].rotation.z = -.3 - Math.sin(PET.t) * .3; } if (u.head) u.head.rotation.x = hungry ? .4 : Math.sin(T * 1.5) * .1;
  if (sp < .5 && Math.random() < dt * .05) { PET.hop = 1; sfx(PET.kind === 'katze' ? 'meow' : PET.kind === 'hund' ? 'bark' : 'jump'); } if (hungry && Math.random() < dt * .03) toast('🐾 Dein ' + { katze: 'Kätzchen', hund: 'Hund', pinguin: 'Pinguin', rentier: 'Rentier-Baby' }[PET.kind] + ' hat Hunger! Kauf Futter in der Zoohandlung.', 3000); }
function petNear() { if (!PET.m || P.mode !== 'walk' && P.mode !== 'inside') return null; if (PET.m.position.distanceTo(P.pos) < 1.6) return { t: 'hspot', s: { fn: petTalk }, label: '🐾 ' + (S.petName || 'Haustier') + ' streicheln' }; return null; }
function petTalk() { const n = S.petName || { katze: 'Mimi', hund: 'Bello', pinguin: 'Pingu', rentier: 'Rudi' }[S.pet]; const p = panel(`<h2>🐾 ${n}</h2><p>🍖 Hunger: ${S.petFood < 20 ? 'sehr hungrig!' : Math.round(S.petFood) + ' % satt'}</p><div class="shop"><button class="buy" data-a="pet">❤️ Streicheln</button><button class="buy" data-a="feed">🍖 Füttern (Futter: ${S.petFoodN || 0})</button><button class="buy" data-a="trick">🎾 Trick machen</button><button class="buy" data-a="skill">⭐ Spezial-Fähigkeit</button><button class="buy" data-a="name">✏️ Umbenennen</button>${(S.pets || []).length > 1 ? '<button class="buy" data-a="swap">🔄 Anderes Tier mitnehmen</button>' : ''}</div><button class="btn ghost" data-close>Zu</button>`);
  p.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (!b) return; const a = b.dataset.a; if (a === 'pet') { PET.hop = 1; FX.emit(PET.m.position.clone().setY(PET.m.position.y + .8), 8, { speed: 1, life: 1, size: .3, glow: 1, color: 0xff5a8a, grav: -2 }); sfx(S.pet === 'katze' ? 'meow' : 'bark'); closePanel(); }
    if (a === 'feed') { if (!(S.petFoodN > 0)) { toast('Kein Futter! Kauf welches in der Zoohandlung.'); return; } S.petFoodN--; S.petFood = 100; PET.hop = 1; toast('😋 ' + n + ' frisst alles auf!', 2000); closePanel(); }
    if (a === 'skill') { closePanel(); petSkill(); return; }
    if (a === 'trick') { PET.hop = 1; setTimeout(() => PET.hop = 1, 500); toast(n + ' macht ' + ['einen Salto!', 'Männchen!', 'eine Rolle!'][Math.floor(Math.random() * 3)], 2000); addXP(2); closePanel(); }
    if (a === 'name') { const v = prompt('Wie soll dein Tier heissen?', n); if (v) S.petName = v.slice(0, 16); closePanel(); }
    if (a === 'swap') { const i = (S.pets.indexOf(S.pet) + 1) % S.pets.length; S.pet = S.pets[i]; S.petName = ''; petRefresh(); closePanel(); } save(); }); }
// ---- Waffenladen (Wichtel-Waffen, stark aber harmlos) ----
const BIGW = [['eiskanone', '🧊 Eis-Kanone', 220, 'Friert alle im Umkreis von 5 m ein'], ['netzbazooka', '🕸️ Netz-Bazooka', 260, 'Fängt alle im Umkreis von 4 m im Riesennetz'], ['schleim', '🟢 Schleim-Werfer', 160, 'Grüner Schleim: Getroffene kleben fest'], ['donner', '💥 Donner-Schneeball', 200, 'Riesen-Knall, alle fliegen weg'], ['werfer', '💦 Wasserwerfer-Rucksack', 300, '5 Eis-Wasserstrahlen auf einmal']];
const NEW_WFX = { eiskanone: [0x9ad8ff], netzbazooka: [0xfff0b0], schleim: [0x4aff4a], donner: [0xffd24a, 0xffffff], werfer: [0x6ad0ff] }; Object.assign(WFX, NEW_WFX, {schaum:[0xb578ff,0xfacaff]});
function waffenPanel() { S.weapons = S.weapons || []; const p = panel(`<h2>🎯 Waffenladen Grimbart</h2><p class="say">«Die stärksten Wichtel-Waffen im ganzen Norden! Damit legst du dich sogar mit den Securitys an. Keiner wird verletzt, aber alle sind erledigt.»</p><div class="shop"><button class="buy ${!S.weapon ? 'on' : ''}" data-w="">⚪ Normale Schneebälle</button>${BIGW.map(w => `<button class="buy ${S.weapon === w[0] ? 'on' : ''}" data-w="${w[0]}">${w[1]}${S.weapons.includes(w[0]) ? (S.weapon === w[0] ? ' ✓' : ' · nehmen') : ' · ' + w[2] + ' 🍬'}<small>${w[3]}</small></button>`).join('')}</div><button class="btn" data-tools>🧰 Einbruch-Werkzeug</button><button class="btn ghost" data-close>Fertig</button>`, 'wide');
  p.querySelector('[data-tools]').onclick = toolPanel;
  p.addEventListener('click', e => { const b = e.target.closest('[data-w]'); if (!b) return; const id = b.dataset.w, w = BIGW.find(x => x[0] === id); if (id && !S.weapons.includes(id)) { if (S.candy < w[2]) { toast('Zu wenig Zuckerstangen.'); return; } addCandy(-w[2]); S.weapons.push(id); sfx('rank'); } S.weapon = id || ''; save(); waffenPanel(); }); }
function areaHit(b) { const k = b.userData.kind; if (!['eiskanone', 'netzbazooka', 'donner', 'schleim'].includes(k) || P.scene !== village) return; const r = k === 'eiskanone' ? 5 : k === 'netzbazooka' ? 4 : k === 'donner' ? 6 : 1.5; FX.emit(b.position.clone(), k === 'donner' ? 80 : 50, { speed: k === 'donner' ? 9 : 4, life: 1, size: .4, glow: 1, color: NEW_WFX[k][0], grav: k === 'donner' ? 4 : 1 }); if (k === 'donner') { CRASH.shake = .5; noiseBurst(.6, 300, .5); }
  for (const a of [...CR.cops, ...MAYOR.guards, ...UP.guards, UP.boss, GANG.boss, ...GANG.men].filter(Boolean)) { if (!a.m.parent || a.caught || a.m.position.distanceTo(b.position) > r) continue; if (UP.on && (a.up || a.boss)) { upHit(a, k); continue; } if (k === 'donner') { const d = a.m.position.clone().sub(b.position).setY(0).normalize(); a.m.position.addScaledVector(d, 5); a.frozenT = 2.5; sayA(a, 'Waaah!'); } else { a.frozenT = k === 'schleim' ? 6 : 8; weaponHitNpc(a, k === 'eiskanone' ? 'wasser' : k === 'netzbazooka' ? 'netz' : 'wasser'); } if (!a.cop && !a.guard && a.hp !== undefined && k !== 'schleim') { a.hp = Math.min(a.hp, 1); gangHit(a); } } }

{ const p = new THREE.Vector3(-36, 0, 162); clearTreesAround(p, 7); const o = { w: 8, d: 6, h: 4, col: 0x3a3a3a, roof: 0x8a1a1a, sign: 'Waffenladen', door: 0x3a3a3a }; const m = fancyShop(o, 'stone'); placeProp(m, p, o.w, o.d, o.h); const fr = front(p, o.d / 2 + 1.3); V.doors.push({ id: 'waffen', name: 'Waffenladen Grimbart', job: 'waffen', x: p.x, z: p.z, ry: m.rotation.y, far: 1, pos: new THREE.Vector3(fr[0], W.H(fr[0], fr[1]), fr[1]) }); }
if ((S.mayorBank || 0) > 0) setTimeout(() => growPalace(mayorLv()), 0);
setTimeout(petRefresh, 600); if (S.jailUntil > Date.now() + 240000) S.jailUntil = Date.now() + 240000;

// ================= Sicherheitssysteme: Laser und Kameras (Bank, Juwelier, Palast) =================
function addSecurity(I, lvl) { if (I.sec) return; const g = new THREE.Group(); I.scene.add(g); const sec = { g, lasers: [], cams: [], alarm: false };
  const red = new THREE.MeshBasicMaterial({ color: 0xff2020, transparent: true, opacity: .85 });
  for (let i = 0; i < lvl + 1; i++) { const m = new THREE.Mesh(new THREE.CylinderGeometry(.025, .025, I.W * 2, 6), red); m.rotation.z = Math.PI / 2; m.position.set(0, .55 + (i % 2) * .5, 0); g.add(m); sec.lasers.push({ m, z0: -I.D + 2 + i * 2.2, amp: 1.6 + i * .3, sp: .7 + i * .25, ph: i * 1.7 }); }
  for (const [x, z] of [[-I.W + .4, I.D - .6], [I.W - .4, -I.D + .6], [I.W - .4, I.D - .6]].slice(0, lvl)) { const c = new THREE.Group(); const body = new THREE.Mesh(new THREE.BoxGeometry(.3, .2, .45), new THREE.MeshStandardMaterial({ color: 0x222222 })); c.add(body); const led = new THREE.Mesh(new THREE.SphereGeometry(.04, 6, 4), new THREE.MeshBasicMaterial({ color: 0xff0000 })); led.position.set(0, .12, .2); c.add(led); const cone = new THREE.Mesh(new THREE.ConeGeometry(2.2, 8, 16, 1, true), new THREE.MeshBasicMaterial({ color: 0xff4040, transparent: true, opacity: .07, depthWrite: false, side: THREE.DoubleSide })); cone.rotation.x = -Math.PI / 2 - .35; cone.position.set(0, -1.3, 3.9); c.add(cone); c.position.set(x, 3.2, z); g.add(c); sec.cams.push({ c, base: Math.atan2(-x, -z), ph: Math.random() * 6 }); }
  I.sec = sec; }
function updateSecurity(dt) { const I = IN, sc = I && I.sec; if (!sc) return; const on = sc.active; sc.g.visible = on; if (!on) return; const p = P.pos;
  for (const L of sc.lasers) { L.m.position.z = L.z0 + Math.sin(T * L.sp + L.ph) * L.amp; if (!sc.alarm && Math.abs(p.z - L.m.position.z) < .18 && p.y < 1.5 && !(GEAR.invisT > 0)) secAlarm('Laser berührt'); }
  for (const C of sc.cams) { const a = C.base + Math.sin(T * .5 + C.ph) * .8; C.c.rotation.y = a; const dx = p.x - C.c.position.x, dz = p.z - C.c.position.z, l = Math.hypot(dx, dz), da = Math.atan2(Math.sin(Math.atan2(dx, dz) - a), Math.cos(Math.atan2(dx, dz) - a)); if (!sc.alarm && l < 9 && Math.abs(da) < .28 && !(GEAR.invisT > 0)) secAlarm('Kamera hat dich gesehen'); } }
function secAlarm(why) { const sc = IN.sec; sc.alarm = true; noiseBurst(.6, 2400, .5); newsBanner('🚨 ALARM in ' + (IN.door ? IN.door.name : 'Gebäude') + ': ' + why + '!'); crime(IN.door && IN.door.id === 'palast' ? 5 : 4, 'Alarm ausgelöst'); }
function nightBreakIn(d) { if (!isNight() || !['bank', 'juwelier', 'palast'].includes(d.id)) return false; const lvl = d.id === 'palast' ? 4 : d.id === 'bank' ? 2 : 1; setTimeout(() => { if (!IN || IN.door !== d) return; addSecurity(IN, lvl); IN.sec.active = true; IN.sec.alarm = false; toast('🌙 Alles dunkel und geschlossen. Achtung: ' + (lvl > 1 ? 'Laser und Kameras' : 'Laser') + '! Nicht berühren, nicht gesehen werden!', 5000); if (IN.owner) IN.owner.m.visible = false; }, 900); return true; }
// Palast innen: Goldtresor mit Geheimbuch
function palastSafe() { if (!isNight()) { toast('🕶️ «Was suchst DU hier?!» Die Securitys werfen dich raus.', 3000); exitBuilding(); return; } const p = panel(`<h2>💰 Bommels Goldtresor</h2><p class="say">Ein riesiger goldener Tresor mit Zahlenschloss. Daneben liegt ein schwarzes Buch …</p><div class="shop"><button class="buy" data-b>🔓 Tresor knacken</button><button class="buy" data-e ${S.ev2 ? 'disabled' : ''}>📕 Das schwarze Buch nehmen</button></div><button class="btn ghost" data-close>Weg hier</button>`);
  p.querySelector('[data-b]').onclick = () => breakIn('palast'); p.querySelector('[data-e]').onclick = () => { S.ev2 = 1; addXP(50); closePanel(); S.notes = S.notes || []; S.notes.push('Beweis 2: Bommels Geheimbuch. Darin steht: «Rolf: Juwelier 50 %, Bank 50 %. Steuern: alles für mich.»'); panel(`<h2>📕 Bommels Geheimbuch</h2><p class="say">«Abmachung mit Räuber Rolf: Von jedem Raub bekomme ich die Hälfte. Juwelier: 50 %. Bank: 50 %. Die Steuern behalte ich ganz. Niemand darf es wissen! – B.»</p><p>Das ist ein Beweis! Bewahre ihn gut auf …</p><button class="btn" data-close>Weg hier!</button>`); save(); }; }
// ================= Häuser überall kaufen (andere Dörfer, Berge) =================
const ESTATES = [];
function buildEstates() { const list = [];
  for (const d of W.DORFER) list.push({ id: 'ferien_' + d.id, name: 'Ferienhaus in ' + d.n, x: d.x + Math.cos(d.a + 1.6) * 30, z: d.z + Math.sin(d.a + 1.6) * 30, price: 400, wall: 'woodCream' });
  list.push({ id: 'berg1', name: 'Berghütte am Gipfel', x: 210, z: 40, price: 700, wall: 'wood', berg: 1 }, { id: 'berg2', name: 'Chalet im Nordwald', x: -40, z: -215, price: 550, wall: 'woodRed', berg: 1 }, { id: 'see', name: 'Haus am Eissee', x: LAKEC.x - 20, z: LAKEC.z + 15, price: 300, wall: 'woodBlue' });
  for (const e of list) { const p = new THREE.Vector3(e.x, 0, e.z); clearTreesAround(p, 8); const g = MD.makeBuilding({ w: 7, d: 6, h: 3.6, wall: e.wall, roof: e.berg ? 'roofDark' : 'roofRed', door: 1, seed: e.x | 0, sign: '' }); const ry = Math.atan2(-e.x, -e.z); g.position.set(e.x, W.H(e.x, e.z) - .2, e.z); g.rotation.y = ry; g.traverse(o => { if (o.isMesh) o.castShadow = true; }); village.add(g); lod(bake(g), e.x, e.z, 170); colliders.push({ x: e.x, z: e.z, hw: 3.85, hd: 3.35, ry, top: W.H(e.x, e.z) + 4.5 });
    const fr = front(p, 3 + 1.8); const sg = new THREE.Mesh(new THREE.PlaneGeometry(2, .9), new THREE.MeshStandardMaterial({ map: signTex('Zu verkaufen'), roughness: .9 })); sg.position.set(fr[0] + Math.cos(ry) * 2.2, W.H(fr[0], fr[1]) + 1.3, fr[1] - Math.sin(ry) * 2.2); sg.rotation.y = ry; village.add(sg); e.sign = sg;
    const door = { id: e.id, name: e.name, job: 'estate', x: e.x, z: e.z, ry, far: 1, pos: new THREE.Vector3(fr[0], W.H(fr[0], fr[1]), fr[1]), estate: e }; V.doors.push(door); e.door = door; ESTATES.push(e); if ((S.estates || []).includes(e.id)) sg.material.map = signTex(S.name ? 'Haus ' + S.name : 'Dein Haus'); } }
function estatePanel(d) { const e = d.estate; S.estates = S.estates || []; const own = S.estates.includes(e.id);
  const remaining = Math.ceil(((S.estateBuilds?.[e.id] || 0)-Date.now())/1000);
  if (own && remaining>0) return panel(`<h2>🚧 ${e.name}</h2><p>Hammer & Söhne brauchen noch ${remaining} Sekunden.</p><button class="btn" data-close>OK</button>`);
  if (!own) { const p = panel(`<h2>🏡 ${e.name}</h2><p class="say">«Dieses Haus ist zu verkaufen! Preis: <b>${formatCandy(Math.ceil(e.price * PRICEF()))} 🍬</b>. ${e.layout ? 'Schlüsselfertig in einer Minute.' : 'Mit eigenem Bett.'}»</p><button class="btn" data-k>🔑 Kaufen</button><button class="btn ghost" data-close>Nein danke</button>`); p.querySelector('[data-k]').onclick = () => { const pr = Math.ceil(e.price * PRICEF()); if (S.candy < pr) { toast('Zu wenig Zuckerstangen.'); return; } S.estates.push(e.id); if(e.layout) (S.estateBuilds ||= {})[e.id]=Date.now()+60000; addCandy(-pr); e.sign.material.map = signTex('Dein Haus'); sfx('rank'); fireworks(); toast('🏡 ' + e.name + ' gehört jetzt dir!', 3500); save(); closePanel(); }; return; }
  const others = ESTATES.filter(x => S.estates.includes(x.id) && x !== e); const p = panel(`<h2>🏡 ${e.name}</h2><p class="say">Dein Haus. Was willst du machen?</p><div class="shop"><button class="buy" data-in>🚪 Reingehen</button>${(S.house && !['none', 'ruine'].includes(S.house)) ? '<button class="buy" data-t="home">🏠 Schnellreise: nach Hause</button>' : ''}${others.map(o => `<button class="buy" data-t="${o.id}">🚀 Schnellreise: ${o.name}</button>`).join('')}</div><button class="btn ghost" data-close>Zu</button>`);
  p.addEventListener('click', ev => { if (ev.target.closest('[data-in]')) { closePanel(); if (e.layout || /^lux/.test(e.id)) FRONTIER.estateRoom(d,e.layout||({lux1:'villa',lux2:'bibliothek',lux3:'galerie',lux4:'feiersaal'})[e.id],false,null,e); else enterBuilding({ ...d, id: 'hx' + (ESTATES.indexOf(e) + 1), name: e.name, estate: e, pos: d.pos, ry: d.ry }); } const t = ev.target.closest('[data-t]'); if (t) { closePanel(); const to = t.dataset.t === 'home' ? homeDoor() : ESTATES.find(x => x.id === t.dataset.t).door; fade(() => { P.pos.set(to.pos.x, W.H(to.pos.x, to.pos.z), to.pos.z); }); toast('🚀 Schnellreise!', 1500); } }); }
// ================= Jobs mit Lohn (Jobbörse im Rathaus) =================
const JOBLIST = [['pizza', '🍕 Pizza-Kurier', 'Bring 3 Pizzas zu den Häusern, bevor sie kalt werden.', 25], ['schnee', '❄️ Schneeräumer', 'Räum 6 Schneehaufen im Dorf weg.', 20], ['polizei', '👮 Polizei-Streife', 'Lauf die 5 Kontrollpunkte ab.', 22], ['feuer', '🚒 Feuerwehr', 'Lösche das brennende Haus mit dem Wasserschlauch.', 35], ['kasse', '🧾 Kassierer im Nordstern Center', 'Scanne 15 Produkte an der Kasse.', 18], ['bau', '🔨 Bauarbeiter bei Hammer & Söhne', 'Schlag 25 Nägel ein.', 20]];
const JOB = { on: null };
function jobPanel() { const p = panel(`<h2>💼 Jobbörse</h2><p class="say">«Arbeit gibt Lohn! Such dir einen Job aus.» ${S.jobsDone ? '(Schon ' + S.jobsDone + ' Jobs gemacht)' : ''}</p><div class="shop">${JOBLIST.map(j => `<button class="buy" data-j="${j[0]}">${j[1]} · Lohn ${j[3]} 🍬<small>${j[2]}</small></button>`).join('')}</div><button class="btn ghost" data-close>Später</button>`, 'wide');
  p.addEventListener('click', e => { const b = e.target.closest('[data-j]'); if (!b) return; closePanel(); startJob(b.dataset.j); }); }
function jobMarker(x, z, col = 0xffd24a) { const m = new THREE.Mesh(new THREE.CylinderGeometry(.9, .9, 6, 16, 1, true), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: .3, depthWrite: false, side: THREE.DoubleSide })); m.position.set(x, W.H(x, z) + 3, z); village.add(m); return m; }
function startJob(id) { if (JOB.on) endJob(false); const j = JOBLIST.find(x => x[0] === id); const J = { id, j, pts: [], n: 0, t: 0, tmax: 0 }; const rand = (r0, r1) => { const a = Math.random() * 6.28, r = r0 + Math.random() * (r1 - r0); return [Math.cos(a) * r, Math.sin(a) * r]; };
  if (id === 'pizza') { const hs = V.doors.filter(d => /^[nh]\d/.test(d.id)).sort(() => Math.random() - .5).slice(0, 3); J.pts = hs.map(d => ({ x: d.pos.x, z: d.pos.z })); J.tmax = 150; }
  if (id === 'schnee') { for (let i = 0; i < 6; i++) { const [x, z] = rand(16, 60); J.pts.push({ x, z, pile: true }); } J.tmax = 180; }
  if (id === 'polizei') { for (let i = 0; i < 5; i++) { const a = i / 5 * 6.28; J.pts.push({ x: Math.cos(a) * 55, z: Math.sin(a) * 55 }); } J.tmax = 200; }
  if (id === 'feuer') { const hs = V.doors.filter(d => /^n\d/.test(d.id)); const d = hs[Math.floor(Math.random() * hs.length)]; J.pts = [{ x: d.pos.x, z: d.pos.z }]; burnAt(d.pos, 120, null); J.fire = MAYOR.fires[MAYOR.fires.length - 1]; J.need = 20; J.tmax = 150; }
  if (id === 'kasse' || id === 'bau') { J.tap = id === 'kasse' ? 15 : 25; J.tmax = 60; }
  for (const p of J.pts) { p.m = jobMarker(p.x, p.z); if (p.pile) { p.s = new THREE.Mesh(new THREE.SphereGeometry(1, 10, 8), new THREE.MeshStandardMaterial({ color: 0xf6f9ff, roughness: 1 })); p.s.scale.y = .6; p.s.position.set(p.x, W.H(p.x, p.z), p.z); village.add(p.s); } }
  JOB.on = J; toast('💼 Job: ' + j[1] + '! ' + j[2], 4500); if (J.tap) tapJob(); }
function tapJob() { const J = JOB.on; let n = 0; const p = panel(`<h2>${J.j[1]}</h2><p>${J.j[2]}</p><p style="font-size:2rem;text-align:center" id="tjN">0 / ${J.tap}</p><button class="btn" data-t style="font-size:1.4rem">${J.id === 'kasse' ? '🧾 Piep!' : '🔨 Bumm!'}</button>`);
  p.querySelector('[data-t]').onclick = () => { n++; sfx(J.id === 'kasse' ? 'coin' : 'chop'); $('#tjN').textContent = n + ' / ' + J.tap; if (n >= J.tap) { closePanel(); endJob(true); } }; }
function endJob(ok) { const J = JOB.on; if (!J) return; for (const p of J.pts) { if (p.m) village.remove(p.m); if (p.s) village.remove(p.s); } if (J.fire) J.fire.t = Math.min(J.fire.t, .1); JOB.on = null; if (ok) { const pay = J.j[3] + Math.floor(Math.max(0, J.tmax - J.t) / 10); addCandy(pay); addXP(15); S.jobsDone = (S.jobsDone || 0) + 1; sfx('rank'); toast('💰 Job erledigt! Lohn: ' + pay + ' 🍬', 3500); save(); } else toast('❌ Job abgebrochen.', 2000); }
function updateJob(dt) { const J = JOB.on; if (!J || J.tap) return; J.t += dt; if (J.t > J.tmax) { toast('⏰ Zu spät! Der Job ist vorbei.', 2500); endJob(false); return; } for (const p of J.pts) if (p.m) p.m.rotation.y += dt; }
function jobNear() { const J = JOB.on; if (!J || J.tap || P.scene !== village) return null; for (const p of J.pts) { if (p.done) continue; if (Math.hypot(P.pos.x - p.x, P.pos.z - p.z) < (J.id === 'feuer' ? 7 : 2.6)) return { t: 'hspot', s: { fn: () => jobAct(p) }, label: { pizza: '🍕 Pizza abgeben', schnee: '❄️ Schnee wegschaufeln', polizei: '👮 Kontrollpunkt prüfen', feuer: '🚒 Wasser marsch! (' + (J.need || 0) + ')' }[J.id] }; } return null; }
function jobAct(p) { const J = JOB.on; if (J.id === 'feuer') { J.need--; FX.emit(P.pos.clone().setY(P.pos.y + 1.4), 20, { speed: 6, life: .6, size: .25, color: 0x6ad0ff, grav: 6 }); sfx('splash'); if (J.need > 0) return; } p.done = true; if (p.m) { village.remove(p.m); p.m = null; } if (p.s) { FX.emit(p.s.position, 30, { speed: 3, life: .7, size: .3, color: 0xffffff, grav: 5 }); village.remove(p.s); p.s = null; } sfx('ok'); if (J.pts.every(x => x.done)) endJob(true); else toast('✅ ' + J.pts.filter(x => x.done).length + ' / ' + J.pts.length, 1200); }

buildEstates();

// ================= Wichtel-Handy mit Zeitung =================
function phoneBtn() { quickBtn(); return; if (!S.phone || $('#phoneBtn')) return; const b = document.createElement('button'); b.id = 'phoneBtn'; b.className = 'card icon'; b.textContent = '📱'; b.style.cssText = 'position:fixed;right:14px;bottom:210px;z-index:25;width:52px;height:52px;border-radius:50%;font-size:1.5rem'; document.body.appendChild(b); b.onclick = phoneOpen; }
function headlines() { const lv = mayorLv(), H = ['BOMMEL: «Ich bin der beste Bürgermeister aller Zeiten!»', 'Steuern steigen: Bommel sagt, das sei gut für alle', 'Neuer Goldbrunnen im Palast eingeweiht']; if (lv >= 3) H.push('Bommel lässt Goldkuppel bauen: «Bezahlt mit Liebe»'); if (lv >= 4) H.push('Bommel kauft die Wichtelbank. Preise steigen um ' + Math.round((PRICEF() - 1) * 100) + ' %'); if (lv >= 6) H.push('BOMMEL-TOWER fertig! Ihm gehört fast das ganze Dorf'); if (S.mayorDown) return ['🎉 BOMMEL VERHAFTET! Der Widerstand hat gewonnen!', 'Neuer Bürgermeister: ' + (S.name || 'der mutige Wichtel'), 'Keine Steuern mehr! Bettler bekommen Häuser.']; return H; }
function phoneOpen() { if (P.mode === 'ui') return; const news = (S.news || []).slice(-6).reverse();
  const p = panel(`<h2>📱 Wichtel-Handy</h2><div class="shop"><button class="buy" data-a="zeit">📰 Bommel-Zeitung</button><button class="buy" data-a="bank">🏦 Bank-App</button><button class="buy" data-a="karte">🗺️ Karte</button><button class="buy" data-a="fall">🔎 Notizen und Beweise</button><button class="buy" data-a="wid">✊ Widerstand</button><button class="buy" data-a="ach">🏆 Erfolge</button><button class="buy" data-a="foto">📸 Kamera (Beweisfoto)</button><button class="buy" data-a="pm">🖼️ Fotomodus</button></div><button class="btn ghost" data-close>Zu</button>`);
  p.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (!b) return; const a = b.dataset.a;
    if (a === 'zeit') { const h = headlines(); panel(`<h2>📰 ${S.mayorDown ? 'Freie Wichtel-Zeitung' : 'Bommel-Zeitung'}</h2><p style="font:700 1.05rem Georgia,serif">${h.map(x => '• ' + x).join('<br>')}</p><h3>Meldungen</h3><p style="font-size:.85rem">${news.length ? news.map(n => '🗞️ ' + n[1]).join('<br>') : 'Heute ist nichts passiert.'}</p><button class="btn" data-close>Zu</button>`); }
    if (a === 'bank') bankPanel(); if (a === 'karte') { closePanel(); toggleMap(); }
    if (a === 'fall') { panel(`<h2>🔎 Beweise</h2><p>📜 Geheimer Brief aus dem Räuberversteck: ${S.ev1 ? '✅' : '❌'}<br>📕 Bommels Geheimbuch aus dem Palast: ${S.ev2 ? '✅' : '❌'}<br>📸 Beweisfoto vom Geheimtreffen (Bonus): ${S.ev3 ? '✅' : '❌'}<br>🤝 Verbündete: ${(S.allies || []).length} / 6<br>🎩 Bommels Macht: Stufe ${mayorLv()} von 6</p><button class="btn" data-close>Zu</button>`); }
    if (a === 'wid') resistPanel(); if (a === 'ach') achPanel(); if (a === 'foto') { closePanel(); spyPhoto(); } if (a === 'pm') photoMode(); }); }
// ================= Der Aufstand gegen Bommel =================
function resistPanel() { const al = (S.allies || []).length, ready = S.ev1 && S.ev2 && al >= 6 && mayorLv() >= 5;
  panel(`<h2>✊ Der Widerstand</h2><p class="say">${S.mayorDown ? 'Bommel sitzt im Gefängnis. Das Dorf ist frei!' : mayorLv() < 5 ? 'Noch ist Bommel nicht mächtig genug, dass die Leute aufstehen. Beobachte ihn, sammle Beweise und Geld. (Bommels Macht: Stufe ' + mayorLv() + ' von 6, ab Stufe 5 geht es los.)' : ready ? 'Alles bereit! Geh zum Polizeichef Brummer und zeig ihm die Beweise. Dann beginnt der Aufstand!' : 'Bommel gehört fast alles. Jetzt ist es Zeit! Du brauchst: den geheimen Brief (Beutehaufen im Räuberversteck), das Geheimbuch (nachts im Palast) und 6 Verbündete (rede mit den Leuten in den anderen Dörfern und mit den Bettlern).'}</p><button class="btn" data-close>OK</button>`); }
function recruit(name) { if (mayorLv() < 5 || S.mayorDown) return false; S.allies = S.allies || []; if (S.allies.includes(name)) return false; S.allies.push(name); addXP(20); toast('✊ ' + name + ' macht beim Widerstand mit! (' + S.allies.length + ' / 6)', 3000); save(); return true; }
const UP = { on: false, guards: [], allies: [], boss: null };
function startUprising() { if (UP.on || S.mayorDown) return; closePanel(); UP.on = true; newsBanner('✊ DER AUFSTAND BEGINNT! Alle zum Palast!', 15); fireworks(); sfx('rank');
  for (let i = 0; i < 6; i++) { const a = Math.random() * 6.28, x = PALACE.x + Math.cos(a) * 14, z = PALACE.z + Math.sin(a) * 14; const g = mkActor({ coat: 0x111111, hat: 0x111111 }, x, z, { guard: 1, home: new THREE.Vector3(x, 0, z), name: 'Security', hp: 3, up: 1 }); g.m.scale.setScalar(1.25); UP.guards.push(g); }
  for (const g of MAYOR.guards) { g.hp = 3; g.up = 1; UP.guards.push(g); }
  (S.allies || []).forEach((n, i) => { const a = mkActor({ coat: ['coatRed', 'coatGreen', 'coatBlue'][i % 3], hat: 0xd8a62a, beard: i % 2 === 0 }, P.pos.x + Math.cos(i) * 3, P.pos.z + Math.sin(i) * 3, { name: n, ally: 1 }); UP.allies.push(a); sayA(a, 'Nieder mit Bommel!', 3); });
  toast('⚔️ Friere alle Securitys ein oder fang sie im Netz (je 3 Treffer). Deine Verbündeten helfen dir!', 6000); }
function updateUprising(dt) { if (!UP.on) return;
  for (const g of UP.guards) { if (g.caught) { tickA(g, dt, { ride: true }); continue; } if (g.frozenT > 0) { g.frozenT -= dt; g.spd = 0; tickA(g, dt); continue; } const d = moveA(g, P.pos.x, P.pos.z, 4.2, dt); if (d < 1.2 && !(POW.schildT > 0)) { P.vy = 5; P.pos.addScaledVector(P.pos.clone().sub(g.m.position).setY(0).normalize(), 3); S.energy = Math.max(0, S.energy - 8); sfx('fail'); } g.thT = (g.thT || 2) - dt; if (g.thT <= 0 && d < 15) { g.thT = 2 + Math.random(); npcThrow(g.m); } tickA(g, dt); }
  for (const a of UP.allies) { const tgt = UP.guards.find(g => !g.caught); if (tgt) { const d = moveA(a, tgt.m.position.x + 2, tgt.m.position.z + 2, 4.5, dt); a.thT = (a.thT || 1.5) - dt; if (a.thT <= 0 && d < 12 && tgt.hp) { a.thT = 2.5; if (Math.random() < .4) { tgt.hp--; sayA(tgt, 'Au!'); if (tgt.hp <= 0) upCatch(tgt); } } } tickA(a, dt); }
  if (!UP.boss && UP.guards.every(g => g.caught) && !UP.tower) { UP.tower = true; openTower(); toast('🏰 Die Wachen geben auf. Nimm den Aufzug auf den Bommel-Tower!', 6000); }
  if (UP.tower && !UP.boss) return;
  if (UP.tower) { updateTowerFight(dt); return; }
}

function upCatch(g) { g.caught = 1; g.spd = 0; sayA(g, 'Ich gebe auf!'); addCandy(15); S.caught = (S.caught || 0) + 1; }
function upHit(a, k) { if (!a.up && !a.boss) return false; if (a.boss && UP.tower) return towerHit(a); a.hp = (a.hp || 3) - (k === 'netz' || k === 'netzbazooka' || k === 'eiskanone' ? 3 : 1); weaponHitNpc(a, k || 'snow'); if (a.hp <= 0 && !a.boss) upCatch(a); else if (a.boss) { a.frozenT = 1.5; sayA(a, 'Lass mich in Ruhe!'); } return true; }
function upWin() { if (!UP.on || !UP.boss?.caught) return; finishTowerFight(); UP.on = false; UP.tower = false; S.mayorDown = 1; S.mayorTitle = 1; openMayorEstate(); payMayorSalary(); const b = UP.boss; sayA(b, 'Neeeein! Mein ganzes Gold …', 4); fireworks(); setTimeout(fireworks, 1500); sfx('rank'); addCandy(3000); addXP(800);
  for (const g of new Set([...UP.guards, ...MAYOR.guards])) { village.remove(g.m); CH.forget(g.m); } MAYOR.guards.length = 0; UP.guards = []; setTimeout(() => { for (const a of UP.allies) { village.remove(a.m); CH.forget(a.m); } UP.allies = []; if (UP.boss) { village.remove(UP.boss.m); CH.forget(UP.boss.m); UP.boss = null; } }, 8000);
  newsBanner('🎉 BOMMEL IST VERHAFTET! ' + (S.name || 'Du') + ' ist der neue Bürgermeister!', 20); save();
  panel(`<h2>🎉 Das Dorf ist frei!</h2><p class="say">Polizeichef Brummer legt Bommel Handschellen an. «${UP.shortcut ? 'Der Kampf ist vorbei, Bommel. Du bist festgenommen!' : 'Mit diesen Beweisen kommst du nie wieder raus, Bommel!'}» Alle Wichtel jubeln. Und dann rufen sie: «${S.name || 'Wichtel'} soll unser neuer Bürgermeister sein!»</p><p>👑 Du bist jetzt <b>Bürgermeister</b>! Der Palast und sein Gelände gehören dir. Dein Tageslohn beträgt 10’000 🍬. Dazu kommen 3’000 🍬 für den Sieg.</p><button class="btn" data-close>Juhuuu!</button>`); }

setTimeout(phoneBtn, 700);

// ================= Fahrzeuge: Feuerwehr, Polizeiauto, Schneetöff, Pistenbully =================
const VEH = { list: [], cur: null, yaw: 0, sp: 0, sirenT: 0, view:'chase' };
function fireTruck() { const g = new THREE.Group(), M = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: .45, ...o }); const b = new THREE.Mesh(MD.roundBox(2.2, 1.6, 6, .2), M(0xc4161c, { metalness: .3 })); b.position.y = 1.3; g.add(b); const cab = new THREE.Mesh(MD.roundBox(2.1, 1, 1.8, .15), M(0x1a2430, { roughness: .1, metalness: .7 })); cab.position.set(0, 2.3, 2); g.add(cab); const lad = new THREE.Mesh(new THREE.BoxGeometry(.7, .2, 5), M(0xdddddd, { metalness: .8 })); lad.position.set(0, 2.25, -.6); g.add(lad); const can = new THREE.Mesh(new THREE.CylinderGeometry(.12, .16, 1.2, 10), M(0xdddddd, { metalness: .8 })); can.rotation.x = Math.PI / 2 - .3; can.position.set(0, 2.6, 1); g.add(can); g.userData.can = can; for (const s of [-1, 1]) for (const z of [-2, 0, 2]) { const w = new THREE.Mesh(new THREE.CylinderGeometry(.5, .5, .35, 16), M(0x111111)); w.rotation.z = Math.PI / 2; w.position.set(s * 1.1, .5, z); g.add(w); } const lb = new THREE.Mesh(new THREE.BoxGeometry(1.6, .18, .3), M(0x2040ff, { emissive: 0x2040ff, emissiveIntensity: .4 })); lb.position.set(0, 2.9, 2); g.add(lb); g.userData.lb = [lb]; return g; }
function snowmobile() { const g = new THREE.Group(), M = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: .4, ...o }); const b = new THREE.Mesh(MD.roundBox(1, .6, 2.4, .2), M(0xf2d21a, { metalness: .3 })); b.position.y = .6; g.add(b); const seat = new THREE.Mesh(MD.roundBox(.7, .25, 1, .1), M(0x1a1a1a)); seat.position.set(0, 1, -.3); g.add(seat); const sc = new THREE.Mesh(new THREE.PlaneGeometry(.8, .5), M(0x88aacc, { transparent: true, opacity: .5, roughness: .05 })); sc.position.set(0, 1.15, .75); sc.rotation.x = -.5; g.add(sc); for (const s of [-1, 1]) { const ski = new THREE.Mesh(new THREE.BoxGeometry(.15, .08, 1.4), M(0x222222)); ski.position.set(s * .45, .1, .8); g.add(ski); } const tr = new THREE.Mesh(new THREE.BoxGeometry(.7, .35, 1.4), M(0x222222)); tr.position.set(0, .25, -.6); g.add(tr); return g; }
function pistenbully() { const g = new THREE.Group(), M = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: .5, ...o }); const b = new THREE.Mesh(MD.roundBox(2.6, 1.4, 3.6, .2), M(0xe8301a)); b.position.y = 1.6; g.add(b); const cab = new THREE.Mesh(MD.roundBox(2.4, 1.2, 1.8, .15), M(0x1a2430, { roughness: .1, metalness: .7 })); cab.position.set(0, 2.8, .4); g.add(cab); for (const s of [-1, 1]) { const tr = new THREE.Mesh(MD.roundBox(.8, 1, 4.4, .35), M(0x222222)); tr.position.set(s * 1.5, .55, 0); g.add(tr); } const bl = new THREE.Mesh(new THREE.BoxGeometry(3.8, 1, .25), M(0xdddddd, { metalness: .6 })); bl.position.set(0, .6, 2.6); g.add(bl); const fr = new THREE.Mesh(new THREE.BoxGeometry(3.2, .3, 1), M(0x555555)); fr.position.set(0, .3, -2.6); g.add(fr); return g; }
function racingSnowmobile() {
  const model = snowmobile();
  model.children[0].material.color.setHex(0x227ee0);
  model.scale.set(1.08, 1, 1.22);
  return model;
}
const VEHT = { renn: { n: '🏁 Renn-Schneetöff', mk: racingSnowmobile, max: 34, acc: 21, turn: 2.55, r: 1 }, feuer: { n: '🚒 Feuerwehrauto', mk: fireTruck, max: 17, acc: 9, turn: 1.6, r: 1.6 }, polizei: { n: '🚓 Polizeiauto', mk: policeCar, max: 21, acc: 12, turn: 2, r: 1.2 }, toef: { n: '🛷 Schneetöff', mk: snowmobile, max: 25, acc: 15, turn: 2.4, r: .9 }, bully: { n: '🚜 Pistenbully', mk: pistenbully, max: 11, acc: 6, turn: 1.3, r: 2 } };
function buildVehicles() { const add = (k, x, z, ry) => { const m = VEHT[k].mk(); m.position.set(x, W.H(x, z), z); m.rotation.y = ry; m.traverse(o => { if (o.isMesh) o.castShadow = true; }); village.add(m); VEH.list.push({ k, m, home: [x, z, ry] }); };
  add('feuer', NEU.polizei.x + 16, NEU.polizei.z - 4, Math.PI); add('polizei', NEU.polizei.x - 6, NEU.polizei.z - 13, Math.PI); add('toef', NEU.mall.x - 26, NEU.mall.z - 4, Math.PI / 2); const d = W.DORFER[0]; add('bully', Math.cos(d.a) * 152 + 8, Math.sin(d.a) * 152, d.a + Math.PI / 2); add('toef', 60, -40, 0);
  const gipfel = W.DORFER[3], park = villageClue(gipfel);
  add('renn', park.x + 6, park.z, gipfel.a);
}
function vehNear() { if (P.scene !== village || P.mode !== 'walk' || VEH.noEnterT > T) return null; for (const v of VEH.list) if (v.m.position.distanceTo(P.pos) < VEHT[v.k].r + 2.2) return { t: 'hspot', s: { fn: () => enterVeh(v) }, label: '🚗 Einsteigen: ' + (v.name || VEHT[v.k].n) }; return null; }
function enterVeh(v) { if (v.k === 'polizei' && !S.cop) { crime(2, 'Polizeiauto geklaut'); } if (v.bommel && !S.mayorDown) { crime(4, 'Bommels ' + v.name + ' geklaut'); } if (v.civ && !v.mine) { v.mine = 1; crime(2, 'Auto geklaut'); } VEH.cur = v; VEH.yaw = v.m.rotation.y; VEH.sp = 0; VEH.jump=null; VEH.nextJump=0; P.mode = 'veh'; player.visible = false; if (PET.m) PET.m.visible = false; vehHud(true); toast('🚗 ' + VEHT[v.k].n + ': fahren mit WASD oder Joystick.' + (v.k === 'feuer' ? ' 💦 löscht Feuer.' : '') + (v.k === 'polizei' ? ' 🚨 Sirene!' : ''), 3500); }
function exitVeh() { const v = VEH.cur; if (!v) return; VEH.cur = null; stopEngineAudio(); VEH.jump=null; v.m.rotation.set(0,VEH.yaw,0); v.m.position.y=W.H(v.m.position.x,v.m.position.z); actionPressed = false; VEH.noEnterT = T + 1; P.mode = 'walk'; player.visible = true; if (PET.m) PET.m.visible = true; const s = new THREE.Vector3(Math.cos(VEH.yaw), 0, -Math.sin(VEH.yaw)).multiplyScalar(VEHT[v.k].r + 1.4); P.pos.copy(v.m.position).add(s); P.pos.y = W.H(P.pos.x, P.pos.z); vehHud(false); if(v.trial){village.remove(v.m);VEH.list.splice(VEH.list.indexOf(v),1);if(VEH.lastDamaged===v)VEH.lastDamaged=null;toast('🚘 Probefahrt beendet.');} save(); }
function vehHud(on) { let e = $('#vehHud'); if (e) e.remove(); if (!on) return; e = document.createElement('div'); e.id = 'vehHud'; e.style.cssText = 'position:fixed;right:12px;bottom:90px;z-index:30;display:flex;flex-direction:column;gap:8px'; const k = VEH.cur.k; e.innerHTML = `<span class="card" id="vehDash" aria-label="Fahrzeugdaten">0 km/h</span><button class="card icon" id="vhCam" aria-label="Kamera wechseln">📷</button><button class="card icon" id="vhOut" style="width:56px;height:56px;border-radius:50%;font-size:1.4rem">🚪</button>${k === 'feuer' ? '<button class="card icon" id="vhAct" style="width:56px;height:56px;border-radius:50%;font-size:1.4rem">💦</button>' : ''}${k === 'polizei' || k === 'feuer' ? '<button class="card icon" id="vhSir" style="width:56px;height:56px;border-radius:50%;font-size:1.4rem">🚨</button>' : '<button class="card icon" id="vhSir" style="width:56px;height:56px;border-radius:50%;font-size:1.4rem">📯</button>'}`; document.body.appendChild(e);
  $('#vhCam').onclick=()=>{VEH.view=VEH.view==='hood'?'chase':'hood';};
  $('#vhOut').onclick = exitVeh; const sr = $('#vhSir'); if (sr) sr.onclick = () => { if (k === 'polizei' || k === 'feuer') { VEH.sirenT = VEH.sirenT > 0 ? 0 : 30; } else tone(330, .4, 'square', .05); }; const ac = $('#vhAct'); if (ac) { const spray = () => { VEH.spray = .4; }; ac.onpointerdown = spray; ac.onclick = spray; } }
addEventListener('keydown', e => { if (P.mode !== 'veh') return; if (e.code === 'KeyE') exitVeh(); if (e.code === 'Space' && VEH.cur?.k==='feuer') VEH.spray = .4; if (e.code === 'KeyH') VEH.sirenT = VEH.sirenT > 0 ? 0 : 30; });
const ROAD_RAMPS=[];
const ROAD_CALLS=[];
const ROAD_TREE_CELLS=new Map();
function buildRoadTreeIndex(){
  for(const tree of WOOD.trees){
    const key=Math.floor(tree.x/16)+':'+Math.floor(tree.z/16);
    if(!ROAD_TREE_CELLS.has(key))ROAD_TREE_CELLS.set(key,[]);
    ROAD_TREE_CELLS.get(key).push(tree);
  }
}
function traceRoadMove(old,nextX,nextZ,radius){
  const x0=Math.floor((Math.min(old.x,nextX)-5)/16),x1=Math.floor((Math.max(old.x,nextX)+5)/16);
  const z0=Math.floor((Math.min(old.z,nextZ)-5)/16),z1=Math.floor((Math.max(old.z,nextZ)+5)/16);
  const forest=[];
  for(let x=x0;x<=x1;x++)for(let z=z0;z<=z1;z++){
    const cell=ROAD_TREE_CELLS.get(x+':'+z);
    if(cell)for(const tree of cell)if(!tree.gone&&!tree.circle)forest.push(tree);
  }
  const distance=Math.hypot(nextX-old.x,nextZ-old.z),steps=Math.ceil(distance/.38);
  const last=old.clone(),probe=old.clone();
  collide(probe,colliders,circles,radius);
  let overlap=Math.hypot(probe.x-old.x,probe.z-old.z);
  for(let step=1;step<=steps;step++){
    const x=THREE.MathUtils.lerp(old.x,nextX,step/steps),z=THREE.MathUtils.lerp(old.z,nextZ,step/steps);
    probe.set(x,old.y,z);
    collide(probe,colliders,circles,radius);
    const push=Math.hypot(probe.x-x,probe.z-z);
    const treeBlocked=forest.some(t=>{
      const distance=Math.hypot(t.x-x,t.z-z);
      return distance<t.cr+radius&&distance<=Math.hypot(t.x-last.x,t.z-last.z)&&old.y<W.H(t.x,t.z)+t.h;
    });
    if(push>.015&&push>=overlap-.001||treeBlocked)return {pos:last,blocked:true};
    overlap=push;last.set(x,old.y,z);
  }
  return {pos:last,blocked:false};
}
const ROAD_CLINIC=new THREE.Vector3(-110,0,169);
function buildRoadClinic(){
  ROAD_CLINIC.y=W.H(ROAD_CLINIC.x,ROAD_CLINIC.z);
  const house=MD.makeBuilding({w:10,d:7,h:3.8,wall:'woodCream',roof:'roofRed',floors:2,sign:'Winterklinik',door:1,seed:177});
  clearTreesAround(ROAD_CLINIC,7);
  placeProp(house,ROAD_CLINIC,10,7,7.6);
}
function addRoadRamps(){
  const surface=new THREE.MeshStandardMaterial({color:0xcfac68,roughness:.9});
  const stripe=new THREE.MeshBasicMaterial({color:0x29283b});
  for(const [x,z,yaw] of [[117,152,0],[437,1244,Math.PI],[427,1198,0]]){
    const pos=glacierPoint(x,z),g=new THREE.Group();
    g.position.copy(pos);g.rotation.y=yaw;
    const ramp=expansionBox(g,surface,0,.32,0,5.8,.28,3.6);
    ramp.rotation.x=-.24;
    for(const x of [-2,0,2]){
      const mark=expansionBox(g,stripe,x,.48,.1,.3,.04,3.25);
      mark.rotation.x=-.24;
    }
    village.add(g);ROAD_RAMPS.push({pos,yaw});
  }
}
function crashRoadVehicle(v,speed,pos){
  if(v.lastImpact!==undefined&&T-v.lastImpact<.55)return;
  v.lastImpact=T;
  const damage=Math.min(72,Math.round(speed*2.4));
  const hp=Math.max(0,roadHP(v)-damage);
  roadHealth(v,hp);VEH.lastDamaged=v;
  CRASH.shake=Math.min(1.1,speed*.05);sfx('fail');haptic([60,35,90]);
  FX.emit(pos.clone().setY(pos.y+.55),Math.min(42,Math.round(speed*2)),{speed:6,life:.7,size:.23,color:0xffab45,glow:1,grav:6});
  FX.emit(pos.clone().setY(pos.y+.8),Math.min(18,Math.round(speed)),{speed:3,life:1.2,size:.45,color:0x424853,grav:-1});
  toast(hp?'💥 Aufprall · Fahrzeugzustand '+hp+' %':'🔧 Fahrzeug liegen geblieben · Pannendienst im Menü');
  save();
}
function pedestrianHit(before,after,speed) {
  if(P.scene!==village||speed<3||VEH.jump&&after.y-W.H(after.x,after.z)>1.35)return false;
  const resident=npcs.find(n=>n.m.visible&&!n.scnHide&&!n.roadInjury
    &&Math.abs(n.m.position.y-after.y)<2
    &&sweptDistanceSquared(before.x,before.z,after.x,after.z,n.m.position.x,n.m.position.z)<1.55**2);
  if(!resident || ROAD_CALLS.length>=3)return false;
  const target=resident.m.position.clone();
  const van=fireTruck();
  const paint=new THREE.MeshStandardMaterial({color:0xeee9e7});
  const cross=new THREE.MeshBasicMaterial({color:0xd93453});
  expansionBox(van,paint,0,2.1,-.65,2.28,1.8,3.1);
  for(const x of [-1.145,1.145]){
    expansionBox(van,cross,x,2.35,-.66,.022,.7,.19);
    expansionBox(van,cross,x,2.35,-.66,.022,.2,.68);
  }
  const start=glacierPoint(target.x+16,target.z+18);
  van.position.copy(start);village.add(van);
  resident.roadInjury=true;
  const stop=glacierPoint(target.x+3,target.z+2.4);
  const clinic=glacierPoint(ROAD_CLINIC.x+4,ROAD_CLINIC.z+6);
  ROAD_CALLS.push({resident,target,start,stop,clinic,van,elapsed:0,loaded:false,delivered:false});
  crime(2,'Verkehrsunfall mit Personenschaden');
  S.roadIncidents=(S.roadIncidents||0)+1;
  toast('🚨 Fahndung · 🚑 Der Rettungsdienst ist unterwegs.');
  save();return true;
}
function updateRoadCalls(dt){
  for(let i=ROAD_CALLS.length-1;i>=0;i--){
    const call=ROAD_CALLS[i],n=call.resident;
    call.elapsed+=dt;
    const elapsed=call.elapsed;
    const v=call.van, departing=elapsed>=7;
    const from=departing?call.stop:call.start,to=departing?call.clinic:call.stop;
    const duration=Math.max(5,call.stop.distanceTo(call.clinic)/24);
    const progress=departing?(elapsed-7)/duration:elapsed/3.7;
    v.position.copy(from).lerp(to,Math.min(1,progress));
    v.position.y=W.H(v.position.x,v.position.z);
    v.rotation.y=Math.atan2(to.x-from.x,to.z-from.z);
    for(const [j,l] of v.userData.lb.entries())l.material.emissiveIntensity=Math.floor(elapsed*7+j)%2?3:.2;
    if(!departing){
      n.m.position.copy(call.target).lerp(call.stop,THREE.MathUtils.clamp((elapsed-4.5)/2.5,0,1));
      n.m.rotation.z=-Math.PI/2*Math.min(1,elapsed*6);
    }else if(!call.loaded){
      call.loaded=true;n.m.visible=false;
      if(P.pos.distanceToSquared(call.target)<90**2)toast('🚑 Die verletzte Person wird in die Winterklinik gebracht.');
    }
    if(progress>=1&&departing&&!call.delivered){
      call.delivered=true;village.remove(v);
      S.roadRescued=(S.roadRescued||0)+1;save();
    }
    if(elapsed>duration+23){
      n.m.position.copy(call.clinic);n.m.rotation.z=0;n.roadInjury=false;n.target=null;
      ROAD_CALLS.splice(i,1);
    }
  }
}
function updateVeh(dt) { for (const v of VEH.list) { const lb = v.m.userData.lb; if (lb) { const on = VEH.cur === v && VEH.sirenT > 0 && (T * 4 | 0) % 2; lb.forEach((l, i) => l.material.emissiveIntensity = on ? (i % 2 ? .3 : 3) : (VEH.cur === v && VEH.sirenT > 0 ? 3 : .3)); } }
  const v = VEH.cur; if (!v || P.mode !== 'veh') {stopEngineAudio();return;} const D = VEHT[v.k]; const ix = (K.KeyD || K.ArrowRight ? 1 : 0) - (K.KeyA || K.ArrowLeft ? 1 : 0) + joy.x, iy = (K.KeyW || K.ArrowUp ? 1 : 0) - (K.KeyS || K.ArrowDown ? 1 : 0) + joy.y;
  const tuning=S.carTuning?.[v.id];
  const icy=W.onIce(v.m.position.x,v.m.position.z);
  const paved=Math.hypot(v.m.position.x-498,v.m.position.z+1120)<155||Math.hypot(v.m.position.x,v.m.position.z)<115;
  const tireGrip=tuning?.tires===1?(icy?1.18:paved?.94:1.09):tuning?.tires===2?(paved?1.12:icy?.63:.87):icy?.77:1;
  const grip = tireGrip*(WX.kind === 'sturm' || WX.kind === 'gewitter' ? .8 : 1) * (roadHP(v) <= 0 ? 0 : .48 + .52*roadHP(v)/100) * (v.flatTire?.39:1);
  const boost=CAR_ENGINES[tuning?.engine]?.[1] || 1;
  const shape=v.m.userData.outline;
  const profile=({suv:[.89,.94],pickup:[.85,.82],van:[.75,.78],wagon:[.94,.92],compact:[.92,1.16],saloon:[1,.97],roadster:[1.12,1.13],track:[1.29,1.07],round:[1.31,.93],wedge:[1.23,1.04],fastback:[1.15,1.13],classic:[.96,.95]})[shape]||[1,1];
  VEH.sp += (iy * D.max * grip * boost * profile[0] - VEH.sp) * Math.min(1, dt * (iy ? D.acc / D.max : 1.2));
  if (Math.abs(VEH.sp) > .5) VEH.yaw -= ix * D.turn * profile[1] * (CAR_SUSPENSIONS[tuning?.suspension]?.[1]||1) * dt * Math.sign(VEH.sp) * Math.min(1, Math.abs(VEH.sp) / 6);
  const m=v.m,old=m.position.clone(),speed=Math.abs(VEH.sp);
  const dx=Math.sin(VEH.yaw),dz=Math.cos(VEH.yaw);
  const nextX=old.x+dx*VEH.sp*dt,nextZ=old.z+dz*VEH.sp*dt;
  const floorBefore=W.H(old.x,old.z),floorNext=W.H(nextX,nextZ);
  VEH.nextJump=Math.max(0,(VEH.nextJump||0)-dt);
  if(!VEH.jump&&speed>12&&VEH.nextJump===0){
    const ramp=ROAD_RAMPS.find(r=>Math.cos(VEH.yaw-r.yaw)>.65
      &&sweptDistanceSquared(old.x,old.z,nextX,nextZ,r.pos.x,r.pos.z)<2.4**2);
    if(ramp||floorBefore-floorNext>.28){
      VEH.jump=newJump(ramp?Math.min(12,6+speed*.12):Math.min(8,3+speed*.09));
      VEH.nextJump=1.2;
    }
  }
  const {pos:pp,blocked}=traceRoadMove(old,nextX,nextZ,D.r);
  if(blocked){
    VEH.sp=0;
    if(speed>8)crashRoadVehicle(v,speed,old);
  }
  m.position.x=pp.x;m.position.z=pp.z;
  const radius=Math.hypot(pp.x,pp.z);
  if(radius>W.WORLD_RADIUS-18){
    const scale=(W.WORLD_RADIUS-18)/radius;
    m.position.x*=scale;m.position.z*=scale;VEH.sp=0;
  }
  const h=W.H(m.position.x,m.position.z),ahead=W.H(m.position.x+dx*1.5,m.position.z+dz*1.5);
  const grade=-Math.atan2(ahead-h,1.5)*.8;
  if(VEH.jump){
    const jump=VEH.jump;
    m.position.y+=flyStep(jump,dt,iy,ix,iy<-.3);
    m.rotation.set(jump.pitch,VEH.yaw+jump.yaw,jump.roll,'YXZ');
    if(m.position.y<=h&&jump.vy<0){
      const severity=landingSeverity(jump);
      if(severity>5){crashRoadVehicle(v,severity,m.position);VEH.sp*=.57;}
      else if(Math.abs(jump.pitch)>5.2||Math.abs(jump.roll)>5.2){toast('🏁 Saubere Landung!');addXP(12);}
      m.position.y=h;VEH.jump=null;
    }
  }else{
    m.position.y=THREE.MathUtils.lerp(m.position.y,h,Math.min(1,dt*12));
    m.rotation.set(grade,VEH.yaw,0,'YXZ');
  }
  if(pedestrianHit(old,m.position,speed)){VEH.sp=0;crashRoadVehicle(v,Math.max(4,speed*.45),old);}
  const other=VEH.list.find(w=>w!==v&&w.m.visible&&Math.abs(w.m.position.y-m.position.y)<1.25
    &&sweptDistanceSquared(old.x,old.z,m.position.x,m.position.z,w.m.position.x,w.m.position.z)<(D.r+VEHT[w.k].r)**2);
  if(other&&speed>6){VEH.sp*=.18;crashRoadVehicle(v,speed,old);}
  P.pos.copy(m.position);player.position.copy(P.pos);
  updateEngineAudio(VEH.sp,iy,tuning);
  const dash=$('#vehDash');
  if(dash)dash.textContent=Math.round(Math.abs(VEH.sp)*3.6)+' km/h · '+roadHP(v)+' %'+(v.flatTire?' · Reifen platt':VEH.jump?' · Sprung':'');
  if (v.k === 'toef' || v.k === 'renn' || v.k === 'bully') { if (Math.abs(VEH.sp) > 3 && Math.random() < dt * 20) FX.emit(m.position.clone().add(new THREE.Vector3(-Math.sin(VEH.yaw) * 1.5, .3, -Math.cos(VEH.yaw) * 1.5)), 3, { speed: 2, life: .6, size: .3, color: 0xffffff, grav: 3 }); if (v.k === 'bully' && Math.random() < dt * 4) trackAt(m.position.x, m.position.z, VEH.yaw, 0); }
  if (VEH.sirenT > 0) { VEH.sirenT -= dt; if (((VEH.sirenT * 2.5) | 0) !== (((VEH.sirenT + dt) * 2.5) | 0)) tone((VEH.sirenT * 2.5 | 0) % 2 ? 880 : 660, .35, 'square', .02); if (v.k === 'polizei') for (const a of [GANG.boss, ...GANG.men]) if (a && !a.caught && a.m.position.distanceTo(m.position) < 4 && S.cop) { a.hp = 0; gangHit(a); } }
  if (VEH.spray > 0) { VEH.spray -= dt; const dir = new THREE.Vector3(Math.sin(VEH.yaw), .25, Math.cos(VEH.yaw)); FX.emit(m.position.clone().add(new THREE.Vector3(0, 2.8, 0)).addScaledVector(dir, 1.5), 8, { speed: 12, life: .8, size: .3, color: 0x9ad8ff, grav: 8, dir }); if (Math.random() < dt * 8) sfx('splash');
    for (const f of MAYOR.fires) if (f.pos.distanceTo(m.position) < 14) { f.t -= dt * 4; if (f.t <= 0 && !f.saved) { f.saved = 1; f.home = false; addCandy(40); addXP(30); toast('🚒 Feuer gelöscht! +40 🍬', 2500); } } if (JOB.on && JOB.on.id === 'feuer' && JOB.on.pts[0] && Math.hypot(JOB.on.pts[0].x - m.position.x, JOB.on.pts[0].z - m.position.z) < 14) { JOB.on.need = Math.max(0, (JOB.on.need || 0) - dt * 6); if (JOB.on.need <= 0) jobAct(JOB.on.pts[0]); } } }
// ================= Katastrophen: Stromausfall, Schneesturm, Lawine =================
const KAT = { t: 360, on: null };
function updateKat(dt) { if (P.scene !== village) return; if (!KAT.on) { KAT.t -= dt; if (KAT.t <= 0) { KAT.t = window.__katS || 420; const r = Math.random(); if (r < .35 && isNight()) startBlackout(); else if (r < .7) startStorm(); else if (onPass()) startAvalanche(); } return; }
  const K0 = KAT.on; K0.t -= dt;
  if (K0.k === 'sturm') { for (let i = 0; i < 6; i++) FX.emit(P.pos.clone().add(new THREE.Vector3((Math.random() - .5) * 30, 6 + Math.random() * 6, (Math.random() - .5) * 30)), 1, { speed: 8, life: 1.2, size: .18, color: 0xffffff, grav: 2, dir: new THREE.Vector3(1, -.3, .3) }); village.fog.far = Math.max(40, village.fog.far - dt * 60);  }
  if (K0.k === 'lawine') { for (const b of K0.balls) { b.position.addScaledVector(K0.dir, dt * 16); b.rotation.x += dt * 4; b.position.y = W.H(b.position.x, b.position.z) + b.scale.x * .6; if (!K0.hit && b.position.distanceTo(P.pos) < b.scale.x + .6) { K0.hit = 1; buried(); } } if (Math.random() < dt * 1.5) noiseBurst(.4, 200, .08); CRASH.shake = Math.max(CRASH.shake || 0, .15); }
  if (K0.t <= 0) endKat(); }
function onPass() { for (const d of W.DORFER) { const al = P.pos.x * Math.cos(d.a) + P.pos.z * Math.sin(d.a), sd = Math.abs(-P.pos.x * Math.sin(d.a) + P.pos.z * Math.cos(d.a)); if (al > 170 && al < d.r - d.R && sd < 14) return d; } return null; }
function startBlackout() { const ls = []; village.traverse(o => { if (o.isPointLight || (o.isMesh && o.material && o.material.emissiveIntensity > .5)) ls.push([o, o.isPointLight ? o.intensity : o.material.emissiveIntensity]); }); for (const [o] of ls) { if (o.isPointLight) o.intensity *= .05; else { o.material = o.material.clone(); o.material.emissiveIntensity = .05; } } KAT.on = { k: 'strom', t: 120, ls }; newsBanner('⚡ STROMAUSFALL im ganzen Dorf! Alles dunkel … die Räuber freut das.', 12); CR.heistT = Math.min(CR.heistT, 15); }
function startStorm() { KAT.on = { k: 'sturm', t: 90, far: village.fog.far }; newsBanner('🌨️ SCHNEESTURM! Man sieht kaum etwas. Geh lieber nach drinnen!', 10); }
function startAvalanche() { const d = onPass(); if (!d) return; const dir = new THREE.Vector3(-Math.sin(d.a), 0, Math.cos(d.a)), side = Math.random() < .5 ? 1 : -1; dir.multiplyScalar(side); const balls = []; for (let i = 0; i < 10; i++) { const b = new THREE.Mesh(new THREE.DodecahedronGeometry(1, 1), new THREE.MeshStandardMaterial({ color: 0xf6f9ff, roughness: 1 })); const s = 1.2 + Math.random() * 1.8; b.scale.setScalar(s); b.position.copy(P.pos).addScaledVector(dir, -40 - Math.random() * 10).add(new THREE.Vector3(Math.cos(d.a) * (i - 5) * 3, 0, Math.sin(d.a) * (i - 5) * 3)); village.add(b); balls.push(b); } KAT.on = { k: 'lawine', t: 6, balls, dir }; newsBanner('🏔️ LAWINE! Renn zur Seite!', 6); haptic([200, 100, 200]); }
function buried() { P.mode = 'ui'; let n = 0; const ov = document.createElement('div'); ov.style.cssText = 'position:fixed;inset:0;z-index:60;background:#f4f8ff;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:16px;font:700 1.2rem system-ui;color:#2a3a5a;text-align:center'; ov.innerHTML = '<div style="font-size:3rem">❄️</div><div>Du bist unter der Lawine verschüttet!<br>Grab dich frei!</div><button class="btn" id="digB" style="font-size:1.3rem">⛏️ Graben (0/15)</button>'; document.body.appendChild(ov); $('#digB').onclick = () => { n++; sfx('step'); $('#digB').textContent = '⛏️ Graben (' + n + '/15)'; if (n >= 15) { ov.remove(); P.mode = 'walk'; S.energy = Math.max(0, S.energy - 25); needs(); toast('😮‍💨 Geschafft! Du hast dich freigegraben. Energie -25', 3000); addXP(20); } }; }
function endKat() { const K0 = KAT.on; KAT.on = null; if (K0.k === 'strom') { for (const [o, v] of K0.ls) { if (o.isPointLight) o.intensity = v; else o.material.emissiveIntensity = v; } toast('💡 Der Strom ist wieder da!', 2500); } if (K0.k === 'sturm') { village.fog.far = K0.far; toast('☀️ Der Sturm ist vorbei.', 2500); } if (K0.k === 'lawine') for (const b of K0.balls) village.remove(b); }
// ================= Tutorial, Erfolge, Bommel-TV, Geheimclub, Castingshow =================
function tutorial() { if (S.tut) return; const steps = ['👋 Willkommen im Wichteldorf! Du hast noch nichts: kein Geld und kein Haus.', '🏚️ Bei <b>Hammer & Söhne</b> (Süden, Neustadt) bekommst du eine Schrottbude gratis.', '💼 Geld verdienst du bei der <b>Jobbörse</b> beim Rathaus oder mit Aufgaben.', '🎩 Pass auf Bürgermeister <b>Bommel</b> auf. Er will dein Geld, und er hat Freunde bei den Räubern …', '🗺️ Der alte <b>Schatzsucher Gottfried</b> (ganz im Osten) kennt ein 1000 Jahre altes Geheimnis. Viel Spass!']; let i = 0;
  const p = panel(`<h2>🧭 Los geht's!</h2><p class="say" id="tutT">${steps[0]}</p><button class="btn" id="tutN">Weiter ▶</button><button class="btn ghost" data-close>Überspringen</button>`); p.querySelector('#tutN').onclick = () => { i++; if (i >= steps.length) { closePanel(); S.tut = 1; save(); return; } $('#tutT').innerHTML = steps[i]; if (i === steps.length - 1) $('#tutN').textContent = 'Los! ✨'; }; S.tut = 1; save(); }
const ACH = [['geld1', '💰 Erste 100 Zuckerstangen', () => S.candy >= 100], ['geld2', '🤑 Reicher Wichtel (5000 🍬)', () => wealth() >= 5000], ['haus', '🏠 Eigenes Haus', () => S.house && !['none', 'ruine'].includes(S.house)], ['villa', '🏰 Villenbesitzer', () => S.house === 'villa'], ['raub', '🦹 Erster Raub', () => (S.crimes || 0) >= 1], ['knast', '🔒 Ausbrecherkönig', () => (S.escapes || 0) >= 1], ['raeuber', '👮 3 Räuber geschnappt', () => (S.caught || 0) >= 3], ['schatz', '👑 Der Nordstern-Schatz', () => S.treasure], ['zeichen', '✨ 3 Schatz-Zeichen', () => (S.tclues || []).length >= 3], ['tier', '🐾 Tierfreund', () => (S.pets || []).length >= 1], ['doerfer', '🗺️ Weltenbummler (3 Dörfer)', () => (S.visited || []).length >= 3], ['immo', '🏡 Immobilien-König (3 Häuser)', () => (S.estates || []).length >= 3], ['jobs', '💼 Fleissig (10 Jobs)', () => (S.jobsDone || 0) >= 10], ['kraft', '⚡ Superkraft', () => S.pw && Object.keys(S.pw).length >= 1], ['bommel', '✊ Bommel gestürzt', () => S.mayorDown], ['club', '🕵️ Geheimclub-Mitglied', () => S.club], ['star', '🎤 Superstar', () => S.casting]];
let achT = 3; function updateAch(dt) { achT -= dt; if (achT > 0) return; achT = 3; if (!S.tut && S.house === 'none' && P.mode === 'walk' && !SCN.on) { tutorial(); return; } S.ach = S.ach || []; for (const [id, n, f] of ACH) if (!S.ach.includes(id)) { let ok = false; try { ok = f(); } catch (e) { } if (ok) { S.ach.push(id); sfx('rank'); toast('🏆 Erfolg: ' + n + ' (' + S.ach.length + '/' + ACH.length + ')', 3500); addXP(25); save(); } } }
function achPanel() { S.ach = S.ach || []; panel(`<h2>🏆 Erfolge ${S.ach.length}/${ACH.length}</h2><p>${ACH.map(a => (S.ach.includes(a[0]) ? '✅ ' : '⬜ ') + a[1]).join('<br>')}</p><button class="btn" data-close>Zu</button>`); }
// Bommel-TV: Riesenbildschirm am Dorfplatz
const TV = { cv: null }; function buildTV() { const cv = document.createElement('canvas'); cv.width = 512; cv.height = 256; const tx = new THREE.CanvasTexture(cv); tx.colorSpace = THREE.SRGBColorSpace; const scr = new THREE.Mesh(new THREE.PlaneGeometry(8, 4), new THREE.MeshBasicMaterial({ map: tx })); const x = -12, z = 14; scr.position.set(x, W.H(x, z) + 5, z); scr.lookAt(0, scr.position.y, 0); village.add(scr); const fr = new THREE.Mesh(new THREE.BoxGeometry(8.4, 4.4, .3), new THREE.MeshStandardMaterial({ color: 0x1a1a1a })); fr.position.copy(scr.position); fr.quaternion.copy(scr.quaternion); fr.translateZ(-.2); village.add(fr); const post = new THREE.Mesh(new THREE.BoxGeometry(.4, 3, .4), fr.material); post.position.set(x, W.H(x, z) + 1.5, z); village.add(post); circles.push({ x, z, r: .5 }); Object.assign(TV, { cv, g: cv.getContext('2d'), tx, i: 0, t: 0 }); }
function updateTV(dt) { if (!TV.cv || P.scene !== village || P.pos.length() > 70) return; TV.t -= dt; if (TV.t > 0) return; TV.t = .25; const g = TV.g, h = headlines(); g.fillStyle = S.mayorDown ? '#1a5a2a' : '#5a0a1a'; g.fillRect(0, 0, 512, 256); g.fillStyle = '#ffd24a'; g.font = 'bold 34px system-ui'; g.textAlign = 'center'; g.fillText(S.mayorDown ? '📺 WICHTEL-TV' : '📺 BOMMEL-TV', 256, 50); g.fillStyle = '#fff'; g.font = 'bold 24px system-ui'; const line = h[Math.floor(T / 6) % h.length]; const words = line.split(' '); let row = '', y = 110; for (const w of words) { if (g.measureText(row + w).width > 470) { g.fillText(row, 256, y); row = ''; y += 32; } row += w + ' '; } g.fillText(row, 256, y); g.fillStyle = '#ffd24a'; g.fillRect(0, 226, 512, 30); g.fillStyle = '#000'; g.font = '18px system-ui'; const tick = ((S.news || []).slice(-1)[0] || [0, 'Heute: Schnee, Schnee und noch mehr Schnee'])[1]; g.textAlign = 'left'; g.fillText(tick, 512 - ((T * 60) % (512 + g.measureText(tick).width)), 248); TV.tx.needsUpdate = true; }
// Geheimclub im alten Keller (Passwort von Bettler Fridolin)
const CLUB_MISS = [['c1', 'Schnapp 3 Räuber', () => (S.caught || 0) >= 3, 150], ['c2', 'Finde 3 Schatz-Zeichen', () => (S.tclues || []).length >= 3, 200], ['c3', 'Brich einmal aus dem Gefängnis aus', () => (S.escapes || 0) >= 1, 120], ['c4', 'Ruf bei Bommels Show «Buuuh!»', () => (S.boos || 0) >= 1, 60], ['c5', 'Hol Bommels Geheimbuch', () => S.ev2, 300]];
function clubNear() { if (P.scene !== village) return null; const cx = -38, cz = -24; if (Math.hypot(P.pos.x - cx, P.pos.z - cz) < 2.2) return { t: 'hspot', s: { fn: clubDoor }, label: '🚪 Eine alte Kellertür …' }; return null; }
function clubDoor() { if (!S.club) { const pw = prompt('🕵️ Eine Stimme flüstert: «Passwort?»'); if (!pw) return; if (pw.trim().toLowerCase() !== 'nordstern') { toast('🚪 «Falsch! Verschwinde!» (Vielleicht weiss ein Bettler das Passwort …)', 3500); return; } S.club = 1; sfx('rank'); save(); }
  S.clubDone = S.clubDone || []; const p = panel(`<h2>🕵️ Der Geheimclub</h2><p class="say">«Willkommen, Agent ${S.name || ''}! Wir kämpfen heimlich gegen Bommel. Hier sind deine Aufträge:»</p><div class="shop">${CLUB_MISS.map(m => { const d = S.clubDone.includes(m[0]), ok = !d && m[2](); return `<button class="buy ${d ? 'on' : ''}" data-m="${m[0]}" ${ok ? '' : 'disabled'}>${d ? '✅' : ok ? '🎁' : '⬜'} ${m[1]} · ${m[3]} 🍬</button>`; }).join('')}</div><button class="btn ghost" data-close>Zu</button>`);
  p.addEventListener('click', e => { const b = e.target.closest('[data-m]'); if (!b || b.disabled) return; const m = CLUB_MISS.find(x => x[0] === b.dataset.m); S.clubDone.push(m[0]); addCandy(m[3]); sfx('rank'); toast('🕵️ Auftrag erledigt! +' + m[3] + ' 🍬', 2500); save(); clubDoor(); }); }
// Castingshow «Wichtel sucht den Superstar» in Lichterhof
function castingNear() { if (P.scene !== village) return null; const d = W.DORFER[2]; if (Math.hypot(P.pos.x - d.x - 6, P.pos.z - d.z) < 2.6) return { t: 'hspot', s: { fn: casting }, label: '🎤 Bei «Wichtel sucht den Superstar» mitmachen' }; return null; }
function casting() { let hits = 0, round = 0; const p = panel(`<h2>🎤 Wichtel sucht den Superstar</h2><p>Tippe genau dann, wenn der Ball in der Mitte ist! 8 Töne.</p><div style="position:relative;height:40px;background:#ffffff18;border-radius:20px;margin:14px 0"><div style="position:absolute;left:46%;width:8%;top:0;bottom:0;background:#ffd24a55;border-radius:6px"></div><div id="csB" style="position:absolute;top:6px;width:28px;height:28px;border-radius:50%;background:#ff4a8a"></div></div><button class="btn" id="csT" style="font-size:1.3rem">🎵 Singen!</button><p id="csR"></p>`); let x = 0, dir = 1; const iv = setInterval(() => { x += dir * 2.2; if (x > 100 || x < 0) dir *= -1; const b = $('#csB'); if (!b) { clearInterval(iv); return; } b.style.left = 'calc(' + Math.max(0, Math.min(100, x)) + '% - 14px)'; }, 16);
  p.querySelector('#csT').onclick = () => { round++; const good = Math.abs(x - 50) < 6; if (good) hits++; tone(good ? 523 + hits * 60 : 180, .25, good ? 'triangle' : 'sawtooth', .06); $('#csR').textContent = (good ? '⭐ Super!' : '😬 Schief!') + ' ' + hits + '/' + round; if (round >= 8) { clearInterval(iv); const win = hits >= 6; if (win) { S.casting = 1; addCandy(200); fireworks(); } p.innerHTML = `<h2>🎤 Die Jury</h2><p class="say">${win ? '«WOW! Das war der Hammer! Du bist der neue Superstar!» +200 🍬' : hits >= 4 ? '«Gar nicht schlecht! Aber Bommel hat der Jury Geld gegeben, er gewinnt. Wie immer.»' : '«Hmm … übe noch ein bisschen!»'}</p><button class="btn" data-close>OK</button>`; save(); } }; }

buildVehicles(); buildTV();

// ================= Seilbahn zum Gipfel =================
const GONDEL = { a: new THREE.Vector3(70, 0, 20), b: new THREE.Vector3(205, 0, 38), cab: null, ride: null };
function buildGondel() { const G = GONDEL, M = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: .5, ...o }); const ya = W.H(G.a.x, G.a.z), yb = W.H(G.b.x, G.b.z);
  G.A = new THREE.Vector3(G.a.x, ya + 9, G.a.z); G.B = new THREE.Vector3(G.b.x, yb + 9, G.b.z); clearTreesAround(G.a, 6); clearTreesAround(G.b, 6);
  for (const [p, y] of [[G.a, ya], [G.b, yb]]) { const st = new THREE.Mesh(new THREE.BoxGeometry(6, 9, 5), M(0x8a5a34, { map: MD.T.wood })); st.position.set(p.x, y + 4.5, p.z); village.add(st); const rf = new THREE.Mesh(new THREE.ConeGeometry(4.8, 2.4, 4), M(0x3a3a3a)); rf.rotation.y = Math.PI / 4; rf.position.set(p.x, y + 10.2, p.z); village.add(rf); colliders.push({ x: p.x, z: p.z, hw: 3, hd: 2.5, ry: 0, top: y + 9 }); }
  const len = G.A.distanceTo(G.B), mid = G.A.clone().lerp(G.B, .5); const cable = new THREE.Mesh(new THREE.CylinderGeometry(.06, .06, len, 6), M(0x222222)); cable.position.copy(mid); cable.lookAt(G.B); cable.rotateX(Math.PI / 2); village.add(cable);
  for (let i = 1; i < 4; i++) { const p = G.A.clone().lerp(G.B, i / 4); const h = p.y - W.H(p.x, p.z); const pole = new THREE.Mesh(new THREE.CylinderGeometry(.3, .4, h, 8), M(0x9aa0a8, { metalness: .7 })); pole.position.set(p.x, W.H(p.x, p.z) + h / 2, p.z); village.add(pole); circles.push({ x: p.x, z: p.z, r: .5 }); }
  const cab = new THREE.Group(); const box = new THREE.Mesh(MD.roundBox(2.4, 2, 2.4, .25), M(0xc4161c, { metalness: .3 })); box.position.y = -2.4; cab.add(box); const win = new THREE.Mesh(new THREE.BoxGeometry(2.45, .8, 2.45), M(0x223344, { roughness: .1, metalness: .7 })); win.position.y = -2.1; cab.add(win); const arm = new THREE.Mesh(new THREE.CylinderGeometry(.06, .06, 1.4), M(0x222222)); arm.position.y = -.7; cab.add(arm); cab.position.copy(G.A); village.add(cab); G.cab = cab; }
function gondelNear() { if (P.scene !== village || GONDEL.ride) return null; for (const [p, to] of [[GONDEL.a, 1], [GONDEL.b, 0]]) if (Math.hypot(P.pos.x - p.x, P.pos.z - p.z - 3.6) < 2.5 || Math.hypot(P.pos.x - p.x, P.pos.z - p.z + 3.6) < 2.5) return { t: 'hspot', s: { fn: () => gondelRide(to) }, label: '🚡 Mit der Seilbahn fahren (3 🍬)' }; return null; }
function gondelRide(to) { if (S.candy < 3) { toast('Die Seilbahn kostet 3 🍬.'); return; } addCandy(-3); GONDEL.ride = { u: 0, to }; P.mode = 'ui'; player.visible = false; toast('🚡 Abfahrt! Geniess die Aussicht …', 2500); sfx('bell'); }
function updateGondel(dt) { const G = GONDEL; if (!G.cab) return; const R = G.ride; if (!R) { G.cab.position.lerp(G.A, .02); return; } R.u = Math.min(1, R.u + dt / 22); const k = R.to ? R.u : 1 - R.u; const p = G.A.clone().lerp(G.B, k); p.y -= Math.sin(k * Math.PI) * 6; G.cab.position.copy(p); G.cab.rotation.z = Math.sin(T * 1.3) * .04; P.pos.set(p.x, p.y - 3.4, p.z); player.position.copy(P.pos); CAM.yaw += dt * .15;
  if (R.u >= 1) { const e = R.to ? G.b : G.a; P.pos.set(e.x + 3, W.H(e.x + 3, e.z + 5), e.z + 5); player.visible = true; P.mode = 'walk'; G.ride = null; toast(R.to ? '🏔️ Willkommen auf dem Gipfel!' : '🏘️ Zurück im Tal.', 2500); S.gondel = (S.gondel || 0) + 1; save(); } }
// ================= Feuerwerk selber zünden =================
const FW = { list: [] };
function fwShop() { const p = panel(`<h2>🎆 Feuerwerk</h2><p class="say">«Raketen, Vulkane und Riesenböller! Gezündet wird mit der 🎆-Taste.»</p><div class="shop"><button class="buy" data-f="rakete">🚀 Rakete · 5 🍬</button><button class="buy" data-f="vulkan">🌋 Funkenvulkan · 8 🍬</button><button class="buy" data-f="riesen">💥 Riesenrakete · 20 🍬</button></div><p>Im Rucksack: 🚀 ${(S.fw || {}).rakete || 0} · 🌋 ${(S.fw || {}).vulkan || 0} · 💥 ${(S.fw || {}).riesen || 0}</p><button class="btn ghost" data-close>Zu</button>`);
  p.addEventListener('click', e => { const b = e.target.closest('[data-f]'); if (!b) return; const k = b.dataset.f, pr = { rakete: 5, vulkan: 8, riesen: 20 }[k]; if (S.candy < pr) { toast('Zu wenig Zuckerstangen.'); return; } addCandy(-pr); S.fw = S.fw || {}; S.fw[k] = (S.fw[k] || 0) + 1; sfx('coin'); save(); fwShop(); fwBtn(); }); }
function fwBtn() { quickBtn(); return; const n = Object.values(S.fw || {}).reduce((a, b) => a + b, 0); let b = $('#fwBtn'); if (!n) { if (b) b.remove(); return; } if (b) return; b = document.createElement('button'); b.id = 'fwBtn'; b.className = 'card icon'; b.textContent = '🎆'; b.style.cssText = 'position:fixed;right:14px;bottom:270px;z-index:25;width:52px;height:52px;border-radius:50%;font-size:1.5rem'; document.body.appendChild(b); b.onclick = fwLaunch; }
function fwLaunch() { if (P.scene !== village) { toast('Feuerwerk nur draussen!'); return; } const k = ['riesen', 'rakete', 'vulkan'].find(x => (S.fw || {})[x] > 0); if (!k) return; S.fw[k]--; save(); fwBtn(); const p0 = P.pos.clone().add(new THREE.Vector3(Math.sin(player.rotation.y) * 2, 0, Math.cos(player.rotation.y) * 2)); p0.y = W.H(p0.x, p0.z);
  if (k === 'vulkan') { FW.list.push({ k, p: p0, t: 6 }); sfx('jump'); return; } const m = new THREE.Mesh(new THREE.CylinderGeometry(.08, .08, .6, 6), new THREE.MeshStandardMaterial({ color: 0xc4161c })); m.position.copy(p0).setY(p0.y + .3); village.add(m); FW.list.push({ k, m, v: k === 'riesen' ? 32 : 22, t: k === 'riesen' ? 1.6 : 1.1 }); tone(300, .6, 'sawtooth', .03); }
function updateFW(dt) { for (const f of FW.list) { f.t -= dt; if (f.k === 'vulkan') { FX.emit(f.p.clone().setY(f.p.y + .3), 6, { speed: 6, life: 1, size: .18, glow: 1, color: [0xffd24a, 0xff6a2a, 0xffffff][Math.floor(Math.random() * 3)], grav: 6 }); if (Math.random() < dt * 6) noiseBurst(.1, 1800, .03); continue; } f.m.position.y += f.v * dt; FX.emit(f.m.position.clone(), 2, { speed: .5, life: .4, size: .15, glow: 1, color: 0xffd27a, grav: 1 });
    if (f.t <= 0) { village.remove(f.m); const big = f.k === 'riesen'; const cols = [0xff4a4a, 0x4aff8a, 0x4ab8ff, 0xffd24a, 0xff4aff]; for (let i = 0; i < (big ? 4 : 1); i++) FX.emit(f.m.position.clone().add(new THREE.Vector3((Math.random() - .5) * 8 * i, (Math.random() - .5) * 4 * i, 0)), big ? 140 : 80, { speed: big ? 14 : 9, life: 1.6, size: big ? .5 : .35, glow: 1, color: cols[Math.floor(Math.random() * 5)], grav: 2 }); noiseBurst(big ? .9 : .5, big ? 200 : 500, big ? .5 : .25); if (big) CRASH.shake = .25; } }
  FW.list = FW.list.filter(f => f.t > 0); }
// ================= Fotomodus =================
function photoMode() { closePanel(); const hud = [...document.querySelectorAll('body > *:not(canvas):not(#photoBar)')].filter(e => e.style.display !== 'none' && getComputedStyle(e).position === 'fixed' || e.id === 'hud'); hud.forEach(e => { e.dataset.ph = e.style.visibility; e.style.visibility = 'hidden'; }); const bar = document.createElement('div'); bar.id = 'photoBar'; bar.style.cssText = 'position:fixed;bottom:16px;left:50%;transform:translateX(-50%);z-index:70;display:flex;gap:10px'; bar.innerHTML = '<button class="btn" id="phSnap">📸 Foto speichern</button><button class="btn ghost" id="phOut">✖️ Zurück</button>'; document.body.appendChild(bar);
  $('#phSnap').onclick = () => { renderer.render(P.scene === village ? village : P.scene, camera); LIVING.addPhoto(renderer.domElement); const url = renderer.domElement.toDataURL('image/jpeg', .92); const a = document.createElement('a'); a.href = url; a.download = 'wichtel-foto.jpg'; a.click(); sfx('coin'); };
  $('#phOut').onclick = () => { bar.remove(); hud.forEach(e => e.style.visibility = e.dataset.ph || ''); }; }

buildGondel(); setTimeout(fwBtn, 800);

// ================= Übersicht: ein Menü-Knopf statt vieler =================
function quickBtn() { if ($('#quickBtn')) return; const b = document.createElement('button'); b.id = 'quickBtn'; b.className = 'card icon'; b.textContent = '⭐'; b.setAttribute('aria-label', 'Mehr'); b.style.cssText = 'position:fixed;right:14px;bottom:150px;z-index:25;width:54px;height:54px;border-radius:50%;font-size:1.5rem'; document.body.appendChild(b); b.onclick = quickMenu; }
function directGuideTravel(pos, arrived) {
  if(P.mode==='inside'&&IN){exitBuilding(()=>directGuideTravel(pos,arrived));return;}
  if(P.mode==='veh'&&VEH.cur)exitVeh();
  if(P.scene!==village||P.mode!=='walk')return toast('Lande oder steig zuerst aus.');
  expansionTeleport(pos,0);
  arrived?.();
}
function quickMenu() {
  if(P.mode==='ui')return;
  const groups=[
    ['Reisen',[['map','🗺️ Weltkarte',toggleMap],['frontier','🧭 Neue Regionen',FRONTIER.atlas],['city','🏙️ Nordlicht und Kupferholm',CITY.explorer],['alpine','🏔️ Silbergrat und Winterdörfer',ALPINE.atlas],['wandern','🏔️ Draussen unterwegs',OUTDOORS.overview]]],
    ['Schätze und Abenteuer',[['schatz','📜 Schatzbuch',GUIDE.quests],['wealth','💰 Weg zur Million',FRONTIER.moneyGuide],['ideen','🧭 Was kann ich machen?',ideasPanel],['ach','🏆 Erfolge',achPanel],...(!S.mayorDown?[['bommel','⚔️ Direkt zum Bommel-Endkampf',bommelShortcutPanel]]:[])]],
    ['Fahrzeuge',[['garage','🚘 Meine Fahrzeuge',garageCatalog],['roadside','🔧 Pannendienst',roadsidePanel]]],
    ['Bauen und Familie',[
      ...(S.mayorDown?[['mayor','👑 Bürgermeisterbüro',mayorEstatePanel]]:[]),
      ...(S.mayorDown?[['works','🚉 Verkehrsprojekte',CITY.cityWorks]]:[]),['leben','🏡 Wichtelleben',LIVING.overview],['family','🏡 Familie',familyPanel],...(S.pet?[['pet','🐾 Haustier-Fähigkeit',petSkill]]:[])
    ]],
    ['Einstellungen und Extras',[
      ['einst','⚙️ Einstellungen',lifeSettings],['st','💾 Spielstände',saveProfilesPanel],['zeit','⏩ Zeit vorspulen',timePanel],['save','💾 Spielstand sichern',exportSave],['restart','🔄 Neues Spiel beginnen',()=>saveChangePanel(false)],['voices','🗣️ Stimmen '+(S.voices?'ausschalten':'einschalten'),toggleVoices],
      ...(S.phone?[['phone','📱 Handy',phoneOpen]]:[]),
      ...(S.pw&&POWERS.some(w=>w[4]&&S.pw[w[0]])?[['pow','⚡ Superkräfte',powMenu]]:[]),
      ...(Object.values(S.fw||{}).some(n=>n>0)?[['fw','🎆 Feuerwerk zünden',fwLaunch]]:[])
    ]]
  ];
  const shortcuts=[['next','🧭 Wo geht’s weiter?',GUIDE.quests],['places','🔎 Orte finden',GUIDE.directory],['park','🎡 Freizeitpark',GUIDE.parkPanel]];
  const cards=rows=>rows.map(([id,label])=>`<button class="buy" data-q="${id}">${label}</button>`).join('');
  const recents=(S.guideRecent||[]).map(id=>guidePlaces().find(p=>p.id===id)).filter(Boolean);
  const p=panel(`<h2>⭐ Menü</h2><div class="shop guide-shortcuts">${cards(shortcuts)}</div>${recents.length?`<p>Zuletzt angesehen</p><div class="shop">${recents.map(place=>`<button class="buy" data-recent="${place.id}">${place.name}</button>`).join('')}</div>`:''}${groups.map(([label,rows],i)=>`<details class="guide-section" ${i===0?'open':''}><summary>${label}</summary><div class="shop">${cards(rows)}</div></details>`).join('')}<button class="btn ghost" data-close>Zu</button>`,'wide');
  const handlers=new Map([...shortcuts,...groups.flatMap(([,rows])=>rows)].map(([id,,fn])=>[id,fn]));
  p.addEventListener('click',event=>{
    const id=event.target.closest('[data-q]')?.dataset.q, recent=event.target.closest('[data-recent]')?.dataset.recent;
    if(recent){closePanel();return GUIDE.openPlace(recent);}
    if(!handlers.has(id))return;
    closePanel();handlers.get(id)();
  });
}
function bommelShortcutPanel() {
  if (S.mayorDown) return;
  if (P.scene !== village || P.mode !== 'walk') {
    panel('<h2>⚔️ Bommel-Endkampf</h2><p>Geh zuerst zu Fuss nach draussen. Dann kannst du den Endkampf über das Menü starten.</p><button class="btn" data-close>Verstanden</button>');
    return;
  }
  const alreadyFighting = UP.on && UP.tower;
  const p = panel(`<h2>⚔️ Bommel-Endkampf</h2><p>${alreadyFighting ? 'Du kehrst aufs Dach zurück und setzt den Kampf fort.' : 'Spring direkt aufs Dach des Bommel-Towers. Die Beweissuche, das Anwerben von Verbündeten und die Wachen kannst du überspringen.'}</p><p>Wirf Schneebälle auf die Schildkristalle und weiche den roten Kreisen aus. Wenn du Bommel besiegst und festnimmst, wirst du Bürgermeister.</p><button class="btn" data-bommel-go>⚔️ Zum Endkampf</button><button class="btn ghost" data-close>Zurück</button>`);
  p.querySelector('[data-bommel-go]').onclick = () => {
    closePanel();
    if (!UP.tower) {
      for (const guard of UP.guards) {
        guard.caught = 1;
        guard.spd = 0;
      }
      UP.on = true;
      UP.tower = true;
      UP.shortcut = true;
    }
    openTower();
    ascendTower();
  };
}

function timePanel() { const p = panel(`<h2>⏩ Zeit vorspulen</h2><p>Jetzt ist es ${String(Math.floor(gameHour())).padStart(2, '0')}:${String(Math.floor(gameHour() % 1 * 60)).padStart(2, '0')} Uhr.</p><div class="shop">${[[7, '🌅 Morgen (7:00)'], [12, '☀️ Mittag (12:00)'], [17, '🌇 Abend (17:00)'], [22, '🌙 Nacht (22:00)'], [1, '🌌 Mitternacht (1:00)']].map(([h, n]) => `<button class="buy" data-h="${h}">${n}</button>`).join('')}</div><button class="btn ghost" data-close>Zu</button>`);
  p.addEventListener('click', e => { const b = e.target.closest('[data-h]'); if (!b) return; const h = +b.dataset.h; closePanel(); fade(() => { dayT = (((h - 6) % 24 + 24) % 24) / 24 + .001; S.dayT = dayT; }); toast('⏩ Die Zeit fliegt … jetzt ist es ' + h + ':00 Uhr.', 2500); save(); }); }
function exportSave() { const blob = new Blob([JSON.stringify(S)], { type: 'application/json' }); const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'wichtel3d-spielstand-' + today() + '.json'; a.click(); toast('💾 Spielstand als Datei gespeichert.', 2500); }
// ================= Was kann ich als Nächstes machen? =================
function ideas() { const L = [], add = (ok, t) => { if (ok) L.push(t); };
  add(!S.house || S.house === 'none', '🏚️ Hol dir bei Hammer & Söhne (Neustadt, Süden) die Schrottbude, sie ist gratis.'); add(S.house === 'ruine', '🔥 Dein Haus ist abgebrannt. Lass es bei Hammer & Söhne neu bauen.');
  add(S.candy < 50, '💼 Verdien Geld bei der Jobbörse neben dem Rathaus.'); add(!S.phone, '📱 Kauf im Nordstern Center (Elektronik) ein Wichtel-Handy.');
  add(!(S.pets || []).length, '🐾 In der Zoohandlung (Nordstern Center, 1. Stock) gibt es Haustiere.'); add(!S.tipGott, '🗺️ Besuch Schatzsucher Gottfried ganz im Osten. Er kennt ein 1000 Jahre altes Geheimnis.');
  const n = (S.tclues || []).length; add(S.tipGott && n < 7, '✨ Nächstes Schatz-Zeichen: ' + (n ? (S.notes || []).filter(x => /^Schatz-Zeichen/.test(x)).slice(-1)[0] || '' : 'Such bei der uralten Riesentanne im Nordosten.'));
  add(n >= 7 && !S.treasure, '👑 Du hast alle 7 Zeichen! Grab unter dem grossen Baum auf dem Dorfplatz.'); add((S.visited || []).length < 3, '🏔️ Fahr über die Pässe zu den anderen Dörfern: Tannenbach, Eisfels, Lichterhof.');
  add(!(S.pw && Object.keys(S.pw).length), '🧙 Zauberer Merlin im Eisschloss (Eisfels) verkauft Superkräfte.'); add(!S.cups || Object.keys(S.cups).length < 3, '🏆 Hol die Pokale bei den Dorf-Meisterschaften in Eisfels.');
  add(!S.mayorDown && mayorLv() < 5, '🎩 Bommel wird immer reicher (Stufe ' + mayorLv() + '/6). Sammle schon mal Beweise gegen ihn.'); add(!S.mayorDown && mayorLv() >= 5, '✊ Bommel gehört fast alles! Zeit für den Aufstand: Beweise und 6 Verbündete sammeln.');
  add(!S.ev1 && !S.mayorDown, '📜 Im Räuberversteck (verstecktes Tal im Westen) liegt ein geheimer Brief im Beutehaufen.'); add(!S.ev2 && !S.mayorDown, '📕 Nachts schlafen Bommels Securitys. Im Palast liegt sein Geheimbuch.');
  add(!S.club, '🕵️ Hinter der Bäckerei gibt es eine alte Kellertür. Das Passwort weiss ein Bettler.'); add(!(S.estates || []).length && S.candy > 400, '🏡 Kauf ein Ferienhaus in einem anderen Dorf, dann gibt es Schnellreise!');
  add(!S.gondel, '🚡 Fahr mit der Seilbahn im Osten auf den Gipfel.'); add(!S.cop && !S.gang, '👮 Werde beim Polizeichef Hilfspolizist, oder … bei Räuber Rolf Räuber.'); return L.slice(0, 8); }
function ideasPanel() { const L = ideas(); panel(`<h2>🧭 Was kann ich machen?</h2><p style="line-height:1.6">${L.length ? L.join('<br>') : 'Du hast fast alles geschafft! 🎉'}</p><button class="btn" data-close>Los!</button>`); }
// ================= Grosse Weltkarte =================
let MAPZ = 0;
const MAPPLACES = () => [...(S.mapPins||[]).map(p=>[glacierPoint(p.x,p.z),'📍 Meine Markierung: '+PIN_TYPES[p.kind]]), [NEU.mall, '🏬 Nordstern'], [NEU.bank, '🏦 Bank'], [NEU.polizei, '🚓 Polizei'], [NEU.juwelier, '💎 Juwelier'], [new THREE.Vector3(86, 0, 138), '👷 Baufirma'], [new THREE.Vector3(-36, 0, 162), '🎯 Waffen'], [PALACE, '🎩 Palast'], [SCHATZHAUS, '🗺️ Schatzsucher'], [GONDEL.a, '🚡 Seilbahn'], [GONDEL.b, '🏔️ Gipfel'], [JOB.board, '💼 Jobs'], [TREAS.oldTree, '🌲 Riesentanne'], ...W.DORFER.map(d => [new THREE.Vector3(d.x, 0, d.z), '🏘️ ' + d.n]), [SKIPASS.start, '⛷️ Skigebiet'], ...LIVING.map(), ...OUTDOORS.map(), ...FRONTIER.map(), ...CITY.map(), ...ALPINE.map(), ...LOST.map(), ...TRANSPORT.map(), ...COUNCIL.map(), ...GLACIER_LANDMARKS.map(site => [glacierPoint(site.x, site.z), site.name]), ...WINTER_PLOTS.map(p => [p.sign.position, S.winterPlots?.[p.id] ? '🏡' : '▫']), ...(S.hideKnown ? [[HIDEOUT, '🦹 Versteck']] : []), ...ESTATES.filter(e => (S.estates || []).includes(e.id)).map(e => [new THREE.Vector3(e.x, 0, e.z), '🏡 Dein Haus'])];
const MAP_FILTERS = [['towns', 'Dörfer und Rathaus'], ['travel', 'Verkehr und Freizeit'], ['services', 'Läden und Gebäude'], ['secrets', 'Schätze und Spuren']];
function mapFilters() {
  const prefs = S.mapFilters ||= {};
  const p = panel(`<h2>🗺️ Kartenfilter</h2><div class="shop">${MAP_FILTERS.map(([id, label]) => `<button class="buy" data-filter="${id}" aria-pressed="${prefs[id] !== false}">${label} · ${prefs[id] !== false ? 'anzeigen' : 'ausgeblendet'}</button>`).join('')}</div><button class="btn ghost" data-detail-dots>${S.mapDetailDots?'Kleine Kartenpunkte ausblenden':'Kleine Kartenpunkte anzeigen'}</button><button class="btn ghost" data-back>Zu den Einstellungen</button><button class="btn ghost" data-close>Schliessen</button>`);
  p.querySelector('[data-back]').onclick = lifeSettings;
  p.querySelector('[data-detail-dots]').onclick=()=>{S.mapDetailDots=!S.mapDetailDots;save();mapFilters();};
  p.addEventListener('click', e => {
    const id = e.target.closest('[data-filter]')?.dataset.filter;
    if (!MAP_FILTERS.some(([filter]) => filter === id)) return;
    prefs[id] = prefs[id] === false;
    save(); mapFilters();
  });
}
function mapPlaceVisible(name) {
  if (/Meine Markierung/.test(name)) return true;
  const group = /🏘️|Rathaus/.test(name) ? 'towns' :
    /Leuchtturm|Hafen|Flugplatz|Seilbahn|Sportplatz|Skigebiet|Bergwacht|Sesselbahn|Haltestelle|Brücke/.test(name) ? 'travel' :
    /Schatz|Labyrinth|Gletscher|Versteck|Frosttor|Kristallfeld|Riesentanne|Eisseen|Windbogen|Wachturm/.test(name) ? 'secrets' : 'services';
  return S.mapFilters?.[group] !== false;
}
function drawWorldMap() { const c = $('#mapc'), x = c.getContext('2d'), R = W.WORLD_RADIUS, s = c.width / (2 * R), tx = v => (v + R) * s; x.fillStyle = '#dfe8f2'; x.fillRect(0, 0, c.width, c.height);
  const g = x.createRadialGradient(tx(0), tx(0), 160 * s, tx(0), tx(0), (R - 20) * s); g.addColorStop(0, '#e9f1fb'); g.addColorStop(1, '#a8b4c4'); x.fillStyle = g; x.beginPath(); x.arc(tx(0), tx(0), (R - 15) * s, 0, 7); x.fill();
  x.strokeStyle = '#c8b89a'; x.lineWidth = 14 * s; for (const d of W.DORFER) { x.beginPath(); x.moveTo(tx(Math.cos(d.a) * 140), tx(Math.sin(d.a) * 140)); x.lineTo(tx(d.x), tx(d.z)); x.stroke(); x.fillStyle = '#eef4fb'; x.beginPath(); x.arc(tx(d.x), tx(d.z), d.R * s, 0, 7); x.fill(); }
  x.fillStyle = '#eef4fb'; x.beginPath(); x.arc(tx(0), tx(0), 150 * s, 0, 7); x.fill(); x.fillStyle = '#9ac0dc'; x.beginPath(); x.arc(tx(W.LAKE.x), tx(W.LAKE.z), W.LAKE.r * s, 0, 7); x.fill();
  x.fillStyle = '#c9cfd8'; for (const d of V.doors) if (Number.isFinite(d.x) && Number.isFinite(d.z) && Math.hypot(d.x, d.z) < 120) { x.fillRect(tx(d.x) - 2, tx(d.z) - 2, 5, 5); }
  x.strokeStyle = '#555'; x.lineWidth = 1.5; x.setLineDash([4, 4]); x.beginPath(); x.moveTo(tx(GONDEL.a.x), tx(GONDEL.a.z)); x.lineTo(tx(GONDEL.b.x), tx(GONDEL.b.z)); x.stroke(); x.setLineDash([]);
  const major=[
    [new THREE.Vector3(0,0,0),'Wichteldorf'],
    ...W.DORFER.map(d=>[new THREE.Vector3(d.x,0,d.z),d.n]),
    ...FRONTIER.map(),
    ...CITY.map().filter(([,name])=>name.includes('Hauptbahnhof')||name.includes('Kupferholm')).map(([pos,name])=>[pos,name.split(' · ')[0]]),
    ALPINE.map()[0]
  ];
  const park=COUNCIL.parkInfo();
  if(park.ready)major.unshift([park.pos,'🎡 Freizeitpark']);
  const marked=GUIDE.target()||pinTarget();
  if(marked)major.unshift([marked.pos,marked.txt]);
  if(S.mapDetailDots===true){
    x.fillStyle='#4d6b86';
    for(const [pos,name] of MAPPLACES()){
      if(!pos||!mapPlaceVisible(name))continue;
      x.beginPath();x.arc(tx(pos.x),tx(pos.z),2.3,0,Math.PI*2);x.fill();
    }
  }
  const boxes=[];
  x.font='bold 19px system-ui';x.textAlign='center';
  for(const [pos,name] of major){
    const px=tx(pos.x),py=tx(pos.z),width=Math.min(223,x.measureText(name).width+19);
    const mx=Math.max(width/2+5,Math.min(c.width-width/2-5,px));
    const row=[-16,28,-44,55].map(offset=>Math.max(24,Math.min(c.height-55,py+offset))).find(y=>boxes.every(b=>Math.abs(b.y-y)>27||Math.abs(b.x-mx)>(b.w+width)/2+4));
    const strong=marked?.pos===pos||name.includes('Freizeitpark');
    x.fillStyle=strong?'#b54c24':'#173f5c';x.beginPath();x.arc(px,py,strong?8:5,0,Math.PI*2);x.fill();
    if(row===undefined)continue;
    boxes.push({x:mx,y:row,w:width});
    x.fillStyle=strong?'#9a3517':'#143951';x.fillRect(mx-width/2,row-20,width,27);
    x.fillStyle='#fff';x.fillText(name,mx,row,width-10);
  }
  x.save(); x.translate(tx(P.pos.x), tx(P.pos.z)); x.rotate(-player.rotation.y + Math.PI); x.fillStyle = '#ff2a2a'; x.beginPath(); x.moveTo(0, -11); x.lineTo(7, 8); x.lineTo(-7, 8); x.closePath(); x.fill(); x.restore();
  x.fillStyle = '#1a2440cc'; x.fillRect(c.width - 190, c.height - 44, 180, 34); x.fillStyle = '#fff'; x.font = 'bold 14px system-ui'; x.fillText(pendingPin!==null?'📍 Ziel antippen':'🔍 Tippen: Dorf-Ansicht', c.width - 100, c.height - 22); }
// ================= Schönere Läden von aussen =================
function fancyShop(o, wall = 'woodCream', roof = 'roofDark') { const g = new THREE.Group(); const b = MD.makeBuilding({ w: o.w, d: o.d, h: o.h, wall, roof, door: 1, seed: (o.w * 7 + o.d) | 0, sign: o.sign }); g.add(b); const aw = new THREE.Mesh(new THREE.BoxGeometry(o.w * .7, .12, 1.4), new THREE.MeshStandardMaterial({ color: o.door || 0xc4161c, roughness: .7 })); aw.position.set(0, 2.9, o.d / 2 + .7); aw.rotation.x = .25; g.add(aw); for (const s of [-1, 1]) { const l = new THREE.Mesh(new THREE.SphereGeometry(.16, 10, 8), new THREE.MeshStandardMaterial({ color: 0xffd27a, emissive: 0xffb040, emissiveIntensity: 1.6 })); l.position.set(s * (o.w * .35 + .4), 2.4, o.d / 2 + .2); g.add(l); } g.traverse(m => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; } }); return g; }
// ================= Polizeiauto jagt dich =================
const PCAR = { m: null, yaw: 0, sp: 0 };
function updatePoliceCar(dt) { const need = CR.wanted >= 3 && P.scene === village && ['walk','veh'].includes(P.mode); if (need && !PCAR.m) { PCAR.m = policeCar(); const a = Math.random() * 6.28; PCAR.m.position.set(P.pos.x + Math.cos(a) * 55, 0, P.pos.z + Math.sin(a) * 55); village.add(PCAR.m); PCAR.sp = 0; toast('🚓 Ein Polizeiauto jagt dich!', 2500); }
  if (!need && PCAR.m) { village.remove(PCAR.m); PCAR.m = null; } if (!PCAR.m) return; const m = PCAR.m, hidden = GEAR.invisT > 0; const tgt = hidden ? m.position.clone().add(new THREE.Vector3(Math.sin(T * .5) * 20, 0, Math.cos(T * .5) * 20)) : P.pos; const want = Math.atan2(tgt.x - m.position.x, tgt.z - m.position.z); PCAR.yaw += Math.atan2(Math.sin(want - PCAR.yaw), Math.cos(want - PCAR.yaw)) * Math.min(1, dt * 2.2); PCAR.sp += ((P.mode==='veh'?28:12.5) - PCAR.sp) * Math.min(1, dt * .8);
  const p = m.position; p.x += Math.sin(PCAR.yaw) * PCAR.sp * dt; p.z += Math.cos(PCAR.yaw) * PCAR.sp * dt; const q = new THREE.Vector3(p.x, 0, p.z); collide(q, colliders, circles, 1.2); if (q.distanceTo(new THREE.Vector3(p.x, 0, p.z)) > .05) PCAR.sp *= .4; p.x = q.x; p.z = q.z; p.y = W.H(p.x, p.z); m.rotation.y = PCAR.yaw; const on = (T * 4 | 0) % 2; m.userData.lb[0].material.emissiveIntensity = on ? 3 : .3; m.userData.lb[1].material.emissiveIntensity = on ? .3 : 3;
  if (!hidden && P.mode === 'walk' && p.distanceTo(P.pos) < 2.2) { PCAR.sp = 0; arrest('Polizei im Auto'); }
  if(!hidden&&P.mode==='veh'&&VEH.cur&&!VEH.jump&&p.distanceTo(P.pos)<10){
    PCAR.warning=(PCAR.warning||0)+dt;
    if(PCAR.warning>1.6 && T>(PCAR.tireAt||0)){
      PCAR.tireAt=T+6;
      VEH.cur.flatTire=true;VEH.lastDamaged=VEH.cur;
      VEH.sp*=.65;
      FX.emit(VEH.cur.m.position.clone(),17,{speed:3,life:.55,size:.19,color:0xabb4c9,grav:4});
      toast('🚓 Ein Reifen ist platt. Ruf den Pannendienst oder steig aus.');
    }
    if(VEH.cur.flatTire&&Math.abs(VEH.sp)<3.8&&p.distanceTo(P.pos)<3.2){
      exitVeh();arrest('Verkehrspolizei');
    }
  }else PCAR.warning=0;
}
// Spannungs-Musik bei Verfolgungen
let chaseT = 0; function updateChaseMusic(dt) { return; chaseT -= dt; if (chaseT > 0) return; chaseT = .42; const n = [110, 110, 131, 98][(T / .42 | 0) % 4]; tone(n, .32, 'sawtooth', .018); if ((T / .42 | 0) % 2) tone(n * 2, .1, 'square', .008); }

setTimeout(quickBtn, 900);

// ================= Luxus-Immobilien bis 300'000 und Autohaus =================
const LUX = [
  { id: 'lux1', name: 'Mega-Villa im Wald', x: -95, z: -150, price: 25000, w: 16, d: 12, h: 4, floors: 2, wall: 'woodCream', roof: 'roofDark', pool: 1 },
  { id: 'lux2', name: 'Schloss am Berg', x: 190, z: -70, price: 80000, w: 18, d: 14, h: 5, floors: 3, wall: 'stone', roof: 'roofDark', towers: 1 },
  { id: 'lux3', name: 'Penthouse-Turm', x: 150, z: 150, price: 150000, w: 10, d: 10, h: 4, floors: 9, wall: 'woodBlue', roof: 'roofDark', glass: 1 },
  { id: 'lux4', name: 'Luxus-Palast mit Goldkuppel', x: -120, z: -190, price: 300000, w: 24, d: 16, h: 5, floors: 3, wall: 'woodCream', roof: 'roofDark', gold: 1, pool: 1, towers: 1 },
  ...[
    ['Aurora-Chalet',-205,-85,125000,'woodBlue','roofDark','chalet'],
    ['Spa-Residenz am Tannenhang',-185,-135,240000,'woodCream','roofGreen','spa'],
    ['Galerie-Villa',-145,-245,290000,'brick','roofDark','galerie'],
    ['Villa Silberblick',145,-183,340000,'woodCream','roofDark','villa'],
    ['Wintergarten-Anwesen',179,-155,195000,'woodGreen','roofGreen','gaertnerei'],
    ['Sonnenterrassen-Chalet',198,154,170000,'woodRed','roofRed','chalet'],
    ['Glasvilla beim Nordpass',122,-223,490000,'woodBlue','roofDark','villa'],
    ['Schloss Frostaue',-165,190,620000,'stone','roofRed','feiersaal']
  ].map(([name,x,z,price,wall,roof,layout],i)=>({id:'luxCustom'+i,name,x,z,price,wall,roof,layout,w:14+(i%4)*2,d:10+(i%3)*2,h:3.8+(i%3)*.45,floors:i===7?4:2,gold:i===7,glass:i===6,pool:i===1||i===3,towers:i===7})),
];
function addSlopeFoundation(group,x,z,level,yaw,width,depth,material) {
  const terrain=(lx,lz)=>{
    const v=new THREE.Vector3(lx,0,lz).applyAxisAngle(new THREE.Vector3(0,1,0),yaw);
    return W.H(x+v.x,z+v.z)-level;
  };
  const footing=(lx,lz)=>{
    const ground=terrain(lx,lz);
    if(ground<-.25) expansionBox(group,material,lx,ground/2-.08,lz,.88,-ground+.38,.88);
  };
  for(const lx of [-width*.43,0,width*.43])for(const lz of [-depth*.42,depth*.42])footing(lx,lz);
  expansionBox(group,material,0,-.16,0,width+.48,.36,depth+.48);
}
function buildLux() { for (const e of LUX) { const p = new THREE.Vector3(e.x, 0, e.z); clearTreesAround(p, Math.max(e.w, e.d) + 8); const g = new THREE.Group(), M = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: .4, ...o }), gold = M(0xe8b830, { metalness: .9, roughness: .2 });
    const b = MD.makeBuilding({ w: e.w, d: e.d, h: e.h, wall: e.wall, roof: e.roof, floors: e.floors, door: 1, seed: e.x | 0, sign: '' }); g.add(b); const top = .7 + e.h * e.floors;
    if (e.glass) { for (let f = 0; f < e.floors; f++) { const gl = new THREE.Mesh(new THREE.BoxGeometry(e.w + .1, e.h * .55, e.d + .1), M(0x6a9ac8, { roughness: .05, metalness: .7, emissive: 0x1a3a5a, emissiveIntensity: .4 })); gl.position.y = .7 + f * e.h + e.h * .5; g.add(gl); } const hp = new THREE.Mesh(new THREE.CylinderGeometry(3, 3, .2, 24), M(0x333333)); hp.position.y = top + 2.4; g.add(hp); }
    if (e.towers) for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { const t = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 1.8, top + 4, 16), M(0xe8e2d4)); t.position.set(sx * e.w / 2, (top + 4) / 2, sz * e.d / 2); g.add(t); const c = new THREE.Mesh(new THREE.ConeGeometry(2.2, 3.5, 16), e.gold ? gold : M(0x3a3a5a)); c.position.set(sx * e.w / 2, top + 5.7, sz * e.d / 2); g.add(c); }
    if (e.gold) { const dm = new THREE.Mesh(new THREE.SphereGeometry(e.w * .28, 24, 14, 0, Math.PI * 2, 0, Math.PI / 2), gold); dm.position.y = top + 2; g.add(dm); }
    if (e.pool) { const pl = new THREE.Mesh(new THREE.BoxGeometry(e.w * .7, .12, 5), M(0x2aa8e8, { emissive: 0x0a4a7a, emissiveIntensity: .5, roughness: .03 })); pl.position.set(0, .07, e.d / 2 + 6); g.add(pl); for (const s of [-1, 1]) { const pa = new THREE.Mesh(new THREE.CylinderGeometry(.15, .15, 4), M(0x8a5a34)); pa.position.set(s * e.w * .4, 2, e.d / 2 + 9.5); g.add(pa); const lv = new THREE.Mesh(new THREE.SphereGeometry(1.2, 8, 6), M(0x2a8a3a)); lv.scale.y = .4; lv.position.set(s * e.w * .4, 4, e.d / 2 + 9.5); g.add(lv); } }
    if(e.layout) {
      const accent=M(e.layout==='spa'?0x84d2c9:e.layout==='galerie'?0xd9b267:0xc3b8a3,{metalness:.28});
      const glazing=M(0x78a8b5,{roughness:.22,metalness:.22});
      if(e.layout==='gaertnerei') {
        const glass=M(0x87c7a9,{transparent:true,opacity:.6,roughness:.2});
        for(const x of [-e.w/2-1.7,e.w/2+1.7]) {
          expansionBox(g,glass,x,1.6,0,3.4,3.2,e.d*.7);
          for(const z of [-2,0,2]) expansionBox(g,accent,x,3.25,z,3.6,.13,.21);
        }
      } else if(e.layout==='galerie'||e.layout==='feiersaal') {
        for(const x of [-4,-2,2,4]) expansionBox(g,accent,x,2.35,e.d/2+.48,.35,4.7,.35);
        expansionBox(g,accent,0,4.8,e.d/2+.66,10,.45,.9);
      } else if(e.layout==='spa') {
        expansionBox(g,glazing,0,2.8,e.d/2+.04,7.4,2.6,.08);
        for(const x of [-3.6,0,3.6]) expansionBox(g,accent,x,2.87,e.d/2+.12,.17,2.65,.17);
      } else {
        expansionBox(g,accent,0,e.h+.56,e.d/2+.76,8,.23,1.6);
        for(const x of [-3.8,3.8]) expansionBox(g,accent,x,e.h+1.04,e.d/2+1.43,.15,.82,.15);
        expansionBox(g,glazing,0,e.h+1.35,e.d/2+1.43,7.7,.46,.1);
      }
    }
    const ry = Math.atan2(-e.x, -e.z); g.position.set(e.x, W.H(e.x, e.z) - .2, e.z); g.rotation.y = ry;
    addSlopeFoundation(g,e.x,e.z,g.position.y,ry,e.w,e.d,M(0x776b5f));
    g.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } }); village.add(g); lod(bake(g), e.x, e.z, 260); colliders.push({ x: e.x, z: e.z, hw: e.w / 2 + .4, hd: e.d / 2 + .4, ry, top: W.H(e.x, e.z) + top + 1 });
    const fr = front(p, e.d / 2 + 2); const sg = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 1), new THREE.MeshStandardMaterial({ map: signTex((S.estates || []).includes(e.id) ? 'Dein Haus' : 'Zu verkaufen'), roughness: .9 })); sg.position.set(fr[0] + Math.cos(ry) * 3, W.H(fr[0], fr[1]) + 1.4, fr[1] - Math.sin(ry) * 3); sg.rotation.y = ry; village.add(sg); e.sign = sg;
    const door = { id: e.id, name: e.name, job: 'estate', x: e.x, z: e.z, ry, far: 1, pos: new THREE.Vector3(fr[0], W.H(fr[0], fr[1]), fr[1]), estate: e }; V.doors.push(door); e.door = door; ESTATES.push(e); } }
// Autohaus: Fahrzeuge kaufen (gehören dir, kein Diebstahl)
const AUTOS = [['toef', '🛷 Schneetöff', 1500, 'toef'], ['auto', '🚗 Familienauto', 3000, 'auto'], ['bully', '🚜 Pistenbully', 6000, 'bully'], ['sport', '🏎️ Sportwagen', 15000, 'sport', 0x2a2a2a], ['ferrari', '🏎️ Ferrari', 40000, 'sport', 0xd81a1a], ['lambo', '🏎️ Lamborghini', 60000, 'sport', 0xf2d21a], ['feuer', '🚒 Eigenes Feuerwehrauto', 20000, 'feuer']];
function carMesh(a) {
  if(a[3]==='renn'){const m=racingSnowmobile();m.scale.setScalar(.94+(a[6]||0)*.025);m.children[0].material.color.setHex(a[4]);return m;}
  if(a[3]==='toef')return snowmobile();
  if(a[3]==='bully')return pistenbully();
  if(a[3]==='feuer')return fireTruck();
  const [id,,,,color,,index=0]=a;
  if(/^ferrari_5_/.test(id))return buildLaFerrari(color);
  const brand=id.split('_')[0];
  const catalogueShapes={
    aston:["classic","fastback","coupe","fastback","coupe","fastback","track","suv","coupe","coupe"],
    bentley:["coupe","saloon","suv","saloon","saloon","coupe","roadster","coupe","classic","roadster"],
    rolls:["saloon","saloon","suv","coupe","fastback","roadster","classic","saloon","saloon","coupe"],
    nissan:["track","coupe","fastback","roadster","coupe","suv","compact","pickup","suv","compact"],
    honda:["track","wedge","roadster","suv","compact","coupe","saloon","suv","van","pickup"],
    mazda:["roadster","roadster","fastback","coupe","suv","suv","compact","wagon","suv","compact"],
    lexus:["track","coupe","saloon","saloon","saloon","suv","suv","suv","suv","track"],
    vw:["compact","wagon","compact","wagon","suv","suv","van","round","coupe","pickup"],
    chevrolet:["classic","wedge","track","coupe","pickup","suv","suv","saloon","suv","fastback"],
    dodge:["coupe","track","coupe","fastback","suv","suv","wagon","saloon","wedge","track"],
    jeep:["suv","pickup","suv","suv","compact","suv","suv","compact","suv","suv"],
    tesla:["fastback","saloon","suv","suv","pickup","roadster"],
    maserati:["wedge","saloon","saloon","coupe","roadster","suv","suv","track","wedge","classic"],
    alfa:["saloon","suv","coupe","coupe","round","suv","compact","wagon","coupe","roadster"],
    bmw:['saloon','wagon','suv','coupe','roadster','track','saloon','fastback','suv','coupe'],
    audi:['compact','wagon','suv','saloon','track','coupe','wagon','fastback','suv','saloon'],
    toyota:['compact','wagon','suv','saloon','pickup','coupe','compact','van','suv','saloon'],
    subaru:['wagon','saloon','suv','coupe','compact','track','wagon','suv','saloon','compact'],
    ford:['pickup','pickup','coupe','van','suv','compact','track','wagon','suv','saloon'],
    volvo:['wagon','suv','saloon','wagon','suv','compact','suv','wagon','saloon','van'],
    landrover:['suv','suv','pickup','suv','suv','suv','suv','pickup','suv','suv'],
    mclaren:['round','track','coupe','roadster','track','coupe','track','fastback','wedge','roadster']
  };
  const kind=catalogueShapes[brand]?.[index]||(brand==='mercedes'?['suv','saloon','coupe','suv','saloon','roadster','suv','saloon','classic','saloon'][index]:
    brand==='porsche'?['classic','fastback','coupe','fastback','coupe','track','saloon','track','suv','fastback'][index]:
    brand==='ferrari'?['classic','wedge','track','roadster','track','wedge','coupe','track','fastback','coupe'][index]:
    brand==='bugatti'?['wedge','round','roadster','round','round','track','track','classic','track','round'][index]:
    brand==='lamborghini'?['classic','wedge','wedge','track','coupe','wedge','fastback','track','fastback','track'][index]:
    a[3]==='auto'?(index%2?'suv':'saloon'):index%2?'fastback':'coupe');
  const dimensions={
    pickup:[2.18,5.35,.95,1.85,1.69,1.86,.44],van:[2.08,5.15,.91,2.01,1.71,3.37,.41],
    wagon:[1.89,4.73,.63,1.48,1.58,2.53,.35],compact:[1.77,3.95,.61,1.46,1.46,2.09,.33],
    suv:[2.02,4.85,.85,1.69,1.63,2.4,.41],saloon:[1.88,4.72,.62,1.36,1.64,2.33,.34],coupe:[1.9,4.4,.51,1.18,1.42,1.75,.34],
    fastback:[1.87,4.41,.48,1.21,1.43,1.66,.34],classic:[1.78,4.33,.49,1.13,1.39,1.46,.35],
    roadster:[1.85,4.31,.49,.9,1.35,1.25,.35],track:[2.12,4.68,.43,1.04,1.35,1.61,.36],
    round:[2.04,4.55,.56,1.18,1.55,1.64,.36],wedge:[1.96,4.4,.43,1.06,1.49,1.74,.35]
  };
  const profile=carBodyProfile(id,kind);
  const [baseWidth,length,bodyH,roofH,cabinW,cabinD,r]=dimensions[kind];
  const width=baseWidth*profile.width;
  const cybertruck=brand==='tesla'&&index===4;
  const lengthV=length*profile.length, roofV=roofH+(index%3-1)*.055;
  const car=new THREE.Group(), M=(color,extra={})=>new THREE.MeshStandardMaterial({color,roughness:.27,metalness:.42,...extra});
  const paint=M(color??0x275f9c),window=M(0x16283c,{roughness:.12}),dark=M(0x171b23),chrome=M(0xadb6c0,{metalness:.65}),white=M(0xc9eaff,{emissive:0xb4edff,emissiveIntensity:1.25}),tail=M(0xa72738,{emissive:0xdd1128,emissiveIntensity:1});
  const mesh=carBodySurfaces(id,kind,[width,lengthV,bodyH,roofV,cabinW,cabinD,r],profile);
  const shell=new THREE.Mesh(cybertruck?MD.roundBox(width,bodyH,lengthV,.035):mesh.shell,paint);
  if(cybertruck)shell.position.y=r+.05;
  car.add(shell);
  function box(mat,x,y,z,w,h,d){return expansionBox(car,mat,x,y,z,w,h,d);}
  const roof=new THREE.Mesh(mesh.cabin,window);
  if(kind==='pickup')roof.position.z=.54;
  if(cybertruck){
    const side=new THREE.Shape();
    side.moveTo(-1.91,.70);side.lineTo(-.28,1.79);side.lineTo(.29,1.72);side.lineTo(1.59,.77);side.closePath();
    const cabin=new THREE.Mesh(new THREE.ExtrudeGeometry(side,{depth:1.64,bevelEnabled:false}),window);
    cabin.rotation.y=-Math.PI/2;cabin.position.x=.82;car.add(cabin);
    box(white,0,.73,lengthV/2-.018,width*.9,.07,.09);
  }else car.add(roof);
  if(kind==='pickup'&&!cybertruck){
    box(dark,0,r+bodyH*.53,-1.52,width*.76,.06,1.36);
    for(const x of [-width*.45,width*.45])box(paint,x,r+bodyH*.55,-1.52,.13,.24,1.48);
    box(paint,0,r+bodyH*.55,-lengthV*.48,width*.92,.22,.15);
  }
  if(kind==='wagon'||kind==='van'||kind==='suv'){
    for(const x of [-cabinW/2,cabinW/2])box(window,x,roofV-.13,-.77,.04,.27,.95);
  }
  if(kind==='van')box(paint,0,roofV+.04,-.36,cabinW+.06,.15,cabinD+.1);
  for(const x of [-width/2+.13,width/2-.13]){
    const frontLamp=box(white,x*profile.nose*.85,r+.13,lengthV*.455,kind==='round'?.29:.41,.10,.19);
    frontLamp.rotation.y=Math.sign(x)*(.15+(.9-profile.nose)*.72);
    const rearLamp=box(tail,x*profile.tail*.84,r+.15,-lengthV*.47,.39,.115,.13);
    rearLamp.rotation.y=-Math.sign(x)*(.17+(.9-profile.tail)*.60);
    box(paint,x*1.07,.78,.52,.18,.13,.22);
    box(chrome,x*.97,r+.16,-.25,.045,.055,.28);
    if(kind==='suv')box(chrome,x*.88,roofV+.04,0,.065,.07,2.12);
    for(const z of [-lengthV*profile.axles,lengthV*profile.axles]){
      const tire=new THREE.Mesh(new THREE.CylinderGeometry(r,r,.27,20),dark);
      tire.rotation.z=Math.PI/2;tire.position.set(Math.sign(x)*width*.49,r,z);car.add(tire);
      const hub=new THREE.Mesh(new THREE.CylinderGeometry(r*.56,r*.56,.045,14),chrome);
      hub.rotation.z=Math.PI/2;hub.position.set(Math.sign(x)*(width*.49+.14),r,z);car.add(hub);
    }
  }
  const grill=box(dark,0,r+.1,lengthV/2+.009,kind==='round'?.55:width*.42,kind==='round'?.33:.17,.035);
  if(brand==='rolls'||brand==='bentley'||brand==='jeep'||brand==='bmw'){
    const depth=lengthV/2+.03;
    grill.scale.set(1.36,brand==='rolls'?1.9:1.25,1);
    grill.position.y+=.10;
    const n=brand==='jeep'?7:brand==='bmw'?2:9;
    for(let i=0;i<n;i++)box(chrome,(i-(n-1)/2)*.085,grill.position.y,depth,.029,brand==='rolls'?.36:.18,.028);
    if(brand==='rolls')box(chrome,0,grill.position.y+.23,depth,.065,.08,.037);
  }
  if(brand==='alfa'){
    const grille=new THREE.Shape();
    grille.moveTo(-.19,.10);grille.lineTo(.19,.10);grille.lineTo(0,-.17);grille.closePath();
    const triangle=new THREE.Mesh(new THREE.ShapeGeometry(grille),dark);
    triangle.position.set(0,r+.25,lengthV/2+.036);car.add(triangle);
  }
  if(kind==='round'){
    const surround=new THREE.Mesh(new THREE.TorusGeometry(.24,.025,7,19),chrome);
    surround.scale.y=.78;surround.position.copy(grill.position).z+=.023;car.add(surround);
  }
  if(kind==='track'||kind==='fastback'&&index%4===2){
    for(const x of [-.53,.53])box(dark,x,r+bodyH*.42,-lengthV*.42,.1,.31,.11);
    box(dark,0,r+bodyH*.42+.18,-lengthV*.43,1.52,.075,.32);
  }
  car.userData.outline=kind;car.userData.badgePosition=[0,r+bodyH*.50-(1-profile.hood)*.18+.015,lengthV*.42];
  return car;
}
const AUTO_SERIES = [
  ['lamborghini', 'Lamborghini', 'sport', ['Miura','Countach','Diablo','Murciélago','Gallardo','Aventador','Huracán','Revuelto','Temerario','Sián']],
  ['bugatti', 'Bugatti', 'sport', ['EB110','Veyron','Grand Sport','Super Sport','Chiron','Chiron Pur Sport','Divo','Centodieci','Bolide','Tourbillon']],
  ['pista', 'Pista', 'sport', ['Sprint','Corsa','Rally','GT','Roadster','Club','Track','Endurance','Aero','RS']],
  ['frost', 'Frosttöff', 'renn', ['Tour','Trail','Pass','Sprint','Summit','Pro','Ice','Alpin','Powder','Racing']],
  ['nord', 'Nordwerk', 'auto', ['City','Estate','Tour','Scout','Cargo','Family','Ranger','Cross','Classic','Executive']],
  ['volta','Volta','sport',['Pulse','Ion','Nova','Circuit','Eclipse','Flux','Vector','Spark','Solstice','Volt GT']],
  ['arctic','Arctic','renn',['Tundra','Glacier','Boreal','Polar','Drift','Avalanche','Northstar','Horizon','Frostline','Expedition']],
  ['ferrari','Ferrari','sport',['250 GTO','Testarossa','F40','F50','Enzo','LaFerrari','Roma','SF90','296 GTB','12Cilindri']],
  ['mercedes','Mercedes-Benz','auto',['G 63','S-Klasse','AMG GT','GLS','E-Klasse','SL','G 500','C-Klasse','SLS','Maybach']],
  ['porsche','Porsche','sport',['356','911 Carrera','928','959','Cayman','918 Spyder','Taycan','911 GT3','Cayenne','911 Turbo']],
  ['bmw','BMW','auto',['330i','M3 Touring','X5','M4','Z4','M4 CSL','i5','i4','X3','8er Coupé']],
  ['audi','Audi','auto',['A1','A6 Avant','Q7','A8','R8 LMS','TT','RS 6 Avant','e-tron GT','Q3','A4']],
  ['toyota','Toyota','auto',['Yaris','Corolla Touring Sports','RAV4','Camry','Hilux','GR Supra','GR Yaris','Proace Verso','Land Cruiser','Crown']],
  ['subaru','Subaru','auto',['Outback','WRX','Forester','BRZ','Impreza','WRX STI Rally','Levorg','Crosstrek','Legacy','Justy']],
  ['ford','Ford','auto',['F-150','Ranger','Mustang','Transit','Bronco','Fiesta','Mustang GT3','Focus Turnier','Explorer','Mondeo']],
  ['volvo','Volvo','auto',['V60','XC90','S90','V90 Cross Country','XC60','EX30','EX90','V70','S60','EM90']],
  ['landrover','Land Rover','auto',['Defender 90','Defender 110','Defender 130 Pickup','Discovery','Discovery Sport','Range Rover','Velar','Defender 110 Pickup','Evoque','Range Rover Sport']],
  ['mclaren','McLaren','sport',['F1','Senna GTR','Artura','750S Spider','720S GT3','570S','P1 GTR','GT','Elva','600LT Spider']],
  ["aston","Aston Martin","sport",["DB5","DBS","Vantage","Vanquish","DB11","DB12","Valkyrie","DBX","Valour","One-77"]],
  ["bentley","Bentley","auto",["Continental GT","Flying Spur","Bentayga","Arnage","Mulsanne","Brooklands","Bacalar","Batur","Turbo R","Continental GTC"]],
  ["rolls","Rolls-Royce","auto",["Phantom","Ghost","Cullinan","Spectre","Wraith","Dawn","Silver Shadow","Silver Spirit","Silver Seraph","Phantom Coupé"]],
  ["nissan","Nissan","auto",["GT-R R35","Skyline GT-R R34","350Z","370Z","Z","Patrol","Leaf","Navara","Qashqai","Micra"]],
  ["honda","Honda","auto",["Civic Type R","NSX","S2000","CR-V","Jazz","Prelude","Accord","HR-V","Odyssey","Ridgeline"]],
  ["mazda","Mazda","auto",["MX-5 NA","MX-5 ND","RX-7","RX-8","CX-5","CX-90","Mazda3","Mazda6 Wagon","CX-30","Mazda2"]],
  ["lexus","Lexus","auto",["LFA","LC 500","LS","ES","IS","RX","LX","GX","NX","RC F"]],
  ["vw","Volkswagen","auto",["Golf GTI","Golf R Variant","Polo GTI","Passat Variant","Touareg","Tiguan","ID. Buzz","Beetle","Corrado","Amarok"]],
  ["chevrolet","Chevrolet","sport",["Corvette C2","Corvette C8 Stingray","Corvette Z06","Camaro ZL1","Silverado","Tahoe","Suburban","Impala","Blazer","Corvette C7"]],
  ["dodge","Dodge","auto",["Viper","Viper ACR","Challenger Hellcat","Charger Daytona","Durango","Hornet","Magnum","Neon SRT-4","Stealth","Challenger Demon"]],
  ["jeep","Jeep","auto",["Wrangler","Gladiator","Grand Cherokee","Cherokee","Renegade","Compass","Wagoneer","Avenger","Recon","Grand Wagoneer"]],
  ["tesla","Tesla","auto",["Model S","Model 3","Model X","Model Y","Cybertruck","Roadster"]],
  ["maserati","Maserati","sport",["MC20","Ghibli","Quattroporte","GranTurismo","GranCabrio","Levante","Grecale","MC12","Bora","Khamsin"]],
  ["alfa","Alfa Romeo","auto",["Giulia Quadrifoglio","Stelvio","4C","8C","33 Stradale","Tonale","Giulietta","159 Sportwagon","GTV","Spider"]]
];
const AUTO_PAINT = [['Gold',0xe8b63d],['Rot',0xcc2344],['Eisblau',0x479dcc],['Graphit',0x272c3a]];
const AUTO_HALLS = AUTO_SERIES.flatMap(([id,brand,kind,models], series) => [0,1].map(part => ({
  name: brand+' · Halle '+(part+1), cars: models.slice(part*5,part*5+5).flatMap((model,index) => AUTO_PAINT.map(([paint,color],i) => [
    id+'_'+(part*5+index)+'_'+i, brand+' '+model+' · '+paint, [60000,145000,30000,5000,4200,38500,12900,83000,52000,74000,41000,36500,18500,23500,27500,32500,49000,95000,93000,79000,139000,34000,27000,26500,45000,27000,46000,38500,35500,46000,64000,43000][series]+(part*5+index)*1500+i*700,kind,color,series,part*5+index
  ]))
})));
AUTO_HALLS.unshift({name:'Klassiker und Einsatzfahrzeuge',cars:AUTOS});
const AUTOHAUS = new THREE.Vector3(80, 0, 170);
const GARAGE = new Map();
let autoDoor;

function spawnOwnCar(a, x, z, trial=false) {
  const v = { id:trial?null:a[0], trial, k:a[3], m:ownedCarMesh(a), own:1, name:a[1] };
  v.m.position.set(x,W.H(x,z),z);
  village.add(v.m); VEH.list.push(v); if(!trial)GARAGE.set(a[0],v);
  return v;
}
const CAR_RIMS = [['Original',null],['Silber',0xdce5ed],['Kupfer',0xc08a53],['Schwarz',0x22222a]];
const CAR_ENGINES = [['Serie',1,0],['Touring',1.16,12500],['Rallye',1.32,22000],['Rennmotor',1.58,39000],['Nordlicht-Rennmotor',1.86,95000]];
const CAR_EXHAUSTS=[['Serie',.018,0],['Sportauspuff',.036,3600],['Rallye-Auspuff',.059,7200],['Rennanlage · sehr laut',.097,14000]];
const CAR_SUSPENSIONS=[['Serie',1,0],['Sportfahrwerk',1.13,4100],['Rallye-Fahrwerk',1.23,5700]];
let engineAudio=null;
function stopEngineAudio(){
  if(!engineAudio)return;
  engineAudio.node.stop();engineAudio.node.disconnect();engineAudio.gain.disconnect();engineAudio=null;
}
function updateEngineAudio(speed,throttle,tune){
  if(!S.sound||!AC||!master||AC.state!=='running'){stopEngineAudio();return;}
  const exhaust=CAR_EXHAUSTS[tune?.exhaust]||CAR_EXHAUSTS[0];
  if(!engineAudio){
    const node=AC.createOscillator(),gain=AC.createGain(),filter=AC.createBiquadFilter();
    node.type='sawtooth';filter.type='lowpass';gain.gain.value=0;
    node.connect(filter);filter.connect(gain);gain.connect(master);node.start();
    engineAudio={node,gain,filter};
  }
  const now=AC.currentTime,rpm=Math.abs(speed)*3;
  engineAudio.node.frequency.setTargetAtTime(35+rpm+16*Math.abs(throttle)+(tune?.engine||0)*4,now,.09);
  engineAudio.filter.frequency.setTargetAtTime(120+rpm*4+(tune?.exhaust||0)*100,now,.1);
  engineAudio.gain.gain.setTargetAtTime(exhaust[1]*(.3+.65*Math.abs(throttle)),now,.1);
}
const TUNE_PAINT=[...AUTO_PAINT,['Neonviolett',0xb22bfc],['Limette',0xb8ff24],['Kupferorange',0xff651e],['Perlmutt',0xf5e8ff],['Pink',0xff3398],['Tiefsee',0x00647c]];
function ownedCarMesh(a) {
  const tune=S.carTuning?.[a[0]] || {};
  const paint=TUNE_PAINT[tune.paint]?.[1];
  const car=displayCar(paint===undefined?a:a.map((value,index)=>index===4?paint:value));
  if(paint!==undefined && car.children[0]?.material?.color) car.children[0].material.color.setHex(paint);
  const rims=CAR_RIMS[tune.rims]?.[1];
  if(rims!==undefined&&rims!==null && ['auto','sport'].includes(a[3])){
    const material=new THREE.MeshStandardMaterial({color:rims,metalness:.48,roughness:.35});
    for(const x of [-.98,.98])for(const z of [-1.4,1.4]){
      const wheel=new THREE.Mesh(new THREE.CylinderGeometry(.24,.24,.105,12),material);
      wheel.rotation.z=Math.PI/2;wheel.position.set(x,.33,z);car.add(wheel);
    }
  }
  return car;
}
function tuneCar(a) {
  if(!S.cars?.includes(a[0]))return;
  S.carTuning ||= {};
  const tune=S.carTuning[a[0]] ||= {};
  const p=panel(`<h2>🔧 ${a[1]}</h2><div class="shop"><label>Lack <select data-paint><option value="-1">Original</option>${TUNE_PAINT.map(([name],i)=>`<option value="${i}" ${tune.paint===i?'selected':''}>${name}</option>`).join('')}</select></label><label>Felgen <select data-rims>${CAR_RIMS.map(([name],i)=>`<option value="${i}" ${tune.rims===i?'selected':''}>${name}</option>`).join('')}</select></label><label>Reifen <select data-tires>${['Allwetter','Winterreifen','Asphalt-Sportreifen'].map((name,i)=>`<option value="${i}" ${tune.tires===i?'selected':''}>${name}</option>`).join('')}</select></label><label>Motor <select data-engine>${CAR_ENGINES.map(([name,,price],i)=>`<option value="${i}" ${tune.engine===i?'selected':''}>${name} · ${formatCandy(price)} 🍬</option>`).join('')}</select></label></div><button class="btn" data-tune>Umbau bezahlen</button><button class="btn ghost" data-close>Zu</button>`);
  const shop=p.querySelector('.shop');
  for(const [name,key,choices] of [['Motorgeräusch','exhaust',CAR_EXHAUSTS],['Fahrwerk','suspension',CAR_SUSPENSIONS]]){
    const label=document.createElement('label'),select=document.createElement('select');
    select.dataset.part=key;
    choices.forEach(([text,,cost],i)=>select.add(new Option(text+(cost?' · '+formatCandy(cost)+' 🍬':''),String(i),false,(tune[key]||0)===i)));
    label.append(name+' ',select);shop.append(label);
  }
  p.querySelector('[data-tune]').onclick=()=>{
    const paint=+p.querySelector('[data-paint]').value,rims=+p.querySelector('[data-rims]').value,engine=+p.querySelector('[data-engine]').value;
    const tires=+p.querySelector('[data-tires]').value;
    const exhaust=+p.querySelector('[data-part="exhaust"]').value,suspension=+p.querySelector('[data-part="suspension"]').value;
    const parts=(exhaust!==(tune.exhaust??0)?CAR_EXHAUSTS[exhaust][2]:0)+(suspension!==(tune.suspension??0)?CAR_SUSPENSIONS[suspension][2]:0);
    const price=parts+(tires!==(tune.tires??0)?2800:0)+(paint!==(tune.paint??-1)?1200:0)+(rims!==(tune.rims??0)?2400:0)+(engine!==(tune.engine??0)?CAR_ENGINES[engine][2]:0);
    if(S.candy<price)return toast('Zu wenig Zuckerstangen für den Umbau.');
    Object.assign(tune,{paint,rims,engine,tires,exhaust,suspension});addCandy(-price);
    const car=GARAGE.get(a[0]);
    if(car){
      const old=car.m;car.m=ownedCarMesh(a);car.m.position.copy(old.position);car.m.rotation.copy(old.rotation);
      village.remove(old);village.add(car.m);
    }
    if(IN?.door?.id.startsWith('garage_'))refreshGarageRoom(IN,IN.door.id.slice(7));
    closePanel();toast('🔧 Umbau fertig.');
  };
}
function garageDestination(id) {
  const target=S.carDelivery?.[id],door=target==='palace'?MAYOR_ESTATE.door:target==='home'&&S.house&&!['none','ruine'].includes(S.house)?homeDoor():null;
  if(!door)return null;
  const same=Object.keys(S.carDelivery).filter(a=>S.carDelivery[a]===target);
  const index=S.garageSlots?.[target]?.[id] ?? same.indexOf(id)%6;
  const angle=door.ry||0,side=target==='palace'?9:6;
  const pos=door.pos.clone().add(new THREE.Vector3(side+index%3*3.5,0,4+Math.floor(index/3)*5).applyAxisAngle(new THREE.Vector3(0,1,0),angle));
  const spot=pos.clone();spot.y=0;collide(spot,colliders,circles,1.5);
  return glacierPoint(spot.x,spot.z);
}
function carDelivery(a, target) {
  S.carDelivery ||= {};
  const already=S.carDelivery[a[0]]===target;
  if(!already && Object.values(S.carDelivery).filter(x=>x===target).length>=6)return toast('In dieser Garage sind alle sechs Stellplätze belegt.');
  const owned=S.cars?.includes(a[0]);
  if(!owned&&S.candy<a[2])return toast('Zu wenig Zuckerstangen.');
  S.carDelivery[a[0]]=target;
  const pos=garageDestination(a[0]);
  if(!pos){delete S.carDelivery[a[0]];return toast('Dort steht noch kein eigenes Haus.');}
  if(!owned){(S.cars ||= []).push(a[0]);addCandy(-a[2]);}else save();
  const v=GARAGE.get(a[0])||spawnOwnCar(a,pos.x,pos.z);v.m.position.copy(pos);
  closePanel();toast('🚘 Fahrzeug an '+(target==='palace'?'den Palast':'dein Haus')+' geliefert.');
}
const GARAGE_NAMES={home:'Garage am Wohnhaus',palace:'Palastgarage'};
function parkedCars(target) {
  const cars=AUTO_HALLS.flatMap(h=>h.cars).filter(a=>S.cars?.includes(a[0])&&S.carDelivery?.[a[0]]===target);
  const slots=S.garageSlots ||= {};
  const assigned=slots[target] ||= {};
  const occupied=new Set();
  for(const a of cars) {
    const index=assigned[a[0]];
    if(Number.isInteger(index)&&index>=0&&index<6&&!occupied.has(index)) occupied.add(index);
    else delete assigned[a[0]];
  }
  for(const a of cars) if(assigned[a[0]]===undefined){
    const index=Array.from({length:6},(_,i)=>i).find(i=>!occupied.has(i));
    if(index!==undefined){assigned[a[0]]=index;occupied.add(index);}
  }
  return Array.from({length:6},(_,i)=>cars.find(a=>assigned[a[0]]===i));
}
function garageParking(a,target) {
  const slots=parkedCars(target);
  const p=panel(`<h2>🚘 ${GARAGE_NAMES[target]}</h2><p>Wähle einen Stellplatz für ${a[1]}.</p><div class="shop">${slots.map((car,i)=>`<button class="buy" data-slot="${i}" ${car&&car!==a?'disabled':''}>Platz ${i+1} · ${car?car[1]:'frei'}</button>`).join('')}</div><button class="btn ghost" data-close>Zu</button>`);
  p.addEventListener('click',event=>{
    const button=event.target.closest('[data-slot]');
    if(!button||button.disabled)return;
    const owned=S.cars?.includes(a[0]);
    if(!owned&&S.candy<a[2])return toast('Zu wenig Zuckerstangen.');
    if(!garageDoor(target))return toast('Dort steht noch kein eigenes Haus.');
    if(S.carDelivery?.[a[0]]&&S.carDelivery[a[0]]!==target)delete S.garageSlots?.[S.carDelivery[a[0]]]?.[a[0]];
    (S.garageSlots[target] ||= {})[a[0]]=+button.dataset.slot;
    carDelivery(a,target);
    if(IN?.door.id==='garage_'+target)refreshGarageRoom(IN,target);
  });
}
function garageDoor(target) {
  const door=target==='palace'?MAYOR_ESTATE.door:target==='home'&&S.house&&!['none','ruine'].includes(S.house)?homeDoor():null;
  if(!door)return null;
  const id='garage_'+target, ry=door.ry||0;
  const pos=door.pos.clone().add(new THREE.Vector3(target==='palace'?-6:-4,0,2.9).applyAxisAngle(new THREE.Vector3(0,1,0),ry));
  pos.y=W.H(pos.x,pos.z);
  return {id,ry,pos,name:GARAGE_NAMES[target]};
}
function refreshGarageRoom(space,target) {
  for(const model of space.displayCars||[])space.scene.remove(model);
  space.displayCars=[];
  space.colliders.length=0;
  space.spots=parkedCars(target).flatMap((a,i)=>{
    if(!a)return [];
    const x=i%2===0?-5.1:5.1,z=5-Math.floor(i/2)*5.5;
    const model=ownedCarMesh(a);model.position.set(x,.12,z);model.rotation.y=i%2===0?Math.PI/2:-Math.PI/2;
    space.scene.add(model);space.displayCars.push(model);
    space.colliders.push({x,z,hw:1.2,hd:2,ry:model.rotation.y,top:1.4});
    return [{pos:new THREE.Vector3(x*.56,0,z),act:'lifeAction',label:'🚘 '+a[1],fn:()=>autoBuy(a,true)}];
  });
  space.spots.push({pos:new THREE.Vector3(0,0,-12),label:'🔧 Fahrzeugverwaltung',act:'lifeAction',fn:garageCatalog});
  const featured=parkedCars(target).filter(Boolean).at(-1);
  space.turntableCar=featured?ownedCarMesh(featured):null;
  if(space.turntableCar){
    space.turntableCar.position.set(0,.26,-10.8);space.scene.add(space.turntableCar);space.displayCars.push(space.turntableCar);
  }
  if(space.turntableCar)space.spots.push({pos:new THREE.Vector3(0,0,-8.8),label:'🔄 Prüfdrehteller starten',act:'lifeAction',fn:()=>{
    space.turntableSpin=3;toast('🔧 Der Prüfdrehteller läuft.');
  }});
}
function garageRoom(target) {
  const door=garageDoor(target);
  if(!door)return toast('Du brauchst zuerst ein eigenes Haus oder den Palast.');
  if(P.scene!==village||P.mode!=='walk')return toast('Geh zuerst zu Fuss nach draussen.');
  const scene=new THREE.Scene(),hw=9,hd=15;
  scene.background=new THREE.Color(0x202838);
  scene.add(new THREE.HemisphereLight(0xe0edff,0x7a7865,1.9));
  const concrete=new THREE.MeshStandardMaterial({color:0x38465e}), yellow=new THREE.MeshStandardMaterial({color:0xf5c36e}), steel=new THREE.MeshStandardMaterial({color:0x778b9d});
  expansionBox(scene,concrete,0,-.16,0,hw*2,.32,hd*2);
  for(const x of [-hw,hw])expansionBox(scene,steel,x,2,0,.3,4,hd*2);
  for(const z of [-hd,hd])expansionBox(scene,steel,0,2,z,hw*2,4,.3);
  for(let i=0;i<6;i++){
    const x=i%2===0?-5.1:5.1,z=5-Math.floor(i/2)*5.5;
    expansionBox(scene,yellow,x,.025,z,4.8,.05,2.9);
    expansionBox(scene,concrete,x,.055,z,4.55,.055,2.63);
    const sign=new THREE.Mesh(new THREE.PlaneGeometry(2.6,.7),new THREE.MeshBasicMaterial({map:signTex('Platz '+(i+1)),side:THREE.DoubleSide}));
    sign.position.set(x,2,z+1.7);scene.add(sign);
  }
  expansionBox(scene,steel,0,.13,-10.8,4.85,.26,3.7);
  const layout={scene,W:hw,D:hd,spots:[],colliders:[],circles:[],anim:[],spawn:new THREE.Vector3(0,0,hd-3),exit:new THREE.Vector3(0,0,hd-.7),station:new THREE.Vector3(0,-80,0)};
  refreshGarageRoom(layout,target);
  layout.anim.push((t,dt)=>{
    if(layout.turntableSpin>0&&layout.turntableCar){layout.turntableSpin-=dt;layout.turntableCar.rotation.y+=dt*2.1;}
  });
  openCustomLifeRoom(door,layout);
}
function garageNear() {
  for(const target of Object.keys(GARAGE_NAMES)){
    const door=garageDoor(target);
    if(door&&door.pos.distanceToSquared(P.pos)<2.2**2)return {t:'hspot',label:'🚪 '+door.name,s:{fn:()=>garageRoom(target)}};
  }
  return null;
}
function garageCatalog() {
  const cars=AUTO_HALLS.flatMap(h=>h.cars).filter(a=>S.cars?.includes(a[0]));
  const p=panel(`<h2>🔧 Meine Fahrzeuge</h2><p>Wähle ein eigenes Fahrzeug zum Umbauen oder Liefern.</p><div class="shop">${Object.entries(GARAGE_NAMES).filter(([id])=>garageDoor(id)).map(([id,name])=>`<button class="buy" data-garage-room="${id}">🚪 ${name} betreten</button>`).join('')}${cars.map((a,i)=>`<button class="buy" data-owned="${i}">${a[1]}</button>`).join('')}</div><button class="btn ghost" data-close>Zu</button>`,'wide');
  p.addEventListener('click',e=>{
    const target=e.target.closest('[data-garage-room]')?.dataset.garageRoom;
    if(target){closePanel();return garageRoom(target);}
    const b=e.target.closest('[data-owned]');
    if(b)autoBuy(cars[+b.dataset.owned],true);
  });
}
function garageDrive(a) {
  const pos = new THREE.Vector3(92, W.H(92,163),163);
  const v = GARAGE.get(a[0]) || spawnOwnCar(a,pos.x,pos.z);
  for (const parked of GARAGE.values()) if (parked!==v && parked.m.position.distanceToSquared(pos)<12) {
    parked.m.position.set(95,W.H(95,168),168);
  }
  v.m.position.copy(pos); v.m.rotation.y=Math.PI;
  if (roadHP(v)<100) VEH.lastDamaged=v;
  expansionTeleport(pos,0);
  enterVeh(v);
}
const BADGE_TEXTURES=new Map();
function displayCar(a) {
  const model=carMesh(a);
  const brands={lamborghini:['🐂 LAMBORGHINI','#171715'],lambo:['🐂 LAMBORGHINI','#171715'],bugatti:['BUGATTI','#9c1731'],ferrari:['♞ FERRARI','#927023'],mercedes:['✦ MERCEDES','#334454'],porsche:['PORSCHE','#8b542b']};
  const brand=a[0].split('_')[0];
  const emblem=brands[brand]||(a[5]>=18?[a[1].split(' · ')[0],'#263749']:null),slug=({mercedes:'mercedes-benz',lambo:'lamborghini',landrover:'land-rover',aston:'aston-martin',rolls:'rolls-royce',vw:'volkswagen',alfa:'alfa-romeo'})[brand]||brand;
  const artwork=CAR_BADGES[slug];
  if(artwork){
    if(!BADGE_TEXTURES.has(slug)){
      const canvas=document.createElement('canvas');canvas.width=128;canvas.height=128;
      const context=canvas.getContext('2d'),texture=new THREE.CanvasTexture(canvas);
      texture.colorSpace=THREE.SRGBColorSpace;
      const image=new Image();
      image.onload=()=>{
        const aspect=image.naturalWidth/image.naturalHeight;
        const w=Math.min(116,116*aspect),h=Math.min(116,116/aspect);
        context.drawImage(image,(128-w)/2,(128-h)/2,w,h);texture.needsUpdate=true;
      };
      image.src=artwork;
      BADGE_TEXTURES.set(slug,texture);
    }
    const badge=new THREE.Mesh(new THREE.PlaneGeometry(model.userData.badgeSize||.36,model.userData.badgeSize||.36),new THREE.MeshBasicMaterial({map:BADGE_TEXTURES.get(slug),transparent:true,depthWrite:false}));
    badge.rotation.x=-Math.PI/2;
    badge.position.fromArray(model.userData.badgePosition||[0,.69,1.49]);model.add(badge);
    model.userData.hasBrandBadge=true;
    return model;
  }
  if(emblem){
    const badge=new THREE.Mesh(new THREE.PlaneGeometry(.62,.19),new THREE.MeshBasicMaterial({map:signTex(emblem[0],emblem[1],'#fff4c4'),side:THREE.DoubleSide}));
    badge.rotation.x=-1.04;badge.position.set(0,.69,1.49);model.add(badge);
  }
  return model;
}
function sellCar(a){
  const price=Math.floor(a[2]*.65);
  const p=panel(`<h2>Fahrzeug verkaufen?</h2><p>${a[1]} · Du erhältst ${formatCandy(price)} 🍬. Umbauten sind im Preis inbegriffen.</p><button class="btn" data-confirm-sale>Verkaufen</button><button class="btn ghost" data-close>Behalten</button>`);
  p.querySelector('[data-confirm-sale]').onclick=()=>{
    const index=S.cars?.indexOf(a[0])??-1;
    const v=GARAGE.get(a[0]);
    if(index<0||v&&VEH.cur===v)return toast('Steig zuerst aus dem Fahrzeug aus.');
    S.cars.splice(index,1);
    if(S.carDelivery)delete S.carDelivery[a[0]];
    for(const assigned of Object.values(S.garageSlots||{}))delete assigned[a[0]];
    if(S.carTuning)delete S.carTuning[a[0]];
    if(S.roadDamage)delete S.roadDamage[a[0]];
    if(v){
      village.remove(v.m);
      GARAGE.delete(a[0]);
      const i=VEH.list.indexOf(v);
      if(i>=0)VEH.list.splice(i,1);
      if(VEH.lastDamaged===v)VEH.lastDamaged=null;
    }
    addCandy(price);
    if(IN?.door?.id.startsWith('garage_'))refreshGarageRoom(IN,IN.door.id.slice(7));
    closePanel();toast('🚘 Fahrzeug verkauft.');
  };
}
function autoBuy(a, workshop=false) {
  S.cars ||= [];
  const owned=S.cars.includes(a[0]);
  const p=panel(`<h2>${a[1]}</h2><p>${owned?'Steht in deiner Garage.':formatCandy(a[2])+' 🍬'}</p><button class="btn" data-drive>${owned?'Aus der Garage fahren':'Kaufen und losfahren'}</button>${owned?'<button class="btn" data-workshop>Tuning</button><button class="btn ghost" data-sell>Verkaufen</button>':''}${homeDoor()&&S.house&&!['none','ruine'].includes(S.house)?'<button class="btn" data-deliver="home">Zur Garage am Wohnhaus liefern</button>':''}${S.mayorDown?'<button class="btn" data-deliver="palace">An den Palast liefern</button>':''}<button class="btn ghost" data-close>Zurück</button>`);
  if(!owned){
    const trial=document.createElement('button');
    trial.className='btn ghost';trial.textContent='🚘 Probefahrt';
    p.querySelector('[data-drive]').after(trial);
    trial.onclick=()=>{
      closePanel();
      const launch=()=>{
        const pos=glacierPoint(102,169),v=spawnOwnCar(a,pos.x,pos.z,true);
        v.m.rotation.y=Math.PI;expansionTeleport(pos,0);enterVeh(v);
        toast('🚘 Probefahrt · steig aus, um den Wagen zurückzugeben.');
      };
      if(IN?.door?.id.startsWith('auto_hall_'))exitBuilding(launch);
      else if(P.scene===village&&P.mode==='walk')launch();
      else toast('Probefahrten starten am Autohaus.');
    };
  }
  p.querySelector('[data-sell]')?.addEventListener('click',()=>sellCar(a));
  p.querySelector('[data-workshop]')?.addEventListener('click',()=>tuneCar(a));
  p.querySelectorAll('[data-deliver]').forEach(button=>button.onclick=()=>garageParking(a,button.dataset.deliver));
  p.querySelector('[data-drive]').disabled=workshop && P.scene!==village && !IN?.door?.id.startsWith('garage_');
  p.querySelector('[data-drive]').onclick=()=>{
    if (!S.cars.includes(a[0])) {
      if (S.candy<a[2]) return toast('Zu wenig Zuckerstangen.');
      S.cars.push(a[0]);addCandy(-a[2]);
    }
    closePanel();
    if (IN?.door?.id.startsWith('garage_')) exitBuilding(()=>{
      const pos=garageDestination(a[0]);
      if(!pos)return garageDrive(a);
      const v=GARAGE.get(a[0])||spawnOwnCar(a,pos.x,pos.z);
      v.m.position.copy(pos);v.m.rotation.y=CAM.yaw+Math.PI;expansionTeleport(pos,CAM.yaw);enterVeh(v);
    });
    else if (IN?.door?.id.startsWith('auto_hall_')) exitBuilding(()=>garageDrive(a));
    else if (P.scene===village && P.mode==='walk') garageDrive(a);
  };
}
function autoPanel() {
  const p=panel(`<h2>🚘 Autohaus Blitzblank</h2><p>${AUTO_HALLS.slice(1).reduce((total,hall)=>total+hall.cars.length,0)} Varianten in ${AUTO_HALLS.length-1} Modellhallen. Geh zu einem ausgestellten Fahrzeug und drück Aktion.</p><label>Marke oder Modell suchen <input type="search" data-car-search></label><div class="shop">${AUTO_HALLS.map((h,i)=>`<button class="buy" data-hall="${i}">${h.name} · ${h.cars.length}</button>`).join('')}</div><button class="btn ghost" data-close>Schliessen</button>`,'wide');
  const search=p.querySelector('[data-car-search]');
  search.addEventListener('input',()=>{
    const term=search.value.trim().toLocaleLowerCase('de-CH');
    for(const button of p.querySelectorAll('[data-hall]')){
      const hall=AUTO_HALLS[+button.dataset.hall];
      const match=hall.name.toLocaleLowerCase('de-CH').includes(term)||hall.cars.some(model=>model[1].toLocaleLowerCase('de-CH').includes(term));
      button.style.display=match?'':'none';
    }
  });
  p.addEventListener('click',e=>{
    const b=e.target.closest('[data-hall]');
    if (!b || !autoDoor) return;
    closePanel();openAutoHall(+b.dataset.hall);
  });
}
function openAutoHall(index) {
  const hall=AUTO_HALLS[index], scene=new THREE.Scene(), Wd=17, D=31;
  scene.background=new THREE.Color(0x172132);
  scene.add(new THREE.HemisphereLight(0xf4faff,0x7c8a9d,2.2));
  const floor=new THREE.MeshStandardMaterial({color:0x354964,roughness:.45});
  const plinth=new THREE.MeshStandardMaterial({color:0x668298,roughness:.5});
  const wall=new THREE.MeshStandardMaterial({color:0x253343});
  expansionBox(scene,floor,0,-.22,0,Wd*2,.44,D*2);
  for (const x of [-Wd,Wd]) expansionBox(scene,wall,x,2.4,0,.35,4.8,D*2);
  for (const z of [-D,D]) expansionBox(scene,wall,0,2.4,z,Wd*2,4.8,.35);
  const spots=[], colliders=[];
  for(const [i,a] of hall.cars.entries()) {
    const x=[-12,-5,5,12][i%4], z=20-Math.floor(i/4)*10;
    const car=displayCar(a);car.position.set(x,.16,z);car.rotation.y=x<0?.22:-.22;scene.add(car);
    expansionBox(scene,plinth,x,.05,z,3.4,.1,5.3);
    colliders.push({x,z,hw:1.2,hd:2,ry:0,top:1.3});
    const badge=new THREE.Mesh(new THREE.PlaneGeometry(3.6,.8),new THREE.MeshBasicMaterial({map:signTex(a[1]),side:THREE.DoubleSide}));
    badge.position.set(x,1.5,z+2.45);scene.add(badge);
    spots.push({pos:new THREE.Vector3(x,0,z+3.5),label:'🚘 '+a[1],act:'lifeAction',fn:()=>autoBuy(a)});
  }
  const door={...autoDoor,id:'auto_hall_'+index,name:hall.name};
  openCustomLifeRoom(door,{scene,W:Wd,D,spots,colliders,circles:[],anim:[],spawn:new THREE.Vector3(0,0,D-3),exit:new THREE.Vector3(0,0,D-.7),station:new THREE.Vector3(0,-80,0)});
}
function buildAutohaus() {
  const p=AUTOHAUS;
  clearTreesAround(p,19);
  const o={w:20,d:11,h:6,sign:'Autohaus Blitzblank',door:0x2a6ad8};
  const m=fancyShop(o,'woodCream'); placeProp(m,p,o.w,o.d,o.h);
  const fr=front(p,o.d/2+1.7);
  autoDoor={id:'autohaus',name:'Autohaus Blitzblank',job:'autohaus',x:p.x,z:p.z,ry:m.rotation.y,far:1,pos:new THREE.Vector3(fr[0],W.H(fr[0],fr[1]),fr[1])};
  V.doors.push(autoDoor);
  for(const [id,name,x,z,job,paint] of [
    ['garage_sports','Alpin-Sport',111,177,'skiOutlet','woodBlue'],
    ['garage_food','Boxenstopp-Imbiss',111,193,'foodOutlet','woodRed'],
    ['garage_toys','Schneeball-Spielwaren',99,200,'toyOutlet','woodGreen']
  ]) {
    const p=new THREE.Vector3(x,0,z);
    const shop=fancyShop({w:7,d:6,h:3.6,sign:name,door:0x637f98},paint);
    placeProp(shop,p,7,6,3.6);
    const f=front(p,4.35);
    V.doors.push({id,name,job,ry:shop.rotation.y,pos:new THREE.Vector3(f[0],W.H(f[0],f[1]),f[1])});
  }
  const bay=new THREE.Group(), metal=new THREE.MeshStandardMaterial({color:0x41536a}), stripe=new THREE.MeshStandardMaterial({color:0xefbe53});
  const gy=W.H(92,163);
  for(const x of [89.4,94.6]) for(const z of [160.3,165.7]) expansionBox(bay,metal,x,gy+1.4,z,.18,2.8,.18);
  expansionBox(bay,metal,92,gy+2.85,163,5.5,.23,5.6);
  for(const x of [90.4,93.6]) expansionBox(bay,stripe,x,gy+.02,163,.1,.04,5.7);
  village.add(bay);
  for(const id of S.cars||[]){
    const pos=garageDestination(id);
    const a=pos&&AUTO_HALLS.flatMap(h=>h.cars).find(car=>car[0]===id);
    if(a)spawnOwnCar(a,pos.x,pos.z);
  }
  (S.cars||[]).filter(id=>!GARAGE.has(id)&&AUTOS.some(a=>a[0]===id)).forEach((id,i)=>spawnOwnCar(AUTOS.find(a=>a[0]===id),p.x+6,p.z-11-i*3));
}

setTimeout(() => { buildLux(); buildAutohaus(); }, 0);

// ================= Weitere Schatzsuchen (Schatzkarten bei Gottfried) =================
const HUNTS = [
  { id: 'see', n: '🌊 Der Schatz vom Eissee', reward: 400, start: 'Der Weg beginnt dort, wo Gondeln ins Tal zurückkehren.', clues: [
    { at: () => GONDEL.a.clone().add(new THREE.Vector3(-4, 0, 4)), txt: 'Steig hoch, wo die Gondel ankommt, und schau über die Kante.' },
    { at: () => GONDEL.b.clone().add(new THREE.Vector3(4, 0, -4)), txt: 'Wo tausend Lichter brennen und ein Rad sich dreht, wartet das nächste Zeichen.' },
    { at: () => { const d = W.DORFER[2]; return new THREE.Vector3(d.x + Math.cos(d.a) * 30 + 3, 0, d.z + Math.sin(d.a) * 30 + 3); }, txt: 'Der Schatz schläft am Ufer des Eissees, wo das Schilf im Schnee steckt.' }],
    chest: () => new THREE.Vector3(W.LAKE.x + W.LAKE.r + 2.5, 0, W.LAKE.z + 3) },
  { id: 'raeuber', n: '🦹 Das Gold der alten Räuber', reward: 600, start: 'Wo heute Räuber hinter Gittern sitzen, haben ihre Urgrossväter etwas vergraben.', clues: [
    { at: () => yardPos().add(new THREE.Vector3(10, 0, 4)), txt: 'Wer Waffen verkauft, weiss mehr. Schau hinter den Laden.' },
    { at: () => new THREE.Vector3(-36, 0, 168), txt: 'Wo es knallt und funkelt, zeigt eine Rakete den Weg.' },
    { at: () => FW.stand.clone().add(new THREE.Vector3(3, 0, -3)), txt: 'Ins versteckte Tal! Hinter den Zelten, wo das Feuer nicht hinscheint.' }],
    chest: () => HIDEOUT.clone().add(new THREE.Vector3(7, 0, 5)) },
  { id: 'merlin', n: '🧙 Merlins verlorene Zauberkiste', reward: 900, start: 'Merlin hat seine Kiste verloren. Frag das Eis, wo er wohnt.', clues: [
    { at: () => { const z = V.doors.find(x => x.id === 'zauber'); return z.pos.clone().add(new THREE.Vector3(3, 0, 3)); }, txt: 'Wo das grosse Rad im Wasser stand und Holz gesägt wird, liegt das nächste Zeichen.' },
    { at: () => { const d = W.DORFER[0]; return new THREE.Vector3(d.x + Math.cos(d.a) * 30 + Math.sin(d.a) * 5, 0, d.z + Math.sin(d.a) * 30 - Math.cos(d.a) * 5); }, txt: 'Das älteste Lebewesen des Waldes kennt auch dieses Geheimnis.' },
    { at: () => TREAS.oldTree.clone().add(new THREE.Vector3(-4, 0, 2)), txt: 'Die Kiste liegt mitten auf dem Eis, wo die Wichtel Eishockey spielen.' }],
    chest: () => { const d = W.DORFER[1]; return new THREE.Vector3(d.x - Math.sin(d.a) * 14, 0, d.z + Math.cos(d.a) * 14); } },
];
const HUNT = { stone: null, chest: null, key: '' };
function huntCur() { S.hunts = S.hunts || {}; for (const h of HUNTS) { const i = S.hunts[h.id]; if (i !== undefined && i >= 0) return [h, i]; } return null; }
function huntMarkers() { const c = huntCur(); const key = c ? c[0].id + c[1] : ''; if (key === HUNT.key) return; HUNT.key = key; if (HUNT.stone) { village.remove(HUNT.stone); HUNT.stone = null; } if (HUNT.chest) { village.remove(HUNT.chest); HUNT.chest = null; } if (!c) return; const [h, i] = c;
  if (i < h.clues.length) { const p = h.clues[i].at(); const s = new THREE.Mesh(new THREE.DodecahedronGeometry(.45), new THREE.MeshStandardMaterial({ color: 0x6a6a72, roughness: .9, emissive: 0x2a6aff, emissiveIntensity: .25 })); s.scale.set(1, .6, .8); s.position.set(p.x, W.H(p.x, p.z) + .1, p.z); village.add(s); HUNT.stone = s; }
  else { const p = h.chest(); const g = new THREE.Group(); const b = new THREE.Mesh(MD.roundBox(1.2, .7, .8, .06), new THREE.MeshStandardMaterial({ map: MD.T.wood, color: 0x8a5a2a })); b.position.y = .35; g.add(b); const lid = new THREE.Mesh(MD.roundBox(1.22, .3, .82, .06), b.material); lid.position.y = .8; g.add(lid); for (const s of [-.4, .4]) { const band = new THREE.Mesh(new THREE.BoxGeometry(.1, .75, .85), new THREE.MeshStandardMaterial({ color: 0xd8a62a, metalness: .9, roughness: .3 })); band.position.set(s, .38, 0); g.add(band); } g.position.set(p.x, W.H(p.x, p.z), p.z); g.traverse(o => { if (o.isMesh) o.castShadow = true; }); village.add(g); HUNT.chest = g; } }
function huntNear() { if (P.scene !== village) return null; huntMarkers(); const c = huntCur(); if (!c) return null; const [h, i] = c; if (h.rival && i === h.clues.length && !RAS.active) return null; if (h.night && !isNight()) { if (HUNT.stone) HUNT.stone.visible = false; if (HUNT.chest) HUNT.chest.visible = false; return null; } const p = i < h.clues.length ? (HUNT.stone && HUNT.stone.position) : (HUNT.chest && HUNT.chest.position); if (!p || Math.hypot(P.pos.x - p.x, P.pos.z - p.z) > 3.5) return null;
  if (i < h.clues.length) return { t: 'hspot', s: { fn: () => readHuntClue(h, i, p) }, label: '🔍 Hinweis lesen' };
  return { t: 'hspot', s: { fn: () => h.finish ? h.finish() : h.code ? relicLock(h) : claimHunt(h) }, label: h.finish ? '🕯️ Geheimen Eingang öffnen' : h.code ? '🔐 Runenschloss untersuchen' : '🗝️ Schatzkiste öffnen' };
}

function huntDifficulty(hunt) {
  if (hunt.reward >= 10000) return 'Expedition';
  if (hunt.reward >= 1000) return 'Abenteuer';
  return 'Leicht';
}

function readHuntClue(hunt, step, pos) {
  if (S.hunts[hunt.id] !== step) return;
  S.hunts[hunt.id] = step + 1;
  S.huntMilestones ||= {};
  // Use the highest rewarded step, so a retry or a reload cannot pay twice.
  const rewarded = S.huntMilestones[hunt.id] ?? step;
  const amount = step >= rewarded ? Math.min(500, Math.max(15, Math.floor(hunt.reward / (hunt.clues.length * 12)))) : 0;
  S.huntMilestones[hunt.id] = Math.max(rewarded, step + 1);
  if (hunt.rival && step + 1 === hunt.clues.length) startRasmus(pos, hunt.chest());
  if (amount) addCandy(amount);
  addXP(amount ? 20 : 1);
  sfx('rank');
  FX.emit(pos.clone().setY(pos.y + .5), 20, { speed: 2, life: 1, size: .3, glow: 1, color: 0x6ab8ff, grav: -1 });
  panel(`<h2>✨ ${hunt.n}</h2><p>Hinweis ${step + 1} von ${hunt.clues.length}${amount ? ' · +' + formatCandy(amount) + ' 🍬' : ''}</p><p class="say">«${hunt.clues[step].txt}»</p><button class="btn" data-close>Weiter suchen</button>`);
}

function claimHunt(hunt) {
  if (S.hunts[hunt.id] !== hunt.clues.length) return;
  S.hunts[hunt.id] = -1;
  S.huntsDone = (S.huntsDone || 0) + 1;
  if (hunt.rival) stopRasmus();
  addCandy(hunt.reward);
  addXP(hunt.code ? 500 : 100);
  fireworks();
  sfx('rank');
  huntEvent(hunt.id);
  panel(`<h2>🗝️ Schatz gefunden!</h2><p class="say">${hunt.n}: In der Kiste sind <b>${formatCandy(hunt.reward)} Zuckerstangen</b>!</p>${hunt.ending ? '<p>' + hunt.ending + '</p>' : '<p>Bei Gottfried gibt es weitere Schatzkarten.</p>'}<button class="btn" data-close>Juhuu!</button>`);
}

function formatCandy(amount) { return amount.toLocaleString('de-CH'); }

function relicLock(hunt) {
  const choices = RUNES.map((name, i) => ['❄️', '🔥', '👑', '🌙', '⭐', '💎'][i] + ' ' + name);
  const guide = hunt.reward < 45000 || S.huntGuide === true;
  const recorded = guide ? '<p class="say">Im Schatzbuch: ' + hunt.code.map(i => choices[i]).join(' → ') + '</p>' : '';
  const p = panel(`<h2>🔐 ${hunt.n}</h2><p>Drücke die Runen in der Reihenfolge der Wegsteine. Bei einem Fehler kannst du direkt nochmals eingeben.</p>${recorded}<p data-code aria-live="polite">0 / ${hunt.code.length}</p><div class="shop">${choices.map((name, i) => `<button class="buy" data-rune="${i}">${name}</button>`).join('')}</div><button class="btn ghost" data-close>Später</button>`);
  let step = 0;
  p.addEventListener('click', e => {
    const choice = e.target.closest('[data-rune]');
    if (!choice || S.hunts[hunt.id] !== hunt.clues.length) return;
    if (+choice.dataset.rune !== hunt.code[step]) {
      step = 0;
      sfx('fail');
      p.querySelector('[data-code]').textContent = 'Falsche Rune · erneut versuchen · 0 / ' + hunt.code.length;
      return;
    }
    step++;
    sfx('bell');
    p.querySelector('[data-code]').textContent = step + ' / ' + hunt.code.length;
    if (step === hunt.code.length) claimHunt(hunt);
  });
}
function huntEvent(id) { setTimeout(() => { if (id === 'see') { splash(P.pos, 60); CRASH.shake = .5; noiseBurst(.6, 300, .3); toast('🧊 KRACK! Das Eis bricht unter der Kiste! Schnell weg vom Ufer!', 4000); S.energy = Math.max(0, S.energy - 15); needs(); }
  if (id === 'raeuber') { GANG.fight = true; for (const a of [GANG.boss, ...GANG.men]) if (a && !a.caught && !a.inYard) { a.m.position.set(P.pos.x + (Math.random() - .5) * 16, 0, P.pos.z + (Math.random() - .5) * 16); a.m.position.y = W.H(a.m.position.x, a.m.position.z); } newsBanner('🦹 HINTERHALT! Rolfs Bande will das Gold ihrer Urgrossväter zurück!', 8); }
  if (id === 'merlin') { S.pw = S.pw || {}; const free = POWERS.filter(w => !S.pw[w[0]]); if (free.length) { const w = free[Math.floor(Math.random() * free.length)]; S.pw[w[0]] = 1; toast('✨ In Merlins Kiste liegt ein Zauber: ' + w[1] + ' gehört jetzt dir!', 5000); FX.emit(P.pos.clone().setY(P.pos.y + 1), 80, { speed: 4, life: 1.5, size: .35, glow: 1, color: 0xb070ff, grav: -1 }); save(); } } }, 1800); }
function huntPanel() {
  S.hunts ||= {};
  const current = huntCur();
  const p = panel(`<h2>📜 Schatzbuch</h2><p class="say">Kleine Schätze sind schnell zu finden. Expeditionen haben mehr Etappen und grössere Truhen.</p><button class="btn" data-deep>🕯️ Tiefenstadt · 10 Milliarden</button><button class="btn" data-daily>${S.dailyChestClaim === today() ? '🎁 Tagesfund abgeholt' : '🎁 Tagesfund · 250 🍬'}</button><button class="btn ghost" data-guide>Hilfe bei Expeditionen ${S.huntGuide === true ? 'ausschalten' : 'einschalten'}</button><button class="btn ghost" data-museum>🏛️ Kabinett der Funde</button><div class="shop">${[...HUNTS].sort((a, b) => a.reward - b.reward).map(hunt => {
    const step = S.hunts[hunt.id];
    const done = step === -1, active = step >= 0;
    const locked = hunt.requires?.some(id => S.hunts[id] !== -1);
    const status = done ? '✅ gefunden' : active ? 'läuft' : formatCandy(hunt.reward) + ' 🍬';
    return `<button class="buy ${done ? 'on' : ''}" data-h="${hunt.id}" ${done || locked || (current && !active) ? 'disabled' : ''}>${hunt.n} · ${status}<small>${huntDifficulty(hunt)} · ${hunt.clues.length} Hinweise</small>${locked ? '<small>Erst die drei Runenschätze am Nordrand finden</small>' : ''}</button>`;
  }).join('')}</div>${current ? '<button class="btn ghost" data-drop>Aktuelle Suche abbrechen</button>' : ''}<button class="btn ghost" data-close>Zu</button>`, 'wide');
  p.querySelector('[data-deep]').onclick = CITY.deepGuide;
  p.querySelector('[data-daily]').onclick = () => {
    if (S.dailyChestClaim === today()) return toast('Morgen gibt es einen neuen Tagesfund.');
    S.dailyChestStart = today();
    save();
    refreshDailyChest();
    closePanel();
    toast('🎁 Tagesfund gestartet. Folge dem Kompass bei deinem nächsten Besuch im Dorf.');
  };
  p.querySelector('[data-museum]').onclick = MYSTERIES.museum;
  p.querySelector('[data-guide]').onclick = () => { S.huntGuide = S.huntGuide !== true; save(); huntPanel(); };
  p.querySelector('[data-drop]')?.addEventListener('click', () => {
    delete S.hunts[current[0].id];
    stopRasmus();
    huntMarkers();
    save();
    huntPanel();
  });
  p.addEventListener('click', e => {
    const button = e.target.closest('[data-h]');
    if (!button || button.disabled) return;
    const hunt = HUNTS.find(x => x.id === button.dataset.h);
    S.hunts[hunt.id] ??= 0;
    const step = S.hunts[hunt.id];
    save();
    HUNT.key = '?';
    const hint = step === 0 ? hunt.start : hunt.clues[Math.min(step, hunt.clues.length) - 1].txt;
    const records = hunt.clues.slice(0, step);
    panel(`<h2>${hunt.n}</h2><p class="say">«${hint}»</p>${records.length ? '<details><summary>Gelesene Hinweise</summary><ol>' + records.map(c => '<li>' + c.txt + '</li>').join('') + '</ol></details>' : ''}<button class="btn" data-close>Los!</button>`);
  });
}

// ================= Überall einbrechen: Läden, Rathaus, Post, Wohnhäuser =================
const LOOTSPOT = { rathaus: ['🏛️ Rathaus-Tresor knacken', 200, 2, 3], post: ['📦 Geschenkpakete durchwühlen', 60, 1, 2] };
function nightLoot(d) { if (!isNight() || !IN || ['home', 'polizei', 'vault', 'palast', 'bank', 'juwelier', 'mall'].includes(d.id) || d.estate) return; const lv = LOOTSPOT[d.id] || [/^[nh]\d/.test(d.id) ? '🗄️ Sachen durchsuchen' : '💰 Kasse ausräumen', /^[nh]\d/.test(d.id) ? 35 : 70, 1, 2];
  addSecurity(IN, lv[2]); IN.sec.active = true; IN.sec.alarm = false; IN.sec.noise = 0; if (!IN.spots) IN.spots = []; IN.spots = IN.spots.filter(s => s.act !== 'nloot'); IN.spots.push({ pos: IN.station.clone(), label: lv[0], act: 'nloot', loot: lv[1], stars: lv[3] }); if (IN.owner) { IN.owner.sleepIn = /^[nh]\d/.test(d.id); IN.owner.m.visible = IN.owner.sleepIn; }
  toast('🌙 Du bist nachts eingebrochen! Schleich langsam (nicht rennen), sonst ' + (/^[nh]\d/.test(d.id) ? 'wacht jemand auf' : 'hört dich jemand') + '. Achtung: Laser!', 5000); }
function nightLootAct(s) { const loot = Math.round(s.loot * (S.tools && S.tools.brecheisen ? 1.5 : 1)); breakInQuick(loot, s.stars, IN.door.name); s.act = 'done'; s.label = '✔️ Schon ausgeräumt'; }
function breakInQuick(loot, stars, where) { let n = 0, need = S.tools && S.tools.dietrich ? 3 : 7; const p = panel(`<h2>🦹 ${where}</h2><p>Tippe ${need}-mal, um alles einzupacken. Leise!</p><button class="btn" data-b>🤫 Einpacken (0/${need})</button><button class="btn ghost" data-close>Lieber nicht</button>`); p.querySelector('[data-b]').onclick = () => { n++; p.querySelector('[data-b]').textContent = '🤫 Einpacken (' + n + '/' + need + ')'; if (IN.sec) IN.sec.noise = (IN.sec.noise || 0) + (S.tools && S.tools.schuhe ? 2 : 4); if (n >= need) { closePanel(); addCandy(loot); S.loot = (S.loot || 0) + loot; toast('💰 Beute: ' + loot + ' 🍬! Jetzt leise raus …', 2500); if (Math.random() < .35 || (IN.sec && IN.sec.noise > 60)) { crime(stars, 'Einbruch in ' + where, 0); } save(); } }; }
// Schleichen und Lärm
function updateNoise(dt) { const sc = IN && IN.sec; if (!sc || !sc.active || sc.alarm) { const e = $('#noiseHud'); if (e) e.remove(); return; } const v = P.vel ? Math.hypot(P.vel.x, P.vel.z) : 0; const run = v > 4.5; sc.noise = Math.max(0, (sc.noise || 0) + (run ? dt * (S.tools && S.tools.schuhe ? 14 : 28) : -dt * 6)); let e = $('#noiseHud'); if (!e) { e = document.createElement('div'); e.id = 'noiseHud'; e.style.cssText = 'position:fixed;top:120px;left:50%;transform:translateX(-50%);z-index:30;width:200px;background:#000a;border-radius:10px;padding:5px 10px;color:#fff;font:700 .8rem system-ui;pointer-events:none'; document.body.appendChild(e); } e.innerHTML = '🤫 Lärm<div style="height:8px;background:#ffffff22;border-radius:5px;overflow:hidden"><i style="display:block;height:100%;width:' + Math.min(100, sc.noise) + '%;background:' + (sc.noise > 70 ? '#ff4a4a' : sc.noise > 40 ? '#ffd24a' : '#6ad08a') + '"></i></div>';
  if (sc.noise >= 100) { sc.alarm = true; if (IN.owner && IN.owner.sleepIn) { IN.owner.m.visible = true; say(IN.owner, 'HILFE! EIN EINBRECHER!'); } noiseBurst(.4, 1800, .3); crime(IN.door && IN.door.id === 'palast' ? 5 : 3, 'Jemand hat dich gehört'); } }
// Werkzeug im Waffenladen
const TOOLS = [['dietrich', '🗝️ Dietrich', 80, 'Schlösser und Tresore gehen viel schneller auf'], ['schuhe', '🥿 Schleich-Schuhe', 60, 'Halb so viel Lärm beim Rennen und Einpacken'], ['maske', '🎭 Maske', 50, 'Niemand erkennt dich: kein Fahndungsplakat, ein Stern weniger'], ['brecheisen', '🔧 Brecheisen', 70, '50 % mehr Beute bei Einbrüchen'], ['glas', '🔵 Glasschneider', 90, 'Vitrinen ohne Alarm öffnen']];
function toolPanel() { S.tools = S.tools || {}; const p = panel(`<h2>🧰 Einbruch-Werkzeug</h2><p class="say">«Pssst … das hast du nicht von mir.»</p><div class="shop">${TOOLS.map(t => `<button class="buy ${S.tools[t[0]] ? 'on' : ''}" data-t="${t[0]}" ${S.tools[t[0]] ? 'disabled' : ''}>${t[1]} · ${S.tools[t[0]] ? 'hast du' : t[2] + ' 🍬'}<small>${t[3]}</small></button>`).join('')}</div><button class="btn ghost" data-close>Zu</button>`);
  p.addEventListener('click', e => { const b = e.target.closest('[data-t]'); if (!b || b.disabled) return; const t = TOOLS.find(x => x[0] === b.dataset.t); if (S.candy < t[2]) { toast('Zu wenig Zuckerstangen.'); return; } addCandy(-t[2]); S.tools[t[0]] = 1; sfx('rank'); save(); toolPanel(); }); }
// Zeugen und Fahndungsplakat
function posterOn() { return S.poster && S.poster.until > Date.now() && S.poster.costume === (S.costume || ''); }
function updateWitness(dt) { if (!posterOn() || CR.wanted || P.scene !== village || P.mode !== 'walk' || jailLeft() > 0 || (S.witT || 0) > Date.now()) return; if (Math.random() > dt * .05) return; S.witT = Date.now() + 240000; const n = npcs.find(x => x.m.visible && x.m.position.distanceTo(P.pos) < 6); if (n) { say(n, 'He! Du bist doch der vom Fahndungsplakat!'); crime(1, 'Erkannt vom Fahndungsplakat'); } }
// Gericht nach der Verhaftung
function court(stars, fine, cb) { const by = ['Richterin Gerda', 'Richter Hubertus'][stars % 2]; const yrs = Math.min(4, 1 + Math.ceil(stars / 2)); const p = panel(`<h2>⚖️ Gerichtsverhandlung</h2><p class="say">«${by}: Der Angeklagte ${S.name || 'Wichtel'} wird beschuldigt: ${S.lastCrime || 'Unfug'} (${stars} Sterne).${posterOn() ? ' Zeugen haben dich erkannt!' : ''}»</p><div class="shop"><button class="buy" data-g="schuld">🙇 «Ich war es. Es tut mir leid.» <small>Mildere Strafe: ${Math.max(1, yrs - 1)} Minuten</small></button><button class="buy" data-g="nein">🙅 «Ich war es nicht!» <small>Wenn sie dir nicht glauben: ${Math.min(4, yrs + 1)} Minuten</small></button><button class="buy" data-g="anwalt">👔 Anwalt nehmen (80 🍬) <small>Gute Chance auf Freispruch</small></button></div>`);
  p.addEventListener('click', e => { const b = e.target.closest('[data-g]'); if (!b) return; const g = b.dataset.g; let min = yrs; if (g === 'schuld') min = Math.max(1, yrs - 1); if (g === 'nein') min = Math.random() < .25 ? 0 : Math.min(4, yrs + 1); if (g === 'anwalt') { if (S.candy < 80) { toast('Du hast keine 80 🍬 für einen Anwalt.'); return; } addCandy(-80); min = Math.random() < .6 ? 0 : 1; } closePanel(); if (!min) { toast('⚖️ FREISPRUCH! Du darfst gehen.', 3500); sfx('rank'); P.mode = 'walk'; return; } toast('⚖️ Urteil: ' + min + ' Minuten Gefängnis.', 3500); cb(min * 60); }); }
// Bommels Luxus: Sportwagen, Roller, Pool
function luxuryCars() { if (!MAYOR.g || MAYOR.cars) return; MAYOR.cars = 1; const mk = (col) => { const c = new THREE.Group(), M = (x, o = {}) => new THREE.MeshStandardMaterial({ color: x, roughness: .25, metalness: .6, ...o }); const b = new THREE.Mesh(MD.roundBox(1.9, .55, 4.2, .25), M(col)); b.position.y = .45; c.add(b); const cab = new THREE.Mesh(MD.roundBox(1.5, .4, 1.6, .2), M(0x111820, { roughness: .05 })); cab.position.set(0, .85, -.3); c.add(cab); const sp = new THREE.Mesh(new THREE.BoxGeometry(1.8, .08, .4), M(0x111111)); sp.position.set(0, .95, -1.9); c.add(sp); for (const a of [-1, 1]) for (const z of [-1.4, 1.4]) { const w = new THREE.Mesh(new THREE.CylinderGeometry(.33, .33, .28, 16), M(0x111111)); w.rotation.z = Math.PI / 2; w.position.set(a * .95, .33, z); c.add(w); } return c; };
  const ry = Math.atan2(-PALACE.x, -PALACE.z); [[0xd81a1a, -6], [0xf2d21a, -2], [0x2a2a2a, 2]].forEach(([col, s], i) => { const c = mk(col); const v = new THREE.Vector3(s, 0, 17.5).applyAxisAngle(new THREE.Vector3(0, 1, 0), ry); const x = PALACE.x + v.x, z = PALACE.z + v.z; c.position.set(x, W.H(x, z), z); c.rotation.y = ry + Math.PI / 2; village.add(c); VEH.list.push({ k: 'sport', m: c, home: [x, z, ry], bommel: 1, name: ['Ferrari', 'Lamborghini', 'Sportwagen'][i] }); }); }

VEHT.sport = { n: '🏎️ Sportwagen', max: 32, acc: 16, turn: 2.2, r: 1.2 }; VEHT.auto = { n: '🚗 Auto', max: 20, acc: 10, turn: 2, r: 1.2 };
setTimeout(() => { if (mayorLv() >= 2) luxuryCars(); }, 50);
function civCar(col) { const c = policeCar(); c.traverse(m => { if (m.isMesh && m.material && m.material.color) { const h = m.material.color.getHex(); if (h === 0xf2f2f2 || h === 0x1a3a8a) { m.material = m.material.clone(); m.material.color.setHex(col); } } }); c.userData.lb.forEach(l => l.visible = false); c.userData.lb = null; return c; }
[[0x2a8a4a, NEU.mall.x - 26, NEU.mall.z - 10], [0x8a2a9a, NEU.mall.x + 24, NEU.mall.z - 13], [0x3a6ad8, 30, -6]].forEach(([col, x, z]) => { const c = civCar(col); c.position.set(x, W.H(x, z), z); c.rotation.y = Math.PI / 2; village.add(c); VEH.list.push({ k: 'auto', m: c, home: [x, z, 0], civ: 1 }); });
{ const x = 10, z = -13; const st = hutMesh({ w: 3, d: 2, h: 2.4, col: 0x1a1a3a, roof: 0xc4161c, sign: 'Feuerwerk', door: 0x1a1a1a }); placeProp(st, new THREE.Vector3(x, 0, z), 3, 2, 2.4); FW.stand = new THREE.Vector3(x, 0, z); }
function fwNear() { if (P.scene !== village || !FW.stand) return null; if (Math.hypot(P.pos.x - FW.stand.x, P.pos.z - FW.stand.z) < 3.2) return { t: 'hspot', s: { fn: fwShop }, label: '🎆 Feuerwerk-Stand' }; return null; }

// ================= Dorf-Meisterschaften in Eisfels =================
function champNear() { if (P.scene !== village) return null; const d = W.DORFER[1], x = d.x - Math.sin(d.a) * 14 + 9, z = d.z + Math.cos(d.a) * 14; if (Math.hypot(P.pos.x - x, P.pos.z - z) < 4) return { t: 'hspot', s: { fn: champPanel }, label: '🏆 Dorf-Meisterschaften' }; return null; }
function champPanel() { S.cups = S.cups || {}; const p = panel(`<h2>🏆 Dorf-Meisterschaften</h2><p class="say">«Wichteldorf gegen Tannenbach, Eisfels und Lichterhof! Wer holt den Pokal?»</p><div class="shop"><button class="buy" data-c="hockey">🏒 Eishockey-Penaltyschiessen ${S.cups.hockey ? '🏆' : ''}<small>5 Schüsse aufs Tor, triff die Lücke</small></button><button class="buy" data-c="sb">❄️ Schneeball-Turnier ${S.cups.sb ? '🏆' : ''}<small>Team-Schneeballschlacht</small></button><button class="buy" data-c="lauf">⛸️ Eisschnelllauf ${S.cups.lauf ? '🏆' : ''}<small>4 Runden ums Feld, so schnell wie möglich</small></button></div><button class="btn ghost" data-close>Zu</button>`);
  p.addEventListener('click', e => { const b = e.target.closest('[data-c]'); if (!b) return; const c = b.dataset.c; if (c === 'hockey') hockey(); if (c === 'sb') { closePanel(); if (typeof sbStart === 'function') { sbStart(); CHAMP.sb = 1; } } if (c === 'lauf') { closePanel(); speedSkate(); } }); }
const CHAMP = {};
function cupWin(k, n) { S.cups = S.cups || {}; const first = !S.cups[k]; S.cups[k] = 1; addCandy(first ? 150 : 30); addXP(first ? 80 : 10); fireworks(); sfx('rank'); newsBanner('🏆 ' + (S.name || 'Du') + ' gewinnt die Meisterschaft: ' + n + '!', 8); save(); }
function hockey() { let shot = 0, goals = 0, x = 0, dir = 1, gap = Math.random() * 60 + 20; const p = panel(`<h2>🏒 Penaltyschiessen</h2><p>Der Torwart bewegt sich. Schiess, wenn der Puck genau vor der Lücke ist!</p><div style="position:relative;height:56px;background:#cfeaff22;border-radius:10px;margin:10px 0;overflow:hidden"><div id="hkG" style="position:absolute;top:0;bottom:0;width:30%;background:#c4161c88;border-radius:8px"></div><div id="hkP" style="position:absolute;bottom:6px;width:22px;height:22px;border-radius:50%;background:#111"></div></div><button class="btn" id="hkS" style="font-size:1.3rem">🏒 Schuss!</button><p id="hkR">0 / 0</p>`); let gx = 30, gd = 1;
  const iv = setInterval(() => { if (!$('#hkP')) { clearInterval(iv); return; } x += dir * 2.6; if (x > 100 || x < 0) dir *= -1; gx += gd * (1 + shot * .3); if (gx > 70 || gx < 0) gd *= -1; $('#hkP').style.left = 'calc(' + Math.max(0, Math.min(100, x)) + '% - 11px)'; $('#hkG').style.left = gx + '%'; }, 16);
  p.querySelector('#hkS').onclick = () => { shot++; const blocked = x >= gx - 3 && x <= gx + 33; if (!blocked) { goals++; tone(660, .2, 'square', .05); } else tone(150, .3, 'sawtooth', .05); $('#hkR').textContent = (blocked ? '🧤 Gehalten! ' : '🥅 TOR! ') + goals + ' / ' + shot; if (shot >= 5) { clearInterval(iv); const win = goals >= 4; p.innerHTML = `<h2>🏒 Ergebnis</h2><p class="say">${goals} von 5 Toren. ${win ? 'Du bist Eishockey-Meister!' : 'Eisfels gewinnt diesmal. Nochmals?'}</p><button class="btn" data-close>OK</button>`; if (win) cupWin('hockey', 'Eishockey'); } }; }
function speedSkate() { const d = W.DORFER[1], cx = d.x - Math.sin(d.a) * 14, cz = d.z + Math.cos(d.a) * 14; const pts = [[-7, -4], [7, -4], [7, 4], [-7, 4]].map(([a, b]) => { const x = cx + Math.cos(d.a) * a - Math.sin(d.a) * b, z = cz + Math.sin(d.a) * a + Math.cos(d.a) * b; return { x, z, m: jobMarker(x, z, 0x6ad0ff) }; }); CHAMP.skate = { pts, i: 0, lap: 0, t: 0 }; toast('⛸️ Los! Lauf 4 Runden um die blauen Marken!', 3000); }
function updateChamp(dt) { const C = CHAMP.skate; if (C) { C.t += dt; const p = C.pts[C.i]; if (Math.hypot(P.pos.x - p.x, P.pos.z - p.z) < 3) { C.i = (C.i + 1) % 4; sfx('coin'); if (C.i === 0) { C.lap++; toast('⛸️ Runde ' + C.lap + ' / 4 · ' + C.t.toFixed(1) + ' s', 1500); if (C.lap >= 4) { for (const q of C.pts) village.remove(q.m); CHAMP.skate = null; const best = S.skateBest || 999; if (C.t < best) S.skateBest = C.t; if (C.t < 60) cupWin('lauf', 'Eisschnelllauf'); else toast('⏱️ ' + C.t.toFixed(1) + ' s. Für den Pokal brauchst du unter 60 s!', 4000); save(); } } } if (C && C.t > 240) { for (const q of C.pts) village.remove(q.m); CHAMP.skate = null; } }
   }
// ================= Nacht-Wunder: Polarlicht und Sternschnuppen =================
const NW = { aur: null, t: 60, star: null };
function updateNight(dt) { if (P.scene !== village) return; const night = isNight();
  if (night && !NW.aur && (S.day0 || 0) + 1) { const g = new THREE.Group(); for (let i = 0; i < 3; i++) { const geo = new THREE.PlaneGeometry(260, 40, 40, 1); const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: [0x40ff90, 0x40c0ff, 0xb060ff][i], transparent: true, opacity: .16, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending })); m.position.set(0, 120 + i * 12, -160 + i * 30); m.rotation.x = -.2; g.add(m); } village.add(g); NW.aur = g; }
  if (!night && NW.aur) { village.remove(NW.aur); NW.aur = null; }
  if (NW.aur) { NW.aur.position.set(P.pos.x, 0, P.pos.z); NW.aur.children.forEach((m, i) => { const pa = m.geometry.attributes.position; for (let k = 0; k < pa.count; k++) { const x = pa.getX(k); pa.setZ(k, Math.sin(x * .03 + T * .4 + i) * 14); } pa.needsUpdate = true; m.material.opacity = .1 + Math.sin(T * .3 + i) * .06; }); }
  if (night) { NW.t -= dt; if (NW.t <= 0 && !NW.star) { NW.t = 50 + Math.random() * 60; const s = new THREE.Mesh(new THREE.CylinderGeometry(.05, .5, 14, 6), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .9 })); const a = Math.random() * 6.28; s.position.set(P.pos.x + Math.cos(a) * 80, 90, P.pos.z + Math.sin(a) * 80); s.rotation.z = 1.1; village.add(s); NW.star = { s, t: 4 }; toast('🌠 Eine Sternschnuppe! Schnell, wünsch dir was!', 3500); wishBtn(true); } }
  if (NW.star) { NW.star.t -= dt; NW.star.s.position.x += dt * 40; NW.star.s.position.y -= dt * 18; NW.star.s.material.opacity = NW.star.t / 4; if (NW.star.t <= 0) { village.remove(NW.star.s); NW.star = null; wishBtn(false); } } }
function wishBtn(on) { let b = $('#wishB'); if (!on) { if (b) b.remove(); return; } if (b) return; b = document.createElement('button'); b.id = 'wishB'; b.className = 'btn'; b.textContent = '🌠 Wünschen!'; b.style.cssText = 'position:fixed;top:120px;left:50%;transform:translateX(-50%);z-index:40'; document.body.appendChild(b);
  b.onclick = () => { wishBtn(false); const g = [['🍬', 50], ['💎', 0], ['⚡', 0]][Math.floor(Math.random() * 3)]; if (g[0] === '🍬') addCandy(50); if (g[0] === '💎') { S.jewels = S.jewels || {}; S.jewels.diamant = (S.jewels.diamant || 0) + 1; } if (g[0] === '⚡') { S.energy = 100; needs(); } S.wishes = (S.wishes || 0) + 1; sfx('rank'); fireworks(); toast('✨ Dein Wunsch geht in Erfüllung: ' + (g[0] === '🍬' ? '+50 Zuckerstangen!' : g[0] === '💎' ? 'ein Diamant!' : 'volle Energie!'), 3500); save(); }; }
// ================= Spion: Geheimtreffen Rolf + Bommel fotografieren =================
const SPY = { on: null, t: 300 };
function updateSpy(dt) { if (S.mayorDown || P.scene !== village) return; if (!SPY.on) { SPY.t -= dt; if (SPY.t <= 0 && isNight() && GANG.boss && !GANG.boss.caught) { SPY.t = 600; const gp = MAYOR.gatePos; const r = mkActor({ coat: 0x1a1a1a, hat: 0x3a1a1a, beard: true, mask: 1 }, gp.x + 2, gp.z + 1, { name: 'Räuber Rolf' }); const b = mkActor({ coat: 'coatRed', hat: 0x1f1f1f, beard: true }, gp.x - 2, gp.z - 1, { name: 'Bürgermeister Bommel' }); r.m.rotation.y = Math.atan2(-4, -2); b.m.rotation.y = Math.atan2(4, 2); SPY.on = { r, b, t: 90, i: 0, st: 2 }; if (S.phone) toast('📱 Geheime Nachricht vom Geheimclub: «Heute Nacht treffen sich zwei Gestalten am Palasttor. Mach ein Foto!»', 6000); } return; }
  const O = SPY.on; O.t -= dt; tickA(O.r, dt, { talk: true }); tickA(O.b, dt, { talk: true }); O.st -= dt; if (O.st <= 0) { O.st = 4; const L = [['b', 'Hast du das Gold vom Juwelier?'], ['r', 'Klar, Boss. Die Hälfte für dich, wie immer.'], ['b', 'Hehehe. Und die Polizei schicke ich in den Wald.'], ['r', 'Und der kleine Wichtel, der rumschnüffelt?'], ['b', 'Den lasse ich verhaften. Niemand hält Bommel auf!']][O.i % 5]; sayA(L[0] === 'b' ? O.b : O.r, L[1], 3.8); O.i++; }
  if (O.t <= 0) { village.remove(O.r.m); village.remove(O.b.m); CH.forget(O.r.m); CH.forget(O.b.m); SPY.on = null; } }
function spyPhoto() { const O = SPY.on; if (!O) { toast('📸 Klick! Ein schönes Foto … aber nichts Verdächtiges drauf.', 2500); return; } const d = P.pos.distanceTo(O.b.m.position); if (d > 30) { toast('📸 Zu weit weg! Geh näher ran (aber nicht zu nah …)', 2500); return; } if (d < 6) { sayA(O.b, 'WER IST DA?! Securitys!'); crime(2, 'Beim Spionieren erwischt'); return; } S.ev3 = 1; addXP(60); addCandy(100); sfx('rank'); FX.emit(P.pos.clone().setY(P.pos.y + 1.5), 30, { speed: 3, life: .3, size: .6, glow: 1, color: 0xffffff, grav: 0 }); panel(`<h2>📸 Beweisfoto!</h2><p class="say">Auf dem Foto: Bürgermeister Bommel nimmt von Räuber Rolf einen Sack Gold. Das ist der Beweis für alles! Der Geheimclub zahlt dir 100 🍬.</p><button class="btn" data-close>Super!</button>`); save(); }
// ================= Haustier-Tricks mit Nutzen =================
function petSkill() { const k = S.pet; if (k === 'hund') { const tg = CR.heist && CR.heist.crew.find(a => !a.caught) || (CR.clues[0] ? { m: { position: new THREE.Vector3(CR.clues[0].x, 0, CR.clues[0].z) } } : null) || (TREAS.stones[(S.tclues || []).length] ? { m: { position: TREAS.stones[(S.tclues || []).length].position } } : null); if (!tg) { toast('🐶 Bello schnüffelt … aber findet keine Spur.', 2500); return; } const d = tg.m.position.clone().sub(P.pos), dist = d.length(), dirs = ['Norden', 'Nordosten', 'Osten', 'Südosten', 'Süden', 'Südwesten', 'Westen', 'Nordwesten']; const a = (Math.atan2(d.x, -d.z) / (Math.PI * 2) * 8 + 8.5 | 0) % 8; sfx('bark'); toast('🐶 Wuff! Die Spur führt nach ' + dirs[a] + ', ' + Math.round(dist) + ' m weit.', 4500); }
  else if (k === 'katze') { S.catKey = 1; toast('🐱 Mimi bringt dir einen kleinen goldenen Schlüssel … von wo hat sie den? (Bommels Tresor geht jetzt leichter auf!)', 5000); }
  else if (k === 'pinguin') { GEAR.boostT = Math.max(GEAR.boostT || 0, 20); toast('🐧 Pingu zeigt dir, wie man auf dem Bauch rutscht: 20 s Turbo!', 3500); }
  else if (k === 'rentier') { S.energy = 100; needs(); toast('🦌 Rudis rote Nase leuchtet so warm … Energie voll!', 3000); } save(); }

{ const cd = new THREE.Mesh(new THREE.BoxGeometry(1.4, 1, .2), new THREE.MeshStandardMaterial({ map: MD.T.wood, color: 0x5a4030, roughness: 1 })); cd.position.set(-38, W.H(-38, -24) + .3, -24); cd.rotation.x = -1.1; village.add(cd); }
{ const v = new THREE.Vector3(0, 0, 9).applyAxisAngle(new THREE.Vector3(0, 1, 0), Math.atan2(-PALACE.x, -PALACE.z)); const pos = new THREE.Vector3(PALACE.x + v.x, 0, PALACE.z + v.z); pos.y = W.H(pos.x, pos.z); V.doors.push({ id: 'palast', name: 'Palast des Bürgermeisters', job: 'palast', x: PALACE.x, z: PALACE.z, ry: Math.atan2(-PALACE.x, -PALACE.z), far: 1, pos }); }
{ const r = doorPos('rathaus'); const bx = r.x - 4.5, bz = r.z + 1; const bd = new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.6, .15), new THREE.MeshStandardMaterial({ map: signTex('Jobbörse'), roughness: .8 })); bd.position.set(bx, W.H(bx, bz) + 1.6, bz); bd.lookAt(0, bd.position.y, 0); village.add(bd); JOB.board = new THREE.Vector3(bx, 0, bz); }
function boardNear() { if (P.scene !== village || !JOB.board) return null; if (Math.hypot(P.pos.x - JOB.board.x, P.pos.z - JOB.board.z) < 2.2) return { t: 'hspot', s: { fn: jobPanel }, label: '💼 Jobbörse ansehen' }; return null; }
function newsBanner(txt, dur = 12) { let e = $('#newsB'); if (!e) { e = document.createElement('div'); e.id = 'newsB'; e.style.cssText = 'position:fixed;top:6px;left:50%;transform:translateX(-50%);z-index:40;background:linear-gradient(90deg,#a8141a,#e0301a);color:#fff;padding:7px 16px;border-radius:10px;font:800 .9rem system-ui;box-shadow:0 4px 14px #0007;max-width:92vw;text-align:center;pointer-events:none'; document.body.appendChild(e); } e.textContent = txt; e.style.display = 'block'; clearTimeout(e._t); e._t = setTimeout(() => e.style.display = 'none', dur * 1000); sfx('fail'); S.news = (S.news || []).slice(-19).concat([[today(), txt]]); }
// Polizei-Helikopter mit Suchscheinwerfer ab 5 Sternen
const HELI = { m: null };
function policeAirborne() {
  return P.scene===village&&(P.mode==='fly'||P.mode==='lifeTransport'&&TRANSPORT.ride()?.kind==='heli');
}
function updateHeli(dt) { if (HELI.cool > 0) HELI.cool -= dt; if (HELI.crash) { heliCrash(dt); return; } const airborne=policeAirborne(); const need = CR.wanted >= (airborne?3:5) && P.scene === village && !(HELI.cool > 0); if (need && !HELI.m) { HELI.hp = 8; HELI.fuel = 75; HELI.m = makeHeli(0x1a3a8a); HELI.m.position.set(P.pos.x + 60, 40, P.pos.z); village.add(HELI.m); const cone = new THREE.Mesh(new THREE.ConeGeometry(4, 30, 20, 1, true), new THREE.MeshBasicMaterial({ color: 0xfff6c0, transparent: true, opacity: .12, depthWrite: false, side: THREE.DoubleSide })); cone.position.y = -14; HELI.m.add(cone); const spot = new THREE.Mesh(new THREE.CircleGeometry(4, 24), new THREE.MeshBasicMaterial({ color: 0xfff6c0, transparent: true, opacity: .35, depthWrite: false })); spot.rotation.x = -Math.PI / 2; village.add(spot); HELI.spot = spot; toast('🚁 Der Polizei-Helikopter sucht dich! Versteck dich, warte bis ihm das Benzin ausgeht, oder triff ihn 8-mal!', 4500); }
  if (!need && HELI.m) { village.remove(HELI.m); village.remove(HELI.spot); HELI.m = null; }
  if (!HELI.m) return; const m = HELI.m, tgt = GEAR.invisT > 0 ? m.position.clone().add(new THREE.Vector3(Math.sin(T) * 10, 0, Math.cos(T) * 10)) : P.pos; const d = new THREE.Vector3(tgt.x - m.position.x, 0, tgt.z - m.position.z); const l = d.length(); if (l > 1) m.position.addScaledVector(d.normalize(), Math.min(l, (airborne?42:14)*dt)); m.position.y += ((airborne?P.pos.y+2.5:W.H(m.position.x, m.position.z)+17) - m.position.y) * Math.min(1, dt); m.rotation.y = Math.atan2(d.x, d.z) - Math.PI / 2; m.userData.rot.rotation.y += dt * 30; m.userData.tr.rotation.x += dt * 30; HELI.spot.position.set(m.position.x, W.H(m.position.x, m.position.z) + .1, m.position.z);  HELI.fuel -= dt; if (HELI.fuel <= 0) { toast('🚁 Dem Helikopter ist das Benzin ausgegangen. Er fliegt zurück!', 3000); village.remove(HELI.m); village.remove(HELI.spot); HELI.m = null; HELI.cool = 90; CR.wanted = Math.min(CR.wanted, 4); return; }
  const seen = !GEAR.invisT && Math.hypot(P.pos.x - m.position.x, P.pos.z - m.position.z) < 12 && !(P.mode === 'inside'); if (seen) CR.calmT = Math.max(0, CR.calmT - dt * .5);
  HELI.intercept=airborne&&!GEAR.invisT&&m.position.distanceTo(P.pos)<9?(HELI.intercept||0)+dt:0;
  if(HELI.intercept>2.5&&!(POW.schildT>0)){
    HELI.intercept=0;
    if(P.mode==='fly')land();else TRANSPORT.leave(true);
    arrest('Polizeihelikopter');
    return;
  }
  for (const b of balls) { if (b.userData.t > 0 && b.position.distanceTo(m.position.clone().setY(m.position.y + 1.3)) < 3.4) { b.userData.t = -1; HELI.hp--; FX.emit(b.position.clone(), 25, { speed: 4, life: .6, size: .25, glow: 1, color: 0xffd27a, grav: 4 }); sfx('fail'); if (HELI.hp > 0) toast('🚁 Treffer! Noch ' + HELI.hp, 1000); else { HELI.crash = 3; toast('💥 Helikopter getroffen! Er muss notlanden!', 3000); } } } }
function heliCrash(dt) { const m = HELI.m; if (!m) { HELI.crash = 0; return; } HELI.crash -= dt; m.position.y -= dt * 6; m.rotation.y += dt * 5; FX.emit(m.position.clone().setY(m.position.y + 1), 3, { speed: 1.5, life: 1.5, size: 1, color: 0x333333, grav: -3 }); if (HELI.crash <= 0 || m.position.y < W.H(m.position.x, m.position.z) + 1) { FX.emit(m.position.clone(), 120, { speed: 10, life: 1.2, size: .6, glow: 1, color: 0xff6a20, grav: 3 }); noiseBurst(.9, 200, .5); CRASH.shake = .6; village.remove(m); village.remove(HELI.spot); HELI.m = null; HELI.crash = 0; HELI.cool = 150; CR.wanted = Math.min(CR.wanted, 3); addXP(30); toast('🔥 Der Helikopter ist notgelandet. Die Polizei hat nur noch ' + CR.wanted + ' Sterne. Jetzt weg hier!', 4000); } }

// ================= Nordstern Center: Läden, Rolltreppen, Leute =================
let mallAnnT = 25;
const MALL_SAY = ['📢 Durchsage: Heute im Food-Court: Raclette für nur 10 Zuckerstangen!', '📢 Durchsage: Der kleine Wichtel mit der roten Mütze wird an der Info erwartet.', '📢 Durchsage: Im Kino läuft gleich «Der fliegende Wichtel». Hopp, hopp!', '📢 Durchsage: Neue Haustiere in der Zoohandlung im 1. Stock!', '📢 Durchsage: Die Spielhalle hat einen neuen Rekord-Automaten.'];
function updateMall(dt) {
  for (const c of IN.crowd || []) MD.animateWichtel(c.m, dt, c.spd || 0, c.guard ? { talk: P.pos.distanceTo(c.m.position) < 3 } : {});
  if (P.onG !== false) for (const e of IN.esc || []) if (Math.abs(P.pos.x - e.x) < .85 && P.pos.z < e.z0 + .6 && P.pos.z > e.z1 - .2) { P.pos.z += e.dir * e.sp * dt; if (Math.random() < dt * 2) sfx('step'); }
  mallAnnT -= dt; if (mallAnnT <= 0) { mallAnnT = 70; toast(MALL_SAY[Math.floor(Math.random() * MALL_SAY.length)], 4200); sfx('bell'); }
}
const KINO = { on: false, t: 0, seat: new THREE.Vector3() };
const SHOP_ITEMS = {
  wohn: {t:'Möbel für die Villa und dein Zuhause.',it:[['bett','🛏️ Gästebett',125,'m'],['sofa','🛋️ Lounge-Sofa',190,'m'],['kommode','🪵 Sideboard',160,'m']]},
  schreib: {t:'Mitbringsel fürs eigene Zuhause.',it:[['lampe','💡 Leselampe',95,'m'],['teppich','🧶 Winterteppich',110,'m']]},
  ausruestung: {t:'Ausrüstung für lange Winterwege.',it:[['ski','🎿 Tourenski',90,'s'],['skiJet','🌬️ Ski-Düsenrucksack',2800,'s'],['shoes','👟 Turbo-Turnschuhe',60,'s']]},

  supermarkt: { t: '«Willkommen im Supermarkt! Für den Kühlschrank oder gleich zum Essen.»', it: [['milch', '🥛 Milch', 2, 'f'], ['brot', '🍞 Brot', 2, 'f'], ['eier', '🥚 Eier', 2, 'f'], ['mehl', '🌾 Mehl', 1, 'f'], ['zucker', '🧂 Zucker', 1, 'f'], ['aepfel', '🍎 Äpfel', 2, 'f'], ['rueebli', '🥕 Rüebli', 1, 'f'], ['reis', '🍚 Reis', 2, 'f'], ['kaese', '🧀 Käse', 3, 'f'], ['chips', '🥔 Chips', 3, 'e', 18, 0], ['schoggi', '🍫 Schoggi', 3, 'e', 12, 12], ['banane', '🍌 Banane', 1, 'e', 10, 5], ['joghurt', '🥣 Joghurt', 2, 'e', 12, 4], ['sandwich', '🥪 Sandwich', 4, 'e', 28, 4], ['sushi', '🍣 Sushi', 7, 'e', 30, 6], ['apfelsaft', '🧃 Apfelsaft', 2, 'e', 6, 12], ['cola', '🥤 Wichtel-Cola', 3, 'e', 4, 25], ['gummi', '🐻 Gummibärchen', 2, 'e', 8, 15], ['glacepack', '🍨 Glace-Packung', 5, 'e', 20, 10], ['brezel', '🥨 Brezel', 2, 'e', 15, 3], ['pizza2', '🍕 Tiefkühl-Pizza', 6, 'e', 40, 0], ['nudeln', '🍝 Nudeln mit Sauce', 5, 'e', 35, 2], ['popcorn', '🍿 Popcorn', 3, 'e', 10, 8], ['mandarine', '🍊 Mandarinen', 2, 'e', 8, 8], ['nuss', '🥜 Nüsse', 2, 'e', 12, 6], ['wurst2', '🌭 Wienerli', 3, 'e', 20, 2], ['kuchen', '🎂 Geburtstagskuchen', 9, 'e', 45, 15]] },
  cafe: { t: '«Grüezi im Café Flocke! Frisch aus dem Ofen.»', it: [['gipfeli', '🥐 Gipfeli', 3, 'e', 20, 5], ['schoggi2', '☕ Heisse Schoggi', 4, 'e', 10, 20], ['torte', '🍰 Schwarzwäldertorte', 7, 'e', 35, 10], ['grittibaenz', '🧑‍🍳 Grittibänz', 4, 'e', 25, 5]] },
  apotheke: { t: '«Hier gibt es alles, damit du gesund und fit bleibst.»', it: [['bonbon', '🍬 Hustenbonbons', 3, 'e', 0, 15], ['vitamin', '💊 Vitamine', 8, 'e', 0, 40], ['tee', '🍵 Kräutertee', 4, 'e', 5, 25], ['pflaster', '🩹 Pflaster mit Rentieren', 2, 'x']] },
  elektronik: { t: '«Die neusten Geräte! Das Wichtel-Handy ist der Renner.»', it: [['phone', '📱 Wichtel-Handy', 80, 'p'], ['tv', '📺 Fernseher (für dein Haus)', 60, 'm'], ['konsole', '🎮 Spielkonsole (für dein Haus)', 70, 'm'], ['lautsprecher', '🔊 Musikbox (für dein Haus)', 30, 'm']] },
  sport: { t: '«Für schnelle Wichtel! Damit bist du überall flinker.»', it: [['shoes', '👟 Turbo-Turnschuhe (+15 % Tempo)', 60, 's'], ['skates', '⛸️ Schlittschuhe (doppelt so schnell auf dem Eis)', 40, 's'], ['ski', '🎿 Ski (schneller im Tiefschnee)', 90, 's'], ['skiJet','🎿 Düsenrucksack für Ski (+28 % auf Schnee)', 2800, 's']] },
  buecher: { t: '«Bücher machen schlau! Jedes Buch gibt Erfahrung.»', it: [['comic', '📗 Comic «Wichtel-Man»', 10, 'b', 20], ['raetsel', '📘 Rätselbuch', 12, 'b', 25], ['legende', '📜 «Die Legende vom Nordstern-Schatz»', 25, 'b', 30]] },
  zoo: { t: '«Unsere Tiere suchen ein Zuhause. Sie folgen dir überall hin!»', it: [['katze', '🐱 Katze', 60, 't'], ['hund', '🐶 Hund', 80, 't'], ['pinguin', '🐧 Pinguin', 120, 't'], ['rentier', '🦌 Rentier-Baby', 200, 't'], ['futter', '🍖 Tierfutter (5 Portionen)', 10, 'pf']] },
};
function mallShop(id) {
  const aliases={bakeryNew:'food',jetsNew:'sport',furnitureNew:'wohn',giftsNew:'schreib',sweetsNew:'supermarkt',outdoorNew:'ausruestung',winterFood:'food',fashionNew:'kleider',arcadeNew:'arcade',jewelsNew:'juwel'};
  const original=id;
  id=aliases[id]||id;
  if (id === 'kleider') return kleiderPanel(false); if (id === 'toys') return toysPanel(); if (id === 'food') return foodPanel(); if (id === 'juwel') return jewelPanel();
  if (id === 'info') { panel(`<h2>ℹ️ Nordstern Center</h2><p class="say">«Grüezi! Hier findest du alles:»</p><p><b>Erdgeschoss:</b> 🛒 Supermarkt · 💊 Apotheke · 📱 Elektronik · ⛷️ Sport · 🧸 Spielwaren · 👕 Mode & Kostüme · ☕ Café · 📚 Bücher · 🏧 Bankomat<br><b>1. Stock (Rolltreppe):</b> 🍕 Food-Court · 🐾 Zoohandlung · 🕹️ Spielhalle · 🎬 Kino · 💎 Schmuck</p><button class="btn" data-close>Danke!</button>`); return; }
  if (id === 'kino') { const k = IN.shops.kino; const p = panel(`<h2>🎬 Kino</h2><p class="say">«Heute: <b>Der fliegende Wichtel</b>. Ein Ticket kostet 6 🍬, Popcorn inklusive!»</p><button class="btn" data-k>🎟️ Ticket kaufen und schauen</button><button class="btn ghost" data-close>Nein danke</button>`); p.querySelector('[data-k]').onclick = () => { if (S.candy < 6) { toast('Zu wenig Zuckerstangen.'); return; } addCandy(-6); closePanel(); const v = new THREE.Vector3(0, 0, .4).applyAxisAngle(new THREE.Vector3(0, 1, 0), k.ry); KINO.seat.set(k.cx + v.x, k.y0, k.cz + v.z); KINO.on = true; P.pos.copy(KINO.seat); P.mode = 'ui'; setTimeout(() => { KINO.on = false; P.mode = 'inside'; S.energy = Math.min(100, (S.energy || 0) + 20); needs(); P.cheer = 1; toast('🎬 Der Film ist aus. Super Film! Energie +20', 3000); save(); }, (window.__kinoS || 14) * 1000); player.rotation.y = k.ry + Math.PI; CAM.yaw = k.ry; CAM.dist = 3.5; CAM.pitch = .15; toast('🍿 Licht aus, Film ab!', 2200); }; return; }
  if (id === 'arcade') return arcadeGame();
  const sh = SHOP_ITEMS[id]; if (!sh) return; S.finv = S.finv || {}; S.pets = S.pets || []; S.books = S.books || []; S.fridge = S.fridge || {};
  const own = it => (it[3] === 'p' && S.phone) || (it[3] === 's' && S[it[0]]) || (it[3] === 't' && S.pets.includes(it[0])) || (it[3] === 'b' && S.books.includes(it[0]));
  const p = panel(`<h2>${MALL.MALL_SHOPS.find(x => x[0] === original)[2]} ${MALL.MALL_SHOPS.find(x => x[0] === original)[1]}</h2><p class="say">${sh.t}</p><div class="shop">${sh.it.map((it, i) => `<button class="buy ${own(it) ? 'on' : ''}" data-i="${i}" ${own(it) ? 'disabled' : ''}>${it[1]} · ${own(it) ? 'hast du' : it[2] + ' 🍬'}${it[3] === 'f' ? '<small>Im Kühlschrank: ' + (S.fridge[it[0]] || 0) + '</small>' : it[3] === 'm' ? '<small>Lieferung ins Haus oder ins Lager</small>' : ''}</button>`).join('')}</div>${['supermarkt', 'elektronik', 'sport'].includes(id) ? '<button class="btn ghost" data-steal style="color:#ff8a8a">🤫 Etwas klauen</button>' : ''}<button class="btn ghost" data-close>Fertig</button>`, 'wide');
  { const st = p.querySelector('[data-steal]'); if (st) st.onclick = () => breakIn('shop'); }
  p.addEventListener('click', e => { const b = e.target.closest('[data-i]'); if (!b || b.disabled) return; const it = sh.it[+b.dataset.i]; if (it[3] === 'e') { if (eatNow([it[0], it[1], it[2], it[4] || 0, it[5] || 0, 'Fein!'])) mallShop(original); return; }
    if (S.candy < it[2]) { toast('Zu wenig Zuckerstangen.'); return; }
    if (it[3] === 't') {
      b.disabled = true;
      S.pets.push(it[0]); S.pet = it[0]; S.petName = ''; S.petFood = 100;
      addCandy(-it[2]); sfx('rank'); closePanel();
      toast('🐾 Dein neues Haustier folgt dir jetzt überall hin!', 3200);
      requestAnimationFrame(() => { if (S.pet === it[0] && PET.kind !== S.pet) petRefresh(); });
      return;
    }
    if (it[3]==='m') return deliveryPurchase(it);
    addCandy(-it[2]); sfx('coin');
    if (it[3] === 'f') { S.fridge[it[0]] = (S.fridge[it[0]] || 0) + 1; toast(it[1] + ' liegt jetzt in deinem Kühlschrank.', 1800); }
    else if (it[3] === 'p') { S.phone = 1; sfx('rank'); toast('📱 Du hast jetzt ein Wichtel-Handy! Öffne es mit der 📱-Taste.', 3500); if (typeof phoneBtn === 'function') phoneBtn(); }
    else if (it[3] === 's') { S[it[0]] = 1; sfx('rank'); toast(it[1] + ': sofort an!', 2600); }
    else if (it[3] === 'b') { S.books.push(it[0]); addXP(it[4]); toast(it[0] === 'legende' ? '📜 «Vor 1000 Jahren versteckte König Nordbart seinen Schatz. Sieben Zeichen führen hin. Das erste steht am ältesten Baum des Waldes …»' : '📖 Spannend! +' + it[4] + ' XP', it[0] === 'legende' ? 7000 : 2200); }

    else if (it[3] === 'pf') { S.petFoodN = (S.petFoodN || 0) + 5; toast('🍖 5 Portionen Futter gekauft.', 1800); }
    else if (it[3] === 'x') { P.cheer = 1; toast('🩹 Ein Rentier-Pflaster auf die Nase. Sieht lustig aus!', 2200); }
    hud(); save(); mallShop(original); }); }
function arcadeGame() { if (S.candy < 2) { toast('Ein Spiel kostet 2 🍬.'); return; } addCandy(-2); let score = 0, left = 15, cur = -1;
  const p = panel(`<h2>🕹️ Schneeball-Reflex</h2><p>Tippe so schnell wie möglich auf das leuchtende Feld! <b id="arT">15</b> s · Punkte: <b id="arS">0</b></p><div id="arG" style="display:grid;grid-template-columns:repeat(3,1fr);gap:8px">${[...Array(9)].map((_, i) => `<button class="opt" data-a="${i}" style="height:58px;font-size:1.6rem">·</button>`).join('')}</div>`);
  const next = () => { const bs = [...p.querySelectorAll('[data-a]')]; bs.forEach(b => { b.textContent = '·'; b.style.background = ''; }); cur = Math.floor(Math.random() * 9); bs[cur].textContent = '❄️'; bs[cur].style.background = '#6ad0ff'; };
  p.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (!b || left <= 0) return; if (+b.dataset.a === cur) { score++; sfx('coin'); next(); } else sfx('fail'); const s = $('#arS'); if (s) s.textContent = score; });
  next(); const iv = setInterval(() => { left--; const tt = $('#arT'); if (tt) tt.textContent = left; if (left <= 0 || !document.body.contains(p)) { clearInterval(iv); const win = Math.floor(score / 2); S.arcade = Math.max(S.arcade || 0, score); if (win) addCandy(win); hud(); save(); if (document.body.contains(p)) p.innerHTML = `<h2>🕹️ Fertig!</h2><p>${score} Punkte! ${win ? 'Gewinn: ' + win + ' 🍬' : 'Nächstes Mal klappt es!'}<br>Rekord: ${S.arcade}</p><button class="btn" data-close>OK</button>`; } }, window.__arcMs || 1000); }

// ================= Eigenes Haus: Baufirma Hammer & Söhne, Baustelle, Villa =================
const HTYPES = {
  schrott: { n: '🏚️ Schrottbude', p: 0, min: 1, w: 5.4, d: 4.4, h: 2.8, wall: 'wood', roof: 'roofGreen', t: 'Gratis. Es zieht ein bisschen, aber sie gehört dir.' },
  klein: { n: '🏡 Kleines Haus', p: 150, min: 2, w: 6.6, d: 5.6, h: 3.4, wall: 'woodRed', roof: 'roofRed', t: 'Gemütlich: Küche, Bett und Kamin.' },
  normal: { n: '🏠 Normales Haus', p: 350, min: 3, w: 8, d: 7, h: 4.2, wall: 'wood', roof: 'roofGreen', t: 'Genug Platz für viele Möbel.' },
  gross: { n: '🏘️ Grosses Haus', p: 700, min: 4, w: 9.5, d: 8, h: 3.6, floors: 2, wall: 'woodBlue', roof: 'roofRed', t: 'Zwei Stöcke mit Treppe und Kinderzimmer oben.' },
  villa: { n: '🏰 Luxusvilla', p: 1500, min: 5, w: 12, d: 9, h: 4.4, wall: 'woodCream', roof: 'roofGreen', t: 'Pool mit Rutschbahn, Whirlpool, Garage, Kino und Garten!' },
};
HTYPES.none = { n: '🌱 Kein Haus', p: 0, min: 1, w: 3, d: 3, h: 2, wall: 'wood', roof: 'roofGreen', t: '' }; HTYPES.ruine = { n: '🏚️ Ruine', p: 0, min: 1, w: 7, d: 6, h: 2.6, wall: 'wood', roof: 'roofGreen', t: '' };
const HK = Object.keys(HTYPES).filter(k => k !== 'none' && k !== 'ruine');
const HX = { g: null, site: null, spots: [], pool: null };
function homeDir() { const R = W.HOMEREF; return [Math.sin(R.ry), Math.cos(R.ry)]; }
function homeDoor() { return V.doors.find(d => d.id === 'home'); }
function houseMesh(k) { if (k === 'none') { const g = new THREE.Group(); const post = new THREE.Mesh(new THREE.BoxGeometry(.15, 1.8, .15), new THREE.MeshStandardMaterial({ color: 0x5a3a24 })); post.position.y = .9; g.add(post); const sg = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 1.1), new THREE.MeshStandardMaterial({ map: signTex('Bauland – frei'), roughness: .9 })); sg.position.set(0, 1.6, .1); g.add(sg); for (let i = -4; i <= 4; i++) for (const s of [-1, 1]) { const p = new THREE.Mesh(new THREE.BoxGeometry(.1, .8, .1), post.material); p.position.set(i, .4, s * 3.5); g.add(p); } return g; }
  if (k === 'ruine') { const g = houseMesh('schrott'); g.scale.set(1.3, .5, 1.3); g.rotation.z = .12; g.traverse(o => { if (o.isMesh && o.material) { o.material = o.material.clone(); o.material.color.setRGB(.12, .1, .09); } }); for (let i = 0; i < 6; i++) { const b = new THREE.Mesh(new THREE.BoxGeometry(.25, .25, 4), new THREE.MeshStandardMaterial({ color: 0x1a1410, roughness: 1 })); b.position.set(-3 + i * 1.2, .3 + (i % 2) * .3, 0); b.rotation.y = i * .7; b.rotation.x = .3; g.add(b); } return g; }
  const T = HTYPES[k], g = MD.makeBuilding({ w: T.w, d: T.d, h: T.h, wall: T.wall, roof: T.roof, sign: k === 'schrott' ? '' : (S.name ? 'Haus ' + S.name : 'Dein Wichtelhaus'), floors: T.floors || 1, door: 1, seed: 11 });
  if (k === 'schrott') { g.rotation.z = .035; g.traverse(o => { if (o.isMesh && o.material) { o.material = o.material.clone(); o.material.color.multiplyScalar(.6); } }); for (let i = 0; i < 4; i++) { const pl = new THREE.Mesh(new THREE.BoxGeometry(1.3, .18, .06), new THREE.MeshStandardMaterial({ color: 0x7a5a38, roughness: 1 })); pl.position.set(-1.6 + i * 1.1, 1.4 + (i % 2) * .5, T.d / 2 + .05); pl.rotation.z = (i % 2 ? -.3 : .25); g.add(pl); } }
  g.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } }); return g; }
function clearHouseExtras() { if (HX.ext) { village.remove(HX.ext); HX.ext = null; } HX.spots = []; HX.pool = null; for (const c of HX.cols || []) { const i = colliders.indexOf(c); if (i >= 0) colliders.splice(i, 1); } HX.cols = []; for (const c of HX.circ || []) { const i = circles.indexOf(c); if (i >= 0) circles.splice(i, 1); } HX.circ = []; }
function applyHouse(k) { const R = W.HOMEREF; if (!R.def) return; k = HTYPES[k] ? k : 'normal'; W.HOUSE.kind = k; delete ROOMS.home; clearHouseExtras();
  if (R.g && R.g.parent) R.g.parent.remove(R.g); const T = HTYPES[k], g = houseMesh(k); g.position.set(R.def.x, W.H(R.def.x, R.def.z) - .2, R.def.z); g.rotation.y = R.ry; R.parent.add(g); R.g = g;
  R.col.hw = T.w / 2 + .35; R.col.hd = T.d / 2 + .35; R.col.top = g.position.y + .7 + T.h * (T.floors || 1); if (R.col.roof) { R.col.roof.rh = Math.min(T.w, T.d) * .45; R.col.roof.half = T.w / 2 + .35; }
  const [dx, dz] = homeDir(), dd = homeDoor(); if (dd) dd.pos.set(R.def.x + dx * (T.d / 2 + 1.8), 0, R.def.z + dz * (T.d / 2 + 1.8));
  const sz = W.HOUSE_SIZE[k] || W.HOUSE_SIZE.normal; for (const f of S.furn || []) { f.x = Math.max(-sz[0] + .8, Math.min(sz[0] - .8, f.x)); f.z = Math.max(-sz[1] + .8, Math.min(sz[1] - .8, f.z)); }
  if (k === 'villa') buildVillaGarden(); }
// Garten der Villa: Pool mit Rutschbahn, Whirlpool, Garage mit Wichtelmobil, Hecken, Blumen
function buildVillaGarden() { const R = W.HOMEREF, T = HTYPES.villa, [fx, fz] = homeDir(), sx = fz, sz = -fx, ext = new THREE.Group(); HX.ext = ext; village.add(ext); HX.cols = []; HX.circ = [];
  const at = (f, s) => [R.def.x + fx * f + sx * s, R.def.z + fz * f + sz * s], put = (m, f, s, y = 0) => { const [x, z] = at(f, s); m.position.set(x, W.H(x, z) + y, z); m.rotation.y = R.ry; ext.add(m); m.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } }); return m; };
  const Mt = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: .6, ...o });
  // Pool seitlich vom Haus
  const PF = -10.5, PS = 0, PW = 3.2, PL = 5.5; const water = new THREE.Mesh(new THREE.BoxGeometry(PW * 2, .1, PL), Mt(0x2aa8e8, { roughness: .05, metalness: .3, emissive: 0x0a4a7a, emissiveIntensity: .45, transparent: true, opacity: .9 })); put(water, PF, PS, .02);
  for (const [a, b, w, d] of [[PL / 2 + .2, 0, PW * 2 + .8, .4], [-PL / 2 - .2, 0, PW * 2 + .8, .4], [0, PW + .2, .4, PL], [0, -PW - .2, .4, PL]]) { const r = new THREE.Mesh(new THREE.BoxGeometry(w, .2, d), Mt(0xf2f0ea)); put(r, PF + a, PS + b, .1); }
  const [px, pz] = at(PF, PS); HX.pool = { x: px, z: pz, ry: R.ry, hw: PW, hd: PL / 2 };
  // Rutschbahn: Turm mit Leiter, gelbe Kurve ins Wasser
  const tw = new THREE.Mesh(new THREE.BoxGeometry(1.2, 3.2, 1.2), Mt(0xd84a2a)); put(tw, PF - PL / 2 - 1.6, PS - PW + .6, 1.6); { const [x, z] = at(PF - PL / 2 - 1.6, PS - PW + .6); HX.cols.push({ x, z, hw: .7, hd: .7, ry: R.ry }); }
  const curve = new THREE.CatmullRomCurve3([new THREE.Vector3(0, 3.2, 0), new THREE.Vector3(.8, 2.6, -1.2), new THREE.Vector3(-.2, 1.6, -2.4), new THREE.Vector3(.6, .6, -3.6), new THREE.Vector3(.4, .15, -4.6)]);
  const slide = new THREE.Mesh(new THREE.TubeGeometry(curve, 40, .38, 10, false), Mt(0xf2c21a, { roughness: .3, side: THREE.DoubleSide })); const sg = new THREE.Group(); sg.add(slide); put(sg, PF - PL / 2 - 1.6, PS - PW + .6, 0); sg.rotation.y += Math.PI; HX.slide = { g: sg, curve };
  // Whirlpool
  const wp = new THREE.Mesh(new THREE.CylinderGeometry(1.3, 1.3, .7, 28), Mt(0xe8e4dc)); put(wp, -7.5, 6, .35); const ww = new THREE.Mesh(new THREE.CircleGeometry(1.15, 28), Mt(0x5ad0f0, { emissive: 0x2a8aaa, emissiveIntensity: .6, roughness: .05 })); ww.rotation.x = -Math.PI / 2; put(new THREE.Group().add(ww), -7.5, 6, .71); { const [x, z] = at(-7.5, 6); HX.circ.push({ x, z, r: 1.3 }); HX.whirl = { x, z, b: [] }; for (let i = 0; i < 14; i++) { const b = new THREE.Mesh(new THREE.SphereGeometry(.06, 6, 4), Mt(0xffffff, { transparent: true, opacity: .7 })); ext.add(b); HX.whirl.b.push(b); } }
  // Garage mit Tor und Wichtelmobil
  const gar = hutMesh({ w: 5, d: 5, h: 3, col: 0xe8e4dc, roof: 0x3a3a3a, sign: 'Garage', door: 0x9aa0a8 }); put(gar, -8.5, -6.8, 0); gar.rotation.y = R.ry + Math.PI / 2; { const [x, z] = at(-8.5, -6.8); HX.cols.push({ x, z, hw: 2.6, hd: 2.6, ry: R.ry, top: W.H(x, z) + 3.4 }); }
  const car = MD.makeWichtelmobil(); car.scale.setScalar(.8); put(car, -14.5, -7, .05).rotation.y = R.ry;
  // Hecken und Blumen
  for (let i = -5; i <= 5; i++) { if (Math.abs(i) < 2) continue; const h = new THREE.Mesh(MD.roundBox ? MD.roundBox(1.9, 1, .8, .3) : new THREE.BoxGeometry(1.9, 1, .8), Mt(0x2a6a2a, { roughness: 1 })); put(h, -18, i * 1.6, .5); }
  for (let i = 0; i < 26; i++) { const fl = new THREE.Mesh(new THREE.SphereGeometry(.14, 8, 6), Mt([0xff4a6a, 0xffd24a, 0xffffff, 0xb04aff][i % 4], { emissive: 0x222222 })); put(fl, -16.8, -8 + i * .62, .2 + (i % 3) * .05); }
  const [lx, lz] = at(PF - PL / 2 - 1.6, PS - PW + 1.9); HX.spots.push({ x: lx, z: lz, label: '🛝 Die Rutschbahn runter!', fn: doSlide });
  HX.spots.push({ x: HX.whirl.x - Math.sin(R.ry) * 1.9, z: HX.whirl.z - Math.cos(R.ry) * 1.9, label: '🛁 In den Whirlpool sitzen', fn: () => whirlNow() });
  const [gx, gz] = at(-14.5, -7); HX.spots.push({ x: gx, z: gz, label: '🚗 Mit dem Wichtelmobil fahren', fn: () => { const m = V.doors.find(d => d.id === 'werkstatt'); toast('🚗 Das Wichtelmobil aus der Garage ist bereit! Steig ein mit [E] beim Wichtelmobil.', 3000); if (typeof mobil !== 'undefined' && mobil && mobil.position) { mobil.position.set(gx + Math.sin(R.ry) * 4, W.H(gx, gz), gz + Math.cos(R.ry) * 4); } } });
  for (const c of HX.cols) colliders.push(c); for (const c of HX.circ) circles.push(c); }
function inPool(p) { const Pl = HX.pool; if (!Pl) return false; const dx = p.x - Pl.x, dz = p.z - Pl.z, c = Math.cos(Pl.ry), s = Math.sin(Pl.ry), lx = dx * c - dz * s, lz = dx * s + dz * c; return Math.abs(lx) < Pl.hw && Math.abs(lz) < Pl.hd; }
function splash(p, n = 30) { FX.emit(p.clone().setY(p.y + .3), n, { speed: 3, life: .9, size: .22, glow: .4, color: 0xbfeaff, grav: 6 }); sfx('splash'); }
function doSlide() { if (!HX.slide || P.mode !== 'walk') return; P.mode = 'ui'; const { g, curve } = HX.slide; let u = 0, last = performance.now(); const v = new THREE.Vector3(); sfx('jump'); toast('🛝 Juhuuuu!', 1500);
  const step = () => { const now = performance.now(); u += Math.min(.1, (now - last) / 1000) / 2.2; last = now; if (u >= 1) { curve.getPoint(1, v); g.localToWorld(v); P.pos.set(v.x, W.H(v.x, v.z), v.z); P.mode = 'walk'; splash(P.pos, 50); P.cheer = 1.5; progress && progress('slide'); return; } curve.getPoint(u, v); g.localToWorld(v); P.pos.copy(v); player.position.copy(v); const tg = curve.getTangent(u); player.rotation.y = R0(g) + Math.atan2(tg.x, tg.z); requestAnimationFrame(step); }; step(); }
function R0(g) { return g.rotation.y; }
function whirlNow() { S.energy = Math.min(100, (S.energy || 0) + 25); P.cheer = 1.2; needs(); sfx('ok'); toast('🛁 Blubb blubb … herrlich warm! Energie +25', 2600); if (HX.whirl) FX.emit(new THREE.Vector3(HX.whirl.x, W.H(HX.whirl.x, HX.whirl.z) + 1, HX.whirl.z), 30, { speed: 1, life: 1.2, size: .2, color: 0xffffff, grav: -2 }); save(); }
function houseSpotNear() { if (P.scene !== village) return null; for (const s of HX.spots) if (Math.hypot(P.pos.x - s.x, P.pos.z - s.z) < 1.8) return { t: 'hspot', s, label: s.label }; if (S.build && SITEPOS() && Math.hypot(P.pos.x - SITEPOS()[0], P.pos.z - SITEPOS()[1]) < 4) return { t: 'hspot', s: { fn: siteInfo }, label: '🚧 Baustelle ansehen' }; return null; }
// ---- Baustelle ----
function SITEPOS() { const d = homeDoor(); return d ? [d.pos.x, d.pos.z] : null; }
function buildLeft() { return S.build ? Math.max(0, S.build.t0 + S.build.dur - Date.now()) : 0; }
function siteInfo() { const k = S.build.kind, l = Math.ceil(buildLeft() / 1000); panel(`<h2>🚧 Baustelle Hammer & Söhne</h2><p class="say">«Wir bauen an deinem neuen Zuhause: ${HTYPES[k].n.slice(3)}! Noch ${Math.floor(l / 60)} min ${l % 60} s. Schlaf solange bei einem Kollegen auf dem Sofa, zum Beispiel bei Franz.»</p><div class="bar"><i style="width:${Math.round(100 - 100 * buildLeft() / S.build.dur)}%"></i></div><button class="btn" data-close>OK</button>`); }
function makeSite() { const R = W.HOMEREF, T = HTYPES[S.build.kind], g = new THREE.Group(); g.position.set(R.def.x, W.H(R.def.x, R.def.z), R.def.z); g.rotation.y = R.ry; village.add(g); HX.site = g;
  if (R.g && R.g.parent) R.g.parent.remove(R.g);
  const Mt = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: .7, ...o }); const fnd = new THREE.Mesh(new THREE.BoxGeometry(T.w + .6, .5, T.d + .6), Mt(0x9a9690)); fnd.position.y = .25; g.add(fnd);
  const ghost = houseMesh(S.build.kind); ghost.position.y = .1; g.add(ghost); HX.ghost = ghost;
  const pipe = Mt(0xc8c8d0, { metalness: .7, roughness: .3 }); for (const a of [-1, 1]) for (const b of [-1, 1]) for (let lv = 0; lv < 3; lv++) { const p = new THREE.Mesh(new THREE.CylinderGeometry(.05, .05, 2.2, 6), pipe); p.position.set(a * (T.w / 2 + .8), 1.1 + lv * 2.2, b * (T.d / 2 + .8)); g.add(p); } for (let lv = 1; lv < 4; lv++) for (const b of [-1, 1]) { const pl = new THREE.Mesh(new THREE.BoxGeometry(T.w + 1.6, .08, .6), Mt(0x9a6a3a)); pl.position.set(0, lv * 2.2, b * (T.d / 2 + .8)); g.add(pl); }
  // Kran
  const yel = Mt(0xf2b21a, { roughness: .5 }); const mast = new THREE.Mesh(new THREE.BoxGeometry(.6, 12, .6), yel); mast.position.set(-(T.w / 2 + 3), 6, -(T.d / 2 + 2)); g.add(mast); const jib = new THREE.Group(); jib.position.set(mast.position.x, 12, mast.position.z); g.add(jib); const arm = new THREE.Mesh(new THREE.BoxGeometry(.4, .4, 12), yel); arm.position.z = 4; jib.add(arm); const cw = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1.4), Mt(0x5a5a5a)); cw.position.z = -2.5; jib.add(cw); const cab = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), Mt(0x2a6ad8)); cab.position.y = -.7; jib.add(cab);
  const rope = new THREE.Mesh(new THREE.CylinderGeometry(.02, .02, 6, 4), Mt(0x222222)); rope.position.set(0, -3, 8); jib.add(rope); const load = new THREE.Mesh(new THREE.BoxGeometry(1.6, .5, .8), Mt(0xa8302a)); load.position.set(0, -6.2, 8); jib.add(load); HX.jib = jib;
  // Bauarbeiter (die Söhne)
  HX.workers = []; for (let i = 0; i < 2; i++) { const w = MD.makeWichtel({ coat: i ? 'coatBlue' : 'coatGreen', hat: 0xf2c21a, beard: !i }); w.position.set((i ? 1 : -1) * (T.w / 2 + .9), 0, T.d / 2 + 1.6); g.add(w); const hm = new THREE.Mesh(new THREE.BoxGeometry(.08, .45, .08), Mt(0x6a4a2a)); const hh = new THREE.Mesh(new THREE.BoxGeometry(.25, .12, .12), Mt(0x888888, { metalness: .8 })); hh.position.y = .22; hm.add(hh); hm.position.set(.3, 1, .25); w.add(hm); HX.workers.push({ w, hm, ph: i * 1.7 }); }
  const sg = new THREE.Mesh(new THREE.PlaneGeometry(3, 1.4), new THREE.MeshStandardMaterial({ map: signTex('Hammer & Söhne'), roughness: .8 })); sg.position.set(0, 1.4, T.d / 2 + 3.2); g.add(sg); const sp = new THREE.Mesh(new THREE.BoxGeometry(.1, 1.4, .1), Mt(0x5a3a24)); sp.position.set(0, .7, T.d / 2 + 3.15); g.add(sp);
  for (let i = -3; i <= 3; i++) { const b = new THREE.Mesh(new THREE.BoxGeometry(1.2, .7, .15), Mt(i % 2 ? 0xffffff : 0xe8301a)); b.position.set(i * 1.5, .45, T.d / 2 + 2.6); g.add(b); }
  g.traverse(o => { if (o.isMesh) o.castShadow = true; }); }
function endSite() { if (HX.site) { village.remove(HX.site); HX.site = null; } }
let hammerT = 0;
function updateHouse(dt) {
  if (S.build) { if (!HX.site) makeSite(); const pr = 1 - buildLeft() / S.build.dur; HX.ghost.scale.y = Math.max(.05, pr); HX.ghost.position.y = .1; HX.jib.rotation.y = Math.sin(T * .25) * 1.4;
    for (const w of HX.workers) w.hm.rotation.x = -Math.abs(Math.sin(T * 5 + w.ph)) * 1.6; hammerT -= dt; if (hammerT <= 0) { hammerT = .4; const sp = SITEPOS(); if (sp && Math.hypot(P.pos.x - sp[0], P.pos.z - sp[1]) < 25 && P.scene === village) sfx('chop'); }
    if (buildLeft() <= 0) { const k = S.build.kind; S.build = null; endSite(); S.house = k; applyHouse(k); save(); if (P.scene === village) fireworks(); sfx('rank'); toast('🏠 Fertig! ' + ({ schrott: 'Deine Schrottbude', klein: 'Dein kleines Haus', normal: 'Dein Haus', gross: 'Dein grosses Haus', villa: 'Deine Luxusvilla' })[k] + ' steht. Geh rein und schau es an!', 5000); questEvent && questEvent('house'); } }
  if (HX.whirl) for (let i = 0; i < HX.whirl.b.length; i++) { const b = HX.whirl.b[i], a = i * 2.4 + T * .4, r = (i * .37) % 1.05; b.position.set(HX.whirl.x + Math.cos(a) * r, W.H(HX.whirl.x, HX.whirl.z) + .72 + ((T * .7 + i * .13) % .3), HX.whirl.z + Math.sin(a) * r); }
  if (P.scene === village && inPool(P.pos) && P.mode === 'walk') { player.position.y -= .65; if (!HX.swim) { HX.swim = 1; splash(P.pos); toast('🏊 Platsch! Du schwimmst im Pool.', 1800); } if (P.vel && Math.hypot(P.vel.x, P.vel.z) > 1 && Math.random() < .3) FX.emit(P.pos.clone().setY(P.pos.y + .1), 2, { speed: 1, life: .5, size: .15, color: 0xffffff, grav: 3 }); } else HX.swim = 0; }
function startHouse(k, loan) { const T = HTYPES[k], cost = houseCost(k); if (S.build) { toast('Es wird schon gebaut!'); return; }
  if (S.candy < cost) { if (!loan) { toast('Zu wenig Zuckerstangen.'); return; } const miss = cost - S.candy; bankTick(); S.bank.loan += Math.ceil(miss * 1.1); addCandy(-S.candy); toast('📄 Kredit für den Bau: ' + miss + ' 🍬. Zurückzahlen bei der Bank: ' + Math.ceil(miss * 1.1) + ' 🍬.', 4200); } else addCandy(-cost);
  S.build = { kind: k, t0: Date.now(), dur: (window.__buildMs || 60000) }; sfx('rank'); save(); makeSite(); toast('🚧 Hammer & Söhne fangen an! In 1 min ist dein Haus fertig. Schlaf solange bei einem Kollegen auf dem Sofa.', 5200); }
function houseCost(k) { const cur = HTYPES[S.house || 'normal']; return Math.max(0, HTYPES[k].p - Math.floor(cur.p * .3)); }
function baufirmaPanel(only) { const cur = S.house || 'normal'; const list = only !== undefined ? [typeof only === 'number' ? HK[only] : only].filter(k => HTYPES[k]) : HK;
  const p = panel(`<h2>👷 Hammer & Söhne · Baufirma</h2><p class="say">«${S.build ? 'Meine Söhne bauen gerade an deinem Haus. Noch ' + Math.ceil(buildLeft() / 60000) + ' min!' : 'Grüezi! Wir bauen dir jedes Haus, von der Schrottbude bis zur Villa. Dein altes Haus nehmen wir zurück, das gibt 30 % Rabatt.'}»</p><div class="shop">${list.map(k => { const T = HTYPES[k], c = houseCost(k); return `<button class="buy ${k === cur ? 'on' : ''}" data-h="${k}" ${k === cur || S.build ? 'disabled' : ''}>${T.n} · ${k === cur ? 'wohnst du' : c ? c + ' 🍬' : 'gratis'}<small>${T.t} Bauzeit 1 min.</small></button>${k !== cur && !S.build && c > S.candy ? `<button class="buy" data-l="${k}">📄 ${T.n.slice(3)} mit Kredit bauen<small>Dir fehlen ${c - S.candy} 🍬, zurück +10 %</small></button>` : ''}`; }).join('')}
  <button class="buy" data-bed>🛏️ Sofort ein Bett dazustellen · 20 🍬<small>Kommt gleich in dein Haus</small></button></div><button class="btn ghost" data-close>Tschüss</button>`, 'wide');
  p.addEventListener('click', e => { const h = e.target.closest('[data-h]'), l = e.target.closest('[data-l]'); if (h && !h.disabled) { startHouse(h.dataset.h); baufirmaPanel(only); } if (l) { startHouse(l.dataset.l, true); baufirmaPanel(only); }
    if (e.target.closest('[data-bed]')) { if (S.candy < 20) { toast('Zu wenig Zuckerstangen.'); return; } addCandy(-20); S.furn = S.furn || []; const sz = W.HOUSE_SIZE[S.house] || W.HOUSE_SIZE.normal; S.furn.push({ id: 'bett', x: +(sz[0] - 2).toFixed(1), z: +(1 - (S.furn.filter(f => f.id === 'bett').length * 2.4)).toFixed(1), r: 0 }); sfx('rank'); toast('🛏️ Ein neues Bett steht in deinem Haus!', 2600); save(); } }); }
// ---- Schlafen (bis 2 Minuten) ----
function sleepLong(where) { if (P.mode === 'ui') return; const prev = P.mode; P.mode = 'ui'; const dur = (window.__sleepS || 120); const e0 = S.energy || 0; let t = 0;
  const ov = document.createElement('div'); ov.id = 'sleepov'; ov.style.cssText = 'position:fixed;inset:0;z-index:60;background:radial-gradient(circle at 70% 25%,#2a3a6a,#05070f 70%);color:#fff;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;font:600 1.1rem system-ui;text-align:center';
  ov.innerHTML = `<div style="font-size:3.2rem">🌙</div><div>${where ? 'Du schläfst ' + where + '.' : 'Gute Nacht, ' + (S.name || 'Wichtel') + '!'}</div><div id="zzz" style="font-size:2rem">💤</div><div style="width:min(70vw,360px);height:14px;border-radius:9px;background:#ffffff22;overflow:hidden"><i id="slbar" style="display:block;height:100%;width:0;background:linear-gradient(90deg,#6ad0ff,#ffd27a)"></i></div><div id="sltxt" style="font-size:.85rem;opacity:.8"></div><button class="btn" id="slwake">☀️ Aufwachen</button>`;
  document.body.appendChild(ov); sfx('bell');
  const fin = () => { clearInterval(iv); ov.remove(); S.food = Math.max(0, S.food - 15 * t / dur); needs(); progress('sleep'); dayT = (dayT + .3 * t / dur) % 1; P.mode = prev; save(); toast(S.energy >= 99 ? '☀️ Ausgeschlafen! Energie voll.' : '🥱 Schon wach? Energie ' + Math.round(S.energy) + ' %', 3200); };
  const iv = setInterval(() => { t += .25; S.energy = Math.min(100, e0 + (100 - e0) * t / dur); const b = $('#slbar'), x = $('#sltxt'), z = $('#zzz'); if (b) b.style.width = (100 * t / dur) + '%'; if (x) x.textContent = '⚡ Energie ' + Math.round(S.energy) + ' % · noch ' + Math.ceil(dur - t) + ' s'; if (z) z.textContent = '💤'.repeat(1 + ((t * 2) | 0) % 3); if (t >= dur) fin(); }, 250);
  $('#slwake').onclick = fin; }

{ const p = new THREE.Vector3(86, 0, 138); clearTreesAround(p, 10); const o = { w: 9, d: 7, h: 4.6, col: 0xf2c21a, roof: 0x3a3a3a, sign: 'Hammer & Söhne', door: 0xf2c21a }; const m = fancyShop(o, 'woodRed'); placeProp(m, p, o.w, o.d, o.h); const fr = front(p, o.d / 2 + 1.3); V.doors.push({ id: 'baufirma', name: 'Baufirma Hammer & Söhne', job: 'baufirma', x: p.x, z: p.z, ry: m.rotation.y, far: 1, pos: new THREE.Vector3(fr[0], W.H(fr[0], fr[1]), fr[1]) });
  for (let i = 0; i < 3; i++) { const b = new THREE.Mesh(new THREE.BoxGeometry(2.4, .5, 1.2), new THREE.MeshStandardMaterial({ map: MD.T.wood, roughness: .8 })); const q = front(p, -1, -6 - i * .1); b.position.set(q[0], W.H(q[0], q[1]) + .25 + i * .5, q[1]); b.rotation.y = m.rotation.y + i * .2; b.castShadow = true; village.add(b); } colliders.push({ x: front(p, -1, -6)[0], z: front(p, -1, -6)[1], hw: 1.4, hd: 1.4, ry: 0, top: W.H(p.x, p.z) + 1.5 }); }
if (S.house && S.house !== 'normal') applyHouse(S.house);
if (S.build) setTimeout(() => { if (S.build && !HX.site) makeSite(); }, 0);

// ================= Schneeballschlacht im Team (Dorfplatz) =================
const SB = { on: false, bots: [], balls: [], t: 0, php: 5, el: null };
function sbStart(center = new THREE.Vector3(), onResult = null) {
  if (SB.on || P.mode !== 'walk') return; SB.on = true; SB.center = center; SB.onResult = onResult; SB.t = 120; SB.php = 5; SB.bots = []; SB.balls = []; if (GEAR.riding) toggleRide(); if (WOOD.carry) dropLog();
  const mk = (team, i) => { const m = MD.makeWichtel({ coat: team === 'r' ? 'coatRed' : 'coatBlue', hat: team === 'r' ? 0xc4161c : 0x2a6ad8, beard: i === 1, female: i === 2 }); const a = (team === 'r' ? Math.PI * .5 : -Math.PI * .5) + (i - 1) * .5; const x = SB.center.x + Math.cos(a) * 15, z = SB.center.z + Math.sin(a) * 15; m.position.set(x, W.H(x, z), z); village.add(m); return { m, team, hp: 3, cd: 1.5 + Math.random() * 2, tgt: null, goal: null, hitT: 0, name: (team === 'r' ? ['Flocki', 'Pips', 'Linus'] : ['Max', 'Zeno', 'Hugo'])[i] }; };
  for (let i = 0; i < 2; i++) SB.bots.push(mk('r', i)); for (let i = 0; i < 3; i++) SB.bots.push(mk('b', i));
  P.pos.set(center.x, W.H(center.x, center.z + 15), center.z + 15); P.vel.set(0, 0, 0); CAM.yaw = 0;
  SB.el = document.createElement('div'); SB.el.style.cssText = 'position:fixed;top:calc(env(safe-area-inset-top) + 64px);left:50%;transform:translateX(-50%);background:#0b1430cc;color:#fff;padding:6px 14px;border-radius:14px;font:700 .9rem system-ui;z-index:30;pointer-events:none;text-align:center'; document.body.appendChild(SB.el);
  sfx('bell'); toast('❄️ Schneeballschlacht! Team Rot (du) gegen Team Blau. Triff jeden Blauen dreimal!', 5000);
}
function sbEnd(win) {
  const result = SB.onResult; SB.onResult = null; result?.(win === true);
  if (CHAMP.sb) { CHAMP.sb = 0; if (win) setTimeout(() => cupWin('sb', 'Schneeball-Turnier'), 1500); }
  SB.on = false; SB.bots.forEach(b => village.remove(b.m)); SB.balls.forEach(b => village.remove(b.m)); SB.bots = []; SB.balls = []; if (SB.el) SB.el.remove(); SB.el = null;
  if (win) { const r = 35 + Math.round(SB.php * 5); addCandy(r); addXP(r); S.sbWins = (S.sbWins || 0) + 1; fireworks(); sfx('rank'); toast('🏆 Team Rot gewinnt! +' + r + ' 🍬', 4500); } else { sfx('fail'); toast(win === null ? '⏱ Zeit um! Unentschieden.' : '❄️ Du bist raus! Team Blau gewinnt. Nochmal?', 4000); } save();
}
function sbThrow(from, to, acc) { const m = new THREE.Mesh(ballGeo, ballMat); m.castShadow = true; m.position.copy(from.m.position).setY(from.m.position.y + 1.3); const d = to.clone().sub(m.position); const hd = Math.hypot(d.x, d.z), t = Math.max(.35, hd / 15); const v = new THREE.Vector3(d.x / t, (d.y + .5 * 14 * t * t) / t, d.z / t); v.x += (Math.random() - .5) * acc; v.z += (Math.random() - .5) * acc; v.y += (Math.random() - .5) * acc * .4; SB.balls.push({ m, v, team: from.team, t: 3 }); village.add(m); from.throwT = .35; }
function updateSB(dt) {
  if (!SB.on) return; SB.t -= dt; if (P.scene !== village || P.mode === 'fly') return sbEnd(null);
  const alive = t => SB.bots.filter(b => b.team === t && b.hp > 0), me = { m: { position: P.pos }, team: 'r', hp: SB.php, me: true };
  for (const b of SB.bots) { const m = b.m; if (b.hp <= 0) { m.position.y -= dt * 2; m.scale.multiplyScalar(1 - dt * 1.5); continue; }
    const foes = b.team === 'b' ? alive('r').concat(SB.php > 0 ? [me] : []) : alive('b'); if (!foes.length) continue;
    const tg = foes.reduce((a, c) => c.m.position.distanceTo(m.position) < a.m.position.distanceTo(m.position) ? c : a);
    const d = tg.m.position.distanceTo(m.position);
    if (!b.goal || m.position.distanceTo(b.goal) < 1 || Math.random() < dt * .3) { const side = b.team === 'b' ? -1 : 1, a = Math.random() * Math.PI - Math.PI / 2 + (side > 0 ? Math.PI / 2 : -Math.PI / 2), r = 8 + Math.random() * 9; b.goal = new THREE.Vector3(SB.center.x + Math.cos(a) * r, 0, SB.center.z + Math.sin(a) * r); if (d > 16) b.goal.lerp(tg.m.position, .5); }
    const to = b.goal.clone().sub(m.position); to.y = 0; const l = to.length(); let sp = 0; if (b.hitT > 0) b.hitT -= dt; else if (l > .5) { to.multiplyScalar(1 / l); sp = 3.2; m.position.addScaledVector(to, sp * dt); collide(m.position, colliders, circles, .4); }
    m.position.y = W.H(m.position.x, m.position.z); const fa = Math.atan2(tg.m.position.x - m.position.x, tg.m.position.z - m.position.z); m.rotation.y = sp > 0 && d > 12 ? Math.atan2(to.x, to.z) : fa;
    b.cd -= dt; if (b.cd <= 0 && d < 22) { b.cd = 1.6 + Math.random() * 1.6; sbThrow(b, tg.m.position.clone().setY(tg.m.position.y + .9), tg.me ? 3.2 : 4); }
    b.throwT = Math.max(0, (b.throwT || 0) - dt); MD.animateWichtel(m, dt, sp, b.hitT > 0 ? { work: 'Hit_Chest' } : { throwT: b.throwT }); }
  for (let i = SB.balls.length - 1; i >= 0; i--) { const B = SB.balls[i]; B.v.y -= 14 * dt; B.m.position.addScaledVector(B.v, dt); B.t -= dt; let hit = B.m.position.y < W.H(B.m.position.x, B.m.position.z) + .1 || B.t < 0 || (Math.hypot(B.m.position.x, B.m.position.z) < 4.2 && B.m.position.y < 14);
    if (!hit && B.team === 'b' && SB.php > 0 && B.m.position.distanceTo(P.pos.clone().setY(P.pos.y + .8)) < .8) { hit = true; SB.php--; P.vy = 2.5; sfx('fail'); haptic(40); CAM.shake = .2; if (SB.php <= 0) { toast('❄️ Getroffen … du bist raus!', 1500); } }
    if (!hit) for (const b of SB.bots) if (b.hp > 0 && b.team !== B.team && B.m.position.distanceTo(b.m.position.clone().setY(b.m.position.y + .8)) < .75) { hit = true; b.hp--; b.hitT = .6; sfx('pop'); if (b.hp <= 0) FX.emit(b.m.position.clone().setY(b.m.position.y + 1), 25, { speed: 3, life: .8, size: .4, color: 0xffffff, grav: 2 }); break; }
    if (hit) { FX.emit(B.m.position, 12, { speed: 2.5, life: .6, size: .3, grav: 6 }); village.remove(B.m); SB.balls.splice(i, 1); } }
  for (const b of balls) { if (b.userData.fromNpc || b.userData.sbHit) continue; for (const x of SB.bots) if (x.team === 'b' && x.hp > 0 && b.position.distanceTo(x.m.position.clone().setY(x.m.position.y + .8)) < .8) { b.userData.sbHit = true; b.userData.t = -1; x.hp--; x.hitT = .7; sfx('coin'); haptic(15); toast(x.hp > 0 ? '🎯 Treffer bei ' + x.name + '! (' + x.hp + ' übrig)' : '💥 ' + x.name + ' ist raus!', 1300); if (x.hp <= 0) FX.emit(x.m.position.clone().setY(x.m.position.y + 1), 25, { speed: 3, life: .8, size: .4, color: 0x9fd8ff, grav: 2 }); break; } }
  const ab = alive('b').length, ar = alive('r').length;
  if (SB.el) SB.el.innerHTML = `❄️ ${Math.ceil(SB.t)} s · 🔴 Du ${'♥'.repeat(Math.max(0, SB.php))} + ${ar} · 🔵 ${ab} übrig`;
  if (ab === 0) sbEnd(true); else if (SB.php <= 0) sbEnd(false); else if (SB.t <= 0) sbEnd(null);
}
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
  const at = s.at ? s.at() : P.pos.clone(); SCN.on = true; SCN.at = at; SCN.dist = s.dist || 22; SCN.tt = 0; SCN.prev = P.mode; P.mode = 'ui'; el.classList.add('on'); let i = 0; const L = typeof s.lines === 'function' ? s.lines() : s.lines;
  endActors(); SCN.actors = sceneActors(s, at); if (s.path && STP.path) STP.path.visible = true;
  const show = () => { const [w, t] = L[i]; el.querySelector('.who').textContent = w || (S.name || 'Du'); el.querySelector('.line').textContent = t; const my = i; clearTimeout(SCN.auto); const goOn = () => setTimeout(() => { if (i === my && SCN.on) next(); }, 700); if (!playVO(voId(s, i), goOn)) SCN.auto = setTimeout(() => { if (i === my && SCN.on) next(); }, 1600 + t.length * 62); };
  const next = e => { e && e.preventDefault(); stopVO(); clearTimeout(SCN.auto); i++; if (i >= L.length) { el.classList.remove('on'); el.onclick = null; SCN.on = false; endActors(); P.mode = SCN.prev === 'ui' ? 'walk' : SCN.prev; if (s.fireworks) fireworks(); done(); return; } show(); };
  el.onclick = next; show();
}
function sceneCam(dt) { if (!SCN.on) return;
  if (SCN.path) { SCN.t += dt; const u = Math.min(1, SCN.t / SCN.dur), seg = u * (SCN.path.length - 1), i = Math.min(SCN.path.length - 2, Math.floor(seg)), f = seg - i, a = SCN.path[i], b = SCN.path[i + 1], e = f * f * (3 - 2 * f); SCN.at = new THREE.Vector3(a[0] + (b[0] - a[0]) * e, 0, a[1] + (b[1] - a[1]) * e); CAM.dist = 70 - 58 * u; CAM.pitch = .62 - .27 * u; CAM.yaw += dt * .35; CAM.tgt.set(SCN.at.x, W.H(SCN.at.x, SCN.at.z) + 3 + 10 * (1 - u), SCN.at.z); if (u >= 1) SCN.end(); return; }
  updateActors(dt); CAM.yaw += dt * .25; CAM.pitch += (.32 - CAM.pitch) * dt; CAM.dist += ((SCN.dist || 22) - CAM.dist) * dt; CAM.tgt.lerp(new THREE.Vector3(SCN.at.x, W.H(SCN.at.x, SCN.at.z) + 4, SCN.at.z), Math.min(1, dt * 1.5)); }
function riddle(s) {
  panel(`<h2>${s.title || '❄️ Das Eistor'}</h2><p class="say">${s.q}</p><div class="rlist">${s.a.map((a, i) => `<button class="btn" data-a="${i}">${a}</button>`).join('')}</div>`);
  $('#panel').addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (!b) return; if (+b.dataset.a === s.ok) { closePanel(); toast('✅ Richtig! Das Eistor knackt …', 2500); stepDone(); } else { sfx('fail'); b.classList.add('off'); toast('❌ Falsch! Versuch es nochmal.'); } });
}

// Spielstand-Umbau: frühere Frauennamen -> Männernamen (Freundschaften, Wünsche, Besuche behalten)
const RENAMED = { 'Oma Zimt': 'Opa Zimt', 'Frau Post': 'Herr Post', 'Marktfrau Nelli': 'Marktmann Nils', 'Lotte': 'Lukas', 'Kassiererin Mina': 'Kassierer Mino', 'Frieda': 'Fred', 'Tante Kringel': 'Onkel Kringel', 'Mila': 'Milo', 'Lina': 'Linus', 'Anouk': 'Arno', 'Zoe': 'Zeno', 'Nele': 'Nico', 'Elsa': 'Elias', 'Greta': 'Gregor', 'Ida': 'Ivo', 'Clara': 'Claudio', 'Hanna': 'Hannes', 'Rosa': 'Rolf', 'Tilda': 'Till', 'Frau Krümel': 'Herr Krümel' };
function migrateNames() { if (S.nv === 1) return; const rn = n => RENAMED[n] || n; for (const key of ['fr', 'gifted']) if (S[key]) { const o = {}; for (const [k, v] of Object.entries(S[key])) o[rn(k)] = v; S[key] = o; } if (S.visits) { const o = {}; for (const [k, v] of Object.entries(S.visits)) o[k.startsWith('v_') ? 'v_' + rn(k.slice(2)) : k] = v; S.visits = o; } if (S.req && S.req.list) S.req.list.forEach(w => { w.n = rn(w.n); if (w.to) w.to = rn(w.to); }); S.notes = (S.notes || []).map(t => Object.entries(RENAMED).reduce((a, [x, y]) => a.split(x).join(y), t)); S.nv = 1; }
function qState() { try { migrateNames(); } catch (e) { } if (!S.q) { S.q = { ch: 0, st: 0, n: 0 }; S.qv = 2; } if (S.qv !== 2) { const ch = Q[S.q.ch]; if (ch) { const i = ch.steps.findIndex(s => s._o === S.q.st); if (i >= 0) S.q.st = i; } S.qv = 2; } return S.q; }
function curStep() { const q = qState(); const ch = Q[q.ch]; if (ch && !storyDayOk(ch)) return null; return ch ? ch.steps[q.st] : null; }
const QS = { objs: [], blitzi: null, carry: null, timer: 0, gate: 0 };
function clearQ() { QS.objs.forEach(o => qGroup.remove(o)); QS.objs = []; targets.length = 0; if (QS.carry) { player.remove(QS.carry); QS.carry = null; } }
function setupStep() {
  clearQ(); const s = curStep(); renderQuest(); { const q = qState(); const stolen = q.ch >= 9 && !(q.ch === 23 && q.st >= 1) && q.ch < 24; try { if (V.anim.tree) V.anim.tree.userData.star.visible = !stolen; } catch (e) { } }
  try { placeStory(); } catch (e) { }
  if (!s) return;
  if (s.k === 'scene') setTimeout(() => { if (curStep() === s && !SCN.on) playScene(s, stepDone); }, 500);
  if (s.k === 'riddle') setTimeout(() => { if (curStep() === s) riddle(s); }, 700);
  if (s.k === 'choice') setTimeout(() => { if (curStep() === s) choicePanel(s); }, 700);
  if (s.k === 'credits') setTimeout(() => { if (curStep() === s) creditsPanel(); }, 900);
  setupStep2(s);
  if (s.k === 'goto') { const at = s.at(); const m = new THREE.Mesh(new THREE.CylinderGeometry(2, 2, 40, 24, 1, true), new THREE.MeshBasicMaterial({ color: 0x9fd8ff, transparent: true, opacity: .22, side: THREE.DoubleSide, depthWrite: false })); m.position.set(at.x, W.H(at.x, at.z) + 20, at.z); qGroup.add(m); QS.objs.push(m); }
  if (s.k === 'trail' && s.to) { const to = s.to(), N = s.mesh === 'step' ? Math.max(26, Math.round(Math.hypot(to[0] - s.from[0], to[1] - s.from[1]) / 2.2)) : 26; for (let i = 0; i <= N; i++) { const t = i / N, x = s.from[0] + (to[0] - s.from[0]) * t + Math.sin(t * 11) * 3, z = s.from[1] + (to[1] - s.from[1]) * t; const c = s.mesh === 'step' ? footMesh(Math.atan2(to[0] - s.from[0] + Math.cos(t * 11) * 33 / N, to[1] - s.from[1])) : clueMesh(); if (s.mesh !== 'step') c.scale.setScalar(.6); c.position.set(x, W.H(x, z), z); qGroup.add(c); QS.objs.push(c); } QS.trailEnd = new THREE.Vector3(to[0], 0, to[1]); }
  if (s.k === 'collect') { const spots = (typeof s.spots === 'function' ? s.spots() : s.spots) || [[12, 22, 0], [-18, 26, 0], [40, -4, 0], [-44, -8, 0], [22, -40, 0], [-30, 40, 0], [60, 34, 0], [-30, -20, 'roof']]; QS.spots = spots; spots.slice(qState().n).forEach(([x, z, r, mk, lb]) => { const kind = mk || s.mesh; const l = kind === 'clue' ? clueMesh() : kind ? storyMesh(kind) : letterMesh(); l.userData.label = lb; let y = W.H(x, z) + .5; if (r === 'roof') { const c = colliders.find(c => Math.hypot(c.x - x, c.z - z) < 2); y = (c ? c.top + c.roof.rh + .6 : 8); } l.position.set(x, y, z); qGroup.add(l); QS.objs.push(l); }); }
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
  if (s.note) addNote(s.note); if (s.join) { S.team = S.team || {}; S.team[s.join] = 1; } q.d = [];
  if (s.reward) { addCandy(s.reward); addXP(s.reward); }
  if (s.fireworks) fireworks();
  q.st++; q.n = 0; sfx('ok'); FX.emit(P.pos.clone().setY(P.pos.y + 1), 30, { speed: 3, life: 1, size: .45, glow: 1, color: 0x9fffd8, grav: 1 }); P.cheer = 1;
  if (q.st >= Q[q.ch].steps.length) { toast('🏆 ' + Q[q.ch].t + ' geschafft!', 4500); sfx('rank'); q.ch++; q.st = 0; addXP(40); if (Q[q.ch]) { const nt = Q[q.ch].t; S.chDone = S.chDone || {}; S.chDone[q.ch - 1] = today(); setTimeout(() => toast(storyDayOk(Q[q.ch]) ? 'Neues Kapitel: ' + nt : '📖 Morgen geht die Geschichte weiter: ' + nt, 4500), 4600); } else setTimeout(() => toast('🎉 Du hast die ganze Geschichte geschafft! Jetzt warten jeden Tag neue Aufgaben im Rathaus.', 6000), 4600); }
  save(); setupStep();
}
function questTalk(name) {
  const s = curStep();
  if (s && s.k === 'talks') { const q = qState(); q.d = q.d || []; const e = s.list.find(l => l[0] === name && !q.d.includes(name)); if (!e) return false; q.d.push(name); q.n = q.d.length; panel(`<h2>${name}</h2><p class="say">«${e[1]}»</p><button class="btn" data-close>Danke!</button>`); if (q.n >= s.list.length) stepDone(); else { renderQuest(); save(); } return true; }
  if (!s || s.k !== 'talk' || s.npc !== name) return false;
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
  if (s.k === 'collect') for (const o of [...QS.objs]) { if (o.position.distanceTo(P.pos.clone().setY(P.pos.y + .6)) < 1.4) { qGroup.remove(o); QS.objs.splice(QS.objs.indexOf(o), 1); q.n++; sfx('star'); FX.emit(o.position, 20, { speed: 2.5, life: .8, size: .4, glow: 1, color: 0xfff0c0, grav: 1 }); if (o.userData.label) { toast(o.userData.label, 4200); if (s.notes) addNote(o.userData.label.replace(/^\S+\s/, '')); } else toast((s.item || '✉️ Wunschzettel') + (s.n > 1 ? ' ' + q.n + '/' + s.n : ''), s.item ? 3600 : 2600); renderQuest(); save(); if (q.n >= s.n) stepDone(); break; } }
  if (updateQuest2(s, q, dt)) return;
  if (s.k === 'goto') { const at = s.at(); if (Math.hypot(at.x - P.pos.x, at.z - P.pos.z) < (s.r || 8)) { stepDone(); return; } }
  if (s.k === 'trail' && s.to && QS.trailEnd && Math.hypot(QS.trailEnd.x - P.pos.x, QS.trailEnd.z - P.pos.z) < 5) { toast('Die Spur endet hier …'); stepDone(); return; }
  if (s.k === 'trail' && !s.to && QS.blitzi && QS.blitzi.position.distanceTo(P.pos) < 4) { toast('🦌 Da ist Blitzi! Er versteckt sich hinter einer Tanne.'); stepDone(); }
  if ((s.k === 'lead' || s.k === 'trail') && QS.blitzi) { const b = QS.blitzi; if (s.k === 'lead') { const to = P.pos.clone().sub(b.position); to.y = 0; const d = to.length(); if (d > 3) { to.normalize(); b.position.addScaledVector(to, Math.min(d - 3, dt * (d > 8 ? 9 : 5))); b.rotation.y = Math.atan2(-to.z, to.x); b.userData.legs.forEach((l, i) => l.rotation.z = Math.sin(T * 12 + i * 1.6) * .5); } b.position.y = W.H(b.position.x, b.position.z); if (b.position.distanceTo(new THREE.Vector3(42, b.position.y, 22)) < 6) { village.remove(b); QS.blitzi = null; stepDone(); } } else { b.userData.head.rotation.z = Math.sin(T * 2) * .2; } }
  if (s.k === 'targets') { QS.timer -= dt; for (const o of QS.objs) if (o.visible) o.rotation.y += Math.sin(T + o.position.x) * dt * .5; if (QS.timer <= 0) { toast('⏱ Zeit um! Nochmal von vorn.'); q.n = 0; setupStep(); } renderQuestTimer(); }
  if (s.k === 'race') { QS.timer -= dt; const g = QS.objs.find(o => o.userData.i === QS.gate); if (g && Math.hypot(g.position.x - P.pos.x, g.position.z - P.pos.z) < 2.8) { QS.gate++; sfx('coin'); FX.emit(g.position.clone().setY(2), 20, { speed: 3, life: .8, size: .4, glow: 1, color: 0x9fffd8, grav: 0 }); if (QS.gate >= 8) { stepDone(); return; } raceStyle(); } if (QS.timer <= 0) { toast('⏱ Zu langsam! Versuch es nochmal.'); QS.gate = 0; QS.timer = s.time; raceStyle(); } renderQuestTimer(); }
  if (s.k === 'deliver') for (const o of [...QS.objs]) { const h = o.userData.home; if (Math.hypot(h.x - P.pos.x, h.z - P.pos.z) < 2.6) { qGroup.remove(o); QS.objs.splice(QS.objs.indexOf(o), 1); q.n++; sfx('bell'); toast('🎁 Geschenk geliefert! (' + q.n + '/3)'); FX.emit(h.clone().setY(W.H(h.x, h.z) + 1.5), 25, { speed: 3, life: 1, size: .4, glow: 1, color: 0xffd27a, grav: 1 }); renderQuest(); save(); if (q.n >= s.n) { stepDone(); } break; } }
  if (s.k === 'fly' && P.mode === 'fly') stepDone();
  if (s.k === 'landed' && P.mode === 'walk') stepDone();
}
function questTarget() {
  const s = curStep(); if (!s) return null; const q = qState();
  if (s.k === 'talk') { const n = npcBy(s.npc); return n ? { txt: s.txt, pos: n.m.position } : null; }
  if (s.at) return { txt: s.txt, pos: s.at() };
  if (s.k === 'collect' && QS.objs.length) { const o = QS.objs.slice().sort((a, b) => a.position.distanceTo(P.pos) - b.position.distanceTo(P.pos))[0]; return { txt: s.txt + ' (' + q.n + '/' + s.n + ')', pos: o.position }; }
  if (s.k === 'trail') return { txt: s.txt, pos: s.to && QS.trailEnd ? QS.trailEnd : new THREE.Vector3(96, 0, -62) };
  { const r = questTarget2(s, q); if (r) return r; }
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
const WXK = { leicht: { fog: .006, snowMul: .5, wind: .1, txt: '🌨️ Leichter Schneefall.' }, nordlicht: { fog: .0038, snowMul: .05, wind: 0, txt: '🌌 Nordlicht! Schau in den Himmel!' }, klar: { fog: .0045, snowMul: .15, wind: 0, txt: '🌌 Klare Polarnacht – perfekt für Nordlichter!' }, schnee: { fog: .0075, snowMul: 1, wind: .3, txt: '❄️ Es schneit leise im Wichteldorf.' }, sturm: { fog: .02, snowMul: 3.2, wind: 5, txt: '🌨️ Schneesturm! Kaum Sicht – bleib in der Nähe der Häuser.' }, nebel: { fog: .03, snowMul: .3, wind: .2, txt: '🌫️ Dichter Nebel zieht über den See.' }, gewitter: { fog: .014, snowMul: 1.3, wind: 2.3, txt: '⛈️ Schneegewitter über den Winterpässen.' } };
function updateWeather(dt) {
  if (!WX.queue) { WX.queue = []; } while (WX.queue.length < 4) { const ks = Object.keys(WXK), prev = WX.queue.length ? WX.queue[WX.queue.length - 1][0] : WX.kind; let k; do k = ks[Math.floor(Math.random() * ks.length)]; while (k === prev); if (k === 'sturm' && Math.random() < .5) k = 'schnee'; if (k === 'nordlicht' && Math.random() < .4) k = 'klar'; WX.queue.push([k, 150 + Math.random() * 180]); }
  WX.t -= dt; if (WX.t <= 0) { const [k, dur] = WX.queue.shift(); WX.kind = k; WX.t = dur; Object.assign(WX.tgt, WXK[k]); if (P.scene === village && P.mode !== 'title') toast(WXK[k].txt, 3500); }
  const L = (a, b) => a + (b - a) * Math.min(1, dt * .25);
  WX.fog = L(WX.fog, WX.tgt.fog); WX.snowMul = L(WX.snowMul, WX.tgt.snowMul); WX.wind = L(WX.wind, WX.tgt.wind);
  WX.flash = Math.max(0, (WX.flash || 0) - dt * 2.8);
  if (WX.kind === 'gewitter' && P.scene === village && P.mode !== 'title') {
    WX.thunderIn = (WX.thunderIn ?? 3) - dt;
    if (WX.thunderIn <= 0) {
      WX.thunderIn = 8 + Math.random() * 13;
      WX.flash = .45;
      noiseBurst(.85, 190, .09);
    }
  } else WX.thunderIn = undefined;
  village.fog.density = KAT.on?.k === 'sturm' ? Math.max(.026, WX.fog) : WX.fog; snow.userData.mul = WX.snowMul; snow.userData.wind = WX.wind;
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

function restartBackup() {
  try {
    const slot = storedProfiles().active || 'A';
    const old = JSON.parse(localStorage.getItem(slot === 'A' ? BACKUP_KEY : BACKUP_KEY + '_' + slot));
    return old && typeof old === 'object' && typeof old.name === 'string' && old.name ? old : null;
  } catch { return null; }
}

function saveChangePanel(restore) {
  const previous = restore ? restartBackup() : null;
  if (restore && !previous) return;
  const p = panel(restore
    ? `<h2>💾 Sicherung laden?</h2><p>Der gesicherte Spielstand wird geladen. Dein aktuelles Spiel wird als Sicherung gespeichert, falls du bereits angefangen hast.</p><button class="btn" data-swap>Sicherung laden</button><button class="btn ghost" data-close>Abbrechen</button>`
    : `<h2>🔄 Von vorne beginnen?</h2><p>Du beginnst wieder ohne Geld, Haus oder erledigte Aufgaben. Dein aktueller Spielstand bleibt als Sicherung erhalten. Die bisherige Neustart-Sicherung wird dabei ersetzt.</p><button class="btn" data-swap>Neues Spiel beginnen</button><button class="btn ghost" data-close>Abbrechen</button>`);
  p.querySelector('[data-swap]').onclick = () => {
    if (changingSave) return;
    const next = previous || { gfx: S.gfx, sound: S.sound, music: S.music, voices: S.voices, coat: S.coat, hat: S.hat };
    try {
      const slot = storedProfiles().active || 'A';
      if (S.name) localStorage.setItem(slot === 'A' ? BACKUP_KEY : BACKUP_KEY + '_' + slot, JSON.stringify(S));
      localStorage.setItem(SKEY, JSON.stringify(next));
      changingSave = true;
      location.reload();
    } catch {
      toast('Der Browser konnte den Spielstand nicht speichern. Dein Spiel läuft weiter.', 5000);
    }
  };
}

const PROFILE_KEY = 'wl3d_profiles';
function storedProfiles() {
  try { return JSON.parse(localStorage.getItem(PROFILE_KEY)) || { active: 'A', slots: {} }; }
  catch { return { active: 'A', slots: {} }; }
}
function saveProfilesPanel() {
  const data = storedProfiles(), active = data.active || 'A';
  const labels = { A: 'Hauptspiel', B: 'Zweites Leben', C: 'Testspiel' };
  const safeText = value => String(value ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const p = panel(`<h2>💾 Spielstände</h2><p>Der aktuelle Stand wird beim Wechsel gesichert.</p><div class="shop">${Object.entries(labels).map(([id, label]) => `<button class="buy" data-slot="${id}" ${id === active ? 'disabled' : ''}>${label}<small>${id === active ? 'Aktiv · ' + safeText(S.name || 'neu') : safeText(data.slots?.[id]?.name || 'Leerer Spielstand')}</small></button>`).join('')}</div><button class="btn ghost" data-close>Zurück</button>`);
  p.addEventListener('click', e => {
    const id = e.target.closest('[data-slot]')?.dataset.slot;
    if (!['A', 'B', 'C'].includes(id) || id === active || changingSave) return;
    try {
      const next = data.slots?.[id] || { gfx: S.gfx, music: S.music, sound: S.sound, motion: S.motion, textLarge: S.textLarge, aimGuide: S.aimGuide };
      localStorage.setItem(PROFILE_KEY, JSON.stringify({ active: id, slots: { ...data.slots, [active]: S } }));
      localStorage.setItem(SKEY, JSON.stringify(next));
      changingSave = true;
      location.reload();
    } catch {
      try { localStorage.setItem(PROFILE_KEY, JSON.stringify(data)); } catch { }
      toast('Der Browser konnte den Wechsel nicht speichern.');
    }
  });
}
function applyLifeSettings() {
  document.body.classList.toggle('life-large-text', Boolean(S.textLarge));
  document.body.classList.toggle('life-big-touch', Boolean(S.bigTouch));
  document.body.classList.toggle('life-left-touch', Boolean(S.leftTouch));
}
function lifeSettings() {
  const settings = [
    ['cozy', 'Gemütlicher Modus', Boolean(S.cozy)], ['aimGuide', 'Zielhilfe', S.aimGuide !== false],
    ['textLarge', 'Grössere Schrift', Boolean(S.textLarge)], ['cameraNear', 'Nähere Kamera', Boolean(S.cameraNear)], ['motion', 'Blitze und Kamerawackeln', S.motion !== false],
    ['bigTouch', 'Grössere Handy-Tasten', Boolean(S.bigTouch)], ['leftTouch', 'Aktionstasten links', Boolean(S.leftTouch)]
  ];
  const p = panel(`<h2>⚙️ Einstellungen</h2><p>Der gemütliche Modus pausiert den normalen Hunger- und Energieverbrauch.</p><div class="shop">${settings.map(([id, label, on]) => `<button class="buy" data-setting="${id}" aria-pressed="${on}">${label} · ${on ? 'an' : 'aus'}</button>`).join('')}</div><p><label>Lautstärke <input data-volume type="range" min="0" max="100" value="${Math.round((S.volume ?? 1) * 100)}"></label></p><button class="btn ghost" data-map-settings>Kartenfilter</button><button class="btn ghost" data-close>Schliessen</button>`);
  p.querySelector('[data-map-settings]').onclick = mapFilters;
  p.querySelector('[data-volume]').oninput = e => { S.volume = +e.target.value / 100; if (master) master.gain.value = gameVolume(); save(); };
  p.addEventListener('click', e => {
    const id = e.target.closest('[data-setting]')?.dataset.setting;
    const setting = settings.find(row => row[0] === id);
    if (!setting) return;
    S[id] = !setting[2];
    applyLifeSettings();
    save();
    lifeSettings();
  });
}

// ================= Titel =================
function title() {
  applyLifeSettings();
  $('#tprofiles').onclick = saveProfilesPanel;
  const has = !!S.name; $('#title').classList.add('on');
  $('#tname').value = S.name || '';
  $('#tcont').style.display = has ? '' : 'none';
  $('#trestore').style.display = restartBackup() ? '' : 'none';
  $('#trestore').onclick = () => saveChangePanel(true);
  const sel = (q, v) => [...document.querySelectorAll(q)].forEach(b => b.classList.toggle('on', b.dataset.v === String(v)));
  sel('[data-th]', S.hat); sel('[data-tc]', S.coat);
  document.querySelectorAll('[data-th]').forEach(b => b.onclick = () => { S.hat = +b.dataset.v; sel('[data-th]', S.hat); makePlayer(); village.add(player); });
  document.querySelectorAll('[data-tc]').forEach(b => b.onclick = () => { S.coat = b.dataset.v; sel('[data-tc]', S.coat); makePlayer(); village.add(player); });
  const go = () => { S.name = ($('#tname').value || '').trim().slice(0, 16) || S.name || 'Wichtel'; save(); $('#title').classList.remove('on'); audio(); P.mode = 'walk'; CAM.yaw = 0; hud(); renderTasks(); $('#hudwrap').classList.add('on'); const fin = () => { setupStep(); const t = tutTarget(); toast(t ? 'Hallo ' + S.name + '! ' + t.txt : 'Willkommen zurück, ' + S.name + '!', 4500); }; if (!QP.has('qa')) playIntro(fin); else fin(); };
  const land = () => { try { if (isTouch && document.documentElement.requestFullscreen && !document.fullscreenElement) document.documentElement.requestFullscreen({ navigationUI: 'hide' }).then(() => screen.orientation && screen.orientation.lock && screen.orientation.lock('landscape').catch(() => { })).catch(() => { }); } catch (e) { } };
  $('#tstart').onclick = () => { if (has) { saveChangePanel(false); return; } land(); go(); }; $('#tcont').onclick = () => { land(); go(); };
}

// ================= Hauptschleife =================
const SUNDIR = new THREE.Vector3(0, .3, 1), _moonD = new THREE.Vector3();
let last = performance.now(), T = 0, dayT = typeof S.dayT === 'number' ? S.dayT : .1;
P.speed = 0;
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(QP.has('qa') && window.__dtmax ? window.__dtmax : .05, (now - last) / 1000); last = now; T += dt; try { pollPad(dt); } catch (e) { }
  COUNCIL.tick(now, P.mode !== 'title');
  TRANSPORT.tick(dt, T);
  OUTDOORS.tick(now);
  FRONTIER.tick(now);
  CITY.tick(now);
  ALPINE.tick(now,dt);
  updateRoadside();
  updateRoadCalls(dt);
  LIVING.tick(dt, P.mode !== 'title' && P.mode !== 'ui');
  if (S.mayorDown && P.mode !== 'title' && now >= MAYOR_ESTATE.nextCheck) {
    MAYOR_ESTATE.nextCheck = now + 1000;
    payMayorSalary();
    for (const site of MAYOR_ESTATE.sites) if (site.readyAt && site.readyAt <= Date.now()) refreshMayorSite(site);
  }
  if (kakaoT > 0) kakaoT -= dt;
  updateNeeds(dt); updateWeather(dt); updateFest(dt); updateGear(dt); updatePass(dt); updateAmb(dt);
  { const ws = (P.mode === 'town' || P.mode === 'mission') ? .72 : 1; if (P.mode !== 'express' && P.mode !== 'travel' && player.scale.x !== ws) player.scale.setScalar(ws); }
  // Tag/Nacht (Polarnacht mit kurzer Dämmerung)
  fpsAcc += now - (PREVF || now); PREVF = now; fpsN++; if (fpsAcc > 2000 && !TEST) { const fps = fpsN * 1000 / fpsAcc; fpsAcc = 0; fpsN = 0; QUAL.fps = fps; const np = fps < 48 ? Math.max(PRMIN, PR - .15) : fps > 57 ? Math.min(PRMAX, PR + .1) : PR; if (Math.abs(np - PR) > .01) { PR = np; renderer.setPixelRatio(PR); fit(); if (composer) { composer.setPixelRatio(PR); composer.setSize(innerWidth, innerHeight); } } QUAL.slow = PR <= PRMIN + .01 && fps < 40 ? Math.min(3, QUAL.slow + 1) : fps > 52 ? Math.max(0, QUAL.slow - 1) : QUAL.slow; renderer.shadowMap.autoUpdate = QUAL.slow < 2; }
  if (!renderer.shadowMap.autoUpdate) { QUAL.f = (QUAL.f || 0) + 1; if (QUAL.f % 3 === 0) renderer.shadowMap.needsUpdate = true; }
  dayT = (dayT + dt / 720) % 1; S.dayT = dayT; const day = Math.pow(Math.max(0, Math.sin(dayT * Math.PI * 2)), 1.2) * .8; DAYV = day;
  sky.material.uniforms.uTime.value = T; sky.material.uniforms.uNight.value = 1 - day; { const u = sky.material.uniforms.uAur; if (u) { const tg = WX.kind === 'nordlicht' ? 2.6 : WX.kind === 'klar' ? 1.1 : WX.kind === 'sturm' || WX.kind === 'nebel' ? 0 : .5; u.value += (tg - u.value) * Math.min(1, dt * .3); } }
  const SEL = Math.sin(dayT * Math.PI * 2) * .55, SAZ = dayT * Math.PI * 2 + 1.1; SUNDIR.set(Math.cos(SAZ) * Math.cos(SEL), Math.sin(SEL), Math.sin(SAZ) * Math.cos(SEL));
  { const U = sky.material.uniforms; if (U.uSun) { U.uSun.value.copy(SUNDIR); const ct = { klar: 0, nordlicht: .05, leicht: .55, schnee: .8, sturm: 1, nebel: .95, gewitter: 1 }[WX.kind] ?? .5; U.uCloud.value += (ct - U.uCloud.value) * Math.min(1, dt * .2); } }
  const low = 1 - Math.min(1, Math.abs(SEL) / .2);
  hemi.intensity = .75 + day * .9; sun.intensity = 1.2 + day * 1.4 + (S.motion === false ? 0 : (WX.flash || 0)); if (SEL > 0) sun.color.setRGB(.75 + day * .25 + low * .25, .82 + day * .1 - low * .2, 1 - day * .15 - low * .45); else sun.color.setRGB(.62, .72, 1);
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
    if (!S.cozy && (S.food < 15 || S.energy < 15)) sp *= .75;
    sp *= LIVING.pace();
    if (S.shoes) sp *= 1.15; if (S.pw && S.pw.turbo && P.scene === village) sp *= 1.6; if (POW.riesT > 0) sp *= 1.5; if (S.skates && P.scene === village && W.onIce(P.pos.x, P.pos.z)) sp *= 2; if (S.ski && P.scene === village && Math.hypot(P.pos.x, P.pos.z) > 75) sp *= S.skiJet ? 1.6 : 1.25;
    sp *= speedMul();
    if (inVillage && (WX.kind === 'sturm' || KAT.on?.k === 'sturm')) sp *= .82;
    if (P.mode === 'mission') sp *= 1.6;
    const fx = -Math.sin(CAM.yaw), fz = -Math.cos(CAM.yaw);
    const mx = (fx * iy + -fz * ix) * mag * sp, mz = (fz * iy + fx * ix) * mag * sp;
    const ice = inVillage && W.onIce(P.pos.x, P.pos.z); const accel = mx * P.vel.x + mz * P.vel.z > 0 || Math.hypot(P.vel.x, P.vel.z) < .5; const k = ice ? (LIVING.boots() ? 4 : 1.2) : (mag > .05 ? (accel ? 14 : 9) : 7.5);
    if (P.onG && !ice && P.speed > 6 && mag > .3 && (mx * P.vel.x + mz * P.vel.z) < 0 && Math.random() < dt * 30) FX.emit(P.pos, 2, { speed: 1.4, life: .45, size: .35, grav: 2, up: .3 });
    P.vel.x += (mx - P.vel.x) * Math.min(1, dt * k); P.vel.z += (mz - P.vel.z) * Math.min(1, dt * k);
    P.pos.x += P.vel.x * dt; P.pos.z += P.vel.z * dt;
    P.speed = Math.hypot(P.vel.x, P.vel.z);
    if (P.speed > .3) { const a = Math.atan2(P.vel.x, P.vel.z); let d = a - player.rotation.y; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2; player.rotation.y += d * Math.min(1, dt * 10); }
    const bx0 = P.pos.x, bz0 = P.pos.z;
    if (inVillage) { collide(P.pos, colliders, circles); const r = Math.hypot(P.pos.x, P.pos.z); if (r > W.WORLD_RADIUS - 15) { const k = (W.WORLD_RADIUS - 15) / r; P.pos.x *= k; P.pos.z *= k; } }
    else collide(P.pos, RM.colliders, RM.circles);
    const pushed0 = Math.hypot(P.pos.x - bx0, P.pos.z - bz0);
    const terrain = inVillage ? W.H(P.pos.x, P.pos.z) : 0;
    const harborWater = inVillage && Math.hypot(P.pos.x - W.HARBOR.x, P.pos.z - W.HARBOR.z) < W.HARBOR.r && terrain < W.HARBOR.y;
    const base = inVillage ? (ice ? .02 : harborWater ? W.HARBOR.y - .38 : terrain) : P.mode === 'town' ? tgy(P.pos.x, P.pos.z) : 0;
    const gy = inVillage ? supportY(P.pos, colliders, circles, base) : supportY(P.pos, RM.colliders, RM.circles, base);
    const jumpHeld = K.Space || holdJ;
    P.coy = P.onG ? .12 : Math.max(0, (P.coy || 0) - dt); if (jumpPressed) P.jbuf = .14; else P.jbuf = Math.max(0, (P.jbuf || 0) - dt);
    if (P.jbuf > 0 && P.coy > 0 && !P.onG && P.jumps === 0 && P.mode !== 'build') { P.onG = true; }
    if (!jumpHeld && P.vy > 3 && P.jumps === 1 && !P.cut) { P.vy *= .55; P.cut = true; }
    if (P.jbuf > 0 && P.onG && !jumpPressed && P.mode !== 'build') jumpPressed = true;
    if (jumpPressed && P.mode !== 'build') {
      P.jbuf = 0; P.coy = 0; P.cut = false; haptic(12);
      if (P.onG) { P.vy = 8.2 * (S.pw && S.pw.sprung ? 1.9 : 1); P.onG = false; P.jumps = 1; sfx('jump'); FX.emit(P.pos, 8, { speed: 1.5, life: .5, size: .4, grav: 2 }); if (P.mode === 'mission') MS.noise += 6; }
      else if (P.jumps < 2) { P.vy = 7.6 * (S.pw && S.pw.sprung ? 1.6 : 1); P.jumps = 2; P.flip = 1; sfx('jump'); tone2(); FX.emit(P.pos.clone().setY(P.pos.y + .4), 14, { speed: 2, life: .6, size: .25, glow: 1, color: 0xffe7a0, grav: 0 }); if (P.mode === 'mission') MS.noise += 8; }
    }
    P.glide = !P.onG && P.vy < 0 && jumpHeld && P.jumps >= 1 && P.airT > .25;
    if (climbStep(dt, pushed0, mag, jumpHeld)) { P.glide = false; P.vy = 3.6; P.jumps = 1; } else P.vy -= (P.glide ? 6 : 20) * dt; if (P.glide) { P.vy = Math.max(P.vy, -2.2); if (Math.random() < dt * 20) FX.emit(P.pos.clone().setY(P.pos.y + .2), 1, { speed: .3, life: .8, size: .18, glow: 1, color: 0xbfe6ff, grav: -0.3 }); }
    if (POW.flugT > 0 && jumpHeld) { P.vy = Math.max(P.vy, 7); P.glide = false; if (Math.random() < dt * 15) FX.emit(P.pos.clone(), 2, { speed: 1, life: .5, size: .25, glow: 1, color: 0xff4040, grav: 2 }); }
    const wasAir = !P.onG; P.pos.y += P.vy * dt;
    if (P.pos.y <= gy) {
      if (wasAir) { const hard = -P.vy; if (hard > 4) { P.land = Math.min(1, hard / 14); CAM.shake = Math.min(.35, hard * .025); if (hard > 9) haptic(25); FX.emit(P.pos, Math.min(22, 6 + hard * 1.2), { speed: 1.2 + hard * .15, life: .7, size: .45, grav: 3, up: .6 }); sfx('step'); if (P.mode === 'mission') MS.noise += hard > 9 ? 10 : 3; } }
      P.pos.y = gy; P.vy = 0; P.onG = true; P.jumps = 0; P.airT = 0;
    } else if (P.pos.y > gy + .05) { P.onG = false; P.airT += dt; }
    P.flip = Math.max(0, P.flip - dt * 2.2); P.land = Math.max(0, P.land - dt * 5); P.cheer = Math.max(0, P.cheer - dt); P.throwT = Math.max(0, P.throwT - dt);
    player.position.copy(P.pos);
    MD.animateWichtel(player, dt, P.onG ? P.speed : 0, { ride: GEAR.riding, air: !P.onG && !GEAR.riding, vy: P.climbing || P.hanging ? 5 : P.vy, glide: P.glide, flip: P.flip, land: P.land, cheer: P.cheer, throwT: P.throwT, sneak: P.mode === 'mission' && P.speed < 4.6 });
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
  updateBalls(dt); FX.update(dt); if (P.mode === 'walk' || P.mode === 'fly') updateQuest(dt); updateExpansion(dt); try { updateTeam(dt); } catch (e) { } try { snowOnFigures(dt); } catch (e) { } try { updateThinIce(dt); } catch (e) { console.error(e); } try { updateWishes(dt); updateSB(dt); updateHide(dt); if (P.scene === village) { updateSecrets(); updateFarm(dt); updateHouse(dt); updateGang(dt); updateAlarms(dt); updateMayor(dt); updateDorfer(dt); updateShow(dt); updateLod(dt); updateUprising(dt); updateKat(dt); updateTV(dt); updateChamp(dt); updateNight(dt); updateSpy(dt); updateHeli(dt); updateJob(dt); if (NEU.blue) NEU.blue.material.emissiveIntensity = Math.sin(T * 7) > 0 ? 3 : .2; } } catch (e) { console.error(e); } try { if (P.scene === village) { updateWood(dt); if (P.mode !== 'fly') mobEffects(dt, mobil); else mobEffects(dt, mobil); } } catch (e) { console.error(e); }
  for (const s of starMeshes) if (s.visible) { s.rotation.y += dt * 2; s.position.y += Math.sin(T * 2 + s.userData.i) * .004; if (P.mode === 'walk' && s.position.distanceTo(player.position.clone().setY(player.position.y + .8)) < 1.4) collectStar(s); }
  // NPC
  { const ph = day > .3 ? 'tag' : day > .02 ? 'abend' : 'nacht'; if (ph !== PHASE) { PHASE = ph; npcs.forEach(n => { if (!n.d.stay) { n.target = null; n.wait = Math.random() * 3; } }); if (inVillage && P.mode === 'walk') toast(ph === 'tag' ? '☀️ Der Wichtel-Tag beginnt: Alle gehen an die Arbeit.' : ph === 'abend' ? '🌆 Feierabend! Die Wichtel bummeln durchs Dorf.' : '🌙 Nacht im Dorf: Die meisten Wichtel gehen schlafen. Zeit für Streiche bei den Menschen!', 3500); } }
  if (inVillage) for (const n of npcs) {
    const m = n.m, d = m.position.distanceTo(P.pos);
    if (n.roadInjury) continue;
    if (n.scnHide) { m.visible = false; continue; }
    if (d > 80 && n.d.n !== questNpc() && !SCN.on) { if (m.visible) { m.visible = false; n.farHide = 1; } continue; } else if (n.farHide) { n.farHide = 0; m.visible = true; }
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
    snow.position.y += (Math.max(0, P.pos.y - 9) - snow.position.y) * Math.min(1, dt * 3);
    snow.userData.update(dt, P.pos.x, P.pos.z, T); smoke.userData.update(dt);
    { const L = SUNDIR.y > 0 ? SUNDIR : _moonD.copy(SUNDIR).negate(); const ly = Math.max(L.y, .32), k = Math.sqrt(Math.max(.0001, 1 - ly * ly)) / (Math.hypot(L.x, L.z) || 1); sun.position.set(P.pos.x + L.x * k * 64, P.pos.y + ly * 64, P.pos.z + L.z * k * 64); } sun.target.position.copy(P.pos);
  }
  if (P.mode === 'mission') updateMission(dt);
  if (IN && P.scene === IN.scene) { IN.anim.forEach(f => f(T, dt)); if (IN.mall) updateMall(dt); if (IN.vault) updateVaultMain(dt); updateSecurity(dt); }
  updateCops(dt); updatePowers(dt); updateJail(dt); updatePet(dt); updateVeh(dt); updateAch(dt); updateGondel(dt); updateFW(dt); updatePoliceCar(dt); updateChaseMusic(dt); updateNoise(dt); updateWitness(dt);
  if (POLHQ.cars.length) { const on = (T * 3 | 0) % 2; for (const c of POLHQ.cars) { c.userData.lb[0].material.emissiveIntensity = CR.wanted && on ? 3 : .3; c.userData.lb[1].material.emissiveIntensity = CR.wanted && !on ? 3 : .3; } if (POLHQ.heliRotor) POLHQ.heliRotor.rotation.y += dt * (CR.wanted >= 4 ? 30 : .2); if (POLHQ.flag) POLHQ.flag.rotation.y = Math.sin(T * 2) * .3; }
  if (TOWN && P.scene === TOWN.scene) { TR.LIFE.focus.copy(P.pos); TR.LIFE.rel = P.pos.y - tgy(P.pos.x, P.pos.z); TR.LIFE.day = day; TR.LIFE.push = null; TR.LIFE.honk = null; TR.LIFE.bump = null; TR.LIFE.flash = null;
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
  CAM.tgt.lerp(new THREE.Vector3(tgt.x, tgt.y + (P.mode === 'fly' ? 2 : 1.5), tgt.z), P.mode === 'title' || CAM.snap ? 1 : Math.min(1, dt * 10));
  if (SCN.on) sceneCam(dt);
  let dist = CAM.dist, yaw = CAM.yaw, pitch = CAM.pitch;
  if (P.mode === 'tfly') { dist = 14; yaw = TF.yaw + Math.PI; pitch = .3 - TF.pitch * .4; CAM.yaw += (yaw - CAM.yaw) * .05; }
  if (P.mode === 'bus') { dist = 20; pitch = .42; yaw = BUS.m.rotation.y + Math.PI / 2 + Math.PI + .5; CAM.yaw += (yaw - CAM.yaw) * .03; yaw = CAM.yaw; }
  if (P.mode === 'fly') { dist = 13; yaw = F.yaw + Math.PI; pitch = .28 - F.pitch * .4; CAM.yaw += (yaw - CAM.yaw) * .05; }
  if (P.mode === 'title') { dist = 48; pitch = .3; }
  if (P.mode === 'lifeTransport' && TRANSPORT.ride()) { dist = 11; pitch = .36; yaw = TRANSPORT.ride().yaw + Math.PI; }
  if (P.mode === 'veh' && VEH.cur) { dist = VEH.cur.k === 'bully' || VEH.cur.k === 'feuer' ? 13 : 10; pitch = .3; yaw = VEH.yaw + Math.PI; CAM.yaw += (yaw - CAM.yaw) * .06; yaw = CAM.yaw; }
  if (P.mode === 'travel') { if (TRV && TRV.self) { dist = 12; pitch = .3; yaw = FL.V.yaw + Math.PI; CAM.yaw += (yaw - CAM.yaw) * .08; } else { dist = 9; pitch = .25; yaw = -Math.PI / 2 + Math.sin(T * .3) * .6; } }
  if (S.cameraNear && ['walk','inside','town'].includes(P.mode)) dist *= .75;
  const cp = new THREE.Vector3(CAM.tgt.x + Math.sin(yaw) * Math.cos(pitch) * dist, CAM.tgt.y + Math.sin(pitch) * dist, CAM.tgt.z + Math.cos(yaw) * Math.cos(pitch) * dist);
  if (inVillage) { const gh = W.H(cp.x, cp.z) + .6; if (cp.y < gh) cp.y = gh; if (P.mode === 'walk' || P.mode === 'build') cp.copy(camBlock(CAM.tgt, cp)); } else { const RMc = P.mode === 'inside' ? IN : P.mode === 'mission' ? MS.kh : null; if (P.mode === 'inside' && IN.vault && P.pos.x > 20) {
    cp.x = THREE.MathUtils.clamp(cp.x, IN.vault.kx - 3.55, IN.vault.kx + 3.55);
    cp.z = THREE.MathUtils.clamp(cp.z, -IN.D + .6, IN.D - .6);
    cp.y = Math.min(cp.y, 4.25);
  } else if (P.mode === 'inside' && IN.attic && P.pos.x > 21) {
    cp.x = THREE.MathUtils.clamp(cp.x, 21.8, 32.2);
    cp.z = THREE.MathUtils.clamp(cp.z, -3.7, 3.7);
    cp.y = Math.min(cp.y, 6.85);
  } else if (RMc) { cp.x = Math.max(-RMc.W + .6, Math.min(RMc.W - .6, cp.x)); cp.z = Math.max(-RMc.D + .6, Math.min(RMc.D - .6, cp.z)); cp.y = Math.min(cp.y, P.mode === 'inside' ? (IN.mall ? (P.pos.y > IN.up - .6 ? 9.6 : IN.up - .7) : IN.D > 7.5 && W.HOUSE.kind === 'gross' && IN.door && IN.door.id === 'home' ? 6.8 : 3.7) : 10); } }
  if (TOWN && TOWN.th && P.scene === TOWN.scene) { const gh = TOWN.th(cp.x, cp.z) + 1.5; if (cp.y < gh) cp.y = gh; }
  if (!inVillage && (P.mode === 'town' || P.mode === 'mission' || P.mode === 'inside')) { const RMb = P.mode === 'town' ? TOWN : P.mode === 'mission' ? MS.kh : IN; if (RMb && RMb.colliders) cp.copy(camBlock(CAM.tgt, cp, RMb.colliders)); }
  { const want = cp.distanceTo(CAM.tgt); CAM.cd = CAM.cd === undefined ? want : (want < CAM.cd ? want : CAM.cd + (want - CAM.cd) * Math.min(1, dt * 2.5)); if (CAM.cd < want - .01) cp.sub(CAM.tgt).setLength(CAM.cd).add(CAM.tgt); }
  camera.position.lerp(cp, P.mode === 'title' || CAM.snap ? 1 : Math.min(1, dt * 8));
  CAM.snap = false;
  { const run = (P.mode === 'walk' || P.mode === 'town') ? Math.max(0, Math.min(1, (P.speed - 5) / 4)) : 0; const fov = 60 + run * 6; if (Math.abs(camera.fov - fov) > .05) { camera.fov += (fov - camera.fov) * Math.min(1, dt * 4); camera.updateProjectionMatrix(); } }
  if (CAM.shake > 0) { CAM.shake = Math.max(0, CAM.shake - dt * 1.6); if (S.motion !== false) camera.position.y -= Math.sin(T * 60) * CAM.shake * .3; }
  { const nr = (TOWN && P.scene === TOWN.scene && P.mode !== 'mission') ? (P.mode === 'tfly' || P.mode === 'bus' ? .8 : .3) : .1; if (camera.near !== nr) { camera.near = nr; camera.updateProjectionMatrix(); } }
  camera.lookAt(CAM.tgt);
  if(P.mode==='veh'&&VEH.cur&&VEH.view==='hood'){
    const car=VEH.cur.m,forward=new THREE.Vector3(0,.045,1).applyQuaternion(car.quaternion);
    camera.position.copy(car.position).add(new THREE.Vector3(0,1.68,.44).applyQuaternion(car.quaternion));
    camera.lookAt(camera.position.clone().addScaledVector(forward,15));
  }
  expansionCamera();
  // Interaktionen
  near = (P.mode === 'walk' || P.mode === 'fly' || P.mode === 'mission' || P.mode === 'inside' || P.mode === 'town') ? findNear() : null;
  const pr = $('#prompt'); if (near) { pr.textContent = (isTouch ? '✋ ' : '[E] ') + near.label; pr.classList.add('on'); } else pr.classList.remove('on');
  document.body.classList.toggle('guide-drive', ['veh','lifeTransport','alpineRun','winterRide'].includes(P.mode));
  if (actionPressed) { if (P.mode === 'lifeTransport') TRANSPORT.leave(); else if (P.mode === 'ui' && P.uiAction) P.uiAction(); else if (near && near.t !== 'prank') interact(near); else if (P.mode === 'build') placeNow(); }
  if (P.mode !== 'ui') P.uiAction = null;
  actionPressed = false; jumpPressed = false;
  // Kompass zum Ziel
  let tt = P.mode === 'walk' || P.mode === 'fly' ? tutTarget() : null; const cmp = $('#compass');
  if (P.mode === 'walk' || P.mode === 'fly') tt = expansionTarget() || GUIDE.target() || pinTarget() || FRONTIER.target() || LOST.target() || TRANSPORT.target() || OUTDOORS.target() || LIVING.target() || tt;
  if (P.mode === 'lifeTransport') tt = TRANSPORT.target();
  if (P.mode === 'mission' && MS.kh) { let best = null, bd = 1e9; for (const k of MS.todo) if (!MS.done.includes(k)) { const sp = MS.kh.spots[k], d = Math.hypot(sp.pos.x - P.pos.x, sp.pos.z - P.pos.z); if (d < bd) { bd = d; best = { txt: sp.name, pos: sp.pos }; } } tt = best || { txt: 'Zurück zur Wichteltür', pos: MS.kh.exit }; for (const k in MS.marks) MS.marks[k].material.opacity = .5 + Math.sin(T * 4) * .35; }
  if (P.mode === 'town' && TOWN && TOWN.houses && TOWN.houses.length) { let best = null, bd = 1e9, any = null, ad = 1e9; for (const h of TOWN.houses) { const d = Math.hypot(h.pos.x - P.pos.x, h.pos.z - P.pos.z); if (d < ad) { ad = d; any = h; } if (!h.done && d < bd) { bd = d; best = h; } } const h = best || any; if (h) tt = { txt: '🏠 Kinderhaus' + (h.name ? ': ' + h.name : ''), pos: h.pos }; }
  if (tt && tt.pos) { const dx = tt.pos.x - P.pos.x, dz = tt.pos.z - P.pos.z, a = Math.atan2(dx, dz) - (CAM.yaw + Math.PI); cmp.classList.add('on'); $('#carrow').style.transform = `rotate(${-a}rad)`; $('#ctext').textContent = tt.txt; $('#cdist').textContent = Math.round(Math.hypot(dx, dz)) + ' m'; } else cmp.classList.remove('on');
  CH.tick(Math.min(dt, .1));
  if (QP.has('qa') && window.__cam) { const c = window.__cam; camera.position.set(c[0], c[1], c[2]); camera.lookAt(c[3], c[4], c[5]); }
  if (QP.has('qa') && window.__look) { const v = window.__look; camera.position.set(P.pos.x, 2.5, P.pos.z); camera.lookAt(P.pos.x + v[0] * 50, 2.5 + v[1] * 50, P.pos.z + v[2] * 50); }
  if (composer && P.scene === village) { renderPass.scene = P.scene; composer.render(); } else renderer.render(P.scene, camera);
  if (!window.__ready) { window.__ready = 1; $('#loading').classList.remove('on'); }
}
ensureDay(); hud(); needs(); festivals(); renderTool(); $('#mission').addEventListener('click', () => $('#mission').classList.toggle('mini')); title();
requestAnimationFrame(frame);
window.__dbg = { LUX, autoPanel, AUTOHAUS, HUNTS, HUNT, huntPanel, huntNear, gangHit, YARD, toYard, updateGangJail, nightLoot, toolPanel, court, luxuryCars, posterOn, HELI, get balls() { return balls; }, quickMenu, ideas, drawWorldMap, PCAR, exportSave, GONDEL, gondelRide, fwShop, fwLaunch, FW, photoMode, champPanel, hockey, speedSkate, CHAMP, NW, SPY, spyPhoto, petSkill, updateSpy, VEH, enterVeh, exitVeh, KAT, startBlackout, startStorm, startAvalanche, endKat, tutorial, achPanel, clubDoor, casting, phoneBtn, UP, upHit, startUprising, resistPanel, updateLod, LODS, ESTATES, estatePanel, startJob, JOB, jobAct, endJob, addSecurity, secAlarm, palastSafe, JAIL, jail, jailWork, mayorEarn, mayorLv, growPalace, startShow, SHOW, PET, petRefresh, waffenPanel, newsBanner, POW, usePower, zauberPanel, DORF_NPC, TCLUES, TREAS, findClue, openVault, vaultChest, gottfriedTalk, MAYOR, PALACE, burnAt, refuseTax, taxDemand, CR, GANG, crime, arrest, startHeist, rolfTalk, breakIn, HIDEOUT, clearWanted, applyHouse, HTYPES, HX, startHouse, baufirmaPanel, sleepLong, inPool, doSlide, get player() { return player; }, save, spotAct, NEU, eatNow, bankPanel, THREE, FA, milkCow, HIDE, hideStart, SECRETS, SECM, useSecret, MUS, musicKind, SB, sbStart, wishes, wishTalk, giveGift, camera, sky, WX, SUNDIR, THIN, CLIMB, pollPad, WOOD, CRASH, mobDamage, mobRepair, woodNear, chopTree, chopLog, holzShop, F, mobil, K0, placeStory, TEAM, SCN, STP, colliders, circles, W, setDay2: v => { dayT = v; }, getDay: () => dayT, TR, travelTo, getTOWN: () => TOWN, worldMap, waitExpress, enterBuilding, exitBuilding, REG, getIN: () => IN, Q, qState, setupStep, stepDone, questEvent, questTalk, QS, targets, npcs, throwBall, renderer, village, S, P, V, MS, startMission, endMission, useTool, S, setDay: v => { dayT = v; }, get TOWN() { return TOWN; }, getTRV: () => TRV, startFly, land, JOBS, toggleMap, CAM, interact, findNear: () => near };

// ================= Freier Flug über echten Städten + Wichtel-Bus =================
const TF = { m: null, speed: 0, yaw: 0, pitch: 0, roll: 0 }; window.__tf = { start: a => startTownFly(a), land: () => landTownFly(), upd: dt => updateTownFly(dt), TF };
function townBounds() { const o = TOWN && TOWN.dest && TR.OSM[TOWN.dest.id]; const sc = 6.3; return o && o.hx ? [o.hx * sc, o.hz * sc] : [440 * sc, 440 * sc]; }
function parkTownMobil() {
  if (!TOWN) return; if (!TF.m) TF.m = MD.makeWichtelmobil();
  TOWN.scene.add(TF.m); TF.m.position.set(TOWN.spawn.x - 3.2, .7 + (TOWN.th ? TOWN.th(TOWN.spawn.x - 3.2, TOWN.spawn.z + 1.5) : 0), TOWN.spawn.z + 1.5); TF.m.rotation.set(0, 0, 0); TF.m.scale.setScalar(1);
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
  const gy = supportY(new THREE.Vector3(TF.m.position.x, 999, TF.m.position.z), TOWN.colliders, TOWN.circles, tgy(TF.m.position.x, TF.m.position.z));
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
    const gy0 = supportY(new THREE.Vector3(TF.m.position.x, 999, TF.m.position.z), TOWN.colliders, TOWN.circles, tgy(TF.m.position.x, TF.m.position.z));
    if (L > 60) { pitchIn = TF.m.position.y < 70 ? 1 : TF.m.position.y > 90 ? -1 : 0; speedIn = 1.4; } else { pitchIn = -1; speedIn = Math.max(.25, L / 60); if (TF.m.position.y - gy0 < 2.2) { TF.auto = null; landTownFly(); return; } } }
  const target = 24 * speedIn * ((MOBILS[S.mob] || MOBILS.classic).sp);
  TF.speed += (target - TF.speed) * Math.min(1, dt * 2);
  TF.yaw -= ix * dt * 1.4; TF.roll += (-ix * .5 - TF.roll) * Math.min(1, dt * 4);
  TF.pitch += (pitchIn * .6 - TF.pitch) * Math.min(1, dt * 3);
  const dir = new THREE.Vector3(Math.sin(TF.yaw) * Math.cos(TF.pitch), Math.sin(TF.pitch), Math.cos(TF.yaw) * Math.cos(TF.pitch));
  const m = TF.m; m.position.addScaledVector(dir, TF.speed * dt);
  const tg0 = tgy(m.position.x, m.position.z), gy = supportY(new THREE.Vector3(m.position.x, m.position.y, m.position.z), TOWN.colliders, TOWN.circles, tg0) + 1.6;
  if (m.position.y < gy) { m.position.y = gy; TF.pitch = Math.max(TF.pitch, 0); }
  // nicht durch Hauswände fliegen
  const pp = new THREE.Vector3(m.position.x, m.position.y - 1, m.position.z); collide(pp, TOWN.colliders, TOWN.circles, 1.2); const pushed = Math.hypot(pp.x - m.position.x, pp.z - m.position.z); m.position.x = pp.x; m.position.z = pp.z;
  if (pushed > .05 && TF.speed > 9 && !TF.auto) { mobDamage(Math.round(6 + TF.speed * 1.0), m, '🏠 Krach! In ein Haus geflogen!'); TF.yaw += Math.PI * .75; TF.speed *= .35; TF.pitch = .4; if (P.mode !== 'tfly') return; }
  m.position.y = Math.min(m.position.y, tg0 + 260);
  const [bx, bz] = townBounds(); if (Math.abs(m.position.x) > bx || Math.abs(m.position.z) > bz) { m.position.x = Math.max(-bx, Math.min(bx, m.position.x)); m.position.z = Math.max(-bz, Math.min(bz, m.position.z)); TF.yaw += Math.PI * dt * 1.5; }
  m.rotation.set(0, 0, 0); m.rotateY(TF.yaw - Math.PI / 2); m.rotateX(TF.roll); m.rotateZ(TF.pitch);
  if (Math.random() < dt * 40) FX.emit(m.position.clone().addScaledVector(dir, -2), 1, { speed: .4, life: 1.2, size: .45, glow: 1, color: [0x9fffd8, 0xffd27a, 0xbfe6ff][Math.floor(Math.random() * 3)], grav: 0 });
  P.pos.copy(m.position); mobEffects(dt, m);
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
  TOWN.scene.add(BUS.m); BUS.m.position.set(TOWN.spawn.x, TOWN.spawn.y + 2, TOWN.spawn.z);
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
  const sp = busStopPos(st), bg = tgy(sp.x, sp.z), bh = Math.max(bg, tgy(m.position.x, m.position.z)) + 60;
  if (BUS.ph === 'up') { m.position.y += (bh - m.position.y) * Math.min(1, dt * 1.2); if (m.position.y > bh - 10) BUS.ph = 'go'; }
  else if (BUS.ph === 'go') { const L = fly(sp, bh, 38); if (L < 60) BUS.ph = 'down'; }
  else if (BUS.ph === 'down') { const L = fly(sp, bg + 1.2, 14); if (L < 1 && m.position.y < bg + 2) { BUS.ph = 'stop'; BUS.t = 0; sfx('ok'); toast('🔔 Halt: ' + st.name + (st.micha ? ' – hier steigst du aus!' : ''), 2600);
      if (!st.micha) { const n = Math.min(BUS.pax.length, 1 + (BUS.i % 2)); for (let k = 0; k < n; k++) { const w = BUS.pax.pop(); const wp = new THREE.Vector3(); w.getWorldPosition(wp); BUS.m.remove(w); w.scale.setScalar(1); w.position.copy(wp).setY(tgy(wp.x, wp.z)); TOWN.scene.add(w); BUS.walkers.push({ w, to: st.pos.clone(), t: 0 }); } }
      else busExit(); } }
  else if (BUS.ph === 'stop') { if (BUS.t > 4.5 && !BUS.me) { BUS.i++; BUS.ph = 'up'; BUS.t = 0; const nx = BUS.stops[BUS.i]; if (nx) toast('Nächster Halt: ' + nx.name, 2200); } }
  // Wichtel, die ausgestiegen sind, laufen zur Haustür und verschwinden
  for (const wk of BUS.walkers) { if (!wk.w.parent) continue; const d = wk.to.clone().sub(wk.w.position); d.y = 0; const L = d.length(); wk.t += dt; if (L > .4) { d.normalize(); wk.w.position.addScaledVector(d, dt * 4.2); wk.w.position.y = tgy(wk.w.position.x, wk.w.position.z); wk.w.rotation.y = Math.atan2(d.x, d.z); MD.animateWichtel(wk.w, dt, 4.2, {}); } else { wk.w.scale.multiplyScalar(Math.max(0, 1 - dt * 3)); if (wk.w.scale.x < .05) { TOWN.scene.remove(wk.w); } } }
  BUS.pax.forEach((w, i) => MD.animateWichtel(w, dt, 0, { ride: true }));
  if (BUS.me && P.mode === 'bus') P.pos.copy(m.position);
  if (P.mode === 'bus') P.pos.copy(m.position);
}
function busExit() {
  if (P.mode !== 'bus') return; const st = BUS.stops[BUS.i] || BUS.stops[BUS.stops.length - 1];
  BUS.m.remove(player); player.scale.setScalar(1); TOWN.scene.add(player);
  const sp = busStopPos(st); P.mode = 'town'; P.pos.set(sp.x, tgy(sp.x, sp.z), sp.z); P.vel.set(0, 0, 0); P.vy = 0; CAM.dist = 8; CAM.pitch = .35; CAM.yaw = st.ry;
  BUS.me = true; BUS.ph = 'stop'; BUS.t = 3; setTimeout(() => { BUS.i = BUS.stops.length; BUS.t = 0; }, 2500);
  toast(st.micha ? '🏠 Du bist bei Michas Haus! Durch die Wichteltür (grüner Ring) kommst du hinein.' : '👋 Ausgestiegen bei ' + st.name + '.', 4200); sfx('bell');
  if (!TF.m || TF.m.parent !== TOWN.scene) { parkTownMobil(); TF.m.position.set(sp.x + 5, .7 + tgy(sp.x + 5, sp.z + 4), sp.z + 4); }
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
  if (s.act === 'lifeAction' || s.act === 'mysteryAction') { s.fn(); return; }
  if (s.act === 'mayorOffice') { mayorEstatePanel(); return; }
  if (s.act === 'upstairs') { expansionTeleport(s.dest, 0); return; }
  if (s.act === 'atticBed') { sleepLong('im Dachzimmer'); return; }
  S.bag = S.bag || {}; S.fridge = S.fridge || {}; S.meals = S.meals || {};
  if (s.act === 'furnish') { furnMenu(); return; }
  if (s.act && s.act.startsWith('mall_')) { mallShop(s.k || s.act.slice(5)); return; }
  if (s.act === 'vault_chest') { vaultChest(); return; }
  if (s.act === 'vault_up') { const room = IN; fade(() => { if (IN === room) expansionTeleport(room.vault.cps[0], 0); }); toast('🪜 Puh! Du bist wieder oben am Anfang. Nochmal!', 3000); return; }
  if (s.act === 'bank') { bankPanel(); return; } if (s.act === 'tresor') { breakIn('bank'); return; }
  if (s.act === 'schublade') { breakIn('house'); return; }
  if (s.act === 'feilen' || s.act === 'graben') { jailWork(s.act); return; }
  if (s.act === 'nloot') { nightLootAct(s); return; } if (s.act === 'done') { toast('Hier ist nichts mehr.', 1500); return; }
  if (s.act === 'lock') { S.locked = !S.locked; sfx('click'); toast(S.locked ? '🔒 Haustür abgeschlossen. Räuber kommen nicht rein.' : '🔓 Haustür offen. Pass auf, nachts kommen manchmal Räuber!', 3000); save(); return; }
  if (s.act === 'jewel') { jewelPanel(s.k); return; } if (s.act === 'kleider') { kleiderPanel(false); return; } if (s.act === 'spiegel') { kleiderPanel(true); return; } if (s.act === 'toys') { toysPanel(); return; }
  if (s.act === 'fahndung') { panel(`<h2>📋 Fahndung</h2><p class="say">GESUCHT: <b>Räuber Rolf</b> und seine Bande. Zuletzt gesehen im Wald hinter dem Dorf. Belohnung: 100 🍬.</p><p class="say">VERMISST: <b>Katze Mimi</b>, grau getigert. Hinweise an den Polizeiposten.</p><button class="btn" data-close>OK</button>`); return; }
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
  if (s.act === 'sleep') { sleepLong(); return; }
  if (s.act === 'sofasleep') { const ow = IN && IN.owner && IN.owner.d.n; if (ow) say(IN.owner, 'Klar, mach es dir bequem! Ich hole dir eine Decke.'); sleepLong(ow ? 'bei ' + ow + ' auf dem Sofa' : 'auf dem Sofa'); return; }
  if (s.act === 'kino') { s.scr.userData.on = !s.scr.userData.on; toast(s.scr.userData.on ? '🎬 Film läuft: «Der fliegende Wichtel». Popcorn!' : '🎬 Film aus.', 2500); if (s.scr.userData.on) { S.energy = Math.min(100, (S.energy || 0) + 10); needs(); } return; }
  if (s.act === 'whirl') { whirlNow(); return; }
  if (s.act === 'hausplan') { baufirmaPanel(s.k); return; }
  if (s.act === 'sleepOLD') { const f = $('#fade'); f.style.transition = 'opacity 1s'; f.style.opacity = 1; P.mode = 'ui'; toast('😴 Zzz … Gute Nacht, ' + (S.name || 'Wichtel') + '!', 2000);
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
function voId(st, li) { if (!st || !st._vo) return null; const id = st._vo + (li !== undefined ? '_' + li : ''); return VO_HAVE.has(id) ? id : null; }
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
function petCat(A) { A.wait = 5; A.target = null; sfx('pop'); P.cheer = .8; FX.emit(A.m.position.clone().setY(A.m.position.y + .6), 6, { speed: .6, life: 1.2, size: .3, color: 0xff6a9a, glow: 1, grav: -1 }); S.catsPetted = (S.catsPetted || 0) + 1; toast(['Miau! 😺', 'Schnurrrr … 💕', 'Die Katze reibt sich an deinem Bein.', 'Miiiau!'][S.catsPetted % 4], 1800); progress('pet'); if (S.catsPetted % 10 === 0) { addCandy(5); toast('🐈 Die Katzen mögen dich! +5 🍬'); } }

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
  { id: 'aquarium', n: 'Aquarium', p: 35, r: .8 }, { id: 'zug', n: 'Spielzeug-Eisenbahn', p: 22, r: 1.1 }, { id: 'kissen', n: 'Sitzkissen', p: 5, r: .5 }, { id: 'bett', n: 'Bett', p: 20, r: 1.3 }, { id: 'holzpferd', n: 'Holzpferd', p: 30, r: .7 }, { id: 'laterne', n: 'Laterne', p: 25, r: .4 }, { id: 'tv', n: 'Fernseher', p: 60, r: .9 }, { id: 'konsole', n: 'Spielkonsole', p: 70, r: .6 }, { id: 'lautsprecher', n: 'Musikbox', p: 30, r: .5 }, { id: 'kinderbett', n: 'Kinderbett', p: 15, r: 1 },
];
function makeFurn(id) {
  const g = new THREE.Group(), M = (c, o = {}) => new THREE.MeshStandardMaterial(Object.assign({ color: c, roughness: .7 }, o)), B = (w, h, d, m, x = 0, y = 0, z = 0) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y, z); g.add(b); return b; };
  const wood = M(0x8a5a34), dark = M(0x3a2a20), red = M(0xa8302a), green = M(0x2f6a3a), cream = M(0xe8dcc4);
  if (id === 'teppich') { const t = new THREE.Mesh(new THREE.CylinderGeometry(1.3, 1.3, .03, 32), M(0xa8302a, { roughness: 1 })); t.position.y = .02; g.add(t); const t2 = new THREE.Mesh(new THREE.TorusGeometry(1.05, .05, 6, 40), M(0xf2d8a8)); t2.rotation.x = Math.PI / 2; t2.position.y = .05; g.add(t2); }
  else if (id === 'holzpferd') { B(1.2, .5, .35, M(0xb8783a), 0, .75, 0); B(.3, .5, .3, M(0xb8783a), .6, 1.15, 0); for (const a of [-.45, .45]) for (const s of [-.12, .12]) B(.08, .5, .08, M(0x8a5a2a), a, .3, s); const r = new THREE.Mesh(new THREE.TorusGeometry(.6, .05, 6, 20, Math.PI), M(0x8a5a2a)); r.rotation.x = Math.PI / 2; r.rotation.z = Math.PI; r.position.y = .05; g.add(r); }
  else if (id === 'laterne') { B(.08, 1.3, .08, dark, 0, .65, 0); const l = new THREE.Mesh(new THREE.SphereGeometry(.22, 12, 10), M(0xffc060, { emissive: 0xff9020, emissiveIntensity: 2 })); l.position.y = 1.45; g.add(l); }
  else if (id === 'tv') { B(1.8, .5, .5, dark, 0, .25, 0); const sc = B(1.7, 1, .08, M(0x111111, { roughness: .2 }), 0, 1.05, 0); const img = new THREE.Mesh(new THREE.PlaneGeometry(1.55, .88), new THREE.MeshStandardMaterial({ color: 0x3a7ad8, emissive: 0x2a5ab8, emissiveIntensity: 1.2 })); img.position.set(0, 1.05, .05); g.add(img); }
  else if (id === 'konsole') { B(.6, .5, .5, wood, 0, .25, 0); B(.5, .12, .35, M(0xf2f2f2), 0, .56, 0); B(.22, .06, .14, M(0x2a2a2a), -.15, .65, .1); B(.22, .06, .14, M(0xc4161c), .15, .65, .1); }
  else if (id === 'lautsprecher') { B(.5, 1, .45, M(0x1a1a1a), 0, .5, 0); for (const y of [.35, .75]) { const s = new THREE.Mesh(new THREE.CylinderGeometry(.15, .15, .03, 18), M(0x555555)); s.rotation.x = Math.PI / 2; s.position.set(0, y, .23); g.add(s); } }
  else if (id === 'bett' || id === 'kinderbett') { const k = id === 'bett' ? 1 : .75; B(1.8 * k, .45, 2.8 * k, wood, 0, .25, 0); B(1.7 * k, .25, 2.7 * k, M(0xf2f2f2), 0, .58, 0); B(1.75 * k, .12, 1.8 * k, M(id === 'bett' ? 0xa8302a : 0x2a6ad8), 0, .72, .4 * k); B(1.1 * k, .2, .45 * k, M(0xffffff), 0, .78, -1.05 * k); B(1.8 * k, 1, .12, wood, 0, .6, -1.4 * k); }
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
function deliveryPurchase(item) {
  const [id,label,price]=item;
  if(!FURN.some(f=>f.id===id))return toast('Für dieses Möbel gibt es noch keinen Lieferplatz.');
  const destinations=[['stock','Ins Lager']];
  if(S.house&&!['none','ruine'].includes(S.house))destinations.push(['home','Ins Wohnhaus']);
  if(S.mayorDown)destinations.push(['buergerpalast','In die Palastlounge'],['palace_wing_familie','In den Familienflügel']);
  const p=panel(`<h2>${label}</h2><p>${formatCandy(price)} 🍬 · Wohin soll die Lieferung?</p><div class="shop">${destinations.map(([key,name])=>`<button class="buy" data-place="${key}">${name}</button>`).join('')}</div><button class="btn ghost" data-close>Abbrechen</button>`);
  p.addEventListener('click',e=>{
    const key=e.target.closest('[data-place]')?.dataset.place;
    if(!key || S.candy<price)return;
    if(key==='stock'){
      S.finv ||= {};S.finv[id]=(S.finv[id]||0)+1;
      addCandy(-price);closePanel();toast('📦 '+label+' liegt im Lager.');
      return;
    }
    const walls=[['auto','Passender Platz'],['left','Linke Wand'],['right','Rechte Wand'],['back','Rückwand']];
    const choice=panel(`<h2>${label} · Lieferplatz</h2><p>Beim Eingang in den Raum gesehen.</p><div class="shop">${walls.map(([side,name])=>`<button class="buy" data-wall="${side}">${name}</button>`).join('')}</div><button class="btn ghost" data-close>Abbrechen</button>`);
    choice.addEventListener('click',event=>{
      const side=event.target.closest('[data-wall]')?.dataset.wall;
      if(!side||S.candy<price)return;
      const list=(S.homeDeliveries ||= {})[key] ||= [];
      if(list.length>=5)return toast('In diesem Raum sind alle fünf Lieferplätze belegt.');
      list.push({id,side});
      if(IN?.door.id===key)installDeliveredObjects(IN);
      addCandy(-price);closePanel();toast('📦 '+label+' wurde geliefert.');
    });
  });
}
function installDeliveredObjects(space) {
  for(const obj of space.deliveryModels||[])space.scene.remove(obj);
  space.deliveryModels=[];
  const list=S.homeDeliveries?.[space.door.id]||[];
  for(const [index,delivery] of list.entries()){
    const {id,side}=typeof delivery==='string'?{id:delivery,side:'auto'}:delivery;
    const item=FURN.find(f=>f.id===id);
    if(!item)continue;
    const width=space.W-1.5,depth=space.D-2;
    const category=['tv','konsole','lautsprecher'].includes(id)?'media':['bett','kinderbett'].includes(id)?'sleep':'lounge';
    const sign=side==='left'?-1:side==='right'?1:category==='media'?1:-1;
    const candidates=[];
    for(let row=0;row<6;row++)for(const x of [sign*width,-sign*width,sign*width*.65,-sign*width*.65]){
      const z=(category==='sleep'?-depth:0)+(row%2?-1:1)*(Math.floor(row/2)+1)*1.4;
      if(Math.abs(z)<=depth)candidates.push({x,z});
    }
    if(side==='back')for(const x of [-width*.72,width*.72,-width*.35,width*.35,0].reverse())candidates.unshift({x,z:-depth});
    const pos=candidates.find(p=>!space.colliders.some(c=>Math.abs(p.x-c.x)<c.hw+item.r*.85&&Math.abs(p.z-c.z)<c.hd+item.r*.85)
      && !space.deliveryModels.some(o=>Math.hypot(p.x-o.position.x,p.z-o.position.z)<item.r+1)
      && !(space.door.id==='home' && (S.furn||[]).some(f=>Math.hypot(p.x-f.x,p.z-f.z)<item.r+1)));
    if(!pos)continue;
    const model=makeFurn(id);model.position.set(pos.x,0,pos.z);model.rotation.y=side==='back'&&pos.z===-depth?0:pos.x>0?-Math.PI/2:Math.PI/2;
    model.userData.delivery=index;space.scene.add(model);space.deliveryModels.push(model);
  }
}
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

// ================= Winterpässe und Dorfquartiere =================
function expansionBox(group, material, x, y, z, w, h, d) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
  mesh.position.set(x, y, z);
  mesh.receiveShadow = true;
  group.add(mesh);
  return mesh;
}

function buildVillageQuarter(d, town) {
  const wood = new THREE.MeshStandardMaterial({ color: 0x664130 });
  const lamp = new THREE.MeshBasicMaterial({ color: 0xffce7c });
  const road = new THREE.MeshStandardMaterial({ color: 0xada9a7, polygonOffset: true, polygonOffsetFactor: -2 });
  const stone = new THREE.MeshStandardMaterial({ color: 0x848c9e });
  const roof = new THREE.MeshStandardMaterial({ color: 0x9e343b });
  for (let i = 0; i < 16; i++) {
    const a = d.a + i * Math.PI / 8;
    const x = d.x + Math.cos(a) * 34, z = d.z + Math.sin(a) * 34, y = W.H(x, z);
    expansionBox(town, road, x, y + .04, z, 4.5, .12, 13.6).rotation.y = -a;
    if (i === 8 || i === 0) continue;
    const px = d.x + Math.cos(a) * 38, pz = d.z + Math.sin(a) * 38;
    const py = W.H(px, pz);
    expansionBox(town, wood, px, py + 1.15, pz, .16, 2.3, .16);
    expansionBox(town, lamp, px, py + 2.38, pz, .42, .5, .42);
    if (i % 2 === 0) continue;
    const hx = d.x + Math.cos(a) * 46, hz = d.z + Math.sin(a) * 46, hy = W.H(hx, hz);
    const ry = Math.atan2(d.x - hx, d.z - hz);
    const inn = i === 3;
    const house = MD.makeBuilding({ w: 7, d: 6, h: 4, wall: DORF_INFO[d.id].wall[i % 3], roof: DORF_INFO[d.id].roof, floors: 2, sign: inn ? 'Gasthaus' : '', seed: d.r + i });
    house.position.set(hx, hy - .15, hz);
    house.rotation.y = ry;
    town.add(house);
    colliders.push({ x: hx, z: hz, hw: 3.8, hd: 3.3, ry, top: hy + 8.5 });
    if (inn) {
      const x = hx + Math.sin(ry) * 5, z = hz + Math.cos(ry) * 5;
      V.doors.push({ id: 'gasthaus_' + d.id, name: 'Gasthaus ' + d.n, job: 'winterInn', pos: new THREE.Vector3(x, W.H(x, z), z), ry, dorf: d.id });
    }
  }
  if (d.id === 'sonnental') {
    const x = d.x + Math.cos(d.a) * 21, z = d.z + Math.sin(d.a) * 21, y = W.H(x, z);
    expansionBox(town, stone, x, y + 4, z, 10, 8, 8);
    colliders.push({ x, z, hw: 5, hd: 4, ry: 0, top: y + 8 });
    for (const dx of [-5, 5]) for (const dz of [-4, 4]) {
      expansionBox(town, stone, x + dx, y + 5.5, z + dz, 3, 11, 3);
      const peak = new THREE.Mesh(new THREE.ConeGeometry(2.4, 4, 4), roof);
      peak.position.set(x + dx, y + 13, z + dz);
      peak.rotation.y = Math.PI / 4;
      town.add(peak);
      colliders.push({ x: x + dx, z: z + dz, hw: 1.5, hd: 1.5, ry: 0, top: y + 11 });
    }
  }
}

function winterInn(d) {
  const p = panel(`<h2>🍲 ${d.name}</h2><div class="shop"><button class="buy" data-soup>Suppe · 6 🍬</button><button class="buy" data-bed>Übernachten · 10 🍬</button></div><button class="btn ghost" data-close>Hinaus</button>`);
  p.querySelector('[data-soup]').onclick = () => eatNow(['wintersuppe', 'Heisse Suppe', 6, 25, 25, 'Wärmt von innen.']);
  p.querySelector('[data-bed]').onclick = () => {
    if (S.candy < 10) return toast('Zu wenig Zuckerstangen.');
    closePanel();
    addCandy(-10);
    sleepLong('im Gasthaus');
  };
}

function villageClue(d) {
  const x = d.x + Math.cos(d.a + Math.PI) * 34, z = d.z + Math.sin(d.a + Math.PI) * 34;
  return new THREE.Vector3(x, W.H(x, z), z);
}

function expansionTarget() {
  if (UP.tower && UP.on) {
    if (UP.boss?.caught) return { txt: 'Bommel festnehmen', pos: UP.boss.m.position };
    if (BOMMEL_TOWER.phase === 'shield') {
      const relay = BOMMEL_TOWER.relays.find(o => o.visible);
      if (relay) return { txt: 'Schildkristall zerstören', pos: relay.position };
    }
    return { txt: UP.boss ? 'Bommel stoppen' : 'Bommel-Tower: Aufzug', pos: UP.boss?.m.position || BOMMEL_TOWER.entry };
  }
  if (RESCUE.active) {
    const task = RESCUE.paths[RESCUE.index];
    return { txt: '⛑️ ' + (task ? task.name : 'Zurück zur Bergwacht') + ' · ' + Math.ceil(RESCUE.time) + ' s', pos: task?.pos || RESCUE.base };
  }
  if (DAILY_CHEST.model?.visible && S.dailyChestStart === today() && S.dailyChestClaim !== today()) return { txt: '🎁 Tagesfund', pos: DAILY_CHEST.model.position };
  const active = huntCur();
  if (!active) return null;
  const [hunt, step] = active;
  if (((hunt.mystery || hunt.reward >= 45000) && S.huntGuide !== true) || (hunt.night && !isNight())) return null;
  return { txt: hunt.rival && RAS.active ? 'Rasmus: ' + Math.ceil(45 - RAS.active.time) + ' s' : hunt.n, pos: step < hunt.clues.length ? hunt.clues[step].at() : hunt.chest() };
}

function toggleVoices() {
  S.voices = !S.voices;
  if (!S.voices) window.speechSynthesis?.cancel();
  else speakWichtel('Merlin', 'Jetzt kannst du uns hören.');
  save();
  toast(S.voices ? '🗣️ Stimmen eingeschaltet.' : '🗣️ Stimmen ausgeschaltet.');
}

function speakWichtel(name, words) {
  if (!S.voices || !S.sound || !window.speechSynthesis || !window.SpeechSynthesisUtterance) return;
  const line = new SpeechSynthesisUtterance(words);
  const german = speechSynthesis.getVoices().find(voice => voice.lang === 'de-CH') ||
    speechSynthesis.getVoices().find(voice => voice.lang.startsWith('de'));
  if (german) line.voice = german;
  line.lang = german?.lang || 'de-DE';
  line.pitch = { Bommel: .76, Rolf: .91, Gottfried: 1.15, Merlin: 1.02 }[name] || 1;
  line.rate = .9;
  line.volume = THREE.MathUtils.clamp(S.volume ?? 1, 0, 1);
  speechSynthesis.cancel();
  speechSynthesis.speak(line);
}

// Das bestehende Wohnzimmer bleibt der Hauptraum. Die Treppe hat eine
// eigene Landung und führt in einen begehbaren, separat möblierten Dachraum.
function addHomeRooms(room) {
  if (room.attic) return;
  room.attic = true;
  const wood = new THREE.MeshStandardMaterial({ map: MD.T.wood, color: 0xb98b61 });
  const trim = new THREE.MeshStandardMaterial({ color: 0x493025 });
  const blanket = new THREE.MeshStandardMaterial({ color: 0x435b8a });
  const wall = new THREE.MeshStandardMaterial({ color: 0xc5a688 });
  const add = (material, x, y, z, w, h, d) => expansionBox(room.scene, material, x, y, z, w, h, d);
  const col = (x, z, hw, hd, top) => room.colliders.push({ x, z, hw, hd, ry: 0, top });
  const sx = room.W - 1.05, sz = room.D - 1.95;
  for (let i = 0; i < 5; i++) add(wood, sx, (i + 1) * .12, sz - i * .28, 1.45, (i + 1) * .24, .3);
  col(sx, sz - .55, .73, .7, 1.21);

  const ax = 27, ay = 4, az = 0;
  add(wood, ax, ay - .12, az, 11, .24, 8);
  col(ax, az, 5.5, 4, ay);
  for (const dx of [-5.5, 5.5]) {
    add(wall, ax + dx, ay + 1.5, az, .25, 3, 8.3);
    col(ax + dx, az, .125, 4.15, ay + 3);
  }
  for (const dz of [-4, 4]) {
    add(wall, ax, ay + 1.5, az + dz, 11, 3, .25);
    col(ax, az + dz, 5.5, .125, ay + 3);
  }
  add(trim, ax - 3.5, ay + .3, -1.7, 1.5, .6, 2.8);
  add(blanket, ax - 3.5, ay + .68, -1.9, 1.45, .2, 2.15);
  col(ax - 3.5, -1.7, .75, 1.4, ay + .8);
  add(trim, ax + 3.6, ay + .8, -2.7, 2.1, 1.6, .65);
  col(ax + 3.6, -2.7, 1.05, .325, ay + 1.6);
  const light = new THREE.PointLight(0xffc891, 24, 13);
  light.position.set(ax, ay + 2.7, 0);
  room.scene.add(light);
  room.spots.push(
    { pos: new THREE.Vector3(sx, 0, sz + .7), label: '⬆️ Ins Dachzimmer', act: 'upstairs', dest: new THREE.Vector3(ax, ay, 1.8) },
    { pos: new THREE.Vector3(ax, ay, 2.5), label: '⬇️ Ins Erdgeschoss', act: 'upstairs', dest: new THREE.Vector3(sx - 1.2, 0, sz + .55) },
    { pos: new THREE.Vector3(ax - 2, ay, -1.7), label: '🛏️ Im Dachzimmer schlafen', act: 'atticBed' }
  );
}

function expansionTeleport(pos, yaw, snap = true) {
  P.pos.copy(pos);
  player.position.copy(pos);
  P.vel.set(0, 0, 0);
  P.vy = 0;
  P.onG = true;
  CAM.yaw = yaw;
  if (snap) { CAM.cd = undefined; CAM.snap = true; }
}

const BOMMEL_TOWER = { entry: null, roof: null, heli: null, sceneTime: 0 };
function buildBommelTower() {
  const x = PALACE.x - 29, z = PALACE.z + 13, y = W.H(x, z);
  const masonry = new THREE.MeshStandardMaterial({ color: 0x897049 });
  const gold = new THREE.MeshStandardMaterial({ color: 0xe5ba54, metalness: .55, roughness: .4 });
  const group = new THREE.Group();
  group.visible = false;
  expansionBox(group, masonry, x, y + 9, z, 15, 18, 15);
  expansionBox(group, gold, x, y + 18.25, z, 18, .5, 18);
  expansionBox(group, gold, x, y + 18.9, z - 8.8, 18, .8, .4);
  for (const dx of [-8.8, 8.8]) expansionBox(group, gold, x + dx, y + 18.9, z, .4, .8, 18);
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(8, 2), new THREE.MeshBasicMaterial({ map: signTex('Bommel-Tower') }));
  sign.position.set(x, y + 5, z + 7.53);
  group.add(sign);
  village.add(group);
  BOMMEL_TOWER.group = group;
  BOMMEL_TOWER.collider = { x, z, hw: 9, hd: 9, ry: 0, top: y + 18.5 };
  BOMMEL_TOWER.roof = new THREE.Vector3(x, y + 18.5, z);
  BOMMEL_TOWER.entry = new THREE.Vector3(x, W.H(x, z + 10.5), z + 10.5);
  BOMMEL_TOWER.heli = makeHeli(0xd19e30);
  BOMMEL_TOWER.heli.visible = false;
  group.add(BOMMEL_TOWER.heli);
  if (S.mayorDown || mayorLv() >= 6) openTower();
}

function openTower() {
  if (BOMMEL_TOWER.group.visible) return;
  BOMMEL_TOWER.group.visible = true;
  colliders.push(BOMMEL_TOWER.collider);
}

function ascendTower() {
  const fight = BOMMEL_TOWER, roof = fight.roof;
  expansionTeleport(roof.clone().add(new THREE.Vector3(0, 0, 7)), 0);
  if (!UP.on || UP.boss) return;
  UP.boss = mkActor({ coat: 'coatRed', hat: 0x252134, beard: true }, roof.x, roof.z - 5, { name: 'Bürgermeister Bommel', boss: 1, hp: 5 });
  UP.boss.m.position.y = roof.y;
  const ice = new THREE.MeshStandardMaterial({ color: 0x83e0ff, emissive: 0x32aaff, emissiveIntensity: 1.7 });
  fight.relays = [[-6, -4], [6, -4], [0, 3]].map(([x, z]) => {
    const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(.83), ice);
    crystal.position.copy(roof).add(new THREE.Vector3(x, 1.1, z));
    village.add(crystal);
    return crystal;
  });
  fight.shield = new THREE.Mesh(new THREE.SphereGeometry(1.6, 16, 12), new THREE.MeshBasicMaterial({ color: 0x76d8ff, transparent: true, opacity: .29, depthWrite: false }));
  village.add(fight.shield);
  fight.attackRing = new THREE.Mesh(new THREE.RingGeometry(2.55, 2.8, 36), new THREE.MeshBasicMaterial({ color: 0xff4a38, side: THREE.DoubleSide, transparent: true, opacity: .9, depthWrite: false }));
  fight.attackRing.rotation.x = -Math.PI / 2;
  fight.attackRing.visible = false;
  village.add(fight.attackRing);
  Object.assign(fight, { phase: 'shield', hearts: 5, sceneTime: 3.2, stageTime: 0, attack: 1.8, warning: 0, immune: 0, hitDelay: 0 });
  const hud = document.createElement('div');
  hud.id = 'bommelBattle';
  hud.className = 'card';
  hud.setAttribute('role', 'status');
  hud.style.cssText = 'position:fixed;bottom:18%;left:50%;transform:translateX(-50%);z-index:16;text-align:center;padding:7px 14px;max-width:54vw;pointer-events:none';
  document.body.append(hud);
  fight.hud = hud;
  renderTowerFight();
  speakWichtel('Bommel', 'Mein Eisschild hält ewig! Du kommst hier nie durch.');
}

function renderTowerFight() {
  const f = BOMMEL_TOWER;
  if (!f.hud) return;
  const phase = {
    shield: 'I · Eisschild · ' + (f.relays?.filter(o => o.visible).length || 0) + ' Kristalle',
    duel: 'II · Duell · Bommel ' + UP.boss.hp + ' ♥',
    flight: 'III · Flucht · ' + (f.open ? 'Rotor frei!' : 'Rotor abgedeckt') + ' · ' + UP.boss.hp + ' Treffer',
    surrender: 'Bommel gibt auf · Festnehmen'
  }[f.phase];
  f.hud.textContent = phase + ' · ' + '♥'.repeat(f.hearts) + '♡'.repeat(5 - f.hearts);
}

function towerAimTargets() {
  const f = BOMMEL_TOWER;
  if (!UP.on || !UP.boss || !UP.tower || UP.boss.caught) return [];
  if (f.phase === 'shield') return f.relays.filter(o => o.visible).map(o => o.position);
  return f.phase === 'flight' ? [f.heli.userData.rot.getWorldPosition(new THREE.Vector3())] : [];
}

function towerRelayHit(pos) {
  const f = BOMMEL_TOWER;
  if (!UP.on || f.sceneTime > 0) return false;
  if (f.phase === 'flight' && f.heli.userData.rot.getWorldPosition(new THREE.Vector3()).distanceToSquared(pos) < 1.35 ** 2) {
    towerHit(UP.boss);
    return true;
  }
  if (f.phase !== 'shield') return false;
  const relay = f.relays.find(o => o.visible && o.position.distanceToSquared(pos) < .95 ** 2);
  if (!relay) return false;
  relay.visible = false;
  FX.emit(relay.position, 28, { color: 0x6adfff, glow: 1, speed: 3, life: .8, size: .26 });
  sfx('star');
  if (f.relays.every(o => !o.visible)) {
    f.phase = 'duel';
    f.stageTime = 0;
    f.shield.visible = false;
    f.attack = .9;
    speakWichtel('Bommel', 'Mein Schild! Jetzt reicht es!');
    toast('⚔️ Jetzt ist Bommel verwundbar. Weich den roten Kreisen aus!', 5000);
  }
  renderTowerFight();
  return true;
}

function towerHit(b) {
  const f = BOMMEL_TOWER;
  if (b.caught || f.sceneTime > 0 || f.hitDelay > 0 || f.phase === 'shield' || (f.phase === 'flight' && !f.open)) return true;
  f.hitDelay = .3;
  b.hp--;
  sfx('ok');
  if (b.hp > 0) { renderTowerFight(); return true; }
  if (f.phase === 'duel') {
    f.phase = 'flight';
    b.hp = 4;
    f.stageTime = 0;
    f.attack = 1;
    f.warning = 0;
    f.attackRing.visible = false;
    f.heli.visible = true;
    f.heli.position.copy(f.roof).z -= 5;
    f.sceneTime = 2.4;
    speakWichtel('Bommel', 'Zum Helikopter! Diesmal erwischst du mich nicht!');
    toast('🚁 Nach jedem Angriff leuchtet der Rotor grün. Dann kannst du ihn treffen.', 5000);
  } else {
    f.phase = 'surrender';
    b.caught = true;
    f.attackRing.visible = false;
    speakWichtel('Bommel', 'Ich lande! Ich gebe auf.');
    toast('✊ Geh zu Bommel und nimm ihn fest.', 5000);
  }
  renderTowerFight();
  return true;
}

function towerDamage() {
  const f = BOMMEL_TOWER;
  if (!UP.on || !UP.boss || UP.boss.caught || f.immune > 0 || P.pos.y < f.roof.y - .6) return;
  f.immune = 1.1;
  f.hearts--;
  CAM.shake = .45;
  haptic(120);
  if (f.hearts <= 0) {
    f.hearts = 5;
    f.warning = 0;
    f.attackRing.visible = false;
    f.attack = 1.4;
    expansionTeleport(f.roof.clone().add(new THREE.Vector3(0, 0, 7)), 0);
    toast('🔁 Zurück auf dem Dach. Die erreichte Kampfphase bleibt erhalten.', 4200);
  }
  renderTowerFight();
}

function finishTowerFight() {
  const f = BOMMEL_TOWER;
  for (const mesh of [...f.relays, f.shield, f.attackRing]) {
    village.remove(mesh);
    mesh.geometry.dispose();
  }
  f.relays[0].material.dispose();
  f.shield.material.dispose();
  f.attackRing.material.dispose();
  f.heli.visible = false;
  f.hud.remove();
  f.hud = null;
  f.phase = null;
  for (const ball of balls) if (ball.userData.bommel) ball.userData.t = 0;
}

function updateTowerFight(dt) {
  const b = UP.boss, f = BOMMEL_TOWER, roof = f.roof;
  if (!b) return;
  if (f.sceneTime > 0) { f.sceneTime = Math.max(0, f.sceneTime - dt); return; }
  if (b.caught) {
    f.heli.position.lerp(roof.clone().add(new THREE.Vector3(0, 0, -5)), Math.min(1, dt * 2));
    b.m.position.copy(f.heli.position);
    if (f.heli.position.y - roof.y < .15) b.m.position.copy(roof).z -= 3.3;
    return;
  }
  if (P.mode !== 'walk' || P.pos.y < roof.y - .5) { f.hud.hidden = true; return; }
  f.hud.hidden = false;
  f.stageTime += dt;
  f.immune = Math.max(0, f.immune - dt);
  f.hitDelay = Math.max(0, f.hitDelay - dt);
  f.attack -= dt;
  const angle = f.stageTime * (f.phase === 'flight' ? .81 : 1.27);
  if (f.phase === 'flight') {
    const open = f.stageTime % 5.2 >= 2.8;
    if (open !== f.open) { f.open = open; renderTowerFight(); }
    f.heli.position.set(roof.x + Math.sin(angle) * 6.6, roof.y + 2.7 + Math.sin(angle * 1.4), roof.z - Math.cos(angle) * 6.6);
    f.heli.rotation.y = -angle;
    f.heli.userData.rot.rotation.y += dt * 30;
    b.m.position.copy(f.heli.position).y += .2;
    f.shield.scale.setScalar(.55);
    f.shield.position.copy(f.heli.userData.rot.getWorldPosition(new THREE.Vector3()));
    f.shield.material.color.setHex(open ? 0x67fb75 : 0xf13245);
    f.shield.visible = true;
  } else {
    const radius = f.phase === 'shield' ? 1.7 : 4.3;
    b.m.position.set(roof.x + Math.sin(angle) * radius, roof.y, roof.z - Math.cos(angle) * radius - 1.2);
    f.shield.position.copy(b.m.position).y += 1;
    for (const relay of f.relays) relay.rotation.y += dt * 1.1;
  }
  b.m.rotation.y = Math.atan2(P.pos.x - b.m.position.x, P.pos.z - b.m.position.z);
  tickA(b, dt);
  if (f.warning > 0) {
    f.warning -= dt;
    f.attackRing.material.opacity = .62 + Math.sin(f.stageTime * 19) * .28;
    if (f.warning <= 0) {
      f.attackRing.visible = false;
      FX.emit(f.attackRing.position, 45, { speed: 5, life: .6, size: .4, color: 0x99d9ff });
      if (P.pos.y - roof.y < .9 && f.attackRing.position.distanceToSquared(P.pos) < 2.8 ** 2) towerDamage();
    }
  }
  if (f.attack <= 0) {
    f.attack = f.phase === 'shield' ? 2.7 : f.phase === 'duel' ? 1.85 : 2.15;
    if (f.phase === 'shield') npcThrow(b.m, true);
    else {
      f.attackRing.position.set(P.pos.x, roof.y + .06, P.pos.z);
      f.attackRing.visible = true;
      f.warning = .85;
      tone(260, .18, 'triangle', .1);
    }
  }
}

function expansionCamera() {
  if (BOMMEL_TOWER.sceneTime <= 0 || P.scene !== village || !UP.boss) return;
  const at = BOMMEL_TOWER.roof;
  const angle = 2.1 - BOMMEL_TOWER.sceneTime * .42;
  camera.position.set(at.x + Math.sin(angle) * 19, at.y + 8, at.z + Math.cos(angle) * 19);
  camera.lookAt(at.x, at.y + 1, at.z - 2);
}

// ================= Palast und Bürgermeisteramt =================
const MAYOR_ESTATE = { nextCheck: 0, door: null, sites: [] };
const MAYOR_BUILDINGS = {
  apotheke: { name: 'Palast-Apotheke', cost: 3900, time: 22, wall: 'woodCream', roof: 'roofGreen', floors: 1 },
  kiosk: { name: 'Winterkiosk', cost: 2900, time: 18, wall: 'woodRed', roof: 'roofDark', floors: 1 },
  gaertnerei: { name: 'Wintergärtnerei', cost: 5200, time: 32, wall: 'woodGreen', roof: 'roofDark', floors: 1 },
  atelier: { name: 'Maleratelier', cost: 4600, time: 26, wall: 'woodBlue', roof: 'roofRed', floors: 2 },
  feiersaal: { name: 'Feiersaal', cost: 6800, time: 44, wall: 'brick', roof: 'roofGreen', floors: 2 },
  chalet: { name: 'Gästechalet', cost: 4800, time: 30, wall: 'woodCream', roof: 'roofRed', floors: 2 },
  werkstatt: { name: 'Werkstatt', cost: 3500, time: 20, wall: 'woodBlue', roof: 'roofDark', floors: 1 },
  pavillon: { name: 'Gartenpavillon', cost: 2500, time: 15, wall: 'woodGreen', roof: 'roofGreen', floors: 1 },
  turm: { name: 'Aussichtsturm', cost: 6500, time: 45, wall: 'stone', roof: 'roofRed', floors: 3 },
  bibliothek: { name: 'Dorfbibliothek', cost: 5500, time: 35, wall: 'brick', roof: 'roofDark', floors: 2 },
  villa: { name: 'Luxusvilla mit Kaminlounge', cost: 98000, time: 55, wall: 'woodCream', roof: 'roofDark', floors: 3 },
  spa: { name: 'Palast-Spa', cost: 76000, time: 48, wall: 'stone', roof: 'roofGreen', floors: 2 },
  galerie: { name: 'Königliche Galerie', cost: 84000, time: 50, wall: 'brick', roof: 'roofRed', floors: 2 }
};

function payMayorSalary() {
  if (!S.mayorDown) return false;
  const day = new Date();
  const date = day.getFullYear() * 10000 + (day.getMonth() + 1) * 100 + day.getDate();
  if (Number(S.mayorSalaryDate) >= date) return false;
  S.mayorSalaryDate = date;
  addCandy(10000);
  toast('👑 Tageslohn als Bürgermeister: +10’000 🍬', 4600);
  return true;
}

function estatePosition(x, z) {
  const delta = new THREE.Vector3(x, 0, z).applyAxisAngle(new THREE.Vector3(0, 1, 0), MAYOR.g.rotation.y);
  delta.add(PALACE);
  delta.y = W.H(delta.x, delta.z);
  return delta;
}

function openMayorEstate() {
  if (!S.mayorDown || MAYOR_ESTATE.door) return;
  const ix = colliders.indexOf(MAYOR.gateCol);
  if (ix >= 0) colliders.splice(ix, 1);
  MAYOR.gate.visible = false;
  if (!UP.boss) {
    for (const guard of MAYOR.guards.splice(0)) {
      village.remove(guard.m);
      CH.forget(guard.m);
    }
  }
  const pos = estatePosition(0, 9.8);
  MAYOR_ESTATE.door = { id: 'buergerpalast', name: 'Dein Bürgermeisterpalast', pos, ry: MAYOR.g.rotation.y, estate: true };
  const plaque = new THREE.Mesh(new THREE.PlaneGeometry(7.3, 1.35), new THREE.MeshBasicMaterial({ map: signTex('Dein Bürgermeisterpalast') }));
  plaque.position.copy(estatePosition(0, 8)).y += 3.4;
  plaque.rotation.y = MAYOR.g.rotation.y;
  village.add(plaque);
  const locations = [[-22, 26, 'Westterrasse'], [19, 26, 'Südterrasse'], [26, 2, 'Parkseite'], [-14, -29, 'Nordgarten'], [17, -29, 'Hinterhof'],
    [37, 20, 'Sonnengarten'], [34, -15, 'Ostterrasse'], [-34, -20, 'Tannenhof'], [6, -42, 'Schlosswiese']];
  for (const [i, [x, z, name]] of locations.entries()) {
    const center = estatePosition(x, z), marker = estatePosition(x, z + 6.1);
    clearTreesAround(center, 7.7);
    const spot = new THREE.Mesh(new THREE.PlaneGeometry(3.15, 1), new THREE.MeshBasicMaterial({ map: signTex(name), side: THREE.DoubleSide }));
    spot.position.copy(marker).y += 1.5;
    spot.rotation.y = MAYOR.g.rotation.y;
    village.add(spot);
    const site = { id: 'palast_' + i, name, pos: center, marker };
    MAYOR_ESTATE.sites.push(site);
    refreshMayorSite(site);
  }
}

function openMayorResidence() {
  const door = MAYOR_ESTATE.door;
  if (!door || P.scene !== village || P.mode !== 'walk') return;
  if (!ROOMS[door.id]) {
    const room = W.buildInterior('hx900', door.name);
    const gold = new THREE.MeshStandardMaterial({ color: 0xc59843, metalness: .3, roughness: .55 });
    const velvet = new THREE.MeshStandardMaterial({ color: 0x8f264b, roughness: .9 });
    expansionBox(room.scene, velvet, 0, .04, 2.8, 2.5, .08, 4);
    expansionBox(room.scene, gold, -5, .65, -.7, 2.4, 1.3, 1.1);
    room.colliders.push({ x: -5, z: -.7, hw: 1.2, hd: .55, ry: 0 });
    room.spots.push({ pos: new THREE.Vector3(-5, 0, .5), label: '👑 Bürgermeisterbüro öffnen', act: 'mayorOffice' });
    expansionBox(room.scene, gold, 0, 1.6, -room.D + .4, 2.8, 3.2, .36);
    room.spots.push({ pos: new THREE.Vector3(0, 0, -room.D + 1.45), label: '📚 Das alte Bücherregal untersuchen', act: 'lifeAction', fn: () => LOST.startAtPalace() });
    room.spots.push({pos:new THREE.Vector3(2.5,0,-room.D+1.6),label:'🗺️ Alten U-Bahn-Plan lesen',act:'lifeAction',fn:()=>CITY.palacePlan()});
    room.spots.push({ pos: new THREE.Vector3(3.8, 0, 2.7), label: '🏡 Dein Palastleben', act: 'lifeAction', fn: () => LIVING.overview() });
    for(const [x,label,layout,id] of [[-4,'Musik- und Festflügel','feiersaal','fest'],[4,'Galerieflügel','galerie','galerie'],[0,'Privater Familienflügel','chalet','familie']]) {
      const z=-room.D+3.5;
      room.spots.push({pos:new THREE.Vector3(x,0,z),label:'🚪 '+label,act:'lifeAction',
        fn:()=>FRONTIER.estateRoom({...door,id:'palace_wing_'+id,name:label},S.palaceWings?.[id]||layout,true,id==='familie'?familyPanel:null)});
    }
    ROOMS[door.id] = room;
  }
  enterBuilding(door);
}

function refreshMayorSite(site) {
  if (site.mesh) {
    village.remove(site.mesh);
    const i = colliders.indexOf(site.col);
    if (i >= 0) colliders.splice(i, 1);
  }
  site.mesh = null;
  site.door = null;
  site.readyAt = 0;
  const order = S.mayorBuilds?.[site.id];
  const data = order && MAYOR_BUILDINGS[order.kind];
  if (!data) return;
  if (order.readyAt > Date.now()) {
    site.readyAt = order.readyAt;
    const material = new THREE.MeshStandardMaterial({ color: 0xdb942c });
    const group = new THREE.Group();
    for (const x of [-3.4, 3.4]) for (const z of [-2.9, 2.9]) expansionBox(group, material, x, .9, z, .28, 1.8, .28);
    for (const z of [-2.9, 2.9]) expansionBox(group, material, 0, 1.35, z, 7, .2, .2);
    site.mesh = group;
  } else {
    const luxury = ['villa','spa','galerie'].includes(order.kind);
    site.mesh = MD.makeBuilding({ w: 7, d: 5.5, h: 3.3, floors: data.floors, wall: data.wall, roof: data.roof, sign: data.name, seed: 724 + Object.keys(MAYOR_BUILDINGS).indexOf(order.kind) });
    if (luxury) {
      const trim = new THREE.MeshStandardMaterial({color:0xdac58f,metalness:.48,roughness:.38});
      const glass = new THREE.MeshStandardMaterial({color:0x557a92,roughness:.2,metalness:.25});
      for (const x of [-2.8,2.8]) {
        expansionBox(site.mesh,trim,x,1.7,2.87,.25,3.4,.25);
        expansionBox(site.mesh,glass,x*.69,5.1,2.84,1.3,1.55,.14);
      }
      expansionBox(site.mesh,trim,0,3.36,2.8,6.5,.18,.38);
      expansionBox(site.mesh,trim,0,.13,3.08,3.45,.26,.72);
    }
    site.door = {id:site.id+'_'+order.kind,name:data.name,pos:site.marker,ry:MAYOR.g.rotation.y,estate:true};
    site.col = { x: site.pos.x, z: site.pos.z, hw: 3.8, hd: 3, ry: MAYOR.g.rotation.y, top: site.pos.y + data.floors * 3.3 };
    colliders.push(site.col);
  }
  if(site.door)addSlopeFoundation(site.mesh,site.pos.x,site.pos.z,site.pos.y,MAYOR.g.rotation.y,7,5.5,new THREE.MeshStandardMaterial({color:0x7f756d}));
  site.mesh.position.copy(site.pos);
  site.mesh.rotation.y = MAYOR.g.rotation.y;
  village.add(site.mesh);
}

function wingPlanner() {
  const wings=[['fest','Westflügel','feiersaal'],['galerie','Ostflügel','galerie'],['familie','Privatflügel','chalet']];
  const themes=[['feiersaal','Festsaal'],['spa','Spa'],['galerie','Galerie'],['bibliothek','Bibliothek'],['villa','Kaminlounge'],['chalet','Wohnsuite'],['atelier','Atelier']];
  const p=panel(`<h2>🏰 Palastflügel planen</h2><p>Wähle die Einrichtung pro Flügel. Der Umbau kostet je 30’000 🍬.</p>${wings.map(([id,label,initial])=>`<p><label>${label} <select data-wing="${id}">${themes.map(([value,name])=>`<option value="${value}" ${(S.palaceWings?.[id]||initial)===value?'selected':''}>${name}</option>`).join('')}</select></label></p>`).join('')}<button class="btn" data-wing-pay="private">Privat bezahlen</button><button class="btn ghost" data-wing-pay="public">Aus Gemeindekasse</button><button class="btn ghost" data-close>Zu</button>`);
  p.addEventListener('click',e=>{
    const source=e.target.closest('[data-wing-pay]')?.dataset.wingPay;
    if(!source)return;
    const updates=wings.flatMap(([id,,initial])=>{
      const value=p.querySelector('[data-wing="'+id+'"]').value;
      return value===(S.palaceWings?.[id]||initial)?[]:[[id,value]];
    });
    if(!updates.length)return toast('Wähle zuerst eine andere Einrichtung.');
    const cost=updates.length*30000;
    if(source==='public'?!COUNCIL.spendForBuilding(cost):S.candy<cost)return toast('Die gewählte Kasse reicht dafür nicht.');
    Object.assign(S.palaceWings ||= {},Object.fromEntries(updates));
    if(source==='public')save();else addCandy(-cost);
    closePanel();toast('🏰 Die gewählten Flügel sind eingerichtet.');
  });
}
function mayorEstatePanel() {
  if (!S.mayorDown) return;
  payMayorSalary();
  const door = MAYOR_ESTATE.door;
  const nearPalace = P.scene === village && P.pos.distanceToSquared(door.pos) < 34 ** 2;
  const p = panel(`<h2>👑 Bürgermeisterbüro</h2><p class="say">Der Palast und das Gelände gehören dir. Dein Lohn beträgt 10’000 Zuckerstangen pro Kalendertag.</p><div class="shop"><button class="buy" data-council>🏛️ Gemeindekasse, Bauten und Dorfduelle</button><button class="buy" data-mega>🏗️ Grossprojekte und Baukasse</button><button class="buy" data-wings>🏰 Palastflügel planen</button>${nearPalace ? '<button class="buy" data-residence>🏰 Meinen Palast betreten</button>' : ''}${MAYOR_ESTATE.sites.map((site, i) => {
    const order = S.mayorBuilds?.[site.id];
    const status = !order ? 'Freier Bauplatz' : MAYOR_BUILDINGS[order.kind].name + (order.readyAt > Date.now() ? ' · im Bau' : ' · fertig');
    return `<button class="buy" data-ms="${i}">${site.name}<small>${status}</small></button>`;
  }).join('')}</div><button class="btn ghost" data-close>Schliessen</button>`, 'wide');
  p.querySelector('[data-council]').onclick = COUNCIL.overview;
  p.querySelector('[data-mega]').onclick = FRONTIER.projectPanel;
  p.querySelector('[data-wings]').onclick = wingPlanner;
  p.querySelector('[data-residence]')?.addEventListener('click', () => { closePanel(); openMayorResidence(); });
  p.addEventListener('click', event => {
    const button = event.target.closest('[data-ms]');
    if (button) mayorSitePanel(MAYOR_ESTATE.sites[+button.dataset.ms]);
  });
}

function mayorSitePanel(site, civicFunding = false) {
  const order = S.mayorBuilds?.[site.id];
  const building = order && MAYOR_BUILDINGS[order.kind];
  const remaining = order ? Math.max(0, Math.ceil((order.readyAt - Date.now()) / 1000)) : 0;
  const canEnter = !remaining && site.door && P.scene === village && P.pos.distanceToSquared(site.marker) < 4 ** 2;
  const p = panel(`<h2>🔨 ${site.name}</h2>${building ? `<p>${building.name} · ${remaining ? 'noch etwa ' + remaining + ' s' : 'fertig'}</p>${canEnter ? '<button class="btn" data-enter>🚪 Gebäude betreten</button>' : ''}<button class="btn ghost" data-remove>${remaining ? 'Auftrag abbrechen' : 'Gebäude abreissen'}</button>` : `<div class="shop">${Object.entries(MAYOR_BUILDINGS).map(([kind, item]) => `<button class="buy" data-order="${kind}">${item.name} · ${formatCandy(item.cost)} 🍬<small>Bauzeit ${item.time} s · ${civicFunding ? 'Gemeindekasse' : 'Privatkonto'}</small></button>`).join('')}</div><button class="btn ghost" data-funding>${civicFunding ? 'Privatkonto wählen' : 'Aus Gemeindekasse bezahlen'}</button>`}<button class="btn ghost" data-return>Zum Bürgermeisterbüro</button>`, 'wide');
  p.querySelector('[data-return]').onclick = mayorEstatePanel;
  p.querySelector('[data-funding]')?.addEventListener('click',()=>mayorSitePanel(site,!civicFunding));
  p.querySelector('[data-enter]')?.addEventListener('click', () => {
    closePanel();
    if (P.mode === 'walk' && site.door) FRONTIER.estateRoom(site.door, order.kind);
  });
  p.querySelector('[data-remove]')?.addEventListener('click', () => {
    const confirm = panel('<h2>Bauplatz räumen?</h2><p>Die Baukosten werden nicht zurückgezahlt.</p><button class="btn" data-confirm>Räumen</button><button class="btn ghost" data-back>Zurück</button>');
    confirm.querySelector('[data-back]').onclick = () => mayorSitePanel(site);
    confirm.querySelector('[data-confirm]').onclick = () => {
      delete S.mayorBuilds[site.id];
      refreshMayorSite(site);
      save();
      mayorSitePanel(site);
    };
  });
  p.addEventListener('click', event => {
    const kind = event.target.closest('[data-order]')?.dataset.order;
    if (!kind || S.mayorBuilds?.[site.id]) return;
    const item = MAYOR_BUILDINGS[kind];
    if (civicFunding ? !COUNCIL.spendForBuilding(item.cost) : S.candy < item.cost) return toast('Zu wenig Zuckerstangen.');
    S.mayorBuilds ||= {};
    S.mayorBuilds[site.id] = { kind, readyAt: Date.now() + item.time * 1000 };
    if (civicFunding) save(); else addCandy(-item.cost);
    refreshMayorSite(site);
    mayorSitePanel(site);
  });
}

const RAS = { active: null, model: null };

function startRasmus(from, to) {
  if (!RAS.model) {
    RAS.model = MD.makeWichtel({ coat: 'coatGreen', hat: 0xae6a33 });
    village.add(RAS.model);
  }
  RAS.active = { start: from.clone(), goal: to.clone(), time: 0 };
  RAS.model.position.copy(from);
  RAS.model.visible = true;
}

function stopRasmus() {
  RAS.active = null;
  if (RAS.model) RAS.model.visible = false;
}

function updateRasmus(dt) {
  const [hunt, step] = huntCur() || [];
  if (!hunt?.rival || step < hunt.clues.length) { if (RAS.active) stopRasmus(); return; }
  if (P.mode !== 'walk') return;
  if (!RAS.active) startRasmus(hunt.clues.at(-1).at(), hunt.chest());
  const run = RAS.active;
  run.time += dt;
  const t = Math.min(1, run.time / 45);
  const model = RAS.model;
  model.position.copy(run.start).lerp(run.goal, t);
  model.position.y = W.H(model.position.x, model.position.z);
  model.rotation.y = Math.atan2(run.goal.x - run.start.x, run.goal.z - run.start.z);
  MD.animateWichtel(model, dt, 3, {});
  if (t === 1) {
    S.hunts[hunt.id] = Math.max(0, hunt.clues.length - 1);
    stopRasmus();
    save();
    toast('🏃 Rasmus war zuerst da. Du kannst die Karte erneut versuchen!', 4500);
  }
}

const SKIPASS = { active: null };
function buildSkiPass() {
  const d = W.DORFER.find(d => d.id === 'gipfelhof');
  const tangent = new THREE.Vector3(-Math.sin(d.a), 0, Math.cos(d.a));
  const radial = new THREE.Vector3(Math.cos(d.a), 0, Math.sin(d.a));
  const base = new THREE.Vector3(d.x, 0, d.z).addScaledVector(tangent, 12);
  const downhill = radial.clone().negate();
  const start = base.clone().addScaledVector(radial, 72);
  const finish = base.clone().addScaledVector(radial, 17);
  for (const point of [start, finish]) point.y = W.H(point.x, point.z);
  const steel = new THREE.MeshStandardMaterial({ color: 0x415670 });
  const red = new THREE.MeshStandardMaterial({ color: 0xd52346 });
  const blue = new THREE.MeshStandardMaterial({ color: 0x247ce3 });
  const group = new THREE.Group();
  const makeCourse = (count, amplitude, span, phase) => {
    const posts = new THREE.Group();
    const gates = Array.from({ length: count }, (_, i) => {
      const progress = (i + 1) / (count + 1), side = amplitude * Math.sin(i * 1.65 + phase);
      for (const dx of [-span, span]) {
        const point = start.clone().lerp(finish, progress).addScaledVector(tangent, side + dx);
        expansionBox(posts, i % 2 ? red : blue, point.x, W.H(point.x, point.z) + 1.1, point.z, .18, 2.2, .18);
      }
      return { progress, side, span };
    });
    group.add(posts);
    return { posts, gates };
  };
  const standard = makeCourse(9, 3.4, 1.8, 0);
  const pro = makeCourse(13, 4.7, 1.35, .7);
  pro.posts.visible = false;
  const jumpRamp = start.clone().lerp(finish, .70);
  for (let i = 0; i < 12; i++) for (const side of [-1, 1]) {
    const post = start.clone().lerp(finish, i / 11).addScaledVector(tangent, 7.4 * side);
    expansionBox(group, steel, post.x, W.H(post.x, post.z) + .72, post.z, .09, 1.42, .09);
    expansionBox(group, red, post.x, W.H(post.x, post.z) + 1.48, post.z, .25, .22, .25);
  }
  const ramp = expansionBox(group, steel, jumpRamp.x, W.H(jumpRamp.x, jumpRamp.z) + .19, jumpRamp.z, 4.8, .38, 4);
  ramp.rotation.y = Math.atan2(radial.x, radial.z);
  ramp.rotation.x = .20;
  const bottom = finish.clone().addScaledVector(tangent, -7);
  const top = start.clone().addScaledVector(tangent, -7);
  for (const point of [bottom, top]) point.y = W.H(point.x, point.z);
  const cableA = bottom.clone().add(new THREE.Vector3(0, 5, 0));
  const cableB = top.clone().add(new THREE.Vector3(0, 5, 0));
  const cable = new THREE.Mesh(new THREE.CylinderGeometry(.08, .08, cableA.distanceTo(cableB), 6), steel);
  cable.position.copy(cableA).lerp(cableB, .5);
  cable.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), cableB.clone().sub(cableA).normalize());
  group.add(cable);
  for (let i = 0; i <= 5; i++) {
    const point = cableA.clone().lerp(cableB, i / 5);
    const ground = W.H(point.x, point.z);
    expansionBox(group, steel, point.x, (ground + point.y) / 2, point.z, .35, Math.max(1, point.y - ground), .35);
  }
  for (const [point, label] of [[start, 'START'], [finish, 'ZIEL'], [bottom, 'LIFT']]) {
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(4, 1), new THREE.MeshBasicMaterial({ map: signTex(label), side: THREE.DoubleSide }));
    sign.position.copy(point).y += 2.7;
    sign.rotation.y = Math.atan2(radial.x, radial.z);
    group.add(sign);
  }
  const chair = expansionBox(group, red, bottom.x, bottom.y + 2.8, bottom.z, 1.9, .3, 1.1);
  chair.visible = false;
  village.add(group);
  lod(group, d.x, d.z, 165);
  const rivals = [['Flurin', 9.2, 'coatRed'], ['Nico', 12.4, 'coatBlue'], ['Reto', 16.1, 'coatGreen']].map(([name, time, coat]) => {
    const model = MD.makeWichtel({ coat });
    model.visible = false;
    village.add(model);
    return { name, time, model };
  });
  const ghost = MD.makeWichtel({ coat: 'coatBlue', hat: 0xccf4ff });
  ghost.visible = false;
  ghost.traverse(mesh => {
    if (!mesh.isMesh || Array.isArray(mesh.material)) return;
    mesh.material = mesh.material.clone();
    mesh.material.transparent = true;
    mesh.material.opacity = .34;
    mesh.material.depthWrite = false;
  });
  village.add(ghost);
  Object.assign(SKIPASS, { start, finish, tangent, downhill, top, bottom, gates: standard.gates, standard, pro, chair, rivals, ghost });
}

function skiPassPanel() {
  const mark = time => time ? ' · ' + time.toFixed(2) + ' s' : '';
  const jump = S.gipfelJump ? ' · ' + S.gipfelJump.toFixed(1) + ' m hoch' : '';
  const p = panel(`<h2>⛷️ Gipfelhof</h2><p>Lenke mit A/D oder dem Joystick. Bremse mit S. Verpasste Tore kosten je drei Sekunden.</p><div class="shop"><button class="buy" data-run="standard">🏁 Dorfrennen · 9 Tore${mark(S.gipfelBest)}</button><button class="buy" data-run="pro">🏆 Profi-Slalom · 13 enge Tore${mark(S.gipfelProBest)}</button><button class="buy" data-run="jump">🦅 Schanzenbewerb${jump}<small>Für einen hohen Sprung mittig anfahren und abspringen</small></button><button class="buy" data-run="free">🎿 Anfänger-Piste · frei üben</button><button class="buy" data-run="night">🌙 Nachtabfahrt · beleuchtete Strecke</button></div><button class="btn ghost" data-close>Zurück</button>`);
  p.addEventListener('click', e => {
    const mode = e.target.closest('[data-run]')?.dataset.run;
    if (mode) startSkiPass(mode);
  });
}

function startSkiPass(mode) {
  const kind = typeof mode === 'boolean' ? (mode ? 'standard' : 'free') : mode;
  closePanel();
  SKIPASS.standard.posts.visible = kind === 'standard';
  SKIPASS.pro.posts.visible = kind === 'pro';
  SKIPASS.active = { race: kind === 'standard' || kind === 'pro', kind, elapsed: 0, along: 0, side: 0, gate: 0, missed: 0, height: 0, launch: 0, trail: [], sampleAt: 0, distance: 0 };
  startWinterRide(kind === 'jump' ? 'Schanze · mittig anfahren' : 'Abfahrt', () => finishWinterRide(false));
}

function startWinterRide(title, stop) {
  P.mode = 'winterRide';
  const hud = document.createElement('div');
  hud.id = 'winterRide';
  hud.className = 'card';
  hud.style.cssText = 'position:fixed;bottom:10px;left:50%;transform:translateX(-50%);padding:5px 10px;z-index:35;white-space:nowrap';
  const status = document.createElement('span');
  status.textContent = title;
  const button = document.createElement('button');
  button.className = 'btn ghost';
  button.textContent = 'Abbrechen';
  button.onclick = stop;
  hud.append(status, button);
  document.body.append(hud);
}

function finishWinterRide(completed) {
  const run = SKIPASS.active;
  SKIPASS.active = null;
  SKIPASS.chair.visible = false;
  SKIPASS.standard.posts.visible = true;
  SKIPASS.pro.posts.visible = false;
  SKIPASS.ghost.visible = false;
  for (const rival of SKIPASS.rivals) rival.model.visible = false;
  $('#winterRide')?.remove();
  P.mode = 'walk';
  const yaw = Math.atan2(-SKIPASS.downhill.x, -SKIPASS.downhill.z);
  expansionTeleport(completed && run.lift ? SKIPASS.start : SKIPASS.bottom, yaw);
  if (completed && run.kind === 'jump') {
    const record = run.height > (S.gipfelJump || 0);
    if (record) {
      S.gipfelJump = run.height;
      S.gipfelJumpDistance = run.distance;
      if (run.height > 3.5) addCandy(200);
      save();
    }
    panel(`<h2>🦅 Schanzenbewerb</h2><p>Sprunghöhe <b>${run.height.toFixed(1)} m</b> · Weite ${run.distance.toFixed(1)} m${record ? ' · Neuer Rekord!' : ''}</p><button class="btn" data-close>Weiter</button>`);
    return;
  }
  if (!completed || !run.race) return;
  const pro = run.kind === 'pro';
  const time = run.elapsed + run.missed * 3;
  const results = [...SKIPASS.rivals.map(r => [r.name, r.time + (pro ? 5.1 : 0)]), ['Du', time]].sort((a, b) => a[1] - b[1]);
  const rank = results.findIndex(row => row[0] === 'Du');
  const key = pro ? 'gipfelProBest' : 'gipfelBest';
  if (!S[key] || time < S[key]) {
    S[key] = time;
    (S.skiGhost ||= {})[run.kind] = run.trail;
  }
  addCandy((pro ? [800, 200, 90, 0] : [300, 80, 40, 0])[rank]);
  save();
  panel(`<h2>🏁 Gipfelhof · Platz ${rank + 1}</h2><p>${run.missed} Tore verpasst · ${run.missed * 3} s Strafe</p><ol>${results.map(([name, t]) => `<li>${name} · ${t.toFixed(2)} s</li>`).join('')}</ol><button class="btn" data-close>Weiter</button>`);
}

function updateSkiPass(dt) {
  const run = SKIPASS.active;
  if (!run || P.mode !== 'winterRide') return;
  run.elapsed += dt;
  if (run.lift) {
    const t = Math.min(1, run.elapsed / 12);
    const point = SKIPASS.bottom.clone().lerp(SKIPASS.top, t).add(new THREE.Vector3(0, 2.8, 0));
    SKIPASS.chair.position.copy(point);
    expansionTeleport(point, Math.atan2(SKIPASS.downhill.x, SKIPASS.downhill.z), false);
    if (t === 1) finishWinterRide(true);
    return;
  }
  if (run.race) SKIPASS.rivals.forEach((rival, i) => {
    const t = Math.min(1, run.elapsed / (rival.time + (run.kind === 'pro' ? 5.1 : 0)));
    const point = SKIPASS.start.clone().lerp(SKIPASS.finish, t).addScaledVector(SKIPASS.tangent, 3.5 + i * 1.1);
    rival.model.position.set(point.x, W.H(point.x, point.z), point.z);
    rival.model.rotation.y = Math.atan2(SKIPASS.downhill.x, SKIPASS.downhill.z);
    rival.model.visible = true;
    MD.animateWichtel(rival.model, dt, 0, { ride: true });
  });
  const steering = (K.KeyD || K.ArrowRight ? 1 : 0) - (K.KeyA || K.ArrowLeft ? 1 : 0) + joy.x;
  const brake = K.KeyS || K.ArrowDown || joy.y < -.35;
  run.side = THREE.MathUtils.clamp(run.side - steering * (WX.kind === 'sturm' ? 6.5 : 7.5) * dt, -7, 7);
  const previous = run.along;
  run.along = Math.min(1, run.along + dt * (brake ? .065 : .15));
  const gates = run.kind === 'pro' ? SKIPASS.pro.gates : SKIPASS.standard.gates;
  const gate = run.race && gates[run.gate];
  if (gate && run.along >= gate.progress) {
    if (Math.abs(gate.side - run.side) > gate.span) run.missed++;
    else sfx('bell');
    run.gate++;
    $('#winterRide span').textContent = 'Tor ' + run.gate + '/' + gates.length + ' · ' + run.missed + ' verpasst';
  }
  if (run.race && run.elapsed >= run.sampleAt && run.trail.length < 240) {
    run.trail.push([+run.along.toFixed(4), +run.side.toFixed(3)]);
    run.sampleAt += .1;
  }
  const savedGhost = S.skiGhost?.[run.kind];
  if (run.race && savedGhost?.length) {
    const sample = savedGhost[Math.min(savedGhost.length - 1, Math.floor(run.elapsed * 10))];
    const rival = SKIPASS.ghost;
    rival.position.copy(SKIPASS.start).lerp(SKIPASS.finish, sample[0]).addScaledVector(SKIPASS.tangent, sample[1]);
    rival.position.y = W.H(rival.position.x, rival.position.z);
    rival.rotation.y = Math.atan2(SKIPASS.downhill.x, SKIPASS.downhill.z);
    rival.visible = true;
    MD.animateWichtel(rival, dt, 0, { ride: true });
  }
  const point = SKIPASS.start.clone().lerp(SKIPASS.finish, run.along).addScaledVector(SKIPASS.tangent, run.side);
  if (previous < .70 && run.along >= .70) {
    const centered = Math.abs(run.side) < 2.15;
    run.launch = brake || !centered ? 0 : run.kind === 'jump' && (holdJ || K.Space) ? 4.8 : 2.6;
  }
  const jump = Math.max(0, 1 - Math.abs(run.along - .755) / .055);
  const height = jump * run.launch;
  point.y = W.H(point.x, point.z) + height;
  run.height = Math.max(run.height, height);
  if (height > 0) run.distance = (run.along - .70) * SKIPASS.start.distanceTo(SKIPASS.finish);
  expansionTeleport(point, Math.atan2(-SKIPASS.downhill.x, -SKIPASS.downhill.z), false);
  player.rotation.y = Math.atan2(SKIPASS.downhill.x, SKIPASS.downhill.z);
  if (run.along === 1) finishWinterRide(true);
}

const WINTER_PLOTS = [];
const WINTER_BUILDINGS = {
  chalet: { name: 'Ferienchalet', price: 1200, wall: 'woodCream', roof: 'roofRed', floors: 2 },
  werkstatt: { name: 'Werkstatt', price: 650, wall: 'woodBlue', roof: 'roofDark', floors: 1 },
  garten: { name: 'Wintergarten', price: 800, wall: 'woodGreen', roof: 'roofGreen', floors: 1 }
};

function buildWinterPlots() {
  const group = new THREE.Group();
  for (const [i, d] of W.DORFER.entries()) for (const side of [-1, 1]) {
    const a = d.a + side * Math.PI / 2;
    const x = d.x + Math.cos(a) * 47.5, z = d.z + Math.sin(a) * 47.5;
    const ry = Math.atan2(d.x - x, d.z - z);
    const post = new THREE.Vector3(x + Math.sin(ry) * 6.5, 0, z + Math.cos(ry) * 6.5);
    post.y = W.H(post.x, post.z);
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(2.2, .8), new THREE.MeshBasicMaterial({ map: signTex('Bauplatz'), side: THREE.DoubleSide }));
    sign.position.copy(post).y += 1;
    sign.rotation.y = ry;
    group.add(sign);
    const plot = { id: d.id + (side > 0 ? '_ost' : '_west'), village: d.n, x, z, ry, sign, roomId: 'hx' + (100 + i * 2 + (side > 0 ? 1 : 0)) };
    WINTER_PLOTS.push(plot);
    refreshWinterPlot(plot);
  }
  village.add(group);
}

function refreshWinterPlot(plot) {
  const status = S.winterPlots?.[plot.id];
  const data = WINTER_BUILDINGS[status?.building];
  if (plot.model) {
    village.remove(plot.model);
    const i = colliders.indexOf(plot.col);
    if (i !== -1) colliders.splice(i, 1);
    plot.model = null;
  }
  const old = plot.sign.material.map;
  plot.sign.material.map = signTex(data?.name || (status ? 'Dein Bauplatz' : 'Zu verkaufen'));
  old.dispose();
  if (!data) return;
  const y = W.H(plot.x, plot.z);
  plot.model = MD.makeBuilding({ w: 6, d: 5, h: 3.1, floors: data.floors, wall: data.wall, roof: data.roof, seed: 117 });
  plot.model.position.set(plot.x, y - .12, plot.z);
  plot.model.rotation.y = plot.ry;
  plot.col = { x: plot.x, z: plot.z, hw: 3.3, hd: 2.8, ry: plot.ry, top: y + data.floors * 3.1 };
  colliders.push(plot.col);
  village.add(plot.model);
}

function winterPlotPanel(plot) {
  const status = S.winterPlots?.[plot.id];
  const data = WINTER_BUILDINGS[status?.building];
  const options = !status ? '<button class="buy" data-plot="kaufen">Bauplatz kaufen · 5000 🍬</button>' :
    data ? '<button class="buy" data-plot="betreten">Gebäude betreten</button><button class="buy" data-plot="abriss">Gebäude abreissen</button>' :
    Object.entries(WINTER_BUILDINGS).map(([id, b]) => `<button class="buy" data-plot="${id}">${b.name} bauen · ${b.price} 🍬</button>`).join('');
  const p = panel(`<h2>🏡 Bauplatz in ${plot.village}</h2><div class="shop">${options}</div><button class="btn ghost" data-close>Zurück</button>`);
  p.addEventListener('click', event => {
    const action = event.target.closest('[data-plot]')?.dataset.plot;
    if (!action) return;
    if (action === 'betreten') {
      closePanel();
      enterBuilding({ id: plot.roomId, name: data.name, pos: plot.sign.position.clone().setY(0), ry: plot.ry, estate: true });
      return;
    }
    if (action === 'abriss') {
      const confirm = panel('<h2>Gebäude abreissen?</h2><p>Der Bauplatz bleibt in deinem Besitz.</p><button class="btn" data-demolish>Abreissen</button><button class="btn ghost" data-close>Behalten</button>');
      confirm.querySelector('[data-demolish]').onclick = () => {
        delete status.building;
        refreshWinterPlot(plot);
        save();
        winterPlotPanel(plot);
      };
      return;
    }
    const price = action === 'kaufen' ? 5000 : WINTER_BUILDINGS[action].price;
    if (S.candy < price) return toast('Zu wenig Zuckerstangen.');
    S.winterPlots ||= {};
    if (action === 'kaufen') S.winterPlots[plot.id] = {};
    else status.building = action;
    addCandy(-price);
    refreshWinterPlot(plot);
    winterPlotPanel(plot);
  });
}

// ================= Bergwacht Gipfelhof =================
const RESCUE = { base: null, paths: [], active: false, index: 0, time: 0 };

function buildRescueStation() {
  const d = W.DORFER[3];
  const angle = d.a - .98;
  const x = d.x + Math.cos(angle) * 39, z = d.z + Math.sin(angle) * 39;
  const ry = Math.atan2(d.x - x, d.z - z);
  const hut = MD.makeBuilding({ w: 6, d: 5, h: 3.2, wall: 'woodRed', roof: 'roofDark', sign: 'Bergwacht', seed: 616 });
  hut.position.set(x, W.H(x, z), z);
  hut.rotation.y = ry;
  village.add(hut);
  lod(hut, d.x, d.z, 155);
  colliders.push({ x, z, hw: 3.3, hd: 2.8, ry, top: hut.position.y + 3.7 });
  RESCUE.base = glacierPoint(x + Math.sin(ry) * 4.1, z + Math.cos(ry) * 4.1);
  const at = (t, side) => {
    const point = SKIPASS.start.clone().lerp(SKIPASS.finish, t).addScaledVector(SKIPASS.tangent, side);
    point.y = W.H(point.x, point.z);
    return point;
  };
  RESCUE.paths = [
    { name: 'Funksignal orten', pos: at(.79, -9) },
    { name: 'Verletzten Wichtel finden', pos: at(.46, -8) },
    { name: 'Rettungsdecke von der Liftstation holen', pos: at(.08, -7) },
    { name: 'Rettungsdecke bringen', pos: at(.46, -8) }
  ];
}

function rescuePanel() {
  if (RESCUE.active && RESCUE.index >= RESCUE.paths.length) {
    RESCUE.active = false;
    const first = S.rescueDay !== today();
    S.rescueDay = today();
    S.rescues = (S.rescues || 0) + 1;
    const reward = first ? 1500 : 350;
    addCandy(reward);
    addXP(70);
    panel(`<h2>⛑️ Einsatz geschafft</h2><p>Der Wichtel ist sicher zurück. Du erhältst ${formatCandy(reward)} Zuckerstangen.</p><button class="btn" data-close>Weiter</button>`);
    return;
  }
  const p = panel(`<h2>⛑️ Bergwacht Gipfelhof</h2><p>${RESCUE.active ? 'Suche den Wichtel oberhalb der Piste. Der Kompass zeigt die nächste Aufgabe.' : 'Ein Wichtel wartet oberhalb der Piste auf Hilfe. Folge dem Funksignal, hole die Rettungsdecke und kehre zur Bergwacht zurück. Du hast 95 Sekunden.'}</p>${RESCUE.active ? '' : '<button class="btn" data-rescue>Einsatz annehmen</button>'}<button class="btn ghost" data-close>Zurück</button>`);
  p.querySelector('[data-rescue]')?.addEventListener('click', () => {
    RESCUE.active = true;
    RESCUE.index = 0;
    RESCUE.time = 95;
    closePanel();
    sfx('bell');
  });
}

function rescueStep() {
  if (!RESCUE.active || RESCUE.index >= RESCUE.paths.length) return;
  RESCUE.index++;
  sfx('bell');
  toast(RESCUE.index === RESCUE.paths.length ? 'Der Wichtel ist sicher. Melde dich bei der Bergwacht.' : 'Nächstes Ziel: ' + RESCUE.paths[RESCUE.index].name);
}

function updateRescue(dt) {
  if (!RESCUE.active || P.mode === 'ui') return;
  RESCUE.time -= dt;
  if (RESCUE.time > 0) return;
  RESCUE.active = false;
  toast('⛑️ Zeit abgelaufen. Du kannst den Einsatz bei der Bergwacht wiederholen.', 4000);
}

function expansionNear() {
  if (P.scene !== village || P.mode !== 'walk') return null;
  const near = (pos, distance, label, fn) => P.pos.distanceToSquared(pos) < distance ** 2 ? { t: 'hspot', s: { fn }, label } : null;
  if (BOMMEL_TOWER.group.visible) {
    const tower = ((UP.tower || S.mayorDown) && near(BOMMEL_TOWER.entry, 3.4, '🏰 Aufzug zum Bommel-Tower', ascendTower)) ||
      near(BOMMEL_TOWER.roof.clone().add(new THREE.Vector3(0, 0, 7)), 2.2, '⬇️ Aufzug nach unten', () => expansionTeleport(BOMMEL_TOWER.entry, Math.PI));
    if (tower) return tower;
    if (UP.on && UP.boss?.caught) {
      const arrest = near(UP.boss.m.position, 2.6, '✊ Bommel festnehmen', upWin);
      if (arrest) return arrest;
    }
  }
  if (MAYOR_ESTATE.door) {
    const home = near(MAYOR_ESTATE.door.pos, 2.7, '🏰 Deinen Palast betreten', openMayorResidence);
    if (home) return home;
    for (const site of MAYOR_ESTATE.sites) {
      const hit = near(site.marker, 3, '🔨 ' + site.name + ' verwalten', () => mayorSitePanel(site));
      if (hit) return hit;
    }
  }
  for (const plot of WINTER_PLOTS) {
    const hit = near(plot.sign.position, 3.3, '🪧 Bauplatz ' + plot.village, () => winterPlotPanel(plot));
    if (hit) return hit;
  }
  const rescue = RESCUE.active && RESCUE.paths[RESCUE.index];
  const rescuePrompt = rescue && near(rescue.pos, 3, '⛑️ ' + rescue.name, rescueStep);
  if (rescuePrompt) return rescuePrompt;
  return near(RESCUE.base, 3.7, '⛑️ Bergwacht Gipfelhof', rescuePanel) ||
    near(SKIPASS.start, 4, '⛷️ Gipfelhof-Abfahrt', skiPassPanel) ||
    near(SKIPASS.bottom, 3.2, '🚡 Sesselbahn benutzen · 2 🍬', () => {
      if (S.candy < 2) return toast('Für den Lift brauchst du 2 Zuckerstangen.');
      addCandy(-2);
      SKIPASS.chair.visible = true;
      SKIPASS.active = { lift: true, elapsed: 0 };
      startWinterRide('Sesselbahn Gipfelhof', () => finishWinterRide(false));
    });
}

function updateExpansion(dt) {
  if (P.scene !== village) return;
  if (UP.tower || mayorLv() >= 6) openTower();
  updateSkiPass(dt);
  updateRescue(dt);
  updateRasmus(dt);
  updateGlacier(dt);
  if (DAILY_CHEST.day !== today()) refreshDailyChest();
  if (HUNT.stone || HUNT.chest) {
    const active = huntCur();
    const visible = !active?.[0].night || isNight();
    if (HUNT.stone) HUNT.stone.visible = visible;
    if (HUNT.chest) HUNT.chest.visible = visible;
  }
}

JOBS.winterInn = winterInn;
HUNTS.push(
  {
    id: 'winterkarte', n: '🗺️ Die Karte der fünf Dörfer', reward: 1500,
    start: 'Das erste Kartenstück liegt an der Ringstrasse beim Eingang von Tannenbach.',
    clues: W.DORFER.map((d, i) => ({
      at: () => villageClue(d),
      txt: i < W.DORFER.length - 1
        ? 'Das nächste Stück liegt an der Ringstrasse beim Eingang von ' + W.DORFER[i + 1].n + '.'
        : 'Suche am Burgpfad von Sonnental, ein paar Schritte hinter dem letzten Kartenstück.'
    })),
    chest: () => villageClue(W.DORFER[4]).add(new THREE.Vector3(0, 0, -5.5))
  },
  {
    id: 'wintermond', n: '🌙 Der Mondschatz', reward: 1000, night: true,
    start: 'Nur zwischen 21 und 6 Uhr. Der erste Mondstein liegt am Eingang von Eisfels.',
    clues: [W.DORFER[1], W.DORFER[2]].map((d, i) => ({
      at: () => villageClue(d).add(new THREE.Vector3(0, 0, 5)),
      txt: i === 0 ? 'Der zweite Stein liegt am Eingang von Lichterhof.' : 'Die Kiste liegt am Dorfring von Lichterhof, westlich von hier.'
    })),
    chest: () => villageClue(W.DORFER[2]).add(new THREE.Vector3(-6, 0, 1))
  },
  {
    id: 'winterrasmus', n: '🏃 Wettlauf gegen Rasmus', reward: 1800, rival: true,
    start: 'Finde Rasmus’ Startstein am Winterpass nach Sonnental, vor der Ringstrasse.',
    clues: [{
      at: () => villageClue(W.DORFER[4]).add(new THREE.Vector3(23, 0, -3)),
      txt: 'Rasmus ist unterwegs! Lauf auf dem Pass zum Dorf. Du hast 45 Sekunden bis zur Truhe.'
    }],
    chest: () => villageClue(W.DORFER[4])
  }
);

// ================= Nordrand: Gletscher und Runenschätze =================
const GLACIER_LANDMARKS = [
  { x: -130, z: -459, name: '🏔️ Frosttor' },
  { x: -190, z: -492, name: '💎 Kristallfeld' },
  { x: -209, z: -535, name: '🛡️ Wachturm' },
  { x: -55, z: -503, name: '🧊 Eisseen' },
  { x: 12, z: -483, name: '🌀 Windbogen' },
  { x: -116, z: -518, name: '🔐 Kronenlabyrinth' }
];
const GLACIER = { beams: [], recovery: 0 };
const glacierPoint = (x, z) => new THREE.Vector3(x, W.H(x, z), z);

function buildGlacier() {
  const group = new THREE.Group();
  const ice = new THREE.MeshStandardMaterial({ color: 0x639ec6, roughness: .32, metalness: .14 });
  const basalt = new THREE.MeshStandardMaterial({ color: 0x434d66, roughness: .85 });
  const crest = new THREE.MeshStandardMaterial({ color: 0xd3e5f4, roughness: .73 });
  const pale = new THREE.MeshStandardMaterial({ color: 0x78cafe, roughness: .3, metalness: .22, emissive: 0x1e83b5, emissiveIntensity: .32 });
  for (const [i, site] of GLACIER_LANDMARKS.entries()) {
    const { x, z, name } = site;
    const y = W.H(x, z);
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(8, 1.4), new THREE.MeshBasicMaterial({ map: signTex(name) }));
    sign.position.set(x, y + 2.6, z + 2.8);
    group.add(sign);
    if (i === 5) continue;
    for (const side of [-1, 1]) {
      const width = i === 2 ? 3.8 : 2.2;
      expansionBox(group, i % 2 ? ice : basalt, x + side * 5, y + 3, z, width, 6, 2.8);
      expansionBox(group, crest, x + side * 5, y + 6.1, z, width + .35, .55, 3.1);
      colliders.push({ x: x + side * 5, z, hw: width / 2, hd: 1.4, ry: 0, top: y + 6.4 });
    }
    if (i !== 3) expansionBox(group, ice, x, y + 5.65, z, 11, 1.2, 2.2);
  }
  const rings = new THREE.InstancedMesh(new THREE.OctahedronGeometry(1, 0), pale, 60);
  const crystal = new THREE.Object3D();
  for (let i = 0; i < 60; i++) {
    const angle = i * 2.39996, radius = 7 + (i % 14) * 1.8;
    const x = -190 + Math.cos(angle) * radius, z = -492 + Math.sin(angle) * radius;
    crystal.position.set(x, W.H(x, z) + 1.35, z);
    crystal.scale.set(.35 + i % 3 * .16, 1.3 + i % 5 * .28, .55);
    crystal.rotation.set(.1, angle, .14);
    crystal.updateMatrix();
    rings.setMatrixAt(i, crystal.matrix);
  }
  group.add(rings);
  for (const [x, z, radius] of [[-47, -517, 7], [-71, -508, 5.5], [-54, -530, 8]]) {
    const pond = new THREE.Mesh(new THREE.CircleGeometry(radius, 30), ice);
    pond.rotation.x = -Math.PI / 2;
    pond.position.set(x, W.H(x, z) + .13, z);
    group.add(pond);
  }
  const maze = { x: -116, z: -545 };
  const wall = (x, z, w, d) => {
    const y = W.H(x, z);
    expansionBox(group, ice, x, y + 3.4, z, w, 8, d);
    expansionBox(group, crest, x, y + 7.45, z, w + .2, .22, d + .2);
    colliders.push({ x, z, hw: w / 2, hd: d / 2, ry: 0, top: y + 7.6 });
  };
  wall(maze.x - 19, maze.z, 1.8, 52);
  wall(maze.x + 19, maze.z, 1.8, 52);
  wall(maze.x, maze.z - 26, 40, 1.8);
  for (let row = 0; row < 6; row++) {
    const side = row % 2 ? 1 : -1, z = maze.z + 18 - row * 7;
    wall(maze.x + side * 3.1, z, 31.8, 1.6);
    if (row === 5) continue;
    const beamX = maze.x - side * 15.4;
    const marker = expansionBox(group, pale, beamX, W.H(beamX, z) + .08, z, 6.1, .14, .62);
    GLACIER.beams.push({ x: beamX, z, marker, phase: row * 1.4 });
  }
  for (const beam of GLACIER.beams) village.add(beam.marker);
  const glacier = W.mergeStatic(group);
  village.add(glacier);
  lod(glacier, -108, -504, 230);
  GLACIER.entrance = glacierPoint(maze.x, maze.z + 24);
}

function updateGlacier(dt) {
  if (P.pos.distanceToSquared(GLACIER.entrance) > 67 ** 2) return;
  GLACIER.recovery = Math.max(0, GLACIER.recovery - dt);
  for (const beam of GLACIER.beams) {
    const on = (T + beam.phase) % 4.4 < 1.85;
    beam.marker.visible = on;
    if (!on || P.mode !== 'walk' || GLACIER.recovery > 0 || Math.abs(P.pos.x - beam.x) > 3.25 || Math.abs(P.pos.z - beam.z) > .55 || P.pos.y > beam.marker.position.y + 1.4) continue;
    GLACIER.recovery = 1.2;
    const checkpoint = S.huntGuide === true && P.pos.z < -542
      ? glacierPoint(-116, -539) : GLACIER.entrance;
    expansionTeleport(checkpoint, 0);
    S.energy = Math.max(0, S.energy - 6);
    needs();
    sfx('fail');
    toast('🧊 Frostfalle! Zurück zum letzten sicheren Punkt. Warte, bis die Linie erlischt, oder spring darüber.', 4200);
  }
}

const RUNES = ['Flocke', 'Flamme', 'Krone', 'Mond', 'Stern', 'Kristall'];
function glacierHunt(id, n, reward, route, chest, start, { code, requires } = {}) {
  return {
    id, n, reward, start, code, requires,
    clues: route.map(([x, z, hint], i) => ({ at: () => glacierPoint(x, z), txt: code ? 'Rune ' + (i + 1) + ': ' + RUNES[code[i]] + '. ' + hint : hint })),
    chest: () => glacierPoint(...chest)
  };
}

HUNTS.push(
  glacierHunt('frosttor', '🧊 Vorräte der Passwache', 4200, [
    [-130, -451, 'Hinter dem Frosttor liegt der zweite Stein am Weg zum Kristallfeld.'],
    [-159, -472, 'Die Vorräte liegen südlich vom Kristallfeld, ausserhalb der Säulen.']
  ], [-189, -481], 'Am Nordrand: Beginne auf der Südseite des Frosttors.'),
  glacierHunt('winddepot', '🌬️ Das verschüttete Winddepot', 6500, [
    [12, -475, 'Geh westwärts. Der zweite Stein liegt südlich der Eisseen.'],
    [-55, -493, 'Die Kiste liegt zwischen dem Windbogen und den Eisseen, etwas weiter im Norden.']
  ], [-20, -514], 'Suche am südlichen Fuss des Windbogens.'),
  glacierHunt('wachtsiegel', '🛡️ Das Siegel der Passwache', 12000, [
    [-130, -456, 'Vom Frosttor nach Nordwesten zum Kristallfeld.'],
    [-190, -485, 'Geh zum Wachturm. Such auf der Südseite.'],
    [-209, -527, 'Das Schloss liegt hinter dem Wachturm an der Westflanke.']
  ], [-220, -538], 'Beginne südlich am Frosttor. Merke dir die Runen unterwegs.', { code: [4, 0, 2] }),
  glacierHunt('eisspiegel', '💎 Der Spiegel aus Schwarzeis', 28000, [
    [12, -479, 'Folge dem Wind nach Westen zu den Eisseen, an ihr Südufer.'],
    [-55, -496, 'Der dritte Stein steht westlich der Seen, zwischen dem Frosttor und dem Kronenlabyrinth.'],
    [-109, -483, 'Der letzte Stein wartet am nördlichen Rand des östlichen Sees.'],
    [-46, -532, 'Die Kiste ist einige Schritte östlich vom letzten Stein.']
  ], [-35, -534], 'Beginne am Windbogen. Die vier Runen sind entlang der Eisseen versteckt.', { code: [5, 3, 5, 0] }),
  glacierHunt('winterkomet', '☄️ Das Herz des Winterkometen', 48000, [
    [-220, -543, 'Geh ostwärts zum Nordrand des Kristallfelds.'],
    [-183, -521, 'Der nächste Stein liegt östlich am Frosttor.'],
    [-120, -462, 'Suche nördlich vom Windbogen.'],
    [19, -495, 'Der letzte Stein liegt südwestlich des Windbogens, am eisigen Hang.'],
    [-24, -471, 'Das Schloss liegt südlich des Kronenlabyrinths, westlich der Eisseen.']
  ], [-87, -516], 'Beginne auf der Westflanke des Wachturms. Finde fünf Runen über den ganzen Nordrand verteilt.', { code: [1, 4, 0, 5, 3] }),
  glacierHunt('frostkrone', '👑 Die Krone des ewigen Winters', 100000, [
    [-130, -452, 'Als Nächstes suche südlich am Kristallfeld.'],
    [-187, -483, 'Suche nördlich hinter dem Wachturm.'],
    [-210, -542, 'Kehre zum vergletscherten Südrand der Eisseen zurück.'],
    [-58, -494, 'Suche östlich vom Windbogen.'],
    [23, -486, 'Die letzte Rune steht am Eingang des Kronenlabyrinths.'],
    [-116, -518, 'Gehe durch das Labyrinth bis ganz nach hinten. Die Frostlinien sind nur zeitweise aktiv.']
  ], [-116, -566], 'Am Frosttor beginnt der lange Weg. Für das Schloss brauchst du alle sechs Runen in Reihenfolge.', {
    code: [3, 5, 0, 1, 4, 2], requires: ['wachtsiegel', 'eisspiegel', 'winterkomet']
  })
);

const DAILY_CHEST = { day: null, model: null };
function refreshDailyChest() {
  const day = today();
  DAILY_CHEST.day = day;
  if (S.dailyChestStart !== day || S.dailyChestClaim === day) {
    if (DAILY_CHEST.model) DAILY_CHEST.model.visible = false;
    return;
  }
  if (!DAILY_CHEST.model) {
    const model = new THREE.Group();
    expansionBox(model, new THREE.MeshStandardMaterial({ color: 0x285f61 }), 0, .35, 0, 1.05, .7, .82);
    expansionBox(model, new THREE.MeshStandardMaterial({ color: 0xffd68c, metalness: .45, emissive: 0x9d5c14, emissiveIntensity: .45 }), 0, .72, 0, 1.1, .15, .86);
    village.add(model);
    DAILY_CHEST.model = model;
  }
  const positions = [[6.8, 0], [11, -7], [-9, 6], [9, 8], [-10, -9], [1, 11]];
  const seed = day.split('-').map(Number).reduce((a, b) => a * 31 + b, 0);
  const [x, z] = positions[seed % positions.length];
  DAILY_CHEST.model.position.copy(glacierPoint(x, z));
  DAILY_CHEST.model.visible = true;
}

function dailyChestNear() {
  const chest = DAILY_CHEST.model;
  if (!chest?.visible || S.dailyChestStart !== today() || S.dailyChestClaim === today() || chest.position.distanceToSquared(P.pos) > 2.8 ** 2) return null;
  return { t: 'hspot', label: '🎁 Tagesfund öffnen', s: { fn: () => {
    if (S.dailyChestStart !== today() || S.dailyChestClaim === today()) return;
    S.dailyChestClaim = today();
    refreshDailyChest();
    addCandy(250);
    addXP(25);
    toast('🎁 Tagesfund gefunden · +250 🍬', 4200);
  } } };
}

const MYSTERIES = installMysteries({
  saveState: S, point: glacierPoint, world: village, addBox: expansionBox, panel, claim: claimHunt,
  save, sound: sfx, tone, sign: signTex, register: hunt => HUNTS.push(hunt), toast,
  openRoom: (door, room) => { ROOMS[door.id] = room; enterBuilding(door); },
  isWalking: () => P.scene === village && P.mode === 'walk'
});

const COUNCIL = installCouncil({
  saveState: S, today, save, panel, close: closePanel, toast, sound: sfx, xp: addXP,
  world: village, villages: W.DORFER, point: glacierPoint, addBox: expansionBox, sign: signTex, models: MD,
  addCollider: c => colliders.push(c), lod, moveTo: expansionTeleport,
  isWalking: () => P.scene === village && P.mode === 'walk', playerPosition: () => P.pos, isOutside: () => P.scene === village, museum: MYSTERIES.museum, fireworks,
  playDuel: (d, done) => { const angle = d.a - 1.72; sbStart(new THREE.Vector3(d.x + 51 * Math.cos(angle), 0, d.z + 51 * Math.sin(angle)), done); },
  townhall: () => { const pos = doorPos('rathaus'); return glacierPoint(pos.x + 4.3, pos.z + 1.1); },
  directTravel:directGuideTravel, food: foodPanel, iceGame: hockey, parkRide: (...args)=>TRANSPORT.carousel(...args), parkWheel:(...args)=>TRANSPORT.wheelRide(...args)
});

const newNeighbours = [];
function addCivicResident() {
  if (newNeighbours.length) return;
  const d = W.DORFER.find(item => item.id === 'tannenbach');
  for (const [i, name] of ['Markthändlerin Juna', 'Schreiner Flavio', 'Gärtnerin Nika'].entries()) {
    const angle = d.a + .5 + i;
    const x = d.x + Math.cos(angle) * 20, z = d.z + Math.sin(angle) * 20;
    const actor = mkActor({ coat: i === 1 ? 'coatBlue' : 'coatGreen', hat: 0xd49a4d, female: i !== 1 }, x, z,
      { name, dorf: d, ph: angle, patrol: 14, say: ['Seit die neuen Wohnungen fertig sind, wohne ich hier.'] });
    DORF_NPC.push(actor);
    newNeighbours.push(actor);
  }
}
function openLifeRoom(door, options = {}) {
  if (!ROOMS[door.id]) {
    const room = W.buildInterior(door.layout || 'hx761', door.name);
    for (const spot of options.spots || []) room.spots.push({ ...spot, act: 'lifeAction' });
    ROOMS[door.id] = room;
  }
  enterBuilding(door);
}

const LIVING = installLife({
  S, today, hour: gameHour, weather: () => WX, panel, close: closePanel, save, candy: addCandy, xp: addXP, toast,
  point: glacierPoint, position: () => P.pos, outside: () => P.scene === village, go: expansionTeleport, room: openLifeRoom,
  furnish: furnMenu, nowNeeds: needs, jobs: jobPanel, people: DORF_NPC, addResident: addCivicResident, sound: sfx,
  sleep: sleepLong, photo: photoMode, wardrobe: () => kleiderPanel(false), petRefresh,
  callPet: () => { if (PET.m) { PET.followUntil = T + 15; PET.m.position.copy(P.pos).x += 1.15; } },
  ownedHome: () => !['none', 'ruine'].includes(S.house) || S.mayorDown || (S.estates || []).length > 0,
  atHome: () => P.scene === IN?.scene && (IN.door.id === 'home' || IN.door.id === 'buergerpalast' || IN.door.id.startsWith('life_rental_')),
  roomId: () => IN?.door.id, civic: () => S.council,
  inns: V.doors.filter(d => d.job === 'winterInn'),
  place: id => ({ harbor: TRANSPORT.map()[0][0], lost: LOST.gate, pad: glacierPoint(W.PAD.x + 6, W.PAD.z), rescue: RESCUE.base, ski: SKIPASS.start, treasure: SCHATZHAUS, tree: TREAS.oldTree })[id]
    || V.doors.find(door => door.id === id)?.pos
});

function openCustomLifeRoom(door, layout, nested) {
  if (nested && IN && P.scene === IN.scene) {
    const old = IN;
    const after = P.pos.clone();
    ROOMS[door.id] = layout;
    layout.returnTo = { room: old, pos: after, yaw: CAM.yaw };
    fade(() => {
      old.scene.remove(player);
      layout.door = door; layout.scene.environment = ENV;
      layout.scene.add(player);
      IN = layout; P.scene = layout.scene; P.mode = 'inside'; CAM.dist = 4.2;
      installDeliveredObjects(IN);
      expansionTeleport(layout.spawn, 0);
      FX.move(layout.scene);
    });
    return;
  }
  ROOMS[door.id] = layout;
  enterBuilding(door);
}
const LOST = installLostVillage({
  S, panel, close: closePanel, save, record: LIVING.record, toast, candy: addCandy, xp: addXP,
  point: glacierPoint, add: expansionBox, world: village, openRoom: openCustomLifeRoom, sign: signTex,
  makeBuilding: MD.makeBuilding, museum: MYSTERIES.museum, lod, palaceDoor: () => MAYOR_ESTATE.door
});
const TRANSPORT = installTransport({
  S, world: village, radius: W.WORLD_RADIUS, villages: W.DORFER, harbor: W.HARBOR, point: glacierPoint, lod, add: expansionBox,
  panel, close: closePanel, save, toast, cash: addCandy, room: openLifeRoom, position: () => P.pos,
  setPlayer: (pos, yaw) => { P.pos.copy(pos); player.position.copy(pos); player.rotation.y = yaw; },
  beginMode: kind => { P.mode = 'lifeTransport'; P.vel.set(0, 0, 0); player.visible = kind==='carousel'||kind==='wheel'; if (PET.m) PET.m.visible = false; $('#btnD').classList.add('on'); },
  endMode: (pos, yaw) => { P.mode = 'walk'; player.visible = true; if (PET.m) PET.m.visible = true; $('#btnD').classList.remove('on'); expansionTeleport(pos, yaw); },
  controls: () => ({ x: (K.KeyD || K.ArrowRight ? 1 : 0) - (K.KeyA || K.ArrowLeft ? 1 : 0) + joy.x, y: (K.KeyW || K.ArrowUp ? 1 : 0) - (K.KeyS || K.ArrowDown ? 1 : 0) + joy.y, up: K.Space || holdJ, down: K.KeyQ || K.ShiftLeft || holdD }),
  weather: () => WX, hour: gameHour, today, helicopter: makeHeli, journal: LIVING.record, inWorld: () => P.scene === village
});

const OUTDOORS = installOutdoors({
  S, world: village, place: glacierPoint, add: expansionBox, panel, save, close: closePanel, cash: addCandy, xp: addXP, toast,
  sign: signTex, today, note: LIVING.record, sleep: sleepLong, move: expansionTeleport, getPos: () => P.pos, outside: () => P.scene === village,
  lod, buildHouse: MD.makeBuilding, collider: object => colliders.push(object), needs
});

const CITY = installCity({
  S,world:village,point:glacierPoint,add:expansionBox,sign:signTex,collider:object=>colliders.push(object),
  room:openCustomLifeRoom,panel,close:closePanel,save,cash:addCandy,record:LIVING.record,position:()=>P.pos,
  move:expansionTeleport,walking:()=>P.scene===village&&P.mode==='walk',outside:()=>P.scene===village&&P.mode!=='title',
  inside:()=>P.mode==='inside',tell:toast,leave:exitBuilding,spend:COUNCIL.spendForBuilding,fundCity:COUNCIL.fundCity,
  siteClear:pos=>!colliders.some(c=>Math.abs(pos.x-c.x)<c.hw+6 && Math.abs(pos.z-c.z)<c.hd+6),home:()=>glacierPoint(0,120),person:MD.makeWichtel,hour:gameHour,aircraft:TRANSPORT.flightShop,
  shop:kind=>({furniture:()=>mallShop('furnitureNew'),hotel:foodPanel,workshop:garageCatalog,fashion:()=>kleiderPanel(false),tech:()=>mallShop('elektronik'),cafe:foodPanel})[kind]()
});

const ALPINE = installAlpine({
  S,world:village,villages:W.DORFER,point:glacierPoint,add:expansionBox,sign:signTex,collider:c=>colliders.push(c),
  room:openCustomLifeRoom,panel,close:closePanel,save,cash:addCandy,record:LIVING.record,position:()=>P.pos,move:expansionTeleport,tell:toast,
  walking:()=>P.scene===village&&P.mode==='walk',outside:()=>P.scene===village&&P.mode!=='title',
  riding:()=>P.mode==='alpineRun',driving:()=>P.mode==='veh',beginRide:()=>{P.mode='alpineRun';P.vel.set(0,0,0);},
  endRide:()=>{if(P.mode==='alpineRun')P.mode='walk';P.vy=0;P.onG=true;player.rotation.x=0;player.rotation.z=0;},
  ridePosition:(pos,yaw,pitch=0)=>{P.pos.copy(pos);player.position.copy(pos);player.rotation.set(pitch,yaw,0,'YXZ');CAM.yaw=Math.PI;},
  controls:()=>({x:-THREE.MathUtils.clamp((K.KeyD||K.ArrowRight?1:0)-(K.KeyA||K.ArrowLeft?1:0)+joy.x,-1,1),brake:K.KeyS||K.ArrowDown||joy.y<-.45,forward:K.KeyW||K.ArrowUp||joy.y>.45,jump:K.Space||holdJ}),
  night:()=>{dayT=.751;S.dayT=dayT;save();},cable:TRANSPORT.cable,commissionCable:index=>CITY.commission('cable',index),council:COUNCIL.overview,
  shop:kind=>({cafe:foodPanel,ice:hockey,fashion:()=>kleiderPanel(false),ski:skiPassPanel,garage:garageCatalog})[kind]()
});

const FRONTIER = installFrontiers({
  S, areas: W.FRONTIERS, radius: W.WORLD_RADIUS, height: W.H, world: village, point: glacierPoint, add: expansionBox, sign: signTex,
  collider: object => colliders.push(object), panel, close: closePanel, save, cash: addCandy, record: LIVING.record, move: expansionTeleport,
  position: () => P.pos, outside: () => P.scene === village && P.mode !== 'title',
  canTravel: () => P.scene === village && P.mode === 'walk',
  onCourse: () => P.scene === village && ['walk','veh'].includes(P.mode),
  room: openCustomLifeRoom, furnishFamily, estateFood:foodPanel, estateGarage:garageCatalog, estateParty:()=>{if(!S.mayorDown)return;fireworks();toast('🎉 Das Palastfest hat begonnen!');}, estateRest:()=>{S.energy=Math.min(100,(S.energy||0)+20);needs();save();toast('🛋️ Entspannt · Energie +20');}, hour: gameHour, base: glacierPoint(0,120), toast,
  city: CITY.explorer,
  night: () => { dayT = .751; S.dayT = dayT; save(); }
});

function guidePlaces(){
  const entry=(id,name,region,x,z,description,tags='',travel=false)=>({id,name,region,pos:glacierPoint(x,z),description,tags,travel});
  const park=COUNCIL.parkInfo();
  const albums=[['Kaimond',-953,201],['Gleisstern',-123,-848],['Wolkenwacht',890,-174]];
  const [albumName,albumX,albumZ]=albums.find((_,i)=>!S.frontiers?.awards?.['collection-'+i])||albums[0];
  return [
    entry('albums','📖 Fundalbum · '+albumName,albumName,albumX,albumZ,'Am Fundalbum kannst du jeden fehlenden Fund markieren. Danach die Sammlung abschliessen.','Sammelstücke Album Fundalben'),
    {id:'park',name:'🎡 Nordlicht-Freizeitpark',region:'Sonnental',pos:park.pos,description:'Karussell und Riesenrad in Sonnental.',tags:'Freizeit Park Karussell Riesenrad'},
    entry('auto','🚘 Autohaus Blitzblank','Wichteldorf',autoDoor?.pos.x??80,autoDoor?.pos.z??163,'Geh zum Eingang am Autohaus und wähle eine Ausstellungshalle.','Autos Garage',true),
    entry('royal','👑 Königskammer','Wolkenwacht',972,-266,'Die Königskammer liegt gleich nordöstlich der Gratkiste. Sammle zuerst die Gratkiste und schliesse alle drei Fundalben ab.','Milliarde Million Geld Nordbart'),
    entry('grat','💎 Gratkiste','Wolkenwacht',964,-260,'Nordöstlich vom Signalturm am Schild Gratkiste Aktion drücken.','100000 Nordbart'),
    entry('signal','🔭 Signalturm','Wolkenwacht',899,-233,'Am Schild Signalturm nachts «Mitte · kurz, kurz, lang» wählen.','Sternsignal Turm'),
    entry('rescue','⛑️ Bergwacht','Wolkenwacht',883,-188,'Beim Schild Bergwacht die Suche starten.','Vermisste Rettung'),
    entry('kaimond','⚓ Ennas Markt','Kaimond',-950,194,'Sprich am Ufer mit Enna. Sie nennt dir die Reihenfolge der drei Bojen.','Bogen Stern Glocke Sternkompass',true),
    entry('gleis','🚆 Nachtzug und Silberstollen','Gleisstern',-114,-870,'Untersuche die drei Abteile. Runa steht ganz hinten. Das Portal von Silberstollen steht westlich des Bahnsteigs.','Milla Fahrkarte Gleisstern',true),
    entry('city','🏙️ Hauptbahnhof Nordlicht','Nordlicht',498,-1120,'Der Hauptbahnhof verbindet die drei Stadtquartiere.','U-Bahn Grossstadt',true),
    entry('clinic','🚑 Winterklinik','Wichteldorf',ROAD_CLINIC.x+4,ROAD_CLINIC.z+6,'Rettungswagen bringen verletzte Bewohner zum Eingang der Winterklinik.','Krankenhaus Unfall Rettungswagen',true),
    entry('insel','🏝️ Fährinsel Laternau','Laternau',-1100,640,'In Nordlicht startet die Fähre am selben Anleger wie die Fahrt nach Kupferholm. Die Landebahn liegt südlich vom Hafen.','Fähre Insel Flugplatz',true),
    entry('deep','🕯️ Tiefenstadt','Unter Nordlicht',498,-1120,'Der Wartungszug fährt zwischen 22 und 5 Uhr. Lies zuerst den alten U-Bahn-Plan im Palast.','Milliarden Untergrund Geheimstation',true),
    entry('watch','🔒 Stadtwache Nordlicht','Nordlicht',510,-1164,'Der Besuchsraum liegt direkt hinter dem Eingang. Bommel wartet hinter der Glasscheibe.','Gefängnis Juna Bommel'),
    entry('light','🔭 Leuchtturm Kupferholm','Kupferholm',1285,160,'Links im Raum steht das Messingfernrohr. Untersuche die Schublade darunter.','Juna Karte'),
    entry('carriage','🚃 Abstellgleis 7','Nordlicht · Theaterquartier',564,-1148,'Nach Junas Familienschatz findest du hier nach 21 Uhr den verschwundenen Waggon.','verschwundene Waggon Geschichte Junas Briefe'),
    entry('tunnel','🕯️ Kupferstollen','Kupferholm',1317,139,'Die Ausweichbuchten liegen rechts, links und rechts. Der Tresor steht am Ende.','Juna Tunnel'),
    entry('ski','🎿 Talstation Silbergrat','Silbergrat',330,1268,'An der Talstation nimmst du die Gondel zur Bergstation.','Ski Piste Nachtpiste',true),
    {id:'mall',name:'🏬 Nordstern Center',region:'Wichteldorf',pos:V.doors.find(d=>d.id==='mall')?.pos||NEU.mall,description:'Einkaufen, Kino, Spielhalle und Food-Court.',tags:'Läden Einkauf Shopping',travel:true},
    ...W.DORFER.map(d=>entry(d.id,d.n,'Winterdörfer',d.x,d.z,'Direkt ins Dorfzentrum reisen.','Dorf',true))
  ];
}
const GUIDE=installGuide({S,panel,close:closePanel,save,places:guidePlaces,park:COUNCIL.parkInfo,
  orderPark:COUNCIL.orderPark,visitPark:COUNCIL.visitPark,travel:directGuideTravel,toast,classic:huntPanel});

buildBommelTower();
openMayorEstate();
buildSkiPass();
buildRescueStation();
buildWinterPlots();
buildGlacier();
LOST.initGate();
TRANSPORT.build();
OUTDOORS.setup();
addRoadRamps();
buildRoadClinic();
buildRoadTreeIndex();
if (QP.has('qa')) window.__winter = { displayCar, addSlopeFoundation, policeAirborne, updatePoliceCar, updateHeli, ROAD_RAMPS, ROAD_CALLS, traceRoadMove, updateRoadCalls, updateVeh, pedestrianHit, crashRoadVehicle, GUIDE, CITY, ALPINE, pinPanel, tuneCar, garageCatalog, garageDestination, garageRoom, garageParking, parkedCars, deliveryPurchase, wingPlanner, AUTO_HALLS, openAutoHall, autoBuy, roadHealth, roadHP, updateRoadside, roadsidePanel, BOMMEL_TOWER, SKIPASS, HUNTS, huntNear, expansionNear, addHomeRooms, ascendTower, towerHit, updateTowerFight, startSkiPass, updateSkiPass, updateRasmus, WINTER_PLOTS, winterPlotPanel, openVault, updateVaultMain, mallShop, petCat, GLACIER, relicLock, towerRelayHit, towerDamage, MAYOR_ESTATE, payMayorSalary, mayorSitePanel, openMayorResidence, RESCUE, rescuePanel, rescueStep, DAILY_CHEST, dailyChestNear, readHuntClue, expansionTarget, COUNCIL, MYSTERIES, LIVING, LOST, TRANSPORT, OUTDOORS, FRONTIER, saveProfilesPanel, lifeSettings, spotAct };
