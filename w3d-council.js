import * as THREE from './three.min.js';

const projects = [
  {id:'adventurePark',n:'Nordlicht-Freizeitpark',cost:240000000,sec:60,type:'attraction',village:'sonnental',side:2.1,benefit:'Karussell, Riesenrad, Parkfest und Feuerwerk.'},
  {id:'icePalace',n:'Eis-Erlebniswelt',cost:175000000,sec:60,type:'attraction',village:'eisfels',side:2.1,benefit:'Eisparcours mit Erinnerungsmedaille.'},
  {id:'skyFestival',n:'Gipfel-Festivalarena',cost:110000000,sec:60,type:'attraction',village:'gipfelhof',side:2.1,benefit:'Richte ein Gipfelfest für die Winterdörfer aus.'},
  {id:'tradeHall',n:'Marktviertel am Laternenplatz',cost:85000000,sec:60,type:'houses',village:'lichterhof',side:2.1,benefit:'Drei neue Marktgebäude und ein Food-Court.'},
  { id: 'shelter', n: 'Notunterkunft Eisfels', cost: 4300, sec: 30, type: 'house', village: 'eisfels', side: 1.6, benefit: 'Wärme und Ausrüstung für Reisende bei Sturm.' },
  { id: 'sport', n: 'Sportplatz Gipfelhof', cost: 5700, sec: 36, type: 'park', village: 'gipfelhof', side: 1.6, benefit: 'Trainingsplatz für die Wintertrupps.' },
  { id: 'panorama', n: 'Panoramastation Sonnental', cost: 6100, sec: 40, type: 'station', village: 'sonnental', side: 1.6, benefit: 'Weitere Verbindung zurück zum Rathaus.' },
  { id: 'bridge', n: 'Brücke nach Sonnental', cost: 8800, sec: 50, type: 'bridge', village: 'sonnental', side: 0, benefit: 'Öffnet einen Schnellweg zwischen Sonnental und dem Rathaus.' },
  { id: 'homes', n: 'Wohnsiedlung Tannenbach', cost: 7200, sec: 40, type: 'houses', village: 'tannenbach', side: 1, benefit: 'Weitere Bewohner erhöhen die täglichen Einnahmen.' },
  { id: 'school', n: 'Dorfschule Eisfels', cost: 5900, sec: 35, type: 'house', village: 'eisfels', side: -1, benefit: 'Verbessert die Zustimmung deiner Bewohner.' },
  { id: 'market', n: 'Markthalle Lichterhof', cost: 6400, sec: 35, type: 'market', village: 'lichterhof', side: 1, benefit: 'Handelsstand und zusätzliche Gemeindeeinnahmen.' },
  { id: 'park', n: 'Winterpark Sonnental', cost: 3900, sec: 20, type: 'park', village: 'sonnental', side: 1, benefit: 'Ein Treffpunkt mit Bänken und Lichtern.' },
  { id: 'depot', n: 'Schneepflug-Depot Gipfelhof', cost: 4700, sec: 30, type: 'house', village: 'gipfelhof', side: 1, benefit: 'Stärkt deine Schneeballtrupps durch bessere Ausrüstung.' },
  { id: 'station', n: 'Postbus-Haltestelle Eisfels', cost: 5400, sec: 35, type: 'station', village: 'eisfels', side: 1, benefit: 'Verbindet Eisfels mit dem Rathaus.' },
  { id: 'clinic', n: 'Tierstation Gipfelhof', cost: 4600, sec: 25, type: 'house', village: 'gipfelhof', side: -1, benefit: 'Füllt am Empfang den Futternapf deines Haustiers auf.' },
  { id: 'library', n: 'Archiv und Museum Sonnental', cost: 5700, sec: 32, type: 'house', village: 'sonnental', side: -1, benefit: 'Öffnet eine Ausstellung mit deinen Schätzen.' }
];

const taxes = [
  { id: 'none', title: '0 % · keine Abgabe', income: 750, approval: 4 },
  { id: 'normal', title: '5 % · normal', income: 2850, approval: 0 },
  { id: 'high', title: '10 % · hoch', income: 4900, approval: -7 }
];

const contests = [
  { id: 'tannenbach', defense: 2, banner: 'Tannenbanner', tactic: 'flank' },
  { id: 'eisfels', defense: 4, banner: 'Eiswappen', tactic: 'fort' },
  { id: 'lichterhof', defense: 3, banner: 'Laternenflagge', tactic: 'rush' },
  { id: 'gipfelhof', defense: 5, banner: 'Gipfelstandarte', tactic: 'flank' },
  { id: 'sonnental', defense: 6, banner: 'Sonnenwappen', tactic: 'fort' }
];

const tactics = {
  rush: ['Schneller Vorstoss', 'Gegen langsame Trupps wirksam'],
  flank: ['Umweg durchs Gelände', 'Gut gegen gerade Angriffslinien'],
  fort: ['Schneeforts bauen', 'Gut bei engen Pässen']
};

const initial = () => ({ funds: 16000, approval: 65, tax: 'normal', projects: {}, troops: 0, banners: {}, election: {}, salaryDay: null });
const clamp = value => Math.max(0, Math.min(100, value));
const money = amount => amount.toLocaleString('de-CH') + ' 🍬';

export function installCouncil(api) {
  const { saveState: S, today, save, panel, close, toast, sound, xp, world, villages, point, addBox, sign, models, addCollider, lod, moveTo, isWalking, museum } = api;
  const sites = new Map();
  const banners = new Set();
  const marching = [], construction = new Map();
  const wood = new THREE.MeshStandardMaterial({ color: 0x755244, roughness: .88 });
  const light = new THREE.MeshBasicMaterial({ color: 0xffd995 });
  const brick = new THREE.MeshStandardMaterial({ color: 0x695a68, roughness: .83 });
  const snow = new THREE.MeshStandardMaterial({ color: 0xf0f5ff });
  const blue = new THREE.MeshStandardMaterial({ color: 0x4476a3 });
  let next = 0;

  function state() {
    if (!S.council) S.council = initial();
    if (S.mayorDown && !S.council.expansionGrant) {
      S.council.expansionGrant = true;
      S.council.funds += 1_000_000_000;
      save();
    }
    if (S.mayorDown && !S.council.metroGrant) {
      S.council.metroGrant=true;
      S.council.funds+=99_000_000_000;
      save();
    }
    return S.council;
  }

  function completed(id) { return Boolean(S.council?.projects[id]?.complete); }
  function settings() { return taxes.find(tax => tax.id === state().tax) || taxes[1]; }
  const upkeep=()=>[['school',350],['clinic',450],['adventurePark',3000],['station',170]].reduce((sum,[id,cost])=>sum+(completed(id)?cost:0),0);
  function commerce(){
    const homes=completed('homes')?4:0, market=completed('market')?3:0;
    const businesses=market+(homes&&settings().id==='none'?3:homes&&settings().id==='normal'?2:0);
    return {homes,businesses};
  }
  function income() {
    const {homes,businesses}=commerce();
    return settings().income+homes*155+businesses*425+Object.keys(state().banners).length*150-upkeep();
  }
  function village(id) { return villages.find(d => d.id === id); }
  function location(project) {
    const d = village(project.village);
    const angle = d.a + (project.type === 'bridge' ? Math.PI : project.side * 1.11);
    const radius = project.type === 'bridge' ? 78 : 64;
    const pos = point(d.x + Math.cos(angle) * radius, d.z + Math.sin(angle) * radius);
    const front = Math.atan2(d.x - pos.x, d.z - pos.z);
    return { pos, front };
  }

  function finishProject(project) {
    if (sites.has(project.id)) return;
    const { pos, front } = location(project);
    const group = new THREE.Group();
    const add = (mat, x, y, z, w, h, d) => addBox(group, mat, x, y, z, w, h, d);
    if (project.type === 'attraction') {
      const center=point(pos.x,pos.z);
      const stage=new THREE.Mesh(new THREE.CylinderGeometry(5.9,6.2,.35,36),blue);
      stage.position.copy(center).y+=.15;group.add(stage);
      const carousel=new THREE.Group();
      carousel.position.copy(center);group.add(carousel);
      const roof=new THREE.Mesh(new THREE.ConeGeometry(5,2.4,12),project.id==='icePalace'?blue:brick);
      roof.position.y=4.1;carousel.add(roof);
      for(let i=0;i<8;i++) {
        const a=i*Math.PI/4, x=Math.cos(a)*3.7,z=Math.sin(a)*3.7;
        addBox(carousel,wood,x,1.6,z,.14,3.1,.14);
        addBox(carousel,i%2?light:blue,x,.72,z,.9,.52,1.25);
        const post=point(pos.x+x*2.2,pos.z+z*2.2);
        add(brick,post.x,post.y+.9,post.z,.23,1.8,.23);
        add(light,post.x,post.y+1.9,post.z,.45,.33,.45);
      }
      group.userData.carousel=carousel;
      if(project.id==='adventurePark'){
        const base=point(pos.x+19,pos.z-1), hub=base.clone().add(new THREE.Vector3(0,8.5,0));
        const wheel=new THREE.Group();wheel.position.copy(hub);group.add(wheel);
        const rim=new THREE.Mesh(new THREE.TorusGeometry(7.1,.18,8,48),blue);wheel.add(rim);
        for(let i=0;i<8;i++){
          const a=i*Math.PI/4;
          addBox(wheel,brick,Math.sin(a)*3.48,Math.cos(a)*3.48,0,.14,6.96,.14).rotation.z=-a;
          addBox(wheel,light,Math.sin(a)*7.1,Math.cos(a)*7.1,0,.75,.45,.62);
        }
        for(const side of [-1,1]){
          const support=add(brick,base.x+side*2.5,base.y+4,base.z-.4,.32,8.8,.44);
          support.rotation.z=side*.45;
        }
        group.userData.wheel={wheel,hub};
      }
    } else if (project.type === 'bridge') {
      const forward = new THREE.Vector3(Math.sin(front), 0, Math.cos(front));
      const right = new THREE.Vector3(Math.cos(front), 0, -Math.sin(front));
      for (let i = -8; i <= 8; i++) {
        const tile = pos.clone().addScaledVector(forward, i * 1.5).addScaledVector(right, 6.5);
        tile.y = point(tile.x, tile.z).y;
        add(wood, tile.x, tile.y + .08, tile.z, 5.3, .22, 1.52).rotation.y = front;
        if (i % 2) continue;
        for (const side of [-1, 1]) {
          const edge = tile.clone().addScaledVector(right, side * 2.55);
          add(brick, edge.x, edge.y + .58, edge.z, .22, 1.1, .22);
          add(wood, edge.x, edge.y + 1.04, edge.z, .16, .13, 3.02).rotation.y = front;
        }
      }
    } else if (project.type === 'park') {
      const radius = 6;
      const ring = new THREE.Mesh(new THREE.CircleGeometry(radius, 28), snow);
      ring.rotation.x = -Math.PI / 2;
      ring.position.copy(pos).y += .08;
      group.add(ring);
      for (const x of [-4, 4]) {
        add(wood, pos.x + x, pos.y + .6, pos.z, .6, .18, 2.6);
        add(brick, pos.x + x, pos.y + 1.1, pos.z - 3.5, .18, 2.2, .18);
        add(light, pos.x + x, pos.y + 2.35, pos.z - 3.5, .48, .42, .45);
      }
    } else if (project.type === 'station') {
      add(brick, pos.x, pos.y + .75, pos.z - 1.65, 4.4, 1.5, .27);
      add(wood, pos.x, pos.y + 2.25, pos.z - .75, 4.6, .37, 2.8);
      add(wood, pos.x, pos.y + .57, pos.z - 1.4, 3, .22, .65);
    } else {
      const count = project.type === 'houses' ? 3 : 1;
      for (let i = 0; i < count; i++) {
        const center = point(pos.x + (i - (count - 1) / 2) * 9.5, pos.z);
        const house = models.makeBuilding({ w: 7, d: 5.8, h: 3.4, wall: i % 2 ? 'woodBlue' : 'woodCream', roof: 'roofRed', floors: 2, seed: i + 661 });
        house.rotation.y = front;
        house.position.copy(center);
        group.add(house);
        addCollider({ x: center.x, z: center.z, hw: 3.65, hd: 3.04, ry: front, top: center.y + 7 });
      }
    }
    const onRoad = project.type === 'bridge' ? new THREE.Vector3(Math.sin(front + Math.PI / 2) * 7, 0, Math.cos(front + Math.PI / 2) * 7) : new THREE.Vector3();
    const x = pos.x + Math.sin(front) * 6.1 + onRoad.x, z = pos.z + Math.cos(front) * 6.1 + onRoad.z;
    const marker = point(x, z);
    const board = new THREE.Mesh(new THREE.PlaneGeometry(4.4, .95), new THREE.MeshBasicMaterial({ map: sign(project.n), side: THREE.DoubleSide }));
    board.position.copy(marker).y += 1.5;
    board.rotation.y = front;
    group.add(board);
    world.add(group);
    lod(group, pos.x, pos.z, 200);
    sites.set(project.id, { project, marker, group });
  }

  function showBanner(contest) {
    if (banners.has(contest.id)) return;
    const d = village(contest.id), pos = point(d.x + Math.cos(d.a) * 14, d.z + Math.sin(d.a) * 14);
    const group = new THREE.Group();
    addBox(group, wood, pos.x, pos.y + 1.85, pos.z, .16, 3.7, .16);
    addBox(group, blue, pos.x + .57, pos.y + 3.1, pos.z, 1.1, .74, .18);
    world.add(group);
    banners.add(contest.id);
  }

  function worksite(project, order, time) {
    const elapsed = (time - (order.startedAt || order.readyAt - project.sec * 1000)) / (project.sec * 1000);
    const phase = elapsed < .26 ? 'Planung' : elapsed < .56 ? 'Materiallieferung' : 'Bauarbeiten';
    const current = construction.get(project.id);
    if (current?.phase === phase) return;
    if (current) world.remove(current.model);
    const { pos } = location(project);
    const model = new THREE.Group();
    const placard = new THREE.Mesh(new THREE.PlaneGeometry(3.8, .85), new THREE.MeshBasicMaterial({ map: sign(phase), side: THREE.DoubleSide }));
    placard.position.copy(pos).y += 2.15;
    model.add(placard);
    for (let i = 0; i < 3; i++) addBox(model, wood, pos.x + i * 1.15 - 1, pos.y + .42, pos.z + 1.2, .85, .84, .92);
    if (phase === 'Bauarbeiten') {
      const worker = models.makeWichtel({ coat: 'coatRed', hat: 0xe1a940 });
      worker.position.copy(pos).x -= 2.3;
      model.add(worker);
    }
    world.add(model);
    construction.set(project.id, { model, phase });
  }

  function resolveContest(civic) {
    const raid = civic.raid;
    const d = contests.find(c => c.id === raid.id);
    const power = raid.troops + (raid.training || 0) + (raid.kit || 0) + (raid.tactic === d.tactic ? 2 : 0) + (completed('depot') ? 1 : 0);
    const victory = power >= d.defense + 1;
    const first = victory && !civic.banners[d.id];
    civic.raid = null;
    civic.lastContest = { id: d.id, victory, strength: power, defense: d.defense + 1 };
    if (first) {
      civic.banners[d.id] = true;
      civic.funds += 1650 + d.defense * 140;
      civic.approval = clamp(civic.approval + 4);
      showBanner(d);
      xp(60);
    } else if (!victory) {
      civic.approval = clamp(civic.approval - 2);
    }
    for (const model of marching.splice(0)) world.remove(model);
    save();
    toast(victory ? '🏳️ Dein Schneeballtrupp gewinnt in ' + village(d.id).n + '!' : '❄️ Der Trupp kehrt ohne Banner zurück. Wähle mehr Wichtel oder eine andere Taktik.', 5000);
  }

  function tick(now, started) {
    if (!S.mayorDown || !started || now < next) return;
    next = now + 800;
    const civic = state();
    const day = today();
    let change = false;
    if (civic.salaryDay !== day) {
      civic.salaryDay = day;
      civic.funds = Math.max(0,civic.funds+income());
      civic.approval = clamp(civic.approval + settings().approval + (completed('school') ? 2 : 0));
      change = true;
    }
    const time = Date.now();
    for (const project of projects) {
      const order = civic.projects[project.id];
      if (!order) continue;
      if (!order.complete && order.readyAt <= time) {
        order.complete = true;
        civic.approval = clamp(civic.approval + 3);
        change = true;
        toast('🏗️ Fertig gebaut: ' + project.n, 3600);
      }
      if (order.complete) {
        const previous = construction.get(project.id);
        if (previous) { world.remove(previous.model); construction.delete(project.id); }
        finishProject(project);
      } else worksite(project, order, time);
    }
    for (const contest of contests) if (civic.banners[contest.id]) showBanner(contest);
    if (civic.raid?.readyAt <= time) resolveContest(civic);
    else if (civic.raid) {
      const d = village(civic.raid.id), goal = point(d.x, d.z);
      const townhall = api.townhall();
      const progress = Math.min(1, Math.max(0, (time - civic.raid.startedAt) / (civic.raid.readyAt - civic.raid.startedAt)));
      while (marching.length < civic.raid.troops) {
        const model = models.makeWichtel({ coat: 'coatBlue', hat: 0x365b9c });
        world.add(model);
        marching.push(model);
      }
      for (const [i, model] of marching.entries()) {
        model.position.copy(townhall).lerp(goal, progress);
        model.position.x += (i % 2) * 1.2;
        model.position.z += Math.floor(i / 2) * 1.4;
        model.position.y = point(model.position.x, model.position.z).y;
        model.rotation.y = Math.atan2(goal.x - townhall.x, goal.z - townhall.z);
      }
    }
    if (change) save();
  }

  function financePanel() {
    const civic = state();
    const p = panel(`<h2>🏛️ Gemeindekasse</h2><p class="say"><b>${money(civic.funds)}</b> in der Gemeindekasse · Zustimmung ${civic.approval} % · ${money(income())} netto pro Kalendertag</p><p>Unterhalt: ${money(upkeep())} täglich · ${commerce().homes} neue Haushalte · ${commerce().businesses} neue Betriebe</p><p>Du kannst den Satz jederzeit ändern. Er wirkt bei der nächsten täglichen Abrechnung und beeinflusst die Zustimmung.</p><div class="shop">${taxes.map(tax => `<button class="buy ${tax.id === civic.tax ? 'on' : ''}" data-tax="${tax.id}">${tax.title}<small>${money(tax.income)} Grundeinnahmen · Zustimmung ${tax.approval > 0 ? '+' : ''}${tax.approval}</small></button>`).join('')}</div><button class="btn ghost" data-back>Zum Rathaus</button>`);
    p.querySelector('[data-back]').onclick = overview;
    p.addEventListener('click', event => {
      const id = event.target.closest('[data-tax]')?.dataset.tax;
      if (!id || id === civic.tax) return;
      civic.tax = id;
      save();
      sound('click');
      financePanel();
    });
  }

  const park=projects.find(project=>project.id==='adventurePark');
  function parkInfo() {
    const order=S.council?.projects?.[park.id];
    return {name:park.n, cost:park.cost, seconds:order?Math.max(0,Math.ceil((order.readyAt-Date.now())/1000)):null,
      ready:!!order&&(order.complete||order.readyAt<=Date.now()),pos:sites.get(park.id)?.marker||location(park).pos};
  }
  function orderProject(project) {
    if(!S.mayorDown)return false;
    const civic=state();
    if(civic.projects[project.id])return false;
    if(civic.funds<project.cost){toast('Die Gemeindekasse reicht dafür noch nicht.');return false;}
    const startedAt=Date.now();
    civic.funds-=project.cost;
    civic.projects[project.id]={startedAt,readyAt:startedAt+project.sec*1000};
    save();sound('bell');
    return true;
  }
  function visitPark() {
    if(!parkInfo().ready)return;
    finishProject(park);
    const site=sites.get(park.id);
    api.directTravel(site.marker,()=>useSite(site));
  }
  function projectsPanel() {
    const civic = state();
    const p = panel(`<h2>🏗️ Öffentliche Bauten</h2><p>Gemeindekasse · ${money(civic.funds)}</p><div class="shop">${projects.map(project => {
      const order = civic.projects[project.id];
      const status = order?.complete ? 'fertig' : order ? 'noch ' + Math.max(0, Math.ceil((order.readyAt - Date.now()) / 1000)) + ' s im Bau' : money(project.cost);
      return `<button class="buy" data-project="${project.id}" ${order ? 'disabled' : ''}>${project.n} · ${status}<small>${project.benefit}</small></button>`;
    }).join('')}</div><button class="btn ghost" data-back>Zum Rathaus</button>`, 'wide');
    p.querySelector('[data-back]').onclick = overview;
    p.addEventListener('click', event => {
      const button = event.target.closest('[data-project]');
      if (!button || button.disabled) return;
      const project = projects.find(item => item.id === button.dataset.project);
      const confirmation = panel(`<h2>${project.n} bauen?</h2><p>${money(project.cost)} aus der Gemeindekasse · ${project.sec} Sekunden Bauzeit</p><button class="btn" data-build>Auftrag erteilen</button><button class="btn ghost" data-back>Zurück</button>`);
      confirmation.querySelector('[data-back]').onclick = projectsPanel;
      confirmation.querySelector('[data-build]').onclick = () => {
        if(orderProject(project))projectsPanel();
      };
    });
  }

  function residentsPanel() {
    const civic = state();
    const day = today();
    const proposals = [
      ['warm', 'Vorräte für eingeschneite Haushalte', 700, 9],
      ['fest', 'Winterfest mit Feuerwerk', 1500, 16],
      ['reserve', 'Geld für spätere Bauten zurücklegen', 0, 2]
    ];
    const p = panel(`<h2>📬 Einwohner-Sprechstunde</h2><p>${civic.election.day === day ? 'Du hast heute bereits über einen Antrag entschieden.' : 'Heute stehen drei Vorschläge zur Wahl. Du entscheidest, wofür die Gemeinde Geld ausgibt.'}</p><div class="shop">${proposals.map(([id, name, cost, support]) => `<button class="buy" data-vote="${id}" ${civic.election.day === day ? 'disabled' : ''}>${name}<small>${money(cost)} · Zustimmung +${support}</small></button>`).join('')}</div><button class="btn ghost" data-back>Zum Rathaus</button>`);
    p.querySelector('[data-back]').onclick = overview;
    p.addEventListener('click', event => {
      const button = event.target.closest('[data-vote]');
      if (!button || civic.election.day === day) return;
      const [id, name, cost, support] = proposals.find(item => item[0] === button.dataset.vote);
      if (civic.funds < cost) return toast('Dafür fehlt Geld in der Gemeindekasse.');
      civic.funds -= cost;
      civic.approval = clamp(civic.approval + support);
      civic.election = { id, day };
      save();
      if (id === 'fest') api.fireworks();
      toast('Beschlossen: ' + name, 3500);
      residentsPanel();
    });
  }

  function contestPanel() {
    const civic = state();
    const last = civic.lastContest;
    const tacticChoices = Object.entries(tactics).map(([id, [name, help]]) => `<option value="${id}">${name} · ${help}</option>`).join('');
    const p = panel(`<h2>⛄ Wichteltrupps und Dorfduelle</h2><p>Truppstärke ${civic.troops}/8 · Training ${civic.training || 0}/3 · Gemeindekasse ${money(civic.funds)} · Banner ${Object.keys(civic.banners).length}/5</p><p>Stelle einen Trupp zusammen und schick ihn los. Die Duelle werden mit Schneebällen um das Dorfbanner ausgetragen.</p>${last ? `<p class="say">${village(last.id).n}: ${last.victory ? 'gewonnen' : 'verloren'} · Stärke ${last.strength} gegen ${last.defense}</p>` : ''}<button class="btn" data-hire ${civic.troops >= 8 ? 'disabled' : ''}>Einen Wichtel ausrüsten · 650 🍬</button><button class="btn ghost" data-train ${!civic.troops || (civic.training || 0) >= 3 ? 'disabled' : ''}>Trainieren · 400 🍬</button><button class="btn ghost" data-kit ${civic.kit ? 'disabled' : ''}>Ausrüstung anfertigen · 950 🍬</button>${civic.raid ? `<p>Trupp unterwegs nach ${village(civic.raid.id).n}.</p>` : `<p><label>Taktik <select data-tactic style="color:#111">${tacticChoices}</select></label></p><div class="shop">${contests.map(c => `<button class="buy" data-contest="${c.id}" ${!civic.troops || civic.banners[c.id] ? 'disabled' : ''}>${village(c.id).n} · ${civic.banners[c.id] ? '🏳️ ' + c.banner : 'Abwehr ' + (c.defense + 1)}<small>${civic.banners[c.id] ? 'Banner gewonnen' : 'Aufwand 220 🍬'}</small></button><button class="buy" data-play-duel="${c.id}">Selbst in ${village(c.id).n} antreten</button>`).join('')}</div>`}<button class="btn ghost" data-back>Zum Rathaus</button>`, 'wide');
    p.querySelector('[data-back]').onclick = overview;
    p.querySelector('[data-hire]').onclick = () => {
      if (civic.troops >= 8 || civic.funds < 650) return toast('Für mehr Ausrüstung fehlt Geld.');
      civic.funds -= 650;
      civic.troops++;
      save();
      contestPanel();
    };
    p.querySelector('[data-train]').onclick = () => {
      if (!civic.troops || (civic.training || 0) >= 3 || civic.funds < 400) return;
      civic.funds -= 400; civic.training = (civic.training || 0) + 1; save(); contestPanel();
    };
    p.querySelector('[data-kit]').onclick = () => {
      if (civic.kit || civic.funds < 950) return;
      civic.funds -= 950; civic.kit = 1; save(); contestPanel();
    };
    p.addEventListener('click', event => {
      const play = event.target.closest('[data-play-duel]')?.dataset.playDuel;
      if (play) {
        if (!api.isOutside()) return toast('Beginne ein Dorfduell draussen.');
        const d = village(play);
        close();
        api.playDuel(d, won => {
          if (!won || civic.banners[play]) return;
          const contest = contests.find(item => item.id === play);
          civic.banners[play] = true;
          civic.funds += 1650 + contest.defense * 140;
          civic.approval = clamp(civic.approval + 4);
          showBanner(contest); save();
          toast('🏳️ ' + contest.banner + ' für deine Gemeinde!');
        });
        return;
      }
      const b = event.target.closest('[data-contest]');
      if (!b || b.disabled || civic.raid || civic.funds < 220) return;
      const id = b.dataset.contest, tactic = p.querySelector('[data-tactic]').value;
      const startedAt = Date.now();
      civic.funds -= 220;
      civic.raid = { id, tactic, troops: civic.troops, training: civic.training, kit: civic.kit, startedAt, readyAt: startedAt + 35000 };
      save();
      toast('⛄ Dein Trupp marschiert nach ' + village(id).n + '.', 4000);
      contestPanel();
    });
  }

  function overview() {
    if (!S.mayorDown) return;
    const civic = state();
    const p = panel(`<h2>🏛️ Rat der Winterdörfer</h2><p class="say">${money(civic.funds)} Gemeindegeld · ${civic.approval} % Zustimmung</p><div class="shop"><button class="buy" data-page="finance">💰 Steuern und Gemeindekasse</button><button class="buy" data-page="projects">🏗️ Öffentliche Bauten</button><button class="buy" data-page="people">📬 Einwohner-Sprechstunde</button><button class="buy" data-page="contest">⛄ Wichteltrupps und Dorfduelle</button>${[...sites.values()].some(s => ['bridge','station'].includes(s.project.id)) ? '<button class="buy" data-page="travel">🚌 Verbindungen besuchen</button>' : ''}</div><button class="btn ghost" data-close>Schliessen</button>`);
    p.addEventListener('click', event => {
      const page = event.target.closest('[data-page]')?.dataset.page;
      if (page) ({ finance: financePanel, projects: projectsPanel, people: residentsPanel, contest: contestPanel, travel: travelPanel })[page]();
    });
  }

  function travelPanel() {
    const nearby = api.playerPosition().distanceToSquared(api.townhall()) < 12 ** 2;
    if (!nearby || !api.isOutside()) {
      panel('<h2>🚌 Verbindungen</h2><p>Die neuen Verbindungen starten am Rathaus. Du kannst auch in Sonnental und Eisfels einsteigen.</p><button class="btn" data-close>Weiter</button>');
      return;
    }
    const routes = [...sites.values()].filter(site => ['bridge', 'station'].includes(site.project.id));
    const p = panel(`<h2>🚌 Ab dem Rathaus</h2><div class="shop">${routes.map(s => `<button class="buy" data-route="${s.project.id}">${village(s.project.village).n}</button>`).join('')}</div><button class="btn ghost" data-back>Zum Rathaus</button>`);
    p.querySelector('[data-back]').onclick = overview;
    p.addEventListener('click', event => {
      const id = event.target.closest('[data-route]')?.dataset.route;
      const route = sites.get(id);
      if (!route) return;
      close();
      if (isWalking()) moveTo(route.marker, 0);
    });
  }

  function useSite(site) {
    const { project } = site;
    if (project.id === 'tradeHall') return api.food();
    if (project.type === 'attraction') {
      const civic=state(), day=today(), hadFest=civic.bigFestival===day;
      const p=panel(`<h2>${project.n}</h2><p>${project.benefit}</p><div class="shop"><button class="buy" data-ride>${project.id==='icePalace'?'Eisparcours starten':project.id==='adventurePark'?'Karussell starten':'Zur Aussichtsplattform'}</button>${project.id==='adventurePark'?'<button class="buy" data-wheel>🎡 Riesenrad fahren</button>':''}<button class="buy" data-festival ${hadFest?'disabled':''}>Dorffest organisieren · 25’000 🍬</button></div><button class="btn ghost" data-close>Zu</button>`);
      p.querySelector('[data-ride]').onclick=()=>{
        close();
        if (project.id==='icePalace') api.iceGame();
        else if (project.id==='skyFestival') toast('🎪 Von hier oben siehst du das ganze Gipfelfeld.');
        else {
          const carousel=site.group.userData.carousel;
          api.parkRide(carousel.position,()=>{carousel.rotation.y=0;},angle=>{carousel.rotation.y=angle;});
        }
      };
      p.querySelector('[data-wheel]')?.addEventListener('click',()=>{
        close();
        const {hub,wheel}=site.group.userData.wheel;
        api.parkWheel(hub,()=>{wheel.rotation.z=0;},angle=>{wheel.rotation.z=angle;});
      });
      p.querySelector('[data-festival]').onclick=()=>{
        if (civic.bigFestival===day || civic.funds<25000) return;
        civic.funds-=25000;civic.bigFestival=day;civic.approval=clamp(civic.approval+8);
        save();close();api.fireworks();toast('🎉 Dorffest eröffnet! Zustimmung +8.');
      };
      return;
    }
    if (project.id === 'library') return museum();
    if (project.id === 'clinic') {
      if (!S.pet) return toast('Die Tierstation hilft dir, sobald du ein Haustier hast.');
      S.petFood = 100;
      save();
      return toast('🐾 Dein Tier ist wieder satt.');
    }
    if (project.id === 'bridge' || project.id === 'station' || project.id === 'panorama') {
      const p = panel(`<h2>${project.n}</h2><p>Diese Verbindung ist für alle Wichtel kostenlos.</p><button class="btn" data-town>Zum Rathaus reisen</button><button class="btn ghost" data-close>Bleiben</button>`);
      p.querySelector('[data-town]').onclick = () => {
        close();
        if (isWalking()) moveTo(api.townhall(), 0);
      };
      return;
    }
    panel(`<h2>${project.n}</h2><p class="say">${project.benefit}</p><button class="btn" data-close>Weiter</button>`);
  }

  function near(pos) {
    if (!S.mayorDown) return null;
    const townhall = api.townhall();
    if (pos.distanceToSquared(townhall) < 2.5 ** 2) {
      return { t: 'hspot', label: '🏛️ Rat der Winterdörfer', s: { fn: overview } };
    }
    for (const site of sites.values()) if (pos.distanceToSquared(site.marker) < 3.4 ** 2) {
      return { t: 'hspot', label: '🏗️ ' + site.project.n, s: { fn: () => useSite(site) } };
    }
    return null;
  }

  return { tick, overview, near, parkInfo, visitPark, orderPark:()=>orderProject(park),
    fundCity(amount) { state().funds+=amount; },
    spendForBuilding(amount) {
      if (!S.mayorDown) return false;
      const civic=state();
      if (civic.funds<amount) return false;
      civic.funds-=amount;
      return true;
    },
    map: () => [...sites.values()].map(site => [site.marker, site.project.n]) };
}
