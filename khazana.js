// Khazana: har madrase ka data apne alag khane (mid) mein. Save par sirf wohi cheez likhi jati hai jo badli,
// is liye hazaron madaris ek saath kaam karein to bhi server halka rehta hai. Har sawal mein mid lazmi hai: bina mid ke koi data nahin nikalta.
const zlib = require('zlib'), crypto = require('crypto');
const { ALL } = require('./access'), { COLS, DAY, MONTH, ginti } = require('./khulasa');

const DAILY = new Set(['satt', 'prog', 'tatt', 'hazri']); // roz wale record: har din ka aik khana (chhota kar ke)
const RECENT = 130, LEAST = 40, CAP = 12000; // app ko itne din ka roz wala record milta hai; purana register se nikalta hai
const KEEP = 29; // itni pichli tabdeeliyan wapas ho sakti hain
const key = x => x && typeof x === 'object' ? String(x.id) : String(x);
const dayOf = x => /^\d{4}-\d\d-\d\d$/.test(x?.date) ? x.date : '~'; // tareekh ke baghair: aik alag khana
const pack = v => zlib.deflateRawSync(JSON.stringify(v)), unpack = b => JSON.parse(zlib.inflateRawSync(b));
const pkt = (n = 0) => new Date(Date.now() + 18e6 + n * 864e5).toISOString().slice(0, 10);

// yaad-dasht ki hadd: jo der se istemal nahin hua woh pehle nikalta hai
function lru(max, size) {
  const m = new Map(); let n = 0;
  return { get(k) { const v = m.get(k); if (v) { m.delete(k); m.set(k, v); } return v; },
    set(k, v) { this.del(k); m.set(k, v); n += size(v); for (const x of m.keys()) { if (n <= max || m.size < 2) break; this.del(x); } return v; },
    del(k) { const v = m.get(k); if (v) { m.delete(k); n -= size(v); } }, clear() { m.clear(); n = 0; } };
}

function khazana(db, { staff = () => [], ready = false } = {}) { // ready: backup file, sirf parhna
  if (!ready) db.exec(`CREATE TABLE IF NOT EXISTS rows(mid INTEGER NOT NULL, t TEXT NOT NULL, k TEXT NOT NULL, ord INTEGER NOT NULL, j BLOB NOT NULL, PRIMARY KEY(mid,t,k)) WITHOUT ROWID;
    CREATE TABLE IF NOT EXISTS undo(mid INTEGER NOT NULL, rev INTEGER NOT NULL, at TEXT NOT NULL, was TEXT NOT NULL, name TEXT NOT NULL, what TEXT NOT NULL, j BLOB NOT NULL, PRIMARY KEY(mid,rev)) WITHOUT ROWID;
    CREATE TABLE IF NOT EXISTS photos(mid INTEGER NOT NULL, id TEXT NOT NULL, data BLOB NOT NULL, PRIMARY KEY(mid,id));
    CREATE TABLE IF NOT EXISTS kitab(mid INTEGER PRIMARY KEY, rev INTEGER NOT NULL, at TEXT NOT NULL, meta TEXT NOT NULL, day TEXT NOT NULL DEFAULT '', ${COLS.map(c => c + ' INTEGER NOT NULL DEFAULT 0').join(', ')})`);
  const q = {}, sql = s => q[s] ||= db.prepare(s), cache = lru(250000, c => c.n + 50);
  const rev = mid => sql('SELECT rev FROM kitab WHERE mid=?').get(mid)?.rev ?? 0;
  const book = mid => sql('SELECT rev, at, meta FROM kitab WHERE mid=?').get(mid) || { rev: 0, at: new Date().toISOString(), meta: '{}' };

  // kachcha data: Map<table, Map<id, {o, x}>>
  function raw(mid, all) {
    const T = new Map(ALL.map(t => [t, new Map()])), of = t => { if (!T.has(t)) T.set(t, new Map()); return T.get(t); };
    for (const r of sql("SELECT t, k, ord, j FROM rows WHERE mid=? AND t NOT IN ('satt','prog','tatt','hazri') ORDER BY t, ord DESC").all(mid)) of(r.t).set(r.k, { o: r.ord, x: JSON.parse(r.j) });
    const from = all ? '' : pkt(-RECENT), least = pkt(-LEAST);
    for (const t of DAILY) { let n = 0; const m = of(t); for (const r of sql('SELECT k, j FROM rows WHERE mid=? AND t=? AND k>=? ORDER BY k DESC').all(mid, t, from)) { if (!all && n > CAP && r.k < least) break; for (const x of unpack(r.j)) { m.set(key(x), { o: 0, x }); n++; } } }
    return T;
  }
  const plain = T => { const d = {}; for (const [t, m] of T) d[t] = [...m.values()].map(r => r.x); return d; };
  function hot(mid) {
    let c = cache.get(mid); if (c) return c;
    const T = raw(mid), b = book(mid), max = {}; let n = 0;
    for (const [t, m] of T) { n += m.size; max[t] = 0; for (const r of m.values()) if (r.o > max[t]) max[t] = r.o; }
    return cache.set(mid, { rev: b.rev, max, n, store: { ...JSON.parse(b.meta), db: plain(T) } });
  }
  // har dafa upar ka khaka naya: badalne wala asal yaad-dasht ko nahin chherta jab tak save na ho
  const load = mid => { const s = hot(mid).store; return { ...s, auth: { ...s.auth }, db: { ...s.db } }; };
  const loadAll = mid => ({ ...JSON.parse(book(mid).meta), db: plain(raw(mid, true)) });

  // tasveer alag khane mein, record mein sirf us ka pata. Wohi tasveer dobara aaye to dobara jagah nahin leti.
  function photo(mid, p) {
    const m = /^data:image\/(\w+);base64,(.+)$/.exec(p); if (!m) return p;
    const data = Buffer.from(m[2], 'base64'), id = crypto.createHash('sha256').update(data).digest('hex').slice(0, 24) + '.' + m[1];
    sql('INSERT OR IGNORE INTO photos VALUES(?,?,?)').run(mid, id, data); return '/p/' + id;
  }
  const picture = (mid, id) => sql('SELECT data FROM photos WHERE mid=? AND id=?').get(mid, id)?.data;
  const inline = (mid, x) => { const m = typeof x?.photo === 'string' && /^\/p\/([\w.]+)$/.exec(x.photo), b = m && picture(mid, m[1]); return b ? { ...x, photo: `data:image/${m[1].split('.')[1]};base64,${Buffer.from(b).toString('base64')}` } : x; };
  // backup: tasveeron samait poora data, purani shakal mein
  function whole(mid) { const s = loadAll(mid); for (const t in s.db) s.db[t] = s.db[t].map(x => inline(mid, x)); return s; }

  function summary(mid, store = load(mid)) {
    const day = pkt(), s = ginti(store.db, staff(mid), day);
    sql(`UPDATE kitab SET day=?, ${COLS.map(c => c + '=?').join(', ')} WHERE mid=?`).run(day, ...COLS.map(c => Math.round(s[c]) || 0), mid); return s;
  }
  function turn(mid, store, name, what, undo) { // naya number, wapsi ka rasta, khulasa
    const b = book(mid), r = b.rev + 1, at = new Date().toISOString(), { db: _, ...meta } = store;
    sql('INSERT INTO kitab(mid,rev,at,meta) VALUES(?,?,?,?) ON CONFLICT(mid) DO UPDATE SET rev=excluded.rev, at=excluded.at, meta=excluded.meta').run(mid, r, at, JSON.stringify(meta));
    if (b.rev && undo) { sql('INSERT INTO undo VALUES(?,?,?,?,?,?,?)').run(mid, r, at, b.at, name, JSON.stringify(what), pack({ meta: b.meta, ...undo })); sql('DELETE FROM undo WHERE mid=? AND rev<=?').run(mid, r - KEEP); }
    return r;
  }

  // apply() ki fehrist (log) ke mutabiq sirf badli hui cheezein likhna. Hamesha transaction ke andar.
  function commit(mid, store, log, name = '') {
    const c = hot(mid), what = {}, undo = [], adds = {}, days = new Map();
    const day = (t, d) => { const k = t + '|' + d; if (!days.has(k)) { const r = sql('SELECT j FROM rows WHERE mid=? AND t=? AND k=?').get(mid, t, d); days.set(k, r ? unpack(r.j) : []); } return days.get(k); };
    for (const e of log) {
      const w = e.action + ' ' + e.t; what[w] = (what[w] || 0) + 1;
      if (e.t === 'pay' || e.t === 'name') continue; // yeh meta mein hain
      if (e.row && typeof e.row === 'object' && String(e.row.photo || '').startsWith('data:')) e.row.photo = photo(mid, e.row.photo);
      if (DAILY.has(e.t)) {
        const a = e.was && dayOf(e.was), b = e.row && dayOf(e.row); let was = e.was || null;
        if (a && a !== b) { const l = day(e.t, a), i = l.findIndex(x => key(x) === e.id); if (i >= 0) l.splice(i, 1); }
        if (b) { const l = day(e.t, b), i = l.findIndex(x => key(x) === e.id); if (i >= 0) { was ||= l[i]; l[i] = e.row; } else l.unshift(e.row); }
        undo.push([e.t, e.id, was]); continue;
      }
      const old = sql('SELECT ord, j FROM rows WHERE mid=? AND t=? AND k=?').get(mid, e.t, e.id); undo.push([e.t, e.id, old ? JSON.parse(old.j) : null, old?.ord]);
      if (e.action === 'delete') sql('DELETE FROM rows WHERE mid=? AND t=? AND k=?').run(mid, e.t, e.id);
      else if (old) sql('UPDATE rows SET j=? WHERE mid=? AND t=? AND k=?').run(JSON.stringify(e.row), mid, e.t, e.id);
      else (adds[e.t] ||= []).push(e.row);
    }
    for (const t in adds) for (const x of adds[t].reverse()) sql('INSERT OR REPLACE INTO rows VALUES(?,?,?,?,?)').run(mid, t, key(x), c.max[t] = (c.max[t] || 0) + 1, JSON.stringify(x));
    for (const [k, l] of days) { const [t, d] = k.split('|'); if (l.length) sql('INSERT OR REPLACE INTO rows VALUES(?,?,?,0,?)').run(mid, t, d, pack(l)); else sql('DELETE FROM rows WHERE mid=? AND t=? AND k=?').run(mid, t, d); }
    c.rev = turn(mid, store, name, what, { log: undo }); let n = 0; for (const t in store.db) n += store.db[t].length;
    cache.set(mid, { rev: c.rev, max: c.max, n, store }); summary(mid, store); return c.rev;
  }
  // poora madrasa aik saath: naya madrasa, purani shakal se tabdeeli, ya backup wapas lana
  function replace(mid, store, name = '', what = { restore: 1 }, start) {
    const old = rev(mid) && pack(plain(raw(mid, true))).toString('base64'), put = sql('INSERT INTO rows VALUES(?,?,?,?,?)'), db1 = store.db || {}; let lost = 0;
    db.prepare('DELETE FROM rows WHERE mid=?').run(mid);
    for (const t in db1) {
      if (!Array.isArray(db1[t])) continue; const m = new Map(db1[t].map(x => [key(x), x])); lost += db1[t].length - m.size;
      for (const x of m.values()) if (typeof x === 'object' && String(x.photo || '').startsWith('data:')) x.photo = photo(mid, x.photo);
      if (DAILY.has(t)) { const days = new Map(); for (const x of m.values()) { const d = dayOf(x); days.has(d) ? days.get(d).push(x) : days.set(d, [x]); } for (const [d, l] of days) put.run(mid, t, d, 0, pack(l)); }
      else { let o = m.size; for (const [k, x] of m) put.run(mid, t, k, o--, JSON.stringify(x)); }
    }
    if (start && !rev(mid)) sql('INSERT INTO kitab(mid,rev,at,meta) VALUES(?,?,?,?)').run(mid, start, new Date().toISOString(), '{}');
    cache.del(mid); turn(mid, store, name, what, old ? { full: old } : null); summary(mid); return lost;
  }
  // rev wali haalat: aakhri tabdeeli se peechhe chalte hue har cheez wapas
  function back(mid, want) {
    const now = rev(mid); if (want === now) return loadAll(mid);
    const l = sql('SELECT rev, j FROM undo WHERE mid=? AND rev>? ORDER BY rev DESC').all(mid, want); if (!(want < now) || l.at(-1)?.rev !== want + 1) return null;
    let T = raw(mid, true), meta;
    for (const u of l) {
      const e = unpack(u.j); meta = e.meta;
      if (e.full) { const d = unpack(Buffer.from(e.full, 'base64')); T = new Map(Object.entries(d).map(([t, a]) => { let o = a.length; return [t, new Map(a.map(x => [key(x), { o: o--, x }]))]; })); continue; }
      for (const [t, k, was, o] of e.log.reverse()) { if (!T.has(t)) T.set(t, new Map()); if (was === null) T.get(t).delete(k); else T.get(t).set(k, { o: o ?? T.get(t).get(k)?.o ?? 0, x: was }); }
    }
    for (const [t, m] of T) T.set(t, new Map([...m].sort((a, b) => DAILY.has(t) ? (dayOf(b[1].x) > dayOf(a[1].x) ? 1 : dayOf(b[1].x) < dayOf(a[1].x) ? -1 : 0) : b[1].o - a[1].o)));
    return { ...JSON.parse(meta), db: plain(T) };
  }
  function versions(mid) {
    const b = book(mid), l = sql('SELECT rev, at, was, name, what FROM undo WHERE mid=? ORDER BY rev DESC').all(mid), list = l.map(v => ({ rev: v.rev, at: v.at, by: v.name, what: JSON.parse(v.what), now: v.rev === b.rev }));
    list.push(l.length ? { rev: l.at(-1).rev - 1, at: l.at(-1).was, by: '', what: {}, now: false } : { rev: b.rev, at: b.at, by: '', what: {}, now: true }); return list;
  }
  // tamam madaris ki fehrist ke liye: aaj aur is mahine ki taaza ginti (purane din ki ginti sifr)
  const live = (day = pkt()) => Object.fromEntries(COLS.map(c => [c, DAY.includes(c) ? `(CASE WHEN k.day='${day}' THEN k.${c} ELSE 0 END)` : MONTH.includes(c) || c === 'paidsum' ? `(CASE WHEN k.day>='${day.slice(0, 7)}-01' THEN k.${c} ELSE 0 END)` : 'k.' + c]));
  const size = mid => sql('SELECT COALESCE(SUM(length(j)),0) n FROM rows WHERE mid=?').get(mid).n;
  const month = (mid, m) => { const s = load(mid), d = { ...s.db }; for (const t of DAILY) d[t] = sql('SELECT j FROM rows WHERE mid=? AND t=? AND k>=? AND k<=?').all(mid, t, m + '-01', m + '-31').flatMap(r => unpack(r.j)); return d; }; // purana mahina bhi
  // tamam madaris ki amle wali fehrist: poora madrasa khole baghair sirf ustad aur us din ki hazri
  const amla = (mid, day) => ({ teachers: sql("SELECT j FROM rows WHERE mid=? AND t='teachers' ORDER BY ord DESC").all(mid).map(r => JSON.parse(r.j)), ...Object.fromEntries(['hazri', 'tatt'].map(t => { const r = sql('SELECT j FROM rows WHERE mid=? AND t=? AND k=?').get(mid, t, day); return [t, r ? unpack(r.j) : []]; })) });
  return { amla, rev, load, loadAll, whole, commit, replace, back, versions, summary, live, size, month, picture, forget: mid => mid === undefined ? cache.clear() : cache.del(mid), lru };
}
module.exports = { khazana, lru, pkt, DAILY, unpack };
