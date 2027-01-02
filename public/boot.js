// App shuru hone se pehle server se (sirf apni ijazat wala) data lana
(() => {
  const LS = localStorage, get = k => { try { return JSON.parse(LS.getItem(k)); } catch { return null; } };
  const key = x => x && typeof x === 'object' ? String(x.id) : String(x);
  const eq = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  const map = a => new Map((a || []).map(x => [key(x), x]));
  // server ke data ka sirf nishan (hash) rakhte hain, poori copy nahin: phone ki jagah bachti hai
  const h = v => { let a = 0xdeadbeef, b = 0x41c6ce57; for (const ch of JSON.stringify(v)) { const c = ch.charCodeAt(0); a = Math.imul(a ^ c, 2654435761); b = Math.imul(b ^ c, 1597334677); } return (a >>> 0).toString(36) + (b >>> 0).toString(36); };
  const sig = d => ({ v: 2, db: Object.fromEntries(Object.entries(d.db).map(([t, a]) => [t, Object.fromEntries((a || []).map(x => [key(x), h(x)]))])), pay: d.pay, name: d.auth?.n });
  // sirf woh cheezein jo is device par badli hain
  function diff(base, loc) {
    const c = { db: {} };
    if (!base) return c;
    for (const t in loc.db) {
      const B = new Map(Object.entries(base.db[t] || {})), L = map(loc.db[t]);
      const put = [...L].filter(([k, v]) => B.get(k) !== h(v)).map(e => e[1]), del = [...B.keys()].filter(k => !L.has(k));
      if (put.length || del.length) c.db[t] = { put, del };
    }
    if (loc.pay !== base.pay) c.pay = loc.pay;
    if (loc.auth?.n && loc.auth.n !== base.name) c.name = loc.auth.n;
    return c;
  }
  function apply(data, c) {
    const d = JSON.parse(JSON.stringify(data));
    for (const t in c.db) {
      const m = map(d.db[t]), fresh = [];
      c.db[t].del.forEach(k => m.delete(k));
      c.db[t].put.forEach(x => m.has(key(x)) ? m.set(key(x), x) : fresh.push(x));
      d.db[t] = [...fresh, ...m.values()];
    }
    if (c.pay !== undefined) d.pay = c.pay;
    if (c.name) d.auth = { n: c.name };
    return d;
  }
  const local = () => ({ db: get('madarsa') || {}, auth: get('madarsa_auth'), pay: LS.getItem('madarsa_pay') || '' });
  const store = d => { LS.setItem('madarsa', JSON.stringify(d.db)); LS.setItem('madarsa_auth', JSON.stringify(d.auth)); LS.setItem('madarsa_pay', d.pay); };
  window.SRV = { diff, apply, local, store, get, eq, sig };
  LS.setItem('madarsa_v', '4'); LS.setItem('madarsa_mode', 'demo'); // Firebase band, apna server
  const KEYS = ['madarsa', 'madarsa_auth', 'madarsa_pay', 'srv_base', 'srv_rev', 'srv_me'], wipe = () => KEYS.forEach(k => LS.removeItem(k));
  SRV.wipe = wipe;
  // is device par pehle se poora data hai to server se sirf "kuch badla?" poochte hain
  const was = get('srv_me'), ready = !!(was && get('srv_user') === was.id && get('srv_base')?.v && LS.getItem('madarsa'));
  let code = 0, said = '';
  const ask = q => { const x = new XMLHttpRequest(); code = 0; try { x.open('GET', '/api/data' + q, false); x.send(); code = x.status; said = x.responseText; return code === 200 ? JSON.parse(x.responseText) : null; } catch { return null; } };
  const twin = (a, b) => a.id === b.id && a.role === b.role && a.cls === b.cls && a.mid === b.mid;
  let r = ask(ready && LS.getItem('srv_rev') ? `?rev=${encodeURIComponent(LS.getItem('srv_rev'))}&mid=${was.mid}` : '');
  if (r?.same && !twin(r.me, was)) r = ask('');
  const enter = (me, rev) => { document.title = me.ghar?.n[0] || document.title; const mk = !!me.ghar && !me.ghar.apna; document.documentElement.classList.toggle('markaz', mk); const ic = () => document.querySelectorAll('link[rel$=icon]').forEach(l => { l.href = NDIR + 'markaz.png'; }); if (mk) document.readyState === 'loading' ? addEventListener('DOMContentLoaded', ic) : ic(); SRV.me = me; SRV.rev = rev; sessionStorage.setItem('ok', '1'); sessionStorage.setItem('me', JSON.stringify(me)); };
  if (!r) {
    if (code === 403 && said.includes('"choose"')) { wipe(); (self.caches ? caches.keys().then(k => Promise.all(k.map(n => caches.delete(n)))) : Promise.resolve()).catch(() => {}).then(() => location.replace('/')); return; } // kai madaris wala banda: pehle chune
    if (code >= 400 && code < 500) return location.replace('/logout'); // login khatam
    if (ready) { SRV.off = true; return enter(was, Number(LS.getItem('srv_rev')) || 0); } // internet ya server nahin: is device wali copy se kaam chalta rahe
    document.write('<div style="position:fixed;inset:0;z-index:2147483647;display:grid;place-content:center;gap:12px;text-align:center;padding:24px;background:#04382a;color:#fff;font:17px/1.6 system-ui"><b>Internet ya server nahin mil raha</b><span>Khud dobara koshish ho rahi hai...</span></div>');
    setTimeout(() => location.reload(), 5000); return;
  }
  const { me, data, rev } = r;
  if (!r.same) {
    if (get('srv_user') !== me.id || (was && was.mid !== me.mid)) wipe(); // doosra banda ya doosra madrasa
    let base = get('srv_base');
    if (base && !base.v) base = sig(base);
    store(base ? apply(data, diff(base, local())) : data);
    LS.setItem('srv_base', JSON.stringify(sig(data)));
  }
  LS.setItem('srv_user', me.id); LS.setItem('srv_me', JSON.stringify(me)); LS.setItem('srv_rev', rev);
  enter(me, rev);
})();
