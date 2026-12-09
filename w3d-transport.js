import * as THREE from './three.min.js';

export function installTransport(api) {
  const { S, world, villages, harbor, point, lod, add, panel, close, save, toast, cash, room, position, setPlayer, beginMode, endMode, controls, weather, hour, helicopter, journal, inWorld } = api;
  const cars = new Map(), stops = [];
  const timber = new THREE.MeshStandardMaterial({ color: 0x795445, roughness: .8 });
  const steel = new THREE.MeshStandardMaterial({ color: 0x304763, metalness: .42, roughness: .44 });
  const red = new THREE.MeshStandardMaterial({ color: 0xbf4646, roughness: .7 });
  const lamp = new THREE.MeshBasicMaterial({ color: 0xffe19a });
  const water = new THREE.Mesh(new THREE.CircleGeometry(harbor.r, 64), new THREE.MeshStandardMaterial({ color: 0x3d80a2, roughness: .26, metalness: .26, opacity: .92, transparent: true }));
  water.rotation.x = -Math.PI / 2;
  water.position.set(harbor.x, harbor.y, harbor.z);
  world.add(water);
  lod(water, harbor.x, harbor.z, 230);

  const h0 = point(harbor.x + harbor.r + 3, harbor.z);
  const h1 = point(harbor.x - harbor.r - 2, harbor.z);
  const h2 = point(harbor.islandX, harbor.islandZ - 4.6);
  const island = { name: 'Leuchtturmufer', pos: h2 };
  const ports = [
    { name: 'Nordhafen', pos: h0, water: new THREE.Vector3(harbor.x + harbor.r - 4, harbor.y, harbor.z) },
    { name: 'Westufer', pos: h1, water: new THREE.Vector3(harbor.x - harbor.r + 4, harbor.y, harbor.z) },
    { ...island, water: new THREE.Vector3(harbor.islandX, harbor.y, harbor.islandZ - harbor.islandR - 2) }
  ];
  const pad = point(103, -76), guide = point(103, -70);
  const wreck = point(harbor.islandX + 5.1, harbor.islandZ - 1);
  const pickUp = point(92, -64);
  const ward = villages.find(d => d.id === 'gipfelhof');
  const rescuePad = point(ward.x - 11, ward.z - 8);
  const lowWater = () => Math.cos(hour() * Math.PI / 6) > .18;
  const townStop = point(5, 57);
  const pass = new Map();
  const trade = [];
  let ride = null;
  const boatModels = [
    ['rescue','Rettungskutter',14000,14,red],
    ['jet','Eis-Jetboot',39000,20,lamp],
    ['cabin','Kajütboot Nordlicht',54000,16,steel],
    ['yacht','Panoramayacht',120000,18,steel]
  ];
  function boatShop(port) {
    S.harborBoats ||= [];
    const p=panel(`<h2>⚓ Werft am Nordhafen</h2><div class="shop">${boatModels.map(([id,name,cost,speed])=>`<button class="buy" data-vessel="${id}">${name} · ${S.harborBoats.includes(id)?'ablegen':cost.toLocaleString('de-CH')+' 🍬'}<small>Tempo ${speed}</small></button>`).join('')}</div><button class="btn ghost" data-close>Zu</button>`);
    p.addEventListener('click',e=>{
      const row=boatModels.find(([id])=>id===e.target.closest('[data-vessel]')?.dataset.vessel);
      if(!row || ride) return;
      const [id,name,cost,speed,mat]=row;
      if(!S.harborBoats.includes(id)) {
        if(S.candy<cost) return toast('Für dieses Boot fehlen dir Zuckerstangen.');
        S.harborBoats.push(id);cash(-cost);
      }
      let model=cars.get(id);
      if(!model) {
        model=hull(id==='cabin'||id==='yacht');
        add(model,mat,0,.68,0,1.12,.33,1.55);
        if(id==='jet') model.scale.set(.92,.85,1.12);
        if(id==='yacht') model.scale.set(1.22,1.18,1.28);
        cars.set(id,model);world.add(model);
      }
      model.position.copy(port.water);
      start('boat',model,{yaw:Math.atan2(harbor.x-port.water.x,harbor.z-port.water.z),speed:0,maxSpeed:speed,temporaryBoat:true});
    });
  }


  function hull(ferry) {
    const group = new THREE.Group();
    const material = ferry ? steel : timber;
    const sx = ferry ? 2.7 : 1.35, length = ferry ? 5.8 : 3.6;
    add(group, material, 0, .18, -.25, sx, .54, length - .48);
    const bow = new THREE.Mesh(new THREE.ConeGeometry(sx * .7, 1.45, 4), material);
    bow.rotation.x = Math.PI / 2;
    bow.rotation.y = Math.PI / 4;
    bow.scale.x = .88;
    bow.position.set(0, .2, length / 2 - .42);
    group.add(bow);
    add(group, timber, 0, .54, -.26, sx * .78, .11, length * .66);
    if (ferry) {
      add(group, red, 0, .98, -1.45, 2.1, 1, 1.37);
      add(group, lamp, 0, 1.23, -.74, 1.35, .31, .09);
    } else add(group, steel, 0, .63, -1.25, .72, .34, .46);
    return group;
  }

  const aircraft=[['prop','Propellerflugzeug',180000,48],['glider','Segelflieger',75000,34],['cityheli','Stadt-Helikopter',140000,31]];
  function aircraftModel(kind) {
    if(kind==='cityheli')return helicopter(0x30599a);
    const g=new THREE.Group(),glider=kind==='glider';
    const paint=glider?steel:red;
    add(g,paint,0,.45,0,.88,.76,glider?5.3:6.5);
    add(g,lamp,0,.85,1.1,.52,.23,1.15);
    add(g,paint,0,.43,.5,glider?13:10,.15,glider?1.1:1.8);
    add(g,paint,0,.61,-2.45,3.4,.16,1.01);
    add(g,paint,0,1.04,-2.6,.14,1.1,.91);
    if(!glider){
      const prop=add(g,steel,0,.51,3.25,2.1,.11,.08);
      g.userData.prop=prop;
    }
    return g;
  }
  function flightShop(pos) {
    S.cityAircraft ||= [];
    const p=panel(`<h2>✈️ Flugplatz Nordlicht</h2><p>Helikopter: direkt steigen. Flugzeug: erst Fahrt aufnehmen. Segelflieger: startet von der Winde und sinkt ohne Aufwind langsam.</p><div class="shop">${aircraft.map(([id,name,cost])=>`<button class="buy" data-craft="${id}">${name} · ${S.cityAircraft.includes(id)?'starten':cost.toLocaleString('de-CH')+' 🍬'}</button>`).join('')}</div><button class="btn ghost" data-close>Zu</button>`);
    p.addEventListener('click',event=>{
      const a=aircraft.find(a=>a[0]===event.target.closest('[data-craft]')?.dataset.craft);
      if(!a||ride)return;
      const [id,,cost,maxSpeed]=a;
      if(!S.cityAircraft.includes(id)){
        if(S.candy<cost)return toast('Dir fehlen Zuckerstangen.');
        S.cityAircraft.push(id);cash(-cost);
      }
      const model=aircraftModel(id),glider=id==='glider';
      model.position.copy(pos).y+=glider?28:.15;world.add(model);
      start('heli',model,{yaw:0,speed:glider?18:0,maxSpeed,aircraft:id,temporaryFlight:true});
    });
  }
  function cable(from,to) {
    if(ride)return;
    const model=new THREE.Group();
    add(model,red,0,1.2,0,2.3,2.35,3.8);
    for(const x of [-1.17,1.17])add(model,lamp,x,1.6,0,.07,.98,2.65);
    add(model,steel,0,2.83,0,.2,1.05,.2);
    const middle=from.clone().lerp(to,.5);middle.y=Math.max(from.y,to.y)+18;
    const line=new THREE.CatmullRomCurve3([from.clone(),middle,to.clone()]);
    model.position.copy(from);world.add(model);
    start('cable',model,{origin:{pos:from},destination:{pos:to},line,duration:12});
  }
  function wheelRide(hub,finished,rotate) {
    if(ride)return false;
    const model=new THREE.Object3D();
    model.position.copy(hub).y-=7;world.add(model);
    start('wheel',model,{origin:{pos:position().clone()},yaw:0,center:hub.clone(),duration:22,finished,rotate});
    return true;
  }
  function carousel(pos,finished,rotate) {
    if(ride)return false;
    const model=new THREE.Object3D();
    model.position.copy(pos);world.add(model);
    start('carousel',model,{origin:{pos:position().clone()},center:pos.clone(),duration:16,finished,rotate});
    return true;
  }

  function coach(kind) {
    const group = new THREE.Group();
    add(group, kind === 'train' ? darkTrain : red, 0, 1.42, 0, 2.3, 2.08, kind === 'train' ? 6.8 : 5.2);
    add(group, steel, 0, .3, 0, 2.27, .48, 4.9);
    for (const x of [-1.18, 1.18]) for (const z of [-1.5, 0, 1.5]) add(group, lamp, x, 1.67, z, .07, .72, .84);
    for (const x of [-1.1, 1.1]) for (const z of [-1.7, 1.7]) {
      const wheel = new THREE.Mesh(new THREE.CylinderGeometry(.46, .46, .26, 12), steel);
      wheel.rotation.z = Math.PI / 2;
      wheel.position.set(x, .48, z);
      group.add(wheel);
    }
    return group;
  }
  const darkTrain = new THREE.MeshStandardMaterial({ color: 0x57425b, roughness: .54 });

  function build() {
    for (const port of ports) {
      const dir = port.water.clone().sub(port.pos).setY(0).normalize();
      const yaw = Math.atan2(dir.x, dir.z);
      const dock = new THREE.Group();
      for (let i = 1; i <= 5; i++) {
        const q = port.pos.clone().addScaledVector(dir, i * 1.36);
        add(dock, timber, q.x, Math.max(harbor.y + .16, point(q.x, q.z).y), q.z, 2.85, .2, 1.39).rotation.y = yaw;
      }
      add(dock, timber, port.pos.x, port.pos.y + .85, port.pos.z - 1.3, .2, 1.7, .2);
      add(dock, lamp, port.pos.x, port.pos.y + 1.86, port.pos.z - 1.3, .42, .36, .42);
      world.add(dock);
      lod(dock, harbor.x, harbor.z, 210);
    }
    const tower = new THREE.Group();
    tower.position.copy(h2).z += 5;
    add(tower, steel, 0, 4.3, 0, 4.6, 8.6, 4.6);
    add(tower, red, 0, 8.9, 0, 5.2, .52, 5.2);
    add(tower, lamp, 0, 9.6, 0, 2.5, .8, 2.5);
    world.add(tower);
    const debris = hull(false);
    debris.scale.setScalar(1.25);
    debris.rotation.set(.2, .94, .24);
    debris.position.set(wreck.x + 2.6, harbor.y - .34, wreck.z + .6);
    world.add(debris);
    lod(debris, harbor.x, harbor.z, 185);
    for (const [p, color] of [[pickUp, red], [rescuePad, steel]]) {
      const flag = new THREE.Group();
      add(flag, steel, p.x, p.y + 1.2, p.z - 1, .11, 2.4, .11);
      add(flag, color, p.x + .45, p.y + 2.05, p.z - 1, .87, .5, .15);
      world.add(flag);
      lod(flag, p.x, p.z, 110);
    }
    lod(tower, harbor.x, harbor.z, 210);
    const heli = helicopter(0x4589bb);
    heli.position.copy(pad).y += .08;
    heli.rotation.y = -Math.PI / 2;
    world.add(heli);
    cars.set('heli', heli);
    const boat = hull(false);
    boat.position.copy(ports[0].water);
    boat.rotation.y = -Math.PI / 2;
    world.add(boat);
    cars.set('boat', boat);

    for (const d of villages) {
      const forward = new THREE.Vector3(Math.cos(d.a), 0, Math.sin(d.a));
      const side = new THREE.Vector3(-forward.z, 0, forward.x);
      const p = point(d.x - forward.x * (d.R - 9) + side.x * 4, d.z - forward.z * (d.R - 9) + side.z * 4);
      stops.push({ name: d.n, pos: p, id: d.id });
      pass.set(d.id, point(Math.cos(d.a) * 160, Math.sin(d.a) * 160));
      const model = coach('bus');
      model.scale.setScalar(.72);
      model.visible = false;
      world.add(model);
      trade.push({ model, dest: p, id: d.id });
    }
    stops.unshift({ name: 'Wichteldorf', pos: townStop, id: 'home' });
    for (const stop of stops) {
      const stand = new THREE.Group();
      add(stand, steel, stop.pos.x + 1, stop.pos.y + .9, stop.pos.z, .15, 1.8, .15);
      add(stand, red, stop.pos.x + 1, stop.pos.y + 1.93, stop.pos.z, .62, .6, .16);
      world.add(stand);
      lod(stand, stop.pos.x, stop.pos.z, 135);
    }
  }

  function status(message) {
    const h = document.createElement('div');
    h.id = 'lifeTransport';
    h.className = 'card';
    h.style.cssText = 'position:fixed;left:50%;bottom:18px;transform:translateX(-50%);padding:6px 12px;z-index:35;max-width:65vw;text-align:center';
    const text = document.createElement('span');
    text.textContent = message + ' ';
    const action = document.createElement('button');
    action.className = 'btn ghost';
    action.textContent = 'Aussteigen';
    action.onclick = () => leave();
    h.append(text, action);
    document.body.append(h);
    return text;
  }

  function start(kind, model, extra) {
    if (ride) return;
    close();
    model.visible=true;
    ride = { kind, model, elapsed: 0, ...extra };
    ride.display = status(kind === 'wheel' ? '🎡 Riesenrad · Aussichtsrampe' : kind === 'carousel' ? '🎠 Karussell · Du kannst jederzeit aussteigen' : kind==='cable'?'🚡 Bergbahn Silbergrat': kind === 'heli' ? 'WASD / Joystick · Sprung steigt · Senken-Taste oder Q sinkt' : kind === 'boat' ? 'WASD / Joystick · Am Anleger aussteigen' : 'Unterwegs mit ' + (kind === 'bus' ? 'dem Postbus' : kind === 'train' ? 'dem Nachtzug' : 'der Fähre'));
    beginMode(kind);
    setPlayer(model.position, ride.yaw || 0);
  }

  function leave(force = false) {
    if (!ride) return;
    let destination;
    const { kind, model } = ride;
    if(kind==='carousel'||kind==='wheel'){
      destination=ride.origin.pos;world.remove(model);ride.finished?.();
    } else if (kind === 'heli') {
      const ground = point(model.position.x, model.position.z);
      if (!force && model.position.y > ground.y + 2) return toast('🚁 Zum Aussteigen zuerst landen.');
      destination = point(ground.x + Math.cos(ride.yaw) * 3, ground.z - Math.sin(ride.yaw) * 3);
      if (!force && !ride.temporaryFlight) flightLanding(destination);
      if (ride.temporaryFlight) world.remove(model);
    } else if (kind === 'boat') {
      const nearest = ports.find(port => port.water.distanceToSquared(model.position) < 7.5 ** 2);
      if (!force && !nearest) return toast('🚤 Fahr näher zu einem Anleger.');
      destination = (nearest || ports[0]).pos;
      model.position.copy((nearest || ports[0]).water);
      if(ride.temporaryBoat) model.visible=false;
    } else {
      destination = ride.elapsed >= ride.duration * .85 ? ride.destination.pos : ride.origin.pos;
      world.remove(model);
    }
    const yaw = ride.yaw || 0;
    ride = null;
    document.querySelector('#lifeTransport')?.remove();
    endMode(destination, yaw);
  }

  function route(origin, destination, kind, free = false) {
    const storm = ['sturm','gewitter'].includes(weather().kind);
    const bridgeOpen = S.council?.projects?.bridge?.complete && (origin.id === 'sonnental' || destination.id === 'sonnental');
    const price = free ? 0 : kind === 'bus' && bridgeOpen ? 3 : kind === 'train' ? 18 : kind === 'ferry' ? 9 : 5;
    if (S.candy < price) return toast('Für die Fahrt fehlen dir Zuckerstangen.');
    if (price) cash(-price);
    const model = kind === 'ferry' ? hull(true) : coach(kind);
    const stops = kind === 'ferry' ? [origin.water, destination.water] : [
      origin.pos, ...(pass.has(origin.id) ? [pass.get(origin.id)] : []),
      ...(storm ? [point(-24, 120)] : [point(0, 122)]),
      ...(pass.has(destination.id) ? [pass.get(destination.id)] : []), destination.pos
    ];
    if (bridgeOpen && !storm && kind === 'bus') {
      const d = villages.find(v => v.id === 'sonnental'), a = d.a, r = d.r - 78;
      const bridge = point(Math.cos(a) * r + Math.sin(a) * 6.5, Math.sin(a) * r - Math.cos(a) * 6.5);
      stops.splice(origin.id === 'sonnental' ? 1 : stops.length - 1, 0, bridge);
    }
    const line = new THREE.CatmullRomCurve3(stops.map(p => p.clone()), false, 'centripetal');
    model.position.copy(stops[0]);
    world.add(model);
    journal((storm && kind !== 'ferry' ? 'Umleitung im Sturm · ' : '') + origin.name + ' → ' + destination.name, 'alltag');
    start(kind, model, { origin, destination, line, duration: kind === 'ferry' ? 12 : kind === 'train' ? 21 : storm ? 18 : bridgeOpen ? 10 : 14 });
  }

  function busPanel(stop) {
    const night = hour() > 21 || hour() < 5;
    const kind = night ? 'train' : 'bus';
    const options = stops.filter(d => d !== stop);
    const label = night ? '🚆 Nachtzug · 18 🍬' : '🚌 Postbus · 3–5 🍬';
    const p = panel(`<h2>${label}</h2><p>Ab ${stop.name}. ${['sturm','gewitter'].includes(weather().kind) ? 'Heute wird über den Südpass umgeleitet.' : 'Wähle dein Ziel.'}</p><div class="shop">${options.map((d, i) => `<button class="buy" data-route="${i}">${d.name}</button>`).join('')}</div><button class="btn ghost" data-close>Bleiben</button>`);
    p.addEventListener('click', e => {
      const b = e.target.closest('[data-route]');
      if (b && !ride) route(stop, options[+b.dataset.route], kind);
    });
  }

  function portPanel(port) {
    const options = ports.filter(d => d !== port);
    const boat = cars.get('boat');
    const there = boat.position.distanceToSquared(port.water) < 9 ** 2;
    const p = panel(`<h2>⚓ ${port.name}</h2><p>Die Fähre verbindet die drei Anleger. Das Motorboot kannst du selbst steuern.</p><div class="shop">${there ? '<button class="buy" data-board-boat>Motorboot übernehmen</button>' : ''}${options.map((d, i) => `<button class="buy" data-ferry="${i}">Fähre nach ${d.name} · 9 🍬</button>`).join('')}${port.name === island.name ? '<button class="buy" data-light>Leuchtturm untersuchen</button><button class="buy" data-wreck>Altes Wrack · ' + (lowWater() ? 'Niedrigwasser' : 'Hochwasser') + '</button>' : ''}</div><button class="btn ghost" data-close>Bleiben</button>`);
    const shop=document.createElement('button');
    shop.className='buy';shop.textContent='⚓ Bootswerft: vier Modelle';
    shop.onclick=()=>boatShop(port);
    p.querySelector('.shop').append(shop);
    p.querySelector('[data-board-boat]')?.addEventListener('click', () => start('boat', boat, { yaw: boat.rotation.y, speed: 0 }));
    p.querySelector('[data-wreck]')?.addEventListener('click', wreckPanel);
    p.querySelector('[data-light]')?.addEventListener('click', () => {
      close();
      room({ id: 'life_lighthouse', layout: 'hx765', name: 'Leuchtturm am Nordhafen', pos: port.pos, ry: 0, estate: true }, {
        spots: [{ pos: new THREE.Vector3(0, 0, .1), label: '📜 Das Logbuch lesen', fn: () => {
          if (!S.lighthouseLog) { S.lighthouseLog = true; journal('Logbuch im Leuchtturm entdeckt.', 'geschichte'); cash(380); }
          panel('<h2>📜 Logbuch des Leuchtturms</h2><p>«Wenn der Wind dreht, tauchen die alten roten Bojen wieder auf. Sie markieren den Weg zurück zum Nordhafen.»</p><button class="btn" data-close>Weiter</button>');
        } }]
      });
    });
    p.addEventListener('click', e => {
      const b = e.target.closest('[data-ferry]');
      if (b && !ride) route(port, options[+b.dataset.ferry], 'ferry');
    });
  }

  function wreckPanel() {
    const kit = S.lifeDive;
    const p = panel(`<h2>⚓ Das Wrack der roten Boje</h2><p class="say">Der alte Fährmann erzählt, dass ein Paketsack beim letzten Sturm in der Kajüte blieb. ${lowWater() ? 'Die Luke liegt frei.' : 'Das Wasser bedeckt die Luke.'}</p><div class="shop">${!kit ? '<button class="buy" data-dive-kit>Taucherausrüstung holen · 340 🍬</button>' : ''}<button class="buy" data-wreck-go ${!lowWater() && !kit ? 'disabled' : ''}>Ins Wrack hinabsteigen</button></div><button class="btn ghost" data-close>Später</button>`);
    p.querySelector('[data-dive-kit]')?.addEventListener('click', () => {
      if (S.candy < 340) return toast('Dir fehlen Zuckerstangen.');
      S.lifeDive = true;
      cash(-340);
      wreckPanel();
    });
    p.querySelector('[data-wreck-go]').onclick = () => {
      if (!lowWater() && !S.lifeDive) return;
      close();
      room({ id: 'life_wreck', layout: 'hx766', name: 'Kajüte unter der roten Boje', pos: wreck, ry: 0, estate: true }, {
        spots: [
          { pos: new THREE.Vector3(-2, 0, 3.2), label: '🧭 Den Kompass am Boden lesen', fn: () => {
            S.wreckClue = true; save();
            panel('<h2>🧭 Der nasse Fährplan</h2><p class="say">«Wir verliessen den Westanleger und nahmen Kurs auf die rote Boje im Norden. Die Seekiste öffnet sich mit der Richtung zur Boje.»</p><button class="btn" data-close>Weiter</button>');
          } },
          { pos: new THREE.Vector3(2.1, 0, .3), label: '🧰 Seekiste öffnen', fn: () => {
            if (S.wreckFound) return toast('Das Paket wurde bereits abgeholt.');
            if (!S.wreckClue) return toast('Suche erst nach dem nassen Fährplan.');
            const box = panel('<h2>🧰 Seekiste</h2><p>Wohin zeigte der Kompass auf der letzten Fahrt?</p><div class="shop"><button class="buy" data-answer="north">Norden</button><button class="buy" data-answer="east">Osten</button><button class="buy" data-answer="west">Westen</button></div><button class="btn ghost" data-close>Zurück</button>');
            box.addEventListener('click', e => {
              const answer = e.target.closest('[data-answer]')?.dataset.answer;
              if (!answer || S.wreckFound) return;
              if (answer !== 'north') return toast('Das Schloss klemmt. Schau nochmals auf den Fährplan.');
              S.wreckFound = true;
              journal('Den vermissten Paketsack aus dem Wrack geborgen.', 'geschichte');
              cash(4200);
              panel('<h2>📦 Das Paket ist wieder da!</h2><p>Der Fährmann hat einen Finderlohn von 4’200 Zuckerstangen hinterlegt.</p><button class="btn" data-close>Weiter</button>');
            });
          } }
        ]
      });
    };
  }

  function flightJob() {
    if (S.flightDelivery) return toast('🚁 Die Lieferung ist unterwegs. Nimm die Kiste am westlichen Signalpfosten auf.');
    if (S.flightPaid === api.today()) return toast('Die Bergwacht ist heute versorgt.');
    const p = panel('<h2>🚁 Versorgung für die Bergwacht</h2><p>Flieg zuerst zum roten Signalpfosten und lande. Lade dort die Materialkiste ein und bring sie zum blauen Pfosten in Gipfelhof.</p><button class="btn" data-flight>Einsatz annehmen</button><button class="btn ghost" data-close>Später</button>');
    p.querySelector('[data-flight]').onclick = () => {
      S.flightDelivery = 1; save(); close(); toast('🚁 Die rote Flagge markiert die Abholung.');
    };
  }

  function flightLanding(destination) {
    if (!S.flightDelivery) return;
    if (S.flightDelivery === 1 && destination.distanceToSquared(pickUp) < 12 ** 2) {
      S.flightDelivery = 2;
      journal('Materialkiste in den Helikopter verladen.', 'arbeit');
      toast('📦 Kiste an Bord. Flieg zum blauen Signalpfosten in Gipfelhof.');
    } else if (S.flightDelivery === 2 && destination.distanceToSquared(rescuePad) < 16 ** 2) {
      S.flightDelivery = 0;
      S.flightPaid = api.today();
      journal('Bergwacht per Helikopter versorgt.', 'arbeit');
      cash(950);
      toast('⛑️ Versorgung angekommen · +950 🍬');
    }
  }

  function tick(dt, clock) {
    water.position.y = harbor.y + Math.cos(hour() * Math.PI / 6) * -.12;
    if (ride) {
      const f = ride, model = f.model;
      f.elapsed += dt;
      if(f.kind==='carousel'){
        const a=f.elapsed*.8;
        f.rotate?.(a);
        model.position.copy(f.center).add(new THREE.Vector3(Math.cos(a)*3.7,.98,-Math.sin(a)*3.7));
        f.yaw=a+Math.PI/2;
        if(f.elapsed>=f.duration){leave(true);return;}
      } else if(f.kind==='wheel'){
        const angle=f.elapsed/f.duration*Math.PI*2;
        f.rotate?.(angle);
        model.position.copy(f.center).add(new THREE.Vector3(Math.sin(angle)*7.1,-Math.cos(angle)*7.1+.4,0));
        if(f.elapsed>=f.duration){leave(true);return;}
      } else if (f.line) {
        const t = Math.min(1, f.elapsed / f.duration);
        const pos = f.line.getPointAt(t);
        const direction = f.line.getTangentAt(t);
        f.yaw = Math.atan2(direction.x, direction.z);
        model.position.set(pos.x, f.kind === 'ferry' ? harbor.y : f.kind==='cable'?pos.y:point(pos.x, pos.z).y + .1, pos.z);
        if (t >= 1) { leave(true); return; }
      } else {
        const input = controls();
        f.yaw -= input.x * dt * (f.kind === 'heli' ? 1.25 : 1.65);
        const target = input.y * (f.kind === 'heli' ? (f.maxSpeed || 23) : f.maxSpeed || 12);
        f.speed += (target - f.speed) * Math.min(1, dt * 2);
        const x = model.position.x + Math.sin(f.yaw) * f.speed * dt;
        const z = model.position.z + Math.cos(f.yaw) * f.speed * dt;
        if (f.kind === 'boat') {
          if (Math.hypot(x - harbor.x, z - harbor.z) <= harbor.r - 2.3 && Math.hypot(x - harbor.islandX, z - harbor.islandZ) > harbor.islandR - 1) model.position.set(x, harbor.y, z);
          else f.speed = 0;
        } else {
          const inBounds=Math.hypot(x,z)<(api.radius || 600)-20;
          const tx = inBounds ? x : model.position.x;
          const tz = inBounds ? z : model.position.z;
          const ground = point(tx, tz).y;
          const fixed=f.aircraft==='prop'||f.aircraft==='glider';
          const lift=f.aircraft==='glider'?6:14;
          const height=input.down?-11*dt:input.up&&(!fixed||f.speed>13)?lift*dt:fixed?-2.6*dt:0;
          model.position.set(tx, THREE.MathUtils.clamp(model.position.y + height, ground + .13, Math.max(ground + .13, 235)), tz);
          if(model.userData.rot)model.userData.rot.rotation.y+=dt*29;
          if(model.userData.tr)model.userData.tr.rotation.x+=dt*29;
          if(model.userData.prop)model.userData.prop.rotation.z+=dt*35;
        }
      }
      model.rotation.y = f.kind === 'heli' && model.userData.rot ? f.yaw - Math.PI / 2 : f.yaw;
      setPlayer(model.position, f.yaw);
      return;
    }
    for (const [i, car] of trade.entries()) {
      const visible = inWorld() && ['sturm','gewitter'].every(type => weather().kind !== type) && hour() > 6 && hour() < 19;
      const p = ((clock / 50 + i * .18) % 1);
      const x = car.dest.x * p, z = car.dest.z * p;
      car.model.visible = visible && position().distanceToSquared(new THREE.Vector3(x, position().y, z)) < 160 ** 2;
      if (car.model.visible) {
        car.model.position.copy(point(x, z));
        car.model.rotation.y = Math.atan2(car.dest.x, car.dest.z);
      }
    }
  }

  function near(pos) {
    if (pos.distanceToSquared(wreck) < 2.8 ** 2) return { t: 'hspot', label: '⚓ Wrack der roten Boje', s: { fn: wreckPanel } };
    for (const port of ports) if (pos.distanceToSquared(port.pos) < 3.4 ** 2) return { t: 'hspot', label: '⚓ ' + port.name, s: { fn: () => portPanel(port) } };
    for (const stop of stops) if (pos.distanceToSquared(stop.pos) < 2.8 ** 2) return { t: 'hspot', label: '🚌 Haltestelle ' + stop.name, s: { fn: () => busPanel(stop) } };
    const heli = cars.get('heli');
    if (heli && pos.distanceToSquared(heli.position) < 3.6 ** 2) return { t: 'hspot', label: '🚁 Hubschrauber übernehmen', s: { fn: () => start('heli', heli, { yaw: heli.rotation.y + Math.PI / 2, speed: 0 }) } };
    if (pos.distanceToSquared(guide) < 2.4 ** 2) return { t: 'hspot', label: '🚁 Flugplatz und Bedienung', s: { fn: flightJob } };
    return null;
  }

  return { build, near, tick, leave, flightShop, carousel, cable, wheelRide, ride: () => ride,
    target: () => S.flightDelivery === 1 ? { txt: '🚁 Kiste am roten Signalpfosten', pos: pickUp } : S.flightDelivery === 2 ? { txt: '🚁 Bergwacht Gipfelhof', pos: rescuePad } : null,
    map: () => [[h0, '⚓ Nordhafen'], [island.pos, 'Leuchtturm'], [pad, '🚁 Flugplatz']] };
}
