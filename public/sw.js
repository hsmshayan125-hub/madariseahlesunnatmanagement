// Offline mode: app ka page, scripts, font aur tasveerein is device par rehti hain (intro video nahin). Data (/api/) yahan kabhi nahin rakha jata.
const C = 'madarsa-app-1', APP = '/';
const kept = () => caches.match(APP, { ignoreVary: true }), isApp = p => p === APP || p === '/portal' || p.startsWith('/portal/'); // har safhe ka apna pata hai, app aik hi
const OFF = `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Internet nahin</title><body style="margin:0;min-height:100vh;display:grid;place-content:center;gap:14px;text-align:center;padding:24px;background:#04382a;color:#fff;font:17px/1.6 system-ui"><b>Internet nahin hai</b><span>Internet aate hi dobara koshish karein.</span><a href="/" style="color:#ffd76a">Dobara kholein</a>`;
const page = t => new Response(t, { headers: { 'Content-Type': 'text/html; charset=utf-8' } });

async function keep(res) { // sirf asli app ka page (login page nahin)
  const c = await caches.open(C), old = await c.match(APP, { ignoreVary: true });
  const text = await res.clone().text(), naya = /\/naya\/\w{12}\//.exec(text)?.[0]; // naya design ki files: pate mein hi un ka number hai
  const want = [...new Set([...text.matchAll(/["(>](\/(?:m\/)?[\w-]+\.(?:js|jpg|png|woff2)\?v=\w+|\/naya\/\w{12}\/[\w-]+\.(?:jpg|woff2))/g)].map(m => m[1]))];
  // wahi page ho to bhi dekho ke us ki har file mojood hai (pehle koi file reh gayi ho to ab aa jaye)
  if (old && old.headers.get('etag') === res.headers.get('etag') && (await Promise.all(want.map(x => c.match(x, { ignoreVary: true })))).every(Boolean)) return;
  await c.put(APP, res);
  for (const r of await c.keys()) { const u = new URL(r.url); if (u.pathname.startsWith('/naya/') ? !u.pathname.startsWith(naya) : u.search && !want.includes(u.pathname + u.search)) await c.delete(r); }
  await c.addAll(want);
}
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n !== C).map(n => caches.delete(n)))).then(() => clients.claim())));
self.addEventListener('message', e => { if (e.data === 'rakho') e.waitUntil(fetch(APP, { credentials: 'same-origin' }).then(r => r.ok && r.headers.get('x-app') ? keep(r) : null).catch(() => {})); });

self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  if (e.request.mode === 'navigate' && (isApp(u.pathname) || u.pathname === '/logout')) e.respondWith((async () => {
    const net = fetch(e.request);
    try {
      // server jawab na de (deploy ho raha ho ya internet bohat slow ho) to 8 second baad is device wali copy
      const r = await Promise.race([net, new Promise(ok => setTimeout(ok, 8000))]).then(async r => r || (isApp(u.pathname) && await kept()) || net);
      if (u.pathname === '/logout') { if (r.ok) await caches.delete(C); return r; }
      if (r.status >= 502 && r.status <= 504) return (await kept()) || r;
      if (r.ok && r.headers.get('x-app')) { if (r.url) e.waitUntil(keep(r.clone()).catch(() => {})); } else if (r.ok) await caches.delete(C); // login page aaya: is device ki copy hatao
      return r;
    } catch { return (isApp(u.pathname) && await kept()) || page(OFF); }
  })());
  else if (u.pathname.startsWith('/p/')) e.respondWith(caches.match(e.request, { ignoreVary: true }).then(async r => { if (r) return r; r = await fetch(e.request); if (r.ok) { const c = await caches.open(C); e.waitUntil(c.put(e.request, r.clone())); } return r; })); // bachon ki tasveer: logout par mit jati hai
  else if (u.pathname.startsWith('/naya/')) e.respondWith(caches.match(e.request, { ignoreVary: true }).then(async r => { if (r) return r; r = await fetch(e.request); if (r.ok && await kept()) { const c = await caches.open(C); e.waitUntil(c.put(e.request, r.clone())); } return r; })); // 3D madrasa: aik dafa aa jaye to offline bhi chale
  else if (u.search.startsWith('?v=') && /\.(js|jpg|png|woff2)$/.test(u.pathname)) e.respondWith(caches.match(e.request, { ignoreVary: true }).then(r => r || fetch(e.request)));
});
