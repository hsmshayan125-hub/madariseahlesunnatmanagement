// Madarsa server: Node 22.13+ (SQLite built in). Gmail ke liye nodemailer.
const http = require('http'), fs = require('fs'), path = require('path'), crypto = require('crypto'), zlib = require('zlib');
const { DatabaseSync } = require('node:sqlite');
try { process.loadEnvFile(path.join(__dirname, '.env')); } catch {}
const env = process.env;
const PORT = env.PORT || 3000, HOST = env.HOST || (env.RENDER ? '0.0.0.0' : '127.0.0.1');
const DATA = env.DATA_DIR || path.join(__dirname, 'data');
fs.mkdirSync(DATA, { recursive: true });
const db = new DatabaseSync(path.join(DATA, 'madarsa.db'));
db.exec(`CREATE TABLE IF NOT EXISTS store(rev INTEGER PRIMARY KEY, json TEXT NOT NULL, at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS auth(id INTEGER PRIMARY KEY CHECK(id=1), salt TEXT, hash TEXT)`);
const { view, apply, clean, ALL } = require('./access');
const madadgar = require('./madadgar');
const agent = require('./agent');
const BK = path.join(DATA, 'backups'); fs.mkdirSync(BK, { recursive: true });
function snapshot(name) {
  const f = path.join(BK, name + '.db');
  if (!fs.existsSync(f)) db.exec(`VACUUM INTO '${f.replace(/'/g, "''")}'`);
}
const hasTable = n => !!db.prepare("SELECT 1 FROM sqlite_master WHERE name=?").get(n);
if (!hasTable('accounts')) snapshot('pehle-stage0'); // badlao se pehle backup
db.exec(`CREATE TABLE IF NOT EXISTS accounts(id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT UNIQUE COLLATE NOCASE NOT NULL,
  role TEXT NOT NULL CHECK(role IN ('principal','nazim','teacher')), cls TEXT NOT NULL DEFAULT '', salt TEXT NOT NULL, hash TEXT NOT NULL)`);
const daily = () => {
  snapshot('madarsa-' + new Date().toISOString().slice(0, 10));
  fs.readdirSync(BK).filter(f => f.startsWith('madarsa-')).sort().slice(0, -14).forEach(f => fs.unlinkSync(path.join(BK, f)));
};
daily(); setInterval(() => { try { daily(); } catch (e) { console.error('Backup:', e.message); } }, 3600e3).unref();

const latest = () => db.prepare('SELECT rev, json FROM store ORDER BY rev DESC LIMIT 1').get() || { rev: 0, json: null };
const load = () => { const s = JSON.parse(latest().json || '{}'); s.db ||= {}; return s; };
const hash = (p, s) => crypto.scryptSync(p, s, 32).toString('hex');
const same = (a, b) => crypto.timingSafeEqual(crypto.createHash('sha256').update(a).digest(), crypto.createHash('sha256').update(b).digest());
const count = () => db.prepare('SELECT COUNT(*) n FROM accounts').get().n;
const byName = n => db.prepare('SELECT * FROM accounts WHERE name=?').get(n);
function setAccount(name, role, cls, pass) {
  const old = byName(name), salt = pass ? crypto.randomBytes(16).toString('hex') : old.salt;
  db.prepare(`INSERT INTO accounts(name,role,cls,salt,hash) VALUES(?,?,?,?,?)
    ON CONFLICT(name) DO UPDATE SET role=excluded.role, cls=excluded.cls, salt=excluded.salt, hash=excluded.hash`)
    .run(name, role, cls, salt, pass ? hash(pass, salt) : old.hash);
}
// purana server password "admin" account ban jata hai
if (!count()) {
  const old = db.prepare('SELECT salt, hash FROM auth WHERE id=1').get();
  if (env.APP_PASSWORD) setAccount('admin', 'principal', '', env.APP_PASSWORD);
  else if (old) db.prepare("INSERT INTO accounts(name,role,salt,hash) VALUES('admin','principal',?,?)").run(old.salt, old.hash);
}
// APP_PASSWORD sirf pehli dafa; password bhool jayein to ADMIN_RESET=1 ek dafa
if (env.ADMIN_RESET === '1' && env.APP_PASSWORD) setAccount('admin', 'principal', '', env.APP_PASSWORD);
db.exec(`CREATE TABLE IF NOT EXISTS audit(id INTEGER PRIMARY KEY, at TEXT, name TEXT, role TEXT, action TEXT, tbl TEXT, rid TEXT, before TEXT, after TEXT);
CREATE TABLE IF NOT EXISTS ops(token TEXT PRIMARY KEY, uid INTEGER, op TEXT, exp INTEGER, result TEXT)`);
const audit = (me, action, tbl = '', rid = '', before, after) => db.prepare('INSERT INTO audit(at,name,role,action,tbl,rid,before,after) VALUES(?,?,?,?,?,?,?,?)')
  .run(new Date().toISOString(), me.name, me.role || '', action, tbl, rid, JSON.stringify(before) ?? null, JSON.stringify(after) ?? null);
function tx(fn) { db.exec('BEGIN'); try { const r = fn(); db.exec('COMMIT'); return r; } catch (e) { db.exec('ROLLBACK'); throw e; } }
function saveStore(store) {
  const rev = latest().rev + 1;
  db.prepare('INSERT INTO store VALUES(?,?,?)').run(rev, JSON.stringify(store), new Date().toISOString());
  db.prepare('DELETE FROM store WHERE rev <= ?').run(rev - 30); // aakhri 30 versions
}
const commit = (store, me, log) => { saveStore(store); for (const l of log) audit(me, l.action, l.t, l.id, l.before, l.after); };

// purane data ko ek dafa saaf karna (backup upar ho chuka hai)
if (latest().json) {
  const s = load(), c = clean(s);
  if (JSON.stringify(c) !== JSON.stringify(s)) { snapshot('pehle-safai'); saveStore(c); }
  for (const a of db.prepare("SELECT id, cls FROM accounts WHERE cls<>''").all()) db.prepare('UPDATE accounts SET cls=? WHERE id=?').run(clean(a.cls), a.id);
}

function restore(me, data) {
  if (!data?.db || typeof data.db !== 'object' || !ALL.every(t => data.db[t] === undefined || Array.isArray(data.db[t]))) throw new Error('Yeh Madarsa backup nahin');
  snapshot('pehle-restore-' + new Date().toISOString().replace(/[:.]/g, '-'));
  fs.readdirSync(BK).filter(f => f.startsWith('pehle-restore-')).sort().slice(0, -10).forEach(f => fs.unlinkSync(path.join(BK, f)));
  tx(() => { saveStore(clean(data)); audit(me, 'restore'); });
}
function fromBackup(name) {
  if (!fs.readdirSync(BK).includes(name)) throw new Error('Backup nahin mila');
  const b = new DatabaseSync(path.join(BK, name), { readOnly: true });
  try { const r = b.prepare('SELECT json FROM store ORDER BY rev DESC LIMIT 1').get(); if (!r) throw new Error('Is backup mein data nahin'); return JSON.parse(r.json); }
  finally { b.close(); }
}

const sessions = new Map(), fails = new Map();
const VOICE = () => env.ELEVENLABS_VOICE_ID || 'bfGb7JTLUnZebZRiFYyq';
const YES = /^(haan|han|haa|ha|ji|ok|haan ji|han ji|ji haan|yes|theek|theek hai|thik hai|kar do|han kar do|haan kar do|save|save kar do|save karo|ہاں|ہاں جی|جی ہاں|ٹھیک ہے|کر دو|ہاں کر دو|محفوظ کرو)$/;
const NO = /^(nahin|nahi|nai|nhi|no|cancel|rehne do|mat karo|ji nahin|نہیں|رہنے دو|مت کرو|جی نہیں)$/;
function newOp(me, changes, warns) {
  db.prepare('DELETE FROM ops WHERE exp < ?').run(Date.now() - 86400e3);
  const token = crypto.randomBytes(16).toString('hex');
  db.prepare('INSERT INTO ops(token,uid,op,exp) VALUES(?,?,?,?)').run(token, me.id, JSON.stringify({ changes, warns }), Date.now() + 5 * 60e3);
  return token;
}
const tr = (roman, urdu) => env.ANTHROPIC_API_KEY ? urdu : roman;
function confirm(me, token, yes) {
  const row = db.prepare('SELECT * FROM ops WHERE token=? AND uid=?').get(String(token), me.id);
  if (!row) return { text: 'Yeh tasdeeq ab mojood nahin. Command dobara likhein.' };
  if (row.result) return JSON.parse(row.result); // dobara "Haan": dobara nahin likhta
  if (!yes) { db.prepare('DELETE FROM ops WHERE token=?').run(row.token); return { text: tr('Theek hai, kuch save nahin kiya.', 'ٹھیک ہے، کچھ محفوظ نہیں کیا۔') }; }
  if (row.exp < Date.now()) return { text: 'Waqt guzar gaya. Command dobara likhein.' };
  const op = JSON.parse(row.op), store = load(), b = agent.build(store, me, op.changes);
  if (b.error || b.warns.some(w => !op.warns.includes(w))) return { text: (b.error || b.warns.join(' ')) + ' Command dobara likhein.' };
  const r = apply(store, me, b.ch);
  const rec = b.saved.find(x => x.table === 'accounts' && x.rec.rec)?.rec;
  const result = { text: r.changed ? tr('Save ho gaya ✔', 'محفوظ ہو گیا ✔') + (rec ? tr(' Raseed: ', ' رسید: ') + rec.rec : '') : tr('Save nahin hua.', 'محفوظ نہیں ہوا۔'), saved: r.changed, receipt: rec?.id };
  tx(() => { if (r.changed) commit(store, me, r.log); db.prepare('UPDATE ops SET result=? WHERE token=?').run(JSON.stringify(result), row.token); });
  return result;
}
setInterval(() => { const now = Date.now(); for (const [k, v] of sessions) if (v.exp < now) sessions.delete(k); for (const [k, v] of fails) if (v.seen < now - 3600e3) fails.delete(k); }, 600e3).unref();
const kick = (uid, keep) => { for (const [k, v] of sessions) if (v.uid === uid && k !== keep) sessions.delete(k); };


const gmailOn = () => !!(env.GMAIL_USER && env.GMAIL_APP_PASSWORD);
async function mail(to, subject, text, attachments) {
  const t = require('nodemailer').createTransport({ service: 'gmail', auth: { user: env.GMAIL_USER, pass: env.GMAIL_APP_PASSWORD.replace(/\s/g, '') } });
  await t.sendMail({ from: env.GMAIL_USER, to, subject, text, attachments });
}
const backup = () => mail(env.GMAIL_USER, 'Madarsa backup ' + new Date().toISOString().slice(0, 10), 'Database backup is email ke saath hai.',
  [{ filename: 'madarsa-backup.json', content: latest().json || '{}' }]);
let lastSent = 0;
setInterval(() => { const r = latest().rev; if (gmailOn() && r && r !== lastSent) backup().then(() => lastSent = r).catch(e => console.error('Backup email:', e.message)); }, 24 * 3600e3).unref();

const send = (res, code, body, type = 'application/json', extra = {}) => {
  res.writeHead(code, { 'Content-Type': type + '; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', 'X-Frame-Options': 'DENY', 'Referrer-Policy': 'same-origin', ...extra });
  res.end(typeof body === 'string' || Buffer.isBuffer(body) ? body : JSON.stringify(body));
};
const read = (req, max) => new Promise((ok, no) => {
  const parts = []; let n = 0;
  req.on('data', c => { n += c.length; if (n > max) { no(new Error('too large')); req.destroy(); } else parts.push(c); });
  req.on('end', () => ok(Buffer.concat(parts).toString('utf8'))); req.on('error', no);
});
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const html = body => `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Madarsa Server</title>
<style>body{font:16px system-ui;background:#111;color:#fff;max-width:420px;margin:40px auto;padding:0 16px}form{display:grid;gap:10px;margin:12px 0}
input,select,button{font:inherit;padding:12px;border-radius:10px;border:0}a{color:#e6c36a}</style>${body}`;
const field = (n, ph, type = 'text', extra = 'required') => `<input name="${n}" type="${type}" placeholder="${ph}" ${extra}>`;
const loginPage = require('./login');
function usersPage(me) {
  const passForm = `<h3>Apna password badlein</h3><form method="post" action="/password">${field('old', 'Purana password', 'password')}${field('password', 'Naya (kam az kam 8)', 'password', 'required minlength="8"')}<button>Badlein</button></form><a href="/">App par wapas</a>`;
  if (me.role !== 'principal') return html(passForm);
  const rows = db.prepare('SELECT id,name,role,cls FROM accounts ORDER BY name').all().map(u =>
    `<form method="post" action="/users/delete" style="display:flex;justify-content:space-between;align-items:center"><span>${esc(u.name)} (${u.role}${u.cls ? ', ' + esc(u.cls) : ''})</span>
    <input type="hidden" name="id" value="${u.id}">${u.id === me.id ? '' : '<button>Hatayein</button>'}</form>`).join('');
  return html(`<h2>Users</h2>${rows}<h3>Naya user / badlao</h3><form method="post" action="/users">${field('name', 'Username (Ustad ka wahi naam jo app mein hai)')}
  ${field('password', 'Password (kam az kam 8; purane user ke liye khali = wahi)', 'password', 'minlength="8"')}
  <select name="role"><option value="teacher">Ustad</option><option value="nazim">Nazim</option><option value="principal">Mohtamim</option></select>
  <select name="cls"><option value="">Class (sirf Ustad)</option>${(load().db.classes || []).map(c => `<option>${esc(c)}</option>`).join('')}</select><button>Save</button></form>
  <p><a href="/audit">Audit log</a></p><h3>Backup aur restore</h3><p><a href="/backup.json">Backup download karein</a></p>
  <form method="post" action="/restore"><select name="file">${fs.readdirSync(BK).sort().reverse().map(f => `<option>${esc(f)}</option>`).join('')}</select>${field('sure', 'Tasdeeq ke liye HAAN likhein')}<button>Is backup se restore karein</button></form>
  <form id="up"><input type="file" name="f" accept=".json" required>${field('sure', 'Tasdeeq ke liye HAAN likhein')}<button>File se restore karein</button></form>
  <script>document.getElementById('up').onsubmit=async e=>{e.preventDefault();const f=e.target;const r=await fetch('/api/restore',{method:'POST',headers:{'x-app':'1'},body:JSON.stringify({data:await f.f.files[0].text(),sure:f.sure.value})});alert(r.ok?'Restore ho gaya':(await r.json()).error)}</script>${passForm}`);
}

// app ke andar database + Gmail ka code jorna (asal file waisi hi rehti hai)
let page;
function appPage() {
  if (!page) {
    let h = fs.readFileSync(path.join(__dirname, 'public', 'index.html'), 'utf8');
    const first = h.indexOf("<script>try{sessionStorage.removeItem('ok')");
    if (first < 0) throw new Error('index.html badal gayi hai');
    for (const [a, b] of [["removeEventListener('keydown',kd);gone()};", "removeEventListener('keydown',kd);window.madPoster?madPoster(gone):gone()};"], ["const add=(t,o)=>{", "const add=(t,o)=>{if(window.guard)guard(t,o);"], ["const del=(t,id)=>{", "const del=(t,id)=>{if(!confirm('Pakka mitana hai? (OK = Haan)'))return;"]]) {
      if (!h.includes(a)) throw new Error('index.html badal gayi hai');
      h = h.replace(a, b);
    }
    h = h.replace("sessionStorage.removeItem('ok');sessionStorage.removeItem('me')", '');
    h = h.replace("if(ME&&ME.role!='teacher')logout();", ''); // /qari link: role ab server ke login se tay hota hai
    const end = h.lastIndexOf('</body>'), cut = end < 0 ? h.length : end; // badlao ke baad jagah dhoondein
    h = h.slice(0, first) + '<script src="/boot.js"></script>' + h.slice(first, cut) + '<script src="/sync.js"></script><script src="/gtech.js"></script>' + h.slice(cut);
    page = { raw: Buffer.from(h), gz: zlib.gzipSync(h), br: zlib.brotliCompressSync(h, { params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 6 } }),
      tag: '"' + crypto.createHash('sha256').update(h).digest('hex').slice(0, 20) + '"' };
  }
  return page;
}

appPage(); // pehli request tez ho
http.createServer(async (req, res) => {
  try {
    const url = req.url.split('?')[0];
    const sid = /(?:^|; )sid=([a-f0-9]+)/.exec(req.headers.cookie || '')?.[1];
    const ses = sessions.get(sid);
    const me = ses && ses.exp > Date.now() ? db.prepare('SELECT * FROM accounts WHERE id=?').get(ses.uid) : null;
    const local = !env.RENDER && ['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(req.socket.remoteAddress);
    const origin = req.headers.origin;
    if (req.method === 'POST' && origin && origin !== 'null' && new URL(origin).host !== req.headers.host) return send(res, 403, { error: 'origin' });
    const ip = env.RENDER ? String(req.headers['x-forwarded-for'] || '').split(',').pop().trim() : req.socket.remoteAddress;
    const form = async () => new URLSearchParams(await read(req, 2000));
    const page = (body, code = 200) => send(res, code, body, 'text/html');
    const go = (to, extra = {}) => send(res, 303, '', 'text/plain', { Location: to, ...extra });
    const text = (code, t) => send(res, code, t, 'text/plain');
    if (url === '/qari' || url === '/nazim') return go('/', { 'Set-Cookie': url === '/qari' ? 'only=qari; Max-Age=31536000; SameSite=Lax; Path=/' : 'only=; Max-Age=0; Path=/' });
    if (url === '/login' && req.method === 'POST') {
      const f = await form(), name = (f.get('name') || '').trim(), pass = f.get('password') || '';
      const tag = name.toLowerCase() + '|' + ip, bad = fails.get(tag) || { n: 0, until: 0 };
      const deny = (code, error) => page(loginPage({ setup: !count() && !env.RENDER, error }), code);
      if (Date.now() < bad.until) return deny(429, 'Zyada ghalat koshishein. Ek minute baad try karein.');
      if (!count()) {
        if (!local || pass.length < 8) return deny(403, 'Online server par APP_PASSWORD set karein. Computer par kam az kam 8 harf ka password banayein.');
        setAccount('admin', 'principal', '', pass);
      }
      const u = byName(name);
      const good = !!u && (same(hash(pass, u.salt), u.hash));
      if (!good) { if (++bad.n >= 5) { bad.until = Date.now() + 60000; bad.n = 0; } bad.seen = Date.now(); fails.set(tag, bad); audit({ name: name.slice(0, 60) }, 'login-fail'); return deny(401, 'Ghalat username ya password.'); }
      fails.delete(tag); audit(u, 'login'); const id = crypto.randomBytes(24).toString('hex'); sessions.set(id, { uid: u.id, exp: Date.now() + 12 * 3600e3 });
      const secure = req.headers['x-forwarded-proto'] === 'https' ? '; Secure' : '';
      return go('/', { 'Set-Cookie': `sid=${id}; HttpOnly; SameSite=Strict; Path=/${secure}` });
    }
    if (url === '/logout') { sessions.delete(sid); return page(`<script>['madarsa','madarsa_auth','madarsa_pay','srv_base','srv_user'].forEach(k=>localStorage.removeItem(k));sessionStorage.clear();location.replace('/')</script>`); }
    if (url === '/' || url === '/index.html') {
      if (!me) return page(loginPage({ setup: !count() && !env.RENDER }));
      const p = appPage(), accept = String(req.headers['accept-encoding'] || '');
      const enc = /\bbr\b/.test(accept) ? 'br' : /\bgzip\b/.test(accept) ? 'gzip' : '';
      const head = { 'Cache-Control': 'private, no-cache', ETag: p.tag, Vary: 'Accept-Encoding, Cookie' };
      if (req.headers['if-none-match'] === p.tag) return send(res, 304, '', 'text/html', head);
      return send(res, 200, enc === 'br' ? p.br : enc ? p.gz : p.raw, 'text/html', enc ? { ...head, 'Content-Encoding': enc } : head);
    }
    if (!me) return send(res, 401, { error: 'login' });
    if (url === '/poster.jpg') return send(res, 200, fs.readFileSync(path.join(__dirname, 'public', 'poster.jpg')), 'image/jpeg', { 'Cache-Control': 'private, max-age=86400' });
    if (url === '/boot.js' || url === '/sync.js' || url === '/gtech.js') return send(res, 200, fs.readFileSync(path.join(__dirname, 'public', url.slice(1))), 'text/javascript');
    const mine = req.headers['x-app'] === '1';
    const who = { id: me.id, name: me.name, role: me.role, cls: me.cls, ai: !!env.ANTHROPIC_API_KEY };
    const json = body => {
      const t = JSON.stringify(body);
      return t.length > 2000 && /\bgzip\b/.test(req.headers['accept-encoding'] || '')
        ? send(res, 200, zlib.gzipSync(t), 'application/json', { 'Content-Encoding': 'gzip' }) : send(res, 200, t);
    };
    if (url === '/api/data' && req.method === 'GET') {
      const rev = latest().rev;
      if (new URLSearchParams(req.url.split('?')[1]).get('rev') === String(rev)) return json({ me: who, rev, same: true });
      return json({ me: who, rev, data: view(load(), me) });
    }
    if (url === '/api/data' && req.method === 'POST' && mine) {
      const { changes } = JSON.parse(await read(req, 30e6));
      const store = load(), r = apply(store, me, changes);
      if (r.changed) tx(() => commit(store, me, r.log));
      return json({ me: who, rev: latest().rev, data: view(store, me), denied: r.denied });
    }
    if (url === '/api/ask' && req.method === 'POST' && mine) {
      const { text } = JSON.parse(await read(req, 4000));
      const said = String(text || '').trim().slice(0, 600), short = said.toLowerCase().replace(/[.!?۔؟،,]+/g, '').trim();
      // "haan / nahin" AI ke paas nahin jata: sirf user ki apni haan se save hota hai
      if (ses.pending) {
        const token = ses.pending; ses.pending = '';
        if (YES.test(short) || NO.test(short)) {
          const r = confirm(me, token, YES.test(short));
          ses.note = 'پچھلی تجویز: ' + r.text;
          return json({ type: 'done', ...r });
        }
        db.prepare('DELETE FROM ops WHERE token=? AND result IS NULL').run(token);
        ses.note = 'پچھلی تجویز محفوظ نہیں ہوئی۔ صارف نے نئی بات کہی ہے۔';
      }
      if (!env.ANTHROPIC_API_KEY) { // AI key ke baghair: Roman Urdu / English
        const out = madadgar.parse(said, view(load(), me).db, me, ses);
        if (out.type !== 'confirm') return json(out);
        const b = agent.build(load(), me, out.changes);
        if (b.error) return json({ type: 'answer', text: b.error });
        return json({ type: 'confirm', text: out.text, warn: b.warns.join(' '), token: (ses.pending = newOp(me, out.changes, b.warns)) });
      }
      if (ses.busy) return json({ type: 'answer', text: 'ایک لمحہ، پچھلی بات پر کام ہو رہا ہے۔' });
      ses.busy = true;
      try {
        const out = await agent.chat(ses, load(), me, said, env);
        const reply = { type: 'answer', text: out.text || 'ٹھیک ہے۔', actions: out.actions };
        if (out.changes.length) Object.assign(reply, { type: 'confirm', lines: out.lines, warn: out.warns.join(' '), token: (ses.pending = newOp(me, out.changes, out.warns)) });
        audit(me, 'ai', '', '', undefined, { said });
        return json(reply);
      } catch (e) {
        console.error(e.message);
        const why = e.status === 401 ? 'AI key ghalat hai.' : e.status === 429 ? 'AI ki limit poori ho gayi, thora ruk kar.' : e.status === 400 ? 'AI request rad hui (account mein credit aur model ka naam check karein).' : 'AI tak baat nahin pahunchi, internet check karein.';
        return json({ type: 'answer', text: why + ' Kuch save nahin hua.' });
      } finally { ses.busy = false; }
    }
    if (url === '/api/confirm' && req.method === 'POST' && mine) {
      const { token, yes } = JSON.parse(await read(req, 2000));
      const r = confirm(me, token, !!yes);
      if (ses.pending === token) ses.pending = '';
      ses.note = 'پچھلی تجویز: ' + r.text;
      return json(r);
    }
    if (url === '/api/tts' && req.method === 'POST' && mine) {
      if (!env.ELEVENLABS_API_KEY) return send(res, 503, { error: 'Awaz ke liye .env mein ELEVENLABS_API_KEY daalein.' });
      const { text } = JSON.parse(await read(req, 8000));
      try {
        const r = await fetch(`${env.TTS_BASE_URL || 'https://api.elevenlabs.io'}/v1/text-to-speech/${encodeURIComponent(VOICE())}?output_format=mp3_44100_128`, {
          method: 'POST', signal: AbortSignal.timeout(30000), headers: { 'content-type': 'application/json', 'xi-api-key': env.ELEVENLABS_API_KEY },
          body: JSON.stringify({ text: String(text || '').slice(0, 1000), model_id: env.ELEVENLABS_MODEL || 'eleven_v3' }) });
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
      setAccount(me.name, me.role, me.cls, p);
      kick(me.id, sid); audit(me, 'password');
      return go('/users');
    }
    if (['/users', '/users/delete', '/backup.json', '/audit', '/restore', '/api/restore'].includes(url) && me.role !== 'principal') return text(403, 'Ijazat nahin');
    if (url === '/backup.json') return send(res, 200, latest().json || '{}', 'application/json', { 'Content-Disposition': 'attachment; filename="madarsa-backup.json"' });
    if (url === '/audit') {
      const rows = db.prepare('SELECT * FROM audit ORDER BY id DESC LIMIT 300').all().map(a => `<tr><td>${a.at.slice(0, 19).replace('T', ' ')}</td><td>${esc(a.name)}</td><td>${esc(a.action)} ${esc(a.tbl)}</td>
        <td><details><summary>dekhein</summary>Pehle: ${esc(a.before ?? '-')}<br>Baad: ${esc(a.after ?? '-')}</details></td></tr>`).join('');
      return page(html(`<h2>Audit log</h2><p>Aakhri 300 (waqt UTC). <a href="/users">Wapas</a></p><table style="width:100%;font-size:13px;word-break:break-word" border="1" cellpadding="4">${rows}</table>`));
    }
    if (url === '/restore' && req.method === 'POST') {
      const f = await form();
      if (f.get('sure') !== 'HAAN') return text(400, 'Tasdeeq ke liye HAAN likhein. Kuch nahin badla.');
      try { restore(me, fromBackup(f.get('file'))); } catch (e) { return text(400, e.message); }
      return page(html('<h2>Restore ho gaya</h2><a href="/">App kholein</a>'));
    }
    if (url === '/api/restore' && req.method === 'POST' && mine) {
      try { const { data, sure } = JSON.parse(await read(req, 30e6)); if (sure !== 'HAAN') throw new Error('HAAN likhein'); restore(me, JSON.parse(data)); }
      catch (e) { return send(res, 400, { error: e.message }); }
      return send(res, 200, { ok: true });
    }
    if (url === '/users' && req.method === 'POST') {
      const f = await form(), name = (f.get('name') || '').trim(), p = f.get('password') || '', role = f.get('role');
      const old = byName(name);
      if (!name || (!old && p.length < 8) || (p && p.length < 8) || (old?.id === me.id && role !== 'principal')) return text(400, 'Naam, kam az kam 8 harf ka password dein. Apna role nahin badal sakte.');
      setAccount(old?.name || name, role, role === 'teacher' ? f.get('cls') || '' : '', p);
      if (old && old.id !== me.id) kick(old.id); // naye role/password ke saath dobara login
      audit(me, old ? 'user-edit' : 'user-add', 'accounts', name, undefined, { role, cls: f.get('cls') });
      return go('/users');
    }
    if (url === '/users/delete' && req.method === 'POST') {
      const id = Number((await form()).get('id'));
      const gone = db.prepare('SELECT name, role FROM accounts WHERE id=?').get(id);
      if (id !== me.id && gone) { db.prepare('DELETE FROM accounts WHERE id=?').run(id); kick(id); audit(me, 'user-delete', 'accounts', gone.name, gone); }
      return go('/users');
    }
    if ((url === '/api/email' || url === '/api/backup-email') && req.method === 'POST' && mine) {
      if (me.role === 'teacher' || (url === '/api/backup-email' && me.role !== 'principal')) return send(res, 403, { error: 'Ijazat nahin' });
      if (!gmailOn()) return send(res, 503, { error: 'Gmail set nahin. GMAIL_USER aur GMAIL_APP_PASSWORD daalein.' });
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
  } catch (e) { console.error(e.message); if (!res.headersSent) send(res, 400, { error: 'bad request' }); }
}).listen(PORT, HOST, () => console.log(`Chal gaya: http://localhost:${PORT}`));
