// Kaun kya dekh aur kar sakta hai. Natije yahan haath se likhe hain, access.js se nahin liye.
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('fs'), path = require('path');
const { start, client, folder, pass, oldDatabase, look, STORE, DAY } = require('./madad');
const TABLES = Object.keys(STORE().db).filter(t => t !== 'users'), MONEY = ['accounts', 'salaries', 'expenses', 'khata'];
const NEW = t => t === 'classes' ? 'Class ' + Math.random() : { id: 'n' + Math.random().toString(36).slice(2, 10), name: 'x', cls: 'Hifz', sid: 1, amount: 10, a: 10, total: 10, ...(t === 'events' && { title: 'Jalsa', date: DAY }) };

test('purani database: ohday badalte hain, data aur password nahin', async t => {
  const dir = folder(), P = [pass(), pass(), pass(), pass()];
  oldDatabase(dir, [['Mohtamim Sahab', 'principal', '', P[0]], ['admin', 'principal', '', P[1]], ['Nazim Sahab', 'nazim', '', P[2]], ['Qari Salman', 'teacher', 'Hifz', P[3]]]);
  const before = look(dir, d => d.prepare('SELECT id, name, salt, hash FROM accounts ORDER BY id').all());
  let s = await start(dir); t.after(() => s.kill());
  const role = () => look(dir, d => d.prepare('SELECT name, role, cls, mid FROM accounts ORDER BY id').all().map(x => ({ ...x })));
  const want = [{ name: 'Mohtamim Sahab', role: 'principal', cls: '', mid: 0 }, { name: 'admin', role: 'director', cls: '', mid: 0 }, { name: 'Nazim Sahab', role: 'nazim', cls: '', mid: 1 }, { name: 'Qari Salman', role: 'teacher', cls: 'Hifz', mid: 1 }];
  assert.deepEqual(role(), want);
  assert.deepEqual(look(dir, d => d.prepare('SELECT id, name, salt, hash FROM accounts ORDER BY id').all()), before, 'password waise hi');
  assert.deepEqual(look(dir, d => JSON.parse(d.prepare('SELECT json FROM store ORDER BY rev DESC LIMIT 1').get().json)), STORE(), 'data waisa hi');
  assert.equal(look(dir, d => d.prepare("SELECT role FROM accounts WHERE name='admin'").get().role, 'backups/pehle-ohday.db'), 'principal', 'pehle ki copy');
  for (const [name, p] of [['admin', P[1]], ['mohtamim sahab', P[0]], ['Nazim Sahab', P[2]], ['Qari Salman', P[3]]]) assert.equal(await client(s).login(name, p), 303, name);
  await s.kill(); s = await start(dir); assert.deepEqual(role(), want, 'dobara chalne par kuch na badle');
  const c = client(s); await c.login('admin', P[1]); const l = (await c.get('/api/madaris')).json.list;
  assert.deepEqual(l.map(m => [m.id, m.name, m.area, m.students, m.income, m.expense]), [[1, 'Darul Uloom Memon', 'New Memon Masjid', 2, 5000, 700]]);
});

test('har ohda, madaris aur users', async t => {
  const dir = folder(), boss = pass(), pw = pass(), given = pass(); oldDatabase(dir, [['admin', 'principal', '', boss]]);
  const s = await start(dir); t.after(() => s.kill());
  const top = client(s); assert.equal(await top.login('admin', boss), 303);
  const add = async (c, name, role, more = {}) => { const r = await c.post('/api/users', { name, role, password: given, cls: '', mid: 1, ...more }); if (r.code === 200) assert.equal(await client(s).first(name, given, pw), 303, name); return r; };
  const who = {}, login = async (name, role) => { const c = client(s); assert.equal(await c.login(name, pw), 303, name); return who[role] = c; };
  who.director = top;
  for (const [role, more] of [['admin'], ['principal'], ['nazim'], ['naib'], ['teacher', { cls: 'Hifz' }], ['accmanager'], ['accounts']]) { assert.equal((await add(top, 'u-' + role, role, more)).code, 200, role); await login('u-' + role, role); }
  assert.equal((await add(top, 'u-tamam', 'principal', { mid: 0 })).code, 200); const roam = client(s); await roam.login('u-tamam', pw);

  await t.test('kaun kya dekhta hai', async () => {
    const all = TABLES, see = { director: all, admin: all, principal: all, nazim: all, naib: all, teacher: ['classes', 'students', 'satt', 'prog', 'notices', 'results', 'events'], accmanager: ['classes', 'students', 'teachers', 'events', ...MONEY], accounts: ['classes', 'students', 'teachers', 'events', ...MONEY] };
    for (const r in see) { const d = (await who[r].data()).data; assert.deepEqual(TABLES.filter(x => d.db[x].length).sort(), [...see[r]].sort(), r); assert.equal(!!d.pay, see[r].includes('accounts'), r + ' payment'); }
    const q = (await who.teacher.data()).data.db; assert.deepEqual([q.students.map(x => x.name), q.classes, q.satt.length, q.students[0].fee], [['Ahmed'], ['Hifz'], 1, undefined], 'Qari sirf apni class, fees nahin');
  });

  await t.test('kaun kya likh sakta hai', async () => {
    const may = { director: TABLES, admin: TABLES, principal: TABLES, nazim: TABLES, naib: TABLES, teacher: ['satt', 'prog', 'results'], accmanager: MONEY, accounts: MONEY };
    for (const r in may) for (const tb of TABLES.filter(x => x !== 'hazri')) { // hazri ka apna qaida: portal.test.js
      const x = NEW(tb), a = await who[r].save(tb, [x]), key = x.id || x, there = (await top.data()).data.db[tb].some(y => (y.id || y) === key);
      assert.equal(there, may[r].includes(tb), `${r} -> ${tb}`); assert.equal(a.denied, there ? 0 : 1);
    }
  });

  await t.test('Accounts sirf naya likhta hai, Accounts Manager badal bhi sakta hai', async () => {
    const get = async () => (await top.data()).data.db.accounts.find(x => x.id === 7), old = await get();
    await who.accounts.save('accounts', [{ ...old, amount: 1 }]); await who.accounts.save('accounts', [], ['7']); assert.deepEqual(await get(), old);
    await who.accmanager.save('accounts', [{ ...old, amount: 6000 }]); assert.equal((await get()).amount, 6000);
    await who.accmanager.save('accounts', [], ['7']); assert.equal(await get(), undefined);
  });

  await t.test('Qari doosri class ko haath nahin laga sakta', async () => {
    await who.teacher.save('satt', [{ id: 6, sid: 2, cls: 'Nazra', status: 'Present' }, { id: 77, sid: 2, cls: 'Hifz', status: 'Present' }], ['6']);
    const l = (await top.data()).data.db.satt; assert.equal(l.find(x => x.id === 6).status, 'Absent'); assert.equal(l.some(x => x.id === 77), false);
  });

  await t.test('madaris: sirf bare ohday add karte hain, har ek ka data alag', async () => {
    for (const r of ['principal', 'nazim', 'naib', 'teacher', 'accmanager', 'accounts']) { const see = r === 'principal'; assert.equal((await who[r].get('/api/madaris')).code, see ? 200 : 403, r); assert.equal((await who[r].post('/api/madaris', { name: 'Chori ka Madrasa' })).code, 403, r); assert.equal(await who[r].open(1), see ? 200 : 403, r); }
    assert.equal((await roam.get('/api/madaris')).json.boss, false); assert.equal((await roam.post('/api/madaris', { name: 'Mohtamim ka Madrasa' })).code, 403);
    const two = (await who.admin.post('/api/madaris', { name: 'Madrasa Do', area: 'Saddar' })).json.id; assert.equal(two, 2);
    assert.deepEqual((await top.post('/api/madaris', { names: ['Madrasa Teen, Korangi, Sector 5', '', 'madrasa do, saddar', 'ab', 'Madrasa <b>Char</b>'] })).json, { ok: true, added: 2, skip: ['madrasa do', 'ab'] });
    const list = (await roam.get('/api/madaris')).json.list; assert.deepEqual(list.map(m => [m.name, m.area]), [['Darul Uloom Memon', 'New Memon Masjid'], ['Madrasa Do', 'Saddar'], ['Madrasa Teen', 'Korangi'], ['Madrasa ‹b›Char‹/b›', '']]);
    assert.equal(await roam.open(2), 200); let d = await roam.data(); assert.equal(d.me.mname, 'Madrasa Do'); assert.equal(d.data.db.students.length, 0, 'naya madrasa khali');
    await roam.save('classes', ['Qaida']); await roam.save('students', [{ id: 1, name: 'Doosre ka bacha', cls: 'Qaida' }]);
    assert.equal((await top.data()).data.db.students.find(x => x.id === 1).name, 'Ahmed', 'pehla madrasa waisa hi');
    assert.equal((await add(top, 'nazim-do', 'nazim', { mid: 2 })).code, 200); const n2 = client(s); assert.equal(await n2.login('nazim-do', pw), 303);
    d = await n2.data(); assert.deepEqual([d.me.mid, d.me.all, d.data.db.students.map(x => x.name)], [2, false, ['Doosre ka bacha']]);
    n2.mid = 1; assert.equal((await n2.post('/api/data', { changes: { db: { students: { del: ['1'] } } } })).code, 409, 'ghalat madrase mein save nahin'); n2.mid = 2;
    assert.equal((await add(top, 'qari-do', 'teacher', { mid: 2, cls: 'Hifz' })).code, 400, 'us madrase mein yeh class nahin'); assert.equal((await add(top, 'qari-do', 'teacher', { mid: 2, cls: 'Qaida' })).code, 200);
    // AI ki tajweez doosre madrase mein save na ho
    const p = (await roam.post('/api/ask', { text: 'یوسف صاحب نے زکوٰۃ کے 5 ہزار دیے' })).json; assert.equal(p.type, 'confirm', p.text); await roam.open(1);
    const y = (await roam.post('/api/confirm', { token: p.token, yes: true })).json; assert.ok(!y.saved, y.text); assert.equal((await top.data()).data.db.accounts.some(x => x.amount === 5000), false);
    // naam Settings se badle to list mein bhi badle
    await top.post('/api/data', { changes: { name: 'Darul Uloom Memon Naya' } }); assert.equal((await top.get('/api/madaris')).json.list[0].name, 'Darul Uloom Memon Naya');
    await top.post('/api/madaris', { id: 1, name: 'Darul Uloom Memon', area: 'New Memon Masjid', city: 'Karachi' }); assert.equal((await top.data()).data.auth.n, 'Darul Uloom Memon');
    // band karna: log bahar, data mehfooz
    assert.equal((await top.post('/api/madaris/state', { id: 2, active: false })).code, 200); assert.equal((await n2.get('/api/data')).code, 401); assert.equal(await client(s).login('nazim-do', pw), 403);
    await top.post('/api/madaris/state', { id: 2, active: true }); assert.equal((await n2.data()).data.db.students.length, 1);
  });

  await t.test('users: apne se neeche walon ko hi', async () => {
    assert.equal((await who.teacher.get('/api/users')).code, 403);
    // Accounts Portal wale: sirf accounts ke logon ke naam aur ohda, aur kuch nahin
    for (const r of ['naib', 'accmanager', 'accounts']) { const n = (await who[r].get('/api/users')).json; assert.deepEqual(n.list.map(x => Object.keys(x).join()), ['name,role', 'name,role'], r); assert.deepEqual(n.list.map(x => x.role).sort(), ['accmanager', 'accounts'], r); assert.deepEqual([n.roles, n.madaris], [[], undefined], r); assert.equal((await add(who[r], 'chor', 'teacher', { cls: 'Hifz' })).code, 403, r); assert.equal((await who[r].post('/api/users/delete', { id: 1 })).code, 403, r); }
    assert.deepEqual((await who.principal.get('/api/users')).json.roles, ['nazim', 'naib', 'teacher', 'accmanager', 'accounts']); assert.equal((await who.principal.get('/api/users')).json.list.some(u => u.role === 'director' || u.role === 'admin' || u.mid !== (u.role === 'principal' ? 0 : 1)), false, 'Admin ke account nahin dikhte');
    assert.deepEqual((await who.admin.get('/api/users')).json.roles, ['principal', 'nazim', 'naib', 'teacher', 'accmanager', 'accounts']);
    for (const [r, role] of [['nazim', 'nazim'], ['nazim', 'principal'], ['nazim', 'admin'], ['nazim', 'director'], ['naib', 'teacher'], ['accmanager', 'accounts'], ['principal', 'principal'], ['principal', 'admin'], ['principal', 'director'], ['admin', 'admin'], ['admin', 'director'], ['admin', 'kuch-bhi']]) assert.notEqual((await add(who[r], 'chor', role, { cls: 'Hifz' })).code, 200, `${r} -> ${role}`);
    assert.equal((await add(who.principal, 'naib-ek', 'naib', { mid: 2 })).code, 200); assert.equal((await top.get('/api/users?mid=2')).json.list.find(u => u.name === 'naib-ek').mid, 2, 'Mohtamim kisi bhi madrase mein amla rakh sakta hai');
    const all = [...(await top.get('/api/users')).json.list, ...(await top.get('/api/users?mid=2')).json.list], id = n => all.find(u => u.name === n).id;
    // Nazim: sirf apne madrase ke Naib, Ustad aur Accounts ke login, chahe kuch bhi likhe
    const nz = (await who.nazim.get('/api/users?mid=2')).json; assert.deepEqual([nz.mid, nz.roles, nz.list.every(u => u.mid === 1)], [1, ['naib', 'teacher', 'accmanager', 'accounts'], true]);
    assert.equal((await add(who.nazim, 'naib-nz', 'naib', { mid: 2 })).code, 200); const mine = async () => (await top.get('/api/users')).json.list.find(u => u.name === 'naib-nz'), nn = await mine(); assert.equal(nn.mid, 1, 'hamesha apne madrase mein');
    assert.equal((await who.nazim.post('/api/users', { edit: true, id: nn.id, name: 'naib-nz', role: 'teacher', cls: 'Nazra' })).code, 200); assert.equal((await who.nazim.post('/api/users', { edit: true, id: nn.id, name: 'naib-nz', role: 'nazim' })).code, 400); assert.deepEqual([(await mine()).role, (await mine()).cls], ['teacher', 'Nazra']);
    assert.equal((await add(top, 'nazim-barabar', 'nazim')).code, 200); const barabar = (await top.get('/api/users')).json.list.find(u => u.name === 'nazim-barabar').id;
    for (const x of [barabar, ...['u-nazim', 'nazim-do', 'qari-do', 'u-principal', 'u-tamam', 'u-admin', 'admin'].map(id)]) { assert.equal((await who.nazim.post('/api/users/delete', { id: x })).code, 400); assert.equal((await who.nazim.post('/api/users', { edit: true, id: x, name: 'x', role: 'naib', password: pw })).code, 400); }
    assert.equal((await who.nazim.post('/api/users/delete', { id: nn.id })).code, 200); assert.equal(await mine(), undefined);
    assert.equal((await who.admin.post('/api/users/delete', { id: id('admin') })).code, 400); for (const n of ['u-tamam', 'admin', 'u-admin']) assert.equal((await who.principal.post('/api/users/delete', { id: id(n) })).code, 400, 'barabar ya upar wale ko nahin: ' + n); assert.equal((await top.post('/api/users/delete', { id: id('admin') })).code, 400, 'khud ko nahin');
    assert.equal((await who.admin.post('/api/users', { edit: true, id: id('admin'), name: 'admin', role: 'teacher', password: pw, mid: 1, cls: 'Hifz' })).code, 400, 'Admin Director ka password nahin badal sakta');
    assert.equal((await add(top, 'U-NAZIM', 'naib')).code, 400, 'naam dobara'); assert.equal((await add(top, 'chota', 'naib', { password: '1234567' })).code, 400);
    assert.equal((await top.post('/api/users', { edit: true, id: id('u-naib'), name: 'u-naib', role: 'naib', password: '', mid: 1 })).code, 200); assert.equal((await who.naib.get('/api/data')).code, 401, 'badalne ke baad dobara login'); assert.equal(await who.naib.login('u-naib', pw), 303, 'purana password chalta rahe');
    assert.equal((await top.post('/api/users/delete', { id: id('naib-ek') })).code, 200); assert.equal(await client(s).login('naib-ek', pw), 401);
  });

  await t.test('backup, audit aur versions sirf Mohtamim se upar', async () => {
    for (const r of ['nazim', 'naib', 'teacher', 'accmanager', 'accounts']) for (const u of ['/backup.json', '/audit', '/api/versions', '/api/sehat']) assert.equal((await who[r].get(u)).code, 403, r + u);
    for (const u of ['/backup.json', '/audit', '/api/versions', '/api/sehat']) assert.equal((await who.principal.get(u)).code, 200, u);
    assert.equal((await who.nazim.post('/api/versions', { rev: 41, mid: 1 })).code, 403); assert.equal((await who.nazim.post('/api/restore', { data: '{}', sure: 'HAAN' })).code, 403);
    assert.equal(/Madrasa Do|nazim-do/.test((await who.principal.get('/audit')).text), false, 'doosre madrase ka record nahin dikhta');
  });
});

test('naya, khali server: pehla password Admin Director banata hai', async t => {
  const dir = folder(), p = pass(), s = await start(dir); t.after(() => s.kill()); const c = client(s);
  assert.equal(await c.login('admin', 'chota'), 403); assert.equal(await c.login('admin', p), 303); const d = await c.data(); assert.deepEqual([d.me.role, d.me.all, d.me.title], ['director', true, 'Admin Director']);
  assert.ok(fs.existsSync(path.join(dir, 'backups')));
});
