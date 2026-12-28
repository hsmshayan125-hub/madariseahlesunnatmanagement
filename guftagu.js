// Gtech AI ki guftagu: sawal -> jawab ya tajweez, phir user ki "ہاں" par save. server.js aur demo dono yahi chalate hain.
const { view, apply } = require('./access');
const { norm, bol } = require('./zaban');
const madadgar = require('./madadgar');
const agent = require('./agent');

const word = s => norm(s).replace(/[.!?۔؟،,]+/g, ' ').replace(/\s+/g, ' ').trim();
const set = s => new Set(s.split('|').map(word));
const YES = set('haan|han|haa|ha|ji|ok|okay|haan ji|han ji|ji haan|ji han|yes|theek|theek hai|thik hai|kar do|han kar do|haan kar do|save|save kar do|save karo|ہاں|ہاں جی|جی ہاں|جی|ٹھیک ہے|ٹھیک|کر دو|کردو|ہاں کر دو|ہاں کردو|جی کر دو|جی ہاں کر دو|محفوظ کرو|محفوظ کر دو|محفوظ کردو|ہاں محفوظ کر دو|ہاں محفوظ کردو|بالکل|لکھ دو|ہاں لکھ دو|سیو کرو|سیو کر دو|اوکے|یس');
const NO = set('nahin|nahi|nai|nhi|no|cancel|rehne do|mat karo|ji nahin|نہیں|نہی|نہ|رہنے دو|رہنے دیں|مت کرو|جی نہیں|نہیں کرو|نہیں رہنے دو|کینسل|نو');

// store: { load(), save(store, me, log, token, result), ops: { put(me, op), get(me, token), del(token) } }
module.exports = ({ load, save, ops, env = {}, audit = () => {} }) => {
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
  function offline(me, ses, said) {
    const out = madadgar.parse(said, view(load(me), me).db, me, ses);
    if (out.type !== 'confirm') return out;
    const b = agent.build(load(me), me, out.changes);
    if (b.error) return { type: 'answer', text: b.error };
    return { type: 'confirm', text: out.text, warn: b.warns.join(' '), token: (ses.pending = ops.put(me, { changes: out.changes, warns: b.warns, mid: me.mid })) };
  }
  async function ask(me, ses, text) {
    const said = String(text || '').trim().slice(0, 600), short = word(said);
    // "ہاں / نہیں" AI ke paas nahin jata: sirf user ki apni haan se save hota hai
    if (ses.pending) {
      const token = ses.pending; ses.pending = '';
      if (YES.has(short) || NO.has(short)) { const r = confirm(me, token, YES.has(short)); ses.note = 'پچھلی تجویز: ' + r.text; return { type: 'done', ...r }; }
      ops.del(token); ses.note = 'پچھلی تجویز محفوظ نہیں ہوئی۔ صارف نے نئی بات کہی ہے۔';
    }
    if (!env.ANTHROPIC_API_KEY || ses.aiOff > Date.now()) return offline(me, ses, said);
    if (ses.busy) return { type: 'answer', text: 'ایک لمحہ، پچھلی بات پر کام ہو رہا ہے۔' };
    ses.busy = true;
    try {
      const out = await agent.chat(ses, load(me), me, said, env), reply = { type: 'answer', text: out.text || 'ٹھیک ہے۔', actions: out.actions };
      if (out.changes.length) Object.assign(reply, { type: 'confirm', lines: out.lines, warn: out.warns.join(' '), token: (ses.pending = ops.put(me, { changes: out.changes, warns: out.warns, mid: me.mid })) });
      audit(me, said); return reply;
    } catch (e) { // key, credit ya internet ka masla: apna dimagh kaam sambhal leta hai
      console.error(e.message); ses.aiOff = Date.now() + 5 * 60e3; ses.draft = null;
      return offline(me, ses, said);
    } finally { ses.busy = false; }
  }
  const spoken = r => ({ ...r, say: bol([r.text, r.warn].filter(Boolean).join('۔ ')) }); // "say" = bolne wala matn
  return { ask: async (...a) => spoken(await ask(...a)), confirm: (...a) => spoken(confirm(...a)) };
};
