// Naya account (koi bhi email), "admin" ki jagah email, aur Gtech AI ke auzaar (naqli AI server ke saath, asli par paise lagte hain).
const { test } = require('node:test'), assert = require('node:assert/strict'), http = require('http');
const { start, client, folder, pass } = require('./madad');
const enc = o => new URLSearchParams(o).toString(), sid = r => /sid=[a-f0-9]+/.exec(r.head.get('set-cookie') || '')?.[0] || '';
// poora raasta: email + password, phir naam aur madrasa
async function banao(s, email, password, full, madrasa, area = '') {
  const c = client(s), a = await c.post('/login', enc({ name: email, password })), token = /name="token" value="(\w+)"/.exec(a.text)?.[1]; if (!token) return { c, r: a };
  const r = await c.post('/login/naya', enc({ token, full, madrasa, area })); c.cookie = sid(r); if (c.cookie) c.mid = (await c.data()).me.mid; return { c, r, a, token };
}

test('koi bhi email se account: apna alag khali madrasa, kisi aur ka kuch nahin', async t => {
  const p = pass(), s = await start(folder(), { APP_PASSWORD: p, NAYA_IP: '4', KHUD_MB: '0.3' }); t.after(() => s.kill()); const boss = client(s); await boss.login('admin', p);
  const nb = await boss.naib(1); await nb.save('students', [{ id: 1, name: 'Raaz Wala Bacha', cls: 'Hifz' }]);
  const home = (await client(s).get('/')).text; assert.match(home, /Create account/); assert.doesNotMatch(home, />\s*(Login|Log in|لاگ ان)\s*</, 'login ka button nahin');
  // kamzor password aur ghalat email: account nahin banta
  for (const [n, w] of [['ali@gmail.com', 'chota1'], ['zubair@gmail.com', 'zubair123'], ['ali@@x', pass()], ['ali@x', pass()]]) { const r = await client(s).post('/login', enc({ name: n, password: w })); assert.equal(r.code, 400, n + w); assert.equal(sid(r), ''); }
  const w1 = pass(), { c: ali, r, a, token } = await banao(s, 'ali@gmail.com', w1, 'Ali Raza', 'Madrasa Noor', 'Saddar'); assert.equal(r.code, 303, r.text);
  assert.match(r.head.get('set-cookie'), /sid=[a-f0-9]{48}; HttpOnly; SameSite=Strict; Path=\/; Max-Age=2592000/); assert.doesNotMatch(a.text, new RegExp(w1), 'password safhe par wapas nahin likha'); assert.equal(sid(a), '', 'pehle qadam par andar nahin');
  const d = await ali.data(); assert.deepEqual([d.me.role, d.me.mname, d.me.all, d.me.many, d.data.db.students.length], ['sarbarah', 'Madrasa Noor', false, false, 0]); assert.equal((await ali.get('/')).head.get('x-app'), '1');
  assert.equal((await client(s).post('/login/naya', enc({ token, full: 'Chor', madrasa: 'Chor Madrasa' }))).code, 401, 'aik token aik dafa');
  // apna sara kaam kar sakta hai
  assert.equal((await ali.save('classes', ['Hifz'])).denied, 0); assert.equal((await ali.save('students', [{ id: 5, name: 'Umar', cls: 'Hifz', fee: 500 }])).denied, 0); assert.equal((await ali.save('accounts', [{ id: 6, kind: 'Income', type: 'Zakat', amount: 100, date: '2026-01-01' }])).denied, 0);
  const u = await ali.post('/api/users', { name: 'Qari Ek', login: 'qari@ek.pk', role: 'teacher', cls: 'Hifz' }); assert.equal(u.code, 200, u.text); const q = client(s); assert.equal((await q.join(u.json.key, pass())).code, 303); assert.equal(q.mid, ali.mid);
  for (const role of ['director', 'admin', 'principal', 'sarbarah']) assert.ok([400, 403].includes((await ali.post('/api/users', { name: 'X', login: role + '@x.pk', role })).code), role); assert.ok(!(await ali.get('/api/users')).json.roles.includes('sarbarah'));
  // doosre madaris band
  for (const u of ['/api/madaris', '/audit', '/api/log', '/backup.json?m=1']) assert.equal((await ali.get(u)).code, 403, u); for (const u of ['/api/jaiza?id=1', '/api/bache?id=1', '/api/users?mid=1']) assert.ok(!(await ali.get(u)).text.includes('Raaz'), u);
  assert.equal((await ali.get('/api/jaiza?id=1')).code, 403); assert.equal((await ali.post('/api/email', { to: 'x@x.pk', text: 'x' })).code, 403, 'malik ki Gmail se email nahin');
  const say = JSON.stringify((await ali.post('/api/ask', { text: 'تمام طلباء کی فہرست دکھاؤ', mid: 1 })).json); assert.doesNotMatch(say, /Raaz/);
  // wahi email dobara: sahi password se khulta hai, ghalat se nahin
  const again = client(s); assert.equal(await again.login('ALI@gmail.com', w1), 303); assert.equal((await again.data()).me.mname, 'Madrasa Noor'); const bad = await client(s).post('/login', enc({ name: 'ali@gmail.com', password: 'ghalat-123' })); assert.equal(bad.code, 401); assert.match(bad.text, /pehle se hai/);
  // wahi naam aur ilaqa: saaf baat, account nahin banta. Phir ilaqa badal kar ban jata hai.
  const two = await banao(s, 'bilal@yahoo.com', pass(), 'Bilal', 'madrasa noor', 'saddar'); assert.equal(two.r.code, 400); assert.match(two.r.text, /pehle se hai/); const fix = await two.c.post('/login/naya', enc({ token: two.token, full: 'Bilal', madrasa: 'Madrasa Noor', area: 'Malir' })); assert.equal(fix.code, 303); two.c.cookie = sid(fix); two.c.mid = (await two.c.data()).me.mid; assert.notEqual(two.c.mid, ali.mid); assert.equal((await two.c.data()).data.db.students.length, 0);
  // Mohtamim ko nahin, Admin ko dikhte hain
  const mk = (await boss.post('/api/users', { name: 'Mohtamim', login: 'm@m.pk', role: 'principal', idara: 1, mid: 0 })).json, m = client(s); await m.join(mk.key, pass()); assert.doesNotMatch((await m.get('/api/madaris')).text, /Madrasa Noor/); const sab = (await boss.get('/api/madaris')).json; assert.equal(sab.list.filter(x => x.name === 'Madrasa Noor').length, 2); assert.match(sab.list.find(x => x.id === ali.mid).log.nazim.join(), /Ali Raza/); assert.equal(sab.list.find(x => x.id === ali.mid).nazim, 1);
  // jagah ki hadd: sirf khud aane walon par
  const bhari = Array.from({ length: 30 }, (_, i) => ({ id: 100 + i, title: 'E', body: 'x'.repeat(15000), to: 'All', date: '2026-01-01' })); await ali.save('notices', bhari); assert.equal((await ali.save('notices', [{ id: 999, title: 'Aur', body: 'y', to: 'All', date: '2026-01-01' }])).denied, 1); await nb.save('notices', bhari); assert.equal((await nb.save('notices', [{ id: 999, title: 'Aur', body: 'y', to: 'All', date: '2026-01-01' }])).denied, 0);
  // aik internet se ginti ki hadd
  await banao(s, 'c@c.pk', pass(), 'Cee', 'Madrasa Cee'); const five = await banao(s, 'd@d.pk', pass(), 'Dee', 'Madrasa Dee'); assert.equal(five.r.code, 429);
});

test('"admin" ka naam khatam: apna email aur naya password', async t => {
  const p = pass(), s = await start(folder(), { APP_PASSWORD: p }); t.after(() => s.kill()); const c = client(s), old = client(s); await c.login('admin', p); await old.login('admin', p);
  assert.match((await c.get('/')).text, /action="\/mera-email"/); const go = (email, password, again = password, full = 'Zimmedar') => c.post('/mera-email', enc({ full, email, password, again })), np = pass();
  for (const a of [['na-email', np], ['z@z.pk', 'chota1'], ['z@z.pk', np, np + 'x'], ['z@z.pk', p], ['z@z.pk', np, np, '']]) assert.equal((await go(...a)).code, 400, JSON.stringify(a[0]));
  // kisi aur ke email par qabza nahin
  const other = await banao(s, 'aur@koi.pk', pass(), 'Aur Koi', 'Madrasa Aur'); assert.equal((await go('aur@koi.pk', np)).code, 400); assert.equal((await other.c.data()).me.role, 'sarbarah');
  const r = await go('z@z.pk', np); assert.equal(r.code, 303, r.text); c.cookie = sid(r); const d = await c.data(); assert.deepEqual([d.me.role, d.me.name, d.me.all], ['director', 'Zimmedar', true]); assert.equal((await c.get('/')).head.get('x-app'), '1');
  assert.equal((await old.get('/api/data')).code, 401, 'purane login band'); assert.equal(await client(s).login('admin', p), 401); assert.equal(await client(s).login('admin', np), 401); assert.equal(await client(s).login('z@z.pk', np), 303);
  assert.equal((await c.post('/mera-email', enc({ full: 'X', email: 'y@y.pk', password: pass(), again: 'x' }))).head.get('location'), '/', 'dobara nahin'); assert.equal((await other.c.post('/mera-email', enc({ full: 'X', email: 'y@y.pk', password: np, again: np }))).code, 303); assert.equal((await other.c.data()).me.role, 'sarbarah');
});

test('"admin" apne pehle se bane hue email wale account mein', async t => {
  const p = pass(), s = await start(folder(), { APP_PASSWORD: p }); t.after(() => s.kill()); const w = pass(), mine = await banao(s, 'khud@gmail.com', w, 'Khud', 'Madrasa Khud'); assert.equal(mine.r.code, 303);
  const c = client(s); await c.login('admin', p); const r = await c.post('/mera-email', enc({ full: 'Khud', email: 'khud@gmail.com', password: w, again: w })); assert.equal(r.code, 303, r.text); c.cookie = sid(r);
  assert.match((await c.get('/')).text, /action="\/madrasa"/, 'ab do jagah: chunna hai'); assert.equal(await client(s).login('admin', p), 401); const log = client(s); assert.equal(await log.login('khud@gmail.com', w), 303);
});

test('Gtech AI: har madrasa naam se, apni ijazat mein, aur AI band ho to sada jawab', async t => {
  const seen = []; let plan = [], code = 200; const ai = http.createServer((q, r) => { let b = ''; q.on('data', d => b += d); q.on('end', () => { const body = JSON.parse(b); seen.push(body); if (code !== 200) { r.writeHead(code, { 'content-type': 'application/json' }); return r.end('{"error":{"message":"naqli masla"}}'); }
    const x = plan.shift() ?? 'theek'; r.writeHead(200, { 'content-type': 'application/json' }); r.end(JSON.stringify(typeof x === 'string' ? { stop_reason: 'end_turn', content: [{ type: 'text', text: x }] } : x.stop ? { stop_reason: x.stop, content: [] } : { stop_reason: 'tool_use', content: x.map((c, i) => ({ type: 'tool_use', id: 't' + seen.length + i, name: c[0], input: c[1] })) })); }); });
  await new Promise(f => ai.listen(0, '127.0.0.1', f)); t.after(() => ai.close());
  const p = pass(), s = await start(folder(), { APP_PASSWORD: p, ANTHROPIC_API_KEY: 'naqli', AI_BASE_URL: 'http://127.0.0.1:' + ai.address().port, KHUD_AI: '2' }); t.after(() => s.kill());
  const c = client(s), last = () => seen.at(-1), res = () => last().messages.at(-1).content.map(x => x.content).join(), ask = async (who, text, ...steps) => { plan = steps; return (await who.post('/api/ask', { text, mid: who.kholo || 0 })).json; }; await c.login('admin', p);
  const id = (await c.post('/api/madaris', { name: 'Madrasa Anwar-ul-Quran', area: 'Malir' })).json.id, two = await c.naib(id), one = await c.naib(1); await two.save('students', [{ id: 1, name: 'Hamza', cls: 'Hifz', fee: 700 }]); await two.save('classes', ['Hifz']);
  // Admin, koi madrasa khula nahin: fehrist, phir us madrase ka khulasa, phir safha
  let r = await ask(c, 'anwar ul quran wale madarse ki aaj ki haalat batao', [['madaris', { text: 'anwar' }]], [['jaiza', { madrasa: id }], ['open_page', { page: 'mfees', madrasa: id }], ['open_page', { page: 'mfunds', madrasa: id }]], 'Madrasa Anwar mein 1 bacha hai'); assert.equal(r.text, 'Madrasa Anwar mein 1 bacha hai'); assert.deepEqual(r.actions, [{ type: 'go', page: 'mfunds', id }], 'fees ka safha Admin ke liye nahin khulta, fund ka khulta hai');
  assert.match(JSON.stringify(seen.at(-2).messages), /Anwar-ul-Quran/); assert.match(res(), /Hamza/); assert.ok(!last().tools.some(x => x.name === 'propose_changes'), 'Admin ke paas likhne ka auzaar hi nahin'); assert.match(last().messages[0].content, /کوئی مدرسہ کھلا نہیں/);
  // wahi guftagu aage: system aur purani baatein bilkul wahi
  const a = JSON.stringify([last().system, last().tools]), old = JSON.stringify(last().messages); c.kholo = id; await ask(c, 'aur kal?', 'kal chutti thi'); assert.equal(JSON.stringify([last().system, last().tools]), a); assert.ok(JSON.stringify(last().messages).startsWith(old.slice(0, -1))); assert.match(last().messages.at(-1).content, /کھلا ہوا مدرسہ: Madrasa Anwar-ul-Quran/);
  // lambi baat poori pohanchti hai
  await ask(c, 'ا'.repeat(2500), 'ji'); assert.ok(last().messages.at(-1).content.length > 2400);
  // Mohtamim: doosre idare ka madrasa id se bhi nahin
  const org = (await c.post('/api/madaris/idara', { name: 'Doosra Idara' })).json, mk = (await c.post('/api/users', { name: 'Moh', login: 'moh@m.pk', role: 'principal', idara: org?.id || 1, mid: 0 })).json, m = client(s); await m.join(mk.key, pass());
  if (org?.id) { await ask(m, 'madrasa 1', [['jaiza', { madrasa: id }], ['query', { table: 'students', madrasa: id }]], 'nahin'); assert.doesNotMatch(res(), /Hamza/); }
  // Naib: propose -> haan -> save. Doosre madrase ki id de to bhi apna hi.
  r = await ask(two, 'hamza ki fees aur jalsa', [['propose_changes', { changes: [{ action: 'add', table: 'events', data: { title: 'Jalsa', date: '2026-02-02', place: 'Sahan' } }, { action: 'add', table: 'hazri', data: { uid: 'me', status: 'Present' } }] }]], 'Mehfooz kar doon?'); assert.equal(r.type, 'confirm', JSON.stringify(r) + res()); assert.equal(r.lines.length, 2); assert.equal((await two.data()).data.db.events.length, 0);
  r = (await two.post('/api/ask', { text: 'ہاں' })).json; assert.match(r.text, /محفوظ ہو گیا/); const d = (await two.data()).data.db; assert.deepEqual([d.events[0].title, d.hazri[0].status, d.hazri[0].self], ['Jalsa', 'Present', true]);
  await ask(one, 'doosre ka', [['query', { table: 'students', madrasa: id }]], 'apna'); assert.doesNotMatch(res(), /Hamza/);
  // khud aane wala: din ki hadd, phir muft jawab
  const k = (await banao(s, 'k@k.pk', pass(), 'Kay', 'Madrasa Kay')).c; await ask(k, 'aik', 'ok'); await ask(k, 'do', 'ok'); const n = seen.length; r = await ask(k, 'کتنے طلباء ہیں', 'ok'); assert.equal(seen.length, n, 'teesra AI tak nahin gaya'); assert.equal(r.sada, 'had'); await ask(two, 'abhi bhi', 'ok'); assert.equal(seen.length, n + 1);
  // inkaar: narm jawab, AI chalta rahe. 500: dobara, phir sada jawab. 401: 5 minute band.
  r = await ask(c, 'x', { stop: 'refusal' }); assert.match(r.text, /معاف/); r = await ask(c, 'y', 'theek hai'); assert.equal(r.text, 'theek hai');
  code = 500; let was = seen.length; r = await ask(c, 'Madrasa Anwar ul Quran mein kitne talba hain'); assert.equal(seen.length, was + 2); assert.equal(r.sada, 'band'); assert.match(r.text, /^Madrasa Anwar-ul-Quran: /); code = 200; r = await ask(c, 'z', 'wapas'); assert.equal(r.text, 'wapas');
  code = 401; await ask(c, 'z'); was = seen.length; code = 200; r = await ask(c, 'kitne talba hain'); assert.equal(seen.length, was); assert.equal(r.sada, 'band'); assert.match(s.log(), /AI ka masla: AI 401/);
});

test('ADMIN_LINK: Admin link se apna email aur password rakhta hai, purane password ke baghair; aik dafa, aur purana "admin" khatam', async t => {
  const dir = folder(), p = pass(), key = require('crypto').randomBytes(24).toString('hex'), ADMIN_LINK = require('crypto').createHash('sha256').update(key).digest('hex'), join = (c, o) => c.post('/join', enc({ token: key, ...o }));
  let s = await start(dir, { APP_PASSWORD: p, ADMIN_LINK }); t.after(() => s.kill()); assert.match(s.log(), /ADMIN_LINK: Admin ka link tayyar/); assert.ok(!s.log().includes(key));
  const c = client(s), f = await join(c, {}); assert.equal(f.code, 200); assert.match(f.text, /name="email"/); assert.doesNotMatch(f.text, /value="admin"/); const w = pass(), me = { full: 'Haji Sahib', email: 'haji@gmail.com' };
  assert.notEqual((await client(s).post('/join', enc({ token: '0'.repeat(48), ...me, password: w }))).code, 303, 'andaze wala link nahin');
  for (const bad of [{ ...me, password: 'chota1' }, { ...me, password: p }, { ...me, email: 'admin', password: w }, { ...me, full: '', password: w }]) { const r = await join(client(s), bad); assert.equal(r.code, 400); assert.equal(sid(r), ''); }
  // jis ne pehle hi is email se account bana liya ho: wahi account Admin banta hai, lekin sirf us ke apne password se
  const pehle = await banao(s, 'haji@gmail.com', w, 'Haji Sahib', 'Madrasa Haji'); assert.equal(pehle.r.code, 303); assert.equal((await join(client(s), { ...me, password: pass() })).code, 400);
  const r = await join(c, { ...me, password: w }); assert.equal(r.code, 303); c.cookie = sid(r); const a = client(s); assert.equal(await a.login('haji@gmail.com', w), 303); assert.match((await a.get('/')).text, /name="m"/, 'do jagah: chunna');
  const m = /name="m" value="(\d+)"><b><bdi>Tamam/.exec((await a.get('/')).text)?.[1]; assert.ok(m); await a.post('/madrasa', enc({ m })); assert.equal((await a.data()).me.role, 'director'); assert.equal((await a.get('/api/madaris')).json.list.length, 2);
  assert.equal((await client(s).post('/login', enc({ name: 'admin', password: p }))).code, 401, 'purana naam aur password band'); assert.equal((await join(client(s), { ...me, password: w })).code, 401, 'link aik hi dafa');
  await s.kill(); s = await start(dir, { APP_PASSWORD: p, ADMIN_LINK }); assert.doesNotMatch(s.log(), /ADMIN_LINK/); assert.equal((await client(s).post('/join', enc({ token: key }))).code, 401, 'dobara deploy par wahi link nahin jagta');
});
