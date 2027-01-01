// Offline mode (public/sw.js) ka imtihan naqli browser mein: internet hai, nahin hai, slow hai, server deploy ho raha hai
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('fs'), path = require('path'), vm = require('vm');
const CODE = fs.readFileSync(path.join(__dirname, '..', 'public', 'sw.js'), 'utf8'), HOME = 'https://app.test';

function browser() {
  const stores = new Map(), on = {}, jobs = [], b = { net: () => { throw new TypeError('offline'); }, asked: [] };
  const abs = x => new URL(typeof x === 'string' ? x : x.url, HOME).href;
  const real = async x => { b.asked.push(new URL(abs(x)).pathname); const r = await b.net(new URL(abs(x))); if (!r.url) Object.defineProperty(r, 'url', { value: abs(x) }); return r; };
  const cache = m => ({ match: async x => m.get(abs(x))?.clone(), put: async (x, r) => { m.set(abs(x), new Response(await r.text(), { status: r.status, headers: r.headers })); }, keys: async () => [...m.keys()].map(url => ({ url })), delete: async x => m.delete(abs(x)),
    addAll: async l => { const got = await Promise.all(l.map(async x => { const r = await real(x); if (!r.ok) throw new TypeError('addAll'); return [abs(x), r]; })); got.forEach(([k, r]) => m.set(k, r)); } });
  const caches = { open: async n => { if (!stores.has(n)) stores.set(n, new Map()); return cache(stores.get(n)); }, delete: async n => stores.delete(n), keys: async () => [...stores.keys()], match: async x => { for (const m of stores.values()) if (m.has(abs(x))) return m.get(abs(x)).clone(); } };
  const self = { addEventListener: (k, f) => { on[k] = f; }, skipWaiting() {} };
  vm.runInNewContext(CODE, { self, caches, clients: { claim: async () => {} }, location: new URL(HOME), fetch: real, Response, URL, Promise, setTimeout: (f, ms) => setTimeout(f, ms / 100), console });
  const event = more => ({ waitUntil: p => jobs.push(p), ...more });
  b.go = async (url, { method = 'GET', mode = 'navigate' } = {}) => { let out; on.fetch(event({ request: { url: abs(url), method, mode }, respondWith: p => { out = p; } })); const r = out && await out; await Promise.all(jobs.splice(0)); return r; };
  b.say = async d => { on.message(event({ data: d })); await Promise.all(jobs.splice(0)); };
  b.kept = () => [...stores.values()].flatMap(m => [...m.keys()]).map(k => k.slice(HOME.length)).sort();
  b.stores = stores; b.activate = async () => { on.activate(event({})); await Promise.all(jobs.splice(0)); };
  return b;
}
const app = v => new Response(`<html>app ${v}<script src="/boot.js?v=${v}"></script><script src="/plus.js?v=${v}"></script>`, { headers: { 'X-App': '1', ETag: `"${v}"` } });
const site = v => u => u.pathname === '/' ? app(v) : u.pathname.endsWith('.js') ? new Response('js ' + v) : new Response('x', { status: 404 });
const off = () => { throw new TypeError('offline'); };

test('internet hai: taaza page; internet nahin: is device wali copy', async () => {
  const b = browser(); b.net = site('a1'); assert.match(await (await b.go('/')).text(), /app a1/); assert.deepEqual(b.kept(), ['/', '/boot.js?v=a1', '/plus.js?v=a1']);
  b.net = off; assert.match(await (await b.go('/')).text(), /app a1/); assert.equal(await (await b.go('/plus.js?v=a1', { mode: 'no-cors' })).text(), 'js a1');
  b.net = site('b2'); assert.match(await (await b.go('/')).text(), /app b2/, 'naya version foran'); assert.deepEqual(b.kept(), ['/', '/boot.js?v=b2', '/plus.js?v=b2'], 'purana saaf');
});
test('font aur tasveerein mehfooz, intro video nahin', async () => {
  const b = browser(), full = () => new Response('<script src="/boot.js?v=c3"></script><link href="/m/icon.png?v=c3"><style>@font-face{src:url(/m/outfit.woff2?v=c3)}</style><video poster="/m/iv-en.jpg?v=c3"></video><script type="text/plain">/m/iv-en.mp4?v=c3</script>', { headers: { 'X-App': '1', ETag: '"c3"' } });
  b.net = u => u.pathname === '/' ? full() : new Response('file ' + u.pathname); await b.go('/');
  assert.deepEqual(b.kept(), ['/', '/boot.js?v=c3', '/m/icon.png?v=c3', '/m/iv-en.jpg?v=c3', '/m/outfit.woff2?v=c3']);
  b.net = off; assert.equal(await (await b.go('/m/outfit.woff2?v=c3', { mode: 'cors' })).text(), 'file /m/outfit.woff2'); assert.equal(await b.go('/m/iv-en.mp4?v=c3', { mode: 'no-cors' }), undefined, 'video seedha server se');
  for (const m of b.stores.values()) m.delete('https://app.test/m/outfit.woff2?v=c3'); b.net = u => u.pathname === '/' ? full() : new Response('file ' + u.pathname); await b.go('/'); assert.ok(b.kept().includes('/m/outfit.woff2?v=c3'), 'reh gayi file khud theek');
  b.asked.length = 0; await b.go('/'); assert.deepEqual(b.asked, ['/'], 'sab mojood ho to dobara nahin mangta');
});
test('har safhe ka apna pata hai, offline bhi khulta hai', async () => {
  const b = browser(), all = v => u => /^\/portal(\/|$)/.test(u.pathname) ? app(v) : site(v)(u); b.net = all('a1'); assert.match(await (await b.go('/portal/madaris/1/students')).text(), /app a1/); assert.deepEqual(b.kept(), ['/', '/boot.js?v=a1', '/plus.js?v=a1'], 'app aik hi dafa rakhi jati hai');
  b.net = off; for (const u of ['/portal/attendance/qari', '/portal', '/']) assert.match(await (await b.go(u)).text(), /app a1/, u); assert.equal(await b.go('/portalx'), undefined);
  b.net = () => new Response('login'); assert.equal(await (await b.go('/portal/madaris')).text(), 'login'); assert.deepEqual(b.kept(), [], 'login page aaya to copy mit gayi');
});
test('login ke baad app khud ko mehfooz karti hai', async () => { const b = browser(); b.net = site('a1'); await b.say('rakho'); assert.equal(b.kept().length, 3); });
test('server deploy ho raha ho ya internet bohat slow', async () => {
  const b = browser(); b.net = site('a1'); await b.go('/');
  for (const code of [502, 503, 504]) { b.net = () => new Response('bad gateway', { status: code }); assert.match(await (await b.go('/')).text(), /app a1/, code); }
  b.net = async () => { await new Promise(r => setTimeout(r, 400)); return app('b2'); }; assert.match(await (await b.go('/')).text(), /app a1/, 'slow');
  b.net = () => new Response('masla', { status: 500 }); assert.equal((await b.go('/')).status, 500, 'asli ghalti chhupani nahin');
});
test('login page aaye ya logout ho: copy mit jati hai', async () => {
  const b = browser(); b.net = site('a1'); await b.go('/'); b.net = () => new Response('login'); assert.equal(await (await b.go('/')).text(), 'login'); assert.deepEqual(b.kept(), []);
  b.net = site('a1'); await b.go('/'); b.net = () => new Response('bye'); await b.go('/logout'); assert.deepEqual(b.kept(), []);
});
test('internet nahin aur copy bhi nahin, ya offline logout: saaf paigham', async () => {
  const b = browser(); b.net = off; assert.match(await (await b.go('/')).text(), /Internet nahin hai/); b.net = site('a1'); await b.go('/'); b.net = off; assert.match(await (await b.go('/logout')).text(), /Internet nahin hai/); assert.equal(b.kept().length, 3, 'offline logout copy nahin mitata');
});
test('data, login aur baqi page ko haath nahin', async () => {
  const b = browser(); b.net = site('a1'); for (const [u, o] of [['/api/data', { mode: 'cors' }], ['/api/data?rev=1&mid=1', { mode: 'cors' }], ['/login', { method: 'POST' }], ['/users', {}], ['/audit', {}], ['/backup.json', {}], ['/qari', {}], ['https://fonts.gstatic.com/a.js?v=1', { mode: 'cors' }]]) assert.equal(await b.go(u, o), undefined, u);
  b.stores.set('purana-cache', new Map()); await b.activate(); assert.equal(b.stores.has('purana-cache'), false);
});
test('naya design ki files: offline bhi, aur naya version aate hi purani saaf', async () => {
  const b = browser(), pg = t => u => u.pathname === '/' ? new Response(`<script>const NDIR="/naya/${t}/"</script><script src="/boot.js?v=1"></script><style>@font-face{src:url(/naya/${t}/inter.woff2)}</style>`, { headers: { 'X-App': '1', ETag: `"${t}"` } }) : new Response('f ' + u.pathname), A = 'aaaaaaaaaaaa', B = 'bbbbbbbbbbbb';
  b.net = pg(A); await b.go('/'); await b.go(`/naya/${A}/part3d.js`, { mode: 'cors' }); assert.deepEqual(b.kept(), ['/', '/boot.js?v=1', `/naya/${A}/inter.woff2`, `/naya/${A}/part3d.js`]);
  b.net = off; assert.equal(await (await b.go(`/naya/${A}/part3d.js`, { mode: 'cors' })).text(), `f /naya/${A}/part3d.js`);
  b.net = pg(B); await b.go('/'); assert.deepEqual(b.kept(), ['/', '/boot.js?v=1', `/naya/${B}/inter.woff2`]);
});
