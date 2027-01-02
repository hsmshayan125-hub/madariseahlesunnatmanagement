// Gtech AI ka apna dimagh (AI key ke baghair bhi): Urdu, Roman Urdu aur English samajhta hai, Urdu mein jawab deta hai.
// Likhne wale kaam sirf "ہاں" ke baad (server lagata hai).
const { RULES, rank } = require('./access'), { feeMon } = require('./khulasa');
const { norm, tokens, amounts, match, eq, light, isU } = require('./zaban');
const dayAt = (n = 0) => new Date(Date.now() + 18e6 + n * 864e5).toISOString().slice(0, 10), today = () => dayAt(); // Karachi ka din; app bhi yahi tareeqa use karti hai
const low = v => String(v ?? '').toLowerCase().trim();
const num = v => Number(v) || 0;
const rs = n => num(n).toLocaleString('en-US') + ' روپے';
const sum = l => l.reduce((a, x) => a + num(x.amount), 0);
const cap = s => String(s).replace(/(^| )[a-z]/g, c => c.toUpperCase());

const FUNDS = { 'زکوت': ['Zakat', 'زکوٰۃ', /زکو|zakat/], 'صدقہ': ['Sadaqah', 'صدقہ', /صدق|sada?q/], 'فطرہ': ['Fitra', 'فطرہ', /فطر|fitr/], 'فدیہ': ['Fidya', 'فدیہ', /فدی|fidy/], 'عطیہ': ['Atiya', 'عطیہ', /عطی|atiya|donation/], 'چندہ': ['General Chanda', 'چندہ', /چند|chanda/] };
const TYPE_UR = { Fees: 'فیس', Rashan: 'راشن', Electricity: 'بجلی', Maintenance: 'مرمت', Other: 'دیگر', ...Object.fromEntries(Object.values(FUNDS).map(f => [f[0], f[1]])) };
const STATUS = { Present: 'حاضر', Absent: 'غیر حاضر', Late: 'لیٹ', Leave: 'چھٹی' };
const KHATA = { qarz_liya: 'قرض لیا', qarz_diya: 'قرض دیا', qarz_wapas_kiya: 'قرض واپس کیا', qarz_wapas_mila: 'قرض واپس ملا', peshgi: 'پیشگی دی', peshgi_wapas: 'پیشگی واپس ملی', bank_jama: 'بینک میں جمع', bank_nikasi: 'بینک سے نکالے' };
// mad / kharche ki cheezein: [naam, kharche ki type, jumle mein pehchan, purane record mein pehchan]
const HEADS = [
  ['بجلی کا بل', 'Electricity', /بجلی( ک[اےی] (بل|ادا))?/, /بجلی|bijli|electric/], ['گیس کا بل', 'Other', /گیس( ک[اےی] (بل|سلنڈر))?/, /گیس|\bgas\b/], ['پانی کا انتظام', 'Other', /پانی ک[اے] انتظام/, /پانی کا انتظام/], ['پانی کا بل', 'Other', /پانی( ک[اے] بل)?/, /پانی کا بل|pani|water/],
  ['انٹرنیٹ', 'Other', /انٹرنیٹ( ک[اے] بل)?/, /انٹرنیٹ|internet/], ['فون کا بل', 'Other', /فون ک[اے] بل/, /فون کا بل|phone bill/], ['مسجد کی تعمیر', 'Other', /مسجد( کی تعمیر)?/, /مسجد|masjid/], ['مدرسے کی تعمیر', 'Other', /(مدرسہ کی )?تعمیر/, /مدرسے کی تعمیر|madars\w* ki tameer/],
  ['طلبہ کا کھانا', 'Other', /((طلبہ|بچہ|طالب) ک[اے] )?کھانا/, /کھان|khana/], ['صفائی کا سامان', 'Other', /صفائی( ک[اے] سامان)?/, /صفائی|safai|clean/], ['عام فنڈ', 'Other', /عام (فنڈ|چندہ|مد)/, /عام فنڈ|general fund/],
  ['راشن', 'Rashan', /راشن/, /راشن|rashan|ration/], ['مرمت', 'Maintenance', /مرمت/, /مرمت|marammat|murammat|mainten|repair/], ['سٹیشنری', 'Other', /سٹیشنری/, /سٹیشنری|station/], ['کتابیں', 'Other', /کتابیں/, /کتاب|kitab|book/],
  ['قالین', 'Other', /قالین/, /قالین|qaleen|carpet/], ['پنکھے', 'Other', /پنکھے/, /پنکھ|pankh|\bfans?\b/], ['ہاسٹل', 'Other', /ہاسٹل/, /ہاسٹل|hostel/], ['مطبخ', 'Rashan', /مطبخ( سٹاک)?/, /مطبخ|kitchen|matbakh/], ['لائبریری', 'Other', /لائبریری/, /لائبریری|library/],
  ['کرایہ', 'Other', /کرایہ/, /کرایہ|kiraya|rent/], ['فرنیچر', 'Other', /فرنیچر/, /فرنیچر|furnit/], ['ادویات', 'Other', /دوا/, /ادویات|dawai|medic/], ['پیٹرول', 'Other', /پیٹرول/, /پیٹرول|petrol/], ['آٹا', 'Rashan', /آٹا/, /آٹا/], ['چاول', 'Rashan', /چاول/, /چاول/], ['گوشت', 'Rashan', /گوشت/, /گوشت/], ['سبزی', 'Rashan', /سبزی/, /سبزی/], ['چائے', 'Rashan', /چائے/, /چائے/]
];
const headOf = k => HEADS.find(h => h[0] === k);
const PAGES = { 'ڈیشبورڈ': ['home', 'ڈیش بورڈ'], 'طلبہ': ['students', 'طلبہ'], 'طالب': ['students', 'طلبہ'], 'داخلہ': ['admission', 'داخلہ'], 'اساتذہ': ['teachers', 'اساتذہ'], 'استاد': ['teachers', 'اساتذہ'], 'کلاس': ['classes', 'کلاسز'], 'حاضری': ['cattend', 'حاضری'],
  'فیس': ['fees', 'فیس'], 'اکاؤنٹس': ['accounts', 'اکاؤنٹس'], 'حساب': ['accounts', 'اکاؤنٹس'], 'کھاتہ': ['accounts', 'کھاتہ'], 'رسید': ['accounts', 'رسیدیں'], 'تنخواہ': ['salary', 'تنخواہ'], 'خرچ': ['expenses', 'خرچ'], 'چھٹی': ['leave', 'چھٹی'], 'ہومورک': ['homework', 'ہوم ورک'],
  'رزلٹ': ['results', 'رزلٹ'], 'اعلان': ['notices', 'اعلانات'], 'پروجیکٹ': ['works', 'پروجیکٹ'], 'بیکاپ': ['backup', 'بیک اپ'], 'سیٹنگ': ['backup', 'سیٹنگز'], 'ٹرائلبیلنس': ['trial', 'ٹرائل بیلنس'],
  'ٹائمٹیبل': ['', 'ٹائم ٹیبل'], 'ہاسٹل': ['', 'ہاسٹل', 'ہاسٹل'], 'مطبخ': ['', 'مطبخ اسٹاک', 'راشن'], 'لائبریری': ['', 'لائبریری', 'لائبریری'], 'بجٹ': ['', 'بجٹ'], 'سرٹیفکیٹ': ['', 'سرٹیفکیٹ'], 'رپورٹ': ['reports', 'رپورٹ'], 'مدارس': ['madaris', 'مدارس'] };
const SUBJECTS = { 'قرآن': 'Quran', 'اردو': 'Urdu', 'دینیات': 'Deeniyat', 'ریاضی': 'Math', 'انگریزی': 'English', 'حدیث': 'Hadees', 'فقہ': 'Fiqh', 'عربی': 'Arabic' };
const SUB_UR = Object.fromEntries(Object.entries(SUBJECTS).map(([u, e]) => [e, u]));
const HELP = [['احمد کی فیس جمع کرو', 'فیس'], ['یوسف صاحب نے زکوٰۃ کے ایک لاکھ دیے', 'آمدن'], ['5 ہزار روپے راشن کا خرچہ لکھو', 'خرچ'], ['احمد آج غیر حاضر ہے', 'حاضری'], ['زید خان کو داخل کرو', 'داخلہ'], ['زکوٰۃ فنڈ میں کتنے پیسے ہیں', 'سوال'], ['سلیم صاحب سے 2500 روپے قرض لیا', 'قرض'], ['رزلٹ کھولو', 'صفحہ']];

const feePaid = (db, sid, m) => db.accounts.some(a => a.kind === 'Income' && a.type === 'Fees' && String(a.sid) === String(sid) && feeMon(a) === m);
// duplicate: block = bilkul nahin, warn = "ہاں" se pehle batana
function duplicate(db, op) {
  const r = op.rec;
  if (op.t === 'accounts' && r.type === 'Fees' && feePaid(db, r.sid, r.date.slice(0, 7))) return { block: 'اس طالب علم کی اس مہینے کی فیس پہلے سے درج ہے۔' };
  if (op.t === 'accounts' && db.accounts.some(a => a.kind === r.kind && a.type === r.type && num(a.amount) === r.amount && low(a.desc) === low(r.desc) && a.date === r.date)) return { warn: 'آج بالکل ایسا ہی ریکارڈ پہلے سے موجود ہے۔' };
  if (op.t === 'satt' && db.satt.some(a => String(a.sid) === String(r.sid) && a.date === r.date && a.status === r.status)) return { block: 'یہ حاضری پہلے سے اسی طرح لگی ہوئی ہے۔' };
  return {};
}

class Out { constructor(r) { this.r = r; } } // jawab de kar rukna
const say = (text, rows, extra) => { throw new Out({ type: 'answer', text, ...(rows?.length ? { rows } : {}), ...extra }); };
const NAME = f => (f || []).join(' ');

// ==================== 1. jumla samajhna -> {act, s} ====================
function scan(input, db) {
  const t = tokens(input), nums = amounts(t), C = t.map(x => x.c), str = C.join(' ');
  const has = (...w) => w.some(x => C.includes(x));
  t.forEach(x => { x.used = !!x.n; });
  const range = (a, len) => { for (let i = a; i < a + len; i++) t[i].used = true; };
  // kharche / mad ki cheezein, jumle ki tarteeb mein
  const heads = []; { let rest = ' ' + str + ' ';
    const found = [];
    for (const h of HEADS) for (const m of rest.matchAll(new RegExp('(?<= )(?:' + h[2].source + ')(?= )', 'g'))) {
      const a = rest.slice(0, m.index).split(' ').length - 2, len = m[0].split(' ').length;
      if (!found.some(f => a < f.a + f.len && f.a < a + len)) found.push({ k: h[0], a, len });
    }
    found.sort((x, y) => x.a - y.a).forEach(f => { heads.push(f); });
  }
  heads.forEach(h => range(h.a, h.len));
  // class
  let cls = null, clsAsk = '';
  const classes = [...(db.classes || [])].sort((a, b) => b.length - a.length);
  for (const c of classes) { const w = norm(c).split(/\s+/); for (let i = 0; i + w.length <= t.length; i++) if (w.every((x, j) => !t[i + j].n && eq(x, t[i + j].o))) { cls = c; range(i, w.length); break; } if (cls) break; }
  if (!cls) {
    const std = /(درس نظامی|dars nizami|ناظرہ|حفظ|تجوید|قاعدہ|nazra|hifz|tajweed|qaida)/.exec(t.map(x => x.o).join(' ')), ci = C.indexOf('کلاس');
    if (std) { const w = std[1].split(' '), i = t.findIndex(x => x.o === w[0]); if (i >= 0) { range(i, w.length); clsAsk = std[1]; } }
    else if (ci > 0 && !t[ci - 1].known) { clsAsk = t[ci - 1].o; t[ci - 1].used = true; }
    if (clsAsk) { const l = classes.filter(c => clsAsk.split(' ').every(w => norm(c).split(/\s+/).some(x => eq(w, x)))); if (l.length === 1) { cls = l[0]; clsAsk = ''; } }
  }
  // na-maloom lafzon ke tukre = naam
  const segs = []; let cur = null;
  t.forEach((x, i) => {
    if (x.known || x.used || /\d/.test(x.o)) { if (cur) { cur.next = x.c; segs.push(cur); cur = null; } }
    else { if (!cur) cur = { w: [], i, prev: t[i - 1]?.c }; cur.w.push(x.o); }
  });
  if (cur) segs.push(cur);
  // "استاد طارق" mein ustad naam ka hissa nahin, par "بچے احمد" bhi nahin: seedha tukre kafi hain
  const fund = Object.keys(FUNDS).find(f => C.includes(f) && !(f === 'چندہ' && /عام چندہ/.test(str)));
  const roll = /(?:^| )r-? ?0*(\d+)(?= |$)|رول(?: نمبر)? 0*(\d+)/.exec(t.map(x => x.c).join(' '));
  return { t, C, str, has, nums, heads: heads.map(h => h.k), headAt: heads, cls, clsAsk, segs, fund, roll: roll && (roll[1] || roll[2]), amt: nums[0]?.v, name: segs[0]?.w, input };
}

function understand(x, db, ses) {
  const { has, str, nums, heads, fund, segs, C } = x, re = r => r.test(str), n = nums.length, via = has('بینک') ? 'bank' : '';
  const name = x.name || null, f = (act, s = {}, sure = true) => ({ act, s, sure });
  const who = { name, roll: x.roll };
  const pageKey = C.find(c => c in PAGES && c !== 'رپورٹ') || (has('رپورٹ') ? 'رپورٹ' : '');
  const show = has('دکھاؤ', 'بتاؤ', 'نکالو', 'تلاش'), write = has('لکھو', 'کرو', 'لگاؤ', 'ڈالو', 'مقرر', 'شامل', 'جمع');

  // elaan aur homework ke andar kuch bhi likha ho sakta hai
  if (has('اعلان') && !has('کھولو', 'صفحہ', 'بندکرو', 'رپورٹ', 'دکھاؤ')) return f('notice', {});
  if (has('ہومورک') && !has('کھولو', 'صفحہ', 'بندکرو', 'رپورٹ')) return has('دکھاؤ', 'بتاؤ', 'کتنا') || C.length < 2 ? f('hwshow', { cls: x.cls, clsAsk: x.clsAsk }) : f('homework', { cls: x.cls, clsAsk: x.clsAsk });
  if (has('سلام') && C.length <= 5 && !n) return f('hello');
  if (has('شکریہ') && C.length <= 4) return f('thanks');
  if ((has('مدد') && C.length <= 4 && !n) || /(تم|آپ|tum|aap) (کیا|kya|کیا کیا) (کرو|کام)/.test(str)) return f('help');
  if (/(تم|آپ|tum|aap) (کون|kaun)/.test(str)) return f('hello');
  if (/حال ہے|haal ہے|کیسے ہے|kaise ہے/.test(str) && C.length <= 6) return f('fine');
  if (has('فہرست') && pageKey && !has('حذف', 'ہٹاؤ', 'لکھو')) return f('report', { page: pageKey, cls: x.cls });

  // safhe aur report
  if (has('بندکرو') && !has('مدرسہ')) return f('close', { page: pageKey });
  if (has('رپورٹ') && has('بناؤ', 'دکھاؤ', 'بتاؤ', 'نکالو', 'دو', 'چاہیے') && !has('کھولو', 'صفحہ')) return f('report', { page: pageKey, cls: x.cls });
  if (has('کھولو') || (has('صفحہ') && !n)) return name && pageKey === 'رزلٹ' ? f('showresult', who) : f('open', { page: pageKey });

  if (has('رسید') && has('دکھاؤ', 'نکالو', 'دو', 'بھیجا', 'بناؤ', 'آخری', 'بتاؤ')) return f('receipt', { ...who, fee: has('فیس') });

  // hisaab kitaab
  if (has('حصے') && has('تقسیم', 'بتاؤ', 'کرو') && n >= 2) return f('calc', { op: '/', a: nums[0].v, b: nums[1].v });
  if (n === 1 && has('تقسیم', 'برابر') && heads.length >= 2) return f('split', { amount: x.amt, heads, side: has('خرچ') ? 'out' : has('آمدن', 'چندہ') ? 'in' : undefined });
  if (n === 1 && (C.filter(c => c === 'آدھا').length >= 2 || (has('آدھا') && /میں سے/.test(str))) && heads.length) return f('halves', { name, amount: x.amt, heads, fund });
  if (n === 1 && has('مائنس') && has('بتاؤ', 'کتنا') && heads.length) return f('minus', { amount: x.amt, head: heads[0] });
  if (n === 2 && !name && !fund && !heads.length && has('ضرب', 'تقسیم', 'مائنس', 'جمع')) return f('calc', { op: has('ضرب') ? '*' : has('تقسیم') ? '/' : has('مائنس') ? '-' : '+', a: nums[0].v, b: nums[1].v });

  // durusti aur record mitana
  if (has('حاضری') && has('غلط', 'ٹھیک', 'بدل')) return f('fixatt', who);
  if (has('رقم', 'انٹری', 'اندراج') && has('غلط', 'ٹھیک', 'بدل') && !has('حاضری')) return f('fixlast', { name, amount: nums.at(-1)?.v, old: n > 1 ? nums[0].v : undefined });
  const kill = has('حذف', 'ہٹاؤ');
  if (kill && (n || has('آخری') || (has('انٹری') && (fund || heads.length)))) return f('delentry', { name, old: x.amt, fund });
  if (kill && has('کلاس') && !name && (x.cls || x.clsAsk) && !has('طالب', 'بچہ')) return f('delclass', { cls: x.cls, clsAsk: x.clsAsk });
  if (kill) return f('remove', { ...who, teacher: has('استاد') });

  // sawal
  const q = has('کتنا', 'کون', 'کس', 'باقی', 'بیلنس') || (has('بتاؤ', 'دکھاؤ') && !write);
  const month = has('اسماہ') || (has('مہینے') && !has('ماہانہ')), period = has('آج') ? today() : month ? today().slice(0, 7) : '';
  if (q && !(n && write && !has('بتاؤ', 'کتنا'))) {
    if (has('فیس')) return (name || x.roll || has('اس', 'اس_کا')) && !has('کس') ? f('feestatus', who) : f('feedue', { cls: x.cls, clsAsk: x.clsAsk });
    if (has('تنخواہ')) return name && !has('کس') ? f('salaryshow', who) : f('salarydue');
    if (has('نہیںآیا') || (has('غیرحاضر', 'حاضر') && has('کون', 'کس', 'کتنا', 'بتاؤ', 'دکھاؤ') && !name)) return f('absentees', { cls: x.cls, clsAsk: x.clsAsk });
    if (has('چھٹی') && has('کتنا') && name) return f('leavecount', { ...who, period: today().slice(0, 7) });
    if (has('حاضری', 'غیرحاضر') && name) return f('showatt', who);
    if (has('حاضری')) return f('report', { page: 'حاضری', cls: x.cls });
    if (has('فون', 'پتہ', 'AGE', 'والد') && name) return f('person', { ...who, field: C.find(c => ['فون', 'پتہ', 'AGE', 'والد'].includes(c)) });
    if (has('بچہ', 'طلبہ', 'طالب') && has('آج') && has('آیا')) return f('report', { page: 'حاضری', cls: x.cls });
    if (name && has('کلاس') && has('کس')) return f('person', who);
    if (has('بچہ', 'طلبہ', 'طالب') && has('کتنا') && !fund && !heads.length && !has('خرچ')) return f('count', { t: 'students', cls: x.cls, clsAsk: x.clsAsk });
    if (has('اساتذہ', 'استاد') && has('کتنا')) return f('count', { t: 'teachers' });
    if (has('قرض', 'پیشگی')) return f('khatashow', { name, kind: has('پیشگی') ? 'peshgi' : 'qarz' });
    if (has('بینک', 'نقد') && !fund && !name) return f('cashbank');
    if (name && has('نے', 'کتنا') && has('دیا', 'دیے', 'آیا', 'بھیجا')) return f('donor', { name, fund, period });
    if (fund && !heads.length) return f('fund', { fund });
    if (heads.length && (has('خرچ', 'لگ', 'بل') && !has('مد', 'آیا', 'آمدن', 'فنڈ') || (has('خرچ', 'لگ') && !has('آیا')))) return f('spent', { head: heads[0], period });
    if (heads.length) return f('came', { head: heads[0], period });
    if (has('خرچ')) return f('balance', { period, only: 'out' });
    if (has('آمدن') || (has('آیا') && has('کتنا'))) return f('balance', { period, only: 'in' });
    if (has('رزلٹ') && name) return f('showresult', who);
    if (!name && has('حساب', 'بیلنس', 'پیسے', 'رقم', 'کل')) return f('balance', { period });
  }

  if (name && has('نمبر') && !n && !/\d{4}/.test(str) && !has('لکھو', 'بدل', 'رزلٹ', 'شامل')) return f('person', { ...who, field: 'فون' });
  // number / result
  if (has('نمبر') && !has('فون') && n && (name || x.roll) && !x.roll) { const sub = C.find(c => c in SUBJECTS); return f('marks', { ...who, sub: SUBJECTS[sub] || (segs[1] && cap(NAME(segs[1].w))), got: x.amt, full: nums[1]?.v }); }
  if (has('رزلٹ')) return has('دکھاؤ', 'بتاؤ') ? f('showresult', who) : name || write ? f('marks', { ...who, sub: SUBJECTS[C.find(c => c in SUBJECTS)], got: x.amt }) : f('open', { page: 'رزلٹ' }, false);

  // class
  if (has('کلاس') && has('بناؤ', 'نیا', 'شامل') && !has('استاد', 'بچہ', 'طالب', 'داخلہ')) return f('newclass', { name: x.cls || x.clsAsk || NAME(name) });
  // ustad
  if (has('استاد') && has('شامل', 'نیا', 'مقرر') && !has('تنخواہ')) return f('newteacher', { name, cls: x.cls, salary: x.amt });
  // dakhla
  const kid = has('طالب', 'بچہ');
  if (has('داخلہ') || (has('نیا') && kid) || (kid && has('شامل'))) return f('admit', { name, cls: x.cls, clsAsk: x.clsAsk, fee: has('فیس') ? x.amt : undefined, father: has('والد', 'ولد') && segs[1] ? cap(NAME(segs[1].w)) : undefined, age: has('AGE', 'سال') ? x.amt : undefined });
  // talib ki tafseel badalna
  if (has('والد') && has('نام')) return f('setfield', { ...who, field: 'father', value: segs[1] ? cap(NAME(segs[1].w)) : undefined });
  if (has('AGE') || (has('سال') && n && write)) return f('setfield', { ...who, field: 'age', value: x.amt === undefined ? undefined : String(x.amt) });
  if (has('پتہ')) return f('setfield', { ...who, field: 'addr', value: undefined });
  if (has('فون')) { const p = /(?:\+?\d[\d -]{6,}\d)/.exec(norm(x.input)); return f('setfield', { ...who, field: 'phone', value: p?.[0].replace(/[^\d+]/g, '') }); }
  if (has('مفت')) return f('setfield', { ...who, field: 'free', value: true });
  if (has('منتقل') || (has('کلاس') && has('بدل'))) return f('setfield', { ...who, field: 'cls', value: x.cls, clsAsk: x.clsAsk });
  if ((x.cls || x.clsAsk) && name && has('دو', 'دے', 'مقرر') && !has('حاضری', 'حاضر', 'فیس')) return f('assign', { ...who, cls: x.cls, clsAsk: x.clsAsk });

  // fees aur tankhwah
  if (has('فیس')) {
    if (has('مقرر', 'ماہانہ', 'بدل') && (n || !has('جمع'))) return f('setfield', { ...who, field: 'fee', value: x.amt });
    if (has('معاملہ', 'دکھاؤ', 'بتاؤ')) return f('feestatus', who);
    if (name || n || x.roll || write || has('دیے', 'دی', 'دیا', 'گئے', 'ادا', 'وصول')) return f('payfee', { ...who, amount: x.amt, via });
    return f('open', { page: 'فیس' }, false);
  }
  if (has('پیشگی') || has('قرض')) {
    const back = has('واپس'), to = has('کو'), kind = has('پیشگی') ? (back ? 'peshgi_wapas' : 'peshgi') : back ? (to && !has('نے') ? 'qarz_wapas_kiya' : 'qarz_wapas_mila') : has('لیا') || (has('سے') && !to) ? 'qarz_liya' : to || has('دیا', 'دیے') ? 'qarz_diya' : undefined;
    return f('khata', { kind, name, amount: x.amt });
  }
  if (has('تنخواہ')) {
    if (has('مقرر', 'بدل') || (has('کرو') && n && !has('دیا', 'ادا', 'جمع'))) return f('setsalary', { name, amount: x.amt });
    if (has('دیا', 'دیے', 'دے', 'دو', 'ادا', 'لکھو', 'دینا', 'جمع')) return f('paysalary', { name, amount: x.amt });
    return name ? f('salaryshow', { name }) : f('open', { page: 'تنخواہ' }, false);
  }
  if (via && !heads.length && !fund && !has('نے') && (has('نکالو', 'نکل') || (has('جمع') && !name))) return f('khata', { kind: has('نکالو', 'نکل') ? 'bank_nikasi' : 'bank_jama', name: ['بینک'], amount: x.amt });

  // chutti aur hazri
  if (has('چھٹی')) {
    if (has('منظور')) return f('approve', { name });
    return f('leave', { ...who, sick: has('بیماری'), today: has('آج') || (has('ہے') && !has('کل')), next: has('کل') });
  }
  if (has('حاضر', 'غیرحاضر', 'لیٹ', 'حاضری', 'نہیںآیا')) {
    const ex = C.indexOf('سوائے'), status = (has('غیرحاضر') && ex < 0) || has('نہیںآیا') ? 'Absent' : has('لیٹ') ? 'Late' : 'Present';
    if (has('دکھاؤ')) return name ? f('showatt', who) : f('report', { page: 'حاضری', cls: x.cls });
    if (has('اساتذہ')) return f('attall', { t: 'teachers', status });
    const names = segs.filter(s => s.i !== undefined).map(s => s.w);
    if (ex >= 0 || (!names.length && (x.cls || x.clsAsk || has('سب')))) return f('attall', { t: 'students', cls: x.cls, clsAsk: x.clsAsk, except: ex >= 0 ? names : [], status });
    if (!names.length && !x.roll && !has('اس', 'اس_کا') && !has('لگاؤ')) return f('open', { page: 'حاضری' }, false);
    return f('att', { ...who, status, more: names.slice(1), past: has('کل') && has('تھا') });
  }

  // talib / ustad dikhana
  if (name && !n && !fund && !heads.length && (has('تلاش', 'تفصیل') || (has('دکھاؤ', 'بتاؤ') && !has('پیسے', 'رقم')))) return f('person', who);
  if (name && has('نام') && has('لکھو') && !n && !fund) return f('admit', { name });

  // raqam: jana ya aana
  if (has('کو') && has('دینا') && !fund && name) return f('payperson', { name, amount: x.amt });
  if (has('حساب') && name && !n) return f('money', { name, side: undefined });
  const zakatOut = fund && has('خرچ') && /فنڈ سے|سے /.test(str);
  const out = has('خرچ', 'مائنس', 'خرید', 'لگ') || (has('نکل') && !name) || (has('نکالو') && !has('رسید')) || (has('ادا', 'دیے', 'دے گئے', 'دیا') && !has('نے', 'وصول', 'طرف', 'آیا') && !/دے گئے/.test(str) && !fund && (heads.length || !name));
  const billPaid = /بل/.test(heads[0] || '') && !has('نے', 'طرف', 'مد', 'لیے') && !fund; // bill jama karwana kharcha hai
  const bought = name && n && !heads.length && has('دیے', 'دیا') && !has('نے', 'سے', 'کو', 'طرف', 'مد') && !/دے گئے/.test(str) && !fund;
  if (out || billPaid || bought) return f('money', { side: 'out', amount: x.amt, head: heads[0], item: !heads.length && name ? NAME(name) : undefined, via, from: zakatOut ? fund : undefined, needy: has('مستحق'), many: n > 1 });
  if (has('کو') && has('دیا', 'دیے') && name && !fund) return f('payperson', { name, amount: x.amt });
  const got = fund || has('آیا', 'وصول', 'ملا', 'بھیجا', 'ڈالو', 'طرف') || /دے گئے|دیے|دیا|جمع/.test(str);
  if (got && (n || fund || name || has('پیسے', 'رقم'))) {
    let head = heads[0], who2 = name;
    if (!head && !fund && /کے لیے|مد میں/.test(str) && segs.length > 1) { head = NAME(segs[1].w); }
    return f('money', { side: 'in', amount: x.amt, name: who2, fund, head, via, many: n > 1 });
  }
  if (n) return f('money', { side: undefined, amount: x.amt, name, head: heads[0], fund }, false);
  if (name && C.every(c => ['کا', 'کی', 'کے', 'ہے'].includes(c) || !lexWord(c, x))) return f('person', who, false);
  if (pageKey && C.length <= 3) return f('open', { page: pageKey }, false);
  if (heads.length) return f('money', { side: undefined, head: heads[0] }, false);
  return null;
}
const lexWord = (c, x) => x.t.find(y => y.c === c)?.known;

// ==================== 2. kaam karna ====================
function parse(input, db, me, ses = {}) {
  try { return handle(input, db, me, ses); }
  catch (e) { if (e instanceof Out) return e.r; throw e; }
}

function handle(input, db, me, ses) {
  db = { ...Object.fromEntries(['students', 'classes', 'teachers', 'tatt', 'satt', 'accounts', 'khata', 'salaries', 'expenses', 'leaves', 'homework', 'works', 'notices', 'results'].map(t => [t, []])), ...Object.fromEntries(Object.entries(db).filter(e => e[1])) };
  // do alag jumle: "... پھر ..." ya nayi line
  const parts = String(input ?? '').split(/[۔\n؛]+|(?<=\s)(?:پھر|phir)(?=\s)/).map(s => s.trim()).filter(Boolean);
  if (parts.length > 1 && parts.length <= 6 && !ses.draft && !/اعلان|elaan|ailan/.test(input)) {
    const res = parts.map(p => { ses.draft = null; return parse(p, db, me, ses); });
    if (res.every(r => r.type === 'confirm')) { ses.draft = null; return { type: 'confirm', text: res.map((r, i) => `${i + 1}. ${r.short}`).join('\n') + '\nکیا یہ سب محفوظ کر دوں؟', changes: res.flatMap(r => r.changes) }; }
  }
  const x = scan(input, db), date = today(), month = date.slice(0, 7);
  if (!x.t.length) say('جی، فرمائیے۔ آپ ایسی باتیں کہہ سکتے ہیں:', HELP);
  const d = ses.draft; ses.draft = null;
  let f = understand(x, db, ses);
  const yes = /^(ہاں|جی|جی ہاں|ہاں جی|han|haan|ha|ji|ji haan|yes|ok|ٹھیک ہے|بالکل|کر دو)$/.test(norm(input).replace(/[؟?۔.!،,]/g, '').trim()), no = /^(نہیں|جی نہیں|nahin|nahi|no|نہیں جی)$/.test(norm(input).replace(/[؟?۔.!،,]/g, '').trim());
  const skip = x.has('چھوڑ') || /رہنے (دو|دیں)|rehne do|mat karo|مت کرو|cancel|کینسل/.test(norm(input));
  if (d) {
    const text = ['addr', 'father', 'body', 'exam'].includes(d.ask), order = x.has('کھولو', 'بندکرو', 'دکھاؤ', 'حذف', 'رپورٹ', 'صفحہ', 'کتنا');
    const fresh = f && f.sure && (order || (!text && x.C.length > 3 && (f.act !== d.act || (f.s.name && d.s.name && NAME(f.s.name) !== NAME(d.s.name)))));
    if (/رہنے (دو|دیں)|rehne do|cancel|کینسل|مت کرو/.test(norm(input)) || (skip && !['addr', 'father', 'phone', 'age', 'fee', 'cls'].includes(d.ask))) say('ٹھیک ہے، چھوڑ دیا۔');
    if (!fresh) { fill(d, x, input, { yes, no, skip, f }, db, ses); f = d; }
  } else if (yes) say('جی، فرمائیے، کیا کرنا ہے؟');
  else if (no) say('ٹھیک ہے۔');
  if (!f) {
    const s = String(input).trim().slice(0, 80);
    if (/موسم|کرکٹ|میچ|گانا|فلم|لطیفہ|سیاست|weather|cricket|movie|joke|song/i.test(s)) say('میں مدرسے کے کاموں کے لیے ہوں۔ فیس، حاضری، داخلہ یا حساب میں سے کیا کرنا ہے؟');
    say(`میں نے سنا: «${s}»۔ یہ بات فیس، حاضری، داخلہ، آمدن یا خرچ میں سے کس کے بارے میں ہے؟`);
  }
  const can = t => { if (!RULES[me.role].write.includes(t)) say('آپ کو اس کام کی اجازت نہیں ہے۔'); }, see = t => { if (!RULES[me.role].read.includes(t)) say('آپ کو یہ دیکھنے کی اجازت نہیں ہے۔'); };
  const need = (ask, text, rows, extra = {}) => { Object.assign(f, { offer: undefined, opts: undefined }, extra, { ask }); ses.draft = f; say(text, rows); };
  const propose = (changes, text) => ({ type: 'confirm', short: text, text: text + '\nکیا میں محفوظ کر دوں؟', changes });
  const s = f.s;
  const row = (r, t) => t === 'teachers' ? ['استاد', r.name, r.c || ''] : [r.roll || '-', r.name, r.father || '', r.cls || ''];
  // naam se record: ek mile to wohi, zyada hon to fehrist, na mile to qareeb tareen naam
  function person(kinds, opt = {}) {
    const all = kinds.flatMap(t => db[t].map(r => ({ r, t, name: r.name, father: r.father })));
    if (s.id !== undefined) { const o = all.find(a => a.t === s.t && String(a.r.id) === String(s.id)); if (o) return o; }
    const label = kinds.length > 1 ? 'طالب علم یا استاد' : kinds[0] === 'teachers' ? 'استاد' : 'طالب علم';
    let hit = [], near = [];
    if (s.roll) hit = all.filter(a => a.t === 'students' && +String(a.r.roll || '').replace(/\D/g, '') === +s.roll);
    else if (s.name?.length) ({ hit, near } = match(all, s.name));
    else if (ses.last && kinds.includes(ses.last.t) && x.has('اس', 'اس_کا', 'وہی')) hit = all.filter(a => a.t === ses.last.t && a.r.id === ses.last.id);
    else return need('name', opt.ask || `کس ${label} کا؟ نام بتائیے۔`);
    if (hit.length === 1) { s.id = hit[0].r.id; s.t = hit[0].t; ses.last = { id: s.id, t: s.t }; return hit[0]; }
    if (hit.length) return need('pick', `«${NAME(s.name)}» نام کے ${hit.length} ریکارڈ ہیں۔ کون سے والے؟ نمبر، والد کا نام یا رول نمبر بتائیے۔`, hit.slice(0, 15).map((a, i) => [String(i + 1), ...row(a.r, a.t)]), { opts: hit.slice(0, 15).map(a => ({ id: a.r.id, t: a.t })) });
    if (opt.soft) return null;
    if (near.length === 1) return need('name', `«${NAME(s.name)}» نہیں ملا۔ کیا آپ کی مراد ${near[0].name} ہے؟`, null, { offer: { id: near[0].r.id, t: near[0].t } });
    if (near.length) return need('pick', `«${NAME(s.name)}» نہیں ملا۔ ان میں سے کون ہے؟`, near.map((a, i) => [String(i + 1), ...row(a.r, a.t)]), { opts: near.map(a => ({ id: a.r.id, t: a.t })) });
    if (s.roll) return need('name', `رول نمبر ${s.roll} کا کوئی طالب علم نہیں۔ نام بتائیے۔`);
    if (kinds[0] === 'students' && RULES[me.role].write.includes('students')) { const nm = s.name; f = { act: 'admit', s: { name: nm } }; return need('offer', `«${NAME(nm)}» نام کا طالب علم فہرست میں نہیں ہے۔ کیا انہیں نیا داخل کروں؟`); }
    if (kinds[0] === 'teachers' && RULES[me.role].write.includes('teachers')) { const nm = s.name; f = { act: 'newteacher', s: { name: nm } }; return need('offer', `«${NAME(nm)}» نام کے استاد فہرست میں نہیں ہیں۔ کیا انہیں شامل کروں؟`); }
    return need('name', `«${NAME(s.name)}» نہیں ملا۔ درست نام بتائیے۔`);
  }
  // class ka naam: na ho to poochna
  function klass(must = true) {
    if (s.cls) return s.cls;
    if (s.clsAsk) { const c = s.clsAsk; if (RULES[me.role].write.includes('classes')) { f = { act: 'newclass', s: { name: c } }; return need('offer', `«${c}» نام کی کلاس ابھی نہیں بنی۔ کیا بنا دوں؟`, db.classes.map(c => [c])); } return say(`«${c}» نام کی کلاس نہیں ہے۔`, db.classes.map(c => [c])); }
    return must ? need('cls', 'کون سی کلاس؟', db.classes.map(c => [c])) : '';
  }
  const donorOf = a => String(a.desc || '').split(' – ')[0].replace(/\(.*|\d{4}-\d{2}/g, '').trim();
  const byDonor = (l, name) => { const m = match(l.map(a => ({ a, name: donorOf(a) || a.name || '' })), name); return m.hit.map(h => h.a); };
  const expenses = () => [...db.accounts.filter(a => a.kind === 'Expense').map(a => ({ amount: num(a.amount), date: String(a.date || ''), via: a.via, text: norm(a.type + ' ' + a.desc) })), ...db.expenses.map(e => ({ amount: num(e.a), date: String(e.d || ''), text: norm(e.c) }))];
  const incomes = () => db.accounts.filter(a => a.kind === 'Income');
  const headText = k => headOf(k)?.[3] || new RegExp(norm(k).replace(/[^\p{L}\d ]/gu, '.'), 'u');
  const fundLeft = k => { const [type, , rx] = FUNDS[k], i = sum(incomes().filter(a => a.type === type)), o = sum(expenses().filter(e => rx.test(e.text))); return { i, o, left: i - o }; };
  const newRec = (kind, o) => ({ action: 'add', table: 'accounts', data: { kind, ...o } });
  const when = p => p === date ? 'آج' : p === month ? 'اس مہینے' : 'اب تک';
  const paid = t => db.salaries.find(r => eqName(r.name, t.name) && r.month === month && r.status === 'Paid');

  const ACTS = {
    hello: () => say('وعلیکم السلام! میں جی ٹیک اے آئی ہوں، آپ کے مدرسے کا معاون۔ فرمائیے، کیا کرنا ہے؟', HELP),
    fine: () => say('الحمد للہ، بالکل ٹھیک۔ فرمائیے، مدرسے کا کیا کام کرنا ہے؟'),
    thanks: () => say('جزاک اللہ۔ اور کوئی کام ہو تو بتائیے۔'),
    help: () => say('آپ اپنے الفاظ میں بولیں یا لکھیں، مثلاً:', HELP),
    // ---- safhe ----
    open() {
      const p = PAGES[s.page]; if (!p) return need('page', 'کون سا صفحہ کھولوں؟ مثلاً طلبہ، فیس، حاضری، رزلٹ یا اکاؤنٹس۔');
      if (p[0] === 'trial') return ACTS.trial();
      if (!p[0]) return missing(p);
      return { type: 'answer', text: `${p[1]} کا صفحہ کھول دیا۔`, actions: [{ type: 'go', page: p[0] }] };
    },
    close() { const p = PAGES[s.page]; return { type: 'answer', text: `${p ? p[1] + ' ' : ''}بند کر دیا۔ آپ ڈیش بورڈ پر ہیں۔`, actions: [{ type: 'go', page: 'home' }] }; },
    trial() {
      see('accounts'); const g = {}; for (const a of incomes()) (g[TYPE_UR[a.type] || a.type] ||= [0, 0])[0] += num(a.amount);
      for (const a of db.accounts.filter(a => a.kind === 'Expense')) (g[(TYPE_UR[a.type] || a.type) + ' (خرچ)'] ||= [0, 0])[1] += num(a.amount);
      for (const e of db.expenses) (g[e.c + ' (خرچ)'] ||= [0, 0])[1] += num(e.a);
      const sal = sum(db.salaries.filter(r => r.status === 'Paid').map(r => ({ amount: r.total }))); if (sal) g['تنخواہیں (خرچ)'] = [0, sal];
      const v = Object.values(g), i = v.reduce((a, r) => a + r[0], 0), o = v.reduce((a, r) => a + r[1], 0);
      return say(`ٹرائل بیلنس: کل آمدن ${rs(i)}، کل خرچ ${rs(o)}، باقی ${rs(i - o)}۔`, [['مد', 'آمدن', 'خرچ'], ...Object.entries(g).map(([k, r]) => [k, r[0] ? rs(r[0]) : '-', r[1] ? rs(r[1]) : '-'])]);
    },
    report() {
      const p = PAGES[s.page] || PAGES['رپورٹ'], k = s.page, inM = d => String(d || '').startsWith(month);
      if (p[0] === 'trial') return ACTS.trial(); if (!p[0]) return missing(p, true);
      const go = { actions: [] };
      if (k === 'حاضری') { see('satt'); const l = db.satt.filter(r => r.date === date && (!s.cls || r.cls === s.cls)), c = z => l.filter(r => r.status === z).length, m = db.satt.filter(r => inM(r.date) && (!s.cls || r.cls === s.cls));
        return say(`${s.cls ? s.cls + ': ' : ''}${l.length ? `آج حاضر ${c('Present')}، غیر حاضر ${c('Absent')}، لیٹ ${c('Late')}، چھٹی پر ${c('Leave')}۔` : 'آج کی حاضری ابھی نہیں لگی۔'}`, (s.cls ? [s.cls] : db.classes).map(z => { const r = m.filter(y => y.cls === z); return [z, `اس مہینے حاضر ${r.filter(y => y.status === 'Present').length}`, `غیر حاضر ${r.filter(y => y.status === 'Absent').length}`]; })); }
      if (k === 'فیس') return ACTS.feedue();
      if (k === 'رسید') { see('accounts'); const l = incomes().filter(a => a.rec); return say(`کل ${l.length} رسیدیں، مجموعی رقم ${rs(sum(l))}۔`, l.slice(0, 15).map(a => [a.rec, a.date, TYPE_UR[a.type] || a.type, a.desc || '', rs(a.amount)])); }
      if (k === 'تنخواہ') { see('salaries'); const l = db.salaries.filter(r => r.month === month && r.status === 'Paid'); return say(`اس مہینے ${l.length} تنخواہیں ادا ہوئیں، کل ${rs(l.reduce((a, r) => a + num(r.total), 0))}۔`, l.map(r => [r.name, rs(r.total)])); }
      if (k === 'رزلٹ') { see('results'); return say(`کل ${db.results.length} رزلٹ درج ہیں۔`, db.results.slice(0, 20).map(r => { const g = r.subs.reduce((a, y) => a + num(y[1]), 0), m = r.subs.reduce((a, y) => a + num(y[2]), 0); return [stu(r.sid)?.name || '-', r.exam, `${g}/${m}`]; })); }
      if (k === 'داخلہ' || k === 'طلبہ' || k === 'طالب') { see('students'); const l = db.students.filter(r => inM(r.date)); return say(`کل ${db.students.length} طلبہ ہیں، اس مہینے ${l.length} نئے داخلے ہوئے۔`, db.classes.map(c => [c, `${db.students.filter(r => r.cls === c).length} طلبہ`])); }
      if (k === 'کلاس') { see('classes'); return say(`کل ${db.classes.length} کلاسیں ہیں۔`, db.classes.map(c => [c, `${db.students.filter(r => r.cls === c).length} طلبہ`, db.teachers.filter(r => r.c === c).map(r => r.name).join('، ') || '-'])); }
      if (k === 'اساتذہ' || k === 'استاد') { see('teachers'); return say(`کل ${db.teachers.length} اساتذہ ہیں۔`, db.teachers.map(r => [r.name, r.c || '-', ...(r.s ? [rs(r.s)] : [])])); }
      if (k === 'ہومورک') { see('homework'); return say(`کل ${db.homework.length} ہوم ورک درج ہیں۔`, db.homework.slice(0, 20).map(r => [r.c, r.d, r.due || ''])); }
      if (k === 'چھٹی') { see('leaves'); const p2 = db.leaves.filter(r => r.st === 'Pending'); return say(`کل ${db.leaves.length} چھٹیاں درج ہیں، ${p2.length} منظوری کی منتظر ہیں۔`, db.leaves.slice(0, 20).map(r => [r.p, r.from || '', r.st === 'Pending' ? 'زیر التواء' : 'منظور'])); }
      if (k === 'اعلان') { see('notices'); return say(`کل ${db.notices.length} اعلانات ہیں۔`, db.notices.slice(0, 15).map(r => [r.date || '', r.title])); }
      if (k === 'پروجیکٹ') { see('works'); return say(`کل ${db.works.length} پروجیکٹ ہیں۔`, db.works.map(r => [r.t, `${r.p || 0}% مکمل`, rs(r.co)])); }
      if (k === 'بیکاپ' || k === 'سیٹنگ') return say('بیک اپ روزانہ خود بنتا ہے۔ ڈاؤن لوڈ یا بحالی کے لیے مہتمم صاحب «Users» صفحہ کھولیں۔', null, { actions: rank(me.role) >= 70 ? [{ type: 'go', page: 'users' }] : [] });
      return ACTS.balance({ period: month, title: 'اس مہینے کی رپورٹ', go });
    },
    // ---- sawal ----
    balance(o = {}) {
      see('accounts'); const p = o.period ?? s.period ?? '', i = sum(incomes().filter(a => String(a.date || '').startsWith(p))), e = sum(expenses().filter(a => a.date.startsWith(p))), sal = sum(db.salaries.filter(r => r.status === 'Paid' && String(r.month || '').startsWith(p.slice(0, 7)) && p.length < 10).map(r => ({ amount: r.total }))), w = when(p);
      if (s.only === 'out') return say(`${w} کل خرچ ${rs(e)} ہوا${sal ? `، تنخواہیں ${rs(sal)} الگ ہیں` : ''}۔`);
      if (s.only === 'in') return say(`${w} کل آمدن ${rs(i)} ہوئی۔`);
      const all = sum(incomes()) - sum(expenses()) - sum(db.salaries.filter(r => r.status === 'Paid').map(r => ({ amount: r.total })));
      return say(`${o.title || w + ' کا حساب'}: آمدن ${rs(i)}، خرچ ${rs(e)}${sal ? `، تنخواہیں ${rs(sal)}` : ''}، باقی ${rs(i - e - sal)}۔${p ? ` اب تک کا کل بیلنس ${rs(all)} ہے۔` : ''}`);
    },
    cashbank() {
      see('accounts'); const K = t => sum(db.khata.filter(r => r.type === t)), b = l => sum(l.filter(a => a.via === 'bank')), c = l => sum(l.filter(a => a.via !== 'bank')), I = incomes(), E = expenses();
      const bank = b(I) - b(E) + K('bank_jama') - K('bank_nikasi'), cash = c(I) - c(E) - sum(db.salaries.filter(r => r.status === 'Paid').map(r => ({ amount: r.total }))) - K('bank_jama') + K('bank_nikasi') + K('qarz_liya') - K('qarz_diya') - K('qarz_wapas_kiya') + K('qarz_wapas_mila') - K('peshgi') + K('peshgi_wapas');
      return say(`درج شدہ حساب کے مطابق بینک میں ${rs(bank)} اور نقد ${rs(cash)} ہیں۔`);
    },
    fund() { see('accounts'); const r = fundLeft(s.fund), n = FUNDS[s.fund][1]; return say(`${n} فنڈ میں ${rs(r.left)} باقی ہیں۔ کل ${rs(r.i)} آئے اور ${rs(r.o)} خرچ ہوئے۔`); },
    donor() {
      see('accounts'); const l = byDonor(incomes().filter(a => String(a.date || '').startsWith(s.period || '')), s.name).filter(a => !s.fund || a.type === FUNDS[s.fund][0]);
      return say(l.length ? `${NAME(s.name)} نے ${s.period ? when(s.period) : 'اب تک'} ${l.length} دفعہ میں کل ${rs(sum(l))} دیے ہیں۔` : `${NAME(s.name)} کے نام پر ابھی کوئی رقم درج نہیں ہے۔`, l.slice(0, 15).map(a => [a.date, TYPE_UR[a.type] || a.type, rs(a.amount)]));
    },
    came() { see('accounts'); const rx = headText(s.head), l = incomes().filter(a => String(a.date || '').startsWith(s.period || '') && rx.test(norm(a.desc))); return say(`${s.head} کی مد میں ${when(s.period)} کل ${rs(sum(l))} آئے ہیں۔`); },
    spent() { see('accounts'); const rx = headText(s.head), l = expenses().filter(a => a.date.startsWith(s.period || '') && rx.test(a.text)); return say(`${s.head} پر ${when(s.period)} کل ${rs(sum(l))} خرچ ہوئے ہیں۔`); },
    minus() { see('accounts'); const e = sum(expenses().filter(a => headText(s.head).test(a.text))); return say(`${s.head} کا اب تک کا خرچ ${rs(e)} ہے۔ ${rs(s.amount)} میں سے نکال کر ${rs(s.amount - e)} بچتے ہیں۔`); },
    calc() { const { op, a, b } = s; if (op === '/' && !b) return say('صفر پر تقسیم نہیں ہو سکتی۔'); const r = Math.round((op === '/' ? a / b : op === '*' ? a * b : op === '-' ? a - b : a + b) * 100) / 100; return say(op === '/' ? `${rs(a)} کے ${b} حصے کریں تو ہر حصہ ${rs(r)} بنتا ہے۔` : `جواب ${r.toLocaleString('en-US')} ہے۔`); },
    khatashow() {
      see('khata'); const T = s.kind === 'peshgi' ? ['peshgi', 'peshgi_wapas'] : ['qarz_liya', 'qarz_wapas_kiya', 'qarz_diya', 'qarz_wapas_mila'], l = (s.name ? byDonor(db.khata, s.name) : db.khata).filter(r => T.includes(r.type)), K = t => sum(l.filter(r => r.type === t));
      return say(s.kind === 'peshgi' ? `پیشگی ${rs(K('peshgi'))} دی، ${rs(K('peshgi_wapas'))} واپس ملی، ${rs(K('peshgi') - K('peshgi_wapas'))} باقی ہے۔` : `ہم پر ${rs(K('qarz_liya') - K('qarz_wapas_kiya'))} قرض باقی ہے، اور ہمارے ${rs(K('qarz_diya') - K('qarz_wapas_mila'))} دوسروں پر باقی ہیں۔`, l.slice(0, 15).map(r => [r.date, KHATA[r.type], r.name, rs(r.amount)]));
    },
    count() { see(s.t); if (s.t === 'teachers') return say(`کل ${db.teachers.length} اساتذہ ہیں۔`); const c = klass(false); return say(`${c ? c + ' کلاس' : 'مدرسے'} میں ${db.students.filter(r => !c || r.cls === c).length} بچے ہیں۔`); },
    // ---- fees ----
    feedue() {
      see('accounts'); const c = s.cls || s.clsAsk ? klass() : '', l = db.students.filter(r => !r.free && num(r.fee) > 0 && !feePaid(db, r.id, month) && (!c || r.cls === c));
      return say(l.length ? `${c ? c + ' کلاس میں ' : ''}اس مہینے ${l.length} طلبہ کی فیس باقی ہے، کل ${rs(l.reduce((a, r) => a + num(r.fee), 0))}۔` : `${c ? c + ' کلاس میں ' : ''}اس مہینے کسی کی فیس باقی نہیں۔`, l.map(r => [r.roll || '-', r.name, r.cls || '', rs(r.fee)]));
    },
    feestatus() {
      see('accounts'); const { r } = person(['students']); if (r.free) return say(`${r.name} مفت تعلیم والے ہیں، فیس معاف ہے۔`);
      if (feePaid(db, r.id, month)) return say(`${r.name} کی اس مہینے کی فیس جمع ہو چکی ہے۔ کچھ باقی نہیں۔`);
      return say(num(r.fee) ? `${r.name} کی اس مہینے کی ${rs(r.fee)} فیس باقی ہے۔ جمع کرنی ہو تو کہیے «${r.name} کی فیس جمع کرو»۔` : `${r.name} کی ماہانہ فیس ابھی مقرر نہیں ہے۔`);
    },
    payfee() {
      can('accounts'); const { r } = person(['students'], { ask: 'کس طالب علم کی فیس؟ نام بتائیے۔' }); if (r.free) return say(`${r.name} مفت تعلیم والے ہیں، ان کی فیس معاف ہے۔`);
      if (feePaid(db, r.id, month)) return say(`${r.name} کی اس مہینے کی فیس پہلے سے جمع ہے۔`);
      const amount = s.amount || num(r.fee); if (!amount) return need('amount', `${r.name} کی کتنی فیس جمع کروں؟`);
      return propose([newRec('Income', { type: 'Fees', amount, sid: r.id, ...(s.via ? { via: s.via } : {}) })], `فیس: ${r.name}${r.father ? ' ولد ' + r.father : ''}، ${rs(amount)}${num(r.fee) && amount !== num(r.fee) ? ` (مقرر فیس ${rs(r.fee)} ہے)` : ''}۔`);
    },
    receipt() {
      see('accounts'); let l = incomes().filter(a => a.rec);
      if (s.fee || (s.name && !byDonor(l, s.name).length && match(db.students, s.name).hit.length)) { const { r } = person(['students']); l = l.filter(a => String(a.sid) === String(r.id)); if (!l.length) return say(`${r.name} کی کوئی فیس رسید ابھی نہیں بنی۔`); }
      else if (s.name) l = byDonor(l, s.name);
      if (!l.length) return say(`${s.name ? NAME(s.name) + ' کی ' : ''}کوئی رسید نہیں ملی۔`);
      const a = l.reduce((m, y) => String(y.date) + String(y.rec) > String(m.date) + String(m.rec) ? y : m);
      return { type: 'answer', text: `رسید ${a.rec}: ${donorOf(a)}، ${rs(a.amount)}۔`, actions: [{ type: 'receipt', id: a.id }] };
    },
    // ---- raqam aana / jana ----
    money() {
      can('accounts'); if (s.many) return say('ایک جملے میں ایک ہی رقم بتائیے، تاکہ غلطی نہ ہو۔');
      if (!s.side) return need('side', s.name ? `${NAME(s.name)} نے رقم دی ہے یا آپ نے انہیں دی ہے؟` : s.amount ? `${rs(s.amount)}: یہ آمدن ہے یا خرچ؟` : `${s.head || 'یہ رقم'}: آمدن ہے یا خرچ؟`);
      if (s.side === 'in') {
        if (!s.amount) return need('amount', `${s.name ? NAME(s.name) + ' نے ' : ''}کتنی رقم دی؟`);
        if (!s.fund && !s.head) return need('fund', `${rs(s.amount)} کس مد میں لکھوں؟ زکوٰۃ، صدقہ، فطرہ، فدیہ، عطیہ یا چندہ؟`);
        if (!s.name && !s.anon) return need('donor', `${rs(s.amount)} کس نے دیے؟ نام بتائیے، یا کہیے «نامعلوم»۔`);
        const type = s.fund ? FUNDS[s.fund][0] : 'General Chanda', who = s.name ? cap(NAME(s.name)) : 'نامعلوم';
        return propose([newRec('Income', { type, amount: s.amount, desc: [who, s.head].filter(Boolean).join(' – '), via: s.via || '' })], `آمدن: ${who} کی طرف سے ${rs(s.amount)}، مد ${[s.fund && FUNDS[s.fund][1], s.head].filter(Boolean).join('، ')}${s.via ? '، بینک میں' : ''}۔`);
      }
      const item = s.head || s.item;
      if (!s.amount) return need('amount', `${item ? item + ' پر ' : ''}کتنی رقم خرچ ہوئی؟`);
      if (!item) return need('head', `${rs(s.amount)} کس چیز پر خرچ ہوئے؟`);
      let warn = '';
      if (s.from) { const l = fundLeft(s.from), n = FUNDS[s.from][1]; if (l.left < s.amount) warn = `\n⚠ ${n} فنڈ میں صرف ${rs(l.left)} ہیں۔`; if (['زکوت', 'فطرہ', 'فدیہ'].includes(s.from) && !s.needy) warn += `\n⚠ ${n} کی رقم صرف مستحق افراد پر خرچ ہوتی ہے۔`; }
      const type = headOf(s.head)?.[1] || 'Other';
      return propose([newRec('Expense', { type, amount: s.amount, desc: (s.from ? FUNDS[s.from][1] + ' فنڈ – ' : '') + cap(item) + (s.needy ? ' (مستحق طلبہ)' : ''), via: s.via || '' })], `خرچ: ${cap(item)}، ${rs(s.amount)}${s.from ? `، ${FUNDS[s.from][1]} فنڈ سے` : ''}${s.via ? '، بینک سے' : ''}۔${warn}`);
    },
    payperson() {
      if (!s.kind) return need('kind', `${NAME(s.name)} کو کس مد میں رقم دینی ہے: تنخواہ، پیشگی یا قرض؟`);
      f = s.kind === 'salary' ? { act: 'paysalary', s: { name: s.name, amount: s.amount } } : { act: 'khata', s: { name: s.name, amount: s.amount, kind: s.kind } }; return handleFrame();
    },
    split() {
      const each = Math.round(s.amount / s.heads.length * 100) / 100, uniq = [...new Set(s.heads)], same = uniq.length === 1, line = same ? `دونوں مد ایک ہی ہیں (${uniq[0]})، اس لیے پورے ${rs(s.amount)} اسی میں جائیں گے۔` : `${s.heads.join(' اور ')} میں ہر ایک کو ${rs(each)} ملیں گے۔`;
      if (!s.side) return need('side', `${line} یہ آمدن لکھوں یا خرچ؟`);
      can('accounts'); return propose(uniq.map(h => { const amount = same ? s.amount : each; return s.side === 'out' ? newRec('Expense', { type: headOf(h)?.[1] || 'Other', amount, desc: h }) : newRec('Income', { type: 'General Chanda', amount, desc: 'نامعلوم – ' + h }); }), `${s.side === 'out' ? 'خرچ' : 'آمدن'}: ${line}`);
    },
    halves() {
      can('accounts'); if (!s.name) return need('donor', 'یہ رقم کس نے دی؟ نام بتائیے۔');
      const uniq = [...new Set(s.heads)], half = s.amount / 2, who = cap(NAME(s.name)), old = byDonor(incomes(), s.name).find(a => num(a.amount) === s.amount && a.type !== 'Fees'), type = s.fund ? FUNDS[s.fund][0] : old?.type || 'General Chanda';
      const ch = uniq.map(h => newRec('Income', { type, amount: uniq.length > 1 ? half : s.amount, desc: `${who} – ${h}` })); if (old) ch.unshift({ action: 'delete', table: 'accounts', id: String(old.id) });
      return propose(ch, `${who} کے ${rs(s.amount)}: ${uniq.length > 1 ? uniq.map(h => `${h} میں ${rs(half)}`).join('، ') : `پورے ${uniq[0]} میں`}۔${old ? ` پرانی انٹری (${old.date}) کی جگہ یہ لکھی جائے گی۔` : ''}`);
    },
    fixlast() {
      can('accounts'); if (!s.name) return need('donor', 'کس کی رقم درست کرنی ہے؟ نام بتائیے۔');
      const l = byDonor(db.accounts, s.name).filter(a => s.old === undefined || num(a.amount) === s.old); if (!l.length) return say(`${NAME(s.name)} کے نام پر کوئی رقم درج نہیں ہے، اس لیے درستی نہیں ہو سکتی۔ نئی انٹری لکھنی ہو تو بتائیے۔`);
      if (!s.amount) return need('amount', `${NAME(s.name)} کی آخری رقم ${rs(l[0].amount)} ہے۔ درست رقم کتنی ہے؟`);
      const a = l.reduce((m, y) => String(y.date) > String(m.date) ? y : m); if (num(a.amount) === s.amount) return say(`یہ رقم پہلے سے ${rs(s.amount)} ہی درج ہے۔`);
      return propose([{ action: 'update', table: 'accounts', id: String(a.id), data: { amount: s.amount } }], `درستی: ${donorOf(a)}، ${TYPE_UR[a.type] || a.type} (${a.date})، ${rs(a.amount)} کی جگہ ${rs(s.amount)}۔`);
    },
    delentry() {
      can('accounts'); let l = s.id !== undefined ? db.accounts.filter(a => String(a.id) === String(s.id)) : s.name ? byDonor(db.accounts, s.name) : db.accounts;
      if (s.old !== undefined) l = l.filter(a => num(a.amount) === s.old); if (s.fund) l = l.filter(a => a.type === FUNDS[s.fund][0]);
      if (!l.length) return say(`${s.name ? NAME(s.name) + ' کی ' : ''}${s.old ? rs(s.old) + ' والی ' : ''}کوئی انٹری نہیں ملی، اس لیے کچھ حذف نہیں ہوا۔`);
      if (s.old === undefined && s.id === undefined) l = l.slice(0, 1);
      if (l.length > 1) return need('pick', `ایسی ${l.length} انٹریاں ہیں۔ کون سی حذف کروں؟ نمبر بتائیے۔`, l.slice(0, 15).map((a, i) => [String(i + 1), a.date, TYPE_UR[a.type] || a.type, a.desc || '', rs(a.amount)]), { opts: l.slice(0, 15).map(a => ({ id: a.id })) });
      const a = l[0]; return propose([{ action: 'delete', table: 'accounts', id: String(a.id) }], `حذف: ${donorOf(a) || TYPE_UR[a.type] || a.type}، ${TYPE_UR[a.type] || a.type}، ${rs(a.amount)} (${a.date})۔`);
    },
    khata() {
      can('khata'); if (!s.kind) return need('khkind', 'قرض لیا ہے یا دیا ہے؟'); if (!s.name) return need('donor', 'کس کا نام لکھوں؟'); if (!s.amount) return need('amount', `${s.kind.startsWith('bank') ? '' : NAME(s.name) + ': '}کتنی رقم؟`);
      let n = cap(NAME(s.name)); if (s.kind.startsWith('peshgi')) { const m = match(db.teachers, s.name).hit; if (m.length === 1) n = m[0].name; }
      return propose([{ action: 'add', table: 'khata', data: { type: s.kind, name: n, amount: s.amount } }], `${KHATA[s.kind]}: ${s.kind.startsWith('bank') ? '' : n + '، '}${rs(s.amount)}۔`);
    },
    // ---- tankhwah ----
    salaryshow() { see('salaries'); const { r } = person(['teachers']); return say(num(r.s) ? `${r.name} کی ماہانہ تنخواہ ${rs(r.s)} ہے۔ اس مہینے کی ${paid(r) ? 'ادا ہو چکی ہے' : 'ابھی باقی ہے'}۔` : `${r.name} کی تنخواہ ابھی مقرر نہیں ہے۔`); },
    salarydue() { see('salaries'); const l = db.teachers.filter(t => !paid(t)); return say(l.length ? `اس مہینے ${l.length} اساتذہ کی تنخواہ باقی ہے۔` : 'اس مہینے سب اساتذہ کی تنخواہ ادا ہو چکی ہے۔', l.map(t => [t.name, num(t.s) ? rs(t.s) : 'مقرر نہیں'])); },
    setsalary() { can('teachers'); const { r } = person(['teachers']); if (!s.amount) return need('amount', `${r.name} کی تنخواہ کتنی مقرر کروں؟`); if (num(r.s) === s.amount) return say(`${r.name} کی تنخواہ پہلے سے ${rs(s.amount)} ہے۔`); return propose([{ action: 'update', table: 'teachers', id: String(r.id), data: { s: s.amount } }], `${r.name} کی ماہانہ تنخواہ ${rs(s.amount)} مقرر${num(r.s) ? ` (پہلے ${rs(r.s)} تھی)` : ''}۔`); },
    paysalary() { can('salaries'); const { r } = person(['teachers'], { ask: 'کس استاد کی تنخواہ؟ نام بتائیے۔' }); const amount = s.amount || num(r.s); if (!amount) return need('amount', `${r.name} کو کتنی تنخواہ دی؟`); return propose([{ action: 'add', table: 'salaries', data: { name: r.name, month, total: amount, status: 'Paid' } }], `تنخواہ: ${r.name}، اس مہینے کی ${rs(amount)}${paid(r) ? '۔ ⚠ اس مہینے کی تنخواہ پہلے سے درج ہے' : ''}۔`); },
    // ---- dakhla aur tafseel ----
    admit() {
      can('students');
      if (!s.name?.length) return need('name', 'بچے کا نام کیا ہے؟');
      const full = cap(NAME(s.name)), old = match(db.students, s.name).hit;
      if (s.father === undefined) return need('father', `${full} کے والد کا نام؟${old.length ? ` (اس نام کے ${old.length} طالب علم پہلے سے ہیں)` : ''}`);
      if (s.age === undefined) return need('age', 'عمر کتنی ہے؟'); if (!s.cls && s.clsAsk) { const c = s.clsAsk; s.clsAsk = ''; return need('cls', `«${c}» نام کی کلاس نہیں ہے۔ ان میں سے کون سی کلاس؟`, db.classes.map(c => [c])); }
      if (s.cls === undefined || s.cls === null) return need('cls', 'کس کلاس میں داخلہ کروں؟', db.classes.map(c => [c]));
      if (s.phone === undefined) return need('phone', 'سرپرست کا فون نمبر؟ (نہ ہو تو کہیے «چھوڑ دو»)'); if (s.addr === undefined) return need('addr', 'پتہ؟ (نہ ہو تو کہیے «چھوڑ دو»)'); if (s.fee === undefined) return need('fee', 'ماہانہ فیس کتنی؟ (معاف ہو تو کہیے «مفت»)');
      return propose([{ action: 'add', table: 'students', data: { name: full, father: s.father, age: String(s.age), cls: s.cls, phone: s.phone, addr: s.addr, fee: s.fee, free: !s.fee } }], `نیا داخلہ: ${full}${s.father ? ' ولد ' + s.father : ''}${s.age ? `، عمر ${s.age} سال` : ''}${s.cls ? `، کلاس ${s.cls}` : ''}، ${s.fee ? 'فیس ' + rs(s.fee) : 'فیس معاف'}۔`);
    },
    setfield() {
      const F = { father: 'والد کا نام', age: 'عمر', addr: 'پتہ', phone: 'فون نمبر', cls: 'کلاس', fee: 'ماہانہ فیس', free: 'مفت تعلیم' }[s.field]; can('students');
      const { r, t } = person(s.field === 'phone' ? ['students', 'teachers'] : ['students']);
      if (s.field === 'cls' && !s.value) { s.cls = s.value; s.value = klass(); }
      if (s.value === undefined) return need(s.field === 'father' ? 'father' : s.field, `${r.name} ${s.field === 'fee' ? 'کی ماہانہ فیس کتنی رکھوں؟' : s.field === 'age' ? 'کی عمر کتنی ہے؟' : s.field === 'phone' ? 'کا نیا فون نمبر بتائیے۔' : s.field === 'addr' ? 'کا پتہ بتائیے۔' : `کے ${F} بتائیے۔`}`);
      if (t === 'teachers') { can('teachers'); return propose([{ action: 'update', table: 'teachers', id: String(r.id), data: { ct: s.value } }], `${r.name} کا فون نمبر ${s.value}۔`); }
      const data = s.field === 'free' ? { free: true, fee: 0 } : s.field === 'fee' ? { fee: num(s.value), free: !num(s.value) } : { [s.field]: s.value };
      if (Object.entries(data).every(([k, v]) => String(r[k] ?? (k === 'free' ? false : '')) === String(v))) return say(`${r.name} کا یہ ریکارڈ پہلے سے اسی طرح درج ہے۔`);
      return propose([{ action: 'update', table: 'students', id: String(r.id), data }], s.field === 'free' ? `${r.name} کو مفت تعلیم والا کیا جائے گا، فیس معاف۔` : `${r.name}: ${F} ${s.field === 'fee' ? rs(s.value) : s.field === 'age' ? s.value + ' سال' : s.value}${s.field === 'cls' && r.cls ? ` (پہلے ${r.cls})` : ''}۔`);
    },
    person() {
      see('students'); const { r, t } = person(['students', 'teachers']);
      if (s.field) { const v = { 'فون': t === 'teachers' ? r.ct : r.phone, 'پتہ': r.addr, AGE: r.age, 'والد': r.father }[s.field], l = { 'فون': 'کا فون نمبر', 'پتہ': 'کا پتہ', AGE: 'کی عمر', 'والد': 'کے والد کا نام' }[s.field]; return say(v ? `${r.name} ${l} ${v} ہے۔` : `${r.name} ${l} ابھی درج نہیں ہے۔`); }
      if (t === 'teachers') return say(`استاد ${r.name}:`, [['کلاس', r.c || '-'], ['فون', r.ct || '-'], ['تعلیم', r.q || '-'], ...(r.s ? [['تنخواہ', rs(r.s)]] : [])]);
      return say(`${r.name}، ${r.cls || 'کلاس درج نہیں'}:`, [['رول نمبر', r.roll || '-'], ['والد', r.father || '-'], ['عمر', String(r.age || '-')], ['کلاس', r.cls || '-'], ['فون', r.phone || '-'], ['پتہ', r.addr || '-'], ...(me.role === 'teacher' ? [] : [['فیس', r.free ? 'مفت' : rs(r.fee)]])]);
    },
    remove() { const { r, t } = person(s.teacher ? ['teachers', 'students'] : ['students', 'teachers'], { ask: 'کس کا نام ہٹانا ہے؟' }); can(t); return propose([{ action: 'delete', table: t, id: String(r.id) }], `حذف: ${t === 'teachers' ? 'استاد' : 'طالب علم'} ${r.name}${r.roll ? ` (${r.roll})` : ''} کا پورا نام فہرست سے ہٹ جائے گا۔`); },
    // ---- ustad aur class ----
    newteacher() { can('teachers'); if (!s.name?.length) return need('name', 'نئے استاد کا نام کیا ہے؟'); const n = cap(NAME(s.name)), old = db.teachers.some(t => eqName(t.name, n)); if (old) return say(`${n} پہلے سے اساتذہ میں شامل ہیں۔`); return propose([{ action: 'add', table: 'teachers', data: { name: n, c: s.cls || '', s: s.salary || 0, j: date } }], `نئے استاد: ${n}${s.cls ? `، کلاس ${s.cls}` : ''}${s.salary ? `، تنخواہ ${rs(s.salary)}` : ''}۔`); },
    assign() { can('teachers'); const { r, t } = person(['teachers', 'students']), c = klass(); if (t === 'students') { f = { act: 'setfield', s: { ...s, field: 'cls', value: c } }; return handleFrame(); } if (r.c === c) return say(`${r.name} کے پاس پہلے سے ${c} کلاس ہے۔`); return propose([{ action: 'update', table: 'teachers', id: String(r.id), data: { c } }], `${r.name} کو ${c} کلاس دی جائے گی${r.c ? ` (پہلے ${r.c})` : ''}۔`); },
    newclass() { can('classes'); const n = cap(String(s.name || '').trim()); if (!n) return need('clsname', 'نئی کلاس کا نام کیا ہے؟'); if (db.classes.some(c => light(c) === light(n))) return say(`${n} کلاس پہلے سے موجود ہے۔`); return propose([{ action: 'add', table: 'classes', data: { name: n } }], `نئی کلاس: ${n}۔`); },
    delclass() { can('classes'); const c = klass(), n = db.students.filter(r => r.cls === c).length; return propose([{ action: 'delete', table: 'classes', id: c }], `حذف: ${c} کلاس۔${n ? ` ⚠ اس میں ${n} طلبہ ہیں۔` : ''}`); },
    // ---- hazri ----
    att() {
      const d2 = s.past ? dayAt(-1) : date, one = person(['students', 'teachers'], { ask: 'کس کی حاضری لگاؤں؟ نام یا کلاس بتائیے۔' }), list = [one];
      for (const w of s.more || []) { const m = match(db.students, w).hit; if (m.length !== 1) return say(`«${NAME(w)}» کا نام واضح نہیں۔ ان کی حاضری الگ بتائیے۔`); list.push({ r: m[0], t: 'students' }); }
      const todo = list.filter(({ r, t }) => !(t === 'teachers' ? db.tatt.some(z => String(z.tid) === String(r.id) && z.date === d2 && z.status === s.status) : db.satt.some(z => String(z.sid) === String(r.id) && z.date === d2 && z.status === s.status)));
      list.forEach(({ t }) => can(t === 'teachers' ? 'tatt' : 'satt')); if (!todo.length) return say(`${list.map(z => z.r.name).join('، ')}: ${STATUS[s.status]} پہلے سے لگی ہوئی ہے۔`);
      return propose(todo.map(({ r, t }) => ({ action: 'add', table: t === 'teachers' ? 'tatt' : 'satt', data: { [t === 'teachers' ? 'tid' : 'sid']: r.id, status: s.status, date: d2 } })), `${todo.map(z => z.r.name).join('، ')}: ${s.past ? 'کل' : 'آج'} ${STATUS[s.status]}۔`);
    },
    attall() {
      if (s.t === 'teachers') { can('tatt'); const l = db.teachers.filter(t => !db.tatt.some(z => String(z.tid) === String(t.id) && z.date === date && z.status === s.status)); if (!l.length) return say(`سب اساتذہ پہلے سے ${STATUS[s.status]} لگے ہوئے ہیں۔`); return propose(l.map(t => ({ action: 'add', table: 'tatt', data: { tid: t.id, status: s.status } })), `آج ${l.length} اساتذہ ${STATUS[s.status]}۔`); }
      can('satt'); const c = s.cls || s.clsAsk ? klass() : '', all = db.students.filter(r => !c || r.cls === c); if (!all.length) return say(`${c || 'مدرسے'} میں ابھی کوئی طالب علم نہیں ہے۔`);
      const out = []; for (const w of s.except || []) { const m = match(all, w).hit; if (m.length === 1) { out.push(m[0]); continue; } const o = match(db.students, w).hit[0]; return say(m.length ? `«${NAME(w)}» نام کے ایک سے زیادہ بچے ہیں۔ پورا نام بتائیے۔` : o ? `${o.name} ${c} کلاس میں نہیں، ${o.cls || 'کسی اور'} کلاس میں ہیں۔ درست نام بتائیے۔` : `«${NAME(w)}» ${c} کلاس میں نہیں ملے۔ درست نام بتائیے۔`); }
      const st = r => out.includes(r) ? 'Absent' : s.status, marked = r => db.satt.find(z => String(z.sid) === String(r.id) && z.date === date);
      const l = all.filter(r => { const m = marked(r); return m ? m.status !== st(r) && (out.includes(r) || s.except.length) : true; });
      if (!l.length) return say(`${c || 'سب'} کی آج کی حاضری پہلے سے لگی ہوئی ہے۔`); if (l.length > 200) return say('ایک وقت میں ایک کلاس کی حاضری لگائیے۔ کون سی کلاس؟');
      const p = l.filter(r => !out.includes(r)).length;
      return propose(l.map(r => ({ action: 'add', table: 'satt', data: { sid: r.id, status: st(r) } })), `${c ? c + ' کلاس' : 'تمام طلبہ'}: ${p} ${STATUS[s.status]}${out.length ? `، غیر حاضر: ${out.map(r => r.name).join('، ')}` : ''}۔`);
    },
    fixatt() { can('satt'); const { r } = person(['students']), m = db.satt.find(z => String(z.sid) === String(r.id) && z.date === date); if (!s.status) return need('status', `${r.name} کی آج کی حاضری ${m ? `«${STATUS[m.status]}» لگی ہے` : 'ابھی نہیں لگی'}۔ درست کیا ہے: حاضر، غیر حاضر، لیٹ یا چھٹی؟`); f = { act: 'att', s: { ...s, more: [] } }; return handleFrame(); },
    showatt() { see('satt'); const { r } = person(['students']), l = db.satt.filter(z => String(z.sid) === String(r.id)), c = z => l.filter(y => y.status === z).length; return say(l.length ? `${r.name}: کل حاضر ${c('Present')}، غیر حاضر ${c('Absent')}، لیٹ ${c('Late')}، چھٹی ${c('Leave')}۔` : `${r.name} کی ابھی کوئی حاضری درج نہیں ہے۔`, l.sort((a, b) => a.date < b.date ? 1 : -1).slice(0, 31).map(z => [z.date, STATUS[z.status] || z.status])); },
    leavecount() { see('satt'); const { r } = person(['students']), l = db.satt.filter(z => String(z.sid) === String(r.id) && String(z.date).startsWith(s.period)), c = z => l.filter(y => y.status === z).length; return say(`${r.name} نے اس مہینے ${c('Leave')} چھٹیاں کیں اور ${c('Absent')} دن غیر حاضر رہے۔`); },
    absentees() { see('satt'); const c = s.cls || s.clsAsk ? klass() : '', l = db.satt.filter(z => z.date === date && (!c || z.cls === c)), a = l.filter(z => z.status !== 'Present' && z.status !== 'Late'); return say(!l.length ? `${c ? c + ' کلاس کی ' : ''}آج کی حاضری ابھی نہیں لگی۔` : a.length ? `${c ? c + ' کلاس میں ' : ''}آج ${a.length} بچے نہیں آئے، ${l.length - a.length} حاضر ہیں۔` : `${c ? c + ' کلاس میں ' : ''}آج سب حاضر ہیں۔`, a.map(z => [stu(z.sid)?.name || '-', z.cls || '', STATUS[z.status]])); },
    leave() {
      const { r, t } = person(['students', 'teachers'], { ask: 'کس کی چھٹی لکھوں؟ نام بتائیے۔' });
      if (t === 'students' && s.today && RULES[me.role].write.includes('satt')) { f = { act: 'att', s: { ...s, status: 'Leave', more: [] } }; return handleFrame(); }
      const day = s.next ? dayAt(1) : date;
      can('leaves'); return propose([{ action: 'add', table: 'leaves', data: { who: t === 'teachers' ? 'Teacher' : 'Student', p: r.name, lt: s.sick ? 'Sick Leave' : 'Casual Leave', from: day, to: day, re: s.sick ? 'بیماری' : '' } }], `${r.name} کی ${s.next ? 'کل' : 'آج'} کی چھٹی${s.sick ? ' (بیماری)' : ''}۔`);
    },
    approve() { can('leaves'); if (!s.name) { const l = db.leaves.filter(z => z.st === 'Pending'); return need('donor', l.length ? 'کس کی چھٹی منظور کروں؟' : 'کوئی چھٹی زیر التواء نہیں ہے۔ کس کی چھٹی لکھنی ہے؟', l.map(z => [z.p, z.from || ''])); } const l = match(db.leaves.filter(z => z.st === 'Pending').map(z => ({ ...z, name: z.p })), s.name).hit; if (!l.length) return say(`${NAME(s.name)} کی کوئی چھٹی منظوری کے انتظار میں نہیں ہے۔`); return propose([{ action: 'update', table: 'leaves', id: String(l[0].id), data: { st: 'Approved' } }], `${l[0].p} کی چھٹی (${l[0].from || date}) منظور۔`); },
    // ---- result, homework, elaan ----
    marks() {
      can('results'); const { r } = person(['students']); if (!s.sub) return need('sub', `${r.name} کے کس مضمون کے نمبر لکھوں؟ مثلاً قرآن، اردو، دینیات۔`); if (s.got === undefined) return need('got', `${r.name} کے ${SUB_UR[s.sub] || s.sub} میں کتنے نمبر ہیں؟`);
      const full = s.full || 100; if (s.got > full) return say(`${s.got} نمبر ${full} سے زیادہ ہیں۔ درست نمبر بتائیے۔`);
      const exam = 'Exam ' + month, old = db.results.find(z => String(z.sid) === String(r.id) && z.exam === exam), text = `${r.name}: ${SUB_UR[s.sub] || s.sub} میں ${s.got} نمبر (کل ${full})۔`;
      return old ? propose([{ action: 'update', table: 'results', id: String(old.id), data: { subs: [...old.subs.filter(z => z[0] !== s.sub), [s.sub, s.got, full]] } }], text) : propose([{ action: 'add', table: 'results', data: { sid: r.id, exam, subs: [[s.sub, s.got, full]] } }], text);
    },
    showresult() { see('results'); const { r } = person(['students']), l = db.results.filter(z => String(z.sid) === String(r.id)); return say(l.length ? `${r.name} کا رزلٹ:` : `${r.name} کا ابھی کوئی رزلٹ درج نہیں ہے۔`, l.flatMap(z => z.subs.map(y => [z.exam, SUB_UR[y[0]] || y[0], `${y[1]}/${y[2]}`]))); },
    homework() {
      can('homework'); const c = klass(); if (!s.body) { const b = clean(input, [c, s.clsAsk], /^(کلاس|ہومورک|کو|کا|کے|لیے|دو|دے|دینا|لکھو|کرو|ہے|class)$/); if (f.ask !== 'body' && b) s.body = b.replace(/ کرنے$/, ' کرنا'); }
      if (!s.body) return need('body', `${c} کلاس کو کیا ہوم ورک دینا ہے؟`); return propose([{ action: 'add', table: 'homework', data: { c, d: s.body, due: '' } }], `ہوم ورک، ${c} کلاس: ${s.body}۔`);
    },
    hwshow() { see('homework'); const c = s.cls || s.clsAsk ? klass() : '', l = db.homework.filter(z => !c || z.c === c); return say(l.length ? `${c ? c + ' کلاس کا ' : ''}ہوم ورک:` : `${c ? c + ' کلاس کا ' : ''}کوئی ہوم ورک ابھی درج نہیں ہے۔`, l.slice(0, 15).map(z => [z.c, z.d, z.due || ''])); },
    notice() {
      can('notices'); if (!s.body) { const b = String(input).replace(/اعلان(ات)?|\b(elaan|ailan|announcement|notice)\b/gi, ' ').replace(/(^|\s)(لکھو|لکھیں|کر دو|کرو|کریں|کردو|karo|kar do|likho)(?=\s|$)/g, ' ').replace(/^\s*(کہ|ke|k|kay|کا|کے)\s+/, '').replace(/\s+(کا|کی|کے|ka|ki)\s*$/, '').replace(/^\s*(کہ|ke)\s+/, '').replace(/\s+/g, ' ').replace(/[۔.\s]+$/, '').trim(); if (b.length > 3) s.body = /(میٹنگ|چھٹی|امتحان|meeting|chutti)$/i.test(b) ? b + (isU(b) ? ' ہے' : ' hai') : b; }
      if (!s.body) return need('body', 'اعلان میں کیا لکھوں؟'); return propose([{ action: 'add', table: 'notices', data: { title: s.body.slice(0, 40), body: s.body + (isU(s.body) ? '۔' : '.'), to: 'All' } }], `اعلان سب کے لیے: «${s.body}»۔`);
    }
  };
  const stu = id => db.students.find(r => String(r.id) === String(id));
  function eqName(a, b) { return match([{ name: a }], b).hit.length === 1; }
  function missing(p, rep) {
    const h = p[2]; if (!h || !RULES[me.role].read.includes('accounts')) return say(`${p[1]} کا حصہ ابھی اس ایپ میں نہیں بنا۔ اس کی جگہ اور کیا دکھاؤں؟`);
    const rx = headText(h), i = sum(incomes().filter(a => rx.test(norm(a.desc)))), e = sum(expenses().filter(a => rx.test(a.text)));
    return say(`${p[1]} کا الگ صفحہ ابھی اس ایپ میں نہیں بنا۔ ${h} کی مد میں اب تک ${rs(i)} آئے اور ${rs(e)} خرچ ہوئے ہیں۔`);
  }
  function clean(text, cls, drop) { const cw = cls.filter(Boolean).flatMap(c => norm(c).split(' ')); return tokens(text).filter(z => !drop.test(z.c) && !cw.some(w => eq(w, z.o))).map(z => z.o).join(' ').trim(); }
  function handleFrame() { return run(f); }
  function run(fr) { for (const k in s) if (!(k in fr.s)) delete s[k]; Object.assign(s, fr.s); fr.s = s; return ACTS[fr.act](); }
  return ACTS[f.act]();
}

// ==================== 3. poochi hui baat ka jawab bharna ====================
function fill(d, x, input, { yes, no, skip, f }, db, ses) {
  const s = d.s, raw = String(input).trim().replace(/[۔.]+$/, ''), again = (text, rows) => { ses.draft = d; say(text, rows); };
  const words = () => (x.segs[0]?.w || x.t.filter(t => !t.n && !['ہے', 'نام', 'کا', 'کی', 'نے', 'صاحب', 'بھائی', 'والد', 'اس_کا'].includes(t.c)).map(t => t.o));
  // saath mein aur maloomat bhi di ho to rakh lena
  if (d.act === 'money') { if (x.amt && !s.amount) s.amount = x.amt; if (x.fund && !s.fund) s.fund = x.fund; if (x.heads[0] && !s.head) s.head = x.heads[0]; if (x.has('بینک')) s.via = 'bank'; if (x.segs[0] && !s.name && s.side === 'in' && !['fund', 'head'].includes(d.ask)) s.name = x.segs[0].w; }
  const got = { amount: s.amount, fund: s.fund || s.head, head: s.head };
  const number = () => x.nums[0]?.v ?? (/^\d+$/.test(raw) ? +raw : undefined);
  const pickCls = k => { if (x.cls) s[k] = x.cls; else if (skip) s[k] = ''; else again('یہ کلاس نہیں ملی۔ ان میں سے بتائیے:', db.classes.map(c => [c])); };
  switch (d.ask) {
    case 'offer': if (yes) return; if (no) say('ٹھیک ہے، چھوڑ دیا۔'); if (d.act === 'admit' || d.act === 'newteacher') { const w = words(); if (w.length) s.name = w; } return;
    case 'name':
      if (d.offer && yes) { Object.assign(s, d.offer); return; } if (d.offer && no) { d.offer = undefined; s.name = null; return again('ٹھیک ہے، درست نام بتائیے۔'); }
      if (x.roll) { s.roll = x.roll; s.name = null; return; } { const w = words(); if (!w.length) again('نام بتائیے۔'); s.name = w; s.roll = null; return; }
    case 'pick': {
      const o = d.opts || [], i = x.roll ? -1 : number(), order = { 'پہلا': 1, 'پہلی': 1, 'پہلے': 1, 'دوسرا': 2, 'دوسری': 2, 'دوسرے': 2, 'تیسرا': 3, 'تیسری': 3, 'تیسرے': 3 }[norm(input).split(' ')[0]];
      let c = o[(order || i) - 1]; const recs = o.map(z => ({ z, r: (db[z.t || 'accounts'] || []).find(r => String(r.id) === String(z.id)) })).filter(z => z.r);
      if (!c && x.roll) c = recs.find(z => +String(z.r.roll || '').replace(/\D/g, '') === +x.roll)?.z;
      if (!c && x.cls) { const l = recs.filter(z => z.r.cls === x.cls || z.r.c === x.cls); if (l.length === 1) c = l[0].z; }
      if (!c && x.segs[0]) { const l = recs.filter(z => match([{ name: z.r.name }], x.segs[0].w).hit.length || match([{ name: z.r.father || '' }], x.segs[0].w).hit.length || match([{ name: z.r.name + ' ' + (z.r.father || '') }], x.segs.flatMap(q => q.w)).hit.length); if (l.length === 1) c = l[0].z; }
      if (!c) again('فہرست میں سے نمبر بتائیے، مثلاً 1 یا 2۔'); Object.assign(s, c); return;
    }
    case 'amount': case 'got': case 'fee': case 'age': {
      const k = d.act === 'setfield' ? 'value' : d.ask; if (got.amount && d.ask === 'amount') return;
      if (d.ask === 'fee' && (skip || x.has('مفت'))) { s[k] = 0; return; } if (skip && d.ask === 'age') { s[k] = ''; return; }
      const n = number() ?? { ...Object.fromEntries([]) }[raw]; if (n === undefined) again('صرف رقم یا عدد بتائیے، مثلاً 5 ہزار۔'.replace('5 ہزار', d.ask === 'age' ? '9' : d.ask === 'got' ? '85' : '5 ہزار')); s[k] = d.ask === 'age' ? String(n) : n; return;
    }
    case 'fund': if (got.fund) return; { const w = NAME(words()); if (!w) again('کس مد میں؟ زکوٰۃ، صدقہ، فطرہ، فدیہ، عطیہ یا چندہ؟'); s.head = w; return; }
    case 'head': if (got.head) return; { const w = x.t.filter(t => !t.n && !['پر', 'کا', 'کی', 'کے', 'خرچ', 'ہوا', 'لیے', 'میں'].includes(t.c)).map(t => t.o).join(' '); if (!w) again('کس چیز پر خرچ ہوئے؟'); s.item = w; return; }
    case 'donor': { if (/نامعلوم|معلوم نہیں|پتہ نہیں|namaloom|unknown/.test(norm(input)) || skip) { s.anon = true; return; } const w = words(); if (!w.length && !s.name) again('نام بتائیے۔'); s.name ||= w; return; }
    case 'side': s.side = x.has('خرچ', 'مائنس', 'نکل') || /ہم نے|میں نے|آپ نے|انہیں|ان کو/.test(norm(input)) ? 'out' : x.has('آمدن', 'آیا', 'جمع', 'ملا', 'وصول', 'چندہ') || x.fund || /انہوں نے|دی ہے|دیے|دیا/.test(norm(input)) ? 'in' : undefined;
      if (s.side === 'out' && s.name && d.act === 'money') { d.act = 'payperson'; } return;
    case 'kind': s.kind = x.has('تنخواہ') ? 'salary' : x.has('پیشگی') ? 'peshgi' : x.has('قرض') ? (x.has('واپس') ? 'qarz_wapas_kiya' : 'qarz_diya') : undefined; if (x.amt) s.amount = x.amt; return;
    case 'khkind': s.kind = x.has('لیا') ? 'qarz_liya' : x.has('دیا', 'دیے') ? 'qarz_diya' : undefined; return;
    case 'status': s.status = x.has('غیرحاضر') ? 'Absent' : x.has('حاضر') ? 'Present' : x.has('لیٹ') ? 'Late' : x.has('چھٹی') ? 'Leave' : undefined; return;
    case 'cls': pickCls(d.act === 'setfield' ? 'value' : 'cls'); s.clsAsk = ''; return;
    case 'clsname': s.name = x.cls || x.clsAsk || raw; return;
    case 'father': s[d.act === 'setfield' ? 'value' : 'father'] = skip ? '' : cap(NAME(words())); return;
    case 'phone': { const k = d.act === 'setfield' ? 'value' : 'phone', p = norm(input).replace(/[^\d+]/g, ''); if (skip) { s[k] = ''; return; } if (p.length < 7) again('فون نمبر پورا بتائیے، یا کہیے «چھوڑ دو»۔'); s[k] = p; return; }
    case 'addr': s[d.act === 'setfield' ? 'value' : 'addr'] = skip ? '' : raw.slice(0, 200); return;
    case 'sub': s.sub = SUBJECTS[x.C.find(c => c in SUBJECTS)] || cap(NAME(words())) || undefined; if (x.amt !== undefined) s.got = x.amt; return;
    case 'body': s.body = raw.slice(0, 500); return;
    case 'page': s.page = x.C.find(c => c in PAGES); return;
  }
}
module.exports = { parse, duplicate, today, KHATA, TYPE_UR, STATUS };
