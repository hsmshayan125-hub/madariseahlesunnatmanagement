// naya design: dashboard ke upar 3D madrasa (har hissa aik safha kholta hai) aur hazri ka gol dial.
// Kaam, data aur ijazat wahi purani hain: yeh file sirf shakal banati hai. Rang aur naap naya.css mein hain.
(() => {
  const { L, me, $q, $a, data, rs, day } = window.KIT, here = s => s === 'Present' || s === 'Late', money = ['accounts', 'accmanager'].includes(me.role), sum = (l, f) => l.reduce((n, x) => n + (Number(x[f]) || 0), 0);
  try { localStorage.setItem('naya_login', '1'); } catch {} // is device par login ho chuka: agli dafa seedha login page

  // ---------- number: wahi jo dashboard par neeche likhe hain ----------
  function facts() {
    const t = day(), m = t.slice(0, 7), inM = x => String(x || '').startsWith(m);
    if (me.many) {
      const s = data.madaris?.sum; if (!s) return null; const bal = s.income - s.expense;
      return { many: s, marked: 0, inc: s.income, exp: s.expense, parts: [
        ['gate', L('Children', 'بچے'), L(`${fmt(s.students)} in ${fmt(s.n)} madaris`, `${fmt(s.n)} مدارس میں ${fmt(s.students)}`), 'madaris', fmt(s.students)],
        ['dome', L('Madaris', 'مدارس'), L(`${fmt(s.n)} madaris`, `${fmt(s.n)} مدارس`), 'madaris', fmt(s.n)],
        ['left', L('Qari', 'قاری'), L(`${fmt(s.qari)} in all madaris`, `تمام مدارس میں ${fmt(s.qari)}`), 'madaris', fmt(s.qari)],
        ['right', L('Funds', 'فنڈ'), rs(bal), 'pfunds'],
        ['tower', L('Nazim', 'ناظم'), L(`${fmt(s.nazim)} Nazim, ${fmt(s.naib)} Naib Nazim`, `${fmt(s.nazim)} ناظم، ${fmt(s.naib)} نائب ناظم`), 'madaris', fmt(s.nazim)]] };
    }
    const st = mine() ? DB.students.filter(s => s.cls === me.cls) : DB.students, at = DB.satt.filter(x => x.date === t && (!mine() || x.cls === me.cls)), p = at.filter(x => here(x.status)).length, due = money || can('mfees') || can('fees') ? unpaid() : [];
    const inc = sum(DB.accounts.filter(a => a.kind === 'Income' && inM(a.date)), 'amount'), exp = sum(DB.accounts.filter(a => a.kind === 'Expense' && inM(a.date)), 'amount') + sum(DB.expenses.filter(a => inM(a.d)), 'a'), paisa = money || can('accounts') || can('mfunds');
    const wrote = new Set(DB.prog.filter(x => x.date === t && st.some(s => s.id === x.sid)).map(x => x.sid)).size, next = DB.events.filter(e => e.st !== 'Done' && e.date >= t).length;
    const of = (a, b) => L(`${fmt(a)} of ${fmt(b)}`, `${fmt(b)} میں سے ${fmt(a)}`), att = at.length ? pct(p, at.length) + '%' : L('Not marked', 'نہیں لگی');
    const parts = money ? [
      ['gate', L('Fees due', 'باقی فیس'), L(`${fmt(due.length)} students`, `${fmt(due.length)} طلباء`), 'fees', fmt(due.length)],
      ['dome', L('Income this month', 'اس ماہ آمدن'), rs(inc), 'accounts'],
      ['left', L('Expenses this month', 'اس ماہ خرچ'), rs(exp), 'expenses'],
      ['right', L('Balance', 'بیلنس'), rs(inc - exp), 'portal'],
      ['tower', L('Upcoming events', 'آنے والے پروگرام'), fmt(next), 'events']] : [
      ['gate', L('Attendance today', 'آج کی حاضری'), att, can('cattend') ? 'cattend' : 'mhazri'],
      ['dome', L('Daily report', 'روزانہ رپورٹ'), of(wrote, st.length), 'daily'],
      ['left', L('Students', 'طلباء'), fmt(st.length), can('students') ? 'students' : 'mbache'],
      paisa ? ['right', L('Balance this month', 'اس ماہ کا بیلنس'), rs(inc - exp), can('accounts') ? 'accounts' : 'mfunds'] : ['right', L('Results', 'نتائج'), L('Marks and report card', 'نمبر اور رزلٹ کارڈ'), 'results', ' '],
      ['tower', L('Upcoming events', 'آنے والے پروگرام'), fmt(next), can('events') ? 'events' : 'mevents']];
    return { present: p, marked: money ? 0 : at.length, students: st.length, inc: paisa ? inc : null, exp, wrote, due: due.length, feedue: sum(due, 'fee'), parts };
  }

  // ---------- 3D madrasa: aik hi dafa banta hai, har render par wahi wapas apni jagah lagta hai ----------
  const X = { part: 'all', tour: false }, box = document.createElement('div'); box.className = 'ny-in';
  box.innerHTML = '<div class="ny-c"></div><div class="ny-l"></div><div class="ny-r"></div><div class="ny-log"></div>';
  let F = null, board = null, asked = false;
  const ORDER = ['gate', 'dome', 'left', 'right', 'tower', 'apart'];
  const set = o => { Object.assign(X, o); paint(); };
  const props = () => ({ part: X.part, tour: X.tour, tags: F.parts.filter(p => can(p[3])).map(p => ({ k: p[0], t: p[4] === ' ' ? p[1] : p[1] + ' ' + (p[4] || p[2]) })), pick: k => set({ part: X.part === k ? 'all' : k, tour: false }), next: () => { const i = ORDER.indexOf(X.part); set(i === ORDER.length - 1 ? { part: 'all', tour: false } : { part: ORDER[i + 1] }); } });
  const cells = (on, all, hot) => { const n = 24, a = all ? Math.round(on / all * n) : 0; return `<div class="ny-cl" aria-hidden="true">${Array.from({ length: n }, (_, i) => `<i class="${i < a ? 'on' : all && hot ? 'hot' : ''}"></i>`).join('')}</div>`; };
  const two = (a, b) => { const m = Math.max(1, a, b); return `<div class="ny-bars"><span><i style="width:${a / m * 100}%"></i></span><span class="out"><i style="width:${b / m * 100}%"></i></span></div>`; };
  const card = (k, t, big, sub, more) => `<button type="button" class="ny-card" data-go="${k}"><span class="ny-h">${t}</span><b>${big}</b>${more}<span class="ny-s">${sub}</span></button>`;
  function paint() {
    if (!F) return; const ps = F.parts.filter(p => can(p[3])), now = ps.find(p => p[0] === X.part), idx = ORDER.filter(k => k === 'apart' || ps.some(p => p[0] === k));
    const gate = ps.find(p => p[0] === 'gate'), right = ps.find(p => p[0] === 'right'), dome = ps.find(p => p[0] === 'dome');
    $q('.ny-l', box).innerHTML = F.many ? card('madaris', gate[1], fmt(F.many.students), `${L(`in ${fmt(F.many.n)} madaris`, `${fmt(F.many.n)} مدارس میں`)}<em>${L('Nazim', 'ناظم')} ${fmt(F.many.nazim)}</em><em>${L('Naib Nazim', 'نائب ناظم')} ${fmt(F.many.naib)}</em><em>${L('Qari', 'قاری')} ${fmt(F.many.qari)}</em>`, '') : money ? card(gate[3], L('Fees due', 'باقی فیس'), fmt(F.due), rs(F.feedue), cells(F.students - F.due, F.students, 1)) : card(gate[3], gate[1], F.marked ? pct(F.present, F.marked) + '<small>%</small>' : '—', F.marked ? L(`${fmt(F.present)} of ${fmt(F.marked)} present`, `${fmt(F.marked)} میں سے ${fmt(F.present)} حاضر`) : L('Not marked today', 'آج نہیں لگی'), cells(F.present, F.marked, 1));
    $q('.ny-r', box).innerHTML = F.inc === null ? (dome ? card('daily', dome[1], fmt(F.wrote), L(`of ${fmt(F.students)} written today`, `${fmt(F.students)} میں سے آج لکھی گئی`), cells(F.wrote, F.students)) : '') : right ? card(right[3], L('This month', 'اس ماہ'), rs(F.inc - F.exp), `<em class="in">${L('In', 'آمدن')} ${rs(F.inc)}</em><em class="out">${L('Out', 'خرچ')} ${rs(F.exp)}</em>`, two(F.inc, F.exp)) : '';
    const name = now ? now[1] : X.part === 'apart' ? L('Every part', 'ہر حصہ') : L('The madrasa, part by part', 'مدرسہ، حصہ بہ حصہ'), sub = now ? now[2] : X.part === 'apart' ? L('Each one is a page of the app', 'ہر ایک ایپ کا ایک صفحہ ہے') : L('Press a part, or play the tour', 'کوئی حصہ دبائیں، یا سیر چلائیں');
    $q('.ny-log', box).innerHTML = `<button type="button" class="ny-p" data-tour aria-label="${X.tour ? L('Stop the tour', 'سیر روکیں') : L('Play the tour', 'سیر چلائیں')}"><svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="${X.tour ? 'M6 4h4v16H6zM14 4h4v16h-4z' : 'M7 4l13 8-13 8z'}"/></svg></button><div class="ny-n"><b>${name}</b><span>${sub}</span></div>${now ? `<button type="button" class="ny-o" data-go="${now[3]}">${L('Open', 'کھولیں')}</button>` : ''}<div class="ny-rail">${idx.map(k => { const p = ps.find(x => x[0] === k); return `<button type="button" data-k="${k}" class="${X.part === k ? 'on' : ''}" aria-label="${p ? p[1] : L('Every part', 'ہر حصہ')}"><i></i></button>`; }).join('')}</div>`;
    box.classList.toggle('tour', X.tour); board?.update(props());
  }
  box.onclick = e => { const b = e.target.closest('[data-go],[data-k],[data-tour]'); if (!b || !box.contains(b)) return; const d = b.dataset; if (d.go) return go(d.go); if (d.k) return set({ part: X.part === d.k ? 'all' : d.k, tour: false }); set(X.tour ? { tour: false } : { tour: true, part: 'gate' }); };
  const load = () => { if (asked) return; asked = true; const host = $q('.ny-c', box); import(NDIR + 'part3d.js').then(m => { board = m.part3d(host, props()); }).catch(() => { host.classList.add('plain'); host.style.backgroundImage = `url(${NDIR}madrasa.jpg)`; }); };
  function attach() {
    const s = $q('.ny3'); if (!s) return; F = facts(); if (!F) return s.remove();
    s.append(box); s.setAttribute('aria-label', L('3D madrasa', 'تھری ڈی مدرسہ')); paint();
    if (!asked) (window.requestIdleCallback || (f => setTimeout(f, 250)))(load, { timeout: 1200 }); // pehle number aur button, phir 3D
  }
  const home0 = R.home, slot0 = '<section class="gc ny3"></section>'; // shamil hone ki darkhwast sab se ooper, phir 3D
  R.home = () => { const h = home0(), slot = (window.pxDarHome?.() || '') + slot0; return h.includes('<div id="gh"><div>') ? h.replace(/<div id="gh"><div>[\s\S]*?<\/div>/, x => x + slot) : h.includes('<section class="banner">') ? h.replace(/<section class="banner">[\s\S]*?<\/section>/, x => x + slot) : h; };

  // ---------- hazri: gol dial, class ke button, aur har bache ka card apni haalat ke rang mein ----------
  const STATE = { Present: 'P', Absent: 'A', Late: 'L', Leave: 'V' }, ring = 2 * Math.PI * 96;
  const att0 = R.cattend;
  R.cattend = () => `<div class="ny-att"><div class="ny-dial"></div><div class="ny-list">${att0()}</div></div>`;
  function dial() {
    const w = $q('.ny-att'); if (!w) return; const t = iso(), l = DB.students.filter(s => s.cls === S.cls), n = { Present: 0, Absent: 0, Late: 0, Leave: 0 }; let marked = 0;
    for (const s of l) { const old = DB.satt.find(x => x.sid === s.id && x.date === t)?.status; if (old || S.att[s.id]) marked++; n[S.att[s.id] || old || 'Present']++; }
    $a('.ny-list>.card', w).forEach((c, i) => { if (l[i]) c.dataset.st = STATE[S.att[l[i].id] || DB.satt.find(x => x.sid === l[i].id && x.date === t)?.status || 'Present']; });
    const sel = $q('.ny-list>select', w), cls = sel ? [...sel.options] : []; let from = 0;
    const seg = Object.keys(n).map(k => { const len = l.length ? n[k] / l.length * ring : 0, c = len ? `<circle class="s${STATE[k]}" cx="120" cy="120" r="96" stroke-dasharray="${Math.max(0, len - 5).toFixed(1)} ${ring.toFixed(1)}" stroke-dashoffset="${(-from).toFixed(1)}"/>` : ''; from += len; return c; }).join(''), word = { Present: L('Present', 'حاضر'), Absent: L('Absent', 'غیر حاضر'), Late: L('Late', 'لیٹ'), Leave: L('Leave', 'رخصت') };
    const d = $q('.ny-dial', w); d.innerHTML = `${cls.length ? `<div class="ny-tabs">${cls.map((c, i) => `<button type="button" data-c="${i}" aria-pressed="${c.value === S.cls}">${esc(c.textContent)}</button>`).join('')}</div>` : ''}
<svg viewBox="0 0 240 240" role="img" aria-label="${Object.keys(n).map(k => word[k] + ' ' + n[k]).join(', ')}"><circle cx="120" cy="120" r="96"/>${seg}<text x="120" y="126" text-anchor="middle">${n.Present + n.Late}</text><text class="u" x="120" y="156" text-anchor="middle">${L(`of ${l.length} here`, `کل ${l.length} میں سے`)}</text></svg>
<div class="ny-key">${Object.keys(n).map(k => `<span><i class="s${STATE[k]}"></i>${word[k]} <b>${n[k]}</b></span>`).join('')}</div><p>${marked ? L('Press save when the class is done.', 'پوری کلاس ہو جائے تو محفوظ کریں۔') : L('Everyone starts as present. Change only those who are not.', 'سب پہلے سے حاضر ہیں۔ صرف باقیوں کو بدلیں۔')}</p>`;
    if (sel) { sel.classList.add('ny-x'); $a('[data-c]', d).forEach(b => b.onclick = () => { sel.selectedIndex = +b.dataset.c; sel.dispatchEvent(new Event('change', { bubbles: true })); }); const on = $q('[aria-pressed=true]', d); if (on) on.parentNode.scrollLeft += on.getBoundingClientRect().left - on.parentNode.getBoundingClientRect().left - 20; }
  }
  const st1 = setSt; setSt = function (...a) { st1(...a); dial(); };

  // madrase ke card par roshni mouse ke saath chalti hai
  document.addEventListener('pointermove', e => { const c = e.pointerType === 'mouse' && e.target.closest?.('.px-mc'); if (!c) return; const r = c.getBoundingClientRect(); c.style.setProperty('--mx', e.clientX - r.left + 'px'); c.style.setProperty('--my', e.clientY - r.top + 'px'); }, { passive: true });

  const render0 = render; render = function () { render0(); attach(); dial(); };
})();
