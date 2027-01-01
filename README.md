# Madarsa App (database + Gmail)

## Computer par chalana
1. Node.js 22.13 ya naya install karein (nodejs.org).
2. ZIP ko Extract All karein.
3. start.bat par double click karein, pehli dafa server password banayein.
4. Email ke khane mein `admin` aur wahi password likhein. Safha aap ka email aur naya password maangega. Us ke baad sirf email se andar jayein.

## Gmail lagana
1. Google Account > Security > 2-Step Verification on karein.
2. "App passwords" mein naya password banayein (16 harf).
3. env.example ki copy banayein, naam .env rakhein, apna Gmail aur app password likhein.

## Render par online
1. Saari files GitHub par upload karein (.env kabhi nahin).
2. Render > New Web Service. Build: npm install   Start: npm start
3. Environment: GMAIL_USER, GMAIL_APP_PASSWORD (Gmail marzi ho to).
   APP_PASSWORD sirf bilkul pehli dafa chahiye (jab data khali ho). Pehla account email par aa jaye to ise hata dein.
4. ZAROORI: Disks mein disk add karein (mount path /var/data) aur DATA_DIR=/var/data rakhein.
   Warna har deploy par data mit jayega.

## Ohday (upar se neeche)
| Ohda | Kya kar sakta hai |
|---|---|
| Admin Director | Tamam madaris, tamam users. Sab se bara. Pehla account `admin` yehi hai: pehli dafa andar aate hi us ka email lagta hai. |
| Admin | Tamam madaris dekhna, naya madrasa add ya band karna, Mohtamim aur neeche walon ke account |
| Mohtamim (Nazim-e-Ala) | Tamam madaris dekhna aur chalana, un ke Nazim aur amle ke account. Madrasa add ya band nahin kar sakta |
| Sarbarah | Jis ne khud account banaya: sirf apne naye madrase ka sab kuch, aur us ke amle ke account |
| Nazim / Principal | Apne madrase ka sab kuch, aur us ke Naib, Ustad aur Accounts ke account |
| Naib Nazim / Vice Principal | Apne madrase ka poora nizam: fees, fund, record, programs |
| Qari / Ustad | Sirf apni class |
| Accounts Manager | Accounts Portal: likhna, badalna, mitana |
| Accounts | Accounts Portal: sirf naya indraj |

Ijazat ek hi jagah likhi hai: `access.js`. Users app ke andar **Users & Roles** mein bante hain.

## Kai madaris
**Madaris** page par ek ek kar ke, ya ek saath kai (har line par `Naam, Ilaqa`) add karein. Har madrase ka data alag table mein rehta hai (`store`, `store_2`, ...).
## Gtech AI (likh kar ya bol kar)
App mein ✦ button, phir 🎤. `.env` mein (Render par Environment mein):

    ANTHROPIC_API_KEY=...      AI ka dimagh (console.anthropic.com, is par paise lagte hain)
    ELEVENLABS_API_KEY=...     awaz (elevenlabs.io)
    ELEVENLABS_VOICE_ID=bfGb7JTLUnZebZRiFYyq

- Mic sirf `localhost` ya `https` par chalta hai. Google Chrome behtar hai.
- AI key ke BAGHAIR bhi Urdu, Roman Urdu aur English samajhta hai, aur Urdu mein jawab deta hai. Naam Urdu ya English, dono mein ho sakte hain (احمد = Ahmed).
- AI key ho lekin credit ya internet khatam ho jaye to yehi apna dimagh khud kaam sambhal leta hai. Server chalte hi Render ke Logs mein likha aata hai: "Gtech AI theek hai" ya "Gtech AI ka masla".
- Mic hamesha Urdu (`ur-PK`) mein sunta hai.
- Awaz: ElevenLabs key na ho to browser ki muft Urdu awaz bolti hai. Computer par Microsoft Edge mein kholein; Chrome (computer) mein Urdu awaz nahin hoti.
- Likhne wala har kaam "Haan" ke baad hi save hota hai.
- Qarz, peshgi aur bank ka hisaab sirf Gtech AI se nazar aata hai.
- 1000 jumlon ka muft test (bina key): GitHub par khud chalta hai (`.github/workflows/check.yml`)
- Asli AI par jumlay test karne ke liye: `node test-ai.js 20` (report: test-report.txt). Is par AI ka kharch lagta hai.

## Audit log
`/audit` (Mohtamim aur us se upar): kis ne, kab, kya badla.

## Backup aur restore
- Roz ka backup `data/backups/` mein (aakhri 14). Settings > Version history mein aakhri 30 save, har ek wapas aa sakta hai.
- `/users` page par kisi bhi backup se, ya download ki hui .json file se restore ho sakta hai. Restore se pehle ki haalat bhi mehfooz hoti hai. Restore sirf khule hue madrase ka data badalta hai, users aur passwords nahin.
- Ye folder usi disk par hai: hafte mein ek copy (`/backup.json` ya Gmail) bahar bhi rakhein.

## Bharosa: hadaf
- Kam az kam 99.5% requests theek (Settings > Version history mein asal ginti).
- Server achanak band ho to: save shuda kuch zaya nahin (RPO 0), chand second mein wapas. Disk hi kharab ho jaye to: aakhri bahar wali copy tak (RPO = us copy ki tareekh), naya server lagane mein taqreeban aadha ghanta (RTO).
- Har upload par GitHub Actions (`.github/workflows/check.yml`) khud jaanchta hai: ohday aur ijazat, madaris ka alag rehna, server ko achanak band karna, backup wapas lana, 1000 jumle AI ke, aur code ya purani history mein koi password to nahin.
- 3 dafa ghalat password par 30 second ka intezar. Mera Account > Devices se kisi aik device ko logout kiya ja sakta hai.
- Admin: Mera Account > Security check portal ko ajnabi ki tarah aazmata hai. Activity par likha aata hai ke record mukammal hai ya bahar se badla gaya. `tests/hamla.test.js` har upload par yahi darwaze khud aazmata hai.
- Login page par sirf **Create account** hai: email aur password. Email naya ho to naam aur madrase ka naam poochh kar account ban jata hai. Email pehle se ho to usi se andar khul jata hai.
- Khud banaya hua account ("Sarbarah") apna alag, khali madrasa pata hai ("Online madaris"). Woh kisi aur madrase ko nahin dekh sakta. Admin use dekh sakte hain, Mohtamim nahin.
- Jo log pehle se kisi madrase mein kaam karte hain un ko Nazim app ke andar se link bhejte hain, password woh khud banate hain.
- Khud bane hue madaris ki hadein (Environment mein badal sakte hain): `KHUD_MB` 25 (har madrasa), `KHUD_SAB_MB` 300 (sab mila kar), `KHUD_AI` 40 AI sawal roz (har madrasa), `KHUD_AI_SAB` 200 roz (sab mila kar). Aik internet address se ghante mein 5, sab mila kar din mein 200 naye account.
- Email ki tasdeeq nahin hoti (Gmail na laga ho to us par kuch nahin bheja ja sakta).
## Password bhool jayein
`.env` (ya Render) mein `APP_PASSWORD=naya` aur `ADMIN_RESET=1` rakh kar ek dafa chalayein, phir `ADMIN_RESET` hata dein.
