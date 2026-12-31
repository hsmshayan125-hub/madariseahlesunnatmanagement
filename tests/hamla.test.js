// Hamla: bahar wala jo darwaze aazmata hai. Har naye safhe ya API ke baad yeh test khud chalta hai.
const { test } = require('node:test'), assert = require('node:assert/strict'), { DatabaseSync } = require('node:sqlite'), path = require('path'), fs = require('fs'), net = require('net');
const { start, client, folder, pass } = require('./madad');
const raw = (port, text) => new Promise(ok => { let s = ''; const c = net.connect(port, '127.0.0.1', () => c.write(text)); c.on('data', d => { s += d; }); c.on('close', () => ok(s)); c.on('error', () => ok(s)); setTimeout(() => c.destroy(), 1500).unref(); });

test('ajnabi ke liye sab band', async () => {
  const dir = folder(), p = pass(), s = await start(dir, { APP_PASSWORD: p }), x = client(s);
  for (const u of ['/.env', '/.git/config', '/server.js', '/access.js', '/package.json', '/madarsa.db', '/data/madarsa.db', '/backups/', '/public/index.html', '/%2e%2e/server.js', '/..%2f.env', '/m/../../server.js', '/p/../server.js', '/portal.js', '/suhulat.js']) { const r = await x.get(u); assert.ok([401, 404].includes(r.code), u + ' ' + r.code); assert.doesNotMatch(r.text, /require\(|DatabaseSync/); }
  for (const t of ['GET /../../etc/passwd HTTP/1.1\r\nHost: x\r\nConnection: close\r\n\r\n', 'GET //server.js HTTP/1.1\r\nHost: x\r\nConnection: close\r\n\r\n']) { const r = await raw(s.port, t); assert.match(r, /^HTTP\/1\.1 40[014]/); assert.doesNotMatch(r, /root:|require\(/); }
  // server ka har /api pata code mein se khud nikalta hai: naya API bhi yahin pakra jaye ga
  const src = fs.readFileSync(path.join(__dirname, '..', 'server.js'), 'utf8'), api = [...new Set([...src.matchAll(/'(\/api\/[\w/-]+|\/backup\.json|\/audit|\/users|\/restore|\/signout-all|\/password)'/g)].map(m => m[1]))];
  assert.ok(api.length > 20); for (const u of api) { assert.equal((await x.get(u)).code, 401, 'GET ' + u); assert.equal((await x.post(u, {})).code, 401, 'POST ' + u); }
  // mojood aur na-mojood naam ka jawab bilkul aik jaisa
  const body = async n => { const c = client(s); const r = await c.call('POST', '/login', new URLSearchParams({ name: n, password: 'ghalat-lafz-1' }).toString(), { 'content-type': 'application/x-www-form-urlencoded' }); return [r.code, r.text.replaceAll(n, '')].join(); };
  assert.equal(await body('admin'), await body('koi-nahin@x.pk'));
  const h = (await x.get('/')).head; for (const k of ['content-security-policy', 'x-content-type-options', 'x-frame-options', 'referrer-policy', 'permissions-policy']) assert.ok(h.get(k), k);
  assert.equal(await s.kill(), 0);
});

test('3 dafa ghalat password: 30 second ruko', async () => {
  const p = pass(), s = await start(folder(), { APP_PASSWORD: p }), x = client(s);
  for (let i = 0; i < 3; i++) assert.equal(await x.login('admin', 'ghalat-' + i), 401);
  const r = await x.call('POST', '/login', new URLSearchParams({ name: 'admin', password: p }).toString(), { 'content-type': 'application/x-www-form-urlencoded' }); assert.equal(r.code, 429); assert.match(r.text, /id="ruko"/);
  await new Promise(f => setTimeout(f, 30500)); assert.equal(await x.login('admin', p), 303, '30 second baad khula'); await s.kill();
});

test('aik device logout, aur record ki zanjeer', async () => {
  const dir = folder(), p = pass(), s = await start(dir, { APP_PASSWORD: p }), a = client(s), b = client(s); await a.login('admin', p); await b.login('admin', p);
  const n = await a.naib(), l = (await a.get('/api/mera')).json.list, d = l.find(x => !x.now); assert.ok(d.id && !JSON.stringify(l).includes(b.cookie.slice(4)), 'asal cookie bahar nahin');
  assert.equal((await n.post('/api/mera', { act: 'out1', id: d.id })).code, 400, 'doosre ka login koi nahin nikal sakta'); assert.equal((await b.get('/api/mera')).code, 200);
  assert.equal((await a.post('/api/mera', { act: 'out1', id: d.id })).code, 200); assert.equal((await b.get('/api/mera')).code, 401); assert.equal((await a.get('/api/mera')).code, 200);
  await n.save('classes', ['Hifz A']); let c = (await a.get('/api/log?p=0')).json.chain; assert.ok(c.ok && c.n > 4); assert.equal((await n.get('/api/log?p=0')).code, 403);
  const db = new DatabaseSync(path.join(dir, 'madarsa.db')); db.exec("UPDATE audit SET name='koi aur' WHERE id=3"); c = (await a.get('/api/log?p=0')).json.chain; assert.equal(c.ok, false, 'chupke se badla hua record pakra gaya'); db.close(); await s.kill();
});
