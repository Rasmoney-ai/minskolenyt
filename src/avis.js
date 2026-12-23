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
  function farver(accent, papir) {
    const a = rgb(accent), p = rgb(papir); let t = a, n = 0;
    while (kontrast(t, p) < 4.5 && n++ < 40) t = t.map(v => Math.round(v * .93));
    return {accent, papir, paa: kontrast(a, [255,255,255]) >= kontrast(a, [17,17,17]) ? '#ffffff' : '#111111', tekst: '#' + t.map(v => v.toString(16).padStart(2, '0')).join('')};
  }
  function stil(d) {
    const f = farver(d.accent, d.papir), s = SKRIFT[d.skrift] || SKRIFT.moderne;
    return `--papir:${f.papir};--accent:${f.accent};--paa-accent:${f.paa};--accent-tekst:${f.tekst};--skrift:'${s.navn}';--vaegt:${s.vaegt};--bredde:${s.bredde};`
      + `--tegn:${Math.max(4, (d.navn || 'MinSkoleNyt').length)};--plads:${d.logo ? 72 : 98}`;
  }

  const billede = (src, tekst, titel) => src ? el('figure', {}, el('img', {src, alt: tekst || titel || 'Billede i avisen'}), tekst ? el('figcaption', {}, tekst) : null) : null;

  function artikel(a, nr) {
    return el('article', {class: 'artikel ' + a.type + (a.tekst.length < 700 ? ' kort' : '') + (a.tekst.length > 250 ? ' lang' : ''), 'data-gaa': nr},
      el('div', {class: 'rubrik'}, (a.type === 'egen' ? a.rubrik : RUBRIK[a.type]) || 'Artikel'),
      a.titel ? el('h2', {}, a.titel) : null,
      billede(a.billede, a.billedtekst, a.titel),
      a.tekst ? el('p', {}, a.tekst) : null,
      a.type === 'gaade' && a.svar ? [el('details', {class: 'svar'}, el('summary', {}, 'Vis svaret'), a.svar), el('div', {class: 'svar-print', 'aria-hidden': 'true'}, 'Svar: ' + a.svar)] : null,
      a.af ? el('div', {class: 'af'}, 'Af ' + a.af) : null);
  }

  function tegn(d, rod) {
    const f = d.forside, harForside = f.overskrift || f.tekst || f.billede;
    document.body.setAttribute('style', stil(d));
    document.title = d.navn || 'MinSkoleNyt';
    rod.replaceChildren(
      el('header', {'data-gaa': 'udseende'},
        el('div', {class: 'baand'}, el('span', {}, d.skole || 'Skolens navn'), el('span', {}, d.udgave)),
        el('div', {class: 'navnerække'}, d.logo ? el('img', {src: d.logo, alt: 'Logo'}) : '', el('div', {class: 'navn'}, d.navn || 'MinSkoleNyt')),
        el('div', {class: 'motto'}, el('b', {}, dato(d.dato)), el('span', {}, d.motto))),
      el('main', {},
        harForside ? el('section', {class: 'forside' + (f.billede ? ' med-billede' : ''), 'data-gaa': 'forside'},
          f.overskrift ? el('h1', {}, f.overskrift) : null, billede(f.billede, f.billedtekst, f.overskrift), f.tekst ? el('p', {}, f.tekst) : null) : null,
        d.artikler.length ? el('div', {class: 'spalter'}, d.artikler.map(artikel))
          : harForside ? null : el('p', {class: 'tom'}, 'Her kommer jeres historier til at stå.')),
      el('footer', {class: 'bund'}, el('span', {}, d.redaktion ? 'Redaktion: ' + d.redaktion : ''), el('span', {}, 'Lavet med MinSkoleNyt')));
    forbedr();
  }

  // Pak artiklerne tæt: hver artikel fylder så mange 4 px-rækker, som den er høj
  function pak() {
    if (matchMedia('print').matches) return;
    for (const a of document.querySelectorAll('.spalter > .artikel')) {
      a.style.gridRowEnd = 'auto';
      a.style.gridRowEnd = 'span ' + Math.ceil((a.getBoundingClientRect().height + 20) / 4);
    }
  }
  function forbedr() {
    document.documentElement.classList.add('js');
    for (const i of document.querySelectorAll('.artikel figure img')) {
      const maal = () => { const a = i.closest('.artikel'); a.classList.toggle('bred', a.classList.contains('lang') && i.naturalHeight > i.naturalWidth * 1.1); pak(); };
      if (i.complete && i.naturalWidth) maal(); else i.addEventListener('load', maal, {once: true});
    }
    pak();
  }
  let ur; addEventListener('resize', () => { clearTimeout(ur); ur = setTimeout(pak, 80); });
  document.addEventListener('toggle', pak, true);
  if (document.fonts) document.fonts.ready.then(pak);

  function zoom() {
    document.body.classList.add('zoom');
    document.addEventListener('click', e => {
      const i = e.target.closest('figure img'); if (!i || i.closest('dialog')) return;
      const luk = el('button', {}, 'Luk'), d = el('dialog', {class: 'stort'}, el('img', {src: i.src, alt: i.alt}), luk);
      d.addEventListener('click', () => d.close()); d.addEventListener('close', () => d.remove());
      document.body.append(d); d.showModal();
    });
  }
  return {tegn, forbedr, zoom, stil, farver, dato, RUBRIK, SKRIFT};
})();
