// Aakhri file: server ki fehristein, itlaat, "likha hua zaya na ho", form ke button ki wajah, purane versions, offline. Isi ke aakhir mein app khulti hai.
(() => {
  const me = SRV.me, LS = localStorage, $q = (s, r = document) => r.querySelector(s), $a = (s, r = document) => [...r.querySelectorAll(s)], { show, ask, close } = UI;
  const get = (k, d) => { try { return JSON.parse(LS.getItem(k)) ?? d; } catch { return d; } }, put = (k, v) => LS.setItem(k, JSON.stringify(v)), side = r => r === 'accounts' || r === 'accmanager';
  const day = (n = 0) => new Date(Date.now() + 18e6 + n * 864e5).toISOString().slice(0, 10), rs = money, stat = (l, v) => `<span>${l}<b>${v}</b></span>`;

  // ---------- server se aane wali fehristein ----------
  const data = {}, busy = {}, typing = () => $q('#app :is(input,textarea,select):focus');
  const fetchIt = (k, url) => busy[k] ||= SRV.api(url, 'GET').then(async r => { if (!r.ok) throw new Error(url); data[k] = await r.json(); }).catch(() => { data[k] ||= { fail: true }; }).finally(() => { busy[k] = null; if (!typing()) render(); });
  const need = (k, url) => { if (!data[k]) fetchIt(k, url); return data[k]; };
  const skel = (n = 4) => `<div class="px-sk" role="status" aria-label="${L('Loading', 'کھل رہا ہے')}">${'<i></i>'.repeat(n)}</div>`;
  const failed = k => `<div class="card px-m"><h3>${L('This page needs internet', 'اس صفحے کے لیے انٹرنیٹ چاہیے')}</h3><small>${L('Your other work is safe on this device.', 'آپ کا باقی کام اس ڈیوائس پر محفوظ ہے۔')}</small><div>${btn(L('Try again', 'دوبارہ کوشش کریں'), `pxAgain('${k}')`)}</div></div>`;
  window.pxAgain = k => { delete data[k]; render(); };
  const post = async (url, body) => { // {ok, ...} ya wajah dikha kar null
    let r, j; try { r = await SRV.api(url, 'POST', body); j = await r.json(); } catch { A(L('No internet. Nothing was changed.', 'انٹرنیٹ نہیں ہے۔ کچھ نہیں بدلا۔')); return null; }
    if (r.ok) return j;
    await ask(L('Could not save', 'محفوظ نہیں ہوا'), j.error || 'Server', L('OK', 'ٹھیک ہے'), ''); return null;
  };

  // portal.js: madaris, jaiza, users, hazri, events, daily report, register, mera account
  const X = PORTAL({ me, $q, $a, data, fetchIt, need, post, skel, failed, day, stat, rs, leaveOk: () => leaveOk() });
  window.pxMine = () => X.myCard(); window.pxAll = () => me.many ? X.allCard() : '';

  // ---------- hisab ka jaiza ----------
  R.portal = () => {
    const m = day().slice(0, 7), inM = x => String(x || '').startsWith(m), acc = DB.accounts.filter(a => inM(a.date)), by = (l, k, v) => Object.entries(l.reduce((o, x) => { o[x[k]] = (o[x[k]] || 0) + (Number(x[v]) || 0); return o; }, {})), sort = l => l.sort((a, b) => b[1] - a[1]), tot = l => l.reduce((n, x) => n + x[1], 0);
    const inc = sort(by(acc.filter(a => a.kind === 'Income'), 'type', 'amount')), exp = sort([...by(acc.filter(a => a.kind === 'Expense'), 'type', 'amount'), ...by(DB.expenses.filter(e => inM(e.d)), 'c', 'a')]), sal = DB.salaries.filter(s => s.month === m && s.status === 'Paid').reduce((n, s) => n + (Number(s.total) || 0), 0), due = unpaid();
    const lines = l => l.map((x, i) => `<div class="px-p${i ? '' : ' f'}"><div>${esc(tr(x[0]))}</div><b>${rs(x[1])}</b></div>`).join('') || `<div class="px-none">${L('Nothing this month', 'اس ماہ کچھ نہیں')}</div>`;
    return kp([[L('Income this month', 'اس ماہ آمدن'), rs(tot(inc)), '', 'accounts'], [L('Expenses this month', 'اس ماہ خرچ'), rs(tot(exp)), '', 'expenses'], [L('Balance', 'بیلنس'), rs(tot(inc) - tot(exp))], [L('Fees due', 'باقی فیس'), rs(due.reduce((n, s) => n + +s.fee, 0)), `${due.length} ${L('students', 'طلباء')}`, 'fees']]) + `<div class="card"><h3>${L('Income and expenses, 6 months', 'آمدن اور اخراجات، 6 ماہ')}</h3>${moneyChart()}</div><div class="two"><div class="card"><h3>${L('Income by type', 'آمدن کی قسمیں')}</h3>${lines(inc)}</div><div class="card"><h3>${L('Expenses by type', 'اخراجات کی قسمیں')}</h3>${lines(exp)}<div class="px-p"><div>${L('Salaries paid (counted separately)', 'ادا شدہ تنخواہیں (الگ شمار)')}</div><b>${rs(sal)}</b></div></div></div>`;
  };
  ACT.portal = () => btn(L('Download statement', 'حساب ڈاؤن لوڈ کریں'), "csv('fin')", 'gr') + (can('accounts') ? btn(ic('plus', 16) + L('New entry', 'نیا اندراج'), "go('accounts');pxNew()") : '');
  if (side(me.role)) R.home = () => pxMine() + R.portal();

  // ---------- itlaat (inbox) ----------
  let read = new Set(get('madarsa_read', []));
  function news() {
    const t = day(), l = [], add = (id, title, sub, page, before) => l.push({ id, title, sub, page, before });
    if (!CONN) add('net', L('No internet', 'انٹرنیٹ نہیں ہے'), L(`${SRV.waiting()} changes are saved on this device and will be sent when internet returns.`, `${SRV.waiting()} تبدیلیاں اس ڈیوائس پر محفوظ ہیں، انٹرنیٹ آتے ہی چلی جائیں گی۔`));
    if (can('leave')) DB.leaves.filter(x => x.st === 'Pending').slice(0, 20).forEach(x => add('lv' + x.id, L(`Leave request: ${x.p}`, `چھٹی کی درخواست: ${x.p}`), `${dstr(x.from)} – ${dstr(x.to)}`, 'leave'));
    if (can('cattend')) (mine() ? [me.cls] : DB.classes).filter(c => c && DB.students.some(s => s.cls === c) && !DB.satt.some(x => x.cls === c && x.date === t)).forEach(c => add('at' + t + c, L(`Attendance not marked: ${tr(c)}`, `حاضری نہیں لگی: ${tr(c)}`), L('Today', 'آج'), 'cattend', () => { S.cls = c; }));
    if (can('alerts')) { const n = DB.satt.filter(x => x.date === t && x.status === 'Absent' && (!mine() || x.cls === me.cls)).length; if (n) add('ab' + t + n, L(`${n} absent today`, `آج ${n} غیر حاضر`), L('Tell the parents', 'والدین کو اطلاع دیں'), 'alerts'); }
    if (can('fees')) { const u = unpaid(); if (u.length) add('fe' + t.slice(0, 7) + u.length, L(`Fees due: ${u.length} students`, `باقی فیس: ${u.length} طلباء`), rs(u.reduce((n, s) => n + +s.fee, 0)), 'fees'); }
    if (can('homework')) DB.homework.filter(h => h.due === t || h.due === day(1)).slice(0, 10).forEach(h => add('hw' + h.id, L(`Homework due: ${tr(h.c)}`, `ہوم ورک: ${tr(h.c)}`), dstr(h.due) + ' · ' + String(h.d || '').slice(0, 60), 'homework'));
    if (can('works')) DB.works.filter(w => w.dl && w.dl <= day(3) && w.p < 100).slice(0, 10).forEach(w => add('wk' + w.id + w.dl, L(`Deadline: ${w.t}`, `آخری تاریخ: ${w.t}`), dstr(w.dl), 'works'));
    X.news(add, can);
    DB.notices.filter(n => n.date >= day(-7) && (n.to === 'All' || !mine() || n.to === me.cls)).slice(0, 5).forEach(n => add('nt' + n.id, L(`Notice: ${n.title}`, `اعلان: ${n.title}`), String(n.body || '').slice(0, 80), can('notices') ? 'notices' : ''));
    return l;
  }
  const mark = ids => { ids.forEach(i => read.add(i)); read = new Set([...read].slice(-300)); put('madarsa_read', [...read]); };
  const follow = n => { if (n.id !== 'net') mark([n.id]); if (!n.page) return false; go(n.page); if (n.before) { n.before(); render(); } else bell(); return true; };
  window.pxNews = news; window.pxTodo = i => { const n = S.todo?.[i]; if (n && !follow(n)) inbox(); };
  function inbox() {
    const l = news(), box = show(L('Notifications', 'اطلاعات'), l.length ? `<div>${btn(L('Mark all as read', 'سب پڑھ لیے'), '', 'gr all')}</div><div>` + l.map((n, i) => `<button type="button" class="px-i${i ? '' : ' f'}${read.has(n.id) ? '' : ' new'}" data-i="${i}"><i></i><span><b>${esc(n.title)}</b><small>${esc(n.sub)}</small></span></button>`).join('') + '</div>' : `<p>${L('Nothing new. Everything is done.', 'کوئی نئی اطلاع نہیں۔ سب کام مکمل ہے۔')}</p>`);
    $a('[data-i]', box).forEach(b => b.onclick = () => { const n = l[b.dataset.i]; if (!n.page) { mark([n.id]); return inbox(); } close(); follow(n); });
    const all = $q('.all', box); if (all) all.onclick = () => { mark(l.map(n => n.id).filter(i => i !== 'net')); bell(); inbox(); };
  }
  function bell() {
    const b = $q('.bell'); if (!b) return; const n = news().filter(x => !read.has(x.id)).length;
    b.innerHTML = ic('bell', 18) + (n ? `<em>${n > 99 ? '99+' : n}</em>` : ''); b.onclick = inbox; b.title = L('Notifications', 'اطلاعات'); b.setAttribute('aria-label', b.title + (n ? ' ' + n : ''));
  }

  // ---------- likha hua zaya na ho ----------
  const SKIP = new Set(['f_srch', 'f_rl', 'f_subs', 'f_pay', 'f_uq']), touched = new Set(); let att = false;
  document.addEventListener('input', e => {
    const t = e.target; if (!t.id?.startsWith('f_') || !t.closest('#app')) return;
    if (!SKIP.has(t.id) && t.tagName !== 'SELECT' && t.type !== 'date' && t.type !== 'month') t.value.trim() && t.value !== t.defaultValue ? touched.add(t.id) : touched.delete(t.id);
    reasons();
  }, true);
  const dirty = () => att || [...touched].some(id => document.getElementById(id)?.value.trim());
  window.pxClean = () => { touched.clear(); att = false; };
  // khane bilkul naye: warna app purane khanon ki likhai naye form mein le aati hai
  const strip = () => { $a('#app [id^=f_]').forEach(e => e.removeAttribute('id')); V = {}; pxClean(); };
  window.pxForm = fn => { strip(); fn?.(); render(); };
  const leaveOk = () => dirty() ? ask(L('Leave without saving?', 'محفوظ کیے بغیر جائیں؟'), L('What you wrote here is not saved yet.', 'جو آپ نے یہاں لکھا وہ ابھی محفوظ نہیں ہوا۔'), L('Leave', 'جائیں'), L('Stay here', 'یہیں رہیں')) : Promise.resolve(true);
  // bagal ka form: kholna (naya ya kisi record ka), band karna; pxDrop: poochhe baghair kisi safhe par
  window.pxNew = (id = 'new') => { PH = ''; pxForm(() => { S.nf = id; S.shown = false; }); }; window.pxShut = () => leaveOk().then(y => y && pxForm(() => { S.nf = 0; PH = ''; })); window.pxDrop = p => { strip(); go(p); };
  const go0 = go;
  go = function (r) {
    const on = () => { strip(); S.nf = 0; if (r !== S.r) { S.key = null; S.jn = 40; S.lim = {}; } if (r !== 'jaiza') S.jid = 0; if (r !== 'staff' && S.umid) { S.umid = 0; delete data.users; } for (const k in data) if (data[k].fail) delete data[k]; if (X.refresh[r]) setTimeout(X.refresh[r], 0); go0(r); };
    if (dirty()) leaveOk().then(y => y && on()); else on();
  };
  addEventListener('beforeunload', e => { if (!window.pxLeave && dirty()) { e.preventDefault(); e.returnValue = ''; } });
  const set0 = setSt; setSt = function (...a) { att = true; set0(...a); }; const all0 = allP; allP = function () { att = true; all0(); };
  // save ho gaya: khane khali aur form band, taake wohi cheez ghalti se dobara na chali jaye
  const EMPTY = new Set(['students', 'teachers', 'accounts', 'leaves', 'homework', 'works', 'expenses', 'notices', 'salaries', 'events']);
  window.guard = t => { if (EMPTY.has(t)) { for (const id of touched) { const e = document.getElementById(id); if (e) e.value = ''; delete V[id]; } pxClean(); S.nf = 0; } else if (t === 'satt') att = false; else if (t === 'results') pxClean(); };

  // ---------- button band hai to wajah ----------
  const txt = id => val(id).trim(), NEED = {
    admission: ['admit()', () => !txt('name') ? L('the student name', 'طالب علم کا نام') : !val('cls') && L('the class', 'کلاس')], teachers: ['addT()', () => !txt('n') && L('the name', 'نام')], classes: ['addC()', () => !txt('cn') && L('the class name', 'کلاس کا نام')],
    accounts: ['addA()', () => $('stu') && !val('stu') ? L('the student', 'طالب علم') : !(num('amt') > 0) && L('the amount', 'رقم')], expenses: ['addE()', () => !(num('a') > 0) && L('the amount', 'رقم')], salary: ['saveSal()', () => !S.tid && L('the teacher', 'استاد')],
    leave: ['addL()', () => !val('p') && L('the name', 'نام')], homework: ['addH()', () => !txt('d') && L('the homework', 'ہوم ورک')], works: ['addW()', () => !txt('t') && L('the title', 'عنوان')], notices: ['mkNote()', () => !txt('ntt') ? L('the title', 'عنوان') : !txt('ntb') && L('the message', 'پیغام')],
    results: ['saveRes()', () => $('ex') && !txt('ex') && L('the exam name', 'امتحان کا نام')], edit: ['saveE()', () => !txt('ename') && L('the name', 'نام')], events: ['pxEv()', () => !txt('etitle') ? L('the event name', 'پروگرام کا نام') : !val('edate') && L('the date', 'تاریخ')],
    madaris: ['pxMad', () => $('mmany') ? !txt('mmany') && L('at least one madrasa', 'کم از کم ایک مدرسہ') : txt('mname').length < 3 ? L('the madrasa name', 'مدرسے کا نام') : txt('pname') && !txt('plogin') && L('the Nazim email', 'ناظم کی ای میل')], staff: ['pxUser()', () => !txt('uname') ? L('the name', 'نام') : !txt('ulogin') ? L('the login email', 'لاگ ان ای میل') : $('urole')?.value === 'teacher' && !$('ucls') && L('a class (add one in Classes first)', 'کلاس (پہلے کلاس بنائیں)')] };
  function reasons() {
    const n = NEED[S.r]; if (!n) return; const b = $q(`#app :is(.sh,.card) .b[onclick^="${n[0]}"]`); if (!b) return;
    const why = n[1](), at = b.closest('.end') || b; b.disabled = !!why; let s = at.nextElementSibling; if (!s?.classList.contains('px-why')) { s = document.createElement('small'); s.className = 'px-why'; s.id = 'px-why'; at.after(s); }
    s.textContent = why ? L(`To save, first enter ${why}.`, `محفوظ کرنے کے لیے پہلے ${why} لکھیں۔`) : ''; s.hidden = !why; why ? b.setAttribute('aria-describedby', 'px-why') : b.removeAttribute('aria-describedby');
  }
  document.addEventListener('change', e => { if (e.target.closest?.('#app')) reasons(); });

  // talash: har harf par nahin, likhna rukne par
  let find = 0; const FIND = { f_srch: 'q', f_rl: 'rr', f_uq: 'uq' };
  document.addEventListener('input', e => { const k = FIND[e.target.id]; if (!k) return; clearTimeout(find); if (e.isComposing) return; const v = e.target.value, p = S.r; find = setTimeout(() => { if (S.r !== p) return; S[k] = v; S.lim = {}; render(); }, 200); });

  // ---------- purane versions ----------
  const when = t => new Date(t).toLocaleString('en-GB', { timeZone: 'Asia/Karachi', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', hour12: true });
  const TN = { students: ['students', 'طلباء'], teachers: ['teachers', 'اساتذہ'], accounts: ['ledger entries', 'حساب'], satt: ['attendance', 'حاضری'], tatt: ['staff attendance', 'اساتذہ حاضری'], salaries: ['salaries', 'تنخواہیں'], leaves: ['leave requests', 'چھٹیاں'], homework: ['homework', 'ہوم ورک'], works: ['projects', 'منصوبے'], expenses: ['expenses', 'اخراجات'], classes: ['classes', 'کلاسیں'], prog: ['daily reports', 'روزانہ رپورٹ'], notices: ['notices', 'اعلانات'], results: ['results', 'نتائج'], khata: ['ledger', 'کھاتہ'], hazri: ['staff attendance', 'عملے کی حاضری'], events: ['events', 'پروگرام'], pay: ['payment details', 'ادائیگی کی تفصیل'], name: ['madrasa name', 'مدرسے کا نام'] };
  const AN = { add: ['added', 'شامل'], edit: ['changed', 'تبدیل'], delete: ['removed', 'حذف'], restore: ['restored an older version', 'پرانا ورژن بحال'] };
  window.pxVersions = async () => {
    const T1 = L('Version history', 'پرانے ورژن'); show(T1, skel(4));
    let v, h; try { [v, h] = await Promise.all(['/api/versions', '/api/sehat'].map(async u => { const r = await SRV.api(u, 'GET'); if (!r.ok) throw 0; return r.json(); })); } catch { return show(T1, `<p>${L('Internet is needed for this.', 'اس کے لیے انٹرنیٹ چاہیے۔')}</p>`); }
    const say = w => Object.entries(w).map(([k, n]) => { const [a, t] = k.split(' '), an = L(...(AN[a] || [a, a])); return t ? `${n} ${L(...(TN[t] || [t, t]))} ${an}` : an; }).join(', ') || L('Saved', 'محفوظ ہوا');
    const box = show(T1, `<p>${esc(me.mname)}. ${L(`Last backup: ${h.lastBackup}. ${h.ok}% of requests worked in the last 30 days.`, `آخری بیک اپ: ${h.lastBackup}۔ پچھلے 30 دن میں ${h.ok}% درخواستیں ٹھیک رہیں۔`)}</p><div>` + v.list.map((x, i) => `<div class="px-p${i ? '' : ' f'}"><div><b>${when(x.at)}</b><small>${esc([x.by, say(x.what)].filter(Boolean).join(' · '))}</small></div>${x.now ? `<span class="px-tag">${L('Now', 'موجودہ')}</span>` : `<button type="button" class="px-b" data-v="${x.rev}">${L('Restore', 'واپس لائیں')}</button>`}</div>`).join('') + '</div>');
    $a('[data-v]', box).forEach(b => b.onclick = async () => {
      const x = v.list.find(y => y.rev == b.dataset.v);
      if (!await ask(L('Restore this version?', 'یہ ورژن واپس لائیں؟'), L(`All data of ${me.mname} will go back to how it was on ${when(x.at)}. Work after that will be removed from the app. A copy of today's data is kept first.`, `${me.mname} کا سارا ڈیٹا ${when(x.at)} جیسا ہو جائے گا۔ اس کے بعد کا کام ایپ سے ہٹ جائے گا۔ پہلے آج کے ڈیٹا کی کاپی رکھ لی جائے گی۔`), L('Restore', 'واپس لائیں'))) return pxVersions();
      if (await post('/api/versions', { rev: x.rev, mid: me.mid })) { xSync(); A(L('Older version is back', 'پرانا ورژن واپس آ گیا')); }
    });
  };

  // ---------- internet gaya / aaya ----------
  let lost = !!SRV.off;
  window.pxNet = on => { if (on) for (const k in data) if (data[k].fail) delete data[k]; if (!on) { lost = true; A(L('No internet. Keep working, everything is saved on this device.', 'انٹرنیٹ نہیں ہے۔ کام جاری رکھیں، سب اس ڈیوائس پر محفوظ ہے۔')); } else if (lost) { lost = false; A(L('Internet is back. Everything is saved.', 'انٹرنیٹ آ گیا۔ سب محفوظ ہو گیا۔')); } };
  if ('serviceWorker' in navigator && isSecureContext) navigator.serviceWorker.register('/sw.js').then(() => navigator.serviceWorker.ready).then(r => setTimeout(() => r.active?.postMessage('rakho'), 6000)).catch(() => {});

  // ---------- har render ke baad ----------
  const render0 = render;
  render = function () { render0(); if (me.role === 'accounts') $a('#app [onclick^="del("]').forEach(b => b.remove()); bell(); reasons(); }; // Accounts sirf naya likhta hai
  const to = location.hash.slice(1); if (R[to] && can(to)) { history.replaceState(null, '', location.pathname); S.r = to; }
  render();
})();
