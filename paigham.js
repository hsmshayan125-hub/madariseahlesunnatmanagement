// Server ke paigham teen zabanon mein: code mein Roman Urdu likhi hai, yahan us ka [English, Urdu]. # = number, * = naam.
const P = `
Password bohat lamba hai.|This password is too long.|پاس ورڈ بہت لمبا ہے۔
Password mein apna naam ya email na likhein.|Do not use your own name or email in the password.|پاس ورڈ میں اپنا نام یا ای میل نہ لکھیں۔
Yeh password bohat aam hai, aasani se andaza ho jata hai. Mushkil password rakhein.|This password is very common and easy to guess. Choose a harder one.|یہ پاس ورڈ بہت عام ہے، آسانی سے اندازہ ہو جاتا ہے۔ مشکل پاس ورڈ رکھیں۔
"*" pehle se yahan shamil hai.|"*" is already here.|"*" پہلے سے یہاں شامل ہے۔
"*" se account pehle se hai. Doosra email ya username likhein.|There is already an account with "*". Write another email or username.|"*" سے اکاؤنٹ پہلے سے ہے۔ دوسرا ای میل یا یوزر نیم لکھیں۔
"*" naam ka idara pehle se hai.|There is already an organisation named "*".|"*" نام کا ادارہ پہلے سے ہے۔
"*" pehle se list mein hai.|"*" is already in the list.|"*" پہلے سے فہرست میں ہے۔
"*" pata pehle se * ka hai.|The address "*" already belongs to *.|"*" پتہ پہلے سے * کا ہے۔
Website ka pata chhote English harf aur number mein likhein (3 se 40), jaise madrasanoor.|Write the website address in small English letters and numbers (3 to 40), like madrasanoor.|ویب سائٹ کا پتہ چھوٹے انگریزی حروف اور نمبر میں لکھیں (3 سے 40)، جیسے madrasanoor۔
2-step pehle se on hai.|2-step is already on.|دو قدمی حفاظت پہلے سے آن ہے۔
3 dafa ghalat password. Thori der baad try karein.|Wrong password 3 times. Try again in a little while.|3 دفعہ غلط پاس ورڈ۔ تھوڑی دیر بعد کوشش کریں۔
Aap abhi kisi madrase mein shamil nahin. Apna invite link kholein.|You have not joined a madrasa yet. Open your invite link.|آپ ابھی کسی مدرسے میں شامل نہیں۔ اپنا دعوت والا لنک کھولیں۔
Aap ka madrasa band kar diya gaya hai. Admin se rabta karein.|Your madrasa has been closed. Please contact the Admin.|آپ کا مدرسہ بند کر دیا گیا ہے۔ ایڈمن سے رابطہ کریں۔
Aap ke madrase ki ab apni website hai. Safha dobara kholein.|Your madrasa now has its own website. Open the page again.|آپ کے مدرسے کی اب اپنی ویب سائٹ ہے۔ صفحہ دوبارہ کھولیں۔
Abhi bohat si darkhwastein baqi hain. Apne Nazim se link mangwayein.|Many requests are already waiting. Ask your Nazim for a link.|ابھی بہت سی درخواستیں باقی ہیں۔ اپنے ناظم سے لنک منگوائیں۔
Abhi bohat zyada naye account ban rahe hain. Thori der baad dobara koshish karein.|Too many new accounts are being made right now. Try again in a little while.|ابھی بہت زیادہ نئے اکاؤنٹ بن رہے ہیں۔ تھوڑی دیر بعد دوبارہ کوشش کریں۔
Apna naam likhein.|Write your name.|اپنا نام لکھیں۔
Apna ohda chunein.|Choose your role.|اپنا عہدہ چنیں۔
Apna ohda khud nahin badal sakte.|You cannot change your own role.|اپنا عہدہ خود نہیں بدل سکتے۔
Backup nahin mila|The backup was not found.|بیک اپ نہیں ملا۔
Bohat ghalat koshishein hui hain. 15 minute baad try karein.|Too many wrong tries. Try again in 15 minutes.|بہت غلط کوششیں ہوئی ہیں۔ 15 منٹ بعد کوشش کریں۔
Bohat ghalat koshishein. 15 minute baad try karein.|Too many wrong tries. Try again in 15 minutes.|بہت غلط کوششیں۔ 15 منٹ بعد کوشش کریں۔
Bohat zyada requests. Aik minute baad try karein.|Too many requests. Try again in a minute.|بہت زیادہ درخواستیں۔ ایک منٹ بعد کوشش کریں۔
Browser se kholein.|Open this in a browser.|براؤزر سے کھولیں۔
Code 5 dafa ghalat. Email aur password dobara likhein.|The code was wrong 5 times. Write your email and password again.|کوڈ 5 دفعہ غلط۔ ای میل اور پاس ورڈ دوبارہ لکھیں۔
Code ghalat hai.|The code is wrong.|کوڈ غلط ہے۔
Code ghalat hai. App mein dikhne wala naya code likhein.|The code is wrong. Write the new code shown in the app.|کوڈ غلط ہے۔ ایپ میں دکھنے والا نیا کوڈ لکھیں۔
Diya hua password nahin, apna naya password banayein.|Not the password you were given: make a new one of your own.|دیا ہوا پاس ورڈ نہیں، اپنا نیا پاس ورڈ بنائیں۔
Dono password aik jaise nahin.|The two passwords are not the same.|دونوں پاس ورڈ ایک جیسے نہیں۔
Ek ghante mein 60 se zyada email nahin ja sakti.|No more than 60 emails can go in an hour.|ایک گھنٹے میں 60 سے زیادہ ای میل نہیں جا سکتیں۔
Email nahin gayi. App Password check karein.|The email did not go. Check the App Password.|ای میل نہیں گئی۔ ایپ پاس ورڈ چیک کریں۔
Gmail set nahin. GMAIL_USER aur GMAIL_APP_PASSWORD daalein.|Gmail is not set up on the server.|جی میل سرور پر سیٹ نہیں ہے۔
Ghalat email ya password.|Wrong email or password.|غلط ای میل یا پاس ورڈ۔
Idara chunein.|Choose an organisation.|ادارہ چنیں۔
Idara nahin mila.|The organisation was not found.|ادارہ نہیں ملا۔
Idare ka naam likhein.|Write the name of the organisation.|ادارے کا نام لکھیں۔
Ijazat nahin|Your role does not allow this.|آپ کو اس کام کی اجازت نہیں۔
Is account par bohat ghalat koshishein hui hain. 15 minute baad try karein.|Too many wrong tries on this account. Try again in 15 minutes.|اس اکاؤنٹ پر بہت غلط کوششیں ہوئی ہیں۔ 15 منٹ بعد کوشش کریں۔
Is backup mein is madrase ka data nahin|This backup has no data of this madrasa.|اس بیک اپ میں اس مدرسے کا ڈیٹا نہیں۔
Is email ka account ban chuka hai. Us ka password likhein.|An account with this email has been made. Write its password.|اس ای میل کا اکاؤنٹ بن چکا ہے۔ اس کا پاس ورڈ لکھیں۔
Is email ka account pehle se hai, lekin password ghalat hai. Apna wahi password likhein.|This email already has an account, but the password is wrong. Write the password of that account.|اس ای میل کا اکاؤنٹ پہلے سے ہے، لیکن پاس ورڈ غلط ہے۔ اپنا وہی پاس ورڈ لکھیں۔
Is email ka account pehle se hai. Us ka wahi password likhein, ya doosra email.|This email already has an account. Write its password, or use another email.|اس ای میل کا اکاؤنٹ پہلے سے ہے۔ اس کا وہی پاس ورڈ لکھیں، یا دوسرا ای میل۔
Is internet se bohat zyada ghalat koshishein hui hain. 15 minute baad try karein.|Too many wrong tries from this connection. Try again in 15 minutes.|اس انٹرنیٹ سے بہت زیادہ غلط کوششیں ہوئی ہیں۔ 15 منٹ بعد کوشش کریں۔
Is internet se bohat zyada koshishein hui hain. 15 minute baad try karein.|Too many tries from this connection. Try again in 15 minutes.|اس انٹرنیٹ سے بہت زیادہ کوششیں ہوئی ہیں۔ 15 منٹ بعد کوشش کریں۔
Is ka login, password aur 2-step sirf Admin ya yeh banda khud badal sakta hai.|Only the Admin or this person can change this login, password and 2-step.|اس کا لاگ ان، پاس ورڈ اور دو قدمی حفاظت صرف ایڈمن یا یہ بندہ خود بدل سکتا ہے۔
Is ka password sirf Admin ya yeh banda khud badal sakta hai.|Only the Admin or this person can change this password.|اس کا پاس ورڈ صرف ایڈمن یا یہ بندہ خود بدل سکتا ہے۔
Is madrase ki apni website hai: us par sirf Nazim, Naib Nazim aur Ustad ke account bante hain.|This madrasa has its own website: only Nazim, Naib Nazim and Ustad accounts can be made on it.|اس مدرسے کی اپنی ویب سائٹ ہے: اس پر صرف ناظم، نائب ناظم اور استاد کے اکاؤنٹ بنتے ہیں۔
Jis madrase ki apni website ho us par sirf Nazim, Naib Nazim aur Ustad ke account bante hain.|On a madrasa with its own website, only Nazim, Naib Nazim and Ustad accounts can be made.|جس مدرسے کی اپنی ویب سائٹ ہو اس پر صرف ناظم، نائب ناظم اور استاد کے اکاؤنٹ بنتے ہیں۔
Is naam aur ilaqe ka madrasa pehle se hai. Ilaqa likhein ya naam thora alag rakhein. Us madrase mein kaam karte hain to us ke Nazim se link mangwayein.|There is already a madrasa with this name and area. Write the area, or a slightly different name. If you work in that madrasa, ask its Nazim for a link.|اس نام اور علاقے کا مدرسہ پہلے سے ہے۔ علاقہ لکھیں یا نام تھوڑا الگ رکھیں۔ اس مدرسے میں کام کرتے ہیں تو اس کے ناظم سے لنک منگوائیں۔
Is ohday ka user banane ya badalne ki ijazat aap ko nahin.|You are not allowed to make or change a user of this role.|اس عہدے کا صارف بنانے یا بدلنے کی اجازت آپ کو نہیں۔
Is ohday ki ijazat Admin dete hain.|The Admin gives permission for this role.|اس عہدے کی اجازت ایڈمن دیتے ہیں۔
Is user ka link banane ki ijazat nahin.|You are not allowed to make a link for this user.|اس صارف کا لنک بنانے کی اجازت نہیں۔
Is user ko hatane ki ijazat nahin.|You are not allowed to remove this user.|اس صارف کو ہٹانے کی اجازت نہیں۔
Kam az kam ek madrasa khula rehna zaroori hai.|At least one madrasa must stay open.|کم از کم ایک مدرسہ کھلا رہنا ضروری ہے۔
Madaris 20 se zyada hain: backup Settings se download karein.|There are more than 20 madaris: download the backup from Settings.|مدارس 20 سے زیادہ ہیں: بیک اپ سیٹنگز سے ڈاؤن لوڈ کریں۔
Madrasa chunein|Choose a madrasa.|مدرسہ چنیں۔
Madrasa chunein.|Choose a madrasa.|مدرسہ چنیں۔
Madrasa nahin mila.|The madrasa was not found.|مدرسہ نہیں ملا۔
Madrasa sirf Admin ya Admin Director add kar sakte hain.|Only the Admin or Admin Director can add a madrasa.|مدرسہ صرف ایڈمن یا ایڈمن ڈائریکٹر شامل کر سکتے ہیں۔
Madrase ka naam likhein.|Write the name of the madrasa.|مدرسے کا نام لکھیں۔
Maujooda password ghalat hai.|The current password is wrong.|موجودہ پاس ورڈ غلط ہے۔
Naam aur sahi email (ya username) likhein.|Write a name and a correct email (or username).|نام اور صحیح ای میل (یا یوزر نیم) لکھیں۔
Naye madrase ke saath sirf usi madrase ka login banta hai, jaise Nazim.|With a new madrasa only a login of that madrasa can be made, like Nazim.|نئے مدرسے کے ساتھ صرف اسی مدرسے کا لاگ ان بنتا ہے، جیسے ناظم۔
Ohda chunein.|Choose a role.|عہدہ چنیں۔
Password ghalat hai. Is email ka jo password pehle se hai wohi likhein.|The password is wrong. Write the password this email already has.|پاس ورڈ غلط ہے۔ اس ای میل کا جو پاس ورڈ پہلے سے ہے وہی لکھیں۔
Pehle apna naya password banayein.|First make your own new password.|پہلے اپنا نیا پاس ورڈ بنائیں۔
Pehle is email aur diye hue password se andar aa kar apna naya password banayein, phir yeh link dobara kholein.|First sign in with this email and the password you were given, make your own new password, then open this link again.|پہلے اس ای میل اور دیے ہوئے پاس ورڈ سے اندر آ کر اپنا نیا پاس ورڈ بنائیں، پھر یہ لنک دوبارہ کھولیں۔
Pehle madrasa chunein.|First choose a madrasa.|پہلے مدرسہ چنیں۔
Purana password ghalat hai.|The old password is wrong.|پرانا پاس ورڈ غلط ہے۔
Purana password nahin, naya password banayein.|Not the old password: make a new one.|پرانا پاس ورڈ نہیں، نیا پاس ورڈ بنائیں۔
Qari / Ustad ke liye class chunein (pehle Classes mein class banayein).|Choose a class for the Qari / Ustad (first make the class in Classes).|قاری / استاد کے لیے کلاس چنیں (پہلے کلاسز میں کلاس بنائیں)۔
Ustad ke liye class chunein (pehle Classes mein class banayein).|Choose a class for the Ustad (first make the class in Classes).|استاد کے لیے کلاس چنیں (پہلے کلاسز میں کلاس بنائیں)۔
Sahi email aur message likhein|Write a correct email and a message.|صحیح ای میل اور پیغام لکھیں۔
Sahi email likhein.|Write a correct email.|صحیح ای میل لکھیں۔
HAAN likhein|Write HAAN to confirm.|تصدیق کے لیے HAAN لکھیں۔
Waqt guzar gaya. Email aur password dobara likhein.|Time ran out. Write your email and password again.|وقت گزر گیا۔ ای میل اور پاس ورڈ دوبارہ لکھیں۔
Yeh Madarsa backup nahin|This is not a backup of this app.|یہ اس ایپ کا بیک اپ نہیں۔
Yeh abhi shamil nahin hue. Email ghalat ho to yahan se hata kar dobara dawat dein.|This person has not joined yet. If the email is wrong, remove them here and invite them again.|یہ ابھی شامل نہیں ہوئے۔ ای میل غلط ہو تو یہاں سے ہٹا کر دوبارہ دعوت دیں۔
Yeh darkhwast ab nahin hai.|This request is no longer here.|یہ درخواست اب نہیں ہے۔
Yeh device pehle hi logout hai.|This device is already logged out.|یہ ڈیوائس پہلے ہی لاگ آؤٹ ہے۔
Yeh email kisi aur account mein hai.|This email belongs to another account.|یہ ای میل کسی اور اکاؤنٹ میں ہے۔
Yeh hazri Admin ne lagayi hai, sirf Admin badal sakta hai.|The Admin marked this attendance, and only the Admin can change it.|یہ حاضری ایڈمن نے لگائی ہے، صرف ایڈمن بدل سکتا ہے۔
Yeh hazri lagane ki ijazat nahin.|You are not allowed to mark this attendance.|یہ حاضری لگانے کی اجازت نہیں۔
Yeh kaam ho chuka hai.|This has already been done.|یہ کام ہو چکا ہے۔
Yeh kaam maloom nahin.|This action is not known.|یہ کام معلوم نہیں۔
Yeh link ab kaam nahin karta.|This link no longer works.|یہ لنک اب کام نہیں کرتا۔
Yeh link ab kaam nahin karta: istemal ho chuka hai ya waqt guzar gaya. Apne Nazim ya Admin se naya link mangwayein.|This link no longer works: it has been used, or its time has passed. Ask your Nazim or Admin for a new one.|یہ لنک اب کام نہیں کرتا: استعمال ہو چکا ہے یا وقت گزر گیا۔ اپنے ناظم یا ایڈمن سے نیا لنک منگوائیں۔
Yeh madrasa ab aap ke liye khula nahin.|This madrasa is no longer open to you.|یہ مدرسہ اب آپ کے لیے کھلا نہیں۔
Yeh madrasa abhi band hai. Admin se rabta karein.|This madrasa is closed right now. Please contact the Admin.|یہ مدرسہ ابھی بند ہے۔ ایڈمن سے رابطہ کریں۔
Yeh madrasa band hai.|This madrasa is closed.|یہ مدرسہ بند ہے۔
Yeh user nahin mila.|This user was not found.|یہ صارف نہیں ملا۔
Yeh version ab mojood nahin.|This version is no longer here.|یہ ورژن اب موجود نہیں۔
nahin mila|Not found.|نہیں ملا۔
Password kam az kam # harf ka ho.|The password must be at least # characters.|پاس ورڈ کم از کم # حروف کا ہو۔
Password mein harf aur number dono hon.|Use both letters and numbers in the password.|پاس ورڈ میں حروف اور نمبر دونوں لکھیں۔`.trim().split('\n').map(l => l.split('|'));
const LAFZ = new Map(), NAMOONA = [];
for (const [r, e, u] of P) if (/[*#]/.test(r)) NAMOONA.push([new RegExp('^' + r.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '(.+?)').replace(/#/g, '(\\d+)') + '$'), e, u]); else LAFZ.set(r, [e, u]);
// [English, Urdu]; na mile to wahi Roman
module.exports = s => { s = String(s ?? ''); const a = LAFZ.get(s); if (a) return a; for (const [r, e, u] of NAMOONA) { const m = r.exec(s); if (m) return [e, u].map(t => { let i = 0; return t.replace(/[*#]/g, () => m[++i]); }); } return [s, s]; };
module.exports.sab = P.map(x => x[0]);
