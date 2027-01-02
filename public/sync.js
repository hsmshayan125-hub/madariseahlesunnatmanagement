// Database sync + Gmail
(() => {
  const L = (e, u) => localStorage.getItem('madarsa_lang') === 'ur' ? u : e;
  const set = Storage.prototype.setItem, mid = SRV.me.mid;
  let timer, busy = false, again = false, poll = null; const here = m => m?.mid === mid && m.id === SRV.me.id;
  // page chhorne se pehle "likha hua reh jayega" wala sawal na aaye
  const leave = to => { window.pxLeave = 1; to ? location.href = to : location.reload(); };
  const later = () => { clearTimeout(timer); poll?.abort('naya'); timer = setTimeout(sync, 700); }; // naya kaam aaya: purani poochh-gachh cancel
  Storage.prototype.setItem = function (k, v) {
    if (this === localStorage && k === 'madarsa' && !here(SRV.get('srv_me'))) return leave(); // doosri tab mein doosra madrasa khul chuka hai
    set.call(this, k, v);
    if (this === localStorage && ['madarsa', 'madarsa_auth', 'madarsa_pay'].includes(k) && !busy) later();
  };
  addEventListener('storage', e => { if (e.key === 'srv_me' && e.newValue && !here(JSON.parse(e.newValue))) leave(); });
  window.xSync = later;
  const api = (url, method, body, ctl = new AbortController()) => {
    const stop = setTimeout(() => ctl.abort('der'), method === 'GET' ? 20000 : 90000); // atki hui request hamesha ke liye na roke
    return fetch(url, { method, credentials: 'same-origin', signal: ctl.signal, headers: { 'x-app': '1', 'x-mid': String(mid), 'Content-Type': 'application/json' }, body: body && JSON.stringify(body) })
      .then(async r => { const t = await r.text(); return { ok: r.ok, status: r.status, json: async () => JSON.parse(t) }; }).finally(() => clearTimeout(stop));
  };
  SRV.api = api;
  const typing = () => document.querySelector('#app input:focus,#app textarea:focus,#app select:focus');
  const waiting = () => { const c = SRV.diff(SRV.get('srv_base'), SRV.local()); return Object.values(c.db).reduce((n, x) => n + x.put.length + x.del.length, 0) + ('pay' in c ? 1 : 0) + ('name' in c ? 1 : 0); };
  SRV.waiting = waiting; // abhi server tak na pahunchne wali tabdeeliyan

  async function sync() {
    if (busy) { again = true; return; }
    busy = true;
    try {
      const sent = SRV.local(), changes = SRV.diff(SRV.get('srv_base'), sent);
      const dirty = Object.keys(changes.db).length || 'pay' in changes || 'name' in changes;
      if (!dirty) poll = new AbortController();
      const res = await (dirty ? api('/api/data', 'POST', { changes }) : api(`/api/data?rev=${SRV.rev}&mid=${mid}`, 'GET', undefined, poll));
      if (res.status === 401) return leave();
      if (res.status === 409) { SRV.wipe(); return leave(); }
      if (res.status === 403 && (await res.json()).choose) { SRV.wipe(); return leave('/'); } // jahan baithe thay woh band ho gaya: login ke baad wala chunne ka page
      if (!res.ok) throw new Error('sync failed');
      const s = await res.json();
      if (s.me.id !== SRV.me.id || s.me.role !== SRV.me.role || s.me.cls !== SRV.me.cls || s.me.mid !== mid) return leave();
      SRV.rev = s.rev; const nayi = (SRV.me.dar || 0) !== (s.me.dar || 0); SRV.me.dar = s.me.dar; if (nayi) { window.pxDar?.(); if (!typing()) render(); } // shamil hone ki nayi darkhwast
      if (s.same) return status(true);
      const now = SRV.local(), m = SRV.apply(s.data, SRV.diff(sent, now)), changed = !SRV.eq(m.db, now.db);
      if (changed) Object.assign(DB, m.db);
      SRV.store(m); localStorage.setItem('srv_base', JSON.stringify(SRV.sig(s.data))); localStorage.setItem('srv_rev', s.rev);
      AUTH = m.auth;
      if (changed && !typing()) render();
      if (s.denied) alert(L('Some changes were not accepted (your role does not allow them, or something is wrong in them).', 'کچھ تبدیلیاں قبول نہیں ہوئیں (اجازت نہیں، یا ان میں کچھ غلط ہے)۔'));
      status(true);
    } catch (e) { if (poll?.signal.aborted && poll.signal.reason === 'naya') again = true; else { console.error(e); status(false); } }
    finally { busy = false; poll = null; if (again) { again = false; later(); } }
  }
  function status(on) { if (CONN !== on) { CONN = on; window.pxNet?.(on); if (!typing()) render(); } }
  setInterval(sync, 20000); addEventListener('online', later); sync();
  // login, password aur users ab server sambhalta hai
  logout = async () => {
    await sync();
    if (!CONN) return A(L('There is no internet. You can log out when it is back. Your work is safe on this device.', 'انٹرنیٹ نہیں ہے۔ لاگ آؤٹ انٹرنیٹ آنے پر ہوگا۔ آپ کا کام اس ڈیوائس پر محفوظ ہے۔'));
    if (waiting() && !confirm(L('Some data is not saved on the server yet. Log out anyway?', 'کچھ ڈیٹا سرور پر محفوظ نہیں ہوا۔ پھر بھی لاگ آؤٹ؟'))) return;
    leave('/logout');
  };
  // apni doosri rukniyat (doosra madrasa ya ohda) kholna: pehle is madrase ka kaam server tak pahunchna zaroori
  SRV.open = async (id, url = '/api/madrasa') => {
    await sync();
    if (!CONN || waiting()) return alert(L('Check the internet first: some work of this madrasa has not reached the server yet.', 'پہلے انٹرنیٹ چیک کریں: اس مدرسے کا کچھ کام ابھی سرور تک نہیں پہنچا۔'));
    const r = await api(url, 'POST', { id });
    if (!r.ok) { const j = await r.json(); return alert(L(j.en, j.ur) || j.error || L('The madrasa did not open.', 'مدرسہ نہیں کھلا۔')); }
    SRV.wipe(); leave('/');
  };
  chPw = chPin = () => go('mera');
  addU = rstU = () => go('staff');
  forgot = () => leave('/logout');

  // Gmail
  const btn = document.createElement('button');
  btn.textContent = '✉'; btn.title = 'Gmail';
  btn.style.cssText = 'position:fixed;right:14px;bottom:96px;z-index:99990;width:50px;height:50px;border-radius:50%;border:0;background:#c5221f;color:#fff;font-size:22px';
  const box = document.createElement('dialog');
  box.style.cssText = 'width:min(92vw,380px);border:0;border-radius:16px;padding:18px;font:15px system-ui';
  box.innerHTML = `<h3 style="margin:0 0 10px">Gmail</h3>
    <input id="em-to" type="email" placeholder="Parent ka email"><input id="em-sub" placeholder="Subject">
    <textarea id="em-msg" rows="6" placeholder="Message"></textarea>
    <button id="em-send">Email bhejein</button><button id="em-bak">Backup mere Gmail par</button>
    <button id="em-x">Band karein</button><p id="em-st"></p>`;
  box.querySelectorAll('input,textarea,button').forEach(e => e.style.cssText = 'display:block;width:100%;box-sizing:border-box;margin:6px 0;padding:10px;border:1px solid #bbb;border-radius:10px;font:inherit;background:#fff;color:#111');
  if (SRV.me.gmail && SRV.me.role !== 'teacher' && !SRV.me.many) document.body.append(btn, box); // Gmail server par laga ho tabhi
  const q = i => box.querySelector('#em-' + i);
  btn.onclick = () => {
    if (typeof S.m === 'string' && S.m === S.slipTxt) q('msg').value = S.m;
    q('st').textContent = ''; box.showModal();
  };
  q('x').onclick = () => box.close();
  async function post(url, body) {
    q('st').textContent = L('Sending…', 'بھیج رہا ہے…');
    q('send').disabled = q('bak').disabled = true;
    try { const r = await api(url, 'POST', body), j = await r.json(); q('st').textContent = r.ok ? L('Email sent ✔', 'ای میل چلی گئی ✔') : L(j.en, j.ur) || j.error; }
    catch { q('st').textContent = L('Check the internet or the server', 'انٹرنیٹ یا سرور چیک کریں'); }
    q('send').disabled = q('bak').disabled = false;
  }
  q('send').onclick = () => post('/api/email', { to: q('to').value.trim(), subject: q('sub').value, text: q('msg').value });
  q('bak').onclick = () => post('/api/backup-email', {});
})();
