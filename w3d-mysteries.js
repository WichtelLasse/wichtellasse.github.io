import * as THREE from './three.min.js';

const stories = [
  {
    id: 'nebelzug', n: '🚂 Der verschwundene Nebelzug', reward: 35000, relic: 'Messing-Uhr von Gleis Null',
    start: 'Um 23:17 kam aus dem Norden ein Zug ohne Passagiere. Suche das rote Signalhaus westlich vom Frosttor.',
    route: [
      [-164, -451, 'Im Signalbuch fehlt die letzte Seite. Jemand hat «Gleis Null» mit Tinte übermalt. Am verlassenen Bahnsteig beim Kristallfeld liegt eine Reisetasche.'],
      [-171, -484, 'In der Tasche steckt ein Foto. Die Schaffnerin trägt drei Zeichen auf ihrer Jacke. Schau beim vereisten Prellbock nördlich des Bahnsteigs nach.'],
      [-156, -515, 'Ein Draht führt vom Prellbock in den Schnee. Das eigentliche Signalzimmer liegt weiter nördlich unter einer blau leuchtenden Luke.']
    ],
    door: [-152, -536], roomName: 'Signalzimmer von Gleis Null', verb: '👂 Signale abhören',
    puzzle: 'Hinter der Wand klopft es. Das Notrufsignal muss genauso zurückgespielt werden. Beobachte die Lichter oder höre genau hin.',
    ending: 'Der angebliche Geisterzug war ein Evakuierungszug. Die Schaffnerin legte ein falsches Signal, damit niemand dem Zug in den einbrechenden Tunnel folgte. Ihre Uhr blieb um 23:17 stehen.',
    sequence: [0, 2, 1, 2, 0], names: ['Blau', 'Gold', 'Rot'], color: [0x70adff, 0xffc95b, 0xff697d]
  },
  {
    id: 'eiskoenigin', n: '🪞 Der Spiegel der Eiskönigin', reward: 55000, relic: 'Splitter des Nordspiegels',
    start: 'Eine alte Postkarte aus Eisfels zeigt einen Spiegel, der zur Mitternacht keinen Schatten wirft. Beginne am Winterpass südöstlich von Eisfels.',
    route: [
      [-91, -249, 'Auf der Rückseite steht: «Mein Spiegel zeigte den Weg nach Hause, bevor sie mich Königin nannten.» Die nächste Nachricht steckt in einem Steinhaufen südlich des Frosttors.'],
      [-117, -430, 'Zwischen den Steinen liegt ein Brief an ihre Schwester. Ein Händler behauptete, das Licht führe nach Osten. Der Brief warnt: «Vertraue nur dem Stern mit drei Strahlen.»'],
      [-83, -474, 'Im Schnee führen zwei Spuren zu einem leeren Schrein. Die echte Spur endet am Eissee hinter dem Schrein: Suche das grüne Zeichen am südlichen Ufer.']
    ],
    door: [-64, -496], roomName: 'Halle des Nordspiegels', verb: '🪞 Nordspiegel drehen',
    puzzle: 'Der Brief beschreibt drei Lichtzeichen. Die Linien am Boden zeigen dir, ob ein Spiegel den Strahl richtig weitergibt.',
    ending: 'Die Eiskönigin versteckte den Spiegel, damit der Händler keine weiteren Reisenden in die Irre führen konnte. Die Scherbe ist ein Wegweiser. In ihrer Rückseite glimmt die Karte eines verlorenen Zuhauses.',
    sequence: [2, 0, 1], names: ['Nordstern', 'Mond', 'Morgenlicht'], color: [0x8ce2ff, 0xd3c3ff, 0xffce82]
  }
];

export function installMysteries(api) {
  const { saveState: S, point, world, addBox, panel, claim, save, sound, tone, openRoom, sign, register, toast, moveTo, isWalking } = api;
  const rooms = new Map();
  const falseTrail = point(-74, -477);
  const trail = new THREE.Group();
  trail.position.copy(falseTrail);
  trail.rotation.y = .38;
  addBox(trail, stoneForTrail(), 0, .9, 0, .14, 1.8, .14);
  const arrow = new THREE.Mesh(new THREE.PlaneGeometry(2.2, .47), new THREE.MeshBasicMaterial({ map: sign('Zum Schatz →'), side: THREE.DoubleSide }));
  arrow.position.set(0, 1.65, .09);
  trail.add(arrow);
  world.add(trail);
  let opening = false;
  let presentation = 0;
  const lampMaterial = color => new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 1.1 });
  const stone = new THREE.MeshStandardMaterial({ color: 0x354050, roughness: .82 });
  function stoneForTrail() { return new THREE.MeshStandardMaterial({ color: 0x6f5541, roughness: .9 }); }

  function addLandmark(story, type, pos) {
    const group = new THREE.Group();
    group.position.copy(pos);
    const glow = lampMaterial(story.color[type % story.color.length]);
    for (const x of [-2.4, 2.4]) addBox(group, stone, x, 1.45, -2.2, .55, 2.9, .8);
    addBox(group, stone, 0, 2.65, -2.2, 5.4, .56, .77);
    addBox(group, glow, 0, 2.7, -1.77, .73, .19, .15);
    const labels = story.id === 'nebelzug' ? ['Signalhaus Nord', 'Alter Bahnsteig', 'Prellbock', 'Gleis Null'] : ['Steinpost', 'Briefsteine', 'Leerer Schrein', 'Nordspiegel'];
    const marker = new THREE.Mesh(new THREE.PlaneGeometry(4, .8), new THREE.MeshBasicMaterial({ map: sign(labels[type]), side: THREE.DoubleSide }));
    marker.position.set(0, 3.15, -2.18);
    group.add(marker);
    if (type === 3) {
      const slab = addBox(group, stone, 0, .04, 0, 2.9, .15, 2.4);
      slab.rotation.y = .3;
      addBox(group, glow, 0, .14, 0, 1.4, .06, .13);
    }
    world.add(group);
  }

  function makeRoom(story, hunt) {
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x101724);
    scene.fog = new THREE.Fog(0x101724, 12, 40);
    scene.add(new THREE.HemisphereLight(0x9fcaff, 0x372538, 1.05));
    const W = 6, D = 15, y = 0;
    const spawn = new THREE.Vector3(0, 0, D - 3.1);
    const exit = new THREE.Vector3(0, 0, D - .65);
    const station = new THREE.Vector3(0, -80, 0);
    const colliders = [], circles = [], spots = [], anim = [];
    const accent = lampMaterial(story.color[0]);
    const wall = (x, z, w, d) => {
      addBox(scene, stone, x, 2, z, w, 4.2, d);
      colliders.push({ x, z, hw: w / 2, hd: d / 2, ry: 0, top: 4.2 });
    };
    addBox(scene, stone, 0, y - .16, 0, 12, .32, 30);
    wall(-6.16, 0, .35, 30);
    wall(6.16, 0, .35, 30);
    wall(0, -15.16, 12.6, .35);
    wall(0, 15.16, 12.6, .35);
    for (const [x, z] of [[-3.7, 7], [2.9, 1], [-3.4, -5.5]]) {
      wall(x, z, 3.4, .45);
      addBox(scene, accent, x, 2.4, z + .25, 2.2, .13, .09);
    }
    const book = new THREE.Vector3(-3, 0, 10.2);
    const machine = new THREE.Vector3(0, 0, -10.25);
    const reward = new THREE.Vector3(0, 0, -13.3);
    addBox(scene, stone, book.x, .65, book.z - .7, .92, 1.3, .72);
    addBox(scene, accent, book.x, 1.36, book.z - .7, .63, .11, .44);
    addBox(scene, stone, machine.x, .65, machine.z - .7, 2.8, 1.3, 1);
    addBox(scene, stone, reward.x, .46, reward.z - .45, 1.5, .92, .95);
    addBox(scene, lampMaterial(story.color[1]), reward.x, .96, reward.z - .45, 1.54, .15, .99);
    if (story.id === 'nebelzug') {
      for (const x of [-.9, .9]) addBox(scene, accent, x, .035, -2.9, .1, .06, 12.8);
      for (let z = -9; z <= 3; z += 1.4) addBox(scene, stone, 0, .04, z, 2.25, .08, .32);
      const carriage = new THREE.Group();
      addBox(carriage, stone, 0, 1.4, 0, 3.8, 2.8, 4.6);
      for (const x of [-1.3, 1.3]) addBox(carriage, accent, x, 1.85, 2.32, .62, .54, .12);
      scene.add(carriage);
      carriage.position.set(0, 0, -17);
      anim.push((clock, dt) => {
        if (!S.mysteryRooms?.[story.id]?.solved) return;
        carriage.position.z = Math.min(-12.2, carriage.position.z + dt * .78);
        accent.emissiveIntensity = .8 + Math.sin(clock * 2.7) * .22;
      });
    }
    const beams = [];
    if (story.id === 'eiskoenigin') {
      for (let i = 0; i < 3; i++) {
        const ray = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3((i - 1) * 1.3, .09, -6.8), new THREE.Vector3((i - 1) * .64, .09, -11.25)]), new THREE.LineBasicMaterial({ color: story.color[i] }));
        ray.visible = Boolean(S.mysteryRooms?.[story.id]?.mirrors?.[i] === story.sequence[i]);
        scene.add(ray);
        beams.push(ray);
      }
    }
    const lights = story.color.map((color, i) => {
      const segment = addBox(scene, lampMaterial(color), (i - 1) * .8, 1.65, machine.z - .7, .5, .5, .18);
      segment.material.emissiveIntensity = .12;
      return segment;
    });
    const data = () => (S.mysteryRooms ||= {})[story.id] ||= {};
    spots.push({ pos: book, label: '📖 Verstaubte Aufzeichnung lesen', act: 'mysteryAction', fn: () => {
      data().journal = true;
      save();
      panel(`<h2>📖 ${story.roomName}</h2><p class="say">${story.id === 'nebelzug'
        ? 'Wenn der Zug ausbleibt, antwortet das Signalzimmer mit dem Code der Schaffnerin. Unsere Lampen brennen blau, golden und rot. Gib sie in der Reihenfolge wieder, in der sie aufleuchten.'
        : 'Auf der Skizze steht: «Das erste Licht gehört dem Morgen, das zweite dem Nordstern, das dritte dem Mond.» Es ist die Reihenfolge, in der meine Schwester mir den Weg zeigte.'}</p><button class="btn" data-close>Weiter</button>`);
    } });
    spots.push({ pos: machine, label: story.verb, act: 'mysteryAction', fn: () => {
      if (data().solved) return toast('Das Schloss ist bereits offen. Die Truhe steht dahinter.');
      if (!data().journal) return toast('Im Raum liegt eine Aufzeichnung. Lies sie zuerst.');
      story.id === 'nebelzug' ? echoPanel(story, data, lights) : mirrorPanel(story, data, lights, beams);
    } });
    spots.push({ pos: reward, label: '🗝️ Versteckte Truhe untersuchen', act: 'mysteryAction', fn: () => {
      if (!data().solved) return toast('Die Truhe ist verriegelt. Untersuche den Mechanismus davor.');
      if (S.hunts[story.id] === -1) return toast('Diesen Fund hast du bereits geborgen.');
      S.mysteryRelics ||= {};
      S.mysteryRelics[story.id] = story.relic;
      claim(hunt);
    } });
    return { scene, W, D, colliders, circles, spots, anim, spawn, exit, station, stationLabel: '' };
  }

  function completeTrial(story, data) {
    data().solved = true;
    save();
    sound('rank');
    panel(`<h2>🔓 ${story.roomName}</h2><p class="say">${story.ending}</p><button class="btn" data-close>Zur Truhe</button>`);
  }

  function echoPanel(story, data, lights) {
    const colors = ['#70adff', '#ffcd6b', '#ff7286'];
    const p = panel(`<h2>🚂 Die verlassene Signalanlage</h2><p>${story.puzzle}</p><button class="btn" data-play>Signal abspielen</button><p data-status aria-live="polite">Bereit</p><div class="shop">${story.names.map((name, i) => `<button class="buy" data-echo="${i}">${name}</button>`).join('')}</div><button class="btn ghost" data-close>Zurück</button>`);
    const status = p.querySelector('[data-status]');
    let step = 0, playing = false;
    const flash = (i, active) => {
      const button = p.querySelector('[data-echo="' + i + '"]');
      button.style.color = active ? colors[i] : '';
      lights[i].material.emissiveIntensity = active ? 2.8 : .12;
    };
    p.querySelector('[data-play]').onclick = () => {
      if (playing) return;
      const token = ++presentation;
      playing = true;
      step = 0;
      status.textContent = 'Beobachte die Farbfolge …';
      story.sequence.forEach((i, index) => {
        setTimeout(() => {
          if (token !== presentation || !p.isConnected || !p.classList.contains('on')) return;
          flash(i, true);
          tone([330, 440, 587][i], .33, 'sine', .11);
          status.textContent = story.names[i];
        }, index * 600 + 100);
        setTimeout(() => flash(i, false), index * 600 + 460);
      });
      setTimeout(() => {
        if (!p.isConnected || token !== presentation) return;
        playing = false;
        status.textContent = 'Jetzt eingeben · 0 / ' + story.sequence.length;
      }, story.sequence.length * 600);
    };
    p.addEventListener('click', e => {
      const b = e.target.closest('[data-echo]');
      if (!b || playing) return;
      const input = Number(b.dataset.echo);
      if (input !== story.sequence[step]) {
        step = 0;
        status.textContent = 'Das falsche Signal verhallt. Hör es dir nochmals an oder beginne erneut.';
        return;
      }
      tone([330, 440, 587][input], .18, 'sine', .08);
      step++;
      status.textContent = step + ' / ' + story.sequence.length;
      if (step === story.sequence.length) completeTrial(story, data);
    });
  }

  function mirrorPanel(story, data, lights, beams) {
    const order = data().mirrors ||= [0, 0, 0];
    const p = panel(`<h2>🪞 Die drei Spiegel</h2><p>${story.puzzle}</p><div class="shop">${order.map((_, i) => `<button class="buy" data-mirror="${i}"></button>`).join('')}</div><p data-status aria-live="polite"></p><button class="btn ghost" data-close>Zurück</button>`);
    const draw = () => {
      const aligned = order.filter((value, i) => value === story.sequence[i]).length;
      order.forEach((value, i) => {
        p.querySelector('[data-mirror="' + i + '"]').textContent = 'Spiegel ' + (i + 1) + ' · ' + story.names[value];
        const aligned = value === story.sequence[i];
        lights[i].material.emissiveIntensity = aligned ? 2.4 : .12;
        beams[i].visible = aligned;
      });
      p.querySelector('[data-status]').textContent = aligned + ' von 3 Strahlen finden ihren Weg.';
      return aligned;
    };
    draw();
    p.addEventListener('click', e => {
      const b = e.target.closest('[data-mirror]');
      if (!b) return;
      const i = Number(b.dataset.mirror);
      order[i] = (order[i] + 1) % story.names.length;
      const aligned = draw();
      save();
      sound('click');
      if (aligned === 3) completeTrial(story, data);
    });
  }

  for (const story of stories) {
    const hunt = {
      id: story.id, n: story.n, reward: story.reward, start: story.start,
      relic: story.relic, mystery: true, ending: story.ending,
      clues: story.route.map(([x, z, txt]) => ({ at: () => point(x, z), txt })),
      chest: () => point(...story.door),
      finish: () => {
        if (!isWalking() || opening) return;
        opening = true;
        if (!rooms.has(story.id)) rooms.set(story.id, makeRoom(story, hunt));
        openRoom({ id: 'mystery_' + story.id, name: story.roomName, pos: hunt.chest(), ry: 0, estate: true }, rooms.get(story.id));
        setTimeout(() => { opening = false; }, 800);
      }
    };
    for (const [i, [x, z]] of [...story.route, story.door].entries()) addLandmark(story, i, point(x, z));
    register(hunt);
  }

  function museum() {
    const found = Object.entries(S.mysteryRelics || {});
    panel(`<h2>🏛️ Kabinett der Funde</h2>${found.length ? '<ul>' + found.map(([id, name]) => {
      const description = stories.find(story => story.id === id)?.ending || '';
      return '<li><b>' + name + '</b><p>' + description + '</p></li>';
    }).join('') + '</ul>' : '<p>Hier werden die besonderen Funde deiner Expeditionen ausgestellt.</p>'}<button class="btn" data-close>Weiter</button>`);
  }

  function near(pos) {
    const step = S.hunts?.eiskoenigin;
    if (step < 2 || step === undefined || pos.distanceToSquared(falseTrail) > 2.65 ** 2) return null;
    return { t: 'hspot', label: '⚠️ Frische Wegmarkierung untersuchen', s: { fn: () => {
      panel('<h2>Die falsche Fährte</h2><p class="say">Der Pfeil wurde heute aufgemalt. Am Pfosten klebt ein vierstrahliger Stern. Die Eiskönigin warnte im Brief vor genau dieser Spur. Ihr eigenes Zeichen hat drei Strahlen.</p><button class="btn" data-close>Zurück auf die Spur</button>');
    } } };
  }

  return { museum, near };
}
