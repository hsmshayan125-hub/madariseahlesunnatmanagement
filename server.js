// Madarsa server: Node 22.13+ (SQLite built in). Gmail ke liye nodemailer.
const http = require('http'), fs = require('fs'), path = require('path'), crypto = require('crypto'), zlib = require('zlib');
const { DatabaseSync } = require('node:sqlite');
try { process.loadEnvFile(path.join(__dirname, '.env')); } catch {}
const env = process.env;
const PORT = env.PORT || 3000, HOST = env.HOST || (env.RENDER ? '0.0.0.0' : '127.0.0.1');
const DATA = env.DATA_DIR || path.join(__dirname, 'data');
fs.mkdirSync(DATA, { recursive: true });
const db = new DatabaseSync(path.join(DATA, 'madarsa.db'));
db.exec(`PRAGMA busy_timeout=5000; PRAGMA synchronous=FULL;
CREATE TABLE IF NOT EXISTS store(rev INTEGER PRIMARY KEY, json TEXT NOT NULL, at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS auth(id INTEGER PRIMARY KEY CHECK(id=1), salt TEXT, hash TEXT)`);
const { view, apply, clean, ALL, ROLES, PERM, rank, manages } = require('./access');
const { today } = require('./madadgar');
const BK = path.join(DATA, 'backups'); fs.mkdirSync(BK, { recursive: true });
function snapshot(name) {
  const f = path.join(BK, name + '.db');
  if (!fs.existsSync(f)) db.exec(`VACUUM INTO '${f.replace(/'/g, "''")}'`);
}
const hasTable = n => !!db.prepare("SELECT 1 FROM sqlite_master WHERE name=?").get(n);
if (!hasTable('accounts')) snapshot('pehle-stage0'); // badlao se pehle backup
// mid: kis madrase ka banda hai. 0 = tamam madaris
const ACCOUNTS = `(id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT UNIQUE COLLATE NOCASE NOT NULL, role TEXT NOT NULL,
  cls TEXT NOT NULL DEFAULT '', salt TEXT NOT NULL, hash TEXT NOT NULL, mid INTEGER NOT NULL DEFAULT 1)`;
db.exec(`CREATE TABLE IF NOT EXISTS accounts${ACCOUNTS};
CREATE TABLE IF NOT EXISTS madaris(id INTEGER PRIMARY KEY, name TEXT NOT NULL, area TEXT NOT NULL DEFAULT '', city TEXT NOT NULL DEFAULT '', phone TEXT NOT NULL DEFAULT '', active INTEGER NOT NULL DEFAULT 1, at TEXT NOT NULL)`);
const hasCol = (t, c) => db.prepare(`PRAGMA table_info(${t})`).all().some(x => x.name === c);
// ek dafa: naye ohday. Purana sab se bara account "Admin Director" banta hai; baqi sab apni jagah, apne purane password ke saath rehte hain.
if (!hasCol('accounts', 'mid')) {
  snapshot('pehle-ohday');
  db.exec(`BEGIN; CREATE TABLE accounts_new${ACCOUNTS};
    INSERT INTO accounts_new(id,name,role,cls,salt,hash) SELECT id,name,role,cls,salt,hash FROM accounts;
    DROP TABLE accounts; ALTER TABLE accounts_new RENAME TO accounts;
    UPDATE accounts SET role='director', mid=0 WHERE id=(SELECT id FROM accounts WHERE role='principal' ORDER BY (name='admin') DESC, id LIMIT 1); COMMIT`);
}
const daily = () => {
  snapshot('madarsa-' + new Date().toISOString().slice(0, 10));
  fs.readdirSync(BK).filter(f => f.startsWith('madarsa-')).sort().slice(0, -14).forEach(f => fs.unlinkSync(path.join(BK, f)));
};
daily(); setInterval(() => { try { daily(); } catch (e) { console.error('Backup:', e.message); } }, 3600e3).unref();

// taaza data memory mein rehta hai: har sawal par database nahin parhna parta. Server ek hi hai, is liye alag cache (Redis) ki zaroorat nahin.
// har madrase ka data alag table mein: pehla madrasa "store" (purana data, jagah wahi), baqi "store_2", "store_3"...
const T = mid => mid === 1 ? 'store' : 'store_' + (mid | 0);
const fresh = mid => db.prepare(`SELECT rev, json FROM ${T(mid)} ORDER BY rev DESC LIMIT 1`).get() || { rev: 0, json: null };
const cur = new Map(), seen = new Map();
const latest = mid => { let c = cur.get(mid); if (!c) cur.set(mid, c = fresh(mid)); return c; };
const viewJson = me => { // har role/class ka tayyar jawab, jab tak data na badle
  const rev = latest(me.mid).rev, k = me.role + '|' + me.cls;
  let s = seen.get(me.mid); if (s?.rev !== rev) seen.set(me.mid, s = { rev, map: new Map() });
  if (!s.map.has(k)) s.map.set(k, JSON.stringify(view(load(me), me)));
  return s.map.get(k);
};
const load = me => { const s = JSON.parse(latest(me.mid).json || '{}'); s.db ||= {}; return s; };
const hash = (p, s) => crypto.scryptSync(p, s, 32).toString('hex');
const same = (a, b) => crypto.timingSafeEqual(crypto.createHash('sha256').update(a).digest(), crypto.createHash('sha256').update(b).digest());
const count = () => db.prepare('SELECT COUNT(*) n FROM accounts').get().n;
const byName = n => db.prepare('SELECT * FROM accounts WHERE name=?').get(n);
function setAccount(name, role, cls, pass, mid) {
  const old = byName(name), salt = pass ? crypto.randomBytes(16).toString('hex') : old.salt;
  db.prepare(`INSERT INTO accounts(name,role,cls,salt,hash,mid) VALUES(?,?,?,?,?,?)
    ON CONFLICT(name) DO UPDATE SET role=excluded.role, cls=excluded.cls, salt=excluded.salt, hash=excluded.hash, mid=excluded.mid`)
    .run(name, role, cls, salt, pass ? hash(pass, salt) : old.hash, mid);
}
// purana server password "admin" account ban jata hai
if (!count()) {
  const old = db.prepare('SELECT salt, hash FROM auth WHERE id=1').get();
  if (env.APP_PASSWORD) setAccount('admin', 'director', '', env.APP_PASSWORD, 0);
  else if (old) db.prepare("INSERT INTO accounts(name,role,salt,hash,mid) VALUES('admin','director',?,?,0)").run(old.salt, old.hash);
}
// APP_PASSWORD sirf pehli dafa; password bhool jayein to ADMIN_RESET=1 ek dafa
if (env.ADMIN_RESET === '1' && env.APP_PASSWORD) setAccount('admin', 'director', '', env.APP_PASSWORD, 0);
db.exec(`CREATE TABLE IF NOT EXISTS audit(id INTEGER PRIMARY KEY, at TEXT, name TEXT, role TEXT, action TEXT, tbl TEXT, rid TEXT, before TEXT, after TEXT);
CREATE TABLE IF NOT EXISTS ops(token TEXT PRIMARY KEY, uid INTEGER, op TEXT, exp INTEGER, result TEXT);
CREATE TABLE IF NOT EXISTS sessions(id TEXT PRIMARY KEY, uid INTEGER NOT NULL, exp INTEGER NOT NULL, mid INTEGER NOT NULL DEFAULT 1);
CREATE TABLE IF NOT EXISTS sehat(day TEXT PRIMARY KEY, req INTEGER NOT NULL, err INTEGER NOT NULL, slow INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS audit_at ON audit(at)`);
if (!hasCol('audit', 'mid')) db.exec('ALTER TABLE audit ADD COLUMN mid INTEGER NOT NULL DEFAULT 1');
const audit = (me, action, tbl = '', rid = '', before, after) => db.prepare('INSERT INTO audit(at,name,role,action,tbl,rid,before,after,mid) VALUES(?,?,?,?,?,?,?,?,?)')
  .run(new Date().toISOString(), me.name, me.role || '', action, tbl, rid, JSON.stringify(before) ?? null, JSON.stringify(after) ?? null, me.mid || 0);
function tx(fn) { db.exec('BEGIN'); try { const r = fn(); db.exec('COMMIT'); return r; } catch (e) { db.exec('ROLLBACK'); cur.clear(); throw e; } }
function saveStore(store, mid) {
  const rev = latest(mid).rev + 1, json = JSON.stringify(store);
  db.prepare(`INSERT INTO ${T(mid)} VALUES(?,?,?)`).run(rev, json, new Date().toISOString());
  db.prepare(`DELETE FROM ${T(mid)} WHERE rev <= ?`).run(rev - 30); // aakhri 30 versions
  cur.set(mid, { rev, json });
}
const commit = (store, me, log) => { saveStore(store, me.mid); for (const l of log) audit(me, l.action, l.t, l.id, l.before, l.after); };

// madaris: pehla madrasa wahi hai jis ka data pehle se mojood hai
const FIRST = { mid: 1 }, madrasa = id => db.prepare('SELECT * FROM madaris WHERE id=?').get(id | 0);
if (!madrasa(1)) db.prepare('INSERT INTO madaris VALUES(1,?,?,?,?,1,?)').run(load(FIRST).auth?.n || 'Darul Uloom Memon', 'New Memon Masjid', 'Karachi', '', new Date().toISOString());
const madaris = () => db.prepare('SELECT * FROM madaris ORDER BY active DESC, id').all();
const line = (v, max = 120) => clean(String(v ?? '')).replace(/\s+/g, ' ').trim().slice(0, max);
function addMadrasa(me, m) {
  const name = line(m.name), area = line(m.area);
  if (name.length < 3) throw new Error('Madrase ka naam likhein.');
  if (madaris().some(x => x.name.toLowerCase() === name.toLowerCase() && x.area.toLowerCase() === area.toLowerCase())) throw new Error(`"${name}" pehle se list mein hai.`);
  return tx(() => {
    const id = db.prepare('SELECT MAX(id)+1 id FROM madaris').get().id;
    db.exec(`CREATE TABLE IF NOT EXISTS ${T(id)}(rev INTEGER PRIMARY KEY, json TEXT NOT NULL, at TEXT NOT NULL)`);
    db.prepare('INSERT INTO madaris VALUES(?,?,?,?,?,1,?)').run(id, name, area, line(m.city) || 'Karachi', line(m.phone, 40), new Date().toISOString());
    saveStore({ db: {}, auth: { n: name } }, id); audit({ ...me, mid: id }, 'madrasa-add', 'madaris', String(id), undefined, { name, area });
    return id;
  });
}
function editMadrasa(me, old, m) {
  const name = line(m.name);
  if (name.length < 3) throw new Error('Madrase ka naam likhein.');
  tx(() => {
    db.prepare('UPDATE madaris SET name=?, area=?, city=?, phone=? WHERE id=?').run(name, line(m.area), line(m.city) || 'Karachi', line(m.phone, 40), old.id);
    if (name !== old.name) { const s = load({ mid: old.id }); s.auth = { ...s.auth, n: name }; saveStore(s, old.id); }
    audit({ ...me, mid: old.id }, 'madrasa-edit', 'madaris', String(old.id), old, madrasa(old.id));
  });
}
const stats = new Map(); // ginti sirf tab dobara hoti hai jab us madrase ka data badle
function stat(id) {
  const day = today(), k = latest(id).rev + day;
  if (stats.get(id)?.k !== k) {
    const d = load({ mid: id }).db, a = t => d[t] || [], sum = (l, f) => l.reduce((n, x) => n + (Number(x[f]) || 0), 0), mo = day.slice(0, 7), now = a('satt').filter(x => x.date === day), acc = a('accounts').filter(x => String(x.date || '').startsWith(mo));
    stats.set(id, { k, v: { students: a('students').length, teachers: a('teachers').length, classes: a('classes').length, marked: now.length, present: now.filter(x => x.status === 'Present').length,
      income: sum(acc.filter(x => x.kind === 'Income'), 'amount'), expense: sum(acc.filter(x => x.kind === 'Expense'), 'amount') + sum(a('expenses').filter(x => String(x.d || '').startsWith(mo)), 'a') } });
  }
  return stats.get(id).v;
}
// login shuda banda kis madrase mein baitha hai. Tamam madaris wale (mid 0) khud chun sakte hain; baqi sirf apne madrase mein.
function seat(a, ses) {
  const all = a.mid === 0; let m = madrasa(all ? ses.mid || 1 : a.mid);
  if (!m?.active) { if (!all) return null; m = madaris()[0]; ses.mid = m.id; }
  return { ...a, all, home: a.mid, mid: m.id, mname: m.name };
}

// purane data ko ek dafa saaf karna (backup upar ho chuka hai)
if (latest(1).json) {
  const s = load(FIRST), c = clean(s);
  if (JSON.stringify(c) !== JSON.stringify(s)) { snapshot('pehle-safai'); saveStore(c, 1); }
  for (const a of db.prepare("SELECT id, cls FROM accounts WHERE cls<>''").all()) db.prepare('UPDATE accounts SET cls=? WHERE id=?').run(clean(a.cls), a.id);
}

function restore(me, data) {
  if (!data?.db || typeof data.db !== 'object' || !ALL.every(t => data.db[t] === undefined || Array.isArray(data.db[t]))) throw new Error('Yeh Madarsa backup nahin');
  snapshot('pehle-restore-' + new Date().toISOString().replace(/[:.]/g, '-'));
  fs.readdirSync(BK).filter(f => f.startsWith('pehle-restore-')).sort().slice(0, -10).forEach(f => fs.unlinkSync(path.join(BK, f)));
  tx(() => { const s = clean(data); s.auth = { ...s.auth, n: me.mname }; saveStore(s, me.mid); audit(me, 'restore'); });
}
function fromBackup(name, mid) {
  if (!fs.readdirSync(BK).includes(name)) throw new Error('Backup nahin mila');
  const b = new DatabaseSync(path.join(BK, name), { readOnly: true });
  try {
    if (!b.prepare('SELECT 1 FROM sqlite_master WHERE name=?').get(T(mid))) throw new Error('Is backup mein is madrase ka data nahin');
    const r = b.prepare(`SELECT json FROM ${T(mid)} ORDER BY rev DESC LIMIT 1`).get(); if (!r) throw new Error('Is backup mein data nahin'); return JSON.parse(r.json);
  }
  finally { b.close(); }
}

const sessions = new Map(), fails = new Map(), hits = new Map();
// login database mein bhi rehta hai (sirf nishan, asal cookie nahin): deploy ya restart par koi bahar nahin nikalta
const sha = t => crypto.createHash('sha256').update(t).digest('hex');
db.prepare('DELETE FROM sessions WHERE exp < ?').run(Date.now());
function session(sid) {
  if (!sid) return null;
  let s = sessions.get(sid);
  if (!s) { const r = db.prepare('SELECT uid, exp, mid FROM sessions WHERE id=?').get(sha(sid)); if (r) sessions.set(sid, s = { uid: r.uid, exp: r.exp, mid: r.mid }); }
  return s && s.exp > Date.now() ? s : null;
}
function endSession(sid) { if (sid) { sessions.delete(sid); db.prepare('DELETE FROM sessions WHERE id=?').run(sha(sid)); } }
// ek waqt mein kitni dafa: hadd se zyada ho to true
const over = (key, max, ms) => { const now = Date.now(); let h = hits.get(key); if (!h || now > h.end) hits.set(key, h = { n: 0, end: now + ms }); return ++h.n > max; };
const many = (key, max) => { const h = hits.get(key); return !!h && Date.now() < h.end && h.n >= max; };
// bahar ke kaam (AI, awaz) ek saath sirf itne; baqi apni baari ka intezar karte hain
const lane = max => { let n = 0; const wait = []; return async fn => { while (n >= max) await new Promise(ok => wait.push(ok)); n++; try { return await fn(); } finally { n--; wait.shift()?.(); } }; };
const aiLane = lane(3), ttsLane = lane(3);

// sehat: kitni requests theek chali. Hisaab memory mein jama hota hai aur har minute ek hi dafa likha jata hai.
const GOAL = 99.5, tally = { req: 0, err: 0, slow: 0 }, started = new Date().toISOString();
function flush() {
  if (!tally.req) return;
  db.prepare(`INSERT INTO sehat VALUES(?,?,?,?) ON CONFLICT(day) DO UPDATE SET req=req+excluded.req, err=err+excluded.err, slow=slow+excluded.slow`)
    .run(new Date().toISOString().slice(0, 10), tally.req, tally.err, tally.slow);
  db.exec('DELETE FROM sehat WHERE day NOT IN (SELECT day FROM sehat ORDER BY day DESC LIMIT 90)');
  tally.req = tally.err = tally.slow = 0;
}
setInterval(() => { try { flush(); } catch (e) { console.error('Sehat:', e.message); } }, 60e3).unref();
function health(me) {
  flush();
  const r = db.prepare("SELECT COALESCE(SUM(req),0) req, COALESCE(SUM(err),0) err, COALESCE(SUM(slow),0) slow FROM (SELECT * FROM sehat ORDER BY day DESC LIMIT 30)").get();
  const allowed = r.req * (100 - GOAL) / 100, snaps = fs.readdirSync(BK).filter(f => f.startsWith('madarsa-')).sort();
  return { goal: GOAL, req: r.req, err: r.err, slow: r.slow, ok: r.req ? +(100 - r.err / r.req * 100).toFixed(2) : 100, budget: allowed ? Math.max(0, Math.round((1 - r.err / allowed) * 100)) : 100,
    started, rev: latest(me.mid).rev, size: (latest(me.mid).json || '').length, backups: snaps.length, lastBackup: snaps.at(-1)?.slice(8, 18) || '', email: gmailOn(), ai: !!env.ANTHROPIC_API_KEY };
}
// aakhri 30 save: kab, kis ne, kya badla
function versions(me) {
  const list = db.prepare(`SELECT rev, at, length(json) size FROM ${T(me.mid)} ORDER BY rev DESC`).all();
  const log = list.length ? db.prepare('SELECT at, name, action, tbl FROM audit WHERE at >= ? AND mid=? ORDER BY id').all(list.at(-1).at, me.mid) : [];
  return list.map((v, i) => {
    const end = i ? list[i - 1].at : '9', part = log.filter(a => a.at >= v.at && a.at < end && /^(add|edit|delete|restore)$/.test(a.action)), what = {};
    for (const a of part) { const k = a.action + (a.tbl ? ' ' + a.tbl : ''); what[k] = (what[k] || 0) + 1; }
    return { ...v, now: i === 0, by: [...new Set(part.map(a => a.name))].join(', '), what };
  });
}
const VOICE = () => env.ELEVENLABS_VOICE_ID || 'bfGb7JTLUnZebZRiFYyq';
const getOp = (me, token) => { const r = db.prepare('SELECT * FROM ops WHERE token=? AND uid=?').get(token, me.id); return r && { ...r, op: JSON.parse(r.op), result: r.result && JSON.parse(r.result) }; };
const gtech = require('./guftagu')({
  load, env, audit: (me, said) => audit(me, 'ai', '', '', undefined, { said }),
  ops: {
    get: getOp, del: token => db.prepare('DELETE FROM ops WHERE token=? AND result IS NULL').run(token),
    put(me, op) {
      db.prepare('DELETE FROM ops WHERE exp < ?').run(Date.now() - 86400e3);
      const token = crypto.randomBytes(16).toString('hex');
      db.prepare('INSERT INTO ops(token,uid,op,exp) VALUES(?,?,?,?)').run(token, me.id, JSON.stringify(op), Date.now() + 5 * 60e3);
      return token;
    }
  },
  save: (store, me, log, token, result) => tx(() => { if (store) commit(store, me, log); db.prepare('UPDATE ops SET result=? WHERE token=?').run(JSON.stringify(result), token); })
});
setInterval(() => { const now = Date.now(); for (const [k, v] of sessions) if (v.exp < now) sessions.delete(k); for (const [k, v] of fails) if (v.seen < now - 3600e3) fails.delete(k); for (const [k, h] of hits) if (now > h.end) hits.delete(k); db.prepare('DELETE FROM sessions WHERE exp < ?').run(now); }, 600e3).unref();
const kick = (uid, keep) => { for (const [k, v] of sessions) if (v.uid === uid && k !== keep) sessions.delete(k); db.prepare('DELETE FROM sessions WHERE uid=? AND id<>?').run(uid, sha(keep || '')); };


const gmailOn = () => !!(env.GMAIL_USER && env.GMAIL_APP_PASSWORD);
async function mail(to, subject, text, attachments) {
  const t = require('nodemailer').createTransport({ service: 'gmail', auth: { user: env.GMAIL_USER, pass: env.GMAIL_APP_PASSWORD.replace(/\s/g, '') } });
  await t.sendMail({ from: env.GMAIL_USER, to, subject, text, attachments });
}
const backup = () => mail(env.GMAIL_USER, 'Madarsa backup ' + new Date().toISOString().slice(0, 10), 'Database backup is email ke saath hai (har madrase ki alag file).',
  madaris().map(m => ({ filename: `madarsa-${m.id}-backup.json`, content: latest(m.id).json || '{}' })));
let lastSent = '';
setInterval(() => { const r = madaris().map(m => latest(m.id).rev).join(); if (gmailOn() && r && r !== lastSent) backup().then(() => lastSent = r).catch(e => console.error('Backup email:', e.message)); }, 24 * 3600e3).unref();

// app ka code page ke andar likha hai is liye 'unsafe-inline' chahiye; lekin bahar ki kisi jagah se code nahin aa sakta aur data kahin bahar nahin ja sakta
const CSP = "default-src 'none'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' data: https://fonts.gstatic.com; img-src 'self' data: blob:; media-src 'self' data: blob:; connect-src 'self' data: blob:; worker-src 'self'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'; object-src 'none'";
const SAFE = { 'Content-Security-Policy': CSP, 'X-Content-Type-Options': 'nosniff', 'X-Frame-Options': 'DENY', 'Referrer-Policy': 'same-origin', 'X-Robots-Tag': 'noindex, nofollow',
  'Permissions-Policy': 'camera=(self), microphone=(self), geolocation=(), payment=(), usb=()', 'Cross-Origin-Opener-Policy': 'same-origin-allow-popups', ...(env.RENDER && { 'Strict-Transport-Security': 'max-age=31536000' }) };
const send = (res, code, body, type = 'application/json', extra = {}) => {
  res.writeHead(code, { 'Content-Type': type + '; charset=utf-8', 'Cache-Control': 'no-store', ...SAFE, ...extra });
  res.end(typeof body === 'string' || Buffer.isBuffer(body) ? body : JSON.stringify(body));
};
const read = (req, max) => new Promise((ok, no) => {
  const parts = []; let n = 0;
  req.on('data', c => { n += c.length; if (n > max) { no(new Error('too large')); req.destroy(); } else parts.push(c); });
  req.on('end', () => ok(Buffer.concat(parts).toString('utf8'))); req.on('error', no);
});
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const html = body => `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Darul Uloom Memon</title>
<style>body{font:16px system-ui;background:#111;color:#fff;max-width:420px;margin:40px auto;padding:0 16px}form{display:grid;gap:10px;margin:12px 0}
input,select,button{font:inherit;padding:12px;border-radius:10px;border:0}a{color:#e6c36a}</style>${body}`;
const field = (n, ph, type = 'text', extra = 'required') => `<input name="${n}" type="${type}" placeholder="${ph}" ${extra}>`;
const loginPage = require('./login');
function usersPage(me) {
  const passForm = `<h3>Apna password badlein</h3><form method="post" action="/password">${field('old', 'Purana password', 'password')}${field('password', 'Naya (kam az kam 8)', 'password', 'required minlength="8"')}<button>Badlein</button></form><a href="/">App par wapas</a>`;
  if (rank(me.role) < 70) return html(passForm);
  return html(`<h2>${esc(me.mname)}</h2><p><a href="/#staff">Users aur ohday app ke andar hain</a></p>
  <form method="post" action="/signout-all"><button>Sab phones aur computers se logout (is ke siwa)</button></form>
  <p><a href="/audit">Audit log</a></p><h3>Backup aur restore</h3><p><a href="/backup.json">Backup download karein</a></p>
  <form method="post" action="/restore"><select name="file">${fs.readdirSync(BK).sort().reverse().map(f => `<option>${esc(f)}</option>`).join('')}</select>${field('sure', 'Tasdeeq ke liye HAAN likhein')}<button>Is backup se restore karein</button></form>
  <form id="up"><input type="file" name="f" accept=".json" required>${field('sure', 'Tasdeeq ke liye HAAN likhein')}<button>File se restore karein</button></form>
  <script>document.getElementById('up').onsubmit=async e=>{e.preventDefault();const f=e.target;const r=await fetch('/api/restore',{method:'POST',headers:{'x-app':'1'},body:JSON.stringify({data:await f.f.files[0].text(),sure:f.sure.value})});alert(r.ok?'Restore ho gaya':(await r.json()).error)}</script>${passForm}`);
}

// chhoti script files memory mein: naam ke saath nishan (?v=) lagta hai, is liye browser badalne tak dobara nahin mangta
const FILES = new Map(['boot.js', 'sync.js', 'gtech.js', 'plus.js', 'sw.js'].map(f => {
  const raw = fs.readFileSync(path.join(__dirname, 'public', f));
  return ['/' + f, { raw, gz: zlib.gzipSync(raw), tag: crypto.createHash('sha256').update(raw).digest('hex').slice(0, 16) }];
}));
const script = f => `<script src="${f}?v=${FILES.get(f).tag}"></script>`;
function sendScript(req, res, f) {
  const v = new URLSearchParams(req.url.split('?')[1]).get('v') === f.tag;
  const h = { ETag: `"${f.tag}"`, Vary: 'Accept-Encoding', 'Cache-Control': v ? 'private, max-age=31536000, immutable' : 'no-cache' };
  if ((req.headers['if-none-match'] || '').includes(f.tag)) return send(res, 304, '', 'text/javascript', h);
  const zip = /\bgzip\b/.test(req.headers['accept-encoding'] || '');
  send(res, 200, zip ? f.gz : f.raw, 'text/javascript', zip ? { ...h, 'Content-Encoding': 'gzip' } : h);
}
// tasveerein, font aur intro video page se alag: page foran khulta hai aur yeh files browser aik hi dafa utarta hai
const TYPE = { jpg: 'image/jpeg', png: 'image/png', mp4: 'video/mp4', woff2: 'font/woff2' };
const MEDIA = new Map([...fs.readdirSync(path.join(__dirname, 'public', 'm')).filter(f => TYPE[f.split('.').pop()]).map(f => 'm/' + f), 'logo.png', 'icon.png'].map(f => {
  const raw = fs.readFileSync(path.join(__dirname, 'public', f));
  return ['/' + f, { raw, type: TYPE[f.split('.').pop()], tag: crypto.createHash('sha256').update(raw).digest('hex').slice(0, 16) }];
}));
function sendMedia(req, res, f) {
  const v = new URLSearchParams(req.url.split('?')[1]).get('v') === f.tag, n = f.raw.length;
  const h = { 'Content-Type': f.type, ETag: `"${f.tag}"`, 'Accept-Ranges': 'bytes', 'Cache-Control': v ? 'private, max-age=31536000, immutable' : 'private, no-cache' };
  if ((req.headers['if-none-match'] || '').includes(f.tag)) return send(res, 304, '', f.type, h);
  const r = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range || ''); // video tukron mein chalti hai
  if (!r || !(r[1] || r[2])) return send(res, 200, f.raw, f.type, h);
  const a = r[1] ? Number(r[1]) : Math.max(0, n - Number(r[2])), b = r[1] && r[2] ? Math.min(Number(r[2]), n - 1) : n - 1;
  if (a > b) return send(res, 416, '', f.type, { ...h, 'Content-Range': `bytes */${n}` });
  send(res, 206, f.raw.subarray(a, b + 1), f.type, { ...h, 'Content-Range': `bytes ${a}-${b}/${n}` });
}
// bhari page utarne tak khaali screen ke bajaye yeh dikhta hai
const WAIT = `<style>#px-wait{position:fixed;inset:0;z-index:9;display:flex;flex-direction:column;gap:14px;padding:22px;background:radial-gradient(circle at 50% 24%,#0f6b4c,#04382a 46%,#022319)}#px-wait i{display:block;height:64px;border-radius:16px;background:linear-gradient(100deg,#ffffff12 40%,#ffffff2e 50%,#ffffff12 60%) 0 0/220% 100%;animation:px-w 1.3s linear infinite}#px-wait i:first-child{height:34px;width:58%}#px-wait i:nth-child(2){height:150px}@keyframes px-w{to{background-position:-220% 0}}@media (prefers-reduced-motion:reduce){#px-wait i{animation:none}}</style><div id="px-wait" role="status" aria-label="Khul raha hai"><i></i><i></i><i></i><i></i><i></i></div>`;

// app ke andar database + Gmail ka code jorna (asal file waisi hi rehti hai)
let page;
function appPage() {
  if (!page) {
    let h = fs.readFileSync(path.join(__dirname, 'public', 'index.html'), 'utf8');
    const first0 = '<script>try{', first = h.indexOf("<script>try{sessionStorage.removeItem('ok')");
    if (first < 0) throw new Error('index.html badal gayi hai');
    for (const [a, b] of [["const add=(t,o)=>{", "const add=(t,o)=>{if(window.guard)guard(t,o);"], ["const del=(t,id)=>{", "const del=(t,id)=>{if(!confirm('Pakka mitana hai? (OK = Haan)'))return;"]]) {
      if (!h.includes(a)) throw new Error('index.html badal gayi hai');
      h = h.replace(a, b);
    }
    h = h.replace("sessionStorage.removeItem('ok');sessionStorage.removeItem('me')", '');
    h = h.replace("if(ME&&ME.role!='teacher')logout();", ''); // /qari link: role ab server ke login se tay hota hai
    // ohday aur un ke page: ek hi jagah (access.js) se
    for (const [rx, b] of [[/const ROLE=\{[^;]*\};/, `const ROLE=${JSON.stringify(Object.fromEntries(Object.entries(ROLES).map(([k, r]) => [k, r.en])))};`], [/const PERM=\{[^;]*\};/, `const PERM=${JSON.stringify(PERM)};`],
      [/pr=ME&&ME\.role=='principal',nz=ME&&ME\.role=='nazim'/, "pr=ME&&can('staff'),nz=ME&&can('accounts')"], [/location\.href='\/users'/, "go('staff')"]]) {
      if (!rx.test(h)) throw new Error('index.html badal gayi hai');
      h = h.replace(rx, () => b);
    }
    // "aaj" Karachi ke waqt se: pehle raat 12 se subah 5 tak ki haziri pichle din mein jati thi
    h = h.replace('const iso=()=>new Date().toISOString().slice(0,10);', 'const iso=()=>new Date(Date.now()+18e6).toISOString().slice(0,10);');
    // tasveer tab bane jab screen par aaye
    h = h.replaceAll('<img src="${s.photo}">', '<img loading="lazy" decoding="async" src="${s.photo}">').replaceAll('<img src="${e.photo}" ', '<img loading="lazy" decoding="async" src="${e.photo}" ');
    h = h.replace(/\/m\/[\w-]+\.\w+/g, x => { const f = MEDIA.get(x); if (!f) throw new Error('file nahin mili: ' + x); return x + '?v=' + f.tag; });
    const end = h.lastIndexOf('</body>'), cut = end < 0 ? h.length : end; // badlao ke baad jagah dhoondein
    const at = h.indexOf(first0), main = at + first0.length; // "first" upar ke badlao se khisak sakta hai
    h = h.slice(0, at) + script('/boot.js') + first0 + h.slice(main, cut) + script('/sync.js') + script('/gtech.js') + script('/plus.js') + h.slice(cut);
    const css = h.indexOf('<style>'), iv = h.indexOf('<div id="iv"');
    if (css > 0 && iv > css) h = h.slice(0, css) + WAIT + h.slice(css, iv) + "<script>document.getElementById('px-wait')?.remove()</script>" + h.slice(iv);
    page = { raw: Buffer.from(h), gz: zlib.gzipSync(h), br: zlib.brotliCompressSync(h, { params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 9 } }),
      tag: '"' + crypto.createHash('sha256').update(h).digest('hex').slice(0, 20) + '"' };
  }
  return page;
}

appPage(); // pehli request tez ho
const server = http.createServer(async (req, res) => {
  const began = Date.now();
  res.on('finish', () => { tally.req++; if (res.statusCode >= 500 && res.statusCode !== 503) tally.err++; if (Date.now() - began > 2000 && !/^\/api\/(ask|tts|email|backup-email)$/.test(req.url)) tally.slow++; });
  try {
    const url = req.url.split('?')[0];
    if (url === '/healthz') { db.prepare('SELECT 1').get(); return send(res, 200, { ok: true }); }
    if (url === '/robots.txt') return send(res, 200, 'User-agent: *\nDisallow: /\n', 'text/plain');
    if (url === '/sw.js') return sendScript(req, res, FILES.get(url));
    if (url === '/logo.png' || url === '/icon.png') return sendMedia(req, res, MEDIA.get(url)); // login page ke liye
    const sid = /(?:^|; )sid=([a-f0-9]+)/.exec(req.headers.cookie || '')?.[1];
    const ses = session(sid);
    const acct = ses ? db.prepare('SELECT * FROM accounts WHERE id=?').get(ses.uid) : null, me = acct ? seat(acct, ses) : null;
    const local = !env.RENDER && ['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(req.socket.remoteAddress);
    const origin = req.headers.origin;
    if (req.method === 'POST' && origin && origin !== 'null' && new URL(origin).host !== req.headers.host) return send(res, 403, { error: 'origin' });
    if (req.method === 'POST' && ['cross-site', 'same-site'].includes(req.headers['sec-fetch-site'])) return send(res, 403, { error: 'origin' });
    const ip = env.RENDER ? String(req.headers['cf-connecting-ip'] || req.headers['x-forwarded-for'] || '').split(',').pop().trim() : req.socket.remoteAddress;
    const form = async () => new URLSearchParams(await read(req, 2000));
    const page = (body, code = 200) => send(res, code, body, 'text/html');
    const go = (to, extra = {}) => send(res, 303, '', 'text/plain', { Location: to, ...extra });
    const text = (code, t) => send(res, code, t, 'text/plain');
    if (url === '/qari' || url === '/nazim') return go('/', { 'Set-Cookie': url === '/qari' ? 'only=qari; Max-Age=31536000; SameSite=Lax; Path=/' : 'only=; Max-Age=0; Path=/' });
    if (url === '/login' && req.method === 'POST') {
      const f = await form(), name = (f.get('name') || '').trim(), pass = f.get('password') || '';
      const tag = name.toLowerCase() + '|' + ip, bad = fails.get(tag) || { n: 0, until: 0 };
      const deny = (code, error) => page(loginPage({ setup: !count() && !env.RENDER, error }), code);
      // asli browser hamesha zaban aur apna naam bhejta hai; password andaze lagane wale program aksar nahin
      if (!req.headers['accept-language'] || !req.headers['user-agent'] || /curl|wget|python|scrapy|sqlmap|nikto|hydra|httpclient|okhttp/i.test(req.headers['user-agent'])) return deny(403, 'Browser se login karein.');
      if (many('login:' + ip, 40)) return deny(429, 'Is internet se bohat zyada ghalat koshishein hui hain. 15 minute baad try karein.');
      if (Date.now() < bad.until) return deny(429, 'Zyada ghalat koshishein. Ek minute baad try karein.');
      if (!count()) {
        if (!local || pass.length < 8) return deny(403, 'Online server par APP_PASSWORD set karein. Computer par kam az kam 8 harf ka password banayein.');
        setAccount('admin', 'director', '', pass, 0);
      }
      const u = byName(name);
      const good = !!u && (same(hash(pass, u.salt), u.hash));
      if (!good) { over('login:' + ip, 40, 9e5); if (++bad.n >= 5) { bad.until = Date.now() + 60000; bad.n = 0; } bad.seen = Date.now(); fails.set(tag, bad); audit({ name: name.slice(0, 60) }, 'login-fail'); return deny(401, 'Ghalat username ya password.'); }
      if (u.mid && !madrasa(u.mid)?.active) return deny(403, 'Aap ka madrasa band kar diya gaya hai. Admin se rabta karein.');
      fails.delete(tag); audit(u, 'login'); const id = crypto.randomBytes(24).toString('hex'); { const exp = Date.now() + 12 * 3600e3; const mid = u.mid || madaris()[0].id; sessions.set(id, { uid: u.id, exp, mid }); db.prepare('INSERT INTO sessions VALUES(?,?,?,?)').run(sha(id), u.id, exp, mid); }
      const secure = req.headers['x-forwarded-proto'] === 'https' ? '; Secure' : '';
      return go('/', { 'Set-Cookie': `sid=${id}; HttpOnly; SameSite=Strict; Path=/${secure}` });
    }
    if (url === '/logout') { endSession(sid); return page(`<script>['madarsa','madarsa_auth','madarsa_pay','srv_base','srv_user','srv_me','srv_rev','madarsa_read'].forEach(k=>localStorage.removeItem(k));sessionStorage.clear();(self.caches?caches.keys().then(k=>Promise.all(k.map(n=>caches.delete(n)))):Promise.resolve()).catch(()=>{}).then(()=>location.replace('/'))</script>`); }
    if (url === '/' || url === '/index.html') {
      if (!me) return page(loginPage({ setup: !count() && !env.RENDER }));
      const p = appPage(), accept = String(req.headers['accept-encoding'] || '');
      const enc = /\bbr\b/.test(accept) ? 'br' : /\bgzip\b/.test(accept) ? 'gzip' : '';
      const head = { 'Cache-Control': 'private, no-cache', ETag: p.tag, Vary: 'Accept-Encoding, Cookie', 'X-App': '1' };
      if (req.headers['if-none-match'] === p.tag) return send(res, 304, '', 'text/html', head);
      return send(res, 200, enc === 'br' ? p.br : enc ? p.gz : p.raw, 'text/html', enc ? { ...head, 'Content-Encoding': enc } : head);
    }
    if (!me) return send(res, 401, { error: 'login' });
    if (url === '/poster.jpg') return send(res, 200, fs.readFileSync(path.join(__dirname, 'public', 'poster.jpg')), 'image/jpeg', { 'Cache-Control': 'private, max-age=86400' });
    if (FILES.has(url)) return sendScript(req, res, FILES.get(url));
    if (MEDIA.has(url)) return sendMedia(req, res, MEDIA.get(url));
    const mine = req.headers['x-app'] === '1';
    const who = { id: me.id, name: me.name, role: me.role, cls: me.cls, ai: !!env.ANTHROPIC_API_KEY, mid: me.mid, mname: me.mname, all: me.all, title: ROLES[me.role].en };
    const json = (body, data) => { // data: pehle se bana hua JSON
      const t = data === undefined ? JSON.stringify(body) : JSON.stringify(body).slice(0, -1) + ',"data":' + data + '}';
      return t.length > 2000 && /\bgzip\b/.test(req.headers['accept-encoding'] || '')
        ? send(res, 200, zlib.gzipSync(t), 'application/json', { 'Content-Encoding': 'gzip' }) : send(res, 200, t);
    };
    if (url === '/api/data' && req.method === 'GET') {
      const rev = latest(me.mid).rev, q = new URLSearchParams(req.url.split('?')[1]);
      if (q.get('rev') === String(rev) && q.get('mid') === String(me.mid)) return json({ me: who, rev, same: true });
      return json({ me: who, rev }, viewJson(me));
    }
    if (url === '/api/data' && req.method === 'POST' && mine) {
      const { changes } = JSON.parse(await read(req, 30e6));
      if (req.headers['x-mid'] !== String(me.mid)) return send(res, 409, { error: 'madrasa' }); // doosri tab mein madrasa badal chuka
      const store = load(me), r = apply(store, me, changes);
      if (r.changed) tx(() => {
        commit(store, me, r.log); const n = store.auth?.n;
        if (n && n !== me.mname) { db.prepare('UPDATE madaris SET name=? WHERE id=?').run(n, me.mid); who.mname = me.mname = n; } // Settings se naam badla: Madaris list mein bhi wahi
      });
      return json({ me: who, rev: latest(me.mid).rev, denied: r.denied }, viewJson(me));
    }
    if (url === '/api/versions' || url === '/api/sehat') {
      if (rank(me.role) < 70) return send(res, 403, { error: 'Ijazat nahin' });
      if (req.method === 'GET') return json(url === '/api/sehat' ? health(me) : { list: versions(me) });
      if (req.method !== 'POST' || !mine || url !== '/api/versions') return send(res, 404, { error: 'not found' });
      const b = JSON.parse(await read(req, 200)), old = b.mid === me.mid && db.prepare(`SELECT json FROM ${T(me.mid)} WHERE rev=?`).get(Number(b.rev));
      if (!old) return send(res, 404, { error: 'Yeh version ab mojood nahin.' });
      restore(me, JSON.parse(old.json));
      return json({ ok: true, rev: latest(me.mid).rev });
    }
    if (url.startsWith('/api/madaris')) {
      if (!me.all) return send(res, 403, { error: 'Ijazat nahin' });
      const boss = rank(me.role) >= 90, act = url.slice(12);
      if (req.method === 'GET' && !act) {
        const heads = db.prepare("SELECT name, role, mid FROM accounts WHERE mid>0 AND role IN ('principal','nazim') ORDER BY role DESC, name").all();
        return json({ cur: me.mid, boss, list: madaris().filter(m => m.active || boss).map(m => ({ id: m.id, name: m.name, area: m.area, city: m.city, phone: m.phone, active: !!m.active,
          heads: heads.filter(h => h.mid === m.id).map(h => `${h.name} (${ROLES[h.role].en})`), ...stat(m.id) })) });
      }
      if (req.method !== 'POST' || !mine) return send(res, 404, { error: 'not found' });
      const b = JSON.parse(await read(req, 60000)), m = b.id ? madrasa(b.id) : null;
      if (act === '/open') {
        if (!m?.active) return send(res, 404, { error: 'Yeh madrasa band hai.' });
        Object.assign(ses, { mid: m.id, pending: '', draft: null, msgs: [], note: '' }); // AI ki adhoori baat bhi doosre madrase mein na jaye
        db.prepare('UPDATE sessions SET mid=? WHERE id=?').run(m.id, sha(sid));
        return json({ ok: true });
      }
      if (!boss) return send(res, 403, { error: 'Madrasa sirf Admin ya Admin Director add kar sakte hain.' });
      try {
        if (act === '/state') {
          if (!m) throw new Error('Madrasa nahin mila.');
          if (!b.active && madaris().filter(x => x.active).length < 2) throw new Error('Kam az kam ek madrasa khula rehna zaroori hai.');
          db.prepare('UPDATE madaris SET active=? WHERE id=?').run(b.active ? 1 : 0, m.id); audit({ ...me, mid: m.id }, b.active ? 'madrasa-open' : 'madrasa-close', 'madaris', String(m.id));
          return json({ ok: true });
        }
        if (act) return send(res, 404, { error: 'not found' });
        if (m) { editMadrasa(me, m, b); return json({ ok: true, id: m.id }); }
        if (!Array.isArray(b.names)) return json({ ok: true, id: addMadrasa(me, b) });
        const skip = []; let n = 0; // ek saath kai: har line par ek naam, chahen to "naam, ilaqa"
        for (const x of b.names.slice(0, 300)) { const [name, ...area] = String(x).split(','); if (!name.trim()) continue; try { addMadrasa(me, { name, area: area.join(',') }); n++; } catch { skip.push(line(name)); } }
        return json({ ok: true, added: n, skip });
      } catch (e) { return send(res, 400, { error: e.message }); }
    }
    if (url === '/api/users' || url === '/api/users/delete') {
      const all = () => db.prepare('SELECT id, name, role, cls, mid FROM accounts ORDER BY name').all().filter(u => me.all || u.mid === me.mid);
      if (req.method === 'GET') {
        if (rank(me.role) >= 70) return json({ list: all().map(u => ({ ...u, can: u.id !== me.id && manages(me, u) })), roles: Object.keys(ROLES).filter(r => manages(me, { role: r, mid: ROLES[r].all ? 0 : me.mid })),
          madaris: madaris().filter(m => m.active && (me.all || m.id === me.mid)).map(m => ({ id: m.id, name: m.name, classes: load({ mid: m.id }).db.classes || [] })) });
        if (!PERM[me.role].includes('portal')) return send(res, 403, { error: 'Ijazat nahin' });
        return json({ list: all().filter(u => ROLES[u.role].side && u.mid === me.mid).map(({ name, role }) => ({ name, role })), roles: [] });
      }
      if (rank(me.role) < 70 || req.method !== 'POST' || !mine) return send(res, 403, { error: 'Ijazat nahin' });
      const b = JSON.parse(await read(req, 4000)), bad = error => send(res, 400, { error });
      if (url === '/api/users/delete') {
        const u = db.prepare('SELECT * FROM accounts WHERE id=?').get(Number(b.id));
        if (!u || u.id === me.id || !manages(me, u)) return bad('Is user ko hatane ki ijazat nahin.');
        db.prepare('DELETE FROM accounts WHERE id=?').run(u.id); kick(u.id); audit(me, 'user-delete', 'accounts', u.name, { role: u.role, cls: u.cls, mid: u.mid });
        return json({ ok: true });
      }
      const name = line(b.name, 60), pass = String(b.password || ''), r = ROLES[b.role], old = byName(name);
      const mid = r?.all ? 0 : me.all ? (Number(b.mid) || 0) : me.mid, m = madrasa(mid);
      if (!name || !r) return bad('Naam aur ohda dono zaroori hain.');
      if (old?.id === me.id) return bad('Apna ohda khud nahin badal sakte.');
      if (!b.edit && old) return bad(`"${name}" naam ka user pehle se hai. Doosra username rakhein.`);
      if (b.edit && !old) return bad('Yeh user nahin mila.');
      if (!manages(me, { role: b.role, mid }) || (old && !manages(me, old))) return bad('Is ohday ka user banane ya badalne ki ijazat aap ko nahin.');
      if (mid ? !m?.active : !r.all && b.role !== 'principal') return bad('Madrasa chunein.');
      if ((!old || pass) && pass.length < 8) return bad('Password kam az kam 8 harf ka ho.');
      const cls = b.role === 'teacher' ? line(b.cls, 100) : '';
      if (b.role === 'teacher' && !(load({ mid }).db.classes || []).includes(cls)) return bad('Qari / Ustad ke liye class chunein (pehle Classes mein class banayein).');
      setAccount(old?.name || name, b.role, cls, pass, mid);
      if (old) kick(old.id); // naye ohday/password ke saath dobara login
      audit(me, old ? 'user-edit' : 'user-add', 'accounts', name, old && { role: old.role, cls: old.cls, mid: old.mid }, { role: b.role, cls, mid });
      return json({ ok: true });
    }
    if (url === '/api/ask' && req.method === 'POST' && mine) {
      const { text } = JSON.parse(await read(req, 4000));
      if (over('ask:' + me.id, 20, 60e3)) return json({ type: 'answer', text: 'سوال بہت تیزی سے آ رہے ہیں۔ ایک منٹ بعد پوچھیے۔' });
      // asli AI paise leta hai: din ki hadd ke baad apna dimagh (muft) jawab deta hai
      if (env.ANTHROPIC_API_KEY && over('ai-day', Number(env.AI_DAILY) || 600, 864e5)) ses.aiOff = Date.now() + 36e5;
      return json(await aiLane(() => gtech.ask(me, ses, text)));
    }
    if (url === '/api/confirm' && req.method === 'POST' && mine) {
      const { token, yes } = JSON.parse(await read(req, 2000));
      const r = gtech.confirm(me, token, !!yes);
      if (ses.pending === token) ses.pending = '';
      ses.note = 'پچھلی تجویز: ' + r.text;
      return json(r);
    }
    if (url === '/api/tts' && req.method === 'POST' && mine) {
      if (!env.ELEVENLABS_API_KEY) return send(res, 503, { error: 'ElevenLabs ki key nahin lagi.' });
      const { text } = JSON.parse(await read(req, 8000));
      if (over('tts:' + me.id, 30, 60e3) || over('tts-day', Number(env.TTS_DAILY) || 800, 864e5)) return send(res, 429, { error: 'Awaz ki hadd poori ho gayi.' });
      try {
        const make = lang => fetch(`${env.TTS_BASE_URL || 'https://api.elevenlabs.io'}/v1/text-to-speech/${encodeURIComponent(VOICE())}?output_format=mp3_44100_128`, {
          method: 'POST', signal: AbortSignal.timeout(30000), headers: { 'content-type': 'application/json', 'xi-api-key': env.ELEVENLABS_API_KEY },
          body: JSON.stringify({ text: String(text || '').slice(0, 1000), model_id: env.ELEVENLABS_MODEL || 'eleven_v3', ...lang }) });
        const r = await ttsLane(async () => {
          const a = await make({ language_code: 'ur' }); // saaf Urdu talaffuz
          return a.status === 400 || a.status === 422 ? make({}) : a; // jo model zaban ka code nahin leta
        });
        if (!r.ok) {
          console.error('TTS', r.status, (await r.text()).slice(0, 300));
          return send(res, 502, { error: `Awaz nahin bani (ElevenLabs ${r.status}). Key, credit aur voice ID check karein.` });
        }
        res.writeHead(200, { 'Content-Type': 'audio/mpeg', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' });
        return res.end(Buffer.from(await r.arrayBuffer()));
      } catch (e) { console.error('TTS', e.message); return send(res, 502, { error: 'ElevenLabs tak baat nahin pahunchi.' }); }
    }
    if (url === '/users' && req.method === 'GET') return page(usersPage(me));
    if (url === '/password' && req.method === 'POST') {
      const f = await form(), p = f.get('password') || '';
      if (!same(hash(f.get('old') || '', me.salt), me.hash) || p.length < 8) return text(400, 'Purana password ghalat ya naya bohat chota hai.');
      setAccount(me.name, me.role, me.cls, p, me.home);
      kick(me.id, sid); audit(me, 'password');
      return go('/users');
    }
    if (['/backup.json', '/audit', '/restore', '/api/restore', '/signout-all'].includes(url) && rank(me.role) < 70) return text(403, 'Ijazat nahin');
    if (url === '/signout-all' && req.method === 'POST') { // apne darje se neeche walay (Admin Director: sab)
      for (const u of db.prepare('SELECT * FROM accounts').all()) if (u.id === me.id) kick(u.id, sid); else if (manages(me, u)) kick(u.id);
      audit(me, 'signout-all');
      return go('/users');
    }
    if (url === '/backup.json') return send(res, 200, latest(me.mid).json || '{}', 'application/json', { 'Content-Disposition': `attachment; filename="madarsa-${me.mid}-backup.json"` });
    if (url === '/audit') {
      const rows = db.prepare(`SELECT a.*, m.name mn FROM audit a LEFT JOIN madaris m ON m.id=a.mid ${me.all ? '' : 'WHERE a.mid=' + (me.mid | 0)} ORDER BY a.id DESC LIMIT 300`).all().map(a => `<tr><td>${a.at.slice(0, 19).replace('T', ' ')}</td><td>${esc(a.name)}<br><small>${esc(a.mn || '')}</small></td><td>${esc(a.action)} ${esc(a.tbl)}</td>
        <td><details><summary>dekhein</summary>Pehle: ${esc(a.before ?? '-')}<br>Baad: ${esc(a.after ?? '-')}</details></td></tr>`).join('');
      return page(html(`<h2>Audit log</h2><p>Aakhri 300 (waqt UTC). <a href="/users">Wapas</a></p><table style="width:100%;font-size:13px;word-break:break-word" border="1" cellpadding="4">${rows}</table>`));
    }
    if (url === '/restore' && req.method === 'POST') {
      const f = await form();
      if (f.get('sure') !== 'HAAN') return text(400, 'Tasdeeq ke liye HAAN likhein. Kuch nahin badla.');
      try { restore(me, fromBackup(f.get('file'), me.mid)); } catch (e) { return text(400, e.message); }
      return page(html('<h2>Restore ho gaya</h2><a href="/">App kholein</a>'));
    }
    if (url === '/api/restore' && req.method === 'POST' && mine) {
      try { const { data, sure } = JSON.parse(await read(req, 30e6)); if (sure !== 'HAAN') throw new Error('HAAN likhein'); restore(me, JSON.parse(data)); }
      catch (e) { return send(res, 400, { error: e.message }); }
      return send(res, 200, { ok: true });
    }

    if ((url === '/api/email' || url === '/api/backup-email') && req.method === 'POST' && mine) {
      if (me.role === 'teacher' || (url === '/api/backup-email' && rank(me.role) < 70)) return send(res, 403, { error: 'Ijazat nahin' });
      if (!gmailOn()) return send(res, 503, { error: 'Gmail set nahin. GMAIL_USER aur GMAIL_APP_PASSWORD daalein.' });
      if (over('mail:' + me.id, 60, 36e5)) return send(res, 429, { error: 'Ek ghante mein 60 se zyada email nahin ja sakti.' });
      try {
        if (url === '/api/backup-email') await backup();
        else {
          const { to, subject, text } = JSON.parse(await read(req, 100e3));
          if (!/^[^\s@,;]+@[^\s@,;]+\.[^\s@,;]+$/.test(to || '') || !text) return send(res, 400, { error: 'Sahi email aur message likhein' });
          await mail(to, String(subject || 'Madarsa').slice(0, 200), String(text));
        }
        return send(res, 200, { ok: true });
      } catch (e) { console.error('Email:', e.message); return send(res, 502, { error: 'Email nahin gayi. App Password check karein.' }); }
    }
    send(res, 404, { error: 'not found' });
  } catch (e) { const theirs = e instanceof SyntaxError || e instanceof URIError || e.message === 'too large'; console.error(e.message); if (!res.headersSent) send(res, theirs ? 400 : 500, { error: theirs ? 'bad request' : 'server' }); }
});
server.headersTimeout = 20000; server.requestTimeout = 180000; server.keepAliveTimeout = 120000;
server.listen(PORT, HOST, () => console.log(`Chal gaya: http://localhost:${PORT}`));
// deploy ke waqt: chalti hui request poori ho, hisaab likha jaye, database saaf band ho
const stop = () => {
  server.close(() => { try { flush(); db.close(); } catch {} process.exit(0); });
  server.closeIdleConnections(); setTimeout(() => process.exit(0), 8000).unref();
};
process.on('SIGTERM', stop); process.on('SIGINT', stop);
