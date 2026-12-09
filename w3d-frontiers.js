import * as THREE from './three.min.js';

export function installFrontiers(api) {
  const { S, areas, height, world, point, add, sign, collider, panel, close, save, cash, record, move, position, canTravel, room, hour, base, radius } = api;
  const data = () => S.frontiers ||= { clues: {}, awards: {}, deliveries: {} };
  const snow = new THREE.MeshStandardMaterial({ color: 0xe7f1fa, roughness: .93 });
  const stone = new THREE.MeshStandardMaterial({ color: 0x34495e });
  const timber = new THREE.MeshStandardMaterial({ color: 0x77513b });
  const ice = new THREE.MeshStandardMaterial({ color: 0x5da3bd, roughness: .48 });
  const copper = new THREE.MeshStandardMaterial({ color: 0xc17848 });
  const lamp = new THREE.MeshStandardMaterial({ color: 0xffd389, emissive: 0xffaa40, emissiveIntensity: .9 });
  const spots = [], built = new Map(), tiles = [];
  let nextCheck = 0, island, islandDock, districtLights, rally;
  const [west, north, east] = areas;
  const local = (area, x, z) => point(area.x + x, area.z + z);
  const arrivals = [local(west,-60,10), local(north,0,25), local(east,0,20)];
  const depots = [local(west,-60,3), local(north,8,20), local(east,8,16)];
  const names = ['Kaimond', 'Gleisstern', 'Wolkenwacht'];
  const map = () => arrivals.map((pos,i) => [pos, names[i]]);
  const reward = (id, amount, note) => {
    if (data().awards[id]) return false;
    data().awards[id] = true;
    record(note, 'geschichte');
    cash(amount);
    return true;
  };
  function menu(title, story, options = []) {
    const p = panel(`<h2>${title}</h2><p class="say">${story}</p><div class="shop">${options.map(([label], i) => `<button class="buy" data-f-choice="${i}">${label}</button>`).join('')}</div><button class="btn ghost" data-close>Schliessen</button>`);
    p.addEventListener('click', e => {
      const button = e.target.closest('[data-f-choice]');
      if (!button) return;
      const [, action] = options[+button.dataset.fChoice];
      close();
      action();
    });
  }

  function travel(pos) {
    if (!canTravel()) return;
    const area = areas.find(a => Math.hypot(a.x-pos.x,a.z-pos.z) < 175);
    if (area) buildArea(area);
    updateTiles(pos);
    move(pos, 0);
  }

  function moneyGuide() {
    menu('💰 Dein Weg zur Million', `<b>1.</b> Besiege Bommel. Über die Abkürzung im Menü kommst du direkt zum Endkampf. Nach dem Sieg bekommst du 3’000 🍬 und einmal pro Kalendertag 10’000 🍬.<br><br><b>2.</b> Hole den Sternkompass in Kaimond, schliesse Millas Geschichte in Gleisstern ab und hilf der Bergwacht in Wolkenwacht. Das öffnet Nordbarts Gratkiste mit 100’000 🍬.<br><br><b>3.</b> Suche in jeder Region die drei Sammelstücke und schliesse die drei Alben am Fundalbum ab.<br><br><b>4.</b> Öffne die Königskammer am Grat. Dort warten 1’000’000 🍬, die Truhe mit 10 Milliarden 🍬 und als Bürgermeister 10’000’000 🍬 für neue Bauprojekte.`, [['Expeditionskarte öffnen',atlas]]);
  }

  function atlas() {
    const progress = Object.keys(data().awards).length;
    if (!canTravel()) return menu('Expeditionskarte', 'Geh zuerst zu Fuss nach draussen.');
    menu('🧭 Expeditionskarte', `Entdecke drei neue Regionen. Abgeschlossene Funde und Aufträge: <b>${progress}</b>.`, [
      ['⚓ Kaimond · Markt, Boote und Eisinsel', () => travel(arrivals[0])],
      ['🚆 Gleisstern · Nachtzug und Tunnelstadt', () => travel(arrivals[1])],
      ['🏔️ Wolkenwacht · Bergwacht und Gipfelrallye', () => travel(arrivals[2])],
      ['🏙️ Nordlicht und Kupferholm', api.city],
      ['🏠 Zurück ins Wichteldorf', () => travel(base)],
      ['💰 Geld und Schatzroute', moneyGuide]
    ]);
  }

  function spot(pos, label, fn, reach = 3.4) {
    const entry = { pos, label, fn, reach };
    spots.push(entry);
    return entry;
  }
  function marker(group, pos, label, material = lamp) {
    add(group, timber, pos.x, pos.y+.85, pos.z, .16, 1.7, .16);
    const board = new THREE.Mesh(new THREE.PlaneGeometry(3.6,.9), new THREE.MeshBasicMaterial({ map: sign(label), side: THREE.DoubleSide }));
    board.position.copy(pos).y += 1.7;
    group.add(board);
    add(group, material, pos.x, pos.y+2.35, pos.z, .24, .24, .24);
  }
  function solid(group, pos, mat, w, h, d) {
    add(group, mat, pos.x, pos.y+h/2, pos.z, w,h,d);
    collider({ x:pos.x, z:pos.z, hw:w/2, hd:d/2, ry:0, top:pos.y+h });
  }
  function cabin(group, pos, mat) {
    solid(group,pos,mat,8,4.4,7);
    const roof = new THREE.Mesh(new THREE.ConeGeometry(6.1,3.4,4), stone);
    roof.rotation.y = Math.PI/4;
    roof.position.copy(pos).y += 5.5;
    group.add(roof);
    for (const dx of [-2,2]) add(group,lamp,pos.x+dx,pos.y+2.6,pos.z+3.52,1.2,.9,.06);
  }

  function delivery(index) {
    const next = (index+1)%depots.length;
    const key = index+'-'+next, active = data().parcel;
    if (active?.to === index) {
      const route = active.from+'-'+index;
      data().parcel = null;
      data().deliveries[route] = (data().deliveries[route] || 0)+1;
      if (!reward('parcel-'+route, 1800, 'Winterpost nach '+names[index]+' geliefert.')) cash(250);
      return menu('📦 Winterpost', 'Die Sendung ist angekommen. Weitere Aufträge liegen am Schalter bereit.', [['Weitere Route ansehen', () => delivery(index)]]);
    }
    if (active) return menu('📦 Winterpost', 'Du hast bereits eine Sendung für '+names[active.to]+'.', [['Sendung zurückgeben', () => { data().parcel = null; save(); delivery(index); }]]);
    const goods = ['Trockenfisch und Lampenöl','Bahn-Ersatzteile','Bergtee und Verbandszeug'];
    menu('📦 Winterpost', `Bring ${goods[index]} nach <b>${names[next]}</b>. ${data().deliveries[key] ? '250' : '1’800'} 🍬 bei Ablieferung.`, [
      ['Sendung annehmen', () => { data().parcel = {from:index,to:next}; save(); api.toast('📦 Ziel: '+names[next]); }]
    ]);
  }

  function market() {
    const d = data();
    menu('⚓ Schwimmender Markt', d.clues.buoys ? 'Der Leuchtturm kennt die Route zur Eisinsel. Unter dem Eis hat jemand einen Stern in eine Kiste geritzt.' :
      '«Die Eisinsel hält sich an kein Ufer», sagt Händlerin Enna. «Folge den drei Bojen: Der Bogen steht vor dem Stern, die Glocke kommt zuletzt.»', [
      ['Drei Bojen am Ufer suchen', () => { d.active = 'buoys'; save(); api.toast('🔎 Bogen → Stern → Glocke'); }],
      ['🛶 Zum schwimmenden Marktsteg', () => travel(new THREE.Vector3(west.x-27,24.58,west.z+4))]
    ]);
  }
  const buoys = [[-50,-24,'Bogen'],[-42,40,'Stern'],[-13,62,'Glocke']];
  function buoy(index) {
    const d = data();
    if (d.clues.buoys) return menu('⚓ '+buoys[index][2], 'Deine Route ist bereits im Leuchtturm eingetragen.');
    if (index !== (d.buoyStep || 0)) {
      d.buoyStep = 0;
      save();
      return menu('⚓ Falsche Boje', 'Die Markierung passt nicht zur bisherigen Spur. Fang beim Bogen an.');
    }
    d.buoyStep = index+1;
    if (index === 2) {
      d.clues.buoys = true; d.active = 'island';
      reward('buoys', 900, 'Die drei Bojen verraten den Kurs zur wandernden Eisinsel.');
    }
    save();
    menu('⚓ '+buoys[index][2], index === 2 ? 'Die Glocke bestätigt den Kurs. Das Boot am Steg kann jetzt ablegen.' : 'Du zeichnest das Symbol in deine Karte.');
  }
  function islandChest() {
    if (data().clues.compass) return menu('🧭 Eiskiste', 'Der Sternkompass gehört dir. Bring ihn zum Signalturm in Wolkenwacht.');
    data().clues.compass = true;
    data().active = 'signal';
    reward('compass', 12000, 'Den Sternkompass aus dem Eis der wandernden Insel geborgen.');
    menu('🧭 Der Sternkompass', 'Unter der vereisten Kappe steckt ein Kompass. Er zeigt auf einen Berg und beginnt erst nach Dunkelheit zu leuchten.');
  }

  function buildWest(group) {
    const cx = west.x+10, cz = west.z+6;
    const water = new THREE.Mesh(new THREE.CircleGeometry(54,64), new THREE.MeshStandardMaterial({ color:0x386d91, roughness:.32, metalness:.26 }));
    water.rotation.x = -Math.PI/2; water.position.set(cx,24,cz); group.add(water);
    const deck = new THREE.Vector3(west.x-27,24,west.z+4);
    solid(group,deck,timber,17,.55,12);
    for (const dx of [-5,0,5]) {
      add(group,dx ? ice : copper,deck.x+dx,25.15,deck.z-3,3,1.2,2);
      add(group,lamp,deck.x+dx,26.4,deck.z-3,3.4,.16,2.4);
    }
    const dock = deck.clone().add(new THREE.Vector3(0,.55,0));
    marker(group,arrivals[0],'Kaimond');
    const seller = local(west,-60,17);
    marker(group,seller,'Ennas Markt');
    cabin(group,local(west,-69,20),ice);
    cabin(group,local(west,-69,8),copper);
    spot(seller,'⚓ Mit Enna sprechen',market);
    spot(dock,'🛶 Boot am Marktsteg',() => menu('🛶 Eisfahrt', data().clues.buoys ? 'Enna legt ab, sobald die Insel vorbeizieht.' : 'Dir fehlt der Kurs. Enna am Ufer kennt die Geschichte der drei Bojen.', [
      ['Ans Ufer zurück', () => travel(seller)],
      ...(data().clues.buoys ? [['Zur Eisinsel übersetzen',() => travel(islandDock.clone())]] : [])
    ]));
    buoys.forEach(([x,z,label], i) => {
      const pos = local(west,x,z);
      marker(group,pos,label);
      spot(pos,'⚓ Boje: '+label,() => buoy(i));
    });
    island = new THREE.Group();
    const floe = new THREE.Mesh(new THREE.CylinderGeometry(7,9,1.5,9),ice);
    island.add(floe);
    add(island,snow,0,.79,0,8,.18,5);
    add(island,copper,0,1.18,-1,1.1,.72,.7);
    group.add(island);
    islandDock = new THREE.Vector3(cx,25.22,cz);
    const deckCollision = {x:cx,z:cz,hw:5.7,hd:4.5,ry:0,top:25.22};
    collider(deckCollision);
    island.userData.deck = deckCollision;
    spot(islandDock,'🧭 Die vereiste Kiste öffnen',islandChest,3.8);
    const exit = spot(islandDock.clone(),'🛶 Boot zurück zum Markt',() => travel(dock),2.4);
    island.userData.exit = exit.pos;
    drift(0);
  }

  function drift(now) {
    if (!island) return;
    const standing = Math.abs(position().x-islandDock.x)<6.5 && Math.abs(position().z-islandDock.z)<5.5 && Math.abs(position().y-islandDock.y)<2;
    if (standing) return;
    const a = now/22500;
    const x = west.x+16+Math.cos(a)*19, z = west.z+6+Math.sin(a)*15;
    island.position.set(x,24.35,z);
    Object.assign(island.userData.deck,{x,z});
    islandDock.set(x,25.22,z);
    island.userData.exit.set(x,25.22,z+3.3);
  }

  const ticketNotes = [
    ['Abteil 1 · Schaffnerin Runa', '«Alle Karten tragen den 17. Frostmond. Der Zug blieb damals um 00:13 stehen.»'],
    ['Abteil 2 · Der Koffer', 'Am Koffer klebt ein Zettel: Kellerstrom läuft über das Haus am alten Brunnen. Die letzte Adresse lautet Silberstollen.'],
    ['Abteil 3 · Die Reisende', '«Ich heisse Milla. Mein Cousin Bommel sollte mich hier abholen. Seit jener Nacht wartet das Viertel darauf, wieder ans Licht zu kommen.»']
  ];
  function roomLayout(halfW,halfD, color) {
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(color);
    scene.fog = new THREE.Fog(color,18,60);
    scene.add(new THREE.HemisphereLight(0xc5e4ff,0x756057,1.7));
    add(scene,stone,0,-.2,0,halfW*2,.4,halfD*2);
    const colliders = [];
    const wall = (x,z,w,d,material=stone,h=3.2) => {
      add(scene,material,x,h/2,z,w,h,d);
      colliders.push({x,z,hw:w/2,hd:d/2,ry:0,top:h});
    };
    for (const x of [-halfW,halfW]) wall(x,0,.4,halfD*2);
    for (const z of [-halfD,halfD]) wall(0,z,halfW*2,.4);
    return {scene,W:halfW,D:halfD,wall,colliders,circles:[],anim:[],spots:[],
      spawn:new THREE.Vector3(0,0,halfD-3), exit:new THREE.Vector3(0,0,halfD-.7), station:new THREE.Vector3(0,-80,0),stationLabel:''};
  }
  function indoorSpot(layout,x,z,label,fn) {
    layout.spots.push({ pos:new THREE.Vector3(x,0,z), label, fn, act:'lifeAction' });
  }

  function train(door) {
    if (hour() >= 5 && hour() < 21) {
      return menu('🚆 Nachtzug', 'Der Nachtzug fährt ab 21 Uhr. Die Schaffnerin hat dir einen Platz freigehalten.', [
        ['Auf den Nachtzug warten', () => { api.night(); train(door); }]
      ]);
    }
    const space = roomLayout(5,19,0x202739);
    for (let i=0;i<3;i++) {
      const z=10-i*10;
      for (const x of [-3.25,3.25]) space.wall(x,z,2.4,3.4,i%2?copper:timber,.68);
      add(space.scene,lamp,-4.7,2.15,z,.15,.42,.85);
      indoorSpot(space,0,z,'🔎 '+ticketNotes[i][0],() => {
        data().clues['ticket'+i] = true;
        save();
        menu(ticketNotes[i][0],ticketNotes[i][1]);
      });
    }
    indoorSpot(space,0,-16,'🎫 Runa nach dem Datum fragen',() => {
      if (!ticketNotes.every((_,i) => data().clues['ticket'+i])) return menu('🎫 Runa', 'Lies zuerst die Spuren in allen drei Abteilen.');
      menu('🎫 Welches Datum trägt jede Fahrkarte?', 'Runa prüft das Datum, bevor sie dir den Schlüssel hinunter nach Silberstollen gibt.', [
        ['12. Schneemond', () => menu('🎫 Runa', 'Schau im ersten Abteil nach.')],
        ['17. Frostmond', () => {
          data().clues.tunnel = true; data().active = 'tunnel';
          reward('ticket', 3000, 'Das Datum des Nachtzugs entschlüsselt und den Schlüssel zu Silberstollen erhalten.');
          menu('🔑 Schlüssel zu Silberstollen', 'Verlass den Zug und geh zum Tunnelportal am Bahnhof.');
        }],
        ['23. Eismond', () => menu('🎫 Runa', 'Schau im ersten Abteil nach.')]
      ]);
    });
    room(door,space);
  }

  function underground(door) {
    if (!data().clues.tunnel) return menu('🔒 Silberstollen', 'Runa hat den Schlüssel. Du findest sie nachts im Zug am Bahnsteig.');
    const space = roomLayout(17,25,0x1b2230);
    districtLights = [];
    for (const [x,z,label] of [[-10,10,'Brunnen'],[10,2,'Wohnhaus'],[-10,-9,'Bäckerei']]) {
      space.wall(x-3,z,.6,5,timber);
      space.wall(x+3,z,.6,5,timber);
      space.wall(x,z-2.5,6,.6,copper);
      const light = add(space.scene,lamp,x,2.4,z+2.6,.55,.45,.3);
      districtLights.push(light);
      light.visible = !!data().clues.power;
      indoorSpot(space,x,z+1,'🔧 '+label,() => {
        if (data().clues[label]) return menu(label, 'Hier hast du die Leitung bereits geprüft.');
        data().clues[label] = true;
        save();
        menu(label,'Du schliesst die Leitung wieder an. Der Hauptschalter steht im hinteren Tunnel.');
      });
    }
    for (const x of [-.7,.7]) add(space.scene,timber,x,.04,0,.12,.08,47);
    indoorSpot(space,0,-18,'⚡ Hauptschalter',() => {
      if (!['Brunnen','Wohnhaus','Bäckerei'].every(id => data().clues[id])) return menu('⚡ Hauptschalter','Prüfe zuerst die Leitungen am Brunnen, im Wohnhaus und in der Bäckerei.');
      data().clues.power = true;
      districtLights.forEach(light => { light.visible = true; });
      reward('power',7000,'Die Lichter von Silberstollen leuchten wieder.');
      menu('⚡ Silberstollen leuchtet','Milla wartet am Ende der Gleise. Sie hat eine Schatulle aus der letzten Nacht gerettet.');
    });
    indoorSpot(space,0,-22,'💬 Mit Milla sprechen',() => {
      if (!data().clues.power) return menu('💬 Milla','«Bring zuerst das Licht zurück. Ich möchte sehen, was in der Schatulle liegt.»');
      if (data().ending) return menu('💬 Milla','«Seit du uns geholfen hast, treffen sich die Nachbarn abends wieder am Brunnen.»');
      const endings = [
        ['museum','🏛️ Im Museum ausstellen','Milla übergibt die Originalpläne dem Museum. Dort erfahren Reisende künftig, warum Silberstollen von der Karte verschwand.'],
        ['homes','🏘️ Wohnungen wieder öffnen','Milla hängt die ersten Schlüssel an die Tür des Wohnhauses. Über Nacht ziehen die ersten Familien zurück.'],
        ['family','💌 Milla den Familienschatz geben','Milla findet zwischen den Plänen einen Brief ihrer Eltern. Sie will Bommel selbst erzählen, was damals geschah.']
      ];
      menu('💎 Millas Schatulle','Darin liegen alte Pläne und Briefe. Was soll mit dem Fund geschehen?',endings.map(([id,label,story])=>[label,() => {
        data().ending = id;
        reward('ending',18000,story);
        menu(label,story);
      }]));
    });
    room(door,space);
  }

  const route = [[-17,7],[-32,-20],[0,-38],[29,-23],[31,9],[0,20]].map(([x,z])=>local(east,x,z));
  function nextGate(i) {
    if (!rally || performance.now() > rally.limit || rally.index !== i) return;
    if (++rally.index === route.length) {
      const seconds = (performance.now()-rally.start)/1000;
      rally = null;
      if (!data().best || seconds < data().best) data().best = seconds;
      if (!reward('rally',4500,'Die Gipfelrallye in Wolkenwacht abgeschlossen.')) cash(350);
      save();
      api.toast('🏁 Ziel! '+seconds.toFixed(1)+' s');
    } else api.toast('🚩 Tor '+(i+1)+'/'+route.length);
  }
  function startRally() {
    menu('🏁 Gipfelrallye', 'Lauf oder fahr nacheinander durch sechs Tore. Zeitlimit: 85 Sekunden.'+
      (data().best ? ' Rekord: '+data().best.toFixed(1)+' s.' : ''), [
      ['Rallye starten', () => { const now=performance.now(); rally={start:now,limit:now+85000,index:0}; }]
    ]);
  }
  const tower = local(east,0,-27);
  function signal() {
    const d=data();
    if (!d.clues.compass) return menu('🔭 Signalturm', 'Die Halterung am Fernrohr ist sternförmig. Ennas Seekarten zeigen einen Stern nahe der Eisinsel.');
    if (d.clues.signal) return menu('🔭 Signalturm', 'Der Kompass weist auf die Kiste am Grat. Folge draussen dem Licht und dem Kartenpfeil.', [
      ['Grat markieren', () => { d.active='peak'; save(); }]
    ]);
    if (hour() >= 5 && hour() < 21) return menu('🔭 Signalturm','Der Kompass braucht Sternlicht.',[
      ['Bis zum Einbruch der Nacht warten', () => { api.night(); signal(); }]
    ]);
    menu('🔭 Welches Signal führt zum Grat?','Im Okular siehst du drei Lichter. Eines blinkt im Rhythmus des Sternkompasses: kurz, kurz, lang.', [
      ['Links · lang, kurz, kurz', () => menu('🔭 Linkes Licht', 'Der Kompass reagiert nicht.')],
      ['Mitte · kurz, kurz, lang', () => {
        d.clues.signal=true; d.active='peak';
        reward('signal',3500,'Mit dem Sternkompass das Signal am Grat entziffert.');
        menu('🌟 Das Licht am Grat','Am Ende des markierten Pfads leuchtet ein goldenes Signal.');
      }],
      ['Rechts · kurz, lang, lang', () => menu('🔭 Rechtes Licht', 'Der Kompass reagiert nicht.')]
    ]);
  }
  const peak = local(east,65,-54);
  const rescues = [[-41,-5,'Försterin Nora'],[38,-39,'Postfahrer Edi'],[-28,35,'Skilehrerin Pia']].map(([x,z,name])=>({pos:local(east,x,z),name}));
  function rescueDesk() {
    const d=data();
    if (d.rescueOrder && !d.awards.rescue) return menu('⛑️ Bergwacht','Der nächste Einsatz führt zu '+rescues[d.rescueOrder[d.rescued || 0]].name+'.');
    if (d.awards.rescue) return menu('⛑️ Bergwacht','Alle drei Vermissten sind zurück und der Winterdienst hält die Route offen.');
    menu('⛑️ Nach dem Sturm','Der Funkmast ist ausgefallen. Drei Personen warten in verschiedenen Schutzhütten. Welche Route soll die Bergwacht zuerst ablaufen?',[
      ['Zuerst zur Försterin', () => { d.rescueOrder ||= [0,1,2]; save(); }],
      ['Zuerst zum Postfahrer', () => { d.rescueOrder ||= [1,2,0]; save(); }],
      ['Zuerst zur Skilehrerin', () => { d.rescueOrder ||= [2,0,1]; save(); }]
    ]);
  }
  function rescue(i) {
    const d=data();
    if (d.awards.rescue) return menu('⛑️ Schutzhütte','Nach der Rettung liegen hier wieder frische Decken bereit.');
    if (!d.rescueOrder) return menu('⛑️ Schutzhütte','Am Bergwachtposten kannst du die Suche koordinieren.');
    const count = d.rescued || 0;
    if (d.rescueOrder[count] !== i) return menu('⛑️ Schutzhütte','Die Bergwacht ist gerade auf dem Weg zu einer anderen Hütte. Folge dem Kartenpfeil.');
    d.rescued = count+1;
    if (d.rescued === rescues.length) reward('rescue',9500,'Drei Vermisste nach dem Sturm von Wolkenwacht gerettet.');
    save();
    menu('⛑️ '+rescues[i].name,'Die Bergwacht hat die Schutzhütte erreicht. '+(d.awards.rescue ? 'Alle Vermissten sind jetzt in Sicherheit.' : 'Das Team zieht weiter zur nächsten Hütte.'));
  }

  function buildNorth(group) {
    const platform = local(north,0,10), portal = local(north,-13,10);
    cabin(group,local(north,9,7),copper);
    cabin(group,local(north,18,7),ice);
    marker(group,platform,'Nachtzug');
    marker(group,portal,'Silberstollen');
    for (const x of [-.8,.8]) add(group,stone,north.x+x,north.y+.12,north.z-25,.18,.22,62);
    for (let z=-54;z<6;z+=3) add(group,timber,north.x,north.y+.05,north.z+z,3.1,.15,.5);
    for (let z=-9;z>=-37;z-=14) {
      const car=local(north,0,z);
      solid(group,car,copper,4,3.5,12);
      for (let i=-4;i<=4;i+=2) add(group,lamp,car.x+2.02,car.y+2.4,car.z+i,.06,.65,1.1);
    }
    spot(platform,'🚆 Nachtzug betreten',() => train({id:'frontier_train',name:'Nachtzug',pos:platform,ry:0}));
    spot(portal,'🕯️ Silberstollen betreten',() => underground({id:'frontier_tunnel',name:'Silberstollen',pos:portal,ry:0}));
  }
  const projects = [
    ['homes',0,-75,-28,'Wohnquartier am Hafen',1400000,'Marktpassage mit drei Häusern'],
    ['hotel',0,-68,36,'Grandhotel Kaimond',1600000,'Suite mit Lounge und Panoramafenster'],
    ['shipyard',0,-58,-43,'Bootshaus und Werft',850000,'Werkstatt mit Werftlogbuch'],
    ['archive',1,-22,-18,'Nordstern-Museum',1250000,'Ausstellung zur Nacht des 17. Frostmonds'],
    ['station',1,30,-16,'Bahnhofshalle',950000,'Winterpost und Fahrplan'],
    ['clinic',2,48,21,'Bergrettungszentrum',1150000,'Versorgung und Lagekarte'],
    ['ski',2,-46,22,'Gipfellodge',1500000,'Skilounge und Zugang zum Rennen'],
    ['villa',2,42,42,'Villa am Wolkenrand',1300000,'Private Bibliothek und Kamin-Lounge']
  ];
  const projectMeshes = new Map();
  const format = n => new Intl.NumberFormat('de-CH').format(n);
  function royalVault() {
    const d=data();
    if (!d.awards.northstar || !areas.every((_,i)=>d.awards['collection-'+i])) {
      return menu('🔒 Königskammer', 'Das Siegel verlangt Nordbarts Vermächtnis und alle drei abgeschlossenen Fundalben.', [['Schatzroute ansehen',moneyGuide]]);
    }
    if (!d.awards.million) {
      reward('million',1000000,'Eine Million Zuckerstangen aus Nordbarts Königskammer geborgen.');
    }
    if (S.mayorDown && !d.grantReceived) {
      d.grantReceived=true;
      d.budget=10000000;
      save();
    }
    const options = d.grantReceived ? [['Grossprojekte öffnen',projectPanel]] : [];
    if (!d.awards.billions) options.unshift(['💎 Schatztruhe öffnen · 10 Milliarden 🍬', () => {
      reward('billions',10_000_000_000,'Die Schatztruhe der Königskammer mit 10 Milliarden Zuckerstangen geöffnet.');
      royalVault();
    }]);
    const treasure = d.awards.billions ? ' Die Schatztruhe mit 10 Milliarden 🍬 hast du bereits geöffnet.' : '';
    menu('👑 Die Königskammer', 'Dein persönlicher Schatz von 1’000’000 🍬 wurde ausgezahlt. '+(d.grantReceived ?
      'Die Kapitalkasse für Grossprojekte ist im Bürgermeisterbüro zugänglich.' :
      'Das Siegel der Gemeinde verwahrt 10’000’000 🍬 für öffentliche Bauten. Komm als Bürgermeister wieder.') + treasure, options);
  }
  function projectPanel() {
    const d=data();
    if (!S.mayorDown) return moneyGuide();
    if (!d.grantReceived) return menu('🏗️ Grossprojekte','Hol die Baugenehmigung und das Kapital aus der Königskammer.',[['Schatzroute ansehen',moneyGuide]]);
    menu('🏗️ Grossprojekte', `Baukasse: <b>${format(d.budget)} 🍬</b>. Hier planst du öffentliche Bauten in den drei neuen Regionen.`,
      projects.map(project => {
        const [id,region,, ,name,cost,detail]=project;
        return [name+' · '+(d.projects?.[id] ? 'Fertig' : format(cost)+' 🍬'),() => {
          const personal = Math.max(0,cost-d.budget);
          const funding = personal ? ' · '+format(personal)+' 🍬 vom persönlichen Konto' : ' · aus der Baukasse';
          menu(name, names[region]+' · '+detail, d.projects?.[id] ?
            [['Auf der Karte markieren',() => {d.projectTarget=id;save();}]] :
            [['Bau beauftragen · '+format(cost)+' 🍬'+funding,() => {
              d.projects ||= {};
              if (d.projects[id]) return projectPanel();
              const publicPart = Math.min(d.budget,cost);
              const balance = cost-publicPart;
              if (S.candy < balance) return api.toast('Zu wenig Zuckerstangen auf deinem Konto.');
              d.budget -= publicPart; d.projects[id]=true; d.projectTarget=id;
              if (balance) cash(-balance); else save();
              const group=built.get(areas[region].id);
              if (group) buildProject(group,project);
              projectPanel();
            }]]);
        }];
      }));
  }
  function estateRoom(door,kind,nested=false,family=null,estate=null) {
    const styling = {
      apotheke:[6,8,0x529b7e,'Arzneischrank','Flaschen und Kräuterpäckchen stehen nach Sorte im Regal.'],
      kiosk:[5,7,0x99403d,'Verkaufstheke','Auf der Theke liegen Gebäck, Zeitungen und Winterkarten.'],
      gaertnerei:[7,10,0x537c53,'Gewächshaus','In den Pflanzkästen wachsen Kräuter und Winterblumen.'],
      atelier:[7,9,0x716096,'Staffelei','Auf der Staffelei ist eine Skizze vom Palastgarten.'],
      feiersaal:[10,12,0x983761,'Festtafel','Die gedeckte Tafel bietet Platz für deine Gäste.'],
      chalet:[8,10,0x88755a,'Gästesuite','Ein Bett mit gepolstertem Kopfteil und eine Sitzecke stehen am Fenster.'],
      werkstatt:[7,9,0x506a86,'Werkbank','Werkzeug und Ersatzteile liegen griffbereit an der Werkbank.'],
      pavillon:[6,7,0x618277,'Teetisch','Mit Blick auf den Garten kannst du hier eine Pause machen.'],
      turm:[5,10,0x366783,'Fernrohr','Das Fernrohr ist auf Wolkenwacht ausgerichtet.'],
      bibliothek:[8,11,0x73523b,'Lesepult','Hier liegen Aufzeichnungen über die alten Wichteldörfer.'],
      villa:[10,12,0x77576f,'Kaminlounge','Aus der Kaminlounge blickst du auf den Palastpark.'],
      spa:[8,10,0x426f82,'Spa-Lounge','Warmes Wasser und Sitzbänke liegen hinter dem Ruheraum.'],
      galerie:[8,11,0x947440,'Galerie','Sockel und beleuchtete Vitrinen stehen für deine Lieblingsstücke bereit.']
    };
    const [w,d,color,feature,description]=styling[kind];
    const space=roomLayout(w,d,0x282839);
    const finish=new THREE.MeshStandardMaterial({color,roughness:.63});
    const gold=new THREE.MeshStandardMaterial({color:0xd8ac63,metalness:.5,roughness:.36});
    const marble=new THREE.MeshStandardMaterial({color:0xe2d8cb,roughness:.29});
    const luxurious=['villa','spa','galerie','feiersaal','chalet'].includes(kind);
    add(space.scene,luxurious?marble:timber,0,.009,0,w*2-.42,.02,d*2-.42);
    add(space.scene,finish,0,.027,0,2.8,.045,d*1.45);
    for (const x of [-w+.27,w-.27]) for (const z of [-d*.55,d*.45]) {
      add(space.scene,ice,x,2,z,.15,1.55,2.65);
      add(space.scene,gold,x,2.8,z,.24,.12,2.85);
      add(space.scene,lamp,x,3.1,z,.3,.28,.3);
    }
    const furniture=(x,z,width,depth,mat,h=.72)=>space.wall(x,z,width,depth,mat,h);
    const lounge=(x,z)=>{ furniture(x,z,2.75,.95,finish); add(space.scene,finish,x,.92,z-.35,2.75,.45,.23); };
    if (kind==='chalet') {
      furniture(-w+2.3,-d+3.2,2.35,3.4,marble,.52);
      add(space.scene,finish,-w+2.3,.62,-d+3.2,2.26,.24,3.25);
      lounge(w-2.4,0);
    } else if (kind==='villa') {
      lounge(-w+2.8,-2); lounge(w-2.8,-2);
      furniture(0,-d+2.8,3.6,1.15,marble,1.35);
      add(space.scene,lamp,0,.55,-d+3.4,1.2,.42,.16);
    } else if (kind==='spa') {
      add(space.scene,marble,0,.085,-4,6,.14,5);
      add(space.scene,ice,0,.17,-4,5.45,.06,4.45);
      lounge(-w+2.3,3); lounge(w-2.3,3);
    } else if (kind==='feiersaal') {
      furniture(-3.25,-1,1.65,6,gold); furniture(3.25,-1,1.65,6,gold);
      for (const x of [-3.25,3.25]) for (const z of [-3,-1,1]) add(space.scene,lamp,x,.86,z,.15,.28,.15);
    } else if (kind==='turm') {
      const scope=new THREE.Mesh(new THREE.CylinderGeometry(.25,.33,1.9,12),gold);
      scope.rotation.z=1.1; scope.position.set(0,1.75,-d+2.5); space.scene.add(scope);
      furniture(0,-d+2.5,.65,.65,stone,1.45);
    } else {
      for (const x of [-w+1.45,w-1.45]) for (let z=-d+3;z<d-2;z+=3.2) {
        const h=['bibliothek','apotheke'].includes(kind)?2:.8;
        furniture(x,z,1.35,2.15,kind==='galerie'?marble:finish,h);
        if (kind==='gaertnerei') for (const offset of [-.55,0,.55]) add(space.scene,ice,x,1.02,z+offset,.35,.58,.28);
        if (kind==='galerie' || kind==='atelier') add(space.scene,gold,x,1.15,z,.45,.6,.35);
        if (h===2) for (const offset of [.5,1,1.5]) add(space.scene,gold,x,offset,z,1.43,.09,2.17);
      }
    }
    if (luxurious) {
      for (const x of [-1.3,0,1.3]) add(space.scene,lamp,x,3.05,-1,.28,.35,.28);
      add(space.scene,gold,0,3.38,-1,3.1,.14,.24);
    }
    indoorSpot(space,0,-d+5,feature,() => menu(feature,description));
    if(estate){
      const m=Number(estate.id.match(/\d+$/)?.[0]||0), levelCount=Math.max(2,estate.floors||2);
      const types=['Schlafzimmer','Küche und Esszimmer','Privatkino','Arbeitszimmer','Innenpool','Dachlounge'];
      const floorName=level=>types[(m+level-1)%types.length];
      function floor(level){
        const name=floorName(level);
        const upper=roomLayout(7.5+(m%3),10+(m%2),0x262e43);
        const roomColor=new THREE.MeshStandardMaterial({color:(color+level*0x141110)&0xffffff});
        add(upper.scene,marble,0,.01,0,upper.W*2-.3,.025,upper.D*2-.3);
        // Partition wall with an open passage between the landing and the room.
        upper.wall(-4.8,2,4.35,.25,roomColor,2.7);
        upper.wall(4.8,2,4.35,.25,roomColor,2.7);
        if(name==='Schlafzimmer'){
          upper.wall(-3.6,-4,2.45,3.4,timber,.52);
          add(upper.scene,roomColor,-3.6,.61,-4,2.37,.24,3.25);
          add(upper.scene,marble,-3.6,.82,-5,1.55,.16,.54);
          upper.wall(4.7,-5,1.4,2.2,timber,2.15);
          indoorSpot(upper,-1.6,-4,'🛏️ Am Bett ausruhen',api.estateRest);
        }else if(name==='Küche und Esszimmer'){
          upper.wall(-upper.W+1.22,-4,1.5,7,timber,.88);
          upper.wall(3,-3,2.6,3.2,marble,.8);
          for(const z of [-4,-2])add(upper.scene,lamp,3,1.03,z,.52,.12,.49);
          indoorSpot(upper,-2.6,-4,'🍽️ In der Küche essen',api.estateFood);
        }else if(name==='Privatkino'){
          upper.wall(0,-7.9,7.5,.27,stone,2.9);
          add(upper.scene,ice,0,1.85,-7.72,6,1.9,.04);
          for(const x of [-3,3])for(const z of [-1,-4])upper.wall(x,z,2.4,.92,roomColor,.82);
          indoorSpot(upper,0,-5,'📺 Kinovorführung starten',()=>menu('📺 Privatkino','Heute läuft «Junas letzte Fahrt».'));
        }else if(name==='Innenpool'){
          upper.wall(-3,-4,4.6,4.35,marble,.31);
          add(upper.scene,ice,-3,.35,-4,4.13,.06,3.89);
          upper.wall(4,-3,1.3,3,roomColor,.65);
          indoorSpot(upper,0,-3,'🏊 Ein Bad im Innenpool nehmen',api.estateRest);
        }else {
          upper.wall(-3.1,-4,2.45,1.25,timber,.76);
          upper.wall(3.1,-4,1.3,2.55,roomColor,.68);
          indoorSpot(upper,0,-4,name==='Arbeitszimmer'?'📚 Am Schreibtisch lesen':'🛋️ In der Lounge entspannen',api.estateRest);
        }
        if(level<levelCount-1)indoorSpot(upper,0,-upper.D+1.7,'⬆️ Etage '+(level+1)+' · '+floorName(level+1),()=>floor(level+1));
        room({...door,id:door.id+'_floor_'+level,name:door.name+' · '+name},upper,true);
      }
      add(space.scene,ice,-2,1.35,Math.min(6,d-2),1.15,2.5,.08);
      indoorSpot(space,0,Math.min(6,d-2),'⬆️ Glaslift · Etage 1 · '+floorName(1),()=>floor(1));
      if(m%3===1)indoorSpot(space,3,Math.min(6,d-2),'🔧 Werkstatt im Untergeschoss',()=>estateRoom({...door,id:door.id+'_workshop',name:'Private Werkstatt'},'werkstatt',true));

    }
    if(kind==='werkstatt')indoorSpot(space,0,1,'🔧 Fahrzeugverwaltung öffnen',api.estateGarage);
    if(kind==='feiersaal'&&door.id==='palace_wing_fest')indoorSpot(space,0,2,'🎉 Palastfest eröffnen',api.estateParty);
    if (family) {
      api.furnishFamily(space);
      indoorSpot(space,0,2,'🏡 Familie besuchen',family);
    }
    room(door,space,nested);
  }

  function buildProject(group,project) {
    const [id,region,x,z,name,,detail]=project;
    if (!data().projects?.[id] || projectMeshes.has(id)) return;
    const area=areas[region], site=local(area,x,z), door=local(area,x,z+8);
    const type=projects.indexOf(project);
    const mainMat=[timber,copper,ice,stone,copper,ice,timber,stone][type];
    solid(group,site,mainMat,14,7+(type%3),12);
    for (const side of [-1,1]) {
      solid(group,local(area,x+side*9,z-1),type%2 ? stone : mainMat,4,5,9);
      for (let level=0;level<2;level++) {
        add(group,lamp,site.x+side*4.2,site.y+2+level*3,site.z+6.03,3.2,1.55,.08);
      }
    }
    add(group,copper,site.x,site.y+7.4+(type%3),site.z,14.8,.35,12.7);
    add(group,stone,site.x,site.y+.25,site.z+6.45,4,.5,1.2);
    marker(group,door,name);
    spot(door,'🚪 '+name+' betreten',() => {
      if (data().projectTarget===id) { data().projectTarget=null; save(); }
      const space=roomLayout(type%2 ? 9 : 7,type%3 ? 12 : 10,type%2 ? 0x332a33 : 0x22303b);
      const carpet=[0x743d41,0x9e5b30,0x24505d,0x4c3359,0x744d3d,0x3b596a,0x553e25,0x344962][type];
      const fabric=new THREE.MeshStandardMaterial({color:carpet,roughness:.88});
      add(space.scene,fabric,0,.035,0,3,.07,space.D*1.65);
      for (const dx of [-1,1]) {
        const xx=dx*(space.W-2.4);
        if ([0,1,6,7].includes(type)) {
          space.wall(xx,4,2.6,1.2,fabric,.7);
          space.wall(xx,2.5,1.3,1.15,timber,.48);
        } else {
          for (let zz=-5;zz<7;zz+=3) space.wall(xx,zz,1.4,1.35,mainMat,1.2);
        }
        add(space.scene,lamp,dx*(space.W-.28),2.65,-4,.16,1.8,3.4);
        add(space.scene,lamp,dx*(space.W-.28),2.65,4,.16,1.8,3.4);
      }
      space.wall(0,-space.D+2.3,4.2,1.05,type%2 ? timber : stone,1.05);
      indoorSpot(space,0,-space.D+3.8,'✦ '+detail, () => {
        if (id==='ski') return menu('⛷️ Gipfellodge','Die Anmeldung zur Rallye steht vor der Bergstation.');
        if (id==='station') return menu('🚆 Bahnhofshalle','Am Postschalter draussen kann die nächste Sendung angenommen werden.');
        const lines=[
          'Die neuen Wohnungen öffnen sich zu einer gemeinsamen Marktpassage.',
          'Die Suite hat eine eigene Lounge, einen langen Teppich und beleuchtete Loggien.',
          'Am Werfttisch liegen Pläne für die Marktstege und Boote.',
          'In den Vitrinen liegen Reproduktionen der Fahrkarten aus jener Nacht.',
          '',
          'An der Lagekarte hängen die Namen der drei geretteten Wichtel.',
          '',
          'In der Lounge stehen Lesesessel und ein Tisch für die Sternkarten.'
        ];
        menu(name,lines[type]);
      });
      room({id:'frontier_project_'+id,name,pos:door,ry:0},space);
    });
    projectMeshes.set(id,site);
  }

  function buildEast(group) {
    const royal=local(east,73,-60);
    marker(group,royal,'Königskammer');
    spot(royal,'👑 Königskammer öffnen',royalVault);
    const first = local(east,-8,20), station = local(east,54,-25);
    cabin(group,local(east,-12,13),copper);
    cabin(group,local(east,62,-28),ice);
    marker(group,tower,'Signalturm');
    solid(group,local(east,0,-32),stone,5,11,5);
    spot(tower,'🔭 Sternsignal prüfen',signal);
    marker(group,peak,'Gratkiste');
    spot(peak,'💎 Gratkiste untersuchen',() => {
      if (!data().clues.signal || !data().ending || !data().awards.rescue) return menu('🔒 Gratkiste','Drei Symbole versperren den Schatz: das Sternsignal, Millas Schatulle und das Abzeichen der Bergwacht.');
      const found=reward('northstar',100000,'Nordbarts Vermächtnis am Grat gefunden.');
      data().active = null; save();
      menu('💎 Nordbarts Vermächtnis',found ? '100’000 Zuckerstangen! Auf dem Deckel steht: «Für die Wichtel, die das Licht zurückbringen.»' : 'Du hast Nordbarts Vermächtnis bereits geborgen.');
    });
    for (const [from,to] of [[first,station],[station,first]]) {
      marker(group,from,'Berggondel');
      spot(from,'🚡 Berggondel nehmen',() => menu('🚡 Berggondel','Fahr zur anderen Station und erkunde den Grat.',[['Einsteigen',()=>travel(to)]]));
    }
    const desk=local(east,-16,18);
    marker(group,desk,'Bergwacht');
    spot(desk,'⛑️ Einsatz der Bergwacht',rescueDesk);
    rescues.forEach(({pos,name},i) => {
      cabin(group,local(east,pos.x-east.x,pos.z-east.z-6),timber);
      marker(group,pos,'Schutzhütte');
      spot(pos,'⛑️ Nachsehen: '+name,() => rescue(i));
    });
    const start=local(east,0,28);
    marker(group,start,'Rallye-Start');
    spot(start,'🏁 Gipfelrallye anmelden',startRally);
    route.forEach((pos,i)=>marker(group,pos,'Tor '+(i+1),copper));
  }

  const fragments = [
    [[-78,-28,'Seeglas'],[-52,61,'Messinganker'],[29,73,'Kapitänsknopf']],
    [[-45,5,'Kohlesiegel'],[35,-22,'Fahrplanfragment'],[-37,-46,'Gleismarke']],
    [[-61,24,'Bergkristall'],[54,29,'Wetterfahne'],[32,-64,'Lawinenglocke']]
  ];
  function collection(group,area,index) {
    const fragmentSpots=fragments[index].map(([x,z,label], i) => {
      const pos=local(area,x,z), id='fragment-'+index+'-'+i;
      const artifact = new THREE.Mesh(new THREE.OctahedronGeometry(.55),lamp);
      artifact.position.copy(pos).y += .62;
      artifact.visible=!data().awards[id];
      group.add(artifact);
      add(group,stone,pos.x,pos.y+.14,pos.z,1.4,.28,1.2);
      return spot(pos,'✨ '+label+' untersuchen',() => {
        if (reward(id,650, label+' in '+area.name+' gefunden.')) {
          artifact.visible=false;
          menu('✨ '+label,'Du legst den Fund ins Expeditionsalbum. Dort erfährst du, welche Stücke der Sammlung fehlen.');
        } else menu('✨ '+label,'Dieses Stück ist bereits im Expeditionsalbum.');
      });
    });
    const pos=local(area, index===0?-63:-9, index===0?24:32);
    marker(group,pos,'Fundalbum');
    spot(pos,'📖 Expeditionsalbum öffnen',() => {
      const found=fragments[index].map((_,i)=>!!data().awards['fragment-'+index+'-'+i]);
      const total=found.filter(Boolean).length;
      const options=total===3 && !data().awards['collection-'+index]
        ? [['Sammlung abschliessen · 4’000 🍬',()=>{ reward('collection-'+index,4000,'Alle drei Fundstücke aus '+area.name+' gesammelt.'); }]]
        : [];
      menu('📖 Fundalbum · '+area.name, `${total}/3 Funde. ${fragments[index].map(([, ,name],i)=>found[i] ? '✓ '+name : '○ '+name).join(' · ')}`,
        [...options,...fragmentSpots.flatMap((entry,i)=>found[i]?[]:[['Hinweis: '+fragments[index][i][2],()=>{
          data().fragment={area:index,index:i}; save(); api.toast('✨ Ungefähre Fundstelle markiert.');
        }]])]);
    });
  }

  function buildArea(area) {
    if (built.has(area.id)) return built.get(area.id);
    const i=areas.indexOf(area), group=new THREE.Group();
    built.set(area.id,group);
    world.add(group);
    [buildWest,buildNorth,buildEast][i](group);
    collection(group,area,i);
    for (const project of projects) if (project[1]===i) buildProject(group,project);
    marker(group,depots[i],'Winterpost');
    spot(depots[i],'📦 Winterpost · '+names[i],() => delivery(i));
    for (let n=0;n<26;n++) {
      const a=n*2.399, r=67+(n%4)*10, pos=local(area,Math.cos(a)*r,Math.sin(a)*r);
      const tree = new THREE.Mesh(new THREE.ConeGeometry(2.1+n%3,6+n%4,7), n%3 ? stone : ice);
      tree.position.copy(pos).y += 2.9;
      group.add(tree);
    }
    return group;
  }

  const bounds = [-radius,-600,600,radius];
  for (let i=0;i<3;i++) for (let j=0;j<3;j++) {
    if (i===1 && j===1) continue;
    const [x,z,w,d] = [bounds[i],bounds[j],bounds[i+1]-bounds[i],bounds[j+1]-bounds[j]];
    tiles.push({x,z,w,d,model:null});
  }
  function updateTiles(pos) {
    for (const t of tiles) {
      const distance = Math.hypot(Math.max(t.x-pos.x,0,pos.x-t.x-t.w),Math.max(t.z-pos.z,0,pos.z-t.z-t.d));
      if (distance < 290 && !t.model) {
        const g = new THREE.PlaneGeometry(t.w,t.d,Math.ceil(t.w/8),Math.ceil(t.d/8));
        g.rotateX(-Math.PI/2);
        const p=g.attributes.position, cx=t.x+t.w/2, cz=t.z+t.d/2;
        for(let i=0;i<p.count;i++) p.setY(i,height(p.getX(i)+cx,p.getZ(i)+cz));
        g.computeVertexNormals();
        t.model=new THREE.Mesh(g,snow);
        t.model.position.set(cx,-.05,cz);
        t.model.receiveShadow=true;
        world.add(t.model);
      }
      if (t.model) t.model.visible=distance<390;
    }
  }
  function tick(now) {
    if (rally && api.onCourse()) {
      if (now > rally.limit) { rally=null; api.toast('⏱️ Zeit abgelaufen. Starte erneut in Wolkenwacht.'); }
      else {
        const gate = route[rally.index];
        if (Math.hypot(position().x-gate.x,position().z-gate.z)<4 && Math.abs(position().y-gate.y)<4) nextGate(rally.index);
      }
    }
    if (now<nextCheck || !api.outside()) return;
    nextCheck=now+280;
    const p=position();
    updateTiles(p);
    for (const a of areas) {
      const near=Math.hypot(p.x-a.x,p.z-a.z)<275;
      const group=near ? buildArea(a) : built.get(a.id);
      if (group) group.visible=near;
    }
    drift(now);
  }
  function near(pos) {
    let found, nearest=Infinity;
    for (const s of spots) {
      const d=pos.distanceToSquared(s.pos);
      if (d < nearest && d < s.reach*s.reach) { found=s; nearest=d; }
    }
    return found ? {t:'hspot',label:found.label,s:{fn:found.fn}} : null;
  }
  function target() {
    const d=data();
    if (rally) return {txt:'🏁 Tor '+(rally.index+1)+' · '+Math.max(0,Math.ceil((rally.limit-performance.now())/1000))+' s',pos:route[rally.index]};
    if (d.rescueOrder && !d.awards.rescue) return {txt:'⛑️ '+rescues[d.rescueOrder[d.rescued||0]].name,pos:rescues[d.rescueOrder[d.rescued||0]].pos};
    if (d.parcel) return {txt:'📦 Winterpost · '+names[d.parcel.to],pos:depots[d.parcel.to]};
    if (d.projectTarget) {
      const [,region,x,z,name]=projects.find(p=>p[0]===d.projectTarget);
      return {txt:'🏗️ '+name,pos:local(areas[region],x,z+8)};
    }
    if (d.awards.northstar && !d.awards.million && areas.every((_,i)=>d.awards['collection-'+i])) return {txt:'👑 Königskammer',pos:local(east,73,-60)};
    if (d.fragment) {
      const {area,index}=d.fragment;
      if (!d.awards['fragment-'+area+'-'+index]) {
        const [x,z,label]=fragments[area][index];
        return {txt:'✨ Spur: '+label,pos:local(areas[area],x+3,z-3)};
      }
    }
    if (d.active === 'buoys') {
      const [x,z] = buoys[d.buoyStep || 0];
      return {txt:'⚓ Nächste Boje',pos:local(west,x,z)};
    }
    if (d.active === 'island') return {txt:'🛶 Marktsteg Kaimond',pos:new THREE.Vector3(west.x-27,24.55,west.z+4)};
    if (d.active === 'signal') return {txt:'🔭 Signalturm Wolkenwacht',pos:tower};
    if (d.active === 'peak') return {txt:'💎 Gratkiste',pos:peak};
    if (d.active === 'tunnel' && !d.ending) return {txt:'🕯️ Silberstollen',pos:local(north,-13,10)};
    return null;
  }
  return {atlas,map,near,tick,target,projectPanel,moneyGuide,estateRoom};
}
