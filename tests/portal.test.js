// Portal ka imtihan: koi madrasa doosre ka data na dekhe na badle, email login, pehra (tala, 2-step), purane data ki muntaqili, aur hazaron madaris par raftaar
const test = require('node:test'), assert = require('node:assert/strict'), path = require('path'), crypto = require('crypto');
const { DatabaseSync } = require('node:sqlite');
const { start, client, folder, pass, oldDatabase, look, STORE, DAY } = require('./madad');
const P = require('../pehra');
const PIC = n => 'data:image/jpeg;base64,' + Buffer.from([255, 216, 255, 224, ...crypto.createHash('sha512').update(String(n)).digest()]).toString('base64');
const day = n => new Date(Date.now() + 18e6 + n * 864e5).toISOString().slice(0, 10);
const enc = o => new URLSearchParams(o).toString();

test('password ke usool aur mobile ka code', () => {
  for (const bad of ['abc123', '12345678', 'password1', 'Pakistan123', 'bismillah786', 'aaaaaaaa1'.slice(0, 7), 'abcdefgh', '11111111', 'abababab', 'madrasa2024', 'karachi@123']) assert.ok(P.weak(bad), bad);
  assert.ok(P.weak('salman7391', { words: ['Salman'] })); assert.ok(P.weak('kabir7391x', { words: ['kabir@example.com'] })); assert.ok(P.weak('tq7zmk4pw', { role: 'principal' }), 'bare ohday 10 harf'); assert.equal(P.weak('tq7zmk4pw'), ''); assert.equal(P.weak('Baagh-kinara-58', { role: 'admin', words: ['Ali'] }), '');
  // RFC 6238 ka chhapa hua namoona
  assert.equal(P.code('GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ', Math.floor(59 / 30)), '287082'); assert.equal(P.code('GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ', Math.floor(1111111109 / 30)), '081804');
  for (const [l, ok] of [['a@b.pk', true], ['qari.salman', true], ['a@b', false], ['<b>@x.pk', false], ['a b@c.pk', false], ['x', false]]) assert.equal(P.goodLogin(l), ok, l);
});

test('koi madrasa doosre ka data na dekhe, na badle', async t => {
  const dir = folder(), boss = pass(), mark = 'RAAZ-DOOSRE-KA'; oldDatabase(dir, [['admin', 'principal', '', boss]]); const s = await start(dir); t.after(() => s.kill());
  const top = client(s); await top.login('admin', boss); const pw = pass(), tmp = pass();
  const two = (await top.post('/api/madaris', { name: mark + ' madrasa', area: 'Lahore', city: 'Lahore', log: [{ role: 'principal', name: mark + ' Mohtamim', login: 'mohtamim@doosra.pk', password: tmp }] })).json; assert.equal(two.id, 2);
  await top.open(2); await top.save('classes', ['Hifz']); await top.save('students', [{ id: 1, name: mark + ' bacha', cls: 'Hifz', fee: 900, photo: PIC('b') }]); await top.save('accounts', [{ id: 7, kind: 'Income', type: 'Zakat', amount: 77777, desc: mark, date: DAY }]); await top.save('satt', [{ id: 5, sid: 1, cls: 'Hifz', date: DAY, status: 'Present', by: mark }]); await top.save('events', [{ id: 1, title: mark, date: DAY }]);
  const photo = (await top.data()).data.db.students[0].photo; assert.match(photo, /^\/p\/[a-f0-9]{24}\.jpeg$/); assert.equal((await top.get(photo)).code, 200); assert.equal((await top.get('/api/users')).json.list.some(u => u.login === 'mohtamim@doosra.pk'), true);
  const other = (await top.get('/api/users?mid=2')).json.list.find(u => u.mid === 2); await top.open(1);
  const who = { principal: {}, nazim: {}, naib: {}, teacher: { cls: 'Hifz' }, accmanager: {}, accounts: {} };
  for (const role in who) { assert.equal((await top.post('/api/users', { name: 'Ek ' + role, login: role + '@pehla.pk', role, password: tmp, mid: 1, ...who[role] })).code, 200, role); const c = client(s); assert.equal(await c.first(role + '@pehla.pk', tmp, pw), 303, role); who[role] = c; }
  const before = JSON.stringify((await (await top.open(2), top.data())).data); await top.open(1);
  for (const role in who) await t.test(role, async () => {
    const c = who[role];
    for (const u of ['/api/data', '/api/data?mid=2&rev=1', '/api/jaiza', '/api/jaiza?id=2', '/api/register', '/api/register?id=2', '/api/users', '/api/users?mid=2', '/api/madaris', '/api/madaris?q=' + mark, '/api/mera', '/api/versions', '/api/sehat', '/backup.json', '/audit', '/users', photo]) { const r = await c.get(u); assert.equal(r.text.includes(mark) || r.text.includes('77777'), false, `${role} ${u}`); }
    assert.equal((await c.get('/api/jaiza?id=2')).code, 403); assert.equal((await c.get('/api/register?id=2')).code, 403); assert.equal((await c.get(photo)).code, 404, 'tasveer'); assert.equal(await c.open(2), 403); assert.equal((await c.get('/api/madaris')).code, 403);
    c.mid = 2; assert.equal((await c.post('/api/data', { changes: { db: { students: { del: ['1'] } } } })).code, 409); c.mid = 1;
    await c.post('/api/data', { changes: { db: { satt: { put: [{ id: 5, sid: 1, cls: 'Hifz', date: DAY, status: 'Absent' }] }, hazri: { put: [{ uid: other.id, date: DAY, status: 'Absent' }] } } } });
    assert.notEqual((await c.post('/api/users', { edit: true, id: other.id, name: 'x', role: 'nazim', password: pass() })).code, 200); assert.notEqual((await c.post('/api/users/delete', { id: other.id })).code, 200); assert.notEqual((await c.post('/api/versions', { rev: 1, mid: 2 })).code, 200);
    if (role !== 'accounts' && role !== 'accmanager') { const a = (await c.post('/api/ask', { text: 'تمام طلباء کی فہرست دکھاؤ' })).json; assert.equal(JSON.stringify(a).includes(mark), false, 'AI'); }
  });
  await top.open(2); assert.equal(JSON.stringify((await top.data()).data), before, 'doosre madrase ka har harf waisa hi'); await top.open(1);
  // Mohtamim naya user hamesha apne hi madrase mein banata hai, chahe kuch bhi likhe
  assert.equal((await who.principal.post('/api/users', { name: 'Chupke', login: 'chupke@pehla.pk', role: 'nazim', password: tmp, mid: 2, more: [2] })).code, 200); const u = look(dir, d => ({ ...d.prepare("SELECT mid, more FROM accounts WHERE login='chupke@pehla.pk'").get() })); assert.deepEqual(u, { mid: 1, more: '' });
  // Admin jis Mohtamim ko doosra madrasa bhi de, sirf wohi do dekh sakta hai
  const three = (await top.post('/api/madaris', { name: 'Teesra Madrasa' })).json.id, pid = (await top.get('/api/users')).json.list.find(x => x.role === 'principal').id;
  assert.equal((await top.post('/api/users', { edit: true, id: pid, name: 'Ek principal', role: 'principal', mid: 1, more: [2, 999, 1] })).code, 200); const p = client(s); assert.equal(await p.login('principal@pehla.pk', pw), 303);
  assert.deepEqual((await p.get('/api/madaris')).json.list.map(m => m.id), [1, 2]); assert.equal((await p.get('/api/madaris')).json.sum.n, 2); assert.equal((await p.get('/api/jaiza?id=2')).json.sum.income, 77777); assert.equal(await p.open(2), 200); assert.equal(await p.open(three), 404); assert.equal((await p.get('/api/jaiza?id=' + three)).code, 403); assert.equal((await p.post('/api/madaris', { name: 'Naya Madrasa' })).code, 403);
  assert.equal((await p.get('/api/users')).json.list.every(x => x.mid === 2), true);
});

test('email login, pehla password badalna lazmi, tala aur 2-step', async t => {
  const dir = folder(), boss = pass(), tmp = pass(), pw = pass(); oldDatabase(dir, [['admin', 'principal', '', boss]]); let s = await start(dir, { RENDER: '1' }); t.after(() => s.kill());
  let n = 0; const ip = () => ({ 'cf-connecting-ip': '10.0.' + (++n >> 8) + '.' + (n & 255) }), top = client(s); assert.equal(await top.login('admin', boss, ip()), 303);
  const mk = (login, more = {}) => top.post('/api/users', { name: 'Naib Sahab', login, role: 'naib', password: tmp, mid: 1, ...more });
  assert.equal((await mk('naib@masjid.pk')).code, 200); assert.equal((await mk('NAIB@masjid.pk')).code, 400, 'aik email aik hi account'); for (const bad of ['ghalat@', '<script>@x.pk', 'a@b']) assert.equal((await mk(bad)).code, 400, bad); for (const p of ['12345678', 'password1', 'chota1']) assert.equal((await mk('x@y.pk', { password: p })).code, 400, p);
  assert.equal((await mk('doosra@masjid.pk')).code, 200, 'aik naam ke do log ho sakte hain');
  const c = client(s); assert.equal(await c.login('Naib@Masjid.pk', tmp, ip()), 303); assert.equal(c.must, true);
  for (const u of ['/api/data', '/api/jaiza', '/api/users', '/plus.js']) assert.equal((await c.get(u)).code, 403, u); assert.match((await c.get('/')).text, /naya-password/); assert.equal((await c.post('/api/data', { changes: { db: { students: { del: ['1'] } } } })).code, 403);
  for (const [a, b] of [[tmp, tmp], ['chota1', 'chota1'], [pw, pw + 'x'], ['password1', 'password1']]) assert.equal((await c.post('/naya-password', enc({ password: a, again: b }))).code, 400); assert.equal((await c.post('/naya-password', enc({ password: pw, again: pw }))).code, 303); assert.equal((await c.data()).me.role, 'naib'); assert.equal(await client(s).login('naib@masjid.pk', tmp, ip()), 401, 'purana password khatam');
  // apna email aur password khud badalna: maujooda password lazmi
  assert.equal((await c.post('/api/mera', { act: 'login', login: 'naya@masjid.pk', old: 'ghalat' })).code, 400); assert.equal((await c.post('/api/mera', { act: 'login', login: 'doosra@masjid.pk', old: pw })).code, 400); assert.equal((await c.post('/api/mera', { act: 'login', login: 'naya@masjid.pk', old: pw })).code, 200);
  assert.equal(await client(s).login('naya@masjid.pk', pw, ip()), 303); assert.equal((await c.get('/api/mera')).json.list.length, 2); assert.equal((await c.post('/api/mera', { act: 'out' })).code, 200); assert.equal((await c.get('/api/mera')).json.list.length, 1);
  // 2-step
  const k = (await c.post('/api/mera', { act: '2on', old: pw })).json; assert.match(k.key, /^[A-Z2-7]{32}$/); const step = () => Math.floor(Date.now() / 30000); assert.equal((await c.post('/api/mera', { act: '2yes', code: '000000' })).code, 400); assert.equal((await c.post('/api/mera', { act: '2yes', code: P.code(k.key, step() - 1) })).code, 200);
  assert.equal((await c.get('/api/mera')).text.includes(k.key), false, 'kunji dobara nahin dikhti');
  const d = client(s), r = await d.call('POST', '/login', enc({ name: 'naya@masjid.pk', password: pw }), { 'content-type': 'application/x-www-form-urlencoded', ...ip() }); assert.equal(r.code, 200); assert.equal(r.head.get('set-cookie'), null, 'code ke baghair andar nahin'); const token = /name="token" value="(\w+)"/.exec(r.text)[1];
  const code = async x => (await d.call('POST', '/login/code', enc({ token, code: x }), { 'content-type': 'application/x-www-form-urlencoded', ...ip() })); assert.equal((await code('123123')).code, 401); assert.equal((await code(P.code(k.key, step() - 1))).code, 401, 'istemal shuda code dobara nahin'); const good = await code(P.code(k.key, step())); assert.equal(good.code, 303); assert.match(good.head.get('set-cookie'), /sid=[a-f0-9]{48}; HttpOnly; SameSite=Strict/); [d.cookie, d.dev] = ['sid', 'dev'].map(k => new RegExp(k + '=[a-f0-9]{48}').exec(good.head.get('set-cookie'))[0]);
  assert.equal((await top.post('/api/users', { edit: true, id: (await top.get('/api/users')).json.list.find(u => u.login === 'naya@masjid.pk').id, name: 'Naib Sahab', role: 'naib', mid: 1, two: false })).code, 200); assert.equal(await client(s).login('naya@masjid.pk', pw, ip()), 303, 'mobile gum: Admin 2-step band kar sakta hai');
  // alag alag internet se andaze: account band, magar asal malik apne purane device se phir bhi andar (2 ghalat code upar ginay ja chuke, kul 15)
  for (let i = 0; i < 13; i++) assert.equal(await client(s).login('naya@masjid.pk', 'andaza' + i, ip()), 401); assert.equal(await client(s).login('naya@masjid.pk', pw, ip()), 429); assert.equal(await d.login('naya@masjid.pk', pw, ip()), 303, 'pehchana hua device');
  const saved = look(dir, x => JSON.stringify([x.prepare('SELECT * FROM accounts').all(), x.prepare('SELECT * FROM sessions').all(), x.prepare('SELECT * FROM audit').all(), x.prepare('SELECT * FROM devices').all()])); for (const x of [pw, tmp, boss, c.cookie.slice(4), d.cookie.slice(4), d.dev.slice(4)]) assert.equal(saved.includes(x), false, 'password ya cookie database mein asal shakal mein nahin');
  await s.kill(); s = await start(dir, { API_LIMIT: '25' }); const f = client(s); await f.login('admin', boss); let stop = 0; for (let i = 0; i < 40; i++) if ((await f.get('/api/mera')).code === 429) stop++; assert.ok(stop >= 10, 'bohat zyada requests rukti hain');
});

test('amle ki hazri: apni khud, doosron ki sirf upar wala', async t => {
  const dir = folder(), boss = pass(), tmp = pass(), pw = pass(); oldDatabase(dir, [['admin', 'principal', '', boss]]); const s = await start(dir); t.after(() => s.kill()); const top = client(s); await top.login('admin', boss); const who = {}, id = {};
  for (const [role, name, more] of [['principal', 'Mohtamim'], ['nazim', 'Nazim'], ['naib', 'Naib'], ['teacher', 'Qari Salman', { cls: 'Hifz' }], ['accounts', 'Munshi']]) { id[role] = (await top.post('/api/users', { name, login: role + '@m.pk', role, password: tmp, mid: 1, ...more })).json.id; who[role] = client(s); await who[role].first(role + '@m.pk', tmp, pw); }
  const mark = (by, of, status, date = DAY) => who[by].save('hazri', [{ id: 'x', uid: id[of], date, status, name: 'Jhoota Naam', role: 'principal', by: 'koi aur', at: '2020' }]), row = async (r, date = DAY) => (await top.data()).data.db.hazri.find(x => x.uid === id[r] && x.date === date);
  for (const r of Object.keys(who)) { assert.equal((await mark(r, r, 'Present')).denied, 0, r); const x = await row(r); assert.deepEqual([x.status, x.self, x.name, x.role], ['Present', true, { principal: 'Mohtamim', nazim: 'Nazim', naib: 'Naib', teacher: 'Qari Salman', accounts: 'Munshi' }[r], r]); assert.ok(Date.now() - new Date(x.at) < 60000, 'waqt server ka'); }
  assert.equal((await top.data()).data.db.tatt.find(x => x.tid === 3 && x.date === DAY).by, undefined, 'Teachers mein pehle se hazir tha'); assert.equal((await mark('teacher', 'teacher', 'Present', day(-9))).denied, 1, 'purani tareekh nahin'); assert.equal((await mark('teacher', 'teacher', 'Present', day(1))).denied, 1, 'kal ki nahin'); assert.equal((await mark('teacher', 'naib', 'Absent')).denied, 1); assert.equal((await mark('accounts', 'teacher', 'Absent')).denied, 1); assert.equal((await mark('naib', 'nazim', 'Absent')).denied, 1, 'apne se upar nahin');
  assert.equal((await mark('naib', 'teacher', 'Absent')).denied, 0); assert.equal((await row('teacher')).by, 'Naib'); assert.equal((await top.data()).data.db.tatt.find(x => x.tid === 3 && x.date === DAY).status, 'Absent', 'Teachers mein bhi wohi'); assert.equal((await mark('teacher', 'teacher', 'Present')).denied, 1, 'bare ne lagayi to khud nahin badal sakta'); assert.equal((await mark('nazim', 'teacher', 'Late', day(-3))).denied, 0);
  assert.deepEqual((await who.teacher.data()).data.db.hazri.map(x => x.uid), [id.teacher, id.teacher], 'Qari ko sirf apni dikhti hai');
  const j = (await who.principal.get('/api/jaiza')).json; assert.deepEqual([j.sum.students, j.sum.qari, j.sum.nazim, j.sum.naib, j.sum.muhtamim, j.sum.marked, j.sum.present, j.sum.qarip, j.sum.nazimp], [2, 1, 1, 1, 1, 2, 1, 0, 1]); assert.deepEqual(j.fees.map(f => [f.name, f.fee, f.paid]), [['Ahmed', 1000, false], ['Bilal', 500, false]]); assert.deepEqual(j.classes.map(c => [c.name, c.marked, c.present, c.absent]), [['Hifz', 1, 1, 0], ['Nazra', 1, 0, 1]]);
  for (const r of ['teacher', 'accounts']) assert.equal((await who[r].get('/api/jaiza')).code, 403, r); const reg = (await who.teacher.get('/api/register')).json; assert.deepEqual([reg.students.map(x => x.name), reg.staff.map(x => x.name)], [['Ahmed'], ['Qari Salman']]);
  // naib nazim madrase ka poora nizam chalata hai
  assert.equal((await who.naib.save('accounts', [{ id: 70, kind: 'Income', type: 'Fees', sid: 1, amount: 1000, date: DAY }])).denied, 0); assert.equal((await who.naib.save('events', [{ id: 71, title: 'Salana Jalsa', date: day(5) }])).denied, 0); assert.equal((await who.naib.save('expenses', [{ id: 72, c: 'Event: Salana Jalsa', a: 500, d: DAY, ev: 71 }])).denied, 0);
  const m = (await top.get('/api/madaris')).json; assert.deepEqual([m.sum.paid, m.sum.paidsum, m.sum.feetotal, m.sum.income, m.sum.expense, m.list[0].qarip], [1, 1000, 1500, 6000, 1200, 0], 'Admin ki fehrist foran taaza');
  assert.equal((await who.naib.post('/api/users', { name: 'x', login: 'x@m.pk', role: 'teacher', password: tmp, cls: 'Hifz' })).code, 403, 'naib login nahin banata');
});

// abhi live app ki database ki shakal: accounts mein mid, madaris, store aur store_2, tasveerein data ke andar
function liveShape(dir, boss) {
  const a = STORE(); a.db.students[0].photo = PIC('ahmed'); a.db.students[1].photo = PIC('ahmed'); a.db.satt = Array.from({ length: 300 }, (_, i) => ({ id: 1000 + i, sid: 1 + i % 2, cls: i % 2 ? 'Nazra' : 'Hifz', date: day(-Math.floor(i / 2)), status: i % 7 ? 'Present' : 'Absent', by: 'Qari' }));
  oldDatabase(dir, [['admin', 'principal', '', boss], ['Qari Salman', 'teacher', 'Hifz', boss + 'q']], a); const db = new DatabaseSync(path.join(dir, 'madarsa.db')), b = { db: { classes: ['Qaida'], students: [{ id: 1, name: 'Doosra', cls: 'Qaida' }] }, auth: { n: 'Madrasa Do' } };
  db.exec(`CREATE TABLE n(id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT UNIQUE COLLATE NOCASE NOT NULL, role TEXT NOT NULL, cls TEXT NOT NULL DEFAULT '', salt TEXT NOT NULL, hash TEXT NOT NULL, mid INTEGER NOT NULL DEFAULT 1); INSERT INTO n SELECT id,name,role,cls,salt,hash,1 FROM accounts; DROP TABLE accounts; ALTER TABLE n RENAME TO accounts; UPDATE accounts SET role='director', mid=0 WHERE name='admin';
    CREATE TABLE madaris(id INTEGER PRIMARY KEY, name TEXT NOT NULL, area TEXT NOT NULL DEFAULT '', city TEXT NOT NULL DEFAULT '', phone TEXT NOT NULL DEFAULT '', active INTEGER NOT NULL DEFAULT 1, at TEXT NOT NULL); INSERT INTO madaris VALUES(1,'Darul Uloom Memon','New Memon Masjid','Karachi','',1,'x'),(2,'Madrasa Do','','Karachi','',1,'x'); CREATE TABLE store_2(rev INTEGER PRIMARY KEY, json TEXT NOT NULL, at TEXT NOT NULL)`);
  db.prepare('INSERT INTO store_2 VALUES(5,?,?)').run(JSON.stringify(b), 'x'); db.close(); return { a, b };
}
test('live app ka purana data: har harf naye khane mein, purana wahin mehfooz', async t => {
  const dir = folder(), boss = pass(), { a, b } = liveShape(dir, boss); let s = await start(dir); t.after(() => s.kill()); const c = client(s); assert.equal(await c.login('admin', boss), 303); assert.equal(await client(s).login('qari salman', boss + 'q'), 303, 'purana username aur password');
  const sorted = x => { for (const k of ['satt', 'prog', 'tatt', 'hazri']) x.db[k]?.sort((p, q) => String(p.id) < String(q.id) ? -1 : 1); return x; }, same = async () => assert.deepEqual(sorted(JSON.parse((await c.get('/backup.json')).text)), sorted(structuredClone(a))); await same();
  assert.equal(look(dir, d => d.prepare('SELECT COUNT(*) n FROM photos').get().n), 1, 'aik jaisi tasveer aik hi dafa'); assert.deepEqual(look(dir, d => JSON.parse(d.prepare('SELECT json FROM store WHERE rev=41').get().json)), a, 'purani table waisi hi'); assert.ok(look(dir, d => d.prepare('SELECT COUNT(*) n FROM accounts').get().n, 'backups/pehle-portal.db') === 2);
  const v = await c.data(); assert.equal(v.rev, 42); assert.ok(v.data.db.satt.length < 300 && v.data.db.satt.length >= 240, 'app ko sirf haal ke din: ' + v.data.db.satt.length); await c.open(2); const d2 = (await c.data()).data; assert.deepEqual([d2.db.students, d2.auth.n], [b.db.students, 'Madrasa Do']); await c.open(1);
  await s.kill(); s = await start(dir); c.at = s; await same(); assert.equal((await c.data()).rev, 42, 'dobara chalne par kuch na badle');
  // purana mahina register se
  const old = day(-149).slice(0, 7), r = (await c.get('/api/register?m=' + old)).json, want = a.db.satt.filter(x => x.date.startsWith(old) && x.sid === 1); assert.equal(r.students[0].p + r.students[0].a, want.length); assert.ok(want.length > 0);
  // tabdeeliyan aur un ki wapsi: tasveer, hazri, tarteeb, naam
  const rev = (await c.data()).rev, was = (await c.get('/backup.json')).text; await c.save('students', [{ ...a.db.students[1], name: 'Badla hua', photo: PIC('nayi') }, { id: 50, name: 'Naya', cls: 'Hifz' }], ['1']); await c.save('satt', [{ id: 'n1', sid: 1, cls: 'Hifz', date: DAY, status: 'Leave' }, { id: 1002, sid: 1, cls: 'Hifz', date: day(-1), status: 'Leave' }]); await c.post('/api/data', { changes: { name: 'Naya Naam', pay: 'Easypaisa' } });
  let now = (await c.data()).data; assert.deepEqual(now.db.students.map(x => x.name), ['Naya', 'Badla hua']); assert.equal(now.db.satt.filter(x => x.sid === 1 && x.date === DAY).length, 1, 'aik din mein aik hi hazri'); assert.equal((await c.get(now.db.students[1].photo)).code, 200);
  const l = (await c.get('/api/versions')).json.list; assert.deepEqual([l[0].now, l.at(-1).rev, l.length], [true, rev, 4]); assert.equal((await c.post('/api/versions', { rev, mid: 1 })).code, 200); const back = JSON.parse((await c.get('/backup.json')).text), first = JSON.parse(was); first.auth.n = back.auth.n; assert.deepEqual(sorted(back), sorted(first), 'sab wapas'); assert.equal((await c.post('/api/versions', { rev: l[0].rev, mid: 1 })).code, 200, 'wapsi bhi wapas ho sakti hai'); assert.equal((await c.data()).data.db.students[0].name, 'Naya');
});

test('3000 madaris: talash, ginti aur save tez', async t => {
  const dir = folder(), boss = pass(); oldDatabase(dir, [['admin', 'principal', '', boss]]); const s = await start(dir); t.after(() => s.kill()); const c = client(s); await c.login('admin', boss); const T = {}, time = async (k, f) => { const a = Date.now(), r = await f(); T[k] = Date.now() - a; return r; };
  for (let r = 0; r < 2; r++) assert.equal((await time('1500 madaris add', () => c.post('/api/madaris', { names: Array.from({ length: 1500 }, (_, i) => `Madrasa ${r * 1500 + i}, Ilaqa ${i % 40}, ${['Karachi', 'Lahore', 'Multan'][i % 3]}`) }))).json.added, 1500);
  const list = (q = '') => c.get('/api/madaris' + q).then(r => r.json), a = await time('fehrist', () => list()); assert.deepEqual([a.total, a.list.length, a.sum.n, a.cities.length], [3001, 30, 3001, 3]); const b = await time('talash', () => list('?q=Madrasa 2999')); assert.deepEqual(b.list.map(m => m.name), ['Madrasa 2999']); assert.equal((await list('?city=Lahore')).total, 1000); assert.equal((await list('?p=100')).list.length, 1); assert.equal((await list("?q=%25' OR 1=1 --")).total, 0, 'SQL injection'); assert.equal((await list('?f=log&p=1')).page, 1);
  const kids = Array.from({ length: 300 }, (_, i) => ({ id: i + 1, name: 'Bacha ' + i, cls: 'Hifz', fee: 1000 })), ids = Array.from({ length: 40 }, (_, i) => 100 + i);
  for (const id of ids) { await c.open(id); await c.save('classes', ['Hifz']); await c.save('students', kids); } const one = client(s); one.cookie = c.cookie; one.mid = ids.at(-1);
  await time('300 bachon ki hazri', () => one.save('satt', kids.map(k => ({ id: 'a' + k.id, sid: k.id, cls: 'Hifz', date: DAY, status: k.id % 10 ? 'Present' : 'Absent' })))); const sum = (await time('fehrist, data ke saath', () => list())).sum; assert.deepEqual([sum.students, sum.marked, sum.present, sum.nahin], [2 + 40 * 300, 302, 271, 39]); assert.equal((await list('?f=hazri')).total, 39);
  console.log(Object.entries(T).map(([k, v]) => `${k}: ${v} ms`).join(' | ')); for (const k of ['fehrist', 'talash', 'fehrist, data ke saath', '300 bachon ki hazri']) assert.ok(T[k] < 1500, `${k} ${T[k]} ms`);
  const size = look(dir, d => d.prepare("SELECT length(j) n FROM rows WHERE t='satt' AND mid=?").get(ids.at(-1)).n); console.log(`300 bachon ki aik din ki hazri: ${size} byte`); assert.ok(size < 12000); assert.equal(look(dir, d => d.prepare("SELECT COUNT(*) n FROM audit WHERE tbl='satt' AND mid=?").get(ids.at(-1)).n), 1, 'record mein aik satar');
});
