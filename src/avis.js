/* Tegner avisen. Bruges både i forhåndsvisningen og i den færdige webfil. */
window.Avis = (() => {
  const UGEDAGE = ['Søndag','Mandag','Tirsdag','Onsdag','Torsdag','Fredag','Lørdag'];
  const MDR = ['januar','februar','marts','april','maj','juni','juli','august','september','oktober','november','december'];
  const RUBRIK = {nyhed:'Nyhed', interview:'Interview', anmeldelse:'Anmeldelse', sport:'Sport', mening:'Mening', foto:'Foto', tegning:'Tegning',
                  opskrift:'Opskrift', gaade:'Gåde', vits:'Vits', egen:''};
  const SKRIFT = {moderne:{navn:'Bricolage Grotesque', vaegt:800, bredde:.55}, klassisk:{navn:'Young Serif', vaegt:400, bredde:.57}, legende:{navn:'Titan One', vaegt:400, bredde:.62}};

  // Al tekst sættes ind som tekst, aldrig som HTML
  const el = (tag, props = {}, ...born) => {
    const e = document.createElement(tag);
    for (const [k, v] of Object.entries(props)) if (v != null && v !== false) e.setAttribute(k, v === true ? '' : v);
    for (const b of born.flat()) if (b != null && b !== '') e.append(b);
    return e;
  };
  const dato = d => { const t = new Date(d + 'T12:00:00'); return isNaN(t) ? '' : `${UGEDAGE[t.getDay()]} den ${t.getDate()}. ${MDR[t.getMonth()]} ${t.getFullYear()}`; };

  // ---- farver: sørg for, at tekst altid kan læses ----
  const rgb = h => [1,3,5].map(i => parseInt(h.slice(i, i + 2), 16));
  const lys = c => { const [r,g,b] = c.map(v => (v /= 255) <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4); return .2126*r + .7152*g + .0722*b; };
  const kontrast = (a, b) => { const x = lys(a), y = lys(b); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05); };
  const hex = c => '#' + c.map(v => Math.round(v).toString(16).padStart(2, '0')).join('');
  const bland = (a, b, n) => a.map((v, i) => v * n + b[i] * (1 - n));
  // Gør en farve mørkere eller lysere, til den kan læses på baggrunden
  function laesbar(c, bag) {
    const mod = lys(bag) > .2 ? [0,0,0] : [255,255,255]; let t = c, n = 0;
    while (kontrast(t, bag) < 4.6 && n++ < 60) t = bland(t, mod, .94);
    return hex(t);
  }
  function farver(accent, papir) {
    const a = rgb(accent), p = rgb(papir), blaek = lys(p) > .2 ? [23,26,30] : [240,243,246], flade = bland(a, p, lys(p) > .2 ? .13 : .26);
    return {paa: kontrast(a, [255,255,255]) >= kontrast(a, [17,17,17]) ? '#ffffff' : '#111111', blaek: hex(blaek), flade: hex(flade),
      svag: laesbar(bland(blaek, p, .66), flade), streg: hex(bland(blaek, p, .2)), tekst: laesbar(a, flade), print: laesbar(a, [255,255,255])};
  }
  function stil(d) {
    const f = farver(d.accent, d.papir), s = SKRIFT[d.skrift] || SKRIFT.moderne;
    return `--papir:${d.papir};--accent:${d.accent};--paa-accent:${f.paa};--accent-tekst:${f.tekst};--accent-print:${f.print};--blaek:${f.blaek};--svag:${f.svag};--flade:${f.flade};--streg:${f.streg};--skrift:'${s.navn}';--vaegt:${s.vaegt};--bredde:${s.bredde};`
      + `--tegn:${Math.max(4, (d.navn || 'MinSkoleNyt').length)};--plads:${d.logo ? 72 : 98}`;
  }

  const billede = (src, tekst, titel) => src ? el('figure', {}, el('img', {src, alt: tekst || titel || 'Billede i avisen'}), tekst ? el('figcaption', {}, tekst) : null) : null;

  const rubrik = a => (a.type === 'egen' ? a.rubrik : RUBRIK[a.type]) || 'Artikel';

  // Én historie. Hele teksten står her altid; på forsiden viser CSS kun begyndelsen.
  function historie(a, id, topp) {
    const helt = !topp && (a.type === 'gaade' || a.type === 'vits');   // korte ting læses direkte på forsiden
    const n = a.tekst.length, titel = a.titel || rubrik(a);
    return el('article', {id, class: ['historie', a.type, topp && 'topp', a.billede ? 'med' : 'ord', helt && 'hel', n < 700 && 'kort'].filter(Boolean).join(' '), 'data-rubrik': rubrik(a)},
      billede(a.billede, a.billedtekst, a.titel),
      el('div', {class: 'tekst'},
        el('div', {class: 'rubrik'}, rubrik(a)),
        el('h2', {}, helt && !a.billede ? titel : el('a', {href: '#' + id}, titel)),
        a.tekst.split(/\n\s*\n/).filter(t => t.trim()).map(t => el('p', {}, t.trim())),
        topp && a.tekst ? el('span', {class: 'laes', 'aria-hidden': 'true'}, 'Læs historien') : null,
        a.type === 'gaade' && a.svar ? [el('details', {class: 'svar'}, el('summary', {}, 'Vis svaret'), a.svar), el('div', {class: 'svar-print', 'aria-hidden': 'true'}, 'Svar: ' + a.svar)] : null),
      a.af ? el('div', {class: 'af'}, 'Af ' + a.af) : null);
  }

  let filter = '', aktiv = null, vedKlik = null;
  function tegn(d, rod, aaben = null) {
    const f = d.forside, harForside = f.overskrift || f.tekst || f.billede;
    const y = scrollY, foer = aktiv;
    document.body.setAttribute('style', stil(d));
    document.title = d.navn || 'MinSkoleNyt';
    const rubrikker = [...new Set(d.artikler.map(rubrik))];
    if (!rubrikker.includes(filter)) filter = '';
    rod.replaceChildren(
      el('header', {class: 'top'}, el('div', {class: 'inde'},
        el('div', {class: 'navnerække'}, d.logo ? el('img', {src: d.logo, alt: ''}) : '', el('div', {class: 'navn'}, d.navn || 'MinSkoleNyt')),
        el('div', {class: 'info'}, el('b', {}, d.skole || 'Skolens navn'), el('span', {}, d.udgave), el('span', {}, dato(d.dato)), el('span', {}, d.motto)))),
      rubrikker.length > 1 ? el('nav', {class: 'menu', 'aria-label': 'Rubrikker'}, el('div', {class: 'inde'},
        ['', ...rubrikker].map(r => el('button', {type: 'button', 'data-filter': r, 'aria-pressed': 'false'}, r || 'Forsiden')))) : '',
      el('main', {class: 'historier inde' + (d.artikler.length + (harForside ? 1 : 0) > 1 ? ' har-flere' : '')},
        el('button', {type: 'button', class: 'tilbage'}, '← Til forsiden'),
        el('h2', {class: 'flere'}, 'Flere historier'),
        harForside ? historie({type: 'egen', rubrik: 'Tophistorie', titel: f.overskrift, tekst: f.tekst, billede: f.billede, billedtekst: f.billedtekst}, 'h-forside', true) : null,
        d.artikler.map((a, i) => historie(a, 'h-' + i)),
        !d.artikler.length && !harForside ? el('p', {class: 'tom'}, 'Her kommer jeres historier til at stå.') : null),
      el('footer', {class: 'bund'}, el('div', {class: 'inde'}, el('span', {}, d.redaktion ? 'Redaktion: ' + d.redaktion : ''), el('span', {}, 'Lavet med MinSkoleNyt'))));
    forbedr(); vis(aaben);
    scrollTo(0, aaben === foer ? y : 0);
  }

  // Vis én historie (id) eller forsiden (null)
  function vis(id) {
    aktiv = id && document.getElementById(id)?.classList.contains('historie') ? id : null;
    document.body.classList.toggle('laeser', !!aktiv);
    for (const h of document.querySelectorAll('.historie')) {
      h.classList.toggle('aktiv', h.id === aktiv);
      h.classList.toggle('skjult', !!filter && h.dataset.rubrik !== filter);
    }
    for (const b of document.querySelectorAll('.menu button')) b.setAttribute('aria-pressed', String(!aktiv && b.dataset.filter === filter));
  }

  // Lodrette billeder får to rækker, og det første brede billede får to spor
  function forbedr() {
    document.documentElement.classList.add('js');
    const billeder = [...document.querySelectorAll('.historie:not(.topp) > figure img')];
    const maal = () => {
      let stor = false;
      for (const i of billeder) {
        if (!i.naturalWidth) continue;
        const h = i.closest('.historie'), hoej = i.naturalHeight > i.naturalWidth * 1.1;
        h.classList.toggle('hoej', hoej); h.classList.toggle('stor', !hoej && !stor); if (!hoej) stor = true;
      }
    };
    for (const i of billeder) if (!i.complete) i.addEventListener('load', maal, {once: true});
    maal();
  }

  function visStort(i) {
    const d = el('dialog', {class: 'stort'}, el('img', {src: i.src, alt: i.alt}), el('button', {}, 'Luk'));
    d.addEventListener('click', () => d.close()); d.addEventListener('close', () => d.remove());
    document.body.append(d); d.showModal();
  }
  // Klik. I redaktionen får redaktionen besked; i den færdige webavis skifter adressen, så tilbageknappen virker.
  function start(besked) {
    vedKlik = besked; filter = '';
    const gaa = id => vedKlik ? vedKlik(id) : (location.hash = id || 'forsiden');
    document.addEventListener('click', e => {
      const t = e.target, f = t.closest('[data-filter]'), a = t.closest('a[href^="#h-"]');
      if (f) { filter = f.dataset.filter; if (aktiv) gaa(null); vis(vedKlik ? aktiv : null); scrollTo(0, 0); }
      else if (t.closest('.tilbage')) gaa(null);
      else if (a) { e.preventDefault(); gaa(a.getAttribute('href').slice(1)); }
      else if (t.closest('.aktiv figure img')) visStort(t);
      else if (vedKlik && t.closest('.top')) vedKlik('udseende');
      else if (vedKlik && t.closest('.historie.hel') && !t.closest('details')) vedKlik(t.closest('.historie').id);
    });
    if (vedKlik) return;
    vis(null);
    const fraAdresse = () => { vis(location.hash.slice(1)); scrollTo(0, 0); };
    addEventListener('hashchange', fraAdresse); if (location.hash) fraAdresse();
  }
  const nulstil = () => { filter = ''; };
  return {nulstil, tegn, forbedr, start, stil, farver, dato, RUBRIK, SKRIFT};
})();
