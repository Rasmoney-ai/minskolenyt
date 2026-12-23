(() => {
  const app = document.getElementById('app');
  const {RUBRIK, SKRIFT} = Avis;
  const FARVER = [['#1f4fbf','Blå'],['#c8321f','Rød'],['#1d6b45','Grøn'],['#7a2d82','Lilla'],['#f2a900','Gul'],['#00798c','Petrol'],['#222222','Sort']];
  const PAPIR = [['#f4f6f8','Lysegrå'],['#ffffff','Hvid'],['#f1f1ec','Varm grå'],['#fdebdf','Fersken'],['#e8f0f8','Lyseblå'],['#e9f3e6','Lysegrøn'],['#161c23','Mørk']];
  const TYPENAVN = {...RUBRIK, egen: 'Egen rubrik …'};
  const iDag = () => { const t = new Date(); return new Date(t - t.getTimezoneOffset() * 6e4).toISOString().slice(0, 10); };

  // ---------- data ----------
  const nyArtikel = (type = 'nyhed') => ({type, rubrik: '', titel: '', af: '', tekst: '', svar: '', billede: '', billedtekst: ''});
  const nyAvis = () => ({navn: '', skole: '', motto: '', udgave: 'Nr. 1', dato: iDag(), redaktion: '', logo: '', accent: '#1f4fbf', papir: '#f4f6f8', skrift: 'moderne',
    forside: {overskrift: '', tekst: '', billede: '', billedtekst: ''}, artikler: []});

  // Filer kan komme fra hvem som helst: tag kun de felter, vi kender, og kun rigtige billeder
  const tekst = (v, max = 60000) => typeof v === 'string' ? v.slice(0, max) : '';
  const billede = v => typeof v === 'string' && /^data:image\/(jpeg|png|webp|gif);base64,[A-Za-z0-9+/=]+$/.test(v) ? v : '';
  const farve = (v, std) => /^#[0-9a-f]{6}$/i.test(v) ? v : std;
  const rensArtikel = a => { a = a || {}; return {type: Object.hasOwn(RUBRIK, a.type) ? a.type : 'nyhed', rubrik: tekst(a.rubrik, 60), titel: tekst(a.titel, 400), af: tekst(a.af, 200),
    tekst: tekst(a.tekst), svar: tekst(a.svar, 2000), billede: billede(a.billede), billedtekst: tekst(a.billedtekst, 1000)}; };
  function rensAvis(d) {
    const n = nyAvis(), f = d.forside || {};
    return {navn: tekst(d.navn, 60), skole: tekst(d.skole, 120), motto: tekst(d.motto, 200), udgave: tekst(d.udgave, 60), dato: /^\d{4}-\d\d-\d\d$/.test(d.dato) ? d.dato : n.dato, redaktion: tekst(d.redaktion, 600),
      logo: billede(d.logo), accent: farve(d.accent, n.accent), papir: farve(d.papir, n.papir), skrift: Object.hasOwn(SKRIFT, d.skrift) ? d.skrift : 'moderne',
      forside: {overskrift: tekst(f.overskrift, 400), tekst: tekst(f.tekst), billede: billede(f.billede), billedtekst: tekst(f.billedtekst, 1000)},
      artikler: (Array.isArray(d.artikler) ? d.artikler : []).slice(0, 200).map(rensArtikel)};
  }

  let d = null, tilstand = 'avis', fane = 'udseende', aaben = -1, laesTop = false, gemtSomFil = true, tjekket = false, eksempel = false;

  // ---------- kladde i browseren (IndexedDB) ----------
  const db = () => new Promise((ok, nej) => { const r = indexedDB.open('minskolenyt', 1); r.onupgradeneeded = () => r.result.createObjectStore('kladder'); r.onsuccess = () => ok(r.result); r.onerror = () => nej(r.error); });
  async function lager(maade, fn) {
    const b = await db();
    try { return await new Promise((ok, nej) => { const t = b.transaction('kladder', maade), r = fn(t.objectStore('kladder')); t.oncomplete = () => ok(r.result); t.onerror = t.onabort = () => nej(t.error); }); }
    finally { b.close(); }
  }
  const hentKladde = k => lager('readonly', s => s.get(k)).catch(() => null);
  let gemUr = 0;
  async function gemKladde() {
    clearTimeout(gemUr); gemUr = 0;
    if (!d || eksempel) return;
    try { await lager('readwrite', s => s.put({data: d, gemtSomFil, tid: Date.now()}, tilstand)); status(); }
    catch { status('Browseren kan ikke huske kladden. Gem den som fil.'); }
  }
  addEventListener('pagehide', () => { if (gemUr) gemKladde(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden && gemUr) gemKladde(); });

  function status(t) {
    const s = document.getElementById('status'); if (!s) return;
    s.textContent = t || (eksempel ? 'Eksempel: ændringer gemmes ikke' : gemtSomFil ? 'Alt er gemt som fil' : 'Kladden huskes her i browseren. Husk at gemme som fil.');
  }
  function aendret() {
    gemtSomFil = false; tjekket = false; vis();
    clearTimeout(gemUr); gemUr = setTimeout(gemKladde, 600);
  }

  // ---------- småting ----------
  const el = (tag, props = {}, ...born) => {
    const e = document.createElement(tag);
    for (const [k, v] of Object.entries(props)) {
      if (v == null || v === false) continue;
      if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else if (k === 'value') e.value = v; else e.setAttribute(k, v === true ? '' : v);
    }
    for (const b of born.flat(2)) if (b != null && b !== '' && b !== false) e.append(b);
    return e;
  };
  const knap = (t, onclick, kl = '', mere = {}) => el('button', {type: 'button', class: 'knap ' + kl, onclick, ...mere}, t);
  let nr = 0;

  function besked(t, fortryd) {
    document.querySelector('.besked')?.remove();
    const b = el('div', {class: 'besked', role: 'status'}, el('span', {}, t), fortryd ? el('button', {onclick: () => { b.remove(); fortryd(); }}, 'Fortryd') : null);
    document.body.append(b); setTimeout(() => b.remove(), fortryd ? 9000 : 5000);
  }
  // Dialog. Svarer med værdien af den knap, der trykkes på
  function boks(titel, indhold, valg) {
    return new Promise(ok => {
      let svar = null;
      const b = el('dialog', {class: 'boks', 'aria-label': titel}, el('h2', {}, titel), indhold,
        el('div', {class: 'valg'}, valg.map(([t, v, kl]) => knap(t, () => { svar = v; b.close(); }, kl))));
      b.addEventListener('close', () => { b.remove(); ok(svar); });
      document.body.append(b); b.showModal();
    });
  }
  function hent(indhold, navn, type) {
    const url = URL.createObjectURL(new Blob([indhold], {type}));
    const a = el('a', {href: url, download: navn}); document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60000);
  }
  const filnavn = (t, std) => (t || std).toLowerCase().replace(/æ/g, 'ae').replace(/ø/g, 'oe').replace(/å/g, 'aa').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 50) || std;

  function filknap(t, accept, modtag, {kl = '', flere = false} = {}) {
    return el('label', {class: 'knap ' + kl}, t, el('input', {type: 'file', class: 'skjult-fil', accept, multiple: flere, onchange: e => { const f = [...e.target.files]; e.target.value = ''; if (f.length) modtag(f); }}));
  }

  // ---------- filer ----------
  function gemFil() {
    if (tilstand === 'artikel') {
      const a = d.artikler[0];
      hent(JSON.stringify({format: 'minskolenyt-artikel', version: 1, artikel: a}), `artikel-${filnavn(a.af, '')}-${filnavn(a.titel, 'uden-titel')}.json`.replace('artikel--', 'artikel-'), 'application/json');
      besked('Artiklen er gemt under Overførsler. Aflevér filen til din lærer.');
    } else {
      hent(JSON.stringify({format: 'minskolenyt', version: 1, avis: d}), `${filnavn(d.navn, 'minskolenyt')}-${d.dato}.json`, 'application/json');
      besked('Avisen er gemt under Overførsler. Åbn filen her igen, når I vil arbejde videre.');
    }
    gemtSomFil = true; gemKladde(); status();
  }
  const laes = async f => { try { const j = JSON.parse(await f.text()); return j && typeof j === 'object' ? j : null; } catch { return null; } };

  async function aabnFil([f]) {
    const j = await laes(f);
    if (j?.format === 'minskolenyt-artikel') return besked('Det er en elevartikel. Åbn avisen først, og brug "Hent elevartikler" under Artikler.');
    if (j?.format !== 'minskolenyt' || !j.avis) return besked('Filen er ikke en avis fra MinSkoleNyt. Vælg den .json-fil, I gemte.');
    if (!(await maaErstatte())) return;
    aabnAvis(rensAvis(j.avis), {somFil: true});
  }
  async function hentArtikler(filer) {
    let ind = 0; const fejl = [];
    for (const f of filer) {
      const j = await laes(f);
      if (j?.format === 'minskolenyt-artikel' && j.artikel) { d.artikler.push(rensArtikel(j.artikel)); ind++; } else fejl.push(f.name);
    }
    if (ind) aendret();
    aaben = -1; tegnPanel();
    besked((ind === 1 ? '1 artikel er hentet ind.' : `${ind} artikler er hentet ind.`) + (fejl.length ? ' Disse filer kunne ikke læses: ' + fejl.join(', ') : ''));
  }
  // Er der en kladde, som ikke er gemt som fil, så spørg, før den forsvinder
  async function maaErstatte(k = 'avis') {
    const gl = await hentKladde(k);
    if (!gl || gl.gemtSomFil) return true;
    const navn = k === 'avis' ? (gl.data.navn || 'en avis uden navn') : (gl.data.artikler[0]?.titel || 'en artikel uden titel');
    return await boks('Du har en kladde, der ikke er gemt', el('p', {}, `“${navn}” ligger kun i denne browser. Fortsætter du, bliver den slettet.`),
      [['Behold kladden', false, 'vigtig'], ['Slet kladden og fortsæt', true]]) === true;
  }

  // Billeder gøres mindre og tegnes om. Så forsvinder GPS og andre skjulte oplysninger også.
  async function klargoer(fil, max, type, somBlob) {
    const url = URL.createObjectURL(fil);
    try {
      const i = new Image(); i.src = url; await i.decode();
      const b = i.naturalWidth || 600, h = i.naturalHeight || 600, s = Math.min(1, max / Math.max(b, h));
      const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(b * s)); c.height = Math.max(1, Math.round(h * s));
      const x = c.getContext('2d'); if (type === 'image/jpeg') { x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); }
      x.drawImage(i, 0, 0, c.width, c.height);
      return somBlob ? await new Promise((ok, nej) => c.toBlob(b => b ? ok(b) : nej(new Error('billede')), type, .9)) : c.toDataURL(type, .84);
    } finally { URL.revokeObjectURL(url); }
  }

  // ---------- felter ----------
  function felt(o, n, label, {flere, hjaelp, eks = '', type = 'text', max, efter} = {}) {
    const id = 'f' + ++nr;
    const i = el(flere ? 'textarea' : 'input', {id, type: flere ? null : type, class: flere === 'lav' ? 'lav' : null, placeholder: eks, maxlength: max, value: o[n], 'aria-describedby': hjaelp ? id + 'h' : null,
      oninput: e => { if (type === 'date' && !e.target.value) return; o[n] = e.target.value; efter?.(); aendret(); }});
    return el('div', {class: 'felt'}, el('label', {for: id}, label), i, hjaelp ? el('div', {class: 'hjaelp', id: id + 'h'}, hjaelp) : null);
  }
  function billedfelt(o, n, label, {logo, hjaelp, efter} = {}) {
    const boksen = el('div', {class: 'billedfelt'});
    const tegn = () => boksen.replaceChildren(...[
      o[n] ? el('img', {src: o[n], alt: ''}) : null,
      filknap(o[n] ? 'Skift billede' : logo ? 'Vælg logo' : 'Vælg billede', 'image/*', async ([f]) => {
        try { o[n] = await klargoer(f, logo ? 700 : 1500, logo ? 'image/png' : 'image/jpeg'); aendret(); tegn(); efter?.(); }
        catch { besked('Billedet kan ikke åbnes i denne browser. Gem det som JPG eller PNG, og prøv igen.'); }
      }),
      !logo && Mobil.findes() ? knap('Fra mobil', async () => { const s = await fraMobil(); if (s) { o[n] = s; aendret(); tegn(); efter?.(); besked('Billedet er sat ind.'); } }) : null,
      o[n] ? knap('Fjern', () => { const gl = o[n]; o[n] = ''; aendret(); tegn(); efter?.(); besked('Billedet er fjernet.', () => { o[n] = gl; aendret(); tegn(); efter?.(); }); }, 'let') : null].filter(Boolean));
    tegn(); if (!Mobil.findes()) Mobil.klar.then(() => { if (Mobil.findes()) tegn(); });
    return el('div', {class: 'felt', role: 'group', 'aria-label': label}, el('div', {class: 'navn-paa-felt'}, label), boksen, hjaelp ? el('div', {class: 'hjaelp'}, hjaelp) : null);
  }
  // Viser en QR-kode og venter på billedet fra telefonen. Svarer med billedet eller null
  async function fraMobil() {
    let p; try { p = await Mobil.aabn(); } catch { besked('Der er ikke forbindelse til postkassen lige nu. Prøv igen om lidt, eller vælg billedet på computeren.'); return null; }
    return new Promise(ok => {
      let svar = null, ur = 0, slut = false; const til = Date.now() + p.sekunder * 1000;
      const q = qrcode(0, 'M'); q.addData(p.url); q.make();
      const kode = el('div', {class: 'qr'}); kode.innerHTML = q.createSvgTag({cellSize: 6, margin: 24, scalable: true, alt: 'QR-kode til telefonen'});
      const st = el('p', {class: 'venter', role: 'status'}, 'Venter på billedet …');
      const b = el('dialog', {class: 'boks', 'aria-label': 'Foto fra mobil'}, el('h2', {}, 'Foto fra mobil'),
        el('p', {}, 'Scan koden med telefonens kamera, og tag eller vælg et billede. Så dukker det op her.'), kode, st,
        el('p', {class: 'hjaelp'}, 'Koden virker til ét billede og i 15 minutter. Telefonen låser billedet, før det sendes, og det slettes fra serveren, når det er hentet hertil.'),
        el('div', {class: 'valg'}, knap('Annullér', () => b.close(), 'let')));
      const udloebet = () => { slut = true; kode.remove(); st.textContent = 'Koden er udløbet. Luk vinduet, og tryk på “Fra mobil” igen.'; };
      async function tjek() {
        if (slut) return;
        try {
          const r = await p.hent();
          if (slut) return;
          if (r === 'udloebet' || (!r && Date.now() > til)) return udloebet();
          if (r) { st.textContent = 'Henter billedet …'; slut = true; try { svar = await klargoer(r, 1500, 'image/jpeg'); } catch { besked('Billedet kunne ikke læses. Prøv igen.'); } return b.close(); }
          st.textContent = 'Venter på billedet …';
        } catch (e) {
          if (slut) return;
          if (e.name === 'OperationError') { slut = true; besked('Billedet kunne ikke låses op. Prøv igen med en ny kode.'); return b.close(); }
          if (Date.now() > til) return udloebet();
          st.textContent = 'Ingen forbindelse. Prøver igen …';
        }
        ur = setTimeout(tjek, 2000);
      }
      b.addEventListener('close', () => { slut = true; clearTimeout(ur); p.luk(); b.remove(); ok(svar); });
      document.body.append(b); b.showModal(); ur = setTimeout(tjek, 2000);
    });
  }
  function farvefelt(n, label, valg) {
    const r = el('div', {class: 'farver'});
    const tegn = () => r.replaceChildren(...valg.map(([f, navn]) => el('button', {type: 'button', class: 'farve', style: `--f:${f};--p:${Avis.farver(f, '#ffffff').paa}`, title: navn, 'aria-label': navn, 'aria-pressed': String(d[n] === f),
        onclick: () => { d[n] = f; aendret(); tegn(); }})),
      el('label', {class: 'egen-farve'}, el('input', {type: 'color', value: d[n], oninput: e => { d[n] = e.target.value; aendret(); r.querySelectorAll('.farve').forEach(b => b.setAttribute('aria-pressed', 'false')); }}), 'Vælg selv'));
    tegn();
    return el('div', {class: 'felt', role: 'group', 'aria-label': label}, el('div', {class: 'navn-paa-felt'}, label), r);
  }

  // ---------- de tre faner ----------
  function faneUdseende() {
    const skrifter = el('div', {class: 'skrifter'});
    const tegnS = () => skrifter.replaceChildren(...[['moderne', 'Moderne'], ['klassisk', 'Klassisk'], ['legende', 'Legende']].map(([k, t]) =>
      el('button', {type: 'button', 'aria-pressed': String(d.skrift === k), onclick: () => { d.skrift = k; aendret(); tegnS(); }}, el('b', {style: `font-family:'${SKRIFT[k].navn}';font-weight:${SKRIFT[k].vaegt}`}, 'Nyt'), t)));
    tegnS();
    return [
      felt(d, 'navn', 'Hvad hedder avisen?', {eks: 'MinSkoleNyt', max: 40}),
      felt(d, 'skole', 'Skolens navn', {eks: 'fx Bakkeskolen'}),
      billedfelt(d, 'logo', 'Logo', {logo: true, hjaelp: 'Valgfrit. PNG med gennemsigtig baggrund ser bedst ud.'}),
      farvefelt('accent', 'Avisens farve', FARVER),
      farvefelt('papir', 'Baggrund', PAPIR),
      el('div', {class: 'felt', role: 'group', 'aria-label': 'Overskrifternes skrift'}, el('div', {class: 'navn-paa-felt'}, 'Overskrifternes skrift'), skrifter),
      el('div', {class: 'to'}, felt(d, 'udgave', 'Udgave', {eks: 'fx Nr. 1'}), felt(d, 'dato', 'Dato', {type: 'date'})),
      felt(d, 'motto', 'Motto', {eks: 'fx Skrevet af 5. klasse', hjaelp: 'Valgfrit. Står øverst ved siden af datoen.'}),
      felt(d, 'redaktion', 'Hvem er med i redaktionen?', {eks: 'fx Alma, Noah og Sofia', hjaelp: 'Valgfrit. Står nederst. Brug kun fornavne.'}),
      knap('Videre til forsiden', () => skiftFane('forside'), 'vigtig')];
  }
  function faneForside() {
    const f = d.forside;
    return [
      felt(f, 'overskrift', 'Den store overskrift', {eks: 'Hvad er dagens vigtigste historie?', flere: 'lav'}),
      felt(f, 'tekst', 'Historien', {flere: true}),
      billedfelt(f, 'billede', 'Billede'),
      felt(f, 'billedtekst', 'Billedtekst', {hjaelp: 'Fortæl kort, hvad man ser. Teksten læses også op for blinde læsere.'}),
      knap('Videre til artiklerne', () => skiftFane('artikler'), 'vigtig')];
  }
  function artikelfelter(a, gentegn) {
    const id = 'f' + ++nr;
    return [
      el('div', {class: 'felt'}, el('label', {for: id}, 'Hvad er det?'),
        (() => { const s = el('select', {id, onchange: e => { a.type = e.target.value; aendret(); gentegn(); }}, Object.entries(TYPENAVN).map(([k, t]) => el('option', {value: k}, t))); s.value = a.type; return s; })()),
      a.type === 'egen' ? felt(a, 'rubrik', 'Rubrikkens navn', {eks: 'fx Månedens bog', max: 40}) : null,
      felt(a, 'titel', 'Overskrift', {efter: () => { const b = document.querySelector('.liste li.aaben .aabn b'); if (b) b.textContent = a.titel || 'Uden overskrift'; }}),
      felt(a, 'tekst', a.type === 'gaade' ? 'Gåden' : 'Tekst', {flere: true}),
      a.type === 'gaade' ? felt(a, 'svar', 'Svaret', {hjaelp: 'Skjult på skærmen, indtil man trykker. På papir står det på hovedet.'}) : null,
      felt(a, 'af', 'Skrevet af', {eks: 'fx Alma', hjaelp: 'Brug kun fornavne.'}),
      billedfelt(a, 'billede', 'Billede'),
      felt(a, 'billedtekst', 'Billedtekst', {hjaelp: 'Fortæl kort, hvad man ser.'})];
  }
  function faneArtikler() {
    const L = d.artikler; let fra = -1;
    const flyt = (a, b) => { if (b < 0 || b >= L.length || a === b) return; L.splice(b, 0, L.splice(a, 1)[0]); aaben = -1; aendret(); tegnPanel(); };
    return [
      L.length ? null : el('p', {class: 'tomt'}, 'Skriv artiklerne her, eller hent dem ind fra eleverne. Den øverste i listen står først i avisen.'),
      el('ol', {class: 'liste'}, L.map((a, i) => el('li', {class: i === aaben ? 'aaben' : null,
          ondragover: e => { if (fra >= 0) { e.preventDefault(); e.currentTarget.classList.add('over'); } }, ondragleave: e => e.currentTarget.classList.remove('over'),
          ondrop: e => { e.preventDefault(); e.currentTarget.classList.remove('over'); if (fra >= 0) flyt(fra, i); }},
        el('div', {class: 'raek'},
          el('span', {class: 'greb', draggable: 'true', 'aria-hidden': 'true', title: 'Træk for at flytte', ondragstart: e => { fra = i; e.dataTransfer.setData('text/plain', ''); e.target.closest('li').classList.add('traekkes'); },
            ondragend: e => { fra = -1; e.target.closest('li')?.classList.remove('traekkes'); }}, '⋮⋮'),
          el('button', {type: 'button', class: 'aabn', 'aria-expanded': String(i === aaben), onclick: () => { aaben = i === aaben ? -1 : i; tegnPanel(); visNu(); }},
            el('small', {}, (a.type === 'egen' ? a.rubrik : RUBRIK[a.type]) || 'Artikel', a.af ? ' · ' + a.af : ''), el('b', {}, a.titel || 'Uden overskrift')),
          knap('↑', () => flyt(i, i - 1), 'let pil', {'aria-label': 'Flyt op', disabled: i === 0}),
          knap('↓', () => flyt(i, i + 1), 'let pil', {'aria-label': 'Flyt ned', disabled: i === L.length - 1})),
        i === aaben ? el('div', {class: 'krop'}, artikelfelter(a, tegnPanel),
          el('div', {class: 'fod'}, knap('Færdig', () => { aaben = -1; tegnPanel(); visNu(); }), knap('Slet artiklen', () => { L.splice(i, 1); aaben = -1; aendret(); tegnPanel(); besked('Artiklen er slettet.', () => { L.splice(i, 0, a); aendret(); tegnPanel(); }); }, 'let'))) : null))),
      el('div', {class: 'tilfoej'},
        knap('Skriv ny artikel', () => { L.push(nyArtikel()); aaben = L.length - 1; aendret(); tegnPanel(); document.querySelector('.liste li.aaben')?.scrollIntoView({block: 'start'}); }, 'vigtig'),
        filknap('Hent elevartikler', '.json,application/json', hentArtikler, {flere: true})),
      el('p', {class: 'hjaelp', style: 'margin-top:12px'}, 'Elever kan skrive på hver deres computer: Vælg “Skriv en artikel” på forsiden af MinSkoleNyt, gem filen, og send den til læreren. Her kan du hente mange filer ind på én gang.')];
  }
  function tegnPanel() {
    const p = document.querySelector('.panel'); if (!p) return;
    const y = p.scrollTop;
    if (tilstand === 'artikel') p.replaceChildren(el('h2', {style: 'font-size:28px;margin:22px 0 18px'}, 'Din artikel'), ...artikelfelter(d.artikler[0], tegnPanel).filter(Boolean), knap('Gem artiklen som fil', gemFil, 'vigtig'));
    else p.replaceChildren(
      el('div', {class: 'faner', role: 'tablist'}, [['udseende', '1. Udseende'], ['forside', '2. Forside'], ['artikler', '3. Artikler']].map(([k, t]) => el('button', {type: 'button', role: 'tab', 'aria-selected': String(fane === k), onclick: () => skiftFane(k)}, t))),
      ...({udseende: faneUdseende, forside: faneForside, artikler: faneArtikler})[fane]().filter(Boolean));
    p.scrollTop = y;
  }
  function skiftFane(f) { fane = f; laesTop = false; ramme()?.contentWindow.Avis?.nulstil(); tegnPanel(); document.querySelector('.panel').scrollTop = 0; visNu(); }

  // ---------- forhåndsvisning ----------
  const css = () => document.getElementById('avis-css').textContent, js = () => document.getElementById('avis-js').textContent;
  const skriftCss = k => document.getElementById('skrift-' + k).textContent;
  const lukScript = 'script';
  const CSP = `<meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data:; style-src 'unsafe-inline'; script-src 'unsafe-inline'; font-src data:; base-uri 'none'; form-action 'none'">`;
  const hoved = skrifter => `<!DOCTYPE html>\n<html lang="da">\n<head>\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width, initial-scale=1">\n${CSP}\n<style>${skriftCss('tekst')}${skrifter.map(skriftCss).join('')}\n${css()}</style>\n`;
  const ramme = () => document.querySelector('.visning iframe');
  let visUr;
  function vis() { clearTimeout(visUr); visUr = setTimeout(visNu, 120); }
  // Er en artikel åben i redaktionen, vises den også åben i avisen
  const aabenHistorie = () => tilstand === 'artikel' ? 'h-0' : fane === 'artikler' && aaben >= 0 ? 'h-' + aaben : fane === 'forside' && laesTop ? 'h-forside' : null;
  function visNu() { clearTimeout(visUr); const v = ramme()?.contentWindow; if (v?.Avis && d) v.Avis.tegn(d, v.document.querySelector('.ark'), aabenHistorie()); }
  function gaaTil(id) {   // klik i avisen
    if (tilstand === 'artikel') return;
    laesTop = id === 'h-forside';
    if (id === null) aaben = -1;
    else if (id === 'udseende' || laesTop) { fane = laesTop ? 'forside' : id; aaben = -1; }
    else { fane = 'artikler'; aaben = +id.slice(2); }
    tegnPanel(); visNu();
    if (aaben >= 0) document.querySelector('.liste li.aaben')?.scrollIntoView({block: 'start'}); else if (id !== null) document.querySelector('.panel').scrollTop = 0;
  }
  function nyRamme() {
    return el('iframe', {title: 'Sådan ser avisen ud', srcdoc: hoved(['moderne', 'klassisk', 'legende']) + `<body class="redaktion"><div class="ark"></div><script>${js()}</${lukScript}></body></html>`,
      onload: e => { e.target.contentWindow.Avis.start(gaaTil); visNu(); }});
  }

  // ---------- udgiv ----------
  // Webfilen er tegnet færdig på forhånd, så den også kan læses, hvis JavaScript er slået fra
  function webfil() {
    const v = ramme().contentWindow; v.Avis.nulstil(); v.Avis.tegn(d, v.document.querySelector('.ark'), null);
    const ark = v.document.querySelector('.ark').cloneNode(true);
    ark.querySelectorAll('.skjult').forEach(e => e.classList.remove('skjult'));
    visNu();
    const hold = el('div'); hold.append(document.importNode(ark, true));
    const t = el('title', {}, d.navn || 'MinSkoleNyt'), k = el('body', {style: Avis.stil(d)});
    return hoved([d.skrift]) + t.outerHTML + `\n</head>\n` + k.outerHTML.replace('</body>', '') + hold.innerHTML + `\n<script>${js()}\nAvis.forbedr(); Avis.start();</${lukScript}>\n</body>\n</html>\n`;
  }
  async function udskriv() {
    visNu(); const v = ramme().contentWindow;
    await Promise.all([...v.document.images].map(i => i.decode().catch(() => {}))); await v.document.fonts.ready;
    v.focus(); v.print();
  }
  function udgiv() {
    const REGLER = ['En voksen har læst det hele igennem.', 'Alle, der kan genkendes på billeder eller i historier, har sagt ja. For børn er det aftalt, som skolen plejer.', 'Der er ingen efternavne, adresser eller navneskilte, heller ikke i baggrunden af billederne.', 'Vi har selv lavet billederne eller har lov til at bruge dem.'];
    const pdf = knap('Lav PDF eller print', async () => { b.close(); await udskriv(); }), web = knap('Hent webavis', () => { hent(webfil(), `${filnavn(d.navn, 'minskolenyt')}-${d.dato}.html`, 'text/html'); besked('Webavisen er gemt under Overførsler.'); }, 'vigtig');
    const kryds = REGLER.map(t => el('label', {class: 'tjek'}, el('input', {type: 'checkbox', checked: tjekket, onchange: opd}), el('span', {}, t)));
    function opd() { tjekket = kryds.every(k => k.firstChild.checked); pdf.disabled = web.disabled = !tjekket; }
    const b = el('dialog', {class: 'boks', 'aria-label': 'Udgiv avisen'}, el('h2', {}, 'Udgiv avisen'), el('p', {}, 'Sæt kryds, når I har tjekket det.'), kryds,
      el('div', {class: 'udvej', style: 'margin-top:12px'}, el('h3', {}, 'Webavis'), el('p', {}, 'Hele avisen i én fil, som kan lægges på en hjemmeside eller åbnes i en browser.'), web),
      el('div', {class: 'udvej'}, el('h3', {}, 'PDF eller papir'), el('p', {}, 'Bedst til Aula, Teams og print. Avisen bliver sat op i spalter. Vælg “Gem som PDF” som printer i det vindue, der åbner.'), pdf),
      el('div', {class: 'valg'}, knap('Luk', () => b.close(), 'let')));
    opd(); b.addEventListener('close', () => b.remove()); document.body.append(b); b.showModal();
  }

  // ---------- skærmbilleder ----------
  function mobilknapper() { const b = document.querySelector('.bordet'); document.querySelectorAll('.mobilskift button').forEach(k => k.setAttribute('aria-pressed', String(b.classList.contains(k.dataset.m)))); }
  function visBord() {
    const erA = tilstand === 'artikel';
    const skift = m => { const b = document.querySelector('.bordet'); b.classList.remove('se', 'skriv'); b.classList.add(m); mobilknapper(); visNu(); };
    app.replaceChildren(el('div', {class: 'bordet skriv'},
      el('header', {class: 'top'},
        knap('MinSkoleNyt', async () => { await gemKladde(); if (location.hash) history.replaceState(null, '', location.pathname + location.search); visStart(); }, 'let hjem', {title: 'Til forsiden'}),
        el('span', {id: 'status', class: 'status', role: 'status'}),
        erA ? null : knap('Ny udgave', nyUdgave),
        knap(erA ? 'Gem artiklen' : 'Gem avisen', gemFil, erA ? 'vigtig' : ''),
        erA ? null : knap('Udgiv', udgiv, 'vigtig')),
      el('div', {class: 'mobilskift'}, knap('Skriv', () => skift('skriv'), '', {'data-m': 'skriv'}), knap(erA ? 'Se artiklen' : 'Se avisen', () => skift('se'), '', {'data-m': 'se'})),
      el('section', {class: 'panel', 'aria-label': 'Redigér'}), el('section', {class: 'visning', 'aria-label': 'Forhåndsvisning'}, nyRamme())));
    mobilknapper(); tegnPanel(); status();
  }
  function aabnAvis(data, {somFil = false, eks = false, start = 'udseende'} = {}) { tilstand = 'avis'; d = data; gemtSomFil = somFil; eksempel = eks; fane = start; aaben = -1; laesTop = false; tjekket = false; visBord(); gemKladde(); }
  function aabnArtikel(data, somFil = false) { tilstand = 'artikel'; eksempel = false; d = data; gemtSomFil = somFil; visBord(); gemKladde(); }

  async function nyUdgave() {
    if (!gemtSomFil && !eksempel) {
      const s = await boks('Gem den her udgave først?', el('p', {}, 'En ny udgave beholder navn, logo og farver, men begynder uden artikler. Den nuværende udgave forsvinder fra browseren.'), [['Gem som fil og fortsæt', 'gem', 'vigtig'], ['Fortsæt uden at gemme', 'uden'], ['Fortryd', null, 'let']]);
      if (!s) return; if (s === 'gem') gemFil();
    }
    const n = {...nyAvis(), ...Object.fromEntries(['navn', 'skole', 'motto', 'redaktion', 'logo', 'accent', 'papir', 'skrift'].map(k => [k, d[k]]))};
    n.udgave = d.udgave.replace(/\d+/, t => +t + 1);
    aabnAvis(n, {eks: eksempel, start: 'forside'}); besked('Den nye udgave er klar.');
  }
  async function startArtikel() { if (await maaErstatte('artikel')) aabnArtikel({...nyAvis(), udgave: '', artikler: [nyArtikel()]}); }

  async function visStart() {
    d = null;
    const [k, a] = await Promise.all([hentKladde('avis'), hentKladde('artikel')]);
    const slet = (n, t) => knap(`Slet ${t} fra denne computer`, async () => { await lager('readwrite', s => s.delete(n)); visStart(); besked('Kladden er slettet fra denne browser.', async () => { await lager('readwrite', s => s.put(n === 'avis' ? k : a, n)); visStart(); }); }, 'let');
    app.replaceChildren(el('main', {class: 'start'},
      el('h1', {}, 'Lav jeres egen ', el('span', {}, 'skoleavis')),
      el('p', {class: 'indled'}, 'Skriv artiklerne, sæt billeder ind, og se avisen tage form ved siden af. Der er intet login, og avisen bliver på jeres egen computer.'),
      el('div', {class: 'hoved-valg'},
        k ? knap(`Fortsæt på ${k.data.navn || 'jeres avis'}`, () => aabnAvis(rensAvis(k.data), {somFil: k.gemtSomFil, start: 'artikler'}), 'vigtig') : null,
        knap('Start en ny avis', async () => { if (await maaErstatte()) aabnAvis(nyAvis()); }, k ? '' : 'vigtig'),
        filknap('Åbn en gemt avis', '.json,application/json', aabnFil)),
      el('div', {class: 'andre'},
        el('section', {}, el('h2', {}, 'Er du elev?'), el('p', {}, 'Skriv din artikel her, og gem den som en fil. Din lærer henter den ind i avisen.'),
          el('div', {class: 'tilfoej'}, a ? knap('Fortsæt på din artikel', () => aabnArtikel(rensAvis(a.data), a.gemtSomFil)) : null, knap(a ? 'Skriv en ny' : 'Skriv en artikel', startArtikel))),
        el('section', {}, el('h2', {}, 'Vil du se den først?'), el('p', {}, 'Åbn en færdig avis fra en opdigtet skole, og prøv dig frem. Intet bliver gemt.'), knap('Se et eksempel', async () => aabnAvis(await eksempelAvis(), {eks: true, somFil: true, start: 'artikler'}))),
        k || a ? el('section', {}, el('h2', {}, 'Deler I computer?'), el('p', {}, 'Kladder bliver liggende i browseren. Gem dem som fil, og slet dem så her.'), k ? slet('avis', 'avisen') : null, a ? slet('artikel', 'artiklen') : null) : null)));
    app.querySelector('.start').scrollIntoView();
  }

  // ---------- eksempel ----------
  async function svgBillede(id) { return klargoer(new Blob([document.getElementById(id).textContent], {type: 'image/svg+xml'}), 1400, 'image/jpeg'); }
  async function eksempelAvis() {
    const j = JSON.parse(document.getElementById('eksempel').textContent);
    j.forside.billede = await svgBillede('tegning-hoens');
    j.artikler.find(a => a.type === 'tegning').billede = await svgBillede('tegning-blaeksprutte');
    return rensAvis(j);
  }

  // ---------- telefonens side (åbnes med QR-koden) ----------
  async function visTelefon() {
    const side = (...x) => app.replaceChildren(el('main', {class: 'telefon'}, el('div', {class: 'afsender'}, 'MinSkoleNyt'), ...x));
    const brugt = () => side(el('h1', {}, 'Koden virker ikke længere'), el('p', {}, 'Den er brugt eller udløbet. Tryk på “Fra mobil” på computeren, og scan den nye kode.'));
    const p = Mobil.adresse(); if (!p) return brugt();
    side(el('p', {}, 'Et øjeblik …'));
    try { if (!(await Mobil.erAaben(p))) return brugt(); }
    catch { return side(el('h1', {}, 'Ingen forbindelse'), el('p', {}, 'Tjek, at telefonen er på nettet.'), knap('Prøv igen', visTelefon, 'vigtig')); }
    const st = el('p', {class: 'status-linje', role: 'status'});
    let klar = null, url = '';
    const billedet = el('img', {alt: 'Det valgte billede', hidden: true});
    const send = knap('Send til computeren', async () => {
      send.disabled = true; st.textContent = 'Sender …';
      try {
        if (!(await Mobil.send(p, klar))) return brugt();
        URL.revokeObjectURL(url);
        side(el('h1', {}, 'Billedet er sendt'), el('p', {}, 'Det dukker op på computeren om et øjeblik. Du kan lukke siden her.'));
      } catch { send.disabled = false; st.textContent = 'Billedet kom ikke afsted. Tjek forbindelsen, og prøv igen.'; }
    }, 'vigtig', {hidden: true});
    const vaelg = filknap('Tag eller vælg et billede', 'image/*', async ([f]) => {
      st.textContent = 'Gør billedet klar …';
      try {
        klar = await klargoer(f, 1500, 'image/jpeg', true);
        URL.revokeObjectURL(url); url = URL.createObjectURL(klar); billedet.src = url; billedet.hidden = send.hidden = false;
        vaelg.classList.remove('vigtig'); vaelg.firstChild.data = 'Vælg et andet'; st.textContent = '';
      } catch { st.textContent = 'Billedet kan ikke åbnes. Prøv et andet.'; }
    }, {kl: 'vigtig'});
    side(el('h1', {}, 'Send et foto til avisen'), billedet, send, vaelg, st,
      el('div', {class: 'husk'}, el('h2', {}, 'Før du sender'), el('ul', {},
        el('li', {}, 'Har alle, der kan genkendes, sagt ja?'), el('li', {}, 'Er der navne eller adresser i baggrunden?'))),
      el('p', {class: 'hjaelp'}, 'Billedet gøres mindre, og oplysninger om sted fjernes. Det låses på telefonen, så kun computeren med QR-koden kan åbne det.'));
  }
  addEventListener('hashchange', () => { if (location.hash.startsWith('#foto=')) location.reload(); });

  if (location.hash.startsWith('#foto=')) visTelefon();
  else if (location.hash === '#artikel') hentKladde('artikel').then(a => a && !a.gemtSomFil ? visStart() : aabnArtikel({...nyAvis(), udgave: '', artikler: [nyArtikel()]}));
  else visStart();
})();
