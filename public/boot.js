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
  const x = new XMLHttpRequest(); x.open('GET', '/api/data', false); x.send();
  if (x.status !== 200) return location.replace('/logout');
  const { me, data, rev } = JSON.parse(x.responseText);
  SRV.rev = rev;
  if (get('srv_user') !== me.id) ['madarsa', 'madarsa_auth', 'madarsa_pay', 'srv_base'].forEach(k => LS.removeItem(k));
  let base = get('srv_base');
  if (base && !base.v) base = sig(base);
  store(base ? apply(data, diff(base, local())) : data);
  LS.setItem('srv_base', JSON.stringify(sig(data))); LS.setItem('srv_user', me.id);
  sessionStorage.setItem('ok', '1'); sessionStorage.setItem('me', JSON.stringify(me));
  SRV.me = me;
})();
