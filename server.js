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
// Idara (tanzeem ya board) > madrasa > class. rishte: kaun kahan kis ohday par. Aik bande ka account (login) aik, rukniyatein kai.
// mid>0: aik madrasa. mid=0 aur idara>0: poora idara (Mohtamim). Dono 0: poora platform (Admin). ok=0: invite abhi qubool nahin hua.
// App, hazri aur users ki list mein hamesha rukniyat ka number (rishte.id) chalta hai. Account ka number (uid) bahar nahin jata, is liye aik madrasa nahin jaan sakta ke banda aur kahan hai.
if (!hasTable('rishte') && db.prepare('SELECT 1 FROM accounts LIMIT 1').get()) snapshot('pehle-idara');
db.exec(`CREATE TABLE IF NOT EXISTS idare(id INTEGER PRIMARY KEY, name TEXT NOT NULL, at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS rishte(id INTEGER PRIMARY KEY AUTOINCREMENT, uid INTEGER NOT NULL, name TEXT NOT NULL, role TEXT NOT NULL, cls TEXT NOT NULL DEFAULT '', mid INTEGER NOT NULL DEFAULT 0, idara INTEGER NOT NULL DEFAULT 0, ok INTEGER NOT NULL DEFAULT 1, seen TEXT NOT NULL DEFAULT '', at TEXT NOT NULL DEFAULT '', UNIQUE(uid, mid, idara))`);
if (!hasCol('madaris', 'idara')) db.exec('ALTER TABLE madaris ADD COLUMN idara INTEGER NOT NULL DEFAULT 1');
if (!db.prepare('SELECT 1 FROM idare LIMIT 1').get()) db.prepare('INSERT INTO idare VALUES(1,?,?)').run('Darul Uloom Memon', new Date().toISOString());
db.exec('CREATE INDEX IF NOT EXISTS accounts_mid ON accounts(mid, role); CREATE INDEX IF NOT EXISTS madaris_name ON madaris(name COLLATE NOCASE); CREATE INDEX IF NOT EXISTS madaris_idara ON madaris(idara, active); CREATE INDEX IF NOT EXISTS rishte_mid ON rishte(mid, role)');
// roz ki copy: 14 din ki, lekin disk bharne se pehle purani hat jati hai (kam az kam 2 hamesha)
const daily = () => {
  snapshot('madarsa-' + new Date().toISOString().slice(0, 10));
  const l = fs.readdirSync(BK).filter(f => f.startsWith('madarsa-')).sort(), size = f => fs.statSync(path.join(BK, f)).size, most = (Number(env.BACKUP_MB) || 400) * 1e6;
  while (l.length > 2 && (l.length > 14 || l.reduce((n, f) => n + size(f), 0) > most)) fs.unlinkSync(path.join(BK, l.shift()));
};

const staffOf = mid => db.prepare('SELECT id, name, role, cls FROM rishte WHERE mid=? ORDER BY name').all(mid);
const K = khazana(db, { staff: staffOf }); // har madrase ka data (khazana.js)
db.exec(`CREATE TABLE IF NOT EXISTS audit(id INTEGER PRIMARY KEY, at TEXT, name TEXT, role TEXT, action TEXT, tbl TEXT, rid TEXT, before TEXT, after TEXT);
CREATE TABLE IF NOT EXISTS ops(token TEXT PRIMARY KEY, uid INTEGER, op TEXT, exp INTEGER, result TEXT);
CREATE TABLE IF NOT EXISTS sessions(id TEXT PRIMARY KEY, uid INTEGER NOT NULL, exp INTEGER NOT NULL, mid INTEGER NOT NULL DEFAULT 1);
CREATE TABLE IF NOT EXISTS devices(id TEXT NOT NULL, uid INTEGER NOT NULL, at INTEGER NOT NULL, ua TEXT NOT NULL, PRIMARY KEY(id,uid));
CREATE TABLE IF NOT EXISTS sehat(day TEXT PRIMARY KEY, req INTEGER NOT NULL, err INTEGER NOT NULL, slow INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS invites(id TEXT PRIMARY KEY, uid INTEGER NOT NULL, exp INTEGER NOT NULL) WITHOUT ROWID;
CREATE INDEX IF NOT EXISTS audit_at ON audit(at); CREATE INDEX IF NOT EXISTS sessions_uid ON sessions(uid); CREATE INDEX IF NOT EXISTS invites_uid ON invites(uid)`);
db.exec('CREATE TABLE IF NOT EXISTS nishan(k TEXT PRIMARY KEY, v TEXT NOT NULL) WITHOUT ROWID'); // chhoti yaad-dasht: k -> v
if (!hasCol('audit', 'mid')) db.exec('ALTER TABLE audit ADD COLUMN mid INTEGER NOT NULL DEFAULT 1');
if (!hasCol('sessions', 'at')) db.exec("ALTER TABLE sessions ADD COLUMN at INTEGER NOT NULL DEFAULT 0; ALTER TABLE sessions ADD COLUMN ua TEXT NOT NULL DEFAULT ''");
if (!hasCol('sessions', 'ms')) db.exec('ALTER TABLE sessions ADD COLUMN ms INTEGER NOT NULL DEFAULT 0'); // is waqt kis rukniyat par baitha hai; 0 = abhi chunna baqi
if (!hasCol('invites', 'ms')) db.exec('ALTER TABLE invites ADD COLUMN ms INTEGER NOT NULL DEFAULT 0'); // kis rukniyat ka invite; 0 = sirf naya password banane ka link
db.exec('CREATE INDEX IF NOT EXISTS audit_mid ON audit(mid, id)');
// record ki zanjeer: har satar mein pichli satar ka nishan. Koi purani satar badle ya beech se hataye to aage ke nishan nahin milte.
if (!hasCol('audit', 'chain')) db.exec("ALTER TABLE audit ADD COLUMN chain TEXT NOT NULL DEFAULT ''");
const link = (prev, r) => crypto.createHash('sha256').update(JSON.stringify([prev, r.at, r.name, r.role, r.action, r.tbl, r.rid, r.before, r.after, r.mid])).digest('hex');
const audit = (me, action, tbl = '', rid = '', before, after) => {
  const r = { at: new Date().toISOString(), name: String(me.name ?? ''), role: me.role || '', action, tbl, rid: String(rid), before: JSON.stringify(before) ?? null, after: JSON.stringify(after) ?? null, mid: me.mid || 0 };
  db.prepare('INSERT INTO audit(at,name,role,action,tbl,rid,before,after,mid,chain) VALUES(?,?,?,?,?,?,?,?,?,?)').run(r.at, r.name, r.role, r.action, r.tbl, r.rid, r.before, r.after, r.mid, link(db.prepare('SELECT chain FROM audit ORDER BY id DESC LIMIT 1').get()?.chain || '', r));
};
function zanjeer(max = 20000) { // aakhri itni satrein dobara ginta hai. Pehli satar sirf shuru ka nishan hai: 2 saal purana record roz hatta rehta hai.
  const l = db.prepare("SELECT * FROM audit WHERE chain<>'' ORDER BY id DESC LIMIT ?").all(max).reverse(); let prev = l[0]?.chain;
  for (let i = 1; i < l.length; i++) { if (l[i].chain !== link(prev, l[i])) return { ok: false, n: i, at: l[i].at }; prev = l[i].chain; }
  return { ok: true, n: l.length };
}
function tx(fn) { db.exec('BEGIN'); try { const r = fn(); db.exec('COMMIT'); return r; } catch (e) { db.exec('ROLLBACK'); K.forget(); throw e; } }

// madaris: pehla madrasa wahi hai jis ka data pehle se mojood hai
const madrasa = id => db.prepare('SELECT * FROM madaris WHERE id=?').get(id | 0), idara = id => db.prepare('SELECT * FROM idare WHERE id=?').get(id | 0);
const T = mid => mid === 1 ? 'store' : 'store_' + (mid | 0); // purani shakal ke khane: sirf parhne ke liye, wahin mehfooz rehte hain
const purana = (d, mid) => hasTable(T(mid), d) ? d.prepare(`SELECT rev, json FROM ${T(mid)} ORDER BY rev DESC LIMIT 1`).get() : null;
if (!madrasa(1)) db.prepare('INSERT INTO madaris(id,name,area,city,phone,active,at) VALUES(1,?,?,?,?,1,?)').run(JSON.parse(purana(db, 1)?.json || '{}').auth?.n || 'Darul Uloom Memon', 'New Memon Masjid', 'Karachi', '', new Date().toISOString());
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
if (!db.prepare('SELECT 1 FROM rishte LIMIT 1').get()) tx(() => { // ek dafa: har account ki pehli rukniyat, usi number ke saath (purani hazri isi number par likhi hai)
  db.exec("INSERT INTO rishte(id,uid,name,role,cls,mid,idara,ok,seen,at) SELECT id, id, name, role, cls, mid, CASE WHEN mid=0 AND role='principal' THEN 1 ELSE 0 END, 1, seen, at FROM accounts");
  db.exec("UPDATE sqlite_sequence SET seq=MAX(seq, COALESCE((SELECT seq FROM sqlite_sequence WHERE name='accounts'), 0)) WHERE name='rishte'"); // hataye hue purane account ka number kisi naye bande ko na mile
  for (const r of db.prepare('SELECT DISTINCT mid FROM rishte WHERE mid>0').all()) K.summary(r.mid);
});
db.exec(`CREATE TEMP VIEW amla AS SELECT r.id, r.uid, r.name, r.role, r.cls, r.mid, r.ok, r.seen, COALESCE(m.idara, r.idara) idara, a.login, a.must, a.totp FROM rishte r JOIN accounts a ON a.id=r.uid LEFT JOIN madaris m ON m.id=r.mid`);
// website ke pate (pata.js) aur Nazim ke aam link (khule): jis ke paas link ho woh apna naam, email aur password likh kar seedha us madrase mein. Raaz ka sirf nishan rehta hai.
const PT = require('./pata')(db, env);
db.exec('CREATE TABLE IF NOT EXISTS khule(id TEXT PRIMARY KEY, mid INTEGER NOT NULL, role TEXT NOT NULL, ms INTEGER NOT NULL, exp INTEGER NOT NULL) WITHOUT ROWID'); // ms: banane wale ki rukniyat
if (hasTable('darkhwast') && !db.prepare('SELECT 1 FROM darkhwast').get()) db.exec('DROP TABLE darkhwast'); // purana ijazat wala tareeqa, ab nahin
if (env.RENDER && !db.prepare("SELECT 1 FROM nishan WHERE k='pate'").get()) { // ek dafa, asli server par: Darul Uloom Memon ki apni website, aur pehle idare ka naam wahi jo asal website ka hai
  if (!PT.slug(1)) snapshot('pehle-pate');
  tx(() => { if (!PT.slug(1)) PT.rakho(1, 'darululoommemon'); db.prepare("UPDATE idare SET name=? WHERE id=1 AND name='Darul Uloom Memon'").run(PT.MARKAZ.n[0]); db.prepare("INSERT INTO nishan VALUES('pate','1')").run(); });
}
{ const D = require('./saaf'); D.saaf(db, { K, tx, snapshot, audit, lafz: env.DATA_RESET }); console.log(D.ginti(db)); }
daily(); setInterval(() => { try { daily(); db.prepare('DELETE FROM khule WHERE exp<?').run(Date.now()); db.prepare('DELETE FROM audit WHERE at<?').run(new Date(Date.now() - 730 * 864e5).toISOString()); db.prepare('DELETE FROM devices WHERE at<?').run(Date.now() - 400 * 864e5); } catch (e) { console.error('Backup:', e.message); } }, 3600e3).unref();

const load = me => K.load(me.mid), khali = me => JSON.stringify(view({ db: {}, auth: { n: me.mname } }, me)); // khali: Admin aur Mohtamim ki app mein kisi madrase ka data nahin bhara jata
// har role/class ka tayyar jawab, jab tak data na badle. Number (rev) badalte hi naya banta hai.
const seen = lru(40e6, s => s.length);
const viewJson = me => { if (me.many) return khali(me); const k = [me.mid, K.rev(me.mid), me.role, me.cls, head(me.role) ? '' : me.id].join('|'); return seen.get(k) || seen.set(k, JSON.stringify(view(load(me), me))); };

const byLogin = l => db.prepare('SELECT * FROM accounts WHERE login=?').get(l), byId = id => db.prepare('SELECT * FROM accounts WHERE id=?').get(Number(id) || 0);
const count = () => db.prepare('SELECT COUNT(*) n FROM accounts').get().n;
function saveAccount(a, sec) { // sec: naya password (salt, hash). must: pehli dafa login par apna password banana
  if (!a.id) a.id = Number(db.prepare("INSERT INTO accounts(name,login,role,cls,salt,hash,mid,more,at) VALUES(?,?,?,?,'','',?,?,?)").run(a.name, a.login, a.role, a.cls || '', a.mid, a.more || '', new Date().toISOString()).lastInsertRowid);
  else db.prepare('UPDATE accounts SET name=?, login=?, role=?, cls=?, mid=?, more=? WHERE id=?').run(a.name, a.login, a.role, a.cls || '', a.mid, a.more || '', a.id);
  if (sec) db.prepare('UPDATE accounts SET salt=?, hash=?, must=? WHERE id=?').run(sec.salt, sec.hash, sec.must ? 1 : 0, a.id);
  return a.id;
}
const markNow = p => { const salt = crypto.randomBytes(16).toString('hex'); return { salt, hash: crypto.scryptSync(p, salt, 32).toString('hex') }; };
// purane khane (accounts.role, cls, mid) pehli rukniyat ke barabar rehte hain, taake zarurat par purana version bhi chal sake
const mirror = uid => { const r = db.prepare('SELECT name, role, cls, mid FROM rishte WHERE uid=? ORDER BY ok DESC, id LIMIT 1').get(uid); if (r) db.prepare('UPDATE accounts SET name=?, role=?, cls=?, mid=? WHERE id=?').run(r.name, r.role, r.cls, r.mid, uid); };
function bind(uid, r) { // rukniyat likhna
  if (r.id) db.prepare('UPDATE rishte SET name=?, role=?, cls=?, mid=?, idara=?, ok=? WHERE id=?').run(r.name, r.role, r.cls || '', r.mid, r.idara, r.ok ? 1 : 0, r.id);
  else r.id = Number(db.prepare('INSERT INTO rishte(uid,name,role,cls,mid,idara,ok,at) VALUES(?,?,?,?,?,?,?,?)').run(uid, r.name, r.role, r.cls || '', r.mid, r.idara, r.ok ? 1 : 0, new Date().toISOString()).lastInsertRowid);
  mirror(uid); return r.id;
}
const amla = id => db.prepare('SELECT * FROM amla WHERE id=?').get(Number(id) || 0);
const sole = (me, uid) => db.prepare('SELECT role, mid, idara FROM amla WHERE uid=? AND ok=1').all(uid).every(r => manages(me, r)); // us ka login ya password wohi badal sakta hai jo us ki har rukniyat ka bara ho
const bara = uid => db.prepare('SELECT role FROM rishte WHERE uid=?').all(uid).map(r => r.role).sort((a, b) => rank(b) - rank(a))[0] || '';
// jahan banda abhi baith sakta hai: qubool shuda aur khuli hui
const SPOTS = db.prepare(`SELECT r.id, r.name, r.role, r.cls, r.mid, r.idara AS only, m.name mname, i.name iname, COALESCE(p.slug,'') slug FROM rishte r LEFT JOIN madaris m ON m.id=r.mid LEFT JOIN idare i ON i.id=r.idara LEFT JOIN pate p ON p.mid=r.mid
  WHERE r.uid=? AND r.ok=1 AND CASE WHEN r.mid>0 THEN m.active=1 WHEN r.idara>0 THEN EXISTS(SELECT 1 FROM madaris x WHERE x.idara=r.idara AND x.active=1) ELSE 1 END ORDER BY r.id`);
// kahin rukniyat na rahe to account bhi khatam
const khali0 = uid => { if (db.prepare('SELECT 1 FROM rishte WHERE uid=?').get(uid)) return false; for (const t of ['devices', 'invites', 'sessions']) db.prepare(`DELETE FROM ${t} WHERE uid=?`).run(uid); db.prepare('DELETE FROM accounts WHERE id=?').run(uid); return true; };
const spots = uid => SPOTS.all(uid), jagah = r => r.mid ? r.mname || madrasa(r.mid)?.name || '' : r.idara || r.only ? `${r.iname || idara(r.idara || r.only)?.name}: tamam madaris` : 'Tamam madaris';
const boss = (p, login = 'admin') => { const o = byLogin(login), name = o?.name || login.split('@')[0], id = saveAccount({ id: o?.id, name, login, role: 'director', mid: 0 }, p); bind(id, { id: db.prepare('SELECT id FROM rishte WHERE uid=? AND mid=0 AND idara=0').get(id)?.id, name, role: 'director', mid: 0, idara: 0, ok: 1 }); if (o) db.prepare("UPDATE accounts SET totp='' WHERE id=?").run(o.id); };
// purana server password "admin" account ban jata hai. Us se pehli dafa andar aate hi apna email aur naya password dena hota hai (/mera-email), phir "admin" naam ka account nahin rehta.
if (!count()) {
  const old = db.prepare('SELECT salt, hash FROM auth WHERE id=1').get();
  if (env.APP_PASSWORD) boss(markNow(env.APP_PASSWORD)); else if (old) boss(old);
}
// APP_PASSWORD online server par rakhna zaroori nahin: sirf bilkul khali server ki pehli dafa, ya Admin apna password bhool jaye to ADMIN_RESET=1 ke saath ek dafa
if (env.ADMIN_RESET === '1' && env.APP_PASSWORD) boss(markNow(env.APP_PASSWORD));
// ADMIN_LINK: Admin apna email aur password aik link se khud rakhta hai. Yahan sirf raaz ka sha256 hota hai, raaz sirf link mein. 7 din, aik dafa, aur wahi nishan dobara deploy par nahin chalta.
if (/^[a-f0-9]{64}$/.test(env.ADMIN_LINK || '') && db.prepare("SELECT v FROM nishan WHERE k='admin-link'").get()?.v !== env.ADMIN_LINK) {
  const d = db.prepare("SELECT uid FROM rishte WHERE role='director' AND mid=0 AND idara=0 AND ok=1 ORDER BY id LIMIT 1").get();
  if (d) tx(() => { db.prepare('DELETE FROM invites WHERE uid=? AND ms=0').run(d.uid); db.prepare('INSERT INTO invites(id,uid,exp,ms) VALUES(?,?,?,0)').run(env.ADMIN_LINK, d.uid, Date.now() + 7 * 864e5); db.prepare("UPDATE accounts SET totp='' WHERE id=?").run(d.uid); db.prepare("INSERT OR REPLACE INTO nishan VALUES('admin-link',?)").run(env.ADMIN_LINK); });
  console.log(d ? 'ADMIN_LINK: Admin ka link tayyar, 7 din.' : 'ADMIN_LINK: Admin ka account nahin mila.');
}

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
  const name = line(m.name), area = line(m.area), own = idara(m.idara)?.id || me.idara || 1;
  if (name.length < 3) throw new Error('Madrase ka naam likhein.');
  if (db.prepare('SELECT 1 FROM madaris WHERE name=? COLLATE NOCASE AND area=? COLLATE NOCASE AND idara=?').get(name, area, own)) throw new Error(`"${name}" pehle se list mein hai.`);
  const id = db.prepare('SELECT MAX(id)+1 id FROM madaris').get().id;
  db.prepare('INSERT INTO madaris(id,name,area,city,phone,active,at,idara) VALUES(?,?,?,?,?,1,?,?)').run(id, name, area, line(m.city) || 'Karachi', line(m.phone, 40), new Date().toISOString(), own);
  if (m.pata) PT.rakho(id, m.pata);
  K.replace(id, { db: {}, auth: { n: name } }); audit({ ...me, mid: id }, 'madrasa-add', 'madaris', String(id), undefined, { name, area, idara: own, ...(m.pata && { pata: m.pata }) });
  return id;
}
// Khud shamil hone wale madaris: koi bhi apne email se account banaye to us ka apna alag, khali madrasa khulta hai. Woh sab aik alag idare mein hain: kisi Mohtamim ko nahin dikhte, Admin ko dikhte hain.
const KHUD = { mb: Number(env.KHUD_MB) || 25, sab: Number(env.KHUD_SAB_MB) || 300, ai: Number(env.KHUD_AI) || 40, aiSab: Number(env.KHUD_AI_SAB) || 200 };
const khudIdara = () => Number(db.prepare("SELECT v FROM nishan WHERE k='khud'").get()?.v) || 0, khud = me => !!me.mid && me.idara > 0 && me.idara === khudIdara();
const bhara = () => fs.statSync(path.join(DATA, 'madarsa.db')).size > KHUD.sab * 1e6; // disk mehdood hai: naye aane walon ki wajah se purane madaris ka kaam na ruke
function naya(s, b) { // tx ke andar
  let i = idara(khudIdara())?.id;
  if (!i) { i = db.prepare('SELECT MAX(id)+1 id FROM idare').get().id; db.prepare('INSERT INTO idare(id,name,at) VALUES(?,?,?)').run(i, 'Online madaris', new Date().toISOString()); db.prepare("INSERT OR REPLACE INTO nishan VALUES('khud',?)").run(String(i)); }
  const me = { name: b.full, role: 'sarbarah', mid: 0 }, mid = addMadrasa(me, { name: b.madrasa, area: b.area, idara: i }), uid = s.uid || saveAccount({ name: b.full, login: s.login, role: 'sarbarah', mid }, { ...s.sec, must: false }); // s.uid: account pehle se hai (doosri website par), yahan apna madrasa khol raha hai
  bind(uid, { name: b.full, role: 'sarbarah', mid, idara: 0, ok: 1 }); audit({ ...me, mid }, 'account-naya', 'accounts', b.full, undefined, { login: s.login }); return { uid, mid };
}
function editMadrasa(me, old, m) {
  const name = line(m.name);
  if (name.length < 3) throw new Error('Madrase ka naam likhein.');
  tx(() => {
    db.prepare('UPDATE madaris SET name=?, area=?, city=?, phone=? WHERE id=?').run(name, line(m.area), line(m.city) || 'Karachi', line(m.phone, 40), old.id);
    const i = m.idara === undefined ? null : idara(m.idara);
    if (i && i.id !== old.idara) { // madrasa doosre idare mein gaya: purane Mohtamim ka ikhtiyar khatam, un ke banaye hue link bhi
      db.prepare('UPDATE madaris SET idara=? WHERE id=?').run(i.id, old.id); db.prepare('DELETE FROM invites WHERE ms IN (SELECT id FROM rishte WHERE mid=?) OR (ms=0 AND uid IN (SELECT uid FROM rishte WHERE mid=?))').run(old.id, old.id);
    }
    if (name !== old.name) { const s = K.load(old.id); s.auth = { ...s.auth, n: name }; K.commit(old.id, s, [{ action: 'edit', t: 'name', id: '-' }], me.name); }
    const p = PT.slug(old.id), badla = m.pata !== undefined && m.pata !== p; if (badla) PT.rakho(old.id, m.pata);
    audit({ ...me, mid: old.id }, 'madrasa-edit', 'madaris', String(old.id), { ...old, ...(badla && { pata: p }) }, { ...madrasa(old.id), ...(badla && { pata: m.pata }) });
  });
}
// login shuda banda kis rukniyat par baitha hai. Har request par database se dobara dekha jata hai: ohda badla, hataya ya madrasa band hua to usi waqt asar.
// Tamam madaris wale (mid 0) kisi madrase ke andar nahin baithte. Jis madrase ka safha khula ho us ka number har sawal ke saath aata hai: Admin har idare ka, Mohtamim (only) sirf apne idare ka.
const at = (me, id) => { if (!me.many) return me; const m = madrasa(id); return sees(me, m) && (m.active || rank(me.role) >= 90) ? { ...me, mid: m.id, mname: m.name, idara: m.idara, iname: idara(m.idara)?.name || '' } : null; };
const sees = (me, m) => !!m && (me.all ? !me.only || m.idara === me.only : m.id === me.mid);
function seat(a, ses, sid, site) { // sirf woh rukniyat jo is website ki hai (pata.js)
  const sab = spots(a.id), l = sab.filter(x => PT.yahan(site, x)); let r = l.find(x => x.id === ses.ms), bahar = false;
  if (!r && !l.length && !site.mid) { r = sab.find(x => x.id === ses.ms); bahar = !!r; } // us ke madrase ki ab apni website hai: yahan se sirf apna reh jane wala kaam bhej sakta hai
  if (!r) { if (l.length > 1) return { ...a, uid: a.id, role: '', pick: l }; if (!l.length) return null; r = l[0]; }
  const all = r.mid === 0; if (all && !(ROLES[r.role]?.all && (r.only || r.role !== 'principal'))) return null; // ghalat likhi hui rukniyat se kuch nahin khulta
  const m = all ? null : madrasa(r.mid), i = idara(all ? r.only : m?.idara); if (!all && !m) return null;
  if (ses.ms !== r.id || ses.mid !== r.mid) { ses.ms = r.id; ses.mid = r.mid; db.prepare('UPDATE sessions SET ms=?, mid=? WHERE id=?').run(r.id, r.mid, sha(sid)); }
  return { ...a, uid: a.id, id: r.id, name: r.name, role: r.role, cls: r.cls, all, many: all, only: r.only, count: l.length, home: r.mid, mid: r.mid, mname: m?.name || i?.name || PT.MARKAZ.n[0], idara: i?.id || 0, iname: i?.name || '', slug: r.slug, bahar,
    staff: id => m && db.prepare('SELECT id, name, role, cls FROM rishte WHERE id=? AND mid=?').get(Number(id) || 0, m.id) };
}
function sit(ses, sid, r) { // doosri rukniyat: AI ki adhoori baat bhi saath na jaye
  Object.assign(ses, { ms: r.id, mid: r.mid, pending: '', draft: null, msgs: [], note: '' }); db.prepare('UPDATE sessions SET ms=?, mid=? WHERE id=?').run(r.id, r.mid, sha(sid));
  db.prepare('UPDATE rishte SET seen=? WHERE id=?').run(new Date().toISOString(), r.id); audit(r, 'madrasa-khola');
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
  if (!s) { const r = db.prepare('SELECT uid, exp, mid, ms FROM sessions WHERE id=?').get(sha(sid)); if (r) sessions.set(sid, s = { uid: r.uid, exp: r.exp, mid: r.mid, ms: r.ms }); }
  if (s) s.kab = Date.now(); return s && s.exp > Date.now() ? s : null;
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
    started, rev: K.rev(me.mid), size: K.size(me.mid), backups: snaps.length, lastBackup: snaps.at(-1)?.slice(8, 18) || '', email: gmailOn(), ai: !!env.ANTHROPIC_API_KEY, aiOk: gtech.state().ok };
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
// Gtech ko madaris dikhane wala: har cheez par wohi ijazat (at, sees) jo safhon par hai
const dunya = (me, kahan) => ({ kahan, at: id => at(me, id), staff: mid => staffOf(mid), madaris(text) {
  const live = Object.entries(K.live()), base = `FROM madaris m JOIN kitab k ON k.mid=m.id WHERE m.active=1${me.only ? ' AND m.idara=' + Number(me.only) : ''}`, w = String(text || '').trim().slice(0, 80).split(/\s+/).filter(Boolean);
  const sab = db.prepare(`SELECT COUNT(*) n, ${live.map(([c, e]) => `COALESCE(SUM(${e}),0) ${c}`).join(', ')} ${base}`).get(), rows = db.prepare(`SELECT m.id, m.name, m.area, m.city, ${live.map(([c, e]) => `${e} ${c}`).join(', ')} ${base} ORDER BY m.id LIMIT 2000`).all();
  const hit = w.length ? rows.filter(r => w.every(x => `${r.name} ${r.area} ${r.city}`.toLowerCase().includes(x.toLowerCase()))) : rows, l = hit.length ? hit : require('./zaban').match(rows, w.join(' ')).hit, { n, ...sum } = sab; // hijje alag hon (فیضان / Faizan) to milta julta naam
  return { count: n, sab: sum, mile: l.length, rows: (l.length || !w.length ? l : rows).slice(0, 60), ...(w.length && !l.length ? { note: 'Is naam ka koi madrasa nahin mila, yeh sab hain.' } : {}) };
} });
setInterval(() => { const now = Date.now(); for (const [k, v] of sessions) if (v.exp < now || v.kab < now - 2 * 3600e3) sessions.delete(k); /* database mein rehta hai, sirf memory khali hoti hai */ for (const [k, v] of fails) if (v.seen < now - 3600e3) fails.delete(k); for (const [k, h] of hits) if (now > h.end) hits.delete(k); db.prepare('DELETE FROM sessions WHERE exp < ?').run(now); }, 600e3).unref();
const kick = (uid, keep) => { for (const [k, v] of sessions) if (v.uid === uid && k !== keep) sessions.delete(k); db.prepare('DELETE FROM sessions WHERE uid=? AND id<>?').run(uid, sha(keep || '')); };
const kickAt = ms => { for (const [k, v] of sessions) if (v.ms === ms) sessions.delete(k); db.prepare('DELETE FROM sessions WHERE ms=?').run(ms); }; // sirf is rukniyat par baithe hue login
const refresh = mid => { if (mid) K.summary(mid); }; // amla badla: ginti taaza
// invite link: banda apna password khud banata hai, aur koi use nahin dekhta. Database mein raaz ka sirf nishan. Aik rukniyat ka aik hi link chalta hai, aur aik hi dafa.
// Jis ka account pehle se hai (doosre madrase mein) woh usi link par apna maujooda password deta hai. Link banane wala us account mein kabhi nahin ghus sakta.
function invite(uid, days, ms = 0) {
  const key = crypto.randomBytes(24).toString('hex'); db.prepare('DELETE FROM invites WHERE (uid=? AND ms=?) OR exp<?').run(uid, ms, Date.now());
  db.prepare('INSERT INTO invites(id,uid,exp,ms) VALUES(?,?,?,?)').run(sha(key), uid, Date.now() + days * 864e5, ms); return key;
}
function invited(key) { // {u: account, r: jis rukniyat ka invite hai, ya null}
  const v = /^[a-f0-9]{48}$/.test(key) && db.prepare('SELECT uid, ms FROM invites WHERE id=? AND exp>?').get(sha(key), Date.now()), u = v && byId(v.uid), r = u && v.ms ? amla(v.ms) : null;
  return u && (!v.ms || (r && r.uid === u.id && !r.ok)) ? { u, r } : null;
}
function qubool(u, r) { // rukniyat shuru. Pehle ka pada hua password wala link khatam: us ka banane wala is nayi jagah ka bara nahin
  db.prepare('UPDATE rishte SET ok=1 WHERE id=?').run(r.id); db.prepare('DELETE FROM invites WHERE uid=? AND ms IN (0,?)').run(u.id, r.id); mirror(u.id); audit(r, 'invite-qubool');
}
// Nazim ke do link: Naib Nazim aur Ustad. 7 din. Naib ka link aik bande ke baad khatam, Ustad ka jitne ustad aayein. Banane wala Nazim na rahe ya us ka ohda badle to us ke link bhi band.
function khula(key) { // {id, mid, role, m}
  const k = /^[a-f0-9]{48}$/.test(key) && db.prepare('SELECT * FROM khule WHERE id=? AND exp>?').get(sha(key), Date.now()), m = k && madrasa(k.mid), r = m?.active && amla(k.ms);
  return r && r.ok && r.mid === m.id && manages({ role: r.role, mid: r.mid }, { role: k.role, mid: m.id }) ? { ...k, m } : null;
}
function khulaBanao(me, role) {
  const key = crypto.randomBytes(24).toString('hex'); db.prepare('DELETE FROM khule WHERE exp<? OR (mid=? AND role=? AND id NOT IN (SELECT id FROM khule WHERE mid=? AND role=? ORDER BY exp DESC LIMIT 9))').run(Date.now(), me.mid, role, me.mid, role);
  db.prepare('INSERT INTO khule(id,mid,role,ms,exp) VALUES(?,?,?,?,?)').run(sha(key), me.mid, role, me.id, Date.now() + 7 * 864e5); audit(me, 'link-banaya', 'accounts', ROLES[role].en); return key;
}
function shamil(key, uid, b) { // tx ke andar: link wala banda andar. uid: account pehle se hai aur password theek. Warna naya account (b.sec)
  const k = khula(key); if (!k || (!uid && byLogin(b.login))) return null;
  const old = uid && db.prepare('SELECT id, ok FROM rishte WHERE uid=? AND mid=? AND idara=0').get(uid, k.mid); if (old?.ok) return { uid, ms: old.id, mid: k.mid }; // pehle se yahan hai: ohda wahi rehta hai
  const s = K.load(k.mid), l = s.db.classes || [], cls = k.role !== 'teacher' ? '' : l.find(c => c.toLowerCase() === b.cls.toLowerCase()) || b.cls;
  if (cls && !l.includes(cls)) { s.db.classes = [...l, cls]; commit(s, { name: b.full, role: k.role, mid: k.mid }, [{ action: 'add', t: 'classes', id: cls, after: cls, row: cls }]); } // naye madrase mein ustad apni class saath lata hai
  uid ||= saveAccount({ name: b.full, login: b.login, role: k.role, cls, mid: k.mid }, { ...b.sec, must: false }); if (old) db.prepare('DELETE FROM invites WHERE ms=?').run(old.id);
  const ms = bind(uid, { id: old?.id, name: b.full, role: k.role, cls, mid: k.mid, idara: 0, ok: 1 }); if (k.role === 'naib') db.prepare('DELETE FROM khule WHERE id=?').run(k.id);
  audit({ id: ms, name: b.full, role: k.role, mid: k.mid }, 'link-shamil', 'accounts', b.full, undefined, { login: byId(uid).login, role: k.role, cls }); return { uid, ms, mid: k.mid };
}
// apna password khud badla: purane password wale link aur baqi sab jagah ke login khatam
const ownPass = (me, s, keep) => { db.prepare('UPDATE accounts SET salt=?, hash=?, must=0 WHERE id=?').run(s.salt, s.hash, me.uid); db.prepare('DELETE FROM invites WHERE uid=? AND ms=0').run(me.uid); kick(me.uid, keep); audit(me, 'password'); };
// "admin" ki jagah apna naam, email aur password: purane password se andar aa kar (/mera-email), ya ADMIN_LINK wale link se (key). {uid} ya {error}
async function adminEmail(me, f, ip, key = '') {
  const full = line(f.get('full'), 60), l = (f.get('email') || '').trim(), p = (f.get('password') || '').slice(0, 200), x = byLogin(l), again = error => ({ error, full, l });
  if (full.length < 2) return again('Apna naam likhein.'); if (!P.EMAIL.test(l) || l.length > 120) return again('Sahi email likhein.'); if (!key && p !== f.get('again')) return again('Dono password aik jaise nahin.');
  if (many('login:' + ip, 40)) return again('Bohat ghalat koshishein hui hain. 15 minute baad try karein.');
  const wahi = !!x && await P.check(x, p), weak = wahi ? '' : P.weak(p, { role: 'director', words: [full, l] }) || (await P.check(me, p) ? 'Purana password nahin, naya password banayein.' : ''); // email ka account pehle se ho to us ka apna password
  if (x && !wahi && bara(x.id) !== 'director') { over('login:' + ip, 40, 9e5); return again('Is email ka account pehle se hai. Us ka wahi password likhein, ya doosra email.'); }
  if (weak) return again(weak); const sec = wahi ? null : await P.mark(p);
  if (key && invited(key)?.u.id !== me.uid) return again('Yeh link ab kaam nahin karta.');
  const uid = tx(() => {
    const to = x?.id || me.uid; if (sec) db.prepare('UPDATE accounts SET salt=?, hash=?, must=0 WHERE id=?').run(sec.salt, sec.hash, to);
    if (!x) db.prepare('UPDATE accounts SET login=? WHERE id=?').run(l, to);
    else { // us email ke account mein Admin ki jagah bhi shamil; khali "admin" account hat gaya
      for (const r of db.prepare('SELECT id, mid, idara FROM rishte WHERE uid=?').all(me.uid)) db.prepare(db.prepare('SELECT 1 FROM rishte WHERE uid=? AND mid=? AND idara=?').get(to, r.mid, r.idara) ? 'DELETE FROM rishte WHERE id=?2 AND ?1>0' : 'UPDATE rishte SET uid=?1, ok=1 WHERE id=?2').run(to, r.id);
      for (const t of ['devices', 'invites', 'sessions']) db.prepare(`DELETE FROM ${t} WHERE uid=?`).run(me.uid); db.prepare('DELETE FROM accounts WHERE id=?').run(me.uid);
    }
    db.prepare("UPDATE rishte SET name=? WHERE uid=? AND role='director'").run(full, to); db.prepare('DELETE FROM invites WHERE uid=? AND ms=0').run(to); mirror(to);
    audit({ ...me, name: full }, 'login-badla', 'accounts', full, { login: me.login }, { login: l }); return to;
  });
  kick(me.uid); if (sec) kick(uid); return { uid };
}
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
const html = body => `<!doctype html><html lang="ur-Latn"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Madarsa</title>
<style>:root{--bg:#fdf8ec;--card:#fff;--fg:#0b1f4b;--fg2:#46536f;--line:#dfe3ee;--acc:#14409a;--btn:#0b1f4b;--btx:#fff;color-scheme:light dark}@media(prefers-color-scheme:dark){:root{--bg:#0a1226;--card:#121d38;--fg:#f2f4f7;--fg2:#b3bdd2;--line:#26355c;--acc:#9cc0ff;--btn:#f0b848;--btx:#0b1f4b}}*{box-sizing:border-box}
@font-face{font-family:"Inter Tight";font-weight:100 900;font-display:swap;src:url(${NDIR}inter.woff2) format("woff2")}
body{font:15px/1.55 "Inter Tight","Segoe UI",system-ui,sans-serif;background:var(--bg);color:var(--fg);max-width:900px;margin:0 auto;padding:28px 16px 60px}h2{font-size:22px;margin:0 0 14px}h3{font-size:16px;margin:0 0 10px}section{background:var(--card);border:1px solid var(--line);border-radius:18px;padding:18px 20px;margin:0 0 16px;overflow-wrap:anywhere}
form{display:grid;grid-template-columns:minmax(0,1fr);gap:10px;margin:0 0 14px;max-width:460px}form:last-child{margin:0}input,select,button{font:inherit;width:100%;min-width:0;min-height:44px;padding:10px 12px;border-radius:12px;border:1px solid var(--line);background:var(--bg);color:var(--fg)}button{background:var(--btn);border-color:var(--btn);color:var(--btx);font-weight:650;cursor:pointer}:focus-visible{outline:3px solid #f0b848;outline-offset:2px}a{color:var(--acc)}p{color:var(--fg2);margin:0 0 12px}
table{width:100%;border-collapse:collapse;font-size:13.5px;word-break:break-word}td{padding:10px 8px;border-top:1px solid var(--line);vertical-align:top}small{color:var(--fg2)}</style>${body}`;
const field = (n, ph, type = 'text', extra = 'required') => `<input name="${n}" type="${type}" placeholder="${ph}" ${extra}>`;
const loginPage0 = require('./login');
function usersPage(me) {
  const passForm = `<section><h3>Apna password badlein</h3><form method="post" action="/password">${field('old', 'Purana password', 'password')}${field('password', 'Naya password', 'password', 'required minlength="8"')}<button>Badlein</button></form></section>`, back = '<p><a href="/">← App par wapas</a></p>';
  if (rank(me.role) < 70 || !me.mid) return html(back + passForm); const mad = `<input type="hidden" name="m" value="${me.mid}">`;
  return html(`${back}<h2>${esc(me.mname)}</h2><section><h3>Backup aur restore</h3><p><a href="/backup.json?m=${me.mid}">Backup download karein</a> &nbsp; <a href="/audit">Audit log</a></p>
  <form method="post" action="/restore">${mad}<select name="file">${fs.readdirSync(BK).sort().reverse().map(f => `<option>${esc(f)}</option>`).join('')}</select>${field('sure', 'Tasdeeq ke liye HAAN likhein')}<button>Is backup se restore karein</button></form>
  <form id="up"><input type="file" name="f" accept=".json" required>${field('sure', 'Tasdeeq ke liye HAAN likhein')}<button>File se restore karein</button></form></section>
  <section><h3>Sab ka logout</h3><form method="post" action="/signout-all"><button>Sab phones aur computers se logout (is ke siwa)</button></form></section>
  <script>document.getElementById('up').onsubmit=async e=>{e.preventDefault();const f=e.target;const r=await fetch('/api/restore',{method:'POST',headers:{'x-app':'1'},body:JSON.stringify({m:${me.mid},data:await f.f.files[0].text(),sure:f.sure.value})});alert(r.ok?'Restore ho gaya':(await r.json()).error)}</script>${passForm}`);
}

// chhoti script files memory mein: naam ke saath nishan (?v=) lagta hai, is liye browser badalne tak dobara nahin mangta
const APP = ['boot.js', 'sync.js', 'gtech.js', 'portal.js', 'safhe.js', 'plus.js', 'naya.js', 'suhulat.js'], FILES = new Map([...APP, 'sw.js'].map(f => { // APP: isi tarteeb se chalti hain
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
// naya design: public/naya ki files (home page, login aur 3D madrasa). Login se pehle bhi khulti hain: in mein sirf design hai, koi data nahin.
// pata /naya/<nishan>/file hai: koi file badle to nishan badal jata hai, is liye browser hamesha rakh sakta hai
const NTYPE = { js: 'text/javascript', css: 'text/css', jpg: 'image/jpeg', webp: 'image/webp', png: 'image/png', woff2: 'font/woff2' };
const NAYA = new Map(fs.readdirSync(path.join(__dirname, 'public', 'naya')).filter(f => NTYPE[f.split('.').pop()]).sort().map(f => { const raw = fs.readFileSync(path.join(__dirname, 'public', 'naya', f)), type = NTYPE[f.split('.').pop()]; return [f, { raw, type, gz: /^text/.test(type) ? zlib.gzipSync(raw) : null }]; }));
const NTAG = crypto.createHash('sha256').update(Buffer.concat([...NAYA].flatMap(([f, x]) => [Buffer.from(f), x.raw]))).digest('hex').slice(0, 12), NDIR = `/naya/${NTAG}/`;
function sendNaya(req, res, url) {
  const [, tag, name] = /^\/naya\/([a-f0-9]{12})\/([\w-]+\.\w+)$/.exec(url) || [], f = NAYA.get(name); if (!f) return send(res, 404, { error: 'nahin mila' });
  const now = tag === NTAG, h = { ETag: `"${NTAG}"`, Vary: 'Accept-Encoding', 'Cache-Control': now ? 'public, max-age=31536000, immutable' : 'no-cache' };
  if (now && (req.headers['if-none-match'] || '').includes(NTAG)) return send(res, 304, '', f.type, h);
  const zip = f.gz && /\bgzip\b/.test(req.headers['accept-encoding'] || ''); send(res, 200, zip ? f.gz : f.raw, f.type, zip ? { ...h, 'Content-Encoding': 'gzip' } : h);
}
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
// app ka page: index.html mein jahan nishan hain wahan ohday (access.js se), boot.js (sab se pehle) aur baqi files jurti hain
let page;
function appPage() {
  if (!page) {
    let h = fs.readFileSync(path.join(__dirname, 'public', 'index.html'), 'utf8'); for (const x of ['<!--BOOT-->', '<!--NAYA-->', '<!--APP-->']) if (h.split(x).length !== 2) throw new Error('index.html badal gayi hai: ' + x);
    const roles = `<script>const ROLE=${JSON.stringify(Object.fromEntries(Object.entries(ROLES).map(([k, r]) => [k, r.en])))},PERM=${JSON.stringify(PERM)},NDIR=${JSON.stringify(NDIR)}</script>`, css = fs.readFileSync(path.join(__dirname, 'public', 'naya.css'), 'utf8').replace(/NDIR\//g, () => NDIR);
    h = h.replace(/\/m\/[\w-]+\.\w+/g, x => { const f = MEDIA.get(x); if (!f) throw new Error('file nahin mili: ' + x); return x + '?v=' + f.tag; }).replace('<!--BOOT-->', () => roles + script('/' + APP[0])).replace('<!--NAYA-->', () => `<style id="naya">${css}</style>`).replace('<!--APP-->', () => APP.slice(1).map(f => script('/' + f)).join(''));
    page = { raw: Buffer.from(h), gz: zlib.gzipSync(h), br: zlib.brotliCompressSync(h, { params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 9 } }),
      tag: '"' + crypto.createHash('sha256').update(h).digest('hex').slice(0, 20) + '"' };
  }
  return page;
}

appPage(); // pehli request tez ho

// ---------- login ----------
const cookie = (req, n) => new RegExp(`(?:^|; )${n}=([a-f0-9]+)`).exec(req.headers.cookie || '')?.[1];
const browser = req => { const u = String(req.headers['user-agent'] || ''), os = /android/i.test(u) ? 'Android' : /iphone|ipad/i.test(u) ? 'iPhone' : /windows/i.test(u) ? 'Windows' : /mac os/i.test(u) ? 'Mac' : /linux/i.test(u) ? 'Linux' : 'Device', b = /edg/i.test(u) ? 'Edge' : /firefox/i.test(u) ? 'Firefox' : /samsung/i.test(u) ? 'Samsung' : /chrome/i.test(u) ? 'Chrome' : /safari/i.test(u) ? 'Safari' : 'Browser'; return os + ' ' + b; };
const steps = new Map(); // adhoora qadam: mobile wale code ka intezar, ya naye account ka naam aur madrasa
const DIN = 30; // alag se login ka safha nahin, is liye apne device par itne din andar hi rehta hai (Logout dabane tak)
function enter(req, u, ms) { // darwaza khula: naya session, aur is device ki pehchan. Aik se zyada rukniyat ho to banda khud chunta hai.
  const now = Date.now(), id = crypto.randomBytes(24).toString('hex'), exp = now + DIN * 864e5, ua = browser(req), safe = req.headers['x-forwarded-proto'] === 'https' ? '; Secure' : '', at = new Date().toISOString();
  const l = spots(u.id).filter(x => PT.yahan(req.site, x)), r = l.find(x => x.id === ms) || (l.length === 1 ? l[0] : null), dev = cookie(req, 'dev') || crypto.randomBytes(24).toString('hex'), old = db.prepare('SELECT 1 FROM devices WHERE id=? AND uid=?').get(sha(dev), u.id);
  sessions.set(id, { uid: u.id, exp, kab: now, mid: r?.mid || 0, ms: r?.id || 0 }); db.prepare('INSERT INTO sessions(id,uid,exp,mid,at,ua,ms) VALUES(?,?,?,?,?,?,?)').run(sha(id), u.id, exp, r?.mid || 0, now, ua, r?.id || 0);
  db.prepare('INSERT INTO devices VALUES(?,?,?,?) ON CONFLICT(id,uid) DO UPDATE SET at=excluded.at').run(sha(dev), u.id, now, ua); db.prepare('UPDATE accounts SET seen=? WHERE id=?').run(at, u.id); if (r) db.prepare('UPDATE rishte SET seen=? WHERE id=?').run(at, r.id);
  audit(r || { name: u.name }, old ? 'login' : 'login-naya-device', '', ua);
  return [`sid=${id}; HttpOnly; SameSite=Strict; Path=/; Max-Age=${DIN * 86400}${safe}`, `dev=${dev}; HttpOnly; SameSite=Strict; Path=/; Max-Age=34560000${safe}`];
}
setInterval(() => { for (const [k, v] of steps) if (v.exp < Date.now()) steps.delete(k); }, 60e3).unref();
// naya ya badla hua user: ijazat aur durusti ki poori jaanch, phir password ka nishan. Likhna putUser mein (tx ke andar). soon: 'madrasa' ya 'idara' abhi ban raha hai.
const no = m => Object.assign(new Error(m), { mine: true });
async function newUser(me, b, soon = '') {
  const old = b.edit ? amla(b.id) : null, r = Object.hasOwn(ROLES, String(b.role)) ? ROLES[b.role] : null;
  if (!r) throw no('Ohda chunein.');
  if (soon === 'madrasa' && r.all) throw no('Naye madrase ke saath sirf usi madrase ka login banta hai, jaise Nazim.');
  if (b.edit && !old) throw no('Yeh user nahin mila.');
  if (old?.id === me.id) throw no('Apna ohda khud nahin badal sakte.');
  const mid = r.all ? 0 : soon ? -1 : me.all ? Math.max(0, Number(b.mid) | 0) : me.mid, m = mid > 0 ? madrasa(mid) : null;
  const own = b.role !== 'principal' ? 0 : soon ? -1 : me.only || idara(b.idara)?.id || (old?.role === 'principal' ? old.idara : madrasa(b.mid)?.idara || me.idara); // Mohtamim kis idare ka
  if (b.role === 'principal' && !own) throw no('Idara chunein.');
  if (!manages(me, { role: b.role, mid, idara: m ? m.idara : own }) || (old && !manages(me, old))) throw no('Is ohday ka user banane ya badalne ki ijazat aap ko nahin.');
  if (!soon && (mid ? !m?.active : !r.all)) throw no('Madrasa chunein.');
  if (r.side && old?.role !== b.role && PT.slug(mid)) throw no('Is madrase ki apni website hai: us par sirf Nazim, Naib Nazim aur Ustad ke account bante hain.');
  const login = String(b.login || old?.login || b.name || '').trim(), name = line(b.name, 60) || old?.name || line(login.split('@')[0], 60);
  if (!name || !P.goodLogin(login)) throw no('Naam aur sahi email (ya username) likhein.');
  const moved = !!old && (old.role !== b.role || old.mid !== mid || (own && old.idara !== own)), change = !!old && login.toLowerCase() !== old.login.toLowerCase(), reset2 = !!old && b.two === false;
  if ((change || reset2 || (old && b.password)) && !sole(me, old.uid)) throw no('Is ka login, password aur 2-step sirf Admin ya yeh banda khud badal sakta hai.');
  if (old && !old.ok && (change || reset2 || b.password)) throw no('Yeh abhi shamil nahin hue. Email ghalat ho to yahan se hata kar dobara dawat dein.');
  const a = { id: old?.id, name, role: b.role, cls: '', mid, idara: own };
  // yeh login pehle se kisi ka ho: email par invite jata hai (banda apne maujooda password se qubool karta hai), username aur seedhe password par nahin
  const find = () => {
    const x = byLogin(login), uid = old?.uid || x?.id, here = uid && db.prepare('SELECT id FROM rishte WHERE uid=? AND mid=? AND idara=?').get(uid, a.mid, a.idara);
    if (here && here.id !== old?.id) throw no(`"${login}" pehle se yahan shamil hai.`);
    if (x && (old ? x.id !== old.uid : b.password || !login.includes('@'))) throw no(`"${login}" se account pehle se hai. Doosra email ya username likhein.`);
    return x;
  }; find();
  const cls = a.cls = b.role === 'teacher' ? line(b.cls, 100) : '';
  if (b.role === 'teacher' && (soon || !(K.load(mid).db.classes || []).includes(cls))) throw no('Qari / Ustad ke liye class chunein (pehle Classes mein class banayein).');
  let sec = null;
  if (b.password) { const w = P.weak(b.password, { role: b.role, words: [name, login] }); if (w) throw no(w); sec = { ...await P.mark(b.password), must: true }; }
  else if (!old) sec = { ...await P.mark(crypto.randomBytes(24).toString('hex')), must: true }; // koi password nahin jaanta: darwaza sirf invite link se khulta hai
  return { a, login, old, sec, find, moved, change, reset2, link: !old && !b.password };
}
function putUser(me, h) {
  const x = h.find(), a = h.a; let uid = h.old?.uid || x?.id;
  if (!uid) uid = saveAccount({ name: a.name, login: h.login, role: a.role, cls: a.cls, mid: a.mid }, h.sec);
  else if (h.old) {
    if (h.change) db.prepare('UPDATE accounts SET login=? WHERE id=?').run(h.login, uid); if (h.sec) db.prepare('UPDATE accounts SET salt=?, hash=?, must=1 WHERE id=?').run(h.sec.salt, h.sec.hash, uid); if (h.reset2) db.prepare("UPDATE accounts SET totp='' WHERE id=?").run(uid);
    if (h.sec || h.change || h.moved) db.prepare('DELETE FROM invites WHERE uid=? AND ms IN (0,?)').run(uid, h.old.id);
  }
  bind(uid, Object.assign(a, { ok: h.old ? h.old.ok || !!h.sec : !h.link }));
  const show = x => x && { login: x.login, role: x.role, cls: x.cls, mid: x.mid };
  audit({ ...me, mid: a.mid }, h.old ? 'user-edit' : 'user-add', 'accounts', a.name, show(h.old), { ...show({ ...a, login: h.login }), password: h.link ? 'invite link' : h.sec ? 'naya' : undefined });
  return h.link ? invite(uid, 7, a.id) : undefined;
}
// ---------- do website: markaz aur madrase ki apni (pata.js) ----------
const pata = (req, mid) => PT.url(req, PT.slug(mid) || (mid > 0 && req.site.start ? PT.START : '')); // us madrase ke log kahan aate hain
// Admin ke dashboard par: jo madaris Nazim ne khud khole, aur un ke char qadam (madrasa, Naib Nazim, Ustad, bachay). "Dekh liya" dabane tak naye.
const dekha = me => db.prepare('SELECT v FROM nishan WHERE k=?').get('dekha-' + me.id)?.v || '', sabDekhta = me => { const i = me.many && khudIdara(); return i > 0 && (!me.only || me.only === i); };
const nayeKitne = me => sabDekhta(me) ? db.prepare('SELECT COUNT(*) n FROM madaris WHERE active=1 AND idara=? AND at>?').get(khudIdara(), dekha(me)).n : 0;
const qadam = me => sabDekhta(me) ? Object.values(db.prepare("SELECT (SELECT COUNT(*) FROM madaris WHERE idara=?1) m, (SELECT COUNT(*) FROM amla WHERE idara=?1 AND ok=1) l, (SELECT COUNT(*) FROM kitab k JOIN madaris m ON m.id=k.mid WHERE m.idara=?1 AND k.students>0) b").get(khudIdara())).join('.') : undefined; // badle to khuli hui dashboard ka card taaza
const nayeList = me => { if (!sabDekhta(me)) return []; const d = dekha(me), log = db.prepare("SELECT name, role FROM rishte WHERE mid=? AND ok=1 AND role IN ('sarbarah','nazim','naib','teacher') ORDER BY id");
  return db.prepare('SELECT m.id, m.name, m.area, m.at, k.students bache FROM madaris m JOIN kitab k ON k.mid=m.id WHERE m.active=1 AND m.idara=? ORDER BY m.id DESC LIMIT 60').all(khudIdara()).map(m => { const l = log.all(m.id), n = (...r) => l.filter(x => r.includes(x.role)).map(x => x.name); return { ...m, naya: m.at > d, nazim: n('sarbarah', 'nazim'), naib: n('naib'), ustad: n('teacher') }; }).filter(m => m.naya || (!(m.naib.length && m.ustad.length && m.bache) && m.at > new Date(Date.now() - 60 * 864e5).toISOString())).slice(0, 20); };
// Nazim ke dashboard par: link se kaun shamil ho chuka
const logKaun = me => { if (me.many || !manages(me, { role: 'naib', mid: me.mid })) return undefined; const l = db.prepare("SELECT name, role FROM rishte WHERE mid=? AND ok=1 AND role IN ('naib','teacher') ORDER BY id LIMIT 500").all(me.mid), n = r => l.filter(x => x.role === r).map(x => x.name); return { naib: n('naib'), teacher: n('teacher'), link: db.prepare('SELECT COUNT(*) n FROM khule WHERE mid=? AND exp>?').get(me.mid, Date.now()).n }; };
// app ke andar naam aur logo: markaz walon ka markaz, baqi sab ka apna madrasa
const nishani = me => { const M = PT.MARKAZ; if (me.all) return me.only && me.iname && me.iname !== M.n[0] ? { ...M, n: [me.iname, me.iname] } : M; if (me.slug || me.mid === 1 || khud(me)) return PT.ghar(madrasa(me.mid)); return me.iname && me.iname !== M.n[0] ? { ...M, n: [me.iname, me.iname] } : M; };
// jo jagah is website par nahin khulti us ka naam aur pata
const kahin = (req, l) => l.filter(r => !PT.yahan(req.site, r)).map(r => ({ place: r.mid ? r.mname : PT.MARKAZ.n[0], role: r.role, url: PT.url(req, r.slug) }));
// Admin ya Mohtamim apne madrase ki website par: Nazim ki ijazat waise bhi yahi dete hain, is liye apne liye seedha khol sakte hain
const bare = (uid, m) => m?.active ? spots(uid).find(r => !r.mid && manages({ role: r.role, all: true, only: r.only, mid: 0 }, { role: 'nazim', mid: m.id, idara: m.idara })) : null;
const PEHLE_SE = 'Is naam aur ilaqe ka madrasa pehle se hai. Ilaqa likhein ya naam thora alag rakhein. Us madrase mein kaam karte hain to us ke Nazim se link mangwayein.';
const mehman = (req, a, { sab, apna = false, kaam = '', error = '', b }) => { // andar ka banda, lekin is website par us ki jagah nahin: sahi pata, ya (start par) apna naya madrasa
  const s = req.site; return loginPage0({ dir: NDIR, ghar: PT.ghar(s.m), mehman: true, apna, khol: !!s.mid && !!bare(a.id, s.m), jagah: kahin(req, sab), kaam, error, b: b || { full: a.name }, login: a.login });
};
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
    if (url.startsWith('/naya/') && (req.method === 'GET' || req.method === 'HEAD')) return sendNaya(req, res, url);
    const site = req.site = PT.kahan(req); if (site.ghalat) return send(res, 302, '', 'text/plain', { Location: PT.url(req) + '/' }); // is pate ka koi madrasa nahin: asal website
    const loginPage = o => loginPage0({ dir: NDIR, ghar: PT.ghar(site.m), ...o });
    const sid = cookie(req, 'sid');
    const ses = session(sid);
    const acct = ses ? byId(ses.uid) : null, me = acct ? seat(acct, ses, sid, site) : null;
    const local = !env.RENDER && ['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(req.socket.remoteAddress);
    const origin = req.headers.origin;
    if (req.method === 'POST' && origin && origin !== 'null' && new URL(origin).host !== req.headers.host) return send(res, 403, { error: 'origin' });
    if (req.method === 'POST' && ['cross-site', 'same-site'].includes(req.headers['sec-fetch-site'])) return send(res, 403, { error: 'origin' });
    const ip = env.RENDER ? String(req.headers['cf-connecting-ip'] || req.headers['x-forwarded-for'] || '').split(',').pop().trim() : req.socket.remoteAddress;
    const form = async () => new URLSearchParams(await read(req, 6000));
    const page = (body, code = 200) => send(res, code, body, 'text/html');
    const go = (to, extra = {}) => send(res, 303, '', 'text/plain', { Location: to, ...extra });
    const text = (code, t) => send(res, code, t, 'text/plain');
    if (url === '/qari' || url === '/nazim') return go('/', { 'Set-Cookie': url === '/qari' ? 'only=qari; Max-Age=31536000; SameSite=Lax; Path=/' : 'only=; Max-Age=0; Path=/' });
    if ((url === '/login' || url === '/login/code' || url === '/login/naya') && req.method === 'POST') { // start par email naya ho to account banta hai, pehle se ho to khulta hai. www aur madrase ki website private hain: wahan sirf bana hua account khulta hai
      const f = await form(), khul = !!(site.start || site.ek || (!site.mid && f.get('start') === '1')), to = khul && !site.start && !site.ek ? '/start' : '/', deny = (code, error, more) => page(loginPage({ khul, setup: !count() && !env.RENDER, error, ...more }), code);
      // asli browser hamesha zaban aur apna naam bhejta hai; password andaze lagane wale program aksar nahin
      if (!req.headers['accept-language'] || !req.headers['user-agent'] || /curl|wget|python|scrapy|sqlmap|nikto|hydra|httpclient|okhttp/i.test(req.headers['user-agent'])) return deny(403, 'Browser se kholein.');
      if (many('login:' + ip, 40)) return deny(429, 'Is internet se bohat zyada ghalat koshishein hui hain. 15 minute baad try karein.');
      if (site.m && !site.m.active) return deny(403, 'Yeh madrasa abhi band hai. Admin se rabta karein.');
      if (url === '/login/code') { // doosra qadam: mobile ka code
        const s = steps.get(f.get('token') || ''), u = s && s.exp > Date.now() && byId(s.uid);
        if (!u?.totp) return deny(401, 'Waqt guzar gaya. Email aur password dobara likhein.');
        if (!P.rightCode(u, u.totp, f.get('code'))) { over('login:' + ip, 40, 9e5); over('acc:' + u.login.toLowerCase(), 15, 9e5); audit(u, 'login-code-ghalat'); if (++s.n >= 5) { steps.delete(f.get('token')); return deny(401, 'Code 5 dafa ghalat. Email aur password dobara likhein.'); } return deny(401, 'Code ghalat hai.', { code: f.get('token') }); }
        steps.delete(f.get('token'));
        if (s.aam) { const x = tx(() => shamil(s.aam.key, u.id, s.aam)); if (!x) return deny(401, 'Yeh link ab kaam nahin karta.'); refresh(x.mid); return go('/', { 'Set-Cookie': enter(req, u, x.ms) }); }
        if (s.key) { const v = invited(s.key); if (!v?.r || v.u.id !== u.id) return deny(401, 'Yeh link ab kaam nahin karta.'); tx(() => qubool(u, v.r)); refresh(v.r.mid); return go('/', { 'Set-Cookie': enter(req, u, v.r.id) }); }
        return go(s.to || '/', { 'Set-Cookie': enter(req, u) });
      }
      if (url === '/login/naya') { // naya account, doosra qadam: naam aur madrasa
        const token = f.get('token') || '', s = steps.get(token); if (site.mid || !s?.sec || s.exp < Date.now()) return deny(401, 'Waqt guzar gaya. Email aur password dobara likhein.');
        const b = { full: line(f.get('full'), 60), madrasa: line(f.get('madrasa')), area: line(f.get('area')) }, again = (error, code = 400) => page(loginPage({ naya: token, login: s.login, b, error }), code);
        if (b.full.length < 2) return again('Apna naam likhein.'); if (b.madrasa.length < 3) return again('Madrase ka naam likhein.');
        if (bhara() || over('naya:' + ip, Number(env.NAYA_IP) || 5, 36e5) || over('naya-din', Number(env.NAYA_DIN) || 200, 864e5)) return again('Abhi bohat zyada naye account ban rahe hain. Thori der baad dobara koshish karein.', 429);
        if (byLogin(s.login)) { steps.delete(token); return deny(409, 'Is email ka account ban chuka hai. Us ka password likhein.', { login: s.login }); }
        let x; try { x = tx(() => naya(s, b)); } catch (e) { if (/list mein hai/.test(e.message)) return again(PEHLE_SE); throw e; }
        steps.delete(token); refresh(x.mid); return go('/', { 'Set-Cookie': enter(req, byId(x.uid)) });
      }
      const name = (f.get('name') || '').trim().slice(0, 120), pass = (f.get('password') || '').slice(0, 200), low = name.toLowerCase();
      const tag = low + '|' + ip, bad = fails.get(tag) || { n: 0, until: 0 };
      if (Date.now() < bad.until) return deny(429, '3 dafa ghalat password. Thori der baad try karein.', { hold: Math.ceil((bad.until - Date.now()) / 1000) });
      if (!count()) {
        const w = local ? P.weak(pass, { role: 'director' }) : 'Yeh server abhi khali hai. Is ka pehla Admin APP_PASSWORD se banta hai (README).'; if (w) return deny(403, w);
        boss(await P.mark(pass), P.EMAIL.test(name) ? name : 'admin');
      }
      const u = byLogin(name), dev = cookie(req, 'dev'), known = u && dev && db.prepare('SELECT 1 FROM devices WHERE id=? AND uid=?').get(sha(dev), u.id);
      // alag alag internet se aik hi account par andaze: account 15 minute band. Jis device se pehle sahi login hua hai woh phir bhi khulta hai.
      if (!known && many('acc:' + low, 15)) return deny(429, 'Is account par bohat ghalat koshishein hui hain. 15 minute baad try karein.');
      if (!u && khul && name.includes('@')) { // naya email: password mazboot ho to naam aur madrasa poochna hai. Account abhi nahin bana.
        const w = !P.EMAIL.test(name) ? 'Sahi email likhein.' : P.weak(pass, { role: 'sarbarah', words: [name] }); if (w) return deny(400, w, { login: name });
        if (over('qadam:' + ip, 30, 9e5)) return deny(429, 'Is internet se bohat zyada koshishein hui hain. 15 minute baad try karein.');
        const token = crypto.randomBytes(24).toString('hex'); steps.set(token, { login: name, sec: await P.mark(pass), exp: Date.now() + 20 * 60e3 }); return page(loginPage({ naya: token, login: name }));
      }
      if (!await P.check(u, pass)) { over('login:' + ip, 40, 9e5); over('acc:' + low, 15, 9e5); if (++bad.n >= 3) { bad.until = Date.now() + 30000; bad.n = 0; } bad.seen = Date.now(); fails.set(tag, bad); audit({ name: name.slice(0, 60), mid: u?.mid }, 'login-fail'); return deny(401, !khul ? 'Email ya password ghalat hai.' : u && name.includes('@') ? 'Is email ka account pehle se hai, lekin password ghalat hai. Apna wahi password likhein.' : 'Ghalat email ya password.', { login: name, ...(bad.until > Date.now() ? { hold: 30 } : {}) }); }
      if (!spots(u.id).length) return deny(403, db.prepare('SELECT 1 FROM rishte WHERE uid=? AND ok=1').get(u.id) ? 'Aap ka madrasa band kar diya gaya hai. Admin se rabta karein.' : 'Aap abhi kisi madrase mein shamil nahin. Apna invite link kholein.');
      fails.delete(tag);
      if (u.totp) { const token = crypto.randomBytes(24).toString('hex'); steps.set(token, { uid: u.id, exp: Date.now() + 5 * 60e3, n: 0, to }); return page(loginPage({ code: token })); }
      return go(to, { 'Set-Cookie': enter(req, u) });
    }
    if (url === '/join' && req.method === 'GET') return page(loginPage({ join: true })); // raaz # ke baad hai: na server tak aata hai, na WhatsApp ke preview ko milta hai
    if (url === '/join' && req.method === 'POST') { // invite link: apna password banao aur andar aa jao
      const f = await form(), key = f.get('token') || '', hadd = many('join:' + ip, 30), v = hadd ? null : invited(key), k = hadd || v ? null : khula(key), p = f.get('password'), gone = () => page(loginPage({ error: 'Yeh link ab kaam nahin karta: istemal ho chuka hai ya waqt guzar gaya. Apne Nazim ya Admin se naya link mangwayein.' }), 401);
      if (k) { // Nazim ka aam link: naam, email aur password likh kar seedha andar
        if (!PT.yahan(site, { mid: k.mid, slug: PT.slug(k.mid) })) return page(loginPage({ join: true, kahan: `${pata(req, k.mid)}/join#${key}` }));
        const classes = K.load(k.mid).db.classes || [], b = { full: line(f.get('full'), 60), cls: line(f.get('cls'), 100), login: (f.get('email') || '').trim().slice(0, 120) }, low = b.login.toLowerCase();
        const again = (error, code = 400) => page(loginPage({ aam: { place: k.m.name, role: k.role, classes }, join: key, login: b.login, b, error }), code); if (p === null) return again('', 200);
        if (b.full.length < 2) return again('Apna naam likhein.'); if (k.role === 'teacher' && !b.cls) return again('Apni class likhein.'); if (!P.EMAIL.test(b.login)) return again('Sahi email likhein.');
        if (k.role === 'teacher' && classes.length >= 60 && !classes.some(c => c.toLowerCase() === b.cls.toLowerCase())) return again('Is madrase mein bohat si classes hain. Un mein se apni class chunein.');
        const u = byLogin(b.login);
        if (u) { // is email ka account pehle se: sirf us ke apne password se
          if (many('login:' + ip, 40) || many('acc:' + low, 15)) return again('Bohat ghalat koshishein hui hain. 15 minute baad try karein.', 429);
          if (u.must) return again('Is email par dawat ka link pehle bheja ja chuka hai. Pehle wahi link kholein, ya doosra email likhein.', 409);
          if (!await P.check(u, p.slice(0, 200))) { over('login:' + ip, 40, 9e5); over('acc:' + low, 15, 9e5); audit({ name: b.full, mid: 0 }, 'login-fail'); return again('Is email ka account pehle se hai, lekin password ghalat hai. Apna wahi password likhein.', 401); }
          if (u.totp) { const token = crypto.randomBytes(24).toString('hex'); steps.set(token, { uid: u.id, exp: Date.now() + 5 * 60e3, n: 0, aam: { ...b, key } }); return page(loginPage({ code: token })); }
        } else {
          const w = P.weak(p, { role: k.role, words: [b.full, b.login] }); if (w) return again(w);
          if (bhara() || over('aam:' + ip, Number(env.NAYA_IP) || 30, 36e5) || over('aam-din:' + k.mid, 100, 864e5)) return again('Abhi bohat zyada naye account ban rahe hain. Thori der baad dobara koshish karein.', 429);
          b.sec = await P.mark(p);
        }
        const x = tx(() => shamil(key, u?.id, b)); if (!x) return gone(); refresh(x.mid); endSession(sid); return go('/', { 'Set-Cookie': enter(req, byId(x.uid), x.ms) });
      }
      if (!v) { over('join:' + ip, 30, 9e5); return gone(); }
      const { u, r } = v; if (r && !PT.yahan(site, { mid: r.mid, slug: PT.slug(r.mid) })) return page(loginPage({ join: true, kahan: `${pata(req, r.mid)}/join#${key}` }));
      const low = u.login.toLowerCase(), step2 = k => { const token = crypto.randomBytes(24).toString('hex'); steps.set(token, { uid: u.id, exp: Date.now() + 5 * 60e3, n: 0, key: k }); return page(loginPage({ code: token })); };
      if (r ? !(r.mid ? madrasa(r.mid)?.active : !r.idara || db.prepare('SELECT 1 FROM madaris WHERE idara=? AND active=1').get(r.idara)) : !spots(u.id).length) return page(loginPage({ error: 'Aap ka madrasa band kar diya gaya hai. Admin se rabta karein.' }), 403);
      // naya password sirf tab: password wala link ho, ya account bilkul naya ho aur abhi kahin shamil na hua ho. Warna maujooda password lazmi.
      const naya = !r || (!!u.must && !db.prepare('SELECT 1 FROM rishte WHERE uid=? AND ok=1').get(u.id)), again = (error, code = 400) => page(loginPage({ ...(naya ? { fresh: r?.name || u.name } : { accept: { place: r.mid ? jagah(r) : idara(r.idara)?.name || PT.MARKAZ.n[0], role: ROLES[r.role].en } }), login: u.login, join: key, error }), code);
      if (!r && low === 'admin' && bara(u.id) === 'director') { // pehla Admin: isi safhe par apna email aur password, purane password ki zarurat nahin
        if (site.mid) return page(loginPage({ join: true, kahan: `${PT.url(req)}/join#${key}` })); if (p === null) return page(loginPage({ mail: true, join: key }));
        const x = await adminEmail({ uid: u.id, login: u.login, hash: u.hash, salt: u.salt, name: u.name, role: 'director', mid: 0 }, f, ip, key); if (x.error) return page(loginPage({ mail: true, join: key, login: x.l, b: { full: x.full }, error: x.error }), 400);
        endSession(sid); const n = byId(x.uid); if (!n.totp) return go('/', { 'Set-Cookie': enter(req, n) }); const token = crypto.randomBytes(24).toString('hex'); steps.set(token, { uid: n.id, exp: Date.now() + 5 * 60e3, n: 0 }); return page(loginPage({ code: token }));
      }
      if (p === null) return again('', 200);
      if (naya) {
        const w = p !== f.get('again') ? 'Dono password aik jaise nahin.' : P.weak(p, { role: bara(u.id), words: [r?.name || u.name, u.login] }); if (w) return again(w);
        const s = await P.mark(p), now = invited(key); if (!now || now.u.hash !== u.hash) return gone(); // aik saath do dafa dabaya
        tx(() => { ownPass({ uid: u.id, name: r?.name || u.name, role: r?.role || u.role, mid: r ? r.mid : u.mid }, s); if (r) qubool(u, r); });
      } else {
        if (many('login:' + ip, 40) || many('acc:' + low, 15)) return again('Bohat ghalat koshishein hui hain. 15 minute baad try karein.', 429);
        if (!await P.check(u, p.slice(0, 200))) { over('login:' + ip, 40, 9e5); over('acc:' + low, 15, 9e5); audit({ ...r, mid: 0 }, 'invite-ghalat-password'); return again('Password ghalat hai. Is email ka jo password pehle se hai wohi likhein.', 401); }
        if (u.must) return again('Pehle is email aur diye hue password se andar aa kar apna naya password banayein, phir yeh link dobara kholein.', 403);
        if (u.totp) return step2(key);
        if (!invited(key)) return gone(); tx(() => qubool(u, r));
      }
      if (r) refresh(r.mid); endSession(sid);
      return u.totp ? step2() : go('/', { 'Set-Cookie': enter(req, u, r?.id) });
    }
    if (url === '/logout') { endSession(sid); return page(`<script>['madarsa','madarsa_auth','madarsa_pay','srv_base','srv_user','srv_me','srv_rev','madarsa_read'].forEach(k=>localStorage.removeItem(k));Object.keys(localStorage).filter(k=>k.startsWith('adhoora:')).forEach(k=>localStorage.removeItem(k));sessionStorage.clear();(self.caches?caches.keys().then(k=>Promise.all(k.map(n=>caches.delete(n)))):Promise.resolve()).catch(()=>{}).then(()=>location.replace('/'))</script>`); }
    if (url === '/' || url === '/index.html' || url === '/start' || /^\/portal(\/[\w-]{1,40}){0,6}\/?$/.test(url)) { // app ke har safhe ka apna pata
      if (!me || me.bahar) { // andar nahin, ya is website par us ki jagah nahin
        const sab = acct ? spots(acct.id) : [], khul = !!(site.start || site.ek || (url === '/start' && !site.mid)), ghar = url === '/' || url === '/start';
        if (site.m && !site.m.active) return page(loginPage({ error: 'Yeh madrasa abhi band hai. Admin se rabta karein.' }));
        if (!acct || !sab.length) return page(loginPage({ khul, setup: !count() && !env.RENDER, home: khul && ghar }));
        return page(mehman(req, acct, { sab, apna: khul && !me?.bahar, kaam: me?.bahar ? '/boot.js?v=' + FILES.get('/boot.js').tag : '' }));
      }
      if (url === '/start') return go('/');
      if (me.must) return page(loginPage({ fresh: me.name }));
      if (me.role === 'director' && me.login.toLowerCase() === 'admin') return page(loginPage({ mail: true })); // "admin" naam ka account khatam: apna email
      if (me.pick) return page(loginPage({ choose: me.pick.map(r => ({ id: r.id, place: jagah(r), role: r.role })), jagah: kahin(req, spots(me.uid)) }));
      const p = appPage(), accept = String(req.headers['accept-encoding'] || '');
      const enc = /\bbr\b/.test(accept) ? 'br' : /\bgzip\b/.test(accept) ? 'gzip' : '';
      const head = { 'Cache-Control': 'private, no-cache', ETag: p.tag, Vary: 'Accept-Encoding, Cookie', 'X-App': '1' };
      if (req.headers['if-none-match'] === p.tag) return send(res, 304, '', 'text/html', head);
      return send(res, 200, enc === 'br' ? p.br : enc ? p.gz : p.raw, 'text/html', enc ? { ...head, 'Content-Encoding': enc } : head);
    }
    if (url === '/mera-nazim' && req.method === 'POST' && acct && !me && site.mid) { // management ka banda apne madrase ki website khud kholta hai: Nazim ke taur par
      const r = bare(acct.id, site.m); if (!r) return go('/');
      tx(() => {
        const old = db.prepare('SELECT id FROM rishte WHERE uid=? AND mid=? AND idara=0').get(acct.id, site.mid); if (old) db.prepare('DELETE FROM invites WHERE ms=?').run(old.id);
        bind(acct.id, { id: old?.id, name: r.name, role: 'nazim', mid: site.mid, idara: 0, ok: 1 }); audit({ id: r.id, name: r.name, role: r.role, mid: site.mid }, 'nazim-khud', 'accounts', r.name, undefined, { login: acct.login, role: 'nazim' });
      });
      refresh(site.mid); return go('/');
    }
    if (url === '/mera-madrasa' && req.method === 'POST' && acct && !me && !site.mid) { // jis ka account doosri jagah hai woh bhi start par apna khali madrasa isi waqt khol sakta hai
      const f = await form(), b = { full: line(f.get('full'), 60), madrasa: line(f.get('madrasa')), area: line(f.get('area')) }, sab = spots(acct.id);
      const again = (error, code = 400) => page(mehman(req, acct, { sab, apna: true, error, b }), code);
      if (b.full.length < 2) return again('Apna naam likhein.'); if (b.madrasa.length < 3) return again('Madrase ka naam likhein.');
      if (bhara() || over('naya:' + ip, Number(env.NAYA_IP) || 5, 36e5) || over('naya-din', Number(env.NAYA_DIN) || 200, 864e5)) return again('Abhi bohat zyada naye account ban rahe hain. Thori der baad dobara koshish karein.', 429);
      let x; try { x = tx(() => naya({ uid: acct.id, login: acct.login }, b)); } catch (e) { if (/list mein hai/.test(e.message)) return again(PEHLE_SE); throw e; }
      refresh(x.mid); return go('/');
    }
    if (!me) return send(res, 401, { error: 'login' });
    if (me.bahar && url !== '/api/data' && url !== '/boot.js') return send(res, 403, { error: 'Aap ke madrase ki ab apni website hai. Safha dobara kholein.' });
    if (over('api:' + me.uid, LIMIT, 60e3)) return send(res, 429, { error: 'Bohat zyada requests. Aik minute baad try karein.' });
    if (url === '/naya-password' && req.method === 'POST') { // kisi aur ne banaya hua password: pehli dafa apna banana lazmi
      const f = await form(), p = f.get('password') || '', w = !me.must ? 'Yeh kaam ho chuka hai.' : p !== f.get('again') ? 'Dono password aik jaise nahin.' : P.weak(p, { role: bara(me.uid), words: [me.name, me.login] }) || (await P.check(me, p) ? 'Diya hua password nahin, apna naya password banayein.' : '');
      if (w) return me.must ? page(loginPage({ fresh: me.name, error: w }), 400) : go('/');
      ownPass(me, await P.mark(p), sid); return go('/');
    }
    if (me.must) return send(res, 403, { error: 'Pehle apna naya password banayein.', must: true });
    if (url === '/mera-email' && req.method === 'POST') { // "admin" ki jagah apna naam, email aur naya password. Is ke baad "admin" se koi andar nahin aa sakta.
      if (me.role !== 'director' || me.login.toLowerCase() !== 'admin') return go('/');
      const x = await adminEmail(me, await form(), ip); return x.error ? page(loginPage({ mail: true, login: x.l, b: { full: x.full }, error: x.error }), 400) : go('/', { 'Set-Cookie': enter(req, byId(x.uid)) });
    }
    if (url === '/madrasa' && req.method === 'POST') { const id = Number((await form()).get('m')), r = spots(me.uid).find(x => x.id === id && PT.yahan(site, x)); if (r) sit(ses, sid, r); return go('/'); } // sirf apni rukniyaton mein se
    if (me.pick) return send(res, 403, { error: 'Pehle madrasa chunein.', choose: true });
    if (url === '/poster.jpg') return send(res, 200, fs.readFileSync(path.join(__dirname, 'public', 'poster.jpg')), 'image/jpeg', { 'Cache-Control': 'private, max-age=86400' });
    if (FILES.has(url)) return sendScript(req, res, FILES.get(url));
    if (MEDIA.has(url)) return sendMedia(req, res, MEDIA.get(url));
    if (url.startsWith('/p/')) { // bachon ki tasveer: sirf apne madrase ki
      const m = at(me, new URLSearchParams(req.url.split('?')[1]).get('m')), b = m && /^\/p\/[\w.]+$/.test(url) && K.picture(m.mid, url.slice(3)); if (!b) return send(res, 404, { error: 'not found' });
      return send(res, 200, Buffer.from(b), 'image/' + url.split('.')[1], { 'Cache-Control': 'private, max-age=604800, immutable' });
    }
    const mine = req.headers['x-app'] === '1';
    const who = { id: me.id, name: me.name, role: me.role, cls: me.cls, ai: !!env.ANTHROPIC_API_KEY, gmail: gmailOn(), mid: me.mid, mname: me.mname, all: me.all, many: me.many, home: me.home, idara: me.idara, iname: khud(me) || me.slug ? me.mname : me.iname, ghar: nishani(me), naye: nayeKitne(me), qadam: qadam(me), log: logKaun(me), only: !!me.only, spots: me.bahar ? 1 : spots(me.uid).length, two: !!me.totp, title: ROLES[me.role].en };
    const json = (body, data) => { // data: pehle se bana hua JSON
      const t = data === undefined ? JSON.stringify(body) : JSON.stringify(body).slice(0, -1) + ',"data":' + data + '}';
      return t.length > 2000 && /\bgzip\b/.test(req.headers['accept-encoding'] || '')
        ? send(res, 200, zlib.gzipSync(t), 'application/json', { 'Content-Encoding': 'gzip' }) : send(res, 200, t);
    };
    if (url === '/api/data' && req.method === 'GET') {
      const rev = me.many ? 1 : K.rev(me.mid), q = new URLSearchParams(req.url.split('?')[1]);
      if (q.get('rev') === String(rev) && q.get('mid') === String(me.mid)) return json({ me: who, rev, same: true });
      return json({ me: who, rev }, viewJson(me));
    }
    if (url === '/api/data' && req.method === 'POST' && mine) {
      const { changes } = JSON.parse(await read(req, 30e6));
      if (req.headers['x-mid'] !== String(me.mid)) return send(res, 409, { error: 'madrasa' }); // doosri tab mein madrasa badal chuka
      if (me.many) return json({ me: who, rev: 1, denied: 1 }, viewJson(me)); // madrase ka indraj madrasa khud karta hai
      if (khud(me) && changes?.db && Object.values(changes.db).some(c => c?.put?.length) && (bhara() || K.size(me.mid) > KHUD.mb * 1e6)) return json({ me: who, rev: K.rev(me.mid), denied: 1 }, viewJson(me)); // jagah khatam
      const store = load(me), r = apply(store, me, changes || {});
      if (r.changed) tx(() => {
        commit(store, me, r.log); const n = store.auth?.n;
        if (n && n !== me.mname) { db.prepare('UPDATE madaris SET name=? WHERE id=?').run(n, me.mid); who.mname = me.mname = n; } // Settings se naam badla: Madaris list mein bhi wahi
      });
      return json({ me: who, rev: K.rev(me.mid), denied: r.denied }, viewJson(me));
    }
    if (url === '/api/link' && req.method === 'POST' && mine) { // Nazim ke do link: Naib Nazim ka aur Ustad ka
      const b = JSON.parse(await read(req, 200)); if (me.many || !manages(me, { role: 'naib', mid: me.mid })) return send(res, 403, { error: 'Ijazat nahin' });
      if (b.band) { db.prepare('DELETE FROM khule WHERE mid=?').run(me.mid); audit(me, 'link-band', 'accounts'); return json({ ok: true }); }
      if (b.role !== 'naib' && b.role !== 'teacher') return send(res, 400, { error: 'Naib Nazim ya Ustad chunein.' });
      return json({ ok: true, key: tx(() => khulaBanao(me, b.role)), days: 7, url: pata(req, me.mid) });
    }
    if (url === '/api/naye') { // naye khule hue madaris (Admin)
      if (!sabDekhta(me)) return json({ list: [] });
      if (req.method === 'POST' && mine) db.prepare('INSERT OR REPLACE INTO nishan VALUES(?,?)').run('dekha-' + me.id, new Date().toISOString());
      return json({ list: nayeList(me) });
    }
    if (url === '/api/madrasa' && req.method === 'POST' && mine) { // app ke andar se apni doosri rukniyat kholna
      const { id } = JSON.parse(await read(req, 200)), r = spots(me.uid).find(x => x.id === Number(id) && PT.yahan(site, x)); if (!r) return send(res, 404, { error: 'Yeh madrasa ab aap ke liye khula nahin.' });
      sit(ses, sid, r); return json({ ok: true });
    }
    if (url === '/api/versions' || url === '/api/sehat') {
      if (rank(me.role) < 70) return send(res, 403, { error: 'Ijazat nahin' });
      if (req.method !== 'GET' && (req.method !== 'POST' || !mine || url !== '/api/versions')) return send(res, 404, { error: 'not found' });
      const b = req.method === 'GET' ? { mid: new URLSearchParams(req.url.split('?')[1]).get('mid') } : JSON.parse(await read(req, 200)), m = at(me, b.mid); if (!m) return send(res, 403, { error: 'Ijazat nahin' });
      if (req.method === 'GET') return json(url === '/api/sehat' ? health(m) : { list: K.versions(m.mid) });
      const old = K.back(m.mid, Number(b.rev)); if (!old) return send(res, 404, { error: 'Yeh version ab mojood nahin.' });
      restore(m, old);
      return json({ ok: true, rev: K.rev(m.mid) });
    }
    // aik madrase ka poora jaiza: ginti, hazri, fees, fund. Admin aur Mohtamim ke liye koi bhi madrasa (band wala sirf Admin); baqi sirf apna.
    if (url === '/api/jaiza' || url === '/api/register' || url === '/api/bache') {
      const q = new URLSearchParams(req.url.split('?')[1]), id = Number(q.get('id')) || me.mid, x = madrasa(id), m = sees(me, x) && (x.active || rank(me.role) >= 90) ? x : null;
      if (req.method !== 'GET' || !m || (url === '/api/register' ? !PERM[me.role].includes('register') : !head(me.role))) return send(res, 403, { error: 'Ijazat nahin' });
      if (url === '/api/bache') return json({ id, name: m.name, classes: K.load(id).db.classes || [], list: KH.bache(K.load(id).db) });
      if (url === '/api/register') {
        const month = /^\d{4}-(0[1-9]|1[0-2])$/.test(q.get('m')) ? q.get('m') : today().slice(0, 7), t = me.role === 'teacher', r = KH.register(K.month(id, month), t ? staffOf(id).filter(u => u.id === me.id) : staffOf(id), month, t ? me.cls : '');
        if (t) r.staff = r.staff.filter(x => x.name === me.name).slice(0, 1); return json({ id, name: m.name, ...r });
      }
      const day = /^\d{4}-\d\d-\d\d$/.test(q.get('d')) && q.get('d') <= today() ? q.get('d') : today(), d = day.slice(0, 7) === today().slice(0, 7) ? K.load(id).db : K.month(id, day.slice(0, 7));
      return json({ id, name: m.name, area: m.area, city: m.city, phone: m.phone, active: !!m.active, idara: m.idara, iname: idara(m.idara)?.name || '', pata: PT.slug(id), url: PT.slug(id) && PT.url(req, PT.slug(id)), domain: PT.DOMAIN, ...KH.jaiza(d, staffOf(id), day) });
    }
    if (url.startsWith('/api/madaris')) {
      if (!me.many) return send(res, 403, { error: 'Ijazat nahin' });
      const boss = rank(me.role) >= 90, act = url.slice(12), role = act === '/amla' && ['teacher', 'naib', 'nazim'].find(r => r === new URLSearchParams(req.url.split('?')[1]).get('role'));
      if (req.method === 'GET' && (!act || role)) { // hazaron madaris: talash, chhanti aur safhe server par
        const q = new URLSearchParams(req.url.split('?')[1]), live = K.live(), SIZE = q.get('n') === 'all' && !role ? 5000 : 30, p = Math.max(0, Number(q.get('p')) || 0), args = [], own = me.only || idara(q.get('i'))?.id, w = [own ? 'm.idara=' + own : '1']; // Mohtamim: sirf apna idara, chahe kuch bhi likhe
        const base = w.join(' AND ') + ' AND m.active=1'; if (!boss || role) w.push('m.active=1');
        const text = String(q.get('q') || '').trim().slice(0, 80), city = String(q.get('city') || '').slice(0, 120);
        if (text) { const l = '%' + clean(text).replace(/[\\%_]/g, c => '\\' + c) + '%'; w.push("(m.name LIKE ? ESCAPE '\\' OR m.area LIKE ? ESCAPE '\\' OR m.city LIKE ? ESCAPE '\\' OR m.phone LIKE ? ESCAPE '\\')"); args.push(l, l, l, l); }
        if (city) { w.push('m.city=? COLLATE NOCASE'); args.push(city); }
        w.push({ hazri: `m.active=1 AND k.students>0 AND ${live.marked}=0`, fees: `m.active=1 AND k.payers>${live.paid}`, qari: 'm.active=1 AND k.qari=0', log: "m.active=1 AND NOT EXISTS (SELECT 1 FROM rishte a WHERE a.mid=m.id AND a.role IN ('nazim','sarbarah'))", band: 'm.active=0' }[q.get('f')] || '1');
        const idare = boss ? db.prepare(`SELECT i.id, i.name, (SELECT COUNT(*) FROM madaris m WHERE m.idara=i.id AND m.active=1) n FROM idare i ORDER BY i.id LIMIT 1000`).all() : undefined, C = ['students', 'marked', 'present', 'feetotal', 'paidsum', 'income', 'expense'], cities = db.prepare(`SELECT m.city, COUNT(*) n, ${C.map(c => `SUM(${live[c]}) ${c}`).join(', ')} FROM madaris m JOIN kitab k ON k.mid=m.id WHERE ${base} GROUP BY m.city COLLATE NOCASE ORDER BY n DESC, m.city LIMIT 200`).all();
        const from = 'FROM madaris m JOIN kitab k ON k.mid=m.id WHERE ', cols = Object.entries(live), sums = s => db.prepare(`SELECT COUNT(*) n, ${cols.map(([c, e]) => `COALESCE(SUM(${e}),0) ${c}`).join(', ')}, COALESCE(SUM(CASE WHEN k.students>0 AND ${live.marked}=0 THEN 1 ELSE 0 END),0) nahin ${from}${s}`);
        if (role) { // aik ohde ke tamam log aur us din ki hazri, madrasa ba madrasa
          const day = /^\d{4}-\d\d-\d\d$/.test(q.get('d')) && q.get('d') <= today() ? q.get('d') : today(), c = { teacher: ['qari', 'qarip'], naib: ['naib', 'naibp'], nazim: ['nazim', 'nazimp'] }[role], s = sums(base).get();
          const l = db.prepare(`SELECT m.id, m.name, m.area, m.city ${from}${w.join(' AND ')} ORDER BY m.id LIMIT ${SIZE} OFFSET ${p * SIZE}`).all(...args);
          return json({ day, role, idare, cities, size: SIZE, page: p, total: db.prepare(`SELECT COUNT(*) n ${from}${w.join(' AND ')}`).get(...args).n, sum: { n: s[c[0]], here: day === today() ? s[c[1]] : null },
            list: l.map(m => ({ ...m, people: KH.people(K.amla(m.id, day), staffOf(m.id), day).filter(x => x.role === role || (role === 'nazim' && x.role === 'sarbarah')).map(({ name, cls, status, at, by, self }) => ({ name, cls, status, at, by, self })) })) });
        }
        const list = db.prepare(`SELECT m.id, m.name, m.area, m.city, m.phone, m.active, m.idara, (SELECT name FROM idare WHERE id=m.idara) iname, COALESCE((SELECT slug FROM pate WHERE mid=m.id),'') pata, ${cols.map(([c, e]) => `${e} ${c}`).join(', ')} ${from}${w.join(' AND ')} ORDER BY m.active DESC, m.id LIMIT ${SIZE} OFFSET ${p * SIZE}`).all(...args);
        const log = id => { const l = KH.people(K.amla(id, ''), staffOf(id), ''), n = (...r) => l.filter(x => r.includes(x.role)).map(x => x.name); return { nazim: n('nazim', 'sarbarah'), naib: n('naib'), qari: n('teacher') }; }; // har madrase ke log, naam se
        return json({ boss, idare, domain: PT.DOMAIN, size: SIZE, page: p, total: db.prepare(`SELECT COUNT(*) n ${from}${w.join(' AND ')}`).get(...args).n, sum: { ...sums(base).get() }, cities,
          list: list.map(m => ({ ...m, active: !!m.active, log: log(m.id) })) });
      }
      if (act === '/hazri' && (req.method === 'GET' || mine)) { // Mohtamim (Nazim-e-Ala) ki hazri: apni khud lagata hai, ya Admin
        const l = db.prepare("SELECT r.id, r.name, r.role, i.name iname FROM rishte r LEFT JOIN idare i ON i.id=r.idara WHERE r.role='principal' AND ? IN (0, r.idara) ORDER BY r.idara, r.name LIMIT 2000").all(me.only), b = req.method === 'GET' ? { date: new URLSearchParams(req.url.split('?')[1]).get('d') } : JSON.parse(await read(req, 2000));
        if (req.method === 'POST') {
          const o = db.prepare('SELECT * FROM hazri_ala WHERE uid=? AND date=?').get(Number(b.uid) || 0, String(b.date)), old = o && { ...o, self: !!o.self }, n = hazriRow({ ...me, staff: id => l.find(u => u.id === Number(id)) }, b, old);
          if (!n) return send(res, 403, { error: old && !old.self ? 'Yeh hazri Admin ne lagayi hai, sirf Admin badal sakta hai.' : 'Yeh hazri lagane ki ijazat nahin.' });
          if (n !== old) { db.prepare('INSERT OR REPLACE INTO hazri_ala VALUES(?,?,?,?,?,?)').run(n.uid, n.date, n.status, n.by, n.self ? 1 : 0, n.at); audit(me, old ? 'edit' : 'add', 'hazri', n.id, old, n); }
        }
        const day = /^\d{4}-\d\d-\d\d$/.test(b.date) && b.date <= today() ? b.date : today(), on = new Map(db.prepare('SELECT * FROM hazri_ala WHERE date=?').all(day).map(h => [h.uid, h])), sums = db.prepare('SELECT uid, status, COUNT(*) n FROM hazri_ala WHERE date>=? AND date<=? GROUP BY uid, status').all(day.slice(0, 7) + '-01', day.slice(0, 7) + '-31');
        return json({ day, list: l.map(u => { const h = on.get(u.id); return { uid: u.id, name: u.name, iname: u.iname || '', status: h?.status || '', at: h?.at || '', by: h?.who || '', self: !!h?.self, m: Object.fromEntries(sums.filter(x => x.uid === u.id).map(x => [x.status, x.n])) }; }) });
      }
      if (req.method !== 'POST' || !mine) return send(res, 404, { error: 'not found' });
      const b = JSON.parse(await read(req, 400000)), m = b.id ? madrasa(b.id) : null;
      if (b.pata !== undefined) b.pata = String(b.pata || '').trim().toLowerCase().replace(/^https?:\/\//, '').replace(/\/.*$/, '').replace('.' + PT.DOMAIN, '');

      if (!boss) return send(res, 403, { error: 'Madrasa sirf Admin ya Admin Director add kar sakte hain.' });
      try {
        if (act === '/state') {
          if (!m) throw new Error('Madrasa nahin mila.');
          if (!b.active && db.prepare('SELECT COUNT(*) n FROM madaris WHERE active=1').get().n < 2) throw new Error('Kam az kam ek madrasa khula rehna zaroori hai.');
          db.prepare('UPDATE madaris SET active=? WHERE id=?').run(b.active ? 1 : 0, m.id); audit({ ...me, mid: m.id }, b.active ? 'madrasa-open' : 'madrasa-close', 'madaris', String(m.id));
          return json({ ok: true });
        }
        if (act === '/idara') { // naya idara: pehla madrasa saath lazmi, chahen to us ke Mohtamim ka invite bhi
          const name = line(b.name), old = b.id ? idara(b.id) : null, same = db.prepare('SELECT id FROM idare WHERE name=? COLLATE NOCASE').get(name);
          if (b.id && !old) throw new Error('Idara nahin mila.'); if (name.length < 3) throw new Error('Idare ka naam likhein.'); if (same && same.id !== old?.id) throw new Error(`"${name}" naam ka idara pehle se hai.`);
          if (old) { db.prepare('UPDATE idare SET name=? WHERE id=?').run(name, old.id); audit({ ...me, mid: 0 }, 'idara-edit', 'idare', String(old.id), { name: old.name }, { name }); return json({ ok: true, idara: old.id }); }
          const x = b.head, h = x && (x.name || x.login) ? await newUser(me, { name: x.name, login: x.login, role: 'principal' }, 'idara') : null, keys = [];
          return json({ ok: true, ...tx(() => { const i = db.prepare('SELECT MAX(id)+1 id FROM idare').get().id; db.prepare('INSERT INTO idare VALUES(?,?,?)').run(i, name, new Date().toISOString()); audit({ ...me, mid: 0 }, 'idara-add', 'idare', String(i), undefined, { name }); const id = addMadrasa(me, { ...b.madrasa, pata: '', idara: i }); if (h) { h.a.idara = i; keys.push({ name: h.a.name, login: h.login, role: h.a.role, key: putUser(me, h), url: PT.url(req) }); } return { idara: i, id }; }), keys });
        }
        if (act) return send(res, 404, { error: 'not found' });
        if (b.pata && !Array.isArray(b.names)) { const w = await PT.jaanch(b.pata, m?.id || 0); if (w) throw new Error(w); }
        if (b.id) { if (!m) throw new Error('Madrasa nahin mila.'); editMadrasa(me, m, b); return json({ ok: true, id: m.id }); }
        if (!Array.isArray(b.names)) { // naya madrasa, chahen to us ke Nazim ka login bhi saath
          const heads = []; for (const x of (Array.isArray(b.log) ? b.log : []).slice(0, 6)) if (x && (x.name || x.login || x.password)) heads.push(await newUser(me, { ...x, edit: false }, 'madrasa')); if (b.pata && heads.some(h => ROLES[h.a.role].side)) throw new Error('Jis madrase ki apni website ho us par sirf Nazim, Naib Nazim aur Ustad ke account bante hain.');
          const keys = []; return json({ ok: true, id: tx(() => { const id = addMadrasa(me, b); for (const h of heads) { h.a.mid = id; const key = putUser(me, h); if (key) keys.push({ name: h.a.name, login: h.login, role: h.a.role, key, url: PT.url(req, PT.slug(id)) }); } refresh(id); return id; }), keys });
        }
        const skip = []; let n = 0; // ek saath kai: har line par ek naam, chahen to "naam, ilaqa, shehar"
        tx(() => { for (const x of b.names.slice(0, 2000)) { const [name, area, ...city] = String(x).split(','); if (!name.trim()) continue; try { addMadrasa(me, { name, area, city: city.join(','), idara: b.idara }); n++; } catch { skip.push(line(name)); } } });
        return json({ ok: true, added: n, skip });
      } catch (e) { return send(res, 400, { error: e.message }); }
    }
    if (['/api/users', '/api/users/delete', '/api/users/invite'].includes(url)) {
      if (req.method === 'GET') { // aik madrase ke log. Admin aur Mohtamim: mid diya ho to us madrase ke, warna tamam madaris walay (Admin, Mohtamim)
        const want = Number(new URLSearchParams(req.url.split('?')[1]).get('mid')) || 0; if (me.many && !want) {
          const l = db.prepare(`SELECT id, name, login, role, cls, mid, idara, totp<>'' two, must, ok, seen, (SELECT MAX(exp) FROM invites i WHERE i.uid=amla.uid AND i.exp>? AND (i.ms=amla.id OR (i.ms=0 AND amla.ok=1 AND amla.must=1))) inv, (SELECT name FROM idare WHERE id=amla.idara) iname FROM amla WHERE mid=0 AND (?=0 OR idara=?) ORDER BY name LIMIT 3000`).all(Date.now(), me.only, me.only);
          return json({ mid: 0, mname: '', iname: me.iname, classes: [], idare: me.only ? undefined : db.prepare('SELECT id, name FROM idare ORDER BY id LIMIT 1000').all(), roles: Object.keys(ROLES).filter(r => ROLES[r].all && manages(me, { role: r, mid: 0, idara: me.only })), list: l.map(({ ok, ...u }) => ({ ...u, ...(ok ? { two: !!u.two, must: !!u.must } : { pend: true, two: false, must: true, seen: '', login: u.login.toLowerCase() }), can: u.id !== me.id && manages(me, u) })) });
        }
        const m = madrasa(me.many ? want : me.mid); if (!m || !sees(me, m)) return send(res, 403, { error: 'Ijazat nahin' }); const mid = m.id;
        const all = db.prepare("SELECT id, name, login, role, cls, mid, totp<>'' two, must, ok, seen, (SELECT MAX(exp) FROM invites i WHERE i.uid=amla.uid AND i.exp>? AND (i.ms=amla.id OR (i.ms=0 AND amla.ok=1 AND amla.must=1))) inv FROM amla WHERE mid=? ORDER BY name").all(Date.now(), mid);
        if (PERM[me.role].includes('staff')) return json({ mid, mname: m.name, iname: idara(m.idara)?.name || '', classes: K.load(mid).db.classes || [], roles: Object.keys(ROLES).filter(r => !ROLES[r].all && ((r !== 'sarbarah' && !(ROLES[r].side && PT.slug(mid))) || all.some(u => u.role === r)) && manages(me, { role: r, mid, idara: m.idara })),
          list: all.map(({ ok, ...u }) => ({ ...u, ...(ok ? { two: !!u.two, must: !!u.must } : { pend: true, two: false, must: true, seen: '', login: u.login.toLowerCase() }), can: u.id !== me.id && manages(me, { ...u, idara: m.idara }) })) }); // qubool hone se pehle us account ka koi haal nahin dikhta
        if (!PERM[me.role].includes('portal')) return send(res, 403, { error: 'Ijazat nahin' });
        return json({ list: all.filter(u => ROLES[u.role].side && u.mid === me.mid).map(({ name, role }) => ({ name, role })), roles: [] });
      }
      if (!PERM[me.role].includes('staff') || req.method !== 'POST' || !mine) return send(res, 403, { error: 'Ijazat nahin' });
      const b = JSON.parse(await read(req, 8000)), bad = error => send(res, 400, { error });
      if (url === '/api/users/delete') {
        const r = amla(b.id);
        if (!r || r.id === me.id || !manages(me, r)) return bad('Is user ko hatane ki ijazat nahin.');
        // sirf yahan ki rukniyat hatti hai. Banda kahin aur bhi ho to us ka account aur wahan ka login chalta rehta hai.
        tx(() => { for (const s of ['DELETE FROM invites WHERE ms=?', 'DELETE FROM rishte WHERE id=?']) db.prepare(s).run(r.id); if (!khali0(r.uid)) mirror(r.uid);
          audit({ ...me, mid: r.mid }, 'user-delete', 'accounts', r.name, { login: r.login, role: r.role, cls: r.cls, mid: r.mid }); });
        kickAt(r.id); if (!byId(r.uid)) kick(r.uid); refresh(r.mid); return json({ ok: true });
      }
      if (url === '/api/users/invite') { // naya link: pehla login baqi ho (7 din) ya password bhool gaya ho (1 din). Purana password link istemal hone tak chalta hai.
        const r = amla(b.id); if (!r || r.id === me.id || !manages(me, r)) return bad('Is user ka link banane ki ijazat nahin.');
        if (r.ok && !sole(me, r.uid)) return bad('Is ka password sirf Admin ya yeh banda khud badal sakta hai.'); // us ka account kisi aur jagah bhi khulta hai
        const days = r.ok && !r.must ? 1 : 7, key = invite(r.uid, days, r.ok ? 0 : r.id); audit({ ...me, mid: r.mid }, 'invite-link', 'accounts', r.name, undefined, { login: r.login }); return json({ ok: true, key, days, url: pata(req, r.mid) });
      }
      try { const h = await newUser(me, b), key = tx(() => putUser(me, h)); refresh(h.a.mid); if (h.old) { if (h.sec || h.change || h.reset2) kick(h.old.uid); kickAt(h.old.id); if (h.old.mid !== h.a.mid) refresh(h.old.mid); } return json({ ok: true, id: h.a.id, key, url: pata(req, h.a.mid) }); } catch (e) { return e.mine ? bad(e.message) : Promise.reject(e); }
    }
    if (url === '/api/mera') { // apna account: email, password, 2-step, kahan kahan login hai
      const here = sha(sid);
      if (req.method === 'GET') return json({ name: me.name, login: me.login, role: me.role, two: !!me.totp, seen: me.seen, spots: spots(me.uid).map(r => ({ id: r.id, name: r.mname || '', idara: r.iname || '', role: r.role, now: r.id === me.id, ...(!PT.yahan(site, r) && { url: PT.url(req, r.slug) }) })), list: db.prepare('SELECT id, at, ua FROM sessions WHERE uid=? AND exp>? ORDER BY at DESC LIMIT 20').all(me.uid, Date.now()).map(s => ({ id: sha(s.id).slice(0, 24), at: s.at, ua: s.ua, now: s.id === here })) });
      if (req.method !== 'POST' || !mine) return send(res, 404, { error: 'not found' });
      const b = JSON.parse(await read(req, 2000)), bad = (error, code = 400) => send(res, code, { error });
      if (b.act === 'out') { kick(me.uid, sid); audit(me, 'signout-all'); return json({ ok: true }); }
      if (b.act === 'out1') { // sirf aik device (e.g. gum shuda phone): apne hi login mein se
        const s = db.prepare('SELECT id FROM sessions WHERE uid=?').all(me.uid).find(x => sha(x.id).slice(0, 24) === b.id); if (!s || s.id === here) return bad('Yeh device pehle hi logout hai.');
        db.prepare('DELETE FROM sessions WHERE id=?').run(s.id); for (const k of sessions.keys()) if (sha(k) === s.id) sessions.delete(k); audit(me, 'signout-one'); return json({ ok: true });
      }
      const mk = 'mera:' + me.uid; if (many(mk, 8)) return bad('Bohat ghalat koshishein. 15 minute baad try karein.', 429);
      if (b.act === '2yes') {
        if (!ses.key || !P.rightCode({ id: me.uid }, ses.key, b.code)) { over(mk, 8, 9e5); return bad('Code ghalat hai. App mein dikhne wala naya code likhein.'); }
        db.prepare('UPDATE accounts SET totp=? WHERE id=?').run(ses.key, me.uid); ses.key = ''; kick(me.uid, sid); audit(me, '2-step-on'); return json({ ok: true });
      }
      if (!await P.check(me, String(b.old || '').slice(0, 200))) { over(mk, 8, 9e5); return bad('Maujooda password ghalat hai.'); }
      if (b.act === 'password') { const w = P.weak(b.password, { role: bara(me.uid), words: [me.name, me.login] }) || (b.password === b.old ? 'Naya password purane se alag ho.' : ''); if (w) return bad(w); ownPass(me, await P.mark(b.password), sid); return json({ ok: true }); }
      if (b.act === 'login') { const l = String(b.login || '').trim(); if (!P.goodLogin(l)) return bad('Sahi email likhein.'); if (byLogin(l) && byLogin(l).id !== me.uid) return bad('Yeh email kisi aur account mein hai.'); db.prepare('UPDATE accounts SET login=? WHERE id=?').run(l, me.uid); audit(me, 'login-badla', 'accounts', me.name, { login: me.login }, { login: l }); return json({ ok: true }); }
      if (b.act === '2on') { if (me.totp) return bad('2-step pehle se on hai.'); ses.key = P.newKey(); return json({ ok: true, key: ses.key, link: `otpauth://totp/${[0, 1].map(() => encodeURIComponent(nishani(me).n[0])).join(`:${encodeURIComponent(me.login)}?secret=${ses.key}&issuer=`)}` }); }
      if (b.act === '2off') { if (!me.totp || !P.rightCode({ id: me.uid }, me.totp, b.code)) { over(mk, 8, 9e5); return bad('Code ghalat hai.'); } db.prepare("UPDATE accounts SET totp='' WHERE id=?").run(me.uid); audit(me, '2-step-off'); return json({ ok: true }); }
      return bad('Yeh kaam maloom nahin.');
    }
    if (url === '/api/ask' && req.method === 'POST' && mine) {
      const { text, mid } = JSON.parse(await read(req, 20000)), kahan = me.many ? at(me, mid)?.mid || 0 : me.mid; // Admin: jo madrasa khula hai, ya sab
      if (ses.kahan !== kahan) Object.assign(ses, { kahan, pending: '', draft: null }); // adhoora kaam doosre madrase mein na jaye
      if (over('ask:' + me.id, 20, 60e3)) return json({ type: 'answer', text: 'سوال بہت تیزی سے آ رہے ہیں۔ ایک منٹ بعد پوچھیے۔' });
      // asli AI paise leta hai: din ki hadd ke baad apna dimagh (muft) jawab deta hai
      if (env.ANTHROPIC_API_KEY && (khud(me) ? over('khud-ai:' + me.mid, KHUD.ai, 864e5) || over('khud-ai', KHUD.aiSab, 864e5) : over('ai-day', Number(env.AI_DAILY) || 600, 864e5))) ses.aiOff = Date.now() + 6e5;
      return json(await aiLane(() => gtech.ask(me, ses, text, dunya(me, kahan))));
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
      if (over('tts:' + me.id, 30, 60e3) || (khud(me) ? over('khud-tts:' + me.mid, KHUD.ai, 864e5) || over('khud-tts', KHUD.aiSab, 864e5) : over('tts-day', Number(env.TTS_DAILY) || 800, 864e5))) return send(res, 429, { error: 'Awaz ki hadd poori ho gayi.' });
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
    if (url === '/api/log' && req.method === 'GET') { // kis ne kab kya kiya: Admin sab ka, Mohtamim apne idare ka
      if (!me.many) return send(res, 403, { error: 'Ijazat nahin' });
      const q = new URLSearchParams(req.url.split('?')[1]), id = Number(q.get('mid')) || 0, p = Math.max(0, Number(q.get('p')) || 0), m = id && at(me, id); if (id && !m) return send(res, 403, { error: 'Ijazat nahin' });
      return json({ page: p, chain: p || !me.all || me.only ? undefined : zanjeer(), list: db.prepare(`SELECT a.id, a.at, a.name, a.role, a.action, a.tbl t, m.name mname FROM audit a LEFT JOIN madaris m ON m.id=a.mid WHERE ${m ? 'a.mid=' + m.mid : me.only ? `a.mid IN (SELECT id FROM madaris WHERE idara=${me.only | 0})` : '1'} ORDER BY a.id DESC LIMIT 60 OFFSET ${p * 60}`).all() });
    }
    if (url === '/users' && req.method === 'GET') return page(usersPage(at(me, new URLSearchParams(req.url.split('?')[1]).get('m')) || me));
    if (url === '/password' && req.method === 'POST') {
      const f = await form(), p = f.get('password') || '', w = await P.check(me, f.get('old') || '') ? P.weak(p, { role: bara(me.uid), words: [me.name, me.login] }) : 'Purana password ghalat hai.';
      if (w) return text(400, w);
      ownPass(me, await P.mark(p), sid); return go('/users');
    }
    if (['/backup.json', '/audit', '/restore', '/api/restore', '/signout-all'].includes(url) && rank(me.role) < 70) return text(403, 'Ijazat nahin');
    if (url === '/signout-all' && req.method === 'POST') { // apne darje se neeche walay (Admin Director: sab)
      for (const r of db.prepare('SELECT id, role, mid, idara FROM amla WHERE ? OR mid=?').all(me.all ? 1 : 0, me.mid)) if (r.id !== me.id && manages(me, r)) kickAt(r.id);
      kick(me.uid, sid); audit(me, 'signout-all');
      return go('/users');
    }
    if (url === '/backup.json') { const m = at(me, new URLSearchParams(req.url.split('?')[1]).get('m')); if (!m) return text(403, 'Madrasa chunein'); audit(m, 'backup-download'); return send(res, 200, JSON.stringify(K.whole(m.mid)), 'application/json', { 'Content-Disposition': `attachment; filename="madarsa-${m.mid}-backup.json"` }); }
    if (url === '/audit') {
      const rows = db.prepare(`SELECT a.*, m.name mn FROM audit a LEFT JOIN madaris m ON m.id=a.mid ${me.only ? `WHERE a.mid IN (SELECT id FROM madaris WHERE idara=${me.only | 0})` : ''} ORDER BY a.id DESC LIMIT 300`).all().map(a => `<tr><td>${a.at.slice(0, 19).replace('T', ' ')}</td><td>${esc(a.name)}<br><small>${esc(a.mn || '')}</small></td><td>${esc(a.action)} ${esc(a.tbl)}</td>
        <td><details><summary>dekhein</summary>Pehle: ${esc(a.before ?? '-')}<br>Baad: ${esc(a.after ?? '-')}</details></td></tr>`).join('');
      return page(html(`<p><a href="/">← App par wapas</a></p><h2>Audit log</h2><section><p>Aakhri 300 kaam (waqt UTC).</p><table>${rows}</table></section>`));
    }
    if (url === '/restore' && req.method === 'POST') {
      const f = await form();
      if (f.get('sure') !== 'HAAN') return text(400, 'Tasdeeq ke liye HAAN likhein. Kuch nahin badla.');
      try { const m = at(me, f.get('m')); if (!m) throw new Error('Madrasa chunein'); restore(m, fromBackup(f.get('file'), m.mid)); } catch (e) { return text(400, e.message); }
      return page(html('<h2>Restore ho gaya</h2><a href="/">App kholein</a>'));
    }
    if (url === '/api/restore' && req.method === 'POST' && mine) {
      try { const { data, sure, m: id } = JSON.parse(await read(req, 30e6)), m = at(me, id); if (sure !== 'HAAN') throw new Error('HAAN likhein'); if (!m) throw new Error('Madrasa chunein'); restore(m, JSON.parse(data)); }
      catch (e) { return send(res, 400, { error: e.message }); }
      return send(res, 200, { ok: true });
    }

    if ((url === '/api/email' || url === '/api/backup-email') && req.method === 'POST' && mine) {
      if (me.role === 'teacher' || khud(me) || (url === '/api/backup-email' && rank(me.role) < 70)) return send(res, 403, { error: 'Ijazat nahin' });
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
server.listen(PORT, HOST, () => { console.log(`Chal gaya: http://localhost:${PORT}`); if (env.RENDER && env.ANTHROPIC_API_KEY) gtech.jaanch(); });
// deploy ke waqt: chalti hui request poori ho, hisaab likha jaye, database saaf band ho
const stop = () => {
  server.close(() => { try { flush(); db.close(); } catch {} process.exit(0); });
  server.closeIdleConnections(); setTimeout(() => process.exit(0), 8000).unref();
};
process.on('SIGTERM', stop); process.on('SIGINT', stop);
