// Bharosa: achanak band hona, backup wapas lana, ek saath likhna, hifazat ke headers aur tez khulna
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('fs'), path = require('path');
const { start, client, folder, pass, oldDatabase, look, STORE } = require('./madad');
const { goodPhoto, clean } = require('../access');
const wait = ms => new Promise(r => setTimeout(r, ms));

test('tasveer sirf asli tasveer', () => {
  const b64 = (type, bytes) => `data:image/${type};base64,` + Buffer.from(bytes).toString('base64');
  assert.ok(goodPhoto(b64('jpeg', [255, 216, 255, 224, ...Array(40).fill(1)]))); assert.ok(goodPhoto(b64('png', [137, 80, 78, 71, 13, 10, 26, 10, ...Array(40).fill(1)])));
  for (const bad of [b64('jpeg', Buffer.from('<script>alert(1)</script> lamba matn')), b64('png', Buffer.from('MZ program file ka shuru hissa')), 'data:image/svg+xml;base64,PHN2Zz4=', 'data:text/html;base64,PGI+', 'https://example.com/a.jpg', b64('jpeg', [255, 216, 255, ...Array(500000).fill(1)]), 'data:image/jpeg;base64,/9j/" onerror="x']) assert.equal(goodPhoto(bad), false, bad.slice(0, 40));
  assert.equal(/[<>"']/.test(JSON.stringify(clean({ a: ['<img src=x onerror="1">'] })).replace(/^\{"a":\["|"\]\}$/g, '')), false);
});

test('page, headers aur hadd', async t => {
  const dir = folder(), p = pass(); oldDatabase(dir, [['admin', 'principal', '', p]]); let s = await start(dir); t.after(() => s.kill());
  const c = client(s), first = await c.get('/');
  assert.match(first.text, /Admin/); assert.match(first.text, /Create account/); assert.doesNotMatch(first.text, /Mohtamim/i, 'login page par Mohtamim na likha ho'); assert.equal(first.head.get('x-app'), null);
  for (const h of ['content-security-policy', 'x-content-type-options', 'x-frame-options', 'referrer-policy', 'permissions-policy']) assert.ok(first.head.get(h), h);
  assert.equal((await c.get('/healthz')).json.ok, true); assert.match((await c.get('/robots.txt')).text, /Disallow: \//); assert.equal((await c.get('/sw.js')).code, 200);
  assert.ok(first.text.length < 4e4, 'login page halka: ' + first.text.length); for (const m of ['logo\\.png\\?v=\\w+', 'naya/[a-f0-9]{12}/markaz\\.png']) { const x = new RegExp('/' + m).exec(first.text); assert.ok(x, m); const r = await c.get(x[0]); assert.equal(r.code, 200, m); assert.match(r.head.get('cache-control'), /immutable/); assert.match(r.head.get('content-type'), /^image\/png/); }
  for (const u of ['/api/data', '/plus.js', '/portal.js', '/safhe.js', '/api/bache?id=1', '/api/madaris/amla?role=nazim', '/api/log', '/m/logo.png', '/api/users', '/api/madaris', '/api/jaiza', '/api/register', '/api/mera', '/p/abc.jpeg', '/khazana.js', '/backup.json', '/audit', '/data/madarsa.db', '/../server.js', '/.env']) assert.equal((await c.get(u)).code, 401, u);
  assert.equal(await c.login('admin', p, { 'accept-language': '' }), 403, 'program'); assert.equal(await c.login('admin', p, { origin: 'https://bura.example' }), 403, 'doosri site');
  assert.equal(await c.login('admin', p), 303);
  // "admin" naam se pehli dafa: app se pehle apna email aur naya password
  const qadam = await c.get('/'); assert.match(qadam.text, /action="\/mera-email"/); assert.equal(qadam.head.get('x-app'), null);
  const np = pass(), r0 = await c.post('/mera-email', new URLSearchParams({ full: 'Bara Admin', email: 'bara@imtihan.pk', password: np, again: np }).toString()); assert.equal(r0.code, 303, r0.text); c.cookie = /sid=[a-f0-9]+/.exec(r0.head.get('set-cookie'))[0];
  const page = await c.get('/'), tag = page.head.get('etag');
  // har safhe ka apna pata: login ke baad app, us se pehle login page
  for (const u of ['/portal', '/portal/madaris', '/portal/madaris/1/students', '/portal/account/two-step']) { const r = await c.get(u), x = await client(s).get(u); assert.deepEqual([r.code, r.head.get('etag'), r.head.get('x-app')], [200, tag, '1'], u); assert.deepEqual([x.code, x.head.get('x-app')], [200, null], u); assert.match(x.text, /action="\/login"/); }
  for (const u of ['/portal/a.js', '/portal/%3Cb%3E', '/portalx', '/portal/1/2/3/4/5/6/7']) assert.notEqual((await c.get(u)).head.get('x-app'), '1', u);
  for (const f of ['boot', 'sync', 'gtech', 'portal', 'safhe', 'plus']) { const m = new RegExp(`<script src="(/${f}\\.js\\?v=\\w+)"`).exec(page.text); assert.ok(m, f); const r = await c.get(m[1]); assert.equal(r.code, 200); assert.match(r.head.get('cache-control'), /immutable/); assert.equal((await c.get(m[1], { 'if-none-match': r.head.get('etag') })).code, 304); }
  assert.ok(page.text.length < 6e5, 'page halka rahe: ' + page.text.length); assert.doesNotMatch(page.text, /\/m\/[\w-]+\.\w+(?!\?v=|\w)/, 'har file ke saath nishan');
  const files = [...new Set([...page.text.matchAll(/\/m\/[\w-]+\.\w+\?v=\w+/g)].map(m => m[0]))]; assert.ok(files.length >= 8, files.join()); const video = files.find(x => x.includes('iv-en.mp4'));
  for (const x of files) { const r = await c.get(x); assert.equal(r.code, 200, x); assert.match(r.head.get('cache-control'), /immutable/); assert.equal((await client(s).get(x)).code, 401, 'login ke baghair nahin: ' + x); }
  const bit = await c.get(video, { range: 'bytes=100-199' }), size = Number(bit.head.get('content-range').split('/')[1]); assert.equal(bit.code, 206); assert.equal(bit.head.get('content-length') ?? '100', '100'); assert.match(bit.head.get('content-range'), /^bytes 100-199\//); assert.match(bit.head.get('content-type'), /^video\/mp4/);
  assert.equal((await c.get(video, { range: 'bytes=0-' })).head.get('content-range'), `bytes 0-${size - 1}/${size}`); assert.equal((await c.get(video, { range: `bytes=${size + 5}-` })).code, 416); assert.equal((await c.get('/m/nahin.png')).code, 404);
  assert.match(page.text, /const ROLE=\{"director":"Admin Director"/); assert.equal(page.head.get('x-app'), '1'); assert.equal((await c.get('/', { 'if-none-match': tag })).code, 304);
  assert.equal((await c.get('/', { 'accept-encoding': 'br' })).head.get('content-encoding'), 'br');
  const d = await c.data(); assert.equal((await c.get(`/api/data?rev=${d.rev}&mid=0`)).json.same, true); assert.equal((await c.get(`/api/data?rev=${d.rev}&mid=2`)).json.same, undefined);
  const n = await c.naib(), v = await n.data(); assert.equal((await n.get(`/api/data?rev=${v.rev}&mid=1`)).json.same, true); assert.equal((await n.get(`/api/data?rev=${v.rev}&mid=2`)).json.same, undefined);
  assert.equal((await c.post('/api/data', { changes: {} }, { 'x-app': '' })).code, 404); assert.equal((await c.post('/api/data', '{adhoora')).code, 400); assert.equal((await c.post('/api/data', { changes: {} }, { 'sec-fetch-site': 'cross-site' })).code, 403);
  assert.equal(look(dir, x => x.prepare('SELECT COUNT(*) n FROM sessions WHERE id=?').get(c.cookie.slice(4)).n), 0, 'asal cookie database mein nahin');
  await s.kill(); s = await start(dir); c.at = s; assert.equal((await c.get('/api/data')).code, 200, 'server dobara chalne par bhi login');
  assert.equal((await c.get('/api/sehat?mid=1')).json.err, 0);
  const x = client(s); for (let i = 0; i < 3; i++) assert.equal(await x.login('admin', 'ghalat-lafz'), 401); assert.equal(await x.login('admin', p), 429, 'password andaze rokna');
  await c.post('/password', new URLSearchParams({ old: p, password: p + '9' }).toString()); assert.equal((await c.data()).me.role, 'director', 'password badalne se ohda na badle');
  assert.equal((await c.get('/logout')).code, 200); assert.equal((await c.get('/api/data')).code, 401);
});

test('bijli jana: jo save hua woh hamesha mojood', async t => {
  const dir = folder(), p = pass(); oldDatabase(dir, [['admin', 'principal', '', p]]); let s = await start(dir); t.after(() => s.kill('SIGKILL'));
  const top = client(s); await top.login('admin', p); const c = await top.naib(), done = []; let id = 1000;
  for (let round = 0; round < 6; round++) {
    let on = true; const write = async () => { while (on) { const n = id++; try { const r = await c.save('students', [{ id: n, name: 'Bacha ' + n, cls: 'Hifz' }]); if (r?.denied === 0) done.push(n); } catch { return; } } };
    const jobs = [write(), write(), write()]; await wait(150 + round * 90); on = round % 2 === 0; await s.kill('SIGKILL'); on = false; await Promise.all(jobs);
    const t0 = Date.now(); c.at = s = await start(dir); const ms = Date.now() - t0;
    assert.equal(look(dir, d => d.prepare('PRAGMA integrity_check').get().integrity_check), 'ok');
    const have = new Set((await c.data()).data.db.students.map(x => x.id)); assert.deepEqual(done.filter(n => !have.has(n)), [], `daur ${round}`); console.log(`daur ${round + 1}: ${done.length} save, 0 zaya, ${ms} ms mein wapas`);
  }
  assert.ok(done.length > 20, 'kaafi likha gaya');
  assert.equal(await s.kill('SIGTERM'), 0, 'deploy par saaf band');
});

test('ek saath likhna: kisi ka kaam zaya nahin', async t => {
  const dir = folder(), p = pass(); oldDatabase(dir, [['admin', 'principal', '', p]]); const s = await start(dir); t.after(() => s.kill());
  const top = client(s); await top.login('admin', p); const c = await top.naib(); await Promise.all(Array.from({ length: 60 }, (_, i) => c.save('homework', [{ id: 5000 + i, c: 'Hifz', d: 'x' }])));
  assert.equal((await c.data()).data.db.homework.filter(x => x.id >= 5000).length, 60); const l = (await top.get('/api/versions?mid=1')).json.list.length; assert.ok(l > 0 && l <= 30);
});

test('backup wapas lane ki mashq', async t => {
  const dir = folder(), p = pass(); oldDatabase(dir, [['admin', 'principal', '', p]]); const s = await start(dir); t.after(() => s.kill());
  const c = client(s); await c.login('admin', p); const n = await c.naib(), good = (await c.get('/backup.json?m=1')).text, rev = (await n.data()).rev, now = async () => (await n.data()).data.db; // n indraj karta hai, c (Admin) wapas lata hai
  assert.deepEqual(JSON.parse(good), STORE());
  const ruin = async () => { await n.save('students', [], ['1', '2']); await n.save('accounts', [], ['7']); assert.equal((await now()).students.length, 0); };
  await ruin(); assert.equal((await c.post('/api/versions', { rev, mid: 2 })).code, 403); assert.equal((await c.post('/api/versions', { rev })).code, 403, 'madrasa bataye baghair nahin'); assert.equal((await c.post('/api/versions', { rev: 99999, mid: 1 })).code, 404); assert.equal((await c.post('/api/versions', { rev, mid: 1 })).code, 200); assert.deepEqual((await now()).students, STORE().db.students, 'purana version');
  await ruin(); for (const x of [{ sure: 'nahin', m: 1 }, { sure: 'HAAN' }, { sure: 'HAAN', m: 9 }]) assert.equal((await c.post('/api/restore', { data: good, ...x })).code, 400); assert.equal((await n.post('/api/restore', { data: good, sure: 'HAAN', m: 1 })).code, 403); const t0 = Date.now(); assert.equal((await c.post('/api/restore', { data: good, sure: 'HAAN', m: 1 })).code, 200); assert.deepEqual((await now()).accounts, STORE().db.accounts, 'file se'); console.log(`file se wapas: ${Date.now() - t0} ms`);
  await ruin(); const file = fs.readdirSync(path.join(dir, 'backups')).find(f => f.startsWith('madarsa-')); assert.equal((await c.post('/restore', new URLSearchParams({ file, sure: 'HAAN', m: 1 }).toString())).code, 200); assert.deepEqual((await now()).students, STORE().db.students, 'rozana copy se');
  for (const bad of ['{}', '{"db":5}', 'kuch bhi', '{"db":{"students":"x"}}']) assert.equal((await c.post('/api/restore', { data: bad, sure: 'HAAN', m: 1 })).code, 400, bad); assert.equal((await now()).students.length, 2);
  assert.equal((await c.post('/restore', new URLSearchParams({ file: '../madarsa.db', sure: 'HAAN', m: 1 }).toString())).code, 400, 'bahar ki file nahin'); assert.ok(fs.readdirSync(path.join(dir, 'backups')).some(f => f.startsWith('pehle-restore-')));
  // doosre madrase ka restore pehle ko na chhue
  const id = (await c.post('/api/madaris', { name: 'Madrasa Do' })).json.id, two = await c.naib(id); assert.equal((await c.post('/api/restore', { data: good, sure: 'HAAN', m: id })).code, 200); const d = (await two.data()).data; assert.deepEqual([d.auth.n, d.db.students.length], ['Madrasa Do', 2]); await two.save('students', [], ['1']); assert.equal((await now()).students.length, 2);
});
test('naya design ki files: login ke baghair khulti hain, aur kuch nahin khulta', async () => {
  const s = await start(folder(), { APP_PASSWORD: pass() }), x = client(s), page = await x.get('/'), dir = /\/naya\/[a-f0-9]{12}\//.exec(page.text)?.[0]; assert.ok(dir);
  const files = fs.readdirSync(path.join(__dirname, '..', 'public', 'naya')); assert.ok(files.length > 10);
  for (const f of files) { const r = await x.get(dir + f); if (f.endsWith('.txt')) { assert.equal(r.code, 404, f); continue; } assert.equal(r.code, 200, f); assert.match(r.head.get('cache-control'), /immutable/, f); }
  for (const u of [dir + '../server.js', dir + '..%2fserver.js', dir + 'nahin.js', '/naya/', '/naya/home.js', '/naya.js', '/naya.css']) { const r = await x.get(u); assert.ok([401, 404].includes(r.code), u + ' ' + r.code); assert.doesNotMatch(r.text, /require\(|R\.cattend/); }
  assert.match(page.text, /id="v-home"/, 'home page sirf seedhe pate par'); assert.doesNotMatch((await x.get('/portal/students')).text, /id="v-home"/);
  assert.equal(await s.kill(), 0);
});

test('DATA_RESET: pehle copy, phir sab khali; Admin ka account rehta hai; aik lafz aik hi dafa', async t => {
  const dir = folder(), boss = pass(), pw = pass(); oldDatabase(dir, [['admin', 'principal', '', boss]]); let s = await start(dir); t.after(() => s.kill()); let c = client(s); await c.login('admin', boss);
  const two = (await c.post('/api/madaris', { name: 'Doosra Madrasa' })).json.id; for (const mid of [1, two]) await c.post('/api/users', { name: 'Nazim ' + mid, login: `n${mid}@r.pk`, role: 'nazim', password: pw, mid }); const n = await c.naib(1); await n.save('students', [{ id: 77, name: 'Purana Bacha', cls: 'Hifz' }]); const rev = (await n.data()).rev; await s.kill();
  const ginti = f => look(dir, d => ['accounts', 'madaris', 'rishte', 'rows', 'undo', 'photos', 'sessions', 'idare'].map(t => d.prepare(`SELECT COUNT(*) n FROM ${t}`).get().n), f);
  const pehle = ginti(); assert.ok(pehle[0] > 3 && pehle[1] === 2 && pehle[3] > 0);
  s = await start(dir, { DATA_RESET: 'naya-1' }); assert.match(s.log(), /DATA_RESET naya-1: sara data naya/); assert.match(s.log(), /Data: 1 madaris, 1 account \(director 1\), Nazim ke khule link 0; indraj: koi nahin/); assert.doesNotMatch(s.log(), /Purana Bacha|Nazim 1|r\.pk/, 'Logs mein koi naam nahin');
  assert.deepEqual(ginti(), [1, 1, 1, 0, 0, 0, 0, 1]); assert.deepEqual(ginti('backups/pehle-reset-naya-1.db'), pehle, 'poori purani copy mehfooz');
  c = client(s); assert.equal(await c.login('admin', boss), 303, 'Admin ka login wahi'); assert.equal((await client(s).post('/login', new URLSearchParams({ name: 'n1@r.pk', password: pw }).toString(), { 'content-type': 'application/x-www-form-urlencoded' })).code, 200, 'purana account nahin raha: naya banta hai'); const l = (await c.get('/api/madaris')).json.list; assert.deepEqual([l.length, l[0].students, l[0].income, l[0].log.qari.length, l[0].log.nazim.length], [1, 0, 0, 0, 0]);
  const k = await c.naib(1); assert.ok((await k.data()).rev > rev, 'purani copy wali device khud naya data leti hai'); await k.save('students', [{ id: 1, name: 'Naya Bacha', cls: 'Hifz' }]); await s.kill();
  s = await start(dir, { DATA_RESET: 'naya-1' }); assert.doesNotMatch(s.log(), /sara data naya/); assert.match(s.log(), /students 1/, 'dobara deploy par kuch nahin mitta');
});
