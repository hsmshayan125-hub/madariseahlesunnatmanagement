// Gtech AI ka panel (likh kar ya bol kar) + forms par duplicate ki rok
window.guard = (t, o) => {
  const same = (a, b) => String(a ?? '').trim().toLowerCase() === String(b ?? '').trim().toLowerCase();
  const L = (e, u) => localStorage.getItem('madarsa_lang') === 'ur' ? u : e, SAVE = L('Save it?', 'محفوظ کر دیں؟'); let msg = '';
  if (t === 'accounts') {
    const m = o.type === 'Fees' && o.sid ? fMon(o) : '';
    if (m && DB.accounts.some(a => a.type === 'Fees' && a.sid == o.sid && fMon(a) === m)) msg = L(`The fee of this student for ${m} is already written.`, `اس طالب علم کی ${m} کی فیس پہلے سے درج ہے۔`);
    else if (DB.accounts.some(a => same(a.type, o.type) && a.amount == o.amount && same(a.desc, o.desc) && same(a.date, o.date))) msg = L('There is already a record just like this.', 'ایسا ہی ریکارڈ پہلے سے موجود ہے۔');
    msg = (msg ? msg + '\n' : '') + `${tr(o.kind)}، ${tr(o.type)}: Rs. ${o.amount}\n${SAVE}`.replace('، ', L(', ', '، '));
  } else if (t === 'expenses') {
    const dup = DB.expenses.some(a => same(a.c, o.c) && a.a == o.a && same(a.d, o.d));
    msg = (dup ? L('There is already an expense just like this.\n', 'ایسا ہی خرچہ پہلے سے موجود ہے۔\n') : '') + `${L('Expense', 'خرچ')}: Rs. ${o.a}\n${SAVE}`;
  } else if (t === 'salaries') {
    const dup = DB.salaries.some(a => same(a.name, o.name) && a.month === o.month);
    msg = (dup ? L('The salary of this month is already written. It will be replaced.\n', 'اس ماہ کی تنخواہ پہلے سے درج ہے۔ نئی اس کی جگہ لے گی۔\n') : '') + `${o.name}: Rs. ${o.total}\n${SAVE}`;
  } else if (t === 'students' && DB.students.some(a => same(a.name, o.name) && same(a.father, o.father)))
    msg = L('A student with the same name and father is already here. Admit anyway?', 'اسی نام اور والد کا طالب علم پہلے سے داخل ہے۔ پھر بھی داخلہ کریں؟');
  if (msg && !confirm(msg)) throw new Error('User ne Nahin kaha');
};
(() => {
  const css = document.createElement('style');
  css.textContent = `
#mg-btn{position:fixed;right:14px;bottom:154px;z-index:99990;width:50px;height:50px;border-radius:50%;border:2px solid transparent;cursor:pointer;color:var(--on,#fff);font-size:22px;box-shadow:0 14px 34px -10px var(--glow,#3d5ffd),inset 0 1px 0 rgba(255,255,255,.35);
 background:linear-gradient(180deg,var(--acc2,#4c6cff),var(--acc,#3d5ffd)) padding-box,conic-gradient(from 210deg,var(--at,#9dabff),var(--acc,#3d5ffd),#fff,var(--acc,#3d5ffd),var(--at,#9dabff)) border-box;transition:transform .16s ease-out}
#mg-btn:hover{transform:scale(1.07)}#mg-btn:active{transform:scale(.95)}
@keyframes mg-in{from{opacity:0;transform:translateY(8px)}}
#mg{width:min(94vw,440px);max-height:84vh;padding:0;border:0;border-radius:20px;background:linear-gradient(160deg,var(--sheen,#ffffff0e),transparent 40%),var(--pop,#111b42);color:var(--fg,#f4f7ff);font:15px Outfit,system-ui;box-shadow:var(--shadow,0 24px 70px #000a)}
#mg[open]{display:flex;flex-direction:column;animation:mg-in .16s ease-out}
#mg::backdrop{background:rgba(3,6,18,.68)}
#mg header{display:flex;justify-content:space-between;align-items:center;padding:14px 16px;background:radial-gradient(240px circle at var(--x,20%) 0,color-mix(in srgb,var(--acc,#3d5ffd) 34%,transparent),transparent 70%)}
#mg button{font:inherit;border:1px solid var(--line2,#ffffff2a);border-radius:10px;padding:9px 14px;background:var(--field,#ffffff0d);color:inherit;cursor:pointer}
#mg-tools{display:flex;gap:6px}
#mg-btn.on::after{content:'';position:absolute;top:-2px;right:-2px;width:13px;height:13px;border-radius:50%;background:#ff3b30;border:2px solid #fff}
#mg-mic.on{background:#c5221f;animation:mg-pulse 1s ease-in-out infinite}
@keyframes mg-pulse{50%{box-shadow:0 0 0 7px #c5221f33}}
#mg-log{overflow:auto;padding:0 14px;flex:1;min-height:120px}
.mg-m{margin:8px 0;padding:10px 12px;border-radius:14px;background:var(--soft,#ffffff12);white-space:pre-wrap;animation:mg-in .3s ease-out}
.mg-u{background:color-mix(in srgb,var(--acc,#3d5ffd) 30%,transparent);margin-left:18%}
.mg-m table{width:100%;border-collapse:collapse;margin-top:6px;font-size:13px}
.mg-m td{padding:4px 6px 4px 0;border-top:1px solid var(--line,#ffffff1c)}
.mg-w{color:var(--warn,#f5c765)}
.mg-m,.mg-c{font-family:'SA Nastaliq','Noto Nastaliq Urdu','Jameel Noori Nastaleeq','Urdu Typesetting',system-ui;font-size:17px;line-height:2;text-align:start}
.mg-e{font-family:"Inter Tight",Outfit,system-ui,sans-serif!important;font-size:16px!important;line-height:1.55!important}
.mg-yn{display:flex;gap:8px;margin-top:8px}.mg-yn button:first-child{background:linear-gradient(180deg,var(--acc2,#4c6cff),var(--acc,#3d5ffd))!important;color:var(--on,#fff)!important}
.mg-c{display:flex;flex-wrap:wrap;gap:6px;margin:10px 0}.mg-c button{font-size:13px!important;padding:5px 11px!important;border-radius:16px!important}
#mg form{display:flex;gap:8px;padding:12px 14px}
#mg input{flex:1;min-width:0;font:inherit;padding:10px 12px;border-radius:10px;border:1px solid var(--line2,#ffffff2a);background:var(--field,#ffffff0d);color:var(--fg,#fff)}
@media (prefers-reduced-motion:reduce){#mg[open],.mg-m,#mg-mic.on{animation:none}}`;
  const btn = document.createElement('button'), box = document.createElement('dialog');
  btn.id = 'mg-btn'; btn.textContent = '✦'; btn.title = 'Gtech AI'; box.id = 'mg';
  box.innerHTML = `<header><b>Gtech AI</b><span id="mg-tools"><button type="button" id="mg-vol" title="آواز">🔊</button><button type="button" id="mg-x">بند</button></span></header><div id="mg-log" aria-live="polite"></div>
    <form><button type="button" id="mg-mic" title="بول کر بتائیں">🎤</button><input id="mg-in" autocomplete="off" maxlength="3000" placeholder="بولیں یا لکھیں" dir="auto"><button>بھیجیں</button></form>`;
  document.head.append(css); document.body.append(btn, box);
  // panel ki zaban wahi jo app ki. Jawab usi zaban mein aata hai jis mein poocha jaye.
  const EN = () => { try { return localStorage.getItem('madarsa_lang') !== 'ur'; } catch { return true; } }, W = (u, e) => EN() ? e : u;
  const SAB = { 'محفوظ نہیں ہوا۔': 'It was not saved.', 'ٹھیک ہے، کچھ محفوظ نہیں کیا۔': 'All right, nothing was saved.', 'یہ تصدیق اب موجود نہیں۔ حکم دوبارہ دیجیے۔': 'This is no longer waiting. Please say it again.', 'وقت گزر گیا۔ حکم دوبارہ دیجیے۔': 'Time ran out. Please say it again.' };
  const urduMein = s => /[\u0600-\u06ff]/.test(s); let angrezi = false; // aakhri tajweez angrezi mein thi
  const baat = t => !angrezi ? t : SAB[t] || String(t).replace('محفوظ ہو گیا ✔', 'Saved ✔').replace(' رسید: ', ' Receipt: ');
  const log = box.querySelector('#mg-log'), input = box.querySelector('#mg-in');
  const el = (tag, text, cls) => { const e = document.createElement(tag); if (text !== undefined) e.textContent = text; if (cls) e.className = cls; return e; };
  const add = (text, cls = '') => { const d = el('div', text, 'mg-m ' + (urduMein(String(text)) ? '' : 'mg-e ') + cls); d.dir = 'auto'; log.append(d); log.scrollTop = log.scrollHeight; return d; };
  const post = async (url, body) => {
    const r = await fetch(url, { method: 'POST', headers: { 'x-app': '1', 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal: AbortSignal.timeout(120000) });
    if (r.status === 401) { location.reload(); throw new Error('login'); }
    if (!r.ok) throw new Error('server');
    return r.json();
  };
  const mic = box.querySelector('#mg-mic'), vol = box.querySelector('#mg-vol');
  const audio = new Audio(); let HINT = input.placeholder;
  const naam = () => { HINT = input.placeholder = W('بولیں یا لکھیں', 'Speak or write'); box.querySelector('#mg-x').textContent = W('بند', 'Close'); box.querySelector('form button:last-child').textContent = W('بھیجیں', 'Send'); vol.title = W('آواز', 'Voice'); mic.title = W('بول کر بتائیں', 'Speak'); };
  let voiceOn = true, warned = false, noTts = false, voices = [];
  // on: sunne wala mode; busy: AI soch ya bol raha hai; spk: taaza jawab ka number; called: "جی ٹیک" ke baad kab tak hukm lena hai
  let on = false, busy = false, spk = 0, rec = null, timer = 0, called = 0, fails = 0, lang = 'ur-PK';
  const synth = window.speechSynthesis, loadVoices = () => { voices = synth ? synth.getVoices().filter(v => /^ur/i.test(v.lang)) : []; };
  if (synth) { loadVoices(); synth.addEventListener?.('voiceschanged', loadVoices); }
  const hush = () => { spk++; busy = true; audio.onended = null; audio.pause(); synth?.cancel(); clearTimeout(timer); rec?.abort(); };
  let jawab = false; // Gtech ne sawal poocha: jawab ke liye pukaar dobara nahin chahiye
  const ready = () => { busy = false; if (jawab && on) { called = Date.now() + 12000; input.placeholder = W('جی، فرمائیے…', 'Yes, go on…'); setTimeout(() => { if (Date.now() >= called) paint(); }, 12100); } jawab = false; start(); };
  const stopAll = () => { jawab = false; hush(); ready(); };

  // pehle ElevenLabs (key ho to), warna browser ki Urdu awaz (Microsoft Edge aur Android mein mojood). Bolte waqt mic band rehta hai.
  async function speak(text) {
    hush(); const id = spk, done = () => { if (id === spk && busy) ready(); };
    if (!voiceOn || !text) return done();
    if (!noTts) try {
      const r = await fetch('/api/tts', { method: 'POST', headers: { 'x-app': '1', 'Content-Type': 'application/json' }, body: JSON.stringify({ text }) });
      if (id !== spk) return;
      if (r.ok) {
        const b = await r.blob(); if (id !== spk) return;
        URL.revokeObjectURL(audio.src); audio.src = URL.createObjectURL(b); audio.onended = done; await audio.play(); return;
      }
      if (r.status === 503) noTts = true; else console.warn((await r.json()).error);
    } catch (e) { console.warn(e); }
    if (id !== spk) return;
    if (!urduMein(text) && synth) { const u = new SpeechSynthesisUtterance(text); u.lang = 'en-US'; u.rate = .95; u.onend = u.onerror = done; synth.speak(u); setTimeout(done, 5000 + text.length * 120); return; }
    if (!voices.length) loadVoices();
    if (!voices.length) { if (!warned) { warned = true; add(W('اس براؤزر میں اردو آواز موجود نہیں ہے۔ Microsoft Edge میں کھولیں، یا ElevenLabs کی key لگائیں۔', 'This browser has no Urdu voice. Open it in Microsoft Edge to hear the answers.'), 'mg-w'); } return done(); }
    const u = new SpeechSynthesisUtterance(text); u.voice = voices.find(v => /PK/i.test(v.lang)) || voices[0]; u.lang = u.voice.lang; u.rate = .95; u.onend = u.onerror = done;
    synth.speak(u); setTimeout(done, 5000 + text.length * 150); // kabhi browser onend nahin bhejta
  }

  // "جی ٹیک" ki pukaar: is ke baad wali baat lautata hai, pukaar na ho to null. "جی ٹھیک ہے" pukaar nahin.
  const WAKE = /(?:^|[\s،,.!؟?])(?:جی|جے|g|gee|ji)[\s.\-\u200c]*(?:ٹیکس|ٹیک|ٹیگ|ٹک|تیک|tech|teck|tek|tec)(?:[\s.\-]*(?:اے[\s.]*آئی|a[\s.]*i))?(?=$|[\s،,.!؟?:])(?!\s*(?:ہے|ہیں|ہوں|hai|hain)(?:$|\s))/i;
  const wake = window.gtechPukaar = text => {
    let t = String(text || '').replace(/[\u064B-\u0652]/g, '').replace(/ي/g, 'ی').replace(/ك/g, 'ک'), m = WAKE.exec(t);
    if (!m) return null;
    while (m) { t = t.slice(m.index + m[0].length); m = /^[\s،,.!؟?:]*$/.test(t.slice(0, WAKE.exec(t)?.index ?? 0)) && WAKE.exec(t); }
    return t.replace(/^[\s،,.!؟?:\-]+/, '').trim();
  };
  const beep = () => { try { const c = beep.c ||= new AudioContext(), o = c.createOscillator(), g = c.createGain(); o.frequency.value = 880; g.gain.value = .08; o.connect(g).connect(c.destination); o.start(); o.stop(c.currentTime + .12); } catch {} };
  const paint = () => { mic.classList.toggle('on', on); btn.classList.toggle('on', on); input.placeholder = on ? W('پہلے «جی ٹیک» بولیں', 'Say “G Tech” first') : HINT; };
  const off = msg => { on = false; called = 0; clearTimeout(timer); rec?.abort(); paint(); if (msg) { if (!box.open) box.showModal(); add(msg, 'mg-w'); } };
  function start() { clearTimeout(timer); if (on) timer = setTimeout(open, 300); }
  function open() {
    if (!on || busy || rec || document.hidden) return;
    const r = rec = new (window.SpeechRecognition || window.webkitSpeechRecognition)(), began = Date.now(), since = {};
    r.lang = lang; r.interimResults = true; r.maxAlternatives = 5; r.continuous = !/Android/i.test(navigator.userAgent);
    r.onresult = e => {
      fails = 0;
      for (let i = e.resultIndex; i < e.results.length && !busy; i++) {
        const res = e.results[i], alts = [...res].map(a => a.transcript); since[i] ||= Date.now();
        let cmd = alts.map(wake).find(c => c !== null) ?? null;
        if (cmd === null && called > since[i]) cmd = alts[0].trim(); // pukaar abhi abhi ho chuki thi
        if (cmd === null) continue; // pukaar ke baghair: na dikhao, na bhejo
        input.value = cmd;
        if (!res.isFinal) continue;
        input.value = '';
        if (cmd) { called = 0; if (!box.open) box.showModal(); send(cmd); }
        else { called = Date.now() + 10000; beep(); input.placeholder = W('جی، فرمائیے…', 'Yes, go on…'); setTimeout(() => { if (Date.now() >= called) paint(); }, 10100); }
      }
    };
    r.onerror = e => {
      if (e.error === 'not-allowed' || e.error === 'service-not-allowed') off(W('مائیک کی اجازت دیجیے۔', 'Please allow the microphone.'));
      else if (e.error === 'audio-capture') off(W('مائیک نہیں ملا۔', 'No microphone was found.'));
      else if (e.error === 'language-not-supported') { if (lang === 'ur-PK') lang = 'ur-IN'; else off(W('یہ براؤزر اردو نہیں سن سکتا۔ گوگل کروم میں کھولیں، یا لکھ کر بتائیں۔', 'This browser cannot hear Urdu. Open it in Google Chrome, or write instead.')); }
      else if (e.error === 'network' && ++fails > 3) off(W('آواز سمجھنے کے لیے انٹرنیٹ چاہیے۔ مائیک دوبارہ دبائیں۔', 'The internet is needed to understand speech. Press the microphone again.'));
    };
    r.onend = () => {
      if (rec === r) rec = null;
      if (!busy && Date.now() - began < 500 && ++fails > 6) return off(W('مائیک نہیں چل رہا۔ دوبارہ دبائیں۔', 'The microphone is not working. Press it again.'));
      if (!busy) start();
    };
    try { r.start(); } catch { rec = null; off(W('مائیک نہیں چل رہا۔ دوبارہ دبائیں۔', 'The microphone is not working. Press it again.')); }
  }
  function listen() { // mic ka button: sunna shuru / band
    if (on) { off(); return; }
    if (!(window.SpeechRecognition || window.webkitSpeechRecognition)) return add(W('اس براؤزر میں بولنے کی سہولت نہیں ہے۔ گوگل کروم استعمال کریں، یا لکھ کر بتائیں۔', 'This browser cannot listen. Use Google Chrome, or write instead.'), 'mg-w');
    on = true; fails = 0; paint(); stopAll();
    if (!listen.told) { listen.told = true; add(W('میں سن رہا ہوں۔ ہر بات سے پہلے «جی ٹیک» بولیں، مثلاً: جی ٹیک، احمد کی فیس جمع کرو۔ اس کے بغیر میں کچھ نہیں کروں گا۔ جب میں سوال پوچھوں تو سیدھا جواب دے دیں۔', 'I am listening, in Urdu. Say “G Tech” before each thing, for example: G Tech, Ahmed ki fees jama karo. Without it I do nothing. When I ask you something, just answer.')); }
  }
  document.addEventListener('visibilitychange', () => { if (document.hidden) rec?.abort(); else if (!busy) start(); }); // doosre tab mein mic band
  function finish(out) {
    const t = baat(out.text); add(t); if (out.saved) xSync();
    speak(t === out.text ? out.say || out.text : t);
  }
  function show(r) {
    for (const a of r.actions || []) {
      if (a.type === 'go') {
        const p = pxPage(a.page); // har ohde ka apna safha
        if (p) { go(p, a.id ? { id: a.id } : undefined); box.close(); } else r = { ...r, text: W('آپ کو اس صفحے کی اجازت نہیں ہے۔', 'Your role cannot open this page.'), say: '' };
      } else if (a.type === 'receipt') { box.close(); showRc(Number(a.id)); }
    }
    angrezi = !urduMein(r.text || '');
    const d = add(r.text);
    if (r.rows?.length) {
      const t = el('table'); r.rows.forEach(row => { const tr = el('tr'); row.forEach(c => tr.append(el('td', c))); t.append(tr); }); d.append(t);
    }
    if (r.type === 'confirm') {
      r.lines?.forEach(l => d.append(el('div', '• ' + l)));
      if (r.warn) d.append(el('div', '⚠ ' + r.warn, 'mg-w'));
      const bar = el('div'), buttons = (angrezi ? ['Yes', 'No'] : ['ہاں', 'نہیں']).map(label => el('button', label));
      bar.className = 'mg-yn';
      buttons.forEach((b, i) => { bar.append(b, ' '); b.onclick = async () => {
        buttons.forEach(x => x.disabled = true); stopAll();
        try { finish(await post('/api/confirm', { token: r.token, yes: i === 0 })); bar.remove(); }
        catch { add(W('سرور تک بات نہیں پہنچی۔ دوبارہ دبائیے، دو دفعہ محفوظ نہیں ہوگا۔', 'It did not reach the server. Press again, it will not be saved twice.')); buttons.forEach(x => x.disabled = false); }
      }; });
      d.append(bar);
    }
    if (r.sada && show.told !== r.sada) { show.told = r.sada; d.append(el('div', r.sada === 'had' ? W('⚠ آج کے AI سوال پورے ہو گئے ہیں۔ کل تک سادہ جواب ملیں گے۔', '⚠ Today’s AI questions are used up. Until tomorrow the answers are simple ones.') : W('⚠ بڑا AI اس وقت جواب نہیں دے رہا، اس لیے یہ سادہ جواب ہے۔ تھوڑی دیر بعد دوبارہ پوچھیں۔', '⚠ The big AI is not answering right now, so this is a simple answer. Ask again in a while.'), 'mg-w')); }
    log.scrollTop = log.scrollHeight; jawab = r.type === 'confirm' || /[؟?]\s*$/.test(r.text || '');
    speak(r.say || r.text);
  }
  async function send(text) {
    hush(); input.value = ''; add(text, 'mg-u');
    log.querySelectorAll('.mg-yn').forEach(x => x.remove());
    const wait = add('…');
    try {
      const r = await post('/api/ask', { text, mid: pxMid() }); wait.remove();
      if (r.type === 'done') return finish(r);
      show(r);
    } catch { wait.remove(); add(W('سرور یا انٹرنیٹ چیک کیجیے۔', 'Please check the server or the internet.')); ready(); }
  }
  const chips = () => { // pehli dafa: salam aur chand misalein
    add(W('السلام علیکم! میں جی ٹیک اے آئی ہوں۔ لکھیں، یا مائیک دبا کر ہر بات سے پہلے «جی ٹیک» بولیں۔ میں مدرسے کا کام کر دوں گا۔', 'Assalamu Alaikum! I am Gtech AI. Write to me in English, Urdu or Roman Urdu, or press the microphone and say “G Tech” first. I will do the work of the madrasa.'));
    const c = el('div', undefined, 'mg-c'); c.dir = W('rtl', 'ltr');
    for (const t of window.KIT?.me.many ? W(['کل کتنے مدارس اور کتنے بچے ہیں', 'اس ماہ سب مدارس کا فنڈ بتاؤ', 'کس مدرسے میں قاری نہیں ہے'], ['How many madaris and students are there?', 'What is the balance this month?']) : EN() ? ['What is the balance this month?', 'Whose fees are due?', 'Who is absent today?', ...(can('admission') ? ['Add 5000 ration expense', 'Add a new student'] : [])] : ['آج کا کل حساب اور بیلنس بتاؤ', 'کس کی فیس باقی ہے', 'آج کون نہیں آیا', ...(can('admission') ? ['5 ہزار روپے راشن کا خرچہ لکھو', 'ایک نیا بچہ آیا ہے'] : [])]) { const b = el('button', t); b.type = 'button'; b.onclick = () => { send(t); }; c.append(b); }
    log.append(c);
  };
  let khuli = ''; btn.onclick = () => { const z = W('ur', 'en'); if (z !== khuli) { khuli = z; naam(); if (log.children.length <= 2) log.replaceChildren(); } if (!log.children.length) chips(); box.showModal(); input.focus(); };
  box.querySelector('#mg-x').onclick = () => { stopAll(); box.close(); };
  box.oncancel = stopAll; // panel band ho tab bhi "جی ٹیک" suna jata hai; mic ka button dabane se sunna band
  mic.onclick = listen;
  vol.onclick = () => { voiceOn = !voiceOn; vol.textContent = voiceOn ? '🔊' : '🔇'; if (!voiceOn) stopAll(); };
  box.querySelector('header').onpointermove = e => e.currentTarget.style.setProperty('--x', e.offsetX + 'px');
  box.querySelector('form').onsubmit = e => {
    e.preventDefault();
    const text = input.value.trim(); if (!text) return;
    send(wake(text) || text);
  };
})();

// GTech logo ke baad poster: 5 second, Skip ke saath
(() => {
  const img = new Image(), SRC = '/poster.jpg'; if (document.getElementById('iv') && SRV.me.ghar?.apna) img.src = SRC; // intro chal raha ho tab hi
  const css = document.createElement('style');
  css.textContent = `.iv-on #mg-btn,.iv-on button[title=Gmail]{visibility:hidden}
#mp{position:fixed;inset:0;z-index:100000;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;padding:14px;background:radial-gradient(circle at 50% 30%,#0f6b4c,#01150f 75%);animation:mp-in .5s both}
#mp img{max-width:100%;max-height:calc(100% - 90px);object-fit:contain;border-radius:14px;box-shadow:0 20px 60px #000a;border:1px solid #d9b45b88}
#mp button{font:700 16px system-ui;padding:11px 34px;border-radius:30px;border:2px solid #d9b45b;background:#06392b;color:#fff;cursor:pointer}
#mp i{display:block;width:min(70%,300px);height:4px;border-radius:4px;background:#ffffff26;overflow:hidden}
#mp i b{display:block;height:100%;background:#d9b45b;transform-origin:left;transform:scaleX(0);animation:mp-bar 5s linear forwards}
@keyframes mp-in{from{opacity:0}}@keyframes mp-bar{to{transform:scaleX(1)}}`;
  document.head.append(css);
  window.madPoster = next => {
    const box = document.createElement('div'), bar = document.createElement('i'), skip = document.createElement('button');
    box.id = 'mp'; if (!img.src) img.src = SRC; img.alt = 'Darul Uloom Memon'; skip.textContent = 'Skip';
    let timer, done = false;
    const close = () => { if (done) return; done = true; clearTimeout(timer); box.remove(); };
    const start = () => { box.append(img, bar, skip); bar.innerHTML = '<b></b>'; skip.focus(); timer = setTimeout(close, 5000); };
    skip.onclick = close;
    document.body.append(box); next(); // app peeche tayyar hoti rahe
    if (img.complete) img.naturalWidth ? start() : close();
    else { const wait = setTimeout(close, 8000); img.onload = () => { clearTimeout(wait); if (!done) start(); }; img.onerror = close; }
  };
})();
