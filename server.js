// Madarsa server: Node 22.13+ (SQLite built in). Gmail ke liye nodemailer.
const http = require('http'), fs = require('fs'), path = require('path'), crypto = require('crypto'), zlib = require('zlib');
const { DatabaseSync } = require('node:sqlite');
try { process.loadEnvFile(path.join(__dirname, '.env')); } catch {}
const env = process.env;
const PORT = env.PORT || 3000, HOST = env.HOST || (env.RENDER ? '0.0.0.0' : '127.0.0.1');
const DATA = env.DATA_DIR || path.join(__dirname, 'data');
fs.mkdirSync(DATA, { recursive: true });
const db = new DatabaseSync(path.join(DATA, 'madarsa.db'));
db.exec(`PRAGMA busy_timeout=5000; PRAGMA synchronous=FULL; CREATE TABLE IF NOT EXISTS auth(id INTEGER PRIMARY KEY CHECK(id=1), salt TEXT, hash TEXT)`);
const { view, apply, clean, goodPhoto, ALL, ROLES, PERM, rank, manages, head, hazriRow } = require('./access');
const { today } = require('./madadgar'), KH = require('./khulasa'), P = require('./pehra'), { khazana, lru, DAILY } = require('./khazana');
const BK = path.join(DATA, 'backups'); fs.mkdirSync(BK, { recursive: true });
function snapshot(name) {
  const f = path.join(BK, name + '.db');
  if (!fs.existsSync(f)) db.exec(`VACUUM INTO '${f.replace(/'/g, "''")}'`);
}
const hasTable = (n, d = db) => !!d.prepare("SELECT 1 FROM sqlite_master WHERE name=?").get(n);
const hasCol = (t, c) => db.prepare(`PRAGMA table_info(${t})`).all().some(x => x.name === c);
if (!hasTable('accounts')) snapshot('pehle-stage0'); // badlao se pehle backup
// name: jo screen par dikhta hai. login: email (ya username), poori website mein aik hi. mid: kis madrase ka banda hai, 0 = tamam madaris (Admin aur Mohtamim). more: ab istemal nahin hota.
const ACCOUNTS = `(id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, role TEXT NOT NULL, cls TEXT NOT NULL DEFAULT '', salt TEXT NOT NULL, hash TEXT NOT NULL, mid INTEGER NOT NULL DEFAULT 1,
  login TEXT NOT NULL UNIQUE COLLATE NOCASE, more TEXT NOT NULL DEFAULT '', must INTEGER NOT NULL DEFAULT 0, totp TEXT NOT NULL DEFAULT '', at TEXT NOT NULL DEFAULT '', seen TEXT NOT NULL DEFAULT '')`;
db.exec(`CREATE TABLE IF NOT EXISTS accounts${ACCOUNTS};
CREATE TABLE IF NOT EXISTS madaris(id INTEGER PRIMARY KEY, name TEXT NOT NULL, area TEXT NOT NULL DEFAULT '', city TEXT NOT NULL DEFAULT '', phone TEXT NOT NULL DEFAULT '', active INTEGER NOT NULL DEFAULT 1, at TEXT NOT NULL)`);
// ek dafa: purane accounts nayi shakal mein. Purana username hi login rehta hai, password wahi.
if (!hasCol('accounts', 'login')) {
  const old = !hasCol('accounts', 'mid'); snapshot('pehle-portal'); if (old) snapshot('pehle-ohday');
  db.exec(`BEGIN; CREATE TABLE accounts_new${ACCOUNTS};
    INSERT INTO accounts_new(id,name,role,cls,salt,hash,mid,login) SELECT id,name,role,cls,salt,hash,${old ? 1 : 'mid'},name FROM accounts;
    DROP TABLE accounts; ALTER TABLE accounts_new RENAME TO accounts;
    ${old ? "UPDATE accounts SET role='director', mid=0 WHERE id=(SELECT id FROM accounts WHERE role='principal' ORDER BY (name='admin') DESC, id LIMIT 1);" : ''} COMMIT`);
}
db.exec('CREATE INDEX IF NOT EXISTS accounts_mid ON accounts(mid, role); CREATE INDEX IF NOT EXISTS madaris_name ON madaris(name COLLATE NOCASE)');
// roz ki copy: 14 din ki, lekin disk bharne se pehle purani hat jati hai (kam az kam 2 hamesha)
const daily = () => {
  snapshot('madarsa-' + new Date().toISOString().slice(0, 10));
  const l = fs.readdirSync(BK).filter(f => f.startsWith('madarsa-')).sort(), size = f => fs.statSync(path.join(BK, f)).size, most = (Number(env.BACKUP_MB) || 400) * 1e6;
  while (l.length > 2 && (l.length > 14 || l.reduce((n, f) => n + size(f), 0) > most)) fs.unlinkSync(path.join(BK, l.shift()));
};

const staffOf = mid => db.prepare('SELECT id, name, role, cls FROM accounts WHERE mid=? ORDER BY name').all(mid);
const K = khazana(db, { staff: staffOf }); // har madrase ka data (khazana.js)
db.exec(`CREATE TABLE IF NOT EXISTS audit(id INTEGER PRIMARY KEY, at TEXT, name TEXT, role TEXT, action TEXT, tbl TEXT, rid TEXT, before TEXT, after TEXT);
CREATE TABLE IF NOT EXISTS ops(token TEXT PRIMARY KEY, uid INTEGER, op TEXT, exp INTEGER, result TEXT);
CREATE TABLE IF NOT EXISTS sessions(id TEXT PRIMARY KEY, uid INTEGER NOT NULL, exp INTEGER NOT NULL, mid INTEGER NOT NULL DEFAULT 1);
CREATE TABLE IF NOT EXISTS devices(id TEXT NOT NULL, uid INTEGER NOT NULL, at INTEGER NOT NULL, ua TEXT NOT NULL, PRIMARY KEY(id,uid));
CREATE TABLE IF NOT EXISTS sehat(day TEXT PRIMARY KEY, req INTEGER NOT NULL, err INTEGER NOT NULL, slow INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS invites(id TEXT PRIMARY KEY, uid INTEGER NOT NULL, exp INTEGER NOT NULL) WITHOUT ROWID;
CREATE INDEX IF NOT EXISTS audit_at ON audit(at); CREATE INDEX IF NOT EXISTS sessions_uid ON sessions(uid); CREATE INDEX IF NOT EXISTS invites_uid ON invites(uid)`);
if (!hasCol('audit', 'mid')) db.exec('ALTER TABLE audit ADD COLUMN mid INTEGER NOT NULL DEFAULT 1');
if (!hasCol('sessions', 'at')) db.exec("ALTER TABLE sessions ADD COLUMN at INTEGER NOT NULL DEFAULT 0; ALTER TABLE sessions ADD COLUMN ua TEXT NOT NULL DEFAULT ''");
db.exec('CREATE INDEX IF NOT EXISTS audit_mid ON audit(mid, id)');
const audit = (me, action, tbl = '', rid = '', before, after) => db.prepare('INSERT INTO audit(at,name,role,action,tbl,rid,before,after,mid) VALUES(?,?,?,?,?,?,?,?,?)')
  .run(new Date().toISOString(), me.name, me.role || '', action, tbl, rid, JSON.stringify(before) ?? null, JSON.stringify(after) ?? null, me.mid || 0);
function tx(fn) { db.exec('BEGIN'); try { const r = fn(); db.exec('COMMIT'); return r; } catch (e) { db.exec('ROLLBACK'); K.forget(); throw e; } }

// madaris: pehla madrasa wahi hai jis ka data pehle se mojood hai
const madrasa = id => db.prepare('SELECT * FROM madaris WHERE id=?').get(id | 0);
const T = mid => mid === 1 ? 'store' : 'store_' + (mid | 0); // purani shakal ke khane: sirf parhne ke liye, wahin mehfooz rehte hain
const purana = (d, mid) => hasTable(T(mid), d) ? d.prepare(`SELECT rev, json FROM ${T(mid)} ORDER BY rev DESC LIMIT 1`).get() : null;
if (!madrasa(1)) db.prepare('INSERT INTO madaris VALUES(1,?,?,?,?,1,?)').run(JSON.parse(purana(db, 1)?.json || '{}').auth?.n || 'Darul Uloom Memon', 'New Memon Masjid', 'Karachi', '', new Date().toISOString());
{ // ek dafa: har madrase ka purana data naye khane mein (upar "pehle-portal" copy ban chuki hai)
  const left = db.prepare('SELECT id, name FROM madaris WHERE id NOT IN (SELECT mid FROM kitab)').all();
  for (const m of left) tx(() => {
    const r = purana(db, m.id), s = r?.json ? clean(JSON.parse(r.json)) : { auth: { n: m.name } }; s.db ||= {};
    const lost = K.replace(m.id, s, '', {}, r?.rev); if (r) console.log(`madrasa ${m.id}: data naye khane mein${lost ? ', dohri id ' + lost : ''}`);
  });
  if (left.length) for (const a of db.prepare("SELECT id, cls FROM accounts WHERE cls<>''").all()) db.prepare('UPDATE accounts SET cls=? WHERE id=?').run(clean(a.cls), a.id);
}
// Mohtamim yani Nazim-e-Ala kisi aik madrase ka amla nahin, is liye us ki hazri madrase ke data mein nahin balke yahan
db.exec('CREATE TABLE IF NOT EXISTS hazri_ala(uid INTEGER NOT NULL, date TEXT NOT NULL, status TEXT NOT NULL, who TEXT NOT NULL, self INTEGER NOT NULL, at TEXT NOT NULL, PRIMARY KEY(uid,date)) WITHOUT ROWID');
{ // ek dafa: jo Mohtamim pehle aik madrase se bandhe thay woh ab tamam madaris par; un ki lagi hui hazri bhi saath
  const l = db.prepare("SELECT id, mid FROM accounts WHERE role='principal' AND mid>0").all();
  if (l.length) {
    snapshot('pehle-nazim-ala');
    tx(() => {
      for (const a of l) {
        for (const h of K.loadAll(a.mid).db.hazri || []) if (String(h.uid) === String(a.id) && typeof h.date === 'string' && typeof h.status === 'string') db.prepare('INSERT OR IGNORE INTO hazri_ala VALUES(?,?,?,?,?,?)').run(a.id, h.date, h.status, String(h.by || ''), h.self ? 1 : 0, String(h.at || ''));
        db.prepare("UPDATE accounts SET mid=0, more='' WHERE id=?").run(a.id);
      }
      for (const mid of new Set(l.map(a => a.mid))) K.summary(mid);
    });
    console.log(`Mohtamim ab tamam madaris par: ${l.length}`);
  }
}
daily(); setInterval(() => { try { daily(); db.prepare('DELETE FROM audit WHERE at<?').run(new Date(Date.now() - 730 * 864e5).toISOString()); db.prepare('DELETE FROM devices WHERE at<?').run(Date.now() - 400 * 864e5); } catch (e) { console.error('Backup:', e.message); } }, 3600e3).unref();

const load = me => K.load(me.mid);
// har role/class ka tayyar jawab, jab tak data na badle. Number (rev) badalte hi naya banta hai.
const seen = lru(40e6, s => s.length);
const viewJson = me => { const k = [me.mid, K.rev(me.mid), me.role, me.cls, head(me.role) ? '' : me.id].join('|'); return seen.get(k) || seen.set(k, JSON.stringify(view(load(me), me))); };

const byLogin = l => db.prepare('SELECT * FROM accounts WHERE login=?').get(l), byId = id => db.prepare('SELECT * FROM accounts WHERE id=?').get(Number(id) || 0);
const count = () => db.prepare('SELECT COUNT(*) n FROM accounts').get().n;
function saveAccount(a, sec) { // sec: naya password (salt, hash). must: pehli dafa login par apna password banana
  if (!a.id) a.id = Number(db.prepare("INSERT INTO accounts(name,login,role,cls,salt,hash,mid,more,at) VALUES(?,?,?,?,'','',?,?,?)").run(a.name, a.login, a.role, a.cls || '', a.mid, a.more || '', new Date().toISOString()).lastInsertRowid);
  else db.prepare('UPDATE accounts SET name=?, login=?, role=?, cls=?, mid=?, more=? WHERE id=?').run(a.name, a.login, a.role, a.cls || '', a.mid, a.more || '', a.id);
  if (sec) db.prepare('UPDATE accounts SET salt=?, hash=?, must=? WHERE id=?').run(sec.salt, sec.hash, sec.must ? 1 : 0, a.id);
  return a.id;
}
const markNow = p => { const salt = crypto.randomBytes(16).toString('hex'); return { salt, hash: crypto.scryptSync(p, salt, 32).toString('hex') }; };
const boss = p => { const o = byLogin('admin'); saveAccount({ id: o?.id, name: o?.name || 'admin', login: 'admin', role: 'director', mid: 0 }, p); if (o) db.prepare("UPDATE accounts SET totp='' WHERE id=?").run(o.id); };
// purana server password "admin" account ban jata hai
if (!count()) {
  const old = db.prepare('SELECT salt, hash FROM auth WHERE id=1').get();
  if (env.APP_PASSWORD) boss(markNow(env.APP_PASSWORD)); else if (old) boss(old);
}
// APP_PASSWORD sirf pehli dafa; password bhool jayein to ADMIN_RESET=1 ek dafa
if (env.ADMIN_RESET === '1' && env.APP_PASSWORD) boss(markNow(env.APP_PASSWORD));

// roz ki hazri mein sainkron satrein hoti hain: record (audit) mein class ki aik satar
function brief(log) {
  const out = [], sets = new Map();
  for (const l of log) {
    if (!DAILY.has(l.t) || l.t === 'hazri') { out.push(l); continue; }
    const x = l.after || l.before || {}, k = [l.action, l.t, x.date, x.cls].join('|'); let g = sets.get(k);
    if (!g) { sets.set(k, g = { action: l.action, t: l.t, id: l.id, l: [], date: x.date, cls: x.cls }); out.push(g); } g.l.push(l);
  }
  return out.map(g => !g.l ? g : g.l.length < 3 ? g.l : { action: g.action, t: g.t, id: String(g.date || ''), after: { date: g.date, cls: g.cls, kitne: g.l.length, ...g.l.reduce((o, l) => { const s = (l.after || l.before)?.status; if (s) o[s] = (o[s] || 0) + 1; return o; }, {}) } }).flat();
}
const commit = (store, me, log) => { K.commit(me.mid, store, log, me.name); for (const l of brief(log)) audit(me, l.action, l.t, l.id, l.before, l.after); };

const line = (v, max = 120) => clean(String(v ?? '')).replace(/\s+/g, ' ').trim().slice(0, max);
function addMadrasa(me, m) { // hamesha tx ke andar
  const name = line(m.name), area = line(m.area);
  if (name.length < 3) throw new Error('Madrase ka naam likhein.');
  if (db.prepare('SELECT 1 FROM madaris WHERE name=? COLLATE NOCASE AND area=? COLLATE NOCASE').get(name, area)) throw new Error(`"${name}" pehle se list mein hai.`);
  const id = db.prepare('SELECT MAX(id)+1 id FROM madaris').get().id;
  db.prepare('INSERT INTO madaris VALUES(?,?,?,?,?,1,?)').run(id, name, area, line(m.city) || 'Karachi', line(m.phone, 40), new Date().toISOString());
  K.replace(id, { db: {}, auth: { n: name } }); audit({ ...me, mid: id }, 'madrasa-add', 'madaris', String(id), undefined, { name, area });
  return id;
}
function editMadrasa(me, old, m) {
  const name = line(m.name);
  if (name.length < 3) throw new Error('Madrase ka naam likhein.');
  tx(() => {
    db.prepare('UPDATE madaris SET name=?, area=?, city=?, phone=? WHERE id=?').run(name, line(m.area), line(m.city) || 'Karachi', line(m.phone, 40), old.id);
    if (name !== old.name) { const s = K.load(old.id); s.auth = { ...s.auth, n: name }; K.commit(old.id, s, [{ action: 'edit', t: 'name', id: '-' }], me.name); }
    audit({ ...me, mid: old.id }, 'madrasa-edit', 'madaris', String(old.id), old, madrasa(old.id));
  });
}
// login shuda banda kis madrase mein baitha hai. Tamam madaris wale (Admin aur Mohtamim, mid 0) khud chun sakte hain; baqi sirf apne madrase mein.
function seat(a, ses) {
  const all = a.mid === 0; let m = madrasa(all ? ses.mid || 1 : a.mid);
  if (!m?.active) { m = all && db.prepare('SELECT * FROM madaris WHERE active=1 ORDER BY id LIMIT 1').get(); if (!m) return null; ses.mid = m.id; }
  return { ...a, all, many: all, home: a.mid, mid: m.id, mname: m.name, staff: id => db.prepare('SELECT id, name, role, cls FROM accounts WHERE id=? AND mid=?').get(Number(id) || 0, m.id) };
}

function restore(me, data) {
  if (!data?.db || typeof data.db !== 'object' || !ALL.every(t => data.db[t] === undefined || Array.isArray(data.db[t]))) throw new Error('Yeh Madarsa backup nahin');
  if (fs.statSync(path.join(DATA, 'madarsa.db')).size < 50e6) { // chhoti database ki poori copy; bari mein "purane versions" se wapsi hoti hai
    snapshot('pehle-restore-' + new Date().toISOString().replace(/[:.]/g, '-'));
    fs.readdirSync(BK).filter(f => f.startsWith('pehle-restore-')).sort().slice(0, -10).forEach(f => fs.unlinkSync(path.join(BK, f)));
  }
  const s = clean(data), ok = p => !p || /^\/p\/[\w.]+$/.test(p) || goodPhoto(p); s.auth = { ...s.auth, n: me.mname };
  for (const t in s.db) s.db[t] = Array.isArray(s.db[t]) ? s.db[t].filter(x => t === 'classes' ? typeof x === 'string' : x && typeof x === 'object' && x.id !== undefined).map(x => ok(x.photo) ? x : { ...x, photo: '' }) : [];
  tx(() => { K.replace(me.mid, s, me.name); audit(me, 'restore'); });
}
function fromBackup(name, mid) {
  if (!fs.readdirSync(BK).includes(name)) throw new Error('Backup nahin mila');
  const b = new DatabaseSync(path.join(BK, name), { readOnly: true });
  try {
    if (hasTable('kitab', b) && b.prepare('SELECT 1 FROM kitab WHERE mid=?').get(mid)) return khazana(b, { ready: true }).whole(mid);
    const r = purana(b, mid); if (!r) throw new Error('Is backup mein is madrase ka data nahin'); return JSON.parse(r.json);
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
    started, rev: K.rev(me.mid), size: K.size(me.mid), backups: snaps.length, lastBackup: snaps.at(-1)?.slice(8, 18) || '', email: gmailOn(), ai: !!env.ANTHROPIC_API_KEY };
}
const VOICE = () => env.ELEVENLABS_VOICE_ID || 'bfGb7JTLUnZebZRiFYyq';
const getOp = (me, token) => { const r = db.prepare('SELECT * FROM ops WHERE token=? AND uid=?').get(token, me.id); return r && { ...r, op: JSON.parse(r.op), result: r.result && JSON.parse(r.result) }; };
const gtech = require('./guftagu')({
  load: me => structuredClone(load(me)), env, audit: (me, said) => audit(me, 'ai', '', '', undefined, { said }),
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
const refresh = mid => { if (mid) K.summary(mid); }; // amla badla: ginti taaza
// invite link: banda apna password khud banata hai, aur koi use nahin dekhta. Database mein raaz ka sirf nishan. Aik bande ka aik hi link chalta hai, aur aik hi dafa.
function invite(uid, days) {
  const key = crypto.randomBytes(24).toString('hex'); db.prepare('DELETE FROM invites WHERE uid=? OR exp<?').run(uid, Date.now());
  db.prepare('INSERT INTO invites VALUES(?,?,?)').run(sha(key), uid, Date.now() + days * 864e5); return key;
}
const invited = key => { const r = /^[a-f0-9]{48}$/.test(key) && db.prepare('SELECT uid FROM invites WHERE id=? AND exp>?').get(sha(key), Date.now()); return r ? byId(r.uid) : null; };
// apna password khud badla: purane link aur baqi sab jagah ke login khatam
const ownPass = (me, s, keep) => { db.prepare('UPDATE accounts SET salt=?, hash=?, must=0 WHERE id=?').run(s.salt, s.hash, me.id); db.prepare('DELETE FROM invites WHERE uid=?').run(me.id); kick(me.id, keep); audit(me, 'password'); };

const gmailOn = () => !!(env.GMAIL_USER && env.GMAIL_APP_PASSWORD);
async function mail(to, subject, text, attachments) {
  const t = require('nodemailer').createTransport({ service: 'gmail', auth: { user: env.GMAIL_USER, pass: env.GMAIL_APP_PASSWORD.replace(/\s/g, '') } });
  await t.sendMail({ from: env.GMAIL_USER, to, subject, text, attachments });
}
// email wala backup sirf jab madaris kam hon (email mein itni jagah nahin hoti); baqi copies server par hain
const few = () => db.prepare('SELECT id FROM madaris ORDER BY id LIMIT 21').all().map(m => m.id);
const backup = () => few().length > 20 ? Promise.reject(new Error('Madaris 20 se zyada hain: backup Settings se download karein.')) : mail(env.GMAIL_USER, 'Madarsa backup ' + new Date().toISOString().slice(0, 10), 'Database backup is email ke saath hai (har madrase ki alag file).',
  few().map(id => ({ filename: `madarsa-${id}-backup.json`, content: JSON.stringify(K.whole(id)) })));
let lastSent = '';
setInterval(() => { const r = few().map(K.rev).join(); if (gmailOn() && r && r !== lastSent && few().length <= 20) backup().then(() => lastSent = r).catch(e => console.error('Backup email:', e.message)); }, 24 * 3600e3).unref();

// app ka code page ke andar likha hai is liye 'unsafe-inline' chahiye; lekin bahar ki kisi jagah se code nahin aa sakta aur data kahin bahar nahin ja sakta
const CSP = "default-src 'none'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; font-src 'self' data:; img-src 'self' data: blob:; media-src 'self' data: blob:; connect-src 'self' data: blob:; worker-src 'self'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'; object-src 'none'";
const SAFE = { 'Content-Security-Policy': CSP, 'X-Content-Type-Options': 'nosniff', 'X-Frame-Options': 'DENY', 'Referrer-Policy': 'same-origin', 'X-Robots-Tag': 'noindex, nofollow',
  'Permissions-Policy': 'camera=(self), microphone=(self), geolocation=(), payment=(), usb=()', 'Cross-Origin-Opener-Policy': 'same-origin-allow-popups', 'Cross-Origin-Resource-Policy': 'same-origin', ...(env.RENDER && { 'Strict-Transport-Security': 'max-age=31536000' }) };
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
<style>:root{--bg:#f5f6f8;--card:#fff;--fg:#14171d;--fg2:#4d5564;--line:#e3e6eb;--acc:#1f5fd0;color-scheme:light dark}@media(prefers-color-scheme:dark){:root{--bg:#0b0c0e;--card:#15171b;--fg:#f2f4f7;--fg2:#a9b0bc;--line:#272a31;--acc:#7fb0ff}}
body{font:15px/1.55 "Segoe UI",system-ui,sans-serif;background:var(--bg);color:var(--fg);max-width:900px;margin:0 auto;padding:28px 16px 60px}h2{font-size:22px;margin:0 0 14px}h3{font-size:16px;margin:0 0 10px}section{background:var(--card);border:1px solid var(--line);border-radius:12px;padding:18px 20px;margin:0 0 16px}
form{display:grid;gap:10px;margin:0 0 14px;max-width:460px}form:last-child{margin:0}input,select,button{font:inherit;padding:10px 12px;border-radius:8px;border:1px solid var(--line);background:var(--bg);color:var(--fg)}button{background:var(--card);font-weight:600;cursor:pointer}a{color:var(--acc)}p{color:var(--fg2);margin:0 0 12px}
table{width:100%;border-collapse:collapse;font-size:13.5px;word-break:break-word}td{padding:10px 8px;border-top:1px solid var(--line);vertical-align:top}small{color:var(--fg2)}</style>${body}`;
const field = (n, ph, type = 'text', extra = 'required') => `<input name="${n}" type="${type}" placeholder="${ph}" ${extra}>`;
const loginPage = require('./login');
function usersPage(me) {
  const passForm = `<section><h3>Apna password badlein</h3><form method="post" action="/password">${field('old', 'Purana password', 'password')}${field('password', 'Naya password', 'password', 'required minlength="8"')}<button>Badlein</button></form></section>`, back = '<p><a href="/">← App par wapas</a></p>';
  if (rank(me.role) < 70) return html(back + passForm);
  return html(`${back}<h2>${esc(me.mname)}</h2><section><h3>Backup aur restore</h3><p><a href="/backup.json">Backup download karein</a> &nbsp; <a href="/audit">Audit log</a></p>
  <form method="post" action="/restore"><select name="file">${fs.readdirSync(BK).sort().reverse().map(f => `<option>${esc(f)}</option>`).join('')}</select>${field('sure', 'Tasdeeq ke liye HAAN likhein')}<button>Is backup se restore karein</button></form>
  <form id="up"><input type="file" name="f" accept=".json" required>${field('sure', 'Tasdeeq ke liye HAAN likhein')}<button>File se restore karein</button></form></section>
  <section><h3>Sab ka logout</h3><form method="post" action="/signout-all"><button>Sab phones aur computers se logout (is ke siwa)</button></form></section>
  <script>document.getElementById('up').onsubmit=async e=>{e.preventDefault();const f=e.target;const r=await fetch('/api/restore',{method:'POST',headers:{'x-app':'1'},body:JSON.stringify({data:await f.f.files[0].text(),sure:f.sure.value})});alert(r.ok?'Restore ho gaya':(await r.json()).error)}</script>${passForm}`);
}

// chhoti script files memory mein: naam ke saath nishan (?v=) lagta hai, is liye browser badalne tak dobara nahin mangta
const APP = ['boot.js', 'app.js', 'sync.js', 'gtech.js', 'pages.js', 'portal.js', 'plus.js'], FILES = new Map([...APP, 'sw.js'].map(f => { // APP: isi tarteeb se chalti hain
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
// app ka page: dhancha index.html, code public/ ki files mein. Ohday aur un ke page aik hi jagah (access.js) se jate hain.
let page;
function appPage() {
  if (!page) {
    let h = fs.readFileSync(path.join(__dirname, 'public', 'index.html'), 'utf8'); if (!h.includes('<!--APP-->')) throw new Error('index.html badal gayi hai');
    const roles = `<script>const ROLE=${JSON.stringify(Object.fromEntries(Object.entries(ROLES).map(([k, r]) => [k, r.en])))},PERM=${JSON.stringify(PERM)}</script>`;
    h = h.replace(/\/m\/[\w-]+\.\w+/g, x => { const f = MEDIA.get(x); if (!f) throw new Error('file nahin mili: ' + x); return x + '?v=' + f.tag; }).replace('<!--APP-->', () => roles + APP.map(f => script('/' + f)).join(''));
    page = { raw: Buffer.from(h), gz: zlib.gzipSync(h), br: zlib.brotliCompressSync(h, { params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 9 } }),
      tag: '"' + crypto.createHash('sha256').update(h).digest('hex').slice(0, 20) + '"' };
  }
  return page;
}

appPage(); // pehli request tez ho

// ---------- login ----------
const cookie = (req, n) => new RegExp(`(?:^|; )${n}=([a-f0-9]+)`).exec(req.headers.cookie || '')?.[1];
const browser = req => { const u = String(req.headers['user-agent'] || ''), os = /android/i.test(u) ? 'Android' : /iphone|ipad/i.test(u) ? 'iPhone' : /windows/i.test(u) ? 'Windows' : /mac os/i.test(u) ? 'Mac' : /linux/i.test(u) ? 'Linux' : 'Device', b = /edg/i.test(u) ? 'Edge' : /firefox/i.test(u) ? 'Firefox' : /samsung/i.test(u) ? 'Samsung' : /chrome/i.test(u) ? 'Chrome' : /safari/i.test(u) ? 'Safari' : 'Browser'; return os + ' ' + b; };
const steps = new Map(); // password theek, ab mobile wale code ka intezar
function enter(req, u) { // darwaza khula: naya session, aur is device ki pehchan
  const now = Date.now(), id = crypto.randomBytes(24).toString('hex'), exp = now + 12 * 3600e3, ua = browser(req), safe = req.headers['x-forwarded-proto'] === 'https' ? '; Secure' : '';
  const mid = u.mid || db.prepare('SELECT id FROM madaris WHERE active=1 ORDER BY id LIMIT 1').get().id, dev = cookie(req, 'dev') || crypto.randomBytes(24).toString('hex'), old = db.prepare('SELECT 1 FROM devices WHERE id=? AND uid=?').get(sha(dev), u.id);
  sessions.set(id, { uid: u.id, exp, mid }); db.prepare('INSERT INTO sessions(id,uid,exp,mid,at,ua) VALUES(?,?,?,?,?,?)').run(sha(id), u.id, exp, mid, now, ua);
  db.prepare('INSERT INTO devices VALUES(?,?,?,?) ON CONFLICT(id,uid) DO UPDATE SET at=excluded.at').run(sha(dev), u.id, now, ua); db.prepare('UPDATE accounts SET seen=? WHERE id=?').run(new Date().toISOString(), u.id);
  audit(u, old ? 'login' : 'login-naya-device', '', ua);
  return [`sid=${id}; HttpOnly; SameSite=Strict; Path=/${safe}`, `dev=${dev}; HttpOnly; SameSite=Strict; Path=/; Max-Age=34560000${safe}`];
}
setInterval(() => { for (const [k, v] of steps) if (v.exp < Date.now()) steps.delete(k); }, 60e3).unref();
// naya ya badla hua user: ijazat aur durusti ki poori jaanch, phir password ka nishan. Likhna putUser mein (tx ke andar). soon: madrasa abhi ban raha hai.
const no = m => Object.assign(new Error(m), { mine: true });
async function newUser(me, b, soon = false) {
  const old = b.edit ? byId(b.id) : null, r = Object.hasOwn(ROLES, String(b.role)) ? ROLES[b.role] : null, mid = soon ? -1 : r?.all ? 0 : me.all ? Math.max(0, Number(b.mid) | 0) : me.mid, m = mid > 0 ? madrasa(mid) : null;
  if (!r) throw no('Ohda chunein.');
  if (soon && r.all) throw no('Naye madrase ke saath sirf usi madrase ka login banta hai, jaise Nazim.');
  if (b.edit && !old) throw no('Yeh user nahin mila.');
  if (old?.id === me.id) throw no('Apna ohda khud nahin badal sakte.');
  if (!manages(me, { role: b.role, mid }) || (old && !manages(me, old))) throw no('Is ohday ka user banane ya badalne ki ijazat aap ko nahin.');
  if (!soon && (mid ? !m?.active : !r.all)) throw no('Madrasa chunein.');
  const login = String(b.login || old?.login || b.name || '').trim(), name = line(b.name, 60) || old?.name || line(login.split('@')[0], 60);
  if (!name || !P.goodLogin(login)) throw no('Naam aur sahi email (ya username) likhein.');
  const free = () => { const x = byLogin(login); if (x && x.id !== old?.id) throw no(`"${login}" se account pehle se hai. Doosra email ya username likhein.`); }; free();
  const cls = b.role === 'teacher' ? line(b.cls, 100) : '';
  if (b.role === 'teacher' && (soon || !(K.load(mid).db.classes || []).includes(cls))) throw no('Qari / Ustad ke liye class chunein (pehle Classes mein class banayein).');
  let sec = null;
  if (b.password) { const w = P.weak(b.password, { role: b.role, words: [name, login] }); if (w) throw no(w); sec = { ...await P.mark(b.password), must: true }; }
  else if (!old) sec = { ...await P.mark(crypto.randomBytes(24).toString('hex')), must: true }; // koi password nahin jaanta: darwaza sirf invite link se khulta hai
  return { a: { id: old?.id, name, login, role: b.role, cls, mid }, old, sec, free, link: !old && !b.password, reset2: !!old && b.two === false };
}
function putUser(me, h) {
  h.free(); saveAccount(h.a, h.sec); if (h.reset2) db.prepare("UPDATE accounts SET totp='' WHERE id=?").run(h.a.id);
  const show = x => x && { login: x.login, role: x.role, cls: x.cls, mid: x.mid };
  if (h.sec) db.prepare('DELETE FROM invites WHERE uid=?').run(h.a.id);
  audit({ ...me, mid: h.a.mid || me.mid }, h.old ? 'user-edit' : 'user-add', 'accounts', h.a.name, show(h.old), { ...show(h.a), password: h.link ? 'invite link' : h.sec ? 'naya' : undefined });
  return h.link ? invite(h.a.id, 7) : undefined;
}
const LIMIT = Number(env.API_LIMIT) || 900; // aik banda aik minute mein

const server = http.createServer(async (req, res) => {
  const began = Date.now();
  res.on('finish', () => { tally.req++; if (res.statusCode >= 500 && res.statusCode !== 503) tally.err++; if (Date.now() - began > 2000 && !/^\/api\/(ask|tts|email|backup-email)$/.test(req.url)) tally.slow++; });
  try {
    const url = req.url.split('?')[0];
    if (url === '/healthz') { db.prepare('SELECT 1').get(); return send(res, 200, { ok: true }); }
    if (url === '/robots.txt') return send(res, 200, 'User-agent: *\nDisallow: /\n', 'text/plain');
    if (url === '/sw.js') return sendScript(req, res, FILES.get(url));
    if (url === '/logo.png' || url === '/icon.png') return sendMedia(req, res, MEDIA.get(url)); // login page ke liye
    const sid = cookie(req, 'sid');
    const ses = session(sid);
    const acct = ses ? byId(ses.uid) : null, me = acct ? seat(acct, ses) : null;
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
    if ((url === '/login' || url === '/login/code') && req.method === 'POST') {
      const f = await form(), deny = (code, error, more) => page(loginPage({ setup: !count() && !env.RENDER, error, ...more }), code);
      // asli browser hamesha zaban aur apna naam bhejta hai; password andaze lagane wale program aksar nahin
      if (!req.headers['accept-language'] || !req.headers['user-agent'] || /curl|wget|python|scrapy|sqlmap|nikto|hydra|httpclient|okhttp/i.test(req.headers['user-agent'])) return deny(403, 'Browser se login karein.');
      if (many('login:' + ip, 40)) return deny(429, 'Is internet se bohat zyada ghalat koshishein hui hain. 15 minute baad try karein.');
      if (url === '/login/code') { // doosra qadam: mobile ka code
        const s = steps.get(f.get('token') || ''), u = s && s.exp > Date.now() && byId(s.uid);
        if (!u?.totp) return deny(401, 'Waqt guzar gaya. Dobara login karein.');
        if (!P.rightCode(u, u.totp, f.get('code'))) { over('login:' + ip, 40, 9e5); over('acc:' + u.login.toLowerCase(), 15, 9e5); audit(u, 'login-code-ghalat'); if (++s.n >= 5) { steps.delete(f.get('token')); return deny(401, 'Code 5 dafa ghalat. Dobara login karein.'); } return deny(401, 'Code ghalat hai.', { code: f.get('token') }); }
        steps.delete(f.get('token')); return go('/', { 'Set-Cookie': enter(req, u) });
      }
      const name = (f.get('name') || '').trim().slice(0, 120), pass = (f.get('password') || '').slice(0, 200), low = name.toLowerCase();
      const tag = low + '|' + ip, bad = fails.get(tag) || { n: 0, until: 0 };
      if (Date.now() < bad.until) return deny(429, 'Zyada ghalat koshishein. Ek minute baad try karein.');
      if (!count()) {
        const w = local ? P.weak(pass, { role: 'director' }) : 'Online server par APP_PASSWORD set karein.'; if (w) return deny(403, w);
        boss(await P.mark(pass));
      }
      const u = byLogin(name), dev = cookie(req, 'dev'), known = u && dev && db.prepare('SELECT 1 FROM devices WHERE id=? AND uid=?').get(sha(dev), u.id);
      // alag alag internet se aik hi account par andaze: account 15 minute band. Jis device se pehle sahi login hua hai woh phir bhi khulta hai.
      if (!known && many('acc:' + low, 15)) return deny(429, 'Is account par bohat ghalat koshishein hui hain. 15 minute baad try karein.');
      if (!await P.check(u, pass)) { over('login:' + ip, 40, 9e5); over('acc:' + low, 15, 9e5); if (++bad.n >= 5) { bad.until = Date.now() + 60000; bad.n = 0; } bad.seen = Date.now(); fails.set(tag, bad); audit({ name: name.slice(0, 60), mid: u?.mid }, 'login-fail'); return deny(401, 'Ghalat email / username ya password.'); }
      if (u.mid && !madrasa(u.mid)?.active) return deny(403, 'Aap ka madrasa band kar diya gaya hai. Admin se rabta karein.');
      fails.delete(tag);
      if (u.totp) { const token = crypto.randomBytes(24).toString('hex'); steps.set(token, { uid: u.id, exp: Date.now() + 5 * 60e3, n: 0 }); return page(loginPage({ code: token })); }
      return go('/', { 'Set-Cookie': enter(req, u) });
    }
    if (url === '/join' && req.method === 'GET') return page(loginPage({ join: true })); // raaz # ke baad hai: na server tak aata hai, na WhatsApp ke preview ko milta hai
    if (url === '/join' && req.method === 'POST') { // invite link: apna password banao aur andar aa jao
      const f = await form(), key = f.get('token') || '', u = many('join:' + ip, 30) ? null : invited(key), p = f.get('password');
      if (!u) { over('join:' + ip, 30, 9e5); return page(loginPage({ error: 'Yeh link ab kaam nahin karta: istemal ho chuka hai ya waqt guzar gaya. Apne Nazim ya Admin se naya link mangwayein.' }), 401); }
      if (u.mid && !madrasa(u.mid)?.active) return page(loginPage({ error: 'Aap ka madrasa band kar diya gaya hai. Admin se rabta karein.' }), 403);
      const again = (error, code = 400) => page(loginPage({ fresh: u.name, login: u.login, join: key, error }), code);
      if (p === null) return again('', 200);
      const w = p !== f.get('again') ? 'Dono password aik jaise nahin.' : P.weak(p, { role: u.role, words: [u.name, u.login] }); if (w) return again(w);
      const s = await P.mark(p); if (!invited(key)) return page(loginPage({ error: 'Yeh link istemal ho chuka hai.' }), 401); // aik saath do dafa dabaya
      tx(() => ownPass(u, s)); endSession(sid);
      if (u.totp) { const token = crypto.randomBytes(24).toString('hex'); steps.set(token, { uid: u.id, exp: Date.now() + 5 * 60e3, n: 0 }); return page(loginPage({ code: token })); }
      return go('/', { 'Set-Cookie': enter(req, u) });
    }
    if (url === '/logout') { endSession(sid); return page(`<script>['madarsa','madarsa_auth','madarsa_pay','srv_base','srv_user','srv_me','srv_rev','madarsa_read'].forEach(k=>localStorage.removeItem(k));sessionStorage.clear();(self.caches?caches.keys().then(k=>Promise.all(k.map(n=>caches.delete(n)))):Promise.resolve()).catch(()=>{}).then(()=>location.replace('/'))</script>`); }
    if (url === '/' || url === '/index.html') {
      if (!me) return page(loginPage({ setup: !count() && !env.RENDER }));
      if (me.must) return page(loginPage({ fresh: me.name }));
      const p = appPage(), accept = String(req.headers['accept-encoding'] || '');
      const enc = /\bbr\b/.test(accept) ? 'br' : /\bgzip\b/.test(accept) ? 'gzip' : '';
      const head = { 'Cache-Control': 'private, no-cache', ETag: p.tag, Vary: 'Accept-Encoding, Cookie', 'X-App': '1' };
      if (req.headers['if-none-match'] === p.tag) return send(res, 304, '', 'text/html', head);
      return send(res, 200, enc === 'br' ? p.br : enc ? p.gz : p.raw, 'text/html', enc ? { ...head, 'Content-Encoding': enc } : head);
    }
    if (!me) return send(res, 401, { error: 'login' });
    if (over('api:' + me.id, LIMIT, 60e3)) return send(res, 429, { error: 'Bohat zyada requests. Aik minute baad try karein.' });
    if (url === '/naya-password' && req.method === 'POST') { // kisi aur ne banaya hua password: pehli dafa apna banana lazmi
      const f = await form(), p = f.get('password') || '', w = !me.must ? 'Yeh kaam ho chuka hai.' : p !== f.get('again') ? 'Dono password aik jaise nahin.' : P.weak(p, { role: me.role, words: [me.name, me.login] }) || (await P.check(me, p) ? 'Diya hua password nahin, apna naya password banayein.' : '');
      if (w) return me.must ? page(loginPage({ fresh: me.name, error: w }), 400) : go('/');
      ownPass(me, await P.mark(p), sid); return go('/');
    }
    if (me.must) return send(res, 403, { error: 'Pehle apna naya password banayein.', must: true });
    if (url === '/poster.jpg') return send(res, 200, fs.readFileSync(path.join(__dirname, 'public', 'poster.jpg')), 'image/jpeg', { 'Cache-Control': 'private, max-age=86400' });
    if (FILES.has(url)) return sendScript(req, res, FILES.get(url));
    if (MEDIA.has(url)) return sendMedia(req, res, MEDIA.get(url));
    if (url.startsWith('/p/')) { // bachon ki tasveer: sirf apne madrase ki
      const b = /^\/p\/[\w.]+$/.test(url) && K.picture(me.mid, url.slice(3)); if (!b) return send(res, 404, { error: 'not found' });
      return send(res, 200, Buffer.from(b), 'image/' + url.split('.')[1], { 'Cache-Control': 'private, max-age=604800, immutable' });
    }
    const mine = req.headers['x-app'] === '1';
    const who = { id: me.id, name: me.name, role: me.role, cls: me.cls, ai: !!env.ANTHROPIC_API_KEY, mid: me.mid, mname: me.mname, all: me.all, many: me.many, home: me.home, two: !!me.totp, title: ROLES[me.role].en };
    const json = (body, data) => { // data: pehle se bana hua JSON
      const t = data === undefined ? JSON.stringify(body) : JSON.stringify(body).slice(0, -1) + ',"data":' + data + '}';
      return t.length > 2000 && /\bgzip\b/.test(req.headers['accept-encoding'] || '')
        ? send(res, 200, zlib.gzipSync(t), 'application/json', { 'Content-Encoding': 'gzip' }) : send(res, 200, t);
    };
    if (url === '/api/data' && req.method === 'GET') {
      const rev = K.rev(me.mid), q = new URLSearchParams(req.url.split('?')[1]);
      if (q.get('rev') === String(rev) && q.get('mid') === String(me.mid)) return json({ me: who, rev, same: true });
      return json({ me: who, rev }, viewJson(me));
    }
    if (url === '/api/data' && req.method === 'POST' && mine) {
      const { changes } = JSON.parse(await read(req, 30e6));
      if (req.headers['x-mid'] !== String(me.mid)) return send(res, 409, { error: 'madrasa' }); // doosri tab mein madrasa badal chuka
      const store = load(me), r = apply(store, me, changes || {});
      if (r.changed) tx(() => {
        commit(store, me, r.log); const n = store.auth?.n;
        if (n && n !== me.mname) { db.prepare('UPDATE madaris SET name=? WHERE id=?').run(n, me.mid); who.mname = me.mname = n; } // Settings se naam badla: Madaris list mein bhi wahi
      });
      return json({ me: who, rev: K.rev(me.mid), denied: r.denied }, viewJson(me));
    }
    if (url === '/api/versions' || url === '/api/sehat') {
      if (rank(me.role) < 70) return send(res, 403, { error: 'Ijazat nahin' });
      if (req.method === 'GET') return json(url === '/api/sehat' ? health(me) : { list: K.versions(me.mid) });
      if (req.method !== 'POST' || !mine || url !== '/api/versions') return send(res, 404, { error: 'not found' });
      const b = JSON.parse(await read(req, 200)), old = b.mid === me.mid && K.back(me.mid, Number(b.rev));
      if (!old) return send(res, 404, { error: 'Yeh version ab mojood nahin.' });
      restore(me, old);
      return json({ ok: true, rev: K.rev(me.mid) });
    }
    // aik madrase ka poora jaiza: ginti, hazri, fees, fund. Admin aur Mohtamim ke liye koi bhi madrasa (band wala sirf Admin); baqi sirf apna.
    if (url === '/api/jaiza' || url === '/api/register') {
      const q = new URLSearchParams(req.url.split('?')[1]), id = Number(q.get('id')) || me.mid, x = id === me.mid || me.all ? madrasa(id) : null, m = x && (x.active || rank(me.role) >= 90) ? x : null;
      if (req.method !== 'GET' || !m || (url === '/api/jaiza' ? !head(me.role) : !PERM[me.role].includes('register'))) return send(res, 403, { error: 'Ijazat nahin' });
      if (url === '/api/register') {
        const month = /^\d{4}-(0[1-9]|1[0-2])$/.test(q.get('m')) ? q.get('m') : today().slice(0, 7), t = me.role === 'teacher', r = KH.register(K.month(id, month), t ? staffOf(id).filter(u => u.id === me.id) : staffOf(id), month, t ? me.cls : '');
        if (t) r.staff = r.staff.filter(x => x.name === me.name).slice(0, 1); return json({ id, name: m.name, ...r });
      }
      const day = /^\d{4}-\d\d-\d\d$/.test(q.get('d')) && q.get('d') <= today() ? q.get('d') : today(), d = day.slice(0, 7) === today().slice(0, 7) ? K.load(id).db : K.month(id, day.slice(0, 7));
      return json({ id, name: m.name, area: m.area, city: m.city, phone: m.phone, active: !!m.active, ...KH.jaiza(d, staffOf(id), day) });
    }
    if (url.startsWith('/api/madaris')) {
      if (!me.many) return send(res, 403, { error: 'Ijazat nahin' });
      const boss = rank(me.role) >= 90, act = url.slice(12);
      if (req.method === 'GET' && !act) { // hazaron madaris: talash, chhanti aur safhe server par
        const q = new URLSearchParams(req.url.split('?')[1]), live = K.live(), SIZE = 30, p = Math.max(0, Number(q.get('p')) || 0), args = [], w = ['1'];
        const base = w.join(' AND ') + ' AND m.active=1'; if (!boss) w.push('m.active=1');
        const text = String(q.get('q') || '').trim().slice(0, 80), city = String(q.get('city') || '').slice(0, 120);
        if (text) { const l = '%' + clean(text).replace(/[\\%_]/g, c => '\\' + c) + '%'; w.push("(m.name LIKE ? ESCAPE '\\' OR m.area LIKE ? ESCAPE '\\' OR m.city LIKE ? ESCAPE '\\' OR m.phone LIKE ? ESCAPE '\\')"); args.push(l, l, l, l); }
        if (city) { w.push('m.city=? COLLATE NOCASE'); args.push(city); }
        w.push({ hazri: `m.active=1 AND k.students>0 AND ${live.marked}=0`, fees: `m.active=1 AND k.payers>${live.paid}`, qari: 'm.active=1 AND k.qari=0', log: "m.active=1 AND NOT EXISTS (SELECT 1 FROM accounts a WHERE a.mid=m.id AND a.role='nazim')", band: 'm.active=0' }[q.get('f')] || '1');
        const from = 'FROM madaris m JOIN kitab k ON k.mid=m.id WHERE ', cols = Object.entries(live), sums = s => db.prepare(`SELECT COUNT(*) n, ${cols.map(([c, e]) => `COALESCE(SUM(${e}),0) ${c}`).join(', ')}, COALESCE(SUM(CASE WHEN k.students>0 AND ${live.marked}=0 THEN 1 ELSE 0 END),0) nahin ${from}${s}`);
        const list = db.prepare(`SELECT m.id, m.name, m.area, m.city, m.phone, m.active, ${cols.map(([c, e]) => `${e} ${c}`).join(', ')} ${from}${w.join(' AND ')} ORDER BY m.active DESC, m.id LIMIT ${SIZE} OFFSET ${p * SIZE}`).all(...args), ids = list.map(m => m.id);
        const heads = ids.length ? db.prepare(`SELECT name, role, mid FROM accounts WHERE mid IN (${ids.join(',')}) AND role='nazim' ORDER BY name`).all() : [];
        return json({ cur: me.mid, boss, size: SIZE, page: p, total: db.prepare(`SELECT COUNT(*) n ${from}${w.join(' AND ')}`).get(...args).n, sum: { ...sums(base).get() }, cities: db.prepare(`SELECT m.city, COUNT(*) n FROM madaris m WHERE ${base} GROUP BY m.city COLLATE NOCASE ORDER BY n DESC, m.city LIMIT 200`).all(),
          list: list.map(m => ({ ...m, active: !!m.active, heads: heads.filter(h => h.mid === m.id).map(h => `${h.name} (${ROLES[h.role].en})`) })) });
      }
      if (act === '/hazri' && (req.method === 'GET' || mine)) { // Mohtamim (Nazim-e-Ala) ki hazri: apni khud lagata hai, ya Admin
        const l = db.prepare("SELECT id, name, role FROM accounts WHERE role='principal' ORDER BY name").all(), b = req.method === 'GET' ? { date: new URLSearchParams(req.url.split('?')[1]).get('d') } : JSON.parse(await read(req, 2000));
        if (req.method === 'POST') {
          const o = db.prepare('SELECT * FROM hazri_ala WHERE uid=? AND date=?').get(Number(b.uid) || 0, String(b.date)), old = o && { ...o, self: !!o.self }, n = hazriRow({ ...me, staff: id => l.find(u => u.id === Number(id)) }, b, old);
          if (!n) return send(res, 403, { error: old && !old.self ? 'Yeh hazri Admin ne lagayi hai, sirf Admin badal sakta hai.' : 'Yeh hazri lagane ki ijazat nahin.' });
          if (n !== old) { db.prepare('INSERT OR REPLACE INTO hazri_ala VALUES(?,?,?,?,?,?)').run(n.uid, n.date, n.status, n.by, n.self ? 1 : 0, n.at); audit(me, old ? 'edit' : 'add', 'hazri', n.id, old, n); }
        }
        const day = /^\d{4}-\d\d-\d\d$/.test(b.date) && b.date <= today() ? b.date : today(), on = new Map(db.prepare('SELECT * FROM hazri_ala WHERE date=?').all(day).map(h => [h.uid, h])), sums = db.prepare('SELECT uid, status, COUNT(*) n FROM hazri_ala WHERE date>=? AND date<=? GROUP BY uid, status').all(day.slice(0, 7) + '-01', day.slice(0, 7) + '-31');
        return json({ day, list: l.map(u => { const h = on.get(u.id); return { uid: u.id, name: u.name, status: h?.status || '', at: h?.at || '', by: h?.who || '', self: !!h?.self, m: Object.fromEntries(sums.filter(x => x.uid === u.id).map(x => [x.status, x.n])) }; }) });
      }
      if (req.method !== 'POST' || !mine) return send(res, 404, { error: 'not found' });
      const b = JSON.parse(await read(req, 400000)), m = b.id ? madrasa(b.id) : null;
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
          if (!b.active && db.prepare('SELECT COUNT(*) n FROM madaris WHERE active=1').get().n < 2) throw new Error('Kam az kam ek madrasa khula rehna zaroori hai.');
          db.prepare('UPDATE madaris SET active=? WHERE id=?').run(b.active ? 1 : 0, m.id); audit({ ...me, mid: m.id }, b.active ? 'madrasa-open' : 'madrasa-close', 'madaris', String(m.id));
          return json({ ok: true });
        }
        if (act) return send(res, 404, { error: 'not found' });
        if (b.id) { if (!m) throw new Error('Madrasa nahin mila.'); editMadrasa(me, m, b); return json({ ok: true, id: m.id }); }
        if (!Array.isArray(b.names)) { // naya madrasa, chahen to us ke Nazim ka login bhi saath
          const heads = []; for (const x of (Array.isArray(b.log) ? b.log : []).slice(0, 6)) if (x && (x.name || x.login || x.password)) heads.push(await newUser(me, x, true));
          const keys = []; return json({ ok: true, id: tx(() => { const id = addMadrasa(me, b); for (const h of heads) { h.a.mid = id; const key = putUser(me, h); if (key) keys.push({ name: h.a.name, login: h.a.login, role: h.a.role, key }); } refresh(id); return id; }), keys });
        }
        const skip = []; let n = 0; // ek saath kai: har line par ek naam, chahen to "naam, ilaqa, shehar"
        tx(() => { for (const x of b.names.slice(0, 2000)) { const [name, area, ...city] = String(x).split(','); if (!name.trim()) continue; try { addMadrasa(me, { name, area, city: city.join(',') }); n++; } catch { skip.push(line(name)); } } });
        return json({ ok: true, added: n, skip });
      } catch (e) { return send(res, 400, { error: e.message }); }
    }
    if (url === '/api/users' || url === '/api/users/delete' || url === '/api/users/invite') {
      if (req.method === 'GET') { // aik madrase ke log (Admin: kisi bhi madrase ke, aur tamam madaris walay alag)
        const q = new URLSearchParams(req.url.split('?')[1]), mid = me.all && madrasa(q.get('mid'))?.id || me.mid, all = db.prepare("SELECT id, name, login, role, cls, mid, totp<>'' two, must, seen, (SELECT exp FROM invites i WHERE i.uid=accounts.id AND i.exp>?) inv FROM accounts WHERE mid=? OR (mid=0 AND ?) ORDER BY name").all(Date.now(), mid, me.all ? 1 : 0);
        if (PERM[me.role].includes('staff')) return json({ mid, mname: madrasa(mid).name, classes: K.load(mid).db.classes || [], roles: Object.keys(ROLES).filter(r => manages(me, { role: r, mid: ROLES[r].all ? 0 : me.mid })),
          list: all.filter(u => rank(me.role) >= 90 || rank(u.role) <= rank(me.role)).map(u => ({ ...u, two: !!u.two, must: !!u.must, can: u.id !== me.id && manages(me, u) })) }); // Mohtamim ko Admin ke account nahin dikhte
        if (!PERM[me.role].includes('portal')) return send(res, 403, { error: 'Ijazat nahin' });
        return json({ list: all.filter(u => ROLES[u.role].side && u.mid === me.mid).map(({ name, role }) => ({ name, role })), roles: [] });
      }
      if (!PERM[me.role].includes('staff') || req.method !== 'POST' || !mine) return send(res, 403, { error: 'Ijazat nahin' });
      const b = JSON.parse(await read(req, 8000)), bad = error => send(res, 400, { error });
      if (url === '/api/users/delete') {
        const u = byId(b.id);
        if (!u || u.id === me.id || !manages(me, u)) return bad('Is user ko hatane ki ijazat nahin.');
        for (const t of ['devices', 'invites']) db.prepare(`DELETE FROM ${t} WHERE uid=?`).run(u.id); db.prepare('DELETE FROM accounts WHERE id=?').run(u.id); kick(u.id); refresh(u.mid); audit(me, 'user-delete', 'accounts', u.name, { login: u.login, role: u.role, cls: u.cls, mid: u.mid });
        return json({ ok: true });
      }
      if (url === '/api/users/invite') { // naya link: pehla login baqi ho (7 din) ya password bhool gaya ho (1 din). Purana password link istemal hone tak chalta hai.
        const u = byId(b.id); if (!u || u.id === me.id || !manages(me, u)) return bad('Is user ka link banane ki ijazat nahin.');
        const key = invite(u.id, u.must ? 7 : 1); audit({ ...me, mid: u.mid || me.mid }, 'invite-link', 'accounts', u.name, undefined, { login: u.login }); return json({ ok: true, key, days: u.must ? 7 : 1 });
      }
      try { const h = await newUser(me, b), key = tx(() => putUser(me, h)); refresh(h.a.mid); if (h.old) { kick(h.old.id); if (h.old.mid !== h.a.mid) refresh(h.old.mid); } return json({ ok: true, id: h.a.id, key }); } catch (e) { return e.mine ? bad(e.message) : Promise.reject(e); }
    }
    if (url === '/api/mera') { // apna account: email, password, 2-step, kahan kahan login hai
      const here = sha(sid);
      if (req.method === 'GET') return json({ name: me.name, login: me.login, role: me.role, two: !!me.totp, seen: me.seen, list: db.prepare('SELECT id, at, ua FROM sessions WHERE uid=? AND exp>? ORDER BY at DESC LIMIT 20').all(me.id, Date.now()).map(s => ({ at: s.at, ua: s.ua, now: s.id === here })) });
      if (req.method !== 'POST' || !mine) return send(res, 404, { error: 'not found' });
      const b = JSON.parse(await read(req, 2000)), bad = (error, code = 400) => send(res, code, { error });
      if (b.act === 'out') { kick(me.id, sid); audit(me, 'signout-all'); return json({ ok: true }); }
      if (many('mera:' + me.id, 8)) return bad('Bohat ghalat koshishein. 15 minute baad try karein.', 429);
      if (b.act === '2yes') {
        if (!ses.key || !P.rightCode(me, ses.key, b.code)) { over('mera:' + me.id, 8, 9e5); return bad('Code ghalat hai. App mein dikhne wala naya code likhein.'); }
        db.prepare('UPDATE accounts SET totp=? WHERE id=?').run(ses.key, me.id); ses.key = ''; kick(me.id, sid); audit(me, '2-step-on'); return json({ ok: true });
      }
      if (!await P.check(me, String(b.old || '').slice(0, 200))) { over('mera:' + me.id, 8, 9e5); return bad('Maujooda password ghalat hai.'); }
      if (b.act === 'password') { const w = P.weak(b.password, { role: me.role, words: [me.name, me.login] }) || (b.password === b.old ? 'Naya password purane se alag ho.' : ''); if (w) return bad(w); ownPass(me, await P.mark(b.password), sid); return json({ ok: true }); }
      if (b.act === 'login') { const l = String(b.login || '').trim(); if (!P.goodLogin(l)) return bad('Sahi email likhein.'); if (byLogin(l) && byLogin(l).id !== me.id) return bad('Yeh email kisi aur account mein hai.'); db.prepare('UPDATE accounts SET login=? WHERE id=?').run(l, me.id); audit(me, 'login-badla', 'accounts', me.name, { login: me.login }, { login: l }); return json({ ok: true }); }
      if (b.act === '2on') { if (me.totp) return bad('2-step pehle se on hai.'); ses.key = P.newKey(); return json({ ok: true, key: ses.key, link: `otpauth://totp/Darul%20Uloom%20Memon:${encodeURIComponent(me.login)}?secret=${ses.key}&issuer=Darul%20Uloom%20Memon` }); }
      if (b.act === '2off') { if (!me.totp || !P.rightCode(me, me.totp, b.code)) { over('mera:' + me.id, 8, 9e5); return bad('Code ghalat hai.'); } db.prepare("UPDATE accounts SET totp='' WHERE id=?").run(me.id); audit(me, '2-step-off'); return json({ ok: true }); }
      return bad('Yeh kaam maloom nahin.');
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
      const f = await form(), p = f.get('password') || '', w = await P.check(me, f.get('old') || '') ? P.weak(p, { role: me.role, words: [me.name, me.login] }) : 'Purana password ghalat hai.';
      if (w) return text(400, w);
      ownPass(me, await P.mark(p), sid); return go('/users');
    }
    if (['/backup.json', '/audit', '/restore', '/api/restore', '/signout-all'].includes(url) && rank(me.role) < 70) return text(403, 'Ijazat nahin');
    if (url === '/signout-all' && req.method === 'POST') { // apne darje se neeche walay (Admin Director: sab)
      for (const u of db.prepare('SELECT id, role, mid FROM accounts WHERE ? OR mid=?').all(me.all ? 1 : 0, me.mid)) if (u.id !== me.id && manages(me, u)) kick(u.id);
      kick(me.id, sid); audit(me, 'signout-all');
      return go('/users');
    }
    if (url === '/backup.json') { audit(me, 'backup-download'); return send(res, 200, JSON.stringify(K.whole(me.mid)), 'application/json', { 'Content-Disposition': `attachment; filename="madarsa-${me.mid}-backup.json"` }); }
    if (url === '/audit') {
      const rows = db.prepare(`SELECT a.*, m.name mn FROM audit a LEFT JOIN madaris m ON m.id=a.mid ${rank(me.role) >= 90 ? '' : 'WHERE a.mid=' + (me.mid | 0)} ORDER BY a.id DESC LIMIT 300`).all().map(a => `<tr><td>${a.at.slice(0, 19).replace('T', ' ')}</td><td>${esc(a.name)}<br><small>${esc(a.mn || '')}</small></td><td>${esc(a.action)} ${esc(a.tbl)}</td>
        <td><details><summary>dekhein</summary>Pehle: ${esc(a.before ?? '-')}<br>Baad: ${esc(a.after ?? '-')}</details></td></tr>`).join('');
      return page(html(`<p><a href="/">← App par wapas</a></p><h2>Audit log</h2><section><p>Aakhri 300 kaam (waqt UTC).</p><table>${rows}</table></section>`));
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
