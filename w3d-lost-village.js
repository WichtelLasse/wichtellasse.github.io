import * as THREE from './three.min.js';

const uses = {
  museum: { name: 'Museum', benefit: 'Die ausgestellten Funde bleiben hier, damit Reisende die Geschichte kennenlernen.' },
  homes: { name: 'Wohnort', benefit: 'Die ersten Bewohner ziehen an den Bahnhof und in die alten Häuser.' },
  research: { name: 'Forschungsstation', benefit: 'Die Stationslichter markieren künftig die sichere Route am Gletscher.' }
};
const evidence = [
  { title: 'Bahnhofsuhr', x: -13, z: 9, detail: '23:17. Die Zeit stimmt mit der Uhr aus dem Nebelzug überein. Der letzte Zug fuhr nach Süden.' },
  { title: 'Brief im Wohnhaus', x: 11, z: 0, detail: '«Als der Bach im Winter plötzlich rauschte, rief die Schneewache alle zum Zug. In der Eile blieb unser Zuhause zurück.»' },
  { title: 'Buch der Schneewache', x: -11, z: -14, detail: '«Wir verriegelten den alten Schacht, nachdem alle am Bahnhof waren. Der Zug und das Spiegellicht hielten den Fluchtweg offen.»' }
];
const accessibleLabels = ['Eine Lawine hat den Zug verschüttet', 'Die Schneewache evakuierte das Dorf mit dem letzten Zug', 'Der Handelsposten wurde über Nacht ausgeraubt'];

export function installLostVillage(api) {
  const { S, panel, close, save, record, toast, candy, xp, point, add, world, openRoom, sign, makeBuilding, museum } = api;
  const gate = point(-87, -548);
  const state = () => S.lostVillage ||= { phase: 0, found: {} };
  const hasRelics = () => S.hunts?.nebelzug === -1 && S.hunts?.eiskoenigin === -1;
  const ice = new THREE.MeshStandardMaterial({ color: 0x658eaf, roughness: .46 });
  const rock = new THREE.MeshStandardMaterial({ color: 0x33405a, roughness: .93 });
  const wood = new THREE.MeshStandardMaterial({ color: 0x675144, roughness: .85 });
  const glow = new THREE.MeshBasicMaterial({ color: 0xffd791 });
  const frosted = new THREE.MeshStandardMaterial({ color: 0x9cbecf, roughness: .86 });
  let room, attic, transition = false, shrine;

  function initGate() {
    const group = new THREE.Group();
    group.position.copy(gate);
    add(group, rock, -2.25, 1.95, -.9, 1.1, 3.9, 2.4);
    add(group, rock, 2.25, 1.95, -.9, 1.1, 3.9, 2.4);
    add(group, ice, 0, 3.75, -.9, 5.1, .85, 2.4);
    const board = new THREE.Mesh(new THREE.PlaneGeometry(4.3, .78), new THREE.MeshBasicMaterial({ map: sign('Alter Gletscherbahnhof') }));
    board.position.set(0, 3.8, .37);
    group.add(board);
    world.add(group);
    api.lod(group, gate.x, gate.z, 170);
    shrine = group;
  }

  function startAtPalace() {
    if (!hasRelics()) {
      panel('<h2>📚 Die Bibliothek des Palasts</h2><p class="say">Im Bücherregal sind zwei Aussparungen: eine kreisrunde für eine Uhr und eine für einen Spiegelsplitter. Vielleicht kennt Gottfried die passenden Spuren.</p><button class="btn" data-close>Weiter</button>');
      return;
    }
    if (transition) return;
    transition = true;
    setTimeout(() => { transition = false; }, 900);
    const door = api.palaceDoor();
    if (!door) return;
    openRoom({ id: 'life_palace_archive', name: 'Bommels geheimes Archiv', pos: door.pos, ry: door.ry, estate: true }, attic ||= makeArchive(), true);
  }

  function layout(halfWidth, halfDepth, backdrop) {
    const scene = new THREE.Scene(), W = halfWidth, D = halfDepth;
    scene.background = new THREE.Color(backdrop);
    scene.fog = new THREE.Fog(backdrop, 13, 70);
    scene.add(new THREE.HemisphereLight(0xc5e1ff, 0x564369, 1.2));
    const spots = [], anim = [], colliders = [], circles = [];
    const floor = add(scene, frosted, 0, -.19, 0, W * 2, .38, D * 2);
    floor.receiveShadow = true;
    const wall = (x, z, width, depth, material = rock, height = 5) => {
      add(scene, material, x, height / 2, z, width, height, depth);
      colliders.push({ x, z, hw: width / 2, hd: depth / 2, ry: 0, top: height });
    };
    wall(-W-.45, 0, .9, D*2);
    wall(W+.45, 0, .9, D*2);
    wall(0, D+.45, W*2+.9, .9);
    wall(0, -D-.45, W*2+.9, .9);
    return {
      scene, W, D, spots, anim, colliders, circles, wall, spawn: new THREE.Vector3(0, 0, D - 3.4),
      exit: new THREE.Vector3(0, 0, D - .72), station: new THREE.Vector3(0, -80, 0), stationLabel: ''
    };
  }

  function addSpot(layout, x, z, label, fn) {
    layout.spots.push({ pos: new THREE.Vector3(x, 0, z), label, act: 'lifeAction', fn });
  }

  function makeArchive() {
    const space = layout(7, 11, 0x202437);
    for (const x of [-5, 5]) for (let z = -8; z <= 7; z += 5) {
      space.wall(x, z, .9, 2.7, wood, 2.6);
      for (let row = 0; row < 3; row++) add(space.scene, row % 2 ? ice : glow, x + (x < 0 ? .46 : -.46), .55 + row * .52, z, .09, .23, 2.35);
    }
    space.wall(0, -5.7, 2.35, 1.05, wood, 1.25);
    add(space.scene, glow, 0, 1.32, -5.4, .7, .14, .42);
    addSpot(space, 0, -4.45, '📓 Bommels Tagebuch lesen', () => {
      if (state().phase === 0) {
        state().phase = 1;
        record('Bommels Tagebuch gelesen. Nun ist der alte Gletscherbahnhof zugänglich.', 'geschichte');
        candy(1200);
      }
      panel('<h2>📓 Bommels letzte Notiz</h2><p class="say">«Ich habe das Dorf nicht zerstört. Ich liess es aus den Karten streichen, weil niemand wissen sollte, dass die Schneewache die Bewohner damals gerettet hat. Die Uhr zeigt den Zeitpunkt, der Spiegel den Weg. Am Nordrand, zwischen Gleis Null und dem Kronenlabyrinth, führt ein Tor hinunter.»</p><button class="btn" data-close>Am Gletscher weitersuchen</button>');
    });
    return space;
  }

  function cabin(space, x, z, paint) {
    const { scene, wall } = space;
    wall(x - 3.4, z, .38, 6.6, paint, 2.9);
    wall(x + 3.4, z, .38, 6.6, paint, 2.9);
    wall(x, z - 3.35, 7, .38, paint, 2.9);
    wall(x - 2.4, z + 3.35, 2.1, .35, paint, 2.9);
    wall(x + 2.4, z + 3.35, 2.1, .35, paint, 2.9);
    const roof = new THREE.Mesh(new THREE.ConeGeometry(5.3, 2, 4), rock);
    roof.rotation.y = Math.PI / 4;
    roof.position.set(x, 3.7, z);
    space.scene.add(roof);
    add(scene, ice, x, .025, z, 6.4, .07, 6.4);
    add(scene, glow, x + 2.1, 1.75, z - 3.13, .92, .45, .16);
    add(scene, wood, x, .68, z - 1.4, 1.65, 1.38, .7);
  }

  function makeVillage() {
    const space = layout(23, 23, 0x121c31);
    for (const x of [-.85, .85]) add(space.scene, wood, x, .05, 0, .1, .12, 40);
    for (let z = -20; z <= 19; z += 1.2) add(space.scene, wood, 0, .04, z, 2.4, .07, .15);
    for (const [i, item] of evidence.entries()) {
      cabin(space, item.x, item.z, i === 0 ? rock : wood);
      addSpot(space, item.x, item.z, '🔍 ' + item.title + ' untersuchen', () => {
        if (!state().found[i]) {
          state().found[i] = true;
          record('Spur im verschwundenen Dorf gefunden: ' + item.title, 'geschichte');
          candy(350);
        }
        panel(`<h2>${item.title}</h2><p class="say">${item.detail}</p><button class="btn" data-close>Merken</button>`);
      });
    }
    for (const x of [-4, 4]) for (const z of [-18,-3,13]) {
      add(space.scene, rock, x, 1.35, z, .19, 2.7, .19);
      add(space.scene, glow, x, 2.8, z, .46, .37, .42);
    }
    add(space.scene, rock, 6, 1.05, -17, 3.7, 2.1, 2);
    addSpot(space, 6, -15.6, '🏛️ Akte des verlorenen Dorfs öffnen', conclusion);
    space.anim.push(() => buildDecision(space));
    return space;
  }

  function buildDecision(space) {
    const decision = state().use;
    if (!decision || space.decoration) return;
    const group = new THREE.Group();
    if (decision === 'museum') {
      for (let i = 0; i < 3; i++) {
        const x = 8 + i * 2.6;
        add(group, wood, x, .55, -8.2, 1.3, 1.1, 1.3);
        add(group, glow, x, 1.2, -8.2, .42, .22, .41);
      }
      addSpot(space, 10.6, -6.8, '🏛️ Ausstellung ansehen', museum);
    } else if (decision === 'homes') {
      const home = makeBuilding({ w: 6, d: 4.5, h: 2.8, wall: 'woodBlue', roof: 'roofRed', sign: 'Station inn', seed: 764 });
      home.position.set(11, 0, -8.2);
      group.add(home);
      space.colliders.push({ x: 11, z: -8.2, hw: 3.1, hd: 2.35, ry: 0, top: 8 });
      addSpot(space, 11, -4.9, '🤝 Die ersten Bewohner begrüssen', () => {
        panel('<h2>Willkommen zurück</h2><p class="say">«Wir haben die Bahnhofsuhr wieder aufgezogen. Morgen kommt der erste Wagen mit Möbeln an.»</p><button class="btn" data-close>Tschüss</button>');
      });
    } else {
      add(group, ice, 10.6, 1.45, -8.2, 5.5, 2.9, 2.9);
      add(group, glow, 10.6, 3.1, -8.2, 4.5, .13, 1.5);
      addSpot(space, 10.6, -6.1, '🔬 Forschungsstation besuchen', () => toast('🔬 Die Station hat einen sicheren Rückweg markiert. Folge den goldenen Lampen zum Eingang.'));
    }
    space.scene.add(group);
    space.decoration = true;
  }

  function conclusion() {
    const progress = state();
    if (progress.use) {
      panel(`<h2>Das Dorf heute</h2><p class="say">${uses[progress.use].benefit}</p><button class="btn" data-close>Weiter</button>`);
      return;
    }
    if (Object.keys(progress.found).length < 3) return toast('Hier fehlen noch Spuren aus den drei Gebäuden.');
    if (progress.phase >= 2) return chooseFuture();
    const p = panel(`<h2>📓 Was geschah um 23:17?</h2><div class="shop">${accessibleLabels.map((label, i) => `<button class="buy" data-verdict="${i}">${label}</button>`).join('')}</div><button class="btn ghost" data-close>Später</button>`);
    p.addEventListener('click', e => {
      const b = e.target.closest('[data-verdict]');
      if (!b) return;
      if (+b.dataset.verdict !== 1) return toast('Vergleiche nochmals den Brief mit dem Buch der Schneewache.');
      progress.phase = 2;
      record('Die Evakuierung um 23:17 aufgeklärt.', 'geschichte');
      candy(6500);
      xp(350);
      chooseFuture();
    });
  }

  function chooseFuture() {
    if (!S.mayorDown) return toast('Die Entscheidung über den Wiederaufbau trifft der Bürgermeister.');
    const p = panel(`<h2>🏔️ Die Zukunft des verlorenen Dorfs</h2><p>Entscheide als Bürgermeister, was am alten Bahnhof entsteht.</p><div class="shop">${Object.entries(uses).map(([id, choice]) => `<button class="buy" data-use="${id}">${choice.name}<small>${choice.benefit}</small></button>`).join('')}</div><button class="btn ghost" data-close>Später entscheiden</button>`);
    p.addEventListener('click', e => {
      const key = e.target.closest('[data-use]')?.dataset.use;
      if (!key || state().use) return;
      state().use = key;
      state().phase = 3;
      if (room) buildDecision(room);
      record('Das verlorene Dorf wird ' + uses[key].name + '.', 'geschichte');
      close();
      toast('🏗️ Beschlossen: ' + uses[key].name + '. Das Dorf verändert sich.');
    });
  }

  function enter() {
    if (transition) return;
    transition = true;
    setTimeout(() => { transition = false; }, 900);
    openRoom({ id: 'lost_village', name: 'Das verschwundene Nordpol-Dorf', pos: gate, ry: 0, estate: true }, room ||= makeVillage());
  }

  return {
    startAtPalace, initGate,
    near: player => state().phase > 0 && shrine && player.distanceToSquared(gate) < 3.25 ** 2
      ? { t: 'hspot', label: '🚉 In das verschwundene Nordpol-Dorf hinabsteigen', s: { fn: enter } } : null,
    target: () => S.lostVillage?.phase === 1 ? { txt: 'Alter Gletscherbahnhof', pos: gate } : null,
    gate, map: () => S.lostVillage?.phase ? [[gate, '🚉 Gletscherbahnhof']] : []
  };
}
