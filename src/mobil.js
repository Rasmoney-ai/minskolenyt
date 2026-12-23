// Foto fra mobilen. Billedet krypteres på telefonen, ligger kort i server/postkasse.php og låses op på computeren.
// Nøglen står efter # i QR-kodens adresse, og den del sender browseren aldrig til serveren.
const Mobil = (() => {
  const b64 = b => btoa(String.fromCharCode(...b)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  const fraB64 = t => Uint8Array.from(atob(t.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
  const kald = (a, hoveder = {}, body) => fetch('postkasse.php?a=' + a, {method: 'POST', headers: {'X-Postkasse': '1', ...hoveder}, body, cache: 'no-store'});
  const noegle = (raa, brug) => crypto.subtle.importKey('raw', raa, 'AES-GCM', false, [brug]);

  // Findes postkassen? Den gør den ikke i en hentet fil, eller hvis den er slået fra.
  let findes = false;
  const klar = /^https?:$/.test(location.protocol) && window.isSecureContext
    ? kald('klar').then(r => r.ok ? r.json() : {}).then(j => { findes = j.ok === true; }).catch(() => {}) : Promise.resolve();

  // ---------- computeren ----------
  async function aabn() {
    const r = await kald('ny'); if (!r.ok) throw new Error('postkasse');
    const {id, hent, sekunder} = await r.json(), raa = crypto.getRandomValues(new Uint8Array(32)), adgang = {'X-Id': id, 'X-Hent': hent};
    return {
      url: `${location.origin}${location.pathname}#foto=${id}.${b64(raa)}`, sekunder,
      luk: () => kald('slet', adgang).catch(() => {}),
      // Svarer med billedet, null hvis det ikke er kommet endnu, eller 'udloebet'
      async hent() {
        const r = await kald('hent', adgang);
        if (r.status === 410) return 'udloebet';
        if (!r.ok) throw new Error('postkasse');
        if (!(r.headers.get('Content-Type') || '').startsWith('application/octet-stream')) return null;
        const d = new Uint8Array(await r.arrayBuffer());
        return new Blob([await crypto.subtle.decrypt({name: 'AES-GCM', iv: d.slice(0, 12)}, await noegle(raa, 'decrypt'), d.slice(12))], {type: 'image/jpeg'});
      }
    };
  }

  // ---------- telefonen ----------
  const adresse = () => { const m = location.hash.match(/^#foto=([a-f0-9]{32})\.([\w-]{43})$/); return m && {id: m[1], raa: fraB64(m[2])}; };
  const erAaben = async p => { const r = await kald('aaben', {'X-Id': p.id}); if (r.status !== 410 && !r.ok) throw new Error('postkasse'); return r.ok; };
  async function send(p, blob) {
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const laast = await crypto.subtle.encrypt({name: 'AES-GCM', iv}, await noegle(p.raa, 'encrypt'), await blob.arrayBuffer());
    const r = await kald('laeg', {'X-Id': p.id, 'Content-Type': 'application/octet-stream'}, new Blob([iv, laast]));
    if (r.status === 410) return false;
    if (!r.ok) throw new Error('postkasse');
    return true;
  }
  return {klar, findes: () => findes, aabn, adresse, erAaben, send};
})();
