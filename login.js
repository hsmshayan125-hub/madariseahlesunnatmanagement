// Login page ka design (Madarsa theme). Server par render hota hai.
// logo alag file: page foran khulta hai, aur logo browser aik hi dafa utarta hai
const png = f => `/${f}?v=${require('crypto').createHash('sha256').update(require('fs').readFileSync(require('path').join(__dirname, 'public', f))).digest('hex').slice(0, 16)}`;
const LOGO = png('logo.png'), ICON = png('icon.png');
const svg = s => `url("data:image/svg+xml,${encodeURIComponent(s)}")`;
const PATTERN = svg("<svg xmlns='http://www.w3.org/2000/svg' width='64' height='64' fill='none' stroke='#d9b45b' stroke-opacity='.13'><path d='M32 8l7 17 17 7-17 7-7 17-7-17-17-7 17-7z'/><path d='M15 15h34v34H15z'/><path d='M32 0v8M32 56v8M0 32h8M56 32h8'/></svg>");
const BOOK = `<svg class="book" viewBox="0 0 220 70" aria-hidden="true"><path d="M110 18C86 2 46 2 14 12v42c32-9 70-8 96 6 26-14 64-15 96-6V12C174 2 134 2 110 18z" fill="#fdf6e3" stroke="#d9a93f" stroke-width="3"/><path d="M110 18v42" stroke="#d9a93f" stroke-width="2"/>
<g stroke="#9a8a62" stroke-width="1.4" fill="none"><path d="M30 20c22-5 45-4 64 4M30 30c22-5 45-4 64 4M30 40c22-5 45-4 64 4M126 24c19-8 42-9 64-4M126 34c19-8 42-9 64-4M126 44c19-8 42-9 64-4"/></g><path d="M50 62l60-4 60 4-20 6h-80z" fill="#8a5a22"/></svg>`;
const SKY = svg("<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 400 80' fill='#f7f1dd' fill-opacity='.16'><path d='M0 80V62h20V30l5-12 5 12v32h22V50c0-14 14-16 18-28 4 12 18 14 18 28v12h30V44h12c0-12 16-14 22-26 2-4 4-8 6-12 2 4 4 8 6 12 6 12 22 14 22 26h12v18h30V50c0-14 14-16 18-28 4 12 18 14 18 28v12h22V30l5-12 5 12v32h220v18z'/></svg>");

const esc = v => String(v ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
// accept: account pehle se hai, nayi jagah ka invite maujooda password se qubool. choose: aik se zyada jagah ho to login ke baad chunna.
// code: password theek, ab mobile ka 6 hindson wala code. fresh: apna naya password banana. join: invite link ka raaz (true = link abhi khula hai, raaz page khud # se leta hai)
module.exports = function loginPage({ setup = false, error = '', code = '', fresh = '', login = '', join = '', accept = null, choose = null, hold = 0, khud = null, intezar = null } = {}) {
  // 3 ghalat password: button 30 second band, ginti saamne
  const wait = hold ? `<script>addEventListener('DOMContentLoaded',()=>{const p=document.getElementById('ruko'),t=p.firstChild.data,b=p.closest('.panel')?.querySelector('form button:not([type=button])'),end=Date.now()+${hold | 0}*1000,f=()=>{const n=Math.ceil((end-Date.now())/1000);if(b)b.disabled=n>0;p.textContent=n>0?t+' '+n+' second baad try karein.':'Ab dobara try karein.';n>0&&setTimeout(f,1000)};f()})</script>` : '';
  const bad = error ? `<p class="err" role="alert"${hold ? ' id="ruko"' : ''}>${esc(hold ? '3 dafa ghalat password.' : error)}${hold ? `<noscript> ${hold | 0} second baad try karein.</noscript>` : ''}</p>${wait}` : '';
  const step = code ? `<div class="panel" id="step">${bad}<form method="post" action="/login/code"><p class="note">Mobile ki Authenticator app mein dikhne wala 6 hindson ka code likhein.</p><input type="hidden" name="token" value="${esc(code)}"><input name="code" inputmode="numeric" autocomplete="one-time-code" maxlength="7" placeholder="6 hindson ka code" aria-label="6 hindson ka code" required autofocus><button class="btn"><span>Login</span></button></form><a class="link" href="/">← Wapas</a></div>`
    : join === true ? `<div class="panel" id="step"><form method="post" action="/join" id="jf"><p class="note" id="jn">Aap ka link khul raha hai...</p><input type="hidden" name="token"><button class="btn"><span>Aage barhein</span></button></form></div><script>{const t=location.hash.slice(1),f=document.getElementById('jf');history.replaceState(null,'','/join');if(/^[a-f0-9]{48}$/.test(t)){f.token.value=t;f.submit()}else{f.querySelector('button').remove();document.getElementById('jn').textContent='Yeh link adhoora hai. WhatsApp ya email wala poora link kholein.'}}</script>`
    : intezar ? `<div class="panel" id="step"><div class="box"><h2>Aap ka account ban gaya</h2><p class="note"><b>${esc(intezar.name)}</b><br>${esc(intezar.role)}, ${esc(intezar.place)}</p><p class="note">Ab aap ke Nazim ya Admin ne aik dafa "Manzoor" dabana hai. Un ko bata dein. Manzoori milte hi yeh safha khud khul jaye ga, dobara login nahin karna.</p><p class="note" role="status"><i class="dot"></i> Manzoori ka intezar...</p></div><form class="saf" method="post" action="/khud/band"><button class="link">Kuch ghalat likha? Dobara banayein</button></form></div><script>setInterval(()=>{if(!document.hidden)location.reload()},15000)</script>`
    : choose ? `<div class="panel" id="step"><form method="post" action="/madrasa"><p class="note">Kahan ka kaam kholna hai?</p>${choose.map(r => `<button class="pick" name="m" value="${esc(r.id)}"><b>${esc(r.place)}</b><small>${esc(r.role)}</small></button>`).join('')}</form><a class="link" href="/logout">Logout</a></div>`
    : accept ? `<div class="panel" id="step">${bad}<form method="post" action="/join"><input type="hidden" name="token" value="${esc(join)}"><p class="note"><b>${esc(accept.place)}</b> ne aap ko <b>${esc(accept.role)}</b> ke taur par shamil hone ki dawat di hai.<br>Is email ka account pehle se hai: apna wahi password likhein.</p><input name="name" value="${esc(login)}" aria-label="Aap ka login" autocomplete="username" readonly><input name="password" type="password" placeholder="Maujooda password" aria-label="Maujooda password" autocomplete="current-password" required autofocus><button class="btn"><span>Qubool karein</span></button></form></div>`
    : fresh ? `<div class="panel" id="step">${bad}<form method="post" action="${join ? '/join' : '/naya-password'}">${join ? `<input type="hidden" name="token" value="${esc(join)}">` : ''}<p class="note"><b>${esc(fresh)}</b>, apna naya password banayein. Yeh sirf aap ko maloom hoga.<br>Kam az kam 8 harf (bare ohdon ke liye 10), harf aur number dono.</p>${login ? `<input name="name" value="${esc(login)}" aria-label="Aap ka login" autocomplete="username" readonly>` : ''}<input name="password" type="password" placeholder="Naya password" aria-label="Naya password" autocomplete="new-password" minlength="8" required autofocus><input name="again" type="password" placeholder="Naya password dobara" aria-label="Naya password dobara" autocomplete="new-password" minlength="8" required><button class="btn"><span>Mehfooz karein</span></button></form>${join ? '' : '<a class="link" href="/logout">Logout</a>'}</div>` : '';
  const stars = Array.from({ length: 18 }, (_, i) => `<i style="left:${(i * 53) % 100}%;top:${(i * 37) % 55}%;animation-delay:${(i % 7) * .4}s"></i>`).join('');
  return `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><meta name="theme-color" content="#04382a"><title>Darul Uloom Memon</title><link rel="icon" href="${ICON}">
<style>
*{box-sizing:border-box;margin:0}[hidden]{display:none!important}
body{min-height:100vh;min-height:100dvh;display:flex;justify-content:center;background:#01150f;font:16px system-ui,sans-serif;color:#fff}
main{position:relative;overflow:hidden;width:100%;max-width:440px;display:flex;flex-direction:column;align-items:center;text-align:center;padding:26px 26px 110px;
 background:${PATTERN},radial-gradient(circle at 50% 24%,#0f6b4c,#04382a 46%,#022319)}
main::before{content:"";position:absolute;inset:12px 14px auto;height:330px;border:2px solid #d9b45b88;border-bottom:0;border-radius:50% 50% 0 0/62% 62% 0 0;pointer-events:none}
main::after{content:"";position:absolute;left:0;right:0;bottom:0;height:92px;background:${SKY} bottom/cover no-repeat;pointer-events:none}
main>*{position:relative;z-index:1;animation:in .8s both}
.stars{position:absolute;inset:0;z-index:0;animation:none;pointer-events:none}.stars i{position:absolute;width:3px;height:3px;border-radius:50%;background:#ffe6a3;animation:tw 2.8s ease-in-out infinite}
.logo{display:block;height:auto;width:min(80vw,310px);margin:20px auto 4px;filter:drop-shadow(0 8px 20px #0007)}
h1{font:800 clamp(32px,10vw,42px)/1.05 Georgia,serif;margin-top:8px;text-shadow:0 4px 14px #0008;animation-delay:.2s}
.tag{margin-top:10px;font-size:14px;font-style:italic;background:linear-gradient(110deg,#d9b45b 40%,#fff8dc 50%,#d9b45b 60%) 0 0/220% 100%;-webkit-background-clip:text;background-clip:text;color:transparent;animation:in .8s .3s both,shine 3.5s linear infinite}
.book{width:190px;margin:12px 0 18px;animation-delay:.4s}
.panel{width:100%;display:grid;gap:12px;animation-delay:.5s}
.btn{position:relative;overflow:hidden;width:100%;padding:2px;border:0;border-radius:14px;background:#d9b45b55;cursor:pointer;font:700 17px system-ui}
.btn span{position:relative;display:block;padding:13px;border-radius:12px;background:linear-gradient(180deg,#149a63,#0a6b45);color:#fff}

.btn::before,.btn::after{content:"";position:absolute;width:300%;height:50%;opacity:.9;border-radius:50%;background:radial-gradient(circle,#fff3c4,transparent 10%)}
.btn::before{bottom:-11px;right:-250%;animation:sb 5s linear infinite alternate}.btn::after{top:-10px;left:-250%;animation:st 5s linear infinite alternate}
form{display:grid;gap:11px;padding:18px;border-radius:20px;background:#ffffff14;border:1px solid #ffffff2e;backdrop-filter:blur(8px)}
input{width:100%;padding:13px 14px;border-radius:12px;border:2px solid transparent;font:inherit;background:#fff;color:#10261d}input:focus{outline:0;border-color:#d9b45b}
.err{background:#7a1f1fcc;border-radius:10px;padding:10px;font-size:14px}.note{font-size:14px;color:#fbe9b7;line-height:1.5}
.link{text-decoration:none;color:#d9b45b;font-size:14px;padding:4px}input[readonly]{background:#e7efe9}
.pick{width:100%;padding:13px 15px;border:1px solid #d9b45b66;border-radius:14px;background:#ffffff12;color:#fff;font:inherit;text-align:left;cursor:pointer}.pick b,.pick small{display:block}.pick small{margin-top:3px;font-size:13.5px;color:#fbe9b7}.pick:hover,.pick:focus-visible{background:#ffffff26;border-color:#ffe6a3;outline:0}
h2{font-size:21px;line-height:1.3}.box{display:grid;gap:12px;padding:22px 18px;border-radius:20px;background:#ffffff14;border:1px solid #ffffff2e}.saf{padding:0;background:none;border:0;backdrop-filter:none}
.dot{display:inline-block;width:9px;height:9px;border-radius:50%;background:#ffd76a;animation:tw 1.6s infinite}
.tabs{display:grid;grid-template-columns:1fr 1fr;gap:4px;padding:4px;border-radius:14px;background:#0003;border:1px solid #ffffff2e}.tabs button{min-height:44px;border:0;border-radius:11px;background:none;color:#fbe9b7;font:600 15px system-ui;cursor:pointer}.tabs [aria-selected=true]{background:#fff;color:#06392b}.tabs button:focus-visible{outline:2px solid #ffe6a3;outline-offset:2px}
.khud label{display:grid;gap:5px;text-align:left;font-size:14px;color:#fbe9b7}.khud small{font-size:13px;color:#fbe9b7;line-height:1.45}select{width:100%;padding:13px 14px;border-radius:12px;border:2px solid transparent;font:inherit;background:#fff;color:#10261d}select:focus{outline:0;border-color:#d9b45b}
.two .logo{width:min(56vw,210px);margin:8px auto 0}.two .book{display:none}.two .tag{margin:6px 0 16px}button.link{background:none;border:0;font-family:inherit;cursor:pointer;min-height:40px}.help{font-size:14px}.help summary{cursor:pointer;color:#d9b45b;list-style:none;padding:4px}.help summary::-webkit-details-marker{display:none}.help summary:focus-visible,.btn:focus-visible,.link:focus-visible{outline:2px solid #ffe6a3;outline-offset:3px;border-radius:8px}
@keyframes in{from{opacity:0;transform:translateY(16px);filter:blur(8px)}}@keyframes shine{to{background-position:-220% 0}}@keyframes tw{0%,100%{opacity:.15}50%{opacity:1}}
@keyframes sb{to{transform:translate(-100%,0);opacity:.1}}@keyframes st{to{transform:translate(100%,0);opacity:.1}}
@media (max-height:760px){.logo{width:250px}.book{width:140px;margin:8px 0 12px}h1{font-size:30px}}
@media (prefers-reduced-motion:reduce){*,*::before,*::after{animation:none!important}}
</style>
<body><main${intezar || (khud && !step) ? ' class="two"' : ''}><div class="stars">${stars}</div>
<h1><img class="logo" width="640" height="570" src="${LOGO}" alt="Darul Uloom Memon Masjid"></h1>
<p class="tag">New Memon Masjid, Karachi</p>${BOOK}
${step || `${khud ? `<div class="panel"><div class="tabs" role="tablist"><button type="button" role="tab" id="t1" aria-controls="khud" aria-selected="${!!khud.pehle}">Create account</button><button type="button" role="tab" id="t2" aria-controls="login" aria-selected="${!khud.pehle}">Login</button></div></div>
<div class="panel khud" id="khud" style="margin-top:12px"${khud.pehle ? '' : ' hidden'}>${khud.pehle ? bad : ''}<form method="post" action="/khud">
<label>Poora naam<input name="name" autocomplete="name" minlength="3" maxlength="60" required value="${esc(khud.old?.name)}"></label>
<label>Mobile number ya email<input name="login" autocomplete="username" autocapitalize="none" maxlength="120" required value="${esc(khud.old?.login)}"></label>
${khud.list.length > 40 ? '<label>Madrase ka naam ya ilaqa<input id="mq" type="search" autocomplete="off" placeholder="Likh kar talash karein"></label>' : ''}<label>Madrasa<select name="mid" required>${khud.list.length === 1 ? '' : '<option value="">Chunein</option>'}${khud.list.slice(0, 40).map(m => `<option value="${m.id}"${String(m.id) === khud.old?.mid ? ' selected' : ''}>${esc([m.name, m.area].filter(Boolean).join(', '))}</option>`).join('')}</select></label>
<label>Aap kaun hain?<select name="role" required>${khud.roles.map(([r, n]) => `<option value="${r}"${r === khud.old?.role ? ' selected' : ''}>${esc(n)}</option>`).join('')}</select></label>
<label>Password<input name="password" type="password" autocomplete="new-password" minlength="8" maxlength="200" required><small>Kam az kam 8, harf aur number dono</small></label>
<button class="btn"><span>Create account</span></button></form></div>
<script>addEventListener('DOMContentLoaded',()=>{const $=i=>document.getElementById(i),on=k=>{$('khud').hidden=!k;$('login').hidden=k;$('t1').setAttribute('aria-selected',k);$('t2').setAttribute('aria-selected',!k)};$('t1').onclick=()=>on(true);$('t2').onclick=()=>on(false);
const q=$('mq');let t;if(q)q.oninput=()=>{clearTimeout(t);t=setTimeout(async()=>{const r=await fetch('/madaris-naam?q='+encodeURIComponent(q.value)).then(r=>r.json()).catch(()=>[]),s=document.querySelector('[name=mid]');s.replaceChildren(...r.map(m=>new Option([m.name,m.area].filter(Boolean).join(', '),m.id)));if(!r.length)s.add(new Option('Nahin mila',''))},300)}})</script>` : ''}<div class="panel" id="login"${khud ? ` style="margin-top:12px"${khud.pehle ? ' hidden' : ''}` : ''}>${khud?.pehle ? '' : bad}
<form method="post" action="/login">${setup ? '<p class="note">Pehli dafa: admin ka password banayein</p>' : ''}
<input name="name" placeholder="Email ya username" aria-label="Email ya username" autocomplete="username" autocapitalize="none" required value="${setup ? 'admin' : ''}">
<input name="password" type="password" placeholder="${setup ? 'Naya password (kam az kam 10)' : 'Password'}" aria-label="Password" autocomplete="${setup ? 'new-password' : 'current-password'}" required>
<button class="btn"><span>${setup ? 'Admin banayein' : 'Login'}</span></button></form>
<details class="help"><summary>Password bhool gaye?</summary><p class="note">Apne madrase ke Nazim ya Admin se naya link mangwayein. Us link se aap khud naya password banayenge.</p></details></div>`}
</main></body></html>`;
};
