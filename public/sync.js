// Database sync + Gmail
(() => {
  const set = Storage.prototype.setItem, mid = SRV.me.mid;
  let timer, busy = false, again = false, poll = null;
  // page chhorne se pehle "likha hua reh jayega" wala sawal na aaye
  const leave = to => { window.pxLeave = 1; to ? location.href = to : location.reload(); };
  const later = () => { clearTimeout(timer); poll?.abort('naya'); timer = setTimeout(sync, 700); }; // naya kaam aaya: purani poochh-gachh cancel
  Storage.prototype.setItem = function (k, v) {
    if (this === localStorage && k === 'madarsa' && SRV.get('srv_me')?.mid !== mid) return leave(); // doosri tab mein doosra madrasa khul chuka hai
    set.call(this, k, v);
    if (this === localStorage && ['madarsa', 'madarsa_auth', 'madarsa_pay'].includes(k) && !busy) later();
  };
  addEventListener('storage', e => { if (e.key === 'srv_me' && e.newValue && JSON.parse(e.newValue).mid !== mid) leave(); });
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
      if (!res.ok) throw new Error('sync failed');
      const s = await res.json();
      if (s.me.id !== SRV.me.id || s.me.role !== SRV.me.role || s.me.cls !== SRV.me.cls || s.me.mid !== mid) return leave();
      SRV.rev = s.rev;
      if (s.same) return status(true);
      const now = SRV.local(), m = SRV.apply(s.data, SRV.diff(sent, now)), changed = !SRV.eq(m.db, now.db);
      if (changed) Object.assign(DB, m.db);
      SRV.store(m); localStorage.setItem('srv_base', JSON.stringify(SRV.sig(s.data))); localStorage.setItem('srv_rev', s.rev);
      AUTH = m.auth;
      if (changed && !typing()) render();
      if (s.denied) A(L('Some changes were not accepted: you do not have permission for them, or a value was wrong.', 'کچھ تبدیلیاں قبول نہیں ہوئیں: ان کی اجازت نہیں یا کوئی چیز غلط تھی۔'));
      status(true);
    } catch (e) { if (poll?.signal.aborted && poll.signal.reason === 'naya') again = true; else { console.error(e); status(false); } }
    finally { busy = false; poll = null; if (again) { again = false; later(); } }
  }
  function status(on) { if (CONN !== on) { CONN = on; window.pxNet?.(on); if (!typing()) render(); } }
  setInterval(sync, 20000); addEventListener('online', later); sync();
  // login, password aur users ab server sambhalta hai
  logout = async () => {
    await sync();
    if (!CONN) return A(L('No internet. You can sign out when it returns. Your work is safe on this device.', 'انٹرنیٹ نہیں ہے۔ واپس آنے پر لاگ آؤٹ ہو سکے گا۔ آپ کا کام اس ڈیوائس پر محفوظ ہے۔'));
    if (waiting() && !await UI.ask(L('Some work is not saved', 'کچھ کام محفوظ نہیں ہوا'), L('Part of your work has not reached the server yet. If you sign out now, it will be lost.', 'آپ کا کچھ کام ابھی سرور تک نہیں پہنچا۔ ابھی لاگ آؤٹ کیا تو وہ ضائع ہو جائے گا۔'), L('Sign out anyway', 'پھر بھی لاگ آؤٹ'))) return;
    leave('/logout');
  };
  // doosra madrasa kholna: pehle is madrase ka kaam server tak pahunchna zaroori
  SRV.open = async id => {
    await sync();
    if (!CONN || waiting()) return A(L('Check the internet first: some work of this madrasa has not reached the server yet.', 'پہلے انٹرنیٹ دیکھیں: اس مدرسے کا کچھ کام ابھی سرور تک نہیں پہنچا۔'));
    const r = await api('/api/madaris/open', 'POST', { id });
    if (!r.ok) return A((await r.json()).error || L('This madrasa could not be opened.', 'یہ مدرسہ نہیں کھل سکا۔'));
    SRV.wipe(); leave('/');
  };

  // email: menu se khulti hai
  SRV.mail = () => {
    const box = UI.show(L('Send an email', 'ای میل بھیجیں'), `<label>${L('To', 'کس کو')}<input data-to type="email" autocomplete="off" placeholder="name@example.com"></label><label>${L('Subject', 'عنوان')}<input data-sub type="text" maxlength="200"></label><label>${L('Message', 'پیغام')}<textarea data-msg rows="6"></textarea></label><p data-st role="status" hidden></p><div class="end"><button type="button" class="b" data-send>${L('Send email', 'ای میل بھیجیں')}</button>${SRV.me.all ? `<button type="button" class="b gr" data-bak>${L('Send backup to our Gmail', 'بیک اپ ہمارے Gmail پر بھیجیں')}</button>` : ''}</div>`), q = i => box.querySelector(`[data-${i}]`);
    const post = async (url, body) => {
      const st = q('st'), say = t => { st.hidden = false; st.textContent = t; }, b = [...box.querySelectorAll('.end .b')]; say(L('Sending...', 'بھیجی جا رہی ہے...')); b.forEach(x => x.disabled = true);
      try { const r = await api(url, 'POST', body), j = await r.json(); say(r.ok ? L('Email sent.', 'ای میل چلی گئی۔') : j.error); } catch { say(L('No internet. The email was not sent.', 'انٹرنیٹ نہیں ہے۔ ای میل نہیں گئی۔')); }
      b.forEach(x => x.disabled = false);
    };
    q('send').onclick = () => post('/api/email', { to: q('to').value.trim(), subject: q('sub').value, text: q('msg').value }); if (q('bak')) q('bak').onclick = () => post('/api/backup-email', {}); q('to').focus();
  };
})();
