// Gtech AI ki guftagu: sawal -> jawab ya tajweez, phir user ki "ہاں" par save. server.js aur demo dono yahi chalate hain.
const { view, apply } = require('./access');
const { norm, bol, match } = require('./zaban');
const madadgar = require('./madadgar');
const agent = require('./agent');
const EN = require('./angrezi');

const word = s => norm(s).replace(/[.!?۔؟،,]+/g, ' ').replace(/\s+/g, ' ').trim();
const set = s => new Set(s.split('|').map(word));
const AAM = /^(madrasa|madrasah|madarsa|madrase|madarse|jamia|jamiya|dar|darul|uloom|ul|e|al|do|aik|ek|ka|ki|ke|مدرسہ|مدرسے|جامعہ|دار|العلوم|دارالعلوم|دو|ایک|.{1,2})$/i;
const YES = set('haan|han|haa|ha|ji|ok|okay|haan ji|han ji|ji haan|ji han|yes|theek|theek hai|thik hai|kar do|han kar do|haan kar do|save|save kar do|save karo|ہاں|ہاں جی|جی ہاں|جی|ٹھیک ہے|ٹھیک|کر دو|کردو|ہاں کر دو|ہاں کردو|جی کر دو|جی ہاں کر دو|محفوظ کرو|محفوظ کر دو|محفوظ کردو|ہاں محفوظ کر دو|ہاں محفوظ کردو|بالکل|لکھ دو|ہاں لکھ دو|سیو کرو|سیو کر دو|اوکے|یس');
const NO = set('nahin|nahi|nai|nhi|no|cancel|rehne do|mat karo|ji nahin|نہیں|نہی|نہ|رہنے دو|رہنے دیں|مت کرو|جی نہیں|نہیں کرو|نہیں رہنے دو|کینسل|نو');

// store: { load(), save(store, me, log, token, result), ops: { put(me, op), get(me, token), del(token) } }
module.exports = ({ load, save, ops, env = {}, audit = () => {} }) => {
  let off = 0, state = { ok: null, at: 0 }; // state: aakhri dafa AI ne jawab diya ya nahin
  function confirm(me, token, yes) {
    const row = ops.get(me, String(token));
    if (!row) return { text: 'یہ تصدیق اب موجود نہیں۔ حکم دوبارہ دیجیے۔' };
    if (row.result) return row.result; // dobara "ہاں": dobara nahin likhta
    if (!yes) { ops.del(row.token); return { text: 'ٹھیک ہے، کچھ محفوظ نہیں کیا۔' }; }
    if (row.exp < Date.now()) return { text: 'وقت گزر گیا۔ حکم دوبارہ دیجیے۔' };
    if (row.op.mid !== me.mid) return { text: 'یہ تجویز دوسرے مدرسے کی تھی۔ حکم دوبارہ دیجیے۔' };
    const { changes, warns } = row.op, store = load(me), b = agent.build(store, me, changes);
    if (b.error || b.warns.some(w => !warns.includes(w))) return { text: (b.error || b.warns.join(' ')) + ' کچھ محفوظ نہیں ہوا۔' };
    const r = apply(store, me, b.ch), rec = b.saved.find(x => x.table === 'accounts' && x.rec.rec)?.rec;
    const result = { text: r.changed ? 'محفوظ ہو گیا ✔' + (rec ? ' رسید: ' + rec.rec : '') : 'محفوظ نہیں ہوا۔', saved: r.changed, receipt: rec?.id };
    save(r.changed ? store : null, me, r.log, row.token, result);
    return result;
  }
  // Admin aur Mohtamim: madrase ka naam liya ho to woh, warna jo khula hai, warna sab ka majmua
  function wide(me, ses, said, dunya) {
    const all = dunya.madaris?.('') || { rows: [], sab: {} }, l = all.rows, w = said.split(/\s+/), hit = new Map(), aam = x => AAM.test(norm(x)); // aam: aisa lafz jo har madrase ke naam mein hota hai
    for (let n = Math.min(6, w.length); n && !hit.size; n--) for (let i = 0; i + n <= w.length; i++) for (const r of match(l.map(m => ({ id: m.id, name: m.name })), w.slice(i, i + n).join(' ')).hit) if (n > 1 || !aam(w[i])) hit.set(r.id, w.slice(i, i + n));
    const id = hit.size === 1 ? [...hit.keys()][0] : dunya.kahan || (l.length === 1 ? l[0].id : 0), who = id && dunya.at(id), cut = hit.size === 1 ? hit.get(id) : [];
    if (who) { const rest = cut.length ? said.replace(cut.join(' '), ' ').replace(/\s+/g, ' ').trim() : said, out = offline(who, ses, rest || 'رپورٹ'); return { ...out, text: who.mname + ': ' + out.text }; }
    const s = all.sab, rs = n => Number(n || 0).toLocaleString('en-US');
    if (EN.angrezi(said)) return { type: 'answer', en: true, text: `${rs(all.count)} madaris: ${rs(s.students)} students, ${rs(s.nazim)} Nazim, ${rs(s.naib)} Naib Nazim and ${rs(s.qari)} Qari. This month: income Rs ${rs(s.income)}, expenses Rs ${rs(s.expense)}, balance Rs ${rs(s.income - s.expense)}. To ask about one madrasa, write its name too.`, rows: l.slice(0, 15).map(m => [m.name, rs(m.students), rs(m.income - m.expense)]) };
    return { type: 'answer', text: `تمام ${all.count || 0} مدارس میں ${rs(s.students)} بچے، ${rs(s.nazim)} ناظم، ${rs(s.naib)} نائب ناظم اور ${rs(s.qari)} قاری ہیں۔ اس ماہ آمدن ${rs(s.income)} روپے، خرچ ${rs(s.expense)} روپے، بیلنس ${rs(s.income - s.expense)} روپے۔ کسی ایک مدرسے کی بات ہو تو اس کا نام بھی لیں۔`, rows: l.slice(0, 15).map(m => [m.name, rs(m.students), rs(m.income - m.expense)]) };
  }
  function offline(me, ses, said) {
    let en = null; if (!ses.draft && EN.angrezi(said)) { const db = view(load(me), me).db, r = EN.jawab(said, db, me); if (!r.roman) return { ...r, en: true }; said = r.roman; en = db; } else if (!ses.draft) { const r = EN.sabaq(said, view(load(me), me).db, me); if (r) return r; }
    const out = madadgar.parse(said, view(load(me), me).db, me, ses);
    if (en && out.type === 'confirm') { const l = EN.likha(out.changes, en); if (l.every(Boolean)) out.text = l.join('\n') + '\nShall I save it?'; }
    if (out.type !== 'confirm') return out;
    const b = agent.build(load(me), me, out.changes);
    if (b.error) return { type: 'answer', text: b.error };
    return { type: 'confirm', text: out.text, warn: b.warns.join(' '), token: (ses.pending = ops.put(me, { changes: out.changes, warns: b.warns, mid: me.mid })) };
  }
  const HAD = 3000; // aik baat mein itne harf
  async function ask(me, ses, text, dunya = {}) {
    const said = String(text || '').trim().slice(0, HAD), short = word(said), simple = () => agent.many(me) ? wide(me, ses, said, dunya) : offline(me, ses, said);
    // "ہاں / نہیں" AI ke paas nahin jata: sirf user ki apni haan se save hota hai
    if (ses.pending) {
      const token = ses.pending; ses.pending = '';
      if (YES.has(short) || NO.has(short)) { const r = confirm(me, token, YES.has(short)); ses.note = 'پچھلی تجویز: ' + r.text; return { type: 'done', ...r }; }
      ops.del(token); ses.note = 'پچھلی تجویز محفوظ نہیں ہوئی۔ صارف نے نئی بات کہی ہے۔';
    }
    if (!env.ANTHROPIC_API_KEY) return simple(); if (off > Date.now() || ses.aiOff > Date.now()) return { ...simple(), sada: ses.aiOff > Date.now() ? 'had' : 'band' };
    if (ses.busy) return { type: 'answer', text: 'ایک لمحہ، پچھلی بات پر کام ہو رہا ہے۔' };
    ses.busy = true;
    try {
      const out = await agent.chat(ses, load, me, said, env, dunya), reply = { type: 'answer', text: out.text || 'ٹھیک ہے۔', actions: out.actions };
      if (out.changes.length) Object.assign(reply, { type: 'confirm', lines: out.lines, warn: out.warns.join(' '), token: (ses.pending = ops.put(me, { changes: out.changes, warns: out.warns, mid: me.mid })) });
      state = { ok: true, at: Date.now() }; audit(me, said); return reply;
    } catch (e) { // apna dimagh (muft) kaam sambhal leta hai. Key, credit ya model ka masla: 5 minute baad dobara. Sirf jhatka ho to agli baat phir AI ke paas.
      console.error('AI ka masla:', e.message); state = { ok: false, at: Date.now(), why: e.message.slice(0, 200) }; if ([401, 402, 403, 404].includes(e.status) || (e.status === 400 && /credit|billing|model/i.test(e.message))) off = Date.now() + 5 * 60e3; else if (e.status === 400) ses.msgs = []; ses.draft = null;
      return { ...simple(), sada: 'band' };
    } finally { ses.busy = false; }
  }
  const spoken = r => r.en || !/[\u0600-\u06ff]/.test(r.text) ? { ...r, say: r.text } : ({ ...r, say: bol([r.text, r.warn].filter(Boolean).join('۔ ')) }); // "say" = bolne wala matn
  const jaanch = () => agent.jaanch(env).then(() => { state = { ok: true, at: Date.now() }; console.log('Gtech AI theek hai'); }, e => { state = { ok: false, at: Date.now(), why: e.message.slice(0, 200) }; console.error('Gtech AI ka masla:', e.message); });
  return { ask: async (...a) => spoken(await ask(...a)), confirm: (...a) => spoken(confirm(...a)), jaanch, state: () => state };
};
