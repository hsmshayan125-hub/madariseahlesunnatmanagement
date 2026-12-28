// Kahin koi password ya key code mein to nahin reh gayi? Sirf file aur qisam batata hai, raaz khud kabhi nahin chhapta.
const { execFileSync, spawn } = require('child_process'), fs = require('fs'), readline = require('readline');
const B = '(?<![A-Za-z0-9+/_-])', RULES = { 'Anthropic key': `${B}sk-ant-[\\w-]{20,}`, 'ElevenLabs/OpenAI key': `${B}sk[-_][A-Za-z0-9]{40,}`, 'GitHub token': `${B}(?:gh[pousr]_[A-Za-z0-9]{30,}|github_pat_\\w{40,})`, 'AWS key': `${B}AKIA[0-9A-Z]{16}(?![A-Za-z0-9+/])`,
  'Google key': `${B}AIza[\\w-]{35}(?![\\w+/-])`, 'Render key': `${B}rnd_[A-Za-z0-9]{20,}`, 'Private key': '-----BEGIN [A-Z ]*PRIVATE KEY-----', 'Slack token': `${B}xox[abprs]-[\\w-]{20,}`,
  'env mein likha raaz': '^\\+?\\s*(?:GMAIL_APP_PASSWORD|APP_PASSWORD|ANTHROPIC_API_KEY|ELEVENLABS_API_KEY)\\s*=\\s*[^\\s#$]{8,}' };
const rx = Object.entries(RULES).map(([k, r]) => [k, new RegExp(r)]), hit = l => rx.filter(([, r]) => r.test(l)).map(([k]) => k);
const files = execFileSync('git', ['ls-files', '-z'], { encoding: 'utf8', maxBuffer: 1e8 }).split('\0').filter(Boolean); let bad = 0;
for (const f of files) {
  if (/(^|\/)\.env$|\.(db|sqlite|pem|p12)$/.test(f)) { console.log(`::error::${f}: yeh file repo mein nahin honi chahiye`); bad++; continue; }
  if (/\.(png|jpe?g|webp|mp4|woff2?|ico)$/i.test(f)) continue;
  fs.readFileSync(f, 'utf8').split('\n').forEach((l, i) => hit(l).forEach(k => { console.log(`::error::${f}:${i + 1}: ${k}`); bad++; }));
}
console.log(`${files.length} files dekhi, ${bad} masle`);
const seen = new Set(), g = spawn('git', ['log', '--all', '-p', '--no-color', '--no-textconv', '--format=commit %h']); let commit = '', file = '';
readline.createInterface({ input: g.stdout }).on('line', l => {
  if (l.startsWith('commit ')) commit = l.slice(7); else if (l.startsWith('+++ b/')) file = l.slice(6);
  else if (l[0] === '+') for (const k of hit(l)) { const id = `${file}: ${k} (commit ${commit})`; if (!seen.has(id)) { seen.add(id); console.log(`::warning::purani history mein ${id}`); } }
}).on('close', () => { console.log(`history dekhi, ${seen.size} masle`); process.exitCode = bad || seen.size ? 1 : 0; });
