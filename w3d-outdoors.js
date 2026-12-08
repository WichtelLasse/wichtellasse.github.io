import * as THREE from './three.min.js';

const crops = {
  beere: { name: 'Schneebeeren', cost: 12, time: 25, amount: 3, color: 0xa85475 },
  kraut: { name: 'Bergkräuter', cost: 15, time: 39, amount: 4, color: 0x67955d },
  karotte: { name: 'Winterrüebli', cost: 18, time: 52, amount: 5, color: 0xe29954 }
};
const recipes = {
  tea: { name: 'Bergtee', needs: { kraut: 2 }, fn: S => { S.energy = Math.min(100, S.energy + 27); (S.life ||= {}).warm = 100; } },
  stew: { name: 'Hütteneintopf', needs: { karotte: 2, kraut: 1 }, fn: S => { S.food = Math.min(100, S.food + 42); S.energy = Math.min(100, S.energy + 12); } },
  beacon: { name: 'Signalöl', needs: { beere: 2, kraut: 2 } }
};
const hikes = [
  { id: 'forest', name: 'Tannenweg', reward: 320, route: [[112,-13,'🌲 Am Waldrand'],[137,-37,'🪵 Alte Holzbank'],[161,-49,'🛖 Tannenschutzhaus']] },
  { id: 'ridges', name: 'Panoramarunde', reward: 890, route: [[68,-173,'🧭 Am Winterpass'],[111,-213,'🏔️ Am Windgrat'],[146,-248,'🔭 Auf der Aussichtskuppe'],[178,-281,'🛖 Kammmatte']] },
  { id: 'aurora', name: 'Nordlicht-Wanderung', reward: 1550, route: [[-222,-442,'✨ Am Wegstein'],[-235,-473,'🌌 An der blauen Wand'],[-247,-504,'🏔️ Am letzten Pass'],[-238,-523,'🛖 Nordlichthütte']] }
];
const esc = x => String(x).replace(/[&<>]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;'}[c]));
const buttonClose = '<button class="btn ghost" data-close>Schliessen</button>';

export function installOutdoors(api) {
  const { S, world, place, add, panel, save, close, cash, xp, toast, sign, today, note, sleep, getPos, outside, lod, buildHouse, collider } = api;
  const plot = place(105, 83), tower = place(316, -276), memo = place(315, -269);
  const routes = hikes.map(h => ({...h, stops: h.route.map(([x,z,label]) => ({ pos:place(x,z), label }))}));
  const state = () => S.outdoors ||= { beds: [null,null,null,null], stock: {}, cooked: {}, routes: {}, signal: [] };
  const markers = [];
  const plants = [];
  const stone = new THREE.MeshStandardMaterial({ color: 0x6d7c91, roughness: .84 });
  const wood = new THREE.MeshStandardMaterial({ color: 0x85624a, roughness: .8 });
  const soil = new THREE.MeshStandardMaterial({ color: 0x392923, roughness: .96 });
  const warm = new THREE.MeshBasicMaterial({ color: 0xffcd7b });
  const green = new THREE.MeshStandardMaterial({ color: 0x41694d, roughness: .8 });
  const leaf = Object.fromEntries(Object.entries(crops).map(([id,c]) => [id,new THREE.MeshStandardMaterial({color:c.color})]));
  let next = 0, towerLight;

  const action = (label, fn) => ({t:'hspot', label, s:{fn}});
  function groupAt(pos, radius = 175) {
    const group = new THREE.Group();
    group.position.copy(pos);
    world.add(group); lod(group,pos.x,pos.z,radius);
    return group;
  }
  function board(group, title, x, z, y=2) {
    const face = new THREE.Mesh(new THREE.PlaneGeometry(3.35,.68),new THREE.MeshBasicMaterial({map:sign(title),side:THREE.DoubleSide}));
    face.position.set(x,y,z); group.add(face);
    add(group,wood,x,.7,z,.15,1.44,.14);
  }
  function greenhouse() {
    const g = groupAt(plot);
    const glass = new THREE.MeshStandardMaterial({color:0x9fded4,transparent:true,opacity:.23,roughness:.18,depthWrite:false,side:THREE.DoubleSide});
    for (const x of [-5.1,5.1]) for (const z of [-5,0,5]) add(g,green,x,1.2,z,.22,2.4,.22);
    for (const x of [-5.1,5.1]) add(g,glass,x,1.34,0,.09,2.54,10);
    add(g,glass,0,1.3,-5,10.2,2.6,.08);
    for (const side of [-1,1]) {
      const roof=add(g,glass,side*2.57,2.82,0,5.25,.1,10.3);
      roof.rotation.z=side*-.16;
    }
    add(g,green,0,2.67,0,.12,.11,10.4);
    for (let i=0;i<4;i++) {
      const x=i%2===0?-2.6:2.6, z=i<2?-1.45:1.1;
      add(g,wood,x,.17,z,1.95,.34,1.52);
      add(g,soil,x,.37,z,1.83,.11,1.4);
      const root = new THREE.Group();
      root.position.set(x,.45,z);
      for(const [a,b] of [[-.48,-.35],[.45,-.35],[0,.27],[-.41,.36],[.44,.35]]) {
        const sprout = new THREE.Mesh(new THREE.IcosahedronGeometry(.23,0),green);
        sprout.scale.y=1.61; sprout.position.set(a,.25,b); root.add(sprout);
      }
      root.visible=false; plants.push(root); g.add(root);
      collider({x:plot.x+x,z:plot.z+z,hw:1,hd:.8,ry:0,top:plot.y+.43});
    }
    for(const x of [-5.1,5.1])collider({x:plot.x+x,z:plot.z,hw:.16,hd:5,ry:0,top:plot.y+2.55});
    collider({x:plot.x,z:plot.z-5,hw:5.1,hd:.12,ry:0,top:plot.y+2.55});
    board(g,'Wintergärtnerei',0,5,2.5);
    const door=place(plot.x,plot.z+6.5);
    markers.push({pos:door,label:'🌱 Wintergärtnerei',fn:garden});
  }
  function stand(label, pos) {
    const g=groupAt(pos,135);
    add(g,warm,0,2.55,-.36,.28,.27,.3);
    add(g,stone,0,1.3,-.36,.16,2.6,.16);
    board(g,label,0,-.29);
  }
  function buildTower() {
    const g=groupAt(tower,200);
    for(const x of [-2,2]) for(const z of [-2,2]) add(g,stone,x,4.0,z,.64,8,.62);
    add(g,wood,0,8.05,0,5.5,.48,5.2);
    for (const x of [-2.65,2.65]) add(g,wood,x,8.73,0,.18,.9,4.94);
    add(g,wood,0,8.73,-2.4,5.4,.9,.16);
    const bulb=new THREE.Mesh(new THREE.OctahedronGeometry(.9,0),new THREE.MeshBasicMaterial({color:0x455364}));
    bulb.position.set(0,9.42,0); g.add(bulb); towerLight=bulb;
    const roof=tower.clone().add(new THREE.Vector3(0,8.29,1));
    const lift=place(tower.x,tower.z+4.1);
    markers.push({pos:lift,label:'🔭 Zum Aussichtsturm hinauf',fn:()=>api.move(roof,0)});
    markers.push({pos:roof,label:'🔭 Aussichtsturm verlassen',fn:()=>api.move(lift,Math.PI)});
    board(g,'Frostsignal',0,2.2,3);
    collider({x:tower.x,z:tower.z,hw:2.7,hd:2.6,ry:0,top:tower.y+8.29});
    markers.push({pos:memo,label:'🔭 Frostsignal untersuchen',fn:signalPanel});
  }
  function setup() {
    greenhouse();
    buildTower();
    for(const route of routes) {
      for(const stop of route.stops) stand(stop.label,stop.pos);
      const last=route.stops.at(-1).pos;
      const housePos=place(last.x+5,last.z-6);
      const hut=buildHouse({w:5,d:4.2,h:2.75,wall:'wood',roof:'roofGreen',sign:route.stops.at(-1).label.slice(2).trim(),seed:476});
      hut.position.copy(housePos); world.add(hut); lod(hut,housePos.x,housePos.z,170);
      collider({x:housePos.x,z:housePos.z,hw:2.65,hd:2.25,ry:0,top:housePos.y+3.25});
      markers.push({pos:place(housePos.x,housePos.z+3.9),label:'🛖 In der Hütte ausruhen',fn:hutPanel});
    }
  }
  function hutPanel() {
    const p=panel('<h2>🛖 Berghütte</h2><p>Hier kannst du dich aufwärmen und ausruhen. Eine Übernachtung kostet 8 🍬.</p><button class="btn" data-sleep>Übernachten</button>'+buttonClose);
    p.querySelector('[data-sleep]').onclick=()=>{
      if(S.candy<8||!outside()) return toast('Die Hütte kostet 8 🍬.');
      cash(-8); (S.life ||= {}).warm=100; save(); close(); sleep('in der Berghütte');
    };
  }
  function inspectBed(i) {
    const g=state(), job=g.beds[i];
    if(job && job.ready<=Date.now()) {
      const c=crops[job.id];
      g.beds[i]=null; g.stock[job.id]=(g.stock[job.id]||0)+c.amount;
      note(c.amount+' '+c.name+' geerntet.','arbeit'); xp(8);
      return garden();
    }
    if(job) return toast('Dieses Beet wächst noch.');
    const p=panel(`<h2>🌱 Beet ${i+1} bepflanzen</h2><div class="shop">${Object.entries(crops).map(([id,c])=>`<button class="buy" data-seed="${id}">${c.name} · ${c.cost} 🍬<small>${c.time} Sekunden bis zur Ernte</small></button>`).join('')}</div>${buttonClose}`);
    p.addEventListener('click',e=>{
      const id=e.target.closest('[data-seed]')?.dataset.seed,c=crops[id];
      if(!c||g.beds[i])return;
      if(S.candy<c.cost)return toast('Dafür fehlt dir Geld.');
      g.beds[i]={id, start:Date.now(), ready:Date.now()+c.time*1000};
      cash(-c.cost); garden();
    });
  }
  function garden() {
    const g=state();
    if(g.pin==='garden'){delete g.pin;save();}
    const p=panel(`<h2>🌱 Wintergärtnerei</h2><div class="shop">${g.beds.map((b,i)=>`<button class="buy" data-bed="${i}">Beet ${i+1}<small>${b?crops[b.id].name+(b.ready<=Date.now()?' · ernten':' · '+Math.ceil((b.ready-Date.now())/1000)+' s'):'Frei'}</small></button>`).join('')}</div><p>${Object.entries(crops).map(([id,c])=>c.name+' '+(g.stock[id]||0)).join(' · ')}</p><button class="btn" data-recipes>Küche und Werkbank</button>${buttonClose}`);
    p.querySelector('[data-recipes]').onclick=craft;
    p.addEventListener('click',e=>{const b=e.target.closest('[data-bed]');if(b)inspectBed(+b.dataset.bed);});
  }
  function craft() {
    const g=state();
    const p=panel(`<h2>🍲 Küche und Werkbank</h2><div class="shop">${Object.entries(recipes).map(([id,r])=>`<button class="buy" data-make="${id}">${r.name}<small>${Object.entries(r.needs).map(([n,v])=>v+' '+crops[n].name).join(' + ')}</small></button>`).join('')}</div><button class="btn ghost" data-back>Zur Gärtnerei</button>${buttonClose}`);
    p.querySelector('[data-back]').onclick=garden;
    p.addEventListener('click',e=>{
      const id=e.target.closest('[data-make]')?.dataset.make, r=recipes[id];
      if(!r)return;
      if(!Object.entries(r.needs).every(([n,v])=>(g.stock[n]||0)>=v)) return toast('Dafür fehlt Ernte aus der Gärtnerei.');
      for(const [n,v] of Object.entries(r.needs))g.stock[n]-=v;
      g.cooked[id]=(g.cooked[id]||0)+1;
      if(r.fn){r.fn(S);api.needs();}
      note(r.name+' hergestellt.','arbeit');toast('Hergestellt: '+r.name);craft();
    });
  }
  const active = () => {
    const data = S.outdoors?.hike;
    const route = data && routes.find(r=>r.id===data.id);
    return route && route.stops[data.index] ? { data, route, stop:route.stops[data.index] } : null;
  };
  function hikesPanel() {
    const g=state(), a=active();
    const p=panel(`<h2>🥾 Wanderbuch</h2><p>${a ? 'Aktiv: '+a.route.name+' · '+(a.data.index+1)+'/'+a.route.stops.length : 'Stemple nacheinander die Wegstationen. Der Kompass zeigt den nächsten Punkt.'}</p><div class="shop">${routes.map(r=>`<button class="buy" data-hike="${r.id}" ${a?'disabled':''}>${r.name}<small>${r.stops.length} Stationen · ${r.reward} 🍬 beim ersten Mal · ${g.routes[r.id]||0} Abschlüsse</small></button>`).join('')}</div>${a?'<button class="btn ghost" data-stop>Wanderung beenden</button>':''}${buttonClose}`);
    p.querySelector('[data-stop]')?.addEventListener('click',()=>{g.hike=null;save();hikesPanel();});
    p.addEventListener('click',e=>{
      const id=e.target.closest('[data-hike]')?.dataset.hike;
      if(!id||active())return;
      g.hike={id,index:0};save();close();toast('🥾 Wanderung gestartet.');
    });
  }
  function stamp() {
    const a=active(),g=state();
    if(!a||!outside()||getPos().distanceToSquared(a.stop.pos)>3.7**2)return;
    a.data.index++;
    if(a.data.index<a.route.stops.length){save();toast('🥾 Stempel '+a.data.index+' / '+a.route.stops.length);return;}
    const total=(g.routes[a.route.id]||0)+1;
    const reward=total===1?a.route.reward:g.lastHike===today()?0:90;
    g.hike=null;g.routes[a.route.id]=total;g.lastHike=today();
    note(a.route.name+' abgeschlossen.','alltag');
    if(reward)cash(reward);
    xp(40);
    toast('🏅 '+a.route.name+' abgeschlossen'+(reward?' · +'+reward+' 🍬':'')+'.');
  }
  function signalPanel() {
    const g=state();
    if(g.pin==='tower'){delete g.pin;save();}
    if(g.signalSolved) return panel('<h2>🔭 Frostsignal</h2><p class="say">Die Kette der Bergwacht leuchtet wieder. Das Licht weist Reisenden den Weg zum Hafen.</p>'+buttonClose);
    const p=panel(`<h2>🔭 Das stumme Frostsignal</h2><p class="say">Drei Buchstaben stehen am Steuerkasten: «Hafen leuchtet zuerst. Dann antwortet das Dorf. Zum Schluss der Gipfel.»</p><p>${g.signal.map(esc).join(' → ')}</p><div class="shop">${['Gipfel','Dorf','Hafen'].map(x=>`<button class="buy" data-seq="${x}">${x}</button>`).join('')}</div><p>Zum Zünden brauchst du Signalöl von der Werkbank in der Wintergärtnerei.</p>${buttonClose}`);
    p.addEventListener('click',e=>{
      const code=e.target.closest('[data-seq]')?.dataset.seq;
      if(!code||g.signalSolved)return;
      if(!g.cooked.beacon)return toast('Dir fehlt Signalöl aus der Wintergärtnerei.');
      if(code!==['Hafen','Dorf','Gipfel'][g.signal.length]){g.signal=[];save();toast('Die Lampen erlöschen. Beginne mit dem Hafen.');return signalPanel();}
      g.signal.push(code);
      if(g.signal.length<3){save();return signalPanel();}
      g.cooked.beacon--;g.signalSolved=true; towerLight?.material.color.setHex(0xffe7a0);
      note('Die Bergwacht-Signalkette wieder entzündet.','geschichte');cash(2800);xp(180);
      signalPanel();
    });
  }
  function overview() {
    const p=panel('<h2>🏔️ Draussen unterwegs</h2><p>Wanderungen stehen im Wanderbuch. Gärtnerei und Frostsignal findest du auf der Weltkarte.</p><div class="shop"><button class="buy" data-hikes>🥾 Wanderbuch</button><button class="buy" data-nav="garden">🌱 Richtung Wintergärtnerei</button><button class="buy" data-nav="tower">🔭 Richtung Frostsignal</button></div>'+buttonClose);
    p.querySelector('[data-hikes]').onclick=hikesPanel;
    p.addEventListener('click',e=>{
      const id=e.target.closest('[data-nav]')?.dataset.nav;
      if(!id)return;
      state().pin=id;save();close();toast('Markierung auf dem Kompass gesetzt.');
    });
  }
  function tick(now) {
    if(now<next)return;next=now+800;
    towerLight?.material.color.setHex(S.outdoors?.signalSolved?0xffe7a0:0x455364);
    const slots=S.outdoors?.beds||[],t=Date.now();
    for(const [i,plant] of plants.entries()){
      const b=slots[i];plant.visible=Boolean(b&&crops[b.id]);
      if(b&&leaf[b.id]){
        plant.scale.setScalar(.42+.58*THREE.MathUtils.clamp((t-b.start)/Math.max(1,b.ready-b.start),0,1));
        for(const s of plant.children)s.material=leaf[b.id];
      }
    }
  }
  function near(pos) {
    const a=active();
    if(a&&pos.distanceToSquared(a.stop.pos)<3.4**2)return action('🥾 '+a.stop.label+' abstempeln',stamp);
    let nearest = null, distance = 3.1 ** 2;
    for (const mark of markers) {
      const d = pos.distanceToSquared(mark.pos);
      if (d < distance) { nearest = mark; distance = d; }
    }
    return nearest ? action(nearest.label, nearest.fn) : null;
  }
  return {setup,overview,near,tick,
    target:()=>{const a=active();if(a)return {txt:a.stop.label,pos:a.stop.pos};const pin=S.outdoors?.pin;return pin==='garden'?{txt:'Wintergärtnerei',pos:place(plot.x,plot.z+6.5)}:pin==='tower'?{txt:'Frostsignal',pos:memo}:null;},
    map:()=>[[plot,'🌱 Wintergärtnerei'],[tower,'🔭 Frostsignal'],...routes.map(r=>[r.stops[0].pos,'🥾 '+r.name])]
  };
}
