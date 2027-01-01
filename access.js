// Server par permissions: kaun kya dekh aur badal sakta hai
const ALL = ['students','teachers','tatt','satt','accounts','salaries','leaves','homework','works','expenses','classes','users','prog','notices','results','khata','hazri','events'];
// Ohday, upar se neeche. rank: bara apne se neeche walon ko sambhalta hai. all: tamam madaris. side: Accounts Portal ke log.
const ROLES = {
  director: { rank: 100, en: 'Admin Director', all: true },
  admin: { rank: 90, en: 'Admin', all: true },
  principal: { rank: 70, en: 'Mohtamim (Nazim-e-Ala)', all: true }, // apne idare ke tamam madaris ka zimmedar; madrasa add ya band sirf Admin
  sarbarah: { rank: 55, en: 'Sarbarah (Head)' }, // jis ne khud email se account aur apna madrasa banaya: apne madrase ka sara kaam akela bhi kar sakta hai
  nazim: { rank: 50, en: 'Nazim / Principal' },
  naib: { rank: 40, en: 'Naib Nazim / Vice Principal' },
  teacher: { rank: 10, en: 'Qari / Ustad' },
  accmanager: { rank: 35, en: 'Accounts Manager', side: 'accounts' },
  accounts: { rank: 20, en: 'Accounts', side: 'accounts' }
};
const MAAL = ['accounts','salaries','expenses','khata'], SCHOOLWIDE = ALL.filter(t => t !== 'users');
const SEE = { read: ALL, write: [] }; // Admin aur Mohtamim har madrase ka data dekhte hain; likhta sirf madrasa khud hai
const RULES = {
  director: SEE, admin: SEE, principal: SEE,
  sarbarah: { read: ALL, write: SCHOOLWIDE },
  nazim: { read: ALL, write: ['tatt','hazri','leaves','notices'] }, // apna poora madrasa dekhta hai; amle ki hazri, chhutti aur elaan us ke. Baqi indraj Naib Nazim ka.
  naib: { read: ALL, write: SCHOOLWIDE }, // madrase ka poora nizam: fees, fund, bacho aur ustad ka record, events
  // hazri: neeche walay sirf apni dekhte aur lagate hain (hazriOk)
  teacher: { read: ['students','classes','satt','prog','results','notices','users','hazri','events'], write: ['satt','prog','results','hazri'] },
  accmanager: { read: ['students','classes','teachers','users','hazri','events', ...MAAL], write: [...MAAL, 'hazri'] },
  accounts: { read: ['students','classes','teachers','users','hazri','events', ...MAAL], write: [...MAAL, 'hazri'], addOnly: true } // sirf naya darj kare; badalna ya mitana Accounts Manager ka kaam
};
// app ke kaun se page khulte hain
// PLAT: tamam madaris ke safhe. MAD: kisi aik madrase ke safhe, sirf dekhne ke liye (Nazim ke liye wohi safhe apne madrase ke). ENTRY: madrase ka rozana ka indraj.
const MAD = ['jaiza','mbache','mhazri','mamla','register','mfees','mfunds','mevents','musers','minvite','mback'];
const PLAT = ['home','madaris','hbache','hqari','hnaib','hnazim','hala','pfees','pfunds','preport','log','staff','mera','backup','more', ...MAD], BOSS = [...PLAT,'addm','addmany','idare','addi','invite','medit'];
const ENTRY = ['home','admission','students','edit','classes','homework','results','cattend','daily','register','shazri','teachers','salary','leave','portal','fees','accounts','expenses','notices','alerts','events','works','reports','mera','backup','more'];
const MONEYP = ['home','portal','accounts','fees','expenses','salary','shazri','events','backup','more','mera'];
const PERM = {
  director: BOSS, admin: BOSS, principal: [...PLAT,'shazri'],
  nazim: ['home','mbache','daily','results','mhazri','alerts','shazri','register','mfees','mfunds','mevents','leave','notices','staff','invite','mera','backup','more'],
  sarbarah: [...ENTRY, 'staff', 'invite'], naib: ENTRY, teacher: ['results','alerts','home','students','cattend','daily','shazri','register','events','backup','mera'], accmanager: MONEYP, accounts: MONEYP
};
const rank = role => ROLES[role]?.rank || 0;
const head = role => rank(role) >= 40; // jo doosron ki hazri dekhta aur lagata hai
// kaun kis ka account bana, badal ya hata sakta hai: jis ke paas Users ka page hai, sirf apne se neeche wale. Nazim: sirf apne madrase ke. Mohtamim (me.only): sirf apne idare ke. u.mid 0 = tamam madaris wala
const manages = (me, u) => !!PERM[me.role]?.includes('staff') && (rank(u.role) < rank(me.role) || me.role === 'director') && (me.all ? !me.only || u.idara === me.only : u.mid === me.mid);
const key = x => x && typeof x === 'object' ? String(x.id) : String(x);
const safeUser = ({ h, ...u }) => u;
const myStudents = (db, me) => new Set((db.students || []).filter(s => me.cls && s.cls === me.cls).map(s => String(s.id)));
const inClass = (t, x, me, ids) => t === 'students' ? ids.has(String(x.id)) : t === 'classes' ? x === me.cls
  : t === 'satt' || t === 'prog' ? x.cls === me.cls && ids.has(String(x.sid)) : t === 'results' ? ids.has(String(x.sid)) : true;
// amle ki hazri: apni khud (aaj ki, ya net na ho to do din purani); doosron ki sirf un se upar wala. Naam, ohda aur waqt server khud likhta hai.
const HAZRI = ['Present','Absent','Late','Leave'], pkDay = (n = 0) => new Date(Date.now() + 18e6 + n * 864e5).toISOString().slice(0, 10);
function hazriRow(me, x, old) {
  const u = me.staff?.(x?.uid), own = !!u && String(u.id) === String(me.id);
  if (!u || !HAZRI.includes(x.status) || typeof x.date !== 'string' || !/^\d{4}-\d\d-\d\d$/.test(x.date) || x.date > pkDay()) return null;
  if (own ? x.date < pkDay(-2) || (old && !old.self) : !head(me.role) || rank(me.role) <= rank(u.role) || x.date < pkDay(-31)) return null;
  if (old && old.status === x.status && !!old.self === own) return old;
  return { id: u.id + '-' + x.date, uid: u.id, name: u.name, role: u.role, date: x.date, status: x.status, by: me.name, self: own, at: new Date().toISOString() };
}

function view(store, me) {
  const rule = RULES[me.role], ids = me.role === 'teacher' && myStudents(store.db, me), db = {};
  for (const t of ALL) {
    let a = rule.read.includes(t) ? store.db[t] || [] : [];
    if (ids) a = a.filter(x => inClass(t, x, me, ids));
    if (ids && t === 'students') a = a.map(({ fee, fees, free, ...s }) => s);
    if (t === 'users') a = a.map(safeUser);
    if (t === 'hazri' && !head(me.role)) a = a.filter(x => String(x.uid) === String(me.id));
    db[t] = a;
  }
  return { db, auth: { n: store.auth?.n || 'Darul Uloom Memon' }, pay: rule.read.includes('accounts') ? store.pay || '' : '' };
}

// khatarnak nishanat hata kar (stored XSS rokne ke liye)
const SAFE = { '<': '‹', '>': '›', '"': '”', "'": '’' };
const clean = v => typeof v === 'string' ? v.replace(/[<>"']/g, c => SAFE[c])
  : Array.isArray(v) ? v.map(clean) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, clean(x)])) : v;
const MONEY = { accounts: ['amount', 1], expenses: ['a', 1], salaries: ['total', 0], khata: ['amount', 1] };
function valid(t, x) {
  if (t === 'classes') return typeof x === 'string' && x.trim() !== '' && x.length <= 100;
  if (!x || typeof x !== 'object' || !/^[\w.-]{1,40}$/.test(String(x.id))) return false;
  if (JSON.stringify(x).length - (typeof x.photo === 'string' ? x.photo.length : 0) > 20000) return false; // aik record mein kitaab na bhar di jaye
  if (t === 'events' && !(typeof x.title === 'string' && x.title.trim() && /^\d{4}-\d\d-\d\d$/.test(x.date))) return false;
  if (!MONEY[t]) return true;
  const [f, min] = MONEY[t], n = Number(x[f]);
  return Number.isFinite(n) && n >= 0 && (!min || n > 0) && n <= 1e8;
}
// tasveer waqai tasveer ho: qisam, shuru ke bytes aur size. Is ke siwa kuch nahin (script ya virus wali file tasveer ban kar na aaye).
const PHOTO = { jpeg: b => b[0] === 255 && b[1] === 216 && b[2] === 255, png: b => b.toString('latin1', 1, 4) === 'PNG', webp: b => b.toString('latin1', 0, 4) === 'RIFF' && b.toString('latin1', 8, 12) === 'WEBP' };
function goodPhoto(p) {
  const m = typeof p === 'string' && p.length <= 600000 && /^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/]+={0,2})$/.exec(p);
  return !!m && PHOTO[m[1]](Buffer.from(m[2].slice(0, 32), 'base64'));
}
const hide = x => { if (!x || typeof x !== 'object') return x; const { photo, h, ...y } = x; return y; };

function apply(store, me, ch) {
  const rule = RULES[me.role], ids = me.role === 'teacher' && myStudents(store.db, me), log = [];
  let denied = 0; const marks = [];
  const note = (action, t, id, before, after) => log.push({ action, t, id: String(id), before: hide(before), after: hide(after), was: before, row: after }); // was/row: khazane ke liye poora record
  for (const [t, c] of Object.entries(ch.db || {})) {
    if (!rule.write.includes(t)) { denied++; continue; }
    const map = new Map((store.db[t] || []).map(x => [key(x), x])), fresh = [];
    if (t === 'hazri') { // apna alag qaida
      for (const k of c.del || []) { const o = map.get(k), u = o && me.staff?.(o.uid); if (!o) continue; if (u && head(me.role) && rank(me.role) > rank(u.role)) { note('delete', t, k, o); map.delete(k); } else if (!(c.put || []).some(x => key(x) === k)) denied++; }
      for (const x of c.put || []) {
        const old = map.get(x?.uid + '-' + x?.date), n = hazriRow(me, x, old); if (!n) { denied++; continue; } if (n === old) continue;
        if (old) map.set(n.id, n); else fresh.push(n); note(old ? 'edit' : 'add', t, n.id, old, n); if (n.role === 'teacher') marks.push(n);
      }
      store.db[t] = [...fresh, ...map.values()]; continue;
    }
    // aik bache ki aik din mein aik hi hazri: do phone se lage to baad wali rahe
    const twin = (t === 'satt' || t === 'prog') && new Map([...map].map(([k, x]) => [x.sid + '|' + x.date, k]));
    const ok = x => x !== undefined && (!ids || inClass(t, x, me, ids));
    for (const k of c.del || []) if (map.has(k)) {
      if (!rule.addOnly && ok(map.get(k))) { note('delete', t, k, map.get(k)); map.delete(k); } else denied++;
    }
    for (let x of c.put || []) {
      x = clean(x);
      if (!valid(t, x)) { denied++; continue; }
      const old = map.get(key(x));
      if (!ok(x) || (old !== undefined && !ok(old))) { denied++; continue; }
      if (x.photo && x.photo !== old?.photo && !goodPhoto(x.photo)) { x = { ...x, photo: old?.photo || '' }; denied++; }
      if (t === 'users') x = { ...safeUser(x), h: old?.h };
      if (JSON.stringify(old) === JSON.stringify(x)) continue; // dobara bheja hua: kuch nahin karna
      if (rule.addOnly && old !== undefined) { denied++; continue; }
      if (twin && old === undefined && /^\d{4}-/.test(x.date)) { const k = twin.get(x.sid + '|' + x.date); if (k !== undefined && map.has(k)) { note('delete', t, k, map.get(k)); map.delete(k); } }
      if (old === undefined) fresh.push(x); else map.set(key(x), x);
      note(old === undefined ? 'add' : 'edit', t, key(x), old, x);
    }
    store.db[t] = [...fresh, ...map.values()];
  }
  // qari ki apni hazri Teachers ke record mein bhi: dono jagah aik hi baat
  for (const n of marks) {
    const r = (store.db.teachers || []).find(x => String(x.name).trim().toLowerCase() === n.name.trim().toLowerCase()); if (!r) continue;
    const l = store.db.tatt || [], old = l.find(x => String(x.tid) === String(r.id) && x.date === n.date), x = { id: old?.id ?? 'h' + n.id, tid: r.id, date: n.date, status: n.status, by: n.by };
    if (old?.status === x.status) continue; store.db.tatt = old ? l.map(y => y === old ? x : y) : [x, ...l]; note(old ? 'edit' : 'add', 'tatt', x.id, old, x);
  }
  if (ch.pay !== undefined && ch.pay !== (store.pay || '')) {
    if (!rule.write.includes('accounts')) denied++; else { note('edit', 'pay', '-', store.pay, clean(ch.pay)); store.pay = clean(ch.pay); }
  }
  if (ch.name && ch.name !== store.auth?.n) {
    if (rank(me.role) < 70 && me.role !== 'sarbarah') denied++; else { note('edit', 'name', '-', store.auth?.n, clean(String(ch.name))); store.auth = { ...store.auth, n: clean(String(ch.name)) }; }
  }
  return { denied, changed: log.length > 0, log };
}
module.exports = { view, apply, clean, goodPhoto, RULES, ALL, ROLES, PERM, rank, manages, head, hazriRow };
