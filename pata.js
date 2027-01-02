// Aik hi server aur aik hi database, lekin teen tarah ki website. Kaunsi hai, yeh pate (Host) se pata chalta hai:
//   markaz   www.<domain>        Madaris-e-Ahle Sunnat (private): Admin aur Mohtamim, tamam madaris
//   madrasa  <pata>.<domain>     (private) sirf usi madrase ke log aur usi ka data
//   start    start.<domain>      sab ke liye: Nazim yahan account bana kar apna madrasa kholta hai. Jin madaris ki apni website nahin woh yahin (aur www par bhi) chalte hain. DNS lagne tak yahi safha www.<domain>/start par hai.
//   ek       IP (127.0.0.1)      sirf computer par chalate waqt: dono aik hi darwaze par
// Pata sirf tang karta hai ke kaun kahan baith sakta hai; ijazat hamesha access.js se hi aati hai.
const MARKAZ = { n: ['Madaris-e-Ahle Sunnat', 'مدارسِ اہلِ سنت'], t: ['Karachi', 'کراچی'], apna: false };
const START = 'start';
// yeh pate kisi madrase ko nahin milte
const BAND = new Set('www,mail,email,smtp,imap,pop,ftp,webmail,cpanel,ns,ns1,ns2,mx,api,app,admin,cdn,static,test,staging,autodiscover,autoconfig,localhost,status,login,join,portal,start'.split(','));

module.exports = (db, env) => {
  const DOMAIN = (env.DOMAIN || 'madariseahlesunnatmanagement.com').toLowerCase();
  db.exec('CREATE TABLE IF NOT EXISTS pate(slug TEXT PRIMARY KEY, mid INTEGER NOT NULL UNIQUE) WITHOUT ROWID');
  const ONE = db.prepare('SELECT m.* FROM pate p JOIN madaris m ON m.id=p.mid WHERE p.slug=?'), OF = db.prepare('SELECT slug FROM pate WHERE mid=?');
  const slug = mid => mid > 0 ? OF.get(mid)?.slug || '' : '';
  const host = req => String(req.headers.host || '').toLowerCase().replace(/\.(?=:|$)/, '');

  function kahan(req) { // {ek} | {mid: 0} | {mid: 0, start: true} | {mid, slug, m} | {ghalat: true}
    const h = host(req).replace(/:\d+$/, ''); if (!env.RENDER && /^(\d+\.\d+\.\d+\.\d+|\[.*\])$/.test(h)) return { ek: true, mid: 0, slug: '', m: null };
    const s = h.endsWith('.' + DOMAIN) ? h.slice(0, -DOMAIN.length - 1) : !env.RENDER && h.endsWith('.localhost') ? h.slice(0, -10) : '';
    if (!s || s === 'www') return { mid: 0, slug: '', m: null };
    if (s === START) return { mid: 0, slug: '', m: null, start: true };
    const m = ONE.get(s); return m ? { mid: m.id, slug: s, m } : { mid: 0, slug: '', m: null, ghalat: true };
  }
  // r: aik rukniyat (mid, slug). Kya woh is website par khulti hai?
  const yahan = (site, r) => !!site.ek || (site.mid ? r.mid === site.mid : !r.slug && (!site.start || r.mid > 0));
  // us website ka poora pata; '' = yahi website
  function url(req, s = '') {
    const h = host(req); if (!env.RENDER && !h.endsWith(DOMAIN)) { const l = /(?:^|\.)localhost(:\d+)?$/.exec(h); return l ? `http://${s ? s + '.' : ''}localhost${l[1] || ''}` : ''; }
    return `https://${s || 'www'}.${DOMAIN}`;
  }
  // naam, jagah aur logo. apna: pehla madrasa (logo.png aur poster usi ke hain)
  const ghar = m => !m ? MARKAZ : { n: [m.name, m.id === 1 && /^darul uloom memon( masjid)?$/i.test(m.name) ? m.name.length > 17 ? 'دارالعلوم میمن مسجد' : 'دارالعلوم میمن' : m.name],
    t: [[m.area, m.city].filter(Boolean).join(', '), m.id === 1 && m.area === 'New Memon Masjid' && m.city === 'Karachi' ? 'نیو میمن مسجد، کراچی' : [m.area, m.city].filter(Boolean).join('، ')], apna: m.id === 1 };

  // naya pata durust hai? wajah wapas aati hai. Asli server par pehle dekha jata hai ke pata waqai yahan tak pahunchta hai, warna us madrase ke log bahar reh jate.
  async function jaanch(s, mid) {
    if (!/^[a-z0-9](?:[a-z0-9-]{1,38}[a-z0-9])$/.test(s) || BAND.has(s)) return 'Website ka pata chhote English harf aur number mein likhein (3 se 40), jaise madrasanoor.';
    const o = ONE.get(s); if (o && o.id !== mid) return `"${s}" pata pehle se ${o.name} ka hai.`;
    if (env.RENDER && !o && !await fetch(`https://${s}.${DOMAIN}/healthz`, { signal: AbortSignal.timeout(8000) }).then(r => r.json()).then(j => j.ok === true).catch(() => false)) return `https://${s}.${DOMAIN} abhi nahin chal raha. Pehle Render ke Custom Domains aur domain ki DNS mein yeh pata lagayein, phir yahan likhein.`;
    return '';
  }
  const rakho = (mid, s) => { db.prepare('DELETE FROM pate WHERE mid=?').run(mid); if (s) db.prepare('INSERT INTO pate(slug,mid) VALUES(?,?)').run(s, mid); };
  return { DOMAIN, MARKAZ, START, slug, kahan, yahan, url, ghar, jaanch, rakho };
};
