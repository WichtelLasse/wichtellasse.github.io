import * as THREE from './three.min.js';

export const ALPINE = { x:330,z:1140 };
const lanes=[
  {id:'juniper',name:'Wacholder-Abfahrt',x:-34,offset:13,width:15,reward:2300},
  {id:'ridge',name:'Grat-Slalom',x:0,offset:8,width:9,reward:4200},
  {id:'night',name:'Nordlicht-Nachtpiste',x:34,offset:11,width:11,reward:5600}
];
const hikes=[
  ['tannenbach','Holzwerk Tannenbach','Werkstatt und regionale Lebensmittel','cafe'],
  ['eisfels','Winterarena Eisfels','Eishockey und Eisbahn','ice'],
  ['lichterhof','Laternenpassage','Mode und Ausrüstung','fashion'],
  ['sonnental','Festplatz Sonnental','Ein Abstecher zum Freizeitpark oder zur Festküche','cafe'],
  ['gipfelhof','Talbahnhof Gipfelhof','Schanze, Bergbahn und Abfahrt','ski']
];

export function installAlpine(api) {
  const {S,world,villages,point,add,sign,collider,room,panel,close,save,cash,record,position,move,tell,walking}=api;
  const data=()=>S.alpine ||= {best:{},medals:{},business:{},clues:{}};
  const snow=new THREE.MeshStandardMaterial({color:0xf0f4f9,roughness:.78});
  const pine=new THREE.MeshStandardMaterial({color:0x4a4e59});
  const ruby=new THREE.MeshStandardMaterial({color:0xa04c58});
  const brass=new THREE.MeshStandardMaterial({color:0xa78856,metalness:.36});
  const light=new THREE.MeshBasicMaterial({color:0xffd49a});
  const blue=new THREE.MeshStandardMaterial({color:0x3b7193});
  const spots=[], models=new Map();
  const at=(x,z)=>point(ALPINE.x+x,ALPINE.z+z);
  const base=at(0,128), top=at(0,-113);
  const hotel=at(-59,111), mine=at(72,-76), trackBase=at(107,105);
  const quarters=hikes.map(([id,name,description,kind])=>{
    const d=villages.find(v=>v.id===id);
    return {id,name,description,kind,pos:point(d.x+Math.cos(d.a+.12)*59,d.z+Math.sin(d.a+.12)*59)};
  });
  let active,checkAt=0,status=null;
  function menu(title,body,choices=[]) {
    const p=panel(`<h2>${title}</h2><p class="say">${body}</p><div class="shop">${choices.map(([name],i)=>`<button class="buy" data-alpine="${i}">${name}</button>`).join('')}</div><button class="btn ghost" data-close>Schliessen</button>`);
    p.addEventListener('click',event=>{
      const b=event.target.closest('[data-alpine]');
      if(!b)return;
      close();choices[+b.dataset.alpine][1]();
    });
  }
  function travel(pos) {
    if(!walking())return tell('Geh zuerst zu Fuss nach draussen.');
    move(pos,0);
    checkAt=0;
    updateSites(performance.now());
  }
  function atlas() {
    menu('🏔️ Silbergrat und die Winterdörfer','Am Silbergrat gibt es drei Abfahrten, ein Berghotel und einen Motoren-Prüfkurs. Die fünf Winterdörfer haben neue Quartiere.',[
      ['Talstation Silbergrat',()=>travel(base)],['Winterhotel Silbergrat',()=>travel(hotel)],
      ['Motoren-Prüfkurs',()=>travel(trackBase)], ...quarters.map(q=>[q.name,()=>travel(q.pos)]),
      ['📓 Hinweise zur vergessenen Bergbahn',hints]
    ]);
  }
  function hints() {
    const c=data().clues;
    const line=!S.city?.clues?.treasure?'Am Leuchtturm und Stollen von Kupferholm erfährst du, was Juna und Bommel verbindet.':
      !c.ticket?'Frag an der Rezeption des Winterhotels nach Junas Gepäck.':
      !c.signal?'Am Silbergrat beginnt der alte Stollen hinter dem östlichen Pistenrand. Auf Junas Fahrkarte steht die Reihenfolge.':
      !c.legacy?'Der alte Lokführer hat eine Werkstatt hinter dem Signalraum. Dahinter wartet Junas letzte Nachricht.':
      'Die Bergbahn kann am Signalpult für Fahrgäste freigegeben werden.';
    menu('📓 Vergessene Bergbahn',line);
  }

  function marker(g,p,name) {
    add(g,pine,p.x,p.y+.8,p.z,.13,1.6,.13);
    const b=new THREE.Mesh(new THREE.PlaneGeometry(4.8,.9),new THREE.MeshBasicMaterial({map:sign(name),side:THREE.DoubleSide}));
    b.position.copy(p).y+=1.6;g.add(b);
  }
  function spot(pos,label,fn){spots.push({pos,label,fn});}
  function building(g,p,kind,w,h,d){
    add(g,kind,p.x,p.y+h/2,p.z,w,h,d);
    add(g,brass,p.x,p.y+h+.15,p.z,w+.75,.3,d+.7);
    for(let y=2;y<h;y+=3.15){
      for(let x=-w/2+1.3;x<w/2;x+=2.8)add(g,light,p.x+x,p.y+y,p.z+d/2+.05,1.45,1.1,.11);
    }
    collider({x:p.x,z:p.z,hw:w/2,hd:d/2,ry:0,top:p.y+h+.3});
  }
  function hall(w,d,material){
    const scene=new THREE.Scene(),colliders=[],spots=[],circles=[],anim=[];
    scene.background=new THREE.Color(0x263344);
    scene.add(new THREE.HemisphereLight(0xd5e9ff,0x785943,1.65));
    add(scene,pine,0,-.2,0,w*2,.4,d*2);
    function wall(x,z,width,depth,height,mat=material){
      add(scene,mat,x,height/2,z,width,height,depth);
      colliders.push({x,z,hw:width/2,hd:depth/2,ry:0,top:height});
    }
    for(const x of [-w,w])wall(x,0,.3,d*2,3.8);
    for(const z of [-d,d])wall(0,z,w*2,.3,3.8);
    return {scene,W:w,D:d,colliders,spots,circles,anim,wall,spawn:new THREE.Vector3(0,0,d-3),exit:new THREE.Vector3(0,0,d-.7),station:new THREE.Vector3(0,-80,0)};
  }
  function inside(s,x,z,label,fn){s.spots.push({pos:new THREE.Vector3(x,0,z),label,fn,act:'lifeAction'});}
  function lodge(level=0) {
    const s=hall(10,13,level===2?blue:pine),name=['Rezeption','Winterrestaurant','Panoramasuite'][level];
    for(const x of [-6,6]){
      s.wall(x,3,3,1.2,.75,level===1?brass:ruby);
      s.wall(x,-4,2.8,2,.5,level===2?snow:pine);
      add(s.scene,light,x,2.4,-12.75,4,1.45,.1);
    }
    inside(s,0,2,level?'🛎️ '+name:'🛎️ Hotelrezeption',()=>hotelDesk(level));
    if(level<2)inside(s,0,-8,'⬆️ Aufzug zur nächsten Etage',()=>lodge(level+1));
    room({id:'alpine_hotel_'+level,name:'Winterhotel · '+name,pos:hotel,ry:0},s,level>0);
  }
  function hotelDesk(level) {
    const d=data(),isOwner=d.business.hotel;
    const options=[
      ['🍽️ Wintermenü ansehen',()=>api.shop('cafe')],
      ['🧳 Nach Junas Gepäck fragen',()=>{
        if(!S.city?.clues?.treasure)return menu('🧳 Fundbüro','Die Rezeption darf die Tasche nur zeigen, wenn du Junas Nachricht vom Kupferstollen mitbringst.',[['Hinweis',hints]]);
        d.clues.ticket=true;record('Junas Fahrkarte zeigt die Reihenfolge Nord, West, Süd.','geschichte');save();
        menu('🎫 Junas Fahrkarte','Auf der Rückseite steht: «Nord, West, Süd». Du findest den Signalraum im alten Stollen am östlichen Pistenrand.');
      }]
    ];
    if(!isOwner)options.push(['Hotel übernehmen · 420’000 🍬',()=>{
      if(d.business.hotel||S.candy<420000)return tell('Für das Hotel brauchst du 420’000 🍬.');
      d.business.hotel={guests:0,supplies:3,day:null};cash(-420000);hotelDesk(level);
    }]);
    else options.push(['Gäste einchecken',()=>{
      const b=d.business.hotel;
      if(!b.supplies)return tell('Bestell frische Wäsche und Frühstück.');
      b.supplies--;b.guests++;cash(4400);hotelDesk(level);
    }],['Frühstück und Wäsche nachbestellen · 900 🍬',()=>{
      const b=d.business.hotel;
      if(S.candy<900||b.supplies>=9)return tell('Dafür brauchst du 900 🍬 und Platz im Lager.');
      b.supplies+=3;cash(-900);hotelDesk(level);
    }]);
    menu('🏨 Winterhotel Silbergrat',isOwner?'Gäste: '+isOwner.guests+' · vorbereitete Zimmer: '+isOwner.supplies:'Die Rezeption nimmt Gäste fürs ganze Skigebiet auf.',options);
  }
  function relicRoom() {
    const c=data().clues;
    if(!c.ticket)return menu('🚧 Signaltunnel','Am Tor ist eine entwertete Fahrkarte abgebildet.',[['Hinweis ansehen',hints]]);
    const s=hall(8,20,blue);
    for(const x of [-.8,.8])add(s.scene,brass,x,.04,-2,.09,.08,34);
    s.wall(-5,-5,1.6,13,2.4,ruby);
    const stations=[['Nord',-4,10],['West',4,-1],['Süd',-4,-11]];
    for(const [name,x,z] of stations){
      add(s.scene,light,x,.45,z,.47,.9,.47);
      inside(s,x,z,'🚦 '+name+'-Hebel',()=>{
        const index=c.switches||0;
        if(c.signal)return tell('Die Signale sind grün.');
        if(stations[index][0]!==name){c.switches=0;save();return tell('Die rote Lampe blinkt. Prüfe Junas Karte.');}
        c.switches=index+1;
        if(c.switches===3){c.signal=true;tell('Alle drei Signale sind grün. Geh zur Werkstatt am Gleisende.');}
        else tell('Signal angenommen.');
        save();
      });
    }
    inside(s,0,-17,'🛠️ Alte Werkstatt öffnen',()=>{
      if(!c.signal)return tell('Stell zuerst die drei Weichen.');
      if(!c.legacy){
        c.legacy=true;record('Junas Lokschlüssel und ihren letzten Brief gefunden.','geschichte');cash(380000);
      }
      menu('🚞 Junas letzte Nachricht','«Ich wusste, dass jemand die Bahn wieder in Gang bringt.» Du kannst die Bahn jetzt für den Ort öffnen.',[
        ['Bahn für alle freigeben',()=>{c.publicRail=true;save();tell('🚞 Die Bergbahn ist wieder in Betrieb.');}],
        ['Schlüssel als Familienschatz behalten',()=>{c.publicRail=false;save();tell('🔑 Der Lokschlüssel kommt in dein Tagebuch.');}]
      ]);
    });
    room({id:'alpine_tunnel',name:'Vergessene Bergbahn',pos:mine,ry:0},s);
  }

  const skiCurve=(lane,z)=>lane.x+Math.sin(z*.023)*lane.offset;
  const nodes=Object.fromEntries(lanes.map(lane=>[lane.id,Array.from({length:9},(_,i)=>-94+i*23).map(z=>at(skiCurve(lane,z),z))]));
  const track=[[0,0],[18,-18],[16,-52],[-8,-65],[-36,-45],[-37,-17],[-26,8],[0,0]].map(([x,z])=>at(107+x,105+z));
  function startStatus(title) {
    status=document.createElement('div');status.className='card';status.style.cssText='position:fixed;bottom:8%;left:50%;transform:translateX(-50%);z-index:30;padding:7px 14px';
    const msg=document.createElement('span'),abort=document.createElement('button');
    msg.textContent=title;abort.className='btn ghost';abort.textContent='Abbrechen';
    abort.onclick=()=>end(false);status.append(msg,abort);
    if(active?.lane){
      const retry=document.createElement('button');
      retry.className='btn ghost';retry.textContent='Neu starten';
      retry.onclick=()=>{const {lane,practice}=active;end(false,true);startSki(lane,practice);};
      status.append(retry);
    }
    document.body.append(status);
  }
  function end(success,quiet=false) {
    const current=active;
    if(!current)return;
    active=null;status?.remove();status=null;
    if(current.lane)api.endRide();
    if(!success)return quiet?undefined:tell('Abgebrochen.');
    if(current.practice)return tell('🎿 Übung beendet · '+current.trick+' Trickpunkte.');
    const d=data(), key=current.lane?.id||'testTrack';
    const seconds=current.elapsed+current.missed*3;
    if(!d.best[key]||seconds<d.best[key]) d.best[key]=seconds;
    if(current.trick>Number(d.bestTricks||0))d.bestTricks=current.trick;
    if(!d.medals[key]){
      d.medals[key]=true;cash(current.lane?.reward||4000);
    }else cash(250);
    tell('🏁 '+seconds.toFixed(1)+' s'+(current.trick?' · '+current.trick+' Trickpunkte':''));
  }
  function startSki(lane,practice=false) {
    if(active||!walking())return;
    if(lane.id==='night')api.night();
    active={lane,practice,elapsed:0,z:practice?-77:-108,side:0,speed:14,jumpTime:0,held:false,gate:0,missed:0,trick:0};
    api.beginRide();
    const p=at(skiCurve(lane,active.z),active.z);
    api.ridePosition(p,Math.PI);
    startStatus(lane.name);
  }
  function slopeMenu() {
    const d=data();
    menu('🎿 Drei Abfahrten','Lenke mit A/D oder Joystick, bremse mit S. Spring auf den markierten Schanzen. Halte in der Luft Sprung oder Vorwärts für einen Salto, lenke für eine Drehung. Jedes verpasste Tor kostet drei Sekunden.',
      [...lanes.map(lane=>[lane.name+(d.best[lane.id]?' · Rekord '+d.best[lane.id].toFixed(1)+' s':''),()=>startSki(lane)]),['🤸 Salti und Landungen üben',()=>startSki(lanes[0],true)]]);
  }
  function trackMenu() {
    menu('🏁 Motoren-Prüfkurs','Melde dich an und fahre mit einem Auto oder Schneetöff in der Reihenfolge durch die Tore. Die Uhr startet am ersten Tor.',[
      ['Prüffahrt anmelden',()=>{
        if(active)return;
        active={elapsed:0,gate:0,missed:0,armedAt:performance.now()};startStatus('🏁 Tor 1 · zuerst einsteigen');
      }],
      ['Zur Fahrzeugverwaltung',()=>api.shop('garage')]
    ]);
  }
  function step(dt,now) {
    const a=active;
    if(!a)return;
    if(!a.lane) {
      if(now-a.armedAt>180000 || !api.outside()){end(false);return;}
      if(a.gate)a.elapsed+=dt;
      if(!api.driving())return;
      const gate=track[a.gate];
      if(position().distanceToSquared(gate)<6.2**2){
        a.gate++;
        if(a.gate===track.length){end(true);return;}
      }
      status.firstChild.textContent='🏁 Tor '+(a.gate+1)+' · '+a.elapsed.toFixed(1)+' s ';
      return;
    }
    if(!api.riding()){end(false);return;}
    const input=api.controls(),lane=a.lane;
    a.elapsed+=dt;a.speed=THREE.MathUtils.lerp(a.speed,input.brake?13:input.forward?29:22,Math.min(1,dt*1.1));
    const before=a.z;
    a.z+=a.speed*dt;
    a.side=THREE.MathUtils.clamp(a.side+input.x*dt*9,-lane.width,lane.width);
    if(input.jump&&!a.held&&!a.jumpTime){
      const ramp=[-62,38,87].some(z=>Math.abs(z-a.z)<5.5);
      a.jumpTime=ramp?.96:.49;a.jumpDuration=a.jumpTime;a.jumpHeight=ramp?2.45:.65;
      a.flip=0;a.spin=0;a.ramp=ramp;
    }
    a.held=input.jump;
    const height=a.jumpTime>0?Math.sin(Math.min(1,a.jumpTime/a.jumpDuration)*Math.PI)*a.jumpHeight:0;
    if(a.jumpTime>0&&a.ramp){
      a.flip+=(input.jump||input.forward?Math.PI*2.15:input.brake?-Math.PI*2.15:0)*dt;
      a.spin+=input.x*dt*Math.PI*2.15;
    }
    a.jumpTime=Math.max(0,a.jumpTime-dt);
    if(a.ramp&&!a.jumpTime){
      a.ramp=false;
      const turns=Math.floor((Math.abs(a.flip)+.45)/(Math.PI*2))+Math.floor((Math.abs(a.spin)+.45)/(Math.PI*2));
      const aligned=angle=>Math.abs(Math.atan2(Math.sin(angle),Math.cos(angle)))<1.1;
      if(aligned(a.flip)&&aligned(a.spin)){a.trick+=100+turns*250;if(turns)tell('🎿 Trick sauber gelandet!');}
      else{a.missed++;a.speed*=.75;tell('🎿 Unsichere Landung · drei Strafsekunden');}
    }
    const x=skiCurve(lane,a.z)+a.side,p=at(x,a.z);
    p.y+=height;
    api.ridePosition(p,Math.PI+input.x*.12+(a.jumpTime?a.spin||0:0),a.jumpTime?a.flip||0:0);
    const gate=nodes[lane.id][a.gate];
    if(gate&&before<gate.z-ALPINE.z&&a.z>=gate.z-ALPINE.z){
      if(Math.abs(p.x-gate.x)>4.6)a.missed++;
      a.gate++;
    }
    status.firstChild.textContent='🎿 '+a.elapsed.toFixed(1)+' s · '+a.missed+' verpasst · '+a.trick+' Punkte ';
    if(a.z>=119)end(true);
  }

  function buildResort() {
    if(models.has('resort'))return models.get('resort');
    const group=new THREE.Group();models.set('resort',group);world.add(group);
    building(group,at(-59,102),ruby,17,10.5,13);
    building(group,at(-12,128),pine,13,5.4,8);
    building(group,at(-12,-113),blue,10,4.5,8);
    building(group,at(72,-84),pine,11,5,10);
    marker(group,base,'Silbergrat · Talstation');
    spot(base,'🚡 Bergbahn nehmen',()=>menu('🚡 Silbergrat','Wähle die Bergstation oder folge Junas alter Linie.',[
      ['Zur Bergstation fahren',()=>{api.commissionCable(0);api.cable(base,top);}],
      ...(data().clues.publicRail?[['Junas Bergbahn nehmen',()=>api.cable(base,mine)]]:[]),
      ['Abfahrten ansehen',()=>{travel(top);slopeMenu();}]
    ]));
    marker(group,top,'Silbergrat · drei Abfahrten');
    spot(top,'🎿 Abfahrt und Schanzen wählen',()=>{api.commissionCable(1);slopeMenu();});
    marker(group,hotel,'Winterhotel Silbergrat');
    spot(hotel,'🏨 Winterhotel betreten',()=>lodge());
    marker(group,mine,'Vergessene Bergbahn');
    spot(mine,'🕯️ Signalstollen betreten',relicRoom);
    marker(group,trackBase,'Motoren-Prüfkurs');
    spot(trackBase,'🏁 Prüffahrt anmelden',trackMenu);
    for(const lane of lanes){
      for(const [i,p] of nodes[lane.id].entries()){
        for(const d of [-1,1]){
          const edge=point(p.x+d*4.4,p.z);
          add(group,i%2?blue:ruby,edge.x,edge.y+.76,edge.z,.13,1.52,.13);
          add(group,i%2?blue:ruby,edge.x,edge.y+1.32,edge.z,.48,.42,.1);
          if(lane.id==='night')add(group,light,edge.x,edge.y+1.72,edge.z,.36,.24,.27);
        }
      }
      for(const z of [-62,38,87]){
        const ramp=at(skiCurve(lane,z),z);
        add(group,blue,ramp.x,ramp.y+.08,ramp.z,4.3,.16,1.4);
      }
    }
    track.slice(0,-1).forEach((p,i)=>marker(group,p,'Prüftor '+(i+1)));
    for(let i=0;i<28;i++){
      const x=-107+(i%4)*8,z=-128+Math.floor(i/4)*37,p=at(x,z);
      const tree=new THREE.Mesh(new THREE.ConeGeometry(2.6+i%3,6+i%4,8),i%2?pine:snow);
      tree.position.copy(p).y+=3;group.add(tree);
    }
    return group;
  }
  function quarter(q) {
    if(models.has(q.id))return models.get(q.id);
    const g=new THREE.Group();models.set(q.id,g);world.add(g);
    const colors={tannenbach:brass,eisfels:blue,lichterhof:ruby,sonnental:snow,gipfelhof:pine};
    const kind=colors[q.id];
    for(const [dx,dz,w,h] of [[-8,-5,8.8,6],[8,-5,9.5,8.8],[0,-14,11,4.8]])building(g,point(q.pos.x+dx,q.pos.z+dz),kind,w,h,6.3);
    marker(g,q.pos,q.name);
    spot(q.pos,'🏘️ '+q.name,()=>{
      const options=[['Angebot im Quartier ansehen',()=>api.shop(q.kind)],['Zum Silbergrat',()=>travel(base)]];
      if(q.id==='sonnental')options.unshift(['Öffentliche Bauten und Freizeitpark',api.council]);
      menu(q.name,q.description,options);
    });
    return g;
  }
  function updateSites(now) {
    if(!api.outside()||now<checkAt)return;
    checkAt=now+420;
    const p=position();
    const nearResort=Math.hypot(p.x-ALPINE.x,p.z-ALPINE.z)<330;
    const g=nearResort?buildResort():models.get('resort');
    if(g)g.visible=nearResort;
    for(const q of quarters){
      const nearby=p.distanceToSquared(q.pos)<150**2;
      const group=nearby?quarter(q):models.get(q.id);
      if(group)group.visible=nearby;
    }
  }
  function near(pos) {
    let found,dist=3.5**2;
    for(const s of spots){
      const d=s.pos.distanceToSquared(pos);
      if(d<dist){dist=d;found=s;}
    }
    return found?{t:'hspot',label:found.label,s:{fn:found.fn}}:null;
  }
  return {atlas,near,tick(now,dt){step(dt,now);updateSites(now);},map:()=>[[base,'Silbergrat'],[hotel,'Winterhotel'],[trackBase,'Motoren-Prüfkurs'],...quarters.map(q=>[q.pos,q.name])]};
}
