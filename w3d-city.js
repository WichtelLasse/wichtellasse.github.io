import * as THREE from './three.min.js';

export function installCity(api) {
  const {S,world,point,add,sign,collider,room,panel,close,save,cash,record,position,move,walking,outside,tell}=api;
  const state=()=>{
    const d=S.city ||= {};
    d.routes ||= {};d.businesses ||= {};d.visits ||= {};d.clues ||= {};
    return d;
  };
  const palette={
    stone:new THREE.MeshStandardMaterial({color:0x3d485d}),
    glass:new THREE.MeshStandardMaterial({color:0x52798d,roughness:.23,metalness:.28}),
    wood:new THREE.MeshStandardMaterial({color:0x81583d}),
    brass:new THREE.MeshStandardMaterial({color:0xc29b63,metalness:.4}),
    road:new THREE.MeshStandardMaterial({color:0x535e74}),
    lamp:new THREE.MeshBasicMaterial({color:0xffd9a2}),
    red:new THREE.MeshStandardMaterial({color:0xa44649}),
    ice:new THREE.MeshStandardMaterial({color:0x92b8c2,roughness:.36})
  };
  const districts=[
    {name:'Nordlicht · Hauptbahnhof', id:'central',x:498,z:-1120},
    {name:'Nordlicht · Westmarkt',id:'market',x:407,z:-1120},
    {name:'Nordlicht · Theaterquartier',id:'theater',x:590,z:-1120},
    {name:'Fährinsel Kupferholm',id:'island',x:1304,z:176}
  ].map(d=>({...d,pos:point(d.x,d.z)}));
  const [central,market,theater,island]=districts;
  const prison=point(510,-1164), tunnelDoor=point(1317,139);
  const businesses=[
    ['studio','Wohnstudio Linde',market,-27,10,140000,'furniture'],
    ['hotel','Hotel Aurora',theater,29,16,280000,'hotel'],
    ['workshop','Werkstatt am Bahnhof',central,22,-25,165000,'workshop'],
    ['fashion','Modehaus Samt',market,22,-24,98000,'fashion'],
    ['tech','Technikpassage',central,-22,13,125000,'tech'],
    ['cafe','Café am Theater',theater,-20,-23,68000,'cafe']
  ];
  const cityObjects=new Map(), spots=[];
  const lantern={id:'lantern',name:'Laternau · Hafen',pos:point(-1100,640)};
  const works=[
    ['air','Flugplatz modernisieren',5000000,['Flugplatz Nordlicht','Flugplatz Laternau']],
    ['metro','U-Bahn-Ausbau',3200000,['Hauptbahnhof','Westmarkt','Theaterquartier']],
    ['cable','Silbergrat-Seilbahn erneuern',2400000,['Talstation','Bergstation']]
  ];
  function cityWorks(){
    if(!S.mayorDown)return tell('Öffentliche Bauaufträge liegen beim Bürgermeisterbüro.');
    const orders=state().works ||= {};
    menu('🏗️ Verkehrsprojekte','Nach dem Bau nimmst du jede Station vor Ort ab. Der Auftrag bleibt im Spielstand erhalten.',works.map(([id,name,cost,stops])=>{
      const order=orders[id];
      const status=order?.paid?'Abgenommen':order?order.readyAt>Date.now()?'Noch '+Math.ceil((order.readyAt-Date.now())/1000)+' s':order.stops.length+'/'+stops.length+' Stationen':'Baupreis '+money(cost);
      return [name+' · '+status,()=>{
        if(order)return menu(name,order.paid?'Das Projekt ist abgeschlossen.':'Nächste Station: '+(stops.find((_,i)=>!order.stops.includes(i))||'alle abgenommen'));
        menu(name,'Bauzeit 60 Sekunden. Danach prüfst du: '+stops.join(', ')+'.',
          [['Für '+money(cost)+' beauftragen',()=>{
            if(orders[id]||!api.spend(cost))return tell('Die Gemeindekasse reicht dafür nicht.');
            orders[id]={readyAt:Date.now()+60000,stops:[]};save();cityWorks();
          }]]);
      }];
    }));
  }
  function commission(id,index){
    const order=state().works?.[id];
    if(!order||order.paid||order.readyAt>Date.now()||order.stops.includes(index))return;
    const project=works.find(item=>item[0]===id);
    order.stops.push(index);
    if(order.stops.length===project[3].length){
      order.paid=true;
      record(project[1]+' abgeschlossen.','geschichte');cash(25000);
      tell('✅ Projekt abgenommen · 25’000 🍬');
    }else{
      save();tell('✅ '+project[3][index]+' abgenommen · '+order.stops.length+'/'+project[3].length);
    }
  }
  const nightStop={id:'deep',name:'Tiefenstadt · Endstation',pos:central.pos};
  const story=()=>state().deep ||= {};
  const fortune=10_000_000_000;
  const endings={
    private:['Privat behalten',fortune,0],
    share:['Mit der Stadt teilen',fortune/2,fortune/2],
    rebuild:['Tiefenstadt wieder aufbauen',0,0]
  };
  function askBommel(){
    if(!story().testimony){
      story().testimony=true;
      record('Bommel verrät, dass beide Familien die Tiefenstadt beschützt haben.','geschichte');
      save();
    }
    menu('🎩 Bommels Geständnis','«Deine Familie hielt die Züge am Laufen. Meine bewachte die Kasse. Als der Tunnel einstürzte, schloss mein Vater die letzte Station. Im Palast liegt der alte Plan. Findest du ihn, dann fahr nachts zur durchgestrichenen Station.»');
  }
  function palacePlan(){
    if(!story().testimony)return tell('Auf dem Plan fehlt die Legende. Bommel könnte sie kennen. Besuche ihn in der Stadtwache Nordlicht.');
    story().plan=true;save();
    menu('🗺️ Der gestrichene Halt','Auf der Rückseite steht: «22 Uhr bis 5 Uhr · Nordlicht Hauptbahnhof · Wartungszug». Drei Messingplaketten öffnen den Tresor.');
  }
  function deepGuide(){
    const d=story();
    const steps=[
      !S.mayorDown?'Besiege zuerst Bommel und übernimm den Palast.':'Besuche Bommel in der Stadtwache Nordlicht. Frag nach den zwei Familien.',
      'Untersuche im Palast den alten U-Bahn-Plan rechts neben dem Bücherregal.',
      'Geh in die U-Bahn am Hauptbahnhof Nordlicht. Zwischen 22 und 5 Uhr fährt der Wartungszug.',
      'Geh am Bahnsteig geradeaus durch die blaue Wartungstür. Links im alten Laden liegt die erste Messingplakette.',
      'Geh rechts zum beleuchteten Siedlungshaus und sprich mit Ada.',
      'Der Tresor liegt ganz hinten hinter dem Siedlungshaus.'
    ];
    const next=d.ending?'Deine Entscheidung: '+endings[d.ending][0]:steps[!d.testimony?0:!d.plan?1:!d.arrived?2:!d.shop?3:!d.ada?4:5];
    menu('🕯️ Das Geheimnis unter der Stadt','10 Milliarden Zuckerstangen · '+next);
  }
  function collectDeep(ending){
    const d=story(), result=endings[ending];
    if(d.ending||!d.shop||!d.ada||!d.arrived||!result)return;
    d.ending=ending;
    if(ending==='rebuild')d.rebuildBudget=fortune;
    if(result[2])api.fundCity(result[2]);
    if(result[1])cash(result[1]);
    record('Der Tresor der Tiefenstadt ist offen: '+result[0]+'.','geschichte');
    save();
    tell('🗝️ '+result[0]+(result[1]?' · '+money(result[1]):' · Die Sanierung ist finanziert.'));
  }
  function enterDeep(){
    const d=story();
    if(!d.plan)return;
    d.arrived=true;save();
    const space=interior(12,23,0x111827);
    const blue=new THREE.MeshStandardMaterial({color:0x175898});
    space.wall(-8,10,8,.5,palette.stone,3);
    space.wall(8,10,8,.5,palette.stone,3);
    const door=add(space.scene,blue,0,1.5,10,3,3,.25);
    const barrier={x:0,z:10,hw:1.5,hd:.28,ry:0};space.colliders.push(barrier);
    inside(space,0,12,'🚪 Blaue Wartungstür',()=>{
      door.position.y=4;
      const index=space.colliders.indexOf(barrier);if(index>=0)space.colliders.splice(index,1);
      tell('Links steht der verlassene Laden. Rechts leuchtet Adas Haus.');
    });

    for(const [x,z,w,material] of [[-7,0,6,palette.wood],[7,-7,6,blue],[0,-19,7,palette.brass]]){
      add(space.scene,material,x,1.5,z,w,3,.45);
      add(space.scene,palette.lamp,x,2.35,z+.26,w*.6,.4,.07);
    }
    if(d.ending==='rebuild'){
      for(const x of [-7,0,7])for(const z of [-12,-4,4])add(space.scene,palette.lamp,x,3,z,1,.15,1);
    }
    const ada=api.person({coat:'coatBlue',hat:0xc58a43,female:true});
    ada.position.set(7,0,-5);space.scene.add(ada);
    inside(space,-7,1.6,'🔍 Versiegelte Ladenschublade',()=>{
      d.shop=true;save();tell('Messingplakette: «Wer unten bleibt, hält das Licht am Brennen.»');
    });
    inside(space,7,-3.5,'💬 Mit Ada am Siedlungshaus sprechen',()=>{
      d.ada=true;save();menu('💬 Ada','«Meine Grossmutter hat diese Plakette für deine Familie aufgehoben. Im Tresorhaus liegen Baupläne. Wir könnten die Siedlung wieder ans Stromnetz anschliessen.»');
    });
    inside(space,0,-17,'🔐 Tresorhaus',()=>{
      if(d.ending)return deepGuide();
      if(!d.shop||!d.ada)return tell('Am Schloss fehlen die Plaketten aus dem Laden und von Ada.');
      menu('💎 10 Milliarden Zuckerstangen','Die dritte Plakette steckt bereits im Schloss. Was soll mit dem Schatz passieren?',
        Object.entries(endings).map(([id,[label]])=>[label,()=>{collectDeep(id);if(id==='rebuild'){for(const x of [-7,0,7])add(space.scene,palette.lamp,x,3,-12,1,.15,1);}}]));
    });
    room({id:'deep_city',name:nightStop.name,pos:central.pos,ry:0},space);
  }
  let lastTick=0;
  const money=n=>n.toLocaleString('de-CH')+' 🍬';

  function menu(title,text,choices=[]) {
    const p=panel(`<h2>${title}</h2><p class="say">${text}</p><div class="shop">${choices.map(([label],i)=>`<button class="buy" data-city="${i}">${label}</button>`).join('')}</div><button class="btn ghost" data-close>Schliessen</button>`);
    p.addEventListener('click',e=>{
      const b=e.target.closest('[data-city]');
      if(!b)return;
      const [,fn]=choices[+b.dataset.city];
      close();fn();
    });
    return p;
  }

  function travel(destination) {
    if(!walking()) return tell('Geh zuerst zu Fuss nach draussen.');
    const district=districts.find(d=>d.pos===destination);
    if(district) build(district);
    move(destination,0);
  }
  function explorer() {
    menu('🏙️ Nordlicht und Kupferholm','Am Hauptbahnhof kommst du ins Stadtzentrum. Auf Kupferholm liegt ein alter Stollen. Dort beginnt die Suche nach dem Familienschatz.',[
      ['🚉 Zum Hauptbahnhof',()=>travel(central.pos)],
      ['⛴️ Zur Fährinsel Kupferholm',()=>travel(island.pos)],
      ['⛴️ Nach Laternau',()=>travel(lantern.pos)],
      ['🕯️ Das Geheimnis unter der Stadt',deepGuide],
      ...(S.mayorDown?[['🏗️ Verkehrsprojekte im Rathaus',cityWorks]]:[]),
      ['🏠 Zurück ins Wichteldorf',()=>travel(api.home())],
      ['📓 Hinweise zu Bommels Geschichte',hints],
      ['🏗️ Freien Stadtbau planen',planning]
    ]);
  }
  function hints() {
    const d=state();
    const steps=!S.mayorDown?'Besiege Bommel. Danach kannst du ihn an der Stadtwache im Hauptbahnhof-Quartier besuchen.':
      !d.clues.family?'Frag Bommel in der Stadtwache nach seiner Schwester.':
      !d.clues.map?'Am Leuchtturm auf Kupferholm liegt die gesuchte Tunnelkarte.':
      !d.clues.treasure?'Betritt den Stollen. Achte auf die roten Warnstreifen an den Lichtschranken. Ausweichbuchten liegen abwechselnd rechts, links und rechts.':
      'Du hast den Familienschatz geborgen.';
    menu('📓 Dein Hinweis',steps);
  }

  const plans=[
    ['kiosk','Pavillon und Kiosk',28000,'cafe',palette.red],
    ['lounge','Stadtlounge',55000,'furniture',palette.glass],
    ['lab','Kleine Technikwerkstatt',72000,'tech',palette.stone]
  ];
  const placed=new Set();
  function planning() {
    if(!walking())return tell('Wähle einen Platz, während du draussen zu Fuss bist.');
    const me=position();
    const d=districts.slice(0,3).find(a=>Math.abs(me.x-a.x)<39 && me.z>a.z+35 && me.z<a.z+77);
    if(!d)return menu('🏗️ Freie Bauzone','Geh hinter die Hochhäuser auf die freie Fläche südlich einer U-Bahn-Station. Die Strasse und der Flugplatz bleiben frei.');
    const x=Math.round(me.x/3)*3,z=Math.round(me.z/3)*3,pos=point(x,z);
    if(d===central&&x>505)return tell('Die Startbahn muss frei bleiben. Wähle die andere Strassenseite.');
    if(!api.siteClear(pos) || z>d.z+66)return tell('Hier ist zu wenig Platz. Geh etwas weiter auf die freie Fläche.');
    const dstate=state();
    dstate.builds ||= [];
    if(dstate.builds.length>=18)return tell('Alle 18 freien Bauaufträge sind bereits vergeben.');
    if(dstate.builds.some(b=>Math.hypot(x-b.x,z-b.z)<13))return tell('Zwischen zwei Gebäuden braucht es mindestens 13 Meter Abstand.');
    menu('🏗️ Gebäude platzieren','Das Gebäude wird am nächstgelegenen 3-Meter-Rasterpunkt aufgestellt.',plans.map((plan,index)=>[plan[1]+' · '+money(plan[2]),()=>{
      const commit=(civic)=>{
        if(dstate.builds.some(b=>Math.hypot(x-b.x,z-b.z)<13))return;
        if(civic?!api.spend(plan[2]):S.candy<plan[2])return tell('Die gewählte Kasse reicht dafür nicht.');
        const order={id:x+'_'+z,x,z,district:d.id,type:index};
        dstate.builds.push(order);
        if(civic)save();else cash(-plan[2]);
        addBuild(build(d),order);
        tell(plan[1]+' fertig. Der Eingang ist auf der Südseite.');
      };
      menu(plan[1],'Womit willst du den Bau bezahlen?', [['Privatkonto',()=>commit(false)],...(S.mayorDown?[['Gemeindekasse',()=>commit(true)]]:[])]);
    }]));
  }
  function addBuild(group,b) {
    if(placed.has(b.id))return;
    const plan=plans[b.type];
    if(!plan)return;
    placed.add(b.id);
    const [,name,,kind,mat]=plan,pos=point(b.x,b.z),door=point(b.x,b.z+5.7);
    tower(group,pos,mat,b.type===0?1:2,8,8);
    marker(group,door,name);
    action(door,'🚪 '+name+' betreten',()=>{
      const space=interior(6,7);
      space.wall(-3,-2,2.4,1.3,mat,1.1);
      space.wall(3,-2,2.4,1.3,mat,1.1);
      inside(space,0,-2,'🛍️ Angebot ansehen',()=>api.shop(kind));
      room({id:'city_plot_'+b.id,name,pos:door,ry:0},space);
    });
  }

  function marker(group,pos,label) {
    add(group,palette.wood,pos.x,pos.y+.9,pos.z,.16,1.8,.16);
    const board=new THREE.Mesh(new THREE.PlaneGeometry(4,1),new THREE.MeshBasicMaterial({map:sign(label),side:THREE.DoubleSide}));
    board.position.copy(pos).y+=1.65;
    group.add(board);
  }
  function pointOf(d,x,z){return point(d.x+x,d.z+z);}
  function action(pos,label,fn) {spots.push({pos,label,fn});}
  function tower(group,pos,style,floors,w=13,depth=11) {
    const height=floors*3.1;
    add(group,style,pos.x,pos.y+height/2,pos.z,w,height,depth);
    for(let i=1;i<=floors;i++){
      const y=pos.y+i*3.1-1.25;
      const window=i%3?palette.glass:palette.lamp;
      for(const z of [-1,1]) add(group,window,pos.x,y,pos.z+z*(depth/2+.02),w-.9,1.4,.05);
      for(const x of [-1,1]) add(group,window,pos.x+x*(w/2+.02),y,pos.z,.05,1.4,depth-1);
    }
    add(group,palette.brass,pos.x,pos.y+height+.23,pos.z,w+.7,.46,depth+.65);
    collider({x:pos.x,z:pos.z,hw:w/2,hd:depth/2,ry:0,top:pos.y+height+.46});
  }
  function interior(width,depth,backdrop=0x202938) {
    const scene=new THREE.Scene(), colliders=[], anim=[], spots=[];
    scene.background=new THREE.Color(backdrop);
    scene.fog=new THREE.Fog(backdrop,22,85);
    scene.add(new THREE.HemisphereLight(0xd4eaff,0x786451,1.55));
    add(scene,palette.road,0,-.21,0,width*2,.42,depth*2);
    function wall(x,z,w,d,material=palette.stone,h=3.3){
      add(scene,material,x,h/2,z,w,h,d);colliders.push({x,z,hw:w/2,hd:d/2,ry:0,top:h});
    }
    for(const x of [-width,width])wall(x,0,.36,depth*2);
    for(const z of [-depth,depth])wall(0,z,width*2,.36);
    return {scene,colliders,anim,spots,circles:[],W:width,D:depth,wall,spawn:new THREE.Vector3(0,0,depth-3),exit:new THREE.Vector3(0,0,depth-.7),station:new THREE.Vector3(0,-80,0)};
  }
  function inside(space,x,z,label,fn){
    space.spots.push({pos:new THREE.Vector3(x,0,z),label,act:'lifeAction',fn});
  }

  function subway(d) {
    const space=interior(6,17,0x252935);
    space.wall(-4.7,-1,2,18,palette.red,2.7);
    for(let z=-8;z<=7;z+=3) add(space.scene,palette.lamp,-3.65,1.77,z,.12,.46,1.12);
    for(const x of [-1.1,1.1])add(space.scene,palette.brass,x,.035,-7,.1,.07,19);
    inside(space,-2.4,2,'📝 U-Bahn-Station abnehmen',()=>commission('metro',districts.indexOf(d)));
    inside(space,1.6,-5,'🚇 U-Bahn nehmen',()=>{
      const stops=districts.slice(0,3).filter(a=>a!==d).map(a=>[a.name,()=>metroRide(d,a)]);
      if(d===central&&story().plan)stops.push(['🕯️ Wartungszug zur Tiefenstadt',()=>{
        if(api.hour()>=5&&api.hour()<22)return tell('Der Wartungszug fährt von 22 bis 5 Uhr.');
        metroRide(d,nightStop);
      }]);
      menu('🚇 Linie N','Wähle eine Station.',stops);
    });
    room({id:'city_metro_'+d.id,name:'U-Bahn · '+d.name,pos:d.pos,ry:0},space);
  }

  function metroRide(from,to) {
    const space=interior(4.8,12,0x171e2a);
    let elapsed=0,arrived=false;
    const streaks=[];
    for(const side of [-1,1])for(let z=-8;z<=8;z+=4){
      space.wall(side*3.6,z,1.24,2.6,palette.red,.68);
      const window=add(space.scene,palette.glass,side*4.61,2,z,.07,1.1,2.9);
      streaks.push({window,z,side});
    }
    const watch=new THREE.Mesh(new THREE.PlaneGeometry(4,.9),new THREE.MeshBasicMaterial({map:sign(to.name)}));
    watch.position.set(0,2.2,-11.65);space.scene.add(watch);
    inside(space,0,-9.8,'🚪 Am Bahnsteig aussteigen',()=>{
      if(!arrived)return tell('Die Bahn fährt noch. Warte bis zur Durchsage.');
      api.leave(()=>{state().routes[from.id+'-'+to.id]=true;save();if(to===nightStop)enterDeep();else travel(to.pos);});
    });
    space.anim.push((t,dt)=>{
      if(arrived)return;
      elapsed+=dt;
      for(const {window,z,side} of streaks)window.material=Math.sin(t*20+z*.4+side)>0?palette.glass:palette.stone;
      if(elapsed>=7){
        arrived=true;
        for(const {window} of streaks)window.material=palette.lamp;
        tell('🚇 '+to.name+' erreicht. Steig an der vorderen Tür aus.');
      }
    });
    room({id:'city_metro_ride',name:'Linie N · '+to.name,pos:from.pos,ry:0},space);
  }

  const missingCarriage=point(564,-1148);
  function inspectCarriage() {
    const c=state().clues;
    if(!c.treasure)return menu('🚃 Abstellgleis','Auf dem Wagen ist dasselbe Mondzeichen wie auf Junas Brief. Beginne bei der Stadtwache und suche zuerst ihren Familienschatz.');
    if(api.hour()>=5&&api.hour()<21) return menu('🚃 Abstellgleis','Am Abstellgleis steht ein leerer Bahnsteig. Laut Junas Fahrkarte kommt der verschollene Wagen nur nach 21 Uhr.');
    const space=interior(5,17,0x211e31);
    const clues=[
      ['Kofferfach',8,'Im Fach liegt ein Schlüssel mit der Zahl 7.'],
      ['Fahrplan',0,'Der letzte Halt ist Theaterquartier. Der Wagen fuhr nie bis zum Nordhafen.'],
      ['Posttasche',-8,'Der Absender ist Juna. Im Brief steht, dass sie für die Reisenden einen sicheren Halt gesucht hat.']
    ];
    for(const [label,z,text] of clues){
      space.wall(-3.4,z,1.4,2.7,palette.red,.75);
      inside(space,-2,z,'🔎 '+label,()=>{
        (c.carriageNotes||={})[label]=true;save();
        menu(label,text);
      });
    }
    inside(space,0,-13,'📮 Verschlossenes Postfach öffnen',()=>{
      if(c.carriageEnding)return menu('🚃 Der verschwundene Waggon','Die Briefe sind übergeben.');
      if(!clues.every(([label])=>c.carriageNotes?.[label]))return menu('🔒 Postfach','Untersuche Kofferfach, Fahrplan und Posttasche.');
      menu('📮 Welches Postfach passt zum Schlüssel?','Am Schloss stehen drei Zahlen.',[
        ['Fach 4',()=>tell('Der Schlüssel passt hier nicht.')],
        ['Fach 7',()=>menu('✉️ Junas Briefe','Wem sollen die Briefe gehören?',[
          ['An die Familien zurückgeben',()=>finishCarriage('families')],
          ['Dem Museum für eine Ausstellung geben',()=>finishCarriage('museum')]
        ])],
        ['Fach 9',()=>tell('Der Schlüssel passt hier nicht.')]
      ]);
    });
    room({id:'city_missing_carriage',name:'Der verschwundene Waggon',pos:missingCarriage,ry:0},space);
  }
  function finishCarriage(ending){
    const c=state().clues;
    if(c.carriageEnding)return;
    c.carriageEnding=ending;
    record(ending==='museum'?'Junas Briefe wurden dem Museum übergeben.':'Junas Briefe gingen an die Familien zurück.','geschichte');
    cash(420000);
    menu('✅ Der verschwundene Waggon','Der Dank der Reisenden bringt dir 420’000 Zuckerstangen. Besuche später noch einmal den Bahnsteig.');
  }

  function cityGuard() {
    const d=state();
    if(!S.mayorDown) return menu('🔒 Stadtwache','Der Besuchsraum ist geschlossen. Bommel wurde noch nicht festgenommen.');
    const space=interior(7,10);
    space.wall(0,-4,9,.3,palette.glass,3);
    const model=api.person({coat:'coatRed',hat:0x292132,beard:true});
    model.position.set(0,0,-5.7);space.scene.add(model);
    inside(space,0,-2.4,'💬 Mit Bommel sprechen',()=>menu('🎩 Bommel','«Meine Schwester Juna wartete im Stollen auf Kupferholm. Ich habe geschwiegen, weil ich dachte, ich hätte die Flucht ausgelöst. Wenn du ihre Karte findest, bring ihren Namen zurück ans Licht.»',[
      ['Nach den beiden Hüterfamilien fragen',askBommel],
      ['Nach dem Versteck der Karte fragen',()=>{
        if(!d.clues.family){d.clues.family=true;record('Bommel erzählt, was seiner Schwester Juna passiert ist.','geschichte');save();}
        menu('🗝️ Bommels Hinweis','«Schau im Leuchtturm unter das alte Messingfernrohr.»');
      }]
    ]));
    room({id:'city_watch',name:'Stadtwache Nordlicht',pos:prison,ry:0},space);
  }
  function mapRoom(pos) {
    const space=interior(7,10,0x1a3540);
    space.wall(-3.8,-4,2.9,1,palette.brass,1.1);
    inside(space,-3.8,-2.6,'🔭 Messingfernrohr untersuchen',()=>{
      if(!state().clues.family) return menu('🔭 Leuchtturm','Unter dem Fernrohr ist eine Schublade. Jemand hat ein B in den Griff geritzt.',[['Hinweis ansehen',hints]]);
      state().clues.map=true;save();
      menu('🗺️ Junas Tunnelkarte','Sie zeigt drei Ausweichbuchten: rechts, links, rechts. Ihre Notiz endet mit «Mond vor Stern».');
    });
    room({id:'city_lighthouse',name:'Leuchtturm Kupferholm',pos,ry:0},space);
  }
  function enterTunnel() {
    const clue=state().clues;
    if(!clue.map) return menu('🔒 Kupferstollen','Die Tür hat ein Kartensiegel.',[['Hinweis ansehen',hints]]);
    const space=interior(9,26,0x303044);
    let hurtUntil=0;
    const gates=[11,0,-11].map((z,i)=>{
      const side=i%2?-1:1;
      const bar=add(space.scene,palette.red,-side*2,1,z,13,.32,.24);
      add(space.scene,palette.lamp,side*6.9,.07,z,3,.13,3.8);
      return {z,side,bar};
    });
    space.anim.push(t=>{
      for(const [i,g] of gates.entries()){
        const cycle=(t+i*.8)%4;
        g.bar.visible=cycle>1.3;
        g.bar.material=g.bar.visible&&cycle<2?palette.lamp:palette.red;
        const p=position();
        if(cycle>2 && Math.abs(p.z-g.z)<.48 && p.x*g.side<4.7 && p.y<1.4 && t>hurtUntil && api.inside()){
          hurtUntil=t+1.2;move(space.spawn,0);
          tell('⚠️ Lichtschranke ausgelöst. Nutze die beleuchteten Ausweichbuchten.');
          break;
        }
      }
    });
    inside(space,0,-22,'🔐 Junas Tresor',()=>{
      if(clue.treasure) return menu('💎 Junas Tresor','Juna hat die Briefe zurückbekommen. Der Tresor ist leer.');
      menu('🔐 Zwei Zeichen','Auf dem Deckel sind ein Mond und ein Stern eingeritzt.',[
        ['🌙 Mond, dann Stern',()=>{
          if(clue.treasure)return;
          clue.treasure=true;record('Junas Briefe und den Familienschatz aus Kupferholm geborgen.','geschichte');
          cash(250000);menu('💎 Junas Familienschatz','Du findest 250’000 Zuckerstangen. Auf Junas Brief steht: «Du darfst neu anfangen, Bommel.»');
        }],
        ['⭐ Stern, dann Mond',()=>menu('🔐 Der Tresor bleibt zu','Die richtige Reihenfolge steht auf Junas Karte.')]
      ]);
    });
    room({id:'city_copper',name:'Kupferstollen',pos:tunnelDoor,ry:0},space);
  }

  function business(entry) {
    const [id,name,d,x,z,cost,kind]=entry, door=pointOf(d,x,z+8);
    const floor=(level=0)=>{
      const space=interior(kind==='hotel'?11:9,14);
      const mats={hotel:palette.brass,furniture:palette.wood,workshop:palette.road,fashion:palette.red,tech:palette.glass,cafe:palette.wood};
      const styles={
        hotel:['Rezeption','Gästelounge','Panoramasuite'],
        furniture:['Wohnstudio','Schlafzimmer-Ausstellung','Designer-Lounge'],
        workshop:['Werkbank','Lackierstudio','Motorenlager'],
        fashion:['Wintermode','Festmode','Anprobe'],
        tech:['Elektronik','Vorführraum','Reparaturservice'],
        cafe:['Kaffeebar','Backstube','Dachlounge']
      };
      for(const side of [-1,1])for(let i=0;i<3;i++){
        const xx=side*(space.W-2.5),zz=5-i*5;
        space.wall(xx,zz,2.5,kind==='workshop'?2.6:1.55,mats[kind],level===1?1.4:.76);
        if(kind==='tech'||kind==='workshop')add(space.scene,palette.glass,xx,1.45,zz,.92,.65,.08);
        if(kind==='fashion')add(space.scene,palette.brass,xx,1.55,zz,2,.09,.13);
        if(kind==='hotel'||kind==='cafe')add(space.scene,palette.lamp,xx,2.65,zz,.55,.33,.55);
      }
      inside(space,0,4,'🛎️ '+styles[kind][level],()=>{
        const d=state(), own=d.businesses[id];
        const choices=[['Angebot ansehen',()=>api.shop(kind)]];
        if(!own)choices.push(['Betrieb übernehmen · '+money(cost),()=>{
          if(d.businesses[id])return;
          if(S.candy<cost)return tell('Dafür fehlen dir Zuckerstangen.');
          d.businesses[id]={last:Date.now(),stock:1,served:0};cash(-cost);tell('Du führst jetzt '+name+'.');
        }]);
        else {
          choices.push(['Kunden bedienen · '+(own.stock?'Vorrat verfügbar':'kein Vorrat'),()=>{
            if(!own.stock)return tell('Bestelle zuerst eine neue Lieferung.');
            own.stock--;own.served++;cash(2100+Math.min(own.served,20)*120);tell('Auftrag abgeschlossen.');
          }],['Drei Lieferungen bestellen · 900 🍬',()=>{
            if(S.candy<900 || own.stock>=9)return tell('Du brauchst 900 🍬 und Platz im Lager.');
            own.stock+=3;cash(-900);
          }],['Tagesumsatz abholen',()=>{
            const hours=Math.min(24,Math.floor((Date.now()-own.last)/3600000));
            if(!hours)return tell('Der nächste Umsatz wird nach einer Stunde fällig.');
            own.last+=hours*3600000;cash(hours*1600);
          }]);
        }
        menu(name,own?'Bestellungen: '+own.stock+' · Kunden bedient: '+own.served:'Du kannst hier einkaufen oder den Betrieb selbst führen.',choices);
      });
      if(level<2)inside(space,0,-8,'⬆️ Aufzug · '+styles[kind][level+1],()=>floor(level+1));
      room({id:'city_'+id+'_'+level,name:name+' · '+styles[kind][level],pos:door,ry:0},space,level>0);
    };
    return {door,enter:()=>floor()};
  }

  function build(d) {
    if(cityObjects.has(d.id))return cityObjects.get(d.id);
    const g=new THREE.Group();
    cityObjects.set(d.id,g);world.add(g);
    if(d===island){
      const sea=new THREE.Mesh(new THREE.CircleGeometry(113,64),new THREE.MeshStandardMaterial({color:0x326e8c,roughness:.35,metalness:.2}));
      sea.rotation.x=-Math.PI/2;sea.position.set(1305,20.4,169);g.add(sea);
      const beacon=pointOf(d,-19,-16);
      tower(g,pointOf(d,-19,-22),palette.red,5,6,6);
      const light=add(g,palette.lamp,d.x-19,beacon.y+16.5,d.z-22,4,1.4,4);
      light.rotation.y=Math.PI/4;
      marker(g,beacon,'Leuchtturm');action(beacon,'🔭 Leuchtturm betreten',()=>mapRoom(beacon));
      marker(g,tunnelDoor,'Kupferstollen');action(tunnelDoor,'🕯️ Kupferstollen betreten',enterTunnel);
      const pier=pointOf(d,0,5);
      marker(g,pier,'Fähre nach Nordlicht');action(pier,'⛴️ Fähre nach Nordlicht',()=>travel(central.pos));
      for(const [x,z] of [[-31,9],[25,-4],[7,19]])tower(g,pointOf(d,x,z),palette.wood,2,8,7);
      return g;
    }
    marker(g,d.pos,'U-Bahn · '+d.name.split(' · ')[1]);action(d.pos,'🚇 U-Bahn betreten',()=>subway(d));
    const street=pointOf(d,0,4);
    add(g,palette.road,street.x,street.y+.04,street.z,90,.08,5.8);
    for(let i=-4;i<=4;i++){
      const p=pointOf(d,i*9,4);
      add(g,palette.brass,p.x,p.y+.14,p.z,1.5,.045,.12);
    }
    for(const [x,z,levels] of [[-33,-12,6],[-34,29,8],[-13,-33,10],[0,29,7],[32,30,9],[37,-14,5]]){
      tower(g,pointOf(d,x,z),levels%2?palette.stone:palette.glass,levels,9+levels%3,10);
    }
    for(const e of businesses.filter(item=>item[2]===d)){
      const [,, ,x,z,,kind]=e;
      const {door,enter}=business(e);
      tower(g,pointOf(d,x,z),kind==='tech'?palette.glass:kind==='fashion'?palette.red:palette.stone,kind==='hotel'?12:kind==='workshop'?2:4,12,11);
      marker(g,door,e[1]);action(door,'🚪 '+e[1]+' betreten',enter);
    }
    if(d===central){
      const terminal=pointOf(d,19,47), runway=pointOf(d,19,58);
      tower(g,pointOf(d,19,40),palette.glass,2,13,10);
      marker(g,terminal,'Flugplatz Nordlicht');
      const strip=new THREE.Group();
      for(let i=0;i<9;i++){
        const p=pointOf(d,19,59+i*4.5);
        add(strip,palette.road,p.x,p.y+.06,p.z,11,.12,4.55);
        add(strip,palette.lamp,p.x,p.y+.14,p.z,.24,.035,1.3);
      }
      g.add(strip);action(terminal,'✈️ Flugplatz Nordlicht',()=>{commission('air',0);api.aircraft(runway);});
      tower(g,point(510,-1171),palette.stone,3,12,10);
      marker(g,prison,'Stadtwache');action(prison,'🔒 Stadtwache betreten',cityGuard);
      const ferry=pointOf(d,-9,12);
      marker(g,ferry,'Fähren zu den Inseln');action(ferry,'⛴️ Fähren zu den Inseln',()=>menu('⛴️ Ab Nordlicht','Wähle deine Fähre.',[
        ['Kupferholm · Leuchtturm und Stollen',()=>travel(island.pos)],
        ['Laternau · Hafen und Flugplatz',()=>travel(lantern.pos)]
      ]));
    }
    if(d===theater){
      const letters=pointOf(d,-26,-27);
      marker(g,missingCarriage,'Abstellgleis 7');
      action(missingCarriage,'🚃 Abstellgleis 7 untersuchen',inspectCarriage);
      marker(g,letters,'Junas Briefe');
      action(letters,'✉️ Nach den Briefen fragen',()=>{
        const outcome=state().clues.carriageEnding;
        menu('✉️ Junas Briefe',outcome==='museum'?'Am Bahnsteig hängen Reproduktionen der Briefe und die Einladung ins Museum.':outcome==='families'?'Die Familien haben ihre Briefe zurück. Am Bahnsteig haben sie Blumen niedergelegt.':'Am Abstellgleis wartet bis heute eine verschlossene Posttasche.');
      });
    }
    for(const [index,n] of ['Sina','Timo','Yara'].entries()){
      const npc=api.person({coat:['coatRed','coatBlue','coatGreen'][index],hat:0x907764,female:index!==1});
      g.add(npc);
      const p=pointOf(d,-7+index*7,12);
      const text=['Tagsüber bin ich im Laden. Nach Feierabend gehe ich über den Markt nach Hause.','Ich nehme die U-Bahn zur Arbeit. Am Abend gehe ich gern ins Café.','Mein Zuhause ist zwei Strassen vom Bahnhof entfernt.'];
      action(npc.position,'💬 Mit '+n+' reden',()=>{
        const key=d.id+index;
        if(!state().visits[key]){state().visits[key]=true;save();}
        menu(n,text[index]);
      });
      npc.position.copy(p);npc.userData.resident={index,p};
    }
    for(const order of state().builds||[])if(order.district===d.id)addBuild(g,order);
    return g;
  }

  function buildLantern(){
    const g=new THREE.Group();world.add(g);
    const p=lantern.pos;
    const runway=point(p.x-17,p.z+44);
    for(const [x,z,color] of [[-14,14,palette.red],[15,16,palette.wood],[22,-12,palette.glass]]){
      tower(g,point(p.x+x,p.z+z),color,2,8,8);
    }
    marker(g,p,'Laternau · Fähre');
    action(p,'⛴️ Fähre zurück nach Nordlicht',()=>travel(central.pos));
    marker(g,runway,'Flugplatz Laternau');
    action(runway,'✈️ Flugplatz Laternau',()=>{commission('air',1);api.aircraft(runway);});
    for(let i=-4;i<=4;i++){
      const strip=point(runway.x,runway.z+i*5);
      add(g,palette.road,strip.x,strip.y+.04,strip.z,8,.08,5);
      add(g,palette.lamp,strip.x,strip.y+.09,strip.z,.2,.035,2.1);
    }
    return g;
  }
  let lanternWorld;
  function tick(now) {
    const byIsland=outside()&&position().distanceToSquared(lantern.pos)<210**2;
    if(byIsland&&!lanternWorld)lanternWorld=buildLantern();
    if(lanternWorld)lanternWorld.visible=byIsland;
    if(!outside()||now-lastTick<450)return;
    lastTick=now;
    const me=position(),hour=api.hour();
    for(const d of districts){
      const visible=me.distanceToSquared(d.pos)<230**2;
      const g=visible?build(d):cityObjects.get(d.id);
      if(!g)continue;
      g.visible=visible;
      if(!visible)continue;
      for(const npc of g.children){
        const r=npc.userData.resident;
        if(!r)continue;
        const offset=hour<7||hour>=21?21:hour>=17?13:-7;
        const z=r.p.z+offset+Math.sin(now/6000+r.index)*3;
        npc.position.copy(point(r.p.x,z));
        npc.rotation.y=offset<0?Math.PI:0;
      }
    }
  }
  function near(pos) {
    let found,dist=10.5;
    for(const s of spots){
      const d=pos.distanceToSquared(s.pos);
      if(d<dist){dist=d;found=s;}
    }
    return found?{t:'hspot',label:found.label,s:{fn:found.fn}}:null;
  }
  return {explorer,hints,tick,near,deepGuide,palacePlan,cityWorks,commission,map:()=>[...districts,lantern].map(d=>[d.pos,d.name])};
}
