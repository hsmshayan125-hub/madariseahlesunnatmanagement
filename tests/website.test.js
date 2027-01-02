// Aik server, teen website: markaz (private: Admin aur Mohtamim), madrase ki apni website (private: sirf wahi madrasa), aur start (Nazim khud apna madrasa kholta hai, phir do link: Naib Nazim aur Ustad).
const test = require('node:test'), assert = require('node:assert/strict'), path = require('path'), { DatabaseSync } = require('node:sqlite'), { start, client, folder, pass, oldDatabase, look } = require('./madad');
const D = 'madariseahlesunnatmanagement.com', WWW = 'www.' + D, START = 'start.' + D, MEMON = 'darululoommemon.' + D;
const enc = o => new URLSearchParams(o).toString(), form = { 'content-type': 'application/x-www-form-urlencoded' };
let n = 0; const ip = () => ({ 'cf-connecting-ip': '10.9.' + (++n >> 8) + '.' + (n & 255) });
const par = (s, host) => Object.assign(client(s), { host });
// account khud banana (start par): email + password, phir doosra qadam
async function khud(c, email, p, more, b = {}) { const r = await c.call('POST', '/login', enc({ name: email, password: p, ...b }), { ...form, ...ip() }); assert.equal(r.code, 200, r.text.slice(0, 200)); const token = /name="token" value="(\w+)"/.exec(r.text)[1];
  const q = await c.call('POST', '/login/naya', enc({ token, ...more }), { ...form, ...ip() }), k = /sid=[a-f0-9]+/.exec(q.head.get('set-cookie') || ''); if (k) c.cookie = k[0]; return Object.assign(q, { first: r.text }); }
// Nazim ke link se shamil hona
async function aao(c, key, b, head = ip()) { const r = await c.call('POST', '/join', enc({ token: key, ...b }), { ...form, ...head }), k = /sid=[a-f0-9]+/.exec(r.head.get('set-cookie') || ''); if (k) c.cookie = k[0]; return r; }

test('do website: har aik ke apne log, apna data, apna naam', async t => {
  const dir = folder(), boss = pass(); oldDatabase(dir, [['admin', 'principal', '', boss]]); const s = await start(dir, { RENDER: '1', NAYA_IP: '1000' }); t.after(() => s.kill());
  const top = par(s, WWW); assert.equal(await top.login('admin', boss, ip()), 303); const q = (u, b) => top.post(u, b), chabi = async (name, login, role, mid, cls) => { const r = await q('/api/users', { name, login, role, mid, cls }); assert.equal(r.code, 200, r.text); return r.json; };

  await t.test('pata: madrasa 1 ki website khud lag jati hai, anjaan pata asal website par', async () => {
    const m = (await par(s, MEMON).get('/')).text, w = (await par(s, WWW).get('/')).text; assert.match(m, /<title>Darul Uloom Memon</); assert.match(w, /<title>Madaris-e-Ahle Sunnat</);
    for (const x of [m, w]) { assert.match(x, /action="\/login"/); assert.doesNotMatch(x, /name="start"|home\.js/, 'private: na home page, na naya account'); } assert.doesNotMatch(w, /darululoommemon/, 'bahar walon ko madaris nazar nahin aate'); assert.match(w, /markaz\.webp/, 'management ka apna sabz logo'); assert.match(w, /rel="icon" href="[^"]*markaz\.png"/); assert.doesNotMatch(m, /markaz\.(webp|png)/, 'madrase ki website par madrase ka apna logo'); const ic = /rel="icon" href="(\/icon\.png\?v=\w+)"/.exec(m); assert.ok(ic); assert.equal((await par(s, MEMON).get(ic[1])).code, 200);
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
    const x = par(s, WWW); assert.equal(await x.login('nazim@memon.pk', pw, ip()), 303); const g = (await x.get('/')).text; assert.ok(g.includes(`href="https://${MEMON}"`));
    for (const u of ['/api/data', '/api/users', '/api/jaiza', '/api/mera', '/plus.js', '/api/madaris', '/backup.json']) assert.ok([401, 403].includes((await x.get(u)).code), u);
    const a = par(s, MEMON); assert.equal(await a.login('admin', boss, ip()), 303); const h = (await a.get('/')).text; assert.ok(h.includes(`href="https://${WWW}"`), 'Admin ko asal website ka pata'); assert.equal((await a.get('/api/madaris')).code, 401);
    const y = par(s, MEMON); assert.equal(await y.login('nazim@noor.pk', pw, ip()), 303); const i = (await y.get('/')).text; assert.ok(i.includes(`href="https://${WWW}"`)); assert.doesNotMatch(i, /mera-madrasa|mera-nazim/); assert.equal((await y.get('/api/data')).code, 401);
    // cookie chura kar doosri website par: wahan bhi sirf us ki apni jagah
    const z = par(s, MEMON); z.cookie = nzNoor.cookie; assert.equal((await z.get('/api/data')).code, 401); z.cookie = top.cookie; assert.equal((await z.get('/api/madaris')).code, 401);
  });

  await t.test('madrase ki website: sirf Nazim, Naib Nazim, Ustad', async () => {
    const r = (await top.get('/api/users?mid=1')).json.roles; assert.deepEqual([...r].sort(), ['naib', 'nazim', 'teacher']); assert.deepEqual((await nz.get('/api/users')).json.roles.sort(), ['naib', 'teacher']); assert.ok((await top.get('/api/users?mid=' + noor)).json.roles.includes('accounts'));
    for (const c of [top, nz]) assert.equal((await c.post('/api/users', { name: 'Hisab', login: 'hisab@memon.pk', role: 'accounts', mid: 1 })).code, 400);
  });

  const kitne = q => look(dir, db => db.prepare(q).get().n);
  await t.test('www aur madrase ki website private: bahar wala wahan account nahin bana sakta', async () => {
    const pehle = kitne('SELECT COUNT(*) n FROM accounts');
    for (const h of [WWW, MEMON]) { const naya = await par(s, h).call('POST', '/login', enc({ name: 'bahar@koi.pk', password: pass() }), { ...form, ...ip() }), ghalat = await par(s, h).call('POST', '/login', enc({ name: 'nazim@memon.pk', password: pass() }), { ...form, ...ip() });
      for (const r of [naya, ghalat]) { assert.equal(r.code, 401, h); assert.match(r.text, /Email ya password ghalat hai/); assert.doesNotMatch(r.text, /name="token"/); } // email ka hona na hona pata nahin chalta
      assert.equal(naya.text.replace(/bahar@koi\.pk/g, ''), ghalat.text.replace(/nazim@memon\.pk/g, '')); assert.equal((await par(s, h).call('POST', '/darkhwast', enc({ full: 'Koi', role: 'nazim' }), { ...form, ...ip() })).code, 401); }
    const b = await par(s, MEMON).call('POST', '/login', enc({ name: 'bahar@koi.pk', password: pass(), start: 1 }), { ...form, ...ip() }); assert.equal(b.code, 401, 'madrase ki website par start=1 likhne se bhi nahin');
    assert.equal((await par(s, MEMON).get('/start')).text.includes('name="start"'), false); assert.equal(kitne('SELECT COUNT(*) n FROM accounts'), pehle);
  });

  const start1 = par(s, START), pw1 = pass(); let mid1 = 0;
  await t.test('start: Nazim account banaye to madrasa isi waqt khulta hai aur Admin ko khabar jati hai', async () => {
    const h = (await par(s, START).get('/')).text; assert.match(h, /name="start" value="1"/); assert.match(h, /home\.js/, 'home page'); assert.match(h, /markaz\.webp/); assert.doesNotMatch(h, /darululoommemon/); const w = (await par(s, WWW).get('/start')).text; assert.match(w, /name="start" value="1"/); assert.match(w, /home\.js/);
    assert.equal((await top.data()).me.naye, 0); for (const bad of [{ full: 'B', madrasa: 'Madrasa Gulshan' }, { full: 'Hafiz Saad', madrasa: 'x' }]) assert.equal((await khud(par(s, START), 'x@start.pk', pass(), bad)).code, 400);
    const r = await khud(start1, 'saad@start.pk', pw1, { full: 'Hafiz Saad', madrasa: 'Madrasa Gulshan', area: 'Gulshan' }); assert.equal(r.code, 303, r.text.slice(0, 300)); assert.match(r.first, /Aap kis madrase ke Nazim hain/); const me = (await start1.data()).me; mid1 = me.mid;
    assert.equal(me.role, 'sarbarah'); assert.equal(me.title, 'Nazim'); assert.equal(me.mname, 'Madrasa Gulshan'); assert.deepEqual(me.log, { naib: [], teacher: [], link: 0 }); assert.equal(me.naye, 0);
    // wahi form www/start par, aur purana account wahan se seedha andar
    const b = par(s, WWW); assert.equal((await khud(b, 'do@start.pk', pass(), { full: 'Hafiz Do', madrasa: 'Madrasa Do' }, { start: 1 })).code, 303); assert.equal((await b.data()).me.mname, 'Madrasa Do'); assert.equal((await b.get('/start')).head.get('location'), '/');
    assert.equal((await top.data()).me.naye, 2); const l = (await top.get('/api/naye')).json.list; assert.equal(l.length, 2); const x = l.find(m => m.id === mid1); assert.equal(x.naya, true); assert.deepEqual([x.name, x.nazim, x.naib, x.ustad, x.bache], ['Madrasa Gulshan', ['Hafiz Saad'], [], [], 0]);
    for (const c of [nz, nzNoor, start1]) { assert.equal((await c.data()).me.naye, 0); assert.deepEqual((await c.get('/api/naye')).json.list, []); } assert.deepEqual((await nz.post('/api/naye', {})).json.list, []); assert.equal((await top.data()).me.naye, 2);
    assert.equal((await top.post('/api/naye', {})).json.list.some(m => m.naya), false); assert.equal((await top.data()).me.naye, 0); assert.equal((await top.get('/api/naye')).json.list.length, 2, 'char qadam poore hone tak card rehta hai');
    const a = par(s, START); assert.equal(await a.login('admin', boss, ip()), 303); assert.ok((await a.get('/')).text.includes(`href="https://${WWW}"`)); assert.equal((await a.get('/api/madaris')).code, 401, 'management start par nahin khulti');
  });

  await t.test('do link: Naib Nazim ka aik dafa, Ustad ka sab ke liye, class ke saath', async () => {
    const nk = (await start1.post('/api/link', { role: 'naib' })).json, uk = (await start1.post('/api/link', { role: 'teacher' })).json; assert.equal(nk.url, 'https://' + START); assert.match(nk.key, /^[a-f0-9]{48}$/); assert.equal((await start1.data()).me.log.link, 2); assert.equal(kitne(`SELECT COUNT(*) n FROM khule WHERE id='${nk.key}'`), 0, 'database mein sirf nishan');
    const n1 = par(s, START), f = (await aao(n1, nk.key, {})).text; assert.match(f, /Madrasa Gulshan/); assert.match(f, /name="email"/); assert.doesNotMatch(f, /name="cls"/); for (const [b, code] of [[{ full: 'K', email: 'kashif@start.pk', password: pass() }, 400], [{ full: 'Kashif', email: 'kashif', password: pass() }, 400], [{ full: 'Kashif', email: 'kashif@start.pk', password: '12345678' }, 400]]) assert.equal((await aao(n1, nk.key, b)).code, code);
    assert.equal((await aao(n1, nk.key, { full: 'Maulana <b>Kashif', email: 'kashif@start.pk', password: pass(), role: 'nazim' })).code, 303); const a = (await n1.data()).me; assert.equal(a.role, 'naib', 'ohda link se, form se nahin'); assert.equal(a.mid, mid1); assert.doesNotMatch(a.name, /</);
    assert.ok((await aao(par(s, START), nk.key, {})).code >= 400, 'Naib ka link aik hi dafa');
    for (const [full, email, cls] of [['Qari Bilal', 'bilal@start.pk', 'Hifz'], ['Qari Umar', 'umar@start.pk', 'hifz'], ['Qari Zaid', 'zaid@start.pk', 'Nazra']]) { const u = par(s, START); assert.equal((await aao(u, uk.key, { full, email, password: pass() })).code, 400, 'class lazmi'); assert.equal((await aao(u, uk.key, { full, email, password: pass(), cls })).code, 303); const me = (await u.data()).me; assert.equal(me.role, 'teacher'); assert.equal(me.cls.toLowerCase(), cls.toLowerCase()); assert.equal((await u.post('/api/link', { role: 'teacher' })).code, 403); }
    assert.deepEqual((await start1.data()).data.db.classes, ['Hifz', 'Nazra'], 'Hifz aur hifz aik hi class'); assert.match((await aao(par(s, START), uk.key, {})).text, /<option value="Nazra">/);
    const lg = (await start1.data()).me.log; assert.deepEqual(lg.naib, ['Maulana ‹b›Kashif']); assert.deepEqual(lg.teacher, ['Qari Bilal', 'Qari Umar', 'Qari Zaid']); const x = (await top.get('/api/naye')).json.list.find(m => m.id === mid1); assert.equal(x.naib.length, 1); assert.equal(x.ustad.length, 3); const q1 = (await top.data()).me.qadam; assert.ok(q1); assert.equal((await start1.data()).me.qadam, undefined);
    // chautha qadam: bacha. Phir card se madrasa hat jata hai
    n1.mid = mid1; assert.equal((await n1.save('students', [{ id: 1, name: 'Ahmed', father: 'Ali', cls: 'Hifz', fee: 0, roll: 'R-1' }])).denied, 0); assert.equal((await top.get('/api/naye')).json.list.some(m => m.id === mid1), false); assert.notEqual((await top.data()).me.qadam, q1, 'khuli hui dashboard ko pata chalta hai');
  });

  await t.test('link: kaun bana sakta hai, aur kab kaam nahin karta', async () => {
    for (const c of [nb, top]) assert.equal((await c.post('/api/link', { role: 'teacher' })).code, 403); for (const role of ['nazim', 'sarbarah', 'admin', 'accounts', undefined]) assert.equal((await nz.post('/api/link', { role })).code, 400); assert.equal((await start1.call('POST', '/api/link', { role: 'naib' }, { 'x-app': '' })).code >= 400, true); assert.equal((await par(s, MEMON).post('/api/link', { role: 'naib' })).code, 401);
    // madrase ki apni website ka link sirf usi website par
    const k = (await nz.post('/api/link', { role: 'teacher' })).json; assert.equal(k.url, 'https://' + MEMON); const r = await aao(par(s, START), k.key, { full: 'Qari Ali', email: 'ali@memon.pk', password: pass(), cls: 'Hifz' }); assert.ok(r.text.includes(`https://${MEMON}/join#${k.key}`)); assert.equal(kitne("SELECT COUNT(*) n FROM accounts WHERE login='ali@memon.pk'"), 0);
    const u = par(s, MEMON); assert.equal((await aao(u, k.key, { full: 'Qari Ali', email: 'ali@memon.pk', password: pass(), cls: 'Hifz' })).code, 303); const st = (await u.data()).data.db.students; assert.ok(st.length && st.every(x => x.cls === 'Hifz'), 'ustad sirf apni class');
    // Nazim ne link band kiye
    assert.equal((await nz.post('/api/link', { band: true })).code, 200); assert.ok((await aao(par(s, MEMON), k.key, {})).code >= 400); assert.equal((await u.data()).me.role, 'teacher', 'jo shamil ho chuka woh rehta hai'); assert.ok((await aao(par(s, MEMON), 'a'.repeat(48), {})).code >= 400);
    // waqt khatam, madrasa band, ya banane wala Nazim na raha
    const lay = async () => (await start1.post('/api/link', { role: 'teacher' })).json.key, badlo = sql => { const db = new DatabaseSync(path.join(dir, 'madarsa.db')); try { db.exec(sql); } finally { db.close(); } }, band = async (key, why) => assert.ok((await aao(par(s, START), key, {})).code >= 400, why); let key = await lay(); assert.equal((await aao(par(s, START), key, {})).code, 200);
    badlo('UPDATE khule SET exp=1'); await band(key, 'waqt khatam'); key = await lay(); badlo(`UPDATE madaris SET active=0 WHERE id=${mid1}`); await band(key, 'madrasa band'); badlo(`UPDATE madaris SET active=1 WHERE id=${mid1}`); badlo(`UPDATE rishte SET role='teacher' WHERE mid=${mid1} AND role='sarbarah'`); await band(key, 'banane wala ab Nazim nahin'); badlo(`UPDATE rishte SET role='sarbarah' WHERE mid=${mid1} AND name='Hafiz Saad'`);
    for (let i = 0; i < 15; i++) await lay(); assert.ok(kitne(`SELECT COUNT(*) n FROM khule WHERE mid=${mid1} AND role='teacher'`) <= 10, 'purane link khud hat-te hain');
  });

  await t.test('link aur pehle se bana hua account: apne password se, ohda wahi rehta hai', async () => {
    const key = (await start1.post('/api/link', { role: 'teacher' })).json.key, b = { full: 'Nazim Noor', email: 'nazim@noor.pk', cls: 'Hifz' }, y = par(s, START); assert.equal((await aao(y, key, { ...b, password: pass() })).code, 401, 'kisi aur ka account password ke baghair nahin'); assert.equal(y.cookie, '');
    assert.equal((await aao(y, key, { ...b, password: pw })).code, 303); const me = (await y.data()).me; assert.equal(me.mid, mid1); assert.equal(me.role, 'teacher'); assert.equal((await nzNoor.data()).me.role, 'nazim', 'apna purana madrasa wahi');
    const z = par(s, START); assert.equal((await aao(z, key, { full: 'Hafiz Saad', email: 'saad@start.pk', password: pw1, cls: 'Hifz' })).code, 303); assert.equal((await z.data()).me.role, 'sarbarah', 'Nazim ka ohda link se nahin girta');
    // jis ne pehli dawat abhi qubool nahin ki, us ka naam le kar koi andar nahin aa sakta
    const d = (await start1.post('/api/users', { name: 'Qari Intezar', login: 'intezar@start.pk', role: 'teacher', cls: 'Hifz' })).json; assert.equal((await aao(par(s, START), key, { full: 'Chor', email: 'intezar@start.pk', password: pass(), cls: 'Hifz' })).code, 409); const q2 = par(s, START); assert.equal((await q2.join(d.key, pass())).code, 303);
  });

  await t.test('jis ka account doosri jagah hai woh start par apna madrasa kholta hai', async () => {
    const e = { name: 'nazim@memon.pk', password: pw, start: 1 }, w = par(s, WWW), r = await w.call('POST', '/login', enc(e), { ...form, ...ip() }); assert.equal(r.code, 303); assert.equal(r.head.get('location'), '/start'); w.cookie = /sid=[a-f0-9]+/.exec(r.head.get('set-cookie'))[0];
    assert.doesNotMatch((await w.get('/')).text, /mera-madrasa/, 'www par nahin'); assert.match((await w.get('/start')).text, /action="\/mera-madrasa"/); const u = par(s, MEMON); u.cookie = nz.cookie; assert.equal((await u.post('/mera-madrasa', enc({ full: 'Nazim', madrasa: 'Madrasa Teen' }), { ...form, ...ip() })).code >= 300, true); assert.equal(kitne("SELECT COUNT(*) n FROM madaris WHERE name='Madrasa Teen'"), 0, 'madrase ki website par nahin');
    assert.equal((await w.post('/mera-madrasa', enc({ full: 'Nazim Memon', madrasa: 'x' }), { ...form, ...ip() })).code, 400); assert.equal((await w.post('/mera-madrasa', enc({ full: 'Nazim Memon', madrasa: 'Madrasa Teen' }), { ...form, ...ip() })).code, 303); const me = (await w.data()).me; assert.equal(me.role, 'sarbarah'); assert.equal(me.mname, 'Madrasa Teen'); assert.equal((await nz.data()).me.mid, 1); assert.equal((await top.data()).me.naye, 1);
  });

  await t.test('Admin madrase ki website par: aik button se Nazim ke taur par andar, aur koi nahin', async () => {
    const a = par(s, MEMON); assert.equal(await a.login('admin', boss, ip()), 303); assert.match((await a.get('/')).text, /action="\/mera-nazim"/); assert.equal((await a.get('/api/data')).code, 401, 'button se pehle kuch nahin');
    // jo management se nahin us ke liye na button, na rasta
    const y = par(s, MEMON); assert.equal(await y.login('nazim@noor.pk', pw, ip()), 303); assert.doesNotMatch((await y.get('/')).text, /mera-nazim/); await y.post('/mera-nazim', '', form); assert.equal((await y.get('/api/data')).code, 401); assert.equal((await par(s, MEMON).post('/mera-nazim', '', form)).code, 401);
    assert.equal((await a.post('/mera-nazim', '', form)).code, 303); const me = (await a.data()).me; assert.equal(me.role, 'nazim'); assert.equal(me.mid, 1); assert.equal((await a.get('/api/madaris')).code >= 400, true, 'is website par sirf yahi madrasa');
    const b = par(s, WWW); assert.equal(await b.login('admin', boss, ip()), 303); assert.equal((await b.data()).me.role, 'director', 'management par wahi Admin'); assert.equal(look(dir, db => db.prepare("SELECT COUNT(*) n FROM rishte WHERE mid=1 AND uid=(SELECT id FROM accounts WHERE login='admin')").get().n), 1);
  });

  await t.test('aik email, do madaris: har website par apna', async () => {
    const y = par(s, MEMON), key = (await nz.post('/api/link', { role: 'naib' })).json.key; assert.equal((await aao(y, key, { full: 'Nazim Noor', email: 'nazim@noor.pk', password: pw })).code, 303); const a = (await y.data()).me; assert.equal(a.role, 'naib'); assert.equal(a.mid, 1);
    const b = (await nzNoor.data()).me; assert.equal(b.role, 'nazim'); assert.equal(b.mid, noor); const l = (await nzNoor.get('/api/mera')).json.spots, o = l.find(x => x.url); assert.equal(l.length, 3); assert.equal(o.url, 'https://' + MEMON); assert.equal((await nzNoor.post('/api/madrasa', { id: o.id })).code, 404); await nzNoor.post('/madrasa', enc({ m: o.id }), form); assert.equal((await nzNoor.data()).me.mid, noor);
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
  for (const bad of ['www', 'start', 'ab', 'do lafz', '-noor', 'nóor', 'a.b', 'admin', 'x'.repeat(41)]) assert.equal((await rakho(bad)).code, 400, bad);
  assert.equal((await rakho('https://Noor.misaal.pk/')).code, 200); assert.equal((await top.get('/api/jaiza?id=' + id)).json.pata, 'noor'); assert.equal((await rakho('noor', 1)).code, 400, 'aik pata do madaris ko nahin'); assert.equal((await top.post('/api/madaris', { id, name: 'Madrasa Noor', area: 'Korangi 5', city: 'Karachi' })).code, 200); assert.equal((await top.get('/api/jaiza?id=' + id)).json.pata, 'noor', 'pata bhejay baghair wahi rehta hai');
  // purani website par khula hua banda: data band, magar us ka reh gaya kaam qubool
  const g = (await c.get('/')).text; assert.ok(g.includes('href="http://noor.localhost:1"')); assert.match(g, /\/boot\.js\?v=/); assert.equal((await c.get('/api/users')).code, 403); assert.equal((await c.get('/plus.js')).code, 403); assert.equal((await c.save('classes', ['Hifz'])).denied, 0);
  const h = par(s, 'noor.localhost:1'); assert.equal(await h.login('naib@noor.pk', pw), 303); assert.deepEqual((await h.data()).data.db.classes, ['Hifz']); assert.equal((await h.data()).me.ghar.n[0], 'Madrasa Noor'); assert.match((await par(s, 'noor.misaal.pk').get('/')).text, /<title>Madrasa Noor</);
  assert.equal((await top.post('/api/madaris/idara', { name: 'Naya Idara', madrasa: { name: 'Madrasa Chor', pata: 'www' } })).code, 200); assert.equal(look(dir, db => db.prepare('SELECT COUNT(*) n FROM pate').get().n), 1, 'idare ke saath bana madrasa bina jaanch ke pata nahin leta');
  // pata hata: madrasa wapas asal website par
  assert.equal((await rakho('')).code, 200); assert.equal((await c.data()).me.mid, id); assert.equal((await h.get('/')).code, 302); assert.match(look(dir, db => JSON.stringify(db.prepare("SELECT before, after FROM audit WHERE action='madrasa-edit'").all())), /noor/);
});
