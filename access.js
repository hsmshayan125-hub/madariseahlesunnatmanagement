// Server par permissions: kaun kya dekh aur badal sakta hai
const ALL = ['students','teachers','tatt','satt','accounts','salaries','leaves','homework','works','expenses','classes','users','prog','notices','results','khata'];
// Ohday, upar se neeche. rank: bara apne se neeche walon ko sambhalta hai. all: tamam madaris. side: Accounts Portal ke log.
const ROLES = {
  director: { rank: 100, en: 'Admin Director', all: true },
  admin: { rank: 90, en: 'Admin', all: true },
  principal: { rank: 70, en: 'Mohtamim' },
  nazim: { rank: 50, en: 'Nazim / Principal' },
  naib: { rank: 40, en: 'Naib Nazim / Vice Principal' },
  teacher: { rank: 10, en: 'Qari / Ustad' },
  accmanager: { rank: 35, en: 'Accounts Manager', side: 'accounts' },
  accounts: { rank: 20, en: 'Accounts', side: 'accounts' }
};
const TALEEM = ['students','classes','teachers','tatt','satt','leaves','homework','works','prog','notices','results'], MAAL = ['accounts','salaries','expenses','khata'];
const FULL = { read: ALL, write: ALL };
const RULES = {
  director: FULL, admin: FULL, principal: FULL,
  nazim: { read: ALL, write: ALL.filter(t => t !== 'users') }, // apna poora madrasa
  naib: { read: [...TALEEM, 'users'], write: TALEEM }, // taleem ka sara kaam, paison ka hisaab nahin
  teacher: { read: ['students','classes','satt','prog','results','notices','users'], write: ['satt','prog','results'] },
  accmanager: { read: ['students','classes','teachers','users', ...MAAL], write: MAAL },
  accounts: { read: ['students','classes','teachers','users', ...MAAL], write: MAAL, addOnly: true } // sirf naya darj kare; badalna ya mitana Accounts Manager ka kaam
};
// app ke kaun se page khulte hain
const SCHOOL = ['notices','results','alerts','edit','home','admission','students','teachers','classes','cattend','homework','leave','works','backup','more'];
const ALLP = [...SCHOOL, 'reports','fees','accounts','salary','expenses','portal'], MONEYP = ['home','portal','accounts','fees','expenses','salary','backup','more'];
const PERM = {
  director: ['madaris','staff', ...ALLP], admin: ['madaris','staff', ...ALLP], principal: ['madaris','staff', ...ALLP],
  nazim: ALLP, naib: SCHOOL, teacher: ['results','alerts','home','students','cattend','backup'], accmanager: MONEYP, accounts: MONEYP
};
const rank = role => ROLES[role]?.rank || 0;
// kaun kis ka account bana, badal ya hata sakta hai. u.mid 0 = tamam madaris wala
const manages = (me, u) => rank(me.role) >= 70 && (rank(u.role) < rank(me.role) || me.role === 'director') && (me.all || u.mid === me.mid);
const key = x => x && typeof x === 'object' ? String(x.id) : String(x);
const safeUser = ({ h, ...u }) => u;
const myStudents = (db, me) => new Set((db.students || []).filter(s => me.cls && s.cls === me.cls).map(s => String(s.id)));
const inClass = (t, x, me, ids) => t === 'students' ? ids.has(String(x.id)) : t === 'classes' ? x === me.cls
  : t === 'satt' || t === 'prog' ? x.cls === me.cls && ids.has(String(x.sid)) : t === 'results' ? ids.has(String(x.sid)) : true;

function view(store, me) {
  const rule = RULES[me.role], ids = me.role === 'teacher' && myStudents(store.db, me), db = {};
  for (const t of ALL) {
    let a = rule.read.includes(t) ? store.db[t] || [] : [];
    if (ids) a = a.filter(x => inClass(t, x, me, ids));
    if (ids && t === 'students') a = a.map(({ fee, fees, free, ...s }) => s);
    if (t === 'users') a = a.map(safeUser);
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
  let denied = 0;
  const note = (action, t, id, before, after) => log.push({ action, t, id: String(id), before: hide(before), after: hide(after) });
  for (const [t, c] of Object.entries(ch.db || {})) {
    if (!rule.write.includes(t)) { denied++; continue; }
    const map = new Map((store.db[t] || []).map(x => [key(x), x])), fresh = [];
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
      if (old === undefined) fresh.push(x); else map.set(key(x), x);
      note(old === undefined ? 'add' : 'edit', t, key(x), old, x);
    }
    store.db[t] = [...fresh, ...map.values()];
  }
  if (ch.pay !== undefined && ch.pay !== (store.pay || '')) {
    if (!rule.write.includes('accounts')) denied++; else { note('edit', 'pay', '-', store.pay, clean(ch.pay)); store.pay = clean(ch.pay); }
  }
  if (ch.name && ch.name !== store.auth?.n) {
    if (rank(me.role) < 70) denied++; else { note('edit', 'name', '-', store.auth?.n, clean(String(ch.name))); store.auth = { ...store.auth, n: clean(String(ch.name)) }; }
  }
  return { denied, changed: log.length > 0, log };
}
module.exports = { view, apply, clean, goodPhoto, RULES, ALL, ROLES, PERM, rank, manages };
