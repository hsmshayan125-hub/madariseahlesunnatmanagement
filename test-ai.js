// tests/jumlay.txt ke jumlay asli AI par chalata hai (kuch save nahin hota). Istemaal: node test-ai.js 20
const fs = require('fs'), path = require('path');
try { process.loadEnvFile(path.join(__dirname, '.env')); } catch {}
const { chat } = require('./agent');
if (!process.env.ANTHROPIC_API_KEY) { console.log('.env mein ANTHROPIC_API_KEY daalein'); process.exit(1); }
const all = fs.readFileSync(path.join(__dirname, 'tests', 'jumlay.txt'), 'utf8').split(/\r?\n/).slice(38).map(l => /^\d+\.\s+(.+)/.exec(l)?.[1]).filter(Boolean);
const n = Math.min(Number(process.argv[2]) || 20, all.length);
const store = { db: { classes: ['ناظرہ', 'حفظ', 'تجوید', 'درس نظامی'], students: [{ id: 1, name: 'احمد', father: 'علی', cls: 'ناظرہ', fee: 1000, roll: 'R-001' }], teachers: [{ id: 2, name: 'قاری سلمان', c: 'حفظ', s: 20000 }] } };
(async () => {
  const out = [];
  for (let i = 0; i < n; i++) {
    const text = all[Math.floor(i * all.length / n)];
    try {
      const r = await chat({}, () => store, { id: 1, name: 'admin', role: 'principal', cls: '' }, text, process.env);
      out.push(`${text}\n  jawab: ${r.text}\n  page: ${r.actions.map(a => a.page || a.type).join(',')}\n  tajweez: ${(r.lines || []).join(' | ')}\n`);
    } catch (e) { out.push(`${text}\n  NAAKAM: ${e.message}\n`); }
    console.log(`${i + 1}/${n}`);
  }
  fs.writeFileSync('test-report.txt', out.join('\n'));
  console.log('Report: test-report.txt (jawab khud parh kar durust/ghalat dekhein)');
})();
