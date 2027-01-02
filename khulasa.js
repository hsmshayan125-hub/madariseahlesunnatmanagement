// Aik madrase ka khulasa: ginti, hazri, fees aur fund. Server aur namoona (preview) dono yahi chalate hain.
const low = s => String(s ?? '').trim().toLowerCase(), num = x => Number(x) || 0, sum = (l, f) => l.reduce((n, x) => n + num(x[f]), 0);
const here = s => s === 'Present' || s === 'Late'; // der se aane wala bhi hazir hai
// roz badalne wali aur mahine wali ginti: din ya mahina badal jaye to purani ginti nahin dikhani
const DAY = ['marked', 'present', 'qarip', 'nazimp', 'naibp', 'muhtamimp'], MONTH = ['income', 'expense', 'paid'];
const COLS = ['students', 'classes', 'qari', 'nazim', 'naib', 'muhtamim', 'payers', 'feetotal', 'paidsum', ...DAY, ...MONTH];

// amla: login wale log (staff) aur Teachers list ke woh qari jin ka abhi login nahin bana. Naam milta ho to aik hi banda.
function people(d, staff, day) {
  const on = t => (d[t] || []).filter(x => x.date === day), hz = new Map(on('hazri').map(x => [String(x.uid), x])), ta = new Map(on('tatt').map(x => [String(x.tid), x])), used = new Set();
  const list = staff.map(u => {
    const r = u.role === 'teacher' ? record(d, u, used) : null; if (r) used.add(r.id);
    const h = hz.get(String(u.id)) || (r && ta.get(String(r.id)));
    return { uid: u.id, tid: r?.id, name: u.name, role: u.role, cls: u.cls || r?.c || '', status: h?.status || '', at: h?.at || '', by: h?.by || '', self: !!h?.self };
  });
  for (const t of d.teachers || []) if (!used.has(t.id)) { const h = ta.get(String(t.id)); list.push({ tid: t.id, name: t.name, role: 'teacher', cls: t.c || '', status: h?.status || '', at: '', by: h?.by || '', self: false }); }
  return list;
}
const record = (d, u, used) => (d.teachers || []).find(t => !used?.has(t.id) && low(t.name) === low(u.name));

const feeMon = a => a.mon || /(20\d\d-\d\d)$/.exec(String(a.desc || '').trim())?.[1] || String(a.date || '').slice(0, 7); // fees KIS mahine ki hai, na ke kab di
// har bache ki is mahine ki fees: di, baqi ya muft
function fees(d, month) {
  const paid = new Set((d.accounts || []).filter(a => a.kind === 'Income' && a.type === 'Fees' && a.sid != null && feeMon(a) === month).map(a => String(a.sid)));
  return (d.students || []).map(s => ({ id: s.id, name: s.name, father: s.father || '', roll: s.roll || '', cls: s.cls || '', fee: s.free ? 0 : num(s.fee), free: !!s.free || !(num(s.fee) > 0), paid: paid.has(String(s.id)) }));
}
const money = (d, month) => {
  const inM = x => String(x || '').startsWith(month), acc = (d.accounts || []).filter(a => inM(a.date)), exp = (d.expenses || []).filter(e => inM(e.d));
  const by = (l, k, v) => Object.entries(l.reduce((o, x) => { const n = x[k] || '-'; o[n] = (o[n] || 0) + num(x[v]); return o; }, {})).sort((a, b) => b[1] - a[1]);
  const inc = acc.filter(a => a.kind === 'Income'), out = acc.filter(a => a.kind === 'Expense');
  const list = [...acc.map(a => ({ d: a.date, k: a.kind, t: a.type || '', x: String(a.desc || '').slice(0, 80), a: num(a.amount), r: a.rec || '' })), ...exp.map(e => ({ d: e.d, k: 'Expense', t: e.c || '', x: '', a: num(e.a), r: '' }))].sort((a, b) => a.d < b.d ? 1 : a.d > b.d ? -1 : 0).slice(0, 300);
  return { list, income: by(inc, 'type', 'amount'), expense: [...by(out, 'type', 'amount'), ...by(exp, 'c', 'a')], in: sum(inc, 'amount'), out: sum(out, 'amount') + sum(exp, 'a') };
};

function ginti(d, staff, day) {
  const month = day.slice(0, 7), now = (d.satt || []).filter(x => x.date === day), p = people(d, staff, day), f = fees(d, month).filter(x => !x.free), m = money(d, month), is = (x, r) => x.role === r || (r === 'nazim' && x.role === 'sarbarah'), n = r => p.filter(x => is(x, r)).length, np = r => p.filter(x => is(x, r) && here(x.status)).length, paid = f.filter(x => x.paid);
  return { students: (d.students || []).length, classes: (d.classes || []).length, qari: n('teacher'), nazim: n('nazim'), naib: n('naib'), muhtamim: n('principal'), payers: f.length, feetotal: sum(f, 'fee'), paidsum: sum(paid, 'fee'),
    marked: now.length, present: now.filter(x => here(x.status)).length, qarip: np('teacher'), nazimp: np('nazim'), naibp: np('naib'), muhtamimp: np('principal'), income: m.in, expense: m.out, paid: paid.length };
}
// poori tafseel: aik din ki hazri (class waar aur amla), is mahine ki fees aur fund
function jaiza(d, staff, day) {
  const month = day.slice(0, 7), now = (d.satt || []).filter(x => x.date === day), pr = (d.prog || []).filter(x => x.date === day), who = people(d, staff, day), S = new Map((d.students || []).map(s => [String(s.id), s])), ev = d.events || [], cost = e => sum((d.expenses || []).filter(x => x.ev === e.id), 'a');
  return { day, sum: ginti(d, staff, day), staff: who, fees: fees(d, month), money: money(d, month),
    classes: (d.classes || []).map(c => { const l = now.filter(x => x.cls === c), n = s => l.filter(x => x.status === s).length; return { name: c, students: (d.students || []).filter(s => s.cls === c).length, marked: l.length, present: n('Present') + n('Late'), absent: n('Absent'), leave: n('Leave'), sabaq: pr.filter(x => x.cls === c).length, ustad: who.filter(x => x.role === 'teacher' && x.cls === c).map(x => x.name).join(', '), by: l.find(x => x.by)?.by || '' }; }),
    ghair: now.filter(x => x.status !== 'Present' && S.has(String(x.sid))).map(x => { const s = S.get(String(x.sid)); return { name: s.name, father: s.father || '', cls: x.cls, status: x.status }; }),
    events: ev.filter(e => e.date >= day && e.st !== 'Done').sort((a, b) => a.date < b.date ? -1 : 1).slice(0, 60).map(e => ({ ...e, cost: cost(e) })), past: ev.filter(e => e.date < day || e.st === 'Done').sort((a, b) => a.date < b.date ? 1 : -1).slice(0, 60).map(e => ({ ...e, cost: cost(e) })), leaves: (d.leaves || []).filter(x => x.st === 'Pending').length };
}
// bachon ki fehrist: sirf dekhne ke liye
const bache = d => (d.students || []).map(s => ({ id: s.id, name: s.name, father: s.father || '', roll: s.roll || '', cls: s.cls || '', age: s.age || '', phone: s.phone || '', fee: s.free ? 0 : num(s.fee), free: !!s.free, date: s.date || '', photo: typeof s.photo === 'string' && s.photo.startsWith('/p/') ? s.photo : '' }));
// mahine ka register: har bache aur har amle ke hazir, ghair hazir, chhutti
function register(d, staff, month, cls) {
  const tally = (l, k) => { const m = new Map(); for (const x of l) if (String(x.date || '').startsWith(month)) { const id = String(x[k]); let r = m.get(id); if (!r) m.set(id, r = { p: 0, a: 0, t: 0, l: 0 }); r[{ Present: 'p', Absent: 'a', Late: 't', Leave: 'l' }[x.status] || 'a']++; } return m; };
  const none = { p: 0, a: 0, t: 0, l: 0 }, s = tally(d.satt || [], 'sid'), h = tally(d.hazri || [], 'uid'), t = tally(d.tatt || [], 'tid');
  return { month, days: new Set((d.satt || []).filter(x => String(x.date || '').startsWith(month) && (!cls || x.cls === cls)).map(x => x.date)).size, students: (d.students || []).filter(x => !cls || x.cls === cls).map(x => ({ id: x.id, name: x.name, roll: x.roll || '', cls: x.cls, ...(s.get(String(x.id)) || none) })),
    staff: people(d, staff, '').map(x => ({ name: x.name, role: x.role, cls: x.cls, ...(x.uid && h.get(String(x.uid)) || t.get(String(x.tid)) || none) })) };
}
module.exports = { feeMon, COLS, DAY, MONTH, people, record, fees, ginti, jaiza, register, bache, here };
