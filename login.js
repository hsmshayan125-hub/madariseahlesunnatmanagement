// Login page ka design (Salman Agencies jaisa look). Server par render hota hai.
// Rang app ke chune hue theme se aate hain (localStorage: madarsa_pal); pehli dafa Sapphire.
const png = f => 'data:image/png;base64,' + require('fs').readFileSync(require('path').join(__dirname, 'public', f)).toString('base64');
const LOGO = png('logo.png'), ICON = png('icon.png');

module.exports = function loginPage({ setup = false, error = '' } = {}) {
  const open = setup || error;
  return `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><meta name="theme-color" content="#060d24"><title>Darul Uloom Memon</title><link rel="icon" href="${ICON}">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Outfit:wght@400;500;600&display=swap">
<style>
:root{color-scheme:dark;--bg:#060d24;--l1:#1c3190;--l2:#16226a;--sa:#16235d;--sb:#0a132e;--card:#0a1430;--acc:#3d5ffd;--acc2:#4c6cff;--on:#fff;--at:#9dabff;--fg:#f4f7ff;--fg2:#c6cff2;--mut:#a0acdc;--bad:#ff9a9a;--line:rgba(244,247,255,.11);--line2:rgba(244,247,255,.21);--field:rgba(244,247,255,.05);--soft2:rgba(244,247,255,.14);--shine:rgba(255,255,255,.13);--sheen:rgba(255,255,255,.055);--glow:rgba(61,95,253,.62);--blob:rgba(61,95,253,.2);--lift:rgba(0,0,0,.55);--glass:66%}
</style>
<script>try{const p=JSON.parse(localStorage.getItem('madarsa_pal')||'null');if(p&&p.v){const r=document.documentElement;r.style.colorScheme=p.dk?'dark':'light';for(const k in p.v)if(/^[a-z0-9]+$/.test(k))r.style.setProperty('--'+k,p.v[k])}}catch(e){}</script>
<style>
*{box-sizing:border-box;margin:0}[hidden]{display:none!important}
html{background:var(--bg)}
body{min-height:100vh;min-height:100dvh;font:16px/1.5 Outfit,system-ui,sans-serif;color:var(--fg);-webkit-font-smoothing:antialiased;overflow-x:hidden}
body::before,body::after{content:"";position:fixed;z-index:-1;pointer-events:none}
body::before{inset:0;background:radial-gradient(1000px 700px at 84% -6%,var(--l1),transparent 72%),radial-gradient(900px 640px at 0 104%,var(--l2),transparent 70%),var(--bg)}
body::after{left:30vw;top:-24vh;width:62vw;height:70vh;border-radius:50%;background:radial-gradient(closest-side,var(--blob),transparent);animation:drift 20s ease-in-out infinite alternate}
main{min-height:100vh;min-height:100dvh;display:grid;grid-template-columns:1fr 1fr}
.side{position:relative;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;padding:40px;text-align:center;background:linear-gradient(160deg,var(--sa),var(--sb));border-right:1px solid var(--line);box-shadow:inset 0 1px 0 var(--shine)}
.side::before{content:"";position:absolute;left:50%;top:46%;width:min(520px,96%);aspect-ratio:1;transform:translate(-50%,-50%);border-radius:50%;background:radial-gradient(closest-side,rgba(255,255,255,.42),var(--glow) 46%,transparent);opacity:.8;pointer-events:none}
.side>*{position:relative}
.logo{display:block;width:min(400px,78vw);filter:drop-shadow(0 26px 46px var(--lift));animation:pop .9s cubic-bezier(.2,.8,.2,1) both}
.tag{font-size:17px;color:var(--fg2)}
.form{display:grid;place-items:center;padding:32px 24px}
.box{width:min(380px,100%)}
.panel{position:relative;display:grid;gap:14px;padding:26px 24px;border:1px solid var(--line);border-radius:20px;background:linear-gradient(150deg,var(--sheen),transparent 42%),color-mix(in srgb,var(--card) var(--glass),transparent);box-shadow:inset 0 1px 0 var(--shine),0 24px 60px -22px var(--lift);animation:in .6s .1s cubic-bezier(.2,.8,.2,1) both}
h2{font-size:28px;font-weight:500;letter-spacing:-.022em;line-height:1.2}.panel>p{color:var(--fg2);font-size:15px}
.btn{position:relative;overflow:hidden;width:100%;min-height:48px;padding:0 16px;border:1px solid transparent;border-radius:12px;background:linear-gradient(180deg,var(--acc2),var(--acc));color:var(--on);font:500 16.5px Outfit,system-ui,sans-serif;cursor:pointer;box-shadow:0 12px 28px -10px var(--glow),inset 0 1px 0 rgba(255,255,255,.34);transition:box-shadow .2s,transform .2s,background .2s}
.btn:hover{box-shadow:0 16px 36px -8px var(--glow),inset 0 1px 0 rgba(255,255,255,.45)}.btn:active{transform:scale(.98)}
.btn:not(.alt)::after{content:"";position:absolute;inset:0;background:linear-gradient(100deg,transparent 43%,rgba(255,255,255,.4) 50%,transparent 57%) 100% 0/250% 100% no-repeat;animation:sweep 6s 1.2s ease-in-out infinite both}
.btn.alt{background:var(--field);border-color:var(--line2);color:var(--fg);box-shadow:none}.btn.alt:hover{background:var(--soft2)}
form{display:grid;gap:14px}
label{display:grid;gap:6px;font-size:14px;font-weight:500;color:var(--fg2)}
input{width:100%;min-height:48px;padding:0 14px;border-radius:11px;border:1px solid var(--line2);font:400 16px Outfit,system-ui,sans-serif;background:var(--field);color:var(--fg);transition:border-color .15s,box-shadow .15s}
input:focus{outline:0;border-color:var(--at);box-shadow:0 0 0 3px color-mix(in srgb,var(--at) 20%,transparent)}
input:-webkit-autofill{-webkit-text-fill-color:var(--fg);box-shadow:0 0 0 60px var(--card) inset;caret-color:var(--fg)}
.err{padding:10px 13px;border-radius:10px;font-size:14.5px;color:var(--bad)!important;background:color-mix(in srgb,var(--bad) 15%,transparent)}.note{color:var(--fg2);line-height:1.6}
.link{min-height:40px;background:none;border:0;color:var(--at);font:500 15px Outfit,system-ui,sans-serif;cursor:pointer}
:focus-visible{outline:2px solid var(--at);outline-offset:2px}
@keyframes drift{to{transform:translate(18vw,24vh) scale(1.15)}}@keyframes sweep{0%{background-position:100% 0}16%,100%{background-position:0 0}}
@keyframes pop{from{opacity:0;transform:scale(.9)}}@keyframes in{from{opacity:0;transform:translateY(14px)}}
@media(max-width:820px){main{grid-template-columns:1fr;grid-template-rows:auto 1fr}.side{padding:44px 24px 10px;gap:4px;border:0;background:none;box-shadow:none}.logo{width:min(290px,74vw)}.tag{font-size:15.5px}.form{place-items:start center;padding:18px 20px 40px}}
@media(max-width:820px) and (max-height:700px){.side{padding-top:26px}.logo{width:210px}}
@media(prefers-reduced-motion:reduce){*,*::before,*::after{animation:none!important;transition:none!important}}
</style>
<body><main><div class="side"><h1><img class="logo" src="${LOGO}" alt="Darul Uloom Memon Masjid"></h1><p class="tag">New Memon Masjid, Karachi</p></div>
<div class="form"><div class="box">
<div class="panel" id="start"${open ? ' hidden' : ''}><h2>Assalam o Alaikum</h2><p>Aage barhne ke liye login karein.</p><button type="button" class="btn" data-go="login">Login</button><button type="button" class="btn alt" data-go="reg">Register</button></div>
<div class="panel" id="login"${open ? '' : ' hidden'}><h2>${setup ? 'Admin banayein' : 'Login'}</h2>${error ? `<p class="err" role="alert">${error}</p>` : ''}
<form method="post" action="/login">${setup ? '<p class="note">Pehli dafa: admin ka password banayein</p>' : ''}
<label>Username<input name="name" autocomplete="username" autocapitalize="none" required value="${setup ? 'admin' : ''}"></label>
<label>${setup ? 'Naya password (kam az kam 8)' : 'Password'}<input name="password" type="password" autocomplete="${setup ? 'new-password' : 'current-password'}" required></label>
<button class="btn">${setup ? 'Admin banayein' : 'Login'}</button></form><button type="button" class="link" data-go="start">← Wapas</button></div>
<div class="panel" id="reg" hidden><h2>Register</h2><p class="note">Naya account Mohtamim sahab banate hain. Un se apna username aur password le kar Login karein.</p><button type="button" class="btn" data-go="login">Login</button><button type="button" class="link" data-go="start">← Wapas</button></div>
</div></div></main>
<script>document.addEventListener('click',e=>{const b=e.target.closest('[data-go]');if(!b)return;for(const id of ['start','login','reg'])document.getElementById(id).hidden=id!==b.dataset.go;if(b.dataset.go==='login')document.querySelector('[name=name]').focus()})</script></body></html>`;
};
