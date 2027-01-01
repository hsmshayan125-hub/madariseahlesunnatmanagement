// Khud bana hua account: login page se banta hai, manzoori ke baghair kuch nahin khulta
const { test } = require('node:test'), assert = require('node:assert/strict'), { start, client, folder, pass } = require('./madad');
const sign = async (c, o = {}) => { const r = await c.call('POST', '/khud', new URLSearchParams({ name: 'Abdul Kareem', login: '0300 5551234', role: 'teacher', mid: '1', password: 'sabz7darya', ...o }).toString(), { 'content-type': 'application/x-www-form-urlencoded' }); const k = /naya=[a-f0-9]+/.exec(r.head.get('set-cookie') || ''); if (k) c.cookie = k[0]; return r; };

test('khud account aur manzoori', async t => {
  const p = pass(), s = await start(folder(), { APP_PASSWORD: p }); t.after(() => s.kill()); const a = client(s), q = client(s), x = client(s); await a.login('admin', p); const n = await a.naib(); await n.save('classes', ['Hifz A']);
  const kn = pass(), key = (await a.post('/api/users', { name: 'Nazim Sahab', login: 'nz@imtihan.pk', role: 'nazim', mid: 1 })).json.key, nz = client(s); assert.equal((await nz.join(key, kn)).code ?? 303, 303);
  assert.match((await q.get('/')).text, /action="\/khud"/);
  for (const [o, w] of [[{ role: 'admin' }, 'bara ohda'], [{ role: 'principal' }, 'idare ka sarbarah'], [{ role: 'director' }, 'director'], [{ mid: '99' }, 'na-mojood madrasa'], [{ password: 'abc' }, 'kamzor password'], [{ login: 'a<b' }, 'ghalat login'], [{ name: 'a' }, 'naam']]) { const r = await sign(q, o); assert.equal(r.code, 400, w); assert.equal(q.cookie, '', w); }
  assert.equal((await q.call('POST', '/khud', 'name=x', { 'sec-fetch-site': 'cross-site' })).code, 403);
  assert.equal((await sign(q)).code, 303); assert.match((await q.get('/')).text, /Manzoori ka intezar/);
  for (const u of ['/api/data', '/api/users', '/api/darkhwast', '/api/mera', '/suhulat.js']) assert.equal((await q.get(u)).code, 401, 'manzoori se pehle band: ' + u);
  // doosre phone se login: wohi intezar wala safha, data nahin
  let r = await x.call('POST', '/login', new URLSearchParams({ name: '0300 5551234', password: 'sabz7darya' }).toString(), { 'content-type': 'application/x-www-form-urlencoded' }); assert.match(r.head.get('set-cookie'), /naya=/); assert.doesNotMatch(r.head.get('set-cookie'), /sid=/);
  q.cookie = /naya=[a-f0-9]+/.exec(r.head.get('set-cookie'))[0];
  assert.equal((await n.get('/api/darkhwast')).code, 403, 'Naib Nazim nahin');
  const l = (await nz.get('/api/darkhwast')).json.list; assert.equal(l.length, 1); assert.deepEqual(l[0].roles, ['teacher']); assert.ok(!('hash' in l[0]));
  assert.equal((await nz.post('/api/darkhwast', { n: l[0].n, act: 'haan', role: 'nazim' })).code, 400, 'maange hue se bara ohda nahin');
  assert.equal((await nz.post('/api/darkhwast', { n: l[0].n, act: 'haan', role: 'teacher', cls: 'Hifz A' })).code, 200); assert.equal((await nz.post('/api/darkhwast', { n: l[0].n, act: 'haan', role: 'teacher' })).code, 400, 'dobara nahin');
  r = await q.get('/'); assert.equal(r.code, 303, 'manzoori ke baad khud andar'); q.cookie = /sid=[a-f0-9]+/.exec(r.head.get('set-cookie'))[0]; assert.match(r.head.get('set-cookie'), /Max-Age=2592000/);
  const d = (await q.get('/api/data')).json; assert.equal(d.me.role, 'teacher'); assert.equal(d.me.cls, 'Hifz A'); assert.equal(await client(s).login('0300 5551234', 'sabz7darya'), 303);
  // Nazim ki darkhwast Nazim ko nahin, Admin ko jati hai
  const y = client(s); await sign(y, { name: 'Doosra Nazim', login: 'dn@imtihan.pk', role: 'nazim' }); assert.equal((await nz.get('/api/darkhwast')).json.list.length, 0);
  let m = (await a.get('/api/darkhwast')).json.list; assert.equal(m.length, 1); assert.equal((await a.post('/api/darkhwast', { n: m[0].n, act: 'nahin' })).code, 200); assert.equal((await y.get('/api/data')).code, 401); assert.match((await y.get('/')).text, /manzoor nahin hui/);
  // kisi aur ki email likh kar us ka account nahin khulta
  const z = client(s); await sign(z, { name: 'Koi Aur', login: 'nz@imtihan.pk', role: 'naib', password: 'chori9karo' }); m = (await a.get('/api/darkhwast')).json.list; await a.post('/api/darkhwast', { n: m[0].n, act: 'haan', role: 'naib' });
  assert.equal(await client(s).login('nz@imtihan.pk', 'chori9karo'), 401); assert.equal((await z.get('/api/data')).code, 401); assert.equal((await nz.get('/api/data')).code, 200);
  assert.equal((await a.get('/api/log?p=0')).json.chain.ok, true);
});
test('doosre madrase ka Nazim nahin dekhta, aur had', async t => {
  const p = pass(), s = await start(folder(), { APP_PASSWORD: p }); t.after(() => s.kill()); const a = client(s); await a.login('admin', p); const id = (await a.post('/api/madaris', { name: 'Doosra Madrasa' })).json.id, kn = pass(), b = client(s);
  await b.join((await a.post('/api/users', { name: 'Nazim Do', login: 'do@imtihan.pk', role: 'nazim', mid: id })).json.key, kn); await sign(client(s)); const n = (await a.get('/api/darkhwast')).json.list[0].n;
  assert.equal((await b.get('/api/darkhwast')).json.list.length, 0); assert.equal((await b.post('/api/darkhwast', { n, act: 'haan', role: 'teacher' })).code, 400); assert.equal((await b.post('/api/darkhwast', { n, act: 'nahin' })).code, 400);
  const names = (await client(s).get('/madaris-naam?q=doosra')).json; assert.deepEqual(names, [{ id, name: 'Doosra Madrasa', area: '' }]); assert.deepEqual((await client(s).get('/madaris-naam?q=%25')).json, []);
  let last; for (let i = 0; i < 31; i++) last = (await sign(client(s), { login: 'had' + i + '@imtihan.pk' })).code; assert.equal(last, 429);
});
