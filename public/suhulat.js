// Suhulat: adhoora form wapas lana, Ctrl+K se kuch bhi kholna, portal ka chhota taaruf, nishanon par lafz, aur hifazat ki jaanch.
// Yeh file sab se aakhir mein chalti hai aur plus.js ke auzaar (KIT) istemal karti hai.
(() => {
  const { L, me, $q, $a, show, close, day, skel } = window.KIT, LS = localStorage, get = k => { try { return JSON.parse(LS.getItem(k)); } catch { return null; } };
  const css = document.createElement('style');
  css.textContent = `
.su-adh{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin:0 0 14px;padding:12px 14px;border-radius:14px;border:1px solid var(--acc);background:var(--soft)}.su-adh span{flex:1 1 200px;line-height:1.5}
.su-tip{position:fixed;z-index:100001;max-width:min(270px,calc(100vw - 16px));padding:7px 11px;border-radius:9px;background:var(--fg);color:var(--pop);font-size:13px;line-height:1.5;pointer-events:none}
.su-k input{width:100%;margin:12px 0 8px!important}.su-k a{display:flex;justify-content:space-between;gap:12px;padding:11px 12px;border-radius:11px;color:inherit;text-decoration:none;cursor:pointer}.su-k a.on,.su-k a:hover{background:var(--soft2)}.su-k small{color:var(--fg2);text-align:end}
.su-t{position:fixed;inset:0;z-index:100000}.su-t i{position:fixed;border-radius:14px;box-shadow:0 0 0 200vmax rgba(3,6,18,.62),0 0 0 2px var(--acc2);transition:all .3s ease;pointer-events:none}
.su-t div.q{position:fixed;width:min(330px,calc(100vw - 20px));padding:16px 18px;border-radius:18px;background:var(--pop);color:var(--fg);box-shadow:var(--shadow)}.su-t h3{margin:4px 0 6px;font-size:18px}.su-t p{margin:0 0 14px;line-height:1.65;color:var(--fg2)}.su-t small{color:var(--fg2)}
.su-of{position:fixed;inset-inline-end:16px;bottom:92px;z-index:9990;display:flex;flex-wrap:wrap;gap:8px;align-items:center;max-width:min(430px,calc(100vw - 32px));padding:14px 16px;border-radius:16px;background:var(--pop);color:var(--fg);border:1px solid var(--line2);box-shadow:var(--shadow)}.su-of span{flex:1 1 190px;line-height:1.55}@media(min-width:1024px){.su-of{bottom:24px;inset-inline-end:84px}}
@media screen{main.pg>.card:nth-child(n+7){content-visibility:auto;contain-intrinsic-size:auto 160px}}
@media(max-height:330px){header.top,nav.bn{position:static!important}}
@media(prefers-reduced-motion:reduce){.su-t i{transition:none}}@media print{.su-of,.su-t,.su-adh,.su-tip{display:none!important}}`;
  document.head.append(css);

  // ---------- adhoora form: likhte likhte is device par mehfooz. Save ya "baghair save jayein" par mit jata hai. ----------
  const NO = new Set(['edit', 'mera', 'staff', 'musers', 'invite', 'minvite']), DAY = new Set(['cattend', 'daily']), KEEP = 3 * 864e5; // logon ke login aur password yahan kabhi nahin
  const key = () => ['adhoora', me.id, S.r, S.sub || '', S.jid || 0].join(':'), ok = () => window.KIT.FORM_OK() && !NO.has(S.r);
  let at = '', since = 0; const visit = () => { const k = key(); if (k !== at) { at = k; since = Date.now(); } return k; };
  const mine = k => { const d = get(k); return d && d.t >= since ? d : null; }, drop = () => { const k = visit(); if (mine(k)) LS.removeItem(k); };
  const write = more => { const k = visit(), d = mine(k) || { f: {} }; try { LS.setItem(k, JSON.stringify({ ...d, ...more, f: { ...d.f, ...more.f }, t: Date.now(), day: day() })); } catch {} $q('.su-adh')?.remove(); };
  document.addEventListener('input', e => { const x = e.target; if (e.isTrusted && x.id?.startsWith('f_') && x.id !== 'f_srch' && !['password', 'file', 'search'].includes(x.type) && x.closest('#app') && ok()) write({ f: { [x.id]: x.value } }); });
  const lagi = () => { if (S.r === 'cattend') write({ att: { ...S.att }, cls: S.cls }); }, st0 = setSt, al0 = allP; setSt = function (...a) { st0(...a); lagi(); }; allP = function () { al0(); lagi(); };
  const clean0 = window.pxClean; window.pxClean = () => { drop(); clean0(); };
  const guard0 = window.guard; window.guard = (t, o) => { if (t === 'satt') drop(); return guard0(t, o); };
  function offer() {
    const k = visit(), d = ok() && get(k), pg = $q('main.pg'); if (!d || !pg || d.t >= since || $q('.su-adh')) return;
    if (Date.now() - d.t > KEEP || (DAY.has(S.r) && d.day !== day())) return LS.removeItem(k);
    const b = document.createElement('div'); b.className = 'su-adh'; b.setAttribute('role', 'status');
    b.innerHTML = `<span>${L('You left this form unfinished.', 'یہ فارم ادھورا رہ گیا تھا۔')}</span><button type="button" class="px-b pri">${L('Bring it back', 'واپس لائیں')}</button><button type="button" class="px-b">${L('Discard', 'ہٹا دیں')}</button>`;
    const [yes, no] = $a('button', b), hd = $q('.px-hd', pg); hd ? hd.after(b) : pg.prepend(b);
    no.onclick = () => { LS.removeItem(k); b.remove(); };
    yes.onclick = () => {
      if (d.att) { S.cls = d.cls; S.att = { ...d.att }; window.KIT.attOn(); render(); }
      for (let i = 0; i < 2; i++) for (const id in d.f) { const x = document.getElementById(id); if (!x || x.value === d.f[id]) continue; x.value = d.f[id]; for (const n of ['input', 'change']) x.dispatchEvent(new Event(n, { bubbles: true })); if (id in V) V[id] = d.f[id]; }
      d.t = Date.now(); LS.setItem(k, JSON.stringify(d)); $q('.su-adh')?.remove(); A(L('Your work is back. Check it, then save.', 'آپ کا کام واپس آ گیا۔ دیکھ کر محفوظ کریں۔'));
    };
  }

  // ---------- Ctrl+K: safha, talib-e-ilm ya madrasa foran ----------
  function kholo() {
    const box = show(L('Open anything', 'کچھ بھی کھولیں'), `<div class="su-k"><input type="search" autocomplete="off" placeholder="${me.many ? L('Page or madrasa...', 'صفحہ یا مدرسہ...') : L('Page or student...', 'صفحہ یا طالب علم...')}"><div></div></div>`), i = $q('input', box), out = $q('.su-k div', box); let l = [], n = 0, wait = 0, far = [];
    const pages = NAV.flatMap(g => g[1].map(x => ({ t: window.KIT.pageName(x[0]) || x[1], s: tr(g[0]), en: x[1] + ' ' + x[0], go: () => go(x[0]) })));
    const kids = q => me.many ? far : (DB.students || []).filter(x => [x.name, x.father, x.roll].join(' ').toLowerCase().includes(q)).slice(0, 8).map(x => ({ t: x.name, s: [x.cls, x.roll].filter(Boolean).join(' • '), go: () => can('mbache') ? go('mbache', { q: x.name }) : can('students') && (go('students'), S.q = x.name, S.fc = 'All', render()) }));
    const draw = () => { out.innerHTML = l.map((x, k) => `<a data-k="${k}" class="${k === n ? 'on' : ''}"><b>${esc(x.t)}</b><small>${esc(x.s || '')}</small></a>`).join('') || `<p>${L('Nothing found', 'کچھ نہیں ملا')}</p>`; $q('.on', out)?.scrollIntoView({ block: 'nearest' }); };
    const find = () => { const q = i.value.trim().toLowerCase(); n = 0; l = [...pages.filter(x => !q || (x.t + ' ' + x.en).toLowerCase().includes(q)).slice(0, q ? 6 : 40), ...(q ? kids(q) : [])]; draw(); };
    const run = x => { if (!x) return; close(); x.go(); };
    i.oninput = () => { find(); if (!me.many) return; clearTimeout(wait); const q = i.value.trim(); if (q.length < 2) { far = []; return; } wait = setTimeout(async () => { const r = await SRV.api('/api/madaris?q=' + encodeURIComponent(q), 'GET').then(r => r.json()).catch(() => null); if (i.value.trim() !== q || !r?.list) return; far = r.list.slice(0, 8).map(m => ({ t: m.name, s: [m.area, m.city].filter(Boolean).join(', '), go: () => go('jaiza', { id: m.id }) })); find(); }, 250); };
    i.onkeydown = e => { if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); n = (n + (e.key === 'ArrowDown' ? 1 : -1) + l.length) % (l.length || 1); draw(); } else if (e.key === 'Enter') { e.preventDefault(); run(l[n]); } };
    out.onclick = e => { const a = e.target.closest('[data-k]'); if (a) run(l[a.dataset.k]); }; find(); i.focus();
  }
  window.pxKholo = kholo;
  document.addEventListener('keydown', e => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); if (!$q('.su-t')) kholo(); } });

  // ---------- nishan par jayein to lafz ----------
  let tip = null, tt = 0, on = null; const hide = () => { clearTimeout(tt); tip?.remove(); tip = on = null; }, of = e => e.target.closest?.('[title]:not(iframe),[data-tip]');
  const say = (x, ms) => { if (on === x) return; hide(); on = x; if (x.title) { x.dataset.tip = x.title; if (!x.getAttribute('aria-label') && !/[A-Za-z؀-ۿ]/.test(x.textContent)) x.setAttribute('aria-label', x.title); x.removeAttribute('title'); }
    if (x.textContent.trim() === x.dataset.tip && x.offsetWidth > 60) return; // jahan lafz pehle se likha hai wahan dobara nahin
    tt = setTimeout(() => { if (!x.isConnected) return; tip = document.createElement('div'); tip.className = 'su-tip'; tip.dir = 'auto'; tip.textContent = x.dataset.tip; document.body.append(tip); const r = x.getBoundingClientRect(), w = tip.offsetWidth, h = tip.offsetHeight; tip.style.left = Math.max(8, Math.min(r.left + r.width / 2 - w / 2, innerWidth - w - 8)) + 'px'; tip.style.top = (r.bottom + h + 12 > innerHeight ? r.top - h - 8 : r.bottom + 8) + 'px'; }, ms); };
  document.addEventListener('pointerover', e => { if (e.pointerType !== 'mouse') return; const x = of(e); x ? say(x, 400) : hide(); }); document.addEventListener('focusin', e => { const x = of(e); if (x?.matches(':focus-visible')) say(x, 0); });
  for (const n of ['focusout', 'pointerdown']) document.addEventListener(n, hide, true); addEventListener('scroll', hide, { passive: true, capture: true });

  // ---------- taaruf: chand qadam, jab chahen chhor dein ----------
  const seen = s => { for (const x of $a(s)) { const r = x.getBoundingClientRect(); if (r.width && r.right > 0 && r.left < innerWidth && r.bottom > 0 && r.top < innerHeight) return x; } return null; };
  const QADAM = () => [
    ['aside', 'nav.bn', L('Your pages', 'آپ کے صفحے'), L('Only the pages for your work are here. On a phone the rest are under More.', 'یہاں صرف آپ کے کام کے صفحے ہیں۔ موبائل پر باقی "مزید" میں ہیں۔')],
    ['.top .sr:not([hidden])', '', L('Search', 'تلاش'), L('Type a name and press Enter. On a computer, Ctrl and K opens anything.', 'نام لکھ کر Enter دبائیں۔ کمپیوٹر پر Ctrl اور K سے کچھ بھی کھل جاتا ہے۔')],
    ['.bell', '', L('What is left today', 'آج کیا باقی ہے'), L('Attendance not marked, fees due and leave requests show here.', 'جو حاضری نہیں لگی، باقی فیس اور چھٹی کی درخواستیں یہاں نظر آتی ہیں۔')],
    ['#gb', '', L('Your colour', 'آپ کا رنگ'), L('Choose the colour you like. Only your device changes.', 'اپنی پسند کا رنگ چنیں۔ صرف آپ کی ڈیوائس پر بدلے گا۔')],
    ['#mg-btn', '', 'Gtech AI', L('Ask by typing or speaking. Nothing is saved until you say yes.', 'لکھ کر یا بول کر پوچھیں۔ آپ کے "ہاں" کہے بغیر کچھ محفوظ نہیں ہوتا۔')]];
  window.pxSair = async () => {
    close?.(); if (S.r !== 'home') { go('home'); await new Promise(f => setTimeout(f, 250)); if (S.r !== 'home') return; } LS.setItem('su_sair', '1'); $q('.su-of')?.remove(); if ($q('.su-t')) return; scrollTo(0, 0);
    const l = QADAM().filter(s => seen(s[0]) || (s[1] && seen(s[1]))), el = document.createElement('div'); let i = 0; if (!l.length) return; el.className = 'su-t'; el.dir = lang === 'ur' ? 'rtl' : 'ltr'; el.innerHTML = '<i></i><div class="q" role="dialog" aria-modal="true"></div>'; document.body.append(el); hide();
    const end = () => { el.remove(); removeEventListener('resize', draw); document.removeEventListener('keydown', keys, true); }, to = n => { i = n; i >= l.length ? end() : draw(); };
    const keys = e => { if (e.key === 'Escape') { e.stopPropagation(); end(); } else if (e.key === 'Tab') { const b = $a('button', el), k = b.indexOf(document.activeElement); e.preventDefault(); b[(k + (e.shiftKey ? -1 : 1) + b.length) % b.length].focus(); } };
    function draw() {
      const s = l[i], x = seen(s[0]) || (s[1] && seen(s[1])); if (!x) return to(i + 1); const r = x.getBoundingClientRect(), q = $q('.q', el), a = Math.max(4, r.left - 5), t = Math.max(4, r.top - 5), z = Math.min(innerWidth - 4, r.right + 5), b = Math.min(innerHeight - 4, r.bottom + 5);
      $q('i', el).style.cssText = `left:${a}px;top:${t}px;width:${z - a}px;height:${b - t}px`;
      q.setAttribute('aria-label', s[2]); q.innerHTML = `<small dir="ltr" style="display:block;text-align:${el.dir === 'rtl' ? 'right' : 'left'}">${i + 1} / ${l.length}</small><h3>${s[2]}</h3><p>${s[3]}</p><div class="px-row"><button type="button" class="px-b pri" data-n>${i === l.length - 1 ? L('Finish', 'ختم') : L('Next', 'آگے')}</button><button type="button" class="px-b" data-x>${L('Skip', 'چھوڑ دیں')}</button></div>`;
      const w = q.offsetWidth, h = q.offsetHeight, tall = b - t > innerHeight / 2, right = z + w + 16 < innerWidth;
      q.style.left = (tall ? right ? z + 14 : Math.max(10, a - w - 14) : Math.max(10, Math.min(a, innerWidth - w - 10))) + 'px'; q.style.top = Math.max(10, tall ? Math.min(t + 40, innerHeight - h - 10) : b + h + 14 < innerHeight ? b + 12 : t - h - 12) + 'px';
      $q('[data-n]', q).onclick = () => to(i + 1); $q('[data-x]', q).onclick = end; $q('[data-n]', q).focus({ preventScroll: true });
    }
    addEventListener('resize', draw); document.addEventListener('keydown', keys, true); draw();
  };
  // pehli dafa kone mein sirf poochhta hai, kaam ko nahin dhakta
  setTimeout(function pucho() { if ($q('#iv,#mp')) return setTimeout(pucho, 1500); if (LS.getItem('su_sair') || S.r !== 'home' || $q('dialog[open]')) return; const b = document.createElement('div'); b.className = 'su-of'; b.dir = lang === 'ur' ? 'rtl' : 'ltr'; b.innerHTML = `<span>${L('New here? See the portal in one minute.', 'پہلی دفعہ آئے ہیں؟ ایک منٹ میں پورٹل دیکھ لیں۔')}</span><button type="button" class="px-b pri">${L('Show me', 'دکھائیں')}</button><button type="button" class="px-b">${L('Not now', 'ابھی نہیں')}</button>`; document.body.append(b); const [y, n] = $a('button', b); y.onclick = () => pxSair(); n.onclick = () => { LS.setItem('su_sair', '1'); b.remove(); }; }, 4000);

  // ---------- hifazat ki jaanch: wohi darwaze jo koi ajnabi aazmaye ga. Sirf Admin ke liye. ----------
  if (me.role === 'director' || me.role === 'admin') window.pxJaanch = async () => {
    show(L('Security check', 'حفاظت کی جانچ'), `<p>${L('Trying the doors...', 'دروازے آزمائے جا رہے ہیں...')}</p>`);
    const raw = (u, o) => fetch(u, { credentials: 'omit', cache: 'no-store', redirect: 'manual', signal: AbortSignal.timeout(20000), ...o }), all = l => Promise.all(l.map(u => raw(u).then(r => r.status))), shut = s => [401, 403, 404].includes(s);
    const FILES = ['/.env', '/.git/config', '/server.js', '/package.json', '/data/madarsa.db', '/madarsa.db'], API = ['/api/data', '/api/madaris', '/api/users', '/api/log?p=0', '/backup.json', '/audit'];
    try {
      const [a, b, root, w, log] = await Promise.all([all(FILES), all(API), raw('/'), raw('/api/data', { method: 'POST', credentials: 'same-origin', body: '{}' }).then(r => r.status), SRV.api('/api/log?p=0', 'GET').then(r => r.json())]), c = root.headers.get('content-security-policy') || '';
      const R = [[a.every(shut), L('Private files are closed', 'نجی فائلیں بند ہیں'), L(`${FILES.length} addresses tried, such as /.env and the database`, `${FILES.length} پتے آزمائے، جیسے ‎/.env اور ڈیٹا بیس`)], [b.every(shut), L('No data without login', 'لاگ ان کے بغیر کوئی ڈیٹا نہیں'), L(`${API.length} data addresses tried as a stranger`, `اجنبی بن کر ڈیٹا کے ${API.length} پتے آزمائے`)], [w >= 400, L('Changes only from this portal', 'تبدیلی صرف اسی پورٹل سے'), L('A save without the portal mark was refused', 'پورٹل کے نشان کے بغیر محفوظ کرنا رد ہوا')],
        [/default-src 'none'/.test(c) && /frame-ancestors 'none'/.test(c) && root.headers.get('x-content-type-options') === 'nosniff', L('No code or frame from other websites', 'دوسری ویب سائٹ کا کوڈ یا فریم نہیں'), L('Protection headers are on', 'حفاظتی ہیڈر آن ہیں')], log.chain && [log.chain.ok, L('The record of who did what is unbroken', 'کس نے کیا کیا، یہ ریکارڈ مکمل ہے'), fmt(log.chain.n) + ' ' + L('entries checked', 'اندراج جانچے گئے')], location.protocol === 'https:' && [!!root.headers.get('strict-transport-security'), L('Encrypted connection only', 'صرف محفوظ کنکشن'), 'HTTPS'], [me.two === true, L('Your 2-step login', 'آپ کا دو قدمی لاگ ان'), me.two ? L('On', 'آن') : L('Off. Turn it on in My Account.', 'بند ہے۔ میرا اکاؤنٹ میں آن کریں۔')]].filter(Boolean), n = R.filter(r => !r[0]).length;
      show(L('Security check', 'حفاظت کی جانچ'), `<p><b>${n ? L(`${n} of ${R.length} need attention`, `${R.length} میں سے ${n} پر توجہ چاہیے`) : L(`All ${R.length} passed`, `تمام ${R.length} ٹھیک ہیں`)}</b></p>` + R.map(r => `<div class="px-p"><div><b>${r[1]}</b><small>${r[2]}</small></div><span class="px-tag${r[0] ? '' : ' off'}">${r[0] ? L('OK', 'ٹھیک') : L('Look', 'دیکھیں')}</span></div>`).join('') + `<p><small>${L('These are basic checks, not a full audit by an outside company.', 'یہ بنیادی جانچ ہے، کسی باہر کی کمپنی کا مکمل آڈٹ نہیں۔')}</small></p>`);
    } catch { show(L('Security check', 'حفاظت کی جانچ'), `<p>${L('No internet. Try again.', 'انٹرنیٹ نہیں ہے۔ دوبارہ کوشش کریں۔')}</p>`); }
  };

  // ---------- side bar: patli patti aur upar / neeche ke teer, sirf jab us taraf aur safhe hon ----------
  const Z = 'html' + [1, 2, 3, 4, 5, 6, 7].map(n => `:not(#${'_'.repeat(n)})`).join('') + ' body', sc = document.createElement('style');
  sc.textContent = `${Z}:not(.mini):not(.dock) aside.su-s{scrollbar-width:thin!important;scrollbar-color:var(--mut) transparent!important}
${Z} aside.su-s>.su-sd{position:sticky!important;z-index:5;height:0;margin:0;padding:0;opacity:0;visibility:hidden;transition:opacity .2s}${Z} aside.su-s>.su-sd.on{opacity:1;visibility:visible}
.su-sd.up{top:0}.su-sd.dn{bottom:0}${Z}.dock aside>.su-sd{display:none}${Z}.mini:not(.dock) aside .ni>span{display:none!important}${Z}.mini:not(.dock) aside>.su-sd button{inset-inline-end:11px}
.su-sd button{position:absolute;inset-inline-end:0;width:38px;height:38px;display:grid;place-items:center;border-radius:12px;border:1px solid var(--line2);background:var(--pop);color:var(--fg);box-shadow:0 8px 22px -8px #000a;cursor:pointer;touch-action:manipulation}.su-sd.up button{top:8px}.su-sd.dn button{bottom:10px}.su-sd button:hover{background:linear-gradient(180deg,var(--acc2),var(--acc));color:var(--on)}
@media(prefers-reduced-motion:reduce){${Z} aside.su-s>.su-sd{transition:none}}`;
  document.head.append(sc); let safha = '';
  function patti() {
    const a = $q('aside'); if (!a || a.classList.contains('su-s')) return; a.classList.add('su-s');
    const mk = (c, d, t) => { const w = document.createElement('div'); w.className = 'su-sd ' + c; w.innerHTML = `<button type="button" tabindex="-1" aria-hidden="true" data-tip="${t}"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="${c === 'up' ? 'M6 15l6-6 6 6' : 'M6 9l6 6 6-6'}"/></svg></button>`; w.firstChild.onclick = () => a.scrollBy({ top: d * a.clientHeight * .65, behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' }); return w; };
    const up = mk('up', -1, L('Up', 'اوپر')), dn = mk('dn', 1, L('More pages', 'اور صفحے')); a.prepend(up); a.append(dn);
    const look = () => { up.classList.toggle('on', a.scrollTop > 8); dn.classList.toggle('on', a.scrollHeight - a.clientHeight - a.scrollTop > 8); }; a.addEventListener('scroll', look, { passive: true }); new ResizeObserver(look).observe(a);
    requestAnimationFrame(() => { // khula hua safha nazar se bahar ho to samne lao
      if (!a.isConnected) return; const o = $q('.ni.on', a); if (o && safha !== S.r) { safha = S.r; const r = o.getBoundingClientRect(), b = a.getBoundingClientRect(); if (r.top < b.top + 50 || r.bottom > b.bottom - 50) { a.scrollTop += r.top - b.top - a.clientHeight / 2; a.dispatchEvent(new Event('scroll')); } } look(); });
  }

  const more0 = R.more; R.more = () => `<button type="button" class="px-b" style="width:100%;margin:4px 0" onclick="pxKholo()">${L('Search every page', 'ہر صفحے میں تلاش')}</button>` + more0();
  const render0 = render; render = function () { render0(); if (S.r !== 'login') { offer(); patti(); } };
  // ---------- khud banaye hue account: Nazim, Mohtamim ya Admin ki manzoori ----------
  if (can('staff')) {
    const { data, fetchIt, post, roleName, sendLink } = window.KIT, K0 = 'darkhwast', lao = () => fetchIt(K0, '/api/darkhwast'), list = () => data[K0]?.list || []; 
    window.pxDk = () => list().length;
    window.pxDarkhwast = () => {
      const box = show(L('New accounts', 'نئے اکاؤنٹ'), list().map(d => `<div class="px-m" data-d="${d.n}" style="padding:14px 0;border-top:1px solid var(--line)"><div><b>${esc(d.name)}</b><br><small><bdi>${esc(d.login)}</bdi><br>${esc(d.mname)}</small></div><label>${L('Designation', 'عہدہ')}<select data-r>${d.roles.map(r => `<option value="${r}"${r === d.role ? ' selected' : ''}>${esc(roleName(r))}</option>`).join('')}</select></label><label data-cl>${L('Class', 'کلاس')}<select data-c><option value="">${L('Later', 'بعد میں')}</option>${d.classes.map(c => `<option>${esc(c)}</option>`).join('')}</select></label><div class="px-row"><button type="button" class="px-b pri" data-y>${L('Approve', 'منظور')}</button><button type="button" class="px-b bad" data-n>${L('Reject', 'نامنظور')}</button></div></div>`).join('') || `<p>${L('No one is waiting.', 'کوئی انتظار میں نہیں۔')}</p>`);
      $a('[data-d]', box).forEach(x => { const n = +x.dataset.d, r = $q('[data-r]', x), cl = $q('[data-cl]', x), f = () => { cl.hidden = r.value !== 'teacher'; cl.style.display = cl.hidden ? 'none' : ''; }; r.onchange = f; f();
        const bhejo = async b => { $a('button', x).forEach(e => { e.disabled = true; }); const j = await post('/api/darkhwast', { n, ...b }); for (const k in data) if (k.startsWith('users')) delete data[k]; await lao(); if (j?.key) return sendLink(j.mname, j); list().length ? pxDarkhwast() : close(); if (j) A(b.act === 'haan' ? L('Approved. They can use the app now ✔', 'منظور ہو گیا۔ اب وہ ایپ چلا سکتے ہیں ✔') : L('Rejected', 'نامنظور کر دیا')); };
        $q('[data-y]', x).onclick = () => bhejo({ act: 'haan', role: r.value, cls: r.value === 'teacher' ? $q('[data-c]', x).value : '' }); $q('[data-n]', x).onclick = () => bhejo({ act: 'nahin' }); });
    };
    const r1 = render; render = function () { r1(); const pg = $q('main.pg'), n = list().length; if (!pg || !n || !['home', 'staff', 'musers'].includes(S.r)) return;
      const c = document.createElement('div'); c.className = 'card px-mad'; c.style.marginBottom = '14px'; c.innerHTML = `<div><b>${n === 1 ? L('1 new account is waiting', '1 نیا اکاؤنٹ انتظار میں ہے') : L(`${n} new accounts are waiting`, `${n} نئے اکاؤنٹ انتظار میں ہیں`)}</b><small>${esc(list().slice(0, 3).map(d => d.name).join(', '))}</small></div><span class="px-row"><button type="button" class="px-b pri">${L('See', 'دیکھیں')}</button></span>`; $q('button', c).onclick = pxDarkhwast; pg.prepend(c); };
    lao(); setInterval(() => { if (!document.hidden && !$q('dialog[open]')) SRV.api('/api/darkhwast', 'GET').then(r => r.ok ? r.json() : null).then(j => { if (!j) return; const k = j.list.map(d => d.n).join(); if (k === list().map(d => d.n).join()) return; data[K0] = j; if (!$q('#app :is(input,textarea,select):focus')) render(); }).catch(() => {}); }, 45000);
  }
  render();
})();
