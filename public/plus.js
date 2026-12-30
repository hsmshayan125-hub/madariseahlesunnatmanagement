// Ohday, Madaris, Accounts Portal, itlaat (inbox), dashboard sajana, purane versions, offline.
// Yeh file asal app ke baad chalti hai aur us ke function (go, render, R...) ke upar kaam karti hai.
(() => {
  const L = (e, u) => lang === 'ur' ? u : e, me = SRV.me, LS = localStorage, $q = (s, r = document) => r.querySelector(s), $a = (s, r = document) => [...r.querySelectorAll(s)];
  const get = (k, d) => { try { return JSON.parse(LS.getItem(k)) ?? d; } catch { return d; } }, put = (k, v) => LS.setItem(k, JSON.stringify(v));
  const RU = { director: 'ایڈمن ڈائریکٹر', admin: 'ایڈمن', principal: 'مہتمم (ناظمِ اعلیٰ)', nazim: 'ناظم / پرنسپل', naib: 'نائب ناظم / وائس پرنسپل', teacher: 'قاری / استاد', accmanager: 'اکاؤنٹس مینیجر', accounts: 'اکاؤنٹس' };
  const roleName = r => L(ROLE[r] || r, RU[r] || r), side = r => r === 'accounts' || r === 'accmanager', money = side(me.role);
  const now = () => Date.now(), day = (n = 0) => new Date(now() + 18e6 + n * 864e5).toISOString().slice(0, 10);

  // ---------- rang aur shakl ----------
  const H = 'html:not(#_):not(#__):not(#___):not(#____):not(#_____):not(#______):not(#_______)';
  const css = document.createElement('style');
  css.textContent = `
${H} .px-h{display:none!important}
.px-row{display:flex;flex-wrap:wrap;gap:8px;align-items:center}
.px-b{font:inherit;font-size:14px;font-weight:600;min-height:40px;padding:8px 14px;border-radius:11px;border:1px solid var(--line2);background:var(--field);color:var(--fg);cursor:pointer}
.px-b:hover{border-color:var(--acc)}.px-b:focus-visible,.px-tb button:focus-visible{outline:2px solid var(--ring);outline-offset:2px}
.px-b.pri{background:linear-gradient(180deg,var(--acc2),var(--acc));color:var(--on);border-color:transparent}.px-b.bad{color:var(--bad)}
.px-b[disabled]{opacity:.45;cursor:not-allowed}
.px-why{display:block;margin:6px 2px 10px;font-size:13px;line-height:1.5;color:var(--warn)}
${H} body .b[disabled]{opacity:.45!important;cursor:not-allowed!important;transform:none!important}
${H} body #gh .cal,${H} body #gh .cal *{text-shadow:none!important}${H} body .chip[style*="0.35"]{opacity:.82!important}
${H} body .qa .ibx:not(#gh *) .ic{color:var(--at)!important;stroke:var(--at)!important}
.px-list{display:grid;gap:12px;margin-top:14px}
.px-m{display:grid;gap:10px}.px-m h3{margin:0;font-size:17px;line-height:1.35}.px-m small{color:var(--fg2)}
.px-m .px-st{display:grid;grid-template-columns:repeat(auto-fit,minmax(98px,1fr));gap:8px}.px-m .px-st span{display:block;padding:8px 10px;border-radius:11px;background:var(--soft);font-size:12.5px;color:var(--fg2)}.px-m .px-st b{display:block;font-size:17px;font-weight:600;color:var(--fg);white-space:nowrap}
.px-tag{display:inline-block;padding:3px 10px;border-radius:99px;font-size:12px;font-weight:600;background:color-mix(in srgb,var(--ok) 22%,transparent);color:var(--ok)}
.px-tag.off{background:color-mix(in srgb,var(--bad) 20%,transparent);color:var(--bad)}.px-tag.mid{background:color-mix(in srgb,var(--warn) 20%,transparent);color:var(--warn)}
.px-g{margin:20px 0 8px;font-size:13px;font-weight:700;letter-spacing:.02em;color:var(--at)}
.px-p{display:flex;justify-content:space-between;align-items:center;gap:10px;padding:10px 0;border-top:1px solid var(--line)}.px-p:first-of-type{border:0}.px-p small{display:block;color:var(--fg2)}
.px-none{color:var(--mut);font-size:14px;padding:6px 0}
.px-sk{display:grid;gap:12px;margin-top:12px}.px-sk i{display:block;height:74px;border-radius:14px;background:linear-gradient(100deg,var(--soft) 40%,var(--soft2) 50%,var(--soft) 60%) 0 0/220% 100%;animation:px-w 1.3s linear infinite}
@keyframes px-w{to{background-position:-220% 0}}
.px-mad{display:flex;flex-wrap:wrap;align-items:center;gap:12px 18px}.px-mad>div{flex:1 1 200px;min-width:0}.px-mad b{display:block;font-size:19px;font-weight:600;overflow-wrap:anywhere}
${H} body #gh.px-own>*{order:0!important}@media(min-width:1024px){${H} body .dash.px-12{--dc:6!important}}
.px-ed{position:relative!important;outline:2px dashed var(--acc);outline-offset:5px;border-radius:16px}.px-ed>*:not(.px-tb){pointer-events:none}.px-ed.px-no>*:not(.px-tb){opacity:.28}
.px-tb{position:absolute;top:-14px;inset-inline-end:10px;z-index:6;display:flex;gap:6px}.px-tb button{width:44px;height:40px;border-radius:11px;border:1px solid var(--line2);background:var(--pop);color:var(--fg);font-size:16px;cursor:pointer}.px-tb button[disabled]{opacity:.35}
${H} body #gh .px-top{display:flex;justify-content:space-between;align-items:flex-start;gap:12px}
@media(max-width:700px){${H} body #gh .px-top{flex-wrap:wrap}${H} body #gh .px-top>h1,${H} body #gh .px-top>h2{flex:1 1 100%}${H} body #gh>.px-mad{order:-1}}
@media(max-width:699px){${H} body header.top.hm .bkb{display:none!important}}
#px{width:min(94vw,520px);max-height:84vh;padding:0;border:0;border-radius:20px;background:var(--pop);color:var(--fg);box-shadow:var(--shadow)}
#px[open]{display:flex;flex-direction:column}#px::backdrop{background:rgba(3,6,18,.55);backdrop-filter:blur(7px)}
#px header{display:flex;justify-content:space-between;align-items:center;gap:10px;padding:14px 18px;border-bottom:1px solid var(--line)}#px header b{font-size:17px}
#px .in{overflow:auto;padding:6px 18px 18px}#px p{line-height:1.65;margin:12px 0;white-space:pre-line}
.px-i{display:flex;gap:12px;align-items:flex-start;width:100%;text-align:start;padding:12px 0;border:0;border-top:1px solid var(--line);background:none;color:inherit;font:inherit;cursor:pointer}.px-i:first-child{border:0}
.px-i i{flex:none;width:9px;height:9px;margin-top:8px;border-radius:50%;background:transparent}.px-i.new i{background:var(--acc2)}.px-i small{display:block;color:var(--fg2);line-height:1.5}
.px-bar{height:9px;border-radius:99px;background:var(--soft2);overflow:hidden;margin:2px 0}.px-bar i{display:block;height:100%;border-radius:99px;background:linear-gradient(90deg,var(--acc),var(--acc2))}
.px-no-att{font-style:normal;color:var(--bad);font-size:14px}
.px-chips{display:flex;gap:8px;overflow-x:auto;padding:2px;margin:10px 0;scrollbar-width:thin}.px-chip{flex:none;font:inherit;font-size:14px;min-height:40px;padding:6px 14px;border-radius:99px;border:1px solid var(--line2);background:var(--field);color:var(--fg);cursor:pointer}.px-chip.on{background:linear-gradient(180deg,var(--acc2),var(--acc));color:var(--on);border-color:transparent}.px-chip:focus-visible{outline:2px solid var(--ring);outline-offset:2px}
.px-find{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin:8px 0}.px-find>*{flex:1 1 170px;min-width:0;margin:0!important}
.px-w{overflow-x:auto}.px-t{width:100%;border-collapse:collapse;font-size:14px}.px-t th{font-size:12.5px;font-weight:600;color:var(--fg2);text-align:start;padding:8px 6px;white-space:nowrap}.px-t td{padding:10px 6px;border-top:1px solid var(--line);text-align:start;vertical-align:middle}.px-t small{display:block;color:var(--fg2);line-height:1.45}.px-num td:not(:first-child),.px-num th:not(:first-child){text-align:center}
.px-two{display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:16px 26px}.px-two .row{padding:5px 0}
.px-rep{display:grid;grid-template-columns:repeat(auto-fit,minmax(118px,1fr));gap:8px 12px}.px-rep input,.px-rep select{margin-bottom:0}.px-rep label{margin:0}.px-rep .w{grid-column:1/-1}
.px-save{position:sticky;bottom:84px;z-index:3;margin-top:12px}@media(min-width:1024px){.px-save{bottom:14px}}
.px-pre{white-space:pre-wrap;unicode-bidi:plaintext;overflow-wrap:anywhere;font:inherit;font-size:15px;line-height:1.6;padding:12px 14px;border-radius:12px;background:var(--soft);margin:12px 0;user-select:all}
.px-mad.px-aaj{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px;align-items:start}.px-aaj .px-row{grid-column:1/-1}@media(min-width:900px){.px-mad.px-aaj{grid-template-columns:repeat(3,auto) 1fr;align-items:center;gap:28px}.px-aaj .px-row{grid-column:auto;justify-content:flex-end}}.px-ol{padding-inline-start:20px;line-height:1.7;margin:0}.px-meri{margin-bottom:14px}.px-sh .chip{min-height:36px;padding-inline:11px;cursor:pointer}@media(max-width:560px){.px-sh{flex-wrap:wrap}}
@media(prefers-reduced-motion:reduce){.px-sk i{animation:none}}
@media print{#px,.px-tb,.px-more{display:none!important}}`;
  document.head.append(css);

  // ---------- chhota dialog ----------
  const dlg = document.createElement('dialog'); dlg.id = 'px'; document.body.append(dlg);
  let shut = null;
  const close = v => { const f = shut; shut = null; dlg.close(); f?.(v); };
  dlg.oncancel = () => { const f = shut; shut = null; f?.(false); };
  dlg.onclick = e => { if (e.target === dlg) close(false); };
  function show(title, html) {
    dlg.dir = lang === 'ur' ? 'rtl' : 'ltr';
    dlg.innerHTML = `<header><b>${esc(title)}</b><button class="px-b" data-x>${L('Close', 'بند کریں')}</button></header><div class="in">${html}</div>`;
    $q('[data-x]', dlg).onclick = () => close(false);
    if (!dlg.open) dlg.showModal();
    return $q('.in', dlg);
  }
  const ask = (title, text, yes, no = L('Go back', 'واپس')) => new Promise(ok => {
    const box = show(title, `<p>${esc(text)}</p><div class="px-row"><button class="px-b pri" data-y>${esc(yes)}</button>${no ? `<button class="px-b" data-n>${esc(no)}</button>` : ''}</div>`);
    shut = ok; $q('[data-y]', box).onclick = () => close(true); const n = $q('[data-n]', box); if (n) n.onclick = () => close(false); (n || $q('[data-y]', box)).focus();
  });

  // ---------- server se aane wali fehristein ----------
  const data = {}, busy = {};
  const fetchIt = (k, url) => busy[k] ||= SRV.api(url, 'GET').then(async r => { if (!r.ok) throw new Error(url); data[k] = await r.json(); }).catch(() => { data[k] ||= { fail: true }; }).finally(() => { busy[k] = null; if (!typing()) render(); });
  const need = (k, url) => { if (!data[k]) fetchIt(k, url); return data[k]; };
  const typing = () => $q('#app :is(input,textarea,select):focus');
  const skel = (n = 4) => `<div class="px-sk" role="status" aria-label="${L('Loading', 'کھل رہا ہے')}">${'<i></i>'.repeat(n)}</div>`;
  const failed = k => `<div class="card"><p>${L('This page needs internet. Your other work is safe on this device.', 'اس صفحے کے لیے انٹرنیٹ چاہیے۔ آپ کا باقی کام اس ڈیوائس پر محفوظ ہے۔')}</p><button class="px-b pri" onclick="pxAgain('${k}')">${L('Try again', 'دوبارہ کوشش کریں')}</button></div>`;
  window.pxAgain = k => { delete data[k]; render(); };
  const post = async (url, body) => { // {ok, ...} ya wajah dikha kar null
    let r, j; try { r = await SRV.api(url, 'POST', body); j = await r.json(); } catch { A(L('No internet. Nothing was changed.', 'انٹرنیٹ نہیں ہے۔ کچھ نہیں بدلا۔')); return null; }
    if (r.ok) return j;
    await ask(L('Could not save', 'محفوظ نہیں ہوا'), j.error || 'Server', L('OK', 'ٹھیک ہے'), ''); return null;
  };

  // ---------- menu aur ijazat ----------
  if (!me.many) for (const r in PERM) PERM[r] = PERM[r].filter(p => p !== 'madaris');
  const PN = { madaris: ['Madaris', 'layers'], jaiza: ['Madrasa Overview', 'chart'], staff: ['Users & Roles', 'users'], shazri: [me.role === 'teacher' ? 'My Attendance' : 'Staff Attendance', 'check'], portal: ['Accounts Portal', 'wallet'], daily: ['Daily Report', 'book'], register: ['Monthly Register', 'cal'], events: ['Events', 'bell'], mera: ['My Account', 'user'] }, nav = (...l) => l.map(k => [k, ...PN[k]]);
  NAV0.unshift(['Administration', nav('madaris', 'jaiza', 'staff', 'shazri', 'portal')]); NAV0.find(g => g[0] === 'Academics')[1].push(...nav('daily', 'register')); NAV0.find(g => g[0] === 'Operations')[1].unshift(...nav('events')); NAV0.find(g => g[0] === 'Operations')[1].push(...nav('mera'));
  for (const k in PN) { TT[k] = PN[k][0]; BACK[k] = k === 'madaris' || !can('more') ? 'home' : 'more'; }
  const UT = { madaris: 'مدارس', staff: 'صارفین اور عہدے', portal: 'اکاؤنٹس پورٹل', jaiza: 'مدرسے کا جائزہ', shazri: me.role === 'teacher' ? 'میری حاضری' : 'عملے کی حاضری', daily: 'روزانہ رپورٹ', register: 'ماہانہ رجسٹر', events: 'پروگرام', mera: 'میرا اکاؤنٹ' };
  const BAR = { all: [['home', 'Home', 'home'], ['madaris', 'Madaris', 'layers'], ['students', 'Students', 'users'], ['accounts', 'Accounts', 'wallet'], ['more', 'More', 'grid']],
    money: [['home', 'Home', 'home'], ['accounts', 'Accounts', 'wallet'], ['fees', 'Fees', 'coins'], ['expenses', 'Expenses', 'receipt'], ['more', 'More', 'grid']],
    head: [['home', 'Home', 'home'], ['jaiza', 'Overview', 'chart'], ['cattend', 'Attendance', 'check'], ['accounts', 'Accounts', 'wallet'], ['more', 'More', 'grid']],
    teacher: [['home', 'Home', 'home'], ['cattend', 'Attendance', 'check'], ['daily', 'Daily Report', 'book'], ['students', 'Students', 'users'], ['events', 'Events', 'bell']] };
  const role0 = applyRole;
  applyRole = function () { role0(); const b = me.many ? BAR.all : money ? BAR.money : BAR[me.role] || BAR.head; if (ME) BN.splice(0, BN.length, ...b); };
  const more0 = R.more;
  R.more = () => more0().replace('<div class="qa">', () => '<div class="qa">' + [...nav('madaris', 'jaiza', 'staff', 'shazri', 'daily', 'register', 'events', 'portal'), ['leave', 'Leave', 'cal'], ['homework', 'Homework', 'book'], ...nav('mera')].filter(t => can(t[0])).map((t, i) => `<button style="--i:${i}" onclick="go('${t[0]}')"><span class="ibx">${ic(t[2], 22)}</span>${t[1]}</button>`).join(''));

  // ---------- portal.js: madaris, jaiza, users, amle ki hazri, events, daily report, register, mera account ----------
  const rs = n => 'Rs ' + fmt(n || 0), stat = (l, v) => `<span>${l}<b>${v}</b></span>`;
  const X = PORTAL({ L, me, $q, $a, show, ask, close, data, fetchIt, need, post, skel, failed, roleName, day, stat, rs, leaveOk: () => leaveOk() });

  // ---------- Accounts Portal ----------
  R.portal = () => {
    const m = day().slice(0, 7), inM = x => String(x || '').startsWith(m), acc = DB.accounts.filter(a => inM(a.date)), by = (l, k, v) => Object.entries(l.reduce((o, x) => { o[x[k]] = (o[x[k]] || 0) + (Number(x[v]) || 0); return o; }, {})).sort((a, b) => b[1] - a[1]), tot = l => l.reduce((n, x) => n + x[1], 0);
    const inc = by(acc.filter(a => a.kind === 'Income'), 'type', 'amount'), exp = [...by(acc.filter(a => a.kind === 'Expense'), 'type', 'amount'), ...by(DB.expenses.filter(e => inM(e.d)), 'c', 'a')], sal = DB.salaries.filter(s => s.month === m && s.status === 'Paid'), due = unpaid();
    const d = need('users', X.uurl()), who = d?.list ? d.list.filter(u => side(u.role) && (u.mid === undefined || u.mid === me.mid)) : null, lines = l => l.map(x => `<div class="row"><span>${esc(x[0])}</span><b>${rs(x[1])}</b></div>`).join('') || `<div class="px-none">${L('Nothing this month', 'اس ماہ کچھ نہیں')}</div>`;
    return `<div class="card px-m"><h3>${esc(me.mname)}</h3><div class="px-st">${stat(L('Income this month', 'اس ماہ آمدن'), rs(tot(inc)))}${stat(L('Expenses this month', 'اس ماہ خرچ'), rs(tot(exp)))}${stat(L('Balance', 'بیلنس'), rs(tot(inc) - tot(exp)))}${stat(L('Fees due', 'باقی فیس'), due.length)}</div></div>
<div class="card"><h3>${L('Enter or view', 'اندراج یا دیکھنا')}</h3>${qa([['accounts', 'Accounts', 'wallet'], ['fees', 'Fee Reminders', 'coins'], ['salary', 'Salary', 'coins'], ['expenses', 'Expenses', 'receipt'], ['reports', 'Reports', 'chart']].filter(t => can(t[0])))}</div>
<div class="card"><h3>${L('Income', 'آمدن')}</h3>${lines(inc)}</div><div class="card"><h3>${L('Expenses', 'اخراجات')}</h3>${lines(exp)}<div class="row" style="margin-top:8px"><span>${L('Salaries paid (counted separately)', 'ادا شدہ تنخواہیں (الگ شمار)')}</span><b>${rs(sal.reduce((n, s) => n + (Number(s.total) || 0), 0))}</b></div></div>
<div class="card"><h3>${L('Accounts team', 'اکاؤنٹس کے لوگ')}</h3>${who ? who.map(u => `<div class="px-p"><div><b>${esc(u.name)}</b><small>${esc(roleName(u.role))}</small></div></div>`).join('') || `<div class="px-none">${L('No Accounts or Accounts Manager yet', 'ابھی اکاؤنٹس یا اکاؤنٹس مینیجر نہیں')}</div>` : d?.fail ? '' : skel(2)}${can('staff') ? `<button class="px-b" onclick="S.uadd=1;go('staff')">+ ${L('Add', 'شامل کریں')}</button>` : ''}</div>${btn(L('Download statement (Excel)', 'حساب ڈاؤن لوڈ کریں (Excel)'), "csv('fin')", 'gr')}`;
  };

  // ---------- home ----------
  const home0 = R.home, spots = (c = 'card ') => me.many || !(me.spots > 1) ? '' : `<section class="${c}gc px-mad"><div><small>${L('Madrasa open now', 'ابھی کھلا مدرسہ')}</small><b>${esc(me.mname)}</b></div><span class="px-row"><button class="px-b pri" onclick="pxSwitch()">${L('Change madrasa', 'مدرسہ بدلیں')}</button></span></section>`; // aik login, kai madaris
  R.home = () => {
    if (money) return spots() + X.myCard() + R.portal();
    let h = home0(); if (!h.includes('id="gh"')) return spots() + X.myCard() + h;
    if (X.myCard() || X.aaj()) h = h.replace('<section', () => X.myCard() + X.aaj() + '<section');
    const extra = [['portal', 'wallet', 'Accounts Portal', 'اکاؤنٹس پورٹل'], ['staff', 'users', 'Users & Roles', 'صارفین اور عہدے']].filter(t => can(t[0]));
    h = h.replace(/<button style="--i:\d+" onclick="go\('more'\)"/, m => extra.map((t, i) => `<button style="--i:${i + 8}" onclick="go('${t[0]}')">${ic(t[1], 38)}${L(t[2], t[3])}</button>`).join('') + m); if (extra.length > 1) h = h.replace('class="dash"', 'class="dash px-12"');
    if (!me.many) return h.replace('<section', () => spots('') + '<section');
    const d = need('madaris', X.murl()), i = h.indexOf('<section');
    return h.slice(0, i) + `<section class="gc px-mad"><div><small>${L('Madrasa open now', 'ابھی کھلا مدرسہ')}</small><b>${esc(me.mname)}</b></div><div><small>${esc(X.oname(d) || L('All madaris', 'تمام مدارس'))}</small><b>${d?.sum ? fmt(d.sum.n) + ' ' + L('madaris', 'مدارس') + ' • ' + fmt(d.sum.students) + ' ' + L('students', 'طلباء') : '…'}</b></div><span class="px-row"><button class="px-b pri" onclick="go('madaris')">${L('View all madaris', 'تمام مدارس دیکھیں')}</button>${me.role === 'principal' ? '' : `<button class="px-b" onclick="S.madd=1;go('madaris')">+ ${L('Add Madrasa', 'نیا مدرسہ')}</button>`}${me.spots > 1 ? `<button class="px-b" onclick="pxSwitch()">${L('My madaris', 'میرے مدارس')}</button>` : ''}</span></section>` + h.slice(i);
  };
  // dashboard apni marzi se: upar neeche karna aur chhupana (is device par yaad rehta hai)
  const BLOCK = { 'px-meri': ['My attendance', 'میری حاضری'], 'px-aaj': ['Today', 'آج'], 'px-mad': ['Madaris', 'مدارس'], pipe: ['Overview', 'جائزہ'], dash: ['Buttons', 'بٹن'], ask: ['Search', 'تلاش'], goal: ['Attendance', 'حاضری'], two: ['Summary', 'خلاصہ'] };
  let arranging = false;
  const nameOf = b => Object.keys(BLOCK).find(k => b.classList.contains(k));
  function arrange() {
    const g = $q('#gh'); if (!g) return;
    const top = g.firstElementChild, saved = get('madarsa_home', null); let blocks = [...g.children].slice(1).filter(nameOf);
    if (saved || arranging) {
      const vis = saved?.o || blocks.map((b, i) => [nameOf(b), Number(getComputedStyle(b).order) || 0, i]).sort((a, b) => a[1] - b[1] || a[2] - b[2]).map(x => x[0]), at = b => { const i = vis.indexOf(nameOf(b)); return i < 0 ? 99 : i; };
      blocks = blocks.sort((a, b) => at(a) - at(b)); g.classList.add('px-own'); g.append(...blocks);
    }
    const hide = new Set(saved?.h || []);
    blocks.forEach((b, i) => {
      const k = nameOf(b), off = hide.has(k); b.classList.toggle('px-h', off && !arranging); if (!arranging) return;
      b.classList.add('px-ed'); b.classList.toggle('px-no', off);
      const t = document.createElement('div'); t.className = 'px-tb';
      const mk = (txt, label, fn, dis) => { const x = document.createElement('button'); x.type = 'button'; x.textContent = txt; x.title = label; x.setAttribute('aria-label', L(...BLOCK[k]) + ': ' + label); x.disabled = !!dis; x.onclick = fn; t.append(x); };
      const keep = o => { put('madarsa_home', { o, h: [...hide] }); render(); }, order = blocks.map(nameOf), swap = d => { const o = [...order]; [o[i], o[i + d]] = [o[i + d], o[i]]; keep(o); };
      mk('▲', L('Move up', 'اوپر کریں'), () => swap(-1), !i); mk('▼', L('Move down', 'نیچے کریں'), () => swap(1), i === blocks.length - 1);
      mk(off ? '＋' : '✕', off ? L('Show', 'دکھائیں') : L('Hide', 'چھپائیں'), () => { off ? hide.delete(k) : hide.add(k); keep(order); }); b.append(t);
    });
    top.classList.add('px-top');
    const r = document.createElement('span'); r.className = 'px-row';
    r.innerHTML = arranging ? `<button class="px-b" data-r>${L('Reset', 'پہلے جیسا')}</button><button class="px-b pri" data-d>${L('Done', 'ہو گیا')}</button>` : `<button class="px-b" data-a>${L('Arrange', 'ترتیب دیں')}</button>`;
    top.append(r);
    const on = (s, f) => { const b = $q(s, r); if (b) b.onclick = f; };
    on('[data-a]', () => { arranging = true; render(); }); on('[data-d]', () => { arranging = false; render(); }); on('[data-r]', () => { LS.removeItem('madarsa_home'); render(); });
  }

  // ---------- itlaat (inbox) ----------
  let read = new Set(get('madarsa_read', []));
  function news() {
    const t = day(), l = [], add = (id, title, sub, page, before) => l.push({ id, title, sub, page, before });
    if (!CONN) add('net', L('No internet', 'انٹرنیٹ نہیں ہے'), L(`${SRV.waiting()} changes are saved on this device and will be sent when internet returns.`, `${SRV.waiting()} تبدیلیاں اس ڈیوائس پر محفوظ ہیں، انٹرنیٹ آتے ہی چلی جائیں گی۔`));
    if (can('leave')) DB.leaves.filter(x => x.st === 'Pending').slice(0, 20).forEach(x => add('lv' + x.id, L(`Leave request: ${x.p}`, `چھٹی کی درخواست: ${x.p}`), `${x.from} → ${x.to}`, 'leave'));
    if (can('cattend')) (mine() ? [me.cls] : DB.classes).filter(c => c && DB.students.some(s => s.cls === c) && !DB.satt.some(x => x.cls === c && x.date === t)).forEach(c => add('at' + t + c, L(`Attendance not marked: ${c}`, `حاضری نہیں لگی: ${c}`), L('Today', 'آج'), 'cattend', () => { S.cls = c; }));
    if (can('alerts')) { const n = DB.satt.filter(x => x.date === t && x.status === 'Absent' && (!mine() || x.cls === me.cls)).length; if (n) add('ab' + t + n, L(`${n} absent today`, `آج ${n} غیر حاضر`), L('Tell the parents', 'والدین کو اطلاع دیں'), 'alerts'); }
    if (can('fees')) { const u = unpaid(); if (u.length) add('fe' + t.slice(0, 7) + u.length, L(`Fees due: ${u.length} students`, `باقی فیس: ${u.length} طلباء`), rs(u.reduce((n, s) => n + +s.fee, 0)), 'fees'); }
    if (can('homework')) DB.homework.filter(h => h.due === t || h.due === day(1)).slice(0, 10).forEach(h => add('hw' + h.id, L(`Homework due: ${h.c}`, `ہوم ورک: ${h.c}`), h.due + ' • ' + String(h.d || '').slice(0, 60), 'homework'));
    if (can('works')) DB.works.filter(w => w.dl && w.dl <= day(3) && w.p < 100).slice(0, 10).forEach(w => add('wk' + w.id + w.dl, L(`Deadline: ${w.t}`, `آخری تاریخ: ${w.t}`), w.dl, 'works'));
    X.news(add, can);
    DB.notices.filter(n => n.date >= day(-7) && (n.to === 'All' || !mine() || n.to === me.cls)).slice(0, 5).forEach(n => add('nt' + n.id, L(`Notice: ${n.title}`, `اعلان: ${n.title}`), String(n.body || '').slice(0, 80), can('notices') ? 'notices' : ''));
    return l;
  }
  const mark = ids => { ids.forEach(i => read.add(i)); read = new Set([...read].slice(-300)); put('madarsa_read', [...read]); };
  function inbox() {
    const l = news(), box = show(L('Notifications', 'اطلاعات'), l.length ? `<div class="px-row" style="margin:10px 0 2px"><button class="px-b" data-all>${L('Mark all as read', 'سب پڑھ لیے')}</button></div>` + l.map((n, i) => `<button class="px-i ${read.has(n.id) ? '' : 'new'}" data-i="${i}"><i></i><span><b>${esc(n.title)}</b><small>${esc(n.sub)}</small></span></button>`).join('') : `<p>${L('Nothing new. Everything is done.', 'کوئی نئی اطلاع نہیں۔ سب کام مکمل ہے۔')}</p>`);
    $a('[data-i]', box).forEach(b => b.onclick = () => { const n = l[b.dataset.i]; if (n.id !== 'net') mark([n.id]); if (!n.page) return inbox(); close(); go(n.page); if (n.before) { n.before(); render(); } else bell(); });
    const all = $q('[data-all]', box); if (all) all.onclick = () => { mark(l.map(n => n.id).filter(i => i !== 'net')); bell(); inbox(); };
  }
  function bell() {
    const b = $q('.bell'); if (!b) return; const n = news().filter(x => !read.has(x.id)).length;
    b.innerHTML = ic('bell', 18) + (n ? `<em>${n > 99 ? '99+' : n}</em>` : ''); b.removeAttribute('onclick'); b.onclick = inbox; b.title = L('Notifications', 'اطلاعات'); b.setAttribute('aria-label', b.title + (n ? ' ' + n : ''));
  }

  // ---------- likha hua zaya na ho ----------
  const FORM = new Set(['admission', 'teachers', 'edit', 'accounts', 'salary', 'leave', 'homework', 'works', 'expenses', 'notices', 'results', 'madaris', 'staff', 'cattend', 'classes', 'events', 'daily', 'mera']), SKIP = new Set(['f_srch', 'f_rl', 'f_subs', 'f_bk', 'f_pay', 'f_newpin']);
  const touched = new Set(); let att = false;
  document.addEventListener('input', e => {
    const t = e.target; if (!t.id?.startsWith('f_') || !t.closest('#app')) return;
    if (FORM.has(S.r) && !SKIP.has(t.id) && t.tagName !== 'SELECT' && t.type !== 'date' && t.type !== 'month') t.value.trim() && t.value !== t.defaultValue ? touched.add(t.id) : touched.delete(t.id);
    reasons();
  }, true);
  const dirty = () => att || [...touched].some(id => document.getElementById(id)?.value.trim());
  window.pxClean = () => { touched.clear(); att = false; };
  // khane bilkul naye: warna app purane khanon ki likhai naye form mein le aati hai
  const strip = () => { $a('#app [id^=f_]').forEach(e => e.removeAttribute('id')); V = {}; pxClean(); };
  window.pxForm = fn => { strip(); fn?.(); render(); };
  const leaveOk = () => dirty() ? ask(L('Not saved yet', 'ابھی محفوظ نہیں ہوا'), L('What you wrote on this page is not saved. Leave it?', 'اس صفحے پر جو لکھا ہے وہ محفوظ نہیں ہوا۔ کیا چھوڑ دیں؟'), L('Leave without saving', 'محفوظ کیے بغیر جائیں'), L('Stay here', 'یہیں رہیں')) : Promise.resolve(true);
  const go0 = go;
  go = function (r) {
    const cancel = S.r === 'edit' && window.event?.target?.closest?.('.b.gr');
    const on = () => { strip(); if (r !== S.r) { S.med = 0; S.mei = 0; S.ued = 0; S.eed = 0; S.key = null; S.jn = 40; } if (r !== 'jaiza') S.jid = 0; if (r !== 'staff' && S.umid) { S.umid = 0; delete data.users; } for (const k in data) if (data[k].fail) delete data[k]; if (X.refresh[r]) setTimeout(X.refresh[r], 0); go0(r); if (r !== 'madaris') S.madd = 0; if (r !== 'staff') S.uadd = 0; };
    if (dirty() && !cancel) leaveOk().then(y => y && on()); else on();
  };
  addEventListener('beforeunload', e => { if (!window.pxLeave && dirty()) { e.preventDefault(); e.returnValue = ''; } });
  const set0 = setSt; setSt = function (...a) { att = true; set0(...a); }; const all0 = allP; allP = function () { att = true; all0(); };
  // save ho gaya: khane khali, taake wohi cheez ghalti se dobara na chali jaye
  const wipeForm = () => { for (const id of touched) { const e = document.getElementById(id); if (e) e.value = ''; delete V[id]; } pxClean(); };
  const guard0 = window.guard, EMPTY = new Set(['students', 'teachers', 'accounts', 'leaves', 'homework', 'works', 'expenses', 'notices']);
  window.guard = (t, o) => { guard0(t, o); if (EMPTY.has(t)) wipeForm(); else if (t === 'satt') att = false; else if (t === 'results') pxClean(); };
  const edit0 = saveE; saveE = function () { const t = [...touched]; touched.clear(); edit0(); if (S.r === 'edit') t.forEach(x => touched.add(x)); };

  // ---------- button band hai to wajah ----------
  const txt = id => val(id).trim(), NEED = {
    admission: ['admit()', () => !txt('name') ? L('the student name', 'طالب علم کا نام') : !val('cls') && L('the class', 'کلاس')], teachers: ['addT()', () => !txt('n') && L('the name', 'نام')], classes: ['addC()', () => !txt('cn') && L('the class name', 'کلاس کا نام')],
    accounts: ['addA()', () => $('stu') && !val('stu') ? L('the student', 'طالب علم') : !(num('amt') > 0) && L('the amount', 'رقم')], expenses: ['addE()', () => !(num('a') > 0) && L('the amount', 'رقم')], salary: ['saveSal()', () => !S.tid && L('the teacher', 'استاد')],
    leave: ['addL()', () => !val('p') && L('the name', 'نام')], homework: ['addH()', () => !txt('d') && L('the homework', 'ہوم ورک')], works: ['addW()', () => !txt('t') && L('the title', 'عنوان')], notices: ['mkNote()', () => !txt('ntt') ? L('the title', 'عنوان') : !txt('ntb') && L('the message', 'پیغام')],
    results: ['saveRes()', () => $('ex') && !txt('ex') && L('the exam name', 'امتحان کا نام')], edit: ['saveE()', () => !txt('ename') && L('the name', 'نام')],
    events: ['pxEv()', () => !txt('etitle') ? L('the event name', 'پروگرام کا نام') : !val('edate') && L('the date', 'تاریخ')],
    madaris: ['pxMad', () => $('iname') && txt('iname').length < 3 ? L('the organisation name', 'ادارے کا نام') : $('iname') && !$('mname') ? '' : txt('mname').length < 3 ? L('the madrasa name', 'مدرسے کا نام') : txt('hname') && !txt('hlogin') ? L('the Mohtamim email', 'مہتمم کی ای میل') : txt('pname') && !txt('plogin') && L('the Nazim email', 'ناظم کی ای میل')], staff: ['pxUser()', () => !txt('uname') ? L('the name', 'نام') : !txt('ulogin') ? L('the login email', 'لاگ ان ای میل') : $('urole')?.value === 'teacher' && !$('ucls') && L('a class (add one in Classes first)', 'کلاس (پہلے کلاس بنائیں)')] };
  function reasons() {
    const n = NEED[S.r]; if (!n) return; const b = $q(`#app .b[onclick^="${n[0]}"]`); if (!b) return;
    const why = n[1](); b.disabled = !!why; let s = b.nextElementSibling; if (!s?.classList.contains('px-why')) { s = document.createElement('small'); s.className = 'px-why'; s.id = 'px-why'; b.after(s); }
    s.textContent = why ? L(`To save, first enter ${why}.`, `محفوظ کرنے کے لیے پہلے ${why} لکھیں۔`) : ''; s.hidden = !why; why ? b.setAttribute('aria-describedby', 'px-why') : b.removeAttribute('aria-describedby');
  }
  document.addEventListener('change', e => { if (e.target.closest?.('#app')) reasons(); });

  // ---------- lambi fehrist: thori thori ----------
  const STEP = 40, limit = {}; let find = 0, last = '';
  const students0 = R.students;
  R.students = () => {
    const q = S.q.toLowerCase(), all = DB.students, k = [S.q, S.fc, S.fs].join('|'); if (k !== last) { last = k; limit.students = STEP; }
    const l = all.filter(s => (!mine() || s.cls == ME.cls) && (S.fc == 'All' || s.cls == S.fc) && (S.fs == 'All' || (S.fs == 'Free') == !!s.free) && (s.name + s.father + (s.roll || '')).toLowerCase().includes(q)), n = limit.students || STEP;
    if (l.length <= n) return students0();
    DB.students = l.slice(0, n); try { return students0() + `<button class="px-b px-more" onclick="pxMore('students')">${L(`Show more (${n} of ${l.length})`, `اور دکھائیں (${l.length} میں سے ${n})`)}</button>`; } finally { DB.students = all; }
  };
  window.pxMore = p => { limit[p] = (limit[p] || STEP) + STEP; if (p === 'students') render(); else trim(); };
  function trim() {
    if (['students', 'cattend', 'portal', 'home', 'login', ...Object.keys(PN)].includes(S.r)) return; const n = limit[S.r] || STEP;
    $a('.px-more').forEach(b => b.remove());
    const rows = $a('.pg .card.row, .pg .it'); if (rows.length <= n) return;
    rows.forEach((r, i) => r.classList.toggle('px-h', i >= n));
    const b = document.createElement('button'); b.className = 'px-b px-more'; b.textContent = L(`Show more (${n} of ${rows.length})`, `اور دکھائیں (${rows.length} میں سے ${n})`); b.onclick = () => pxMore(S.r); rows[n - 1].after(b);
  }
  // talash: har harf par nahin, likhna rukne par
  document.addEventListener('input', e => { if (e.target.id !== 'f_srch' || S.r !== 'students') return; e.stopPropagation(); clearTimeout(find); if (e.isComposing) return; const v = e.target.value; find = setTimeout(() => { if (S.r !== 'students') return; S.q = v; render(); }, 180); }, true);

  // ---------- purane versions ----------
  const when = t => new Date(t).toLocaleString('en-GB', { timeZone: 'Asia/Karachi', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', hour12: true });
  const TN = { students: ['students', 'طلباء'], teachers: ['teachers', 'اساتذہ'], accounts: ['accounts', 'حساب'], satt: ['attendance', 'حاضری'], tatt: ['staff attendance', 'اساتذہ حاضری'], salaries: ['salaries', 'تنخواہیں'], leaves: ['leave', 'چھٹیاں'], homework: ['homework', 'ہوم ورک'], works: ['works', 'کام'], expenses: ['expenses', 'اخراجات'], classes: ['classes', 'کلاسیں'], prog: ['sabaq', 'سبق'], notices: ['notices', 'اعلانات'], results: ['results', 'نتائج'], khata: ['ledger', 'کھاتہ'], hazri: ['staff attendance', 'عملے کی حاضری'], events: ['events', 'پروگرام'], pay: ['payment details', 'ادائیگی کی تفصیل'], name: ['madrasa name', 'مدرسے کا نام'] };
  const AN = { add: ['added', 'شامل'], edit: ['changed', 'تبدیل'], delete: ['removed', 'حذف'], restore: ['restored an older version', 'پرانا ورژن بحال'] };
  window.pxVersions = async () => {
    show(L('Version history', 'پرانے ورژن'), skel(4));
    let v, h; try { [v, h] = await Promise.all(['/api/versions', '/api/sehat'].map(async u => { const r = await SRV.api(u, 'GET'); if (!r.ok) throw 0; return r.json(); })); } catch { return show(L('Version history', 'پرانے ورژن'), `<p>${L('Internet is needed for this.', 'اس کے لیے انٹرنیٹ چاہیے۔')}</p>`); }
    const say = w => Object.entries(w).map(([k, n]) => { const [a, t] = k.split(' '), an = L(...(AN[a] || [a, a])); return t ? `${n} ${L(...(TN[t] || [t, t]))} ${an}` : an; }).join(', ') || L('Saved', 'محفوظ ہوا');
    const box = show(L('Version history', 'پرانے ورژن'), `<p>${esc(me.mname)}. ${L(`Last backup: ${h.lastBackup}. ${h.ok}% of requests worked in the last 30 days.`, `آخری بیک اپ: ${h.lastBackup}۔ پچھلے 30 دن میں ${h.ok}% درخواستیں ٹھیک رہیں۔`)}</p>` + v.list.map(x => `<div class="px-p"><div><b>${when(x.at)}</b><small>${esc([x.by, say(x.what)].filter(Boolean).join(' • '))}</small></div>${x.now ? `<span class="px-tag">${L('Now', 'موجودہ')}</span>` : `<button class="px-b" data-v="${x.rev}">${L('Bring back', 'واپس لائیں')}</button>`}</div>`).join(''));
    $a('[data-v]', box).forEach(b => b.onclick = async () => {
      const x = v.list.find(y => y.rev == b.dataset.v);
      if (!await ask(L('Bring back this version?', 'یہ ورژن واپس لائیں؟'), L(`All data of ${me.mname} will go back to how it was on ${when(x.at)}. Work after that will be removed from the app. A copy of today's data is kept first.`, `${me.mname} کا سارا ڈیٹا ${when(x.at)} جیسا ہو جائے گا۔ اس کے بعد کا کام ایپ سے ہٹ جائے گا۔ پہلے آج کے ڈیٹا کی کاپی رکھ لی جائے گی۔`), L('Bring back', 'واپس لائیں'))) return pxVersions();
      if (await post('/api/versions', { rev: x.rev, mid: me.mid })) { xSync(); A(L('Older version is back ✔', 'پرانا ورژن واپس آ گیا ✔')); }
    });
  };
  const back0 = R.backup;
  R.backup = () => back0() + (me.all ? `<div class="card"><b>${L('Version history', 'پرانے ورژن')}</b><p><small>${L('See the last 30 saves: who changed what, and bring an older one back.', 'پچھلی 30 تبدیلیاں دیکھیں: کس نے کیا بدلا، اور پرانا ورژن واپس لائیں۔')}</small></p>${btn(L('Open history', 'دیکھیں'), 'pxVersions()', 'gr')}</div>` : '');

  // ---------- internet gaya / aaya ----------
  let lost = !!SRV.off;
  window.pxNet = on => { if (on) for (const k in data) if (data[k].fail) delete data[k]; if (!on) { lost = true; A(L('No internet. Keep working, everything is saved on this device.', 'انٹرنیٹ نہیں ہے۔ کام جاری رکھیں، سب اس ڈیوائس پر محفوظ ہے۔')); } else if (lost) { lost = false; A(L('Internet is back. Everything is saved ✔', 'انٹرنیٹ آ گیا۔ سب محفوظ ہو گیا ✔')); } };
  if ('serviceWorker' in navigator && isSecureContext) navigator.serviceWorker.register('/sw.js').then(() => navigator.serviceWorker.ready).then(r => setTimeout(() => r.active?.postMessage('rakho'), 6000)).catch(() => {});

  // ---------- Urdu: pehle poora jumla, phir lafz ----------
  const FULL = Object.assign(Object.create(null), UR, {
    'Assalamu Alaikum': 'السلام علیکم', Administration: 'انتظامیہ', ...Object.fromEntries(Object.keys(PN).map(k => [PN[k][0], UT[k]])), 'Add Expense': 'خرچ شامل کریں', 'Absent Alerts': 'غیر حاضری الرٹ', 'Absent today': 'آج غیر حاضر', 'Education Today': 'آج تعلیم', 'A Better Tomorrow': 'بہتر کل', 'Madarsa ›': 'مدرسہ ›',
    'Edit Record': 'ریکارڈ میں تبدیلی', 'No absentees marked today': 'آج کوئی غیر حاضر نہیں', 'Not found': 'نہیں ملا', 'Monthly Fee (Rs)': 'ماہانہ فیس (روپے)', 'Fee Status (This Month)': 'فیس کی حالت (اس ماہ)', 'Payment details (JazzCash / Easypaisa / Bank)': 'ادائیگی کی تفصیل (جاز کیش / ایزی پیسہ / بینک)', 'e.g. Easypaisa 03XX-XXXXXXX': 'مثلاً ایزی پیسہ 03XX-XXXXXXX',
    Sabaq: 'سبق', Sabqi: 'سبقی', 'Manzil (Para / Surah / Line)': 'منزل (پارہ / سورۃ / سطر)', Holiday: 'چھٹی', Exam: 'امتحان', Meeting: 'اجلاس', 'Students List': 'طلباء کی فہرست', 'Financial Statement': 'مالی گوشوارہ',
    ...Object.fromEntries(Object.keys(RU).filter(r => ROLE[r] && r !== 'accounts').map(r => [ROLE[r], RU[r]])), 'Ustad / Qari Sahab': 'استاد / قاری صاحب', 'Nazim / Accountant': 'ناظم / اکاؤنٹنٹ', 'Mohtamim / Principal': 'مہتمم / پرنسپل',
    'Save Changes': 'تبدیلیاں محفوظ کریں', Cancel: 'واپس', Open: 'کھولیں', 'Invite Qari': 'قاری کو دعوت دیں', '1. Invite the Qari with an email and a class.': '1۔ قاری کو ای میل اور کلاس کے ساتھ دعوت دیں۔', '2. Send the link on WhatsApp. The Qari makes the password.': '2۔ لنک واٹس ایپ پر بھیجیں۔ پاس ورڈ قاری خود بنائے گا۔',
    'Enter your name': 'اپنا نام لکھیں', 'Enter class': 'کلاس لکھیں', 'Enter exam name': 'امتحان کا نام لکھیں', 'Enter title and message': 'عنوان اور پیغام لکھیں', 'Result saved ✔': 'نتیجہ محفوظ ہو گیا ✔', 'Allow popups': 'پاپ اپ کی اجازت دیں', 'Could not connect. Check internet': 'رابطہ نہیں ہو سکا۔ انٹرنیٹ دیکھیں' });
  const WORDS = { Start: 'شروع', Hifz: 'حفظ', Nazra: 'ناظرہ', Qaida: 'قاعدہ', 'S/O': 'ولد', students: 'طلباء', Zakat: 'زکوٰۃ', Sadaqah: 'صدقہ', 'General Chanda': 'عمومی چندہ', Rashan: 'راشن', Electricity: 'بجلی', '• Free': '• مفت' };
  const tr0 = tr, WR = new RegExp(`(?<![A-Za-z])(${Object.keys(WORDS).join('|')})(?![A-Za-z])`, 'g');
  tr = s => { if (lang !== 'ur') return tr0(s); const k = String(s).trim(), full = FULL[k]; return full ? s.replace(k, () => full) : tr0(String(s)).replace(WR, m => WORDS[m]); };
  // Urdu mein option ka likha hua lafz badal jata hai: is liye asal lafz value mein rehta hai, warna Urdu lafz save ho jata tha
  const BEH = Object.fromEntries(BH.map(b => [UR[b], b])), cattend0 = R.cattend;
  R.cattend = () => { const t = iso(); DB.prog.forEach(p => { if (p.date === t && BEH[p.beh]) V['f_bh_' + p.sid] ??= BEH[p.beh]; }); return cattend0(); };
  for (const k in R) { const page = R[k]; R[k] = (...a) => String(page(...a)).replace(/<option(?![^>]*\svalue=)([^>]*)>([^<]*)</g, (m, a1, t) => `<option${a1} value="${t.trim()}">${t}<`); }

  // ---------- har render ke baad ----------
  const render0 = render;
  render = function () {
    render0();
    if (S.r === 'login') return;
    if (me.role === 'accounts') $a('#app [onclick^="del("]').forEach(b => b.remove()); // Accounts sirf naya likhta hai
    const s = $('srch'); if (s && S.r === 'students' && s.value !== S.q && document.activeElement !== s) s.value = S.q; // talash ka lafz khane mein nazar aaye
    bell(); trim(); reasons(); if (S.r === 'home') arrange(); else arranging = false;
  };
  applyRole();
  const to = location.hash.slice(1); if (PN[to] && can(to)) { history.replaceState(null, '', location.pathname); S.r = to; }
  render();
})();
