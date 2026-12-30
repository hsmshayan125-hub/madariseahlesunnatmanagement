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
  assert.match(first.text, /Admin/); assert.doesNotMatch(first.text, /Mohtamim/i, 'login page par Mohtamim na likha ho'); assert.equal(first.head.get('x-app'), null);
  for (const h of ['content-security-policy', 'x-content-type-options', 'x-frame-options', 'referrer-policy', 'permissions-policy']) assert.ok(first.head.get(h), h);
  assert.equal((await c.get('/healthz')).json.ok, true); assert.match((await c.get('/robots.txt')).text, /Disallow: \//); assert.equal((await c.get('/sw.js')).code, 200);
  assert.ok(first.text.length < 4e4, 'login page halka: ' + first.text.length); for (const m of ['logo', 'icon']) { const x = new RegExp(`/${m}\\.png\\?v=\\w+`).exec(first.text); assert.ok(x, m); const r = await c.get(x[0]); assert.equal(r.code, 200, m); assert.match(r.head.get('cache-control'), /immutable/); assert.match(r.head.get('content-type'), /^image\/png/); }
  for (const u of ['/api/data', '/plus.js', '/app.js', '/pages.js', '/portal.js', '/m/logo.png', '/api/users', '/api/madaris', '/api/jaiza', '/api/register', '/api/mera', '/p/abc.jpeg', '/khazana.js', '/backup.json', '/audit', '/data/madarsa.db', '/../server.js', '/.env']) assert.equal((await c.get(u)).code, 401, u);
  assert.equal(await c.login('admin', p, { 'accept-language': '' }), 403, 'program'); assert.equal(await c.login('admin', p, { origin: 'https://bura.example' }), 403, 'doosri site');
  assert.equal(await c.login('admin', p), 303);
  const page = await c.get('/'), tag = page.head.get('etag');
  for (const f of ['boot', 'app', 'sync', 'gtech', 'pages', 'portal', 'plus']) { const m = new RegExp(`<script src="(/${f}\\.js\\?v=\\w+)"`).exec(page.text); assert.ok(m, f); const r = await c.get(m[1]); assert.equal(r.code, 200); assert.match(r.head.get('cache-control'), /immutable/); assert.equal((await c.get(m[1], { 'if-none-match': r.head.get('etag') })).code, 304); }
  assert.ok(page.text.length < 6e5, 'page halka rahe: ' + page.text.length); assert.doesNotMatch(page.text, /\/m\/[\w-]+\.\w+(?!\?v=|\w)/, 'har file ke saath nishan');
  const files = [...new Set([...page.text.matchAll(/\/m\/[\w-]+\.\w+\?v=\w+/g)].map(m => m[0]))]; assert.ok(files.length >= 8, files.join()); const video = files.find(x => x.includes('iv-en.mp4'));
  for (const x of files) { const r = await c.get(x); assert.equal(r.code, 200, x); assert.match(r.head.get('cache-control'), /immutable/); assert.equal((await client(s).get(x)).code, 401, 'login ke baghair nahin: ' + x); }
  const bit = await c.get(video, { range: 'bytes=100-199' }), n = Number(bit.head.get('content-range').split('/')[1]); assert.equal(bit.code, 206); assert.equal(bit.head.get('content-length') ?? '100', '100'); assert.match(bit.head.get('content-range'), /^bytes 100-199\//); assert.match(bit.head.get('content-type'), /^video\/mp4/);
  assert.equal((await c.get(video, { range: 'bytes=0-' })).head.get('content-range'), `bytes 0-${n - 1}/${n}`); assert.equal((await c.get(video, { range: `bytes=${n + 5}-` })).code, 416); assert.equal((await c.get('/m/nahin.png')).code, 404);
  assert.match(page.text, /const ROLE=\{"director":"Admin Director"/); assert.equal(page.head.get('x-app'), '1'); assert.equal((await c.get('/', { 'if-none-match': tag })).code, 304);
  assert.equal((await c.get('/', { 'accept-encoding': 'br' })).head.get('content-encoding'), 'br');
  const d = await c.data(); assert.equal((await c.get(`/api/data?rev=${d.rev}&mid=1`)).json.same, true); assert.equal((await c.get(`/api/data?rev=${d.rev}&mid=2`)).json.same, undefined);
  assert.equal((await c.post('/api/data', { changes: {} }, { 'x-app': '' })).code, 404); assert.equal((await c.post('/api/data', '{adhoora')).code, 400); assert.equal((await c.post('/api/data', { changes: {} }, { 'sec-fetch-site': 'cross-site' })).code, 403);
  assert.equal(look(dir, x => x.prepare('SELECT COUNT(*) n FROM sessions WHERE id=?').get(c.cookie.slice(4)).n), 0, 'asal cookie database mein nahin');
  await s.kill(); s = await start(dir); c.at = s; assert.equal((await c.get('/api/data')).code, 200, 'server dobara chalne par bhi login');
  assert.equal((await c.get('/api/sehat')).json.err, 0);
  const x = client(s); for (let i = 0; i < 5; i++) assert.equal(await x.login('admin', 'ghalat-lafz'), 401); assert.equal(await x.login('admin', p), 429, 'password andaze rokna');
  await c.post('/password', new URLSearchParams({ old: p, password: p + '9' }).toString()); assert.equal((await c.data()).me.role, 'director', 'password badalne se ohda na badle');
  assert.equal((await c.get('/logout')).code, 200); assert.equal((await c.get('/api/data')).code, 401);
});

test('bijli jana: jo save hua woh hamesha mojood', async t => {
  const dir = folder(), p = pass(); oldDatabase(dir, [['admin', 'principal', '', p]]); let s = await start(dir); t.after(() => s.kill('SIGKILL'));
  const c = client(s); await c.login('admin', p); const done = []; let id = 1000;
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
  const c = client(s); await c.login('admin', p); await Promise.all(Array.from({ length: 60 }, (_, i) => c.save('homework', [{ id: 5000 + i, c: 'Hifz', d: 'x' }])));
  assert.equal((await c.data()).data.db.homework.filter(x => x.id >= 5000).length, 60); assert.ok((await c.get('/api/versions')).json.list.length <= 30);
});

test('backup wapas lane ki mashq', async t => {
  const dir = folder(), p = pass(); oldDatabase(dir, [['admin', 'principal', '', p]]); const s = await start(dir); t.after(() => s.kill());
  const c = client(s); await c.login('admin', p); const good = (await c.get('/backup.json')).text, rev = (await c.data()).rev, now = async () => (await c.data()).data.db;
  assert.deepEqual(JSON.parse(good), STORE());
  const ruin = async () => { await c.save('students', [], ['1', '2']); await c.save('accounts', [], ['7']); assert.equal((await now()).students.length, 0); };
  await ruin(); assert.equal((await c.post('/api/versions', { rev, mid: 2 })).code, 404); assert.equal((await c.post('/api/versions', { rev, mid: 1 })).code, 200); assert.deepEqual((await now()).students, STORE().db.students, 'purana version');
  await ruin(); assert.equal((await c.post('/api/restore', { data: good, sure: 'nahin' })).code, 400); const t0 = Date.now(); assert.equal((await c.post('/api/restore', { data: good, sure: 'HAAN' })).code, 200); assert.deepEqual((await now()).accounts, STORE().db.accounts, 'file se'); console.log(`file se wapas: ${Date.now() - t0} ms`);
  await ruin(); const file = fs.readdirSync(path.join(dir, 'backups')).find(f => f.startsWith('madarsa-')); assert.equal((await c.post('/restore', new URLSearchParams({ file, sure: 'HAAN' }).toString())).code, 200); assert.deepEqual((await now()).students, STORE().db.students, 'rozana copy se');
  for (const bad of ['{}', '{"db":5}', 'kuch bhi', '{"db":{"students":"x"}}']) assert.equal((await c.post('/api/restore', { data: bad, sure: 'HAAN' })).code, 400, bad); assert.equal((await now()).students.length, 2);
  assert.equal((await c.post('/restore', new URLSearchParams({ file: '../madarsa.db', sure: 'HAAN' }).toString())).code, 400, 'bahar ki file nahin'); assert.ok(fs.readdirSync(path.join(dir, 'backups')).some(f => f.startsWith('pehle-restore-')));
  // doosre madrase ka restore pehle ko na chhue
  const id = (await c.post('/api/madaris', { name: 'Madrasa Do' })).json.id; await c.open(id); assert.equal((await c.post('/api/restore', { data: good, sure: 'HAAN' })).code, 200); assert.equal((await c.data()).data.auth.n, 'Madrasa Do'); await c.save('students', [], ['1']); await c.open(1); assert.equal((await now()).students.length, 2);
});
