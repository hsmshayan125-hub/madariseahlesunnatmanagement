// Test ka saman: asli server alag folder aur alag port par chalta hai. Asal data ko haath nahin lagta.
const { spawn } = require('child_process'), fs = require('fs'), os = require('os'), path = require('path'), crypto = require('crypto'), net = require('net');
const { DatabaseSync } = require('node:sqlite');
const ROOT = path.join(__dirname, '..');
const folder = () => fs.mkdtempSync(path.join(os.tmpdir(), 'madarsa-'));
const pass = () => crypto.randomBytes(9).toString('hex') + 'k7'; // har dafa naya, kahin likha hua nahin
const freePort = () => new Promise(ok => { const s = net.createServer().listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => ok(p)); }); });

async function start(dir, more = {}) {
  const port = await freePort();
  const p = spawn(process.execPath, ['server.js'], { cwd: ROOT, env: { PATH: process.env.PATH, PORT: port, HOST: '127.0.0.1', DATA_DIR: dir, API_LIMIT: '1000000', ...more }, stdio: ['ignore', 'pipe', 'pipe'] });
  let out = ''; const gone = new Promise(ok => p.once('exit', code => ok(code)));
  await new Promise((ok, no) => {
    const t = setTimeout(() => no(new Error('server nahin chala: ' + out)), 30000);
    p.stdout.on('data', d => { out += d; if (out.includes('Chal gaya')) { clearTimeout(t); ok(); } }); p.stderr.on('data', d => out += d);
    p.once('exit', () => { clearTimeout(t); no(new Error('server band ho gaya: ' + out)); });
  });
  return { port, url: `http://127.0.0.1:${port}`, log: () => out, kill: (sig = 'SIGTERM') => { p.kill(sig); return gone; } };
}

// fetch Host nahin badalne deta; do website wale test ko woh chahiye. Jawab ki shakal fetch wali.
const kholo = (url, host, { method, headers, body }) => new Promise((ok, no) => {
  const q = require('http').request(url, { method, headers: { ...headers, host } }, r => { const l = []; r.on('data', d => l.push(d)).on('end', () => ok({ status: r.statusCode, text: async () => Buffer.concat(l).toString(), headers: { get: k => { const v = r.headers[k.toLowerCase()]; return Array.isArray(v) ? v.join(', ') : v ?? null; } } })); });
  q.on('error', no); q.end(body);
});

// ek banda apne browser ke saath. c.host: kis pate (website) par hai
function client(server) {
  const c = { cookie: '', dev: '', mid: 1, at: server, host: '' };
  c.call = async (method, url, body, head = {}) => {
    const r = await (c.host ? kholo.bind(null, c.at.url + url, c.host) : fetch.bind(null, c.at.url + url))({ method, redirect: 'manual', headers: { 'accept-language': 'ur', 'user-agent': 'Mozilla/5.0 test', cookie: [c.cookie, c.dev].filter(Boolean).join('; '), 'x-app': '1', 'x-mid': String(c.mid), ...head }, body: body === undefined ? undefined : typeof body === 'string' ? body : JSON.stringify(body) });
    const text = await r.text(); let json = null; try { json = JSON.parse(text); } catch {}
    return { code: r.status, text, json, head: r.headers };
  };
  c.get = (u, h) => c.call('GET', u, undefined, h); c.post = (u, b, h) => c.call('POST', u, b, h);
  c.login = async (name, password, head = {}) => {
    const r = await c.call('POST', '/login', new URLSearchParams({ name, password }).toString(), { 'content-type': 'application/x-www-form-urlencoded', ...head });
    const k = /sid=[a-f0-9]+/.exec(r.head.get('set-cookie') || ''); if (k) c.cookie = k[0]; const v = /dev=[a-f0-9]+/.exec(r.head.get('set-cookie') || ''); if (v) c.dev = v[0];
    if (r.code === 303) { const d = (await c.get('/api/data')).json; c.must = !!d.must; if (d.me) c.mid = d.me.mid; }
    return r.code;
  };
  // naya account: diye hue password se pehla login, phir apna password
  c.first = async (name, given, own) => { const code = await c.login(name, given); if (code !== 303 || !c.must) return code; const r = await c.post('/naya-password', new URLSearchParams({ password: own, again: own }).toString()); if (r.code === 303) { c.must = false; c.mid = (await c.get('/api/data')).json.me.mid; } return r.code; };
  c.data = async () => (await c.get('/api/data')).json;
  c.save = async (table, put = [], del = []) => (await c.post('/api/data', { changes: { db: { [table]: { put, del } } } })).json;
  // invite link kholna (p ke baghair) ya us par password dena
  c.join = async (token, p, again = p) => { const r = await c.post('/join', new URLSearchParams({ token, ...(p ? { password: p, again } : {}) }).toString()), k = /sid=[a-f0-9]+/.exec(r.head.get('set-cookie') || ''); if (k) { c.cookie = k[0]; c.mid = (await c.data()).me?.mid; } return r; };
  // madrase ka Naib Nazim: data wohi dalta hai (Admin aur Mohtamim sirf dekhte hain). c: jo us ka invite bana sakta ho
  c.naib = async (mid = 1, name = 'Naib Imtihan') => { const k = (await c.post('/api/users', { name, login: `naib-${crypto.randomBytes(5).toString('hex')}@imtihan.pk`, role: 'naib', mid })).json, n = client(c.at); if ((await n.join(k.key, pass())).code !== 303 || n.mid !== mid) throw new Error('Naib nahin bana'); return n; };
  return c;
}

const DAY = new Date(Date.now() + 18e6).toISOString().slice(0, 10);
const STORE = () => ({ auth: { n: 'Darul Uloom Memon' }, pay: 'JazzCash 0300', db: {
  classes: ['Hifz', 'Nazra'],
  students: [{ id: 1, name: 'Ahmed', father: 'Ali', cls: 'Hifz', fee: 1000, roll: 'R-001' }, { id: 2, name: 'Bilal', father: 'Usman', cls: 'Nazra', fee: 500, roll: 'R-002' }],
  teachers: [{ id: 3, name: 'Qari Salman', c: 'Hifz', s: 20000 }], tatt: [{ id: 4, tid: 3, date: DAY, status: 'Present' }],
  satt: [{ id: 5, sid: 1, cls: 'Hifz', date: DAY, status: 'Present' }, { id: 6, sid: 2, cls: 'Nazra', date: DAY, status: 'Absent' }],
  accounts: [{ id: 7, kind: 'Income', type: 'Zakat', amount: 5000, desc: 'Yousuf', date: DAY, rec: 'REC-1' }], salaries: [{ id: 8, tid: 3, month: DAY.slice(0, 7), total: 20000, status: 'Paid' }],
  leaves: [{ id: 9, who: 'Student', p: 'Ahmed', st: 'Pending', from: DAY, to: DAY }], homework: [{ id: 10, c: 'Hifz', d: 'Sabaq', due: DAY }], works: [{ id: 11, t: 'Rang', p: 10 }],
  expenses: [{ id: 12, c: 'Ration', a: 700, d: DAY }], prog: [{ id: 13, sid: 1, cls: 'Hifz', date: DAY }], notices: [{ id: 14, title: 'Chutti', body: 'Jumma', to: 'All', date: DAY }],
  results: [{ id: 15, sid: 1, ex: 'Salana' }], khata: [{ id: 16, amount: 100 }], users: [], events: [{ id: 17, title: 'Jalsa', date: DAY, st: 'Plan' }],
  hazri: [{ id: '999-' + DAY, uid: 999, name: 'Purana Nazim', role: 'nazim', date: DAY, status: 'Present', by: 'Purana Nazim', self: true, at: '2026-01-01T05:00:00.000Z' }] } });

// live app ki purani database ki shakal (naye ohdon se pehle wali)
function oldDatabase(dir, people, store = STORE()) {
  const db = new DatabaseSync(path.join(dir, 'madarsa.db'));
  db.exec(`CREATE TABLE store(rev INTEGER PRIMARY KEY, json TEXT NOT NULL, at TEXT NOT NULL); CREATE TABLE auth(id INTEGER PRIMARY KEY CHECK(id=1), salt TEXT, hash TEXT);
    CREATE TABLE accounts(id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT UNIQUE COLLATE NOCASE NOT NULL,
      role TEXT NOT NULL CHECK(role IN ('principal','nazim','teacher')), cls TEXT NOT NULL DEFAULT '', salt TEXT NOT NULL, hash TEXT NOT NULL);
    CREATE TABLE audit(id INTEGER PRIMARY KEY, at TEXT, name TEXT, role TEXT, action TEXT, tbl TEXT, rid TEXT, before TEXT, after TEXT);
    CREATE TABLE ops(token TEXT PRIMARY KEY, uid INTEGER, op TEXT, exp INTEGER, result TEXT)`);
  db.prepare('INSERT INTO store VALUES(41,?,?)').run(JSON.stringify(store), new Date(Date.now() - 864e5).toISOString());
  for (const [name, role, cls, p] of people) { const salt = crypto.randomBytes(16).toString('hex'); db.prepare('INSERT INTO accounts(name,role,cls,salt,hash) VALUES(?,?,?,?,?)').run(name, role, cls, salt, crypto.scryptSync(p, salt, 32).toString('hex')); }
  db.prepare("INSERT INTO audit(at,name,role,action,tbl,rid) VALUES(?,?,?,?,?,?)").run(new Date().toISOString(), 'admin', 'principal', 'add', 'students', '1');
  db.close();
}
const look = (dir, fn, file = 'madarsa.db') => { const db = new DatabaseSync(path.join(dir, file), { readOnly: true }); try { return fn(db); } finally { db.close(); } };
module.exports = { start, client, folder, pass, oldDatabase, look, STORE, DAY, ROOT };
