// Login page ka design (Madarsa theme). Server par render hota hai.
const png = f => 'data:image/png;base64,' + require('fs').readFileSync(require('path').join(__dirname, 'public', f)).toString('base64');
const LOGO = png('logo.png'), ICON = png('icon.png');
const svg = s => `url("data:image/svg+xml,${encodeURIComponent(s)}")`;
const PATTERN = svg("<svg xmlns='http://www.w3.org/2000/svg' width='64' height='64' fill='none' stroke='#d9b45b' stroke-opacity='.13'><path d='M32 8l7 17 17 7-17 7-7 17-7-17-17-7 17-7z'/><path d='M15 15h34v34H15z'/><path d='M32 0v8M32 56v8M0 32h8M56 32h8'/></svg>");
const MOSQUE = `<svg class="mosque" viewBox="0 0 320 170" aria-hidden="true"><defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffe6a3"/><stop offset=".55" stop-color="#d9a93f"/><stop offset="1" stop-color="#9c6f1d"/></linearGradient></defs>
<g fill="url(#g)"><path d="M160 30c3 10 8 14 18 21 14 9 24 21 24 37 0 8-3 14-6 18h-72c-3-4-6-10-6-18 0-16 10-28 24-37 10-7 15-11 18-21z"/><path d="M84 76c2 7 16 12 19 26 1 6 0 10-2 14H67c-2-4-3-8-2-14 3-14 17-19 19-26zM236 76c2 7 16 12 19 26 1 6 0 10-2 14h-34c-2-4-3-8-2-14 3-14 17-19 19-26z"/>
<path d="M34 58l8-22 8 22v100H34zM270 58l8-22 8 22v100h-16zM31 80h22v6H31zM267 80h22v6h-22z"/><path d="M60 114h200v44H60zM108 104h104v12H108z"/><rect x="159" y="14" width="2" height="18"/><circle cx="160" cy="13" r="3"/></g>
<g fill="#06392b"><path d="M145 158v-22c0-12 8-18 15-23 7 5 15 11 15 23v22zM82 158v-16c0-7 4-10 8-13 4 3 8 6 8 13v16zM110 158v-16c0-7 4-10 8-13 4 3 8 6 8 13v16zM194 158v-16c0-7 4-10 8-13 4 3 8 6 8 13v16zM222 158v-16c0-7 4-10 8-13 4 3 8 6 8 13v16z"/></g></svg>`;
const BOOK = `<svg class="book" viewBox="0 0 220 70" aria-hidden="true"><path d="M110 18C86 2 46 2 14 12v42c32-9 70-8 96 6 26-14 64-15 96-6V12C174 2 134 2 110 18z" fill="#fdf6e3" stroke="#d9a93f" stroke-width="3"/><path d="M110 18v42" stroke="#d9a93f" stroke-width="2"/>
<g stroke="#9a8a62" stroke-width="1.4" fill="none"><path d="M30 20c22-5 45-4 64 4M30 30c22-5 45-4 64 4M30 40c22-5 45-4 64 4M126 24c19-8 42-9 64-4M126 34c19-8 42-9 64-4M126 44c19-8 42-9 64-4"/></g><path d="M50 62l60-4 60 4-20 6h-80z" fill="#8a5a22"/></svg>`;
const SKY = svg("<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 400 80' fill='#f7f1dd' fill-opacity='.16'><path d='M0 80V62h20V30l5-12 5 12v32h22V50c0-14 14-16 18-28 4 12 18 14 18 28v12h30V44h12c0-12 16-14 22-26 2-4 4-8 6-12 2 4 4 8 6 12 6 12 22 14 22 26h12v18h30V50c0-14 14-16 18-28 4 12 18 14 18 28v12h22V30l5-12 5 12v32h220v18z'/></svg>");

module.exports = function loginPage({ setup = false, error = '' } = {}) {
  const open = setup || error;
  const stars = Array.from({ length: 18 }, (_, i) => `<i style="left:${(i * 53) % 100}%;top:${(i * 37) % 55}%;animation-delay:${(i % 7) * .4}s"></i>`).join('');
  return `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><meta name="theme-color" content="#04382a"><title>Darul Uloom Memon</title><link rel="icon" href="${ICON}">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Playfair+Display:wght@700;800&display=swap">
<style>
*{box-sizing:border-box;margin:0}[hidden]{display:none!important}
body{min-height:100vh;min-height:100dvh;display:flex;justify-content:center;background:#01150f;font:16px system-ui,sans-serif;color:#fff}
main{position:relative;overflow:hidden;width:100%;max-width:440px;display:flex;flex-direction:column;align-items:center;text-align:center;padding:26px 26px 110px;
 background:${PATTERN},radial-gradient(circle at 50% 24%,#0f6b4c,#04382a 46%,#022319)}
main::before{content:"";position:absolute;inset:12px 14px auto;height:330px;border:2px solid #d9b45b88;border-bottom:0;border-radius:50% 50% 0 0/62% 62% 0 0;pointer-events:none}
main::after{content:"";position:absolute;left:0;right:0;bottom:0;height:92px;background:${SKY} bottom/cover no-repeat;pointer-events:none}
main>*{position:relative;z-index:1;animation:in .8s both}
.stars{position:absolute;inset:0;z-index:0;animation:none;pointer-events:none}.stars i{position:absolute;width:3px;height:3px;border-radius:50%;background:#ffe6a3;animation:tw 2.8s ease-in-out infinite}
.logo{width:min(100%,290px);margin:14px 0 10px;border-radius:12px;filter:drop-shadow(0 8px 20px #0007)}
.mosque{width:min(100%,300px);margin-top:2px;filter:drop-shadow(0 8px 22px #0009);animation-delay:.1s}
h1{font:800 clamp(32px,10vw,42px)/1.05 "Playfair Display",Georgia,serif;margin-top:8px;text-shadow:0 4px 14px #0008;animation-delay:.2s}
.tag{margin-top:10px;font-size:14px;font-style:italic;background:linear-gradient(110deg,#d9b45b 40%,#fff8dc 50%,#d9b45b 60%) 0 0/220% 100%;-webkit-background-clip:text;background-clip:text;color:transparent;animation:in .8s .3s both,shine 3.5s linear infinite}
.book{width:190px;margin:12px 0 18px;animation-delay:.4s}
.panel{width:100%;display:grid;gap:12px;animation-delay:.5s}
.btn{position:relative;overflow:hidden;width:100%;padding:2px;border:0;border-radius:14px;background:#d9b45b55;cursor:pointer;font:700 17px system-ui}
.btn span{position:relative;display:block;padding:13px;border-radius:12px;background:linear-gradient(180deg,#149a63,#0a6b45);color:#fff}
.btn.alt span{background:#fff;color:#0a5c3c}
.btn::before,.btn::after{content:"";position:absolute;width:300%;height:50%;opacity:.9;border-radius:50%;background:radial-gradient(circle,#fff3c4,transparent 10%)}
.btn::before{bottom:-11px;right:-250%;animation:sb 5s linear infinite alternate}.btn::after{top:-10px;left:-250%;animation:st 5s linear infinite alternate}
form{display:grid;gap:11px;padding:18px;border-radius:20px;background:#ffffff14;border:1px solid #ffffff2e;backdrop-filter:blur(8px)}
input{width:100%;padding:13px 14px;border-radius:12px;border:2px solid transparent;font:inherit;background:#fff;color:#10261d}input:focus{outline:0;border-color:#d9b45b}
.err{background:#7a1f1fcc;border-radius:10px;padding:10px;font-size:14px}.note{font-size:14px;color:#fbe9b7;line-height:1.5}
.link{background:none;border:0;color:#d9b45b;font:inherit;font-size:14px;cursor:pointer;padding:4px}
@keyframes in{from{opacity:0;transform:translateY(16px);filter:blur(8px)}}@keyframes shine{to{background-position:-220% 0}}@keyframes tw{0%,100%{opacity:.15}50%{opacity:1}}
@keyframes sb{to{transform:translate(-100%,0);opacity:.1}}@keyframes st{to{transform:translate(100%,0);opacity:.1}}
@media (max-height:760px){.mosque{width:220px}.book{width:140px;margin:8px 0 12px}h1{font-size:30px}}
@media (prefers-reduced-motion:reduce){*,*::before,*::after{animation:none!important}}
</style>
<body><main><div class="stars">${stars}</div>
<img class="logo" src="${LOGO}" alt="Darul Uloom Memon">
${MOSQUE}<h1>Darul Uloom<br>Memon</h1><p class="tag">New Memon Masjid, Karachi</p>${BOOK}
<div class="panel" id="start"${open ? ' hidden' : ''}><button type="button" class="btn" data-go="login"><span>Login</span></button><button type="button" class="btn alt" data-go="reg"><span>Register</span></button></div>
<div class="panel" id="login"${open ? '' : ' hidden'}>${error ? `<p class="err" role="alert">${error}</p>` : ''}
<form method="post" action="/login">${setup ? '<p class="note">Pehli dafa: admin ka password banayein</p>' : ''}
<input name="name" placeholder="Username" autocomplete="username" autocapitalize="none" required value="${setup ? 'admin' : ''}">
<input name="password" type="password" placeholder="${setup ? 'Naya password (kam az kam 8)' : 'Password'}" autocomplete="${setup ? 'new-password' : 'current-password'}" required>
<button class="btn"><span>${setup ? 'Admin banayein' : 'Login'}</span></button></form><button type="button" class="link" data-go="start">← Wapas</button></div>
<div class="panel" id="reg" hidden><p class="note">Naya account Mohtamim sahab banate hain.<br>Un se apna username aur password le kar Login karein.</p><button type="button" class="btn" data-go="login"><span>Login</span></button><button type="button" class="link" data-go="start">← Wapas</button></div>
</main>
<script>document.addEventListener('click',e=>{const b=e.target.closest('[data-go]');if(!b)return;for(const id of ['start','login','reg'])document.getElementById(id).hidden=id!==b.dataset.go;if(b.dataset.go==='login')document.querySelector('[name=name]').focus()})</script></body></html>`;
};
