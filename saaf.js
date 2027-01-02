// Data ki ginti (har dafa server chalte hi Logs mein, bina kisi naam ke) aur sara data naye siray se.
// Reset: Render mein DATA_RESET=<koi bhi naya lafz> rakh kar aik dafa deploy. Aik lafz aik hi dafa chalta hai, is liye dobara deploy par kuch nahin mitta.
// Pehle poori copy backups/pehle-reset-<lafz>.db mein banti hai. Us ke baghair kuch nahin mitaya jata.
const n = (db, q, ...a) => db.prepare(q).get(...a).n;

function ginti(db) {
  const satr = db.prepare('SELECT t, COUNT(*) n FROM rows GROUP BY t ORDER BY n DESC').all().map(r => `${r.t} ${r.n}`), log = db.prepare('SELECT role, COUNT(*) n FROM rishte GROUP BY role ORDER BY n DESC').all().map(r => `${r.role} ${r.n}`);
  return `Data: ${n(db, 'SELECT COUNT(*) n FROM madaris')} madaris, ${n(db, 'SELECT COUNT(*) n FROM accounts')} account (${log.join(', ') || 'koi nahin'}), Nazim ke khule link ${n(db, 'SELECT COUNT(*) n FROM khule')}; indraj: ${satr.join(', ') || 'koi nahin'}; purana "admin" login: ${n(db, "SELECT COUNT(*) n FROM accounts WHERE login='admin'") ? 'haan' : 'nahin'}`;
}

// Bachta sirf: Admin Director ka apna account (warna koi andar na aa sake), pehla madrasa (khali) aur us ki website ka pata, aur pehla idara.
function saaf(db, { K, tx, snapshot, lafz, audit }) {
  const kaam = String(lafz || '').trim(); if (!kaam || db.prepare("SELECT v FROM nishan WHERE k='saaf'").get()?.v === kaam) return false;
  if (!/^[\w-]{3,40}$/.test(kaam)) { console.log('DATA_RESET: 3 se 40 English harf ya number. Kuch nahin mitaya.'); return false; }
  const admin = db.prepare("SELECT DISTINCT uid FROM rishte WHERE role='director' AND mid=0 AND idara=0 AND ok=1").all().map(r => r.uid), m = db.prepare('SELECT name FROM madaris WHERE id=1').get();
  if (!admin.length || !m) { console.log('DATA_RESET: Admin ka account nahin mila. Kuch nahin mitaya.'); return false; }
  snapshot('pehle-reset-' + kaam);
  const purani = db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND (name='store' OR name GLOB 'store_[0-9]*')").all().map(r => r.name), hai = admin.join(',');
  tx(() => {
    // pehle madrase ka number (rev) aage hi barhta hai, is liye kisi device par pari purani copy khud badal jati hai
    K.replace(1, { db: {}, auth: { n: m.name } }); db.exec('DELETE FROM kitab WHERE mid<>1');
    for (const t of ['rows', 'undo', 'photos', 'audit', 'ops', 'sessions', 'devices', 'invites', 'khule', 'hazri_ala', 'sehat']) db.exec(`DELETE FROM ${t}`);
    db.exec(`DELETE FROM rishte WHERE NOT (uid IN (${hai}) AND role='director' AND mid=0 AND idara=0); DELETE FROM accounts WHERE id NOT IN (${hai}); DELETE FROM pate WHERE mid<>1; DELETE FROM madaris WHERE id<>1; DELETE FROM idare WHERE id<>1; DELETE FROM nishan WHERE k='khud' OR k GLOB 'dekha-*'; UPDATE madaris SET active=1, idara=1 WHERE id=1`);
    for (const t of purani) db.exec(`DROP TABLE ${t}`);
    db.prepare("INSERT OR REPLACE INTO nishan VALUES('saaf',?)").run(kaam);
    audit({ name: 'Server', role: '', mid: 0 }, 'data-reset');
  });
  db.exec('VACUUM'); console.log(`DATA_RESET ${kaam}: sara data naya. Purana backups/pehle-reset-${kaam}.db mein mehfooz hai.`); return true;
}
module.exports = { ginti, saaf };
