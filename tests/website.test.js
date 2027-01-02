// Do website, aik server: markaz (Admin aur Mohtamim, tamam madaris) aur madrase ki apni website (sirf wahi madrasa, teen ohday).
const test = require('node:test'), assert = require('node:assert/strict'), { start, client, folder, pass, oldDatabase, look } = require('./madad');
const D = 'madariseahlesunnatmanagement.com', WWW = 'www.' + D, MEMON = 'darululoommemon.' + D;
const enc = o => new URLSearchParams(o).toString(), form = { 'content-type': 'application/x-www-form-urlencoded' };
let n = 0; const ip = () => ({ 'cf-connecting-ip': '10.9.' + (++n >> 8) + '.' + (n & 255) });
const par = (s, host) => Object.assign(client(s), { host });
// account khud banana: email + password, phir doosra qadam
async function khud(c, email, p, more) { const r = await c.call('POST', '/login', enc({ name: email, password: p }), { ...form, ...ip() }); assert.equal(r.code, 200, r.text.slice(0, 200)); const token = /name="token" value="(\w+)"/.exec(r.text)[1];
  const q = await c.call('POST', '/login/naya', enc({ token, ...more }), { ...form, ...ip() }), k = /sid=[a-f0-9]+/.exec(q.head.get('set-cookie') || ''); if (k) c.cookie = k[0]; return Object.assign(q, { first: r.text }); }

test('do website: har aik ke apne log, apna data, apna naam', async t => {
  const dir = folder(), boss = pass(); oldDatabase(dir, [['admin', 'principal', '', boss]]); const s = await start(dir, { RENDER: '1', NAYA_IP: '1000' }); t.after(() => s.kill());
  const top = par(s, WWW); assert.equal(await top.login('admin', boss, ip()), 303); const q = (u, b) => top.post(u, b), chabi = async (name, login, role, mid, cls) => { const r = await q('/api/users', { name, login, role, mid, cls }); assert.equal(r.code, 200, r.text); return r.json; };

  await t.test('pata: madrasa 1 ki website khud lag jati hai, anjaan pata asal website par', async () => {
    const m = (await par(s, MEMON).get('/')).text, w = (await par(s, WWW).get('/')).text; assert.match(m, /<title>Darul Uloom Memon</); assert.match(w, /<title>Madaris-e-Ahle Sunnat</);
    assert.match(w, /https:\/\/darululoommemon\.madariseahlesunnatmanagement\.com/, 'asal website par madrasa nazar aata hai'); assert.match(w, /markaz\.webp/, 'management ka apna sabz logo'); assert.match(w, /rel="icon" href="[^"]*markaz\.png"/); assert.doesNotMatch(m, /markaz\.(webp|png)/, 'madrase ki website par madrase ka apna logo'); const ic = /rel="icon" href="(\/icon\.png\?v=\w+)"/.exec(m); assert.ok(ic); assert.equal((await par(s, MEMON).get(ic[1])).code, 200);
    for (const h of ['kuch-nahin.' + D, 'a.b.' + D]) { const r = await par(s, h).get('/'); assert.equal(r.code, 302, h); assert.equal(r.head.get('location'), `https://${WWW}/`); } assert.equal((await par(s, 'kuch-nahin.' + D).get('/healthz')).code, 200);
    const l = (await top.get('/api/madaris')).json; assert.equal(l.list[0].pata, 'darululoommemon'); assert.equal(l.idare[0].name, 'Madaris-e-Ahle Sunnat'); assert.equal((await top.data()).me.ghar.n[0], 'Madaris-e-Ahle Sunnat');
  });

  const noor = (await q('/api/madaris', { name: 'Madrasa Noor', area: 'Korangi', city: 'Karachi' })).json.id, pw = pass(), nz = par(s, MEMON), nzNoor = par(s, WWW), link = await chabi('Nazim Memon', 'nazim@memon.pk', 'nazim', 1);
  await t.test('invite link apni website ka hai aur doosri par kaam nahin karta', async () => {
    assert.equal(link.url, 'https://' + MEMON); const r = await par(s, WWW).post('/join', enc({ token: link.key })); assert.equal(r.code, 200); assert.ok(r.text.includes(`https://${MEMON}/join#${link.key}`)); assert.doesNotMatch(r.text, /name="password"/);
    assert.equal((await nz.join(link.key, pw)).code, 303); assert.equal((await nz.data()).me.ghar.n[0], 'Darul Uloom Memon'); const k = await chabi('Nazim Noor', 'nazim@noor.pk', 'nazim', noor); assert.equal(k.url, 'https://' + WWW); assert.equal((await nzNoor.join(k.key, pw)).code, 303);
  });
  const nb = par(s, MEMON); { const k = (await nz.post('/api/users', { name: 'Naib Memon', login: 'naib@memon.pk', role: 'naib' })).json; assert.equal((await nb.join(k.key, pass())).code, 303); }

  await t.test('doosri website par login: kaam nahin, sirf sahi pata', async () => {
    const x = par(s, WWW); assert.equal(await x.login('nazim@memon.pk', pw, ip()), 303); const g = (await x.get('/')).text; assert.ok(g.includes(`href="https://${MEMON}"`)); assert.doesNotMatch(g, /action="\/darkhwast"/);
    for (const u of ['/api/data', '/api/users', '/api/jaiza', '/api/mera', '/plus.js', '/api/madaris', '/backup.json']) assert.ok([401, 403].includes((await x.get(u)).code), u);
    const a = par(s, MEMON); assert.equal(await a.login('admin', boss, ip()), 303); const h = (await a.get('/')).text; assert.ok(h.includes(`href="https://${WWW}"`), 'Admin ko asal website ka pata'); assert.doesNotMatch(h, /action="\/darkhwast"/); assert.equal((await a.get('/api/madaris')).code, 401); assert.equal((await a.post('/darkhwast', enc({ full: 'Admin', role: 'nazim' }), form)).code, 303); assert.equal(look(dir, db => db.prepare('SELECT COUNT(*) n FROM darkhwast').get().n), 0);
    const y = par(s, MEMON); assert.equal(await y.login('nazim@noor.pk', pw, ip()), 303); const i = (await y.get('/')).text; assert.ok(i.includes(`href="https://${WWW}"`)); assert.match(i, /action="\/darkhwast"/); assert.equal((await y.get('/api/data')).code, 401);
    // cookie chura kar doosri website par: wahan bhi sirf us ki apni jagah
    const z = par(s, MEMON); z.cookie = nzNoor.cookie; assert.equal((await z.get('/api/data')).code, 401); z.cookie = top.cookie; assert.equal((await z.get('/api/madaris')).code, 401);
  });

  await t.test('madrase ki website: sirf Nazim, Naib Nazim, Ustad', async () => {
    const r = (await top.get('/api/users?mid=1')).json.roles; assert.deepEqual([...r].sort(), ['naib', 'nazim', 'teacher']); assert.deepEqual((await nz.get('/api/users')).json.roles.sort(), ['naib', 'teacher']); assert.ok((await top.get('/api/users?mid=' + noor)).json.roles.includes('accounts'));
    for (const c of [top, nz]) assert.equal((await c.post('/api/users', { name: 'Hisab', login: 'hisab@memon.pk', role: 'accounts', mid: 1 })).code, 400);
    const f = (await par(s, MEMON).call('POST', '/login', enc({ name: 'koi@memon.pk', password: pass() }), { ...form, ...ip() })).text; assert.equal((f.match(/type="radio"/g) || []).length, 3); assert.doesNotMatch(f, /name="madrasa"/);
  });

  await t.test('khud account: ijazat tak kuch nahin, phir sirf apna kaam', async () => {
    const u = par(s, MEMON); for (const bad of [{ full: 'Ustad Bilal' }, { full: 'Ustad Bilal', role: 'admin' }, { full: 'B', role: 'teacher' }]) assert.equal((await khud(par(s, MEMON), 'x@memon.pk', pass(), bad)).code, 400);
    const p = pass(); assert.equal((await khud(u, 'bilal@memon.pk', p, { full: 'Ustad <b>Bilal', role: 'teacher' })).code, 303); const g = (await u.get('/')).text; assert.match(g, /location\.reload/); for (const x of ['/api/data', '/api/users', '/plus.js', '/api/mera']) assert.equal((await u.get(x)).code, 401, x);
    assert.equal((await nz.data()).me.dar, 1); assert.equal((await top.data()).me.dar, 1); assert.equal((await nb.data()).me.dar, 0); assert.equal((await nzNoor.data()).me.dar, 0); const d = (await nz.get('/api/users')).json.dar; assert.equal(d.length, 1); assert.equal(d[0].login, 'bilal@memon.pk'); assert.equal((await nzNoor.get('/api/users')).json.dar.length, 0);
    const haan = (c, more) => c.post('/api/users/darkhwast', { id: d[0].id, yes: true, role: 'teacher', cls: 'Hifz', ...more }); assert.ok((await haan(nb)).code >= 400, 'Naib nahin'); assert.equal((await haan(nzNoor)).code, 400, 'doosra Nazim nahin'); assert.equal((await haan(u)).code, 401, 'khud ko nahin');
    assert.equal((await haan(nz, { role: 'nazim' })).code, 400, 'Nazim doosra Nazim nahin bana sakta'); assert.equal((await haan(nz, { cls: '' })).code, 400); assert.equal((await haan(nz, { cls: 'Kahin Nahin' })).code, 400); assert.equal((await haan(nz)).code, 200); assert.equal((await haan(nz)).code, 400, 'aik hi dafa');
    const me = (await u.data()).me; assert.equal(me.role, 'teacher'); assert.equal(me.cls, 'Hifz'); assert.equal((await nz.data()).me.dar, 0); const st = (await u.data()).data.db.students; assert.ok(st.length && st.every(x => x.cls === 'Hifz'));
    const r = par(s, MEMON); await khud(r, 'ghalat@memon.pk', pass(), { full: 'Koi Aur', role: 'naib' }); const id = (await top.get('/api/users')).json.dar[0].id; assert.equal((await q('/api/users/darkhwast', { id, yes: false })).code, 200); assert.equal(look(dir, db => db.prepare("SELECT COUNT(*) n FROM accounts WHERE login='ghalat@memon.pk'").get().n), 0); assert.match((await r.get('/')).text, /action="\/login"/);
  });

  await t.test('Nazim ki darkhwast sirf management ko jati hai, aur ijazat Admin dete hain', async () => {
    const u = par(s, MEMON); assert.equal((await khud(u, 'naya.nazim@memon.pk', pass(), { full: 'Naya Nazim', role: 'nazim' })).code, 303);
    assert.equal((await nz.data()).me.dar, 0, 'madrase ke Nazim ko nahin'); assert.equal((await nz.get('/api/users')).json.dar.length, 0); assert.equal((await top.data()).me.dar, 1);
    const d = (await top.get('/api/users')).json.dar; assert.equal(d.length, 1); assert.equal(d[0].role, 'nazim'); assert.ok(d[0].classes.includes('Hifz'), 'dashboard par class chunne ke liye');
    for (const yes of [true, false]) for (const role of ['nazim', 'naib']) assert.equal((await nz.post('/api/users/darkhwast', { id: d[0].id, yes, role })).code, 400, 'Nazim na haan kar sakta hai na inkaar');
    assert.equal((await u.get('/api/data')).code, 401); assert.equal((await top.post('/api/users/darkhwast', { id: d[0].id, yes: true, role: 'nazim' })).code, 200);
    const me = (await u.data()).me; assert.equal(me.role, 'nazim'); assert.equal(me.mid, 1); assert.equal((await top.data()).me.dar, 0);
  });

  await t.test('management par kisi ki ijazat nahin chahiye: wahi email wahan isi waqt apna madrasa kholta hai', async () => {
    const pw2 = pass(), u = par(s, MEMON); assert.equal((await khud(u, 'intezar@memon.pk', pw2, { full: 'Hafiz Intezar', role: 'nazim' })).code, 303); const w = par(s, WWW); assert.equal(await w.login('intezar@memon.pk', pw2, ip()), 303);
    const g = (await w.get('/')).text; assert.match(g, /action="\/mera-madrasa"/); assert.doesNotMatch(g, /location\.reload/, 'likhte hue safha khud nahin badalta'); assert.equal((await w.get('/api/data')).code, 401);
    assert.equal((await w.post('/mera-madrasa', enc({ full: 'Hafiz Intezar', madrasa: 'x' }), { ...form, ...ip() })).code, 400); assert.equal((await u.post('/mera-madrasa', enc({ full: 'Hafiz Intezar', madrasa: 'Madrasa Intezar' }), { ...form, ...ip() })).code, 401, 'madrase ki website par nahin');
    assert.equal((await w.post('/mera-madrasa', enc({ full: 'Hafiz Intezar', madrasa: 'Madrasa Intezar', area: 'Malir' }), { ...form, ...ip() })).code, 303); const me = (await w.data()).me; assert.equal(me.role, 'sarbarah'); assert.equal(me.mname, 'Madrasa Intezar'); assert.ok(me.mid > 1);
    assert.equal((await u.get('/api/data')).code, 401, 'doosre madrase ki ijazat is se nahin milti'); assert.ok((await w.get('/api/madaris')).code >= 400); const d = (await top.get('/api/users')).json.dar.find(x => x.login === 'intezar@memon.pk'); assert.ok(d); assert.equal((await q('/api/users/darkhwast', { id: d.id, yes: false })).code, 200);
    assert.equal((await w.data()).me.role, 'sarbarah', 'wahan inkaar se apna madrasa nahin jata');
  });

  await t.test('Admin madrase ki website par: aik button se Nazim ke taur par andar, aur koi nahin', async () => {
    const a = par(s, MEMON); assert.equal(await a.login('admin', boss, ip()), 303); assert.match((await a.get('/')).text, /action="\/mera-nazim"/); assert.equal((await a.get('/api/data')).code, 401, 'button se pehle kuch nahin');
    // jo management se nahin us ke liye na button, na rasta
    const y = par(s, MEMON); assert.equal(await y.login('nazim@noor.pk', pw, ip()), 303); assert.doesNotMatch((await y.get('/')).text, /mera-nazim/); await y.post('/mera-nazim', '', form); assert.equal((await y.get('/api/data')).code, 401); assert.equal((await par(s, MEMON).post('/mera-nazim', '', form)).code, 401);
    const w = par(s, MEMON); await khud(w, 'ajnabi@memon.pk', pass(), { full: 'Koi Ajnabi', role: 'nazim' }); await w.post('/mera-nazim', '', form); assert.equal((await w.get('/api/data')).code, 401, 'darkhwast wala khud ko andar nahin la sakta'); const d = (await top.get('/api/users')).json.dar.find(x => x.login === 'ajnabi@memon.pk'); await q('/api/users/darkhwast', { id: d.id, yes: false });
    assert.equal((await a.post('/mera-nazim', '', form)).code, 303); const me = (await a.data()).me; assert.equal(me.role, 'nazim'); assert.equal(me.mid, 1); assert.equal((await a.get('/api/madaris')).code >= 400, true, 'is website par sirf yahi madrasa');
    const b = par(s, WWW); assert.equal(await b.login('admin', boss, ip()), 303); assert.equal((await b.data()).me.role, 'director', 'management par wahi Admin'); assert.equal(look(dir, db => db.prepare("SELECT COUNT(*) n FROM rishte WHERE mid=1 AND uid=(SELECT id FROM accounts WHERE login='admin')").get().n), 1);
  });

  await t.test('aik email, do madaris: har website par apna', async () => {
    const y = par(s, MEMON); await y.login('nazim@noor.pk', pw, ip()); assert.equal((await y.post('/darkhwast', enc({ full: 'Nazim Noor', role: 'superadmin' }), form)).code, 400); assert.equal((await y.post('/darkhwast', enc({ full: 'Nazim Noor', role: 'naib' }), form)).code, 303); assert.equal((await y.post('/darkhwast', enc({ full: 'Nazim Noor', role: 'naib' }), form)).code, 303);
    const d = (await nz.get('/api/users')).json.dar; assert.equal(d.length, 1, 'do dafa bhejne se bhi aik hi'); assert.equal((await nz.post('/api/users/darkhwast', { id: d[0].id, yes: true, role: 'naib' })).code, 200); const a = (await y.data()).me; assert.equal(a.role, 'naib'); assert.equal(a.mid, 1);
    const b = (await nzNoor.data()).me; assert.equal(b.role, 'nazim'); assert.equal(b.mid, noor); const l = (await nzNoor.get('/api/mera')).json.spots, o = l.find(x => x.url); assert.equal(l.length, 2); assert.equal(o.url, 'https://' + MEMON); assert.equal((await nzNoor.post('/api/madrasa', { id: o.id })).code, 404); await nzNoor.post('/madrasa', enc({ m: o.id }), form); assert.equal((await nzNoor.data()).me.mid, noor);
  });

  await t.test('Mohtamim markaz par: apne madaris, Darul Uloom Memon samet', async () => {
    const k = await q('/api/users', { name: 'Mohtamim Sahab', login: 'mohtamim@memon.pk', role: 'admin', mid: 0, idara: 1 }); assert.equal(k.code, 200, k.text); assert.equal(k.json.url, 'https://' + WWW); const m = par(s, WWW); assert.equal((await m.join(k.json.key, pass())).code, 303); const l = (await m.get('/api/madaris')).json; assert.ok(l.list.some(x => x.id === 1 && x.pata === 'darululoommemon')); assert.equal((await m.post('/api/madaris', { id: 1, pata: 'kuch-aur' })).code >= 400, true, 'pata sirf Admin');
    const z = par(s, MEMON); z.cookie = m.cookie; assert.equal((await z.get('/api/data')).code, 401);
  });
});

test('pata lagana, badalna, hatana; pehle se baithe log aur un ka reh gaya kaam', async t => {
  const dir = folder(), boss = pass(), pw = pass(); oldDatabase(dir, [['admin', 'principal', '', boss]]); const s = await start(dir, { DOMAIN: 'misaal.pk' }); t.after(() => s.kill());
  const top = par(s, 'localhost:1'); assert.equal(await top.login('admin', boss), 303); const id = (await top.post('/api/madaris', { name: 'Madrasa Noor', area: 'Korangi', city: 'Karachi' })).json.id, rakho = (pata, mid = id, more = {}) => top.post('/api/madaris', { id: mid, name: mid === 1 ? 'Darul Uloom Memon' : 'Madrasa Noor', area: 'Korangi', city: 'Karachi', pata, ...more });
  const k = (await top.post('/api/users', { name: 'Naib Noor', login: 'naib@noor.pk', role: 'naib', mid: id })).json, c = par(s, 'localhost:1'); assert.equal((await c.join(k.key, pw)).code, 303); assert.equal((await c.data()).me.mid, id);
  for (const bad of ['www', 'ab', 'do lafz', '-noor', 'nóor', 'a.b', 'admin', 'x'.repeat(41)]) assert.equal((await rakho(bad)).code, 400, bad);
  assert.equal((await rakho('https://Noor.misaal.pk/')).code, 200); assert.equal((await top.get('/api/jaiza?id=' + id)).json.pata, 'noor'); assert.equal((await rakho('noor', 1)).code, 400, 'aik pata do madaris ko nahin'); assert.equal((await top.post('/api/madaris', { id, name: 'Madrasa Noor', area: 'Korangi 5', city: 'Karachi' })).code, 200); assert.equal((await top.get('/api/jaiza?id=' + id)).json.pata, 'noor', 'pata bhejay baghair wahi rehta hai');
  // purani website par khula hua banda: data band, magar us ka reh gaya kaam qubool
  const g = (await c.get('/')).text; assert.ok(g.includes('href="http://noor.localhost:1"')); assert.match(g, /\/boot\.js\?v=/); assert.equal((await c.get('/api/users')).code, 403); assert.equal((await c.get('/plus.js')).code, 403); assert.equal((await c.save('classes', ['Hifz'])).denied, 0);
  const h = par(s, 'noor.localhost:1'); assert.equal(await h.login('naib@noor.pk', pw), 303); assert.deepEqual((await h.data()).data.db.classes, ['Hifz']); assert.equal((await h.data()).me.ghar.n[0], 'Madrasa Noor'); assert.match((await par(s, 'noor.misaal.pk').get('/')).text, /<title>Madrasa Noor</);
  assert.equal((await top.post('/api/madaris/idara', { name: 'Naya Idara', madrasa: { name: 'Madrasa Chor', pata: 'www' } })).code, 200); assert.equal(look(dir, db => db.prepare('SELECT COUNT(*) n FROM pate').get().n), 1, 'idare ke saath bana madrasa bina jaanch ke pata nahin leta');
  // pata hata: madrasa wapas asal website par
  assert.equal((await rakho('')).code, 200); assert.equal((await c.data()).me.mid, id); assert.equal((await h.get('/')).code, 302); assert.match(look(dir, db => JSON.stringify(db.prepare("SELECT before, after FROM audit WHERE action='madrasa-edit'").all())), /noor/);
});
