export function installGuide(api) {
  const { S, panel, close, save, places, park, orderPark, visitPark, toast }=api;
  const recent=()=>S.guideRecent || [];
  const normalize=value=>value.toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu,'').replace(/ß/g,'ss');
  function remember(id){
    S.guideRecent=[id,...recent().filter(x=>x!==id)].slice(0,4);
    save();
  }
  function mark(place){
    if(!place.pos)return;
    S.guideTarget=place.id;
    remember(place.id);close();toast('📍 Markiert: '+place.name);
  }
  function open(place){
    remember(place.id);
    if(place.id==='park')return parkPanel();
    const p=panel(`<h2>${place.name}</h2><p class="say">${place.description}</p><div class="shop">${place.pos?'<button class="buy" data-guide-mark>📍 Markieren</button>':''}${place.travel?'<button class="buy" data-guide-travel>➡️ Hinreisen</button>':''}</div><button class="btn ghost" data-guide-back>Zur Ortssuche</button><button class="btn ghost" data-close>Zu</button>`);
    p.querySelector('[data-guide-mark]')?.addEventListener('click',()=>mark(place));
    p.querySelector('[data-guide-travel]')?.addEventListener('click',()=>{close();api.travel(place.pos);});
    p.querySelector('[data-guide-back]').onclick=directory;
  }
  function parkPanel() {
    const info=park();
    const p=panel(`<h2>🎡 Nordlicht-Freizeitpark</h2><p class="say">Sonnental · <strong data-park-status></strong></p><div class="shop" data-park-actions></div><button class="btn ghost" data-guide-back>Zur Ortssuche</button><button class="btn ghost" data-close>Zu</button>`);
    const status=p.querySelector('[data-park-status]'), actions=p.querySelector('[data-park-actions]');
    let mode,frame;
    function update(){
      if(!p.classList.contains('on')||!p.isConnected)return;
      const now=park(), next=now.ready?'ready':now.seconds===null?'unbuilt':'building';
      status.textContent=next==='ready'?'Fertig':next==='unbuilt'?'Noch nicht gebaut':'Noch '+now.seconds+' Sekunden im Bau';
      if(next!==mode){
        mode=next;
        actions.innerHTML=next==='ready'?'<button class="buy" data-park-go>🎡 Zum Eingang reisen</button><button class="buy" data-park-mark>📍 Park markieren</button>':
          next==='unbuilt'&&S.mayorDown?'<button class="buy" data-park-order>🏗️ Für 240 Millionen 🍬 bauen</button>':
          next==='unbuilt'?'<p>Als Bürgermeister kannst du den Park bauen.</p>':'<p>Du kannst während der Bauzeit weiterspielen.</p>';
      }
      if(next==='building')frame=setTimeout(update,300);
    }
    update();
    p.querySelector('[data-guide-back]').onclick=directory;
    actions.addEventListener('click',event=>{
      if(event.target.closest('[data-park-go]')){remember('park');close();visitPark();}
      if(event.target.closest('[data-park-mark]'))mark({...places().find(p=>p.id==='park'),pos:park().pos});
      if(event.target.closest('[data-park-order]')){
        clearTimeout(frame);
        const confirm=panel('<h2>Freizeitpark bauen?</h2><p>240 Millionen 🍬 aus der Gemeindekasse · Bauzeit 60 Sekunden.</p><button class="btn" data-park-confirm>Bau beauftragen</button><button class="btn ghost" data-park-cancel>Zurück</button>');
        confirm.querySelector('[data-park-cancel]').onclick=parkPanel;
        confirm.querySelector('[data-park-confirm]').onclick=()=>{if(orderPark())parkPanel();};
      }
    });
  }
  function directory() {
    const entries=places(), byId=new Map(entries.map(p=>[p.id,p]));
    const p=panel('<h2>🔎 Orte finden</h2><label>Ort suchen <input type="search" data-place-search placeholder="Freizeitpark, Königskammer, Autohaus"></label><div data-place-results class="guide-results" aria-live="polite"></div><button class="btn ghost" data-close>Zu</button>','wide');
    const input=p.querySelector('[data-place-search]'), results=p.querySelector('[data-place-results]');
    function draw(){
      const value=normalize(input.value.trim());
      const items=value?entries.filter(place=>normalize(place.name+' '+(place.tags||'')).includes(value)).slice(0,14):
        [...new Set([...recent(),'park','auto','royal','city','ski','mall'])].map(id=>byId.get(id)).filter(Boolean);
      results.innerHTML=items.length?items.map(place=>`<button class="buy" data-guide-open="${place.id}">${place.name}<small>${place.region||''}</small></button>`).join(''):'<p>Kein Ort gefunden.</p>';
    }
    input.addEventListener('input',draw);
    results.addEventListener('click',event=>{
      const id=event.target.closest('[data-guide-open]')?.dataset.guideOpen;
      if(byId.has(id))open(byId.get(id));
    });
    draw();
  }
  function quests() {
    const f=S.frontiers||{}, clues=f.clues||{}, awards=f.awards||{}, city=S.city?.clues||{};
    const placesById=new Map(places().map(p=>[p.id,p]));
    const pages=[
      ['Nordbarts Schatz',[
        ['Sternkompass',clues.compass,'kaimond','Sprich am Markt mit Enna. Lies die Bojen in der Reihenfolge Bogen, Stern, Glocke und nimm das Boot zur Eisinsel.'],
        ['Sternsignal',clues.signal,'signal','Am Signalturm nachts «Mitte · kurz, kurz, lang» wählen.'],
        ['Vermisste',awards.rescue,'rescue','Am Schild Bergwacht einen Einsatz starten und an jeder Schutzhütte «Nachsehen» drücken.'],
        ['Milla',f.ending,'gleis','Im Nachtzug drei Abteile untersuchen und ganz hinten bei Runa «17. Frostmond» wählen. Danach im Silberstollen Brunnen, Haus und Bäckerei prüfen. Schalter und Milla sind ganz hinten.'],
        ['Gratkiste',awards.northstar,'grat','Die Gratkiste liegt nordöstlich vom Signalturm. Beim Schild Aktion drücken.'],
        ['Drei Fundalben',awards['collection-0']&&awards['collection-1']&&awards['collection-2'],'albums','In Kaimond, Gleisstern und Wolkenwacht je drei Funde sammeln. Am örtlichen Fundalbum die Sammlung abschliessen.'],
        ['Königskammer',awards.billions,'royal','Neben der Gratkiste die Königskammer öffnen und die Schatztruhe auswählen.']
      ]], ['Junas Familienschatz',[
        ['Bommel besiegt',S.mayorDown,null,'Öffne im Menü den direkten Bommel-Endkampf.'],
        ['Mit Bommel gesprochen',city.family,'watch','Betritt die Stadtwache in Nordlicht. Sprich im Besuchsraum mit Bommel hinter der Glasscheibe.'],
        ['Tunnelkarte',city.map,'light','Im Leuchtturm auf Kupferholm steht links das Messingfernrohr. Untersuche es.'],
        ['Familienschatz',city.treasure,'tunnel','Durch den Kupferstollen. Ausweichbuchten rechts, links, rechts. Am Tresor «Mond, dann Stern» wählen.'],
        ['Verschwundener Waggon',city.carriageEnding,'carriage','Ab 21 Uhr am Abstellgleis 7 im Theaterquartier. Durchsuche den Wagen und entscheide, wer Junas Briefe bekommt.']
      ]]
    ];
    const p=panel(`<h2>🧭 Wo geht’s weiter?</h2>${pages.map(([name,steps],i)=>`<section><h3>${name}</h3><p>${steps.map(([label,done])=>`${done?'✓':'○'} ${label}`).join(' · ')}</p><button class="buy" data-guide-next="${i}">Nächsten Schritt ansehen</button></section>`).join('')}<p><button class="btn ghost" data-classic>Weitere Schatzkarten</button> <button class="btn ghost" data-guide-clear>Pfeil ausblenden</button></p><button class="btn ghost" data-close>Zu</button>`,'wide');
    p.querySelector('[data-classic]').onclick=api.classic;
    p.querySelector('[data-guide-clear]').onclick=()=>{S.guideTarget=null;save();close();};
    p.addEventListener('click',event=>{
      const index=event.target.closest('[data-guide-next]')?.dataset.guideNext;
      if(index===undefined)return;
      const next=pages[+index][1].find(([,done])=>!done);
      const place=next&&placesById.get(next[2]);
      const detail=panel(`<h2>${next?.[0]||'Schatzsuche abgeschlossen'}</h2><p class="say">${next?.[3]||'Du hast alle Schritte erledigt.'}</p>${place?.pos?'<button class="btn" data-guide-mark>📍 Pfeil einschalten</button>':''}<button class="btn ghost" data-guide-back>Zurück</button><button class="btn ghost" data-close>Zu</button>`);
      detail.querySelector('[data-guide-mark]')?.addEventListener('click',()=>mark(place));
      detail.querySelector('[data-guide-back]').onclick=quests;
    });
  }
  function target(){
    const p=places().find(p=>p.id===S.guideTarget);
    return p?.pos?{txt:'📍 '+p.name,pos:p.pos}:null;
  }
  return {directory,quests,target,parkPanel,openPlace(id){const place=places().find(p=>p.id===id);if(place)open(place);}};
}
