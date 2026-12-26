// Zaban: Urdu / Roman Urdu / English ke lafz, raqam aur naam pehchanna. (madadgar.js isay istemaal karta hai)
const norm = s => String(s ?? '').normalize('NFC')
  .replace(/[\u064B-\u065F\u0670\u0610-\u061A\u06D6-\u06ED\u0640\u200B\u200D-\u200F\u202A-\u202E\u2066-\u2069\uFEFF]/g, '').replace(/[\u200C\u00A0]/g, ' ')
  .replace(/[يى]/g, 'ی').replace(/ك/g, 'ک').replace(/[هۀەۂ]/g, 'ہ').replace(/ة/g, 'ۃ').replace(/[أإٱ]/g, 'ا').replace(/ؤ(?=\p{L})/gu, 'و').replace(/ۓ/g, 'ئے')
  .replace(/[۰-۹]/g, d => d.charCodeAt(0) - 0x6F0).replace(/[٠-٩]/g, d => d.charCodeAt(0) - 0x660).toLowerCase();

// ---- lafz: asal lafz = us ki doosri shaklein ----
const LEX = `
روپے=روپیہ روپیے روپئے روپیا rupay rupaye rupees rupee rs rupaya rupiya rupe pkr
پیسے=پیسہ پیسا paise paisay paisa pese pesay
رقم=raqam رقوم amount
زکوت=زکوۃ زکاۃ زکات زکوہ زکواۃ زکوات zakat zakaat zakwat zakath
صدقہ=صدقے صدقات sadqa sadqah sadaqah sadaqa sadka
فطرہ=فطرانہ فطرے فطر fitra fitrana fitrah
فدیہ=فدیے fidya fidyah fidiya
عطیہ=عطیات عطیے ڈونیشن donation atiya atiyah atya
چندہ=چندے chanda chandah
خرچ=خرچہ خرچے خرچا اخراجات خرچوں kharcha kharch kharche expense expenses
آمدن=آمدنی آمد aamdani amad amdani income
قرض=قرضہ قرضے ادھار qarz qarza karz karza udhaar udhar loan
پیشگی=ایڈوانس peshgi paishgi advance
فیس=فیسیں فیسز فیسوں fees fee fess
تنخواہ=تنخواہیں تنخواہوں تنخوا سیلری salary tankhwah tankhua tankha tankhwa salery
حاضری=حاضریاں اٹینڈنس hazri haazri haziri attendance
حاضر=پریزنٹ hazir haazir present
غیرحاضر=ابسنٹ ایبسنٹ absent
لیٹ=late دیر
چھٹی=چھٹیاں چھٹیوں رخصت chutti chuti chhutti chhuti leave
منظور=manzoor approve قبول
بیماری=بیمار bimar bimari sick
داخلہ=داخل داخلے dakhla dakhila dakhil daakhla admission admissions ایڈمیشن
طلبہ=طلباء طلبا talba talaba students سٹوڈنٹس اسٹوڈنٹس
طالب=talib student سٹوڈنٹ اسٹوڈنٹ
بچہ=بچے بچوں بچی bacha bachcha bache bachay bachon
استاد=ٹیچر معلم ustad teacher
اساتذہ=استادوں ٹیچرز teachers asatiza عملہ staff
کلاس=کلاسز کلاسیں کلاسوں جماعت درجہ class classes darja
نام=naam name
والد=باپ ابا walid father abba abbu
کلوالدین=والدین walidain parents
عمر=umar umr age
سال=برس saal sal
پتہ=ایڈریس pata address
فون=موبائل واٹساپ phone mobile
نمبر=نمبرز نمبروں number marks numbar
مفت=free فری muft معاف maaf muaf
مستحق=mustahiq مستحقین
رزلٹ=رزلٹس نتیجہ نتائج نتیجے result results nateeja natija
امتحان=imtihan exam
ہومورک=homework
اعلان=اعلانات elaan ailan announcement notice notices نوٹس
رسید=رسیدیں رسیدوں raseed rasid receipt receipts
رپورٹ=رپورٹس report reports
صفحہ=پیج safha page
حساب=hisaab hisab
بیلنس=balance
باقی=بقایا baqi baki pending
بینک=bank
نقد=کیش naqd cash
اکاؤنٹس=اکاؤنٹ اکاونٹس اکاونٹ accounts account
کھاتہ=کھاتے کھاتا khata khate ledger
فنڈ=فنڈز fund funds
مد=mad
طرف=taraf
بل=bill بلز
بجلی=bijli electricity
گیس=gas
پانی=pani water
راشن=rashan ration
مرمت=marammat murammat maintenance repair
صفائی=safai cleaning
سامان=saman samaan
سٹیشنری=اسٹیشنری stationery stationary
کتابیں=کتاب کتابوں kitab kitabein kitabon books
قالین=قالینوں qaleen carpet
پنکھے=پنکھا پنکھوں pankha pankhe pankhay fan fans
مسجد=masjid
تعمیر=تعمیرات tameer
مدرسہ=مدرسے madrasa madarsa madrassa madrasay madarse
انتظام=intezam
کھانا=کھانے khana khane
ہاسٹل=ہوسٹل hostel
مطبخ=باورچی کچن matbakh kitchen
سٹاک=اسٹاک stock
لائبریری=library کتب
بجٹ=budget
سرٹیفکیٹ=سرٹیفیکیٹ سند certificate
پروجیکٹ=پراجیکٹ پروجیکٹس پراجیکٹس project projects works
سیٹنگ=سیٹنگز ترتیبات settings setting
کرایہ=kiraya rent
فرنیچر=furniture
دوا=دوائی دوائیاں ادویات dawai medicine
پیٹرول=پٹرول petrol diesel ڈیزل
انٹرنیٹ=internet نیٹ
آٹا=aata atta
چاول=chawal
گوشت=gosht
سبزی=sabzi سبزیاں
چائے=chai
عام=aam general جنرل عمومی
کھولو=کھولیں کھولنا کھول kholo kholein kholen open
دکھاؤ=دکھائیں دکھاو دکھانا دکھا دیکھو دیکھنا دیکھنی دکھاؤں dikhao dikhaen dikhayein dekho dekhna show
بتاؤ=بتائیں بتاو بتا بتانا batao bata batayein
لکھو=لکھ لکھیں لکھنا لکھنی لکھیے درج likho likh likhein likhna
کرو=کر کریں کرنا کرنی کردو کردیں کیجیے کروا کروایا کروائی کروائے کروانا karo kar karein karen karna
لگاؤ=لگاو لگا لگائیں لگانا lagao laga lagaen
جمع=jama plus پلس
مائنس=منفی تفریق minus
ضرب=zarb multiply
تقسیم=taqseem divide
حصے=حصوں حصہ hisse hisson
برابر=barabar
آدھا=آدھے آدھی aadha aadhe adha adhe
حذف=مٹاؤ مٹا مٹانا مٹائیں مٹاو ڈیلیٹ خارج delete mitao mita kharij
ہٹاؤ=ہٹا ہٹائیں ہٹاو ہٹانا hatao hata remove
نکالو=نکال نکالیں نکالے نکالی نکالا نکلوائے نکلوایا نکاسی nikalo nikale nikaal nikala withdraw
نکل=nikal
تلاش=ڈھونڈو ڈھونڈ ڈھونڈیں talash dhoondo dhundo search
تفصیل=تفصیلات معلومات tafseel details detail
منتقل=شفٹ muntaqil shift
بدل=بدلو بدلنا بدلیں تبدیل بدلنی badlo badal change
شامل=ایڈ shamil add
نیا=نئی نئے naya nayi naye new
بناؤ=بنا بنائیں بنانا بنانی بناو banao bana create
مقرر=رکھو رکھیں رکھ رکھنا رکھنی رکھا طے سیٹ muqarrar rakho rakh set
ماہانہ=mahana monthly
مہینے=ماہ مہینہ مہینوں mahine mah maah month
وصول=wasool vasool
بھیجا=بھیجے بھیجی بھیج bheja bheje bhej
خرید=خریدا خریدے خریدی khareeda khareed
ادا=ادائیگی ada payment
واپس=wapas wapis
غلط=ghalat galat wrong
ٹھیک=درست صحیح theek thik durust
آخری=پچھلی پچھلا last aakhri akhri
انٹری=اندراج ریکارڈ entry record
کتنا=کتنے کتنی kitna kitne kitni
کون=kaun kon
کس=kis
سب=تمام سارے sab tamam all
سوائے=علاوہ siwaye siwae ilawa except
آج=aaj today
ابھی=abhi
کل=kal ٹوٹل total
قرآن=quran قران
اردو=urdu
دینیات=deeniyat
ریاضی=math maths
انگریزی=انگلش english
حدیث=hadees hadith
فقہ=fiqh
عربی=arabic
رول=roll
چھوڑ=چھوڑو chhor chor chhoro skip
معاملہ=مسئلہ mamla
سلام=salam assalam اسلام السلام
مدد=madad help
شکریہ=shukriya جزاک jazak thanks
نے=ne
سے=se
کو=ko
کا=ka
کی=ki
کے=ke kay
میں=mein me main
پر=par pe pay پہ
اور=aur or and
لیے=لئے لیئے liye liay
لیا=لی liya lia li
دیا=دی diya dia di
دیے=دیئے دئیے دئے diye diay
دے=dey
دو=do دیں دیجیے dein den
دینا=دینے دینی dena dene
گئے=گے گیا گئی gaye gae gaya gayi gai gya
آیا=آئے آئی آۓ آگئے آگیا aaya aye aaye aya aai ayi
ملا=ملے ملی mila mile mili
ڈالو=ڈال ڈالیں daal dal dalo
ہوا=ہوئے ہوئی hua hue huay hui
ہے=ہیں hai hain he
تھا=تھے تھی tha thay thi
لگ=lag لگے
رہے=رہا رہی rahe raha
نہیں=nahin nahi nai نہی
صاحب=صاحبہ جناب sahab sahib
بھائی=bhai
والا=والی والے والوں wala wali wale
فہرست=لسٹ list
اس=is iss اسی اسے ise us uss
اس_کا=iska iski iske uska uski uske
وہی=wahi
ایک=ek aik
`;
const PHRASES = [
  ['غیرحاضر', 'غیر حاضر|ghair ?ha+zir|gh?air[ -]?ha+zir|gair ha+zir'], ['ٹائمٹیبل', 'ٹائم ٹیبل|time ?table|نظام الاوقات'], ['بیکاپ', 'بیک اپ|back ?up'], ['ہومورک', 'ہوم ورک|home work|گھر کا کام'],
  ['ڈیشبورڈ', 'ڈیش بورڈ|dash ?board|ہوم پیج|home page'], ['ٹرائلبیلنس', 'ٹرائل بیلنس|trial balance'], ['طالب', 'طالب علموں|طالب علم|طالبعلم|طالبہ|talib ilm'], ['کھولو', 'لے چلو|لے جاؤ|لے چلیں|le chalo|lay chalo|کھول دو|کھول دیں|khol do'],
  ['بندکرو', 'بند کرو|بند کر دو|بند کر دیں|بند کریں|بند کردو|band karo|band kar do|band kardo|close karo|close'], ['ابتک', 'اب تک|آج تک|ab tak|aaj tak'], ['اسماہ', 'اس مہینے|اس ماہ|رواں ماہ|is mahine|is mah|is maah|this month'],
  ['پیشگی', 'پیشگی تنخواہ|تنخواہ پیشگی|peshgi tankhwah|advance salary'], ['نہیںآیا', 'نہیں آیا|نہیں آئے|نہیں آئی|nahin aaya|nahi aaya|nahin aaye'], ['دے گئے', 'دے کر گئے|دے گیا|de kar gaye'], ['سوائے', 'کے سوا|کے علاوہ|ke siwa'],
  ['ملا', 'مل گئے|مل گئی|مل گیا|mil gaye|mil gayi'], ['درس نظامی', 'درسِ نظامی|درسنظامی|dars e nizami|dars nizami'], ['واٹساپ', 'واٹس ایپ'], ['اس_کا', 'اس کا|اس کی|اس کے|us ki|us ka|is ki|is ka'], ['دے', 'de(?= (gaye|gae|gaya|kar|diya|diye|do|dein))']
];
const lex = Object.create(null);
for (const l of LEX.trim().split('\n')) { const [c, v = ''] = l.split('='); for (const w of [c, ...v.split(' ')]) if (w) lex[norm(w)] = c; }
const phr = PHRASES.map(([c, p]) => [new RegExp('(?<=^| )(?:' + norm(p).replace(/\(\?=/g, '(?=') + ')(?= |$)', 'g'), c]);
const STOP = new Set(`کہ یہ وہ ان انہیں انہوں انھوں انھیں جو کیا ہو ہوں ہوگا گا گی تو بھی ہی آ جا جی نہ مجھے میرا میری میرے ہمیں ہم آپ مجھ تک اب جس جب پھر وجہ پاس ساتھ ذرا پوری پورا مکمل تعلیم سورہ یاد لے لو کچھ بار دفعہ مہربانی پلیز براہ کرم چاہیے چاہتا ہوگئے ہوگئی چل چلو والدہ کیں کیے کی ہوجائے گزشتہ kia ye yeh wo woh ho hi bhi to jo ke kya gi ga please pura puri mujhe mera meri humein hum aap ji ab tak liya lo le raha rahi sath pas phir zara taleem wajah aane jane آنے جانے بارے یار بہت بڑھا بڑھاؤ آئیں آئیں گے ہوئیں پڑے پڑا کروں yaar yar kab کب کہاں کیوں کیسے`.split(/\s+/).map(norm));

// ---- raqam ----
const ONES = 'صفر ایک دو تین چار پانچ چھ سات آٹھ نو دس گیارہ بارہ تیرہ چودہ پندرہ سولہ سترہ اٹھارہ انیس بیس اکیس بائیس تئیس چوبیس پچیس چھبیس ستائیس اٹھائیس انتیس تیس اکتیس بتیس تینتیس چونتیس پینتیس چھتیس سینتیس اڑتیس انتالیس چالیس اکتالیس بیالیس تینتالیس چوالیس پینتالیس چھیالیس سینتالیس اڑتالیس انچاس پچاس اکیاون باون ترپن چون پچپن چھپن ستاون اٹھاون انسٹھ ساٹھ اکسٹھ باسٹھ تریسٹھ چونسٹھ پینسٹھ چھیاسٹھ سڑسٹھ اڑسٹھ انہتر ستر اکہتر بہتر تہتر چوہتر پچھتر چھہتر ستتر اٹھہتر اناسی اسی اکیاسی بیاسی تراسی چوراسی پچاسی چھیاسی ستاسی اٹھاسی نواسی نوے اکانوے بانوے ترانوے چورانوے پچانوے چھیانوے ستانوے اٹھانوے ننانوے'.split(' ');
const WORDS = Object.create(null); ONES.forEach((w, i) => WORDS[norm(w)] = i);
Object.assign(WORDS, { 'چھے': 6, teen: 3, char: 4, chaar: 4, panch: 5, paanch: 5, che: 6, chay: 6, saat: 7, aath: 8, nau: 9, das: 10, gyara: 11, bara: 12, pandra: 15, pandrah: 15, bees: 20, pachees: 25, pachis: 25, tees: 30, chalees: 40, pachas: 50, pachaas: 50, saath: 60, sattar: 70, assi: 80, nabbe: 90 });
const MULT = { 'سو': 100, sau: 100, 'ہزار': 1e3, hazar: 1e3, hazaar: 1e3, thousand: 1e3, 'لاکھ': 1e5, lakh: 1e5, laakh: 1e5, lac: 1e5, lakhs: 1e5, 'کروڑ': 1e7, crore: 1e7, karor: 1e7 };
const PRE = { 'سوا': .25, sawa: .25, 'ساڑھے': .5, saarhe: .5, sarhe: .5, sadhe: .5, sarhay: .5, 'پونے': -.25, paune: -.25 }, FIXED = { 'ڈیڑھ': 1.5, derh: 1.5, dedh: 1.5, 'ڈھائی': 2.5, 'اڑھائی': 2.5, dhai: 2.5, dhaai: 2.5, 'آدھا': .5 };
const UNIT = new Set(['سال', 'حصے', 'نمبر', 'روپے']);
// token list se raqmein: har token ka .n = true agar raqam ka hissa hai
function amounts(t) {
  const list = []; let total = 0, cur = null, pre = null, open = false, at = 0;
  const close = () => { if (open) list.push({ v: Math.round((total + (cur || 0)) * 100) / 100, i: at }); total = 0; cur = null; open = false; };
  const start = i => { if (!open) at = i; open = true; };
  for (let i = 0; i < t.length; i++) {
    const w = t[i].w, x = t[i + 1]?.w, nx = x in MULT, unit = nx || UNIT.has(t[i + 1]?.c) || pre !== null;
    let hit = true;
    if (/^\d+(\.\d+)?$/.test(w) && !/^0\d/.test(w) && w.length < 10) { if (cur !== null) close(); start(i); cur = Number(w) + (pre || 0); pre = null; }
    else if (w in MULT) { start(i); total += (cur ?? 1 + (pre || 0)) * MULT[w]; cur = null; pre = null; }
    else if ((w in FIXED || t[i].c === 'آدھا') && nx) { if (cur !== null) close(); start(i); cur = FIXED[w] ?? .5; }
    else if (w in PRE && (nx || x in WORDS || /^\d/.test(x || ''))) pre = PRE[w];
    else if ((w in WORDS || t[i].c in WORDS) && (unit || t.length === 1)) { if (cur !== null) close(); start(i); cur = (WORDS[w] ?? WORDS[t[i].c]) + (pre || 0); pre = null; }
    else { close(); hit = t[i].c === 'روپے'; }
    if (hit) t[i].n = true;
  }
  close(); return list;
}
// 150000 -> "ڈیڑھ لاکھ" (bolne ke liye)
function words(n) {
  n = Math.round(Number(n)); if (!Number.isFinite(n)) return ''; if (n < 0) return 'منفی ' + words(-n);
  for (const [m, w] of [[1e7, 'کروڑ'], [1e5, 'لاکھ'], [1e3, 'ہزار']]) if (n >= m) {
    const q = n / m;
    if (q === 1.5) return 'ڈیڑھ ' + w; if (q === 2.5) return 'ڈھائی ' + w; if (q === 1.25) return 'سوا ' + w;
    if (q > 3 && q < 100 && q % 1 === .5) return `ساڑھے ${ONES[Math.floor(q)]} ${w}`;
    const r = n % m; return `${words(Math.floor(q))} ${w}${r ? ' ' + words(r) : ''}`;
  }
  if (n >= 100) return ONES[Math.floor(n / 100)] + ' سو' + (n % 100 ? ' ' + ONES[n % 100] : '');
  return ONES[n];
}
// jawab ko bolne ke qabil banana: hindse lafzon mein, nishanat khatam
const bol = s => String(s ?? '').replace(/(\d),(?=\d)/g, '$1').replace(/\b(\d{4})-(\d{2})-(\d{2})\b/g, (_, y, m, d) => `${words(d)} ${MONTHS[m - 1]}`).replace(/\b(\d{4})-(\d{2})\b/g, (_, y, m) => MONTHS[m - 1] || '')
  .replace(/\bR-0*(\d+)\b/gi, (_, n) => 'رول نمبر ' + words(n)).replace(/\bREC-\d+-0*(\d+)\b/g, (_, n) => 'نمبر ' + words(n)).replace(/0\d{9,}/g, m => [...m].map(d => ONES[d]).join(' '))
  .replace(/(\d+)\.(\d+)/g, (_, a, b) => `${words(a)} اعشاریہ ${[...b].map(d => ONES[d]).join(' ')}`).replace(/\d+/g, m => words(m)).replace(/[«»✔⚠•()/–]/g, ' ').replace(/[ \t]+/g, ' ').trim();
const MONTHS = ['جنوری', 'فروری', 'مارچ', 'اپریل', 'مئی', 'جون', 'جولائی', 'اگست', 'ستمبر', 'اکتوبر', 'نومبر', 'دسمبر'];

// ---- jumla -> tokens: o = jaisa likha, c = asal lafz, known = app ka lafz (naam nahin) ----
function tokens(input) {
  let s = ' ' + norm(input).replace(/(\d)[,٬](?=\d{2,3})/g, '$1').replace(/\/-/g, ' ').replace(/[?؟!۔،,;؛:"'“”‘’«»()\[\]{}|–—]+|\.(?!\d)|(?<!\d)\./g, ' ')
    .replace(/(\d)(?=\p{L})/gu, '$1 ').replace(/(?<=\p{Script=Arabic})(?=\d)/gu, ' ').replace(/(?<=\p{L})-(?=\p{L})/gu, ' ').replace(/\s+/g, ' ').trim() + ' ';
  s = s.trim(); for (const [re, c] of phr) s = s.replace(re, c);
  const t = s.split(' ').filter(Boolean).map(w => ({ o: w, w, c: lex[w] || w, known: w in lex || STOP.has(w) || phr.some(p => p[1] === w) || /^\d/.test(w) }));
  // "عمر": naam bhi hai aur umar bhi
  t.forEach((x, i) => {
    if (x.c !== 'عمر') return;
    const p = t[i - 1]?.c, nx = t[i + 1];
    const age = (!p || ['کی', 'کا', 'اس_کا', 'اور'].includes(p)) && (!nx || /^\d/.test(nx.w) || nx.w in WORDS || ['لکھو', 'بدل', 'کتنا', 'بتاؤ', 'ہے', 'سال', 'ٹھیک', 'مقرر', 'کرو'].includes(nx.c)) && (p || /^\d/.test(nx?.w || '') || nx?.w in WORDS);
    if (age) x.c = 'AGE'; else x.known = false;
  });
  return t;
}

// ---- naam milana (Ahmed = احمد) ----
const TITLES = new Set('حاجی مولانا مولوی قاری حافظ مفتی استاد صاحب بھائی سید haji molana maulana molvi qari hafiz mufti ustad sahib sahab syed'.split(' '));
const isU = w => /[\u0600-\u06ff]/.test(w);
const light = w => norm(w).replace(/[^\p{L}\d]/gu, '').replace(/آ/g, 'ا').replace(/[ءٔ]/g, '').replace(/ئ/g, 'ی').replace(/ۃ$/, 'ہ');
const UC = { 'ب': 'b', 'پ': 'p', 'ت': 't', 'ٹ': 't', 'ط': 't', 'ث': 's', 'س': 's', 'ص': 's', 'ج': 'j', 'ژ': 'j', 'چ': 'C', 'ح': 'h', 'ہ': 'h', 'ۃ': 't', 'خ': 'K', 'د': 'd', 'ڈ': 'd', 'ذ': 'z', 'ز': 'z', 'ض': 'z', 'ظ': 'z', 'ر': 'r', 'ڑ': 'r', 'ش': 'S', 'غ': 'G', 'ف': 'f', 'ق': 'k', 'ک': 'k', 'گ': 'g', 'ل': 'l', 'م': 'm', 'ن': 'n', 'ں': 'n' };
function skel(w) {
  w = light(w); if (!w) return '';
  if (/^(محمود|me?a?hmo?o?u?d)$/.test(w) && !/^mu/.test(w)) return 'mhmWd';
  if (/^(mohd|md|muhd)$/.test(w)) return 'mhmd';
  let r;
  if (isU(w)) r = (/^[اعآ]/.test(w) ? 'A' : w[0] === 'و' ? 'w' : w[0] === 'ی' ? 'y' : '') + [...w].map(c => UC[c] || '').join('');
  else {
    const x = w.replace(/sh/g, 'S').replace(/kh/g, 'K').replace(/gh/g, 'G').replace(/ch/g, 'C').replace(/ph/g, 'f').replace(/([td])h/g, '$1').replace(/x/g, 'ks').replace(/[qc]/g, 'k');
    r = (/^[aeiou]/.test(x) ? 'A' : x[0] === 'w' || x[0] === 'v' ? 'w' : x[0] === 'y' ? 'y' : '') + x.replace(/[aeiouwvy]/g, '');
  }
  return r.replace(/(.)\1+/g, '$1').replace(/(?<=..)h$/, '');
}
const eq = (a, b) => {
  const x = light(a), y = light(b); if (x === y) return true;
  if (isU(x) !== isU(y)) {
    const u = isU(x) ? x : y, r = isU(x) ? y : x;
    if (skel(x) !== skel(y) || !skel(x)) return false;
    return !(/ee|ai|ay|ei|ey/.test(r) && !/[یع]/.test(u)) && !(/.ا./.test(u) && !/a/.test(r)) && !(/oo/.test(r) && !/و/.test(u)); // Hussain != حسن, Hifz != حافظ
  }
  if (isU(x)) return x.replace(/[اہ]$/, '') === y.replace(/[اہ]$/, '') && x.length > 3;
  const l = w => w.replace(/aa/g, 'a').replace(/ee/g, 'i').replace(/oo|ou/g, 'u').replace(/q/g, 'k').replace(/e/g, 'a').replace(/(.)\1+/g, '$1'); return l(x) === l(y);
};
function dist(a, b) {
  const d = [...Array(b.length + 1).keys()];
  for (let i = 1; i <= a.length; i++) { let p = d[0]; d[0] = i; for (let j = 1; j <= b.length; j++) { const q = d[j]; d[j] = Math.min(q + 1, d[j - 1] + 1, p + (a[i - 1] === b[j - 1] ? 0 : 1)); p = q; } }
  return d[b.length];
}
const split = s => (Array.isArray(s) ? s : norm(s).split(/\s+/)).filter(w => light(w));
// list: [{name, father}], words: bola hua naam -> {hit, near}
function match(list, said) {
  const full = split(said), q = full.filter(w => !TITLES.has(norm(w))), base = q.length ? q : full;
  const join = a => a.map(light).join(''), sk = a => skel(a.join(''));
  const scored = list.map(r => {
    const all = split(r.name), n = all.filter(w => !TITLES.has(norm(w))), nm = n.length ? n : all;
    if (!nm.length || !base.length) return { r, s: 0 };
    const inR = base.every(w => nm.some(x => eq(w, x))), inQ = nm.every(x => base.some(w => eq(w, x)));
    const joined = join(base) === join(nm) || (isU(join(base)) !== isU(join(nm)) && nm.length + base.length > 2 && sk(base) === sk(nm) && sk(nm).length > 3);
    let s = joined || (inR && inQ) ? 4 : inR ? 3 : 0;
    if (!s) { // walid ke naam ke saath: "احمد علی" jab talib Ahmed walad Ali ho
      const f = split(r.father || '');
      if (f.length && nm.every(x => base.some(w => eq(w, x))) && base.every(w => nm.some(x => eq(w, x)) || f.some(x => eq(w, x)))) s = 3.5;
    }
    if (!s) { const a = sk(base), b = sk(nm); s = inQ && !nm.every(w => /^(محمد|muhammad|mohammad)$/.test(norm(w))) ? 1 : (a.length > 1 && a === b) || (a.length > 2 && b.length > 2 && dist(a, b) <= 1) ? 1 : 0; }
    if (s >= 3 && full.length > base.length && full.filter(w => TITLES.has(norm(w))).some(w => all.some(x => eq(w, x)))) s += .2;
    return { r, s };
  });
  const top = Math.max(0, ...scored.map(x => x.s));
  return top >= 3 ? { hit: scored.filter(x => x.s === top).map(x => x.r), near: [] } : { hit: [], near: scored.filter(x => x.s === 1).slice(0, 5).map(x => x.r) };
}
module.exports = { norm, tokens, amounts, words, bol, match, eq, light, isU, MONTHS };
