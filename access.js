// Server par permissions: kaun kya dekh aur badal sakta hai
const ALL = ['students','teachers','tatt','satt','accounts','salaries','leaves','homework','works','expenses','classes','users','prog','notices','results','khata'];
const RULES = {
  principal: { read: ALL, write: ALL },
  nazim: { read: ['students','classes','teachers','tatt','satt','accounts','salaries','expenses','notices','results','users','khata'],
    write: ['students','classes','teachers','tatt','accounts','salaries','expenses','notices','results','khata'] },
  teacher: { read: ['students','classes','satt','prog','results','notices','users'], write: ['satt','prog','results'] }
};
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
  return { db, auth: { n: store.auth?.n || 'Madarsa Management' }, pay: me.role === 'teacher' ? '' : store.pay || '' };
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
      if (ok(map.get(k))) { note('delete', t, k, map.get(k)); map.delete(k); } else denied++;
    }
    for (let x of c.put || []) {
      x = clean(x);
      if (!valid(t, x)) { denied++; continue; }
      const old = map.get(key(x));
      if (!ok(x) || (old !== undefined && !ok(old))) { denied++; continue; }
      if (t === 'users') x = { ...safeUser(x), h: old?.h };
      if (JSON.stringify(old) === JSON.stringify(x)) continue; // dobara bheja hua: kuch nahin karna
      if (old === undefined) fresh.push(x); else map.set(key(x), x);
      note(old === undefined ? 'add' : 'edit', t, key(x), old, x);
    }
    store.db[t] = [...fresh, ...map.values()];
  }
  if (ch.pay !== undefined && ch.pay !== (store.pay || '')) {
    if (me.role === 'teacher') denied++; else { note('edit', 'pay', '-', store.pay, clean(ch.pay)); store.pay = clean(ch.pay); }
  }
  if (ch.name && ch.name !== store.auth?.n) {
    if (me.role !== 'principal') denied++; else { note('edit', 'name', '-', store.auth?.n, clean(String(ch.name))); store.auth = { ...store.auth, n: clean(String(ch.name)) }; }
  }
  return { denied, changed: log.length > 0, log };
}
module.exports = { view, apply, clean, RULES, ALL };
