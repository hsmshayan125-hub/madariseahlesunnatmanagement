// Roman Urdu / English samajhne wala hissa (baghair AI key ke). Likhne wale kaam sirf "Haan" ke baad.
const { RULES } = require('./access');
const today = () => new Date().toISOString().slice(0, 10); // app bhi yahi tareeqa use karti hai
const low = v => String(v ?? '').toLowerCase().trim();
const num = v => Number(v) || 0;
const rs = n => 'Rs. ' + n.toLocaleString('en-US');
const say = (text, rows, extra) => ({ type: 'answer', text, rows, ...extra });
const cap = s => s.replace(/(^| )\w/g, c => c.toUpperCase());

// spelling ke farq barabar karna
const SYN = [
  [/\b(rupay|rupaye|rupaya|rupees|rupee|rupey|rs)\b/g, ' '], [/\b(zakaat|zakat|zakwat|zakath)\b/g, 'zakat'], [/\b(sadqa|sadqah|sadaqah|sadaqa|sadka)\b/g, 'sadqa'],
  [/\b(fitrana|fitrah|fitra)\b/g, 'fitra'], [/\b(fidyah|fidiya|fidya)\b/g, 'fidya'], [/\b(atiyah|atya|atiya)\b/g, 'atiya'], [/\b(chandah|chanda)\b/g, 'chanda'],
  [/\b(kharch|kharche|kharcay|expense)\b/g, 'kharcha'], [/\b(fee|fess|feas)\b/g, 'fees'], [/\b(haazri|haziri|hazari|attendance)\b/g, 'hazri'],
  [/\bhaa?zi?r\b/g, 'hazir'], [/\b(ghair|gair|ger)[ -]?hazir\b/g, 'absent'], [/\b(chuti|chhutti|chhuti|chuttee)\b/g, 'chutti'],
  [/\b(tankhua|tankha|tankhwa|tankhwah|tanqwah|salery)\b/g, 'salary'], [/\b(karz|qarza|karza|udhaar|udhar|qarz)\b/g, 'qarz'], [/\b(advance|paishgi|peshgee)\b/g, 'peshgi'],
  [/\b(mahine|mahinay|mahina|maheene|maah|month)\b/g, 'mah'], [/\b(dakhila|dakhil|daakhla|admission)\b/g, 'dakhla'], [/\b(hazaar|hazzar|thousand)\b/g, 'hazar'],
  [/\b(lac|laakh|lakhs)\b/g, 'lakh'], [/\bcrores?\b/g, 'crore'], [/\b(sadhe|sarhay|saarhe|sarhe|sade)\b/g, 'saarhe'], [/\b(dedh|daidh|derrh)\b/g, 'derh'], [/\b(dhaai|adhai|dhai)\b/g, 'dhai'],
  [/\bghair ?haazir\b/g, 'absent'], [/\b(dikha do|dikhayein|dikhaein|dikhaye|dikhana|batao|batayein)\b/g, 'dikhao'], [/\b(khol do|kholen|kholein|open)\b/g, 'kholo']
];
const normal = s => SYN.reduce((q, [a, b]) => q.replace(a, b), low(s).replace(/(\d),(?=\d)/g, '$1').replace(/[?؟!۔,;:]+|\.(?!\d)/g, ' ')).replace(/\s+/g, ' ').trim();
const skel = w => low(w).replace(/[^a-z0-9\u0600-\u06ff]/g, '').replace(/aa/g, 'a').replace(/ee/g, 'i').replace(/oo/g, 'u').replace(/q/g, 'k').replace(/(.)\1+/g, '$1');

// "saarhe teen lakh", "das hazar", "panch sau", "50 hazar" -> number
const WORDS = { ek: 1, aik: 1, do: 2, teen: 3, char: 4, chaar: 4, panch: 5, paanch: 5, che: 6, chay: 6, saat: 7, aath: 8, nau: 9, das: 10, gyara: 11, bara: 12, pandra: 15, pandrah: 15, bees: 20, pachees: 25, pachis: 25, tees: 30, chalees: 40, pachas: 50, pachaas: 50, saath: 60, sattar: 70, assi: 80, nabbe: 90 };
const MULT = { sau: 100, hazar: 1000, lakh: 100000, crore: 10000000 };
const PRE = { sawa: 0.25, saarhe: 0.5, paune: -0.25 }, FIXED = { derh: 1.5, dhai: 2.5 };
function amounts(q) {
  const t = q.split(' '), list = [], rest = [];
  let total = 0, cur = null, pre = null, open = false;
  const close = () => { if (open) list.push(total + (cur || 0)); total = 0; cur = null; open = false; };
  for (let i = 0; i < t.length; i++) {
    const w = t[i], next = t[i + 1];
    if (/^\d+(\.\d+)?$/.test(w) && w.length < 10 && w[0] !== '0') { if (cur !== null) close(); cur = Number(w) + (pre || 0); pre = null; open = true; }
    else if (w in MULT) { total += (cur ?? 1 + (pre || 0)) * MULT[w]; cur = null; pre = null; open = true; }
    else if (w in FIXED && next in MULT) { cur = FIXED[w]; open = true; }
    else if (w in PRE && (next in MULT || next in WORDS || /^\d/.test(next || ''))) pre = PRE[w];
    else if (w in WORDS && (next in MULT || pre !== null)) { cur = WORDS[w] + (pre || 0); pre = null; open = true; }
    else { close(); rest.push(w); }
  }
  close();
  return { list, rest: rest.join(' ') };
}

const STOP = new Set(('ne se ko ka ki ke kay mein me main par pe aur bhi to hi aaj abhi kal diye diya dia de do den dein gaye gaya gayi gae gai hain hai han tha thay thi the aaye aye aaya likh lo likho likhein daal dal jama karo kar karein kren kiye kiya vasool wasool huay hue hua huye huin mad fund khate khata liye liay bank bheja bheje naqd cash sahib sahab bhai wala wali hisaab taraf mila mile milay milen zakat sadqa fitra fidya atiya chanda donation kharcha lag lagay minus paisay paise pese raqam amad aamdani kuch is us aam add new naya nayi entry record shamil ho gi ga gya gyi ada bill khareeda khareedi kia kie rakh rakho').split(' '));
const segment = q => q.split(' ').filter(Boolean).reduce((a, w) => (STOP.has(w) || /\d/.test(w) ? a.push([]) : a[a.length - 1].push(w), a), [[]]).sort((a, b) => b.length - a.length)[0].join(' ');

// jumle mein talib ya ustad ka naam dhoondna
function people(list, q) {
  const roll = /\br-? ?(\d+)\b|\broll(?: no| number)? (\d+)\b/.exec(q);
  if (roll) return list.filter(s => low(s.roll) === 'r-' + (roll[1] || roll[2]).padStart(3, '0'));
  const words = new Set(q.split(' ').map(skel));
  const parts = s => low(s.name).split(/\s+/).map(skel).filter(Boolean);
  let found = list.filter(s => parts(s).length && parts(s).every(w => words.has(w)));
  if (found.length) { const best = Math.max(...found.map(s => parts(s).length)); found = found.filter(s => parts(s).length === best); }
  else found = list.filter(s => parts(s).some(w => w.length > 2 && words.has(w) && !['muhamad', 'mohamad', 'khan', 'kari', 'molana', 'maulana', 'haji'].includes(w)));
  if (found.length > 1) { const byFather = found.filter(s => s.father && low(s.father).split(/\s+/).every(w => words.has(skel(w))) && !low(s.name).split(/\s+/).includes(low(s.father))); if (byFather.length) found = byFather; }
  return found;
}
const classOf = (db, q) => { const w = q.split(' ').map(skel); return (db.classes || []).filter(c => low(c).split(/\s+/).every(p => w.includes(skel(p)))).sort((a, b) => b.length - a.length)[0]; };

const feePaid = (db, sid, m) => db.accounts.some(a => a.kind === 'Income' && a.type === 'Fees' && String(a.sid) === String(sid)
  && (String(a.desc || '').includes(m) || String(a.date || '').startsWith(m)));
// duplicate: block = bilkul nahin, warn = "Haan" se pehle batana
function duplicate(db, op) {
  const r = op.rec;
  if (op.t === 'accounts' && r.type === 'Fees' && feePaid(db, r.sid, r.date.slice(0, 7))) return { block: 'Is talib ki is mah ki fees pehle se darj hai.' };
  if (op.t === 'accounts' && db.accounts.some(a => a.kind === r.kind && a.type === r.type && num(a.amount) === r.amount && low(a.desc) === low(r.desc) && a.date === r.date))
    return { warn: 'Aaj bilkul aisa hi record pehle se mojood hai.' };
  if (op.t === 'satt' && db.satt.some(a => String(a.sid) === String(r.sid) && a.date === r.date && a.status === r.status)) return { block: 'Yeh hazri pehle se isi tarah lagi hui hai.' };
  return {};
}

const PAGES = { home: 'home', dashboard: 'home', students: 'students', student: 'students', talaba: 'students', talba: 'students', dakhla: 'admission', teachers: 'teachers', teacher: 'teachers', asatiza: 'teachers', ustad: 'teachers',
  classes: 'classes', class: 'classes', hazri: 'cattend', fees: 'fees', accounts: 'accounts', account: 'accounts', hisaab: 'accounts', khata: 'accounts', salary: 'salary', expenses: 'expenses', kharcha: 'expenses',
  chutti: 'leave', leave: 'leave', homework: 'homework', result: 'results', results: 'results', nateeja: 'results', report: 'reports', reports: 'reports', notice: 'notices', notices: 'notices', elaan: 'notices', ailan: 'notices',
  works: 'works', projects: 'works', alerts: 'alerts', settings: 'backup', backup: 'backup', users: 'users', audit: 'audit' };
const HELP = [['Ahmed ki fees jama karo', 'fees'], ['Yousuf ne zakat ke 1 lakh diye', 'aamdani'], ['5 hazar rashan ka kharcha likho', 'kharcha'], ['Ahmed aaj absent hai', 'hazri'],
  ['Zaid Khan ko dakhil karo', 'dakhla'], ['fees baqi / report / zakat fund mein kitne paise', 'sawal'], ['Saleem se 2500 qarz liya', 'qarz'], ['accounts kholo / band karo', 'page']];
const INCOME = { zakat: 'Zakat', sadqa: 'Sadaqah', fitra: 'Fitra', fidya: 'Fidya', atiya: 'Atiya', donation: 'Atiya', chanda: 'General Chanda' };
const NONE = 'Aapko is kaam ki ijazat nahin.';

function parse(input, db, me, ses = {}) {
  let q = normal(input);
  const canWrite = t => RULES[me.role].write.includes(t), canRead = t => RULES[me.role].read.includes(t);
  const date = today(), month = date.slice(0, 7);
  const propose = (changes, text) => ({ type: 'confirm', text: text + '\nSave kar doon? (haan / nahin)', changes });
  if (!q) return say('Aap yeh likh sakte hain:', HELP);
  if (/^(cancel|rehne do|chhoro|band karo)$/.test(q) && (ses.draft || ses.form)) { ses.draft = ses.form = null; return say('Theek hai, chhor diya.'); }
  if (ses.form) return admit(ses, db, q, input, propose, false);
  if (/^(madad|help)$/.test(q)) return say('Aap yeh likh sakte hain:', HELP);
  // adhoori baat ka jawab: pichle jumle ke saath jorna
  const whole = /\b(fees|kharcha|zakat|sadqa|fitra|fidya|atiya|chanda|qarz|peshgi|salary|absent|hazir|hazri|chutti)\b/.test(q) && amounts(q.replace(/\br-? ?\d+/, '')).list.length > 0;
  if (ses.draft && !whole && q.split(' ').length <= 5 && !/\b(kholo|dikhao|report|baqi|talash|kitn\w*)\b/.test(q)) q = ses.draft + ' ' + q;
  ses.draft = null;
  const ask = text => { ses.draft = q; return say(text); };
  const has = re => re.test(q);
  const { list: nums, rest } = amounts(q);
  const students = () => {
    if (has(/\b(is|us|iss|uss) (bache|bachay|bachy|talib)|\b(iski|uski|iska|uska)\b/) && ses.last) return db.students.filter(s => s.id === ses.last);
    return people(db.students, q);
  };
  const one = () => {
    const l = students();
    if (l.length === 1) { ses.last = l[0].id; return { s: l[0] }; }
    ses.draft = q;
    if (!l.length) return { err: say('Kaun sa talib? Naam ya roll number likhein.') };
    return { err: say('Ek se zyada talib mile. Roll number likhein:', l.slice(0, 15).map(s => [s.roll || '-', s.name, s.father || '', s.cls || ''])) };
  };
  const teacher = () => people(db.teachers, q)[0];
  const cls = classOf(db, q);
  const money = () => nums.length === 1 && nums[0] > 0 && nums[0] <= 1e8 ? nums[0] : null;

  // ---- elaan aur homework (inke andar kuch bhi likha ho sakta hai) ----
  if (has(/\b(elaan|ailan|announcement)\b/) && !has(/\b(kholo|dikhao)\b|band (karo|kar do)$|wala page|chalo/)) {
    if (!canWrite('notices')) return say(NONE);
    const body = q.replace(/\b(elaan|ailan|announcement)\b|\b(karo|kar do|karein|bhejo|likho|likh do|ke|ka)\b/g, ' ').replace(/\s+/g, ' ').trim();
    if (body.length < 4) { ses.draft = q; return say('Elaan mein kya likhna hai?'); }
    return propose([{ action: 'add', table: 'notices', data: { title: cap(body).slice(0, 40), body: cap(body), to: 'All' } }], 'Elaan sab ke liye: ' + body);
  }
  if (has(/\b(homework|home work|sabaq yaad)\b/) && !has(/\b(kholo|dikhao|band)\b/)) {
    if (!canWrite('homework')) return say(NONE);
    if (!cls) return ask('Kis class ko homework dena hai?');
    const d = q.replace(new RegExp(low(cls), 'g'), ' ').replace(/\b(class|ko|ka|home ?work|do|de do|dein|likho)\b/g, ' ').replace(/\s+/g, ' ').trim();
    if (!d) return ask('Homework kya hai?');
    return propose([{ action: 'add', table: 'homework', data: { c: cls, d } }], `Homework ${cls}: ${d}`);
  }
  if (has(/ra?seed|receipt/) && has(/dikhao|nikalo|do\b/)) {
    const s = students()[0], a = db.accounts.find(x => x.rec && (!s || String(x.sid) === String(s.id)));
    return a && canRead('accounts') ? say('Raseed ' + a.rec, undefined, { actions: [{ type: 'receipt', id: a.id }] }) : say('Koi raseed nahin mili.');
  }

  // ---- page kholna / band karna ----
  if (has(/\b(hostel|matbakh|kitchen|library|time ?table|budget|certificate)\b/)) return say('Yeh hissa abhi app mein mojood nahin hai.');
  const pageWord = q.split(' ').find(w => Object.hasOwn(PAGES, w));
  if (has(/band (karo|kar do|karein|kardo)$/) && !has(/madrasa|chutti/)) return { type: 'go', page: 'home' };
  if (pageWord && has(/\b(kholo|chalo|wala page|page)\b|^(open|kholo) /)) return { type: 'go', page: PAGES[pageWord] };
  if (pageWord && has(/\bdikhao\b/) && !students().length && !has(/report|baqi|kitn|total|aaj|absent|fund/)) return { type: 'go', page: PAGES[pageWord] };

  // ---- hazri ki list ----
  if (has(/\b(kaun|kon|kis|list|kitne)\b.*\b(absent|hazir|hazri)\b|^(aaj (ki |ke )?)?(hazri|absent)( aaj)?( dikhao| hai)?$|hazri (ki )?report/)) {
    if (!canRead('satt')) return say(NONE);
    const l = db.satt.filter(x => x.date === date), name = id => db.students.find(s => String(s.id) === String(id))?.name || '-';
    if (!l.length) return say('Aaj abhi hazri nahin lagi.');
    const n = s => l.filter(x => x.status === s).length;
    return say(`Aaj: hazir ${n('Present')}, ghair hazir ${n('Absent')}, late ${n('Late')}, chutti ${n('Leave')}.`, l.filter(x => x.status === 'Absent').map(x => [name(x.sid), x.cls || '']));
  }

  // ---- sawal ----
  if (has(/\b(kitna|kitni|kitne|total|balance|report|baqi|hisaab)\b/) && !has(/\b(jama|likho|likh|daal)\b/)) {
    if (has(/fees/) && !canRead('accounts') || !canRead('accounts')) return say('Aapko fees ya hisaab dekhne ki ijazat nahin.');
    if (has(/fees/)) {
      const l = students();
      if (l.length === 1) { const s = l[0]; ses.last = s.id; return say(s.free ? `${s.name} ki fees maaf hai.` : feePaid(db, s.id, month) ? `${s.name} ki is mah ki fees jama ho chuki hai.` : `${s.name} ki is mah ki ${rs(num(s.fee))} fees baqi hai.`); }
      const due = db.students.filter(s => !s.free && num(s.fee) > 0 && !feePaid(db, s.id, month) && (!cls || s.cls === cls));
      return say(`${cls ? cls + ': ' : ''}Is mah ${due.length} talaba ki fees baqi hai, kul ${rs(due.reduce((a, s) => a + num(s.fee), 0))}.`, due.map(s => [s.roll || '-', s.name, s.cls || '', rs(num(s.fee))]));
    }
    const period = has(/\baaj\b/) ? date : /\d{4}-\d{2}/.exec(q)?.[0] || (has(/\bmah\b|report/) ? month : '');
    const inP = d => String(d || '').startsWith(period);
    const inc = db.accounts.filter(a => a.kind === 'Income' && inP(a.date));
    const out = [...db.accounts.filter(a => a.kind === 'Expense' && inP(a.date)).map(a => ({ amount: num(a.amount), text: low(a.type + ' ' + a.desc) })),
      ...db.expenses.filter(e => inP(e.d)).map(e => ({ amount: num(e.a), text: low(e.c) }))];
    const total = l => l.reduce((a, x) => a + num(x.amount), 0);
    if (has(/\bne\b/) && has(/diya|diye/)) {
      const who = segment(q.replace(/\b(ab|tak|total|kitna|kitne|kitni)\b/g, ' '));
      const l = inc.filter(a => who && who.split(' ').every(w => low(a.desc).split(/\W+/).map(skel).includes(skel(w))));
      return say(`${cap(who)} ne ${l.length} dafa mein kul ${rs(total(l))} diye.`);
    }
    const kind = Object.keys(INCOME).find(k => q.split(' ').includes(k));
    if (kind) {
      const a = total(inc.filter(x => x.type === INCOME[kind])), b = total(out.filter(x => x.text.includes(kind)));
      return say(`${INCOME[kind]}: aaya ${rs(a)}, kharch ${rs(b)}, baqi ${rs(a - b)}.`);
    }
    if (has(/kharcha/)) {
      const word = segment(q.replace(/\b(kitna|kitne|kitni|total|mah|ab|tak|bill|hisaab)\b/g, ' '));
      const word2 = { bijli: 'electricity', murammat: 'maintenance', marammat: 'maintenance' }[word] || word;
      return say(`${word ? cap(word) + ' ka ' : 'Kul '}kharcha: ${rs(total(out.filter(x => !word || x.text.includes(word2) || x.text.includes(word))))}.`);
    }
    const i = total(inc), o = total(out);
    return say(`Report ${period || '(ab tak)'}`, [['Aamdani', rs(i)], ['Kharcha', rs(o)], ['Baqi', rs(i - o)],
      ['Tankhwah (Paid, alag)', rs(db.salaries.filter(s => s.status === 'Paid' && inP(s.month)).reduce((a, s) => a + num(s.total), 0))]]);
  }

  // ---- dakhla, ustad, class ----
  if (has(/\bdakhla\b|naya (bacha|bachcha|talib)|\b(student|talib) add\b/)) {
    if (!canWrite('students')) return say(NONE);
    ses.form = {}; return admit(ses, db, q, input, propose, true);
  }
  if (has(/\b(ustad|teacher)\b/) && has(/shamil|add|naya|rakh/)) {
    if (!canWrite('teachers')) return say(NONE);
    const name = segment(q.replace(/\b(ustad|teacher|shamil|add|naya|rakho|rakh)\b/g, ' '));
    if (!name) return ask('Naye ustad ka naam kya hai?');
    return propose([{ action: 'add', table: 'teachers', data: { name: cap(name), c: cls || '', s: money() || 0, j: date } }], `Naya ustad: ${cap(name)}`);
  }
  if (has(/\bclass\b/) && has(/(add|banao|bana do|shamil)\b/)) {
    if (!canWrite('classes')) return say(NONE);
    const name = segment(q.replace(/\b(class|add|banao|bana|shamil|naam)\b/g, ' '));
    return name ? propose([{ action: 'add', table: 'classes', data: { name: cap(name) } }], `Nayi class: ${cap(name)}`) : ask('Class ka naam?');
  }

  // ---- mitana / badalna ----
  if (has(/\b(delete|mita|mitao|hata|hatao|kharij|nikal do)\b/) && !has(/kharcha|bank|\d/)) {
    const t = teacher();
    if (t && !students().length) return canWrite('teachers') ? propose([{ action: 'delete', table: 'teachers', id: String(t.id) }], `Ustad ${t.name} ko MITANA hai.`) : say(NONE);
    if (!canWrite('students')) return say(NONE);
    const f = one(); if (f.err) return f.err;
    return propose([{ action: 'delete', table: 'students', id: String(f.s.id) }], `Talib ${f.s.name} (${f.s.roll || '-'}) ko MITANA hai.`);
  }
  const field = has(/\b(phone|number)\b.*\d{7,}/) ? ['phone', /\d{7,}/.exec(q)?.[0]] : has(/\b(umar|umr|age)\b/) && nums.length ? ['age', String(nums[0])]
    : has(/fees/) && has(/(muqarrar|badal|change|update|set)|\b\d+ (kar do|karo|kar dein)$/) && !has(/jama/) ? ['fee', money()]
    : has(/\bclass\b.*(badal|change|kar do)|shift/) && cls ? ['cls', cls] : null;
  if (field && field[1]) {
    if (!canWrite('students')) return say(NONE);
    const f = one(); if (f.err) return f.err;
    return propose([{ action: 'update', table: 'students', id: String(f.s.id), data: { [field[0]]: field[1] } }], `${f.s.name}: ${field[0]} = ${field[1]}`);
  }

  // ---- result ----
  if (has(/\b(number|marks)\b/) && nums.length) {
    if (!canWrite('results')) return say(NONE);
    const f = one(); if (f.err) return f.err;
    const sub = /(\w+) (?:mein|me|main) \d/.exec(q)?.[1];
    if (!sub) return ask('Kis mazmoon mein? Aise likhein: Quran mein 85');
    return propose([{ action: 'add', table: 'results', data: { sid: f.s.id, exam: 'Exam ' + month, subs: [[cap(sub), nums[0], 100]] } }], `${f.s.name}: ${cap(sub)} ${nums[0]}/100`);
  }
  if (has(/result|nateeja/) && students().length) {
    const f = one(); if (f.err) return f.err;
    const l = db.results.filter(r => String(r.sid) === String(f.s.id));
    return say(l.length ? `${f.s.name} ka result:` : `${f.s.name} ka koi result darj nahin.`, l.flatMap(r => r.subs.map(x => [r.exam, x[0], `${x[1]}/${x[2]}`])));
  }

  // ---- chutti (ustad) aur salary ----
  const t = teacher();
  if (t && has(/chutti|leave/)) {
    if (has(/manzoor|approve|qabool/)) {
      const l = (db.leaves || []).find(x => x.st === 'Pending' && skel(x.p) === skel(t.name));
      if (!l || !canWrite('leaves')) return say(l ? NONE : `${t.name} ki koi pending chutti nahin.`);
      return propose([{ action: 'update', table: 'leaves', id: String(l.id), data: { st: 'Approved' } }], `${t.name} ki chutti manzoor.`);
    }
    if (!canWrite('leaves')) return say(NONE);
    return propose([{ action: 'add', table: 'leaves', data: { who: 'Teacher', p: t.name, lt: has(/bimar|sick/) ? 'Sick Leave' : 'Casual Leave', from: date, to: date } }], `${t.name} ki aaj ki chutti darj.`);
  }
  if (has(/salary/) && !has(/qarz|peshgi/)) {
    if (!canWrite('salaries')) return say(NONE);
    if (!t) return ask('Kis ustad ki tankhwah? Naam likhein.');
    const amount = money() || num(t.s);
    if (!amount) return ask(`${t.name} ki tankhwah kitni hai?`);
    return propose([{ action: 'add', table: 'salaries', data: { name: t.name, month, total: amount, status: 'Paid' } }], `${t.name} ki ${month} ki tankhwah ${rs(amount)}`);
  }

  // ---- hazri lagana ----
  if (has(/\b(absent|hazir|hazri|late|chutti)\b/)) {
    const status = has(/absent/) ? 'Absent' : has(/\blate\b/) ? 'Late' : has(/chutti/) ? 'Leave' : 'Present';
    if (t && !students().length) return canWrite('tatt') ? propose([{ action: 'add', table: 'tatt', data: { tid: t.id, status } }], `Ustad ${t.name}: ${status}`) : say(NONE);
    if (!canWrite('satt')) return say(NONE);
    if (!students().length && (cls || has(/\bsab\b/))) {
      const l = db.students.filter(s => (!cls || s.cls === cls) && !db.satt.some(x => String(x.sid) === String(s.id) && x.date === date));
      if (!l.length) return say('Sab ki hazri pehle se lagi hui hai.');
      return propose(l.slice(0, 200).map(s => ({ action: 'add', table: 'satt', data: { sid: s.id, status } })), `${cls || 'Sab'}: ${l.length} talaba ${status}. (Jin ki hazri lag chuki, unhein nahin chheRa.)`);
    }
    const f = one(); if (f.err) return f.err;
    return propose([{ action: 'add', table: 'satt', data: { sid: f.s.id, status } }], `${f.s.name} (${f.s.roll || '-'}): ${status}`);
  }

  // ---- qarz, peshgi, bank ----
  const incomeWord = Object.keys(INCOME).find(k => q.split(' ').includes(k));
  if (has(/qarz|peshgi/) || (has(/\bbank\b/) && !incomeWord && !has(/\bne\b|fees/))) {
    if (!canWrite('khata')) return say(NONE);
    const back = has(/wapas|wapis/);
    const type = has(/peshgi/) ? 'peshgi' : has(/qarz/) ? (back ? (has(/\bko\b/) ? 'qarz_wapas_kiya' : 'qarz_wapas_mila') : has(/\bko\b|diya/) && !has(/\bse\b|liya/) ? 'qarz_diya' : 'qarz_liya')
      : has(/nikal|nikasi|nikl|withdraw/) ? 'bank_nikasi' : 'bank_jama';
    const name = type.startsWith('bank') ? 'Bank' : cap(segment(rest.replace(/\b(qarz|peshgi|wapas|wapis|liya|lia|li|diya)\b/g, ' ')));
    if (!money()) return ask('Kitni raqam?');
    if (!name) return ask('Kis ka naam?');
    return propose([{ action: 'add', table: 'khata', data: { type, name, amount: money() } }], `${type.replace(/_/g, ' ')}: ${name}, ${rs(money())}`);
  }

  // ---- fees ----
  if (has(/fees/)) {
    if (!canWrite('accounts')) return say(NONE);
    const f = one(); if (f.err) return f.err;
    if (f.s.free) return say(`${f.s.name} ki fees maaf hai.`);
    const amount = money() || (nums.length ? null : num(f.s.fee));
    if (!amount) return ask('Kitni fees? Sirf raqam likhein.');
    const note = num(f.s.fee) && amount !== num(f.s.fee) ? ` (muqarrar ${rs(num(f.s.fee))} hai)` : '';
    return propose([{ action: 'add', table: 'accounts', data: { kind: 'Income', type: 'Fees', amount, sid: f.s.id } }], `Fees: ${f.s.name} walad ${f.s.father || '-'} (${f.s.roll || '-'}), ${rs(amount)}${note}`);
  }

  // ---- kharcha aur aamdani ----
  const spent = has(/kharcha|lag (gaye|gaya|gae)|minus|nikal (gaye|gaya)|khareed|bill (diya|ada)|ada kiya/) || (has(/(de diye|de diya)/) && !has(/\bne\b|\bse\b|taraf/) && !incomeWord);
  const got = incomeWord || has(/taraf se|\bjama\b|de (gaye|gaya|kar)|aaye|aye\b|wasool|vasool|\bmile\b|\bmila\b|\bne\b.*(diye|diya|bheja)|paise|paisay/);
  if (spent || got) {
    if (!canWrite('accounts')) return say(NONE);
    if (nums.length > 1) return say('Ek jumle mein ek hi raqam likhein.');
    const via = has(/\bbank\b/) ? 'bank' : '';
    if (spent) {
      const type = has(/rashan|ration/) ? 'Rashan' : has(/bijli|electric/) ? 'Electricity' : has(/murammat|marammat|repair|maintenance/) ? 'Maintenance' : 'Other';
      const desc = segment(rest);
      if (!money()) return ask('Kitni raqam kharch hui?');
      if (type === 'Other' && !desc) return ask('Kis cheez par kharcha hua?');
      return propose([{ action: 'add', table: 'accounts', data: { kind: 'Expense', type, amount: money(), desc: cap(desc || type), via } }], `Kharcha ${type}: ${rs(money())}${desc ? ' (' + desc + ')' : ''}`);
    }
    const p = /((?:\w+ (?:ki|ke) )?\w+) (?:ki mad\w*|ke liye|ke liay)/.exec(rest);
    const purpose = p && !(p[1] in INCOME) ? p[1] : '';
    const donor = cap(segment(p ? rest.replace(p[0], ' ') : rest));
    if (!money()) return ask('Kitni raqam aayi?');
    if (!incomeWord && !purpose) return ask('Kis mad mein? (zakat, sadqa, fitra, fidya, atiya, chanda)');
    const type = incomeWord ? INCOME[incomeWord] : 'General Chanda', desc = [donor, purpose].filter(Boolean).join(' – ');
    return propose([{ action: 'add', table: 'accounts', data: { kind: 'Income', type, amount: money(), desc, via } }], `${type}: ${rs(money())}${desc ? ', ' + desc : ''}`);
  }

  // ---- talash ----
  if (has(/\b(talash|search|dhoondo|dhundo|talib|dikhao)\b/) || students().length) {
    const l = students();
    if (l.length) return say(`${l.length} talib mile.`, l.slice(0, 30).map(s => [s.roll || '-', s.name, s.father || '', s.cls || '', s.phone || '', ...(s.fee ? [rs(num(s.fee))] : [])]));
  }
  if (pageWord && q.split(' ').length <= 2) return { type: 'go', page: PAGES[pageWord] };
  if (nums.length) return ask(`${rs(nums[0])}: yeh aamdani hai ya kharcha, aur kis mad mein?`);
  return say('Poori baat samajh nahin aayi. Naam, raqam ya kaam likhein, ya "madad" likhein.');
}

// dakhla: ek ek cheez poochna
const SLOTS = [['name', 'Talib ka naam?'], ['father', 'Walid ka naam?'], ['cls', 'Kis class mein?'], ['fee', 'Mahana fees kitni? (muaf ho to 0)'], ['phone', 'Phone number? (chhorna ho to "skip")']];
function admit(ses, db, q, input, propose, first) {
  const f = ses.form, skip = /^(skip|chhor do|chor do|chhoro|nahin|nahi)$/.test(q);
  const nums = amounts(q).list;
  if (first) {
    const m = /naam (\w+(?: \w+)?) hai/.exec(q);
    const name = m?.[1] || segment(q.replace(new RegExp(low(classOf(db, q) || '~'), 'g'), ' ').replace(/\b(dakhla|naya|nayi|bacha|bachcha|talib|student|add|naam|class|fees|karna|hai|ek|aaya)\b/g, ' '));
    if (name) f.name = cap(name);
    const c = classOf(db, q); if (c) f.cls = c;
    if (nums.length === 1 && /fees/.test(q)) f.fee = nums[0];
  } else if (f.ask === 'name') f.name = cap(q.replace(/\b(naam|hai|ka|us)\b/g, ' ').trim());
  else if (f.ask === 'father') f.father = skip ? '' : cap(q.replace(/\b(walid|ka|naam|hai)\b/g, ' ').trim());
  else if (f.ask === 'cls') { const c = classOf(db, q); if (c) f.cls = c; else if (skip) f.cls = ''; else return say('Yeh class nahin mili. In mein se likhein:', (db.classes || []).map(x => [x])); }
  else if (f.ask === 'fee') { const n = nums[0] ?? (q === '0' || skip ? 0 : /muaf|maaf|free/.test(q) ? 0 : null); if (n === null) return say('Sirf raqam likhein, ya 0.'); f.fee = n; }
  else if (f.ask === 'phone') f.phone = skip ? '' : input.replace(/[^\d+]/g, '');
  const next = SLOTS.find(([k]) => f[k] === undefined);
  if (next) { f.ask = next[0]; return say(next[1]); }
  ses.form = null;
  const { ask, ...data } = f;
  return propose([{ action: 'add', table: 'students', data: { ...data, free: !data.fee } }], `Dakhla: ${data.name} walad ${data.father || '-'}, class ${data.cls || '-'}, fees ${rs(data.fee)}`);
}
module.exports = { parse, duplicate, today };
