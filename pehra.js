// Pehra: password ke usool, password ka nishan (hash), aur mobile ka 6 hindson wala code (2-step)
const crypto = require('crypto');

// password ka nishan alag thread mein banta hai: bohat log aik saath login karein to bhi app nahin rukti
const hash = (p, s) => new Promise((ok, no) => crypto.scrypt(String(p), s, 32, (e, k) => e ? no(e) : ok(k.toString('hex'))));
const mark = async p => { const salt = crypto.randomBytes(16).toString('hex'); return { salt, hash: await hash(p, salt) }; };
const same = (a, b) => crypto.timingSafeEqual(crypto.createHash('sha256').update(String(a)).digest(), crypto.createHash('sha256').update(String(b)).digest());
const NOBODY = { salt: 'koi-nahin', hash: '-' }; // jo account hai hi nahin us par bhi utna hi waqt lagta hai: bahar wala jaan na sake ke email mojood hai ya nahin
const check = async (u, p) => { const h = await hash(p, (u || NOBODY).salt); return same(h, (u || NOBODY).hash) && !!u; };

const COMMON = /^(pass(word)?|admin|administrator|qwerty|asdf(gh)?|zxcvbn|abcd?|abc|test|user|welcome|login|pakistan|karachi|lahore|islam|allah|bismillah|muhammad|mohammad|madina|makkah|madarsa|madrasa|madrassa|masjid|memon|darululoom|qari|nazim|mohtamim|muhtamim|ustad|iloveyou|computer|internet|mobile)[\W_]*\d*[\W_]*$/i;
const line = p => { const d = [...p].map(c => c.charCodeAt(0)); return d.every((c, i) => !i || c === d[0]) || d.every((c, i) => !i || c === d[i - 1] + 1) || d.every((c, i) => !i || c === d[i - 1] - 1); };
// wajah wapas aati hai; khaali = password theek hai
function weak(p, { role = '', words = [] } = {}) {
  p = String(p || ''); const least = ['director', 'admin', 'principal'].includes(role) ? 10 : 8;
  if (p.length < least) return `Password kam az kam ${least} harf ka ho.`;
  if (p.length > 200) return 'Password bohat lamba hai.';
  if (!/\d/.test(p) || !/[^\d\s]/.test(p)) return 'Password mein harf aur number dono hon.';
  if (COMMON.test(p) || line(p) || /^(.{1,3})\1+$/.test(p)) return 'Yeh password bohat aam hai, aasani se andaza ho jata hai. Mushkil password rakhein.';
  const low = p.toLowerCase(); if (words.some(w => { w = String(w || '').toLowerCase().split('@')[0].replace(/\s/g, ''); return w.length > 3 && low.includes(w); })) return 'Password mein apna naam ya email na likhein.';
  return '';
}

// Google Authenticator jaisi app ka code (RFC 6238)
const B32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
const newKey = () => [...crypto.randomBytes(32)].map(b => B32[b & 31]).join('');
function code(key, step) {
  let bits = ''; for (const c of key) bits += B32.indexOf(c).toString(2).padStart(5, '0');
  const k = Buffer.from(bits.match(/.{8}/g).map(b => parseInt(b, 2))), m = Buffer.alloc(8); m.writeBigUInt64BE(BigInt(step));
  const h = crypto.createHmac('sha1', k).update(m).digest(), o = h[19] & 15; return String((h.readUInt32BE(o) & 0x7fffffff) % 1e6).padStart(6, '0');
}
const used = new Map(); // aik code aik hi dafa chalta hai
function rightCode(u, key, given) {
  const now = Math.floor(Date.now() / 30000), g = String(given || '').replace(/\D/g, ''); if (g.length !== 6) return false;
  for (const s of [now, now - 1, now + 1]) if (same(code(key, s), g) && s > (used.get(u.id) || 0)) { used.set(u.id, s); return true; }
  return false;
}
const EMAIL = /^[^\s@,;<>"']{1,64}@[^\s@,;<>"']+\.[^\s@,;<>"']{2,}$/;
// login: email, ya (jis ke paas email na ho) username
const goodLogin = s => s.includes('@') ? EMAIL.test(s) && s.length <= 120 : /^[^<>"'\s][^<>"']{1,58}[^<>"'\s]$/.test(s);
module.exports = { hash, mark, same, check, weak, newKey, code, rightCode, EMAIL, goodLogin };
