import * as THREE from './three.min.js';

const professions = [
  ['post', '📯 Post', 145, ['Briefe am Rathaus sortieren', 'Sack beim Markt abgeben', 'Empfang bei der Post bestätigen'], ['rathaus', 'markt', 'post']],
  ['bake', '🥐 Bäckerei', 155, ['Mehl am Markt abholen', 'Teig in der Bäckerei vorbereiten', 'Das frische Gebäck ins Café bringen'], ['markt', 'baeckerei', 'cafe']],
  ['mechanic', '🔧 Werkstatt', 180, ['Bestellung der Bergwacht prüfen', 'Ersatzteil in der Werkstatt fertigen', 'Die Lieferung am Landeplatz bereitlegen'], ['rathaus', 'werkstatt', 'pad']],
  ['rescue', '⛑️ Bergwacht', 235, ['Rettungsset in der Werkstatt abholen', 'Funksignal an der Bergwacht prüfen', 'Material an der Piste hinterlegen'], ['werkstatt', 'rescue', 'ski']],
  ['forest', '🌲 Forst', 165, ['Werkzeug abholen', 'Winterweg an der Riesentanne prüfen', 'Den Zustand beim Rathaus melden'], ['werkstatt', 'tree', 'rathaus']],
  ['bus', '🚌 Postbus', 195, ['Fahrliste am Rathaus holen', 'Haltestelle beim Markt kontrollieren', 'Fahrplan am Landeplatz aushängen'], ['rathaus', 'markt', 'pad']],
  ['garden', '🌱 Gärtnerei', 140, ['Saatgut am Markt abholen', 'Kräuter in der Bäckerei abgeben', 'Eine Probe im Café bringen'], ['markt', 'baeckerei', 'cafe']],
  ['care', '🐾 Tierpflege', 170, ['Tierfutter am Markt abholen', 'Die Tiere beim Stall füttern', 'Die Liste beim Rathaus abgeben'], ['markt', 'stall', 'rathaus']],
  ['survey', '🔎 Schatzforschung', 210, ['Karte bei Gottfried holen', 'Rinde an der Riesentanne vergleichen', 'Ergebnisse zu Gottfried bringen'], ['treasure', 'tree', 'treasure']],
  ['harbor', '⚓ Hafendienst', 290, ['Frachtliste bei der Post abholen', 'Lieferung am Nordhafen prüfen', 'Empfang am Rathaus bestätigen'], ['post', 'harbor', 'rathaus']],
  ['museum', '🏛️ Museumsdienst', 520, ['Fundzettel bei Gottfried abholen', 'Fundkiste am Gletscherbahnhof kontrollieren', 'Ausstellung im Rathaus ankündigen'], ['treasure', 'lost', 'rathaus'], 'museum'],
  ['homes', '🏠 Umzugsdienst', 550, ['Die Post der neuen Bewohner sortieren', 'Möbellieferung am Gletscherbahnhof annehmen', 'Anmeldungen zum Rathaus bringen'], ['post', 'lost', 'rathaus'], 'homes'],
  ['research', '🔬 Gletscherforschung', 600, ['Messgerät in der Werkstatt abholen', 'Temperatur am Gletscherbahnhof messen', 'Messbuch bei Gottfried abgeben'], ['werkstatt', 'lost', 'treasure'], 'research']
];
const interests = ['Ski fahren', 'Backen', 'Geschichten erzählen', 'Tiere pflegen', 'Basteln', 'Spazieren', 'Briefmarken sammeln', 'Eislaufen'];
const activities = ['Kakao trinken', 'einen Spaziergang machen', 'beim Markt vorbeischauen', 'die Aussicht geniessen'];
const int = (value, max) => Math.max(0, Math.min(max, Number(value) || 0));
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const closeButton = '<button class="btn ghost" data-close>Schliessen</button>';
const choose = (node, attr, fn) => node.addEventListener('click', event => {
  const item = event.target.closest('[data-' + attr + ']');
  if (item && !item.disabled) fn(item.getAttribute('data-' + attr));
});

export function installLife(api) {
  const { S, today, hour, weather, panel, close, save, candy, xp, toast, point, position, outside, go, room, furnish, nowNeeds, jobs, people, addResident, sound, sleep, photo, wardrobe, petRefresh, callPet, ownedHome, civic } = api;
  const profiles = new Map();
  const restSites = new Map();
  let lastCivicCheck = 0;

  function life() { return S.life ||= { people: {}, jobs: {}, log: [], warm: 100 }; }
  function record(text, kind = 'alltag') {
    const list = life().log ||= [];
    list.unshift({ day: today(), text, kind });
    if (list.length > 80) list.length = 80;
    save();
  }
  function day() { return new Date(); }
  function forecast() { return ['sturm', 'gewitter'].includes(weather().kind) ? 'Sturm' : weather().kind === 'nordlicht' ? 'Nordlicht' : 'ruhig'; }
  function season() { return ['Winter', 'Frühling', 'Sommer', 'Herbst'][Math.floor((day().getMonth() + 1) % 12 / 3)]; }
  function safe(id, fallback) { return api.place(id) || fallback; }

  function profile(actor) {
    if (profiles.has(actor)) return profiles.get(actor);
    const group = people.filter(p => p.dorf === actor.dorf);
    const i = Math.max(0, group.indexOf(actor));
    const d = actor.dorf, angle = d.a + (i % 8) * Math.PI / 4;
    const near = (r, a) => point(d.x + Math.cos(a) * r, d.z + Math.sin(a) * r);
    const p = {
      id: d.id + '/' + actor.name, i, name: actor.name, village: d,
      home: near(33, angle), shop: near(16, d.a + 1.1), work: near(16, angle),
      favorite: near(13, angle + .8), hobby: interests[i % interests.length],
      friend: group.find((a, j) => j === (i + 1) % group.length)?.name || 'die Leute im Dorf',
      job: actor.name.includes(' ') ? actor.name.split(' ')[0] : ['Bäcker', 'Schreiner', 'Händler'][i % 3],
      birthday: (i * 4 + 2) % 28 + 1
    };
    profiles.set(actor, p);
    return p;
  }

  function schedule(actor, at = hour(), weekday = day().getDay()) {
    const p = profile(actor);
    if (at < 6 || at >= 22) return { pos: p.home, name: 'schläft', asleep: true };
    if (at < 9) return { pos: p.shop, name: 'kauft Frühstück' };
    if (weekday === 0 || weekday === 6) {
      if (at < 14) return { pos: p.favorite, name: 'hat frei · ' + p.hobby };
      return { pos: p.shop, name: 'ist mit ' + p.friend + ' verabredet' };
    }
    if (at < 12) return { pos: p.work, name: 'arbeitet' };
    if (at < 14) return { pos: p.shop, name: 'macht Mittagspause' };
    if (at < 17) return { pos: p.work, name: 'arbeitet' };
    if (at < 20) return { pos: p.favorite, name: 'hat Feierabend · ' + p.hobby };
    return { pos: p.home, name: 'ist auf dem Heimweg' };
  }

  function memory(p) { return (life().people ||= {})[p.id] ||= {}; }

  function resident(actor) {
    const p = profile(actor), m = memory(p), d = today(), when = schedule(actor);
    const journal = m.help === d
      ? 'Danke für deine Hilfe heute.'
      : m.promise === d ? 'Die Bestellung wartet beim Laden. Bring sie bitte zu mir.'
      : m.promise ? 'Die letzte Bestellung kam damals zu spät. Versuchen wir es nochmals?'
      : 'Mit ' + p.friend + ' gehe ich gerne ' + (activities[p.i % activities.length]) + '.';
    const attitude = S.mayorDown && S.council
      ? (S.council.tax === 'high' ? 'Beim Einkauf muss ich wegen der Abgabe gerade aufs Geld achten.'
        : S.council.projects?.bridge?.complete ? 'Dank der neuen Brücke kommen mehr Waren aus Sonnental.'
        : 'Heute ist es ruhig in den Dörfern.') : '';
    const birthday = day().getDate() === p.birthday;
    const p0 = panel(`<h2>${esc(p.name)}</h2><p>${esc(p.village.n)} · ${esc(p.job)} · ${esc(when.name)} · Freundschaft ${int(m.level, 10)}/10</p><p class="say">«${esc(journal)} ${esc(attitude)}»</p><div class="shop"><button class="buy" data-social="talk" ${m.spoke === d ? 'disabled' : ''}>Reden</button>${m.help !== d ? '<button class="buy" data-social="order">Bestellung versprechen</button>' : ''}${m.level >= 2 ? '<button class="buy" data-social="visit">Auf einen Kakao einladen</button>' : ''}${m.level >= 3 ? '<button class="buy" data-social="house">Zuhause besuchen</button>' : ''}${birthday ? '<button class="buy" data-social="birthday">Zum Geburtstag gratulieren</button>' : ''}</div>${closeButton}`);
    choose(p0, 'social', action => {
      if (action === 'talk' && m.spoke !== d) {
        m.spoke = d; m.level = int((m.level || 0) + 1, 10); save();
        resident(actor);
      } else if (action === 'order') {
        if (life().favor && life().favor.id !== p.id) return toast('Du hast bereits jemand anderem eine Bestellung versprochen.');
        m.promise = d;
        life().favor = { id: p.id, step: life().favor?.step || 0, day: d };
        record(p.name + ' wartet auf eine Bestellung.', 'menschen');
        close();
        toast('Folge dem Kompass zum Dorfladen.');
      } else if (action === 'visit' && m.visit !== d) {
        m.visit = d;
        S.energy = int(S.energy + 12, 100);
        m.level = int(m.level + 1, 10);
        record('Kakao mit ' + p.name, 'menschen');
        nowNeeds();
        close();
        toast('☕ Ihr trinkt gemütlich einen Kakao.');
      } else if (action === 'house' && m.level >= 3) {
        close();
        room({ id: 'life_friend_' + p.village.id + '_' + p.i, layout: 'hx' + (770 + p.i), name: 'Zuhause bei ' + p.name, pos: p.home, ry: 0, estate: true }, {
          spots: [{ pos: new THREE.Vector3(0, 0, 2.5), label: '☕ Am Tisch zusammensitzen', fn: () => {
            if (m.invited === d) return toast('Ihr habt heute bereits zusammen gegessen.');
            m.invited = d;
            S.food = int(S.food + 24, 100);
            m.level = int(m.level + 1, 10);
            record('Bei ' + p.name + ' zu Besuch.', 'menschen');
            nowNeeds();
            toast('☕ Danke für den Besuch. Nimm noch ein Stück Brot mit!');
          } }, { pos: new THREE.Vector3(-2.5, 0, .1), label: '🛋️ Bei Freunden übernachten', fn: () => sleep('auf dem Sofa bei ' + p.name) }]
        });
      } else if (action === 'birthday' && m.birthday !== d) {
        m.birthday = d;
        m.level = int((m.level || 0) + 2, 10);
        record('Geburtstag von ' + p.name, 'menschen');
        close();
        toast('🎂 ' + p.name + ' freut sich.');
      }
    });
  }

  function favorTarget() {
    const active = life().favor;
    if (!active || active.day !== today()) return null;
    const actor = people.find(a => profile(a).id === active.id);
    if (!actor) return null;
    const p = profile(actor);
    if (active.step && schedule(actor).asleep) return { pos: p.home, name: 'Bestellung vor der Haustür abgeben', actor };
    return { pos: active.step ? actor.m.position : p.shop, name: active.step ? 'Bestellung zu ' + p.name + ' bringen' : 'Bestellung am Dorfladen abholen', actor };
  }

  function favorStep() {
    const active = life().favor, target = favorTarget();
    if (!target || target.pos.distanceToSquared(position()) > 3 ** 2) return;
    if (!active.step) {
      active.step = 1;
      save();
      return toast('📦 Bestellung abgeholt.');
    }
    const p = profile(target.actor), m = memory(p);
    life().favor = null;
    m.help = today();
    m.level = int((m.level || 0) + 2, 10);
    record('Bestellung für ' + p.name + ' geliefert.', 'menschen');
    candy(90);
    xp(18);
    toast('📦 Danke für die Lieferung!');
  }

  function currentJob() {
    const shift = life().shift;
    const item = shift && availableJobs().find(job => job[0] === shift.id);
    if (!item || shift.step >= item[3].length) return null;
    const place = shift.route?.[shift.step] || item[4][shift.step];
    const pos = safe(place, safe('rathaus'));
    return pos ? { shift, item, pos, name: item[3][shift.step] + (shift.detour && shift.step === 1 ? ' · Ausweichstelle' : '') } : null;
  }

  function work() {
    const route = currentJob();
    if (!route || !outside() || route.pos.distanceToSquared(position()) > 3.5 ** 2) return;
    const { shift, item } = route;
    shift.step++;
    if (shift.step < item[3].length) {
      save();
      sound('bell');
      toast('📋 Erledigt. ' + item[3][shift.step]);
      return;
    }
    const completed = (life().jobs[item[0]] || 0) + 1;
    life().jobs[item[0]] = completed;
    life().shift = null;
    const tier = Math.min(5, Math.floor(completed / 3));
    const pay = item[2] + tier * 35;
    record(item[1] + ' · Schicht beendet · ' + pay + ' 🍬', 'arbeit');
    candy(pay);
    xp(30 + tier * 5);
    panel(`<h2>📋 Schicht geschafft</h2><p>${pay} 🍬 Lohn · ${completed} Schichten in diesem Beruf · Stufe ${tier + 1}</p>${closeButton}`);
  }

  function availableJobs() {
    return professions.filter(job => !job[5] || S.lostVillage?.use === job[5]);
  }
  function workBoard() {
    const state = life(), active = currentJob();
    const p = panel(`<h2>📋 Berufsbuch</h2>${active ? '<p class="say">' + active.name + '</p><button class="btn ghost" data-work="cancel">Schicht beenden</button>' : '<p>Drei Aufgaben ergeben eine Schicht. Alle drei Schichten steigt dein Lohn.</p>'}<div class="shop">${availableJobs().map(([id, name, pay]) => `<button class="buy" data-work="${id}" ${active ? 'disabled' : ''}>${name}<small>${pay} 🍬 Grundlohn · ${state.jobs[id] || 0} Schichten</small></button>`).join('')}</div><button class="btn ghost" data-board>Vorhandene Minispiele</button>${closeButton}`, 'wide');
    p.querySelector('[data-board]').onclick = jobs;
    choose(p, 'work', id => {
      if (id === 'cancel') { state.shift = null; save(); return workBoard(); }
      const item = availableJobs().find(job => job[0] === id);
      if (!item || state.shift) return;
      const detour = forecast() === 'Sturm' && ['post', 'rescue', 'bus'].includes(id);
      const route = [...item[4]];
      if (detour) route[1] = route[0] === 'werkstatt' ? 'post' : 'cafe';
      state.shift = { id, step: 0, route, detour };
      record(item[1] + ' · Schicht angenommen', 'arbeit');
      close();
      toast(detour ? '🌨️ Sturmroute aktiv. Folge dem Kompass zur Ausweichstelle.' : '📋 Schicht gestartet. Folge dem Kompass.');
    });
  }

  function addPhoto(canvas) {
    try {
      const preview = document.createElement('canvas');
      preview.width = 240;
      preview.height = Math.round(preview.width * canvas.height / canvas.width);
      preview.getContext('2d').drawImage(canvas, 0, 0, preview.width, preview.height);
      const album = life().album ||= [];
      album.unshift(preview.toDataURL('image/jpeg', .58));
      album.splice(8);
    } catch { }
    record('Foto bei ' + Math.round(position().x) + ', ' + Math.round(position().z), 'foto');
  }

  function diary(filter = 'alle') {
    const list = life().log || [];
    const types = [['alle', 'Alle'], ['arbeit', 'Berufe'], ['menschen', 'Bewohner'], ['foto', 'Fotos'], ['geschichte', 'Geschichte']];
    const p = panel(`<h2>📔 Dein Tagebuch</h2><div class="shop">${types.map(([id, name]) => `<button class="buy ${filter === id ? 'on' : ''}" data-log="${id}">${name}</button>`).join('')}</div>${filter === 'foto' ? '<div class="shop">' + (life().album || []).filter(url => /^data:image\/jpeg;base64,[a-zA-Z0-9+/=]+$/.test(url)).map(url => '<img src="' + url + '" alt="Wichtel-Foto" style="width:100%;border-radius:8px">').join('') + '</div>' : ''}<ul class="bk-list">${list.filter(x => filter === 'alle' || x.kind === filter).slice(0, 24).map(x => '<li><small>' + esc(x.day) + '</small> · ' + esc(x.text) + '</li>').join('')}</ul>${closeButton}`);
    choose(p, 'log', diary);
  }

  function lodgeInfo(pos, id) {
    const hotel = restSites.get(id);
    if (!hotel || !outside()) return;
    const rented = life().rental === id && life().rentUntil === today();
    if (rented) return room({ id: 'life_rental_' + id, layout: 'hx763', name: 'Dein Zimmer in ' + hotel.name, pos, ry: 0, estate: true }, {
      spots: [{ pos: new THREE.Vector3(0, 0, .1), label: '🛏️ Im Gästezimmer schlafen', fn: () => sleep('im Gästezimmer') }]
    });
    const p = panel(`<h2>🏠 Gasthaus ${esc(hotel.name)}</h2><p>Ein eigenes Zimmer bis zum nächsten Kalendertag für 35 🍬.</p><button class="btn" data-rent>Zimmer mieten</button>${closeButton}`);
    p.querySelector('[data-rent]').onclick = () => {
      if (S.candy < 35) return toast('Das Zimmer kostet 35 🍬.');
      life().rental = id;
      life().rentUntil = today();
      candy(-35);
      record('Gästezimmer in ' + hotel.name + ' gemietet.');
      close();
      lodgeInfo(pos, id);
    };
  }

  function homePanel() {
    const state = life(), owner = ownedHome(), rental = restSites.get(state.rental);
    const p = panel(`<h2>🏡 Zuhause und Kleidung</h2><p>${rental && state.rentUntil === today() ? 'Gästezimmer in ' + esc(rental.name) : owner ? 'Du hast ein eigenes Zuhause.' : 'Ein Zimmer bekommst du in den Gasthäusern.'}</p><div class="shop"><button class="buy" data-home="wardrobe">Kleiderschrank</button><button class="buy" data-home="boots">${state.boots ? 'Winterstiefel · angezogen' : 'Winterstiefel kaufen · 120 🍬'}<small>Mehr Halt auf Eis</small></button><button class="buy" data-home="coat">${state.coat ? 'Thermojacke · angezogen' : 'Thermojacke kaufen · 180 🍬'}<small>Weniger frieren im Sturm</small></button>${owner ? `<button class="buy" data-home="let">Hausvermietung ${state.let ? 'anhalten' : 'einschalten'}</button>` : ''}<button class="buy" data-home="guest">Gästemahl vorbereiten · 25 🍬</button></div>${closeButton}`);
    choose(p, 'home', key => {
      if (key === 'wardrobe') return wardrobe();
      if (key === 'let') { state.let = !state.let; save(); return homePanel(); }
      if (key === 'guest') {
        if (!api.atHome()) return toast('Geh für ein Gästemahl in dein Haus oder in den Palast.');
        if (state.guestDay === today()) return toast('Heute hast du schon ein Gästemahl veranstaltet.');
        if (S.candy < 25) return toast('Nimm 25 🍬 für die Zutaten mit.');
        const friend = Object.entries(state.people).find(([, person]) => person.level >= 2)?.[0]?.split('/').at(-1);
        if (!friend) return toast('Lerne erst einen Dorfbewohner besser kennen.');
        state.guestDay = today();
        S.food = int(S.food + 35, 100);
        candy(-25);
        record(friend + ' ist zum Essen vorbeigekommen.', 'menschen');
        nowNeeds(); close(); return toast('🍲 ' + friend + ' bleibt zum Essen.');
      }
      const price = key === 'boots' ? 120 : 180;
      if (state[key] || S.candy < price) return toast(state[key] ? 'Du trägst das bereits.' : 'Dafür fehlen Zuckerstangen.');
      state[key] = true;
      candy(-price);
      homePanel();
    });
  }

  function ownShop() {
    const state = life(), shop = state.shop ||= { stock: 0, open: false, clerk: false, cash: 0 };
    const p = panel(`<h2>🧺 Dein Marktstand</h2><p>Vorrat ${shop.stock} · Einnahmen ${shop.cash} 🍬 · ${shop.open ? 'geöffnet' : 'geschlossen'} · ${shop.clerk ? 'mit Aushilfe' : 'Selbstbedienung'}.</p><p>Verkauft wird zwischen 8 und 18 Uhr nach Wichtelzeit. Bei Sturm kommen weniger Kunden.</p><div class="shop"><button class="buy" data-shop="restock">5 Packungen kaufen · 75 🍬</button><button class="buy" data-shop="open">Stand ${shop.open ? 'schliessen' : 'öffnen'}</button><button class="buy" data-shop="staff" ${shop.clerk ? 'disabled' : ''}>Aushilfe einstellen · 420 🍬</button><button class="buy" data-shop="collect" ${!shop.cash ? 'disabled' : ''}>Einnahmen abholen</button></div>${closeButton}`);
    choose(p, 'shop', action => {
      if (action === 'restock' || action === 'staff') {
        const price = action === 'restock' ? 75 : 420;
        if (S.candy < price) return toast('Dafür fehlen Zuckerstangen.');
        if (action === 'restock') shop.stock += 5;
        else shop.clerk = true;
        candy(-price);
      } else if (action === 'open') shop.open = !shop.open;
      else if (action === 'collect') { const earned = shop.cash; shop.cash = 0; candy(earned); }
      save(); ownShop();
    });
  }

  function pets() {
    if (!S.pet) {
      const p = panel(`<h2>🐾 Tierstation</h2><p>Ein Findelhund wartet auf ein Zuhause.</p><button class="btn" data-adopt>Finni aufnehmen · 40 🍬</button>${closeButton}`);
      p.querySelector('[data-adopt]').onclick = () => {
        if (S.candy < 40) return toast('Die Ausstattung kostet 40 🍬.');
        S.pet = 'hund';
        S.pets ||= [];
        if (!S.pets.includes('hund')) S.pets.push('hund');
        S.petName = 'Finni';
        S.petFood = 100;
        candy(-40);
        petRefresh();
        record('Finni aus der Tierstation aufgenommen.', 'menschen');
        pets();
      };
      return;
    }
    const state = life(), training = (state.training ||= {});
    const p = panel(`<h2>🐾 Tierstation</h2><p>${esc(S.petName || S.pet)} · Training ${training[S.pet] || 0}/5 · satt ${Math.round(S.petFood || 0)} %</p><div class="shop"><button class="buy" data-pet="train">Trick üben</button><button class="buy" data-pet="call">Zu mir rufen</button><button class="buy" data-pet="feed">Futternapf auffüllen · 5 🍬</button><button class="buy" data-pet="bed">Schlafplatz hier merken</button></div>${closeButton}`);
    choose(p, 'pet', action => {
      if (action === 'call') { close(); callPet(); return; }
      if (action === 'feed') {
        if (S.candy < 5) return toast('Das Futter kostet 5 🍬.');
        S.petFood = 100; candy(-5);
      } else if (action === 'train') {
        if (state.trained === today()) return toast('Für heute hat dein Tier genug geübt.');
        if (training[S.pet] >= 5) return toast('Dein Tier kennt bereits alle Tricks.');
        state.trained = today(); training[S.pet] = Math.min(5, (training[S.pet] || 0) + 1);
        record('Einen Trick mit ' + (S.petName || S.pet) + ' geübt.', 'menschen');
      } else if (action === 'bed') {
        if (!api.atHome()) return toast('Der Schlafplatz muss in deinem Haus oder Palast liegen.');
        const p0 = position();
        state.petBed = { room: api.roomId(), x: p0.x, y: p0.y, z: p0.z };
      }
      save(); pets();
    });
  }

  function overview() {
    const state = life();
    const p = panel(`<h2>🌨️ Wichtelleben</h2><p class="say">${season()} · ${forecast()} · Wärme ${Math.round(state.warm ?? 100)} %</p><div class="shop"><button class="buy" data-life="work">📋 Berufsbuch</button><button class="buy" data-life="home">🏡 Zuhause und Kleidung</button><button class="buy" data-life="shop">🧺 Eigener Marktstand</button><button class="buy" data-life="pet">🐾 Tierstation</button><button class="buy" data-life="diary">📔 Tagebuch</button><button class="buy" data-life="photo">📸 Foto machen</button><button class="buy" data-life="pin">📍 Kartenmarke hier ${state.pin ? 'neu setzen' : 'setzen'}</button>${state.pin ? '<button class="buy" data-life="unpin">Kartenmarke entfernen</button>' : ''}</div>${closeButton}`, 'wide');
    choose(p, 'life', key => {
      if (key === 'pin') {
        if (!outside()) return toast('Setze Kartenmarken draussen.');
        const here = position();
        state.pin = { x: here.x, z: here.z };
        save(); overview();
      } else if (key === 'unpin') {
        delete state.pin; save(); overview();
      } else ({ work: workBoard, home: homePanel, pet: pets, shop: ownShop, diary, photo })[key]();
    });
  }

  function tick(dt, active) {
    if (!active || !S.name) return;
    const state = life(), d = today(), h = hour(), storm = forecast() === 'Sturm';
    const heat = !outside() ? 4 : storm ? -(state.coat ? .24 : .58) : .4;
    state.warm = S.cozy ? 100 : int((state.warm ?? 100) + heat * dt, 100);
    if (state.day !== d) {
      state.day = d;
      if (state.favor?.day !== d) state.favor = null;
      if (state.let && ownedHome() && state.rentPaid !== d) {
        state.rentPaid = d;
        candy(120);
        record('Zimmer vermietet · 120 🍬');
      }
      save();
    }
    const shop = state.shop;
    if (shop?.open && shop.stock && h >= 8 && h < 18) {
      const interval = d + ':' + Math.floor(h * 2);
      if (shop.lastInterval !== interval) {
        shop.lastInterval = interval;
        const sold = Math.min(shop.stock, storm ? 1 : shop.clerk ? 3 : 2);
        shop.stock -= sold;
        shop.cash += sold * (civic()?.projects?.bridge?.complete ? 27 : 24);
        save();
      }
    }
    lastCivicCheck += dt;
    if (lastCivicCheck > 2) {
      lastCivicCheck = 0;
      if (civic()?.projects?.homes?.complete) addResident();
    }
  }

  function near(pos) {
    const active = currentJob();
    if (active && pos.distanceToSquared(active.pos) < 3.25 ** 2) return { t: 'hspot', label: '📋 ' + active.name, s: { fn: work } };
    const favor = favorTarget();
    if (favor && pos.distanceToSquared(favor.pos) < 2.9 ** 2) return { t: 'hspot', label: '📦 ' + favor.name, s: { fn: favorStep } };
    for (const [id, hotel] of restSites) if (pos.distanceToSquared(hotel.pos) < 2.1 ** 2) return { t: 'hspot', label: '🏠 Gästezimmer · ' + hotel.name, s: { fn: () => lodgeInfo(hotel.pos, id) } };
    return null;
  }

  for (const inn of api.inns) {
    const marker = point(inn.pos.x + Math.cos(inn.ry) * 2.6, inn.pos.z - Math.sin(inn.ry) * 2.6);
    restSites.set(inn.id, { name: inn.name.replace(/^Gasthaus /, ''), pos: marker });
  }

  return { overview, schedule, resident, profile, workBoard, tick, near, record, addPhoto, pets, season,
    pace: () => S.cozy ? 1 : life().warm < 22 ? .88 : 1,
    boots: () => Boolean(life().boots),
    map: () => { const pin = life().pin; return pin ? [[point(pin.x, pin.z), '📍 Meine Markierung']] : []; },
    target: () => {
      const job = currentJob(), favor = favorTarget(), pin = life().pin;
      return job ? { txt: job.name, pos: job.pos } : favor ? { txt: favor.name, pos: favor.pos } : pin ? { txt: 'Meine Markierung', pos: point(pin.x, pin.z) } : null;
    }
  };
}
